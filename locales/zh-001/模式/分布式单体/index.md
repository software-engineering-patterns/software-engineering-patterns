---
title: 分布式单体
slug: 分布式单体
category: anti-patterns
kind: anti-pattern
summary: 一个被拆分为独立部署的服务的系统，而这些服务仍然耦合得如此紧密，以至于它们必须被一起修改、一起测试、一起发布。
aliases:
  - 分布式单体
  - 微石
  - Microlith
tags:
  - microservices
  - distributed-systems
  - coupling
  - architecture
  - deployment
related:
  - 微服务架构
  - 模块化单体
  - 共享数据库
  - 每服务一个数据库
  - 纳米服务
  - 限界上下文
  - 消费者驱动契约
  - 绞杀者无花果应用
---
# 分布式单体

## 概要

分布式单体是一个拥有微服务的部署拓扑和单体的耦合程度的系统。有许多服务，每一个都在它自己的代码仓库和容器之中，但一个典型的功能仍然要触及其中的五个，它们共享一个数据库或一个领域模型库，它们以很长的链条同步地相互调用，并且必须按照一个协调好的顺序进行部署。你付出了一个分布式系统的每一项成本（网络故障、延迟、局部故障、运维开销），却没有得到任何主要的好处，即能够独立地修改和发布某一部分。

## 别名

微石（Microlith，非正式）。Sam Newman 在 *Monolith to Microservices* 和 *Building Microservices* 中详细讨论了分布式单体，把它描述为一个由多个服务组成、而整个系统必须一起部署的系统。Chris Richardson 在 microservices.io 上的微服务模式语言，通过诸如每服务一个数据库和 Saga 之类的模式来处理同一个问题。它与[纳米服务](../纳米服务/)不同，后者关乎的是太小的服务；分布式单体可以有任何大小的服务，它是由耦合而不是粒度来定义的。

## 症状

- **步调一致的发布。** 一列“发布列车”把许多服务一起部署，常常按照一本运维手册中写明的特定顺序。单独部署一个服务被认为是有风险的，或者是被禁止的。
- **功能跨越许多服务。** 给结账页面添加一个字段，需要向 Web 应用、订单服务、定价服务和共享模型库提交拉取请求。
- **一个共享的数据库。** 好几个服务读写同样的表。一次模式迁移需要每一个所有者都同意。这是在本打算使用[每服务一个数据库](../每服务一个数据库/)的地方，使用了[共享数据库](../共享数据库/)集成风格。
- **一个共享的领域库。** 一个每个服务都会导入的、带有 `Order`、`Customer` 和 `Product` 类的 `@company/models` 包。升级它会迫使每一个服务重新构建并重新部署。
- **很长的同步调用链。** 一个用户请求依次扇出到六个服务。如果其中任何一个很慢或宕机了，这个请求就会失败。可用性是相乘的：六个各自 99.9% 的服务，给这条链带来的可用性最多只有大约 99.4%。
- **把端到端测试环境作为关卡。** 在完整的集成环境（其中每一个服务都处于正确的版本）通过一个漫长的测试套件之前，什么都不能发布。
- **啰嗦的接口。** 服务之间一次一个调用地相互索要单个字段，这是一个单一的内聚概念被拆分到一个服务边界两侧的迹象。参见[频繁 I/O](../频繁-i-o/)。
- **故障会连锁扩散。** 一个服务失败会让系统的大部分瘫痪，因为一切都同步地依赖于它。

## 成因

- **按技术层次进行拆分。** 名为“数据服务”、“业务逻辑服务”和“API 服务”的服务把每一个功能都切成了水平的薄片，所以每一个功能都要触及它们全部。
- **按实体而不是按能力进行拆分。** 一个 `customer-service`、`product-service` 和 `order-service`，每一个都拥有一张表，并暴露 CRUD（创建、读取、更新、删除）端点。每一个业务流程都需要它们全部。边界应当遵循[限界上下文](../限界上下文/)和业务能力。
- **过早地进行分解。** 团队在理解领域之前就从微服务开始，然后在移动边界的成本最高的时候才发现边界是错的。Fowler 的“MonolithFirst”正是出于这个原因主张从一个单体开始。
- **保留了数据库。** 代码被拆分了，但数据没有，因为理清模式是最难的部分。服务仍然通过表耦合在一起。
- **为了避免重复而共享代码。** 一个共享的领域类型库感觉像是好的工程实践，但它把每一个服务都耦合到了同一个发布节奏上。在服务之间，一些重复比共享的耦合更便宜。
- **默认同步的集成。** 远程调用被写得就像是本地函数调用一样，忽视了[分布式计算的谬误](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing)。
- **组织结构。** 根据[康威定律](https://en.wikipedia.org/wiki/Conway%27s_law)，如果一个团队拥有所有的服务，或者团队是按层次组织的，那么服务就会反映出这一点，并保持纠缠在一起。

## 后果

- **比它所取代的单体更糟糕。** 一个单体在内存中调用函数，并可以使用一个事务。一个分布式单体通过网络进行同样的调用，带有序列化、超时、重试，并且没有共享的事务，却仍然要一起发布所有东西。
- **更慢的交付。** 协调的发布、跨团队的拉取请求以及集成环境，给每一次修改都增加了前置时间。能够独立地部署小的修改，这是 Forsgren、Humble 和 Kim 把它与高交付绩效联系在一起的因素之一，而它已经消失了。
- **更低的可用性。** 每一次同步的跳转都增加了一个故障点。如果不仔细地使用[超时](../超时/)、[重试](../重试/)和[断路器](../断路器/)，一个缓慢的依赖就会让一切停滞。
- **数据一致性问题。** 跨越多个服务的业务事务需要[Saga 模式](../saga-模式/)或补偿逻辑，但处于分布式单体中的团队常常会退而使用分布式事务，或者忽视局部故障。
- **高昂的运维成本。** 许多可部署单元、流水线、仪表盘和值班轮换，却是为了一个表现得像一个单元的系统。
- **难以逆转。** 把服务重新合并起来在政治上和技术上都很困难，所以这种架构往往会持续存在下去。

## 示例

一家网上杂货店按实体拆分了它的单体。下面是订单服务的结账处理程序。所有的服务都从一个共享的包中导入类型，并同步地相互调用。

```typescript
// Shared across every service, versioned together: "@grocer/models"
export interface Product { id: string; name: string; priceCents: number; taxCategory: "food" | "alcohol" | "general" }
export interface Customer { id: string; tier: "standard" | "plus"; region: string; creditHold: boolean }

// order-service/src/checkout.ts
interface CartLine { productId: string; qty: number }

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} failed with ${res.status}`);
  return (await res.json()) as T;
}

export async function checkout(customerId: string, lines: CartLine[]): Promise<{ orderId: string; totalCents: number }> {
  const customer = await getJson<Customer>(`http://customer-service/customers/${customerId}`);
  if (customer.creditHold) throw new Error("Customer on credit hold");

  let total = 0;
  for (const line of lines) {
    // One call per line, then another per line for tax.
    const product = await getJson<Product>(`http://product-service/products/${line.productId}`);
    const stock = await getJson<{ available: number }>(`http://inventory-service/stock/${line.productId}`);
    if (stock.available < line.qty) throw new Error(`Out of stock: ${product.name}`);
    const tax = await getJson<{ cents: number }>(
      `http://tax-service/tax?category=${product.taxCategory}&region=${customer.region}&amount=${product.priceCents * line.qty}`,
    );
    total += product.priceCents * line.qty + tax.cents;
  }

  // Inventory reservation, payment, and order creation: three services, no shared transaction.
  const res = await fetch("http://inventory-service/reservations", { method: "POST", body: JSON.stringify(lines) });
  if (!res.ok) throw new Error("Reservation failed");
  const payment = await fetch("http://payment-service/charges", { method: "POST", body: JSON.stringify({ customerId, total }) });
  if (!payment.ok) throw new Error("Payment failed"); // reservation is now orphaned
  const order = await getJson<{ orderId: string }>(`http://order-db-service/orders?customer=${customerId}&total=${total}`);
  return { orderId: order.orderId, totalCents: total };
}
```

数一数这些耦合。一个有十行商品的购物车会发出三十多次顺序的网络调用。如果税费服务很慢，结账就会很慢；如果它宕机了，结账就会宕机。添加一个诸如 `"tobacco"` 之类的 `taxCategory` 值，意味着要修改 `@grocer/models`，然后以正确的顺序重新构建并重新部署每一个导入它的服务，因为较旧的服务会拒绝这个新的值。一次支付失败会让库存处于被预留的状态，而没有人去释放它。而且不运行另外五个服务，就无法测试订单服务。每一个服务都有它自己的代码仓库和流水线，然而这个系统只能作为一个整体来修改。

## 重构后的方案

目标是独立的可部署性：任何一个服务都可以在不与其他服务协调的情况下被修改和发布。要达到那里，通常意味着要重新划定一些边界，并改变服务的集成方式，而不是添加基础设施。

1. **围绕业务能力划定边界**，而不是围绕实体或层次。结账（为一个购物车定价、收取付款、创建订单）是一项能力。税费规则和产品价格是结账所需要的数据；它们并不需要是实时的调用。
2. **给每一个服务它自己的数据**，遵循[每服务一个数据库](../每服务一个数据库/)。其他服务通过 API 或事件获取数据，永远不要通过共享的表。
3. **用事件复制参考数据。** 订单服务不再为每一个价格去询问 product-service，而是保留一份本地的、只读的副本，并根据 `ProductPriceChanged` 事件进行更新（[事件携带状态转移](../事件携带状态转移/)）。
4. **对于任何不需要立即得到答复的事情，优先采用异步集成**，并用一个[Saga 模式](../saga-模式/)来协调多步骤的业务事务，通过一个[事务发件箱](../事务发件箱/)可靠地发布事件。
5. **用带版本的契约取代共享的模型库。** 每一个服务都拥有它的 API 和事件的形态。使用者作为一个[容错读取者](../容错读取者/)只解析它们所需要的东西，而[消费者驱动契约](../消费者驱动契约/)在没有端到端环境的情况下测试兼容性。

```typescript
// order-service/src/catalog-projection.ts
// Local copy of the product data checkout needs, kept fresh from events.
interface PriceEntry { priceCents: number; taxRateBasisPoints: number; version: number }

// The order service's own reading of the event; unknown fields are ignored.
type ProductPriceChanged = {
  type: "ProductPriceChanged";
  productId: string;
  priceCents: number;
  taxRateBasisPoints: number;
  version: number;
};

export class CatalogProjection {
  private readonly prices = new Map<string, PriceEntry>();

  apply(event: ProductPriceChanged): void {
    const current = this.prices.get(event.productId);
    if (current && current.version >= event.version) return; // idempotent and order-tolerant
    this.prices.set(event.productId, { priceCents: event.priceCents, taxRateBasisPoints: event.taxRateBasisPoints, version: event.version });
  }

  priceOf(productId: string): PriceEntry | undefined {
    return this.prices.get(productId);
  }
}

// order-service/src/checkout.ts
interface CartLine { productId: string; qty: number }
interface OrderPlaced { type: "OrderPlaced"; orderId: string; customerId: string; lines: CartLine[]; totalCents: number }
interface OrderStore {
  // Saves the order and the outgoing event in one local transaction (transactional outbox).
  saveWithEvent(order: { id: string; customerId: string; lines: CartLine[]; totalCents: number; status: "pending" }, event: OrderPlaced): Promise<void>;
}

export class Checkout {
  constructor(private readonly catalog: CatalogProjection, private readonly store: OrderStore) {}

  async place(customerId: string, lines: CartLine[]): Promise<{ orderId: string; totalCents: number }> {
    let total = 0;
    for (const line of lines) {
      const price = this.catalog.priceOf(line.productId);
      if (!price) throw new Error(`Unknown product ${line.productId}`);
      const net = price.priceCents * line.qty;
      total += net + Math.round((net * price.taxRateBasisPoints) / 10_000);
    }
    const orderId = crypto.randomUUID();
    await this.store.saveWithEvent(
      { id: orderId, customerId, lines, totalCents: total, status: "pending" },
      { type: "OrderPlaced", orderId, customerId, lines, totalCents: total },
    );
    // Inventory and payment react to OrderPlaced; a saga marks the order confirmed or canceled.
    return { orderId, totalCents: total };
  }
}

// Usage
const catalog = new CatalogProjection();
catalog.apply({ type: "ProductPriceChanged", productId: "oat-milk-1l", priceCents: 289, taxRateBasisPoints: 0, version: 7 });
catalog.apply({ type: "ProductPriceChanged", productId: "wine-750ml", priceCents: 1_499, taxRateBasisPoints: 1_000, version: 3 });
declare const store: OrderStore;
const result = await new Checkout(catalog, store).place("c-204", [
  { productId: "oat-milk-1l", qty: 2 },
  { productId: "wine-750ml", qty: 1 },
]);
console.log(result.totalCents); // 578 + 1499 + 150 = 2227
```

现在，结账不再对其他服务进行任何同步调用。当产品、库存和支付服务宕机时，它仍然能够工作，而那些服务在恢复后会根据事件赶上进度。税率作为数据随着价格一起到达，所以税务团队可以在他们的服务中修改规则并发布新的值，而无需一次协调的发布。每一个服务都为它所读取的事件定义自己的类型，所以给 `ProductPriceChanged` 添加一个字段不会破坏任何人。先把订单作为 `pending` 接受下来、之后再进行确认，是一个带有用户可见后果的真实产品决定；要与业务部门一起作出这个决定，而不仅仅是在代码中作出。

有时候，诚实的修复方向恰恰相反：把那些总是一起变化的服务重新合并为一个，或者退回到一个带有强大内部边界的[模块化单体](../模块化单体/)，然后再用[绞杀者无花果应用](../绞杀者无花果应用/)方法沿着经过验证的接缝提取服务。更少的、边界良好的服务胜过许多纠缠在一起的服务。

## 何时使用

一个耦合的多服务系统偶尔是一个合理的、临时性的状态：

- **处于从单体迁移的中途。** 在绞杀一个单体的过程中，早期被提取出来的服务可能仍然共享一个数据库，或者需要协调的发布。作为一个步骤，这是可以接受的，前提是每一步都在减少耦合，并且最终状态是经过规划的。
- **扩展或隔离一条热点路径。** 把同一个代码库部署为独立扩展的进程（例如，一个 Web 层和一个工作者层），是一种正当的单体部署模式，而不是一次失败的微服务设计，只要没有人假装这些部分是独立的。
- **监管或安全方面的隔离**，它要求使用独立的进程，而独立的可部署性从来就不是一个目标，并且团队拥有所有的部分。

## 何时不使用

- **当采用微服务的原因是独立交付时。** 如果服务必须一起发布，这个架构就没有实现它的主要目的；要么解耦，要么合并。
- **当一个小团队拥有每一个服务时。** 许多可部署单元的协调成本超过了任何好处；一个[模块化单体](../模块化单体/)更简单。
- **当服务共享表时。** 共享的模式是服务之间所能存在的最强的耦合；给数据一个唯一的所有者。
- **当请求路径要通过许多服务串联同步调用时。** 可用性和延迟会以相乘的方式下降。
- **当一个共享的领域模型库对于每一个服务都是强制性的时。** 用针对每个服务的契约和容错读取者取代它。

## 相关模式

- [微服务架构](../微服务架构/)：本来打算采用的设计；分布式单体是没有独立性的微服务。
- [模块化单体](../模块化单体/)：健康的替代方案，它保留了模块化的边界而没有网络成本，也是一个很好的起点。
- [共享数据库](../共享数据库/)：最常把一个分布式单体捆绑在一起的集成风格。
- [每服务一个数据库](../每服务一个数据库/)：消除最强耦合的数据所有权规则。
- [纳米服务](../纳米服务/)：拆分得过细的相关失败；常常是啰嗦的、耦合的服务的一个成因，但它是由大小而不是耦合来定义的。
- [限界上下文](../限界上下文/)：领域驱动设计中用于划定与业务能力相匹配的服务边界的工具。
- [消费者驱动契约](../消费者驱动契约/)：在没有步调一致的端到端测试的情况下，验证独立发布的服务之间的兼容性。
- [绞杀者无花果应用](../绞杀者无花果应用/)：避免一步到位地构建出一个分布式单体的增量迁移方法。

## 参考文献与延伸阅读

- Sam Newman，*Monolith to Microservices: Evolutionary Patterns to Transform Your Monolith*，O'Reilly Media，2019 年。讨论了分布式单体以及如何在不制造出它的情况下进行分解。<https://samnewman.io/books/monolith-to-microservices/>
- Sam Newman，*Building Microservices: Designing Fine-Grained Systems*，第 2 版，O'Reilly Media，2021 年。耦合的类型、独立的可部署性以及服务之间的信息隐藏。<https://samnewman.io/books/building_microservices_2nd_edition/>
- Chris Richardson，*Microservices Patterns: With Examples in Java*，Manning，2018 年。每服务一个数据库、Saga、事务性发件箱以及按业务能力进行分解。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Shared database”，microservices.io。<https://microservices.io/patterns/data/shared-database.html>
- James Lewis 和 Martin Fowler，“Microservices”，martinfowler.com，2014 年。<https://martinfowler.com/articles/microservices.html>
- Martin Fowler，“MonolithFirst”，martinfowler.com，2015 年。<https://martinfowler.com/bliki/MonolithFirst.html>
- Nicole Forsgren、Jez Humble 和 Gene Kim，*Accelerate: The Science of Lean Software and DevOps*，IT Revolution Press，2018 年。把松耦合的架构以及独立部署与交付绩效联系在一起。
- Matthew Skelton 和 Manuel Pais，*Team Topologies*，IT Revolution Press，2019 年。使团队边界与服务边界保持一致。
- Wikipedia，“Fallacies of distributed computing”。<https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
