---
title: Batch Request
slug: batch-request
category: api-design
kind: pattern
summary: Let a client send many operations of the same kind in one API call and get back one result per operation.
aliases:
  - Batch Operation
  - Bulk Request
  - Request Bundle
tags:
  - http
  - rest
  - performance
  - latency
related:
  - request-batch
  - gateway-aggregation
  - chatty-i-o
  - idempotency-key
  - long-running-operation
  - problem-details
  - rate-limiting
---

# Batch Request

## Summary

A batch request lets a client ask an API to perform many operations of the same kind, such as fetching 50 orders or adjusting 200 stock levels, in a single call. The server processes the items, either all-or-nothing or independently, and returns one result per item in a predictable order. You trade a simple one-call-per-resource interface for far fewer round trips and a clear contract for partial success.

## Also known as

Batch Operation, Bulk Request, and Request Bundle (the name used by Zimmermann and colleagues in *Patterns for API Design*). Google's API Improvement Proposals call the individual methods `BatchGet`, `BatchCreate`, `BatchUpdate`, and `BatchDelete`.

## Intent

Reduce the number of network round trips a client needs to act on many resources, while keeping per-item outcomes explicit and the semantics of failure (atomic or partial) part of the contract rather than an accident.

## Problem

A warehouse management app syncs stock counts with an inventory API after every cycle count. A typical count touches 300 SKUs (stock keeping units). The API offers `PATCH /v1/stock-levels/{sku}`, so the app makes 300 calls. Over a mobile connection with 150 ms of [round-trip delay](https://en.wikipedia.org/wiki/Round-trip_delay), even with a handful of parallel connections the sync takes several seconds, burns battery, and trips the API's per-client rate limit halfway through. When it fails midway, nobody knows which adjustments landed: the app has 180 successes, 3 validation errors, and 117 requests that never left the device.

The server side suffers too. Each call pays for authentication, routing, logging, and a database transaction. Three hundred tiny transactions cost far more than one transaction touching 300 rows.

This is [Chatty I/O](../chatty-i-o/) at the API boundary. The fix is to let the client say "do all of these" in one message, and to define precisely what comes back when some of them cannot be done.

## Context and forces

- **Latency dominates small calls.** For small payloads, the round trip costs far more than the work. Fewer calls mean faster clients.
- **Per-request overhead is real.** Authentication, TLS (Transport Layer Security) handshakes on new connections, logging, and quota checks are paid once per call.
- **Clients need to know what happened to each item.** A single "500 Internal Server Error" for a batch of 300 is useless.
- **Atomicity is sometimes required and sometimes harmful.** A bank transfer's two legs must succeed together; 300 independent stock adjustments probably should not fail together because one SKU is unknown.
- **Unbounded batches are dangerous.** A batch of a million items becomes a denial-of-service vector, a request timeout, and a memory spike.
- **Retries must be safe.** A client that times out on a batch does not know which items were applied.
- **HTTP semantics get blurrier.** One status code cannot describe 300 outcomes, and caches cannot cache a `POST` batch the way they cache individual `GET` responses.

## Solution

Add a dedicated batch method for each operation that clients genuinely perform in bulk. The request carries an array of sub-requests; the response carries an array of results in the same order. Make three decisions explicit in the contract:

1. **Atomicity.** Either the whole batch is one [atomic](https://en.wikipedia.org/wiki/Atomicity_(database_systems)) unit (all items succeed or none are applied), or items are independent and the response reports each outcome. Google's AIP-231 requires batch get methods to be atomic, and AIP-233 requires synchronous batch create to be atomic, allowing partial success only for asynchronous batches that opt in explicitly. Other APIs, such as Elasticsearch's bulk API, are non-atomic by design. Pick one behavior per method, or offer a flag, and document it.
2. **Limits.** Cap the number of items (for example, 100 or 1,000) and the payload size. Reject oversize batches with a `400` or `413` and tell the client the limit.
3. **Result shape.** For atomic batches, return either all results or a single error. For non-atomic batches, return a `200` (or `207 Multi-Status` if you embrace WebDAV conventions) with an entry per item holding either the result or an error, ideally in [Problem Details](../problem-details/) format.

The participants are:

- **Client**: collects operations and splits them into batches no larger than the limit.
- **Batch endpoint**: validates the envelope (size, duplicates, authorization), then dispatches items.
- **Item processor**: the same domain logic the single-item endpoint uses, so the two cannot drift apart.
- **Result assembler**: maps each item to its outcome, preserving order.

There are two styles. A **homogeneous** batch applies one operation type to many resources (`POST /v1/stock-levels:batchUpdate`). A **heterogeneous** or envelope batch wraps arbitrary HTTP requests in one call, as Microsoft Graph's `$batch` endpoint and OData's batch requests do. Homogeneous batches are simpler to validate, authorize, and run in one database transaction; prefer them unless clients truly need to mix operations.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant B as Batch endpoint
    participant P as Item processor
    participant DB as Database
    C->>B: POST /stock-levels:batchUpdate (items 1..n)
    B->>B: validate size, duplicates, auth
    alt atomic
        B->>DB: begin transaction
        loop each item
            B->>P: apply(item)
            P->>DB: update row
        end
        B->>DB: commit (or roll back on first error)
        B-->>C: 200 all results, or one error
    else non-atomic
        loop each item
            B->>P: apply(item)
            P-->>B: result or error
        end
        B-->>C: 200 results[i] = ok or problem
    end
```

The client sends one envelope. The endpoint rejects the whole envelope early when the envelope itself is invalid (too many items, duplicate keys, missing permission). Otherwise it runs each item through the same processor the single-item endpoint uses. In atomic mode, the first failure rolls everything back and the response names the failing index. In non-atomic mode, every item gets its own outcome at the same index it had in the request.

## Example

An inventory service exposes a non-atomic batch adjustment with an opt-in atomic mode. Each item reuses the single-item validation and domain logic.

```typescript
interface StockAdjustment {
  sku: string;
  delta: number; // positive to receive stock, negative to pick
  reason: "cycle-count" | "damage" | "receipt";
}

interface Problem {
  type: string;
  title: string;
  status: number;
  detail?: string;
}

type ItemResult =
  | { ok: true; sku: string; onHand: number }
  | { ok: false; sku: string; problem: Problem };

interface BatchAdjustRequest {
  requestId: string; // idempotency key for the whole batch
  atomic?: boolean;
  items: StockAdjustment[];
}

interface BatchAdjustResponse {
  results: ItemResult[];
}

const MAX_BATCH = 100;

class DomainError extends Error {
  constructor(public readonly problem: Problem) {
    super(problem.title);
  }
}

class BatchRejected extends Error {
  constructor(public readonly problem: Problem & { failedIndex?: number }) {
    super(problem.title);
  }
}

interface StockRepository {
  transaction<T>(work: (tx: StockRepository) => Promise<T>): Promise<T>;
  adjust(sku: string, delta: number): Promise<number>; // returns new on-hand
  exists(sku: string): Promise<boolean>;
}

interface ResultStore {
  get(requestId: string): Promise<BatchAdjustResponse | undefined>;
  put(requestId: string, response: BatchAdjustResponse): Promise<void>;
}

export class StockBatchService {
  constructor(
    private readonly repo: StockRepository,
    private readonly results: ResultStore,
  ) {}

  async batchAdjust(request: BatchAdjustRequest): Promise<BatchAdjustResponse> {
    this.validateEnvelope(request);

    const previous = await this.results.get(request.requestId);
    if (previous) return previous; // safe replay after a client timeout

    const response = request.atomic
      ? await this.runAtomic(request.items)
      : await this.runIndependent(request.items);

    await this.results.put(request.requestId, response);
    return response;
  }

  private validateEnvelope({ items }: BatchAdjustRequest): void {
    if (items.length === 0 || items.length > MAX_BATCH) {
      throw new BatchRejected({
        type: "https://api.example.com/problems/batch-size",
        title: "Batch size out of range",
        status: 400,
        detail: `Send between 1 and ${MAX_BATCH} items; got ${items.length}.`,
      });
    }
    const seen = new Set<string>();
    items.forEach((item, index) => {
      if (seen.has(item.sku)) {
        throw new BatchRejected({
          type: "https://api.example.com/problems/duplicate-item",
          title: "Duplicate SKU in batch",
          status: 400,
          detail: `SKU ${item.sku} appears more than once.`,
          failedIndex: index,
        });
      }
      seen.add(item.sku);
    });
  }

  private async applyOne(repo: StockRepository, item: StockAdjustment): Promise<ItemResult> {
    if (!Number.isInteger(item.delta) || item.delta === 0) {
      throw new DomainError({
        type: "https://api.example.com/problems/invalid-delta",
        title: "Delta must be a non-zero integer",
        status: 400,
      });
    }
    if (!(await repo.exists(item.sku))) {
      throw new DomainError({
        type: "https://api.example.com/problems/unknown-sku",
        title: "Unknown SKU",
        status: 404,
        detail: item.sku,
      });
    }
    const onHand = await repo.adjust(item.sku, item.delta);
    return { ok: true, sku: item.sku, onHand };
  }

  private async runIndependent(items: StockAdjustment[]): Promise<BatchAdjustResponse> {
    const results: ItemResult[] = [];
    for (const item of items) {
      try {
        results.push(await this.repo.transaction((tx) => this.applyOne(tx, item)));
      } catch (error) {
        if (!(error instanceof DomainError)) throw error; // infrastructure failure: fail the call
        results.push({ ok: false, sku: item.sku, problem: error.problem });
      }
    }
    return { results };
  }

  private async runAtomic(items: StockAdjustment[]): Promise<BatchAdjustResponse> {
    return this.repo.transaction(async (tx) => {
      const results: ItemResult[] = [];
      for (const [index, item] of items.entries()) {
        try {
          results.push(await this.applyOne(tx, item));
        } catch (error) {
          if (error instanceof DomainError) {
            throw new BatchRejected({ ...error.problem, failedIndex: index });
          }
          throw error;
        }
      }
      return { results };
    });
  }
}
```

On the client, the app splits a cycle count into chunks no larger than the server's limit, keeps the per-item failures for the user to review, and reuses the same `requestId` if it has to resend a chunk.

```typescript
async function syncCycleCount(adjustments: StockAdjustment[], countId: string): Promise<ItemResult[]> {
  const failures: ItemResult[] = [];
  for (let start = 0; start < adjustments.length; start += MAX_BATCH) {
    const chunk = adjustments.slice(start, start + MAX_BATCH);
    const body: BatchAdjustRequest = { requestId: `${countId}:${start}`, items: chunk };

    const response = await fetch("https://inventory.example.com/v1/stock-levels:batchAdjust", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Batch starting at ${start} rejected: ${response.status}`);

    const { results } = (await response.json()) as BatchAdjustResponse;
    failures.push(...results.filter((r) => !r.ok));
  }
  return failures; // show these to the warehouse supervisor
}
```

Three details matter. Envelope errors (too many items, duplicate SKUs) reject the whole call, because they mean the client built the batch wrong. Domain errors on one item become an entry in `results` in non-atomic mode and abort the transaction in atomic mode. Infrastructure errors, such as a lost database connection, fail the whole call in both modes, because the server cannot vouch for any outcome; the stored result under `requestId` then lets the client retry without double-applying (see [Idempotency Key](../idempotency-key/)).

## When to use

- Clients routinely act on many resources of the same type at once: bulk imports, sync jobs, multi-select actions in a user interface.
- Round-trip latency or per-request overhead dominates the cost of each operation.
- The per-client request rate limit, rather than the data volume, is what slows clients down.
- You need several changes to commit together, and the resources live in one data store that can run one transaction.
- Mobile or high-latency clients struggle with many small calls.

## When to not use

- Operations are rare or always on a single resource. A batch endpoint is extra surface area to secure, document, and test.
- The work per item is slow or the batch can be huge. Use a [Long-Running Operation](../long-running-operation/) or a file-based import instead of holding an HTTP request open for minutes.
- You need cross-service atomicity. A batch endpoint cannot make writes in three different services atomic; that calls for a [Saga](../saga/) or a redesign.
- HTTP/2 or HTTP/3 multiplexing already makes many small requests cheap for your clients, and you would lose HTTP caching of individual `GET` responses by batching reads.
- The "batch" mixes unrelated operations across different backends. That is [Gateway Aggregation](../gateway-aggregation/), not a domain batch method.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Far fewer round trips and less per-request overhead | Larger, more complex request and response contracts |
| Optional atomicity across many items in one store | Partial-success semantics are easy to get wrong on both sides |
| Explicit per-item outcomes make sync jobs recoverable | One slow item can delay the whole response |
| Server can optimize bulk work (one transaction, one query) | Bypasses HTTP caching and the meaning of a single status code |
| Eases pressure on request-count rate limits | Rate limiting and authorization must count items, not calls |

The central tension is between efficiency and clarity. A single resource-per-call interface is easy to reason about: one request, one status code, one cache entry. A batch method makes clients fast and servers efficient, but folds many outcomes into one response and forces both sides to handle partial failure. Keep batches homogeneous, bounded, and explicit about atomicity, reuse the single-item logic, and the clarity mostly survives.

## Implementation notes

- **Preserve order.** Return results in request order, with the same length, so clients can zip requests and results without guessing.
- **Validate the envelope before doing any work.** Size limits, duplicate keys, and authorization for every referenced resource should be checked up front.
- **Count items for quotas.** If one call can do 100 writes, a [Rate Limiting](../rate-limiting/) policy that counts calls is 100 times too generous.
- **Make retries safe.** Accept an idempotency key for the batch, or make each item idempotent (set absolute values instead of deltas, or carry per-item keys).
- **Do not invent a second code path.** The batch endpoint should call the same domain logic as the single-item endpoint. Divergence between the two is a classic source of bugs.
- **For batch reads, decide what a missing item means.** AIP-231 fails the whole `BatchGet` when any resource is missing, which keeps the response shape simple; returning per-item "not found" is the alternative.
- **Test the edges.** Empty batch, maximum-size batch, maximum plus one, duplicates, one failing item in each position, and a crash halfway through.
- **Distinguish from client-side batching.** The [Request Batch](../request-batch/) pattern from distributed-systems literature describes a client library that combines many independent requests into one network message to a server node for throughput. It is an implementation technique inside a protocol; Batch Request is a method in a public API contract.

## Known uses

- Google Cloud APIs follow AIP-231 and AIP-233 through AIP-235 for `BatchGet`, `BatchCreate`, `BatchUpdate`, and `BatchDelete` methods.
- Microsoft Graph supports JSON batching: up to 20 arbitrary requests in one `POST /$batch` call, with optional `dependsOn` ordering.
- Google Workspace APIs such as Gmail accept multipart batch requests that wrap many API calls.
- OData defines `$batch` requests with change sets that are applied atomically.
- Elasticsearch's `_bulk` API indexes, updates, and deletes many documents in one request and reports per-item results.

## Related patterns

- [Chatty I/O](../chatty-i-o/): the anti-pattern a batch method removes at the API boundary.
- [Request Batch](../request-batch/): client-side combining of requests on the wire; an implementation technique rather than an API method.
- [Gateway Aggregation](../gateway-aggregation/): one call fanned out to several different services; a batch hits one service with many items.
- [Idempotency Key](../idempotency-key/): makes retrying a batch after a timeout safe.
- [Long-Running Operation](../long-running-operation/): the right shape when a batch takes too long for one HTTP request.
- [Problem Details](../problem-details/): a standard format for each per-item error.
- [Rate Limiting](../rate-limiting/): must account for items, not just calls, once batches exist.

## References and further reading

- Google, "AIP-231: Batch methods: Get", API Improvement Proposals. <https://google.aip.dev/231>
- Google, "AIP-233: Batch methods: Create", API Improvement Proposals. <https://google.aip.dev/233>
- JJ Geewax, *API Design Patterns*, Manning, 2021. Covers batch operations alongside the other standard and custom methods. <https://www.manning.com/books/api-design-patterns>
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun, and Cesare Pautasso, *Patterns for API Design: Simplifying Integration with Loosely Coupled Message Exchanges*, Addison-Wesley, 2022. Describes the Request Bundle pattern. <https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- Microsoft, "Combine multiple HTTP requests using JSON batching", Microsoft Graph documentation. <https://learn.microsoft.com/en-us/graph/json-batching>
- Google, "Batching requests", Gmail API guides. <https://developers.google.com/workspace/gmail/api/guides/batch>
- Microsoft, "Chatty I/O antipattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Describes Request Batch, the client-side counterpart.
- Wikipedia, "Batch processing". <https://en.wikipedia.org/wiki/Batch_processing>
