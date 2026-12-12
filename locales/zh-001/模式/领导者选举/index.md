---
title: 领导者选举
slug: 领导者选举
category: distributed-systems
kind: pattern
summary: 让一组可以互换的实例就其中恰好一个实例来协调共享的工作达成一致，并在它失败时自动选出一个替代者。
aliases:
  - 主节点选举
  - Master Election
tags:
  - coordination
  - high-availability
  - cloud
  - distributed-systems
related:
  - 领导者与追随者
  - 租约
  - 防护令牌
  - 代时钟
  - 心跳
  - 分布式锁
  - 涌现领导者
  - 法定人数
---
# 领导者选举

## 概要

领导者选举是一组相同的实例从中挑选一个来完成那些必须恰好在一个地方发生的工作的方式：运行一个定时作业、分配分区，或者对写入进行排序。当选的领导者持有这个角色，直到它失败或者放弃它，而其他实例则处于待命状态，随时准备接手。做得好的话，其行动会生效的领导者永远不会超过一个，而没有领导者的空档会保持简短。

## 别名

主节点选举（Master Election，较旧的用法）。在云架构目录中，它直接以 Leader Election 模式出现。

## 意图

通过选举一个实例作为领导者，负责管理其他实例或执行一项绝不能并发运行的任务，来协调一组相互协作的实例的行动，并检测它的失败，使一个新的领导者可以在无需人工干预的情况下接手。

## 问题

一个计费服务作为六个相同的容器运行在一个负载均衡器之后。每天晚上 01:00，它都必须为前一天生成发票。如果没有实例运行这个作业，客户就不会被计费。如果有两个实例运行它，客户就会被计费两次。

第一个版本把 cron 时间表放在一个指定的容器“billing-0”中。这能工作，直到 billing-0 在 00:59 被重新调度到另一台主机上，并在 01:03 回来，错过了触发时间。第二个版本让每一个容器都运行这个作业，并依赖一个数据库唯一约束来阻止重复，这对发票行有效，但对这个作业同时还会进行的电子邮件发送和支付提供商调用无效。

你实际想要的是让这六个容器持续地就它们中由哪一个负责达成一致，让那一个知道它在负责，并让其他容器在它消失时迅速注意到。你还希望一个被暂停了的领导者（由于一次长时间的垃圾回收、一台冻结的虚拟机或者一次网络分区）在它醒来并相信自己仍然是领导者时无法造成损害。

## 背景与制约因素

- **实例是可互换的、一次性的。** 它们中的任何一个都可能在任何时候被停止、迁移或者被缩容掉。
- **有些工作在同一时刻必须恰好发生一次。** 并发执行会导致重复、冲突或者损坏的共享状态。
- **故障检测是不完美的。** 一个停止应答的领导者可能是死了、变慢了或者被切断了。你无法从外部分辨出是哪一种。
- **时钟会漂移，进程会暂停。** 一个领导者可能在其他所有人都已经向前推进之后的几秒钟里，仍然相信它的任期是有效的。
- **选举会消耗可用性。** 在没有领导者的时候，被协调的工作会停止。短的超时可以缩小这个空档，但会触发错误的选举。
- **基础设施可能已经存在。** 许多平台提供了一个可以替你仲裁选举的一致性存储（etcd、Apache ZooKeeper、一个云 Blob 租约、一个数据库）。

## 解决方案

使用一个能够做出原子的、一致的决定的单一事实来源，并把领导地位变成对它的一个有时间限制的声明。

有两种大的途径：

- **委托给一个协调服务。** 实例竞争以带有比较并设置（compare-and-set）语义和一个存活时间的方式创建或续期一条记录：一个[租约](../租约/)。成功的那一个在租约到期之前就是领导者。Kubernetes 的 Lease 对象、etcd 的选举 API、ZooKeeper 的临时顺序节点以及云存储的 Blob 租约都以这种方式工作。这是大多数应用程序开发人员应当使用的方式。
- **在节点之间自己运行一个选举算法。** 节点进行投票，而一个为一个新任期收集到一个[法定人数](../法定人数/)的选票的候选者获胜，就像在 Raft 中那样。诸如[霸道算法](https://en.wikipedia.org/wiki/Bully_algorithm)之类的经典算法选择拥有最高标识符的节点。这是协调服务和数据库在内部实现[领导者与追随者](../领导者与追随者/)的方式。

无论哪种方式，每一个新的领导任期都会得到一个严格递增的数字，即一个[代时钟](../代时钟/)。领导者在每一个影响共享资源的行动中都会传递这个数字，而这些资源会拒绝携带一个更旧数字的行动。这个数字就是一个[防护令牌](../防护令牌/)，正是它让一个被暂停的前领导者变得无害。

参与者有：

- **候选者**：想要成为领导者的实例。
- **仲裁者**：决定谁获胜的一致性存储或法定人数。
- **领导者**：获胜者；它续期它的声明并执行被协调的工作。
- **追随者**：落败者；它们留意领导者的声明何时失效。
- **受保护的资源**：检查防护令牌的数据库或服务。

## 结构

```mermaid
stateDiagram-v2
    [*] --> Follower
    Follower --> Candidate: lease missing or expired
    Candidate --> Leader: compare-and-set won (generation + 1)
    Candidate --> Follower: another instance won
    Leader --> Leader: renewal succeeded
    Leader --> Follower: renewal failed or local deadline passed
    Leader --> [*]: graceful shutdown releases lease
```

每一个实例都以追随者的身份开始，并定期读取租约记录。如果记录缺失或者已经过期，它就尝试用一次提升代的比较并设置来声明它。恰好有一个声明会成功。获胜者按照一个远在租约期限之内的定时器进行续期。如果一次续期失败了，或者如果领导者无法在它自己保守的截止时间之前续期，它就会立即停止领导，即使它并不确定是否有其他人已经接手。

## 示例

下面的选举器可以针对任何提供带版本的比较并设置的存储工作，例如 etcd、一个带有版本列的 SQL 行，或者 Kubernetes 的 Lease 对象。它只把挂钟时间用于共享的过期时间，并用一个本地的单调时钟来决定何时下台。

```typescript
export interface LeaseRecord {
  holder: string;
  generation: number;
  expiresAt: number; // wall-clock epoch milliseconds, shared by all candidates
}

export interface LeaseStore {
  read(key: string): Promise<{ record: LeaseRecord; version: number } | undefined>;
  /** Writes only if the stored version still equals expectedVersion (null means "must not exist"). */
  compareAndSet(key: string, expectedVersion: number | null, record: LeaseRecord): Promise<boolean>;
  delete(key: string, expectedVersion: number): Promise<void>;
}

export interface Leadership {
  generation: number; // use as the fencing token
  signal: AbortSignal; // aborted the moment leadership is lost
}

export interface ElectorOptions {
  leaseMs: number;
  renewEveryMs: number;
  clockSkewMs: number;
  wallClock?: () => number;
  monotonic?: () => number;
}

export class LeaderElector {
  private version: number | null = null;
  private current: { generation: number; controller: AbortController; deadline: number } | undefined;
  private timers: ReturnType<typeof setInterval>[] = [];
  private inFlight = false;
  private readonly wallClock: () => number;
  private readonly monotonic: () => number;

  constructor(
    private readonly store: LeaseStore,
    private readonly key: string,
    private readonly candidateId: string,
    private readonly options: ElectorOptions,
    private readonly onElected: (leadership: Leadership) => void,
  ) {
    this.wallClock = options.wallClock ?? Date.now;
    this.monotonic = options.monotonic ?? (() => performance.now());
  }

  get isLeader(): boolean {
    return this.current !== undefined && this.monotonic() < this.current.deadline;
  }

  start(): void {
    void this.tick();
    this.timers.push(
      setInterval(() => void this.tick(), this.options.renewEveryMs),
      setInterval(() => this.checkDeadline(), 250), // watchdog, independent of the store
    );
  }

  async stop(): Promise<void> {
    for (const timer of this.timers) clearInterval(timer);
    if (this.current && this.version !== null) await this.store.delete(this.key, this.version);
    this.stepDown();
  }

  private async tick(): Promise<void> {
    if (this.inFlight) return; // a slow store must not cause overlapping claims
    this.inFlight = true;
    const startedAt = this.monotonic();
    try {
      const existing = await this.store.read(this.key);
      const now = this.wallClock();
      const mine = existing?.record.holder === this.candidateId && this.current !== undefined;
      const expired = !existing || now > existing.record.expiresAt + this.options.clockSkewMs;

      if (!mine && !expired) {
        this.stepDown(); // someone else holds a valid lease
        return;
      }

      const generation = mine ? existing!.record.generation : (existing?.record.generation ?? 0) + 1;
      const record: LeaseRecord = { holder: this.candidateId, generation, expiresAt: now + this.options.leaseMs };
      const won = await this.store.compareAndSet(this.key, existing?.version ?? null, record);
      if (!won) {
        this.stepDown();
        return;
      }

      this.version = (existing?.version ?? 0) + 1;
      // Count the lease from when we started asking, minus a safety margin.
      const deadline = startedAt + this.options.leaseMs - this.options.clockSkewMs;
      if (this.current) {
        this.current.deadline = deadline;
      } else {
        const controller = new AbortController();
        this.current = { generation, controller, deadline };
        this.onElected({ generation, signal: controller.signal });
      }
    } catch (error) {
      console.warn("lease renewal failed", error); // the watchdog steps down if this persists
    } finally {
      this.inFlight = false;
    }
  }

  private checkDeadline(): void {
    if (this.current && this.monotonic() >= this.current.deadline) this.stepDown();
  }

  private stepDown(): void {
    if (!this.current) return;
    this.current.controller.abort(new Error("leadership lost"));
    this.current = undefined;
    this.version = null;
  }
}
```

示例假设存储在每一次成功的写入时都会把版本加一。每一个计费容器都运行选举器；只有领导者运行夜间作业，而一旦失去领导地位，作业就会停止。每一次对发票数据库的写入都携带着代作为一个防护令牌。

```typescript
interface InvoiceRepository {
  customersToBill(day: string): Promise<string[]>;
  /** Rejects the write if a newer fencing token has already been recorded for this day. */
  createInvoice(customerId: string, day: string, fencingToken: number): Promise<void>;
}

declare const leaseStore: LeaseStore;
declare const invoices: InvoiceRepository;
declare function previousDay(): string;
declare function waitUntilNextRun(signal: AbortSignal): Promise<void>;

const elector = new LeaderElector(
  leaseStore,
  "billing/nightly-invoicing",
  process.env.HOSTNAME ?? "billing-local",
  { leaseMs: 15_000, renewEveryMs: 5_000, clockSkewMs: 1_000 },
  ({ generation, signal }) => void runInvoicingWhileLeader(generation, signal),
);

async function runInvoicingWhileLeader(fencingToken: number, signal: AbortSignal): Promise<void> {
  console.info("elected leader for nightly invoicing, generation " + fencingToken);
  while (!signal.aborted) {
    await waitUntilNextRun(signal);
    const day = previousDay();
    for (const customerId of await invoices.customersToBill(day)) {
      if (signal.aborted) return; // stop the moment we are no longer leader
      await invoices.createInvoice(customerId, day, fencingToken);
    }
  }
}

elector.start();
process.once("SIGTERM", () => void elector.stop());
```

有两层保护着发票。中止信号会停止一个知道自己失去了租约的领导者。防护令牌会阻止一个并不知道这一点的领导者，例如一个在循环中间冻结了 20 秒的容器：当它恢复并以第 41 代调用 `createInvoice` 时，仓储已经看到了第 42 代，并会拒绝它。

## 何时使用

- 一项任务在同一时刻必须恰好在一个实例上运行：定时作业、队列分区分配、缓存预热器或者清理扫描。
- 你的服务的实例是相同的，并且可能来来去去，所以无法在配置中指定其中某一个。
- 一个集群需要一个协调者来对操作进行排序或持有元数据，这是[领导者与追随者](../领导者与追随者/)的基础。
- 你已经运行着或者可以使用一个支持带过期的比较并设置的一致性存储。
- 在故障转移期间被协调的工作出现一个短暂的停顿（几秒钟）是可以接受的。

## 何时不使用

- 工作可以被拆分，使每一个实例都可以安全地处理它自己的那一份，例如在一个队列上使用[竞争消费者](../竞争消费者/)。没有协调者就意味着没有选举，也没有单一的减速点。
- 你需要的是围绕一个资源上的一次操作的短期互斥，而不是一个长期的角色。使用一个[分布式锁](../分布式锁/)，它建立在同样的租约机制之上，但在每一次操作之后都会被释放。
- 成员关系已经是有序而稳定的，而你无需投票就可以推导出领导者，例如“集群中最老的成员”。那是[涌现领导者](../涌现领导者/)。
- 重复是无害的，或者可以通过幂等的操作变得无害。在所有地方都运行作业并进行去重可能更简单。
- 你无法提供一个一致的仲裁者。在一个最终一致的存储之上进行的选举，或者仅仅依靠超时进行的选举，可能会同时选出两个领导者。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 恰好一个实例进行协调，这消除了冲突 | 领导者的故障转移会留下一个大约相当于租约期限的空档 |
| 故障转移是自动的，不需要运维人员 | 仲裁者是一个关键的依赖，它本身必须是高可用的 |
| 适用于普通的、相同的、一次性的实例 | 除非资源检查防护令牌，否则被暂停或被分区的前领导者仍然可以采取行动 |
| 建立在广泛可用的原语之上（etcd、ZooKeeper、云租约） | 如果集中了太多的工作，领导者可能会成为一个瓶颈 |
| 代让领导地位的历史可以被审计 | 时钟偏差和超时需要谨慎的、保守的调优 |

核心矛盾在于检测速度与错误的故障转移之间。一个短的租约意味着一个已死的领导者会被迅速替换，但一次垃圾回收停顿或者一次网络抖动可能会让一个健康的领导者失去它的角色，造成频繁的切换和重复的启动工作。一个长的租约是稳定的，但在一次真正的故障之后，会让工作在更长的时间里无人完成。根据你可以容忍的中断时间来选择租约，然后用防护令牌让领导者的行动无论时机如何都是安全的，因为没有任何超时设置可以排除两个实例在同一时刻都相信自己是领导者的情况。

## 实现要点

- **领导者必须按照它自己的时钟下台。** 不要等待被告知。用一个单调时钟，从你发送续期请求的那一刻开始追踪一个本地截止时间，并在它过去时停止工作。
- **在租约期限之内充分提前地续期。** 每隔租约期限的三分之一续期一次，可以容忍一到两次失败的续期。
- **对每一个副作用进行防护。** 把代传给数据库和服务，并让它们拒绝更旧的值。Martin Kleppmann 关于分布式锁的文章展示了为什么仅凭租约无法保证安全。
- **在关闭时释放。** 在优雅关闭期间删除租约或者让它过期，使一个继任者可以立即接手，而不是在一次超时之后。
- **在可以的地方使用监视而不是轮询。** ZooKeeper 的监视（watch）和 etcd 的选举 API 会在一个领导者的键消失的那一刻通知追随者。
- **避免羊群效应。** 在 ZooKeeper 中，每一个候选者只监视顺序上紧挨在它自己之前的那个节点，而不是让所有候选者都监视领导者，使一次领导者更换只唤醒一个进程而不是几百个。
- **暴露领导地位。** 把“是否是领导者”和当前的代作为指标报告出来。两个实例同时报告自己是领导者是一个告警，而不是一件奇闻。

## 已知应用

- 诸如控制器管理器和调度器之类的 Kubernetes 控制平面组件使用 Lease 对象进行领导者选举，而 client-go 库为自定义控制器提供了一个领导者选举辅助工具。
- etcd 在它的 concurrency 包中提供了一个建立在租约和修订版本之上的选举 API。
- Apache ZooKeeper 记录了一种使用临时顺序节点的领导者选举方案。
- 诸如 etcd、HashiCorp Consul 和 CockroachDB 之类基于 Raft 的系统通过每一个任期的多数投票来选举领导者。
- Google 的 Chubby 锁服务在很大程度上就是为了支持诸如 Google 文件系统和 Bigtable 之类的系统的领导者选举而设计的。
- Azure 的 Leader Election 模式指南描述了在云服务实例之间使用一个 Blob 存储租约作为一种互斥机制。

## 相关模式

- [领导者与追随者](../领导者与追随者/)：领导者选举使之成为可能的复制安排。
- [租约](../租约/)：大多数实用的选举所依赖的有时间限制的声明。
- [防护令牌](../防护令牌/)：让陈旧的领导者变得无害的代编号。
- [代时钟](../代时钟/)：为每一个领导任期编号，使最新的那一个获胜。
- [心跳](../心跳/)：追随者如何检测到领导者已经不在了。
- [分布式锁](../分布式锁/)：建立在同样的原语之上的短期互斥。
- [涌现领导者](../涌现领导者/)：从成员关系的顺序推导出领导者，而不是运行一次选举。
- [法定人数](../法定人数/)：基于共识的选举所使用的多数投票。

## 参考文献与延伸阅读

- Microsoft，“Leader Election pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/leader-election>
- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。“Leader and Followers”“Generation Clock”和“Emergent Leader”各章。<https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Marc Brooker，“Leader election in distributed systems”，Amazon Builders' Library，2019 年。<https://aws.amazon.com/builders-library/leader-election-in-distributed-systems/>
- Hector Garcia-Molina，“Elections in a Distributed Computing System”，*IEEE Transactions on Computers* C-31(1)，1982 年。
- Cary Gray 和 David Cheriton，“Leases: An Efficient Fault-Tolerant Mechanism for Distributed File Cache Consistency”，ACM Symposium on Operating Systems Principles（SOSP），1989 年。
- Mike Burrows，“The Chubby lock service for loosely-coupled distributed systems”，OSDI，2006 年。<https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/>
- Diego Ongaro 和 John Ousterhout，“In Search of an Understandable Consensus Algorithm”，USENIX Annual Technical Conference，2014 年。<https://raft.github.io/raft.pdf>
- Martin Kleppmann，“How to do distributed locking”，2016 年。<https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- Kubernetes 文档，“Leases”。<https://kubernetes.io/docs/concepts/architecture/leases/>
- Wikipedia，“Leader election”。<https://en.wikipedia.org/wiki/Leader_election>
