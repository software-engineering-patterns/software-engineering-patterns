---
title: 繁忙前端
slug: 繁忙前端
category: anti-patterns
kind: anti-pattern
summary: 接受用户请求的那一层同时还执行长时间运行的或资源密集型的工作，于是缓慢的作业让普通的请求得不到资源，而整个前端都必须为最繁重的任务来确定规模。
aliases:
  - 繁忙前端
  - 过载的 Web 层
  - 阻塞事件循环
  - Overloaded web tier
  - Blocking the event loop
tags:
  - performance
  - scalability
  - cloud
  - background-processing
related:
  - 基于队列的负载均衡
  - 异步请求-应答
  - 竞争消费者
  - 繁忙数据库
  - 同步-i-o
  - 舱壁
  - 长时间运行操作
  - 优先级队列
---
# 繁忙前端

## 概要

繁忙前端是这样一种 Web 应用程序或 API：它在回答交互式请求的同一批进程和线程上做繁重的工作，例如生成报表、调整图片大小、压缩导出文件，或者以长链的方式调用缓慢的下游系统。因为这些资源是共享的，少数几个昂贵的请求就可能让其他每一个请求都变慢，包括健康检查和登录。修复的办法是把繁重的工作移到独立的后端工作进程中，通常是通过一个队列，并让前端保持小巧、快速和响应灵敏。

## 别名

这个名称来自 Azure Architecture Center 中 Microsoft 关于云应用程序的性能反模式。在 Node.js 圈子里，最显眼的形式是“阻塞事件循环”。运维团队有时就说“Web 层在做批处理工作”。注意，这里的“前端”指的是接收请求的服务器端层次，而不是浏览器代码，尽管同样的原则也适用于浏览器的主线程，在那里繁重的工作属于一个 [Web Worker](https://en.wikipedia.org/wiki/Web_worker)。

## 症状

- **不相关的端点之间出现的延迟尖峰。** 当有人请求一次大型导出时，产品页面和登录端点也变慢了。
- **在特定操作期间 Web 实例上很高的 CPU 或内存。** 性能剖析显示，大部分时间花在了压缩、图片处理、PDF 渲染或数据转换上，而不是在请求处理上。
- **长请求的超时。** 导出或上传在负载均衡器的空闲超时时间（通常是 30 到 120 秒）时失败，而用户进行重试，增加了更多的负载。
- **在负载之下失败的健康检查。** 编排器把健康的实例标记为不健康，因为事件循环或线程池太忙了，无法作出回答，然后重启它们，而这会杀死正在进行中的工作。
- **永远追赶不上的自动扩缩容。** 前端因为 CPU 而横向扩展，但每一个新实例也会接受繁重的作业，所以成本在增长，而延迟却没有得到修复。
- **事件循环延迟或线程池饥饿的指标。** 在 Node.js 中，`perf_hooks.monitorEventLoopDelay` 报告了数百毫秒的延迟。在线程池服务器中，当所有线程都很忙时，排队的请求不断增长。

## 成因

- **那是放置它最简单的地方。** 请求拥有所有的输入，所以处理程序完成工作并返回结果。对于小的输入，这是没有问题的，而且它能很快地发布。
- **输入增长了。** 在上线时处理 500 行数据的导出，两年后要处理 500,000 行。没有人重新审视这个设计。
- **来自用户界面的同步期望。** 界面显示一个加载指示器并等待一个下载链接，所以后端被构建为在请求之内产生文件。
- **没有后台处理的基础设施。** 在没有现成的队列和工作进程的情况下，添加一个感觉像是一个项目，所以工作就留在了 Web 层。
- **误解了异步。** 团队假设 `async` 函数或额外的后台线程能让工作不花成本。在 Node.js 中，一个异步函数中的 CPU 密集型工作仍然在单一的主线程上运行。在线程池服务器中，从 Web 进程启动许多后台线程会争夺同样的核心和内存。

## 后果

- **队头阻塞。** 在一个[事件循环](https://en.wikipedia.org/wiki/Event_loop)运行时中，一次 2 秒的同步计算会让那个进程上的其他每一个请求都延迟 2 秒。
- **耦合的扩展。** 你必须为最繁重的作业来确定每一个前端实例的规模，并且当只有作业需要容量时，也要扩展整个层次。
- **丢失的工作。** 部署、重启和健康检查失败会杀死正在进行中的作业，因为作业的生命周期与一个 HTTP 连接绑定在一起。
- **重试的放大。** 用户和客户端会重试超时的请求，所以同一个繁重的作业会并发地运行好几次，这是[重试风暴](../重试风暴/)的一个局部版本。
- **糟糕的韧性。** 一个让某个作业变慢或变得消耗大量内存的缺陷会让交互式网站瘫痪，因为它们之间没有[舱壁](../舱壁/)。

## 示例

一个电子商务管理 API 提供了一个销售导出功能。处理程序加载一个月的订单，计算每个产品的统计数据，渲染 CSV，然后压缩它，全都在请求之内进行。它使用标准的 Fetch API `Request` 和 `Response` 对象，Node.js 18 及以后的版本以及其他现代运行时都支持这些对象。

```typescript
import { gzipSync } from "node:zlib";

interface OrderLine { orderId: string; sku: string; quantity: number; unitPriceCents: number; placedAt: Date }
interface SalesRepository { linesBetween(from: Date, to: Date): Promise<OrderLine[]> }

export function makeExportHandler(sales: SalesRepository) {
  return async function handleExport(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const from = new Date(url.searchParams.get("from") ?? "");
    const to = new Date(url.searchParams.get("to") ?? "");
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      return new Response("from and to are required ISO dates", { status: 400 });
    }

    const lines = await sales.linesBetween(from, to); // can be hundreds of thousands of rows

    // CPU-bound work on the request path
    const bySku = new Map<string, { units: number; revenueCents: number; orders: Set<string> }>();
    for (const l of lines) {
      const s = bySku.get(l.sku) ?? { units: 0, revenueCents: 0, orders: new Set<string>() };
      s.units += l.quantity;
      s.revenueCents += l.quantity * l.unitPriceCents;
      s.orders.add(l.orderId);
      bySku.set(l.sku, s);
    }
    const csv = ["sku,units,revenue,orders"]
      .concat([...bySku].map(([sku, s]) => `${sku},${s.units},${(s.revenueCents / 100).toFixed(2)},${s.orders.size}`))
      .join("\n");
    const body = gzipSync(csv); // blocks the event loop for the whole compression

    return new Response(body, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Encoding": "gzip",
        "Content-Disposition": 'attachment; filename="sales.csv"',
      },
    });
  };
}
```

如果日期范围很小，这会在 200 毫秒内返回，没有人会注意到。当一位财务用户导出一整年的数据时，数据库调用需要 20 秒，而聚合和 `gzipSync` 又会占用主线程好几秒。在这几秒钟里，同一个 Node.js 进程无法接受或回答任何其他请求。健康检查失败了，编排器重启了这个实例，导出终止了，而用户再次点击了按钮。

## 重构后的方案

把接受请求与完成工作分离开来。前端验证请求，记录一个作业，在一个队列上放一条消息，然后返回 `202 Accepted` 以及一个状态 URL，这就是[异步请求-应答](../异步请求-应答/)模式。一个独立的工作进程池消费这个队列（[竞争消费者](../竞争消费者/)），把结果写入 Blob 存储，并把作业标记为完成。队列吸收了突发流量，就像在[基于队列的负载均衡](../基于队列的负载均衡/)中那样，而工作进程根据队列深度进行扩展，与 Web 层相互独立。

```typescript
import { gzip } from "node:zlib";
import { promisify } from "node:util";

// Shared contracts
export interface ExportJob { id: string; requestedBy: string; from: string; to: string }
export type JobStatus =
  | { state: "queued" | "running" }
  | { state: "done"; downloadUrl: string }
  | { state: "failed"; reason: string };

interface JobQueue { send(job: ExportJob): Promise<void>; receive(handler: (job: ExportJob) => Promise<void>): void }
interface JobStore { set(id: string, status: JobStatus): Promise<void>; get(id: string): Promise<JobStatus | undefined> }
interface BlobStore { put(key: string, body: Uint8Array, contentType: string): Promise<void>; signedUrl(key: string, ttlSeconds: number): Promise<string> }

// Front end: quick, bounded work only.
export function makeExportApi(queue: JobQueue, jobs: JobStore) {
  return {
    async start(req: Request, userId: string): Promise<Response> {
      const { from, to } = (await req.json()) as { from?: string; to?: string };
      if (!from || !to || Number.isNaN(Date.parse(from)) || Number.isNaN(Date.parse(to))) {
        return Response.json({ error: "from and to are required ISO dates" }, { status: 400 });
      }
      const job: ExportJob = { id: crypto.randomUUID(), requestedBy: userId, from, to };
      await jobs.set(job.id, { state: "queued" });
      await queue.send(job);
      return Response.json({ id: job.id }, { status: 202, headers: { Location: `/exports/${job.id}` } });
    },

    async status(jobId: string): Promise<Response> {
      const status = await jobs.get(jobId);
      return status ? Response.json(status) : new Response(null, { status: 404 });
    },
  };
}

// Back-end worker: a separate deployment that scales on queue length.
const gzipAsync = promisify(gzip); // runs on libuv's thread pool, not the main thread

export function startExportWorker(queue: JobQueue, jobs: JobStore, blobs: BlobStore, sales: SalesRepository): void {
  queue.receive(async (job) => {
    await jobs.set(job.id, { state: "running" });
    try {
      const lines = await sales.linesBetween(new Date(job.from), new Date(job.to));
      const csv = buildSalesCsv(lines);
      const key = `exports/${job.id}.csv.gz`;
      await blobs.put(key, await gzipAsync(csv), "application/gzip");
      await jobs.set(job.id, { state: "done", downloadUrl: await blobs.signedUrl(key, 3600) });
    } catch (err) {
      await jobs.set(job.id, { state: "failed", reason: err instanceof Error ? err.message : String(err) });
      throw err; // let the queue redeliver or dead-letter according to its policy
    }
  });
}

function buildSalesCsv(lines: OrderLine[]): string {
  const bySku = new Map<string, { units: number; revenueCents: number; orders: Set<string> }>();
  for (const l of lines) {
    const s = bySku.get(l.sku) ?? { units: 0, revenueCents: 0, orders: new Set<string>() };
    s.units += l.quantity;
    s.revenueCents += l.quantity * l.unitPriceCents;
    s.orders.add(l.orderId);
    bySku.set(l.sku, s);
  }
  return ["sku,units,revenue,orders"]
    .concat([...bySku].map(([sku, s]) => `${sku},${s.units},${(s.revenueCents / 100).toFixed(2)},${s.orders.size}`))
    .join("\n");
}
```

客户端向 `/exports` 发送 POST 请求，在几毫秒之内得到带有一个 `Location` 头的 `202`，然后轮询状态 URL（或者接收一个[Webhook](../webhook/)或推送通知），直到它看到 `done`。Web 层从不接触繁重的数据。如果一个工作进程崩溃了，队列会重新投递这条消息，所以要让作业具有幂等性：写入一个由作业 ID 派生出来的键，意味着第二次运行会覆盖同一个文件。

在基础设施方面，工作进程是它自己的部署、容器应用或由队列触发的无服务器函数，拥有它自己的扩展规则（例如，每 20 条排队的消息一个实例，直到一个最大值）。给它比 Web 层更多的内存和更长的超时时间。如果某些导出不能排在大型导出后面等待，就通过一个[优先级队列](../优先级队列/)来路由紧急的作业。

如果工作是 CPU 密集型的但很短（几十毫秒），一个完整的队列可能超出了你的需要。在 Node.js 中，`worker_threads` 或一个工作线程池可以在同一个进程之内把计算移出主线程。这保护了请求的延迟，但仍然共享实例的 CPU 和内存，所以它只是一个部分的修复。

要确认问题和修复，就要对前端进行测量，而不是去猜测。跟踪事件循环延迟（Node.js 通过 `perf_hooks.monitorEventLoopDelay` 暴露了它）或线程池队列长度，以及一个诸如健康检查之类的廉价端点的第 99 百分位延迟。在修改之前，每当有人运行一次导出，那个廉价端点的尾部延迟就会上升。在修改之后，那个廉价端点保持平稳，而队列深度和工作进程的 CPU 吸收了负载。一个把少数几个繁重请求与许多轻量请求混合在一起的负载测试，比一个只猛攻单一端点的负载测试更能显示出差异。

## 何时使用

在以下情况下，在前端完成工作是可以接受的：

- **工作很小并且有界。** 渲染一个页面、验证输入以及转换几百行数据是前端的正常职责。设定明确的限制（最大行数、最大文件大小），使这一点始终成立。
- **用户必须立即得到结果，而且它很快。** 一次在 100 毫秒以内完成的税费计算或简短搜索应当保持同步。
- **流量很低并且是隔离的。** 一个每天只有几位用户、与面向顾客的服务分开部署的内部工具，不需要一个队列。
- **你在制作原型。** 首先构建同步的版本来了解作业的形态，然后在知道了真实的规模之后再移走它。

## 何时不使用

- **成本随着用户数据而增长的工作。** 导出、导入、报表和批量操作最终都会超过请求的时间限制。
- **事件循环运行时中的 CPU 密集型工作。** Node.js、Deno 和浏览器主线程在这段时间内会完全停顿。
- **必须在重启之后存活下来的作业。** 任何即使实例被重新部署也必须完成的事情，都需要一个持久的队列。
- **共享的、面向顾客的前端。** 少数几位用户的繁重作业不应当降低其他所有人的体验。
- **扇出到缓慢的下游系统的调用。** 下游调用的长链会占用连接和线程；把它与[同步 I/O](../同步-i-o/)的修复结合起来，并把编排移到一个工作进程之中。

## 相关模式

- [基于队列的负载均衡](../基于队列的负载均衡/)：主要的解药；前端与工作进程之间的一个队列可以平滑突发流量。
- [异步请求-应答](../异步请求-应答/)：返回 `202 Accepted` 和一个状态 URL 的协议。
- [长时间运行操作](../长时间运行操作/)：用于向客户端暴露那些作业的 API 设计。
- [竞争消费者](../竞争消费者/)：让好几个工作进程共享队列并横向扩展。
- [舱壁](../舱壁/)：隔离繁重的工作，使它无法耗尽共享的资源。
- [繁忙数据库](../繁忙数据库/)：数据层中同样的过载问题；把工作移出数据库，不应当把它推进请求路径之中。
- [同步 I/O](../同步-i-o/)：在 I/O 上阻塞线程是让前端得不到资源的一种相关方式。

## 参考文献与延伸阅读

- Microsoft，“Busy Front End antipattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/busy-front-end/>
- Microsoft，“Background jobs”，Azure Architecture Center 最佳实践。<https://learn.microsoft.com/en-us/azure/architecture/best-practices/background-jobs>
- Microsoft，“Queue-Based Load Leveling pattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Microsoft，“Asynchronous Request-Reply pattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/patterns/asynchronous-request-reply>
- Node.js，“Don't Block the Event Loop (or the Worker Pool)”。<https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop>
- Node.js 文档，“Worker threads”。<https://nodejs.org/api/worker_threads.html>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年。关于消息传递、通道和竞争消费者的基础模式。
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。诸如舱壁和超时之类的稳定性模式，它们能防止缓慢的工作拖垮一个系统。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
