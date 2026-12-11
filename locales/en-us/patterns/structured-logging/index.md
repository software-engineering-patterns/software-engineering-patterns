---
title: Structured Logging
slug: structured-logging
category: devops
kind: pattern
summary: Emit each log event as a machine-readable record of named fields, with consistent names and context attached, instead of a free-text sentence.
aliases:
  - Semantic logging
  - Structured events
tags:
  - observability
  - logging
  - opentelemetry
  - operations
related:
  - log-aggregation
  - distributed-tracing
  - correlation-identifier
  - application-metrics
  - exception-tracking
  - audit-trail
  - microservice-chassis
---

# Structured Logging

## Summary

Structured logging writes every log event as a record of key-value fields, usually one JSON object per line, rather than as a formatted sentence. The message stays short and constant ("payment declined"), and the variable details become named, typed fields (`order.id`, `amount_cents`, `decline_code`, `trace_id`). Machines can then filter, group, and aggregate logs reliably, and humans still get a readable message.

## Also known as

Semantic logging, structured events, or "wide events" when each record deliberately carries many fields. Message-template logging (as in Serilog) is a variant that keeps a human-readable template and captures the placeholders as fields.

## Intent

Make every log event queryable by its properties, with consistent field names across services, so that logs can answer precise questions without fragile text parsing.

## Problem

An order service logs like this:

```text
2026-11-03 14:05:12 ERROR Order 81723 failed for customer c-4471 (3 lines): PaymentDeclined: insufficient funds
2026-11-03 14:05:13 INFO Placed order #81724 for c-9012 in 182ms
```

A product manager asks how many orders failed for insufficient funds yesterday, broken down by number of lines. You write a regular expression to pull the order ID, the customer, the line count, and the reason out of the first line. It works until someone changes the message to "Order 81725 could not be placed", or until the payments team logs "declined (insufficient_funds)" in a different service. The second line uses `#` before the order ID and puts the duration at the end, so the same question about latency needs a different regular expression. Timestamps lack a time zone.

Every question becomes a parsing project, and every wording change silently breaks dashboards and alerts that depend on the text. Meanwhile, the [Log Aggregation](../log-aggregation/) system you pay for can only offer full-text search over sentences.

## Context and forces

- **Humans and machines both read logs.** People want a readable message during an incident; tools want stable fields to filter and count.
- **Log statements change constantly.** Developers rephrase messages freely, which breaks anything that parses them.
- **Context is scattered.** The request handler knows the trace ID and user; the repository three calls deeper knows the SQL timing. Each log line should carry both without threading parameters everywhere.
- **Consistency spans teams.** `orderId`, `order_id`, and `order.id` in three services make cross-service queries miserable.
- **Volume and cost matter.** Adding fields increases bytes; leaving them out forces expensive guesswork later.
- **Sensitive data hides in context.** Generic "log everything about the request" approaches capture passwords, tokens, and [personal data](https://en.wikipedia.org/wiki/Personal_data).

## Solution

Treat a log event as data, not prose. Each event has:

- **A constant message** (the "body") that names what happened, without interpolated values.
- **A timestamp** in UTC with sub-second precision, and **a severity** with both a name and a number.
- **Attributes**: named, typed fields for everything variable about the event.
- **Context**: fields inherited from the surrounding scope, such as the trace and span IDs from [Distributed Tracing](../distributed-tracing/), the request ID, the tenant, and the operation.
- **Resource**: fields describing the emitter, such as service name, version, environment, and host.

The OpenTelemetry Logs Data Model formalizes this shape with fields named Timestamp, SeverityText, SeverityNumber, Body, Attributes, Resource, TraceId, and SpanId. Adopting it, or a schema such as the Elastic Common Schema, gives you a shared vocabulary across languages and teams.

The participants are:

- **Logger**: the API application code calls, accepting a message and a field map.
- **Bound context**: fields attached to a logger instance (a "child logger") or to the current asynchronous execution, merged into each event automatically.
- **Serializer**: turns errors, dates, and domain objects into stable field shapes, and redacts sensitive keys.
- **Sink**: writes the encoded record, usually one JSON line to standard output, for an agent to collect.
- **Schema**: the agreed field names and types, enforced by convention, code review, or lint rules.

Structured logging is about the shape of each event at the source. [Log Aggregation](../log-aggregation/) is about where events go and how they are stored. They are independent, but each makes the other far more valuable.

## Structure

```mermaid
flowchart LR
    H[Request handler] -->|binds trace_id, order.id| CTX[Async context]
    H --> CL[Child logger<br/>component=checkout]
    R[Repository deeper in call stack] --> CL2[Child logger<br/>component=inventory-client]
    CL --> E[Event builder]
    CL2 --> E
    CTX --> E
    RES[Resource: service.name, version, env] --> E
    E --> SER[Serialize errors, redact keys]
    SER --> OUT[One JSON line on stdout]
    OUT --> AGG[Collector and log store]
```

The request handler binds request-scoped fields to the asynchronous context once. Each component creates a child logger with its own static fields. When any code logs, the event builder merges resource fields, context fields, logger fields, and call-site attributes, serializes errors into a standard shape, and writes one JSON line. Downstream tools never parse a sentence; they read fields.

## Example

In production you would normally use an established library such as pino for Node.js; it implements this pattern with excellent performance. The compact logger below shows the essential mechanics in Node.js with TypeScript: severity levels with OpenTelemetry severity numbers, child loggers, request context carried through `await` by `AsyncLocalStorage`, error serialization, and key-based redaction.

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

type Level = "debug" | "info" | "warn" | "error";
type Fields = Readonly<Record<string, unknown>>;

// Severity numbers from the OpenTelemetry Logs Data Model.
const SEVERITY: Record<Level, number> = { debug: 5, info: 9, warn: 13, error: 17 };
const SENSITIVE_KEY = /(password|authorization|token|secret|card_number|cvv)/i;

const logContext = new AsyncLocalStorage<Fields>();

export function withLogContext<T>(fields: Fields, work: () => T): T {
  return logContext.run({ ...logContext.getStore(), ...fields }, work);
}

function serializeValue(key: string, value: unknown): Fields {
  if (SENSITIVE_KEY.test(key)) return { [key]: "[REDACTED]" };
  if (value instanceof Error) {
    return {
      "exception.type": value.name,
      "exception.message": value.message,
      "exception.stacktrace": value.stack,
    };
  }
  if (value instanceof Date) return { [key]: value.toISOString() };
  return value === undefined ? {} : { [key]: value };
}

export class Logger {
  constructor(
    private readonly bound: Fields,
    private readonly minLevel: Level = "info",
    private readonly sink: (line: string) => void = (line) => process.stdout.write(`${line}\n`),
  ) {}

  child(fields: Fields): Logger {
    return new Logger({ ...this.bound, ...fields }, this.minLevel, this.sink);
  }

  debug(message: string, fields?: Fields): void { this.emit("debug", message, fields); }
  info(message: string, fields?: Fields): void { this.emit("info", message, fields); }
  warn(message: string, fields?: Fields): void { this.emit("warn", message, fields); }
  error(message: string, fields?: Fields): void { this.emit("error", message, fields); }

  private emit(level: Level, message: string, fields: Fields = {}): void {
    if (SEVERITY[level] < SEVERITY[this.minLevel]) return;
    const attributes = Object.entries(fields).reduce<Record<string, unknown>>(
      (acc, [key, value]) => Object.assign(acc, serializeValue(key, value)),
      {},
    );
    const record = {
      ...this.bound,
      ...logContext.getStore(),
      ...attributes,
      // Reserved fields last so call sites cannot overwrite them.
      timestamp: new Date().toISOString(),
      level,
      severity_number: SEVERITY[level],
      message,
    };
    this.sink(JSON.stringify(record));
  }
}
```

The order service creates one root logger at startup, binds request context in the handler, and logs from anywhere below it:

```typescript
interface OrderLine { sku: string; quantity: number }
interface PlaceOrderRequest { orderId: string; customerId: string; traceId: string; lines: OrderLine[] }

class PaymentDeclinedError extends Error {
  constructor(public readonly declineCode: string) {
    super(`payment declined: ${declineCode}`);
    this.name = "PaymentDeclinedError";
  }
}

declare function reserve(sku: string, quantity: number): Promise<void>;
declare function charge(orderId: string, customerId: string): Promise<void>;

const rootLogger = new Logger({
  "service.name": "order-service",
  "service.version": "3.12.0",
  "deployment.environment": "production",
});

async function reserveInventory(lines: readonly OrderLine[]): Promise<void> {
  const log = rootLogger.child({ component: "inventory-client" });
  for (const line of lines) {
    log.debug("reserving line", { sku: line.sku, quantity: line.quantity }); // dropped at info level
    await reserve(line.sku, line.quantity);
  }
  log.info("inventory reserved", { "order.line_count": lines.length }); // still carries trace_id and order.id
}

export async function placeOrder(request: PlaceOrderRequest): Promise<void> {
  await withLogContext({ trace_id: request.traceId, "order.id": request.orderId }, async () => {
    const log = rootLogger.child({ component: "checkout" });
    const startedAt = performance.now();
    log.info("order received", { "customer.id": request.customerId, "order.line_count": request.lines.length });

    try {
      await reserveInventory(request.lines);
      await charge(request.orderId, request.customerId);
      log.info("order placed", { duration_ms: Math.round(performance.now() - startedAt) });
    } catch (error) {
      log.error("order placement failed", {
        error,
        decline_code: error instanceof PaymentDeclinedError ? error.declineCode : undefined,
        "order.line_count": request.lines.length,
        duration_ms: Math.round(performance.now() - startedAt),
      });
      throw error;
    }
  });
}
```

A declined payment now produces a line like this (wrapped here for reading):

```json
{"service.name":"order-service","service.version":"3.12.0","deployment.environment":"production",
 "component":"checkout","trace_id":"4bf92f3577b34da6a3ce929d0e0e4736","order.id":"81723",
 "exception.type":"PaymentDeclinedError","exception.message":"payment declined: insufficient_funds",
 "exception.stacktrace":"PaymentDeclinedError: payment declined: ...","decline_code":"insufficient_funds",
 "order.line_count":3,"duration_ms":412,"timestamp":"2026-11-03T14:05:12.381Z","level":"error","severity_number":17,
 "message":"order placement failed"}
```

The product manager's question becomes a query: `message = "order placement failed" AND decline_code = "insufficient_funds"`, grouped by `order.line_count`. Rewording the message in code is now a visible change to a constant, and the fields that queries depend on stay put. Note how `reserveInventory` logged `trace_id` and `order.id` without receiving them as parameters; the asynchronous context carried them.

## When to use

- Logs are shipped to a central store and searched, filtered, or aggregated by tools rather than only read in a terminal.
- More than one service or team logs, and you want cross-service queries to work.
- You want to pivot from a trace, an alert, or an error report to the exact log events for that request.
- You derive counts, dashboards, or alerts from log events and need them to survive message rewording.
- You need reliable redaction, because sensitive fields are easier to strip by key than by pattern-matching sentences.

## When to not use

- For a short-lived command-line tool whose only reader is the person running it; plain, friendly text is better, though a `--json` flag is a nice extra.
- When you would be better served by a metric. If you only ever count an event, a counter from [Application Metrics](../application-metrics/) is cheaper than millions of structured records.
- As a substitute for an [Audit Trail](../audit-trail/). Structured logs are convenient for audit-like questions but lack the durability, integrity, and retention guarantees compliance needs.
- For dumping entire request or response bodies "just in case". Structure does not make bulk logging cheap or safe.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Reliable filtering, grouping, and aggregation by field | Raw output is less pleasant to read without a pretty-printer |
| Message rewording no longer breaks dashboards | Requires agreement on field names across teams |
| Context (trace ID, tenant) attaches automatically | Records are larger than terse text lines |
| Clean pivots between logs, traces, and errors | Easy to over-log high-cardinality or sensitive fields |
| Redaction by key is simple and dependable | Serialization adds some CPU cost on hot paths |

The central tension is between richness and discipline. Structured logging tempts you to attach everything, and wide events with many fields are often exactly what you need to debug an unfamiliar failure. But undisciplined fields produce inconsistent names, ballooning storage, and leaked personal data. The resolution is a small shared schema for the common fields (service, trace, request, user or tenant, error), a review habit for new fields, redaction enforced in the logger itself, and freedom for teams to add domain fields under their own namespace.

## Implementation notes

- **Keep messages constant.** Put variable data in fields. Lint rules can flag template literals passed as the message.
- **Use an established library.** pino, Serilog, Go's `log/slog`, Python's structlog, and Logback with a JSON encoder all handle performance, serialization, and levels well.
- **Adopt a naming convention.** OpenTelemetry semantic conventions use dotted names such as `service.name` and `exception.message`; pick one convention and apply it everywhere.
- **Carry context implicitly.** Use `AsyncLocalStorage` in Node.js, scopes in Serilog and Microsoft.Extensions.Logging, or context-bound loggers elsewhere, so that context does not depend on every function passing a logger.
- **Correlate with traces.** Include `trace_id` and `span_id` on every event; OpenTelemetry log bridges can do this automatically.
- **Serialize errors consistently.** Type, message, and stack in fixed fields let [Exception Tracking](../exception-tracking/) and queries group failures correctly.
- **Pretty-print for humans locally.** Emit JSON always, and pipe it through a formatter in development rather than switching formats by environment.
- **Test the shape.** Inject the sink, as the example does, and assert on parsed records in unit tests for important events.

## Known uses

- pino, winston, and Bunyan provide JSON structured logging for Node.js.
- Serilog popularized message templates with captured properties in .NET, and Microsoft.Extensions.Logging supports structured logging through message templates and scopes.
- Go added the `log/slog` package for structured logging to its standard library in Go 1.21.
- Python's structlog and Java's Logback with JSON encoders are common in their ecosystems.
- The OpenTelemetry Logs Data Model and the Elastic Common Schema define shared field schemas used by many vendors.
- The syslog protocol (RFC 5424) includes a STRUCTURED-DATA element, an early standardized form of structured log fields.

## Related patterns

- [Log Aggregation](../log-aggregation/): collects structured events centrally; structured logging decides what each event looks like.
- [Distributed Tracing](../distributed-tracing/): provides the trace and span IDs that structured events carry for correlation.
- [Correlation Identifier](../correlation-identifier/): one of the most important fields to bind into the logging context.
- [Application Metrics](../application-metrics/): the better tool when you only need counts and rates.
- [Exception Tracking](../exception-tracking/): relies on consistently serialized error fields.
- [Audit Trail](../audit-trail/): a stronger guarantee for business-critical event records.
- [Microservice Chassis](../microservice-chassis/): a good place to standardize the logger, schema, and context binding for every service.

## References and further reading

- OpenTelemetry, "Logs Data Model" specification. <https://opentelemetry.io/docs/specs/otel/logs/data-model/>
- OpenTelemetry, "Logs" concepts. <https://opentelemetry.io/docs/concepts/signals/logs/>
- OpenTelemetry, "Semantic Conventions". <https://opentelemetry.io/docs/specs/semconv/>
- Elastic, "Elastic Common Schema (ECS) Reference". <https://www.elastic.co/guide/en/ecs/current/index.html>
- Jonathan Amsterdam, "Structured Logging with slog", The Go Blog, 2023. <https://go.dev/blog/slog>
- Microsoft, "Logging in C#", .NET documentation. <https://learn.microsoft.com/en-us/dotnet/core/extensions/logging/overview>
- pino documentation. <https://getpino.io/>
- Node.js documentation, "Asynchronous context tracking". <https://nodejs.org/api/async_context.html>
- OWASP, "Logging Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html>
- Charity Majors, Liz Fong-Jones, and George Miranda, *Observability Engineering*, O'Reilly, 2022.
- Wikipedia, "Logging (computing)". <https://en.wikipedia.org/wiki/Logging_(computing)>
