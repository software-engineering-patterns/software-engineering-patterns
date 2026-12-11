---
title: Fallback
slug: fallback
category: resilience
kind: pattern
summary: When an operation fails, return a prepared alternative result, such as a cached value, a default, or a simpler computation, instead of propagating the error.
aliases:
  - Fallback Response
  - Plan B
tags:
  - fault-tolerance
  - distributed-systems
  - error-handling
related:
  - circuit-breaker
  - graceful-degradation
  - timeout
  - retry
  - failover
  - static-stability
  - special-case
  - cache-aside
---

# Fallback

## Summary

A fallback is the answer you give when the real answer is not available. When a call fails, times out, or is rejected by a circuit breaker, the caller returns a substitute it prepared in advance: the last known good value, a sensible default, an empty but valid result, or the output of a cheaper path. The user gets something useful, and the failure stays local.

## Also known as

Fallback response, Plan B. Hystrix called the method that produces it `getFallback`.

## Intent

Contain the failure of a single dependency by defining, ahead of time, what an acceptable substitute result looks like, and by returning that substitute in a way the rest of the system can recognize.

## Problem

A product detail page in an online store calls five services: catalog, pricing, inventory, reviews, and recommendations. One evening the recommendations service starts timing out. The page handler awaits all five calls together, so when recommendations throws, the whole page returns a `500`. Customers cannot see a product, let alone buy it, because a "you might also like" carousel is broken.

The error handling is technically correct: something failed, and the failure was reported. It is also commercially absurd. The page has a clear hierarchy of importance, and the code does not express it. Nobody decided what the page should do without recommendations, so the default became "nothing works."

The fix is to make that decision explicitly, per dependency: without recommendations, show bestsellers from a cached list; without reviews, hide the reviews section; without live inventory, show "check availability at checkout"; without pricing, fail, because showing a wrong price is worse than showing nothing.

## Context and forces

- **Dependencies fail independently.** In a service with several downstream calls, some dependency is degraded most of the time.
- **Users value partial answers.** A page without a carousel is far better than an error page.
- **Some data must never be substituted.** A stale price, a default account balance, or a guessed authorization decision can cause real harm.
- **Fallbacks are rarely exercised.** Code that only runs during an outage is the code least likely to work during an outage.
- **Fallbacks can fail too.** A fallback that calls another remote service has the same failure modes as the original.
- **Callers need to know.** Hiding a fallback completely makes the system look healthy when it is not, and can poison caches or downstream decisions.

## Solution

Wrap each call to a non-critical dependency so that, on failure, it returns a substitute instead of throwing. Decide the substitute together with product owners, because it is a business decision more than a technical one.

Common kinds of fallback, roughly from most to least useful:

- **Last known good value.** Serve a cached copy of the most recent successful response, possibly stale. Works well for catalogs, configuration, and recommendations.
- **Static or precomputed default.** A curated list of bestsellers, a default shipping estimate, a generic banner.
- **Cheaper computation.** A simple rule-based answer in place of a machine learning model, or a local approximation in place of a remote call.
- **Empty but valid result.** An empty list, often built as a [Special Case](../special-case/) object, so the caller can render "no recommendations" without special handling.
- **Deferred action.** Accept the request and finish it later, such as queuing a payment or an email.
- **Fail fast with a clear error.** For data that must be correct, the right fallback is an explicit, well-described failure.

The participants are:

- **Caller**: the code that needs a result.
- **Primary operation**: the normal path, usually protected by a [Timeout](../timeout/) and often by a [Circuit Breaker](../circuit-breaker/).
- **Fallback provider**: produces the substitute. It should be local, fast, and unable to fail in the same way as the primary.
- **Result marker**: a field or type that tells the caller whether it got the real answer or the substitute.

Fallback is a per-call mechanism. [Graceful Degradation](../graceful-degradation/) is the system-wide strategy that decides which features may be reduced, and fallbacks are one of its main tools. [Failover](../failover/) is different again: it sends the same request to a redundant copy of the same service, expecting a full answer, while a fallback accepts a lesser one.

## Structure

```mermaid
flowchart TD
    A[Caller] --> B[Primary call with timeout]
    B -->|success| C[Store as last known good]
    C --> D[Return result, source: live]
    B -->|error, timeout, or circuit open| E{Last known good available and fresh enough?}
    E -->|yes| F[Return cached result, source: stale]
    E -->|no| G[Return static default, source: default]
```

The caller always goes through the wrapper. A successful call refreshes the last known good copy as a side effect, so the fallback is continuously maintained by normal traffic. On failure, the wrapper walks down a short chain of substitutes and labels the result with where it came from.

## Example

The helper below runs a primary operation with a timeout and walks a chain of fallbacks. Every result carries its `source`, so the page can render accordingly and metrics can count how often each path is used.

```typescript
export type ResultSource = "live" | "stale" | "default";

export interface Sourced<T> {
  value: T;
  source: ResultSource;
  error?: unknown;
}

export interface FallbackOptions<T> {
  name: string;
  timeoutMs: number;
  lastKnownGood?: { get(): T | undefined; set(value: T): void };
  defaultValue: () => T;
  shouldFallback?: (error: unknown) => boolean;
  onFallback?: (name: string, source: ResultSource, error: unknown) => void;
}

export async function withFallback<T>(
  primary: (signal: AbortSignal) => Promise<T>,
  options: FallbackOptions<T>,
): Promise<Sourced<T>> {
  try {
    const value = await primary(AbortSignal.timeout(options.timeoutMs));
    options.lastKnownGood?.set(value);
    return { value, source: "live" };
  } catch (error) {
    if (options.shouldFallback && !options.shouldFallback(error)) throw error;

    const cached = options.lastKnownGood?.get();
    if (cached !== undefined) {
      options.onFallback?.(options.name, "stale", error);
      return { value: cached, source: "stale", error };
    }
    options.onFallback?.(options.name, "default", error);
    return { value: options.defaultValue(), source: "default", error };
  }
}

export class TtlCache<T> {
  private entry?: { value: T; storedAt: number };

  constructor(private readonly maxAgeMs: number, private readonly now: () => number = Date.now) {}

  get(): T | undefined {
    if (!this.entry || this.now() - this.entry.storedAt > this.maxAgeMs) return undefined;
    return this.entry.value;
  }

  set(value: T): void {
    this.entry = { value, storedAt: this.now() };
  }
}
```

Here is the product page. Recommendations and reviews have fallbacks; pricing deliberately does not. Recommendations fall back to yesterday's bestsellers, which a deploy step writes into the service's own bundle so the fallback has no remote dependency.

```typescript
interface ProductSummary { sku: string; name: string; imageUrl: string }
interface Review { author: string; rating: number; text: string }
interface Price { amountCents: number; currency: string }

const BESTSELLERS: readonly ProductSummary[] = loadBundledBestsellers();
const recommendationCache = new Map<string, TtlCache<ProductSummary[]>>();

class HttpError extends Error {
  constructor(public readonly status: number) {
    super(`HTTP ${status}`);
  }
}

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new HttpError(response.status);
  return (await response.json()) as T;
}

function cacheFor(sku: string): TtlCache<ProductSummary[]> {
  let cache = recommendationCache.get(sku);
  if (!cache) recommendationCache.set(sku, (cache = new TtlCache<ProductSummary[]>(6 * 60 * 60 * 1000)));
  return cache;
}

const logFallback = (name: string, source: ResultSource, error: unknown) =>
  metrics.increment("fallback_used_total", { dependency: name, source, error: String(error) });

async function loadProductPage(sku: string) {
  const [price, recommendations, reviews] = await Promise.all([
    // No fallback: a wrong price is worse than no page.
    getJson<Price>(`https://pricing.internal/v1/prices/${sku}`, AbortSignal.timeout(800)),
    withFallback(
      (signal) => getJson<ProductSummary[]>(`https://recs.internal/v1/similar/${sku}`, signal),
      {
        name: "recommendations",
        timeoutMs: 300,
        lastKnownGood: cacheFor(sku),
        defaultValue: () => BESTSELLERS.filter((p) => p.sku !== sku).slice(0, 8),
        onFallback: logFallback,
      },
    ),
    withFallback(
      (signal) => getJson<Review[]>(`https://reviews.internal/v1/products/${sku}/reviews`, signal),
      {
        name: "reviews",
        timeoutMs: 400,
        defaultValue: () => [],
        // A 404 means "no reviews yet", which is a real answer, not a failure.
        shouldFallback: (error) => !(error instanceof HttpError && error.status === 404),
        onFallback: logFallback,
      },
    ),
  ]);

  return {
    sku,
    price,
    recommendations: recommendations.value,
    recommendationsTitle: recommendations.source === "live" ? "You might also like" : "Popular right now",
    reviews: reviews.value,
    reviewsUnavailable: reviews.source !== "live",
  };
}

declare function loadBundledBestsellers(): ProductSummary[];
declare const metrics: { increment(name: string, labels: Record<string, string>): void };
```

Note how the page changes its own wording when it serves the default list, and shows "reviews are temporarily unavailable" rather than "no reviews yet." The fallback is honest. In practice, a 404 for reviews would also be handled before reaching `withFallback`; the `shouldFallback` hook here shows the principle that not every error deserves a substitute.

## When to use

- A dependency enriches a response but is not essential to its core purpose.
- A reasonable substitute exists: recent data, a curated default, an empty state, or a cheaper calculation.
- Users or downstream systems are better served by a partial answer than by an error.
- The dependency is behind a circuit breaker, which needs something to return while open.
- The fallback can be produced locally, without another network call that could fail the same way.

## When to not use

- For data where a wrong or stale answer causes harm: prices at checkout, account balances, authorization and permission checks, medical or safety data.
- When the fallback path depends on the same infrastructure as the primary (the same database, network, or region), so both fail together.
- When the fallback is far more expensive than the primary, such as falling back from a cache to a full database scan, which turns a small failure into an overload.
- When nobody will notice that the fallback is in use. Silent fallbacks can run for months and hide real defects; if you cannot monitor it, prefer a clear error.
- As a way to avoid deciding on error semantics. "Return null on any exception" is [Error Hiding](../error-hiding/), not a fallback.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Keeps the main experience working when a non-critical dependency fails | Stale or default data can mislead users or downstream systems |
| Contains failure locally instead of cascading it | Fallback code paths are rarely exercised and can rot |
| Pairs naturally with circuit breakers and timeouts | Adds a mode that must be designed, tested, and monitored |
| Makes business priorities explicit in code | Can mask outages if fallback use is not tracked and alerted on |
| Often cheap when the fallback is a cache or constant | Fallbacks that call other services add new failure modes and load |

The central tension is between availability and correctness. Every fallback trades the right answer for an available one, and that trade is fine for a carousel and dangerous for a balance. Amazon's Builders' Library goes further and argues that many fallback strategies are themselves risky, because they are rarely tested and change system behavior at exactly the worst moment. Its advice is to prefer designs where the "fallback" path is the one exercised all the time, for example by always serving from a locally refreshed copy. Keep fallbacks simple, local, and visible, and refuse to add them for data that must be correct.

## Implementation notes

- **Label substituted results.** Return a source marker or a distinct type so callers, caches, and logs can tell real from substitute. Do not write fallback values back into shared caches as if they were fresh.
- **Bound staleness.** Decide how old a last known good value may be, and fall through to the default or an error beyond that age.
- **Keep fallbacks local.** A fallback that makes a network call needs its own timeout and its own fallback, and that chain gets long fast. Prefer constants, bundled data, and in-process caches.
- **Exercise them continuously.** Run fallback paths in tests, in [Chaos Engineering](../chaos-engineering/) experiments, and ideally in production through a small percentage of traffic or [Game Day](../game-day/) drills.
- **Count and alert.** A metric for fallback use per dependency is often the earliest sign of trouble.
- **Choose what triggers it.** Timeouts, connection errors, `5xx` responses, and open circuits should trigger a fallback; caller bugs such as `400` responses usually should not.

## Known uses

- Netflix Hystrix made fallbacks a first-class part of every command, alongside timeouts, bulkheads, and circuit breakers.
- Resilience4j and Spring Cloud Circuit Breaker let you attach fallback methods to decorated calls.
- Polly for .NET provides a fallback strategy that can be composed with retry and circuit breaker strategies.
- Content delivery networks can serve stale cached content when the origin fails, using the `stale-if-error` cache directive.

## Related patterns

- [Circuit Breaker](../circuit-breaker/): decides when to stop calling a dependency; the fallback decides what to return instead.
- [Graceful Degradation](../graceful-degradation/): the system-wide strategy that fallbacks implement call by call.
- [Timeout](../timeout/): turns hangs into failures that can trigger a fallback.
- [Retry](../retry/): tries the primary again first; a fallback is what happens when retries are exhausted or inappropriate.
- [Failover](../failover/): switches to a redundant replica for a full answer, rather than accepting a lesser one.
- [Static Stability](../static-stability/): designs systems to keep working on existing state, reducing the need for fallback modes.
- [Special Case](../special-case/): a convenient shape for empty-but-valid fallback results.
- [Cache-Aside](../cache-aside/): a common source of last known good values.

## References and further reading

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Netflix, Hystrix wiki, "How it Works", including fallback semantics. <https://github.com/Netflix/Hystrix/wiki/How-it-Works>
- Jacob Gabrielson, "Avoiding fallback in distributed systems", Amazon Builders' Library. <https://aws.amazon.com/builders-library/avoiding-fallback-in-distributed-systems/>
- Polly documentation, "Fallback resilience strategy". <https://www.pollydocs.org/strategies/fallback.html>
- Microsoft, "Circuit Breaker pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 22, "Addressing Cascading Failures". <https://sre.google/sre-book/addressing-cascading-failures/>
- AWS Well-Architected Framework, Reliability Pillar, "REL05-BP01 Implement graceful degradation to transform applicable hard dependencies into soft dependencies". <https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_mitigate_interaction_failure_graceful_degradation.html>
- M. Nottingham, RFC 5861, "HTTP Cache-Control Extensions for Stale Content", 2010. <https://www.rfc-editor.org/rfc/rfc5861>
