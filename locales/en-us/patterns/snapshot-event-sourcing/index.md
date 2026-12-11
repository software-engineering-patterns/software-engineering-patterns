---
title: Snapshot
slug: snapshot-event-sourcing
category: data
kind: pattern
summary: Periodically save an event-sourced aggregate's computed state so that loading it replays only the events recorded after the snapshot.
aliases:
  - Aggregate Snapshot
  - Event Sourcing Snapshot
tags:
  - event-sourcing
  - performance
  - persistence
  - domain-driven-design
related:
  - event-sourcing
  - aggregate
  - memento
  - materialized-view
  - optimistic-concurrency-control
  - versioned-value
  - domain-event
---

# Snapshot

## Summary

In an event-sourced system, an aggregate's current state is rebuilt by replaying every event in its stream. A snapshot is a saved copy of that rebuilt state at a known stream position. To load the aggregate, you read the latest snapshot and replay only the events that came after it, which turns a load that grows with the stream's whole history into one that grows only with recent activity.

## Also known as

Aggregate Snapshot, Event Sourcing Snapshot. Some frameworks call the stored record a "snapshot event", although it is not a domain event and should never be treated as one.

## Intent

Bound the cost of rehydrating a long-lived event-sourced aggregate, without giving up the event stream as the single source of truth.

## Problem

Picture a warehouse inventory service built with [Event Sourcing](../event-sourcing/). Each stock-keeping unit (SKU) is an [Aggregate](../aggregate/) with its own stream: `StockReceived`, `StockReserved`, `ReservationReleased`, `StockShipped`, `StockAdjusted`. A slow-moving item accumulates a few hundred events a year and loads in a millisecond. A popular item in a busy distribution center accumulates hundreds of events a day. Two years in, its stream holds 200,000 events.

Every command against that SKU, whether a reservation from checkout or a shipment confirmation from the dock, starts by reading the whole stream and folding it into the current quantity on hand. Reading 200,000 events from the [event store](https://en.wikipedia.org/wiki/Event_store), deserializing them, and applying them takes several hundred milliseconds. Checkout latency climbs. Worse, the hottest items are the slowest to load, so the work concentrates exactly where traffic is heaviest, and the window for [optimistic concurrency](https://en.wikipedia.org/wiki/Optimistic_concurrency_control) conflicts widens because each command spends longer between reading the stream and appending to it.

Nothing is wrong with the model. The events are correct and the fold is correct. The problem is purely that replay cost grows without bound for aggregates that live a long time and change often.

## Context and forces

- **The event stream is the source of truth.** Whatever you add must not compete with it. If the snapshot and the events disagree, the events win.
- **Replay cost is proportional to stream length.** Most aggregates have short streams and never need help; a few have very long ones.
- **The aggregate's in-memory shape changes over time.** New fields, renamed fields, and fixed bugs in event handlers all change what "current state" means. Events are stable facts; a serialized state object is not.
- **Writes must stay cheap.** Taking a snapshot on every command doubles write work and storage for little gain.
- **Concurrency control depends on the stream version.** The aggregate must still know the exact version it was loaded at so that its next append can be checked against it.
- **Operational simplicity matters.** Every extra store, background job, and versioning rule is something that can drift or break.

## Solution

Alongside the event stream, keep a snapshot store that holds, per aggregate, the serialized state at a given stream version. Loading becomes a two-step process: fetch the newest snapshot, then read and apply events from the snapshot's version plus one. Saving a snapshot is an optimization taken under a policy, never a step that correctness depends on.

The participants are:

- **Aggregate**: knows how to apply events to its state, and how to export and import that state as a plain, serializable object.
- **Event store**: the append-only stream per aggregate, with a version number per event.
- **Snapshot store**: keyed by aggregate identifier, holding the latest (or latest few) snapshots, each tagged with the stream version it reflects and a schema version for the state format.
- **Snapshot policy**: decides when to take a snapshot, for example every N events, when replay took longer than a threshold, or at a business boundary such as month end.
- **Repository**: the [Repository](../repository/) that hides all of this. Callers ask for an aggregate by identifier and never see whether it came from a snapshot.

Two rules keep the pattern safe. First, a snapshot that cannot be read (missing, corrupt, or written by an older schema version) is discarded and the aggregate is rebuilt from the full stream. Second, snapshots are disposable: you can delete them all at any time and the system still works, only slower.

This is different from the [Memento](../memento/) pattern, which captures an object's state so you can restore it later, for example to support undo. A memento usually replaces history; a snapshot sits on top of a complete history and only shortens the path to the present. It is also different from a [Materialized View](../materialized-view/), which is a read-side projection shaped for queries, often spanning many aggregates. A snapshot is a write-side cache of one aggregate's decision-making state.

## Structure

```mermaid
sequenceDiagram
    participant H as Command handler
    participant R as Repository
    participant S as Snapshot store
    participant E as Event store
    H->>R: load(skuId)
    R->>S: latest snapshot for skuId
    S-->>R: state at version 199,800
    R->>E: read events after 199,800
    E-->>R: 200 events
    R-->>H: aggregate at version 200,000
    H->>R: save(aggregate)
    R->>E: append new events, expected version 200,000
    R->>S: save snapshot (policy says yes)
```

The command handler talks only to the repository. The repository reads a snapshot if one exists, replays the tail of the stream, and returns a fully current aggregate together with its version. On save, it appends new events with an expected-version check and then, if the policy agrees, writes a fresh snapshot. The snapshot write happens after the events are committed, and its failure is logged rather than raised, because the events are already safe.

## Example

The inventory aggregate exposes `toSnapshot` and `fromSnapshot` so that the repository can save and restore its state. The state is a plain object, deliberately separate from the class, so that serialization is explicit.

```typescript
type InventoryEvent =
  | { type: "StockReceived"; quantity: number }
  | { type: "StockReserved"; reservationId: string; quantity: number }
  | { type: "ReservationReleased"; reservationId: string }
  | { type: "StockShipped"; reservationId: string };

interface InventoryState {
  onHand: number;
  reservations: Record<string, number>;
}

const SNAPSHOT_SCHEMA_VERSION = 2; // bump whenever InventoryState changes shape

export class InventoryItem {
  private state: InventoryState = { onHand: 0, reservations: {} };
  private pending: InventoryEvent[] = [];

  private constructor(public readonly skuId: string, public version: number) {}

  static empty(skuId: string): InventoryItem {
    return new InventoryItem(skuId, 0);
  }

  static fromSnapshot(skuId: string, state: InventoryState, version: number): InventoryItem {
    const item = new InventoryItem(skuId, version);
    item.state = structuredClone(state);
    return item;
  }

  toSnapshot(): InventoryState {
    return structuredClone(this.state);
  }

  get available(): number {
    const reserved = Object.values(this.state.reservations).reduce((a, b) => a + b, 0);
    return this.state.onHand - reserved;
  }

  reserve(reservationId: string, quantity: number): void {
    if (quantity <= 0) throw new Error("Quantity must be positive");
    if (quantity > this.available) throw new Error(`Only ${this.available} available`);
    this.raise({ type: "StockReserved", reservationId, quantity });
  }

  apply(event: InventoryEvent): void {
    const s = this.state;
    switch (event.type) {
      case "StockReceived":
        s.onHand += event.quantity;
        break;
      case "StockReserved":
        s.reservations[event.reservationId] = event.quantity;
        break;
      case "ReservationReleased":
        delete s.reservations[event.reservationId];
        break;
      case "StockShipped":
        s.onHand -= s.reservations[event.reservationId] ?? 0;
        delete s.reservations[event.reservationId];
        break;
    }
  }

  takePending(): InventoryEvent[] {
    const events = this.pending;
    this.pending = [];
    return events;
  }

  private raise(event: InventoryEvent): void {
    this.apply(event);
    this.pending.push(event);
  }
}
```

The repository owns the snapshot policy and the fallback rules. The event store and snapshot store are small interfaces so that the example does not depend on any particular product.

```typescript
interface StoredEvent { version: number; event: InventoryEvent }

interface EventStore {
  read(streamId: string, afterVersion: number): AsyncIterable<StoredEvent>;
  append(streamId: string, events: InventoryEvent[], expectedVersion: number): Promise<number>;
}

interface SnapshotRecord {
  streamId: string;
  version: number;
  schemaVersion: number;
  state: unknown;
  takenAt: string;
}

interface SnapshotStore {
  latest(streamId: string): Promise<SnapshotRecord | undefined>;
  save(record: SnapshotRecord): Promise<void>;
}

export class InventoryRepository {
  constructor(
    private readonly events: EventStore,
    private readonly snapshots: SnapshotStore,
    private readonly snapshotEvery = 500,
  ) {}

  async load(skuId: string): Promise<InventoryItem> {
    const streamId = `inventory-${skuId}`;
    const snapshot = await this.snapshots.latest(streamId).catch(() => undefined);

    const item =
      snapshot && snapshot.schemaVersion === SNAPSHOT_SCHEMA_VERSION
        ? InventoryItem.fromSnapshot(skuId, snapshot.state as InventoryState, snapshot.version)
        : InventoryItem.empty(skuId); // stale or missing snapshot: replay everything

    for await (const { version, event } of this.events.read(streamId, item.version)) {
      item.apply(event);
      item.version = version;
    }
    return item;
  }

  async save(item: InventoryItem): Promise<void> {
    const streamId = `inventory-${item.skuId}`;
    const events = item.takePending();
    if (events.length === 0) return;

    const before = item.version;
    item.version = await this.events.append(streamId, events, before);

    // Snapshot when this save crossed a multiple of snapshotEvery.
    if (Math.floor(item.version / this.snapshotEvery) > Math.floor(before / this.snapshotEvery)) {
      try {
        await this.snapshots.save({
          streamId,
          version: item.version,
          schemaVersion: SNAPSHOT_SCHEMA_VERSION,
          state: item.toSnapshot(),
          takenAt: new Date().toISOString(),
        });
      } catch (error) {
        console.warn(`snapshot failed for ${streamId}; events are safe`, error);
      }
    }
  }
}
```

A command handler using it looks no different from one without snapshots, which is the point.

```typescript
async function reserveStock(
  repo: InventoryRepository,
  skuId: string,
  reservationId: string,
  quantity: number,
): Promise<void> {
  const item = await repo.load(skuId);
  item.reserve(reservationId, quantity);
  await repo.save(item); // throws on a version conflict; the caller retries the command
}
```

Three details matter. The schema version check means that deploying a new `InventoryState` shape silently falls back to full replay until fresh snapshots are written, instead of loading garbage. The snapshot is written only after the append succeeded, so it never reflects events that were rejected. And the "crossed a multiple" test ensures a snapshot is taken even when a single save appends several events and skips over the exact boundary.

## When to use

- Some aggregates have streams long enough that loading them measurably hurts latency or throughput, and you have measured it.
- Long streams are a natural consequence of the domain, such as a bank account, a stock item, or a long-running subscription, rather than a modeling mistake.
- The aggregate's state is compact compared with its history, so a snapshot is much cheaper to read than the events it replaces.
- You need fast cold starts for aggregates that are loaded into memory by actor-style or stateful services.

## When to not use

- Your streams are short. Most aggregates in a well-modeled system have tens or hundreds of events, and replay is already fast.
- The stream is long because the aggregate boundary is wrong. An "account" that holds every transaction for ten years might be better modeled as a sequence of accounting periods, each its own stream that closes with a carried-forward balance.
- You need query-friendly read models. Build a [Materialized View](../materialized-view/) or projection instead; snapshots are for the write side.
- The state format changes constantly and you cannot afford the discipline of versioning and invalidating snapshots.
- As a substitute for an archive or retention policy. Snapshots do not let you delete old events unless you deliberately adopt that as a separate design decision.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Load time becomes roughly constant for long-lived aggregates | A second store to operate, back up, and monitor |
| Keeps the full event history as the source of truth | Snapshot schema must be versioned alongside the aggregate's code |
| Can be added later, behind the repository, without changing callers | A buggy snapshot can hide a bug in event handlers until the snapshot is discarded |
| Shortens the read-then-append window, reducing concurrency conflicts | Extra write work and storage, plus a policy to tune |
| Disposable: delete snapshots and the system rebuilds them | Tempts teams to skip fixing poor aggregate boundaries |

The central tension is between load speed and the purity of having one source of truth. Every snapshot is a cached interpretation of events by a particular version of your code. When that code changes, the cache can be wrong in ways that are hard to see, because a snapshot hides the replay that would have exposed the difference. Keep the tension manageable by treating snapshots strictly as a cache: version them, discard them freely, rebuild from events in tests, and never let any business logic depend on a snapshot existing.

## Implementation notes

- **Measure first.** Track the number of events replayed per load and the load duration. Snapshot only the stream categories where the numbers justify it.
- **Version the snapshot format.** Store a schema version with every snapshot and ignore snapshots with an unknown or older version. Upcasting old snapshots is possible but usually not worth it; rebuilding is simpler.
- **Snapshot asynchronously if writes are hot.** A background worker subscribed to the event stream can write snapshots out of band so that the command path never pays for them.
- **Keep a few, not one.** Retaining the last two or three snapshots per stream lets you recover from a bad one without full replay.
- **Test both paths.** A property-style test that builds an aggregate from full replay and from snapshot plus tail, and compares the results, catches state that is computed but not serialized.
- **Exclude derived and transient data.** Serialize only what the aggregate needs to make decisions. Caches, injected services, and pending events do not belong in a snapshot.
- **Closing the books is an alternative.** Many domains have natural periods. Ending a stream with a summary event and starting a new one keeps streams short without a separate snapshot store, which is often the cleaner choice.

## Known uses

- Axon Framework supports configurable snapshot triggers, for example after a threshold number of events, for event-sourced aggregates.
- Akka Persistence, and its open-source fork Apache Pekko Persistence, let persistent actors save snapshots to speed up recovery.
- Marten, the .NET document database and event store on PostgreSQL, can store aggregate projections that serve as snapshots.
- EventStoreDB (now KurrentDB) users commonly keep snapshots in a separate stream per aggregate; the vendor's blog discusses the trade-offs.

## Related patterns

- [Event Sourcing](../event-sourcing/): the pattern snapshots optimize; without event sourcing there is nothing to replay.
- [Aggregate](../aggregate/): the unit that is snapshotted; a good aggregate boundary often makes snapshots unnecessary.
- [Memento](../memento/): captures object state for later restoration, typically replacing history rather than summarizing it.
- [Materialized View](../materialized-view/): a read-side precomputed result, often spanning many aggregates, where a snapshot serves one aggregate's write side.
- [Optimistic Concurrency Control](../optimistic-concurrency-control/): the stream version stored in the snapshot is what makes the next append checkable.
- [Domain Event](../domain-event/): the facts the snapshot summarizes; a snapshot is never itself a domain event.
- [Versioned Value](../versioned-value/): the general idea of pairing a value with the version that produced it.

## References and further reading

- Greg Young, "CQRS Documents", 2010, which discusses event storage and rolling snapshots. <https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf>
- Martin Fowler, "Event Sourcing", martinfowler.com, 2005. <https://martinfowler.com/eaaDev/EventSourcing.html>
- Microsoft, "Event Sourcing pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing>
- Oskar Dudycz, "Snapshots in Event Sourcing", Event Store (Kurrent) blog, 2021. <https://www.kurrent.io/blog/snapshots-in-event-sourcing>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. Covers event-sourced aggregates and their persistence.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003.
- Marten documentation, "Aggregate Projections". <https://martendb.io/events/projections/aggregate-projections.html>
