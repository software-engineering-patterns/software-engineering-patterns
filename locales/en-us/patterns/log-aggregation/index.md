---
title: Log Aggregation
slug: log-aggregation
category: devops
kind: pattern
summary: Collect the logs of every service instance into one central, searchable store so you can investigate behavior across the whole system.
aliases:
  - Centralized logging
  - Log management
tags:
  - observability
  - logging
  - microservices
  - operations
related:
  - structured-logging
  - distributed-tracing
  - correlation-identifier
  - application-metrics
  - exception-tracking
  - audit-trail
  - sidecar
  - microservice-chassis
---

# Log Aggregation

## Summary

Log aggregation ships the log output of every process, container, and host to a central service that parses, indexes, and retains it, and lets you search and alert across all of it at once. Instead of logging in to twelve machines to grep twelve files, you run one query over the whole fleet, filtered by service, time, request ID, or any other field. It is the foundation that makes logs usable once a system has more than a handful of instances.

## Also known as

Centralized logging, log management, or a "logging pipeline". Microservices pattern catalogs call it Log aggregation.

## Intent

Make every log event from a distributed, short-lived, and horizontally scaled system available in one place, durably and quickly enough to investigate incidents and answer operational questions.

## Problem

An invoicing platform runs 14 services on Kubernetes. Each service has between 3 and 40 pods, and the autoscaler replaces pods all day. A customer says their invoice was emailed twice yesterday at about 14:05.

To find out why, you need the logs of the invoice API, the email worker, and the scheduler from that minute. The pods that handled the request no longer exist; when the autoscaler removed them, their container logs went with them. The ones that still exist each keep a few megabytes of recent output on their node. Even with access, you would run `kubectl logs` against dozens of pods, guess at clock skew between nodes, and paste fragments into a text editor to line them up.

Meanwhile the security team asks whether anyone attempted logins with a leaked API key last week, which requires searching every instance of the gateway over seven days. That data is simply gone.

Logs that live only where they were written are ephemeral, scattered, and impossible to correlate.

## Context and forces

- **Instances are ephemeral.** Containers, serverless functions, and autoscaled virtual machines take their local disks with them.
- **Questions span services.** Incidents rarely stay inside one component, so you need to see several services' logs side by side on one timeline.
- **Volume is large and bursty.** An incident often multiplies log volume exactly when you most need the pipeline to keep up.
- **Logging must not hurt the application.** A slow or unavailable log backend must never block request handling or crash the service.
- **Retention costs money and carries risk.** Keeping everything forever is expensive, and logs can contain personal data subject to regulation.
- **Different consumers want different things.** Developers want recent, detailed logs; security wants long retention of a subset; finance wants none of the cost.

## Solution

Treat logs as an event stream that each process writes and a separate pipeline carries away. The application writes one event per line to standard output (or to a local socket or file), as The Twelve-Factor App recommends. A collection agent on each node, or a [Sidecar](../sidecar/) next to each process, reads those streams, adds metadata the application does not know (node, pod, region, deployment version), and forwards events to a central pipeline. The pipeline parses and normalizes events, redacts sensitive fields, and writes them to a store built for search over time-ordered data. A query interface lets people search, build dashboards, and define alerts.

The participants are:

- **Producers**: application processes emitting log events, ideally as [Structured Logging](../structured-logging/) records.
- **Collector or agent**: tails output, buffers to disk if the network is down, enriches, and forwards. Fluent Bit, Vector, and the OpenTelemetry Collector are common choices.
- **Transport and buffer**: often a durable queue or log such as Kafka between collectors and storage, absorbing bursts and decoupling ingestion from indexing.
- **Processing stage**: parsing unstructured lines, normalizing field names, redacting secrets and personal data, dropping noise, and routing by type.
- **Storage and index**: a full-text index (Elasticsearch, OpenSearch), a label-indexed object store (Grafana Loki), or a columnar database, usually with hot, warm, and archive tiers.
- **Query, visualization, and alerting**: where people and alert rules read the data.

The pattern does not dictate a log format, but its value depends heavily on one. Aggregating free-text lines gives you a fleet-wide grep. Aggregating structured events with consistent field names gives you a queryable database of everything your system did.

## Structure

```mermaid
flowchart LR
    subgraph NodeA[Node A]
        A1[invoice-api pod] -->|stdout| AG1[Agent]
        A2[email-worker pod] -->|stdout| AG1
    end
    subgraph NodeB[Node B]
        B1[scheduler pod] -->|stdout| AG2[Agent]
    end
    J[Batch job, no agent] -->|HTTPS, batched| IN
    AG1 -->|enrich, buffer| IN[Ingestion buffer]
    AG2 -->|enrich, buffer| IN
    IN --> PR[Processing:<br/>parse, redact, route]
    PR --> HOT[(Hot index:<br/>7 days)]
    PR --> ARC[(Archive:<br/>1 year)]
    HOT --> Q[Search, dashboards, alerts]
```

Applications only write lines. Agents on each node pick them up, add Kubernetes metadata, and forward them with local buffering. A durable ingestion buffer smooths bursts. The processing stage enforces the schema and the redaction rules in one place, then routes events into a searchable hot tier and a cheap archive. Workloads without a node agent, such as some batch jobs or serverless functions, ship directly to the intake endpoint.

## Example

For long-running services on a platform with node agents, the application side of log aggregation is almost nothing: write one JSON object per line to stdout and let the agent do the rest. The interesting application code appears where there is no agent, such as a nightly batch job on a managed runner. There, the application must ship its own logs without letting the logging path endanger the job. The shipper below batches records, bounds its memory, retries with backoff, redacts sensitive fields, and reports its own losses instead of hiding them.

```typescript
type Level = "debug" | "info" | "warn" | "error";

interface LogRecord {
  timestamp: string;
  level: Level;
  message: string;
  [field: string]: unknown;
}

interface ShipperOptions {
  endpoint: string;                      // central intake URL
  resource: Readonly<Record<string, string>>; // who is logging: service, environment, host
  maxBatchSize: number;
  maxBufferedRecords: number;
  flushIntervalMs: number;
}

const SENSITIVE_KEY = /^(password|authorization|api_key|card_number|cvv|token|secret)$/i;

function redact(fields: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, SENSITIVE_KEY.test(key) ? "[REDACTED]" : value]),
  );
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class LogShipper {
  private buffer: LogRecord[] = [];
  private dropped = 0;
  private inFlight: Promise<void> | undefined;
  private readonly timer: ReturnType<typeof setInterval>;

  constructor(private readonly options: ShipperOptions) {
    this.timer = setInterval(() => void this.flush(), options.flushIntervalMs);
  }

  log(level: Level, message: string, fields: Record<string, unknown> = {}): void {
    if (this.buffer.length >= this.options.maxBufferedRecords) {
      // Never block or grow without bound: sacrifice the least important record.
      const victim = this.buffer.findIndex((r) => r.level === "debug" || r.level === "info");
      if (victim === -1 && level !== "error") {
        this.dropped++;
        return;
      }
      this.buffer.splice(victim === -1 ? 0 : victim, 1);
      this.dropped++;
    }
    this.buffer.push({
      ...this.options.resource,
      ...redact(fields),
      timestamp: new Date().toISOString(),
      level,
      message,
    });
    if (this.buffer.length >= this.options.maxBatchSize) void this.flush();
  }

  flush(): Promise<void> {
    this.inFlight ??= this.drain().finally(() => {
      this.inFlight = undefined;
    });
    return this.inFlight;
  }

  async close(): Promise<void> {
    clearInterval(this.timer);
    await this.flush();
  }

  private async drain(): Promise<void> {
    while (this.buffer.length > 0 || this.dropped > 0) {
      const batch = this.buffer.splice(0, this.options.maxBatchSize);
      if (this.dropped > 0) {
        batch.push({
          ...this.options.resource,
          timestamp: new Date().toISOString(),
          level: "warn",
          message: "log records dropped by shipper",
          dropped_count: this.dropped,
        });
        this.dropped = 0;
      }
      if (!(await this.send(batch))) {
        this.dropped += batch.length; // reported in the next successful batch
        return;
      }
    }
  }

  private async send(batch: readonly LogRecord[]): Promise<boolean> {
    const body = batch.map((record) => JSON.stringify(record)).join("\n"); // NDJSON
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const response = await fetch(this.options.endpoint, {
          method: "POST",
          headers: { "content-type": "application/x-ndjson" },
          body,
          signal: AbortSignal.timeout(5_000),
        });
        if (response.ok) return true;
        if (response.status < 500 && response.status !== 429) return false; // not retryable
      } catch {
        // Network error or timeout: retry below.
      }
      await sleep(250 * 2 ** attempt + Math.random() * 100);
    }
    return false;
  }
}
```

The nightly invoicing job uses it like any logger, and closes it before exiting so the last batch is not lost:

```typescript
interface Customer { id: string; billingEmail: string }

declare function loadBillableCustomers(runDate: string): Promise<Customer[]>;
declare function generateInvoice(customer: Customer, runDate: string): Promise<{ invoiceId: string; totalCents: number }>;

const logs = new LogShipper({
  endpoint: "https://logs-intake.internal.example.com/v1/ingest",
  resource: { "service.name": "invoice-batch", "deployment.environment": "production", "host.name": "runner-7" },
  maxBatchSize: 500,
  maxBufferedRecords: 10_000,
  flushIntervalMs: 2_000,
});

export async function runNightlyInvoicing(runDate: string): Promise<void> {
  const runId = crypto.randomUUID();
  const customers = await loadBillableCustomers(runDate);
  logs.log("info", "invoicing run started", { run_id: runId, run_date: runDate, customer_count: customers.length });

  let failures = 0;
  for (const customer of customers) {
    try {
      const invoice = await generateInvoice(customer, runDate);
      logs.log("info", "invoice generated", { run_id: runId, customer_id: customer.id, invoice_id: invoice.invoiceId, total_cents: invoice.totalCents });
    } catch (error) {
      failures++;
      logs.log("error", "invoice generation failed", {
        run_id: runId,
        customer_id: customer.id,
        error_message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  logs.log(failures > 0 ? "warn" : "info", "invoicing run finished", { run_id: runId, failures });
  await logs.close();
}
```

Once these events reach the central store, the duplicate-email question from the Problem becomes one query: filter on `customer_id` and a five-minute window across all services, sort by timestamp, and read the story. The `run_id` field groups every event from one run, and the `dropped_count` warning tells you honestly when the picture is incomplete.

## When to use

- You run more than a few instances of anything, especially on containers, autoscaling groups, or serverless platforms where local disks are ephemeral.
- Investigations regularly require reading logs from several services together.
- You need retention beyond the life of an instance, for debugging, security investigations, or compliance.
- You want alerts on log patterns (a spike in authentication failures, a specific error message) across the fleet.
- Several teams need self-service access to production diagnostics without shell access to production hosts.

## When to not use

- For a single small application on one long-lived server, where local files with rotation and `grep` serve you well and a pipeline is pure overhead.
- As your primary source of numbers. Counting requests or computing latency percentiles from logs is slow and expensive; emit [Application Metrics](../application-metrics/) instead.
- As the system of record for business-critical events such as payments or access to regulated data. Pipelines drop and sample; use an [Audit Trail](../audit-trail/) with its own durability guarantees.
- For high-volume debug output you will never query. Aggregating it costs real money; leave it off, or sample it at the source.
- When data residency rules forbid moving certain logs to a central region, unless you design regional stores and federated queries.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One place to search all services, past and present instances | Ingestion, indexing, and retention are a significant ongoing cost |
| Survives instance churn and supports long retention | Another critical system to operate, scale, and secure |
| Cross-service timelines make incident investigation fast | Central store concentrates sensitive data and becomes an attractive target |
| Enables log-based alerting and dashboards | Pipeline lag and drops mean logs can be late or incomplete during incidents |
| Self-service access without production shell access | Without a shared schema, queries across teams' formats stay painful |

The central tension is between completeness and cost. Every field you keep and every day you retain it adds to a bill that grows with traffic, while every line you drop is one you might need during the next incident. Manage it explicitly: make logs structured so they compress and query well, set log levels sensibly, sample repetitive high-volume events at the source, tier storage by age, and give each category of log a retention period chosen by its purpose rather than by default.

## Implementation notes

- **Write to stdout, not to the network, in long-running services.** Let the platform's agent own buffering, retries, and backpressure. Ship directly only where no agent exists, as in the example.
- **Never block the request path on logging.** Buffers must be bounded, and the policy when they fill (drop debug first, count drops) must be deliberate.
- **Include correlation fields everywhere.** A request ID or, better, the trace ID from [Distributed Tracing](../distributed-tracing/) lets you pivot from a trace to its logs. See also [Correlation Identifier](../correlation-identifier/).
- **Redact centrally and at the source.** Redact in the application where you know the semantics, and again in the processing stage as a safety net. The OWASP Logging Cheat Sheet lists what must never be logged.
- **Agree on field names.** Adopt a shared schema, such as OpenTelemetry semantic conventions or the Elastic Common Schema, so that `service.name` means the same thing everywhere.
- **Use timestamps in UTC with sub-second precision**, generated by the producer, and keep clock synchronization healthy on hosts.
- **Monitor the pipeline itself.** Track ingestion lag, dropped events, and parse failures as metrics; a silent logging outage is discovered at the worst moment.
- **Control access.** Logs often contain identifiers and occasionally personal data. Restrict who can query which indices, and audit access.

## Known uses

- The Elastic Stack (Elasticsearch, Logstash, Kibana, and Beats) and its fork OpenSearch are widely used for full-text log aggregation.
- Grafana Loki indexes only labels and stores compressed log chunks in object storage, trading query flexibility for lower cost.
- Fluentd and Fluent Bit (CNCF projects), Vector, and the OpenTelemetry Collector are common collection and processing agents.
- Kubernetes documents node-level logging agents and sidecar containers as standard cluster logging architectures.
- Managed services include Amazon CloudWatch Logs, Azure Monitor Logs, Google Cloud Logging, Splunk, and Datadog Log Management.
- The syslog protocol, standardized in RFC 5424, is an older and still common form of forwarding logs to a central server.

## Related patterns

- [Structured Logging](../structured-logging/): the format that turns aggregated logs from text into queryable events; the two are almost always used together.
- [Distributed Tracing](../distributed-tracing/): provides the trace ID that ties log lines from many services to one request.
- [Correlation Identifier](../correlation-identifier/): the minimal shared ID that makes cross-service log searches possible.
- [Application Metrics](../application-metrics/): the cheaper signal for counting and alerting; logs explain what metrics detect.
- [Exception Tracking](../exception-tracking/): groups and deduplicates errors, which raw aggregated logs do poorly.
- [Audit Trail](../audit-trail/): a durable, tamper-evident record of business events, distinct from operational logs.
- [Sidecar](../sidecar/): one deployment option for the collection agent.
- [Microservice Chassis](../microservice-chassis/): bakes logging configuration and fields into every service.

## References and further reading

- Chris Richardson, "Pattern: Log aggregation", microservices.io. <https://microservices.io/patterns/observability/application-logging.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, chapter 11, "Developing production-ready services". <https://www.manning.com/books/microservices-patterns>
- Adam Wiggins, "The Twelve-Factor App: XI. Logs". <https://12factor.net/logs>
- Kubernetes documentation, "Logging Architecture". <https://kubernetes.io/docs/concepts/cluster-administration/logging/>
- Microsoft, "Best practices for monitoring and diagnostics", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/monitoring>
- OWASP, "Logging Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html>
- R. Gerhards, "The Syslog Protocol", RFC 5424, IETF, 2009. <https://www.rfc-editor.org/rfc/rfc5424>
- Jay Kreps, *I Heart Logs: Event Data, Stream Processing, and Data Integration*, O'Reilly, 2014.
- Grafana Loki documentation. <https://grafana.com/docs/loki/latest/>
- Wikipedia, "Log management". <https://en.wikipedia.org/wiki/Log_management>
