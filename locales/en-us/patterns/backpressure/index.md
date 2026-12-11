---
title: Backpressure
slug: backpressure
category: resilience
kind: pattern
summary: Let a slow consumer push back on a fast producer through bounded buffers and demand signals, so the producer slows down instead of overwhelming it.
aliases:
  - Back Pressure
  - Flow Control
tags:
  - flow-control
  - streaming
  - reactive
  - overload
related:
  - load-shedding
  - throttling
  - rate-limiting
  - queue-based-load-leveling
  - producer-consumer
  - reactive-systems
  - stream-processing
---

# Backpressure

## Summary

Backpressure is a feedback signal that travels upstream from a consumer to a producer and says "slow down, I cannot keep up." Every buffer between them is bounded, and when a buffer fills, the producer waits (or is told to request less) instead of piling up more work. The system then runs at the speed of its slowest stage, without running out of memory or silently dropping data.

## Also known as

Back pressure, [flow control](https://en.wikipedia.org/wiki/Flow_control_(data)), demand signaling. Nygard's *Release It!* calls it Create Back Pressure.

## Intent

Keep a pipeline stable when a producer can generate work faster than a consumer can handle it, by bounding every queue and propagating the consumer's limits back to the producer.

## Problem

An inventory service imports a supplier's nightly product feed: a 4-gigabyte file with about 12 million lines. The first version reads the file as fast as the disk allows and calls `saveProduct` for every line without waiting. Reading runs at roughly 200,000 lines per second. The database accepts about 3,000 upserts per second.

Within seconds there are millions of pending promises, each holding a parsed product object and a database request waiting for a connection. Memory grows past 6 gigabytes and the process is killed by the operating system. The retry starts from the beginning and fails the same way.

The usual first fix, "add a bigger queue in the middle", only moves the problem. An unbounded queue between a fast producer and a slow consumer always grows until something breaks, because the gap between the two rates never closes. The same failure shows up in services that read from a message broker faster than they can write to a database, in WebSocket servers that buffer messages for slow mobile clients, and in microservices that fan requests out to a slower neighbor.

## Context and forces

- **Rates differ and fluctuate.** Producers and consumers rarely run at the same speed, and the consumer's speed changes with load on its own dependencies.
- **Memory is finite.** Every buffered item costs memory; an unbounded buffer is a slow memory leak under sustained overload.
- **Buffers hide problems.** A large buffer absorbs bursts nicely, then adds huge latency, a problem the networking world calls [bufferbloat](https://en.wikipedia.org/wiki/Bufferbloat).
- **Some producers can wait, some cannot.** A file reader can pause indefinitely; a sensor emitting telemetry or a user clicking a button cannot.
- **Signals must cross boundaries.** Inside one process, waiting on a promise is enough. Across a network, the slow-down signal has to be part of the protocol.
- **Throughput still matters.** Slowing the producer too aggressively leaves the consumer idle.

## Solution

Replace every unbounded handoff with a bounded one, and make the boundary communicate. There are two main styles:

- **Blocking or awaiting push.** The producer pushes into a bounded buffer. When the buffer is full, the push does not complete until space frees up. In asynchronous code, `await channel.send(item)` simply takes longer. The producer slows down without any explicit protocol.
- **Pull or demand-driven.** The consumer tells the producer how many items it is ready for ("send me 64"), and the producer may never send more than the outstanding demand. This is the model of [Reactive Streams](https://en.wikipedia.org/wiki/Reactive_Streams), where a subscriber calls `request(n)`, and of the credit-based windows in TCP and HTTP/2.

The participants are:

- **Producer**: generates work and respects the signal by waiting or by sending only what was requested.
- **Bounded buffer**: holds a limited number of items to smooth out short bursts.
- **Consumer**: processes items at its natural pace and signals capacity, implicitly by draining the buffer or explicitly through demand.
- **Overflow policy**: what happens when a producer cannot slow down. The options are to drop (newest or oldest), sample, aggregate, or fail. Choosing it explicitly is part of the pattern.

Backpressure differs from its neighbors in where the decision lives and what happens to the work. In [Load Shedding](../load-shedding/), an overloaded server discards requests; with backpressure, the work is kept and the producer is slowed. [Rate Limiting](../rate-limiting/) and [Throttling](../throttling/) impose a fixed budget chosen in advance; backpressure follows the consumer's actual, changing capacity. [Queue-Based Load Leveling](../queue-based-load-leveling/) absorbs bursts in a durable queue, and works well only when that queue is drained by consumers that pull at their own pace, which is backpressure applied to the consumer side.

## Structure

```mermaid
sequenceDiagram
    participant P as Producer
    participant B as Bounded buffer (capacity 3)
    participant C as Consumer
    P->>B: send(item 1..3)
    Note over B: buffer full
    P->>B: send(item 4)
    Note over P: send awaits
    C->>B: take()
    B-->>C: item 1
    B-->>P: send(item 4) completes
    C->>B: request more when ready
```

The producer fills the buffer until it is full. Its next send does not complete. Only when the consumer takes an item does space open up and the waiting send finish. The producer's speed is now governed by the consumer's speed, with the buffer absorbing short bursts in between.

## Example

The channel below is a small bounded buffer for asynchronous TypeScript. `send` resolves only when there is room, and `take` resolves only when there is an item. Closing the channel lets consumers finish cleanly.

```typescript
export class ChannelClosedError extends Error {
  constructor() {
    super("Channel is closed");
    this.name = "ChannelClosedError";
  }
}

export class BoundedChannel<T> {
  private readonly items: T[] = [];
  private readonly waitingSenders: Array<() => void> = [];
  private readonly waitingTakers: Array<(result: IteratorResult<T>) => void> = [];
  private closed = false;

  constructor(private readonly capacity: number) {
    if (capacity < 1) throw new RangeError("capacity must be at least 1");
  }

  get size(): number {
    return this.items.length;
  }

  async send(item: T): Promise<void> {
    while (this.items.length >= this.capacity && !this.closed) {
      await new Promise<void>((resolve) => this.waitingSenders.push(resolve));
    }
    if (this.closed) throw new ChannelClosedError();

    const taker = this.waitingTakers.shift();
    if (taker) taker({ value: item, done: false });
    else this.items.push(item);
  }

  take(): Promise<IteratorResult<T>> {
    const item = this.items.shift();
    if (item !== undefined) {
      this.waitingSenders.shift()?.(); // one slot freed, wake one sender
      return Promise.resolve({ value: item, done: false });
    }
    if (this.closed) return Promise.resolve({ value: undefined, done: true });
    return new Promise((resolve) => this.waitingTakers.push(resolve));
  }

  close(): void {
    this.closed = true;
    for (const wake of this.waitingSenders.splice(0)) wake();
    for (const taker of this.waitingTakers.splice(0)) taker({ value: undefined, done: true });
  }

  async *[Symbol.asyncIterator](): AsyncGenerator<T> {
    while (true) {
      const result = await this.take();
      if (result.done) return;
      yield result.value;
    }
  }
}
```

Now the product import from the problem. The file reader is the producer; a fixed number of database writers are the consumers. Because `readline` iterates the file stream lazily, awaiting `send` pauses reading too, so backpressure reaches all the way to the disk.

```typescript
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

interface ProductRow {
  sku: string;
  name: string;
  priceCents: number;
  stock: number;
}

function parseLine(line: string): ProductRow {
  const [sku, name, price, stock] = line.split("\t");
  return { sku, name, priceCents: Math.round(Number(price) * 100), stock: Number(stock) };
}

async function importFeed(path: string, writers = 8): Promise<number> {
  const channel = new BoundedChannel<ProductRow[]>(16); // at most 16 batches in memory
  let imported = 0;

  const producer = (async () => {
    const lines = createInterface({ input: createReadStream(path), crlfDelay: Infinity });
    let batch: ProductRow[] = [];
    try {
      for await (const line of lines) {
        batch.push(parseLine(line));
        if (batch.length === 500) {
          await channel.send(batch); // waits while the writers are behind
          batch = [];
        }
      }
      if (batch.length > 0) await channel.send(batch);
    } finally {
      channel.close();
    }
  })();

  const consumers = Array.from({ length: writers }, async () => {
    for await (const batch of channel) {
      await upsertProducts(batch); // about 3,000 rows per second across all writers
      imported += batch.length;
    }
  });

  await Promise.all([producer, ...consumers]);
  return imported;
}

const count = await importFeed("/data/feeds/supplier-2024-06-01.tsv");
console.log(`Imported ${count} products`);

declare function upsertProducts(rows: ProductRow[]): Promise<void>;
```

Memory now stays flat: at most 16 batches of 500 rows are buffered, plus the 8 batches being written. The import takes as long as the database needs and no longer, and the database never sees more than 8 concurrent writes. Tuning is a matter of choosing the buffer size (burst tolerance) and the writer count (consumer throughput).

Across a network, the same idea needs protocol support. In a message consumer, it means setting a prefetch limit so the broker sends no more unacknowledged messages than you can process. In an HTTP service, it means returning `429` or `503` with `Retry-After` so the caller slows down, at which point backpressure and load shedding meet.

## When to use

- A producer can generate data faster than a consumer can process it, even occasionally.
- You stream large inputs: files, database exports, change feeds, media.
- A consumer depends on a resource with a hard limit, such as a database connection pool or a third-party API quota.
- You build pipelines of stages where each stage has different throughput.
- The producer can afford to wait, or the protocol between them supports demand signaling.

## When to not use

- When the producer cannot be slowed, such as live telemetry or market data that is worthless once late. Choose an explicit overflow policy (drop, sample, or aggregate) or [Load Shedding](../load-shedding/).
- When the source is untrusted and pausing it holds resources open, such as anonymous clients on a public endpoint. Reject excess work quickly rather than letting slow clients pin connections.
- For short, bounded workloads that comfortably fit in memory. A plain `Promise.all` over 200 items needs no channel.
- When the real issue is permanent under-capacity. Backpressure keeps the system stable while it falls behind, but the backlog still grows at the source.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Bounded memory and predictable latency inside the pipeline | Throughput is capped by the slowest stage |
| No silent data loss: work is delayed, not dropped | Pushes waiting upstream, where it can surface as timeouts for users |
| Adapts automatically to the consumer's real capacity | Needs protocol support across process boundaries |
| Makes the bottleneck visible: whoever is waiting points at it | Harder to reason about; deadlocks are possible with cycles between stages |
| Works at every scale, from in-process streams to TCP windows | Buffer sizes must be tuned for burst tolerance versus latency |

The central tension is between absorbing and refusing. Large buffers absorb bursts and keep everyone busy, but they delay the slow-down signal and add latency; small buffers propagate the signal immediately but leave stages idle between bursts. A good default is a buffer that covers a few seconds of normal throughput at most, with metrics on how full it is. When a buffer is constantly full, you have a capacity problem that backpressure is merely making visible.

## Implementation notes

- **Find every unbounded queue.** Thread pool queues, in-memory arrays, unbounded `Promise.all` fan-outs, and default client buffers are common culprits.
- **Use what the platform provides.** Node.js streams signal backpressure through the return value of `write()` and the `drain` event, and `stream.pipeline` wires it up for you. WHATWG streams use a `highWaterMark` and `desiredSize`. Message brokers offer prefetch or max-in-flight settings.
- **Respect the signal.** Ignoring `write()` returning `false` and writing anyway disables backpressure entirely while looking correct.
- **Bound time as well as space.** Combine waiting sends with a [Timeout](../timeout/) or cancellation, so a stuck consumer does not freeze producers forever.
- **Watch for cycles.** If stage A waits on B and B waits on A, bounded buffers can deadlock. Keep pipelines acyclic or give feedback paths their own capacity.
- **Measure buffer occupancy.** A gauge of how full each buffer is shows where the bottleneck is and when it moves.

## Known uses

- TCP's sliding receive window, which lets a receiver limit how much unacknowledged data a sender may transmit.
- HTTP/2 and gRPC flow control windows per stream and per connection.
- The Reactive Streams specification, implemented by Project Reactor, RxJava, and Akka Streams, and included in Java 9 as `java.util.concurrent.Flow`.
- Node.js streams and the WHATWG Streams standard used in browsers and modern JavaScript runtimes.
- Go's buffered channels, which block senders when full.
- Kafka and RabbitMQ consumers controlling intake through poll size and prefetch limits.

## Related patterns

- [Load Shedding](../load-shedding/): discards excess work when the producer cannot or should not be slowed.
- [Throttling](../throttling/): applies a fixed budget rather than following the consumer's live capacity.
- [Rate Limiting](../rate-limiting/): per-client quotas, often the way backpressure is expressed at an API boundary.
- [Queue-Based Load Leveling](../queue-based-load-leveling/): a durable buffer drained by consumers at their own pace.
- [Producer-Consumer](../producer-consumer/): the concurrency pattern that backpressure makes safe under sustained overload.
- [Reactive Systems](../reactive-systems/): the architectural style that treats backpressure as a core property.
- [Stream Processing](../stream-processing/): pipelines where backpressure between operators is essential.

## References and further reading

- Jonas Bonér, Dave Farley, Roland Kuhn, and Martin Thompson, "The Reactive Manifesto", version 2.0, 2014, and its glossary entry on back-pressure. <https://www.reactivemanifesto.org/glossary>
- Roland Kuhn, Brian Hanafee, and Jamie Allen, *Reactive Design Patterns*, Manning, 2017. Chapter 16 covers flow control patterns including Pull, Managed Queue, and Drop. <https://www.manning.com/books/reactive-design-patterns>
- Reactive Streams specification. <https://www.reactive-streams.org/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Node.js documentation, "Backpressuring in Streams". <https://nodejs.org/en/learn/modules/backpressuring-in-streams>
- WHATWG, "Streams Standard". <https://streams.spec.whatwg.org/>
- David Yanacek, "Avoiding insurmountable queue backlogs", Amazon Builders' Library. <https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/>
- Microsoft, "Queue-Based Load Leveling pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Wikipedia, "Flow control (data)". <https://en.wikipedia.org/wiki/Flow_control_(data)>
