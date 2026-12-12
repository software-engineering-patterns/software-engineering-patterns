---
title: 两阶段提交
slug: 两阶段提交
category: distributed-systems
kind: pattern
summary: 让一个跨越好几个资源的事务具有原子性：先要求每一个参与者做好准备并作出承诺，然后只有在每一个参与者都说“是”的情况下，才告诉它们全部提交。
aliases:
  - 2PC
  - 原子提交协议
  - Atomic Commitment Protocol
tags:
  - distributed-systems
  - transactions
  - atomicity
  - consistency
related:
  - saga-模式
  - 补偿事务
  - 事务发件箱
  - 预写日志
  - paxos
  - 幂等键
  - 超时
  - 分布式锁
---
# 两阶段提交

## 概要

两阶段提交（2PC）让好几个独立的资源，例如两个数据库，或者一个数据库和一个消息代理，原子地提交一个事务：要么每一个参与者都应用这个变更，要么一个都不应用。一个协调者首先要求每一个参与者做好准备，这意味着让变更变得持久但尚不可见，并承诺在被要求时提交。只有当每一个参与者都投了赞成票时，协调者才会记录一个提交决定，并告诉每一个参与者完成。

## 别名

2PC、原子提交协议（atomic commitment protocol）。X/Open XA 标准是它最普遍的接口，所以许多开发人员把它称为“XA 事务”。

## 意图

在多个各自控制着自己的数据的参与者之间保证[原子提交](https://en.wikipedia.org/wiki/Atomic_commit)，使任何时刻的一次故障都会让系统要么完全提交，要么完全回滚，绝不会一半一半。

## 问题

一个订单服务把一行订单写入它的订单数据库，并在一个单独的库存数据库中扣减库存。两者都必须发生，或者都不发生。如果服务提交了订单，然后在更新库存之前崩溃了，你就卖出了可能并没有的库存。如果它先更新了库存，然后订单插入失败了，你就有了永远不会有人发货的幽灵预留。

每一个数据库都乐于提供一个本地事务。问题在于两次提交之间的空隙。你无法在完全相同的时刻提交两者，而任何进程、网络链路或磁盘都可能在那个空隙中发生故障。更加努力地尝试（重试第二次提交、增加一个清理作业）会缩小这个窗口，但无法关闭它，而每一个清理作业都是一个滋生缺陷的新地方。

你想要的是一种方式：让每一个参与者都进入一个仍然可以向任何一方发展、但已经保证自己不会提交失败的状态，然后做出一个单一的、持久的、每个人都会遵循的决定。

## 背景与制约因素

- **每一个资源都强制执行它自己的原子性。** 一个数据库可以回滚它自己的变更，但对另一个数据库的状态一无所知。
- **任何参与者都可以否决。** 一次约束违反、一次死锁或者一块满了的磁盘都可能让一个参与者无法提交。
- **故障发生在步骤之间。** 崩溃和网络分区可能发生在一些参与者已经采取行动、而另一些参与者尚未采取行动的时候。
- **锁是昂贵的。** 在等待其他系统的同时持有行锁会阻塞并发的事务。
- **恢复必须是自动的。** 在一次崩溃之后，一个参与者必须能够在没有人工干预的情况下查明决定是什么。
- **可用性与一致性相互竞争。** 一个等待每一个参与者的协议，在任何一个参与者无法访问时都会停止推进。

## 解决方案

引入一个**协调者**（也称为事务管理器），并把提交拆分为两个阶段。

**第一阶段，准备（投票）。** 协调者向每一个参与者发送 `prepare`。每一个参与者完成所有可能失败的工作：它检查约束、获取锁，并把变更和一条“已准备”记录写入它的[预写日志](../预写日志/)。如果这一切成功了，它就投赞成票，这是一个承诺：从现在开始，如果被告知提交，它就会提交，即使在一次崩溃之后也是如此。如果有任何事情失败了，它就投反对票并回滚。

**决定。** 如果每一票都是赞成票，协调者就为这个事务持久地记录“提交”。如果有任何一票是反对票，或者一个参与者没有在一个[超时](../超时/)之内作答，它就记录“中止”。写入这条记录的那一刻就是事务提交的时刻；在它之前的一切都仍然可以撤销。

**第二阶段，提交或中止（完成）。** 协调者把决定发送给每一个参与者，并不断重发，直到每一个参与者都确认为止。参与者应用或丢弃它们已准备的变更、释放锁并进行确认。当所有参与者都确认之后，协调者就可以忘掉这个事务了。

参与者有：

- **协调者**：驱动协议，保存一份持久的决定日志，并在一次崩溃之后重新推动决定。
- **参与者（资源管理器）**：能够准备、提交和中止一个由全局事务 ID 标识的事务的数据库、代理或服务。
- **事务日志**：关于已准备状态（在参与者上）和决定（在协调者上）的持久记录。
- **应用程序**：启动全局事务，对每一个参与者执行工作，并要求协调者提交。

薄弱之处在于一个参与者投了赞成票之后、听到决定之前的那个窗口。在那个窗口中，它处于**不确定**状态：它不能自行提交（别人可能投了反对票），也不能自行中止（协调者可能已经记录了提交）。如果协调者宕机了，参与者就必须持有着它的锁等待。这就是为什么 2PC 被称为一个[阻塞](https://en.wikipedia.org/wiki/Blocking_(computing))协议。

## 结构

```mermaid
sequenceDiagram
    participant App as Order service
    participant C as Coordinator
    participant O as Orders DB
    participant I as Inventory DB
    App->>C: commit(tx-81)
    C->>O: prepare(tx-81)
    C->>I: prepare(tx-81)
    O-->>C: yes (prepared, locks held)
    I-->>C: yes (prepared, locks held)
    Note over C: durably log COMMIT tx-81
    C->>O: commit(tx-81)
    C->>I: commit(tx-81)
    O-->>C: ack
    I-->>C: ack
    Note over C: forget tx-81
```

应用程序已经在每一个参与者的本地事务中完成了它的写入，并用 `tx-81` 进行了标记。第一阶段把每一个这样的本地事务变成一个持久的、已准备的状态。协调者的日志写入就是提交点。第二阶段只是投递一个再也无法改变的决定，这就是为什么它会被一直重试直到成功。

## 示例

真实的系统通常依赖于一个数据库驱动或事务管理器中的 XA 支持。下面的示例展示了协议本身，当你集成那些只暴露准备、提交和中止操作的参与者时，这会有所帮助，例如两个使用 `PREPARE TRANSACTION` 的 PostgreSQL 数据库。

```typescript
type TxId = string;
type Decision = "commit" | "abort";

interface Participant {
  readonly name: string;
  prepare(txId: TxId): Promise<boolean>; // true = vote yes, durably prepared
  commit(txId: TxId): Promise<void>;     // must be idempotent
  abort(txId: TxId): Promise<void>;      // must be idempotent
}

interface DecisionLog {
  record(txId: TxId, decision: Decision, participants: string[]): Promise<void>;
  markDone(txId: TxId): Promise<void>;
  pending(): Promise<{ txId: TxId; decision: Decision; participants: string[] }[]>;
}

const withTimeout = <T>(work: Promise<T>, ms: number): Promise<T> =>
  Promise.race([
    work,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms)),
  ]);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class TwoPhaseCoordinator {
  constructor(
    private readonly participants: ReadonlyMap<string, Participant>,
    private readonly log: DecisionLog,
    private readonly prepareTimeoutMs = 5_000,
  ) {}

  async commit(txId: TxId, names: string[]): Promise<Decision> {
    const votes = await Promise.allSettled(
      names.map((n) => withTimeout(this.participant(n).prepare(txId), this.prepareTimeoutMs)),
    );
    const allYes = votes.every((v) => v.status === "fulfilled" && v.value);
    const decision: Decision = allYes ? "commit" : "abort";

    // The commit point: once this write is durable, the outcome is fixed.
    await this.log.record(txId, decision, names);
    await this.complete(txId, decision, names);
    return decision;
  }

  // Run on startup: finish every transaction that was decided but not fully delivered.
  async recover(): Promise<void> {
    for (const { txId, decision, participants } of await this.log.pending()) {
      await this.complete(txId, decision, participants);
    }
  }

  private async complete(txId: TxId, decision: Decision, names: string[]): Promise<void> {
    await Promise.all(names.map((n) => this.deliver(this.participant(n), txId, decision)));
    await this.log.markDone(txId);
  }

  private async deliver(p: Participant, txId: TxId, decision: Decision): Promise<void> {
    for (let attempt = 0; ; attempt++) {
      try {
        await (decision === "commit" ? p.commit(txId) : p.abort(txId));
        return;
      } catch (error) {
        // Phase 2 cannot give up: the decision is final. Back off and try again.
        console.warn(`${decision} ${txId} on ${p.name} failed (attempt ${attempt + 1})`, error);
        await sleep(Math.min(30_000, 200 * 2 ** attempt));
      }
    }
  }

  private participant(name: string): Participant {
    const p = this.participants.get(name);
    if (!p) throw new Error(`unknown participant ${name}`);
    return p;
  }
}
```

一个由 PostgreSQL 支撑的参与者可以直接映射到协议上。应用程序首先在一个专用的连接上、在 `BEGIN` 之内完成它的写入，然后由协调者推动其余的部分：

```typescript
interface SqlConnection { query(sql: string, params?: unknown[]): Promise<{ rowCount: number }> }

class PostgresParticipant implements Participant {
  constructor(readonly name: string, private readonly db: SqlConnection) {}

  async prepare(txId: TxId): Promise<boolean> {
    try {
      await this.db.query(`PREPARE TRANSACTION '${txId}'`); // txId is generated by us, never user input
      return true;
    } catch {
      return false; // PostgreSQL has already rolled the transaction back
    }
  }

  async commit(txId: TxId): Promise<void> {
    await this.ignoreMissing(`COMMIT PREPARED '${txId}'`);
  }

  async abort(txId: TxId): Promise<void> {
    await this.ignoreMissing(`ROLLBACK PREPARED '${txId}'`);
  }

  // A retried commit after a lost ack finds nothing to do; treat that as success.
  private async ignoreMissing(sql: string): Promise<void> {
    try {
      await this.db.query(sql);
    } catch (error) {
      if ((error as { code?: string }).code !== "42704") throw error; // undefined_object
    }
  }
}

// Usage inside the order service
async function placeOrder(orderId: string, sku: string, qty: number, orders: SqlConnection, inventory: SqlConnection) {
  const txId = `order-${orderId}`;
  await orders.query("BEGIN");
  await inventory.query("BEGIN");
  try {
    await orders.query("INSERT INTO orders (id, sku, qty) VALUES ($1, $2, $3)", [orderId, sku, qty]);
    const { rowCount } = await inventory.query(
      "UPDATE stock SET on_hand = on_hand - $2 WHERE sku = $1 AND on_hand >= $2", [sku, qty]);
    if (rowCount === 0) throw new Error("insufficient stock");
  } catch (error) {
    await Promise.all([orders.query("ROLLBACK"), inventory.query("ROLLBACK")]);
    throw error;
  }
  return coordinator.commit(txId, ["orders", "inventory"]);
}

declare const coordinator: TwoPhaseCoordinator;
```

有两个细节承载着正确性。协调者在发送第二阶段之前写入它的决定，并在启动时重放待处理的决定，所以一次协调者崩溃不会让参与者得到相互冲突的结果。而提交和中止是[幂等的](https://en.wikipedia.org/wiki/Idempotence)，所以在一次确认丢失之后重新投递一个决定是安全的。

## 何时使用

- 一个单一的业务操作必须原子地更新好几个事务性资源，而一个对其他人可见的中间状态是不可接受的。
- 所有的参与者都在你的控制之下，在一个可靠的网络上彼此靠近，并且支持准备、提交和中止（XA 数据库、PostgreSQL 预备事务、事务性代理）。
- 事务很短，所以在两次往返期间持有锁是可以容忍的。
- 你在构建一个分布式数据库的内部机制，其中每一个分片本身就是一个容错的复制组，而协调者的状态也被复制了。

## 何时不使用

- 参与者是由不同团队拥有的独立服务，或者第三方 API。它们很少支持准备，而把它们的可用性耦合在一起是一笔糟糕的交易。使用一个带有[补偿事务](../补偿事务/)步骤的 [Saga 模式](../saga-模式/)。
- 你只需要更新一个数据库并发布一个事件。一个[事务发件箱](../事务发件箱/)用一个本地事务就能为你带来原子性。
- 事务是长时间运行的（几分钟、人工审批）。持有锁那么长时间会让系统冻结。
- 高可用性比即时一致性更重要。一个无法访问的参与者会阻塞它所参与的每一个事务。
- 你需要节点在存在故障的情况下就一个值达成一致，而不是一致地接受一个变更。那是共识，是 [Paxos](../paxos/) 的工作。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 跨独立资源的强原子性 | 阻塞：处于不确定状态的参与者会持有锁，直到协调者恢复 |
| 应用程序代码看起来就像普通的事务 | 每次提交至少两次往返和好几次强制日志写入 |
| 有完善的标准（XA），并得到成熟数据库的支持 | 吞吐量受限于最慢的参与者 |
| 基于持久日志的清晰恢复语义 | 可用性是每一个参与者的可用性的乘积 |
| 无需编写或测试补偿逻辑 | 运维人员做出的启发式决定可能会破坏原子性 |

核心矛盾在于原子性与可用性之间。2PC 通过让每一个参与者都等待其他每一个参与者以及协调者，为你带来全有或全无的结果。在一个数据中心之内、在一个团队的数据库之间，这常常是一笔好交易。跨越服务、组织或区域时，耦合和阻塞的代价通常超过了一致性的价值，而那些接受暂时不一致的模式，例如 Saga 和发件箱，会胜出。

## 实现要点

- **先记录，再发送。** 协调者的决定必须在任何参与者听到它之前就是持久的。参与者必须在投赞成票之前持久地记录“已准备”。
- **让第二阶段幂等并且锲而不舍。** 决定会一直被重试直到得到确认；参与者必须把一次重复的提交或中止当作一个空操作。一个[幂等键](../幂等键/)风格的事务 ID 让这一点变得自然。
- **假定中止。** 如果协调者没有一个事务的记录，答案就是中止。这项来自 R* 系统的优化让协调者可以跳过记录中止。
- **留意孤立的已准备事务。** 一个其协调者已经消失的已准备事务会永远持有锁。监控它们（PostgreSQL 在 `pg_prepared_xacts` 中列出它们），并准备一份运行手册。
- **避免启发式的结果。** 有些事务管理器允许一位运维人员强制一个处于不确定状态的事务提交或中止。如果猜错了，这会破坏原子性；只有在完全了解协调者日志的情况下才使用它。
- **让协调者具备容错能力。** 协调者是阻塞的单一点。分布式数据库用共识来复制它的状态；Gray 和 Lamport 的 Paxos Commit 则完全消除了阻塞窗口。
- **三阶段提交在实践中并不是一个解决办法。** [三阶段提交](https://en.wikipedia.org/wiki/Three-phase_commit_protocol)只有在真实网络会违反的那些假设（有界的延迟、没有分区）之下才能避免阻塞。

## 已知应用

- X/Open XA 规范，由 Java 的 JTA 事务管理器以及 Microsoft 分布式事务协调器（MSDTC）实现。
- PostgreSQL 通过 `PREPARE TRANSACTION`、`COMMIT PREPARED` 和 `ROLLBACK PREPARED` 直接暴露参与者操作；MySQL 提供了 `XA` 语句。
- Google Spanner 为跨越分片的事务在 Paxos 复制的组之间运行两阶段提交。
- Apache Kafka 的事务在一个两阶段方案中使用一个事务协调者和提交标记，使跨分区的写入具有原子性。
- CockroachDB 在 Raft 复制的范围之上使用一种两阶段提交的变体（并行提交）。

## 相关模式

- [Saga 模式](../saga-模式/)：把一个长事务拆分为带有补偿的本地步骤；为了避免阻塞而放弃了隔离性和原子性。
- [补偿事务](../补偿事务/)：一个 Saga 运行的撤销步骤，取代了 2PC 的回滚。
- [事务发件箱](../事务发件箱/)：通过在同一个本地事务中写入消息，避免了一个数据库与一个代理之间的 2PC。
- [预写日志](../预写日志/)：参与者和协调者让已准备状态和决定变得持久的方式。
- [Paxos](../paxos/)：共识容忍少数节点的故障；2PC 需要全体一致。它们在 Paxos Commit 和 Spanner 中结合在一起。
- [幂等键](../幂等键/)：让被重试的第二阶段消息变得安全。
- [超时](../超时/)：在第一阶段把一个沉默的参与者变成一张中止票。
- [分布式锁](../分布式锁/)：已准备的参与者实际上在代表一个远程协调者持有锁，带有类似的活性风险。

## 参考文献与延伸阅读

- Jim Gray，“Notes on Data Base Operating Systems”，载于 *Operating Systems: An Advanced Course*，Lecture Notes in Computer Science 60，Springer，1978 年。两阶段提交的经典描述。<https://doi.org/10.1007/3-540-08755-9_9>
- Jim Gray 和 Andreas Reuter，*Transaction Processing: Concepts and Techniques*，Morgan Kaufmann，1992 年。
- Jim Gray 和 Leslie Lamport，“Consensus on Transaction Commit”，*ACM Transactions on Database Systems*，2006 年。<https://doi.org/10.1145/1132863.1132867>
- C. Mohan、Bruce Lindsay 和 Ron Obermarck，“Transaction Management in the R* Distributed Database Management System”，*ACM Transactions on Database Systems*，1986 年。引入了假定中止和假定提交。<https://doi.org/10.1145/7239.7266>
- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。包含 Two-Phase Commit 模式。<https://martinfowler.com/articles/patterns-of-distributed-systems/two-phase-commit.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 9 章“Consistency and Consensus”。<https://dataintensive.net/>
- PostgreSQL 文档，“PREPARE TRANSACTION”。<https://www.postgresql.org/docs/current/sql-prepare-transaction.html>
- Chris Richardson，“Pattern: Saga”，microservices.io。<https://microservices.io/patterns/data/saga.html>
- Wikipedia，“Two-phase commit protocol”。<https://en.wikipedia.org/wiki/Two-phase_commit_protocol>
