---
title: Hedged Requests
slug: hedged-requests
category: resilience
kind: pattern
summary: Send a request to one replica, and if it has not answered within a typical latency, send a copy to another replica and use whichever answers first.
aliases:
  - Request Hedging
  - Speculative Retry
  - Backup Requests
tags:
  - tail-latency
  - distributed-systems
  - performance
  - replication
related:
  - retry
  - timeout
  - deadline-propagation
  - request-coalescing
  - load-shedding
  - idempotency-key
  - bulkhead
---

# Hedged Requests

## Summary

A hedged request starts by calling one replica of a service. If no answer arrives within a short delay, usually around the 95th-percentile latency, the client sends the same request to a second replica, takes the first response that comes back, and cancels the other. You pay a few percent of extra load to cut off the slow tail of the latency distribution.

## Also known as

Request Hedging, Backup Requests, and, in Apache Cassandra, Speculative Retry (also called rapid read protection). Dean and Barroso describe hedged requests together with a close variant, tied requests, in which both copies are sent at once and the servers cancel each other.

## Intent

Make the slowest few percent of requests about as fast as the typical request, by racing a redundant copy against a straggler instead of waiting for it, while keeping the added load small and bounded.

## Problem

Picture a product page that needs data from 40 backend calls: prices, stock, reviews, shipping estimates. Each backend is fast on average. Its median latency is 8 ms and its 99th [percentile](https://en.wikipedia.org/wiki/Percentile) is 120 ms, because now and then a server pauses for garbage collection, a disk queue spikes, a noisy neighbor steals the CPU, or a background compaction runs.

One slow call in a hundred sounds harmless. But the page waits for all 40 calls, so the page is slow whenever any one of them is slow. The chance that all 40 avoid the 1% tail is 0.99 to the power of 40, roughly 67%. A third of page views now take at least 120 ms, even though every individual service meets its own latency target. Fan-out turns rare stragglers into the common case. Dean and Barroso call this effect "the tail at scale".

You cannot fix this by making each server faster in the tail. Pauses come from shared hardware, maintenance work, queueing, and the operating system; you can reduce them, but never remove them. What you can exploit is that the slowness is usually local and temporary. The replica that is stuck in a garbage-collection pause right now is a bad choice, while another replica holding the same data is probably fine.

A plain [Timeout](../timeout/) followed by a [Retry](../retry/) does not help much. If the timeout is short, you abandon requests that were about to finish and double the work. If it is long, you have already waited out most of the tail before the retry even starts.

## Context and forces

- **Tail latency dominates fan-out.** The more calls a request depends on, the more the slowest one decides the user's experience.
- **Variability is mostly transient.** A given replica is slow for milliseconds or seconds, not forever, and different replicas are rarely slow at the same moment.
- **Redundant work costs capacity.** Every extra copy consumes CPU, network, and database time. Sent carelessly, duplicates can double the load and create the very slowness you were trying to avoid.
- **Only some operations are safe to duplicate.** Reads are usually harmless to run twice. Writes, charges, and anything with side effects are not, unless they carry an [Idempotency Key](../idempotency-key/).
- **Waiting a little is cheap.** Most requests finish quickly. Delaying the hedge until the typical request would already have answered means you only duplicate the few that are actually slow.
- **Cancellation is not guaranteed.** The losing copy may already be running on the server. Canceling it saves resources only if the server honors cancellation.

## Solution

Issue the request to one replica and start a timer. If the response arrives before the timer fires, you are done and no extra work was sent. If the timer fires first, send a second copy to a different replica. Use whichever response arrives first and cancel the other. Optionally repeat for a third copy, though two is enough in most systems.

The delay is the key parameter. Dean and Barroso suggest deferring the hedge until the first request has been outstanding for more than the 95th-percentile expected latency for that class of request. That limits extra load to roughly 5% of requests while cutting most of the tail. In their paper's benchmark, reading 1,000 keys spread over 100 servers, hedging after a 10 ms delay reduced 99.9th-percentile latency from 1,800 ms to 74 ms while sending only 2% more requests.

The participants are:

- **Client**: needs one answer and does not care which replica gives it.
- **Hedging policy**: holds the delay (often adaptive, derived from recent latencies), the maximum number of copies, and the rule for which failures trigger an immediate extra attempt.
- **Replica set**: two or more servers that can each answer the request equivalently.
- **Hedge budget**: a limiter that caps hedges at a small fraction of total traffic, so hedging switches itself off when the whole system is slow rather than one replica.
- **Cancellation channel**: how the client tells losing attempts to stop, such as an `AbortSignal`, an HTTP/2 `RST_STREAM`, or a gRPC cancellation.

The budget deserves emphasis. When one replica is slow, a hedge rescues the request. When every replica is slow because the system is overloaded, hedging every request doubles the load and makes things worse. A budget that allows hedges for, say, 5% of requests keeps the pattern helpful in the first case and harmless in the second.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Hedging policy
    participant A as Replica A
    participant B as Replica B
    C->>H: get(product 42)
    H->>A: request (attempt 1)
    Note over H: wait hedge delay (p95, e.g. 15 ms)
    H->>H: budget allows a hedge?
    H->>B: request (attempt 2)
    B-->>H: response
    H-->>C: response from B
    H-)A: cancel attempt 1
```

The client calls the hedging policy, which forwards the request to replica A and waits. Replica A is stuck, so after the hedge delay the policy checks the budget and sends the same request to replica B. B answers first; the policy returns B's answer to the client and cancels the outstanding attempt on A. If A had answered within the delay, B would never have been contacted.

## Example

This TypeScript implementation races attempts against a hedge delay derived from recent latencies, caps hedges with a ratio budget, launches the next attempt immediately when one fails fast, and aborts the losers.

```typescript
export class LatencyTracker {
  private readonly samples: number[] = [];
  constructor(private readonly capacity = 500, private readonly fallbackMs = 50) {}

  record(ms: number): void {
    this.samples.push(ms);
    if (this.samples.length > this.capacity) this.samples.shift();
  }

  percentile(p: number): number {
    if (this.samples.length < 50) return this.fallbackMs; // not enough data yet
    const sorted = [...this.samples].sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
  }
}

/** Each primary request earns a fraction of a token; each hedge spends one. */
export class HedgeBudget {
  private tokens: number;
  constructor(private readonly ratio = 0.05, private readonly maxTokens = 10) {
    this.tokens = maxTokens;
  }
  onRequest(): void {
    this.tokens = Math.min(this.maxTokens, this.tokens + this.ratio);
  }
  tryAcquire(): boolean {
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}

export interface HedgeOptions {
  replicas: readonly string[];
  maxAttempts: number;
  hedgeDelayMs: number;
  budget: HedgeBudget;
  tracker: LatencyTracker;
  signal?: AbortSignal;
}

export function hedged<T>(
  attempt: (replica: string, signal: AbortSignal) => Promise<T>,
  options: HedgeOptions,
): Promise<T> {
  const { replicas, maxAttempts, hedgeDelayMs, budget, tracker, signal } = options;
  options.budget.onRequest();

  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);

    const controllers: AbortController[] = [];
    const errors: unknown[] = [];
    let launched = 0;
    let failed = 0;
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = () => {
      done = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", onCallerAbort);
      for (const c of controllers) c.abort(new Error("hedge lost the race"));
    };
    const onCallerAbort = () => {
      if (done) return;
      finish();
      reject(signal!.reason);
    };
    signal?.addEventListener("abort", onCallerAbort, { once: true });

    const launch = () => {
      if (done || launched >= maxAttempts) return;
      const replica = replicas[launched % replicas.length];
      const controller = new AbortController();
      controllers.push(controller);
      launched++;
      const startedAt = performance.now();

      attempt(replica, controller.signal).then(
        (value) => {
          if (done) return;
          tracker.record(performance.now() - startedAt);
          finish();
          resolve(value);
        },
        (error: unknown) => {
          if (done) return;
          errors.push(error);
          failed++;
          if (launched < maxAttempts) {
            clearTimeout(timer); // failed fast: do not wait for the timer
            launch();
          } else if (failed === launched) {
            finish();
            reject(new AggregateError(errors, "all hedged attempts failed"));
          }
        },
      );

      clearTimeout(timer);
      if (launched < maxAttempts) {
        timer = setTimeout(() => {
          if (!done && budget.tryAcquire()) launch();
        }, hedgeDelayMs);
      }
    };

    launch();
  });
}
```

Here is the helper in use for a product catalog served by three read replicas. The hedge delay is the current 95th percentile, recomputed per call, and the caller's own deadline is respected through `signal`.

```typescript
interface Product { sku: string; name: string; priceCents: number; stock: number }

const catalogReplicas = [
  "https://catalog-a.internal.example.com",
  "https://catalog-b.internal.example.com",
  "https://catalog-c.internal.example.com",
] as const;

const catalogLatency = new LatencyTracker(1_000, 40);
const catalogBudget = new HedgeBudget(0.05, 20);

export async function getProduct(sku: string, signal?: AbortSignal): Promise<Product> {
  // Rotate the starting replica so primaries spread across the set.
  const offset = Math.floor(Math.random() * catalogReplicas.length);
  const replicas = catalogReplicas.map((_, i) => catalogReplicas[(i + offset) % catalogReplicas.length]);

  return hedged(
    async (baseUrl, attemptSignal) => {
      const response = await fetch(`${baseUrl}/v1/products/${encodeURIComponent(sku)}`, {
        signal: AbortSignal.any([attemptSignal, AbortSignal.timeout(1_000)]),
      });
      if (!response.ok) throw new Error(`catalog ${baseUrl} returned ${response.status}`);
      return (await response.json()) as Product;
    },
    {
      replicas,
      maxAttempts: 2,
      hedgeDelayMs: catalogLatency.percentile(95),
      budget: catalogBudget,
      tracker: catalogLatency,
      signal,
    },
  );
}

const product = await getProduct("SKU-4417", AbortSignal.timeout(300));
console.log(`${product.name}: ${product.stock} in stock`);
```

A few details matter. The operation is a read, so running it twice is harmless. `maxAttempts: 2` means at most one hedge per call. The budget refills at 5% of requests, so a fleet-wide slowdown exhausts it quickly and hedging stops on its own. And the per-attempt timeout plus the caller's signal mean neither copy can outlive the caller's interest in the answer.

## When to use

- Read-mostly services with several equivalent replicas: key-value stores, search shards, caches, catalog and profile lookups.
- Requests that fan out to many backends, where the slowest call sets the overall latency.
- Latency distributions with a long, thin tail: a fast median and occasional stragglers caused by pauses, compaction, or noisy neighbors.
- Interactive paths where the 99th-percentile latency is part of a user-facing objective.
- Operations that are idempotent by nature, or made safe to repeat with an idempotency key.

## When to not use

- Non-idempotent writes, payments, or anything that sends an email or ships a box. Two copies mean two side effects.
- When there is only one replica, or all replicas share the bottleneck that causes slowness (the same overloaded primary database, for example).
- When the system is already near capacity. Extra copies push it over the edge; use [Load Shedding](../load-shedding/) or [Backpressure](../backpressure/) instead.
- When latency is uniformly high rather than long-tailed. If every request takes 200 ms, a hedge at the 95th percentile simply doubles the work.
- When the server cannot cancel work. Then every hedge costs a full duplicate request, and your budget must account for that.
- Expensive operations such as large analytical queries, where a duplicate costs far more than the latency it saves.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Cuts tail latency dramatically for a small, bounded amount of extra load | Adds load, which can amplify an overload if unbudgeted |
| Routes around transient, local slowness without needing to diagnose it | Only safe for idempotent operations |
| Works from the client side, without changing servers | Latency tracking, budgets, and cancellation add real complexity |
| Combines well with replication you already have for durability | Losing copies may finish anyway if cancellation is not honored |
| Gives a direct, tunable knob for p99 latency | Hides slow replicas, which can delay fixing the root cause |

The central tension is latency against load. A short hedge delay rescues more requests but sends more duplicates; a long one is cheaper but rescues fewer. Start with the 95th percentile, cap hedges with a budget, and measure both the latency improvement and the extra requests. Hedging is worth it when a few percent more traffic buys a large cut in the 99th or 99.9th percentile, and not when the extra copies start to raise the median.

## Implementation notes

- **Hedge on delay, retry on failure.** These are different triggers. A retry runs after an attempt has failed; a hedge runs while the first attempt is still in flight. The example does both: it hedges after the delay and launches the next attempt immediately if an attempt fails fast.
- **Pick a different replica.** A hedge to the same overloaded server is worthless. Rotate, or ask the load balancer to exclude the replica already tried.
- **Measure latency without bias.** Recording only winning attempts skews the percentile downward. Track the latency of first attempts separately when you can, and keep separate trackers per request class, because "get one product" and "search" have very different distributions.
- **Tie the copies together on the server.** Dean and Barroso's tied requests let each server tell the other, "I have started this; drop yours." This avoids duplicate work when both copies arrive at queues at the same time.
- **Propagate cancellation.** Pass the attempt's signal all the way down to the database driver, so a canceled hedge really stops. See [Deadline Propagation](../deadline-propagation/).
- **Do not confuse it with coalescing.** [Request Coalescing](../request-coalescing/) merges identical concurrent requests into one call; hedging deliberately duplicates one request. They can coexist: coalesce first, then hedge the single call that remains.
- **Watch the hedge rate.** Emit a metric for hedges sent and hedges that won. A rising hedge rate is an early warning that a replica is degrading.
- **Test with injected delays.** Make one fake replica sleep for 500 ms on 2% of calls, and assert that the 99th percentile collapses while the extra request rate stays near the budget.

## Known uses

- Google described hedged and tied requests in systems such as BigTable in "The Tail at Scale".
- gRPC supports a hedging policy in its service configuration, with `hedgingDelay`, `maxAttempts`, and throttling, as specified in gRPC proposal A6.
- Envoy proxy supports request hedging, including hedging on per-try timeouts.
- Polly for .NET offers a hedging resilience strategy, also exposed through Microsoft.Extensions.Http.Resilience.
- Apache Cassandra's `speculative_retry` table option sends a read to another replica when the first is slower than a configured percentile.

## Related patterns

- [Retry](../retry/): repeats after a failure; a hedge duplicates before any failure, triggered by delay.
- [Timeout](../timeout/): bounds every attempt, including the hedged copies.
- [Deadline Propagation](../deadline-propagation/): makes sure canceled hedges and expired requests stop doing work downstream.
- [Request Coalescing](../request-coalescing/): the opposite move, merging duplicate requests to cut load rather than adding a copy to cut latency.
- [Load Shedding](../load-shedding/): protects servers when hedges and retries push total load too high.
- [Idempotency Key](../idempotency-key/): makes otherwise unsafe operations tolerable to send more than once.
- [Bulkhead](../bulkhead/): caps how many concurrent hedges any one dependency can absorb.

## References and further reading

- Jeffrey Dean and Luiz André Barroso, "The Tail at Scale", *Communications of the ACM* 56(2), 2013. <https://doi.org/10.1145/2408776.2408794>
- gRPC, "Request Hedging" guide. <https://grpc.io/docs/guides/request-hedging/>
- gRPC proposal A6, "gRPC Retry Design", which specifies hedging policies. <https://github.com/grpc/proposal/blob/master/A6-client-retries.md>
- Envoy proxy documentation, "HTTP routing: Request hedging". <https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/http/http_routing>
- Polly documentation, "Hedging resilience strategy". <https://www.pollydocs.org/strategies/hedging.html>
- Ashish Vulimiri, Philip Brighten Godfrey, Radhika Mittal, Justine Sherry, Sylvia Ratnasamy, and Scott Shenker, "Low Latency via Redundancy", ACM CoNEXT, 2013.
- Marc Brooker, "Timeouts, retries, and backoff with jitter", Amazon Builders' Library. <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
