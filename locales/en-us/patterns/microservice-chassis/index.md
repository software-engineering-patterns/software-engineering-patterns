---
title: Microservice Chassis
slug: microservice-chassis
category: microservices
kind: pattern
summary: Put the cross-cutting plumbing every service needs (configuration, logging, health checks, metrics, tracing, shutdown) into a shared framework so service code can focus on business logic.
aliases:
  - Service Chassis
  - Service Defaults
tags:
  - microservices
  - cross-cutting-concerns
  - observability
  - platform-engineering
related:
  - service-template
  - externalized-configuration
  - health-endpoint-monitoring
  - distributed-tracing
  - log-aggregation
  - application-metrics
  - sidecar
  - service-mesh
---

# Microservice Chassis

## Summary

A microservice chassis is a library or framework that every service builds on, and that handles the [cross-cutting concerns](https://en.wikipedia.org/wiki/Cross-cutting_concern) all services share: loading configuration, structured logging, health checks, metrics, trace propagation, and graceful shutdown. Teams write the business logic; the chassis supplies the plumbing, consistently and upgradably, as an ordinary dependency.

## Also known as

Service Chassis. Some platforms call the same idea "service defaults" (for example, .NET Aspire's ServiceDefaults project).

## Intent

Make starting and operating a new service cheap and uniform by packaging the repetitive infrastructure code once, so that every service gets the same operational behavior and improvements reach all of them through a version bump.

## Problem

Your company has 40 services and is adding a few a month. Each one needs the same handful of things before it can go to production: read configuration from environment variables and a secrets store, log JSON with a request ID, expose `/health/live` and `/health/ready`, publish request counts and latencies, pass trace headers to downstream calls, and drain in-flight requests on shutdown.

Without shared code, every team writes this itself. You end up with 40 slightly different log formats, so queries in your log platform need special cases. Half the services forget to propagate trace headers, so traces break in the middle. Three services crash on `SIGTERM` without finishing requests, and every deployment produces a burst of errors. When the security team asks you to stop logging authorization headers, you open 40 pull requests.

The cost is not only duplicated effort. It is that the operational behavior of your fleet is only as good as its least careful service, and improving it is a project instead of a dependency update.

## Context and forces

- **Every service needs the same plumbing.** The list of concerns is long, and getting each one right takes real knowledge (signal handling, trace context formats, metric naming).
- **Consistency has value across the fleet.** Uniform logs, metrics, and health endpoints make dashboards, alerts, and on-call work much easier.
- **Teams want autonomy.** A heavy, opinionated framework can feel like a cage and slow teams down.
- **Shared code couples services.** A breaking chassis release can force coordinated upgrades, which microservices are meant to avoid.
- **Polyglot fleets multiply the work.** A chassis is per language; three languages means three chassis to build and maintain.
- **Some concerns can move out of process.** A [Sidecar](../sidecar/) or [Service Mesh](../service-mesh/) can handle traffic-level concerns without any library at all.

## Solution

Build (or adopt) one framework per language that every service uses as its foundation. The chassis owns startup and shutdown, and exposes small, well-named hooks for the parts that vary: routes, dependencies to check for readiness, and service-specific configuration.

Typical participants:

- **Chassis library**: versioned and published to your package registry. It provides configuration loading, a logger, a metrics registry, tracing, health endpoints, error handling, and lifecycle management.
- **Service code**: registers routes and readiness checks, and reads typed configuration. It never parses environment variables or installs signal handlers itself.
- **Platform conventions**: the chassis encodes agreements with the platform, such as which port to listen on, the health endpoint paths, log field names, and the shutdown grace period.

Chris Richardson lists the typical concerns as [Externalized Configuration](../externalized-configuration/), logging, health checks, metrics, [Distributed Tracing](../distributed-tracing/), and service discovery. In practice, a chassis is often an existing framework (Spring Boot, Micronaut, Quarkus, Go kit) plus a thin company layer that sets your defaults.

## Structure

```mermaid
flowchart TB
    subgraph svc["Inventory service process"]
        code["Business logic: routes, domain code"]
        subgraph chassis["Chassis library (versioned dependency)"]
            cfg["Typed configuration"]
            log["Structured logger + request context"]
            met["Metrics registry"]
            hc["Health endpoints"]
            life["Startup and graceful shutdown"]
        end
        code --> chassis
    end
    chassis --> logs[(Log platform)]
    chassis --> mon[(Metrics backend)]
    lb[Load balancer / orchestrator] --> hc
```

The service code sits on top of the chassis and calls into it. The chassis talks to the outside world on the service's behalf: it ships logs and metrics, answers the orchestrator's health probes, and handles termination signals. Upgrading the chassis version changes all of this behavior without touching business code.

## Example

Here is a compact chassis for Node.js services, written against the standard library only. It loads and validates configuration, creates a JSON logger that automatically includes the request ID through `AsyncLocalStorage`, counts requests, serves health endpoints, and drains connections on `SIGTERM`.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

type Level = "debug" | "info" | "warn" | "error";
const requestContext = new AsyncLocalStorage<{ requestId: string }>();

export interface Logger {
  log(level: Level, message: string, fields?: Record<string, unknown>): void;
}

function createLogger(service: string, version: string): Logger {
  return {
    log(level, message, fields = {}) {
      const ctx = requestContext.getStore();
      process.stdout.write(
        JSON.stringify({ ts: new Date().toISOString(), level, service, version, requestId: ctx?.requestId, message, ...fields }) + "\n",
      );
    },
  };
}

export type ConfigSpec<T> = { [K in keyof T]: (raw: string | undefined) => T[K] };

export const env = {
  string: (fallback?: string) => (raw: string | undefined): string => {
    const value = raw ?? fallback;
    if (value === undefined) throw new Error("missing required setting");
    return value;
  },
  int: (fallback?: number) => (raw: string | undefined): number => {
    const value = raw === undefined ? fallback : Number.parseInt(raw, 10);
    if (value === undefined || Number.isNaN(value)) throw new Error("expected an integer");
    return value;
  },
};

function loadConfig<T>(spec: ConfigSpec<T>): T {
  const result = {} as T;
  const errors: string[] = [];
  for (const key of Object.keys(spec) as (keyof T & string)[]) {
    const envName = key.replace(/([a-z])([A-Z])/g, "$1_$2").toUpperCase();
    try {
      result[key] = spec[key](process.env[envName]);
    } catch (error) {
      errors.push(`${envName}: ${(error as Error).message}`);
    }
  }
  if (errors.length > 0) throw new Error(`Invalid configuration: ${errors.join("; ")}`);
  return result;
}

export type Handler<C> = (req: IncomingMessage, ctx: { config: C; logger: Logger }) => Promise<{ status: number; body: unknown }>;

export interface ServiceDefinition<C> {
  name: string;
  version: string;
  config: ConfigSpec<C>;
  routes: Record<string, Handler<C>>; // key: "GET /path"
  readinessChecks?: Record<string, () => Promise<void>>;
  shutdownGraceMs?: number;
}

export async function startService<C extends { port: number }>(def: ServiceDefinition<C>): Promise<void> {
  const logger = createLogger(def.name, def.version);
  const config = loadConfig(def.config);
  const counts = new Map<string, number>();
  let draining = false;

  const send = (res: ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  };

  const server = createServer((req, res) => {
    const requestId = req.headers["x-request-id"]?.toString() ?? randomUUID();
    res.setHeader("x-request-id", requestId);
    requestContext.run({ requestId }, async () => {
      const path = (req.url ?? "/").split("?")[0];
      if (path === "/health/live") return send(res, 200, { status: "up" });
      if (path === "/health/ready") {
        if (draining) return send(res, 503, { status: "draining" });
        const results = await Promise.allSettled(
          Object.entries(def.readinessChecks ?? {}).map(async ([n, check]) => { await check(); return n; }),
        );
        const failed = results.filter((r) => r.status === "rejected").length;
        return send(res, failed ? 503 : 200, { status: failed ? "down" : "up" });
      }
      if (path === "/metrics") return send(res, 200, Object.fromEntries(counts));

      const key = `${req.method} ${path}`;
      const handler = def.routes[key];
      const started = performance.now();
      try {
        const result = handler ? await handler(req, { config, logger }) : { status: 404, body: { error: "not found" } };
        send(res, result.status, result.body);
        counts.set(`${key} ${result.status}`, (counts.get(`${key} ${result.status}`) ?? 0) + 1);
      } catch (error) {
        logger.log("error", "unhandled error", { route: key, error: (error as Error).message });
        send(res, 500, { error: "internal error", requestId });
      } finally {
        logger.log("info", "request", { route: key, ms: Math.round(performance.now() - started) });
      }
    });
  });

  const shutdown = (signal: string) => {
    if (draining) return;
    draining = true;
    logger.log("info", "shutting down", { signal });
    server.close(() => process.exit(0));
    server.closeIdleConnections();
    setTimeout(() => process.exit(1), def.shutdownGraceMs ?? 20_000).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));

  await new Promise<void>((resolve) => server.listen(config.port, resolve));
  logger.log("info", "started", { port: config.port });
}
```

A service built on the chassis contains almost nothing but its own logic:

```typescript
import { startService, env } from "@acme/service-chassis";
import { Pool } from "./db.js"; // the service's own data access

interface InventoryConfig { port: number; databaseUrl: string; lowStockThreshold: number }

// Created before startService runs; the chassis still validates DATABASE_URL at startup.
const pool = new Pool(process.env.DATABASE_URL ?? "");

await startService<InventoryConfig>({
  name: "inventory",
  version: process.env.APP_VERSION ?? "dev",
  config: { port: env.int(8080), databaseUrl: env.string(), lowStockThreshold: env.int(5) },
  readinessChecks: { database: () => pool.ping() },
  routes: {
    "GET /stock/low": async (_req, { config, logger }) => {
      const rows = await pool.query<{ sku: string; onHand: number }>(
        "select sku, on_hand as \"onHand\" from stock where on_hand < $1",
        [config.lowStockThreshold],
      );
      logger.log("debug", "low stock query", { count: rows.length });
      return { status: 200, body: rows };
    },
  },
});
```

When the platform team later switches metrics to OpenTelemetry or adds redaction of sensitive log fields, the inventory team bumps `@acme/service-chassis` and redeploys. No route changes.

## When to use

- You run, or plan to run, more than a handful of services in the same language.
- Your operations team relies on uniform logs, metrics, and health endpoints across the fleet.
- New services are created often enough that setup time matters.
- You have, or can fund, a platform team that will own the chassis as a product, with release notes and support.
- Concerns such as configuration validation, request context, and graceful shutdown live inside the process and cannot be delegated to infrastructure.

## When to not use

- You have two or three services. Copying a few dozen lines is cheaper than maintaining a framework.
- Your services are written in many languages and nobody can maintain a chassis for each. Push concerns out of process with a [Sidecar](../sidecar/) or [Service Mesh](../service-mesh/) instead, and keep the in-process part minimal.
- The chassis would start carrying domain logic, shared data models, or client libraries for other teams' services. That turns it into a distributed monolith's shared kernel.
- An established framework already covers your needs with sensible defaults. Wrap it lightly rather than building a parallel one.
- You cannot commit to backward compatibility. A chassis with frequent breaking changes forces lock-step upgrades across teams.

## Trade-offs

| Pros | Cons |
| --- | --- |
| New services start fast with production-ready plumbing | One chassis per language; polyglot fleets pay several times |
| Uniform logs, metrics, health, and shutdown across the fleet | Shared dependency couples services' upgrade schedules |
| Fixes and improvements roll out through a version bump | Risk of growing into a bloated, opinionated framework |
| Encodes hard-won operational knowledge once | Teams may not understand what the chassis does for them |
| Reduces the review burden for routine code | Upgrades still need every service to rebuild and redeploy |

The central tension is leverage against coupling. A chassis gives a platform team enormous leverage: one change, every service improved. The same mechanism couples every service to that team's release decisions. Keep the chassis focused on infrastructure, follow [semantic versioning](https://en.wikipedia.org/wiki/Semantic_versioning) strictly, support at least two major versions at once, and never put business concepts into it.

## Implementation notes

- **Chassis versus template.** A chassis is a dependency you upgrade; a [Service Template](../service-template/) is source code you copy once. Use both: the template creates a new service that already depends on the chassis.
- **Make defaults overridable.** Every opinion (port, grace period, log level) should have a sensible default and an escape hatch.
- **Keep it small.** Measure the chassis by how little service code must know about it. Avoid pulling in large transitive dependencies.
- **Automate upgrades.** Dependency update bots and a fleet dashboard showing which services run which chassis version turn upgrades into routine work.
- **Test the contract, not the internals.** A test suite that boots a sample service and checks health paths, log fields, and shutdown behavior catches regressions before they reach 40 services.
- **Decide what moves out of process.** Retries, mutual TLS, and traffic metrics often fit a mesh better; configuration typing, request context, and domain metrics need to stay in the chassis.

## Known uses

- Spring Boot and Spring Cloud are the canonical Java chassis, providing externalized configuration, health and metrics through Actuator, and service discovery integrations.
- Go kit describes itself as a toolkit for microservices in Go, covering logging, metrics, tracing, and transport concerns.
- Micronaut, Quarkus, and Dropwizard fill the same role in the Java ecosystem.
- .NET Aspire generates a ServiceDefaults project that applies shared telemetry, health checks, and resilience defaults to every service.

## Related patterns

- [Service Template](../service-template/): copied once to start a service; the chassis is the dependency that template pulls in.
- [Externalized Configuration](../externalized-configuration/): one of the core features a chassis provides.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): the chassis exposes health endpoints in a fleet-wide format.
- [Distributed Tracing](../distributed-tracing/), [Log Aggregation](../log-aggregation/), and [Application Metrics](../application-metrics/): observability concerns the chassis implements consistently.
- [Sidecar](../sidecar/): moves some chassis concerns into a separate process, which works across languages.
- [Service Mesh](../service-mesh/): a fleet of sidecars that takes over network-level concerns, shrinking what the chassis must do.

## References and further reading

- Chris Richardson, *Microservices Patterns: With examples in Java*, Manning, 2018, chapter 11, "Developing production-ready services". <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Microservice chassis", microservices.io. <https://microservices.io/patterns/microservice-chassis.html>
- Chris Richardson, "Pattern: Externalized configuration", microservices.io. <https://microservices.io/patterns/externalized-configuration.html>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, 2nd edition, O'Reilly, 2021.
- Adam Wiggins, "The Twelve-Factor App". <https://12factor.net/>
- Spring, "Spring Boot" project page. <https://spring.io/projects/spring-boot>
- Go kit documentation. <https://gokit.io/>
- Microsoft, ".NET Aspire service defaults". <https://aspire.dev/fundamentals/service-defaults/>
- Node.js documentation, "Asynchronous context tracking". <https://nodejs.org/api/async_context.html>
