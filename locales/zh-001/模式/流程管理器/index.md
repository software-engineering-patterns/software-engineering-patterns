---
title: 流程管理器
slug: 流程管理器
category: enterprise-integration
kind: pattern
summary: 从一个接收每一个中间结果、并决定下一步发送哪条消息的有状态组件，来协调一个多步骤的、由消息驱动的流程。
aliases:
  - 流程协调者
  - 工作流协调者
  - Process coordinator
  - Workflow coordinator
tags:
  - messaging
  - workflow
  - orchestration
  - integration
  - state-machine
related:
  - 路由单
  - saga-模式
  - 编排
  - 编舞
  - 关联标识符
  - 聚合器
  - 中介者模式
  - 消息存储
---
# 流程管理器

## 概要

流程管理器是一个运行由若干次消息交换组成的业务流程的组件。它为每一个正在运行的流程实例保存一条状态记录，接收属于那个实例的每一条回复和每一个事件，并根据当前的状态和新的消息决定下一步发送什么。各个步骤保持为简单的服务；由流程管理器掌握流程。

## 别名

流程协调者（Process coordinator）、工作流协调者（Workflow coordinator）。在领域驱动设计和 CQRS 的圈子里，同样的思想常常被称为“saga”，它与用于分布式事务的 [Saga 模式](../saga-模式/) 有所重叠，但并不相同。

## 意图

当各个步骤在设计时未知并且并非严格按顺序进行时，让一条消息经过好几个处理步骤：也就是当下一步取决于中间结果、当步骤并行运行，以及当流程必须等待、超时或进行补偿的时候。

## 问题

考虑一家网上商店中的订单履约。当一个订单被下达时：

1. 库存服务必须预留库存，而支付服务必须对卡进行授权。这两者可以同时运行。
2. 如果两者都成功了，配送服务就预订一家承运商。
3. 如果付款被拒绝，库存预留就必须被释放，并告知客户。
4. 如果库存不足，订单可能会被拆分：现在发出可以提供的部分，把其余部分列为缺货待补，并且只对发出的部分进行扣款。
5. 如果支付服务在 15 分钟之内都没有回复，订单就去往一个人工复核队列。

一个[路由单](../路由单/)无法表达这一切，因为它在开始时就规划好了整条路线，而第 3 到第 5 步取决于那些尚不存在的结果。你可以让各个服务对彼此的事件做出反应（库存发布“已预留”，支付监听并进行授权，配送监听“已授权”），但那样一来，流程的规则就被涂抹在四个代码库之中。问一问“在库存已经预留之后支付超时了会发生什么？”，没有人能指出答案在哪里。

流程有它自己的规则，而它们需要一个归宿。

## 背景与制约因素

- **下一步取决于刚刚发生了什么。** 分支、重试和备选路径由中间结果来驱动。
- **有些步骤并行运行，并且必须被汇合。** 配送要等待预留和授权两者。
- **流程需要时间。** 步骤之间可能会过去几分钟、几天或几周，而流程必须在重启和部署之后依然存活。
- **消息会乱序到达，也会不止一次到达。** 协调者必须处理重复和迟到的回复。
- **服务应当对流程保持无知。** 支付服务对付款进行授权；它不应当知道接下来是配送。
- **一个中央协调者是一个依赖。** 它必须是可用的、可扩展的和正确的，而如果每一条规则都落到它那里，它就可能长成一个上帝对象。

## 解决方案

引入一个位于流程中枢的流程管理器。一条触发消息（这里是 `OrderPlaced`）创建一个新的流程实例，带有它自己的状态记录。流程管理器向各个服务发送命令消息，并请它们回复到它自己的输入通道。每一条回复都携带一个[关联标识符](../关联标识符/)，使流程管理器可以加载正确的实例。对于每一条传入的消息，它加载状态，应用流程规则，保存新的状态，然后发送接下来的命令。

参与者有：

- **触发消息**：启动一个新的流程实例。
- **流程管理器**：无状态的处理逻辑加上路由规则。它常常被建模为一个[有限状态机](https://en.wikipedia.org/wiki/Finite-state_machine)。
- **流程实例状态**：每一个正在运行的流程一条持久化的记录，以关联 ID 为键，保存着当前的状态以及剩余步骤所需要的任何数据。
- **处理步骤**：完成实际工作的服务，每一个都有一个请求通道和一个回复通道。
- **计时器**：在一条预期的回复没有及时到达时唤醒流程管理器的定时消息。

流程管理器是[编排](../编排/)的消息传递形式。它的对应物是[编舞](../编舞/)，其中没有中枢，每一个服务对事件做出反应。它也是实现一个编排式 [Saga 模式](../saga-模式/) 的通常方式：Saga 描述了如何借助补偿动作在服务之间保持数据一致，而流程管理器是驱动这些动作的组件。一个[聚合器](../聚合器/)同样是有状态的和由关联驱动的，但它只是把相关的消息收集成一条；而一个流程管理器决定接下来会发生什么。

## 结构

```mermaid
sequenceDiagram
    participant Shop as Order service
    participant PM as Fulfillment process manager
    participant Store as Process state store
    participant Inv as Inventory
    participant Pay as Payments
    participant Ship as Shipping
    Shop->>PM: OrderPlaced(orderId)
    PM->>Store: create instance (Started)
    PM->>Inv: ReserveStock(orderId)
    PM->>Pay: AuthorizePayment(orderId)
    Inv-->>PM: StockReserved(orderId)
    PM->>Store: save (Reserved, awaiting payment)
    Pay-->>PM: PaymentAuthorized(orderId)
    PM->>Store: save (ReadyToShip)
    PM->>Ship: BookShipment(orderId)
    Ship-->>PM: ShipmentBooked(orderId)
    PM->>Store: save (Completed)
```

每一个进入流程管理器的箭头都是一条按订单 ID 关联的回复。在每一条回复之后，流程管理器加载实例、做出决定、保存，然后发送。服务之间从不相互交谈。如果到达的是 `PaymentDeclined`，流程管理器就会向库存发送 `ReleaseStock`，并向通知服务发送 `NotifyCustomer`。

## 示例

一个好的流程管理器的核心是一个纯粹的决策函数：给定当前的状态和一条消息，返回新的状态以及要发送的命令。让它保持纯粹，会让规则易于阅读和测试。外围的处理器负责加载、保存和发送。

```typescript
type FulfillmentEvent =
  | { type: "OrderPlaced"; orderId: string; amountCents: number; skus: string[] }
  | { type: "StockReserved"; orderId: string }
  | { type: "StockUnavailable"; orderId: string; missingSkus: string[] }
  | { type: "PaymentAuthorized"; orderId: string; authorizationId: string }
  | { type: "PaymentDeclined"; orderId: string; reason: string }
  | { type: "PaymentTimedOut"; orderId: string }
  | { type: "ShipmentBooked"; orderId: string; trackingNumber: string };

type Command =
  | { to: "inventory"; type: "ReserveStock" | "ReleaseStock"; orderId: string; skus: string[] }
  | { to: "payments"; type: "AuthorizePayment"; orderId: string; amountCents: number }
  | { to: "payments"; type: "VoidAuthorization"; orderId: string; authorizationId: string }
  | { to: "shipping"; type: "BookShipment"; orderId: string }
  | { to: "notifications"; type: "NotifyCustomer"; orderId: string; template: string }
  | { to: "review"; type: "OpenManualReview"; orderId: string; reason: string }
  | { to: "timer"; type: "ScheduleTimeout"; orderId: string; event: "PaymentTimedOut"; afterMs: number };

type Status = "Started" | "ReadyToShip" | "Shipping" | "Completed" | "Canceled" | "InReview";

interface FulfillmentState {
  orderId: string;
  status: Status;
  skus: string[];
  stockReserved: boolean;
  authorizationId?: string;
  version: number;
}

interface Decision { state: FulfillmentState; commands: Command[] }

const PAYMENT_TIMEOUT_MS = 15 * 60_000;

function decide(state: FulfillmentState | undefined, event: FulfillmentEvent): Decision | undefined {
  if (event.type === "OrderPlaced") {
    if (state) return undefined; // duplicate trigger
    return {
      state: { orderId: event.orderId, status: "Started", skus: event.skus, stockReserved: false, version: 0 },
      commands: [
        { to: "inventory", type: "ReserveStock", orderId: event.orderId, skus: event.skus },
        { to: "payments", type: "AuthorizePayment", orderId: event.orderId, amountCents: event.amountCents },
        { to: "timer", type: "ScheduleTimeout", orderId: event.orderId, event: "PaymentTimedOut", afterMs: PAYMENT_TIMEOUT_MS },
      ],
    };
  }
  if (!state || state.status !== "Started") {
    return state?.status === "Shipping" && event.type === "ShipmentBooked"
      ? { state: { ...state, status: "Completed" }, commands: [{ to: "notifications", type: "NotifyCustomer", orderId: state.orderId, template: "order-shipped" }] }
      : undefined; // late or duplicate message for a finished step: ignore
  }

  switch (event.type) {
    case "StockReserved":
      return advance({ ...state, stockReserved: true });
    case "PaymentAuthorized":
      return advance({ ...state, authorizationId: event.authorizationId });
    case "PaymentDeclined":
      return cancel(state, "payment-declined");
    case "StockUnavailable":
      return cancel(state, "out-of-stock");
    case "PaymentTimedOut":
      return state.authorizationId
        ? undefined // already authorized; the timer fired late
        : { state: { ...state, status: "InReview" }, commands: [{ to: "review", type: "OpenManualReview", orderId: state.orderId, reason: "payment timeout" }] };
    default:
      return undefined;
  }
}

// Join point: ship only when both parallel branches have succeeded.
function advance(state: FulfillmentState): Decision {
  if (state.stockReserved && state.authorizationId) {
    return { state: { ...state, status: "Shipping" }, commands: [{ to: "shipping", type: "BookShipment", orderId: state.orderId }] };
  }
  return { state, commands: [] };
}

// Compensate whatever already succeeded.
function cancel(state: FulfillmentState, template: string): Decision {
  const commands: Command[] = [{ to: "notifications", type: "NotifyCustomer", orderId: state.orderId, template }];
  if (state.stockReserved) commands.push({ to: "inventory", type: "ReleaseStock", orderId: state.orderId, skus: state.skus });
  if (state.authorizationId) commands.push({ to: "payments", type: "VoidAuthorization", orderId: state.orderId, authorizationId: state.authorizationId });
  return { state: { ...state, status: "Canceled" }, commands };
}
```

处理器把决策包裹在机制之中：按关联 ID 加载、做出决定、带着一次乐观的版本检查进行保存，然后发送。保存和发送应当是原子的；[事务发件箱](../事务发件箱/)是达到这一点的通常方式。

```typescript
class ConcurrencyError extends Error {}

interface ProcessStore {
  load(orderId: string): Promise<FulfillmentState | undefined>;
  // Writes the state and queues the commands in one transaction; throws ConcurrencyError on a stale version.
  saveAndQueue(state: FulfillmentState, expectedVersion: number | undefined, commands: Command[]): Promise<void>;
}

class FulfillmentProcessManager {
  constructor(private readonly store: ProcessStore) {}

  async handle(event: FulfillmentEvent): Promise<void> {
    for (let attempt = 1; attempt <= 3; attempt++) {
      const current = await this.store.load(event.orderId);
      const decision = decide(current, event);
      if (!decision) return;
      const next = { ...decision.state, version: (current?.version ?? -1) + 1 };
      try {
        await this.store.saveAndQueue(next, current?.version, decision.commands);
        return;
      } catch (error) {
        if (!(error instanceof ConcurrencyError) || attempt === 3) throw error;
        // Another reply for the same order won the race; reload and decide again.
      }
    }
  }
}
```

测试规则根本不需要任何基础设施：

```typescript
const placed = decide(undefined, { type: "OrderPlaced", orderId: "o-1", amountCents: 12_500, skus: ["PUMP-7"] })!;
const reserved = decide(placed.state, { type: "StockReserved", orderId: "o-1" })!;
const declined = decide(reserved.state, { type: "PaymentDeclined", orderId: "o-1", reason: "insufficient funds" })!;
console.log(declined.state.status, declined.commands.map((c) => c.type));
// Canceled [ 'NotifyCustomer', 'ReleaseStock' ]
```

## 何时使用

- 一个业务流程跨越好几个服务，而下一步取决于之前步骤的结果。
- 步骤并行运行并且必须被汇合，或者流程必须等待计时器、截止期限或人工决策。
- 后面步骤中的失败需要对前面的步骤进行补偿，而你希望这些规则存在于一个地方。
- 你需要从单一的一条记录中回答“订单 4711 现在在哪里，为什么？”
- 流程比完成工作的服务变化得更频繁。

## 何时不使用

- 路线可以在开始时完全决定，并且是线性的。一个[路由单](../路由单/)更轻量，并且不需要中央状态。
- 流程只是一个简单的反应（一个订单被下达了，所以发送一封确认邮件）。通过事件进行的[编舞](../编舞/)就足够了，而一个协调者只会增加一跳。
- 所有的工作都发生在一个服务和一个数据库之中。一个本地事务或者一个进程内的[中介者模式](../中介者模式/)更简单。
- 你最终会把服务的业务逻辑搬进流程管理器之中。如果它开始自己计算价格，就把那部分逻辑推回到服务之中。
- 你的团队正打算构建它自己的持久化计时器、重试和版本管理机制。先考虑一个现有的工作流引擎。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 流程规则存在于一个可读的、可测试的地方 | 增加了一个必须是持久化的、高度可用的有状态组件 |
| 支持分支、并行步骤、汇合、超时和补偿 | 每一个步骤都要付出经过中枢的额外一跳的代价 |
| 服务保持专注，并且对流程不知情 | 存在长成一个吸收服务领域逻辑的上帝对象的风险 |
| 每一个实例的状态回答了“它在哪里，为什么？” | 需要关联、幂等性和并发控制 |
| 修改流程只需修改一个组件 | 长时间运行的实例让流程的修改变成了一个版本管理问题 |

核心矛盾在于可见性与耦合之间。把流程放在一个地方，会让它易于理解、监控和修改，这就是为什么业务关键的流程通常最终都会有一个协调者。同一个中央位置也会成为每一个步骤都依赖的东西，以及一个用来倾倒本属于服务的逻辑的方便之所。让流程管理器只关注排序和决策，把领域规则保留在服务之中，并从第一天起就让它的状态持久化。

## 实现要点

- **把它建模为一个状态机。** 显式的状态和转换让哪些消息在何时有效，以及如何处理那些无效的消息变得一目了然。
- **预料到重复和掉队者。** 消息传递通常是至少一次的。忽略那些不适用于当前状态的消息，而不是因它们而失败，并让命令成为幂等的，使重新发送是安全的（参见[幂等接收者](../幂等接收者/)）。
- **使用乐观并发控制。** 同一个实例的两条回复可能会同时到达。一次版本检查加上重试，就像上面那样，可以让状态保持一致。
- **原子地保存和发送。** 如果你保存了状态，然后在发送之前崩溃了，流程就会停滞；如果你发送了，然后保存失败了，你就会发送两次。一张发件箱表可以同时解决这两个问题。
- **为正在运行的流程标注版本。** 当你修改流程时，在旧规则下启动的实例可能还会运行好几天。在状态中携带一个流程版本，并保留旧的分支，直到那些实例排空。
- **把超时作为消息来保存。** 一条经过正常通道的定时消息可以在重启之后存活；一个内存中的计时器则不能。
- **对于复杂的流程偏爱使用一个引擎。** Temporal、AWS Step Functions、Camunda，以及 NServiceBus 和 MassTransit 中的 Saga 支持，给了你持久化的状态、计时器和重试。这个模式仍然指导着你如何设计运行在它们之上的东西。

## 已知应用

- NServiceBus 的 Saga：带有持久化状态、按消息属性进行关联以及超时请求的消息处理器。
- MassTransit 的状态机 Saga，它是从它的 Automatonymous 状态机库发展而来的。
- Temporal 及其前身 Cadence，其中一个工作流函数就是一个用普通代码编写的持久化流程管理器。
- AWS Step Functions 和 Azure Logic Apps，它们运行带有分支、并行状态、等待和重试的流程定义。
- 诸如 Camunda 之类的 BPMN 引擎，它们执行建模好的业务流程。

## 相关模式

- [路由单](../路由单/)：针对可以预先规划的路线的去中心化替代方案。
- [Saga 模式](../saga-模式/)：流程管理器常常实现的那个一致性模式，使用补偿动作。
- [编排](../编排/)：更广泛的架构风格；流程管理器是一个编排者的消息传递形式。
- [编舞](../编舞/)：没有中枢的替代方案，其中服务对彼此的事件做出反应。
- [关联标识符](../关联标识符/)：回复如何找到正确的流程实例。
- [聚合器](../聚合器/)：同样是有状态的和关联的，但只组合消息，而不是指挥一个流程。
- [中介者模式](../中介者模式/)：进程内的面向对象近亲，它协调协作者，而不需要它们相互引用。
- [消息存储](../消息存储/)：与流程管理器一起使用时很有用，可以审计一个实例收到的每一条消息。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。流程管理器的原始目录条目。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Process Manager”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/ProcessManager.html>
- Gregor Hohpe，“Starbucks Does Not Use Two-Phase Commit”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/ramblings/18_starbucks.html>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年。第 4 章讲述了基于编排的 Saga。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Saga”，microservices.io。<https://microservices.io/patterns/data/saga.html>
- Microsoft，“Saga distributed transactions pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Particular Software，“Sagas”，NServiceBus 文档。<https://docs.particular.net/nservicebus/sagas/>
- Temporal 文档，“Workflows”。<https://docs.temporal.io/workflows>
- Hector Garcia-Molina 和 Kenneth Salem，“Sagas”，载于 *Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data*，1987 年。<https://doi.org/10.1145/38713.38742>
