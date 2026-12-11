---
title: 映射器
slug: 映射器
category: enterprise-application
kind: pattern
summary: 在两个必须交换数据的子系统之间放一个独立的对象，使双方都可以在不知道对方、也不知道映射器存在的情况下工作。
aliases: []
tags:
  - poeaa
  - decoupling
  - integration
  - translation
related:
  - 数据映射器
  - 网关
  - 中介者模式
  - 观察者模式
  - 数据传输对象
  - 消息转换器
  - 消息映射器
  - 防腐层
---
# 映射器

## 概要

映射器是一个在两个独立的对象或子系统之间建立通信的对象，而任何一方都不应当依赖于另一方。它从一方读取，进行翻译，然后写入另一方，而双方都不知道映射器的存在。Fowler 在 *Patterns of Enterprise Application Architecture* 中把它列为一个基础模式；它最著名的特化是[数据映射器](../数据映射器/)，它把一个领域模型与一个关系数据库连接起来，而双方都对彼此一无所知。

## 意图

通过把关于双方的所有知识放在一个位于两者之外的第三个对象中，让两个子系统彼此完全隔绝，同时仍然在它们之间移动数据。

## 问题

一家家具零售商有两个由不同团队构建的子系统。仓储系统以它自己的术语追踪每个站点的库存：诸如 `SOFA-GRY-3S` 之类的物品代码、在库数量、预留数量，以及三个配送中心的站点标识符。店面目录向客户展示一个商品页面，带有一个库存状态标记（“有货”、“仅剩少量”、“缺货”）以及一个“发货地”区域，以市场部门分配的商品 ID 为键。

店面需要在几秒钟之内反映库存的变化。显而易见的修复方式是让仓储代码在库存变化时调用目录，或者让目录在每一次页面浏览时查询仓储数据表。两者都会产生一个双方团队都不想要的依赖。如果仓储调用目录，仓储代码现在就必须知道库存标记、市场部门的商品 ID 以及店面区域，而每一次目录的变化都有可能破坏库存处理。如果目录读取仓储数据表，一次仓储模式的变化就会让商品页面宕机。

更糟糕的是，两者之间的映射是真正的业务逻辑。一个商品 ID 可以对应好几个物品代码（同一款沙发的平板包装版本和组装好的版本）。“仅剩少量”意味着所有站点中可售数量少于五件，而可售是指在库数量减去预留数量。“发货地”取决于哪些站点有库存。这种逻辑不属于任何一个团队的核心模型，然而总得有人拥有它。

## 背景与制约因素

- **每一个子系统本身都应当是可以理解的。** 它的模型应当反映它自己的领域，而不是它的邻居的领域。
- **子系统仍然必须交换数据。** 一方的变化需要出现在另一方，有时还需要很快。
- **翻译逻辑是真正的逻辑。** 标识符映射、单位换算、聚合和阈值都需要一个归宿和测试。
- **团队和发布周期各不相同。** 任何一方都不应当仅仅因为另一方发生了变化而不得不协调一次发布。
- **必须有某样东西触发映射器。** 如果双方都不知道它的存在，它就必须由一个第三方调用，或者通过监听其中一方本来就会发布的事件来调用。
- **额外的层需要花费功夫。** 一个映射器是又一个掌握两个模型知识的组件，所以每当任何一方发生变化时，它都要随之改变。

## 解决方案

创建一个了解双方、而双方都不了解它的对象。映射器通过一个子系统的常规接口从它那里读取数据，把数据翻译为另一个子系统的术语，并通过另一个子系统的常规接口写入。每一个子系统都保留它自己的模型和它自己的公共 API，对这种安排一无所知。

因为子系统不知道映射器的存在，它们无法直接调用它。Fowler 指出了调用它的两种常见方式：由一个第三方（例如一个[服务层](../服务层/)操作或者应用程序的组合根）来驱动它，或者让映射器注册为一个子系统出于它自己的原因本来就会发布的事件的[观察者模式](../观察者模式/)。

参与者有：

- **源子系统**：拥有它的数据，并通过它自己的接口或事件发布这些数据。
- **目标子系统**：通过它自己的接口接受数据。
- **映射器**：持有翻译规则、标识符对应关系以及任何聚合。它依赖于双方；除了启动它的那个东西之外，没有任何东西依赖于它。
- **触发器**：运行映射器的事件订阅或第三方调用者。

映射器很容易与相邻的模式混为一谈：

- 一个[网关](../网关/)由它的客户端调用；客户端知道网关，并依赖于它的接口。而对于映射器，双方都不知道它的存在。
- 一个[中介者模式](../中介者模式/)协调那些知道它存在、并通过它进行交谈的对象。映射器的子系统对它一无所知。
- 一个[数据传输对象](../数据传输对象/)的组装器是一个领域模型与一种网络传输格式之间的映射器，而[数据映射器](../数据映射器/)是一个领域模型与一个数据库模式之间的映射器。
- 在消息系统中，同样的思想以[消息转换器](../消息转换器/)（在消息格式之间）和[消息映射器](../消息映射器/)（在领域对象与消息之间）的形式出现。

## 结构

```mermaid
flowchart LR
    subgraph Warehouse
        L[StockLedger]
    end
    subgraph Storefront
        C[Catalog]
    end
    L -- "stockChanged event" --> M[StockAvailabilityMapper]
    M -- "reads per-site stock" --> L
    M -- "setAvailability(productId, badge, regions)" --> C
    Root[Composition root] -. "creates and subscribes" .-> M
```

仓储账本发布 `stockChanged` 事件，无论如何它都会为了自己的报表和补货逻辑而这样做。组合根创建映射器并订阅它。在每一个事件上，映射器查找这个物品属于哪一个商品，读取该商品的每一个物品代码的库存，计算库存标记和区域，然后调用目录。箭头表明，仓储与店面之间没有任何连线。

## 示例

每一个子系统都以它自己的词汇暴露它自己的接口。任何一方都不从另一方或映射器导入任何东西。

```typescript
// warehouse/ledger.ts: knows nothing about the storefront
export type SiteId = "ATL" | "DAL" | "RNO";
export interface StockLevel { itemCode: string; siteId: SiteId; onHandUnits: number; reservedUnits: number }
export interface StockChanged { itemCode: string; siteId: SiteId; occurredAt: Date }

export interface StockLedger {
  levelsFor(itemCode: string): Promise<StockLevel[]>;
  onStockChanged(listener: (event: StockChanged) => void | Promise<void>): () => void; // returns unsubscribe
}

// storefront/catalog.ts: knows nothing about the warehouse
export type AvailabilityBadge = "in-stock" | "low-stock" | "out-of-stock";
export type ShippingRegion = "east" | "central" | "west";

export interface Catalog {
  setAvailability(productId: string, badge: AvailabilityBadge, shipsFrom: ShippingRegion[]): Promise<void>;
}
```

映射器了解两套词汇以及连接它们的规则：

```typescript
// integration/stock-availability-mapper.ts
import type { Catalog, ShippingRegion, AvailabilityBadge } from "../storefront/catalog";
import type { SiteId, StockChanged, StockLedger } from "../warehouse/ledger";

export interface ItemCatalogLink { itemCode: string; productId: string }

const REGION_BY_SITE: Record<SiteId, ShippingRegion> = { ATL: "east", DAL: "central", RNO: "west" };

export class StockAvailabilityMapper {
  private readonly productByItem = new Map<string, string>();
  private readonly itemsByProduct = new Map<string, string[]>();

  constructor(
    private readonly ledger: StockLedger,
    private readonly catalog: Catalog,
    links: ItemCatalogLink[],
    private readonly lowStockThreshold = 5,
  ) {
    for (const { itemCode, productId } of links) {
      this.productByItem.set(itemCode, productId);
      this.itemsByProduct.set(productId, [...(this.itemsByProduct.get(productId) ?? []), itemCode]);
    }
  }

  start(): () => void {
    return this.ledger.onStockChanged((event) => this.handle(event));
  }

  async handle(event: StockChanged): Promise<void> {
    const productId = this.productByItem.get(event.itemCode);
    if (!productId) return; // internal items (packaging, spare parts) are not sold online
    await this.syncProduct(productId);
  }

  async syncProduct(productId: string): Promise<void> {
    const itemCodes = this.itemsByProduct.get(productId) ?? [];
    const levels = (await Promise.all(itemCodes.map((code) => this.ledger.levelsFor(code)))).flat();

    const sellableBySite = new Map<SiteId, number>();
    for (const level of levels) {
      const sellable = Math.max(0, level.onHandUnits - level.reservedUnits);
      sellableBySite.set(level.siteId, (sellableBySite.get(level.siteId) ?? 0) + sellable);
    }

    const total = [...sellableBySite.values()].reduce((sum, units) => sum + units, 0);
    const badge: AvailabilityBadge =
      total === 0 ? "out-of-stock" : total < this.lowStockThreshold ? "low-stock" : "in-stock";
    const regions = [...sellableBySite]
      .filter(([, units]) => units > 0)
      .map(([site]) => REGION_BY_SITE[site])
      .sort();

    await this.catalog.setAvailability(productId, badge, regions);
  }
}
```

组合根是唯一了解所有三者的地方：

```typescript
import { StockAvailabilityMapper } from "./integration/stock-availability-mapper";
import type { Catalog } from "./storefront/catalog";
import type { StockLedger } from "./warehouse/ledger";

declare const ledger: StockLedger;
declare const catalog: Catalog;
declare function loadItemCatalogLinks(): Promise<{ itemCode: string; productId: string }[]>;

const mapper = new StockAvailabilityMapper(ledger, catalog, await loadItemCatalogLinks());
const stop = mapper.start();

// A nightly reconciliation uses the same mapper as a third-party trigger.
export async function reconcileAll(productIds: string[]): Promise<void> {
  for (const id of productIds) await mapper.syncProduct(id);
}

process.on("SIGTERM", stop);
```

仓储团队可以重命名站点、增加第四个配送中心或者改变预留的工作方式，而目录团队可以重新设计库存标记，都不必触及对方的代码。只有映射器及其测试需要改变，而这些测试很简单：一个带有几个库存水平的伪造账本，一个记录调用的伪造目录，以及对库存标记和区域的断言。

## 何时使用

- 两个子系统必须交换数据，而你不希望任何一方依赖于另一方。
- 子系统由不同的团队拥有，或者按不同的日程发布。
- 翻译涉及真正的规则（标识符对应关系、聚合、阈值、单位换算），它们不属于任何一方。
- 一方已经发布了事件或暴露了查询，第三方可以用它们来驱动映射。
- 你预期任何一方都会被替换，例如一个新的仓储系统或一个无头店面，并希望把这种变化限制在一个组件中。

## 何时不使用

- 一个子系统是另一个子系统的客户端，并且可以合理地依赖于它。一个由客户端拥有的[网关](../网关/)更简单。
- 两边关系如此紧密，以至于它们共享一个模型。在几乎相同的结构之间进行映射，产生的样板代码只会增加延迟和缺陷。
- 你需要在好几个可以合理地知道一个协调者的对象之间协调一场对话；那是一个[中介者模式](../中介者模式/)。
- 集成跨越了一个位于分别部署的服务之间的消息系统。使用消息的形式，即[消息转换器](../消息转换器/)或[消息映射器](../消息映射器/)，它们也处理投递和格式方面的关注点。
- 关系存在于你的领域与你的数据库之间；使用特化的[数据映射器](../数据映射器/)或一个 ORM，而不是一个手工打造的通用映射器。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 任何一个子系统都不依赖于另一个子系统或映射器 | 映射器依赖于双方，并且在任何一方变化时都必须改变 |
| 翻译规则住在一个可测试的地方 | 调用是间接的，这让流程更难追踪 |
| 子系统可以被独立地替换或演进 | 事件驱动的映射器会引入延迟和最终一致性 |
| 每一个子系统都以它自己的词汇保持一个干净的模型 | 很容易被过度使用，增加什么也不翻译的映射层 |
| 支持好几种触发器：事件、批处理作业、显式调用 | 如果没有人拥有映射器，它的失败可能会无人察觉 |

核心矛盾在于隔离与间接之间。一个映射器给了每一个子系统完全忽略另一方的自由，当团队、发布周期或供应商各不相同时，这是很有价值的。代价是，任何一方的代码库中都没有任何东西告诉你映射器的存在：一位阅读仓储代码的读者找不到任何迹象表明一次库存变化会更新商品页面。让映射器易于找到（一个集成模块、清晰的命名、在组合根中注册），并给它一个负责人、指标和测试，否则它所换来的自由就会变成一个谜团。

## 实现要点

- **把映射器放在两个子系统之外。** 把它放在一个从双方导入的集成模块中；任何一个子系统中都不应当有任何东西从它导入。
- **读取完整的情况，而不仅仅是事件。** 事件可能会乱序到达或者被丢弃。从当前状态重新计算，就像 `syncProduct` 所做的那样，比应用增量更加稳健。
- **提供一条对账路径。** 通过同一个映射器进行的周期性全量同步，可以修复事件驱动路径所遗漏的任何东西。
- **让它保持幂等。** 为同一项变化运行映射器两次，应当让目标处于相同的状态。
- **显式地存储对应关系数据。** 诸如物品代码到商品 ID 之类的标识符链接，常常值得拥有它们自己的数据表和管理界面。
- **隔离地测试它。** 双方的伪造实现，加上对翻译输出的断言，能提供快速而专注的测试；再为连接关系增加一个集成测试。
- **留意双向映射。** 双向的映射器需要防止循环，并需要一条在发生冲突的变化时由哪一方胜出的规则。

## 已知应用

- 诸如 Hibernate、Entity Framework 和 TypeORM 之类的对象关系映射工具实现了数据映射器，即这个模式的数据库形式。
- 诸如面向 Java 的 MapStruct 和面向 .NET 的 AutoMapper 之类的对象到对象映射库，在领域对象与 DTO 或视图模型之间生成映射器。
- 集成平台和企业服务总线承载着在独立应用程序的格式之间进行映射的转换器，正如 *Enterprise Integration Patterns* 中所描述的那样。

## 相关模式

- [数据映射器](../数据映射器/)：在内存中的对象与数据库表之间进行映射的特化。
- [网关](../网关/)：客户端知道并调用网关；而对于映射器，双方都不知道它的存在。
- [中介者模式](../中介者模式/)：同事对象知道中介者并通过它进行通信；映射器的子系统则对它浑然不觉。
- [观察者模式](../观察者模式/)：一种在源头不知情的情况下触发映射器的常见方式。
- [数据传输对象](../数据传输对象/)：它的组装器是一个领域模型与传输格式之间的映射器。
- [消息转换器](../消息转换器/)：在系统之间转换消息格式的消息对应物。
- [消息映射器](../消息映射器/)：在领域对象与消息之间进行映射，而双方都不知道对方的存在。
- [防腐层](../防腐层/)：限界上下文之间一个更大的边界，常常由映射器和网关构建而成。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，第 18 章，“Base Patterns”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Mapper”，*Patterns of Enterprise Application Architecture* 目录。<https://martinfowler.com/eaaCatalog/mapper.html>
- Martin Fowler，“Data Mapper”，*Patterns of Enterprise Application Architecture* 目录。<https://martinfowler.com/eaaCatalog/dataMapper.html>
- Martin Fowler，“Gateway”，martinfowler.com，2021 年。比较了网关与中介者和适配器。<https://martinfowler.com/articles/gateway-pattern.html>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年，“Messaging Mapper”。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingMapper.html>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。中介者模式和观察者模式的出处。
- MapStruct 文档。<https://mapstruct.org/>
