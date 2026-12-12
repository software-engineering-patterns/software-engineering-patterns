---
title: 模块化单体
slug: 模块化单体
category: architecture
kind: pattern
summary: 把应用程序作为一个单元来部署，但在内部把它划分为边界分明的模块，每一个模块都拥有自己的数据，并且只通过显式的公开接口进行交谈。
aliases:
  - 模块化单体架构
  - Modulith
  - Modular Monolithic Architecture
tags:
  - architecture-style
  - modularity
  - boundaries
  - domain-driven-design
related:
  - 单体架构
  - 微服务架构
  - 限界上下文
  - 模块模式
  - 大泥球
  - 垂直切片架构
  - 信息隐藏
  - 架构适应度函数
---
# 模块化单体

## 概要

模块化单体是一个单一的可部署应用程序，它的代码沿着业务边界被拆分为若干模块，每一个模块都有一个小的公开接口、私有的内部实现，以及它自己的那一部分数据。模块之间在进程内相互调用，或者交换进程内的事件，但永远不会伸手进入彼此的内部或数据表。你获得了服务边界的大部分设计好处，同时又保留了一次构建、一次部署的简单性，并在需要时保留了一个数据库事务的简单性。

## 别名

Modulith（Spring Modulith 等所使用的一个缩合词）、模块化单体架构。Simon Brown、Kamil Grzybek 和 Shopify 的工程团队都是让这个术语流行开来的人。

## 意图

在保留[单体架构](../单体架构/)运维简单性的同时，通过强制执行与领域对齐的模块边界，防止它腐化成一个[大泥球](../大泥球/)，这些边界现在修改起来很便宜，以后提取为服务也很便宜。

## 问题

一家订阅盒公司运行着一个单一的 TypeScript 应用程序：商品目录、订阅、计费、履约和客户支持全都在一个代码库中，使用同一个数据库。两年之后，对计费如何计算按比例分摊的一次修改破坏了支持仪表盘，因为支持代码直接读取 `invoices` 表，并依赖于计费刚刚重命名的一个列。履约代码从订阅文件夹的深处导入了一个辅助函数，所以那里的一次重构让履约的测试失败了。没有人能说清是哪一部分代码“拥有”一个客户的地址。

团队考虑过微服务。但是他们只有十五名工程师，他们每天部署很多次而没有任何麻烦，而用一个跨越两个服务的分布式 Saga 来取代一个 SQL 事务（“扣款并把盒子标记为已付款”），这个想法毫无吸引力。他们的问题不在于部署或扩展。他们的问题在于，没有任何东西能阻止代码的一部分依赖于任何其他部分的内部。

## 背景与制约因素

- **耦合才是真正的痛点。** 因为没有被强制执行的边界，修改会不可预测地四处波及。
- **分布是昂贵的。** 微服务会增加网络故障、最终一致性，以及一个团队尚不需要的运维平台。
- **边界仍在被发现之中。** 在模块之间移动一项职责应当是一次重构，而不是一次跨团队的迁移。
- **未来的灵活性。** 某项能力有一天可能需要独立的扩展或所有权，所以它的提取应当无需重写就能做到。
- **语言的局限。** 大多数语言，包括 TypeScript，都不会阻止一个文件夹导入另一个文件夹；边界需要工具和纪律。
- **共享数据库的诱惑。** 一个数据库让跨模块的连接查询变得很容易，而这些连接查询恰恰就是你想要避免的耦合。

## 解决方案

把应用程序划分为与业务能力或[限界上下文](../限界上下文/)对齐的模块，而不是与技术层次对齐。每一个模块都是一个垂直切片，包含它自己的领域逻辑、持久化和 API。然后强制执行三条规则：

1. **只用公开接口。** 每一个模块暴露一个小的、显式的 API（一个外观、一组命令和查询，以及它所发布的事件）。其他一切都是私有的。这是在子系统的尺度上应用的[信息隐藏](../信息隐藏/)。
2. **数据所有权。** 每一个模块拥有它自己的数据表（最好是一个单独的模式），其他模块都不能读取或写入它们。数据只通过公开 API 或事件跨越边界。
3. **受控的依赖。** 模块之间的依赖形成一个有向无环图，你把它写下来，并自动地进行检查。环会通过重构被消除（参见[无环依赖原则](../无环依赖原则/)）。

参与者有：

- **模块**：每一个都是一个内聚的单元，有一个公开 API 和私有的内部实现。即在架构尺度上的[模块模式](../模块模式/)模式。
- **模块 API**：其他模块可以依赖的外观、契约和事件类型。
- **进程内事件总线**：让模块可以对彼此的事件作出反应，而无需直接调用，使依赖保持单向。
- **宿主或外壳**：组合各个模块、连接依赖，并暴露 HTTP、作业以及其他入口点的那个单一进程。
- **边界检查**：当一个模块伸手进入另一个模块的内部时让构建失败的代码检查规则、依赖分析或架构测试，即一个[架构适应度函数](../架构适应度函数/)。

它与邻居们有什么不同？一个普通的[单体架构](../单体架构/)是一个可部署单元，有着代码碰巧具有的任何内部结构，常常是一个按技术关注点切分的[分层架构](../分层架构/)。一个模块化单体是一个带有经过深思熟虑的、被强制执行的、与领域对齐的边界的单体。一个[微服务架构](../微服务架构/)用进程和网络的分离来强制执行同一种边界，获得了独立部署，却失去了进程内调用和本地事务。

## 结构

```mermaid
flowchart TB
    subgraph Host[Single deployable application]
        HTTP[HTTP and job entry points]
        subgraph Subs[Subscriptions module]
            SA[Public API] --> SI[Internals]
        end
        subgraph Bill[Billing module]
            BA[Public API] --> BI[Internals]
        end
        subgraph Ful[Fulfillment module]
            FA[Public API] --> FI[Internals]
        end
        Bus{{In-process event bus}}
        HTTP --> SA
        HTTP --> BA
        SI -- calls --> BA
        BI -- InvoicePaid --> Bus
        Bus --> FA
    end
    SI --> SDB[(subscriptions schema)]
    BI --> BDB[(billing schema)]
    FI --> FDB[(fulfillment schema)]
```

三个模块都运行在一个进程中，并共享一个数据库服务器，但每一个都拥有一个单独的模式。订阅只通过计费的公开 API 来调用计费。计费在进程内总线上宣布 `InvoicePaid`，而履约对它作出反应，所以计费完全不依赖于履约。宿主把一切连接在一起，并拥有各个入口点。

## 示例

下面的布局为每一个模块使用一个文件夹，每一个文件夹都有一个 `index.ts`，它是其他模块唯一可以导入的文件：

```text
src/
  modules/
    billing/
      index.ts          # public API: BillingApi, events, types
      internal/         # private: domain model, repository, proration rules
    subscriptions/
      index.ts
      internal/
    fulfillment/
      index.ts
      internal/
  shared/events.ts      # the in-process event bus
  main.ts               # host: composition root
```

事件总线以及计费的公开 API：

```typescript
// src/shared/events.ts
type Listener<E> = (event: E) => Promise<void>;

export class InProcessEventBus<Events extends { type: string }> {
  private readonly listeners = new Map<string, Listener<any>[]>();

  on<T extends Events["type"]>(type: T, listener: Listener<Extract<Events, { type: T }>>): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  async emit(event: Events): Promise<void> {
    for (const listener of this.listeners.get(event.type) ?? []) {
      await listener(event); // sequential and in process; swap for a broker on extraction
    }
  }
}
```

```typescript
// src/modules/billing/index.ts
export interface InvoicePaid {
  type: "billing.InvoicePaid";
  invoiceId: string;
  subscriptionId: string;
  periodStart: string; // ISO date
}

export type BillingEvent = InvoicePaid;

export interface BillingApi {
  chargeForPeriod(input: { subscriptionId: string; customerId: string; amountCents: number; periodStart: string }): Promise<{ invoiceId: string }>;
}

export { createBillingModule } from "./internal/module.js";
```

计费的内部实现保持私有。注意，这个模块接收它自己的仓储，并通过总线进行发布；它对履约一无所知。

```typescript
// src/modules/billing/internal/module.ts
import type { BillingApi, BillingEvent } from "../index.js";
import type { InProcessEventBus } from "../../../shared/events.js";

export interface PaymentGateway {
  charge(customerId: string, amountCents: number, idempotencyKey: string): Promise<{ chargeId: string }>;
}
interface InvoiceRepository {
  insert(row: { id: string; subscriptionId: string; amountCents: number; chargeId: string; periodStart: string }): Promise<void>;
}

export function createBillingModule(deps: {
  invoices: InvoiceRepository;
  gateway: PaymentGateway;
  bus: InProcessEventBus<BillingEvent>;
}): BillingApi {
  return {
    async chargeForPeriod({ subscriptionId, customerId, amountCents, periodStart }) {
      const invoiceId = `inv_${subscriptionId}_${periodStart}`;
      const { chargeId } = await deps.gateway.charge(customerId, amountCents, invoiceId);
      await deps.invoices.insert({ id: invoiceId, subscriptionId, amountCents, chargeId, periodStart });
      await deps.bus.emit({ type: "billing.InvoicePaid", invoiceId, subscriptionId, periodStart });
      return { invoiceId };
    },
  };
}
```

宿主组合各个模块。履约只通过计费的公开类型来订阅计费的事件：

```typescript
// src/main.ts
import { InProcessEventBus } from "./shared/events.js";
import { createBillingModule, type BillingEvent } from "./modules/billing/index.js";
import { createFulfillmentModule } from "./modules/fulfillment/index.js";
import { createSubscriptionsModule } from "./modules/subscriptions/index.js";
import { db, paymentGateway } from "./infrastructure.js";

type AppEvent = BillingEvent; // union grows as modules publish more events
const bus = new InProcessEventBus<AppEvent>();

const billing = createBillingModule({ invoices: db.billing.invoices, gateway: paymentGateway, bus });
const fulfillment = createFulfillmentModule({ shipments: db.fulfillment.shipments });
const subscriptions = createSubscriptionsModule({ subscriptions: db.subscriptions.subscriptions, billing });

bus.on("billing.InvoicePaid", (event) =>
  fulfillment.scheduleBox({ subscriptionId: event.subscriptionId, periodStart: event.periodStart }),
);

await subscriptions.renewDueSubscriptions(new Date());
```

最后，让这条规则变得可执行。一条诸如 ESLint 的 `no-restricted-imports` 之类的代码检查规则，配上一个像 `**/modules/*/internal/**` 这样的模式，或者一个诸如 dependency-cruiser 之类的依赖分析工具，可以在 `billing` 之外的任何文件导入 `billing/internal` 时让构建失败。没有这项检查，边界就只是建议，而建议是会被侵蚀的。如果计费以后需要变成一个服务，它的公开 API 就会变成一份 HTTP 或消息契约，而进程内总线会变成一个代理；调用者几乎不需要改变，因为它们原本就只依赖于 API。

## 何时使用

- 一个团队或少数几个团队拥有这个产品，并且一起部署它而没有任何痛苦。
- 代码库在增长，而你看到了耦合问题：连锁反应、不清晰的所有权、缓慢的测试。
- 你在启动一个新产品，并希望为以后提取服务留出空间，而无需现在就为它们付费，这正是 Fowler 的“单体优先”所推荐的道路。
- 许多操作都需要在原本会成为好几个服务的范围内保持一致性，而一个本地事务很有价值。
- 你在从一个被证明粒度过细或运维成本过高的微服务架构中撤退。

## 何时不使用

- 系统的不同部分现在就确实需要独立的部署、扩展、运行时或故障隔离。那正是[微服务架构](../微服务架构/)的用途。
- 团队多到即使有良好的边界，一条共享的构建和发布管道本身也成为了瓶颈。
- 应用程序很小也很简单。为一个只有三个屏幕的 CRUD 应用设置模块的仪式，属于[夸夸其谈通用性](../夸夸其谈通用性/)；一个普通的[单体架构](../单体架构/)就很好。
- 你没有办法强制执行边界（没有工具，没有审查纪律）。一个没有被强制执行的模块化单体，会变成一个文件夹更多的普通单体。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 一次构建、一次部署、一个需要运维和调试的进程 | 所有的模块共享一个发布节奏和一个故障域 |
| 进程内调用：快速、带类型，没有网络故障模式 | 边界依赖于工具和纪律，而不是物理隔离 |
| 在确实需要的地方仍然可以使用本地事务 | 对于进程来说，扩展是全有或全无的 |
| 在领域仍在被学习的阶段，移动边界很便宜 | 一切都使用一种运行时和语言 |
| 清晰的所有权，代码修改的爆炸半径更小 | 一个共享的数据库服务器会诱使团队进行跨模式的连接查询 |
| 一条沿着经过验证的接缝提取服务的现成道路 | 需要一个普通单体可以跳过的预先领域思考 |

核心矛盾在于强制执行与便利之间。你强制执行的每一条边界，都让今天的某些修改变得稍微困难一些：你必须给一个公开 API 增加一个方法，而不是伸手进入另一个模块的仓储。这种摩擦正是关键所在，因为它让明天修改的成本保持可预测。如果摩擦太低（没有检查），耦合就会悄悄地回来；如果摩擦太高（每一个模块都是一个带有版本化发布的单独的包），你就重建了微服务的协调开销，却得不到它们在部署上的好处。目标是快速失败的自动化检查，以及一种修改模块 API 是正常的、并且要经过审查的文化。

## 实现要点

- **按领域切分，而不是按层次切分。** 顶层名为 `controllers`、`services` 和 `repositories` 的文件夹，就是一个[分层架构](../分层架构/)。如果你需要层次，就把它们放在模块内部。[垂直切片架构](../垂直切片架构/)可以组织每一个模块的内部。
- **分离的模式。** 给每一个模块一个它自己的数据库模式，并且如果可能的话，给它一个只能访问该模式的数据库用户。这让数据规则可以由数据库本身来强制执行。
- **反应用事件，询问用调用。** 当一个模块需要一个答案时，使用公开 API；当它在宣布一个事实时，使用事件。这让依赖图保持无环。
- **对跨模块的事务要小心。** 把两个模块的写入包裹在一个事务中很有诱惑力。这样做要少而有意，因为这是在提取时最难消除的耦合。
- **在模块层面进行测试。** 每一个模块的测试都通过它的公开 API 进行，使用真实的内部实现和伪造的邻居。少数几个端到端测试覆盖组合。
- **把它写下来。** 在一份[架构决策记录](../架构决策记录/)中保存一张模块地图和依赖规则，并用一个[架构适应度函数](../架构适应度函数/)来检查它们。
- **在有框架支持的地方复用它。** Spring Modulith（Java）会验证模块结构并发布事件；.NET 项目常常使用带有 `internal` 可见性的单独程序集。

## 已知应用

- Shopify 把它庞大的 Ruby on Rails 单体重组为带有被强制执行的边界的组件，而不是把它拆分为微服务，并开源了 Packwerk，一个用来强制执行这些边界的工具。
- Spring Modulith 是一个用于在 Java 中构建和验证模块化单体的 Spring 项目。
- Basecamp 的创始人在“Majestic Monolith”一文中主张结构良好的单体胜过四处蔓延的服务，它把自己的产品作为单个 Rails 应用程序来运行。

## 相关模式

- [单体架构](../单体架构/)：一般的单一可部署单元风格；模块化单体增加了被强制执行的内部边界。
- [微服务架构](../微服务架构/)：由网络强制执行的同样的边界；模块常常是以后进行提取的接缝。
- [限界上下文](../限界上下文/)：通常定义模块边界的领域驱动设计概念。
- [模块模式](../模块模式/)：这种架构在子系统尺度上所应用的代码层面的模式。
- [大泥球](../大泥球/)：一个没有边界的单体往往会变成的样子。
- [垂直切片架构](../垂直切片架构/)：按特性组织代码，天然地适合用在每一个模块内部。
- [信息隐藏](../信息隐藏/)：让模块内部保持私有背后的原则。
- [绞杀者无花果应用](../绞杀者无花果应用/)：在时机到来时把一个模块提取为一个服务的技术。

## 参考文献与延伸阅读

- Sam Newman，*Monolith to Microservices: Evolutionary Patterns to Transform Your Monolith*，O'Reilly Media，2019 年。把模块化单体作为一个合理的目的地、同时也作为一块垫脚石来讨论。<https://www.oreilly.com/library/view/monolith-to-microservices/9781492047834/>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年。<https://www.manning.com/books/microservices-patterns>
- Kirsten Westeinde，“Deconstructing the Monolith: Designing Software that Maximizes Developer Productivity”，Shopify Engineering，2019 年。<https://shopify.engineering/deconstructing-monolith-designing-software-maximizes-developer-productivity>
- Kamil Grzybek，“Modular Monolith: A Primer”，2019 年。<https://www.kamilgrzybek.com/blog/posts/modular-monolith-primer>
- Martin Fowler，“MonolithFirst”，martinfowler.com，2015 年。<https://martinfowler.com/bliki/MonolithFirst.html>
- Stefan Tilkov，“Don't start with a monolith”，martinfowler.com，2015 年。一篇主张尽早划定服务边界的反方观点。<https://martinfowler.com/articles/dont-start-monolith.html>
- Spring Modulith 参考文档。<https://docs.spring.io/spring-modulith/reference/>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。限界上下文和模块的出处。
- David Parnas，“On the Criteria To Be Used in Decomposing Systems into Modules”，*Communications of the ACM*，1972 年。
- Wikipedia，“Modular programming”。<https://en.wikipedia.org/wiki/Modular_programming>
