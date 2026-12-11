---
title: Sequential Convoy
slug: sequential-convoy
category: cloud
kind: pattern
summary: Process related messages strictly in order, one at a time per group, while different groups are processed in parallel.
aliases:
  - Message Sessions
  - Ordered Message Groups
tags:
  - messaging
  - ordering
  - concurrency
  - scalability
related:
  - competing-consumers
  - resequencer
  - message-sequence
  - singular-update-queue
  - idempotent-receiver
  - priority-queue
  - sharding
  - dead-letter-channel
---

# Sequential Convoy

## Summary

A sequential convoy groups related messages by a key, such as an order ID, and guarantees that the messages in each group are handled one at a time, in the order they were sent. Different groups are independent, so many consumers can work in parallel without ever processing two messages for the same group at once. You get ordering where it matters and scale everywhere else.

## Also known as

Message sessions (Azure Service Bus), message groups (Amazon SQS FIFO and Apache ActiveMQ), and ordering keys (Google Cloud Pub/Sub). The name "sequential convoy" comes from Microsoft BizTalk Server, where a convoy is a set of related messages that must be routed to the same orchestration instance.

## Intent

Preserve [first in, first out (FIFO)](https://en.wikipedia.org/wiki/FIFO_(computing_and_electronics)) order within each logical group of messages while keeping the system horizontally scalable across groups.

## Problem

An order-management system receives a stream of events from the storefront: an order is created, a line is added, a line's quantity is changed, a discount is applied, and the order is submitted. Each event modifies the order's state, and each makes sense only after the ones before it. Applying "change quantity of line 3" before "add line 3" fails; applying "submit" before "apply discount" charges the customer the wrong amount.

The events for thousands of orders arrive interleaved on one queue. With a single consumer, ordering is trivially correct, but one consumer handles about 200 events per second and Black Friday brings 3,000. With [Competing Consumers](../competing-consumers/), throughput scales, but two workers can pull consecutive events for the same order and process them simultaneously, or the second one can finish first. The team tried adding a version number to each event and having consumers reject events that arrive early, which only turned ordering bugs into a storm of retries.

Global ordering across every order is unnecessary. Order 1001 does not care about order 1002. What the system needs is ordering per order, with as much parallelism across orders as the hardware allows.

## Context and forces

- **Ordering usually matters only within a group.** An account, a device, an order, or a document has its own history; unrelated entities do not.
- **Throughput requires parallelism.** A single consumer cannot keep up with peak load.
- **Parallel consumers break order.** Without coordination, competing consumers reorder messages for the same entity.
- **Per-group throughput is capped.** Sequential processing means a group can go only as fast as one message at a time.
- **One bad message can block its group.** If a message keeps failing, everything behind it in that group waits; this is [head-of-line blocking](https://en.wikipedia.org/wiki/Head-of-line_blocking).
- **Group sizes are uneven.** A few very busy groups can dominate a consumer while others sit idle.

## Solution

Give every message a category key that identifies its group, and make sure that at any moment at most one consumer holds the right to process each group. Within a group, the consumer handles messages strictly in arrival order and does not take the next message until the current one is finished. Across groups, consumers work in parallel.

There are two common ways to enforce this:

- **Broker-managed groups (sessions).** The broker tracks groups itself. A consumer asks for "the next available group," receives an exclusive, time-limited lock on it, and reads that group's messages in order. When the group is idle or the consumer releases it, another consumer can take it. Azure Service Bus sessions, Amazon SQS FIFO message groups, and Google Cloud Pub/Sub ordering keys work this way.
- **Partition-based assignment.** The producer hashes the key to one of a fixed number of partitions, each partition is an ordered log, and each partition is assigned to exactly one consumer at a time. Apache Kafka and Azure Event Hubs work this way. Ordering holds per partition, and therefore per key, but unrelated keys that hash to the same partition also wait for each other.

The participants are:

- **Producer**: sets the category key on every message, for example the order ID.
- **Broker or partitioned log**: preserves order within each group and grants exclusive access to one consumer at a time.
- **Consumer**: acquires a group, processes its messages one by one, settles each one (complete or fail), and renews or releases the lock.
- **Poison message handling**: decides what happens to a message that keeps failing, because it blocks the rest of its group.

## Structure

```mermaid
flowchart LR
    P[Storefront] -->|key = orderId| Q[[Queue with groups]]
    Q -->|group 1001: lock| C1[Consumer 1]
    Q -->|group 1002: lock| C2[Consumer 2]
    Q -->|group 1003: lock| C2
    Q -->|group 1004: lock| C3[Consumer 3]
    C1 -->|in order| S[(Order state)]
    C2 -->|in order| S
    C3 -->|in order| S
```

Messages for many orders are interleaved in one queue. The broker hands each group to a single consumer at a time. Consumer 2 holds two groups and processes each sequentially, possibly interleaving between them, while consumers 1 and 3 work in parallel on other groups. If consumer 1 crashes, its lock on group 1001 expires and another consumer resumes that group at the first unsettled message.

## Example

This TypeScript worker processes order events through a session-style broker interface, similar to what Service Bus and other brokers expose. Each worker handles several sessions concurrently, but never more than one message per session at a time.

```typescript
type OrderEvent =
  | { type: "OrderCreated"; orderId: string; customerId: string }
  | { type: "LineAdded"; orderId: string; lineId: string; sku: string; quantity: number; unitPriceCents: number }
  | { type: "QuantityChanged"; orderId: string; lineId: string; quantity: number }
  | { type: "DiscountApplied"; orderId: string; percent: number }
  | { type: "OrderSubmitted"; orderId: string };

interface SessionMessage<T> { messageId: string; sequenceNumber: bigint; deliveryCount: number; body: T }

interface SessionReceiver<T> {
  readonly sessionId: string;
  receive(maxWaitMs: number): Promise<SessionMessage<T> | undefined>; // next message in this session, in order
  complete(message: SessionMessage<T>): Promise<void>;
  abandon(message: SessionMessage<T>): Promise<void>;       // stays at the head of the session
  deadLetter(message: SessionMessage<T>, reason: string): Promise<void>;
  close(): Promise<void>;                                   // releases the session lock
}

interface SessionBroker<T> {
  acceptNextSession(maxWaitMs: number): Promise<SessionReceiver<T> | undefined>;
  send(sessionId: string, body: T): Promise<void>;
}

export class ConvoyWorker {
  constructor(
    private readonly broker: SessionBroker<OrderEvent>,
    private readonly handle: (event: OrderEvent) => Promise<void>,
    private readonly maxConcurrentSessions = 8,
    private readonly maxDeliveries = 5,
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    const loops = Array.from({ length: this.maxConcurrentSessions }, () => this.sessionLoop(signal));
    await Promise.all(loops);
  }

  private async sessionLoop(signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const session = await this.broker.acceptNextSession(5_000);
      if (!session) continue; // no idle sessions with messages right now
      try {
        await this.drain(session, signal);
      } finally {
        await session.close();
      }
    }
  }

  private async drain(session: SessionReceiver<OrderEvent>, signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const message = await session.receive(1_000);
      if (!message) return; // session idle: release it so others can be served

      try {
        await this.handle(message.body); // strictly one at a time within this session
        await session.complete(message);
      } catch (error) {
        if (message.deliveryCount >= this.maxDeliveries) {
          // Park the poison message so the rest of this order can move on.
          await session.deadLetter(message, String(error));
          continue;
        }
        await session.abandon(message);
        return; // back off: release the session and let the lock time pass
      }
    }
  }
}
```

Producers only have to set the key. The handler can assume that events for one order arrive in order, which keeps it simple:

```typescript
interface OrderState { customerId: string; lines: Map<string, { quantity: number; unitPriceCents: number }>; discountPercent: number; submitted: boolean }

declare const orders: { load(id: string): Promise<OrderState | undefined>; save(id: string, s: OrderState): Promise<void> };
declare const broker: SessionBroker<OrderEvent>;
declare function chargeCustomer(customerId: string, cents: number, idempotencyKey: string): Promise<void>;

export async function publish(event: OrderEvent): Promise<void> {
  await broker.send(event.orderId, event); // the order ID is the convoy key
}

async function applyOrderEvent(event: OrderEvent): Promise<void> {
  if (event.type === "OrderCreated") {
    await orders.save(event.orderId, { customerId: event.customerId, lines: new Map(), discountPercent: 0, submitted: false });
    return;
  }
  const order = await orders.load(event.orderId);
  if (!order) throw new Error(`Order ${event.orderId} not found`); // cannot happen if order is preserved

  switch (event.type) {
    case "LineAdded":
      order.lines.set(event.lineId, { quantity: event.quantity, unitPriceCents: event.unitPriceCents });
      break;
    case "QuantityChanged": {
      const line = order.lines.get(event.lineId);
      if (!line) throw new Error(`Line ${event.lineId} missing on order ${event.orderId}`);
      line.quantity = event.quantity;
      break;
    }
    case "DiscountApplied":
      order.discountPercent = event.percent;
      break;
    case "OrderSubmitted": {
      if (order.submitted) return; // redelivery after a crash: already done
      const subtotal = [...order.lines.values()].reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
      const total = Math.round(subtotal * (1 - order.discountPercent / 100));
      await chargeCustomer(order.customerId, total, `submit:${event.orderId}`);
      order.submitted = true;
      break;
    }
  }
  await orders.save(event.orderId, order);
}

const worker = new ConvoyWorker(broker, applyOrderEvent, 16);
const controller = new AbortController();
void worker.run(controller.signal);
```

Notice what the handler does not contain: no version checks, no "event arrived too early" retries, no locking around the order record. The convoy gives it exclusive, ordered access to each order. It still has to be idempotent, because a crash between handling a message and completing it causes redelivery, which is why the charge carries an idempotency key and the submit step checks the `submitted` flag.

## When to use

- Messages describe changes to an entity, and applying them out of order corrupts that entity's state.
- Ordering matters within each entity or group, but not across groups.
- You need more throughput than a single consumer can provide, and there are many active groups at any time.
- Your broker supports sessions, message groups, ordering keys, or keyed partitions.
- You want to avoid distributed locks on each entity by making the messaging layer grant exclusive access instead.

## When to not use

- Messages are independent and can be processed in any order. Plain [Competing Consumers](../competing-consumers/) give more throughput with less machinery.
- You need total ordering across all messages. That requires a single sequential consumer, such as a [Singular Update Queue](../singular-update-queue/), and accepting its throughput limit.
- Messages arrive out of order from the producers themselves. The broker can only preserve the order it received; use a [Resequencer](../resequencer/) to restore order first.
- A few keys carry most of the traffic. A single hot group is limited to one-at-a-time throughput, and no number of consumers will help.
- Urgent messages must overtake routine ones. That is the job of a [Priority Queue](../priority-queue/), which reorders by design.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Correct per-group ordering without application-level locks | Throughput per group is limited to one message at a time |
| Scales across groups by adding consumers | A failing message blocks every later message in its group |
| Handlers become simpler: no early-arrival or version-conflict logic | Hot keys create stragglers that dominate latency |
| Broker locks and lock timeouts handle consumer crashes | Requires broker features that not every queue has |
| Clear unit of parallelism for capacity planning | Choosing the key is a design decision that is hard to change later |

The central tension is between ordering and throughput. The finer the key, the more parallelism you get, but the weaker the ordering guarantee: keying by order ID orders events within an order but not between two orders from the same customer. The coarser the key, the stronger the ordering, and the more traffic queues behind a single lock. Pick the smallest group whose internal order your business logic depends on, measure the busiest keys, and keep per-message processing time short, because in a convoy that time directly sets the speed limit for every group.

## Implementation notes

- **Choose the key from the invariant.** Ask which messages would corrupt state if reordered. That set defines the group; anything larger wastes parallelism.
- **Handle poison messages explicitly.** Decide whether a repeatedly failing message is dead-lettered so its group moves on, as in the example, or whether the whole group is parked because later messages depend on it. For financial ledgers, parking the group is usually safer. See [Dead Letter Channel](../dead-letter-channel/).
- **Keep handlers idempotent.** Sessions guarantee order and exclusivity, not exactly-once delivery. A lock can expire while a slow handler is still running, and the next consumer will see the same message again. See [Idempotent Receiver](../idempotent-receiver/).
- **Renew or size locks for the slowest message.** If handling can exceed the session lock duration, renew the lock or the broker will hand the group to someone else mid-flight.
- **Release idle groups.** A consumer that holds a session with no messages starves other groups of that consumer's slot. The example returns as soon as a receive times out.
- **Beware partition-based convoys during rebalancing.** When partitions move between consumers, in-flight work can be processed twice. Commit offsets only after processing.
- **Test ordering under failure.** Inject crashes between handling and completing, and assert that each entity's final state matches a sequential replay of its events.

## Known uses

- Azure Service Bus message sessions, which the Azure Architecture Center uses as the reference implementation of this pattern.
- Amazon SQS FIFO queues, where messages sharing a message group ID are delivered in order and one group is processed at a time.
- Google Cloud Pub/Sub ordering keys, which deliver messages with the same key in the order they were published.
- Apache Kafka, where records with the same key go to the same partition and each partition is consumed by one member of a consumer group.
- Microsoft BizTalk Server sequential convoys, which correlate related messages to a single orchestration instance and process them in order.

## Related patterns

- [Competing Consumers](../competing-consumers/): scales consumption but gives up ordering; Sequential Convoy restores ordering per group on top of it.
- [Resequencer](../resequencer/): reorders messages that arrived out of sequence; a convoy preserves the order that already exists.
- [Message Sequence](../message-sequence/): numbers the parts of one large logical message; a convoy orders a stream of separate messages about one entity.
- [Singular Update Queue](../singular-update-queue/): one thread applies all updates in order; a convoy is the same idea applied per group.
- [Idempotent Receiver](../idempotent-receiver/): makes redelivery harmless, which ordered processing still needs.
- [Priority Queue](../priority-queue/): reorders by urgency, which conflicts with convoy ordering inside a group.
- [Sharding](../sharding/): partitions data by key in the same way a convoy partitions messages, and the two often share the key.
- [Dead Letter Channel](../dead-letter-channel/): where poison messages go so their group can continue.

## References and further reading

- Microsoft, "Sequential Convoy pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sequential-convoy>
- Microsoft, "Message sessions", Azure Service Bus documentation. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-sessions>
- Microsoft, "Sequential Convoys", BizTalk Server documentation. <https://learn.microsoft.com/en-us/biztalk/core/sequential-convoys>
- Amazon Web Services, "Using the message group ID with Amazon SQS FIFO Queues", Amazon SQS Developer Guide. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/using-messagegroupid-property.html>
- Google Cloud, "Order messages", Pub/Sub documentation. <https://cloud.google.com/pubsub/docs/ordering>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. See "Competing Consumers" and "Resequencer". <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Resequencer.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. Chapter 11 discusses ordering in partitioned logs. <https://dataintensive.net/>
- Apache Kafka documentation. <https://kafka.apache.org/documentation/>
