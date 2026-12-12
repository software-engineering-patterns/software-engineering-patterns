---
title: API 组合
slug: api-组合
category: microservices
kind: pattern
summary: 通过调用拥有部分数据的每一个服务，并在内存中连接结果，来回答一个跨越好几个服务的查询。
aliases:
  - API 组合器
  - 查询组合
  - API Composer
  - Query Composition
tags:
  - microservices
  - queries
  - distributed-systems
  - data-management
related:
  - api-网关
  - 网关聚合
  - 服务于前端的后端
  - 命令查询职责分离
  - 每服务一个数据库
  - 分散-聚集
  - 超时
  - 断路器
---
# API 组合

## 概要

API 组合通过让一个组件（API 组合器）调用拥有答案某一部分的每一个服务，并在内存中把这些回复拼接起来，来实现一个需要来自好几个服务的数据的查询。当每一个服务都保存着它自己的数据库时，这是跨越服务边界进行查询的最简单的方式，并且它工作得很好，直到连接变得很大，或者组合器开始等待太多缓慢的依赖。

## 别名

API 组合器（API Composer）、查询组合（Query Composition）。当组合器位于一个 API 网关之内时，Microsoft 的 Azure 架构中心把同样的思想称为网关聚合（Gateway Aggregation）。

## 意图

让一个客户端提出一个问题（“给我看看订单 8841 及其支付和配送状态”）并得到一个答案，即使这个答案背后的数据由好几个有着独立的、私有的数据库的服务所拥有。

## 问题

你运营着一家作为一组微服务构建的在线商店。订单服务拥有订单和订单行。支付服务拥有扣款和退款。运输服务拥有货运和追踪事件。客户服务拥有姓名、地址和会员等级。每一个服务都遵循[每服务一个数据库](../每服务一个数据库/)，所以没有任何一个数据库持有所有这些数据。

客户支持团队需要一个“订单详情”界面。一位客服人员输入一个订单号，并期望看到客户的姓名、商品、卡是否已被扣款，以及包裹在哪里。在一个单体中，这是一个跨越四张表的 SQL [连接](https://en.wikipedia.org/wiki/Join_(SQL))。在你的系统中，这些表位于四个数据库中，可能是四种不同的类型，而你不被允许深入到另一个服务的数据库中。

你可以让支持 Web 应用自己调用所有四个服务。这会把编排推给每一个客户端，在缓慢的网络上成倍地增加往返次数，并把你内部的服务边界泄露到用户界面中。你可以把所有的数据复制到一个地方，但那是一个真正的项目，带着真正的一致性问题，而支持团队希望在这个迭代就拿到这个界面。

## 背景与制约因素

- **数据所有权被刻意地拆分了。** 每一个服务都封装了它的数据，使团队可以独立地改变模式。一个跨越服务的查询无法简单地连接表。
- **客户端希望只调用一次。** 移动端和浏览器客户端为每一次往返付出沉重的代价，并且不应当知道你的服务是如何划分的。
- **大多数跨服务的查询都很小。** 获取一个订单及其相关的记录只涉及少数几行，在内存中连接它们是很廉价的。
- **可用性会相乘。** 如果组合器需要四个服务来回答，查询的可用性大致是它们的可用性的乘积。
- **延迟受限于最慢的调用。** 并行调用有所帮助，但组合器仍然要等待最慢的必需依赖。
- **一致性不是事务性的。** 这四个服务在略微不同的时刻被读取，所以组合后的视图可能会暂时地不一致。
- **有些数据比其他数据更重要。** 一个没有会员等级的订单仍然是有用的；一个没有订单行的订单则不然。

## 解决方案

引入一个 API 组合器：一个拥有一个跨服务查询的组件。它调用持有数据的提供者服务，在调用之间没有依赖的地方理想地并行进行，并把它们的响应组合成客户端所请求的形状。

参与者有：

- **客户端**：通过一个单一的端点提出一个单一的问题。
- **API 组合器**：知道哪些提供者持有答案的哪些部分，调用它们，处理部分失败，并执行内存中的连接。它可以位于一个[API 网关](../api-网关/)中、一个[服务于前端的后端](../服务于前端的后端/)服务中、一个专用的查询服务中，或者客户端本身之中。
- **提供者服务**：每一个都针对它所拥有的数据暴露一个查询 API。它们对组合一无所知。

在调用相互依赖的地方（你需要先拿到订单的客户 ID，才能获取客户），组合器对它们进行排序；其他一切都并发地运行。组合器还会针对每一个提供者决定，一次失败是致命的，还是它可以返回一个带有清晰标记、表明有东西缺失的部分答案。

## 结构

```mermaid
sequenceDiagram
    participant C as Support app
    participant A as Order details composer
    participant O as Order service
    participant P as Payment service
    participant S as Shipping service
    participant U as Customer service
    C->>A: GET /order-details/8841
    A->>O: GET /orders/8841
    O-->>A: order (customerId, items)
    par in parallel
        A->>P: GET /payments?orderId=8841
        A->>S: GET /shipments?orderId=8841
        A->>U: GET /customers/c-77
    end
    P-->>A: charges
    S-->>A: shipment
    U-->>A: customer
    A-->>C: combined order details
```

组合器首先获取订单，因为客户查找依赖于它。然后，它同时扇出到其余的三个提供者，等待所有提供者（每一个都有它自己的超时），并合并回复。支付和运输查找只需要订单 ID，所以一个更聪明的组合器可以在订单调用的同时就启动它们；下面的示例正是这样做的。

## 示例

下面的组合器构建了支持界面的视图。订单数据是必需的；支付、运输和客户数据是可选的，所以它们的失败会产生一个部分响应，而不是一个错误。每一次调用都有它自己的超时，而相互不依赖的调用会并发地运行。

```typescript
interface Order {
  id: string;
  customerId: string;
  placedAt: string;
  items: { sku: string; quantity: number; unitPriceCents: number }[];
}
interface Payment { orderId: string; status: "authorized" | "captured" | "refunded" | "failed"; amountCents: number }
interface Shipment { orderId: string; carrier: string; trackingNumber: string; status: string }
interface Customer { id: string; name: string; loyaltyTier: "standard" | "gold" }

export class ProviderError extends Error {
  constructor(public readonly provider: string, public readonly status: number | "timeout" | "network") {
    super(`${provider} failed: ${status}`);
    this.name = "ProviderError";
  }
}

async function getJson<T>(provider: string, url: string, timeoutMs: number): Promise<T | null> {
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === "TimeoutError";
    throw new ProviderError(provider, timedOut ? "timeout" : "network");
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new ProviderError(provider, response.status);
  return (await response.json()) as T;
}

export interface OrderDetails {
  orderId: string;
  placedAt: string;
  items: Order["items"];
  totalCents: number;
  customer: Customer | null;
  payment: Payment | null;
  shipment: Shipment | null;
  missing: string[]; // providers that did not answer; the UI shows a banner
}

export class OrderDetailsComposer {
  constructor(
    private readonly urls: { orders: string; payments: string; shipping: string; customers: string },
    private readonly timeoutMs = 800,
  ) {}

  async compose(orderId: string): Promise<OrderDetails | null> {
    const id = encodeURIComponent(orderId);
    // Payment and shipping only need the order ID, so start them right away.
    const paymentP = getJson<Payment>("payments", `${this.urls.payments}/payments?orderId=${id}`, this.timeoutMs);
    const shipmentP = getJson<Shipment>("shipping", `${this.urls.shipping}/shipments?orderId=${id}`, this.timeoutMs);
    // Avoid unhandled rejections if the required call fails first.
    paymentP.catch(() => undefined);
    shipmentP.catch(() => undefined);

    // Required: if this fails, the whole query fails.
    const order = await getJson<Order>("orders", `${this.urls.orders}/orders/${id}`, this.timeoutMs);
    if (order === null) return null;

    const customerP = getJson<Customer>(
      "customers",
      `${this.urls.customers}/customers/${encodeURIComponent(order.customerId)}`,
      this.timeoutMs,
    );

    const [payment, shipment, customer] = await Promise.allSettled([paymentP, shipmentP, customerP]);
    const missing: string[] = [];
    const valueOf = <T>(result: PromiseSettledResult<T | null>, name: string): T | null => {
      if (result.status === "fulfilled") return result.value;
      missing.push(name);
      return null;
    };

    return {
      orderId: order.id,
      placedAt: order.placedAt,
      items: order.items,
      totalCents: order.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0),
      payment: valueOf(payment, "payments"),
      shipment: valueOf(shipment, "shipping"),
      customer: valueOf(customer, "customers"),
      missing,
    };
  }
}
```

集合查询是组合变得更困难的地方。列出一位客户最近的订单及其货运状态，不应当为每一个订单都调用一次运输服务。向提供者请求一个批次，并按键进行连接：

```typescript
export async function recentOrdersWithShipping(
  urls: { orders: string; shipping: string },
  customerId: string,
): Promise<(Order & { shipmentStatus: string | null })[]> {
  const orders =
    (await getJson<Order[]>("orders", `${urls.orders}/orders?customerId=${encodeURIComponent(customerId)}&limit=20`, 800)) ?? [];
  if (orders.length === 0) return [];

  const ids = orders.map((o) => encodeURIComponent(o.id)).join(",");
  let shipments: Shipment[] = [];
  try {
    shipments = (await getJson<Shipment[]>("shipping", `${urls.shipping}/shipments?orderIds=${ids}`, 800)) ?? [];
  } catch {
    // Optional data: show orders without shipping status rather than failing.
  }

  const byOrder = new Map(shipments.map((s) => [s.orderId, s.status]));
  return orders.map((o) => ({ ...o, shipmentStatus: byOrder.get(o.id) ?? null }));
}

// Usage in an HTTP handler
const composer = new OrderDetailsComposer({
  orders: "http://orders.internal",
  payments: "http://payments.internal",
  shipping: "http://shipping.internal",
  customers: "http://customers.internal",
});

export async function handleOrderDetails(orderId: string): Promise<{ status: number; body: unknown }> {
  try {
    const details = await composer.compose(orderId);
    return details ? { status: 200, body: details } : { status: 404, body: { error: "order not found" } };
  } catch (error) {
    if (error instanceof ProviderError) return { status: 503, body: { error: error.message } };
    throw error;
  }
}
```

这段代码中有三个选择值得借鉴。必需的和可选的提供者是显式的，所以响应会降级而不是崩溃。批量端点（`?orderIds=...`）把本来会是 N+1 查询问题的东西变成了两次调用。而 `missing` 列表诚实地告诉客户端它没有得到什么，所以客服人员看到的是“运输状态不可用”，而不是一个悄无声息的空字段。

## 何时使用

- 一个客户端需要一个只读视图，它组合了由两到五个服务所拥有的数据，而每一部分都是一次小的、按键的查找。
- 你已经采用了[每服务一个数据库](../每服务一个数据库/)，并且需要在不共享数据库的情况下进行跨服务的查询。
- 你需要很快地得到这个视图，而这个查询还没有重要到值得为它建立一个专用的读模型。
- 数据必须是当前的：你无法容忍一个单独维护的视图的复制延迟。
- 不同的客户端需要不同的组合，而一个[服务于前端的后端](../服务于前端的后端/)层可以为每一个客户端承载一个组合器。

## 何时不使用

- 查询按由不同服务拥有的字段进行过滤或排序（“所有包裹延误的金卡客户”）。组合器将不得不从每一个提供者那里拉取大量的数据集，并在内存中进行过滤。改为用[命令查询职责分离](../命令查询职责分离/)构建一个读模型。
- 连接在每个请求中涉及数千行，或者分页必须在各个提供者之间保持一致。
- 查询位于一条有着紧张的延迟预算的热路径上，而其中一个提供者经常很慢。
- 所有必需提供者的组合可用性低于这个界面必须达到的水平。
- 你发现自己在组合器中编写业务规则（定价、资格）。那些逻辑属于一个拥有它们的服务，而不是一个读取侧的连接。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 易于构建和理解：普通的调用加上一个内存中的连接 | 对于跨提供者的大数据集、过滤和排序来说效率很低 |
| 尊重服务的数据所有权；没有共享的数据库 | 可用性会随着必需提供者数量的增长而下降 |
| 总是从事实来源读取当前的数据 | 延迟至少是最慢的必需提供者的延迟 |
| 向客户端隐藏了内部的服务边界 | 组合后的视图不是事务一致的 |
| 可以在可选的提供者失败时优雅地降级 | 组合器可能会变成一个堆放逻辑和耦合的垃圾场 |

核心矛盾在于新鲜度和简单性与效率和可用性之间。组合从拥有者那里读取实时的数据，这让设计保持诚实，并且起步成本很低。然而，你添加的每一个提供者都是又一次可能缓慢或宕机的网络调用，而跨提供者的每一次过滤都是一个你必须拖过网络的数据集。对于按键的查找和小规模的扇出，从组合开始；当查询需要跨服务的过滤、高吞吐量，或者提供者们无法共同提供的可用性时，转向一个 CQRS 视图。

## 实现要点

- **按依赖图进行并行化。** 画出哪些调用需要来自哪些其他调用的数据。同时运行所有没有依赖的调用。响应式或异步库让这变得很容易，但普通的 `Promise.all` 常常就足够了。
- **给每一次调用它自己的[超时](../超时/)**，并为查询设置一个总体的截止时间。把不稳定的提供者包装在一个[断路器](../断路器/)中，使一个已经宕机的可选提供者不花费任何代价，而不是花费 800 毫秒。
- **把提供者归类为必需的或可选的**，并把它记录下来。部分响应需要一个能够表达“未知”的模式，而不仅仅是一个会被 UI 误认为“没有”的 `null`。
- **向提供者请求批量端点。** 按行扇出是组合器中最常见的性能缺陷。
- **在视图中接受[最终一致性](https://en.wikipedia.org/wiki/Eventual_consistency)。** 一笔付款可能会在你读取订单与读取支付之间被捕获。在重要的地方显示时间戳。
- **谨慎地进行缓存。** 在组合器中缓存提供者的响应会有所帮助，但每一个缓存都会在你已有的不一致之上再增加陈旧性。
- **追踪扇出。** 把一个关联 ID 传播到每一个提供者，使一个缓慢的组合查询可以被逐个调用地进行分解。
- **放置位置很重要。** 在一个网关中，组合由所有客户端共享，但会把网关耦合到每一个查询上。在一个 BFF 中，它是为每一个客户端量身定制的。在一个专用的查询服务中，它可以成长为它自己的领域，并有它自己的测试。

## 已知应用

- Netflix 的 API 层在历史上为每一个设备请求组合对许多后端服务的调用，而它的 GraphQL 联邦工作延续了这种方法。
- GraphQL 服务器和联邦网关，例如 Apollo Federation，是通用的 API 组合器：解析器调用不同的服务，而服务器组装出一个响应。
- Chris Richardson 在 *Microservices Patterns* 中的 FTGO 示例应用程序把 `findOrder()` 实现为对订单、厨房、配送和会计服务的一次组合。

## 相关模式

- [API 网关](../api-网关/)：组合器的一个常见归宿；网关处理路由和边缘关注点，而组合是它可能承担的一项工作。
- [网关聚合](../网关聚合/)：Microsoft 对专门放在网关中的组合的称呼，被定位为一种减少客户端频繁交互的方式。
- [服务于前端的后端](../服务于前端的后端/)：一个按客户端划分的网关，特定于客户端的组合器存在于其中。
- [命令查询职责分离](../命令查询职责分离/)：当组合太慢或太不可用时的替代方案；维护一个预先计算好的视图，而不是在读取时进行连接。
- [每服务一个数据库](../每服务一个数据库/)：让组合成为必需的那种数据拆分。
- [分散-聚集](../分散-聚集/)：消息传递领域的近亲。分散-聚集把同一个请求广播给许多接收者并聚合它们的回复；API 组合则把不同的请求发送给不同的拥有者并连接结果。
- [超时](../超时/)和[断路器](../断路器/)：防止一个缓慢的提供者拖住每一个组合查询。

## 参考文献与延伸阅读

- Chris Richardson，*Microservices Patterns: With examples in Java*，Manning，2018 年，第 7 章“Implementing queries in a microservice architecture”。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: API Composition”，microservices.io。<https://microservices.io/patterns/data/api-composition.html>
- Chris Richardson，“Pattern: Command Query Responsibility Segregation (CQRS)”，microservices.io。<https://microservices.io/patterns/data/cqrs.html>
- Microsoft，“Gateway Aggregation pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Microsoft，“Use API gateways in microservices”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/microservices/design/gateway>
- Sam Newman，“Backends For Frontends”，samnewman.io。<https://samnewman.io/patterns/architectural/bff/>
- Sam Newman，*Building Microservices: Designing Fine-Grained Systems*，第 2 版，O'Reilly，2021 年。
- Gregor Hohpe 和 Bobby Woolf，“Scatter-Gather”，*Enterprise Integration Patterns*，Addison-Wesley，2003 年。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/BroadcastAggregate.html>
- Apollo GraphQL，“Apollo Federation”文档。<https://www.apollographql.com/docs/federation/>
