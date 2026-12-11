---
title: 低水位标记
slug: 低水位标记
category: distributed-systems
kind: pattern
summary: 追踪仍然有人需要的最低日志索引，并把低于它的一切都视为可以安全丢弃的。
aliases:
  - 低水位线
  - 日志起始偏移量
  - Low Watermark
  - Log Start Offset
tags:
  - log-management
  - storage
  - replication
  - distributed-systems
related:
  - 预写日志
  - 分段日志
  - 高水位标记
  - 复制日志
  - 快照
  - 领导者与追随者
  - 追随者读取
---
# 低水位标记

## 概要

低水位标记是一个日志中的索引，它表示“低于这个点的任何东西都不再需要了”。标记之下的一切要么已被一个快照覆盖，要么已经超出了一个保留窗口，要么已经被每一个重要的读取者消费过了，所以一个清理器可以删除它。这个模式把日志清理从一种猜测变成了一条整个系统都可以据以推理的规则。

## 别名

低水位线（Low Watermark）。Apache Kafka 把它按分区暴露为日志起始偏移量（log start offset）。在 Raft 的实现中，它通常表现为快照的最后包含索引。

## 意图

让一个[预写日志](../预写日志/)可以安全地收缩：根据仍然依赖于日志的一切，计算出必须保留的最低索引，并只允许移除低于那个索引的条目。

## 问题

设想一个由三个节点组成的订单撮合服务，它把它的日志从一个领导者复制到两个追随者。每 10 分钟，每一个节点都会为它的订单簿拍摄快照。磁盘上的日志不断增长，于是一位工程师加了一个 cron 作业，删除早于最新快照的日志分段。

它运行了好几个星期。然后，一个追随者为了一次内核升级而暂停了 25 分钟。在它停机期间，领导者拍摄了两次快照，并删除了它们之后的日志。当这个追随者回来并请求从索引 1,804,220 开始的条目时，它们已经不在了。领导者帮不上忙，追随者追赶不上，而一位运维人员不得不在凌晨 3 点手工重建它。

相反的错误同样真实存在。一个为一个已退役的分析副本保留的 PostgreSQL 复制槽，阻止了主库移除任何它尚未消费的 WAL。没有人注意到这一点，直到主库的磁盘被填满，数据库停止接受写入。

两种故障都来自同一个缺口：没有一个单一的、显式的值，根据谁仍然需要日志来计算出日志必须回溯到多远。

## 背景与制约因素

- **磁盘是有限的。** 一个从不清理的日志最终会让服务停止。
- **有好几方依赖于旧的条目。** 恢复需要最后一个快照之后的条目；落后的追随者需要它们尚未获取的条目；消费者需要它们尚未处理的条目。
- **有些依赖方不应当拥有否决权。** 一个已经离线一天的追随者应当从一个快照重建，而不是被允许永远地钉住日志。
- **清理应当是廉价的。** 删除单个的条目代价高昂；删除整个文件则不然。
- **标记绝不能后退。** 一旦条目被删除，它们就无法再回来，所以在删除之后计算出的任何值都必须至少和以前一样高。

## 解决方案

为每一个日志维护一个低水位标记。周期性地把它计算为那些仍然重要的位置中的最小值，对它进行钳制使它永远不会减小，并让一个后台清理器删除严格低于它的一切。

计算它有两种常见的方式，而许多系统会把两者结合起来：

- **基于快照。** 在一个包含直到索引 N 的每一个条目的快照之后，恢复就不再需要条目 1 到 N，所以候选标记是 N + 1。Raft、etcd 和 Apache ZooKeeper 都以这种方式工作。
- **基于时间或基于大小。** 早于一个保留期限的条目，或者超出一个总大小预算的条目，都位于标记之下，无论谁读取过它们。Kafka 默认的保留策略以这种方式工作，因为消费者被期望能够跟上，否则就会丢失数据。

在两者之上，一个把它的日志流式传输给追随者或消费者的领导者会把候选值降低到仍然被读取的最旧位置，但只针对那些活跃的、并且没有落后太多的读取者。落后超过一个上限的读取者会失去它们的否决权，并且必须从一个快照开始追赶。

参与者有：

- **日志**：通常是一个[分段日志](../分段日志/)，使清理可以移除整个文件。
- **快照存储**：报告最新的持久快照所覆盖的索引。
- **进度追踪器**：报告每一个追随者或消费者将要读取的下一个索引，以及它最后一次被看到的时间。
- **低水位标记计算器**：把这些输入与策略（落后上限、陈旧超时、保留期）结合成一个单一的索引。
- **清理器**：把标记应用到日志上，并报告是什么限制了它，使运维人员可以看到磁盘为什么没有收缩。

## 结构

```mermaid
flowchart LR
    D["Deleted segments<br/>(below low-water mark)"] --- L["Low-water mark<br/>first index kept"]
    L --- K["Entries kept for recovery<br/>and lagging followers"]
    K --- H["High-water mark<br/>last committed index"]
    H --- U["Uncommitted tail"]
```

从左到右阅读日志。低水位标记之前的一切都已经不在了。在低水位标记与[高水位标记](../高水位标记/)之间的是仍然被保留的已提交条目，要么是因为最新的快照没有包含它们，要么是因为一个追随者仍然需要它们。在高水位标记之后的是存在于领导者上、但尚未被提交的条目。两个标记都只会向右移动。

## 示例

下面的清理器运行在一个订单撮合服务的领导者上。它从快照开始，为那些处于落后上限之内的活跃追随者降低标记，从不让标记后退，并报告是哪一个输入限制了它。

```typescript
export interface TruncatableLog {
  readonly firstIndex: number;
  readonly lastIndex: number;
  removeSegmentsBelow(lowWaterMark: number): Promise<number>;
}

export interface SnapshotStore {
  latest(): Promise<{ lastIncludedIndex: number } | undefined>;
}

export interface ReaderProgress {
  readerId: string;
  nextIndex: number; // next entry this reader will request
  lastSeenAt: number; // epoch milliseconds
}

export interface CleanerOptions {
  maxLagEntries: number; // readers further behind must use a snapshot
  staleReaderMs: number; // readers silent this long lose their veto
  now?: () => number;
}

export interface CleanResult {
  lowWaterMark: number;
  limitedBy: string;
  segmentsRemoved: number;
}

export class LogCleaner {
  private lowWaterMark: number;
  private readonly now: () => number;

  constructor(
    private readonly log: TruncatableLog,
    private readonly snapshots: SnapshotStore,
    private readonly readers: () => ReaderProgress[],
    private readonly options: CleanerOptions,
  ) {
    this.lowWaterMark = log.firstIndex;
    this.now = options.now ?? Date.now;
  }

  get current(): number {
    return this.lowWaterMark;
  }

  async runOnce(): Promise<CleanResult> {
    const snapshot = await this.snapshots.latest();
    if (!snapshot) {
      return { lowWaterMark: this.lowWaterMark, limitedBy: "no snapshot yet", segmentsRemoved: 0 };
    }

    let candidate = snapshot.lastIncludedIndex + 1;
    let limitedBy = "snapshot";
    const now = this.now();

    for (const reader of this.readers()) {
      const active = now - reader.lastSeenAt <= this.options.staleReaderMs;
      const withinLag = this.log.lastIndex - reader.nextIndex <= this.options.maxLagEntries;
      if (active && withinLag && reader.nextIndex < candidate) {
        candidate = reader.nextIndex;
        limitedBy = "reader " + reader.readerId;
      }
    }

    if (candidate <= this.lowWaterMark) {
      return { lowWaterMark: this.lowWaterMark, limitedBy, segmentsRemoved: 0 };
    }
    this.lowWaterMark = candidate; // monotonic: only ever moves forward
    const segmentsRemoved = await this.log.removeSegmentsBelow(candidate);
    return { lowWaterMark: candidate, limitedBy, segmentsRemoved };
  }

  start(intervalMs: number, onResult: (result: CleanResult) => void): () => void {
    let running = false;
    const timer = setInterval(async () => {
      if (running) return; // skip a tick rather than overlap
      running = true;
      try {
        onResult(await this.runOnce());
      } catch (error) {
        console.error("log cleaner failed", error);
      } finally {
        running = false;
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }
}
```

领导者把清理器连接到它的日志、它的快照存储以及它为了复制而已经在追踪的追随者进度上。当一个追随者请求一个低于低水位标记的条目时，领导者转而用一个快照来应答。

```typescript
declare const orderLog: TruncatableLog & { read(from: number, max: number): Promise<unknown[]> };
declare const snapshotStore: SnapshotStore & { open(): Promise<ReadableStream<Uint8Array>> };
declare const followerProgress: Map<string, ReaderProgress>;

const cleaner = new LogCleaner(orderLog, snapshotStore, () => [...followerProgress.values()], {
  maxLagEntries: 5_000_000,
  staleReaderMs: 15 * 60_000,
});

const stopCleaner = cleaner.start(30_000, (result) => {
  if (result.segmentsRemoved > 0 || result.limitedBy.startsWith("reader")) {
    console.info("low-water mark " + result.lowWaterMark + " (limited by " + result.limitedBy + ")");
  }
});

type FetchReply =
  | { kind: "entries"; entries: unknown[] }
  | { kind: "install-snapshot"; stream: ReadableStream<Uint8Array> };

async function handleFetch(followerId: string, fromIndex: number): Promise<FetchReply> {
  followerProgress.set(followerId, { readerId: followerId, nextIndex: fromIndex, lastSeenAt: Date.now() });
  if (fromIndex < cleaner.current) {
    return { kind: "install-snapshot", stream: await snapshotStore.open() };
  }
  return { kind: "entries", entries: await orderLog.read(fromIndex, 1_000) };
}

process.once("SIGTERM", stopCleaner);
```

问题故事中的那个追随者在 25 分钟之后回来了，它要么仍然处于落后上限之内（而它的位置为它保留了日志），要么已经超出了上限（而它会收到一个快照）。无论哪种情况，它都无需人工干预就能恢复。

## 何时使用

- 你保留着一个[预写日志](../预写日志/)或[复制日志](../复制日志/)，并且必须在系统运行时回收空间。
- 你会定期拍摄快照，并希望恢复从它们开始。
- 追随者、副本或消费者以不同的速度读取你的日志，而其中有些可能会离线一段时间。
- 你需要向运维人员解释日志为什么在收缩或者没有收缩。
- 你的日志是只追加的并以分段的形式存储，所以丢弃一个前缀是廉价的。

## 何时不使用

- 日志是永久的记录，绝不能被截断，就像在一个[事件溯源](../事件溯源/)存储或者一个审计跟踪中那样。那里的快照可以加快读取，但并不授权删除。
- 你需要决定读取者可以看到哪些条目。那是[高水位标记](../高水位标记/)，它标记着日志另一端的提交点。
- 你需要移除特定的记录，而不是一个前缀：例如每一个键的被取代的值。那是按键进行的日志压缩，它会重写分段。
- 你在一个流处理器中追踪事件时间的进度（Apache Flink 或 Apache Beam 的“水位线”）。那是一个恰好共享了一个名字的不同概念：它估计的是输入有多完整，而不是什么可以被删除。
- 每一个读取者都是一个其数据绝不能丢失的持久消费者，而你无法承受一条快照路径。这时保留必须跟随最慢的消费者，你应当对落后发出告警，而不是给它设置上限。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 磁盘使用是有界的、可预测的 | 清理只和最新的快照一样新 |
| 一个单一的、可解释的值支配着删除 | 落后超过上限的读取者需要一次快照传输，这代价高昂 |
| 可以有意地保护落后的追随者 | 为读取者保留标记，是用磁盘空间换取它们的便利 |
| 天然地与分段日志配合 | 基于快照的标记需要确定性的、一致的快照 |
| 单调的标记让推理和测试变得简单 | 又多了一个需要监控和调优的后台进程 |

核心矛盾在于回收空间与服务缓慢的读取者之间。一个只跟随快照的标记让磁盘保持小巧，但会迫使每一个落后的追随者都经历一次完整的快照传输，而快照可能比它所错过的日志大得多。一个等待每一个读取者的标记对追随者很友好，直到其中一个死亡而磁盘被填满。一个落后上限（以条目、字节或时间计）和一个陈旧超时，在两者之间给了你一个显式的调节旋钮。PostgreSQL 的 `max_slot_wal_keep_size` 设置正是为此而存在的。

## 实现要点

- **先拍摄快照，再推进。** 只在快照已经持久化（包括一个已刷新的目录条目）之后才提高标记。一个跑在一个丢失的快照之前的标记会丢失数据。
- **绝不后退。** 持久化标记，或者在启动时从剩余的第一个分段推导出它，并把每一个计算出的候选值钳制为至少等于当前值。
- **报告是什么限制了标记。** 当磁盘增长时，仪表盘上的一句“受读取者 follower-3 限制”可以节省大量的调试时间。
- **限制快照传输。** 安装一个快照会与正常的复制争夺带宽。分块流式传输它并对它进行限速。
- **与保留策略结合起来。** 基于时间的保留给了消费者一个可预测的保证（“7 天的历史”），而基于快照的标记保护了恢复。许多系统会保留两者中较晚的那一个。
- **测试边缘情况。** 模拟一个恰好在上限之下停止的追随者、一个恰好在上限之上停止的追随者，以及一个恰好在它的分段被删除时回来的追随者。

## 已知应用

- Raft 论文描述了通过快照进行的日志压缩：一旦一个快照被写入，直到它的最后包含索引为止的日志就可以被丢弃，而落后的追随者会通过一个 InstallSnapshot 调用收到快照。
- etcd 拍摄 Raft 快照并释放较旧的预写日志文件；此外，它的键值存储会压缩低于一个选定修订版本的修订历史。
- Apache ZooKeeper 写入周期性的快照和事务日志，而它的清除设置会移除旧的快照和日志，同时保留一个配置数量的最近快照。
- Apache Kafka 通过基于时间或基于大小的保留，或者显式地通过 DeleteRecords API，推进每一个分区的日志起始偏移量。
- PostgreSQL 在检查点之后移除或回收 WAL 分段，为复制槽保留额外的 WAL，并用 `max_slot_wal_keep_size` 为这种保留设置上限。

## 相关模式

- [预写日志](../预写日志/)：低水位标记让你可以丢弃其前缀的那个日志。
- [分段日志](../分段日志/)：让丢弃一个前缀变成删除文件的问题。
- [高水位标记](../高水位标记/)：另一端的提交点；低水位标记总是位于它或者它之下。
- [快照](../快照/)：让旧的条目变得多余的检查点。
- [复制日志](../复制日志/)：一个复制日志中落后的追随者是保留标记的主要原因。
- [领导者与追随者](../领导者与追随者/)：领导者追踪追随者的进度，并为那些落后的追随者提供快照。
- [追随者读取](../追随者读取/)：提供读取服务的追随者必须保持相当新的状态，这让落后上限对用户变得可见。

## 参考文献与延伸阅读

- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。“Low-Water Mark”一章。<https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi，“Low-Water Mark”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/low-watermark.html>
- Diego Ongaro 和 John Ousterhout，“In Search of an Understandable Consensus Algorithm”，USENIX Annual Technical Conference，2014 年，第 7 节关于日志压缩。<https://raft.github.io/raft.pdf>
- Diego Ongaro，*Consensus: Bridging Theory and Practice*，博士论文，斯坦福大学，2014 年。
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。<https://dataintensive.net/>
- etcd 文档，“Maintenance”（历史压缩与碎片整理）。<https://etcd.io/docs/v3.5/op-guide/maintenance/>
- PostgreSQL 文档，“Replication”配置，包括 `max_slot_wal_keep_size`。<https://www.postgresql.org/docs/current/runtime-config-replication.html>
- Apache Kafka 文档，日志保留设置。<https://kafka.apache.org/documentation/>
