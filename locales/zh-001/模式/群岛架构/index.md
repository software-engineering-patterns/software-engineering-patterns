---
title: 群岛架构
slug: 群岛架构
category: user-interface
kind: pattern
summary: 在服务器上把一个页面渲染为静态 HTML，并且只对其中小的交互区域进行水合，每一个都作为一座独立的岛屿，而不是为整个页面启动一个 JavaScript 应用。
aliases:
  - 组件群岛
  - 部分水合
  - Component Islands
  - Partial Hydration
tags:
  - rendering
  - hydration
  - web-performance
  - javascript
related:
  - 服务端渲染
  - 静态站点生成
  - 渐进增强
  - 微前端
  - 延迟加载
  - 应用外壳
---
# 群岛架构

## 概要

群岛架构把一个网页看作一片由静态的、服务器渲染的 HTML 构成的海洋，其中有几座交互性的岛屿。每一座岛屿都是一个自包含的组件，它交付它自己的 JavaScript，并按照它自己的时间表独立地进行水合。页面上的其他一切都保持为普通的 HTML，浏览器运行它们不需要任何成本。

## 别名

组件群岛（Component Islands），这是 Etsy 的 Katie Sylor-Miller 在 2019 年创造的术语。部分水合（Partial Hydration）和选择性水合（Selective Hydration）描述的是其核心技术：对页面的部分而不是全部进行水合。

## 意图

通过让 JavaScript 的成本与页面中交互的部分成正比、而不是与整个页面成正比，以静态 HTML 的速度交付内容繁重的页面，同时在需要的地方保留丰富的交互性。

## 问题

想象一个户外装备商店的产品页面。它有一个页头、面包屑导航、一段很长的描述、规格、一个照片画廊、一个带有“加入购物车”按钮的尺码选择器、客户评价，以及一个页脚。其中大约只有 10% 会对用户输入做出反应。

团队用一个组件框架的典型[服务端渲染](../服务端渲染/)配置构建了它。服务器把整个页面渲染为 HTML，它很快就能到达。然后浏览器下载页面上每一个组件的 JavaScript，包括描述和页脚，并对整棵树进行[水合](https://en.wikipedia.org/wiki/Hydration_(web_development))：它重新运行每一个组件，以附加事件处理器并重建内存中的状态。在一部中端手机上，这需要好几秒钟。在此期间，“加入购物车”按钮是可见的，却没有反应，点击会丢失或被延迟。作为 Core Web Vitals 之一的 Interaction to Next Paint 看起来非常糟糕。

问题是结构性的。经典模型中的水合是全有或全无的：一个根、一个打包文件、一遍处理。页面的静态部分与交互部分支付同样的 JavaScript 税。

## 背景与制约因素

- **大多数内容是静态的。** 文章、产品描述、文档和营销页面主要是在渲染之后永不改变的文字和图片。
- **交互性仍然是必不可少的。** 购物车、搜索框、轮播和评论表单需要真正的客户端代码。
- **JavaScript 是最昂贵的字节。** 它必须在主线程上被下载、解析、编译和执行，而手机在这方面比笔记本电脑慢得多。
- **开发者喜欢组件。** 团队希望用一个组件模型、以共享的布局和 props 来编写整个页面，而不是转而去写手写的脚本。
- **并不是每一座岛屿都是紧急的。** 一个购物车按钮立刻就很重要；一个位于首屏下方很远处的评价轮播可以等到它滚动进入视野时再说。
- **岛屿是相互隔离的。** 如果岛屿共享大量的客户端状态，这个架构就会与你作对。

## 解决方案

在服务器上（在请求时或构建时）把整个页面渲染为 HTML。在渲染的同时，把每一个交互组件标记为一座岛屿：输出它的服务器渲染的 HTML，连同一个占位符，后者记录它是哪一个组件、它序列化后的 props，以及它应当在何时进行水合。交付一个很小的加载器脚本，它找到这些占位符，并为每一个占位符只加载那个组件的代码，只对那棵子树进行水合。

参与者有：

- **静态外壳。** 页面的服务器渲染的 HTML，包括每一座岛屿的初始 HTML。它自己不交付任何 JavaScript。
- **岛屿。** 一个带有它自己的入口模块和序列化 props 的交互组件。它独立于其他岛屿进行水合。
- **岛屿标记。** HTML 中的一个元素或一组属性，它命名组件、携带它的 props，并声明水合策略。
- **岛屿加载器。** 一个小的客户端脚本，它发现标记并安排水合：立即、在浏览器空闲时、在岛屿变得可见时，或者在一个媒体查询匹配时。
- **渲染器。** 渲染组件并输出标记的服务器端代码（通常是一个诸如 Astro 或 Fresh 之类的框架）。

在 2020 年普及了这个术语的 Jason Miller 把它与单个应用的渐进式水合进行了对比：岛屿是各自独立的根，所以一座缓慢或损坏的岛屿无法阻塞另一座，而静态内容永远不会成为任何 JavaScript 树的一部分。

## 结构

```mermaid
flowchart LR
    subgraph Server
        Page[Page template] --> Renderer
        Renderer --> HTML[HTML with island markers]
    end
    HTML --> Browser
    subgraph Browser
        Static[Static HTML: header, text, footer]
        I1[Island: AddToCart, hydrate on load]
        I2[Island: Reviews, hydrate when visible]
        Loader[Island loader]
    end
    Loader -->|"import('/islands/add-to-cart.js')"| I1
    Loader -->|"IntersectionObserver, then import"| I2
```

服务器生成完整的 HTML，所以页面在任何脚本运行之前就是可读的。加载器扫描标记，并为每一座岛屿应用所声明的策略。“加入购物车”岛屿立即加载。评价岛屿等待一个 [IntersectionObserver](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API) 回调，所以如果购物者在滚动之前就离开了，它的代码永远不会被下载。页头、描述和页脚则根本不会被水合。

## 示例

诸如 Astro 之类的框架会为你实现岛屿，但其机制小到足以直接展示。首先，一个服务器端的辅助函数在组件的服务器 HTML 周围渲染一个岛屿标记。Props 被序列化为一个属性中的 JSON，并经过转义。

```typescript
// server/islands.ts
export type HydrationStrategy = "load" | "idle" | "visible";

const escapeAttribute = (value: string): string =>
  value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

export function island<P extends object>(
  name: string,
  props: P,
  serverHtml: string,
  strategy: HydrationStrategy = "load",
): string {
  return `<div data-island="${name}" data-strategy="${strategy}" data-props="${escapeAttribute(
    JSON.stringify(props),
  )}">${serverHtml}</div>`;
}

// server/product-page.ts
import { island } from "./islands.js";
import { renderAddToCart } from "../islands/add-to-cart.js";
import { renderReviews } from "../islands/reviews.js";

interface Product {
  sku: string;
  name: string;
  descriptionHtml: string;
  sizes: string[];
  reviewCount: number;
}

export function renderProductPage(product: Product): string {
  const cartProps = { sku: product.sku, sizes: product.sizes };
  const reviewProps = { sku: product.sku, total: product.reviewCount };
  return `<!doctype html>
<html lang="en">
<head><title>${product.name}</title><script type="module" src="/islands/loader.js"></script></head>
<body>
  <h1>${product.name}</h1>
  <article>${product.descriptionHtml}</article>
  ${island("add-to-cart", cartProps, renderAddToCart(cartProps), "load")}
  ${island("reviews", reviewProps, renderReviews(reviewProps), "visible")}
</body>
</html>`;
}
```

每一个岛屿模块都导出一个生成普通 HTML 的服务器渲染器，以及一个在浏览器中让同样的 HTML 活起来的 `hydrate` 函数。即使水合从未发生，服务器 HTML 也是有用的：在这里，它是一个向购物车端点提交的真正的表单。

```typescript
// islands/add-to-cart.ts
export interface AddToCartProps { sku: string; sizes: string[] }

export function renderAddToCart({ sku, sizes }: AddToCartProps): string {
  const options = sizes.map((s) => `<option value="${s}">${s}</option>`).join("");
  return `<form method="post" action="/cart">
    <input type="hidden" name="sku" value="${sku}">
    <select name="size">${options}</select>
    <button type="submit">Add to cart</button>
    <output aria-live="polite"></output>
  </form>`;
}

export function hydrate(root: HTMLElement, props: AddToCartProps): void {
  const form = root.querySelector("form")!;
  const status = root.querySelector("output")!;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const size = new FormData(form).get("size");
    const response = await fetch("/api/cart/items", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sku: props.sku, size, quantity: 1 }),
    });
    status.textContent = response.ok ? "Added to your cart." : "Could not add the item. Please try again.";
  });
}
```

加载器是每一个页面都包含的唯一脚本。它把岛屿名称映射到动态导入的模块，所以每一座岛屿的代码都是一个单独的代码块。

```typescript
// islands/loader.ts
type IslandModule = { hydrate: (root: HTMLElement, props: unknown) => void };

const registry: Record<string, () => Promise<IslandModule>> = {
  "add-to-cart": () => import("./add-to-cart.js") as Promise<IslandModule>,
  reviews: () => import("./reviews.js") as Promise<IslandModule>,
};

async function hydrateIsland(root: HTMLElement): Promise<void> {
  const name = root.dataset.island ?? "";
  const load = registry[name];
  if (!load) return console.warn(`Unknown island "${name}"`);
  try {
    const module = await load();
    module.hydrate(root, JSON.parse(root.dataset.props ?? "{}"));
  } catch (error) {
    console.error(`Island "${name}" failed to hydrate; server HTML stays in place`, error);
  }
}

function schedule(root: HTMLElement): void {
  switch (root.dataset.strategy) {
    case "idle":
      if ("requestIdleCallback" in window) requestIdleCallback(() => void hydrateIsland(root));
      else setTimeout(() => void hydrateIsland(root), 200);
      break;
    case "visible": {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          void hydrateIsland(root);
        }
      }, { rootMargin: "200px" });
      observer.observe(root);
      break;
    }
    default:
      void hydrateIsland(root);
  }
}

document.querySelectorAll<HTMLElement>("[data-island]").forEach(schedule);
```

在这个页面上，浏览器立即下载加载器和购物车岛屿，只有当购物者滚动到评价岛屿附近时才下载它，而对标题和描述则什么都不下载。一座岛屿中的故障会让服务器 HTML 保持原样，并且不会影响另一座。

## 何时使用

- 内容繁重的网站：出版、文档、营销、电子商务的产品页面和分类页面、博客。
- 交互区域小、少，并且大多彼此独立的页面。
- 使用慢速手机或网络的受众，在那里 JavaScript 的执行时间主导着响应性。
- 你想要一个组件编写模型，却不想为整个页面的客户端渲染买单。
- 搜索引擎可见性和快速的首次绘制与交互性同样重要。

## 何时不使用

- 高度交互的应用，例如编辑器、仪表盘、聊天或设计工具，在那里屏幕的大部分都是有状态的。一个[单页应用](https://en.wikipedia.org/wiki/Single-page_application)或者带水合的完整 SSR 更合适。
- 岛屿需要共享大量的状态，例如一个在每一次按键时都重写结果网格的过滤面板。协调许多座岛屿比一个根的成本更高。
- 跨页面保持持久状态的客户端导航是一项核心需求（例如一个持续播放的音乐播放器）。群岛页面通常是多页应用。
- 你的团队致力于使用一个其服务器渲染器无法输出独立根的框架，而切换的成本超过了性能上的收益。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| JavaScript 的成本随交互性而不是页面大小而增长 | 在岛屿之间共享状态需要显式的管道（事件、存储、URL） |
| 重要的部分能获得快速的首次绘制和早期的交互性 | 默认是整页导航；类似应用的过渡需要额外的工作 |
| 静态内容在没有 JavaScript 的情况下也能工作，并且完全可以被索引 | 决定岛屿的边界和策略本身就是一项设计任务 |
| 岛屿各自独立地失败 | 除非打包器共享框架运行时，否则每一座岛屿都会重复一部分运行时 |
| 延迟策略避免了加载用户永远不需要的代码 | 与 SPA 框架相比，工具不够成熟，示例也更少 |

核心矛盾在于页面级的性能与应用级的内聚之间。一棵被水合的树让跨组件的状态、过渡和路由变得容易，并在每一次页面浏览时为此收费。岛屿让每一个页面都很廉价，而每当两个交互部分需要对话时，就把协调的成本推给你。当页面主要是一份文档时选择岛屿；当页面主要是一个应用时选择单个应用。

## 实现要点

- **让服务器 HTML 有意义。** 在岛屿内部渲染真正的表单和链接，使它们在水合之前就能工作。这是按组件应用的[渐进增强](../渐进增强/)。
- **转义序列化的 props。** Props 通过 HTML 属性或内联 JSON 传输；对它们进行转义，并且永远不要序列化机密信息。
- **有意识地选择策略。** 在加载时水合首屏的控件，在可见时水合首屏下方的小部件，而在空闲时水合类似分析的附加功能。
- **通过平台共享状态。** 自定义 DOM 事件、URL 或一个很小的共享信号存储可以跨越岛屿工作。如果岛屿需要持续的双向同步，就把它们合并成一座岛屿。
- **当心水合不匹配。** 对于同样的 props，服务器和客户端必须渲染同样的标记；日期、随机 ID 和区域格式化是常见的罪魁祸首。
- **服务器岛屿反转了这个思想。** 有些框架还允许一个大部分是静态的页面把一个小的个性化区域推迟到一次后续的服务器请求中，这把岛屿与[静态站点生成](../静态站点生成/)和缓存结合在一起。

## 已知应用

- Astro 默认把页面构建为静态 HTML，并对用 `client:load`、`client:idle`、`client:visible` 或 `client:media` 指令标记的组件进行水合。
- Fresh，一个 Deno Web 框架，在服务器上渲染，并且只为放在它的 islands 目录中的组件交付 JavaScript。
- 正如 Jason Miller 所指出的，Katie Sylor-Miller 首次使用“组件群岛”这个术语，是在 Etsy 的前端架构工作中。
- Eleventy 提供了一个 `is-land` Web 组件，用于在静态站点上进行岛屿式的水合。

## 相关模式

- [服务端渲染](../服务端渲染/)：生成 HTML；经典的 SSR 对它的全部进行水合，而岛屿只对其中的部分进行水合。
- [静态站点生成](../静态站点生成/)：岛屿在构建时渲染的页面上效果很好。
- [渐进增强](../渐进增强/)：岛屿在组件粒度上所应用的原则。
- [微前端](../微前端/)：同样组合一个页面中的独立部分，但目的是给团队自主权，而不是节省 JavaScript。
- [延迟加载](../延迟加载/)：可见时和空闲时水合策略背后的延迟思想。
- [应用外壳](../应用外壳/)：相反的侧重点，为类似应用的导航缓存一个 JavaScript 外壳。

## 参考文献与延伸阅读

- Jason Miller，“Islands Architecture”，jasonformat.com，2020 年。<https://jasonformat.com/islands-architecture/>
- Lydia Hallie 和 Addy Osmani，“Islands Architecture”，载于 *Learning Patterns*，patterns.dev。
- Jason Miller 和 Addy Osmani，“Rendering on the Web”，web.dev。<https://web.dev/articles/rendering-on-the-web>
- Astro 文档，“Islands architecture”。<https://docs.astro.build/en/concepts/islands/>
- Astro 文档，“Template directives reference”。<https://docs.astro.build/en/reference/directives-reference/>
- Fresh 文档。<https://fresh.deno.dev/>
- web.dev，“Interaction to Next Paint (INP)”。<https://web.dev/articles/inp>
- Wikipedia，“Hydration (web development)”。<https://en.wikipedia.org/wiki/Hydration_(web_development)>
