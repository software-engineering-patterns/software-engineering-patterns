---
title: 规范化器
slug: 规范化器
category: enterprise-integration
kind: pattern
summary: 把每一条传入的消息路由到一个按其格式选择的转换器，使以不同形状到达的、语义上等价的消息全都以一种公共的格式离开。
aliases:
  - 标准化器
  - Normalizer
tags:
  - messaging
  - message-transformation
  - data-formats
  - integration
related:
  - 消息转换器
  - 规范数据模型
  - 基于内容的路由器
  - 格式指示符
  - 数据类型通道
  - 无效消息通道
  - 防腐层
  - 容错读取者
---
# 规范化器

## 概要

规范化器接受那些含义相同、却以不同格式到达的消息，检测出每一条消息使用的是哪种格式，并把它交给相匹配的转换器。每一个转换器都产生同样的输出格式，所以下游的一切看到的都是同一种形状。它是一个[基于内容的路由器](../基于内容的路由器/)后面跟着一组[消息转换器](../消息转换器/)，被打包成一个单一的组件。

## 别名

标准化器（Normalizer）。

## 意图

让一个系统可以从许多来源接收同一种业务消息，每一个来源都有它自己的格式，而系统的其余部分恰好只处理一种格式。

## 问题

考虑一家追踪通过好几家承运商发出的包裹的物流公司。每一家承运商都向一个 [Webhook](https://en.wikipedia.org/wiki/Webhook) 端点推送追踪更新，而每一家都说着它自己的方言：

- 承运商 A 发送带有 `trackingNumber`、一个 [ISO 8601](https://en.wikipedia.org/wiki/ISO_8601) 时间戳以及诸如 `"OUT_FOR_DELIVERY"` 之类的状态码的 JSON。
- 承运商 B 发送带有 `awb`（航空运单）、一个以秒为单位的 Unix 时间戳以及数字状态码的 JSON，其中 `30` 表示“运输中”。
- 承运商 C 是一个较老的区域性合作伙伴，它上传以分号分隔的文本行，带有一种本地的日期格式和一个自由文本的状态列。

这三者描述的都是同一个事件：“包裹 X 在时间 Z、在地点 L 到达了状态 Y”。然而，如果每一种格式都直接流入追踪服务、客户通知服务和配送分析管道，那么这些消费者中的每一个都会长出三个解析分支。增加第四家承运商意味着要修改所有这些消费者。更糟糕的是，这些分支会逐渐分道扬镳：分析服务把承运商 B 的代码 `35` 映射为“延误”，而通知服务把它当作“运输中”，于是客户收到的电子邮件与仪表盘相互矛盾。

你想要的是一个地方，在那里“一条无论采用何种格式的承运商追踪更新”变成“一个采用我们的格式的追踪事件”。

## 背景与制约因素

- **来源不在你的控制之下。** 合作伙伴、被收购的系统和供应商各自都有它们自己的格式，并且不会为了你而修改它们。
- **含义是共享的，语法则不然。** 这些消息携带着同样的业务事实，所以一种公共的表示是可能的。
- **消费者不应当知道来源。** 一个必须识别每一种来源格式的消费者会把自己与每一个合作伙伴耦合在一起。
- **新的来源会随着时间出现。** 增加一个来源应当是一个局部的修改。
- **格式检测并不总是轻而易举的。** 有时一个消息头、端点或通道可以标识格式；有时你必须嗅探内容。
- **无法识别的输入必须去往某个地方。** 悄无声息地丢弃或者只解析一半一条消息，比大声地拒绝它更糟糕。

## 解决方案

在这类消息的入口点放一个规范化器。它有两个协同工作的部分：

- **格式检测器（路由器）**：检查每一条传入的消息，并决定它采用的是哪种格式。它可以使用一个诸如[格式指示符](../格式指示符/)之类的消息头、消息到达的通道或端点，或者内容本身（一个根元素、一个字段名、一个魔数前缀）。
- **转换器**：每种来源格式一个，每一个都把那种格式转换为公共的输出格式。每一个转换器恰好只懂一种方言。

转换器所产生的一切都去往单个输出通道。检测器无法分类的消息，或者转换器无法解析的消息，会去往一个[无效消息通道](../无效消息通道/)以供检查。

输出格式通常是一条[规范数据模型](../规范数据模型/)消息，尽管并非必须如此。这个区别很重要：规范数据模型是在许多集成之间共享的、达成一致的目标格式，而规范化器是把一种消息类型的许多变体转换为单一格式的机制。你可以规范化为一种只属于某一个消费者的私有格式。

比较一下它的邻居。一个普通的消息转换器把一种已知的格式转换为另一种。一个基于内容的路由器选择一个目的地，而不改变消息。规范化器把两者结合起来，而它的决定性特征是多对一的形态：多种输入格式，一种输出格式，用于一种消息。

## 结构

```mermaid
flowchart LR
    IN[Incoming tracking updates] --> D{Format detector}
    D -->|carrier A JSON| TA[Translator A]
    D -->|carrier B JSON| TB[Translator B]
    D -->|carrier C text| TC[Translator C]
    D -->|unknown| INV[Invalid message channel]
    TA --> OUT[Normalized TrackingEvent channel]
    TB --> OUT
    TC --> OUT
```

检测器位于转换器前面，从不改变消息；它只进行分类。每一个转换器处理一个来源，并发出公共的格式。下游的消费者订阅单个输出通道，永远看不到任何特定于承运商的消息。增加一家承运商意味着增加一个转换器和一条检测规则。

## 示例

这个 TypeScript 规范化器处理问题中的三种承运商格式。检测规则在存在 Webhook 来源消息头时使用它，否则就回退到嗅探内容。每一个转换器都是一个带有一个 `canHandle` 检查和一个 `translate` 函数的小对象，所以增加一家承运商只是往列表中增加一个条目。

```typescript
export type TrackingStatus = "label-created" | "in-transit" | "out-for-delivery" | "delivered" | "exception";

export interface TrackingEvent {
  carrier: "carrier-a" | "carrier-b" | "carrier-c";
  trackingNumber: string;
  status: TrackingStatus;
  occurredAt: string; // ISO 8601, UTC
  location?: string;
}

export interface RawMessage {
  headers: Record<string, string | undefined>;
  body: string;
}

interface FormatTranslator {
  readonly name: TrackingEvent["carrier"];
  canHandle(message: RawMessage): boolean;
  translate(message: RawMessage): TrackingEvent[];
}

class UnparseableMessageError extends Error {}

const carrierA: FormatTranslator = {
  name: "carrier-a",
  canHandle: (m) => m.headers["x-source"] === "carrier-a" || m.body.includes('"trackingNumber"'),
  translate(m) {
    const data = JSON.parse(m.body) as { trackingNumber: string; status: string; timestamp: string; city?: string };
    const statuses: Record<string, TrackingStatus> = {
      LABEL_CREATED: "label-created",
      IN_TRANSIT: "in-transit",
      OUT_FOR_DELIVERY: "out-for-delivery",
      DELIVERED: "delivered",
    };
    return [{
      carrier: "carrier-a",
      trackingNumber: data.trackingNumber,
      status: statuses[data.status] ?? "exception",
      occurredAt: new Date(data.timestamp).toISOString(),
      location: data.city,
    }];
  },
};

const carrierB: FormatTranslator = {
  name: "carrier-b",
  canHandle: (m) => m.headers["x-source"] === "carrier-b" || m.body.includes('"awb"'),
  translate(m) {
    const data = JSON.parse(m.body) as { awb: string; code: number; ts: number; hub?: string };
    const status: TrackingStatus =
      data.code === 10 ? "label-created"
      : data.code === 30 ? "in-transit"
      : data.code === 40 ? "out-for-delivery"
      : data.code === 50 ? "delivered"
      : "exception";
    return [{
      carrier: "carrier-b",
      trackingNumber: data.awb,
      status,
      occurredAt: new Date(data.ts * 1000).toISOString(),
      location: data.hub,
    }];
  },
};

const carrierC: FormatTranslator = {
  name: "carrier-c",
  canHandle: (m) => m.headers["x-source"] === "carrier-c" || /^[A-Z0-9]+;\d{2}\.\d{2}\.\d{4}/.test(m.body),
  translate(m) {
    // One update per line: TRACKING;DD.MM.YYYY HH:MM;STATUS TEXT;DEPOT
    return m.body.trim().split("\n").map((line) => {
      const [trackingNumber, when, statusText, depot] = line.split(";");
      const match = /^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2})$/.exec(when ?? "");
      if (!trackingNumber || !match || !statusText) throw new UnparseableMessageError(`Bad line: ${line}`);
      const [, dd, mm, yyyy, hh, min] = match;
      const text = statusText.toLowerCase();
      const status: TrackingStatus =
        text.includes("zugestellt") || text.includes("delivered") ? "delivered"
        : text.includes("zustellung") ? "out-for-delivery"
        : text.includes("transit") ? "in-transit"
        : "exception";
      return {
        carrier: "carrier-c" as const,
        trackingNumber,
        status,
        occurredAt: new Date(Date.UTC(+yyyy, +mm - 1, +dd, +hh, +min)).toISOString(),
        location: depot?.trim() || undefined,
      };
    });
  },
};

export class TrackingNormalizer {
  constructor(
    private readonly translators: readonly FormatTranslator[],
    private readonly publish: (event: TrackingEvent) => Promise<void>,
    private readonly reject: (message: RawMessage, reason: string) => Promise<void>,
  ) {}

  async handle(message: RawMessage): Promise<void> {
    const translator = this.translators.find((t) => t.canHandle(message));
    if (!translator) {
      await this.reject(message, "unrecognized format");
      return;
    }
    let events: TrackingEvent[];
    try {
      events = translator.translate(message);
    } catch (error) {
      await this.reject(message, `${translator.name}: ${(error as Error).message}`);
      return;
    }
    for (const event of events) await this.publish(event);
  }
}
```

把它连接起来需要转换器列表和两个通道：

```typescript
const normalizer = new TrackingNormalizer(
  [carrierA, carrierB, carrierC],
  (event) => broker.send("tracking.events", JSON.stringify(event)),
  (message, reason) => broker.send("tracking.invalid", JSON.stringify({ reason, message })),
);

await normalizer.handle({
  headers: { "x-source": "carrier-b" },
  body: '{"awb":"7781200045","code":30,"ts":1765440000,"hub":"Leipzig"}',
});

declare const broker: { send(channel: string, body: string): Promise<void> };
```

注意来源消息头优先于嗅探。内容嗅探是一种后备手段，而当两个嗅探器都可能匹配时，列表的顺序就很重要。承运商 C 的转换器还表明，一个规范化器可以把一个输入拆分成好几条输出消息，这在批量格式中很常见。（为了简洁起见，这里把承运商 C 的本地时间戳当作 UTC 处理；一个真实的转换器会应用合作伙伴的时区。）

## 何时使用

- 好几个来源以不同的格式发送同一种业务消息，而你无法让它们达成一致。
- 你在集成合作伙伴、被收购的公司或供应商的产品，而新的来源会随着时间出现。
- 否则好几个消费者都要各自解析每一种来源格式。
- 你在采用一个[规范数据模型](../规范数据模型/)，并需要一个地方把遗留格式转换进去。
- 你需要一个地方来强制执行一致的语义，例如为每个人都以相同的方式映射状态码或时区。

## 何时不使用

- 只有一种来源格式。一个单一的[消息转换器](../消息转换器/)就足够了。
- 这些消息在语义上并不等价。把一个订单和一张发票强行塞进一个模式，会产生一个对谁都没有帮助的含糊的联合类型。使用单独的通道，以及每种类型一个[数据类型通道](../数据类型通道/)。
- 来源之间只在一个[容错读取者](../容错读取者/)可以忽略的可选字段上有所不同。
- 消费者确实需要那些公共格式会丢弃的、特定于来源的细节，例如一家承运商的专有诊断字段。规范化公共的核心部分并把原始消息一起传递下去，或者让那个消费者读取原始的数据源。
- 每一个来源都已经有了它自己的通道，而你控制着两端。在每一个通道上放一个转换器比一个路由器加上一组转换器更简单。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消费者只看到一种格式，并且对来源保持不知情 | 公共格式可能会丢失特定于来源的细节 |
| 增加一个来源是一个局部的修改：一个转换器，一条规则 | 当格式看起来相似时，内容嗅探可能会把消息分错类 |
| 一个强制执行语义映射（代码、单位、时区）的地方 | 如果每个团队都去编辑它，它就会成为一个瓶颈和一个协调点 |
| 无法识别的输入在一个地方可见地失败 | 转换器悄无声息地把未知的值映射为默认值，可能会掩盖数据质量问题 |
| 易于测试：每一个转换器都是一个带有样本输入的纯函数 | 对公共格式的修改会波及每一个转换器 |

核心矛盾在于统一性与保真度之间。你规范化得越激进，消费者就变得越简单，而你丢弃的来源细微差别也就越多。根据消费者真正需要的东西来选择输出格式，为了诊断而保留原始消息的一份原始副本（或者一个对它的引用），并把任何你无法有把握地映射的东西路由到一个显式的异常状态或无效通道，而不是去猜测。

## 实现要点

- **偏爱显式的格式识别。** 每个来源单独的端点、一个来源消息头，或者一个[格式指示符](../格式指示符/)都胜过内容嗅探。只把嗅探作为后备手段，并让规则相互排斥。
- **让转换器保持纯粹。** 一个只转换数据的转换器很容易用从每一个来源录制下来的样本消息进行单元测试。把这些样本作为测试数据存储在代码仓库中。
- **对未知的值进行计数。** 把一个无法识别的状态码映射为 `"exception"` 是合理的，但在发生这种情况时要发出一个指标，否则一个合作伙伴的新代码会在几个月里都无人察觉。
- **保留来源信息。** 在规范化后的输出中携带来源名称和原始消息 ID，使客服人员可以把一个奇怪的事件追溯到它的原始输入。
- **在边缘进行规范化。** 把规范化器放在尽可能靠近入口点的地方，与[防腐层](../防腐层/)的精神一致，使外来的格式永远不会渗入内部。
- **为输出标注版本。** 当公共格式发生变化时，在旧版本旁边发布新版本，直到消费者完成迁移。

## 已知应用

- Apache Camel 把 Normalizer EIP 记录为一个与消息转换器相结合的基于内容的路由器，使用的是它的路由和转换构建块。
- 诸如 MuleSoft Anypoint、Azure Logic Apps 和 Spring Integration 之类的集成平台，常常把规范化实现为一个路由步骤后面跟着按格式划分的转换器。
- 电子数据交换（EDI）网关通常会把合作伙伴的文档，例如 ANSI X12、EDIFACT 以及合作伙伴特定的平面文件等格式，规范化为一种内部格式，然后再把它们传递给企业资源计划系统。
- 支付和银行枢纽在迁移项目期间把遗留的消息格式规范化为 ISO 20022 表示。

## 相关模式

- [消息转换器](../消息转换器/)：把一种格式转换为另一种；一个规范化器为每一种来源格式包含一个转换器。
- [基于内容的路由器](../基于内容的路由器/)：按内容选择一个目的地；规范化器的检测器就是一个。
- [规范数据模型](../规范数据模型/)：一个规范化器常常产生的共享目标格式。
- [格式指示符](../格式指示符/)：一个告诉检测器它拿到的是哪种格式的字段或消息头，避免了猜测。
- [数据类型通道](../数据类型通道/)：每种消息类型一个通道；规范化发生在一种类型之内，而不是跨越类型。
- [无效消息通道](../无效消息通道/)：当没有任何转换器接受消息时，消息去往的地方。
- [防腐层](../防腐层/)：一条转换外来模型的领域驱动设计边界；一个规范化器常常是它在消息传递一侧的实现。
- [容错读取者](../容错读取者/)：无需转换器就能吸收微小的差异；当格式只有轻微的不同时使用它。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 8 章“Message Transformation”介绍了 Normalizer。
- Gregor Hohpe 和 Bobby Woolf，“Normalizer”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/Normalizer.html>
- Gregor Hohpe 和 Bobby Woolf，“Message Translator”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageTranslator.html>
- Apache Camel 文档，“Normalizer”。<https://camel.apache.org/components/latest/eips/normalizer.html>
- Spring Integration 参考文档，“Transformer”。<https://docs.spring.io/spring-integration/reference/transformer.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。第 14 章讲述了防腐层。
- Martin Fowler，“TolerantReader”，martinfowler.com，2011 年。<https://martinfowler.com/bliki/TolerantReader.html>
- Wikipedia，“Data mapping”。<https://en.wikipedia.org/wiki/Data_mapping>
- Wikipedia，“Electronic Data Interchange”。<https://en.wikipedia.org/wiki/Electronic_Data_Interchange>
