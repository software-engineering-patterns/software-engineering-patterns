---
title: Exponential Backoff with Jitter
slug: exponential-backoff-with-jitter
category: resilience
kind: pattern
summary: Wait exponentially longer between successive retries, capped at a maximum, and randomize each wait so that clients that failed together do not retry together.
aliases:
  - Randomized exponential backoff
  - Full jitter
  - Decorrelated jitter
tags:
  - fault-tolerance
  - distributed-systems
  - retries
  - contention
related:
  - retry
  - retry-storm
  - circuit-breaker
  - timeout
  - throttling
  - rate-limiting
  - load-shedding
---

# Exponential Backoff with Jitter

## Summary

Exponential backoff with jitter is the delay schedule for retries: each wait is drawn at random from a range that doubles with every failed attempt, up to a cap. The exponential growth reduces load on a struggling dependency quickly, and the randomness spreads retries from many clients across time so they stop colliding. It is the default answer to "how long should I wait before retrying?"

## Also known as

Randomized exponential backoff. The common variants are named after their jitter strategy: full jitter, equal jitter, and decorrelated jitter.

## Intent

Space retries so that total retry traffic falls off fast when a dependency is in trouble, and desynchronize clients that failed at the same moment, so that recovery is not undone by a wave of simultaneous retries.

## Problem

A fleet of 2,000 delivery-tracking devices posts location updates to your ingestion API. At 14:02 the API's database fails over, and for four seconds every request fails. Every device sees its failure within the same few hundred milliseconds.

If the devices retry after a fixed one-second delay, all 2,000 retry at 14:02:01, then again at 14:02:02, each time as a tight spike. When the database comes back at 14:02:04, it is greeted by 2,000 simultaneous requests on top of the normal flow, and its cold caches and empty connection pools buckle. Failures resume, and the spike repeats.

Plain [exponential backoff](https://en.wikipedia.org/wiki/Exponential_backoff) (wait 1, 2, 4, 8 seconds) cuts the number of retries, but it does not fix the spikes. The devices failed together, so they double together, and every retry wave still arrives as one synchronized burst. This is a form of the [thundering herd problem](https://en.wikipedia.org/wiki/Thundering_herd_problem): many waiters woken at the same instant, competing for the same resource.

What you need is a schedule that both backs off and scatters.

## Context and forces

- **Failures are correlated.** The clients that are retrying failed for the same reason at the same time, so their clocks are aligned.
- **Recovery is fragile.** A service coming back from an outage has cold caches, reconnecting clients, and a backlog. A synchronized burst can knock it over again.
- **Callers want low latency.** Long waits keep retry traffic low but make each user wait; short waits are friendly to users and hostile to the dependency.
- **Total work matters, not only peak load.** Jitter that spreads retries perfectly but doubles their count is not a win.
- **Unbounded growth is useless.** A delay that grows to 17 minutes after ten attempts is no longer a retry; it is abandonment with extra steps.
- **Servers sometimes know better.** A `Retry-After` header or a throttling response carries information the client should use.

## Solution

Compute each retry delay in two steps.

1. **Exponential ceiling.** For retry number *n* (starting at 0), the ceiling is `min(cap, base * 2^n)`. The base is a small delay such as 100 milliseconds; the cap bounds the wait at something such as 10 or 20 seconds.
2. **Jitter.** Draw the actual delay at random below the ceiling. The common choices:
   - **Full jitter**: `random(0, ceiling)`. Simple, and in Marc Brooker's simulations it used the least total work for contended clients.
   - **Equal jitter**: `ceiling / 2 + random(0, ceiling / 2)`. Guarantees some minimum wait, but in the same simulations it did slightly more work than full jitter and took noticeably longer.
   - **Decorrelated jitter**: `min(cap, random(base, previousDelay * 3))`. Each delay depends on the last one rather than on the attempt number, which spreads clients well and works naturally when attempt counts are not tracked.

The participants are:

- **Backoff schedule**: a pure function from attempt number (and, for decorrelated jitter, previous delay) to a delay.
- **Random source**: injectable, so tests can be deterministic.
- **Retry loop**: the [Retry](../retry/) policy that asks the schedule how long to wait.
- **Server hint**: an optional `Retry-After` value that sets a floor on the delay.

Backoff answers only "how long?" It does not answer "should I retry at all?" or "how many times?" Those belong to the retry policy and, for sustained failures, to a [Circuit Breaker](../circuit-breaker/).

## Structure

```mermaid
flowchart LR
    F[Attempt n failed] --> E["ceiling = min(cap, base * 2^n)"]
    E --> J{Jitter strategy}
    J -->|full| FJ["delay = random(0, ceiling)"]
    J -->|equal| EJ["delay = ceiling/2 + random(0, ceiling/2)"]
    J -->|decorrelated| DJ["delay = min(cap, random(base, prev * 3))"]
    FJ --> H["delay = max(delay, Retry-After)"]
    EJ --> H
    DJ --> H
    H --> W[Sleep, then attempt n + 1]
```

A failed attempt produces an exponential ceiling. The jitter strategy picks a random point under it. A server hint, if present, raises the delay to at least what the server asked for. The retry loop sleeps and tries again. With full jitter, 2,000 clients that failed at the same instant spread their first retry evenly across the first ceiling, their second across twice that, and so on, so the arrival rate at the server falls smoothly instead of arriving in waves.

## Example

The schedules below are pure functions, which makes them trivial to test and to swap.

```typescript
export interface BackoffOptions {
  baseMs: number;
  capMs: number;
  random?: () => number; // returns [0, 1)
}

export interface BackoffSchedule {
  nextDelayMs(attempt: number): number; // attempt is 0 for the first retry
  reset(): void;
}

export function fullJitter({ baseMs, capMs, random = Math.random }: BackoffOptions): BackoffSchedule {
  return {
    nextDelayMs(attempt) {
      const ceiling = Math.min(capMs, baseMs * 2 ** attempt);
      return Math.floor(random() * ceiling);
    },
    reset() {},
  };
}

export function equalJitter({ baseMs, capMs, random = Math.random }: BackoffOptions): BackoffSchedule {
  return {
    nextDelayMs(attempt) {
      const half = Math.min(capMs, baseMs * 2 ** attempt) / 2;
      return Math.floor(half + random() * half);
    },
    reset() {},
  };
}

export function decorrelatedJitter({ baseMs, capMs, random = Math.random }: BackoffOptions): BackoffSchedule {
  let previous = baseMs;
  return {
    nextDelayMs() {
      const upper = previous * 3;
      previous = Math.min(capMs, Math.floor(baseMs + random() * (upper - baseMs)));
      return previous;
    },
    reset() {
      previous = baseMs;
    },
  };
}
```

Here a tracking device uploads a batch of location pings. It uses full jitter, honors `429` and `503` responses with `Retry-After`, and gives up after six attempts so the batch can be kept on disk for the next upload cycle.

```typescript
interface LocationPing {
  deviceId: string;
  latitude: number;
  longitude: number;
  recordedAt: string;
}

class UploadError extends Error {
  constructor(public readonly status: number, public readonly retryAfterMs = 0) {
    super(`upload failed with HTTP ${status}`);
  }
}

const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function postBatch(batchId: string, pings: LocationPing[]): Promise<void> {
  const response = await fetch("https://ingest.example.com/v2/pings", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": batchId },
    body: JSON.stringify(pings),
    signal: AbortSignal.timeout(3_000),
  });
  if (!response.ok) {
    const retryAfterSeconds = Number(response.headers.get("retry-after") ?? "0");
    throw new UploadError(response.status, Number.isFinite(retryAfterSeconds) ? retryAfterSeconds * 1000 : 0);
  }
}

export async function uploadPings(batchId: string, pings: LocationPing[]): Promise<boolean> {
  const backoff = fullJitter({ baseMs: 200, capMs: 20_000 });
  const maxAttempts = 6;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      await postBatch(batchId, pings);
      return true;
    } catch (error) {
      const transient =
        (error instanceof UploadError && RETRYABLE.has(error.status)) ||
        error instanceof TypeError ||
        (error instanceof DOMException && error.name === "TimeoutError");
      if (!transient || attempt === maxAttempts - 1) {
        console.warn(`batch ${batchId} deferred after ${attempt + 1} attempts`, error);
        return false;
      }
      const hinted = error instanceof UploadError ? error.retryAfterMs : 0;
      await sleep(Math.max(backoff.nextDelayMs(attempt), hinted));
    }
  }
  return false;
}
```

The batch ID doubles as an idempotency key, so a retry after a timeout cannot double-count pings. Returning `false` instead of throwing is a deliberate choice for a device: the batch stays in local storage and rides along with the next scheduled upload, which is itself a natural form of jitter.

A test can pin the random source to check the schedule exactly:

```typescript
const schedule = fullJitter({ baseMs: 100, capMs: 1_000, random: () => 0.5 });
console.assert(schedule.nextDelayMs(0) === 50);
console.assert(schedule.nextDelayMs(3) === 400);
console.assert(schedule.nextDelayMs(10) === 500); // capped at 1,000, then halved
```

## When to use

- Any retry loop against a shared remote dependency: HTTP APIs, databases, queues, object storage.
- Many clients (devices, pods, serverless functions) that can fail at the same moment and would otherwise retry in lockstep.
- Optimistic concurrency loops, such as compare-and-set or conditional writes, where contending writers keep colliding.
- Reconnect loops for long-lived connections (WebSocket, message broker, database), especially after a server restart drops everyone at once.
- Polling for the completion of an asynchronous job when the server gives no estimate.

## When to not use

- Non-retryable errors. No schedule makes a `400 Bad Request` succeed.
- A single client talking to a dedicated resource with no contention, where plain capped exponential backoff is enough and jitter adds nothing.
- Interactive requests with a tight deadline. Two quick attempts, or a [Fallback](../fallback/), beat a 20-second backoff the user will never see finish.
- When the server tells you exactly when to come back. Honor `Retry-After` as the floor rather than inventing your own schedule beneath it.
- As protection for the server. Backoff is cooperative; misbehaving or malicious clients ignore it, so the server still needs [Rate Limiting](../rate-limiting/) or [Load Shedding](../load-shedding/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Cuts retry traffic quickly during sustained failures | Increases latency for the requests that do get retried |
| Breaks synchronization between clients that failed together | Randomness makes individual request timing harder to reason about |
| Reduces total work compared with fixed or unjittered schedules | Needs tuning: base and cap depend on the dependency's recovery time |
| Pure, tiny, easy to test with an injected random source | Relies on client cooperation; offers no server-side guarantee |
| Works for retries, reconnects, and contention loops alike | Long caps can hide outages unless retries are measured |

The central tension is between latency for this request and load on the shared dependency. Short waits help the individual caller; long, spread-out waits help everyone else. Exponential growth tilts toward the dependency as failures persist, which is right: the longer a fault lasts, the less likely the next quick retry is to succeed. Jitter costs a little expected latency and buys a large reduction in peak load. Keep the base small so that a one-off blip is retried almost immediately, and set the cap to roughly the time you expect a failover to take.

## Implementation notes

- **Prefer full or decorrelated jitter.** Brooker's comparison found that unjittered exponential backoff did the most work, and that full jitter and decorrelated jitter both did far better. Equal jitter falls in between.
- **Cap the delay and the attempts.** The cap stops waits from growing absurdly; the attempt limit (or an elapsed-time budget) decides when to give up.
- **Avoid overflow.** In languages with fixed-width integers, `base * 2^n` overflows after a few dozen attempts; clamp the attempt number first. In JavaScript it grows to `Infinity`, which `Math.min` handles, but clamping still makes the intent clear.
- **Use a good enough random source.** `Math.random` is fine for jitter. Do not seed every client identically, or you reintroduce synchronization.
- **Combine with a retry budget.** Backoff slows each client; a budget or token bucket caps retries across the whole client process, which matters when the dependency is fully down.
- **Jitter scheduled work too.** Cron jobs, cache expirations, and token refreshes that fire on the hour create the same herd. Add a random offset.
- **History.** Randomized backoff goes back to shared-medium networking: the Ethernet design of Metcalfe and Boggs and the later binary exponential backoff in IEEE 802.3 picked random retransmission slots from a range that doubled after each collision.

## Known uses

- The AWS SDKs use exponential backoff with jitter in their standard and adaptive retry modes.
- Google Cloud client libraries and the Cloud Storage retry strategy document truncated exponential backoff with jitter.
- gRPC retry policies compute randomized exponential backoff from `initialBackoff`, `maxBackoff`, and `backoffMultiplier`.
- Polly's retry strategy offers exponential backoff with a jitter option, based on decorrelated jitter.
- Ethernet's carrier-sense multiple access with collision detection (CSMA/CD) uses truncated binary exponential backoff with random slot selection.

## Related patterns

- [Retry](../retry/): decides whether and how often to retry; this pattern decides how long to wait.
- [Retry Storm](../retry-storm/): the anti-pattern that jitter and backoff help prevent.
- [Circuit Breaker](../circuit-breaker/): stops retries entirely when a failure is sustained.
- [Timeout](../timeout/): bounds each attempt so the backoff loop keeps moving.
- [Throttling](../throttling/): the server-side behavior, often a `429` with `Retry-After`, that clients should back off from.
- [Rate Limiting](../rate-limiting/): enforces limits on clients that do not back off voluntarily.
- [Load Shedding](../load-shedding/): the server's own defense when client backoff is not enough.

## References and further reading

- Marc Brooker, "Exponential Backoff And Jitter", AWS Architecture Blog, 2015. <https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/>
- Marc Brooker, "Timeouts, retries, and backoff with jitter", Amazon Builders' Library. <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Robert M. Metcalfe and David R. Boggs, "Ethernet: Distributed Packet Switching for Local Computer Networks", *Communications of the ACM* 19(7), 1976. <https://doi.org/10.1145/360248.360253>
- Microsoft, "Retry pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/retry>
- Google Cloud, "Retry strategy", Cloud Storage documentation. <https://cloud.google.com/storage/docs/retry-strategy>
- AWS, "Retry behavior", AWS SDKs and Tools Reference Guide. <https://docs.aws.amazon.com/sdkref/latest/guide/feature-retry-behavior.html>
- gRPC, "Retry" guide. <https://grpc.io/docs/guides/retry/>
- Polly documentation, "Retry resilience strategy". <https://www.pollydocs.org/strategies/retry.html>
- Wikipedia, "Exponential backoff". <https://en.wikipedia.org/wiki/Exponential_backoff>
