---
title: Leader/Followers
slug: leader-followers-concurrency
category: concurrency
kind: pattern
summary: A pool of threads takes turns being the single leader that waits for the next event; the leader hands leadership to a follower before processing the event itself, so there is no queue and no hand-off between threads.
aliases:
  - Leader/Follower
tags:
  - concurrency
  - posa2
  - thread-pool
  - networking
  - performance
related:
  - half-sync-half-async
  - reactor
  - thread-pool
  - proactor
  - producer-consumer
  - work-stealing
  - monitor-object
---

# Leader/Followers

## Summary

Leader/Followers is a concurrency model for servers that read events from a shared set of sources. A pool of threads takes turns: exactly one thread, the leader, waits on the event sources. When an event arrives, the leader promotes one of the waiting followers to be the new leader, then processes the event itself. Because the thread that detects an event is also the thread that handles it, there is no queue between them and no data passes from thread to thread.

## Also known as

Leader/Follower. In this catalog the slug carries a `-concurrency` suffix to distinguish it from the leader-and-follower replication schemes used in distributed databases, which share the name but solve a different problem.

## Intent

Let multiple threads share a set of event sources efficiently by taking turns detecting, demultiplexing, dispatching, and processing the events, while avoiding the synchronization, data copying, and [context switches](https://en.wikipedia.org/wiki/Context_switch) of handing events from one thread to another.

## Problem

An order gateway at a brokerage receives orders from trading desks over a few long-lived TCP connections. Each order must be decoded, checked against risk limits, and routed to an exchange within a strict latency budget measured in microseconds at the median and a few milliseconds at the tail.

The first design was the natural one: an I/O thread reads frames from the sockets and puts them on a queue, and a pool of worker threads takes them off and processes them. This is [Half-Sync/Half-Async](../half-sync-half-async/), and it works. But profiling showed that a large share of every order's latency was spent in the queue itself: locking it, allocating a queue node, waking a sleeping worker, and switching the CPU to that worker, which then faulted the frame's bytes into its own CPU cache because they had been read on another core.

The other obvious design, letting every worker call `read` on the sockets directly, breaks in a different way. Two threads reading the same TCP stream interleave bytes, and with many threads blocked on the same handle, a single event can wake all of them (the [thundering herd problem](https://en.wikipedia.org/wiki/Thundering_herd_problem)) only for all but one to go back to sleep.

You need a way for many threads to share a set of event sources without a queue in between, and without letting them trample each other.

## Context and forces

- **Hand-offs cost latency.** Every pass of an event from one thread to another adds locking, allocation, a wake-up, and lost [CPU cache](https://en.wikipedia.org/wiki/CPU_cache) locality.
- **Event sources often must not be read concurrently.** A framed stream, a demultiplexer such as `select` or `epoll`, or a message broker session may only have one reader at a time.
- **Processing should run in parallel.** Once an event has been read, handling it should not stop the next event from being read.
- **Waking all threads for one event wastes CPU.** Only one thread should be waiting on the sources at any moment.
- **The number of threads should be bounded,** independent of the number of connections.

## Solution

Keep a fixed pool of threads, and give each thread three possible roles:

- **Leader**: the only thread waiting on the handle set. When an event arrives, it takes it, promotes a follower to leader, and becomes a processor.
- **Followers**: threads waiting to become the leader. They do not touch the event sources.
- **Processing**: a thread handling an event it read as leader. When it finishes, it rejoins the followers (or becomes leader immediately if there is none).

The other participants are:

- **Handle set**: the event sources (sockets, a demultiplexer, a frame reader) that the leader waits on.
- **Event handler**: the application code that processes one event.
- **Thread set**: the synchronization that tracks who is leader and lets followers wait for promotion. It is essentially a lock on the handle set that the leader releases as soon as it has an event, rather than after processing it.

The key move is the order of operations: detect the event, promote the next leader, then process. Promoting before processing is what lets the next event be read while this one is handled, and processing in the same thread is what removes the queue.

## Structure

```mermaid
stateDiagram-v2
    [*] --> Follower
    Follower --> Leader: promoted
    Leader --> Processing: event detected, promote a follower
    Processing --> Follower: done, a leader exists
    Processing --> Leader: done, no leader exists
```

Each thread cycles through the three states. At any time there is at most one leader. Followers wait in line for promotion. When the leader sees an event, it promotes the next follower and starts processing; if the event is processed and no other thread is currently the leader, the thread can take leadership straight away.

## Example

This TypeScript sketch implements the protocol with async workers sharing one length-prefixed TCP feed. The frame reader must never have two concurrent readers, or frames would interleave. Leadership guards the reader, and is released the instant a frame is read, so that routing one order never delays reading the next.

```typescript
import { connect, type Socket } from "node:net";

interface FrameSource {
  readFrame(): Promise<Buffer | null>; // null means the stream ended
}

// Length-prefixed frames over TCP. Not safe for concurrent readers.
class SocketFrameSource implements FrameSource {
  private buffered = Buffer.alloc(0);
  private readonly chunks: AsyncIterator<Buffer>;

  constructor(socket: Socket) {
    this.chunks = socket[Symbol.asyncIterator]();
  }

  async readFrame(): Promise<Buffer | null> {
    for (;;) {
      if (this.buffered.length >= 4) {
        const length = this.buffered.readUInt32BE(0);
        if (this.buffered.length >= 4 + length) {
          const frame = this.buffered.subarray(4, 4 + length);
          this.buffered = this.buffered.subarray(4 + length);
          return frame;
        }
      }
      const { value, done } = await this.chunks.next();
      if (done) return null;
      this.buffered = Buffer.concat([this.buffered, value]);
    }
  }
}

type Handler<E> = (event: E, workerId: number) => Promise<void>;

export class LeaderFollowersPool {
  private leaderTaken = false;
  private readonly followers: Array<() => void> = [];
  private stopping = false;

  constructor(
    private readonly source: FrameSource,
    private readonly handler: Handler<Buffer>,
    private readonly size: number,
  ) {}

  run(): Promise<void> {
    const workers = Array.from({ length: this.size }, (_, id) => this.work(id));
    return Promise.all(workers).then(() => undefined);
  }

  private async becomeLeader(): Promise<void> {
    if (!this.leaderTaken) {
      this.leaderTaken = true;
      return;
    }
    await new Promise<void>((resolve) => this.followers.push(resolve)); // wait as a follower
  }

  // Hand leadership directly to the next follower so no one can slip in between.
  private promoteNewLeader(): void {
    const next = this.followers.shift();
    if (next) next();
    else this.leaderTaken = false;
  }

  private async work(workerId: number): Promise<void> {
    while (true) {
      await this.becomeLeader();
      if (this.stopping) {
        this.promoteNewLeader(); // pass the shutdown along the line
        return;
      }

      let frame: Buffer | null;
      try {
        frame = await this.source.readFrame();
      } catch (error) {
        console.error("feed read failed", error);
        frame = null;
      }
      if (frame === null) this.stopping = true;
      this.promoteNewLeader(); // before processing: the next frame can be read now
      if (frame === null) return;

      try {
        await this.handler(frame, workerId); // processed by the thread that read it
      } catch (error) {
        console.error(`worker ${workerId}: order failed`, error);
      }
    }
  }
}
```

Using the pool for the order gateway:

```typescript
interface Order { clientOrderId: string; symbol: string; side: "buy" | "sell"; quantity: number; limitPrice: number }

declare const riskLimits: { check(order: Order): Promise<void> };
declare const exchangeRouter: { route(order: Order): Promise<string> };

const feed = connect({ host: "desk-feed.internal", port: 9400 });
await new Promise<void>((resolve, reject) => feed.once("connect", resolve).once("error", reject));

const pool = new LeaderFollowersPool(
  new SocketFrameSource(feed),
  async (frame, workerId) => {
    const order = JSON.parse(frame.toString("utf8")) as Order;
    await riskLimits.check(order);
    const venueOrderId = await exchangeRouter.route(order);
    console.log(`worker ${workerId}: ${order.clientOrderId} -> ${venueOrderId}`);
  },
  8,
);

await pool.run(); // resolves when the feed closes and every worker has finished
```

A note on what this example does and does not show. On a single JavaScript event loop the "threads" are async tasks, so the protocol is correct (one reader at a time, processing overlapped with reading, no queue of frames) but the headline benefit, avoiding hand-offs between OS threads and keeping data in one core's cache, needs real threads. In Java, C++, Rust, or Go, the same structure uses a mutex and condition variable for `becomeLeader` and `promoteNewLeader`, and the leader blocks in `epoll_wait` or `select` rather than `readFrame`.

## When to use

- A server with real OS threads handles many short requests, and profiling shows the queue between I/O and worker threads as a measurable share of latency.
- Event sources must be read or demultiplexed by one thread at a time, but processing can run in parallel.
- You want a bounded number of threads with no per-event allocation on the hot path.
- Events are independent and can be handled to completion by whichever thread received them.

## When to not use

- Requests are long or CPU-heavy. The hand-off cost is then noise, and [Half-Sync/Half-Async](../half-sync-half-async/) is simpler to build, observe, and tune.
- You need buffering between reading and processing, for example to absorb bursts or to apply priorities. Leader/Followers has no queue to buffer in.
- Events on one connection must be processed in order. Two consecutive frames can be handled by different threads concurrently; you need per-connection serialization on top.
- Your runtime is a single event loop with non-blocking I/O. A [Reactor](../reactor/) does the job with less machinery.
- The operating system already hands each event to exactly one waiting thread, as with completion ports. A [Proactor](../proactor/) over that facility gets the same benefit for free.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No queue, no allocation, and no thread hand-off per event | Harder to implement correctly than a queue-fed pool |
| Event data stays in the CPU cache of the thread that read it | No buffering, so no prioritization or burst smoothing |
| Avoids the thundering herd: only the leader waits on the sources | Ordering across events on one source is lost |
| Bounded thread count independent of connection count | Promotion itself needs synchronization, which can become a hot spot |
| Works with any demultiplexer that allows only one waiter | Harder to observe: there is no queue depth to graph |

The central tension is between raw efficiency and flexibility. Removing the queue removes its costs and also its benefits: the buffer that absorbs bursts, the place to measure backlog, and the decoupling that lets the two halves be tuned separately. Choose Leader/Followers when you have measured that the hand-off matters, and Half-Sync/Half-Async otherwise.

## Implementation notes

- **Promote before processing, always.** If the leader processes first, the pattern collapses into one thread doing all the work.
- **Hand leadership over directly.** Mark the new leader as chosen inside `promoteNewLeader`, as the example does by leaving `leaderTaken` set. Otherwise a thread finishing its work can grab leadership in the gap and you get two leaders.
- **Deactivate the handle while processing.** When the handle set is a demultiplexer over many sockets, the leader must suspend the socket it is servicing (for example with `EPOLLONESHOT`) so the new leader does not see the same readiness event again, then reactivate it after processing.
- **Shut down by passing the baton.** A stopping flag plus promotion lets each waiting follower wake, see the flag, promote the next, and exit.
- **Bound the pool deliberately.** If every thread is processing, nobody is leading and no events are read. Size the pool so that, at peak, at least one thread is usually free.

## Known uses

- The TAO real-time CORBA object request broker and the ACE framework provide Leader/Followers thread pools; ACE ships an `ACE_TP_Reactor` that applies the pattern to a Reactor.
- The original Leader/Followers paper motivates the pattern with the front-end communication servers of a high-volume online transaction processing (OLTP) system, the same shape as the order gateway above.
- Many high-performance network servers that run one `epoll` instance shared across worker threads use a leader/followers style hand-off, sometimes implicitly through `EPOLLEXCLUSIVE` or `EPOLLONESHOT`.

## Related patterns

- [Half-Sync/Half-Async](../half-sync-half-async/): the queue-based alternative; simpler and more flexible, with a hand-off cost per event.
- [Reactor](../reactor/): demultiplexes and dispatches events in one thread; Leader/Followers lets several threads share a Reactor's handle set in turn.
- [Proactor](../proactor/): with completion ports, the operating system does the leader's job of handing each completion to one thread.
- [Thread Pool](../thread-pool/): Leader/Followers is a thread pool in which the threads fetch their own work instead of taking it from a queue.
- [Producer-Consumer](../producer-consumer/): the shape Leader/Followers deliberately avoids.
- [Work Stealing](../work-stealing/): another way to cut queue contention, by giving each thread its own queue.
- [Monitor Object](../monitor-object/): the usual way to implement the promotion protocol with real threads.

## References and further reading

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> Chapter 5 covers Leader/Followers.
- Douglas C. Schmidt, Carlos O'Ryan, Michael Kircher, Irfan Pyarali, and Frank Buschmann, "Leader/Followers: A Design Pattern for Efficient Multi-threaded I/O Demultiplexing and Dispatching", Pattern Languages of Programs conference (PLoP), 2000. <https://www.dre.vanderbilt.edu/~schmidt/PDF/lf.pdf>
- Douglas C. Schmidt and Stephen D. Huston, *C++ Network Programming, Volume 2: Systematic Reuse with ACE and Frameworks*, Addison-Wesley, 2002.
- Dan Kegel, "The C10K problem". <http://www.kegel.com/c10k.html>
- Linux man-pages project, "epoll(7)". <https://man7.org/linux/man-pages/man7/epoll.7.html>
- Wikipedia, "Thundering herd problem". <https://en.wikipedia.org/wiki/Thundering_herd_problem>
