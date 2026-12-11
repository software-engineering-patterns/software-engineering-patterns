---
title: Long-Running Operation
slug: long-running-operation
category: api-design
kind: pattern
summary: When a request starts work that takes longer than a reasonable HTTP call, return an operation resource immediately and let the client poll, wait on, or cancel it until it reports a result or an error.
aliases:
  - LRO
  - Operation resource
  - Async job resource
tags:
  - api
  - asynchronous
  - http
  - polling
related:
  - asynchronous-request-reply
  - webhook
  - resource-oriented-design
  - idempotency-key
  - exponential-backoff-with-jitter
  - future-and-promise
  - hateoas
  - timeout
---

# Long-Running Operation

## Summary

A long-running operation (LRO) turns slow work into a resource. The method that starts the work returns at once with an operation object that has a name, a `done` flag, progress metadata, and eventually either a result or an error. Clients poll the operation, wait on it, list it, or cancel it, using the same standard methods they use for any other resource.

## Also known as

LRO; operation resource; async job resource. Microsoft's Azure guidelines describe the same idea as a status monitor or operation status resource, and the infrastructure-level messaging behind it appears in this catalog as [Asynchronous Request-Reply](../asynchronous-request-reply/).

## Intent

Give clients a uniform, durable handle on work that outlives a single HTTP request, so they can track progress, retrieve the outcome, and cancel, without holding a connection open or inventing a status endpoint per feature.

## Problem

A business intelligence product lets customers export a year of sales data as a Parquet file. A small tenant's export takes four seconds. A large tenant's takes eleven minutes. The first version served `POST /v1/exports` synchronously: the request held a connection until the file was ready, then returned the download URL.

The large tenants could never get their exports. The load balancer closes idle connections after 60 seconds, the mobile client gives up after 30, and corporate proxies have their own limits. When a connection dropped, the server kept working on an export nobody would receive, and the client retried, starting a second eleven-minute export. Deployments killed in-flight requests, so every release silently discarded exports. Support could not tell a customer whether their export was running, failed, or finished, because the work had no identity outside the request that started it.

Then the team added a "provision a dedicated database" feature, then "bulk import contacts", then "rebuild search index". Each got its own invented status endpoint with its own field names: `state`, `status`, `phase`, `isComplete`. Client teams wrote four different polling loops.

## Context and forces

- **HTTP requests should be short.** Load balancers, proxies, and clients all impose timeouts, and long requests tie up connections and threads.
- **Some work is inherently slow.** Exports, provisioning, media transcoding, and machine learning training take minutes or hours.
- **Clients need an answer eventually.** "Accepted" is not enough; they need the result or a precise error.
- **Work must survive failures.** Deployments, crashes, and dropped connections should not lose or duplicate work.
- **Users want progress and control.** A progress bar and a cancel button are table stakes for slow operations.
- **Consistency across the API matters.** One operation shape and one polling loop for every slow method is far cheaper for clients than one per feature.

## Solution

Split the work into two phases. The starting method validates the request, records the work durably, hands it to a background worker, and returns an operation resource immediately. The operation is then a first-class resource with standard methods, and the worker updates it until it is done.

The operation resource (following Google's AIP-151) has these fields:

- `name`: a unique resource name such as `operations/exp-5f2a`, used to get, wait on, or cancel it.
- `done`: `false` while the work runs, `true` once it has finished, successfully or not.
- `metadata`: method-specific progress information, such as percent complete, rows processed, or current phase.
- `response` or `error`: exactly one is set when `done` is `true`. The response has the same type the method would have returned synchronously.

The participants are:

- **Starting method**: validates input, persists the job, enqueues it, and returns the operation. It should accept an [Idempotency Key](../idempotency-key/) or a client-chosen ID so that retries do not start duplicate work.
- **Operation store**: durable storage for operation state, separate from the worker process.
- **Worker**: performs the work, updates metadata, and writes the final response or error. Workers usually consume from a queue.
- **Operations service**: exposes Get, List, Cancel, Delete, and optionally Wait on operations.
- **Client poller**: polls with increasing intervals, honors `Retry-After`, respects a deadline, and unwraps the final response.

The resulting API is the remote equivalent of a [Future and Promise](../future-and-promise/): the operation is a handle to a value that does not exist yet.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API
    participant S as Operation store
    participant Q as Work queue
    participant W as Worker
    C->>A: POST /v1/tenants/t1/exports (Idempotency-Key)
    A->>S: create operation (done=false)
    A->>Q: enqueue job
    A-->>C: 200 Operation {name, done: false}
    Q->>W: deliver job
    loop while running
        W->>S: update metadata (progress)
        C->>A: GET /v1/operations/{name}
        A-->>C: {done: false, metadata} + Retry-After
    end
    W->>S: done=true, response={downloadUri}
    C->>A: GET /v1/operations/{name}
    A-->>C: {done: true, response}
```

The client never waits on the slow work directly; it waits on cheap reads of the operation. The worker and the API share only the operation store and the queue, so the API can be redeployed freely while work continues, and a crashed worker's job can be redelivered by the queue. A `Retry-After` header lets the server tell clients how often to poll, and the server can raise it under load.

## Example

The server side defines a generic operation type, starts an export, and lets a worker update it.

```typescript
interface Status {
  code: number; // gRPC-style canonical code, for example 13 = INTERNAL
  message: string;
}

export interface Operation<TResponse, TMetadata> {
  name: string;
  done: boolean;
  metadata: TMetadata;
  response?: TResponse;
  error?: Status;
  createTime: string;
  updateTime: string;
}

interface ExportMetadata {
  state: "QUEUED" | "EXPORTING" | "UPLOADING" | "CANCELING";
  rowsExported: number;
  estimatedRows: number;
  cancelRequested: boolean;
}

interface ExportResponse {
  downloadUri: string;
  expireTime: string;
  sizeBytes: number;
}

type ExportOperation = Operation<ExportResponse, ExportMetadata>;

interface OperationStore {
  findByRequestId(requestId: string): Promise<ExportOperation | undefined>;
  insert(op: ExportOperation, requestId: string): Promise<void>;
  get(name: string): Promise<ExportOperation | undefined>;
  update(name: string, change: (op: ExportOperation) => ExportOperation): Promise<ExportOperation>;
}

interface JobQueue {
  enqueue(job: { operation: string; tenant: string; year: number }): Promise<void>;
}

export async function startExport(
  store: OperationStore,
  queue: JobQueue,
  tenant: string,
  year: number,
  requestId: string,
): Promise<ExportOperation> {
  // A retried start returns the original operation instead of starting new work.
  const existing = await store.findByRequestId(requestId);
  if (existing) return existing;

  const now = new Date().toISOString();
  const op: ExportOperation = {
    name: `operations/exp-${crypto.randomUUID()}`,
    done: false,
    metadata: { state: "QUEUED", rowsExported: 0, estimatedRows: 0, cancelRequested: false },
    createTime: now,
    updateTime: now,
  };
  await store.insert(op, requestId);
  await queue.enqueue({ operation: op.name, tenant, year });
  return op;
}

export async function cancelOperation(store: OperationStore, name: string): Promise<ExportOperation> {
  // Cancellation is a request; the worker notices it at its next checkpoint.
  return store.update(name, (op) =>
    op.done ? op : { ...op, metadata: { ...op.metadata, state: "CANCELING", cancelRequested: true }, updateTime: new Date().toISOString() },
  );
}

// Worker: runs in a separate process that consumes the job queue.
interface ExportSource {
  countRows(tenant: string, year: number): Promise<number>;
  streamBatches(tenant: string, year: number, batchSize: number): AsyncIterable<unknown[]>;
}

interface FileSink {
  write(batch: unknown[]): Promise<void>;
  finish(): Promise<{ uri: string; sizeBytes: number; expireTime: string }>;
  abort(): Promise<void>;
}

export async function runExport(
  store: OperationStore,
  source: ExportSource,
  sink: FileSink,
  job: { operation: string; tenant: string; year: number },
): Promise<void> {
  const stamp = () => new Date().toISOString();
  try {
    const estimatedRows = await source.countRows(job.tenant, job.year);
    let rowsExported = 0;

    for await (const batch of source.streamBatches(job.tenant, job.year, 10_000)) {
      await sink.write(batch);
      rowsExported += batch.length;
      const op = await store.update(job.operation, (o) => ({
        ...o,
        metadata: { ...o.metadata, state: o.metadata.cancelRequested ? "CANCELING" : "EXPORTING", rowsExported, estimatedRows },
        updateTime: stamp(),
      }));
      if (op.metadata.cancelRequested) {
        await sink.abort();
        await store.update(job.operation, (o) => ({ ...o, done: true, error: { code: 1, message: "Canceled by user" }, updateTime: stamp() }));
        return;
      }
    }

    await store.update(job.operation, (o) => ({ ...o, metadata: { ...o.metadata, state: "UPLOADING" }, updateTime: stamp() }));
    const file = await sink.finish();
    await store.update(job.operation, (o) => ({
      ...o,
      done: true,
      response: { downloadUri: file.uri, expireTime: file.expireTime, sizeBytes: file.sizeBytes },
      updateTime: stamp(),
    }));
  } catch (error) {
    await sink.abort();
    await store.update(job.operation, (o) => ({
      ...o,
      done: true,
      error: { code: 13, message: error instanceof Error ? error.message : "Export failed" },
      updateTime: stamp(),
    }));
  }
}
```

The client helper polls with a growing interval, honors the server's `Retry-After`, gives up at a deadline, and turns the final state into either a value or an exception:

```typescript
export class OperationFailedError extends Error {
  constructor(public readonly operation: string, public readonly status: Status) {
    super(`${operation} failed: ${status.message}`);
    this.name = "OperationFailedError";
  }
}

interface WaitOptions<TMetadata> {
  signal?: AbortSignal;
  initialDelayMs?: number;
  maxDelayMs?: number;
  onProgress?: (metadata: TMetadata) => void;
}

export async function waitForOperation<TResponse, TMetadata>(
  baseUrl: string,
  operation: Operation<TResponse, TMetadata>,
  options: WaitOptions<TMetadata> = {},
): Promise<TResponse> {
  const { signal, initialDelayMs = 1_000, maxDelayMs = 30_000, onProgress } = options;
  let current = operation;
  let delay = initialDelayMs;

  while (!current.done) {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, delay);
      signal?.addEventListener("abort", () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
    });

    const response = await fetch(`${baseUrl}/v1/${current.name}`, { signal });
    if (!response.ok) throw new Error(`Polling ${current.name} failed: ${response.status}`);
    current = (await response.json()) as Operation<TResponse, TMetadata>;
    onProgress?.(current.metadata);

    const retryAfterSeconds = Number(response.headers.get("retry-after"));
    delay = retryAfterSeconds > 0 ? retryAfterSeconds * 1_000 : Math.min(delay * 1.5, maxDelayMs);
  }

  if (current.error) throw new OperationFailedError(current.name, current.error);
  if (!current.response) throw new Error(`${current.name} finished without a response`);
  return current.response;
}

// Usage: start an export, show progress, stop waiting after 20 minutes.
const api = "https://bi.example.com";
const started = await fetch(`${api}/v1/tenants/acme/exports`, {
  method: "POST",
  headers: { "content-type": "application/json", "idempotency-key": "export-acme-2025-req-42" },
  body: JSON.stringify({ year: 2025, format: "PARQUET" }),
});
const op = (await started.json()) as ExportOperation;

try {
  const result = await waitForOperation<ExportResponse, ExportMetadata>(api, op, {
    signal: AbortSignal.timeout(20 * 60 * 1000),
    onProgress: (m) => console.log(`${m.state}: ${m.rowsExported} of ${m.estimatedRows} rows`),
  });
  console.log(`Download: ${result.downloadUri} (${result.sizeBytes} bytes)`);
} catch (error) {
  if (error instanceof DOMException && error.name === "TimeoutError") {
    console.log(`Still running; check ${op.name} later.`); // the work continues on the server
  } else {
    throw error;
  }
}
```

Note that the client's deadline only stops the client from waiting. The operation keeps running, and its name is all anyone needs to pick it up later, from another process or another day.

## When to use

- A method's work regularly takes longer than a few seconds, or its duration varies widely by input size.
- The work must survive deployments, crashes, and dropped client connections.
- Users need progress reporting or the ability to cancel.
- Many methods across an API are slow, and you want one consistent shape and one client helper for all of them.
- The result must be retrievable later by a different process than the one that started the work.

## When to not use

- The work reliably finishes in well under a second or two. A synchronous response is simpler for everyone.
- The client needs to be told about completion without polling and can receive inbound HTTP calls; a [Webhook](../webhook/) on completion is more efficient, though many APIs offer both.
- The "operation" is really a long-lived domain object with its own lifecycle, such as a subscription or a training run that users manage directly. Model it as a regular resource with a `state` field.
- The client is a browser that needs a continuous stream of results as they are produced. Streaming responses or server-sent events fit better.
- Fire-and-forget work where nobody needs the outcome, such as cache warming. Enqueue it and return `202 Accepted` without an operation.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No long-held connections; works through any proxy or load balancer | Clients must poll, which adds latency and requests |
| Work survives deployments and client disconnects | Requires durable operation storage, a queue, and workers |
| Uniform progress, result, and cancellation across all slow methods | Operation records accumulate and need retention policies |
| Retries are safe when starts are idempotent | Polling intervals trade responsiveness against load |
| Operation names allow later retrieval from anywhere | Cancellation is cooperative and can arrive too late to matter |

The central tension is between responsiveness and cost. Short polling intervals tell clients quickly when work finishes, but multiply read load; long intervals are cheap but make a four-second export feel like a thirty-second one. Start polling fast and back off (as the example does), let the server steer clients with `Retry-After`, and offer a server-side Wait method or a completion [Webhook](../webhook/) for clients that want lower latency without hammering the API. For methods that are usually fast and only sometimes slow, consider returning the final result directly when the work finishes within a short window and an operation otherwise; RFC 7240's `Prefer: respond-async` lets clients express which behavior they want.

## Implementation notes

- **Make starts idempotent.** Accept an idempotency key or client-chosen operation ID; a client that times out on the start call will retry it.
- **Keep the response type identical to the synchronous one.** If a method could have returned an `ExportResponse` directly, the operation's `response` should be exactly that type.
- **Type the metadata.** Document what progress fields each method reports. Generic "percent complete" is often less useful than domain progress such as rows exported.
- **Treat cancellation as best effort.** The cancel call records a request; the worker checks it at safe points. Report a canceled operation as done with a cancellation error, so clients can distinguish it from success.
- **Set retention.** Keep finished operations for a documented period (days, not forever) and return `404` afterward. Expiring download URLs belong in the response, as `expireTime` does in the example.
- **Use heartbeats for stuck work.** If a worker dies without finishing, nothing marks the operation done. Record a heartbeat time and have a sweeper fail or requeue operations whose heartbeat is stale.
- **Expose List with filters.** "Show me my running exports" is a common support and UI need; list operations with a filter on `done` and paginate them.
- **Link from the result.** A [HATEOAS](../hateoas/) link from the starting response to the operation, or an HTTP `Operation-Location` header in the Azure style, saves clients from building the URL.
- **Test with a fake clock and an in-memory store.** Drive the worker step by step and assert the sequence of operation states the client would observe.

## Known uses

- Google Cloud APIs return `google.longrunning.Operation` from slow methods and expose `GetOperation`, `ListOperations`, `CancelOperation`, `DeleteOperation`, and `WaitOperation`, as specified in AIP-151.
- Azure Resource Manager returns `202 Accepted` or `201 Created` with `Azure-AsyncOperation` or `Location` headers pointing to a status resource that clients poll.
- AWS services expose task and job resources for slow work, for example Amazon Transcribe transcription jobs and AWS CloudFormation stack events, polled by ID.
- The Kubernetes API takes a different route: clients create a desired-state resource and watch its `status` converge, which is the regular-resource alternative described above.

## Related patterns

- [Asynchronous Request-Reply](../asynchronous-request-reply/): the general HTTP mechanism (accept, then poll a status endpoint) that this pattern standardizes into a typed operation resource with standard methods.
- [Webhook](../webhook/): pushes completion to the client instead of making it poll; often offered alongside operations.
- [Resource-Oriented Design](../resource-oriented-design/): operations are resources with standard Get, List, and Delete methods plus a Cancel custom method.
- [Idempotency Key](../idempotency-key/): makes the starting call safe to retry.
- [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/): the polling schedule for many clients at once should spread out, not synchronize.
- [Future and Promise](../future-and-promise/): the in-process analog, a handle to a result that is not available yet.
- [Timeout](../timeout/): the client's wait deadline is separate from the operation's own lifetime.
- [HATEOAS](../hateoas/): links can point clients to the operation and, once done, to its result.

## References and further reading

- Google, "AIP-151: Long-running operations", API Improvement Proposals. <https://google.aip.dev/151>
- Microsoft, "Asynchronous Request-Reply pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/async-request-reply>
- Microsoft, "Microsoft REST API Guidelines", including the Azure guidance on long-running operations. <https://github.com/microsoft/api-guidelines>
- JJ Geewax, *API Design Patterns*, Manning, 2021. Has a chapter on long-running operations. <https://www.manning.com/books/api-design-patterns>
- R. Fielding, M. Nottingham, and J. Reschke (editors), "HTTP Semantics", RFC 9110, IETF, 2022. Defines `202 Accepted` and `Retry-After`. <https://www.rfc-editor.org/rfc/rfc9110>
- James M. Snell, "Prefer Header for HTTP", RFC 7240, IETF, 2014. Defines `respond-async`. <https://www.rfc-editor.org/rfc/rfc7240>
- Microsoft, "Web API design best practices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- Wikipedia, "Polling (computer science)". <https://en.wikipedia.org/wiki/Polling_(computer_science)>
