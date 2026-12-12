---
title: 按业务能力分解
slug: 按业务能力分解
category: microservices
kind: pattern
summary: 围绕组织的业务能力划定服务边界，使每一个服务拥有业务所做的一件稳定的事情。
aliases:
  - 基于能力的分解
  - 业务能力对齐
  - Capability-Based Decomposition
  - Business Capability Alignment
tags:
  - microservices
  - decomposition
  - architecture
  - business-architecture
related:
  - 按子域分解
  - 每团队一个服务
  - 微服务架构
  - 每服务一个数据库
  - 康威定律
  - 模块化单体
  - 绞杀者无花果应用
  - 分布式单体
---
# 按业务能力分解

## 概要

按业务能力分解意味着你通过询问“这个业务做什么？”而不是“这段代码做什么？”来找出服务。每一个服务实现一项业务能力，例如订单管理、库存或支付，并拥有它的数据和行为。因为能力的变化远远少于流程、组织架构图或技术，所以由此得到的边界往往能保持不变。

## 别名

基于能力的分解（capability-based decomposition）、业务能力对齐（business capability alignment）。Lewis 和 Fowler 在他们 2014 年对微服务的描述中，把同样的思想描述为“围绕业务能力进行组织”（organized around business capabilities）。

## 意图

通过从业务能力模型中推导出服务边界，给一个[微服务架构](../微服务架构/)稳定的、内聚的、松耦合的服务边界，使大多数业务变更都落在由一个团队拥有的一个服务之内。

## 问题

一家在线零售商有一个 600,000 行的单体，并希望把它拆分为微服务。第一个提议来自代码库：一个“数据库服务”、一个“通知服务”、一个“校验服务”和一个“UI 服务”。每一个都是一个技术层。现在，交付一个像“让客户选择一个配送时间段”这样简单的功能，就需要改动 UI 服务、校验服务、数据库服务，可能还有通知服务，要在四个团队之间进行协调，并一起发布。架构变成了分布式的，但每一次变更仍然会触及所有东西。那就是一个[分布式单体](../分布式单体/)。

第二个提议来自当前的流程：结账流程中的每一步一个服务。这看起来是面向业务的，但流程在不断地变化。当零售商增加了线上下单、门店自提时，“配送步骤服务”就不再有意义了，而职责会在那些从来没有被设计为共享它们的服务之间被重新分配。

你需要的是遵循业务中某个很少变化的东西的边界，使每一个服务都只关乎一件事，因一组原因而变化，并且可以由一个团队拥有。

## 背景与制约因素

- **内聚性。** 一起变化的东西应当放在一起，这就是应用于服务的[共同闭包原则](../共同闭包原则/)。
- **松耦合。** 每一个服务都应当能够在不与其他服务协调的情况下变更和部署。
- **稳定性。** 一旦边界有了它们自己的数据库、API 和团队，移动它们的代价就很高。
- **团队所有权。** 服务应当小到一个团队可以完全理解，而团队结构往往会映射系统结构（[康威定律](../康威定律/)）。
- **业务对齐。** 产品经理和工程师应当能够谈论同样的单元。
- **数据所有权。** 每一个服务都需要对“谁是这些数据的事实来源？”有一个清晰的答案。

## 解决方案

对组织的[业务能力](https://en.wikipedia.org/wiki/Capability_management_in_business)进行建模，并为每一项能力创建一个服务。一项业务能力是一个企业为了创造价值而做的某件事：它做什么，而不是它如何做或者由谁来做。能力通常以名词或名词短语来命名：“商品目录管理”、“库存管理”、“订单管理”、“支付处理”、“货运配送”、“客户支持”。

能力构成一个层次结构。“供应商管理”可以分解为“供应商入驻”、“采购下单”和“供应商开票”。你挑选能够给出合理规模的服务的那一层，常常是第二层或第三层，并且如果一项能力增长得太大，以至于一个团队无法承担，你可以在之后自由地拆分它。

参与者有：

- **能力地图**：一个关于业务做什么的层次化模型，与业务利益相关者一起构建。它是一个[业务架构](https://en.wikipedia.org/wiki/Business_architecture)工件，独立于软件。
- **服务**：实现一项能力（或一项子能力）。它按照[每服务一个数据库](../每服务一个数据库/)在它自己的存储中拥有这项能力的数据，并暴露一个由这项能力塑造的 API。
- **团队**：端到端地拥有一个或多个与能力对齐的服务。
- **协作**：跨越能力的业务流程，被实现为服务之间的 API 调用、事件或 saga。

关键的转变在于，一个诸如“下订单”之类的业务流程不再是一个服务。它变成了订单、库存、支付和运输服务之间的一次协作，每一个服务完成它自己的那一部分。

## 结构

```mermaid
flowchart TB
    subgraph Map[Business capability map]
        C1[Product Catalog Management]
        C2[Inventory Management]
        C3[Order Management]
        C4[Payment Processing]
        C5[Shipment Delivery]
    end
    C1 --> S1[Catalog service]
    C2 --> S2[Inventory service]
    C3 --> S3[Order service]
    C4 --> S4[Payment service]
    C5 --> S5[Shipping service]
    S3 -- reserve stock --> S2
    S3 -- authorize payment --> S4
    S3 -- OrderPlaced event --> S5
```

能力地图首先出现，并且独立于软件而存在。在所选择的层级上，每一项能力都映射到一个拥有其数据的服务。诸如下订单之类的跨能力流程表现为服务之间的箭头：订单服务进行协调，而库存、支付和运输服务各自对它们自己的数据作出它们自己的决策。

## 示例

分解是一项设计活动，但你可以把它的结果编码下来，并让它保持诚实。下面的 TypeScript 描述了能力地图，声明了哪个服务实现了哪项能力，并在持续集成中检查两条规则：每一项能力都恰好有一个拥有它的服务，并且没有任何服务会深入到另一项能力的数据中。然后，它展示了从这次分解中得出的服务契约。

```typescript
type CapabilityId =
  | "catalog" | "inventory" | "orders" | "payments" | "shipping";

interface Capability {
  id: CapabilityId;
  name: string;
  owns: readonly string[]; // business entities this capability is the source of truth for
}

interface ServiceDeclaration {
  name: string;
  implements: readonly CapabilityId[];
  readsTablesOf: readonly CapabilityId[]; // detected by a schema-access scan
}

const capabilities: readonly Capability[] = [
  { id: "catalog", name: "Product Catalog Management", owns: ["Product", "Category"] },
  { id: "inventory", name: "Inventory Management", owns: ["StockLevel", "Reservation"] },
  { id: "orders", name: "Order Management", owns: ["Order", "OrderLine"] },
  { id: "payments", name: "Payment Processing", owns: ["Payment", "Refund"] },
  { id: "shipping", name: "Shipment Delivery", owns: ["Shipment", "Parcel"] },
];

export function checkDecomposition(
  caps: readonly Capability[],
  services: readonly ServiceDeclaration[],
): string[] {
  const problems: string[] = [];
  for (const cap of caps) {
    const owners = services.filter((s) => s.implements.includes(cap.id));
    if (owners.length !== 1) {
      problems.push(`${cap.name} is implemented by ${owners.length} services`);
    }
  }
  for (const service of services) {
    if (service.implements.length > 1) {
      problems.push(`${service.name} spans ${service.implements.join(", ")}; consider splitting`);
    }
    for (const foreign of service.readsTablesOf) {
      if (!service.implements.includes(foreign)) {
        problems.push(`${service.name} reads ${foreign} data directly; call its API instead`);
      }
    }
  }
  return problems;
}

// Contracts that follow from the decomposition: each speaks its own capability's language.
export interface InventoryApi {
  reserve(orderId: string, lines: { sku: string; quantity: number }[]): Promise<
    { status: "reserved"; reservationId: string } | { status: "insufficient"; skus: string[] }
  >;
  release(reservationId: string): Promise<void>;
}

export interface PaymentApi {
  authorize(orderId: string, amountCents: number, currency: string): Promise<
    { status: "authorized"; paymentId: string } | { status: "declined"; reason: string }
  >;
}

export class PlaceOrderHandler {
  constructor(
    private readonly inventory: InventoryApi,
    private readonly payments: PaymentApi,
    private readonly orders: { save(order: { id: string; status: string }): Promise<void> },
  ) {}

  async handle(orderId: string, lines: { sku: string; quantity: number }[], totalCents: number) {
    const stock = await this.inventory.reserve(orderId, lines);
    if (stock.status === "insufficient") return { ok: false, reason: `out of stock: ${stock.skus}` };

    const payment = await this.payments.authorize(orderId, totalCents, "USD");
    if (payment.status === "declined") {
      await this.inventory.release(stock.reservationId); // compensate
      return { ok: false, reason: payment.reason };
    }
    await this.orders.save({ id: orderId, status: "placed" });
    return { ok: true };
  }
}

// In CI:
const problems = checkDecomposition(capabilities, [
  { name: "catalog-service", implements: ["catalog"], readsTablesOf: ["catalog"] },
  { name: "inventory-service", implements: ["inventory"], readsTablesOf: ["inventory"] },
  { name: "order-service", implements: ["orders"], readsTablesOf: ["orders", "inventory"] },
  { name: "payment-service", implements: ["payments"], readsTablesOf: ["payments"] },
  { name: "shipping-service", implements: ["shipping"], readsTablesOf: ["shipping"] },
]);
if (problems.length > 0) throw new Error(problems.join("\n"));
// Fails: "order-service reads inventory data directly; call its API instead"
```

订单服务拥有订单，而不拥有其他任何东西。为了检查库存，它通过库存能力的 API 调用它，而这项检查会捕捉到直接读取库存表的捷径，这正是能力边界悄无声息地受到侵蚀的方式。下订单的逻辑是一次协作，在支付失败时带有一个补偿动作。对于更长的流程，这种协作会成长为一个[Saga 模式](../saga-模式/)。

## 何时使用

- 你正在设计一个新的微服务架构，或者拆分一个单体，并且需要一个站得住脚的服务边界初步划分。
- 组织已经有、或者能够很快产出一份业务能力地图（这在有业务架构实践的企业中很常见）。
- 你希望服务和团队与业务利益相关者的思考方式保持一致，使产品讨论能够映射到服务上。
- 业务流程经常变化，而你希望边界能够在流程的重新设计中存续下来。
- 好几个团队需要以最少的协调并行地工作。

## 何时不使用

- 业务还很年轻，仍在探索它要做什么。能力还不稳定；从一个[模块化单体](../模块化单体/)开始，之后再提取服务。
- 系统小到一个团队就能承担。为六位工程师把五项能力拆分为五个服务，主要换来的是运维开销。
- 领域的难点在于一个跨越能力名称的复杂模型，例如在各处都被使用的定价规则。专注于模型和语言的[按子域分解](../按子域分解/)会更合适。
- 能力地图是由一位顾问产出的，而业务中没有人认得它。一张不反映现实的地图给你的是贴着看起来很正式的标签的任意边界。
- 你出于技术原因需要边界（一个硬件集成、一个隔离的安全区域）。那些是正当的，但它们不是能力。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 边界是稳定的，因为能力变化得很慢 | 构建一张好的能力地图需要时间以及业务的参与 |
| 服务是内聚的：大多数变更都落在一个服务中 | 能力名称可能隐藏着非常不同的内部模型；一项能力可能仍然需要拆分 |
| 自然地映射到团队所有权以及业务讨论上 | 业务流程跨越服务，所以你需要 saga、事件和精心的 API 设计 |
| 鼓励每一个服务拥有它的数据 | 有些数据（客户、商品）几乎被每一项能力引用，这会诱使团队共享它 |
| 比基于流程的拆分更能在重组和流程重新设计中存续下来 | 选择能力层次结构中正确的层级是一个没有公式的判断 |

核心矛盾在于稳定性与保真度之间。能力之所以是稳定的，是因为它们是抽象的：只要业务还在销售东西，“订单管理”就会存在。同样的抽象也可能隐藏了有趣的部分。两项能力可能共享一个如此复杂的模型，以至于拆分它们会让每一次变更都变成一次分布式的变更，而一项能力也可能隐藏着两个非常不同的模型。用能力地图进行初步划分，然后用真实的变更历史和领域模型检验每一条边界，并进行调整。

## 实现要点

- **与业务一起构建地图。** 与产品负责人和运营人员一起举办的能力研讨会，胜过单由架构师绘制的地图。
- **按“做什么”而不是“怎么做”来命名能力。** 是“支付处理”，而不是“Stripe 集成”。是“货运配送”，而不是“仓库批处理作业”。
- **从粗粒度开始。** 先挑选层次结构中较高的那一层。之后拆分一个服务，比合并两个数据已经出现分歧的服务更容易。
- **给每一个实体指定一个拥有者。** 当两项能力都声称拥有同一个实体时，它们通常用它来指代不同的东西（目录中的一件商品与库存中的一个库存单位）。给每一项能力它自己的模型，并且只共享标识符。
- **挖掘你的变更历史。** 在同样的提交中一起变化的文件和表属于同一个服务。使用版本控制数据来验证提议的拆分。
- **增量地提取。** 使用[绞杀者无花果应用](../绞杀者无花果应用/)的方法，一次一项能力地从单体中移出。
- **留意频繁交互的边界。** 如果两个服务几乎在每一个请求上都相互调用，那么边界很可能放错了地方。

## 已知应用

- Amazon 从一个单体的零售应用程序转向由小团队拥有的服务，这一被充分记录的转变被广泛地引用为与能力对齐的服务的典型例子。
- Lewis 和 Fowler 2014 年关于微服务的文章把“围绕业务能力进行组织”列为一个决定性的特征，并用它来解释团队结构。
- Chris Richardson 在 *Microservices Patterns* 中的 FTGO（Food to Go）参考应用程序，从一次业务能力分析中推导出了它的订单、厨房、配送和会计服务。
- 诸如 Business Architecture Guild 的 BIZBOK 指南和 The Open Group 的 TOGAF 之类的业务架构框架，把能力地图当作一个核心工件，这让它们在许多企业中成为服务设计可用的输入。

## 相关模式

- [按子域分解](../按子域分解/)：领域驱动设计的替代方案。它从领域模型和语言而不是一张能力地图开始；两者常常产生相似的边界，并且最好一起使用。
- [每团队一个服务](../每团队一个服务/)：把每一个与能力对齐的服务分配给一个团队。
- [每服务一个数据库](../每服务一个数据库/)：给每一项能力它自己的数据，这正是让边界变得真实的东西。
- [康威定律](../康威定律/)：解释了为什么团队结构和服务边界必须一致。
- [模块化单体](../模块化单体/)：同样的能力边界，作为一个可部署单元之内的模块来强制执行。
- [绞杀者无花果应用](../绞杀者无花果应用/)：从一个现有的系统中提取能力的通常方式。
- [分布式单体](../分布式单体/)：当边界改为遵循技术层时你会得到的反模式。
- [Saga 模式](../saga-模式/)：实现跨越能力服务的业务流程。

## 参考文献与延伸阅读

- Chris Richardson，*Microservices Patterns*，Manning，2018 年，第 2 章“Decomposition strategies”。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Decompose by business capability”，microservices.io。<https://microservices.io/patterns/decomposition/decompose-by-business-capability.html>
- James Lewis 和 Martin Fowler，“Microservices”，martinfowler.com，2014 年。<https://martinfowler.com/articles/microservices.html>
- Zhamak Dehghani，“How to break a Monolith into Microservices”，martinfowler.com，2018 年。<https://martinfowler.com/articles/break-monolith-into-microservices.html>
- Sam Newman，*Building Microservices*，第 2 版，O'Reilly，2021 年。
- Ulrich Homann，“A Business-Oriented Foundation for Service Orientation”，Microsoft，2006 年。
- Microsoft，“Using domain analysis to model microservices”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Wikipedia，“Capability management in business”。<https://en.wikipedia.org/wiki/Capability_management_in_business>
- Wikipedia，“Business architecture”。<https://en.wikipedia.org/wiki/Business_architecture>
