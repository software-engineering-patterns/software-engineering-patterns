---
title: Paxos
slug: paxos
category: distributed-systems
kind: pattern
summary: 在不断递增的选票编号之下运行准备和接受这两个基于法定人数的阶段，让一组服务器在出现崩溃和消息丢失的情况下仍然能就一个单一的值达成一致。
aliases:
  - 单法令 Paxos
  - 议会算法
  - Single-Decree Paxos
  - Synod Algorithm
tags:
  - distributed-systems
  - consensus
  - fault-tolerance
  - quorum
related:
  - 复制日志
  - 法定人数
  - 代时钟
  - 领导者选举
  - 两阶段提交
  - 租约
  - 防护令牌
  - 分布式锁
---
# Paxos

## 概要

Paxos 是一种[共识](https://en.wikipedia.org/wiki/Consensus_(computer_science))算法：即使其中一些服务器崩溃、消息丢失或延迟，并且好几台服务器同时提议不同的值，它也能让一组服务器恰好选定一个值。一个提议者首先在多数接受者那里预订一个带编号的选票（准备），了解它们可能已经接受了的任何值，然后请求多数接受者在这个选票之下接受一个值（接受）。一旦多数接受了，这个值就被永久地选定了。

## 别名

单法令 Paxos（Single-Decree Paxos）、议会算法（Synod algorithm，Lamport 在“The Part-Time Parliament”中为核心协议起的名字）。在一个稳定的领导者之下，为日志的每一个槽位重复运行它，就被称为 Multi-Paxos。

## 意图

在一组不可靠的服务器之间就一个值达成一致，使被选定的值一旦被多数接受，就永远不会丢失或改变，并且只要多数服务器在线并能相互通信，这个组就仍然能够作出决定。

## 问题

你的计费平台每晚运行一个计费作业，而有三台调度服务器可以启动它。每一晚的运行必须恰好由一个工作进程拥有：两个拥有者会让顾客被扣两次款，而没有拥有者则不会向任何人扣款。调度器们必须就“2026-12-11 这次运行的拥有者是 worker-b”达成一致，而且每一台调度器，包括在作出决定时处于休眠状态的那一台，以后都必须得知同一个答案。

简单的方案都会失效。“由 ID 最小的服务器决定”在那台服务器宕机时会失效。“第一条消息获胜”会失效，因为不同的服务器看到消息的顺序是不同的。要求每一台服务器都投票并且必须一致同意，在任何一台服务器不可达时就会失效。多数投票是正确的直觉，但当两个提议者同时运行、各自从相互重叠的服务器那里收集选票、而这些服务器随后又改变了主意时，一次朴素的多数投票仍然可能会出现分裂。

你需要一个协议，在其中相互竞争的提议不可能同时获胜，一个决定能够在任何少数服务器崩溃之后存活下来，而迟到者会被迫采纳已有的决定，而不是覆盖它。

## 背景与制约因素

- **服务器会崩溃并重启。** 每一台服务器都必须在重启之后记住它的承诺，否则它就可能被诱使自相矛盾。
- **消息会丢失、延迟、重复和乱序。** 协议不能依赖时序来保证安全性。
- **好几个提议者可能会同时行动。** 领导者选举本身就是一个共识问题，所以你不能假定只有一个提议者。
- **安全性绝不能被违反。** 选定两个值，哪怕只有一次，也是不可接受的。
- **活性可以被推迟。** [FLP 不可能性结果](https://en.wikipedia.org/wiki/Consensus_(computer_science))证明，在一个完全异步、哪怕只有一个崩溃的系统中，没有任何确定性算法能够保证终止，所以你要接受在竞争之下进展可能会停滞，并使用超时和退避来恢复它。
- **多数是相互重叠的。** 同一个组的任意两个多数至少共享一个成员，而这正是 Paxos 所利用的性质。

## 解决方案

Paxos 有三种角色，在实践中每一台服务器都会同时扮演它们：**提议者**提出值，**接受者**投票，而**学习者**找出被选定的是什么。每一个提议都携带一个唯一的、全序的**选票编号**，通常是一个（轮次, 提议者 ID）对。[代时钟](../代时钟/)是同一个想法。

**第一阶段，准备。** 一个提议者选择一个比它所见过的任何选票都更高的选票，并向接受者们发送 `prepare(b)`。一个尚未承诺过更高选票的接受者会承诺不接受任何低于 `b` 的东西，持久地记录这个承诺，并回复它已经接受过的选票最高的那个值（如果有的话）。

**第二阶段，接受。** 如果多数作出了承诺，提议者就选择它的值：如果任何一个回复中包含一个已经被接受的值，它就必须使用其中选票最高的那个值；只有当没有任何回复包含已接受的值时，它才可以使用它自己的值。它发送 `accept(b, value)`。一个接受者会接受它，除非它在此期间已经承诺了一个更高的选票；它会持久地记录这次接受，并作出回复。

**被选定。** 一旦多数接受了同一个选票，这个值就被选定了。学习者通过从多数那里得到回复，或者通过提议者的告知来发现这一点。

为什么这样做是可行的？假设值 `v` 在选票 5 上被多数选定了。任何一个持有更高选票的提议者都必须从多数那里得到承诺，而那个多数与接受了 `v` 的那个多数是重叠的。所以至少有一个承诺会报告 `v`，而 Lamport 的证明表明，被报告的选票最高的值总是 `v`，这迫使新的提议者再次提议 `v`。相互竞争的提议者可以让彼此重试，但它们无法让这个组选定两个值。

参与者有：

- **提议者**：驱动这两个阶段，并用更高的选票进行重试。
- **接受者**：持久地存储被承诺过的最高选票以及最后接受的（选票, 值）。
- **学习者**：根据多数的接受来确定被选定的值。
- **[法定人数](../法定人数/)**：接受者中的任意一个多数；Flexible Paxos 表明，只有第一阶段和第二阶段的法定人数需要相交。

## 结构

```mermaid
sequenceDiagram
    participant P as Proposer (sched-1)
    participant A1 as Acceptor 1
    participant A2 as Acceptor 2
    participant A3 as Acceptor 3
    P->>A1: prepare(ballot 3.sched-1)
    P->>A2: prepare(ballot 3.sched-1)
    P->>A3: prepare(ballot 3.sched-1)
    A1-->>P: promise, accepted none
    A2-->>P: promise, accepted (2.sched-2, worker-b)
    Note over A3: crashed
    Note over P: majority promised; must propose worker-b
    P->>A1: accept(3.sched-1, worker-b)
    P->>A2: accept(3.sched-1, worker-b)
    A1-->>P: accepted
    A2-->>P: accepted
    Note over P: chosen = worker-b
```

Sched-1 想要 worker-a，但接受者 2 报告说，来自 sched-2 的一个更早的选票已经让 worker-b 在某处被接受了。Sched-1 不知道 worker-b 是否已经被选定，所以它稳妥行事，提议 worker-b。接受者 3 的崩溃并不重要，因为三个中的两个就是多数。

## 示例

这个示例实现了单法令 Paxos，用于选定一次计费运行的拥有者。接受者在回复之前持久化它们的状态；传输被抽象了出来，使它在生产环境中可以是 HTTP 或 gRPC，在测试中则可以是内存中的。

```typescript
interface Ballot { round: number; proposerId: string }

const compareBallots = (a: Ballot, b: Ballot): number =>
  a.round - b.round || a.proposerId.localeCompare(b.proposerId);

interface Accepted<V> { ballot: Ballot; value: V }

type PrepareReply<V> =
  | { ok: true; accepted?: Accepted<V> }
  | { ok: false; promised: Ballot };

type AcceptReply = { ok: true } | { ok: false; promised: Ballot };

interface AcceptorState<V> { promised?: Ballot; accepted?: Accepted<V> }

interface DurableStore<V> {
  load(): Promise<AcceptorState<V>>;
  save(state: AcceptorState<V>): Promise<void>; // must fsync before resolving
}

export class Acceptor<V> {
  private state: AcceptorState<V> = {};
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly store: DurableStore<V>) {}

  async init(): Promise<void> {
    this.state = await this.store.load();
  }

  prepare(ballot: Ballot): Promise<PrepareReply<V>> {
    return this.serialized(async () => {
      const { promised, accepted } = this.state;
      if (promised && compareBallots(ballot, promised) <= 0) return { ok: false, promised };
      this.state = { promised: ballot, accepted };
      await this.store.save(this.state); // a promise forgotten after a crash breaks safety
      return { ok: true, accepted };
    });
  }

  accept(ballot: Ballot, value: V): Promise<AcceptReply> {
    return this.serialized(async () => {
      const { promised } = this.state;
      if (promised && compareBallots(ballot, promised) < 0) return { ok: false, promised };
      this.state = { promised: ballot, accepted: { ballot, value } };
      await this.store.save(this.state);
      return { ok: true };
    });
  }

  // One request at a time, so a save cannot interleave with another check.
  private serialized<T>(work: () => Promise<T>): Promise<T> {
    const result = this.queue.then(work);
    this.queue = result.catch(() => undefined);
    return result;
  }
}

export interface AcceptorClient<V> {
  prepare(ballot: Ballot): Promise<PrepareReply<V>>;
  accept(ballot: Ballot, value: V): Promise<AcceptReply>;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class Proposer<V> {
  private round = 0;

  constructor(
    private readonly id: string,
    private readonly acceptors: AcceptorClient<V>[],
    private readonly maxAttempts = 10,
  ) {}

  private get majority(): number {
    return Math.floor(this.acceptors.length / 2) + 1;
  }

  async propose(myValue: V): Promise<V> {
    for (let attempt = 0; attempt < this.maxAttempts; attempt++) {
      const ballot: Ballot = { round: ++this.round, proposerId: this.id };

      const promises = await this.ask((a) => a.prepare(ballot));
      const granted = promises.filter((r) => r.ok);
      if (granted.length >= this.majority) {
        // Adopt the highest-ballot value any acceptor has already accepted.
        const prior = granted
          .flatMap((r) => (r.ok && r.accepted ? [r.accepted] : []))
          .sort((x, y) => compareBallots(y.ballot, x.ballot))[0];
        const value = prior ? prior.value : myValue;

        const acks = await this.ask((a) => a.accept(ballot, value));
        if (acks.filter((r) => r.ok).length >= this.majority) return value;
        this.observe(acks);
      } else {
        this.observe(promises);
      }
      await sleep(20 + Math.random() * 100 * (attempt + 1)); // randomized backoff breaks duels
    }
    throw new Error(`no value chosen after ${this.maxAttempts} attempts`);
  }

  private async ask<R>(call: (a: AcceptorClient<V>) => Promise<R>): Promise<R[]> {
    const settled = await Promise.allSettled(this.acceptors.map(call));
    return settled.flatMap((s) => (s.status === "fulfilled" ? [s.value] : []));
  }

  private observe(replies: ({ ok: true } | { ok: false; promised: Ballot })[]): void {
    for (const r of replies) if (!r.ok) this.round = Math.max(this.round, r.promised.round);
  }
}
```

两台调度器竞相分配同一次计费运行，各自偏好一个不同的工作进程。无论哪一个先完成，两者都会得知同一个拥有者：

```typescript
interface RunOwner { runDate: string; workerId: string }

const memoryStore = <V>(): DurableStore<V> => {
  let saved: AcceptorState<V> = {};
  return { load: async () => saved, save: async (s) => { saved = structuredClone(s); } };
};

const acceptors = await Promise.all(
  [1, 2, 3].map(async () => {
    const a = new Acceptor<RunOwner>(memoryStore<RunOwner>());
    await a.init();
    return a;
  }),
);

const sched1 = new Proposer<RunOwner>("sched-1", acceptors);
const sched2 = new Proposer<RunOwner>("sched-2", acceptors);

const [seen1, seen2] = await Promise.all([
  sched1.propose({ runDate: "2026-12-11", workerId: "worker-a" }),
  sched2.propose({ runDate: "2026-12-11", workerId: "worker-b" }),
]);
console.log(seen1.workerId === seen2.workerId); // always true
```

在一个真实的部署中，你会按照运行日期为接受者的状态设置键（每一个决定一个 Paxos 实例），给每一次远程调用添加一个[超时](../超时/)，并让获胜者在接触计费系统时把选票用作一个[防护令牌](../防护令牌/)。

## 何时使用

- 一组服务器必须就一个无法撤销的事实达成一致：一个领导者、一个锁的拥有者、一个配置版本、日志中的下一个条目。
- 安全性必须在任意的消息延迟和服务器崩溃之下都成立，并且你可以运行至少三个接受者。
- 你正在构建一个协调服务、一个元数据存储或者一个复制数据库，在其中由 Multi-Paxos 或它的某个近亲为日志排序。
- 你需要在多个副本之间对单个键实现比较并设置（compare-and-set）的语义，就像在轻量级事务中那样。

## 何时不使用

- 一个现有的协调服务（etcd、ZooKeeper、Consul）或者一个支持条件写入的数据库已经给了你所需要的一致性。使用它，而不是自己实现共识。
- 你需要的是一整条有序的日志，而不是一个值。使用一个建立在 Raft 或 Multi-Paxos 之上的[复制日志](../复制日志/)；为每一个条目运行独立的单法令实例是很慢的。
- 每一个参与者都必须同意一项变更，例如在跨数据库提交一个事务时。那是原子提交，是[两阶段提交](../两阶段提交/)的职责；Paxos 只需要一个多数，会让一个持异议的参与者被投票否决。
- 节点可能会撒谎或被攻破。Paxos 容忍的是崩溃，而不是[拜占庭故障](https://en.wikipedia.org/wiki/Byzantine_fault)；你需要一个拜占庭容错协议。
- 最终一致就足够好了。[流言传播](../流言传播/)或者一个 CRDT 要便宜得多。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在崩溃、丢失、延迟和乱序之下被证明是安全的 | 难以理解，并且很容易在实现中出现微妙的错误 |
| 容忍任何少数接受者的故障 | 在其基本形式中，每一个决定需要两次往返 |
| 安全性不需要一个固定的领导者 | 如果没有退避或一个领导者，相互决斗的提议者可能会无限期地拖延进展 |
| 可以推广到日志（Multi-Paxos）、灵活的法定人数以及快速路径 | 论文把日志管理、成员变更和快照留给了实现者 |
| 支撑着被广泛部署的生产系统 | 每一次接受者的写入都必须是持久的，这增加了磁盘延迟 |

核心矛盾在于安全性与活性之间。Paxos 从不在安全性上妥协：无论消息被如何延迟，都绝不会选定两个值。代价是，当提议者们不断地相互抢占时，它无法承诺一定会完成。实际的系统解决这个问题的方式是选举一个特殊的提议者（一个持有[租约](../租约/)的领导者），这在常见的情况下会把 Paxos 变成一个快速的、只需一次往返的协议，并且只在领导权发生变化时才退回到完整的两阶段轮次。

## 实现要点

- **在回复之前进行持久化。** 一个在重启之后忘记了一项承诺的接受者可能会破坏安全性。这是最常见的实现错误。
- **让选票是唯一的。** 在选票中包含提议者 ID，使两个提议者永远不会使用同一个编号。
- **随机地退避。** 两个不断相互抢占的提议者是典型的活锁；随机化的延迟或者一个领导者可以解决它。
- **对日志使用 Multi-Paxos。** 一个稳定的领导者为所有将来的槽位只运行一次第一阶段，之后只发出第二阶段的消息，每一个条目一次往返。
- **高效地学习。** 接受者可以直接通知学习者，或者提议者可以在第二阶段之后广播被选定的值。
- **阅读工程方面的记述。** “Paxos Made Live”描述了 Google 为了构建 Chubby 而不得不添加的东西：磁盘损坏处理、主节点租约、组成员关系以及大量的测试。
- **优先使用一个库或服务。** 除非共识就是你的产品，否则就使用 etcd、ZooKeeper 或一个经过充分测试的库，把你的精力花在应用上。

## 已知应用

- Google 的 Chubby 锁服务使用 Multi-Paxos 来复制它的数据库，正如 Burrows 2006 年的论文以及“Paxos Made Live”中所描述的那样。
- Google Spanner 用一个 Paxos 组来复制每一个数据分片。
- Apache Cassandra 用一个基于 Paxos 的协议实现了轻量级事务（比较并设置）。
- Ceph 的监视器使用 Paxos 就集群映射达成一致。
- Raft、Zab（ZooKeeper）和视图戳复制（Viewstamped Replication）用密切相关的设计解决了同一个问题。

## 相关模式

- [复制日志](../复制日志/)：为每一个日志条目运行一次共识；Multi-Paxos 和 Raft 是它通常的引擎。
- [法定人数](../法定人数/)：让 Paxos 变得安全的相互重叠的多数。
- [代时钟](../代时钟/)：Paxos 称之为选票的那个单调递增的编号。
- [领导者选举](../领导者选举/)：可以建立在 Paxos 之上，而 Multi-Paxos 使用一个领导者来跳过第一阶段。
- [两阶段提交](../两阶段提交/)：原子提交需要一致同意；Paxos 需要的是一个多数。Paxos Commit 把两者结合了起来。
- [租约](../租约/)：给予一个 Paxos 领导者在有限时间内单独行动的权利，以实现快速读取并减少决斗。
- [防护令牌](../防护令牌/)：被选定的选票保护下游资源免受一个被废黜的提议者的影响。
- [分布式锁](../分布式锁/)：一种常见的应用，其正确性依赖于底层的共识。

## 参考文献与延伸阅读

- Leslie Lamport，“The Part-Time Parliament”，载于 *ACM Transactions on Computer Systems*，1998 年。最初的论文。<https://doi.org/10.1145/279227.279229>
- Leslie Lamport，“Paxos Made Simple”，载于 *ACM SIGACT News*，2001 年。简短的、用平实语言写成的版本。<https://lamport.azurewebsites.net/pubs/paxos-simple.pdf>
- Tushar Chandra、Robert Griesemer 和 Joshua Redstone，“Paxos Made Live: An Engineering Perspective”，载于 *Proceedings of the 26th ACM Symposium on Principles of Distributed Computing*（PODC），2007 年。<https://doi.org/10.1145/1281100.1281103>
- Mike Burrows，“The Chubby Lock Service for Loosely-Coupled Distributed Systems”，载于 *OSDI*，2006 年。<https://www.usenix.org/legacy/event/osdi06/tech/burrows.html>
- Heidi Howard、Dahlia Malkhi 和 Alexander Spiegelman，“Flexible Paxos: Quorum Intersection Revisited”，2016 年。<https://arxiv.org/abs/1608.06696>
- Michael J. Fischer、Nancy A. Lynch 和 Michael S. Paterson，“Impossibility of Distributed Consensus with One Faulty Process”，载于 *Journal of the ACM*，1985 年。<https://doi.org/10.1145/3149.214121>
- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。其中包括 Paxos 模式。<https://martinfowler.com/articles/patterns-of-distributed-systems/paxos.html>
- Wikipedia，“Paxos (computer science)”。<https://en.wikipedia.org/wiki/Paxos_(computer_science)>
