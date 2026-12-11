---
title: Rolling Deployment
slug: rolling-deployment
category: devops
kind: pattern
summary: Replace the instances of a service with the new version a few at a time, keeping the service up throughout, and stop the rollout as soon as new instances fail their health checks.
aliases:
  - Rolling Update
  - Rolling Upgrade
tags:
  - deployment
  - release-engineering
  - zero-downtime
  - kubernetes
related:
  - blue-green-deployment
  - canary-release
  - health-endpoint-monitoring
  - immutable-infrastructure
  - autoscaling
  - deployment-pipeline
  - phoenix-server
  - feature-toggle
---

# Rolling Deployment

## Summary

A rolling deployment upgrades a fleet of identical instances in small batches: take a few out of the load balancer, replace them with the new version, wait until they are healthy, put them back, and move on to the next batch. The service stays available the whole time with little or no extra capacity. It is the default update strategy in Kubernetes and most cloud instance groups, which is why many teams use it without ever choosing it.

## Also known as

Rolling Update (the Kubernetes term), Rolling Upgrade. Not to be confused with a [rolling release](https://en.wikipedia.org/wiki/Rolling_release), a software distribution model in which an operating system receives continuous updates instead of versioned releases.

## Intent

Deploy a new version without downtime and without a second full environment, by keeping most capacity in service while a bounded number of instances is being replaced, and halt automatically if new instances do not become healthy.

## Problem

A ticketing company runs its booking API on 40 instances behind a load balancer. Deploys used to happen by stopping all instances, installing the new build, and starting them again: a five-minute outage that the team scheduled for 3 a.m. on Wednesdays. As the business grew into other time zones, there was no quiet hour left. The team looked at [Blue-Green Deployment](../blue-green-deployment/), but doubling 40 instances for each release, several times a day, was more than the budget allowed, and the platform they ran on already knew how to replace instances one batch at a time.

There is also a subtler problem. When the old deploy script broke halfway (a bad configuration value, a missing environment variable), it left every instance stopped. What the team wanted was a process that tried the new version on a few instances, noticed when they failed to start, and stopped there, with 36 old instances still serving bookings.

## Context and forces

- **Availability must be continuous.** There is no maintenance window.
- **Spare capacity is limited.** You can afford a few extra instances during a deploy, not a whole second fleet.
- **Mixed versions are unavoidable.** For the duration of the rollout, old and new instances serve traffic side by side, so they must be compatible with each other, with clients, and with shared data.
- **In-flight work matters.** An instance being removed may be in the middle of requests, long polls, or background jobs.
- **Failures should stop the rollout early.** A new version that crashes on start should never replace the whole fleet.
- **Rollback is another rollout.** Going back means rolling the old version over the new one, which takes as long as the original deploy.

## Solution

Treat the fleet as a set of interchangeable instances behind a load balancer and replace it incrementally. Two parameters shape the rollout:

- **Max unavailable**: how many instances may be out of service at once. Lower means more capacity during the deploy and a slower rollout.
- **Max surge**: how many extra instances may be created above the desired count. Surge lets you add new instances before removing old ones, keeping capacity at or above 100 percent, at the cost of a little extra infrastructure.

For each batch, the orchestrator starts new-version instances (or stops and upgrades old ones), waits for them to pass their readiness check, adds them to the load balancer, then drains and removes old instances. If new instances do not become ready within a deadline, the rollout pauses or reverses, leaving most of the fleet on the old version.

The participants are:

- **Fleet**: identical instances of the service.
- **Load balancer**: routes traffic only to instances that are registered and ready.
- **Orchestrator**: a Kubernetes Deployment controller, a cloud instance-group updater, or a pipeline script that walks the batches.
- **Readiness check**: tells the load balancer and orchestrator when an instance can take traffic (see [Health Endpoint Monitoring](../health-endpoint-monitoring/)).
- **Graceful shutdown**: lets a departing instance finish in-flight work before it exits.

Compared with its neighbors: [Blue-Green Deployment](../blue-green-deployment/) builds a complete second environment and switches all at once, so it needs more capacity but rolls back instantly. A [Canary Release](../canary-release/) holds a small share of traffic on the new version while it is judged against the old, so the pace is set by evidence. A rolling deployment's pace is set by instance health alone; it proves that the new version starts and answers readiness probes, not that it behaves correctly under load. Many teams add a pause after the first batch to turn a rolling update into a crude canary.

## Structure

```mermaid
flowchart TB
    LB[Load balancer] --> O1[v1]
    LB --> O2[v1]
    LB --> O3[v1]
    LB --> N1[v2 ready]
    N2[v2 starting] -. readiness pending .-> LB
    O4[v1 draining] -. deregistered .-> LB
    Orchestrator[Orchestrator] -- start next batch --> N2
    Orchestrator -- drain and stop --> O4
```

The diagram freezes one moment mid-rollout. Three old instances and one new one serve traffic. Another new instance is starting and will join the load balancer once it reports ready. An old instance has been deregistered and is finishing its in-flight requests before it stops. The orchestrator repeats this until no old instances remain, and stops if a new instance never becomes ready.

## Example

Most of a rolling deployment is configured in the platform: in Kubernetes, a Deployment with `strategy.type: RollingUpdate`, `maxSurge: 25%`, `maxUnavailable: 0`, a readiness probe, `minReadySeconds`, and `progressDeadlineSeconds`. What the platform cannot do is make your application cooperate. The service below reports readiness honestly and shuts down gracefully, which is what turns a rolling update from "mostly fine" into zero dropped requests.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

type Phase = "starting" | "ready" | "draining";
let phase: Phase = "starting";
let inFlight = 0;

async function initialize(): Promise<void> {
  await connectToDatabase();
  await loadVenueSeatMaps(); // large cache; serving before this is loaded means slow requests
  phase = "ready";
}

const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
  if (req.url === "/healthz/live") {
    res.writeHead(200).end("ok"); // process is alive; do not restart it
    return;
  }
  if (req.url === "/healthz/ready") {
    res.writeHead(phase === "ready" ? 200 : 503).end(phase);
    return;
  }
  inFlight++;
  try {
    await handleBookingRequest(req, res);
  } finally {
    inFlight--;
  }
});

server.keepAliveTimeout = 5_000;

async function shutdown(): Promise<void> {
  phase = "draining"; // readiness now fails, so the load balancer stops sending new requests
  // Endpoint removal propagates asynchronously; keep serving while it does.
  await new Promise((resolve) => setTimeout(resolve, 10_000));
  server.close(); // stop accepting connections
  server.closeIdleConnections();
  const deadline = Date.now() + 20_000;
  while (inFlight > 0 && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  await closeDatabase();
  process.exit(inFlight === 0 ? 0 : 1);
}

process.once("SIGTERM", () => void shutdown());
server.listen(8080, () => void initialize());

declare function connectToDatabase(): Promise<void>;
declare function closeDatabase(): Promise<void>;
declare function loadVenueSeatMaps(): Promise<void>;
declare function handleBookingRequest(req: IncomingMessage, res: ServerResponse): Promise<void>;
```

The 10-second wait before closing is deliberate. When Kubernetes terminates a pod, it sends `SIGTERM` and removes the pod from Service endpoints at roughly the same time, but the removal takes a moment to reach every load balancer and proxy. An instance that stops accepting connections immediately drops the requests that were already on their way.

Where no platform does the rolling for you, for example a fleet of virtual machines, the orchestrator is a short program. This one replaces instances in batches, never drops below the minimum healthy count, and halts on the first batch that fails.

```typescript
interface Instance { id: string; version: string }

interface Fleet {
  list(): Promise<Instance[]>;
  launch(version: string, count: number): Promise<Instance[]>;
  terminate(id: string): Promise<void>;
}

interface LoadBalancer {
  register(id: string): Promise<void>;
  deregister(id: string, drainSeconds: number): Promise<void>; // resolves after draining
}

interface RolloutOptions {
  version: string;
  batchSize: number;          // acts as max surge: new instances launched before old ones go
  readyTimeoutMs: number;
  drainSeconds: number;
  pauseAfterFirstBatchMs: number;
  isReady: (instance: Instance) => Promise<boolean>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitUntilReady(instances: Instance[], opts: RolloutOptions): Promise<boolean> {
  const deadline = Date.now() + opts.readyTimeoutMs;
  while (Date.now() < deadline) {
    const states = await Promise.all(instances.map(opts.isReady));
    if (states.every(Boolean)) return true;
    await sleep(2_000);
  }
  return false;
}

export async function rollingDeploy(fleet: Fleet, lb: LoadBalancer, opts: RolloutOptions): Promise<void> {
  const old = (await fleet.list()).filter((i) => i.version !== opts.version);
  let batchNumber = 0;

  while (old.length > 0) {
    const batch = old.splice(0, opts.batchSize);
    const fresh = await fleet.launch(opts.version, batch.length);

    if (!(await waitUntilReady(fresh, opts))) {
      await Promise.all(fresh.map((i) => fleet.terminate(i.id)));
      throw new Error(`batch ${batchNumber + 1} never became ready; ${old.length + batch.length} old instances untouched`);
    }

    await Promise.all(fresh.map((i) => lb.register(i.id)));
    await Promise.all(batch.map((i) => lb.deregister(i.id, opts.drainSeconds)));
    await Promise.all(batch.map((i) => fleet.terminate(i.id)));

    batchNumber++;
    console.info(`batch ${batchNumber}: replaced ${batch.map((i) => i.id).join(", ")}`);
    if (batchNumber === 1 && opts.pauseAfterFirstBatchMs > 0) await sleep(opts.pauseAfterFirstBatchMs);
  }
}

// Usage
declare const vmFleet: Fleet;
declare const albTargets: LoadBalancer;

await rollingDeploy(vmFleet, albTargets, {
  version: "booking-api:7.3.0",
  batchSize: 4,
  readyTimeoutMs: 180_000,
  drainSeconds: 30,
  pauseAfterFirstBatchMs: 300_000, // five minutes to look at the first batch before continuing
  isReady: async (instance) => {
    const res = await fetch(`http://${instance.id}.internal:8080/healthz/ready`).catch(() => undefined);
    return res?.ok ?? false;
  },
});
```

Launching new instances before removing old ones means capacity never dips below 100 percent, at the price of `batchSize` extra instances during the deploy. Launching fresh instances rather than upgrading old ones in place follows [Immutable Infrastructure](../immutable-infrastructure/): no instance ever has a half-applied upgrade.

## When to use

- You run several identical, stateless instances behind a load balancer, and you want deploys with no downtime.
- You cannot afford a second full environment for every release.
- Old and new versions can safely serve traffic at the same time.
- Your platform already provides rolling updates, as Kubernetes Deployments and cloud instance groups do.
- The main risks you want to catch are startup failures: bad configuration, missing secrets, crash loops.

## When to not use

- When two versions cannot coexist, for example a breaking change to a shared database schema or a message format without a compatibility period. Use expand-and-contract changes first, or a [Blue-Green Deployment](../blue-green-deployment/) with a coordinated switch.
- When you need instant rollback. Reversing a rolling deployment is another full rollout.
- When you need to limit exposure based on measured behavior, not only on startup health. A [Canary Release](../canary-release/) judges the new version against the old before widening.
- For a single instance, or a handful, where any batch is a large share of capacity.
- For stateful members of a cluster (database replicas, consensus nodes) without a procedure that respects quorum and data replication. These need an ordered, cluster-aware upgrade.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No downtime with little or no extra capacity | Old and new versions serve traffic together for the whole rollout |
| Built into common platforms; often zero setup | Rollback is slow: another rolling deployment in reverse |
| Halts automatically when new instances fail readiness | Readiness checks catch startup failures, not subtle behavioral regressions |
| Batch size tunes speed against risk | Users may bounce between versions mid-session |
| Works naturally with immutable instances and autoscaling | Long rollouts on large fleets; slow startups multiply |

The central tension is between economy and control. A rolling deployment is the cheapest way to deploy without downtime, but the cheapness comes from reusing the production fleet as the staging ground, which means mixed versions, slow rollback, and a health signal that knows only whether instances start. Accept it for routine changes to stateless services, and add a pause-and-verify step after the first batch, or move to a canary, when releases carry more risk.

## Implementation notes

- **Make readiness honest.** An instance should report ready only after caches are warm and connections are open. Do not make readiness depend on downstream services; one slow dependency would then stall every rollout and remove healthy instances from service.
- **Separate liveness from readiness.** Liveness answers "should this process be restarted?"; readiness answers "should it get traffic?". Confusing them causes restart loops during slow startups.
- **Set a progress deadline.** In Kubernetes, `progressDeadlineSeconds` marks a stuck rollout as failed so the pipeline can alert or undo it.
- **Use `maxUnavailable: 0` for tight capacity.** Combined with surge, it keeps full capacity throughout.
- **Respect disruption budgets.** A PodDisruptionBudget limits voluntary evictions, such as node drains, that happen during a rollout.
- **Plan for mixed versions.** Every API, schema, and message change must work with N and N-1 running together. Ship new fields as optional, read old and new formats, and remove old paths later (see [Feature Toggle](../feature-toggle/) for separating behavior changes from deploys).
- **Watch [autoscaling](../autoscaling/) during the rollout.** A scale-out event mid-deploy can launch instances of either version, depending on the platform; know which.

## Known uses

- Kubernetes Deployments use the RollingUpdate strategy by default, controlled by `maxSurge` and `maxUnavailable`.
- Google Cloud managed instance groups and AWS Auto Scaling instance refresh perform rolling replacements of virtual machines.
- AWS Elastic Beanstalk offers rolling and rolling-with-additional-batch deployment policies.
- AWS CodeDeploy's in-place deployments use configurations such as one-at-a-time and half-at-a-time.

## Related patterns

- [Blue-Green Deployment](../blue-green-deployment/): a full second environment and an instant switch, trading capacity for fast rollback.
- [Canary Release](../canary-release/): exposes a measured share of traffic and promotes based on metric comparison.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): provides the readiness signal that paces the rollout.
- [Immutable Infrastructure](../immutable-infrastructure/): replace instances instead of upgrading them in place.
- [Phoenix Server](../phoenix-server/): regularly rebuilding servers from scratch, which rolling replacement makes routine.
- [Autoscaling](../autoscaling/): shares the same instance-group machinery and interacts with rollouts.
- [Deployment Pipeline](../deployment-pipeline/): triggers and monitors the rollout.
- [Feature Toggle](../feature-toggle/): decouples behavior changes from the rollout so mixed versions behave consistently.

## References and further reading

- Kubernetes documentation, "Deployments", including rolling update strategy, `maxSurge`, and `maxUnavailable`. <https://kubernetes.io/docs/concepts/workloads/controllers/deployment/>
- Kubernetes documentation, "Performing a Rolling Update". <https://kubernetes.io/docs/tutorials/kubernetes-basics/update/update-intro/>
- Kubernetes documentation, "Configure Liveness, Readiness and Startup Probes". <https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>
- Kubernetes documentation, "Disruptions". <https://kubernetes.io/docs/concepts/workloads/pods/disruptions/>
- Google Cloud documentation, "Automatically apply VM configuration updates in a MIG". <https://cloud.google.com/compute/docs/instance-groups/rolling-out-updates-to-managed-instance-groups>
- AWS Elastic Beanstalk documentation, "Deployment policies and settings". <https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/using-features.rolling-version-deploy.html>
- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Kief Morris, *Infrastructure as Code*, 2nd edition, O'Reilly, 2020. Covers replacing servers and zero-downtime change patterns.
