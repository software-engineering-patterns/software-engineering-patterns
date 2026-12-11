---
title: Event-Carried State Transfer
slug: event-carried-state-transfer
category: distributed-systems
kind: pattern
summary: Publish events that carry the full relevant state of a changed entity, so consumers keep their own local copy and never need to call back the source service.
aliases:
  - ECST
  - Fat events
  - State transfer events
tags:
  - distributed-systems
  - microservices
  - event-driven
  - data-replication
  - availability
related:
  - transactional-outbox
  - domain-event
  - event-sourcing
  - command-query-responsibility-segregation
  - materialized-view
  - change-data-capture
  - database-per-service
  - denormalization
---

# Event-Carried State Transfer

## Summary

In Event-Carried State Transfer (ECST), a service that owns some data publishes an event every time that data changes, and the event carries the new state itself rather than only a pointer to it. Consumers store the parts they care about in a local replica and read from it directly. They no longer call the owner at request time, so they keep working when the owner is slow or down, in exchange for reading data that may be slightly stale.

## Also known as

ECST, fat events, state transfer events. Martin Fowler named the pattern in his 2017 article "What do you mean by 'Event-Driven'?", where he contrasts it with Event Notification, Event Sourcing, and CQRS.

## Intent

Let services use data owned by another service without synchronous queries, by replicating that data through events that are self-contained enough to update a local copy.

## Problem

An order service needs the customer's name, shipping address, and loyalty tier whenever it creates an order, prints a packing slip, or calculates a discount. The customer service owns that data. The straightforward design is a synchronous HTTP call: on every order, ask the customer service for customer `cus-311`.

This works until it does not. The order service's availability is now capped by the customer service's availability: if customers is down for a deploy, nobody can check out. Latency adds up, because every order pays for an extra network round trip. Load couples too: a sales spike in orders becomes a sales spike in customer lookups, and the customer team has to scale for traffic it does not generate. Add a dozen more consumers (shipping, billing, marketing, support) and the customer service becomes a hot spot that every other team depends on at runtime.

A first step toward decoupling is to publish a thin event, `CustomerAddressChanged { customerId }`, whenever data changes. This is Event Notification: the event says that something happened, and interested consumers call back to fetch the details. It removes polling, but the callback reintroduces exactly the runtime dependency you were trying to escape, and a burst of events produces a burst of callbacks.

## Context and forces

- **Each service owns its data.** Other services may not read its database directly (see [Database per Service](../database-per-service/)).
- **Runtime coupling hurts availability.** Every synchronous dependency multiplies failure probabilities and adds latency.
- **Many consumers need the same reference data.** Customers, products, and prices are read far more often than they change.
- **Staleness is often tolerable.** A shipping address that is two seconds old is fine for a packing slip; an account balance that is two seconds old may not be fine for a withdrawal.
- **Event schemas are contracts.** Putting more data in an event makes it more useful and also more expensive to change.
- **Consumers join late.** A new service needs the current state of all existing customers, not only the changes from now on.

## Solution

Make the source service publish events that carry the state consumers need. When a customer changes, publish a `CustomerUpdated` event that includes the customer's ID, a monotonically increasing version, and the full current snapshot of the fields other services use: name, addresses, tier, and so on. Use the [Transactional Outbox](../transactional-outbox/) or [Change Data Capture](../change-data-capture/) so every committed change produces an event.

Each consumer subscribes, keeps a local table shaped for its own needs (a [Materialized View](../materialized-view/) of someone else's data), and updates that table from each event. Because the event carries a full snapshot rather than a delta, a consumer can apply it with a simple upsert and can skip any event older than the version it already holds. Reads hit the local table, never the source.

For late joiners, give consumers a way to obtain the full current state: a log-compacted topic that retains the latest event per key (Apache Kafka supports this), a bulk export endpoint, or a replay of the event store.

The participants are:

- **Source service**: owns the data and publishes a state-carrying event on every change.
- **State event**: entity ID, version, and a snapshot of the shared fields.
- **Event channel**: a [publish-subscribe](https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern) topic, ideally keyed and compacted by entity ID.
- **Consumer replica**: a local, consumer-owned store containing only the fields that consumer needs.
- **Consumer logic**: reads the replica during normal request handling.

## Structure

```mermaid
flowchart LR
    CS[Customer service] -->|commit + outbox| CDB[(Customer DB)]
    CS -->|CustomerUpdated, full snapshot, v7| T[[customers topic, compacted by ID]]
    T --> OS[Order service]
    T --> SS[Shipping service]
    OS -->|upsert if newer| OR[(Order DB: customer replica)]
    SS -->|upsert if newer| SR[(Shipping DB: address replica)]
    U[Checkout request] --> OS
    OS -->|local read| OR
```

The customer service commits a change and publishes a snapshot event. Each consumer applies the snapshot to its own replica, ignoring anything older than what it already has. A checkout request is served entirely by the order service and its database, without touching the customer service.

## Example

The customer service publishes self-contained snapshots, and the order service maintains a replica with only the fields it needs, guarded by a version check so redelivered or out-of-order events cannot roll it backward.

```typescript
// Published contract, versioned independently of the customer service's tables.
interface CustomerUpdatedV1 {
  type: "CustomerUpdated";
  schemaVersion: 1;
  customerId: string;
  version: number; // increments on every change to this customer
  occurredAt: string;
  snapshot: {
    displayName: string;
    email: string;
    loyaltyTier: "standard" | "silver" | "gold";
    defaultShippingAddress: {
      line1: string;
      line2?: string;
      city: string;
      postalCode: string;
      country: string;
    } | null;
  };
}

interface QueryResult<R> { rows: R[]; rowCount: number | null }
interface SqlClient {
  query<R = unknown>(text: string, params?: unknown[]): Promise<QueryResult<R>>;
}

// Order service: a narrow local replica of customer data.
export class CustomerReplica {
  constructor(private readonly db: SqlClient) {}

  async apply(event: CustomerUpdatedV1): Promise<"applied" | "stale"> {
    const { customerId, version, snapshot } = event;
    const result = await this.db.query(
      `INSERT INTO customer_replica (customer_id, version, display_name, loyalty_tier, shipping_address)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (customer_id) DO UPDATE
         SET version = EXCLUDED.version,
             display_name = EXCLUDED.display_name,
             loyalty_tier = EXCLUDED.loyalty_tier,
             shipping_address = EXCLUDED.shipping_address
       WHERE customer_replica.version < EXCLUDED.version`,
      [customerId, version, snapshot.displayName, snapshot.loyaltyTier, JSON.stringify(snapshot.defaultShippingAddress)],
    );
    return result.rowCount === 0 ? "stale" : "applied";
  }

  async find(customerId: string): Promise<OrderCustomerView | undefined> {
    const { rows } = await this.db.query<{
      display_name: string;
      loyalty_tier: OrderCustomerView["loyaltyTier"];
      shipping_address: OrderCustomerView["shippingAddress"];
    }>(
      `SELECT display_name, loyalty_tier, shipping_address FROM customer_replica WHERE customer_id = $1`,
      [customerId],
    );
    const row = rows[0];
    return row && { customerId, displayName: row.display_name, loyaltyTier: row.loyalty_tier, shippingAddress: row.shipping_address };
  }
}

interface OrderCustomerView {
  customerId: string;
  displayName: string;
  loyaltyTier: CustomerUpdatedV1["snapshot"]["loyaltyTier"];
  shippingAddress: CustomerUpdatedV1["snapshot"]["defaultShippingAddress"];
}
```

The order service subscribes to the topic and uses the replica at checkout. Note that no code path calls the customer service.

```typescript
declare const orderDb: SqlClient;
declare function subscribe<T>(topic: string, handler: (event: T) => Promise<void>): void;

const customers = new CustomerReplica(orderDb);

subscribe<CustomerUpdatedV1>("customers", async (event) => {
  if (event.schemaVersion !== 1) return; // unknown future versions are handled by a newer deployment
  const outcome = await customers.apply(event);
  if (outcome === "stale") console.debug(`Ignored stale v${event.version} for ${event.customerId}`);
});

const discountByTier = { standard: 0, silver: 0.05, gold: 0.1 } as const;

export async function priceCheckout(customerId: string, subtotalCents: number) {
  const customer = await customers.find(customerId);
  if (!customer) {
    // The replica has not seen this customer yet (brand-new sign-up). Fail softly.
    return { subtotalCents, discountCents: 0, shipTo: null, note: "customer details pending" };
  }
  const discountCents = Math.round(subtotalCents * discountByTier[customer.loyaltyTier]);
  return { subtotalCents, discountCents, shipTo: customer.shippingAddress, note: null };
}
```

The version guard does two jobs at once. It makes the update idempotent, so a redelivered event is harmless, and it makes out-of-order delivery safe, because an older snapshot can never overwrite a newer one. That only works because each event carries the whole snapshot; with deltas such as "tier changed to gold", a missed or reordered event would corrupt the replica.

## When to use

- Several services read the same reference data (customers, products, prices, configuration) far more often than it changes.
- You want consumers to stay available and fast when the owning service is slow, deploying, or down.
- Consumers can tolerate reading data that is seconds or minutes stale.
- Consumers need the data in a different shape, or joined with their own data, which a local replica makes easy.
- You already publish events reliably, for example through a [Transactional Outbox](../transactional-outbox/), and want to get more value from them.

## When to not use

- Consumers must read the latest value at decision time, such as checking an account balance before a withdrawal or inventory before overselling a scarce item. Ask the owner, or let the owner make the decision.
- The data is large, changes constantly, or is rarely read by consumers. Replicating it everywhere costs more than the occasional call.
- The data is sensitive (payment details, health records). Copying it into many databases widens your compliance and breach surface; send only references and fetch on demand with authorization.
- Only one consumer reads the data, occasionally. A synchronous call with a [Cache-Aside](../cache-aside/) cache is simpler.
- You cannot invest in schema governance. Fat events become a widely shared contract, and uncontrolled changes break many consumers at once.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Removes runtime calls to the owner, improving availability and latency | Consumers read eventually consistent, possibly stale data |
| Shields the owner from read load generated by other services | Data is duplicated in many places, consuming storage and complicating deletion |
| Consumers shape the data to their needs and join it locally | Events become a broad contract that is harder to evolve than an API |
| Snapshot events with versions are simple, idempotent upserts | Late joiners need a bootstrap path (compaction, export, or replay) |
| Works naturally with logs that can be replayed | Sensitive fields leak into systems that do not need them |

The central tension is between autonomy and freshness. Every replica lets a consumer act without asking anyone, and every replica is a copy that lags behind the truth. Decide field by field: data that informs a decision ("ship to this address", "show this name") replicates well; data that is the decision ("is there enough money", "is this seat free") belongs with its owner. Keep events to the fields consumers actually need, so the contract stays small enough to evolve.

## Implementation notes

- **Prefer full snapshots over deltas.** Snapshots make updates idempotent and order-tolerant, and let a consumer recover from a missed event with the next one.
- **Carry a version per entity.** A per-entity counter or the source's commit sequence lets consumers discard stale events. Timestamps from different machines are not reliable for this.
- **Partition by entity ID.** Keyed partitions keep events for one entity in order, which reduces stale updates to rare cases.
- **Plan for bootstrap and rebuild.** A log-compacted topic keyed by entity ID retains the latest state of every entity, so a new consumer can read it from the beginning. Otherwise provide a bulk export.
- **Publish deletions.** Send a tombstone event when an entity is deleted, so replicas forget it. This matters for privacy regulations that require erasure.
- **Version the schema.** Add fields compatibly, never repurpose them, and use a schema registry or contract tests across producers and consumers.
- **Expose staleness.** Record when each replica row was last updated and alert when a consumer falls behind the topic.
- **Distinguish from neighbors.** Event Notification carries only an ID and expects callbacks; ECST carries the state and expects none. [Event Sourcing](../event-sourcing/) stores events as the owner's source of truth, whereas ECST events are a replication feed from a conventional database. [Command Query Responsibility Segregation](../command-query-responsibility-segregation/) separates read and write models, often within one service; ECST distributes read models across services. A [Domain Event](../domain-event/) describes a business occurrence and may be thin; an ECST event is designed for state replication and is deliberately fat.

## Known uses

- Apache Kafka's log compaction is designed for this style: it retains the latest record per key so that consumers can restore full state from a topic.
- Debezium and similar Change Data Capture tools publish row-level change events that include the full after-image of the row, which downstream services use as state transfer events.
- Many organizations replicate product catalogs, customer profiles, and pricing to downstream services through state-carrying events on Kafka or cloud pub/sub services, a practice discussed in Fowler's article and in Kleppmann's work on stream processing.

## Related patterns

- [Transactional Outbox](../transactional-outbox/): publishes state events atomically with the change that caused them.
- [Change Data Capture](../change-data-capture/): an alternative way to emit state from the owner's database.
- [Domain Event](../domain-event/): business events that may be thin; ECST events are fat by design.
- [Event Sourcing](../event-sourcing/): events as the system of record, not as a replication feed.
- [Command Query Responsibility Segregation](../command-query-responsibility-segregation/): separate read models; ECST builds them in other services.
- [Materialized View](../materialized-view/): what each consumer's replica effectively is.
- [Database per Service](../database-per-service/): the data ownership rule that makes replication necessary.
- [Denormalization](../denormalization/): the same trade of duplication for read speed, within one database.

## References and further reading

- Martin Fowler, "What do you mean by 'Event-Driven'?", martinfowler.com, 2017. The article that named the pattern. <https://martinfowler.com/articles/201701-event-driven.html>
- Martin Fowler, "Event Sourcing", martinfowler.com, 2005. <https://martinfowler.com/eaaDev/EventSourcing.html>
- Martin Fowler, "CQRS", martinfowler.com, 2011. <https://martinfowler.com/bliki/CQRS.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapter 11, "Stream Processing".
- Chris Richardson, *Microservices Patterns*, Manning, 2018. <https://www.manning.com/books/microservices-patterns>
- Apache Kafka documentation, "Log Compaction". <https://kafka.apache.org/documentation/#compaction>
- Debezium documentation, "Outbox Event Router". <https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 8, "Domain Events". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Wikipedia, "Event-driven architecture". <https://en.wikipedia.org/wiki/Event-driven_architecture>
