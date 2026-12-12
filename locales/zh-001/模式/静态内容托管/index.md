---
title: 静态内容托管
slug: 静态内容托管
category: cloud
kind: pattern
summary: 直接从对象存储和一个内容分发网络提供那些不会因请求而改变的文件（脚本、样式表、图片、下载、整个静态网站），而不是从你的应用服务器提供。
aliases:
  - 静态网站托管
  - 静态资源卸载
  - Static Website Hosting
  - Static Asset Offloading
tags:
  - cloud
  - performance
  - cost
  - content-delivery
  - caching
related:
  - 代客密钥
  - 网关卸载
  - 旁路缓存
  - 服务于前端的后端
  - 一次构建-多次部署
  - 自动扩缩容
  - 地理节点
---
# 静态内容托管

## 概要

静态内容托管把那些对每一位用户都相同的文件（JavaScript 包、CSS、字体、图片、视频、文档，或者一个完整的预构建网站）从你的应用服务器中移出来，放进一个直接通过 HTTP 提供它们的存储服务中，通常位于一个内容分发网络后面。这样，你的计算资源只处理那些需要运行代码的请求。你付出的更少，页面加载得更快，而一张营销图片上的流量尖峰不再与结账争夺 CPU。

## 别名

静态网站托管（Static Website Hosting，Azure 和 Amazon S3 的功能名称）、静态资源卸载（Static Asset Offloading）。更广泛的“Jamstack”方法以这种方式构建一整个网站，并从浏览器调用 API 来处理任何动态的东西。

## 意图

从为这项工作而构建的、靠近用户的基础设施交付不变的资源，使应用服务器只把它们的容量花在需要应用逻辑的工作上。

## 问题

设想一家在线商店，它的 Node.js 服务器渲染商品页面，同时也提供 `/assets/*`：一个 900 KB 的 JavaScript 包、每个类别几百张商品照片、Web 字体，以及一个 PDF 尺码指南。每一次页面浏览都会触发 40 到 60 个资源请求。在正常的一天里，服务器能够应付，但每一个资源请求仍然要占用一个连接，从磁盘或内存中读取一个文件，并通过承载 API 流量的同一个网络接口推送字节。

然后，一次营销活动在上午 9:00 通过电子邮件发出。流量在几分钟之内跃升了十倍。[自动扩缩容](../自动扩缩容/)添加了实例，但大部分新增的负载是图片和脚本，所以你在为通用计算资源付费来复制文件。新加坡的用户要等待每一个资源从你的单一区域跨越太平洋传过来。一次在一半服务器上替换了 `app.js`、而另一半服务器仍然保留着旧版本的部署，会产生几分钟的页面损坏，因为来自一台服务器的 HTML 引用了一个下一台服务器所没有的包。

这些工作都不需要你的代码。它需要的是存储、带宽，以及被放置在靠近用户的地方的缓存。

## 背景与制约因素

- **大多数字节是静态的。** 在一个典型的 Web 应用程序中，资源在传输的字节数和请求数上都占主导地位，而动态响应很小。
- **计算的每字节成本很高。** 应用实例每提供一 GB 数据的成本，远远高于对象存储加上一个[内容分发网络](https://en.wikipedia.org/wiki/Content_delivery_network)（CDN）。
- **延迟就是距离。** 一个 CDN 从靠近用户的边缘位置提供服务；一个单一的源站区域做不到这一点。
- **从用户的角度看，部署必须是原子的。** HTML 和它所引用的资源必须在一次发布之间保持一致。
- **缓存是一把双刃剑。** 长的缓存生命期让交付变得廉价而快速，但也会让错误在浏览器和边缘缓存中逗留下去。
- **有些“静态”内容是私有的。** 发票和付费下载是不变的文件，但仍然需要授权。
- **两个源站让浏览器变得复杂。** 单独的域名带来了跨源资源共享（CORS）、cookie 范围以及内容安全策略的问题。

## 解决方案

把静态文件发布到一个本身就能应答 HTTP 请求的存储服务上，并在它前面放置一个 CDN。让应用程序输出指向 CDN 而不是指向它自己的 URL。给每一个构建出来的资源一个基于内容哈希的文件名，使它可以被缓存一年并且永远不需要失效，而让那一小组入口文档（`index.html`、一个清单）保持很短的缓存生命期。

参与者：

- **构建流水线**：产生静态工件，并用其内容的一个哈希为它们的文件名打上指纹。
- **存储源站**：持有这些文件的一个对象存储或静态网站主机（Azure Blob Storage 静态网站、Amazon S3、Google Cloud Storage）。
- **CDN**：在边缘位置缓存响应，终止 TLS，进行压缩，并保护源站。
- **应用程序**：只提供动态响应，并根据一个把逻辑名称映射到带哈希名称的清单生成资源 URL。
- **客户端**：浏览器或应用，它直接从 CDN 获取资源。

## 结构

```mermaid
flowchart LR
    Build[Build pipeline] -->|upload hashed files| Store[(Object storage origin)]
    Build -->|publish manifest| App[Application servers]
    User[Browser] -->|HTML and API calls| App
    User -->|scripts, styles, images| CDN[CDN edge]
    CDN -->|cache miss| Store
    App -->|HTML with CDN URLs| User
```

构建先把带指纹的资源上传到存储中，然后发布应用程序用来渲染 URL 的清单。浏览器只向应用程序请求 HTML 和 API 数据；其他每一个请求都去往最近的 CDN 边缘，边缘在未命中时从存储获取，然后从缓存提供服务。因为每当内容改变时资源的名称就会改变，所以旧的和新的发布可以在存储中共存，而一个页面永远不会引用一个不存在的文件。

## 示例

应用程序一侧有两项工作：在构建期间带着正确的元数据上传资源，以及在运行时渲染指向 CDN 的 URL。这个 TypeScript 构建步骤遍历输出目录，对每一个文件进行哈希，带着一个不可变的缓存策略上传它，并最后写入一个清单。

```typescript
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

export interface ObjectStore {
  put(key: string, body: Buffer, headers: { contentType: string; cacheControl: string }): Promise<void>;
  exists(key: string): Promise<boolean>;
}

const CONTENT_TYPES: Record<string, string> = {
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
  ".json": "application/json",
};

const IMMUTABLE = "public, max-age=31536000, immutable";
const SHORT = "public, max-age=60, must-revalidate";

async function* walk(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}

export async function publishAssets(distDir: string, store: ObjectStore, release: string): Promise<Record<string, string>> {
  const manifest: Record<string, string> = {};

  for await (const file of walk(distDir)) {
    const logical = path.relative(distDir, file).split(path.sep).join("/");
    const body = await readFile(file);
    const ext = path.extname(file).toLowerCase();
    const hash = createHash("sha256").update(body).digest("hex").slice(0, 12);
    const key = `assets/${logical.slice(0, logical.length - ext.length)}.${hash}${ext}`;

    // Content-addressed keys never change meaning, so skip files already uploaded.
    if (!(await store.exists(key))) {
      await store.put(key, body, {
        contentType: CONTENT_TYPES[ext] ?? "application/octet-stream",
        cacheControl: IMMUTABLE,
      });
    }
    manifest[logical] = key;
  }

  // The manifest goes last: nothing references new files until they all exist.
  const manifestBody = Buffer.from(JSON.stringify(manifest, null, 2));
  await store.put(`manifests/${release}.json`, manifestBody, { contentType: CONTENT_TYPES[".json"], cacheControl: SHORT });
  return manifest;
}
```

在运行时，应用程序加载它这次发布的清单，并把逻辑名称转换成 CDN URL。一个缺失的条目会在开发环境中大声地失败，而不是在生产环境中产生一个损坏的链接。

```typescript
export class AssetUrls {
  constructor(
    private readonly cdnBaseUrl: string,
    private readonly manifest: Readonly<Record<string, string>>,
  ) {}

  static async load(cdnBaseUrl: string, release: string): Promise<AssetUrls> {
    const response = await fetch(new URL(`manifests/${release}.json`, cdnBaseUrl));
    if (!response.ok) throw new Error(`Asset manifest for ${release} not found: HTTP ${response.status}`);
    return new AssetUrls(cdnBaseUrl, (await response.json()) as Record<string, string>);
  }

  url(logicalPath: string): string {
    const key = this.manifest[logicalPath];
    if (!key) throw new Error(`Unknown asset "${logicalPath}"; was it included in the build?`);
    return new URL(key, this.cdnBaseUrl).toString();
  }
}

// Usage in a product page renderer
const assets = await AssetUrls.load("https://static.shop.example/", process.env.RELEASE_ID ?? "dev");

export function renderProductPage(product: { name: string; imagePath: string }): string {
  return `<!doctype html>
<html>
  <head>
    <link rel="stylesheet" href="${assets.url("styles/main.css")}">
    <script type="module" src="${assets.url("js/app.js")}"></script>
  </head>
  <body>
    <h1>${product.name}</h1>
    <img src="${assets.url(product.imagePath)}" alt="${product.name}">
  </body>
</html>`;
}
```

（一个真实的渲染器会对 `product.name` 进行 HTML 转义；这里省略了它，以把重点放在 URL 上。）在基础设施一侧，存储账户或存储桶被配置为 CDN 的源站，公共读取只被允许通过 CDN 进行，在边缘启用了压缩，而 HTML 文档本身由应用程序以 `Cache-Control: no-cache` 提供，使一次新的发布在下一次页面加载时就能生效。

## 何时使用

- 你的应用程序提供相当数量的脚本、样式、图片、字体、视频或下载。
- 你有一个单页应用程序或一个网站生成器，它的输出是普通的文件加上 API 调用。
- 用户分布在各个区域，而资源的延迟显现在页面加载指标中。
- 流量是突发性的，而你希望由一个 CDN 而不是通过扩展计算资源来吸收尖峰。
- 你希望部署时旧的和新的资源版本可以共存，使进行中的页面能够继续工作。

## 何时不使用

- 内容是按用户或按请求个性化的，无法被有意义地缓存；无论它的文件扩展名是什么，那都是动态内容。
- 应用程序是一个只有少数几位用户、位于一个网络上的内部工具，在那里一个第二源站会增加设置和 CORS 的工作，而没有可度量的收益。
- 法规或合同禁止把文件放在第三方的边缘基础设施上，或者要求它们留在一个 CDN 无法保证的司法管辖区之内。
- 文件需要一个签名 URL 或令牌无法表达的按请求授权逻辑；通过应用程序或一个[守门人](../守门人/)提供它们。
- 内容每秒变化许多次（实时比分、股票行情）；静态地缓存它只会增加陈旧性而节省不了工作。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 大幅降低成本：存储和 CDN 出站流量比计算便宜得多 | 两个必须按正确顺序发布的部署目标 |
| 从靠近用户的边缘位置获得更低的延迟 | 当你把命名弄错时，缓存失效很慢，有时代价很高 |
| 应用服务器把容量留给动态的工作 | 跨源的关注点：CORS、cookie 范围、内容安全策略 |
| CDN 吸收流量尖峰以及一部分拒绝服务流量 | 对头、日志和错误页面的控制比你自己的服务器所能提供的更少 |
| 旧的和新的资源版本共存，所以部署更安全 | 私有内容需要一个单独的机制，例如签名 URL |

核心矛盾在于可缓存性与新鲜度之间。最便宜、最快的资源是在每一个边缘和每一个浏览器中都被缓存一年的资源，而那恰恰是在它出错时你无法快速修复的资源。基于内容哈希的文件名解决了大部分的矛盾：一个资源的 URL 每当它的字节改变时就会改变，所以你永远不需要使它失效，而只有那一小组入口文档保持很短的生命期。团队受到伤害的地方在于中间地带，像 `/logo.png` 这样被缓存一天的无版本名称，会在不同的用户之间表现得不可预测。

## 实现要点

- **在切换之前上传。** 先推送资源，然后是清单，然后部署应用程序或 HTML。在回滚时只对清单颠倒顺序。保留好几个发布的旧资源；浏览器中被缓存的 HTML 仍然会引用它们。
- **为你长期缓存的所有东西打上指纹。** 诸如 Vite、webpack 和 esbuild 之类的打包工具会输出带哈希的文件名。把它们与 `Cache-Control: public, max-age=31536000, immutable` 搭配使用（缓存规则参见 [RFC 9111](https://www.rfc-editor.org/rfc/rfc9111)）。
- **显式地设置内容类型。** 对象存储常常会猜错，而一个以 `application/octet-stream` 并带有 `X-Content-Type-Options: nosniff` 提供的样式表将无法加载。
- **锁定源站。** 只允许来自 CDN 的读取（源站访问身份、私有端点或一个共享的秘密头），使没有人能绕过缓存和你的出站流量账单。
- **有意识地使用一个单独的域名或路径。** 一个无 cookie 的资源域名可以避免在每一个图片请求中都发送会话 cookie；一个位于[网关路由](../网关路由/)后面的同源路径则完全避免了 CORS。有意识地选择其中一种。
- **保护完整性。** 对于从另一个源加载的脚本，使用[子资源完整性](https://en.wikipedia.org/wiki/Subresource_Integrity)哈希，以及一个指明了资源主机的[内容安全策略](https://en.wikipedia.org/wiki/Content_Security_Policy)。
- **私有文件。** 对于发票或付费下载，让容器保持私有，并使用[代客密钥](../代客密钥/)发放短期有效的签名 URL。
- **单页应用程序的路由。** 配置主机为未知的路径返回 `index.html`（一个“回退文档”），使深层链接可以工作。
- **测试部署后的形态。** 在每一次发布之后，针对 CDN 主机名运行一次端到端检查，验证清单中的每一个 URL 都以预期的内容类型返回 `200`。

## 已知应用

- Azure Blob Storage 静态网站和 Azure Static Web Apps，通常以 Azure Front Door 或 Azure CDN 作为前端。
- 位于 Amazon CloudFront 后面的 Amazon S3 静态网站托管。
- 位于 Cloud CDN 后面的 Google Cloud Storage 存储桶。
- Netlify、Vercel、Cloudflare Pages 和 GitHub Pages，它们围绕着在一个全球边缘上托管静态构建输出而构建。
- 诸如 Hugo、Jekyll、Eleventy 和 Astro 之类的静态网站生成器，它们的输出就是为这种托管而设计的。

## 相关模式

- [代客密钥](../代客密钥/)：授予对同一个存储中的私有文件的限时访问权限，用于那些静态但不公开的内容。
- [网关卸载](../网关卸载/)：把诸如 TLS 和压缩之类的横切关注点移到一个网关；一个 CDN 为静态流量做这件事。
- [网关路由](../网关路由/)：让一个主机名把 `/assets` 路由到存储，而把其他所有东西路由到应用程序。
- [旁路缓存](../旁路缓存/)：缓存应用程序计算出来的数据；静态内容托管缓存的是那些从一开始就不需要计算的文件。
- [服务于前端的后端](../服务于前端的后端/)：常常与一个调用专用 API 的、被静态托管的单页应用程序搭配使用。
- [一次构建-多次部署](../一次构建-多次部署/)：同样的不可变的、带指纹的工件在每一个环境中流转。
- [自动扩缩容](../自动扩缩容/)：一旦静态流量不再到达计算资源，它就不需要那么卖力地工作了。
- [地理节点](../地理节点/)：在全球分布动态的后端，是一个 CDN 分布静态后端的对应物。

## 参考文献与延伸阅读

- Microsoft，“Static Content Hosting pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/static-content-hosting>
- Microsoft，“Static website hosting in Azure Storage”，Azure 文档。<https://learn.microsoft.com/en-us/azure/storage/blobs/storage-blob-static-website>
- Amazon Web Services，“Hosting a static website using Amazon S3”，Amazon S3 用户指南。<https://docs.aws.amazon.com/AmazonS3/latest/userguide/WebsiteHosting.html>
- Alex Homer、John Sharp、Larry Brader、Masashi Narumoto 和 Trent Swanson，*Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*，Microsoft patterns & practices，2014 年。描述了这个模式的原始目录。
- R. Fielding、M. Nottingham 和 J. Reschke（编），RFC 9111，“HTTP Caching”，IETF，2022 年。<https://www.rfc-editor.org/rfc/rfc9111>
- MDN Web 文档，“Cache-Control”。<https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control>
- Steve Souders，*High Performance Web Sites*，O'Reilly，2007 年。关于 CDN、远期过期头和无 cookie 资源域名的早期的、有影响力的规则。
- Wikipedia，“Content delivery network”。<https://en.wikipedia.org/wiki/Content_delivery_network>
