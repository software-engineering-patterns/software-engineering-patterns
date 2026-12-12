---
title: 关注点分离
slug: 关注点分离
category: principles
kind: principle
summary: 对系统进行划分，使每个部分只处理一个关注点，让你可以推理、修改和测试这个关注点，而无需把其他所有关注点都记在脑子里。
aliases:
  - SoC
tags:
  - modularity
  - architecture
  - design
  - maintainability
related:
  - 单一职责原则
  - 信息隐藏
  - 分层架构
  - 模型-视图-控制器
  - 六边形架构
  - 高内聚
  - 模块模式
  - 上帝对象
---
# 关注点分离

## 概要

关注点分离（SoC，Separation of Concerns）说的是，一个复杂的问题应当被拆分成若干个不同的关注点，即可以各自被单独理解和处理的方面或议题。在软件中，这通常意味着把业务规则、持久化、展示、传输和安全之类的东西放在代码中各自独立的部分，并通过狭窄的接口把它们连接起来。回报是你可以一次只思考一件事情，而这是人们管理大型系统的唯一方式。

## 表述

一个沿用 Dijkstra 思路的可用表述：

> 为了一个问题的各个方面自身的一致性，单独地研究和处理每一个方面，同时清楚它只是诸多方面之一；然后组织系统的结构，使每一个关注点都住在属于它自己的地方。

“关注点”是某个人关心系统某一部分的任何一个独特理由：一位忠实顾客能得到什么折扣，一个订单是如何存储的，一个价格是如何显示的，谁可以看到它，页面加载得有多快。这条原则要求你组织代码，使这些理由不会纠缠在同样的几行代码中。

## 起源

Edsger W. Dijkstra 在他 1974 年的文章“On the Role of Scientific Thought”（EWD 447）中提出了这个说法。他引用了自己写给一位同事的一封信，把明智的思考描述为愿意“为了一个方面自身的一致性，深入地、孤立地研究自己课题的这一个方面，同时始终清楚自己只是在处理诸多方面中的一个”。他接着写道：

> 我们知道一个程序必须是正确的，我们可以只从这个视角来研究它；我们也知道它应当是高效的，可以说，我们可以改天再研究它的效率。

他把这称为“关注点分离”，它“即使不可能做到完美，也仍然是”他所知道的“有效地整理自己思绪的唯一可用的技术”。

注意，Dijkstra 原本的意思关乎思考，而不是文件和文件夹。他所分离的关注点是正确性和效率之类的品质。软件工程很快就把这个思想应用到了程序结构上。David Parnas 1972 年关于把系统分解为模块的论文引入了[信息隐藏](../信息隐藏/)，为模块边界应当划在哪里给出了一个具体的标准。分层的操作系统、来自 Smalltalk-80 的[模型-视图-控制器](../模型-视图-控制器/)模式，以及网页上 HTML 结构与 CSS 展示的分离，都是同一思想的应用。

在 1990 年代，由 Gregor Kiczales 领导的施乐帕洛阿尔托研究中心（Xerox PARC）的研究人员注意到，有些关注点，例如日志记录、事务和安全，拒绝待在一个模块之中：它们横跨许多模块。他们 1997 年的论文“Aspect-Oriented Programming”把它们命名为[横切关注点](https://en.wikipedia.org/wiki/Cross-cutting_concern)，并提出了分离它们的语言支持，这塑造了 AspectJ 等工具。

## 解释

[关注点分离](https://en.wikipedia.org/wiki/Separation_of_concerns)之所以有效，是因为人类的工作记忆很小。如果一个函数混合了税额计算、SQL、HTTP 状态码和 HTML 转义，你不读另外三样，就无法修改税务规则；没有一个数据库和一个网页服务器，你也无法测试税务规则。把它们分开，每一部分就小到足以被完全理解。

关注点可以沿着好几条轴线进行分离：

- **按技术层次。** 展示、应用逻辑、领域规则和数据访问，就像在[分层架构](../分层架构/)中那样。
- **按业务能力。** 计费、物流和商品目录各自拥有自己的代码和数据。
- **按品质或方面。** 正确性、性能、安全和可观测性在不同的地方或不同的阶段中处理。中间件和装饰器是这里常用的工具。
- **按时间。** 解析、校验、计算和输出作为一条管道中的独立阶段。
- **按视角。** 为不同的利益相关者准备不同的文档或模型，就像在架构视图模型中那样。

轴线很重要。按层次分离，让更换数据库变得容易，而让端到端地修改一个功能变得困难，因为每一个功能都会触及每一层。按能力分离则恰好相反。大多数成熟的系统把两者结合起来：在顶层按能力划分，在每个能力内部按层次划分。

SoC 是几条更具体的原则的源头。[单一职责原则](../单一职责原则/)把它应用于类和模块，把关注点定义为变更请求的一个来源。信息隐藏把它应用于设计决策，把每一个可能变化的决策放在一个接口之后。[高内聚](../高内聚/)衡量的是一个模块在多大程度上坚守了它的关注点。

## 示例

一家网店有一个用于下单的接口。下面是一个把每一个关注点都编织进一个处理器中的版本：

```typescript
// Everything in one place: HTTP, validation, pricing, persistence, and email.
async function placeOrderHandler(req: Request): Promise<Response> {
  const body = await req.json() as { customerId?: string; items?: { sku: string; qty: number }[] };
  if (!body.customerId || !body.items?.length) {
    return new Response(JSON.stringify({ error: "invalid order" }), { status: 400 });
  }
  let total = 0;
  for (const item of body.items) {
    const row = await db.query("SELECT price_cents FROM products WHERE sku = $1", [item.sku]);
    total += row.price_cents * item.qty;
  }
  const loyal = (await db.query("SELECT tier FROM customers WHERE id = $1", [body.customerId])).tier === "gold";
  if (loyal) total = Math.round(total * 0.9);
  const { id } = await db.query("INSERT INTO orders (customer_id, total_cents) VALUES ($1, $2) RETURNING id", [body.customerId, total]);
  await smtp.send(body.customerId, `Order ${id} confirmed: $${(total / 100).toFixed(2)}`);
  return new Response(JSON.stringify({ id, total }), { status: 201 });
}

declare const db: { query(sql: string, params: unknown[]): Promise<any> };
declare const smtp: { send(customerId: string, text: string): Promise<void> };
```

要测试金卡会员的折扣，你需要一个装有商品和客户的数据库，以及一个 SMTP 桩。要切换到另一个数据库，你必须编辑定价代码。要增加第二个入口，比如一个替合作伙伴下单的消息队列消费者，你就不得不复制整段代码。

下面是同样的行为，各个关注点被分离开来：

```typescript
// Domain: pure pricing rules, no I/O.
export type LoyaltyTier = "standard" | "gold";
export interface PricedLine { readonly sku: string; readonly qty: number; readonly unitPriceCents: number }

export function orderTotalCents(lines: readonly PricedLine[], tier: LoyaltyTier): number {
  const subtotal = lines.reduce((sum, line) => sum + line.unitPriceCents * line.qty, 0);
  return tier === "gold" ? Math.round(subtotal * 0.9) : subtotal;
}

// Ports: what the application needs from the outside world.
export interface Catalog { unitPriceCents(sku: string): Promise<number> }
export interface Customers { tierOf(customerId: string): Promise<LoyaltyTier> }
export interface Orders { save(customerId: string, totalCents: number): Promise<string> }
export interface Notifier { orderConfirmed(customerId: string, orderId: string, totalCents: number): Promise<void> }

// Application: orchestrates one use case.
export interface PlaceOrder { customerId: string; items: readonly { sku: string; qty: number }[] }

export class OrderService {
  constructor(
    private readonly catalog: Catalog,
    private readonly customers: Customers,
    private readonly orders: Orders,
    private readonly notifier: Notifier,
  ) {}

  async place(command: PlaceOrder): Promise<{ id: string; totalCents: number }> {
    const lines = await Promise.all(
      command.items.map(async (item) => ({ ...item, unitPriceCents: await this.catalog.unitPriceCents(item.sku) })),
    );
    const totalCents = orderTotalCents(lines, await this.customers.tierOf(command.customerId));
    const id = await this.orders.save(command.customerId, totalCents);
    await this.notifier.orderConfirmed(command.customerId, id, totalCents);
    return { id, totalCents };
  }
}

// Transport: HTTP parsing and status codes only.
export function placeOrderHttp(service: OrderService) {
  return async (req: Request): Promise<Response> => {
    const body = (await req.json()) as Partial<PlaceOrder>;
    if (!body.customerId || !body.items?.length) {
      return Response.json({ error: "invalid order" }, { status: 400 });
    }
    const result = await service.place({ customerId: body.customerId, items: body.items });
    return Response.json(result, { status: 201 });
  };
}

// Usage in a test: the pricing rule needs nothing but numbers.
console.log(orderTotalCents([{ sku: "MUG-01", qty: 2, unitPriceCents: 12_50 }], "gold")); // 2250
```

代码变多了，这是一项真实的成本。作为交换，每一部分都只对一个关注点负责。折扣规则是一个你可以在一毫秒内测试完的纯函数。数据库和电子邮件适配器（没有展示出来）实现了 `Catalog`、`Customers`、`Orders` 和 `Notifier`，并且可以被独立地替换。一个队列消费者可以调用 `OrderService.place`，而无需触及 HTTP。这种安排是[六边形架构](../六边形架构/)的核心，后者是把应用逻辑与其技术环境分离开来的一种系统化方式。

## 何时使用

- 当单个函数或模块把业务规则与数据库、HTTP、文件或消息传递之类的 I/O 混在一起时。
- 当你不搭建基础设施就无法测试一条规则时。
- 当不同的人或团队负责同一个功能的不同方面时，例如设计、后端和数据。
- 当一个方面的变化时间表与其他方面不同时，例如每月都会变化的定价规则，而存储每年才变化一次。
- 当同样的逻辑必须能够从好几个入口到达时：一个 API、一个命令行工具、一个队列消费者、一个定时作业。
- 当日志记录、授权或重试之类的横切需求被复制粘贴到许多处理器中时。

## 何时不使用

- 在小脚本和原型中，在那里分离的代价会超过它所组织的代码。
- 当这些“关注点”实际上并不独立时，拆分它们只会产生喋喋不休的接口，以及跨越多个文件的霰弹式修改。
- 用来创建一些只是传递数据而不增加任何决策的层次，这增加了间接层，却没有实现分离。
- 当沿着一条轴线（技术层次）进行分离，会把每一次功能变更分散到整个代码库中，而按业务能力拆分会更好时。
- 当性能要求把关注点融合在一起时，例如在一个热点循环中，校验、计算和输出必须在一次遍历中完成。把这种融合隔离起来，并记录下来。

## 应用该原则

- **先为关注点命名。** 在编写代码之前，列出这段代码存在的各个不同理由。每一个名字都是一个候选的模块或函数。
- **让核心保持纯粹。** 把 I/O 推到边缘，把业务规则放在接收值并返回值的函数中。在大多数应用程序中，这是单项最有效的分离。
- **在关注点之间定义狭窄的接口。** 一个关注点应当只通过一个小的、为特定目的而塑造的接口看到另一个关注点，就像示例中的端口那样。
- **有意识地选择主要的轴线。** 决定你的顶层结构是遵循业务能力还是技术层次，并保持一致。
- **集中处理横切关注点。** 使用中间件、装饰器或拦截器来处理日志记录、身份认证、指标和重试，而不是在每个处理器中重复它们。
- **用一次改动来检验。** 挑选一个合理的改动（“我们更换电子邮件服务商”、“金卡折扣变成 15%”），数一数它会触及多少个文件。如果答案是“很多”，那么关注点就纠缠在了一起。

## 误用与局限

最常见的误用是只有仪式而没有分离：一个控制器调用一个服务，服务调用一个管理器，管理器再调用一个仓储，每一层都只是转发同样的数据。层次存在了，但关注点仍然混杂在真正干活的那一层里。分离是以哪些决策住在哪里来衡量的，而不是以有多少层来衡量的。

第二种失败是把一起变化的东西分开。如果每一个新字段都必须被加到一个数据库实体、一个领域对象、一个数据传输对象、一个视图模型和一个校验模式中，那么这个系统是按技术分离的，却是按功能耦合的。有时，治疗的办法是合并层次，或者改为按功能切分。

有些关注点会抗拒分离。Kiczales 及其同事表明，日志记录、事务和安全往往会横跨任何模块化的结构，而 Dijkstra 本人也指出，分离“不可能做到完美”。中间件和装饰器之类的工具有所帮助；完整的面向切面编程可以帮助得更多，代价是让控制流更难跟踪。接受一些纠缠依然存在，并让它保持可见。

最后，分离有其性能和协调上的代价。每一条边界都是数据被复制、翻译或通过网络发送的地方。在一个进程之内，这个代价很小；而跨越服务，它可能占据主导地位。除非你有别的理由，否则不要把一条关注点边界变成一条网络边界。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一部分都可以被单独理解、测试和修改 | 需要浏览更多的文件、类型和接口 |
| 业务规则无需基础设施就可以测试 | 分离做过头时，会出现轻薄的直通层 |
| 关注点可以独立地演进和替换 | 按技术层次拆分时，功能变更可能会跨越好几个模块 |
| 工作可以在人员和团队之间进行划分 | 有些关注点是横切的，永远无法被干净地分离 |
| 同样的逻辑可以服务于多个入口 | 边界会增加翻译工作，跨越网络时还会增加延迟 |

核心矛盾在于分离与变化的内聚之间。每一次拆分都有利于那些保持在一个部分之内的变化，而不利于那些跨越多个部分的变化。围绕你最常预期的那些变化来选择边界：如果定价规则每周都在变化，就把它们隔离出来；如果每一个功能都会同时触及存储和显示，就让它们靠近一些。好的分离与其说在于部分的数量，不如说在于把线划在系统真正弯曲的地方。

## 相关模式

- [单一职责原则](../单一职责原则/)：应用于类和模块的 SoC，把“关注点”定义为一个变化的来源。
- [信息隐藏](../信息隐藏/)：划定模块边界的标准：把每一个可变的决策隐藏在一个接口之后。
- [分层架构](../分层架构/)：在系统尺度上按技术层次进行分离。
- [六边形架构](../六边形架构/)：通过端口和适配器把应用逻辑与所有 I/O 分离开来。
- [模型-视图-控制器](../模型-视图-控制器/)：对用户界面关注点的经典分离。
- [高内聚](../高内聚/)：衡量一个模块在多大程度上坚守了它的关注点。
- [模块模式](../模块模式/)：包裹一个被分离出来的关注点的单元。
- [上帝对象](../上帝对象/)：当各种关注点堆积在一个类中时所产生的反模式。

## 参考文献与延伸阅读

- Edsger W. Dijkstra，“On the Role of Scientific Thought”（EWD 447），1974 年；发表于 *Selected Writings on Computing: A Personal Perspective*，Springer-Verlag，1982 年。<https://www.cs.utexas.edu/~EWD/transcriptions/EWD04xx/EWD447.html>
- David L. Parnas，“On the Criteria To Be Used in Decomposing Systems into Modules”，*Communications of the ACM* 15(12)，1972 年。<https://doi.org/10.1145/361598.361623>
- Gregor Kiczales、John Lamping、Anurag Mendhekar、Chris Maeda、Cristina Lopes、Jean-Marc Loingtier 和 John Irwin，“Aspect-Oriented Programming”，*ECOOP '97*，Lecture Notes in Computer Science，Springer，1997 年。<https://doi.org/10.1007/BFb0053381>
- Carlo Ghezzi、Mehdi Jazayeri 和 Dino Mandrioli，*Fundamentals of Software Engineering*，第 2 版，Prentice Hall，2003 年。
- Martin Fowler，“PresentationDomainDataLayering”，martinfowler.com，2015 年。<https://martinfowler.com/bliki/PresentationDomainDataLayering.html>
- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年。
- Alistair Cockburn，“Hexagonal Architecture”，2005 年。<https://alistair.cockburn.us/hexagonal-architecture/>
- Wikipedia，“Separation of concerns”。<https://en.wikipedia.org/wiki/Separation_of_concerns>
- Wikipedia，“Separation of presentation and content”。<https://en.wikipedia.org/wiki/Separation_of_presentation_and_content>
