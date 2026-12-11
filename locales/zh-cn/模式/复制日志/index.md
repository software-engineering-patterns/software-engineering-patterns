---
title: 复制日志
slug: 复制日志
category: distributed-systems
kind: pattern
summary: 让一个领导者把每一个变更追加到一个日志中、把它复制给追随者，并只在一个多数存储了一个条目之后才应用它，以此让好几台服务器保持同步。
aliases:
  - 状态机复制
  - 共识日志
  - State Machine Replication
  - Consensus Log
tags:
  - distributed-systems
  - replication
  - consensus
  - fault-tolerance
  - raft
related:
  - 预写日志
  - 领导者与追随者
  - 法定人数
  - 高水位标记
  - 代时钟
  - paxos
  - 单一更新队列
  - 领导者选举
---
# 复制日志

## 概要

复制日志通过让一组服务器都以相同的顺序执行相同的命令，来让它们保持一致。一个领导者把每一条命令追加到它的日志中，把新的条目发送给追随者，并在一个多数持久地存储了一个条目之后把它标记为已提交。然后，每一台服务器都按照日志顺序，把已提交的条目应用到它自己的状态副本上。因为日志在所有地方都是相同的，所以状态在所有地方都是相同的，而这个组可以挺过任何少数服务器的丢失。

## 别名

状态机复制（State Machine Replication）、共识日志（Consensus Log）。Raft、Multi-Paxos、Zab 和 Viewstamped Replication 是实现它的著名协议。

## 意图

通过在好几台服务器之间复制一个有状态服务的状态，并采用一个单一的、达成一致的更新顺序，来让这个服务具备容错能力，使客户端即使在一些服务器崩溃或被分区隔开时，也能看到一个一致的服务。

## 问题

你的调度平台把关于哪些作业在哪些工作者上运行的权威列表保存在一个小型的元数据存储中。它绝不能丢失一次分配，也绝不能把同一个作业交给两个工作者。在一台服务器上运行它，会让它成为一个单点故障。在三台服务器上以异步的主到从复制方式运行它，意味着一次故障转移可能会丢失最后几秒钟的写入，而两台都认为自己是主节点的服务器可能会接受相互冲突的分配。

更深层次的问题是排序。如果服务器 A 先应用了“把作业 7 分配给工作者 X”，然后应用了“工作者 X 被排空，移走它的作业”，而服务器 B 以相反的顺序收到了它们，它们最终就会处于不同的状态，而没有任何东西告诉你哪一个是对的。你需要每一台服务器都应用完全相同的更新序列，并且你需要一条规则来决定一个更新何时可以安全地据以行动，这条规则在任何一台服务器死掉之后仍然成立。

## 背景与制约因素

- **确定性的状态需要一个达成一致的顺序。** 以相同的顺序应用相同命令的两个副本最终会处于相同的状态；任何重新排序都会破坏这一点。
- **持久性必须挺过崩溃。** 一次已确认的写入不能因为丢失了一块磁盘或一台服务器就消失。
- **推进必须挺过故障。** 在少数服务器宕机的时候，服务应当继续接受写入。
- **网络会分区。** 两个彼此看不见的组绝不能都接受写入。
- **延迟很重要。** 每一次写入都要等待好几台机器上的网络往返和磁盘刷写。
- **日志会永远增长。** 没有压缩，重启和追赶的时间就会无限增长。

## 解决方案

把每台服务器上的一个[预写日志](../预写日志/)与[领导者与追随者](../领导者与追随者/)以及一个多数[法定人数](../法定人数/)结合起来：

1. **每个任期一个领导者。** 服务器为一个编号的任期（一个[代时钟](../代时钟/)）选举一个领导者。只有领导者才会追加新的条目，所以只有一个顺序的来源。
2. **先在本地追加，再复制。** 领导者用当前的任期和下一个索引把客户端的命令写入它自己的日志，然后在一个追加请求中把它发送给追随者，这个请求还会指明紧挨在它之前的那个条目的索引和任期。
3. **一致性检查。** 只有当一个追随者自己的日志在那个前一个索引处有一个任期相同的条目时，它才会接受这次追加。如果没有，它就拒绝，而领导者会一次后退一个条目（或者借助提示更快地后退），直到它们匹配，然后覆盖追随者那个分歧的后缀。这保证了如果两个日志在一个条目上达成一致，它们在它之前的一切上也都达成一致。
4. **在多数上提交。** 一旦一个多数的服务器（包括领导者）持久地存储了一个条目，领导者就通过推进它的提交索引，即[高水位标记](../高水位标记/)，把它标记为已提交。它会在之后的消息中把新的提交索引发送给追随者。
5. **按顺序应用。** 每一台服务器都按照索引顺序，一个接一个地把已提交的条目应用到它的[状态机](https://en.wikipedia.org/wiki/State_machine_replication)上。领导者在应用之后回复客户端。
6. **安全的选举。** 一台服务器只会投票给一个日志至少和它自己的日志一样新的候选者。由于任意两个多数都会重叠，一个新的领导者总是持有每一个已提交的条目。

参与者有：

- **日志**：一个有序的、持久的条目序列，每一个条目都带有一个索引、一个任期和一条命令。
- **领导者**：接受客户端命令，复制条目，并追踪每一个追随者的进度。
- **追随者**：存储条目，检查一致性，并应用已提交的条目。
- **提交索引（高水位标记）**：已知被存储在一个多数上的最高索引。
- **状态机**：确定性的应用逻辑，例如一个键值映射或者作业分配表。

## 结构

```mermaid
sequenceDiagram
    participant Client
    participant L as Leader (term 4)
    participant F1 as Follower 1
    participant F2 as Follower 2
    Client->>L: assign job-7 to worker-x
    Note over L: append index 52, term 4
    L->>F1: append [52] prev=(51, term 4), commit=51
    L->>F2: append [52] prev=(51, term 4), commit=51
    F1-->>L: ok, matched 52
    Note over L: 2 of 3 have 52, commitIndex = 52, apply
    L-->>Client: done
    F2-->>L: ok, matched 52
    L->>F1: heartbeat, commit=52
    L->>F2: heartbeat, commit=52
    Note over F1,F2: apply index 52
```

领导者并不等待每一个追随者，只等待一个多数。追随者 2 迟到的确认对提交毫无影响。追随者在下一条消息中得知提交索引，并应用到那里为止。

## 示例

示例展示了作业分配存储的一个 Raft 风格日志的复制核心：追随者的一致性检查、领导者的多数提交，以及按顺序的应用。为了保持可读性，领导者选举、任期和投票的持久化以及快照都被省略了；实现要点涵盖了它们。

```typescript
interface LogEntry<C> { index: number; term: number; command: C }

interface AppendRequest<C> {
  term: number;
  leaderId: string;
  prevIndex: number;
  prevTerm: number;
  entries: LogEntry<C>[];
  leaderCommit: number;
}

interface AppendResponse { term: number; success: boolean; matchIndex: number }

interface StateMachine<C> { apply(command: C): void }

class ReplicaLog<C> {
  readonly entries: LogEntry<C>[] = []; // entries[i] has index i + 1
  commitIndex = 0;
  private lastApplied = 0;

  constructor(private readonly machine: StateMachine<C>) {}

  get lastIndex(): number { return this.entries.length; }
  termAt(index: number): number { return index === 0 ? 0 : (this.entries[index - 1]?.term ?? -1); }

  append(entry: LogEntry<C>): void { this.entries.push(entry); } // real code: fsync before acknowledging

  truncateFrom(index: number): void { this.entries.length = index - 1; }

  advanceCommit(to: number): void {
    this.commitIndex = Math.max(this.commitIndex, Math.min(to, this.lastIndex));
    while (this.lastApplied < this.commitIndex) {
      this.lastApplied++;
      this.machine.apply(this.entries[this.lastApplied - 1]!.command);
    }
  }
}

export class Follower<C> {
  currentTerm = 0;
  constructor(readonly log: ReplicaLog<C>) {}

  handleAppend(req: AppendRequest<C>): AppendResponse {
    if (req.term < this.currentTerm) return { term: this.currentTerm, success: false, matchIndex: 0 };
    this.currentTerm = req.term;

    if (this.log.termAt(req.prevIndex) !== req.prevTerm) {
      return { term: this.currentTerm, success: false, matchIndex: 0 }; // leader will back up
    }
    for (const entry of req.entries) {
      if (this.log.termAt(entry.index) !== entry.term) {
        if (entry.index <= this.log.lastIndex) this.log.truncateFrom(entry.index); // drop divergent suffix
        this.log.append(entry);
      }
    }
    const matchIndex = req.prevIndex + req.entries.length;
    this.log.advanceCommit(Math.min(req.leaderCommit, matchIndex));
    return { term: this.currentTerm, success: true, matchIndex };
  }
}

type Send<C> = (peer: string, req: AppendRequest<C>) => Promise<AppendResponse>;

export class Leader<C> {
  private readonly nextIndex = new Map<string, number>();
  private readonly matchIndex = new Map<string, number>();

  constructor(
    readonly id: string,
    readonly term: number,
    private readonly log: ReplicaLog<C>,
    private readonly peers: string[],
    private readonly send: Send<C>,
  ) {
    for (const p of peers) { this.nextIndex.set(p, log.lastIndex + 1); this.matchIndex.set(p, 0); }
  }

  async propose(command: C): Promise<number> {
    const index = this.log.lastIndex + 1;
    this.log.append({ index, term: this.term, command });
    await Promise.allSettled(this.peers.map((p) => this.replicateTo(p)));
    if (this.log.commitIndex < index) throw new Error(`entry ${index} not committed; no majority reachable`);
    return index;
  }

  async replicateTo(peer: string): Promise<void> {
    for (;;) {
      const next = this.nextIndex.get(peer)!;
      const req: AppendRequest<C> = {
        term: this.term, leaderId: this.id,
        prevIndex: next - 1, prevTerm: this.log.termAt(next - 1),
        entries: this.log.entries.slice(next - 1),
        leaderCommit: this.log.commitIndex,
      };
      const res = await this.send(peer, req);
      if (res.term > this.term) throw new Error("newer term seen; stepping down");
      if (res.success) {
        this.matchIndex.set(peer, res.matchIndex);
        this.nextIndex.set(peer, res.matchIndex + 1);
        this.updateCommitIndex();
        return;
      }
      this.nextIndex.set(peer, Math.max(1, next - 1)); // walk back to the last matching entry
    }
  }

  private updateCommitIndex(): void {
    const acked = [this.log.lastIndex, ...this.matchIndex.values()].sort((a, b) => b - a);
    const majorityIndex = acked[Math.floor((this.peers.length + 1) / 2)]!;
    // Only entries from the current term are committed by counting replicas.
    if (majorityIndex > this.log.commitIndex && this.log.termAt(majorityIndex) === this.term) {
      this.log.advanceCommit(majorityIndex);
    }
  }
}
```

作业分配的状态机是普通的、确定性的代码。把三个进程内的副本连接起来，展示了这个流程：

```typescript
type JobCommand =
  | { type: "assign"; jobId: string; workerId: string }
  | { type: "drain"; workerId: string };

class JobAssignments implements StateMachine<JobCommand> {
  readonly byJob = new Map<string, string>();
  apply(cmd: JobCommand): void {
    if (cmd.type === "assign") this.byJob.set(cmd.jobId, cmd.workerId);
    else for (const [job, worker] of this.byJob) if (worker === cmd.workerId) this.byJob.delete(job);
  }
}

const followers = new Map([
  ["sched-2", new Follower(new ReplicaLog(new JobAssignments()))],
  ["sched-3", new Follower(new ReplicaLog(new JobAssignments()))],
]);
const leaderState = new JobAssignments();
const leader = new Leader<JobCommand>("sched-1", 1, new ReplicaLog(leaderState), [...followers.keys()],
  async (peer, req) => followers.get(peer)!.handleAppend(req));

await leader.propose({ type: "assign", jobId: "nightly-billing", workerId: "worker-x" });
await leader.propose({ type: "drain", workerId: "worker-x" });
console.log(leaderState.byJob.size); // 0 on the leader, and on each follower after the next append
```

检查 `termAt(majorityIndex) === this.term` 很微妙，也至关重要：Raft 的论文表明，一个对来自一个更早任期的条目的副本进行计数的领导者，可能会提交一个之后的领导者会覆盖掉的东西。

## 何时使用

- 一个小型的、关键的存储（配置、元数据、锁、作业分配、分区归属）必须在不丢失已确认写入的情况下挺过服务器故障。
- 所有的副本都必须以一个达成一致的顺序应用更新，而客户端需要[线性一致](https://en.wikipedia.org/wiki/Linearizability)的读取或写入。
- 你可以用可靠的、低延迟的链路运行三台或五台服务器，例如在一个区域之内。
- 你在构建一个数据库或代理，其中每一个分区都需要一个容错的领导者和一段持久的、有序的历史。

## 何时不使用

- 一台带有备份、恢复时间为几分钟的单一服务器是可以接受的。共识会增加延迟和运维复杂性。
- 整个大型数据集上的写入吞吐量比排序更重要。一个日志会把每一次写入串行化；对数据进行分区并为每一个分区运行一个日志，或者选择[无主复制](../无主复制/)。
- 副本横跨各大洲，而每一次写入都要付出洲际往返的代价。考虑带有冲突解决的[多主复制](../多主复制/)。
- 你只需要让一个节点的写入在它自己的崩溃中保持持久。一个本地的[预写日志](../预写日志/)就足够了。
- 你在为其他服务设计供它们消费的业务事件。那是[事件溯源](../事件溯源/)，一种领域建模的选择；一个复制日志是一种基础设施机制（尽管一个可以承载另一个）。
- 带有在故障转移时可能丢失数据的异步副本是可以接受的。普通的[主从复制](../主从复制/)更便宜。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 可以挺过任何少数服务器的丢失而不丢失已提交的写入 | 每一次写入都需要一次多数往返和持久的刷写 |
| 一个全序让副本保持一致，推理也很简单 | 吞吐量受限于每个日志一个领导者 |
| 自动的领导者故障转移，没有脑裂 | 必须能够访问到一个多数；一个少数分区无法写入 |
| 日志同时也是一份审计跟踪和一个变更捕获的数据源 | 日志压缩、快照和成员关系变更增加了实实在在的复杂性 |
| 存在成熟的实现（Raft 库、etcd、ZooKeeper） | 微妙的缺陷隐藏在边界情况中；自行开发的版本是有风险的 |

核心矛盾在于一致性与可用性之间，正如 [CAP 定理](https://en.wikipedia.org/wiki/CAP_theorem)所描述的那样。一个复制日志选择了一致性：一个分区中处于少数的一边会停止接受写入，而不是产生分歧。作为交换，你得到了一个行为就像一台可靠服务器的系统。为需要它的那些小型的、关键的状态付出这个代价，并把批量数据放在别处。

## 实现要点

- **先持久化，再确认。** 追随者必须在回复之前刷写条目（而服务器必须刷写它们当前的任期和投票），否则一次崩溃可能会收回一张投票或者一次确认。
- **使用一个库。** 成熟的 Raft 库（etcd 的 raft、HashiCorp raft、Apache Ratis）凝结了多年的修复。只有在为了学习的时候才自己编写。
- **快照并截断。** 定期地对状态机进行快照，并丢弃它之前的日志；把快照发送给那些落后太多的追随者。一个[分段日志](../分段日志/)让截断变得廉价。
- **在一个线程上应用。** 一个[单一更新队列](../单一更新队列/)无需锁就能让应用保持严格的顺序。
- **批处理和流水线化。** 把客户端命令组合到一次追加中，并让发往每一个追随者的好几次追加同时处于传输中，以恢复吞吐量。
- **读取需要小心。** 如果存在一个更新的领导者，从领导者的状态中读取可能会返回陈旧的数据；使用读索引检查或者一个领导者[租约](../租约/)，或者把能够容忍陈旧的读取路由到[追随者读取](../追随者读取/)。
- **一次一步地变更成员关系。** 添加或移除服务器会改变“多数”的含义；使用协议的联合共识或单服务器变更过程。
- **在故障之下进行测试。** 丢弃、延迟和重新排序消息并让服务器崩溃的随机化测试（Jepsen 风格），能找到单元测试永远找不到的缺陷。

## 已知应用

- etcd 和 Consul 把集群配置存储在一个 Raft 复制的日志中；Kubernetes 把它的所有状态都保存在 etcd 中。
- Apache ZooKeeper 通过 Zab 原子广播协议复制它的树。
- CockroachDB、TiKV 和 YugabyteDB 为每一个数据范围运行一个 Raft 组。
- Apache Kafka 把每一个分区的日志复制到同步副本，而它的 KRaft 模式在一个基于 Raft 的日志中管理集群元数据。
- Google Chubby 和 Spanner 使用 Multi-Paxos 来复制它们的日志。

## 相关模式

- [预写日志](../预写日志/)：单节点的构建块；一个复制日志就是一个通过共识复制的预写日志。
- [领导者与追随者](../领导者与追随者/)：每一个复制日志都使用的角色结构。
- [法定人数](../法定人数/)：让提交可以挺过故障的多数规则。
- [高水位标记](../高水位标记/)：告诉服务器什么可以安全地应用和暴露的提交索引。
- [代时钟](../代时钟/)：让服务器可以拒绝一个被废黜的领导者的任期编号。
- [Paxos](../paxos/)：Multi-Paxos 针对每一个日志槽位重复执行的共识算法。
- [单一更新队列](../单一更新队列/)：在一个单一的线程上按顺序应用已提交的条目。
- [领导者选举](../领导者选举/)：选出对日志进行排序的领导者。
- [单套接字通道](../单套接字通道/)：让发往每一个追随者的追加消息保持有序。

## 参考文献与延伸阅读

- Diego Ongaro 和 John Ousterhout，“In Search of an Understandable Consensus Algorithm”，*Proceedings of the USENIX Annual Technical Conference*，2014 年。Raft 论文。<https://www.usenix.org/conference/atc14/technical-sessions/presentation/ongaro>
- Raft 网站，包含论文、可视化以及一份实现列表。<https://raft.github.io/>
- Fred B. Schneider，“Implementing Fault-Tolerant Services Using the State Machine Approach: A Tutorial”，*ACM Computing Surveys*，1990 年。<https://doi.org/10.1145/98163.98167>
- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。包含 Replicated Log 模式。<https://martinfowler.com/articles/patterns-of-distributed-systems/replicated-log.html>
- Patrick Hunt、Mahadev Konar、Flavio P. Junqueira 和 Benjamin Reed，“ZooKeeper: Wait-free Coordination for Internet-scale Systems”，*USENIX Annual Technical Conference*，2010 年。<https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems>
- Jay Kreps，“The Log: What every software engineer should know about real-time data's unifying abstraction”，LinkedIn Engineering 博客，2013 年。
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 5 章和第 9 章。<https://dataintensive.net/>
- Wikipedia，“State machine replication”。<https://en.wikipedia.org/wiki/State_machine_replication>
- Wikipedia，“Raft (algorithm)”。<https://en.wikipedia.org/wiki/Raft_(algorithm)>
