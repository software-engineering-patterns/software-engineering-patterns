---
title: 同步 I/O
slug: 同步-i-o
category: anti-patterns
kind: anti-pattern
summary: 在一个 I/O 操作完成期间阻塞调用线程或事件循环，于是进程在此期间无法做其他的工作。
aliases:
  - 同步 I/O
  - 阻塞 I/O
  - 异步之上的同步
  - Blocking I/O
  - Sync-over-Async
tags:
  - performance
  - concurrency
  - asynchronous-programming
  - scalability
related:
  - 事件循环
  - 忙等待
  - 回调地狱
  - 线程池
  - future-与-promise
  - 异步请求-应答
  - 频繁-i-o
  - 反应器
---
# 同步 I/O

## 概要

同步 I/O 意味着一个线程，或者在 Node.js 中那个单一的[事件循环](https://en.wikipedia.org/wiki/Event_loop)，在等待一次磁盘读取、一次网络调用或一次数据库查询完成的时候处于空闲状态。在它等待的时候，它无法为任何其他人提供服务。在一个每请求一线程的服务器中，这会浪费线程和内存，直到线程池被耗尽。在一个事件循环运行时中，一次阻塞调用会冻结进程中的每一个请求。修复的办法是端到端地使用你的平台已经提供的[异步 I/O](https://en.wikipedia.org/wiki/Asynchronous_I/O) 接口。

## 别名

Microsoft 的 Azure 性能反模式目录把它称为同步 I/O（Synchronous I/O）。开发者们也说“阻塞 I/O”，而在 .NET 圈子里，“异步之上的同步”（sync-over-async）描述的是代码阻塞在一个异步操作的结果上的变体（例如 `.Result` 或 `.Wait()`）。在 Node.js 中，最常见的形式是从一个请求处理程序中调用诸如 `readFileSync` 之类的 `*Sync` 函数。

## 症状

- **低 CPU、高延迟、低吞吐量。** 服务器大部分时间处于空闲状态，然而请求在排队。瓶颈在于等待，而不是计算。
- **线程池饥饿。** 在基于线程的运行时中，繁忙线程的数量攀升到线程池的上限，新的请求等待一个线程，而运行时缓慢地注入更多的线程，为栈消耗内存。
- **事件循环滞后。** 在 Node.js 中，每当一个请求触及一个大文件或一个缓慢的资源时，事件循环延迟指标就会出现尖峰，健康检查超时，而不相关的请求也变慢了。
- **每个人的延迟都与最慢的依赖成正比。** 一次缓慢的调用会拖住那些甚至没有使用那个依赖的请求。
- **代码异味。** 处理程序中的 `readFileSync`、`execSync`、`pbkdf2Sync`、`zlib.gzipSync`；服务器代码中的 `.Result`、`.Wait()` 或 `Thread.sleep`；异步方法内部的同步 HTTP 客户端调用。

## 成因

- **同步 API 写起来更简单。** 一次阻塞调用可以从上到下地阅读；早期使用回调的异步代码更难理解。现代的 `async`/`await` 消除了大部分这样的借口。
- **为脚本编写的代码被移到了服务器之中。** `readFileSync` 在一个命令行工具中或在启动时是没有问题的，然后它在一个请求处理程序中被复用了。
- **没有异步接口的遗留库。** 较老的驱动程序或 SDK 只提供阻塞调用。
- **部分的迁移。** 一个异步的控制器调用一个同步的仓储，或者一个同步方法阻塞在一个异步方法上，于是好处就丢失了。
- **隐藏的阻塞。** 一个同步地写入磁盘的日志库，一个每次调用都重新读取一个文件的配置读取器，或者一个与 I/O 阻塞得一样多的 CPU 密集型哈希函数。

## 后果

- **糟糕的可扩展性。** 并发受限于线程（在每请求一线程的服务器中）或者受限于一个线程（在事件循环服务器中），而不是受限于真实的资源容量。这是 [C10k 问题](https://en.wikipedia.org/wiki/C10k_problem)的核心。
- **浪费的内存。** 每一个被阻塞的线程都保留着一个栈，默认常常是大约一兆字节，却什么都不做。
- **队头阻塞。** 在一个事件循环中，一个缓慢的同步操作会延迟进程中的其他每一个请求、计时器和健康检查。
- **级联的缓慢。** 调用方超时并重试，增加了负载，而这可能会滑入一场[重试风暴](../重试风暴/)。
- **某些运行时中的死锁。** 在持有一个同步上下文的同时阻塞在一个异步结果上可能会造成死锁，这是一个众所周知的 .NET 故障。

## 示例

一个 Node.js 中的文档服务返回发票 PDF。它从磁盘读取一个模板，进行渲染，进行压缩，写入一行审计日志，并用一个密码风格的哈希来验证一个下载令牌。每一步都使用同步 API。

```typescript
import { createServer } from "node:http";
import { readFileSync, appendFileSync } from "node:fs";
import { pbkdf2Sync, timingSafeEqual } from "node:crypto";
import { gzipSync } from "node:zlib";

declare function renderInvoice(template: Buffer, invoiceId: string): Buffer;
declare function lookupTokenRecord(invoiceId: string): { salt: string; hash: Buffer };

createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const invoiceId = url.searchParams.get("id") ?? "";
  const token = url.searchParams.get("token") ?? "";

  // CPU-heavy, blocks the event loop for tens of milliseconds.
  const record = lookupTokenRecord(invoiceId);
  const derived = pbkdf2Sync(token, record.salt, 210_000, 32, "sha256");
  if (!timingSafeEqual(derived, record.hash)) {
    res.writeHead(403).end();
    return;
  }

  const template = readFileSync("/srv/templates/invoice.tmpl");    // disk I/O, blocks
  const pdf = renderInvoice(template, invoiceId);
  const body = gzipSync(pdf);                                       // CPU work, blocks
  appendFileSync("/var/log/invoice-downloads.log", `${new Date().toISOString()} ${invoiceId}\n`); // blocks

  res.writeHead(200, { "content-type": "application/pdf", "content-encoding": "gzip" });
  res.end(body);
}).listen(8080);
```

在轻负载之下，这感觉很快。有 200 个并发下载时，每一个请求都会依次因为密钥派生、磁盘读取、压缩和日志写入而阻塞那个单一的事件循环。请求被严格地按顺序处理。p99 延迟攀升到好几秒，就绪探针超时，而编排器重启了一个完全健康的进程。

## 重构后的方案

为 I/O 使用异步 API，把 CPU 密集型的工作推到运行时的工作线程池上，流式传输大的响应体而不是缓冲它们，并缓存那些不会变化的东西。处理程序从上到下都是 `async` 的，所以事件循环在各个步骤之间保持空闲。

```typescript
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { pbkdf2, timingSafeEqual } from "node:crypto";
import { createGzip } from "node:zlib";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";

const pbkdf2Async = promisify(pbkdf2); // runs on libuv's thread pool, not the event loop

declare function renderInvoice(template: Buffer, invoiceId: string): Promise<Buffer>;
declare function lookupTokenRecord(invoiceId: string): Promise<{ salt: string; hash: Buffer }>;

// Read the template once and reuse it; it changes only on deploy.
let templatePromise: Promise<Buffer> | undefined;
const loadTemplate = () => (templatePromise ??= readFile("/srv/templates/invoice.tmpl"));

// One append stream for the process; writes are buffered and asynchronous.
const auditLog = createWriteStream("/var/log/invoice-downloads.log", { flags: "a" });

async function isTokenValid(invoiceId: string, token: string): Promise<boolean> {
  const record = await lookupTokenRecord(invoiceId);
  const derived = await pbkdf2Async(token, record.salt, 210_000, 32, "sha256");
  return timingSafeEqual(derived, record.hash);
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://localhost");
    const invoiceId = url.searchParams.get("id") ?? "";
    const token = url.searchParams.get("token") ?? "";

    if (!(await isTokenValid(invoiceId, token))) {
      res.writeHead(403).end();
      return;
    }

    const pdf = await renderInvoice(await loadTemplate(), invoiceId);
    auditLog.write(`${new Date().toISOString()} ${invoiceId}\n`);

    res.writeHead(200, { "content-type": "application/pdf", "content-encoding": "gzip" });
    await pipeline(Readable.from([pdf]), createGzip(), res); // compress in chunks with backpressure
  } catch (error) {
    if (!res.headersSent) res.writeHead(500).end();
    else res.destroy(error as Error);
  }
}).listen(8080);
```

关键的修改：

- **异步的文件和加密 API。** `readFile` 和 `pbkdf2` 的回调形式把工作交给 libuv 的线程池，并在它完成时恢复处理程序。与此同时，事件循环为其他请求提供服务。
- **流式压缩。** `pipeline` 分块进行压缩，并遵守来自一个缓慢客户端的[背压](../背压/)，而不是在一次同步调用中构建整个压缩后的缓冲区。
- **不在每个请求中读取静态数据。** 模板只加载一次，这完全消除了这次 I/O（参见[无缓存](../无缓存/)）。
- **异步的日志记录。** 一个单一的追加流在后台对写入进行批处理。

在诸如经典的 Java servlet 或 ASP.NET 之类的每请求一线程的运行时中，同样的原则以不同的机制来应用：使用异步的数据库驱动程序和 HTTP 客户端，从控制器中返回 `Task` 或 `CompletableFuture`，并且永远不要阻塞在一个异步结果上。Java 的虚拟线程让阻塞调用在许多工作负载中再次变得廉价，这改变了权衡，但在同步块或本地调用内部进行阻塞，仍然可能会钉住载体线程。

更多的指导：

- **测量事件循环延迟。** Node.js 暴露了 `perf_hooks.monitorEventLoopDelay()`。当 p99 延迟超过几十毫秒时发出警报。
- **分离 CPU 密集型的工作。** 异步 I/O 对事件循环上的长时间计算没有帮助。对于繁重的渲染、图片处理或大型 JSON 解析，使用工作线程或一个独立的服务。
- **让它一路异步到底。** 一条异步链中间的一个单独的阻塞调用，同样会阻塞线程。
- **不要用轮询来矫枉过正。** 用一个检查一个标志的循环来取代一次阻塞等待是[忙等待](../忙等待/)，它浪费的是 CPU 而不是线程。
- **长时间的操作值得一种不同的交互方式。** 如果一个请求确实需要好几分钟，就使用[异步请求-应答](../异步请求-应答/)，使客户端进行轮询或者接收一个回调，而不是保持一个连接处于打开状态。

## 何时使用

在以下情况下，同步 I/O 是正确的、有意为之的选择：

- **启动和关闭。** 在服务器开始监听之前同步地读取配置或证书，既简单又无害。
- **命令行工具和脚本。** 一个一次只做一件事的单用户程序，从异步的复杂性中得不到任何好处。
- **异步开销占主导地位的非常快的本地操作。** 在一个批处理作业的热点循环中，从一个基于内存的文件系统中读取一个很小的文件，同步地进行可能更快。
- **为廉价阻塞而设计的运行时。** 拥有轻量级线程的语言，例如 Go 的 goroutine 或 Java 的虚拟线程，让你可以编写阻塞风格的代码，而运行时在底层对 I/O 进行多路复用。

## 何时不使用

- **在事件循环服务器的请求处理程序中。** 一次阻塞调用会让进程中的每一个请求都停顿下来。
- **在高并发之下的每请求一线程的服务器中。** 被阻塞的线程会在 CPU 变得繁忙之前很久就耗尽线程池。
- **在调用远程服务时。** 网络延迟是不可预测的；永远不要为它占住一个线程或事件循环。
- **在阻塞于一个异步结果上时。** 异步之上的同步结合了两种模型的成本，并且可能会造成死锁。
- **在供他人使用的库中。** 库代码无法知道调用方的并发模型，所以它应当暴露异步接口。

## 相关模式

- [事件循环](../事件循环/)：同步 I/O 最明显地破坏的并发模型。
- [反应器](../反应器/)：事件驱动的、非阻塞服务器背后的模式。
- [线程池](../线程池/)：在基于线程的服务器中被阻塞调用耗尽的资源。
- [Future 与 Promise](../future-与-promise/)：借助 `async`/`await` 让异步代码变得可读的抽象。
- [回调地狱](../回调地狱/)：曾经把团队推向同步代码的可读性问题。
- [忙等待](../忙等待/)：消耗 CPU 的表亲；两者都在等待的时候浪费资源。
- [异步请求-应答](../异步请求-应答/)：把长时间的操作与请求的生命周期解耦。
- [频繁 I/O](../频繁-i-o/)：许多小的 I/O 调用；与同步 I/O 结合在一起时，每一次调用都会阻塞。

## 参考文献与延伸阅读

- Microsoft，“Synchronous I/O antipattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/synchronous-io/>
- Microsoft，“Performance antipatterns for cloud applications”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Node.js，“Overview of Blocking vs Non-Blocking”。<https://nodejs.org/en/learn/asynchronous-work/overview-of-blocking-vs-non-blocking>
- Node.js，“Don't Block the Event Loop (or the Worker Pool)”。<https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop>
- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。描述了反应器、前摄器以及用于非阻塞服务器的相关模式。
- Dan Kegel，“The C10K problem”，1999 年及之后的修订版。<http://www.kegel.com/c10k.html>
- Wikipedia，“Asynchronous I/O”。<https://en.wikipedia.org/wiki/Asynchronous_I/O>
- Wikipedia，“Event loop”。<https://en.wikipedia.org/wiki/Event_loop>
