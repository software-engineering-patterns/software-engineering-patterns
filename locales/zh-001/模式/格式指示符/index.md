---
title: 格式指示符
slug: 格式指示符
category: enterprise-integration
kind: pattern
summary: 在每一条消息中放入一个说明它使用哪种格式或版本的字段，使接收者可以在格式演进的同时正确地解析它。
aliases:
  - 消息版本
  - 模式标识符
  - Message Version
  - Schema Identifier
tags:
  - messaging
  - integration
  - versioning
  - schema-evolution
related:
  - 消息
  - 数据类型通道
  - 消息转换器
  - 规范化器
  - 容错读取者
  - api-版本控制
  - 规范数据模型
  - 信封包装器
---
# 格式指示符

## 概要

格式指示符是一条消息中的一项数据，它告诉接收者如何读取消息的其余部分。它可以是一个版本号、一个对保存在别处的模式的引用，或者模式本身。有了它，生产者可以随着时间的推移修改一种消息格式，而接收者可以同时处理新旧两种格式，而不必去猜测。

## 别名

消息版本（Message Version）、模式标识符（Schema Identifier）、内容类型（当它以一个[媒体类型](https://en.wikipedia.org/wiki/Media_type)来表达时）。

## 意图

通过让每一条消息都对它自己的格式进行自我描述，允许一种消息格式发生变化，而无需对每一个发送者和接收者进行一次协调一致的、同时进行的升级。

## 问题

一个订单服务发布 `OrderPlaced` 事件，由计费、发货、分析和一个积分计划来消费。团队需要支持多种币种，所以合计从 `"total": 49.90`（隐含地以美元计）变为 `"total": { "amountMinor": 4990, "currency": "USD" }`。

由三个团队拥有的四个消费者无法全都在同一时刻部署。有些事件已经以旧的格式躺在队列和主题中；分析服务每个季度都要重放一整年的历史。计费服务收到一个 `total` 是一个对象的事件，试图把它当作一个数字来处理，结果要么崩溃，要么更糟，计算出 `NaN` 并悄无声息地把它写进一张发票。

接收者可以嗅探形状（“如果 `total` 是一个对象，那它一定是新格式”），但嗅探很快就会失效。两个版本可能具有相同的形状却有着不同的含义（分与元），第三个版本可能看起来像第一个版本，而每一个消费者最终都会有它自己的脆弱的启发式规则。接收者所需要的，是消息明明白白地说出它采用的是哪一种格式。

## 背景与制约因素

- **格式会演进。** 业务需求会改变字段的含义、增加结构并淘汰字段。[模式演进](https://en.wikipedia.org/wiki/Schema_evolution)是生活中的一个事实。
- **发送者和接收者独立地部署。** 在任何涉及不止一个团队的集成中，都会有一个新旧版本共存的窗口期。
- **消息比代码活得更久。** 消息在队列中等待，躺在日志和主题中，并在几个月之后被重放。
- **形状不等于含义。** 两种格式可能在结构上完全相同，而在语义上却不同，所以接收者无法可靠地推断出格式。
- **自我描述要耗费字节。** 随每一条消息一起传送一个完整的模式代价高昂；只传送一个数字又需要一个可以查找这个数字的地方。
- **每种格式单独一个通道会让基础设施成倍增加。** 每个版本一个[数据类型通道](../数据类型通道/)很清晰，但难以扩展到许多个版本。

## 解决方案

在每一条消息的消息头中或者消息体中一个固定的位置上增加一个格式指示符，并让接收者在解释任何其他内容之前先读取它。*Enterprise Integration Patterns* 一书描述了三种形式：

- **版本号**：一个简单的标识符，例如 `2` 或 `orders.order-placed.v2`。发送者和接收者通过文档、代码或契约共享每一个版本的定义。
- **外键**：一个指向保存在别处的格式文档的标识符，例如一个模式注册表中的模式 ID，或者一个指向某个 JSON Schema 的 URL。在传输中很小巧，但接收者需要能访问注册表。
- **格式文档**：嵌入在消息中的模式本身。完全自包含，但在大小上代价高昂；主要用于文件和批处理容器，而不是单独的消息。

参与者有：

- **发送者**：在它产生的每一条消息上加盖指示符，并且始终与它实际写入的格式相匹配。
- **格式注册表或契约**：定义每一个指示符值的含义。它可能是一个共享的代码库、一份文档，或者一个模式注册表服务。
- **接收者**：首先读取指示符，然后分派给那种格式的解析器或升级器。未知的格式会被显式地拒绝，例如拒绝到一个[无效消息通道](../无效消息通道/)。

一种常见的接收者技术，是在每一个已知的较旧版本被解析之后，立即把它“向上转换”为当前的内存模型，使业务逻辑只看到一种形状。那是一个小型的、局部的[消息转换器](../消息转换器/)，而在一个共享通道前面的一组这样的转换器就是一个[规范化器](../规范化器/)。

## 结构

```mermaid
flowchart LR
    P1[Order service v1] -->|"format: order-placed/1"| CH[(orders channel)]
    P2[Order service v2] -->|"format: order-placed/2"| CH
    CH --> R[Receiver]
    R --> D{Read format indicator}
    D -->|order-placed/1| U1[Parse v1, upcast to v2]
    D -->|order-placed/2| U2[Parse v2]
    D -->|unknown| INV[(Invalid message channel)]
    U1 --> B[Business logic on current model]
    U2 --> B
```

两个版本的生产者都写入同一个通道。接收者只看指示符来决定使用哪一个解析器，把较旧的格式转换为当前的模型，并把任何它无法识别的东西发送到一个无效消息通道，而不是去猜测。

## 示例

订单服务给每一个事件打上一个 `format` 消息头。计费服务为每一个版本注册一个解码器，并把版本 1 向上转换为版本 2 的模型。

```typescript
interface Envelope {
  headers: {
    messageId: string;
    format: string; // for example "orders.order-placed/2"
    contentType: "application/json";
  };
  payload: string; // serialized body
}

// The current in-memory model that business logic uses.
interface OrderPlaced {
  orderId: string;
  customerId: string;
  total: { amountMinor: number; currency: string };
  placedAt: Date;
}

// Wire shapes for each published version.
interface OrderPlacedV1 { orderId: string; customerId: string; total: number; placedAt: string }
interface OrderPlacedV2 {
  orderId: string;
  customerId: string;
  total: { amountMinor: number; currency: string };
  placedAt: string;
}

type Decoder<T> = (payload: string) => T;

class UnknownFormatError extends Error {
  constructor(public readonly format: string) {
    super(`No decoder registered for format "${format}"`);
    this.name = "UnknownFormatError";
  }
}

export class FormatDispatcher<T> {
  private readonly decoders = new Map<string, Decoder<T>>();

  register(format: string, decoder: Decoder<T>): this {
    this.decoders.set(format, decoder);
    return this;
  }

  decode(envelope: Envelope): T {
    const decoder = this.decoders.get(envelope.headers.format);
    if (!decoder) throw new UnknownFormatError(envelope.headers.format);
    return decoder(envelope.payload);
  }
}

const orderPlaced = new FormatDispatcher<OrderPlaced>()
  .register("orders.order-placed/1", (payload) => {
    const v1 = JSON.parse(payload) as OrderPlacedV1;
    // Version 1 totals were US dollars as a decimal number.
    return {
      orderId: v1.orderId,
      customerId: v1.customerId,
      total: { amountMinor: Math.round(v1.total * 100), currency: "USD" },
      placedAt: new Date(v1.placedAt),
    };
  })
  .register("orders.order-placed/2", (payload) => {
    const v2 = JSON.parse(payload) as OrderPlacedV2;
    return { ...v2, placedAt: new Date(v2.placedAt) };
  });
```

在生产一方，格式字符串紧挨着序列化器存放，所以它不会与实际写入的形状发生偏离。在消费一方，未知的格式会被路由到一边，而不是让消费者循环崩溃。

```typescript
// Producer: one constant per published format, kept next to the serializer.
const ORDER_PLACED_FORMAT = "orders.order-placed/2";

export function serializeOrderPlaced(event: OrderPlaced, messageId: string): Envelope {
  const wire: OrderPlacedV2 = { ...event, placedAt: event.placedAt.toISOString() };
  return {
    headers: { messageId, format: ORDER_PLACED_FORMAT, contentType: "application/json" },
    payload: JSON.stringify(wire),
  };
}

// Consumer: billing.
export async function onOrderMessage(envelope: Envelope): Promise<void> {
  let event: OrderPlaced;
  try {
    event = orderPlaced.decode(envelope);
  } catch (error) {
    if (error instanceof UnknownFormatError) {
      await invalidMessages.send("billing.invalid", envelope, error.message);
      return;
    }
    throw error;
  }
  await createInvoice(event.orderId, event.customerId, event.total);
}

declare const invalidMessages: { send(channel: string, envelope: Envelope, reason: string): Promise<void> };
declare function createInvoice(
  orderId: string,
  customerId: string,
  total: { amountMinor: number; currency: string },
): Promise<void>;
```

从版本 1 的向上转换编码了真实的知识（“版本 1 的意思是美元”），而这恰恰是一个基于形状嗅探的启发式规则会弄错的知识。一旦任何地方都不再残留版本 1 的消息，包括可重放的历史在内，你就可以删除那个解码器。

## 何时使用

- 一种消息格式将会发生变化，而旧的消息、旧的生产者或旧的消费者仍然存在。
- 消息会被存储和重放，就像在事件日志或[事件溯源](../事件溯源/)中那样，所以旧的格式必须无限期地保持可读。
- 好几种格式共享一个通道，而为每一种格式创建一个通道是不切实际的。
- 生产者和消费者属于有着独立发布日程的不同团队或组织。
- 你希望显式地拒绝未知的格式，而不是在业务逻辑的深处失败。

## 何时不使用

- 生产者和消费者作为一个单元一起部署，并且没有消息在版本之间持久存在；一个格式字段只会增加繁文缛节，而没有任何好处。
- 你的序列化格式已经能处理兼容的演进，而你永远只做兼容的修改。为一个[容错读取者](../容错读取者/)增加可选字段不需要升级版本。
- 每一种格式都有它自己天然的通道，而对于你的拓扑来说，每种类型一个[数据类型通道](../数据类型通道/)更简单。
- 你想为每一个微小的修改都标注版本。每增加一个字段就增加一个版本会产生几十个解码器；把新版本留给破坏性的变化。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 生产者和消费者可以独立地升级 | 接收者必须为每一个仍在流通的版本保留解码器 |
| 队列和日志中的旧消息保持可读 | 如果是手工设置的，指示符和实际内容可能会发生偏离 |
| 未知的格式会快速而明显地失败 | 外键形式的指示符让接收者依赖于一个注册表 |
| 好几种格式可以共享一个通道 | 嵌入的格式文档会让每一条消息都膨胀起来 |
| 向上转换让业务逻辑只面对一个模型 | 决定什么才算“破坏性变化”需要团队的纪律 |

核心矛盾在于灵活性与累积的成本之间。你发布的每一种格式都会成为一个接收者要持续遵守的承诺，常常与消息被保留的时间一样长。一个格式指示符让共存成为可能；它并不让共存变得免费。把它与兼容性规则（增量式的修改保留在同一个版本上，破坏性的修改获得一个新版本）、一个弃用流程，以及一种得知最后一条旧消息何时消失的方式结合起来。

## 实现要点

- **把指示符放在无需解析消息体就能读取的地方。** 一个消息头或一个固定的前缀都可以。如果指示符在一个 JSON 消息体内部，接收者就必须先解析，才能知道如何解析。
- **为格式命名，而不仅仅是编号。** `orders.order-placed/2` 在被复制到日志和仪表盘中之后依然有意义；`2` 则不然。
- **从序列化器生成指示符。** 手工设置的版本字符串会发生偏离。把每一个格式常量与产生它的代码或模式绑定在一起。
- **在合适的地方使用媒体类型。** 在 HTTP 中以及在许多代理中，一个诸如 `application/vnd.example.order-placed.v2+json` 之类的内容类型是放置指示符的一个标准位置；[RFC 6838](https://www.rfc-editor.org/rfc/rfc6838) 涵盖了厂商媒体类型。
- **把编码与格式分开。** “这是 JSON”与“这是 order-placed 的版本 2”是不同的事实。如果你的通道承载不止一种序列化方式，就把两者都保留下来。
- **在边缘进行向上转换。** 在解码之后立即在一个地方把旧的格式转换为当前的模型，使业务逻辑不需要根据版本进行分支。
- **用录制下来的样本测试每一个解码器。** 在测试套件中为每一个版本保留真实的示例消息；消费者驱动的契约测试在这里会有所帮助。

## 已知应用

- MIME 使用 `Content-Type` 消息头来描述一个消息体的格式（[RFC 2045](https://www.rfc-editor.org/rfc/rfc2045)），而 HTTP 在请求和响应中复用了它。
- CloudEvents 规范为信封格式定义了 `specversion`，为数据的编码定义了 `datacontenttype`，还定义了一个标识数据模式的可选 `dataschema` URI。
- Confluent Schema Registry 的序列化器在每一条 Kafka 记录前面加上一个魔数字节和一个模式 ID，这是一种外键形式的格式指示符，由消费者对照注册表进行解析。
- Apache Avro 的对象容器文件把写入者的模式嵌入在文件头中，这是传送格式文档本身的一个例子。
- XML 文档常常使用包含一个版本的命名空间，使接收者可以区分模式的版本。

## 相关模式

- [数据类型通道](../数据类型通道/)：另一种选择，按通道而不是在消息中给格式打标签来区分格式。
- [消息转换器](../消息转换器/)：把一种格式转换为另一种；向上转换器就是小型的转换器。
- [规范化器](../规范化器/)：使用格式检测把每一条消息路由到正确的转换器，产生一种公共的格式。
- [规范数据模型](../规范数据模型/)：减少了正在使用的格式的数量；规范模型的各个版本仍然需要一个指示符。
- [信封包装器](../信封包装器/)：提供了指示符通常所在的消息头空间。
- [容错读取者](../容错读取者/)：吸收兼容的变化，使所需的版本变少。
- [API 版本控制](../api-版本控制/)：同一个问题在同步 API 中的对应物。
- [消息](../消息/)：格式指示符是一条消息的消息头的一部分。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> 描述了版本号、外键和格式文档三种形式。
- Gregor Hohpe，“Format Indicator”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/FormatIndicator.html>
- CloudEvents 规范，云原生计算基金会。<https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md>
- N. Freed 和 N. Borenstein，“Multipurpose Internet Mail Extensions (MIME) Part One: Format of Internet Message Bodies”，RFC 2045，IETF，1996 年。<https://www.rfc-editor.org/rfc/rfc2045>
- N. Freed、J. Klensin 和 T. Hansen，“Media Type Specifications and Registration Procedures”，RFC 6838，IETF，2013 年。<https://www.rfc-editor.org/rfc/rfc6838>
- Confluent 文档，“Formats, Serializers, and Deserializers”，Schema Registry。<https://docs.confluent.io/platform/current/schema-registry/fundamentals/serdes-develop/index.html>
- Apache Avro 文档。<https://avro.apache.org/docs/>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年。第 4 章，“Encoding and Evolution”。
- Greg Young，*Versioning in an Event Sourced System*，Leanpub，2017 年。
- Martin Fowler，“TolerantReader”，martinfowler.com，2011 年。<https://martinfowler.com/bliki/TolerantReader.html>
