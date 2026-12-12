---
title: Saga 模式
slug: saga-模式
category: distributed-systems
kind: pattern
summary: 把一个跨越好几个服务的业务事务作为一个本地事务的序列来运行，在一个之后的步骤失败时用补偿动作撤销已完成的步骤。
aliases:
  - 长时间运行的事务
  - 长寿命事务
  - Long-running transaction
  - Long-lived transaction
tags:
  - distributed-systems
  - microservices
  - consistency
  - transactions
  - workflow
related:
  - 补偿事务
  - 两阶段提交
  - 事务发件箱
  - 编排
  - 编舞
  - 流程管理器
  - 幂等接收者
  - 路由单
---
# Saga 模式

## 概要

Saga 把一个业务事务拆分为一个本地事务的序列，每一个本地事务都由一个单一的服务针对它自己的数据库提交。如果一个步骤失败了，Saga 会以相反的顺序为已经提交的步骤运行补偿事务，所以系统最终处于一个一致的状态，而从不跨服务持有一个锁。你用一个分布式事务的即时的、全有或全无的原子性，换取了[最终一致性](https://en.wikipedia.org/wiki/Eventual_consistency)和显式的撤销逻辑。

## 别名

长时间运行的事务（Long-running transaction）、长寿命事务（long-lived transaction，LLT）。Hector Garcia-Molina 和 Kenneth Salem 在 1987 年为一个单一数据库之内的长寿命事务创造了“saga”这个词；微服务社区后来借用了这个术语，用于跨越服务边界的工作流。

## 意图

对于一个必须要么作为一个整体完成、要么在语义上被撤销的业务操作，在不使用一个分布式锁或一个全局提交协议的情况下，让数据在好几个各自拥有自己数据库的服务之间保持一致。

## 问题

设想一家在线商店被拆分为一个订单服务、一个库存服务、一个支付服务和一个发货服务，每一个都有它自己的数据库（参见[每服务一个数据库](../每服务一个数据库/)）。下单必须做四件事：创建订单、预留库存、对客户的卡进行扣款，以及预订一位快递员。在一个只有一个关系型数据库的单体中，你会把所有四次写入包装在一个 [ACID](https://en.wikipedia.org/wiki/ACID) 事务中，并在快递预订失败时让数据库回滚一切。

有了四个数据库，就没有一个单一的事务可以把它们包装起来。教科书式的答案是[两阶段提交](../两阶段提交/)（2PC），但它在这里并不合适。支付提供商是一个第三方 HTTP API，它永远不会加入你的事务协调者。你的消息代理和你的 NoSQL 库存存储可能根本不支持 XA 协议。而 2PC 会在每一个参与者中持有锁，直到最慢的那个投票为止，所以一个迟缓的服务会为其他所有人阻塞库存和支付的行。

没有某种纪律，故障会留下一团糟。卡被扣款了，快递预订失败了，而现在一位客户为仍然被预留着的库存以及一个永远不会发货的订单付了钱。必须有人注意到这一点，退还扣款，并释放库存。一个 Saga 让这个“有人”成为系统中一个被设计和测试过的部分，而不是一张支持工单。

## 背景与制约因素

- **每一个服务都拥有它自己的数据。** 没有任何服务可以直接写入另一个服务的表中，所以跨服务的原子性必须由消息或调用构建而成。
- **全局锁无法扩展。** 在一次远程调用的时长内跨服务持有锁会损害可用性和吞吐量，而有些参与者（外部 API）根本无法持有锁。
- **有些步骤无法被回滚。** 一封已发送的电子邮件或一张已被扣款的卡已经成为定局。你所能做的最好的就是一次语义上的撤销：一封后续的电子邮件、一次退款。
- **业务操作常常需要很长时间。** 等待一次欺诈检查、一次人工审批或者一个仓库可能需要几分钟到几天，远比任何数据库事务应当保持打开的时间更长。
- **故障会在执行中途发生。** 运行工作流的进程可能会在步骤之间崩溃，所以进度必须被持久地记录，而工作流必须能够恢复。
- **中间状态是可见的。** 没有隔离，其他请求可能会看到一个“等待支付”的订单，并且必须合理地对待它。

## 解决方案

把业务事务建模为一个有序的步骤列表。每一个步骤都是一个服务中的一个本地事务，而每一个可能需要撤销的步骤都有一个相匹配的、在语义上逆转它的补偿事务。一个接一个地运行这些步骤。如果每一个步骤都成功了，Saga 就完成了。如果第 *n* 步失败了，就为第 *n - 1* 步到第 1 步运行补偿，而 Saga 会以一个一致的（尽管是不成功的）状态结束。

Chris Richardson 对步骤的分类是设计一个 Saga 最有用的工具：

- **可补偿事务**可以被一个补偿撤销：预留库存（补偿：释放它）、以一个待处理的状态创建一个订单（补偿：把它标记为已拒绝）。
- **关键事务（pivot transaction）**是继续或不继续的决定点。一旦它提交了，Saga 就承诺要完成到底。授权支付是一个典型的关键事务。
- **可重试事务**跟在关键事务之后，并且只要有足够多的重试，就保证最终会成功：确认订单、用一个后备快递员预订发货。

对步骤进行排序，使有风险的、容易撤销的工作排在前面，关键事务位于中间，而只有那些总是可以通过重试获得成功的工作排在它之后。

有两种方式来协调这些步骤：

- **[编排](../编排/)：** 一个 Saga 编排器告诉每一个参与者要做什么，并对它的回复作出反应。流程存在于一个地方，这让它易于阅读、测试和监控。
- **[编舞](../编舞/)：** 没有协调者。每一个服务都监听来自前一个步骤的事件，并发布它自己的事件。这让服务保持解耦，但会把流程分散到许多代码库中。

参与者有：

- **Saga 定义**：有序的步骤、它们的补偿以及它们的分类。
- **Saga 协调者**（编排器，或者在编舞中集体的事件处理器）：推动步骤，并决定何时进行补偿。
- **Saga 日志**：记录哪些步骤已经提交的持久状态，使一个崩溃的协调者可以恢复。
- **参与者**：幂等地执行本地事务和补偿的服务。

## 结构

```mermaid
sequenceDiagram
    participant O as Order saga orchestrator
    participant I as Inventory service
    participant P as Payment service
    participant S as Shipping service
    O->>I: reserveStock(orderId)
    I-->>O: reserved
    O->>P: authorizePayment(orderId) (pivot)
    P-->>O: declined
    Note over O: payment failed, compensate
    O->>I: releaseStock(orderId)
    I-->>O: released
    Note over O: saga ends as "compensated", order rejected
```

编排器在每一个步骤之后持久化它的进度。在这里，库存提交了一次预留，然后支付（关键事务）失败了。编排器沿着已提交的步骤向后走，并运行它们的补偿，所以库存回到了货架上。如果支付成功了，Saga 就会越过关键事务，而发货步骤会被一直重试直到成功，而不是触发一次回滚。

## 示例

这个编排器按顺序运行步骤，把进度持久化到一个 Saga 日志中，在关键事务之前发生失败时以相反的顺序进行补偿，并在关键事务之后重试步骤而不是进行补偿。Saga ID 同时也充当每一次参与者调用的[幂等键](../幂等键/)，所以重试以及在一次崩溃之后的重放都是安全的。

```typescript
type StepKind = "compensatable" | "pivot" | "retriable";
type SagaStatus = "running" | "compensating" | "completed" | "compensated" | "stuck";

interface SagaStep<C> {
  name: string;
  kind: StepKind;
  execute(ctx: C): Promise<void>;
  compensate?(ctx: C): Promise<void>; // required for compensatable steps
}

interface SagaRecord {
  sagaId: string;
  sagaType: string;
  status: SagaStatus;
  completedSteps: string[];
  failure?: string;
  updatedAt: Date;
}

interface SagaLog {
  save(record: SagaRecord): Promise<void>;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function withRetries(action: () => Promise<void>, attempts: number): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await action();
    } catch (error) {
      if (attempt >= attempts) throw error;
      await sleep(Math.min(30_000, 200 * 2 ** attempt) * Math.random());
    }
  }
}

export class SagaOrchestrator<C extends { sagaId: string }> {
  constructor(
    private readonly sagaType: string,
    private readonly steps: readonly SagaStep<C>[],
    private readonly log: SagaLog,
  ) {
    for (const step of steps) {
      if (step.kind === "compensatable" && !step.compensate) {
        throw new Error(`Step "${step.name}" is compensatable but has no compensation`);
      }
    }
  }

  async run(ctx: C): Promise<SagaRecord> {
    const record: SagaRecord = {
      sagaId: ctx.sagaId,
      sagaType: this.sagaType,
      status: "running",
      completedSteps: [],
      updatedAt: new Date(),
    };
    await this.persist(record);

    let pastPivot = false;
    for (const step of this.steps) {
      try {
        // After the pivot there is no going back: retry hard instead of compensating.
        await withRetries(() => step.execute(ctx), pastPivot ? 10 : 1);
      } catch (error) {
        record.failure = `${step.name}: ${String(error)}`;
        if (pastPivot) {
          record.status = "stuck"; // needs an operator; never silently compensate past the pivot
          await this.persist(record);
          return record;
        }
        return this.compensate(ctx, record);
      }
      record.completedSteps.push(step.name);
      if (step.kind === "pivot") pastPivot = true;
      await this.persist(record);
    }

    record.status = "completed";
    await this.persist(record);
    return record;
  }

  private async compensate(ctx: C, record: SagaRecord): Promise<SagaRecord> {
    record.status = "compensating";
    await this.persist(record);
    for (const name of [...record.completedSteps].reverse()) {
      const step = this.steps.find((s) => s.name === name);
      if (!step?.compensate) continue;
      // Compensations must eventually succeed, so they get generous retries.
      await withRetries(() => step.compensate!(ctx), 20);
    }
    record.status = "compensated";
    await this.persist(record);
    return record;
  }

  private persist(record: SagaRecord): Promise<void> {
    record.updatedAt = new Date();
    return this.log.save({ ...record, completedSteps: [...record.completedSteps] });
  }
}
```

这里是下单 Saga。以待处理的状态创建订单和预留库存是可补偿的，授权支付是关键事务，而确认订单和预订发货是可重试的。

```typescript
interface PlaceOrderContext {
  sagaId: string;
  orderId: string;
  customerId: string;
  lines: { sku: string; quantity: number }[];
  totalCents: number;
}

declare const orders: {
  createPending(orderId: string, customerId: string): Promise<void>;
  reject(orderId: string, reason: string): Promise<void>;
  confirm(orderId: string): Promise<void>;
};
declare const inventory: {
  reserve(key: string, lines: PlaceOrderContext["lines"]): Promise<void>;
  release(key: string): Promise<void>;
};
declare const payments: {
  authorize(key: string, customerId: string, amountCents: number): Promise<void>;
};
declare const shipping: { book(key: string, orderId: string): Promise<void> };
declare const sagaLog: SagaLog;

const placeOrder = new SagaOrchestrator<PlaceOrderContext>(
  "place-order",
  [
    {
      name: "create-order",
      kind: "compensatable",
      execute: (c) => orders.createPending(c.orderId, c.customerId),
      compensate: (c) => orders.reject(c.orderId, "saga compensated"),
    },
    {
      name: "reserve-stock",
      kind: "compensatable",
      execute: (c) => inventory.reserve(c.sagaId, c.lines),
      compensate: (c) => inventory.release(c.sagaId),
    },
    {
      name: "authorize-payment",
      kind: "pivot",
      execute: (c) => payments.authorize(c.sagaId, c.customerId, c.totalCents),
    },
    { name: "confirm-order", kind: "retriable", execute: (c) => orders.confirm(c.orderId) },
    { name: "book-shipping", kind: "retriable", execute: (c) => shipping.book(c.sagaId, c.orderId) },
  ],
  sagaLog,
);

const result = await placeOrder.run({
  sagaId: crypto.randomUUID(),
  orderId: "ord-10482",
  customerId: "cus-311",
  lines: [{ sku: "KB-TKL-RED", quantity: 1 }],
  totalCents: 12_900,
});
console.log(`Saga ${result.sagaId} finished as ${result.status}`);
```

有三个细节承担了大部分的分量。订单首先被创建为“待处理”，所以客户和其他服务看到的是一个诚实的中间状态，而不是一个可能会消失的已确认订单。每一个参与者都把 Saga ID 作为一个幂等键收到，这让重复的调用是无害的。而 Saga 永远不会在关键事务之后进行补偿：在那里的一次预订失败会被重试，而如果重试耗尽了，Saga 会被作为“卡住”暂停下来，交给一个人处理，而不是给一位支付已经成功的客户退款。

在生产环境中，你不会只在内存中运行它。参与者会通过用一个[事务发件箱](../事务发件箱/)写入的消息被调用，而一个恢复作业会在一次崩溃之后重新加载那些停留在“运行中”或“补偿中”的记录，并从 `completedSteps` 继续它们。

## 何时使用

- 一个业务操作必须更新由两个或更多服务拥有的数据，而每一个服务都有它自己的数据库。
- 一个或多个参与者无法参与一个分布式事务：第三方 API、消息代理，或者没有 XA 支持的 NoSQL 存储。
- 操作可能需要几秒到几天（审批、欺诈检查、仓库拣货），所以在它的整个时长内持有锁是不可能的。
- 每一个可能需要撤销的步骤都有一个有意义的业务层面的逆转：释放、取消、退款、冲抵。
- 你可以容忍诸如“待处理”或“处理中”之类的中间状态，并围绕它们设计用户体验。

## 何时不使用

- 所有的数据都位于一个数据库中。使用一个本地的 ACID 事务；它更简单，也更强。
- 你需要严格的隔离，例如一个银行分类账，在其中没有任何读取者可以看到一次只应用了一半的转账。一个 Saga 无法给你这一点。
- 一个步骤没有合理的补偿，并且无法被放在一个关键事务之后。重新设计流程，或者把那项工作保留在一个服务之内。
- 这些“服务”实际上是一个出于组织原因而被拆分的可部署单元。合并数据可能比在它们之间构建 Saga 更便宜。
- 操作是对一个会在内部进行重试的服务的一次单一调用。带有一个幂等键的[重试](../重试/)就足够了。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有分布式锁，所以服务保持可用和独立 | 没有隔离：其他事务会看到中间状态 |
| 可以与无法参与 2PC 的参与者（例如外部 API）一起工作 | 每一个可补偿的步骤都需要一个手写的、经过测试的补偿 |
| 支持持续几分钟或几天的长时间运行的业务流程 | 补偿是语义上的，而不是精确的：一次退款并不等同于一次没有发生的扣款 |
| 进度在 Saga 日志中是显式的和可观察的 | 更多的活动部件：一个协调者或事件链、一个日志、恢复作业 |
| 故障处理变成了领域中一个被设计的部分 | 调试一个编舞式的 Saga 意味着要关联跨服务的事件 |

核心矛盾在于自主性与隔离之间。Saga 为每一个服务买来了在本地提交然后继续前进的自由，而它付出的代价是 ACID 中的“I”。在第一个步骤与最后一个步骤之间，外界可以看到一个已预留但未支付的订单，而一个并发的 Saga 可以根据那个状态采取行动。把这当作一个设计问题，而不是一个缺陷。使用诸如语义锁（一个其他操作会尊重的“待处理”标志）、可交换的更新、在关键事务之前重新读取值，以及对步骤进行排序使最有风险的工作在任何可见的东西被提交之前发生之类的对策。

## 实现要点

- **让每一个步骤和每一个补偿都是幂等的。** 消息至少会被投递一次，而协调者可能会在一次崩溃之后重放一个步骤。参与者应当进行去重，例如使用一个[事务收件箱](../事务收件箱/)或一个[幂等接收者](../幂等接收者/)。
- **补偿绝不能永久失败。** 用退避重试它们，在它们持续失败时发出告警，并给运维人员一种手动完成它们的方式。
- **处理“先补偿后执行”的竞争。** 在异步消息传递中，一个取消请求可能会在原始的预留请求之前到达。参与者应当记录一个墓碑，使迟到的预留变成一个空操作。
- **可靠地发布。** 一个更新它的数据库然后发送一条消息的步骤，绝不能在两者之间崩溃时丢失这条消息。把 Saga 与[事务发件箱](../事务发件箱/)搭配使用。
- **关联一切。** 把 Saga ID 放在每一条消息和每一行日志上（参见[关联标识符](../关联标识符/)）；这是跨服务追踪一个 Saga 的唯一方式。
- **根据复杂性选择风格。** 对于由一个团队拥有的三到四个步骤，编舞是可以的。超出这个范围，一个编排器能让流程保持可理解。一个编排式的 Saga 是企业集成中[流程管理器](../流程管理器/)模式的一种特定用法。
- **与相邻的模式区分开来。** [补偿事务](../补偿事务/)描述的是如何撤销一项工作；一个 Saga 是决定何时调用那些撤销的整个序列。一个[路由单](../路由单/)随消息一起传递一个步骤列表，这适合没有中央状态的线性流程，但会让补偿变得更困难。
- **在每一个步骤上测试失败。** 参数化一个测试，让第 1 步失败，然后让第 2 步失败，依此类推，并断言每一个参与者的最终状态。

## 已知应用

- Temporal 和 Cadence 是常被用来实现编排式 Saga 的工作流引擎，由持久化执行来充当 Saga 日志。
- AWS Step Functions 的文档描述了用状态机以及捕获并补偿的分支来实现 Saga。
- 由 Chris Richardson 开发的 Eventuate Tram Sagas 框架为 Java 和 Spring 实现了编排式 Saga。
- NServiceBus 和 MassTransit 提供了 Saga 支持（MassTransit 把它的编排器称为“状态机 Saga”）。
- Axon Framework 为事件驱动的 Java 应用程序提供了 Saga 支持。

## 相关模式

- [补偿事务](../补偿事务/)：一个单一步骤的撤销动作；Saga 组合了许多这样的动作。
- [两阶段提交](../两阶段提交/)：当参与者是自主的时，被 Saga 所取代的那种原子的、加锁的替代方案。
- [事务发件箱](../事务发件箱/)：让每一个 Saga 步骤原子地提交它的状态和它的外发消息。
- [事务收件箱](../事务收件箱/)：让参与者在面对被重新投递的 Saga 命令时是安全的。
- [编排](../编排/)：Saga 的中央协调风格。
- [编舞](../编舞/)：Saga 的事件驱动协调风格。
- [流程管理器](../流程管理器/)：一个编排式 Saga 所建立在其上的消息模式。
- [路由单](../路由单/)：一种更轻量的步骤排序方式，故障处理能力更弱。

## 参考文献与延伸阅读

- Hector Garcia-Molina 和 Kenneth Salem，“Sagas”，*Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data*，1987 年。原始论文。<https://doi.org/10.1145/38713.38742>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年，第 4 章“Managing transactions with sagas”。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Saga”，microservices.io。<https://microservices.io/patterns/data/saga.html>
- Microsoft，“Saga design pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Microsoft，“Compensating Transaction pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年，“Process Manager”。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/ProcessManager.html>
- Pat Helland，“Life beyond Distributed Transactions: an Apostate's Opinion”，Conference on Innovative Data Systems Research（CIDR），2007 年。
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 9 章“Consistency and Consensus”。
- Wikipedia，“Long-running transaction”。<https://en.wikipedia.org/wiki/Long-running_transaction>
- Wikipedia，“Compensating transaction”。<https://en.wikipedia.org/wiki/Compensating_transaction>
