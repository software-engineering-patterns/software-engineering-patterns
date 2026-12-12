---
title: 内幕交易
slug: 内幕交易
category: code-smells
kind: code-smell
summary: 两个模块在它们的公共接口背后相互交换私有的细节，所以任何一方都无法在不破坏另一方的情况下进行修改。
aliases:
  - 内幕交易
  - 狎昵关系
  - 不恰当的亲密关系
  - Inappropriate Intimacy
tags:
  - coupling
  - encapsulation
  - refactoring
  - code-quality
related:
  - 依恋情结
  - 过长的消息链
  - 中间人
  - 迪米特法则
  - 信息隐藏
  - 低耦合
  - 搬移函数
  - 隐藏委托关系
---
# 内幕交易

## 概要

内幕交易是当两个模块对彼此的内部知道得太多时你所察觉到的异味：一个模块直接读写另一个模块的字段，依赖于它存储数据的方式，或者通过双方都不完全拥有的状态悄悄地与它进行协调。Martin Fowler 在 *Refactoring* 第 2 版（2018 年）中重命名了这种异味；第 1 版（1999 年）把它称为“Inappropriate Intimacy”（狎昵关系）。模块之间交换一些数据是不可避免的。这种异味关乎的是交换了多少，以及通过什么渠道交换：当交易发生在公共接口背后、而不是通过公共接口进行时，[耦合](https://en.wikipedia.org/wiki/Coupling_(computer_programming))就会悄无声息地增长，直到你再也无法单独修改其中一个模块。

## 症状

- 类 A 直接读取或赋值类 B 的字段，而 B 也对 A 做同样的事情。依赖在两个方向上运行。
- 一个模块导出了一个其字段全部是公共的、可变的类型，“因为另一个模块需要它们”，而另一个模块确实需要几乎全部的字段。
- 对一个模块存储某种东西的方式的修改（一个数组变成了一个映射，分变成了一个 `Money` 对象），破坏了第二个模块中本不应该关心这件事的代码。
- 不变式由两个模块共同维护。例如，订单模块设置一个折扣，而客户模块根据同样的数字重新计算会员积分，两者必须保持一致。
- 一个模块的测试必须构造并检查另一个模块的内部状态。
- 一个子类以父类作者从未计划过的方式重写或读取父类的受保护成员，于是对父类的每一次修改都必须针对那个子类进行检查。
- 导入关系图显示，在两个本应分开的包之间存在一个循环（参见[循环依赖](../循环依赖/)）。

## 危害

[封装](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming))的存在，是为了让一个模块可以在不告诉任何人的情况下修改它的内部。内幕交易取消了这个承诺。另一个模块所依赖的每一个私有细节，实际上都变成了公共接口的一部分，只不过没有人把它写下来，没有人把它当作一个接口来测试，也没有人知道它的存在，直到一次修改破坏了它。

代价以三种方式显现出来。第一，**修改会扩散**：你重命名了订单模块中的一个字段，就不得不修复客户模块、会员积分作业以及两个报表脚本。那是由泄漏的内部细节导致的[霰弹式修改](../霰弹式修改/)。第二，**不变式没有单一的所有者**。如果两个模块都会写入一个订单的折扣，那么它们中没有一个能保证这个折扣是有效的，而缺陷会出现在它们之间的缝隙中。第三，**模块不再可以分离**。你无法把其中一个提取到它自己的包、服务或团队之中，而不把另一个也拖进来，因为它们的边界只存在于文件夹结构之中，而不存在于代码之中。

双向的依赖尤其昂贵。一个单向的依赖让你可以单独推理较低的那个模块。一个双向的依赖意味着它们中没有一个可以被单独理解、测试或部署。

## 成因

- **图方便。** 另一个模块已经拥有了这份数据，而一次直接的字段访问只需要一行，添加一个方法却意味着要触碰别人的代码。
- **沿着错误的线拆分了模块。** 本应放在一起的行为被放在了两个类之中，所以每一个都需要另一个的数据才能完成它的工作。
- **漂移了的数据。** 一个字段一开始在一个类中，第二个类逐渐接管了所有使用它的逻辑，而这个字段从未被移动过。
- **为了复用而使用继承。** 子类为了方便而伸手到受保护的状态之中。Fowler 指出，子类对父类的了解总是比父类所希望的更多。
- **缺失的概念。** 两个模块共享一个关注点（定价、会员积分、排期规则），它值得拥有自己的模块，但没有人为它命名，所以它一半住在这里，一半住在那里。

## 示例

一家网上商店有一个 `orders` 模块和一个 `customers` 模块。结账代码下一个订单，应用一个金卡等级的折扣，并更新会员积分。看看它是多么随意地伸手到这两个类之中。

```typescript
// customers/customer.ts
import type { Order } from "../orders/order";

export class Customer {
  tier: "standard" | "gold" = "standard";
  pointsBalance = 0;
  lifetimeSpendCents = 0;
  orders: Order[] = [];

  constructor(readonly id: string, readonly email: string) {}

  // Reads the order's internal line array to find favorite products.
  favoriteSkus(): string[] {
    const counts = new Map<string, number>();
    for (const order of this.orders) {
      for (const line of order.lines) counts.set(line.sku, (counts.get(line.sku) ?? 0) + line.quantity);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([sku]) => sku);
  }
}

// orders/order.ts
import type { Customer } from "../customers/customer";

export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order {
  lines: OrderLine[] = [];
  discountCents = 0;
  status: "open" | "placed" = "open";

  constructor(readonly id: string, readonly customer: Customer) {}
}

// checkout/place-order.ts
export function placeOrder(order: Order): void {
  const subtotal = order.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  if (order.customer.tier === "gold") order.discountCents = Math.round(subtotal * 0.05);

  const paid = subtotal - order.discountCents;
  order.customer.pointsBalance += Math.floor(paid / 100);
  order.customer.lifetimeSpendCents += paid;
  if (order.customer.lifetimeSpendCents >= 500_000) order.customer.tier = "gold";

  order.customer.orders.push(order);
  order.status = "placed";
}
```

就一次运行而言，这里没有任何错误。麻烦在于结构。`Customer` 导入了 `Order` 并遍历它的商品行；`Order` 导入了 `Customer`；`placeOrder` 在两个类之间写入了四个字段，并拥有把消费转化为金卡身份的规则。如果会员积分团队把积分改为按每个货币单位而不是按每一百分累积，或者订单团队把 `lines` 改为一个以 SKU 为键的映射，这次修改就会波及到由其他人拥有的模块之中。

重构后的版本给每一个模块一个小的公共接口，并让每一个模块拥有它自己的不变式。订单计算它自己的总额，并通过一个方法应用折扣。客户拥有会员积分的规则，并暴露一个操作 `recordPurchase`。`Customer` 所需要的购买历史作为一个狭窄的值被传入，而不是作为一个活的 `Order`。

```typescript
// customers/customer.ts
export interface PurchaseSummary { orderId: string; paidCents: number; skus: ReadonlyMap<string, number> }

export class Customer {
  #tier: "standard" | "gold" = "standard";
  #pointsBalance = 0;
  #lifetimeSpendCents = 0;
  readonly #purchases: PurchaseSummary[] = [];

  constructor(readonly id: string, readonly email: string) {}

  get isGold(): boolean { return this.#tier === "gold"; }
  get pointsBalance(): number { return this.#pointsBalance; }

  recordPurchase(purchase: PurchaseSummary): void {
    this.#purchases.push(purchase);
    this.#pointsBalance += Math.floor(purchase.paidCents / 100);
    this.#lifetimeSpendCents += purchase.paidCents;
    if (this.#lifetimeSpendCents >= 500_000) this.#tier = "gold";
  }

  favoriteSkus(limit = 5): string[] {
    const counts = new Map<string, number>();
    for (const p of this.#purchases) {
      for (const [sku, qty] of p.skus) counts.set(sku, (counts.get(sku) ?? 0) + qty);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([sku]) => sku);
  }
}

// orders/order.ts
import type { PurchaseSummary } from "../customers/customer";

export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order {
  readonly #lines: OrderLine[] = [];
  #discountRate = 0;
  #status: "open" | "placed" = "open";

  constructor(readonly id: string) {}

  addLine(line: OrderLine): void {
    if (this.#status !== "open") throw new Error(`Order ${this.id} is already placed`);
    this.#lines.push(line);
  }

  get subtotalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  get totalCents(): number {
    return this.subtotalCents - Math.round(this.subtotalCents * this.#discountRate);
  }

  place(discountRate: number): PurchaseSummary {
    this.#discountRate = discountRate;
    this.#status = "placed";
    const skus = new Map<string, number>();
    for (const l of this.#lines) skus.set(l.sku, (skus.get(l.sku) ?? 0) + l.quantity);
    return { orderId: this.id, paidCents: this.totalCents, skus };
  }
}

// checkout/place-order.ts
import { Customer, type PurchaseSummary } from "../customers/customer";
import { Order } from "../orders/order";

export function placeOrder(order: Order, customer: Customer): PurchaseSummary {
  const summary = order.place(customer.isGold ? 0.05 : 0);
  customer.recordPurchase(summary);
  return summary;
}

const customer = new Customer("c-42", "ada@example.com");
const order = new Order("o-1001");
order.addLine({ sku: "TEA-EARLGREY", quantity: 3, unitPriceCents: 899 });
const result = placeOrder(order, customer);
console.log(result.paidCents, customer.pointsBalance, customer.favoriteSkus());
```

依赖现在只朝一个方向运行：`orders` 从 `customers` 导入了一个类型，而 `customers` 对 `Order` 一无所知。每一个类都用私有的类成员保护它自己的字段，而唯一跨越边界的东西，是一个明确的值（`PurchaseSummary`）和一个查询（`isGold`）。如果你想打破即使是这个类型依赖，就把 `PurchaseSummary` 移到一个两者都依赖的小型共享模块之中，这就是 Fowler 的“第三个模块”疗法。

## 有效的重构手法

- [搬移函数](../搬移函数/)和[搬移字段](../搬移字段/)：把行为和数据放在边界的同一侧。这是第一步，而且常常是唯一需要的一步。
- [隐藏委托关系](../隐藏委托关系/)：当一个模块必须穿过另一个模块时，给中间的那个模块一个方法，使调用方不再依赖于它的内部。
- [提炼类](../提炼类/)：当两个模块共享一个关注点时，把它拉进第三个模块之中，并给它一个它自己的清晰接口。
- [封装记录](../封装记录/)和[封装集合](../封装集合/)：不再暴露其他人可以重写的可变字段和数组。
- [以委托取代子类](../以委托取代子类/)和[以委托取代超类](../以委托取代超类/)：当亲密关系存在于父类和子类之间时，用组合替换继承，使这种关系通过一个公共接口进行。
- [将值对象改为引用对象](../将值对象改为引用对象/)或者它的逆操作[将引用对象改为值对象](../将引用对象改为值对象/)：当接收方只需要读取时，传递一个快照而不是一个活的对象。

## 何时使用

在少数几种狭窄的情况下，容忍紧密的耦合是合理的：

- 这两个类实际上是为了可读性而被拆分开的同一个概念，住在同一个文件或包之中，而且无论如何都会一起变化（例如一个解析器和它的词法单元类型）。
- 一个类是另一个类的私有辅助类或构建器，声明在同一个模块之中，并且从不被导出。
- 有意检查被测代码内部的测试代码，只要生产代码不这样做。
- 对性能至关重要的内层循环，在那里多一次方法调用或复制的代价经测量确实过高，并且代码被很好地隔离了。
- 一个将被删除的、生命周期很短的探针或迁移脚本。

## 何时不使用

在以下情况下，修复这种异味：

- 这两个模块由不同的人或团队拥有，或者预计会被拆分成独立的包或服务。
- 不变式（总额、余额、状态）从不止一个模块中被写入。
- 模块之间的依赖是循环的。
- 一个模块中的修改经常破坏另一个模块的测试。
- 一个子类依赖于其父类作者视为实现细节的受保护状态。

## 相关模式

- [依恋情结](../依恋情结/)：一个对另一个类比对它自己的类更感兴趣的单个函数。内幕交易是同样的失衡在模块层面上、常常是双向的版本。
- [过长的消息链](../过长的消息链/)：穿过其他对象结构的很长的导航链，是内幕知识泄漏的一种常见方式。
- [中间人](../中间人/)：当你过度使用隐藏委托关系时的相反风险；一个只转发调用的类。
- [纯数据类](../纯数据类/)：被动的数据持有者招来其他模块操纵它们的字段，许多内幕交易就是这样开始的。
- [迪米特法则](../迪米特法则/)：只与你直接的协作者交谈的指导原则。
- [信息隐藏](../信息隐藏/)：这种异味所违反的原则。
- [低耦合](../低耦合/)：重构手法所恢复的设计目标。
- [循环依赖](../循环依赖/)：常常伴随着双向亲密关系出现的包层面的症状。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”（与 Kent Beck 合写）。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版，Addison-Wesley，1999 年，这种异味在其中以“Inappropriate Intimacy”的名称出现。
- Martin Fowler，在线重构目录。<https://refactoring.com/catalog/>
- David L. Parnas，“On the Criteria to Be Used in Decomposing Systems into Modules”，载于 *Communications of the ACM*，15(12)，1972 年。<https://doi.org/10.1145/361598.361623>
- Karl J. Lieberherr 和 Ian M. Holland，“Assuring Good Style for Object-Oriented Programs”，载于 *IEEE Software*，6(5)，1989 年。提出了迪米特法则的那篇论文。
- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。
- Wikipedia，“Code smell”。<https://en.wikipedia.org/wiki/Code_smell>
- Wikipedia，“Coupling (computer programming)”。<https://en.wikipedia.org/wiki/Coupling_(computer_programming)>
