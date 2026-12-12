---
title: 上帝对象
slug: 上帝对象
category: anti-patterns
kind: anti-pattern
summary: 一个类知道得太多、做得太多，于是系统中的每一次修改都必须经过它。
aliases:
  - 大块头
  - 上帝类
  - 房车
  - The Blob
  - God Class
  - Winnebago
tags:
  - object-oriented-design
  - cohesion
  - coupling
  - maintainability
  - refactoring
related:
  - 过大的类
  - 提炼类
  - 单一职责原则
  - 高内聚
  - 低耦合
  - 发散式变化
  - 大泥球
  - 贫血领域模型
---
# 上帝对象

## 概要

上帝对象是这样一个单一的类：它汇集了一个系统的大部分数据和行为，而它周围的类则萎缩成了被动的数据容器或单薄的辅助类。它知道每一张表，与每一个服务交流，掌握着每一条业务规则，所以几乎任何一个功能需求最后都会落到“然后我们修改 OrderManager”上。结果是一个没有人能完全理解、每个团队都在同时编辑、并且很难安全地测试或修改的类。

## 别名

大块头（The Blob），这是 Brown、Malveau、McCormick 和 Mowbray 在 *AntiPatterns*（1998 年）中所使用的名称。上帝类（God Class）是度量文献中的常用名称，Lanza 和 Marinescu 在其中为它定义了检测规则。Brown 等人还提到了“房车”（Winnebago）作为另一个名称。在日常交谈中，你会听到“那个管理器类”、“吞掉了整个代码库的工具类”，或者干脆就是那个每个人都害怕打开的类的名字。

## 症状

通常无需任何工具就能发现一个上帝对象，但这些迹象值得说出名字，以便团队能够就它们达成一致：

- **规模与它的邻居严重不成比例。** 一个有着几千行代码和几十个公有方法的类，旁边是一些只有寥寥几个方法的类。这与[过大的类](../过大的类/)代码异味有重叠，后者常常是第一个可见的症状。
- **一个含糊的、无所不包的名字。** `Manager`、`Controller`、`System`、`Engine`、`Processor`、`Service`，或者应用程序自己的名字。如果你无法不用“和”字在一句话中说出它的职责，那么它就有好几个职责。
- **低[内聚](https://en.wikipedia.org/wiki/Cohesion_(computer_science))。** 一组组字段被一组组方法使用，而这些方法从不触及其他的组。定价方法使用税率表；运输方法使用承运商客户端；没有任何东西同时使用两者。
- **高扇入和高扇出。** 许多类依赖于它，而它也依赖于许多类：数据库、邮件发送器、支付网关、日志记录器、功能开关。用度量的术语来说，它与系统其余部分的[耦合](https://en.wikipedia.org/wiki/Coupling_(computer_programming))是极端的。
- **围绕着它旋转的数据类。** 其他的“对象”只是一袋袋的 getter 和 setter。上帝对象伸手进入它们，计算一些东西，再把结果写回去，Riel 把这种模式称为上帝类问题的一种行为形式。
- **合并冲突集中在一个文件中。** 版本控制历史显示，几乎每一个拉取请求中都有同一个文件，来自每一个团队。这是完全规模的[发散式变化](../发散式变化/)异味。
- **需要整个世界的测试。** 创建一个实例需要一个数据库连接、一个 SMTP（简单邮件传输协议）客户端、一个时钟和一个配置对象，所以这个类大多是端到端地进行测试，或者根本不进行测试。

## 成因

没有人一开始就打算写一个上帝对象。它是一次一个合理的决定成长起来的：

- **披着对象外衣的过程式思维。** Brown 等人把大块头追溯到习惯于过程式设计的开发者，他们把“主程序”放在一个类中，而把数据放在其他的类中。Riel 的启发式规则指出了同样的失败：一个由一个控制器类和许多数据类组成的设计，是穿着面向对象戏服的过程式设计。
- **阻力最小的路径。** 已经拥有数据库句柄、已登录用户和配置的那个类，是添加下一个方法最容易的地方。每一次添加都很小，并且在局部上是合理的。
- **没有为设计预留时间。** 在截止日期的压力之下，给现有的类添加一个方法只需要十分钟；找到或创建正确的归宿则需要一个小时和一次讨论。这种捷径以[技术债务](https://en.wikipedia.org/wiki/Technical_debt)的形式累积起来。
- **不清晰的领域边界。** 当团队还没有为领域中的概念（定价、履约、顾客通知）命名时，代码就没有别的地方可去。
- **对这个类本身的恐惧。** 一旦一个类变得庞大而又缺乏测试，人们就会避免重构它，而只是往里面添加东西，这让它变得更大、更可怕。
- **误读了框架的惯例。** “胖模型，瘦控制器”或者每个功能一个应用服务，可能会变成一个拥有一切的单一模型或服务。

## 后果

- **每一次修改都有风险。** 因为这个类持有被不相关的功能所使用的共享可变状态，一次对退款的修复可能会破坏开票功能。任何一次编辑的影响范围都是整个类。
- **理解成本很高。** 为了修改一个行为，你必须阅读并理解许多不相关行为的代码，因为它们共享字段和私有的辅助方法。
- **测试缓慢而肤浅。** 单元测试需要复杂的准备工作，或者被完全跳过。覆盖率看起来不错，而边界情况却没有被测试到。
- **复用是不可能的。** 你无法把税费计算带到另一个服务中，而不同时带上邮件客户端和 ORM（对象关系映射）会话。
- **团队之间的争用。** 好几个团队编辑同一个文件会产生合并冲突，并把工作串行化。根据[康威定律](https://en.wikipedia.org/wiki/Conway%27s_law)，上帝对象常常反映出一个没有人清晰地拥有核心领域的组织。
- **性能和资源问题。** Brown 等人指出，大块头类常常会加载远远超出某个给定操作所需要的数据，因为这个类的构造函数或初始化程序会为所有人准备好所有的东西。
- **它会吸引更多同类的东西。** 它变得越大，就越会成为下一个功能的自然归宿，所以问题会不断加剧。

## 示例

下面是一个网上商店中的订单处理类。它最初是“下订单的那个东西”，现在却负责定价、税费、库存、支付、运输、电子邮件和报表。

```typescript
interface LineItem { sku: string; quantity: number; unitPriceCents: number }
interface Order {
  id: string;
  customerId: string;
  items: LineItem[];
  shippingAddress: { country: string; region: string; postalCode: string };
  status: "pending" | "paid" | "shipped" | "canceled";
  totalCents?: number;
}

export class OrderManager {
  private taxRates = new Map<string, number>([["US-CA", 0.0725], ["US-NY", 0.04]]);
  private stock = new Map<string, number>();
  private dailyRevenueCents = 0;

  constructor(
    private readonly db: Database,
    private readonly paymentGateway: PaymentGateway,
    private readonly mailer: Mailer,
    private readonly carrier: CarrierApi,
  ) {}

  async placeOrder(order: Order, cardToken: string): Promise<Order> {
    // Inventory
    for (const item of order.items) {
      const available = this.stock.get(item.sku) ?? (await this.db.stockFor(item.sku));
      if (available < item.quantity) throw new Error(`Out of stock: ${item.sku}`);
    }

    // Pricing and promotions
    let subtotal = order.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
    const customer = await this.db.customer(order.customerId);
    if (customer.loyaltyTier === "gold") subtotal = Math.round(subtotal * 0.9);
    if (subtotal > 10_000) subtotal -= 500;

    // Tax
    const regionKey = `${order.shippingAddress.country}-${order.shippingAddress.region}`;
    const tax = Math.round(subtotal * (this.taxRates.get(regionKey) ?? 0));

    // Shipping
    const quote = await this.carrier.quote(order.shippingAddress, order.items.length);
    const total = subtotal + tax + quote.cents;

    // Payment
    const charge = await this.paymentGateway.charge(cardToken, total, order.id);
    if (!charge.ok) throw new Error(`Payment declined: ${charge.reason}`);

    // Persistence and inventory update
    for (const item of order.items) {
      const left = (this.stock.get(item.sku) ?? 0) - item.quantity;
      this.stock.set(item.sku, left);
      await this.db.setStock(item.sku, left);
    }
    const saved = { ...order, status: "paid" as const, totalCents: total };
    await this.db.saveOrder(saved);

    // Notification and reporting
    await this.mailer.send(customer.email, "Order confirmed", `Total: ${total / 100}`);
    this.dailyRevenueCents += total;
    return saved;
  }

  async cancelOrder(orderId: string): Promise<void> { /* refunds, restock, email, revenue... */ }
  async shipOrder(orderId: string): Promise<void> { /* carrier label, email, status... */ }
  dailyRevenueReport(): string { return `Revenue today: ${this.dailyRevenueCents / 100}`; }
  updateTaxRate(region: string, rate: number): void { this.taxRates.set(region, rate); }
  // ...plus 40 more methods for returns, gift cards, invoices, CSV exports
}

declare interface Database {
  stockFor(sku: string): Promise<number>;
  setStock(sku: string, qty: number): Promise<void>;
  customer(id: string): Promise<{ email: string; loyaltyTier: "standard" | "gold" }>;
  saveOrder(order: Order): Promise<void>;
}
declare interface PaymentGateway { charge(token: string, cents: number, ref: string): Promise<{ ok: boolean; reason?: string }> }
declare interface Mailer { send(to: string, subject: string, body: string): Promise<void> }
declare interface CarrierApi { quote(addr: Order["shippingAddress"], parcels: number): Promise<{ cents: number }> }
```

看一看在这里进行一次修改的代价。财务团队想要一条针对数字商品的新税费规则：他们必须编辑仓库团队为库存预留而编辑、营销团队为促销而编辑的同一个方法。测试金卡会员折扣需要一个假的承运商、一个假的支付网关和一个假的邮件发送器，而它们与折扣毫无关系。而 `dailyRevenueCents` 存在于处理了该请求的那个实例的内存中，这是一个没有人注意到的缺陷，因为报表被埋在了结账逻辑之中。

## 重构后的方案

治疗的方法是找出隐藏在这个类中的各个独立的职责，并给每一个职责一个归宿，反复地应用[单一职责原则](../单一职责原则/)和[提炼类](../提炼类/)。每一个被提炼出来的类在内部应当具有[高内聚](../高内聚/)，与其他类之间则应当具有[低耦合](../低耦合/)。遵循[信息专家](../信息专家/)，行为被移到它所使用的数据旁边。

```typescript
// Pricing: pure, no I/O, trivially testable.
export class PricingPolicy {
  subtotalFor(items: LineItem[], tier: "standard" | "gold"): number {
    let subtotal = items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
    if (tier === "gold") subtotal = Math.round(subtotal * 0.9);
    if (subtotal > 10_000) subtotal -= 500;
    return subtotal;
  }
}

export class TaxCalculator {
  constructor(private readonly rates: ReadonlyMap<string, number>) {}
  taxFor(subtotalCents: number, address: Order["shippingAddress"]): number {
    const rate = this.rates.get(`${address.country}-${address.region}`) ?? 0;
    return Math.round(subtotalCents * rate);
  }
}

export class Inventory {
  constructor(private readonly db: Pick<Database, "stockFor" | "setStock">) {}
  async ensureAvailable(items: LineItem[]): Promise<void> {
    for (const item of items) {
      if ((await this.db.stockFor(item.sku)) < item.quantity) {
        throw new Error(`Out of stock: ${item.sku}`);
      }
    }
  }
  async reserve(items: LineItem[]): Promise<void> {
    for (const item of items) {
      await this.db.setStock(item.sku, (await this.db.stockFor(item.sku)) - item.quantity);
    }
  }
}

export type OrderEvent = { type: "order-paid"; order: Order; email: string };

// Checkout only coordinates. It owns no business rules of its own.
export class CheckoutService {
  constructor(
    private readonly inventory: Inventory,
    private readonly pricing: PricingPolicy,
    private readonly tax: TaxCalculator,
    private readonly carrier: CarrierApi,
    private readonly payments: PaymentGateway,
    private readonly orders: Pick<Database, "customer" | "saveOrder">,
    private readonly publish: (event: OrderEvent) => Promise<void>,
  ) {}

  async placeOrder(order: Order, cardToken: string): Promise<Order> {
    await this.inventory.ensureAvailable(order.items);
    const customer = await this.orders.customer(order.customerId);
    const subtotal = this.pricing.subtotalFor(order.items, customer.loyaltyTier);
    const tax = this.tax.taxFor(subtotal, order.shippingAddress);
    const shipping = await this.carrier.quote(order.shippingAddress, order.items.length);
    const total = subtotal + tax + shipping.cents;

    const charge = await this.payments.charge(cardToken, total, order.id);
    if (!charge.ok) throw new Error(`Payment declined: ${charge.reason}`);

    await this.inventory.reserve(order.items);
    const paid: Order = { ...order, status: "paid", totalCents: total };
    await this.orders.saveOrder(paid);
    await this.publish({ type: "order-paid", order: paid, email: customer.email });
    return paid;
  }
}

// Usage: confirmation email and revenue reporting subscribe to events instead
// of living inside checkout.
const pricing = new PricingPolicy();
console.assert(pricing.subtotalFor([{ sku: "MUG-01", quantity: 2, unitPriceCents: 1_500 }], "gold") === 2_700);
```

现在，每一项策略都只有一个修改的理由和一个所有者。定价规则用普通的值在几微秒之内就能完成测试。通知和收入报表对一个 `order-paid` 事件作出反应（参见[观察者模式](../观察者模式/)），所以一个新的订阅者永远不会触及结账逻辑。`CheckoutService` 仍然是最忙碌的类，但它负责协调而不是作出决定，而这正是一个[服务层](../服务层/)本应承担的工作。

在一个真实的代码库中，你很少会在一次提交中完成这些工作。遵循 Feathers 和 Fowler 的做法，一个安全的步骤序列是：

1. **固定当前的行为**：用特征测试包围上帝对象的公有方法，即使是粗粒度的测试也可以。
2. **绘制出各个簇。** 列出每一个字段以及使用它的方法。那些彼此之间共享字段、而不与其他方法共享字段的方法组，就是你的候选类。
3. **首先提炼最纯粹的簇**，通常是诸如定价或税费之类的计算，使用[提炼函数](../提炼函数/)、[搬移函数](../搬移函数/)和[搬移字段](../搬移字段/)。
4. **在上帝对象上留下一个委托方法**，使调用方能够继续工作，然后迁移调用方并删除这个委托。
5. **重复**处理那些 I/O 繁重的簇，注入狭窄的接口（`Pick<Database, ...>`），而不是整个依赖。
6. **在足够好的时候停下来。** 目标是一个人能够装在脑子里的类，而不是数量最多的类。

小心不要摆向相反的失败。把每一个方法都提炼到它自己的类中，或者把所有的数据都留在记录中而让逻辑存在于“服务”类之中，会产生一个[贫血领域模型](../贫血领域模型/)或者一大群[幽灵类](../幽灵类/)类。目标是那些既拥有自己的数据、又拥有作用于这些数据的行为的对象。

## 何时使用

上帝对象从来都不是一个目标，但在少数情况下，一个宽泛的、居于中心的类是一个合理的、有意为之的选择：

- **小脚本和原型。** 一个只有一个类的 300 行命令行工具是没有问题的。这个反模式关乎的是增长和共享的修改，而不是一个单一的类的存在。
- **一个真正的外观。** 一个[外观模式](../外观模式/)在一个子系统之上提供一个宽泛的接口，但它进行委托而不是实现。如果每一个方法都只是一行转发，那么有许多方法也是可以接受的。
- **组合根和配置。** 应用程序把它的依赖关系装配在一起的地方，理所当然地知道所有的东西。它应当只构造对象，而不运行业务逻辑。
- **生成的代码。** 从一个模式生成的协议桩代码或 ORM 客户端可以非常庞大，而没有维护成本，因为没有人会手工编辑它们。
- **你即将淘汰的遗留代码。** 如果一个模块正在通过一个[绞杀者无花果应用](../绞杀者无花果应用/)被替换，那么重构它的上帝类可能是白费力气。遏制它，测试它的边缘，然后继续前进。

## 何时不使用

- **当不止一个团队或一个人经常修改这个类时。** 合并冲突和协调成本会随着每一位贡献者而增长，而这个类会成为交付的瓶颈。
- **当这个类把领域规则与基础设施混合在一起时。** 紧挨着 SQL 和 HTTP 调用的定价逻辑无法被单独地测试或修改。
- **当代码预计要存续并不断增长时。** 每一个新功能都会让这个类之后更难拆分，所以要趁着成本还低的时候开始分离职责。
- **当单元测试需要复杂的准备工作时。** 如果测试一个行为意味着构造整个世界，那么这个类拥有的东西就太多了。
- **当一个功能中的修改不断地破坏另一个功能时。** 那是单个类内部的[发散式变化](../发散式变化/)，也是应当拆分它的最清晰的信号。

## 相关模式

- [过大的类](../过大的类/)：通常预示着一个上帝对象的代码异味；上帝对象是一个同时还集中了控制权的过大的类。
- [提炼类](../提炼类/)：把它拆开的主要重构手法。
- [单一职责原则](../单一职责原则/)：上帝对象最直接地违反的原则。
- [高内聚](../高内聚/)和[低耦合](../低耦合/)：重构后的设计所追求的 GRASP（通用职责分配软件模式）目标。
- [发散式变化](../发散式变化/)：当不相关的修改全都落在同一个类中时你所感受到的异味。
- [大泥球](../大泥球/)：系统层面的亲戚；上帝对象常常是泥球那致密的中心。
- [贫血领域模型](../贫血领域模型/)：同一种失衡的数据类一侧，也是重构时需要避开的陷阱。
- [依恋情结](../依恋情结/)：上帝对象中那些使用另一个类的数据多于使用它自己的数据的方法，应当被移到那里去。

## 参考文献与延伸阅读

- William J. Brown、Raphael C. Malveau、Hays W. "Skip" McCormick III 和 Thomas J. Mowbray，*AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*，Wiley，1998 年。关于“The Blob”的一章是对这个反模式的权威描述。
- Arthur J. Riel，*Object-Oriented Design Heuristics*，Addison-Wesley，1996 年。关于均匀地分布系统智能以及避免上帝类的启发式规则。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。涵盖了 Large Class 和 Divergent Change 异味以及 Extract Class 重构手法。<https://refactoring.com/>
- Michele Lanza 和 Radu Marinescu，*Object-Oriented Metrics in Practice*，Springer，2006 年。为上帝类定义了一种基于度量的检测策略。
- Michael C. Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。在拆分过大的类之前把它们纳入测试的技术。
- Robert C. Martin，*Agile Software Development, Principles, Patterns, and Practices*，Prentice Hall，2002 年。对单一职责原则最早的成书篇幅的论述。
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。为领域概念命名如何给行为提供一个安身之所。
- Wikipedia，“God object”。<https://en.wikipedia.org/wiki/God_object>
- Wikipedia，“Anti-pattern”。<https://en.wikipedia.org/wiki/Anti-pattern>
