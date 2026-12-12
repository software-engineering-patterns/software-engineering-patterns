---
title: 通道清除器
slug: 通道清除器
category: enterprise-integration
kind: pattern
summary: 有意地从一个通道中移除不需要的或残留的消息，使测试从干净的状态开始，并且重启后的系统不会处理陈旧的工作。
aliases:
  - 队列清除器
  - Queue Purger
tags:
  - messaging
  - system-management
  - testing
  - operations
related:
  - 消息过期
  - 死信通道
  - 无效消息通道
  - 消息过滤器
  - 控制总线
  - 测试消息
  - 消息存储
  - 点对点通道
---
# 通道清除器

## 概要

通道清除器是一个从通道中删除消息的小工具或组件，它要么删除全部消息，要么删除与一条规则相匹配的消息。你用它来给测试一个已知的起始状态，在一次中断之后清除陈旧的工作，或者移除那些本不应当被发送的消息。它之所以存在，是因为持久化的通道非常擅长保存消息，包括那些你已经不再想要的消息。

## 别名

队列清除器（Queue Purger）。大多数代理把基本的操作暴露为“purge queue”（清除队列）。

## 意图

通过有意地、可见地移除残留在一个通道上的消息，而不是让某个消费者不经意地撞上它们，防止它们干扰一次测试或者一个正在运行的系统。

## 问题

Hohpe 和 Woolf 是通过吃苦头才发现这个模式的。在构建一个简单的请求-应答示例时，他们的请求者一直收到一条与它刚刚发送的请求不匹配的回复。一次较早的运行在应答者作答之后崩溃了，所以那条旧的回复仍然留在持久化的回复队列上。每一次新的运行都会取走上一次运行的残留，而“新鲜”的回复则被留给了下一次运行。有了[可靠投递](../可靠投递/)，代理所做的恰恰就是它所承诺的事情。

同样的事情也会在更大的规模上发生。设想一个通过 `inventory.reservations` 队列预留库存的仓库系统。预留服务在一次数据库迁移期间停机了六个小时。与此同时，网上商店继续把请求放入队列，而它自己的超时逻辑在 30 秒之后就放弃每一个请求，并告诉客户商品不可用。当预留服务恢复时，它发现有 40,000 个请求在等待着。如果它处理了这些请求，它就会为那些已经被告知失败了的订单预留库存，结果仓库什么也不发货，而库存在好几天里都显示着幻影般的占用。

或者设想一个针对一个共享代理运行的集成测试套件。一个测试在中途失败，在 `payments.requests` 上留下了三条消息。下一个测试读取了其中的一条，对错误的金额进行断言，然后带着一个令人困惑的错误失败了。重新运行这个套件，每次失败的方式都不一样。

在每一种情况下，通道中持有的消息在形式上都是有效的，在时间上却是错误的。除非有人预先做出了决定，否则没有任何消费者能通过查看它们来分辨出这一点。

## 背景与制约因素

- **持久性是一把双刃剑。** 持久化的通道可以挺过崩溃，这保护了真正的工作，同样也忠实地让垃圾一直存活。
- **测试需要隔离。** 一个依赖于上一个测试所留下的状态的测试，从构造上来说就是不稳定的。
- **删除消息是不可逆的。** 在生产环境中清除了错误的通道会丢失真正的工作，可能还有金钱。
- **选择性的清除代价高昂。** 大多数代理都能很快地丢弃所有的东西，但只移除其中一部分消息意味着要读取每一条消息。
- **基于时间的有效性通常最好按消息来处理。** 如果每一条消息都携带着一个过期时间，代理就可以自行丢弃陈旧的消息。
- **运维人员需要控制。** 清除是一个运维操作，应当经过授权、被记录下来，最好还经过演练。

## 解决方案

提供一个清除器：一个连接到一个通道、移除消息并报告它移除了什么的组件。它有三种常见的形式：

- **完全清除。** 移除所有的东西。通常是单个代理操作。用于测试的准备和清理，以及在你确定其中没有任何东西是需要的时候丢弃一个通道的积压。
- **选择性清除。** 读取每一条消息，移除那些与一条规则相匹配的消息（早于一个截止时间、来自一个已退役的发送者、被标记为测试流量），并保留其余的消息。更慢，而且在大多数代理上，这意味着要把消息取出来，再把需要保留的消息放回去。
- **启动时清除。** 一个组件在启动时清空它自己的回复通道或私有通道，因为那里的任何东西都属于一个已经不存在的前一个化身。

在移除任何可能重要的东西之前，一个谨慎的清除器会先把它归档，例如归档到一个[消息存储](../消息存储/)，使这个决定可以被复查。生产环境中的清除应当通过[控制总线](../控制总线/)或者一个等价的运维工具来运行，并带有授权和一份审计日志。

好几个相邻的模式也会让消息消失，值得审慎地做出选择：

- [消息过期](../消息过期/)给每一条消息附加一个时间限制；代理会自动丢弃它。当陈旧性在发送时就可以预测时，优先使用它。
- [死信通道](../死信通道/)和[无效消息通道](../无效消息通道/)把无法投递或无法读取的消息移到一边以供检查。它们并不删除这些消息。
- [消息过滤器](../消息过滤器/)是流程中的一个永久组成部分，它丢弃一个消费者不想要的消息。一个清除器是对已经停留在一个通道上的消息进行的一次性或偶尔的干预。

## 结构

```mermaid
flowchart LR
    Op[Operator or test fixture] -->|purge command| Purger[Channel purger]
    Purger -->|receive| Q[(inventory.reservations)]
    Purger -->|stale: archive| Store[(Message store)]
    Purger -->|fresh: republish| Q
    Purger -->|report counts| Bus[Control bus and audit log]
    Q --> Svc[Reservation service]
```

运维人员或者一个测试夹具触发清除器。对于一次完全清除，清除器发出一个代理命令。对于一次选择性清除，它读取有限数量的消息，归档并确认那些陈旧的消息，重新发布那些仍然需要的消息，并报告它所做的事情。在清除期间，预留服务被暂停，使它不会与清除器争夺消息。

## 示例

代理客户端被抽象在一个接口之后。`purgeAll` 对应于原生的清除操作；`receive` 和 `ack` 支持选择性的情况。

```typescript
export interface QueuedMessage {
  messageId: string;
  enqueuedAt: Date;
  headers: Record<string, string>;
  body: unknown;
}

export interface QueueClient {
  purgeAll(queue: string): Promise<void>;
  approximateDepth(queue: string): Promise<number>;
  receive(queue: string, max: number, waitMs: number): Promise<QueuedMessage[]>;
  ack(queue: string, message: QueuedMessage): Promise<void>;
  send(queue: string, message: Omit<QueuedMessage, "messageId" | "enqueuedAt">): Promise<void>;
}

export interface Archive {
  save(queue: string, message: QueuedMessage, reason: string): Promise<void>;
}

export interface PurgeReport {
  queue: string;
  inspected: number;
  removed: number;
  kept: number;
  dryRun: boolean;
}

export interface SelectivePurgeOptions {
  shouldRemove: (message: QueuedMessage) => boolean;
  reason: string;
  dryRun?: boolean;
  batchSize?: number;
}

export class ChannelPurger {
  constructor(
    private readonly client: QueueClient,
    private readonly archive: Archive,
    private readonly audit: (report: PurgeReport, actor: string) => void,
  ) {}

  async purgeAll(queue: string, actor: string): Promise<PurgeReport> {
    const depth = await this.client.approximateDepth(queue);
    await this.client.purgeAll(queue);
    const report = { queue, inspected: depth, removed: depth, kept: 0, dryRun: false };
    this.audit(report, actor);
    return report;
  }

  async purgeWhere(queue: string, actor: string, options: SelectivePurgeOptions): Promise<PurgeReport> {
    const { shouldRemove, reason, dryRun = false, batchSize = 100 } = options;
    // Snapshot the depth so republished keepers are not read again forever.
    let remaining = await this.client.approximateDepth(queue);
    const report: PurgeReport = { queue, inspected: 0, removed: 0, kept: 0, dryRun };

    while (remaining > 0) {
      const batch = await this.client.receive(queue, Math.min(batchSize, remaining), 1_000);
      if (batch.length === 0) break;

      for (const message of batch) {
        remaining--;
        report.inspected++;
        if (shouldRemove(message)) {
          report.removed++;
          if (!dryRun) await this.archive.save(queue, message, reason);
        } else {
          report.kept++;
          if (!dryRun) {
            await this.client.send(queue, { headers: message.headers, body: message.body });
          }
        }
        // In a dry run, skip ack so the message becomes visible again after its lock expires.
        if (!dryRun) await this.client.ack(queue, message);
      }
    }

    this.audit(report, actor);
    return report;
  }
}
```

在中断之后，运维人员先进行一次演练，看看有多少预留是陈旧的，然后在预留服务暂停期间真正地执行它。

```typescript
declare const client: QueueClient;
declare const archive: Archive;
declare function pauseConsumers(queue: string): Promise<void>;
declare function resumeConsumers(queue: string): Promise<void>;

const purger = new ChannelPurger(client, archive, (report, actor) =>
  console.info(JSON.stringify({ event: "channel-purge", actor, ...report })),
);

const cutoff = new Date(Date.now() - 60_000); // the web store gave up after 30 seconds
const staleReservations: SelectivePurgeOptions = {
  shouldRemove: (m) => m.enqueuedAt < cutoff,
  reason: "reservation requests abandoned by callers during migration outage",
};

await pauseConsumers("inventory.reservations");
try {
  const preview = await purger.purgeWhere("inventory.reservations", "ops:jlee", { ...staleReservations, dryRun: true });
  console.info(`would remove ${preview.removed}, keep ${preview.kept}`);
  await purger.purgeWhere("inventory.reservations", "ops:jlee", staleReservations);
} finally {
  await resumeConsumers("inventory.reservations");
}
```

在一个测试套件中，清除器是一个在每一个测试之前运行的夹具，使没有任何测试会继承另一个测试的残留。

```typescript
declare function beforeEach(fn: () => Promise<void>): void;

const TEST_QUEUES = ["payments.requests", "payments.replies"] as const;

beforeEach(async () => {
  await Promise.all(TEST_QUEUES.map((q) => purger.purgeAll(q, "test-fixture")));
});
```

在选择性清除中有三个细节很重要。深度快照限定了循环的范围，因为被重新发布的保留消息会排到队列的末尾，否则会被再次读取。一条保留消息会在原消息被确认之前被重新发布，所以在两者之间的一次崩溃会重复一条消息而不是丢失它，而一个[幂等](https://en.wikipedia.org/wiki/Idempotence)的消费者可以吸收这种重复。而且重新发布会改变消息的顺序，这对于相互独立的预留是可以接受的，但对于一个有序的流则不行。

## 何时使用

- 自动化测试共享一个代理，并且必须从一个空的、已知的通道状态开始，作为一个[测试夹具](https://en.wikipedia.org/wiki/Test_fixture)步骤。
- 一个组件拥有一个私有通道或回复通道，并且在它启动时应当丢弃上一次运行所留下的任何东西。
- 在一次中断之后，积压由调用者已经放弃了的工作组成，而处理它会造成损害。
- 一个缺陷或者一次错误配置发布了绝不能被处理的消息，例如从一个[测试消息](../测试消息/)探测中泄漏出来的测试流量。
- 一个[死信通道](../死信通道/)已经被审查过，并且它的内容被确认毫无价值。

## 何时不使用

- 陈旧性可以在消息被发送时就确定。使用[消息过期](../消息过期/)，让代理自动丢弃消息。
- 某个消费者应当总是丢弃某些消息。那是一个[消息过滤器](../消息过滤器/)，是流程中的一个永久组成部分。
- 你不确定这些消息是否需要。先把它们移到一个暂存通道或者把它们归档；一次清除是无法撤销的。
- 通道是一个被许多独立的消费者读取的共享日志，例如一个 Kafka 主题。删除记录会影响到每一个人；重置你自己的消费者偏移量通常才是正确的做法。
- 清除是日常运维的一个例行部分。这指向上游的一个设计缺陷，例如缺少超时，或者发送者永不停止。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 通过移除残留的状态让测试具有确定性 | 不可逆；一次错误的生产环境清除会丢失真正的工作 |
| 防止陈旧的工作在一次中断之后被处理 | 选择性清除很慢，并且通常会重新排列保留下来的消息 |
| 简单：大多数代理都有原生的清除操作 | 除非活跃的消费者被暂停，否则会与它们产生竞争 |
| 启动时清除让私有的回复通道保持干净 | 如果例行使用，会掩盖上游的设计问题 |
| 与归档结合起来，让移除可以被复查 | 原生的完全清除常常是异步的或者有速率限制的 |

核心矛盾在于整洁与安全之间。一次清除是让一个通道进入已知状态的最快方式，也是摧毁你所需要的工作的最快方式。在测试环境中让完全清除变得容易，在生产环境中则有意让它变得更难：要求提供一个执行者的名字，优先使用带有演练的选择性清除，在删除之前进行归档，并在[控制总线](../控制总线/)上记录每一次清除。如果你发现自己经常清除同一个生产通道，就去修复原因，通常是用[消息过期](../消息过期/)或者一个生产者能够看到的、调用者一侧的超时。

## 实现要点

- **了解你的代理的清除语义。** 原生的清除可能是异步的并且有速率限制。例如，Amazon SQS 在一个清除请求之后可能需要最多 60 秒才会删除消息，并且每个队列每 60 秒只允许一次清除。清除之后立即发布的测试需要考虑到这一点，或者每次测试运行使用一个新的队列。
- **在可能的情况下，为测试优先使用一个新的通道。** 每次测试运行创建一个唯一命名的临时队列，可以完全避免清除，并让各次运行可以并行执行。
- **先暂停消费者。** 否则清除器和消费者会产生竞争，而一些陈旧的消息仍然会被处理。
- **检查处理中的消息会发生什么。** 不同的代理有所不同。Amazon SQS 的 `PurgeQueue` 也会删除处理中的消息，而一次 RabbitMQ 清除只移除那些已准备好投递的消息，所以已投递但未确认的消息可能会在它们的消费者失败时回来。
- **保护生产环境。** 要求显式的确认，限制权限，并对测试环境之外的任何清除发出告警。
- **测试清除器。** 验证一次演练不会改变任何东西，保留的消息可以挺过在重新发布与确认之间的一次崩溃，以及循环在一个正在接收新流量的队列上会结束。

## 已知应用

- Amazon SQS 提供了一个删除一个队列中所有消息的 `PurgeQueue` API 操作。
- RabbitMQ 支持通过 `rabbitmqctl purge_queue`、管理界面以及 AMQP 的 `queue.purge` 方法清除一个队列。
- Google Cloud Pub/Sub 让你可以通过定位（seek）到一个时间戳来清除一个订阅的积压，这会把更早的消息标记为已确认。
- Apache Kafka 没有队列式的清除，但 `kafka-delete-records` 工具以及管理 API 的删除记录操作会移除一个分区中某个给定偏移量之前的记录。

## 相关模式

- [消息过期](../消息过期/)：自动地、按消息移除陈旧的消息；常常是更好的长期修复。
- [死信通道](../死信通道/)：把无法投递的消息放到一边以供审查；一个清除器在审查之后清空它。
- [无效消息通道](../无效消息通道/)：把无法读取的消息放到一边；是另一个先审查后清除的候选者。
- [消息过滤器](../消息过滤器/)：在流程中永久地移除不想要的消息。
- [控制总线](../控制总线/)：触发和记录清除的运维通道。
- [测试消息](../测试消息/)：当分离失败时，一个清除器可能需要清理的测试流量。
- [消息存储](../消息存储/)：一个谨慎的清除器归档它所移除的东西的地方。
- [点对点通道](../点对点通道/)：清除最常见、也最不令人意外的那种通道类型。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Channel Purger”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/ChannelPurger.html>
- Gregor Hohpe 和 Bobby Woolf，“Message Expiration”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageExpiration.html>
- Amazon Web Services，“PurgeQueue”，Amazon Simple Queue Service API 参考。<https://docs.aws.amazon.com/AWSSimpleQueueService/latest/APIReference/API_PurgeQueue.html>
- RabbitMQ 文档，“rabbitmqctl(8)”。<https://www.rabbitmq.com/docs/man/rabbitmqctl.8>
- RabbitMQ 文档，“Queues”。<https://www.rabbitmq.com/docs/queues>
- Google Cloud，“Replay and purge messages with seek”，Pub/Sub 文档。<https://cloud.google.com/pubsub/docs/replay-overview>
- Apache Kafka 文档。<https://kafka.apache.org/documentation/>
- Wikipedia，“Message queue”。<https://en.wikipedia.org/wiki/Message_queue>
