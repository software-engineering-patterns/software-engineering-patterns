---
title: 多主复制
slug: 多主复制
category: distributed-systems
kind: pattern
summary: 让好几个节点独立地接受写入，并把它们的变更异步地复制给彼此，检测并解决由此产生的冲突。
aliases:
  - 多主复制
  - 主主复制
  - 多活复制
  - Multi-Master Replication
  - Active-Active Replication
  - Multi-Primary Replication
tags:
  - replication
  - databases
  - geo-distribution
  - offline-first
  - conflict-resolution
related:
  - 主从复制
  - 无主复制
  - 无冲突复制数据类型
  - 版本向量
  - 混合逻辑时钟
  - 兰波特时钟
  - 变更数据捕获
---
# 多主复制

## 概要

在多主复制中，不止一个节点接受写入。每一个领导者在本地应用写入，立即确认它们，并把它们异步地转发给其他的领导者。因为两个领导者可能在同一时间改变同一条记录，所以系统需要一种经过深思熟虑的方式来检测和解决冲突。

## 别名

多主复制（multi-master replication）、多活复制（active-active replication）和多主节点复制（multi-primary replication）。能够离线工作、之后再进行同步的客户端应用是一种特殊情况，其中每一台设备都是一个领导者。

## 意图

通过给每一个位置它自己的领导者，并在事后协调它们的历史，让写入在每一个位置都保持快速和可用，即使这些位置相距遥远或者暂时断开了连接。

## 问题

一家物流公司为法兰克福、芝加哥和新加坡的仓库运行一个调度系统。在[主从复制](../主从复制/)之下，主节点位于芝加哥。新加坡的一位重新分配一辆卡车的调度员，每一次写入都要等待大约 200 毫秒，让它横跨太平洋再返回，而一个保存十个字段的界面感觉很迟缓。更糟糕的是，当跨太平洋的链路性能下降时，新加坡根本无法写入，卡车只能闲置。

公司希望每一个区域都能以本地的延迟在本地写入，并在另一个区域无法访问时继续工作。这意味着每一个区域都需要它自己的领导者。代价会在某一天显现出来：法兰克福的一位调度员和芝加哥的一位调度员在同一秒钟之内都编辑了货运 4417：一个把交付时间窗口设为星期二，另一个改变了承运商。两次写入都在本地成功了。当变更相互交叉时，每一个区域都持有一个不同的版本，而必须有某种东西来决定这次货运应当是什么样子。

## 背景与制约因素

- **跨越距离的写入延迟。** 光速让跨大洲的往返要花费几十到几百毫秒；本地写入只需要几毫秒。
- **分区期间的可用性。** 一个只能通过另一个区域进行写入的区域，会随着它们之间链路的中断而宕机。[CAP 定理](https://en.wikipedia.org/wiki/CAP_theorem)说，在发生分区时你必须在可用性与一致性之间做出选择。
- **冲突是不可避免的。** 如果两个领导者在不进行协调的情况下接受对同一个键的写入，它们有时会意见不一。唯一的问题是你如何解决它。
- **有些不变式需要协调。** “每一个座位只被卖出一次”无法由在确认之前不进行沟通的领导者来保证。
- **时钟会漂移。** 按挂钟时间戳解决冲突很诱人，但在时钟不一致时会悄无声息地丢失数据。
- **运维复杂性。** 复制拓扑、循环、模式变更以及冲突监控全都变成了你的问题。

## 解决方案

在每一个位置（数据中心、区域或设备）运行一个领导者。每一个领导者本身常常是一个带有它自己的本地副本的主节点。客户端向离它们最近的领导者写入。领导者在本地提交，然后通过一个复制通道把变更发送给其他每一个领导者，并标注上足以识别并发的元数据。每一个接收方领导者决定传入的变更是取代了它当前的状态、被它当前的状态所取代，还是与它当前的状态相互冲突。

检测冲突需要因果元数据。一个[版本向量](https://en.wikipedia.org/wiki/Version_vector)按每一个领导者记录那个领导者看到过的对一条记录的更新数量。如果一个向量在每一个位置上都大于或等于另一个向量，一个版本就是另一个版本的后代，没有冲突。如果每一个向量都在某个位置上领先，那么这些写入就是并发的。

解决冲突有一系列选项，从粗糙到细致：

- **避免它们。** 把对一条给定记录的所有写入都路由到一个“归属”领导者（例如，一位客户的归属区域）。这是最有效的策略，并且只有在归属改变或无法访问时才会失效。
- **最后写入者获胜（LWW）。** 挑选时间戳最高的版本，并丢弃另一个。简单并且会收敛，但它会悄无声息地丢弃并发的写入。
- **字段级合并。** 独立地合并记录的字段，使一次承运商变更和一次交付时间窗口变更都能保留下来。
- **数据类型合并。** 使用一个[无冲突复制数据类型](../无冲突复制数据类型/)，它的合并对于那种值（例如一个集合或计数器）被定义为是正确的。
- **记录并推迟。** 把两个版本作为兄弟版本保留下来，让应用程序代码或者一个人在之后进行选择。

参与者有：

- **领导者**：在本地接受写入并交换变更。
- **复制通道**：在领导者之间传送变更，通常由数据库日志或[变更数据捕获](../变更数据捕获/)构建而成。
- **因果元数据**：版本向量，或者用于排序的[混合逻辑时钟](../混合逻辑时钟/)时间戳。
- **冲突解决者**：把并发的版本变成一个版本的策略。

## 结构

```mermaid
sequenceDiagram
    participant FRA as Frankfurt leader
    participant CHI as Chicago leader
    Note over FRA: set window = Tue
    Note over CHI: set carrier = DHL
    FRA->>CHI: change {window}, vector {FRA:3, CHI:5}
    CHI->>FRA: change {carrier}, vector {FRA:2, CHI:6}
    Note over CHI: vectors concurrent, merge fields
    Note over FRA: vectors concurrent, merge fields
    Note over FRA,CHI: both hold window = Tue, carrier = DHL
```

两个领导者都从货运 4417 的同一个版本开始，并各自接受一次本地写入。每一个领导者都带着它的版本向量发送它的变更。在到达时，没有一个向量支配另一个向量，所以每一个领导者都运行同样的确定性合并，并且两者都收敛到同样的结果。关键的性质在于，解决者是确定性的，并且无论哪一个变更先到达都给出同样的答案。

## 示例

这段 TypeScript 代码是一个用于货运的复制通道的接收方。它比较版本向量，应用那些是本地版本后代的变更，忽略陈旧的变更，并逐个字段地合并并发的变更。对于在两边都被编辑过的字段，它使用一个混合逻辑时间戳，并以领导者 ID 作为平局决胜条件，使每一个领导者都挑选出同一个获胜者。

```typescript
type LeaderId = string;
type VersionVector = Record<LeaderId, number>;

interface FieldVersion<T> {
  value: T;
  hlc: number;        // hybrid logical clock timestamp of the last write to this field
  writer: LeaderId;
}

interface Shipment {
  id: string;
  vector: VersionVector;
  fields: {
    carrier: FieldVersion<string>;
    deliveryWindow: FieldVersion<string>;
    status: FieldVersion<"booked" | "in-transit" | "delivered">;
  };
}

type Ordering = "before" | "after" | "equal" | "concurrent";

export function compare(a: VersionVector, b: VersionVector): Ordering {
  let aAhead = false;
  let bAhead = false;
  for (const leader of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[leader] ?? 0;
    const y = b[leader] ?? 0;
    if (x > y) aAhead = true;
    if (y > x) bAhead = true;
  }
  if (aAhead && bAhead) return "concurrent";
  if (aAhead) return "after";
  if (bAhead) return "before";
  return "equal";
}

function mergeVectors(a: VersionVector, b: VersionVector): VersionVector {
  const out: VersionVector = { ...a };
  for (const [leader, n] of Object.entries(b)) out[leader] = Math.max(out[leader] ?? 0, n);
  return out;
}

function newerField<T>(a: FieldVersion<T>, b: FieldVersion<T>): FieldVersion<T> {
  if (a.hlc !== b.hlc) return a.hlc > b.hlc ? a : b;
  return a.writer > b.writer ? a : b; // deterministic tiebreak
}

export function applyRemote(local: Shipment | undefined, remote: Shipment): { result: Shipment; conflict: boolean } {
  if (!local) return { result: remote, conflict: false };

  switch (compare(local.vector, remote.vector)) {
    case "before":
      return { result: remote, conflict: false };
    case "after":
    case "equal":
      return { result: local, conflict: false };
    case "concurrent": {
      const fields = {
        carrier: newerField(local.fields.carrier, remote.fields.carrier),
        deliveryWindow: newerField(local.fields.deliveryWindow, remote.fields.deliveryWindow),
        status: newerField(local.fields.status, remote.fields.status),
      };
      return {
        result: { id: local.id, vector: mergeVectors(local.vector, remote.vector), fields },
        conflict: true,
      };
    }
  }
}
```

在每一个区域中运行的消费者从其他区域的变更流中读取变更并应用它们：

```typescript
interface ShipmentStore {
  get(id: string): Promise<Shipment | undefined>;
  put(shipment: Shipment): Promise<void>;
}

interface ConflictLog {
  record(entry: { shipmentId: string; local?: Shipment; remote: Shipment; merged: Shipment }): Promise<void>;
}

export async function onRemoteChange(store: ShipmentStore, conflicts: ConflictLog, remote: Shipment) {
  const local = await store.get(remote.id);
  const { result, conflict } = applyRemote(local, remote);
  if (result !== local) await store.put(result);
  if (conflict) {
    // Merged automatically, but keep evidence so you can audit how often this happens.
    await conflicts.record({ shipmentId: remote.id, local, remote, merged: result });
  }
}
```

有两个细节很重要。本地领导者在每一次本地写入时都会递增它自己在向量中的条目，这正是让接收方可以把“是其后代”与“与其并发”区分开来的东西。而因为 `applyRemote` 是确定性的，并且不依赖于到达顺序，所以即使变更以不同的顺序到达，所有三个区域也都会收敛。在生产环境中，`get` 和 `put` 这一对必须相对于本地写入是原子的（一个事务，或者对向量的一次比较并设置），否则一次本地写入可能会溜进它们之间。

## 何时使用

- 好几个区域中的用户需要低延迟的写入，而跨区域的往返太慢了。
- 每一个位置都必须在与其他位置断开连接时继续接受写入，例如商店、船舶、现场设备或者离线优先的移动应用。
- 大多数记录都有一个天然的归属（一位客户、一个租户、一个文档拥有者），所以真正的冲突是罕见的。
- 数据具有你可以定义的合并语义：集合、计数器、独立的字段、只追加的日志。
- 协同编辑，其中每一个客户端实际上都是一个领导者，而合并就是产品本身。

## 何时不使用

- 你需要横跨多个写入者的不变式，例如唯一的用户名、非负的余额或者座位库存。不进行协调的领导者无法强制执行这些；对那些数据使用一个单一的领导者或共识。
- 所有的用户都位于一个区域。[主从复制](../主从复制/)可以给你可用性，而完全不需要冲突处理。
- 你会用最后写入者获胜来解决每一个冲突，而没有人接受过有些写入会丢失这件事。
- 你的数据库的多主支持是一个附加组件，而团队从未运维过它；故障模式很微妙，而工具常常很薄弱。
- 你想要在一个区域之内的节点故障期间保持可用性。[无主复制](../无主复制/)或基于共识的复制可以用更少的活动部件处理这一点。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在每一个位置都有本地的写入延迟 | 并发的写入会冲突，并且必须被解决 |
| 每一个位置在网络分区期间都能继续写入 | 跨位置的不变式无法被强制执行 |
| 可以容忍整个数据中心的丢失 | 冲突解决逻辑很微妙，并且难以测试 |
| 支持离线客户端和协同编辑 | 复制拓扑、循环和模式变更增加了运维负担 |
| 变更在后台传播，让区域之间解耦 | 不同区域中的读取者在一段时间内会看到不同的数据 |

核心矛盾在于可用性与一致之间。每一个领导者都在不询问其他领导者的情况下确认写入，这正是让系统变得快速并且能够容忍分区的原因，也正是它永远无法承诺每个人现在都达成一致的原因。你用冲突换来了可用性。通过归属区域路由来避免冲突、把可能冲突的东西缩小到独立的字段，以及使用其合并在构造上就是正确的数据类型，来让这笔账单保持很小。

## 实现要点

- **优先避免冲突。** 把每一条记录的写入都路由到它的归属领导者，可以消除大多数冲突；这样真正的多主写入只会在故障转移期间发生。
- **避免基于挂钟的最后写入者获胜。** 领导者之间的时钟偏差可能会让一次更旧的写入获胜。如果你必须挑选一个获胜者，就使用一个[混合逻辑时钟](../混合逻辑时钟/)或一个[兰波特时钟](../兰波特时钟/)再加上一个平局决胜条件。
- **按每一条记录追踪因果关系。** 每条记录一个[版本向量](../版本向量/)，正是把“更新的”与“并发的”区分开来的东西。
- **防止复制循环。** 在环形或全对全的拓扑中，用每一个变更的来源以及它经过的领导者来标记它，使没有任何领导者会应用或转发同一个变更两次。
- **删除需要墓碑。** 如果你直接移除一条记录，一次迟到的并发更新可能会让它复活。保留一个墓碑，直到每一个领导者都看到了这次删除。
- **统计冲突。** 记录每一次自动合并。一个不断上升的冲突率常常意味着一个路由缺陷把一位客户的写入发送到了错误的区域。
- **用分区进行测试。** 在测试中注入延迟并重新排序变更；检查所有的领导者都会收敛到同样的状态。

## 已知应用

- 带有多区域写入的 Azure Cosmos DB 提供了最后写入者获胜和自定义的冲突解决策略。
- Apache CouchDB 在对等节点之间进行任意方向的复制，并保留相互冲突的修订供应用程序解决；PouchDB 把同样的模型带到了浏览器中。
- MySQL Group Replication 支持一种多主节点模式。
- EDB Postgres Distributed（原名 BDR）提供多主 PostgreSQL 复制。
- 诸如 Google Docs 风格应用之类的协同编辑器把每一个客户端都当作一个领导者，并通过操作转换或 CRDT 进行合并。

## 相关模式

- [主从复制](../主从复制/)：一个领导者对每一次写入进行排序，所以没有冲突；这是默认的选择。
- [无主复制](../无主复制/)：根本没有领导者；客户端向一个法定人数写入，而冲突用类似的因果元数据来处理。
- [无冲突复制数据类型](../无冲突复制数据类型/)：其合并总是会收敛的数据类型，非常适合多主数据。
- [版本向量](../版本向量/)：把并发的写入与顺序的写入区分开来的因果元数据。
- [混合逻辑时钟](../混合逻辑时钟/)：尊重因果关系同时又保持接近挂钟时间的时间戳，用于确定性的平局决胜。
- [兰波特时钟](../兰波特时钟/)：用于对事件进行全序排序的最简单的逻辑时钟。
- [变更数据捕获](../变更数据捕获/)：构建领导者之间复制通道的一种常见方式。

## 参考文献与延伸阅读

- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 5 章“Replication”，“Multi-Leader Replication”一节。<https://dataintensive.net/>
- Douglas B. Terry、Marvin M. Theimer、Karin Petersen、Alan J. Demers、Mike J. Spreitzer 和 Carl H. Hauser，“Managing Update Conflicts in Bayou, a Weakly Connected Replicated Storage System”，Proceedings of the 15th ACM Symposium on Operating Systems Principles（SOSP），1995 年。
- Yasushi Saito 和 Marc Shapiro，“Optimistic Replication”，ACM Computing Surveys 37(1)，2005 年。
- Microsoft，“Conflict resolution types and resolution policies”，Azure Cosmos DB 文档。<https://learn.microsoft.com/en-us/azure/cosmos-db/conflict-resolution-policies>
- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年；“Version Vector”模式可以在 martinfowler.com 上在线阅读。<https://martinfowler.com/articles/patterns-of-distributed-systems/version-vector.html>
- Martin Kleppmann、Adam Wiggins、Peter van Hardenberg 和 Mark McGranaghan，“Local-First Software: You Own Your Data, in Spite of the Cloud”，Onward! 2019。<https://www.inkandswitch.com/local-first/>
- Wikipedia，“Multi-master replication”。<https://en.wikipedia.org/wiki/Multi-master_replication>
- Wikipedia，“Optimistic replication”。<https://en.wikipedia.org/wiki/Optimistic_replication>
