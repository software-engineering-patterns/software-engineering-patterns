---
title: Single-Socket Channel
slug: single-socket-channel
category: distributed-systems
kind: pattern
summary: Send every request between two servers over one long-lived TCP connection so that requests arrive and are processed in the order they were sent.
aliases: []
tags:
  - distributed-systems
  - networking
  - ordering
  - replication
related:
  - request-pipeline
  - request-batch
  - singular-update-queue
  - leader-and-followers
  - replicated-log
  - heartbeat
  - connection-pool
  - idempotent-receiver
---

# Single-Socket Channel

## Summary

A Single-Socket Channel keeps all communication from one server to another on a single, long-lived [TCP](https://en.wikipedia.org/wiki/Transmission_Control_Protocol) connection. TCP already guarantees that bytes arrive in order, without gaps or duplicates, so as long as the receiver reads and handles requests from that connection one at a time, the requests are processed in exactly the order they were sent. You get ordering and retransmission from the transport for free, without building them yourself.

## Intent

Preserve the order of requests from a sender to a receiver, such as a leader replicating log entries to a follower, cheaply and reliably, by relying on TCP's in-order delivery on one connection instead of on application-level sequencing across many connections.

## Problem

A leader in a replicated metadata store sends append requests to each follower: entry 101, then 102, then 103. The first implementation uses a [Connection Pool](../connection-pool/) and an HTTP client, because that is how the team calls every other service. Under load, the pool hands out three different connections for the three requests. Entry 103 arrives on a fresh connection first, entry 101 is stuck behind a slow handshake, and entry 102 is retried after a reset. The follower sees 103, 102, 101.

The follower's consistency check rejects out-of-order appends, so the leader backs off and resends, and throughput collapses. Worse, a heartbeat that carries a new commit index can overtake the append it refers to. The team starts adding sequence numbers, reorder buffers, and gap detection on top of HTTP, which is a slow, buggy reimplementation of what TCP already does inside a single connection.

## Context and forces

- **Order matters.** Replication, state change notifications, and many protocols are only correct when processed in send order.
- **TCP gives order, but only per connection.** Two connections are two independent streams with no ordering between them.
- **Connections are expensive to open.** TCP and TLS handshakes add round trips, so you want to reuse connections anyway.
- **Connections fail.** When a connection breaks, some requests may have been processed and others not; the sender cannot tell which from TCP alone.
- **One slow request blocks the rest.** Strict ordering on one stream means [head-of-line blocking](https://en.wikipedia.org/wiki/Head-of-line_blocking).
- **Throughput still matters.** Waiting for each response before sending the next request wastes the connection.

## Solution

Between each pair of servers that need ordering, open exactly one connection and send every request on it. Do not hand requests to a general-purpose pool, and do not open a new connection per request.

On the sending side, the channel owns the socket. Callers enqueue requests; the channel writes them to the socket in enqueue order, framed so the receiver can find message boundaries (for example, a length prefix). Each request carries a correlation ID so responses can be matched to callers.

On the receiving side, each connection is read by one reader that handles requests strictly in order, typically by handing them to a [Singular Update Queue](../singular-update-queue/). Responses go back on the same connection, in the same order.

When the connection breaks, the channel fails every pending request, opens a new connection, and lets the protocol above decide what to resend. That protocol must tolerate duplicates, because a request may have been processed even though its response was lost. In a [Replicated Log](../replicated-log/), the follower's log index check does this naturally; elsewhere, an [Idempotent Receiver](../idempotent-receiver/) does.

The participants are:

- **Channel**: owns one socket per peer, frames and writes requests in order, matches responses, and handles reconnects.
- **Framing**: a length prefix or delimiter that turns TCP's byte stream into discrete messages.
- **Correlation IDs**: let responses find their callers, and make it possible to detect a lost or mismatched response.
- **Receiver loop**: reads frames from the connection and processes them sequentially.
- **Retry policy**: what the upper layer does with requests that failed when the connection broke.

## Structure

```mermaid
sequenceDiagram
    participant L as Leader channel
    participant S as TCP connection
    participant F as Follower reader
    participant Q as Singular update queue
    L->>S: frame #1 append(101)
    L->>S: frame #2 append(102)
    L->>S: frame #3 heartbeat(commit=102)
    S->>F: #1, #2, #3 in send order
    F->>Q: handle #1, then #2, then #3
    Q-->>F: results in order
    F-->>L: responses #1, #2, #3 on the same connection
```

The sender writes three frames without waiting for responses. TCP delivers them in order, and the follower processes them one at a time, so the heartbeat that advances the commit index can never be applied before the appends it covers.

## Example

The example is a client-side channel for Node.js using the built-in `net` module. It frames JSON messages with a 4-byte length prefix, preserves send order across a reconnect, and treats a timed-out request as a broken channel, because on an ordered stream a missing response means you can no longer trust what follows.

```typescript
import { createConnection, type Socket } from "node:net";

interface Frame<T = unknown> { id: number; type: string; body: T }

export class ChannelBrokenError extends Error {
  constructor(reason: string) {
    super(`channel broken: ${reason}`);
    this.name = "ChannelBrokenError";
  }
}

interface Pending {
  resolve: (body: unknown) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
}

export class SingleSocketChannel {
  private socket?: Socket;
  private connecting?: Promise<Socket>;
  private readonly pending = new Map<number, Pending>();
  private nextId = 1;
  private buffered = Buffer.alloc(0);

  constructor(
    private readonly host: string,
    private readonly port: number,
    private readonly requestTimeoutMs = 5_000,
  ) {}

  async send<Res>(type: string, body: unknown): Promise<Res> {
    // Ids are assigned before any await, so they reflect call order.
    const id = this.nextId++;
    const socket = await this.connect(); // awaiting one shared promise resumes callers in call order
    return new Promise<Res>((resolve, reject) => {
      const timer = setTimeout(() => this.break(`request ${id} timed out`), this.requestTimeoutMs);
      this.pending.set(id, { resolve: resolve as (b: unknown) => void, reject, timer });
      const payload = Buffer.from(JSON.stringify({ id, type, body } satisfies Frame));
      const header = Buffer.alloc(4);
      header.writeUInt32BE(payload.length);
      socket.write(Buffer.concat([header, payload]));
    });
  }

  close(): void {
    this.break("closed by caller");
  }

  private connect(): Promise<Socket> {
    if (this.socket && !this.socket.destroyed) return Promise.resolve(this.socket);
    this.connecting ??= new Promise<Socket>((resolve, reject) => {
      const socket = createConnection({ host: this.host, port: this.port });
      socket.setNoDelay(true); // small frames should not wait for Nagle's algorithm
      socket.setKeepAlive(true, 10_000);
      socket.once("connect", () => {
        this.socket = socket;
        this.connecting = undefined;
        resolve(socket);
      });
      socket.on("data", (chunk) => this.onData(chunk));
      socket.on("error", (err) => {
        this.connecting = undefined;
        reject(new ChannelBrokenError(err.message));
        this.break(err.message);
      });
      socket.on("close", () => this.break("connection closed"));
    });
    return this.connecting;
  }

  private onData(chunk: Buffer): void {
    this.buffered = Buffer.concat([this.buffered, chunk]);
    while (this.buffered.length >= 4) {
      const length = this.buffered.readUInt32BE(0);
      if (this.buffered.length < 4 + length) return;
      const frame = JSON.parse(this.buffered.subarray(4, 4 + length).toString("utf8")) as Frame;
      this.buffered = this.buffered.subarray(4 + length);
      const waiter = this.pending.get(frame.id);
      if (!waiter) continue; // late reply to a request we already failed
      clearTimeout(waiter.timer);
      this.pending.delete(frame.id);
      waiter.resolve(frame.body);
    }
  }

  // Fail everything in flight; the next send opens a fresh connection.
  private break(reason: string): void {
    const socket = this.socket;
    this.socket = undefined;
    this.buffered = Buffer.alloc(0);
    socket?.destroy();
    for (const [id, waiter] of this.pending) {
      clearTimeout(waiter.timer);
      waiter.reject(new ChannelBrokenError(reason));
      this.pending.delete(id);
    }
  }
}
```

A leader keeps one channel per follower for its whole term and sends appends and heartbeats through it. When the channel breaks, the leader does not guess what was applied; it lets the follower's reply to the next append tell it where to resume.

```typescript
interface AppendEntries { term: number; prevIndex: number; prevTerm: number; entries: unknown[]; leaderCommit: number }
interface AppendResult { term: number; success: boolean; matchIndex: number }

const followers = new Map([
  ["meta-2", new SingleSocketChannel("meta-2.internal", 7_400)],
  ["meta-3", new SingleSocketChannel("meta-3.internal", 7_400)],
]);

async function replicate(follower: string, request: AppendEntries): Promise<AppendResult | undefined> {
  try {
    return await followers.get(follower)!.send<AppendResult>("append", request);
  } catch (error) {
    if (error instanceof ChannelBrokenError) return undefined; // retry on the next heartbeat tick
    throw error;
  }
}
```

The receiving side is just as important. Each connection's frames must be processed one after another, for example by chaining handlers on a per-connection promise (`queue = queue.then(() => handle(frame))`) or by pushing them onto a single-threaded update queue. Handling frames from one connection concurrently would throw away the ordering the channel exists to provide.

## When to use

- A leader sends log entries, heartbeats, or state changes to followers, and processing them out of order would be wrong or wasteful.
- A client session needs its requests applied in the order it issued them, as with first-in, first-out ([FIFO](https://en.wikipedia.org/wiki/FIFO_(computing_and_electronics))) client order guarantees.
- Two servers exchange a steady stream of messages, so a persistent connection amortizes handshake costs.
- You want transport-level ordering and retransmission instead of maintaining sequence numbers and reorder buffers yourself.

## When to not use

- Requests are independent and order does not matter. A [Connection Pool](../connection-pool/) or several connections give more parallelism and avoid head-of-line blocking.
- One slow request must not delay others. Ordering on a single stream means every later request waits.
- Traffic is rare and bursty. Holding a connection open between every pair of servers in a large mesh costs file descriptors and keepalive traffic for little benefit.
- You need ordering across several senders. One socket orders one sender's requests; global order needs a [Replicated Log](../replicated-log/) or a broker.
- The path crosses proxies or load balancers that may route each request to a different backend or reuse connections across clients.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Ordering and retransmission come from TCP for free | Head-of-line blocking: one slow request delays all that follow |
| No per-request handshake; low latency for steady traffic | One connection may not use all available bandwidth or cores |
| Simple reasoning: send order equals processing order | After a break, the sender cannot tell which requests were processed |
| Natural fit for a single-threaded receiver | Connection failure detection depends on timeouts and keepalives |
| Fewer sockets than a pool per peer | A bug that processes frames concurrently silently breaks ordering |

The central tension is between ordering and parallelism. One connection, read sequentially, makes order trivial and cheap, but it serializes everything between two servers. Most systems keep the single channel and recover throughput by sending without waiting for each response ([Request Pipeline](../request-pipeline/)) and by packing many small requests into one frame ([Request Batch](../request-batch/)), rather than by spreading requests across connections and losing order.

## Implementation notes

- **Frame explicitly.** TCP is a byte stream, not a message stream. A length prefix is simplest; cap the maximum frame size so a corrupt length cannot exhaust memory.
- **Disable Nagle for small, latency-sensitive frames.** [Nagle's algorithm](https://en.wikipedia.org/wiki/Nagle%27s_algorithm) delays small writes; `setNoDelay(true)` turns it off.
- **Break the channel on timeout.** If one response is missing, everything after it is suspect. Closing the connection and starting fresh is simpler and safer than skipping ahead.
- **Make the protocol above idempotent.** Requests in flight during a break may or may not have been applied. Log indexes, sequence numbers, or idempotency keys let the receiver ignore repeats.
- **Use [Heartbeat](../heartbeat/) messages.** An idle TCP connection can be dead for minutes before the OS notices; application heartbeats on the same channel detect it quickly and keep middleboxes from dropping it.
- **Pair with backpressure.** Cap the number of pending requests so a slow receiver does not make the sender buffer unbounded data.
- **Multiplexed protocols are a different choice.** HTTP/2 and QUIC run many independent streams over one connection; ordering holds within a stream, not across streams, and QUIC avoids cross-stream head-of-line blocking on purpose.

## Known uses

- Apache ZooKeeper clients talk to a server over one TCP connection per session, which underpins ZooKeeper's FIFO client order guarantee.
- Apache Kafka producers keep one connection per broker; ordering per partition depends on limiting in-flight requests on that connection (`max.in.flight.requests.per.connection`) or enabling the idempotent producer.
- Raft implementations such as etcd send messages to each peer over long-lived streaming connections.
- Unmesh Joshi describes the pattern, with ZooKeeper and Kafka among its examples, in *Patterns of Distributed Systems*.

## Related patterns

- [Request Pipeline](../request-pipeline/): sends several requests on the channel without waiting for each response, recovering throughput.
- [Request Batch](../request-batch/): combines many small requests into one frame on the channel.
- [Singular Update Queue](../singular-update-queue/): processes requests from the channel one at a time on the receiver.
- [Leader and Followers](../leader-and-followers/): the most common setting, with one channel from the leader to each follower.
- [Replicated Log](../replicated-log/): relies on in-order delivery of appends and uses log indexes to recover after a break.
- [Heartbeat](../heartbeat/): sent on the same channel to detect dead connections and dead peers.
- [Connection Pool](../connection-pool/): the opposite choice, many interchangeable connections for independent requests with no ordering.
- [Idempotent Receiver](../idempotent-receiver/): makes resending after a broken channel safe.

## References and further reading

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Includes the Single-Socket Channel pattern. <https://martinfowler.com/articles/patterns-of-distributed-systems/single-socket-channel.html>
- Wesley Eddy (editor), "Transmission Control Protocol (TCP)", RFC 9293, IETF, 2022. <https://www.rfc-editor.org/rfc/rfc9293>
- Patrick Hunt, Mahadev Konar, Flavio P. Junqueira, and Benjamin Reed, "ZooKeeper: Wait-free Coordination for Internet-scale Systems", *USENIX Annual Technical Conference*, 2010. <https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems>
- Apache Kafka documentation, producer configuration. <https://kafka.apache.org/documentation/>
- Diego Ongaro and John Ousterhout, "In Search of an Understandable Consensus Algorithm", *USENIX Annual Technical Conference*, 2014. <https://raft.github.io/raft.pdf>
- Jana Iyengar and Martin Thomson (editors), "QUIC: A UDP-Based Multiplexed and Secure Transport", RFC 9000, IETF, 2021. <https://www.rfc-editor.org/rfc/rfc9000>
- Wikipedia, "Head-of-line blocking". <https://en.wikipedia.org/wiki/Head-of-line_blocking>
