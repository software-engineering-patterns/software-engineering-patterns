---
title: Adapter Container
slug: adapter-container
category: cloud
kind: pattern
summary: Run a helper container beside an application that translates the application's idiosyncratic outputs, such as metrics, logs, or health signals, into the standard interface the rest of the platform expects.
aliases:
  - Adapter sidecar
  - Exporter
tags:
  - containers
  - kubernetes
  - observability
  - interoperability
related:
  - sidecar
  - ambassador
  - adapter
  - message-translator
  - application-metrics
  - log-aggregation
  - health-endpoint-monitoring
  - anti-corruption-layer
---

# Adapter Container

## Summary

An adapter container runs next to an application and presents that application to the outside world through a standard interface. The application keeps exposing whatever it always has (a proprietary status page, a custom log format, a JMX endpoint), and the adapter reads that output and re-exposes it in the shape your monitoring, logging, or health-checking systems expect. It is the process-level cousin of the object-oriented [Adapter](../adapter/) and a specialized [Sidecar](../sidecar/).

## Also known as

Adapter sidecar. In the Prometheus ecosystem, an adapter that converts a system's native statistics into Prometheus metrics is called an "exporter".

## Intent

Make a heterogeneous set of applications look uniform to the platform that operates them, without modifying the applications, by placing the translation logic in a separate container that shares the application's host and lifecycle.

## Problem

Your warehouse runs a shipping-label service bought from a vendor ten years ago. It drives a fleet of label printers at the loading docks. It works, but it predates your observability platform. Every other service exposes metrics at `/metrics` in the [Prometheus](https://en.wikipedia.org/wiki/Prometheus_(software)) text format, writes JSON logs, and answers a standard health probe. The label service exposes a single JSON status page with its own field names, writes multi-line plain-text logs, and has no health endpoint at all.

The operations team wants a dashboard for printer queue depth and an alert when failed jobs spike, because a stuck printer at dock 3 delays every truck behind it. You cannot change the vendor's code. You could teach the monitoring system to understand this one status page, but then the monitoring system holds application-specific parsing code, and the next legacy system will need its own special case, and the one after that.

What you want is for the label service to *look like* every other service from the outside, while it remains exactly what it is on the inside.

## Context and forces

- **The platform wants one interface.** Monitoring, logging, and health checking scale only if every workload speaks the same protocol and format.
- **Applications are heterogeneous.** Legacy software, vendor products, and open-source components each expose telemetry their own way.
- **Some code cannot change.** Vendor binaries and frozen legacy systems cannot be taught a new format.
- **Translation logic needs a home.** Inside the application is impossible; inside the monitoring system breaks [separation of concerns](https://en.wikipedia.org/wiki/Separation_of_concerns) and grows one special case per application.
- **Translation needs local access.** The adapter must reach the application's loopback port, log files, or sockets, so it must run on the same host.
- **Fidelity is at risk.** Every translation can drop information or misrepresent semantics, such as treating a gauge as a counter.

## Solution

Deploy a small container beside the application, in the same pod or host group, whose only job is translation. It reads the application's native output through `localhost` or a shared volume, converts it, and exposes the result in the platform's standard form. The platform talks only to the adapter's standard interface and never learns the application's native one.

The participants are:

- **Main application**: unchanged. It exposes telemetry or interfaces in its own format.
- **Adapter container**: reads the native interface, maps names, units, and semantics, and serves the standardized interface.
- **Shared channel**: the loopback network, a shared volume with log files, or a Unix domain socket.
- **Platform consumer**: the monitoring scraper, log collector, or health prober that expects the standard interface.

The three single-node container patterns from Burns and Oppenheimer differ by direction. A plain sidecar augments the application. An [Ambassador](../ambassador/) presents the outside world to the application in a simplified form, typically for outbound calls. An adapter does the reverse: in the paper's words, adapters "present the outside world with a simplified, homogenized view of an application".

Adapter Container is also distinct from the [Message Translator](../message-translator/), which converts message formats between applications inside an integration flow, and from the [Anti-Corruption Layer](../anti-corruption-layer/), which protects a domain model from a foreign one. The adapter container's concern is operational: making a workload operable by shared tooling.

## Structure

```mermaid
flowchart LR
    subgraph Pod["Pod (shared network and volumes)"]
        App["Label service (vendor)"] -- "GET 127.0.0.1:8080/status (custom JSON)" --> Ad["Metrics adapter"]
        App -- "plain-text logs" --> Logs[("Shared volume /var/log/labels")]
    end
    Prom["Monitoring scraper"] -- "GET :9102/metrics" --> Ad
```

The monitoring scraper sees a standard `/metrics` endpoint on port 9102. When it scrapes, the adapter fetches the vendor's status JSON over loopback, translates each field into a named, typed, labeled metric, and returns the result. The label service is unaware that it is being observed this way. A second adapter could read the log volume and emit structured JSON lines for the log collector, following the same idea.

## Example

The vendor's status page returns JSON like `{"uptime_s": 86400, "printers": [{"name": "dock-3", "state": "JAMMED", "printed": 12034, "failed": 41, "queue": 17}]}`. The adapter translates it on each scrape. Translating at scrape time, rather than on a timer, means the metrics are always as fresh as the scrape and the adapter holds no state.

```typescript
// label-metrics-adapter.ts: runs as a second container in the label service's pod.
import { createServer } from "node:http";

interface VendorPrinter {
  name: string;
  state: "READY" | "PRINTING" | "JAMMED" | "OFFLINE";
  printed: number; // lifetime count
  failed: number;  // lifetime count
  queue: number;   // jobs waiting now
}

interface VendorStatus {
  uptime_s: number;
  printers: VendorPrinter[];
}

type MetricType = "counter" | "gauge";
interface Sample { labels: Record<string, string>; value: number }
interface Metric { name: string; help: string; type: MetricType; samples: Sample[] }

const VENDOR_STATUS_URL = process.env.VENDOR_STATUS_URL ?? "http://127.0.0.1:8080/status";
const PRINTER_STATES: VendorPrinter["state"][] = ["READY", "PRINTING", "JAMMED", "OFFLINE"];

function escapeLabel(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n");
}

function render(metrics: Metric[]): string {
  const lines: string[] = [];
  for (const metric of metrics) {
    lines.push(`# HELP ${metric.name} ${metric.help}`, `# TYPE ${metric.name} ${metric.type}`);
    for (const { labels, value } of metric.samples) {
      const labelText = Object.entries(labels).map(([k, v]) => `${k}="${escapeLabel(v)}"`).join(",");
      lines.push(`${metric.name}${labelText ? `{${labelText}}` : ""} ${value}`);
    }
  }
  return lines.join("\n") + "\n";
}

function translate(status: VendorStatus): Metric[] {
  const perPrinter = (pick: (p: VendorPrinter) => number): Sample[] =>
    status.printers.map((p) => ({ labels: { printer: p.name }, value: pick(p) }));

  return [
    { name: "label_service_up", help: "Whether the vendor status page answered.", type: "gauge", samples: [{ labels: {}, value: 1 }] },
    { name: "label_service_uptime_seconds", help: "Seconds since the label service started.", type: "gauge", samples: [{ labels: {}, value: status.uptime_s }] },
    { name: "label_jobs_printed_total", help: "Label jobs printed successfully.", type: "counter", samples: perPrinter((p) => p.printed) },
    { name: "label_jobs_failed_total", help: "Label jobs that failed.", type: "counter", samples: perPrinter((p) => p.failed) },
    { name: "label_queue_depth", help: "Label jobs waiting per printer.", type: "gauge", samples: perPrinter((p) => p.queue) },
    {
      name: "label_printer_state",
      help: "1 for the printer's current state, 0 otherwise.",
      type: "gauge",
      samples: status.printers.flatMap((p) =>
        PRINTER_STATES.map((state) => ({ labels: { printer: p.name, state: state.toLowerCase() }, value: p.state === state ? 1 : 0 })),
      ),
    },
  ];
}

async function scrapeVendor(): Promise<Metric[]> {
  try {
    const response = await fetch(VENDOR_STATUS_URL, { signal: AbortSignal.timeout(2_000) });
    if (!response.ok) throw new Error(`Vendor status answered ${response.status}`);
    return translate((await response.json()) as VendorStatus);
  } catch (error) {
    console.error("label adapter: vendor status unavailable", error);
    // Report "down" instead of failing the scrape, so alerts can fire on it.
    return [{ name: "label_service_up", help: "Whether the vendor status page answered.", type: "gauge", samples: [{ labels: {}, value: 0 }] }];
  }
}

createServer(async (req, res) => {
  if (req.method !== "GET" || req.url !== "/metrics") {
    res.writeHead(404).end();
    return;
  }
  const body = render(await scrapeVendor());
  res.writeHead(200, { "content-type": "text/plain; version=0.0.4; charset=utf-8" });
  res.end(body);
}).listen(Number(process.env.METRICS_PORT ?? 9102));
```

Using it requires nothing from the label service. The operations team adds the pod to the scrape configuration (or annotates it, depending on how discovery works in your cluster) and writes the alert they wanted in the platform's usual language. Here is the same output checked in a unit test, which is where most adapter bugs get caught:

```typescript
import assert from "node:assert/strict";

const sample: VendorStatus = {
  uptime_s: 86_400,
  printers: [{ name: "dock-3", state: "JAMMED", printed: 12_034, failed: 41, queue: 17 }],
};

const text = render(translate(sample));
assert.match(text, /^label_jobs_failed_total\{printer="dock-3"\} 41$/m);
assert.match(text, /^label_printer_state\{printer="dock-3",state="jammed"\} 1$/m);
assert.match(text, /^# TYPE label_queue_depth gauge$/m);
```

Notice the semantic choices the adapter makes. Lifetime counts become counters with a `_total` suffix, so rate queries work. The current queue length becomes a gauge. The printer's enumerated state becomes one gauge per possible state, which is the conventional way to represent an enum so that "how long has dock 3 been jammed" is a simple query. These decisions are the real value of the adapter, and they are what a generic proxy cannot do for you.

## When to use

- You operate applications you cannot modify (vendor products, legacy systems, open-source components) that expose telemetry in non-standard formats.
- Your platform standardizes on one interface for metrics, logs, or health, and you want every workload to meet it.
- Several instances of the same kind of application need the same translation, so one adapter image can be reused across them.
- The translation needs local access to the application's port, files, or sockets.
- You want to keep application-specific parsing out of shared platform components.

## When to not use

- You own the application and can add the standard interface directly, for example with a metrics library. Native instrumentation is cheaper and more faithful.
- The platform already supports the application's native format well (many collectors read common formats directly).
- Translation is so lossy that the result misleads more than it informs; fix the source instead.
- One central translator can do the job without local access, and the per-pod overhead of an adapter is not justified.
- The thing being adapted is business data flowing between services. That is a job for a [Message Translator](../message-translator/) or an [Anti-Corruption Layer](../anti-corruption-layer/), not an operational adapter.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Heterogeneous applications look uniform to shared tooling | Another container per instance to run, secure, and upgrade |
| No change to the application, which suits vendor and legacy code | Translation can lose detail or get semantics wrong |
| Translation logic is isolated, testable, and reusable | Adapter must track changes in the application's native format |
| Platform components stay free of per-application special cases | Two hops to observe one application, two things that can fail |
| Different teams can own the application and the adapter | Native instrumentation, when possible, is simpler and more precise |

The central tension is between uniformity and fidelity. The adapter makes everything look the same, which is what lets one dashboard, one alerting rule set, and one on-call runbook cover the whole fleet. But it can only expose what the application reveals, and every mapping is an interpretation. Keep the adapter honest by reporting its own failures explicitly (the `label_service_up` gauge above), testing the mapping against captured real output, and preferring native instrumentation whenever you own the code.

## Implementation notes

- **Be stateless where you can.** Translating on demand avoids caches that go stale and makes the adapter trivially restartable.
- **Report adapter and application health separately.** A failed scrape of the application should produce a "down" signal, not a missing endpoint that looks like the adapter itself is broken.
- **Pin the native format.** Capture real samples of the application's output as test fixtures, and run them on every adapter change and every application upgrade.
- **Mind cardinality.** Labels drawn from unbounded values (order IDs, user IDs) explode the metric count. Map only bounded dimensions.
- **Use existing exporters first.** Many systems already have maintained adapters; write your own only for in-house or obscure software.
- **Log adapters follow the same shape.** Tail a shared volume, parse multi-line records, emit structured JSON to standard output, and let the node-level collector pick it up.

## Known uses

- The Prometheus project and community maintain many exporters, such as mysqld_exporter for MySQL, which run beside or near a system and translate its native statistics into Prometheus metrics.
- Burns and Oppenheimer give normalizing monitoring interfaces as the canonical example, noting that applications export metrics through many mechanisms (JMX, statsd, and others).
- The OpenTelemetry Collector can run as a sidecar with receivers for many native formats, exporting telemetry in one standard protocol.
- Fluent Bit and Fluentd are commonly used to parse application-specific log formats into structured records.

## Related patterns

- [Sidecar](../sidecar/): the general pattern; an adapter container is a sidecar whose purpose is translation toward the outside world.
- [Ambassador](../ambassador/): the mirror image, simplifying the outside world for the application instead of simplifying the application for the outside world.
- [Adapter](../adapter/): the object-level pattern that converts one interface into another within a process.
- [Message Translator](../message-translator/): converts data formats between applications in a messaging system.
- [Application Metrics](../application-metrics/): the standardized telemetry a metrics adapter produces.
- [Log Aggregation](../log-aggregation/): the central store that log adapters feed.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): an adapter can synthesize a standard health endpoint for an application that has none.
- [Anti-Corruption Layer](../anti-corruption-layer/): translation at the domain-model level rather than the operational level.

## References and further reading

- Brendan Burns and David Oppenheimer, "Design patterns for container-based distributed systems", 8th USENIX Workshop on Hot Topics in Cloud Computing (HotCloud 16), 2016. <https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns>
- Brendan Burns, *Designing Distributed Systems: Patterns and Paradigms for Scalable, Reliable Services*, O'Reilly Media, 2018, chapter 4, "Adapters".
- Brendan Burns, "The Distributed System ToolKit: Patterns for Composite Containers", Kubernetes blog, 2015. <https://kubernetes.io/blog/2015/06/the-distributed-system-toolkit-patterns/>
- Prometheus documentation, "Exporters and integrations". <https://prometheus.io/docs/instrumenting/exporters/>
- Prometheus documentation, "Exposition formats". <https://prometheus.io/docs/instrumenting/exposition_formats/>
- OpenTelemetry documentation, "Collector". <https://opentelemetry.io/docs/collector/>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994, "Adapter".
- Wikipedia, "Adapter pattern". <https://en.wikipedia.org/wiki/Adapter_pattern>
