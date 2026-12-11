---
title: 分段日志
slug: 分段日志
category: distributed-systems
kind: pattern
summary: 把一个不断增长的日志拆分成一系列有界的分段文件，使旧的数据可以一次删除一个文件，并且启动时只需扫描最新的分段。
aliases:
  - 日志分段
  - 滚动日志
  - Log Segments
  - Rolling Log
tags:
  - storage
  - log-management
  - recovery
  - distributed-systems
related:
  - 预写日志
  - 低水位标记
  - 高水位标记
  - 复制日志
  - 快照
  - 事件溯源
  - 固定分区
---
# 分段日志

## 概要

分段日志把一个逻辑日志存储为一系列物理文件，每一个文件都持有一段连续范围的条目。新的条目进入最新的、活跃的分段；当它达到一个大小或时间限制时，它就会被关闭，并开始一个新的分段。因为旧的数据存在于已关闭的、不可变的文件中，所以清理意味着删除整个文件，而恢复只需要扫描活跃的那一个。

## 别名

日志分段（Log Segments）、滚动日志（Rolling Log）。Apache Kafka 把开始一个新分段的动作称为“滚动”（roll）日志。

## 意图

让一个[预写日志](../预写日志/)在增长时保持可管理：让清理变得廉价，让恢复保持快速，并让单个文件足够小，便于复制、计算校验和以及推理。

## 问题

假设一个支付账本服务把每一笔转账都追加到单个预写日志文件中。一个月之后，这个文件有 400 GB。现在有三件事让人头疼。

第一，清理。一个夜间快照捕获了账本的余额，所以日志中在那个快照之前的一切都是多余的。但你无法廉价地移除一个文件的前 390 GB。操作系统支持截断一个文件的末尾，而不支持截断开头，所以你必须在写入持续到达的同时，把最后的 10 GB 复制到一个新文件中再替换进去。

第二，启动。服务器必须找到日志的末尾以及最后一个有效的条目。对于一个巨大的文件，要找到一个给定的索引位于何处，意味着要从头扫描，或者维护一个单独的索引，而让这个索引保持正确本身就代价高昂。

第三，运维。对一个巨大的文件进行备份、复制到一个新的追随者，或者验证校验和，都很慢，并且是全有或全无的。一个损坏的块就会玷污整个文件。

## 背景与制约因素

- **日志只在末尾增长。** 追加是顺序的；删除发生在开头。单个文件对前者支持得很好，对后者则很差。
- **删除一个文件是廉价而原子的。** 重写一个大文件的开头则两者都不是。
- **读取者需要按索引随机访问。** 正在追赶的追随者和从一个偏移量开始重放的消费者必须能快速找到“条目 1,250,000”。
- **许多小文件同样有代价。** 每一个打开的文件都会占用一个描述符和一些内存；太多的分段会减慢目录列举和查找。
- **恢复仍然必须是正确的。** 只有活跃的分段才可能有一个被撕裂的尾部；已关闭的分段从构造上来说就是完整的。

## 解决方案

把日志分成分段。每一个分段都是一个以它的第一个条目的索引（它的基准索引）命名的文件，并用零填充，使字典序等于数值顺序。恰好有一个分段，即最后一个，是活跃的并接受追加。当活跃的分段超过一个配置的大小（或时间）时，写入者关闭它，并打开一个新的分段，其基准索引是下一个要被写入的索引。

参与者有：

- **分段**：一个（一旦关闭就）不可变的文件，持有从它的基准索引开始、直到下一个分段的基准索引之前的那个条目为止的条目。
- **活跃分段**：唯一一个打开用于写入的分段。
- **分段目录**：分段的有序列表，在启动时仅根据文件名重建。
- **查找**：通过对基准索引进行二分查找，把一个日志索引映射到包含它的那个分段。
- **清理器**：删除那些其最后一个索引低于一个[低水位标记](../低水位标记/)的整个分段。

启动变得廉价：列出目录，从名称中解析出基准索引，并只扫描活跃的分段来找到最后一个条目并截断任何被撕裂的尾部。每一个已关闭分段的最后一个索引就是下一个分段的基准索引减一。

## 结构

```mermaid
flowchart LR
    W[Log writer] -->|append| A
    subgraph Log directory
      S1["00000000000000000001.log<br/>entries 1 to 48,211"]
      S2["00000000000000048212.log<br/>entries 48,212 to 97,530"]
      A["00000000000000097531.log<br/>active segment"]
    end
    R[Reader at index 60,000] -->|binary search on base index| S2
    C[Cleaner] -->|delete when below low-water mark| S1
```

写入者只会触碰活跃的分段。一个请求索引 60,000 的读取者会找到基准索引不超过 60,000 的最后一个分段（第二个文件），并从那里向前读取，根据需要跨入后面的分段。清理器把每一个已关闭分段的最后一个索引与低水位标记进行比较，并移除那些完全低于它的文件。跨越标记的分段会被保留，所以清理稍微有些保守，但永远不需要重写一个文件。

## 示例

为了把重点放在分段上，这个示例把账本条目存储为以换行符分隔的 JSON。在生产环境中，你会用长度和校验和对条目进行组帧，并完全按照[预写日志](../预写日志/)条目所展示的那样刷新它们。

```typescript
import { appendFile, mkdir, readdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

export interface Entry<T> {
  index: number;
  data: T;
}

interface Segment {
  baseIndex: number;
  lastIndex: number; // baseIndex - 1 when empty
  sizeBytes: number;
  path: string;
}

const SUFFIX = ".log";
const segmentName = (baseIndex: number): string => String(baseIndex).padStart(20, "0") + SUFFIX;

async function readSegment<T>(path: string): Promise<{ entries: Entry<T>[]; validBytes: number }> {
  const text = await readFile(path, "utf8");
  const entries: Entry<T>[] = [];
  let validBytes = 0;
  for (const line of text.split("\n")) {
    if (line === "") break;
    try {
      entries.push(JSON.parse(line) as Entry<T>);
      validBytes += Buffer.byteLength(line, "utf8") + 1;
    } catch {
      break; // torn tail from a crash mid-append
    }
  }
  return { entries, validBytes };
}

export class SegmentedLog<T> {
  private segments: Segment[] = [];

  private constructor(private readonly dir: string, private readonly maxSegmentBytes: number) {}

  static async open<T>(dir: string, maxSegmentBytes = 64 * 1024 * 1024): Promise<SegmentedLog<T>> {
    await mkdir(dir, { recursive: true });
    const log = new SegmentedLog<T>(dir, maxSegmentBytes);
    const bases = (await readdir(dir))
      .filter((name) => name.endsWith(SUFFIX))
      .map((name) => Number(name.slice(0, -SUFFIX.length)))
      .sort((a, b) => a - b);

    for (const [i, baseIndex] of bases.entries()) {
      const path = join(dir, segmentName(baseIndex));
      const next = bases[i + 1];
      if (next !== undefined) {
        // Closed segment: its range follows from the file names alone.
        const { size } = await stat(path);
        log.segments.push({ baseIndex, lastIndex: next - 1, sizeBytes: size, path });
      } else {
        // Active segment: the only one that needs a scan.
        const { entries, validBytes } = await readSegment<T>(path);
        const { size } = await stat(path);
        if (validBytes < size) {
          const valid = (await readFile(path)).subarray(0, validBytes);
          await writeFile(path, valid);
        }
        log.segments.push({ baseIndex, lastIndex: entries.at(-1)?.index ?? baseIndex - 1, sizeBytes: validBytes, path });
      }
    }
    return log;
  }

  get firstIndex(): number {
    return this.segments[0]?.baseIndex ?? 1;
  }

  get lastIndex(): number {
    return this.segments.at(-1)?.lastIndex ?? 0;
  }

  async append(data: T): Promise<Entry<T>> {
    let active = this.segments.at(-1);
    if (!active || active.sizeBytes >= this.maxSegmentBytes) active = this.roll();
    const entry: Entry<T> = { index: this.lastIndex + 1, data };
    const line = JSON.stringify(entry) + "\n";
    await appendFile(active.path, line, "utf8"); // flush omitted; see Write-Ahead Log
    active.lastIndex = entry.index;
    active.sizeBytes += Buffer.byteLength(line, "utf8");
    return entry;
  }

  /** Reads up to maxEntries starting at fromIndex, crossing segment boundaries. */
  async read(fromIndex: number, maxEntries: number): Promise<Entry<T>[]> {
    const result: Entry<T>[] = [];
    for (let i = this.findSegment(fromIndex); i >= 0 && i < this.segments.length; i++) {
      const { entries } = await readSegment<T>(this.segments[i]!.path);
      for (const entry of entries) {
        if (entry.index < fromIndex) continue;
        result.push(entry);
        if (result.length === maxEntries) return result;
      }
    }
    return result;
  }

  /** Deletes closed segments whose entries are all below lowWaterMark. */
  async removeSegmentsBelow(lowWaterMark: number): Promise<number> {
    let removed = 0;
    while (this.segments.length > 1 && this.segments[0]!.lastIndex < lowWaterMark) {
      const [oldest] = this.segments.splice(0, 1);
      await unlink(oldest!.path);
      removed++;
    }
    return removed;
  }

  private roll(): Segment {
    const segment: Segment = {
      baseIndex: this.lastIndex + 1,
      lastIndex: this.lastIndex,
      sizeBytes: 0,
      path: join(this.dir, segmentName(this.lastIndex + 1)),
    };
    this.segments.push(segment);
    return segment;
  }

  private findSegment(index: number): number {
    let lo = 0;
    let hi = this.segments.length - 1;
    let found = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (this.segments[mid]!.baseIndex <= index) {
        found = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return found === -1 && this.segments.length > 0 ? 0 : found;
  }
}
```

这里，账本追加转账，在某个时间点拍摄一个快照，然后清理器移除快照使之变得多余的每一个分段。

```typescript
interface Transfer {
  transferId: string;
  fromAccount: string;
  toAccount: string;
  amountCents: number;
}

declare function saveBalancesSnapshot(upToIndex: number): Promise<void>;

const ledgerLog = await SegmentedLog.open<Transfer>("/var/lib/ledger/log", 16 * 1024 * 1024);

await ledgerLog.append({ transferId: "t-1001", fromAccount: "acc-17", toAccount: "acc-42", amountCents: 12_500 });
await ledgerLog.append({ transferId: "t-1002", fromAccount: "acc-42", toAccount: "acc-08", amountCents: 3_000 });

// A follower that is behind asks for entries from its last known index.
const batch = await ledgerLog.read(1, 500);
console.log("sending " + batch.length + " entries to follower");

// After a snapshot covers everything up to lastIndex, older segments are redundant.
const snapshotIndex = ledgerLog.lastIndex;
await saveBalancesSnapshot(snapshotIndex);
const removed = await ledgerLog.removeSegmentsBelow(snapshotIndex + 1);
console.log("removed " + removed + " segments; log now starts at " + ledgerLog.firstIndex);
```

注意，`removeSegmentsBelow` 从不触碰活跃的分段，也从不删除一个仍然包含位于标记处或高于标记的条目的分段。如果快照覆盖了索引 97,600，而活跃的分段从 97,531 开始，那么条目 97,531 到 97,600 会一直留在磁盘上，直到那个分段被关闭并且之后的一次清理移除它。

## 何时使用

- 你运行着一个存在时间超过一个检查点间隔的[预写日志](../预写日志/)或[复制日志](../复制日志/)。
- 你需要按照快照、保留时间或大小限制，定期地丢弃旧的日志数据。
- 读取者（追随者、消费者、恢复）必须高效地定位到任意的索引。
- 你想以独立的、有界的块来传送、归档或验证日志数据，例如把已关闭的分段上传到对象存储。
- 启动时间很重要，而你希望恢复只检查最新的文件。

## 何时不使用

- 日志是短命的，并且总是很小，例如一个在每一次批处理作业之后都会被完全重放并删除的日志。一个文件更简单。
- 你想按键拆分数据，使不同的写入者和读取者独立地工作。那是分区，就像[固定分区](../固定分区/)或[键范围分区](../键范围分区/)那样；然后每一个分区都有它自己的分段日志。
- 你需要从日志的中间移除单个的条目，例如为了忘记某一位客户的数据。分段从前端删除范围；记录级别的移除需要日志压缩（重写分段，去掉过时的键）或者使用可删除密钥的加密。
- 你只需要为应用程序诊断轮转文本日志文件。标准的[日志轮转](https://en.wikipedia.org/wiki/Log_rotation)工具无需索引机制就能解决这个问题。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 通过删除文件来移除旧的数据，这既廉价又原子 | 有更多的文件需要打开、列举和管理 |
| 恢复只扫描活跃的分段 | 清理的粒度是整个分段，所以一些多余的数据会滞留 |
| 索引查找是对一个短列表的二分查找 | 跨越分段的读取必须穿越文件边界 |
| 已关闭的分段是不可变的，易于复制、缓存和归档 | 分段大小又是一个需要调优的参数 |
| 损坏被限制在一个分段之内 | 滚动会给写入路径增加一个小的停顿和一次目录更新 |

核心矛盾在于分段大小。小的分段让清理变得精确，让恢复变得快速，但会成倍地增加文件句柄和查找。大的分段让文件数量保持较低，但会更长时间地持有多余的数据，并让活跃分段在启动时扫描得更慢。一个常见的起点是几十兆字节到一吉字节之间，选择的标准是让一天的清理移除少数几个文件，而不是几千个。还要加上一个时间限制，使一个安静的日志仍然会滚动，而它的旧数据最终可以被清除。

## 实现要点

- **按基准索引命名分段。** 用零填充的基准索引让目录列表成为日志的一张完整的、有序的映射，而无需维护一个需要保持一致的单独元数据文件。
- **为每一个分段保留一个偏移量索引。** Kafka 在每一个分段旁边存储一个稀疏的索引文件，把一些条目偏移量映射到字节位置，使一个读取者可以跳到一个分段的中间，而不是扫描它。
- **在滚动时刷新目录。** 创建一个新的分段文件会改变目录；在 Linux 上，对目录调用 `fsync`，使新文件可以挺过一次崩溃。
- **如果可以，就预先分配。** 有些系统会预先以完整的大小创建分段文件（PostgreSQL 的 WAL 文件是固定大小的），这避免了每一次追加时的文件系统元数据更新。
- **绝不要让清理器与读取者竞争。** 一个追随者可能恰好在清理器删除一个分段时读取它。在 POSIX 系统上，一个打开的文件在被取消链接之后仍然可以读取，但一个在删除之后按名称打开文件的读取者会失败。通过[低水位标记](../低水位标记/)进行协调：低于它的读取者必须切换到一个快照。
- **测试边界。** 检验从一个基准索引恰好开始的读取、在一个分段的最后一个条目处的读取，以及跨越好几个分段的读取；在一次滚动之后立即崩溃。

## 已知应用

- Apache Kafka 把每一个分区存储为以基准偏移量命名的分段文件，由诸如 `log.segment.bytes` 和 `log.roll.ms` 之类的设置控制，并根据保留策略删除或压缩整个分段。
- PostgreSQL 把它的 WAL 分成固定大小的分段文件，默认为 16 MB，并在检查点之后回收或移除它们。
- Apache Cassandra 的提交日志由分段组成，一旦它们所包含的全部数据都被刷新到 SSTable 中，这些分段就会被丢弃。
- etcd 的预写日志是一系列文件，一旦一个快照覆盖了较旧的文件，它们就会被释放。

## 相关模式

- [预写日志](../预写日志/)：分段让它变得可管理的那个日志。
- [低水位标记](../低水位标记/)：决定哪些分段可以安全地删除。
- [高水位标记](../高水位标记/)：限定读取者可以看到什么，通常位于活跃分段之内。
- [复制日志](../复制日志/)：追随者从分段日志中获取数据，并保留它们自己的分段日志。
- [快照](../快照/)：让旧的分段变得多余的检查点。
- [事件溯源](../事件溯源/)：事件存储在底层常常使用分段存储。
- [固定分区](../固定分区/)：按键跨日志拆分数据，这是与按位置拆分一个日志不同的维度。

## 参考文献与延伸阅读

- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。“Segmented Log”一章。<https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi，“Segmented Log”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/segmented-log.html>
- Apache Kafka 文档，特别是关于日志配置和日志实现的章节。<https://kafka.apache.org/documentation/>
- Jay Kreps，*I Heart Logs: Event Data, Stream Processing, and Data Integration*，O'Reilly，2014 年。
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 3 章（日志分段与压缩）。<https://dataintensive.net/>
- PostgreSQL 文档，“WAL Configuration”。<https://www.postgresql.org/docs/current/wal-configuration.html>
- Apache Cassandra 文档，“Storage Engine”。<https://cassandra.apache.org/doc/latest/cassandra/architecture/storage-engine.html>
- etcd 源代码，`wal` 包。<https://github.com/etcd-io/etcd/tree/main/server/storage/wal>
