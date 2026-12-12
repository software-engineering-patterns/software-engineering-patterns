---
title: 微前端
slug: 微前端
category: user-interface
kind: pattern
summary: 把一个 Web 前端拆分为独立构建和部署的应用，每一个都由一个团队端到端地负责，并在浏览器中或服务器上把它们组合成一个单一的体验。
aliases:
  - 微前端架构
  - Micro Frontends
  - Microfrontends
tags:
  - frontend-architecture
  - team-topology
  - independent-deployment
  - composition
related:
  - 微服务架构
  - 服务于前端的后端
  - 应用外壳
  - 康威定律
  - 流对齐团队
  - 绞杀者无花果应用
  - 模块化单体
  - 服务端渲染
---
# 微前端

## 概要

微前端把微服务背后的思想应用到用户界面上。你不再拥有一个每个团队都要编辑的大型前端代码库，而是沿着业务的界线把界面拆分为更小的应用，它们被独立地构建、测试和部署，然后被组合成用户眼中的一个产品。每一个团队负责产品的一个切片，从数据库一直到像素。

## 别名

Micro Frontends、Microfrontends。有些团队描述的是一种特定的形式，例如“垂直切片”或“通过 Web Components 进行前端集成”，但那些都是同一个模式之内的实现选择。

## 意图

让好几个自治的团队按照他们自己的时间表、以他们自己的技术决策来交付一个 Web 产品的各个部分，而不让一列共享的前端发布火车成为瓶颈。

## 问题

设想一个有五个产品团队的网上零售商：搜索、产品详情、结账、账户和推荐。在后端，他们已经运行着各自独立的服务。在前端，他们共享一个[单页应用](https://en.wikipedia.org/wiki/Single-page_application)，有一个仓库、一次构建、一棵依赖树和一条部署流水线。

现在每一次发布都需要整个前端都是绿色的。在搜索团队完成一次合并了一半的重构之前，结账团队无法为一个支付表单发布修复。升级 UI 框架需要所有五个团队的协同努力。打包文件每个季度都在增长，因为没有人觉得自己对整体负责。诸如 `components/` 和 `utils/` 之类的共享文件夹的归属是模糊的，所以每个人都在编辑它们，而没有人敢删除任何东西。

后端的拆分给了团队自主权，而前端又悄悄地把它收了回去。你有了一个反过来的[分布式单体](../分布式单体/)：独立的服务位于一个单一的可部署界面之后。

## 背景与制约因素

- **团队自主与产品一致性。** 团队希望自由地选择、构建和交付。用户希望有一个一致的产品，有一种外观、一套导航和一次登录。
- **组织的形态会渗入软件。** [康威定律](https://en.wikipedia.org/wiki/Conway%27s_law)说，系统会映射出沟通的结构。一个由所有人负责的单一前端，往往会变成无人负责。
- **独立部署有运行时的代价。** 每一个单独构建的打包文件都可能携带它自己的一份框架、它自己的样式，以及它自己的数据获取。
- **共享的东西仍然需要共享。** 设计令牌、认证、分析和路由横切了每一个团队。
- **集成可以发生在构建时、服务器上、边缘或浏览器中。** 每一个集成点都有不同的延迟、缓存和耦合特性。
- **迁移很少是从零开始的。** 大多数团队采用这个模式是为了摆脱一个现有的单体，所以这种方法必须在很长一段时间里与遗留代码共存。

## 解决方案

按照业务能力而不是技术层次来分解用户界面。每一个微前端都是一个自包含的应用，它渲染产品的一个部分（一个页面、一个页面的一个区域，或者一个小部件），并由一个团队负责，理想情况下是负责其背后后端服务的同一个团队。一个薄的容器，通常被称为外壳（shell）或宿主（host），在运行时把它们组合起来。

参与者有：

- **容器（外壳）。** 负责页面框架、顶层路由、认证，以及哪一个微前端出现在哪里的决定。它应当包含尽可能少的业务逻辑。
- **微前端。** 独立构建和部署的打包文件，每一个都暴露一个小的、稳定的生命周期契约（通常是 `mount` 和 `unmount`，或者一个自定义元素）。
- **清单或注册表。** 一个从微前端名称到其当前构建的 URL 的运行时查找，使一个团队可以在不重新部署容器的情况下进行部署。
- **通信渠道。** 一种让微前端进行对话的、有意保持狭窄的方式：URL 变化、DOM 自定义事件，或者一个很小的发布-订阅总线。避免共享的可变状态。
- **共享的设计系统。** 一个有版本的令牌和组件库，它在不耦合部署的情况下给产品一致的外观。

Cam Jackson 在 martinfowler.com 上的文章中提出的关键规则是：团队通过显式的契约在运行时进行集成，而不是在构建时导入彼此的源代码。通过 npm 包进行的构建时集成能给你模块化的代码，却会把步调一致的发布带回来。

## 结构

```mermaid
flowchart TB
    Browser[Browser] --> Shell[Container shell]
    Shell --> Manifest[(Manifest: name to bundle URL)]
    Shell -->|"/search"| Search[Search micro-frontend]
    Shell -->|"/product/:id"| Product[Product micro-frontend]
    Shell -->|"/checkout"| Checkout[Checkout micro-frontend]
    Search --> SearchAPI[Search service]
    Product --> CatalogAPI[Catalog service]
    Checkout --> OrdersAPI[Orders service]
    Search -. custom events .-> Shell
    Checkout -. custom events .-> Shell
```

浏览器加载外壳，后者获取一个清单，其中列出了每一个微前端当前的打包文件 URL。在导航时，外壳决定哪一个微前端拥有这个路由，在需要时加载它的打包文件，并用一个 DOM 元素和一个小的上下文对象调用它的 `mount` 函数。每一个微前端都与它自己的后端交谈，通常是通过一个[服务于前端的后端](../服务于前端的后端/)层，并通过外壳或其他微前端可以监听的自定义事件来宣布横切的事实（例如“一件商品被加入了购物车”）。

## 示例

契约是最重要的产物，所以从那里开始。每一个微前端的入口模块都导出一个返回一个 `unmount` 函数的 `mount` 函数。

```typescript
// contract.ts, published as a tiny versioned package shared by all teams
export interface MountContext {
  basePath: string;                 // the route prefix this app owns
  locale: string;
  getAccessToken: () => Promise<string>;
  navigate: (path: string) => void; // ask the shell to change routes
}

export type Unmount = () => void;

export interface MicroFrontendModule {
  mount(element: HTMLElement, context: MountContext): Unmount | Promise<Unmount>;
}

export interface CartItemAddedDetail {
  sku: string;
  quantity: number;
}

declare global {
  interface WindowEventMap {
    "cart:item-added": CustomEvent<CartItemAddedDetail>;
  }
}
```

外壳在启动时读取一个清单，把路由映射到微前端，并用原生的动态 `import()` 加载打包文件，使每一个团队都可以在不触及外壳的情况下部署一个新的打包文件并更新清单。

```typescript
// shell.ts
import type { MicroFrontendModule, MountContext, Unmount } from "@shop/mfe-contract";

interface ManifestEntry {
  name: string;
  routePrefix: string;
  entryUrl: string; // for example https://cdn.example.com/checkout/2024-06-12.3/entry.js
}

class MicroFrontendHost {
  private current?: { name: string; unmount: Unmount };
  private readonly cache = new Map<string, Promise<MicroFrontendModule>>();

  constructor(
    private readonly outlet: HTMLElement,
    private readonly manifest: ManifestEntry[],
    private readonly baseContext: Omit<MountContext, "basePath">,
  ) {}

  async show(pathname: string): Promise<void> {
    const entry = this.manifest
      .filter((e) => pathname.startsWith(e.routePrefix))
      .sort((a, b) => b.routePrefix.length - a.routePrefix.length)[0];

    if (!entry) {
      this.outlet.textContent = "Page not found";
      return;
    }
    if (this.current?.name === entry.name) return; // the app handles its own sub-routes

    this.current?.unmount();
    this.current = undefined;
    this.outlet.replaceChildren();

    try {
      const module = await this.load(entry);
      const unmount = await module.mount(this.outlet, {
        ...this.baseContext,
        basePath: entry.routePrefix,
      });
      this.current = { name: entry.name, unmount };
    } catch (error) {
      console.error(`Failed to load micro-frontend "${entry.name}"`, error);
      this.outlet.textContent = "This part of the store is temporarily unavailable.";
    }
  }

  private load(entry: ManifestEntry): Promise<MicroFrontendModule> {
    let pending = this.cache.get(entry.name);
    if (!pending) {
      pending = import(/* webpackIgnore: true */ entry.entryUrl) as Promise<MicroFrontendModule>;
      this.cache.set(entry.name, pending);
    }
    return pending;
  }
}

async function startShell(): Promise<void> {
  const manifest = (await (await fetch("/mfe-manifest.json")).json()) as ManifestEntry[];
  const outlet = document.querySelector<HTMLElement>("#app")!;
  const badge = document.querySelector<HTMLElement>("#cart-count")!;

  const host = new MicroFrontendHost(outlet, manifest, {
    locale: navigator.language,
    getAccessToken: () => fetch("/auth/token").then((r) => r.text()),
    navigate: (path) => {
      history.pushState(null, "", path);
      void host.show(path);
    },
  });

  window.addEventListener("popstate", () => void host.show(location.pathname));
  window.addEventListener("cart:item-added", (event) => {
    badge.textContent = String(Number(badge.textContent ?? "0") + event.detail.quantity);
  });

  await host.show(location.pathname);
}

void startShell();
```

一个团队的微前端实现这个契约。它在内部可以使用任何框架；这一个使用普通的 DOM 代码，以保持示例简短。

```typescript
// product-detail/entry.ts, built and deployed by the product team
import type { MicroFrontendModule, CartItemAddedDetail } from "@shop/mfe-contract";

interface Product { sku: string; name: string; priceCents: number }

export const mount: MicroFrontendModule["mount"] = async (element, context) => {
  const sku = location.pathname.slice(context.basePath.length).replace(/^\//, "");
  const token = await context.getAccessToken();
  const response = await fetch(`/api/catalog/products/${encodeURIComponent(sku)}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const product = (await response.json()) as Product;

  const price = new Intl.NumberFormat(context.locale, { style: "currency", currency: "USD" })
    .format(product.priceCents / 100);

  const section = document.createElement("section");
  section.innerHTML = `<h1></h1><p class="price"></p><button type="button">Add to cart</button>`;
  section.querySelector("h1")!.textContent = product.name;
  section.querySelector(".price")!.textContent = price;

  const onAdd = () => {
    const detail: CartItemAddedDetail = { sku: product.sku, quantity: 1 };
    window.dispatchEvent(new CustomEvent("cart:item-added", { detail }));
  };
  section.querySelector("button")!.addEventListener("click", onAdd);
  element.append(section);

  return () => {
    section.querySelector("button")?.removeEventListener("click", onAdd);
    section.remove();
  };
};
```

注意什么是共享的，什么不是。团队共享一个只包含类型的契约包和一个 DOM 事件名称。他们不共享存储、路由器实例，或者彼此的组件。外壳捕获一次失败的加载，并降级那个区域而不是整个页面，这是[舱壁](../舱壁/)的前端版本。

## 何时使用

- 好几个团队（大约三个或更多）在一个 Web 产品上工作，并且不断地阻塞彼此的发布。
- 你的后端已经按照业务能力进行了拆分，而你希望前端的归属沿着同样的界线。
- 你正在逐步迁移一个遗留前端，需要旧代码和新代码在同样的页面上共存数月或数年。
- 产品的不同区域有着真正不同的变化速率、风险特征或性能需求。
- 你能够在一项平台工作上进行投入：一个外壳、一个清单、一个设计系统，以及跨越各个打包文件的可观测性。

## 何时不使用

- 一两个团队负责整个前端。一个具有清晰模块边界、结构良好的单一应用更简单，也更快。
- 产品很小，或者你会拆分的那些“区域”在每一个屏幕上都紧密地交织在一起。
- 性能预算很严格，你承受不起重复的框架运行时或额外的网络往返。
- 你想要它主要是为了让每一个团队选择一个不同的框架。技术自由是一个副作用，而不是一个目标；如果不加约束，它会产生一个不一致的产品和一个难以配备人员的代码库。
- 没有人会负责外壳、设计系统和集成测试。没有那项平台工作，微前端就会变成一种支离破碎的用户体验。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 团队独立地部署，并且只回滚他们自己的切片 | 当打包文件重复依赖时，总的有效载荷更大 |
| 更小、更聚焦的代码库，更容易理解 | 运维复杂性：清单、版本管理、多条流水线 |
| 归属与业务能力和后端服务保持一致 | 除非强制执行一个设计系统，否则会有视觉和行为上的不一致 |
| 可以逐步地从一个遗留前端迁移出来 | 横切关注点（认证、分析、路由）需要显式的设计 |
| 故障可以被隔离在页面的一个区域中 | 整个产品的端到端测试和本地开发更困难 |

核心矛盾在于团队自主与产品一致性之间。你给一个团队的每一份自由（它自己的框架、它自己的发布节奏、它自己的状态），都是你必须在别处找回的一份一致性，通常是通过一个共享的设计系统、一份严格的契约和一个平台团队。当团队之间的协调是你最大的成本时，微前端就会带来回报。当协调很廉价时，这个模式只会增加成本，而不会消除任何成本。

## 实现要点

- **选择一个集成点。** 服务器端组合（例如 [Edge Side Includes](https://en.wikipedia.org/wiki/Edge_Side_Includes) 或一个组合服务）能带来快速的首次绘制，并适用于[服务端渲染](../服务端渲染/)。在浏览器中进行运行时组合，如示例中那样，是最灵活的。通过包进行构建时组合是最容易的，但它放弃了独立部署。
- **把自定义元素用作一个中立的边界。** [Web Components](https://en.wikipedia.org/wiki/Web_Components) 让一个团队可以交付一个 `<product-reviews>` 元素，无论是什么框架，任何外壳都可以放置它。
- **有意识地共享运行时。** 诸如 webpack Module Federation 之类的工具可以在打包文件之间共享一份框架。共享的运行时减少了有效载荷，也重新引入了版本耦合，所以要小心地锁定版本。
- **隔离样式。** 给类名加前缀、使用 CSS Modules，或者渲染到一个 shadow root 中，使一个团队的 CSS 无法重新设置另一个团队的样式。
- **让通信保持很薄。** 优先使用 URL 和 DOM 事件。如果你发现自己在构建一个共享的全局存储，边界可能就是错的。
- **测试契约。** 像对待一个 API 那样对待挂载契约和事件负载。[消费者驱动契约](../消费者驱动契约/)同样适用于前端边界。
- **用绞杀者进行迁移。** 一次一个路径地把路由从遗留应用转到一个新的微前端，这是[绞杀者无花果应用](../绞杀者无花果应用/)的前端形式。

## 已知应用

- Cam Jackson 在 martinfowler.com 上的文章附带了一个可以运行的演示应用，而 ThoughtWorks 技术雷达在好几期中都介绍了这项技术。
- single-spa 是一个开源框架，它通过一个与示例类似的生命周期契约，在浏览器中组合微前端。
- Webpack 5 引入了 Module Federation，许多团队用它在独立部署的打包文件之间加载和共享代码。
- Michael Geers 的书和 micro-frontends.org 网站描述了一种在电子商务中使用的基于自定义元素的方法。

## 相关模式

- [微服务架构](../微服务架构/)：微前端把它延伸到界面上的那个后端模式。
- [服务于前端的后端](../服务于前端的后端/)：给每一个微前端一个为它量身定制的后端。
- [应用外壳](../应用外壳/)：容器外壳通常首先渲染的那个静态框架。
- [康威定律](../康威定律/)：促使进行拆分的组织力量。
- [流对齐团队](../流对齐团队/)：端到端地负责一个微前端的那种团队形态。
- [绞杀者无花果应用](../绞杀者无花果应用/)：从一个前端单体出发的通常迁移路径。
- [模块化单体](../模块化单体/)：当你需要边界而不需要独立部署时更简单的替代方案。
- [群岛架构](../群岛架构/)：同样用独立的部分组合一个页面，但目的是在一个代码库之内获得性能，而不是团队自主。

## 参考文献与延伸阅读

- Cam Jackson，“Micro Frontends”，martinfowler.com，2019 年。<https://martinfowler.com/articles/micro-frontends.html>
- Michael Geers，*Micro Frontends in Action*，Manning，2020 年。<https://www.manning.com/books/micro-frontends-in-action>
- Michael Geers，“Micro Frontends: extending the microservice idea to frontend development”。<https://micro-frontends.org/>
- Luca Mezzalira，*Building Micro-Frontends*，O'Reilly Media，2021 年。
- ThoughtWorks 技术雷达，“Micro frontends”。<https://www.thoughtworks.com/radar/techniques/micro-frontends>
- webpack 文档，“Module Federation”。<https://webpack.js.org/concepts/module-federation/>
- single-spa 文档。<https://single-spa.js.org/>
- MDN Web Docs，“Web Components”。<https://developer.mozilla.org/en-US/docs/Web/API/Web_components>
- Wikipedia，“Micro frontend”。<https://en.wikipedia.org/wiki/Micro_frontend>
