---
title: 频繁 I/O
slug: 频繁-i-o
category: anti-patterns
kind: anti-pattern
summary: 一个操作在几次较大的请求就足够的地方发出了许多次小的 I/O 请求（网络调用、数据库查询或文件写入），于是每一次请求的固定成本主导了总时间。
aliases:
  - 啰嗦的 I/O
  - 啰嗦的接口
  - 啰嗦
  - Chatty interface
  - Chattiness
tags:
  - performance
  - distributed-systems
  - networking
  - api-design
  - cloud
related:
  - n-1-查询问题
  - 多余获取
  - 远程外观
  - 数据传输对象
  - 批量请求
  - 网关聚合
  - 服务于前端的后端
  - 同步-i-o
---
# 频繁 I/O

## 概要

啰嗦的 I/O 发生在这样的情况下：代码把一个远程资源当作本地内存来对待，一次只读取或写入一小块，为了完成一个单一的逻辑操作而对一个服务、数据库或文件系统发出几十甚至几百次调用。每一次调用都带着一份固定的开销（一次网络往返、连接处理、序列化、认证、请求解析、磁盘寻道），而它常常比有用的工作还要大。把工作打包成更少、更粗粒度的请求，同样的操作就会快上好几倍，并给另一端带来少得多的负载。

## 别名

这个名称来自 Azure Architecture Center 中 Microsoft 关于云应用程序的性能反模式。人们还会谈论服务之间的“啰嗦的接口”或“啰嗦”。Martin Fowler 的 *Patterns of Enterprise Application Architecture* 从设计的角度提出了同样的观点：细粒度的对象接口在进程内工作得很好，跨越网络时则很糟糕。[N+1 查询问题](../n-1-查询问题/)是最著名的特殊情况，它局限于一个数据库以及一个遍历相关行的循环。

## 症状

- **每一个用户动作都有许多请求。** 一次页面加载或 API 调用产生了几十甚至几百个出站的 HTTP 请求或查询。分布式追踪显示出一段由短跨度组成的长楼梯。
- **总延迟远大于任何一次单独的调用。** 每一次调用需要 5 到 20 毫秒，没有一次看起来是慢的，然而这个操作却需要好几秒。
- **细粒度的 API。** 服务暴露了 `getName`、`getPrice`、`getStock` 端点，或者 getter 风格的远程方法，而客户端要从其中好几个组装出一个对象。
- **随网络距离而变化的性能。** 这个功能在单一的数据中心里很快，而当一个依赖迁移到另一个区域，或者一个移动客户端处于蜂窝网络上时，就变慢了。
- **下游服务上请求率很高而载荷很小。** 即使数据量很小，速率限制和节流也会被触发。
- **许多小的写入。** 日志、导出或上传一次写入一行或一条记录，每一次都有它自己的系统调用、刷新或存储请求。

## 成因

- **通过网络暴露的面向对象接口。** 一个带有属性风格方法的远程对象在调用方看来很自然，却隐藏了每一个属性都是一次往返这一事实。经典的[分布式计算的谬误](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing)把“延迟为零”列入其中，是有充分理由的。
- **规范化的资源被直接映射到 API 之中。** 如果一个产品的数据住在五张表里，API 就会长出五个端点，而客户端要把它们拼接在一起。
- **分解为许多小服务。** 把一个系统拆分成细粒度的微服务，会把进程内的方法调用变成网络调用。走得足够远，这就变成了[纳米服务](../纳米服务/)。
- **为本地资源编写、然后被迁移的代码。** 一个基于文件的缓存变成了一个云 Blob 存储，或者一个嵌入式数据库变成了一个远程数据库，而访问模式保持不变。
- **没有缓冲的写入。** 代码一次一条记录地追加到一个文件或一个云 Blob 之中，或者把每一个事件单独地写入一个远程日志。
- **通用的客户端和循环。** 一个共享的 SDK 提供了 `get(id)`，却没有 `getMany(ids)`，所以每一个调用方都要写一个循环。

## 后果

- **延迟成倍增加。** 顺序的调用会累加起来：每次 15 毫秒的 60 次调用就将近一秒，这还是在任何真正的处理之前。并行化对延迟有帮助，但对负载没有帮助。
- **服务器和网络上的负载。** 每一个请求都要在接收方那里花费连接处理、认证、日志记录和解析的成本。每个有用字节的开销都很高。
- **节流与成本。** 云服务常常按请求（按存储事务、按 API 调用）计费或节流，所以啰嗦的访问会抬高账单，并触及限制。
- **脆弱性。** 每多一次调用，就多一次发生超时或瞬时错误的机会。一个需要 60 次调用都成功的操作，比一个只需要 2 次调用的操作失败得频繁得多，而这也会驱动更多的[重试](../重试/)流量。
- **在高延迟链路上的糟糕体验。** 移动客户端和跨区域的客户端受害最深，因为它们的往返时间最长。

## 示例

一个店面的产品页面服务构建了一个“经常一起购买”的面板。它为每一个推荐的 SKU 调用目录服务，并为每一个 SKU 分别询问定价服务和库存服务。

```typescript
interface ProductCard {
  sku: string;
  name: string;
  imageUrl: string;
  priceCents: number;
  inStock: boolean;
}

const CATALOG = "https://catalog.internal/api";
const PRICING = "https://pricing.internal/api";
const INVENTORY = "https://inventory.internal/api";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(2_000) });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function boughtTogether(sku: string, region: string): Promise<ProductCard[]> {
  const related = await getJson<string[]>(`${CATALOG}/products/${sku}/related`);
  const cards: ProductCard[] = [];
  for (const relatedSku of related) {
    const name = await getJson<{ value: string }>(`${CATALOG}/products/${relatedSku}/name`);
    const image = await getJson<{ url: string }>(`${CATALOG}/products/${relatedSku}/primary-image`);
    const price = await getJson<{ cents: number }>(`${PRICING}/prices/${relatedSku}?region=${region}`);
    const stock = await getJson<{ available: number }>(`${INVENTORY}/stock/${relatedSku}?region=${region}`);
    cards.push({ sku: relatedSku, name: name.value, imageUrl: image.url, priceCents: price.cents, inStock: stock.available > 0 });
  }
  return cards;
}

// Usage: 12 related products means 1 + 12 * 4 = 49 sequential HTTP calls.
// const panel = await boughtTogether("MUG-01", "us-east");
```

在数据中心内部每次调用 10 毫秒的情况下，这个面板要花费大约半秒钟。把定价服务迁移到另一个区域，它就要花费两秒钟。目录服务为逻辑上的一次读取处理了 37 个请求，而 49 次调用中的任何一次超时都会让整个面板失败。

同样的形态也出现在文件和存储 I/O 之中。遍历 50,000 条日志记录并为每一条调用 `appendFile` 的代码，或者把每一条记录作为一个单独的云存储请求写入的代码，要为每一条记录、而不是每一批付出一次系统调用或一次 HTTP 往返的代价。

## 重构后的方案

让每一个请求承载更多的工作。在提供方一侧，设计粗粒度的操作，返回一个典型的调用方所需要的一切，采用一个返回[数据传输对象](../数据传输对象/)的[远程外观](../远程外观/)的风格。在使用方一侧，请求一组东西，而不是一次一个，并且并发地运行相互独立的请求。

```typescript
interface CatalogSummary { sku: string; name: string; imageUrl: string }
interface PriceQuote { sku: string; cents: number }
interface StockLevel { sku: string; available: number }

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(2_000),
  });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function boughtTogetherBatched(sku: string, region: string): Promise<ProductCard[]> {
  // The catalog returns related products with their display fields in one response.
  const related = await getJson<CatalogSummary[]>(
    `${CATALOG}/products/${sku}/related?fields=sku,name,imageUrl`,
  );
  if (related.length === 0) return [];
  const skus = related.map((p) => p.sku);

  // Two batch calls, issued in parallel because they are independent.
  const [prices, stock] = await Promise.all([
    postJson<PriceQuote[]>(`${PRICING}/prices:batchGet`, { region, skus }),
    postJson<StockLevel[]>(`${INVENTORY}/stock:batchGet`, { region, skus }),
  ]);
  const priceBySku = new Map(prices.map((p) => [p.sku, p.cents]));
  const stockBySku = new Map(stock.map((s) => [s.sku, s.available]));

  return related
    .filter((p) => priceBySku.has(p.sku)) // do not show products without a price in this region
    .map((p) => ({
      sku: p.sku,
      name: p.name,
      imageUrl: p.imageUrl,
      priceCents: priceBySku.get(p.sku)!,
      inStock: (stockBySku.get(p.sku) ?? 0) > 0,
    }));
}

// Usage: 3 HTTP calls, 2 of them concurrent, regardless of how many products are related.
// const panel = await boughtTogetherBatched("MUG-01", "us-east");
```

四十九次顺序的调用变成了三次，关键路径上只有两次往返。下游服务每一个都只解析一个请求，而不是十几个。`:batchGet` 这种命名遵循了好几份公共 API 风格指南中使用的一种约定；重要的是，这个端点接受一组 ID，并有一个有文档记录的最大值（比如说每次调用 100 个），所以调用方会把更大的集合分块。关于如何设计这些端点，参见[批量请求](../批量请求/)。

对于文件和存储 I/O，进行缓冲并按块写入：

```typescript
import { createWriteStream } from "node:fs";
import { once } from "node:events";

export async function writeAuditLog(path: string, records: AsyncIterable<{ at: Date; event: string }>): Promise<void> {
  const out = createWriteStream(path, { flags: "a", highWaterMark: 1 << 20 }); // 1 MiB buffer
  for await (const r of records) {
    if (!out.write(`${r.at.toISOString()}\t${r.event}\n`)) await once(out, "drain");
  }
  out.end();
  await once(out, "finish");
}
```

一个带有大缓冲区的流把 50,000 次微小的写入变成了几十次大的写入，同时仍然通过 `drain` 事件遵守背压。

当许多不同的客户端需要不同的数据组合时，添加一个为它们进行批处理的层次。[网关聚合](../网关聚合/)在数据中心内部扇出到后端服务，在那里往返很便宜，然后向一个遥远的客户端返回一个响应。一个[服务于前端的后端](../服务于前端的后端/)服务针对每一种客户端类型做同样的事情。协议特性在边际上有所帮助：HTTP keep-alive 和 HTTP/2 多路复用（RFC 9113）削减了建立连接的成本，并让并发的请求共享一个连接，但它们并不能消除服务器上每个请求的处理。

要当心相反的错误。一个总是返回每一个字段和每一个相关集合的粗粒度端点，在修复啰嗦问题的同时会导致[多余获取](../多余获取/)。给批量操作提供一个字段选择或[部分响应](../部分响应/)选项，并根据大多数调用方所使用的东西来确定默认响应的大小。

## 何时使用

在以下情况下，细粒度的、频繁的请求是一个合理的选择：

- **资源是本地的。** 一个进程内部的调用，或者对同一台主机上的一个内存缓存的调用，只需要几纳秒到几微秒。啰嗦只在跨越一个有真实开销的边界时才会造成伤害。
- **数据是增量式地需要的，而且其中的大部分永远不会被使用。** 一个在节点被展开时才加载子节点的交互式树形视图，避免了预先获取整棵树。
- **流式传输和实时更新。** 通过一个持久连接（WebSocket、gRPC 流）发送小消息是高效的，因为与一个新请求相比，每条消息的开销微乎其微。
- **第一个条目的延迟比总时间更重要。** 渐进式渲染可能会有意地先获取最重要的部分，然后再获取其余的部分。
- **写入必须一条一条地持久化。** 一个必须在每一个条目被安全存储之后才确认它的支付账本，如果不改变它的保证，就无法跨条目进行批处理。

## 何时不使用

- **跨越有显著往返时间的网络时。** 跨可用区或跨区域的服务间调用，以及任何发往一个移动客户端的东西，都应当是粗粒度的。
- **当提供方按请求计费或节流时。** 云存储、托管数据库和第三方 API 都会奖励更少、更大的调用。
- **在遍历集合的循环内部。** 任何为每一个元素发出 I/O 的循环都是一次批量调用的候选者。
- **对于可以被分组的写入。** 日志、指标、分析事件和导出应当被缓冲并分批发送。
- **在构建公共或合作伙伴 API 时。** 细粒度的公共 API 迫使每一个客户端都变得啰嗦；提供围绕真实用例来塑造的资源和批量操作。

## 相关模式

- [N+1 查询问题](../n-1-查询问题/)：啰嗦的 I/O 特定于数据库的形式，由在一个循环中加载相关的行所导致。
- [多余获取](../多余获取/)：相反的失败，获取的东西超过了你所需要的；好的修复会同时避免两者。
- [远程外观](../远程外观/)和[数据传输对象](../数据传输对象/)：Fowler 用于粗粒度远程接口的模式。
- [批量请求](../批量请求/)：在一次调用中询问许多条目的 API 设计。
- [网关聚合](../网关聚合/)和[服务于前端的后端](../服务于前端的后端/)：把扇出移到靠近服务的地方，使遥远的客户端只需发出一次调用。
- [同步 I/O](../同步-i-o/)：在许多次调用的每一次上都进行阻塞，会让啰嗦的成本叠加。
- [纳米服务](../纳米服务/)：过于细粒度的服务边界，它让啰嗦的通信变得不可避免。

## 参考文献与延伸阅读

- Microsoft，“Chatty I/O antipattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/>
- Microsoft，“Performance antipatterns for cloud applications”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。关于分布策略的一章，以及远程外观和数据传输对象模式。<https://martinfowler.com/eaaCatalog/remoteFacade.html>
- Ilya Grigorik，*High Performance Browser Networking*，O'Reilly Media，2013 年。解释了延迟、TCP 和 TLS 握手，以及为什么往返占据了主导地位。<https://hpbn.co/>
- Microsoft，“Gateway Aggregation pattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Sam Newman，*Building Microservices*，第 2 版，O'Reilly Media，2021 年。讨论了服务之间的啰嗦通信，以及服务边界如何影响它。
- M. Thomson 和 C. Benfield（编），“HTTP/2”，RFC 9113，IETF，2022 年。<https://www.rfc-editor.org/rfc/rfc9113>
- Wikipedia，“Fallacies of distributed computing”。<https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
