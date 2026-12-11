---
title: Thread Pool
slug: thread-pool
category: concurrency
kind: pattern
summary: Keep a fixed set of long-lived worker threads that take tasks from a shared queue, so work runs concurrently without paying to create a thread per task or letting thread count grow without limit.
aliases:
  - Worker Pool
  - Worker Thread
  - Replicated Workers
  - Executor
tags:
  - concurrency
  - scheduling
  - resource-management
  - throughput
related:
  - producer-consumer
  - object-pool
  - bulkhead
  - fork-join
  - work-stealing
  - leader-followers-concurrency
  - half-sync-half-async
  - active-object
---

# Thread Pool

## Summary

A thread pool is a small, fixed (or bounded) set of worker threads plus a queue of tasks. Code that has work to do submits a task and gets back a handle to its result; whichever worker is free takes the next task from the queue and runs it. Threads are created once and reused, the number running at once is capped, and the queue absorbs bursts. It is how almost every server, runtime, and batch system runs concurrent work.

## Also known as

Worker Pool, Worker Thread, Replicated Workers, Executor (the Java name for the abstraction that submits tasks to a pool). See the Wikipedia article on the [thread pool](https://en.wikipedia.org/wiki/Thread_pool).

## Intent

Decouple submitting a task from the thread that runs it, reuse threads across many tasks to avoid creation costs, and bound the number of tasks running concurrently so the system degrades predictably under load.

## Problem

At month end, a billing service generates PDF invoices for 20,000 customers, and customers can also download any invoice on demand. Rendering a PDF (laying out tables, embedding fonts, compressing images) takes about 150 milliseconds of pure CPU time.

The service runs on Node.js. In the first version, the rendering happens on the main thread. During the month-end run, every other request (logins, the download endpoint, health checks) waits behind whatever invoice is rendering. The [event loop](../event-loop/) is blocked, latency jumps from 20 milliseconds to several seconds, and the orchestrator restarts the "unhealthy" instance halfway through the batch.

The second version starts a new worker thread for each invoice. Each thread costs a fresh JavaScript engine instance, several megabytes of memory, and tens of milliseconds to start. Starting 20,000 of them at once exhausts memory long before the CPU is busy. Even a few hundred at once leaves the machine context-switching between threads instead of rendering.

You want CPU-heavy work off the main thread, running on as many cores as you have, with a firm cap on how many threads exist and a defined answer for what happens when work arrives faster than the cores can handle it.

## Context and forces

- **Threads are expensive to create** and consume memory for their stacks (or, in JavaScript, for a whole isolated engine instance).
- **More threads than cores does not mean more throughput** for CPU-bound work; past a point it means more context switching and cache misses.
- **I/O-bound work needs more threads than cores**, because threads spend much of their time waiting.
- **Load is bursty.** A queue absorbs a burst; an unbounded queue turns a long burst into an out-of-memory crash or unbounded latency.
- **Callers want results**, not just fire-and-forget, and failures must reach the caller.
- **Tasks fail.** A crashed worker must not take the pool down or lose track of the task it was running.

## Solution

Create the workers up front and feed them from a queue:

1. **Submit**: the caller hands a task to the pool and receives a [Future or Promise](../future-and-promise/) for its result.
2. **Queue**: if all workers are busy, the task waits in a bounded queue. When the queue is full, a **rejection policy** decides what happens: reject with an error, run the task in the caller's thread, drop the oldest, or block the caller.
3. **Execute**: an idle worker takes the next task, runs it, and completes the caller's future with the result or the error.
4. **Reuse**: the worker goes back to taking tasks. If it crashes, the pool replaces it.
5. **Shutdown**: stop accepting tasks, let queued and running tasks finish (or cancel them), then stop the workers.

The participants are:

- **Client**: submits tasks and awaits results.
- **Task**: a self-contained unit of work with its input.
- **Task queue**: a bounded [Producer-Consumer](../producer-consumer/) buffer between clients and workers.
- **Workers**: long-lived threads that loop "take a task, run it".
- **Pool manager**: creates and replaces workers, applies the rejection policy, and handles shutdown.

Size the pool for the work. For CPU-bound tasks, start with one worker per core (minus one if the main thread also needs a core). For mixed work, *Java Concurrency in Practice* gives a well-known rule of thumb: threads = cores × target CPU utilization × (1 + wait time / compute time). Then measure.

## Structure

```mermaid
flowchart LR
    C1[Download endpoint] -->|submit| Q[(Bounded task queue)]
    C2[Month-end batch] -->|submit| Q
    Q -->|full| X[Rejection policy: 503 or wait]
    Q --> W1[Worker 1]
    Q --> W2[Worker 2]
    Q --> W3[Worker 3]
    W1 -->|result or error| F[Caller's promise]
    W2 --> F
    W3 --> F
```

Clients never talk to workers directly. They submit into the queue and receive a promise. Each worker takes one task at a time and completes the corresponding promise. When the queue is full, the rejection policy answers the client immediately, so overload becomes a fast, explicit "not now" rather than unbounded memory growth. The number of workers, not the number of requests, decides how much CPU the work can consume.

## Example

Node.js runs JavaScript on one thread, but `worker_threads` gives you real parallel threads. This pool keeps a fixed set of them, queues tasks up to a limit, rejects beyond it, replaces crashed workers, and shuts down gracefully.

```typescript
// worker-pool.ts
import { Worker } from "node:worker_threads";

export class PoolSaturatedError extends Error {
  constructor(public readonly queued: number) {
    super(`worker pool saturated: ${queued} tasks queued`);
    this.name = "PoolSaturatedError";
  }
}

type Reply<O> = { ok: true; value: O } | { ok: false; error: string };
interface Task<I, O> { input: I; resolve: (value: O) => void; reject: (error: Error) => void }

export class WorkerPool<I, O> {
  private readonly idle: Worker[] = [];
  private readonly running = new Map<Worker, Task<I, O>>();
  private readonly queue: Task<I, O>[] = [];
  private accepting = true;
  private onDrained: (() => void) | undefined;

  constructor(
    private readonly script: URL,
    private readonly options: { size: number; maxQueue: number },
  ) {
    for (let i = 0; i < options.size; i++) this.idle.push(this.spawn());
  }

  run(input: I): Promise<O> {
    if (!this.accepting) return Promise.reject(new Error("worker pool is shutting down"));
    if (this.queue.length >= this.options.maxQueue) {
      return Promise.reject(new PoolSaturatedError(this.queue.length)); // rejection policy
    }
    return new Promise<O>((resolve, reject) => {
      this.queue.push({ input, resolve, reject });
      this.dispatch();
    });
  }

  get stats() {
    return { idle: this.idle.length, busy: this.running.size, queued: this.queue.length };
  }

  async shutdown(): Promise<void> {
    this.accepting = false;
    if (this.queue.length > 0 || this.running.size > 0) {
      await new Promise<void>((resolve) => (this.onDrained = resolve));
    }
    await Promise.all(this.idle.splice(0).map((worker) => worker.terminate()));
  }

  private dispatch(): void {
    while (this.idle.length > 0 && this.queue.length > 0) {
      const worker = this.idle.pop()!;
      const task = this.queue.shift()!;
      this.running.set(worker, task);
      worker.postMessage(task.input);
    }
    if (this.queue.length === 0 && this.running.size === 0) this.onDrained?.();
  }

  private spawn(): Worker {
    const worker = new Worker(this.script);
    worker.on("message", (reply: Reply<O>) => {
      const task = this.running.get(worker);
      this.running.delete(worker);
      if (reply.ok) task?.resolve(reply.value);
      else task?.reject(new Error(reply.error));
      this.idle.push(worker);
      this.dispatch();
    });
    worker.on("error", (error: Error) => {
      this.running.get(worker)?.reject(error); // uncaught error: worker is about to exit
      this.running.delete(worker);
    });
    worker.on("exit", () => {
      const task = this.running.get(worker);
      this.running.delete(worker);
      task?.reject(new Error("worker exited while running a task"));
      const index = this.idle.indexOf(worker);
      if (index >= 0) this.idle.splice(index, 1);
      if (this.accepting || this.queue.length > 0) this.idle.push(this.spawn()); // replace it
      this.dispatch();
    });
    return worker;
  }
}
```

The worker script runs inside each thread. It catches task errors itself and reports them as data, so an ordinary rendering failure does not cost a thread.

```typescript
// invoice-worker.ts
import { parentPort } from "node:worker_threads";
import { renderInvoicePdf, type InvoiceData } from "./invoice-renderer.js";

parentPort?.on("message", async (invoice: InvoiceData) => {
  try {
    const pdf = await renderInvoicePdf(invoice); // CPU-heavy, runs off the main thread
    parentPort?.postMessage({ ok: true, value: pdf });
  } catch (error) {
    parentPort?.postMessage({ ok: false, error: error instanceof Error ? error.message : String(error) });
  }
});
```

The application shares one pool between the download endpoint and the month-end batch. The endpoint turns saturation into a `503 Service Unavailable` with a `Retry-After` header; the batch limits its own submissions so it never trips the rejection policy.

```typescript
// invoices.ts
import { availableParallelism } from "node:os";
import { WorkerPool, PoolSaturatedError } from "./worker-pool.js";
import type { InvoiceData } from "./invoice-renderer.js";

const pdfPool = new WorkerPool<InvoiceData, Uint8Array>(
  new URL("./invoice-worker.js", import.meta.url),
  { size: Math.max(1, availableParallelism() - 1), maxQueue: 200 },
);

export async function handleInvoiceDownload(invoiceId: string) {
  const invoice = await loadInvoice(invoiceId);
  try {
    const pdf = await pdfPool.run(invoice);
    return { status: 200, headers: { "content-type": "application/pdf" }, body: pdf };
  } catch (error) {
    if (error instanceof PoolSaturatedError) {
      return { status: 503, headers: { "retry-after": "5" }, body: "Busy generating invoices, try again shortly." };
    }
    throw error;
  }
}

export async function runMonthEndBilling(customerIds: string[]): Promise<string[]> {
  const failed: string[] = [];
  const inFlight = new Set<Promise<void>>();
  for (const customerId of customerIds) {
    const job: Promise<void> = (async () => {
      const invoice = await createInvoice(customerId);
      const pdf = await pdfPool.run(invoice);
      await storeAndEmail(invoice, pdf);
    })()
      .catch(() => void failed.push(customerId)) // retried in the next run
      .finally(() => inFlight.delete(job));
    inFlight.add(job);
    if (inFlight.size >= 50) await Promise.race(inFlight); // leave queue room for downloads
  }
  await Promise.all(inFlight);
  return failed;
}

process.once("SIGTERM", () => void pdfPool.shutdown());

declare function loadInvoice(id: string): Promise<InvoiceData>;
declare function createInvoice(customerId: string): Promise<InvoiceData>;
declare function storeAndEmail(invoice: InvoiceData, pdf: Uint8Array): Promise<void>;
```

The main thread now only coordinates. On an eight-core machine, seven workers render in parallel, login and health-check latency stay flat during the run, and memory is bounded by seven engine instances plus at most 200 queued invoices.

## When to use

- You have many independent, short-to-medium tasks and creating a thread per task is too slow or uses too much memory.
- CPU-heavy work would otherwise block an event loop or a request thread.
- You need a hard cap on concurrency to protect the CPU, memory, or a downstream resource.
- A server accepts requests faster than it can process them and needs a defined overload behavior.
- You want one place to observe and tune concurrency: queue depth, busy workers, rejection counts.

## When to not use

- The work is I/O-bound and your runtime is already asynchronous. In Node.js, network and database calls do not need worker threads; the event loop handles thousands of them.
- Tasks are long-lived (hours, or effectively forever, such as a connection listener). Give them dedicated threads instead of permanently occupying pool workers.
- Tasks block waiting on other tasks in the same pool. With a bounded pool, this produces thread-starvation deadlock; use separate pools or [Fork-Join](../fork-join/), whose [Work Stealing](../work-stealing/) scheduler is designed for recursive subtasks.
- You want to reuse expensive objects (connections, parsers) rather than run tasks. That is [Object Pool](../object-pool/); a thread pool executes work, an object pool lends out resources.
- Tasks need ordering guarantees across submissions. Multiple workers complete in any order; use a single-worker executor or a [Singular Update Queue](../singular-update-queue/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Reuses threads, removing per-task creation cost | Pool size and queue size need tuning, and the right values change with the workload |
| Caps concurrency, giving predictable resource use | Tasks that block on each other can deadlock a bounded pool |
| Queue absorbs bursts; rejection makes overload explicit | Queued tasks add latency that callers do not see until it is large |
| Separates task submission from execution policy | Thread-local state leaks between tasks that share a worker |
| Central place for metrics, naming, and error handling | A shared pool lets one noisy workload starve another |

The central tension is between throughput and isolation. A single large shared pool uses hardware efficiently, but one slow or flooding workload can occupy every worker and starve everything else. Separate pools per workload (the [Bulkhead](../bulkhead/) pattern) contain the damage at the cost of idle capacity in each. The queue has its own version of the tension: a long queue avoids rejecting work but converts overload into latency, often worse than an honest rejection. Keep queues short enough that a queued task still finishes within the caller's patience.

## Implementation notes

- **Bound the queue and pick a rejection policy.** Java's `Executors.newFixedThreadPool` uses an unbounded queue; under sustained overload it grows until memory runs out. Construct a `ThreadPoolExecutor` with a bounded queue and an explicit `RejectedExecutionHandler`.
- **Size from measurements.** CPU-bound: about one worker per core. I/O-bound in a blocking runtime: use the cores-utilization-wait formula and verify with load tests. [Little's law](https://en.wikipedia.org/wiki/Little%27s_law) relates queue length, throughput, and latency.
- **Isolate workloads.** Give critical and bulk work separate pools, or a priority queue, so a batch job cannot starve interactive requests. The example's batch caps its own in-flight count for the same reason.
- **Handle worker death.** Replace crashed workers and fail the task they were running, as the example's `exit` handler does.
- **Avoid nested waits.** A task that submits a subtask to the same pool and waits for it can deadlock when all workers do so at once.
- **Clean up thread-local state.** Anything a task stores in thread-local storage survives into the next task on that worker.
- **Transfer, do not copy, large buffers** between threads in Node.js by passing a transfer list to `postMessage`, when the buffer is not shared with anything else.
- **Shut down gracefully** on termination signals: stop accepting, drain, then terminate.
- **Name threads and export metrics**: pool size, busy count, queue depth, rejections, and task latency split into wait and run time.

## Known uses

- Java's `ExecutorService` and `ThreadPoolExecutor`, and the `ForkJoinPool` behind parallel streams.
- The .NET managed thread pool, used by `Task.Run` and much of the async infrastructure.
- libuv, the library under Node.js, runs file system operations, DNS lookups, and some crypto on a thread pool whose size defaults to 4 and can be changed with `UV_THREADPOOL_SIZE`.
- Python's `concurrent.futures.ThreadPoolExecutor` and `ProcessPoolExecutor`.
- Servlet containers such as Apache Tomcat run each request on a worker from a bounded pool configured by `maxThreads`.
- Piscina, a widely used worker-thread pool library for Node.js.

## Related patterns

- [Producer-Consumer](../producer-consumer/): the task queue at the heart of every thread pool.
- [Object Pool](../object-pool/): pools reusable objects that callers borrow; a thread pool runs tasks for you.
- [Bulkhead](../bulkhead/): separate pools per dependency or workload to contain failures and overload.
- [Fork-Join](../fork-join/): splits a big task into subtasks on a pool designed for recursion.
- [Work Stealing](../work-stealing/): a scheduling strategy where idle workers take tasks from busy workers' queues.
- [Leader/Followers](../leader-followers-concurrency/): a pool variant where threads take turns waiting for events, avoiding a hand-off queue.
- [Half-Sync/Half-Async](../half-sync-half-async/): an architecture where an asynchronous layer queues work for a synchronous pool.
- [Active Object](../active-object/): queues method calls for execution on its own thread or pool and returns futures.

## References and further reading

- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, and Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, chapter 6, "Task Execution", and chapter 8, "Applying Thread Pools". <https://jcip.net/>
- Douglas Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. Covers Leader/Followers and Half-Sync/Half-Async, the pool-based server architectures.
- Oracle, "ThreadPoolExecutor", Java SE 21 API documentation. <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ThreadPoolExecutor.html>
- Microsoft, "The managed thread pool", .NET documentation. <https://learn.microsoft.com/en-us/dotnet/standard/threading/the-managed-thread-pool>
- Node.js documentation, "Worker threads". <https://nodejs.org/api/worker_threads.html>
- libuv documentation, "Thread pool work scheduling". <https://docs.libuv.org/en/v1.x/threadpool.html>
- Python documentation, "concurrent.futures: Launching parallel tasks". <https://docs.python.org/3/library/concurrent.futures.html>
- Wikipedia, "Thread pool". <https://en.wikipedia.org/wiki/Thread_pool>
