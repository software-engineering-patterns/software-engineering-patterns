---
title: 消息总线
slug: 消息总线
category: enterprise-integration
kind: pattern
summary: 给一组应用程序一条共享的消息主干、一个公共的数据模型以及一套公共的命令和事件，使其中任何一个都可以被增加或移除，而其他应用程序不会察觉。
aliases:
  - 服务总线
  - 集成总线
  - 事件总线
  - Service bus
  - Integration bus
  - Event bus
tags:
  - messaging
  - integration
  - architecture
  - decoupling
related:
  - 消息代理
  - 规范数据模型
  - 发布-订阅通道
  - 通道适配器
  - 消息网关
  - 命令消息
  - 事件消息
  - 事件驱动架构
---
# 消息总线

## 概要

消息总线是一种集成架构，在其中，各自独立的应用程序通过一个共享的消息基础设施进行协作，并就一种公共的消息格式以及一份公共的命令和事件目录达成一致。每一个应用程序都通过它自己的适配器或网关连接到总线一次，而不是连接到它所需要的每一个其他应用程序。新的应用程序通过说总线的语言而接入；旧的应用程序则可以拔出，而其他任何人都不需要改变。

## 别名

服务总线、集成总线、事件总线。[企业服务总线](https://en.wikipedia.org/wiki/Enterprise_service_bus)（ESB）是实现这一思想的一个产品家族，常常在其上增加了路由、转换和编排功能。

## 意图

通过给许多独立的应用程序一条共享的通信主干和一套共享的词汇，而不是一张点对点连接的网，让它们在保持解耦的同时协同工作。

## 问题

一家中等规模的零售商是一次一个集成地成长起来的。电子商务网站直接调用订单管理系统。订单管理系统每小时为仓库写一个文件。仓库通过 SOAP 调用计费系统，计费系统通过 FTP 把发票推送给会计系统，而客服则对其中三个系统进行屏幕抓取。接下来是一个积分计划，它需要订单数据、退货数据和客户数据。

数一数这些连接。对于 `n` 个应用程序，点对点集成会趋向于 `n(n - 1)/2` 条链接，每一条都有它自己的协议、格式、错误处理和负责人。每一个新的应用程序都需要好几条新的链接。对一个应用程序接口的每一次修改都会破坏好几条旧的链接。再也没有人能画出全貌，而集成正是大多数停机事故开始的地方。

积分计划团队不想构建它的第四个和第五个定制集成。它想只说一次“每当有订单被下达或退货时就告诉我”，然后从无论哪里得到答案。

## 背景与制约因素

- **应用程序是独立的。** 它们由不同的团队或供应商构建，使用不同的技术，按照不同的发布日程。
- **集成需求不断增长。** 每一个新系统都需要来自好几个现有系统的数据。
- **点对点集成会成倍增加。** 它们的数量，以及每一个所需要的知识，比应用程序的数量增长得更快。
- **共享的语言需要付出努力。** 在团队之间就公共的消息格式和含义达成一致是缓慢的、充满政治色彩的，并且永远不会完成。
- **中央基础设施是一个依赖。** 经过一条主干的一切都依赖于那条主干的可用性和容量。
- **聪明的基础设施会吸引逻辑。** 一旦有了一个中央组件，就会有压力要把路由、转换和业务规则放进去，在那里很少有人能看到或测试它们。

## 解决方案

建立三样东西，它们合在一起构成总线：

1. **一个共享的消息基础设施。** 一个每一个应用程序都能访问的逻辑消息系统（一个代理集群，或者一组相互桥接的代理），带有一套一致的通道命名方案。
2. **一个公共的数据模型。** 一个用于总线上消息的[规范数据模型](../规范数据模型/)，使来自网上商店的一个 `OrderPlaced` 与来自呼叫中心的一个 `OrderPlaced` 看起来是一样的。
3. **一套公共的命令和事件。** 一份目录，列出应用程序可以发送的[命令消息](../命令消息/)以及它们可以发布的[事件消息](../事件消息/)，每一项都有一个负责人和一个模式。

每一个应用程序都通过一个它所控制的接口连接到总线。为消息传递而构建的应用程序使用一个[消息网关](../消息网关/)。无法被修改的应用程序则用一个[通道适配器](../通道适配器/)连接起来，它把它们的原生模型转换为规范模型。事件在[发布-订阅通道](../发布-订阅通道/)上穿行，使任意数量的应用程序都可以做出反应；命令在由处理它们的应用程序所拥有的点对点通道上穿行。

参与者有：

- **总线基础设施**：代理和通道，加上命名和访问约定。
- **消息目录**：每一个命令和事件的规范模式，带有版本和负责人。
- **总线端点**：每个应用程序一个网关或适配器。
- **应用程序**：发布、订阅、发送和处理的系统。
- **治理**：批准新的消息类型和破坏性变更的人。

值得把总线与它在目录中最接近的邻居[消息代理](../消息代理/)进行对比。一个消息代理是一个接收消息并决定它们去往何处的中央组件，一个持有路由逻辑的中心辐射式路由器。一个消息总线则是一种由各种约定构成的架构：共享的基础设施、共享的格式、共享的命令。一个总线内部可以使用代理，一个总线也可以包含少数几个路由组件，但它的主要承诺是，应用程序可以通过遵守共享的契约来加入或离开，而无需改变其他任何人。Martin Fowler 和 James Lewis 把现代的偏好总结为“聪明的端点和愚笨的管道”：让总线保持简单，并把逻辑放在应用程序中。

## 结构

```mermaid
flowchart TB
    subgraph Apps[Applications]
        WEB[Web shop]
        OMS[Order management]
        WH[Warehouse, legacy]
        BILL[Billing]
        LOY[Loyalty program, new]
    end
    WEB -- gateway --> BUS
    OMS -- gateway --> BUS
    WH -- channel adapter --> BUS
    BILL -- gateway --> BUS
    LOY -- gateway --> BUS
    BUS[[Message bus: shared channels, canonical model, command and event catalog]]
```

每一个应用程序都恰好有一条连接，即连接到总线。订单管理在总线上发布 `OrderPlaced`。计费、仓库适配器以及新的积分计划各自订阅它，而订单管理并不知道有多少个订阅者。当积分计划到来时，其他一切都不需要改变：它连接它的网关，订阅它所需要的事件，并开始为任何其他关心的人发布 `PointsAwarded`。

## 示例

从一个应用程序的角度来看，一个总线的核心是一份有类型的消息目录，以及一个强制执行总线约定的小客户端：通道名称、信封，以及发布事件与发送命令之间的区别。这个 TypeScript 客户端构建在一个可插拔的传输之上，所以同样的代码在生产环境中运行在一个真实的代理上，在测试中则运行在内存中。

```typescript
// The shared catalog: in practice a versioned package published from one repository.
export interface Money { amountCents: number; currency: string }

export type BusEvent =
  | { type: "sales.OrderPlaced.v1"; orderId: string; customerId: string; total: Money; placedAt: string }
  | { type: "sales.OrderReturned.v1"; orderId: string; refund: Money; returnedAt: string }
  | { type: "loyalty.PointsAwarded.v1"; customerId: string; points: number; reason: string };

export type BusCommand =
  | { type: "billing.CaptureInvoice.v1"; invoiceId: string; orderId: string; amount: Money }
  | { type: "warehouse.ReserveStock.v1"; orderId: string; lines: { sku: string; quantity: number }[] };

type Message = BusEvent | BusCommand;
type ByType<U extends Message, T extends U["type"]> = Extract<U, { type: T }>;

export interface Envelope<M extends Message = Message> {
  messageId: string;
  correlationId: string;
  source: string;
  occurredAt: string;
  message: M;
}

export interface Transport {
  publish(channel: string, envelope: Envelope): Promise<void>;
  subscribe(channel: string, group: string, handler: (envelope: Envelope) => Promise<void>): Promise<void>;
}

// Conventions in one place: events fan out on topics, commands go to the owner's queue.
const eventChannel = (type: string) => `bus.events.${type}`;
const commandChannel = (type: string) => `bus.commands.${type.split(".")[0]}`;

export class MessageBus {
  constructor(private readonly transport: Transport, private readonly applicationName: string) {}

  async publish(event: BusEvent, correlationId: string = crypto.randomUUID()): Promise<void> {
    await this.transport.publish(eventChannel(event.type), this.wrap(event, correlationId));
  }

  async send(command: BusCommand, correlationId: string = crypto.randomUUID()): Promise<void> {
    await this.transport.publish(commandChannel(command.type), this.wrap(command, correlationId));
  }

  async on<T extends BusEvent["type"]>(
    type: T,
    handler: (event: ByType<BusEvent, T>, envelope: Envelope) => Promise<void>,
  ): Promise<void> {
    // Group per application: each application gets its own copy; instances share it.
    await this.transport.subscribe(eventChannel(type), this.applicationName, async (envelope) => {
      await handler(envelope.message as ByType<BusEvent, T>, envelope);
    });
  }

  async handle<T extends BusCommand["type"]>(
    type: T,
    handler: (command: ByType<BusCommand, T>, envelope: Envelope) => Promise<void>,
  ): Promise<void> {
    const owner = type.split(".")[0];
    if (owner !== this.applicationName) {
      throw new Error(`${this.applicationName} cannot handle ${type}; commands belong to ${owner}`);
    }
    await this.transport.subscribe(commandChannel(type), owner, async (envelope) => {
      if (envelope.message.type !== type) return; // the owner's queue carries all of its commands
      await handler(envelope.message as ByType<BusCommand, T>, envelope);
    });
  }

  private wrap(message: Message, correlationId: string): Envelope {
    return {
      messageId: crypto.randomUUID(),
      correlationId,
      source: this.applicationName,
      occurredAt: new Date().toISOString(),
      message,
    };
  }
}
```

这里是新的积分计划加入总线。它不需要来自拥有订单或退货的团队的任何东西：它订阅它们发布的事件，并发布它自己的事件。

```typescript
declare const transport: Transport;
declare const pointsLedger: {
  award(customerId: string, points: number, sourceMessageId: string): Promise<boolean>;
  revokeForOrder(orderId: string, sourceMessageId: string): Promise<void>;
};

const bus = new MessageBus(transport, "loyalty");

await bus.on("sales.OrderPlaced.v1", async (order, envelope) => {
  const points = Math.floor(order.total.amountCents / 100); // one point per currency unit
  const awarded = await pointsLedger.award(order.customerId, points, envelope.messageId);
  if (awarded) {
    await bus.publish(
      { type: "loyalty.PointsAwarded.v1", customerId: order.customerId, points, reason: `order ${order.orderId}` },
      envelope.correlationId,
    );
  }
});

await bus.on("sales.OrderReturned.v1", async (returned, envelope) => {
  await pointsLedger.revokeForOrder(returned.orderId, envelope.messageId);
});
```

TypeScript 类型给了每一个应用程序针对目录的编译时检查，而 `.v1` 后缀让一次破坏性变更可以作为 `.v2` 与旧版本并行发布，同时订阅者进行迁移。在一个使用多种语言的组织中，目录会用一种语言中立的模式（JSON Schema、Avro 或 Protocol Buffers）来定义，并生成到每一种语言中。在基础设施一方，`bus.events.*` 通道映射到每个消费应用程序一个订阅的主题，而 `bus.commands.<owner>` 通道映射到只由所属应用程序读取的队列。

## 何时使用

- 许多应用程序需要共享数据，并对彼此的活动做出反应，而点对点的链接正在变得无法管理。
- 应用程序会随着时间加入和离开（收购、新产品、退役），而你希望每一次变化都是局部的。
- 好几个团队拥有好几个系统，而你可以建立对一份消息目录的共同所有权。
- 你需要一个单一的地方来观察、保护和审计跨应用程序的流量。
- 遗留系统和现代系统必须共存，由适配器把遗留系统带到一套共享的词汇上来。

## 何时不使用

- 对于只有少数几个、集成稳定而简单的应用程序。两条直接的链接比一个总线更容易。
- 在一个应用程序或一个小服务的内部。一个进程内的[中介者模式](../中介者模式/)或者普通的函数调用无需基础设施就能完成这项工作。
- 当组织无法就一份共享的消息目录达成一致或维护它时。一个没有共享语义的总线，只是一个共享的代理，上面再加上点对点的集成。
- 当大多数交互都是需要即时答案的同步查询时。对这些交互使用 API，而把总线留给事件和命令。
- 当你想要把业务逻辑、编排和转换放进总线本身时。那会重新创造出一个每个团队都依赖、却没有人拥有的中央单体。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一个应用程序只集成一次，而不是每个伙伴一次 | 总线是关键的共享基础设施，必须高度可用 |
| 应用程序加入和离开而不影响其他应用程序 | 一个规范模型需要治理，并且变化缓慢 |
| 发布者不需要知道它们的订阅者 | 间接性让端到端的流程更难追踪和调试 |
| 安全、监控和审计方面的一致约定 | 共享的模式在词汇层面把团队耦合在一起 |
| 遗留系统和新系统通过适配器共享一套词汇 | 重量级的 ESB 产品会把逻辑招引到中间 |

核心矛盾在于共享的约定与独立的变化之间。总线通过在词汇层面上把应用程序耦合在一起（每个人都说规范语言），在连接层面上把它们解耦（没有人直接调用任何人）。这笔交易通常是值得的，因为词汇比连接变化得更慢，但前提是词汇保持小巧、带有版本并且有负责人。让管道保持愚笨，把逻辑保留在应用程序中，为消息标注版本而不是编辑它们，并让每一个事件由知道它何时发生的那个应用程序来拥有。

## 实现要点

- **为每一种消息类型指定负责人。** 目录中的每一个命令和事件都应当指明定义它的那一个应用程序。归属回答了“谁可以修改这个模式？”
- **标注版本，而不是编辑。** 增量式的变化可以就地保留；破坏性的变化则在一个新的通道上获得一个新的版本，而旧的版本在订阅者迁移之后退役。
- **把命令与事件分开。** 命令只有一个处理者，并表达意图（“为这张发票扣款”）。事件有任意数量的订阅者，并陈述事实（“订单已下达”）。把它们混在一起会模糊归属。
- **包含追踪元数据。** 每一个信封中的消息标识符、关联标识符、来源和时间，使跨应用程序的调试成为可能。诸如 CloudEvents 之类的标准格式可以提供帮助。
- **为至少一次而设计。** 大多数总线会在失败之后重新投递。处理器应当基于消息标识符进行去重，就像上面的积分账本那样。
- **提供一个[控制总线](../控制总线/)。** 运维操作（暂停消费者、检查通道、重放消息）值得拥有它们自己的管理通道。
- **避免庞大的共享模型。** 一个覆盖整个企业的规范模型永远不会完成。只对跨越应用程序边界的东西进行建模，并让每一个应用程序保留它自己的内部模型。

## 已知应用

- 诸如 MuleSoft 的 Mule 运行时和 Apache ServiceMix 之类的企业服务总线产品，在实现总线的同时在其上增加了路由和转换功能。
- Azure Service Bus 和 Amazon EventBridge 提供托管的消息主干，组织在其上用主题、队列和规则构建总线。
- NServiceBus 和 MassTransit 是 .NET 库，它们在诸如 RabbitMQ 和 Azure Service Bus 之类的代理之上，给应用程序提供一个带有命令、事件和约定的总线抽象。
- Apache Kafka 被广泛用作一条事件主干，并以一个模式注册表充当共享的目录。

## 相关模式

- [消息代理](../消息代理/)：一个中央路由枢纽；总线是由共享基础设施和约定构成的更广泛的架构。
- [规范数据模型](../规范数据模型/)：让总线能够运作的共享词汇。
- [发布-订阅通道](../发布-订阅通道/)：事件如何到达每一个感兴趣的应用程序。
- [通道适配器](../通道适配器/)：连接那些无法原生地与总线交谈的应用程序。
- [消息网关](../消息网关/)：你所拥有的应用程序如何连接到总线。
- [命令消息](../命令消息/)：总线上请求采取行动的消息，每一个都有一个处理者。
- [事件消息](../事件消息/)：总线上宣告事实的消息，供任意数量的订阅者使用。
- [事件驱动架构](../事件驱动架构/)：大多数现代总线所服务的架构风格。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Message Bus”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageBus.html>
- David A. Chappell，*Enterprise Service Bus*，O'Reilly，2004 年。
- James Lewis 和 Martin Fowler，“Microservices”，martinfowler.com，2014 年。“聪明的端点和愚笨的管道”的出处。<https://martinfowler.com/articles/microservices.html>
- Microsoft，“Publisher-Subscriber pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- Microsoft，“Asynchronous messaging options”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Chris Richardson，“Pattern: Messaging”，microservices.io。<https://microservices.io/patterns/communication-style/messaging.html>
- CloudEvents 规范，云原生计算基金会。<https://cloudevents.io/>
- Wikipedia，“Enterprise service bus”。<https://en.wikipedia.org/wiki/Enterprise_service_bus>
