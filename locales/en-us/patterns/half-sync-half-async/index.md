---
title: Half-Sync/Half-Async
slug: half-sync-half-async
category: concurrency
kind: pattern
summary: Split a concurrent system into an asynchronous layer that handles I/O events efficiently and a synchronous layer where simple blocking code does the real work, joined by a queue.
aliases: []
tags:
  - concurrency
  - architecture
  - posa2
  - queues
  - worker-threads
related:
  - reactor
  - proactor
  - active-object
  - producer-consumer
  - thread-pool
  - leader-followers-concurrency
  - event-loop
  - queue-based-load-leveling
---

# Half-Sync/Half-Async

## Summary

Half-Sync/Half-Async is an architectural pattern that splits a concurrent system into two layers that each use the programming model they are good at. An asynchronous layer reacts to I/O events without blocking, a synchronous layer runs straightforward, blocking-style code on its own threads, and a queueing layer between them hands requests from one to the other. You get the efficiency of event-driven I/O and the simplicity of sequential code, at the price of a queue and a thread hop.

## Intent

Decouple asynchronous and synchronous service processing in a concurrent system, so that each can be programmed in its natural style without one degrading the other, and let them communicate through a well-defined queueing layer.

## Problem

A payments platform receives settlement files from card networks as webhooks. Each webhook delivers a batch of a few thousand transactions. The service must acknowledge the webhook quickly (the network retries after a few seconds), then parse the batch, match every transaction to an order, compute fees and currency conversions, and produce a reconciliation report.

The team built it on Node.js because the HTTP side needs to juggle hundreds of slow connections cheaply, which an [event loop](https://en.wikipedia.org/wiki/Event_loop) does well. Then the reconciliation code landed on the same thread. Matching and fee calculation for a large batch take a few hundred milliseconds of pure CPU. While a batch runs, the event loop cannot accept connections, answer health checks, or acknowledge other webhooks, so the networks time out and resend, which makes the backlog worse.

Rewriting reconciliation as a chain of tiny asynchronous steps that yield to the event loop would fix the latency but turn readable business logic into a maze of callbacks and chunking. Moving everything to blocking threads would make the reconciliation easy but waste a thread on every idle connection. Neither style suits the whole system. You want each half of the problem in the style that fits it.

## Context and forces

- **I/O is asynchronous by nature.** Network cards, disks, and operating systems deliver events when they happen, and event-driven code handles many connections with few threads.
- **Business logic is easier to write synchronously.** Sequential code with local variables, loops, and exceptions is easier to write, review, and debug than state machines or callback chains.
- **Long computations block event loops.** Any CPU-heavy or blocking step on the asynchronous side stalls every other event.
- **Threads are not free.** One thread per connection costs memory and [context switches](https://en.wikipedia.org/wiki/Context_switch) when connections are many and mostly idle.
- **The two sides run at different speeds,** so something has to absorb bursts between them and push back when the slow side falls behind.

## Solution

Divide the system into three layers.

- **Asynchronous service layer**: handles low-level I/O events without blocking. In an operating system this is interrupt handlers; in an application it is a [Reactor](../reactor/) or [Proactor](../proactor/) event loop. It does the minimum: read the bytes, validate the envelope, enqueue a message, acknowledge.
- **Queueing layer**: a buffer between the two halves. It converts asynchronous events into messages that synchronous services can consume, provides flow control when the synchronous side is behind, and is the only place the two layers touch.
- **Synchronous service layer**: one or more threads (or processes) running higher-level services in a blocking, sequential style. Each takes a message from the queue, processes it start to finish, and may block on a database or a file without harming anyone else.
- **External event sources**: the network, devices, or timers that produce the events the asynchronous layer handles.

Communication can flow both ways. Results from the synchronous side go back through a second queue (or a completion message) for the asynchronous side to write out.

## Structure

```mermaid
flowchart TB
    subgraph Sync["Synchronous service layer"]
        W1["Worker thread 1"]
        W2["Worker thread 2"]
        W3["Worker thread 3"]
    end
    subgraph Queue["Queueing layer"]
        Q[("Bounded job queue")]
    end
    subgraph Async["Asynchronous service layer"]
        L["Event loop: HTTP server"]
    end
    N["Card network webhooks"] --> L
    L -- "enqueue batch" --> Q
    Q -- "dequeue" --> W1
    Q -- "dequeue" --> W2
    Q -- "dequeue" --> W3
    W1 -. "result message" .-> L
```

Webhooks arrive at the event loop, which parses the request, enqueues the batch, and acknowledges within milliseconds. Worker threads in the synchronous layer pull batches off the queue and run the reconciliation as plain sequential code. When a worker finishes, it posts a result message, which the event loop picks up as just another event.

## Example

In Node.js the asynchronous layer is the main thread's event loop, the synchronous layer is a pool of `worker_threads`, and the queueing layer is a bounded queue in the main thread that feeds idle workers through `postMessage`. First, the synchronous half. It is ordinary blocking code, and it can take as long as it needs.

```typescript
// reconcile-worker.ts: the synchronous service layer
import { parentPort } from "node:worker_threads";

export interface SettlementLine { txId: string; orderId: string; amountMinor: number; currency: string }
export interface SettlementBatch { batchId: string; network: string; lines: SettlementLine[] }
export interface ReconciliationReport { batchId: string; matched: number; unmatched: string[]; feesMinor: number }

const FEE_BASIS_POINTS: Record<string, number> = { visa: 14, mastercard: 15, amex: 25 };

function reconcile(batch: SettlementBatch): ReconciliationReport {
  const unmatched: string[] = [];
  let matched = 0;
  let feesMinor = 0;
  const rate = FEE_BASIS_POINTS[batch.network] ?? 20;
  for (const line of batch.lines) {
    if (!/^ORD-\d+$/.test(line.orderId)) {
      unmatched.push(line.txId);
      continue;
    }
    matched++;
    feesMinor += Math.round((line.amountMinor * rate) / 10_000);
  }
  return { batchId: batch.batchId, matched, unmatched, feesMinor };
}

parentPort!.on("message", (batch: SettlementBatch) => {
  parentPort!.postMessage({ ok: true, report: reconcile(batch) });
});
```

Next, the queueing layer. It is bounded so that a flood of webhooks turns into fast rejections, not unbounded memory growth.

```typescript
// reconcile-pool.ts: the queueing layer
import { Worker } from "node:worker_threads";
import type { SettlementBatch, ReconciliationReport } from "./reconcile-worker.js";

interface Job {
  batch: SettlementBatch;
  resolve: (report: ReconciliationReport) => void;
  reject: (error: unknown) => void;
}

export class QueueFullError extends Error {}

export class ReconcilePool {
  private readonly idle: Worker[] = [];
  private readonly queue: Job[] = [];
  private readonly busy = new Map<Worker, Job>();

  constructor(size: number, private readonly maxQueued: number) {
    for (let i = 0; i < size; i++) this.idle.push(this.spawn());
  }

  // Throws synchronously when full, so the caller can push back before acknowledging.
  submit(batch: SettlementBatch): Promise<ReconciliationReport> {
    if (this.queue.length >= this.maxQueued) {
      throw new QueueFullError(`queue full (${this.maxQueued})`);
    }
    return new Promise((resolve, reject) => {
      this.queue.push({ batch, resolve, reject });
      this.dispatch();
    });
  }

  get depth(): number {
    return this.queue.length;
  }

  private dispatch(): void {
    while (this.idle.length > 0 && this.queue.length > 0) {
      const worker = this.idle.pop()!;
      const job = this.queue.shift()!;
      this.busy.set(worker, job);
      worker.postMessage(job.batch);
    }
  }

  private spawn(): Worker {
    const worker = new Worker(new URL("./reconcile-worker.js", import.meta.url));
    worker.on("message", (msg: { ok: true; report: ReconciliationReport }) => {
      const job = this.busy.get(worker);
      this.busy.delete(worker);
      this.idle.push(worker);
      job?.resolve(msg.report);
      this.dispatch();
    });
    worker.on("error", (error) => {
      this.busy.get(worker)?.reject(error);
      this.busy.delete(worker);
      this.idle.push(this.spawn()); // replace the crashed worker
      this.dispatch();
    });
    return worker;
  }
}
```

Finally, the asynchronous layer: an HTTP server that never does heavy work itself.

```typescript
// server.ts: the asynchronous service layer
import { createServer } from "node:http";
import { availableParallelism } from "node:os";
import { ReconcilePool, QueueFullError } from "./reconcile-pool.js";
import type { SettlementBatch } from "./reconcile-worker.js";

const pool = new ReconcilePool(Math.max(1, availableParallelism() - 1), 200);

declare function saveReport(report: unknown): Promise<void>;

createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/webhooks/settlements") {
    res.writeHead(404).end();
    return;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const batch = JSON.parse(Buffer.concat(chunks).toString("utf8")) as SettlementBatch;

  let work: Promise<unknown>;
  try {
    work = pool.submit(batch);
  } catch (error) {
    if (!(error instanceof QueueFullError)) throw error;
    res.writeHead(503, { "retry-after": "30" }).end(); // tell the network to retry later
    return;
  }

  work
    .then(saveReport)
    .catch((error) => console.error(`batch ${batch.batchId} failed`, error));

  res.writeHead(202, { "content-type": "application/json" });
  res.end(JSON.stringify({ accepted: batch.batchId, queued: pool.depth }));
}).listen(8080);
```

The handler acknowledges with `202 Accepted` as soon as the batch is queued. If the queue is full, `submit` throws immediately and the handler answers `503` with a `Retry-After` header, which is flow control expressed in HTTP. The reconciliation code in the worker never sees a socket, and the server code never sees a fee table.

## When to use

- Your system must handle many concurrent I/O sources efficiently and also run substantial processing per request.
- The processing is CPU-heavy or calls blocking libraries (image processing, PDF rendering, legacy database drivers, compression) that would stall an event loop.
- You want application developers to write sequential code without learning the event-driven framework underneath.
- Input arrives in bursts that the processing side cannot absorb at full speed, so you need a buffer and a back-pressure point.

## When to not use

- Every request needs only a little CPU and the I/O libraries are already non-blocking. A plain [Event Loop](../event-loop/) is simpler and faster.
- The per-message work is tiny compared with the cost of the queue hop and copying data between threads. The pattern then adds latency for nothing.
- Latency is critical and the extra hand-off, cache misses, and context switch matter. [Leader/Followers](../leader-followers-concurrency/) avoids the queue by letting the thread that detects an event also process it.
- The work must survive a process restart. An in-memory queue loses everything on a crash; use a durable broker with [Queue-Based Load Leveling](../queue-based-load-leveling/) instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Each layer uses the programming model that suits it | A queue hop on every request adds latency and copying |
| Long or blocking work no longer stalls I/O | Data crossing the boundary must be serialized or shared carefully |
| Sequential business logic is easy to write and test | More moving parts: pool sizing, queue limits, worker crash handling |
| The queue gives a natural back-pressure and observability point | Context switches and lost CPU cache locality between layers |
| Layers can be scaled and tuned independently | Debugging spans threads; stack traces stop at the queue |

The central tension is between efficiency and simplicity. A purely asynchronous system is lean but hard to program; a purely synchronous one is easy to program but scales poorly with idle connections. Half-Sync/Half-Async pays a fixed cost per request (the hand-off) to buy both. That cost is worth it when the work per request dwarfs it, and wasteful when it does not.

## Implementation notes

- **Bound the queue and expose its depth.** Queue depth is the single best indicator that the synchronous layer is undersized. Alert on it.
- **Size the worker pool to the work.** For CPU-bound work, roughly one worker per core, leaving one for the event loop. For blocking I/O, more workers, limited by what the downstream system tolerates.
- **Keep the asynchronous layer thin.** If a parsing step grows heavy (the `JSON.parse` of a very large body, say), move it across the boundary too.
- **Copying versus sharing.** `postMessage` uses structured cloning; for large binary payloads, transfer an `ArrayBuffer` instead of copying it.
- **Handle worker crashes.** Reject the in-flight job, replace the worker, and keep dispatching, as `spawn` does on `error`.
- **Variations.** The queueing layer can be an [Active Object](../active-object/) when the synchronous side is a single serialized service, or a [Thread Pool](../thread-pool/) when jobs are independent. The asynchronous side can be a Reactor (ready events) or a Proactor (completed operations).

## Known uses

- Operating system kernels, the original example in POSA2: interrupt handlers form the asynchronous layer, user processes making blocking system calls form the synchronous layer, and kernel buffers such as socket queues sit between them.
- Node.js runs JavaScript on an event loop while libuv executes blocking file system, DNS, and crypto operations on a separate thread pool.
- Java servlet containers such as Tomcat accept connections with NIO selectors, then dispatch each request to a worker thread that runs a blocking servlet.
- The SEDA (staged event-driven architecture) research by Matt Welsh and colleagues generalized the idea into chains of event-driven stages connected by queues.

## Related patterns

- [Reactor](../reactor/): a common implementation of the asynchronous layer, driven by readiness events.
- [Proactor](../proactor/): an alternative asynchronous layer driven by completion events.
- [Active Object](../active-object/): can serve as the queueing layer with a single synchronous consumer.
- [Thread Pool](../thread-pool/): the usual shape of the synchronous layer.
- [Producer-Consumer](../producer-consumer/): the queueing layer is a producer-consumer buffer.
- [Leader/Followers](../leader-followers-concurrency/): a lower-latency alternative that removes the queue between detecting and processing events.
- [Event Loop](../event-loop/): the runtime mechanism underneath the asynchronous layer.
- [Queue-Based Load Leveling](../queue-based-load-leveling/): the same idea at the scale of distributed services, with a durable broker as the queue.

## References and further reading

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> Chapter 5 covers Half-Sync/Half-Async.
- Douglas C. Schmidt and Charles D. Cranor, "Half-Sync/Half-Async: An Architectural Pattern for Efficient and Well-structured Concurrent I/O", in *Pattern Languages of Program Design 2*, edited by John Vlissides, James Coplien, and Norman Kerth, Addison-Wesley, 1996.
- Douglas C. Schmidt, "Half Sync/Half Async", POSA2 chapter draft. <https://www.dre.vanderbilt.edu/~schmidt/PDF/HS-HA.pdf>
- Matt Welsh, David Culler, and Eric Brewer, "SEDA: An Architecture for Well-Conditioned, Scalable Internet Services", *Proceedings of the 18th ACM Symposium on Operating Systems Principles* (SOSP), 2001.
- libuv documentation, "Design overview". <https://docs.libuv.org/en/v1.x/design.html>
- Node.js documentation, "Worker threads". <https://nodejs.org/api/worker_threads.html>
- Node.js, "The Node.js Event Loop". <https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick>
- Wikipedia, "Staged event-driven architecture". <https://en.wikipedia.org/wiki/Staged_event-driven_architecture>
