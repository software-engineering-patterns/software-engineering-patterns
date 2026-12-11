---
title: Event Loop
slug: event-loop
category: concurrency
kind: pattern
summary: Run many concurrent activities on one thread by repeatedly waiting for the next event and running its handler to completion.
aliases:
  - Message loop
  - Run loop
  - Main loop
tags:
  - concurrency
  - asynchronous-io
  - single-threaded
  - nodejs
related:
  - reactor
  - proactor
  - half-sync-half-async
  - thread-pool
  - future-and-promise
  - actor-model
  - backpressure
  - active-object
---

# Event Loop

## Summary

An event loop is a single thread that repeatedly waits for something to happen (a socket becomes readable, a timer fires, a user clicks), picks the callback registered for that event, and runs it to completion before taking the next one. Because only one callback runs at a time, handlers never race each other for shared memory, and thousands of slow operations can be in flight without thousands of threads.

## Also known as

Message loop or message pump (Windows GUI programming), run loop (Apple platforms), main loop (GLib, game engines), and event dispatcher.

## Intent

Handle a large number of concurrent, mostly waiting activities on one thread by turning each activity into a sequence of short, non-blocking steps that are scheduled when their input is ready.

## Problem

Suppose you run an API gateway for an online store. Each request makes three calls to back-end services and spends 95 percent of its life waiting on the network. With one operating system thread per request, 10,000 concurrent shoppers means 10,000 threads, each with its own stack (often 1 MB reserved by default), each needing to be scheduled by the kernel. Memory runs out, context switching eats the CPU, and every piece of shared state, such as a cache or a connection pool, needs locks. This is the "C10K problem" that Dan Kegel described in 1999.

The threads are not doing anything most of the time. They exist only to remember where each request was when it started waiting. If you could store that "where was I" in a small object instead of a whole thread stack, and have one thread react whenever any of the 10,000 waits finishes, you would need far less memory and no locks at all.

## Context and forces

- **Most work is waiting.** Network services, user interfaces, and file servers spend far more time waiting on input and output (I/O) than computing.
- **Threads are expensive.** Each costs stack memory, kernel bookkeeping, and context switches, and the number you can create is bounded.
- **Shared state is hard to protect.** Preemptive threads can interleave anywhere, so every shared variable needs synchronization and every lock invites [deadlock](https://en.wikipedia.org/wiki/Deadlock).
- **Operating systems offer readiness notification.** Calls such as `epoll`, `kqueue`, and I/O completion ports let one thread wait on thousands of sources at once.
- **Latency must stay low for everyone.** One slow handler delays every other activity sharing the thread.
- **Code should stay readable.** Splitting logic into callbacks scatters it; promises and `async`/`await` exist to put it back together.

## Solution

Dedicate one thread to a loop with the following steps:

1. Run any tasks that are already ready, one at a time, each to completion.
2. If nothing is ready, compute how long until the next timer is due.
3. Block in the event demultiplexer (for example `epoll_wait`) for at most that long, waiting for I/O readiness or completion.
4. Turn each event that arrived into a ready task by looking up the callback registered for it.
5. Repeat until there are no pending timers, no open I/O sources, and no queued tasks.

The participants are:

- **Event sources**: sockets, files, timers, signals, user input, and messages posted from other threads.
- **Event demultiplexer**: the operating system facility that waits on many sources at once and reports which are ready.
- **Task queues**: ordered lists of callbacks ready to run. Real loops often have several, with priorities. JavaScript runs all queued microtasks (promise continuations) after each task, before taking the next one.
- **Timer store**: usually a min-heap ordered by due time.
- **Handlers**: short, non-blocking callbacks. A handler that needs to wait registers a new callback (or `await`s, which does the same thing) and returns.

The golden rule follows directly: never block the loop. A handler that computes for 200 milliseconds, or makes a synchronous file read, stalls every other activity for that long.

The event loop is the scheduling core underneath several catalog patterns. The [Reactor](../reactor/) pattern describes how a loop demultiplexes readiness events and dispatches them to registered handlers; the [Proactor](../proactor/) pattern describes the variant where the operating system performs the I/O and the loop dispatches completion events. The event loop itself is the broader idea: one thread, one queue, run-to-completion, whatever the event sources are.

## Structure

```mermaid
flowchart TD
    Start([loop start]) --> Ready{tasks ready?}
    Ready -- yes --> Run[run next task to completion]
    Run --> Micro[drain microtask queue]
    Micro --> Ready
    Ready -- no --> Alive{timers, I/O, or tasks pending?}
    Alive -- no --> Exit([exit])
    Alive -- yes --> Wait[block in demultiplexer until next timer or I/O event]
    Wait --> Enqueue[expired timers and I/O callbacks become ready tasks]
    Enqueue --> Ready
```

The loop alternates between two modes. While work is ready, it runs tasks one after another, draining the microtask queue after each. When nothing is ready, it sleeps inside the demultiplexer, waking either because I/O arrived or because the earliest timer is due. Each wake turns events into ready tasks, and the cycle continues. The loop exits only when nothing could ever produce another event.

## Example

The first example is a small, deterministic event loop with virtual time. It has no real I/O, which makes it useful in tests of scheduling logic, and it shows every moving part: a ready queue, a timer heap, run-to-completion, and the "sleep until the next timer" step.

```typescript
type Task = () => void;

interface Timer {
  dueAt: number;
  task: Task;
  canceled: boolean;
}

export class VirtualEventLoop {
  private readonly ready: Task[] = [];
  private readonly timers: Timer[] = []; // kept sorted; fine for tests, use a heap in production
  private clock = 0;

  now(): number {
    return this.clock;
  }

  post(task: Task): void {
    this.ready.push(task);
  }

  setTimeout(task: Task, delayMs: number): () => void {
    const timer: Timer = { dueAt: this.clock + Math.max(0, delayMs), task, canceled: false };
    // Insert after timers with the same due time, so equal timers fire in FIFO order.
    const index = this.timers.findIndex((t) => t.dueAt > timer.dueAt);
    this.timers.splice(index === -1 ? this.timers.length : index, 0, timer);
    return () => { timer.canceled = true; };
  }

  run(): void {
    for (;;) {
      while (this.ready.length > 0) {
        const task = this.ready.shift()!;
        try {
          task(); // run to completion; nothing else interleaves
        } catch (error) {
          console.error("unhandled error in task", error);
        }
      }
      const next = this.timers.shift();
      if (!next) return; // nothing can produce more work
      if (next.canceled) continue;
      this.clock = next.dueAt; // "sleep" until the earliest timer
      this.ready.push(next.task);
    }
  }
}

// Usage: a reservation hold that expires unless payment arrives first.
const loop = new VirtualEventLoop();
const holds = new Map<string, () => void>();

function holdSeat(seatId: string): void {
  const cancel = loop.setTimeout(() => {
    holds.delete(seatId);
    console.log(`${loop.now()} ms: hold on ${seatId} expired`);
  }, 15 * 60_000);
  holds.set(seatId, cancel);
}

function paymentReceived(seatId: string): void {
  holds.get(seatId)?.();
  holds.delete(seatId);
  console.log(`${loop.now()} ms: ${seatId} paid`);
}

loop.post(() => holdSeat("12A"));
loop.post(() => holdSeat("12B"));
loop.setTimeout(() => paymentReceived("12A"), 4 * 60_000);
loop.run();
// 240000 ms: 12A paid
// 900000 ms: hold on 12B expired
```

Notice that `holds` is a plain `Map` with no locks. Every task runs alone, so the read-then-delete in `paymentReceived` cannot be interrupted.

The second example is everyday Node.js code that respects the loop. Pricing a large catalog is CPU work, so the function yields back to the loop between chunks, letting health checks and other requests through. A delay histogram reports how long tasks waited for the loop, the best single metric of whether the rule is being broken.

```typescript
import { setImmediate as yieldToLoop } from "node:timers/promises";
import { monitorEventLoopDelay } from "node:perf_hooks";

interface Product { sku: string; baseCents: number; category: string }
interface PriceRule { category: string; multiplier: number }

export async function repriceCatalog(
  products: readonly Product[],
  rules: readonly PriceRule[],
  signal?: AbortSignal,
): Promise<Map<string, number>> {
  const bySku = new Map<string, number>();
  const multiplier = new Map(rules.map((r) => [r.category, r.multiplier]));
  const chunkSize = 5_000;

  for (let start = 0; start < products.length; start += chunkSize) {
    signal?.throwIfAborted();
    for (const p of products.slice(start, start + chunkSize)) {
      bySku.set(p.sku, Math.round(p.baseCents * (multiplier.get(p.category) ?? 1)));
    }
    await yieldToLoop(); // let queued I/O callbacks run before the next chunk
  }
  return bySku;
}

const lag = monitorEventLoopDelay({ resolution: 20 });
lag.enable();
setInterval(() => {
  const p99Ms = lag.percentile(99) / 1e6;
  if (p99Ms > 100) console.warn(`event loop p99 delay ${p99Ms.toFixed(1)} ms`);
  lag.reset();
}, 10_000).unref();
```

## When to use

- Servers whose requests mostly wait on the network, databases, or other services: API gateways, proxies, chat and notification servers.
- User interfaces, where one thread must own the widgets and react to input, timers, and repaint requests.
- Programs that need many concurrent timers, connections, or subscriptions but little parallel computation.
- Code that benefits from simple shared state: caches, in-memory session tables, and counters without locks.
- Embedded and resource-constrained systems where threads are scarce or unavailable.

## When to not use

- CPU-heavy work such as image processing, compression, or large report generation. Move it to a [Thread Pool](../thread-pool/) or worker processes, and let the loop only coordinate.
- Codebases that depend on blocking libraries, such as a synchronous database driver. One blocking call freezes the whole loop. The [Half-Sync/Half-Async](../half-sync-half-async/) pattern bridges the two worlds.
- Workloads that need several cores in one process and share a lot of state. A single loop uses one core; scaling out means multiple processes or loops, each with its own state.
- Hard latency guarantees per task. A run-to-completion scheduler cannot preempt a long handler.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Handles tens of thousands of concurrent waits with little memory | One blocking or slow handler stalls everything |
| No data races between handlers on the same loop | Uses one core per loop; parallelism needs more processes or workers |
| Predictable ordering within a loop makes reasoning and testing easier | Logic is split at every wait point, even with `async`/`await` |
| No locks, so no lock-induced deadlocks | Invariants can still break across `await` points |
| Very cheap to create a new concurrent activity | Unbounded queues hide overload until memory runs out |

The central tension is between simplicity and isolation. An event loop gives you concurrency without threads, which removes a whole class of bugs, but every activity shares one fate: the slowest handler sets the latency for everyone. You keep the benefit only through discipline: short handlers, non-blocking APIs everywhere, CPU work offloaded, and loop delay measured in production. Also remember that "single-threaded" does not mean "atomic across awaits". A balance check, an `await`, and then a debit can still interleave with another request's debit.

## Implementation notes

- **Measure loop delay.** Node's `monitorEventLoopDelay` and browser long-task observers tell you when handlers run too long. Alert on high percentiles, not averages.
- **Know your microtasks.** In JavaScript, promise callbacks run before the next timer or I/O callback. A recursive chain of resolved promises can starve I/O just as a busy loop can.
- **Bound the queues.** An event loop accepts work faster than it can finish it if nothing pushes back. Apply [Backpressure](../backpressure/), for example by pausing reads from a socket until the writable side drains.
- **Offload, then rejoin.** Send CPU work to worker threads and post the result back as an event. That is the [Active Object](../active-object/) idea at the boundary of the loop.
- **One loop per core.** Run one process per core behind a load balancer, or use a runtime that runs several loops, each owning its own state.
- **Test with virtual time.** A deterministic loop like the first example, or fake timers in your test runner, makes timeout logic testable without sleeping.

## Known uses

- Node.js runs JavaScript on an event loop provided by libuv, which wraps `epoll`, `kqueue`, and I/O completion ports.
- Web browsers run each page's JavaScript on an event loop defined by the HTML Living Standard, with task and microtask queues.
- Python's `asyncio`, Rust's Tokio runtime, and Netty in Java build their asynchronous I/O on event loops.
- nginx and Redis serve many clients from single-threaded event loops per worker.
- Desktop toolkits use run loops: the Win32 message loop, Cocoa's `NSRunLoop`, and the GLib main loop used by GTK.

## Related patterns

- [Reactor](../reactor/): the specific design for demultiplexing readiness events and dispatching them to handlers; the usual engine inside an event loop.
- [Proactor](../proactor/): dispatches completion events for operations the operating system performed asynchronously.
- [Half-Sync/Half-Async](../half-sync-half-async/): pairs an event loop with a pool of blocking workers.
- [Thread Pool](../thread-pool/): where CPU-heavy or blocking work goes so the loop stays responsive.
- [Future and Promise](../future-and-promise/): the abstraction that makes loop-driven code readable.
- [Actor Model](../actor-model/): each actor processes its mailbox one message at a time, which is a tiny event loop per actor.
- [Backpressure](../backpressure/): keeps the loop's queues bounded under load.

## References and further reading

- Wikipedia, "Event loop". <https://en.wikipedia.org/wiki/Event_loop>
- Node.js documentation, "The Node.js Event Loop". <https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick>
- libuv documentation, "Design overview". <https://docs.libuv.org/en/v1.x/design.html>
- WHATWG, HTML Living Standard, "Event loops" in "Web application APIs". <https://html.spec.whatwg.org/multipage/webappapis.html>
- MDN Web Docs, "JavaScript execution model". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model>
- Dan Kegel, "The C10K problem". <http://www.kegel.com/c10k.html>
- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. Covers Reactor, Proactor, and Half-Sync/Half-Async.
- John Ousterhout, "Why Threads Are A Bad Idea (for most purposes)", invited talk, USENIX Annual Technical Conference, 1996.
