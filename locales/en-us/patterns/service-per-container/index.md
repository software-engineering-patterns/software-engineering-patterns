---
title: Service per Container
slug: service-per-container
category: microservices
kind: pattern
summary: Package each service as a container image and run each service instance as its own container, so instances are isolated, reproducible, and quick to start, while many share a host.
aliases:
  - Service Instance per Container
  - One Process per Container
tags:
  - microservices
  - deployment
  - containers
  - infrastructure
related:
  - single-service-per-host
  - sidecar
  - immutable-infrastructure
  - externalized-configuration
  - health-endpoint-monitoring
  - log-aggregation
  - serverless-architecture
  - microservice-chassis
---

# Service per Container

## Summary

Service per Container packages each service, with its runtime and dependencies, into a container image, and runs each service instance as one container. Containers use [OS-level virtualization](https://en.wikipedia.org/wiki/OS-level_virtualization) to isolate instances from one another while sharing the host kernel, so you get most of the isolation of dedicated hosts at a fraction of the cost and startup time. An orchestrator such as Kubernetes decides where the containers run.

## Also known as

Service Instance per Container. Container guidance often phrases the same rule as "one process (or one concern) per container".

## Intent

Make every service instance a self-contained, immutable, quickly started unit with its own declared resource limits, so services can be packed densely onto shared hosts without interfering with each other.

## Problem

An online grocery company has 60 services. Running each on its own virtual machine, as in [Single Service per Host](../single-service-per-host/), costs a fortune: most of the machines sit at 5 percent CPU. Deployments are slow because every release bakes and boots new machine images, and scaling up for the Saturday morning rush takes several minutes per instance.

The team tried the opposite: several services as plain processes on shared machines. That brought back every problem dedicated hosts had solved. The Catalog service needed a newer Node.js than the Basket service. A runaway report in Pricing ate all the memory on a host and took Checkout down with it. Nobody could say which versions of which libraries were on which machine.

They need a unit of deployment that is as isolated and reproducible as a machine image, but as cheap and fast as a process.

## Context and forces

- **Isolation still matters.** Services need separate dependencies, file systems, and resource limits.
- **Density saves money.** Packing many small services onto shared hosts makes use of idle capacity.
- **Fast start enables elasticity.** Seconds, not minutes, to start a new instance makes autoscaling and rolling deployments practical.
- **Reproducibility.** The artifact you tested should be byte-for-byte the artifact you run.
- **Containers share a kernel.** Isolation is weaker than with hardware virtualization; a kernel exploit can cross container boundaries.
- **Orchestration is a platform in itself.** Running containers at scale means scheduling, networking, service discovery, and secrets, which is real operational investment.

## Solution

Build one container image per service version. The image contains the service's build output, its language runtime, and its operating system dependencies, and nothing else. Run each service instance as a single container, with explicit CPU and memory limits enforced by [cgroups](https://en.wikipedia.org/wiki/Cgroups) and isolated views of processes, network, and file system provided by [Linux namespaces](https://en.wikipedia.org/wiki/Linux_namespaces). An orchestrator schedules containers onto a cluster of hosts, restarts them when they fail, and connects them to load balancers and service discovery.

The participants are:

- **Container image**: an immutable, versioned artifact, usually in the Open Container Initiative (OCI) format, built by CI and stored in a registry.
- **Container**: one running instance of the service, with declared resource requests and limits.
- **Container orchestrator**: places containers on hosts (a [bin packing problem](https://en.wikipedia.org/wiki/Bin_packing_problem)), restarts failed ones, performs rolling updates, and probes health.
- **Service code**: written to be a good container citizen: configuration from the environment, logs to standard output, fast startup, graceful shutdown on `SIGTERM`, and respect for its resource limits.

"One service per container" does not forbid other containers beside it. Kubernetes groups containers into pods, and a pod may hold a service container plus a [Sidecar](../sidecar/) for proxying or log shipping. The rule is that each container has one job and the service itself is never bundled with another service in the same container.

## Structure

```mermaid
flowchart TB
    ci[CI pipeline] -->|build and push| reg[(Image registry)]
    orch[Container orchestrator] -->|pull images| reg
    orch -->|schedule| n1
    orch -->|schedule| n2
    subgraph n1["Host A"]
        c1["catalog:3.4.1<br/>limit 512 MiB"]
        c2["basket:1.9.0<br/>limit 256 MiB"]
        c3["pricing:7.2.0<br/>limit 1 GiB"]
    end
    subgraph n2["Host B"]
        c4["catalog:3.4.1<br/>limit 512 MiB"]
        c5["checkout:5.0.3<br/>limit 512 MiB"]
    end
    lb[Load balancer / service discovery] --> c1
    lb --> c4
```

CI builds one image per service version and pushes it to a registry. The orchestrator pulls images and places containers on whichever hosts have room, mixing services freely. Each container's limits stop it from starving its neighbors, and the load balancer routes to healthy instances wherever they landed.

## Example

The service-side work is to behave well inside a container. The Catalog search service below reads its memory limit from the cgroup file system to size its cache (the host's total memory is irrelevant and misleading inside a container), takes configuration from environment variables, logs JSON lines to standard output, separates liveness from readiness, and shuts down gracefully when the orchestrator sends `SIGTERM`.

```typescript
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { totalmem } from "node:os";

const config = {
  port: Number(process.env.PORT ?? 8080),
  searchIndexUrl: process.env.SEARCH_INDEX_URL ?? "http://search-index:9200",
  // Kubernetes removes the pod from endpoints asynchronously; keep serving briefly.
  shutdownDelayMs: Number(process.env.SHUTDOWN_DELAY_MS ?? 5_000),
};

const log = (level: "info" | "warn" | "error", msg: string, fields: Record<string, unknown> = {}) =>
  process.stdout.write(JSON.stringify({ ts: new Date().toISOString(), level, msg, ...fields }) + "\n");

/** Memory limit from cgroup v2 (or v1), falling back to host memory outside a container. */
async function containerMemoryLimitBytes(): Promise<number> {
  for (const file of ["/sys/fs/cgroup/memory.max", "/sys/fs/cgroup/memory/memory.limit_in_bytes"]) {
    try {
      const raw = (await readFile(file, "utf8")).trim();
      const value = Number(raw);
      if (raw !== "max" && Number.isFinite(value) && value < totalmem()) return value;
    } catch {
      // File absent: try the next location.
    }
  }
  return totalmem();
}

class ProductCache {
  private entries = new Map<string, { json: string; expiresAt: number }>();
  private bytes = 0;
  constructor(private readonly maxBytes: number, private readonly ttlMs = 60_000) {}

  get(key: string): string | undefined {
    const hit = this.entries.get(key);
    if (!hit || hit.expiresAt < Date.now()) return undefined;
    return hit.json;
  }

  set(key: string, json: string): void {
    const previous = this.entries.get(key);
    if (previous) {
      this.entries.delete(key);
      this.bytes -= previous.json.length * 2;
    }
    const size = json.length * 2; // rough UTF-16 size
    while (this.bytes + size > this.maxBytes && this.entries.size > 0) {
      const [oldestKey, oldest] = this.entries.entries().next().value as [string, { json: string }];
      this.entries.delete(oldestKey);
      this.bytes -= oldest.json.length * 2;
    }
    this.entries.set(key, { json, expiresAt: Date.now() + this.ttlMs });
    this.bytes += size;
  }
}

const limit = await containerMemoryLimitBytes();
const cache = new ProductCache(Math.floor(limit * 0.25)); // leave room for heap and buffers
let ready = false;
let shuttingDown = false;

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (url.pathname === "/livez") return void res.writeHead(200).end("ok");
  if (url.pathname === "/readyz") return void res.writeHead(ready && !shuttingDown ? 200 : 503).end();

  if (req.method === "GET" && url.pathname === "/products/search") {
    const q = url.searchParams.get("q")?.trim().toLowerCase() ?? "";
    if (q.length < 2) return void res.writeHead(400).end(JSON.stringify({ error: "query too short" }));
    let json = cache.get(q);
    if (!json) {
      const upstream = await fetch(`${config.searchIndexUrl}/products/_search?q=${encodeURIComponent(q)}`, {
        signal: AbortSignal.timeout(1_500),
      });
      if (!upstream.ok) return void res.writeHead(502).end(JSON.stringify({ error: "search unavailable" }));
      json = await upstream.text();
      cache.set(q, json);
    }
    return void res.writeHead(200, { "content-type": "application/json" }).end(json);
  }
  res.writeHead(404).end();
});

process.on("SIGTERM", () => {
  shuttingDown = true; // readiness fails first
  log("info", "SIGTERM received, draining", { delayMs: config.shutdownDelayMs });
  setTimeout(() => {
    server.close(() => process.exit(0));
    server.closeIdleConnections();
  }, config.shutdownDelayMs);
});

server.listen(config.port, "0.0.0.0", () => {
  ready = true;
  log("info", "listening", { port: config.port, memoryLimitBytes: limit, cacheBytes: Math.floor(limit * 0.25) });
});
```

The surrounding infrastructure is declarative. A multi-stage Dockerfile compiles the TypeScript in a build stage and copies only the output and production dependencies into a slim runtime image that runs as a non-root user, with `node dist/main.js` as the entry point so that the Node.js process receives signals directly. The deployment manifest sets a memory request and limit, points the liveness probe at `/livez` and the readiness probe at `/readyz`, and gives a termination grace period longer than the shutdown delay plus the longest request.

## When to use

- You run many services, especially small ones, and want to pack them densely onto shared hosts.
- You want fast, repeatable deployments and autoscaling measured in seconds.
- Services use different languages, runtimes, or library versions that must not conflict.
- You want one immutable artifact that runs the same way on a laptop, in CI, and in production.
- You can invest in, or buy, a managed container platform.

## When to not use

- A service needs hardware-level isolation for security or compliance, or direct access to special hardware the platform cannot share. Consider [Single Service per Host](../single-service-per-host/) or lightweight virtual machines.
- Workloads are rare, spiky, and short-lived. [Serverless Architecture](../serverless-architecture/) can remove the platform work entirely.
- You have two services and no container experience. A platform-as-a-service or plain virtual machines may cost less attention.
- The service is a stateful database with demanding storage and failover needs, and your team lacks experience running it on an orchestrator.
- You are tempted to put several services in one container to save effort. That loses independent scaling, deployment, and failure isolation, which is the whole point.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Isolation of dependencies, file systems, and resources | Shared kernel gives weaker isolation than virtual machines |
| High density and lower infrastructure cost | Orchestrators are complex platforms to run and learn |
| Starts in seconds; enables fast scaling and rollouts | Resource limits must be set and tuned per service |
| Same immutable image from development to production | Images need ongoing patching and vulnerability scanning |
| Language- and runtime-agnostic deployment unit | Networking, storage, and debugging gain new layers |

The central tension is efficiency against isolation strength and platform complexity. Containers get you most of the isolation of dedicated hosts with far better density and speed, which is why they became the default deployment unit for microservices. The cost moves from idle machines to a sophisticated platform that someone must run, secure, and understand. Use a managed orchestrator when you can, and keep dedicated virtual machines for the few workloads that need stronger walls.

## Implementation notes

- **Respect the container's limits, not the host's.** Runtimes increasingly read cgroup limits automatically, but caches, thread pools, and heap settings in your own code may not.
- **Handle `SIGTERM` as PID 1.** Run the service as the container's main process (or under a tiny init), not behind a shell that swallows signals.
- **Fail readiness before closing.** Load balancers and endpoint lists update asynchronously; a short delay prevents connection errors during rollouts.
- **Log to standard output** and let the platform ship logs, as recommended by the Twelve-Factor App; see [Log Aggregation](../log-aggregation/).
- **Use [Externalized Configuration](../externalized-configuration/).** The same image must run in every environment.
- **Keep images small and rebuilt often.** Multi-stage builds, minimal base images, and regular rebuilds reduce attack surface and patch lag.
- **Tag immutably.** Deploy by image digest or a unique version tag, never by a moving tag such as `latest`, in keeping with [Immutable Infrastructure](../immutable-infrastructure/).

## Known uses

- Kubernetes, which grew out of Google's experience with the Borg cluster manager, runs services as containers grouped into pods.
- Amazon Elastic Container Service, Google Cloud Run, and Azure Container Apps run each service instance as a container on managed infrastructure.
- Google has described running its internal workloads in containers under Borg for over a decade before Kubernetes.
- Docker popularized the container image as the standard packaging format, later standardized by the Open Container Initiative.

## Related patterns

- [Single Service per Host](../single-service-per-host/): isolation by dedicated machines; stronger walls, lower density, slower to scale.
- [Sidecar](../sidecar/): a helper container deployed next to the service container; it extends one service and is not a second service.
- [Immutable Infrastructure](../immutable-infrastructure/): containers are its most common form; replace, never patch in place.
- [Externalized Configuration](../externalized-configuration/): keeps one image valid across environments.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): liveness and readiness probes are how the orchestrator judges containers.
- [Log Aggregation](../log-aggregation/): collects the standard output of thousands of short-lived containers.
- [Serverless Architecture](../serverless-architecture/): hides containers and hosts behind the platform altogether.
- [Microservice Chassis](../microservice-chassis/): a good place to implement container-friendly defaults once.

## References and further reading

- Chris Richardson, "Pattern: Service instance per container", microservices.io. <https://microservices.io/patterns/deployment/service-per-container.html>
- Chris Richardson, *Microservices Patterns: With examples in Java*, Manning, 2018, chapter 12, "Deploying microservices". <https://www.manning.com/books/microservices-patterns>
- Brendan Burns and David Oppenheimer, "Design Patterns for Container-based Distributed Systems", HotCloud 2016. <https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns>
- Brendan Burns, Brian Grant, David Oppenheimer, Eric Brewer, and John Wilkes, "Borg, Omega, and Kubernetes", *ACM Queue*, volume 14, issue 1, 2016.
- Abhishek Verma and others, "Large-scale cluster management at Google with Borg", EuroSys 2015. <https://research.google/pubs/large-scale-cluster-management-at-google-with-borg/>
- Kubernetes documentation, "Pods". <https://kubernetes.io/docs/concepts/workloads/pods/>
- Kubernetes documentation, "Pod Lifecycle". <https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/>
- Kubernetes documentation, "Resource Management for Pods and Containers". <https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/>
- Docker documentation, "Building best practices". <https://docs.docker.com/build/building/best-practices/>
- Adam Wiggins, "The Twelve-Factor App". <https://12factor.net/>
