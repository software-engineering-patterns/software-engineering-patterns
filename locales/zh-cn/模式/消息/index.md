---
title: 消息
slug: 消息
category: enterprise-integration
kind: pattern
summary: 把一个应用程序发送给另一个应用程序的数据打包成一个自包含的记录，它带有一个消息系统和接收者都能理解的消息头，以及一个由接收者来解释的消息体。
aliases:
  - 信封
  - Envelope
tags:
  - messaging
  - eip
  - message-construction
  - data-exchange
related:
  - 消息传递
  - 消息通道
  - 命令消息
  - 文档消息
  - 事件消息
  - 信封包装器
  - 关联标识符
  - 格式指示符
---
# 消息

## 概要

消息是在一个消息系统中穿行的数据单元：一个带有诸如标识符、类型和时间戳之类的元数据的消息头，加上一个带有应用数据的消息体。应用程序从不通过一个通道推送对象或调用彼此的函数；它们就消息的形状达成一致，把它们的数据转换为消息，再把收到的消息转换回数据。把消息设计做对（什么放进消息头，什么放进消息体，以及它如何演进），决定了整个集成有多稳健。

## 别名

信封（Envelope），指的是消息头加消息体的结构。具体的产品使用它们自己的术语：Kafka 中的记录（record），CloudEvents 中的事件（event），网络协议中的数据报（datagram）。

## 意图

通过把信息打包成一个离散的、自我描述的记录，在由一个消息通道连接起来的应用程序之间传递信息，使消息系统可以存储和投递它，而接收者无需向发送者询问任何事情就能理解它。

## 问题

订单服务和仓库服务由一个通道连接起来。订单服务的开发者习惯了调用函数，一开始就用 `JSON.stringify` 序列化他们内存中的 `Order` 对象，并把它写入通道。

它能用一个星期。然后订单团队把 `shipping` 重命名为 `shipTo`，于是仓库在每一条消息上都崩溃了。客服询问是哪一条消息创建了一份重复的拣货单；却没有任何标识符可以搜索。仓库收到了一条被投递了两次的消息，却没有办法分辨。一条取消消息在它所取消的订单之前到达，而没有人能说清楚哪一个先发生，因为没有时间戳。当一条格式错误的消息落到死信通道上时，没有人能分辨它本来应该是哪一种消息，或者是哪个系统发送了它。

这些问题中的每一个都有同样的原因：负载被当作了消息。一个函数参数可以依赖于调用者和被调用者共享一个进程、一个版本以及一个时间点。一条消息则不能。它必须携带接收者解释它所需要的一切，可能是在几天之后，在一个不同的代码库中，可能还是在被存储、重试并经由好几个中介路由之后。

## 背景与制约因素

- **接收者只有这条消息。** 它无法询问发送者一个字段是什么意思，或者它当时使用的是哪个版本。
- **基础设施需要元数据，而它不应当从消息体中解析出来。** 路由、过期、去重和追踪必须在不理解业务数据的情况下就能工作。
- **消息比代码活得更久。** 今天写入的一条消息，可能在明年、在两个应用程序都已经改变之后，从一个日志中被重放。
- **大小很重要。** 代理有大小限制和性能的最佳区间；大的负载会拖慢每一跳。
- **平台中立。** 发送者和接收者可能使用不同的语言，所以格式必须是独立于语言的。
- **意图很重要。** 同样的数据可以意味着“做这件事”、“这件事发生了”或者“这是当前状态”，而接收者必须知道是哪一种。

## 解决方案

以由两部分组成的消息来发送数据：

- **消息头**：*关于*这条消息的信息，由消息系统和通用的接收代码使用。典型的字段有一个唯一的消息标识符、一个消息类型和版本、它被创建的时间、内容类型、一个[关联标识符](../关联标识符/)、一个用于回复的[返回地址](../返回地址/)，以及一个过期时间。
- **消息体（负载）**：应用数据，采用双方约定好的格式，通常是 JSON、Avro、Protocol Buffers 或 XML。消息系统把它当作不透明的字节来对待。

发送应用程序通过一个有意为之的步骤来构建消息，这个步骤把它的内部模型映射到约定好的消息格式，而接收应用程序做相反的事情，并在过程中进行校验。消息格式是一份公共契约；内部模型则不是。

每一条消息还有一个意图，而 Hohpe 和 Woolf 列出了三种常见的类型：

- **[命令消息](../命令消息/)**：请求接收者做某件事（“ShipOrder”）。
- **[事件消息](../事件消息/)**：告诉接收者某件事发生了（“OrderPlaced”）。
- **[文档消息](../文档消息/)**：传递一个数据结构，并把如何处理它留给接收者决定（“CustomerProfile”）。

参与者有：

- **发送者**：把它的数据映射为一条消息并发送它。
- **消息**：消息头加消息体，一旦发送就不可改变。
- **消息系统**：存储和投递消息，只读取消息头。
- **接收者**：校验消息，并把它映射回它自己的模型。

消息是一般性的概念；命令、事件和文档模式按照意图对它进行细化，而[信封包装器](../信封包装器/)涵盖了为了某种特定的传输而把一种消息格式包装在另一种格式之内的情况。一个[领域事件](../领域事件/)是一个限界上下文内部的建模概念；当你把它发布给其他应用程序时，它就成了一条事件消息的消息体。

## 结构

```mermaid
classDiagram
    class Message~T~ {
        +MessageHeaders headers
        +T body
    }
    class MessageHeaders {
        +string messageId
        +string type
        +number version
        +string occurredAt
        +string source
        +string contentType
        +string correlationId
        +string causationId
        +string replyTo
        +string expiresAt
    }
    Message *-- MessageHeaders
    Message <|-- CommandMessage
    Message <|-- EventMessage
    Message <|-- DocumentMessage
```

每一条消息都有同样的消息头形状，所以通用的代码（去重、日志、追踪、过期、路由）可以处理任何消息。只有消息体和 `type` 有所不同。命令、事件和文档这几种特化是通过命名和处理约定来区分的，而不是通过一种不同的传输格式。

## 示例

下面的类型定义了一个在订单领域中通用的消息信封、以一致的消息头构建命令和事件的工厂、在传输格式之间的序列化和反序列化，以及接收方拒绝任何它不理解的东西的校验。消息头的布局遵循 CloudEvents 规范的精神，但不依赖于它。

```typescript
export interface MessageHeaders {
  messageId: string;       // unique per message; receivers deduplicate on it
  type: string;            // what the body is, e.g. "sales.order-placed"
  version: number;         // body schema version
  occurredAt: string;      // ISO 8601, set by the sender
  source: string;          // sending application
  contentType: "application/json";
  correlationId: string;   // ties together all messages of one business flow
  causationId?: string;    // the message that caused this one
  replyTo?: string;        // channel for a reply, if one is expected
  expiresAt?: string;      // after this, the message is worthless
}

export interface Message<T> {
  readonly headers: Readonly<MessageHeaders>;
  readonly body: Readonly<T>;
}

type HeaderInput = Pick<MessageHeaders, "type" | "version"> &
  Partial<Pick<MessageHeaders, "correlationId" | "replyTo" | "expiresAt">>;

export function createMessage<T>(source: string, header: HeaderInput, body: T, cause?: Message<unknown>): Message<T> {
  const messageId = crypto.randomUUID();
  return Object.freeze({
    headers: Object.freeze({
      ...header,
      messageId,
      occurredAt: new Date().toISOString(),
      source,
      contentType: "application/json" as const,
      correlationId: header.correlationId ?? cause?.headers.correlationId ?? messageId,
      causationId: cause?.headers.messageId,
    }),
    body: Object.freeze(structuredClone(body)),
  });
}

// Body contracts, versioned independently of the services' internal models.
export interface OrderPlacedV2 {
  orderId: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
  currency: string;
}

export interface ShipOrderV1 {
  orderId: string;
  lines: { sku: string; quantity: number }[];
  shipTo: { name: string; line1: string; postalCode: string; country: string };
}
```

序列化在传输时让消息头和消息体保持分开，大多数代理就是这样承载它们的（AMQP 的属性和消息头、Kafka 的记录头、HTTP 头部）。反序列化把字节当作不受信任的输入来对待：

```typescript
export interface WireMessage {
  headers: Record<string, string>;
  payload: Buffer;
}

export function toWire<T>(message: Message<T>): WireMessage {
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(message.headers)) {
    if (value !== undefined) headers[key] = String(value);
  }
  return { headers, payload: Buffer.from(JSON.stringify(message.body), "utf8") };
}

export class InvalidMessageError extends Error {
  constructor(message: string, public readonly wire: WireMessage) {
    super(message);
    this.name = "InvalidMessageError";
  }
}

type BodyParser<T> = (raw: unknown) => T;

export function fromWire<T>(wire: WireMessage, expectedType: string, parsers: Record<number, BodyParser<T>>): Message<T> {
  const h = wire.headers;
  if (!h.messageId || !h.type || !h.version || !h.occurredAt || !h.source || !h.correlationId) {
    throw new InvalidMessageError("missing required header", wire);
  }
  if (h.type !== expectedType) throw new InvalidMessageError(`expected ${expectedType}, got ${h.type}`, wire);
  if (h.expiresAt && Date.parse(h.expiresAt) < Date.now()) throw new InvalidMessageError("message expired", wire);

  const parse = parsers[Number(h.version)];
  if (!parse) throw new InvalidMessageError(`unsupported version ${h.version} of ${h.type}`, wire);

  return {
    headers: {
      messageId: h.messageId,
      type: h.type,
      version: Number(h.version),
      occurredAt: h.occurredAt,
      source: h.source,
      contentType: "application/json",
      correlationId: h.correlationId,
      causationId: h.causationId,
      replyTo: h.replyTo,
      expiresAt: h.expiresAt,
    },
    body: parse(JSON.parse(wire.payload.toString("utf8"))),
  };
}
```

一个同时接受一条消息的当前版本和上一个版本的接收者，会在入口处升级旧的消息体，使它的其余代码只看到一种形状：

```typescript
interface OrderPlacedV1 { orderId: string; customerId: string; skus: string[]; totalCents: number }

const asRecord = (raw: unknown): Record<string, unknown> => {
  if (typeof raw !== "object" || raw === null) throw new TypeError("body is not an object");
  return raw as Record<string, unknown>;
};

const orderPlacedParsers: Record<number, BodyParser<OrderPlacedV2>> = {
  1: (raw) => {
    const v1 = asRecord(raw) as unknown as OrderPlacedV1;
    // V1 had no per-line quantities or prices; treat each SKU as one unit at an unknown price.
    return { orderId: v1.orderId, customerId: v1.customerId, currency: "USD",
      lines: v1.skus.map((sku) => ({ sku, quantity: 1, unitPriceCents: 0 })) };
  },
  2: (raw) => asRecord(raw) as unknown as OrderPlacedV2,
};

// Sender: the order service publishes an event, and the warehouse command it causes.
const placed = createMessage<OrderPlacedV2>("order-service", { type: "sales.order-placed", version: 2 }, {
  orderId: "8812", customerId: "c-1042", currency: "USD",
  lines: [{ sku: "KETTLE-1", quantity: 2, unitPriceCents: 4_499 }],
});
const ship = createMessage<ShipOrderV1>("order-service", {
  type: "warehouse.ship-order", version: 1,
  expiresAt: new Date(Date.now() + 24 * 3_600_000).toISOString(),
}, {
  orderId: "8812", lines: [{ sku: "KETTLE-1", quantity: 2 }],
  shipTo: { name: "R. Alvarez", line1: "12 Elm St", postalCode: "02139", country: "US" },
}, placed);

// Receiver: billing reads the event from the wire.
const received = fromWire(toWire(placed), "sales.order-placed", orderPlacedParsers);
console.info(received.headers.messageId, received.body.lines.length);
console.info(ship.headers.correlationId === placed.headers.correlationId); // true: same business flow
```

示例中的解析器只检查消息体是不是一个对象；一个生产环境的接收者会校验每一个字段，通常是借助一个模式库或生成的代码。重要的是结构：一个任何基础设施都能读取的稳定的消息头，一个只有接收者才解释的带版本的消息体，以及一条让不受信任的字节变成受信任的数据的显式边界。

## 何时使用

- 每一次你使用[消息传递](../消息传递/)的时候。问题不在于是否使用消息，而在于如何设计它们。
- 基础设施（路由器、去重器、追踪器、过期检查）必须在不理解消息体的情况下处理消息。
- 消息可能会被存储、重放，或者在发送很久之后才被读取，所以它们必须描述它们自己。
- 好几个团队、语言或版本必须就在一个通道中流动的东西达成一致。
- 你需要跨越许多消息和服务来追踪一个业务流程。

## 何时不使用

- 数据太大，无法舒适地在消息系统中穿行（图像、文档、大型抽取数据）。把它存储在别处，并用[存单](../存单/)发送一个引用。
- 一串数据确实属于一个整体单元，例如一份多部分的文档。使用[消息序列](../消息序列/)，而不是在消息体中发明临时拼凑的分块方式。
- 不要在一个组件已经共享类型和内存的单一进程内部使用一个完整的、通用的消息头设计。一次普通的函数调用或一个内存中的事件对象就足够了。
- 不要把消息当作一个远程对象来使用：消息携带的是数据，而不是行为或指回发送者内存的引用。
- 不要把内部的领域对象直接序列化为消息体。把它们映射到一份显式的契约，否则你的内部重构就会成为对每一个接收者的破坏性变更。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 自包含：接收者除了这条消息之外什么都不需要 | 元数据给每一条消息增加了字节和设计上的功夫 |
| 通用的基础设施仅凭消息头就能工作 | 消息头约定必须在团队之间达成一致并被强制执行 |
| 显式的契约把内部模型与传输格式解耦 | 在每一个通道的两侧都需要映射代码 |
| 带版本的消息体允许独立部署 | 支持旧版本会积累升级代码 |
| 标识符使去重、追踪和审计成为可能 | 更大或更丰富的消息会耗费带宽和存储 |

核心矛盾在于自给自足与大小之间。一条消息携带的东西越多（完整的状态、丰富的元数据、历史），接收者对其他任何东西的依赖就越少，而每一条消息也就变得越重，并与发送者的模型耦合得越紧。只携带标识符的薄消息会迫使接收者回调以获取细节，这重新引入了[消息传递](../消息传递/)本来要消除的时间上的耦合。大多数设计最终选定一个一致的、紧凑的消息头，加上一个恰好包含已知接收者所需内容的消息体，并通过版本有意识地让它成长。

## 实现要点

- **在发送者处生成消息标识符。** 使用一个 [UUID](https://en.wikipedia.org/wiki/Universally_unique_identifier) 或另一个唯一键，并让接收者基于它或者基于一个业务键进行去重。
- **让消息不可变。** 一旦发送，一条消息就是一个关于过去的事实。永远不要编辑它；发送一条新的。
- **为每一个消息体标注版本。** 把版本放在消息头中，以兼容的方式增加字段，并在发布期间至少为上一个版本保留解析器。[格式指示符](../格式指示符/)就是针对这一点的模式。
- **传播关联和因果关系。** 把关联标识符从传入的消息复制到它所引起的每一条消息中，并把传入消息的标识符记录为因果标识符。
- **按照意图来命名类型。** `OrderPlaced` 是一个事件，`ShipOrder` 是一个命令。混用这两种语法会让每个人都对谁拥有决定权感到困惑。
- **为时间敏感的消息设置过期时间。** 一份报价或一个当日发货命令，如果处理得太晚可能会有害。参见[消息过期](../消息过期/)。
- **在边界处进行校验。** 在一个地方把不受信任的字节解析为有类型的数据，并把失败路由到一个无效消息通道。
- **考虑一个标准的信封。** CloudEvents 定义了通用的消息头属性以及针对许多传输方式的绑定，这在许多团队或供应商共享通道时很有帮助。

## 已知应用

- Java 消息服务 API 把消息定义为消息头、属性和一个消息体，并为文本、字节、映射和对象定义了不同的消息类型。
- AMQP 0-9-1 消息在一个不透明的消息体旁边携带一组标准属性（例如消息 ID、关联 ID、reply-to、内容类型和过期时间）。
- Apache Kafka 记录携带一个键、一个值、一个时间戳以及可选的消息头。
- CloudEvents 规范，一个云原生计算基金会的项目，跨越各种传输方式标准化了诸如 `id`、`source`、`type` 和 `time` 之类的事件元数据。
- 电子邮件遵循同样的结构：用于路由和元数据的消息头，以及用于内容的消息体，正如互联网消息格式所规定的那样。

## 相关模式

- [消息传递](../消息传递/)：以消息为交换单位的集成风格。
- [消息通道](../消息通道/)：消息在其中穿行的管道。
- [命令消息](../命令消息/)：一条请求接收者采取行动的消息。
- [事件消息](../事件消息/)：一条宣告某件事已经发生的消息。
- [文档消息](../文档消息/)：一条传递数据并把决定留给接收者的消息。
- [信封包装器](../信封包装器/)：为了经由一个特定的系统传输，把一条消息包装在另一种格式之内。
- [关联标识符](../关联标识符/)：一个把相关的消息（例如一个请求及其回复）联系起来的消息头。
- [格式指示符](../格式指示符/)：一个告诉接收者它正在读取的是哪个版本的格式的消息头或字段。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Message”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/Message.html>
- Gregor Hohpe 和 Bobby Woolf，“Introduction to Message Construction”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageConstructionIntro.html>
- CloudEvents 规范，云原生计算基金会。<https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。关于编码与演进的章节讲述了消息中数据的模式演进。<https://dataintensive.net/>
- Martin Fowler，“What do you mean by 'Event-Driven'?”，martinfowler.com，2017 年。<https://martinfowler.com/articles/201701-event-driven.html>
- P. Resnick（编），“Internet Message Format”，RFC 5322，2008 年。<https://www.rfc-editor.org/rfc/rfc5322>
- RabbitMQ 文档，“AMQP 0-9-1 Model Explained”。<https://www.rabbitmq.com/tutorials/amqp-concepts>
- Wikipedia，“Message passing”。<https://en.wikipedia.org/wiki/Message_passing>
