---
title: 基于空间的架构
slug: 基于空间的架构
category: architecture
kind: pattern
summary: 通过把工作数据保存在许多个相同处理单元内部的、经过复制的内存网格中，并异步地把变更写入数据库，把中央数据库从请求路径中移除。
aliases:
  - 云架构模式
  - 元组空间架构
  - Cloud architecture pattern
  - Tuple space architecture
tags:
  - scalability
  - elasticity
  - in-memory-data-grid
  - high-concurrency
related:
  - 事件驱动架构
  - 无共享架构
  - 基于单元的架构
  - 回写缓存
  - 自动扩缩容
  - 分片
  - 基于队列的负载均衡
  - 微服务架构
---
# 基于空间的架构

## 概要

基于空间的架构通过移除作为同步瓶颈的数据库来扩展一个系统。许多个相同的处理单元，每一个都持有应用代码，外加它所需要的数据的一份内存副本，由一个数据网格在单元之间进行复制。变更通过数据泵和数据写入器异步地流向数据库，所以数据库最终会被更新，而永远不会处于一个用户请求的热点路径上。

## 别名

Richards 在他 2015 年的报告 *Software Architecture Patterns* 中把它称为云架构模式。“基于空间”这个名字来自[元组空间](https://en.wikipedia.org/wiki/Tuple_space)，即 Linda 协调语言中的共享关联存储，诸如 JavaSpaces 和 GigaSpaces 之类的早期产品就是建立在它之上的。

## 意图

通过把所有请求时的读取和写入都保留在内存中，并推迟持久化，来支持极端的、不可预测的并发负载，获得接近线性的[可扩展性](https://en.wikipedia.org/wiki/Scalability)和快速的弹性。

## 问题

设想一个演唱会票务网站。一年中有 364 天，它每秒服务几百个请求。然后，一场热门巡演在 10:00 开售，40 万人在同一分钟里按下了“购买”。你可以在几秒钟之内增加网页服务器，而它们也确实能够扩展。但是它们中的每一个都会向同一个关系数据库询问“14C 座位还空着吗？”，然后试图锁定并更新那一行。数据库的连接耗尽了，锁等待不断攀升，响应时间从 50 毫秒变成了 30 秒。增加更多的网页服务器只会让情况变得更糟，因为每一台都会带来更多的数据库连接。

缓存座位图有助于读取，但热点操作是一次写入：预留一个座位。一个位于数据库之前的传统缓存，为了让缓存保持诚实，仍然会迫使每一次写入都经过数据库。瓶颈是请求路径中那个单一的共享存储，而通常的技巧（只读副本、更大的硬件、连接池）只能把上限稍微抬高一点。

## 背景与制约因素

- **负载是突发性的、不可预测的。** 峰值流量可能是基线的 100 倍，而它到来的速度比调整一个数据库规模的速度更快。
- **数据库是最难扩展的部分。** 应用服务器可以毫不费力地水平扩展；一个具有强一致性的关系数据库则不然。
- **用户想要一个即时的答案。** “你的座位已被预留”必须在几毫秒之内返回，即使持久的记录要晚一秒钟才跟上。
- **内存很快，但是易失。** 只保存在内存中的数据，除非经过复制，否则可能会在崩溃时丢失。
- **并发的写入者会发生冲突。** 如果两个单元在不同的副本中同时更新同一个条目，就必须有某样东西来决定谁胜出。
- **成本很重要。** 在许多单元中把大型数据集保存在内存里是很昂贵的，所以工作集必须是有界的。

## 解决方案

用一组自给自足的处理单元以及一个协调它们的虚拟化中间件，来取代“应用服务器加上一个数据库”。

按照 Richards 和 Ford 的说法，参与者有：

- **处理单元**：一个可部署单元，包含领域中某一部分的应用逻辑，外加一个持有该逻辑所需数据的内存数据网格。所有请求时的读取和写入都发往这块本地内存。
- **内存数据网格**：通过在所有处理单元之间复制变更来让它们的缓存保持一致（复制式缓存），或者把数据分散到各个单元上并带有备份（分布式或分区式缓存）。关于一般的思想，参见[数据网格](https://en.wikipedia.org/wiki/Data_grid)。
- **消息网格**：接收传入的请求，并把它们路由到一个可用的处理单元，常常是拥有相关数据分区的那一个。
- **处理网格**（可选）：编排那些需要好几个不同处理单元的请求。
- **部署管理器**：随着负载的变化启动和停止处理单元，这个模式的弹性就来源于此。
- **数据泵**：一个异步的通道，通常是一个持久的消息队列，它把每一次变更从一个处理单元带往数据库。
- **数据写入器**：从数据泵中消费，并把变更写入数据库，常常是批量进行的。
- **数据读取器**：当一个单元冷启动、或者在一次完全重启之后，把数据从数据库加载到网格中。

数据库仍然存在，并且仍然是记录系统。它只是不在关键路径上而已。一旦内存网格接受了一次预留、并且这次变更已经安全地进入了数据泵，这次预留就成功了；数据库在后面追赶。

## 结构

```mermaid
flowchart LR
    U[Clients] --> MG[Messaging grid]
    MG --> PU1[Processing unit 1<br/>logic + grid cache]
    MG --> PU2[Processing unit 2<br/>logic + grid cache]
    MG --> PU3[Processing unit 3<br/>logic + grid cache]
    PU1 <-. replication .-> PU2
    PU2 <-. replication .-> PU3
    PU1 --> DP[(Data pump queue)]
    PU2 --> DP
    PU3 --> DP
    DP --> DW[Data writer]
    DW --> DB[(Database)]
    DB --> DR[Data reader]
    DR -. cold start .-> PU1
    DM[Deployment manager] -. scales .-> PU3
```

一个请求通过消息网格进入，由消息网格挑选一个处理单元。这个单元完全从内存中作出回答。当它修改数据时，网格把这次变更复制到其他单元（或者复制到该分区的备份），而这个单元把变更发布到一个数据泵上。数据写入器把数据泵中的内容排入数据库。当部署管理器增加一个单元时，新的单元加入网格，并从对等单元那里接收它的数据；只有在一次完全停机之后，才会由一个数据读取器从数据库重建网格。

## 示例

这个 TypeScript 草图展示了一个座位预留处理单元的应用一侧。网格按演唱会进行分区，所以每一场演唱会的座位图在同一时刻恰好只有一个拥有它的单元；这消除了热点路径上跨单元的写入冲突。网格和数据泵都是接口，因为在生产环境中，它们会由一个诸如 Hazelcast、Apache Ignite 之类的产品或者一个消息代理来提供。

```typescript
type SeatState = { status: "free" } | { status: "held"; customerId: string; holdUntil: number };

interface SeatMap {
  concertId: string;
  version: number;
  seats: Record<string, SeatState>;
}

// What the in-memory data grid offers a processing unit.
interface DataGrid {
  get(concertId: string): SeatMap | undefined;
  replace(concertId: string, expectedVersion: number, next: SeatMap): boolean; // CAS on the owning partition
  ownsPartition(concertId: string): boolean;
}

interface SeatChange {
  concertId: string;
  seatId: string;
  state: SeatState;
  version: number;
  occurredAt: string;
}

// Durable queue between processing units and data writers.
interface DataPump {
  publish(change: SeatChange): Promise<void>;
}

export type ReserveResult =
  | { ok: true; seatId: string; holdUntil: number }
  | { ok: false; reason: "not-owner" | "unknown-concert" | "unknown-seat" | "taken" | "contention" };

export class ReservationProcessingUnit {
  constructor(
    private readonly grid: DataGrid,
    private readonly pump: DataPump,
    private readonly holdMs = 10 * 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  async reserve(concertId: string, seatId: string, customerId: string): Promise<ReserveResult> {
    if (!this.grid.ownsPartition(concertId)) return { ok: false, reason: "not-owner" };

    for (let attempt = 0; attempt < 3; attempt++) {
      const current = this.grid.get(concertId);
      if (!current) return { ok: false, reason: "unknown-concert" };
      const seat = current.seats[seatId];
      if (!seat) return { ok: false, reason: "unknown-seat" };
      if (seat.status === "held" && seat.holdUntil > this.now()) return { ok: false, reason: "taken" };

      const holdUntil = this.now() + this.holdMs;
      const state: SeatState = { status: "held", customerId, holdUntil };
      const next: SeatMap = {
        ...current,
        version: current.version + 1,
        seats: { ...current.seats, [seatId]: state },
      };

      if (this.grid.replace(concertId, current.version, next)) {
        // The grid has replicated the change to the partition backup; now hand it to the pump.
        await this.pump.publish({
          concertId, seatId, state, version: next.version, occurredAt: new Date(this.now()).toISOString(),
        });
        return { ok: true, seatId, holdUntil };
      }
    }
    return { ok: false, reason: "contention" };
  }
}

// Data writer: drains the pump and upserts into the database in batches.
interface SeatRepository {
  upsertMany(changes: SeatChange[]): Promise<void>; // ignores rows whose stored version is newer
}

export async function runDataWriter(
  batches: AsyncIterable<SeatChange[]>,
  repository: SeatRepository,
): Promise<void> {
  for await (const batch of batches) {
    // Keep only the newest change per seat; older ones are superseded.
    const latest = new Map<string, SeatChange>();
    for (const change of batch) {
      const key = change.concertId + "/" + change.seatId;
      const seen = latest.get(key);
      if (!seen || seen.version < change.version) latest.set(key, change);
    }
    await repository.upsertMany([...latest.values()]);
  }
}
```

下面是消息网格如何使用它。在一个真实的部署中，路由表来自网格的分区映射；一个落到了错误单元上的请求会被转发，而不是失败。

```typescript
declare const unitsByPartition: (concertId: string) => ReservationProcessingUnit;

async function handleReserve(body: { concertId: string; seatId: string; customerId: string }) {
  const unit = unitsByPartition(body.concertId);
  const result = await unit.reserve(body.concertId, body.seatId, body.customerId);
  if (result.ok) return { status: 200, body: { seatId: result.seatId, holdUntil: result.holdUntil } };
  if (result.reason === "taken") return { status: 409, body: { error: "Seat already held" } };
  if (result.reason === "contention") return { status: 503, body: { error: "Busy, try again" } };
  return { status: 404, body: { error: result.reason } };
}
```

三个细节支撑着这个设计。每一张座位图上的版本号，给了网格一种比较并设置（compare-and-set）的手段，也给了数据写入器一种丢弃乱序到达的过时变更的方式。数据泵是持久的，所以在网格接受了变更之后发生的一次崩溃不会让它丢失。而数据库的写入是批量的、并且经过去重的，这就是一个普通的数据库如何跟上如潮水般的内存更新的方式。

## 何时使用

- 流量是突发性的、高并发的：票务、限时抢购、在线拍卖、竞价、博彩，以及类似的“所有人同时涌入”的事件。
- 工作集可以在合理数量的单元中放入内存，或者可以被分区，使每一个单元只持有它自己的那一份。
- 业务上接受数据库比内存状态滞后几秒钟，只要面向用户的答案是正确的。
- 你需要以秒计的弹性，并且负担得起换取它所需的内存。
- 数据库已经成为了极限，而你已经用尽了更便宜的选项，例如[旁路缓存](../旁路缓存/)、只读副本和查询调优。

## 何时不使用

- 数据集很大、很冷或者没有边界（多年的订单历史、分析数据），所以把它保存在内存中会贵得令人望而却步。
- 每一次写入都有强的、即时的持久性的法律或财务要求，例如一个银行分类账，一笔已确认的转账必须在你作出回答之前就落盘。
- 负载稳定而适中。一个调优良好的数据库加上一个缓存要便宜得多，也简单得多。
- 你的团队没有运维数据网格的经验。脑裂、再平衡和复制延迟都是实实在在的运维工作。
- 领域需要在请求时对许多实体进行复杂的即席查询和连接查询；网格擅长基于键的访问，而不擅长关系查询。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 把数据库从请求路径中移除，所以吞吐量随着处理单元的数量而扩展 | 很高的复杂性：网格配置、分区、复制以及数据泵的管道 |
| 非常低的延迟，因为读取和写入都命中本地内存 | 内存中的数据在被复制和泵出之前处于风险之中；调整这个时间窗口很微妙 |
| 有弹性：可以随着负载的变化快速地增加和移除单元 | 数据库与网格之间是最终一致的，所以报表和其他系统会看到过时的数据 |
| 能够挺过短暂的数据库停机，因为数据泵缓冲了变更 | 在对同一个条目的并发写入下，复制式缓存会遭遇数据冲突 |
| 在交易和票务等要求严苛的领域中得到了验证 | 内存开销昂贵，并且很难在生产规模上进行逼真的测试 |

核心矛盾在于速度与持久性之间。你通过从内存中确认写入而节省下来的每一毫秒，都是一次崩溃可能丢失数据、或者两个副本可能产生分歧的一毫秒。你通过按数据类型决定你需要哪些保证来解决它：对热门的、存在争用的数据进行分区，使每一个键都由一个单元拥有；对你无法承受丢失的数据使用同步的备份复制；让数据泵保持持久；并让冷数据或参考数据只住在数据库中。Richards 和 Ford 把这种风格在弹性、可扩展性和性能上评为接近最高，在简单性和可测试性上评为接近最低；这是一个公正的总结。

## 实现要点

- **复制式缓存与分布式缓存。** 复制式缓存把所有的数据复制到每一个单元，这对于读取来说最快，但只适用于小型数据集，并且会遭遇更新冲突。分布式（分区式）缓存给每一个键一个所有者加上若干备份，这可以扩展到更多的数据，并避免了冲突，代价是当一个请求落到错误的单元上时要多一次网络跳转。
- **估算冲突率。** 对于复制式缓存，两个单元在一个复制间隔之内更新同一个条目的概率，会随着更新速率、复制延迟和单元数量而增长。在信任它之前先测量它。
- **让数据泵持久，并按键保持顺序。** 使用一个持久化的队列，按照与网格相同的键对它进行分区，并携带一个版本号，使数据写入器可以幂等地应用变更。关于在更小尺度上的同一思想，参见[后写式缓存](../回写缓存/)。
- **规划冷启动。** 如果整个网格都宕掉了，数据读取器必须先从数据库重新加载它，各个单元才能提供服务。为这个过程计时；它就是你的恢复时间。
- **除了网格之外，让处理单元保持无状态。** 任何一个单元都应当可以被一个全新的副本替换，这正是让[自动扩缩容](../自动扩缩容/)变得安全的原因。
- **限制住在内存中的东西。** 对只在一次事件期间才热门的数据使用过期和淘汰，并把其余的数据归档。

## 已知应用

- 建立在 JavaSpaces 思想之上的 GigaSpaces XAP，让这种风格在金融交易平台中流行开来。
- Hazelcast、Apache Ignite、Oracle Coherence 和 VMware Tanzu GemFire（Apache Geode）是常被用来实现处理单元网格、后写式持久化和分区的内存数据网格。
- 在线票务、拍卖和限时抢购系统，是 Richards 和 Ford 的架构风格目录中的教科书式例子。

## 相关模式

- [事件驱动架构](../事件驱动架构/)：常常与它结合；数据泵是一个事件流，而处理单元对事件作出反应。
- [无共享架构](../无共享架构/)：对数据进行分区，使节点之间什么也不共享；而基于空间的架构则通过一个经过复制的网格来共享数据。
- [基于单元的架构](../基于单元的架构/)：也会复制一整套技术栈，但目的是遏制故障，而基于空间的架构复制处理单元是为了吸收负载。
- [后写式缓存](../回写缓存/)：数据泵和数据写入器所推广的那种持久化技术。
- [分片](../分片/)：分布式网格缓存背后的分区思想。
- [基于队列的负载均衡](../基于队列的负载均衡/)：数据泵为数据库所做的事情。
- [自动扩缩容](../自动扩缩容/)：部署管理器的工作。
- [微服务架构](../微服务架构/)：处理单元可以按领域来组织，而一个基于空间的系统可以是一个更大的微服务版图中的一部分。

## 参考文献与延伸阅读

- Mark Richards 和 Neal Ford，*Fundamentals of Software Architecture: An Engineering Approach*，O'Reilly Media，2020 年，第 15 章，“Space-Based Architecture Style”。
- Mark Richards，*Software Architecture Patterns*，O'Reilly Media，2015 年，第 5 章，“Space-Based Architecture”。
- David Gelernter，“Generative Communication in Linda”，*ACM Transactions on Programming Languages and Systems* 7(1)，1985 年。<https://doi.org/10.1145/2363.2433>
- Wikipedia，“Space-based architecture”。<https://en.wikipedia.org/wiki/Space-based_architecture>
- Wikipedia，“Tuple space”。<https://en.wikipedia.org/wiki/Tuple_space>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，关于复制和分区的第 5 章和第 6 章。<https://dataintensive.net/>
- Hazelcast 文档。<https://docs.hazelcast.com/>
