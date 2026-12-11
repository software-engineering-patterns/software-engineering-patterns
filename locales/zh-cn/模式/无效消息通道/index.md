---
title: 无效消息通道
slug: 无效消息通道
category: enterprise-integration
kind: pattern
summary: 当一个接收者收到一条它无法理解的消息时，它把这条消息移到一个专门用于坏消息的通道，而不是丢弃它或者被它噎住。
aliases:
  - 无效消息队列
  - 格式错误消息的停车场
  - Invalid message queue
  - Parking lot for malformed messages
tags:
  - messaging
  - error-handling
  - validation
  - integration
related:
  - 死信通道
  - 消息通道
  - 数据类型通道
  - 消息过滤器
  - 格式指示符
  - 幂等接收者
  - 消息存储
  - 输入验证
---
# 无效消息通道

## 概要

无效消息通道是接收者用来把它们无法解释的消息放到一边的通道：格式错误的负载、未知的消息类型，或者违反了通道所承诺的契约的内容。接收者不是把这条消息扔掉，或者一遍又一遍地在它上面崩溃，而是把它连同一份说明转发到一个人和工具都可以检查它的地方。通道本身则继续处理有效的流量。

## 别名

无效消息队列。团队常常称之为一个“停车场”或“隔离”队列。许多代理通过提供一个兼顾两种用途的单一死信队列，模糊了它与[死信通道](../死信通道/)之间的界线；下面的区分仍然值得你记在脑中，并体现在你的元数据中。

## 意图

给一个接收者一种安全的、显式的、可观察的方式来拒绝那些它无法处理其内容的消息，使坏数据既不会悄无声息地消失，也不会阻塞它后面的好数据流。

## 问题

设想一个库存服务，它从一个名为 `inventory.adjustments` 的通道消费库存调整。仓库、退货系统和一个夜间对账作业都会向它发布。每一条消息都应当是带有一个 SKU、一个仓库代码、一个整数数量增量以及一个原因的 [JSON](https://en.wikipedia.org/wiki/JSON)。

一天早上，一个新接入的仓库开始以带小数的字符串（`"3.0"`）发送数量，而退货系统中的一个缺陷发送了根本没有 SKU 的消息。库存服务应当如何处理它们？

- **抛出一个异常，让代理重新投递。** 消息回来了，再次失败，然后又回来了。它永远不会成功，因为它没有任何地方会改变。在一个有序队列上，它会阻塞它后面的每一个有效的调整。
- **记录日志并确认。** 队列继续前进，但消息消失了。一行写着“无效负载”的日志是负载本身的一个拙劣的替代品，而在一次库存盘点出错之前，没有人会注意到。
- **猜测。** 把 `"3.0"` 强制转换为 `3`，给缺失的 SKU 设一个默认值。现在坏数据悄无声息地扩散到了记录系统中。

这些都是不可接受的。接收者需要第四个选项：“这条消息是错误的，原因在这里；把它放在一个我和发送者的负责人都能看到的地方。”

## 背景与制约因素

- **接收者无法信任发送者。** 一个有好几个发布者的通道，终将承载某些与契约不符的东西，原因可能是缺陷、版本偏离或错误配置。
- **重试修复不了坏的内容。** 重新投递对于诸如数据库超时之类的暂时性故障有帮助。一条解析失败的消息将永远解析失败。
- **证据很重要。** 为了修复发送者，你需要它发送的确切字节、它来自哪个通道，以及它被拒绝的原因。
- **有效的流必须保持流动。** 一条格式错误的消息不应当让数千条好消息停滞不前。
- **拒绝是一个有后果的决定。** 丢弃一条实际上有效的消息（因为接收者有一个缺陷或一个过时的模式）会丢失数据。把它放到一边则保留了以后重放它的选项。
- **并不是每一次失败都意味着消息是无效的。** 一个接收者必须把“我无法理解这个”与“我现在无法处理这个”区分开来。

## 解决方案

为无效消息定义一个专门的通道，并让每一个校验输入的接收者都把被拒绝的消息路由到那里。当一条消息在解析、模式校验（参见[数据校验](https://en.wikipedia.org/wiki/Data_validation)）或者一项无论重试多少次都无法修复的语义检查中失败时，接收者把它连同诊断用的消息头一起发布到无效消息通道，然后确认原始消息，使它离开源通道。

参与者有：

- **源通道**：接收者所消费的正常通道，例如 `inventory.adjustments`。
- **接收者**：在处理每一条消息之前对它进行解析和校验的消费者。
- **校验器**：决定一条消息是否有效的代码。它应当返回一个原因，而不仅仅是一个布尔值。
- **无效消息通道**：一个诸如 `inventory.adjustments.invalid` 之类的、保存被拒绝消息的通道。它可以是每个源通道一个，也可以在整个系统中共享。
- **诊断元数据**：原始通道、拒绝原因、校验错误、接收者名称和版本、时间戳，以及原始的消息标识符和消息体，逐字节地保留下来。
- **检查者**：任何读取无效通道的东西：一个告警、一个仪表盘、一个客服工具，或者一个在修复之后进行重放的作业。

Hohpe 和 Woolf 清晰地划出了关键的界线。[死信通道](../死信通道/)用于*消息系统*无法投递的消息：没有路由、已过期、投递尝试次数过多。无效消息通道则用于那些投递得很好、但*接收应用程序*判定为无意义的消息。前者是一个基础设施问题；后者是一个契约问题。

## 结构

```mermaid
flowchart LR
    S1[Warehouse publisher] --> C[(inventory.adjustments)]
    S2[Returns publisher] --> C
    C --> R[Inventory receiver]
    R --> V{Valid?}
    V -- yes --> H[Apply adjustment]
    V -- no --> I[(inventory.adjustments.invalid)]
    I --> O[Alerts and inspection tool]
    O -. after fix .-> C
```

好几个发布者写入源通道。接收者校验每一条消息。有效的消息去往业务处理器。无效的消息连同诊断用的消息头被复制到无效通道，而原始消息被确认。一位运维人员或一个工具监视着无效通道，向发送者的负责人提出这个问题，并在原因被修复之后，可能会把修正过的消息重新发布到源通道。

## 示例

下面的接收者消费库存调整。它使用一个返回问题列表的小型校验器，把无效的内容与暂时性的失败区分开来，并在转发被拒绝的消息时附带足以调试它们的上下文。

```typescript
interface IncomingMessage {
  id: string;
  channel: string;
  body: Uint8Array;
  headers: Record<string, string>;
}

interface Publisher {
  publish(channel: string, body: Uint8Array, headers: Record<string, string>): Promise<void>;
}

interface StockAdjustment {
  sku: string;
  warehouse: string;
  delta: number;
  reason: "receipt" | "sale" | "return" | "count-correction";
}

type Validation<T> = { ok: true; value: T } | { ok: false; errors: string[] };

const REASONS = new Set(["receipt", "sale", "return", "count-correction"]);

function parseAdjustment(body: Uint8Array): Validation<StockAdjustment> {
  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
  } catch {
    return { ok: false, errors: ["body is not valid UTF-8 JSON"] };
  }
  if (typeof data !== "object" || data === null) {
    return { ok: false, errors: ["body is not a JSON object"] };
  }
  const d = data as Record<string, unknown>;
  const errors: string[] = [];
  if (typeof d.sku !== "string" || !/^[A-Z0-9-]{4,32}$/.test(d.sku)) errors.push("sku missing or malformed");
  if (typeof d.warehouse !== "string" || d.warehouse.length !== 4) errors.push("warehouse must be a 4-character code");
  if (typeof d.delta !== "number" || !Number.isInteger(d.delta) || d.delta === 0) errors.push("delta must be a non-zero integer");
  if (typeof d.reason !== "string" || !REASONS.has(d.reason)) errors.push("reason is not a known value");
  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, value: d as unknown as StockAdjustment };
}

// Thrown by handlers for faults that may succeed later (database down, lock timeout).
export class TransientError extends Error {}

export class InvalidMessageRouter {
  constructor(
    private readonly publisher: Publisher,
    private readonly receiverName: string,
    private readonly receiverVersion: string,
  ) {}

  async reject(message: IncomingMessage, errors: string[]): Promise<void> {
    await this.publisher.publish(`${message.channel}.invalid`, message.body, {
      ...message.headers,
      "x-original-message-id": message.id,
      "x-original-channel": message.channel,
      "x-rejected-by": `${this.receiverName}@${this.receiverVersion}`,
      "x-rejected-at": new Date().toISOString(),
      "x-rejection-reason": "validation-failed",
      "x-validation-errors": JSON.stringify(errors),
    });
  }
}

export async function handleAdjustmentMessage(
  message: IncomingMessage,
  invalid: InvalidMessageRouter,
  apply: (adjustment: StockAdjustment) => Promise<void>,
): Promise<"processed" | "rejected"> {
  const parsed = parseAdjustment(message.body);
  if (!parsed.ok) {
    await invalid.reject(message, parsed.errors); // must succeed before we acknowledge
    return "rejected";
  }
  // TransientError propagates: the broker redelivers and we try again later.
  await apply(parsed.value);
  return "processed";
}
```

而这里是一个消费者循环如何把它接入进来。只有在业务处理器成功、或者被拒绝的消息已被安全地发布之后，才会进行确认，所以在两步之间发生的一次崩溃会导致一次重新投递，而永远不会导致一条丢失的消息。

```typescript
interface Consumer {
  onMessage(handler: (message: IncomingMessage) => Promise<void>): void;
  ack(message: IncomingMessage): Promise<void>;
  nack(message: IncomingMessage, options: { requeue: boolean }): Promise<void>;
}

declare const consumer: Consumer;
declare const publisher: Publisher;
declare function applyToStockLedger(adjustment: StockAdjustment): Promise<void>;
declare const metrics: { increment(name: string, tags?: Record<string, string>): void };

const invalidRouter = new InvalidMessageRouter(publisher, "inventory-service", "4.12.0");

consumer.onMessage(async (message) => {
  try {
    const outcome = await handleAdjustmentMessage(message, invalidRouter, applyToStockLedger);
    if (outcome === "rejected") {
      metrics.increment("inventory.adjustments.rejected", { channel: message.channel });
    }
    await consumer.ack(message);
  } catch (error) {
    // Transient or unexpected: let the broker redeliver; its own limits move
    // repeat offenders to the dead letter channel.
    await consumer.nack(message, { requeue: true });
    throw error;
  }
});
```

注意，接收者从不把 `"3.0"` 强制转换为 `3`。一个悄悄修复输入的接收者会隐藏发送者的缺陷，并招致更多的缺陷。在这里保持严格，并让这种严格清晰可见，从长远来看对所有人都更友善。

## 何时使用

- 一个通道有好几个发布者，或者有由其他团队拥有的发布者，所以你无法保证每一条消息都与契约相符。
- 消息来自你的组织之外（合作伙伴、设备、桥接到一个队列上的 Webhook），在那里格式错误的输入是家常便饭。
- 你需要一份被拒绝数据的审计轨迹，例如在金融、医疗或库存领域，在那里一条被丢弃的消息会变成一个对账问题。
- 你对照一个模式或[格式指示器](../格式指示符/)进行校验，并希望版本不匹配变得可见，而不是致命的。
- 有序的或分区的消费意味着一条卡住的消息会阻塞它后面的一切。

## 何时不使用

- 对于诸如数据库停机或一个受速率限制的下游 API 之类的暂时性失败。重试它们；把它们移到一个无效通道，会把一次短暂的波动变成手工劳动。
- 对于那些有效、但对这个接收者来说只是不感兴趣的消息。那是一个[消息过滤器](../消息过滤器/)或一个[选择性消费者](../选择性消费者/)，而丢弃它们是正确的。
- 当发送者和接收者是同一个小团队，一起部署并共享一个有类型的模式，而一次契约违背应当让构建失败，而不是在运行时落进一个队列时。
- 当永远不会有人查看这个通道时。一个无人看管的无效队列只是一种更慢的丢弃数据的方式；先解决归属问题。
- 对于大批量的遥测数据，在那里丢失一个格式错误的样本是无害的，而一个计数器就足够了。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 坏消息连同上下文被保留下来，而不是丢失 | 必须有人拥有、监控并清空这个通道 |
| 有效的流量越过坏消息继续流动 | 从流中取出的消息会破坏该键的顺序保证 |
| 把契约错误与基础设施错误区分开来 | 校验器中的一个缺陷可能会批量地拒绝好消息 |
| 给发送方团队具体的、可重放的证据 | 无效通道可能持有敏感数据，需要与源通道同等的保护 |
| 通过指标让模式偏离变得可观察 | 重放修复后的消息需要工具，并且需要小心以避免重复 |

核心矛盾在于严格性与连续性之间。一个严格的接收者保护数据质量，却会拒绝更多的消息，而每一次拒绝都是人的工作。一个宽松的接收者让更多的消息保持流动，却会让坏数据进来。无效消息通道让严格变得负担得起：因为拒绝是可见并且可逆的，你可以负担得起保持严格，然后如果无效通道表明一个发送者的变化实际上是合理的，再有意识地放宽一条规则。这是对围绕[鲁棒性原则](../稳健性原则/)的那些争论的实用回答：只在你已经决定宽松的地方才宽松，并为你拒绝的一切保留证据。

## 实现要点

- **精确地对错误进行分类。** 只有内容错误才去往无效通道。把基础设施错误包装在一个不同的类型中（例如上面的 `TransientError`），使一次重构不会意外地把一次数据库超时送到无效队列。
- **保留原始字节。** 转发原始的消息体，而不是一个重新序列化的对象。重新序列化可能会隐藏你正在试图诊断的那个缺陷，例如一个错误的编码。
- **一致地命名通道。** 一种后缀约定（`<channel>.invalid`）让工具可以找到每一个无效通道，并把它映射回它的源通道。
- **先发布，再确认。** 如果向无效通道的发布失败了，就不要确认原始消息。把这次拒绝当作一次暂时性的失败来对待。
- **对速率而不是存在性发出告警。** 来自一个外部合作伙伴的涓涓细流般的拒绝可能是正常的。一次部署之后的突然激增才是一次事故。
- **为校验器标注版本。** 在元数据中包含接收者的版本，使在发现一个校验器缺陷时，你可以识别并重放它错误地拒绝的每一条消息。
- **规划重放。** 在发送者修复了它的缺陷之后，你可能想要从无效通道重新发布消息。让接收者成为一个[幂等接收者](../幂等接收者/)，使重放是安全的，如果你需要长期保留，就考虑一个[消息存储](../消息存储/)。
- **保护数据。** 无效通道常常包含最不寻常、最敏感的负载。应用与源通道相同的访问控制、加密和保留规则。
- **测试拒绝路径。** 用具有代表性的坏输入对校验器进行单元测试，并运行一个集成测试，确认一条坏消息最终会以完整无损的消息头落到无效通道上。

## 已知应用

- Azure Service Bus 允许一个接收者以一个自定义的原因和描述显式地把一条消息送入死信，而这就是应用程序在该平台上实现一个无效消息通道的方式。
- Spring for Apache Kafka 把一个 `ErrorHandlingDeserializer` 与一个 `DeadLetterPublishingRecoverer` 配对，使无法被反序列化的记录会连同异常消息头一起被发布到一个单独的主题，而不是阻塞分区。
- Kafka Connect 可以把在转换或变换中失败的记录路由到一个配置好的错误主题（`errors.deadletterqueue.topic.name`），并带有描述失败的消息头。
- Apache Camel 的死信通道错误处理器常常被配置为一个用于路由内部引发的校验失败的无效消息通道。

## 相关模式

- [死信通道](../死信通道/)：基础设施方面的对应物，用于那些无法被投递的消息，而不是无法被理解的消息。
- [消息通道](../消息通道/)：无效通道只不过是另一个有着专门用途的通道。
- [数据类型通道](../数据类型通道/)：每个通道一种类型，让“无效”变得容易定义和检测。
- [格式指示器](../格式指示符/)：让一个接收者可以把一个合理的较新格式与一个损坏的格式区分开来。
- [消息过滤器](../消息过滤器/)：丢弃有效但不需要的消息；无效通道则保留无效的消息。
- [幂等接收者](../幂等接收者/)：让在修复之后重放被拒绝的消息变得安全。
- [消息存储](../消息存储/)：对被拒绝消息的长期保留和搜索。
- [输入校验](../输入验证/)：接收者在信任一条消息之前所应用的一般性纪律。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。这个模式的出处，以及它与死信通道的区别。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Invalid Message Channel”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/InvalidMessageChannel.html>
- Microsoft，“Overview of Service Bus dead-letter queues”，Azure Service Bus 文档。<https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-dead-letter-queues>
- Spring for Apache Kafka 参考文档，“Handling Exceptions”。<https://docs.spring.io/spring-kafka/reference/kafka/annotation-error-handling.html>
- Robin Moffatt，“Kafka Connect Deep Dive: Error Handling and Dead Letter Queues”，Confluent 博客。<https://www.confluent.io/blog/kafka-connect-deep-dive-error-handling-dead-letter-queues/>
- Apache Kafka 文档，“Kafka Connect”。<https://kafka.apache.org/documentation/#connect>
- JSON Schema，许多团队用来校验消息负载的规范。<https://json-schema.org/>
- Wikipedia，“Data validation”。<https://en.wikipedia.org/wiki/Data_validation>
