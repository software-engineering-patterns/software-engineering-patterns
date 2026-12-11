---
title: Event Sourcing
slug: event-sourcing
category: architecture
kind: pattern
summary: Store every change to an entity as an immutable event in an append-only log, and derive current state by replaying those events.
aliases: []
tags:
  - data
  - audit
  - domain-driven-design
  - persistence
related:
  - command-query-responsibility-segregation
  - snapshot-event-sourcing
  - domain-event
  - aggregate
  - event-driven-architecture
  - event-carried-state-transfer
  - transactional-outbox
  - memento
---

# Event Sourcing

## Summary

Event sourcing stores the history of an entity rather than its latest state. Every change is recorded as an immutable event, such as `StockReceived` or `StockReserved`, appended to a per-entity stream, and the current state is computed by replaying the stream. You gain a complete, trustworthy history, the ability to ask what the state was at any past moment, and a natural source of events for other parts of the system. You pay with a very different persistence model that is harder to query, evolve, and explain.

## Intent

Make the sequence of business facts the system of record, so that state is a derived, reproducible view of what happened rather than a mutable value that forgets how it got there.

## Problem

A distribution company tracks stock levels per product per warehouse in a `stock` table with one row per item and an `on_hand` column. Orders reserve stock, receipts add to it, and cycle counts correct it. Every operation reads the row, computes a new number, and writes it back.

One Monday, the warehouse reports that a pallet of 240 drills is physically on the shelf while the system says 12. Finance wants to know when the number went wrong and which operation did it. The table cannot say: it holds only the latest value. The team adds an `audit` table written by a trigger, then discovers that some code paths bypass the trigger, that the audit rows record column changes rather than business intent ("on_hand changed from 252 to 12" rather than "reservation for order 5531 confirmed"), and that nobody trusts the audit table as much as the main one, because it is a side effect.

Other requests pile up. Analysts want to know how long stock typically sits reserved before shipping. A new reporting service needs a feed of every stock change. A bug in the reservation code over-reserved stock for three days, and the team needs to recompute what the correct levels would have been. All of these are questions about history, and a model that overwrites state has thrown that history away.

## Context and forces

- **History has business value.** Audit, dispute resolution, analytics, and debugging all want to know what happened, in order, and why.
- **A separate audit trail drifts.** When the log is a by-product of the state, the two can disagree, and the state wins by default.
- **Other systems need change notifications.** Publishing changes reliably alongside state updates is hard when they are two separate writes.
- **Queries want current state.** Most screens ask "how many are on hand now?", which a raw event log answers poorly.
- **Events are forever.** Once recorded, an event's shape must stay readable, even as the domain model changes for years.
- **Concurrency still matters.** Two reservations must not both succeed against the last unit in stock.

## Solution

Treat events as the source of truth. For each entity (typically an [Aggregate](../aggregate/)) keep an append-only stream of events. To handle a command, load the stream, fold the events into the current state, decide which new events the command produces, and append them. Never update or delete an event; corrections are new events, like an accountant's adjusting entry rather than an eraser.

The participants are:

- **Events**: immutable records of business facts, named in the past tense, carrying the data needed to apply them.
- **Event stream**: the ordered events for one entity, identified by a stream id such as `stock-WH1-DRILL-18V`.
- **Event store**: an [append-only](https://en.wikipedia.org/wiki/Append-only) database of streams that supports reading a stream and appending with an expected version, which gives you [optimistic concurrency control](https://en.wikipedia.org/wiki/Optimistic_concurrency_control).
- **Aggregate**: a pure function from past events to current state (often called `evolve` or `apply`), plus decision logic that turns a command and the current state into new events.
- **Projections**: subscribers that read events and build query-friendly read models, which is why event sourcing so often travels with [CQRS](../command-query-responsibility-segregation/).
- **Snapshots** (optional): periodic saved states that let long streams load quickly; see [Snapshot Event Sourcing](../snapshot-event-sourcing/).

Be clear about how this differs from neighboring ideas. [Event-Driven Architecture](../event-driven-architecture/) uses events to *communicate* between components; event sourcing uses them to *persist* state, and a system can do either without the other. [Event-Carried State Transfer](../event-carried-state-transfer/) is about putting enough data in integration events that consumers need not call back. An audit log records changes beside the state; in event sourcing, the log *is* the state. Martin Fowler's original description from 2005 also stresses the payoff: with the full log you can rebuild state from scratch, query state at any point in time, and replay events with corrected logic.

## Structure

```mermaid
sequenceDiagram
    participant C as Command handler
    participant S as Event store
    participant A as Aggregate (fold)
    participant P as Projection
    C->>S: read stream stock-WH1-DRILL-18V
    S-->>C: events 1..n (version n)
    C->>A: fold events, then decide(command)
    A-->>C: new events
    C->>S: append(new events, expectedVersion n)
    S-->>C: ok, or concurrency conflict
    S-->>P: new events (subscription)
    P->>P: update read model
```

The command handler reads the stream and notes its version. It rebuilds state by folding the events, asks the aggregate to decide, and appends the resulting events only if the stream is still at the version it read. If another writer appended first, the store rejects the append and the handler reloads and tries again. Projections subscribe to the store and build the current-state views that queries use.

## Example

The domain is stock for one product in one warehouse. Events are plain, serializable objects. State is derived by a pure `evolve` function, and decisions are pure functions too, which makes the core logic trivial to test.

```typescript
type StockEvent =
  | { type: "StockReceived"; quantity: number; purchaseOrderId: string }
  | { type: "StockReserved"; quantity: number; orderId: string }
  | { type: "ReservationReleased"; orderId: string }
  | { type: "StockShipped"; orderId: string }
  | { type: "StockCounted"; countedOnHand: number; countedBy: string };

interface RecordedEvent {
  streamId: string;
  version: number;
  recordedAt: string;
  event: StockEvent;
}

interface StockState {
  onHand: number;
  reservations: Map<string, number>; // orderId -> quantity
}

const initialState = (): StockState => ({ onHand: 0, reservations: new Map() });

function evolve(state: StockState, event: StockEvent): StockState {
  const reservations = new Map(state.reservations);
  switch (event.type) {
    case "StockReceived":
      return { onHand: state.onHand + event.quantity, reservations };
    case "StockReserved":
      reservations.set(event.orderId, event.quantity);
      return { onHand: state.onHand, reservations };
    case "ReservationReleased":
      reservations.delete(event.orderId);
      return { onHand: state.onHand, reservations };
    case "StockShipped": {
      const quantity = reservations.get(event.orderId) ?? 0;
      reservations.delete(event.orderId);
      return { onHand: state.onHand - quantity, reservations };
    }
    case "StockCounted":
      return { onHand: event.countedOnHand, reservations };
  }
}

const available = (s: StockState): number =>
  s.onHand - [...s.reservations.values()].reduce((sum, q) => sum + q, 0);

function reserve(state: StockState, orderId: string, quantity: number): StockEvent[] {
  if (state.reservations.has(orderId)) return []; // already reserved: idempotent
  if (quantity <= 0) throw new Error("Quantity must be positive");
  if (available(state) < quantity) {
    throw new Error(`Only ${available(state)} available, ${quantity} requested`);
  }
  return [{ type: "StockReserved", quantity, orderId }];
}
```

The event store needs only two operations. This in-memory version shows the essential contract, including the expected-version check that prevents two writers from both reserving the last units.

```typescript
class ConcurrencyError extends Error {}

interface EventStore {
  read(streamId: string): Promise<RecordedEvent[]>;
  append(streamId: string, expectedVersion: number, events: StockEvent[]): Promise<number>;
}

class InMemoryEventStore implements EventStore {
  private readonly streams = new Map<string, RecordedEvent[]>();

  async read(streamId: string): Promise<RecordedEvent[]> {
    return [...(this.streams.get(streamId) ?? [])];
  }

  async append(streamId: string, expectedVersion: number, events: StockEvent[]): Promise<number> {
    const stream = this.streams.get(streamId) ?? [];
    if (stream.length !== expectedVersion) {
      throw new ConcurrencyError(`${streamId} is at ${stream.length}, expected ${expectedVersion}`);
    }
    const recordedAt = new Date().toISOString();
    for (const event of events) {
      stream.push({ streamId, version: stream.length + 1, recordedAt, event });
    }
    this.streams.set(streamId, stream);
    return stream.length;
  }
}

async function handle(
  store: EventStore,
  streamId: string,
  decide: (state: StockState) => StockEvent[],
  attempts = 3,
): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    const history = await store.read(streamId);
    const state = history.reduce((s, r) => evolve(s, r.event), initialState());
    const newEvents = decide(state);
    if (newEvents.length === 0) return;
    try {
      await store.append(streamId, history.length, newEvents);
      return;
    } catch (error) {
      if (!(error instanceof ConcurrencyError) || attempt >= attempts) throw error;
    }
  }
}

// Usage
const store = new InMemoryEventStore();
const drills = "stock-WH1-DRILL-18V";

await handle(store, drills, () => [{ type: "StockReceived", quantity: 252, purchaseOrderId: "po-311" }]);
await handle(store, drills, (s) => reserve(s, "ord-5531", 240));
await handle(store, drills, () => [{ type: "ReservationReleased", orderId: "ord-5531" }]);

// "When did the number change, and why?" is now a read, not an investigation.
for (const r of await store.read(drills)) {
  console.log(r.version, r.recordedAt, r.event.type);
}

// State as of any version: fold only the first n events.
const asOfVersion = (events: RecordedEvent[], n: number) =>
  events.slice(0, n).reduce((s, r) => evolve(s, r.event), initialState());
console.log(available(asOfVersion(await store.read(drills), 2))); // 12
```

Every question from the problem section now has a direct answer. The stream shows exactly which operations changed stock and why. A projection subscribed to the store can feed the reporting service. And if the reservation code had a bug, you can fix `reserve`, keep the historical events, and replay them into corrected read models.

## When to use

- The history of changes is part of the business: ledgers, inventory, bookings, claims, orders, anything where people ask "how did we get here?"
- You need a reliable [audit trail](https://en.wikipedia.org/wiki/Audit_trail) that cannot drift from the data it describes.
- Several downstream consumers need every change, and publishing those changes reliably from a state-based model is proving hard.
- You want to answer temporal questions ("what did we know on March 3?") or rebuild views with corrected logic.
- The domain is already modeled around [Domain Events](../domain-event/), and the team understands aggregates and eventual consistency.

## When to not use

- Simple CRUD data where only the current value matters, such as user preferences or reference data.
- The team needs ad hoc queries across entities and has no appetite for building and operating projections.
- Data must be truly erased on request (for example under privacy law) and you have no plan for it. Append-only logs and erasure conflict; techniques such as crypto-shredding exist but add work.
- Entities with extremely long, busy streams and no natural point to close or snapshot them.
- As a whole-system default. Like [CQRS](../command-query-responsibility-segregation/), it pays off in specific bounded contexts and costs everywhere else.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Complete, trustworthy history and audit trail by construction | A persistence model unfamiliar to most developers and tools |
| State at any point in time can be reconstructed | Current-state queries need projections, so reads are eventually consistent |
| Events feed projections, integrations, and analytics directly | Event schemas are permanent and need versioning and upcasting |
| Bugs can be fixed and views rebuilt by replay | Long streams load slowly without snapshots |
| Appends are simple and contention is visible through versions | Erasing personal data, and fixing bad events, require special techniques |

The central tension is between the value of history and the cost of living with it. Overwriting state is simple because it forgets; event sourcing remembers everything, and so every decision about an event's name and shape becomes a long-term commitment. Teams that succeed with it keep events small, named in the language of the business, and versioned deliberately, and they invest early in projection tooling. Teams that struggle usually adopted it everywhere for its elegance rather than where history earned its keep.

## Implementation notes

- **Name events in business language and past tense.** `ReservationReleased` tells a story; `StockRowUpdated` does not.
- **Keep `evolve` pure and total.** It must never throw for an event that was already accepted, or you can no longer load the stream.
- **Version event schemas.** Add fields compatibly, and use upcasters that transform old event shapes into new ones on read rather than rewriting history.
- **Use snapshots only when measured.** Most streams are short. When they are not, store a snapshot every N events; see [Snapshot Event Sourcing](../snapshot-event-sourcing/).
- **Publish from the store, not beside it.** Projections and integrations should read the event store's subscription or global log, which avoids dual writes. If you must publish to a separate broker, use a [Transactional Outbox](../transactional-outbox/).
- **Separate internal and integration events.** Domain events in a stream are private to the aggregate; publish a stable, deliberately designed contract to other services.
- **Test with given, when, then.** Given these past events, when this command arrives, then expect these new events (or this error). The pure functions above make such tests one-liners.

## Known uses

- Accounting ledgers and version control systems such as Git apply the same idea: the current state is derived from an immutable history of changes.
- EventStoreDB (now KurrentDB), a database designed for event-sourced streams, created by Greg Young's company.
- Axon Framework and Marten (an event store on PostgreSQL for .NET) provide event-sourced aggregates and projections.
- Microsoft's Azure Architecture Center documents the pattern with guidance on consistency and event versioning.

## Related patterns

- [Command Query Responsibility Segregation](../command-query-responsibility-segregation/): the usual way to serve current-state queries from an event-sourced system.
- [Snapshot Event Sourcing](../snapshot-event-sourcing/): speeds up loading long streams by saving periodic state.
- [Domain Event](../domain-event/): the business facts that event sourcing stores.
- [Aggregate](../aggregate/): the consistency boundary that owns each event stream.
- [Event-Driven Architecture](../event-driven-architecture/): uses events for communication; complementary but distinct from using them for storage.
- [Event-Carried State Transfer](../event-carried-state-transfer/): integration events that carry state to other services.
- [Transactional Outbox](../transactional-outbox/): reliable publication when the event store and broker are separate.
- [Memento](../memento/): captures state snapshots for undo; event sourcing captures the changes instead.

## References and further reading

- Martin Fowler, "Event Sourcing", martinfowler.com, 2005. <https://martinfowler.com/eaaDev/EventSourcing.html>
- Greg Young, "CQRS Documents", 2010. Covers event sourcing as the storage model behind CQRS. <https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf>
- Microsoft, "Event Sourcing pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing>
- Chris Richardson, "Pattern: Event sourcing", microservices.io. <https://microservices.io/patterns/data/event-sourcing.html>
- Martin Fowler, "What do you mean by Event-Driven?", martinfowler.com, 2017. <https://martinfowler.com/articles/201701-event-driven.html>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. Appendix A covers aggregates with event sourcing.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. Chapter 11 discusses event sourcing and change streams.
