---
title: Ring Buffer
slug: ring-buffer
category: concurrency
kind: pattern
summary: Store a bounded queue in a fixed, preallocated array whose read and write positions wrap around, so data flows between producers and consumers without allocation or locks.
aliases:
  - Circular buffer
  - Circular queue
  - Cyclic buffer
tags:
  - concurrency
  - data-structures
  - low-latency
  - lock-free
related:
  - producer-consumer
  - backpressure
  - object-pool
  - queue-based-load-leveling
  - load-shedding
  - segmented-log
  - event-loop
---

# Ring Buffer

## Summary

A ring buffer is a fixed-size array used as a queue. A write position and a read position chase each other around the array, wrapping back to the start when they reach the end. Because the memory is allocated once and each position has a single owner, a ring buffer passes data between a producer and a consumer with no allocation, no garbage, and, in the single-producer, single-consumer case, no locks.

## Also known as

Circular buffer, circular queue, cyclic buffer, and, in the LMAX Disruptor, simply "the ring".

## Intent

Provide a bounded first-in, first-out (FIFO) channel with constant-time operations, predictable memory use, and minimal coordination between the side that writes and the side that reads.

## Problem

A trading gateway receives market price updates from an exchange feed, up to several hundred thousand per second, and hands them to a risk engine running on another thread. The first implementation uses a linked-list queue protected by a mutex. Under load, three things go wrong.

Every update allocates a list node, so the garbage collector runs constantly and causes pauses of tens of milliseconds, an eternity in trading. The mutex is contended on every single update, so the producer and consumer spend more time handing off the lock than doing work. And the queue is unbounded: when the risk engine falls behind during a burst, the queue grows until the process runs out of memory, long after the data in it stopped being useful.

The same shape appears in smaller settings. A metrics component wants "the last 1,000 request latencies" for a percentile calculation. An array that grows with `push` and trims with `shift` copies elements on every trim, and an unbounded list leaks.

## Context and forces

- **Throughput and latency are tight.** Per-item costs, including allocation and lock handoffs, dominate at high rates.
- **Memory must be bounded.** A queue that can grow without limit turns a slow consumer into an outage.
- **The rates differ in bursts.** Producers and consumers run at roughly the same average rate but not at the same instant, so some buffering is needed.
- **Contention is expensive.** Shared counters and locks bounce cache lines between processor cores, and the resulting [cache coherence](https://en.wikipedia.org/wiki/Cache_coherence) traffic slows both sides.
- **Overflow needs a policy.** When the buffer is full, someone must decide whether to wait, drop the newest item, or overwrite the oldest.
- **Hardware rewards sequential access.** Walking a contiguous array is far friendlier to caches and prefetchers than chasing list pointers.

## Solution

Allocate an array of fixed capacity once. Keep two counters: `head`, the number of items ever written, and `tail`, the number of items ever read. The slot for a counter value is `counter mod capacity`. When capacity is a [power of two](https://en.wikipedia.org/wiki/Power_of_two), that is a single bitwise AND with `capacity - 1`.

- **Empty** when `head === tail`.
- **Full** when `head - tail === capacity`.
- **Write**: if not full, store into slot `head & mask`, then advance `head`.
- **Read**: if not empty, load from slot `tail & mask`, then advance `tail`.

Using ever-increasing counters, rather than indexes that wrap, avoids the classic ambiguity where `head === tail` could mean either empty or full, and wastes no slot.

The participants are:

- **Storage**: the preallocated array of slots, ideally holding values or reusable records rather than freshly allocated objects.
- **Producer**: the only writer of `head` (in the single-producer case).
- **Consumer**: the only writer of `tail` (in the single-consumer case).
- **Overflow policy**: block, reject, or overwrite the oldest entry.

In the single-producer, single-consumer (SPSC) case, each counter has exactly one writer, so no lock is needed. The producer writes the slot first and then publishes the new `head` with a release store; the consumer reads `head` with an acquire load before reading the slot. Multiple producers or consumers need an atomic claim step, such as compare-and-swap on the counter, which is what the LMAX Disruptor's multi-producer sequencer does.

A ring buffer is a data structure that implements a bounded queue. It is the most common engine inside [Producer-Consumer](../producer-consumer/) designs in a single process, while [Queue-Based Load Leveling](../queue-based-load-leveling/) applies the same buffering idea between services with a durable message broker.

## Structure

```mermaid
flowchart LR
    S0[slot 0] --> S1[slot 1] --> S2[slot 2] --> S3[slot 3]
    S3 --> S4[slot 4] --> S5[slot 5] --> S6[slot 6] --> S7[slot 7]
    S7 -- wraps --> S0
    Consumer([consumer reads at tail]) -.-> S2
    Producer([producer writes at head]) -.-> S6
```

The eight slots form a loop. Slots 2 through 5 hold unread items: the consumer will read slot 2 next, and the producer will write slot 6 next. Both move clockwise. When the producer catches up with the consumer from behind, the buffer is full and the overflow policy applies; when the consumer catches up with the producer, the buffer is empty.

## Example

The first example is a general-purpose ring buffer with a choice of overflow policy. Here it keeps a sliding window of recent checkout latencies for percentile reporting, overwriting the oldest sample when full.

```typescript
type OverflowPolicy = "reject" | "overwrite-oldest";

export class RingBuffer<T> {
  private readonly slots: (T | undefined)[];
  private readonly mask: number;
  private head = 0; // total writes
  private tail = 0; // total reads

  constructor(capacity: number, private readonly policy: OverflowPolicy = "reject") {
    if (!Number.isInteger(capacity) || capacity < 1 || (capacity & (capacity - 1)) !== 0) {
      throw new RangeError("capacity must be a positive power of two");
    }
    this.slots = new Array<T | undefined>(capacity);
    this.mask = capacity - 1;
  }

  get size(): number { return this.head - this.tail; }
  get capacity(): number { return this.mask + 1; }

  push(item: T): boolean {
    if (this.size === this.capacity) {
      if (this.policy === "reject") return false;
      this.tail++; // drop the oldest to make room
    }
    this.slots[this.head & this.mask] = item;
    this.head++;
    return true;
  }

  shift(): T | undefined {
    if (this.size === 0) return undefined;
    const index = this.tail & this.mask;
    const item = this.slots[index];
    this.slots[index] = undefined; // let the garbage collector reclaim it
    this.tail++;
    return item;
  }

  *[Symbol.iterator](): IterableIterator<T> {
    for (let i = this.tail; i < this.head; i++) yield this.slots[i & this.mask] as T;
  }
}

const checkoutLatencyMs = new RingBuffer<number>(1024, "overwrite-oldest");

export function recordCheckoutLatency(ms: number): void {
  checkoutLatencyMs.push(ms);
}

export function latencyPercentile(p: number): number | undefined {
  const sorted = [...checkoutLatencyMs].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] : undefined;
}
```

JavaScript numbers are exact integers up to 2^53, so the plain counters here will not overflow in practice.

The second example is the trading case: a lock-free SPSC ring in a `SharedArrayBuffer`, shared between the main thread that reads the exchange feed and a worker thread that runs risk checks. Each slot is a fixed record of four numbers, so nothing is allocated per tick. The counters are 32-bit and wrap around, which is safe because the difference `head - tail` is computed with 32-bit arithmetic and capacity is far below 2^31.

```typescript
// tick-ring.ts
const HEAD = 0;
const TAIL = 1;
const FIELDS = 4; // instrumentId, price, quantity, timestampMs

export interface Tick { instrumentId: number; price: number; quantity: number; timestampMs: number }

export class TickRing {
  private readonly indices: Int32Array;
  private readonly data: Float64Array;
  private readonly mask: number;

  static allocate(capacity: number): SharedArrayBuffer {
    if ((capacity & (capacity - 1)) !== 0) throw new RangeError("capacity must be a power of two");
    // 8 bytes of counters, padded to 64 so the data starts on its own cache line.
    return new SharedArrayBuffer(64 + capacity * FIELDS * Float64Array.BYTES_PER_ELEMENT);
  }

  constructor(buffer: SharedArrayBuffer) {
    this.indices = new Int32Array(buffer, 0, 2);
    this.data = new Float64Array(buffer, 64);
    this.mask = this.data.length / FIELDS - 1;
  }

  /** Producer side only. Returns false when full, so the caller chooses the overflow policy. */
  tryPush(tick: Tick): boolean {
    const head = Atomics.load(this.indices, HEAD);
    const tail = Atomics.load(this.indices, TAIL);
    if (((head - tail) | 0) > this.mask) return false;
    const base = (head & this.mask) * FIELDS;
    this.data[base] = tick.instrumentId;
    this.data[base + 1] = tick.price;
    this.data[base + 2] = tick.quantity;
    this.data[base + 3] = tick.timestampMs;
    Atomics.store(this.indices, HEAD, (head + 1) | 0); // publish only after the slot is written
    Atomics.notify(this.indices, HEAD);
    return true;
  }

  /** Consumer side only. Fills `out` to avoid allocating. */
  tryPop(out: Tick): boolean {
    const tail = Atomics.load(this.indices, TAIL);
    if (Atomics.load(this.indices, HEAD) === tail) return false;
    const base = (tail & this.mask) * FIELDS;
    out.instrumentId = this.data[base]!;
    out.price = this.data[base + 1]!;
    out.quantity = this.data[base + 2]!;
    out.timestampMs = this.data[base + 3]!;
    Atomics.store(this.indices, TAIL, (tail + 1) | 0); // hand the slot back to the producer
    return true;
  }

  /** Consumer side, worker threads only: sleep until the producer publishes. */
  waitForData(timeoutMs: number): void {
    Atomics.wait(this.indices, HEAD, Atomics.load(this.indices, TAIL), timeoutMs);
  }
}
```

```typescript
// main.ts: the producer
import { Worker } from "node:worker_threads";
import { TickRing, type Tick } from "./tick-ring.js";

const buffer = TickRing.allocate(65_536);
const ring = new TickRing(buffer);
const risk = new Worker(new URL("./risk-worker.js", import.meta.url), { workerData: buffer });
let dropped = 0;

export function onExchangeTick(tick: Tick): void {
  if (!ring.tryPush(tick)) dropped++; // shed load; stale prices are worthless anyway
}

risk.on("error", (error) => console.error("risk worker failed", error, { dropped }));
```

```typescript
// risk-worker.ts: the consumer
import { workerData } from "node:worker_threads";
import { TickRing, type Tick } from "./tick-ring.js";

const ring = new TickRing(workerData as SharedArrayBuffer);
const tick: Tick = { instrumentId: 0, price: 0, quantity: 0, timestampMs: 0 };

for (;;) {
  while (ring.tryPop(tick)) checkExposure(tick);
  ring.waitForData(50);
}

declare function checkExposure(tick: Tick): void;
```

The full-buffer policy is a business decision. For market data, dropping a tick and counting it is better than blocking the feed reader. For orders, you would block or apply [Backpressure](../backpressure/) to the sender instead.

## When to use

- A bounded FIFO between a producer and a consumer, especially across threads, where allocation and locking costs matter.
- Sliding windows of recent data: the last N log lines, metric samples, or undo steps.
- Streaming I/O, such as audio samples, network packets, and serial port bytes, where a device and a program run at different paces.
- Low-latency systems that must avoid garbage collection pauses by reusing preallocated slots.
- Communication between a kernel and user space, or between hardware and a driver, through shared memory.

## When to not use

- The queue must be unbounded or its size is unpredictable and every item must be kept. A ring buffer forces a full-buffer decision.
- Items must survive a crash or be shared between processes on different machines. Use a durable log or message broker; see [Segmented Log](../segmented-log/) and [Queue-Based Load Leveling](../queue-based-load-leveling/).
- Items need priority ordering or random removal. A ring buffer is strictly FIFO.
- Throughput is modest and a standard library concurrent queue already meets your needs. A hand-built lock-free ring is subtle code to own.
- Many producers and many consumers contend on the same ring. Without a careful sequencer design, the claim step becomes the bottleneck.

## Trade-offs

| Pros | Cons |
| --- | --- |
| O(1) push and pop with no allocation after setup | Fixed capacity must be chosen in advance |
| Bounded memory turns overload into an explicit decision | Full buffer forces blocking, dropping, or overwriting |
| Lock-free in the SPSC case | Multi-producer or multi-consumer versions are much harder to get right |
| Cache-friendly sequential access | Memory ordering bugs are subtle and platform-dependent |
| Simple, well-understood data structure | Oversizing wastes memory and hides slow consumers; undersizing drops data |

The central tension is between capacity and honesty. A bigger ring absorbs longer bursts but delays the moment a slow consumer becomes visible, and adds latency for every item waiting in it. A smaller ring keeps latency low and exposes overload quickly, at the cost of more frequent overflow decisions. Size the ring for the burst you expect, not the worst one you can imagine, and treat a full buffer as a signal to apply [Load Shedding](../load-shedding/) or backpressure rather than as an error to hide.

## Implementation notes

- **Use powers of two.** Masking replaces division, and counters can wrap naturally.
- **Publish after writing.** The producer must write the slot before advancing `head`, with release ordering; the consumer must read `head` with acquire ordering before reading the slot. In JavaScript, `Atomics.load` and `Atomics.store` provide this.
- **Avoid false sharing.** Place `head` and `tail` on separate cache lines in languages that control layout, so the producer and consumer do not invalidate each other's cache. The Disruptor pads its sequence counters for this reason; see [false sharing](https://en.wikipedia.org/wiki/False_sharing).
- **Cache the other side's counter.** A producer can remember the last `tail` it saw and only reload it when the ring looks full, saving cross-core traffic.
- **Prefer reusable records.** Storing preallocated records in slots, as the Disruptor does, avoids creating a new object per item.
- **Choose a waiting strategy.** Busy-spinning gives the lowest latency and burns a core; sleeping or blocking saves power and adds wake-up delay.
- **Test the wrap.** Start the counters near their maximum in tests to exercise wraparound, and run long producer-consumer stress tests that check sequence numbers.

## Known uses

- The LMAX Disruptor, a Java library from the LMAX Exchange, uses a ring buffer of preallocated events with padded sequence counters; Apache Log4j 2 uses it for asynchronous loggers.
- Linux `io_uring` communicates between applications and the kernel through shared submission and completion rings.
- The Linux kernel provides `kfifo` and documents circular buffer conventions for drivers.
- Network interface cards use descriptor rings for transmit and receive queues.
- Audio systems pass sample data between the audio callback and the application through ring buffers.

## Related patterns

- [Producer-Consumer](../producer-consumer/): the coordination pattern; a ring buffer is a common bounded queue to implement it.
- [Backpressure](../backpressure/): what a full ring should usually trigger for data that must not be lost.
- [Load Shedding](../load-shedding/): the alternative overflow policy when stale data is worthless.
- [Object Pool](../object-pool/): shares the idea of preallocating and reusing memory instead of allocating per item.
- [Queue-Based Load Leveling](../queue-based-load-leveling/): the same buffering idea between services, using durable queues.
- [Segmented Log](../segmented-log/): a durable, append-only alternative when items must be retained and replayed.
- [Event Loop](../event-loop/): often the consumer side of a ring, draining it in batches between other work.

## References and further reading

- Martin Thompson, Dave Farley, Michael Barker, Patricia Gee, and Andrew Stewart, "Disruptor: High performance alternative to bounded queues for exchanging data between concurrent threads", LMAX, 2011. <https://lmax-exchange.github.io/disruptor/disruptor.html>
- LMAX Disruptor project site. <https://lmax-exchange.github.io/disruptor/>
- Martin Fowler, "The LMAX Architecture", martinfowler.com, 2011. <https://martinfowler.com/articles/lmax.html>
- Linux kernel documentation, "Circular Buffers". <https://www.kernel.org/doc/html/latest/core-api/circular-buffers.html>
- Leslie Lamport, "Specifying Concurrent Program Modules", *ACM Transactions on Programming Languages and Systems*, 5(2), 1983. Contains the classic single-producer, single-consumer circular queue.
- Maurice Herlihy and Nir Shavit, *The Art of Multiprocessor Programming*, Morgan Kaufmann, 2008. Covers bounded and lock-free queues.
- MDN Web Docs, "Atomics". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics>
- Wikipedia, "Circular buffer". <https://en.wikipedia.org/wiki/Circular_buffer>
