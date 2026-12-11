---
title: 信封包装器
slug: 信封包装器
category: enterprise-integration
kind: pattern
summary: 把应用程序数据包裹在一个信封之中，这个信封携带着消息基础设施所要求的消息头、编码和安全措施，并在接收应用程序看到它之前再把它拆开。
aliases:
  - 信封
  - 消息信封
  - Envelope
  - Message envelope
tags:
  - messaging
  - transformation
  - integration
  - metadata
related:
  - 消息
  - 消息转换器
  - 格式指示符
  - 通道适配器
  - 消息网关
  - 存单
  - 内容扩充器
  - 关联标识符
---
# 信封包装器

## 概要

信封包装器把一个应用程序的消息放进一个消息基础设施所能理解的信封之中：路由消息头、标识符、时间戳、内容类型，并且常常还有编码、压缩或一个签名。基础设施只读取信封。在另一端，一个拆封器移除信封，并把原始数据交给接收者，而接收者永远不需要知道信封曾经存在过。

## 别名

信封（Envelope）、消息信封（Message envelope）。SOAP 信封和 CloudEvents 规范是广为人知的标准化信封。

## 意图

通过在进入时的一个包装步骤中加上消息基础设施的要求，并在离开时的一个拆封步骤中移除它们，让那些对这些要求一无所知的系统可以参与一次消息交换。

## 问题

一家区域性杂货连锁店有一个十五年前编写的仓库管理系统。每隔五分钟，它就会把一份库存水平报告写成一个小小的 JSON 文档。总部的一个新的补货服务需要这些报告，而公司的集成平台对其上的每一条消息都有规定：

- 每一条消息都必须携带一个唯一的消息 ID、一个类型、一个来源和一个时间戳，使它可以被路由、去重和审计。
- 从门店网络进入总部的消息必须被签名，使接收者可以把一份真实的报告与一份伪造的报告区分开来。
- 超过十分钟的消息必须被丢弃，因为陈旧的库存水平会导致错误的订单。

如果不聘请供应商，仓库系统就无法修改，而没有人愿意为此付费。而补货服务应当处理的是库存水平，而不是签名和消息头格式。如果每一方都自己处理基础设施的规定，遗留系统就需要它无法得到的修改，而新服务则会被传输方面的关注点弄得杂乱不堪。而且当平台修改它的签名算法时，每一个生产者和消费者也都要随之修改。

## 背景与制约因素

- **基础设施有着应用程序并不关心的要求。** 路由消息头、ID、过期时间、加密、签名。
- **有些参与者无法被修改。** 套装应用程序和遗留应用程序产出什么就是什么。
- **接收者想要干净的数据。** 业务代码不应当去解析传输元数据。
- **元数据和数据有着不同的所有者。** 平台团队拥有消息头和安全；业务团队拥有负载。
- **分层会有所帮助。** 几十年来，网络已经证明了[封装](https://en.wikipedia.org/wiki/Encapsulation_(networking))让每一层都可以添加和移除它自己的头部，而无需理解它之上或之下的各层。
- **每一次包装都是开销。** 额外的字节、用于签名或加密的 CPU，以及又一个转换步骤。

## 解决方案

在发送应用程序与通道之间放一个包装器，在通道与接收应用程序之间放一个拆封器。包装器把应用程序数据当作一个不透明的负载，在必要时对它进行编码，并把它放进一个带有所需消息头的信封之中。它还可以对负载进行加密或签名。消息系统仅凭消息头来路由和存储信封。拆封器验证并解码信封，然后把原始负载传递给接收者。

参与者有：

- **源应用程序**：以它自己的格式产生数据，对信封一无所知。
- **包装器**：构建信封，分配标识符和时间戳，进行编码、签名或加密。
- **信封**：消息头加上一个持有负载的消息体。消息头是基础设施所读取的东西。
- **消息基础设施**：只根据消息头行事的通道、路由器和代理。
- **拆封器**：校验信封（签名、过期时间、版本），解码负载，然后投递它。
- **目标应用程序**：收到原始数据。

邮政系统是一个天然的类比。你把一封信放进一个信封并在上面写上地址；邮政服务只读取信封，而收件人会把信封扔掉。信封也可以嵌套。一条被包裹在你的平台的信封中的消息，可能会被一座通往合作伙伴网络的桥再次包裹，并由远端相应的桥拆开。

信封包装器是一种特殊的[消息转换器](../消息转换器/)，但它不改变负载的含义或形状；它添加和移除一层。这把它与一个[内容扩充器](../内容扩充器/)区分开来，后者是向负载本身添加业务数据；也与一个[格式指示符](../格式指示符/)区分开来，后者是一个（常常位于一个信封之中的）说明负载采用何种格式的消息头。在实践中，包装常常发生在一个[通道适配器](../通道适配器/)或一个[消息网关](../消息网关/)之中。

## 结构

```mermaid
flowchart LR
    WMS[Warehouse system] -->|raw JSON| Wrap[Wrapper]
    Wrap -->|"envelope: id, type, source, time, signature + payload"| Channel[(Message channel)]
    Channel --> Router[Router reads headers]
    Router --> Unwrap[Unwrapper]
    Unwrap -->|raw JSON| Repl[Replenishment service]
```

仓库系统发出它惯常的 JSON。包装器添加平台的消息头和一个签名。中间的一切，包括路由器和审计，都只读取消息头。拆封器验证签名和消息的存在时长，剥去信封，而补货服务收到的恰恰就是仓库所写的那个 JSON。

## 示例

下面的信封遵循 CloudEvents 的形态（`specversion`、`id`、`source`、`type`、`time`、`datacontenttype`），并带有两个用于过期时间和一个 HMAC 签名的扩展属性。负载以 base64 编码的形式携带，使签名覆盖源头所产生的确切字节。

```typescript
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

interface Envelope {
  specversion: "1.0";
  id: string;
  source: string;
  type: string;
  time: string;
  datacontenttype: string;
  expiresat: string;
  correlationid?: string;
  signature: string;     // hex HMAC-SHA256 over headers and payload
  data_base64: string;
}

interface WrapOptions {
  source: string;
  type: string;
  contentType: string;
  ttlMs: number;
  correlationId?: string;
}

class EnvelopeRejectedError extends Error {
  constructor(public readonly reason: "bad-signature" | "expired" | "unsupported-version", public readonly envelopeId: string) {
    super(`envelope ${envelopeId} rejected: ${reason}`);
    this.name = "EnvelopeRejectedError";
  }
}

function signingInput(e: Omit<Envelope, "signature">): string {
  // Fixed field order, so wrapper and unwrapper sign the same string.
  return [e.specversion, e.id, e.source, e.type, e.time, e.datacontenttype, e.expiresat, e.correlationid ?? "", e.data_base64].join("\n");
}

export class EnvelopeWrapper {
  constructor(private readonly signingKey: Buffer, private readonly now: () => Date = () => new Date()) {}

  wrap(payload: Uint8Array, options: WrapOptions): Envelope {
    const time = this.now();
    const unsigned = {
      specversion: "1.0" as const,
      id: randomUUID(),
      source: options.source,
      type: options.type,
      time: time.toISOString(),
      datacontenttype: options.contentType,
      expiresat: new Date(time.getTime() + options.ttlMs).toISOString(),
      correlationid: options.correlationId,
      data_base64: Buffer.from(payload).toString("base64"),
    };
    return { ...unsigned, signature: this.sign(unsigned) };
  }

  unwrap(envelope: Envelope): { payload: Buffer; contentType: string; type: string } {
    if (envelope.specversion !== "1.0") throw new EnvelopeRejectedError("unsupported-version", envelope.id);

    const { signature, ...unsigned } = envelope;
    const expected = Buffer.from(this.sign(unsigned), "hex");
    const actual = Buffer.from(signature, "hex");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      throw new EnvelopeRejectedError("bad-signature", envelope.id);
    }
    if (Date.parse(envelope.expiresat) <= this.now().getTime()) {
      throw new EnvelopeRejectedError("expired", envelope.id);
    }
    return { payload: Buffer.from(envelope.data_base64, "base64"), contentType: envelope.datacontenttype, type: envelope.type };
  }

  private sign(unsigned: Omit<Envelope, "signature">): string {
    return createHmac("sha256", this.signingKey).update(signingInput(unsigned)).digest("hex");
  }
}
```

在门店一侧，一个小小的适配器拾取遗留系统的文件并包装它们。在总部一侧，消费者在任何业务代码运行之前进行拆封：

```typescript
interface Channel {
  publish(topic: string, envelope: Envelope): Promise<void>;
  consume(topic: string, handler: (envelope: Envelope) => Promise<void>): void;
}

interface StockReport { storeId: string; takenAt: string; levels: { sku: string; onHand: number }[] }

declare const channel: Channel;
declare const signingKey: Buffer;
declare function readNewReportFiles(): AsyncIterable<{ storeId: string; bytes: Uint8Array }>;
declare function planReplenishment(report: StockReport): Promise<void>;
declare function quarantine(envelope: Envelope, reason: string): Promise<void>;

const wrapper = new EnvelopeWrapper(signingKey);

// Store side: the warehouse system is unchanged; the adapter adds the envelope.
for await (const file of readNewReportFiles()) {
  const envelope = wrapper.wrap(file.bytes, {
    source: `urn:store:${file.storeId}:wms`,
    type: "com.example.inventory.stock-report.v1",
    contentType: "application/json",
    ttlMs: 10 * 60_000,
  });
  await channel.publish("inventory.stock-reports", envelope);
}

// Headquarters side: business code sees a StockReport, never an envelope.
channel.consume("inventory.stock-reports", async (envelope) => {
  try {
    const { payload } = wrapper.unwrap(envelope);
    await planReplenishment(JSON.parse(payload.toString("utf8")) as StockReport);
  } catch (error) {
    if (error instanceof EnvelopeRejectedError) return quarantine(envelope, error.reason);
    throw error;
  }
});
```

仓库系统没有改变，而 `planReplenishment` 完全不知道签名或过期时间的存在。当平台轮换密钥或者更换算法时，只有包装器需要改变。

## 何时使用

- 一个遗留的或套装的应用程序必须在一个基础设施上发送或接收消息，而这个基础设施要求它无法产生的消息头、编码或安全措施。
- 你希望路由器、审计和监控基于一组标准的消息头工作，而无论负载的格式如何。
- 消息跨越一条信任边界，需要在一个一致的地方施加和检查一个签名或加密。
- 负载是二进制的，或者采用一种传输无法直接承载的格式，需要进行编码。
- 你在使用不同信封约定的消息系统之间进行桥接。

## 何时不使用

- 你的消息产品已经以原生消息属性的形式提供了你所需要的消息头。使用它们，而不是在消息体内部构建第二个信封。
- 每一个生产者和消费者都是能够通过一个共享库自行设置消息头的现代代码。一个[消息网关](../消息网关/)可能是更干净的接缝。
- 你需要改变负载的结构或含义。那是一个[消息转换器](../消息转换器/)或[内容扩充器](../内容扩充器/)，而不是一个信封。
- 负载非常大。包装无济于事；把它存储在别处，并用一个[存单](../存单/)发送一个引用。
- 传输层的安全措施，例如所有参与方之间的双向 TLS，已经给了你那些你原本打算为每条消息添加的保证。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 未经修改的应用程序可以加入一个有着严格要求的交换 | 给每一条消息都增加了大小、CPU 以及一个转换步骤 |
| 基础设施基于一组标准的消息头工作 | 包装器和拆封器必须在格式和密钥上完全一致 |
| 安全和编码在一个地方一致地施加 | 嵌套的信封会让调试和追踪更加困难 |
| 接收者得到干净的、没有传输关注点的数据 | 如果不加思考地应用，会与代理的原生特性重复 |
| 信封格式可以在不碰触负载的情况下演进 | 在拆封时丢掉信封可能会丢失有用的元数据，例如关联 ID |

核心矛盾在于分离与重复之间。一个干净的信封让平台和业务可以独立地演进，而这种分离正是让包装对于遗留系统和跨边界流量来说值得一做的原因。但每一个消息产品都已经有了某种它自己的信封，而把一个信封包裹在另一个由你控制的信封之中，应当是一个有意为之的选择。在原生消息头足够的地方使用它们，只为它们无法表达的东西增加你自己的一层，例如能够挺过经由另一个代理的一跳的端到端签名。

## 实现要点

- **对一种规范形式进行签名。** JSON 的键顺序和空白都是不稳定的。对一个确定性的字符串进行签名，就像上面那样，或者对编码后的负载字节加上一份固定的消息头列表进行签名。
- **把有用的元数据传递下去。** 拆封器应当把关联 ID 和消息 ID 交给接收者的日志上下文，即使业务代码永远看不到信封。参见[关联标识符](../关联标识符/)。
- **为信封标注版本。** 一个 `specversion` 字段让你可以修改信封，而不会破坏旧的消费者。
- **在可能的地方使用一个标准。** CloudEvents 为 HTTP、AMQP、Kafka 等定义了属性和绑定，所以两侧的工具都已经理解这种信封。
- **在拆封时检查过期时间。** 包装是设置一个过期时间的天然位置，而拆封是强制执行它的天然位置（参见[消息过期](../消息过期/)）。
- **测试往返。** 对于每一种负载类型，先包装再拆封，然后比较字节。增加一个篡改测试，它翻转一个字节并期望得到 `bad-signature`。

## 已知应用

- SOAP 消息，其中一个 Envelope 元素包含一个可选的 Header 和一个 Body。
- CloudEvents，一份云原生计算基金会的规范，用于在各种传输之间以一种公共的信封描述事件数据。
- RFC 5322 之下的电子邮件，其中诸如 From、To 和 Message-ID 之类的头部字段包裹着邮件正文，而邮件服务器根据这些头部行事。
- TCP/IP 协议栈，其中每一层都用它自己的头部包裹来自上一层的数据。
- 诸如 NServiceBus 和 MassTransit 之类的消息框架，它们用自己的消息头包裹应用程序消息，用于类型、关联和对话追踪。

## 相关模式

- [消息](../消息/)：一个信封所形式化的消息头加消息体的基本结构。
- [消息转换器](../消息转换器/)：一般性的转换模式；一个信封包装器是一个添加和移除一层的转换器。
- [格式指示符](../格式指示符/)：告诉接收者如何读取负载的消息头，通常携带在信封之中。
- [通道适配器](../通道适配器/)：把一个应用程序连接到一个通道，是进行包装和拆封的一个常见位置。
- [消息网关](../消息网关/)：对应用程序代码隐藏消息传递，包括信封处理。
- [存单](../存单/)：用一个引用替换一个大负载；常常与一个信封结合使用。
- [内容扩充器](../内容扩充器/)：向负载本身添加业务数据，而不是包裹它。
- [关联标识符](../关联标识符/)：一个信封所携带的最重要的消息头之一。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。信封包装器的原始目录条目。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Envelope Wrapper”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/EnvelopeWrapper.html>
- CloudEvents，“CloudEvents Specification”，1.0 版。<https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md>
- W3C，“SOAP Version 1.2 Part 1: Messaging Framework”。<https://www.w3.org/TR/soap12-part1/>
- P. Resnick（编），“Internet Message Format”，RFC 5322，IETF，2008 年。<https://www.rfc-editor.org/rfc/rfc5322>
- RabbitMQ 文档，“AMQP 0-9-1 Model Explained”。<https://www.rabbitmq.com/tutorials/amqp-concepts>
- Wikipedia，“Encapsulation (networking)”。<https://en.wikipedia.org/wiki/Encapsulation_(networking)>
- Wikipedia，“SOAP”。<https://en.wikipedia.org/wiki/SOAP>
