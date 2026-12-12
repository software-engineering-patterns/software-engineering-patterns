---
title: 条件请求
slug: 条件请求
category: api-design
kind: pattern
summary: 给一个 HTTP 请求附加一个关于资源当前版本的前置条件，使服务器跳过没有变化的传输，并拒绝基于过时数据的写入。
aliases:
  - ETag 验证
  - 条件 GET
  - 前置条件检查
  - ETag Validation
  - Conditional GET
  - Precondition Check
tags:
  - http
  - rest
  - caching
  - concurrency
related:
  - 乐观离线锁
  - 乐观并发控制
  - 幂等键
  - 旁路缓存
  - 版本化值
  - 部分响应
  - 问题详情
---
# 条件请求

## 概要

一个条件请求携带一个前置条件，例如“仅当资源自版本 X 以来发生了变化时”或“仅当它仍然处于版本 X 时”，而服务器在执行工作之前对它进行求值。在读取时，这让服务器可以在客户端的副本是最新的时候，以不带正文的 `304 Not Modified` 作答。在写入时，这让服务器可以在别人先修改了资源时以 `412 Precondition Failed` 拒绝，从而防止丢失更新。

## 别名

ETag 验证（ETag Validation）、条件 GET（Conditional GET，用于读取一侧）、前置条件检查（Precondition Check）。Google 的 AIP-154 把写入一侧的用法称为“资源新鲜度验证”（resource freshness validation）。*Patterns for API Design* 把读取一侧的模式命名为条件请求（Conditional Request）。

## 意图

让 HTTP 请求依赖于客户端最后一次看到的资源版本，使没有变化的数据不会被再次传输，而基于过时数据的修改会被拒绝，而不是悄无声息地覆盖较新的工作。

## 问题

一个商品运营团队在一个 Web 控制台中编辑产品价格。Ana 打开价格为 49.00 美元的产品 `P-1001`，要应用一个 10% 的折扣。一分钟之后，Ben 打开同一个产品，要修正其描述中的一个拼写错误。Ana 先保存，价格为 44.10 美元。Ben 接着保存。Ben 的控制台发送了整个产品在打开时的样子，包括旧的 49.00 美元的价格。折扣消失了。没有错误，没有日志条目，只有一次[丢失更新](https://en.wikipedia.org/wiki/Lost_update)，几天之后当销售报表与促销活动对不上时，才会有人注意到。

在读取一侧，同一个控制台每 30 秒轮询一次产品列表，以显示最新的库存水平。这个列表是 400 KB 的 JSON，每小时变化几次。几乎每一次轮询都会下载 400 KB 完全相同的数据。

两个问题有同一个根源：服务器无法分辨客户端是在基于资源的哪一个版本进行工作。

## 背景与制约因素

- **HTTP 是无状态的。** 服务器不记得每一个客户端上一次读取了什么，所以客户端必须把它说出来。
- **并发的编辑是常态。** 多个用户、后台作业和集成会更新同样的资源。
- **锁不适合 Web。** 在一个用户在浏览器中思考十分钟的时候保持一个悲观锁是不切实际的。
- **带宽和服务器的工作都要花钱。** 重新发送没有变化的表示会同时浪费这两者。
- **缓存需要一种廉价的重新验证方式。** 一个 [Web 缓存](https://en.wikipedia.org/wiki/Web_cache)想要在不重新下载的情况下询问“我的副本还有效吗？”。
- **客户端的成熟程度各不相同。** 有些客户端除非被强制，否则不会发送前置条件。

## 解决方案

给每一个表示一个**验证器**，并让客户端把它作为一个前置条件发送回来。RFC 9110 定义了两种验证器和四个主要的前置条件头。

**验证器**，在响应中发送：

- [`ETag`](https://en.wikipedia.org/wiki/HTTP_ETag)（实体标签）：一个标识表示的一个特定版本的不透明字符串，例如 `"v17"`。一个**强** ETag 在字节发生变化时就会变化。一个以 `W/` 为前缀的**弱** ETag 只在含义发生显著变化时才会变化。
- `Last-Modified`：一个精度为一秒的时间戳。更简单，但当两次写入落在同一秒之内时就太粗糙了。

**前置条件**，在请求中发送：

- `GET` 上的 `If-None-Match: "v17"`：“只有当前的 ETag 不同时才发送正文。”当它匹配时，服务器以 `304 Not Modified` 作答。这使用的是弱比较。
- `If-Modified-Since`：同一种检查的时间戳版本。
- `PUT`、`PATCH` 或 `DELETE` 上的 `If-Match: "v17"`：“只有当前的 ETag 仍然是 `"v17"` 时才应用这个。”否则服务器以 `412 Precondition Failed` 作答。这使用的是强比较。
- `If-Unmodified-Since`：`If-Match` 的时间戳版本。

有两种特殊的形式值得了解。`PUT` 上的 `If-None-Match: *` 意味着“只有在还不存在任何东西时才创建”，这能防止两个客户端都创建同一个资源。`If-Range` 让一个范围请求变成有条件的，使一次续传的下载不会把来自一个文件的两个不同版本的字节拼接在一起。

为了让客户端在写入时使用前置条件，服务器可以对无条件的更新以 `428 Precondition Required`（RFC 6585）作答。

参与者有：**客户端**，它存储收到的验证器并把它返回；**服务器**，它计算验证器，并在行动之前对前置条件进行求值；**版本来源**，通常是一个行版本号、修订计数器或内容哈希；以及可选的**中间缓存**，它们使用同样的请求头来重新验证存储的响应。

这是用 HTTP 表达的[乐观离线锁](../乐观离线锁/)：ETag 就是版本号，而 `412` 就是冲突。

## 结构

```mermaid
sequenceDiagram
    participant A as Ana's console
    participant B as Ben's console
    participant S as Product API
    A->>S: GET /products/P-1001
    S-->>A: 200, ETag: "7"
    B->>S: GET /products/P-1001
    S-->>B: 200, ETag: "7"
    A->>S: PATCH price, If-Match: "7"
    S-->>A: 200, ETag: "8"
    B->>S: PATCH description, If-Match: "7"
    S-->>B: 412 Precondition Failed
    B->>S: GET /products/P-1001, If-None-Match: "7"
    S-->>B: 200, ETag: "8" (fresh copy)
    B->>S: PATCH description, If-Match: "8"
    S-->>B: 200, ETag: "9"
```

两个控制台都读取了版本 7。Ana 的写入成功，并把版本提升到 8。Ben 的写入仍然声称是版本 7，所以服务器拒绝了它，而不是覆盖 Ana 的价格。Ben 的控制台重新获取（一次条件 `GET`，因为 ETag 发生了变化，所以它返回了新的正文），重新应用这次编辑，然后成功了。之后一次发送 `If-None-Match: "9"` 的轮询会得到一个没有正文的 `304`，直到有东西发生变化为止。

## 示例

产品 API 根据一个数据库在每一次更新时都会递增的行版本列派生出一个强 ETag。更新是一条单一的比较并设置（compare-and-set）语句，所以检查和写入之间不会发生竞争。

```typescript
interface Product {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  version: number;
}

interface ProductStore {
  find(id: string): Promise<Product | undefined>;
  // UPDATE products SET ..., version = version + 1 WHERE id = $1 AND version = $2 RETURNING *
  updateIfVersion(id: string, expectedVersion: number, changes: Partial<Product>): Promise<Product | undefined>;
}

const etagFor = (p: Product): string => `"${p.version}"`;

function parseEtagList(header: string | null): string[] | "*" | undefined {
  if (header === null) return undefined;
  if (header.trim() === "*") return "*";
  return header.split(",").map((tag) => tag.trim()).filter(Boolean);
}

const stripWeak = (tag: string): string => (tag.startsWith("W/") ? tag.slice(2) : tag);

function problem(status: number, title: string, detail: string): Response {
  return Response.json(
    { type: `https://api.example.com/problems/${status}`, title, status, detail },
    { status, headers: { "content-type": "application/problem+json" } },
  );
}

export async function getProduct(request: Request, store: ProductStore, id: string): Promise<Response> {
  const product = await store.find(id);
  if (!product) return problem(404, "Product not found", id);

  const etag = etagFor(product);
  const ifNoneMatch = parseEtagList(request.headers.get("if-none-match"));
  // Weak comparison for If-None-Match.
  if (ifNoneMatch === "*" || ifNoneMatch?.some((tag) => stripWeak(tag) === etag)) {
    return new Response(null, { status: 304, headers: { etag, "cache-control": "private, no-cache" } });
  }
  const { version: _version, ...body } = product;
  return Response.json(body, { headers: { etag, "cache-control": "private, no-cache" } });
}

export async function patchProduct(request: Request, store: ProductStore, id: string): Promise<Response> {
  const ifMatch = parseEtagList(request.headers.get("if-match"));
  if (ifMatch === undefined) {
    return problem(428, "Precondition required", "Send If-Match with the ETag you last read.");
  }

  const current = await store.find(id);
  if (!current) return problem(404, "Product not found", id);

  // Strong comparison for If-Match: weak tags never match.
  const matches = ifMatch === "*" || ifMatch.some((tag) => !tag.startsWith("W/") && tag === etagFor(current));
  if (!matches) {
    return problem(412, "Precondition failed", `Product changed; current ETag is ${etagFor(current)}.`);
  }

  const changes = (await request.json()) as Pick<Partial<Product>, "name" | "description" | "priceCents">;
  const updated = await store.updateIfVersion(id, current.version, changes);
  if (!updated) {
    // Someone wrote between our read and our update.
    return problem(412, "Precondition failed", "Product changed during the update.");
  }
  const { version: _version, ...body } = updated;
  return Response.json(body, { headers: { etag: etagFor(updated) } });
}
```

在客户端，一次编辑是一个“读取-修改-写入”循环。在遇到 `412` 时，控制台会重新获取，如果用户的修改不冲突就重新应用它，如果冲突就同时显示两个版本。

```typescript
interface ProductView { id: string; name: string; description: string; priceCents: number }

async function editProduct(
  id: string,
  change: (current: ProductView) => Partial<ProductView> | "conflict",
  maxAttempts = 3,
): Promise<ProductView> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const read = await fetch(`https://api.example.com/v1/products/${id}`);
    const etag = read.headers.get("etag");
    if (!read.ok || etag === null) throw new Error(`Cannot read product ${id}: ${read.status}`);
    const current = (await read.json()) as ProductView;

    const patch = change(current);
    if (patch === "conflict") throw new Error("Change conflicts with a newer edit; ask the user.");

    const write = await fetch(`https://api.example.com/v1/products/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", "if-match": etag },
      body: JSON.stringify(patch),
    });
    if (write.status === 412) continue; // someone else won; try again on fresh data
    if (!write.ok) throw new Error(`Update failed: ${write.status}`);
    return (await write.json()) as ProductView;
  }
  throw new Error(`Product ${id} kept changing; gave up after ${maxAttempts} attempts`);
}

// Ben's typo fix: safe to reapply on any version.
await editProduct("P-1001", () => ({ description: "Organic cotton crew-neck tee" }));
```

`change` 回调是业务决定什么才算冲突的地方。修正一段描述可以被重新应用到任何较新的版本上。一个根据旧价格计算出来的价格修改（“减去 10%”）应当根据新的价格重新计算，或者退回给用户。

## 何时使用

- 好几个用户、作业或系统可以更新同一个资源，而悄无声息地丢失一次更新会造成损害。
- 客户端轮询或刷新那些变化频率远低于读取频率的资源。
- 你希望浏览器、CDN（内容分发网络）或反向代理廉价地重新验证被缓存的响应。
- 用户在长时间的会话中编辑数据，在那里悲观锁是不切实际的。
- 客户端用由客户端选择的标识符创建资源，并且绝不能相互覆盖（`If-None-Match: *`）。
- 大型下载可能会被续传，并且绝不能混合版本（`If-Range`）。

## 何时不使用

- 资源是只追加的，或者实际上是不可变的。一个带有版本的 URL 搭配很长的缓存时间比重新验证效果更好。
- 写入是可交换的增量，例如“给计数器加 5”。一个服务器端的原子操作能完全避免冲突。
- 争用持续而且很高，所以大多数写入都会失败并重试。通过一个队列让写入串行化，或者重新设计资源。
- 表示既廉价又很小，而写入路径已经使用了领域级的冲突检查。请求头只会增加繁文缛节，没有任何好处。
- 你需要让同一个请求的重试变得安全。那是[幂等键](../幂等键/)的工作；一个前置条件检测的是其他人进行的并发修改，而不是你自己的请求的重复。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在没有服务器端锁的情况下防止丢失更新 | 客户端必须存储并发送验证器，并处理 `412` |
| `304` 响应节省了带宽和序列化工作 | 服务器仍然要进行一次查找来计算当前的 ETag |
| 适用于标准的 HTTP 缓存和浏览器 | 通过对完整的响应进行哈希来计算 ETag 可能代价高昂 |
| 使用工具和库都能理解的标准请求头 | 弱语义与强语义很容易弄错 |
| 让冲突变得显式并且可以恢复 | 在激烈的争用下，重试循环会浪费工作 |

核心矛盾在于并发与努力之间。乐观的前置条件让每个人都可以并行地工作，只有在发生冲突时才付出代价，但它们把冲突处理推给了客户端，客户端必须重新获取并决定如何合并。用 `428` 要求 `If-Match` 能让保护变得普遍，代价是拒绝那些幼稚的客户端。对于大多数业务 API，这种交换是值得的：一个清晰的 `412` 远远好于一次悄无声息的覆盖。

## 实现要点

- **在可能的时候根据版本而不是哈希派生 ETag。** 一个版本列或修订计数器读取起来是免费的，并且恰好在数据变化时才会变化。对序列化后的正文进行哈希适用于任何资源，但在每一个请求上都会消耗 CPU。
- **让检查和写入成为原子的。** 在单独的步骤中先检查 ETag 再进行更新会留下一个竞争。使用一个条件 `UPDATE ... WHERE version = ?`、一次比较并设置，或者一个事务。
- **ETag 属于表示。** 同一个资源的不同编码、语言或[部分响应](../部分响应/)字段选择需要不同的 ETag。弱 ETag 或者每个变体一个后缀可以处理这一点。
- **在每一次成功的写入时返回新的 ETag，** 使客户端可以在不进行读取的情况下接着进行下一次编辑。
- **对 `412` 和 `428` 使用问题详情。** 包含当前的 ETag 或者一个指向当前状态的链接，使客户端可以恢复。参见[问题详情](../问题详情/)。
- **留意中间层。** 有些代理和压缩层会修改或弱化 ETag。通过你真实的 CDN 和网关进行测试。
- **对于 gRPC 和非 HTTP 的 API，** 在资源上放一个 `etag` 字段，并在更新和删除请求中接受它，如 AIP-154 中所描述的那样。
- **测试竞争。** 两个带有相同 ETag 的并发写入者：必须恰好有一个成功。

## 已知应用

- 每一个主流的 Web 浏览器和 HTTP 缓存都使用 `If-None-Match` 和 `If-Modified-Since` 来重新验证被缓存的响应。
- GitHub REST API 返回 ETag，并且不把对条件请求的 `304` 响应计入主要的速率限制，如它的最佳实践指南所解释的那样。
- Kubernetes 在更新时使用 `resourceVersion` 进行乐观并发，当版本过时时返回一个冲突。
- Google Cloud API 在资源上暴露 `etag` 字段，并在变更时接受它们，遵循 AIP-154。
- WebDAV 服务器以及诸如 Amazon S3 之类的对象存储支持使用 ETag 的条件读取和写入。

## 相关模式

- [乐观离线锁](../乐观离线锁/)：这个模式用 HTTP 的术语所实现的企业应用模式。
- [乐观并发控制](../乐观并发控制/)：其底层的通用并发技术。
- [版本化值](../版本化值/)：一个服务器可能为了生成验证器而保存的、按键的版本历史。
- [幂等键](../幂等键/)：让重复你自己的请求变得安全；一个前置条件防范的是其他的写入者。
- [旁路缓存](../旁路缓存/)：一个应用级的缓存；条件请求让 HTTP 缓存在没有它的情况下也能保持正确。
- [部分响应](../部分响应/)：每一种字段选择都是一个带有它自己 ETag 的单独表示。
- [问题详情](../问题详情/)：`412` 和 `428` 响应的一个好的正文。

## 参考文献与延伸阅读

- R. Fielding、M. Nottingham 和 J. Reschke（编），RFC 9110，“HTTP Semantics”，IETF，2022 年。第 13 节定义了条件请求；第 8.8 节定义了验证器。<https://www.rfc-editor.org/rfc/rfc9110>
- R. Fielding、M. Nottingham 和 J. Reschke（编），RFC 9111，“HTTP Caching”，IETF，2022 年。<https://www.rfc-editor.org/rfc/rfc9111>
- M. Nottingham 和 R. Fielding，RFC 6585，“Additional HTTP Status Codes”，IETF，2012 年。定义了 `428 Precondition Required`。<https://www.rfc-editor.org/rfc/rfc6585>
- Google，“AIP-154: Resource freshness validation”，API Improvement Proposals。<https://google.aip.dev/154>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。描述了乐观离线锁（Optimistic Offline Lock，由 David Rice 贡献）。
- Olaf Zimmermann、Mirko Stocker、Daniel Lübke、Uwe Zdun 和 Cesare Pautasso，*Patterns for API Design*，Addison-Wesley，2022 年。描述了条件请求（Conditional Request）模式。<https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- MDN Web Docs，“HTTP conditional requests”。<https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Conditional_requests>
- GitHub，“Best practices for using the REST API”，GitHub 文档。<https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api>
- Wikipedia，“HTTP ETag”。<https://en.wikipedia.org/wiki/HTTP_ETag>
