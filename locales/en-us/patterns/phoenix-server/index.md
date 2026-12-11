---
title: Phoenix Server
slug: phoenix-server
category: devops
kind: pattern
summary: Regularly destroy servers and rebuild them from their definitions, so drift is wiped out and the ability to rebuild is proven continuously.
aliases:
  - Phoenix
  - Server Recycling
tags:
  - devops
  - configuration-management
  - reliability
  - security
related:
  - immutable-infrastructure
  - infrastructure-as-code
  - snowflake-server
  - chaos-engineering
  - autoscaling
  - rolling-deployment
  - health-endpoint-monitoring
  - game-day
---

# Phoenix Server

## Summary

A phoenix server is a server that is routinely burned down and rebuilt from scratch, from its source definition, on a schedule rather than only when something breaks. Rebuilding erases every unrecorded change that crept in since the last rebuild, and doing it often proves that you can still rebuild at all. The name comes from the mythical bird that rises again from its own ashes.

## Also known as

Phoenix, server recycling, or instance rotation. Cloud providers expose it as a "maximum instance lifetime" or "node auto-upgrade" setting.

## Intent

Prevent configuration drift and verify recoverability by making the destruction and recreation of servers a frequent, routine, automated event instead of a rare emergency.

## Problem

An analytics company runs a cluster of report-generation servers. They are defined in configuration management code and were all built from it three years ago. Since then, the code has been reapplied weekly. Everyone believes the servers match the code.

They do not. During those three years, someone installed a font package by hand to fix a PDF rendering bug. A kernel parameter was tuned during an incident. A cron job that cleans temporary files was added on two of the six hosts. The configuration tool never noticed, because it only checks the resources it was told to manage; it is silent about everything else.

Then a host dies. The team builds a replacement from the code, and it fails in production: PDFs render with the wrong fonts, and its disk fills within a day. Nobody knows why, because the knowledge lived on the old hosts and died with them. The team learns, during an outage, that their definitions were incomplete. The longer a server lives, the more such surprises accumulate, and the larger the gap between "what the code says" and "what actually runs".

## Context and forces

- **Configuration tools only see what they manage.** Reapplying configuration corrects drift in managed resources and ignores the rest, as Martin Fowler points out in his original description.
- **Rebuild ability decays silently.** A rebuild path that is never exercised breaks without anyone noticing: a package is removed from a mirror, a base image is deprecated, a bootstrap script depends on a host that was retired.
- **Long-lived servers accumulate risk.** Memory leaks, filled disks, stale certificates, and unpatched kernels all get worse with uptime.
- **Attackers like persistence.** A compromised server that lives for years gives an intruder years. Short lifetimes shorten the window.
- **Replacement disrupts.** Every rebuild drops in-memory caches and connections, and a careless recycler can take down capacity.
- **Not every server can be rebuilt cheaply.** Stateful systems need data to survive the rebuild.

## Solution

Set a maximum age for every server and enforce it automatically. When a server reaches its age limit, take it out of service, destroy it, and let the provisioning system build a replacement from the current definitions. Spread these rebuilds over time so that only a small fraction of capacity is being replaced at any moment.

Because the replacement starts from the definition, anything not captured in code disappears. The first few recycles may expose gaps: that is the point. Each gap gets fixed in the definition, not on the server, and the next generation inherits the fix. After a while, the definition is complete because incomplete definitions keep getting caught.

The participants are:

- **Server definition**: the image, template, or configuration code that fully describes a server. Usually managed with [Infrastructure as Code](../infrastructure-as-code/).
- **Provisioner**: an autoscaling group, instance group, or orchestrator that keeps the desired number of servers running by building new ones from the definition.
- **Recycler**: a scheduled job or built-in platform feature that selects servers past their age limit and retires them.
- **Disruption budget**: a rule that caps how much capacity can be retired at once, and that pauses recycling when the service is unhealthy.
- **External state**: data, sessions, and logs that live outside the server so they survive its destruction.

## Structure

```mermaid
sequenceDiagram
    participant Sched as Scheduler
    participant Rec as Recycler
    participant LB as Load balancer
    participant Old as Old server
    participant Prov as Provisioner
    participant New as New server
    Sched->>Rec: hourly tick
    Rec->>Rec: find servers older than max age, check budget
    Rec->>LB: deregister old server
    LB-->>Old: drain connections
    Rec->>Old: terminate
    Prov->>New: build from current definition
    New->>LB: register after passing health checks
```

On each tick, the recycler looks for servers past their maximum age. It checks the disruption budget: is the service healthy, and is enough capacity already in service? If so, it deregisters the oldest server, lets it drain, and terminates it. The provisioner sees the missing capacity and builds a new server from the current definition, which registers once it passes [health checks](../health-endpoint-monitoring/). Then the recycler can take the next one.

## Example

Most platforms provide the building blocks (an autoscaling group that replaces terminated instances, a load balancer with draining), so the part you write is the recycler's policy. This TypeScript recycler runs on a schedule. It retires at most one server per group per run, never retires a server while the group is under capacity or unhealthy, and records why each server was recycled.

```typescript
export interface Server {
  id: string;
  group: string;
  launchedAt: Date;
  healthy: boolean;
}

export interface ServerGroup {
  name: string;
  desiredCapacity: number;
  maxAgeMs: number;
}

export interface Platform {
  listGroups(): Promise<ServerGroup[]>;
  listServers(group: string): Promise<Server[]>;
  deregister(server: Server): Promise<void>;          // removes from load balancer, waits for draining
  terminate(server: Server): Promise<void>;           // provisioner builds the replacement
}

export interface RecycleDecision {
  group: string;
  serverId?: string;
  action: "recycled" | "skipped";
  reason: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export class PhoenixRecycler {
  constructor(
    private readonly platform: Platform,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async runOnce(): Promise<RecycleDecision[]> {
    const decisions: RecycleDecision[] = [];
    for (const group of await this.platform.listGroups()) {
      decisions.push(await this.recycleOne(group));
    }
    return decisions;
  }

  private async recycleOne(group: ServerGroup): Promise<RecycleDecision> {
    const servers = await this.platform.listServers(group.name);
    const healthy = servers.filter((s) => s.healthy);

    // Disruption budget: only recycle from a full, healthy group, one server at a time.
    if (healthy.length < group.desiredCapacity) {
      return { group: group.name, action: "skipped", reason: `${healthy.length}/${group.desiredCapacity} healthy` };
    }

    const now = this.now().getTime();
    const expired = servers
      .filter((s) => now - s.launchedAt.getTime() > group.maxAgeMs)
      .sort((a, b) => a.launchedAt.getTime() - b.launchedAt.getTime());

    const oldest = expired[0];
    if (!oldest) return { group: group.name, action: "skipped", reason: "no server past max age" };

    await this.platform.deregister(oldest);
    await this.platform.terminate(oldest);
    const ageDays = ((now - oldest.launchedAt.getTime()) / DAY_MS).toFixed(1);
    return { group: group.name, serverId: oldest.id, action: "recycled", reason: `age ${ageDays} days` };
  }
}
```

The job that runs it every hour is short. Logging each decision gives you an [Audit Trail](../audit-trail/) of rebuilds, and a metric on the oldest server's age per group tells you whether recycling is keeping up.

```typescript
const recycler = new PhoenixRecycler(cloudPlatform);

const decisions = await recycler.runOnce();
for (const d of decisions) {
  console.info(JSON.stringify({ event: "phoenix.decision", ...d }));
}

const recycled = decisions.filter((d) => d.action === "recycled").length;
metrics.gauge("phoenix.recycled_per_run", recycled);

declare const cloudPlatform: Platform;
declare const metrics: { gauge(name: string, value: number): void };
```

With a seven-day maximum age, an hourly schedule, and one server per group per run, a group of twenty servers is fully rebuilt every week, and no more than one server is ever out of rotation because of recycling. If the new servers fail health checks, the group drops below capacity and the recycler stops on its own until someone fixes the definition.

## When to use

- Servers are long-lived and maintained by reapplying configuration, and you suspect they no longer match their definitions.
- You want continuous proof that every server can be rebuilt from code, before an outage tests it for you.
- Security policy requires regular patching, and rebuilding from a freshly patched base is easier than patching in place.
- You want to limit how long an intruder can persist on a compromised host.
- You are moving toward [Immutable Infrastructure](../immutable-infrastructure/) and need a stepping stone that works with existing configuration tools.

## When to not use

- For single-instance stateful systems where rebuilding means restoring data. Handle those with replication and planned failover, not a recycling timer.
- When rebuilding takes long enough that recycling noticeably reduces capacity, and you cannot afford extra headroom.
- When workloads hold long-running jobs or connections that cannot be drained or resumed; fix that first, or recycling becomes a source of errors.
- If your definitions are known to be incomplete and the service is fragile. Recycle a staging environment first, find the gaps, then turn it on in production.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Erases drift, including changes outside managed resources | Each rebuild drops caches, connections, and warm state |
| Proves continuously that servers can be rebuilt from code | Needs spare capacity and a robust provisioning path |
| Picks up base-image patches without manual work | Can surface definition gaps as production incidents |
| Shortens the life of any compromise | Adds a scheduler and budget logic to operate and monitor |
| Keeps uptime-related decay (leaks, full disks) in check | Does not prevent drift between rebuilds, only limits its age |

The central tension is between stability and freshness. A server that is never touched feels stable until the day it is replaced and turns out to be irreproducible. A server that is rebuilt weekly shakes out problems continuously, at the cost of constant small disruptions. The phoenix bet is that frequent small disruptions are cheaper than rare large ones. Pick the maximum age by asking how long you can tolerate unknown drift, and make recycling gentle enough that nobody outside the team notices it.

## Implementation notes

- **Phoenix is not immutability.** A phoenix server may still receive configuration updates during its life; it just does not live long. [Immutable Infrastructure](../immutable-infrastructure/) forbids any change after start. Kief Morris describes immutable servers as the logical conclusion of phoenix servers. Use both: immutable servers with a maximum age.
- **Use platform features where they exist.** Many autoscaling services offer a maximum instance lifetime, and managed Kubernetes services offer node auto-upgrades that replace nodes. Write your own recycler only for what they lack.
- **Respect a disruption budget.** Never recycle when the group is below capacity, and stop entirely when error rates rise. Kubernetes PodDisruptionBudgets encode the same idea for pods.
- **Drain gracefully.** Deregister from the load balancer and wait for in-flight requests before termination; give workers a signal to finish or checkpoint jobs.
- **Monitor oldest age.** Alert when any server exceeds its maximum age by a margin. That means recycling is stuck, often because new servers fail to come up.
- **Distinguish from chaos engineering.** [Chaos Engineering](../chaos-engineering/) kills servers at random to test resilience; phoenix recycling kills them on a schedule to test and refresh definitions. Both build the same confidence from different directions.
- **Start in non-production.** The first recycle of a long-lived environment reveals undocumented hand edits; you want to find them in staging.

## Known uses

- Amazon EC2 Auto Scaling supports a maximum instance lifetime that replaces instances after a configured duration.
- Google Kubernetes Engine node auto-upgrades replace cluster nodes with new nodes built from an updated image.
- Netflix's Chaos Monkey terminates production instances at random; Martin Fowler's original description points to it as a related practice.
- The term comes from Thoughtworks: Fowler credits his colleague Kornelis Sietsma with coining it on an internal discussion list.

## Related patterns

- [Immutable Infrastructure](../immutable-infrastructure/): the stronger guarantee; phoenix servers limit drift's lifetime, immutable servers forbid drift.
- [Infrastructure as Code](../infrastructure-as-code/): supplies the definitions that each rebuild starts from.
- [Snowflake Server](../snowflake-server/): the anti-pattern that phoenix servers burn away.
- [Chaos Engineering](../chaos-engineering/): random rather than scheduled destruction, aimed at resilience rather than drift.
- [Autoscaling](../autoscaling/): the provisioning mechanism that rebuilds capacity after each recycle.
- [Rolling Deployment](../rolling-deployment/): the same one-at-a-time replacement, triggered by a release instead of age.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): tells the recycler when a new server is ready and when to stop.
- [Game Day](../game-day/): a planned exercise that tests recovery deliberately, where phoenix recycling tests it continuously.

## References and further reading

- Martin Fowler, "PhoenixServer", martinfowler.com, 2012. The original description. <https://martinfowler.com/bliki/PhoenixServer.html>
- Martin Fowler, "SnowflakeServer", martinfowler.com, 2012. <https://martinfowler.com/bliki/SnowflakeServer.html>
- Kief Morris, "ImmutableServer", martinfowler.com, 2013. <https://martinfowler.com/bliki/ImmutableServer.html>
- Martin Fowler, "ConfigurationSynchronization", martinfowler.com, 2012. <https://martinfowler.com/bliki/ConfigurationSynchronization.html>
- Kief Morris, *Infrastructure as Code: Dynamic Systems for the Cloud Age*, 2nd edition, O'Reilly Media, 2020.
- AWS, "Replace Auto Scaling instances based on maximum instance lifetime", Amazon EC2 Auto Scaling User Guide. <https://docs.aws.amazon.com/autoscaling/ec2/userguide/asg-max-instance-lifetime.html>
- Netflix, Chaos Monkey documentation. <https://netflix.github.io/chaosmonkey/>
- Jez Humble and David Farley, *Continuous Delivery*, Addison-Wesley, 2010. <https://martinfowler.com/books/continuousDelivery.html>
