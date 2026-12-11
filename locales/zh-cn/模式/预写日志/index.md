---
title: 预写日志
slug: 预写日志
category: distributed-systems
kind: pattern
summary: 在应用每一个状态变化之前，把它持久地记录在一个只追加的日志中，使一个崩溃的进程可以通过重放日志来重建它的状态。
aliases:
  - WAL
  - 提交日志
  - 重做日志
  - Commit Log
  - Redo Log
tags:
  - durability
  - storage
  - recovery
  - distributed-systems
related:
  - 分段日志
  - 低水位标记
  - 高水位标记
  - 复制日志
  - 事件溯源
  - 快照
  - 变更数据捕获
  - 领导者与追随者
---
# 预写日志

## 概要

预写日志（WAL）是一个只追加的文件，服务器在触碰它的主数据结构之前，先在其中记录它打算进行的每一个变化，并强制把那条记录写入稳定的存储。如果进程崩溃了，它会在重启时读取日志并重放这些变化，以达到它曾向调用者承诺的同一个状态。你所依赖的几乎每一个数据库、消息代理和共识系统都建立在一个预写日志之上。

## 别名

WAL、提交日志（Commit Log，Apache Cassandra 使用的名称，宽泛地说也是 Apache Kafka 使用的名称）、重做日志（Redo Log，MySQL 的 InnoDB 存储引擎使用的名称），以及日志（Journal，在文件系统中）。

## 意图

在不必为每一次变化都付出把复杂的数据结构写入磁盘的代价的情况下保证[持久性](https://en.wikipedia.org/wiki/Durability_(database_systems))：让一次廉价的顺序追加变得持久，向客户端确认，然后再更新昂贵的数据结构，因为知道它们总是可以从日志中重建出来。

## 问题

设想一个库存服务，它把库存水平保存在一个内存中的映射里，因为预留必须很快。一位客户预留了一款热门电水壶的最后三件。服务更新了映射，回答“已预留”，而一秒钟之后机器断电了。在重启时，映射已经没了。如果服务一直在定期地把映射写入磁盘，它现在持有的是 30 秒之前的一份副本，上面说电水壶仍然有货。你会把它们卖两次。

显而易见的修复方法是在每一次变化之后把整个映射（或者一个 B 树页面，或者一个索引）写入磁盘，这既慢，又仍然不安全。磁盘上的数据结构跨越许多个块，而在一次多块更新的中途发生的一次崩溃会留下一个被撕裂的、一半旧一半新的结构，它甚至可能无法被解析。对分散页面的随机写入也远比顺序写入慢，无论是在机械硬盘上还是在 SSD 上。

所以你需要两件方向相反的事情：每一个已确认的变化都必须能挺过一次崩溃，而主数据结构必须被惰性地、批量地更新。预写日志调和了两者。

## 背景与制约因素

- **已确认意味着持久。** 一旦你告诉一个调用者“完成了”，一次崩溃绝不能撤销它。这需要在回复之前进行一次成功的 [fsync](https://en.wikipedia.org/wiki/Sync_(Unix))（或者一次等价的刷新）。
- **顺序写入是廉价的；随机写入则不然。** 追加到一个文件的末尾是一个存储设备所能提供的最快的持久写入。
- **崩溃会在最糟糕的时刻发生。** 一次断电可能会在一次写入的中途打断它，在一个文件的末尾留下一条不完整的记录。
- **恢复时间很重要。** 一个永远增长的日志需要永远的时间来重放。
- **顺序很重要。** 在“把库存设置为 10”之前重放“预留 3”，与反过来重放得到的答案是不同的。日志必须保留变化被接受的顺序。
- **吞吐量同样重要。** 根据设备的不同，每个请求调用一次 fsync 可能会把你限制在每秒几百或几千次写入。

## 解决方案

在改变状态之前，把变化序列化为一个日志条目，把它追加到单个文件的末尾，并把那个文件刷新到稳定的存储中。只有在刷新成功之后，你才把变化应用到内存中的状态（或者磁盘上的页面）并进行回复。在启动时，从头读取日志，按顺序应用每一个完整的条目，并丢弃末尾任何不完整的条目，因为它从未被确认过。

参与者有：

- **日志条目**：对一个变化的自包含描述，带有一个单调递增的索引（有时被称为日志序列号，即 LSN）以及一个校验和，使恢复可以检测到一次被撕裂的写入。
- **日志写入者**：按顺序追加条目，刷新它们，并分配索引。每个日志恰好一个写入者，所以磁盘上的顺序就是接受的顺序。
- **状态机**：日志所保护的内存中的映射、B 树或索引。它必须确定性地应用条目：同样的条目以同样的顺序总是产生同样的状态。
- **恢复读取者**：在重启时扫描日志，验证校验和，把有效的条目重放到状态机中，并截断损坏的尾部。
- **检查点**：状态机的一个周期性快照，标注着它所包含的最后一个日志索引，使恢复可以从快照而不是从时间的起点开始。

日志是服务器近期历史的事实来源；数据结构是日志效果的一个缓存。这种反转是这个模式的核心，也正是让[事件溯源](../事件溯源/)在应用程序层面得以工作的那个洞见。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Inventory server
    participant W as Write-ahead log
    participant D as Disk
    participant M as In-memory state
    C->>S: reserve(sku, 3)
    S->>S: validate against current state
    S->>W: append entry #42
    W->>D: write + fsync
    D-->>W: durable
    S->>M: apply entry #42
    S-->>C: reserved
    Note over S,D: After a crash: read log, verify checksums, replay entries 1..42 into M
```

服务器根据当前的状态校验请求，但它还不修改那个状态。它追加条目并等待刷新。只有在那之后，它才应用变化并进行回复。如果崩溃发生在刷新之前，客户端从未收到答复，而条目要么不存在，要么被撕裂了；恢复会丢弃它。如果崩溃发生在刷新之后，恢复会重放这个条目，而状态与客户端被告知的情况相符。

## 示例

下面的日志把每一个条目组帧为一个 4 字节的长度、一个 4 字节的[循环冗余校验](https://en.wikipedia.org/wiki/Cyclic_redundancy_check)（CRC-32）以及一个 JSON 负载。恢复会在第一个不完整或者校验和不通过的帧处停止，并在那里截断文件。追加通过一个 Promise 链进行串行化，使索引顺序和文件顺序总是一致。

```typescript
import { open, readFile, truncate, type FileHandle } from "node:fs/promises";

export type InventoryCommand =
  | { type: "set-stock"; sku: string; quantity: number }
  | { type: "reserve"; sku: string; orderId: string; quantity: number };

export interface LogEntry {
  index: number;
  command: InventoryCommand;
}

const HEADER_BYTES = 8;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export class WriteAheadLog {
  private tail: Promise<unknown> = Promise.resolve();

  private constructor(private readonly handle: FileHandle, private nextIndex: number) {}

  /** Replays every valid entry through apply, drops a torn tail, and opens for appending. */
  static async open(path: string, apply: (entry: LogEntry) => void): Promise<WriteAheadLog> {
    let data: Buffer;
    try {
      data = await readFile(path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      data = Buffer.alloc(0);
    }

    let offset = 0;
    let nextIndex = 1;
    while (offset + HEADER_BYTES <= data.length) {
      const length = data.readUInt32BE(offset);
      const checksum = data.readUInt32BE(offset + 4);
      const end = offset + HEADER_BYTES + length;
      if (end > data.length) break; // partial write at the tail
      const payload = data.subarray(offset + HEADER_BYTES, end);
      if (crc32(payload) !== checksum) break; // torn or corrupt entry
      const entry = JSON.parse(payload.toString("utf8")) as LogEntry;
      apply(entry);
      nextIndex = entry.index + 1;
      offset = end;
    }
    if (offset < data.length) await truncate(path, offset);

    const handle = await open(path, "a");
    return new WriteAheadLog(handle, nextIndex);
  }

  /** Resolves only after the entry is on stable storage. */
  append(command: InventoryCommand): Promise<LogEntry> {
    const result = this.tail.then(async () => {
      const entry: LogEntry = { index: this.nextIndex, command };
      const payload = Buffer.from(JSON.stringify(entry), "utf8");
      const header = Buffer.alloc(HEADER_BYTES);
      header.writeUInt32BE(payload.length, 0);
      header.writeUInt32BE(crc32(payload), 4);
      await this.handle.write(Buffer.concat([header, payload]));
      await this.handle.datasync();
      this.nextIndex++;
      return entry;
    });
    this.tail = result.catch(() => undefined);
    return result;
  }

  close(): Promise<void> {
    return this.handle.close();
  }
}
```

库存存储拥有状态，并且从不在不经过日志的情况下修改它。注意，应用函数在恢复期间和正常运行期间都会被使用，这正是保证重放后的状态等于实时状态的原因。

```typescript
export class InsufficientStockError extends Error {
  constructor(readonly sku: string, readonly available: number) {
    super("Only " + available + " units of " + sku + " available");
    this.name = "InsufficientStockError";
  }
}

export class InventoryStore {
  private readonly stock = new Map<string, number>();
  private readonly reservations = new Set<string>();
  private log!: WriteAheadLog;

  static async open(logPath: string): Promise<InventoryStore> {
    const store = new InventoryStore();
    store.log = await WriteAheadLog.open(logPath, (entry) => store.apply(entry.command));
    return store;
  }

  available(sku: string): number {
    return this.stock.get(sku) ?? 0;
  }

  async setStock(sku: string, quantity: number): Promise<void> {
    const entry = await this.log.append({ type: "set-stock", sku, quantity });
    this.apply(entry.command);
  }

  async reserve(sku: string, orderId: string, quantity: number): Promise<void> {
    if (this.reservations.has(orderId)) return; // already reserved: idempotent
    const available = this.available(sku);
    if (available < quantity) throw new InsufficientStockError(sku, available);
    const entry = await this.log.append({ type: "reserve", sku, orderId, quantity });
    this.apply(entry.command);
  }

  private apply(command: InventoryCommand): void {
    switch (command.type) {
      case "set-stock":
        this.stock.set(command.sku, command.quantity);
        break;
      case "reserve":
        this.stock.set(command.sku, this.available(command.sku) - command.quantity);
        this.reservations.add(command.orderId);
        break;
    }
  }

  close(): Promise<void> {
    return this.log.close();
  }
}

// Usage
const store = await InventoryStore.open("/var/lib/inventory/wal.log");
await store.setStock("KETTLE-01", 3);
await store.reserve("KETTLE-01", "order-9001", 3);
console.log(store.available("KETTLE-01")); // 0, and still 0 after a crash and restart
await store.close();
```

有一个微妙的缺口：`reserve` 在追加完成之前进行校验，所以针对同一款电水壶的两个并发预留可能都会通过校验。真实的系统通过让所有的命令都经过单个队列（参见[单一更新队列](../单一更新队列/)），或者通过在 `apply` 内部再次校验并记录一个拒绝条目，来弥补这个缺口。

## 何时使用

- 你把状态保存在内存中或者复杂的磁盘结构中，并且在一次崩溃之后绝不能丢失已确认的变化。
- 你在构建一个存储引擎、一个消息代理、一个协调服务，或者任何其客户端依赖于“已确认意味着持久”的服务器。
- 你在节点之间复制状态：日志成为[领导者与追随者](../领导者与追随者/)和[复制日志](../复制日志/)中的复制单元。
- 你想用一个有序的变化流为下游的消费者提供数据，就像[变更数据捕获](../变更数据捕获/)通过读取一个数据库的日志所做的那样。
- 写入频繁而且很小，而你想对更新索引或页面这项昂贵的工作进行批处理。

## 何时不使用

- 你的状态已经存在于一个提供事务的数据库中。数据库有一个预写日志；在它之上再加上你自己的日志只会让写入加倍。
- 数据是一个你可以从一个事实来源重建的、一次性的缓存。你并不需要的持久性，就是你白白付出的延迟。
- 变化很少发生，而状态很小。写一个新文件并把它原子地重命名覆盖旧文件更简单。
- 你实际上想要的是一份你会查询和投影的、业务层面的领域事实历史。那是[事件溯源](../事件溯源/)：预写日志是一种私有的、低层次的机制，会在检查点之后被截断，而一个事件存储是一份永久的、公开的记录。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 已确认的变化可以挺过崩溃 | 每一次写入都要等待一次刷新，这增加了延迟 |
| 顺序追加是可用的最快的持久写入 | 除非你建立检查点并进行清理，否则日志会无限增长 |
| 被撕裂的写入是可以检测的并且是无害的 | 恢复时间随着自上一个检查点以来的日志量而增长 |
| 主数据结构可以被惰性地、批量地更新 | 每一个变化至少被写入两次（日志和数据） |
| 日志同时还可以充当复制流和变化数据流 | 确定性的重放约束了你编写改变状态的代码的方式 |

核心矛盾在于持久性与延迟之间。在每一次追加时刷新，让每一次写入都尽可能安全，也和设备所允许的一样慢。降低刷新的频率，或者在刷新之前就进行确认，可以提高吞吐量，但会打开一个已确认的写入可能会丢失的时间窗口。大多数生产系统用组提交（group commit）来解决这个问题：许多并发的追加共享一次刷新，所以每个请求的延迟大致保持在一次刷新，而吞吐量随着并发度而扩展。显式地决定你的调用者可以容忍怎样的丢失窗口（如果有的话），并把它记录在文档中。

## 实现要点

- **刷新就是刷新。** 在 Linux 上，对于一个以追加模式打开的只追加文件，`fdatasync` 通常就足够了，但在你第一次创建文件时，目录条目也需要一次 `fsync`。有些磁盘和虚拟机会确认它们并没有执行的刷新；在你要部署的硬件上进行测试。
- **组提交。** 把几百微秒内的追加收集起来，在一次调用中写入它们，刷新一次，然后兑现它们所有的 Promise。这是最大的一项吞吐量提升。
- **为每一个条目计算校验和。** 没有校验和，你就无法分辨一个被撕裂的尾部和有效的数据，而重放垃圾比丢失它更糟糕。
- **建立检查点并进行清理。** 定期地为状态拍摄快照，记录它们所覆盖的日志索引，并删除更早的日志数据。使用一个[分段日志](../分段日志/)，使清理可以删除整个文件，并使用一个[低水位标记](../低水位标记/)来决定什么是可以安全删除的。目录中的[快照](../快照/)条目针对事件溯源的聚合讲述了同样的思想。
- **幂等的应用。** 如果一次崩溃可能发生在应用一个条目与记录你已经应用了它之间，重放可能会把它应用两次。让条目是幂等的，或者在状态旁边追踪最后一个已应用的索引。
- **重做与撤销。** 示例是一个重做日志：条目描述的是新的值。建立在 ARIES 设计之上的数据库还会记录撤销信息，使未提交的事务可以在一次崩溃之后被回滚。
- **测试崩溃，而不仅仅是代码。** 在一个循环中在随机的点杀死进程，重启，并把恢复后的状态与已确认的操作进行比较。在随机的字节偏移处截断日志文件，以检验对被撕裂的尾部的处理。

## 已知应用

- PostgreSQL 在修改数据页面之前把每一个变化写入它的预写日志，并把同一个预写日志流式传输到副本。
- SQLite 提供了一种 WAL 日志模式，在这种模式下，变化被追加到一个单独的文件中，并在之后通过检查点写入数据库。
- MySQL 的 InnoDB 存储引擎使用一个重做日志进行崩溃恢复。
- Apache Cassandra 在更新内存中的 memtable 之前，把每一次写入追加到一个提交日志中。
- etcd 在把 Raft 日志条目应用到它的键值存储之前，把它们持久化到一个预写日志中。
- Apache Kafka 把这个思想推到了极致：它的分区日志既是持久的记录，也是消费者读取的数据。
- 诸如 ext4 和 NTFS 之类的日志文件系统在应用元数据变化之前，先把它们记录在一个日志中。

## 相关模式

- [分段日志](../分段日志/)：把预写日志拆分成文件，使旧的部分可以被廉价地删除。
- [低水位标记](../低水位标记/)：标记出一个点，低于它的预写日志条目已经不再需要。
- [高水位标记](../高水位标记/)：标记出一个点，直到它为止的被复制的预写日志条目已经被提交。
- [复制日志](../复制日志/)：一个被复制到一组节点并通过共识保持一致的预写日志。
- [领导者与追随者](../领导者与追随者/)：领导者的预写日志就是追随者所复制的流。
- [事件溯源](../事件溯源/)：应用程序层面的近亲，其中领域事件的日志是永久的事实来源。
- [变更数据捕获](../变更数据捕获/)：读取一个数据库的预写日志，把变化发布给其他系统。
- [快照](../快照/)：让恢复可以跳过日志大部分内容的检查点。

## 参考文献与延伸阅读

- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。“Write-Ahead Log”一章。<https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi，“Write-Ahead Log”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/write-ahead-log.html>
- C. Mohan、Don Haderle、Bruce Lindsay、Hamid Pirahesh 和 Peter Schwarz，“ARIES: A Transaction Recovery Method Supporting Fine-Granularity Locking and Partial Rollbacks Using Write-Ahead Logging”，*ACM Transactions on Database Systems* 17(1)，1992 年。<https://doi.org/10.1145/128765.128770>
- Jim Gray 和 Andreas Reuter，*Transaction Processing: Concepts and Techniques*，Morgan Kaufmann，1993 年。
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 3 章和第 5 章。<https://dataintensive.net/>
- Jay Kreps，“The Log: What every software engineer should know about real-time data's unifying abstraction”，LinkedIn Engineering 博客，2013 年。
- PostgreSQL 文档，“Write-Ahead Logging (WAL)”。<https://www.postgresql.org/docs/current/wal-intro.html>
- SQLite 文档，“Write-Ahead Logging”。<https://www.sqlite.org/wal.html>
- Wikipedia，“Write-ahead logging”。<https://en.wikipedia.org/wiki/Write-ahead_logging>
