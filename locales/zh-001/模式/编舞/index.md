---
title: 编舞
slug: 编舞
category: cloud
kind: pattern
summary: 让每一个服务对来自其他服务的事件作出反应并发布它自己的事件，使一个业务流程从局部的决策中涌现出来，而没有任何中央协调者。
aliases:
  - 事件编舞
  - 服务编舞
  - 基于编舞的 Saga
  - Event Choreography
  - Service Choreography
  - Choreography-based Saga
tags:
  - microservices
  - event-driven
  - distributed-systems
  - messaging
related:
  - 编排
  - saga-模式
  - 事件驱动架构
  - 发布-订阅通道
  - 流程管理器
  - 事务发件箱
  - 幂等接收者
  - 关联标识符
---
# 编舞

## 概要

在编舞中，一个多步骤的业务流程没有指挥。每一个服务订阅它所关心的事件，完成它自己的那一部分工作，并发布一个描述发生了什么的事件。整个流程是这些局部反应的总和，没有任何一个组件持有完整的计划。

## 别名

事件编舞（Event choreography）、服务编舞（service choreography）。当流程是一个带有补偿的分布式事务时，它常常被称为基于编舞的 Saga（choreography-based saga）。

## 意图

在没有一个中央协调者的情况下，跨越独立部署的服务协调工作，使每一个服务都保持自主，新的参与者可以通过订阅加入进来，并且没有任何一个组件会成为这个流程的瓶颈或单点故障。

## 问题

设想一家在线商店被拆分为一个订单服务、一个库存服务、一个支付服务和一个配送服务。下一个订单会触及所有四个服务：预留库存、对卡进行扣款、预订一位快递员，以及确认订单。如果任何一步失败了，之前的步骤需要被撤销：释放库存，退还扣款。

第一个版本通常是一串同步调用。订单服务调用库存，然后是支付，然后是配送，并等待每一个。这一直有效，直到支付有十分钟变慢了，而下单就完全停止了，因为每一个请求都停在那里等待它。这也意味着订单服务知道其他每一个服务的 API，所以对配送契约的一次变更需要订单服务进行一次协调好的发布。而当市场部要求一个在支付之后奖励积分的会员积分服务时，有人不得不再次编辑订单服务，尽管订单与会员积分毫无关系。

团队希望服务可以被独立地部署、扩展和下线，并希望流程能容忍一个参与者暂时不可用。他们还希望在不触碰产生现有业务事件的服务的情况下，为这些事件添加新的反应。

## 背景与制约因素

- **自主性。** 每一个团队都希望端到端地拥有它的服务，并按照它自己的时间表发布它。
- **时间上的解耦。** 一个宕机了几分钟的参与者应当延迟流程，而不是打断它。
- **可扩展性。** 一个业务事实（“支付已收取”）的新消费者应当可以在不改变生产者的情况下被添加进来。
- **可见性。** 业务仍然需要回答“订单 4711 在哪里，为什么它卡住了？”
- **一致性。** 没有共享的数据库，也没有[两阶段提交](../两阶段提交/)，所以流程必须接受[最终一致性](https://en.wikipedia.org/wiki/Eventual_consistency)，并通过补偿来撤销工作。
- **复杂性预算。** 一个有三个步骤的流程用任何风格都很容易推理；一个有十五个步骤和许多分支的流程则不然。

## 解决方案

用事件取代命令。订单服务不是告诉支付“对这张卡进行扣款”，而是宣布“订单已下达”然后就停下来。支付服务自行决定一个订单被下达意味着它应当对卡进行扣款，而当它完成时，它会宣布“支付已收取”或“支付被拒绝”。其他每一个步骤都遵循同样的节奏：监听，在本地行动，发布结果。

失败也是以同样的方式处理的。当支付发布“支付被拒绝”时，之前预留了库存的库存服务会通过释放预留作出反应，而订单服务会通过把订单标记为已拒绝作出反应。每一个服务都知道如何为它自己的工作进行补偿；没有人告诉它要这样做。

参与者有：

- **事件生产者和消费者**：各个服务。大多数两者都是。每一个都拥有它自己的数据和它自己的本地事务。
- **事件通道**：一个提供[发布-订阅通道](../发布-订阅通道/)的代理或日志，例如一个 Kafka 主题或一个云事件总线。它在时间上和身份上把生产者与消费者解耦开来。
- **事件**：以过去时态表述的不可变的事实（“OrderPlaced”、“StockReserved”），每一个都携带一个把它与一个业务流程实例联系在一起的[关联标识符](../关联标识符/)。
- **本地状态机**：每一个服务跟踪它在每一个流程中的那一部分进展到了哪里，使它可以忽略重复，并知道要补偿什么。

决定性的属性在于知识存在于何处。在[编排](../编排/)中，一个组件持有流程定义并发送命令。在编舞中，流程定义分散在每一个参与者的订阅和处理器之中。

## 结构

```mermaid
sequenceDiagram
    participant O as Order service
    participant B as Event channel
    participant I as Inventory service
    participant P as Payment service
    participant S as Shipping service
    O->>B: OrderPlaced
    B->>I: OrderPlaced
    I->>B: StockReserved
    B->>P: StockReserved
    P->>B: PaymentCaptured
    B->>S: PaymentCaptured
    B->>O: PaymentCaptured
    S->>B: ShipmentBooked
    B->>O: ShipmentBooked
    Note over P,I: On PaymentDeclined, Inventory releases stock and Order rejects the order
```

订单服务通过发布一个事实来启动流程。库存对那个事实作出反应，支付对库存的事实作出反应，而配送对支付的事实作出反应。订单服务监听之后的事件，以更新它向客户显示的状态。没有人调用任何人；每一个箭头都经过通道。失败路径只不过是更多的订阅：之前完成了工作的服务会监听那些意味着“撤销”的事件。

## 示例

这个示例使用一个小的事件总线接口，使服务可以在没有一个特定代理的情况下被展示出来。在生产环境中，总线会是 Kafka、RabbitMQ 或者一个托管的事件服务，而发布会经过一个[事务发件箱](../事务发件箱/)，使一次状态变更与它的事件永远不会不同步。

```typescript
type OrderEvent =
  | { type: "OrderPlaced"; orderId: string; customerId: string; lines: { sku: string; quantity: number }[]; totalCents: number }
  | { type: "StockReserved"; orderId: string; reservationId: string; totalCents: number; customerId: string }
  | { type: "StockUnavailable"; orderId: string; sku: string }
  | { type: "PaymentCaptured"; orderId: string; paymentId: string }
  | { type: "PaymentDeclined"; orderId: string; reason: string };

interface Envelope<E> {
  eventId: string;       // unique per event, used for deduplication
  correlationId: string; // the order id ties one process instance together
  occurredAt: string;
  payload: E;
}

type Handler = (event: Envelope<OrderEvent>) => Promise<void>;

interface EventBus {
  publish(event: OrderEvent): Promise<void>;
  subscribe<T extends OrderEvent["type"]>(
    type: T,
    consumer: string,
    handler: (event: Envelope<Extract<OrderEvent, { type: T }>>) => Promise<void>,
  ): void;
}

// In-memory bus for tests and local runs. Delivery is at-least-once in spirit:
// handlers must tolerate seeing the same event twice.
class InMemoryEventBus implements EventBus {
  private readonly handlers = new Map<string, Handler[]>();

  async publish(event: OrderEvent): Promise<void> {
    const envelope: Envelope<OrderEvent> = {
      eventId: crypto.randomUUID(),
      correlationId: event.orderId,
      occurredAt: new Date().toISOString(),
      payload: event,
    };
    for (const handler of this.handlers.get(event.type) ?? []) {
      queueMicrotask(() => void handler(envelope).catch((err) => console.error(event.type, err)));
    }
  }

  subscribe<T extends OrderEvent["type"]>(
    type: T,
    _consumer: string,
    handler: (event: Envelope<Extract<OrderEvent, { type: T }>>) => Promise<void>,
  ): void {
    const list = this.handlers.get(type) ?? [];
    list.push(handler as Handler);
    this.handlers.set(type, list);
  }
}

// Each service remembers which events it has processed (an idempotent receiver).
class ProcessedEvents {
  private readonly seen = new Set<string>();
  firstTime(eventId: string): boolean {
    if (this.seen.has(eventId)) return false;
    this.seen.add(eventId);
    return true;
  }
}
```

现在是服务。注意它们中没有一个导入或调用另一个；每一个都只知道事件。

```typescript
class InventoryService {
  private readonly reservations = new Map<string, string>(); // orderId -> reservationId
  private readonly processed = new ProcessedEvents();

  constructor(private readonly bus: EventBus, private readonly stock: Map<string, number>) {
    bus.subscribe("OrderPlaced", "inventory", async ({ eventId, payload }) => {
      if (!this.processed.firstTime(eventId)) return;
      const missing = payload.lines.find((l) => (this.stock.get(l.sku) ?? 0) < l.quantity);
      if (missing) {
        await bus.publish({ type: "StockUnavailable", orderId: payload.orderId, sku: missing.sku });
        return;
      }
      for (const l of payload.lines) this.stock.set(l.sku, this.stock.get(l.sku)! - l.quantity);
      const reservationId = `res-${payload.orderId}`;
      this.reservations.set(payload.orderId, reservationId);
      await bus.publish({
        type: "StockReserved",
        orderId: payload.orderId,
        reservationId,
        totalCents: payload.totalCents,
        customerId: payload.customerId,
      });
    });

    // Compensation: Inventory undoes its own work when it hears payment failed.
    bus.subscribe("PaymentDeclined", "inventory", async ({ eventId, payload }) => {
      if (!this.processed.firstTime(eventId)) return;
      if (this.reservations.delete(payload.orderId)) {
        console.log(`inventory: released reservation for ${payload.orderId}`);
        // Restoring quantities is omitted for brevity.
      }
    });
  }
}

class PaymentService {
  private readonly processed = new ProcessedEvents();

  constructor(private readonly bus: EventBus, private readonly charge: (customerId: string, cents: number) => Promise<string | null>) {
    bus.subscribe("StockReserved", "payment", async ({ eventId, payload }) => {
      if (!this.processed.firstTime(eventId)) return;
      const paymentId = await this.charge(payload.customerId, payload.totalCents);
      await bus.publish(
        paymentId
          ? { type: "PaymentCaptured", orderId: payload.orderId, paymentId }
          : { type: "PaymentDeclined", orderId: payload.orderId, reason: "card_declined" },
      );
    });
  }
}

type OrderStatus = "pending" | "confirmed" | "rejected";

class OrderService {
  readonly statuses = new Map<string, OrderStatus>();

  constructor(private readonly bus: EventBus) {
    bus.subscribe("PaymentCaptured", "orders", async ({ payload }) => this.setStatus(payload.orderId, "confirmed"));
    bus.subscribe("PaymentDeclined", "orders", async ({ payload }) => this.setStatus(payload.orderId, "rejected"));
    bus.subscribe("StockUnavailable", "orders", async ({ payload }) => this.setStatus(payload.orderId, "rejected"));
  }

  async placeOrder(orderId: string, customerId: string, lines: { sku: string; quantity: number }[], totalCents: number) {
    this.statuses.set(orderId, "pending");
    await this.bus.publish({ type: "OrderPlaced", orderId, customerId, lines, totalCents });
  }

  private setStatus(orderId: string, status: OrderStatus): void {
    // Only move forward from pending; late or duplicate events cannot flip a final status.
    if (this.statuses.get(orderId) === "pending") this.statuses.set(orderId, status);
  }
}

// Wiring it together.
const bus = new InMemoryEventBus();
const orders = new OrderService(bus);
new InventoryService(bus, new Map([["KB-101", 5]]));
new PaymentService(bus, async (_customer, cents) => (cents <= 50_000 ? `pay-${crypto.randomUUID()}` : null));

await orders.placeOrder("ord-4711", "cust-9", [{ sku: "KB-101", quantity: 1 }], 12_900);
await new Promise((resolve) => setTimeout(resolve, 10));
console.log(orders.statuses.get("ord-4711")); // "confirmed"
```

之后添加一个会员积分服务，只需要为 `PaymentCaptured` 添加一个新的订阅者。没有任何现有的服务需要改变，也不需要对订单、库存或支付进行部署。这正是编舞的主要回报。

这个示例也显示了主要的代价。为了得知一个订单被下达之后会发生什么，你必须阅读三个类，并在脑子里把它们的订阅连接起来。有四个服务时，这没有问题。有十二个时，你就需要工具了。

## 何时使用

- 流程很短，并且大体上是线性的，分支很少，例如三到五个步骤。
- 每一个步骤都是对一个业务事实的自然反应，而组织的其他部分可能也会关心这个事实。
- 团队独立地拥有他们的服务，而你希望避免一个所有团队都必须去改变的共享组件。
- 现有事件的新消费者会定期出现（分析、通知、会员积分、欺诈检查）。
- 你已经在运行一个事件代理，并且有关于[幂等接收者](../幂等接收者/)、发件箱和模式演进的实践。
- 参与者必须在它们中的一个短暂不可用时继续工作。

## 何时不使用

- 流程有许多步骤、条件分支、超时或者人工审批。转而把那种逻辑放在一个[编排](../编排/)中，在那里它可以在一个地方被读懂。
- 业务需要每一个流程实例都有一个精确的、可以查询的状态，以及一个改变步骤顺序的单一地方。
- 步骤必须以一个经常变化的严格顺序运行。每一次变更都会波及好几个服务的订阅。
- 你还没有可靠的消息传递、关联和[分布式追踪](../分布式追踪/)。没有可观测性的编舞只是瞎猜。
- 在一个团队控制之下的两三个服务同步地相互调用，并且对此很满意。添加一个代理只会增加活动部件，而不会换来自主性。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有需要构建、扩展或保持可用的中央协调者 | 流程只是隐式地存在，分散在许多处理器之中 |
| 服务保持松耦合；生产者不知道消费者 | 没有额外的工具，很难回答“这个订单处于什么状态？” |
| 新的行为可以通过订阅添加进来，无需触碰生产者 | 事件之间的循环依赖可能会在不被注意的情况下出现 |
| 能够容忍参与者暂时不可用 | 补偿逻辑是分散的，很容易出错 |
| 每一个团队拥有并发布它自己的逻辑 | 改变步骤的顺序意味着要在好几个服务中进行协调的变更 |
| 随着代理自然地扩展 | 测试端到端的流程需要集成环境或契约测试 |

核心矛盾在于自主性与可读性之间。编舞让每一个服务的独立性最大化，而它为此付出的代价是让整个流程在代码中变得不可见。Sam Newman 在 *Building Microservices* 中的经验法则是一个很好的起点：编舞往往适合由好几个团队拥有的流程，而当一个团队拥有整个流程时，编排常常更容易。当一个编舞增长到没有人能凭记忆解释它的程度时，为那个流程引入一个编排器，而不是堆砌更多的事件。

## 实现要点

- **发布事实，而不是伪装起来的命令。** 一个叫作 `ChargeCustomer` 的事件是一个通过代理路由的命令；它把生产者与一个消费者耦合在一起。以发生了什么来为事件命名。
- **使用一个发件箱。** 写入你的数据库和发布到代理是两个操作。使用一个[事务发件箱](../事务发件箱/)，使它们中没有一个能在另一个不成功的情况下成功。
- **预期会有重复和重新排序。** 代理至少投递一次，而来自不同生产者的事件可能以任何顺序到达。按事件 ID 去重并保护状态转换，就像 `OrderService` 用它的“只能从待处理状态转换”规则所做的那样。
- **在所有地方携带一个关联 ID。** 一个流程实例中的每一个事件都应当共享它，而你的日志和追踪都应当以它为索引。
- **在事后让流程变得可见。** 构建一个监听所有流程事件、并按关联 ID 记录时间线的读取模型。有些团队把它称为一个流程监视器；它只观察，从不发出命令。
- **留意事件循环。** 如果 A 对 B 的事件作出反应，而 B 对 A 的事件作出反应，一个缺陷可能会产生一个无限循环。在仓库中保存一张事件流图，并评审对它的变更。
- **对事件模式进行版本控制。** 你从未见过的消费者依赖于你的事件形态。添加字段；不要在没有迁移计划的情况下重命名或移除它们。消费者一侧的一个[容错读取者](../容错读取者/)会有所帮助。

## 已知应用

- 基于编舞的 Saga 是 Chris Richardson 的 *Microservices Patterns* 中所描述的两种 Saga 风格之一，并附有基于他的 Eventuate Tram 框架构建的示例。
- Amazon EventBridge、Azure Event Grid 和 Google Cloud Eventarc 是常被用来在无服务器函数和服务之间构建编舞式工作流的托管事件路由器。
- Apache Kafka 被广泛地用作编舞式微服务的事件骨干，每一个服务在它自己的消费者组中消费主题。
- Microsoft Azure 架构中心把编舞记录为一个云设计模式，并附有一个无人机配送的参考场景。

## 相关模式

- [编排](../编排/)：替代方案，有一个拥有流程并发出命令的中央协调者。
- [Saga 模式](../saga-模式/)：一个带有补偿的本地事务序列；它可以用编舞或编排来实现。
- [事件驱动架构](../事件驱动架构/)：编舞所处的更广泛的架构风格。
- [发布-订阅通道](../发布-订阅通道/)：让一个事件到达许多独立消费者的消息通道。
- [流程管理器](../流程管理器/)：企业集成模式中对一个中央协调者的称呼，是编舞的反面。
- [路由单](../路由单/)：一种折中方案，在其中消息携带着它自己的行程，所以有一个计划，但没有一个正在运行的协调者。
- [事务发件箱](../事务发件箱/)：让状态变更与事件发布成为原子的。
- [幂等接收者](../幂等接收者/)：让处理器能够经受住代理所产生的重复投递。
- [事件携带状态转移](../事件携带状态转移/)：丰富事件，使消费者不需要回调生产者。

## 参考文献与延伸阅读

- Microsoft，“Choreography pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/choreography>
- Microsoft，“Saga distributed transactions pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年，第 4 章“Managing transactions with sagas”。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Saga”，microservices.io。<https://microservices.io/patterns/data/saga.html>
- Sam Newman，*Building Microservices: Designing Fine-Grained Systems*，第 2 版，O'Reilly，2021 年，第 6 章“Workflow”。
- Martin Fowler，“What do you mean by 'Event-Driven'?”，martinfowler.com，2017 年。<https://martinfowler.com/articles/201701-event-driven.html>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年。<https://www.enterpriseintegrationpatterns.com/>
- Gregor Hohpe，“Starbucks Does Not Use Two-Phase Commit”，2004 年。<https://www.enterpriseintegrationpatterns.com/ramblings/18_starbucks.html>
- Bernd Ruecker，*Practical Process Automation*，O'Reilly，2021 年。
- Wikipedia，“Service choreography”。<https://en.wikipedia.org/wiki/Service_choreography>
