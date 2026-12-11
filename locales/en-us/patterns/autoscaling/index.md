---
title: Autoscaling
slug: autoscaling
category: cloud
kind: pattern
summary: Add and remove compute capacity automatically in response to measured or predicted demand, within limits you set, so the system stays responsive without paying for idle peak capacity.
aliases:
  - Auto Scaling
  - Elastic Scaling
tags:
  - cloud
  - scalability
  - elasticity
  - cost
  - operations
related:
  - queue-based-load-leveling
  - load-shedding
  - throttling
  - static-stability
  - health-endpoint-monitoring
  - compute-resource-consolidation
  - deployment-stamps
  - twelve-factor-app
---

# Autoscaling

## Summary

[Autoscaling](https://en.wikipedia.org/wiki/Autoscaling) is a control loop that watches a signal such as CPU utilization, request rate, or queue depth, compares it with a target, and changes the number (or size) of instances running your workload. Done well, it keeps latency flat as demand rises and returns capacity when demand falls. Done carelessly, it oscillates, reacts too late, scales a bottleneck that is somewhere else, or quietly runs up the bill.

## Also known as

Auto Scaling, elastic scaling, elasticity. Horizontal autoscaling (adding instances) is also called scaling out and in; vertical autoscaling (bigger instances) is scaling up and down.

## Intent

Match provisioned capacity to demand continuously and automatically, so the system meets its performance objectives at the lowest reasonable cost and without humans watching dashboards.

## Problem

A ticketing company runs a fleet of order-processing workers that read from a queue. Most of the day, 4 workers keep up with about 50 orders per second. When a popular concert goes on sale, demand jumps to 2,000 orders per second within a minute and stays there for 20 minutes. Then it collapses.

The team first sized for the peak: 160 workers around the clock. They were idle more than 95 percent of the time, and the bill showed it. Next they sized for the average and had an engineer scale up manually before announced sales. That worked until a sale was moved forward by an hour and nobody was told; the queue backed up to 900,000 messages, orders took 40 minutes to confirm, and customers bought duplicate tickets after refreshing.

What they need is capacity that follows demand within a minute or two, that never drops below a safe floor, and that never grows past what the database behind the workers can take.

## Context and forces

- **Demand varies.** Daily cycles, weekly cycles, launches, campaigns, and incidents all change load, sometimes predictably and sometimes not.
- **Capacity takes time to arrive.** A new virtual machine may take minutes; a container on an existing node, seconds; a cold serverless function, under a second plus initialization. See [cold start](https://en.wikipedia.org/wiki/Cold_start_(computing)).
- **Metrics lag.** Utilization is averaged over a window, and by the time it is high, users are already waiting.
- **Over-provisioning costs money; under-provisioning costs users.** The right balance depends on your service level objectives.
- **Oscillation is easy.** A loop that reacts too eagerly adds capacity, sees utilization drop, removes it, and starts over.
- **Downstream limits do not scale.** A database, license server, or third-party API quota caps what extra instances can achieve.
- **Instances must be disposable.** Scaling in kills instances, so they must not hold state that matters.

## Solution

Run the workload as a pool of identical, stateless instances behind a load balancer or a shared queue. Pick a metric that tracks the load each instance experiences, set a target value for it, and let a controller adjust the instance count to keep the metric near the target. Bound the count with a minimum (for availability and baseline traffic) and a maximum (for cost and downstream protection). Scale out quickly and scale in slowly. Add scheduled or predictive scaling for demand you can see coming.

Participants:

- **Workload instances**: stateless, start quickly, report readiness, and shut down gracefully.
- **Metrics source**: emits the signal, such as CPU, requests per second per instance, queue backlog per instance, or a custom business metric.
- **Autoscaler (controller)**: computes desired capacity from the metric, the target, the bounds, and the recent history.
- **Capacity provider**: actually creates and destroys instances (a cloud scaling group, a container orchestrator, a serverless platform).
- **Load distributor**: a load balancer or queue that spreads work over whatever instances exist.

Common policies:

- **Target tracking**: keep a metric at a target, for example 60 percent CPU. The usual default.
- **Step scaling**: add or remove fixed amounts when thresholds are crossed.
- **Scheduled scaling**: raise the floor before known events.
- **Predictive scaling**: forecast demand from history and provision ahead of it.

## Structure

```mermaid
flowchart LR
    Users[Clients] --> Q[Queue or load balancer]
    Q --> I1[Instance]
    Q --> I2[Instance]
    Q --> I3[Instance]
    I1 & I2 & I3 -->|metrics| M[Metrics source]
    Q -->|backlog| M
    M --> A[Autoscaler]
    A -->|desired count, within min and max| P[Capacity provider]
    P -->|create or drain instances| Q
```

The autoscaler is a feedback loop in the sense of [control theory](https://en.wikipedia.org/wiki/Control_theory). It reads the metric, computes desired capacity, and asks the capacity provider to converge. New instances register with the load distributor only after their readiness check passes. Instances chosen for removal are drained first, finishing in-flight work before they stop. The loop repeats every 15 to 60 seconds, with stabilization rules so that one noisy sample does not move the fleet.

## Example

Most teams use a platform autoscaler rather than writing one, but the logic is worth seeing because you still choose the metric, the target, and the bounds. This TypeScript controller sizes a pool of queue workers by backlog per worker, the metric that best tracks queue-driven load. It uses the proportional rule that Kubernetes' Horizontal Pod Autoscaler documents (desired equals current times observed over target), scales out immediately, and scales in only to the highest recommendation seen during a stabilization window.

```typescript
export interface ScalingPolicy {
  minWorkers: number;
  maxWorkers: number;          // set from what the database can sustain, not from the budget alone
  targetBacklogPerWorker: number;
  tolerance: number;           // ignore changes within this ratio, for example 0.1
  maxScaleOutStep: number;     // at most this many new workers per decision
  scaleInWindowMs: number;     // remember recommendations this long before shrinking
}

export interface PoolMetrics {
  readyWorkers: number;
  queueBacklog: number;
}

export class BacklogAutoscaler {
  private recommendations: { at: number; desired: number }[] = [];

  constructor(private readonly policy: ScalingPolicy, private readonly now: () => number = Date.now) {}

  decide(metrics: PoolMetrics): number {
    const { minWorkers, maxWorkers, targetBacklogPerWorker, tolerance, maxScaleOutStep } = this.policy;
    const current = Math.max(metrics.readyWorkers, 1);
    const perWorker = metrics.queueBacklog / current;
    const ratio = perWorker / targetBacklogPerWorker;

    let raw = Math.abs(ratio - 1) <= tolerance ? metrics.readyWorkers : Math.ceil(current * ratio);
    raw = Math.min(raw, metrics.readyWorkers + maxScaleOutStep);
    const desired = clamp(raw, minWorkers, maxWorkers);

    const t = this.now();
    this.recommendations.push({ at: t, desired });
    this.recommendations = this.recommendations.filter((r) => t - r.at <= this.policy.scaleInWindowMs);

    if (desired >= metrics.readyWorkers) return desired;           // scale out (or hold) right away
    return Math.max(...this.recommendations.map((r) => r.desired)); // scale in conservatively
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
```

The controller runs on a timer, reads metrics, and asks the platform for a new size. Errors in the loop leave capacity where it is; an autoscaler that fails should fail static.

```typescript
export interface WorkerPlatform {
  readyWorkerCount(): Promise<number>;
  setDesiredWorkers(count: number): Promise<void>;
}
export interface QueueStats {
  approximateBacklog(queue: string): Promise<number>;
}

export function startAutoscaling(platform: WorkerPlatform, stats: QueueStats, autoscaler: BacklogAutoscaler, intervalMs = 30_000) {
  let lastDesired: number | undefined;
  const tick = async () => {
    try {
      const [readyWorkers, queueBacklog] = await Promise.all([platform.readyWorkerCount(), stats.approximateBacklog("orders")]);
      const desired = autoscaler.decide({ readyWorkers, queueBacklog });
      if (desired !== lastDesired) {
        console.info(JSON.stringify({ event: "autoscale", readyWorkers, queueBacklog, desired }));
        await platform.setDesiredWorkers(desired);
        lastDesired = desired;
      }
    } catch (error) {
      console.error(JSON.stringify({ event: "autoscale-error", message: String(error) }));
    }
  };
  const handle = setInterval(() => void tick(), intervalMs);
  return () => clearInterval(handle);
}

const autoscaler = new BacklogAutoscaler({
  minWorkers: 4,
  maxWorkers: 120,
  targetBacklogPerWorker: 500,
  tolerance: 0.1,
  maxScaleOutStep: 40,
  scaleInWindowMs: 5 * 60_000,
});
```

The workers have their own part of the bargain: they must stop cleanly when scaled in. On `SIGTERM`, a worker stops taking new messages, finishes or releases the current one, and exits before the platform's grace period ends.

```typescript
export async function runWorker(receive: () => Promise<{ body: string; ack(): Promise<void>; release(): Promise<void> } | undefined>, handle: (body: string) => Promise<void>) {
  let stopping = false;
  process.once("SIGTERM", () => { stopping = true; });

  while (!stopping) {
    const message = await receive(); // long-polls, returns undefined after a few seconds of silence
    if (!message) continue;
    try {
      await handle(message.body);
      await message.ack();
    } catch {
      await message.release(); // another worker will pick it up
    }
  }
}
```

## When to use

- Load varies by a meaningful factor over hours or days, and paying for peak capacity all the time is wasteful.
- Spikes are unpredictable, and humans cannot react fast enough or reliably enough.
- The workload is stateless, or its state lives in a backing service, so instances can come and go.
- Work arrives through a queue, where backlog gives you a clean, leading signal.
- You run many services, and manual capacity management for each of them does not scale with your team.

## When to not use

- Load is flat and predictable; a fixed, well-chosen size is simpler and cheaper to reason about.
- The bottleneck is a shared dependency (a single database, a rate-limited partner API) that more instances would only hit harder.
- Instances hold important in-memory state or take many minutes to warm up, so new capacity arrives after the spike is over.
- Spikes last seconds; scaling cannot react in time, so absorb them with [Queue-Based Load Leveling](../queue-based-load-leveling/) or reject excess with [Load Shedding](../load-shedding/).
- You have hard cost ceilings and no reliable maximum; an autoscaler under attack or bug will spend whatever it is allowed to.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Pays for capacity roughly in proportion to demand | Reacts after the fact; spikes faster than startup time still hurt |
| Handles unplanned spikes without human action | Poor metrics or targets cause oscillation or chronic under-provisioning |
| Replaces failed instances as a side effect | Can amplify failures, scaling out a retry storm or a bad deploy |
| Frees teams from manual capacity planning for each service | Requires stateless, fast-starting, gracefully-stopping instances |
| Works with scheduled and predictive policies for known events | Downstream systems may not scale with you, moving the bottleneck |

The central tension is between responsiveness and stability. A loop that reacts to every movement keeps latency low but flaps, churns instances, and costs money in startup overhead. A loop with long windows and big tolerances is calm, but meets a spike late. The working compromise is asymmetric: scale out fast on a leading metric, scale in slowly after a stabilization window, and keep a floor high enough to absorb the first minutes of a spike while capacity arrives. The engineering choice is applying [hysteresis](https://en.wikipedia.org/wiki/Hysteresis) on purpose.

## Implementation notes

- **Pick a leading metric.** CPU is a fine default for compute-bound web servers. For queue consumers, use backlog per instance or estimated time to drain. For I/O-bound services, requests in flight per instance often beats CPU.
- **Set the maximum from downstream limits.** Work out how many instances the database connection pool, partner quotas, and licenses allow. Then protect those dependencies anyway with [Throttling](../throttling/) on your side.
- **Scaling is not overload protection.** While capacity arrives, you still need [Load Shedding](../load-shedding/) or [Rate Limiting](../rate-limiting/) to keep the instances you have healthy.
- **Make readiness honest.** Instances must pass [Health Endpoint Monitoring](../health-endpoint-monitoring/) readiness checks only once caches are warm and connections open, or the load balancer sends traffic to instances that cannot serve it.
- **Drain on scale-in.** Handle `SIGTERM`, deregister from the load balancer, finish in-flight work, and exit inside the grace period.
- **Do not depend on scaling during an outage.** If the control plane that launches instances is impaired, a design that needs new instances to survive will fail. [Static Stability](../static-stability/) argues for keeping enough capacity already running.
- **Scale the platform too.** Container autoscalers add pods; a cluster autoscaler adds nodes for them to land on. Tune both, because pod scaling stalls when nodes are full.
- **Watch for bad-deploy amplification.** A release that makes every request slower raises CPU and triggers scale-out of the broken version. Alert on scaling events next to deploy events.
- **Test with load.** Replay a production-shaped ramp in a staging environment and watch how long the system takes to reach steady state.

## Known uses

- Amazon EC2 Auto Scaling, with target tracking, step, scheduled, and predictive policies.
- Azure Virtual Machine Scale Sets and Azure Monitor autoscale; Azure App Service autoscale rules.
- Google Compute Engine managed instance group autoscaling.
- Kubernetes Horizontal Pod Autoscaler, Vertical Pod Autoscaler, and Cluster Autoscaler.
- KEDA (Kubernetes Event-driven Autoscaling), which scales on queue length and other event sources, including to zero.
- Serverless platforms such as AWS Lambda, Azure Functions, and Google Cloud Run, which scale per request or per event without explicit policies.

## Related patterns

- [Queue-Based Load Leveling](../queue-based-load-leveling/): buffers bursts so the autoscaler has time to react, and supplies the backlog signal.
- [Load Shedding](../load-shedding/): rejects excess work right now; autoscaling fixes capacity a few minutes from now. You need both.
- [Throttling](../throttling/): caps consumption within the current capacity, and protects downstream systems from a scaled-out fleet.
- [Static Stability](../static-stability/): keeps enough capacity provisioned that the system survives when scaling itself is unavailable.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): readiness and liveness checks decide when new instances take traffic and when failed ones are replaced.
- [Compute Resource Consolidation](../compute-resource-consolidation/): packs workloads densely, which interacts with how and what you scale.
- [Deployment Stamps](../deployment-stamps/): scales by adding whole copies of the system when a single deployment reaches its limits.
- [Twelve-Factor App](../twelve-factor-app/): its stateless processes and disposability factors are prerequisites for scaling in and out safely.

## References and further reading

- Microsoft, "Autoscaling", Azure Architecture Center best practices. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/auto-scaling>
- Kubernetes documentation, "Horizontal Pod Autoscaling". <https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/>
- Amazon Web Services, "Target tracking scaling policies for Amazon EC2 Auto Scaling", Amazon EC2 Auto Scaling User Guide. <https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scaling-target-tracking.html>
- Kubernetes, Cluster Autoscaler, kubernetes/autoscaler repository. <https://github.com/kubernetes/autoscaler/tree/master/cluster-autoscaler>
- KEDA, Kubernetes Event-driven Autoscaling. <https://keda.sh/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 21, "Handling Overload". <https://sre.google/sre-book/handling-overload/>
- Adam Wiggins, "The Twelve-Factor App", 2011. <https://12factor.net/>
- Wikipedia, "Autoscaling". <https://en.wikipedia.org/wiki/Autoscaling>
