---
title: Primary-Replica Replication
slug: primary-replica-replication
category: distributed-systems
kind: pattern
summary: Send every write to one primary node, which streams its changes to read-only replicas that serve reads and stand by for failover.
aliases:
  - Leader-Based Replication
  - Master-Slave Replication
  - Active-Passive Replication
  - Single-Leader Replication
tags:
  - replication
  - databases
  - high-availability
  - read-scaling
related:
  - leader-and-followers
  - leader-election
  - follower-reads
  - write-ahead-log
  - replicated-log
  - multi-leader-replication
  - leaderless-replication
  - fencing-token
---

# Primary-Replica Replication

## Summary

One node, the primary, accepts all writes and records them in an ordered change log. Replicas copy that log and apply it in the same order, so they hold the same data a little later. Clients write to the primary and may read from any replica, and when the primary dies a replica is promoted to take its place.

## Also known as

Leader-based replication, single-leader replication, active-passive replication, and (in older documentation) master-slave replication. Kleppmann's *Designing Data-Intensive Applications* uses "leader" and "follower"; most database products now say "primary" and "replica" or "standby".

## Intent

Keep several copies of a dataset in step with a single, unambiguous order of writes, so that you can scale reads, survive the loss of a machine, and place data near readers, without ever having to resolve conflicting writes.

## Problem

Picture an online bookstore running on one PostgreSQL server. Catalog pages, search, and order history all read from it, and checkout writes to it. Two things go wrong as the business grows.

First, reads swamp the server. Ninety-five percent of queries are reads, and during a sale the CPU sits at 100 percent while checkout writes queue behind catalog lookups. You could buy a bigger machine, but there is a ceiling, and the price curve gets steep near it.

Second, the server is a single point of failure. When its disk controller fails at 3 a.m., the store is down until someone restores last night's backup onto new hardware, and every order taken since that backup is gone.

You want more copies of the data, both to spread reads and to survive a crash. The moment you have more than one copy, though, you have to answer a hard question: if two copies both accept writes, what happens when they disagree? The simplest answer is to make sure they never can.

## Context and forces

- **Reads outnumber writes.** Most business applications read far more than they write, so read capacity is the first thing to run out.
- **Writes need one order.** Constraints such as "stock may not go below zero" or unique email addresses are easy to enforce when one node sees every write in sequence, and hard otherwise.
- **Durability against hardware loss.** A copy on another machine, ideally in another failure domain, turns a disk failure into a failover rather than a restore.
- **Latency of copying.** Waiting for replicas to confirm each write makes writes slower; not waiting means a replica can be behind.
- **Failover is risky.** Promoting a replica sounds simple, but deciding that the primary is really dead, and making sure it stops accepting writes, is one of the classic hard problems of [distributed computing](https://en.wikipedia.org/wiki/Distributed_computing).
- **Application expectations.** Users expect to see what they just wrote. A stale replica can break that expectation.

## Solution

Designate one node as the primary. Every write goes to it. The primary applies the write locally and appends it to a change stream, usually its [write-ahead log](https://en.wikipedia.org/wiki/Write-ahead_logging) or a logical row-change log. Replicas connect to the primary, receive that stream, and apply it in exactly the order the primary produced it. Because only one node decides the order, all replicas pass through the same sequence of states and there are no write conflicts to resolve.

Replication can be:

- **Synchronous**: the primary waits for one or more replicas to confirm before acknowledging the commit. You lose no acknowledged write if the primary dies, at the cost of write latency and of blocking when that replica is unavailable.
- **Asynchronous**: the primary acknowledges immediately and replicas catch up. Writes are fast, but a failover can lose the most recent writes.
- **Semi-synchronous**: one replica is synchronous and the rest are asynchronous, so at least two nodes always hold every acknowledged write.

The participants are:

- **Primary**: accepts writes, defines their order, and publishes the change stream.
- **Replicas**: apply the stream, serve reads if allowed, and are candidates for promotion.
- **Change stream**: the ordered log of changes, identified by a position such as a log sequence number (LSN).
- **Router**: the client library, proxy, or connection string logic that sends writes to the primary and reads to replicas.
- **Failover coordinator**: a human runbook, a cluster manager, or a consensus service that detects primary failure, promotes a replica, and repoints clients. See [Leader Election](../leader-election/).

## Structure

```mermaid
flowchart LR
    App[Application] -->|writes| Router
    App -->|reads| Router
    Router -->|INSERT, UPDATE, DELETE| Primary[(Primary)]
    Router -->|SELECT| R1[(Replica 1)]
    Router -->|SELECT| R2[(Replica 2)]
    Primary -->|change log, sync| R1
    Primary -->|change log, async| R2
    Coord[Failover coordinator] -.->|health checks| Primary
    Coord -.->|promote on failure| R1
```

The application talks to a router. Writes go to the primary, which ships its change log to both replicas; here Replica 1 is synchronous and Replica 2 is asynchronous. Reads go to replicas. The failover coordinator watches the primary and, if it disappears, promotes the synchronous replica (which holds every acknowledged write) and tells the router about the new topology.

## Example

The hardest application-level problem with asynchronous replicas is [replication lag](https://en.wikipedia.org/wiki/Replication_(computing)): a customer updates their shipping address, the page reloads from a replica, and the old address appears. The router below gives each session read-your-writes consistency by remembering the primary's log position after a write and only reading from a replica that has replayed at least that far. The SQL uses PostgreSQL's LSN functions; the client interface is deliberately minimal.

```typescript
export interface SqlClient {
  query<Row>(sql: string, params?: unknown[]): Promise<Row[]>;
}

export interface Session {
  id: string;
  lastWriteLsn?: string; // primary log position after this session's latest write
}

export class ReplicationAwareRouter {
  private nextReplica = 0;

  constructor(
    private readonly primary: SqlClient,
    private readonly replicas: SqlClient[],
  ) {}

  async write<Row>(session: Session, sql: string, params: unknown[] = []): Promise<Row[]> {
    const rows = await this.primary.query<Row>(sql, params);
    const [{ lsn }] = await this.primary.query<{ lsn: string }>("SELECT pg_current_wal_lsn()::text AS lsn");
    session.lastWriteLsn = lsn;
    return rows;
  }

  async read<Row>(session: Session, sql: string, params: unknown[] = []): Promise<Row[]> {
    for (let attempt = 0; attempt < this.replicas.length; attempt++) {
      const replica = this.pickReplica();
      if (await this.hasCaughtUp(replica, session.lastWriteLsn)) {
        return replica.query<Row>(sql, params);
      }
    }
    // No replica has our writes yet: fall back to the primary rather than show stale data.
    return this.primary.query<Row>(sql, params);
  }

  private pickReplica(): SqlClient {
    const replica = this.replicas[this.nextReplica % this.replicas.length];
    this.nextReplica++;
    return replica;
  }

  private async hasCaughtUp(replica: SqlClient, lsn: string | undefined): Promise<boolean> {
    if (lsn === undefined) return true; // session has not written anything
    try {
      const [row] = await replica.query<{ ok: boolean }>(
        "SELECT pg_last_wal_replay_lsn() >= $1::pg_lsn AS ok",
        [lsn],
      );
      return row?.ok === true;
    } catch {
      return false; // treat an unreachable replica as not caught up
    }
  }
}
```

Using it in an account service:

```typescript
interface Address { line1: string; city: string; postalCode: string }

declare const primaryClient: SqlClient;
declare const replicaClients: SqlClient[];

const router = new ReplicationAwareRouter(primaryClient, replicaClients);

async function updateShippingAddress(session: Session, customerId: string, address: Address) {
  await router.write(
    session,
    "UPDATE customers SET line1 = $2, city = $3, postal_code = $4 WHERE id = $1",
    [customerId, address.line1, address.city, address.postalCode],
  );
}

async function loadAccountPage(session: Session, customerId: string) {
  // Guaranteed to include the address this session just saved.
  const [customer] = await router.read<{ line1: string; city: string }>(
    session,
    "SELECT line1, city FROM customers WHERE id = $1",
    [customerId],
  );
  return customer;
}
```

In a web application the session's `lastWriteLsn` lives in a cookie or server-side session store, so it survives across requests and even across application instances. The extra LSN check costs one cheap query; a production router would cache each replica's replay position for a few hundred milliseconds instead of asking on every read.

## When to use

- Your workload is read-heavy and a single node's read capacity is the bottleneck.
- You need a hot standby so that losing a server costs minutes of failover, not hours of restore.
- You need strong invariants (uniqueness, balances, stock levels) that are simplest to enforce with one ordered stream of writes.
- You want analytics, reporting, or backups to run against a copy without slowing production writes.
- Your writers are concentrated in one region, or you can tolerate cross-region latency for writes.

## When to not use

- Write throughput is the bottleneck. Replicas add read capacity only; every write still lands on one node. Partition the data instead (see [Fixed Partitions](../fixed-partitions/) and [Key-Range Partitions](../key-range-partitions/)), with a primary per partition.
- Users in several regions must write with low latency, or must keep writing while disconnected. Consider [Multi-Leader Replication](../multi-leader-replication/).
- You cannot accept any write unavailability during failover. Consider [Leaderless Replication](../leaderless-replication/) and accept its weaker consistency.
- Your reads must always be up to date and you cannot route around lag. Read from the primary or use synchronous replication, which erodes the benefit.
- The dataset is small and a managed database already provides backups and point-in-time recovery that meet your recovery objectives.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No write conflicts: one node orders all writes | Write throughput limited to what one primary can handle |
| Simple mental model, supported by nearly every database | Asynchronous replicas serve stale reads |
| Read capacity scales by adding replicas | Failover can lose recent writes when replication is asynchronous |
| Hot standby shortens recovery dramatically | Failover is hard to automate safely; split brain is a real risk |
| Replicas can host backups, analytics, and reporting | Synchronous replication adds latency and can block writes |

The central tension is between durability and latency on the write path. Synchronous replication guarantees that a promoted replica has every acknowledged write, but every commit waits for a network round trip, and a slow replica slows everyone. Asynchronous replication keeps writes fast, but the last few seconds of writes can vanish in a failover, and reads from replicas can be stale. Most teams settle on semi-synchronous replication within a region and asynchronous replication across regions, then make the application tolerant of lag with techniques like the read-your-writes router above.

## Implementation notes

- **Failover needs fencing.** A primary that was only slow, not dead, may wake up and keep accepting writes after a replica was promoted. That is [split brain](https://en.wikipedia.org/wiki/Split-brain_(computing)). Prevent it by having the old primary lose its role through a lease, by shutting it down (STONITH, "shoot the other node in the head"), or by rejecting its writes with a [Fencing Token](../fencing-token/).
- **Do not trust timeouts alone.** A failure detector that triggers on a two-second pause will fail over during garbage collection pauses or network blips. Tune the timeout to the cost of an unnecessary failover.
- **Monitor lag.** Expose replica lag in seconds and bytes, alert on it, and take badly lagging replicas out of the read pool.
- **Know the other consistency anomalies.** Besides read-your-writes, users can see time move backward if consecutive reads hit replicas with different lag. Pinning a session to one replica gives monotonic reads.
- **Statement versus row replication.** Replicating SQL statements breaks on nondeterministic functions such as `now()` or random values; shipping the physical log or logical row changes avoids that.
- **Rebuilding replicas.** A new replica starts from a consistent snapshot tagged with a log position, then streams changes from that position on.
- **Test failover regularly.** A failover path that has never run in production will fail when you need it.

## Known uses

- PostgreSQL streaming replication with hot standby replicas.
- MySQL source-replica replication, including semi-synchronous replication.
- MongoDB replica sets, which elect a primary automatically.
- Redis replication, often combined with Redis Sentinel for failover.
- Apache Kafka, where each partition has a leader replica and follower replicas.
- Microsoft SQL Server Always On availability groups.

## Related patterns

- [Leader and Followers](../leader-and-followers/): the cluster-coordination version of the same idea, usually built on consensus so that leadership changes are safe; this entry describes the database replication topology.
- [Leader Election](../leader-election/): how a cluster agrees on which replica becomes the new primary.
- [Follower Reads](../follower-reads/): serving reads from replicas, and the consistency rules that make it safe.
- [Write-Ahead Log](../write-ahead-log/): the change stream most primaries ship to their replicas.
- [Replicated Log](../replicated-log/): a log replicated with consensus, which removes the data-loss window of asynchronous failover.
- [Multi-Leader Replication](../multi-leader-replication/): several nodes accept writes, trading conflict handling for write availability.
- [Leaderless Replication](../leaderless-replication/): no primary at all; clients write to a quorum of replicas.
- [Fencing Token](../fencing-token/): stops a deposed primary from corrupting data after failover.

## References and further reading

- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 5, "Replication". <https://dataintensive.net/>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023; the "Leader and Followers" pattern is online at martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/leader-follower.html>
- PostgreSQL Global Development Group, "High Availability, Load Balancing, and Replication", PostgreSQL documentation. <https://www.postgresql.org/docs/current/high-availability.html>
- PostgreSQL Global Development Group, "Log-Shipping Standby Servers", PostgreSQL documentation. <https://www.postgresql.org/docs/current/warm-standby.html>
- MongoDB, "Replication", MongoDB manual. <https://www.mongodb.com/docs/manual/replication/>
- Redis, "Redis replication", Redis documentation. <https://redis.io/docs/latest/operate/oss_and_stack/management/replication/>
- Douglas B. Terry, Alan J. Demers, Karin Petersen, Mike J. Spreitzer, Marvin M. Theimer, and Brent B. Welch, "Session Guarantees for Weakly Consistent Replicated Data", Proceedings of the Third International Conference on Parallel and Distributed Information Systems, 1994. The origin of read-your-writes and monotonic reads.
- Microsoft, "Leader Election pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/leader-election>
- Wikipedia, "Replication (computing)". <https://en.wikipedia.org/wiki/Replication_(computing)>
