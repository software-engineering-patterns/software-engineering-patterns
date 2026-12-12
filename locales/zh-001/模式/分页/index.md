---
title: 分页
slug: 分页
category: api-design
kind: pattern
summary: 把一个大型集合以有界的页面返回，并带有一个令牌或链接，客户端把它发回去以获取下一页，使任何一方都不必一次持有整个结果。
aliases:
  - 分页查询
  - 基于游标的分页
  - 键集分页
  - Paging
  - Cursor-based pagination
  - Keyset pagination
tags:
  - api
  - http
  - performance
  - collections
related:
  - 面向资源的设计
  - hateoas
  - 部分响应
  - 批量请求
  - 限流
  - 迭代器模式
  - 条件请求
---
# 分页

## 概要

分页把一次 List 或搜索调用的结果拆分为大小有界的页面。每一个响应都携带一页的条目和一个续接标记，通常是一个不透明的页面令牌或一个 `next` 链接，客户端把它发回去以获取下一页。如果做得好，无论集合增长到多大，它都能让响应的大小和数据库的工作量保持恒定。

## 别名

分页查询（Paging）。主要的变体有它们自己的名称：偏移量分页（`?offset=200&limit=50`）、页码分页（`?page=5`）、键集分页或寻址分页（keyset 或 seek pagination，从最后看到的键之后继续），以及游标分页（一个不透明的令牌，通常包装了一个键集位置）。

## 意图

为服务器和客户端限定每一个 List 响应的成本，同时让客户端可以可靠地遍历整个集合，即使它在底下发生着变化。

## 问题

一个仓库系统暴露了 `GET /v1/warehouses/fra-1/stockMovements`。在第一个月里，有 4,000 条移动记录，而这个端点在 80 毫秒内把它们全部返回。一年之后，有了 900 万条。这个端点现在要构建一个 2 GB 的 JSON 数组，服务器在三个并发调用之下就会耗尽内存，数据库要花好几秒钟对没有人会读取的行进行排序，而只想要“最新的 20 条”的移动应用会超时。

团队添加了 `?offset=&limit=`。内存又没问题了，但出现了两个新问题。深层的页面很慢，因为 `OFFSET 8000000` 让数据库读取并丢弃八百万行。而一个遍历每一页的夜间导出作业报告了重复和缺口：每当在作业处于第 300 页时，有一条新的移动记录被插入到列表的头部，后面的每一个条目都会移动一个位置，于是有一行被看到了两次；一次删除则让一行从遍历中完全消失。

集合太大，无法整个返回，而对一个活动的集合进行基于位置的切片既慢又错。

## 背景与制约因素

- **集合会无限制地增长。** 一个没有大小限制的 List 方法是一颗定时炸弹，即使今天的数据很小。
- **响应的大小必须是可预测的。** 服务器、代理和移动客户端都有内存和时间上的限制。
- **深层的页面必须保持廉价。** 基于偏移量的查询会随着偏移量的增长而线性地变慢。
- **数据在遍历期间会发生变化。** 在页面请求之间的插入和删除会移动位置。
- **客户端想要不同的东西。** 一个 UI 想要快速得到第一页；一个同步作业想要每一个条目恰好一次；一份报表想要一个总数。
- **之后再修改分页是破坏性的。** 给一个原来返回一切的 List 方法添加分页，会悄无声息地截断现有客户端的结果。

## 解决方案

每一个 List 方法都接受一个请求的页面大小和一个可选的续接令牌，并返回一页结果，外加下一页的令牌。一个为空或缺失的下一页令牌意味着遍历已经完成。

参与者有：

- **页面大小**：客户端请求的最大值，以服务器的最大值为上限。服务器可以返回更少的条目，甚至零个，而这并不意味着“到头了”。
- **页面令牌**：一个由服务器生成、由客户端原封不动地传回的不透明字符串。在内部，它通常编码了一个键集位置（最后一个被返回的条目的排序键和唯一 ID），外加足以拒绝误用的上下文。
- **下一页令牌**：随每一页一起返回；当没有更多结果时为空。
- **稳定的排序顺序**：条目上的一个全序，例如 `(createTime, id)`，它在遍历期间不会变化。如果没有一个唯一的决胜键，具有相同排序键的条目可能会被跳过或重复。
- **分页客户端**：一直循环直到令牌为空的代码，常常被包装为一个[迭代器模式](../迭代器模式/)或异步生成器。

不透明的令牌是一项重要的设计选择。因为客户端无法构造或解释它们，服务器可以从偏移量切换到键集、添加一个分片标识符，或者改变编码，而不会造成破坏性的变化。Google 的 AIP-158 要求页面令牌是不透明的，而 Zalando 的 RESTful API 指南告诉你，优先使用基于游标的分页，而不是基于偏移量的分页。

键集分页同时解决了偏移量的两个问题。对下一页的查询是“排序在我返回的最后一个条目之后的条目”，无论遍历有多深，一个索引都能直接回答它，并且它不受排序中更靠前位置的插入或删除的影响。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant A as List API
    participant D as Database
    C->>A: GET /stockMovements?pageSize=100
    A->>D: ORDER BY create_time DESC, id DESC LIMIT 101
    D-->>A: 101 rows
    A-->>C: 100 items, nextPageToken = token(last key)
    C->>A: GET /stockMovements?pageSize=100&pageToken=...
    A->>A: decode token, check filter matches
    A->>D: WHERE (create_time, id) < (last key) ... LIMIT 101
    D-->>A: 37 rows
    A-->>C: 37 items, nextPageToken = ""
```

服务器比页面大小多获取一行，以便在不进行单独的计数查询的情况下得知是否还有另一页。令牌包装了最后一个被返回的行的键。在下一次调用时，服务器对它进行解码，验证客户端自遍历开始以来没有改变过滤条件，并通过一次索引寻址继续。一个空的令牌结束遍历。

## 示例

服务器把键集位置和查询参数的一个指纹编码在一个 base64url 令牌中。如果一个客户端试图用一个不同的过滤条件复用一个令牌，它会得到一个清晰的 `400`，而不是悄无声息地得到错误的结果。

```typescript
import { createHash } from "node:crypto";

interface StockMovement {
  id: string;
  sku: string;
  quantityDelta: number;
  reason: "RECEIPT" | "PICK" | "ADJUSTMENT" | "RETURN";
  createTime: string; // ISO 8601
}

interface ListRequest {
  warehouse: string;
  sku?: string;
  pageSize?: number;
  pageToken?: string;
}

interface ListResponse {
  stockMovements: StockMovement[];
  nextPageToken: string;
}

interface PageCursor {
  v: 1;
  createTime: string;
  id: string;
  query: string; // fingerprint of filter parameters
}

interface Db {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

export class InvalidPageTokenError extends Error {
  readonly status = 400;
}

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 500;

function fingerprint(request: ListRequest): string {
  return createHash("sha256")
    .update(JSON.stringify([request.warehouse, request.sku ?? null]))
    .digest("base64url")
    .slice(0, 16);
}

function encodeCursor(cursor: PageCursor): string {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

function decodeCursor(token: string, expectedQuery: string): PageCursor {
  let cursor: PageCursor;
  try {
    cursor = JSON.parse(Buffer.from(token, "base64url").toString("utf8")) as PageCursor;
  } catch {
    throw new InvalidPageTokenError("Malformed page token");
  }
  if (cursor.v !== 1 || typeof cursor.id !== "string" || typeof cursor.createTime !== "string") {
    throw new InvalidPageTokenError("Unsupported page token");
  }
  if (cursor.query !== expectedQuery) {
    throw new InvalidPageTokenError("Page token does not match the request parameters");
  }
  return cursor;
}

export async function listStockMovements(db: Db, request: ListRequest): Promise<ListResponse> {
  const pageSize = Math.min(Math.max(request.pageSize ?? DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE);
  const query = fingerprint(request);
  const after = request.pageToken ? decodeCursor(request.pageToken, query) : undefined;

  const params: unknown[] = [request.warehouse];
  let where = "warehouse = $1";
  if (request.sku) {
    params.push(request.sku);
    where += ` AND sku = $${params.length}`;
  }
  if (after) {
    params.push(after.createTime, after.id);
    where += ` AND (create_time, id) < ($${params.length - 1}, $${params.length})`;
  }
  params.push(pageSize + 1);

  const rows = await db.query<StockMovement>(
    `SELECT id, sku, quantity_delta AS "quantityDelta", reason, create_time AS "createTime"
       FROM stock_movements
      WHERE ${where}
      ORDER BY create_time DESC, id DESC
      LIMIT $${params.length}`,
    params,
  );

  const hasMore = rows.length > pageSize;
  const page = hasMore ? rows.slice(0, pageSize) : rows;
  const last = page.at(-1);

  return {
    stockMovements: page,
    nextPageToken: hasMore && last ? encodeCursor({ v: 1, createTime: last.createTime, id: last.id, query }) : "",
  };
}
```

复合索引 `(warehouse, create_time DESC, id DESC)` 让每一页，无论是第一页还是第一万页，都只是一次索引寻址。

在客户端，一个异步生成器隐藏了循环，使调用者只需进行迭代：

```typescript
async function* allStockMovements(
  baseUrl: string,
  warehouse: string,
  filter: { sku?: string } = {},
  signal?: AbortSignal,
): AsyncGenerator<StockMovement> {
  let pageToken = "";
  do {
    const url = new URL(`${baseUrl}/v1/warehouses/${warehouse}/stockMovements`);
    url.searchParams.set("pageSize", "500");
    if (filter.sku) url.searchParams.set("sku", filter.sku);
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`List failed: ${response.status}`);
    const page = (await response.json()) as ListResponse;

    yield* page.stockMovements;
    pageToken = page.nextPageToken;
  } while (pageToken);
}

// Usage: a nightly reconciliation that walks everything exactly once.
let netChange = 0;
for await (const movement of allStockMovements("https://inventory.example.com", "fra-1", { sku: "PALLET-EU" })) {
  netChange += movement.quantityDelta;
}
console.log(`Net change for PALLET-EU: ${netChange}`);
```

注意循环条件：客户端在令牌为空时停止，而永远不会在一个较短的或空的页面上停止。一个服务器可以合理地返回比请求更少的条目，例如当一个过滤条件移除了一个被扫描范围中的大部分行时。

## 何时使用

- 任何针对一个可能增长的集合的 List 或搜索方法，这几乎是所有的方法。在第一个版本中就添加分页，即使最初的集合很小。
- 客户端需要可靠地遍历整个集合，例如在导出、同步和对账作业中。
- UI 显示“加载更多”或无限滚动，并且需要快速得到第一页。
- 你需要每个请求都有可预测的延迟和内存，以设定合理的超时和[限流](../限流/)预算。

## 何时不使用

- 集合在设计上就是小而有界的，例如受支持的货币列表或者一周中的各天。分页只会增加阻力，没有任何好处。
- 用户确实需要在一个稳定的、很少变化的数据集中跳转到“第 47 页，共 120 页”；在那里，偏移量或页码分页是可以接受的，但要对深度设置上限。
- 客户端需要为分析获取一个巨大数据集的一致快照。一个写出文件的导出作业或者一个数据库快照，比数百万次分页调用更快，也更一致。
- 客户端想要的是它已经通过 ID 知道的特定条目。使用一个[批量请求](../批量请求/)的 Get，而不是通过一个过滤条件进行分页。
- 客户端需要一个持续的变化流。分页会重新读取；一个变更流或 webhook 只推送发生变化的东西。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无论集合大小如何，每一页的成本都是恒定的 | 客户端必须进行循环，这比一次调用需要更多的代码 |
| 键集令牌在插入和删除之下提供稳定的遍历 | 使用游标时无法随机访问任意的页面 |
| 不透明的令牌让服务器可以自由地改变策略 | 总数的成本很高，并且常常被省略 |
| 到处都有有界的内存和响应大小 | 排序顺序被限制为那些有索引支持的 |
| 自然地适合流式 UI 和增量同步 | 一次遍历并不是一个快照；并发的更新仍然可能移动条目 |

核心矛盾在于读取者的灵活性与服务器的一致性之间。偏移量给了客户端随机访问和简单的页码，但越深入成本越高，并且在数据移动时会出现异常行为。游标既廉价又稳定，但一次只能向前（或向后）移动一页，并且会限制排序。对于公开的 API，默认使用不透明的游标令牌：它们是唯一能给你留下改变主意的余地的选择，因为一个不透明的令牌今天可以包装一个偏移量，明天可以包装一个键集。

## 实现要点

- **在第一个版本中就交付分页。** 之后再添加它会截断那些不知道要进行循环的客户端的结果，这是一种破坏性的变化。Google 的 AIP-158 明确地指出了这一点。
- **把页面大小看作一个最大值。** 在文档中说明，页面可能会比较短，而只有一个空的令牌才意味着到头了。
- **把令牌绑定到它们的查询上。** 拒绝一个与不同的过滤或排序参数一起使用的令牌；示例中的指纹就是一种做法。考虑对令牌进行签名或加密，使客户端无法伪造位置或者读取内部的键。
- **当令牌引用服务器状态时，给它们一个过期时间。** 包装了一个快照 ID 或一个搜索会话的令牌应当过期，而错误应当告诉客户端重新开始遍历。
- **总是给排序添加一个唯一的决胜键。** 只按照 `createTime` 排序会跳过或重复具有相同时间戳的条目。
- **让总数成为可选的。** 对九百万行进行计数比返回一页的成本更高。如果客户端需要，提供一个估计值或一个单独的计数方法。
- **也暴露链接。** 带有 `rel="next"` 的 HTTP `Link` 头（[RFC 8288](https://www.rfc-editor.org/rfc/rfc8288)）让通用的客户端可以在不知道你的参数名称的情况下进行分页；参见[HATEOAS](../hateoas/)。
- **与字段选择结合使用。** 由大型条目组成的大页面仍然很大；[部分响应](../部分响应/)让客户端可以为每一个条目请求更少的字段。
- **在并发写入的情况下进行测试。** 在一个集成测试中，在页面获取之间插入和删除行，并断言每一个幸存的条目都恰好被看到一次。

## 已知应用

- Google Cloud API 统一地使用 `page_size`、`page_token` 和 `next_page_token`，如 AIP-158 中所规定的那样。
- Stripe 的 API 使用 `limit` 搭配 `starting_after` 和 `ending_before` 对象 ID，这是一种键集风格，并返回 `has_more`。
- GitHub 的 REST API 返回带有 `next`、`prev`、`first` 和 `last` 关系的 `Link` 头，并在一些端点上使用游标。
- 来自 Relay 项目的 GraphQL 游标连接规范（GraphQL Cursor Connections Specification），为 GraphQL 模式中的游标分页定义了 `first`、`after`、`edges` 和 `pageInfo`。
- Kubernetes API 通过 `limit` 和一个不透明的 `continue` 令牌支持分块的 List 调用。

## 相关模式

- [面向资源的设计](../面向资源的设计/)：定义了分页所补全的 List 标准方法。
- [HATEOAS](../hateoas/)：`next` 链接是一个页面令牌的超媒体形式。
- [部分响应](../部分响应/)：减少每一个条目的大小，而分页减少条目的数量。
- [批量请求](../批量请求/)：在一次调用中通过 ID 获取已知的条目；分页则通过过滤条件遍历未知的条目。
- [限流](../限流/)：有界的页面让每个请求的成本可预测到足以进行预算。
- [迭代器模式](../迭代器模式/)：隐藏分页循环的客户端抽象。
- [条件请求](../条件请求/)：让客户端可以用 `If-None-Match` 廉价地重新检查第一页。

## 参考文献与延伸阅读

- Google，“AIP-158: Pagination”，API Improvement Proposals。<https://google.aip.dev/158>
- Zalando，“RESTful API and Event Guidelines”，关于分页的部分。<https://opensource.zalando.com/restful-api-guidelines/>
- Olaf Zimmermann、Mirko Stocker、Daniel Lübke、Uwe Zdun 和 Cesare Pautasso，*Patterns for API Design: Simplifying Integration with Loosely Coupled Message Exchanges*，Addison-Wesley，2022 年。包含一个分页模式及其变体。<https://api-patterns.org/>
- JJ Geewax，*API Design Patterns*，Manning，2021 年。<https://www.manning.com/books/api-design-patterns>
- Markus Winand，“We need tool support for keyset pagination”，Use The Index, Luke。<https://use-the-index-luke.com/no-offset>
- Mark Nottingham，“Web Linking”，RFC 8288，IETF，2017 年。<https://www.rfc-editor.org/rfc/rfc8288>
- GitHub 文档，“Using pagination in the REST API”。<https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api>
- Stripe API 参考，“Pagination”。<https://docs.stripe.com/api/pagination>
- Relay，“GraphQL Cursor Connections Specification”。<https://relay.dev/graphql/connections.htm>
- Wikipedia，“Pagination”。<https://en.wikipedia.org/wiki/Pagination>
