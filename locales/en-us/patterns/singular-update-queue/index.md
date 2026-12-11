---
title: Singular Update Queue
slug: singular-update-queue
category: distributed-systems
kind: pattern
summary: Funnel every change to a piece of state through one queue processed by a single worker, so updates happen one at a time, in order, without locks.
aliases:
  - Single-threaded update queue
  - Single writer
tags:
  - distributed-systems
  - concurrency
  - ordering
  - state-management
related:
  - actor-model
  - event-loop
  - active-object
  - producer-consumer
  - write-ahead-log
  - request-batch
  - request-waiting-list
  - backpressure
---

# Singular Update Queue

## Summary

A singular update queue serializes all changes to some state by putting them on a queue that exactly one worker consumes. Many clients can submit updates concurrently, but the worker applies them one after another, in submission order, and completes each client's future when its update is done. You get the safety of a lock and a predictable order, without blocking the callers and without lock contention.

## Also known as

Single-threaded update queue, single writer. Joshi's catalog calls it Singular Update Queue. The single writer principle, as described by Martin Thompson, is the same idea viewed from the performance side.

## Intent

Make updates to shared state safe and ordered by processing them sequentially on one execution path, while letting callers submit work asynchronously and keeping the calling threads (or the event loop) free.

## Problem

A wallet service keeps customer balances in memory and makes every change durable by appending it to a [Write-Ahead Log](../write-ahead-log/) before acknowledging it. The handler for a debit looks like this: read the balance, check that it covers the amount, append a "debited" record to the log, then update the balance.

The service runs on Node.js, which is single-threaded, so the team assumed there could be no race. There is one. The log append is asynchronous, and while one debit awaits its disk write, the event loop runs another debit for the same wallet. Both read a balance of 100, both decide that a debit of 80 is fine, both append, and the wallet ends at minus 60. In a multi-threaded server the same bug appears without any `await`, just from two threads interleaving.

The usual fix is a lock per wallet. Locks work, but they bring their own trouble: callers block or must queue themselves, holding a lock across disk I/O stretches contention, two locks taken in different orders deadlock, and the order in which waiting callers acquire the lock is often unspecified. The log, meanwhile, needs entries in one well-defined order so that replaying it after a crash rebuilds exactly the same balances.

## Context and forces

- **Concurrent producers.** Requests arrive on many connections, threads, or async tasks at once.
- **Invariants span reads and writes.** "Balance never goes negative" requires the check and the write to happen with nothing else in between.
- **Order must be deterministic.** A write-ahead log, a replicated state machine, or an audit trail needs a single total order of updates.
- **Callers should not block.** In an event loop, blocking stalls everything; in a thread pool, blocked threads are wasted capacity.
- **Locks are hard to get right.** Lock ordering, lock granularity, and lock scope across asynchronous boundaries are classic sources of bugs.
- **One worker is a throughput ceiling.** Sequential processing caps throughput at what one worker can do, so each update must be short, or the slow part must be batched.

## Solution

Give the state one owner: a worker that is the only code allowed to modify it. Every caller that wants to change the state wraps the change as a request, puts it on the owner's queue, and receives a future (in TypeScript, a `Promise`) for the result. The worker takes requests off the queue one at a time, applies each to the state, and completes its future.

The participants are:

- **Clients**: submit update requests and await their results. They never touch the state directly.
- **Queue**: a first-in, first-out buffer of requests, bounded so that a flood of requests becomes [Backpressure](../backpressure/) rather than unbounded memory growth.
- **Worker**: the single consumer. It runs the update handler for each request in order. Only the worker mutates the state.
- **State**: the data being protected, such as in-memory balances, a log, or cluster metadata.
- **Completion**: a future or callback per request, resolved by the worker with the outcome.

Because only one worker touches the state, no update can observe a half-finished other update, and the queue order is the update order. This is the [producer-consumer](https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem) arrangement with exactly one consumer, and the same idea underlies an [Actor Model](../actor-model/) mailbox and an [Event Loop](../event-loop/).

A useful refinement is to let the worker drain everything currently queued, apply it, and then do one expensive step (one log flush) for the whole group before completing all of their futures. That is server-side [Request Batch](../request-batch/), also known as group commit.

## Structure

```mermaid
flowchart LR
    C1[Client 1] -->|submit| Q[(Bounded FIFO queue)]
    C2[Client 2] -->|submit| Q
    C3[Client 3] -->|submit| Q
    Q -->|take one at a time| W[Single worker]
    W -->|apply| S[(State and write-ahead log)]
    W -.->|resolve future| C1
    W -.->|resolve future| C2
    W -.->|resolve future| C3
```

Clients submit concurrently and immediately get a future back. The queue fixes an order. The single worker applies each request to the state, including any durable write, and then resolves the matching future. Clients never contend with each other, because none of them touches the state.

## Example

The queue below serializes asynchronous handlers. It is generic, bounded, and drains requests in groups so that the handler can flush the log once per group.

```typescript
export class QueueFullError extends Error {
  constructor() {
    super("update queue is full");
    this.name = "QueueFullError";
  }
}

interface Item<Req, Res> {
  request: Req;
  resolve: (result: Res) => void;
  reject: (error: Error) => void;
}

export class SingularUpdateQueue<Req, Res> {
  private readonly items: Item<Req, Res>[] = [];
  private running = false;

  constructor(
    // Applies a group of requests in order and returns one outcome per request.
    private readonly handleGroup: (requests: Req[]) => Promise<(Res | Error)[]>,
    private readonly capacity = 10_000,
    private readonly maxGroupSize = 256,
  ) {}

  submit(request: Req): Promise<Res> {
    if (this.items.length >= this.capacity) return Promise.reject(new QueueFullError());
    return new Promise<Res>((resolve, reject) => {
      this.items.push({ request, resolve, reject });
      if (!this.running) void this.run();
    });
  }

  private async run(): Promise<void> {
    this.running = true;
    try {
      while (this.items.length > 0) {
        const group = this.items.splice(0, this.maxGroupSize);
        try {
          const outcomes = await this.handleGroup(group.map((i) => i.request));
          group.forEach((item, n) => {
            const outcome = outcomes[n];
            if (outcome instanceof Error) item.reject(outcome);
            else item.resolve(outcome as Res);
          });
        } catch (error) {
          const reason = error instanceof Error ? error : new Error(String(error));
          for (const item of group) item.reject(reason);
        }
      }
    } finally {
      this.running = false;
    }
  }
}
```

The wallet service owns its balances through the queue. The handler checks each debit against the balance as already changed by earlier requests in the same group, appends all accepted records, flushes once, and only then publishes the new balances.

```typescript
type WalletCommand =
  | { type: "credit"; walletId: string; amountCents: number }
  | { type: "debit"; walletId: string; amountCents: number };

interface LedgerRecord { walletId: string; deltaCents: number; at: string }

interface DurableLog {
  append(records: LedgerRecord[]): Promise<void>; // writes and fsyncs
}

class InsufficientFundsError extends Error {}

export class WalletService {
  private readonly balances = new Map<string, number>();
  private readonly updates: SingularUpdateQueue<WalletCommand, number>;

  constructor(private readonly log: DurableLog) {
    this.updates = new SingularUpdateQueue((commands) => this.apply(commands));
  }

  credit(walletId: string, amountCents: number): Promise<number> {
    return this.updates.submit({ type: "credit", walletId, amountCents });
  }

  debit(walletId: string, amountCents: number): Promise<number> {
    return this.updates.submit({ type: "debit", walletId, amountCents });
  }

  balanceOf(walletId: string): number {
    return this.balances.get(walletId) ?? 0;
  }

  private async apply(commands: WalletCommand[]): Promise<(number | Error)[]> {
    const working = new Map<string, number>();
    const records: LedgerRecord[] = [];
    const outcomes: (number | Error)[] = [];
    const at = new Date().toISOString();

    for (const command of commands) {
      const current = working.get(command.walletId) ?? this.balanceOf(command.walletId);
      const delta = command.type === "credit" ? command.amountCents : -command.amountCents;
      if (current + delta < 0) {
        outcomes.push(new InsufficientFundsError(`wallet ${command.walletId} has ${current}`));
        continue;
      }
      working.set(command.walletId, current + delta);
      records.push({ walletId: command.walletId, deltaCents: delta, at });
      outcomes.push(current + delta);
    }

    await this.log.append(records); // one flush for the whole group
    for (const [walletId, balance] of working) this.balances.set(walletId, balance);
    return outcomes;
  }
}

declare const ledgerLog: DurableLog;
const wallets = new WalletService(ledgerLog);
await wallets.credit("w-17", 100_00);

const results = await Promise.allSettled([
  wallets.debit("w-17", 80_00),
  wallets.debit("w-17", 80_00), // rejected: the first debit already took the funds
]);
console.log(results.map((r) => r.status)); // [ "fulfilled", "rejected" ]
```

The two debits race exactly as in the problem, but now they cannot interleave. The second sees the balance left by the first, and the log holds the records in the order they were applied. If the log append throws, no balance changes and every request in the group is rejected, so memory and disk never disagree.

## When to use

- Many concurrent requests modify the same state, and the invariants involve reading and then writing it.
- Updates must be applied and logged in one deterministic order, as in a write-ahead log or a replicated state machine.
- You want to avoid fine-grained locking, especially across asynchronous I/O where holding a lock is awkward.
- Each update is short, or the slow part (a disk flush, a network send) can be shared by a group of updates.
- You are building cluster metadata management, a log appender, a consensus state machine, or a per-entity actor.

## When to not use

- Updates are independent and touch disjoint data, so parallel processing would be safe and faster. Partition the state and give each partition its own queue instead of one queue for everything.
- Individual updates are slow and cannot be batched, so one worker becomes a bottleneck and queue latency explodes.
- The work is read-mostly. Funneling reads through the writer adds latency for no safety gain; let readers see an immutable snapshot published by the worker.
- A database transaction already provides the isolation you need, and the state lives in that database, not in your process.
- You need priority or fairness between callers. A plain first-in, first-out queue offers neither.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No locks, no deadlocks, no lost updates on the protected state | Throughput capped by one worker |
| A single, deterministic order of updates | One slow update delays every update behind it |
| Callers stay non-blocking and get a future | Queue depth adds latency under load; needs bounds and monitoring |
| Natural point for group commit and batching | Error in the worker affects everything queued behind it if not handled per item |
| Easy to reason about and to test deterministically | Reads that need the latest state must either queue or accept a slightly stale snapshot |

The central tension is simplicity and order against parallelism. One worker makes correctness easy to see and gives you the order that logs and replicas need, but it puts a ceiling on throughput. The usual escape is to shard: one queue per partition, per account, or per key range, so each queue stays simple and the system as a whole runs in parallel. Within a queue, keep each step short and move slow work (I/O) into a grouped step that runs once per batch.

## Implementation notes

- **Singular Update Queue versus locks.** A [Monitor Object](../monitor-object/) protects state by making callers wait for a lock. The queue protects state by making callers hand over work. The second avoids lock ordering bugs and suits asynchronous code.
- **Singular Update Queue versus Actor Model and Active Object.** An [Actor Model](../actor-model/) actor is a singular update queue with an identity and a mailbox, scaled to millions of instances. An [Active Object](../active-object/) puts the same queue behind a method-call interface. This pattern is the minimal mechanism both rely on.
- **Bound the queue.** An unbounded queue hides overload until memory runs out. Reject with a clear error, or block the producer, when the queue is full.
- **Do not await other nodes inside the worker.** If an update needs replies from followers, record it, return the worker to the queue, and park the client's future in a [Request Waiting List](../request-waiting-list/). Otherwise one slow follower stalls every update.
- **Publish immutable snapshots for readers.** After each group, the worker can publish a frozen copy (or a persistent data structure) that readers use without queuing.
- **Pipelines of queues.** Larger systems chain several single-worker stages, each with its own queue: parse, apply, persist, respond. ZooKeeper's request processor chain follows this shape.
- **Testing.** Because the worker is the only mutator, you can test it by feeding a sequence of requests and asserting on the outcomes and the resulting state, without races or sleeps.

## Known uses

- The LMAX architecture runs its business logic on a single thread fed by the Disruptor ring buffer, as described by Martin Fowler.
- Redis executes commands on a single main thread, which is why each command is atomic.
- Apache ZooKeeper processes requests through a chain of request processors, each with its own queue and thread.
- Apache Kafka's controller, since the redesign in Kafka 1.1, processes controller events from a single-threaded event queue.
- etcd's Raft implementation drives the Raft state machine from one goroutine that receives proposals and messages over channels.
- The Node.js event loop is itself a singular update queue for JavaScript code; the bug in the problem shows why it is not enough once handlers await I/O.

## Related patterns

- [Actor Model](../actor-model/): generalizes the idea to many independent single-threaded actors with mailboxes.
- [Active Object](../active-object/): hides a singular update queue behind an ordinary object interface.
- [Event Loop](../event-loop/): a single-threaded dispatcher; a singular update queue is often built on one.
- [Producer-Consumer](../producer-consumer/): the general queueing arrangement; here with exactly one consumer.
- [Write-Ahead Log](../write-ahead-log/): needs a single order of entries, which the queue provides.
- [Request Batch](../request-batch/): the worker draining a group and flushing once is server-side batching.
- [Request Waiting List](../request-waiting-list/): parks responses that depend on other nodes so the worker never waits.
- [Backpressure](../backpressure/): a bounded queue is how the worker pushes back on producers.

## References and further reading

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, "Singular Update Queue", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/singular-update-queue.html>
- Martin Fowler, "The LMAX Architecture", martinfowler.com, 2011. <https://martinfowler.com/articles/lmax.html>
- LMAX, Disruptor documentation. <https://lmax-exchange.github.io/disruptor/>
- Martin Thompson, "Single Writer Principle", Mechanical Sympathy blog, 2011.
- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. <https://dataintensive.net/>
- Wikipedia, "Producer-consumer problem". <https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem>
