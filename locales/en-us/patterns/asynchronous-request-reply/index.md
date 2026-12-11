---
title: Asynchronous Request-Reply
slug: asynchronous-request-reply
category: cloud
kind: pattern
summary: Accept a long-running request immediately with a status location, do the work in the background, and let the client poll that location until the result is ready.
aliases:
  - Async Request-Reply
  - HTTP polling with 202 Accepted
tags:
  - http
  - asynchronous-messaging
  - api
  - long-running-work
related:
  - long-running-operation
  - webhook
  - queue-based-load-leveling
  - request-reply
  - polling-consumer
  - idempotency-key
  - competing-consumers
  - transactional-outbox
---

# Asynchronous Request-Reply

## Summary

When a request takes longer than an HTTP connection should stay open, the server answers right away with `202 Accepted` and a URL where the client can check progress. The work happens in the background, usually behind a queue. The client polls the status URL, waiting as long as the server suggests between checks, until the status says the result is ready and points to where it lives.

## Also known as

Async Request-Reply, HTTP polling with 202 Accepted. API style guides describe the client-facing contract as a [Long-Running Operation](../long-running-operation/).

## Intent

Decouple the time a back end needs to process a request from the time a client can afford to wait on one connection, while still giving the client a clear, pollable way to learn when the work is done and where to find the result.

## Problem

Your accounting platform lets customers download a year-end statement as a PDF. For a small account the statement takes two seconds to build. For a wholesale customer with 400,000 transactions it takes four minutes: query the ledger, reconcile, render, and upload.

The first implementation does it all inside the `POST` handler. Small accounts are fine. Large ones hit the load balancer's 60-second idle timeout, and the customer sees a `504 Gateway Timeout` while the server keeps rendering a PDF nobody will receive. The customer clicks again, starting a second four-minute job. On the last day of the fiscal year hundreds of customers do this at once, the web tier runs out of worker slots, and ordinary page loads start failing too.

The web tier is being asked to hold a connection open for work whose duration it does not control. Raising every timeout to ten minutes moves the problem without fixing it: proxies, mobile networks, and browsers all have their own limits, and long-held connections still pin server resources.

## Context and forces

- **Some work is slow by nature.** Report generation, media processing, bulk imports, and provisioning can take minutes or hours.
- **HTTP intermediaries have timeouts.** Load balancers, gateways, and client libraries close idle connections long before slow work finishes.
- **Clients may not be reachable.** A browser or a client behind a firewall cannot always receive a callback, so the server cannot simply push the result later.
- **Resources should be released early.** Holding a connection per in-flight job limits concurrency on the front end.
- **Clients need progress and an outcome.** "Accepted" is not enough; the client must eventually learn whether the job succeeded and where the result is.
- **Polling costs.** Every status check is a request. Polling too often wastes capacity; too rarely adds latency.
- **Retries happen.** Clients and networks repeat requests, so submitting the same job twice must not create two jobs.

## Solution

Split the interaction into three resources and two phases.

1. **Submit.** The client sends the request. The API validates it, records a job, hands the work to a background processor (usually via a queue), and returns `202 Accepted` with a `Location` header pointing at a status endpoint and a `Retry-After` header suggesting how long to wait before the first check.
2. **Poll.** The client issues `GET` requests to the status endpoint. While the job is pending, the endpoint answers `200 OK` with a body describing the state. When the job finishes, it answers `303 See Other` with a `Location` header pointing to the result. If the job failed, the status reports the failure in a structured form.

The participants are:

- **Client**: submits the job, polls the status, and fetches the result.
- **API endpoint**: validates, records, enqueues, and responds `202` fast.
- **Status endpoint**: reports the job's state from durable storage.
- **Job store**: the durable record of each job's state, which the status endpoint reads and the worker updates.
- **Queue and worker**: carry out the slow work, then update the job store.
- **Result resource**: where the finished output lives, often a time-limited storage URL.

This differs from the messaging pattern [Request-Reply](../request-reply/), where a requester sends a message on one channel and receives the reply on a reply channel. Asynchronous Request-Reply is for clients that speak HTTP and cannot listen for replies, so the reply becomes a resource they fetch. When the client *can* receive calls, a [Webhook](../webhook/) callback replaces polling and is usually more efficient. Many APIs offer both.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API endpoint
    participant Q as Queue
    participant W as Worker
    participant S as Status endpoint
    C->>A: POST /accounts/42/statement-exports
    A->>Q: enqueue job 7f3c
    A-->>C: 202 Accepted, Location: /statement-exports/7f3c/status, Retry-After: 5
    Q->>W: deliver job 7f3c
    C->>S: GET /statement-exports/7f3c/status
    S-->>C: 200 OK {state: "running"}, Retry-After: 5
    W->>W: build and upload PDF
    C->>S: GET /statement-exports/7f3c/status
    S-->>C: 303 See Other, Location: result URL
    C->>C: GET result URL, download PDF
```

The front end does only quick work: validation, a database insert, and a queue send. The worker can take minutes, scale separately, and retry without the client noticing. The status endpoint is cheap, because it only reads one row. The 303 redirect tells the client to fetch a different resource with `GET`, which is the correct semantic here: the client is retrieving a result, not resubmitting the original request.

## Example

The API handlers below use the web-standard `Request` and `Response` types, so they run in Node.js 18 or later, Deno, Bun, or an edge runtime. Storage and queue are interfaces so you can back them with your database and broker.

```typescript
// statement-exports.ts
import { randomUUID } from "node:crypto";

export type ExportState = "queued" | "running" | "succeeded" | "failed";

export interface ExportJob {
  id: string;
  accountId: string;
  year: number;
  state: ExportState;
  idempotencyKey: string;
  resultUrl?: string;
  failureReason?: string;
}

export interface ExportJobStore {
  insert(job: ExportJob): Promise<void>; // unique on (accountId, idempotencyKey)
  get(id: string): Promise<ExportJob | undefined>;
  findByIdempotencyKey(accountId: string, key: string): Promise<ExportJob | undefined>;
  update(id: string, changes: Partial<Pick<ExportJob, "state" | "resultUrl" | "failureReason">>): Promise<void>;
}

export interface ExportQueue {
  send(message: { jobId: string }): Promise<void>;
}

const RETRY_AFTER_SECONDS = "5";

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

export function statementExportApi(store: ExportJobStore, queue: ExportQueue) {
  return {
    // POST /accounts/:accountId/statement-exports
    async submit(request: Request, accountId: string): Promise<Response> {
      const key = request.headers.get("idempotency-key");
      if (!key) return json(400, { title: "Idempotency-Key header is required" });
      const { year } = (await request.json()) as { year?: unknown };
      if (typeof year !== "number" || !Number.isInteger(year)) return json(400, { title: "year must be an integer" });

      let job = await store.findByIdempotencyKey(accountId, key);
      if (!job) {
        job = { id: randomUUID(), accountId, year, state: "queued", idempotencyKey: key };
        await store.insert(job);
        await queue.send({ jobId: job.id });
      }
      const statusUrl = `/statement-exports/${job.id}/status`;
      return json(202, { id: job.id, state: job.state }, { location: statusUrl, "retry-after": RETRY_AFTER_SECONDS });
    },

    // GET /statement-exports/:id/status
    async status(id: string): Promise<Response> {
      const job = await store.get(id);
      if (!job) return json(404, { title: "Unknown export" });
      switch (job.state) {
        case "queued":
        case "running":
          return json(200, { id, state: job.state }, { "retry-after": RETRY_AFTER_SECONDS });
        case "succeeded":
          return new Response(null, { status: 303, headers: { location: job.resultUrl ?? "" } });
        case "failed":
          return json(200, { id, state: job.state, reason: job.failureReason });
      }
    },
  };
}

// The worker, fed by the queue. Transient errors are rethrown so the broker redelivers.
export async function processStatementExport(
  message: { jobId: string },
  deliveryCount: number,
  store: ExportJobStore,
  renderStatementPdf: (accountId: string, year: number) => Promise<Uint8Array>,
  uploadForDownload: (jobId: string, pdf: Uint8Array) => Promise<string>, // returns a time-limited URL
): Promise<void> {
  const job = await store.get(message.jobId);
  if (!job || job.state === "succeeded" || job.state === "failed") return; // duplicate delivery
  await store.update(job.id, { state: "running" });
  try {
    const pdf = await renderStatementPdf(job.accountId, job.year);
    await store.update(job.id, { state: "succeeded", resultUrl: await uploadForDownload(job.id, pdf) });
  } catch (error) {
    if (deliveryCount < 5) throw error;
    await store.update(job.id, { state: "failed", failureReason: error instanceof Error ? error.message : String(error) });
  }
}
```

The client submits once with an idempotency key, honors `Retry-After`, caps its wait, and gives up at a deadline. It runs server-side in Node.js, where `redirect: "manual"` exposes the 303 so the client can treat it as "done". A browser client would let `fetch` follow the redirect and check `response.redirected` instead.

```typescript
// export-client.ts
import { randomUUID } from "node:crypto";

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function retryAfterMs(header: string | null, fallbackMs: number): number {
  if (!header) return fallbackMs;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return seconds * 1000;
  const date = Date.parse(header); // Retry-After may also be an HTTP date
  return Number.isNaN(date) ? fallbackMs : Math.max(0, date - Date.now());
}

export async function downloadYearEndStatement(baseUrl: string, accountId: string, year: number): Promise<string> {
  const deadline = Date.now() + 15 * 60_000;
  const submit = await fetch(new URL(`/accounts/${accountId}/statement-exports`, baseUrl), {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": randomUUID() },
    body: JSON.stringify({ year }),
  });
  if (submit.status !== 202) throw new Error(`Export rejected with ${submit.status}`);
  const statusUrl = new URL(submit.headers.get("location") ?? "", baseUrl);
  let waitMs = retryAfterMs(submit.headers.get("retry-after"), 5_000);

  while (Date.now() + waitMs < deadline) {
    await sleep(Math.min(waitMs, 60_000));
    const response = await fetch(statusUrl, { redirect: "manual" });
    if (response.status === 303) return response.headers.get("location") ?? "";
    if (!response.ok) throw new Error(`Status check failed with ${response.status}`);
    const body = (await response.json()) as { state: string; reason?: string };
    if (body.state === "failed") throw new Error(`Export failed: ${body.reason ?? "unknown reason"}`);
    waitMs = retryAfterMs(response.headers.get("retry-after"), waitMs);
  }
  throw new Error("Gave up waiting for the statement export");
}

const downloadUrl = await downloadYearEndStatement("https://api.ledger.example.com", "42", 2025);
console.log(`Statement ready: ${downloadUrl}`);
```

On the infrastructure side, the queue is a durable broker, the workers are a separately scaled pool of [Competing Consumers](../competing-consumers/), and the result lives in object storage behind a short-lived signed URL, so the API tier never streams large files.

## When to use

- Processing routinely takes longer than the timeouts of the proxies, gateways, or clients in the path.
- Clients cannot receive callbacks: browsers, mobile apps, or callers behind firewalls.
- You want the front end to stay responsive while slow work is buffered and processed at the back end's own pace.
- Clients need to learn the outcome of work they started, not just that it was accepted.
- You want to keep the API synchronous in style (plain HTTP) while the implementation is message-driven.

## When to not use

- The work finishes within a second or two; a synchronous response is simpler for everyone.
- The client can receive callbacks reliably. A [Webhook](../webhook/) avoids the polling traffic.
- The client needs a continuous stream of updates; server-sent events or WebSockets fit better.
- The caller does not need the result at all; fire-and-forget messaging is enough.
- You need real-time responsiveness to completion. Polling adds up to one interval of latency.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Front end responds in milliseconds regardless of job length | Clients must implement polling, deadlines, and redirect handling |
| No connections held open during slow work | Polling generates traffic and adds latency up to one interval |
| Back-end processing scales and retries independently | More moving parts: job store, queue, workers, status endpoint |
| Works with any HTTP client, including browsers | Job state must be stored durably and cleaned up |
| Natural fit for idempotent submission and duplicate delivery | Failures surface later and further from the request that caused them |

The central tension is between responsiveness and simplicity. You give up the simplest possible API (one call, one answer) to gain a front end that stays fast and a back end that can take its time. The polling interval is where this tension shows up every day: tune `Retry-After` from the job's real duration distribution, and let it grow for jobs that are clearly long rather than polling every second for an hour.

## Implementation notes

- **Make submission idempotent.** Require an [Idempotency Key](../idempotency-key/) and back it with a unique constraint, so a retried `POST` returns the existing job instead of starting another.
- **Record and enqueue atomically.** Inserting the job and then sending the message can leave a job stuck in `queued` if the send fails. Use a [Transactional Outbox](../transactional-outbox/) or a store that triggers processing from the inserted row.
- **Authorize the status endpoint.** Job IDs leak through logs and browser history. Check that the caller owns the job, or use an unguessable signed status URL.
- **Expire jobs.** Keep finished jobs and results for a defined period, then delete them, and return `404` or `410 Gone` afterward.
- **Report failure clearly.** Use a structured error body, such as Problem Details (RFC 9457), at the status or result resource.
- **Support cancellation when it matters.** A `DELETE` on the job resource lets clients stop work they no longer need.
- **Return 303, not 302.** A `303 See Other` tells clients to fetch the result with `GET`; some clients replay the original method on a `302`.

## Known uses

- The Azure Resource Manager and many Azure REST APIs return `202 Accepted` with `Location` or `Azure-AsyncOperation` headers for long-running operations.
- Google's API Improvement Proposals define long-running operations (AIP-151), where a method returns an operation resource the client polls.
- Many cloud provider APIs for provisioning, media transcoding, and bulk data export follow the submit-then-poll model.

## Related patterns

- [Long-Running Operation](../long-running-operation/): the API design view of the same interaction, focused on how to model the operation resource in the contract.
- [Webhook](../webhook/): the push alternative; the server calls the client when the job finishes.
- [Queue-Based Load Leveling](../queue-based-load-leveling/): the queue between the API and workers that absorbs bursts.
- [Request-Reply](../request-reply/): the messaging pattern where the reply arrives on a reply channel rather than through polling.
- [Polling Consumer](../polling-consumer/): the general shape of the client's loop.
- [Competing Consumers](../competing-consumers/): how the worker pool scales.
- [Idempotency Key](../idempotency-key/): makes repeated submission safe.
- [Transactional Outbox](../transactional-outbox/): keeps the job record and the queued message consistent.

## References and further reading

- Microsoft, "Asynchronous Request-Reply pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/async-request-reply>
- R. Fielding, M. Nottingham, and J. Reschke (editors), "HTTP Semantics", RFC 9110, IETF, 2022, sections on 202 Accepted, 303 See Other, and Retry-After. <https://www.rfc-editor.org/rfc/rfc9110>
- M. Nottingham, E. Wilde, and S. Dalal, "Problem Details for HTTP APIs", RFC 9457, IETF, 2023. <https://www.rfc-editor.org/rfc/rfc9457>
- Google, "AIP-151: Long-running operations", API Improvement Proposals. <https://google.aip.dev/151>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003, "Request-Reply" and "Polling Consumer". <https://www.enterpriseintegrationpatterns.com/>
- Wikipedia, "Polling (computer science)". <https://en.wikipedia.org/wiki/Polling_(computer_science)>
- Wikipedia, "List of HTTP status codes". <https://en.wikipedia.org/wiki/List_of_HTTP_status_codes>
