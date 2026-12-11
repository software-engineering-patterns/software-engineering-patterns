---
title: 低耦合
slug: 低耦合
category: grasp
kind: pattern
summary: 在分配职责时，让各个类在设计所允许的范围内，依赖尽可能少的其他类，并且对它们知道得尽可能少。
aliases: []
tags:
  - grasp
  - coupling
  - modularity
  - dependency-management
related:
  - 高内聚
  - 信息专家
  - 间接
  - 受保护变化
  - 迪米特法则
  - 依赖倒置原则
  - 信息隐藏
  - 霰弹式修改
---
# 低耦合

## 概要

低耦合是 GRASP（General Responsibility Assignment Software Patterns，通用职责分配软件模式）中的一条原则，它要求你在分配一项职责的各种可能方式中，选择在类之间产生最少、最弱依赖的那一种。[耦合](https://en.wikipedia.org/wiki/Coupling_(computer_programming))衡量的是一个元素与其他元素之间连接得多紧密、对它们知道得多少，或者在多大程度上依赖于它们。耦合越少，改动就越能保持在局部，类就越容易被单独理解，各个部分也就越能在不拖累系统其余部分的情况下被复用和测试。

## 意图

让设计元素之间依赖的数量和强度保持在较低水平，使一个元素中的改动尽可能少地迫使其他地方发生改动。Larman 把它当作一条评估性原则：你用它来比较几种不同的设计，而不是把它当作一份能产生某种设计的配方。

## 问题

一家连锁五金店的库存系统有一个在夜间运行的补货作业。它的 `ReorderJob` 类看起来是这样的：

```typescript
class ReorderJob {
  async run() {
    const pg = new PgClient(process.env.DATABASE_URL!);
    const rows = await pg.query("SELECT * FROM stock s JOIN products p ON p.sku = s.sku WHERE s.on_hand < p.reorder_point");
    for (const row of rows) {
      const qty = row.reorder_point * 2 - row.on_hand;
      if (row.supplier_code === "ACME") await new AcmeSoapClient().placeOrder(row.sku, qty);
      else await new FastenCoRestClient(process.env.FASTENCO_KEY!).order({ item: row.sku, count: qty });
      await new SmtpMailer("smtp.internal").send("purchasing@example.com", `Reordered ${qty} of ${row.sku}`);
    }
  }
}
```

这一个类知道数据库驱动、两张表的 SQL 模式、补货公式、两家供应商的协议、邮件服务器，以及采购团队的邮箱地址。当数据库模式变化时，它会出错。当一家供应商修改了它的 API 时，它会出错。当采购部门想要一条 Slack 消息而不是电子邮件时，它也会出错。不准备一个数据库和两个供应商沙箱，你就无法测试补货公式。这些改动中的每一个，还会波及以同样风格编写的每一个其他类：这就是[霰弹式修改](../霰弹式修改/)坏味道，也是高耦合的标志性症状。

## 背景与制约因素

- **依赖是不可避免的。** 对象通过相互了解来进行协作。一个零耦合的设计做不了任何有用的事情。
- **有些依赖是稳定的，另一些是易变的。** 依赖于语言的标准库代价很低。依赖于供应商的 SDK、数据库模式或者另一个团队的内部类，则代价高昂。
- **不同种类的耦合强度不同。** 知道一个类型名比调用它的方法要弱，调用方法比读取它的字段要弱，读取字段又比继承它或者与它共享全局可变状态要弱。
- **解耦是有代价的。** 接口、事件和适配器会增加间接层、文件和概念。过多的解耦会让代码难以理解。
- **其他原则会朝另一个方向拉扯。** 把行为与数据放在一起（[信息专家](../信息专家/)）通常会降低耦合，但为了专注而拆分类（[高内聚](../高内聚/)）可能会增加连接的数量。

## 解决方案

当你分配一项职责时，按照各种备选方案产生的耦合程度对它们进行比较，并优先选择增加最少、最弱依赖的那一种，尤其是对那些可能会变化的东西的依赖。在实践中：

- **把工作交给已经知道数据的那个类**，这样就没有别人需要伸手进去拿数据了。信息专家和低耦合通常是一致的。
- **依赖于你自己拥有的狭窄接口**，而不是具体的基础设施类，使易变的细节位于一条稳定的边界之后（[依赖倒置原则](../依赖倒置原则/)）。
- **传递一个函数所需要的数据**，而不是恰好包含这些数据的整个对象图。
- **只与直接的协作者交谈**，遵循[迪米特法则](../迪米特法则/)，而不是沿着其他对象内部的链条一路导航。
- **把设计决策隐藏**在做出这些决策的模块之内，这就是 Parnas 的[信息隐藏](https://en.wikipedia.org/wiki/Information_hiding)。
- **在耦合已经存在的地方创建对象**（参见[创建者](../创建者/)），并注入其余的东西。

经典的结构化设计文献为耦合强度提供了一套词汇。从最强（最差）到最弱依次是：内容耦合（伸手进入另一个模块的内部）、公共耦合（共享的全局数据）、控制耦合（传递操纵另一个模块逻辑的标志）、标记耦合（在只需要一部分时传递整条记录）以及数据耦合（只传递所需要的值）。后来的工作增加了更细致的区分，尤其是[共生性](https://en.wikipedia.org/wiki/Connascence)（connascence），这是 Meilir Page-Jones 在 1990 年代提出的一套描述耦合种类的词汇。

## 结构

```mermaid
classDiagram
    class ReorderJob {
        +run() Promise~ReorderSummary~
    }
    class StockLevels {
        <<interface>>
        +belowReorderPoint() Promise~StockItem[]~
    }
    class SupplierOrders {
        <<interface>>
        +place(supplierCode, sku, quantity) Promise~string~
    }
    class Notifier {
        <<interface>>
        +notify(summary) Promise~void~
    }
    class ReorderPolicy {
        +quantityFor(item) number
    }
    ReorderJob --> StockLevels
    ReorderJob --> SupplierOrders
    ReorderJob --> Notifier
    ReorderJob --> ReorderPolicy
    StockLevels <|.. PostgresStockLevels
    SupplierOrders <|.. SupplierRouter
    Notifier <|.. EmailNotifier
```

`ReorderJob` 现在依赖于三个小接口和一个普通的策略类，它们全都由库存模块自己定义。具体的实现依赖于这些接口，而不是反过来。模式的改动只触及 `PostgresStockLevels`；供应商的改动只触及路由器或者某一个适配器；一种新的通知渠道只是一个新的 `Notifier`。

## 示例

```typescript
interface StockItem { sku: string; supplierCode: string; onHand: number; reorderPoint: number }

interface StockLevels { belowReorderPoint(): Promise<StockItem[]> }
interface SupplierOrders { place(supplierCode: string, sku: string, quantity: number): Promise<string> }
interface Notifier { notify(summary: ReorderSummary): Promise<void> }

interface ReorderSummary { placed: { sku: string; quantity: number; reference: string }[]; failed: string[] }

// Pure rule: data coupling only. Takes the values it needs, returns a number.
class ReorderPolicy {
  constructor(private readonly targetMultiplier = 2) {}

  quantityFor(item: Pick<StockItem, "onHand" | "reorderPoint">): number {
    return Math.max(0, item.reorderPoint * this.targetMultiplier - item.onHand);
  }
}

class ReorderJob {
  constructor(
    private readonly stock: StockLevels,
    private readonly suppliers: SupplierOrders,
    private readonly notifier: Notifier,
    private readonly policy: ReorderPolicy,
  ) {}

  async run(): Promise<ReorderSummary> {
    const summary: ReorderSummary = { placed: [], failed: [] };
    for (const item of await this.stock.belowReorderPoint()) {
      const quantity = this.policy.quantityFor(item);
      if (quantity === 0) continue;
      try {
        const reference = await this.suppliers.place(item.supplierCode, item.sku, quantity);
        summary.placed.push({ sku: item.sku, quantity, reference });
      } catch {
        summary.failed.push(item.sku);
      }
    }
    await this.notifier.notify(summary);
    return summary;
  }
}
```

供应商之间的差异被限制在一个路由器之中，它把一个供应商代码映射到一个适配器上。只有适配器才知道每一家供应商的协议：

```typescript
interface SupplierAdapter { order(sku: string, quantity: number): Promise<string> }

class SupplierRouter implements SupplierOrders {
  constructor(private readonly adapters: ReadonlyMap<string, SupplierAdapter>) {}

  place(supplierCode: string, sku: string, quantity: number): Promise<string> {
    const adapter = this.adapters.get(supplierCode);
    if (!adapter) return Promise.reject(new Error(`no adapter for supplier ${supplierCode}`));
    return adapter.order(sku, quantity);
  }
}
```

组合根是唯一知道每一个具体类的地方：

```typescript
const job = new ReorderJob(
  new PostgresStockLevels(pool),
  new SupplierRouter(new Map([["ACME", new AcmeAdapter(acmeConfig)], ["FASTENCO", new FastenCoAdapter(fastenCoKey)]])),
  new EmailNotifier(mailer, "purchasing@example.com"),
  new ReorderPolicy(2),
);
await job.run();
```

而一个测试不需要任何数据库、供应商或邮件服务器：

```typescript
const sent: ReorderSummary[] = [];
const testJob = new ReorderJob(
  { belowReorderPoint: async () => [{ sku: "BOLT-M8", supplierCode: "ACME", onHand: 30, reorderPoint: 100 }] },
  { place: async (_code, sku, qty) => `PO-${sku}-${qty}` },
  { notify: async (s) => { sent.push(s); } },
  new ReorderPolicy(2),
);
const result = await testJob.run();
// result.placed[0] => { sku: "BOLT-M8", quantity: 170, reference: "PO-BOLT-M8-170" }
```

现在数一数每个类知道些什么。`ReorderPolicy` 知道两个数字。`ReorderJob` 知道它自己拥有的四个抽象。每一个适配器知道一个外部系统。而原来的那个类知道一切。

## 何时使用

- 总是可以用，作为比较两种职责分配方式时的一个视角。它是一个决胜规则，使用它很少会造成伤害。
- 一个领域中的改动不断迫使不相关的类进行修改。
- 没有真实的数据库、网络或时钟，类就无法进行单元测试。
- 代码沿着对象链条伸手（`a.b().c().d`），或者读取其他类的字段来做决策。
- 共享的全局或模块级可变状态在许多地方被读取和写入。
- 不同团队拥有的模块相互依赖于对方的内部，所以团队无法独立发布。

## 何时不使用

- 依赖的是一些稳定而基础的东西：语言的标准库、一个成熟的集合类型、一个你已经决定采用的成熟框架。把 `Array` 或 `Date` 隐藏在接口之后，只会增加成本，而没有任何好处。
- 两个类总是一起变化，并且属于同一个概念。在它们之间强行加一个接口，会掩盖它们真实的关系；把它们合并，或者把它们放在同一个模块中。
- 代码是一个短命的脚本、一个原型或者一次性的迁移，预计不会发生变化。
- 解耦需要为没有人提出过的变化编写臆测性的接口。那就是[夸夸其谈通用性](../夸夸其谈通用性/)。
- 性能攸关的内层循环，在那里接口或事件带来的间接层有经过测量的代价。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 改动保持在局部；更少的连锁反应 | 更多的接口、适配器和连接代码 |
| 类更容易被单独理解 | 端到端地跟踪一个请求，意味着要在更多的文件之间跳转 |
| 单元可以用简单的伪对象进行测试 | 过度抽象的设计会掩盖系统实际在做什么 |
| 各个部分可以被独立地复用和替换 | 间接层可能会掩盖性能特征 |
| 团队可以更加独立地工作和发布 | 把耦合往下推，有时只是把它转移到了配置或运行时的连接中 |

核心矛盾在于，耦合不是一种需要被消灭的恶，而是一种需要明智地花费的成本。有些耦合正是设计的要点：一个订单必须知道它的明细行。低耦合要求你把这份预算花在稳定的东西上，以及反映领域的关系上，而避免把它花在易变的细节或附带的知识上。把它与高内聚搭配使用：两者一起描述了内部紧密、彼此之间松散的模块。

## 实现要点

- **衡量依赖，而不仅仅是类。** 静态分析工具会报告传入耦合和传出耦合（有多少模块依赖于某个模块，以及它依赖于多少模块）。一个在两方面数值都很高的模块是脆弱而核心的。
- **留意强度，而不仅仅是数量。** 通过一个狭窄接口进行的五次调用，好过一次直接访问另一个模块内部的字段。
- **拥有你所依赖的接口。** 在库存模块中定义 `StockLevels`，而不是在数据库模块中定义。这能让依赖的箭头指向稳定的策略。
- **事件可以减少时间耦合和调用耦合。** 发布“库存已补货”而不是直接调用采购模块，可以让新的监听者出现而无需修改发布者，其代价是更难追踪。
- **不要把耦合藏在全局变量里。** 一个服务定位器或者一个全局注册表消除了可见的导入，却保留了耦合，只不过现在它变得不可见了。优先使用显式的构造函数参数。
- **有意识地使用[间接](../间接/)和[受保护变化](../受保护变化/)。** 它们是 GRASP 在某个特定的变化点上降低耦合的机制。

## 已知应用

- 由通过文本流进行通信的小程序构成的 Unix 哲学，是在大尺度上对数据耦合的一次实践。
- Visual Studio Code 等编辑器中的插件架构暴露了一个狭窄的扩展 API，使扩展不依赖于编辑器的内部。
- 端口与适配器（[六边形架构](../六边形架构/)）围绕“领域只依赖于它自己拥有的接口”这一原则来构建整个应用程序。

## 相关模式

- [高内聚](../高内聚/)：它的搭档原则；一个内聚的模块往往需要更少的外部连接。
- [信息专家](../信息专家/)：把行为与它的数据放在一起，通常会降低耦合。
- [间接](../间接/)：引入一个中间对象来解耦另外两个对象。
- [受保护变化](../受保护变化/)：专门在预测到的变化点上降低耦合。
- [迪米特法则](../迪米特法则/)：一条限制对象之间结构性耦合的具体规则。
- [依赖倒置原则](../依赖倒置原则/)：让高层策略独立于低层细节。
- [信息隐藏](../信息隐藏/)：Parnas 的奠基性思想；被隐藏的决策无法让其他模块与它们耦合。
- [霰弹式修改](../霰弹式修改/)：标志着高耦合的代码坏味道。

## 参考文献与延伸阅读

- Craig Larman，*Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*，第 3 版，Prentice Hall，2004 年。作为 GRASP 评估性原则的低耦合。
- W. P. Stevens、G. J. Myers 和 L. L. Constantine，“Structured Design”，*IBM Systems Journal*，第 13 卷第 2 期，1974 年。把耦合和内聚作为设计度量引入的论文。
- Edward Yourdon 和 Larry L. Constantine，*Structured Design: Fundamentals of a Discipline of Computer Program and Systems Design*，Prentice Hall，1979 年。专著篇幅的论述，包括耦合的各个级别。
- David L. Parnas，“On the Criteria To Be Used in Decomposing Systems into Modules”，*Communications of the ACM*，1972 年。<https://doi.org/10.1145/361598.361623>
- Vlad Khononov，*Balancing Coupling in Software Design: Universal Design Principles for Architecting Modular Software Systems*，Addison-Wesley，2024 年。
- Robert C. Martin，*Agile Software Development: Principles, Patterns, and Practices*，Prentice Hall，2002 年。依赖倒置以及包的耦合度量。
- Wikipedia，“Coupling (computer programming)”。<https://en.wikipedia.org/wiki/Coupling_(computer_programming)>
- Wikipedia，“GRASP (object-oriented design)”。<https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
