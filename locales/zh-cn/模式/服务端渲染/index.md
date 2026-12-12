---
title: 服务端渲染
slug: 服务端渲染
category: user-interface
kind: pattern
summary: 为每一个请求在服务器上生成一个页面的 HTML，使浏览器可以在运行应用 JavaScript 之前、甚至根本不运行它的情况下，显示有意义的内容。
aliases:
  - SSR
  - 通用渲染
  - 同构渲染
  - Universal Rendering
  - Isomorphic Rendering
tags:
  - rendering
  - hydration
  - web-performance
  - seo
related:
  - 静态站点生成
  - 群岛架构
  - 渐进增强
  - 应用外壳
  - 骨架屏
  - 服务于前端的后端
  - 旁路缓存
  - 微前端
---
# 服务端渲染

## 概要

使用服务端渲染（SSR）时，服务器为每一个请求运行你的视图代码，并以页面的完整 HTML 作为响应，其中已经填好了数据。HTML 一到达，浏览器就可以绘制内容。如果页面需要交互性，客户端 JavaScript 随后会对那段 HTML 进行“水合”，而不是从头构建页面。

## 别名

SSR。通用渲染（universal rendering）和同构渲染（isomorphic rendering）描述的是现代的变体，在那里同样的组件既在服务器上运行，也在浏览器中运行。传统的服务器端模板（PHP、JSP、Rails 视图）是同一个思想，只是没有客户端水合。

## 意图

缩短用户看到真正内容之前的时间，让每一个页面都可以在不执行 JavaScript 的情况下被索引和分享，并把数据获取移到靠近数据的地方，同时仍然允许在加载之后获得丰富的客户端体验。

## 问题

考虑一个零售商的订单追踪页面，它被构建为一个客户端渲染的[单页应用](https://en.wikipedia.org/wiki/Single-page_application)。一位客户在一部信号很弱的手机上点击了一封发货邮件中的一个链接。服务器返回一个几乎为空的 HTML 文档，其中有一个 `<div id="root"></div>` 和一个 400 KB 的脚本。手机下载这个脚本，解析并运行它，应用启动，发现路由，调用订单 API，等待响应，最后渲染出订单状态。在客户看到一个字之前，这是三次顺序的网络往返，外加繁重的主线程工作。页面显示一个加载指示器长达四五秒钟。

同一个页面在其他地方的表现也很糟糕。聊天应用中的链接预览显示一张空白的卡片，因为它们的爬虫不运行 JavaScript。有些搜索爬虫会延迟地或部分地索引这个页面。屏蔽了脚本的客户，或者脚本从一个不稳定的 CDN 加载失败的客户，什么也看不到。

根本的问题在于，在应用运行之前，浏览器无法显示任何东西，而在应用被下载之前，它也无法运行。

## 背景与制约因素

- **感知到的速度驱动着行为。** 首个有意义内容出现的时间，例如以 Largest Contentful Paint 来衡量，会强烈地影响跳出率和转化率。
- **服务器靠近数据。** 一台与数据库位于同一区域的服务器，能在几毫秒内获取一部手机需要数百毫秒才能获取的东西。
- **爬虫和预览想要 HTML。** [搜索引擎优化](https://en.wikipedia.org/wiki/Search_engine_optimization)和社交预览在初始响应中包含内容时效果最好。
- **渲染会消耗服务器 CPU。** 现在每一个请求都要运行视图代码，这需要容量，并会增加[首字节时间](https://en.wikipedia.org/wiki/Time_to_first_byte)。
- **交互性仍然需要 JavaScript。** 渲染出的 HTML 在真正就绪之前看起来就已经就绪了，而水合可能让它在一段时间内没有响应。
- **个性化的数据难以缓存。** 因用户而异的页面，无法像静态文件那样轻易地从一个共享的缓存中提供。

## 解决方案

在每一个请求上，服务器解析路由，获取页面所需要的数据，把视图渲染为一个 HTML 字符串或流，并把它连同嵌入的数据一起发送出去。在通用的变体中，浏览器随后会下载同样的组件并进行水合：它把事件处理器附加到现有的 DOM 上，并把嵌入的数据作为初始状态采用，而无需重新获取。

参与者有：

- **请求处理器。** 把 URL 映射到一个页面，并负责状态码、重定向和缓存头。
- **数据加载器。** 在服务器上、靠近服务的地方获取页面所需要的东西，通常是并行地进行。
- **渲染器。** 把组件或模板加上数据转换为 HTML。流式渲染器会在缓慢的数据就绪之前就把 head 和早期的标记刷新出去。
- **序列化的状态。** 用于渲染的数据，被安全地嵌入 HTML 中，使客户端不必再次获取它。
- **水合脚本（可选）。** 把行为附加到服务器渲染的 DOM 上的客户端代码。

SSR 回答一个问题：HTML 在哪里、在什么时候生成。它的回答是“在服务器上，按请求”。[静态站点生成](../静态站点生成/)的回答是“在服务器上，在构建时”。[群岛架构](../群岛架构/)保留了 SSR 的 HTML，并改变了其中被水合的部分有多少。

## 结构

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Web server
    participant API as Orders service
    B->>S: GET /orders/A1001
    S->>API: fetch order A1001
    S-->>B: stream head and page header
    API-->>S: order data
    S-->>B: stream order HTML and serialized state
    B->>B: paint content (no JavaScript needed)
    B->>S: GET /assets/order-page.js
    B->>B: hydrate: attach handlers, adopt state
```

服务器在订单数据到达之前就开始响应，所以浏览器可以开始获取样式表并绘制框架。当数据到达时，服务器渲染并刷新其余的部分。到那时，页面就是可读的了。客户端脚本随后进行水合，让诸如“取消订单”之类的按钮变得可交互，而无需重新请求订单。

## 示例

这个示例使用 Node 内置的 HTTP 服务器和普通的模板函数，让你可以看到每一个活动的部分；诸如 Next.js、Nuxt、SvelteKit 和 Remix 之类的框架会自动完成同样的步骤。服务器分两次刷新以流式传输页面，并安全地嵌入状态。

```typescript
// server.ts
import { createServer, type ServerResponse } from "node:http";

interface Order {
  id: string;
  status: "processing" | "shipped" | "delivered" | "canceled";
  items: { name: string; quantity: number }[];
  cancellable: boolean;
}

const escapeHtml = (s: string): string =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

// JSON inside <script> must not contain "</script>", so escape every "<".
const serializeState = (value: unknown): string =>
  JSON.stringify(value).replaceAll("<", "\\u003c");

function renderOrder(order: Order): string {
  const items = order.items
    .map((i) => `<li>${escapeHtml(i.name)} &times; ${i.quantity}</li>`)
    .join("");
  const cancel = order.cancellable
    ? `<form method="post" action="/orders/${escapeHtml(order.id)}/cancel">
         <button type="submit">Cancel order</button>
       </form>`
    : "";
  return `<h1>Order ${escapeHtml(order.id)}</h1>
    <p class="status" data-status>${order.status}</p>
    <ul>${items}</ul>${cancel}`;
}

async function fetchOrder(id: string): Promise<Order | undefined> {
  const response = await fetch(`http://orders.internal/v1/orders/${encodeURIComponent(id)}`, {
    signal: AbortSignal.timeout(1_500),
  });
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`orders service returned ${response.status}`);
  return (await response.json()) as Order;
}

async function handleOrderPage(id: string, res: ServerResponse): Promise<void> {
  const orderPromise = fetchOrder(id); // start fetching before writing anything
  orderPromise.catch(() => {}); // handled below; avoid an unhandled rejection while we write the head

  res.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "private, no-store", // personalized page
  });
  res.write(`<!doctype html><html lang="en"><head>
    <meta charset="utf-8"><title>Your order</title>
    <link rel="stylesheet" href="/assets/site.css">
    <script type="module" src="/assets/order-page.js"></script>
    </head><body><header>Outdoor Supply Co.</header><main id="order">`);

  try {
    const order = await orderPromise;
    if (!order) {
      res.end(`<p>We could not find that order.</p></main></body></html>`);
      return;
    }
    res.end(`${renderOrder(order)}</main>
      <script type="application/json" id="initial-state">${serializeState(order)}</script>
      </body></html>`);
  } catch (error) {
    console.error("order page render failed", error);
    res.end(`<p>Order details are temporarily unavailable. Please refresh in a moment.</p></main></body></html>`);
  }
}

createServer((req, res) => {
  const match = /^\/orders\/([\w-]+)$/.exec(req.url ?? "");
  if (req.method === "GET" && match) {
    void handleOrderPage(match[1], res);
    return;
  }
  res.writeHead(404).end("Not found");
}).listen(3000);
```

因为在正文开始流式传输时，状态行已经被发送出去了，所以一个不存在的订单会得到一条友好的消息，状态码为 200。如果在这种情况下正确的状态码很重要，就在调用 `writeHead` 之前等待数据，并且只在那之后流式传输缓慢的部分。在尽早流式传输和先知道状态之间做出选择，是 SSR 中真正的设计决策之一。

客户端脚本对页面进行水合。模块脚本是延迟执行的，所以它在文档被解析之后才运行。它读取嵌入的状态，而不是再次调用 API，并把取消表单升级为一个就地的动作。没有这个脚本，表单仍然可以作为一次普通的 POST 工作。

```typescript
// order-page.ts (browser)
interface Order { id: string; status: string; cancellable: boolean }

const stateElement = document.getElementById("initial-state");
if (stateElement?.textContent) {
  const order = JSON.parse(stateElement.textContent) as Order;
  const statusElement = document.querySelector<HTMLElement>("[data-status]")!;
  const form = document.querySelector<HTMLFormElement>("#order form");

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector("button")!;
    button.disabled = true;
    const response = await fetch(`/api/orders/${encodeURIComponent(order.id)}/cancel`, { method: "POST" });
    if (response.ok) {
      statusElement.textContent = "canceled";
      form.remove();
    } else {
      button.disabled = false;
      statusElement.textContent = `${order.status} (cancellation failed, please try again)`;
    }
  });
}
```

## 何时使用

- 内容必须在首次加载时快速出现，尤其是在移动网络和低端设备上。
- 页面是个性化的，或者变化得太频繁而无法预先构建，例如账户页面、搜索结果，或者依赖于库存的列表。
- 搜索排名、链接预览，或者对没有 JavaScript 的客户端的可访问性很重要。
- 页面所需要的数据位于你的服务器附近，而从浏览器中获取它需要好几次往返。
- 你想要一个同时用于服务器和客户端的组件模型，使同样的视图既渲染初始的 HTML，也渲染后来的更新。

## 何时不使用

- 内容对每一位访问者都是一样的，并且很少变化。[静态站点生成](../静态站点生成/)能从一个 CDN 更快、更便宜地提供它。
- 应用位于登录之后，一次要使用好几个小时，而首次加载的速度不太重要（内部仪表盘、编辑器）。一个带有[应用外壳](../应用外壳/)的客户端渲染应用更简单。
- 你的服务器无法在高峰期承受渲染负载，而你对渲染出的输出也没有缓存方案。
- 页面的大部分是交互性的，所以水合的成本几乎与客户端渲染一样高，而 SSR 主要只是增加了一次快速却没有响应的首次绘制。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 快速的首次内容绘制，在脚本加载时没有空白页面 | 每个请求都要消耗服务器 CPU 和内存；需要容量规划 |
| 内容在没有 JavaScript 的情况下也可以被索引和预览 | 除非进行流式传输，否则首字节时间会随最慢的数据依赖而增长 |
| 数据获取在靠近服务的地方并行地进行 | 水合可能让一个页面可见却没有响应 |
| 适用于渐进增强：表单和链接在脚本之前就能工作 | 代码必须在两种环境中运行；仅限浏览器的 API 需要保护 |
| 按请求的渲染自然地处理了个性化 | 个性化的 HTML 很难在边缘进行缓存 |

核心矛盾在于“看到”的速度与“做到”的速度之间。SSR 让页面尽早可见，而在它的通用形式中，它随后会要求浏览器下载并执行同样的组件，以使页面变得可交互。如果水合很繁重，你只是移动了等待，而不是消除了它，用户可能会点击尚未响应的按钮。流式传输、选择性水合和岛屿都是为了缩小这个差距而存在的。

## 实现要点

- **在数据缓慢时进行流式传输。** 尽早刷新 head，使浏览器在服务器等待数据的同时开始加载 CSS 和字体。React 的 `renderToPipeableStream` 以及类似的 API 通过 suspense 边界做到这一点。
- **避免水合不匹配。** 服务器和客户端必须生成相同的标记。时间戳、随机 ID、区域设置和时区格式化，以及渲染代码中对 `window` 的检查，都是常见的原因。
- **安全地序列化状态。** 转义嵌入的 JSON 中的 `<`，以防止脚本注入，并且永远不要嵌入用户不应当看到的数据。
- **缓存你所能缓存的。** 用[旁路缓存](../旁路缓存/)缓存数据，在一个 CDN 上以较短的生存时间缓存匿名页面，并把个性化的响应标记为 `private`。
- **为数据获取设定预算。** 对每一次上游调用都使用超时，使一个缓慢的服务无法拖住整个响应。
- **首先为没有 JavaScript 的情况进行设计。** 服务器 HTML 中真正的链接和表单让水合成为一种增强，而不是一项要求；参见[渐进增强](../渐进增强/)。
- **在真实的设备上进行测量。** 分别追踪 Largest Contentful Paint 和 Interaction to Next Paint；SSR 通常会改善前者，却可能让后者变差。

## 已知应用

- Next.js、Nuxt、SvelteKit、Remix 以及 Angular 的服务器渲染支持，为它们各自的框架提供了带水合的通用 SSR。
- React 提供了用于流式服务器渲染的 `renderToPipeableStream` 和用于客户端水合的 `hydrateRoot`。
- 诸如 Ruby on Rails、Django、Laravel 和 ASP.NET MVC 之类的经典服务器渲染框架，用模板按请求渲染 HTML。
- Hotwire（Turbo）和 htmx 通过获取服务器渲染的 HTML 片段而不是 JSON 来构建交互性。

## 相关模式

- [静态站点生成](../静态站点生成/)：在构建时而不是按请求进行渲染；对于所有访问者共享的内容，这是更好的选择。
- [群岛架构](../群岛架构/)：保留服务器渲染的 HTML，并且只对交互区域进行水合。
- [渐进增强](../渐进增强/)：让服务器 HTML 在脚本加载之前就有用的设计原则。
- [应用外壳](../应用外壳/)：客户端渲染的替代方案，它缓存一个 UI 框架，并在之后获取内容。
- [骨架屏](../骨架屏/)：一个流式 SSR 可以在数据尚未就绪时刷新出去的占位符。
- [服务于前端的后端](../服务于前端的后端/)：一个 SSR 服务器常常充当它的页面的 BFF。
- [旁路缓存](../旁路缓存/)：通过缓存上游数据，让按请求的渲染保持快速。
- [微前端](../微前端/)：可以在服务器上进行组合，每一个团队的片段都由 SSR 渲染。

## 参考文献与延伸阅读

- Jason Miller 和 Addy Osmani，“Rendering on the Web”，web.dev。<https://web.dev/articles/rendering-on-the-web>
- Lydia Hallie 和 Addy Osmani，“Server-side Rendering”，载于 *Learning Patterns*，patterns.dev。
- React 文档，“renderToPipeableStream”。<https://react.dev/reference/react-dom/server/renderToPipeableStream>
- React 文档，“hydrateRoot”。<https://react.dev/reference/react-dom/client/hydrateRoot>
- web.dev，“Largest Contentful Paint (LCP)”。<https://web.dev/articles/lcp>
- web.dev，“Interaction to Next Paint (INP)”。<https://web.dev/articles/inp>
- Wikipedia，“Hydration (web development)”。<https://en.wikipedia.org/wiki/Hydration_(web_development)>
- Wikipedia，“Server-side scripting”。<https://en.wikipedia.org/wiki/Server-side_scripting>
