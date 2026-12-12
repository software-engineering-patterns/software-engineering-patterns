---
title: 有限状态机
slug: 有限状态机
category: object-oriented-design
kind: pattern
summary: 把一个组件的生命周期建模为一组固定的具名状态，以及它们之间由事件驱动的显式转换，使每一种允许的变化都被声明，而其他的变化都被拒绝。
aliases:
  - FSM
  - 状态机
  - 有限自动机
  - State machine
  - Finite automaton
tags:
  - state
  - behavioral
  - modeling
  - workflow
related:
  - 状态模式
  - 类型状态
  - 让非法状态无法表示
  - 归约器
  - saga-模式
  - 流程管理器
  - 事件溯源
  - 代数数据类型
---
# 有限状态机

## 概要

[有限状态机](https://en.wikipedia.org/wiki/Finite-state_machine)（FSM）描述的是这样一种东西：它总是恰好处于有限数量的状态中的某一个，并且只会在响应事件时、沿着你预先列出的转换在状态之间移动。作为一种设计模式，它用一个显式的模型取代了零散的布尔标志和临时性的状态检查：状态、事件、允许的转换、转换上的任何守卫条件，以及每次转换所触发的副作用。任何不在模型中的东西，都是一个你可以检测、记录和测试的错误。

## 别名

FSM、状态机（state machine）、有限自动机（finite automaton）。带有嵌套状态、并行区域和历史的扩展形式是状态图（statechart），它由 David Harel 在 1987 年提出，并被 UML（统一建模语言）采纳为 [UML 状态机](https://en.wikipedia.org/wiki/UML_state_machine)。

## 意图

让一个组件的合法生命周期变得显式且可强制执行：为每一个状态命名，为每一个事件命名，精确地定义哪个事件把哪个状态带到哪个下一状态，并拒绝其他的一切。

## 问题

一个订单服务起初只有一个 `status` 字符串和几个布尔值。两年之后，它长出了 `isPaid`、`isShipped`、`isCanceled`、`refundIssued`、`trackingNumber` 和 `packedAt`。每个接口检查的都是不同的组合：

```typescript
if (order.isPaid && !order.isCanceled && !order.isShipped) { /* allow cancel with refund */ }
if (order.status === "packed" || (order.isPaid && order.packedAt)) { /* allow ship */ }
```

六个布尔值就有 64 种组合，而数据库中包含好几种本应不可能出现的组合：既已取消又已发货的订单、对从未付款的订单进行的退款、一个已取消订单上的物流单号。一个迟到的仓库 webhook 让一个顾客在一分钟前取消的订单被发了货。支付 webhook 的一次重试把一个已退款的订单再次标记为已付款。不读五个文件，就没有人能回答一个简单的问题：“一个已打包的订单接下来可能发生什么？”

真正的生命周期很小，而且业务方对它非常了解：已下单、已付款、已打包、已发货、已送达，再加上作为终点的已取消和已退款。代码只是从来没有把它写在一个地方。

## 背景与制约因素

- **领域有一个生命周期。** 订单、付款、工单、文档、设备和连接，都会经历一些可以辨认的阶段。
- **事件来自许多来源。** 用户操作、webhook、定时器和重试，可能会迟到、重复到达或者乱序到达。
- **有些组合是非法的。** 模型应当让它们成为不可能，而不仅仅是不被鼓励。
- **行为取决于当前所处的阶段。** “取消”在一个状态下意味着释放库存，在另一个状态下意味着退款并释放库存，而在第三个状态下则被禁止。
- **业务方希望看到规则。** 一张产品负责人可以评审的图很有价值，而图与代码之间的偏离代价高昂。
- **过度的形式化会造成伤害。** 一个两种状态的开关不需要一个框架，而一个带有数百个转换的庞大扁平状态机会变得难以阅读。

## 解决方案

显式地为生命周期建模：

1. **状态**：一个封闭的名称集合，每个状态带有只在该状态下有效的数据（物流单号只有在发货之后才存在）。
2. **事件**：一个封闭的输入集合，每个事件带有它的负载。
3. **转换函数**：给定当前状态和一个事件，返回下一个状态，或者拒绝这个事件。可选地，**守卫条件**会根据数据决定一次转换是否被允许（只有在送达后 30 天内才能退款）。
4. **效果**：伴随一次转换的动作，例如发送一封电子邮件或释放库存。附加在转换上的效果构成一台 [Mealy 机](https://en.wikipedia.org/wiki/Mealy_machine)；附加在进入某个状态时的效果构成一台 [Moore 机](https://en.wikipedia.org/wiki/Moore_machine)。在实践中两者都可以。
5. **终止状态**：没有任何出向转换的状态。

让转换函数保持纯粹：它只做决定，不做事情。把效果作为数据返回，并让外层去执行它们。这让状态机测试起来轻而易举，并让重放事件变得安全。

参与者包括：

- **状态类型（State type）**：封闭的状态集合及其数据。
- **事件类型（Event type）**：封闭的输入集合。
- **转换函数（Transition function）**（或转换表）：规则，集中在一个地方。
- **运行器（Runner）**：加载当前状态，应用一个事件，持久化结果，并执行返回的效果。

这与[状态模式](../状态模式/)有什么关系？状态模式是实现 FSM 的一种面向对象方式：每个状态一个类，行为委托给当前的状态对象。本页讨论的是模型本身，它可以用状态类、转换表、一个 `switch` 或者一个库来实现。在 TypeScript 中，一个可辨识联合加上一个纯粹的转换函数，通常是最清晰的选择。

## 结构

```mermaid
stateDiagram-v2
    [*] --> placed
    placed --> paid : PAYMENT_CAPTURED
    placed --> canceled : CANCEL
    paid --> packed : PACKED
    paid --> canceled : CANCEL / refund
    packed --> shipped : SHIPPED
    packed --> canceled : CANCEL / refund
    shipped --> delivered : DELIVERED
    delivered --> refunded : REFUND [within 30 days]
    canceled --> [*]
    refunded --> [*]
```

每个箭头都是一次转换，标注着它的事件，在相关的地方，方括号中是守卫条件，斜杠之后是效果。从 `shipped` 到 `canceled` 没有箭头，所以发货之后迟到的取消请求在结构上就被拒绝了，而不是依靠一个可能被遗忘的 `if`。`canceled` 和 `refunded` 是终止状态。

## 示例

状态和事件都是可辨识联合，所以每个状态只携带在它之中有效的数据：

```typescript
interface OrderBase { orderId: string; amountCents: number }

type OrderState =
  | (OrderBase & { status: "placed" })
  | (OrderBase & { status: "paid"; paymentId: string })
  | (OrderBase & { status: "packed"; paymentId: string; parcelId: string })
  | (OrderBase & { status: "shipped"; paymentId: string; parcelId: string; trackingNumber: string })
  | (OrderBase & { status: "delivered"; paymentId: string; deliveredAt: string })
  | (OrderBase & { status: "canceled"; reason: string })
  | (OrderBase & { status: "refunded"; refundReason: string });

type OrderEvent =
  | { type: "PAYMENT_CAPTURED"; paymentId: string }
  | { type: "PACKED"; parcelId: string }
  | { type: "SHIPPED"; trackingNumber: string }
  | { type: "DELIVERED"; at: string }
  | { type: "CANCEL"; reason: string }
  | { type: "REFUND"; requestedAt: string; reason: string };

type Effect =
  | { kind: "email"; template: "order-confirmed" | "order-shipped" | "order-canceled" }
  | { kind: "releaseInventory" }
  | { kind: "refundPayment"; paymentId: string; amountCents: number };

class InvalidTransition extends Error {
  constructor(readonly from: OrderState["status"], readonly event: OrderEvent["type"], detail = "") {
    super(`cannot apply ${event} in state ${from}${detail ? `: ${detail}` : ""}`);
  }
}
```

转换函数是纯粹的，并持有每一条规则。末尾的 `never` 检查会在有人增加了一个状态却忘了处理它时，让编译器报错：

```typescript
const REFUND_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

interface Step { next: OrderState; effects: Effect[] }

function transition(state: OrderState, event: OrderEvent): Step {
  const base: OrderBase = { orderId: state.orderId, amountCents: state.amountCents };
  const refund = (paymentId: string): Effect => ({ kind: "refundPayment", paymentId, amountCents: state.amountCents });

  switch (state.status) {
    case "placed":
      if (event.type === "PAYMENT_CAPTURED")
        return { next: { ...base, status: "paid", paymentId: event.paymentId }, effects: [{ kind: "email", template: "order-confirmed" }] };
      if (event.type === "CANCEL")
        return { next: { ...base, status: "canceled", reason: event.reason }, effects: [{ kind: "releaseInventory" }] };
      break;

    case "paid":
    case "packed":
      if (event.type === "PACKED" && state.status === "paid")
        return { next: { ...state, status: "packed", parcelId: event.parcelId }, effects: [] };
      if (event.type === "SHIPPED" && state.status === "packed")
        return { next: { ...state, status: "shipped", trackingNumber: event.trackingNumber }, effects: [{ kind: "email", template: "order-shipped" }] };
      if (event.type === "CANCEL")
        return {
          next: { ...base, status: "canceled", reason: event.reason },
          effects: [refund(state.paymentId), { kind: "releaseInventory" }, { kind: "email", template: "order-canceled" }],
        };
      break;

    case "shipped":
      if (event.type === "DELIVERED")
        return { next: { ...base, status: "delivered", paymentId: state.paymentId, deliveredAt: event.at }, effects: [] };
      break;

    case "delivered":
      if (event.type === "REFUND") {
        const age = Date.parse(event.requestedAt) - Date.parse(state.deliveredAt);
        if (age > REFUND_WINDOW_MS) throw new InvalidTransition(state.status, event.type, "refund window closed");
        return { next: { ...base, status: "refunded", refundReason: event.reason }, effects: [refund(state.paymentId)] };
      }
      break;

    case "canceled":
    case "refunded":
      break; // final states accept nothing

    default: {
      const unreachable: never = state;
      throw new Error(`unknown state ${JSON.stringify(unreachable)}`);
    }
  }
  throw new InvalidTransition(state.status, event.type);
}
```

运行器是命令式的外壳。它先加载，再决定，然后保存，最后行动：

```typescript
interface OrderRepository {
  load(orderId: string): Promise<{ state: OrderState; version: number }>;
  save(state: OrderState, expectedVersion: number): Promise<void>; // rejects on version conflict
}
interface EffectRunner { run(orderId: string, effect: Effect): Promise<void> }

async function handle(orderId: string, event: OrderEvent, repo: OrderRepository, effects: EffectRunner) {
  const { state, version } = await repo.load(orderId);
  try {
    const { next, effects: toRun } = transition(state, event);
    await repo.save(next, version);
    for (const effect of toRun) await effects.run(orderId, effect);
    return next.status;
  } catch (err) {
    if (err instanceof InvalidTransition) {
      console.warn(err.message); // e.g. a late warehouse webhook after cancellation
      return state.status;
    }
    throw err;
  }
}
```

因为 `transition` 是纯粹的，所以重放一段事件历史就是一次折叠，测试也不需要任何模拟对象：

```typescript
const history: OrderEvent[] = [
  { type: "PAYMENT_CAPTURED", paymentId: "pay_71" },
  { type: "PACKED", parcelId: "pcl_19" },
  { type: "SHIPPED", trackingNumber: "1Z999AA10123456784" },
  { type: "DELIVERED", at: "2026-11-20T15:04:00Z" },
];
const initial: OrderState = { orderId: "ord_8812", amountCents: 12_900, status: "placed" };
const current = history.reduce<OrderState>((s, e) => transition(s, e).next, initial);
console.log(current.status); // "delivered"

transition(current, { type: "REFUND", requestedAt: "2026-12-11T09:00:00Z", reason: "damaged" }); // allowed: 21 days
// transition(current, { type: "CANCEL", reason: "changed mind" }) throws InvalidTransition
```

## 何时使用

- 一个实体有一个可以辨认的生命周期：订单、付款、订阅、客服工单、审阅中的文档、设备、作业、网络连接。
- 事件可能迟到、重复或乱序到达，而你必须拒绝那些已经不再适用的事件。
- 你在不断积累布尔标志，而它们的组合中包含不可能出现的组合。
- 同样的“我们处于哪个状态”的检查，在接口、处理器和 UI 组件中反复出现。
- 带有模式的 UI 流程：向导、结账步骤、媒体播放器、带有加载、错误和重试的表单提交。
- 解析器、词法分析器和协议处理器，在那里形式化的模型是天然的契合。
- 业务方需要一张可评审的规则图，而你希望代码成为这张图的事实来源。

## 何时不使用

- 只有两个状态和一个转换。一个布尔值或一个可空字段更清晰。
- 行为确实是自由形式的，例如一个字段可以按任意顺序编辑、没有阶段之分的文档。
- 状态机需要数百个扁平的状态，才能表达各个相互独立的关注点的组合。使用带有并行区域的状态图，或者把它拆分成几台更小的状态机。
- 流程跨越多个服务，并且需要在失败时进行补偿。如果你愿意，可以在每个服务内部把它建模为一个 FSM，但要用[Saga 模式](../saga-模式/)或[流程管理器](../流程管理器/)在服务之间进行协调。
- 你只需要在编译时防止一个短命对象被误用（打开，然后写入，然后关闭）。[类型状态](../类型状态/)能在代码运行之前就捕获这类错误。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 所有合法的转换都集中在一个地方；其他一切都被拒绝 | 需要前期的建模投入；团队必须就状态和事件达成一致 |
| 不可能的组合变得无法表示 | 当关注点增多时，扁平的状态机会急剧膨胀 |
| 纯粹的转换函数测试和重放起来轻而易举 | 修改模型时，需要为处于被移除状态的实体进行数据迁移 |
| 图可以从代码生成，或者与代码进行核对 | 效果和持久化仍然需要单独地、小心地处理 |
| 迟到和重复的事件得到了有意识的处理 | 对于简单的开关来说大材小用；框架还会增加学习成本 |

核心矛盾在于显式性与灵活性之间。FSM 会对你没有预料到的一切说不，这对于付款和订单来说正是你想要的，而在一个探索性的功能中则会让人感到束手束脚。依赖于这个生命周期的金钱、安全或外部集成越多，显式的模型就越能收回它的成本。

## 实现要点

- **让转换保持纯粹，让效果保持分离。** 把效果作为数据返回。在持久化新状态之后再执行它们，或者通过一个[事务发件箱](../事务发件箱/)来执行，可以避免为一次从未被保存的转换发送电子邮件。
- **持久化状态，而不是布尔值。** 存储一个 `status` 列加上特定于状态的字段，并增加一个数据库检查约束，使其他代码无法写入无效的状态。
- **使用乐观并发控制。** 同一个实体的两个事件可能会竞争；保存时的一次版本检查，会让失败的一方基于新的状态进行重试。
- **决定如何对待被拒绝的事件。** 迟到的 webhook 是正常现象。记录并确认它们，而不是大声地失败，但要对那些表明存在缺陷的拒绝发出警报。
- **表驱动的变体。** 对于大型的状态机，一张 `Record<Status, Partial<Record<EventType, Handler>>>` 表更易于浏览，并且可以用来生成图。XState 等库增加了状态图的特性（嵌套、并行状态、延迟转换）以及可视化。
- **事件溯源天然契合。** 如果你存储事件，当前状态就是转换函数在这些事件上的折叠；参见[事件溯源](../事件溯源/)。
- **测试。** 测试每一个转换、每一个守卫条件的边界，以及一部分非法的组合。基于属性的测试可以生成随机的事件序列，并断言不变式在每一个可达状态中都成立。

## 已知应用

- TCP 的连接生命周期在 RFC 9293 中被规定为一台状态机（LISTEN、SYN-SENT、ESTABLISHED 等等）。
- 正则表达式引擎以及 lex 和 flex 等词法分析器生成器，把模式编译为有限自动机。
- AWS Step Functions 用 Amazon States Language 把工作流程定义为状态机。
- XState 为 JavaScript 和 TypeScript 应用实现了状态图，它的设计借鉴了 W3C 的 SCXML（状态图 XML）规范。
- 游戏 AI 通常使用状态机来实现角色行为，正如 Robert Nystrom 在 *Game Programming Patterns* 中所描述的那样。

## 相关模式

- [状态模式](../状态模式/)：FSM 的一种面向对象实现，每个状态一个类；FSM 是模型，状态模式是编写它的一种方式。
- [类型状态](../类型状态/)：把状态机编码进类型系统，使非法的调用无法通过编译。
- [让非法状态无法表示](../让非法状态无法表示/)：为每个状态赋予它自己的数据形态，其背后的原则。
- [归约器](../归约器/)：一个纯粹的 `(state, event) => state` 函数；FSM 的转换函数就是一个带有封闭状态集合的归约器。
- [Saga 模式](../saga-模式/)和[流程管理器](../流程管理器/)：协调长时间运行的、跨服务的工作流程，常常被实现为持久化的状态机。
- [事件溯源](../事件溯源/)：存储事件，并通过转换函数重放它们来重建状态。
- [代数数据类型](../代数数据类型/)：这里用来为状态和事件建模的可辨识联合。

## 参考文献与延伸阅读

- David Harel，“Statecharts: A Visual Formalism for Complex Systems”，*Science of Computer Programming*，8(3)，1987 年。<https://doi.org/10.1016/0167-6423(87)90035-9>
- John E. Hopcroft、Rajeev Motwani 和 Jeffrey D. Ullman，*Introduction to Automata Theory, Languages, and Computation*，第 3 版，Addison-Wesley，2006 年。
- Miro Samek，*Practical UML Statecharts in C/C++: Event-Driven Programming for Embedded Systems*，第 2 版，Newnes，2008 年。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。状态模式。
- Robert Nystrom，*Game Programming Patterns*，Genever Benning，2014 年。“State”一章。<https://gameprogrammingpatterns.com/state.html>
- W3C，“State Chart XML (SCXML): State Machine Notation for Control Abstraction”，W3C 推荐标准，2015 年。<https://www.w3.org/TR/scxml/>
- Stately，XState 文档。<https://stately.ai/docs>
- Wikipedia，“Finite-state machine”。<https://en.wikipedia.org/wiki/Finite-state_machine>
