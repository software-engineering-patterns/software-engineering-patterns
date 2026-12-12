---
title: 自包含系统
slug: 自包含系统
category: architecture
kind: pattern
summary: 把一个大型应用程序拆分为少数几个自治的网页应用程序，每一个都端到端地拥有一个业务领域，有它自己的用户界面、逻辑和数据，主要通过链接和异步事件进行集成。
aliases:
  - SCS
tags:
  - decomposition
  - web-architecture
  - team-autonomy
  - ui-integration
related:
  - 微服务架构
  - 微前端
  - 模块化单体
  - 限界上下文
  - 按业务能力分解
  - 每服务一个数据库
  - 事件携带状态转移
  - 渐进增强
---
# 自包含系统

## 概要

一个自包含系统（SCS）是一个完整地覆盖一个业务领域的自治网页应用程序：它自己的用户界面、它自己的业务逻辑以及它自己的数据存储。一个大型系统由其中的好几个构建而成，通常是 5 到 25 个，而不是数百个，每一个都由一个团队拥有。它们主要在浏览器中进行集成，通过超链接和被包含的页面片段，而在后端则通过异步消息和复制的数据、而不是同步调用来进行集成。

## 别名

SCS。这种方法由 INNOQ 及其贡献者在 scs-architecture.org 上描述和维护，并受到了诸如 otto.de 告别其单体商店之类的大型电子商务重建项目的塑造。

## 意图

通过沿着领域的界线对系统进行垂直切分，并让集成保持松散，让好几个团队可以独立地构建、部署和运行一个大型网页应用程序的各个部分，并让每一个部分即使在其他部分宕掉时也能完成它的主要用例。

## 问题

设想一家网上零售商有一个大型网页应用程序：商品目录、搜索、购物车、结账、客户账户和订单历史，全都在一个代码库中，使用一个数据库。有八个团队在它上面工作。每一次发布都需要协调所有的团队，账户模式中的一次失败的迁移阻塞了结账团队的紧急修复，而构建需要四十分钟。

显而易见的做法是微服务，但这种做法的一个常见版本会造成新的问题。各个团队把后端切分成几十个小服务，而一个单独的前端团队维护着一个调用所有这些服务的大型单页应用。现在，每一个特性都需要修改一个后端服务以及共享的前端，所以团队之间仍然通过用户界面耦合在一起。显示一个订单页面需要同步调用订单、商品目录、定价和账户服务，所以如果其中任何一个很慢，页面就会很慢；如果其中任何一个宕掉了，页面就坏了。这个组织承担了一个分布式系统的运维成本，又保留了单体的大部分耦合（参见[分布式单体](../分布式单体/)）。

## 背景与制约因素

- **好几个团队需要独立地前进。** 发布协调是主要的瓶颈。
- **大多数特性属于一个业务领域。** 结账的修改很少需要修改商品目录。
- **用户看到的是一个产品。** 导航、外观和感觉以及登录必须在各个部分之间无缝衔接。
- **同步调用链是脆弱的。** 每一个运行时依赖都会让失败的概率和延迟成倍增加。
- **有些数据在各处都需要。** 商品名称和价格会出现在购物车、订单和搜索中。
- **太多的小部件是昂贵的。** 数百个服务需要许多组织所不具备的平台投入。

## 解决方案

把应用程序垂直地分解为自包含系统，每一个业务领域或[限界上下文](../限界上下文/)一个。每一个 SCS 都是一个完整的网页应用程序，有它自己的 UI、逻辑和存储，被独立地部署，并由一个团队拥有。scs-architecture.org 上列出的特征可以总结为：

- **自治。** 一个 SCS 包含其领域的所有数据、逻辑和 UI 渲染，并且可以独自完成它的主要用例。
- **自己的 UI。** 它提供它自己的网页。系统之间没有共享的 UI 层，尽管页面之间可以相互链接。
- **自己的数据和逻辑。** 每一个 SCS 都带着它自己的存储；只要所有者仍然是权威，其他系统数据的冗余副本就没有问题。
- **异步的依赖。** 在 SCS 自己的请求-响应周期之内，不会同步地调用其他系统。来自别处的数据被预先复制过来，或者请求被缓冲起来。
- **一个团队。** 每一个 SCS 由一个团队拥有，这个团队对它的代码有最终决定权。
- **可选的服务 API。** 一个 SCS 可以为移动应用或其他系统提供一个 API，但它的主要面孔是它的网页 UI。
- **没有共享的业务逻辑，很少共享的基础设施。** 诸如数据库驱动程序之类的库没有问题；共享的领域代码则不行。

集成以三种方式进行，按偏好的顺序排列：

1. **链接。** 从一个 SCS 导航到另一个 SCS 是一个普通的超链接，并通过重定向返回。这正是[超媒体](https://en.wikipedia.org/wiki/Hypermedia)在做它被设计来做的事情。
2. **嵌入（transclusion）。** 一个页面包含由另一个 SCS 提供的一个片段，例如带有登录状态的页头或者一个商品预告。这可以发生在服务器上（Edge Side Includes、Server Side Includes），也可以通过一个小脚本在浏览器中发生，这个脚本把一个链接替换为它的内容，使得即使片段失败，页面也仍然可用。
3. **异步的后端集成。** 系统发布事件或数据源；其他系统保留它们所需数据的本地副本，这是[事件携带状态转移](../事件携带状态转移/)与[最终一致性](https://en.wikipedia.org/wiki/Eventual_consistency)的一种应用。

## 结构

```mermaid
flowchart LR
    B[Browser] --> CAT
    B --> ORD
    B --> ACC
    subgraph CAT[Catalog SCS]
      CUI[Web UI] --> CL[Logic] --> CDB[(Catalog DB)]
    end
    subgraph ORD[Ordering SCS]
      OUI[Web UI] --> OL[Logic] --> ODB[(Orders DB +<br/>product replica)]
    end
    subgraph ACC[Account SCS]
      AUI[Web UI and header fragment] --> AL[Logic] --> ADB[(Accounts DB)]
    end
    CL -. product events .-> OL
    OUI -. links .-> CUI
    OUI -. transcludes header .-> AUI
```

浏览器直接与每一个 SCS 交谈，通常是通过一个按 URL 路径进行路由的反向代理。订购 SCS 渲染它自己的页面；它链接到由商品目录 SCS 提供的商品页面，并包含由账户 SCS 提供的页头片段。它所需要的商品数据以事件的形式从商品目录异步地到达，并被存储在本地，所以即使在商品目录正在重新部署的时候，显示订单和下订单也都能正常工作。

## 示例

下面的 TypeScript 是一个订购 SCS 的一部分。它把来自商品目录 SCS 的商品事件消费到一个本地副本中，并提供一个订单页面，这个页面链接到商品目录，并嵌入账户页头。它使用标准的 Fetch API `Request` 和 `Response` 类型，而不是一个框架。

```typescript
// Local replica of catalog data, owned by the catalog SCS, copied here.
interface ProductSnapshot {
  sku: string;
  name: string;
  priceCents: number;
  version: number;
}

interface ProductChanged {
  type: "ProductChanged";
  sku: string;
  name: string;
  priceCents: number;
  version: number;
}

interface ProductReplica {
  get(sku: string): Promise<ProductSnapshot | undefined>;
  upsertIfNewer(snapshot: ProductSnapshot): Promise<void>;
}

// Runs in the background; the catalog SCS can be down without affecting order pages.
export async function consumeCatalogEvents(events: AsyncIterable<ProductChanged>, replica: ProductReplica) {
  for await (const event of events) {
    await replica.upsertIfNewer({ sku: event.sku, name: event.name, priceCents: event.priceCents, version: event.version });
  }
}

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
interface Order { id: string; customerId: string; placedAt: string; lines: OrderLine[] }

interface OrderStore {
  find(orderId: string, customerId: string): Promise<Order | undefined>;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const money = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

export function orderPageHandler(orders: OrderStore, products: ProductReplica) {
  return async (request: Request, customerId: string): Promise<Response> => {
    const orderId = new URL(request.url).pathname.split("/").pop() ?? "";
    const order = await orders.find(orderId, customerId);
    if (!order) return new Response("Order not found", { status: 404 });

    const rows = await Promise.all(
      order.lines.map(async (line) => {
        const product = await products.get(line.sku);
        const name = escapeHtml(product?.name ?? line.sku);
        // Link to the catalog SCS: navigation is the loosest integration there is.
        return `<tr><td><a href="/catalog/products/${encodeURIComponent(line.sku)}">${name}</a></td>
          <td>${line.quantity}</td><td>${money(line.unitPriceCents * line.quantity)}</td></tr>`;
      }),
    );
    const total = order.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);

    const html = `<!doctype html>
<html lang="en">
<head><title>Order ${escapeHtml(order.id)}</title><link rel="stylesheet" href="/assets/shop.css"></head>
<body>
  <!-- Transclusion: a script swaps this link for the account SCS fragment; without it, the link still works. -->
  <a href="/account/fragments/header" data-transclude>Your account</a>
  <main>
    <h1>Order ${escapeHtml(order.id)}</h1>
    <table>${rows.join("")}</table>
    <p>Total: ${money(total)}</p>
  </main>
  <script src="/assets/transclude.js" defer></script>
</body>
</html>`;
    return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
  };
}
```

那个小小的客户端嵌入脚本，通常作为一个静态资源共享，看起来是这样的：

```typescript
// /assets/transclude.ts, compiled to transclude.js
for (const link of document.querySelectorAll<HTMLAnchorElement>("a[data-transclude]")) {
  fetch(link.href, { headers: { accept: "text/html" } })
    .then((res) => (res.ok ? res.text() : Promise.reject(new Error(String(res.status)))))
    .then((html) => {
      const wrapper = document.createElement("div");
      wrapper.innerHTML = html; // same-origin fragment served by the account SCS
      link.replaceWith(...wrapper.childNodes);
    })
    .catch(() => {
      // Leave the plain link in place: the order page still works.
    });
}
```

看一看订单页面没有做的事情。它在渲染时不会调用商品目录或账户系统。商品名称来自本地副本，导航使用链接，而页头在页面已经可用之后才到达浏览器。其他任何一个系统都可以处于宕机或部署之中，而客户仍然可以看到他们的订单。注意，订单明细行存储的是购买时的单价；副本提供的是显示用的名称，永远不提供过去订单的价格。

## 何时使用

- 一个大型网页应用程序由好几个团队构建，而它们之间的协调是主要的瓶颈。
- 领域可以拆分为少数几个清晰的业务领域（商品目录、结账、账户、履约），它们大多独立地变化。
- 产品主要是一个网页应用程序，所以通过链接和片段进行的 UI 集成是很自然的。
- 你在一步一步地替换一个单体，并希望每一个被提取出来的部分都是一个完整的、有用的应用程序。
- 你希望能够抵御部分停机，而无需构建和运维数百个服务。

## 何时不使用

- 一两个团队构建了整个东西；一个[模块化单体](../模块化单体/)能以低得多的成本给你大部分的结构。
- 用户体验要求在一个屏幕上跨领域进行紧密的、高度交互的集成，例如一个所有东西都一起更新的单一富客户端。
- 主要的消费者是移动应用或其他机器，而不是浏览器；以 UI 为中心的集成几乎没有带来什么。
- 领域纠缠得如此之深，以至于每一个特性都要跨越系统边界；先修正领域边界。
- 业务无法容忍各部分之间的最终一致性，例如一次价格修改必须在同一瞬间出现在各处。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 团队端到端地交付，包括 UI，而无需跨团队协调 | 在各个系统之间保持一致的外观和感觉，需要一份共享的风格指南和资源 |
| 失败留在一个系统之内；其他系统继续工作 | 复制的数据是最终一致的，并且需要事件管道 |
| 比微服务的单元更少、更大，所以运维开销更少 | 每一个系统都会重复一些基础设施：构建、部署、监控 |
| 每一个系统的技术选择可以不同 | 跨领域的页面（仪表盘、一个合并的搜索）很别扭 |
| 支持从一个单体逐步迁移 | 嵌入需要在性能、缓存和安全方面多加小心 |

核心矛盾在于自治与统一的体验之间。用户期望一个连贯的产品，这会把系统拉向共享的 UI 代码和系统之间的实时调用；团队需要独立性，这会把系统拉向彼此知之甚少的独立应用程序。SCS 通过把集成推向仍然行得通的最松散的那一点来解决这个矛盾：链接优先于片段，片段优先于后端调用，异步复制优先于同步查询。视觉上的一致性来自一份共享的风格指南和静态资源，而不是一个共享的前端代码库。

## 实现要点

- **沿着领域划定边界。** 使用[按业务能力分解](../按业务能力分解/)或限界上下文。一次错误的切分会迫使系统之间不断地产生流量。
- **按 URL 路径进行路由。** 一个把 /catalog 发送到一个系统、把 /orders 发送到另一个系统的反向代理，可以保持一个域名，并为片段避免跨源问题。
- **共享资源，而不是代码。** 一个带版本的 CSS 和图标包可以提供一致的外观，而不会让部署耦合在一起。
- **让片段优雅地降级。** 偏爱[渐进增强](../渐进增强/)：渲染一个可以工作的链接，并在可能时把它增强为被包含的内容。
- **带着版本进行复制。** 事件应当携带一个版本或时间戳，使副本可以忽略乱序的更新，就像 `upsertIfNewer` 所做的那样。
- **身份认证是共享的基础设施。** 带有在各个系统之间都有效的令牌或 Cookie 的[单点登录](../单点登录/)，是少数几样值得集中化的东西之一。
- **一个 SCS 在内部可以包含微服务。** 那是拥有它的团队的一个实现细节。

## 已知应用

- otto.de，德国的一家大型网上零售商，在 2010 年代初把它的商店重建为按业务领域划分的独立垂直系统，这种架构被广泛引用为 SCS 的一个例子。
- scs-architecture.org 网站维护着一份使用这种方法的组织所发表的案例研究清单。
- INNOQ，其顾问维护着 SCS 网站，已经在客户项目中应用并记录了这种方法。

## 相关模式

- [微服务架构](../微服务架构/)：SCS 可以被看作一种特化：更少、更大的单元，包含它们的 UI，并且避免相互之间的同步调用。
- [微前端](../微前端/)：按团队拆分前端；SCS 走得更远，让每一个部分都成为一个带有自己的后端和数据的完整应用程序。
- [模块化单体](../模块化单体/)：在一个可部署单元内部的同样的领域边界，常常是走向 SCS 的很好的第一步。
- [限界上下文](../限界上下文/)：通常定义一个 SCS 范围的领域驱动设计概念。
- [每服务一个数据库](../每服务一个数据库/)：SCS 遵循同样的拥有自己数据的规则。
- [事件携带状态转移](../事件携带状态转移/)：一个 SCS 保留其他系统数据的本地副本的方式。
- [垂直切片架构](../垂直切片架构/)：在一个代码库内部、在特性层面上的同样的垂直切分思想。
- [分布式单体](../分布式单体/)：SCS 被设计来避免的失败模式。

## 参考文献与延伸阅读

- INNOQ 及其贡献者，“Self-contained Systems”。<https://scs-architecture.org/>
- INNOQ 及其贡献者，“SCS vs. Microservices”。<https://scs-architecture.org/vs-ms.html>
- Eberhard Wolff，*Microservices: Flexible Software Architecture*，Addison-Wesley，2016 年。
- Michael Geers，*Micro Frontends in Action*，Manning，2020 年。<https://www.manning.com/books/micro-frontends-in-action>
- Cam Jackson，“Micro Frontends”，martinfowler.com，2019 年。<https://martinfowler.com/articles/micro-frontends.html>
- James Lewis 和 Martin Fowler，“Microservices”，martinfowler.com，2014 年。<https://martinfowler.com/articles/microservices.html>
- “ROCA: Resource-oriented Client Architecture”，常与 SCS 搭配使用的网页前端建议。<https://roca-style.org/>
- Sam Newman，*Building Microservices*，第 2 版，O'Reilly Media，2021 年。
