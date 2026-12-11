---
title: Circuit Breaker
slug: circuit-breaker
category: resilience
kind: pattern
summary: Stop calling a failing dependency for a while, fail fast instead, and probe carefully before trusting it again.
aliases:
  - Breaker
tags:
  - fault-tolerance
  - distributed-systems
  - microservices
  - stability
related:
  - retry
  - timeout
  - bulkhead
  - fallback
  - exponential-backoff-with-jitter
  - health-endpoint-monitoring
  - load-shedding
---

# Circuit Breaker

## Summary

A circuit breaker wraps calls to a remote dependency and watches them fail. When failures cross a threshold, the breaker "opens" and rejects further calls immediately, without touching the dependency. After a cool-down it lets a few trial calls through, and closes again only when those succeed. The result is that one sick service stops dragging every caller down with it.

## Also known as

Breaker. Some libraries call the whole mechanism a "fuse", although a fuse is one-shot and a breaker resets itself.

## Intent

Prevent a failing or slow dependency from exhausting the caller's resources, give the dependency room to recover, and turn slow, expensive failures into fast, cheap, explicit ones that the caller can handle.

## Problem

Imagine a checkout service that calls a payment provider over HTTP. One afternoon the provider starts taking 30 seconds to answer, and then times out. Every checkout request now holds a connection, a thread or event-loop slot, and a chunk of memory for 30 seconds before failing. Requests pile up behind it. The connection pool empties, the checkout service stops answering health checks, the load balancer marks it unhealthy, and the product pages that call checkout for a cart summary start hanging too.

Nothing in the checkout code was broken. A remote dependency got slow, and because every caller kept politely waiting and retrying, the slowness spread outward. This is a [cascading failure](https://en.wikipedia.org/wiki/Cascading_failure): a fault in one component overloads its neighbors, which then fail and overload theirs.

Two observations make the fix possible. First, when a dependency has failed the last 50 calls in a row, the 51st call will almost certainly fail too, so making it is pure waste. Second, the dependency is more likely to recover if its callers stop hammering it.

## Context and forces

- **Remote calls fail differently from local calls.** They can hang, time out, return errors, or succeed slowly. A local function never leaves you waiting 30 seconds for nothing.
- **Waiting is expensive.** Every blocked call holds resources: sockets, pool slots, memory, user patience.
- **Retries multiply load.** Retrying a struggling service is the right reflex for a transient blip and the wrong one for a sustained outage.
- **You still want the dependency back.** A permanent cut-off is easy; knowing when to try again is the hard part.
- **Callers need a clear signal.** "The payment provider is down, use the fallback" is far more useful than a generic timeout after 30 seconds.
- **False positives hurt.** A breaker that trips on a single error, or on errors caused by bad input, rejects healthy traffic.

## Solution

Put a stateful proxy in front of the dependency. The proxy is a small [finite-state machine](https://en.wikipedia.org/wiki/Finite-state_machine) with three states:

- **Closed.** Normal operation. Calls pass through. The breaker records successes and failures over a recent window. When the failure rate (or count) crosses a threshold, it moves to Open.
- **Open.** Calls fail immediately with a distinct "circuit open" error, without contacting the dependency. After a configured cool-down period, the breaker moves to Half-Open.
- **Half-Open.** The breaker allows a limited number of trial calls through. If they succeed, it resets its counters and moves to Closed. If any fails, it moves straight back to Open and restarts the cool-down.

The participants are:

- **Client**: the code that wants to call the dependency.
- **Circuit breaker**: holds the state, the failure statistics, and the configuration (threshold, window, cool-down, trial count).
- **Protected operation**: the remote call, usually already wrapped in a [Timeout](../timeout/).
- **Failure classifier**: decides which outcomes count as failures. A `503 Service Unavailable` counts; a `400 Bad Request` caused by the caller's own bad input usually should not.

The breaker does not make the dependency work. It changes what failure costs: instead of slow and resource-hungry, failure becomes fast and explicit, which lets the client choose a [Fallback](../fallback/), queue the work for later, or report a clear error.

## Structure

```mermaid
stateDiagram-v2
    [*] --> Closed
    Closed --> Closed: success, or failure below threshold
    Closed --> Open: failure rate crosses threshold
    Open --> Open: call rejected immediately
    Open --> HalfOpen: cool-down elapsed
    HalfOpen --> Closed: trial calls succeed
    HalfOpen --> Open: any trial call fails
```

The client always talks to the breaker, never to the dependency directly. In Closed, the breaker forwards each call and records the outcome. In Open, it answers on the dependency's behalf with an immediate rejection. In Half-Open, it forwards a small, controlled number of calls as probes. Every transition is a good moment to emit a log line and a metric, because a breaker changing state is one of the most useful signals in a distributed system.

## Example

This TypeScript breaker uses a sliding window of recent outcomes, a minimum call count so that one early failure cannot trip it, a cool-down, and a cap on concurrent half-open probes.

```typescript
type BreakerState = "closed" | "open" | "half-open";

export class CircuitOpenError extends Error {
  constructor(public readonly circuitName: string, public readonly retryAfterMs: number) {
    super(`Circuit "${circuitName}" is open; retry after ${retryAfterMs} ms`);
    this.name = "CircuitOpenError";
  }
}

export interface CircuitBreakerOptions {
  name: string;
  failureRateThreshold: number; // 0..1, for example 0.5
  minimumCalls: number;         // do not judge on fewer calls than this
  windowSize: number;           // number of recent calls to remember
  openDurationMs: number;       // cool-down before probing
  halfOpenMaxCalls: number;     // concurrent probes allowed
  isFailure?: (error: unknown) => boolean;
  onStateChange?: (from: BreakerState, to: BreakerState) => void;
  now?: () => number;           // injectable clock for tests
}

export class CircuitBreaker {
  private state: BreakerState = "closed";
  private outcomes: boolean[] = []; // true = failure
  private openedAt = 0;
  private halfOpenInFlight = 0;
  private halfOpenSuccesses = 0;
  private readonly now: () => number;
  private readonly isFailure: (error: unknown) => boolean;

  constructor(private readonly options: CircuitBreakerOptions) {
    this.now = options.now ?? Date.now;
    this.isFailure = options.isFailure ?? (() => true);
  }

  get currentState(): BreakerState {
    if (this.state === "open" && this.now() - this.openedAt >= this.options.openDurationMs) {
      this.transition("half-open");
    }
    return this.state;
  }

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    const state = this.currentState;

    if (state === "open") {
      const retryAfter = this.options.openDurationMs - (this.now() - this.openedAt);
      throw new CircuitOpenError(this.options.name, Math.max(0, retryAfter));
    }
    if (state === "half-open" && this.halfOpenInFlight >= this.options.halfOpenMaxCalls) {
      throw new CircuitOpenError(this.options.name, 0);
    }

    if (state === "half-open") this.halfOpenInFlight++;
    try {
      const result = await operation();
      this.recordSuccess(state);
      return result;
    } catch (error) {
      if (this.isFailure(error)) this.recordFailure(state);
      else this.recordSuccess(state); // caller errors say nothing about dependency health
      throw error;
    } finally {
      if (state === "half-open") this.halfOpenInFlight--;
    }
  }

  private recordSuccess(stateAtCall: BreakerState): void {
    if (stateAtCall === "half-open") {
      this.halfOpenSuccesses++;
      if (this.halfOpenSuccesses >= this.options.halfOpenMaxCalls) this.transition("closed");
      return;
    }
    this.push(false);
  }

  private recordFailure(stateAtCall: BreakerState): void {
    if (stateAtCall === "half-open") {
      this.transition("open");
      return;
    }
    this.push(true);
    const failures = this.outcomes.filter(Boolean).length;
    if (
      this.outcomes.length >= this.options.minimumCalls &&
      failures / this.outcomes.length >= this.options.failureRateThreshold
    ) {
      this.transition("open");
    }
  }

  private push(failed: boolean): void {
    this.outcomes.push(failed);
    if (this.outcomes.length > this.options.windowSize) this.outcomes.shift();
  }

  private transition(to: BreakerState): void {
    const from = this.state;
    if (from === to) return;
    this.state = to;
    this.outcomes = [];
    this.halfOpenSuccesses = 0;
    if (to === "open") this.openedAt = this.now();
    this.options.onStateChange?.(from, to);
  }
}
```

Here is the breaker in use, protecting a payment provider. The timeout sits inside the breaker so that slow calls count as failures, and the client falls back to queuing the payment when the circuit is open.

```typescript
class HttpError extends Error {
  constructor(public readonly status: number) {
    super(`HTTP ${status}`);
  }
}

const paymentsBreaker = new CircuitBreaker({
  name: "payments-provider",
  failureRateThreshold: 0.5,
  minimumCalls: 20,
  windowSize: 50,
  openDurationMs: 30_000,
  halfOpenMaxCalls: 3,
  // A 4xx means our request was wrong, not that the provider is unhealthy.
  isFailure: (error) => !(error instanceof HttpError && error.status < 500),
  onStateChange: (from, to) => console.warn(`payments breaker: ${from} -> ${to}`),
});

interface ChargeRequest { orderId: string; amountCents: number; currency: string }
interface ChargeResult { status: "charged" | "queued"; reference: string }

async function chargeCard(request: ChargeRequest): Promise<ChargeResult> {
  try {
    return await paymentsBreaker.execute(async () => {
      const response = await fetch("https://payments.example.com/v1/charges", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": request.orderId },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(2_000),
      });
      if (!response.ok) throw new HttpError(response.status);
      const body = (await response.json()) as { id: string };
      return { status: "charged" as const, reference: body.id };
    });
  } catch (error) {
    if (error instanceof CircuitOpenError) {
      await enqueueForLater(request); // fallback: accept the order, charge when the provider recovers
      return { status: "queued", reference: request.orderId };
    }
    throw error;
  }
}

declare function enqueueForLater(request: ChargeRequest): Promise<void>;
```

Notice three details. The idempotency key makes a later retry of the same charge safe (see [Idempotency Key](../idempotency-key/)). The 2-second timeout guarantees that a hanging provider is counted as a failure quickly. And the fallback is a business decision: for this shop, accepting the order and charging later beats losing the sale.

## When to use

- You call a remote service, database, or third-party API that can become slow or unavailable.
- A failure of that dependency can tie up scarce resources in the caller: threads, connections, pool slots, memory.
- You have a sensible alternative when the dependency is down: a cached value, a default, a queue, a degraded feature, or a clear error.
- Many instances of your service call the same dependency, so collective retry pressure could keep it from recovering.
- You want a clear, observable signal when a dependency is unhealthy.

## When to not use

- For calls to purely local, in-process resources, where failure is immediate and cheap anyway.
- As a substitute for handling errors caused by your own bad input. Validation failures are not an outage.
- When each call targets a different resource behind one endpoint (for example, per-tenant shards). A single breaker would let one bad shard block all of them; use one breaker per shard or no breaker.
- When the dependency is mandatory, there is no fallback, and requests are rare. A plain timeout with a clear error may be all you need.
- As the only resilience mechanism. A breaker without timeouts never sees slow calls fail, and a breaker without a fallback merely fails faster.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Stops cascading failures by freeing caller resources quickly | Adds state, configuration, and another component to test |
| Gives the struggling dependency room to recover | Badly tuned thresholds cause false trips or trip too late |
| Turns slow failures into fast, explicit, handleable ones | While open, some requests fail that might have succeeded |
| Makes dependency health visible through state changes | Per-instance breakers disagree with each other; shared state adds coordination cost |
| Enables graceful degradation through fallbacks | Can hide a real outage if nobody alerts on breaker state |

The central tension is between protection and availability. A sensitive breaker protects the caller and the dependency aggressively, but rejects requests that would have succeeded. A lenient breaker lets more traffic through, but reacts slowly to a real outage. Resolve it with data: set the minimum call count high enough that statistical noise cannot trip the breaker, base the threshold on failure rate rather than raw count, and tune the cool-down to the dependency's typical recovery time. Then alert on state changes so that an open breaker is a page, not a secret.

## Implementation notes

- **Count slow calls as failures.** Always put a [Timeout](../timeout/) inside the breaker. Some libraries also track a "slow call rate" separately from the error rate.
- **Classify failures.** Count timeouts, connection errors, and `5xx` responses. Ignore `4xx` responses caused by the caller, and ignore cancellations triggered by the caller.
- **Choose the scope deliberately.** One breaker per dependency is the usual starting point. Use finer scopes (per endpoint, per host, per tenant) when parts of a dependency fail independently.
- **Per-instance state is normally fine.** Each instance of your service keeps its own breaker. They converge quickly because they all see the same failures. Shared, distributed breaker state is rarely worth its complexity.
- **Combine with retries carefully.** Retries go inside the breaker only if you want each retry counted; more often they go outside, with [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/), and stop as soon as the breaker reports open.
- **Test with an injectable clock.** The example's `now` option lets tests move time forward instead of sleeping.
- **Expose state.** Publish breaker state as a metric and include it in health endpoints, but do not make your own readiness check fail just because a downstream breaker is open, or you will spread the outage you meant to contain.

## Known uses

- Netflix Hystrix popularized the pattern for Java services; it is now in maintenance mode, and its documentation still explains the design well.
- Resilience4j, the common Java successor, offers count-based and time-based sliding windows and slow-call thresholds.
- Polly provides circuit breakers for .NET.
- Opossum provides a circuit breaker for Node.js.
- Service meshes such as Istio and Envoy implement breaker-like "outlier detection" that ejects unhealthy hosts from load-balancing pools.

## Related patterns

- [Timeout](../timeout/): turns hangs into failures the breaker can count; use it inside every breaker.
- [Retry](../retry/): handles brief, transient faults; the breaker stops retries when a fault is sustained.
- [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/): spaces retries out so they do not synchronize into a thundering herd.
- [Bulkhead](../bulkhead/): limits how many resources any one dependency may consume, complementing the breaker's time-based protection.
- [Fallback](../fallback/): what the client does when the breaker says no.
- [Load Shedding](../load-shedding/): the server-side counterpart, where the overloaded service itself rejects work.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): reports health to load balancers and monitoring, often alongside breaker state.
- [Retry Storm](../retry-storm/): the anti-pattern a breaker helps prevent.

## References and further reading

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. The book that named the pattern for software. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Martin Fowler, "CircuitBreaker", martinfowler.com, 2014. <https://martinfowler.com/bliki/CircuitBreaker.html>
- Microsoft, "Circuit Breaker pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker>
- Chris Richardson, "Pattern: Circuit Breaker", microservices.io. <https://microservices.io/patterns/reliability/circuit-breaker.html>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 22, "Addressing Cascading Failures". <https://sre.google/sre-book/addressing-cascading-failures/>
- Marc Brooker, "Timeouts, retries, and backoff with jitter", Amazon Builders' Library. <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Resilience4j documentation, "CircuitBreaker". <https://resilience4j.readme.io/docs/circuitbreaker>
- Netflix, Hystrix wiki, "How it Works". <https://github.com/Netflix/Hystrix/wiki/How-it-Works>
- Wikipedia, "Circuit breaker design pattern". <https://en.wikipedia.org/wiki/Circuit_breaker_design_pattern>
