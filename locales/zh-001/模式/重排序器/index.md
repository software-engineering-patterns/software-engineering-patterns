---
title: 重排序器
slug: 重排序器
category: enterprise-integration
kind: pattern
summary: 缓冲乱序到达的消息，并按照它们正确的顺序释放它们。
aliases:
  - 重排缓冲区
  - Reorder Buffer
tags:
  - messaging
  - ordering
  - integration
  - stateful
related:
  - 消息序列
  - 聚合器
  - 关联标识符
  - 顺序车队
  - 竞争消费者
  - 拆分器
  - 背压
  - 幂等接收者
---
# 重排序器

## 概要

重排序器位于一个消息可能会乱序到达的通道上，把提前到达的消息保存在一个缓冲区中，并严格按顺序把消息传递下去。它依赖于每一条消息都携带一个序列号，使它可以分辨下一条应当是哪一条消息，以及是否有东西缺失了。它对消息本身不做任何改变；它只改变它们被投递的时机。

## 别名

重排缓冲区（Reorder Buffer）。Apache Camel 把两种主要的变体称为批量重排序和流式重排序。同样的机制也存在于 [TCP](https://en.wikipedia.org/wiki/Transmission_Control_Protocol) 内部，它在把字节交给应用程序之前会重新排列报文段。

## 意图

在并行处理、多条投递路径或重试打乱了一个相关消息流之后，恢复它的已知顺序，使对顺序敏感的消费者能按照生产者所预期的顺序看到它们。

## 问题

一个支付提供商通过 Webhook 向你发送账户事件：`funds.deposited`、`funds.reserved`、`funds.captured`、`funds.released`。每一个事件都携带着账户 ID 以及一个以账户为范围的序列号。你的余额投影必须按顺序应用它们，因为在“已预留”之前应用“已扣款”会让可用余额短暂地变为负数，并触发一个反欺诈告警。

但 Webhook 是由一组发送者通过各自独立的 HTTP 连接投递的，在失败时会重试，并在你这一方由负载均衡器后面的好几个实例来处理。事件 42 可能在事件 41 之前到达。事件 40 可能被重试，并在 43 之后再次到达。网络中没有任何东西保证顺序，而你为了吞吐量是有意增加了并行性的。

同样的问题也出现在一个[拆分器](../拆分器/)和一池[竞争消费者](../竞争消费者/)之后：各个条目按照工作者恰好处理它们的任意顺序完成，而一个期望它们按文档顺序排列的下游系统看到的是一片混乱。一般来说，这就是[乱序投递](https://en.wikipedia.org/wiki/Out-of-order_delivery)，而每当你用几条并行的管道换掉一条单一的管道时，你就会招来它。

## 背景与制约因素

- **并行性和顺序朝着相反的方向拉扯。** 竞争消费者、多个分区以及重试提高了吞吐量，也打破了顺序。
- **有些消费者确实需要顺序。** 余额投影、状态机以及只追加的日志常常无法容忍重新排序。
- **消息可能会缺失或者非常迟才到达。** 如果消息 41 永远不来，永远等待它会阻塞之后的每一条消息：典型的[队头阻塞](https://en.wikipedia.org/wiki/Head-of-line_blocking)。
- **缓冲区是有限的。** 如果缺口一直存在而生产者持续发送，缓冲区就会不断增长，直到耗尽内存。
- **顺序通常是按键而不是全局需要的。** 账户 A 的事件必须有序；账户 A 和账户 B 之间则不需要相互有序。
- **重复会发生。** 一条序列号已经被释放过的重试消息绝不能被再次释放。

## 解决方案

在对顺序敏感的消费者前面插入一个重排序器。对于每一个排序键（例如，一个账户 ID），它保存下一个期望的序列号，以及一个存放提前到达的消息的缓冲区。对于每一条传入的消息，它：

1. **丢弃重复和陈旧的消息**：任何序列号低于下一个期望序列号，或者已经被缓冲的消息。
2. **缓冲**这条消息，如果它超前于下一个期望的序列号。
3. **释放**这条消息，如果它恰好就是下一个期望的那一条，然后只要后续的序列号都在，就继续从缓冲区中释放。
4. **处理缺口**，借助一项策略：如果缓冲区中最旧的消息等待的时间超过了一个缺口超时，就根据跳过一条消息的危害有多大，要么跳过缺失的序列号继续前进，要么停下来并发出警报。
5. **保护自己**，通过为缓冲区设定上限，并在它填满时进行反推（拒绝或推迟确认）。

参与者有：

- **生产者**：为每一个键分配无缺口的、单调递增的序列号。没有这一点，这个模式就无法运作。
- **无序通道**：任何可能重新排序的东西，包括并行的工作者和重试。
- **重排序器**：持有按键的状态（下一个期望的序列号、缓冲区、最旧的等待时间）。
- **有序输出通道**以及**对顺序敏感的消费者**。

有两种主要的风格。一个**批量重排序器**收集一组相关的消息（例如，一个被拆分的订单的所有部分），并在释放之前对它们进行排序；它接近于一个发出各个部分而不是组合它们的[聚合器](../聚合器/)。一个**流式重排序器**一旦下一个序列号到达就持续地进行释放，这适合于诸如账户事件之类的无界流。下面的示例是一个流式重排序器。

## 结构

```mermaid
sequenceDiagram
    participant P as Webhook handlers
    participant R as Resequencer (account 7)
    participant C as Balance projection
    Note over R: next expected = 40
    P->>R: event 41
    Note over R: buffer {41}
    P->>R: event 43
    Note over R: buffer {41, 43}
    P->>R: event 40
    R->>C: event 40
    R->>C: event 41
    Note over R: next expected = 42, buffer {43}
    P->>R: event 42
    R->>C: event 42
    R->>C: event 43
    P->>R: event 40 (retry)
    Note over R: stale, dropped
```

事件 41 和 43 在 40 之前到达，所以它们在缓冲区中等待。当 40 到达时，它连同排在下一个的 41 一起被释放。事件 43 一直被缓冲，直到 42 出现。一个迟到的 40 的重试被识别为已经释放过，并被丢弃。如果 42 永远没有到达，缺口超时会决定是跳过它还是停下来。

## 示例

重排序器保存按键的状态，并由两个入口点驱动：针对每一条消息的 `accept`，以及由一个计时器触发的 `checkGaps`。缺口策略是可配置的，因为正确的答案因领域而异：对于一个余额投影来说，跳过一个事件比停下来更糟糕，而对于一个实时价格数据源来说，跳过一个陈旧的价格跳动则没有问题。

```typescript
export interface Sequenced<T> {
  key: string;
  sequence: number;
  body: T;
}

export type GapPolicy = "skip" | "halt";

export class ResequencerBufferFullError extends Error {
  constructor(public readonly key: string, public readonly size: number) {
    super(`resequencer buffer for ${key} is full (${size} messages)`);
    this.name = "ResequencerBufferFullError";
  }
}

interface KeyState<T> {
  next: number;
  buffer: Map<number, Sequenced<T>>;
  waitingSince?: number;
  halted: boolean;
}

export interface ResequencerOptions<T> {
  firstSequence: (key: string) => Promise<number>; // e.g. last applied + 1, from the consumer's store
  deliver: (message: Sequenced<T>) => Promise<void>;
  onGap: (key: string, missingFrom: number, missingTo: number, policy: GapPolicy) => void;
  gapTimeoutMs: number;
  maxBufferPerKey: number;
  gapPolicy: GapPolicy;
  now?: () => number;
}

export class Resequencer<T> {
  private readonly states = new Map<string, KeyState<T>>();
  private readonly now: () => number;

  constructor(private readonly options: ResequencerOptions<T>) {
    this.now = options.now ?? Date.now;
  }

  async accept(message: Sequenced<T>): Promise<"delivered" | "buffered" | "stale"> {
    const state = await this.stateFor(message.key);
    if (message.sequence < state.next || state.buffer.has(message.sequence)) return "stale";

    if (message.sequence === state.next && !state.halted) {
      await this.options.deliver(message);
      state.next++;
      await this.drain(message.key, state);
      return "delivered";
    }

    if (state.buffer.size >= this.options.maxBufferPerKey) {
      throw new ResequencerBufferFullError(message.key, state.buffer.size); // caller should not ack
    }
    state.buffer.set(message.sequence, message);
    state.waitingSince ??= this.now();
    return "buffered";
  }

  /** Call on a timer. Applies the gap policy to keys that have waited too long. */
  async checkGaps(): Promise<void> {
    const deadline = this.now() - this.options.gapTimeoutMs;
    for (const [key, state] of this.states) {
      if (state.halted || state.waitingSince === undefined || state.waitingSince > deadline) continue;
      const lowestBuffered = Math.min(...state.buffer.keys());
      this.options.onGap(key, state.next, lowestBuffered - 1, this.options.gapPolicy);
      if (this.options.gapPolicy === "halt") {
        state.halted = true; // an operator must resolve the gap; messages keep buffering until full
        continue;
      }
      state.next = lowestBuffered;
      await this.drain(key, state);
    }
  }

  private async drain(key: string, state: KeyState<T>): Promise<void> {
    let candidate = state.buffer.get(state.next);
    while (candidate) {
      await this.options.deliver(candidate);
      state.buffer.delete(state.next);
      state.next++;
      candidate = state.buffer.get(state.next);
    }
    state.waitingSince = state.buffer.size > 0 ? this.now() : undefined;
    if (state.buffer.size === 0) this.states.delete(key); // reload from the consumer next time
  }

  private async stateFor(key: string): Promise<KeyState<T>> {
    let state = this.states.get(key);
    if (!state) {
      state = { next: await this.options.firstSequence(key), buffer: new Map(), halted: false };
      this.states.set(key, state);
    }
    return state;
  }
}
```

用于账户事件的用法。投影为每一个账户存储最后应用的序列号，这同时也是重排序器在重启之后的起点。Webhook 处理器只有在事件要么已经被投递、要么已经被安全地缓冲之后，才向发送者进行确认。

```typescript
type AccountEvent =
  | { type: "funds.deposited"; amountCents: number }
  | { type: "funds.reserved"; amountCents: number; reservationId: string }
  | { type: "funds.captured"; reservationId: string }
  | { type: "funds.released"; reservationId: string };

declare const projection: {
  lastAppliedSequence(accountId: string): Promise<number>;
  apply(accountId: string, sequence: number, event: AccountEvent): Promise<void>;
};
declare function alertOnCall(summary: string): void;

const accountResequencer = new Resequencer<AccountEvent>({
  firstSequence: async (accountId) => (await projection.lastAppliedSequence(accountId)) + 1,
  deliver: (m) => projection.apply(m.key, m.sequence, m.body),
  onGap: (accountId, from, to, policy) =>
    alertOnCall(`account ${accountId}: events ${from}-${to} missing, policy ${policy}`),
  gapTimeoutMs: 60_000,
  maxBufferPerKey: 500,
  gapPolicy: "halt", // a skipped ledger event corrupts the balance, so stop instead
});

export async function handleWebhook(accountId: string, sequence: number, event: AccountEvent): Promise<number> {
  try {
    await accountResequencer.accept({ key: accountId, sequence, body: event });
    return 200;
  } catch (error) {
    if (error instanceof ResequencerBufferFullError) return 503; // sender retries later
    throw error;
  }
}

setInterval(() => void accountResequencer.checkGaps().catch(console.error), 10_000);
```

这个内存版本假定一个给定账户的所有事件都到达同一个进程实例，例如通过粘性路由或者一个以账户为键的分区队列，并且对于一个键的调用是逐个处理的。否则，同一个事件的两份并发副本可能会在第一次投递仍在等待时都通过“下一个期望”的检查；一个按键的队列或者一个分区消费者可以免费地给你这种串行化。如果有好几个实例而没有亲和性，你就要把按键的状态移到一个共享存储中并按键加锁，而这正是一开始就偏爱分区投递的一个好理由。

## 何时使用

- 一个消费者需要按照生产者的顺序接收消息，而上游的某样东西（并行的工作者、重试、多条网络路径）会重新排列它们。
- 消息携带着，或者可以被赋予，按排序键无缺口的序列号。
- 你想在上游保留并行处理以获得吞吐量，只在需要顺序的那一个点上恢复顺序。
- 在一个[拆分器](../拆分器/)和并行处理之后，各个部分必须按照它们原始的文档顺序到达一个下游系统，而不需要被组合。

## 何时不使用

- 你的代理可以为你按键保持顺序，通过分区键、消息会话或 FIFO 消息组。使用它，就像在[顺序车队](../顺序车队/)模式中那样，而不是在应用程序代码中重新构建排序。
- 消息没有可靠的序列号。来自不同机器的时间戳不是一个替代品；时钟会漂移，而且会出现相同的值。
- 消费者可以转而被做成对顺序不敏感的，例如通过使用可交换的操作、版本检查，或者基于一个版本号的“最后写入者胜出”。这通常更廉价，也更稳健。
- 你需要把相关的消息组合成一条。那是一个[聚合器](../聚合器/)。
- 延迟比顺序更重要，而陈旧的消息可以直接丢弃。在消费者处进行一次版本检查就足够了。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在不放弃上游并行性的情况下恢复顺序 | 增加了延迟：一条迟到的消息会延误它后面的一切 |
| 让下游对顺序敏感的逻辑保持简单 | 有状态，其缓冲区需要上限和持久化 |
| 显式地检测出缺失的消息 | 缺口处理是一个没有安全默认值的业务决策 |
| 作为副作用丢弃重复和陈旧的重试 | 需要生产者提供无缺口的序列号 |
| 按键工作，所以不相关的流不会相互阻塞 | 横向扩展需要键亲和性，或者共享的、加锁的状态 |

核心矛盾在于顺序与活性之间。一个严格的重排序器永远不会乱序投递，但单单一条丢失的消息就会让它的键永远停滞。一个宽松的重排序器通过跳过缺口保持流动，代价是偶尔会投递一段不完整的历史。大多数系统两者都需要，按流来选择：对于财务账本，停下来并告警；对于遥测数据，跳过并记录。无论你如何选择，都要把缺口作为指标和告警变得可见，因为一次悄无声息的停滞看起来与一个平静的日子毫无二致。

## 实现要点

- **序列号来自生产者。** 它们必须在真实的顺序已知的地方被分配，通常是在真相来源处，按键分配，并且没有缺口。如果生产者无法保证无缺口的序列号，缺口检测就成了猜测。
- **把下一个期望的序列号与消费者的状态一起持久化。** 把它存储在投影旁边，与被应用的事件处于同一个事务中，会让重启变得安全，并让重排序器自身的状态可以重建。
- **为缓冲区设定上限并进行反推。** 当一个键的缓冲区填满时，停止确认新的消息，使代理或发送者保留它们。出于同样的原因，Hohpe 和 Woolf 建议通过确认来节制生产者；参见[背压](../背压/)。
- **谨慎地选择排序键。** 太粗（单一的全局序列）会让一切都串行化；太细则会丢失你所需要的顺序。
- **在可用的地方偏爱基础设施提供的排序。** Kafka 在一个分区之内保持顺序，Azure Service Bus 会话和 Amazon SQS FIFO 消息组按组保持顺序。当生产者与消费者之间的路径无法保持顺序时，重排序器才是后备方案。
- **测试那些棘手的情况。** 乱序、重复、缺口之后的迟到、缓冲区已满、在缺口期间重启。一个可注入的时钟让缺口超时无需休眠就可以测试。

## 已知应用

- Apache Camel 的 `resequence` 处理器提供了批量重排序和流式重排序，带有可配置的超时和容量。
- Spring Integration 提供了一个重排序器，它使用由其拆分器设置的序列号消息头，并带有一个释放部分序列的选项。
- TCP 为每一个字节编号，并在把收到的报文段投递给应用程序之前重新排列它们，正如 RFC 9293 中所规定的那样。
- Azure Service Bus 消息会话和 Amazon SQS FIFO 队列在代理处按组保持顺序，在许多设计中消除了对重排序器的需要。

## 相关模式

- [消息序列](../消息序列/)：定义了重排序器所依赖的序列元数据。
- [聚合器](../聚合器/)：同样进行关联和缓冲，但把消息组合成一条，而不是按顺序释放它们。
- [关联标识符](../关联标识符/)：标识一条消息所属的排序键或分组。
- [顺序车队](../顺序车队/)：在代理中按组保持顺序，常常消除了对重排序器的需要。
- [竞争消费者](../竞争消费者/)：重排序器所修复的重新排序的常见来源。
- [拆分器](../拆分器/)：加盖一个批量重排序器据以排序的位置。
- [背压](../背压/)：一个已满的重排序器缓冲区必须向上游施加的东西。
- [幂等接收者](../幂等接收者/)：重排序器作为副作用所完成的重复丢弃。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。“Resequencer”模式。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Resequencer”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/Resequencer.html>
- Apache Camel 文档，“Resequence”。<https://camel.apache.org/components/latest/eips/resequence-eip.html>
- Spring Integration 参考文档，“Resequencer”。<https://docs.spring.io/spring-integration/reference/resequencer.html>
- Microsoft，“Sequential Convoy pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/sequential-convoy>
- Microsoft，“Message sessions”，Azure Service Bus 文档。<https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-sessions>
- W. Eddy（编），“Transmission Control Protocol (TCP)”，RFC 9293，IETF，2022 年。<https://www.rfc-editor.org/rfc/rfc9293>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。第 9 章，“Consistency and Consensus”，讨论了顺序保证和全序广播。
