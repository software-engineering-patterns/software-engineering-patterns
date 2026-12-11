---
title: 版本向量
slug: 版本向量
category: distributed-systems
kind: pattern
summary: 给每一个存储的值附加一个从副本 ID 到更新计数器的映射，使比较两个映射就可以告诉你一个版本是否取代了另一个版本，或者它们是否是被并发写入的并且相互冲突。
aliases:
  - 版本向量组
  - 向量时钟（宽泛地）
  - Version vectors
  - Vector clock (loosely)
tags:
  - logical-time
  - causality
  - conflict-detection
  - replication
  - distributed-systems
related:
  - 兰波特时钟
  - 混合逻辑时钟
  - 无主复制
  - 多主复制
  - 无冲突复制数据类型
  - 版本化值
  - 流言传播
  - 法定人数
---
# 版本向量

## 概要

版本向量是一个小映射，每个副本一个计数器，被附加到一个数据项的每一个版本上。一个接受了一次写入的副本会递增它自己的条目。逐个条目地比较两个向量会告诉你三种情况之一：一个版本是另一个版本的后代并且可以替换它；它们是相同的；或者两者都不是对方的后代，这意味着它们是被并发写入的，你有一个冲突需要解决。第三种答案是一个单一的时间戳永远无法给你的。

## 别名

版本向量组（Version vectors）。人们常常说“向量时钟”，数据结构是一样的，但目的不同：一个[向量时钟](https://en.wikipedia.org/wiki/Vector_clock)追踪的是进程中事件与消息之间的因果关系，而一个版本向量追踪的是被复制的数据项的更新历史。Parker 及其同事在 1983 年引入了版本向量，用于检测被复制文件的相互冲突的副本。

## 意图

让独立地接受写入的副本无需协调就能决定同一个数据项的两个版本是有序的还是相互冲突的，使它们可以安全地丢弃过时的版本，并把真正的冲突呈现出来，而不是丢失它们。

## 问题

一家现场服务公司给技术人员配备了在地下室和偏远地点可以离线工作的平板电脑。每一台平板电脑都保存着分配给它的工单的一份本地副本，并在有信号时与总部同步。工单 WO-5512 被分配给了两位技术人员。

两台平板电脑都在这个工单显示为“已排期”时下载了它。在地下室里，技术人员 A 把它标记为“进行中”，并备注“已更换过滤器”。在城市的另一头，同样没有信号的技术人员 B 把它标记为“暂停”，并备注“缺少零件”。之后，两台平板电脑都进行了同步。

如果总部保留时间戳较晚的那一次写入，其中一位技术人员的备注就会消失得无影无踪。一个[兰波特时钟](../兰波特时钟/)或[混合逻辑时钟](../混合逻辑时钟/)也好不到哪里去：两者都给出一个全序，所以仍然会有一次写入“获胜”，而另一次会被悄无声息地丢弃。然而，有时较晚确实意味着较新：如果技术人员 A 编辑了这个工单两次，第二次编辑就应当直接替换第一次。

你需要一个版本戳记，它可以把“这次编辑是在知道那次编辑的情况下做出的”与“这两次编辑从未看到过彼此”区分开来。

## 背景与制约因素

- **副本独立地接受写入。** 离线设备、[多主复制](../多主复制/)和[无主复制](../无主复制/)都允许在彼此之间没有任何通信的情况下创建两个版本。
- **大多数写入并不是冲突。** 顺序的编辑应当自动地相互替换，而不必打扰任何人。
- **真正的冲突绝不能丢失。** 两个人的独立编辑是信息，而业务需要两者。
- **没有全局时钟或协调者。** 比较必须仅凭两个版本本身就能进行。
- **元数据是有代价的。** 你附加到每一个值上的任何东西都会在每一次同步时被存储、传输和比较。
- **副本的集合会变化。** 设备会被加入和退役；服务器会被替换。

## 解决方案

给每一个副本一个唯一的 ID。给每一个存储的版本附加一个从副本 ID 到计数器的映射。缺失的条目算作零。

- **本地写入**：取这个副本当前为这个数据项所持有的一切的向量（经过合并，见下文），递增这个副本的条目，并用结果给新的版本盖上戳记。新的版本取代了写入者所看到的一切。
- **比较**两个向量 `a` 和 `b`：
  - 如果 `a` 的每一个条目都小于或等于 `b` 中相应的条目，并且至少有一个严格小于，那么 `a` **早于** `b`。这时 `b` 取代了 `a`。
  - 如果每一个条目都相同，它们就是**相等的**。
  - 如果 `a` 有某个条目大于 `b` 的，而 `b` 也有某个条目大于 `a` 的，它们就是**并发的**。
- **合并**两个向量的方式是取每一个条目的最大值。合并后的向量描述的是一个看到过两段历史的版本。
- **同步**：当副本交换版本时，每一个副本都保留那些没有被另一个版本取代的版本。并发的版本作为“兄弟”（sibling）并排保存。
- **解决**：一个应用程序、一个用户或者一个合并函数把兄弟版本组合成一个值，并用合并后的向量写入它，这个向量取代了它们所有。

这些比较定义了一个[偏序](https://en.wikipedia.org/wiki/Partially_ordered_set)，而不是一个全序，而这正是要点：“并发”是一个真实的答案。

参与者有：

- **副本**：任何接受写入并拥有一个 ID 的节点或设备。
- **版本向量**：每个版本的、从副本 ID 到计数器的映射。
- **兄弟集合**：一个副本为一个数据项所持有的、相互并发的版本的集合。
- **解决者**：把兄弟版本变成一个单一的新版本的代码或人。

## 结构

```mermaid
flowchart LR
    HQ1["HQ writes 'scheduled'<br/>{hq:1}"] --> A1["Tablet A: 'in progress'<br/>{hq:1, tabA:1}"]
    HQ1 --> B1["Tablet B: 'on hold'<br/>{hq:1, tabB:1}"]
    A1 --> S["HQ after sync: two siblings<br/>concurrent"]
    B1 --> S
    S --> R["Resolved at HQ<br/>{hq:2, tabA:1, tabB:1}"]
```

总部以 `{hq:1}` 写入工单。每一台平板电脑都离线编辑它的副本，产生 `{hq:1, tabA:1}` 和 `{hq:1, tabB:1}`。没有一个向量在每一个条目上都至少和另一个一样大，所以当两者都到达总部时，它们被作为兄弟保存下来。一位调度员审阅了两份备注，并写入了一个合并后的工单。它的向量 `{hq:2, tabA:1, tabB:1}` 支配了两个兄弟版本，所以当它被同步回平板电脑时，它们会自动用它替换掉自己的副本。

## 示例

向量操作是作用于普通对象之上的纯函数。

```typescript
export type VersionVector = Readonly<Record<string, number>>;
export type Causality = "before" | "after" | "equal" | "concurrent";

export function compareVersions(a: VersionVector, b: VersionVector): Causality {
  let aAhead = false;
  let bAhead = false;
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[id] ?? 0;
    const y = b[id] ?? 0;
    if (x > y) aAhead = true;
    else if (y > x) bAhead = true;
  }
  if (aAhead && bAhead) return "concurrent";
  if (aAhead) return "after";
  if (bAhead) return "before";
  return "equal";
}

export function mergeVersions(a: VersionVector, b: VersionVector): VersionVector {
  const merged: Record<string, number> = { ...a };
  for (const [id, counter] of Object.entries(b)) merged[id] = Math.max(merged[id] ?? 0, counter);
  return merged;
}

export function increment(v: VersionVector, replicaId: string): VersionVector {
  return { ...v, [replicaId]: (v[replicaId] ?? 0) + 1 };
}
```

每一个副本，无论是服务器还是平板电脑，都为每一个数据项存储一个兄弟集合。一次本地写入会取代副本当前持有的一切，因为进行写入的人已经看到了它们。同步只保留那些没有被其他任何版本取代的版本。

```typescript
export interface Sibling<T> {
  value: T;
  version: VersionVector;
}

function reconcile<T>(candidates: Sibling<T>[]): Sibling<T>[] {
  const kept: Sibling<T>[] = [];
  for (const c of candidates) {
    const superseded = candidates.some((o) => compareVersions(c.version, o.version) === "before");
    const duplicate = kept.some((k) => compareVersions(c.version, k.version) === "equal");
    if (!superseded && !duplicate) kept.push(c);
  }
  return kept;
}

export class OfflineReplica<T> {
  private readonly items = new Map<string, Sibling<T>[]>();

  constructor(readonly replicaId: string) {}

  read(key: string): readonly Sibling<T>[] {
    return this.items.get(key) ?? [];
  }

  write(key: string, value: T): Sibling<T> {
    const seen = this.read(key).reduce<VersionVector>((acc, s) => mergeVersions(acc, s.version), {});
    const sibling = { value, version: increment(seen, this.replicaId) };
    this.items.set(key, [sibling]);
    return sibling;
  }

  syncFrom(other: OfflineReplica<T>): void {
    for (const [key, theirs] of other.items) {
      this.items.set(key, reconcile([...this.read(key), ...theirs]));
    }
  }
}
```

现在是问题中的场景：

```typescript
interface WorkOrder {
  status: "scheduled" | "in-progress" | "on-hold" | "done";
  notes: string[];
}

const hq = new OfflineReplica<WorkOrder>("hq");
const tabletA = new OfflineReplica<WorkOrder>("tab-17");
const tabletB = new OfflineReplica<WorkOrder>("tab-22");

hq.write("WO-5512", { status: "scheduled", notes: [] });
tabletA.syncFrom(hq);
tabletB.syncFrom(hq);

// Both technicians work offline.
tabletA.write("WO-5512", { status: "in-progress", notes: ["Replaced filter"] });
tabletB.write("WO-5512", { status: "on-hold", notes: ["Part missing"] });

hq.syncFrom(tabletA);
hq.syncFrom(tabletB);
const siblings = hq.read("WO-5512");
console.log(siblings.length); // 2: the edits were concurrent, both are kept

// A dispatcher (or a merge function) resolves the conflict.
const resolved = hq.write("WO-5512", {
  status: "on-hold",
  notes: siblings.flatMap((s) => s.value.notes),
});
console.log(resolved.version); // { hq: 2, "tab-17": 1, "tab-22": 1 }

tabletA.syncFrom(hq);
console.log(tabletA.read("WO-5512").length); // 1: the resolution supersedes the tablet's edit
```

如果技术人员 A 在同步之前编辑了两次，第二次编辑的向量 `{hq:1, "tab-17":2}` 就会直接替换第一次。只有从未看到过彼此的编辑才会产生兄弟版本。

## 何时使用

- 好几个副本在不进行协调的情况下接受写入：离线优先的应用、多区域多主数据库、Dynamo 风格的无主存储。
- 丢失一次并发写入是不可接受的，而你宁愿呈现一个冲突或者合并它，也不愿意丢弃它。
- 你需要把“更新的”与“并发的”区分开来，以决定反熵或同步可以丢弃什么。
- 写入一个给定数据项的副本数量是适中的（服务器、区域，或者一个用户的少数几台设备），所以向量会保持小巧。
- 你在为文件、文档或记录构建同步，这正是 Parker 及其同事设计版本向量时所针对的场景。

## 何时不使用

- 所有的写入都经过一个单一的领导者；领导者的日志顺序已经决定了一切。参见[领导者与追随者](../领导者与追随者/)。
- 对于这些数据，最后写入者获胜是可以接受的（缓存条目、在线状态、传感器读数）。一个[兰波特时钟](../兰波特时钟/)或[混合逻辑时钟](../混合逻辑时钟/)要廉价得多。
- 数据类型可以自动地合并自己。一个[无冲突复制数据类型](../无冲突复制数据类型/)消除了对兄弟版本和人工解决的需要，尽管许多 CRDT 在内部使用版本向量。
- 成千上万个短命的客户端每一个都会得到一个条目。向量会无限增长；转而使用服务器端的 ID 或者带点版本向量（dotted version vectors）。
- 永远不会有人去解决兄弟版本。只有当某种东西会根据冲突采取行动时，检测冲突才有用。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无需时钟或协调就能精确地检测并发的写入 | 元数据随着写入过一个数据项的副本数量而增长 |
| 顺序的更新会自动地相互取代 | 应用程序必须处理兄弟版本并提供解决逻辑 |
| 让同步和反熵可以安全地丢弃过时的版本 | 安全地移除已退役的副本 ID 需要小心 |
| 比较和合并是简单的本地操作 | 按服务器的向量无法区分通过同一个服务器进行写入的并发客户端 |
| 可以跨越分区、离线期和多区域链路工作 | 如果客户端不先读取就写入，兄弟版本可能会不断积累 |

核心矛盾在于精确性与成本之间。一个兰波特时间戳是一个数字，它替你做出决定；一个版本向量是一个映射，它让你自己做出决定。当并发的写入很少见但很宝贵时，这是一笔好交易；当它们很频繁并且可以丢弃时，这是一笔糟糕的交易。通过把条目分配给稳定的副本而不是每一个客户端来让向量保持小巧，并在解决上投入精力：为常见的情况准备一个合并函数，为其余的情况准备一个清晰的用户界面。

## 实现要点

- **使用稳定的、唯一的副本 ID。** 在一台设备被擦除之后重用一个 ID，可能会让新的写入看起来像旧的写入。
- **在写入之前先读取。** 一次写入必须携带写入者所看到的东西的合并向量，否则它看起来会与一切都是并发的。
- **当心服务器中介的存储中的按服务器向量。** 如果两个客户端通过同一个服务器进行写入，一个普通的版本向量无法区分它们的写入。来自 Almeida、Baquero 及其同事的带点版本向量解决了这个问题，并被 Riak 所采用。
- **审慎地进行修剪。** 为了让向量保持小巧而丢弃条目，可能会让后代看起来是并发的，或者更糟糕的是，让并发的版本看起来是有序的。优先只修剪那些比任何可能仍在传输中的版本都更老的条目。
- **紧凑地编码。** 按 ID 对条目进行排序，得到一个规范的形式，这也让相等性检查和哈希变得简单直接。
- **测试偏序。** 基于属性的测试应当检查合并是可交换的、可结合的和幂等的，以及一个被写入的版本总是“晚于”它的输入。

## 已知应用

- Parker 及其同事，在 Gerald Popek 位于 UCLA 的小组中（这个小组还构建了 LOCUS 分布式操作系统），引入了版本向量来检测网络分区之后被复制文件的相互冲突的副本。
- Amazon 的 Dynamo 论文描述了附加在对象上的向量时钟，并把兄弟版本返回给客户端进行协调（购物车的例子）。
- Riak 给对象附加一个因果上下文，使用向量时钟以及后来的带点版本向量，并把兄弟版本暴露给客户端。
- Joshi 的目录描述了一个无主键值存储的版本向量，它保留并发的值供客户端解决。

## 相关模式

- [兰波特时钟](../兰波特时钟/)：整个系统一个计数器；对一切进行排序，但无法检测并发。
- [混合逻辑时钟](../混合逻辑时钟/)：给一个兰波特时钟加上物理时间；仍然是一个全序，所以仍然无法检测冲突。
- [无主复制](../无主复制/)：版本向量的一个常见归宿，在那里任何副本都可以接受一次写入。
- [多主复制](../多主复制/)：不同区域中的领导者独立地接受写入，并需要冲突检测。
- [无冲突复制数据类型](../无冲突复制数据类型/)：自动地合并并发的更新，而不是保留兄弟版本。
- [版本化值](../版本化值/)：在版本之下保存值；一个版本向量是一种更丰富的版本。
- [流言传播](../流言传播/)：基于流言传播的反熵会比较版本向量来决定要发送什么。
- [法定人数](../法定人数/)：无主存储中的法定人数读取可能会返回由版本向量识别出来的并发兄弟版本。

## 参考文献与延伸阅读

- Douglas Parker、Gerald J. Popek、Gerard Rudisin、Allen Stoughton、Bruce J. Walker、Evelyn Walton、Johanna M. Chow、David Edwards、Stephen Kiser 和 Charles Kline，“Detection of Mutual Inconsistency in Distributed Systems”，*IEEE Transactions on Software Engineering* SE-9(3)，1983 年。
- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。“Version Vector”一章。<https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi，“Version Vector”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/version-vector.html>
- Giuseppe DeCandia 及其同事，“Dynamo: Amazon's Highly Available Key-value Store”，SOSP，2007 年。<https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- Paulo Sérgio Almeida、Carlos Baquero、Ricardo Gonçalves、Nuno Preguiça 和 Victor Fonte，“Scalable and Accurate Causality Tracking for Eventually Consistent Stores”，Distributed Applications and Interoperable Systems（DAIS），2014 年。
- Carlos Baquero 和 Nuno Preguiça，“Why Logical Clocks Are Easy”，*ACM Queue* 14(1)，2016 年。
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 5 章“Detecting Concurrent Writes”。<https://dataintensive.net/>
- Riak KV 文档，“Causal Context”。<https://docs.riak.com/riak/kv/latest/learn/concepts/causal-context/index.html>
- Wikipedia，“Version vector”。<https://en.wikipedia.org/wiki/Version_vector>
