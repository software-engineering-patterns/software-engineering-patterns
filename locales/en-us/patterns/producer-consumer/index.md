---
title: Producer-Consumer
slug: producer-consumer
category: concurrency
kind: pattern
summary: Decouple the code that creates work from the code that processes it with a bounded buffer, so each side runs at its own pace and the fast side waits when the buffer is full or empty.
aliases:
  - Bounded Buffer
  - Producer-Consumer Queue
tags:
  - concurrency
  - queues
  - backpressure
  - throughput
related:
  - guarded-suspension
  - backpressure
  - competing-consumers
  - queue-based-load-leveling
  - thread-pool
  - pipes-and-filters
  - ring-buffer
  - communicating-sequential-processes
---

# Producer-Consumer

## Summary

Producer-Consumer puts a buffer between the activities that create work items and the activities that handle them. Producers add items to the buffer; consumers take them out. A *bounded* buffer makes producers wait when it is full and consumers wait when it is empty, so the two sides run concurrently, at different speeds, without either one overwhelming the other or spinning idle. It is one of the oldest patterns in concurrent programming and still the backbone of thread pools, logging pipelines, and data imports.

## Also known as

Bounded Buffer, Producer-Consumer Queue. Edsger Dijkstra used it in the 1960s to motivate [semaphores](https://en.wikipedia.org/wiki/Semaphore_(programming)), and the textbook version is the [producer-consumer problem](https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem).

## Intent

Separate the production of work from its consumption so that each can proceed concurrently and at its own rate, with a bounded buffer smoothing short bursts and applying backpressure when one side falls behind.

## Problem

Each night your order service imports the previous day's orders from a marketplace partner. The partner's API returns orders in pages of 200. Each order must be validated, mapped to your domain model, and written to your database, which takes about 15 milliseconds per order.

The first implementation is a simple loop: fetch a page, write its 200 orders one by one, fetch the next page. The network is idle while the database works, and the database is idle while the network works. An import of 400,000 orders takes almost two hours.

The second implementation fetches every page as fast as it can and fires a database write for each order without waiting. The import is fast for a minute, then memory climbs to several gigabytes of pending writes, the database connection pool is exhausted, and the process dies with an out-of-memory error partway through, leaving a half-imported day.

You need fetching and writing to overlap, several writes to run in parallel, and some upper limit on how far the fetcher can run ahead of the writers.

## Context and forces

- **Production and consumption run at different rates**, and the rates vary over time: a slow page, a database checkpoint, a burst of large orders.
- **Overlapping the two raises throughput**, because neither side has to idle while the other works.
- **Unbounded buffering is a memory leak waiting for a slow day.** If producers outrun consumers for long enough, an unbounded queue grows until the process dies.
- **Consumers may need to scale independently**: one producer, many consumers, or the reverse.
- **Shutdown must be orderly.** Consumers need to know when no more items will come, and an error on either side must stop the other.
- **Ordering may or may not matter.** Multiple consumers process items out of order relative to each other.

## Solution

Introduce a shared buffer with a fixed capacity and two blocking operations:

- **put(item)**: if the buffer has room, add the item; if it is full, suspend the producer until a consumer removes something.
- **take()**: if the buffer has items, remove one; if it is empty, suspend the consumer until a producer adds something, or until the buffer is closed and drained.

Both operations are [Guarded Suspensions](../guarded-suspension/): "not full" guards `put`, "not empty" guards `take`. Add a **close** operation so producers can signal the end of the stream; consumers finish what is buffered and then stop.

The participants are:

- **Producers**: create work items and `put` them. They know nothing about who consumes.
- **Bounded buffer**: the queue, its capacity, and the waiting logic. Often implemented as a [circular buffer](https://en.wikipedia.org/wiki/Circular_buffer).
- **Consumers**: `take` items and process them. They know nothing about who produced.
- **Coordinator**: starts both sides, closes the buffer when production ends, and propagates failures.

The capacity is the key tuning knob. It decides how much burstiness the buffer can absorb and how much memory it may hold, and it is the mechanism by which a slow consumer slows down a fast producer: [Backpressure](../backpressure/) in its simplest form.

## Structure

```mermaid
flowchart LR
    P[Producer: fetch partner pages] -->|put, waits when full| B[(Bounded buffer, capacity 500)]
    B -->|take, waits when empty| C1[Consumer 1: write order]
    B -->|take, waits when empty| C2[Consumer 2: write order]
    B -->|take, waits when empty| C3[Consumer 3: write order]
    B -->|take, waits when empty| C4[Consumer 4: write order]
    P -.->|close when done| B
```

The producer fetches pages and puts orders into the buffer until it holds 500; then `put` suspends the producer until consumers catch up. Four consumers take orders concurrently and write them to the database. When the producer finishes, it closes the buffer. Consumers drain what remains, then see the end of the stream and exit. At no point are more than 500 orders waiting in memory, however slow the database gets.

## Example

This bounded channel is the whole pattern in about 60 lines. It hands items directly to a waiting consumer when one exists, buffers up to its capacity, and suspends producers beyond that.

```typescript
export class ChannelClosedError extends Error {
  constructor(message = "channel is closed") {
    super(message);
    this.name = "ChannelClosedError";
  }
}

type PendingPut<T> = { item: T; resolve: () => void; reject: (error: Error) => void };

export class BoundedChannel<T> implements AsyncIterable<T> {
  private readonly buffer: T[] = [];
  private readonly takers: Array<(result: IteratorResult<T, undefined>) => void> = [];
  private readonly putters: PendingPut<T>[] = [];
  private closeReason: Error | undefined;
  private closed = false;

  constructor(private readonly capacity: number) {
    if (!Number.isInteger(capacity) || capacity < 1) throw new RangeError("capacity must be >= 1");
  }

  put(item: T): Promise<void> {
    if (this.closed) return Promise.reject(this.closeReason ?? new ChannelClosedError());
    const taker = this.takers.shift();
    if (taker) {
      taker({ value: item, done: false }); // hand off directly to a waiting consumer
      return Promise.resolve();
    }
    if (this.buffer.length < this.capacity) {
      this.buffer.push(item);
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => this.putters.push({ item, resolve, reject }));
  }

  take(): Promise<IteratorResult<T, undefined>> {
    if (this.buffer.length > 0) {
      const value = this.buffer.shift()!;
      const putter = this.putters.shift(); // room freed: admit one waiting producer
      if (putter) {
        this.buffer.push(putter.item);
        putter.resolve();
      }
      return Promise.resolve({ value, done: false });
    }
    if (this.closed) return Promise.resolve({ value: undefined, done: true });
    return new Promise((resolve) => this.takers.push(resolve));
  }

  /** No more puts. Consumers drain the buffer, then finish. A reason marks an abnormal stop. */
  close(reason?: Error): void {
    if (this.closed) return;
    this.closed = true;
    this.closeReason = reason;
    for (const putter of this.putters.splice(0)) putter.reject(reason ?? new ChannelClosedError());
    for (const taker of this.takers.splice(0)) taker({ value: undefined, done: true });
  }

  async *[Symbol.asyncIterator](): AsyncIterator<T> {
    for (;;) {
      const result = await this.take();
      if (result.done) return;
      yield result.value;
    }
  }
}
```

The nightly import wires one producer to four consumers. If a consumer fails, it closes the channel with its error, which stops the producer at its next `put` and surfaces the real cause.

```typescript
interface PartnerOrder { externalId: string; placedAt: string; lines: { sku: string; qty: number }[] }
interface PartnerApi { pages(since: Date): AsyncIterable<{ orders: PartnerOrder[] }> }
interface OrderRepository { upsertFromPartner(order: PartnerOrder): Promise<void> }

export async function importPartnerOrders(
  partner: PartnerApi,
  orders: OrderRepository,
  since: Date,
  { consumers = 4, bufferSize = 500 } = {},
): Promise<{ imported: number }> {
  const channel = new BoundedChannel<PartnerOrder>(bufferSize);

  const produce = async (): Promise<void> => {
    try {
      for await (const page of partner.pages(since)) {
        for (const order of page.orders) await channel.put(order); // waits when the buffer is full
      }
      channel.close();
    } catch (error) {
      channel.close(error as Error);
      throw error;
    }
  };

  const consume = async (): Promise<number> => {
    let count = 0;
    try {
      for await (const order of channel) {
        await orders.upsertFromPartner(order); // idempotent on externalId, so a rerun is safe
        count++;
      }
    } catch (error) {
      channel.close(error as Error);
      throw error;
    }
    return count;
  };

  const [, ...counts] = await Promise.all([
    produce(),
    ...Array.from({ length: consumers }, () => consume()),
  ]);
  return { imported: counts.reduce((sum, n) => sum + n, 0) };
}

const result = await importPartnerOrders(partnerClient, orderRepository, startOfYesterday());
console.info(`imported ${result.imported} partner orders`);

declare const partnerClient: PartnerApi;
declare const orderRepository: OrderRepository;
declare function startOfYesterday(): Date;
```

With four consumers the database work runs four wide, fetching overlaps with writing, and memory stays flat at roughly 500 buffered orders. The same import that took two hours now finishes in about half an hour, limited by the database rather than by idle time.

## When to use

- Two stages of work run at different or variable speeds, and you want them to overlap.
- One side must be scaled independently: one reader feeding many writers, or many request handlers feeding one log writer.
- You need a hard limit on in-flight work to protect memory or a downstream resource.
- You want to smooth bursts: a short spike of production should be absorbed rather than dropped or rejected.
- The producer should not know or care how, or by how many workers, items are processed.

## When to not use

- Producer and consumer always run at the same pace and the work is tiny. A direct function call is simpler and faster.
- Items must be processed strictly in order and the work cannot be partitioned. Multiple consumers break ordering; a single consumer may give you no gain over a loop. (See [Singular Update Queue](../singular-update-queue/) for the single-consumer variant used for ordered state updates.)
- Producers and consumers live in different processes or services. Use a message broker with [Competing Consumers](../competing-consumers/) and [Queue-Based Load Leveling](../queue-based-load-leveling/); an in-memory buffer loses everything on a crash.
- Work must survive restarts. In-memory buffers are not durable; use a persistent queue or the [Transactional Outbox](../transactional-outbox/).
- The producer must never wait, for example a latency-critical request path. Then a full buffer must drop, reject, or shed rather than block; decide that policy explicitly.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Overlaps production and consumption, raising throughput | Adds a component, a capacity to tune, and shutdown logic |
| Bounded capacity caps memory and applies backpressure | A full buffer blocks producers, which may surprise callers upstream |
| Producers and consumers scale and evolve independently | Multiple consumers lose ordering between items |
| Absorbs short bursts without dropping work | Buffered items are lost on a crash |
| Simple, well-understood, and available in every standard library | Error propagation between the two sides needs deliberate design |

The central tension is the buffer size. A small buffer keeps memory low and latency predictable but couples the two sides tightly, so any hiccup on one side stalls the other. A large buffer decouples them and absorbs long bursts, but it hides a consumer that is permanently too slow until the buffer is full, and it raises the amount of work lost on a crash and the time items sit waiting. [Little's law](https://en.wikipedia.org/wiki/Little%27s_law) helps: the average number of items in the buffer equals arrival rate times average wait, so choose the capacity from the burst you want to absorb, and treat a buffer that is always full as a sign that you need more consumers, not more buffer.

## Implementation notes

- **Always bound the buffer.** "Unbounded" is the most common production bug in this pattern. Java's `LinkedBlockingQueue` is unbounded by default; pass a capacity.
- **Decide the full-buffer policy.** Block the producer (as here), drop the newest, drop the oldest, or reject with an error. Logging pipelines often drop; financial imports block.
- **Signal the end explicitly.** Closing the channel, or putting one "poison pill" sentinel per consumer, tells consumers to exit. Without it they wait forever.
- **Propagate failure both ways.** A failed consumer must stop the producer, and a failed producer must stop consumers. The example closes the channel with the error so every side sees the same cause.
- **Make consumers idempotent.** If you rerun a failed import, items processed before the failure will arrive again; [Idempotent Receiver](../idempotent-receiver/) makes that harmless.
- **Watch the queue depth.** Export buffer size and producer wait time as metrics; a buffer pinned at capacity means consumers are the bottleneck.
- **Use the library version when you have threads.** Java's `BlockingQueue`, .NET's `System.Threading.Channels`, Go's buffered channels, and Python's `queue.Queue` all implement this pattern correctly.

## Known uses

- Java's `java.util.concurrent.BlockingQueue` implementations (`ArrayBlockingQueue`, `LinkedBlockingQueue`) and the executors built on them.
- .NET's `System.Threading.Channels`, with bounded channels and configurable full-mode policies.
- Go's buffered channels, which make producer-consumer a language primitive in the tradition of [Communicating Sequential Processes](../communicating-sequential-processes/).
- Python's `queue.Queue` with `maxsize`.
- The LMAX Disruptor, a high-performance [Ring Buffer](../ring-buffer/) that replaces a queue between producers and consumers.
- Logging libraries' asynchronous appenders, which buffer log events for a background writer thread.

## Related patterns

- [Guarded Suspension](../guarded-suspension/): the waiting mechanism behind both `put` and `take`.
- [Backpressure](../backpressure/): the general principle; a bounded buffer is its simplest in-process form.
- [Thread Pool](../thread-pool/): a producer-consumer queue of tasks with a fixed set of worker consumers.
- [Competing Consumers](../competing-consumers/): the same shape across processes, using a message broker.
- [Queue-Based Load Leveling](../queue-based-load-leveling/): a durable queue that protects a service from load spikes.
- [Pipes and Filters](../pipes-and-filters/): chains several producer-consumer stages into a pipeline.
- [Ring Buffer](../ring-buffer/): a fixed-size, often lock-free, buffer implementation.
- [Communicating Sequential Processes](../communicating-sequential-processes/): models concurrency entirely as processes communicating over channels.

## References and further reading

- Edsger W. Dijkstra, "Cooperating Sequential Processes", EWD 123, 1965. <https://www.cs.utexas.edu/~EWD/transcriptions/EWD01xx/EWD123.html>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, and Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, chapter 5, "Building Blocks", on blocking queues and the producer-consumer pattern. <https://jcip.net/>
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, 2nd edition, Addison-Wesley, 1999.
- Oracle, "BlockingQueue", Java SE 21 API documentation. <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/BlockingQueue.html>
- Microsoft, "System.Threading.Channels library", .NET documentation. <https://learn.microsoft.com/en-us/dotnet/core/extensions/channels>
- Python documentation, "queue: A synchronized queue class". <https://docs.python.org/3/library/queue.html>
- Wikipedia, "Producer-consumer problem". <https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem>
