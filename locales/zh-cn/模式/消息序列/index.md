---
title: 消息序列
slug: 消息序列
category: enterprise-integration
kind: pattern
summary: 把一个大的逻辑负载作为一系列带编号的消息发送出去，使接收者可以识别、排序并重新组装它们。
aliases:
  - 消息组
  - 分块消息
  - Message Group
  - Chunked Message
tags:
  - messaging
  - integration
  - large-payloads
  - ordering
related:
  - 拆分器
  - 聚合器
  - 重排序器
  - 存单
  - 关联标识符
  - 消息
  - 幂等接收者
  - 顺序车队
---
# 消息序列

## 概要

消息序列把一份逻辑数据作为好几条物理消息跨越一个消息系统来传递。每一条消息都携带一个由整个集合共享的序列标识符、它在集合中的位置，以及总数或者一个结束标记。接收者使用这三个字段来判断它何时拥有了每一个部分，把它们排好顺序，并重建原始的负载。

## 别名

消息组（Message Group，Java 消息服务（JMS）属性以及好几个代理所使用的术语）、分块消息（Chunked Message）、多部分消息（Multi-part Message）。

## 意图

移动那些对于单条消息来说太大、或者天然就是增量产生的数据，同时在每一个部分上保留足够的元数据，使接收者可以把这些部分当作一个单元来对待，并在有东西缺失时检测出来。

## 问题

假设一个仓库系统每晚向一个定价服务发布一份库存快照：400,000 行，以 JSON 表示大约 60 MB。你所使用的代理把消息的上限设在 1 MB 左右，而且即使在这个上限可以配置的地方，巨大的消息也会让代理变慢，在每一跳上消耗内存，并把一次网络小故障变成一次完整的重新发送。

显而易见的做法是把快照切成每块 200 行，并把每一块作为它自己的消息发送出去。现在定价服务收到一串碎片，却不知道它们属于哪一个晚上、它们是否按顺序到达，或者它是否已经拥有了全部碎片。如果它一收到碎片就重新定价，它就可能基于半份快照采取行动。如果因为昨天的运行被推迟，两个晚上的快照发生了重叠，两者的碎片就会混在一起。如果 2,000 个碎片中的第 1,412 个丢失了，或者落到了一个[死信通道](../死信通道/)上，没有任何东西会告诉接收者是继续等待还是放弃。

消息系统有意地把每一条消息都当作独立的，这对于扩展来说很好，而对于那些只有作为一个整体才有意义的数据来说则很糟糕。你需要一种约定，在独立的消息之上恢复那个“整体”。

## 背景与制约因素

- **大小限制是真实存在的。** 代理、队列和 HTTP 网关都会施加最大消息大小，而性能在远未达到硬性上限之前就会下降。
- **消息默认是独立的。** 代理可能会乱序地、向不同的消费者或者不止一次地投递它们。
- **部分数据可能是危险的。** 基于一份价格表或一份工资文件的 70% 采取行动，常常比完全不采取行动更糟糕。
- **接收者必须知道它何时完成了。** 如果没有一个计数或一个结束标记，“现在没有更多消息了”与“永远不会有更多消息了”是无法区分的。
- **重新传输应当是廉价的。** 丢失一个部分不应当需要重新发送整个负载。
- **状态是有代价的。** 接收者必须缓冲各个部分，直到集合完整，这意味着内存、存储，以及对那些永远不会完成的集合进行清理。

## 解决方案

给集合中的每一条消息都打上三项元数据，通常放在消息头中而不是消息体中：

- **序列标识符**：一个由一个逻辑负载的每一个部分共享的唯一值，例如一个 UUID，或者一个业务键加上一个运行时间戳。
- **位置**：这个部分在集合中的索引（从 0 开始或从 1 开始；选择一种并写进文档）。
- **大小或结束指示**：要么是每一条消息上的总部分数，要么是最后一条消息上一个说明“这是结尾”的标志。总数更容易使用，因为接收者可以在任何时刻检查完整性；结束标志则让发送者可以在事先不知道长度的情况下进行流式发送。

参与者有：

- **发送者**：把负载切成各个部分，加盖序列元数据，并在同一个通道上发送每一个部分。
- **通道**：投递各个部分，可能会乱序或者不止一次。
- **接收者（重组器）**：按序列标识符对各个部分分组，按位置存储它们，忽略重复，并在每一个位置都到齐之后释放重新组装好的负载。它还会强制执行一个截止期限，使不完整的集合不会永远存在下去。

接收者一方是一个特化的[聚合器](../聚合器/)，它的完成规则是“从 0 到 n-1 的所有位置都已到齐”。如果负载必须按顺序处理，但不必作为一个整体处理，接收者可以转而充当一个[重排序器](../重排序器/)，随着缺口的填补按顺序释放各个部分。

## 结构

```mermaid
sequenceDiagram
    participant S as Sender
    participant C as Channel
    participant R as Reassembler
    participant H as Handler
    S->>C: part 0 of 3 (seq=snap-42)
    S->>C: part 2 of 3 (seq=snap-42)
    S->>C: part 1 of 3 (seq=snap-42)
    C->>R: part 0
    C->>R: part 2
    Note over R: buffer, wait for gap at position 1
    C->>R: part 1
    Note over R: all 3 positions present
    R->>H: reassembled payload
```

发送者按顺序发出各个部分，但通道可能会重新排列它们。重组器以序列标识符作为它的缓冲区的键，把每一个部分放进它的位置，并且只在计数吻合之后才把完整的负载交给业务处理器。属于另一个序列标识符的部分会进入另一个缓冲区，所以重叠的运行不会相互污染。

## 示例

一个仓库分块发布它的库存快照；定价服务重新组装它。发送者加盖消息头，接收者处理重复、乱序到达以及不完整集合的过期。

```typescript
import { randomUUID } from "node:crypto";

interface SequenceHeaders {
  sequenceId: string;
  position: number; // 0-based
  size: number;     // total parts in this sequence
}

interface Envelope<T> {
  headers: SequenceHeaders & { messageId: string; sentAt: string };
  body: T;
}

interface StockRow { sku: string; warehouse: string; onHand: number }

interface Publisher {
  publish(channel: string, message: Envelope<StockRow[]>): Promise<void>;
}

export async function publishSnapshot(
  publisher: Publisher,
  rows: StockRow[],
  chunkSize = 200,
): Promise<string> {
  const sequenceId = `snapshot-${new Date().toISOString().slice(0, 10)}-${randomUUID()}`;
  const size = Math.max(1, Math.ceil(rows.length / chunkSize));
  for (let position = 0; position < size; position++) {
    const body = rows.slice(position * chunkSize, (position + 1) * chunkSize);
    await publisher.publish("inventory.snapshots", {
      headers: { sequenceId, position, size, messageId: randomUUID(), sentAt: new Date().toISOString() },
      body,
    });
  }
  return sequenceId;
}
```

重组器为每一个序列保留一个缓冲区。在生产环境中，你会把这个状态保存在一个数据库或一个键值存储中，使一次重启不会丢失接收了一半的序列；一个内存中的映射让示例保持简短。

```typescript
interface PartialSequence<T> {
  size: number;
  parts: Map<number, T>;
  firstSeenAt: number;
}

export class SequenceReassembler<T> {
  private readonly pending = new Map<string, PartialSequence<T>>();
  private readonly completed = new Set<string>(); // guards against late duplicates

  constructor(
    private readonly onComplete: (sequenceId: string, parts: T[]) => Promise<void>,
    private readonly onAbandoned: (sequenceId: string, received: number, size: number) => void,
    private readonly maxAgeMs = 15 * 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  async accept(message: Envelope<T>): Promise<void> {
    const { sequenceId, position, size } = message.headers;
    if (this.completed.has(sequenceId)) return; // redelivery after completion
    if (!Number.isInteger(position) || position < 0 || position >= size) {
      throw new Error(`Invalid position ${position} for sequence ${sequenceId} of size ${size}`);
    }

    let seq = this.pending.get(sequenceId);
    if (!seq) {
      seq = { size, parts: new Map(), firstSeenAt: this.now() };
      this.pending.set(sequenceId, seq);
    } else if (seq.size !== size) {
      throw new Error(`Inconsistent size for sequence ${sequenceId}: ${seq.size} vs ${size}`);
    }

    if (!seq.parts.has(position)) seq.parts.set(position, message.body); // duplicates are ignored

    if (seq.parts.size === seq.size) {
      const ordered = Array.from({ length: seq.size }, (_, i) => seq.parts.get(i)!);
      this.pending.delete(sequenceId);
      this.completed.add(sequenceId);
      await this.onComplete(sequenceId, ordered);
    }
  }

  sweepExpired(): void {
    const cutoff = this.now() - this.maxAgeMs;
    for (const [id, seq] of this.pending) {
      if (seq.firstSeenAt < cutoff) {
        this.pending.delete(id);
        this.onAbandoned(id, seq.parts.size, seq.size);
      }
    }
  }
}

// Usage in the pricing service
const reassembler = new SequenceReassembler<StockRow[]>(
  async (sequenceId, chunks) => {
    const rows = chunks.flat();
    await repriceFromSnapshot(rows); // runs only on a complete snapshot
    console.info(`Repriced from ${sequenceId}: ${rows.length} rows`);
  },
  (sequenceId, received, size) =>
    console.error(`Abandoned ${sequenceId}: ${received}/${size} parts after timeout`),
);

setInterval(() => reassembler.sweepExpired(), 60_000);
subscribe("inventory.snapshots", (message: Envelope<StockRow[]>) => reassembler.accept(message));

declare function repriceFromSnapshot(rows: StockRow[]): Promise<void>;
declare function subscribe<T>(channel: string, handler: (message: T) => Promise<void>): void;
```

有三个细节很重要。大小随每一个部分一起传递，所以无论哪一个部分先到达，接收者都可以判断完整性。重复的部分会按位置被丢弃，这让重新投递变得无害（与[幂等接收者](../幂等接收者/)是同一个思想）。而清扫器把“某个部分从未到达”变成一个显式的、被记录下来的事件，而不是一次悄无声息的内存泄漏。

## 何时使用

- 一个负载超出了代理的消息大小上限，或者大到足以损害吞吐量，而你无法或者不想把它存储在别处。
- 数据是增量产生的（一个很长的查询结果、一个按块读取的文件），而你想在它完成之前就开始发送。
- 接收者必须只基于一个完整的集合采取行动，例如一份完整的价格表、一批工资数据或者一份完整的对账文件。
- 你需要廉价的部分重新传输：丢失一个块的代价应当只是一个块。
- 多条消息构成一个逻辑组，必须由一个消费者按顺序处理，而你的代理支持组或会话语义。

## 何时不使用

- 负载可以存放在对象存储中，并作为一个引用来传递。一个[存单](../存单/)通常比分块和重新组装更简单。
- 各个部分本身就是有意义的。如果每一个订单行都可以独立地处理，就使用一个[拆分器](../拆分器/)，并让每一条消息独立存在，无需重新组装的步骤。
- 数据是一个没有自然结尾的连续流。把它当作一个事件流来对待，而不是一个你要等待它完成的序列。
- 消费者作为没有组亲和性的[竞争消费者](../竞争消费者/)进行横向扩展，而你又没有一个用于部分序列的共享存储。各个部分会散落到那些看不到彼此缓冲区的实例上。
- 接收者负担不起持有状态的代价，例如一个内存限制很紧的无状态函数。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无需外部存储就能在代理的大小限制之内工作 | 接收者必须为部分序列持有状态 |
| 丢失或失败的部分可以单独重新发送 | 需要一项超时策略以及对不完整集合的处理 |
| 接收者可以在采取行动之前验证完整性 | 顺序和完整性逻辑很容易在细微之处出错 |
| 发送者可以在知道完整大小之前进行流式发送（使用结束标记） | 仅有一个结束标记会让缺口检测比使用总数更困难 |
| 代理中的组语义可以把所有部分路由到一个消费者 | 组亲和性降低了竞争消费者的并行度 |

核心矛盾在于让消息保持小巧与让数据保持完整之间。你增加的每一个块都是又一条可能被延迟、重复或丢失的消息，而接收者要用状态和超时来为此付出代价。如果分块的唯一理由是大小，一个存单通常会胜出。当数据确实是分部分产生的、当消息系统之外的存储不是一个选项，或者当你需要代理把一个组保持在一起时，再去使用消息序列。

## 实现要点

- **偏爱总数而不是结束标志。** 只有一个结束标志时，接收者只有在最后一个部分到达之后才知道总数，而如果它提前到达了，接收者就必须继续等待。如果你在进行流式发送，无法事先知道计数，就随最后的位置一起发送结束标志，使接收者仍然可以检查缺口。
- **让序列标识符在每次运行中都是唯一的。** “inventory-snapshot”不是一个标识符；“inventory-snapshot-2026-12-11-<uuid>”才是。被重复使用的标识符会把不同的运行合并在一起。
- **持久化部分状态。** 如果接收者重启，一个内存中的缓冲区会丢失每一个部分序列。把各个部分存储在一个以序列和位置为键的数据库表中，或者使用能保持组完整的代理特性。
- **决定一个不完整的序列意味着什么。** 放弃并告警、请求发送者重新发送缺失的位置，或者处理你所拥有的部分并把它标记为不完整。把这个选择写下来。
- **在存在代理组支持的地方使用它。** 把所有具有相同组键的消息路由到一个消费者的代理，消除了跨实例缓冲的问题，代价是并行度。
- **校验一致性。** 拒绝一个其大小与已经收到的部分不一致的部分；这通常意味着两次运行共享了一个标识符。
- **用被打乱的、重复的和缺失的部分进行测试。** 一个对投递顺序进行排列的基于属性的测试可以捕获大多数重新组装方面的缺陷。

## 已知应用

- JMS 规范定义了可选的属性 `JMSXGroupID` 和 `JMSXGroupSeq`，用于标识一个消息组以及一条消息在其中的位置，而诸如 Apache ActiveMQ 之类的代理使用组 ID 把一个组的所有消息发送给同一个消费者。
- Azure Service Bus 会话把相关的消息归入一个会话 ID 之下，并把它们按顺序投递给单个接收者。
- Amazon SQS FIFO 队列使用一个消息组 ID，让一个组中的消息保持有序，并一次处理一条。
- Apache Camel 和 Spring Integration 在拆分一条消息时都会设置序列消息头（例如 Camel 的 `CamelSplitIndex` 和 `CamelSplitSize` 交换属性、Spring Integration 的 `sequenceNumber` 和 `sequenceSize` 消息头），使下游的一个聚合器可以重新组装这个集合。
- 网络协议在更低的层次上使用同样的思想：[IP 分片](https://en.wikipedia.org/wiki/IP_fragmentation)携带一个标识符、偏移量和“更多分片”标志，而 TCP 为每一个字节编号，使接收者可以重新排序并检测缺口。

## 相关模式

- [拆分器](../拆分器/)：把一条组合消息拆分成独立的消息；一个序列则把一个负载拆分成相互依赖的部分。
- [聚合器](../聚合器/)：组合相关消息的一般性模式；一个序列重组器是一个带有基于位置的完整性规则的聚合器。
- [重排序器](../重排序器/)：恢复一个流的顺序，而不一定要等待整个集合。
- [存单](../存单/)：大负载的常见替代方案，存储数据并发送一个引用。
- [关联标识符](../关联标识符/)：把一条回复与它的请求联系起来；序列标识符为各个部分起着类似的联系作用。
- [消息](../消息/)：一个序列把一个负载分散到其上的那个单元。
- [幂等接收者](../幂等接收者/)：让重新投递的部分变得无害。
- [顺序车队](../顺序车队/)：按顺序处理相关的消息，同时仍然可以跨越不相关的组进行扩展。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> 为这个模式命名的书。
- Gregor Hohpe，“Message Sequence”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageSequence.html>
- Gregor Hohpe，“Aggregator”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/Aggregator.html>
- Jakarta Messaging 3.1 规范，Eclipse 基金会。定义了 `JMSXGroupID` 和 `JMSXGroupSeq` 属性。<https://jakarta.ee/specifications/messaging/3.1/>
- Microsoft，“Message sessions”，Azure Service Bus 文档。<https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-sessions>
- Amazon Web Services，“Amazon SQS FIFO queues”，Amazon SQS 开发人员指南。<https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues.html>
- Microsoft，“Sequential Convoy pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/sequential-convoy>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年。第 11 章讲述了消息代理中的顺序和分区。
- Wikipedia，“Enterprise Integration Patterns”。<https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
