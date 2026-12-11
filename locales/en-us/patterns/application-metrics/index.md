---
title: Application Metrics
slug: application-metrics
category: devops
kind: pattern
summary: Instrument services to record numeric measurements such as request counts, latency distributions, and business outcomes, and aggregate them as time series for dashboards and alerts.
aliases:
  - Service metrics
  - Instrumentation
tags:
  - observability
  - monitoring
  - prometheus
  - alerting
related:
  - golden-signals
  - service-level-objective
  - error-budget
  - distributed-tracing
  - log-aggregation
  - structured-logging
  - health-endpoint-monitoring
  - synthetic-monitoring
---

# Application Metrics

## Summary

Application metrics are numeric measurements that a service records about its own behavior, such as how many requests it handled, how long they took, how many failed, and how many orders it placed, aggregated in memory and exported as [time series](https://en.wikipedia.org/wiki/Time_series_database). Because a metric summarizes thousands of events into a few numbers per interval, it is cheap to store, fast to query, and ideal for dashboards and alerts. Metrics tell you that something changed and by how much; logs and traces then tell you why.

## Also known as

Service metrics, instrumentation, or telemetry metrics. Microservices pattern catalogs list it as Application metrics.

## Intent

Give operators and developers a continuous, low-cost, quantitative view of each service's health and business behavior, suitable for trend analysis, capacity planning, and alerting.

## Problem

A payment service handles 1,500 requests per second across 12 instances. The team learns about problems from customers: last Tuesday, a provider change caused card declines to rise from 4% to 19% for three hours before anyone noticed. The service logged every decline, but nobody watches a log stream scroll by, and computing a decline ratio from logs means scanning millions of lines.

When someone did investigate, they could not answer basic questions quickly. Was latency worse than last week? Which route was slow? Were all instances affected or only one? Was the thread pool saturated? Each question meant a slow, expensive log query, and some (like pool saturation) were not logged at all.

What the team lacked was a set of continuously maintained numbers, cheap enough to keep for every instance at every moment, that an alert rule could watch.

## Context and forces

- **Volume.** Recording every event in detail is expensive; summarizing them in-process is cheap.
- **Questions are mostly about rates and distributions.** "Requests per second", "error ratio", and "99th-percentile latency" drive most operational decisions.
- **Alerting needs fast, reliable queries.** An alert rule evaluated every 30 seconds cannot scan raw logs.
- **Averages lie.** Mean latency hides the slow tail that users actually feel; you need distributions.
- **Dimensions help until they explode.** Breaking metrics down by route, status, and region is valuable; breaking them down by user ID creates millions of series and can take down the monitoring system.
- **Instances come and go.** Metrics must aggregate across instances and survive restarts gracefully.

## Solution

Instrument the application to maintain a small set of metric objects in memory and expose or push their current values periodically to a metrics backend, which stores them as time series and supports queries, dashboards, and alert rules.

Use the standard metric types:

- **Counter**: a value that only increases, such as requests handled or payments declined. The backend derives rates from it. Counters reset on restart, and rate functions account for that.
- **Gauge**: a value that goes up and down, such as requests in flight, queue depth, or pool connections in use.
- **Histogram**: counts of observations in configurable buckets, plus their sum and count, such as request durations. Histograms can be aggregated across instances and used to estimate [percentiles](https://en.wikipedia.org/wiki/Percentile).
- **Summary**: client-computed quantiles. Cheaper to query, but quantiles from different instances cannot be meaningfully combined, so prefer histograms for services that scale horizontally.

Each metric has a name and a set of **labels** (also called attributes or dimensions) with bounded value sets, such as `route`, `method`, `status_code`, or `outcome`. Every unique combination of label values is a separate time series, so the number of possible combinations, the cardinality, is the main cost driver.

Instrument at three levels:

1. **Request level**: rate, errors, and duration for every endpoint and every outbound dependency (the RED method).
2. **Resource level**: utilization, saturation, and errors of pools, queues, and runtimes (the USE method), plus runtime metrics such as garbage collection pauses and event-loop lag.
3. **Business level**: payments captured, declines by reason, orders placed, sign-ups. These often detect problems that technical metrics miss.

The participants are the **instrumented code**, the **metrics library** (which owns the in-memory registry and metric types), the **exposition or export mechanism** (a pull endpoint scraped by the backend, or a push to a collector), the **time-series backend**, and the **dashboards and alert rules** that consume it.

## Structure

```mermaid
flowchart LR
    subgraph Instance1[payment-service instance]
        C1[Handlers and clients] -->|inc, observe, set| REG1[Metrics registry]
        REG1 --> EP1["/metrics endpoint"]
    end
    subgraph Instance2[payment-service instance]
        C2[Handlers and clients] -->|inc, observe, set| REG2[Metrics registry]
        REG2 --> EP2["/metrics endpoint"]
    end
    TSDB[(Time-series backend)] -->|scrape every 15 s| EP1
    TSDB -->|scrape every 15 s| EP2
    TSDB --> DASH[Dashboards]
    TSDB --> ALERT[Alert rules]
    ALERT --> PAGE[On-call notification]
```

Application code updates metric objects in a local registry, which costs a few nanoseconds per update and never blocks on the network. In the pull model shown here, the backend discovers instances and scrapes each one's endpoint on a fixed interval, storing a sample per series per scrape. Queries aggregate across instances, and alert rules evaluate those queries continuously. In the push model, the application or a local collector sends the same data to the backend instead; OpenTelemetry supports both.

## Example

This Node.js payment service uses `prom-client`, the widely used Prometheus client for Node.js. It records RED metrics for HTTP requests, an in-flight gauge for saturation, and business metrics for payment outcomes, and it protects the backend from cardinality explosions by using route templates and a fixed set of decline reasons.

```typescript
import { createServer, type IncomingMessage } from "node:http";
import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from "prom-client";

const registry = new Registry();
registry.setDefaultLabels({ service: "payment-service" });
collectDefaultMetrics({ register: registry }); // process CPU, memory, event-loop lag, GC

const httpDuration = new Histogram({
  name: "http_server_request_duration_seconds",
  help: "Duration of HTTP requests handled by this service.",
  labelNames: ["method", "route", "status_code"] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [registry],
});

const inFlight = new Gauge({
  name: "http_server_requests_in_flight",
  help: "HTTP requests currently being handled.",
  registers: [registry],
});

const paymentsTotal = new Counter({
  name: "payments_total",
  help: "Payment attempts by outcome and provider.",
  labelNames: ["outcome", "provider"] as const,
  registers: [registry],
});

const declinesTotal = new Counter({
  name: "payment_declines_total",
  help: "Declined payments by normalized reason.",
  labelNames: ["reason", "provider"] as const,
  registers: [registry],
});

const capturedAmount = new Counter({
  name: "payment_captured_amount_cents_total",
  help: "Sum of captured payment amounts in minor currency units.",
  labelNames: ["currency"] as const,
  registers: [registry],
});

interface PaymentInput { orderId: string; amountCents: number; currency: string; cardToken: string }
type PaymentResult =
  | { kind: "captured"; paymentId: string; provider: string }
  | { kind: "declined"; declineCode: string; provider: string };

declare function capturePayment(input: PaymentInput): Promise<PaymentResult>;
declare function readJson(request: IncomingMessage): Promise<PaymentInput>;

// Bounded label values: unknown provider codes collapse into "other".
const KNOWN_DECLINE_REASONS = new Set(["insufficient_funds", "expired_card", "do_not_honor", "fraud_suspected"]);

async function handlePayment(input: PaymentInput): Promise<{ status: number; body: unknown }> {
  const result = await capturePayment(input);
  if (result.kind === "captured") {
    paymentsTotal.inc({ outcome: "captured", provider: result.provider });
    capturedAmount.inc({ currency: input.currency }, input.amountCents);
    return { status: 201, body: { paymentId: result.paymentId } };
  }
  const reason = KNOWN_DECLINE_REASONS.has(result.declineCode) ? result.declineCode : "other";
  paymentsTotal.inc({ outcome: "declined", provider: result.provider });
  declinesTotal.inc({ reason, provider: result.provider });
  return { status: 402, body: { declined: true, reason } };
}

const server = createServer(async (request, response) => {
  if (request.method === "GET" && request.url === "/metrics") {
    response.writeHead(200, { "content-type": registry.contentType });
    response.end(await registry.metrics());
    return;
  }

  // Label with the route template and a bounded method, never the raw URL.
  const method = request.method === "GET" || request.method === "POST" ? request.method : "OTHER";
  const route = method === "POST" && request.url === "/payments" ? "/payments" : "unmatched";
  const stopTimer = httpDuration.startTimer({ method, route });
  inFlight.inc();
  let status = 500;

  try {
    if (route === "unmatched") {
      status = 404;
      response.writeHead(status).end();
      return;
    }
    const result = await handlePayment(await readJson(request));
    status = result.status;
    response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(result.body));
  } catch {
    paymentsTotal.inc({ outcome: "error", provider: "unknown" });
    status = 500;
    response.writeHead(status).end();
  } finally {
    inFlight.dec();
    stopTimer({ status_code: String(status) });
  }
});

server.listen(8080);
```

With these metrics scraped into Prometheus, the questions from the Problem become short PromQL queries that can drive dashboards and alerts:

```text
# 99th-percentile latency per route over 5 minutes, across all instances
histogram_quantile(0.99, sum by (le, route) (rate(http_server_request_duration_seconds_bucket[5m])))

# Decline ratio, the number that went from 4% to 19% unnoticed
sum(rate(payments_total{outcome="declined"}[5m])) / sum(rate(payments_total[5m]))

# Saturation: in-flight requests per instance
max by (instance) (http_server_requests_in_flight)
```

An alert on the decline ratio exceeding, say, twice its usual weekly level for ten minutes would have paged someone within minutes of last Tuesday's provider change. The `declinesTotal` breakdown by reason then shows immediately whether the rise is `do_not_honor` from one provider or `insufficient_funds` across all of them.

## When to use

- You run any service in production and need to know whether it is healthy without waiting for users to tell you.
- You want alerts on rates, ratios, and latency percentiles, including alerts tied to a [Service Level Objective](../service-level-objective/).
- You need capacity planning and trend data over weeks and months, cheaply.
- You want to watch business outcomes (payments captured, sign-ups, declines) alongside technical health.
- You run many instances and need a fleet-wide view that aggregates them correctly.

## When to not use

- To investigate individual requests or users. Metrics are aggregates by design; use [Distributed Tracing](../distributed-tracing/) and [Structured Logging](../structured-logging/) for per-request detail.
- For dimensions with unbounded values such as user IDs, order IDs, email addresses, or raw URLs. Put those on spans and log events instead.
- For exact accounting. Counters reset on restart, scrapes can be missed, and rates are estimates; billing and financial reconciliation need a transactional record.
- As a substitute for checking the service from the outside. Internal metrics can look perfect while DNS or a load balancer is broken; complement them with [Synthetic Monitoring](../synthetic-monitoring/) and [Health Endpoint Monitoring](../health-endpoint-monitoring/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Very cheap per event; cost is per series, not per request | Aggregation discards individual-event detail |
| Fast queries make reliable, low-latency alerting possible | Cardinality must be managed or the backend suffers |
| Long retention for trends and capacity planning | Percentiles from histograms are estimates bounded by bucket choice |
| Aggregates correctly across many instances (counters, histograms) | Pull models need service discovery; push models need collectors |
| Business and technical health on one dashboard | Instrumentation must be designed up front to answer future questions |

The central tension is between dimensionality and cost. Every label you add makes metrics more useful for slicing and diagnosis, and multiplies the number of series the backend stores and queries. A metric with labels for 20 routes, 5 methods, and 40 status codes across 50 instances can already mean tens of thousands of series. Keep label values bounded and meaningful, push high-cardinality context into traces and logs, and use exemplars (trace IDs attached to histogram samples) to bridge from an aggregate spike to an example request.

## Implementation notes

- **Prefer histograms over summaries** when instances scale horizontally, because histogram buckets can be summed across instances before computing quantiles.
- **Choose buckets around your objectives.** If your latency objective is 300 milliseconds, make sure a bucket boundary sits near it, or the percentile estimate will be coarse exactly where it matters.
- **Name metrics consistently.** Prometheus conventions use base units (`_seconds`, `_bytes`) and a `_total` suffix for counters. OpenTelemetry semantic conventions define standard names such as `http.server.request.duration`.
- **Initialize label combinations you alert on.** A counter that has never been incremented produces no series, so a rate-based alert cannot fire. Some libraries let you pre-create series with zero values.
- **Instrument dependencies too.** Record duration and errors for every outbound call; a slow dependency appears there before it appears in your own endpoint latency.
- **Use the RED and USE methods as checklists**, and the [Golden Signals](../golden-signals/) (latency, traffic, errors, saturation) as the core set every service should expose.
- **Alert on symptoms, not causes.** Page on user-facing error ratios and latency against an [Error Budget](../error-budget/); use resource metrics for diagnosis rather than paging.
- **Keep the metrics endpoint cheap and unauthenticated only on internal networks.** It reveals operational details, so protect it like any internal interface.

## Known uses

- Prometheus, originally developed at SoundCloud and the second project to join the Cloud Native Computing Foundation after Kubernetes, popularized pull-based, label-oriented application metrics.
- StatsD, released by Etsy, and Graphite introduced many teams to push-based counters and timers.
- Dropwizard Metrics for Java and Micrometer (used by Spring Boot) provide metric registries with pluggable backends.
- OpenTelemetry Metrics provides vendor-neutral instruments (counters, up-down counters, histograms, gauges) and the OTLP export protocol.
- Managed backends include Amazon CloudWatch, Azure Monitor Metrics, Google Cloud Monitoring, Datadog, and Grafana Cloud.

## Related patterns

- [Golden Signals](../golden-signals/): decides which metrics matter most; this pattern is how you produce them.
- [Service Level Objective](../service-level-objective/): turns metrics into explicit reliability targets.
- [Error Budget](../error-budget/): uses SLO metrics to decide between shipping features and investing in reliability.
- [Distributed Tracing](../distributed-tracing/): explains individual outliers that metrics reveal; exemplars link the two.
- [Log Aggregation](../log-aggregation/): stores the detailed events that metrics summarize.
- [Structured Logging](../structured-logging/): the right place for high-cardinality fields that must not become metric labels.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): a binary liveness or readiness check, complementary to continuous measurements.
- [Synthetic Monitoring](../synthetic-monitoring/): measures the service from the outside, catching failures internal metrics cannot see.

## References and further reading

- Chris Richardson, "Pattern: Application metrics", microservices.io. <https://microservices.io/patterns/observability/application-metrics.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, chapter 11, "Developing production-ready services". <https://www.manning.com/books/microservices-patterns>
- Prometheus documentation, "Metric types". <https://prometheus.io/docs/concepts/metric_types/>
- Prometheus documentation, "Instrumentation" best practices. <https://prometheus.io/docs/practices/instrumentation/>
- Prometheus documentation, "Histograms and summaries". <https://prometheus.io/docs/practices/histograms/>
- Prometheus documentation, "Metric and label naming". <https://prometheus.io/docs/practices/naming/>
- OpenTelemetry, "Metrics". <https://opentelemetry.io/docs/concepts/signals/metrics/>
- Rob Ewaschuk, "Monitoring Distributed Systems", in Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 6. <https://sre.google/sre-book/monitoring-distributed-systems/>
- Tom Wilkie, "The RED Method: How to Instrument Your Services", Grafana Labs blog, 2018. <https://grafana.com/blog/the-red-method-how-to-instrument-your-services/>
- Brendan Gregg, "The USE Method". <https://www.brendangregg.com/usemethod.html>
- Brian Brazil, *Prometheus: Up & Running*, O'Reilly, 2018.
- `prom-client`, Prometheus client for Node.js. <https://github.com/siimon/prom-client>
