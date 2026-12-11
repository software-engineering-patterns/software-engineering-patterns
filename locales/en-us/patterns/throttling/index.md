---
title: Throttling
slug: throttling
category: resilience
kind: pattern
summary: Watch how heavily the system is loaded and regulate the work you accept to match, by slowing, deferring, degrading, or refusing lower-priority work before capacity runs out.
aliases:
  - Adaptive throttling
  - Load-aware throttling
tags:
  - fault-tolerance
  - overload
  - traffic-management
  - multi-tenancy
related:
  - rate-limiting
  - load-shedding
  - backpressure
  - graceful-degradation
  - queue-based-load-leveling
  - priority-queue
  - exponential-backoff-with-jitter
  - bulkhead
---

# Throttling

## Summary

Throttling regulates how much work a system accepts according to how loaded it is right now. When resource usage climbs toward a limit, the system slows intake: it defers background jobs, switches off expensive optional features, queues low-priority requests, and finally refuses some of them, while continuing to serve the most important work. Unlike [Rate Limiting](../rate-limiting/), which enforces a fixed per-client contract, throttling is a feedback loop driven by the system's own health.

## Also known as

Adaptive throttling, load-aware throttling. The word is used loosely in the industry: some products call fixed per-client limits "throttling" (Amazon API Gateway does), and network engineers use [bandwidth throttling](https://en.wikipedia.org/wiki/Bandwidth_throttling) for deliberate speed caps. In this catalog, Throttling means regulation based on current capacity, and fixed per-client quotas are [Rate Limiting](../rate-limiting/).

## Intent

Keep a system within its safe operating capacity under rising or spiky demand, so that it continues to meet its commitments for critical work, by trading away less important work in a controlled, prioritized way instead of letting everything degrade at once.

## Problem

Your scheduling platform lets clinics book appointments. It serves three kinds of work from the same cluster and database: patients booking and canceling appointments, staff running availability searches across many practitioners, and nightly CSV exports that clinics can also trigger on demand.

On the first Monday of flu season, booking traffic triples by 8 a.m. Every clinic administrator also opens the dashboard, which runs heavy availability searches, and a few large clinic chains trigger full exports to reconcile their weekend. Each request is legitimate, and no single client exceeds its rate limit. Together, though, they push the database connection pool to 100 percent and query latency from 20 milliseconds to 2 seconds. Booking requests now time out along with everything else.

A rate limit could not have helped: every client stayed within its quota. Adding servers takes minutes and does nothing for the database. What was missing is a mechanism that notices the system is near its limit and decides, on purpose, that exports can wait an hour, searches can return slightly stale cached results, and bookings get whatever capacity is left.

## Context and forces

- **Capacity is finite and slow to change.** Autoscaling takes minutes; databases often cannot scale at all during an incident.
- **Not all work is equally valuable.** A booking is revenue and patient care; an export can run later.
- **Demand is correlated.** Spikes come from shared causes (the season, a marketing email, Monday morning), so every client spikes at once.
- **Overload is nonlinear.** Past a saturation point, queues grow, latency explodes, and throughput falls. Staying slightly below the limit is far better than going slightly over.
- **Signals lag.** Utilization and latency measurements arrive after the fact, so the control loop must avoid oscillating.
- **Clients need to cooperate.** Refused or deferred work should come back later, not immediately.

## Solution

Measure the resources that actually limit the system, translate them into a pressure level, and map each pressure level to a set of throttling actions ordered from least to most painful.

Typical signals:

- Utilization of the bottleneck: connection pool, CPU, memory, queue depth, event-loop delay.
- Latency of the critical path, compared with its service-level objective.
- Downstream signals, such as `429` or `503` responses from a dependency you call.

Typical actions, in escalating order:

1. **Defer** background and batch work: pause schedulers, slow queue consumers, postpone exports.
2. **Degrade** optional features: serve cached or approximate results, skip recommendations, reduce page size. See [Graceful Degradation](../graceful-degradation/).
3. **Delay** lower-priority requests by queuing them with a short bound.
4. **Refuse** lower-priority requests with `503 Service Unavailable` or `429` and a `Retry-After`, while critical requests keep flowing.

The participants are:

- **Monitors**: sample the resource signals.
- **Controller**: turns signals into a pressure level, with hysteresis so it does not flap.
- **Priority classifier**: labels each request or job (critical, normal, background).
- **Throttle**: the admission point that applies the action for the current level and priority.
- **Clients**: honor `Retry-After` and back off.

Throttling can also run on the client side. Google's Site Reliability Engineering book describes adaptive throttling in which each client tracks how many requests it sent and how many the backend accepted, and starts rejecting locally once the ratio shows the backend is refusing work. That keeps rejected requests from even reaching the network.

## Structure

```mermaid
flowchart TB
    M[Monitors: pool utilization, p95 latency, queue depth] --> C[Controller with hysteresis]
    C -->|level| T{Throttle}
    R[Incoming request or job] --> K[Priority classifier]
    K --> T
    T -->|normal| A[Admit]
    T -->|elevated| D[Defer background, degrade optional features]
    T -->|high| Q[Queue or refuse normal priority]
    T -->|critical| X[Admit critical only, refuse the rest with 503]
```

The controller continuously turns measurements into one of a few pressure levels. Every request passes through the throttle, which looks at the current level and the request's priority and decides whether to admit it, admit a degraded version, defer it, or refuse it. As pressure falls, the controller steps back down one level at a time, waiting for the system to stay healthy before restoring each class of work.

## Example

The controller reads the bottleneck signals, computes a pressure level, and only steps down after a cool-down period, to avoid flapping.

```typescript
export type Pressure = "normal" | "elevated" | "high" | "critical";
export type Priority = "critical" | "normal" | "background";

const LEVELS: Pressure[] = ["normal", "elevated", "high", "critical"];

export interface Signals {
  dbPoolUtilization: number; // 0..1
  p95LatencyMs: number;
}

export class ThrottleController {
  private level: Pressure = "normal";
  private lastRaisedAt = 0;

  constructor(
    private readonly readSignals: () => Signals,
    private readonly latencyObjectiveMs: number,
    private readonly stepDownAfterMs = 30_000,
    private readonly now: () => number = Date.now,
  ) {}

  get current(): Pressure {
    return this.level;
  }

  /** Call on a short interval, for example every second. */
  evaluate(): Pressure {
    const { dbPoolUtilization, p95LatencyMs } = this.readSignals();
    const latencyRatio = p95LatencyMs / this.latencyObjectiveMs;
    const target: Pressure =
      dbPoolUtilization > 0.95 || latencyRatio > 3 ? "critical"
      : dbPoolUtilization > 0.85 || latencyRatio > 1.5 ? "high"
      : dbPoolUtilization > 0.7 || latencyRatio > 1 ? "elevated"
      : "normal";

    const currentIndex = LEVELS.indexOf(this.level);
    const targetIndex = LEVELS.indexOf(target);
    if (targetIndex > currentIndex) {
      this.level = target; // escalate immediately
      this.lastRaisedAt = this.now();
    } else if (targetIndex < currentIndex && this.now() - this.lastRaisedAt >= this.stepDownAfterMs) {
      this.level = LEVELS[currentIndex - 1]; // recover one step at a time
      this.lastRaisedAt = this.now();
    }
    return this.level;
  }
}

export type Admission =
  | { action: "admit"; degraded: boolean }
  | { action: "defer"; retryAfterSeconds: number }
  | { action: "reject"; retryAfterSeconds: number };

export function admit(level: Pressure, priority: Priority): Admission {
  if (priority === "critical") return { action: "admit", degraded: level !== "normal" };
  switch (level) {
    case "normal":
      return { action: "admit", degraded: false };
    case "elevated":
      return priority === "background"
        ? { action: "defer", retryAfterSeconds: 300 }
        : { action: "admit", degraded: true };
    case "high":
      return priority === "background"
        ? { action: "defer", retryAfterSeconds: 900 }
        : { action: "reject", retryAfterSeconds: 5 };
    case "critical":
      return { action: "reject", retryAfterSeconds: priority === "background" ? 1800 : 15 };
  }
}
```

The scheduling API wires it in. Bookings are critical, availability searches are normal and fall back to a cache when degraded, and exports are background work that is deferred to a queue.

```typescript
declare const dbPool: { inUse: number; size: number };
declare const latencyTracker: { p95(): number };
declare function bookAppointment(request: Request): Promise<Response>;
declare function searchAvailability(request: Request, options: { useCache: boolean }): Promise<Response>;
declare function enqueueExport(request: Request, notBefore: Date): Promise<string>;
declare function startExport(request: Request): Promise<Response>;

const controller = new ThrottleController(
  () => ({ dbPoolUtilization: dbPool.inUse / dbPool.size, p95LatencyMs: latencyTracker.p95() }),
  200, // latency objective for the booking path
);
setInterval(() => {
  const before = controller.current;
  const after = controller.evaluate();
  if (before !== after) console.warn(`throttle level ${before} -> ${after}`);
}, 1_000);

function classify(url: URL): Priority {
  if (url.pathname.startsWith("/v1/appointments")) return "critical";
  if (url.pathname.startsWith("/v1/exports")) return "background";
  return "normal";
}

function unavailable(retryAfterSeconds: number): Response {
  return new Response(JSON.stringify({ error: "temporarily_throttled" }), {
    status: 503,
    headers: { "content-type": "application/json", "retry-after": String(retryAfterSeconds) },
  });
}

export async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const decision = admit(controller.current, classify(url));

  switch (decision.action) {
    case "reject":
      return unavailable(decision.retryAfterSeconds);
    case "defer": {
      const notBefore = new Date(Date.now() + decision.retryAfterSeconds * 1000);
      const jobId = await enqueueExport(request, notBefore);
      return Response.json({ jobId, status: "scheduled", notBefore }, { status: 202 });
    }
    case "admit":
      if (url.pathname.startsWith("/v1/appointments")) return bookAppointment(request);
      if (url.pathname.startsWith("/v1/exports")) return startExport(request);
      return searchAvailability(request, { useCache: decision.degraded });
  }
}
```

On the flu-season Monday, pool utilization crosses 70 percent and the controller moves to "elevated". Exports are accepted but scheduled for later (`202 Accepted` with a job ID), and searches switch to cached availability, which cuts database load sharply. If pressure keeps rising, normal-priority searches start receiving `503` with a short `Retry-After`, but bookings are never refused by the throttle. As load falls, the controller waits 30 seconds at each level before restoring the next class of work.

## When to use

- Mixed workloads of different importance share a bottleneck you cannot scale quickly, such as a primary database.
- Demand spikes are correlated across many clients, so per-client rate limits do not prevent overload.
- You have work that can be deferred, degraded, or approximated without breaking promises.
- A downstream dependency signals that it is overloaded, and you want to slow your own consumption to match.
- Multi-tenant platforms that need to protect overall service health while honoring tenant priorities.

## When to not use

- When the goal is a fixed, documented per-client quota for fairness or billing. That is [Rate Limiting](../rate-limiting/).
- When all work is equally critical and nothing can be deferred or degraded. Throttling then reduces to refusing requests, which is [Load Shedding](../load-shedding/).
- When capacity can be added faster than overload develops, for example stateless services with fast autoscaling and spare headroom.
- When you have no reliable signal for the bottleneck. A controller driven by the wrong metric throttles healthy systems and ignores sick ones.
- Inside a streaming pipeline where the consumer can directly tell the producer to slow down. [Backpressure](../backpressure/) is simpler and more precise there.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Keeps the system below its saturation point under correlated spikes | Lower-priority users and features get worse service during peaks |
| Protects critical work by sacrificing optional work deliberately | Requires a priority model that the business agrees with |
| Adapts automatically; no fixed quota to tune per client | Control loops can oscillate or react too late without careful tuning |
| Buys time for autoscaling or operators to add capacity | Degraded and deferred paths must be built and tested |
| Turns a cliff-edge failure into a gradual, observable one | Harder for clients to predict than a published rate limit |

The central tension is between responsiveness and stability. A controller that reacts instantly to every blip throttles needlessly and flaps between levels, confusing clients and operators. One that reacts slowly lets the system cross its saturation point before acting, when recovery is much harder. The usual resolution is asymmetric: escalate fast, recover slowly with hysteresis, and act on leading signals such as pool utilization and queue depth rather than on error rates, which only rise after the damage is done.

## Implementation notes

- **Throttle on the real bottleneck.** CPU is often the wrong signal; connection pool saturation, queue depth, and latency against an objective are usually better.
- **Prefer cheap rejections.** Decide before doing expensive work, and make the rejection itself nearly free.
- **Send `Retry-After`.** Tell clients when to come back, and expect them to use [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/).
- **Pick status codes carefully.** `503` signals server-side capacity trouble; `429` signals the client sent too much. Some APIs use `429` for both; be consistent and document it.
- **Make priority explicit.** Pass a priority or criticality value with each request (some systems propagate it across service calls), and use a [Priority Queue](../priority-queue/) for deferred work.
- **Test the degraded modes.** Force each pressure level in staging and in game days. Degraded paths that are never exercised fail when needed.
- **Combine with per-tenant fairness.** Within a priority class, share remaining capacity fairly so that one tenant cannot claim it all; Kubernetes API Priority and Fairness does exactly this.

## Known uses

- Kubernetes API Priority and Fairness classifies API server requests into priority levels and queues them fairly when the server is busy.
- Google's Site Reliability Engineering book describes client-side adaptive throttling and request criticality for handling overload.
- Microsoft Azure services such as Azure Resource Manager and Azure Storage throttle requests and return `Retry-After` guidance when limits or capacity are exceeded.
- Amazon DynamoDB rejects requests that exceed provisioned or burst capacity with a throttling exception that the AWS SDKs retry with backoff.

## Related patterns

- [Rate Limiting](../rate-limiting/): enforces a fixed, per-client quota regardless of system load; throttling responds to load.
- [Load Shedding](../load-shedding/): the final stage of throttling, dropping work outright to survive.
- [Backpressure](../backpressure/): a consumer signaling its producer to slow down, the in-pipeline analog of throttling.
- [Graceful Degradation](../graceful-degradation/): the "degrade optional features" step of a throttling policy.
- [Queue-Based Load Leveling](../queue-based-load-leveling/): where deferred work waits until capacity returns.
- [Priority Queue](../priority-queue/): orders deferred work so the most important runs first.
- [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/): how clients should respond to throttling.
- [Bulkhead](../bulkhead/): reserves capacity per workload, a static complement to dynamic throttling.

## References and further reading

- Microsoft, "Throttling pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/throttling>
- Microsoft, "Rate Limiting pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/rate-limiting-pattern>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 21, "Handling Overload". <https://sre.google/sre-book/handling-overload/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 22, "Addressing Cascading Failures". <https://sre.google/sre-book/addressing-cascading-failures/>
- Amazon Builders' Library, "Using load shedding to avoid overload". <https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/>
- Amazon Builders' Library, "Fairness in multi-tenant systems". <https://aws.amazon.com/builders-library/fairness-in-multi-tenant-systems/>
- Kubernetes documentation, "API Priority and Fairness". <https://kubernetes.io/docs/concepts/cluster-administration/flow-control/>
- Amazon Web Services, "Throttle requests to your REST APIs for better throughput in API Gateway", Amazon API Gateway Developer Guide. <https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html>
- Wikipedia, "Bandwidth throttling". <https://en.wikipedia.org/wiki/Bandwidth_throttling>
