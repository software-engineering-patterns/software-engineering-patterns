---
title: Failover
slug: failover
category: resilience
kind: pattern
summary: Keep a redundant copy of a critical component ready, detect when the active one fails, and switch work to the copy, while making sure the old one cannot keep acting as if it were still in charge.
aliases:
  - Active-Passive Failover
  - Primary-Standby Failover
  - Switchover
tags:
  - availability
  - redundancy
  - disaster-recovery
  - distributed-systems
related:
  - leader-election
  - primary-replica-replication
  - fencing-token
  - heartbeat
  - static-stability
  - health-endpoint-monitoring
  - fallback
  - lease
---

# Failover

## Summary

Failover is switching work from a failed component to a redundant standby that can do the same job. A complete failover has four steps: detect that the active component has failed, decide that switching is the right response, promote the standby and redirect clients to it, and fence the old component so that it cannot keep accepting work. Most of the difficulty, and most of the outages caused by failover itself, live in the detection and fencing steps.

## Also known as

Active-passive failover, primary-standby failover. A planned, deliberate switch (for maintenance or a drill) is often called a *switchover*; switching back after the original recovers is *failback*.

## Intent

Restore service quickly after the loss of a component that cannot simply be retried, such as a primary database, a load balancer, or a whole data center, by moving its role to an equivalent component that was prepared in advance.

## Problem

An online store keeps its orders in a single primary database. A standby server in another availability zone receives a continuous stream of changes from the primary through [replication](../primary-replica-replication/). At 2:13 a.m. the primary's disk controller fails. Every write fails, checkout stops, and the on-call engineer is paged.

What happens next decides the length of the outage. If promoting the standby is a forty-step runbook, the store is down for an hour. If promotion is automatic, the store might be back in thirty seconds, and that is where the subtle problems start. Was the primary really dead, or was the monitor's network link flaky? If the old primary is still alive and some application servers still write to it, you now have two primaries accepting orders, a situation called [split-brain](https://en.wikipedia.org/wiki/Split-brain_(computing)). If replication was asynchronous, the last few seconds of orders confirmed on the old primary never reached the standby; after promotion those orders are gone, or worse, they come back later and conflict.

GitHub's October 2018 incident shows the stakes. A 43-second network interruption caused its database tooling to promote replicas in another region; some writes had landed only on the original primaries, and reconciling the two sets of data led to more than 24 hours of degraded service. Failover is essential, and a careless failover can turn a short blip into a long outage.

## Context and forces

- **Some components cannot be made stateless.** A database primary, a message broker leader, or a payment hardware security module holds state; you cannot just spin up another one from scratch.
- **Detection is uncertain.** In a distributed system, a slow node and a dead node look the same from outside. Every detector trades speed for false alarms.
- **Replication has a lag.** With asynchronous replication, the standby is a little behind; promoting it loses the difference. Synchronous replication avoids that but adds latency to every write.
- **Two leaders are worse than none.** Split-brain corrupts data in ways that can take days to unwind.
- **Recovery time and recovery point both matter.** The [recovery time objective](https://en.wikipedia.org/wiki/Recovery_time_objective) (RTO) bounds how long you may be down; the [recovery point objective](https://en.wikipedia.org/wiki/Recovery_point_objective) (RPO) bounds how much data you may lose.
- **Standbys cost money and rot.** A standby that never serves traffic is paid for every day and may not work when needed.

## Solution

Run a standby that is kept close enough to the active component to take over, and automate (or at least script) the switch. Design each of the four steps explicitly.

1. **Detect.** Monitor the active component with a [Heartbeat](../heartbeat/) or health checks from more than one vantage point. Require several consecutive failures before declaring it dead, so that one dropped packet does not trigger a failover.
2. **Decide.** Choose the new active component through a single authority: a [Leader Election](../leader-election/) among candidates, a consensus-backed coordination store, or a human. Prefer the standby with the least replication lag, and refuse to promote one that is too far behind if the data loss would exceed your RPO.
3. **Promote and redirect.** Make the standby writable, then point clients at it: update a DNS record, move a virtual IP address, change the value in a service registry, or have clients discover the current primary themselves.
4. **Fence.** Ensure the old active component cannot accept work, even if it comes back. Techniques range from revoking a [Lease](../lease/) it holds, to having storage reject writes with an old [Fencing Token](../fencing-token/), to cutting its power (STONITH: "shoot the other node in the head").

The participants are:

- **Active (primary) component**: serves traffic.
- **Standby components**: hot (running, replicated, ready instantly), warm (running, needs some preparation), or cold (provisioned from backups on demand). Hotter is faster and more expensive.
- **Failure detector**: watches the active component.
- **Failover coordinator**: makes the single, authoritative decision and records it, typically with a monotonically increasing epoch number.
- **Redirection mechanism**: how clients find the new active component.
- **Fencing mechanism**: how the old active component is prevented from acting.

Failover sits among several related patterns. [Primary-Replica Replication](../primary-replica-replication/) produces the standby; failover uses it. [Leader Election](../leader-election/) is one way to make the "decide" step safe. [Fallback](../fallback/) switches to a *different*, usually degraded, behavior (a cached price, a default); failover switches to an *equivalent* copy of the same component. [Static Stability](../static-stability/) argues for designs where failover is a non-event because every replica already serves traffic (active-active) and capacity is pre-provisioned. Planned traffic switches such as [Blue-Green Deployment](../blue-green-deployment/) use the same redirection mechanics for releases rather than failures.

## Structure

```mermaid
sequenceDiagram
    participant App as Order service
    participant Coord as Coordination store
    participant Ctl as Failover controller
    participant P as Primary (epoch 7)
    participant S as Standby
    App->>Coord: who is primary?
    Coord-->>App: P, epoch 7
    App->>P: write order (epoch 7)
    Ctl->>P: health check
    Note over P: disk controller fails
    Ctl->>P: health check (fails 3 times)
    Ctl->>S: check health and replication lag
    Ctl->>Coord: compare-and-set epoch 7 to 8, primary = S
    Ctl->>P: fence (best effort)
    Ctl->>S: promote with epoch 8
    Coord-->>App: change: S, epoch 8
    App->>S: write order (epoch 8)
```

The coordination store is the single source of truth. The controller declares the primary dead only after repeated failures, records the decision with a compare-and-set that increments the epoch (so two controllers cannot both win), fences the old primary, and promotes the standby. Applications watch the store and switch. The epoch travels with every write, so a stale primary that wakes up can be recognized and rejected.

## Example

This TypeScript failover controller manages an orders database pair. The coordination store (etcd, ZooKeeper, Consul, or a database table with conditional updates) provides compare-and-set; the database administration client wraps the vendor's promote and fence operations.

```typescript
export interface DbNode {
  id: string;
  host: string;
}

export interface ClusterState {
  primaryId: string;
  epoch: number; // increases on every failover; doubles as a fencing token
}

export interface CoordinationStore {
  read(): Promise<ClusterState>;
  compareAndSet(expectedEpoch: number, next: ClusterState): Promise<boolean>;
  watch(listener: (state: ClusterState) => void): void;
}

export interface DatabaseAdmin {
  ping(node: DbNode, signal: AbortSignal): Promise<void>;
  replicationLagBytes(node: DbNode): Promise<number>;
  promote(node: DbNode, epoch: number): Promise<void>;
  fence(node: DbNode, epoch: number, signal: AbortSignal): Promise<void>;
}

export interface FailoverOptions {
  failureThreshold: number;  // consecutive failed checks before acting
  checkTimeoutMs: number;
  maxLagBytes: number;       // refuse promotions that would lose more than this (the RPO)
  cooldownMs: number;        // minimum time between failovers, to prevent flapping
}

export class FailoverController {
  private consecutiveFailures = 0;
  private lastFailoverAt = 0;

  constructor(
    private readonly nodes: Map<string, DbNode>,
    private readonly store: CoordinationStore,
    private readonly admin: DatabaseAdmin,
    private readonly options: FailoverOptions,
    private readonly alert: (message: string) => void,
  ) {}

  async check(): Promise<void> {
    const state = await this.store.read();
    const primary = this.nodes.get(state.primaryId);
    if (!primary) throw new Error(`unknown primary ${state.primaryId}`);

    try {
      await this.admin.ping(primary, AbortSignal.timeout(this.options.checkTimeoutMs));
      this.consecutiveFailures = 0;
      return;
    } catch {
      this.consecutiveFailures++;
    }
    if (this.consecutiveFailures < this.options.failureThreshold) return;
    if (Date.now() - this.lastFailoverAt < this.options.cooldownMs) {
      this.alert("primary unhealthy but failover is in cooldown; human decision needed");
      return;
    }
    await this.failOver(state, primary);
  }

  private async failOver(state: ClusterState, oldPrimary: DbNode): Promise<void> {
    const candidate = await this.pickCandidate(oldPrimary.id);
    if (!candidate) {
      this.alert("primary down and no standby is healthy and caught up; not failing over");
      return;
    }

    const next: ClusterState = { primaryId: candidate.id, epoch: state.epoch + 1 };
    if (!(await this.store.compareAndSet(state.epoch, next))) return; // another controller acted

    try {
      await this.admin.fence(oldPrimary, next.epoch, AbortSignal.timeout(this.options.checkTimeoutMs));
    } catch {
      // Unreachable nodes cannot be fenced directly; the epoch check on writes still protects us.
    }
    await this.admin.promote(candidate, next.epoch);
    this.consecutiveFailures = 0;
    this.lastFailoverAt = Date.now();
    this.alert(`failed over from ${oldPrimary.id} to ${candidate.id} (epoch ${next.epoch})`);
  }

  private async pickCandidate(excludeId: string): Promise<DbNode | undefined> {
    let best: { node: DbNode; lag: number } | undefined;
    for (const node of this.nodes.values()) {
      if (node.id === excludeId) continue;
      try {
        await this.admin.ping(node, AbortSignal.timeout(this.options.checkTimeoutMs));
        const lag = await this.admin.replicationLagBytes(node);
        if (lag <= this.options.maxLagBytes && (!best || lag < best.lag)) best = { node, lag };
      } catch {
        // unhealthy standby; skip it
      }
    }
    return best?.node;
  }
}
```

The application side follows the coordination store and sends the epoch with every write. The database (or a thin proxy in front of it) rejects writes whose epoch is lower than the highest it has seen, which is what stops a revived old primary from accepting orders.

```typescript
export interface Order {
  id: string;
  customerId: string;
  totalCents: number;
}

export class StaleEpochError extends Error {}

export interface OrdersConnection {
  insertOrder(order: Order, epoch: number): Promise<void>; // throws StaleEpochError if fenced
}

export class OrderRepository {
  private state: ClusterState;

  constructor(
    initial: ClusterState,
    store: CoordinationStore,
    private readonly connect: (nodeId: string) => OrdersConnection,
  ) {
    this.state = initial;
    store.watch((next) => {
      if (next.epoch > this.state.epoch) this.state = next;
    });
  }

  async save(order: Order): Promise<void> {
    const { primaryId, epoch } = this.state;
    try {
      await this.connect(primaryId).insertOrder(order, epoch);
    } catch (error) {
      if (error instanceof StaleEpochError && this.state.epoch > epoch) {
        // A failover happened while we were writing; retry once on the new primary.
        await this.connect(this.state.primaryId).insertOrder(order, this.state.epoch);
        return;
      }
      throw error;
    }
  }
}

declare const nodes: Map<string, DbNode>;
declare const store: CoordinationStore;
declare const admin: DatabaseAdmin;
declare const pager: { page(message: string): void };
declare function openConnection(nodeId: string): OrdersConnection;

const controller = new FailoverController(nodes, store, admin, {
  failureThreshold: 3,
  checkTimeoutMs: 2_000,
  maxLagBytes: 1_048_576,
  cooldownMs: 15 * 60_000,
}, (message) => pager.page(message));
setInterval(() => void controller.check().catch((e: unknown) => pager.page(String(e))), 5_000);

const orders = new OrderRepository(await store.read(), store, openConnection);
await orders.save({ id: "ord_8812", customerId: "cus_42", totalCents: 12_500 });
```

Three choices in this code carry most of the safety. The failure threshold and timeouts mean a real failover takes about fifteen seconds, which is slower than it could be and much less likely to fire on a blip. The cooldown means the controller will not flap back and forth; a second failure within fifteen minutes goes to a human. And the epoch, recorded by compare-and-set and checked on every write, makes split-brain detectable and harmless even when the old primary cannot be reached to fence it. The retry in `save` is safe only because inserting an order with a fixed ID is idempotent.

## When to use

- A stateful component (database primary, broker leader, singleton scheduler) is a [single point of failure](https://en.wikipedia.org/wiki/Single_point_of_failure) and cannot be made active-active cheaply.
- Your RTO is shorter than the time it would take to repair or rebuild the failed component.
- You can keep a standby close enough in state to meet your RPO, through synchronous or low-lag asynchronous replication.
- You need resilience to a whole site or region failing, as part of a [disaster recovery](https://en.wikipedia.org/wiki/Disaster_recovery) plan.
- You have a reliable authority for the decision (a consensus store, a cloud-managed service, or a human on call).

## When to not use

- The component is stateless. Run several instances behind a load balancer instead; there is nothing to fail over.
- You can run active-active with pre-provisioned capacity. [Static Stability](../static-stability/) avoids a failure-time mode switch altogether.
- You cannot fence the old primary and cannot detect stale writes. Automatic failover without fencing risks split-brain; keep failover manual until you can.
- Data loss is unacceptable and replication is asynchronous. Either move to synchronous replication or make failover a human decision with explicit data-loss acceptance.
- The "failure" is really slowness under load. Failing over to an identical standby moves the overload; use [Load Shedding](../load-shedding/) or capacity changes.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Restores service in seconds or minutes instead of hours | Standby capacity is paid for and often idle |
| Survives hardware, zone, or region loss | False detections cause needless failovers, each with risk and possible data loss |
| Well supported by managed databases, DNS services, and cluster managers | Split-brain is possible without careful fencing |
| Makes maintenance easier through planned switchovers | Asynchronous replication means recent writes may be lost |
| Can be drilled and measured against RTO and RPO | Rarely exercised paths break; untested failover often fails when needed |

The central tension is between speed and certainty. A fast detector shortens outages but fails over on transient blips, and every failover carries risk: lost writes, cold caches, clients slow to reconnect. A cautious detector avoids false alarms but stretches real outages. Tune thresholds to your RTO, protect correctness with epochs and fencing regardless of speed, and practice failover regularly so that the path is known to work. Many teams automate detection and promotion within a zone, where risk is low, and keep cross-region failover a human decision.

## Implementation notes

- **Fence with tokens, not hope.** Killing the old process is best effort. A monotonically increasing epoch checked by the storage layer is what actually prevents split-brain. See [Fencing Token](../fencing-token/).
- **Use a quorum for the decision.** A single monitor on one side of a network partition will happily promote a standby while the primary is fine. Detect from multiple vantage points, and decide through a consensus-backed store.
- **Prevent flapping.** Require several consecutive failures, enforce a cooldown, and do not fail back automatically; failback is a planned switchover.
- **Mind client caches.** DNS-based redirection is limited by time-to-live values and by clients that cache addresses forever. Keep TTLs short, or have clients look up the primary through a registry or managed endpoint.
- **Warm the standby.** A promoted standby with cold caches may collapse under full load. Send it some read traffic, or pre-warm caches, so that it is ready.
- **Drill regularly.** Run planned switchovers, [Game Days](../game-day/), and [Chaos Engineering](../chaos-engineering/) experiments. Measure actual RTO and RPO, not the numbers in the design document.
- **Record the decision.** Log every failover with the epoch, the reason, and the measured replication lag so that data reconciliation is possible afterward.

## Known uses

- Amazon RDS Multi-AZ deployments keep a synchronous standby in another zone and fail over automatically, updating the database endpoint's DNS record.
- Patroni manages PostgreSQL high availability using a distributed configuration store (etcd, Consul, ZooKeeper, or Kubernetes) as the source of truth for leadership.
- Redis Sentinel monitors Redis primaries, agrees on failure through a quorum of sentinels, and promotes a replica.
- Amazon Route 53 DNS failover routes traffic to a secondary endpoint when health checks on the primary fail.
- keepalived uses VRRP (Virtual Router Redundancy Protocol, RFC 5798) to move a virtual IP address between hosts.
- Pacemaker clusters use STONITH fencing devices to power off a failed node before moving its resources.

## Related patterns

- [Leader Election](../leader-election/): a safe way to decide which node becomes active.
- [Primary-Replica Replication](../primary-replica-replication/): keeps the standby's data current; its lag sets your RPO.
- [Fencing Token](../fencing-token/): rejects work from a deposed primary, the key defense against split-brain.
- [Lease](../lease/): time-bounded authority that expires on its own if the holder goes silent.
- [Heartbeat](../heartbeat/): the usual failure detector that triggers failover.
- [Static Stability](../static-stability/): prefers active-active designs where there is no failover step to go wrong.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): the health checks DNS and load balancers use to fail over.
- [Fallback](../fallback/): switches to different, degraded behavior rather than an equivalent replica.

## References and further reading

- Wikipedia, "Failover". <https://en.wikipedia.org/wiki/Failover>
- Microsoft, "Architecture strategies for disaster recovery", Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/reliability/disaster-recovery>
- Microsoft, "Architecture strategies for designing for redundancy", Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/reliability/redundancy>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapter 5, "Replication" (see "Handling Node Outages"). <https://dataintensive.net/>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Covers leader election, generation clocks, and leases. <https://martinfowler.com/articles/patterns-of-distributed-systems/>
- GitHub, "October 21 post-incident analysis", The GitHub Blog, 2018. <https://github.blog/2018-10-30-oct21-post-incident-analysis/>
- PostgreSQL documentation, "Failover". <https://www.postgresql.org/docs/current/warm-standby-failover.html>
- Amazon Web Services, "Creating Amazon Route 53 health checks" (includes DNS failover), Amazon Route 53 Developer Guide. <https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/dns-failover.html>
- S. Nadas (editor), "Virtual Router Redundancy Protocol (VRRP) Version 3 for IPv4 and IPv6", RFC 5798, IETF, 2010. <https://www.rfc-editor.org/rfc/rfc5798>
