---
title: 限界上下文
slug: 限界上下文
category: domain-driven-design
kind: pattern
summary: 围绕一个模型及其语言划定一条显式的边界，使一个大型系统的每一个部分都可以有它自己的一致的模型。
aliases:
  - 上下文
  - Context
tags:
  - domain-modeling
  - strategic-design
  - modularity
  - microservices
related:
  - 通用语言
  - 上下文映射
  - 防腐层
  - 按子域分解
  - 模块化单体
  - 微服务架构
  - 共享内核
  - 核心域
---
# 限界上下文

## 概要

限界上下文是一条显式的边界，在其中一个领域模型以及一门[通用语言](../通用语言/)被定义并保持一致。在边界之内，每一个术语都只有一个含义，而模型只有一个负责者。在边界之外，其他的上下文可以自由地以不同的方式对同样的现实世界事物进行建模，而上下文之间的关系是显式确立的，而不是偶然形成的。

## 别名

上下文（context）。人们有时会说“服务边界”或“模块边界”，但那些名称指的是实现上的选择，而不是建模的思想。

## 意图

通过放弃为整个企业建立一个统一的模型，转而把系统划分为各自拥有一个单一的、连贯的模型的部分，并在它们之间进行清晰的翻译，让大型系统保持可理解。

## 问题

设想一家网上零售商，它的所有系统都共享一个 `Product` 类和一张 `products` 表。商品运营部门需要一个商品有营销文案、图片、类目和价格。仓库需要尺寸、重量、库位和现有库存。物流需要危险品标志以及被允许运输它的承运商。财务需要一个税码和一个成本基础。

五年来，`Product` 已经增长到了 140 个字段。其中一半是可空的，因为它们只适用于某些部门。仓库团队希望“商品”指的是一个实物库存单位（SKU），所以一件有三个尺码的 T 恤是三个商品；商品运营部门希望它指的是这件 T 恤，而尺码是变体。两种含义都存在于代码之中，通过一个 `parentId` 和大量的条件逻辑来区分。对 `Product` 的每一次修改都需要四个团队的批准，而每一次部署都有可能破坏一个没有人征询过意见的部门。

对于各自的工作来说，每一个部门对于商品是什么的看法都是对的。错误在于假定必须只有一个模型。这个假定产生了一个对每个人来说都是错误的模型，外加一个围绕着它的协调瓶颈。

## 背景与制约因素

- **大型领域包含好几个有效的模型。** 诸如“商品”、“客户”和“账户”之类的词在一个业务的不同部分中合理地有着不同的含义。
- **一个统一的模型代价高昂。** 协调每一个部门的观点需要无休止的谈判，并产生一个臃肿的折中方案。
- **团队需要自主权。** 一个团队应当能够在不与其他每一个团队协调的情况下修改它的模型。
- **业务仍然需要集成。** 在销售中下的一个订单必须变成仓库中的一次发货和财务中的一张发票。
- **边界是有代价的。** 每一条边界都意味着翻译、重复的数据以及上下文之间可能的不一致。
- **不清晰的边界是最糟糕的情况。** 在没有任何人注意到的情况下混在一起的模型（[大泥球](../大泥球/)）会让你承担集成的代价，却得不到任何清晰性。

## 解决方案

显式地定义一个模型适用的上下文。Evans 的指导是，从团队组织、在应用程序的特定部分中的使用方式，以及诸如代码库和数据库模式之类的物理表现形式等方面来设定边界，并在这些边界之内让模型保持严格一致，同时不被边界之外的问题分散注意力。

基本的做法有：

- **为上下文命名。** “目录”、“仓库”、“物流”、“计费”。名字会成为组织谈论方式的一部分。
- **给它一个模型和一门语言。** 在仓库之内，“商品”就可以指实物 SKU，仅此而已。
- **给它一个负责者。** 理想情况下，一个团队拥有一个上下文。好几个团队共享一个上下文会重新造成协调问题。（一个团队可以拥有不止一个上下文。）
- **在可能的地方让边界成为物理性的。** 一个单独的模块或包、一个单独的模式、一个单独的可部署单元、一个单独的仓库。边界越强，它被侵蚀得越少，集成的代价也越高。
- **显式地进行集成。** 上下文通过发布的契约进行通信：事件、API 或文件，并在边缘进行翻译。在一个[上下文映射](../上下文映射/)上记录这些关系。

参与者有：

- **上下文**：一条命名的边界，包含一个模型、它的代码，通常还有它的数据。
- **模型和语言**：在上下文之内保持一致，可以自由地与相邻的上下文不同。
- **负责的团队**。
- **集成点**：发布的接口和翻译器，例如一个[防腐层](../防腐层/)或[开放主机服务](../开放主机服务/)。

把问题空间与解决方案空间分开会有所帮助。一个*子域*（参见[按子域分解](../按子域分解/)和[核心域](../核心域/)）是业务的一部分。一个限界上下文是软件的一部分。它们常常是一一对应的，而这是一个好的目标，但一个遗留的上下文可能跨越好几个子域，而一个复杂的子域可能由不止一个上下文来服务。

## 结构

```mermaid
flowchart LR
    subgraph Catalog["Catalog context"]
        CP["Product: title, description, variants, price"]
    end
    subgraph Warehouse["Warehouse context"]
        WS["StockItem: sku, bin, quantity on hand"]
    end
    subgraph Shipping["Shipping context"]
        SP["Parcel: weight, dimensions, hazmat class"]
    end
    Catalog -- "ProductVariantPublished event" --> Warehouse
    Warehouse -- "StockReserved event" --> Shipping
```

每一个方框都是对相互重叠的现实的一个单独的模型。目录的 `Product` 和仓库的 `StockItem` 指的是同一件 T 恤，但两个模型都不包含对方的字段。它们只共享一个标识符（SKU），并通过其形态是一个有意设计的契约的事件进行通信。在每一个方框之内，只要契约保持不变，团队就可以自由地重命名、拆分和重构。

## 示例

这个示例展示了一个 TypeScript 代码库中的两个上下文，结构为一个[模块化单体](../模块化单体/)。每一个上下文都有它自己的商品模型。目录发布一个集成事件；仓库在边界处把它翻译为自己的术语。

```typescript
// contexts/catalog/model.ts: the Catalog context's language
export interface Variant {
  sku: string;
  size: "S" | "M" | "L" | "XL";
  color: string;
}

export class Product {
  constructor(
    readonly productId: string,
    public title: string,
    public description: string,
    public priceCents: number,
    readonly variants: Variant[],
  ) {}
}

// contexts/catalog/contract.ts: the published contract, versioned on purpose
import type { Product } from "./model";

export interface ProductVariantPublishedV1 {
  type: "catalog.ProductVariantPublished.v1";
  sku: string;
  productTitle: string;
  size: string;
  color: string;
  shippingWeightGrams: number;
}

export function toPublishedEvents(product: Product, weights: Map<string, number>): ProductVariantPublishedV1[] {
  return product.variants.map((variant) => ({
    type: "catalog.ProductVariantPublished.v1",
    sku: variant.sku,
    productTitle: product.title,
    size: variant.size,
    color: variant.color,
    shippingWeightGrams: weights.get(variant.sku) ?? 0,
  }));
}
```

仓库不会导入目录的 `Product`。它只知道发布的契约，并立即把它转换为它自己的模型，在那里一个 SKU 就是一个带有库位和数量的库存条目。

```typescript
// contexts/warehouse/model.ts: the Warehouse context's language

export class StockItem {
  private onHand = 0;
  private reserved = 0;

  constructor(
    readonly sku: string,
    readonly label: string,
    readonly weightGrams: number,
    public binLocation: string | null = null,
  ) {}

  receive(quantity: number): void {
    if (quantity <= 0) throw new Error("Received quantity must be positive");
    this.onHand += quantity;
  }

  reserve(quantity: number): boolean {
    if (this.available < quantity) return false;
    this.reserved += quantity;
    return true;
  }

  get available(): number {
    return this.onHand - this.reserved;
  }
}

export interface StockItemRepository {
  findBySku(sku: string): Promise<StockItem | undefined>;
  save(item: StockItem): Promise<void>;
}

// contexts/warehouse/inbound.ts: translation at the boundary
import { StockItem, type StockItemRepository } from "./model";
import type { ProductVariantPublishedV1 } from "../catalog/contract";

export class CatalogEventTranslator {
  constructor(private readonly stockItems: StockItemRepository) {}

  async onVariantPublished(event: ProductVariantPublishedV1): Promise<void> {
    if (await this.stockItems.findBySku(event.sku)) return; // idempotent: already known
    const label = `${event.productTitle} / ${event.size} / ${event.color}`;
    await this.stockItems.save(new StockItem(event.sku, label, event.shippingWeightGrams));
  }
}
```

把它们连接在一起，为了清晰起见，这里使用一个内存中的总线和仓储：

```typescript
import { Product } from "./contexts/catalog/model";
import { toPublishedEvents } from "./contexts/catalog/contract";
import { StockItem, type StockItemRepository } from "./contexts/warehouse/model";
import { CatalogEventTranslator } from "./contexts/warehouse/inbound";

class InMemoryStockItems implements StockItemRepository {
  private readonly items = new Map<string, StockItem>();
  async findBySku(sku: string) { return this.items.get(sku); }
  async save(item: StockItem) { this.items.set(item.sku, item); }
}

const stockItems = new InMemoryStockItems();
const translator = new CatalogEventTranslator(stockItems);

const tee = new Product("prd-100", "Harbor Tee", "Heavyweight cotton tee", 2_800, [
  { sku: "HT-NVY-M", size: "M", color: "navy" },
  { sku: "HT-NVY-L", size: "L", color: "navy" },
]);

for (const event of toPublishedEvents(tee, new Map([["HT-NVY-M", 210], ["HT-NVY-L", 230]]))) {
  await translator.onVariantPublished(event);
}

const medium = await stockItems.findBySku("HT-NVY-M");
medium?.receive(40);
console.log(medium?.label, medium?.available); // "Harbor Tee / M / navy" 40
```

现在目录可以添加 SEO 字段、组合商品，或者重命名 `title`，而仓库不会注意到，只要 `ProductVariantPublishedV1` 保持稳定。仓库可以添加批号和有效期，而不会让目录变得臃肿。在一个真实的模块化单体中，你会用一条 lint 规则或者一个架构测试来强制执行“仓库只导入 `catalog/contract`”这条规则，因为边界的强度取决于它被强制执行的程度。在微服务中，事件会通过一个代理传递，而边界会由网络和[每服务一个数据库](../每服务一个数据库/)来强制执行。

## 何时使用

- 系统足够大，以至于一个模型需要服务于对同样的概念有着相互冲突的观点的多个部门。
- 你在不同的会议中听到同一个词被用于不同的含义（计费中的“账户”与身份认证中的“账户”）。
- 好几个团队在这个系统上工作，并且在对共享的类或表的修改上互相干扰。
- 你正在计划把系统分解为服务，并需要遵循业务而不是技术的边界。
- 你与一个你不想采用其模型的遗留系统或第三方系统进行集成。

## 何时不使用

- 一个只有一个团队和一套连贯的词汇的小型应用程序。一个上下文就是整个系统；划定内部边界只会增加翻译，而没有好处。
- 按技术层进行拆分（一个“UI 上下文”和一个“数据库上下文”）。上下文遵循的是模型和语言，而不是层级；关于那个关注点，参见[分层架构](../分层架构/)。
- 当边界在任何人理解领域之前就被划定时。过早的、坚硬的边界（尤其是作为单独的服务）移动起来代价高昂；从模块开始，以后再巩固它们。
- 作为复制一个双方本应达成一致的、真正共享的、稳定的概念的借口。有时一个小的[共享内核](../共享内核/)比两个模型加上翻译更廉价。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一个模型都保持连贯，并且小到足以被理解 | 每一条边界处都有翻译代码 |
| 团队可以独立地修改他们的模型 | 关于同一个事物的数据在多个上下文之间被复制 |
| 因为范围有限，语言是精确的 | 跨上下文的一致性通常是最终一致的，而不是立即的 |
| 为模块、服务和团队所有权提供了自然的接缝 | 错误的边界移动起来代价高昂，尤其是在分布式之后 |
| 遗留系统和第三方的模型可以被隔离 | 需要组织在所有权上达成一致 |

核心矛盾在于自主性与集成之间。强的、显式的边界让每一个上下文可以快速演进并保持其模型干净，但每一条边界都需要翻译、重复的数据以及必须有人维护的契约。弱的边界让今天的集成很廉价，并在明天把系统变成一个纠缠不清的模型。在语言发生变化以及团队所有权自然划分的地方选择边界，并让它们的强度与双方需要独立推进的程度成正比。

## 实现要点

- **寻找语言上的接缝。** 一个词改变含义的地方，或者来自不同部门的专家意见不一致的地方，都是边界的有力候选。
- **与团队对齐。** [康威定律](../康威定律/)说，你的系统结构会反映你的沟通结构。有意地利用它：在可能的情况下，每个上下文一个团队。
- **上下文并不意味着微服务。** 一个限界上下文可以是一个单体中的一个包、一组服务，或者一个服务。微服务不应当以一种把一个模型拆分到网络两端的方式比一个上下文更小。
- **共享标识符，而不是模型。** 上下文通常共享 ID（SKU、客户编号），并翻译其他的一切。
- **为集成契约设定版本。** 把发布的事件和 API 视为带有版本的产品，并考虑用[消费者驱动契约](../消费者驱动契约/)来测试它们。
- **强制执行边界。** 依赖规则、单独的模式以及代码所有权文件可以防止一条进程内的边界被侵蚀。
- **重新审视边界。** 随着理解的加深，上下文会拆分，偶尔也会合并。绘制当前的[上下文映射](../上下文映射/)，并在现实发生变化时更新它。

## 已知应用

- Evans 的 *Domain-Driven Design* 用诸如一个货运系统中的订舱和运输上下文之类的示例引入了这个模式。
- Microsoft 的微服务架构指南把限界上下文作为服务边界的起点，包括在它的 eShopOnContainers 参考应用程序中。
- Chris Richardson 的 microservices.io 目录把按子域进行的服务分解直接与 DDD 的限界上下文联系起来。
- 自包含系统以及许多模块化单体设计都把限界上下文用作它们的模块化单位。

## 相关模式

- [通用语言](../通用语言/)：其范围由一个限界上下文来界定的语言。
- [上下文映射](../上下文映射/)：上下文以及它们之间关系的地图。
- [防腐层](../防腐层/)：一条保护一个上下文免受外来模型影响的翻译边界。
- [共享内核](../共享内核/)：两个上下文之间一个有意的、小的重叠。
- [按子域分解](../按子域分解/)：使用子域和上下文来找到服务边界。
- [核心域](../核心域/)：其上下文最值得进行建模投资的子域。
- [模块化单体](../模块化单体/)：一个以上下文作为被强制执行的模块的可部署单元。
- [微服务架构](../微服务架构/)：一种上下文常常变成可独立部署的服务的风格。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，第 14 章“Maintaining Model Integrity”。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans，*Domain-Driven Design Reference: Definitions and Pattern Summaries*，Domain Language，2015 年。<https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 2 章“Domains, Subdomains, and Bounded Contexts”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon，*Domain-Driven Design Distilled*，Addison-Wesley，2016 年。<https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Martin Fowler，“BoundedContext”，martinfowler.com，2014 年。<https://martinfowler.com/bliki/BoundedContext.html>
- Vlad Khononov，*Learning Domain-Driven Design*，O'Reilly，2021 年。
- Microsoft，“Designing a DDD-oriented microservice”，.NET Microservices: Architecture for Containerized .NET Applications。<https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice>
- Chris Richardson，“Pattern: Decompose by subdomain”，microservices.io。<https://microservices.io/patterns/decomposition/decompose-by-subdomain.html>
- Wikipedia，“Domain-driven design”。<https://en.wikipedia.org/wiki/Domain-driven_design>
