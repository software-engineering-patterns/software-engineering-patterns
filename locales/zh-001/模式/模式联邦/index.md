---
title: 模式联邦
slug: 模式联邦
category: api-design
kind: pattern
summary: 让好几个团队各自拥有一个 GraphQL 模式的一个切片，并把这些切片组合成一个单一的图，由一个路由器像提供一个 API 那样把它提供给客户端。
aliases:
  - GraphQL 联邦
  - 联邦图
  - 超级图
  - GraphQL Federation
  - Federated Graph
  - Supergraph
tags:
  - graphql
  - microservices
  - api-composition
  - team-autonomy
related:
  - api-组合
  - api-网关
  - 网关聚合
  - 服务于前端的后端
  - api-优先设计
  - 限界上下文
  - 规范数据模型
  - 消费者驱动契约
---
# 模式联邦

## 概要

模式联邦把一个面向客户端的 [GraphQL](https://en.wikipedia.org/wiki/GraphQL) 模式拆分为子图，每一个子图都由拥有那些数据的团队拥有和部署。一个组合步骤把子图模式合并为一个单一的超级图，而一个路由器把每一个客户端查询规划到能够回答它的那些子图上。客户端看到的是一个连贯的图；团队保留他们自己的服务、发布周期和类型定义。

## 别名

GraphQL 联邦（GraphQL Federation）、联邦图（Federated Graph）、超级图（Supergraph）。“Apollo Federation”是最著名的规范和实现，而 GraphQL 基金会的组合模式（Composite Schemas）工作组正在对一个与厂商无关的版本进行标准化。

## 意图

在许多个独立拥有的服务之上给客户端一个单一的、统一的 API，同时让每一个服务团队定义并演进它最了解的那部分模式，包括其他团队也为之贡献字段的类型上的字段。

## 问题

设想一个已经迁移到微服务的网上商店。目录团队拥有产品，库存团队拥有库存水平和仓库，评价团队拥有评分，而订单团队拥有购物车和订单。移动应用的产品页面一次需要所有这些东西：名称、价格、最近仓库的库存、平均评分以及最近的三条评价。

第一个答案是在一切之前放一个 GraphQL 服务器，由一个“平台”团队拥有。那个服务器上的每一个字段都被手工连接到一次下游的 REST 调用。在一年之内，它就变成了一个瓶颈。评价团队想要添加一个 `helpfulVotes` 字段；他们向平台团队提交一个工单，然后等待两个冲刺。库存团队重命名了一个概念，而网关的解析器悄无声息地返回了 null。单一的模式文件有 4,000 行，六个团队都在编辑它，而它的拉取请求像积灰一样不断积累合并冲突。没有人能说出谁拥有 `Product.shippingEstimate`，因为它的解析器调用了三个服务。

显而易见的替代方案，即让每一个团队暴露它自己的 GraphQL 端点，把问题推给了客户端。应用现在要发出四个请求，按照产品标识符把结果拼接在一起，并在一个团队修改了其他团队所引用的一个类型时出问题。

你想要的是对客户端只有一个图，在它背后有许多个所有者，并且所有权的边界在模式本身中就是可见的。

## 背景与制约因素

- **客户端想要一个端点和一个类型系统。** 对应用来说，一个产品就是一样东西，即使有四个服务各自持有它的一部分。
- **团队想要自主权。** 每一个团队都应当能够添加字段、交付和回滚，而无需请求一个中央团队的许可。
- **所有权必须是显式的。** 当一个字段在凌晨 2 点出现异常时，值班工程师需要知道是哪一个服务在解析它。
- **类型跨越了服务边界。** 评价引用产品；订单引用产品和客户。一种幼稚的拆分要么会重复这些类型，要么会把服务紧密地耦合在一起。
- **组合可能会失败。** 两个团队可能以不同的方式定义同一个字段。你希望在持续集成中、而不是在生产环境中发现这一点。
- **查询规划是有成本的。** 路由器与子图之间的每一跳都会增加延迟，而一个粗心的模式会产生频繁交互的规划。
- **运维成熟度各不相同。** 联邦增加了一个路由器、一个模式注册表和组合检查。小型组织可能没有人手来运行它们。

## 解决方案

把模式看作各个部分的一个组合，而不是一个文件。每一个团队发布一个**子图**：一个普通的 GraphQL 服务，其模式用联邦指令进行了标注。关键的思想是**实体**，一种好几个子图都可以为之贡献字段的类型，通过一个键来标识。

在 Apollo Federation 2 中，一个子图用 `@key(fields: "sku")` 标记一个实体。目录子图定义了带有名称和价格的 `Product`。库存子图也声明了 `Product @key(fields: "sku")`，并添加了 `inStock` 和 `shippingEstimate`。两个子图都不导入对方的代码。每一个子图都实现一个**引用解析器**，在给定一个诸如 `{ sku: "SKU-123" }` 之类的键时，返回它自己对那个实体的表示。

参与者有：

- **子图**：一个由一个团队拥有的 GraphQL 服务，暴露它的类型以及它对共享实体的贡献。它回答特殊的 `_entities` 查询，这个查询接受一个键表示的列表，并返回匹配的对象。
- **实体**：一种带有一个键的类型，子图用这个键来引用和扩展同一个现实世界中的东西。
- **组合**：一个构建时的步骤，它把子图模式合并为一个**超级图模式**，检查它们是否一致（没有冲突的字段类型，每一个键都可以被解析，共享的值类型完全相同）。组合失败会阻止发布，就像一个编译错误那样。
- **模式注册表**：存储每一个已发布的子图模式和当前的超级图，针对真实的客户端流量运行组合检查和破坏性变化检查，并把最新的超级图交给路由器。
- **路由器**：客户端调用的单一端点。它解析一个查询，构建一个**查询计划**，说明哪一个子图以什么顺序解析哪些字段，以并行和顺序的获取来执行这个计划，并合并结果。

组合正是把联邦与单纯地代理请求区分开来的东西。因为路由器从超级图中确切地知道哪一个子图拥有每一个字段，所以它可以在没有任何手写胶水代码的情况下规划查询。添加一个字段是对一个子图的修改，通过注册表发布；路由器会获取到它，而不需要它自己进行一次部署。

## 结构

```mermaid
flowchart LR
    Client[Mobile or web client] -->|one GraphQL query| Router
    Registry[(Schema registry)] -->|supergraph schema| Router
    Router -->|fetch 1: product| Catalog[Catalog subgraph]
    Router -->|fetch 2: _entities by sku| Inventory[Inventory subgraph]
    Router -->|fetch 2: _entities by sku| Reviews[Reviews subgraph]
    Catalog -.->|publish subgraph schema| Registry
    Inventory -.->|publish subgraph schema| Registry
    Reviews -.->|publish subgraph schema| Registry
```

每一个子图在部署时把它的模式发布到注册表（虚线箭头）。注册表组合超级图，如果组合成功，就让它对路由器可用。在运行时，一个客户端向路由器发送一个查询。路由器从目录子图获取产品，然后并行地通过库存子图和评价子图的 `_entities` 字段把产品键发送给它们，并组装出一个单一的响应。客户端永远不会知道涉及了三个服务。

## 示例

两个子图共享 `Product` 实体。目录子图拥有核心的产品数据，包括重量。库存子图添加了库存信息和一个运送时间估计，并声明它需要重量来计算这个估计。

```typescript
// catalog-subgraph.ts
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { buildSubgraphSchema } from "@apollo/subgraph";
import gql from "graphql-tag";

interface ProductRecord {
  sku: string;
  name: string;
  priceCents: number;
  weightGrams: number;
}

const products = new Map<string, ProductRecord>([
  ["SKU-100", { sku: "SKU-100", name: "Trail Running Shoe", priceCents: 12_900, weightGrams: 640 }],
  ["SKU-200", { sku: "SKU-200", name: "Insulated Bottle", priceCents: 3_400, weightGrams: 410 }],
]);

const typeDefs = gql`
  extend schema
    @link(url: "https://specs.apollo.dev/federation/v2.3", import: ["@key"])

  type Product @key(fields: "sku") {
    sku: ID!
    name: String!
    priceCents: Int!
    weightGrams: Int!
  }

  type Query {
    product(sku: ID!): Product
    featuredProducts: [Product!]!
  }
`;

const resolvers = {
  Query: {
    product: (_: unknown, args: { sku: string }) => products.get(args.sku) ?? null,
    featuredProducts: () => [...products.values()],
  },
  Product: {
    // Called by the router when another subgraph hands us a Product key.
    __resolveReference: (ref: { sku: string }) => products.get(ref.sku) ?? null,
  },
};

const server = new ApolloServer({ schema: buildSubgraphSchema({ typeDefs, resolvers }) });
const { url } = await startStandaloneServer(server, { listen: { port: 4001 } });
console.log(`catalog subgraph ready at ${url}`);
```

库存子图从不导入目录代码。它按照键声明同一个实体，把 `weightGrams` 标记为 `@external`（由别处拥有），并使用 `@requires`，使路由器在请求库存子图给出估计之前先从目录子图获取重量。一个 [DataLoader](https://github.com/graphql/dataloader) 对查找进行批处理，所以一个包含 50 个产品的列表会变成一次仓库查询，而不是 50 次。

```typescript
// inventory-subgraph.ts
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { buildSubgraphSchema } from "@apollo/subgraph";
import DataLoader from "dataloader";
import gql from "graphql-tag";

interface StockLevel {
  sku: string;
  available: number;
  warehouse: string;
}

interface InventoryContext {
  stock: DataLoader<string, StockLevel | null>;
}

// Stand-in for a real warehouse database call that accepts many SKUs at once.
async function loadStockLevels(skus: readonly string[]): Promise<(StockLevel | null)[]> {
  const rows: StockLevel[] = [
    { sku: "SKU-100", available: 12, warehouse: "RNO-1" },
    { sku: "SKU-200", available: 0, warehouse: "CMH-2" },
  ];
  return skus.map((sku) => rows.find((row) => row.sku === sku) ?? null);
}

const typeDefs = gql`
  extend schema
    @link(url: "https://specs.apollo.dev/federation/v2.3", import: ["@key", "@external", "@requires"])

  type Product @key(fields: "sku") {
    sku: ID!
    weightGrams: Int! @external
    inStock: Boolean!
    shippingEstimate: ShippingEstimate! @requires(fields: "weightGrams")
  }

  type ShippingEstimate {
    costCents: Int!
    shipsFrom: String
  }
`;

type ProductRef = { sku: string; weightGrams?: number };

const resolvers = {
  Product: {
    __resolveReference: (ref: ProductRef) => ref,
    inStock: async (product: ProductRef, _: unknown, ctx: InventoryContext) =>
      ((await ctx.stock.load(product.sku))?.available ?? 0) > 0,
    shippingEstimate: async (product: ProductRef, _: unknown, ctx: InventoryContext) => {
      if (product.weightGrams === undefined) {
        throw new Error(`weightGrams missing for ${product.sku}; check @requires`);
      }
      const level = await ctx.stock.load(product.sku);
      const costCents = 499 + Math.ceil(product.weightGrams / 500) * 150;
      return { costCents, shipsFrom: level?.warehouse ?? null };
    },
  },
};

const server = new ApolloServer<InventoryContext>({ schema: buildSubgraphSchema({ typeDefs, resolvers }) });
const { url } = await startStandaloneServer(server, {
  listen: { port: 4002 },
  context: async () => ({ stock: new DataLoader(loadStockLevels) }), // one loader per request
});
console.log(`inventory subgraph ready at ${url}`);
```

在 CI 中，一个诸如 Apollo 的 Rover CLI 之类的工具把两个模式组合成 `supergraph.graphql`，并在它们不一致时让构建失败。在生产环境中，你通常会运行一个用那个文件进行配置的专用路由器二进制程序。对于一个小型的 Node.js 部署，网关库可以完成同样的工作：

```typescript
// router.ts
import { readFileSync } from "node:fs";
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { ApolloGateway } from "@apollo/gateway";

const gateway = new ApolloGateway({
  supergraphSdl: readFileSync(new URL("./supergraph.graphql", import.meta.url), "utf-8"),
});

const server = new ApolloServer({ gateway });
const { url } = await startStandaloneServer(server, { listen: { port: 4000 } });
console.log(`supergraph router ready at ${url}`);
```

现在一个客户端只问一个问题：

```graphql
query ProductPage {
  featuredProducts {
    name
    priceCents
    inStock
    shippingEstimate { costCents shipsFrom }
  }
}
```

路由器的计划有两个步骤。首先，它向目录子图请求 `featuredProducts { sku name priceCents weightGrams }`，即使客户端没有请求 `weightGrams` 也会获取它，因为 `@requires` 说明库存子图需要它。然后，它用诸如 `{ __typename: "Product", sku: "SKU-100", weightGrams: 640 }` 之类的表示向库存子图发送一个 `_entities` 请求，并按位置合并答案。两个团队都没有编写任何这样的编排代码。

## 何时使用

- 好几个团队拥有一个客户端体验背后的数据的不同部分，而一个中央的 GraphQL 团队已经变成了一个队列。
- 你的领域有一些实体，例如产品、客户或订单，它们的字段自然地分布在不同的服务中。
- 客户端能从一个单一的、有类型的图中受益：许多个前端、合作伙伴集成，或者快速变化的产品页面。
- 你已经在运行 GraphQL，并且需要扩展它的所有权，而不是它的吞吐量。
- 你已经准备好运行一个模式注册表，并让每一次子图部署都经过组合检查和破坏性变化检查的把关。

## 何时不使用

- 一个团队拥有整个 API。一个单一的 GraphQL 服务器（或者一个普通的 REST API）更简单、更快，也更容易调试。
- 你的客户端是少数几个直接相互调用的内部服务；联邦针对的是前端聚合，而不是服务对服务的调用。
- 每一个客户端都需要一种非常不同的形状，以及它自己的发布节奏。[服务于前端的后端](../服务于前端的后端/)给每一个客户端一个量身定制的 API，而不是一个共享的图。
- 图背后的服务没有共享的实体。如果没有任何东西跨越边界，一个把路径路由到各个单独 API 的[API 网关](../api-网关/)就足够了。
- 你无法在模式治理上进行投入。没有命名约定、审查和注册表检查，一个联邦图会比一个单一的模式更快地变得混乱而不一致。
- 延迟预算很紧张，而查询经常要串联经过好几个子图。每一个相互依赖的跳都会增加一次网络往返。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 为每一个客户端提供一个端点和一个类型系统 | 增加了一个需要运维的路由器、注册表和组合工具 |
| 团队独立地交付模式变化 | 跨团队的类型设计仍然需要协调和治理 |
| 每一个字段的所有权在超级图中都是显式的 | 查询计划可能会串联获取，每一跳都会增加延迟 |
| 组合在构建时捕获冲突 | 调试跨越好几个服务；分布式追踪变得必不可少 |
| 网关中没有手写的编排代码 | 除非每一个子图都进行批处理，否则实体解析器会招致 N+1 查找 |
| 客户端与服务的拆分方式隔离开来 | 授权和速率限制必须在各个子图之间一致地工作 |

核心矛盾在于团队自主与图的连贯性之间。联邦给了每一个团队扩展共享类型的自由，但一个由六个团队自由扩展的图，最终可能会有三种略有不同的“价格”概念，以及一个字段一个样的命名。联邦解决的是组合模式的机械性问题；它并不解决就图的含义达成一致的设计问题。把超级图当作一个产品，有它自己的设计审查、命名指南和所有者，并使用注册表让破坏性的变化在交付之前就变得可见。自主权是真实的，但它位于一份共享的契约之内。

## 实现要点

- **围绕稳定的键来设计实体。** 使用每一个拥有它的服务都已经有的标识符，例如一个 SKU 或一个订单号。复合键也可以工作，但每一个子图都必须能够廉价地解析它们。
- **对每一个引用解析器进行批处理。** 路由器在一次 `_entities` 调用中发送许多个表示。用一次数据存储查询来解析它们，就像示例中的 DataLoader 那样。
- **让 `@requires` 保持罕见。** 每一次使用都会在子图之间造成一个依赖，并在计划中增加一个顺序的步骤。如果一个计算字段需要大量另一个团队的数据，这个字段可能属于那个团队的子图。
- **针对真实的流量进行检查。** 一个好的注册表会把一个提议的子图模式与最近执行过的操作进行比较，所以移除一个没有人查询的字段会通过检查，而移除一个 iOS 应用正在使用的字段则会失败。这是[消费者驱动契约](../消费者驱动契约/)在 GraphQL 中的等价物。
- **在没有版本的情况下演进。** GraphQL API 通常避免 URL 层面的[API 版本控制](../api-版本控制/)。添加字段，用 `@deprecated` 标记旧的字段，观察使用量下降，然后移除它们。Federation 2 的 `@override` 让你可以把一个字段从一个子图移到另一个子图，而不会产生客户端可见的变化。
- **隐藏内部细节。** 对子图在规划时需要、但客户端不应当看到的字段使用 `@inaccessible`。
- **传播请求头和追踪信息。** 把认证上下文和追踪标识符从路由器转发给每一个子图，并在延迟激增时查看查询计划。
- **了解较早的变体。** 模式拼接（schema stitching）在一个拥有胶水代码的网关处合并远程模式。它可以工作，但网关团队会变成联邦本来要消除的那个瓶颈。

## 已知应用

- Apollo Federation，以 Apollo GraphOS 作为注册表、以 Apollo Router 作为基于 Rust 的路由器，是参考实现，也是这里所使用的指令的来源。
- Netflix 把它的制片和消费者 API 迁移到了一个联邦 GraphQL 架构上，并在它的技术博客上公开描述了这次迁移。
- 开源的替代方案实现了 Apollo Federation 子图规范，包括 The Guild 的 Hive Gateway 和 WunderGraph Cosmo。
- 大多数服务器技术栈都有子图库，包括用于 Java 和 Kotlin 的 Netflix DGS、用于 .NET 的 Hot Chocolate，以及用于 Python 的 Strawberry。

## 相关模式

- [API 组合](../api-组合/)：手写的版本，由一个组合器服务调用好几个服务并连接结果；联邦则从模式而不是代码中派生出组合。
- [API 网关](../api-网关/)：一个进行路由、认证和限流的单一入口点；一个联邦路由器是一个还会规划查询的专门化网关。
- [网关聚合](../网关聚合/)：在网关处把好几个后端调用合并为一个，通常是按端点而不是按字段进行。
- [服务于前端的后端](../服务于前端的后端/)：每一种客户端类型一个量身定制的 API；当客户端之间的差异多于共性时，它常常更合适。
- [API 优先设计](../api-优先设计/)：当子图模式在编写解析器之前就经过了设计和审查时，联邦的效果最好。
- [限界上下文](../限界上下文/)：子图的边界应当遵循限界上下文，使每一个团队贡献它的上下文所拥有的字段。
- [规范数据模型](../规范数据模型/)：一个由中央拥有的、单一的企业级模型；联邦共享实体的身份，却让每一个上下文拥有它自己的字段。
- [消费者驱动契约](../消费者驱动契约/)：针对客户端操作的注册表检查在一个联邦图中扮演着同样的角色。

## 参考文献与延伸阅读

- Apollo Graph Inc.，“Introduction to Apollo Federation”，Apollo 文档。<https://www.apollographql.com/docs/graphos/schema-design/federated-schemas/federation>
- Apollo Graph Inc.，“Apollo Federation subgraph specification”，Apollo 文档。<https://www.apollographql.com/docs/graphos/schema-design/federated-schemas/reference/subgraph-spec>
- GraphQL Foundation，*GraphQL Specification*，2021 年 10 月版。<https://spec.graphql.org/October2021/>
- GraphQL Foundation，组合模式（Composite Schemas）工作组，GitHub 上的规范仓库。<https://github.com/graphql/composite-schemas-spec>
- Apollo Graph Inc.，*Principled GraphQL*。<https://principledgraphql.com/>
- Marc-André Giroux，*Production Ready GraphQL*，自行出版，2020 年。
- Netflix 技术博客，“How Netflix Scales its API with GraphQL Federation (Part 1)”，2020 年。
- Chris Richardson，“Pattern: API Composition”，microservices.io。<https://microservices.io/patterns/data/api-composition.html>
- Sam Newman，*Building Microservices*，第 2 版，O'Reilly Media，2021 年。
- Wikipedia，“GraphQL”。<https://en.wikipedia.org/wiki/GraphQL>
