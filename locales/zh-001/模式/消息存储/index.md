---
title: 消息存储
slug: 消息存储
category: enterprise-integration
kind: pattern
summary: 把每一条消息的一份副本，或者你所关心的那部分内容，捕获到一个中央的、可查询的存储中，而不减慢实时的消息流，也不与之耦合。
aliases:
  - 消息档案
  - 消息日志
  - Message Archive
  - Message Log
tags:
  - messaging
  - system-management
  - observability
  - auditing
related:
  - 窃听器
  - 消息历史
  - 控制总线
  - 事件溯源
  - 死信通道
  - 可靠投递
  - 关联标识符
  - 存单
---
# 消息存储

## 概要

消息存储为流经一个集成解决方案的消息保存一份持久的、可查询的记录。组件（或者一个[窃听器](../窃听器/)）把每一条消息的一份副本发送到一个单独的通道，而一个专用的消费者把这些副本写入一个数据库。然后你就可以回答诸如“订单 4711 发生了什么？”或者“上周二我们每小时处理了多少份理赔？”之类的问题，而无需触碰实时的通道或者它们上面的组件。

## 别名

消息档案（Message Archive）、消息日志（Message Log）。云产品把类似的功能称为“归档”“捕获”或“重放”存储。

## 意图

在让消息系统本身保持松耦合和暂时性的同时，给运维人员、审计人员和分析人员一个可以针对消息流量生成报告的中央位置。通道上的消息一旦被消费就会消失；消息存储是保存它们记忆的地方。

## 问题

设想一家保险公司，它让理赔经过一系列服务：受理、欺诈评分、理算和赔付。它们通过一个[消息代理](https://en.wikipedia.org/wiki/Message-oriented_middleware)上的队列进行交流。一位客户打电话来说，三天前提交的一份理赔一直没有赔付。支持工程师打开代理的控制台，什么也没找到，因为每一个队列都是空的。这正是队列应有的样子：消息被投递、被确认，然后就消失了。

于是工程师开始用 grep 搜索。受理日志显示理赔已经到达。欺诈评分的日志在另一个集群上，并且使用的是另一个标识符。理算日志昨天已经被轮转掉了。两个小时之后，有人发现欺诈评分器发出的理赔带着一个理算器会悄无声息地忽略的状态码。

同样的缺口也会出现在其他地方。财务部门想要每个地区每天赔付的理赔数量。合规部门想要证明究竟有哪些数据在何时被发送给了支付处理商。一位架构师想知道一份理赔从受理到赔付之间所花时间的中位数。这些问题都无法从一个通道中得到回答，因为通道只在有人读取消息之前才持有它们，而这些问题也都不应当通过给路径上的每一个服务增加报告代码来回答。

## 背景与制约因素

- **通道在设计上就是暂时性的。** 一个永远保存每一条消息的代理会成为一个数据库，而且是一个缓慢的数据库。已消费的消息应当离开通道。
- **松耦合隐藏了全局。** 每一个组件只知道它自己的输入和输出。没有人拥有端到端的视图。
- **报告绝不能减慢主流程。** 在每一个处理器内部同步地写入一张审计表，会增加延迟以及一种新的失败方式。
- **消息可能很大并且很敏感。** 存储完整的负载会成倍地增加存储成本，并把[个人数据](https://en.wikipedia.org/wiki/Personal_data)放到又一个你必须保护并最终删除的地方。
- **不同的问题需要不同的形态。** 审计人员想要确切的字节。分析人员想要几个建了索引的字段。运维人员想要与一个关联标识符相关的一切。
- **存储绝不能意外地成为第二个记录系统。** 一旦人们可以查询它，他们就会开始在它之上构建功能。

## 解决方案

把每一条值得关注的消息的一份副本发送到一个单独的通道，并让一个单一的消费者，即消息存储，把它持久化。原来的消息继续前行，不受任何影响。因为副本是以即发即忘的方式异步传输的，所以写入存储不会延误主流程。

参与者有：

- **被插桩的通道或组件。** 要么由发送组件自己发布一份副本，要么由插入到一个通道中的一个[窃听器](../窃听器/)透明地完成这件事。
- **存储通道。** 一个承载副本的专用通道。Hohpe 和 Woolf 把它当作[控制总线](../控制总线/)的一部分，即系统的管理一侧。
- **消息存储消费者。** 读取存储通道，提取你决定保留的内容，并把它写入持久的存储。
- **存储。** 一张关系表、一个文档数据库、一个对象存储，或者一个只追加的日志，根据你将如何查询它来选择。
- **查询和报告接口。** 仪表盘、即席查询，或者一个按[关联标识符](../关联标识符/)查找消息的运维工具。

关键的设计决策是存储什么。保存完整的消息给了你重放能力和取证细节，代价是存储和隐私暴露。只保存消息头和几个业务键可以提供廉价、快速的报告，但无法重建负载。许多团队存储一个通用的信封（消息 ID、关联 ID、通道、时间戳、消息类型），加上作为一个不透明数据块的负载并设置较短的保留期，同时把少数几个字段提升为建了索引的列。

消息存储不同于[消息历史](../消息历史/)。消息历史在消息内部传输，记录它经过了哪些组件；它帮助下一个组件和最终的接收者。消息存储位于流程之外，在消息消失之后记住它们。两者可以很好地结合：如果每一条消息都携带着它的历史，存储就可以重建路径，而无需连接许多条记录。

它也不同于[事件溯源](../事件溯源/)。在事件溯源中，存储的事件就是记录系统，而应用程序从它们重建自己的状态。消息存储是一份次要的、观察性的副本；如果你删除了它，业务仍然会继续运行。

## 结构

```mermaid
flowchart LR
    Intake[Claim intake] --> Q1[(claims.received)]
    Q1 --> WT1{Wire Tap}
    WT1 --> Fraud[Fraud scoring]
    WT1 -. copy .-> SC[(store channel)]
    Fraud --> Q2[(claims.scored)]
    Q2 --> WT2{Wire Tap}
    WT2 --> Adj[Adjudication]
    WT2 -. copy .-> SC
    SC --> MS[Message store consumer]
    MS --> DB[(Message database)]
    DB --> Ops[Operator lookup and reports]
```

每一个窃听器都把消息转发到它正常的目的地，并把一份副本发送到共享的存储通道。消息存储消费者是那个通道唯一的读取者。它把每一条记录写入数据库，运维人员和报告在那里查询它。主路径上没有任何东西会等待数据库。

## 示例

应用程序一侧有两半：一个发送副本的小发布者，以及持久化它们的消费者。代理客户端被抽象在一个接口之后，使代码保持与供应商无关。

```typescript
export interface Envelope<T = unknown> {
  messageId: string;
  correlationId: string;
  messageType: string;
  channel: string;
  sentAt: string; // ISO 8601
  headers: Record<string, string>;
  body: T;
}

export interface Publisher {
  publish(channel: string, message: Envelope): Promise<void>;
}

// A wire tap around a publisher: forward first, then copy without waiting.
export class TappedPublisher implements Publisher {
  constructor(
    private readonly inner: Publisher,
    private readonly storeChannel: string,
    private readonly onCopyError: (error: unknown) => void = () => {},
  ) {}

  async publish(channel: string, message: Envelope): Promise<void> {
    await this.inner.publish(channel, message);
    this.inner.publish(this.storeChannel, { ...message, channel }).catch(this.onCopyError);
  }
}
```

消费者决定保留什么。在这里，存储保留信封，提升它能找到的业务键，对不得保留的字段进行脱敏，并带着一个过期日期存储负载。

```typescript
export interface StoredMessage {
  messageId: string;
  correlationId: string;
  messageType: string;
  channel: string;
  sentAt: Date;
  storedAt: Date;
  claimId: string | null;
  region: string | null;
  payload: string; // redacted JSON
  expiresAt: Date;
}

export interface MessageRepository {
  // Must be an upsert keyed by messageId so redelivered copies do not duplicate rows.
  upsert(record: StoredMessage): Promise<void>;
  findByCorrelationId(correlationId: string): Promise<StoredMessage[]>;
}

const REDACTED_FIELDS = new Set(["bankAccount", "dateOfBirth", "nationalId"]);
const PAYLOAD_RETENTION_DAYS = 90;

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) =>
        REDACTED_FIELDS.has(key) ? [key, "[redacted]"] : [key, redact(inner)],
      ),
    );
  }
  return value;
}

function readString(body: unknown, key: string): string | null {
  if (body !== null && typeof body === "object" && key in body) {
    const value = (body as Record<string, unknown>)[key];
    return typeof value === "string" ? value : null;
  }
  return null;
}

export class MessageStoreConsumer {
  constructor(
    private readonly repository: MessageRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async handle(message: Envelope): Promise<void> {
    const storedAt = this.now();
    const expiresAt = new Date(storedAt.getTime() + PAYLOAD_RETENTION_DAYS * 86_400_000);

    await this.repository.upsert({
      messageId: message.messageId,
      correlationId: message.correlationId,
      messageType: message.messageType,
      channel: message.channel,
      sentAt: new Date(message.sentAt),
      storedAt,
      claimId: readString(message.body, "claimId"),
      region: readString(message.body, "region"),
      payload: JSON.stringify(redact(message.body)),
      expiresAt,
    });
  }
}
```

使用方式把各个部分连接在一起。受理服务通过带窃听的发布者进行发布，而一个支持工具向存储索取一份理赔的完整经过。

```typescript
declare const brokerPublisher: Publisher;
declare const repository: MessageRepository;

const publisher = new TappedPublisher(brokerPublisher, "ops.message-store", (error) =>
  console.warn("message store copy failed", error),
);

await publisher.publish("claims.received", {
  messageId: crypto.randomUUID(),
  correlationId: "claim-4711",
  messageType: "ClaimReceived",
  channel: "claims.received",
  sentAt: new Date().toISOString(),
  headers: { source: "web-intake" },
  body: { claimId: "4711", region: "midwest", amountCents: 182_500, bankAccount: "DE89..." },
});

async function traceClaim(claimId: string): Promise<string[]> {
  const records = await repository.findByCorrelationId(`claim-${claimId}`);
  return records
    .sort((a, b) => a.sentAt.getTime() - b.sentAt.getTime())
    .map((r) => `${r.sentAt.toISOString()} ${r.channel} ${r.messageType}`);
}
```

注意，副本只在真正的发布成功之后才会被发送，所以存储永远不会记录一条实际上没有被发送的消息。副本本身不会被等待，所以一个缓慢的存储通道无法减慢受理。以消息 ID 为键的 upsert 让消费者成为[幂等](https://en.wikipedia.org/wiki/Idempotence)的，这很重要，因为大多数代理都是至少一次投递的。

## 何时使用

- 运维人员经常需要跨越好几个异步跳转追踪一笔业务交易。
- 你必须为发送给一个合作伙伴、监管机构或支付处理商的内容，或者从它们那里收到的内容，保留一份[审计跟踪](https://en.wikipedia.org/wiki/Audit_trail)。
- 你想要按消息类型生成吞吐量、延迟和数量的报告，而不必对每一个服务进行插桩。
- 你需要在一个缺陷之后，把一段时间窗口内的历史消息重放到一个已修复的或新的消费者中。
- 好几个团队拥有一条路径上的组件，而没有任何一个服务能够提供端到端的视图。

## 何时不使用

- 你的平台已经把消息保留在一个可重放的日志中（例如，一个长期保留的 Kafka 主题），而它的保留和查询工具满足了你的需求。
- 消息就是记录系统。这时你想要的是带有它自己的设计规则的[事件溯源](../事件溯源/)，而不是一份观察性的副本。
- 分布式追踪和结构化日志已经回答了你关于延迟和路径的问题，而没有人需要负载。
- 消息量极其巨大，负载也很大，而你所提的问题是统计性的。转而发出指标。
- 负载中包含你不被允许保留的数据，而你无法可靠地进行脱敏。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在一个地方提供端到端的可见性，以关联标识符为键 | 让被窃听的通道上的消息流量翻倍 |
| 当副本被异步发送时，不会减慢主流程 | 存储可能会滞后或者错过副本，所以它不是一份完美的记录 |
| 无需触碰生产者或消费者就能实现审计、报告和重放 | 存储成本随着数量和保留期而增长 |
| 把报告与运营系统解耦 | 集中了敏感数据，增加了安全和[数据保留](https://en.wikipedia.org/wiki/Data_retention)方面的义务 |
| 通过窃听器，可以与你无法修改的组件一起工作 | 诱使团队在一份次要的副本之上构建业务功能 |

核心矛盾在于完整性与独立性之间。一份即发即忘的副本可以防止存储损害实时系统，但意味着存储可能偶尔会错过一条消息。让副本与原始发送处于同一个事务中可以保证完整性，但会把主路径与存储的可用性耦合在一起。大多数团队选择独立性，并接受一个小的、受到监控的缺口；受监管的审计跟踪有时需要相反的选择，而这时一个诸如[事务发件箱](../事务发件箱/)之类的模式才是获得它的老实办法。

## 实现要点

- **预先决定模式。** 一张通用的信封表，加上几个被提升的业务键，就能满足大部分需求。不要试图对每一种消息类型进行关系建模。
- **按关联标识符和时间建立索引。** 这两种查找覆盖了大多数运维问题。
- **规划保留和删除。** 为负载设置一个过期时间，删除或归档旧的分区，并确保根据诸如[《通用数据保护条例》](https://en.wikipedia.org/wiki/General_Data_Protection_Regulation)之类的规则提出的数据主体删除请求也能到达存储。
- **让消费者成为幂等的。** 被重新投递的副本是正常的。按消息 ID 进行 upsert。
- **留意缺口。** 对主通道上的消息和存储中的行进行计数；当它们出现偏差时发出告警。
- **大的负载。** 本着[存单](../存单/)的精神，存储一个引用而不是消息体，并把消息体保存在更廉价的对象存储中。
- **让它保持只读。** 如果有人想要从存储驱动行为，这表明他们需要一个正式的事件流，或者一个带有它自己契约的单独服务。
- **测试。** 向消费者输入重复的、格式错误的和乱序的副本，并断言存储的行保持正确。

## 已知应用

- Spring Integration 定义了一个 `MessageStore` 抽象，带有内存和 JDBC（Java 数据库连接）实现，被诸如聚合器和存单之类的有状态组件所使用。
- Amazon EventBridge 可以归档来自一个事件总线的事件，并在之后重放它们。
- Azure Event Hubs Capture 把流式数据写入 Azure Blob Storage 或 Azure Data Lake Storage，以供之后处理。
- Kafka Connect 的接收器连接器，例如 Confluent 的 Amazon S3 接收器，常常被用来把主题的内容持久化到对象存储中，以供长期保留和分析。
- Apache Camel 的 Wire Tap 企业集成模式是向一个归档路由输送消息副本的一种常见方式。

## 相关模式

- [窃听器](../窃听器/)：在不修改组件的情况下把副本送上存储通道的常见方式。
- [消息历史](../消息历史/)：在消息内部记录路径；存储在流程之外记录消息。
- [控制总线](../控制总线/)：存储通道所属的管理通道族。
- [事件溯源](../事件溯源/)：把存储的事件作为事实的来源，而不是一份观察性的副本。
- [死信通道](../死信通道/)：保存无法投递的消息以待处理；消息存储是你长期归档它们的地方。
- [可靠投递](../可靠投递/)：在消息被投递之前持久化它们，然后就忘掉它们；存储在投递之后仍然记住它们。
- [关联标识符](../关联标识符/)：把一堆存储的消息变成一个可追踪的故事的那个键。
- [存单](../存单/)：让大的负载远离存储，也远离通道。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Message Store”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageStore.html>
- Gregor Hohpe 和 Bobby Woolf，“Wire Tap”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/WireTap.html>
- Spring Integration 参考文档，“Message Store”。<https://docs.spring.io/spring-integration/reference/message-store.html>
- Amazon Web Services，“Archiving and replaying events in Amazon EventBridge”，Amazon EventBridge 用户指南。<https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-archive.html>
- Microsoft，“Capture Streaming Events”，Azure Event Hubs 文档。<https://learn.microsoft.com/en-us/azure/event-hubs/event-hubs-capture-overview>
- Confluent 文档，“Amazon S3 Sink Connector for Confluent Platform”。<https://docs.confluent.io/kafka-connectors/s3-sink/current/overview.html>
- Martin Fowler，“Event Sourcing”，martinfowler.com，2005 年。<https://martinfowler.com/eaaDev/EventSourcing.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。<https://dataintensive.net/>
