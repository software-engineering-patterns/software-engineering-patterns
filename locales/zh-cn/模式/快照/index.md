---
title: 快照
slug: 快照
category: data
kind: pattern
summary: 定期保存一个事件溯源聚合计算出来的状态，使加载它时只需重放在快照之后记录的事件。
aliases:
  - 聚合快照
  - 事件溯源快照
  - Aggregate Snapshot
  - Event Sourcing Snapshot
tags:
  - event-sourcing
  - performance
  - persistence
  - domain-driven-design
related:
  - 事件溯源
  - 聚合
  - 备忘录模式
  - 物化视图
  - 乐观并发控制
  - 版本化值
  - 领域事件
---
# 快照

## 概要

在一个事件溯源的系统中，一个聚合的当前状态是通过重放它的流中的每一个事件来重建的。一个快照是那个被重建的状态在一个已知的流位置上被保存下来的副本。要加载聚合，你读取最新的快照，并只重放在它之后到来的事件，这把一次随着流的整个历史而增长的加载，变成一次只随着最近的活动而增长的加载。

## 别名

聚合快照（aggregate snapshot）、事件溯源快照（event sourcing snapshot）。一些框架把被存储的记录称为一个“快照事件”，尽管它不是一个领域事件，也永远不应当被当作一个领域事件。

## 意图

在不放弃把事件流作为唯一事实来源的情况下，限定重新水合一个长期存在的事件溯源聚合的代价。

## 问题

想象一个用[事件溯源](../事件溯源/)构建的仓库库存服务。每一个库存单位（SKU）都是一个带有它自己的流的[聚合](../聚合/)：`StockReceived`、`StockReserved`、`ReservationReleased`、`StockShipped`、`StockAdjusted`。一个周转缓慢的商品一年累积几百个事件，并在一毫秒之内加载完毕。一个繁忙的配送中心里的一个热门商品每天累积数百个事件。两年之后，它的流持有 200,000 个事件。

针对那个 SKU 的每一条命令，无论是来自结账的一次预留，还是来自码头的一次发货确认，都从读取整个流并把它折叠为当前的现有数量开始。从[事件存储](https://en.wikipedia.org/wiki/Event_store)中读取 200,000 个事件、反序列化它们并应用它们，需要数百毫秒。结账延迟攀升了。更糟糕的是，最热门的商品加载得最慢，所以工作恰好集中在流量最大的地方，而[乐观并发](https://en.wikipedia.org/wiki/Optimistic_concurrency_control)冲突的窗口也扩大了，因为每一条命令在读取流与向它追加之间花费的时间更长了。

模型并没有任何问题。事件是正确的，折叠也是正确的。问题纯粹在于，对于那些长期存在并且经常变化的聚合，重放的代价会无界地增长。

## 背景与制约因素

- **事件流是事实来源。** 你添加的任何东西都不能与它竞争。如果快照和事件不一致，以事件为准。
- **重放的代价与流的长度成正比。** 大多数聚合都有短的流，永远不需要帮助；少数聚合有非常长的流。
- **聚合在内存中的形态会随着时间而变化。** 新的字段、被改名的字段以及事件处理器中被修复的缺陷，都会改变“当前状态”的含义。事件是稳定的事实；一个被序列化的状态对象则不是。
- **写入必须保持廉价。** 在每一条命令上都创建一个快照，会让写入工作和存储加倍，而收益甚微。
- **并发控制依赖于流的版本。** 聚合仍然必须知道它被加载时的确切版本，使它的下一次追加可以据此进行检查。
- **运维的简单性很重要。** 每一个额外的存储、后台作业和版本规则，都是可能会漂移或出故障的东西。

## 解决方案

在事件流旁边，保留一个快照存储，它为每一个聚合持有在一个给定的流版本上被序列化的状态。加载变成了一个两步的过程：获取最新的快照，然后读取并应用从快照的版本加一开始的事件。保存一个快照是一种在某个策略之下进行的优化，而永远不是一个正确性所依赖的步骤。

参与者有：

- **聚合**：知道如何把事件应用于它的状态，以及如何把那个状态导出和导入为一个普通的、可序列化的对象。
- **事件存储**：每个聚合一个的只追加流，每一个事件都有一个版本号。
- **快照存储**：以聚合标识符为键，持有最新的（或者最新的几个）快照，每一个都标记了它所反映的流版本，以及状态格式的一个模式版本。
- **快照策略**：决定何时创建一个快照，例如每 N 个事件、当重放所花费的时间超过一个阈值时，或者在一个诸如月末之类的业务边界上。
- **仓储**：隐藏这一切的[仓储](../仓储/)。调用方按标识符请求一个聚合，并且永远不会看到它是否来自一个快照。

两条规则让这个模式保持安全。第一，一个无法被读取的快照（缺失、损坏，或者由一个更旧的模式版本写入）会被丢弃，而聚合会根据完整的流被重建。第二，快照是可丢弃的：你可以在任何时候把它们全部删除，而系统仍然可以工作，只是更慢。

这不同于[备忘录模式](../备忘录模式/)，后者捕获一个对象的状态，使你可以在之后恢复它，例如为了支持撤销。一个备忘录通常会取代历史；一个快照则位于一份完整的历史之上，只是缩短了通往现在的路径。它也不同于一个[物化视图](../物化视图/)，后者是一个为查询而塑造的读取一侧的投影，常常跨越许多聚合。一个快照是一个聚合的决策状态在写入一侧的缓存。

## 结构

```mermaid
sequenceDiagram
    participant H as Command handler
    participant R as Repository
    participant S as Snapshot store
    participant E as Event store
    H->>R: load(skuId)
    R->>S: latest snapshot for skuId
    S-->>R: state at version 199,800
    R->>E: read events after 199,800
    E-->>R: 200 events
    R-->>H: aggregate at version 200,000
    H->>R: save(aggregate)
    R->>E: append new events, expected version 200,000
    R->>S: save snapshot (policy says yes)
```

命令处理器只与仓储打交道。如果存在一个快照，仓储就读取它，重放流的尾部，并返回一个完全最新的聚合以及它的版本。在保存时，它带着一个预期版本检查追加新的事件，然后，如果策略同意，就写入一个新的快照。快照写入在事件被提交之后发生，而它的失败会被记录到日志中而不是被抛出，因为事件已经是安全的了。

## 示例

库存聚合暴露了 `toSnapshot` 和 `fromSnapshot`，使仓储可以保存和恢复它的状态。状态是一个普通的对象，有意地与类分离开来，使序列化是显式的。

```typescript
type InventoryEvent =
  | { type: "StockReceived"; quantity: number }
  | { type: "StockReserved"; reservationId: string; quantity: number }
  | { type: "ReservationReleased"; reservationId: string }
  | { type: "StockShipped"; reservationId: string };

interface InventoryState {
  onHand: number;
  reservations: Record<string, number>;
}

const SNAPSHOT_SCHEMA_VERSION = 2; // bump whenever InventoryState changes shape

export class InventoryItem {
  private state: InventoryState = { onHand: 0, reservations: {} };
  private pending: InventoryEvent[] = [];

  private constructor(public readonly skuId: string, public version: number) {}

  static empty(skuId: string): InventoryItem {
    return new InventoryItem(skuId, 0);
  }

  static fromSnapshot(skuId: string, state: InventoryState, version: number): InventoryItem {
    const item = new InventoryItem(skuId, version);
    item.state = structuredClone(state);
    return item;
  }

  toSnapshot(): InventoryState {
    return structuredClone(this.state);
  }

  get available(): number {
    const reserved = Object.values(this.state.reservations).reduce((a, b) => a + b, 0);
    return this.state.onHand - reserved;
  }

  reserve(reservationId: string, quantity: number): void {
    if (quantity <= 0) throw new Error("Quantity must be positive");
    if (quantity > this.available) throw new Error(`Only ${this.available} available`);
    this.raise({ type: "StockReserved", reservationId, quantity });
  }

  apply(event: InventoryEvent): void {
    const s = this.state;
    switch (event.type) {
      case "StockReceived":
        s.onHand += event.quantity;
        break;
      case "StockReserved":
        s.reservations[event.reservationId] = event.quantity;
        break;
      case "ReservationReleased":
        delete s.reservations[event.reservationId];
        break;
      case "StockShipped":
        s.onHand -= s.reservations[event.reservationId] ?? 0;
        delete s.reservations[event.reservationId];
        break;
    }
  }

  takePending(): InventoryEvent[] {
    const events = this.pending;
    this.pending = [];
    return events;
  }

  private raise(event: InventoryEvent): void {
    this.apply(event);
    this.pending.push(event);
  }
}
```

仓储拥有快照策略和回退规则。事件存储和快照存储是小的接口，使示例不依赖于任何特定的产品。

```typescript
interface StoredEvent { version: number; event: InventoryEvent }

interface EventStore {
  read(streamId: string, afterVersion: number): AsyncIterable<StoredEvent>;
  append(streamId: string, events: InventoryEvent[], expectedVersion: number): Promise<number>;
}

interface SnapshotRecord {
  streamId: string;
  version: number;
  schemaVersion: number;
  state: unknown;
  takenAt: string;
}

interface SnapshotStore {
  latest(streamId: string): Promise<SnapshotRecord | undefined>;
  save(record: SnapshotRecord): Promise<void>;
}

export class InventoryRepository {
  constructor(
    private readonly events: EventStore,
    private readonly snapshots: SnapshotStore,
    private readonly snapshotEvery = 500,
  ) {}

  async load(skuId: string): Promise<InventoryItem> {
    const streamId = `inventory-${skuId}`;
    const snapshot = await this.snapshots.latest(streamId).catch(() => undefined);

    const item =
      snapshot && snapshot.schemaVersion === SNAPSHOT_SCHEMA_VERSION
        ? InventoryItem.fromSnapshot(skuId, snapshot.state as InventoryState, snapshot.version)
        : InventoryItem.empty(skuId); // stale or missing snapshot: replay everything

    for await (const { version, event } of this.events.read(streamId, item.version)) {
      item.apply(event);
      item.version = version;
    }
    return item;
  }

  async save(item: InventoryItem): Promise<void> {
    const streamId = `inventory-${item.skuId}`;
    const events = item.takePending();
    if (events.length === 0) return;

    const before = item.version;
    item.version = await this.events.append(streamId, events, before);

    // Snapshot when this save crossed a multiple of snapshotEvery.
    if (Math.floor(item.version / this.snapshotEvery) > Math.floor(before / this.snapshotEvery)) {
      try {
        await this.snapshots.save({
          streamId,
          version: item.version,
          schemaVersion: SNAPSHOT_SCHEMA_VERSION,
          state: item.toSnapshot(),
          takenAt: new Date().toISOString(),
        });
      } catch (error) {
        console.warn(`snapshot failed for ${streamId}; events are safe`, error);
      }
    }
  }
}
```

一个使用它的命令处理器看起来与一个没有快照的命令处理器没有任何不同，而这正是重点所在。

```typescript
async function reserveStock(
  repo: InventoryRepository,
  skuId: string,
  reservationId: string,
  quantity: number,
): Promise<void> {
  const item = await repo.load(skuId);
  item.reserve(reservationId, quantity);
  await repo.save(item); // throws on a version conflict; the caller retries the command
}
```

有三个细节很重要。模式版本检查意味着部署一个新的 `InventoryState` 形态会悄无声息地回退到完整的重放，直到新的快照被写入，而不是加载垃圾数据。快照只在追加成功之后才被写入，所以它永远不会反映被拒绝的事件。而“跨越了一个倍数”的测试确保即使一次单一的保存追加了好几个事件并跳过了确切的边界，也会创建一个快照。

## 何时使用

- 有些聚合的流长到加载它们会可测量地损害延迟或吞吐量，而你已经测量过了。
- 长的流是领域的自然结果，例如一个银行账户、一个库存商品或者一个长期运行的订阅，而不是一个建模错误。
- 聚合的状态与它的历史相比很紧凑，所以读取一个快照比读取它所取代的事件要廉价得多。
- 对于被 actor 风格或有状态的服务加载到内存中的聚合，你需要快速的冷启动。

## 何时不使用

- 你的流很短。在一个建模良好的系统中，大多数聚合有几十或几百个事件，而重放已经很快了。
- 流之所以很长，是因为聚合的边界是错误的。一个持有十年之间每一笔交易的“账户”，可能更适合被建模为一个由会计期间组成的序列，每一个期间都是它自己的流，并以一个结转的余额结束。
- 你需要对查询友好的读模型。改为构建一个[物化视图](../物化视图/)或投影；快照是用于写入一侧的。
- 状态格式不断地变化，而你负担不起为快照设置版本并使其失效的纪律。
- 作为一个归档或保留策略的替代品。快照并不允许你删除旧的事件，除非你有意地把那作为一个单独的设计决策来采纳。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 对于长期存在的聚合，加载时间变得大致恒定 | 又一个需要运维、备份和监控的存储 |
| 把完整的事件历史保留为事实来源 | 快照模式必须与聚合的代码一起设置版本 |
| 可以在之后添加到仓储之后，而无需改变调用方 | 一个有缺陷的快照可能会隐藏事件处理器中的一个缺陷，直到快照被丢弃 |
| 缩短了读取然后追加的窗口，减少了并发冲突 | 额外的写入工作和存储，外加一个需要调优的策略 |
| 可丢弃：删除快照，系统就会重建它们 | 诱使团队跳过修复糟糕的聚合边界 |

核心矛盾在于加载速度与拥有唯一事实来源的纯粹性之间。每一个快照都是你的代码的一个特定版本对事件的一种被缓存的解释。当那份代码改变时，缓存可能会以难以察觉的方式出错，因为一个快照隐藏了那次本会暴露差异的重放。通过严格地把快照视为一个缓存，让这个矛盾保持在可控范围内：为它们设置版本，自由地丢弃它们，在测试中根据事件重建，并且永远不要让任何业务逻辑依赖于一个快照的存在。

## 实现要点

- **先测量。** 跟踪每一次加载所重放的事件数量以及加载的持续时间。只为那些数字证明有必要的流类别创建快照。
- **为快照格式设置版本。** 为每一个快照存储一个模式版本，并忽略带有一个未知的或更旧的版本的快照。对旧的快照进行向上转换是可能的，但通常不值得；重建更简单。
- **如果写入很热门，就异步地创建快照。** 一个订阅了事件流的后台工作者可以在带外写入快照，使命令路径永远不需要为它们付出代价。
- **保留几个，而不是一个。** 为每个流保留最后两三个快照，让你可以在不进行完整重放的情况下从一个坏的快照中恢复。
- **测试两条路径。** 一个属性风格的测试，它根据完整的重放以及根据快照加尾部来构建一个聚合，并比较结果，可以发现那些被计算了却没有被序列化的状态。
- **排除派生的和瞬时的数据。** 只序列化聚合做出决策所需要的东西。缓存、被注入的服务以及挂起的事件不属于一个快照。
- **结账是一个替代方案。** 许多领域都有自然的期间。用一个汇总事件结束一个流并开始一个新的流，可以在没有一个单独的快照存储的情况下让流保持很短，这常常是更干净的选择。

## 已知应用

- Axon Framework 为事件溯源的聚合支持可配置的快照触发器，例如在达到一个阈值数量的事件之后。
- Akka Persistence 以及它的开源分支 Apache Pekko Persistence，让持久化的 actor 可以保存快照以加速恢复。
- Marten，那个基于 PostgreSQL 的 .NET 文档数据库和事件存储，可以存储充当快照的聚合投影。
- EventStoreDB（现在的 KurrentDB）的用户通常在每个聚合一个单独的流中保存快照；这家厂商的博客讨论了其中的权衡。

## 相关模式

- [事件溯源](../事件溯源/)：快照所优化的模式；没有事件溯源，就没有任何东西需要重放。
- [聚合](../聚合/)：被创建快照的单元；一个好的聚合边界常常让快照变得不必要。
- [备忘录模式](../备忘录模式/)：为了之后的恢复而捕获对象状态，通常是取代历史，而不是汇总它。
- [物化视图](../物化视图/)：一个读取一侧的预先计算的结果，常常跨越许多聚合，而一个快照服务于一个聚合的写入一侧。
- [乐观并发控制](../乐观并发控制/)：存储在快照中的流版本，正是让下一次追加可以被检查的东西。
- [领域事件](../领域事件/)：快照所汇总的事实；一个快照本身永远不是一个领域事件。
- [版本化值](../版本化值/)：把一个值与产生它的版本配对的一般思想。

## 参考文献与延伸阅读

- Greg Young，“CQRS Documents”，2010 年，其中讨论了事件存储和滚动快照。<https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf>
- Martin Fowler，“Event Sourcing”，martinfowler.com，2005 年。<https://martinfowler.com/eaaDev/EventSourcing.html>
- Microsoft，“Event Sourcing pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing>
- Oskar Dudycz，“Snapshots in Event Sourcing”，Event Store（Kurrent）博客，2021 年。<https://www.kurrent.io/blog/snapshots-in-event-sourcing>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年。介绍了事件溯源的聚合及其持久化。
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。
- Marten 文档，“Aggregate Projections”。<https://martendb.io/events/projections/aggregate-projections.html>
