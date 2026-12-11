---
title: Busy Waiting
slug: busy-waiting
category: anti-patterns
kind: anti-pattern
summary: Code waits for a condition by checking it over and over in a tight loop, burning processor time and starving the work it is waiting for.
aliases:
  - Busy-looping
  - Spinning
  - Tight polling
tags:
  - concurrency
  - performance
  - asynchronous-programming
  - resource-usage
related:
  - guarded-suspension
  - polling-consumer
  - event-driven-consumer
  - observer
  - exponential-backoff-with-jitter
  - monitor-object
  - event-loop
  - retry-storm
---

# Busy Waiting

## Summary

Busy waiting is checking a condition repeatedly in a loop, without yielding, until it becomes true: "is the file there yet? is the lock free? has the job finished?" The waiting code does nothing useful, yet it consumes a processor core, a database connection, or an API quota the whole time. In a single-threaded runtime such as JavaScript it can do worse, blocking the very [event loop](https://en.wikipedia.org/wiki/Event_loop) that would have made the condition true, so the wait never ends.

## Also known as

Busy-looping, spinning, or spin-waiting. Wikipedia's article on [busy waiting](https://en.wikipedia.org/wiki/Busy_waiting) covers the operating-systems view. When the check goes over a network ("poll the status endpoint as fast as possible") people often call it tight polling. A [spinlock](https://en.wikipedia.org/wiki/Spinlock) is a deliberate, bounded form of busy waiting, discussed under "When to use".

## Symptoms

- **A loop whose body only checks and repeats.** `while (!ready) {}`, `while (Date.now() < until) {}`, or `for (;;) { if (await isDone()) break; }` with nothing in between.
- **A core pinned at 100% while "idle".** The process shows full CPU (central processing unit) usage during periods when it should be waiting.
- **A frozen user interface or unresponsive server.** In a browser or Node.js process, a synchronous spin blocks rendering, timers, and incoming requests.
- **Request floods against your own dependencies.** Status endpoints, queue tables, or object stores receive thousands of identical requests per minute from a handful of waiting clients.
- **Waits that take longer under load.** The waiting threads compete for the same cores as the worker threads they wait on, so the more waiters, the slower the work.
- **Hand-rolled sleep.** A "pause" implemented as a loop that reads the clock until enough time has passed.
- **Throttled or rate-limited responses.** HTTP 429 (Too Many Requests) errors from a provider whose API you only use to check job status.

## Causes

- **No notification mechanism, or not knowing one exists.** If the producer has no way to signal "done", polling is the only option, and the simplest poll has no delay.
- **Translating "wait until X" literally.** A loop that checks X is the most direct transcription of the requirement.
- **Misunderstanding the runtime.** Developers used to preemptive threads write a spin in JavaScript and expect another thread to change the flag; there is no other thread.
- **Fear of latency.** Adding a delay feels like it makes the system slower, so the delay is left at zero.
- **Tests that pass on a developer machine.** With one user and an idle laptop, the wasted CPU is invisible.
- **Copying low-level code into high-level contexts.** A spin that makes sense in a kernel for a few hundred nanoseconds is copied into application code that waits for seconds.

## Consequences

- **Wasted capacity and cost.** Every spinning core is a core not doing real work. On cloud infrastructure you pay for it directly; on laptops and phones you pay in battery life and heat.
- **Starvation and priority inversion.** A high-priority thread spinning on a lock held by a low-priority thread can prevent the holder from running, so the lock is never released. This is the classic [priority inversion](https://en.wikipedia.org/wiki/Priority_inversion) hazard.
- **Deadlock in single-threaded runtimes.** In JavaScript a synchronous spin can never observe a change made by a callback, because callbacks only run after the spin returns.
- **Self-inflicted load on shared services.** Tight polling turns a few waiting clients into a denial of service against the database or API they poll, and when that service slows down, the polling turns into a [Retry Storm](../retry-storm/).
- **Poor scalability.** Waiters scale linearly with load and consume resources whether or not anything changes.
- **Hidden coupling to timing.** Code that "works" because a spin happens to last long enough breaks on faster or slower hardware.

## Example

A reporting service asks a data warehouse to export a large report, then waits for the export file to appear in object storage before emailing a download link.

```typescript
interface ObjectStore {
  exists(key: string): Promise<boolean>;
  signedUrl(key: string, ttlSeconds: number): Promise<string>;
}
interface Warehouse { startExport(reportId: string, targetKey: string): Promise<void> }
interface Mailer { send(to: string, subject: string, body: string): Promise<void> }

export class ReportExporter {
  constructor(
    private readonly warehouse: Warehouse,
    private readonly store: ObjectStore,
    private readonly mailer: Mailer,
  ) {}

  async exportAndNotify(reportId: string, recipient: string): Promise<void> {
    const key = `exports/${reportId}.csv.gz`;
    await this.warehouse.startExport(reportId, key);

    // Busy wait: thousands of storage requests per minute until the file lands.
    const deadline = Date.now() + 15 * 60_000;
    while (!(await this.store.exists(key))) {
      if (Date.now() > deadline) throw new Error(`export ${reportId} timed out`);
    }

    const url = await this.store.signedUrl(key, 24 * 3600);
    await this.mailer.send(recipient, "Your report is ready", url);
  }
}

// A "sleep" elsewhere in the same codebase, used between batch retries.
export function pause(ms: number): void {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    // Blocks the event loop: no requests, timers, or I/O run meanwhile.
  }
}
```

The `await` inside the loop means the event loop is not completely blocked, so the bug is easy to miss in review. But each iteration fires a new storage request the moment the previous one returns. An export that takes five minutes generates tens of thousands of `exists` calls, each one billable and each one counted against the storage provider's request limits. Run fifty exports at the month-end peak and the storage client starts receiving throttling errors, which slow down every other part of the system that uses the same bucket.

The `pause` function is worse: it is a pure CPU spin. While it runs, the Node.js process cannot serve a health check, so the orchestrator may decide the process is dead and restart it in the middle of a batch.

## Refactored solution

The best fix is to stop asking and start being told. When that is impossible, ask politely: with a delay, a growing interval, a deadline, and a way to cancel.

**Prefer a notification.** Many object stores can publish an event when an object is created, and many job systems call a [Webhook](../webhook/) or publish a message when a job completes. The waiting code then subscribes instead of polling, which is the [Event-Driven Consumer](../event-driven-consumer/) shape. Inside a process, an `EventEmitter` and `events.once` give you the same thing.

```typescript
import { EventEmitter, once } from "node:events";

// Fed by an object-created notification from storage (queue consumer not shown).
export const storageEvents = new EventEmitter();

export async function waitForObject(key: string, signal: AbortSignal): Promise<void> {
  for (;;) {
    const [createdKey] = (await once(storageEvents, "object-created", { signal })) as [string];
    if (createdKey === key) return;
  }
}
```

**When you must poll, poll with backoff.** If the producer offers no notification, use a [Polling Consumer](../polling-consumer/) loop that sleeps between checks, grows the interval, adds jitter so many waiters do not synchronize, and respects a deadline through an `AbortSignal`.

```typescript
import { setTimeout as sleep } from "node:timers/promises";

interface PollOptions { initialDelayMs: number; maxDelayMs: number; signal: AbortSignal }

export async function pollUntil(check: () => Promise<boolean>, opts: PollOptions): Promise<void> {
  let delay = opts.initialDelayMs;
  while (!(await check())) {
    const jittered = delay / 2 + Math.random() * (delay / 2);
    await sleep(jittered, undefined, { signal: opts.signal }); // throws AbortError on timeout
    delay = Math.min(delay * 2, opts.maxDelayMs);
  }
}

export class ReportExporter {
  constructor(
    private readonly warehouse: Warehouse,
    private readonly store: ObjectStore,
    private readonly mailer: Mailer,
  ) {}

  async exportAndNotify(reportId: string, recipient: string): Promise<void> {
    const key = `exports/${reportId}.csv.gz`;
    await this.warehouse.startExport(reportId, key);

    await pollUntil(() => this.store.exists(key), {
      initialDelayMs: 2_000,
      maxDelayMs: 30_000,
      signal: AbortSignal.timeout(15 * 60_000),
    });

    const url = await this.store.signedUrl(key, 24 * 3600);
    await this.mailer.send(recipient, "Your report is ready", url);
  }
}

// Usage
// await new ReportExporter(warehouse, store, mailer).exportAndNotify("rpt-2026-11", "finance@example.com");
```

A five-minute export now costs roughly twenty storage requests instead of tens of thousands, and the event loop stays free the whole time. The growing interval follows the same reasoning as [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/) for retries.

**Replace spin sleeps with real timers.** `await sleep(ms)` from `node:timers/promises` yields to the event loop. In worker threads that share memory, `Atomics.wait` blocks a worker efficiently until another thread calls `Atomics.notify`, without burning CPU.

**Between threads, use a condition, not a flag.** In multithreaded languages the standard tool is a [condition variable](https://en.wikipedia.org/wiki/Condition_variable) inside a [monitor](https://en.wikipedia.org/wiki/Monitor_(synchronization)): the waiting thread sleeps until another thread signals that the state changed. That is the [Guarded Suspension](../guarded-suspension/) pattern, and [Monitor Object](../monitor-object/) packages it. Blocking queues, semaphores, latches, and futures are higher-level versions of the same idea.

## When to use

Spinning is a legitimate technique in a few narrow places, where the expected wait is shorter than the cost of going to sleep and waking up again:

- **Spinlocks in kernels and runtimes.** On a multiprocessor, a lock held for a few dozen instructions is cheaper to spin on than to block on, because a context switch costs more than the wait. Operating system kernels and lock-free libraries use this deliberately.
- **Adaptive locks that spin briefly, then block.** Many runtime mutex implementations spin for a short, bounded time before parking the thread, getting the best of both.
- **Hardware and embedded code.** Waiting a few microseconds for a device register when there is no interrupt, or on a microcontroller with nothing else to run, is a normal technique.
- **Ultra-low-latency systems with dedicated cores.** Some trading and packet-processing systems pin a thread to a core and poll a queue continuously, trading a whole core for the lowest possible reaction time. This is a deliberate capacity decision, not an accident.

In each case the spin is bounded, measured, and runs where nothing else needs the core.

## When to not use

- **In JavaScript and other single-threaded event-loop runtimes.** A synchronous spin blocks the only thread, and an asynchronous tight loop floods whatever it checks.
- **When the expected wait is milliseconds or longer.** Anything involving I/O (input/output), a network, or another process should block or subscribe, not spin.
- **When the check calls a shared or metered service.** Polling an API or database without delay costs money and capacity for everyone.
- **When the producer can notify you.** Use the notification. Polling is the fallback, and busy polling is never the right fallback.
- **On battery-powered or shared hardware.** Phones, laptops, and multi-tenant servers all pay for wasted cycles.
- **When there are more waiters than cores.** Spinning threads compete with the threads they are waiting on.

## Related patterns

- [Guarded Suspension](../guarded-suspension/): the correct in-process way to wait for a condition, by sleeping until notified.
- [Monitor Object](../monitor-object/): bundles a lock and condition variables so waiting is safe and efficient.
- [Polling Consumer](../polling-consumer/): polling done properly, with intervals and limits; busy waiting is polling with the interval removed.
- [Event-Driven Consumer](../event-driven-consumer/) and [Observer](../observer/): replace asking with being told.
- [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/): the same interval-growing technique applied to retries.
- [Event Loop](../event-loop/): the runtime model that a synchronous spin blocks completely.
- [Retry Storm](../retry-storm/): a close relative at the system level, where many clients retry too fast and amplify an outage.

## References and further reading

- Wikipedia, "Busy waiting". <https://en.wikipedia.org/wiki/Busy_waiting>
- Wikipedia, "Spinlock". <https://en.wikipedia.org/wiki/Spinlock>
- Maurice Herlihy and Nir Shavit, *The Art of Multiprocessor Programming*, Morgan Kaufmann, 2008. Chapters on spin locks and contention explain when spinning pays off and when it does not.
- Abraham Silberschatz, Peter Baer Galvin, and Greg Gagne, *Operating System Concepts*, Wiley. The process synchronization chapters discuss busy waiting in semaphores and spinlocks.
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, 2nd edition, Addison-Wesley, 1999. Covers guarded methods and wait/notify as the alternative to spinning.
- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. Describes Monitor Object and related synchronization patterns.
- Node.js documentation, "Events: events.once". <https://nodejs.org/api/events.html>
- MDN Web Docs, "Atomics.wait()". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics/wait>
