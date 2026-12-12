---
title: 内容扩充器
slug: 内容扩充器
category: enterprise-integration
kind: pattern
summary: 通过在消息传输途中查找、计算或者从环境中获取，添加接收者需要而发送者并不拥有的数据。
aliases:
  - 扩充器
  - 数据扩充器
  - Enricher
  - Data enricher
tags:
  - messaging
  - transformation
  - integration
  - data
related:
  - 内容过滤器
  - 存单
  - 消息转换器
  - 事件携带状态转移
  - 规范化器
  - 分散-聚集
  - 信封包装器
  - 旁路缓存
---
# 内容扩充器

## 概要

内容扩充器位于一条消息的路径上，填补那些接收者需要而发送者从未拥有过的数据。它从传入的消息中读取键，获取或计算缺失的字段（来自一个数据库、另一个服务、一次计算或者运行时环境），并转发一条更完整的消息。发送者保持简单，而接收者得到它所需要的东西。

## 别名

扩充器（Enricher）、数据扩充器（Data enricher，这个模式在 EIP 网站上的页面名为 DataEnricher）。

## 意图

让一个发送者可以与一个需要比发送者所持有的更多信息的接收者进行通信，而不需要让它们中的任何一方了解对方的数据或者拥有这些数据的系统。

## 问题

一家网上家具零售商从它的店面发布一个 `OrderPlaced` 事件。这个事件很精简，事件本来就应当如此：一个订单 ID、一个客户 ID，以及由 SKU 和数量组成的各个订单行。承运商预订系统是一个与三家货运公司对接的套装产品，它需要截然不同的东西来预订一次配送：收件人的姓名、电话和完整的配送地址；总重量以及最大的包裹尺寸；是否有任何商品需要两人配送；以及客户有权享受的服务等级。

这些都不在事件之中。店面可以把它们包含进去，但那样一来，店面就必须在每一次结账时加载客户档案和商品尺寸，并且它会依赖于一个它本不应该知道的系统的需求。下一个消费者又会想要不同的数据，而事件会不断膨胀，直到它变成半个数据库的副本。承运商系统可以自己查找这些数据，但它是一个套装产品，没有办法调用客户服务。

你需要中间的某个人，它知道缺失的数据存放在哪里，并把它们添加进来。

## 背景与制约因素

- **发送者知道它们拥有什么。** 店面拥有订单；客户档案和商品尺寸属于其他系统。
- **接收者有着固定的需求。** 套装应用程序和合作伙伴 API 需要特定的字段，并且不会去追查引用。
- **精简的消息经久耐用。** 带有标识符的小事件比为一个消费者构建的庞大事件更容易演进。
- **查找是有代价的。** 每一次扩充都是一次远程调用，会增加延迟，也可能会失败。
- **数据会变化。** 扩充时的地址可能与下单时的地址不同；你必须决定哪一个是正确的。
- **有些缺失的数据并不是一次查找。** 总计可以被计算出来；时间戳和环境名称来自运行时。

## 解决方案

在发送者和接收者之间放一个扩充器。对于每一条消息，扩充器提取它所需要的键，获取额外的数据，把它合并进消息，然后把扩充后的消息发送出去。根据数据来自何处，EIP 一书区分了三种来源：

- **计算**：从消息中已有的东西推导出数据，例如一个总重量，或者从一个邮政编码得出一个州代码。
- **环境**：从运行时获取它，例如一个时间戳或数据中心的名称。
- **另一个系统**：在一个数据库或服务中查找它，这是最常见也最有趣的情况。

参与者有：

- **传入的消息**：携带着键（客户 ID、SKU），但不携带数据。
- **扩充器**：知道要查询哪些资源，以及如何合并它们的答案。
- **资源**：拥有缺失数据的记录系统。
- **扩充后的消息**：原始数据加上添加的内容，以接收者所期望的形状呈现。

一个内容扩充器是一个需要外部数据的特化的[消息转换器](../消息转换器/)。它的逆操作是[内容过滤器](../内容过滤器/)，后者移除一个接收者不需要的数据；两者常常一起出现，为一个接收者把一条庞大的消息过滤精简，为另一个接收者把一条精简的消息扩充。[存单](../存单/)是两者的一种特定的搭配：剥离一个大的负载并存储起来，然后在之后通过取回它来扩充消息。而[事件携带状态转移](../事件携带状态转移/)是相反的设计决策，其中发送者预先就把数据包含进去，所以没有人需要进行扩充。

## 结构

```mermaid
flowchart LR
    Store[Storefront] -->|"OrderPlaced: orderId, customerId, lines"| Enricher[Delivery enricher]
    Enricher -->|customerId| Customers[(Customer service)]
    Enricher -->|SKUs| Catalog[(Product catalog)]
    Enricher -->|"DeliveryRequest: recipient, address, weight, service level"| Carrier[Carrier booking system]
```

店面发送精简的事件。扩充器用客户 ID 调用客户服务，用 SKU 调用商品目录，计算出总计，加盖请求的时间戳，然后向承运商预订系统发送一个完整的配送请求。店面和承运商系统都不知道其他服务的存在。

## 示例

下面的扩充器展示了全部三种来源：一次远程查找（客户和商品）、一次计算（重量、尺寸、两人配送标志）以及环境（一个时间戳以及将要发货的仓库）。商品数据很少变化，所以它被缓存起来；客户数据则每次都重新获取。

```typescript
interface OrderPlaced {
  orderId: string;
  customerId: string;
  placedAt: string;
  lines: { sku: string; quantity: number }[];
}

interface Customer {
  id: string;
  fullName: string;
  phone: string;
  tier: "standard" | "plus";
  deliveryAddress: { line1: string; line2?: string; city: string; region: string; postalCode: string; country: string };
}

interface Product { sku: string; weightKg: number; longestSideCm: number; twoPersonDelivery: boolean }

interface DeliveryRequest {
  orderId: string;
  recipient: { name: string; phone: string };
  address: Customer["deliveryAddress"];
  totalWeightKg: number;
  longestSideCm: number;
  twoPersonDelivery: boolean;
  serviceLevel: "standard" | "white-glove";
  shipFrom: string;
  enrichedAt: string;
}

interface CustomerDirectory { get(id: string, signal: AbortSignal): Promise<Customer | undefined> }
interface ProductCatalog { getMany(skus: string[], signal: AbortSignal): Promise<Product[]> }

class EnrichmentFailedError extends Error {
  constructor(public readonly orderId: string, public readonly missing: string[]) {
    super(`cannot enrich order ${orderId}: missing ${missing.join(", ")}`);
    this.name = "EnrichmentFailedError";
  }
}
```

缓存被有意地设计得很小：一个位于商品目录前面的带存活时间的映射。在生产环境中，这可能是一个遵循[旁路缓存](../旁路缓存/)的共享[缓存](https://en.wikipedia.org/wiki/Cache_(computing))。

```typescript
class CachedCatalog implements ProductCatalog {
  private readonly entries = new Map<string, { product: Product; expiresAt: number }>();

  constructor(private readonly inner: ProductCatalog, private readonly ttlMs: number) {}

  async getMany(skus: string[], signal: AbortSignal): Promise<Product[]> {
    const now = Date.now();
    const hits = skus.flatMap((sku) => {
      const entry = this.entries.get(sku);
      return entry && entry.expiresAt > now ? [entry.product] : [];
    });
    const misses = skus.filter((sku) => !hits.some((p) => p.sku === sku));
    const fetched = misses.length ? await this.inner.getMany(misses, signal) : [];
    for (const product of fetched) this.entries.set(product.sku, { product, expiresAt: now + this.ttlMs });
    return [...hits, ...fetched];
  }
}

class DeliveryEnricher {
  constructor(
    private readonly customers: CustomerDirectory,
    private readonly catalog: ProductCatalog,
    private readonly shipFrom: string,          // environment: which warehouse this instance serves
    private readonly now: () => Date = () => new Date(),
  ) {}

  async enrich(order: OrderPlaced): Promise<DeliveryRequest> {
    const signal = AbortSignal.timeout(2_000);
    const skus = [...new Set(order.lines.map((l) => l.sku))];

    // Lookups are independent, so run them in parallel.
    const [customer, products] = await Promise.all([
      this.customers.get(order.customerId, signal),
      this.catalog.getMany(skus, signal),
    ]);

    const bySku = new Map(products.map((p) => [p.sku, p]));
    const missing = [
      ...(customer ? [] : [`customer ${order.customerId}`]),
      ...skus.filter((sku) => !bySku.has(sku)).map((sku) => `product ${sku}`),
    ];
    if (!customer || missing.length > 0) throw new EnrichmentFailedError(order.orderId, missing);

    // Computation: totals from the order lines and product data.
    const items = order.lines.map((l) => ({ product: bySku.get(l.sku)!, quantity: l.quantity }));
    const totalWeightKg = items.reduce((sum, i) => sum + i.product.weightKg * i.quantity, 0);
    const longestSideCm = Math.max(...items.map((i) => i.product.longestSideCm));
    const twoPersonDelivery = items.some((i) => i.product.twoPersonDelivery);

    return {
      orderId: order.orderId,
      recipient: { name: customer.fullName, phone: customer.phone },
      address: customer.deliveryAddress,
      totalWeightKg: Math.round(totalWeightKg * 10) / 10,
      longestSideCm,
      twoPersonDelivery,
      serviceLevel: customer.tier === "plus" || twoPersonDelivery ? "white-glove" : "standard",
      shipFrom: this.shipFrom,
      enrichedAt: this.now().toISOString(), // environment: when the data was gathered
    };
  }
}
```

把它接入一个消息流：那些不会自行修复的扩充失败（一个未知的 SKU）去往一个无效消息通道，而超时会被重新抛出，使代理在之后重新投递。

```typescript
interface Bus {
  consume<T>(topic: string, handler: (message: T) => Promise<void>): void;
  publish(topic: string, message: unknown): Promise<void>;
}

declare const bus: Bus;
declare const customerDirectory: CustomerDirectory;
declare const productCatalog: ProductCatalog;

const enricher = new DeliveryEnricher(customerDirectory, new CachedCatalog(productCatalog, 10 * 60_000), "warehouse-reno");

bus.consume<OrderPlaced>("orders.placed", async (order) => {
  try {
    await bus.publish("carrier.delivery-requests", await enricher.enrich(order));
  } catch (error) {
    if (error instanceof EnrichmentFailedError) {
      await bus.publish("orders.enrichment-failed", { order, missing: error.missing });
      return;
    }
    throw error; // transient: let the broker redeliver
  }
});
```

## 何时使用

- 一个接收者，常常是一个套装应用程序或合作伙伴 API，需要那些发送者并不拥有、也不应当必须去获取的数据。
- 你希望事件保持精简并专注于所有者，并在边缘按消费者对它们进行适配。
- 缺失的数据可以被计算出来或者从环境中获取，例如总计、代码或时间戳。
- 好几个接收者需要对同一条消息进行不同的添加；在每一个接收者自己的路径上给它一个它自己的扩充器。
- 一个[存单](../存单/)之前存储了一条消息的一部分，而后面的一个步骤需要把它取回来。

## 何时不使用

- 接收者可以自己查找数据，并且它是一个由你控制的服务。让它自己去查；扩充器只会增加一跳。
- 数据必须反映事件发生那一刻的状态（客户看到的价格、他们确认过的地址）。使用[事件携带状态转移](../事件携带状态转移/)把它包含在事件之中，因为之后的一次查找可能会返回更新的数据。
- 对于大批量的消息，扩充需要许多缓慢的查找，而延迟又很重要。考虑把参考数据复制到扩充器附近，或者把它推给发送者。
- 扩充器会开始决定业务结果（批准、定价）。那属于一个服务，而不属于一个集成步骤。
- 你发现自己扩充之后只是为了在下游再把大部分内容剥离掉。转而修复接收者的契约。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 发送者保持简单，并且只拥有它们自己的数据 | 给每一条消息都增加了延迟和远程调用 |
| 接收者以它们所需要的形状得到完整的消息 | 扩充器依赖于它所查询的每一个资源，也可能被其中任何一个弄坏 |
| 事件保持精简，并可以在消费者之间复用 | 查找到的数据可能比它所附加到的事件更新 |
| 一个地方知道参考数据存放在哪里 | 缓存增加了陈旧性和内存方面的问题 |
| 扩充可以因接收者路径而异 | 失败需要谨慎处理：重试、暂存，或者部分地转发 |

核心矛盾在于精简的消息与时间上的准确性之间。在边缘进行扩充让事件保持小巧，并让每一个发送者对下游的需求保持无知，这对于可演进性来说是一个巨大的胜利。但扩充器是在事件发生之后才去查找东西的，所以它可能附加了在事件发生时并不为真的数据。对于很少变化的参考数据（商品尺寸、地区代码），这种风险很小，而扩充是正确的选择。对于定义了业务事实的数据（价格、已确认的地址），发送者应当把它包含进去。

## 实现要点

- **决定当数据缺失时会发生什么。** 失败并暂存消息、带着一个标志转发它，或者稍后重试。按字段做出这个选择；一个缺失的电话号码也许可以容忍，一个缺失的地址则不行。
- **区分暂时性的和永久性的失败。** 超时值得一次重试；一个未知的 SKU 不会自己冒出来。
- **为每一次查找设定一个超时。** 一个缓慢的资源不应当把消息通道扣为人质。参见[超时](../超时/)。
- **缓存参考数据，而不是交易数据。** 商品属性很适合缓存；余额和库存水平则不然。
- **批量查找。** 在一次调用中获取所有的 SKU，而不是每一行调用一次。
- **记录来源。** 一个 `enrichedAt` 时间戳，以及所使用数据的版本，会让之后的调查容易得多。
- **用伪造对象进行测试。** 扩充器以接口的形式接受它的资源，所以测试可以在没有网络的情况下覆盖缺失的客户、未知的 SKU 以及超时。

## 已知应用

- Apache Camel 提供了 `enrich` 和 `pollEnrich` 处理器，它们调用另一个端点，并用一个聚合策略合并结果。
- Spring Integration 提供了消息头扩充器和负载扩充器。
- Amazon EventBridge Pipes 包含一个可选的扩充步骤，在投递之前调用一个 Lambda 函数、Step Functions 工作流、API 目标或 API Gateway。
- 日志和遥测管道（诸如 GeoIP 之类的 Logstash 过滤器，或者 OpenTelemetry Collector 处理器）会给传输中的记录添加主机、地区和位置字段。
- [地理编码](https://en.wikipedia.org/wiki/Geocoding)服务是一个常见的扩充步骤，在路由或分析之前给地址记录添加坐标。

## 相关模式

- [内容过滤器](../内容过滤器/)：逆操作，移除一个接收者不需要的数据。
- [存单](../存单/)：把数据存储在消息之外，并在之后把它扩充回来。
- [消息转换器](../消息转换器/)：一般性的转换模式；一个扩充器是一个使用外部数据的转换器。
- [事件携带状态转移](../事件携带状态转移/)：在源头就把数据放进事件的替代方案。
- [规范化器](../规范化器/)：转换格式，常常在扩充之前进行，使扩充器只看到一种形状。
- [分散-聚集](../分散-聚集/)：扇出到好几个资源并合并答案，这是一个扩充器可能在内部使用的技术。
- [信封包装器](../信封包装器/)：在负载周围添加基础设施元数据，而不是在其内部添加业务数据。
- [旁路缓存](../旁路缓存/)：让扩充查找保持快速的通常方式。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。内容扩充器的原始目录条目。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Content Enricher”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/DataEnricher.html>
- Apache Camel 文档，“Content Enricher”。<https://camel.apache.org/components/latest/eips/content-enricher.html>
- Apache Camel 文档，“Enrich”。<https://camel.apache.org/components/latest/eips/enrich-eip.html>
- Spring Integration 参考文档，“Content Enricher”。<https://docs.spring.io/spring-integration/reference/content-enrichment.html>
- Martin Fowler，“What do you mean by 'Event-Driven'?”，martinfowler.com，2017 年。对比了事件通知与事件携带状态转移。<https://martinfowler.com/articles/201701-event-driven.html>
- Microsoft，“Claim-Check pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/claim-check>
- Wikipedia，“Enterprise Integration Patterns”。<https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
