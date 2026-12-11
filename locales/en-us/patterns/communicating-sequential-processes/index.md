---
title: Communicating Sequential Processes
slug: communicating-sequential-processes
category: concurrency
kind: pattern
summary: Structure a concurrent program as independent sequential processes that share no state and coordinate only by sending values over channels.
aliases:
  - CSP
  - Channels
  - Share memory by communicating
tags:
  - message-passing
  - channels
  - pipelines
  - process-calculus
related:
  - actor-model
  - producer-consumer
  - backpressure
  - pipes-and-filters
  - structured-concurrency
  - shared-mutable-state
  - future-and-promise
  - competing-consumers
---

# Communicating Sequential Processes

## Summary

Communicating Sequential Processes (CSP) builds a concurrent program out of small sequential processes that never share memory. They coordinate by sending values over channels: a send waits until a receiver takes the value (or until a bounded buffer has room), and a receive waits until a value arrives. The channel becomes the unit of synchronization, so pipelines, fan-out, and fan-in fall out of a handful of simple pieces.

## Also known as

CSP; "channels" in everyday programming talk. The Go community sums up the style as "Do not communicate by sharing memory; instead, share memory by communicating."

## Intent

Replace locks around shared data with explicit communication, so that each piece of concurrent code is a plain sequential loop and every interaction between pieces is visible as a send or a receive on a named channel.

## Problem

An order-processing service receives orders from an HTTP endpoint, sends each to a fraud-scoring API, and then either ships it or holds it for manual review. Intake is bursty: a marketing email can bring 2,000 orders in a minute. The fraud API is slow (about 300 ms per call) and the contract allows at most four concurrent calls.

The first version pushes orders into a shared array, and a set of timers polls the array, checks a counter of in-flight fraud calls, and pushes results into a second array for fulfillment. The code works on a quiet day. During the burst, the first array grows without limit because nothing tells intake to slow down. Two pollers occasionally pick the same order because the "take from array" step and the "mark as taken" step are separated by an `await`. Shutdown is a guess: the process waits five seconds and hopes the arrays are empty. Every one of these bugs lives in the coordination code, not in the business logic, and the coordination code is smeared across three modules.

## Context and forces

- **Stages run at different speeds.** A fast producer feeding a slow consumer needs a way to slow down, or memory pays the difference.
- **Concurrency must be limited.** External APIs, databases, and CPUs all have capacity limits you must respect.
- **Shared queues need careful locking.** "Check then take" races appear whenever several workers share a mutable structure.
- **Shutdown must be orderly.** Every in-flight item should finish, and every stage should learn that no more input is coming.
- **Sequential code is easy to read.** A loop that receives, processes, and sends is something anyone on the team can follow.
- **Coordination should be visible.** You want to see the communication structure of the system, not reconstruct it from flags and counters.

## Solution

Tony Hoare's 1978 paper "Communicating Sequential Processes" proposed that input and output are basic programming primitives and that parallel composition of sequential processes is the fundamental way to structure concurrency. In the paper, processes named each other directly and communication was a synchronous rendezvous. Later work (Hoare's 1985 book, the occam language, and eventually Newsqueak, Limbo, and Go) made the channel a first-class value that processes share, which is the form most developers use today. The theory continues as a [process calculus](https://en.wikipedia.org/wiki/Process_calculus) with tools that can check designs for deadlock.

The working pattern has a few rules:

- **Processes** are sequential code: a loop that receives from some channels and sends to others. They hold their own local state and share none.
- **Channels** carry values between processes. An *unbuffered* channel is a rendezvous: the sender waits until a receiver takes the value. A *buffered* channel with capacity *n* lets the sender run ahead by *n* items, then blocks it, which is built-in [Backpressure](../backpressure/).
- **Closing** a channel tells receivers that no more values will come. Receivers drain what is buffered and then stop, which gives you clean shutdown for free.
- **Choice** (Go's `select`, inherited from Hoare's guarded commands) lets a process wait on several channels at once and proceed with whichever is ready first, which is how timeouts and cancellation are expressed.

The participants are the processes, the channels between them, and the wiring code that creates channels, starts processes, and closes outputs when the processes that feed them are done.

The difference from the [Actor Model](../actor-model/) is worth stating plainly. An actor has an identity and a mailbox, and anyone with its address can send to it asynchronously. A CSP process is anonymous; what has identity is the channel, and many processes can read from or write to the same channel. Actors emphasize *who* receives; CSP emphasizes *the connection* and the synchronization it implies.

## Structure

```mermaid
flowchart LR
    I[Intake process] -- "orders (capacity 100)" --> W1[Fraud scorer 1]
    I -- orders --> W2[Fraud scorer 2]
    I -- orders --> W3[Fraud scorer 3]
    I -- orders --> W4[Fraud scorer 4]
    W1 -- "scored (capacity 20)" --> F[Fulfillment process]
    W2 -- scored --> F
    W3 -- scored --> F
    W4 -- scored --> F
```

The intake process sends each order into a buffered `orders` channel. Four scorer processes receive from the same channel, so each order goes to exactly one of them, which gives fan-out without any "mark as taken" step. All scorers send into one `scored` channel (fan-in) that a single fulfillment process drains. When the API is slow, the `scored` and `orders` buffers fill, and intake's sends start to wait: the slowdown travels upstream on its own. When intake finishes, it closes `orders`; scorers exit their loops after the buffer drains; when all scorers are done, the wiring code closes `scored`, and fulfillment finishes.

## Example

JavaScript has no built-in channels, but a correct one fits on a page. This version supports unbuffered and buffered channels, close semantics, and `for await` iteration.

```typescript
export class ChannelClosedError extends Error {
  constructor() {
    super("send on closed channel");
    this.name = "ChannelClosedError";
  }
}

interface WaitingSender<T> {
  value: T;
  resolve: () => void;
  reject: (error: Error) => void;
}

export class Channel<T> implements AsyncIterable<T> {
  private readonly buffer: T[] = [];
  private readonly receivers: Array<(result: IteratorResult<T, undefined>) => void> = [];
  private readonly senders: WaitingSender<T>[] = [];
  private closed = false;

  constructor(private readonly capacity = 0) {}

  send(value: T): Promise<void> {
    if (this.closed) return Promise.reject(new ChannelClosedError());
    const receiver = this.receivers.shift();
    if (receiver) {
      receiver({ value, done: false }); // rendezvous: hand over directly
      return Promise.resolve();
    }
    if (this.buffer.length < this.capacity) {
      this.buffer.push(value);
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => this.senders.push({ value, resolve, reject }));
  }

  receive(): Promise<IteratorResult<T, undefined>> {
    if (this.buffer.length > 0) {
      const value = this.buffer.shift() as T;
      const sender = this.senders.shift();
      if (sender) {
        this.buffer.push(sender.value); // a waiting sender takes the freed slot
        sender.resolve();
      }
      return Promise.resolve({ value, done: false });
    }
    const sender = this.senders.shift();
    if (sender) {
      sender.resolve();
      return Promise.resolve({ value: sender.value, done: false });
    }
    if (this.closed) return Promise.resolve({ value: undefined, done: true });
    return new Promise((resolve) => this.receivers.push(resolve));
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    for (const receiver of this.receivers.splice(0)) receiver({ value: undefined, done: true });
    for (const sender of this.senders.splice(0)) sender.reject(new ChannelClosedError());
  }

  async *[Symbol.asyncIterator](): AsyncIterator<T> {
    for (;;) {
      const result = await this.receive();
      if (result.done) return;
      yield result.value;
    }
  }
}
```

With channels in hand, the order pipeline is three small sequential loops and a few lines of wiring. Each loop reads like single-threaded code.

```typescript
interface Order { id: string; customerId: string; totalCents: number }
interface ScoredOrder extends Order { riskScore: number }

declare function scoreOrder(order: Order): Promise<number>; // calls the fraud API
declare function ship(order: ScoredOrder): Promise<void>;
declare function holdForReview(order: ScoredOrder): Promise<void>;

export async function runOrderPipeline(
  incoming: AsyncIterable<Order>,
  fraudWorkers = 4,
): Promise<{ shipped: number; held: number }> {
  const orders = new Channel<Order>(100);
  const scored = new Channel<ScoredOrder>(20);

  const intake = (async () => {
    try {
      for await (const order of incoming) await orders.send(order); // waits when the buffer is full
    } finally {
      orders.close();
    }
  })();

  const scorers = Array.from({ length: fraudWorkers }, async () => {
    for await (const order of orders) {
      const riskScore = await scoreOrder(order);
      await scored.send({ ...order, riskScore });
    }
  });
  const scoringDone = Promise.all(scorers).finally(() => scored.close());

  const fulfillment = (async () => {
    let shipped = 0;
    let held = 0;
    for await (const order of scored) {
      if (order.riskScore < 0.8) {
        await ship(order);
        shipped++;
      } else {
        await holdForReview(order);
        held++;
      }
    }
    return { shipped, held };
  })();

  await Promise.all([intake, scoringDone]);
  return fulfillment;
}
```

Look at what is missing. There is no "in-flight" counter, because exactly four scorer loops exist and each handles one order at a time. There is no polling, because receives wait. There is no shutdown timer, because closing cascades from intake to fulfillment. And memory stays bounded at roughly 120 orders in the buffers, no matter how large the burst.
## When to use

- Work flows through stages (parse, enrich, score, store) that run at different speeds and need bounded buffers between them.
- You need a fixed number of concurrent workers pulling from a shared source, with each item handled exactly once.
- Shutdown and draining must be predictable: finish what is in flight, then stop.
- You want to express timeouts, cancellation, and "whichever comes first" as waiting on several channels.
- You want the communication structure of the system to be explicit enough to draw, review, or even model-check.

## When to not use

- Each piece of state has a natural owner that many unrelated parties must address by name, such as one shopping cart per customer. The [Actor Model](../actor-model/) fits better.
- The work is a single request that fans out to a few calls and joins; [Future and Promise](../future-and-promise/) combinators are simpler than channels.
- Communication must cross process or machine boundaries with durability. Use a message broker; in-memory channels lose everything on a crash.
- The shared data is a read-mostly cache or a counter. A lock, an atomic, or [Copy-on-Write](../copy-on-write/) is less code than a process that owns the counter.
- The design needs many channels with complex interlocking waits. Unbuffered channels make it easy to build cycles that deadlock.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Each process is sequential code that is easy to read and test | Channel cycles can deadlock, and the runtime may only detect it when everything stops |
| Bounded channels give backpressure without extra machinery | Too-small buffers serialize stages; too-large ones hide overload |
| Closing channels gives clean, cascading shutdown | Errors need explicit channels or a shared cancellation signal; they do not propagate by themselves |
| Fan-out and fan-in need no locks or "taken" flags | Goroutine-style leaks: a process blocked forever on a channel nobody reads |
| The communication graph is explicit and can be formally analyzed | Choice over many channels (`select`) is hard to implement well without runtime support |

The central tension is between explicit synchronization and hidden coupling. CSP makes every point of coordination visible as a send or receive, which is a big step up from locks scattered across data structures. That explicitness also means a blocked send is a real wait, and a forgotten receiver is a real hang. Keep graphs acyclic where you can, give every channel exactly one closer (the process or wiring code that owns its producers), and treat cancellation as a first-class input to every loop.

## Implementation notes

- **One closer per channel.** Close a channel from the producing side, and only once all producers are done, as `scoringDone` does above. Receivers should never close.
- **Propagate errors deliberately.** If `scoreOrder` throws, that scorer stops while the others continue, and if all of them stop, intake waits forever on a full channel. Production code should pass an `AbortSignal` to every process and close or drain channels on abort, which is what [Structured Concurrency](../structured-concurrency/) scopes automate.
- **Choose buffer sizes with intent.** Zero means lockstep handoff. A small buffer smooths jitter. A large buffer is a queue, and queues need monitoring.
- **Select needs care.** Implementing `select` correctly means registering interest on several channels and withdrawing from all the others once one fires. Use a library or a runtime that provides it rather than racing promises, which can lose values.
- **Prefer passing ownership.** Send a value and stop using it. In languages with shared heaps, sending a mutable object and continuing to modify it reintroduces data races.
- **Test with tiny buffers.** Running tests with capacity zero or one shakes out ordering assumptions and deadlocks that large buffers hide.

## Known uses

- Go goroutines, channels, and `select`, the most widely used CSP-style system today.
- occam and the Inmos transputer, which implemented CSP channels in hardware links.
- Clojure's core.async library, which brought Go-style channels to the JVM and ClojureScript.
- Kotlin coroutines' `Channel` and `select`.
- Rust's `std::sync::mpsc` and the crossbeam-channel crate.
- The FDR refinement checker, which verifies CSP models of concurrent and safety-critical systems.

## Related patterns

- [Actor Model](../actor-model/): message passing with named actors and asynchronous mailboxes, where CSP uses anonymous processes and shared channels.
- [Producer-Consumer](../producer-consumer/): a bounded buffer between producers and consumers; a buffered channel is exactly that buffer.
- [Backpressure](../backpressure/): bounded channels implement it naturally by blocking senders.
- [Pipes and Filters](../pipes-and-filters/): the architectural style that CSP pipelines realize inside one process.
- [Competing Consumers](../competing-consumers/): the messaging-system version of several scorers reading one channel.
- [Structured Concurrency](../structured-concurrency/): scopes that cancel and join every process in a pipeline together.
- [Shared Mutable State](../shared-mutable-state/): the alternative CSP is designed to avoid.
- [Future and Promise](../future-and-promise/): one-shot results, where a channel carries a sequence.

## References and further reading

- C. A. R. Hoare, "Communicating Sequential Processes", *Communications of the ACM*, 21(8), 1978. <https://doi.org/10.1145/359576.359585>
- C. A. R. Hoare, *Communicating Sequential Processes*, Prentice Hall International, 1985.
- A. W. Roscoe, *The Theory and Practice of Concurrency*, Prentice Hall, 1997.
- Alan A. A. Donovan and Brian W. Kernighan, *The Go Programming Language*, Addison-Wesley, 2015. Chapters 8 and 9 cover goroutines, channels, and shared variables.
- Andrew Gerrand, "Share Memory By Communicating", The Go Blog, 2010. <https://go.dev/blog/codelab-share>
- The Go Authors, "Effective Go", section "Concurrency". <https://go.dev/doc/effective_go>
- Rob Pike, "Concurrency is not Parallelism", talk at Heroku Waza, 2012. <https://go.dev/talks/2012/waza.slide>
- Wikipedia, "Communicating sequential processes". <https://en.wikipedia.org/wiki/Communicating_sequential_processes>
