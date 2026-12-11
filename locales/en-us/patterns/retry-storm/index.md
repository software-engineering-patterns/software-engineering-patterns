---
title: Retry Storm
slug: retry-storm
category: anti-patterns
kind: anti-pattern
summary: Clients retry failed requests so aggressively that the extra traffic keeps a struggling service from recovering.
aliases:
  - Retry Amplification
  - Retry Avalanche
tags:
  - resilience
  - performance
  - distributed-systems
  - overload
related:
  - retry
  - exponential-backoff-with-jitter
  - circuit-breaker
  - load-shedding
  - timeout
  - deadline-propagation
  - backpressure
  - idempotency-key
---

# Retry Storm

## Summary

A retry storm happens when many clients respond to failures from a service by retrying, immediately and repeatedly, so that the service receives several times its normal load at exactly the moment it is least able to handle it. Retries that were meant to hide a brief glitch instead turn a short slowdown into a prolonged outage. The problem compounds in deep call chains, where each layer retries independently and the multiplication grows exponentially with depth.

## Also known as

Microsoft's Azure performance antipatterns catalog calls it Retry Storm. Related terms include "retry amplification" for the multiplication across layers, and the [thundering herd problem](https://en.wikipedia.org/wiki/Thundering_herd_problem) for many clients acting in lockstep. Research on [metastable failures](https://www.usenix.org/conference/osdi22/presentation/huang-lexiang) identifies retries as a classic sustaining effect: the system stays down even after the original trigger is gone.

## Symptoms

- **Request rate rises when errors rise.** Graphs of incoming requests and error rates move together. A healthy system sees roughly constant demand regardless of its own error rate.
- **The outage outlives its cause.** A database failover takes 20 seconds, but the service stays overloaded for 20 minutes after the database is back.
- **Most traffic during the incident is retries.** Logs show the same request identifiers, or the same idempotency keys, arriving again and again.
- **Synchronized spikes.** Load arrives in waves at fixed intervals (every 1 second, every 5 seconds) because clients use identical, unjittered retry delays.
- **Recovery only after clients stop.** The service recovers when someone blocks traffic, restarts the callers, or deploys a configuration change that disables retries.
- **Deep call chains with retries at every hop.** The gateway, the backend-for-frontend, the domain service, and the database driver each have their own retry policy.

## Causes

- **Retrying on every error.** Retrying a `503 Service Unavailable` or a timeout from an overloaded service adds load to the very thing that is overloaded.
- **No delay, or a fixed delay.** Immediate retries, or retries at the same fixed interval from every client, synchronize into bursts.
- **Unlimited or generous attempt counts.** "Retry until it works" loops never give up.
- **Retries at multiple layers.** If each of three layers makes up to 4 attempts, one user request can become 4 × 4 × 4 = 64 calls to the bottom service.
- **Timeouts shorter than the work.** A client that times out after 1 second and retries, against a service that takes 2 seconds under load, abandons work the server is still doing and adds more of it.
- **Copy-pasted resilience defaults.** Libraries make it easy to add a retry policy, and teams add one everywhere without considering the whole system.

## Consequences

- **Load amplification.** The service sees a multiple of its real demand during an incident, often enough to push it from degraded to down.
- **Prolonged outages.** Even after the root cause is fixed, the backlog of retries keeps the service saturated. This is a [cascading failure](https://en.wikipedia.org/wiki/Cascading_failure) sustained by its own clients.
- **Wasted work.** Servers process requests whose callers have already given up and retried, so useful throughput falls even as total work rises.
- **Duplicate side effects.** Retrying non-idempotent operations creates duplicate orders, charges, or messages.
- **Noisy, confusing telemetry.** Request counts inflate and error rates look worse than the real user impact, which slows diagnosis.

## Example

A mobile app calls an API gateway, which calls an order service, which calls an inventory service. Each layer was written by a different team, and each added its own "safe" retry loop: three retries, a fixed 100-millisecond pause, on any error.

```typescript
async function withRetry<T>(operation: () => Promise<T>, retries = 3): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= retries) throw error;
      await new Promise((resolve) => setTimeout(resolve, 100)); // fixed delay, no jitter
    }
  }
}

// Order service: reserves stock for each line, retrying every failure.
export async function reserveStock(orderId: string, sku: string, quantity: number): Promise<void> {
  await withRetry(async () => {
    const response = await fetch("https://inventory.internal/reservations", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ orderId, sku, quantity }),
      signal: AbortSignal.timeout(1_000),
    });
    if (!response.ok) throw new Error(`inventory returned ${response.status}`);
  });
}
```

The gateway wraps its call to the order service in the same `withRetry`, and the mobile app retries too. One day the inventory database slows down and reservations start taking 1.5 seconds. Every call now times out at 1 second, so each user request produces 4 attempts at the order service, each of which makes 4 attempts at inventory: 16 inventory calls per gateway attempt, and 64 per tap in the app. Inventory traffic jumps more than tenfold within a minute, the database slows further, and the system locks into a state where nearly all work is retries of abandoned requests. Fixing the database does not help until the retries drain.

## Refactored solution

Retries are useful; uncontrolled retries are the problem. The refactored client applies several controls together:

1. **Retry only errors that are likely transient**, and never `4xx` responses other than `408` and `429`.
2. **Use [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/)** so retries spread out instead of arriving in waves.
3. **Honor `Retry-After`** when the server sends it.
4. **Use a retry budget** that caps retries to a fraction of normal traffic per client. When the dependency is failing broadly, the budget runs dry and the client fails fast instead of amplifying.
5. **Respect the caller's deadline** so no retry starts after the caller has already given up (see [Deadline Propagation](../deadline-propagation/)).
6. **Retry at one layer only**, and mark responses so that upstream layers know not to retry again.

```typescript
// Token-bucket retry budget: each success earns a fraction of a token; each retry spends one.
export class RetryBudget {
  private tokens: number;

  constructor(private readonly maxTokens = 10, private readonly tokenRatio = 0.1) {
    this.tokens = maxTokens;
  }

  onSuccess(): void {
    this.tokens = Math.min(this.maxTokens, this.tokens + this.tokenRatio);
  }

  tryAcquire(): boolean {
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}

class HttpError extends Error {
  constructor(public readonly status: number, public readonly retryAfterMs?: number) {
    super(`HTTP ${status}`);
  }
}

const RETRYABLE_STATUS = new Set([408, 429, 502, 503, 504]);

function isRetryable(error: unknown): boolean {
  if (error instanceof HttpError) return RETRYABLE_STATUS.has(error.status);
  return error instanceof TypeError || (error instanceof DOMException && error.name === "TimeoutError");
}

function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return seconds * 1_000;
  const date = Date.parse(header);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

interface RetryOptions {
  maxAttempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
  deadline: number; // epoch milliseconds by which the caller needs an answer
  budget: RetryBudget;
}

export async function callWithRetry<T>(operation: (signal: AbortSignal) => Promise<T>, options: RetryOptions): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const remaining = options.deadline - Date.now();
    if (remaining <= 0) throw new Error("deadline exceeded");
    try {
      const result = await operation(AbortSignal.timeout(remaining));
      options.budget.onSuccess();
      return result;
    } catch (error) {
      if (!isRetryable(error) || attempt >= options.maxAttempts || !options.budget.tryAcquire()) throw error;
      const backoff = Math.min(options.maxDelayMs, options.baseDelayMs * 2 ** (attempt - 1));
      const serverHint = error instanceof HttpError ? error.retryAfterMs : undefined;
      const delay = Math.max(serverHint ?? 0, Math.random() * backoff); // full jitter, never sooner than Retry-After
      if (Date.now() + delay >= options.deadline) throw error;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}
```

The order service now owns the only retry policy for inventory calls. It tells its own callers not to retry by returning `503` with a `Retry-After` header, and the gateway and app are configured to retry only on connection failures that never reached the order service.

```typescript
const inventoryBudget = new RetryBudget(10, 0.1); // retries limited to roughly 10% of successful traffic

export async function reserveStock(orderId: string, sku: string, quantity: number, deadline: number): Promise<void> {
  await callWithRetry(
    async (signal) => {
      const response = await fetch("https://inventory.internal/reservations", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": `${orderId}:${sku}` },
        body: JSON.stringify({ orderId, sku, quantity }),
        signal,
      });
      if (!response.ok) throw new HttpError(response.status, parseRetryAfter(response.headers.get("retry-after")));
    },
    { maxAttempts: 3, baseDelayMs: 100, maxDelayMs: 2_000, deadline, budget: inventoryBudget },
  );
}
```

With these changes the worst case during the same slowdown is roughly 1.1 inventory calls per user request rather than 64. The idempotency key makes retries safe for a side-effecting call (see [Idempotency Key](../idempotency-key/)), and the deadline prevents retries the user will never see.

For sustained failures, add a [Circuit Breaker](../circuit-breaker/) in front of the dependency: the retry budget limits amplification, and the breaker stops calls entirely until probes succeed. On the server side, [Load Shedding](../load-shedding/) rejects excess work cheaply and early, which keeps the server healthy enough to answer the requests it accepts. Distinguish these clearly: [Retry](../retry/) is the client-side pattern that recovers from brief faults; a retry storm is what retry becomes without budgets, backoff, and layering discipline; the circuit breaker and load shedding are the safety valves on each side.

Further implementation advice:

- **Count retries in your metrics.** Emit separate counters for first attempts and retries. A rising ratio is an early warning.
- **Test with fault injection.** Slow a dependency in a staging environment and measure how request volume changes. If it rises, you have a storm in waiting.
- **Put jitter on everything periodic.** Reconnect loops, cache refreshes, and cron-style jobs synchronize too.
- **Make timeouts consistent with the call chain.** Inner timeouts must be shorter than outer ones, or the outer layer retries work the inner layer is still doing.

## When to use

Aggressive retrying can be an acceptable, deliberate choice in narrow cases:

- **A single client calling a service with huge spare capacity.** A command-line tool retrying a download a few times cannot overload a content delivery network.
- **Retries against independent replicas.** Hedged or retried requests sent to a different replica, with a strict budget, can lower tail latency without amplifying load on any one server (see [Hedged Requests](../hedged-requests/)).
- **Connection establishment failures that never reached the server.** Retrying a failed DNS lookup or refused connection a couple of times adds almost no server load.
- **Offline-first clients with backoff.** A mobile app syncing in the background may retry indefinitely, as long as it backs off to long intervals and jitters.

## When to not use

- **When many clients share one dependency.** Their retries add up, and the dependency sees the sum.
- **When the error signals overload.** `503`, `429`, and timeouts often mean "send less", not "send again".
- **When several layers already retry.** Pick one layer and remove the rest.
- **When the operation is not idempotent.** Without an idempotency key, retries create duplicate side effects.
- **When the caller's deadline has passed.** A retry nobody will wait for is pure waste.

## Related patterns

- [Retry](../retry/): the legitimate pattern this anti-pattern corrupts.
- [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/): spreads retries over time so clients do not synchronize.
- [Circuit Breaker](../circuit-breaker/): stops calls entirely during sustained failure, ending the storm at the source.
- [Load Shedding](../load-shedding/): server-side protection that rejects excess work cheaply.
- [Timeout](../timeout/): bounds each attempt; mismatched timeouts across layers are a common trigger.
- [Deadline Propagation](../deadline-propagation/): passes the remaining time budget down the call chain so no layer retries past it.
- [Backpressure](../backpressure/): signals producers to slow down instead of retrying harder.
- [Idempotency Key](../idempotency-key/): makes retries of side-effecting operations safe.

## References and further reading

- Microsoft, "Retry Storm antipattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/retry-storm/>
- Microsoft, "Retry pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/retry>
- Marc Brooker, "Timeouts, retries, and backoff with jitter", Amazon Builders' Library. <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 22, "Addressing Cascading Failures", which discusses retry budgets and per-request retry limits. <https://sre.google/sre-book/addressing-cascading-failures/>
- Lexiang Huang and colleagues, "Metastable Failures in the Wild", 16th USENIX Symposium on Operating Systems Design and Implementation (OSDI), 2022. <https://www.usenix.org/conference/osdi22/presentation/huang-lexiang>
- Nathan Bronson and colleagues, "Metastable Failures in Distributed Systems", Workshop on Hot Topics in Operating Systems (HotOS), 2021.
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- R. Fielding, M. Nottingham, and J. Reschke (editors), "HTTP Semantics", RFC 9110, IETF, 2022, which defines the `Retry-After` header and the `503` status code. The `429` status code comes from RFC 6585. <https://www.rfc-editor.org/rfc/rfc9110>
- Wikipedia, "Thundering herd problem". <https://en.wikipedia.org/wiki/Thundering_herd_problem>
