---
title: 合作关系
slug: 合作关系
category: domain-driven-design
kind: pattern
summary: 当两个团队的限界上下文一荣俱荣、一损俱损时，让它们作为合作伙伴共同规划、集成和发布，而不是由一方向另一方发号施令。
aliases: []
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - team-organization
related:
  - 共享内核
  - 客户-供应商
  - 上下文映射
  - 限界上下文
  - 各行其道
  - 持续集成
  - 康威定律
  - 功能开关
---
# 合作关系

## 概要

合作关系是两个团队之间的一种关系，它们的[限界上下文](../限界上下文/)如此紧密地相互依赖，以至于一方无法在另一方失败的情况下取得成功。两个团队不再由一个上游向一个下游规定条件，而是协调它们的规划，共同管理集成，并一起安排它们的发布。Evans 在 2015 年的 *Domain-Driven Design Reference* 中把它加入了上下文映射的词汇之中。

## 意图

通过建立共同的规划、一个共同拥有的集成以及协调一致的交付，让两个团队之间的一个相互依赖变得显式而可控，使任何一个团队的变更都不会破坏另一个团队，而两者都能达成它们共同的目标。

## 问题

一家外卖公司正在推出预约配送：客户今天下单，要求在明天晚上 7 点配送。订购团队拥有订单的生命周期和客户体验。调度团队拥有骑手分配和路线规划。两个团队都无法单独发布这个功能。订购需要调度接受一个未来的时间段并确认运力。调度需要订购发送带有配送时间窗口的预约订单，并在时间段开始之前处理取消。

起初，团队们把这当作任何一个上游-下游集成来对待。订购向调度请求一个 API；调度把它放进了下个季度的待办列表。订购针对一个猜测的接口进行构建。调度发布了一个不同的东西。每一个团队的迭代评审都显示一切正常，而端到端的流程却无法工作。市场推广的上线日期推迟了两次。两个团队互相指责，因为每一方都把另一方看作是依赖。

真正的问题是结构性的。这两个上下文在一个共同的结果上相互依赖。两者都不是上游。一种为单向依赖设计的关系无法管理它。

## 背景与制约因素

- **相互依赖。** 每一个团队都需要来自另一方的东西。任何一方都不能被视为一个固定的供应商。
- **共同的目标。** 业务成果（预约配送功能）只有在双方共同努力时才会存在。
- **各自的模型仍然很重要。** 订购和调度对一个“订单”有着合理地不同的模型；把它们合并为一个上下文会失去那种清晰性。
- **协调需要耗费时间。** 共同的规划、共享的仪式和同步的发布会拖慢每一个团队独立的流动。
- **信任和距离各不相同。** 当团队可以轻松地交谈并愿意合作时，合作关系是可行的。跨越组织、政治或地理上的距离时，它就会失败。
- **关系会变化。** 一个适合一次上线的合作关系，在功能稳定之后可能就不再需要了。

## 解决方案

当两个上下文中任何一个的失败都意味着共同的目标对两者来说都失败了时，就让拥有它们的团队成为合作伙伴。在实践中：

- **共同的规划。** 团队一起规划跨越它们边界的功能，并对齐它们的里程碑。
- **共同管理集成。** 上下文之间的接口属于两个团队。任何一方都可以提出修改；任何一方都不能单方面修改它。
- **共享的集成测试。** 一个执行端到端交互的测试套件在两个团队的流水线中运行，所以任何会破坏合作伙伴的变更都会在合并之前失败。
- **协调一致的发布。** 影响接口的变更一起发布，常常位于一个两个团队都可以控制的[功能开关](../功能开关/)之后。
- **直接的沟通。** 开发者彼此直接交谈，而不是通过一个工单队列。

参与者有：

- **两个限界上下文**，每一个都有它自己的模型和代码。
- **两个团队**，每一个拥有一个上下文，并有一个长期的合作约定。
- **集成契约**，被共同拥有并共同演进。
- **一个共同的测试套件和发布计划**，即让合作关系保持诚实的实际机制。

合作关系很容易与[上下文映射](../上下文映射/)上的两个邻居混淆。一个[共享内核](../共享内核/)意味着团队共享实际的代码或模式，即两者都使用的模型的一个子集。合作关系不共享任何模型；它共享的是责任和时间表。一个[客户-供应商](../客户-供应商/)关系是单向的：下游客户的需求塑造上游供应商的计划，但供应商并不依赖于客户。合作关系是双向的。

## 结构

```mermaid
flowchart LR
    subgraph Ordering["Ordering team / context"]
        OModel["Order, DeliveryWindow"]
    end
    subgraph Dispatch["Dispatch team / context"]
        DModel["Job, Slot, Courier"]
    end
    OModel -- "reserve slot, cancel" --> DModel
    DModel -- "slot confirmed, slot lost" --> OModel
    Contract[["Jointly owned contract<br/>+ shared integration tests<br/>+ release toggle"]]
    Ordering -.- Contract
    Dispatch -.- Contract
```

两个上下文都向对方发送并从对方接收，这正是让依赖成为相互依赖的原因。契约框不是一个共享的运行时组件。它代表的是一个约定：消息和 API 的定义、一个两条流水线都会运行的测试套件，以及一个团队一起拨动的发布开关。

## 示例

调度团队暴露了一个时间段预留 API，而订购团队消费它。反过来，调度团队依赖于订购的取消事件。有趣的部分不是 API，而是两个仓库都会运行的、被共同维护的集成测试，以及守护这个功能的发布开关。

```typescript
// Dispatch context: its own model of slots and capacity.
export interface SlotReservation {
  reservationId: string;
  orderRef: string;
  windowStart: Date;
  windowEnd: Date;
  status: "held" | "confirmed" | "released";
}

export class NoCapacityError extends Error {}

export class SlotService {
  private readonly reservations = new Map<string, SlotReservation>();
  constructor(private readonly capacityPerWindow: number) {}

  reserve(orderRef: string, windowStart: Date, windowEnd: Date): SlotReservation {
    const taken = [...this.reservations.values()].filter(
      (r) => r.status !== "released" && r.windowStart.getTime() === windowStart.getTime(),
    ).length;
    if (taken >= this.capacityPerWindow) throw new NoCapacityError(`No couriers free at ${windowStart.toISOString()}`);
    const reservation: SlotReservation = {
      reservationId: crypto.randomUUID(), orderRef, windowStart, windowEnd, status: "held",
    };
    this.reservations.set(reservation.reservationId, reservation);
    return reservation;
  }

  confirm(reservationId: string): void {
    this.mustFind(reservationId).status = "confirmed";
  }

  // Called when ordering publishes an OrderCanceled event: dispatch depends on ordering here.
  releaseForOrder(orderRef: string): void {
    for (const r of this.reservations.values()) if (r.orderRef === orderRef) r.status = "released";
  }

  private mustFind(id: string): SlotReservation {
    const r = this.reservations.get(id);
    if (!r) throw new Error(`Unknown reservation ${id}`);
    return r;
  }
}
```

```typescript
// Ordering context: its own model of scheduled orders.
export interface DispatchPort {
  reserve(orderRef: string, windowStart: Date, windowEnd: Date): { reservationId: string };
  confirm(reservationId: string): void;
  releaseForOrder(orderRef: string): void;
}

export interface Flags { isEnabled(flag: "scheduled-delivery"): boolean }

export type ScheduledOrder = {
  orderId: string;
  window: { start: Date; end: Date };
  reservationId: string;
  state: "placed" | "canceled";
};

export class SchedulingService {
  constructor(private readonly dispatch: DispatchPort, private readonly flags: Flags) {}

  place(orderId: string, start: Date): ScheduledOrder {
    if (!this.flags.isEnabled("scheduled-delivery")) throw new Error("Scheduled delivery is not available yet");
    const end = new Date(start.getTime() + 30 * 60_000);
    const { reservationId } = this.dispatch.reserve(orderId, start, end);
    this.dispatch.confirm(reservationId);
    return { orderId, window: { start, end }, reservationId, state: "placed" };
  }

  cancel(order: ScheduledOrder): ScheduledOrder {
    this.dispatch.releaseForOrder(order.orderId); // in production, an OrderCanceled event
    return { ...order, state: "canceled" };
  }
}
```

合作关系就存在于这个测试文件之中。它位于一个两个团队共同拥有的小仓库中（`@acme/dispatch` 和 `@acme/ordering` 包是两个团队的构建），而每一个团队的 CI 流水线都会针对它最新的构建运行它，所以任何一方的一个会破坏另一方的变更都会在合并之前失败。这个示例使用 Node.js 内置的测试运行器。

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { SlotService, NoCapacityError } from "@acme/dispatch";
import { SchedulingService, type Flags } from "@acme/ordering";

const enabled: Flags = { isEnabled: () => true };
const sevenPm = new Date("2026-12-12T19:00:00Z");

test("a canceled scheduled order frees its courier slot for another customer", () => {
  const dispatch = new SlotService(1);
  const ordering = new SchedulingService(dispatch, enabled);

  const first = ordering.place("ord-1", sevenPm);
  assert.throws(() => ordering.place("ord-2", sevenPm), NoCapacityError);

  ordering.cancel(first);
  const second = ordering.place("ord-2", sevenPm);
  assert.equal(second.state, "placed");
});

test("the feature stays off until both teams flip the shared toggle", () => {
  const ordering = new SchedulingService(new SlotService(5), { isEnabled: () => false });
  assert.throws(() => ordering.place("ord-3", sevenPm), /not available yet/);
});
```

两个团队都无法单独写出第一个测试。它编码了一个共同的结果，“当客户取消时，运力不会丢失”，而这只存在于两个上下文之间。当调度团队以后修改 `releaseForOrder`，要求提供一个原因代码时，这个测试会在他们的流水线中失败，而这个变更会进入共同的规划，而不是进入生产环境。

## 何时使用

- 两个上下文有着一种真正的相互依赖：每一方都需要另一方来交付一个共同的业务成果。
- 团队可以轻松地沟通，并有一种合作的工作文化，理想情况下位于同一个组织以及相近的时区之中。
- 一个重要的功能跨越了两个上下文，而两者都必须演进它们的模型来支持它。
- 任何一个团队都没有凌驾于另一个团队之上的自然权威，所以一种上游-下游关系会是人为的。
- 耦合是真实的，但模型足够不同，以至于合并上下文或者共享一个[共享内核](../共享内核/)都是错误的。

## 何时不使用

- 依赖是单向的。使用[客户-供应商](../客户-供应商/)，或者，如果上游不愿意合作，就使用[遵奉者](../遵奉者/)。
- 团队在组织、激励或地理上相距很远，所以共同的规划会很慢，并且令人沮丧。
- 集成的价值很小。[各行其道](../各行其道/)可能是更好的答案。
- 两个上下文纠缠得如此之深，以至于它们实际上就是一个模型。把它们合并为一个限界上下文和一个团队。
- 你有许多相互依赖的团队。许多团队之间的成对合作关系会产生一张让每个人都停滞不前的协调之网；重新思考边界，或者引入一个[开放主机服务](../开放主机服务/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 共同的成果得以交付，而不会有一个团队阻塞另一个团队 | 持续的协调开销：共同的规划、会议、同步的发布 |
| 集成问题通过共享的测试尽早浮现 | 每一个团队都失去了对其时间表的一部分自主权 |
| 每一个上下文都保留它自己的模型和代码 | 依赖于善意；如果信任被侵蚀或优先级出现分歧，它就会瓦解 |
| 清晰而显式地承认了相互依赖 | 往往会把团队绑定在一起超过必要的时间 |
| 鼓励开发者之间的直接沟通 | 无法扩展到许多团队 |

核心矛盾在于协作与自主性之间。一种合作关系用每一个团队独立的流动换取交付一个任何一方都无法单独构建的东西的能力。在一段共同探索的时期，这种交换是极好的；作为一种永久性的安排，它则是一笔糟糕的交易。Team Topologies 对它的“协作”交互模式提出了类似的观点：它对于创新很有力，但维持起来代价高昂。把一种合作关系视为有寿命的东西，并计划在共同的功能稳定下来之后转向一种更松散的关系。

## 实现要点

- **把合作关系写在上下文映射上**，注明两个团队的名字、共同的目标，以及一个预期的审查日期。
- **自动化共享的测试。** 在两条流水线中运行的共同的集成测试或契约测试，正是把良好的意图变成强制执行的东西。跨越两个代码库的[持续集成](../持续集成/)是这个模式在技术上的核心。
- **用开关协调发布。** 一个[功能开关](../功能开关/)让两个团队可以独立地部署，同时一起发布。
- **举行简短的共同规划会议。** 一个定期的跨团队规划时段通常就足够了；很少需要每天的联合站会。
- **让模型保持分离。** 抵制“为了节省时间”而共享领域类的诱惑。那会在没有任何人做出决定的情况下把合作关系变成一个共享内核。
- **注意[康威定律](../康威定律/)。** 如果两个团队一直都需要彼此，那么限界上下文的边界可能放错了地方。考虑一次重组，或者一次[逆康威策略](../逆康威策略/)，是否能够消除对合作关系的需要。
- **规划退出。** 当功能稳定下来时，降级为客户-供应商或者一个开放主机服务，使每一个团队重新获得它的独立性。

## 已知应用

- Evans 的 *Domain-Driven Design Reference*（2015 年）把合作关系列入了上下文映射模式之中，与他 2003 年那本书中的关系并列。
- Vlad Khononov 的 *Learning Domain-Driven Design* 把合作关系作为集成限界上下文的合作模式之一来介绍，与共享内核并列。
- DDD Crew 的上下文映射速查表把合作关系作为一种用于绘制上下文映射的团队关系类型收录其中。

## 相关模式

- [共享内核](../共享内核/)：另一种紧密合作的关系；团队共享的是模型本身的一部分，而不仅仅是责任和时间表。
- [客户-供应商](../客户-供应商/)：一种下游的需求塑造上游计划的单向依赖；常常是一种合作关系在一切稳定下来之后所变成的样子。
- [各行其道](../各行其道/)：相反的选择，没有集成，也没有协调。
- [上下文映射](../上下文映射/)：合作关系被记录和审查的地方。
- [限界上下文](../限界上下文/)：合作关系连接两个保持不同的上下文。
- [持续集成](../持续集成/)：让两边持续保持集成的实践。
- [功能开关](../功能开关/)：把部署与协调一致的发布解耦。
- [康威定律](../康威定律/)：解释了为什么持久的合作关系可能预示着边界放错了地方。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design Reference: Definitions and Pattern Summaries*，Domain Language，2015 年。<https://www.domainlanguage.com/ddd/reference/>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，第 14 章“Maintaining Model Integrity”。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 3 章“Context Maps”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov，*Learning Domain-Driven Design*，O'Reilly Media，2021 年，第 4 章“Integrating Bounded Contexts”。<https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Matthew Skelton 和 Manuel Pais，*Team Topologies: Organizing Business and Technology Teams for Fast Flow*，IT Revolution，2019 年。<https://teamtopologies.com/book>
- DDD Crew，“Context Mapping”参考资料和速查表。<https://github.com/ddd-crew/context-mapping>
- Martin Fowler，“Continuous Integration”，martinfowler.com。<https://martinfowler.com/articles/continuousIntegration.html>
- Wikipedia，“Conway's law”。<https://en.wikipedia.org/wiki/Conway%27s_law>
