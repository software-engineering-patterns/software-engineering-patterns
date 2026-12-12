---
title: 批量请求
slug: 批量请求
category: api-design
kind: pattern
summary: 让一个客户端在一次 API 调用中发送许多个同一种类的操作，并为每一个操作得到一个结果。
aliases:
  - 批量操作
  - 批量请求包
  - 请求捆绑
  - Batch Operation
  - Bulk Request
  - Request Bundle
tags:
  - http
  - rest
  - performance
  - latency
related:
  - 请求批处理
  - 网关聚合
  - 频繁-i-o
  - 幂等键
  - 长时间运行操作
  - 问题详情
  - 限流
---
# 批量请求

## 概要

一个批量请求让一个客户端在一次调用中要求一个 API 执行许多个同一种类的操作，例如获取 50 个订单或者调整 200 个库存水平。服务器处理这些条目，要么全有或全无，要么各自独立，并以一个可预测的顺序为每一个条目返回一个结果。你用一个“每个资源一次调用”的简单接口，换来了少得多的往返次数，以及一份关于部分成功的清晰契约。

## 别名

批量操作（Batch Operation）、批量请求包（Bulk Request），以及请求捆绑（Request Bundle，这是 Zimmermann 等人在 *Patterns for API Design* 中使用的名称）。Google 的 API 改进提案把各个方法称为 `BatchGet`、`BatchCreate`、`BatchUpdate` 和 `BatchDelete`。

## 意图

减少一个客户端对许多资源进行操作所需要的网络往返次数，同时让每个条目的结果保持显式，并让失败的语义（原子的或部分的）成为契约的一部分，而不是一种偶然。

## 问题

一个仓库管理应用在每一次循环盘点之后都与一个库存 API 同步库存数量。一次典型的盘点涉及 300 个 SKU（库存单位）。API 提供了 `PATCH /v1/stock-levels/{sku}`，所以应用发出了 300 次调用。在一个有 150 毫秒[往返延迟](https://en.wikipedia.org/wiki/Round-trip_delay)的移动连接上，即使有几个并行的连接，同步也需要好几秒钟，消耗电池，并在进行到一半时触发 API 的按客户端速率限制。当它在中途失败时，没有人知道哪些调整生效了：应用有 180 个成功、3 个验证错误，以及 117 个从未离开设备的请求。

服务器一侧也很受罪。每一次调用都要为认证、路由、日志记录和一个数据库事务付出代价。三百个很小的事务的成本，远远高于一个涉及 300 行的事务。

这是 API 边界上的[频繁-i-o](../频繁-i-o/)。解决办法是让客户端在一条消息中说“把这些全部做了”，并精确地定义当其中一些无法完成时会返回什么。

## 背景与制约因素

- **延迟主导着小型调用。** 对于小的负载，往返的成本远远高于工作本身。更少的调用意味着更快的客户端。
- **每个请求的开销是真实存在的。** 认证、新连接上的 TLS（传输层安全）握手、日志记录和配额检查都是每次调用付一次。
- **客户端需要知道每一个条目发生了什么。** 对一批 300 个条目只返回一个“500 Internal Server Error”是毫无用处的。
- **原子性有时是必需的，有时则是有害的。** 一笔银行转账的两条腿必须一起成功；而 300 个独立的库存调整可能不应当因为一个 SKU 未知就一起失败。
- **无界的批次是危险的。** 一个有一百万个条目的批次会变成一个拒绝服务的攻击途径、一次请求超时和一次内存峰值。
- **重试必须是安全的。** 一个在一个批次上超时的客户端不知道哪些条目已经被应用了。
- **HTTP 语义变得更加模糊。** 一个状态码无法描述 300 个结果，而缓存也无法像缓存单个 `GET` 响应那样缓存一个 `POST` 批次。

## 解决方案

为客户端真正会批量执行的每一种操作添加一个专门的批量方法。请求携带一个子请求数组；响应携带一个顺序相同的结果数组。在契约中把三项决定明确下来：

1. **原子性。** 要么整个批次是一个[原子](https://en.wikipedia.org/wiki/Atomicity_(database_systems))单元（所有条目都成功，或者一个都不应用），要么条目是独立的，而响应报告每一个结果。Google 的 AIP-231 要求批量获取方法是原子的，而 AIP-233 要求同步的批量创建是原子的，只允许那些明确选择加入的异步批次出现部分成功。其他的 API，例如 Elasticsearch 的 bulk API，在设计上就是非原子的。为每一个方法选择一种行为，或者提供一个标志，并把它记录在文档中。
2. **限制。** 为条目的数量（例如 100 或 1,000）和负载的大小设定上限。用一个 `400` 或 `413` 拒绝超大的批次，并告诉客户端限制是多少。
3. **结果的形状。** 对于原子的批次，要么返回所有的结果，要么返回一个单一的错误。对于非原子的批次，返回一个 `200`（如果你采用 WebDAV 的约定，则返回 `207 Multi-Status`），其中每一个条目有一项，持有结果或者一个错误，理想情况下采用[问题详情](../问题详情/)格式。

参与者有：

- **客户端**：收集操作，并把它们拆分为不超过限制的批次。
- **批量端点**：验证信封（大小、重复项、授权），然后派发各个条目。
- **条目处理器**：与单条目端点所使用的相同的领域逻辑，使两者不会逐渐偏离。
- **结果组装器**：把每一个条目映射到它的结果，并保持顺序。

有两种风格。一个**同质**的批次把一种操作类型应用到许多资源上（`POST /v1/stock-levels:batchUpdate`）。一个**异质**的或信封式的批次在一次调用中包裹任意的 HTTP 请求，就像 Microsoft Graph 的 `$batch` 端点和 OData 的批量请求那样。同质的批次更容易验证、授权，并在一个数据库事务中运行；除非客户端确实需要混合各种操作，否则优先使用它们。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant B as Batch endpoint
    participant P as Item processor
    participant DB as Database
    C->>B: POST /stock-levels:batchUpdate (items 1..n)
    B->>B: validate size, duplicates, auth
    alt atomic
        B->>DB: begin transaction
        loop each item
            B->>P: apply(item)
            P->>DB: update row
        end
        B->>DB: commit (or roll back on first error)
        B-->>C: 200 all results, or one error
    else non-atomic
        loop each item
            B->>P: apply(item)
            P-->>B: result or error
        end
        B-->>C: 200 results[i] = ok or problem
    end
```

客户端发送一个信封。当信封本身无效时（条目太多、重复的键、缺少权限），端点会尽早拒绝整个信封。否则，它让每一个条目都经过单条目端点所使用的同一个处理器。在原子模式下，第一个失败会回滚一切，而响应会指出失败的索引。在非原子模式下，每一个条目都在它在请求中所处的同一个索引上得到它自己的结果。

## 示例

一个库存服务暴露了一个非原子的批量调整，并带有一个可选择加入的原子模式。每一个条目都复用单条目的验证和领域逻辑。

```typescript
interface StockAdjustment {
  sku: string;
  delta: number; // positive to receive stock, negative to pick
  reason: "cycle-count" | "damage" | "receipt";
}

interface Problem {
  type: string;
  title: string;
  status: number;
  detail?: string;
}

type ItemResult =
  | { ok: true; sku: string; onHand: number }
  | { ok: false; sku: string; problem: Problem };

interface BatchAdjustRequest {
  requestId: string; // idempotency key for the whole batch
  atomic?: boolean;
  items: StockAdjustment[];
}

interface BatchAdjustResponse {
  results: ItemResult[];
}

const MAX_BATCH = 100;

class DomainError extends Error {
  constructor(public readonly problem: Problem) {
    super(problem.title);
  }
}

class BatchRejected extends Error {
  constructor(public readonly problem: Problem & { failedIndex?: number }) {
    super(problem.title);
  }
}

interface StockRepository {
  transaction<T>(work: (tx: StockRepository) => Promise<T>): Promise<T>;
  adjust(sku: string, delta: number): Promise<number>; // returns new on-hand
  exists(sku: string): Promise<boolean>;
}

interface ResultStore {
  get(requestId: string): Promise<BatchAdjustResponse | undefined>;
  put(requestId: string, response: BatchAdjustResponse): Promise<void>;
}

export class StockBatchService {
  constructor(
    private readonly repo: StockRepository,
    private readonly results: ResultStore,
  ) {}

  async batchAdjust(request: BatchAdjustRequest): Promise<BatchAdjustResponse> {
    this.validateEnvelope(request);

    const previous = await this.results.get(request.requestId);
    if (previous) return previous; // safe replay after a client timeout

    const response = request.atomic
      ? await this.runAtomic(request.items)
      : await this.runIndependent(request.items);

    await this.results.put(request.requestId, response);
    return response;
  }

  private validateEnvelope({ items }: BatchAdjustRequest): void {
    if (items.length === 0 || items.length > MAX_BATCH) {
      throw new BatchRejected({
        type: "https://api.example.com/problems/batch-size",
        title: "Batch size out of range",
        status: 400,
        detail: `Send between 1 and ${MAX_BATCH} items; got ${items.length}.`,
      });
    }
    const seen = new Set<string>();
    items.forEach((item, index) => {
      if (seen.has(item.sku)) {
        throw new BatchRejected({
          type: "https://api.example.com/problems/duplicate-item",
          title: "Duplicate SKU in batch",
          status: 400,
          detail: `SKU ${item.sku} appears more than once.`,
          failedIndex: index,
        });
      }
      seen.add(item.sku);
    });
  }

  private async applyOne(repo: StockRepository, item: StockAdjustment): Promise<ItemResult> {
    if (!Number.isInteger(item.delta) || item.delta === 0) {
      throw new DomainError({
        type: "https://api.example.com/problems/invalid-delta",
        title: "Delta must be a non-zero integer",
        status: 400,
      });
    }
    if (!(await repo.exists(item.sku))) {
      throw new DomainError({
        type: "https://api.example.com/problems/unknown-sku",
        title: "Unknown SKU",
        status: 404,
        detail: item.sku,
      });
    }
    const onHand = await repo.adjust(item.sku, item.delta);
    return { ok: true, sku: item.sku, onHand };
  }

  private async runIndependent(items: StockAdjustment[]): Promise<BatchAdjustResponse> {
    const results: ItemResult[] = [];
    for (const item of items) {
      try {
        results.push(await this.repo.transaction((tx) => this.applyOne(tx, item)));
      } catch (error) {
        if (!(error instanceof DomainError)) throw error; // infrastructure failure: fail the call
        results.push({ ok: false, sku: item.sku, problem: error.problem });
      }
    }
    return { results };
  }

  private async runAtomic(items: StockAdjustment[]): Promise<BatchAdjustResponse> {
    return this.repo.transaction(async (tx) => {
      const results: ItemResult[] = [];
      for (const [index, item] of items.entries()) {
        try {
          results.push(await this.applyOne(tx, item));
        } catch (error) {
          if (error instanceof DomainError) {
            throw new BatchRejected({ ...error.problem, failedIndex: index });
          }
          throw error;
        }
      }
      return { results };
    });
  }
}
```

在客户端，应用把一次循环盘点拆分为不超过服务器限制的块，保留每个条目的失败以供用户审查，并在必须重新发送一个块时复用同一个 `requestId`。

```typescript
async function syncCycleCount(adjustments: StockAdjustment[], countId: string): Promise<ItemResult[]> {
  const failures: ItemResult[] = [];
  for (let start = 0; start < adjustments.length; start += MAX_BATCH) {
    const chunk = adjustments.slice(start, start + MAX_BATCH);
    const body: BatchAdjustRequest = { requestId: `${countId}:${start}`, items: chunk };

    const response = await fetch("https://inventory.example.com/v1/stock-levels:batchAdjust", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Batch starting at ${start} rejected: ${response.status}`);

    const { results } = (await response.json()) as BatchAdjustResponse;
    failures.push(...results.filter((r) => !r.ok));
  }
  return failures; // show these to the warehouse supervisor
}
```

有三个细节很重要。信封错误（条目太多、重复的 SKU）会拒绝整个调用，因为它们意味着客户端把批次构建错了。一个条目上的领域错误在非原子模式下会成为 `results` 中的一项，而在原子模式下会中止事务。基础设施错误，例如丢失了一个数据库连接，在两种模式下都会让整个调用失败，因为服务器无法为任何结果作担保；这时，存储在 `requestId` 之下的结果让客户端可以在不重复应用的情况下进行重试（参见[幂等键](../幂等键/)）。

## 何时使用

- 客户端经常一次对许多同一类型的资源进行操作：批量导入、同步作业、用户界面中的多选动作。
- 往返延迟或每个请求的开销主导着每一个操作的成本。
- 拖慢客户端的是按客户端的请求速率限制，而不是数据量。
- 你需要让好几个变化一起提交，而这些资源位于一个可以运行一个事务的数据存储中。
- 移动的或高延迟的客户端难以应付许多小的调用。

## 何时不使用

- 操作很少，或者总是针对单个资源。一个批量端点是需要额外保护、编写文档和测试的表面积。
- 每个条目的工作很慢，或者批次可能非常大。改用一个[长时间运行操作](../长时间运行操作/)或一次基于文件的导入，而不是让一个 HTTP 请求保持打开好几分钟。
- 你需要跨服务的原子性。一个批量端点无法让对三个不同服务的写入成为原子的；那需要一个 [Saga 模式](../saga-模式/) 或者一次重新设计。
- HTTP/2 或 HTTP/3 的多路复用已经让许多小的请求对你的客户端来说很廉价，而对读取进行批处理会让你失去对单个 `GET` 响应的 HTTP 缓存。
- 这个“批次”混合了跨越不同后端的、不相关的操作。那是[网关聚合](../网关聚合/)，而不是一个领域批量方法。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 少得多的往返次数和每个请求的开销 | 更大、更复杂的请求和响应契约 |
| 在一个存储中对许多条目提供可选的原子性 | 部分成功的语义在双方都很容易出错 |
| 显式的每条目结果让同步作业可以恢复 | 一个缓慢的条目可能会拖延整个响应 |
| 服务器可以优化批量工作（一个事务、一次查询） | 绕过了 HTTP 缓存以及单个状态码的含义 |
| 缓解了基于请求数量的速率限制的压力 | 速率限制和授权必须对条目而不是调用进行计数 |

核心矛盾在于效率与清晰之间。一个“每次调用一个资源”的接口很容易推理：一个请求、一个状态码、一个缓存条目。一个批量方法让客户端变快、让服务器变得高效，却把许多结果折叠进一个响应中，并迫使双方处理部分失败。让批次保持同质、有界，并对原子性保持明确，复用单条目的逻辑，清晰性就大体上得以保留。

## 实现要点

- **保持顺序。** 以请求的顺序、用相同的长度返回结果，使客户端可以不加猜测地把请求和结果一一对应起来。
- **在做任何工作之前验证信封。** 大小限制、重复的键以及对每一个被引用资源的授权，都应当预先进行检查。
- **为配额对条目进行计数。** 如果一次调用可以进行 100 次写入，那么一个对调用进行计数的[限流](../限流/)策略就宽松了 100 倍。
- **让重试变得安全。** 为批次接受一个幂等键，或者让每一个条目都是幂等的（设置绝对值而不是增量，或者携带每个条目的键）。
- **不要发明第二条代码路径。** 批量端点应当调用与单条目端点相同的领域逻辑。两者之间的偏离是缺陷的一个经典来源。
- **对于批量读取，决定一个缺失的条目意味着什么。** 当任何一个资源缺失时，AIP-231 会让整个 `BatchGet` 失败，这让响应的形状保持简单；返回每个条目的“未找到”是另一种选择。
- **测试边界情况。** 空的批次、最大尺寸的批次、最大尺寸加一、重复项、在每一个位置上有一个失败的条目，以及在中途发生的一次崩溃。
- **与客户端批处理区分开来。** 分布式系统文献中的[请求批处理](../请求批处理/)模式描述的是一个客户端库，它为了吞吐量把许多独立的请求合并为发往一个服务器节点的一条网络消息。它是协议内部的一种实现技术；批量请求则是公开 API 契约中的一个方法。

## 已知应用

- Google Cloud API 遵循 AIP-231 以及 AIP-233 到 AIP-235，提供 `BatchGet`、`BatchCreate`、`BatchUpdate` 和 `BatchDelete` 方法。
- Microsoft Graph 支持 JSON 批处理：在一次 `POST /$batch` 调用中最多可以有 20 个任意的请求，并可以用 `dependsOn` 指定顺序。
- 诸如 Gmail 之类的 Google Workspace API 接受包裹了许多 API 调用的 multipart 批量请求。
- OData 定义了带有被原子性地应用的变更集的 `$batch` 请求。
- Elasticsearch 的 `_bulk` API 在一个请求中对许多文档进行索引、更新和删除，并报告每个条目的结果。

## 相关模式

- [频繁-i-o](../频繁-i-o/)：一个批量方法在 API 边界上所消除的反模式。
- [请求批处理](../请求批处理/)：在线路上进行的客户端请求合并；一种实现技术，而不是一个 API 方法。
- [网关聚合](../网关聚合/)：一次调用扇出到好几个不同的服务；而一个批次是以许多条目访问一个服务。
- [幂等键](../幂等键/)：让在一次超时之后重试一个批次变得安全。
- [长时间运行操作](../长时间运行操作/)：当一个批次对于一个 HTTP 请求来说耗时太长时，正确的形态。
- [问题详情](../问题详情/)：每个条目错误的一种标准格式。
- [限流](../限流/)：一旦存在批次，就必须考虑条目，而不仅仅是调用。

## 参考文献与延伸阅读

- Google，“AIP-231: Batch methods: Get”，API Improvement Proposals。<https://google.aip.dev/231>
- Google，“AIP-233: Batch methods: Create”，API Improvement Proposals。<https://google.aip.dev/233>
- JJ Geewax，*API Design Patterns*，Manning，2021 年。与其他标准方法和自定义方法一起讨论了批量操作。<https://www.manning.com/books/api-design-patterns>
- Olaf Zimmermann、Mirko Stocker、Daniel Lübke、Uwe Zdun 和 Cesare Pautasso，*Patterns for API Design: Simplifying Integration with Loosely Coupled Message Exchanges*，Addison-Wesley，2022 年。描述了请求捆绑（Request Bundle）模式。<https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- Microsoft，“Combine multiple HTTP requests using JSON batching”，Microsoft Graph 文档。<https://learn.microsoft.com/en-us/graph/json-batching>
- Google，“Batching requests”，Gmail API 指南。<https://developers.google.com/workspace/gmail/api/guides/batch>
- Microsoft，“Chatty I/O antipattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/>
- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。描述了请求批处理（Request Batch），即客户端的对应物。
- Wikipedia，“Batch processing”。<https://en.wikipedia.org/wiki/Batch_processing>
