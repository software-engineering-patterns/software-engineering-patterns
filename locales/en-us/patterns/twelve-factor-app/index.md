---
title: Twelve-Factor App
slug: twelve-factor-app
category: cloud
kind: pattern
summary: Twelve practices for building services that deploy cleanly to cloud platforms, keeping config in the environment, processes stateless and disposable, backing services swappable, and builds separate from releases.
aliases:
  - 12-Factor App
  - The Twelve Factors
tags:
  - cloud-native
  - deployment
  - configuration
  - operations
  - portability
related:
  - externalized-configuration
  - build-once-deploy-many
  - immutable-infrastructure
  - autoscaling
  - log-aggregation
  - structured-logging
  - microservice-chassis
  - secrets-management
---

# Twelve-Factor App

## Summary

The [Twelve-Factor App](https://en.wikipedia.org/wiki/Twelve-Factor_App_methodology) is a set of twelve practices, written down by Adam Wiggins and colleagues at Heroku in 2011, for building network services that a platform can build, configure, run, scale, and replace without special handling. Its core moves are: one codebase per app, explicit dependencies, config in the environment, backing services as attached resources, strict separation of build, release, and run, stateless and disposable processes, and logs as event streams. Most of what "cloud-native" means in practice traces back to it.

## Also known as

12-Factor App, the twelve factors. Kevin Hoffman's *Beyond the Twelve-Factor App* extends the list to fifteen, adding API first, telemetry, and authentication and authorization.

## Intent

Make an application portable between environments and providers, safe to deploy continuously, and able to scale by running more copies, by removing every hidden dependency on a particular machine, a particular configuration file, or a particular instance's memory.

## Problem

A subscription billing service started life on two hand-built virtual machines. It works, but every change is an event. Configuration lives in `config/production.json`, committed to the repository with the database password. Staging uses a different file that someone edits by hand on the server. The service writes invoices to `/var/app/invoices` on local disk and logs to `/var/log/billing.log`, rotated by a cron job. User sessions are kept in process memory, so the load balancer needs sticky sessions. A nightly cleanup runs as a cron job on server 1 only, from a script that is not in the repository.

The team wants to move to containers and run five instances behind a load balancer. Every one of those habits breaks: the image cannot contain production secrets, invoices written on one instance are invisible to the others, logs vanish when a container is replaced, sessions are lost when an instance is scaled in, and nobody can say which code the cleanup job runs. The application is not bad; it simply assumes it owns a specific, long-lived machine.

## Context and forces

- **Platforms replace processes freely.** Orchestrators and [autoscalers](../autoscaling/) start, stop, and move instances at any time.
- **The same build must run everywhere.** Development, staging, and production should differ only in configuration.
- **Secrets must not live in code.** Repositories are copied, forked, and leaked.
- **Teams deploy often.** Each deploy should be routine, reversible, and identical in mechanics.
- **Developers want local parity.** Bugs that appear only in production because it uses a different database or queue are expensive.
- **Real systems have state.** Something must hold sessions, files, and data; the question is where.
- **The factors are opinions from one platform.** Some, like environment variables for everything, strain at scale.

## Solution

Apply the twelve factors as design constraints:

1. **Codebase**: one codebase per app, tracked in version control, deployed many times. Shared code becomes a library.
2. **Dependencies**: declare all dependencies explicitly (a lockfile) and isolate them; never rely on system-wide packages.
3. **Config**: store everything that varies between deploys in the environment, not in code.
4. **Backing services**: treat databases, queues, caches, and mail services as attached resources identified by URL, swappable without code changes.
5. **Build, release, run**: build an artifact once, combine it with config to form an immutable, numbered release, and run releases; never patch code at runtime.
6. **Processes**: run the app as stateless processes that share nothing; persistent state goes into backing services.
7. **Port binding**: the app is self-contained and exports its service by binding to a port.
8. **Concurrency**: scale out by running more processes, with different process types for different workloads (web, worker).
9. **Disposability**: start fast, shut down gracefully on `SIGTERM`, and tolerate sudden death.
10. **Dev/prod parity**: keep development, staging, and production as similar as possible in time, people, and tools.
11. **Logs**: write logs as an unbuffered event stream to standard output; the environment routes and stores them.
12. **Admin processes**: run one-off tasks (migrations, cleanups) as processes from the same release and config as the app.

The participants are the application, the platform that runs it (which supplies config and routes logs), the backing services it attaches to, and the deployment pipeline that turns commits into releases.

## Structure

```mermaid
flowchart LR
    Repo[(Codebase)] --> Build[Build: artifact v42]
    Build --> Release[Release 118 = artifact v42 + config]
    Config[Environment config] --> Release
    Release --> Web1[web process]
    Release --> Web2[web process]
    Release --> Worker[worker process]
    Release --> Admin[one-off admin process]
    Web1 & Web2 & Worker & Admin -->|URLs from config| BS[(Backing services: database, queue, object storage)]
    Web1 & Web2 & Worker & Admin -->|stdout| Logs[Log router]
```

A commit produces one build artifact. Combining it with an environment's config yields a release, which is immutable and has an identifier you can roll back to. The platform runs as many processes of each type as needed from that release. Every process finds its backing services through config, keeps nothing important locally, and writes logs to standard output for the platform to collect. Admin tasks run as short-lived processes of the same release, so they see the same code and config as the app.

## Example

Here is the billing service reworked around the factors that most affect code: config (III), backing services (IV), processes and port binding (VI, VII), disposability (IX), logs (XI), and admin processes (XII). First, config is read from the environment once, validated at startup, and failure is immediate and loud.

```typescript
export interface Config {
  port: number;
  databaseUrl: URL;
  queueUrl: URL;
  invoiceBucketUrl: URL;
  logLevel: "debug" | "info" | "warn" | "error";
  shutdownGraceMs: number;
}

function required(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const logLevel = env.LOG_LEVEL ?? "info";
  if (!["debug", "info", "warn", "error"].includes(logLevel)) throw new Error(`Invalid LOG_LEVEL ${logLevel}`);
  return {
    port: Number.parseInt(env.PORT ?? "8080", 10),
    databaseUrl: new URL(required(env, "DATABASE_URL")),
    queueUrl: new URL(required(env, "QUEUE_URL")),
    invoiceBucketUrl: new URL(required(env, "INVOICE_BUCKET_URL")),
    logLevel: logLevel as Config["logLevel"],
    shutdownGraceMs: Number.parseInt(env.SHUTDOWN_GRACE_MS ?? "10000", 10),
  };
}

// Factor XI: one JSON event per line on stdout. Routing and retention are the platform's job.
export function log(level: Config["logLevel"], message: string, fields: Record<string, unknown> = {}): void {
  process.stdout.write(JSON.stringify({ time: new Date().toISOString(), level, message, release: process.env.RELEASE_ID, ...fields }) + "\n");
}
```

The web process binds its own port, keeps no session or file state locally, and drains on `SIGTERM`. Invoices go to object storage and sessions to the database, both reached through URLs from config, so any instance can serve any request.

```typescript
import { createServer } from "node:http";

export interface InvoiceStore { put(invoiceId: string, pdf: Uint8Array): Promise<void> }
export interface BillingDb {
  createInvoice(customerId: string, amountCents: number): Promise<{ id: string; pdf: Uint8Array }>;
  close(): Promise<void>;
}

export async function startWeb(config: Config, db: BillingDb, invoices: InvoiceStore): Promise<void> {
  const server = createServer(async (req, res) => {
    if (req.method === "GET" && req.url === "/healthz") return void res.writeHead(200).end("ok");
    if (req.method === "POST" && req.url?.startsWith("/customers/") && req.url.endsWith("/invoices")) {
      const customerId = req.url.split("/")[2] ?? "";
      try {
        const invoice = await db.createInvoice(customerId, 4_900);
        await invoices.put(invoice.id, invoice.pdf); // never the local disk
        log("info", "invoice created", { customerId, invoiceId: invoice.id });
        return void res.writeHead(201, { "Content-Type": "application/json" }).end(JSON.stringify({ id: invoice.id }));
      } catch (error) {
        log("error", "invoice failed", { customerId, error: String(error) });
        return void res.writeHead(500).end();
      }
    }
    res.writeHead(404).end();
  });

  server.listen(config.port, () => log("info", "listening", { port: config.port }));

  // Factor IX: stop accepting work, finish in-flight requests, release resources, exit.
  process.once("SIGTERM", () => {
    log("info", "shutting down");
    const forceExit = setTimeout(() => process.exit(1), config.shutdownGraceMs);
    server.close(async () => {
      await db.close();
      clearTimeout(forceExit);
      process.exit(0);
    });
  });
}
```

The cleanup that used to be a cron script on one server becomes an admin process in the same codebase. The platform runs it from the current release, for example as a scheduled job that starts the same image with a different command.

```typescript
// bin/purge-drafts.ts, run as: node dist/bin/purge-drafts.js --older-than-days=30
import { parseArgs } from "node:util";

export async function purgeDrafts(db: { deleteDraftsBefore(cutoff: Date): Promise<number> }): Promise<void> {
  const { values } = parseArgs({ options: { "older-than-days": { type: "string", default: "30" } } });
  const days = Number.parseInt(values["older-than-days"] ?? "30", 10);
  const cutoff = new Date(Date.now() - days * 86_400_000);
  const deleted = await db.deleteDraftsBefore(cutoff);
  log("info", "purged draft invoices", { deleted, cutoff: cutoff.toISOString() });
}
```

Outside the code, the pipeline builds one container image per commit (factors I, II, V), the platform injects `DATABASE_URL` and friends per environment, and developers run the same database and queue engines locally in containers (factor X).

## When to use

- You build web services, APIs, or workers that will run on a platform as a service, a container orchestrator, or serverless functions.
- You want to scale horizontally and let the platform replace instances freely.
- You deploy often and need every environment to run identical artifacts with different config.
- You are moving a long-lived, hand-configured application to containers and need a checklist of what will break.
- Several teams build services that a single platform team operates, and you want them to behave predictably.

## When to not use

- The software is not a network service: desktop applications, mobile apps, embedded firmware, and libraries have different deployment models.
- The system is inherently stateful at the process level, such as a database engine, a game server holding a live match, or a stream processor with local state stores; apply the factors selectively.
- Configuration is large, structured, or changes at runtime; flat environment variables become unmanageable, and a configuration service with [Externalized Configuration](../externalized-configuration/) fits better.
- Secrets policy forbids environment variables (they can leak through crash dumps, child processes, and diagnostics); mount secrets as files or fetch them from a [Secrets Management](../secrets-management/) service instead.
- You treat the list as a compliance checklist for its own sake; a factor that solves no problem you have is ceremony.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Same artifact runs in every environment, so deploys are predictable | Flat environment variables are a weak format for complex config |
| Stateless, disposable processes make scaling and recovery routine | Pushes all state into backing services, which become critical dependencies |
| Portable between providers and platforms | Assumes a capable platform for logs, config injection, and process management |
| Clear contract between developers and operators | Written in 2011; says little about observability, security, or APIs |
| Easy onboarding: a new developer needs the repo and a few variables | Literal adherence (for example "one codebase per app") clashes with monorepos |

The central tension is between portability and richness. The factors make an application easy for any platform to run by keeping its contract with the outside world very small: environment variables in, a port and standard output out, URLs to backing services. That small contract is what makes the approach durable, and it is also what feels thin as systems grow: environment variables cannot express structured or dynamic config, standard output carries logs but not metrics or traces, and statelessness only moves state somewhere else. Treat the factors as defaults that you depart from consciously, keeping the spirit (no hidden machine dependencies, immutable releases, disposable processes) even when the letter changes.

## Implementation notes

- **Validate config at startup.** Fail fast on missing or malformed variables, before the process reports ready. Read config once into a typed object, rather than reading `process.env` throughout the code.
- **Keep secrets out of plain environment variables when you can.** Many platforms let you mount secrets as files or inject them from a vault; the factor's principle (config outside the code) still holds.
- **Build once.** Tag artifacts by commit and promote the same artifact through environments, as described in [Build Once, Deploy Many](../build-once-deploy-many/).
- **Log structured events.** One JSON object per line on standard output, collected by [Log Aggregation](../log-aggregation/). See [Structured Logging](../structured-logging/).
- **Handle `SIGTERM` properly.** Stop accepting new work, finish or hand back in-flight work, close connections, and exit within the platform's grace period. Make work idempotent so sudden death is survivable.
- **No sticky sessions.** Keep sessions in a shared store or in signed tokens.
- **Run migrations as admin processes.** Use the same image and config as the release, and make migrations backward-compatible so old and new processes can run side by side during a rolling deploy.
- **Use containers for parity.** Run the real database and queue engines locally rather than lightweight substitutes.
- **Codify the contract.** A [Microservice Chassis](../microservice-chassis/) or service template can bake config loading, logging, health checks, and shutdown handling into every new service.

## Known uses

- Heroku, where the methodology was written down and whose platform enforces many of the factors.
- Cloud Foundry, Google App Engine, Azure App Service, and Google Cloud Run, which follow the same model of config by environment, port binding, and disposable instances.
- Kubernetes deployments, whose ConfigMaps, Secrets, rolling updates, and `SIGTERM`-then-kill shutdown sequence align closely with the factors.
- Frameworks such as Spring Boot and many Node.js service templates, which read config from environment variables and log to standard output by default.

## Related patterns

- [Externalized Configuration](../externalized-configuration/): the general pattern behind factor III, including config servers that go beyond environment variables.
- [Build Once, Deploy Many](../build-once-deploy-many/): the delivery practice that factor V makes possible.
- [Immutable Infrastructure](../immutable-infrastructure/): applies the immutable-release idea to servers as well as code.
- [Autoscaling](../autoscaling/): depends on factors VI, VIII, and IX to add and remove processes safely.
- [Log Aggregation](../log-aggregation/): the platform side of factor XI.
- [Structured Logging](../structured-logging/): makes the log stream from factor XI searchable.
- [Microservice Chassis](../microservice-chassis/): packages twelve-factor behavior into a reusable foundation for new services.
- [Secrets Management](../secrets-management/): the safer home for the most sensitive part of config.

## References and further reading

- Adam Wiggins, "The Twelve-Factor App", 2011. <https://12factor.net/>
- Adam Wiggins, "III. Config", The Twelve-Factor App. <https://12factor.net/config>
- Kevin Hoffman, *Beyond the Twelve-Factor App*, O'Reilly, 2016.
- Martin Fowler and James Lewis, "Microservices", martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- Chris Richardson, "Pattern: Microservice chassis", microservices.io. <https://microservices.io/patterns/microservice-chassis.html>
- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. Covers building once and promoting the same binaries, which factor V relies on.
- Wikipedia, "Twelve-Factor App methodology". <https://en.wikipedia.org/wiki/Twelve-Factor_App_methodology>
