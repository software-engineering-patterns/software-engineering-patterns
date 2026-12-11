---
title: 拆分器
slug: 拆分器
category: enterprise-integration
kind: pattern
summary: 把一条包含好几个元素的消息拆分成一系列更小的消息，每个元素一条，使每一个都可以单独处理。
aliases:
  - 消息拆分器
  - 迭代拆分器
  - Message Splitter
  - Iterating Splitter
tags:
  - messaging
  - routing
  - integration
  - batch
related:
  - 聚合器
  - 消息序列
  - 组合消息处理器
  - 关联标识符
  - 接收者列表
  - 内容过滤器
  - 存单
  - 幂等接收者
---
# 拆分器

## 概要

拆分器接收一条组合消息，例如一个有二十个订单行的订单，或者一个有五万条支付记录的文件，并为每一个元素发布一条单独的消息。每一条新消息都携带足以被独立处理的上下文，外加元数据（一个关联标识符、一个位置，以及一个计数或“最后一个”标志），让后面的一个步骤可以把结果重新拼合起来。它是基于消息的集成中最常见的组合的前一半：拆分、处理、聚合。

## 别名

消息拆分器（Message Splitter）。Hohpe 和 Woolf 把遍历消息内部一个集合的常见变体称为迭代拆分器（Iterating Splitter），而把总是把一条消息切成同一组固定部分的拆分器称为静态拆分器（Static Splitter）。在流处理中，同样的操作就是“flat map”。

## 意图

让下游组件一次处理一个元素，按照它们自己的节奏，并且可能是并行地处理，即使这些元素是被捆绑在单条消息中一起到达的。

## 问题

一家网上商店以单条消息的形式接收订单。一个典型的订单有一个头部（客户、收货地址、支付引用）和一个订单行列表。然而，履约是按商品进行的：每一个商品可能从一个不同的仓库发货，需要它自己的库存预留，并且可能在订单的其余部分发出时处于缺货待补状态。

如果履约服务收到整个订单，它就必须自己遍历这些商品。现在一个服务拥有了每一个仓库的逻辑。一次失败的预留会让整条消息失败，于是代理重新投递它，而那些已经成功的商品会被预留两次，除非你增加簿记。一个来自批发客户、有 400 个商品的订单需要好几分钟来处理，而小订单则在它后面等待。而且你无法把商品处理扩展到好几个消费者上，因为代理所看到的工作单元是订单。

同样的形态到处都会出现：一家银行发送一个包含数千笔交易的结算文件；一个供应商发送一个包含所有商品的目录数据源；一个 API 接受一个包含一百个命令的批量请求。消息是传输的单元，却是错误的工作单元。

## 背景与制约因素

- **传输单元与工作单元不同。** 发送者为了效率而批量处理；接收者想要的是小的、独立的任务。
- **每一个元素都需要一些共享的上下文。** 一个没有客户和收货地址的订单行在下游毫无用处，但把整个订单复制到每一个部分中又会浪费空间。
- **结果常常需要重新汇集到一起。** 客户收到的是一封确认邮件，而不是二十封，所以各个部分之后必须可以被关联起来。
- **失败应当被隔离。** 一个五万条记录的文件中的一条坏记录不应当阻塞其他 49,999 条。
- **大的输入可能放不进内存。** 一个几 GB 的文件必须作为一个流来拆分，并且事先不知道最终的计数。
- **拆分不是原子的。** 如果拆分器在发布了二十个部分中的十二个之后崩溃，一次重试绝不能为前十二个创建第二份副本。

## 解决方案

在组合消息的生产者与其元素的消费者之间插入一个拆分器。对于每一条传入的消息，拆分器：

1. **提取元素**：构成工作单元的订单行、记录或子文档。
2. **为每一个元素构建一条消息**，复制进每一个元素所需要的共享上下文（例如，客户 ID 和收货地址），并把其余部分留在外面。
3. **加盖序列元数据**：一个指回原始消息的[关联标识符](../关联标识符/)、元素的位置，以及总数或一个“最后一个元素”标志。这与一个[消息序列](../消息序列/)所使用的元数据相同。
4. **给每一个部分一个确定性的身份**，例如 `orderId:lineNumber`，使得如果拆分被重试，下游的[幂等接收者](../幂等接收者/)可以识别出重复。
5. **发布各个部分**到一个输出通道，从那里它们可以被路由、由[竞争消费者](../竞争消费者/)并行处理，或者被发送到不同的目的地。

参与者有：

- **组合消息**：输入，包含一个集合或者好几个不同的部分。
- **拆分器**：了解输入的结构以及如何切分它。
- **部分消息**：自包含的，每一条都有它自己的消息体和序列元数据。
- **下游处理器**：一次处理一个部分。
- **聚合器**（常常有）：使用关联和序列元数据重新组装结果。

一个拆分器不同于一个[内容过滤器](../内容过滤器/)，后者移除字段并保留一条消息；也不同于一个[接收者列表](../接收者列表/)，后者把整条消息复制到好几个地方。一个拆分器从一条消息产生好几条不同的消息。

## 结构

```mermaid
flowchart LR
    O[Order service] --> IN[(orders)]
    IN --> S[[Splitter]]
    S -->|line 1 of 3| OUT[(order-lines)]
    S -->|line 2 of 3| OUT
    S -->|line 3 of 3| OUT
    OUT --> W1[Fulfillment worker]
    OUT --> W2[Fulfillment worker]
    W1 --> R[(line-results)]
    W2 --> R
    R --> A[[Aggregator]]
    A --> C[Order confirmation]
```

一个有三行的订单到达 `orders` 通道。拆分器发布三条订单行消息，每一条都打上了订单 ID、它的位置以及总数三。好几个履约工作者竞争这些消息，所以各行是并行地进行预留的。结果流向一个[聚合器](../聚合器/)，它一直等到看到这个订单的三个结果，然后产生一份确认。聚合器是可选的；如果没有任何东西需要一个组合起来的答案，拆分出的部分就直接继续流动下去。

## 示例

这个示例展示了两个拆分器。第一个是用于订单的迭代拆分器，其中整条消息都在内存中，计数是已知的。第二个是用于一个结算文件的流式拆分器，其中计数直到结尾才知道，所以每一个部分转而携带一个“最后一个”标志。

```typescript
export interface Envelope<T> {
  messageId: string;
  correlationId: string;
  sequence?: { position: number; size?: number; last: boolean };
  body: T;
}

interface Address { line1: string; city: string; postalCode: string; country: string }
interface OrderLine { lineNumber: number; sku: string; quantity: number; unitPriceCents: number }
interface Order {
  orderId: string;
  customerId: string;
  shipTo: Address;
  paymentReference: string;
  lines: OrderLine[];
}

// What fulfillment needs per line: the line plus a little shared context.
export interface LineFulfillmentTask {
  orderId: string;
  customerId: string;
  shipTo: Address;
  line: OrderLine;
}

export function splitOrder(message: Envelope<Order>): Envelope<LineFulfillmentTask>[] {
  const { orderId, customerId, shipTo, lines } = message.body;
  if (lines.length === 0) return [];

  return lines.map((line, index) => ({
    messageId: `${orderId}:line:${line.lineNumber}`, // deterministic, so a retried split is deduplicated downstream
    correlationId: orderId,
    sequence: { position: index + 1, size: lines.length, last: index === lines.length - 1 },
    body: { orderId, customerId, shipTo, line },
  }));
}
```

流式拆分器使用一个异步生成器。它会扣住一条记录，以便判断当前这一条是否是最后一条，这就是在事先不知道总数的情况下设置一个“最后一个”标志的方法。

```typescript
export interface SettlementRecord {
  transactionId: string;
  merchantId: string;
  amountCents: number;
  currency: string;
}

function parseSettlementLine(line: string): SettlementRecord {
  const [transactionId, merchantId, amount, currency] = line.split(",");
  if (!transactionId || !merchantId || !amount || !currency) {
    throw new Error(`malformed settlement line: ${line}`);
  }
  return { transactionId, merchantId, amountCents: Number.parseInt(amount, 10), currency };
}

export async function* splitSettlementFile(
  batchId: string,
  lines: AsyncIterable<string>,
): AsyncGenerator<Envelope<SettlementRecord>> {
  let pending: SettlementRecord | undefined;
  let position = 0;

  for await (const raw of lines) {
    if (raw.trim() === "" || raw.startsWith("#")) continue;
    const record = parseSettlementLine(raw);
    if (pending) yield toPart(batchId, pending, ++position, false);
    pending = record;
  }
  if (pending) yield toPart(batchId, pending, ++position, true);
}

function toPart(batchId: string, record: SettlementRecord, position: number, last: boolean): Envelope<SettlementRecord> {
  return {
    messageId: `${batchId}:${record.transactionId}`,
    correlationId: batchId,
    sequence: { position, last },
    body: record,
  };
}
```

用法：订单拆分器在一个消息处理器内部运行，而文件拆分器从对象存储流式地读取并发送到代理，从不持有整个文件。

```typescript
declare function publish(channel: string, message: Envelope<unknown>): Promise<void>;
declare function readLines(objectKey: string): AsyncIterable<string>;

export async function onOrderPlaced(message: Envelope<Order>): Promise<void> {
  const parts = splitOrder(message);
  // Publish sequentially to keep ordering simple; a retry republishes the same deterministic IDs.
  for (const part of parts) await publish("order-lines", part);
}

export async function onSettlementFileArrived(objectKey: string, batchId: string): Promise<number> {
  let count = 0;
  for await (const part of splitSettlementFile(batchId, readLines(objectKey))) {
    await publish("settlement-records", part);
    count++;
  }
  return count;
}
```

注意被复制到每一个订单行任务中的东西：订单 ID、客户 ID 和收货地址，因为履约需要它们。支付引用被留在了外面，因为履约不需要它，而你复制的每一个字段都是一个可能会过时或泄漏的字段。

## 何时使用

- 一条消息捆绑了好几个元素，而下游步骤必须一次处理一个。
- 各个元素需要不同的处理或不同的目的地，例如从不同仓库发货的商品。
- 你想在好几个消费者之间并行地处理元素，或者隔离失败，使一个坏元素不会让整批失败。
- 一个大文件或一个批次到达，应当以流的形式增量地送入一个消息驱动的系统。
- 你计划之后用一个[聚合器](../聚合器/)重新组装结果，这可能是一个[组合消息处理器](../组合消息处理器/)的一部分。

## 何时不使用

- 各个元素只有放在一起才有意义，例如一笔账目的借方和贷方。拆分它们会招致对某样必须是原子性的东西进行部分处理。
- 下游系统已经可以高效地接受批次，例如一次批量数据库插入或一个批量 API。拆分之后再重新批量化只会增加开销。
- 消息之所以很大，仅仅是因为一个附件。转而使用一个[存单](../存单/)把负载移出消息。
- 你想要丢弃无关的字段，而不是创建好几条消息。那是一个[内容过滤器](../内容过滤器/)。
- 你想把同一条完整的消息发送到好几个地方。那是一个[接收者列表](../接收者列表/)或一个[发布-订阅通道](../发布-订阅通道/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 小的、独立的、可以单独重试的工作单元 | 更多的消息、更多的代理负载以及更多的按消息开销 |
| 使竞争消费者的并行处理成为可能 | 除非你增加一个[重排序器](../重排序器/)，否则各个部分之间的顺序会丢失 |
| 失败被隔离在导致它的那个元素上 | 重新组装需要关联元数据以及一个带状态的聚合器 |
| 流式拆分可以处理比内存更大的输入 | 崩溃之后的部分拆分必须借助确定性的 ID 才能变得安全 |
| 每一个部分只携带它所需要的上下文 | 被复制的上下文可能会与源头发生偏离，必须谨慎选择 |

核心矛盾在于独立性与连贯性之间。拆分为你换来了并行性和失败隔离，但它打破了原始消息天然的事务边界：一旦二十个订单行分别处于传输之中，“订单”就只作为一个关联 ID 存在了。如果业务需要一个全有或全无的结果，你就需要一个聚合器来检测不完整的集合，并且可能还需要一个 [Saga 模式](../saga-模式/) 或补偿步骤来撤销部分完成的工作。当各个元素在业务层面上确实是独立的时候再进行拆分，而不仅仅是因为它们在数据中物理上是分开的。

## 实现要点

- **始终加盖序列元数据，即使今天没有任何东西进行重新组装。** 以后再增加它意味着要修改每一个消费者。一个关联 ID、位置以及大小或最后一个标志只需要几个字节。
- **让子 ID 具有确定性。** 从父 ID 和一个稳定的元素键派生出它们，而不是来自一个随机的 UUID。这会把一次被重试的拆分变成无害的重复，而不是重复的工作。
- **显式地处理空的情况。** 一个零行的订单会产生零个部分，所以一个等待“大小”个部分的聚合器永远不会触发。要么发送单条“空”标记消息，要么对那条消息跳过聚合。
- **对坏元素做出决定。** 在一次流式拆分中，一条格式错误的记录要么中止整个拆分，要么被路由到一个[无效消息通道](../无效消息通道/)，而其余的继续进行。示例中会抛出异常；生产环境中的数据源通常会进行转移。
- **留意事务边界。** 如果消费输入和发布各个部分不在一个事务中，就使用一个[事务发件箱](../事务发件箱/)，或者依靠幂等的消费者来容忍重放。
- **变体：分层拆分。** 嵌套的结构（订单，然后是发货组，然后是订单行）可以分阶段进行拆分。保留一条关联链，使每一层都可以依次被重新组装。
- **测试。** 拆分通常是一个从一条消息到一个列表的纯函数。就按纯函数来测试它：计数、位置、最后一个标志、被复制的上下文，以及空的和只有单个元素的情况。

## 已知应用

- Apache Camel 的 `split` 处理器支持流式处理、并行处理以及一个可选的聚合策略，并在每一个部分上设置诸如 `CamelSplitIndex`、`CamelSplitSize` 和 `CamelSplitComplete` 之类的消息头。
- Spring Integration 的拆分器默认会应用序列细节（关联 ID、序列号和序列大小消息头），它的聚合器和重排序器都能理解这些细节。
- AWS Step Functions 的 Map 状态为一个输入数组的每一个元素运行一组步骤，而它的分布式模式可以遍历存储在 Amazon S3 中的大型数据集。
- 诸如 Kafka Streams 和 Apache Flink 之类的流处理器以一个 `flatMap` 操作的形式暴露了同样的思想，它把一条记录变成零条或更多条记录。

## 相关模式

- [聚合器](../聚合器/)：它的逆操作；把相关的消息收集回一条。
- [消息序列](../消息序列/)：为了传输而拆分单个大负载，并在接收者处重新组装它，而一个拆分器创建的是独立的工作单元。
- [组合消息处理器](../组合消息处理器/)：把拆分器、路由器和聚合器组合起来处理一条组合消息。
- [关联标识符](../关联标识符/)：把各个部分与它们的父消息联系回去的元数据。
- [接收者列表](../接收者列表/)：把一整条消息复制到好几个目的地，而不是把它切成各个部分。
- [内容过滤器](../内容过滤器/)：把一条消息精简为更少的字段，而不是产生好几条消息。
- [存单](../存单/)：通过存储负载而不是拆分它来处理大消息。
- [幂等接收者](../幂等接收者/)：让一次被重试的拆分所产生的重复部分变得无害。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。“Splitter”模式，包括迭代拆分器和静态拆分器。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Splitter”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/Sequencer.html>
- Gregor Hohpe 和 Bobby Woolf，“Message Sequence”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageSequence.html>
- Apache Camel 文档，“Split”。<https://camel.apache.org/components/latest/eips/split-eip.html>
- Spring Integration 参考文档，“Splitter”。<https://docs.spring.io/spring-integration/reference/splitter.html>
- AWS 文档，“Map workflow state”，AWS Step Functions 开发人员指南。<https://docs.aws.amazon.com/step-functions/latest/dg/state-map.html>
- Claus Ibsen 和 Jonathan Anstey，*Camel in Action*，第 2 版，Manning，2018 年。<https://www.manning.com/books/camel-in-action-second-edition>
- Wikipedia，“Batch processing”。<https://en.wikipedia.org/wiki/Batch_processing>
