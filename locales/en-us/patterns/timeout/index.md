---
title: Timeout
slug: timeout
category: resilience
kind: pattern
summary: Put an upper bound on how long any call may wait for a response, and treat running out of time as an ordinary, handleable failure.
aliases:
  - Time limit
  - Time limiter
tags:
  - fault-tolerance
  - distributed-systems
  - latency
  - stability
related:
  - deadline-propagation
  - retry
  - circuit-breaker
  - bulkhead
  - fallback
  - hedged-requests
  - fail-fast
---

# Timeout

## Summary

A timeout limits how long a caller waits for an operation to finish. When the limit passes, the caller stops waiting, releases what it was holding, and handles the outcome as a failure. Timeouts are the most basic stability mechanism in distributed systems, because without them a single hung dependency can hold every thread, connection, and request in the caller forever.

## Also known as

Time limit, time limiter (Resilience4j's name). When the limit is expressed as an absolute point in time and passed between services, it is usually called a deadline; see [Deadline Propagation](../deadline-propagation/).

## Intent

Guarantee that no caller waits indefinitely on a remote resource, so that slow or unresponsive dependencies consume bounded resources and produce explicit failures that the rest of the system can react to.

## Problem

Your inventory service answers "how many units of this product are available?" for the storefront. To do that it queries its own database and calls a warehouse service. One night, a network change leaves the warehouse service reachable but black-holed: the TCP connection opens, the request is sent, and no response ever comes back. No error, no reset, just silence.

The HTTP client in the inventory service has no request timeout configured. Each storefront request now waits on a socket that will never return data. The default operating system TCP settings may let that wait run for many minutes. Within a minute, every connection in the client's pool is stuck. New requests queue for a connection. The storefront's own calls to inventory pile up behind them, the storefront's workers fill, and the home page stops loading. The warehouse service is one minor feature of one page, and it took down the whole site.

The root cause is not the network change. It is that nothing in the chain was willing to stop waiting. Michael Nygard's *Release It!* singles out integration points as the leading killer of systems, and a call without a timeout is an integration point with no defenses.

## Context and forces

- **Remote calls can hang.** Lost packets, dead hosts that do not send resets, stuck garbage collection, deadlocked servers, and full queues all look like silence to the caller.
- **Waiting holds resources.** Each pending call keeps a socket, a pool slot, memory, and often a user on the other end.
- **Defaults are dangerous.** Many clients ship with no timeout or with very long ones, and different layers (connect, read, total request) default differently.
- **Too short is also a failure.** A timeout below the dependency's normal tail latency turns healthy-but-slow responses into errors, and invites retries that add load.
- **Timing out does not undo work.** The server may finish the operation after the caller gave up, so a timed-out write has an unknown outcome.
- **Nested calls share one clock.** A user request with a 2-second budget that fans out to three services cannot give each one 2 seconds.

## Solution

Give every call that crosses a process boundary an explicit time limit, and make expiry an error the caller handles deliberately.

1. **Set the limit from data.** Base it on the dependency's observed latency distribution, typically a little above a high percentile (for example the 99th or 99.9th) of successful calls, and below the caller's own budget.
2. **Cover every phase.** Bound connection establishment, the full request (including reading the body), and pool acquisition. A read timeout alone does not stop a server that trickles one byte every few seconds.
3. **Cancel, do not just abandon.** When the limit passes, abort the underlying I/O so the socket and memory are released, and propagate the cancellation to work started on the caller's behalf.
4. **Handle the timeout explicitly.** Decide per call whether to retry (only if idempotent), fall back, or fail the request with a clear error.
5. **Budget across layers.** Inner timeouts must be shorter than outer ones, and ideally derived from the remaining time of the overall request.

The participants are:

- **Caller**: starts the operation and owns the time budget.
- **Timer**: fires when the budget is spent.
- **Cancellation signal**: carries "stop now" to the I/O layer and to any nested work (in TypeScript, an `AbortSignal`).
- **Operation**: the remote call, which must honor the signal.
- **Timeout handler**: maps the expiry to a retry, a [Fallback](../fallback/), or an error.

## Structure

```mermaid
sequenceDiagram
    participant C as Caller
    participant T as Timer
    participant S as Remote service
    C->>T: start (limit 800 ms)
    C->>S: request (with cancellation signal)
    Note over S: no response
    T-->>C: limit reached
    C->>S: abort (close socket)
    C->>C: handle TimeoutError: fallback, retry, or fail
```

The caller starts a timer alongside the request and wires the timer to a cancellation signal. If the response arrives first, the timer is cleared. If the timer fires first, the signal aborts the request, the connection is released, and the caller receives a distinct timeout error that it can tell apart from a server error.

## Example

The inventory service below sets an overall request budget, derives per-call timeouts from the remaining budget, and falls back to a cached estimate when the warehouse service is too slow. It uses `AbortSignal.timeout` and `AbortSignal.any`, which are available in modern browsers and in Node.js 20 and later.

```typescript
export class TimeoutError extends Error {
  constructor(public readonly operation: string, public readonly limitMs: number) {
    super(`${operation} timed out after ${limitMs} ms`);
    this.name = "TimeoutError";
  }
}

/** A request-scoped time budget that nested calls draw from. */
export class Deadline {
  private readonly expiresAt: number;

  constructor(budgetMs: number, private readonly now: () => number = Date.now) {
    this.expiresAt = now() + budgetMs;
  }

  remainingMs(): number {
    return Math.max(0, this.expiresAt - this.now());
  }

  /** The smaller of a per-call limit and what is left of the overall budget. */
  limitFor(perCallMs: number): number {
    return Math.min(perCallMs, this.remainingMs());
  }
}

export async function withTimeout<T>(
  operation: string,
  limitMs: number,
  run: (signal: AbortSignal) => Promise<T>,
  parent?: AbortSignal,
): Promise<T> {
  if (limitMs <= 0) throw new TimeoutError(operation, 0);
  const timer = AbortSignal.timeout(limitMs);
  const signal = parent ? AbortSignal.any([parent, timer]) : timer;
  try {
    return await run(signal);
  } catch (error) {
    if (timer.aborted) throw new TimeoutError(operation, limitMs);
    throw error;
  }
}
```

Usage in the availability endpoint:

```typescript
interface Availability {
  sku: string;
  available: number;
  source: "live" | "cached";
}

declare const db: {
  query<R>(sql: string, params: unknown[], options: { signal: AbortSignal }): Promise<R[]>;
};
declare const availabilityCache: {
  get(sku: string): number | undefined;
  set(sku: string, value: number): void;
};

async function fetchWarehouseStock(sku: string, signal: AbortSignal): Promise<number> {
  const response = await fetch(`https://warehouse.internal.example.com/v1/stock/${encodeURIComponent(sku)}`, {
    signal,
  });
  if (!response.ok) throw new Error(`warehouse returned HTTP ${response.status}`);
  const body = (await response.json()) as { onHand: number };
  return body.onHand;
}

export async function getAvailability(sku: string, requestSignal: AbortSignal): Promise<Availability> {
  const deadline = new Deadline(1_000); // the storefront expects an answer within 1 s

  const [{ reserved }] = await withTimeout(
    "reservations query",
    deadline.limitFor(300),
    (signal) =>
      db.query<{ reserved: number }>(
        "SELECT coalesce(sum(quantity), 0) AS reserved FROM reservations WHERE sku = $1",
        [sku],
        { signal },
      ),
    requestSignal,
  );

  try {
    const onHand = await withTimeout(
      "warehouse stock",
      deadline.limitFor(600),
      (signal) => fetchWarehouseStock(sku, signal),
      requestSignal,
    );
    availabilityCache.set(sku, onHand);
    return { sku, available: Math.max(0, onHand - reserved), source: "live" };
  } catch (error) {
    const cached = availabilityCache.get(sku);
    if (error instanceof TimeoutError && cached !== undefined) {
      console.warn(error.message, { sku });
      return { sku, available: Math.max(0, cached - reserved), source: "cached" };
    }
    throw error;
  }
}
```

Three details matter. The per-call limits (300 ms and 600 ms) come from each dependency's latency profile, but `limitFor` shrinks them when the overall budget is nearly spent, so the endpoint never exceeds its 1-second promise. The timeout aborts the actual `fetch` and query rather than merely ignoring their results, so sockets are freed. And `TimeoutError` is a distinct type, so the fallback applies only to slowness, not to, say, a `404` for an unknown product.

## When to use

- Every network call: HTTP, gRPC, database queries, cache lookups, message broker publishes, DNS lookups.
- Acquiring scarce shared resources: connection pool checkouts, locks, semaphores.
- Waiting on user-facing operations with a known latency promise, such as a page render or an API service-level objective.
- Fan-out requests where one slow branch would otherwise hold up the whole response.
- Background jobs that call third parties, so that a hung vendor does not freeze a worker forever.

## When to not use

- Purely CPU-bound in-process work that cannot be interrupted. A timer cannot stop a tight loop on the same thread; move the work to a worker and terminate that instead, or bound the input size.
- Operations whose duration is legitimately unbounded and better expressed as progress, such as a large file upload. Use an idle timeout (no bytes for N seconds) rather than a total limit.
- As a way to cancel non-idempotent writes and assume they did not happen. A timeout tells you nothing about whether the server finished; reconcile or use an [Idempotency Key](../idempotency-key/).
- Copying the same constant everywhere. A single global "30 seconds" is a policy no one chose; set limits per dependency.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Bounds the resources any slow dependency can hold | Too-short limits fail healthy requests and inflate error rates |
| Turns silent hangs into explicit, observable errors | The outcome of a timed-out write is unknown |
| Makes latency promises to your own callers enforceable | Needs per-dependency tuning that drifts as systems change |
| Feeds circuit breakers and retries with a signal they can act on | Abandoned work may keep running on the server and waste capacity |
| Cheap to implement with modern cancellation primitives | Nested timeouts that are not coordinated contradict each other |

The central tension is between giving a slow-but-healthy dependency enough time and protecting yourself from one that will never answer. Set the limit too high and a hang still drains your resources, only more slowly. Set it too low and you convert ordinary tail latency into errors, which then trigger retries that add load. The way out is measurement: know each dependency's latency percentiles, set the limit just above the tail you are willing to wait for, and make sure the sum of nested limits fits inside the outermost budget.

## Implementation notes

- **Check the defaults.** Audit every client library. Some have no total request timeout at all; others bound only connection setup. The Node.js `fetch` implementation, for example, only bounds inactivity while waiting for headers and body (several minutes by default) and has no overall request limit unless you pass a signal.
- **Bound the body too.** A timeout that covers headers but not body streaming lets a slow server trickle data indefinitely.
- **Timeouts plus retries need a budget.** Three attempts with a 2-second timeout each is a 6-second worst case before backoff. Make sure that fits the caller's limit, or let [Deadline Propagation](../deadline-propagation/) shrink later attempts.
- **Put the timeout inside the breaker.** A [Circuit Breaker](../circuit-breaker/) only sees slow calls as failures if a timeout converts them.
- **Pair with a bulkhead.** Timeouts limit how long each call holds a resource; a [Bulkhead](../bulkhead/) limits how many calls hold one at once. You need both, because a high request rate times a modest timeout can still fill a pool (this is [Little's law](https://en.wikipedia.org/wiki/Little%27s_law): concurrency equals arrival rate times time in the system).
- **Set server-side limits too.** Database statement timeouts and server request timeouts stop abandoned work from running on after the client gave up.
- **Consider hedging for tail latency.** If a small fraction of requests is very slow, [Hedged Requests](../hedged-requests/) can beat a timeout followed by a retry.
- **Test with latency injection.** Add artificial delay and black-holed connections in staging, and assert that the caller fails within its budget.

## Known uses

- gRPC requires clients to think in deadlines; a call without one waits indefinitely, and the gRPC documentation recommends always setting one.
- Resilience4j's TimeLimiter and Polly's timeout strategy wrap calls with time limits in Java and .NET.
- PostgreSQL's `statement_timeout` and `lock_timeout` settings abort queries and lock waits that run too long.
- Envoy and other proxies apply per-route request timeouts and idle timeouts.
- Netflix Hystrix wrapped every dependency call in a timeout by default.

## Related patterns

- [Deadline Propagation](../deadline-propagation/): passes the remaining time budget to downstream services so nested timeouts agree.
- [Retry](../retry/): often the next step after a timeout on an idempotent call.
- [Circuit Breaker](../circuit-breaker/): counts timeouts as failures and stops calling a dependency that keeps timing out.
- [Bulkhead](../bulkhead/): limits concurrency where the timeout limits duration.
- [Fallback](../fallback/): what to return when time runs out.
- [Hedged Requests](../hedged-requests/): reduces tail latency without waiting for a timeout.
- [Fail Fast](../fail-fast/): the broader principle of reporting failure early rather than hanging.

## References and further reading

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. Timeouts are one of its core stability patterns. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Marc Brooker, "Timeouts, retries, and backoff with jitter", Amazon Builders' Library. <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- gRPC, "gRPC and Deadlines", gRPC blog. <https://grpc.io/blog/deadlines/>
- Jeffrey Dean and Luiz André Barroso, "The Tail at Scale", *Communications of the ACM* 56(2), 2013. <https://doi.org/10.1145/2408776.2408794>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 22, "Addressing Cascading Failures". <https://sre.google/sre-book/addressing-cascading-failures/>
- MDN Web Docs, "AbortSignal: timeout() static method". <https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static>
- Polly documentation, "Timeout resilience strategy". <https://www.pollydocs.org/strategies/timeout.html>
- Resilience4j documentation, "TimeLimiter". <https://resilience4j.readme.io/docs/timeout>
- PostgreSQL documentation, "Client Connection Defaults" (`statement_timeout`, `lock_timeout`). <https://www.postgresql.org/docs/current/runtime-config-client.html>
- Wikipedia, "Timeout (computing)". <https://en.wikipedia.org/wiki/Timeout_(computing)>
