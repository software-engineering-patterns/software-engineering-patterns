---
title: Synchronous I/O
slug: synchronous-i-o
category: anti-patterns
kind: anti-pattern
summary: Blocking the calling thread or event loop while an I/O operation completes, so the process cannot do other work in the meantime.
aliases:
  - Blocking I/O
  - Sync-over-Async
tags:
  - performance
  - concurrency
  - asynchronous-programming
  - scalability
related:
  - event-loop
  - busy-waiting
  - callback-hell
  - thread-pool
  - future-and-promise
  - asynchronous-request-reply
  - chatty-i-o
  - reactor
---

# Synchronous I/O

## Summary

Synchronous I/O means a thread, or in Node.js the single [event loop](https://en.wikipedia.org/wiki/Event_loop), sits idle while waiting for a disk read, a network call, or a database query to finish. While it waits, it cannot serve anyone else. In a thread-per-request server, that wastes threads and memory until the pool is exhausted. In an event-loop runtime, one blocking call freezes every request in the process. The fix is to use the [asynchronous I/O](https://en.wikipedia.org/wiki/Asynchronous_I/O) interfaces your platform already provides, end to end.

## Also known as

Microsoft's Azure performance antipatterns catalog calls it Synchronous I/O. Developers also say "blocking I/O", and in .NET circles "sync-over-async" describes the variant where code blocks on an asynchronous operation's result (for example `.Result` or `.Wait()`). In Node.js, the most common form is calling the `*Sync` functions such as `readFileSync` from a request handler.

## Symptoms

- **Low CPU, high latency, low throughput.** The server is mostly idle, yet requests queue up. The bottleneck is waiting, not computing.
- **Thread pool starvation.** In thread-based runtimes, the number of busy threads climbs to the pool limit, new requests wait for a thread, and the runtime slowly injects more threads, using memory for stacks.
- **Event-loop lag.** In Node.js, event-loop delay metrics spike, health checks time out, and unrelated requests become slow whenever one request touches a large file or a slow resource.
- **Latency proportional to the slowest dependency for everyone.** A single slow call holds up requests that do not even use that dependency.
- **Code smells.** `readFileSync`, `execSync`, `pbkdf2Sync`, `zlib.gzipSync` in handlers; `.Result`, `.Wait()`, or `Thread.sleep` in server code; synchronous HTTP client calls inside async methods.

## Causes

- **Synchronous APIs are simpler to write.** A blocking call reads top to bottom; early asynchronous code with callbacks was harder to follow. Modern `async`/`await` removes most of that excuse.
- **Code written for scripts moved into servers.** `readFileSync` is fine in a command-line tool or at startup, and then gets reused in a request handler.
- **Legacy libraries without asynchronous interfaces.** Older drivers or SDKs only offer blocking calls.
- **Partial migration.** An asynchronous controller calls a synchronous repository, or a synchronous method blocks on an asynchronous one, so the benefit is lost.
- **Hidden blocking.** A logging library that writes synchronously to disk, a configuration reader that re-reads a file per call, or a CPU-heavy hashing function that blocks as much as I/O does.

## Consequences

- **Poor scalability.** Concurrency is limited by threads (in thread-per-request servers) or by one thread (in event-loop servers) rather than by real resource capacity. This is the heart of the [C10k problem](https://en.wikipedia.org/wiki/C10k_problem).
- **Wasted memory.** Each blocked thread keeps a stack, often around a megabyte by default, doing nothing.
- **Head-of-line blocking.** In an event loop, one slow synchronous operation delays every other request, timer, and health check in the process.
- **Cascading slowness.** Callers time out and retry, adding load, which can tip into a [Retry Storm](../retry-storm/).
- **Deadlocks in some runtimes.** Blocking on an asynchronous result while holding a synchronization context can deadlock, a well-known .NET failure.

## Example

A document service in Node.js returns invoice PDFs. It reads a template from disk, renders, compresses, writes an audit line, and verifies a download token with a password-style hash. Every step uses the synchronous API.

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

Under a light load this feels fast. With 200 concurrent downloads, each request blocks the single event loop for the key derivation, the disk reads, the compression, and the log write, one after another. Requests are served strictly in sequence. The p99 latency climbs into seconds, the readiness probe times out, and the orchestrator restarts a perfectly healthy process.

## Refactored solution

Use asynchronous APIs for I/O, push CPU-heavy work onto the runtime's worker pool, stream large bodies instead of buffering them, and cache what does not change. The handler is `async` from top to bottom, so the event loop stays free between steps.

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

The key changes:

- **Asynchronous file and crypto APIs.** `readFile` and the callback form of `pbkdf2` hand work to libuv's thread pool and resume the handler when it completes. The event loop serves other requests meanwhile.
- **Streaming compression.** `pipeline` compresses in chunks and respects [Backpressure](../backpressure/) from a slow client, rather than building the whole compressed buffer in one synchronous call.
- **No per-request reads of static data.** The template is loaded once, which removes the I/O entirely (see [No Caching](../no-caching/)).
- **Asynchronous logging.** A single append stream batches writes in the background.

In thread-per-request runtimes such as classic Java servlets or ASP.NET, the same principle applies with different mechanics: use asynchronous database drivers and HTTP clients, return `Task` or `CompletableFuture` from controllers, and never block on an asynchronous result. Java's virtual threads make blocking calls cheap again for many workloads, which shifts the trade-off, but blocking inside synchronized sections or native calls can still pin carrier threads.

Further guidance:

- **Measure event-loop delay.** Node.js exposes `perf_hooks.monitorEventLoopDelay()`. Alert when p99 delay exceeds a few tens of milliseconds.
- **Separate CPU-bound work.** Asynchronous I/O does not help with long computations on the event loop. Use worker threads or a separate service for heavy rendering, image processing, or large JSON parsing.
- **Make it asynchronous all the way down.** A single blocking call in the middle of an asynchronous chain blocks the thread just the same.
- **Do not over-correct with polling.** Replacing a blocking wait with a loop that checks a flag is [Busy Waiting](../busy-waiting/), which wastes CPU instead of threads.
- **Long operations deserve a different interaction.** If a request legitimately takes minutes, use [Asynchronous Request-Reply](../asynchronous-request-reply/) so the client polls or receives a callback, rather than holding a connection open.

## When to use

Synchronous I/O is the right, deliberate choice in these situations:

- **Startup and shutdown.** Reading configuration or certificates synchronously before the server starts listening is simple and harmless.
- **Command-line tools and scripts.** A single-user program that does one thing at a time gains nothing from asynchronous complexity.
- **Very fast local operations where the asynchronous overhead dominates.** Reading a tiny file from a memory-backed filesystem in a hot loop of a batch job can be faster synchronously.
- **Runtimes designed for cheap blocking.** Languages with lightweight threads, such as Go's goroutines or Java's virtual threads, let you write blocking-style code while the runtime multiplexes I/O under the hood.

## When to not use

- **In request handlers of event-loop servers.** One blocking call stalls every request in the process.
- **In thread-per-request servers under high concurrency.** Blocked threads exhaust the pool long before CPU is busy.
- **When calling remote services.** Network latency is unpredictable; never hold a thread or the loop for it.
- **When blocking on an asynchronous result.** Sync-over-async combines the costs of both models and can deadlock.
- **In libraries used by others.** Library code cannot know the caller's concurrency model, so it should expose asynchronous interfaces.

## Related patterns

- [Event Loop](../event-loop/): the concurrency model that synchronous I/O breaks most visibly.
- [Reactor](../reactor/): the pattern behind event-driven, non-blocking servers.
- [Thread Pool](../thread-pool/): the resource that blocking calls exhaust in thread-based servers.
- [Future and Promise](../future-and-promise/): the abstraction that makes asynchronous code readable with `async`/`await`.
- [Callback Hell](../callback-hell/): the readability problem that once pushed teams toward synchronous code.
- [Busy Waiting](../busy-waiting/): the CPU-burning cousin; both waste resources while waiting.
- [Asynchronous Request-Reply](../asynchronous-request-reply/): decouples long operations from the request lifetime.
- [Chatty I/O](../chatty-i-o/): many small I/O calls; combined with synchronous I/O, each one blocks.

## References and further reading

- Microsoft, "Synchronous I/O antipattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/synchronous-io/>
- Microsoft, "Performance antipatterns for cloud applications", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Node.js, "Overview of Blocking vs Non-Blocking". <https://nodejs.org/en/learn/asynchronous-work/overview-of-blocking-vs-non-blocking>
- Node.js, "Don't Block the Event Loop (or the Worker Pool)". <https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop>
- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. Describes Reactor, Proactor, and related patterns for non-blocking servers.
- Dan Kegel, "The C10K problem", 1999 and later revisions. <http://www.kegel.com/c10k.html>
- Wikipedia, "Asynchronous I/O". <https://en.wikipedia.org/wiki/Asynchronous_I/O>
- Wikipedia, "Event loop". <https://en.wikipedia.org/wiki/Event_loop>
