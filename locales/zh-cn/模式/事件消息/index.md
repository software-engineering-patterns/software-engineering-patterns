---
title: 事件消息
slug: 事件消息
category: enterprise-integration
kind: pattern
summary: 一条宣告某件事已经发生的消息，使任何感兴趣的应用程序都可以做出反应，而发送者并不请求任何人去做任何事。
aliases:
  - 事件通知
  - Event Notification
tags:
  - messaging
  - integration
  - events
  - publish-subscribe
related:
  - 消息
  - 命令消息
  - 文档消息
  - 发布-订阅通道
  - 领域事件
  - 事件携带状态转移
  - 持久订阅者
  - 观察者模式
---
# 事件消息

## 概要

事件消息是一条告诉其他应用程序某件事发生了的[消息](../消息/)：一笔付款已被扣款、一批货物已离开仓库、一个传感器越过了一个阈值。发送者陈述一个事实，然后继续前进；它既不知道也不在乎哪些应用程序（如果有的话）会做出反应。事件消息通常在一个[发布-订阅通道](../发布-订阅通道/)上穿行，使每一个感兴趣的订阅者都能收到它自己的副本。

## 别名

事件通知（Event Notification），这是 Martin Fowler 对那些只比“这件事发生了”多携带一点点内容的事件所使用的名称。事件消息是[事件驱动架构](https://en.wikipedia.org/wiki/Event-driven_architecture)中的通信单元。

## 意图

以一种可靠的、异步的方式把一个变化通知给其他应用程序，而不把通知者与做出响应的应用程序耦合在一起。

## 问题

你的支付服务对一笔卡支付进行了扣款。随后应当发生好几件事。订单服务把订单标记为已支付。电子邮件服务发送一张收据。反欺诈团队的模型记录这笔交易。财务数据仓库记录收入。下个季度，积分计划会想要发放积分。

天真的做法是让支付服务调用它们中的每一个，或者给每一个发送一条[命令消息](../命令消息/)：“把订单标记为已支付”、“发送收据”、“记录收入”。现在支付服务知道了每一个下游流程。每一个新的反应者都需要在支付服务中进行一次代码修改和一次部署。如果电子邮件服务停机了，支付处理就必须决定是失败、重试还是跳过。支付团队成为了那些与支付毫无关系的功能的瓶颈。

把问题反过来看。支付服务是一个事实的权威：订单 1042 的付款 P-88 在 14:03:07 被扣款。其他每个人都想知道这个事实。如果支付服务可以通过一个把它投递给任何正在监听的人的通道宣告它一次，依赖的箭头就指向了正确的方向：消费者依赖于支付服务，而不是反过来。

## 背景与制约因素

- **生产者不应当知道它的消费者。** 把生产者与一份不断增长的反应清单耦合在一起，会让它变得脆弱并且难以改变。
- **时机很重要。** 一个事件的价值常常在于它的及时性：对一笔昨天发生的付款进行反欺诈检查就没那么有用了。
- **内容各不相同。** 有些消费者只需要“它发生了”；另一些则需要足够的数据，以便无需回调就能采取行动。决定包含多少内容是主要的设计决策。
- **消费者来来去去。** 一个新的订阅者应当能够开始监听，而无需对生产者做任何改变。
- **投递是异步的，并且至少一次。** 订阅者可能会收到重复，也可能会落后；它们必须能应对。
- **事件是事实。** 已经发生的事情无法被接收者拒绝或撤销，这改变了错误的处理方式。

## 解决方案

当一个状态变化发生时，发布一条描述它的消息。以过去时命名事件（`PaymentCaptured`、`ShipmentDispatched`），给它一个唯一的标识符和一个时间戳，标识它的来源，并把它发送到一个发布-订阅通道。每一个订阅者都收到它自己的副本，并独立地做出反应。

Hohpe 和 Woolf 按照什么最重要来区分三种消息意图。对于一条[命令消息](../命令消息/)，最重要的是要调用的操作。对于一条[文档消息](../文档消息/)，最重要的是内容。对于一条事件消息，时机以及发生了变化这一事实最为重要，而内容可以是最少的。他们还把[观察者模式](../观察者模式/)的推和拉两种风格与消息传递联系起来：在推模型中，事件携带着发生了变化的状态；在拉模型中，事件只说明某样东西发生了变化，而感兴趣的接收者会去请求细节，常常是通过[请求-回复](../请求-应答/)。

参与者有：

- **生产者**：拥有这个状态变化并发布事件的应用程序。
- **事件消息**：携带一个类型、一个唯一的标识符、来源、发生时间、主体（哪个实体发生了变化）以及一个可选的负载。
- **发布-订阅通道**：向每一个订阅者投递一份副本。一个[持久订阅者](../持久订阅者/)即使在离线期间也会持续接收事件。
- **订阅者**：做出反应的独立应用程序，各自出于它自己的理由。

负载大小的设计光谱从薄到厚：

- **薄通知**（拉）：`{ type: "PaymentCaptured", paymentId: "P-88" }`。小而稳定，但需要细节的订阅者必须回调，这重新引入了时间上的耦合以及生产者上的负载。
- **厚事件**（推）：事件携带金额、币种、订单标识符和支付方式。订阅者可以自行行动，代价是一份更大的契约。在极端情况下，这会变成[事件携带状态转移](../事件携带状态转移/)，在那里事件兼作一份文档。

## 结构

```mermaid
flowchart LR
    P[Payment service] -->|PaymentCaptured| T((payments.events))
    T --> O[Order service: mark paid]
    T --> E[Email service: send receipt]
    T --> F[Fraud scoring: log transaction]
    T --> W[Finance warehouse: record revenue]
    T -.later.-> L[Loyalty service: award points]
```

支付服务发布一个 `PaymentCaptured` 事件。通道向每一个订阅投递一份副本。每一个订阅者决定做什么。当积分团队发布它的服务时，它订阅同一个通道；支付服务原封不动。如果电子邮件服务停机了，它的持久订阅会积累事件，直到它恢复，而支付服务永远不会察觉。

## 示例

这个示例使用一个以 [CloudEvents](https://cloudevents.io/) 规范为模型的信封，这是一种在云原生计算基金会（CNCF）之下维护的、供应商中立的事件元数据格式。它必需的属性是 `specversion`、`id`、`source` 和 `type`。

```typescript
export interface CloudEvent<T> {
  specversion: "1.0";
  id: string;              // unique per source
  source: string;          // URI-reference identifying the producer
  type: string;            // reverse-DNS style event type
  time: string;            // when it happened, ISO 8601
  subject?: string;        // the entity the event is about
  datacontenttype?: string;
  data: T;
}

export interface PaymentCaptured {
  paymentId: string;
  orderId: string;
  amountCents: number;
  currency: string;
  method: "card" | "wallet" | "bank-transfer";
  capturedAt: string;
}

export interface EventPublisher {
  publish(topic: string, event: CloudEvent<unknown>): Promise<void>;
}

export class PaymentEvents {
  constructor(private readonly publisher: EventPublisher) {}

  async paymentCaptured(payment: PaymentCaptured): Promise<void> {
    await this.publisher.publish("payments.events", {
      specversion: "1.0",
      id: crypto.randomUUID(),
      source: "/services/payments",
      type: "com.example.payments.PaymentCaptured.v1",
      time: payment.capturedAt,
      subject: `payments/${payment.paymentId}`,
      datacontenttype: "application/json",
      data: payment,
    });
  }
}
```

一个订阅者按类型进行过滤，忽略它不理解的事件（新的事件类型绝不能破坏旧的订阅者），并按事件标识符进行去重。

```typescript
export interface Subscription {
  subscribe(
    topic: string,
    subscriptionName: string,
    handler: (event: CloudEvent<unknown>) => Promise<void>,
  ): void;
}

export interface SeenEvents {
  // Returns false if the id was already recorded.
  markSeen(source: string, id: string): Promise<boolean>;
}

type EventHandler = (event: CloudEvent<unknown>) => Promise<void>;

export class EventRouter {
  private readonly handlers = new Map<string, EventHandler>();

  constructor(private readonly seen: SeenEvents) {}

  on<T>(type: string, handler: (data: T, event: CloudEvent<T>) => Promise<void>): this {
    this.handlers.set(type, (event) => handler(event.data as T, event as CloudEvent<T>));
    return this;
  }

  async dispatch(event: CloudEvent<unknown>): Promise<void> {
    const handler = this.handlers.get(event.type);
    if (!handler) return; // not interesting to this subscriber
    if (!(await this.seen.markSeen(event.source, event.id))) return; // duplicate
    await handler(event);
  }
}
```

两个独立的订阅者对同一个事件做出反应。它们都不知道对方，而支付服务也不知道它们中的任何一个。

```typescript
declare const broker: EventPublisher & Subscription;
declare const emailSeen: SeenEvents;
declare const ordersSeen: SeenEvents;
declare function sendReceipt(orderId: string, amountCents: number, currency: string): Promise<void>;
declare function markOrderPaid(orderId: string, paymentId: string, at: string): Promise<void>;

// Email service
const emailRouter = new EventRouter(emailSeen).on<PaymentCaptured>(
  "com.example.payments.PaymentCaptured.v1",
  (p) => sendReceipt(p.orderId, p.amountCents, p.currency),
);
broker.subscribe("payments.events", "email-receipts", (e) => emailRouter.dispatch(e));

// Order service
const orderRouter = new EventRouter(ordersSeen).on<PaymentCaptured>(
  "com.example.payments.PaymentCaptured.v1",
  (p, event) => markOrderPaid(p.orderId, p.paymentId, event.time),
);
broker.subscribe("payments.events", "orders", (e) => orderRouter.dispatch(e));

// Payment service, after the capture is committed
const events = new PaymentEvents(broker);
await events.paymentCaptured({
  paymentId: "P-88",
  orderId: "ord-1042",
  amountCents: 25_800,
  currency: "USD",
  method: "card",
  capturedAt: new Date().toISOString(),
});
```

每一个订阅名称（“email-receipts”、“orders”）都会得到每一个事件的它自己的副本。共享“orders”订阅的订单服务的好几个实例作为[竞争消费者](../竞争消费者/)行事，所以每一个事件对每一个订阅的应用程序处理一次，而不是对每一个实例处理一次。

## 何时使用

- 好几个应用程序需要对同一个变化做出反应，而你预计那份清单会增长。
- 生产者不应当依赖于、甚至不应当知道那些做出反应的系统。
- 你想增加新的行为（分析、审计、通知），而不修改发生变化的那个系统。
- 下游的反应可以稍后、独立地发生，而不是在生产者的事务之内。
- 你在构建编舞式的工作流，其中每一个服务对其他服务的事件做出反应，而不是被告知要做什么（参见[编舞](../编舞/)）。

## 何时不使用

- 你需要一个特定的应用程序执行一项特定的动作，并知道它是否做了。那是一条[命令消息](../命令消息/)，可能还带有一条回复。
- 生产者需要一个答案才能继续。事件是单向的。
- 这个“事件”其实是一条伪装起来的指令，例如一个恰好只被一个服务消费的 `SendWelcomeEmailRequested`。把它命名为一个事件隐藏了耦合，而不是消除了它。
- 工作流在许多步骤之间有着严格的顺序和补偿规则。纯粹的事件编舞会变得难以跟踪；一个使用命令的[编排](../编排/)可能会更清晰。
- 你的目标是把一条完整的记录复制到其他系统。一条[文档消息](../文档消息/)或事件携带状态转移直接表达了那个意图。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 生产者与消费者解耦；新的订阅者不需要修改生产者 | 难以看清整体流程，因为没有一个地方列出谁会做出反应 |
| 天然地扇出到许多独立的反应 | 订阅者可能会落后，所以系统是最终一致的 |
| 生产者的可用性不依赖于订阅者的可用性 | 至少一次投递意味着每一个订阅者都必须处理重复 |
| 事件构成了一条关于发生了什么以及何时发生的审计轨迹 | 事件模式会变成难以修改的公共契约 |
| 鼓励用事实来对业务进行建模 | 薄事件会引发回调风暴；厚事件会扩大契约 |

核心矛盾在于解耦与可见性之间。事件消息让生产者不再关心后果，这正是它们在组织上能够扩展的原因。同一个特性也意味着，没有人掌握一笔付款被扣款之后会发生什么的全貌。用工具来应对它，而不是重新引入耦合：一份列出类型和订阅者的事件目录、跨越事件跳转的[分布式追踪](../分布式追踪/)，以及把一次业务交易的各个事件联系在一起的关联标识符。

## 实现要点

- **以过去时命名事件。** `OrderPlaced`，而不是 `PlaceOrder`。如果你无法把它表述为一个事实，它很可能是一个命令。
- **在提交之后可靠地发布。** 在数据库提交之前发布，会宣告一些可能不会发生的事情；在提交之后发布，又可能在一次崩溃中丢失。一个[事务性发件箱](../事务发件箱/)同时解决了这两个问题。
- **包含身份和时间。** 一个唯一的事件标识符使去重成为可能；一个发生时间（与它被发送的时间不同）让订阅者可以推断顺序和陈旧性。
- **审慎地设计负载。** 从大多数订阅者无需回调就能采取行动所需要的东西开始，并抵制“以防万一”地增加每一个字段。每一个字段都会成为一份公共契约的一部分。
- **容忍未知的事件和字段。** 订阅者必须忽略它们不理解的事件类型和属性，否则生产者的每一次改变都会破坏某个人。
- **不要依赖全局顺序。** 大多数代理只在一个分区或会话之内保证顺序。如果按实体的顺序很重要，就以实体作为事件的键，并在订阅者中检查版本或时间戳。
- **与领域事件区分开来。** 一个[领域事件](../领域事件/)是一个限界上下文内部的建模概念；一条事件消息是你把其中一些事实传送给其他应用程序的方式。并不是每一个领域事件都值得被发布。

## 已知应用

- CloudEvents 是一份用于以一种通用的方式描述事件数据的 CNCF 规范，得到了 Azure Event Grid、Knative Eventing 以及其他平台的支持。
- Amazon EventBridge、Azure Event Grid 和 Google Cloud Eventarc 把来自云服务和应用程序的事件消息路由给订阅者。
- Apache Kafka 被广泛用作一个事件日志，许多消费者组各自独立地读取相同的事件。
- 诸如 GitHub 和 Stripe 所提供的 Webhook，通过 HTTP 把事件消息投递到订阅者提供的 URL。
- NServiceBus 和 MassTransit 把事件建模为被发布给所有订阅者的消息，而命令则被发送给一个端点。

## 相关模式

- [消息](../消息/)：一般性的模式；一条事件消息是它的意图之一。
- [命令消息](../命令消息/)：请求一个接收者采取行动；一个事件不向任何人请求任何东西。
- [文档消息](../文档消息/)：强调内容而不是时机；一个厚事件会逐渐变成一份文档。
- [发布-订阅通道](../发布-订阅通道/)：事件的常用通道，给每一个订阅者它自己的副本。
- [持久订阅者](../持久订阅者/)：为暂时离线的订阅者保存事件。
- [观察者模式](../观察者模式/)：事件消息跨越应用程序加以扩展的那个进程内模式。
- [领域事件](../领域事件/)：事件消息常常携带的建模概念。
- [事件携带状态转移](../事件携带状态转移/)：携带足够状态、使订阅者可以保留本地副本的事件。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Event Message”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/EventMessage.html>
- Martin Fowler，“What do you mean by 'Event-Driven'?”，martinfowler.com，2017 年。区分了事件通知、事件携带状态转移、事件溯源和 CQRS。<https://martinfowler.com/articles/201701-event-driven.html>
- Martin Fowler，“Event Collaboration”，martinfowler.com。<https://martinfowler.com/eaaDev/EventCollaboration.html>
- CloudEvents，“CloudEvents Specification”，1.0 版，CNCF。<https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md>
- Chris Richardson，“Pattern: Domain event”，microservices.io。<https://microservices.io/patterns/data/domain-event.html>
- Ben Stopford，*Designing Event-Driven Systems*，O'Reilly，2018 年。<https://www.confluent.io/designing-event-driven-systems/>
- Microsoft，“Asynchronous messaging options”，Azure 架构中心。讨论了事件与命令和消息的区别。<https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Wikipedia，“Event-driven architecture”。<https://en.wikipedia.org/wiki/Event-driven_architecture>
