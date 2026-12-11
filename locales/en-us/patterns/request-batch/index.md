---
title: Request Batch
slug: request-batch
category: distributed-systems
kind: pattern
summary: Combine many small requests into one network message so that per-message overhead is paid once per batch instead of once per request.
aliases:
  - Batching
  - Request batching
tags:
  - distributed-systems
  - networking
  - throughput
  - performance
related:
  - request-pipeline
  - single-socket-channel
  - singular-update-queue
  - write-ahead-log
  - request-coalescing
  - backpressure
  - replicated-log
---

# Request Batch

## Summary

A request batch collects several requests on the client and sends them to the server as one message. The server processes the whole batch and returns one response with an individual result for each request. Because network, serialization, and disk overheads are paid per message rather than per request, the same hardware handles far more requests per second, at the cost of a small, bounded delay while the batch fills.

## Also known as

Batching, request batching. Kafka calls the waiting time "linger"; databases call the storage-side version group commit.

## Intent

Raise throughput and lower per-request cost by sending many requests together, while bounding the extra latency each request may suffer while it waits for the batch to fill.

## Problem

An inventory service receives stock reservations from checkout. Each reservation is tiny: a SKU, a quantity, and an order ID, about 80 bytes of payload. The inventory service is a replicated cluster, and every write goes through its leader, which appends it to a [Write-Ahead Log](../write-ahead-log/), forces the log to disk, and replicates it.

During a flash sale, checkout sends 20,000 reservations per second. Each one becomes its own network message with its own headers, its own system call on both ends, its own serialization pass, and on the leader its own disk flush. A flush costs around a millisecond even on fast storage, so a leader that flushes per request tops out near 1,000 writes per second regardless of how small each write is. The network is also inefficient: TCP and framing overhead can be larger than the 80 bytes of payload. The cluster saturates at a fraction of what its disks and links could move, and adding more checkout instances only lengthens the queue.

None of the individual costs depend much on how much data is in the message. A flush of 64 KB costs about the same as a flush of 80 bytes. The waste is in paying those fixed costs thousands of times.

## Context and forces

- **Fixed per-message costs dominate.** Headers, system calls, context switches, acknowledgments, and disk flushes cost about the same whether the message carries one request or a hundred.
- **Latency budgets are real.** Waiting to fill a batch adds delay to every request in it. Callers will not accept unbounded waits.
- **Load is uneven.** Under heavy load, batches fill instantly. Under light load, a batch might never fill, so time must also trigger a send.
- **Partial failure.** One request in a batch can fail validation while the others succeed. Callers need individual outcomes.
- **Message size limits.** Servers, brokers, and proxies cap message size. A batch that grows without limit gets rejected.
- **Fairness and memory.** A client holding requests in a buffer must cap that buffer, or a slow server turns into client memory pressure.

## Solution

Put a batcher between callers and the connection. Callers submit individual requests and get a promise for their individual result. The batcher accumulates pending requests and flushes them as one message when either condition is met:

1. The batch reaches a size limit (a count, a byte size, or both).
2. The oldest request in the batch has waited for the **linger time**, a small configured delay such as 5 milliseconds.

The server unpacks the batch, processes every request (ideally applying them with one log append and one flush), and replies with a list of results in the same order or keyed by request ID. The batcher then completes each caller's promise with its own result or error.

The participants are:

- **Caller**: submits one request and awaits one result. It does not know batching happens.
- **Batcher**: buffers requests, decides when to flush, and maps results back to callers.
- **Batch message**: the wire format carrying many requests and, on the way back, many results.
- **Server**: processes the batch as a unit for efficiency, but reports success or failure per request.

The batch is a transport and efficiency concern, not a transaction. Unless your protocol says otherwise, the requests inside a batch are independent: some can fail while others succeed.

## Structure

```mermaid
sequenceDiagram
    participant A as Caller A
    participant B as Caller B
    participant C as Caller C
    participant Bt as Batcher
    participant S as Server
    A->>Bt: reserve SKU-1
    B->>Bt: reserve SKU-2
    C->>Bt: reserve SKU-3
    Note over Bt: size limit reached or linger time elapsed
    Bt->>S: batch [SKU-1, SKU-2, SKU-3]
    Note over S: one log append, one flush
    S-->>Bt: results [ok, out of stock, ok]
    Bt-->>A: ok
    Bt-->>B: out of stock
    Bt-->>C: ok
```

Three callers submit independently. The batcher holds their requests until one of the flush conditions fires, then sends a single message. The server writes all three to its log with one flush and returns three results. The batcher routes each result back to its caller.

## Example

This batcher flushes on count, on estimated size, or after a linger time, whichever comes first. It caps the number of buffered requests and reports individual results.

```typescript
export type BatchResult<R> = { ok: true; value: R } | { ok: false; error: string };

export interface BatcherOptions<Q, R> {
  maxBatchSize: number;   // requests per batch
  maxBatchBytes: number;  // estimated payload bytes per batch
  lingerMs: number;       // longest a request waits for company
  maxBuffered: number;    // backpressure limit
  sizeOf: (request: Q) => number;
  sendBatch: (requests: Q[]) => Promise<BatchResult<R>[]>;
}

interface Entry<Q, R> {
  request: Q;
  resolve: (value: R) => void;
  reject: (error: Error) => void;
}

export class RequestBatcher<Q, R> {
  private buffer: Entry<Q, R>[] = [];
  private bufferBytes = 0;
  private lingerTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly options: BatcherOptions<Q, R>) {}

  submit(request: Q): Promise<R> {
    if (this.buffer.length >= this.options.maxBuffered) {
      return Promise.reject(new Error("batcher full; retry later"));
    }
    return new Promise<R>((resolve, reject) => {
      this.buffer.push({ request, resolve, reject });
      this.bufferBytes += this.options.sizeOf(request);

      if (
        this.buffer.length >= this.options.maxBatchSize ||
        this.bufferBytes >= this.options.maxBatchBytes
      ) {
        this.flush();
      } else if (this.lingerTimer === undefined) {
        this.lingerTimer = setTimeout(() => this.flush(), this.options.lingerMs);
      }
    });
  }

  flush(): void {
    if (this.lingerTimer !== undefined) {
      clearTimeout(this.lingerTimer);
      this.lingerTimer = undefined;
    }
    if (this.buffer.length === 0) return;

    const batch = this.buffer.splice(0, this.options.maxBatchSize);
    this.bufferBytes = this.buffer.reduce((sum, e) => sum + this.options.sizeOf(e.request), 0);
    if (this.buffer.length > 0) {
      this.lingerTimer = setTimeout(() => this.flush(), this.options.lingerMs);
    }

    this.options
      .sendBatch(batch.map((e) => e.request))
      .then((results) => {
        if (results.length !== batch.length) {
          throw new Error(`expected ${batch.length} results, got ${results.length}`);
        }
        results.forEach((result, i) => {
          const entry = batch[i]!;
          if (result.ok) entry.resolve(result.value);
          else entry.reject(new Error(result.error));
        });
      })
      .catch((error: unknown) => {
        const reason = error instanceof Error ? error : new Error(String(error));
        for (const entry of batch) entry.reject(reason);
      });
  }
}
```

Checkout code reserves stock one order at a time and never sees the batch.

```typescript
interface Reservation { orderId: string; sku: string; quantity: number }
interface ReservationConfirmed { reservationId: string; expiresAt: string }

const reservations = new RequestBatcher<Reservation, ReservationConfirmed>({
  maxBatchSize: 200,
  maxBatchBytes: 64 * 1024,
  lingerMs: 5,
  maxBuffered: 10_000,
  sizeOf: (r) => r.orderId.length + r.sku.length + 16,
  sendBatch: async (requests) => {
    const response = await fetch("https://inventory.internal/v1/reservations:batch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ requests }),
      signal: AbortSignal.timeout(2_000),
    });
    if (!response.ok) throw new Error(`inventory returned ${response.status}`);
    const body = (await response.json()) as { results: BatchResult<ReservationConfirmed>[] };
    return body.results;
  },
});

export async function reserveStock(orderId: string, sku: string, quantity: number) {
  try {
    const confirmed = await reservations.submit({ orderId, sku, quantity });
    return { status: "reserved" as const, reservationId: confirmed.reservationId };
  } catch (error) {
    return { status: "failed" as const, reason: (error as Error).message };
  }
}
```

On the server, the matching handler validates each reservation, appends every valid one to the log in a single write, flushes once, and builds the result list in request order. A reservation for an unknown SKU fails alone; the other 199 in the batch succeed.

## When to use

- Requests are small and numerous, and fixed per-message costs (network round trips, system calls, disk flushes) dominate their processing cost.
- The server can process a group of requests more cheaply than the same requests one at a time, for example with one log append and one flush.
- Callers can tolerate a few milliseconds of extra latency in exchange for much higher throughput.
- You replicate a log and want to ship many entries per replication message.
- A client makes many independent lookups that the server can answer with one query, such as loading 50 product records by ID.

## When to not use

- Latency matters more than throughput and traffic is light, so batches rarely fill and every request pays the full linger time.
- Requests are large already. Batching big payloads mostly adds memory pressure and makes one failure affect more work.
- The server processes each request independently with no shared cost to amortize; batching then only adds a wait.
- Callers need requests in one batch to succeed or fail together. That is a transaction; use a protocol that offers one rather than assuming a batch is atomic.
- The goal is to remove duplicate identical requests. That is [Request Coalescing](../request-coalescing/).
- The goal is to stop waiting for responses between requests. That is a [Request Pipeline](../request-pipeline/), which you can combine with batching.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Much higher throughput for small requests | Adds up to one linger time of latency per request |
| Fewer messages, system calls, and disk flushes | More complex client: buffering, timers, result routing |
| Better compression and serialization efficiency on larger payloads | One transport failure fails every request in the batch |
| Server can optimize bulk work (single flush, bulk query) | Per-request error reporting needs a richer wire format |
| Natural point for backpressure through the buffer limit | Large batches increase memory use and tail latency |

The central tension is latency against throughput. A longer linger and larger batches amortize more overhead but make every request wait longer and put more work at risk when a batch fails. A zero linger time gives the lowest latency under light load and still batches naturally under heavy load, because requests that arrive while a previous batch is in flight accumulate on their own. Many systems use exactly that adaptive behavior: send immediately when idle, batch automatically when busy. Tune the linger time against your latency budget, not against peak throughput alone.

## Implementation notes

- **Flush on whichever comes first.** Count, bytes, and time limits all matter. Count alone stalls under light load; time alone produces oversized batches under heavy load.
- **Adaptive batching.** Instead of a fixed linger, let requests accumulate only while a previous batch is in flight. This is how many log replicators work: the next batch is everything that arrived since the last one was sent.
- **Per-request results.** Return a result per request, either positionally or keyed by a [Correlation Identifier](../correlation-identifier/). Never collapse a batch into one success or failure flag unless the batch is genuinely atomic.
- **Retries.** If the whole batch fails in transport, retrying it can apply some requests twice. Make server handlers [idempotent](https://en.wikipedia.org/wiki/Idempotence), for example with an [Idempotency Key](../idempotency-key/) per request.
- **Group commit on the server.** The server-side counterpart batches log writes from many connections into one flush. A [Singular Update Queue](../singular-update-queue/) makes this easy: drain everything queued, write it, flush once, then complete all the waiting requests.
- **Relation to Nagle's algorithm.** TCP's [Nagle's algorithm](https://en.wikipedia.org/wiki/Nagle%27s_algorithm) batches small writes at the byte level. Application-level batching is usually better because it knows request boundaries, and many systems disable Nagle so that their own batching decisions are not delayed further.
- **Testing.** Inject `sendBatch` and a fake timer. Assert that batches flush at the size limit, that a lone request flushes after the linger time, and that a failed transport rejects every caller in the batch.

## Known uses

- Apache Kafka producers group records per partition, controlled by `batch.size` and `linger.ms`.
- PostgreSQL offers `commit_delay` and `commit_siblings` to group commits from concurrent transactions into fewer WAL flushes.
- The DataLoader library for GraphQL servers collects individual key loads issued in the same tick and calls a batch loading function once.
- Raft and ZooKeeper implementations send many log entries per replication message.
- Many cloud APIs expose batch endpoints. Amazon SQS `SendMessageBatch` reports success or failure per entry, and Amazon DynamoDB `BatchWriteItem` returns the items it could not process so the caller can retry them.

## Related patterns

- [Request Pipeline](../request-pipeline/): overlaps round trips instead of merging messages; the two combine well.
- [Single Socket Channel](../single-socket-channel/): the ordered connection batches usually travel over.
- [Singular Update Queue](../singular-update-queue/): lets the server drain and apply many requests with one log write.
- [Write-Ahead Log](../write-ahead-log/): where batching saves the most, by sharing one flush across many entries.
- [Request Coalescing](../request-coalescing/): merges duplicate requests; batching keeps every request distinct.
- [Backpressure](../backpressure/): the buffer limit is how a batcher pushes back on callers.
- [Replicated Log](../replicated-log/): leaders batch entries into replication messages.

## References and further reading

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, "Request Batch", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/request-batch.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. <https://dataintensive.net/>
- Apache Kafka documentation, producer configuration (`batch.size`, `linger.ms`). <https://kafka.apache.org/documentation/>
- PostgreSQL documentation, "WAL Configuration". <https://www.postgresql.org/docs/current/wal-configuration.html>
- GraphQL Foundation, DataLoader. <https://github.com/graphql/dataloader>
- Martin Thompson, "Smart Batching", Mechanical Sympathy blog, 2011.
- Wikipedia, "Nagle's algorithm". <https://en.wikipedia.org/wiki/Nagle%27s_algorithm>
