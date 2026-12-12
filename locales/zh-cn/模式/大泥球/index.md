---
title: 大泥球
slug: 大泥球
category: anti-patterns
kind: anti-pattern
summary: 一个没有可辨认架构的系统，其中每一个部分都伸手进入其他每一个部分，而结构只是偶然存在的。
aliases:
  - 大泥球
  - 棚户区
  - 意大利面式架构
  - Shantytown
  - Spaghetti architecture
tags:
  - architecture
  - modularity
  - coupling
  - technical-debt
  - legacy-code
related:
  - 面条代码
  - 上帝对象
  - 熔岩流
  - 模块化单体
  - 分层架构
  - 绞杀者无花果应用
  - 限界上下文
  - 分布式单体
---
# 大泥球

## 概要

大泥球是一个你无法画出其架构的系统，因为它根本就没有架构。模块之间随意地共享数据表、全局变量和私有的辅助函数；依赖关系朝着每一个方向延伸；而关于这个系统唯一可靠的地图，存在于那些待得最久的人的脑子里。Brian Foote 和 Joseph Yoder 在 1997 年为它命名，并且令人不安地指出，它可能是正在运行的软件中最常见的架构。

## 别名

Foote 和 Yoder 用“棚户区”（shantytown）来表达同样的意思：由那些除了今晚的栖身之所之外毫无规划的人，用手边的任何材料匆忙搭建起来的住所。你还会听到“意大利面式架构”（spaghetti architecture）、“那个单体”（说的时候伴随着一声叹息，不要与一个经过精心设计的[模块化单体](../模块化单体/)相混淆），或者干脆就是产品的名字。

## 症状

大泥球是整个系统的一种属性，所以症状体现在系统被修改和被谈论的方式之中，而不是体现在任何一个文件之中：

- **没有人能画出架构。** 请三位资深工程师画一张方框加箭头的图，你会得到三幅不同的图画，每一幅都有一个标着“核心”的方框，所有东西都指向它。
- **依赖关系朝着每一个方向延伸。** 账单导入了订单，订单导入了库存，库存又导入了账单。循环是常态。移除任何一个模块都会在十几个不相关的地方破坏编译。
- **没有所有者的共享数据。** 每一个模块都读写同样的数据库表。一个为了报表而添加的列改变了结账的行为，因为两者碰巧使用了同一行数据。
- **把全局状态当作集成机制。** 模块之间通过可变的单例、环境标志和共享的缓存进行交流，而不是通过显式的接口。
- **修改会不可预测地连锁扩散。** 一个小功能需要在许多地方进行编辑，这是系统规模上的[霰弹式修改](../霰弹式修改/)异味，而你只有在生产环境出问题时才会找到最后那个地方。
- **重复的概念，规则却略有不同。** 有四个计算订单总额的函数，而它们在折扣问题上意见不一。
- **靠师徒制来入职。** 新员工无法从代码或文档中学会这个系统；他们要跟着某个人好几个月才能学会。
- **由恐惧驱动的开发。** 工程师们宁愿在旧代码旁边添加一个新的分支，也不愿修改旧代码，因为没有人知道还有什么依赖于它。

## 成因

Foote 和 Yoder 谨慎地指出，泥球并不仅仅是糟糕的工程师的产物。它是每一个项目都会感受到的那些力量的自然结果：时间、成本、经验、技能、可见性、复杂性、变化和规模。其中少数几种力量造成了大部分的损害：

- **没有被扔掉的一次性代码。** 一个原型或一个临时脚本证明了它的价值，获得了用户，并成为了基础。它里面没有任何东西是为了承重而设计的。
- **没有管理的零碎增长。** 系统一次增长一个功能。每一个功能都落在它所需要的代码已经存在的地方。如果没有人定期地重塑整体，形态就会成为历史的偶然。[Lehman 软件演化定律](https://en.wikipedia.org/wiki/Lehman%27s_laws_of_software_evolution)恰恰预言了这一点：一个不断演化的程序的复杂性会不断增加，除非有人做工作去降低它。
- **架构对于为它买单的人是不可见的。** 顾客看到的是功能，而不是模块边界。在截止日期的压力之下，没有人能看到的工作首先被砍掉，而[技术债务](https://en.wikipedia.org/wiki/Technical_debt)会不断累积。
- **人员流动。** 知道某一个边界为什么存在的人离开了，而下一个人跨越了它，因为没有任何东西阻止他们。
- **不清晰的领域语言。** 当团队从未就什么是一个“账户”或一个“订单”达成一致时，就没有一个有原则的地方来划定界线，所以根本就没有划定任何界线。
- **组织结构。** 根据[康威定律](https://en.wikipedia.org/wiki/Conway%27s_law)，一个系统往往会反映出构建它的组织的沟通结构。如果每个人都在做所有的事情，代码就会反映出这一点。

## 后果

- **修改每个季度都在变慢。** Fowler 的设计耐力假说（Design Stamina Hypothesis）刻画了这条曲线：一个没有良好内部设计的系统一开始可能构建得更快，但每一个新功能的成本会不断上升，直到团队把大部分时间都花在绕开代码上。
- **风险难以估计。** 因为没有任何东西是隔离的，你无法推断一次修改的影响范围。每一次发布都是一场赌博，所以团队发布得越来越少，这让每一次发布都变得更大、风险更高。
- **测试代价高昂。** 在模块之间没有接缝的情况下，唯一可靠的测试是端到端的测试，而它们既慢又脆弱。
- **知识集中在少数几个人身上。** 这些人会成为瓶颈和单点故障。
- **扩大团队并不能扩大产出。** 增加开发人员只会增加合并冲突和协调工作，因为每个人都在编辑同一团乱麻。
- **重写看起来很诱人，而且通常会失败。** 泥球中包含着多年来没有文档记录的业务规则。一次[大爆炸式重写](../大爆炸式重写/)必须重新发现所有这些规则，而旧系统还在它下面不断变化。

值得说明的是，大泥球与本目录中它的邻居们有何不同。[面条代码](../面条代码/)是一个函数或模块内部纠缠在一起的控制流；大泥球是模块之间纠缠在一起的依赖关系，并且它通常包含着大量的面条代码。[上帝对象](../上帝对象/)是一个囤积职责的类；它常常是泥球那致密的核心。[分布式单体](../分布式单体/)是在没有修复耦合的情况下把一个大泥球拆分为服务所得到的东西：同样的一团乱麻，现在还加上了网络调用。

## 示例

下面是一个网上商店后端的一部分。存在三个文件夹（`orders`、`inventory`、`billing`），这看起来像是结构，但这些文件夹只是装饰性的：每一个都伸手进入其他文件夹的数据和内部实现。

```typescript
// shared/db.ts: imported by every module
export declare const db: {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
};
export const globals = { currentUserId: "", freeShippingPromo: false, lastOrderId: "" };

// inventory/stock.ts
import { db, globals } from "../shared/db";
import { recalculateOrderTotal } from "../orders/checkout"; // cycle

export const stockCache = new Map<string, number>();

export async function reserveStock(sku: string, qty: number): Promise<void> {
  await db.query("UPDATE products SET stock = stock - $1 WHERE sku = $2", [qty, sku]);
  stockCache.set(sku, (stockCache.get(sku) ?? 0) - qty);
  // A backorder changes the price, so inventory "helps" by fixing the order.
  if ((stockCache.get(sku) ?? 0) < 0) await recalculateOrderTotal(globals.lastOrderId);
}

// orders/checkout.ts
import { db, globals } from "../shared/db";
import { reserveStock, stockCache } from "../inventory/stock";
import { issueInvoice } from "../billing/invoices";

export async function checkout(cartId: string): Promise<string> {
  const [cart] = await db.query<{ id: string; items_json: string }>(
    "SELECT id, items_json FROM carts WHERE id = $1", [cartId]);
  const items: { sku: string; qty: number }[] = JSON.parse(cart.items_json);

  const orderId = crypto.randomUUID();
  globals.lastOrderId = orderId; // read later by inventory and billing
  await db.query("INSERT INTO orders (id, user_id, status) VALUES ($1, $2, 'new')",
    [orderId, globals.currentUserId]);

  for (const item of items) {
    if (!stockCache.has(item.sku)) {
      // Reads inventory's table directly because the cache was cold once in 2021.
      const [row] = await db.query<{ stock: number }>("SELECT stock FROM products WHERE sku = $1", [item.sku]);
      stockCache.set(item.sku, row.stock);
    }
    await reserveStock(item.sku, item.qty);
  }
  await recalculateOrderTotal(orderId);
  await issueInvoice(); // which order? the one in globals, hopefully
  return orderId;
}

export async function recalculateOrderTotal(orderId: string): Promise<void> {
  const shipping = globals.freeShippingPromo ? 0 : 499;
  await db.query(
    "UPDATE orders SET total_cents = (SELECT SUM(price_cents * qty) FROM order_lines WHERE order_id = $1) + $2 WHERE id = $1",
    [orderId, shipping]);
}

// billing/invoices.ts
import { db, globals } from "../shared/db";

export async function issueInvoice(): Promise<void> {
  const [order] = await db.query<{ id: string; total_cents: number }>(
    "SELECT id, total_cents FROM orders WHERE id = $1", [globals.lastOrderId]);
  // Billing also flips order status, because that was the quickest place to add it.
  await db.query("UPDATE orders SET status = 'invoiced' WHERE id = $1", [order.id]);
  await db.query("INSERT INTO invoices (order_id, amount_cents) VALUES ($1, $2)", [order.id, order.total_cents]);
}
```

这些代码行单独来看都不算离谱。每一行都是一次合理的局部修复。合在一起，它们产生了这样一个系统：两次并发的结账可能会通过 `globals.lastOrderId` 给错误的订单开具发票，库存和订单离开了彼此就无法加载或测试，而三个模块都拥有 `orders.status` 这一列。问一问“谁被允许修改一个订单的总额？”，诚实的回答是“任何人”。

## 重构后的方案

你不会通过一次重写来修复一个大泥球。你按照 Foote 和 Yoder 所建议的方式来修复它：让它保持运行，把最糟糕的混乱扫到一个接口后面，并一点一点地培养出结构。目标通常是一个[模块化单体](../模块化单体/)：一个可部署单元，其中的模块拥有自己的数据，并且只通过公开的接口进行交流。

```typescript
// inventory/index.ts: the only file other modules may import
export interface Inventory {
  reserve(orderId: string, lines: ReadonlyArray<{ sku: string; qty: number }>): Promise<"reserved" | "backordered">;
}

// billing/index.ts
export interface OrderPlaced { orderId: string; customerId: string; totalCents: number }
export interface Billing {
  onOrderPlaced(event: OrderPlaced): Promise<void>;
}

// orders/checkout.ts: orders owns the orders tables and nothing else
import type { Inventory } from "../inventory";
import type { OrderPlaced } from "../billing";

export interface OrderStore {
  loadCart(cartId: string): Promise<{ customerId: string; lines: { sku: string; qty: number; priceCents: number }[] }>;
  saveOrder(order: { id: string; customerId: string; totalCents: number; status: "placed" | "backordered" }): Promise<void>;
}

export class CheckoutService {
  constructor(
    private readonly store: OrderStore,
    private readonly inventory: Inventory,
    private readonly publish: (event: OrderPlaced) => Promise<void>,
  ) {}

  async checkout(cartId: string, freeShipping: boolean): Promise<string> {
    const cart = await this.store.loadCart(cartId);
    const orderId = crypto.randomUUID();
    const subtotal = cart.lines.reduce((sum, l) => sum + l.priceCents * l.qty, 0);
    const totalCents = subtotal + (freeShipping ? 0 : 499);

    const reservation = await this.inventory.reserve(orderId, cart.lines);
    const status = reservation === "reserved" ? "placed" : "backordered";
    await this.store.saveOrder({ id: orderId, customerId: cart.customerId, totalCents, status });
    await this.publish({ orderId, customerId: cart.customerId, totalCents });
    return orderId;
  }
}

// architecture/boundaries.ts: run in CI so the structure stays real
const allowed: Record<string, readonly string[]> = {
  orders: ["inventory", "billing", "shared"],
  inventory: ["shared"],
  billing: ["shared"],
  shared: [],
};

export function boundaryViolations(imports: ReadonlyArray<{ from: string; to: string; path: string }>): string[] {
  return imports
    .filter(({ from, to, path }) =>
      from !== to && (!allowed[from]?.includes(to) || !/^\.\.\/[a-z]+(\/index)?$/.test(path)))
    .map(({ from, to, path }) => `${from} -> ${to} via "${path}"`);
}

// Usage in a test, fed by whatever import graph tool you already run:
console.assert(boundaryViolations([{ from: "inventory", to: "orders", path: "../orders/checkout" }]).length === 1);
```

改变的不是代码的数量，而是知识的方向。订单模块通过一个接口向库存模块提出一个问题，并得到一个答案；它不再写入产品表。账单模块对一个 `OrderPlaced` 事件作出反应，并拥有它自己的状态，所以订单模块不再需要知道账单模块的存在。每个请求的数据以参数的形式传递，而不是通过 `globals`。而边界检查把架构从一张图表变成了某种由构建来强制执行的东西，这是唯一一种能在人员流动中存活下来的架构。

针对真实系统的一个实用步骤序列：

1. **首先进行稳定。** 把风险最高的流程包裹在[特征测试](../特征测试/)套件之中，使你能够在不改变行为的情况下改变结构。
2. **为领域命名。** 召开一次[事件风暴](../事件风暴/)会议或类似的活动，并就[限界上下文](../限界上下文/)的边界及其词汇达成一致。
3. **挑选一个边界并让它变得真实。** 给这个模块一个索引文件，把它的数据表移到它的所有权之下，并让其他模块通过接口进行访问。添加导入检查，使它无法倒退。
4. **有意识地把其余的东西扫到地毯下面。** Foote 和 Yoder 的“扫到地毯下面”（Sweeping It Under the Rug）意味着在最糟糕的区域前面放一个外观，使混乱停止扩散，甚至在你清理它之前。
5. **在泥球之外培养新功能。** 使用[绞杀者无花果应用](../绞杀者无花果应用/)方法或[抽象分支](../抽象分支/)，使新代码落在结构化的模块之中，而旧代码随着调用方的迁移而被淘汰。
6. **保留一位管理者。** 必须有人随着时间的推移对系统的形态负责，否则零碎的增长会再次产生泥球。

抵制住直接跳到微服务的冲动。在没有首先分离数据所有权的情况下把一个大泥球拆分为服务，会给你一个[分布式单体](../分布式单体/)，它带有所有的耦合，却失去了进程内调试的便利。

## 何时使用

大泥球从来都不是值得追求的目标，但容忍一些泥巴常常是正确的选择：

- **一次性的原型和探针。** 如果代码的存在是为了回答一个问题，并且将会被删除，那么结构就是白费力气。Foote 和 Yoder 的“一次性代码”（Throwaway Code）是一个正当的模式，只要你真的把它扔掉。
- **早期的产品探索。** 当你还不知道领域是什么时，过早的边界常常是错误的边界。一个由一两个人完全理解的小而泥泞的代码库，可能比一个被错误模块化的代码库更便宜。
- **接近生命周期终点的系统。** 如果一个系统将在几个月之内退役，就把精力投入到遏制和监控上，而不是重构上。
- **微型的内部工具。** 由一个团队使用的几百行代码，很少需要显式的模块边界。

## 何时不使用

- **当不止一个团队在这个代码库中工作时。** 没有边界，团队之间会不断地相互干扰，而没有人能够拥有任何东西。
- **当系统预计要存续好几年时。** 每一次修改的成本会不断上升，之后引入结构的成本也是如此。
- **当正确性比速度更重要时。** 支付、医疗数据以及任何受监管的东西，都需要能够推断谁可以修改什么。
- **当你计划提取服务时。** 清晰的进程内边界是健康地拆分服务的先决条件，而不是副产品。
- **当原型已经有了顾客时。** 那正是一次性代码不再是一次性代码的时刻，也是开始重塑它的时刻。

## 相关模式

- [面条代码](../面条代码/)：代码单元内部纠缠在一起的控制流；大泥球是同样的无序状态在模块和数据层面上的体现。
- [上帝对象](../上帝对象/)：一个集中了一切的类，常常位于泥球的核心。
- [熔岩流](../熔岩流/)：变硬了的、无法解释的、没有人敢移除的代码，是大泥球的沉积物之一。
- [模块化单体](../模块化单体/)：当你从泥潭中挖出来时，最常见的健康目标。
- [分层架构](../分层架构/)：在没有任何结构时可以强加的一种简单的、被广泛理解的结构。
- [绞杀者无花果应用](../绞杀者无花果应用/)：避免一次有风险的重写的增量替换策略。
- [限界上下文](../限界上下文/)：用领域驱动的方式来决定模块边界应当在哪里。
- [分布式单体](../分布式单体/)：在没有先理清纠缠的情况下把泥球拆分为服务的结果。

## 参考文献与延伸阅读

- Brian Foote 和 Joseph Yoder，“Big Ball of Mud”，Fourth Conference on Pattern Languages of Programs（PLoP '97），1997 年；后来发表于 *Pattern Languages of Program Design 4*，Addison-Wesley，2000 年。原始论文，其中包括 Throwaway Code、Piecemeal Growth、Keep It Working、Shearing Layers、Sweeping It Under the Rug 和 Reconstruction。<https://www.laputan.org/mud/>
- William J. Brown、Raphael C. Malveau、Hays W. McCormick III 和 Thomas J. Mowbray，*AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*，Wiley，1998 年。常常与泥球相伴的架构层面的反模式。<https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Martin Fowler，“Design Stamina Hypothesis”，martinfowler.com，2007 年。<https://martinfowler.com/bliki/DesignStaminaHypothesis.html>
- Martin Fowler，“Strangler Fig Application”，martinfowler.com。<https://martinfowler.com/bliki/StranglerFigApplication.html>
- Michael C. Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。为既没有接缝也没有测试的代码添加接缝和测试的技术。
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。用于在一个现有系统中划定边界的限界上下文和上下文映射。
- John Ousterhout，*A Philosophy of Software Design*，Yaknyam Press，2018 年。论复杂性是依赖关系和晦涩性的累积。
- Meir M. Lehman，“Programs, Life Cycles, and Laws of Software Evolution”，载于 *Proceedings of the IEEE*，1980 年。“复杂性会不断增加，除非有人做工作去降低它”的经验基础。
- Wikipedia，“Anti-pattern”。<https://en.wikipedia.org/wiki/Anti-pattern>
