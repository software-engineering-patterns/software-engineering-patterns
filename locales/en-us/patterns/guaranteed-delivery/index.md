---
title: Guaranteed Delivery
slug: guaranteed-delivery
category: enterprise-integration
kind: pattern
summary: Persist each message at every hop until the next hop has safely stored it, so that a crash or restart anywhere along the way cannot lose it.
aliases:
  - Reliable messaging
  - Persistent messaging
  - Durable messaging
  - Store and forward
tags:
  - messaging
  - reliability
  - durability
  - integration
related:
  - transactional-outbox
  - transactional-client
  - idempotent-receiver
  - durable-subscriber
  - dead-letter-channel
  - message-store
  - messaging
  - retry
---

# Guaranteed Delivery

## Summary

Guaranteed Delivery makes the messaging system write each message to durable storage before it acknowledges receiving it, and keep it there until the next hop confirms that it has stored or processed the message in turn. If the sender, the broker, or the receiver crashes, the message is still on disk somewhere and delivery resumes after restart. The price is latency, disk, and the near certainty that some messages will be delivered more than once.

## Also known as

Reliable messaging, persistent messaging, durable messaging. The underlying technique is [store and forward](https://en.wikipedia.org/wiki/Store_and_forward). JMS calls it the `PERSISTENT` delivery mode.

## Intent

Ensure that once a sender has handed a message to the messaging system, the message survives process crashes, broker restarts, and network partitions, and is eventually delivered to its receiver.

## Problem

An online shop's order service publishes `OrderPlaced` to a queue. The fulfillment service consumes it and reserves stock; the billing service consumes a copy and captures payment. By default many brokers keep queued messages in memory, because memory is fast.

On a busy Friday the broker host is restarted for an emergency kernel patch. Twelve hundred `OrderPlaced` messages were sitting in memory. They are gone. Customers received order confirmation emails, but their orders will never ship and their cards will never be charged. Nobody notices until customers call.

The same loss can happen at other hops. The order service may crash after committing the order but before the broker accepted the message. The fulfillment service may take a message off the queue, acknowledge it at once, and then crash before reserving stock. Each hop is a place where a message lives in exactly one volatile memory, and every one of them is a chance to lose it.

## Context and forces

- **Messaging is asynchronous.** The sender moves on before the receiver acts, so the sender cannot notice a loss and resend later unless something tracks it.
- **Processes and machines fail.** Crashes, restarts, deployments, and power loss are routine at scale, not exceptional.
- **Durability costs time.** Writing to disk and waiting for an fsync, or for replicas to confirm, adds milliseconds to every message.
- **Durability costs space.** If a receiver is down for hours, the messages for it accumulate on disk and you must plan capacity for the backlog.
- **Exactly-once delivery is not achievable across a network in general.** As the [Two Generals' Problem](https://en.wikipedia.org/wiki/Two_Generals%27_Problem) shows, a sender that does not hear back cannot know whether the message arrived. Avoiding loss therefore means accepting duplicates.
- **Some messages are cheap to lose.** A stock ticker update replaced by the next one a second later does not deserve the cost.

## Solution

Make every hop store the message durably before it acknowledges it, and delete it only after the next hop acknowledges in turn. The chain of custody is never broken: at every moment, at least one durable store holds the message.

The participants are:

- **Sender**: the application that creates the message. It must not consider the message sent until the messaging system confirms it is stored.
- **Sender-side store**: on the sender's machine or, more commonly today, a table in the sender's own database (the [Transactional Outbox](../transactional-outbox/)), so that the business change and the message are recorded atomically.
- **Broker with persistent channels**: writes each message to a durable log or queue, often replicated, before confirming to the sender. Durable queues, persistent messages, and publisher confirms (or producer acknowledgments) together provide this.
- **Receiver**: acknowledges a message only after it has finished processing it, or after recording it in its own durable store. Until then, the broker keeps it and redelivers it after a crash.
- **Duplicate handling**: because a lost acknowledgment leads to a redelivery, the receiver must be an [Idempotent Receiver](../idempotent-receiver/).

What the pattern guarantees is "at least once," not "exactly once." Deliveries that look exactly-once in some products are at-least-once delivery combined with deduplication on a message identifier, which is the same idea moved into the infrastructure.

Guaranteed Delivery is about messages surviving failures. A [Durable Subscriber](../durable-subscriber/) is a different concern: it ensures a publish-subscribe subscriber does not miss messages published while it was disconnected. You usually need both on topics: persistent messages on durable subscriptions.

## Structure

```mermaid
sequenceDiagram
    participant S as Order service
    participant DB as Orders DB (outbox)
    participant R as Relay
    participant B as Broker (durable queue)
    participant F as Fulfillment
    S->>DB: commit order + outbox row (one transaction)
    R->>DB: read unsent rows
    R->>B: publish persistent message
    B->>B: write to disk and replicas
    B-->>R: publisher confirm
    R->>DB: mark row sent
    B->>F: deliver
    F->>F: reserve stock (idempotent)
    F-->>B: ack
    B->>B: delete message
```

The order and its outgoing message are committed together. A relay publishes unsent rows as persistent messages and marks them sent only after the broker confirms that the message is safely stored. The broker delivers the message to fulfillment and deletes it only after fulfillment acknowledges. A crash at any step leaves the message in a durable store, from which it is resent. A crash between "broker confirmed" and "row marked sent" causes the relay to publish the message again, which is why fulfillment must tolerate duplicates.

## Example

This relay drains an outbox table and publishes with broker confirmation. It handles the three sender-side failure cases: the broker rejects the message, the confirm never comes, or the relay crashes mid-batch.

```typescript
interface OutboxRow {
  id: string;            // also used as the message id for deduplication
  destination: string;
  payload: string;
  createdAt: Date;
  attempts: number;
}

interface OutboxStore {
  claimUnsent(limit: number, leaseMs: number): Promise<OutboxRow[]>;
  markSent(id: string): Promise<void>;
  recordFailure(id: string, error: string): Promise<void>;
}

interface ConfirmingPublisher {
  // Resolves only after the broker has durably stored the message (publisher confirm / acks=all).
  publishPersistent(
    destination: string,
    body: string,
    options: { messageId: string; timeoutMs: number },
  ): Promise<void>;
}

export class OutboxRelay {
  constructor(
    private readonly outbox: OutboxStore,
    private readonly publisher: ConfirmingPublisher,
    private readonly options = { batchSize: 100, leaseMs: 30_000, confirmTimeoutMs: 5_000, idleMs: 250 },
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const rows = await this.outbox.claimUnsent(this.options.batchSize, this.options.leaseMs);
      if (rows.length === 0) {
        await new Promise((resolve) => setTimeout(resolve, this.options.idleMs));
        continue;
      }
      const results = await Promise.allSettled(rows.map((row) => this.publishOne(row)));
      results.forEach((result, i) => {
        if (result.status === "rejected") console.warn(`outbox ${rows[i].id} not sent: ${String(result.reason)}`);
      });
    }
  }

  private async publishOne(row: OutboxRow): Promise<void> {
    try {
      await this.publisher.publishPersistent(row.destination, row.payload, {
        messageId: row.id,
        timeoutMs: this.options.confirmTimeoutMs,
      });
    } catch (error) {
      // Unconfirmed: it may or may not be stored. Leave the row unsent and try again later.
      await this.outbox.recordFailure(row.id, String(error));
      throw error;
    }
    // Crash here, and the next claim republishes: receivers dedupe on messageId.
    await this.outbox.markSent(row.id);
  }
}
```

The application writes the order and the outbox row in one database transaction, so a message exists if and only if the order does.

```typescript
interface Tx {
  query(sql: string, params: unknown[]): Promise<{ rowCount: number }>;
}
interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

interface PlaceOrder {
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

export async function placeOrder(db: Database, command: PlaceOrder): Promise<string> {
  const orderId = crypto.randomUUID();
  const totalCents = command.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  await db.transaction(async (tx) => {
    await tx.query(
      "insert into orders (id, customer_id, total_cents, status) values ($1, $2, $3, 'placed')",
      [orderId, command.customerId, totalCents],
    );
    await tx.query(
      "insert into outbox (id, destination, payload, created_at, attempts) values ($1, $2, $3, now(), 0)",
      [crypto.randomUUID(), "orders.placed", JSON.stringify({ orderId, ...command, totalCents })],
    );
  });
  return orderId;
}
```

On the receiving side, fulfillment acknowledges only after its work commits, and records processed message identifiers in the same transaction as the stock reservation so a redelivery becomes a no-op.

```typescript
interface Delivered { messageId: string; body: string }
interface Ackable {
  ack(message: Delivered): Promise<void>;
  nack(message: Delivered): Promise<void>;
}

export async function onOrderPlaced(db: Database, channel: Ackable, message: Delivered): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      const inserted = await tx.query(
        "insert into processed_messages (message_id) values ($1) on conflict do nothing",
        [message.messageId],
      );
      if (inserted.rowCount === 0) return; // duplicate delivery: already handled
      const order = JSON.parse(message.body) as { orderId: string; lines: { sku: string; quantity: number }[] };
      for (const line of order.lines) {
        await tx.query(
          "insert into reservations (order_id, sku, quantity) values ($1, $2, $3) on conflict (order_id, sku) do nothing",
          [order.orderId, line.sku, line.quantity],
        );
      }
    });
    await channel.ack(message); // only now may the broker forget the message
  } catch (error) {
    await channel.nack(message);
    throw error;
  }
}
```

On the infrastructure side, the queue must be declared durable, messages must be published as persistent, and the broker should replicate them. In RabbitMQ that means durable quorum queues, persistent delivery mode, and publisher confirms. In Apache Kafka it means a replication factor of at least three, `acks=all` on producers, and a sensible `min.insync.replicas`.

## When to use

- Losing a message means losing money, an order, a legal record, or a customer's trust.
- Senders and receivers run on infrastructure that restarts routinely: containers, autoscaled hosts, rolling deployments.
- Receivers may be offline for extended periods and must catch up when they return.
- You coordinate a business process across services with messages, as in a [Saga](../saga/), where a lost step leaves the process stuck halfway.
- You need an audit trail showing that every business event reached its consumers.

## When to not use

- For telemetry, metrics, or presence updates where the next message supersedes the last and occasional loss is harmless.
- When end-to-end latency matters more than completeness, such as real-time game state or live video signaling.
- When receivers cannot be made idempotent and duplicates would be worse than loss. Fix idempotency first; the pattern guarantees duplicates sooner or later.
- When a synchronous request with an immediate error to the user is simpler and acceptable. A failed form submission the user can retry may beat an elaborate delivery pipeline.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Messages survive crashes, restarts, and failovers | Each message costs disk writes, replication, and higher latency |
| Receivers can be offline without losing data | Backlogs consume storage and must be sized for the longest outage |
| Makes asynchronous workflows trustworthy | Delivery becomes at-least-once, so every receiver needs duplicate handling |
| Decouples sender availability from receiver availability | More moving parts: outbox relays, confirms, durable stores to operate |
| Pairs with dead lettering to account for every message | Poison messages are retained, too, and need a dead letter policy |

The central tension is between completeness and cost. Every guarantee you add (fsync per message, synchronous replication, outbox tables, confirms) buys resistance to another failure mode and charges you in latency and operations. Decide per channel. Business events that represent money or commitments deserve the full chain. Operational chatter does not. Once you choose guaranteed delivery, accept its consequence honestly: design every receiver for duplicates rather than chasing exactly-once delivery through ever more coordination.

## Implementation notes

- **Check every hop.** A durable queue does not help if messages are published non-persistent, or if consumers use automatic acknowledgment. Reliability is only as strong as the weakest hop.
- **Use confirms.** Without publisher confirms or producer acknowledgments, a broker crash right after accepting a message can still lose it.
- **Avoid distributed transactions where you can.** [Two-phase commit](https://en.wikipedia.org/wiki/Two-phase_commit_protocol) between your database and the broker works on paper but is slow, poorly supported in modern brokers, and fragile. An outbox achieves atomicity with a local transaction. See [Transactional Client](../transactional-client/) for the classic transactional alternative.
- **Dedupe on a stable identifier.** Generate the message identifier once, when the message is created, and keep it across retries and relays.
- **Plan backlog capacity.** Size disk and retention for the longest receiver outage you intend to survive, and alert well before it fills.
- **Bound retries.** Pair guaranteed delivery with a [Dead Letter Channel](../dead-letter-channel/) so that a message that can never be processed does not get redelivered forever.
- **Test with chaos.** Kill the broker, the relay, and the consumer at random points during a load test, then reconcile: every order must have exactly one reservation.

## Known uses

- JMS (now Jakarta Messaging) defines `PERSISTENT` and `NON_PERSISTENT` delivery modes, with persistent as the default.
- RabbitMQ provides durable queues, persistent messages, quorum queues replicated with Raft, and publisher confirms; its reliability guide describes how to combine them.
- Apache Kafka stores every record in a replicated, durable log; producers set `acks=all` to wait until all in-sync replicas have it.
- Azure Service Bus stores messages durably and offers peek-lock receive, where a message is removed only when the receiver completes it, plus duplicate detection by message identifier.
- Amazon SQS stores messages redundantly across multiple servers and redelivers a message whose visibility timeout expires without deletion.

## Related patterns

- [Transactional Outbox](../transactional-outbox/): the usual way to make the sender's hop durable and atomic with its business data.
- [Transactional Client](../transactional-client/): the classic alternative, where sending and receiving join a transaction.
- [Idempotent Receiver](../idempotent-receiver/): mandatory partner, because guaranteed delivery means at-least-once delivery.
- [Durable Subscriber](../durable-subscriber/): keeps a subscription alive while the subscriber is offline; complements message persistence.
- [Dead Letter Channel](../dead-letter-channel/): where guaranteed messages go when they cannot be delivered at all.
- [Message Store](../message-store/): keeps a durable copy for audit and replay beyond the queue's own retention.
- [Messaging](../messaging/): the integration style that this pattern makes dependable.
- [Retry](../retry/): the sender-side mechanism that resends unconfirmed messages.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Guaranteed Delivery", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/GuaranteedMessaging.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapter 11, "Stream Processing". <https://www.oreilly.com/library/view/designing-data-intensive-applications/9781491903063/>
- Chris Richardson, "Pattern: Transactional outbox", microservices.io. <https://microservices.io/patterns/data/transactional-outbox.html>
- RabbitMQ documentation, "Reliability Guide". <https://www.rabbitmq.com/docs/reliability>
- RabbitMQ documentation, "Consumer Acknowledgements and Publisher Confirms". <https://www.rabbitmq.com/docs/confirms>
- Apache Kafka documentation, "Message Delivery Semantics". <https://kafka.apache.org/documentation/#semantics>
- Microsoft, "Duplicate detection", Azure Service Bus documentation. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/duplicate-detection>
- Oracle, `javax.jms.DeliveryMode`, Java EE 7 API documentation. <https://docs.oracle.com/javaee/7/api/javax/jms/DeliveryMode.html>
- Wikipedia, "Reliable messaging". <https://en.wikipedia.org/wiki/Reliable_messaging>
