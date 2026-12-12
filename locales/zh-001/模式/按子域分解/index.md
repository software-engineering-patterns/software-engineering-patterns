---
title: 按子域分解
slug: 按子域分解
category: microservices
kind: pattern
summary: 围绕通过领域驱动设计找到的子域和限界上下文划定服务边界，使每一个服务拥有一个一致的领域模型。
aliases:
  - 限界上下文分解
  - DDD 分解
  - Bounded-Context Decomposition
  - DDD Decomposition
tags:
  - microservices
  - decomposition
  - domain-driven-design
  - architecture
related:
  - 限界上下文
  - 按业务能力分解
  - 核心域
  - 上下文映射
  - 通用语言
  - 防腐层
  - 每服务一个数据库
  - 每团队一个服务
---
# 按子域分解

## 概要

按子域分解把[领域驱动设计](https://en.wikipedia.org/wiki/Domain-driven_design)（DDD）应用于服务边界。你把业务领域拆分为子域，把每一个子域归类为核心、支撑或通用，用它自己的[限界上下文](../限界上下文/)对每一个子域进行建模，并把每一个限界上下文实现为一个服务。边界遵循的是一个领域模型及其语言保持一致的地方，所以每一个服务都有一个连贯的模型，而不是一个与所有人共享的折中方案。

## 别名

限界上下文分解（bounded-context decomposition）、DDD 分解（DDD decomposition）。

## 意图

在领域模型自然分离的地方找到服务边界，使每一个服务拥有一个带有一种[通用语言](../通用语言/)的模型，并把设计精力投入到业务真正参与竞争的地方。

## 问题

一家外卖公司在它的单体中有一个 `Order` 类。面向客户的代码把它用于购物篮、价格和促销。厨房把它用于备餐单和计时。骑手调度代码把它用于取餐和送达地点。财务把它用于佣金和税费。这个类有 70 个字段，其中一半是可空的，因为它们只在一个阶段才有意义，还有一个有着 23 个值的状态枚举，没有任何一个人能解释清楚。

当团队尝试按业务能力把它拆分为微服务时，得到的是一个“订单管理”服务，又回到了起点：一个服务持有一个单一的、负担过重的模型，四组人出于四种不同的原因修改它。“订单”这个词不是问题所在。问题在于，厨房、骑手和会计用它来指代不同的东西，而强迫一个模型去服务所有人，会把每一次变更都与其他每一次变更耦合在一起。

你需要一种方法，在含义发生变化的地方找到边界，并且需要一种方法来决定这些领域中哪些值得你最好的人才和最精心的设计。

## 背景与制约因素

- **每种含义一个模型。** 一个试图服务于所有用途的模型会变得模糊而脆弱。当分离的模型有着分离的拥有者时，它们的漂移会更少。
- **语言追随着边界。** 当同一个词对不同的群体意味着不同的东西时，那里通常就是一条边界。
- **有限的设计能力。** 你无法精心地为所有东西建模。精力应当投入到业务形成差异化的地方。
- **服务的自主性。** 服务应当独立地变更、部署和存储数据。
- **协作的开销。** 每一条边界都会增加转换、集成和最终一致性。
- **学习需要时间。** 对领域的理解会随着构建而改善，所以最初的边界很少是完美的。

## 解决方案

先分析问题空间，再设计解决方案空间。

在**问题空间**中，把领域划分为子域：有着它们自己的目的和专业知识的业务领域。DDD 对它们进行分类：

- **核心子域**：业务参与竞争并形成差异化的地方。对于这家外卖公司来说，调度优化（把骑手与订单进行匹配）是核心。用你最强的团队在内部构建它；参见[核心域](../核心域/)。
- **支撑子域**：必要的、特定于业务的，但不是一个差异化因素，例如餐厅入驻。简单地构建它。
- **通用子域**：每一个企业都有的、已经被解决的问题，例如支付、身份或电子邮件。购买或采用一个现有的产品。

在**解决方案空间**中，用一个限界上下文对每一个子域进行建模：一条显式的边界，在其内部一个模型和一种语言被一致地应用。把每一个限界上下文实现为一个服务，按照[每服务一个数据库](../每服务一个数据库/)拥有它自己的数据存储。在上下文进行协作的地方，在一个[上下文映射](../上下文映射/)中显式地描述这种关系：谁是上游，谁去遵从，以及在哪里由一个[防腐层](../防腐层/)进行转换。

参与者有：

- **子域**：问题空间的一部分，被归类为核心、支撑或通用。
- **限界上下文**：一个模型在解决方案空间中的边界；理想情况下每个子域一个。
- **服务**：实现一个限界上下文的可部署单元。一个大的上下文可以被拆分为几个服务，但一个服务不应当跨越多个上下文。
- **上下文映射**：上下文之间被记录下来的关系和转换。
- **领域专家**：他们的语言定义了每一个上下文的模型的人。

与[按业务能力分解](../按业务能力分解/)的区别在于起点。能力分解从一张关于组织做什么的业务架构地图开始。子域分解从模型和语言开始，并从业务在哪里参与竞争这个问题开始。在实践中，边界常常是重合的；在它们不同的地方，子域的视角通常会暴露出一个被能力名称所隐藏的模型。

## 结构

```mermaid
flowchart LR
    subgraph Core
        D[Dispatch context: Delivery, Courier]
    end
    subgraph Supporting
        K[Kitchen context: Ticket, PrepTime]
        O[Ordering context: Basket, Order]
    end
    subgraph Generic
        P[Payments context: wraps external provider]
    end
    O -- OrderPlaced event --> K
    O -- OrderPlaced event --> D
    K -- TicketReady event --> D
    O -- via anti-corruption layer --> P
```

每一个方框都是一个被实现为一个服务的限界上下文，按子域类型分组。订购上下文发布 `OrderPlaced`；厨房和调度各自把它转换为它们自己的模型（一张备餐单、一次配送）。支付是通用的，由一个外部提供商支持，而订购上下文通过一个防腐层访问它，使提供商的模型不会向内泄漏。

## 示例

单一的 `Order` 类变成了三个服务中的三个模型。每一个上下文只保留它所需要的东西，并把共享的事件转换为它自己的语言。

```typescript
// Published language: the event contract shared between contexts.
export interface OrderPlaced {
  type: "OrderPlaced";
  orderId: string;
  restaurantId: string;
  items: { menuItemId: string; name: string; quantity: number }[];
  deliveryAddress: { lat: number; lng: number; line1: string };
  placedAt: string; // ISO 8601
}

// Kitchen context: an order is a ticket to prepare.
namespace Kitchen {
  export type TicketState = "accepted" | "preparing" | "ready";

  export class Ticket {
    private state: TicketState = "accepted";
    constructor(
      readonly ticketId: string,
      readonly restaurantId: string,
      readonly lines: readonly { name: string; quantity: number }[],
      readonly readyBy: Date,
    ) {}

    startPreparing(): void {
      if (this.state !== "accepted") throw new Error(`cannot start a ${this.state} ticket`);
      this.state = "preparing";
    }
    markReady(): void {
      if (this.state !== "preparing") throw new Error("ticket is not being prepared");
      this.state = "ready";
    }
  }

  export function onOrderPlaced(event: OrderPlaced, prepMinutes: number): Ticket {
    const readyBy = new Date(Date.parse(event.placedAt) + prepMinutes * 60_000);
    return new Ticket(
      `ticket-${event.orderId}`,
      event.restaurantId,
      event.items.map(({ name, quantity }) => ({ name, quantity })),
      readyBy,
    );
  }
}

// Dispatch context (core): an order is a delivery to assign to a courier.
namespace Dispatch {
  export interface Location { lat: number; lng: number }
  export interface Courier { courierId: string; location: Location; available: boolean }

  export class Delivery {
    courierId?: string;
    constructor(
      readonly deliveryId: string,
      readonly pickup: Location,
      readonly dropOff: Location,
    ) {}

    assign(candidates: readonly Courier[]): Courier {
      const best = candidates
        .filter((c) => c.available)
        .sort((a, b) => distanceKm(a.location, this.pickup) - distanceKm(b.location, this.pickup))[0];
      if (!best) throw new Error(`no courier available for ${this.deliveryId}`);
      this.courierId = best.courierId;
      return best;
    }
  }

  export function onOrderPlaced(event: OrderPlaced, restaurantLocation: Location): Delivery {
    const { lat, lng } = event.deliveryAddress;
    return new Delivery(`delivery-${event.orderId}`, restaurantLocation, { lat, lng });
  }

  function distanceKm(a: Location, b: Location): number {
    const rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad;
    const dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
  }
}

// Usage: each service subscribes to the same event and builds its own model.
const event: OrderPlaced = {
  type: "OrderPlaced",
  orderId: "o-1042",
  restaurantId: "r-17",
  items: [{ menuItemId: "m-3", name: "Pad Thai", quantity: 2 }],
  deliveryAddress: { lat: 52.3702, lng: 4.8952, line1: "Damrak 1" },
  placedAt: new Date().toISOString(),
};

const ticket = Kitchen.onOrderPlaced(event, 15);
ticket.startPreparing();

const delivery = Dispatch.onOrderPlaced(event, { lat: 52.3676, lng: 4.9041 });
delivery.assign([
  { courierId: "c-1", location: { lat: 52.36, lng: 4.9 }, available: true },
  { courierId: "c-2", location: { lat: 52.39, lng: 4.88 }, available: true },
]);
```

在真实的代码中，每一个命名空间都是一个单独的服务，有着它自己的仓库和数据库；命名空间只是让示例保持在一个代码清单中。厨房永远看不到坐标，而调度员永远看不到菜单项。每一个模型强制执行它自己的规则（一张备餐单不能在备餐开始之前被标记为已就绪），而唯一的耦合是已发布的 `OrderPlaced` 契约。注意精巧之处存在于哪里：调度，即核心子域，是你会投资于真正的路径规划和优化的地方，而厨房模型则被刻意地保持简单。

## 何时使用

- 领域是复杂的，而同样的术语对不同的专家群体意味着不同的东西。
- 你能够接触到领域专家，并且负担得起协作建模，例如事件风暴研讨会。
- 你需要决定在哪里投入工程精力，而核心、支撑和通用的分类给出了一个清晰的答案。
- 一次基于能力的拆分产生了一个模型仍然负担过重的服务。
- 你已经在服务内部使用了 DDD 战术模式（[聚合](../聚合/)、[领域事件](../领域事件/)），并且希望边界与之相匹配。

## 何时不使用

- 领域是行为很少的简单 CRUD（创建、读取、更新、删除）。子域分析会增加形式，而揭示不了多少东西。
- 没有任何拥有真正领域知识的人可以参与。仅由工程师猜测出来的限界上下文往往会映射数据库模式。
- 一份可信的业务能力地图已经存在，而领域模型是简单直接的。[按业务能力分解](../按业务能力分解/)能让你更快地到达那里。
- 产品还处于早期，而领域还没有被很好地理解。从一个[模块化单体](../模块化单体/)中的模块开始，在那里移动一条边界是一次重构，而不是一次迁移。
- 你很想让每一个[聚合](../聚合/)都成为一个服务。聚合是一个上下文之内的一致性边界，太小了，无法单独成为服务（参见[纳米服务](../纳米服务/)）。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一个服务都有一个连贯的模型和语言 | 需要许多团队所缺乏的领域专业知识和建模技能 |
| 边界落在含义发生变化的地方，这最大限度地减少了跨服务的变更 | 模型之间的转换增加了代码、事件和最终一致性 |
| 核心、支撑和通用的分类集中了精力以及自建还是购买的决策 | 早期的边界常常是错误的，而一旦数据被拆分，移动它们的代价就很高 |
| 上下文映射让集成关系变得显式 | DDD 词汇可能会变成一种行话，把它本应包括进来的业务人员排除在外 |
| 与事件驱动的集成以及 DDD 战术模式配合良好 | 过于热情的团队会产生太多微小的上下文 |

核心矛盾在于模型的纯粹性与集成成本之间。每一个新的限界上下文都给了你一个更干净的模型，以及一个需要维护的新的转换。在语言和规则真正出现分歧的地方进行拆分，并接受数据（一个订单 ID、一个地址）在上下文之间的一些重复，作为独立性的代价。当两个上下文一对一地转换每一个字段并且步调一致地变化时，它们很可能是同一个上下文。

## 实现要点

- **倾听语言。** 举办事件风暴或类似的研讨会，并记下专家在哪里以不同的方式使用同一个词，或者用不同的词指代同一个东西。那些就是候选的边界。
- **在拆分之前先绘制映射。** 在设计目标之前，先绘制当前系统的[上下文映射](../上下文映射/)，包括单体中隐含的上下文。
- **共享标识符，而不是模型。** 上下文通过 ID 引用彼此的实体，并且只复制它们所需要的属性。
- **使用已发布的契约。** 把集成事件和 API 定义为一种已发布的语言，进行版本化并进行消费者测试（参见[消费者驱动契约](../消费者驱动契约/)）。
- **购买通用子域。** 支付、身份和通知很少值得自己构建。把产品包装在一个[防腐层](../防腐层/)后面。
- **让核心保持很小，并配备充足的人员。** 把最有经验的工程师分配给核心子域，并抵制把通用的关注点移入其中。
- **重新审视边界。** 随着领域的演进，上下文可能会合并或拆分。为此做好规划，而不是把第一张映射当作永久的。

## 已知应用

- Chris Richardson 在 *Microservices Patterns* 中的 FTGO 示例识别出了诸如接单、厨房管理、配送和会计之类的子域，并把它们映射到服务上。
- Microsoft 的 Azure 架构中心关于设计微服务的指南，详细讲解了对一个无人机配送应用程序的领域分析，从子域到限界上下文再到服务。
- Vaughn Vernon 的 *Implementing Domain-Driven Design* 在一个多上下文的示例应用程序上完整地演练了子域和上下文映射。

## 相关模式

- [限界上下文](../限界上下文/)：这个模式把它转变为服务的 DDD 构建块。
- [按业务能力分解](../按业务能力分解/)：基于一张能力地图的兄弟策略；常常首先被使用，然后再用子域分析进行细化。
- [核心域](../核心域/)：决定在哪里进行投资的子域分类。
- [上下文映射](../上下文映射/)：记录了由此产生的服务之间是如何关联的。
- [通用语言](../通用语言/)：其边界揭示了上下文的共享语言。
- [防腐层](../防腐层/)：保护一个上下文的模型免受上游或外部模型的影响。
- [每服务一个数据库](../每服务一个数据库/)：把每一个上下文的模型保存在它自己的存储中。
- [每团队一个服务](../每团队一个服务/)：给每一个上下文一个单一的拥有者团队。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。
- Eric Evans，*Domain-Driven Design Reference*，Domain Language，2015 年。<https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年。
- Vlad Khononov，*Learning Domain-Driven Design*，O'Reilly，2021 年。
- Chris Richardson，*Microservices Patterns*，Manning，2018 年，第 2 章“Decomposition strategies”。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Decompose by subdomain”，microservices.io。<https://microservices.io/patterns/decomposition/decompose-by-subdomain.html>
- Martin Fowler，“BoundedContext”，martinfowler.com，2014 年。<https://martinfowler.com/bliki/BoundedContext.html>
- Microsoft，“Using domain analysis to model microservices”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Microsoft，“Identify domain-model boundaries for each microservice”，.NET Microservices: Architecture for Containerized .NET Applications。<https://learn.microsoft.com/en-us/dotnet/architecture/microservices/architect-microservice-container-applications/identify-microservice-domain-model-boundaries>
- Wikipedia，“Domain-driven design”。<https://en.wikipedia.org/wiki/Domain-driven_design>
