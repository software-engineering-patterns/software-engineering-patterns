---
title: 应用外壳
slug: 应用外壳
category: user-interface
kind: pattern
summary: 把一个 Web 应用拆分为一个小的、被缓存的外壳（布局、导航、核心脚本和样式），它能从设备上立即加载，以及被获取到其中的动态内容。
aliases:
  - 应用外壳架构
  - 应用外壳模型
  - Application Shell Architecture
  - App Shell Model
tags:
  - progressive-web-apps
  - service-worker
  - offline
  - performance
  - frontend
related:
  - 骨架屏
  - 服务端渲染
  - 渐进增强
  - 群岛架构
  - 静态站点生成
  - 旁路缓存
  - 优雅降级
  - 微前端
---
# 应用外壳

## 概要

应用外壳是绘制一个应用的用户界面框架所需要的最少的 HTML、CSS 和 JavaScript：页头、导航、布局，以及获取并渲染内容的代码。一个 [service worker](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API) 在首次访问时缓存这个外壳，所以之后的每一次访问都会立即从设备上绘制出框架，即使网络很慢或者根本没有网络，而只有内容需要通过网络传输。这是原生应用工作方式的 Web 版本：应用只安装一次，数据在运行时获取。

## 别名

应用外壳架构（application shell architecture）、应用外壳模型（app shell model）。这个术语来自 Addy Osmani 和 Matt Gaunt 于 2015 年在 Google 关于[渐进式 Web 应用](https://en.wikipedia.org/wiki/Progressive_web_app)（PWA）的工作。

## 意图

通过把稳定的界面框架与变化的内容分离开来，并把框架缓存在设备上，让对一个 Web 应用的重复访问能够即时而可靠地渲染出有意义的结构，而与网络质量无关。

## 问题

一家现场服务公司给它的技术人员提供了一个 Web 应用，用于查看他们每天的工作列表、工作详情和零件库存。技术人员在地下室、乡村现场和停车场里工作。每一次他们打开应用，浏览器都会请求 HTML、一个 400 KB 的 JavaScript 打包文件、样式、字体和图标，然后调用工作 API。在信号很强的连接上，这需要两秒钟。在一个只有一格信号的地下室里，这需要 25 秒钟的白屏，或者干脆以浏览器的“无网络连接”页面失败告终。

令人沮丧的是，这些字节自昨天以来几乎没有任何变化。页头、底部导航、工作卡片的布局以及渲染它们的 JavaScript 在各次访问之间都是完全一样的，只有在团队进行部署时才会变化。浏览器的 HTTP 缓存能帮上一点忙，但 HTML 文档本身在每一次导航时仍然要从网络获取，所以一个缓慢或缺失的网络仍然意味着一个空白的屏幕。真正需要网络的是工作列表：几千字节的 JSON。

## 背景与制约因素

- **重复访问占主导地位。** 许多应用（电子邮件、聊天、仪表盘、内部工具）每天被同样的人打开很多次。
- **网络是不可靠的。** 移动连接会中断、停滞，并在快速和毫无用处之间变化，有时就在同一分钟之内。“假 Wi-Fi”（lie-fi，一个声称可以工作却几乎不工作的连接）比离线更糟。
- **首次绘制塑造了感知。** 用户在第一秒钟之内就会对一个应用作出判断；一个立即出现的框架能为内容赢得耐心。
- **外壳和内容以不同的速率变化。** 框架随每一次部署而变化，内容每分钟都在变化。
- **新鲜度很重要。** 一个被缓存的外壳必须在你部署时更新，而不能让用户在一个旧版本上滞留好几个星期。
- **搜索引擎和首次访问。** 在外壳加载之后由客户端 JavaScript 获取的内容，在首次访问时比服务器渲染的 HTML 更慢，也更难被索引。

## 解决方案

把应用分为两个部分，并以不同的方式缓存它们。

**外壳**是静态的框架：一个带有布局和导航的 HTML 文档、关键 CSS、用于路由和渲染的 JavaScript、图标和字体。它不包含任何特定于用户或对时间敏感的数据。一个 service worker 在安装时以一个带有版本的缓存名称预缓存这个外壳，并为每一个导航请求从缓存中提供它。一次部署会产生一个新的外壳版本；新的 service worker 把它安装在旧版本旁边，并在激活时切换过去。

**内容**是一切动态的东西：API 响应、用户数据、帖子中的图片。外壳的 JavaScript 在运行时获取它们，并为每一种资源选择一种缓存策略：对必须新鲜的数据使用网络优先，对可以稍微滞后的数据使用 stale-while-revalidate，对诸如带哈希的图片之类不可变的资源使用缓存优先。

参与者有：

- **外壳文档和资源**：最少的 HTML、CSS 和 JavaScript，其中没有烘焙进任何内容。
- **Service worker**：一个浏览器在后台、在页面与网络之间运行的脚本；它预缓存外壳，用外壳响应导航，并应用内容缓存策略。
- **外壳缓存**：一个持有外壳资源的、带有版本的缓存。
- **内容加载器**：外壳中的客户端代码，它获取数据，把它渲染到内容区域中，并显示加载状态和离线状态（通常是一个[骨架屏](../骨架屏/)）。
- **更新流程**：检测一个新的外壳版本、并在一个安全的时刻激活它的逻辑。

应用外壳是一种客户端缓存架构。它常常与[服务端渲染](../服务端渲染/)形成对比，后者由服务器为每一个 URL 返回完整的 HTML。两者可以结合起来：一个服务器可以先流式传输外壳，之后再传输内容，而一个 service worker 可以缓存服务器渲染的外壳片段。

## 结构

```mermaid
sequenceDiagram
    participant B as Browser page
    participant SW as Service worker
    participant C as Shell cache
    participant N as Network
    Note over SW,C: First visit: install precaches shell
    SW->>N: fetch shell assets
    N-->>SW: shell.html, app.js, app.css
    SW->>C: store under shell-v42
    Note over B,N: Later visits
    B->>SW: navigate to /jobs/123
    SW->>C: match shell.html
    C-->>SW: cached shell
    SW-->>B: shell (instant paint)
    B->>SW: GET /api/jobs/123
    SW->>N: network first
    N-->>SW: JSON (or failure)
    SW-->>B: JSON, or cached copy, or offline error
    B->>B: render content into shell
```

在首次访问时，页面正常加载，而 service worker 在后台安装，预缓存外壳。在之后的访问中，每一次导航都从外壳缓存中得到响应，而不触及网络，所以框架会立即绘制出来。外壳的脚本随后请求内容；service worker 尝试网络，如果有缓存的响应就回退到它，而外壳要么渲染数据，要么渲染一个离线状态。

## 示例

下面的 service worker 预缓存一个带有版本的外壳，为每一次导航提供外壳，对工作 API 使用网络优先并以缓存作为回退，并在激活时删除旧的外壳缓存。构建工具通常会生成带有内容哈希的资源列表。

```typescript
/// <reference lib="webworker" />
const sw = self as unknown as ServiceWorkerGlobalScope;

const SHELL_VERSION = "shell-v42";
const DATA_CACHE = "data-v1";
const SHELL_URL = "/shell.html";
const SHELL_ASSETS = [SHELL_URL, "/assets/app.3f9c1a.js", "/assets/app.91ab07.css", "/assets/icons.svg"];

sw.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL_VERSION).then((cache) => cache.addAll(SHELL_ASSETS)));
});

sw.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.filter((n) => n.startsWith("shell-") && n !== SHELL_VERSION).map((n) => caches.delete(n)),
      );
      await sw.clients.claim();
    })(),
  );
});

sw.addEventListener("message", (event) => {
  if (event.data === "activate-new-shell") void sw.skipWaiting();
});

sw.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== sw.location.origin || request.method !== "GET") return;

  if (request.mode === "navigate") {
    event.respondWith(serveShell());
  } else if (url.pathname.startsWith("/api/jobs")) {
    event.respondWith(networkFirst(request));
  } else if (SHELL_ASSETS.includes(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
});

async function serveShell(): Promise<Response> {
  const cached = await caches.match(SHELL_URL, { cacheName: SHELL_VERSION });
  return cached ?? fetch(SHELL_URL);
}

async function cacheFirst(request: Request): Promise<Response> {
  return (await caches.match(request)) ?? fetch(request);
}

async function networkFirst(request: Request): Promise<Response> {
  const cache = await caches.open(DATA_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await cache.match(request);
    return cached ?? Response.json({ error: "offline" }, { status: 503 });
  }
}
```

页面一侧注册 service worker，在外壳内部进行路由，并把内容渲染到 `<main>` 元素中。当一个新的外壳正在等待时，它会告诉用户，而不是在用户毫不知情的情况下把代码换掉。

```typescript
interface Job {
  id: string;
  customer: string;
  address: string;
  scheduledFor: string;
  status: "scheduled" | "in-progress" | "done";
}

const main = document.querySelector<HTMLElement>("main");
if (!main) throw new Error("shell markup missing <main>");

async function loadJson<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(response.status === 503 ? "You are offline" : `HTTP ${response.status}`);
  return (await response.json()) as T;
}

function card(title: string, lines: string[]): HTMLElement {
  const article = document.createElement("article");
  const heading = document.createElement("h2");
  heading.textContent = title;
  article.append(heading, ...lines.map((text) => Object.assign(document.createElement("p"), { textContent: text })));
  return article;
}

async function renderRoute(target: HTMLElement, pathname: string): Promise<void> {
  target.setAttribute("aria-busy", "true");
  try {
    const match = /^\/jobs\/([\w-]+)$/.exec(pathname);
    if (match?.[1]) {
      const job = await loadJson<Job>(`/api/jobs/${match[1]}`);
      target.replaceChildren(card(job.customer, [job.address, job.scheduledFor, job.status]));
    } else {
      const jobs = await loadJson<Job[]>("/api/jobs?date=today");
      target.replaceChildren(...jobs.map((j) => card(j.customer, [j.address, j.status])));
    }
  } catch (error) {
    target.replaceChildren(card("Could not load", [error instanceof Error ? error.message : "Unknown error"]));
  } finally {
    target.setAttribute("aria-busy", "false");
  }
}

document.addEventListener("click", (event) => {
  const link = (event.target as Element | null)?.closest("a[data-route]");
  if (!(link instanceof HTMLAnchorElement)) return;
  event.preventDefault();
  history.pushState(null, "", link.pathname);
  void renderRoute(main, link.pathname);
});
window.addEventListener("popstate", () => void renderRoute(main, location.pathname));

async function registerShell(): Promise<void> {
  if (!("serviceWorker" in navigator)) return; // the app still works, just without the offline shell
  const registration = await navigator.serviceWorker.register("/sw.js");
  registration.addEventListener("updatefound", () => {
    const next = registration.installing;
    next?.addEventListener("statechange", () => {
      if (next.state === "installed" && navigator.serviceWorker.controller) {
        showUpdateBanner(() => next.postMessage("activate-new-shell"));
      }
    });
  });
  navigator.serviceWorker.addEventListener("controllerchange", () => location.reload());
}

declare function showUpdateBanner(onAccept: () => void): void;

void renderRoute(main, location.pathname);
void registerShell();
```

在一位技术人员的第二次访问中，页头、导航和空的工作卡片会在几分之一秒内从设备上绘制出来。如果地下室没有信号，工作列表会回退到上一次缓存的响应，而对于任何它从未见过的东西，外壳会显示一条离线消息。

## 何时使用

- 用户经常回访的单页应用，例如电子邮件、即时通讯、项目工具、仪表盘和现场应用。
- 用户使用移动网络或不可靠的网络，而加载期间的一个空白屏幕是一项真实的成本。
- 界面框架在各个路由之间是稳定的，而内容可以在客户端根据一个 API 进行渲染。
- 你想要可安装的、支持离线的行为：从主屏幕启动，在短暂的网络中断期间继续工作。
- 部署足够频繁，以至于你有一条能够为外壳资源加上版本和哈希的构建流水线。

## 何时不使用

- 内容网站（新闻、文档、营销页面），在那里大多数访问都是来自搜索的首次访问。[服务端渲染](../服务端渲染/)或[静态站点生成](../静态站点生成/)能带来更快的首次访问和更好的索引。
- 主要是内容、交互性很少的页面。[群岛架构](../群岛架构/)或者普通的服务器渲染 HTML 更合适。
- 当“外壳”会是应用的大部分时。如果每一个路由都有不同的布局，就几乎没有什么稳定的框架可以缓存。
- 当你无法承诺管理 service worker 的更新时。一个有缺陷的 service worker 可能会把用户钉在一个损坏的版本上，直到它被修复和替换。
- 当应用必须在没有 JavaScript 的情况下工作时。应用外壳在设计上就是由 JavaScript 驱动的；改为从[渐进增强](../渐进增强/)出发。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 几乎即时的重复加载，与网络质量无关 | 首次访问并不更快，而且可能因为额外下载 service worker 而更慢 |
| 可以离线工作或在糟糕的连接上工作，至少对框架而言 | 内容仍然需要网络，或者一种有意设计的数据缓存策略 |
| 把每次访问的字节数减少到只有内容 | 客户端渲染的内容在搜索索引和首次访问性能方面较弱 |
| 感觉像一个原生应用，并支持安装 | Service worker 的生命周期和缓存版本管理增加了真实的复杂性 |
| 把稳定的框架与动态的内容清晰地分离开来 | 如果更新处理不当，就有提供过时代码的风险 |

核心矛盾在于重复访问的速度与首次访问的速度和新鲜度之间。把框架缓存在设备上让第一百次访问变得快速而可靠，而首次访问要为安装和客户端渲染付出代价，并且每一次部署都必须通过一个你不再完全控制的缓存来传播。这个模型对于人们长时间使用的应用表现出色，而对于人们只是路过的网站则会让你付出代价。现在许多团队把两者融合起来：为了速度和索引，在服务器上渲染或流式传输首次访问，然后让一个 service worker 为之后的每一次访问缓存外壳。

## 实现要点

- **让外壳保持很小。** 只包含框架所需要的东西：布局、导航、关键 CSS、路由和渲染代码。对特定于路由的逻辑进行代码拆分，并延迟地加载它。
- **为一切加上版本。** 使用基于内容哈希的资源名称和一个带有版本的缓存名称，并在激活时删除旧的缓存。
- **规划更新流程。** 一个新的 service worker 会等到所有使用旧版本的标签页都关闭为止。要么接受这一点，要么像示例中那样显示一个“有可用更新”的横幅，它调用 `skipWaiting` 并重新加载。无条件地调用 `skipWaiting` 可能会把旧页面与新代码混在一起。
- **准备一个逃生舱口。** 交付一种注销或替换一个损坏的 service worker 的方法，并且永远不要以很长的 HTTP 缓存时间缓存 service worker 脚本本身。
- **为每一种资源选择内容策略。** 对工作列表使用网络优先，对参考数据使用 stale-while-revalidate，对带哈希的资源使用缓存优先。Jake Archibald 的离线食谱（offline cookbook）对这些策略进行了归类。
- **设计离线状态。** 显示被缓存的东西，标明数据的时效，并把用户的修改排队以便稍后同步，而不是悄无声息地失败。
- **用一个库来处理管道工作。** Workbox 提供了预缓存、路由，以及一个为导航提供外壳的导航路由辅助工具。
- **进行测量。** 分别观察首次访问和重复访问的指标；这个模式会改善其中一个，却可能损害另一个。

## 已知应用

- Google 的渐进式 Web 应用指南和示例引入了这个模型，而 Workbox 用预缓存和导航路由实现了它。
- Angular 的 service worker 为导航请求从它的缓存中提供一个经过配置的索引文档，这就是框架形式的应用外壳模型。
- 许多部署到静态主机上的单页应用为每一个路由提供同一个 `index.html`，这是同一个思想在服务器端的那一半。
- Create React App 最初的 service worker 配置预缓存构建产物，并以回退到 `index.html` 的方式响应导航，这是一个换了名字的应用外壳。

## 相关模式

- [骨架屏](../骨架屏/)：在数据加载时用占位符填充外壳的内容区域。
- [服务端渲染](../服务端渲染/)：用于首次访问和索引的替代方案；两者常常结合使用，由服务器先流式传输外壳。
- [静态站点生成](../静态站点生成/)：更适合内容繁重、大部分是静态的网站。
- [群岛架构](../群岛架构/)：带有隔离的交互区域的服务器渲染页面，与客户端渲染的外壳侧重点相反。
- [渐进增强](../渐进增强/)：把 service worker 和离线外壳看作在一个可以工作的基线之上的增强。
- [旁路缓存](../旁路缓存/)：service worker 内部的内容缓存策略遵循同样的直读逻辑。
- [优雅降级](../优雅降级/)：当网络失败时，外壳会以减少的内容继续工作。
- [微前端](../微前端/)：一个应用外壳常常在它的内容区域中承载独立部署的微前端。

## 参考文献与延伸阅读

- Addy Osmani 和 Matt Gaunt，“Instant Loading Web Apps with an Application Shell Architecture”，Chrome for Developers 博客。<https://developer.chrome.com/blog/app-shell>
- Chrome for Developers，“Service workers and the application shell model”，Workbox 文档。<https://developer.chrome.com/docs/workbox/app-shell-model>
- web.dev，“Architecture”，Learn PWA 课程。<https://web.dev/learn/pwa/architecture>
- Alex Russell，“Progressive Web Apps: Escaping Tabs Without Losing Our Soul”，Infrequently Noted，2015 年。<https://infrequently.org/2015/06/progressive-apps-escaping-tabs-without-losing-our-soul/>
- Jake Archibald，“The Offline Cookbook”，web.dev（现在的标题为“Common techniques to build offline applications”）。<https://web.dev/articles/offline-cookbook>
- Jeremy Keith，*Going Offline*，A Book Apart，2018 年。<https://abookapart.com/products/going-offline>
- MDN Web Docs，“Service Worker API”。<https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API>
- Chrome for Developers，“workbox-routing”。<https://developer.chrome.com/docs/workbox/modules/workbox-routing>
- Wikipedia，“Progressive web app”。<https://en.wikipedia.org/wiki/Progressive_web_app>
