---
title: Busy Front End
slug: busy-front-end
category: anti-patterns
kind: anti-pattern
summary: The tier that accepts user requests also performs long-running or resource-intensive work, so slow jobs starve ordinary requests and the whole front end must be scaled for the heaviest task.
aliases:
  - Overloaded web tier
  - Blocking the event loop
tags:
  - performance
  - scalability
  - cloud
  - background-processing
related:
  - queue-based-load-leveling
  - asynchronous-request-reply
  - competing-consumers
  - busy-database
  - synchronous-i-o
  - bulkhead
  - long-running-operation
  - priority-queue
---

# Busy Front End

## Summary

A busy front end is a web application or API that does heavy work, such as generating reports, resizing images, compressing exports, or calling slow downstream systems in long chains, on the same processes and threads that answer interactive requests. Because those resources are shared, a handful of expensive requests can make every other request slow, including health checks and logins. The fix is to move the heavy work to separate back-end workers, usually through a queue, and let the front end stay small, quick, and responsive.

## Also known as

The name comes from Microsoft's performance antipatterns for cloud applications in the Azure Architecture Center. In Node.js circles the most visible form is "blocking the event loop". Operations teams sometimes just say "the web tier is doing batch work". Note that "front end" here means the server-side tier that receives requests, not browser code, although the same principle applies to a browser's main thread, where heavy work belongs in a [web worker](https://en.wikipedia.org/wiki/Web_worker).

## Symptoms

- **Latency spikes across unrelated endpoints.** When someone requests a large export, the product page and the login endpoint slow down too.
- **High CPU or memory on web instances during specific operations.** Profiling shows most time spent in compression, image processing, PDF rendering, or data transformation, not in request handling.
- **Timeouts on long requests.** Exports or uploads fail at the load balancer's idle timeout (often 30 to 120 seconds), and users retry, adding more load.
- **Health checks failing under load.** The orchestrator marks healthy instances as unhealthy because the event loop or thread pool was too busy to answer, then restarts them, which kills in-flight work.
- **Autoscaling that never catches up.** The front end scales out because of CPU, but each new instance also accepts heavy jobs, so the cost grows without fixing latency.
- **Event loop lag or thread pool starvation metrics.** In Node.js, `perf_hooks.monitorEventLoopDelay` reports delays of hundreds of milliseconds. In thread-pool servers, queued requests grow while all threads are busy.

## Causes

- **It was the simplest place to put it.** The request has all the inputs, so the handler does the work and returns the result. For small inputs this is fine, and it ships fast.
- **Inputs grew.** The export that processed 500 rows at launch processes 500,000 rows two years later. Nobody revisited the design.
- **Synchronous expectations from the user interface.** The screen shows a spinner and waits for a download link, so the back end is built to produce the file within the request.
- **No background processing infrastructure.** Without a queue and worker in place, adding one feels like a project, so the work stays in the web tier.
- **Misunderstanding async.** Teams assume `async` functions or extra background threads make work free. In Node.js, CPU-bound work in an async function still runs on the single main thread. In thread-pool servers, launching many background threads from the web process competes for the same cores and memory.

## Consequences

- **Head-of-line blocking.** In an [event loop](https://en.wikipedia.org/wiki/Event_loop) runtime, a 2-second synchronous computation delays every other request on that process by 2 seconds.
- **Coupled scaling.** You must size every front-end instance for the heaviest job, and scale the whole tier when only the jobs need capacity.
- **Lost work.** Deployments, restarts, and health-check failures kill jobs in progress, because the job's lifetime is tied to an HTTP connection.
- **Retry amplification.** Users and clients retry timed-out requests, so the same heavy job runs several times concurrently, a local version of a [Retry Storm](../retry-storm/).
- **Poor resilience.** A bug that makes one job slow or memory-hungry takes down the interactive site, since there is no [Bulkhead](../bulkhead/) between them.

## Example

An e-commerce admin API offers a sales export. The handler loads a month of orders, computes per-product statistics, renders CSV, and compresses it, all within the request. It uses standard Fetch API `Request` and `Response` objects, as supported by Node.js 18 and later and other modern runtimes.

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

With a small date range this returns in 200 ms and nobody notices. When a finance user exports a year, the database call takes 20 seconds and the aggregation and `gzipSync` hold the main thread for several more. During those seconds, the same Node.js process cannot accept or answer any other request. Health checks fail, the orchestrator restarts the instance, the export dies, and the user clicks the button again.

## Refactored solution

Separate accepting the request from doing the work. The front end validates the request, records a job, puts a message on a queue, and returns `202 Accepted` with a status URL, which is the [Asynchronous Request-Reply](../asynchronous-request-reply/) pattern. A separate pool of workers consumes the queue ([Competing Consumers](../competing-consumers/)), writes the result to blob storage, and marks the job done. The queue absorbs bursts, as in [Queue-Based Load Leveling](../queue-based-load-leveling/), and the workers scale on queue depth independently of the web tier.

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

The client posts to `/exports`, gets `202` with a `Location` header in a few milliseconds, and polls the status URL (or receives a [Webhook](../webhook/) or push notification) until it sees `done`. The web tier never touches the heavy data. If a worker crashes, the queue redelivers the message, so make the job idempotent: writing to a key derived from the job ID means a second run overwrites the same file.

On the infrastructure side, the worker is its own deployment, container app, or serverless function triggered by the queue, with its own scaling rule (for example, one instance per 20 queued messages, up to a maximum). Give it more memory and longer timeouts than the web tier. Route urgent jobs through a [Priority Queue](../priority-queue/) if some exports must not wait behind large ones.

If the work is CPU-bound but short (tens of milliseconds), a full queue may be more than you need. In Node.js, `worker_threads` or a worker pool moves computation off the main thread within the same process. That protects request latency but still shares the instance's CPU and memory, so it is a partial fix.

To confirm the problem and the fix, measure the front end rather than guessing. Track event loop delay (Node.js exposes it through `perf_hooks.monitorEventLoopDelay`) or thread pool queue length, along with the 99th percentile latency of a cheap endpoint such as a health check. Before the change, that cheap endpoint's tail latency rises every time someone runs an export. After it, the cheap endpoint stays flat while the queue depth and worker CPU absorb the load. A load test that mixes a few heavy requests with many light ones shows the difference far better than one that only hammers a single endpoint.

## When to use

Doing the work in the front end is acceptable when:

- **The work is small and bounded.** Rendering a page, validating input, and transforming a few hundred rows are normal front-end duties. Set explicit limits (maximum rows, maximum file size) so that stays true.
- **The user must have the result immediately and it is fast.** A tax calculation or a short search that completes in under 100 ms should stay synchronous.
- **Traffic is low and isolated.** An internal tool with a few users per day, deployed separately from customer-facing services, does not need a queue.
- **You are prototyping.** Build the synchronous version first to learn the shape of the job, then move it once real sizes are known.

## When to not use

- **Work whose cost grows with user data.** Exports, imports, reports, and bulk operations will eventually exceed request time limits.
- **CPU-bound work in event-loop runtimes.** Node.js, Deno, and browser main threads stall completely for the duration.
- **Jobs that must survive restarts.** Anything that must finish even if the instance is redeployed needs a durable queue.
- **Shared, customer-facing front ends.** Heavy jobs from a few users should not degrade the experience of everyone else.
- **Calls that fan out to slow downstream systems.** Long chains of downstream calls tie up connections and threads; combine with [Synchronous I/O](../synchronous-i-o/) fixes and move the orchestration to a worker.

## Related patterns

- [Queue-Based Load Leveling](../queue-based-load-leveling/): the main cure; a queue between the front end and workers smooths bursts.
- [Asynchronous Request-Reply](../asynchronous-request-reply/): the protocol for returning `202 Accepted` and a status URL.
- [Long-Running Operation](../long-running-operation/): the API design for exposing those jobs to clients.
- [Competing Consumers](../competing-consumers/): lets several workers share the queue and scale out.
- [Bulkhead](../bulkhead/): isolates heavy work so it cannot exhaust shared resources.
- [Busy Database](../busy-database/): the same overload problem in the data tier; moving work out of the database should not push it into the request path.
- [Synchronous I/O](../synchronous-i-o/): blocking threads on I/O is a related way to starve the front end.

## References and further reading

- Microsoft, "Busy Front End antipattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/busy-front-end/>
- Microsoft, "Background jobs", Azure Architecture Center best practices. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/background-jobs>
- Microsoft, "Queue-Based Load Leveling pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Microsoft, "Asynchronous Request-Reply pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/asynchronous-request-reply>
- Node.js, "Don't Block the Event Loop (or the Worker Pool)". <https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop>
- Node.js documentation, "Worker threads". <https://nodejs.org/api/worker_threads.html>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. Foundational patterns for messaging, channels, and competing consumers.
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. Stability patterns such as bulkheads and timeouts that keep slow work from taking down a system. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
