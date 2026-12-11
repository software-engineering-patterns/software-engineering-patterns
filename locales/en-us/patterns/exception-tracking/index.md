---
title: Exception Tracking
slug: exception-tracking
category: devops
kind: pattern
summary: Report every unhandled or unexpected exception to a central service that groups duplicates, keeps the context needed to debug them, and tells the owning team when something new breaks.
aliases:
  - Error Tracking
  - Crash Reporting
tags:
  - observability
  - microservices
  - debugging
  - production
related:
  - log-aggregation
  - structured-logging
  - application-metrics
  - distributed-tracing
  - service-level-objective
  - canary-release
  - blameless-postmortem
  - health-endpoint-monitoring
---

# Exception Tracking

## Summary

Exception tracking sends every unexpected exception, with its stack trace and request context, to a dedicated service instead of leaving it buried in a log file. The service groups identical exceptions into a single issue, counts how often each one happens, records which release introduced it, and notifies the team that owns the code. You stop asking "did anything break?" and start working through a short, ranked list of real problems.

## Also known as

Error Tracking, and Crash Reporting when the code runs on a client such as a mobile app, desktop app, or browser.

## Intent

Make every unexpected failure in production visible, deduplicated, attributable to a release and an owner, and debuggable without reproducing it, so that teams fix errors they would otherwise never hear about.

## Problem

An online grocery runs a dozen services behind its checkout. Each service logs errors with a line like `ERROR failed to apply promotion` followed by a stack trace, and those logs go to a [Log Aggregation](../log-aggregation/) system. On a busy Saturday, a new release of the promotions service throws a `TypeError` whenever a cart contains a bundle discount and a gift card at the same time. Customers see a generic "something went wrong" page and some of them leave.

Nobody notices for two days. The error is real, but it is one line among millions. The log search that would find it has to be written by someone who already suspects it. The overall error rate barely moves, because the combination is rare, so the dashboards built on [Application Metrics](../application-metrics/) stay green. When a support ticket finally reaches the team, the engineer on call has a customer's description and a timestamp, and spends an hour correlating logs across services to find the stack trace, the release, and the cart contents that triggered it.

The same week, another service has been throwing the same harmless `ECONNRESET` warning forty thousand times a day for a year. Everyone has learned to ignore it, which is part of why the new error went unseen. The problem has two halves: important exceptions are invisible, and unimportant ones are so loud that people stop looking.

## Context and forces

- **Exceptions are high-value signals.** An uncaught exception almost always means code did something its author did not expect. Each distinct one deserves a decision: fix it, handle it, or explicitly ignore it.
- **Volume hides novelty.** A single bug can throw the same exception a million times, and a million log lines do not tell you whether one bug or fifty are behind them.
- **Context decays fast.** The request, user, release, and recent actions that explain an error are easy to capture at the moment it happens and expensive to reconstruct later.
- **Ownership is distributed.** In a system of many services and teams, an error needs to reach the people who can fix it, not a shared channel that everyone mutes.
- **Production code is often transformed.** Minified JavaScript, transpiled TypeScript, and stripped native binaries produce stack traces that are unreadable without [source maps](https://en.wikipedia.org/wiki/Source_map) or debug symbols.
- **Error payloads can leak data.** Request bodies, headers, and local variables may contain passwords, tokens, or [personal data](https://en.wikipedia.org/wiki/Personal_data).
- **Reporting must never make things worse.** The tracker must not block requests, crash the process, or flood the network during an incident.

## Solution

Every service reports exceptions to a central exception tracking service. Chris Richardson describes this in his microservices pattern catalog: services report exceptions to a central service that de-duplicates them, records them, and notifies developers. The key idea is that the unit of work is the **issue** (a group of identical exceptions), not the individual event.

The participants are:

- **Tracking client (SDK)**: a library inside each service or client app. It hooks into the runtime's global [exception handling](https://en.wikipedia.org/wiki/Exception_handling) (uncaught exceptions, unhandled promise rejections, framework error middleware), lets code report handled-but-unexpected errors explicitly, and attaches context: release, environment, request, user identifier, trace identifier, and recent breadcrumbs.
- **Scrubber**: removes secrets and personal data before an event leaves the process.
- **Ingestion endpoint**: accepts events, applies rate limits and sampling, and queues them for processing.
- **Grouping engine**: computes a fingerprint for each event, usually from the exception type and the normalized [stack trace](https://en.wikipedia.org/wiki/Stack_trace), and attaches the event to an existing issue or opens a new one.
- **Symbolication**: maps minified or compiled frames back to source files and lines using uploaded source maps or debug symbols.
- **Issue store and workflow**: tracks each issue's first and last occurrence, count, affected users, releases, assignee, and status (unresolved, resolved, ignored).
- **Notifier**: alerts the owning team on new issues, regressions (a resolved issue that comes back), and spikes.

## Structure

```mermaid
flowchart LR
    subgraph Service["Order service"]
        Code[Application code] -->|throws| Hook[Global handlers]
        Code -->|captureException| Client[Tracking client]
        Hook --> Client
        Client --> Scrub[Scrubber]
    end
    Scrub -->|batched events| Ingest[Ingestion and rate limits]
    Ingest --> Group[Grouping by fingerprint]
    Symbols[(Source maps and symbols)] --> Group
    Group --> Issues[(Issues: count, releases, users)]
    Issues --> Notify[Notifier]
    Notify --> Team[Owning team]
```

Application code either throws (and a global handler catches the exception) or reports explicitly. The client adds context, scrubs sensitive fields, and sends events in the background. The tracking service fingerprints each event, folds it into an issue, and notifies the team only when something changes: a new issue, a regression, or an unusual spike. Engineers start from the issue, which links to the stack trace, the release, sample requests, and the trace in [Distributed Tracing](../distributed-tracing/).

## Example

Most teams use a hosted or open-source tracker with its own SDK. The sketch below shows what such a client does, in plain TypeScript for Node.js, so the moving parts are visible: fingerprinting, scrubbing, per-issue throttling, batching, and global hooks.

```typescript
import { createHash } from "node:crypto";

interface TrackedEvent {
  fingerprint: string;
  type: string;
  message: string;
  stack: string[];
  release: string;
  environment: string;
  timestamp: string;
  tags: Record<string, string>;
  context: Record<string, unknown>;
}

interface TrackerOptions {
  endpoint: string;
  release: string;
  environment: string;
  maxEventsPerIssuePerMinute: number;
  flushIntervalMs: number;
}

const SECRET_KEYS = /pass(word)?|secret|token|authorization|cookie|card|cvv|ssn/i;

function scrub(value: unknown, depth = 0): unknown {
  if (depth > 5 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v) => scrub(v, depth + 1));
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [k, SECRET_KEYS.test(k) ? "[scrubbed]" : scrub(v, depth + 1)]),
  );
}

function parseFrames(error: Error): string[] {
  return (error.stack ?? "")
    .split("\n")
    .slice(1)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("at "));
}

// Group by exception type plus the top in-app frames, ignoring line and column
// numbers so that unrelated edits elsewhere in a file do not split the issue.
function fingerprint(type: string, frames: string[]): string {
  const inApp = frames.filter((f) => !f.includes("node_modules") && !f.includes("node:")).slice(0, 5);
  const normalized = inApp.map((f) => f.replace(/:\d+:\d+\)?$/, ""));
  return createHash("sha256").update([type, ...normalized].join("|")).digest("hex").slice(0, 16);
}

export class ExceptionTracker {
  private queue: TrackedEvent[] = [];
  private perIssue = new Map<string, { windowStart: number; count: number }>();
  private timer: NodeJS.Timeout;

  constructor(private readonly options: TrackerOptions) {
    this.timer = setInterval(() => void this.flush(), options.flushIntervalMs);
    this.timer.unref(); // never keep the process alive just to report
  }

  captureException(error: unknown, context: Record<string, unknown> = {}, tags: Record<string, string> = {}): void {
    try {
      const err = error instanceof Error ? error : new Error(String(error));
      const frames = parseFrames(err);
      const fp = fingerprint(err.name, frames);
      if (!this.allow(fp)) return;
      this.queue.push({
        fingerprint: fp,
        type: err.name,
        message: err.message,
        stack: frames,
        release: this.options.release,
        environment: this.options.environment,
        timestamp: new Date().toISOString(),
        tags,
        context: scrub(context) as Record<string, unknown>,
      });
    } catch {
      // Reporting must never throw into application code.
    }
  }

  installGlobalHandlers(): void {
    process.on("unhandledRejection", (reason) => this.captureException(reason, {}, { handled: "no" }));
    process.on("uncaughtException", async (error) => {
      this.captureException(error, {}, { handled: "no", fatal: "yes" });
      await this.flush();
      process.exit(1); // state is unknown after an uncaught exception
    });
  }

  async flush(): Promise<void> {
    if (this.queue.length === 0) return;
    const batch = this.queue.splice(0, this.queue.length);
    try {
      await fetch(this.options.endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(batch),
        signal: AbortSignal.timeout(2_000),
      });
    } catch {
      // Drop the batch: an unreachable tracker must not become an outage.
    }
  }

  private allow(fp: string): boolean {
    const now = Date.now();
    const entry = this.perIssue.get(fp);
    if (!entry || now - entry.windowStart > 60_000) {
      this.perIssue.set(fp, { windowStart: now, count: 1 });
      return true;
    }
    entry.count++;
    return entry.count <= this.options.maxEventsPerIssuePerMinute;
  }
}
```

The service wires the tracker in once at startup, and handlers report errors they did not expect while still returning a sensible response to the caller. Expected outcomes, such as a declined card, are not exceptions to track.

```typescript
class PaymentDeclinedError extends Error {
  override name = "PaymentDeclinedError";
}

interface CheckoutRequest { cartId: string; customerId: string; traceId: string; paymentToken: string }
interface CheckoutResponse { status: number; body: { message: string; orderId?: string } }

const tracker = new ExceptionTracker({
  endpoint: "https://errors.internal.example/api/events",
  release: process.env.RELEASE_SHA ?? "unknown",
  environment: process.env.DEPLOY_ENV ?? "development",
  maxEventsPerIssuePerMinute: 20,
  flushIntervalMs: 5_000,
});
tracker.installGlobalHandlers();

async function handleCheckout(request: CheckoutRequest): Promise<CheckoutResponse> {
  try {
    const orderId = await placeOrder(request.cartId, request.paymentToken);
    return { status: 201, body: { message: "Order placed", orderId } };
  } catch (error) {
    if (error instanceof PaymentDeclinedError) {
      return { status: 402, body: { message: "Your card was declined" } }; // business outcome, not a bug
    }
    tracker.captureException(
      error,
      { cartId: request.cartId, customerId: request.customerId, paymentToken: request.paymentToken },
      { service: "checkout", route: "POST /checkout", traceId: request.traceId },
    );
    return { status: 500, body: { message: "Something went wrong. Please try again." } };
  }
}

declare function placeOrder(cartId: string, paymentToken: string): Promise<string>;
```

The `paymentToken` key matches the scrubber's pattern, so it never leaves the process. The `traceId` tag lets an engineer jump from the issue to the full request trace. The `release` field lets the tracker say "first seen in `a41f9c2`", which is usually the fastest route to the guilty change.

## When to use

- You run code in production that you cannot attach a debugger to: servers, serverless functions, browsers, mobile apps.
- Several services or teams share a platform, and errors need to reach the right owner automatically.
- You deploy often and want to know within minutes whether a release introduced a new exception, for example during a [Canary Release](../canary-release/).
- Rare failures matter: a bug that hits one checkout in ten thousand is invisible in aggregate metrics but costs real money.
- You ship client-side code (single-page apps, mobile apps) where the only evidence of a crash is what the client reports.

## When to not use

- As a replacement for metrics and alerting on user-facing health. A tracker tells you what broke; a [Service Level Objective](../service-level-objective/) tells you whether users are hurting enough to act now.
- For expected outcomes: validation failures, declined payments, `404 Not Found` for unknown resources. Reporting them buries real bugs and trains people to ignore the tracker.
- As your logging system. Exception events are samples of failures, not a complete record of what the system did; keep [Structured Logging](../structured-logging/) for that.
- In regulated environments where you cannot guarantee scrubbing and the tracker would store sensitive data outside approved boundaries. Self-host, or restrict what you send, before turning it on.
- For tiny internal scripts where the person who runs the script reads the stack trace on the terminal anyway.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Turns millions of error lines into a short list of distinct issues | Grouping heuristics sometimes merge different bugs or split one bug into many issues |
| Captures debugging context at the moment of failure | Another system to run or pay for, with per-event costs at scale |
| Ties each issue to the release that introduced it | Risk of leaking secrets or personal data if scrubbing is incomplete |
| Detects regressions and new issues automatically after deploys | Noisy services can exhaust quotas and drown out real issues |
| Routes errors to owning teams instead of a shared channel | Needs triage discipline; an untriaged tracker becomes another ignored inbox |

The central tension is between completeness and attention. You want every unexpected exception captured, because the rare one is often the expensive one. Yet every issue in the tracker competes for a human's attention, and an inbox with three thousand unresolved issues is no better than a log file. Resolve it by being strict about what counts as an exception (expected business outcomes are not), by triaging new issues the way you triage bugs, and by explicitly ignoring, with a reason, the ones you decide to live with.

## Implementation notes

- **Upload source maps and symbols in the build.** Make the [Deployment Pipeline](../deployment-pipeline/) upload source maps or debug symbols tagged with the release identifier. Unreadable stack traces are the most common reason teams give up on a tracker.
- **Tag every event with the release.** Use the commit SHA or build number, the same identifier your deployment system uses. This enables "new in this release" and regression detection.
- **Customize grouping when it misbehaves.** Exceptions thrown from a shared helper (a generic HTTP client, for example) often group together although their causes differ. Most trackers let you add custom fingerprint parts, such as the upstream service name.
- **Link to traces and logs.** Put the trace identifier on every event, and put the issue identifier in the log line, so engineers can move between tools.
- **Exit after uncaught exceptions.** In Node.js, the documentation for `process.on("uncaughtException")` warns that the process is in an undefined state afterward. Report, flush, and exit; let your process manager restart it.
- **Rate limit on the client and the server.** A tight loop that throws must not saturate the network or your quota. The example caps events per issue per minute; the server should enforce its own limits too.
- **Scrub by default.** Deny-list obvious keys, and prefer an allow-list for request bodies. Review what actually arrives in the tracker, because new fields appear without anyone deciding to send them.
- **Route by ownership.** Map services, code paths, or URL prefixes to teams so issues are assigned automatically.
- **Test the integration.** Add a hidden endpoint or a command that throws a known exception in each environment, and check that it arrives grouped, symbolicated, and scrubbed.
- **Feed the learning loop.** Big incidents often start as a tracker issue; link the issue in the [Blameless Postmortem](../blameless-postmortem/).

## Known uses

- Sentry, an open-source and hosted error tracker with SDKs for most languages, groups events into issues by fingerprint and supports source map upload.
- Rollbar, Bugsnag, Honeybadger, and Airbrake offer hosted exception tracking for web, server, and mobile applications.
- Firebase Crashlytics provides crash reporting for Android and iOS apps.
- Microsoft Application Insights (part of Azure Monitor) collects and groups exceptions from instrumented applications.
- OpenTelemetry defines semantic conventions for recording exceptions on spans and logs, so tracking can build on vendor-neutral instrumentation.
- Desktop operating systems ship [crash reporters](https://en.wikipedia.org/wiki/Crash_reporter), such as Windows Error Reporting, that collect and bucket crashes from millions of machines.

## Related patterns

- [Log Aggregation](../log-aggregation/): stores everything the system says; exception tracking extracts and groups the failures that need a human.
- [Structured Logging](../structured-logging/): makes log lines queryable; a tracker event is a richer, deduplicated record of one class of log line.
- [Application Metrics](../application-metrics/): counts errors in aggregate; the tracker explains which errors and why.
- [Distributed Tracing](../distributed-tracing/): shows the path of the request that failed; link issues and traces both ways.
- [Service Level Objective](../service-level-objective/): decides whether errors are hurting users enough to page someone; the tracker helps find the cause.
- [Canary Release](../canary-release/): new issues in the canary group are a strong signal to stop a rollout.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): reports whether an instance is alive; the tracker reports what went wrong inside it.
- [Blameless Postmortem](../blameless-postmortem/): uses tracker data to reconstruct what happened and when.

## References and further reading

- Chris Richardson, "Pattern: Exception tracking", microservices.io. <https://microservices.io/patterns/observability/exception-tracking.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018. Chapter 11, "Developing production-ready services", covers the observability patterns, exception tracking among them. <https://www.manning.com/books/microservices-patterns>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Sentry documentation, "Issue Grouping". <https://docs.sentry.io/concepts/data-management/event-grouping/>
- Sentry documentation, "Source Maps" for JavaScript. <https://docs.sentry.io/platforms/javascript/sourcemaps/>
- OpenTelemetry, "Semantic conventions for exceptions". <https://opentelemetry.io/docs/specs/semconv/exceptions/>
- Node.js documentation, "Event: 'uncaughtException'". <https://nodejs.org/api/process.html#event-uncaughtexception>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 6, "Monitoring Distributed Systems". <https://sre.google/sre-book/monitoring-distributed-systems/>
- Wikipedia, "Crash reporter". <https://en.wikipedia.org/wiki/Crash_reporter>
