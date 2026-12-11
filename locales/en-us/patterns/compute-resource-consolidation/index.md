---
title: Compute Resource Consolidation
slug: compute-resource-consolidation
category: cloud
kind: pattern
summary: Run several tasks or components in one compute unit when their resource, scaling, and lifecycle profiles fit together, to raise utilization and cut cost and operational overhead.
aliases:
  - Workload consolidation
  - Server consolidation
tags:
  - cost-optimization
  - deployment
  - scalability
  - operations
related:
  - bulkhead
  - autoscaling
  - multitenancy
  - single-service-per-host
  - service-per-container
  - sidecar
  - serverless-architecture
  - competing-consumers
---

# Compute Resource Consolidation

## Summary

Compute Resource Consolidation groups several tasks, services, or functions into a single compute unit (a virtual machine, a container, an app service plan, a function app, or a cluster) instead of giving each its own. You consolidate components whose resource usage, scaling needs, lifetime, and security requirements are compatible, so the shared unit is well utilized and there are fewer things to deploy, patch, and pay for.

## Also known as

Workload consolidation. In data-center operations, [server consolidation](https://en.wikipedia.org/wiki/Server_consolidation).

## Intent

Raise the utilization of provisioned compute, lower cost, and reduce the management burden of many small deployments, while keeping the components separate enough in code that they can be split apart again if their profiles diverge.

## Problem

A logistics company runs its back office on a public cloud. Over three years, every new background job got its own virtual machine, because that was the easy default: a job that imports carrier rate sheets every night, one that reconciles invoices hourly, one that sends delivery-delay emails, one that rebuilds a search index, one that purges expired quotes, and about fifteen more. Each runs on the smallest instance size that the team's base image supports. Monitoring shows most of them averaging 3 to 8 percent CPU and a few hundred megabytes of memory.

The monthly bill shows twenty instances, each with its own disk, public IP address, monitoring agent, and backup policy. Each needs operating system patches. Each has its own deployment pipeline. When the security team rolls out a new agent, it is twenty change requests. The work itself would fit comfortably on two or three machines.

The opposite extreme is just as bad: someone suggests putting everything, including the customer-facing API, onto those machines. Then the nightly index rebuild would starve the API of CPU every night at 2:00, exactly when the Asia-Pacific customers are busiest.

## Context and forces

- **Cost of idle capacity.** Cloud compute is billed by what you provision, not what you use. Many lightly loaded units waste money.
- **Operational overhead.** Every unit needs patching, monitoring, deployment, secrets, and network configuration.
- **Isolation.** Components sharing a unit share its failure modes: one memory leak or CPU spike can hurt the neighbors (the [noisy neighbor](https://en.wikipedia.org/wiki/Noisy_neighbor) problem).
- **Scaling granularity.** A consolidated unit scales as a whole. If one component needs ten instances and its neighbors need one, they will all get ten.
- **Lifecycle coupling.** Deploying or restarting the unit affects every component in it.
- **Security boundaries.** Components with different trust levels or data classifications may not be allowed to share a host or process.
- **Platform granularity.** Serverless and container platforms already pack workloads densely, which changes where consolidation pays off.

## Solution

Group components by compatibility, then place each group in one compute unit. Microsoft's guidance frames the decision around a few questions, which are a good checklist:

- **Scalability profile.** Do the components scale on the same signal and at similar ratios?
- **Lifetime.** Are they all long-running, or all short-lived jobs? A long-running service and a burst job have different hosting needs.
- **Resource profile.** Are they CPU-bound, memory-bound, or I/O-bound, and do their peaks coincide? Components whose peaks are at different times consolidate well.
- **Release cadence.** Can they be deployed together without slowing a team down?
- **Security and compliance.** Can they share a trust boundary, network rules, and identity?

The participants are:

- **Compute unit**: the hosting boundary that you pay for and scale: a virtual machine, a container, a pod, a function app, an App Service plan.
- **Consolidated components**: tasks or services that now share the unit. They stay separate modules in code with separate entry points.
- **Host process or runtime**: starts the components, gives each its share of resources, isolates failures, and shuts them down cleanly.
- **Resource governance**: limits per component (concurrency caps, memory or CPU requests and limits) so one component cannot starve the others.

Consolidation happens at several levels. You can run several processes or containers on one virtual machine, several pods on one node (which Kubernetes does through bin packing), several functions in one function app, several web apps on one App Service plan, or several job types inside one worker process. The finer the sharing, the higher the density and the weaker the isolation.

## Structure

```mermaid
flowchart LR
    subgraph Before["Before: one unit per task"]
        VM1["VM: rate import"]
        VM2["VM: invoice reconcile"]
        VM3["VM: delay emails"]
        VM4["VM: quote purge"]
        VM5["VM: public API"]
    end
    subgraph After["After: grouped by profile"]
        subgraph W["Worker unit (batch, I/O-bound)"]
            T1["rate import"]
            T2["invoice reconcile"]
            T3["delay emails"]
            T4["quote purge"]
        end
        API["API unit (latency-sensitive, scales on requests)"]
    end
    Before --> After
```

Four background tasks with similar profiles (low steady load, I/O-bound, tolerant of delay, same team, same trust level) move into one worker unit with per-task limits. The public API stays separate because it scales on a different signal and is latency sensitive. Consolidation is a grouping decision, not a "put everything together" decision.

## Example

The application side of consolidation is a host that runs several independent jobs in one process. Each job keeps its own schedule, its own concurrency budget, and its own error boundary, so a failing job does not take down its neighbors. The second listing shows how a team might decide which components belong together.

```typescript
interface JobContext {
  signal: AbortSignal;
  log: (message: string) => void;
}

interface ConsolidatedJob {
  name: string;
  intervalMs: number;
  maxConcurrent: number; // the job's share of the unit
  timeoutMs: number;
  run(ctx: JobContext): Promise<void>;
}

class WorkerHost {
  private readonly inFlight = new Map<string, number>();
  private readonly timers: ReturnType<typeof setInterval>[] = [];
  private readonly shutdown = new AbortController();
  private readonly running = new Set<Promise<void>>();

  constructor(private readonly jobs: ConsolidatedJob[]) {}

  start(): void {
    for (const job of this.jobs) {
      this.inFlight.set(job.name, 0);
      this.timers.push(setInterval(() => this.trigger(job), job.intervalMs));
    }
  }

  private trigger(job: ConsolidatedJob): void {
    if (this.shutdown.signal.aborted) return;
    const active = this.inFlight.get(job.name) ?? 0;
    if (active >= job.maxConcurrent) return; // skip this tick rather than pile up

    this.inFlight.set(job.name, active + 1);
    const signal = AbortSignal.any([this.shutdown.signal, AbortSignal.timeout(job.timeoutMs)]);
    const log = (message: string) => console.log(JSON.stringify({ job: job.name, message }));

    const execution = job
      .run({ signal, log })
      .catch((error: unknown) => log(`failed: ${(error as Error).message}`)) // error boundary per job
      .finally(() => {
        this.inFlight.set(job.name, (this.inFlight.get(job.name) ?? 1) - 1);
        this.running.delete(execution);
      });
    this.running.add(execution);
  }

  async stop(): Promise<void> {
    this.timers.forEach(clearInterval);
    this.shutdown.abort();
    await Promise.allSettled([...this.running]);
  }
}

declare function importCarrierRates(signal: AbortSignal): Promise<number>;
declare function reconcileInvoices(signal: AbortSignal): Promise<number>;
declare function sendDelayNotifications(signal: AbortSignal): Promise<number>;

const host = new WorkerHost([
  {
    name: "carrier-rate-import",
    intervalMs: 60 * 60_000,
    maxConcurrent: 1,
    timeoutMs: 20 * 60_000,
    run: async ({ signal, log }) => log(`imported ${await importCarrierRates(signal)} rates`),
  },
  {
    name: "invoice-reconciliation",
    intervalMs: 15 * 60_000,
    maxConcurrent: 1,
    timeoutMs: 10 * 60_000,
    run: async ({ signal, log }) => log(`reconciled ${await reconcileInvoices(signal)} invoices`),
  },
  {
    name: "delay-notifications",
    intervalMs: 60_000,
    maxConcurrent: 2,
    timeoutMs: 50_000,
    run: async ({ signal, log }) => log(`sent ${await sendDelayNotifications(signal)} emails`),
  },
]);

host.start();
for (const sig of ["SIGTERM", "SIGINT"] as const) {
  process.once(sig, () => void host.stop().then(() => process.exit(0)));
}
```

Deciding what to consolidate is worth writing down as code too, because the criteria then get reviewed like any other change. This planner groups components that share a security zone and scaling signal, then packs them into units with first-fit decreasing, a classic heuristic for the [bin packing problem](https://en.wikipedia.org/wiki/Bin_packing_problem).

```typescript
interface ComponentProfile {
  name: string;
  cpuMillicores: number; // sustained peak
  memoryMiB: number;
  scalingSignal: "requests" | "queue-depth" | "schedule";
  securityZone: "public" | "internal" | "restricted";
  latencySensitive: boolean;
}

interface UnitCapacity { cpuMillicores: number; memoryMiB: number; headroom: number }

function planConsolidation(components: ComponentProfile[], capacity: UnitCapacity): string[][] {
  const usableCpu = capacity.cpuMillicores * (1 - capacity.headroom);
  const usableMem = capacity.memoryMiB * (1 - capacity.headroom);
  const groups = new Map<string, ComponentProfile[]>();

  for (const c of components) {
    // Latency-sensitive components get their own group so batch work cannot crowd them.
    const key = c.latencySensitive ? `solo:${c.name}` : `${c.securityZone}/${c.scalingSignal}`;
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }

  const units: string[][] = [];
  for (const members of groups.values()) {
    const bins: { cpu: number; mem: number; names: string[] }[] = [];
    for (const c of [...members].sort((a, b) => b.memoryMiB - a.memoryMiB)) {
      const bin = bins.find((b) => b.cpu + c.cpuMillicores <= usableCpu && b.mem + c.memoryMiB <= usableMem);
      if (bin) {
        bin.cpu += c.cpuMillicores;
        bin.mem += c.memoryMiB;
        bin.names.push(c.name);
      } else {
        bins.push({ cpu: c.cpuMillicores, mem: c.memoryMiB, names: [c.name] });
      }
    }
    units.push(...bins.map((b) => b.names));
  }
  return units;
}

console.log(
  planConsolidation(
    [
      { name: "public-api", cpuMillicores: 1500, memoryMiB: 1024, scalingSignal: "requests", securityZone: "public", latencySensitive: true },
      { name: "carrier-rate-import", cpuMillicores: 300, memoryMiB: 768, scalingSignal: "schedule", securityZone: "internal", latencySensitive: false },
      { name: "invoice-reconciliation", cpuMillicores: 200, memoryMiB: 512, scalingSignal: "schedule", securityZone: "internal", latencySensitive: false },
      { name: "quote-purge", cpuMillicores: 50, memoryMiB: 128, scalingSignal: "schedule", securityZone: "internal", latencySensitive: false },
    ],
    { cpuMillicores: 2000, memoryMiB: 4096, headroom: 0.3 },
  ),
); // [["public-api"], ["carrier-rate-import", "invoice-reconciliation", "quote-purge"]]
```

On the infrastructure side, the same idea shows up as resource requests and limits on containers, which let a scheduler such as Kubernetes pack pods onto nodes; as several apps sharing one App Service plan; or as several functions in one function app. The job host above should run with explicit memory and CPU limits so that the platform, not just your code, enforces the boundaries.

## When to use

- You run many small, lightly used components, each on its own provisioned unit, and the bill or the patch backlog shows it.
- Several components share a scaling signal, a lifetime, a release cadence, and a trust boundary.
- Components have complementary load patterns, such as nightly batch jobs next to daytime reporting.
- Your platform charges per unit (per virtual machine, per plan) rather than per execution.
- You want to cut operational toil: fewer pipelines, agents, certificates, and network rules to manage.

## When to not use

- Components have different scaling needs. Consolidating them forces you to scale all of them to the needs of the busiest.
- A component is latency sensitive or customer facing and its neighbors are bursty. Keep them apart, as a [Bulkhead](../bulkhead/).
- Components handle data of different classifications or need different network exposure. Compliance boundaries usually trump cost.
- Separate teams release the components on different schedules. Shared deployment units create release coordination.
- You are already on a per-execution platform such as functions billed by invocation. The provider is consolidating for you; adding your own layer rarely helps.
- One component is unstable (memory leaks, native crashes). Isolate it until it is fixed rather than sharing its failures.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Higher utilization of what you pay for | Noisy neighbors compete for CPU, memory, disk, and network |
| Fewer units to deploy, patch, monitor, and secure | One crash or restart affects every component in the unit |
| Lower cost, especially on per-unit billing | Scaling is coarser; all components scale together |
| Simpler network topology and fewer certificates and identities | Larger blast radius for security compromise |
| Complementary peaks smooth overall load | Harder to attribute cost and resource use per component |
| Can be undone if components stay separate in code | Release coupling between teams that share a unit |

The central tension is efficiency against isolation. Every component you add to a unit raises utilization and lowers overhead, and every one also widens the set of things that can fail together. Consolidate along lines of real similarity (profile, lifetime, owner, trust), keep generous headroom for peaks, enforce per-component limits, and keep the components separately buildable so that splitting them out again is a configuration change rather than a rewrite.

## Implementation notes

- **Measure before grouping.** Use real utilization data across at least a full business cycle (a week, or a month-end close) to find complementary peaks.
- **Govern resources inside the unit.** Use container requests and limits, process-level memory caps, and per-job concurrency limits. Without them, consolidation is a bet on good behavior.
- **Keep code boundaries.** Consolidate deployment, not code. Each component should keep its own module, configuration section, and entry point.
- **Instrument per component.** Tag logs, metrics, and traces with the component name, so the consolidated unit does not become an opaque blob.
- **Plan graceful shutdown.** A restart of the unit must stop every component cleanly, as `WorkerHost.stop()` does with its abort signal.
- **Revisit the grouping.** Profiles drift. A job that was tiny last year may now be large enough to deserve its own unit. Review consolidation decisions as part of cost reviews.
- **Combine with autoscaling carefully.** If the unit scales on one component's signal, make sure the others are safe to run as several instances (for example, scheduled jobs need a [Distributed Lock](../distributed-lock/) or leader election so they do not run twice).

## Known uses

- Kubernetes schedules pods onto nodes based on resource requests and supports bin-packing scoring strategies to increase node utilization.
- Azure App Service plans host multiple web apps on the same set of instances, and an Azure Functions app hosts multiple functions that scale together.
- Google's Borg cluster manager, described by Verma and colleagues, runs mixed production and batch workloads on shared machines to raise utilization.
- Data-center virtualization with hypervisors such as VMware ESXi and KVM was widely adopted to consolidate underused physical servers.

## Related patterns

- [Bulkhead](../bulkhead/): the opposite pressure; separates components so failures stay contained. Use both and draw the line deliberately.
- [Autoscaling](../autoscaling/): consolidated units scale as a whole, which constrains which components can share one.
- [Single Service per Host](../single-service-per-host/): the deployment style that consolidation moves away from.
- [Service per Container](../service-per-container/): packages each service separately so that a scheduler can consolidate containers onto shared nodes.
- [Sidecar](../sidecar/): co-locates helper processes with an application; that is co-location for function, while consolidation is co-location for efficiency.
- [Multitenancy](../multitenancy/): consolidation across customers rather than across components.
- [Serverless Architecture](../serverless-architecture/): hands consolidation to the platform provider.
- [Competing Consumers](../competing-consumers/): a common workload inside consolidated worker units.

## References and further reading

- Microsoft, "Compute Resource Consolidation pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/compute-resource-consolidation>
- Alex Homer, John Sharp, Larry Brader, Masashi Narumoto, and Trent Swanson, *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*, Microsoft patterns & practices, 2014.
- Microsoft, "Azure App Service plan overview". <https://learn.microsoft.com/en-us/azure/app-service/overview-hosting-plans>
- Kubernetes documentation, "Resource Management for Pods and Containers". <https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/>
- Kubernetes documentation, "Resource Bin Packing". <https://kubernetes.io/docs/concepts/scheduling-eviction/resource-bin-packing/>
- Abhishek Verma, Luis Pedrosa, Madhukar Korupolu, David Oppenheimer, Eric Tune, and John Wilkes, "Large-scale cluster management at Google with Borg", EuroSys 2015. <https://research.google/pubs/large-scale-cluster-management-at-google-with-borg/>
- Luiz André Barroso, Urs Hölzle, and Parthasarathy Ranganathan, *The Datacenter as a Computer: Designing Warehouse-Scale Machines*, 3rd edition, Morgan & Claypool, 2018. <https://doi.org/10.2200/S00874ED3V01Y201809CAC046>
- Wikipedia, "Server consolidation". <https://en.wikipedia.org/wiki/Server_consolidation>
- Wikipedia, "Bin packing problem". <https://en.wikipedia.org/wiki/Bin_packing_problem>
