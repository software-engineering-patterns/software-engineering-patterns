---
title: Request Waiting List
slug: request-waiting-list
category: distributed-systems
kind: pattern
summary: Park a client request together with the condition it is waiting for, and complete it later when responses from other nodes satisfy that condition or a timeout expires.
aliases:
  - Purgatory
  - Pending request table
tags:
  - distributed-systems
  - replication
  - asynchronous-processing
  - consensus
related:
  - quorum
  - high-water-mark
  - replicated-log
  - leader-and-followers
  - singular-update-queue
  - request-pipeline
  - correlation-identifier
  - timeout
---

# Request Waiting List

## Summary

A request waiting list holds client requests that cannot be answered yet because the answer depends on other nodes. Each entry records the key it waits for, the callback that answers the client, and a deadline. When follower acknowledgments or other events arrive, the server checks which entries are now satisfied and completes them; a periodic sweep fails the ones that waited too long. The server thread that handled the request never blocks.

## Also known as

Purgatory (the name Apache Kafka uses), pending request table, delayed operations.

## Intent

Let a server respond to a client only after enough other nodes have acted on the request, without tying up a thread or the update queue while it waits, and without losing track of requests that will never be satisfied.

## Problem

A three-node cluster stores customer orders. Writes go to the leader, which appends them to its log and replicates them to two followers. An order is safe, and may be acknowledged, only once a majority ([Quorum](../quorum/)) of nodes has it. So the leader must hold each client's response until at least one follower has confirmed the entry.

The first implementation does the obvious thing. The request handler appends the entry, sends it to the followers, and waits for acknowledgments before replying. On a thread-per-request server, every write now holds a thread for a full replication round trip, and under load the thread pool runs dry. On an event loop or a [Singular Update Queue](../singular-update-queue/), it is worse: while the handler awaits followers, the queue cannot apply the next write, so throughput collapses to one write per round trip and pipelining becomes pointless.

There is a second problem. Followers acknowledge positions in the log, not individual client requests. One acknowledgment that says "I have everything up to index 1,042" satisfies every client whose entry is at or below that index, perhaps hundreds of them. And a follower that has crashed will never acknowledge anything, so the leader needs a way to stop waiting.

## Context and forces

- **Responses depend on other nodes.** The server cannot answer until a quorum has replicated a write, or until data reaches some position.
- **Threads and queues are precious.** Blocking a thread or the single update worker per pending request destroys throughput.
- **One event can satisfy many requests.** Acknowledgments are cumulative, so completion logic must sweep by key, not look up one request.
- **Some requests never complete.** Nodes crash and partitions happen. Every pending request needs a deadline.
- **Clients may retry.** A timed-out client may resend, so the underlying write must be safe to apply twice or deduplicated.
- **Leadership can change.** A leader that steps down must fail its pending requests, because it can no longer satisfy them.

## Solution

Split request handling into two phases. In the first phase, the server does its local work (append to the log, send to followers) and then, instead of waiting, adds an entry to the waiting list and returns. In the second phase, which runs whenever a relevant event arrives, the server asks the waiting list to complete every entry whose condition now holds.

The participants are:

- **Waiting list**: a collection of pending entries, keyed by what they wait for, such as a log index.
- **Entry**: the key, a callback or promise to complete the client's request, the time it was created, and its deadline.
- **Completion condition**: decides whether an entry can complete. For quorum writes, it is "the quorum-acknowledged index (the [High-Water Mark](../high-water-mark/)) has reached my index".
- **Event source**: follower acknowledgments, replication progress, or new data arriving.
- **Expiry sweeper**: periodically fails entries whose deadline has passed, so the list cannot grow without bound.

Because entries are keyed by an ordered value such as a log index, completion is a sweep: remove every entry with a key at or below the new high-water mark. The client's connection, or the [Correlation Identifier](../correlation-identifier/) on a [Request Pipeline](../request-pipeline/), tells the callback where to send the response.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant L as Leader
    participant W as Waiting list
    participant F1 as Follower 1
    participant F2 as Follower 2
    C->>L: write order (entry at index 7)
    L->>L: append to local log
    L->>F1: replicate up to 7
    L->>F2: replicate up to 7
    L->>W: park request, key 7, deadline now + 2 s
    Note over L: handler returns, leader serves other requests
    F1-->>L: acknowledged up to 7
    L->>L: quorum index advances to 7
    L->>W: complete all keys up to 7
    W-->>C: write acknowledged
```

The leader does its local work and parks the request. When Follower 1's acknowledgment arrives, the leader recomputes the index that a majority holds. Two of three nodes now have index 7, so the leader asks the waiting list to complete everything at or below 7, which answers this client and any others parked at lower indexes. Follower 2's acknowledgment, when it comes, has nothing left to complete.

## Example

The waiting list below is keyed by log index. It completes entries in index order, fails expired ones from a timer, and can fail everything at once when the node loses leadership.

```typescript
export class RequestTimeoutError extends Error {
  constructor(public readonly key: number) {
    super(`request waiting for index ${key} timed out`);
    this.name = "RequestTimeoutError";
  }
}

interface WaitingEntry<T> {
  key: number;
  deadline: number;
  resolve: (value: T) => void;
  reject: (error: Error) => void;
}

export class RequestWaitingList<T> {
  // Sorted by key; appends are usually in key order because log indexes grow.
  private entries: WaitingEntry<T>[] = [];
  private readonly sweeper: ReturnType<typeof setInterval>;

  constructor(
    private readonly timeoutMs: number,
    sweepIntervalMs = 100,
    private readonly now: () => number = Date.now,
  ) {
    this.sweeper = setInterval(() => this.expire(), sweepIntervalMs);
  }

  wait(key: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const entry = { key, deadline: this.now() + this.timeoutMs, resolve, reject };
      const last = this.entries.at(-1);
      if (!last || last.key <= key) {
        this.entries.push(entry);
      } else {
        const at = this.entries.findIndex((e) => e.key > key);
        this.entries.splice(at, 0, entry);
      }
    });
  }

  completeUpTo(key: number, valueFor: (entryKey: number) => T): number {
    let count = 0;
    while (this.entries.length > 0 && this.entries[0]!.key <= key) {
      const entry = this.entries.shift()!;
      entry.resolve(valueFor(entry.key));
      count++;
    }
    return count;
  }

  failAll(reason: Error): void {
    for (const entry of this.entries.splice(0)) entry.reject(reason);
  }

  get size(): number {
    return this.entries.length;
  }

  close(reason = new Error("waiting list closed")): void {
    clearInterval(this.sweeper);
    this.failAll(reason);
  }

  private expire(): void {
    const now = this.now();
    const kept: WaitingEntry<T>[] = [];
    for (const entry of this.entries) {
      if (entry.deadline <= now) entry.reject(new RequestTimeoutError(entry.key));
      else kept.push(entry);
    }
    this.entries = kept;
  }
}
```

The leader uses it to acknowledge order writes only when a majority of the cluster has them.

```typescript
interface PlaceOrder { orderId: string; customerId: string; totalCents: number }
interface WriteAck { orderId: string; logIndex: number }

interface ReplicatedLog {
  append(command: PlaceOrder): number; // returns the new entry's index
  replicateToFollowers(): void;        // sends new entries, does not wait
}

export class OrderLeader {
  private readonly matchIndex = new Map<string, number>(); // follower id -> acknowledged index
  private readonly pending = new RequestWaitingList<number>(2_000);
  private highWaterMark = 0;

  constructor(
    private readonly log: ReplicatedLog,
    private readonly followerIds: string[],
  ) {}

  async placeOrder(command: PlaceOrder): Promise<WriteAck> {
    const index = this.log.append(command);
    this.log.replicateToFollowers();
    const committedIndex = await this.pending.wait(index); // parked, not blocking
    return { orderId: command.orderId, logIndex: committedIndex };
  }

  // Called by the network layer when a follower acknowledges replication.
  onFollowerAck(followerId: string, acknowledgedIndex: number, leaderLastIndex: number): void {
    this.matchIndex.set(followerId, Math.max(this.matchIndex.get(followerId) ?? 0, acknowledgedIndex));
    const indexes = [leaderLastIndex, ...this.followerIds.map((id) => this.matchIndex.get(id) ?? 0)]
      .sort((a, b) => b - a);
    const quorumIndex = indexes[Math.floor(indexes.length / 2)]!;
    if (quorumIndex > this.highWaterMark) {
      this.highWaterMark = quorumIndex;
      this.pending.completeUpTo(quorumIndex, (entryIndex) => entryIndex);
    }
  }

  stepDown(): void {
    this.pending.failAll(new Error("no longer leader; retry against the new leader"));
  }
}
```

With three nodes, the sorted list holds three indexes and the middle one is the highest index that at least two nodes have. When it moves forward, every parked write at or below it completes at once. A write whose followers never answer fails with `RequestTimeoutError` after two seconds; the client can retry with the same order ID, which the order handler should deduplicate.

## When to use

- A leader must acknowledge writes only after a quorum of followers has replicated them.
- A request must wait until data reaches some position, as in a long-polling fetch that returns when new records arrive or a minimum amount accumulates.
- A server coordinates a request across several other nodes and must collect their replies before answering, without blocking a thread.
- The server uses a [Singular Update Queue](../singular-update-queue/) or an event loop, where waiting inside the handler would stall all other work.
- Completion is triggered by cumulative events (an index or offset advancing) that can satisfy many requests at once.

## When to not use

- The server can answer from local state immediately. A waiting list only adds bookkeeping.
- Responses come from a single downstream call that your runtime can already await without blocking anything, and there is no cumulative completion. A plain promise with a [Timeout](../timeout/) is enough.
- The client, not the server, should do the waiting, for example for jobs that take minutes. Return a status URL instead, as in [Asynchronous Request-Reply](../asynchronous-request-reply/).
- You need to combine content from several replies into one message in a messaging system. That is an [Aggregator](../aggregator/) or [Scatter-Gather](../scatter-gather/), which work at the message level rather than inside a server.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Server threads and the update queue never block on other nodes | Extra state to manage: entries, deadlines, sweeper |
| One acknowledgment completes many requests efficiently | Timeouts are ambiguous: the write may still commit after the client gave up |
| Natural place to enforce deadlines and bound memory | Must fail all entries correctly on leadership change or shutdown |
| Works with pipelining, since requests complete independently of arrival | Sweeping by key needs an ordered structure; naive lists cost O(n) inserts |
| Makes pending work observable (size, age) for monitoring | Clients must be ready to retry, so writes must be idempotent |

The central tension is between responsiveness and certainty. The waiting list lets the server keep serving while it waits, and the deadline keeps clients from waiting forever, but a timeout does not mean "not written". It means "not confirmed in time". The entry may still reach a quorum a moment later. Design for that ambiguity: give each write an idempotent identity, let clients retry safely, and document that a timeout means "unknown outcome", not "failure".

## Implementation notes

- **Key choice.** For quorum writes, key by log index and complete with the [High-Water Mark](../high-water-mark/). For read-after-write or fetch requests, key by offset. For multi-node reads, key by request ID and count replies per entry.
- **Data structure.** Log indexes grow, so appends are usually at the end and completion removes from the front, which a deque handles in constant time. For arbitrary keys, use a sorted map or a priority queue. Kafka uses hierarchical timing wheels to manage millions of delayed operations cheaply.
- **Expiry.** Sweep periodically rather than creating a timer per entry when the list is large. Report age and size as metrics; a growing list is often the first sign that a follower is lagging.
- **Leadership changes.** When a leader steps down, fail every pending entry with an error that tells the client to retry against the new leader, as the example's `stepDown` does. A [Generation Clock](../generation-clock/) helps detect that the node is no longer leader.
- **Ordering of responses.** On a pipelined connection, responses may need to go out in request order. If entries complete out of order, buffer responses per connection until earlier ones complete.
- **Testing.** Inject a clock. Assert that acknowledgments complete exactly the right entries, that expired entries reject, and that `failAll` leaves the list empty.

## Known uses

- Apache Kafka brokers park produce requests with `acks=all` and fetch requests with a minimum byte count in "purgatory" until they can be satisfied or time out.
- Raft-based systems such as etcd hold client proposals until the corresponding entry commits, then respond.
- Apache ZooKeeper's leader responds to a client write only after a quorum of followers acknowledges the proposal.

## Related patterns

- [Quorum](../quorum/): defines how many acknowledgments complete a request.
- [High-Water Mark](../high-water-mark/): the index that, when it advances, completes waiting writes.
- [Replicated Log](../replicated-log/) and [Leader and Followers](../leader-and-followers/): the usual setting for waiting on replication.
- [Singular Update Queue](../singular-update-queue/): keeps processing while requests wait in the list.
- [Request Pipeline](../request-pipeline/): many requests per connection, each completed by the waiting list when ready.
- [Correlation Identifier](../correlation-identifier/): routes the eventual response to the right caller.
- [Timeout](../timeout/): every waiting entry needs one.

## References and further reading

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, "Request Waiting List", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/request-waiting-list.html>
- Yasuhiro Matsuda, "Apache Kafka, Purgatory, and Hierarchical Timing Wheels", Confluent blog, 2015. <https://www.confluent.io/blog/apache-kafka-purgatory-hierarchical-timing-wheels/>
- Diego Ongaro and John Ousterhout, "In Search of an Understandable Consensus Algorithm", USENIX Annual Technical Conference, 2014. <https://raft.github.io/raft.pdf>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. <https://dataintensive.net/>
- Apache Kafka documentation, producer `acks` and consumer `fetch.min.bytes` configuration. <https://kafka.apache.org/documentation/>
- George Varghese and Tony Lauck, "Hashed and Hierarchical Timing Wheels: Data Structures for the Efficient Implementation of a Timer Facility", ACM Symposium on Operating Systems Principles, 1987.
- Wikipedia, "Quorum (distributed computing)". <https://en.wikipedia.org/wiki/Quorum_(distributed_computing)>
