---
title: Distributed Tracing
slug: distributed-tracing
category: devops
kind: pattern
summary: Follow each request across service boundaries as a tree of timed spans that share one trace ID, so you can see where time went and where it failed.
aliases:
  - Request tracing
  - End-to-end tracing
tags:
  - observability
  - microservices
  - latency
  - opentelemetry
related:
  - correlation-identifier
  - log-aggregation
  - structured-logging
  - application-metrics
  - exception-tracking
  - microservice-architecture
  - deadline-propagation
  - sidecar
---

# Distributed Tracing

## Summary

Distributed tracing records the path of a single request through every service, queue, and database it touches. Each unit of work becomes a span with a start time, a duration, attributes, and a pointer to its parent; all spans for one request share a trace ID that travels with the request in headers. Assembled, the spans form a timeline that shows exactly which hop was slow or failed, something no single service's logs or metrics can show you.

## Also known as

Request tracing, end-to-end tracing. In the microservices pattern language it appears as "Distributed tracing"; older systems called the propagated ID a "request ID" or "transaction ID".

## Intent

Make the causal path and timing of each request across a distributed system observable, so you can explain latency and errors that emerge from the interaction of services rather than from any one of them.

## Problem

A customer reports that checkout sometimes takes eight seconds. The checkout API's metrics show a 95th-percentile latency of 7.9 seconds, so it is real. But the checkout API calls the cart service, which calls pricing, which calls a promotions service, and checkout also calls inventory and payments in sequence. Each of those services has its own dashboards, and each looks healthy: no service has a p95 above 900 milliseconds.

The slowness lives in the combination. Perhaps pricing calls promotions once per cart line, so carts with 40 items make 40 sequential calls. Perhaps inventory retries a lock timeout three times before succeeding. Per-service metrics average these effects away, and searching logs across seven services for one slow request is slow and guesswork-heavy unless every line carries a shared identifier and a timestamp you trust.

What you need is a picture of one slow request: every call it made, in order, with durations, nesting, and errors.

## Context and forces

- **Latency is compositional.** A request's end-to-end time is the sum (or maximum, for parallel work) of its hops, plus queuing in between.
- **No service sees the whole path.** Each team instruments its own service; the overall shape only appears when the pieces are joined.
- **Context must cross process boundaries.** HTTP, gRPC, and message queues all need to carry the trace identity, including through services you do not own.
- **Overhead must stay low.** Instrumentation on the hot path cannot add meaningful latency, and storing every span of every request is expensive.
- **Instrumentation must be cheap to adopt.** If tracing requires hand-editing every call site, coverage will be patchy and the traces will have holes.
- **Data is high-dimensional.** Useful questions ("slow only for tenant 42, only on the EU cluster") need rich attributes on spans.

## Solution

Assign each incoming request a globally unique **trace ID**. Represent each operation within it as a **span**: a named, timed record with its own span ID, the trace ID, its parent span's ID, a kind (server, client, producer, consumer, internal), a status, and key-value attributes. Propagate the trace ID and current span ID to every downstream call, so the receiving service creates its spans as children. Each process exports finished spans asynchronously to a collector, which forwards them to a tracing backend that assembles them into trees and offers search and visualization.

The participants are:

- **Instrumentation**: libraries that create spans, either automatically (HTTP servers and clients, database drivers, queue clients) or manually around business operations.
- **Context**: the in-process "current span", carried implicitly through asynchronous code so that new spans find their parent.
- **Propagator**: serializes the context into outgoing headers and reads it from incoming ones. The W3C Trace Context standard defines the `traceparent` header for this.
- **Sampler**: decides which traces to record, either at the start of the trace (head sampling) or after it completes (tail sampling).
- **Exporter and collector**: batch and ship spans out of the process, often to a local agent or a [Sidecar](../sidecar/).
- **Backend**: stores, indexes, and visualizes traces, typically as a waterfall chart.

Tracing differs from a [Correlation Identifier](../correlation-identifier/) in kind, not only degree. A correlation ID tells you which log lines and messages belong together. A trace adds causality (which call caused which), timing (how long each took), and structure (what ran in parallel), and it does so in a standard format that tooling understands.

## Structure

```mermaid
sequenceDiagram
    participant Client
    participant Checkout as checkout-api
    participant Inventory as inventory
    participant Payments as payments
    participant Collector
    Client->>Checkout: POST /checkout
    Note over Checkout: span A (server)<br/>new trace T
    Checkout->>Inventory: reserve, traceparent T/B
    Note over Inventory: span C, parent B
    Inventory-->>Checkout: 200 OK
    Checkout->>Payments: charge, traceparent T/D
    Note over Payments: span E, parent D
    Payments-->>Checkout: 201 Created
    Checkout-->>Client: 200 OK
    Checkout-)Collector: spans A, B, D
    Inventory-)Collector: span C
    Payments-)Collector: span E
```

The checkout API starts trace T with server span A. For each outbound call it opens a client span (B, then D) and sends the trace ID and that span's ID in the `traceparent` header. Inventory and payments read the header and open their server spans (C and E) as children. Every process exports its own spans independently and asynchronously; the backend joins them by trace ID and parent ID into the tree A → {B → C, D → E}. Rendered as a waterfall, a slow C under a quick A would jump out immediately.

## Example

In practice you should not write a tracer yourself. OpenTelemetry provides a vendor-neutral API, automatic instrumentation for common libraries, and exporters for every major backend. The code below uses the `@opentelemetry/api` package in a checkout service. It assumes the OpenTelemetry Node.js SDK was started at process boot with a W3C Trace Context propagator and an OTLP exporter; that setup is configuration, not application code.

```typescript
import {
  context,
  propagation,
  trace,
  SpanKind,
  SpanStatusCode,
  type Attributes,
  type Span,
  type SpanOptions,
} from "@opentelemetry/api";

const tracer = trace.getTracer("checkout-service", "1.8.0");

interface OrderLine { sku: string; quantity: number }
interface Order { id: string; customerId: string; lines: OrderLine[]; totalCents: number; currency: string }
interface Receipt { orderId: string; reservationId: string; chargeId: string }

function recordFailure(span: Span, error: unknown): void {
  if (error instanceof Error) span.recordException(error);
  span.setStatus({ code: SpanStatusCode.ERROR, message: error instanceof Error ? error.message : String(error) });
}

// Run work inside a child of the current span, ending it on every path.
async function inSpan<T>(name: string, options: SpanOptions, work: (span: Span) => Promise<T>): Promise<T> {
  return tracer.startActiveSpan(name, options, async (span) => {
    try {
      return await work(span);
    } catch (error) {
      recordFailure(span, error);
      throw error;
    } finally {
      span.end();
    }
  });
}

// Outbound HTTP with the trace context injected into the headers.
async function tracedPost<T>(service: string, url: string, body: unknown): Promise<T> {
  const attributes: Attributes = { "peer.service": service, "http.request.method": "POST", "url.full": url };
  return inSpan(`POST ${service}`, { kind: SpanKind.CLIENT, attributes }, async (span) => {
    const headers: Record<string, string> = { "content-type": "application/json" };
    propagation.inject(context.active(), headers); // adds traceparent (and tracestate if present)
    const response = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
    span.setAttribute("http.response.status_code", response.status);
    if (!response.ok) throw new Error(`${service} responded ${response.status}`);
    return (await response.json()) as T;
  });
}

async function reserveStock(order: Order): Promise<{ id: string }> {
  return tracedPost("inventory", "https://inventory.internal/reservations", {
    orderId: order.id,
    lines: order.lines,
  });
}

async function chargePayment(order: Order): Promise<{ id: string }> {
  return tracedPost("payments", "https://payments.internal/charges", {
    orderId: order.id,
    amountCents: order.totalCents,
    currency: order.currency,
  });
}

// Server entry point: continue the caller's trace, or start a new one.
export async function handleCheckout(incomingHeaders: Record<string, string>, order: Order): Promise<Receipt> {
  const parentContext = propagation.extract(context.active(), incomingHeaders);
  const options: SpanOptions = {
    kind: SpanKind.SERVER,
    attributes: { "http.request.method": "POST", "http.route": "/checkout", "order.id": order.id },
  };

  return tracer.startActiveSpan("POST /checkout", options, parentContext, async (span) => {
    try {
      span.setAttribute("order.line_count", order.lines.length);
      const reservation = await reserveStock(order);
      const charge = await inSpan("charge-with-fraud-check", { kind: SpanKind.INTERNAL }, async (inner) => {
        inner.setAttribute("customer.id", order.customerId);
        return chargePayment(order);
      });
      return { orderId: order.id, reservationId: reservation.id, chargeId: charge.id };
    } catch (error) {
      recordFailure(span, error);
      throw error;
    } finally {
      span.end();
    }
  });
}
```

When a client calls `handleCheckout` with a header such as `traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01`, the server span joins trace `4bf92f35...` as a child of span `00f067aa...`. The two outbound requests carry new `traceparent` values with the same trace ID and their own client span IDs, so the inventory and payments services, instrumented the same way, attach their work beneath them. The final `01` is the sampled flag, which tells downstream services that this trace is being recorded so they should record their spans too.

Notice three choices. Every span ends in a `finally` block, because an unended span is never exported. Errors are recorded on the span where they happened and rethrown, so the waterfall shows both the failing hop and the propagation of the failure. And attributes follow OpenTelemetry semantic conventions (`http.request.method`, `http.response.status_code`), so backends can build generic views without knowing your service.

## When to use

- Requests routinely cross three or more services, queues, or data stores, and latency or errors are hard to attribute.
- You run a [Microservice Architecture](../microservice-architecture/) where teams own different hops of the same user journey.
- You need to find fan-out problems (N+1 remote calls), serialization of work that could be parallel, or retries hidden inside dependencies.
- You want to measure the critical path of a user-facing operation, not only per-service averages.
- You want logs and metrics to link back to concrete example requests.

## When to not use

- For a single process or a monolith with one database, where a profiler and good [Structured Logging](../structured-logging/) answer the same questions with less machinery.
- As a replacement for [Application Metrics](../application-metrics/). Sampled traces are poor at counting; use metrics for rates, ratios, and alerting.
- As an audit record. Sampling drops traces by design, so never rely on traces for compliance or billing data; use an [Audit Trail](../audit-trail/).
- When you cannot propagate context through key hops (a third-party system that strips headers, a batch file transfer). Expect fragmented traces and decide whether partial value is enough.
- For extremely high-throughput, low-latency paths where even span creation is too expensive, unless you sample aggressively at the head.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Shows where time is spent across services for one request | Requires context propagation through every hop, including async and queues |
| Reveals causality, parallelism, retries, and fan-out | Instrumentation, collectors, and storage add cost |
| Pinpoints the failing hop in a cascade | Sampling means a specific request may not have been recorded |
| Standardized formats (W3C Trace Context, OTLP) avoid lock-in | High-cardinality attributes can leak personal data if unchecked |
| Rich attributes allow ad hoc, high-dimensional questions | Gaps appear wherever an uninstrumented component sits in the path |

The central tension is between completeness and cost. Recording every span of every request gives perfect answers and an enormous bill; head sampling at a low rate is cheap but often misses the rare slow or failing request you actually care about. Tail sampling, where a collector buffers whole traces and keeps those that are slow, erroneous, or otherwise interesting, resolves much of this, at the price of running stateful collector infrastructure. Pair traces with metrics for counting and alerting, and with logs carrying the trace ID for detail, so each signal does what it is good at.

## Implementation notes

- **Use automatic instrumentation first.** HTTP, gRPC, database, and messaging libraries produce most useful spans without code changes. Add manual spans for business operations that matter.
- **Propagate through messaging.** Put `traceparent` in message headers or properties, and decide whether the consumer's span is a child of the producer (one trace) or linked to it (a separate trace with a span link). Long-lived batch consumers usually prefer links.
- **Carry context through async code.** In Node.js, OpenTelemetry uses `AsyncLocalStorage` so the active span survives `await`. Code that schedules work through callbacks it does not own may need explicit `context.bind` or `context.with`.
- **Put the trace ID in every log line.** That turns [Log Aggregation](../log-aggregation/) into a drill-down from a trace, and the reverse.
- **Mind cardinality and privacy.** Attributes such as user IDs are fine on spans (they are per request) but must not become metric labels. Never put secrets, tokens, or full card numbers in attributes.
- **Respect the sampled flag.** Downstream services should honor the upstream decision so traces are complete rather than full of holes.
- **Propagate deadlines alongside traces.** Many systems carry the remaining time budget in the same context; see [Deadline Propagation](../deadline-propagation/).
- **Test propagation.** An integration test that asserts the downstream service received a `traceparent` with the expected trace ID catches the most common breakage.

## Known uses

- Google's Dapper, described in a 2010 technical report, traced requests across Google's production services with low overhead and inspired most later systems.
- Zipkin, open sourced by Twitter, and Jaeger, created at Uber and now a Cloud Native Computing Foundation (CNCF) project, are widely used open source tracing backends.
- OpenTelemetry, a CNCF project formed from the merger of OpenTracing and OpenCensus, is the common standard for tracing APIs, SDKs, and the OTLP wire protocol.
- Meta's Canopy system, described at SOSP 2017, collects end-to-end performance traces across Facebook's stack.
- AWS X-Ray, Azure Monitor Application Insights, and Google Cloud Trace offer managed tracing backends.

## Related patterns

- [Correlation Identifier](../correlation-identifier/): the simpler ancestor; one shared ID without timing or causal structure.
- [Log Aggregation](../log-aggregation/): centralizes logs; with trace IDs in every line, you can jump between a trace and its logs.
- [Structured Logging](../structured-logging/): makes the trace ID a queryable field rather than text inside a message.
- [Application Metrics](../application-metrics/): counts and aggregates; traces explain individual outliers that metrics reveal.
- [Exception Tracking](../exception-tracking/): groups errors; linking each to a trace shows the request that produced it.
- [Microservice Architecture](../microservice-architecture/): the context where tracing becomes essential.
- [Deadline Propagation](../deadline-propagation/): travels in the same request context across hops.
- [Sidecar](../sidecar/): often hosts the collector agent or the proxy that emits network-level spans.

## References and further reading

- Benjamin H. Sigelman, Luiz André Barroso, Mike Burrows, Pat Stephenson, Manoj Plakal, Donald Beaver, Saul Jaspan, and Chandan Shanbhag, "Dapper, a Large-Scale Distributed Systems Tracing Infrastructure", Google Technical Report dapper-2010-1, 2010. <https://research.google/pubs/dapper-a-large-scale-distributed-systems-tracing-infrastructure/>
- W3C, "Trace Context", W3C Recommendation. <https://www.w3.org/TR/trace-context/>
- OpenTelemetry, "Traces". <https://opentelemetry.io/docs/concepts/signals/traces/>
- OpenTelemetry, "Context propagation". <https://opentelemetry.io/docs/concepts/context-propagation/>
- OpenTelemetry, "Sampling". <https://opentelemetry.io/docs/concepts/sampling/>
- Chris Richardson, "Pattern: Distributed tracing", microservices.io. <https://microservices.io/patterns/observability/distributed-tracing.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, chapter 11, "Developing production-ready services". <https://www.manning.com/books/microservices-patterns>
- Jonathan Kaldor et al., "Canopy: An End-to-End Performance Tracing and Analysis System", SOSP 2017. <https://research.facebook.com/publications/canopy-an-end-to-end-performance-tracing-and-analysis-system/>
- Charity Majors, Liz Fong-Jones, and George Miranda, *Observability Engineering*, O'Reilly, 2022.
- Cindy Sridharan, *Distributed Systems Observability*, O'Reilly, 2018.
- Wikipedia, "Tracing (software)". <https://en.wikipedia.org/wiki/Tracing_(software)>
