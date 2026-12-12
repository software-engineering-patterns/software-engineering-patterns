---
title: 版本化值
slug: 版本化值
category: distributed-systems
kind: pattern
summary: 把对一个键的每一次更新都存储为一个标注了版本号的新值，使读取者可以看到一致的过去状态，而写入者可以检测到相互冲突的更新。
aliases:
  - 多版本存储
  - MVCC 值
  - Multiversion storage
  - MVCC value
tags:
  - distributed-systems
  - storage
  - concurrency
  - consistency
related:
  - 版本向量
  - 兰波特时钟
  - 混合逻辑时钟
  - 追随者读取
  - 乐观离线锁
  - 低水位标记
  - 时态表
  - 事件溯源
---
# 版本化值

## 概要

版本化值把对一个键的每一次更新都保存为一个单独的条目，并标注上一个单调递增的版本，而不是覆盖之前的值。读取者请求“最新的值”或者“截至版本 N 的值”，而写入者可以让一次更新以它最后看到的版本为条件。这是许多分布式存储中[多版本并发控制](https://en.wikipedia.org/wiki/Multiversion_concurrency_control)（MVCC）、一致快照和监视 API 的存储基础。

## 别名

多版本存储（Multiversion storage）、MVCC 值（MVCC value）。etcd 把版本称为修订（revisions）；Bigtable 和 Spanner 使用时间戳作为版本。

## 意图

通过保存每一个键的多个版本，每一个版本都标注着一个对它进行排序的版本，让一个存储节点可以在过去的一个一致的时间点回答读取，让客户端可以检测到相互冲突的写入，并让副本和监视者可以推理变更的顺序。

## 问题

一个库存服务把库存水平存储在一个复制的键值存储中，每个仓库和 SKU 一个键。一份夜间报告对 40,000 个键上的库存进行求和，这需要好几分钟。在它运行期间，订单不断地预留库存，而发货不断地在仓库之间移动物品。

在原地覆盖的存储之下，报告在一次调拨之前读取了仓库 A，而在调拨之后读取了仓库 B，所以 SKU-42 的十件商品被计算了两次。第二天晚上，相反的情况发生了，十件商品凭空消失了。财务部门无法核对这些数字，因为报告从未看到过存储处于任何一个真实存在过的状态。

与此同时，两位运维人员从不同的屏幕上修正同一个库存数量。两者都读到了 120，一个因为损坏减去了 5，另一个因为找到了一个托盘加上了 30。第二次写入覆盖了第一次，存储最终是 150，而不是 145。数据中没有任何东西表明有一次写入丢失了。

这两个问题来自同一个原因：存储在写入新值的那一刻就忘记了旧值，并且它没有记录任何客户端可以引用的顺序。

## 背景与制约因素

- **长时间的读取需要一个稳定的视图。** 报告、备份和多键读取必须看到一个一致的状态，同时写入仍在继续。
- **读取者不应当阻塞写入者。** 对于一个实时的库存来说，把 40,000 个键锁定好几分钟是不可行的。
- **并发的写入者需要冲突检测。** 一个写入者必须能够说“只有在我读取之后没有人改变过这个键的情况下，才应用这个变更”。
- **副本和监视者需要顺序。** 追随者、缓存和变更订阅者需要知道哪一个更新更新，以及它们错过了什么。
- **存储是有限的。** 永远保留每一个版本会无限增长，所以旧的版本必须被垃圾回收，而又不能破坏仍然需要它们的读取者。
- **版本必须可以跨键进行比较。** 一个快照横跨许多键，所以版本必须是一个存储范围的顺序，而不是一个每键的计数器。

## 解决方案

把存储的键从 `key` 改为 `(key, version)` 这一对。每一次写入都用来自一个存储范围计数器的下一个版本创建一个新的条目（在一个单领导者系统中，常常是日志索引；在一个多节点系统中，是一个[混合逻辑时钟](../混合逻辑时钟/)时间戳或一个[兰波特时钟](../兰波特时钟/)）。旧的条目会一直保留，直到垃圾回收移除它们。

参与者有：

- **版本源**：产生递增的版本。一个单一的领导者可以使用一个计数器或它的日志索引。分布式系统使用基于时钟的时间戳，使节点可以无需协调就分配版本。
- **版本化存储**：持有先按键、再按版本排序的条目，使“键 K 在 V 或以下的最新版本”成为一个有序结构（一个跳表、B 树或日志结构合并树）中的快速查找。
- **读取者**：读取最新的版本，或者在一个快照版本 V 处读取，看到每一个键在 V 时的样子。
- **条件写入者**：带着一个期望的版本进行写入，并在键拥有一个更新的版本时失败，这就是比较并设置。
- **压缩器**：移除那些比任何人仍然需要的最老快照还要老的版本，即一个[低水位标记](../低水位标记/)。

删除也是一次写入：它存储一个墓碑版本，所以一个在删除之前拍摄的快照仍然能看到旧的值。

## 结构

```mermaid
flowchart LR
    W[Writer] -->|put stock:A:SKU-42 = 110| VS[Version source]
    VS -->|version 205| S[(Versioned store)]
    subgraph S2[Entries for stock:A:SKU-42]
        V1["v101 = 120"]
        V2["v205 = 110"]
        V3["v318 = 140"]
    end
    S --- S2
    R1[Report at snapshot 300] -->|latest at or below 300| V2
    R2[Current read] -->|latest| V3
    C[Compactor] -.->|drop below low-water mark| V1
```

对 `stock:A:SKU-42` 的每一次写入都会添加一个条目。一份从快照 300 开始的报告在每一次读取时看到的都是版本 205，即使在版本 318 被写入之后也是如此。一次当前读取看到的是 318。一旦没有任何活跃的快照比 205 更老，压缩器就会移除版本 101，因为那时版本 205 可以回答 101 过去回答的每一次读取。

## 示例

下面的存储按排序顺序为每一个键保存版本，支持快照读取、比较并设置、墓碑以及低于一个低水位标记的压缩。

```typescript
type Version = number;

interface Entry<V> {
  version: Version;
  value: V | undefined; // undefined marks a delete (tombstone)
}

export class VersionConflictError extends Error {
  constructor(public readonly key: string, public readonly expected: Version, public readonly actual: Version) {
    super(`${key}: expected version ${expected}, found ${actual}`);
    this.name = "VersionConflictError";
  }
}

export class VersionedStore<V> {
  private readonly data = new Map<string, Entry<V>[]>(); // each list sorted by version
  private currentVersion: Version = 0;

  get latestVersion(): Version {
    return this.currentVersion;
  }

  put(key: string, value: V | undefined, expectedVersion?: Version): Version {
    const versions = this.data.get(key) ?? [];
    const latest = versions.at(-1)?.version ?? 0;
    if (expectedVersion !== undefined && expectedVersion !== latest) {
      throw new VersionConflictError(key, expectedVersion, latest);
    }
    const version = ++this.currentVersion;
    versions.push({ version, value });
    this.data.set(key, versions);
    return version;
  }

  delete(key: string, expectedVersion?: Version): Version {
    return this.put(key, undefined, expectedVersion);
  }

  get(key: string, atVersion: Version = this.currentVersion): { value: V; version: Version } | undefined {
    const versions = this.data.get(key);
    if (!versions) return undefined;
    // Binary search for the last entry with version <= atVersion.
    let lo = 0;
    let hi = versions.length - 1;
    let found: Entry<V> | undefined;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const entry = versions[mid]!;
      if (entry.version <= atVersion) {
        found = entry;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return found && found.value !== undefined ? { value: found.value, version: found.version } : undefined;
  }

  *scan(prefix: string, atVersion: Version): Generator<[string, V]> {
    const keys = [...this.data.keys()].filter((k) => k.startsWith(prefix)).sort();
    for (const key of keys) {
      const hit = this.get(key, atVersion);
      if (hit) yield [key, hit.value];
    }
  }

  // Keep, for each key, the newest version at or below the low-water mark and everything newer.
  compact(lowWaterMark: Version): number {
    let removed = 0;
    for (const [key, versions] of this.data) {
      const keepFrom = versions.findLastIndex((e) => e.version <= lowWaterMark);
      if (keepFrom > 0) {
        versions.splice(0, keepFrom);
        removed += keepFrom;
      }
      const first = versions[0];
      if (versions.length === 1 && first && first.value === undefined && first.version <= lowWaterMark) {
        this.data.delete(key);
        removed++;
      }
    }
    return removed;
  }
}
```

库存服务把快照用于报告，把比较并设置用于运维人员的修正。

```typescript
const stock = new VersionedStore<number>();
stock.put("stock:A:SKU-42", 120);
stock.put("stock:B:SKU-42", 40);

// The report pins a snapshot before it starts.
const snapshot = stock.latestVersion;

// A transfer of 10 units happens while the report runs.
stock.put("stock:A:SKU-42", 110);
stock.put("stock:B:SKU-42", 50);

let total = 0;
for (const [, units] of stock.scan("stock:", snapshot)) total += units;
console.log(`total at snapshot ${snapshot}: ${total}`); // 160, never 150 or 170

// Two operators read the same version and both try to correct it.
const seen = stock.get("stock:A:SKU-42")!;
stock.put("stock:A:SKU-42", seen.value - 5, seen.version); // succeeds
try {
  stock.put("stock:A:SKU-42", seen.value + 30, seen.version); // stale version
} catch (error) {
  if (error instanceof VersionConflictError) {
    const fresh = stock.get("stock:A:SKU-42")!;
    stock.put("stock:A:SKU-42", fresh.value + 30, fresh.version); // reapply on the fresh value
  }
}
console.log(stock.get("stock:A:SKU-42")?.value); // 135

// Once the report finishes, old versions can go.
stock.compact(stock.latestVersion);
```

报告看到的两个仓库都处于同一个版本，所以调拨要么完全在它之前，要么完全在它之后。第二位运维人员的写入会明确地失败，而不是悄无声息地抹去第一位的写入，而重试会把变更应用到当前的值上。压缩保留每一个键最新的版本，并丢弃其余的版本。

## 何时使用

- 客户端需要在写入继续进行的同时进行一致的多键读取（报告、备份、导出），而无需加锁。
- 并发的写入者必须用比较并设置来检测冲突，而不是相互覆盖。
- 追随者或缓存需要说“我拥有直到版本 N 的一切”，而客户端需要在一个版本处或之后读取，就像在[追随者读取](../追随者读取/)中那样。
- 客户端监视键的变化，并且必须从它们看到的最后一个版本恢复，而不错过任何更新。
- 你在一个存储引擎中实现快照隔离或 MVCC 事务。

## 何时不使用

- 数据是一个以非常高的速率更新的单一计数器或标志，而没有人读取旧的值。这时版本历史会消耗内存和压缩工作，却毫无收益。
- 副本独立地接受写入，而你需要检测并发的更新，而不是对它们进行排序。一个单一的版本号无法表达“这两件事是并发发生的”；使用一个[版本向量](../版本向量/)。
- 业务需要一份可查询的、关于什么在何时为真的历史，并带有有效时间范围。那是应用层面的一个[时态表](../时态表/)或双时态模型，而不是会被压缩删除的存储层面的版本。
- 你需要变更的完整历史作为事实的来源。那是[事件溯源](../事件溯源/)，它存储的是事件，而不是相继的值。
- 在一个现有的关系型数据库中，一个用于乐观锁的行级版本列就足够了。那是[乐观离线锁](../乐观离线锁/)，它保存的是一个值加上一个版本，而不是许多值。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 读取者从不阻塞写入者，写入者也从不阻塞读取者 | 存储会不断增长，直到压缩移除旧的版本 |
| 跨许多键的一致快照 | 压缩必须尊重最老的活跃快照，这需要进行追踪 |
| 比较并设置可以检测丢失的更新 | 长时间运行的读取者会钉住旧的版本，让存储膨胀 |
| 版本给副本、缓存和监视者一个共同的顺序 | 一个存储范围的版本源可能会成为一个协调点 |
| 监视 API 和变更流的天然基础 | 读取必须搜索版本，这比一次普通的查找代价更高 |

核心矛盾在于历史与空间之间。你保留的版本越多，快照可以存活得越久，监视者可以恢复得越远，你能检测到的冲突就越多，但你要为之付出的存储和压缩工作也越多。显式地设定一个保留策略，例如“保留最近一个小时的版本”或者“保留比最老的打开快照更新的一切”，并让长时间的读取者要么在它之内完成，要么在它们的快照被压缩掉时明确地失败。例如，当一个客户端请求一个已经被压缩的修订时，etcd 会返回一个错误。

## 实现要点

- **版本化值与版本向量的对比。** 一个版本化值为每一次写入使用一个全序的版本。一个[版本向量](../版本向量/)为每一个副本保存一个计数器，以在无主或多主系统中检测并发的写入。当一个领导者或一个时钟提供了一个全序时，使用版本化值。
- **版本化值与乐观离线锁的对比。** 一个[乐观离线锁](../乐观离线锁/)在一个单一的当前值旁边存储一个版本，只为了检测冲突。版本化值也保留旧的值，这让快照读取成为可能。
- **选择版本源。** 在一个单领导者系统中，[复制日志](../复制日志/)的索引是一个天然的版本，因为它已经是一个全序。在一个多主或多区域系统中，使用[混合逻辑时钟](../混合逻辑时钟/)时间戳；Spanner 使用带有一个[时钟约束等待](../时钟约束等待/)的 TrueTime 时间戳。
- **键的编码。** 存储引擎常常把 `(key, version)` 编码为一个二进制键，其中版本是倒置的（例如，最大值减去版本），使最新的版本排在最前面，而一次查找可以立即找到它。
- **墓碑。** 删除必须是版本，否则在删除之前的快照读取会错误地什么也看不到。只有当墓碑落到低水位标记以下时才丢弃它们。
- **监视。** 有了版本化值，一个监视就是“给我版本 N 之后对这些键的每一个变更”。参见[状态监视](../状态监视/)。
- **测试。** 基于属性的测试效果很好：生成随机的放入和删除序列，在随机的时间点拍摄快照，并检查每一次快照读取都与一个把操作重放到那个版本的模型相匹配。

## 已知应用

- etcd 保存一个带有存储范围修订的多版本键空间；客户端可以在一个修订处读取、从一个修订开始监视，并压缩旧的修订。
- PostgreSQL 通过保存多个行版本来实现 MVCC，并由 `VACUUM` 移除那些没有任何事务能够看到的版本。
- Google Bigtable 为每一个单元格存储多个带时间戳的版本，并按数量或时长进行垃圾回收。
- Google Spanner 和 CockroachDB 存储带有时间戳的值，并在一个时间戳处提供快照读取。
- Apache ZooKeeper 为每一个 znode 保存一个版本号用于条件更新，尽管它不保存旧的值。

## 相关模式

- [版本向量](../版本向量/)：检测跨副本的并发更新，而这是一个单一的版本做不到的。
- [兰波特时钟](../兰波特时钟/)和[混合逻辑时钟](../混合逻辑时钟/)：多节点系统中版本的来源。
- [追随者读取](../追随者读取/)：使用版本在一个客户端最后看到的版本处或之后提供读取。
- [低水位标记](../低水位标记/)：决定压缩可以移除哪些旧的版本。
- [乐观离线锁](../乐观离线锁/)：只把一个版本用于冲突检测。
- [时态表](../时态表/)：带有时间范围的应用层面的历史。
- [事件溯源](../事件溯源/)：把变更本身保存为事实的记录。

## 参考文献与延伸阅读

- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。<https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi，“Versioned Value”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/versioned-value.html>
- Philip A. Bernstein 和 Nathan Goodman，“Multiversion Concurrency Control: Theory and Algorithms”，*ACM Transactions on Database Systems*，1983 年。
- Fay Chang 等，“Bigtable: A Distributed Storage System for Structured Data”，OSDI，2006 年。<https://research.google/pubs/bigtable-a-distributed-storage-system-for-structured-data/>
- James C. Corbett 等，“Spanner: Google's Globally-Distributed Database”，OSDI，2012 年。<https://www.usenix.org/conference/osdi12/technical-sessions/presentation/corbett>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 7 章“Transactions”。<https://dataintensive.net/>
- etcd 文档，“Data model”。<https://etcd.io/docs/v3.5/learning/data_model/>
- PostgreSQL 文档，“Concurrency Control: Introduction”。<https://www.postgresql.org/docs/current/mvcc-intro.html>
- Wikipedia，“Multiversion concurrency control”。<https://en.wikipedia.org/wiki/Multiversion_concurrency_control>
