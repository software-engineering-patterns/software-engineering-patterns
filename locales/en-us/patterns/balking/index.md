---
title: Balking
slug: balking
category: concurrency
kind: pattern
summary: When an object is asked to do something it cannot or need not do in its current state, it returns immediately instead of waiting or failing loudly.
aliases:
  - Balking Pattern
tags:
  - concurrency
  - state-dependence
  - idempotence
  - scheduling
related:
  - guarded-suspension
  - state
  - fail-fast
  - request-coalescing
  - load-shedding
  - throttling
  - monitor-object
  - idempotent-receiver
---

# Balking

## Summary

Balking is the simplest answer to "what should an object do when asked to act in the wrong state?": nothing. The object checks its state, and if the request does not make sense right now (the job is already running, the document is already saved, the service is shutting down), it returns at once, usually with a result that says so. No waiting, no queueing, no exception for a situation that is perfectly normal.

## Also known as

The Balking pattern. The name comes from baseball, where a pitcher who starts a motion and then stops is said to balk.

## Intent

Let an object refuse a request cheaply and immediately when its current state makes the request unnecessary or impossible, so that callers never block on, duplicate, or corrupt work that is already in hand.

## Problem

An online store keeps its stock levels in sync with a warehouse management system. A sync reads the warehouse's change feed from a cursor and writes new stock counts into the catalog. Three things trigger a sync: a timer every five minutes, a webhook the warehouse sends when stock changes, and a "Sync now" button in the admin screen.

On a busy afternoon the warehouse sends forty webhooks in a minute, while the timer fires and an operator presses the button twice. Each trigger calls `sync()`. Because each sync spans many `await` points (fetch the cursor, fetch the changes, write to the database), they interleave. Two syncs read the same cursor, both apply the same batch, and the one that finishes second writes an older cursor over a newer one. The next run replays changes that were already applied. Meanwhile the warehouse API starts returning `429 Too Many Requests`.

Waiting would not help: a caller that queues behind a running sync only to run the same sync again achieves nothing, because the running sync will pick up everything the caller cared about anyway. What the extra callers need is a fast, honest "already on it".

## Context and forces

- **Some requests only make sense in certain states.** Saving a clean document, starting a running job, or closing a closed connection has nothing to do.
- **Duplicate work is harmful.** It costs money, hits rate limits, or races with itself.
- **Waiting is pointless** when the work in progress will satisfy the caller's need, or when the state may never change (a stopped service).
- **Callers should not have to know the state in advance.** A timer or webhook should be able to fire blindly.
- **Silent refusal can hide bugs.** If a request that *should* run keeps balking, you need to notice.
- **The check and the state change must be atomic.** Two callers that both see "idle" and both start defeat the pattern.

## Solution

Give the object an explicit state and a guard at the top of each state-dependent method:

1. Check the state.
2. If the request is inappropriate in that state, return immediately, ideally with a result that tells the caller it balked and why.
3. Otherwise, move to the new state (for example, from idle to running) **in the same atomic step** as the check, then do the work.
4. On completion, success or failure, move back to a state that accepts requests.

In a multithreaded language, steps 1 and 3 happen inside one synchronized block or as one compare-and-set. In JavaScript, they must happen synchronously, before the first `await`, so that no other caller can run in between.

The participants are:

- **Balking object**: owns the state and the guarded methods.
- **State**: often a small [finite-state machine](https://en.wikipedia.org/wiki/Finite-state_machine) such as idle, running, paused, stopped.
- **Guard**: the condition that decides whether a request proceeds or balks.
- **Clients**: callers that may invoke the method at any time and must handle a balk result.

Balking is the sibling of [Guarded Suspension](../guarded-suspension/). Both test a precondition. Guarded Suspension waits until the condition becomes true; Balking gives up at once. Choose Balking when waiting would be useless or the caller has better things to do.

## Structure

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Running: sync requested (claimed atomically)
    Running --> Running: sync requested, balks with already-running
    Running --> Idle: sync finished or failed
    Idle --> Paused: pause
    Paused --> Paused: sync requested, balks with paused
    Paused --> Idle: resume
```

Only one transition does real work: Idle to Running. Every other request that arrives while the object is running or paused takes a self-loop and returns immediately. Whatever happens inside the work, a `finally` block guarantees the transition back to Idle, so a failed sync never leaves the object stuck in Running.

## Example

The synchronizer returns a discriminated union, so callers can tell a completed sync from a balk and log or display the reason.

```typescript
export interface StockChange { sku: string; onHand: number }
export interface WarehouseApi {
  latestCursor(): Promise<string>;
  changesSince(cursor: string | undefined): Promise<{ items: StockChange[]; cursor: string }>;
}
export interface CatalogRepository {
  applyStockLevels(changes: StockChange[]): Promise<void>;
}

export type SyncOutcome =
  | { status: "completed"; updatedSkus: number; cursor: string }
  | { status: "balked"; reason: "already-running" | "paused" | "up-to-date" };

export class InventorySynchronizer {
  private state: "idle" | "running" | "paused" = "idle";
  private cursor: string | undefined;
  balkCount = 0;

  constructor(
    private readonly warehouse: WarehouseApi,
    private readonly catalog: CatalogRepository,
  ) {}

  async syncNow(): Promise<SyncOutcome> {
    // Check and claim synchronously, before any await, so no other caller can interleave.
    if (this.state === "paused") return this.balk("paused");
    if (this.state === "running") return this.balk("already-running");
    this.state = "running";

    try {
      const head = await this.warehouse.latestCursor();
      if (head === this.cursor) return this.balk("up-to-date");

      const { items, cursor } = await this.warehouse.changesSince(this.cursor);
      await this.catalog.applyStockLevels(items);
      this.cursor = cursor;
      return { status: "completed", updatedSkus: items.length, cursor };
    } finally {
      // Back to idle on success, balk, or error; never overwrite a pause requested meanwhile.
      if (this.state === "running") this.state = "idle";
    }
  }

  pause(): void {
    this.state = "paused"; // a sync in flight finishes; new requests balk
  }

  resume(): void {
    if (this.state === "paused") this.state = "idle";
  }

  private balk(reason: "already-running" | "paused" | "up-to-date"): SyncOutcome {
    this.balkCount++;
    return { status: "balked", reason };
  }
}
```

Three very different callers use the same method, and each handles a balk in its own way.

```typescript
const sync = new InventorySynchronizer(warehouseClient, catalogRepository);

// 1. Timer: fire blindly; a balk is routine.
setInterval(() => {
  sync.syncNow().catch((error) => logger.error("scheduled stock sync failed", { error }));
}, 5 * 60 * 1_000);

// 2. Webhook: acknowledge fast whatever happens; the warehouse only needs a 2xx.
export async function handleStockChangedWebhook(): Promise<{ status: number }> {
  void sync.syncNow().catch((error) => logger.error("webhook stock sync failed", { error }));
  return { status: 202 };
}

// 3. Admin button: tell the operator what happened.
export async function handleSyncButton(): Promise<{ status: number; message: string }> {
  const outcome = await sync.syncNow();
  if (outcome.status === "completed") {
    return { status: 200, message: `Updated ${outcome.updatedSkus} SKUs` };
  }
  const messages = {
    "already-running": "A sync is already running. Refresh in a minute.",
    paused: "Stock sync is paused for maintenance.",
    "up-to-date": "Stock is already up to date.",
  } as const;
  return { status: 409, message: messages[outcome.reason] };
}

declare const warehouseClient: WarehouseApi;
declare const catalogRepository: CatalogRepository;
declare const logger: { error(message: string, fields: object): void };
```

Forty webhooks in a minute now produce a handful of syncs, never two at once, and the cursor only moves forward.

## When to use

- A method may be invoked repeatedly by triggers you do not control (timers, webhooks, user clicks), and running it concurrently or redundantly is wasteful or unsafe.
- The work in progress will satisfy whoever asked again, so there is nothing to wait for.
- An operation has nothing to do in the current state: saving an unchanged document, flushing an empty buffer, starting a started component.
- A component is shutting down or paused and should refuse new work without blocking callers.
- Callers can sensibly ignore or report a "not now" answer.

## When to not use

- The caller needs the result of the work. Use [Guarded Suspension](../guarded-suspension/) to wait for the state, or share the in-flight result with [Request Coalescing](../request-coalescing/).
- Every request carries distinct data that must be processed. Balking would drop it; queue it instead (see [Producer-Consumer](../producer-consumer/)).
- The real problem is request rate, not state. Limiting calls per time window is [Rate Limiting](../rate-limiting/) or [Throttling](../throttling/); Balking is about the object's state, not the clock.
- The refusal indicates a programming error, such as calling `write` on a closed stream. That deserves an exception, per [Fail Fast](../fail-fast/).
- A request that arrives during a run carries news the run might miss. Plain balking loses it; use the "rerun once" variant described below.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Callers never block on an operation already in progress | Requests are dropped, which is wrong if they carry unique data |
| Prevents duplicate and overlapping work without a queue | Silent balks can hide a stuck state; needs metrics |
| Very cheap: one state check | A trigger that arrives mid-run may be missed unless you add a rerun flag |
| Makes state-dependent behavior explicit and testable | Callers must handle a third outcome besides success and failure |
| Gives triggers [idempotent](https://en.wikipedia.org/wiki/Idempotence) behavior at the method level | Check-and-claim must be atomic, a subtle requirement in threaded code |

The central tension is between responsiveness and completeness. Balking keeps every caller fast and the system calm, at the price of ignoring requests. That is exactly right when the ignored request is redundant, and exactly wrong when it is not. The test is simple: if the work already in progress fully covers what the late caller wanted, balk. If the late caller knows something the running work does not, either wait, queue, or remember to run again.

## Implementation notes

- **Atomic check and claim.** In Java or C#, use a `synchronized` block or an `AtomicBoolean.compareAndSet(false, true)`. In JavaScript, make sure no `await` sits between the check and the state change.
- **Always release.** Reset the state in `finally`, or a single exception leaves the object balking forever.
- **Rerun-once variant.** If a trigger can arrive with news the running sync may miss (a change committed just after the cursor was read), set a `pendingRerun` flag when balking with "already-running", and have the running sync loop once more if the flag is set. This collapses any number of triggers during a run into exactly one follow-up run.
- **Return a reason.** A boolean "did it run" is better than nothing; a reason code is better still for logs and user interfaces.
- **Count balks.** Export balk counts by reason. A steadily rising "already-running" count with no completions means a sync is hung.
- **Across processes, balk on a shared flag.** With several instances, an in-memory flag only prevents overlap within one process. Use a lease or [Distributed Lock](../distributed-lock/) and balk when you cannot acquire it.
- **Test the races.** Call the method twice without awaiting the first, and assert the second balks and the work ran once.

## Known uses

- Java's `Thread.start()` refuses to start a thread that has already been started; it throws rather than returning quietly, which shows the line between balking and failing fast.
- Text editors and IDEs skip an autosave when the buffer is not dirty.
- Cron-style job schedulers commonly offer a "skip if still running" overlap policy, for example Kubernetes CronJob's `concurrencyPolicy: Forbid`, which skips a new run while the previous one is still active.
- Background refresh loops in caching libraries skip a refresh when one is already in flight for the same key.

## Related patterns

- [Guarded Suspension](../guarded-suspension/): the waiting alternative; same guard, opposite reaction.
- [State](../state/): a clean way to organize the states that decide when to balk.
- [Request Coalescing](../request-coalescing/): instead of refusing duplicate callers, hand them the in-flight result.
- [Fail Fast](../fail-fast/): when the refusal signals a bug, throw instead of balking quietly.
- [Load Shedding](../load-shedding/): refuses work because of overall load rather than the object's state.
- [Throttling](../throttling/): limits how often work happens over time; Balking limits it by state.
- [Monitor Object](../monitor-object/): provides the synchronized methods in which threaded balking guards usually live.
- [Idempotent Receiver](../idempotent-receiver/): makes repeated messages harmless on the receiving side, a complementary defense against duplicate triggers.

## References and further reading

- Mark Grand, *Patterns in Java, Volume 1: A Catalog of Reusable Design Patterns Illustrated with UML*, Wiley, 1998. Catalogs Balking among its concurrency patterns.
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, 2nd edition, Addison-Wesley, 1999, chapter 3, "State Dependence". Discusses balking alongside guarded methods.
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, and Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, chapter 14, "Building Custom Synchronizers". <https://jcip.net/>
- Kubernetes documentation, "CronJob". <https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/>
- Wikipedia, "Balking pattern". <https://en.wikipedia.org/wiki/Balking_pattern>
- Wikipedia, "Guarded suspension". <https://en.wikipedia.org/wiki/Guarded_suspension>
