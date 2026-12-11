---
title: Single Service per Host
slug: single-service-per-host
category: microservices
kind: pattern
summary: Deploy each service instance on its own host, physical or virtual, so that it is fully isolated from other services' resource use, dependencies, and failures.
aliases:
  - Single Service Instance per Host
  - Service Instance per VM
tags:
  - microservices
  - deployment
  - isolation
  - infrastructure
related:
  - service-per-container
  - immutable-infrastructure
  - bulkhead
  - noisy-neighbor
  - compute-resource-consolidation
  - serverless-architecture
  - health-endpoint-monitoring
---

# Single Service per Host

## Summary

Single Service per Host deploys exactly one service instance onto each host, whether that host is a [bare-metal server](https://en.wikipedia.org/wiki/Bare-metal_server) or a [virtual machine](https://en.wikipedia.org/wiki/Virtual_machine). The instance gets the whole operating system, CPU, memory, disk, and network to itself. You buy strong isolation and simple operations per host, and pay for it with lower utilization and slower provisioning than packing several services together.

## Also known as

Single Service Instance per Host. When the hosts are virtual machines built from a per-service image, Chris Richardson calls the variant Service Instance per VM.

## Intent

Isolate every service instance from all others at the host level, so that one service's resource consumption, library versions, configuration, and crashes cannot affect another.

## Problem

A payments company runs its services on a pool of large shared servers. The Fraud Scoring service, the Ledger service, and the Statement Generator all run side by side on each machine. At the end of every month, Statement Generator renders millions of PDFs and saturates the CPUs; fraud scoring latency doubles and transactions start timing out. A week later, an operating system patch needed by Ledger's database driver breaks a native library Fraud Scoring depends on. Then a memory leak in Statement Generator triggers the kernel's out-of-memory killer, which picks the Ledger process.

Each incident has a different root cause, and all share one: unrelated services compete for the same host. You cannot reason about one service's capacity, dependencies, or failure modes without knowing what else happens to be scheduled beside it. This is the [Noisy Neighbor](../noisy-neighbor/) problem at its most direct.

## Context and forces

- **Services differ in resource profiles.** CPU-bound batch work and latency-sensitive request handling interfere badly when co-located.
- **Dependencies conflict.** Different services may need different runtime versions, operating system packages, or kernel settings.
- **Failures should stay contained.** A crash, leak, or compromise in one service should not reach another.
- **Utilization costs money.** Dedicated hosts are frequently underused, especially for small services.
- **Provisioning speed matters.** Starting a virtual machine takes tens of seconds to minutes; scaling and deployments are slower than with lighter units.
- **Operations should be simple.** One service per host means monitoring, capacity planning, and debugging map one to one onto machines.

## Solution

Give every service instance its own host. Build a host image per service version (often a virtual machine image with the service, its runtime, and its configuration agents baked in), launch one host per instance, and scale by adding or removing hosts. A load balancer spreads traffic across the hosts of a service.

The participants are:

- **Service host**: a physical server or virtual machine running exactly one service instance and its supporting agents (log shipper, metrics agent).
- **Host image**: a [machine image](https://en.wikipedia.org/wiki/Virtual_machine_image) containing the operating system, runtime, and service build. Building a new image for each release and replacing hosts rather than patching them is [Immutable Infrastructure](../immutable-infrastructure/).
- **Scaling group**: the set of hosts for one service, sized by an autoscaling policy.
- **Load balancer**: routes requests to healthy hosts, using the service's health endpoint.

Because the instance owns the host, the service can size itself to the machine: worker count from the number of CPUs, heap and cache sizes from total memory, and so on. That is the main application-side consequence of this pattern.

## Structure

```mermaid
flowchart TB
    lb[Load balancer]
    subgraph fraud["Fraud Scoring scaling group"]
        h1["VM 1: fraud-scoring v42"]
        h2["VM 2: fraud-scoring v42"]
    end
    subgraph ledger["Ledger scaling group"]
        h3["VM 3: ledger v17"]
        h4["VM 4: ledger v17"]
    end
    img1[(Image: fraud-scoring v42)] -.launches.-> h1
    img1 -.launches.-> h2
    img2[(Image: ledger v17)] -.launches.-> h3
    img2 -.launches.-> h4
    lb --> h1
    lb --> h2
    lb --> h3
    lb --> h4
```

Each service has its own image and its own group of hosts. A release builds a new image and rolls hosts over to it. No host ever runs two services, so capacity and failures are per service by construction.

## Example

The application-side code for this pattern is about owning the machine. The bootstrap below runs the Fraud Scoring service on a dedicated virtual machine. It forks one worker per available CPU with Node's `cluster` module, sizes an in-memory model cache from host memory, exposes a health endpoint for the load balancer, and drains cleanly when the autoscaling group terminates the host.

```typescript
import cluster from "node:cluster";
import { availableParallelism, totalmem, hostname } from "node:os";
import { createServer } from "node:http";

const PORT = Number(process.env.PORT ?? 8080);
const DRAIN_MS = 25_000; // shorter than the scaling group's termination timeout

interface Transaction { id: string; amountCents: number; merchantCategory: string; country: string }
interface FraudModel { score(txn: Transaction): number }

class ModelCache {
  private models = new Map<string, { model: FraudModel; bytes: number }>();
  private used = 0;
  constructor(private readonly budgetBytes: number) {}

  async get(category: string): Promise<FraudModel> {
    const hit = this.models.get(category);
    if (hit) {
      this.models.delete(category); // refresh recency
      this.models.set(category, hit);
      return hit.model;
    }
    const loaded = await loadModel(category);
    while (this.used + loaded.bytes > this.budgetBytes && this.models.size > 0) {
      const [oldest, entry] = this.models.entries().next().value as [string, { bytes: number }];
      this.models.delete(oldest);
      this.used -= entry.bytes;
    }
    this.models.set(category, loaded);
    this.used += loaded.bytes;
    return loaded.model;
  }
}

declare function loadModel(category: string): Promise<{ model: FraudModel; bytes: number }>;

if (cluster.isPrimary) {
  // We own the host: use every CPU, leave one for agents on larger machines.
  const cpus = availableParallelism();
  const workers = cpus > 4 ? cpus - 1 : cpus;
  console.log(JSON.stringify({ msg: "starting", host: hostname(), workers }));
  for (let i = 0; i < workers; i++) cluster.fork({ WORKER_COUNT: String(workers) });

  let stopping = false;
  cluster.on("exit", (worker, code) => {
    if (!stopping) {
      console.error(JSON.stringify({ msg: "worker died, replacing", pid: worker.process.pid, code }));
      cluster.fork({ WORKER_COUNT: String(workers) });
    }
  });

  process.on("SIGTERM", () => {
    stopping = true;
    for (const worker of Object.values(cluster.workers ?? {})) worker?.send("drain");
    setTimeout(() => process.exit(0), DRAIN_MS).unref();
  });
} else {
  // Give each worker an equal share of roughly half the host's memory for model caching.
  const workerCount = Number(process.env.WORKER_COUNT ?? availableParallelism());
  const cacheBudgetBytes = Math.floor((totalmem() * 0.5) / workerCount);
  const modelCache = new ModelCache(cacheBudgetBytes);
  let draining = false;

  const server = createServer(async (req, res) => {
    if (req.url === "/health") {
      res.writeHead(draining ? 503 : 200).end(draining ? "draining" : "ok");
      return;
    }
    if (req.method === "POST" && req.url === "/score") {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk as Buffer);
      const txn = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Transaction;
      const model = await modelCache.get(txn.merchantCategory);
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ score: model.score(txn) }));
      return;
    }
    res.writeHead(404).end();
  });
  server.listen(PORT); // workers share the port through the primary

  const drain = () => {
    if (draining) return;
    draining = true; // health check fails, load balancer stops sending traffic
    server.close(() => process.exit(0));
    server.closeIdleConnections();
  };
  process.on("message", (msg) => { if (msg === "drain") drain(); });
  process.on("SIGTERM", drain); // some supervisors signal every process in the group
}
```

None of these sizing decisions would be safe on a shared host: three services each assuming they may use half the memory is how the out-of-memory killer gets involved. On a dedicated host, they are simply good use of what you paid for.

The infrastructure side lives outside TypeScript. A pipeline uses a tool such as HashiCorp Packer to bake a machine image containing the operating system, Node.js, the built service, and the log and metrics agents. A deployment creates a new launch configuration pointing at the new image and replaces hosts in the scaling group gradually, with the load balancer's health check gating each step.

## When to use

- Services have very different or very heavy resource profiles that interfere when co-located.
- You need strong isolation for security or compliance, for example separating cardholder data processing from everything else.
- A service needs host-level customization: kernel parameters, special hardware such as GPUs, or a particular operating system.
- You have few, relatively large services, so the utilization loss is small.
- You do not yet run a container platform and want a simple, well-understood deployment model on virtual machines.

## When to not use

- You run many small services. Dedicating a virtual machine to each wastes money; [Service per Container](../service-per-container/) packs them far more densely while still isolating them.
- You need to scale out in seconds. Virtual machine boot times make bursts expensive to absorb.
- Your workload is spiky and event-driven. [Serverless Architecture](../serverless-architecture/) may fit better.
- Cost dominates and services are lightweight. [Compute Resource Consolidation](../compute-resource-consolidation/) deliberately goes the other way.
- Your organization lacks image-building and fleet automation. Hand-managed dedicated hosts quickly become snowflakes.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Strongest practical isolation between services | Low utilization; many hosts sit mostly idle |
| No dependency or kernel conflicts between services | Slow to provision, deploy, and scale compared with containers |
| Capacity planning and monitoring map directly to hosts | More hosts to patch, monitor, and pay for |
| Services can tune themselves to the whole machine | Per-service images can be large and slow to build |
| Simple mental model for operations and debugging | Small services waste most of their minimum host size |

The central tension is isolation against efficiency. Every service gets a whole machine, which removes an entire category of interference and makes each instance's behavior predictable. The price is idle capacity and slower operations. That trade was easy in the era before containers matured; today, containers give most of the isolation at a fraction of the overhead, so dedicated hosts are best kept for services whose isolation, hardware, or tuning needs justify them.

## Implementation notes

- **Bake, do not configure.** Build an image per release and replace hosts, as described by Kief Morris's Immutable Server and Martin Fowler's Phoenix Server notes. Configuration drift between "identical" hosts is the classic failure.
- **Choose the smallest host that fits**, and revisit sizes as instance families change; underused hosts are the pattern's main cost.
- **Size the application to the host deliberately.** Read CPU count and memory at startup rather than hardcoding them, so that a host size change does not require a code change.
- **Drain before termination.** Make the health check fail first, then stop accepting connections, then exit, all within the scaling group's termination timeout.
- **Combine with a [Bulkhead](../bulkhead/) mindset.** Separate scaling groups per service, and possibly per availability zone, keep failures local.
- **Lightweight virtual machines** such as Firecracker microVMs narrow the gap with containers in boot time and density while keeping hardware-virtualization isolation.

## Known uses

- Netflix ran services on Amazon EC2 with one application per Amazon Machine Image, baking images with its open-source Aminator tool.
- AWS Lambda runs functions inside Firecracker microVMs, a lightweight form of dedicated virtual host per workload.
- Many regulated systems, such as payment processing environments, keep sensitive services on dedicated hosts to simplify audits.

## Related patterns

- [Service per Container](../service-per-container/): the lighter alternative; isolation through containers on shared hosts instead of separate machines.
- [Immutable Infrastructure](../immutable-infrastructure/): build a new image per release and replace hosts, the usual way to run this pattern well.
- [Noisy Neighbor](../noisy-neighbor/): the problem dedicated hosts eliminate.
- [Bulkhead](../bulkhead/): the general principle of isolating resources so one failure cannot sink everything.
- [Compute Resource Consolidation](../compute-resource-consolidation/): the opposite trade, packing work onto fewer hosts to save cost.
- [Serverless Architecture](../serverless-architecture/): hands host management to the platform entirely.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): lets the load balancer and scaling group judge each host.

## References and further reading

- Chris Richardson, "Pattern: Single Service Instance per Host", microservices.io. <https://microservices.io/patterns/deployment/single-service-per-host.html>
- Chris Richardson, "Pattern: Service Instance per VM", microservices.io. <https://microservices.io/patterns/deployment/service-per-vm.html>
- Chris Richardson, "Pattern: Multiple service instances per host", microservices.io. <https://microservices.io/patterns/deployment/multiple-services-per-host.html>
- Chris Richardson, *Microservices Patterns: With examples in Java*, Manning, 2018, chapter 12, "Deploying microservices". <https://www.manning.com/books/microservices-patterns>
- Kief Morris, "ImmutableServer", martinfowler.com, 2013. <https://martinfowler.com/bliki/ImmutableServer.html>
- Martin Fowler, "PhoenixServer", martinfowler.com, 2012. <https://martinfowler.com/bliki/PhoenixServer.html>
- Alexandru Agache and others, "Firecracker: Lightweight Virtualization for Serverless Applications", NSDI 2020. <https://www.usenix.org/conference/nsdi20/presentation/agache>
- Netflix, Aminator. <https://github.com/Netflix/aminator>
- HashiCorp, Packer documentation. <https://developer.hashicorp.com/packer>
