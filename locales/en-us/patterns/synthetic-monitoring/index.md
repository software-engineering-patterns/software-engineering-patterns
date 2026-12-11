---
title: Synthetic Monitoring
slug: synthetic-monitoring
category: devops
kind: pattern
summary: Run scripted transactions against your production system on a schedule, from outside, so you learn that a user journey is broken before real users tell you.
aliases:
  - Synthetic Transaction Monitoring
  - Active Monitoring
  - Proactive Monitoring
tags:
  - observability
  - monitoring
  - availability
  - production
related:
  - health-endpoint-monitoring
  - service-level-objective
  - golden-signals
  - application-metrics
  - canary-release
  - runbook
  - exception-tracking
  - chaos-engineering
---

# Synthetic Monitoring

## Summary

Synthetic monitoring runs scripted, robot-driven transactions against a live system at regular intervals and from several locations, and alerts when they fail or slow down. The scripts mimic what real users do (log in, search, add to cart, pay) and check the results the way a user would. Because the traffic is artificial and steady, you get a signal even at 3 a.m. when nobody is shopping, and you get it from outside your own infrastructure.

## Also known as

Synthetic Transaction Monitoring, Active Monitoring, and Proactive Monitoring. Some vendors call individual scripts "canaries" or "uptime checks". The canary name is unrelated to [Canary Release](../canary-release/), which is a deployment technique.

## Intent

Detect broken or degraded user journeys continuously and independently of real traffic, from the user's side of the network, so that you find out first and can measure availability even when nobody is using the system.

## Problem

A ticketing company sells concert seats. Its internal dashboards are thorough: request rates, error rates, CPU, database latency, all green. One night a certificate on the content delivery network edge expires for a single hostname that serves the checkout JavaScript bundle. The servers are fine and their metrics say so, because requests for the bundle never reach them. Browsers refuse the connection, the checkout button does nothing, and sales drop to zero in Europe while the on-call engineer sleeps.

The team finds out at 8 a.m. from social media. Their monitoring watched the system from the inside, and the failure lived outside it: in DNS, the CDN, a certificate, a third-party script, the browser. Even inside the system, a quiet period looks the same as an outage to traffic-based metrics. If nobody buys tickets between 2 and 6 a.m., an error rate computed from real requests has nothing to say about whether checkout works.

A [Health Endpoint Monitoring](../health-endpoint-monitoring/) check would not have helped either. Each server answered `/healthz` with `200 OK`. The servers were healthy; the journey was broken.

## Context and forces

- **Users experience journeys, not services.** A purchase touches DNS, a CDN, a load balancer, several services, a payment provider, and the browser. Each can break while the others look fine.
- **Real traffic is uneven.** Low-traffic hours, new regions, and rarely used features produce too few requests for traffic-based alerts to be reliable.
- **You want to know before users do.** Every minute between a failure and its detection is lost revenue and trust.
- **Synthetic traffic is not free.** Scripts must log in, create data, and sometimes pay. That data has to be isolated, cleaned up, and kept out of business reports.
- **Scripts are code that rots.** A redesign of the checkout page breaks the script even when checkout works, which produces false alarms.
- **One probe location lies.** A network problem between one probe and your system looks exactly like an outage.

## Solution

Write scripts that perform the most important user journeys end to end, run them on a schedule from several geographic locations outside your infrastructure, and treat the results as monitoring data: success or failure, duration per step, and the details of any failure.

The participants are:

- **Synthetic script**: a sequence of steps that act like a user and assert on what a user would see. It can work at the API level (HTTP requests and response checks) or drive a real [headless browser](https://en.wikipedia.org/wiki/Headless_browser) to catch front-end failures.
- **Test identity and test data**: a dedicated account, a test product, and a sandbox payment method, marked so that orders are excluded from reporting, fulfillment, and fraud scoring.
- **Scheduler and probe locations**: runs each script every one to fifteen minutes from several regions and networks.
- **Result store**: records outcome and timing for each run, step, and location, as time series.
- **Alerting rule**: pages only when failures are confirmed, for example two consecutive failures from at least two locations.
- **Artifacts**: screenshots, network logs, and response bodies captured on failure, so the responder can see what the robot saw.

Synthetic monitoring complements [real user monitoring](https://en.wikipedia.org/wiki/Real_user_monitoring), which measures what actual users experience. Real user data is the ground truth for how users feel; synthetic data is steady, comparable, and available before anyone shows up.

## Structure

```mermaid
sequenceDiagram
    participant S as Scheduler
    participant P as Probe (eu-west)
    participant E as CDN and edge
    participant A as Ticketing API
    participant R as Result store
    participant L as Alerting
    S->>P: run "buy ticket" every 5 min
    P->>E: GET checkout page and assets
    E-->>P: 200, bundle loaded
    P->>A: log in, reserve seat, pay with test card
    A-->>P: order confirmed (test order)
    P->>A: cancel test order
    P->>R: success, step timings, location
    R->>L: evaluate rules across locations
    L-->>L: page if 2 locations fail twice in a row
```

The scheduler triggers the same script from several probes. Each probe goes through the same public path a customer uses, including DNS, the CDN, and TLS. It records the outcome and per-step durations, cleans up after itself, and reports. Alerting looks across locations and runs, so a single flaky probe does not wake anyone up.

## Example

This TypeScript script checks the "buy a ticket" journey at the API level. It times each step, enforces a per-step timeout and latency budget, always cancels the test order, and returns a structured result that a scheduler can send to a metrics backend.

```typescript
interface StepResult { name: string; ok: boolean; durationMs: number; error?: string }
interface RunResult { check: string; location: string; ok: boolean; startedAt: string; steps: StepResult[] }

class StepFailed extends Error {}

class SyntheticRun {
  readonly steps: StepResult[] = [];

  async step<T>(name: string, budgetMs: number, action: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const started = performance.now();
    try {
      const value = await action(AbortSignal.timeout(budgetMs * 3));
      const durationMs = Math.round(performance.now() - started);
      const ok = durationMs <= budgetMs;
      this.steps.push({ name, ok, durationMs, error: ok ? undefined : `slow: ${durationMs} ms > ${budgetMs} ms` });
      return value;
    } catch (error) {
      const durationMs = Math.round(performance.now() - started);
      this.steps.push({ name, ok: false, durationMs, error: String(error) });
      throw new StepFailed(name);
    }
  }
}

async function expectJson<T>(response: Response, status: number): Promise<T> {
  if (response.status !== status) throw new Error(`expected ${status}, got ${response.status}`);
  return (await response.json()) as T;
}

export async function buyTicketCheck(baseUrl: string, location: string): Promise<RunResult> {
  const run = new SyntheticRun();
  const startedAt = new Date().toISOString();
  const headers = { "content-type": "application/json", "x-synthetic-check": "buy-ticket" };
  let token = "";
  let orderId: string | undefined;

  try {
    await run.step("load checkout page", 1_500, async (signal) => {
      const page = await fetch(new URL("/checkout", baseUrl), { signal });
      const html = await page.text();
      if (!page.ok || !html.includes('id="checkout-root"')) throw new Error("checkout page incomplete");
    });

    token = await run.step("log in", 800, async (signal) => {
      const res = await fetch(new URL("/api/sessions", baseUrl), {
        method: "POST", headers, signal,
        body: JSON.stringify({ email: "synthetic+eu@tickets.example", password: process.env.SYNTHETIC_PASSWORD }),
      });
      return (await expectJson<{ token: string }>(res, 201)).token;
    });

    const auth = { ...headers, authorization: `Bearer ${token}` };

    const hold = await run.step("reserve seat", 1_000, async (signal) => {
      const res = await fetch(new URL("/api/events/SYNTHETIC-SHOW/holds", baseUrl), {
        method: "POST", headers: auth, signal, body: JSON.stringify({ section: "TEST", quantity: 1 }),
      });
      return expectJson<{ holdId: string }>(res, 201);
    });

    orderId = await run.step("pay", 2_500, async (signal) => {
      const res = await fetch(new URL("/api/orders", baseUrl), {
        method: "POST", headers: auth, signal,
        body: JSON.stringify({ holdId: hold.holdId, paymentMethod: "test_visa_success" }),
      });
      const order = await expectJson<{ orderId: string; status: string }>(res, 201);
      if (order.status !== "confirmed") throw new Error(`order status ${order.status}`);
      return order.orderId;
    });
  } catch (error) {
    if (!(error instanceof StepFailed)) throw error;
  } finally {
    if (orderId) {
      // Cleanup is best effort and does not affect the check's verdict.
      await fetch(new URL(`/api/orders/${orderId}`, baseUrl), {
        method: "DELETE", headers: { ...headers, authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(5_000),
      }).catch(() => undefined);
    }
  }

  return { check: "buy-ticket", location, ok: run.steps.length === 4 && run.steps.every((s) => s.ok), startedAt, steps: run.steps };
}
```

A small runner executes the check and turns results into metrics. The alerting decision lives in the monitoring system, not in the script, so that it can combine results from every location.

```typescript
declare function emitGauge(name: string, value: number, tags: Record<string, string>): void;

async function runAndReport(): Promise<void> {
  const location = process.env.PROBE_LOCATION ?? "unknown";
  const result = await buyTicketCheck("https://tickets.example", location);
  const tags = { check: result.check, location };
  emitGauge("synthetic.success", result.ok ? 1 : 0, tags);
  for (const step of result.steps) {
    emitGauge("synthetic.step.duration_ms", step.durationMs, { ...tags, step: step.name });
  }
  if (!result.ok) console.error(JSON.stringify(result)); // shipped to logs with the failing step
}

await runAndReport();
```

The alert rule, defined in the monitoring system, might read: page when `synthetic.success` for `buy-ticket` is 0 in at least two locations for two consecutive runs. A browser-based version of the same script, written with a tool such as Playwright, would also have caught the expired certificate on the asset hostname, because the browser would have failed to load the bundle.

## When to use

- You have a few critical journeys (sign-up, log-in, search, checkout, payment) whose failure costs money or trust immediately.
- Traffic is low or uneven, so real-user error rates are too noisy to alert on at some hours or in some regions.
- Large parts of the delivery path are outside your servers: DNS, CDN, TLS certificates, third-party scripts, identity providers.
- You need to verify a release or a failover in production right after it happens, before customers arrive.
- You have external availability commitments and want an independent measurement from the customer's side.

## When to not use

- As the only measure of user experience. A handful of scripted paths from data centers cannot represent the variety of real devices, networks, and data; pair it with real user monitoring and a [Service Level Objective](../service-level-objective/) based on real traffic.
- For journeys with irreversible side effects you cannot isolate: real money movement, emails to real customers, physical shipments. Fix the isolation first.
- As a replacement for automated tests in the pipeline. Synthetic checks catch what breaks in production; they are a poor place to discover logic bugs.
- To check one instance's internal health for a load balancer. That is [Health Endpoint Monitoring](../health-endpoint-monitoring/).
- When the team will not maintain the scripts. A check that fails after every redesign teaches people to ignore it.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Detects failures before users report them, including at quiet times | Scripts break when the UI or API changes, producing false alarms |
| Exercises the full external path: DNS, CDN, TLS, third parties | Covers only the paths you scripted, with only the data you chose |
| Steady, comparable baseline for latency and availability per region | Test accounts and orders must be isolated from business data and fraud systems |
| Verifies releases and failovers immediately | Probe locations are data centers, not real user networks or devices |
| Independent of your own telemetry pipeline, so it still works when that pipeline fails | Adds cost per run, especially for browser-based checks at high frequency |

The central tension is realism against reliability of the signal. A browser script that walks the entire checkout is the most realistic check you can write, and also the most fragile. A simple API request is stable and cheap, and misses front-end failures. Most teams settle on a layered set: frequent, cheap API checks for availability, and less frequent browser journeys for the few flows that matter most, with alerts that require agreement across locations before paging anyone.

## Implementation notes

- **Probe from outside.** Run probes from networks you do not control, or at least from a different cloud region and provider than production, so that your own outage does not silence your monitoring.
- **Require agreement before paging.** Two failures in a row from two or more locations is a common rule. Single-location failures are better as tickets or dashboard annotations.
- **Mark synthetic traffic.** Send a header or use known accounts so that analytics, billing, fraud scoring, and fulfillment ignore it, and so that logs can filter it.
- **Clean up in `finally`.** Cancel orders, release seats, and delete created data even when the check fails, or the test data piles up and changes behavior.
- **Keep secrets out of scripts.** Load test credentials from a secret store, and give the synthetic account the narrowest permissions possible.
- **Capture artifacts on failure.** Screenshots, HAR files, and response bodies save the responder minutes. Link the failing check to the relevant [Runbook](../runbook/).
- **Version the scripts with the application.** When the checkout page changes, the pull request that changes it should update the check. Some teams run the same journey scripts as end-to-end tests in the pipeline and as synthetic checks in production.
- **Watch latency trends, too.** A step that slowly grows from 400 to 900 milliseconds over a month is a warning that pass/fail alerts will not give.
- **Mind the load.** A check every minute from ten locations is 14,400 runs a day. Make sure dependencies such as payment sandboxes allow that volume.

## Known uses

- Amazon CloudWatch Synthetics runs scripted "canaries" written in Node.js or Python, including browser-based checks.
- Azure Monitor Application Insights offers availability tests that probe URLs from multiple Azure regions.
- Google Cloud Monitoring provides uptime checks for HTTP, HTTPS, and TCP endpoints from several locations.
- Datadog Synthetic Monitoring, Checkly, and Grafana Cloud Synthetic Monitoring run API and browser checks; Checkly builds browser checks on Playwright.
- Website monitoring services such as Pingdom and UptimeRobot popularized simple external uptime checks.

## Related patterns

- [Health Endpoint Monitoring](../health-endpoint-monitoring/): checks whether an instance says it is healthy; synthetic monitoring checks whether a user can complete a journey.
- [Service Level Objective](../service-level-objective/): synthetic success rates can serve as an availability indicator, especially for low-traffic services.
- [Golden Signals](../golden-signals/): the inside view of latency, traffic, errors, and saturation; synthetic checks are the outside view.
- [Application Metrics](../application-metrics/): synthetic results are recorded and alerted on like any other metric.
- [Canary Release](../canary-release/): unrelated despite the shared vocabulary, but synthetic checks against the canary group make a good release gate.
- [Exception Tracking](../exception-tracking/): when a synthetic check fails, the tracker often holds the server-side exception that explains it.
- [Runbook](../runbook/): every paging synthetic check should link to one.
- [Chaos Engineering](../chaos-engineering/): synthetic checks are a convenient steady-state signal for experiments.

## References and further reading

- Wikipedia, "Synthetic monitoring". <https://en.wikipedia.org/wiki/Synthetic_monitoring>
- Wikipedia, "Website monitoring". <https://en.wikipedia.org/wiki/Website_monitoring>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 6, "Monitoring Distributed Systems", which contrasts black-box and white-box monitoring. <https://sre.google/sre-book/monitoring-distributed-systems/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, and Stephen Thorne (editors), *The Site Reliability Workbook*, O'Reilly, 2018, chapter "Monitoring". <https://sre.google/workbook/monitoring/>
- Amazon Web Services, "Synthetic monitoring (canaries)", Amazon CloudWatch User Guide. <https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Synthetics_Canaries.html>
- Microsoft, "Application Insights availability tests", Azure Monitor documentation. <https://learn.microsoft.com/en-us/azure/azure-monitor/app/availability-overview>
- Google Cloud, Cloud Monitoring documentation on uptime checks. <https://cloud.google.com/monitoring/uptime-checks>
- Datadog, "Synthetic Monitoring" documentation. <https://docs.datadoghq.com/synthetics/>
- Wikipedia, "Real user monitoring". <https://en.wikipedia.org/wiki/Real_user_monitoring>
