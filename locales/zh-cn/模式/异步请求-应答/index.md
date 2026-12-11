---
title: 异步请求-应答
slug: 异步请求-应答
category: cloud
kind: pattern
summary: 立即接受一个长时间运行的请求并给出一个状态位置，在后台完成工作，并让客户端轮询那个位置，直到结果就绪。
aliases:
  - 异步请求应答
  - 使用 202 Accepted 的 HTTP 轮询
  - Async Request-Reply
  - HTTP Polling with 202 Accepted
tags:
  - http
  - asynchronous-messaging
  - api
  - long-running-work
related:
  - 长时间运行操作
  - webhook
  - 基于队列的负载均衡
  - 请求-应答
  - 轮询消费者
  - 幂等键
  - 竞争消费者
  - 事务发件箱
---
# 异步请求-应答

## 概要

当一个请求所需的时间超过了一个 HTTP 连接应当保持打开的时间时，服务器会立即以 `202 Accepted` 以及一个客户端可以检查进度的 URL 作答。工作在后台进行，通常是在一个队列后面。客户端轮询状态 URL，在每两次检查之间等待服务器所建议的时长，直到状态表明结果已经就绪，并指出它位于何处。

## 别名

异步请求应答（Async Request-Reply）、使用 202 Accepted 的 HTTP 轮询（HTTP polling with 202 Accepted）。API 风格指南把面向客户端的契约描述为一个[长时间运行操作](../长时间运行操作/)。

## 意图

把一个后端处理一个请求所需的时间，与一个客户端能够在一个连接上承受的等待时间解耦开来，同时仍然给客户端一种清晰的、可以轮询的方式来获知工作何时完成以及在哪里找到结果。

## 问题

你的会计平台让客户以 PDF 的形式下载一份年终对账单。对于一个小账户，对账单需要两秒钟来构建。对于一个有着 400,000 笔交易的批发客户，它需要四分钟：查询分类账、对账、渲染和上传。

第一个实现在 `POST` 处理器之内完成所有的事情。小账户没有问题。大账户则会撞上负载均衡器 60 秒的空闲超时，客户会看到一个 `504 Gateway Timeout`，而服务器还在继续渲染一份没有人会收到的 PDF。客户又点击了一次，开始了第二个四分钟的作业。在财政年度的最后一天，几百位客户同时这样做，Web 层的工作槽位被耗尽了，而普通的页面加载也开始失败。

Web 层被要求为一项它无法控制时长的工作保持一个连接处于打开状态。把每一个超时都提高到十分钟只会转移问题而不会解决它：代理、移动网络和浏览器都有它们自己的限制，而被长期占用的连接仍然会占住服务器资源。

## 背景与制约因素

- **有些工作天生就很慢。** 报表生成、媒体处理、批量导入和资源配置可能需要几分钟或几个小时。
- **HTTP 中间方有超时。** 负载均衡器、网关和客户端库会在缓慢的工作完成之前很久就关闭空闲的连接。
- **客户端可能无法被访问到。** 一个浏览器或者一个位于防火墙之后的客户端并不总是能接收一个回调，所以服务器不能简单地在之后推送结果。
- **资源应当被尽早释放。** 为每一个进行中的作业持有一个连接会限制前端的并发量。
- **客户端需要进度和结果。** “已接受”是不够的；客户端最终必须得知作业是否成功以及结果在哪里。
- **轮询是有代价的。** 每一次状态检查都是一个请求。轮询得太频繁会浪费容量；太少则会增加延迟。
- **重试会发生。** 客户端和网络会重复请求，所以把同一个作业提交两次不能创建出两个作业。

## 解决方案

把交互拆分为三个资源和两个阶段。

1. **提交。** 客户端发送请求。API 对它进行校验，记录一个作业，把工作交给一个后台处理器（通常通过一个队列），并返回 `202 Accepted`，带有一个指向一个状态端点的 `Location` 头，以及一个建议在第一次检查之前等待多久的 `Retry-After` 头。
2. **轮询。** 客户端向状态端点发出 `GET` 请求。当作业处于待处理状态时，端点会以 `200 OK` 以及一个描述状态的主体作答。当作业完成时，它会以 `303 See Other` 以及一个指向结果的 `Location` 头作答。如果作业失败了，状态会以一种结构化的形式报告这次失败。

参与者有：

- **客户端**：提交作业，轮询状态，并获取结果。
- **API 端点**：校验、记录、入队，并快速地以 `202` 作出响应。
- **状态端点**：从持久存储中报告作业的状态。
- **作业存储**：每一个作业状态的持久记录，由状态端点读取，并由工作者更新。
- **队列和工作者**：执行缓慢的工作，然后更新作业存储。
- **结果资源**：完成的输出所在的地方，常常是一个有时间限制的存储 URL。

这不同于消息传递模式[请求-应答](../请求-应答/)，在后者中，一个请求者在一个通道上发送一条消息，并在一个应答通道上接收应答。异步请求-应答适用于那些说 HTTP、无法监听应答的客户端，所以应答变成了一个它们去获取的资源。当客户端*能够*接收调用时，一个 [Webhook](../webhook/) 回调会取代轮询，并且通常更高效。许多 API 两者都提供。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API endpoint
    participant Q as Queue
    participant W as Worker
    participant S as Status endpoint
    C->>A: POST /accounts/42/statement-exports
    A->>Q: enqueue job 7f3c
    A-->>C: 202 Accepted, Location: /statement-exports/7f3c/status, Retry-After: 5
    Q->>W: deliver job 7f3c
    C->>S: GET /statement-exports/7f3c/status
    S-->>C: 200 OK {state: "running"}, Retry-After: 5
    W->>W: build and upload PDF
    C->>S: GET /statement-exports/7f3c/status
    S-->>C: 303 See Other, Location: result URL
    C->>C: GET result URL, download PDF
```

前端只做快速的工作：校验、一次数据库插入以及一次队列发送。工作者可以花上好几分钟，单独进行扩展，并在客户端不会注意到的情况下进行重试。状态端点很廉价，因为它只读取一行。303 重定向告诉客户端用 `GET` 去获取一个不同的资源，这在这里是正确的语义：客户端是在获取一个结果，而不是重新提交原来的请求。

## 示例

下面的 API 处理器使用 Web 标准的 `Request` 和 `Response` 类型，所以它们可以在 Node.js 18 或更高版本、Deno、Bun 或者一个边缘运行时中运行。存储和队列是接口，所以你可以用你的数据库和代理来支撑它们。

```typescript
// statement-exports.ts
import { randomUUID } from "node:crypto";

export type ExportState = "queued" | "running" | "succeeded" | "failed";

export interface ExportJob {
  id: string;
  accountId: string;
  year: number;
  state: ExportState;
  idempotencyKey: string;
  resultUrl?: string;
  failureReason?: string;
}

export interface ExportJobStore {
  insert(job: ExportJob): Promise<void>; // unique on (accountId, idempotencyKey)
  get(id: string): Promise<ExportJob | undefined>;
  findByIdempotencyKey(accountId: string, key: string): Promise<ExportJob | undefined>;
  update(id: string, changes: Partial<Pick<ExportJob, "state" | "resultUrl" | "failureReason">>): Promise<void>;
}

export interface ExportQueue {
  send(message: { jobId: string }): Promise<void>;
}

const RETRY_AFTER_SECONDS = "5";

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

export function statementExportApi(store: ExportJobStore, queue: ExportQueue) {
  return {
    // POST /accounts/:accountId/statement-exports
    async submit(request: Request, accountId: string): Promise<Response> {
      const key = request.headers.get("idempotency-key");
      if (!key) return json(400, { title: "Idempotency-Key header is required" });
      const { year } = (await request.json()) as { year?: unknown };
      if (typeof year !== "number" || !Number.isInteger(year)) return json(400, { title: "year must be an integer" });

      let job = await store.findByIdempotencyKey(accountId, key);
      if (!job) {
        job = { id: randomUUID(), accountId, year, state: "queued", idempotencyKey: key };
        await store.insert(job);
        await queue.send({ jobId: job.id });
      }
      const statusUrl = `/statement-exports/${job.id}/status`;
      return json(202, { id: job.id, state: job.state }, { location: statusUrl, "retry-after": RETRY_AFTER_SECONDS });
    },

    // GET /statement-exports/:id/status
    async status(id: string): Promise<Response> {
      const job = await store.get(id);
      if (!job) return json(404, { title: "Unknown export" });
      switch (job.state) {
        case "queued":
        case "running":
          return json(200, { id, state: job.state }, { "retry-after": RETRY_AFTER_SECONDS });
        case "succeeded":
          return new Response(null, { status: 303, headers: { location: job.resultUrl ?? "" } });
        case "failed":
          return json(200, { id, state: job.state, reason: job.failureReason });
      }
    },
  };
}

// The worker, fed by the queue. Transient errors are rethrown so the broker redelivers.
export async function processStatementExport(
  message: { jobId: string },
  deliveryCount: number,
  store: ExportJobStore,
  renderStatementPdf: (accountId: string, year: number) => Promise<Uint8Array>,
  uploadForDownload: (jobId: string, pdf: Uint8Array) => Promise<string>, // returns a time-limited URL
): Promise<void> {
  const job = await store.get(message.jobId);
  if (!job || job.state === "succeeded" || job.state === "failed") return; // duplicate delivery
  await store.update(job.id, { state: "running" });
  try {
    const pdf = await renderStatementPdf(job.accountId, job.year);
    await store.update(job.id, { state: "succeeded", resultUrl: await uploadForDownload(job.id, pdf) });
  } catch (error) {
    if (deliveryCount < 5) throw error;
    await store.update(job.id, { state: "failed", failureReason: error instanceof Error ? error.message : String(error) });
  }
}
```

客户端带着一个幂等键提交一次，遵守 `Retry-After`，限制它的等待时间，并在一个截止时间到来时放弃。它在 Node.js 中于服务器端运行，在那里 `redirect: "manual"` 会暴露 303，使客户端可以把它当作“已完成”。一个浏览器客户端则会让 `fetch` 跟随重定向，并转而检查 `response.redirected`。

```typescript
// export-client.ts
import { randomUUID } from "node:crypto";

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function retryAfterMs(header: string | null, fallbackMs: number): number {
  if (!header) return fallbackMs;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return seconds * 1000;
  const date = Date.parse(header); // Retry-After may also be an HTTP date
  return Number.isNaN(date) ? fallbackMs : Math.max(0, date - Date.now());
}

export async function downloadYearEndStatement(baseUrl: string, accountId: string, year: number): Promise<string> {
  const deadline = Date.now() + 15 * 60_000;
  const submit = await fetch(new URL(`/accounts/${accountId}/statement-exports`, baseUrl), {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": randomUUID() },
    body: JSON.stringify({ year }),
  });
  if (submit.status !== 202) throw new Error(`Export rejected with ${submit.status}`);
  const statusUrl = new URL(submit.headers.get("location") ?? "", baseUrl);
  let waitMs = retryAfterMs(submit.headers.get("retry-after"), 5_000);

  while (Date.now() + waitMs < deadline) {
    await sleep(Math.min(waitMs, 60_000));
    const response = await fetch(statusUrl, { redirect: "manual" });
    if (response.status === 303) return response.headers.get("location") ?? "";
    if (!response.ok) throw new Error(`Status check failed with ${response.status}`);
    const body = (await response.json()) as { state: string; reason?: string };
    if (body.state === "failed") throw new Error(`Export failed: ${body.reason ?? "unknown reason"}`);
    waitMs = retryAfterMs(response.headers.get("retry-after"), waitMs);
  }
  throw new Error("Gave up waiting for the statement export");
}

const downloadUrl = await downloadYearEndStatement("https://api.ledger.example.com", "42", 2025);
console.log(`Statement ready: ${downloadUrl}`);
```

在基础设施一侧，队列是一个持久的代理，工作者是一个单独扩展的[竞争消费者](../竞争消费者/)池，而结果位于对象存储中，在一个短期有效的签名 URL 后面，所以 API 层永远不会流式传输大文件。

## 何时使用

- 处理通常需要的时间比路径上的代理、网关或客户端的超时更长。
- 客户端无法接收回调：浏览器、移动应用，或者位于防火墙之后的调用者。
- 你希望前端保持响应，而缓慢的工作被缓冲起来，并以后端自己的节奏被处理。
- 客户端需要得知它们所启动的工作的结果，而不仅仅是它被接受了。
- 你希望在实现是消息驱动的同时，让 API 在风格上保持同步（普通的 HTTP）。

## 何时不使用

- 工作在一两秒之内就能完成；一个同步的响应对所有人来说都更简单。
- 客户端可以可靠地接收回调。一个 [Webhook](../webhook/) 可以避免轮询流量。
- 客户端需要一个连续的更新流；服务器发送事件或 WebSocket 更合适。
- 调用者根本不需要结果；即发即弃的消息传递就足够了。
- 你需要对完成进行实时的响应。轮询会增加最多一个间隔的延迟。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无论作业有多长，前端都能在几毫秒之内作出响应 | 客户端必须实现轮询、截止时间和重定向处理 |
| 在缓慢的工作期间不会有连接被保持打开 | 轮询会产生流量，并增加最多一个间隔的延迟 |
| 后端处理可以独立地扩展和重试 | 更多的活动部件：作业存储、队列、工作者、状态端点 |
| 适用于任何 HTTP 客户端，包括浏览器 | 作业状态必须被持久地存储并被清理 |
| 天然适合幂等的提交和重复投递 | 失败会在更晚的时候、在离导致它们的请求更远的地方浮现出来 |

核心矛盾在于响应性与简单性之间。你放弃了最简单的 API（一次调用，一个答案），以换取一个保持快速的前端和一个可以慢慢来的后端。轮询间隔正是这个矛盾每天都会显现出来的地方：根据作业真实的时长分布来调整 `Retry-After`，并让它对那些明显很长的作业逐渐增长，而不是在一个小时之内每秒钟都进行轮询。

## 实现要点

- **让提交变得幂等。** 要求一个[幂等键](../幂等键/)，并用一个唯一约束来支撑它，使一个被重试的 `POST` 会返回已有的作业，而不是启动另一个。
- **原子地记录和入队。** 先插入作业再发送消息，可能会在发送失败时让一个作业卡在 `queued` 状态。使用一个[事务发件箱](../事务发件箱/)，或者一个会从被插入的行触发处理的存储。
- **对状态端点进行授权。** 作业 ID 会通过日志和浏览器历史泄露出去。检查调用者是否拥有这个作业，或者使用一个无法猜测的签名状态 URL。
- **让作业过期。** 在一段规定的时间内保留已完成的作业和结果，然后删除它们，并在此后返回 `404` 或 `410 Gone`。
- **清晰地报告失败。** 在状态或结果资源上使用一个结构化的错误主体，例如问题详情（Problem Details，RFC 9457）。
- **在重要的时候支持取消。** 在作业资源上的一个 `DELETE` 让客户端可以停止它们不再需要的工作。
- **返回 303，而不是 302。** 一个 `303 See Other` 告诉客户端用 `GET` 获取结果；有些客户端会在一个 `302` 上重放原来的方法。

## 已知应用

- Azure 资源管理器以及许多 Azure REST API 会为长时间运行的操作返回带有 `Location` 或 `Azure-AsyncOperation` 头的 `202 Accepted`。
- Google 的 API 改进提案定义了长时间运行的操作（AIP-151），在其中一个方法返回一个由客户端轮询的操作资源。
- 许多用于资源配置、媒体转码和批量数据导出的云提供商 API 都遵循先提交再轮询的模型。

## 相关模式

- [长时间运行操作](../长时间运行操作/)：同一个交互在 API 设计方面的视角，关注的是如何在契约中对操作资源进行建模。
- [Webhook](../webhook/)：推送的替代方案；服务器在作业完成时调用客户端。
- [基于队列的负载均衡](../基于队列的负载均衡/)：API 与工作者之间吸收突发的队列。
- [请求-应答](../请求-应答/)：应答经由一个应答通道而不是通过轮询到达的消息传递模式。
- [轮询消费者](../轮询消费者/)：客户端循环的一般形态。
- [竞争消费者](../竞争消费者/)：工作者池如何扩展。
- [幂等键](../幂等键/)：让重复的提交变得安全。
- [事务发件箱](../事务发件箱/)：让作业记录与入队的消息保持一致。

## 参考文献与延伸阅读

- Microsoft，“Asynchronous Request-Reply pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/async-request-reply>
- R. Fielding、M. Nottingham 和 J. Reschke（编），“HTTP Semantics”，RFC 9110，IETF，2022 年，关于 202 Accepted、303 See Other 和 Retry-After 的各节。<https://www.rfc-editor.org/rfc/rfc9110>
- M. Nottingham、E. Wilde 和 S. Dalal，“Problem Details for HTTP APIs”，RFC 9457，IETF，2023 年。<https://www.rfc-editor.org/rfc/rfc9457>
- Google，“AIP-151: Long-running operations”，API Improvement Proposals。<https://google.aip.dev/151>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年，“Request-Reply”和“Polling Consumer”。<https://www.enterpriseintegrationpatterns.com/>
- Wikipedia，“Polling (computer science)”。<https://en.wikipedia.org/wiki/Polling_(computer_science)>
- Wikipedia，“List of HTTP status codes”。<https://en.wikipedia.org/wiki/List_of_HTTP_status_codes>
