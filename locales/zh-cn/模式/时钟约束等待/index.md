---
title: 时钟约束等待
slug: 时钟约束等待
category: distributed-systems
kind: pattern
summary: 使用报告一个有界误差区间的时钟，并在确认一次写入或提供一次读取之前等待那段不确定性过去，使来自不同节点的时间戳以与真实时间相同的方式对事件进行排序。
aliases:
  - 提交等待
  - Commit Wait
tags:
  - time
  - clocks
  - consistency
  - distributed-systems
related:
  - 混合逻辑时钟
  - 兰波特时钟
  - 版本化值
  - 租约
  - 复制日志
  - 两阶段提交
  - 追随者读取
---
# 时钟约束等待

## 概要

时钟约束等待承认每一个节点的时钟都有某个有界的不确定量，并用时间而不是消息来为这种不确定性付出代价。一个分配了时间戳的节点会一直等待，直到集群中的每一个时钟都保证已经越过了这个时间戳，然后才确认这次写入；而一个被要求在某个时间戳处读取的节点会一直等待，直到它自己的时钟保证已经越过了那个时间戳。在等待之后，时间戳的顺序在整个集群中都与真实时间的顺序相一致。

## 别名

提交等待（Commit wait），这是 Google 的 Spanner 论文中为这个模式的写入端那一半所使用的名称。

## 意图

让来自不同节点的时间戳变得可以比较，使如果一个操作在另一个操作开始之前（在真实时间中）就完成了，第一个操作总是得到更小的时间戳，即使集群中没有任何两个时钟是完全一致的。

## 问题

一家银行把账户余额存储在一个多区域数据库中，这个数据库为每一个键保存一个[版本化值](../版本化值/)，并用写入时的挂钟时间进行标记。一位客户在法兰克福存入了 500 美元；这次写入被盖上了法兰克福节点时钟的戳记，并被确认。一秒钟之后，客户的手机向弗吉尼亚节点询问余额，而弗吉尼亚读取时间戳不晚于它自己当前时间的最新版本。

弗吉尼亚的时钟比法兰克福的慢 3 毫秒。对于用[网络时间协议](https://en.wikipedia.org/wiki/Network_Time_Protocol)同步的服务器来说，这是一个完全正常的[时钟偏差](https://en.wikipedia.org/wiki/Clock_skew)。在存款之后的那 3 毫秒里，弗吉尼亚的“现在”早于存款的时间戳，所以弗吉尼亚返回了旧的余额。存款发生了，被确认了，然后一次之后的读取却没有看到它。这破坏了[线性一致性](https://en.wikipedia.org/wiki/Linearizability)，而这正是那种每年会以一张令人困惑的支持工单的形式出现一次的异常。

如果读取携带着存款的时间戳，诸如一个[兰波特时钟](../兰波特时钟/)之类的逻辑时钟就可以对这些事件进行排序。但在这里它没有：手机与两个不同的区域进行了通信，并且没有在它们之间传递任何东西。你需要在没有任何消息连接这两个操作的情况下也能尊重真实时间顺序的时间戳。

## 背景与制约因素

- **时钟意见不一。** 同步会缩小偏差，但永远无法消除它；漂移、网络延迟和闰秒涂抹都会增加误差。
- **真实时间顺序对用户来说很重要。** 在一次写入被确认之后，任何地方的每一次之后的读取都应当看到它。
- **跨区域的协调是昂贵的。** 洲际之间的一次往返要花费几十毫秒；避免每次读取都进行一次往返是很有价值的。
- **不确定性是可以测量的。** 良好的时间基础设施不仅可以报告时间，还可以报告它可能有多大的误差。
- **等待会消耗延迟。** 每一毫秒的不确定性都会变成加到写入、读取或两者之上的一毫秒。
- **界限必须是值得信赖的。** 如果真实的误差曾经超过了被报告的界限，保证就会悄无声息地被打破。

## 解决方案

把“现在几点了？”替换为“它最早和最晚可能是几点？”。一个有界时钟返回一个保证包含真实时间的区间 `[earliest, latest]`。区间的宽度就是当前的不确定性，在有一个良好的时间源时通常是几毫秒，在有专用硬件时不到一毫秒。

然后应用两条规则：

1. **写入等待（提交等待）。** 当一个节点提交一次写入时，它分配时间戳 `ts = now().latest`，这个时间戳位于真实时间或之后。它让写入变得持久并被复制，然后一直等待，直到 `now().earliest > ts`，才向客户端进行确认。在那个时刻，在集群中每一个被正确同步的节点上，真实时间都已经越过了 `ts`，所以任何之后在任何地方开始的读取都会挑选一个大于 `ts` 的读取时间戳。
2. **读取等待。** 当一个节点被要求在一个时间戳处读取，例如一个由客户端提供或由另一个节点选定的时间戳，而那个时间戳在这个节点上还没有安全地成为过去时，节点会一直等待，直到 `now().earliest > readTs`。在等待之后，这个节点在未来接受的任何写入都不可能得到一个位于 `readTs` 或以下的时间戳，所以读取的结果不会被一次之后出现的写入所推翻。

两种等待最多都只持续大约不确定性区间的宽度。这个模式把时钟的不确定性变成了延迟，这就是为什么依赖于它的系统会投入资源让那种不确定性保持很小。

参与者有：

- **有界时钟**：一个返回保证包含真实时间的区间的时间源（Spanner 的 TrueTime、AWS 的 ClockBound 守护进程，或者一个来自 NTP 统计数据的保守估计）。
- **版本化存储**：为每一个键保存多个带时间戳的版本，使在一个时间戳处的读取成为可能。
- **写入者（事务协调者）**：分配提交时间戳并执行提交等待。
- **读取者**：挑选或收到一个读取时间戳，并在读取之前一直等待，直到它安全地成为过去。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant F as Frankfurt node
    participant V as Virginia node
    C->>F: deposit 500
    Note over F: now() = [100, 107], ts = 107
    F->>V: replicate balance at ts 107
    Note over F: wait until now().earliest > 107
    F-->>C: acknowledged at ts 107
    C->>V: read balance
    Note over V: now() = [105, 112], read at 112
    V-->>C: balance includes deposit
```

法兰克福的时钟说真实时间位于 100 和 107 之间的某处，所以它用 107，即可能的最晚当前时间，给存款盖上戳记。它复制这次写入，然后一直等待，直到它连最早的估计都越过了 107，才进行确认。当客户端听到“完成”时，真实时间已经越过了 107。当客户端随后询问弗吉尼亚时，弗吉尼亚的区间必然包含真实时间，所以它的最晚界限高于 107，而在那个时间戳处的一次读取会包含这笔存款，而在这两个操作之间，除了在提交期间发生的复制之外，没有任何消息。

## 示例

下面的有界时钟根据系统时钟和一个配置的最大误差得出它的区间。在生产环境中，你会向一个时间守护进程索要实际的误差界限；接口保持不变。

```typescript
import { performance } from "node:perf_hooks";
import { setTimeout as sleep } from "node:timers/promises";

export interface TimeInterval {
  readonly earliest: number; // milliseconds since the Unix epoch
  readonly latest: number;
}

export interface BoundedClock {
  now(): TimeInterval;
}

export class SystemBoundedClock implements BoundedClock {
  constructor(private readonly maxErrorMs: number, private readonly offsetMs = 0) {}

  now(): TimeInterval {
    const t = performance.timeOrigin + performance.now() + this.offsetMs;
    return { earliest: t - this.maxErrorMs, latest: t + this.maxErrorMs };
  }
}

/** Resolve once every correctly synchronized clock has passed the timestamp. */
export async function waitUntilPast(clock: BoundedClock, ts: number): Promise<number> {
  const started = performance.now();
  for (let now = clock.now(); now.earliest <= ts; now = clock.now()) {
    await sleep(Math.max(1, Math.ceil(ts - now.earliest)));
  }
  return performance.now() - started;
}

interface Version {
  readonly ts: number;
  readonly value: number;
}

export class VersionedStore {
  private readonly versions = new Map<string, Version[]>();

  put(key: string, ts: number, value: number): void {
    const list = this.versions.get(key) ?? [];
    list.push({ ts, value });
    list.sort((a, b) => a.ts - b.ts);
    this.versions.set(key, list);
  }

  getAt(key: string, ts: number): Version | undefined {
    const list = this.versions.get(key) ?? [];
    for (let i = list.length - 1; i >= 0; i--) if (list[i].ts <= ts) return list[i];
    return undefined;
  }
}
```

每一个区域都运行一个带有它自己的时钟和它自己的副本的节点。在这个简化的模型中，写入会被同步地复制，然后执行提交等待；在一个被提供的时间戳处的读取会执行读取等待。

```typescript
export class RegionNode {
  readonly store = new VersionedStore();
  private peers: RegionNode[] = [];

  constructor(readonly region: string, private readonly clock: BoundedClock) {}

  snapshotTimestamp(): number {
    return this.clock.now().latest;
  }

  connect(peers: RegionNode[]): void {
    this.peers = peers.filter((p) => p !== this);
  }

  async write(key: string, value: number): Promise<{ ts: number; waitedMs: number }> {
    const ts = this.clock.now().latest;
    this.store.put(key, ts, value);
    for (const peer of this.peers) peer.store.put(key, ts, value); // stands in for consensus replication
    const waitedMs = await waitUntilPast(this.clock, ts); // commit wait
    return { ts, waitedMs };
  }

  async read(key: string, atTs?: number): Promise<number | undefined> {
    const readTs = atTs ?? this.clock.now().latest;
    await waitUntilPast(this.clock, readTs); // read wait: no future local write can land at or below readTs
    return this.store.getAt(key, readTs)?.value;
  }
}

// Frankfurt's clock runs 3 ms ahead of Virginia's; both promise an error bound of 4 ms.
const frankfurt = new RegionNode("eu-central", new SystemBoundedClock(4, +1.5));
const virginia = new RegionNode("us-east", new SystemBoundedClock(4, -1.5));
const cluster = [frankfurt, virginia];
cluster.forEach((node) => node.connect(cluster));

await frankfurt.write("acct-7731:balance", 1_200);
const deposit = await frankfurt.write("acct-7731:balance", 1_700);
console.log(`deposit at ${deposit.ts.toFixed(1)}, commit wait ${deposit.waitedMs.toFixed(1)} ms`);

// A read that starts after the acknowledgment sees the deposit in any region.
console.log(await virginia.read("acct-7731:balance")); // 1700

// A snapshot read at a timestamp picked by Frankfurt waits on Virginia if needed.
const reportTs = frankfurt.snapshotTimestamp();
console.log(await virginia.read("acct-7731:balance", reportTs)); // 1700
```

在误差界限为 4 毫秒的情况下，每一次提交等待大约持续 8 毫秒：时间戳是在区间的顶端获取的，而节点会一直等待，直到区间的底端越过它。这就是代价，在每一次写入上都要支付，换来的是永远不需要一条消息来对跨区域的两个操作进行排序。

## 何时使用

- 你需要跨节点或跨区域的线性一致或外部一致的读取和写入，并且你想避免每一次读取都进行一次协调往返。
- 你的基础设施提供了紧密的、值得信赖的时钟误差界限，例如 GPS 和原子钟参考、来自一个云服务商的精确时间服务，或者一个会报告它的误差的时间守护进程。
- 你从任何副本在一个选定的时间戳处提供一致的快照读取，例如备份、分析查询或跨区域报告。
- 写入延迟可以吸收几毫秒，但跨区域的读取延迟无法吸收一次完整的往返。
- 你在构建或选择一个由时间戳对事务进行排序的多版本数据库。

## 何时不使用

- 你的时钟没有可靠的误差界限。一个基于猜测的界限的等待会给人一种虚假的正确感。在每一个操作上都使用共识，或者使用一个保证更弱的[混合逻辑时钟](../混合逻辑时钟/)。
- 不确定性很大（几十或几百毫秒）。每一次写入都会等待那么久；普通的共识可能会更快。
- 你只需要在已经相互交换消息的操作之间进行因果排序。一个[兰波特时钟](../兰波特时钟/)或混合时钟根本不需要任何等待。
- 一个单一的领导者为一个键提供所有的读取和写入。领导者已经对操作进行了排序；不需要跨节点的时钟比较。
- 你的工作负载以写入为主并且对延迟敏感，而读取可以容忍陈旧性，例如遥测数据的摄取。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 跨节点的真实时间排序，每次读取无需额外的消息 | 每一次写入（或读取）都要付出一次与时钟不确定性成正比的等待 |
| 从任何副本在任何时间戳处进行一致的快照读取 | 正确性依赖于时钟界限永远不会被违反 |
| 一旦界限成立，陈述和推理都很简单 | 需要良好的时间基础设施以及对时钟误差的监控 |
| 无需一个中央时间戳预言机就能在全球范围内扩展 | 难以测试：违反只有在时钟行为异常时才会出现 |
| 可以与多版本存储和两阶段提交组合在一起 | 大的或波动的不确定性会直接降低延迟表现 |

核心矛盾在于时间基础设施与延迟之间。你从你的时钟中消除的每一毫秒不确定性，都会从每一次写入中消除一毫秒的等待。Google 为 Spanner 投资了 GPS 接收器和原子钟，以让 TrueTime 的不确定性保持很小；CockroachDB 选择不要求专用硬件，而是使用一个更宽的配置最大偏移、一个[混合逻辑时钟](../混合逻辑时钟/)以及在一个不确定性窗口之内的读取重启，接受偶尔的重试，而不是在每一次写入上进行等待。你选择哪一边，取决于你的平台能够对时间作出什么保证。

## 实现要点

- **只信任被报告的界限。** 从时间守护进程自己的误差估计中得出区间，而不是使用一个你希望是安全的常量。AWS 开源的 ClockBound 守护进程恰好暴露了这种区间。
- **在生产环境中监视时钟界限。** 在被报告的不确定性增长时发出告警，并让节点在它们的时钟未被同步时停止提供服务（或者退回到更慢的协调方式）。一个时钟坏掉的节点必须把自己移除，而不是违反排序。
- **让等待与有用的工作相互重叠。** Spanner 把提交等待与通过 Paxos 进行的复制并行运行，所以当复制完成时，等待常常已经结束了。
- **为读取追踪处于进行中的写入。** 一个真实的存储还必须等待那些被分配了一个低于读取时间戳的时间戳、但尚未被应用的写入。Spanner 把一个副本在其之前已经完整的那个点称为它的安全时间（safe time）。
- **使用来自区间顶端的时间戳。** 把 `latest` 分配给写入，并在等待时与 `earliest` 进行比较，正是让这个论证成立的东西；把两者弄混会悄无声息地破坏它。
- **考虑读取重启这一替代方案。** 一个发现了一个位于它的不确定性窗口之内的值的读取者，可以在一个更高的时间戳处重启，而不是进行等待。这把成本从每一次写入转移到了偶尔的读取上。
- **谨慎地把租约用于领导地位。** 领导者[租约](../租约/)也依赖于有界的时钟漂移；同时使用两者的系统应当从同一个来源得出它们的界限。

## 已知应用

- Google Spanner 使用 TrueTime API，它返回一个带有有界误差的区间，并执行提交等待以提供外部一致性。
- CockroachDB 基于一个配置的最大时钟偏移追踪一个不确定性区间，并重启那些遇到位于其中的值的读取；对于全局表，它还会在未来的时间戳处写入，并让事务等待差值过去，这是一种提交等待风格的延迟。
- YugabyteDB 使用带有一个配置的最大时钟偏差的混合时间，并处理位于不确定性窗口之内的读取。
- AWS 发布了 ClockBound，一个开源的守护进程和客户端库，它报告时钟误差界限，正是为了用于这种算法。

## 相关模式

- [混合逻辑时钟](../混合逻辑时钟/)：把物理时间与一个逻辑计数器结合起来；无需等待就能保持因果关系，但不保证不相关的操作之间的真实时间顺序。
- [兰波特时钟](../兰波特时钟/)：通过消息进行的纯粹逻辑排序；没有时钟假设，也没有等待。
- [版本化值](../版本化值/)：让读取可以在一个时间戳处发生的多版本存储。
- [租约](../租约/)：另一个其安全性依赖于有界时钟漂移的模式。
- [复制日志](../复制日志/)：复制带时间戳的写入；提交等待可以与日志复制相互重叠。
- [两阶段提交](../两阶段提交/)：分布式事务在参与者之间挑选一个提交时间戳，然后执行等待。
- [追随者读取](../追随者读取/)：有界时钟让追随者可以在一个安全的时间戳处提供一致的读取。

## 参考文献与延伸阅读

- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。<https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi，“Clock-Bound Wait”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/clock-bound-wait.html>
- James C. Corbett 等，“Spanner: Google's Globally-Distributed Database”，OSDI 2012。<https://www.usenix.org/conference/osdi12/technical-sessions/presentation/corbett>
- Barbara Liskov，“Practical Uses of Synchronized Clocks in Distributed Systems”，Proceedings of the Tenth Annual ACM Symposium on Principles of Distributed Computing（PODC），1991 年。
- Cockroach Labs，“Transaction Layer”，CockroachDB 文档。<https://www.cockroachlabs.com/docs/stable/architecture/transaction-layer>
- Amazon Web Services，ClockBound。<https://github.com/aws/clock-bound>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 8 章“The Trouble with Distributed Systems”。<https://dataintensive.net/>
- Wikipedia，“Clock synchronization”。<https://en.wikipedia.org/wiki/Clock_synchronization>
- Wikipedia，“Spanner (database)”。<https://en.wikipedia.org/wiki/Spanner_(database)>
