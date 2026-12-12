---
title: 无冲突复制数据类型
slug: 无冲突复制数据类型
category: distributed-systems
kind: pattern
summary: 把复制的状态建模为一种数据类型，它的并发更新总是会合并成同样的结果，使副本可以独立地更新，并且无需协调仍然能够收敛。
aliases:
  - CRDT
  - 收敛复制数据类型
  - 可交换复制数据类型
  - Convergent Replicated Data Type
  - Commutative Replicated Data Type
tags:
  - replication
  - eventual-consistency
  - offline-first
  - collaboration
  - data-structures
related:
  - 多主复制
  - 无主复制
  - 版本向量
  - 流言传播
  - 兰波特时钟
  - 混合逻辑时钟
  - 乐观并发控制
---
# 无冲突复制数据类型

## 概要

无冲突复制数据类型（CRDT）是一种数据结构，例如一个计数器、集合、映射或文本序列，它被设计成让副本可以在不进行协调的情况下在本地应用更新，并且一旦它们看到了同样的更新，仍然会达到同样的状态。合并被内建在类型之中，并且在数学上保证会收敛，所以没有一个可能出错的冲突解决步骤。

## 别名

CRDT。Shapiro 及其同事区分了两种风格：收敛复制数据类型（CvRDT），它传送完整的状态并合并它们；以及可交换复制数据类型（CmRDT），它传送可交换的操作。两者都被称为 CRDT。

## 意图

让任何副本都可以在任何时候接受写入，包括在离线时，并保证所有的副本都会收敛到同一个正确的值，而无需锁、共识或者特定于应用程序的冲突处理器。

## 问题

一家零售连锁店在每一家门店都运行着销售点终端。通往总部的网络每周会断开好几次，而业务规则很明确：收银机必须继续销售。每一个终端都需要两样东西的一份本地的、可写的副本：每一种产品的已售数量（用于补货），以及有效的促销代码集合，经理们会在任何一家门店添加和移除促销代码。

在[多主复制](../多主复制/)和最后写入者获胜之下，两者都出了问题。门店 A 卖出了一种产品的 3 件，而门店 B 在断开连接期间卖出了 5 件；两者都写入了它们新的总数，时间戳较晚的那个获胜，而总部认为卖出了 5 件而不是 8 件。门店 A 的一位经理移除了代码 SPRING10，而门店 B 的一位经理在不知情的情况下添加了 SUMMER15；整个集合的最后写入者获胜会保留一家门店的集合，并抹去另一家门店的变更。

你可以为每一种记录类型编写一个自定义的合并函数，但众所周知，自定义的合并很容易以微妙的方式出错：无论更新以什么顺序到达，也无论一个更新是否到达了两次，它们都必须给出同样的答案。

## 背景与制约因素

- **写入必须在本地成功。** 离线的客户端、边缘设备和多区域部署无法等待协调。
- **更新以任意顺序到达，并且可能重复。** 流言、重试和重新连接的设备都会对消息进行重新排序和重复。
- **合并必须收敛。** 每一个看到了同样更新的副本都必须达到同样的状态，否则系统会永远相互偏离。
- **意图必须保留下来。** 收敛是不够的；“卖出了 8 件”是正确的，而“卖出了 5 件”虽然收敛了，却是错误的。
- **元数据会消耗空间。** 为了得到一次正确的合并而追踪谁做了什么，会增加每个副本或每个元素的开销。
- **并不是每一个不变式都可以被合并。** “库存永远不会低于零”需要协调；没有任何数据类型可以在本地强制执行它。

## 解决方案

挑选或设计一种数据类型，它的合并具有三个性质。对于基于状态的 CRDT，合并函数必须是：

- **[可交换的](https://en.wikipedia.org/wiki/Commutative_property)**：merge(a, b) 等于 merge(b, a)，所以到达顺序无关紧要。
- **可结合的**：merge(merge(a, b), c) 等于 merge(a, merge(b, c))，所以分组无关紧要。
- **[幂等的](https://en.wikipedia.org/wiki/Idempotence)**：merge(a, a) 等于 a，所以重复无关紧要。

形式化地说，状态构成一个并[半格](https://en.wikipedia.org/wiki/Semilattice)，而合并计算的是最小上界。每一次本地更新都必须让状态在那个格中“向上”移动。在这些条件之下，任何两个收到了同样的更新集合的副本，无论以什么顺序、以多少次收到，都持有同样的状态。Shapiro 及其同事把这称为强最终一致性（strong eventual consistency）。

已被证明的类型目录是这个模式的实用价值所在：

- **G-Counter**（只增计数器）：每个副本一个槽位；每一个副本只递增它自己的槽位；合并取每一个槽位的最大值；值是总和。
- **PN-Counter**：两个 G-Counter，一个用于递增，一个用于递减；值是它们的差。
- **LWW-Register**：一个带有时间戳的单一值；合并保留时间戳更高的那个。只在丢失一次并发写入是可以接受的地方使用它。
- **MV-Register**（多值寄存器）：保留所有并发的值，就像兄弟版本一样，供应用程序选择。
- **OR-Set**（观察-移除集合）：每一次添加都得到一个唯一的标签；一次移除只删除它已经观察到的标签。因此，一次并发的添加会在一次移除之后存活下来（“添加获胜”）。
- **序列 CRDT**（RGA、Logoot，以及 Yjs 和 Automerge 内部的结构）：用于协同文本编辑的有序列表。
- 上述任何类型的**映射**，逐个键地进行合并。

参与者有：

- **副本**：每一个都持有 CRDT 状态的一份完整副本，并在本地更新它。
- **CRDT 类型**：定义状态、本地更新操作、查询函数以及合并。
- **传播**：任何最终会把每一个状态或操作投递给每一个副本的通道，例如[流言传播](../流言传播/)、一个消息代理，或者重新连接时的同步。

## 结构

```mermaid
flowchart LR
    subgraph StoreA[Store A terminal]
      A1["sold: {A:3, B:0}"]
    end
    subgraph StoreB[Store B terminal]
      B1["sold: {A:0, B:5}"]
    end
    subgraph HQ[Headquarters]
      H["merge = per-slot max: {A:3, B:5}, value 8"]
    end
    A1 -->|sync when online| H
    B1 -->|sync when online| H
    H -->|merged state| A1
    H -->|merged state| B1
```

每一个终端在离线时只递增它自己在一个 G-Counter 中的槽位。每当状态相遇时，无论以什么方向、什么顺序、多少次，它们都通过取每一个槽位的最大值来合并。每一个副本最终都得到同样的状态，以及正确的总数 8。

## 示例

下面的 TypeScript 为已售数量实现了一个 PN-Counter（允许把退款作为递减），并为促销代码实现了一个 OR-Set。状态是普通的 JSON，所以它们可以原样被存储并通过线路发送。

```typescript
type ReplicaId = string;

// ---- PN-Counter ----
export interface PNCounterState {
  inc: Record<ReplicaId, number>;
  dec: Record<ReplicaId, number>;
}

export const PNCounter = {
  empty(): PNCounterState {
    return { inc: {}, dec: {} };
  },
  increment(s: PNCounterState, replica: ReplicaId, by = 1): PNCounterState {
    if (by < 0) throw new RangeError("use decrement for negative amounts");
    return { ...s, inc: { ...s.inc, [replica]: (s.inc[replica] ?? 0) + by } };
  },
  decrement(s: PNCounterState, replica: ReplicaId, by = 1): PNCounterState {
    if (by < 0) throw new RangeError("use increment for negative amounts");
    return { ...s, dec: { ...s.dec, [replica]: (s.dec[replica] ?? 0) + by } };
  },
  value(s: PNCounterState): number {
    const sum = (m: Record<ReplicaId, number>) => Object.values(m).reduce((a, b) => a + b, 0);
    return sum(s.inc) - sum(s.dec);
  },
  merge(a: PNCounterState, b: PNCounterState): PNCounterState {
    return { inc: maxMerge(a.inc, b.inc), dec: maxMerge(a.dec, b.dec) };
  },
};

function maxMerge(a: Record<ReplicaId, number>, b: Record<ReplicaId, number>): Record<ReplicaId, number> {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v);
  return out;
}

// ---- OR-Set (add-wins) ----
export interface ORSetState {
  adds: Record<string, string[]>; // element -> unique tags of adds
  removed: string[];               // tags whose adds were observed and removed
}

export const ORSet = {
  empty(): ORSetState {
    return { adds: {}, removed: [] };
  },
  add(s: ORSetState, element: string, replica: ReplicaId): ORSetState {
    const tag = `${replica}:${crypto.randomUUID()}`;
    return { ...s, adds: { ...s.adds, [element]: [...(s.adds[element] ?? []), tag] } };
  },
  remove(s: ORSetState, element: string): ORSetState {
    // Remove only the tags this replica has seen; concurrent adds elsewhere survive.
    return { ...s, removed: [...new Set([...s.removed, ...(s.adds[element] ?? [])])] };
  },
  has(s: ORSetState, element: string): boolean {
    const removed = new Set(s.removed);
    return (s.adds[element] ?? []).some((tag) => !removed.has(tag));
  },
  values(s: ORSetState): string[] {
    return Object.keys(s.adds).filter((e) => ORSet.has(s, e)).sort();
  },
  merge(a: ORSetState, b: ORSetState): ORSetState {
    const adds: Record<string, string[]> = { ...a.adds };
    for (const [element, tags] of Object.entries(b.adds)) {
      adds[element] = [...new Set([...(adds[element] ?? []), ...tags])];
    }
    return { adds, removed: [...new Set([...a.removed, ...b.removed])] };
  },
};
```

这里，两个门店终端在离线时产生了分歧，然后进行同步。合并的顺序无关紧要，而合并两次也不会改变任何东西。

```typescript
interface TerminalState {
  unitsSold: Record<string, PNCounterState>; // sku -> counter
  promoCodes: ORSetState;
}

function mergeTerminal(a: TerminalState, b: TerminalState): TerminalState {
  const unitsSold: Record<string, PNCounterState> = { ...a.unitsSold };
  for (const [sku, counter] of Object.entries(b.unitsSold)) {
    unitsSold[sku] = PNCounter.merge(unitsSold[sku] ?? PNCounter.empty(), counter);
  }
  return { unitsSold, promoCodes: ORSet.merge(a.promoCodes, b.promoCodes) };
}

const shared: TerminalState = {
  unitsSold: { "SKU-1001": PNCounter.empty() },
  promoCodes: ORSet.add(ORSet.empty(), "SPRING10", "hq"),
};

// Offline in Store A: sell 3, a manager retires SPRING10.
const storeA = structuredClone(shared);
storeA.unitsSold["SKU-1001"] = PNCounter.increment(storeA.unitsSold["SKU-1001"], "store-a", 3);
storeA.promoCodes = ORSet.remove(storeA.promoCodes, "SPRING10");

// Offline in Store B: sell 5, refund 1, a manager adds SUMMER15.
const storeB = structuredClone(shared);
storeB.unitsSold["SKU-1001"] = PNCounter.increment(storeB.unitsSold["SKU-1001"], "store-b", 5);
storeB.unitsSold["SKU-1001"] = PNCounter.decrement(storeB.unitsSold["SKU-1001"], "store-b", 1);
storeB.promoCodes = ORSet.add(storeB.promoCodes, "SUMMER15", "store-b");

// Back online: sync both ways.
const atA = mergeTerminal(storeA, storeB);
const atB = mergeTerminal(storeB, mergeTerminal(storeB, storeA)); // duplicate delivery is harmless

console.log(PNCounter.value(atA.unitsSold["SKU-1001"]), ORSet.values(atA.promoCodes)); // 7 [ 'SUMMER15' ]
console.log(PNCounter.value(atB.unitsSold["SKU-1001"]), ORSet.values(atB.promoCodes)); // 7 [ 'SUMMER15' ]
```

两个终端都报告了 7 件的净数量以及同样的代码集合。如果门店 B 并发地重新添加了 SPRING10，它就会回来，因为它的新标签从未被门店 A 的移除观察到。那种“添加获胜”的行为是 OR-Set 的一个语义选择，而你应当选择其语义与你的用户所期望的相匹配的类型。

## 何时使用

- 客户端必须在离线时写入并在之后同步，例如在移动应用、销售点系统和现场设备中。
- 多区域或[多主复制](../多主复制/)，在其中你希望冲突在构造上就被正确地解决。
- 对文档、白板或待办列表的协同编辑，其中每一个用户都是一个副本。
- 许多副本并发地更新的计数器、集合、标志和映射：点赞、在线状态、浏览计数、功能开关。
- [无主复制](../无主复制/)存储，在其中兄弟版本原本需要手写的合并。

## 何时不使用

- 你需要跨副本的不变式：唯一性、非负的余额、“最多卖出 100 张票”。一个 CRDT 可以统计销售，但它无法阻止第 101 张。使用协调，例如一个单一的领导者、共识或者托管式的预留。
- 数据由一个写入者在一个地方更新。普通的[主从复制](../主从复制/)更简单。
- 你想要的合并语义与任何已被证明的类型都不匹配，而发明一个新的 CRDT 比进行协调风险更大。
- 元数据的开销是不可接受的，例如在一台小设备上的一个带有数百万个元素和墓碑的集合。
- 用户会被自动的合并弄糊涂，并期望被告知冲突；考虑保留兄弟版本，或者转而使用[乐观并发控制](../乐观并发控制/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 收敛是有保证的，而不是寄希望于它 | 只有某些数据形态拥有被充分理解的 CRDT |
| 无需协调的本地写入，非常适合离线和多区域 | 无法强制执行全局不变式 |
| 容忍被重新排序和重复的投递 | 元数据和墓碑随着副本和历史而增长 |
| 去除了手写的、容易出错的合并代码 | 合并语义（添加获胜、最后写入者获胜）可能会让用户感到意外 |
| 可组合：计数器的映射、寄存器的集合，等等 | 对墓碑进行垃圾回收终究还是需要一些协调 |

核心矛盾在于自由与表达能力之间。CRDT 给你在任何地方的写入以及免费的收敛，但只针对那些可以被变得可交换的操作。一旦一条规则依赖于其他副本此刻正在做什么，例如一个限制、一次唯一性检查或者一个余额，类型就无能为力了，而你又回到了协调。对大多数系统中可以被合并的那一大部分使用 CRDT，并且只对无法被合并的那一小部分进行协调。

## 实现要点

- **使用一个库。** Automerge、Yjs、Riak 数据类型和 Akka Distributed Data 都有经过生产环境检验的实现。序列 CRDT 尤其难以正确而高效地编写。
- **在测试中证明合并定律。** 在随机状态上检查交换律、结合律和幂等性的基于属性的测试，可以捕获自定义类型中的大多数缺陷。
- **对大的状态使用增量状态 CRDT。** 每一次都传送完整的状态是浪费的；增量 CRDT 只传送最近的变更，同时保持基于状态的合并。
- **为墓碑做好规划。** OR-Set 的移除和被删除的文本字符会留下元数据。只有当每一个副本都看到了这次移除时才压缩它，这需要一次因果稳定性检查，通常使用一个[版本向量](../版本向量/)。
- **副本 ID 必须是唯一而稳定的。** 在一次设备重置之后重用一个 ID 可能会让一个 G-Counter 少计数。
- **LWW 类型中的时间戳需要小心。** 优先使用一个[混合逻辑时钟](../混合逻辑时钟/)或[兰波特时钟](../兰波特时钟/)，而不是挂钟时间。

## 已知应用

- Riak 把计数器、集合、映射和标志作为内建的 CRDT 数据类型提供。
- Redis Enterprise Active-Active 数据库使用 CRDT 在区域之间进行复制。
- Automerge 和 Yjs 为协同应用和本地优先应用提供了 CRDT。
- Akka Distributed Data 在一个集群之间复制 CRDT。
- Elixir Phoenix 框架中的 Phoenix Presence 用一个 CRDT 追踪在线用户。

## 相关模式

- [多主复制](../多主复制/)：CRDT 在其中去除了大部分冲突解决代码的拓扑。
- [无主复制](../无主复制/)：CRDT 合并法定人数存储所保留的兄弟版本。
- [版本向量](../版本向量/)：密切相关的因果元数据；G-Counter 和版本向量具有同样的形态。
- [流言传播](../流言传播/)：一种在副本之间传播 CRDT 状态的自然方式。
- [兰波特时钟](../兰波特时钟/)和[混合逻辑时钟](../混合逻辑时钟/)：用于 LWW 寄存器和序列标识符的时间戳。
- [乐观并发控制](../乐观并发控制/)：当你更愿意检测并拒绝冲突而不是合并它们时的替代方案。

## 参考文献与延伸阅读

- Marc Shapiro、Nuno Preguiça、Carlos Baquero 和 Marek Zawirski，“Conflict-Free Replicated Data Types”，Stabilization, Safety, and Security of Distributed Systems（SSS 2011），Lecture Notes in Computer Science 6976，Springer，2011 年。<https://doi.org/10.1007/978-3-642-24550-3_29>
- Marc Shapiro、Nuno Preguiça、Carlos Baquero 和 Marek Zawirski，“A Comprehensive Study of Convergent and Commutative Replicated Data Types”，INRIA Research Report RR-7506，2011 年。<https://inria.hal.science/inria-00555588>
- Martin Kleppmann 和 Alastair R. Beresford，“A Conflict-Free Replicated JSON Datatype”，IEEE Transactions on Parallel and Distributed Systems，2017 年。<https://arxiv.org/abs/1608.03960>
- Martin Kleppmann、Adam Wiggins、Peter van Hardenberg 和 Mark McGranaghan，“Local-First Software: You Own Your Data, in Spite of the Cloud”，Onward! 2019。<https://www.inkandswitch.com/local-first/>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 5 章“Replication”，“Handling Write Conflicts”一节。<https://dataintensive.net/>
- CRDT.tech，一份关于 CRDT 论文和实现的社区索引。<https://crdt.tech/>
- Automerge 文档。<https://automerge.org/>
- Yjs 文档。<https://yjs.dev/>
- Wikipedia，“Conflict-free replicated data type”。<https://en.wikipedia.org/wiki/Conflict-free_replicated_data_type>
