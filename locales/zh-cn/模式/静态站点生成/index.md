---
title: 静态站点生成
slug: 静态站点生成
category: user-interface
kind: pattern
summary: 在构建时把每一个页面渲染为普通的 HTML 文件，然后从一个 CDN 或文件服务器提供这些文件，不做任何按请求的渲染。
aliases:
  - SSG
  - 静态渲染
  - 预渲染
  - Static Rendering
  - Prerendering
tags:
  - rendering
  - build-time
  - web-performance
  - jamstack
related:
  - 服务端渲染
  - 群岛架构
  - 渐进增强
  - 旁路缓存
  - 直读缓存
  - 应用外壳
---
# 静态站点生成

## 概要

静态站点生成（SSG）把渲染从请求时移到了构建时。一个构建步骤获取内容，运行你的模板或组件，并为每一个 URL 写出一个完整的 HTML 文件。在生产环境中，一个 CDN 或普通的 Web 服务器分发这些文件，所以一次页面浏览既不需要运行应用代码，也不需要数据库查询。

## 别名

SSG、静态渲染（static rendering）、预渲染（prerendering）。这些工具被称为[静态站点生成器](https://en.wikipedia.org/wiki/Static_site_generator)。由预先构建的页面加上 API 和客户端 JavaScript 组成的更广泛的架构，曾以 Jamstack 的名义进行推广。

## 意图

通过在每一次变更时而不是每一次访问时完成全部的渲染工作，以 Web 所能允许的最快、最便宜、最可靠的方式提供页面。

## 问题

一家户外装备零售商运营着一个“指南”栏目：3,000 篇关于选择帐篷、寒冷天气中的分层穿衣和维护炉具的文章。每一篇指南一年只变化几次。如今这个栏目与结账运行在同一个服务器渲染的应用上。每一次页面浏览都会查询内容数据库、渲染模板并返回 HTML，尽管对于一个给定的 URL，答案在好几个月里对每一位访问者都是完全一样的。

当一份流行的户外运动通讯链接了一篇指南时，流量激增了五十倍。应用服务器负载飙升，共享的数据库变慢，结账也随之变慢。团队添加了一个页面缓存，然后又与缓存失效的缺陷作斗争。与此同时，网站的托管账单随着那些从不变化的内容的流量而增长。

浪费是显而易见的：系统把同样的 HTML 计算了数百万次，而它本可以只计算一次。

## 背景与制约因素

- **大多数页面变化的频率远低于被阅读的频率。** 文档、博客、营销页面和产品目录的读取量要高出好几个数量级。
- **文件是最便宜的、可以提供的东西。** 一个[内容分发网络](https://en.wikipedia.org/wiki/Content_delivery_network)从靠近用户的边缘位置提供静态文件，几乎具有无限的规模。
- **更少的活动部件意味着更少的故障。** 在请求路径中没有运行时服务器或数据库，就没剩下多少可以失败或被攻击的东西了。
- **新鲜度仍然很重要。** 编辑们希望修改在几分钟之内上线，而有些数据（价格、库存）一直在变化。
- **构建需要时间。** 在每一次编辑时都渲染 100,000 个页面既慢又浪费。
- **有些内容是个人的。** 一句登录后的问候或者一个购物车数量无法被烘焙进一个共享的文件中。

## 解决方案

把渲染与提供分离开来。在构建时，一个生成器枚举每一个路由，加载每一个路由所需要的数据，渲染 HTML，并把它连同资源一起写入一个输出目录。一个部署步骤把那个目录上传到静态托管，并使发生变化的文件失效或者为它们加上版本。内容的变化会触发一次新的构建，可以是完整的构建，也可以只针对受影响的页面。

参与者有：

- **内容来源。** Markdown 文件、一个无头 CMS、一个产品 API 或者一个数据库，只在构建期间被读取。
- **路由枚举器。** 生成要渲染的 URL 的完整列表，例如每一个指南的 slug 对应一个。
- **渲染器。** 把数据转换为 HTML 的模板或组件，与你在[服务端渲染](../服务端渲染/)中会使用的代码相同。
- **输出目录。** HTML、CSS、JavaScript、图片、一个站点地图和重定向，随时可以上传。
- **静态主机或 CDN。** 直接提供文件，对带有哈希的资源使用很长的缓存时间，对 HTML 使用较短的缓存时间。
- **重新构建触发器。** 一个 CMS webhook、一次 git push，或者一个启动完整构建或增量构建的计划任务。

任何必须是个人的或实时的东西，都在浏览器中叠加在上面：一个小脚本获取购物车数量，或者一座岛屿对一个库存指示器进行水合。页面本身对每一个人都保持一样。

## 结构

```mermaid
flowchart LR
    CMS[(Content sources)] --> Build
    subgraph Build[Build step]
        Routes[Enumerate routes] --> Render[Render HTML per route]
        Render --> Out[dist/ folder]
    end
    Out -->|upload| CDN[CDN edge locations]
    CMS -. webhook on publish .-> Build
    User[Browser] -->|GET /guides/tents| CDN
    User -. optional fetch for live data .-> API[Live API]
```

构建从内容来源读取并写出文件。请求永远不会到达构建或内容存储；它们止步于 CDN。当一位编辑发布内容时，一个 webhook 会启动对受影响路由的重新构建，而部署会换入新的文件。实时的或个人的数据（如果有的话）来自一个由浏览器调用的独立 API。

## 示例

这个 TypeScript 构建脚本生成指南栏目。它渲染每一篇指南，跳过内容没有变化的文件（使 CDN 保留它的缓存，并让部署保持很小），并写出一个站点地图。它只使用 Node 的内置模块。

```typescript
// build-guides.ts
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

interface Guide {
  slug: string;
  title: string;
  summary: string;
  bodyHtml: string;   // already sanitized by the CMS
  updatedAt: string;  // ISO 8601
}

const OUT_DIR = "dist";
const SITE = "https://www.outdoor-supply.example";

const escapeHtml = (s: string): string =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

function renderGuide(guide: Guide): string {
  const updated = new Date(guide.updatedAt).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(guide.title)} | Outdoor Supply Co.</title>
  <meta name="description" content="${escapeHtml(guide.summary)}">
  <link rel="canonical" href="${SITE}/guides/${guide.slug}/">
  <link rel="stylesheet" href="/assets/site.4f9c2a.css">
</head>
<body>
  <main>
    <h1>${escapeHtml(guide.title)}</h1>
    <p><time datetime="${guide.updatedAt}">Updated ${updated}</time></p>
    <article>${guide.bodyHtml}</article>
  </main>
  <script type="module" src="/assets/cart-badge.js"></script>
</body>
</html>`;
}

async function fetchGuides(): Promise<Guide[]> {
  const response = await fetch("https://cms.internal/api/guides?status=published", {
    headers: { authorization: `Bearer ${process.env.CMS_TOKEN ?? ""}` },
  });
  if (!response.ok) throw new Error(`CMS returned ${response.status}`);
  return (await response.json()) as Guide[];
}

async function writeIfChanged(file: string, content: string): Promise<boolean> {
  const existing = await readFile(file, "utf8").catch(() => undefined);
  if (existing === content) return false;
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, content, "utf8");
  return true;
}

export async function buildGuides(onlySlugs?: Set<string>): Promise<string[]> {
  const guides = await fetchGuides();
  const changed: string[] = [];

  for (const guide of guides) {
    if (onlySlugs && !onlySlugs.has(guide.slug)) continue;
    const file = path.join(OUT_DIR, "guides", guide.slug, "index.html");
    if (await writeIfChanged(file, renderGuide(guide))) changed.push(`/guides/${guide.slug}/`);
  }

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${guides.map((g) => `  <url><loc>${SITE}/guides/${g.slug}/</loc><lastmod>${g.updatedAt}</lastmod></url>`).join("\n")}
</urlset>`;
  if (await writeIfChanged(path.join(OUT_DIR, "sitemap.xml"), sitemap)) changed.push("/sitemap.xml");

  return changed;
}
```

一次完整的构建在每一次合并时在 CI 中运行。对于编辑上的修改，一个小的 webhook 处理器只重新构建被发布的那篇指南，并只从 CDN 中清除那些 URL。`purgeCdnPaths` 和 `uploadToCdn` 函数代表了你的托管服务提供商的 API。

```typescript
// on-publish.ts, runs as a serverless function or a CI job
import { buildGuides } from "./build-guides.js";

interface PublishEvent { type: "guide.published" | "guide.unpublished"; slug: string }

declare function uploadToCdn(paths: string[]): Promise<void>;
declare function purgeCdnPaths(paths: string[]): Promise<void>;

export async function handlePublish(event: PublishEvent): Promise<{ rebuilt: string[] }> {
  if (event.type === "guide.unpublished") {
    // Removing pages safely needs a full build so links and the sitemap stay consistent.
    const rebuilt = await buildGuides();
    await uploadToCdn(rebuilt);
    await purgeCdnPaths([...rebuilt, `/guides/${event.slug}/`]);
    return { rebuilt };
  }

  const rebuilt = await buildGuides(new Set([event.slug]));
  if (rebuilt.length > 0) {
    await uploadToCdn(rebuilt);
    await purgeCdnPaths(rebuilt);
  }
  return { rebuilt };
}
```

指南页面所交付的唯一 JavaScript 是 `cart-badge.js`，它在加载之后从一个 API 获取访问者的购物车数量。其他一切都是任何 CDN 都能在几毫秒内提供的文件，并且即使 CMS、构建系统或购物车 API 宕机，它们也能继续工作。

## 何时使用

- 内容对每一位访问者都是一样的，并且变化的频率远低于被阅读的频率：文档、博客、营销网站、帮助中心、指南、变更日志。
- 你需要在不扩展服务器的情况下挺过流量高峰，或者希望托管成本几乎不随流量而变化。
- 你想要一个最小的攻击面和非常高的可用性，在请求路径中没有应用服务器。
- 页面的数量是有限的，并且可以在构建时被枚举出来。
- 编辑们能够接受修改在一次构建之后才上线，通常是几秒到几分钟。

## 何时不使用

- 页面是个性化的、依赖于权限的，或者是根据有着无限组合的查询参数构建的（搜索结果、账户页面）。使用[服务端渲染](../服务端渲染/)。
- 数据必须精确到秒的新鲜度，例如库存水平、拍卖出价或实时比分，并且它们是页面的主要内容。
- 网站有数百万个不断变化的页面，所以即使是增量构建也跟不上。转而考虑带缓存的按需渲染。
- 你的内容团队需要即时预览尚未发布的草稿，而你又没有一个单独的预览环境。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 尽可能快的响应：来自附近边缘缓存的文件 | 在一次变更与下一次构建之间，内容是过时的 |
| 几乎零成本地随流量扩展 | 构建时间随页面数量增长；大型网站需要增量构建 |
| 运行时的故障点非常少，也几乎没有什么可攻击的 | 个人的或实时的数据需要单独的客户端或边缘逻辑 |
| 托管简单，通过重新部署一个较旧的构建就能轻松回滚 | 每一个可能的 URL 都必须在构建时已知 |
| 页面在没有 JavaScript 的情况下也能工作，并且可以被轻松地爬取 | 删除或重命名页面需要小心处理重定向和缓存 |

核心矛盾在于新鲜度与成本之间。在构建时进行渲染让每一个请求几乎都是免费的，而这也意味着每一个页面都是构建时数据的一个快照。增量构建、按需重新验证，以及为实时片段进行的小型客户端获取，让你可以用一点复杂性换来大量的新鲜度。当一个页面的大部分都需要是新鲜的时，你就是在与这个模式作对，应当按请求进行渲染。

## 实现要点

- **为资源而不是 HTML 加上版本。** 给 CSS 和 JavaScript 使用基于内容哈希的文件名，并设置长达一年的缓存时间；给 HTML 设置较短的缓存时间，或者在部署时清除它。
- **让构建成为增量的。** 追踪每一个页面依赖于哪些内容，只重新构建受影响的页面，并像示例那样跳过写出没有变化的输出。
- **考虑按需重新生成。** Next.js 中的增量静态再生成（Incremental Static Regeneration）以及类似的功能在首次请求时渲染一个页面，缓存它，并在一段时间之后或按需在后台重新生成它。这把 SSG 与[直读缓存](../直读缓存/)的行为融合在一起。
- **让部署保持原子性。** 在一个新的前缀下上传整个构建，并一次性地切换流量，使访问者永远不会看到新旧页面的混合。
- **为删除做好计划。** 为重命名的页面生成重定向和一个 404 页面；从 CDN 中清除被移除的 URL。
- **审慎地添加交互性。** 只对需要它的部分进行水合，使用[群岛架构](../群岛架构/)或者普通的[渐进增强](../渐进增强/)。
- **让构建响亮地失败。** 一个内容 API 的错误应当停止部署，而不是发布半个网站。

## 已知应用

- Jekyll（GitHub Pages 背后的引擎）、Hugo 和 Eleventy 是被广泛使用的静态站点生成器。
- Astro、Gatsby 和 Next.js（使用静态导出或增量静态再生成）从组件生成静态页面。
- Docusaurus 以及许多其他文档工具把产品文档发布为静态站点。
- GitHub Pages、Netlify、Cloudflare Pages，以及搭配 CloudFront 的 Amazon S3，是生成的站点的常见托管平台。

## 相关模式

- [服务端渲染](../服务端渲染/)：按请求进行的同样的渲染；当页面因访问者而异或者必须是新鲜的时候使用它。
- [群岛架构](../群岛架构/)：在不对整个页面进行水合的情况下，为静态页面添加交互区域。
- [渐进增强](../渐进增强/)：静态 HTML 是脚本在其上进行增强的基线。
- [直读缓存](../直读缓存/)：按需静态再生成在运行时的对应物。
- [旁路缓存](../旁路缓存/)：另一种避免重复渲染工作的方式，在请求时而不是构建时进行。
- [应用外壳](../应用外壳/)：一个为客户端渲染的应用准备的、静态的、被缓存的框架，而不是预先构建的内容页面。

## 参考文献与延伸阅读

- Jason Miller 和 Addy Osmani，“Rendering on the Web”，web.dev。<https://web.dev/articles/rendering-on-the-web>
- Lydia Hallie 和 Addy Osmani，“Static Rendering”，载于 *Learning Patterns*，patterns.dev。
- Mathias Biilmann 和 Phil Hawksworth，*Modern Web Development on the JAMstack*，O'Reilly Media，2019 年。
- Next.js 文档，“Incremental Static Regeneration (ISR)”。<https://nextjs.org/docs/app/guides/incremental-static-regeneration>
- Jamstack 社区网站。<https://jamstack.org/>
- Eleventy 文档。<https://www.11ty.dev/>
- Hugo 文档。<https://gohugo.io/>
- Wikipedia，“Static site generator”。<https://en.wikipedia.org/wiki/Static_site_generator>
- Wikipedia，“Static web page”。<https://en.wikipedia.org/wiki/Static_web_page>
