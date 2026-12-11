---
title: 服务于前端的后端
slug: 服务于前端的后端
category: cloud
kind: pattern
summary: 给每一类用户界面一个属于它自己的服务器端后端，由构建那个界面的团队拥有，使每一个客户端都能得到一个为它的屏幕而塑造的 API，而不是一个由所有客户端共享的折中方案。
aliases:
  - BFF
  - 面向前端的后端
  - Backend for Frontend
tags:
  - api
  - microservices
  - mobile
  - team-topology
related:
  - api-网关
  - 网关聚合
  - api-组合
  - 远程外观
  - 优雅降级
  - 康威定律
  - 模式联邦
  - 流对齐团队
---
# 服务于前端的后端

## 概要

服务于前端的后端（BFF）在每一种不同的用户体验后面放置一个轻量的服务器端组件：一个用于移动应用，一个用于 Web 应用，也许还有一个用于合作伙伴集成。每一个 BFF 调用共享的下游服务，聚合并裁剪它们的数据，并暴露出它的客户端所需要的恰好那个 API。构建用户界面的团队通常也拥有它的 BFF，所以它可以一起改变那个 API 的两端。

## 别名

BFF、面向前端的后端（Backend for Frontend）。Phil Calçado 为他在 SoundCloud 帮助构建的方法创造了这个名字，而 Sam Newman 2015 年的文章让它广为人知。

## 意图

通过给每一类客户端一个专用的后端，由它根据那个客户端的需要来定制下游服务，而不是强迫所有的客户端都通过一个对它们都不太合适的通用 API，来让每一类客户端都能快速而高效地演进。

## 问题

一家在线商店有一个 Web 应用和一个原生移动应用。两者都与一个位于订单、目录和配送服务前面的通用 API 对话。“我的订单”屏幕显示最近的订单，带有一张缩略图、一个送达估计和一个总额。

Web 团队想要丰富的数据：完整的订单行项目、大图、跟踪历史、退货资格。API 返回所有这些。移动应用只需要其中的一小部分，但它通过一个蜂窝网络连接，为十个订单收到同样的 180 KB 负载，然后还要为每一个订单单独发起一次调用来获取跟踪信息，因为通用 API 不包含它。在火车上，这个屏幕需要四秒钟才能加载出来。

移动团队请求 API 团队提供一个紧凑的端点。API 团队同时还在处理一个来自 Web 团队的请求、一个合作伙伴集成以及订单团队的一次模式变更，必须在它们之间进行平衡。移动端的变更在三个迭代之后才落地，藏在一个 `?client=mobile` 标志后面，而 Web 团队现在必须知道它。在一年的时间里，通用 API 充满了客户端特定的标志和特例，而每一次变更都需要四个团队之间的协调。Newman 恰好描述了这种漂移：一个共享的 API 后端获得了许多职责，有了它自己的团队，并变成了客户端团队与它们所依赖的服务之间的一个瓶颈。

## 背景与制约因素

- **客户端各不相同。** 屏幕尺寸、带宽、电池、交互风格和发布节奏在 Web、移动、智能电视和合作伙伴系统之间差异巨大。
- **话多的客户端很慢。** 从一部手机通过一个高延迟网络进行的几次往返，代价远远超过在一个数据中心之内进行同样的调用。
- **团队想要自主权。** 一个必须在一个共享的 API 团队后面排队等待变更的 UI 团队交付得很慢。
- **下游服务应当保持通用。** 领域服务不应当长出按客户端划分的端点。
- **重复会悄然出现。** 好几个 BFF 可能会重复相似的聚合和客户端代码。
- **每一个新的后端都有代价。** 每一个 BFF 都是一个需要构建、部署、保护和运行的服务。

## 解决方案

为每一种用户体验创建一个后端。每一个 BFF：

- 暴露一个围绕它的客户端的屏幕和交互而设计的 API，
- 在可能的地方并行地调用下游服务，并聚合它们的结果，
- 为客户端裁剪、重塑和格式化数据（图片尺寸、本地化的字符串、分页），
- 决定当一个下游服务缓慢或宕机时如何降级，
- 持有客户端特定的关注点，例如那个客户端的会话处理或令牌交换。

参与者有：

- **客户端应用程序**：Web、移动或合作伙伴前端。
- **BFF**：那个客户端的服务器端那一半，位于你的网络边界之内。
- **下游服务**：诸如订单、目录和配送之类的领域服务，它们对客户端保持中立。
- **拥有团队**：理想情况下与构建客户端的是同一个团队，使 BFF 与 UI 同步变化。

应该有多少个 BFF？Newman 归功于 Stewart Gleadow 的一条指导原则是“一种体验，一个 BFF”。如果 iOS 和 Android 应用提供的是同样的体验，并由一个团队同时构建两者，它们可以共享一个 BFF。如果体验出现分歧，或者由不同的团队拥有它们，单独的 BFF 能让每一个都保持专注。团队结构在这里很重要，这是[康威定律](../康威定律/)的一个直接结果。

BFF 常常与它的相邻模式混淆。一个[API 网关](../api-网关/)是所有客户端的一个单一入口，处理路由和横切关注点；你可以为每一类客户端运行一个网关，而这正是 Chris Richardson 描述 API 网关的 BFF 变体的方式。[网关聚合](../网关聚合/)和[API 组合](../api-组合/)描述的是把好几次调用组合成一次的机制，这是 BFF 所使用的；BFF 的决定性特征在于它专用于一个客户端，并由那个客户端的团队所拥有。

## 结构

```mermaid
flowchart LR
    Web["Web app"] --> WebBFF["Web BFF"]
    Mobile["Mobile app (iOS and Android)"] --> MobBFF["Mobile BFF"]
    Partner["Partner integrations"] --> PartBFF["Partner BFF"]
    WebBFF --> Orders["Orders service"]
    WebBFF --> Catalog["Catalog service"]
    WebBFF --> Shipping["Shipping service"]
    MobBFF --> Orders
    MobBFF --> Catalog
    MobBFF --> Shipping
    PartBFF --> Orders
```

每一个客户端只调用它自己的 BFF。移动 BFF 把一次对“我的订单”的请求变成一次对订单服务的调用，随后是对目录和配送的并行调用，然后返回一个紧凑的卡片列表。Web BFF 调用同样的服务，但返回更丰富的数据。合作伙伴 BFF 为第三方暴露一个稳定的、带版本的子集。下游服务并不知道一个请求背后是哪个客户端。

## 示例

下面的移动 BFF 服务于“我的订单”屏幕。订单是必需的；缩略图和跟踪是可选的，并且会优雅地降级，所以一个缓慢的配送服务让用户失去的只是一行跟踪信息，而不是整个屏幕。价格在服务器上按照用户的区域设置进行格式化，而图片 URL 是应用实际显示的缩略图尺寸。

```typescript
// mobile-bff/my-orders.ts
interface OrderLine { sku: string; quantity: number }
interface Order {
  id: string;
  status: "placed" | "packed" | "shipped" | "delivered" | "canceled";
  lines: OrderLine[];
  totalCents: number;
  currency: string;
  shipmentId?: string;
}
interface CatalogItem { sku: string; images: { size: "thumb" | "medium" | "large"; url: string }[] }
interface Shipment { id: string; carrier: string; estimatedDelivery?: string; latestEvent?: string }

export interface Downstream {
  listRecentOrders(customerId: string, limit: number, signal: AbortSignal): Promise<Order[]>;
  getCatalogItems(skus: string[], signal: AbortSignal): Promise<CatalogItem[]>;
  getShipments(ids: string[], signal: AbortSignal): Promise<Shipment[]>;
}

// Exactly what one card on the mobile screen shows.
export interface MobileOrderCard {
  orderId: string;
  headline: string;
  total: string;
  itemCount: number;
  thumbnails: string[];
  tracking: { carrier: string; latest: string } | null;
}

export interface MyOrdersResponse {
  cards: MobileOrderCard[];
  degraded: ("thumbnails" | "tracking")[];
}

function headlineFor(order: Order, shipment: Shipment | undefined, locale: string): string {
  if (order.status === "delivered") return "Delivered";
  if (order.status === "canceled") return "Canceled";
  if (shipment?.estimatedDelivery) {
    const day = new Intl.DateTimeFormat(locale, { weekday: "short", month: "short", day: "numeric" });
    return `Arrives ${day.format(new Date(shipment.estimatedDelivery))}`;
  }
  return order.status === "shipped" ? "On its way" : "Preparing your order";
}

export async function getMyOrders(customerId: string, locale: string, downstream: Downstream): Promise<MyOrdersResponse> {
  const orders = await downstream.listRecentOrders(customerId, 10, AbortSignal.timeout(800));

  const skus = [...new Set(orders.flatMap((o) => o.lines.slice(0, 3).map((l) => l.sku)))];
  const shipmentIds = orders.flatMap((o) => (o.shipmentId ? [o.shipmentId] : []));

  const [catalog, shipping] = await Promise.allSettled([
    skus.length ? downstream.getCatalogItems(skus, AbortSignal.timeout(400)) : Promise.resolve([]),
    shipmentIds.length ? downstream.getShipments(shipmentIds, AbortSignal.timeout(400)) : Promise.resolve([]),
  ]);

  const degraded: MyOrdersResponse["degraded"] = [];
  if (catalog.status === "rejected") degraded.push("thumbnails");
  if (shipping.status === "rejected") degraded.push("tracking");

  const thumbBySku = new Map(
    (catalog.status === "fulfilled" ? catalog.value : []).map((item) => [
      item.sku,
      item.images.find((image) => image.size === "thumb")?.url,
    ]),
  );
  const shipmentById = new Map((shipping.status === "fulfilled" ? shipping.value : []).map((s) => [s.id, s]));

  const cards = orders.map((order): MobileOrderCard => {
    const shipment = order.shipmentId ? shipmentById.get(order.shipmentId) : undefined;
    return {
      orderId: order.id,
      headline: headlineFor(order, shipment, locale),
      total: new Intl.NumberFormat(locale, { style: "currency", currency: order.currency }).format(order.totalCents / 100),
      itemCount: order.lines.reduce((sum, line) => sum + line.quantity, 0),
      thumbnails: order.lines
        .slice(0, 3)
        .map((line) => thumbBySku.get(line.sku))
        .filter((url): url is string => url !== undefined),
      tracking: shipment?.latestEvent ? { carrier: shipment.carrier, latest: shipment.latestEvent } : null,
    };
  });

  return { cards, degraded };
}
```

HTTP 处理器很轻量。认证已经在边缘处理过了，所以 BFF 从一个受信任的头中读取经过验证的客户 ID，并告诉缓存这个响应是私有的、短期有效的。

```typescript
// mobile-bff/routes.ts
export async function handleMyOrders(request: Request, downstream: Downstream): Promise<Response> {
  const customerId = request.headers.get("x-verified-customer-id");
  if (!customerId) return new Response(null, { status: 401 });
  const locale = request.headers.get("accept-language")?.split(",")[0] ?? "en-US";

  try {
    const body = await getMyOrders(customerId, locale, downstream);
    return Response.json(body, { headers: { "cache-control": "private, max-age=30" } });
  } catch {
    // Orders are required for this screen; without them there is nothing useful to show.
    return Response.json({ title: "Orders are temporarily unavailable" }, { status: 503, headers: { "retry-after": "5" } });
  }
}
```

移动应用发起一个请求并渲染卡片。如果 `degraded` 包含 `"tracking"`，它会隐藏跟踪行，而不是显示一个错误。由 Web 团队拥有的 Web BFF 暴露一个不同的端点，返回完整的订单行项目和跟踪时间线。两个团队都不需要等待对方。

## 何时使用

- 客户端在它们所需要的数据、它们想要的数据形态或者它们所处的网络条件上有着显著的差异。
- 移动或嵌入式客户端否则就要进行许多次往返才能组装出一个屏幕。
- 一个共享的通用 API 已经变成了客户端团队之间的一个协调瓶颈。
- 不同的团队拥有不同的客户端，而你希望每一个团队都能在不与其他团队协商的情况下交付。
- 你需要在你的边界之内有一个地方来处理客户端特定的关注点，例如单页应用的令牌处理、服务器端渲染或响应格式化。

## 何时不使用

- 你只有一个客户端，或者有好几个需求几乎完全相同的客户端。一个 API 更简单。
- 下游服务已经暴露了粗粒度的、对客户端友好的 API，所以 BFF 将只是一个直通层。
- 你无法为所有权配备人手。一个没有明确的拥有团队的 BFF 会变成你试图摆脱的那个共享瓶颈。
- 一个单一的、灵活的查询层，例如 [GraphQL](https://en.wikipedia.org/wiki/GraphQL)，已经让每一个客户端都能恰好请求它所需要的东西，而你的团队也习惯于那种模型（参见[模式联邦](../模式联邦/)）。
- 延迟预算无法吸收一次额外的网络跳转，而客户端可以直接调用设计良好的服务。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一个客户端都得到一个为它的屏幕和网络而塑造的 API | 更多需要构建、部署、监控和保护的服务 |
| 对于受限的客户端，往返更少，负载更小 | 聚合和客户端代码在各个 BFF 之间重复 |
| 客户端团队一起改变 UI 和后端，无需排队 | 客户端与服务之间又多了一次网络跳转 |
| 领域服务保持通用，不受客户端标志的影响 | 有业务逻辑泄漏进 BFF 的风险 |
| 失败处理和降级按客户端进行调整 | 需要明确的团队所有权才能保持专注 |

核心矛盾在于自主权与重复之间。单独的 BFF 让每一个团队都可以独立地前进，并让每一个 API 都保持紧凑，代价是在好几个地方有相似的代码。Newman 明确表示，比起一个服务之内的重复，他更容易容忍服务之间的重复，因为提取共享的代码会产生耦合。让 BFF 保持轻量：它们负责组合和塑形，而业务规则留在领域服务中。当同一个聚合出现在第三个 BFF 中时，考虑把它推进一个下游服务中。

## 实现要点

- **把领域逻辑挡在外面。** 一个 BFF 决定显示什么，而不是一个订单能否被取消。把规则放在拥有它们的服务中。
- **并行化并设定预算。** 并发地发起相互独立的下游调用，给每一个调用一个[超时](../超时/)，并决定哪些是必需的。
- **为部分响应而设计。** 返回你所拥有的，并告诉客户端缺少了什么，就像上面的 `degraded` 列表那样，使它可以相应地进行渲染（[优雅降级](../优雅降级/)）。
- **共享基础设施，而不是功能。** 为日志、追踪和认证的管道使用一个通用的服务模板；避免一个包含屏幕特定逻辑的共享库。
- **把横切的边缘关注点放在前面。** TLS、限流和令牌校验可以存在于 BFF 前面的一个 API 网关中（参见[网关卸载](../网关卸载/)）。
- **随客户端进行版本控制。** 移动应用会被安装好几个月；一个 BFF 必须同时支持好几个应用版本。

## 已知应用

- SoundCloud，Phil Calçado 和同事们在他们脱离一个单体的过程中引入了 BFF；Calçado 2015 年的文章描述了这一点。
- REA Group，Newman 描述了它更严格的每个移动平台一个 BFF 的模型。
- Netflix 用在服务器上运行的客户端特定的适配器代码，按设备系列定制了它的 API，这是它的工程博客中所描述的这个模式的一个早期近亲。

## 相关模式

- [API 网关](../api-网关/)：所有客户端的一个单一入口；一个 BFF 是一个客户端特定的后端，有时被实现为每一类客户端一个网关。
- [网关聚合](../网关聚合/)：BFF 所依赖的聚合技术。
- [API 组合](../api-组合/)：为一个查询组合来自好几个服务的数据，这常常是由 BFF 来执行的。
- [网关卸载](../网关卸载/)：把共享的边缘关注点从 BFF 中移到一个公共网关中。
- [远程外观](../远程外观/)：在细粒度的对象之上提供一个粗粒度的接口以减少往返，是这个思想在应用程序之内的祖先。
- [优雅降级](../优雅降级/)：当可选的依赖失败时，一个 BFF 如何让一个屏幕保持有用。
- [模式联邦](../模式联邦/)：一种 GraphQL 替代方案，在其中客户端查询一个统一的模式，而不是专用的后端。
- [康威定律](../康威定律/)：解释了为什么 BFF 的边界往往会沿着团队的边界划分。

## 参考文献与延伸阅读

- Sam Newman，“Pattern: Backends For Frontends”，samnewman.io，2015 年。<https://samnewman.io/patterns/architectural/bff/>
- Phil Calçado，“The Back-end for Front-end Pattern (BFF)”，philcalcado.com，2015 年。<https://philcalcado.com/2015/09/18/the_back_end_for_front_end_pattern_bff.html>
- Sam Newman，*Building Microservices: Designing Fine-Grained Systems*，第 2 版，O'Reilly Media，2021 年。
- Microsoft，“Backends for Frontends pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/backends-for-frontends>
- Chris Richardson，“Pattern: API Gateway / Backends for Frontends”，microservices.io。<https://microservices.io/patterns/apigateway.html>
- Chris Richardson，*Microservices Patterns: With Examples in Java*，Manning，2018 年。
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，“Remote Facade”一节。
