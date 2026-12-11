---
title: Deadline Propagation
slug: deadline-propagation
category: resilience
kind: pattern
summary: Set one deadline where a request enters the system and pass the remaining time along with every downstream call, so no service keeps working on an answer nobody is waiting for.
aliases:
  - Deadline Passing
  - Timeout Propagation
  - Time Budget Propagation
tags:
  - timeouts
  - distributed-systems
  - microservices
  - cancellation
related:
  - timeout
  - retry
  - hedged-requests
  - circuit-breaker
  - load-shedding
  - fail-fast
  - structured-concurrency
---

# Deadline Propagation

## Summary

Deadline propagation sets a single deadline for a request at the edge of the system and passes what is left of it to every service the request touches. Each hop gives its downstream calls only the time that remains, checks the deadline before starting expensive work, and stops when it expires. Work that can no longer reach a waiting client is canceled instead of finished.

## Also known as

Deadline Passing, Timeout Propagation, and Time Budget Propagation. In gRPC it is simply "deadlines", and the Go standard library implements it with `context.WithDeadline`.

## Intent

Give every request a single, shared time budget across all the services it visits, so that downstream work stops as soon as the original caller has given up, and so that no hop waits longer than the time the whole request actually has.

## Problem

A mobile app calls the checkout API with a 2-second timeout. Checkout calls inventory with its own 5-second timeout, and inventory calls the warehouse database with a 10-second query timeout. Each of those numbers looked sensible to the team that picked it.

Now the database slows down. At the 2-second mark the app gives up and shows "Something went wrong, try again." Checkout, however, is still waiting on inventory, which is still waiting on the database. The query finishes at 7 seconds, inventory returns at 7.1, checkout computes a total at 7.2, and writes the response to a socket that closed five seconds earlier. All of that work was waste.

Worse, the user tapped "try again". Now there are two checkout requests in flight, then three. Every abandoned request keeps holding a database connection, a thread, and memory, right when the database is struggling. The independent timeouts guarantee that the system keeps doing work for clients who have left, which is a reliable recipe for a [cascading failure](https://en.wikipedia.org/wiki/Cascading_failure).

There is a second, subtler problem. Even when nothing is slow, checkout cannot tell inventory how much time it has. Inventory might start a retry with a fresh 5-second timeout when only 300 ms remain of the original 2 seconds. The retry cannot possibly help, but it still costs.

## Context and forces

- **Each hop knows only its own timeout.** Without extra information, a service cannot tell whether its caller will wait 50 ms or 50 seconds.
- **Abandoned work is expensive.** Requests whose callers have gone still consume connections, CPU, locks, and queue slots.
- **Retries need a budget.** A retry is only worth making if there is time left for it to succeed.
- **Clocks disagree.** Machines' clocks drift and can be seconds apart, so sending an absolute timestamp between hosts is risky.
- **Network and queueing take time.** Time spent in transit or waiting in a server's queue counts against the budget, though the receiving code never sees it.
- **Some work should outlive the request.** Audit logging or a write that must complete for consistency may deliberately run beyond the caller's deadline.

## Solution

Decide the deadline once, at the edge, as an absolute point in time: "this request must be answered by 12:00:01.500". Carry it through the request's execution, typically in a context object. Whenever the service makes a downstream call, it sends the remaining time, minus a small reserve for its own post-processing, along with the request. The receiving service converts that remaining time back into an absolute deadline on its own clock, and the process repeats.

At every hop, the service also:

- **Checks before starting work.** If the deadline has already passed, or too little time remains for the work to be useful, it rejects the request immediately with a "deadline exceeded" error.
- **Cancels on expiry.** When the deadline passes, outstanding downstream calls and queries are canceled, not merely ignored.
- **Uses the deadline as the upper bound for its own timeouts.** A local [Timeout](../timeout/) may be shorter than the remaining deadline, never longer.

The participants are:

- **Edge**: the API gateway or first service, which picks the overall deadline from the client's timeout or a per-endpoint default.
- **Deadline**: an absolute expiry time, held in a request-scoped context.
- **Propagation carrier**: the header or metadata field that carries the remaining time across the network, such as gRPC's `grpc-timeout`.
- **Downstream client**: wraps outbound calls, derives each call's timeout from the deadline, and attaches the carrier.
- **Cancellation signal**: the mechanism that interrupts in-flight work when the deadline passes.

Sending a relative duration (remaining milliseconds) rather than an absolute timestamp avoids clock skew between machines. Each hop loses a little accuracy because network time is not subtracted, so the deadline drifts slightly later with each hop, which errs on the side of not cutting work off too early.

The Google SRE book gives the arithmetic plainly: if server A picks a 30-second deadline and spends 7 seconds before calling server B, the call to B gets a 23-second deadline, and so on down the tree.

## Structure

```mermaid
sequenceDiagram
    participant App as Mobile app
    participant GW as API gateway
    participant CO as Checkout
    participant INV as Inventory
    participant DB as Database
    App->>GW: POST /checkout (client timeout 2 s)
    Note over GW: deadline = now + 1900 ms
    GW->>CO: x-deadline-ms: 1880
    Note over CO: 200 ms of local work
    CO->>INV: x-deadline-ms: 1630 (keeps 50 ms reserve)
    INV->>DB: query with statement timeout 1600 ms
    Note over DB: slow; deadline passes
    INV--xDB: cancel query
    INV-->>CO: 504 deadline exceeded
    CO-->>GW: 504 deadline exceeded
    GW-->>App: 504 within 2 s
```

The gateway turns the client's 2-second timeout into an absolute deadline, keeping 100 ms in reserve for its own overhead. Each hop sends the remaining time, minus its own reserve, to the next. When the database is too slow, inventory cancels the query the moment its deadline passes, and the error travels back up quickly. Nothing keeps running after the app has given up.

## Example

This TypeScript code implements deadlines for Node.js services that talk HTTP. The deadline lives in `AsyncLocalStorage`, so any code running inside a request can find it without threading a parameter through every function.

```typescript
import { AsyncLocalStorage } from "node:async_hooks";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

export const DEADLINE_HEADER = "x-deadline-ms";

export class DeadlineExceededError extends Error {
  constructor(public readonly stage: string) {
    super(`deadline exceeded before ${stage}`);
    this.name = "DeadlineExceededError";
  }
}

export class Deadline {
  private constructor(public readonly expiresAt: number) {}

  static after(ms: number): Deadline {
    return new Deadline(performance.now() + ms);
  }

  /** Parse a relative budget from a header, clamped to this service's own limit. */
  static fromHeader(value: string | undefined, defaultMs: number, maxMs: number): Deadline {
    const parsed = value === undefined ? Number.NaN : Number.parseInt(value, 10);
    const ms = Number.isFinite(parsed) && parsed >= 0 ? Math.min(parsed, maxMs) : defaultMs;
    return Deadline.after(ms);
  }

  remainingMs(): number {
    return Math.max(0, this.expiresAt - performance.now());
  }

  /** A tighter deadline for a downstream call, keeping a reserve for our own work afterward. */
  child(reserveMs: number, capMs = Number.POSITIVE_INFINITY): Deadline {
    return Deadline.after(Math.min(capMs, Math.max(0, this.remainingMs() - reserveMs)));
  }

  ensure(minUsefulMs: number, stage: string): void {
    if (this.remainingMs() < minUsefulMs) throw new DeadlineExceededError(stage);
  }

  signal(): AbortSignal {
    return AbortSignal.timeout(Math.ceil(this.remainingMs()));
  }

  toHeader(): string {
    return String(Math.floor(this.remainingMs()));
  }
}

const requestDeadline = new AsyncLocalStorage<Deadline>();

export function currentDeadline(): Deadline {
  return requestDeadline.getStore() ?? Deadline.after(5_000); // background work gets a default
}

export async function callService<T>(
  url: string,
  init: RequestInit & { reserveMs?: number; perCallCapMs?: number; minUsefulMs?: number } = {},
): Promise<T> {
  const { reserveMs = 20, perCallCapMs, minUsefulMs = 10, ...requestInit } = init;
  const deadline = currentDeadline().child(reserveMs, perCallCapMs);
  deadline.ensure(minUsefulMs, `call to ${new URL(url).host}`);

  const headers = new Headers(requestInit.headers);
  headers.set(DEADLINE_HEADER, deadline.toHeader());

  const response = await fetch(url, { ...requestInit, headers, signal: deadline.signal() });
  if (response.status === 504) throw new DeadlineExceededError(`response from ${url}`);
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return (await response.json()) as T;
}

export function withDeadline(
  handler: (req: IncomingMessage, res: ServerResponse) => Promise<void>,
  options: { defaultMs: number; maxMs: number },
) {
  return (req: IncomingMessage, res: ServerResponse) => {
    const header = req.headers[DEADLINE_HEADER];
    const deadline = Deadline.fromHeader(
      Array.isArray(header) ? header[0] : header,
      options.defaultMs,
      options.maxMs,
    );

    requestDeadline.run(deadline, async () => {
      try {
        deadline.ensure(1, "handler start"); // reject work that expired in a queue
        await handler(req, res);
      } catch (error) {
        const expired =
          error instanceof DeadlineExceededError ||
          (error instanceof DOMException && error.name === "TimeoutError");
        if (!res.headersSent) {
          res.writeHead(expired ? 504 : 500, { "content-type": "application/json" });
        }
        res.end(JSON.stringify({ error: expired ? "deadline_exceeded" : "internal" }));
      }
    });
  };
}
```

Here is a checkout service built on those helpers. It checks the deadline before each stage and caps the optional recommendations call, so a slow recommender cannot eat the budget needed for inventory and pricing.

```typescript
interface Reservation { reservationId: string }
interface Quote { totalCents: number; currency: string }
interface Recommendation { sku: string }

const checkout = withDeadline(
  async (req, res) => {
    const cart = (await readJson(req)) as { cartId: string; items: { sku: string; qty: number }[] };

    const [reservation, quote] = await Promise.all([
      callService<Reservation>("http://inventory.internal/v1/reservations", {
        method: "POST",
        body: JSON.stringify(cart.items),
        headers: { "content-type": "application/json", "idempotency-key": cart.cartId },
      }),
      callService<Quote>(`http://pricing.internal/v1/quotes/${cart.cartId}`),
    ]);

    // Optional: at most 150 ms, and skipped entirely if time is short.
    let recommendations: Recommendation[] = [];
    if (currentDeadline().remainingMs() > 300) {
      recommendations = await callService<Recommendation[]>(
        `http://recommender.internal/v1/for-cart/${cart.cartId}`,
        { perCallCapMs: 150 },
      ).catch(() => []);
    }

    currentDeadline().ensure(5, "writing response");
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ reservation, quote, recommendations }));
  },
  { defaultMs: 2_000, maxMs: 10_000 },
);

createServer(checkout).listen(8080);

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
```

Note the design choices. The service clamps incoming budgets to `maxMs`, so a caller cannot ask it to hold resources for an hour. Each outbound call keeps a 20 ms reserve so that checkout can still assemble and send an error or response. `AbortSignal.timeout` cancels the `fetch` at the deadline, which closes the connection and tells the downstream service, if it watches for disconnects, that its work is no longer wanted.

## When to use

- Request trees that span several services, where a user or upstream caller has a firm time limit.
- Systems where abandoned work has caused or could cause overload, especially when users retry.
- Services that queue requests internally; a deadline lets them discard stale work instead of serving it late.
- RPC frameworks that already support deadlines, such as gRPC, where enabling propagation is mostly configuration.
- Any place you retry or hedge, because those decisions need to know how much time is left.

## When to not use

- Asynchronous jobs with no waiting caller, such as nightly batch processing or queue consumers. A plain per-task timeout fits better.
- Work that must complete regardless of the caller, such as committing a payment that has already been authorized. Detach it from the request deadline on purpose, and document why.
- Calls to third parties that ignore your headers. You can still derive your own client timeout from the deadline, but the remote side will not stop working.
- A single process with no downstream calls, where an ordinary timeout already covers everything.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Stops wasted work as soon as the caller gives up | Every service, client library, and queue must participate |
| Keeps retries and hedges within a realistic budget | Deadlines that are too tight cause spurious failures deep in the stack |
| Fails fast when time is already short, freeing resources | Debugging "deadline exceeded" needs tracing to find which hop spent the time |
| Removes the need to coordinate timeouts across teams | Untrusted callers can send huge budgets unless you clamp them |
| Gives queues a clear rule for discarding stale requests | Network and queueing delays are not subtracted, so budgets drift late |

The central tension is between doing the work and wasting it. A propagated deadline is a contract that says, "Nobody will use this answer after time T." Honoring it strictly frees resources during an incident, but it also means some requests fail at the last hop that might have squeaked through. Pick the edge deadline from real client behavior (what timeout does the app actually use?), keep small reserves at each hop, and trace where the budget goes so you can tell a slow service from a stingy budget.

## Implementation notes

- **Propagate remaining time, not timestamps.** Relative durations avoid clock skew between hosts. gRPC does this with the `grpc-timeout` header, which encodes a value and a unit.
- **Clamp what you receive.** Treat the incoming budget as an upper bound from an untrusted source, and cap it at your own maximum.
- **Check at the queue exit.** A request that waited 3 seconds in a work queue with a 2-second deadline should be dropped when dequeued, not processed. This is a cheap, effective form of [Load Shedding](../load-shedding/).
- **Give retries the remaining budget.** A [Retry](../retry/) loop should stop when the next attempt cannot finish before the deadline. Hedges, likewise: see [Hedged Requests](../hedged-requests/).
- **Pass cancellation all the way down.** In Node.js, pass the signal to `fetch` and to database drivers that accept one. In Go, pass the `context.Context` to every call. A deadline nobody checks is decoration.
- **Distinguish deadline errors from failures.** A "deadline exceeded" from a downstream call usually means the caller ran out of time, not that the dependency is broken. Consider not counting it in a [Circuit Breaker](../circuit-breaker/)'s failure rate, or count it separately.
- **Detach deliberately.** For work that must outlive the request, start it with a fresh deadline and make that visible in code, not an accident.
- **Relate it to structured concurrency.** Deadlines and cancellation are natural partners of [Structured Concurrency](../structured-concurrency/), where child tasks cannot outlive the scope that started them.
- **Test with a tiny budget.** Send requests with `x-deadline-ms: 5` and verify that every service rejects or cancels quickly and that nothing writes to the database after the deadline.

## Known uses

- gRPC lets clients set a deadline, sends the remaining time in the `grpc-timeout` header, and in languages such as Go and Java propagates it automatically when servers pass the incoming context to outgoing calls.
- Go's `context` package carries deadlines and cancellation through call chains; the standard `net/http` and `database/sql` packages honor them.
- Google's SRE book describes deadline propagation as standard practice for avoiding cascading failures in Google's RPC systems.
- Finagle, Twitter's RPC system, propagates deadlines across services in its request context.
- Envoy and other proxies can read and adjust timeout headers, such as Envoy's `x-envoy-expected-rq-timeout-ms`, that tell upstream services how long the caller will wait.

## Related patterns

- [Timeout](../timeout/): bounds one call locally; deadline propagation coordinates timeouts across the whole request tree.
- [Retry](../retry/): should run only while the propagated deadline leaves room for another attempt.
- [Hedged Requests](../hedged-requests/): need the remaining budget to decide whether a hedge can still help.
- [Fail Fast](../fail-fast/): checking the deadline before starting work is a direct application of failing fast.
- [Load Shedding](../load-shedding/): dropping requests whose deadline passed while queued is a cheap form of shedding.
- [Circuit Breaker](../circuit-breaker/): should treat caller-caused deadline expiry differently from dependency failure.
- [Structured Concurrency](../structured-concurrency/): scopes child tasks and their cancellation the same way deadlines scope time.

## References and further reading

- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 22, "Addressing Cascading Failures", sections on deadlines and deadline propagation. <https://sre.google/sre-book/addressing-cascading-failures/>
- gRPC, "Deadlines" guide. <https://grpc.io/docs/guides/deadlines/>
- Gráinne Sheerin, "gRPC and Deadlines", gRPC blog, 2018. <https://grpc.io/blog/deadlines/>
- gRPC, "gRPC over HTTP2" protocol specification, which defines the `grpc-timeout` header. <https://github.com/grpc/grpc/blob/master/doc/PROTOCOL-HTTP2.md>
- Sameer Ajmani, "Go Concurrency Patterns: Context", The Go Blog, 2014. <https://go.dev/blog/context>
- Go standard library, package `context`. <https://pkg.go.dev/context>
- MDN Web Docs, "AbortSignal: timeout() static method". <https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static>
- Marc Brooker, "Timeouts, retries, and backoff with jitter", Amazon Builders' Library. <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018, on timeouts and integration points. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
