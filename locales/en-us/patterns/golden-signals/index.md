---
title: Golden Signals
slug: golden-signals
category: devops
kind: pattern
summary: Monitor every user-facing service through four signals (latency, traffic, errors, and saturation) so that dashboards and alerts start from what users feel rather than from whatever metrics happen to exist.
aliases:
  - Four Golden Signals
tags:
  - site-reliability-engineering
  - observability
  - monitoring
  - metrics
related:
  - application-metrics
  - service-level-objective
  - error-budget
  - synthetic-monitoring
  - distributed-tracing
  - load-shedding
  - runbook
  - health-endpoint-monitoring
---

# Golden Signals

## Summary

The golden signals are four measurements that, taken together, describe the health of almost any request-serving system: **latency** (how long requests take), **traffic** (how much demand there is), **errors** (how many requests fail), and **saturation** (how full the service is). Google's *Site Reliability Engineering* book proposed them as the minimum set to monitor for a user-facing system. If you can only measure four things, measure these, and build dashboards and alerts around them first.

## Also known as

Four Golden Signals.

## Intent

Give every service a small, consistent, user-centered set of health measurements, so that anyone can tell at a glance whether a service is healthy, and so that alerts trigger on symptoms users feel instead of on internal causes.

## Problem

A logistics company runs forty services. Each team chose its own metrics. The route-planning service exports two hundred time series, including garbage collection pauses, thread pool sizes, and cache hit rates, but nothing that says how long a route request takes. The tracking service reports average response time, which looked fine during last week's incident because a few fast health checks diluted the slow requests. The label-printing service counts errors but not total requests, so nobody can tell whether fifty errors an hour is a crisis or noise.

When an incident spans several services, the on-call engineer opens five dashboards built by five teams with five vocabularies and tries to work out which service is the source and which are victims. Alerts are just as uneven: some services page on CPU usage, others on nothing at all. The organization has plenty of [Application Metrics](../application-metrics/); it lacks an agreement about which few of them matter.

## Context and forces

- **Too many metrics hide the important ones.** Instrumentation is cheap, attention is not. A dashboard with fifty panels is a dashboard nobody reads during an outage.
- **Users notice symptoms, not causes.** Slow pages, failed requests, and timeouts are what matter to users. High CPU usage matters only if it causes one of those.
- **Averages lie.** Mean latency hides the slow requests that make users leave; the slowest 1% may matter most, as described in Dean and Barroso's "The Tail at Scale".
- **Failure modes interact.** An error spike can lower latency (failing fast), and saturation can raise latency long before it raises errors. You need several signals to interpret any one of them.
- **Teams need a shared language.** Consistent names and meanings across services make cross-service dashboards and on-call rotations possible.
- **Capacity problems arrive gradually.** Saturation often warns of trouble hours or days before latency and errors move.

## Solution

Instrument every request-serving component to report the same four signals, with consistent names and dimensions, and build each service's primary dashboard and its first alerts from them.

- **Latency**: the time it takes to serve a request, recorded as a distribution so that you can read percentiles such as the 50th, 95th, and 99th. Track successful and failed requests separately. The SRE book points out that a fast error (an immediate `500`) can make latency look better while users suffer, and a slow error is worse than a fast one.
- **Traffic**: demand on the system in a unit that makes sense for it, such as HTTP requests per second, messages consumed per second, transactions per second, or concurrent sessions.
- **Errors**: the rate of requests that fail, whether explicitly (a `5xx` status), implicitly (a `200` with the wrong content), or by policy (any response slower than a committed threshold counts as an error).
- **Saturation**: how full the most constrained resource is, such as memory, connection pools, thread pools, queue depth, disk I/O, or event loop delay. Pick what limits *this* service. Saturation is often best expressed as a leading indicator: utilization near a known limit, or a queue that is growing.

The four signals map onto the structure of a [queueing](https://en.wikipedia.org/wiki/Queueing_theory) system: arrivals (traffic), service time (latency), failures (errors), and the queue and capacity (saturation). That is why they generalize so well.

Two related methods cover neighboring ground. Tom Wilkie's RED method (rate, errors, duration) is the golden signals without saturation, aimed at request-driven microservices. Brendan Gregg's USE method (utilization, saturation, errors) applies to every *resource* (CPU, disks, network interfaces) rather than every service. Many teams use RED or golden signals for services and USE for the infrastructure under them.

## Structure

```mermaid
flowchart LR
    Clients[Clients] -->|requests| Svc[Order service]
    Svc --> Dep[(Database and dependencies)]
    Svc -.->|"traffic: requests/s"| M[(Metrics backend)]
    Svc -.->|"errors: failed requests/s"| M
    Svc -.->|"latency: histogram by outcome"| M
    Svc -.->|"saturation: pool use, event loop delay"| M
    M --> Dash[Golden signals dashboard]
    M --> Alerts["Symptom alerts (errors, latency)"]
    M --> Cap["Capacity warnings (saturation)"]
```

Each service emits the same four signals, with the same names and labels (service, route, outcome). The metrics backend turns them into one standard dashboard per service, symptom-based alerts on errors and latency (ideally expressed as a [Service Level Objective](../service-level-objective/)), and capacity warnings on saturation that open tickets rather than paging.

## Example

The TypeScript below instruments an order service with the OpenTelemetry metrics API. One wrapper records traffic, errors, and latency for every request; saturation comes from the database connection pool and from Node.js event loop delay, the two resources this service runs out of first.

```typescript
import { metrics, type Attributes } from "@opentelemetry/api";
import { monitorEventLoopDelay } from "node:perf_hooks";

const meter = metrics.getMeter("order-service", "1.4.0");

// Latency histogram doubles as the traffic and error source: its count gives
// requests per second and the outcome attribute separates failures.
const requestDuration = meter.createHistogram("http.server.request.duration", {
  description: "Duration of inbound HTTP requests",
  unit: "s",
});
const inFlight = meter.createUpDownCounter("http.server.active_requests", {
  description: "Requests currently being served",
});

type Outcome = "success" | "client_error" | "server_error";

function outcomeFor(status: number): Outcome {
  if (status >= 500) return "server_error";
  if (status >= 400) return "client_error";
  return "success";
}

interface HttpResult { status: number; body: unknown }

export async function instrumented(
  route: string,
  method: string,
  handler: () => Promise<HttpResult>,
): Promise<HttpResult> {
  const base: Attributes = { "http.route": route, "http.request.method": method };
  const started = performance.now();
  inFlight.add(1, base);
  let status = 500;
  try {
    const result = await handler();
    status = result.status;
    return result;
  } finally {
    inFlight.add(-1, base);
    requestDuration.record((performance.now() - started) / 1000, {
      ...base,
      "http.response.status_code": status,
      outcome: outcomeFor(status),
    });
  }
}
```

Saturation is specific to the service. Here, the connection pool's utilization and the event loop's 99th-percentile delay are reported as observable gauges that the SDK reads on each collection cycle.

```typescript
interface ConnectionPool { readonly size: number; readonly inUse: number; readonly waiting: number }
declare const ordersDbPool: ConnectionPool;

const loopDelay = monitorEventLoopDelay({ resolution: 20 });
loopDelay.enable();

meter
  .createObservableGauge("db.client.connection.utilization", {
    description: "Fraction of database connections in use",
  })
  .addCallback((result) => {
    result.observe(ordersDbPool.inUse / ordersDbPool.size, { pool: "orders-db" });
  });

meter
  .createObservableGauge("db.client.connection.waiting", { description: "Requests waiting for a connection" })
  .addCallback((result) => result.observe(ordersDbPool.waiting, { pool: "orders-db" }));

meter
  .createObservableGauge("nodejs.eventloop.delay.p99", { description: "Event loop delay, 99th percentile", unit: "s" })
  .addCallback((result) => {
    result.observe(loopDelay.percentile(99) / 1e9); // nanoseconds to seconds
    loopDelay.reset();
  });

// Usage in a route handler.
declare function createOrder(input: unknown): Promise<{ id: string }>;

async function postOrders(body: unknown): Promise<HttpResult> {
  return instrumented("/orders", "POST", async () => {
    const order = await createOrder(body);
    return { status: 201, body: order };
  });
}
```

On the dashboard, the four panels read naturally. Traffic is the rate of the histogram's count. Errors are the rate of `outcome="server_error"` divided by traffic. Latency is the 99th percentile of `outcome="success"`, plotted next to the same percentile for failures. Saturation is pool utilization, waiting requests, and event loop delay. Alerts page on errors and latency through an SLO; saturation above 80% for an hour opens a ticket for capacity work.

## When to use

- You are designing monitoring for a new service and need a sensible default before you know its failure modes.
- An organization wants consistent dashboards and on-call practices across many services and teams.
- Existing alerts are mostly cause-based (CPU, memory, disk) and you want to move toward symptom-based alerting.
- You need candidate indicators for [Service Level Objectives](../service-level-objective/): errors and latency map directly onto availability and latency SLIs.
- Incidents span multiple services and responders need to tell quickly which service is the source.

## When to not use

- As the complete picture for batch jobs and data pipelines. There, freshness, throughput, completeness, and correctness matter more than per-request latency; adapt the signals rather than forcing them.
- As a reason to stop collecting deeper diagnostics. Golden signals tell you *that* something is wrong and roughly *where*; [Distributed Tracing](../distributed-tracing/), logs, and profiling tell you *why*.
- To page on saturation alone. High utilization without user impact is a capacity ticket, not a 3 a.m. wake-up.
- For pure infrastructure resources (a disk, a network interface), where the USE method fits better.
- As a substitute for checking the journey from outside. Internal signals miss DNS, CDN, and certificate failures; add [Synthetic Monitoring](../synthetic-monitoring/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Small, memorable, and applicable to nearly any request-serving system | Too coarse to diagnose root causes on its own |
| Centers monitoring on user-visible symptoms | Saturation is service-specific and needs real thought to choose |
| Consistent vocabulary across services and teams | Errors can hide in successful-looking responses unless you define them carefully |
| Natural source for SLIs and SLO-based alerts | Percentile latency needs histograms, which cost more storage than averages |
| Saturation gives early warning of capacity problems | Aggregated signals can hide a failing tenant, region, or endpoint unless you add dimensions |

The central tension is between simplicity and coverage. Four signals are easy to standardize and to read under stress, which is the whole point, but no fixed list captures every failure mode. Treat the golden signals as the floor, not the ceiling: every service gets them, with consistent names, before anything else; then each team adds the few service-specific metrics its own incidents have shown to matter.

## Implementation notes

- **Use histograms, not averages, for latency.** Record durations in a histogram so the backend can compute percentiles across instances. You cannot correctly average percentiles that each instance computed on its own.
- **Split latency by outcome.** Fast failures drag the overall latency down and hide trouble. Plot successful-request latency separately.
- **Define errors from the user's side.** Count `5xx` responses and timeouts, and also responses that are wrong in content. Decide explicitly whether `4xx` responses are the caller's fault (usually) or yours (for example, `429 Too Many Requests` under [Load Shedding](../load-shedding/)).
- **Choose saturation per service.** For a Node.js service, event loop delay and connection pool use are typical. For a JVM service, thread pools and heap. For a queue consumer, queue depth and age of the oldest message.
- **Watch cardinality.** Labels such as route and status code are fine; user identifiers and raw URLs will explode your metrics backend.
- **Follow semantic conventions.** OpenTelemetry's semantic conventions for HTTP metrics give names and attributes that tools understand without custom configuration.
- **Measure at more than one place.** The load balancer's view includes requests your service never saw. Compare both.
- **Link alerts to a [Runbook](../runbook/).** Each golden-signal alert should say what the signal means for this service and where to look next.

## Known uses

- Google's SRE teams use the four golden signals as the baseline for monitoring user-facing systems, as described in the SRE book.
- Grafana Labs promotes the RED method for microservices, and many Prometheus-based dashboards follow its rate, errors, and duration layout.
- Service meshes such as Istio and Linkerd emit request volume, success rate, and latency for every service automatically, which covers three of the four signals without code changes.
- Managed observability products, including Google Cloud Monitoring, Azure Monitor Application Insights, and Datadog APM, present request rate, error rate, and latency as the default service view.

## Related patterns

- [Application Metrics](../application-metrics/): the mechanism for collecting measurements; golden signals say which measurements to collect first.
- [Service Level Objective](../service-level-objective/): errors and latency become SLIs, and the SLO turns them into alerts.
- [Error Budget](../error-budget/): burn-rate alerts are usually computed from the error and latency signals.
- [Synthetic Monitoring](../synthetic-monitoring/): the outside view that complements these inside measurements.
- [Distributed Tracing](../distributed-tracing/): explains a latency or error spike by showing where time went.
- [Load Shedding](../load-shedding/): a response to saturation; shed requests show up as errors, so classify them deliberately.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): a binary instance-level check, coarser than the golden signals.
- [Runbook](../runbook/): what the responder reads when a golden-signal alert fires.

## References and further reading

- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering: How Google Runs Production Systems*, O'Reilly, 2016, chapter 6, "Monitoring Distributed Systems". <https://sre.google/sre-book/monitoring-distributed-systems/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, and Stephen Thorne (editors), *The Site Reliability Workbook*, O'Reilly, 2018, chapter "Monitoring". <https://sre.google/workbook/monitoring/>
- Tom Wilkie, "The RED Method: How to Instrument Your Services", Grafana Labs blog, 2018. <https://grafana.com/blog/2018/08/02/the-red-method-how-to-instrument-your-services/>
- Brendan Gregg, "The USE Method". <https://www.brendangregg.com/usemethod.html>
- Jeffrey Dean and Luiz André Barroso, "The Tail at Scale", *Communications of the ACM*, 56(2), 2013. <https://doi.org/10.1145/2408776.2408794>
- Brendan Gregg, *Systems Performance: Enterprise and the Cloud*, 2nd edition, Addison-Wesley, 2020.
- OpenTelemetry, "Signals" documentation. <https://opentelemetry.io/docs/concepts/signals/>
- Cindy Sridharan, *Distributed Systems Observability*, O'Reilly, 2018.
