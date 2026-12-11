---
title: 混合逻辑时钟
slug: 混合逻辑时钟
category: distributed-systems
kind: pattern
summary: 把一个节点的物理时钟与一个兰波特风格的计数器结合起来，使时间戳保持接近挂钟时间、永远不会倒退，并且仍然能跨节点把原因排在结果之前。
aliases:
  - HLC
  - 混合时钟
  - 混合时间
  - Hybrid clock
  - Hybrid time
tags:
  - logical-time
  - causality
  - multiversion-concurrency-control
  - distributed-systems
related:
  - 兰波特时钟
  - 时钟约束等待
  - 版本化值
  - 版本向量
  - 代时钟
  - 追随者读取
  - 复制日志
---
# 混合逻辑时钟

## 概要

混合逻辑时钟（HLC）产生由两部分组成的时间戳：节点所看到过的最大物理时间，以及一个用于打破平局的小计数器。它的行为就像一个[兰波特时钟](../兰波特时钟/)，所以一个结果总是得到比它的原因更大的时间戳，但它的时间戳同时也保持在与真实时间相差不超过时钟同步误差的范围之内。你得到的时间戳可以排序、尊重因果关系，并且仍然可以被读作“大约 UTC 14:03:07”。

## 别名

HLC、混合时钟（Hybrid clock，Joshi 使用的名称）、混合时间（Hybrid time）。Kulkarni 及其同事在 2014 年以“Logical Physical Clocks”为题引入了这个算法。

## 意图

给每一个事件一个紧凑的、单调的时间戳，它像一个逻辑时钟一样尊重因果关系，又像一个物理时钟一样近似挂钟时间，使同一个值可以用来为数据标注版本、对事件进行排序，并回答“截至”某个时间的查询。

## 问题

一个支付账本运行在两个区域中。每一个区域的数据库副本都会给账本条目盖上戳记，使它可以提供一致的快照读取，这是[多版本并发控制](https://en.wikipedia.org/wiki/Multiversion_concurrency_control)的支柱：“显示这个账户截至 15:00 的余额”。财务部门还想要按挂钟时间生成日终报告。

你先尝试挂钟时间戳。区域 B 的时钟比区域 A 的慢 40 毫秒。一位客户在区域 A 存入了 100 美元，戳记为 15:00:00.010。这笔存款被复制到区域 B，在那里，一笔依赖于它的 80 美元取款被 B 落后的时钟盖上了 14:59:59.995 的戳记。现在，一个“截至 15:00:00.000”的快照显示了取款却没有存款，账户看起来透支了。更糟糕的是，当 NTP 把 B 的时钟往回调时，B 上的两次连续写入可能会得到递减的时间戳。

接下来你尝试一个兰波特时钟。因果关系被修复了，但时间戳只是赤裸裸的计数器。区域 A 的计数器是 8,412,331，而 B 的是 2,190,004；两者对财务团队来说都毫无意义，而“截至 15:00”也无法被转换成一个计数器值。

你需要在一个时间戳中同时具备这两种性质。

## 背景与制约因素

- **必须尊重因果关系。** 如果一次写入依赖于另一次写入，它的时间戳就必须更大，无论硬件时钟怎么说。
- **时间戳应当有意义。** 快照读取、存活时间、审计跟踪和调试都需要一个接近真实时间的时间戳。
- **时钟只是松散地同步。** 在顺利的日子里，[NTP](https://en.wikipedia.org/wiki/Network_Time_Protocol) 可以把偏差保持在几毫秒之内，而在糟糕的日子里则会大得多。诸如原子钟之类的专用硬件对于大多数团队来说是不可用的。
- **时间戳必须适应存储格式。** 一个单一的 64 位整数对于键和索引来说是理想的。
- **在本地需要单调性。** 一个节点绝不能签发一个低于它已经签发过的时间戳，即使它的时钟被往回调了。
- **有故障的时钟是存在的。** 一个时钟快了一个小时的节点绝不能把整个集群的时间戳拖到未来。

## 解决方案

每一个节点保存它最后签发的时间戳，即一个 `(wallTime, logical)` 对。`wallTime` 是节点所观察到的最大物理时间，来自它自己的时钟或者来自消息。`logical` 对共享同一个 `wallTime` 的事件进行计数。

对于一个本地事件或发送事件，读取物理时钟 `pt`：

- 如果 `pt` 大于 `wallTime`，就设置 `wallTime = pt` 和 `logical = 0`。
- 否则，保持 `wallTime` 不变并递增 `logical`。这就是当物理时间停滞或倒退时时钟保持单调的方式。

对于一个携带着 `(remoteWall, remoteLogical)` 的接收事件，把 `wallTime` 设置为本地 `wallTime`、`remoteWall` 和 `pt` 中的最大值。然后根据它们中的哪一个提供了这个最大值来设置 `logical`：比相匹配的计数器中较大的那一个多一，或者如果只有物理时间向前推进了，就设为零。

先按 `wallTime`、再按 `logical` 比较时间戳。Kulkarni 及其同事证明了 `wallTime` 与真实物理时间的偏离永远不会超过时钟同步的界限，并且计数器会保持很小。这让这一对可以放进 64 位：48 位的毫秒和 16 位的计数器。

参与者有：

- **物理时钟**：节点普通的挂钟，由 NTP 或类似的机制同步。
- **混合时钟**：每个节点的状态以及两条更新规则。
- **混合时间戳**：`(wallTime, logical)` 这一对，常常被打包成一个整数。
- **最大偏移**：一个配置的时钟偏差界限；一个过于遥远的未来的远程时间戳会被拒绝，而不是被采用。

HLC 并不能治愈不确定性。不同节点上两个没有因果关系的事件仍然是按照它们不完美的物理时钟来排序的。需要外部一致性的系统（如果事务 T1 在真实时间中于 T2 开始之前提交，那么 T1 的时间戳就更低）会在 HLC 之上加上一个不确定性区间或者一个[时钟约束等待](../时钟约束等待/)。

## 结构

```mermaid
sequenceDiagram
    participant A as Region A (clock 15:00:00.010)
    participant B as Region B (clock 14:59:59.970)
    Note over A: deposit stamped (15:00:00.010, 0)
    A->>B: replicate deposit (15:00:00.010, 0)
    Note over B: wallTime = max(own, remote, pt) = 15:00:00.010
    Note over B: logical = remote + 1 = 1
    Note over B: withdrawal stamped (15:00:00.010, 2)
    B->>A: replicate withdrawal (15:00:00.010, 2)
    Note over A,B: snapshot at 15:00:00.000 shows neither; at 15:00:00.011 shows both
```

区域 B 的物理时钟落后，但接收存款会把 B 的 `wallTime` 拉到 A 的值。B 的下一个本地事件，即取款，得到同样的 `wallTime` 和一个更大的计数器，所以它被排在存款之后。一旦 B 的物理时钟越过 15:00:00.010，它的时间戳就会恢复为追踪它自己的时钟，计数器为零。

## 示例

时钟是一个带有一个可注入的物理时钟和一个偏差守卫的小类。

```typescript
export interface HybridTimestamp {
  readonly wallTime: number; // milliseconds since the Unix epoch
  readonly logical: number;
}

export function compareHlc(a: HybridTimestamp, b: HybridTimestamp): number {
  return a.wallTime !== b.wallTime ? a.wallTime - b.wallTime : a.logical - b.logical;
}

const LOGICAL_BITS = 16n;
const MAX_LOGICAL = (1 << 16) - 1;

/** Packs into a sortable 64-bit value: 48 bits of milliseconds, 16 bits of counter. */
export function encodeHlc(ts: HybridTimestamp): bigint {
  if (ts.logical > MAX_LOGICAL) throw new RangeError("logical counter overflow");
  return (BigInt(ts.wallTime) << LOGICAL_BITS) | BigInt(ts.logical);
}

export function decodeHlc(value: bigint): HybridTimestamp {
  return { wallTime: Number(value >> LOGICAL_BITS), logical: Number(value & BigInt(MAX_LOGICAL)) };
}

export class ClockSkewError extends Error {
  constructor(readonly remote: HybridTimestamp, readonly localPhysical: number) {
    super(`remote timestamp is ${remote.wallTime - localPhysical} ms ahead of local clock`);
    this.name = "ClockSkewError";
  }
}

export class HybridLogicalClock {
  private last: HybridTimestamp = { wallTime: 0, logical: 0 };

  constructor(
    private readonly maxOffsetMs: number,
    private readonly physicalNow: () => number = Date.now,
  ) {}

  /** Timestamp for a local event or an outgoing message. */
  now(): HybridTimestamp {
    const pt = this.physicalNow();
    this.last =
      pt > this.last.wallTime
        ? { wallTime: pt, logical: 0 }
        : { wallTime: this.last.wallTime, logical: this.last.logical + 1 };
    return this.last;
  }

  /** Timestamp for an event caused by a message stamped elsewhere. */
  update(remote: HybridTimestamp): HybridTimestamp {
    const pt = this.physicalNow();
    if (remote.wallTime - pt > this.maxOffsetMs) throw new ClockSkewError(remote, pt);

    const local = this.last;
    const wallTime = Math.max(local.wallTime, remote.wallTime, pt);
    let logical: number;
    if (wallTime === local.wallTime && wallTime === remote.wallTime) {
      logical = Math.max(local.logical, remote.logical) + 1;
    } else if (wallTime === local.wallTime) {
      logical = local.logical + 1;
    } else if (wallTime === remote.wallTime) {
      logical = remote.logical + 1;
    } else {
      logical = 0;
    }
    this.last = { wallTime, logical };
    return this.last;
  }
}
```

一个账本副本把 HLC 时间戳用作条目版本，采用来自被复制条目的时间戳，并用挂钟时间回答“截至”的余额查询。

```typescript
interface LedgerEntry {
  entryId: string;
  accountId: string;
  amountCents: number; // positive for credits, negative for debits
  stamp: HybridTimestamp;
}

export class LedgerReplica {
  private readonly entries: LedgerEntry[] = [];

  constructor(readonly region: string, private readonly clock: HybridLogicalClock) {}

  post(accountId: string, amountCents: number): LedgerEntry {
    const entry = { entryId: crypto.randomUUID(), accountId, amountCents, stamp: this.clock.now() };
    this.entries.push(entry);
    return entry;
  }

  applyReplicated(entry: LedgerEntry): void {
    this.clock.update(entry.stamp); // pulls our clock past the cause
    this.entries.push(entry);
  }

  balanceAsOf(accountId: string, wallTimeMs: number): number {
    const cutoff: HybridTimestamp = { wallTime: wallTimeMs, logical: MAX_LOGICAL };
    return this.entries
      .filter((e) => e.accountId === accountId && compareHlc(e.stamp, cutoff) <= 0)
      .reduce((sum, e) => sum + e.amountCents, 0);
  }
}

// Region B's clock runs 40 ms behind region A's.
const base = Date.parse("2026-03-02T15:00:00.010Z");
const regionA = new LedgerReplica("eu-west", new HybridLogicalClock(500, () => base));
const regionB = new LedgerReplica("us-east", new HybridLogicalClock(500, () => base - 40));

const deposit = regionA.post("acct-118", 10_000);
regionB.applyReplicated(deposit);
const withdrawal = regionB.post("acct-118", -8_000);
regionA.applyReplicated(withdrawal);

console.log(compareHlc(deposit.stamp, withdrawal.stamp) < 0);                 // true
console.log(regionB.balanceAsOf("acct-118", Date.parse("2026-03-02T15:00:00.011Z"))); // 2000
console.log(encodeHlc(withdrawal.stamp).toString(16)); // sortable key for storage
```

即使区域 B 的物理时钟说取款发生得更早，它仍然被排在存款之后，而每一个副本对任何“截至”时间都给出同样的答案。`maxOffsetMs` 守卫把一个严重错误的时钟变成一个可见的错误，而不是悄无声息的时间戳膨胀；例如，CockroachDB 会关闭一个其时钟与集群其余部分的不同步程度过大的节点。

## 何时使用

- 你用时间戳为数据标注版本以进行快照读取或 MVCC，并且需要版本跨节点地尊重因果关系。
- 用户或下游系统按挂钟时间进行查询（“截至”、存活时间、保留期），而你同时还需要正确的因果顺序。
- 你想要一个单一的、64 位的、可排序的时间戳，它可以用作一个数据库键、一个事件顺序以及一个人类可以阅读的日志字段。
- 你的时钟由 NTP 或一个云时间服务同步，带有一个你可以监控的偏差界限，但你没有专用的时间硬件。
- 你在合并来自许多服务的事件，并同时想要因果顺序和近似的真实时间定位。

## 何时不使用

- 你需要检测并发的更新并保留两者。HLC 像兰波特时钟一样任意地对它们进行排序；使用一个[版本向量](../版本向量/)。
- 你需要对互不通信的事务提供严格的外部一致性。仅凭 HLC 是不够的；加上不确定性处理或者一个[时钟约束等待](../时钟约束等待/)。
- 你根本无法限定时钟偏差，例如在带有任意时钟的用户设备上。这时 `wallTime` 部分就没有多大意义，而一个纯粹的兰波特时钟更诚实。
- 挂钟的含义对你来说无关紧要。一个普通的[兰波特时钟](../兰波特时钟/)更简单，也更小。
- 一个单一的领导者已经分配了每一个版本，就像在一个[复制日志](../复制日志/)中那样；它的索引就是顺序。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 像一个兰波特时钟一样尊重因果关系 | 仍然依赖于合理同步的物理时钟 |
| 时间戳接近真实时间，并且可以被读作日期 | 并发的事件是按照有偏差的时钟而不是按照事实来排序的 |
| 即使物理时钟往回调也是单调的 | 一个时钟偏快的节点会把其他节点向前拉，直到真实时间赶上来 |
| 可以放进 64 位；可以用作排序键和 MVCC 版本 | 需要一个配置的最大偏移以及强制执行它的监控 |
| 不需要专用硬件 | 本身并不提供外部一致性 |

核心矛盾在于你对物理时钟有多信任，以及你对时间戳的需求有多大。HLC 对时钟的信任恰好足以让时间戳保持有意义，但又从不至于让一个落后的时钟能够颠倒原因和结果。代价是，对于不相关的事件，正确性仍然依赖于一个偏差界限。Spanner 通过等待一个由硬件支撑的不确定性区间来消除这种依赖；基于 HLC 的系统则让这个界限变得显式，对它进行监控，并通过重试或不确定性重启来处理那些落在它之内的读取。当有界的偏差是一个你可以为之辩护并加以监控的假设时，选择 HLC。

## 实现要点

- **在重启时持久化或限定最后一个时间戳。** 在一次崩溃之后，要么重新加载最后签发的 `wallTime`，要么等到物理时钟越过它，使节点永远不会签发一个更低的时间戳。
- **强制执行最大偏移。** 拒绝或隔离那些时间戳遥遥领先的消息，并对时钟发生漂移的节点发出告警。否则一个坏的时钟会把每一个节点都向前拖。
- **一致地打包。** 一次性选定位的划分（例如 48 位的毫秒和 16 位的计数器），并把计数器的溢出当作一个缺陷指示器。
- **让时间戳贯穿每一条消息，** 包括客户端响应，使客户端可以像使用兰波特时钟那样跨节点携带因果关系。
- **在测试中使用一个专用的时间源。** 像示例中那样注入物理时钟；模拟偏差、向后调整，以及一个时钟快了一个小时的节点。
- **读取不确定性。** 当一次在时间戳 `t` 处的读取看到一个戳记略高于 `t` 但处于最大偏移之内的值时，你无法分辨它在真实时间中是否发生在读取之前。CockroachDB 会在一个更高的时间戳处重启这样的读取。

## 已知应用

- CockroachDB 把 HLC 时间戳用于 MVCC 版本和事务排序，并带有一个配置的最大时钟偏移。
- YugabyteDB 把混合逻辑时钟用于它的分布式事务和 MVCC。
- MongoDB 的集群时间自 3.6 版本起被用于因果一致性会话，它是一个由 Tyulenev 及其同事描述的混合逻辑时钟。
- Joshi 的目录描述了一个用于在一个键值存储中为值标注版本的混合时钟，它建立在兰波特时钟之上。

## 相关模式

- [兰波特时钟](../兰波特时钟/)：纯粹逻辑的祖先；HLC 给它加上了物理时间。
- [时钟约束等待](../时钟约束等待/)：等待时钟的不确定性过去以提供外部一致性，常常建立在 HLC 时间戳之上。
- [版本化值](../版本化值/)：在版本之下存储值；HLC 时间戳是一种常见的版本格式。
- [版本向量](../版本向量/)：追踪每个节点的历史以检测并发，而这是 HLC 做不到的。
- [代时钟](../代时钟/)：对领导期而不是单个事件进行排序。
- [追随者读取](../追随者读取/)：在一个安全的 HLC 时间戳处从追随者提供读取，是使用这种时钟的一种常见方式。
- [复制日志](../复制日志/)：当一个单一的领导者对写入进行排序时，它是全序的另一个来源。

## 参考文献与延伸阅读

- Sandeep S. Kulkarni、Murat Demirbas、Deepak Madappa、Bharadwaj Avva 和 Marcelo Leone，“Logical Physical Clocks”，Proceedings of the 18th International Conference on Principles of Distributed Systems（OPODIS），Springer，2014 年。扩展版本作为布法罗大学的技术报告：<https://cse.buffalo.edu/tech-reports/2014-04.pdf>
- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。“Hybrid Clock”一章。<https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi，“Hybrid Clock”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/hybrid-clock.html>
- Leslie Lamport，“Time, Clocks, and the Ordering of Events in a Distributed System”，*Communications of the ACM* 21(7)，1978 年。<https://lamport.azurewebsites.net/pubs/time-clocks.pdf>
- Spencer Kimball 和 Irfan Sharif，“Living without atomic clocks: Where CockroachDB and Spanner diverge”，Cockroach Labs 博客。<https://www.cockroachlabs.com/blog/living-without-atomic-clocks/>
- James C. Corbett 及其同事，“Spanner: Google's Globally-Distributed Database”，OSDI，2012 年。<https://research.google/pubs/spanner-googles-globally-distributed-database-2/>
- Misha Tyulenev 及其同事，“Implementation of Cluster-wide Logical Clock and Causal Consistency in MongoDB”，Proceedings of the ACM SIGMOD International Conference on Management of Data，2019 年。
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 8 章“Unreliable Clocks”。<https://dataintensive.net/>
- Wikipedia，“Clock synchronization”。<https://en.wikipedia.org/wiki/Clock_synchronization>
