---
title: Space-Based Architecture
slug: space-based-architecture
category: architecture
kind: pattern
summary: Take the central database out of the request path by keeping working data in replicated in-memory grids inside many identical processing units, and write changes to the database asynchronously.
aliases:
  - Cloud architecture pattern
  - Tuple space architecture
tags:
  - scalability
  - elasticity
  - in-memory-data-grid
  - high-concurrency
related:
  - event-driven-architecture
  - shared-nothing-architecture
  - cell-based-architecture
  - write-behind-cache
  - autoscaling
  - sharding
  - queue-based-load-leveling
  - microservice-architecture
---

# Space-Based Architecture

## Summary

Space-based architecture scales a system by removing the database as the synchronous bottleneck. Many identical processing units each hold the application code plus an in-memory copy of the data they need, replicated between units by a data grid. Changes flow to the database asynchronously through data pumps and data writers, so the database is updated eventually and never sits in the hot path of a user request.

## Also known as

Richards calls it the cloud architecture pattern in his 2015 report *Software Architecture Patterns*. The name "space-based" comes from [tuple spaces](https://en.wikipedia.org/wiki/Tuple_space), the shared associative memory of the Linda coordination language, which early products such as JavaSpaces and GigaSpaces built on.

## Intent

Support extreme and unpredictable concurrent load, with near-linear [scalability](https://en.wikipedia.org/wiki/Scalability) and fast elasticity, by keeping all request-time reads and writes in memory and deferring persistence.

## Problem

Picture a concert ticketing site. For 364 days a year it serves a few hundred requests per second. Then a popular tour goes on sale at 10:00, and 400,000 people press "Buy" in the same minute. You can add web servers in seconds, and they do scale. But every one of them asks the same relational database "is seat 14C still free?" and then tries to lock and update that row. The database runs out of connections, lock waits climb, and response times go from 50 ms to 30 seconds. Adding more web servers makes it worse, because each brings more database connections.

Caching the seat map helps reads, but the hot operation is a write: reserving a seat. A conventional cache in front of a database still forces every write through the database to keep the cache honest. The bottleneck is the single shared store in the request path, and the usual tricks (read replicas, bigger hardware, connection pooling) only move the ceiling up a little.

## Context and forces

- **Load is spiky and unpredictable.** Peak traffic may be 100 times the baseline, and it arrives faster than a database can be resized.
- **The database is the hardest part to scale.** Application servers scale horizontally with little effort; a relational database with strong consistency does not.
- **Users want an immediate answer.** "Your seat is reserved" has to come back in milliseconds, even if the durable record follows a second later.
- **Memory is fast but volatile.** Data held only in memory can be lost on a crash unless it is replicated.
- **Concurrent writers collide.** If two units update the same item at once in different replicas, something has to decide who wins.
- **Cost matters.** Keeping large datasets in memory across many units is expensive, so the working set has to be bounded.

## Solution

Replace "application servers plus one database" with a fleet of self-sufficient processing units and a virtualized middleware that coordinates them.

The participants, following Richards and Ford, are:

- **Processing unit**: a deployable unit containing the application logic for some part of the domain plus an in-memory data grid holding the data that logic needs. All request-time reads and writes go to this local memory.
- **In-memory data grid**: keeps the caches in all processing units consistent by replicating changes between them (a replicated cache), or spreads data across units with backups (a distributed or partitioned cache). See [data grid](https://en.wikipedia.org/wiki/Data_grid) for the general idea.
- **Messaging grid**: receives incoming requests and routes them to an available processing unit, often the one that owns the relevant data partition.
- **Processing grid** (optional): orchestrates requests that need several different processing units.
- **Deployment manager**: starts and stops processing units as load changes, which is where the pattern's elasticity comes from.
- **Data pump**: an asynchronous channel, usually a durable message queue, that carries each change from a processing unit toward the database.
- **Data writer**: consumes from the data pumps and writes changes to the database, often in batches.
- **Data reader**: loads data from the database into the grid when a unit starts cold or after a full restart.

The database still exists and remains the system of record. It is simply not on the critical path. A reservation succeeds as soon as the in-memory grid accepts it and the change is safely on the pump; the database catches up behind.

## Structure

```mermaid
flowchart LR
    U[Clients] --> MG[Messaging grid]
    MG --> PU1[Processing unit 1<br/>logic + grid cache]
    MG --> PU2[Processing unit 2<br/>logic + grid cache]
    MG --> PU3[Processing unit 3<br/>logic + grid cache]
    PU1 <-. replication .-> PU2
    PU2 <-. replication .-> PU3
    PU1 --> DP[(Data pump queue)]
    PU2 --> DP
    PU3 --> DP
    DP --> DW[Data writer]
    DW --> DB[(Database)]
    DB --> DR[Data reader]
    DR -. cold start .-> PU1
    DM[Deployment manager] -. scales .-> PU3
```

A request enters through the messaging grid, which picks a processing unit. The unit answers entirely from memory. When it changes data, the grid replicates the change to the other units (or to the backup of that partition), and the unit publishes the change to a data pump. Data writers drain the pump into the database. When the deployment manager adds a unit, the new unit joins the grid and receives its data from peers; only after a full outage does a data reader rebuild the grid from the database.

## Example

This TypeScript sketch shows the application side of a seat-reservation processing unit. The grid is partitioned by concert, so each concert's seat map has exactly one owning unit at a time; that removes cross-unit write collisions for the hot path. The grid and pump are interfaces because in production they would be provided by a product such as Hazelcast, Apache Ignite, or a message broker.

```typescript
type SeatState = { status: "free" } | { status: "held"; customerId: string; holdUntil: number };

interface SeatMap {
  concertId: string;
  version: number;
  seats: Record<string, SeatState>;
}

// What the in-memory data grid offers a processing unit.
interface DataGrid {
  get(concertId: string): SeatMap | undefined;
  replace(concertId: string, expectedVersion: number, next: SeatMap): boolean; // CAS on the owning partition
  ownsPartition(concertId: string): boolean;
}

interface SeatChange {
  concertId: string;
  seatId: string;
  state: SeatState;
  version: number;
  occurredAt: string;
}

// Durable queue between processing units and data writers.
interface DataPump {
  publish(change: SeatChange): Promise<void>;
}

export type ReserveResult =
  | { ok: true; seatId: string; holdUntil: number }
  | { ok: false; reason: "not-owner" | "unknown-concert" | "unknown-seat" | "taken" | "contention" };

export class ReservationProcessingUnit {
  constructor(
    private readonly grid: DataGrid,
    private readonly pump: DataPump,
    private readonly holdMs = 10 * 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  async reserve(concertId: string, seatId: string, customerId: string): Promise<ReserveResult> {
    if (!this.grid.ownsPartition(concertId)) return { ok: false, reason: "not-owner" };

    for (let attempt = 0; attempt < 3; attempt++) {
      const current = this.grid.get(concertId);
      if (!current) return { ok: false, reason: "unknown-concert" };
      const seat = current.seats[seatId];
      if (!seat) return { ok: false, reason: "unknown-seat" };
      if (seat.status === "held" && seat.holdUntil > this.now()) return { ok: false, reason: "taken" };

      const holdUntil = this.now() + this.holdMs;
      const state: SeatState = { status: "held", customerId, holdUntil };
      const next: SeatMap = {
        ...current,
        version: current.version + 1,
        seats: { ...current.seats, [seatId]: state },
      };

      if (this.grid.replace(concertId, current.version, next)) {
        // The grid has replicated the change to the partition backup; now hand it to the pump.
        await this.pump.publish({
          concertId, seatId, state, version: next.version, occurredAt: new Date(this.now()).toISOString(),
        });
        return { ok: true, seatId, holdUntil };
      }
    }
    return { ok: false, reason: "contention" };
  }
}

// Data writer: drains the pump and upserts into the database in batches.
interface SeatRepository {
  upsertMany(changes: SeatChange[]): Promise<void>; // ignores rows whose stored version is newer
}

export async function runDataWriter(
  batches: AsyncIterable<SeatChange[]>,
  repository: SeatRepository,
): Promise<void> {
  for await (const batch of batches) {
    // Keep only the newest change per seat; older ones are superseded.
    const latest = new Map<string, SeatChange>();
    for (const change of batch) {
      const key = change.concertId + "/" + change.seatId;
      const seen = latest.get(key);
      if (!seen || seen.version < change.version) latest.set(key, change);
    }
    await repository.upsertMany([...latest.values()]);
  }
}
```

Here is how the messaging grid uses it. In a real deployment the routing table comes from the grid's partition map; a request that lands on the wrong unit is forwarded rather than failed.

```typescript
declare const unitsByPartition: (concertId: string) => ReservationProcessingUnit;

async function handleReserve(body: { concertId: string; seatId: string; customerId: string }) {
  const unit = unitsByPartition(body.concertId);
  const result = await unit.reserve(body.concertId, body.seatId, body.customerId);
  if (result.ok) return { status: 200, body: { seatId: result.seatId, holdUntil: result.holdUntil } };
  if (result.reason === "taken") return { status: 409, body: { error: "Seat already held" } };
  if (result.reason === "contention") return { status: 503, body: { error: "Busy, try again" } };
  return { status: 404, body: { error: result.reason } };
}
```

Three details carry the design. The version number on each seat map gives the grid a compare-and-set and gives the data writer a way to discard stale changes that arrive out of order. The pump is durable, so a crash after the grid accepted the change does not lose it. And the database write is batched and deduplicated, which is how a modest database keeps up with a flood of in-memory updates.

## When to use

- Traffic is bursty and high-concurrency: ticketing, flash sales, online auctions, bidding, betting, and similar "everyone at once" events.
- The working set fits in memory across a reasonable number of units, or can be partitioned so that each unit holds only its share.
- The business accepts that the database lags the in-memory state by seconds, as long as the user-facing answer is correct.
- You need elasticity measured in seconds and can afford the memory to buy it.
- The database has become the limit and you have exhausted cheaper options such as [Cache-Aside](../cache-aside/), read replicas, and query tuning.

## When to not use

- The dataset is large, cold, or unbounded (years of order history, analytics), so keeping it in memory would be prohibitively expensive.
- Strong, immediate durability is a legal or financial requirement on every write, for example a bank ledger where an acknowledged transfer must be on disk before you answer.
- Load is steady and moderate. A well-tuned database with a cache is cheaper and far simpler.
- Your team has no experience operating data grids. Split-brain, rebalancing, and replication lag are real operational work.
- The domain needs complex ad-hoc queries and joins across many entities at request time; grids are good at key-based access and poor at relational querying.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Removes the database from the request path, so throughput scales with the number of processing units | High complexity: grid configuration, partitioning, replication, and data pump plumbing |
| Very low latency, since reads and writes hit local memory | Data in memory is at risk until it is replicated and pumped; tuning that window is subtle |
| Elastic: units can be added and removed quickly as load changes | The database is eventually consistent with the grid, so reports and other systems see stale data |
| Survives short database outages, because the pump buffers changes | Replicated caches suffer data collisions under concurrent writes to the same item |
| Proven in demanding domains such as trading and ticketing | Expensive in memory, and hard to test realistically at production scale |

The central tension is between speed and durability. Every millisecond you shave by acknowledging writes from memory is a millisecond in which a crash could lose data or two replicas could disagree. You resolve it by deciding, per data type, which guarantees you need: partition hot, contended data so that one unit owns each key, use synchronous backup replication for data you cannot lose, keep pumps durable, and let cold or reference data live only in the database. Richards and Ford rate the style near the top for elasticity, scalability, and performance and near the bottom for simplicity and testability; that is a fair summary.

## Implementation notes

- **Replicated versus distributed caching.** A replicated cache copies all data to every unit, which is fastest for reads but only works for small datasets and suffers update collisions. A distributed (partitioned) cache gives each key one owner plus backups, which scales to more data and avoids collisions at the price of a network hop when a request lands on the wrong unit.
- **Estimate the collision rate.** With replicated caches, the chance that two units update the same item within one replication interval grows with update rate, replication latency, and the number of units. Measure it before you trust it.
- **Make the pump durable and ordered per key.** Use a persistent queue, partition it by the same key as the grid, and carry a version so data writers can apply changes idempotently. See [Write-Behind Cache](../write-behind-cache/) for the same idea at a smaller scale.
- **Plan the cold start.** If the whole grid goes down, data readers must reload it from the database before units can serve traffic. Time that procedure; it is your recovery time.
- **Keep the processing units stateless apart from the grid.** Any unit should be replaceable by a fresh copy, which is what makes [Autoscaling](../autoscaling/) safe.
- **Bound what lives in memory.** Use expiry and eviction for data that is only hot during an event, and archive the rest.

## Known uses

- GigaSpaces XAP, built on JavaSpaces ideas, popularized the style for financial trading platforms.
- Hazelcast, Apache Ignite, Oracle Coherence, and VMware Tanzu GemFire (Apache Geode) are in-memory data grids commonly used to implement the processing-unit grid, write-behind persistence, and partitioning.
- Online ticketing, auction, and flash-sale systems are the textbook examples in Richards and Ford's catalog of architecture styles.

## Related patterns

- [Event-Driven Architecture](../event-driven-architecture/): often combined with it; the data pumps are an event stream, and processing units react to events.
- [Shared-Nothing Architecture](../shared-nothing-architecture/): partitions data so that nodes share nothing; space-based architecture instead shares data through a replicated grid.
- [Cell-Based Architecture](../cell-based-architecture/): also replicates a whole stack, but to contain failures, while space-based architecture replicates processing units to absorb load.
- [Write-Behind Cache](../write-behind-cache/): the persistence technique that the data pump and data writer generalize.
- [Sharding](../sharding/): the partitioning idea behind distributed grid caches.
- [Queue-Based Load Leveling](../queue-based-load-leveling/): what the data pump does for the database.
- [Autoscaling](../autoscaling/): the deployment manager's job.
- [Microservice Architecture](../microservice-architecture/): processing units can be organized per domain, and a space-based system can be one part of a larger microservice landscape.

## References and further reading

- Mark Richards and Neal Ford, *Fundamentals of Software Architecture: An Engineering Approach*, O'Reilly Media, 2020, chapter 15, "Space-Based Architecture Style".
- Mark Richards, *Software Architecture Patterns*, O'Reilly Media, 2015, chapter 5, "Space-Based Architecture".
- David Gelernter, "Generative Communication in Linda", *ACM Transactions on Programming Languages and Systems* 7(1), 1985. <https://doi.org/10.1145/2363.2433>
- Wikipedia, "Space-based architecture". <https://en.wikipedia.org/wiki/Space-based_architecture>
- Wikipedia, "Tuple space". <https://en.wikipedia.org/wiki/Tuple_space>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapters 5 and 6 on replication and partitioning. <https://dataintensive.net/>
- Hazelcast documentation. <https://docs.hazelcast.com/>
