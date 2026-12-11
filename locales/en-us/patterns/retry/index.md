---
title: Retry
slug: retry
category: resilience
kind: pattern
summary: When a call fails for a reason that is likely to pass, try it again a bounded number of times, with a delay, and only if repeating it is safe.
aliases:
  - Retry with backoff
  - Automatic retry
tags:
  - fault-tolerance
  - distributed-systems
  - transient-faults
related:
  - exponential-backoff-with-jitter
  - timeout
  - circuit-breaker
  - idempotency-key
  - retry-storm
  - hedged-requests
  - fallback
  - deadline-propagation
---

# Retry

## Summary

Retry re-issues an operation that failed with a transient fault, on the bet that the next attempt will succeed. A good retry policy decides which failures are worth repeating, how many attempts to make, how long to wait between them, and when to give up. Done well, it hides the brief blips every distributed system has; done badly, it turns a small outage into a large one.

## Also known as

Retry with backoff, automatic retry. Many client libraries call the configuration a "retry policy" or "retry strategy".

## Intent

Let an application survive short-lived failures in remote calls (dropped connections, brief unavailability, momentary throttling) without surfacing them to users, while keeping the extra load and latency that retries add under firm control.

## Problem

Your order service writes each new order to a managed database and then publishes an "order placed" event to a message broker. Most days this works. A few times an hour, though, a call fails: the load balancer in front of the broker recycles a connection, the database fails over to a replica and refuses connections for two seconds, or the broker answers `503 Service Unavailable` while it rebalances partitions. Each failure lasts less than a few seconds, and an identical call a moment later would succeed.

Without retries, every one of those blips becomes a failed checkout and a support ticket. The obvious fix is a loop that tries again. The naive loop, though, has its own problems. It retries a `400 Bad Request` that will fail forever. It retries immediately, so it lands in the same two-second failover window three times in a row. It retries a payment capture that actually succeeded on the server before the response was lost, and charges the customer twice. And when the broker is down for real, every instance of every service retries at once, multiplying the traffic hitting a system that is already struggling.

So the problem is how to repeat failed calls when repeating them helps, and only then.

## Context and forces

- **Most remote failures are transient.** Connection resets, leader elections, failovers, and throttling responses usually clear within milliseconds to seconds.
- **Some failures are permanent.** Validation errors, authorization failures, and "not found" will never succeed on retry.
- **Some failures are ambiguous.** A timeout or a dropped connection does not tell you whether the server performed the operation. Repeating it is safe only if the operation is [idempotent](https://en.wikipedia.org/wiki/Idempotence).
- **Retries multiply load.** If each of three layers retries three times, one user request can become 27 calls to the bottom layer.
- **Users have a latency budget.** Retrying for 90 seconds on a request the user abandons after 5 helps nobody.
- **Synchronized retries collide.** Clients that failed together and retry on the same schedule fail together again.

## Solution

Wrap the remote call in a retry policy that answers four questions explicitly:

1. **Is this failure retryable?** Classify outcomes. Connection errors, timeouts on idempotent calls, `408`, `429 Too Many Requests`, `502`, `503`, and `504` usually are. Other `4xx` responses are not.
2. **Is this operation safe to repeat?** Reads and naturally idempotent writes (`PUT` a full resource, `DELETE`) are. Non-idempotent writes are safe only with an [Idempotency Key](../idempotency-key/) the server honors.
3. **How long to wait?** Use a delay that grows between attempts, usually [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/). Honor a server-supplied `Retry-After` header when present.
4. **When to stop?** Cap both the number of attempts and the total elapsed time, and respect the caller's deadline and cancellation.

The participants are:

- **Caller**: the code that needs the result.
- **Retry policy**: the classifier, attempt limit, delay schedule, and overall budget.
- **Operation**: the remote call, ideally with its own per-attempt [Timeout](../timeout/).
- **Clock and sleeper**: injectable so that tests do not actually wait.

Retry belongs at one layer of the stack, usually the one closest to the user-facing request that can still see the whole budget, or the one closest to the failing dependency if the client library already retries. Pick one and turn retries off elsewhere.

## Structure

```mermaid
sequenceDiagram
    participant C as Caller
    participant P as Retry policy
    participant S as Remote service
    C->>P: execute(operation)
    P->>S: attempt 1
    S-->>P: 503 Service Unavailable
    P->>P: retryable? budget left? wait with backoff
    P->>S: attempt 2
    S-->>P: connection reset
    P->>P: retryable? budget left? wait longer
    P->>S: attempt 3
    S-->>P: 200 OK
    P-->>C: result
```

The caller hands the operation to the policy and receives either a result or the last error. Between attempts the policy asks two questions: is this error worth retrying, and is there budget left (attempts, elapsed time, the caller's deadline)? If either answer is no, the policy stops and rethrows. Otherwise it sleeps for a growing, randomized delay and tries again.

## Example

This policy classifies errors, honors `Retry-After`, uses capped exponential backoff with full jitter, enforces both an attempt limit and an elapsed-time budget, and stops when the caller's `AbortSignal` fires.

```typescript
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly retryAfterMs?: number,
  ) {
    super(`HTTP ${status}`);
    this.name = "HttpError";
  }
}

export interface RetryOptions {
  maxAttempts: number;     // including the first attempt
  baseDelayMs: number;
  maxDelayMs: number;
  totalBudgetMs: number;   // give up once this much time has passed
  isRetryable?: (error: unknown) => boolean;
  onRetry?: (attempt: number, delayMs: number, error: unknown) => void;
  signal?: AbortSignal;
  now?: () => number;
  random?: () => number;
}

const RETRYABLE_STATUS = new Set([408, 429, 502, 503, 504]);

export function defaultIsRetryable(error: unknown): boolean {
  if (error instanceof HttpError) return RETRYABLE_STATUS.has(error.status);
  if (error instanceof DOMException && error.name === "TimeoutError") return true;
  return error instanceof TypeError; // fetch reports network failures as TypeError
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export async function withRetry<T>(
  operation: (attempt: number) => Promise<T>,
  options: RetryOptions,
): Promise<T> {
  const now = options.now ?? Date.now;
  const random = options.random ?? Math.random;
  const isRetryable = options.isRetryable ?? defaultIsRetryable;
  const startedAt = now();

  for (let attempt = 1; ; attempt++) {
    options.signal?.throwIfAborted();
    try {
      return await operation(attempt);
    } catch (error) {
      if (attempt >= options.maxAttempts || !isRetryable(error)) throw error;

      const ceiling = Math.min(options.maxDelayMs, options.baseDelayMs * 2 ** (attempt - 1));
      let delayMs = Math.floor(random() * ceiling); // full jitter
      if (error instanceof HttpError && error.retryAfterMs !== undefined) {
        delayMs = Math.max(delayMs, error.retryAfterMs);
      }
      if (now() - startedAt + delayMs > options.totalBudgetMs) throw error;

      options.onRetry?.(attempt, delayMs, error);
      await sleep(delayMs, options.signal);
    }
  }
}
```

Now the order service uses it to publish an event. The publish carries an idempotency key derived from the order, so a retry after an ambiguous failure cannot produce a duplicate event.

```typescript
interface OrderPlaced {
  orderId: string;
  customerId: string;
  totalCents: number;
}

function parseRetryAfter(header: string | null): number | undefined {
  if (header === null) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return seconds * 1000;
  const date = Date.parse(header);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

export async function publishOrderPlaced(event: OrderPlaced, signal: AbortSignal): Promise<void> {
  await withRetry(
    async () => {
      const response = await fetch("https://events.internal.example.com/v1/topics/orders", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": `order-placed-${event.orderId}`,
        },
        body: JSON.stringify(event),
        signal: AbortSignal.any([signal, AbortSignal.timeout(1_500)]),
      });
      if (!response.ok) {
        throw new HttpError(response.status, parseRetryAfter(response.headers.get("retry-after")));
      }
    },
    {
      maxAttempts: 4,
      baseDelayMs: 100,
      maxDelayMs: 2_000,
      totalBudgetMs: 5_000,
      signal,
      onRetry: (attempt, delayMs, error) =>
        console.warn(`publish retry ${attempt} in ${delayMs} ms`, { orderId: event.orderId, error }),
    },
  );
}
```

A few things are doing real work here. Each attempt has its own 1.5-second timeout, combined with the caller's signal, so one hung attempt cannot eat the whole budget. The `totalBudgetMs` check refuses to start a sleep that would overrun the budget. And `onRetry` logs every retry, because a rising retry rate is often the first visible symptom of a dependency in trouble.

## When to use

- Calls to remote services, databases, queues, or cloud APIs that document transient failure modes (failovers, throttling, rolling deployments).
- Idempotent operations, or non-idempotent ones protected by an idempotency key or a server-side deduplication check.
- Background and batch work where a few seconds of extra latency costs little and a failed job costs a lot.
- Responses that explicitly invite a retry, such as `429` or `503` with a `Retry-After` header.
- Connection establishment, where a fresh connection often lands on a healthy host.

## When to not use

- Errors that will not change on repetition: validation failures, `401`, `403`, `404`, `409` conflicts that need a human or a different request.
- Non-idempotent operations without deduplication, such as "append a ledger entry" or "send an email", where a duplicate is worse than a failure.
- When a lower layer already retries. Stacked retries multiply; disable one of them.
- When the dependency is clearly down for a sustained period. Let a [Circuit Breaker](../circuit-breaker/) fail fast instead.
- Interactive requests whose latency budget is already spent. Return an error or use a [Fallback](../fallback/).
- As a fix for a deterministic bug or a capacity problem. Retrying an overloaded service only overloads it more.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Masks transient faults that would otherwise reach users | Adds latency to every failed-then-retried request |
| Cheap to add, especially through a library | Multiplies load on a struggling dependency |
| Improves success rates for background and batch work | Risks duplicate side effects on non-idempotent operations |
| Works with server hints such as `Retry-After` | Can hide real problems unless retries are measured |
| Composes with timeouts, breakers, and backoff | Stacked retries across layers amplify exponentially |

The central tension is between persistence and restraint. Every retry raises the chance that this one request succeeds, and every retry adds load at exactly the moment the dependency is least able to absorb it. When failures are rare and independent, retries are nearly free and very effective. When failures are correlated (a real outage), retries from thousands of clients become a [Retry Storm](../retry-storm/). Good policies resolve this by retrying a little, backing off quickly, capping total retry traffic, and handing sustained failures to a circuit breaker.

## Implementation notes

- **Use a retry budget.** Besides per-request attempt limits, cap retries as a fraction of total traffic (for example, retries may add at most 10 percent to request volume). Some service meshes and the Amazon Web Services (AWS) software development kits (SDKs) use a token bucket for this, so retries stop automatically when most calls fail.
- **Retry at one layer.** In a chain of services, retry at the edge or at the dependency client, not at both. Pass the remaining deadline down with [Deadline Propagation](../deadline-propagation/) so inner layers do not retry past it.
- **Make the operation idempotent first.** Retries without idempotency are a duplicate-side-effect generator. Generate the key once, before the first attempt, and reuse it for every attempt.
- **Distinguish timeouts on reads and writes.** A timed-out read is always safe to retry. A timed-out write is safe only with deduplication.
- **Do not retry inside a transaction you are about to roll back.** Retry the whole unit of work, not a statement in the middle of it.
- **Log and count retries.** Emit a metric per attempt number. A healthy system shows almost all successes on attempt 1.
- **Test with fault injection.** Inject `503`, connection resets, and slow responses in tests, and use an injectable clock and random source so tests run instantly and deterministically.
- **Variation: hedging.** Instead of waiting for a failure, [Hedged Requests](../hedged-requests/) send a second copy after a short delay and take whichever answer arrives first. That trades extra load for lower tail latency.

## Known uses

- The AWS SDKs implement standard and adaptive retry modes with exponential backoff, jitter, and a client-side retry quota.
- Google Cloud client libraries follow a documented retry strategy for Cloud Storage and other services.
- Polly (.NET) and Resilience4j (Java) provide configurable retry strategies.
- gRPC supports retry policies declared in service configuration, with retry throttling to limit load.
- Service meshes such as Istio and Linkerd retry failed requests at the proxy, with Linkerd using retry budgets.

## Related patterns

- [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/): the delay schedule most retry policies should use.
- [Timeout](../timeout/): bounds each attempt so retries can happen at all.
- [Circuit Breaker](../circuit-breaker/): stops retrying when a fault is sustained rather than transient.
- [Idempotency Key](../idempotency-key/): makes non-idempotent operations safe to repeat.
- [Retry Storm](../retry-storm/): the anti-pattern that uncontrolled retries produce.
- [Hedged Requests](../hedged-requests/): a proactive cousin that sends a duplicate before the first attempt fails.
- [Fallback](../fallback/): what to do when the retries run out.
- [Deadline Propagation](../deadline-propagation/): keeps retries inside the caller's overall time budget.

## References and further reading

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Microsoft, "Retry pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/retry>
- Microsoft, "Transient fault handling", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/transient-faults>
- Microsoft, "Retry Storm antipattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/retry-storm/>
- Marc Brooker, "Timeouts, retries, and backoff with jitter", Amazon Builders' Library. <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 22, "Addressing Cascading Failures". <https://sre.google/sre-book/addressing-cascading-failures/>
- AWS, "Retry behavior", AWS SDKs and Tools Reference Guide. <https://docs.aws.amazon.com/sdkref/latest/guide/feature-retry-behavior.html>
- gRPC, "Retry" guide. <https://grpc.io/docs/guides/retry/>
- Polly documentation, "Retry resilience strategy". <https://www.pollydocs.org/strategies/retry.html>
- Brandur Leach, "Designing robust and predictable APIs with idempotency", Stripe blog, 2017. <https://stripe.com/blog/idempotency>
