---
title: Health Endpoint Monitoring
slug: health-endpoint-monitoring
category: resilience
kind: pattern
summary: Expose dedicated endpoints that report whether a service instance is alive and ready, so load balancers, orchestrators, and monitoring can act on its health.
aliases:
  - Health Check API
  - Health Check
tags:
  - observability
  - operations
  - microservices
  - cloud
related:
  - heartbeat
  - synthetic-monitoring
  - circuit-breaker
  - graceful-degradation
  - load-shedding
  - failover
  - watchdog-timer
  - golden-signals
---

# Health Endpoint Monitoring

## Summary

A health endpoint is a small URL, such as `/health/ready`, that a service exposes so that something outside it can ask "are you OK?" Load balancers use the answer to route traffic, orchestrators use it to restart or replace instances, and monitoring systems use it to raise alerts. The pattern is simple to start and surprisingly easy to get wrong, because a badly designed check can turn a small problem into a fleet-wide outage.

## Also known as

Health Check API (the name Chris Richardson uses on microservices.io), health check, liveness and readiness probes.

## Intent

Let infrastructure and operators detect unhealthy service instances quickly and automatically, by having each instance report its own health in a cheap, well-defined, machine-readable way.

## Problem

An inventory service runs as twelve instances behind a load balancer. One instance loses its database connection pool after a network blip: every request now fails after a 5-second wait, but the process is still running and the port is still open. The load balancer's default check is a TCP connect, which succeeds, so the instance keeps receiving one twelfth of the traffic. About 8 percent of inventory requests fail for two hours until someone notices the pattern in the logs.

The team adds a `/health` endpoint that queries the database, the cache, the pricing service, and the message broker, and returns `500` if any of them fails. A week later the pricing service has a brief outage. Every inventory instance now fails its health check at the same moment. The load balancer removes all twelve, and the orchestrator starts restarting them in a loop. Inventory is fully down because a dependency it could have lived without was briefly unavailable.

Both failures come from the same gap: no clear definition of what "healthy" means for this instance, and who should act on the answer.

## Context and forces

- **Running is not the same as working.** A process can be alive, listening, and useless.
- **Different consumers ask different questions.** An orchestrator wants to know whether to restart the process. A load balancer wants to know whether to send it traffic. A human wants detail.
- **Shared dependencies fail for everyone at once.** A check that includes a shared dependency can take the whole fleet out of rotation simultaneously.
- **Checks run constantly.** Probes from several load balancers every few seconds add real load, especially if each probe queries a database.
- **Health checks can lie in both directions.** Too shallow and they miss real failures; too deep and they report healthy instances as broken.
- **Health data can leak information.** Version numbers, hostnames, and dependency details are useful to attackers.

## Solution

Expose separate endpoints that answer separate questions, and make each one cheap and specific.

- **Liveness** (`/health/live`): "Is this process able to make progress?" It checks only in-process conditions: the event loop is responsive, no fatal internal error has been recorded. It never checks dependencies. If it fails, the orchestrator restarts the process.
- **Readiness** (`/health/ready`): "Should this instance receive traffic right now?" It checks what this instance needs to serve requests: startup finished, configuration loaded, its own connection pools usable, not shutting down. It checks hard, instance-local dependencies and avoids shared, soft ones. If it fails, the load balancer stops routing to the instance, but nothing restarts it.
- **Startup** (optional): "Has initialization finished?" It gives slow-starting services time before liveness checks begin.
- **Detailed health** (`/health`, protected): a full report on every component and dependency, for dashboards and humans, never used for routing decisions.

The participants are:

- **Service instance**: hosts the endpoints and the checks.
- **Health checks**: small functions that test one component each, with a timeout and a result of pass, warn, or fail.
- **Health aggregator**: runs checks, caches results briefly, and combines them into an overall status.
- **Probers**: load balancers, orchestrators such as Kubernetes, and external monitoring.
- **Responders**: the systems that act on the result by routing, restarting, or alerting.

This pattern is about an instance reporting its own state when asked. A [Heartbeat](../heartbeat/) is the push-based relative, where a node periodically announces it is alive. [Synthetic Monitoring](../synthetic-monitoring/) runs realistic user journeys from outside, testing the whole system rather than one instance. A [Watchdog Timer](../watchdog-timer/) restarts a component that stops signaling progress, which is what a liveness probe plus an orchestrator achieves.

## Structure

```mermaid
flowchart LR
    LB[Load balancer] -->|GET /health/ready every 5s| S[Service instance]
    O[Orchestrator] -->|GET /health/live every 10s| S
    M[Monitoring] -->|GET /health with token| S
    S --> A[Health aggregator]
    A --> C1[Event loop check]
    A --> C2[DB pool check]
    A --> C3[Cache check]
    A --> C4[Pricing service check]
```

Each prober asks its own question. The aggregator runs checks in the background or on demand with a short cache, so probes are cheap. Liveness looks only at in-process state. Readiness adds the instance's own database pool. The detailed endpoint includes everything, including the pricing service, and reports it as a warning, not a failure, because inventory can serve requests without fresh prices.

## Example

The aggregator below runs registered checks in parallel with timeouts, caches results so that frequent probes stay cheap, and exposes three endpoints with different semantics. The response format follows the `application/health+json` structure from the IETF Internet-Draft "Health Check Response Format for HTTP APIs".

```typescript
import { createServer, type ServerResponse } from "node:http";
import { monitorEventLoopDelay } from "node:perf_hooks";

type Status = "pass" | "warn" | "fail";
type Scope = "liveness" | "readiness" | "detail";

interface CheckResult {
  status: Status;
  observedValue?: number;
  observedUnit?: string;
  output?: string;
  time: string;
}

interface HealthCheck {
  name: string;
  scope: Scope; // the narrowest endpoint this check belongs to
  critical: boolean; // fail versus warn when the check does not pass
  timeoutMs: number;
  run: () => Promise<Omit<CheckResult, "time">>;
}

const SCOPE_ORDER: Record<Scope, number> = { liveness: 0, readiness: 1, detail: 2 };

export class HealthAggregator {
  private readonly checks: HealthCheck[] = [];
  private cache = new Map<string, { result: CheckResult; at: number }>();
  private shuttingDown = false;

  constructor(private readonly cacheTtlMs = 2_000) {}

  register(check: HealthCheck): this {
    this.checks.push(check);
    return this;
  }

  beginShutdown(): void {
    this.shuttingDown = true; // readiness fails first, so traffic drains before exit
  }

  async evaluate(scope: Scope): Promise<{ status: Status; checks: Record<string, CheckResult[]> }> {
    const selected = this.checks.filter((c) => SCOPE_ORDER[c.scope] <= SCOPE_ORDER[scope]);
    const results = await Promise.all(selected.map(async (c) => [c, await this.runCached(c)] as const));

    let status: Status = "pass";
    if (scope !== "liveness" && this.shuttingDown) status = "fail";
    for (const [check, result] of results) {
      if (result.status === "fail" && check.critical) status = "fail";
      else if (result.status !== "pass" && status === "pass") status = "warn";
    }
    const checks = Object.fromEntries(results.map(([c, r]) => [c.name, [r]]));
    return { status, checks };
  }

  private async runCached(check: HealthCheck): Promise<CheckResult> {
    const hit = this.cache.get(check.name);
    if (hit && Date.now() - hit.at < this.cacheTtlMs) return hit.result;

    let result: CheckResult;
    try {
      const outcome = await Promise.race([
        check.run(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`timed out after ${check.timeoutMs} ms`)), check.timeoutMs),
        ),
      ]);
      result = { ...outcome, status: outcome.status === "fail" && !check.critical ? "warn" : outcome.status, time: new Date().toISOString() };
    } catch (error) {
      result = { status: check.critical ? "fail" : "warn", output: String(error), time: new Date().toISOString() };
    }
    this.cache.set(check.name, { result, at: Date.now() });
    return result;
  }
}
```

Now the inventory service wires it up. The event loop check is the only liveness check. The database pool is a critical readiness check. The pricing service appears only in the detailed report, as a non-critical warning.

```typescript
const loopDelay = monitorEventLoopDelay({ resolution: 20 });
loopDelay.enable();

const health = new HealthAggregator()
  .register({
    name: "eventloop:delay",
    scope: "liveness",
    critical: true,
    timeoutMs: 100,
    run: async () => {
      const p99Ms = loopDelay.percentile(99) / 1e6;
      loopDelay.reset();
      return { status: p99Ms < 2_000 ? "pass" : "fail", observedValue: p99Ms, observedUnit: "ms" };
    },
  })
  .register({
    name: "postgres:connections",
    scope: "readiness",
    critical: true,
    timeoutMs: 500,
    run: async () => {
      await db.query("SELECT 1");
      return { status: "pass", observedValue: db.idleCount, observedUnit: "idle connections" };
    },
  })
  .register({
    name: "pricing:responseTime",
    scope: "detail",
    critical: false,
    timeoutMs: 1_000,
    run: async () => {
      const started = performance.now();
      const response = await fetch("https://pricing.internal/health/ready");
      return { status: response.ok ? "pass" : "fail", observedValue: performance.now() - started, observedUnit: "ms" };
    },
  });

function send(res: ServerResponse, body: { status: Status } & Record<string, unknown>): void {
  res.writeHead(body.status === "fail" ? 503 : 200, {
    "content-type": "application/health+json",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(body));
}

createServer(async (req, res) => {
  switch (req.url) {
    case "/health/live":
      return send(res, { status: (await health.evaluate("liveness")).status });
    case "/health/ready":
      return send(res, { status: (await health.evaluate("readiness")).status });
    case "/health":
      if (req.headers.authorization !== `Bearer ${process.env.HEALTH_TOKEN}`) {
        res.writeHead(401).end();
        return;
      }
      return send(res, { ...(await health.evaluate("detail")), version: "1", releaseId: process.env.RELEASE_ID });
    default:
      res.writeHead(404).end();
  }
}).listen(8081);

process.on("SIGTERM", () => {
  health.beginShutdown();
  setTimeout(() => process.exit(0), 15_000); // let the load balancer notice and drain
});

declare const db: { query(sql: string): Promise<unknown>; idleCount: number };
```

A few details carry the design. A pricing outage turns the detailed report to `warn` but never touches readiness, so the fleet stays in rotation. The public probe endpoints return only a status, while the full report requires a token. And on shutdown, readiness fails first while liveness stays green, so the load balancer drains connections before the process exits.

In Kubernetes, you point a `livenessProbe` at `/health/live` with a generous failure threshold and a `readinessProbe` at `/health/ready` with a tighter one. Cloud load balancers take the readiness path as their target health check.

## When to use

- Instances run behind a load balancer or service mesh that can route around unhealthy ones.
- An orchestrator manages your processes and can restart or replace them.
- A process can be alive but unable to serve, for example after losing a connection pool or entering a deadlock.
- You need a consistent, machine-readable view of instance and dependency health for dashboards and alerting.
- You deploy with rolling or blue-green strategies that wait for new instances to be ready.

## When to not use

- As your only monitoring. Health endpoints see one instance from the inside; [Synthetic Monitoring](../synthetic-monitoring/) and the [Golden Signals](../golden-signals/) show what users experience.
- To check shared, soft dependencies from readiness or liveness probes. That turns a dependency blip into a fleet-wide outage.
- For short-lived batch jobs or serverless functions where the platform already tracks invocation success and there is no traffic to route.
- With expensive checks on every probe, such as running a real query against a large table. Cache results or check cheaper proxies instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Unhealthy instances are removed or restarted automatically | Badly scoped checks can remove healthy instances, or all of them at once |
| Enables safe rolling deployments and graceful shutdown | Probes add load and can themselves be a source of failure |
| Gives a standard, machine-readable view of health | Shallow checks can report healthy while users see errors |
| Separates "restart me" from "do not send me traffic" | Detailed endpoints can leak internal information if exposed publicly |
| Cheap to add with framework support | Tuning intervals and thresholds takes care and real incidents |

The central tension is between depth and blast radius. A deep check catches more real problems, and every dependency it includes is one more reason the whole fleet can fail its checks at once. Amazon's guidance is to fail open: when every instance in a group looks unhealthy, the load balancer should keep routing to all of them rather than none, because a universal failure is more likely a bad check than a universal outage. Keep routing decisions on local, instance-specific signals, and push dependency health into dashboards and alerts where a human or a [Circuit Breaker](../circuit-breaker/) can act on it with more context.

## Implementation notes

- **Never restart for a dependency failure.** Restarting a process because its database is down only adds startup load to the database.
- **Use generous liveness thresholds.** A process that is busy under load is not dead. Restarting it during a spike reduces capacity when you need it most, and can cascade.
- **Keep probes out of load shedding.** Treat probe requests as critical in [Load Shedding](../load-shedding/), or serve them on a separate port, so a busy instance does not look dead.
- **Report degradation separately.** A service in a [Graceful Degradation](../graceful-degradation/) mode is still serving; report `warn`, not `fail`.
- **Cache and bound checks.** Give each check a timeout and cache results for a second or two.
- **Protect the detailed endpoint.** Require authentication or bind it to an internal network.
- **Test failure scenarios.** Break a dependency in staging and confirm which endpoints change and what the infrastructure does next.

## Known uses

- Kubernetes liveness, readiness, and startup probes.
- Spring Boot Actuator's `health` endpoint, with liveness and readiness groups.
- ASP.NET Core health checks middleware, with tag-based filtering for separate endpoints.
- The gRPC health checking protocol, `grpc.health.v1.Health`.
- Cloud load balancers such as AWS Elastic Load Balancing and Azure Load Balancer, which route only to targets that pass configured health checks.

## Related patterns

- [Heartbeat](../heartbeat/): push-based liveness signals, often used inside clusters instead of polling.
- [Synthetic Monitoring](../synthetic-monitoring/): tests user journeys from outside, complementing instance-level checks.
- [Circuit Breaker](../circuit-breaker/): reacts to dependency failure at call time; publish its state in the detailed report.
- [Graceful Degradation](../graceful-degradation/): degraded instances should report `warn` and stay in rotation.
- [Load Shedding](../load-shedding/): must not shed the probes that keep the instance in rotation.
- [Failover](../failover/): health checks are usually what triggers it.
- [Watchdog Timer](../watchdog-timer/): restarts a component that stops making progress, the role a liveness probe plays.
- [Golden Signals](../golden-signals/): the user-facing metrics that health checks cannot replace.

## References and further reading

- Microsoft, "Health Endpoint Monitoring pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/health-endpoint-monitoring>
- Chris Richardson, "Pattern: Health Check API", microservices.io. <https://microservices.io/patterns/observability/health-check-api.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018. <https://www.manning.com/books/microservices-patterns>
- David Yanacek, "Implementing health checks", Amazon Builders' Library. <https://aws.amazon.com/builders-library/implementing-health-checks/>
- Kubernetes documentation, "Configure Liveness, Readiness and Startup Probes". <https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>
- Irakli Nadareishvili, "Health Check Response Format for HTTP APIs", IETF Internet-Draft (expired, not an RFC). <https://datatracker.ietf.org/doc/draft-inadarei-api-health-check/>
- gRPC documentation, "Health Checking". <https://grpc.io/docs/guides/health-checking/>
- Microsoft, "Health checks in ASP.NET Core". <https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/health-checks>
- Spring Boot reference documentation, "Endpoints" (Actuator). <https://docs.spring.io/spring-boot/reference/actuator/endpoints.html>
