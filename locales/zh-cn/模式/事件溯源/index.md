---
title: 事件溯源
slug: 事件溯源
category: architecture
kind: pattern
summary: 把对一个实体的每一次变更都作为一个不可变的事件存储在一个只追加的日志中，并通过重放这些事件来得出当前状态。
aliases: []
tags:
  - data
  - audit
  - domain-driven-design
  - persistence
related:
  - 命令查询职责分离
  - 快照
  - 领域事件
  - 聚合
  - 事件驱动架构
  - 事件携带状态转移
  - 事务发件箱
  - 备忘录模式
---
# 事件溯源

## 概要

事件溯源存储的是一个实体的历史，而不是它的最新状态。每一次变更都被记录为一个不可变的事件，例如 `StockReceived` 或 `StockReserved`，并被追加到一个按实体划分的流中，而当前状态则通过重放这个流计算出来。你获得了一份完整的、值得信赖的历史，能够询问在过去任何一个时刻的状态是什么，以及一个供系统其他部分使用的天然事件来源。代价是一种截然不同的持久化模型，它更难查询、演进和解释。

## 意图

让业务事实的序列成为记录系统，使状态成为关于所发生之事的一个派生的、可以重现的视图，而不是一个忘记了自己是如何走到这一步的可变值。

## 问题

一家分销公司在一张 `stock` 表中按仓库按商品追踪库存水平，每一件商品一行，带有一个 `on_hand` 列。订单预留库存，入库增加库存，而循环盘点修正库存。每一项操作都读取这一行，计算出一个新的数字，然后把它写回去。

某个星期一，仓库报告说有一托盘 240 把电钻实实在在地放在货架上，而系统却说只有 12 把。财务部门想知道这个数字是什么时候出错的，以及是哪一项操作造成的。这张表回答不了：它只持有最新的值。团队增加了一张由触发器写入的 `audit` 表，然后发现有些代码路径绕过了触发器，审计记录记录的是列的变化而不是业务意图（“on_hand 从 252 变成了 12”，而不是“订单 5531 的预留已确认”），而且没有人像信任主表那样信任审计表，因为它只是一个副作用。

其他的请求接踵而至。分析师想知道库存在发货之前通常会被预留多长时间。一个新的报表服务需要一个包含每一次库存变化的数据源。预留代码中的一个缺陷在三天里过度预留了库存，而团队需要重新计算出正确的库存水平原本应该是多少。所有这些都是关于历史的问题，而一个覆盖状态的模型已经把那段历史丢掉了。

## 背景与制约因素

- **历史有业务价值。** 审计、纠纷解决、分析和调试，都想按顺序知道发生了什么，以及为什么。
- **一条单独的审计轨迹会出现偏差。** 当日志只是状态的副产品时，两者可能会不一致，而默认胜出的是状态。
- **其他系统需要变更通知。** 当状态更新和发布变更是两次独立的写入时，要可靠地伴随状态更新发布变更是很困难的。
- **查询想要当前状态。** 大多数屏幕问的是“现在手头有多少？”，而一个原始的事件日志很难回答这个问题。
- **事件是永久的。** 一旦被记录下来，一个事件的形态就必须保持可读，即使领域模型在多年之中不断变化。
- **并发仍然很重要。** 两次预留不能都针对库存中的最后一件商品而成功。

## 解决方案

把事件当作事实的来源。为每一个实体（通常是一个[聚合](../聚合/)）保留一个只追加的事件流。为了处理一个命令，加载这个流，把事件折叠成当前状态，决定这个命令会产生哪些新事件，并追加它们。永远不要更新或删除一个事件；更正是新的事件，就像会计师的调整分录，而不是橡皮擦。

参与者有：

- **事件**：对业务事实的不可变记录，用过去时命名，携带着应用它们所需要的数据。
- **事件流**：一个实体的有序事件，由一个流 ID 来标识，例如 `stock-WH1-DRILL-18V`。
- **事件存储**：一个由流构成的[只追加](https://en.wikipedia.org/wiki/Append-only)数据库，它支持读取一个流，以及带着一个预期版本进行追加，这给了你[乐观并发控制](https://en.wikipedia.org/wiki/Optimistic_concurrency_control)。
- **聚合**：一个从过去的事件到当前状态的纯函数（常被称为 `evolve` 或 `apply`），外加把一个命令和当前状态转换为新事件的决策逻辑。
- **投影**：读取事件并构建便于查询的读模型的订阅者，这就是为什么事件溯源如此经常地与 [CQRS](../命令查询职责分离/) 结伴而行。
- **快照**（可选）：周期性保存的状态，让长的流可以快速加载；参见[快照事件溯源](../快照/)。

要清楚它与相邻的思想有何不同。[事件驱动架构](../事件驱动架构/)使用事件在组件之间进行*通信*；事件溯源使用它们来*持久化*状态，而一个系统可以只做其中一件而不做另一件。[事件携带状态传输](../事件携带状态转移/)关注的是在集成事件中放入足够的数据，使消费者无需回调。一份审计日志在状态之外记录变更；而在事件溯源中，日志*就是*状态。Martin Fowler 在 2005 年最初的描述也强调了其回报：有了完整的日志，你可以从头重建状态，查询任何时间点的状态，并用修正过的逻辑重放事件。

## 结构

```mermaid
sequenceDiagram
    participant C as Command handler
    participant S as Event store
    participant A as Aggregate (fold)
    participant P as Projection
    C->>S: read stream stock-WH1-DRILL-18V
    S-->>C: events 1..n (version n)
    C->>A: fold events, then decide(command)
    A-->>C: new events
    C->>S: append(new events, expectedVersion n)
    S-->>C: ok, or concurrency conflict
    S-->>P: new events (subscription)
    P->>P: update read model
```

命令处理器读取流，并记下它的版本。它通过折叠事件重建状态，请聚合作出决定，并且只有在流仍然处于它所读取的那个版本时，才追加由此产生的事件。如果另一个写入者抢先进行了追加，存储会拒绝这次追加，而处理器会重新加载并再次尝试。投影订阅存储，并构建查询所使用的当前状态视图。

## 示例

领域是一个仓库中一种商品的库存。事件是普通的、可序列化的对象。状态由一个纯粹的 `evolve` 函数得出，而决策也是纯函数，这让核心逻辑变得极其容易测试。

```typescript
type StockEvent =
  | { type: "StockReceived"; quantity: number; purchaseOrderId: string }
  | { type: "StockReserved"; quantity: number; orderId: string }
  | { type: "ReservationReleased"; orderId: string }
  | { type: "StockShipped"; orderId: string }
  | { type: "StockCounted"; countedOnHand: number; countedBy: string };

interface RecordedEvent {
  streamId: string;
  version: number;
  recordedAt: string;
  event: StockEvent;
}

interface StockState {
  onHand: number;
  reservations: Map<string, number>; // orderId -> quantity
}

const initialState = (): StockState => ({ onHand: 0, reservations: new Map() });

function evolve(state: StockState, event: StockEvent): StockState {
  const reservations = new Map(state.reservations);
  switch (event.type) {
    case "StockReceived":
      return { onHand: state.onHand + event.quantity, reservations };
    case "StockReserved":
      reservations.set(event.orderId, event.quantity);
      return { onHand: state.onHand, reservations };
    case "ReservationReleased":
      reservations.delete(event.orderId);
      return { onHand: state.onHand, reservations };
    case "StockShipped": {
      const quantity = reservations.get(event.orderId) ?? 0;
      reservations.delete(event.orderId);
      return { onHand: state.onHand - quantity, reservations };
    }
    case "StockCounted":
      return { onHand: event.countedOnHand, reservations };
  }
}

const available = (s: StockState): number =>
  s.onHand - [...s.reservations.values()].reduce((sum, q) => sum + q, 0);

function reserve(state: StockState, orderId: string, quantity: number): StockEvent[] {
  if (state.reservations.has(orderId)) return []; // already reserved: idempotent
  if (quantity <= 0) throw new Error("Quantity must be positive");
  if (available(state) < quantity) {
    throw new Error(`Only ${available(state)} available, ${quantity} requested`);
  }
  return [{ type: "StockReserved", quantity, orderId }];
}
```

事件存储只需要两项操作。这个内存版本展示了最基本的契约，包括防止两个写入者同时预留最后几件商品的预期版本检查。

```typescript
class ConcurrencyError extends Error {}

interface EventStore {
  read(streamId: string): Promise<RecordedEvent[]>;
  append(streamId: string, expectedVersion: number, events: StockEvent[]): Promise<number>;
}

class InMemoryEventStore implements EventStore {
  private readonly streams = new Map<string, RecordedEvent[]>();

  async read(streamId: string): Promise<RecordedEvent[]> {
    return [...(this.streams.get(streamId) ?? [])];
  }

  async append(streamId: string, expectedVersion: number, events: StockEvent[]): Promise<number> {
    const stream = this.streams.get(streamId) ?? [];
    if (stream.length !== expectedVersion) {
      throw new ConcurrencyError(`${streamId} is at ${stream.length}, expected ${expectedVersion}`);
    }
    const recordedAt = new Date().toISOString();
    for (const event of events) {
      stream.push({ streamId, version: stream.length + 1, recordedAt, event });
    }
    this.streams.set(streamId, stream);
    return stream.length;
  }
}

async function handle(
  store: EventStore,
  streamId: string,
  decide: (state: StockState) => StockEvent[],
  attempts = 3,
): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    const history = await store.read(streamId);
    const state = history.reduce((s, r) => evolve(s, r.event), initialState());
    const newEvents = decide(state);
    if (newEvents.length === 0) return;
    try {
      await store.append(streamId, history.length, newEvents);
      return;
    } catch (error) {
      if (!(error instanceof ConcurrencyError) || attempt >= attempts) throw error;
    }
  }
}

// Usage
const store = new InMemoryEventStore();
const drills = "stock-WH1-DRILL-18V";

await handle(store, drills, () => [{ type: "StockReceived", quantity: 252, purchaseOrderId: "po-311" }]);
await handle(store, drills, (s) => reserve(s, "ord-5531", 240));
await handle(store, drills, () => [{ type: "ReservationReleased", orderId: "ord-5531" }]);

// "When did the number change, and why?" is now a read, not an investigation.
for (const r of await store.read(drills)) {
  console.log(r.version, r.recordedAt, r.event.type);
}

// State as of any version: fold only the first n events.
const asOfVersion = (events: RecordedEvent[], n: number) =>
  events.slice(0, n).reduce((s, r) => evolve(s, r.event), initialState());
console.log(available(asOfVersion(await store.read(drills), 2))); // 12
```

问题一节中的每一个问题现在都有了一个直接的答案。流准确地显示了是哪些操作改变了库存，以及为什么。一个订阅了存储的投影可以为报表服务提供数据。而如果预留代码有一个缺陷，你可以修复 `reserve`，保留历史事件，并把它们重放到修正过的读模型中。

## 何时使用

- 变更的历史是业务的一部分：分类账、库存、预订、理赔、订单，任何人们会问“我们是怎么走到这一步的？”的东西。
- 你需要一条可靠的[审计轨迹](https://en.wikipedia.org/wiki/Audit_trail)，它不会与它所描述的数据出现偏差。
- 好几个下游消费者需要每一次变更，而从一个基于状态的模型中可靠地发布这些变更被证明很困难。
- 你想要回答时间上的问题（“我们在 3 月 3 日知道些什么？”），或者用修正过的逻辑重建视图。
- 领域已经围绕[领域事件](../领域事件/)进行建模，并且团队理解聚合和最终一致性。

## 何时不使用

- 只有当前值才重要的简单 CRUD 数据，例如用户偏好或参考数据。
- 团队需要跨实体的即席查询，并且没有兴趣构建和运维投影。
- 数据必须应要求被真正地擦除（例如根据隐私法），而你对此没有计划。只追加的日志与擦除是相冲突的；诸如加密粉碎（crypto-shredding）之类的技术是存在的，但会增加工作量。
- 实体有着极长的、繁忙的流，并且没有可以关闭它们或为它们创建快照的天然时间点。
- 作为整个系统的默认选择。就像 [CQRS](../命令查询职责分离/) 一样，它在特定的限界上下文中会有回报，而在其他所有地方都会带来代价。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 从构造上就具备完整的、值得信赖的历史和审计轨迹 | 一种对大多数开发者和工具来说都很陌生的持久化模型 |
| 可以重建任何时间点的状态 | 当前状态的查询需要投影，所以读取是最终一致的 |
| 事件直接为投影、集成和分析提供数据 | 事件模式是永久的，需要版本控制和向上转换 |
| 可以通过重放来修复缺陷并重建视图 | 没有快照的话，长的流加载起来很慢 |
| 追加很简单，而争用通过版本变得可见 | 擦除个人数据以及修复错误的事件，需要专门的技术 |

核心矛盾在于历史的价值与与之共处的成本之间。覆盖状态之所以简单，是因为它会遗忘；事件溯源记住一切，所以关于一个事件的名字和形态的每一个决定，都会变成一项长期的承诺。用好它的团队会让事件保持小巧，用业务的语言命名，并有意识地进行版本控制，而且他们会尽早在投影工具上进行投入。苦苦挣扎的团队通常是因为它的优雅而在各处都采用了它，而不是只在历史确实物有所值的地方采用。

## 实现要点

- **用业务语言和过去时为事件命名。** `ReservationReleased` 讲述了一个故事；`StockRowUpdated` 则没有。
- **让 `evolve` 保持纯粹并且是全函数。** 对于一个已经被接受了的事件，它绝不能抛出异常，否则你就再也无法加载这个流了。
- **为事件模式标注版本。** 以兼容的方式增加字段，并使用在读取时把旧的事件形态转换为新形态的向上转换器（upcaster），而不是重写历史。
- **只有在经过测量之后才使用快照。** 大多数流都很短。当它们不短时，每隔 N 个事件存储一个快照；参见[快照事件溯源](../快照/)。
- **从存储中发布，而不是在它旁边发布。** 投影和集成应当读取事件存储的订阅或全局日志，这避免了双重写入。如果你必须发布到一个单独的代理，就使用一个[事务性发件箱](../事务发件箱/)。
- **把内部事件与集成事件分开。** 一个流中的领域事件是聚合私有的；向其他服务发布一份稳定的、经过精心设计的契约。
- **用给定、当、那么（given, when, then）进行测试。** 给定这些过去的事件，当这个命令到达时，那么预期会有这些新事件（或者这个错误）。上面的纯函数让这样的测试变成了一行代码。

## 已知应用

- 会计分类账以及诸如 Git 之类的版本控制系统应用了同样的思想：当前状态是从一段不可变的变更历史中得出的。
- EventStoreDB（现为 KurrentDB），一个专为事件溯源的流而设计的数据库，由 Greg Young 的公司创建。
- Axon Framework 和 Marten（一个面向 .NET、建立在 PostgreSQL 之上的事件存储）提供了事件溯源的聚合和投影。
- Microsoft 的 Azure Architecture Center 记录了这个模式，并附有关于一致性和事件版本控制的指导。

## 相关模式

- [命令查询职责分离](../命令查询职责分离/)：从一个事件溯源的系统中提供当前状态查询的常用方式。
- [快照事件溯源](../快照/)：通过保存周期性的状态来加快长的流的加载。
- [领域事件](../领域事件/)：事件溯源所存储的业务事实。
- [聚合](../聚合/)：拥有每一个事件流的一致性边界。
- [事件驱动架构](../事件驱动架构/)：使用事件进行通信；与把事件用于存储是互补的，但又截然不同。
- [事件携带状态传输](../事件携带状态转移/)：把状态带给其他服务的集成事件。
- [事务性发件箱](../事务发件箱/)：当事件存储和代理相互独立时进行可靠的发布。
- [备忘录模式](../备忘录模式/)：为撤销而捕获状态快照；事件溯源捕获的则是变更。

## 参考文献与延伸阅读

- Martin Fowler，“Event Sourcing”，martinfowler.com，2005 年。<https://martinfowler.com/eaaDev/EventSourcing.html>
- Greg Young，“CQRS Documents”，2010 年。把事件溯源作为 CQRS 背后的存储模型进行了讲解。<https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf>
- Microsoft，“Event Sourcing pattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing>
- Chris Richardson，“Pattern: Event sourcing”，microservices.io。<https://microservices.io/patterns/data/event-sourcing.html>
- Martin Fowler，“What do you mean by Event-Driven?”，martinfowler.com，2017 年。<https://martinfowler.com/articles/201701-event-driven.html>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年。附录 A 讲解了带有事件溯源的聚合。
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。第 11 章讨论了事件溯源和变更流。
