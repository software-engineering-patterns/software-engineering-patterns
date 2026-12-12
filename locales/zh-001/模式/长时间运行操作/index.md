---
title: 长时间运行操作
slug: 长时间运行操作
category: api-design
kind: pattern
summary: 当一个请求启动的工作所需的时间超过一次合理的 HTTP 调用时，立即返回一个操作资源，让客户端对它进行轮询、等待或取消，直到它报告一个结果或一个错误。
aliases:
  - LRO
  - 操作资源
  - 异步作业资源
  - Operation resource
  - Async job resource
tags:
  - api
  - asynchronous
  - http
  - polling
related:
  - 异步请求-应答
  - webhook
  - 面向资源的设计
  - 幂等键
  - 带抖动的指数退避
  - future-与-promise
  - hateoas
  - 超时
---
# 长时间运行操作

## 概要

一个长时间运行操作（LRO）把缓慢的工作变成一个资源。启动工作的方法会立即返回一个操作对象，它有一个名称、一个 `done` 标志、进度元数据，并且最终会有一个结果或一个错误。客户端使用它们用于任何其他资源的那些标准方法，对操作进行轮询、等待、列出或取消。

## 别名

LRO；操作资源（operation resource）；异步作业资源（async job resource）。Microsoft 的 Azure 指南把同样的思想描述为一个状态监视器或操作状态资源，而其背后的基础设施级消息传递在本目录中以[异步请求-应答](../异步请求-应答/)的形式出现。

## 意图

给客户端一个统一的、持久的句柄，用于掌握那些存活时间超过单个 HTTP 请求的工作，使它们可以追踪进度、获取结果并进行取消，而无需保持一个打开的连接，也无需为每一个功能发明一个状态端点。

## 问题

一个商业智能产品让客户把一年的销售数据导出为一个 Parquet 文件。一个小租户的导出需要四秒钟。一个大租户的导出需要十一分钟。第一个版本同步地提供 `POST /v1/exports`：请求会保持一个连接，直到文件就绪，然后返回下载 URL。

大租户永远拿不到他们的导出。负载均衡器在 60 秒之后关闭空闲的连接，移动客户端在 30 秒之后放弃，而企业代理有它们自己的限制。当一个连接中断时，服务器会继续处理一个没有人会接收的导出，而客户端会重试，开始第二次十一分钟的导出。部署会杀死正在进行中的请求，所以每一次发布都会悄无声息地丢弃导出。客服无法告诉一位客户他们的导出是正在运行、已经失败还是已经完成，因为这项工作在启动它的请求之外没有身份。

然后团队添加了一个“配置一个专用数据库”的功能，接着是“批量导入联系人”，再接着是“重建搜索索引”。每一个都有它自己发明的状态端点，带有它自己的字段名称：`state`、`status`、`phase`、`isComplete`。客户端团队编写了四个不同的轮询循环。

## 背景与制约因素

- **HTTP 请求应当很短。** 负载均衡器、代理和客户端都会施加超时，而长时间的请求会占用连接和线程。
- **有些工作本质上就很慢。** 导出、资源配置、媒体转码和机器学习训练需要几分钟甚至几个小时。
- **客户端最终需要一个答案。** “已接受”是不够的；它们需要结果或者一个精确的错误。
- **工作必须在故障中存活下来。** 部署、崩溃和中断的连接不应当丢失或重复工作。
- **用户想要进度和控制。** 对于缓慢的操作，一个进度条和一个取消按钮是最基本的要求。
- **整个 API 的一致性很重要。** 对每一个缓慢的方法使用一种操作形状和一个轮询循环，对客户端来说比每个功能一个要廉价得多。

## 解决方案

把工作拆分为两个阶段。启动方法验证请求，持久地记录工作，把它交给一个后台工作者，并立即返回一个操作资源。然后这个操作就是一个带有标准方法的一等资源，而工作者会更新它，直到它完成。

操作资源（遵循 Google 的 AIP-151）有以下字段：

- `name`：一个唯一的资源名称，例如 `operations/exp-5f2a`，用于获取、等待或取消它。
- `done`：在工作运行期间为 `false`，一旦它完成，无论成功与否，都为 `true`。
- `metadata`：特定于方法的进度信息，例如完成的百分比、已处理的行数或者当前阶段。
- `response` 或 `error`：当 `done` 为 `true` 时，恰好设置其中一个。响应的类型与这个方法同步返回时的类型相同。

参与者有：

- **启动方法**：验证输入，持久化作业，把它排入队列，并返回操作。它应当接受一个[幂等键](../幂等键/)或一个由客户端选择的 ID，使重试不会启动重复的工作。
- **操作存储**：用于存储操作状态的持久化存储，与工作者进程分离。
- **工作者**：执行工作，更新元数据，并写入最终的响应或错误。工作者通常从一个队列中消费。
- **操作服务**：在操作上暴露 Get、List、Cancel、Delete 以及可选的 Wait。
- **客户端轮询器**：以不断增加的间隔进行轮询，遵守 `Retry-After`，尊重一个截止时间，并解包最终的响应。

由此产生的 API 是[Future 与 Promise](../future-与-promise/)的远程等价物：操作是一个尚不存在的值的句柄。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API
    participant S as Operation store
    participant Q as Work queue
    participant W as Worker
    C->>A: POST /v1/tenants/t1/exports (Idempotency-Key)
    A->>S: create operation (done=false)
    A->>Q: enqueue job
    A-->>C: 200 Operation {name, done: false}
    Q->>W: deliver job
    loop while running
        W->>S: update metadata (progress)
        C->>A: GET /v1/operations/{name}
        A-->>C: {done: false, metadata} + Retry-After
    end
    W->>S: done=true, response={downloadUri}
    C->>A: GET /v1/operations/{name}
    A-->>C: {done: true, response}
```

客户端从不直接等待缓慢的工作；它等待的是对操作的廉价读取。工作者和 API 只共享操作存储和队列，所以 API 可以在工作继续进行的同时被自由地重新部署，而一个崩溃的工作者的作业可以由队列重新投递。一个 `Retry-After` 头让服务器可以告诉客户端多久轮询一次，而服务器可以在负载很高时提高它。

## 示例

服务器一侧定义一个通用的操作类型，启动一次导出，并让一个工作者更新它。

```typescript
interface Status {
  code: number; // gRPC-style canonical code, for example 13 = INTERNAL
  message: string;
}

export interface Operation<TResponse, TMetadata> {
  name: string;
  done: boolean;
  metadata: TMetadata;
  response?: TResponse;
  error?: Status;
  createTime: string;
  updateTime: string;
}

interface ExportMetadata {
  state: "QUEUED" | "EXPORTING" | "UPLOADING" | "CANCELING";
  rowsExported: number;
  estimatedRows: number;
  cancelRequested: boolean;
}

interface ExportResponse {
  downloadUri: string;
  expireTime: string;
  sizeBytes: number;
}

type ExportOperation = Operation<ExportResponse, ExportMetadata>;

interface OperationStore {
  findByRequestId(requestId: string): Promise<ExportOperation | undefined>;
  insert(op: ExportOperation, requestId: string): Promise<void>;
  get(name: string): Promise<ExportOperation | undefined>;
  update(name: string, change: (op: ExportOperation) => ExportOperation): Promise<ExportOperation>;
}

interface JobQueue {
  enqueue(job: { operation: string; tenant: string; year: number }): Promise<void>;
}

export async function startExport(
  store: OperationStore,
  queue: JobQueue,
  tenant: string,
  year: number,
  requestId: string,
): Promise<ExportOperation> {
  // A retried start returns the original operation instead of starting new work.
  const existing = await store.findByRequestId(requestId);
  if (existing) return existing;

  const now = new Date().toISOString();
  const op: ExportOperation = {
    name: `operations/exp-${crypto.randomUUID()}`,
    done: false,
    metadata: { state: "QUEUED", rowsExported: 0, estimatedRows: 0, cancelRequested: false },
    createTime: now,
    updateTime: now,
  };
  await store.insert(op, requestId);
  await queue.enqueue({ operation: op.name, tenant, year });
  return op;
}

export async function cancelOperation(store: OperationStore, name: string): Promise<ExportOperation> {
  // Cancellation is a request; the worker notices it at its next checkpoint.
  return store.update(name, (op) =>
    op.done ? op : { ...op, metadata: { ...op.metadata, state: "CANCELING", cancelRequested: true }, updateTime: new Date().toISOString() },
  );
}

// Worker: runs in a separate process that consumes the job queue.
interface ExportSource {
  countRows(tenant: string, year: number): Promise<number>;
  streamBatches(tenant: string, year: number, batchSize: number): AsyncIterable<unknown[]>;
}

interface FileSink {
  write(batch: unknown[]): Promise<void>;
  finish(): Promise<{ uri: string; sizeBytes: number; expireTime: string }>;
  abort(): Promise<void>;
}

export async function runExport(
  store: OperationStore,
  source: ExportSource,
  sink: FileSink,
  job: { operation: string; tenant: string; year: number },
): Promise<void> {
  const stamp = () => new Date().toISOString();
  try {
    const estimatedRows = await source.countRows(job.tenant, job.year);
    let rowsExported = 0;

    for await (const batch of source.streamBatches(job.tenant, job.year, 10_000)) {
      await sink.write(batch);
      rowsExported += batch.length;
      const op = await store.update(job.operation, (o) => ({
        ...o,
        metadata: { ...o.metadata, state: o.metadata.cancelRequested ? "CANCELING" : "EXPORTING", rowsExported, estimatedRows },
        updateTime: stamp(),
      }));
      if (op.metadata.cancelRequested) {
        await sink.abort();
        await store.update(job.operation, (o) => ({ ...o, done: true, error: { code: 1, message: "Canceled by user" }, updateTime: stamp() }));
        return;
      }
    }

    await store.update(job.operation, (o) => ({ ...o, metadata: { ...o.metadata, state: "UPLOADING" }, updateTime: stamp() }));
    const file = await sink.finish();
    await store.update(job.operation, (o) => ({
      ...o,
      done: true,
      response: { downloadUri: file.uri, expireTime: file.expireTime, sizeBytes: file.sizeBytes },
      updateTime: stamp(),
    }));
  } catch (error) {
    await sink.abort();
    await store.update(job.operation, (o) => ({
      ...o,
      done: true,
      error: { code: 13, message: error instanceof Error ? error.message : "Export failed" },
      updateTime: stamp(),
    }));
  }
}
```

客户端辅助函数以一个不断增长的间隔进行轮询，遵守服务器的 `Retry-After`，在一个截止时间放弃，并把最终的状态转换为一个值或一个异常：

```typescript
export class OperationFailedError extends Error {
  constructor(public readonly operation: string, public readonly status: Status) {
    super(`${operation} failed: ${status.message}`);
    this.name = "OperationFailedError";
  }
}

interface WaitOptions<TMetadata> {
  signal?: AbortSignal;
  initialDelayMs?: number;
  maxDelayMs?: number;
  onProgress?: (metadata: TMetadata) => void;
}

export async function waitForOperation<TResponse, TMetadata>(
  baseUrl: string,
  operation: Operation<TResponse, TMetadata>,
  options: WaitOptions<TMetadata> = {},
): Promise<TResponse> {
  const { signal, initialDelayMs = 1_000, maxDelayMs = 30_000, onProgress } = options;
  let current = operation;
  let delay = initialDelayMs;

  while (!current.done) {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, delay);
      signal?.addEventListener("abort", () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
    });

    const response = await fetch(`${baseUrl}/v1/${current.name}`, { signal });
    if (!response.ok) throw new Error(`Polling ${current.name} failed: ${response.status}`);
    current = (await response.json()) as Operation<TResponse, TMetadata>;
    onProgress?.(current.metadata);

    const retryAfterSeconds = Number(response.headers.get("retry-after"));
    delay = retryAfterSeconds > 0 ? retryAfterSeconds * 1_000 : Math.min(delay * 1.5, maxDelayMs);
  }

  if (current.error) throw new OperationFailedError(current.name, current.error);
  if (!current.response) throw new Error(`${current.name} finished without a response`);
  return current.response;
}

// Usage: start an export, show progress, stop waiting after 20 minutes.
const api = "https://bi.example.com";
const started = await fetch(`${api}/v1/tenants/acme/exports`, {
  method: "POST",
  headers: { "content-type": "application/json", "idempotency-key": "export-acme-2025-req-42" },
  body: JSON.stringify({ year: 2025, format: "PARQUET" }),
});
const op = (await started.json()) as ExportOperation;

try {
  const result = await waitForOperation<ExportResponse, ExportMetadata>(api, op, {
    signal: AbortSignal.timeout(20 * 60 * 1000),
    onProgress: (m) => console.log(`${m.state}: ${m.rowsExported} of ${m.estimatedRows} rows`),
  });
  console.log(`Download: ${result.downloadUri} (${result.sizeBytes} bytes)`);
} catch (error) {
  if (error instanceof DOMException && error.name === "TimeoutError") {
    console.log(`Still running; check ${op.name} later.`); // the work continues on the server
  } else {
    throw error;
  }
}
```

注意，客户端的截止时间只是让客户端停止等待。操作会继续运行，而它的名称就是任何人之后从另一个进程或在另一天接手它所需要的全部东西。

## 何时使用

- 一个方法的工作经常需要超过几秒钟，或者它的持续时间随输入的大小而差异很大。
- 工作必须在部署、崩溃和中断的客户端连接中存活下来。
- 用户需要进度报告或者取消的能力。
- 一个 API 中的许多方法都很慢，而你希望它们都使用一种一致的形状和一个客户端辅助函数。
- 结果必须可以在之后由一个与启动工作的进程不同的进程获取。

## 何时不使用

- 工作可靠地在远少于一两秒的时间内完成。一个同步的响应对每个人来说都更简单。
- 客户端需要在不轮询的情况下得知完成，并且可以接收入站的 HTTP 调用；在完成时调用一个 [Webhook](../webhook/) 更高效，尽管许多 API 同时提供这两者。
- 这个“操作”实际上是一个具有它自己生命周期的长期存在的领域对象，例如一个订阅或一次由用户直接管理的训练运行。把它建模为一个带有 `state` 字段的普通资源。
- 客户端是一个需要在结果产生时就得到一个连续结果流的浏览器。流式响应或服务器发送事件更合适。
- 没有人需要结果的即发即弃工作，例如缓存预热。把它排入队列，并返回 `202 Accepted`，不需要操作。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有长时间保持的连接；可以穿过任何代理或负载均衡器 | 客户端必须轮询，这会增加延迟和请求 |
| 工作在部署和客户端断开连接中存活下来 | 需要持久化的操作存储、一个队列和工作者 |
| 在所有缓慢的方法上统一了进度、结果和取消 | 操作记录会不断累积，需要保留策略 |
| 当启动是幂等的时，重试是安全的 | 轮询间隔要在响应性与负载之间进行权衡 |
| 操作名称允许之后从任何地方进行获取 | 取消是协作式的，并且可能来得太晚而失去意义 |

核心矛盾在于响应性与成本之间。较短的轮询间隔能很快地告诉客户端工作何时完成，却会让读取负载成倍增加；较长的间隔很廉价，却会让一次四秒钟的导出感觉像是三十秒钟。一开始快速轮询，然后逐渐退避（就像示例那样），让服务器用 `Retry-After` 引导客户端，并为那些希望在不猛烈冲击 API 的情况下获得更低延迟的客户端提供一个服务器端的 Wait 方法或一个完成时的 [Webhook](../webhook/)。对于通常很快、只是有时很慢的方法，可以考虑在工作在一个很短的窗口内完成时直接返回最终结果，否则返回一个操作；RFC 7240 的 `Prefer: respond-async` 让客户端可以表达它们想要哪一种行为。

## 实现要点

- **让启动是幂等的。** 接受一个幂等键或一个由客户端选择的操作 ID；一个在启动调用上超时的客户端会重试它。
- **让响应类型与同步的类型完全相同。** 如果一个方法本可以直接返回一个 `ExportResponse`，操作的 `response` 就应当恰好是那个类型。
- **为元数据定义类型。** 记录每一个方法会报告哪些进度字段。通用的“完成百分比”常常不如诸如已导出的行数之类的领域进度有用。
- **把取消看作尽力而为。** 取消调用记录一个请求；工作者在安全的点上检查它。把一个被取消的操作报告为已完成并带有一个取消错误，使客户端可以把它与成功区分开来。
- **设定保留期。** 把已完成的操作保留一段有文档记载的时间（几天，而不是永远），并在那之后返回 `404`。会过期的下载 URL 应当放在响应中，就像示例中的 `expireTime` 那样。
- **对卡住的工作使用心跳。** 如果一个工作者在没有完成的情况下死掉了，就没有任何东西会把操作标记为已完成。记录一个心跳时间，并让一个清理器把心跳已经过时的操作标记为失败或重新排入队列。
- **暴露带有过滤器的 List。** “给我看我正在运行的导出”是一个常见的客服和 UI 需求；以 `done` 为过滤条件列出操作，并对它们进行分页。
- **从结果进行链接。** 一个从启动响应指向操作的 [HATEOAS](../hateoas/) 链接，或者一个 Azure 风格的 HTTP `Operation-Location` 头，能让客户端省去构建 URL 的工作。
- **用一个伪造的时钟和一个内存中的存储进行测试。** 一步一步地驱动工作者，并断言客户端会观察到的操作状态序列。

## 已知应用

- Google Cloud API 从缓慢的方法中返回 `google.longrunning.Operation`，并暴露 `GetOperation`、`ListOperations`、`CancelOperation`、`DeleteOperation` 和 `WaitOperation`，如 AIP-151 中所规定的那样。
- Azure Resource Manager 返回 `202 Accepted` 或 `201 Created`，并带有指向一个客户端进行轮询的状态资源的 `Azure-AsyncOperation` 或 `Location` 头。
- AWS 服务为缓慢的工作暴露任务和作业资源，例如 Amazon Transcribe 的转录作业和 AWS CloudFormation 的堆栈事件，通过 ID 进行轮询。
- Kubernetes API 走的是另一条路：客户端创建一个期望状态的资源，并观察它的 `status` 逐渐收敛，这就是上面所描述的普通资源替代方案。

## 相关模式

- [异步请求-应答](../异步请求-应答/)：通用的 HTTP 机制（接受，然后轮询一个状态端点），这个模式把它标准化为一个带有标准方法的、有类型的操作资源。
- [Webhook](../webhook/)：把完成推送给客户端，而不是让它进行轮询；常常与操作一起提供。
- [面向资源的设计](../面向资源的设计/)：操作是带有标准的 Get、List 和 Delete 方法以及一个 Cancel 自定义方法的资源。
- [幂等键](../幂等键/)：让启动调用可以安全地重试。
- [带抖动的指数退避](../带抖动的指数退避/)：许多客户端同时进行的轮询安排应当分散开来，而不是同步进行。
- [Future 与 Promise](../future-与-promise/)：进程内的类似物，一个尚不可用的结果的句柄。
- [超时](../超时/)：客户端的等待截止时间与操作自身的生命周期是分开的。
- [HATEOAS](../hateoas/)：链接可以把客户端指向操作，并在完成之后指向它的结果。

## 参考文献与延伸阅读

- Google，“AIP-151: Long-running operations”，API Improvement Proposals。<https://google.aip.dev/151>
- Microsoft，“Asynchronous Request-Reply pattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/patterns/async-request-reply>
- Microsoft，“Microsoft REST API Guidelines”，包括 Azure 关于长时间运行操作的指南。<https://github.com/microsoft/api-guidelines>
- JJ Geewax，*API Design Patterns*，Manning，2021 年。有一章讨论长时间运行操作。<https://www.manning.com/books/api-design-patterns>
- R. Fielding、M. Nottingham 和 J. Reschke（编），“HTTP Semantics”，RFC 9110，IETF，2022 年。定义了 `202 Accepted` 和 `Retry-After`。<https://www.rfc-editor.org/rfc/rfc9110>
- James M. Snell，“Prefer Header for HTTP”，RFC 7240，IETF，2014 年。定义了 `respond-async`。<https://www.rfc-editor.org/rfc/rfc7240>
- Microsoft，“Web API design best practices”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- Wikipedia，“Polling (computer science)”。<https://en.wikipedia.org/wiki/Polling_(computer_science)>
