---
title: 事件驱动架构
slug: 事件驱动架构
category: architecture
kind: pattern
summary: 用这样的组件来构建一个系统：它们把关于所发生之事的事实作为事件宣布出来，并对其他组件的事件作出反应，而不是直接相互调用。
aliases:
  - EDA
  - 基于事件的架构
  - Event-Based Architecture
tags:
  - architecture-style
  - asynchronous
  - messaging
  - distributed-systems
  - decoupling
related:
  - 发布-订阅通道
  - 事件溯源
  - 编舞
  - 事件携带状态转移
  - 事务发件箱
  - 幂等接收者
  - 微服务架构
  - 观察者模式
---
# 事件驱动架构

## 概要

在一个事件驱动架构中，组件通过发布事件来进行通信，事件是对某件已经发生了的事情的记录，例如“订单已下达”或“付款已扣取”。其他组件订阅它们所关心的事件，并按照自己的节奏作出反应。生产者不知道谁在倾听，这让你可以在不触及引发它的代码的情况下增加行为，代价是整个系统的总体流程更难看清。

## 别名

EDA、基于事件的架构。Mark Richards 和 Neal Ford 描述了它的两种拓扑，“代理者”（没有中央协调者）和“中介者”（由一个事件中介者编排各个步骤）；本页默认使用代理者拓扑。

## 意图

把某件事情发生之处的组件，与需要对它作出响应的组件解耦，使每一个组件都可以被独立地构建、部署、扩展和失败，并使新的反应可以在不修改源头的情况下被添加进来。

## 问题

设想一家网上商店的订单服务。当一位顾客下单时，服务保存订单，然后在同一个请求中调用库存服务来预留库存，调用邮件服务来发送一封确认邮件，调用积分服务来奖励积分，调用欺诈服务来为订单打分，并调用分析管道来记录这笔销售。

这些调用中的每一个，都是结账失败或变慢的一个原因。如果积分服务因为一次部署而停机，订单应当失败吗？如果分析需要两秒钟，顾客应当等待两秒钟吗？更糟的是，每一项新需求都会落在同一个函数中。市场部门想要一封“首单”优惠券邮件；仓库想要一个拣货单通知；财务部门想要一条分类账记录。每一个请求都意味着要编辑、测试并重新部署订单服务，而这个服务的团队现在拥有了半个公司的集成清单。

订单服务其实并不负责积分或分析。它负责的是订单。它知道一个许多其他人都关心的事实：一个订单被下达了。设计上的问题在于，如何分享这个事实，而不必包揽每一个人对它的反应。

## 背景与制约因素

- **许多消费者，一个事实。** 单个业务事件（一个订单、一次注册、一次发货）会引起好几个团队的兴趣，而这个名单还会增长。
- **不同的速度和可用性。** 有些反应必须在几毫秒之内发生；另一些可以等待几分钟。有些消费者不太可靠。你不希望最慢或可用性最差的消费者来为生产者定下步调。
- **独立的变化。** 团队希望在无需与生产团队协调一次发布的情况下增加反应。
- **一致性期望。** 用户和下游系统常常能够容忍短暂的延迟，但是有些流程（在发货之前扣款）需要明确的顺序和保证。
- **可见性。** 直接调用在代码中很容易追踪；间接的反应则不然。
- **失败处理。** 异步投递意味着重试、重复和乱序到达是正常的，而不是例外的。

## 解决方案

把重要的状态变化建模为事件，并把它们发布到一个[事件](https://en.wikipedia.org/wiki/Event_(computing))通道上，通常是一个[消息代理](https://en.wikipedia.org/wiki/Message_broker)或者一个诸如 Apache Kafka 之类的日志。生产者记录下事实，然后继续前进。消费者订阅它们所需要的事件类型，并独立地作出反应，常常还会发布它们自己的事件。这种架构建立在[发布-订阅](https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern)消息传递之上，而不是请求与响应之上。

参与者有：

- **事件**：对一个事实的不可变记录，用过去时命名（`OrderPlaced`，而不是 `PlaceOrder`）。它有一个标识符、一个类型、一个时间戳、一个模式版本和一个载荷。
- **生产者**（或发布者）：事实产生之处的组件。它拥有事件的模式。
- **事件通道**：存储和投递事件的代理、主题、流或总线。参见[发布-订阅通道](../发布-订阅通道/)和[消息代理](../消息代理/)。
- **消费者**（或订阅者）：对一个事件作出反应的组件。它拥有自己的反应，并且必须容忍重复和延迟。
- **事件中介者**（仅限中介者拓扑）：一个接收发起事件、并分派一个工作流各个步骤的协调者，也就是换了个名字的[编排](../编排/)。

Martin Fowler 在 2017 年的文章中指出，“事件驱动”至少被用来指代四种不同的东西：事件通知（一条轻薄的“发生了某件事，细节请来问我”的消息）、[事件携带状态转移](../事件携带状态转移/)（事件携带着数据，使消费者无需回调）、[事件溯源](../事件溯源/)（事件是记录系统）以及 [CQRS](../命令查询职责分离/)（分离的写模型和读模型，常常由事件来供给）。决定你指的是哪一种。事件驱动架构是总体的风格；另外三种是你可能会、也可能不会在其中使用的具体技术。

## 结构

```mermaid
flowchart LR
    OS[Order service] -- OrderPlaced --> CH[(Event channel)]
    CH -- OrderPlaced --> INV[Inventory service]
    CH -- OrderPlaced --> EM[Email service]
    CH -- OrderPlaced --> LOY[Loyalty service]
    CH -- OrderPlaced --> AN[Analytics]
    INV -- StockReserved / StockShortage --> CH
    CH -- StockShortage --> OS
```

订单服务写入订单，并把 `OrderPlaced` 发布到通道上。四个消费者各自收到自己的一份副本，并独立地采取行动。库存服务接着发布 `StockReserved` 或 `StockShortage`，而订单服务订阅缺货事件，以便取消订单或转为缺货订单。没有任何组件调用另一个组件；每一个组件都只知道它所生产和消费的事件类型。这就是代理者拓扑，而这一连串的反应就是[编舞](../编舞/)。

## 示例

这个示例用 TypeScript 展示了应用程序一侧：一个带类型的事件信封，一个由真实的代理客户端来实现的小型总线接口，一个通过[事务发件箱](../事务发件箱/)进行写入、使事件永远不会丢失的生产者，以及一个幂等的消费者。

```typescript
import { randomUUID } from "node:crypto";

interface EventEnvelope<TType extends string, TPayload> {
  id: string;            // unique per event, used for deduplication
  type: TType;
  version: number;       // schema version of the payload
  occurredAt: string;    // ISO 8601
  source: string;
  correlationId: string;
  payload: TPayload;
}

type OrderPlaced = EventEnvelope<"OrderPlaced", {
  orderId: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
  totalCents: number;
  currency: string;
}>;

type StockShortage = EventEnvelope<"StockShortage", { orderId: string; sku: string; missing: number }>;

type DomainEvent = OrderPlaced | StockShortage;

type Handler<E extends DomainEvent> = (event: E) => Promise<void>;

interface EventBus {
  publish(event: DomainEvent): Promise<void>;
  subscribe<T extends DomainEvent["type"]>(
    type: T,
    consumerGroup: string,
    handler: Handler<Extract<DomainEvent, { type: T }>>,
  ): void;
}
```

生产者在一个数据库事务中保存订单和事件。一个单独的中继读取发件箱表并进行发布，所以在“提交”和“发布”之间发生的一次崩溃不会丢掉事件。

```typescript
interface Tx {
  insertOrder(order: { id: string; customerId: string; totalCents: number; status: string }): Promise<void>;
  insertOutbox(event: DomainEvent): Promise<void>;
}
interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

class OrderService {
  constructor(private readonly db: Database) {}

  async placeOrder(customerId: string, lines: OrderPlaced["payload"]["lines"]): Promise<string> {
    const orderId = randomUUID();
    const totalCents = lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);

    await this.db.transaction(async (tx) => {
      await tx.insertOrder({ id: orderId, customerId, totalCents, status: "placed" });
      await tx.insertOutbox({
        id: randomUUID(),
        type: "OrderPlaced",
        version: 1,
        occurredAt: new Date().toISOString(),
        source: "order-service",
        correlationId: orderId,
        payload: { orderId, customerId, lines, totalCents, currency: "USD" },
      });
    });

    return orderId; // the customer gets an answer without waiting for any consumer
  }
}
```

消费者记录下它已经处理过哪些事件。代理以“至少一次”的方式进行投递，所以同一个事件可能会到达两次；[幂等接收者](../幂等接收者/)检查让第二次投递变得无害。

```typescript
interface ProcessedEvents {
  // Returns false if the id was already recorded.
  tryRecord(consumer: string, eventId: string): Promise<boolean>;
}

interface LoyaltyLedger {
  award(customerId: string, points: number, reason: string): Promise<void>;
}

function registerLoyaltyConsumer(bus: EventBus, processed: ProcessedEvents, ledger: LoyaltyLedger): void {
  const consumer = "loyalty-service";

  bus.subscribe("OrderPlaced", consumer, async (event) => {
    if (!(await processed.tryRecord(consumer, event.id))) return; // duplicate delivery

    const points = Math.floor(event.payload.totalCents / 100); // one point per dollar
    await ledger.award(event.payload.customerId, points, `order:${event.payload.orderId}`);
  });
}
```

现在，增加仓库拣货单或财务分类账，只是在另一个服务中多一次 `subscribe` 调用。订单服务不会改变，不会重新部署，也不需要知道这些消费者的存在。在生产环境中，`tryRecord` 和 `award` 应当共享一个事务，或者分类账的写入本身应当以事件 ID 为键，使在它们之间发生的一次崩溃不会丢失积分或让积分翻倍。

## 何时使用

- 一个业务事实必须触发由不同团队所拥有的好几种独立的反应。
- 当消费者很慢、停机或正在部署时，生产者应当继续工作。
- 负载会突发性地到来，而你希望消费者按照自己的节奏进行处理，由通道充当一个缓冲（参见[基于队列的负载均衡](../基于队列的负载均衡/)）。
- 你预期会经常出现新的消费者，例如分析、审计、搜索索引或通知。
- 数据必须在[限界上下文](../限界上下文/)或服务之间流动，而无需每一方去查询对方的数据库。
- 你需要一份关于所发生之事的持久历史，用于重放、审计或构建新的读模型。

## 何时不使用

- 调用者现在就需要一个答案才能继续，例如“这张卡有效吗？”或“价格是多少？”。使用同步的请求与响应。
- 工作流是一个只有一个所有者、并带有复杂回滚规则的严格序列。一个普通的函数，或者一个显式的[编排](../编排/)或 [Saga 模式](../saga-模式/) 协调者，比一条没有人能看到全貌的反应链更容易推理。
- 系统很小，一个团队拥有它的全部，一次进程内的调用或者[观察者模式](../观察者模式/)就足够了。一个代理是你必须运行、监控并保障安全的基础设施。
- 用户无法容忍[最终一致性](https://en.wikipedia.org/wiki/Eventual_consistency)，例如一个银行余额必须在下一个屏幕上立即反映一次转账。
- 你的团队没有跨越异步跳转进行追踪的工具。没有[分布式追踪](../分布式追踪/)和关联标识符，调试就会变成考古。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 生产者和消费者独立地部署、扩展和失败 | 端到端的流程是隐式的，在任何一个代码库中都很难看清 |
| 新的反应不需要修改生产者 | 最终一致性；用户可能会在片刻之间看到过时的数据 |
| 通道吸收负载峰值和消费者的停机 | 每一处都必须处理重复、重试和乱序投递 |
| 事件形成了一条天然的审计轨迹，并且可以被重放 | 事件模式变成了难以修改的公开契约 |
| 通过并行的、异步的处理获得高吞吐量 | 代理是需要运维、保障安全并为之付费的关键基础设施 |

核心矛盾在于解耦与可理解性之间。每一个组件都变得更简单，因为它不再需要了解其他组件，而系统作为一个整体则变得更难理解，因为没有任何人的代码描述了完整的流程。Fowler 恰恰对此提出过警告：事件通知让增加行为变得很容易，却让回答“当一个订单被下达时会发生什么？”变得很难。通过以下方式来管理这一矛盾：把事件目录和模式保存在一个可以被发现的地方，用一个关联标识符追踪每一个事件，并在顺序本身就是业务规则的工作流中切换到显式的编排。

## 实现要点

- **把事件命名为事实。** `OrderPlaced` 邀请消费者作出反应；`SendConfirmationEmail` 则是一个伪装起来的命令，它把生产者与一个消费者耦合在了一起。参见[事件消息](../事件消息/)和[命令消息](../命令消息/)。
- **在没有安全网的情况下，永远不要在事务之外进行发布。** 先写入数据库、再调用代理，是一种在崩溃时会丢失事件的双重写入。使用[事务发件箱](../事务发件箱/)或[变更数据捕获](../变更数据捕获/)。
- **假定至少一次的投递。** 让每一个消费者都是幂等的，并把毒消息送到一个[死信通道](../死信通道/)，而不是永远地重试下去。
- **为模式标注版本。** 增加字段，而不要重命名或移除它们，并让消费者成为一个[容错读取者](../容错读取者/)。当有许多团队在发布时，一个模式注册表会有所帮助。
- **有意识地决定载荷的大小。** 轻薄的通知迫使消费者进行回调，重新造成了耦合和负载；臃肿的事件则会复制数据并泄露内部细节。[事件携带状态转移](../事件携带状态转移/)解释了其中的权衡。
- **为了顺序而进行分区。** 大多数代理只在一个分区之内保证顺序。以聚合 ID（例如 `orderId`）作为事件的键，使一个订单的事件按顺序到达。
- **用契约进行测试。** 生产者的测试应当断言事件的形态；消费者的测试应当输入录制下来的事件。[消费者驱动契约](../消费者驱动契约/)对事件和对 HTTP 一样有效。

## 已知应用

- LinkedIn 构建了 Apache Kafka 来在系统之间传递活动事件，而 Kafka 如今已是事件驱动系统常见的主干。
- 诸如 Amazon EventBridge、Azure Event Grid 和 Google Cloud Eventarc 之类的云事件路由器，就是为了在服务和函数之间路由事件而存在的。
- 来自诸如 GitHub 和 Stripe 之类的服务的 Webhook，是通过 HTTP 投递给外部消费者的事件通知。
- 图形用户界面，从浏览器的 DOM 事件到桌面工具包，在单个进程的尺度上都是事件驱动的。

## 相关模式

- [发布-订阅通道](../发布-订阅通道/)：把一个事件投递给许多消费者的消息通道。
- [事件溯源](../事件溯源/)：把事件存储为事实的来源；一个事件驱动的系统可以使用它，也可以不使用。
- [编舞](../编舞/)：代理者拓扑通过反应来运行一个工作流的方式；[编排](../编排/)是中介者式的替代方案。
- [事件携带状态转移](../事件携带状态转移/)：在事件中放入足够的数据，使消费者无需回调。
- [事务发件箱](../事务发件箱/)：伴随一次数据库写入可靠地发布事件。
- [幂等接收者](../幂等接收者/)：让重复的投递变得安全。
- [微服务架构](../微服务架构/)：常常使用事件来让服务保持解耦；[无服务器架构](../无服务器架构/)把它们用作函数的触发器。
- [观察者模式](../观察者模式/)：在单个进程之内的同一思想，采用同步的、内存中的投递。

## 参考文献与延伸阅读

- Mark Richards 和 Neal Ford，*Fundamentals of Software Architecture: An Engineering Approach*，O'Reilly Media，2020 年。关于事件驱动架构的一章讲解了代理者和中介者两种拓扑。<https://www.oreilly.com/library/view/fundamentals-of-software/9781492043447/>
- Martin Fowler，“What do you mean by 'Event-Driven'?”，martinfowler.com，2017 年。<https://martinfowler.com/articles/201701-event-driven.html>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.enterpriseintegrationpatterns.com/>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年。第 11 章，“Stream Processing”。<https://dataintensive.net/>
- Microsoft，“Event-driven architecture style”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/event-driven>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年。讲解了领域事件、事务性发件箱和 Saga。<https://www.manning.com/books/microservices-patterns>
- Jonas Bonér、Dave Farley、Roland Kuhn 和 Martin Thompson，“The Reactive Manifesto”，2014 年。<https://www.reactivemanifesto.org/>
- Wikipedia，“Event-driven architecture”。<https://en.wikipedia.org/wiki/Event-driven_architecture>
