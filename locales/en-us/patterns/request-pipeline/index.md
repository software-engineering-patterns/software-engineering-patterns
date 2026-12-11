---
title: Request Pipeline
slug: request-pipeline
category: distributed-systems
kind: pattern
summary: Send several requests over one connection without waiting for each response, so that network round trips overlap instead of adding up.
aliases:
  - Pipelining
  - Pipelined requests
tags:
  - distributed-systems
  - networking
  - latency
  - throughput
related:
  - single-socket-channel
  - request-batch
  - singular-update-queue
  - request-waiting-list
  - correlation-identifier
  - backpressure
  - replicated-log
  - leader-and-followers
---

# Request Pipeline

## Summary

A request pipeline lets a client put the next request on the wire before the response to the previous one has arrived. Requests and responses still travel over one ordered connection, but the round trips overlap, so throughput is limited by bandwidth and server speed instead of by network latency. A cap on the number of requests in flight keeps the client from overwhelming the server.

## Also known as

Pipelining, pipelined requests. HTTP/1.1 calls the same idea [HTTP pipelining](https://en.wikipedia.org/wiki/HTTP_pipelining); Redis documents it as "pipelining".

## Intent

Improve throughput and reduce end-to-end latency on a connection with a long round-trip time by keeping several requests in flight at once, while preserving the order in which they were sent and bounding how much unacknowledged work can pile up.

## Problem

Picture a replicated order database. The leader appends every accepted order to its [Write-Ahead Log](../write-ahead-log/) and then sends the new entries to each follower. The simplest replication loop sends one batch of entries, waits for the follower to acknowledge it, and only then sends the next.

The leader and one follower sit in different availability zones with a 2 millisecond [round-trip time](https://en.wikipedia.org/wiki/Round-trip_delay). The follower takes about 0.2 milliseconds to append a batch to its own log. With strict request and response, the leader can send at most 500 batches per second to that follower, and the connection spends roughly 90% of its time idle, waiting for packets to cross the network. Under a burst of orders, entries queue up on the leader, commit latency climbs, and nobody can find a bottleneck in CPU, disk, or bandwidth. The bottleneck is the waiting.

Opening more connections would hide the latency, but the follower must apply entries in log order. Several connections would deliver them out of order and force the follower to reorder, buffer, and detect gaps. What you want is to keep one ordered connection (a [Single Socket Channel](../single-socket-channel/)) and stop waiting after every send.

## Context and forces

- **Latency dominates.** When the round-trip time is much larger than the time the server spends on each request, the connection is mostly idle under strict request and response.
- **Order matters.** Replication, log shipping, and many stateful protocols need requests processed in the order they were issued. A single connection gives you that order for free.
- **The server has finite memory.** Every request in flight occupies buffers on both sides. Unlimited pipelining turns a slow server into a memory problem.
- **Failures are harder to attribute.** When ten requests are in flight and the connection drops, the client must decide which of them took effect.
- **Head-of-line blocking.** On an ordered connection, one slow request delays every response behind it. See [head-of-line blocking](https://en.wikipedia.org/wiki/Head-of-line_blocking).
- **Simplicity of the calling code.** Callers want to write `await send(request)` and not reason about windows and sequence numbers.

## Solution

Separate sending from receiving. The client writes requests to the connection as soon as they are ready, as long as the number of unanswered requests stays below a limit, the **maximum in-flight requests**. A separate reader consumes responses as they arrive and completes the matching pending request. When the limit is reached, new requests wait in a local queue until a response frees a slot.

The participants are:

- **Caller**: code that issues requests and awaits their results.
- **Pipelined client**: owns the connection, the in-flight table, and the waiting queue. It assigns each request a [Correlation Identifier](../correlation-identifier/) so responses can be matched even if the protocol allows them out of order.
- **Sender**: writes requests to the connection while the in-flight count is below the limit.
- **Receiver**: reads responses, matches each to its pending request, completes it, and releases a slot.
- **Server**: processes requests from the connection in arrival order and writes responses in the same order. On the server side, a [Singular Update Queue](../singular-update-queue/) is a natural fit, because it processes requests one at a time in order.

The in-flight limit is a sliding window, the same idea TCP uses for its congestion window. Set it to roughly the number of requests the server can finish during one round trip. By [Little's law](https://en.wikipedia.org/wiki/Little%27s_law), throughput equals the number of requests in flight divided by the time each spends in the system, so a window of 10 over a 2 millisecond round trip allows up to 5,000 requests per second, compared with 500 without pipelining.

## Structure

```mermaid
sequenceDiagram
    participant C as Pipelined client
    participant S as Server
    C->>S: request 1
    C->>S: request 2
    C->>S: request 3
    Note over C: window of 3 is full, request 4 waits locally
    S-->>C: response 1
    C->>S: request 4
    S-->>C: response 2
    S-->>C: response 3
    S-->>C: response 4
```

The client sends three requests back to back. When the window fills, request 4 waits in the client's queue. As soon as response 1 arrives, a slot opens and request 4 goes out, while responses 2 and 3 are still crossing the network. The server never sees more than three unanswered requests from this client, and it handles them in the order they arrived.

## Example

The client below works over any ordered, framed transport (a TCP socket with length-prefixed frames, a WebSocket, or a test double). It tags each request with a correlation ID, keeps at most `maxInFlight` requests outstanding, queues the rest, and fails everything pending when the connection closes.

```typescript
export interface Frame {
  correlationId: number;
  payload: unknown;
}

export interface FramedTransport {
  send(frame: Frame): void;
  onFrame(handler: (frame: Frame) => void): void;
  onClose(handler: (reason: Error) => void): void;
}

interface Pending {
  resolve: (payload: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface Queued {
  payload: unknown;
  resolve: (payload: unknown) => void;
  reject: (error: Error) => void;
}

export class PipelinedClient {
  private nextId = 1;
  private readonly inFlight = new Map<number, Pending>();
  private readonly waiting: Queued[] = [];
  private closedWith: Error | undefined;

  constructor(
    private readonly transport: FramedTransport,
    private readonly maxInFlight = 16,
    private readonly maxQueued = 1_000,
    private readonly timeoutMs = 5_000,
  ) {
    transport.onFrame((frame) => this.handleResponse(frame));
    transport.onClose((reason) => this.failAll(reason));
  }

  request<T>(payload: unknown): Promise<T> {
    if (this.closedWith) return Promise.reject(this.closedWith);
    if (this.waiting.length >= this.maxQueued) {
      return Promise.reject(new Error("pipeline queue full; slow down"));
    }
    return new Promise<T>((resolve, reject) => {
      this.waiting.push({ payload, resolve: resolve as (p: unknown) => void, reject });
      this.drain();
    });
  }

  get outstanding(): number {
    return this.inFlight.size;
  }

  private drain(): void {
    while (this.inFlight.size < this.maxInFlight && this.waiting.length > 0) {
      const next = this.waiting.shift()!;
      const correlationId = this.nextId++;
      const timer = setTimeout(
        () => this.failAll(new Error(`request ${correlationId} timed out`)),
        this.timeoutMs,
      );
      this.inFlight.set(correlationId, { resolve: next.resolve, reject: next.reject, timer });
      this.transport.send({ correlationId, payload: next.payload });
    }
  }

  private handleResponse(frame: Frame): void {
    const pending = this.inFlight.get(frame.correlationId);
    if (!pending) return; // late response after a timeout; ignore
    this.inFlight.delete(frame.correlationId);
    clearTimeout(pending.timer);
    pending.resolve(frame.payload);
    this.drain();
  }

  // On an ordered channel, one lost response means the stream is unreliable:
  // fail everything and let the caller reconnect and resend.
  private failAll(reason: Error): void {
    this.closedWith = reason;
    for (const pending of this.inFlight.values()) {
      clearTimeout(pending.timer);
      pending.reject(reason);
    }
    this.inFlight.clear();
    for (const queued of this.waiting.splice(0)) queued.reject(reason);
  }
}
```

Here a leader replicates order log entries to one follower. It no longer waits for each acknowledgment before sending the next batch, yet entries still arrive in log order because they share one connection.

```typescript
interface LogEntry { index: number; term: number; command: { type: "PlaceOrder"; orderId: string } }
interface AppendRequest { kind: "append"; leaderTerm: number; entries: LogEntry[] }
interface AppendResponse { success: boolean; matchIndex: number }

class FollowerReplicator {
  private matchIndex = 0;

  constructor(private readonly client: PipelinedClient, private readonly term: number) {}

  async replicate(entries: LogEntry[]): Promise<void> {
    const response = await this.client.request<AppendResponse>({
      kind: "append",
      leaderTerm: this.term,
      entries,
    } satisfies AppendRequest);
    if (!response.success) throw new Error(`follower rejected entries at ${entries[0]?.index}`);
    this.matchIndex = Math.max(this.matchIndex, response.matchIndex);
  }

  get acknowledgedUpTo(): number {
    return this.matchIndex;
  }
}

declare const transport: FramedTransport;
declare function nextEntriesFromLog(): AsyncIterable<LogEntry[]>;

const replicator = new FollowerReplicator(new PipelinedClient(transport, 8), 42);
const inFlight: Promise<void>[] = [];
for await (const batch of nextEntriesFromLog()) {
  inFlight.push(replicator.replicate(batch)); // do not await here: that would undo the pipeline
}
await Promise.all(inFlight);
console.log(`follower acknowledged up to index ${replicator.acknowledgedUpTo}`);
```

The loop deliberately does not await each call. The window of 8 in the client, not the loop, decides how many batches are outstanding. The `maxQueued` limit is the [Backpressure](../backpressure/) signal: when the follower falls far behind, `request` rejects and the leader can slow its intake or mark the follower as lagging.

## When to use

- The round-trip time between client and server is large compared with the server's processing time per request, as in cross-zone or cross-region links.
- Requests on one connection must be processed in order, so opening parallel connections would break correctness.
- A leader replicates a log to followers and wants high throughput without giving up ordering.
- A client issues many small, independent commands to a server that handles them quickly, such as a key-value store or cache.
- You already use a [Single Socket Channel](../single-socket-channel/) and want to stop it from sitting idle.

## When to not use

- Each request depends on the result of the previous one (read a value, then decide what to write). Nothing can be in flight until the answer arrives.
- The server does not guarantee in-order processing on a connection and the protocol has no correlation identifiers. Pipelining then produces mismatched responses.
- Requests have very different costs, so a slow one at the front would hold up many fast ones behind it. Use a multiplexed protocol with independent streams instead.
- Requests are not [idempotent](https://en.wikipedia.org/wiki/Idempotence) and you cannot tell after a connection failure which of them were applied.
- Round-trip times are tiny (same host, same rack) and the extra state is not worth it.
- You need fewer messages rather than fewer waits. Combining requests into one message is a [Request Batch](../request-batch/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Throughput no longer bounded by one request per round trip | More client state: in-flight table, waiting queue, timers |
| Keeps request order on one connection | Head-of-line blocking: a slow response delays every response behind it |
| Works with existing request and response protocols when the server processes in order | After a connection failure, the outcome of several in-flight requests is unknown |
| A tunable window gives natural flow control | A window that is too large wastes server memory and lengthens recovery |
| Combines well with batching for even higher throughput | Error handling is coarser: one lost response usually fails the whole pipeline |

The central tension is between throughput and blast radius. A larger window keeps the link busier and absorbs more latency, but it also means more requests are in limbo when something goes wrong, more memory sits in buffers, and a single slow request stalls more work behind it. Start with a window near the bandwidth-delay product of your link expressed in requests, measure, and lower it if tail latency grows. Make retried requests safe with idempotent handlers or sequence numbers, so that "resend everything after the last acknowledged one" is always a correct recovery.

## Implementation notes

- **Request Pipeline versus Request Batch.** A [Request Batch](../request-batch/) packs many requests into one network message, cutting per-message overhead. A pipeline sends separate messages without waiting between them, cutting idle time. They are complementary: Kafka producers batch records per partition and also keep several batches in flight per connection.
- **Request Pipeline versus Request Coalescing.** [Request Coalescing](../request-coalescing/) merges identical concurrent requests into one. Pipelining keeps every request distinct.
- **Ordering on retry.** If the client retries a failed request while later ones have already succeeded, order is lost. Kafka addresses this by bounding `max.in.flight.requests.per.connection` and, with the idempotent producer enabled, using per-partition sequence numbers so the broker can reject duplicates and out-of-order writes.
- **Failure handling.** On an ordered channel, the simplest correct behavior is the one in the example: when any request times out, treat the connection as broken, fail all in-flight requests, reconnect, and resend from the last acknowledged position.
- **Server side.** The server must read the next request while the previous response is still being written, and it must answer in order. Pair it with a [Singular Update Queue](../singular-update-queue/) for state changes, and with a [Request Waiting List](../request-waiting-list/) when responses depend on other nodes.
- **Testing.** Use an in-memory transport that delays responses by a controllable amount. Assert that no more than `maxInFlight` frames are ever outstanding, that responses resolve the right promises, and that closing the transport rejects every pending and queued call.

## Known uses

- HTTP/1.1 defined pipelining (RFC 9112 keeps the rule that responses come back in request order). Browsers mostly disabled it because of head-of-line blocking and buggy proxies, and HTTP/2 replaced it with multiplexed streams.
- Redis clients support pipelining, sending many commands before reading replies.
- Apache Kafka producers keep up to `max.in.flight.requests.per.connection` unacknowledged requests per broker connection.
- Raft implementations such as etcd's pipeline AppendEntries messages to followers, and the Raft dissertation describes pipelining as an optimization.
- Apache ZooKeeper's leader streams proposals to followers over a single connection per follower without waiting for each acknowledgment.

## Related patterns

- [Single Socket Channel](../single-socket-channel/): provides the ordered connection the pipeline runs on.
- [Request Batch](../request-batch/): groups requests into one message; pipelining overlaps separate messages. Often used together.
- [Singular Update Queue](../singular-update-queue/): processes pipelined requests on the server one at a time, in order.
- [Request Waiting List](../request-waiting-list/): lets a server hold a pipelined request until other nodes respond, without blocking the connection reader.
- [Correlation Identifier](../correlation-identifier/): matches responses to requests when more than one is outstanding.
- [Backpressure](../backpressure/): the window and queue limits are a backpressure mechanism.
- [Replicated Log](../replicated-log/) and [Leader and Followers](../leader-and-followers/): the most common setting for pipelined replication.

## References and further reading

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, "Request Pipeline", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/request-pipeline.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. <https://dataintensive.net/>
- Diego Ongaro and John Ousterhout, "In Search of an Understandable Consensus Algorithm", USENIX Annual Technical Conference, 2014. <https://raft.github.io/raft.pdf>
- R. Fielding, M. Nottingham, and J. Reschke (editors), RFC 9112, "HTTP/1.1", IETF, 2022. <https://www.rfc-editor.org/rfc/rfc9112>
- Redis documentation, "Redis pipelining". <https://redis.io/docs/latest/develop/using-commands/pipelining/>
- Apache Kafka documentation, producer configuration (`max.in.flight.requests.per.connection`, `enable.idempotence`). <https://kafka.apache.org/documentation/>
- Wikipedia, "HTTP pipelining". <https://en.wikipedia.org/wiki/HTTP_pipelining>
