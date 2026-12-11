---
title: Load Shedding
slug: load-shedding
category: resilience
kind: pattern
summary: When a service is past its capacity, reject some requests early and cheaply so that the requests it does accept still succeed on time.
aliases:
  - Shed Load
  - Admission Control
tags:
  - overload
  - fault-tolerance
  - distributed-systems
  - capacity
related:
  - backpressure
  - rate-limiting
  - throttling
  - circuit-breaker
  - graceful-degradation
  - deadline-propagation
  - queue-based-load-leveling
  - retry-storm
---

# Load Shedding

## Summary

Load shedding is a server protecting itself from more work than it can finish. When the service detects that it is at capacity, it rejects excess requests immediately, with a cheap and explicit "too busy" answer, instead of accepting everything and finishing nothing on time. The goal is to keep goodput (useful, on-time responses) high while total demand keeps climbing.

## Also known as

Shed Load (the name Michael Nygard uses in *Release It!*), admission control, overload protection.

## Intent

Keep a service productive under overload by refusing the work it cannot complete in time, preferring to drop the least important work first, and telling callers clearly so they can back off or go elsewhere.

## Problem

Picture an order service that comfortably handles 800 requests per second per instance. A marketing email goes out, and traffic jumps to 1,500 requests per second. The service does not refuse anything, so every request is accepted, parsed, and placed on the event loop or in a thread pool queue. CPU hits 100 percent. Latency climbs from 40 milliseconds to 8 seconds.

Clients have a 2-second timeout, so they give up on almost every request. The service, unaware, keeps working on requests whose callers have already left. It is now spending nearly all of its capacity producing answers nobody reads. Throughput looks high on the dashboard, but goodput is close to zero. Worse, clients retry their timed-out calls, so demand rises to 3,000 requests per second, and the service never recovers on its own. This is the classic shape of a [cascading failure](https://en.wikipedia.org/wiki/Cascading_failure) and of a [Retry Storm](../retry-storm/).

The painful lesson is that an overloaded server that accepts everything serves almost nobody, while one that turns away half the traffic quickly can serve the other half well.

## Context and forces

- **Capacity is finite and changes.** A deployment, a slow dependency, or a noisy neighbor can cut capacity without warning, so a fixed number configured last quarter is rarely right.
- **Queued work goes stale.** Requests that wait in a queue past the caller's timeout are pure waste when they finally run.
- **Rejecting must be cheap.** If saying "no" costs nearly as much as saying "yes", shedding does not help.
- **Not all work is equal.** A checkout matters more than a recommendation widget; a user-facing request matters more than a batch reindex.
- **Callers react to rejections.** A clear rejection lets clients back off, fail over, or degrade. A vague timeout invites blind retries.
- **Autoscaling is too slow for spikes.** New capacity takes minutes; overload arrives in seconds.

## Solution

Put an admission check at the front door of the service, before any expensive work. For each incoming request, the check consults a signal of current load and decides to admit or reject.

Useful load signals include:

- **Concurrency**: the number of requests in flight. By [Little's law](https://en.wikipedia.org/wiki/Little%27s_law), concurrency equals throughput times latency, so a concurrency cap bounds both.
- **Queue wait time**: how long a request sat before a worker picked it up. This is the most direct measure of whether the service is keeping up.
- **Resource utilization**: CPU, memory, or connection pool occupancy.
- **Remaining deadline**: if the caller's deadline has already passed or is about to, the work is worthless.

The participants are:

- **Admission controller**: holds the limits and the current counters, and makes the admit or reject decision.
- **Priority classifier**: assigns each request a criticality, from route, caller identity, or a header.
- **Bounded queue**: an optional short waiting area for requests that arrive at a busy moment, with a maximum length and a maximum wait.
- **Rejection response**: a fast, explicit answer such as HTTP `503 Service Unavailable` with a `Retry-After` header, or gRPC `RESOURCE_EXHAUSTED`.

Load shedding is a server-side decision based on the server's own health. That separates it from its neighbors. [Rate Limiting](../rate-limiting/) enforces a per-client quota regardless of how healthy the server is. [Throttling](../throttling/) caps or slows resource use, often per tenant, against an agreed budget. [Backpressure](../backpressure/) asks the producer to slow down rather than discarding work. A [Circuit Breaker](../circuit-breaker/) is the client-side mirror image: the caller stops sending to a dependency it believes is unhealthy.

## Structure

```mermaid
flowchart LR
    C[Client] --> A{Admission controller}
    A -->|capacity free| W[Worker]
    A -->|busy, important| Q[Bounded queue]
    Q -->|slot frees in time| W
    Q -->|waited too long| R[503 + Retry-After]
    A -->|busy, sheddable or queue full| R
    W --> S[Response]
```

A request reaches the admission controller first. If a slot is free, it runs. If the service is busy, important requests may wait briefly in a bounded queue, while low-priority requests are rejected at once. Anything that waits longer than its allowance is rejected rather than run late. Every rejection is cheap: no body parsing, no database call, no downstream fan-out.

## Example

The shedder below caps concurrency, keeps a small bounded queue with a maximum wait, reserves part of the capacity for critical traffic, and rejects sheddable traffic the moment the service is busy.

```typescript
export type Priority = "critical" | "default" | "sheddable";

export class OverloadedError extends Error {
  constructor(
    public readonly reason: "queue-full" | "queue-timeout" | "low-priority",
    public readonly retryAfterSeconds: number,
  ) {
    super(`Request shed: ${reason}`);
    this.name = "OverloadedError";
  }
}

export interface LoadShedderOptions {
  maxConcurrent: number;       // requests allowed to run at once
  reservedForCritical: number; // 0..1, share of slots only critical work may use
  maxQueueLength: number;
  maxQueueWaitMs: number;
  onShed?: (priority: Priority, reason: OverloadedError["reason"]) => void;
}

interface Waiter {
  priority: Priority;
  admit: () => void;
  timer: ReturnType<typeof setTimeout>;
}

export class LoadShedder {
  private inFlight = 0;
  private readonly queue: Waiter[] = [];

  constructor(private readonly options: LoadShedderOptions) {}

  get concurrency(): number {
    return this.inFlight;
  }

  async run<T>(priority: Priority, work: () => Promise<T>): Promise<T> {
    await this.admit(priority);
    try {
      return await work();
    } finally {
      this.release();
    }
  }

  private limitFor(priority: Priority): number {
    if (priority === "critical") return this.options.maxConcurrent;
    return Math.floor(this.options.maxConcurrent * (1 - this.options.reservedForCritical));
  }

  private admit(priority: Priority): Promise<void> {
    const queuedAhead =
      priority === "critical" ? this.queue.some((w) => w.priority === "critical") : this.queue.length > 0;

    if (!queuedAhead && this.inFlight < this.limitFor(priority)) {
      this.inFlight++;
      return Promise.resolve();
    }
    if (priority === "sheddable") return this.shed(priority, "low-priority");
    if (this.queue.length >= this.options.maxQueueLength) return this.shed(priority, "queue-full");

    return new Promise<void>((resolve, reject) => {
      const waiter: Waiter = {
        priority,
        admit: resolve,
        timer: setTimeout(() => {
          this.queue.splice(this.queue.indexOf(waiter), 1);
          this.options.onShed?.(priority, "queue-timeout");
          reject(new OverloadedError("queue-timeout", 1));
        }, this.options.maxQueueWaitMs),
      };
      // Critical work goes ahead of everything that is not critical.
      const firstNonCritical = this.queue.findIndex((w) => w.priority !== "critical");
      if (priority === "critical" && firstNonCritical !== -1) this.queue.splice(firstNonCritical, 0, waiter);
      else this.queue.push(waiter);
    });
  }

  private release(): void {
    this.inFlight--;
    const next = this.queue[0];
    if (next && this.inFlight < this.limitFor(next.priority)) {
      this.queue.shift();
      clearTimeout(next.timer);
      this.inFlight++;
      next.admit();
    }
  }

  private shed(priority: Priority, reason: OverloadedError["reason"]): Promise<never> {
    this.options.onShed?.(priority, reason);
    return Promise.reject(new OverloadedError(reason, 1));
  }
}
```

Here it is guarding an order service built on `node:http`. Priority comes from the route, the check happens before the body is read, and a rejection is a fast `503` with `Retry-After`.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

const shedder = new LoadShedder({
  maxConcurrent: 200,
  reservedForCritical: 0.2,
  maxQueueLength: 100,
  maxQueueWaitMs: 250,
  onShed: (priority, reason) => metrics.increment("requests_shed_total", { priority, reason }),
});

function classify(req: IncomingMessage): Priority {
  const path = new URL(req.url ?? "/", "http://localhost").pathname;
  if (path.startsWith("/orders") && req.method === "POST") return "critical"; // checkout
  if (path.startsWith("/recommendations")) return "sheddable";
  return "default";
}

const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
  // Work whose caller has already given up is shed before it costs anything.
  const deadline = Number(req.headers["x-request-deadline"]);
  if (Number.isFinite(deadline) && deadline <= Date.now()) {
    res.writeHead(503, { "retry-after": "1" }).end();
    return;
  }

  try {
    await shedder.run(classify(req), () => handle(req, res));
  } catch (error) {
    if (error instanceof OverloadedError) {
      res.writeHead(503, { "retry-after": String(error.retryAfterSeconds), "content-type": "application/json" });
      res.end(JSON.stringify({ error: "overloaded", reason: error.reason }));
      return;
    }
    res.writeHead(500).end();
  }
});

server.listen(8080);

declare function handle(req: IncomingMessage, res: ServerResponse): Promise<void>;
declare const metrics: { increment(name: string, labels: Record<string, string>): void };
```

Three details matter. The queue wait is short (250 milliseconds), far below the caller's timeout, so nothing that waits is already stale when it runs. Sheddable traffic never queues at all. And the shed counter is labeled by priority and reason, so a dashboard can show the moment the service starts protecting itself.

## When to use

- The service receives traffic it does not control: public APIs, user-facing endpoints, shared internal platforms.
- Load can spike faster than autoscaling can add capacity.
- Callers have timeouts, so work that runs late is wasted.
- Requests differ in importance and you can tell them apart cheaply at the door.
- You have seen latency climb without bound under load, or a service that never recovered from a spike until restarted.

## When to not use

- For offline or batch consumers that pull work at their own pace from a durable queue. There the queue already absorbs overload; use [Queue-Based Load Leveling](../queue-based-load-leveling/) and [Backpressure](../backpressure/) instead.
- When the work cannot be safely dropped and the caller cannot retry, such as an unacknowledged message from a device that will not resend. Slow the producer down instead.
- As a replacement for capacity planning. Shedding during a five-minute spike is healthy; shedding 30 percent of traffic every afternoon means you are under-provisioned.
- When you need to enforce fairness between customers. A global shedder rejects whoever arrives at a bad moment; per-tenant [Rate Limiting](../rate-limiting/) or [Throttling](../throttling/) addresses fairness.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Keeps goodput and latency stable as demand exceeds capacity | Some requests fail that a bigger fleet could have served |
| Prevents slow collapse and helps the service recover on its own | Limits are hard to tune and drift as code and hardware change |
| Gives callers a clear, fast signal to back off or fail over | Clients that retry immediately on `503` can undo the benefit |
| Lets you protect critical work by shedding low-value work first | Priority schemes need discipline, or everything gets labeled critical |
| Cheap to implement in-process; no extra infrastructure | Per-instance decisions can disagree when load is uneven across instances |

The central tension is between serving as many requests as possible and serving the accepted ones well. A generous limit admits more work but lets latency and failure rates rise right up to the cliff edge; a strict one keeps latency flat but turns away requests the service could have handled. Prefer signals that measure the thing you care about, such as queue wait time or concurrency relative to observed latency, over raw CPU, and test the limit with load tests that push well past it.

## Implementation notes

- **Shed as early and as cheaply as possible.** Reject before authentication if you can, and certainly before reading large bodies or calling dependencies. A load balancer or proxy in front of the service can shed even earlier.
- **Prefer adaptive limits.** Static concurrency limits go stale. Adaptive algorithms borrowed from [TCP congestion control](https://en.wikipedia.org/wiki/TCP_congestion_control), such as the gradient and AIMD (additive increase, multiplicative decrease) limiters in Netflix's concurrency-limits library, raise and lower the limit based on observed latency.
- **Consider LIFO or CoDel under overload.** When a queue is long, the oldest request is the one most likely to be stale. Queue management in the style of [CoDel](https://en.wikipedia.org/wiki/CoDel) (controlled delay) drops requests that have waited too long, which keeps the standing queue short.
- **Make retries cooperate.** Send `Retry-After`, and make sure clients use [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/) and retry budgets. Google's SRE book recommends that clients also throttle themselves when they see a high rejection rate.
- **Propagate deadlines.** With [Deadline Propagation](../deadline-propagation/), every hop can tell whether a request is still worth doing.
- **Do not shed health checks blindly.** If the liveness probe is rejected under load, an orchestrator may restart instances that were merely busy, making the overload worse. Treat probes as critical, and keep them cheap.
- **Test it.** Run load tests at two or three times capacity and confirm that goodput stays flat and that latency for admitted requests stays inside your [Service Level Objective](../service-level-objective/).

## Known uses

- Google's production services use criticality labels on requests and per-task load shedding, described in the SRE book's "Handling Overload" chapter.
- Amazon services shed load based on in-flight concurrency and queue time, as described by David Yanacek in the Amazon Builders' Library.
- Netflix's Zuul gateway implements prioritized load shedding, and its concurrency-limits library provides adaptive limiters for Java services.
- Envoy proxy offers an admission control filter that probabilistically rejects requests based on recent success rates.
- The Linux kernel and many routers use active queue management such as CoDel to drop packets before buffers fill.

## Related patterns

- [Backpressure](../backpressure/): slows producers down instead of dropping their work; the better choice when the producer can wait.
- [Rate Limiting](../rate-limiting/): per-client quotas enforced regardless of server health.
- [Throttling](../throttling/): caps resource use against a budget, often per tenant.
- [Circuit Breaker](../circuit-breaker/): the client-side counterpart that stops calling an overloaded dependency.
- [Graceful Degradation](../graceful-degradation/): reduces the cost of each request so fewer have to be shed.
- [Deadline Propagation](../deadline-propagation/): tells each hop when a request has become worthless.
- [Queue-Based Load Leveling](../queue-based-load-leveling/): absorbs bursts in a durable queue when work can be deferred.
- [Retry Storm](../retry-storm/): the anti-pattern that turns an overload into an outage.

## References and further reading

- David Yanacek, "Using load shedding to avoid overload", Amazon Builders' Library. <https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 21, "Handling Overload". <https://sre.google/sre-book/handling-overload/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 22, "Addressing Cascading Failures". <https://sre.google/sre-book/addressing-cascading-failures/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, and Stephen Thorne (editors), *The Site Reliability Workbook*, O'Reilly, 2018, chapter 11, "Managing Load". <https://sre.google/workbook/managing-load/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. Covers Shed Load and Create Back Pressure as stability patterns. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Ben Maurer, "Fail at Scale", *ACM Queue*, volume 13, issue 8, 2015. Describes adaptive LIFO and controlled-delay queuing at Facebook.
- Netflix, concurrency-limits library. <https://github.com/Netflix/concurrency-limits>
- Envoy documentation, "Admission Control". <https://www.envoyproxy.io/docs/envoy/latest/configuration/http/http_filters/admission_control_filter>
- R. Fielding, M. Nottingham, and J. Reschke (editors), RFC 9110, "HTTP Semantics", 2022, section 15.6.4, "503 Service Unavailable". <https://www.rfc-editor.org/rfc/rfc9110.html#name-503-service-unavailable>
