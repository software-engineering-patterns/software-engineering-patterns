---
title: Idempotent Receiver
slug: idempotent-receiver
category: enterprise-integration
kind: pattern
summary: Design a message receiver so that processing the same message twice has the same effect as processing it once.
aliases:
  - Idempotent Consumer
  - Deduplicating consumer
tags:
  - messaging
  - idempotence
  - reliability
  - integration
related:
  - idempotency-key
  - guaranteed-delivery
  - dead-letter-channel
  - competing-consumers
  - transactional-client
  - correlation-identifier
  - retry
  - message-store
---

# Idempotent Receiver

## Summary

An Idempotent Receiver is a message consumer that can safely receive the same message more than once. It either recognizes and discards duplicates, or it handles messages whose meaning makes repetition harmless. Because almost every practical messaging system delivers "at least once", this is the receiver's half of the bargain that makes reliable messaging correct.

## Also known as

Idempotent Consumer (the name Chris Richardson uses on microservices.io and the name Apache Camel uses). Some teams call the mechanism a deduplicating consumer or an "inbox".

## Intent

Make the effect of handling a message independent of how many times that message arrives, so that the messaging system and the sender are free to redeliver whenever they are unsure whether a message got through.

## Problem

Picture a billing service that consumes `PaymentCaptured` messages from a queue and credits the customer's account balance. The consumer reads a message, updates the balance in its database, and then acknowledges the message to the broker. One day the consumer process is killed by a deployment between the database commit and the acknowledgment. The broker never heard the acknowledgment, so after the visibility timeout it hands the message to another consumer instance. The account is credited twice.

Nothing here is a bug in the broker. A broker cannot know whether a consumer that went silent did the work or not, so it does the only safe thing and delivers again. Senders face the same uncertainty: a producer that times out waiting for a publish confirmation will usually resend, and if the first publish actually landed, the queue now holds two copies. Retries in the network, redrives from a [Dead Letter Channel](../dead-letter-channel/), and replays after an outage all produce duplicates too.

You cannot fix this by making delivery "exactly once" from end to end. This is a version of the [Two Generals' Problem](https://en.wikipedia.org/wiki/Two_Generals%27_Problem): over an unreliable link, sender and receiver can never be sure that both sides agree a message was handled. What you can do is make duplicates harmless at the place where the side effect happens.

## Context and forces

- **At-least-once is the norm.** Most brokers (Amazon SQS standard queues, RabbitMQ, Kafka consumer groups, Azure Service Bus in peek-lock mode) redeliver unacknowledged messages. Losing a message is usually worse than seeing it twice, so the system is tuned toward duplicates.
- **Acknowledgment and side effect are separate steps.** Whatever order you choose, a crash between them leaves one side out of date.
- **Some operations are naturally idempotent.** "Set the shipping address to X" can run twice safely; "add 50 dollars to the balance" cannot.
- **Remembering costs storage.** Tracking every processed message ID forever is expensive; forgetting too early lets late duplicates through.
- **Concurrency complicates the check.** With [Competing Consumers](../competing-consumers/), two instances may receive the same message at the same moment, so "check then act" needs an atomic guard.
- **The receiver often does more than write to its own database.** Calls to external systems, emails, and outgoing messages are side effects that a local transaction cannot roll back.

## Solution

Give each message a stable identity, and make the receiver's handling of a given identity happen at most once in effect. There are two broad ways to get there, and Hohpe and Woolf name both.

1. **Explicit deduplication.** The receiver keeps a record of message identifiers it has already processed. On arrival it checks the record; if the ID is present, it acknowledges the message and does nothing else. If not, it processes the message and records the ID in the same atomic unit of work as the business change.
2. **Idempotent message semantics.** Design messages so that repetition is harmless: send absolute values ("balance is now 150") or state transitions with guards ("mark invoice 77 paid if it is open") rather than deltas ("add 50"). Version numbers and conditional updates fall into this category.

In practice you mix the two. Semantic idempotence is cheaper and more robust where the domain allows it; explicit deduplication covers the rest.

The participants are:

- **Sender**: assigns a unique, stable message ID, ideally derived from the business event (for example the payment ID) so that a resend carries the same ID.
- **Channel**: delivers at least once and may reorder or duplicate.
- **Idempotent receiver**: wraps the business handler with the duplicate check.
- **Processed-message store**: a table, key-value store, or log of handled IDs, with a retention period longer than the longest plausible redelivery window.
- **Business handler**: the code that performs the side effect, unaware of duplicates.

The key design rule is atomicity. Recording "I processed message M" and applying M's effect must commit together. If they commit separately, a crash between them recreates the original problem.

## Structure

```mermaid
sequenceDiagram
    participant B as Broker
    participant R as Idempotent receiver
    participant S as Processed-message store
    participant H as Business handler
    B->>R: deliver message (id = m-42)
    R->>S: begin transaction; insert m-42
    alt id not seen before
        R->>H: handle(message)
        H-->>R: done
        R->>S: commit
        R->>B: acknowledge
    else id already present (unique violation)
        R->>S: rollback
        R->>B: acknowledge (duplicate, no effect)
    end
```

The receiver opens one database transaction, tries to insert the message ID into a table with a unique constraint, and runs the business logic in the same transaction. A duplicate fails the insert, so the receiver rolls back and acknowledges without side effects. Two concurrent copies of the same message race on the unique constraint, and only one can win. The acknowledgment comes last, after the commit, so a crash before it causes a redelivery that the store will reject.

## Example

The billing service below consumes `PaymentCaptured` messages. It stores processed IDs in a `processed_messages` table with a primary key on `(consumer, message_id)`, inside the same transaction that credits the balance. The database client is a thin interface so that the example stays independent of a specific driver.

```typescript
interface Tx {
  query<T = unknown>(sql: string, params: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}
interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

interface InboundMessage<T> {
  id: string;          // stable ID set by the sender
  type: string;
  body: T;
  ack(): Promise<void>;
  nack(): Promise<void>;
}

interface PaymentCaptured {
  paymentId: string;
  accountId: string;
  amountCents: number;
  currency: string;
}

type Handler<T> = (tx: Tx, message: InboundMessage<T>) => Promise<void>;

export class IdempotentReceiver<T> {
  constructor(
    private readonly db: Database,
    private readonly consumerName: string,
    private readonly handler: Handler<T>,
    private readonly log: (event: string, data: Record<string, unknown>) => void = () => {},
  ) {}

  async receive(message: InboundMessage<T>): Promise<void> {
    try {
      const processed = await this.db.transaction(async (tx) => {
        const insert = await tx.query(
          `INSERT INTO processed_messages (consumer, message_id, processed_at)
           VALUES ($1, $2, now())
           ON CONFLICT (consumer, message_id) DO NOTHING`,
          [this.consumerName, message.id],
        );
        if (insert.rowCount === 0) return false; // already handled
        await this.handler(tx, message);
        return true;
      });
      if (!processed) this.log("duplicate-discarded", { id: message.id, type: message.type });
      await message.ack();
    } catch (error) {
      // Transaction rolled back, so neither the effect nor the ID was stored.
      this.log("processing-failed", { id: message.id, error: String(error) });
      await message.nack();
    }
  }
}

const creditAccount: Handler<PaymentCaptured> = async (tx, { body }) => {
  const result = await tx.query(
    `UPDATE accounts SET balance_cents = balance_cents + $1
     WHERE id = $2 AND currency = $3`,
    [body.amountCents, body.accountId, body.currency],
  );
  if (result.rowCount !== 1) throw new Error(`Unknown account ${body.accountId}`);
  await tx.query(
    `INSERT INTO ledger_entries (account_id, payment_id, amount_cents) VALUES ($1, $2, $3)`,
    [body.accountId, body.paymentId, body.amountCents],
  );
};

declare const db: Database;
declare function subscribe<T>(queue: string, onMessage: (m: InboundMessage<T>) => Promise<void>): void;

const receiver = new IdempotentReceiver<PaymentCaptured>(db, "billing.credit-account", creditAccount, (event, data) =>
  console.info(JSON.stringify({ event, ...data })),
);

subscribe<PaymentCaptured>("payments.captured", (message) => receiver.receive(message));
```

A few choices are deliberate. `ON CONFLICT DO NOTHING` makes the check and the claim a single atomic statement, so two consumer instances racing on the same message cannot both proceed. The consumer name is part of the key, because two different services that both consume `PaymentCaptured` must each process it once. The acknowledgment happens only after the commit. The ledger insert also gives you a second line of defense: a unique index on `ledger_entries.payment_id` would reject a duplicate credit even if the message ID were somehow different, which is semantic idempotence based on the business key.

A periodic job deletes rows from `processed_messages` older than the retention window, for example 14 days when the broker's maximum retention is 7 days.

## When to use

- Your broker or transport guarantees at-least-once delivery, which is nearly always the case.
- Handling a message has a side effect that must not repeat: money moves, stock is reserved, an email is sent, an order is created.
- You redrive messages from a dead letter queue or replay a stream after an incident.
- Senders retry publishes on timeout, so duplicates can enter the channel before the broker ever sees an acknowledgment.
- You run [Competing Consumers](../competing-consumers/) and a slow consumer can lose its lease while another instance picks up the same message.

## When to not use

- The handler is already naturally idempotent, for example it overwrites a cache entry or upserts a projection by key with a version check. A dedupe table adds cost without benefit.
- Duplicate effects are harmless and cheap, such as recomputing a metric or refreshing a search index entry.
- The broker offers deduplication that covers your whole failure window and you only care about duplicate publishes (for example, Amazon SQS FIFO queues within their five-minute deduplication interval). Be honest about consumer-side redelivery, though, which broker-side deduplication usually does not cover.
- You are designing a synchronous HTTP API where the client controls retries. There the [Idempotency Key](../idempotency-key/) pattern, which stores the response for a client-supplied key and returns it on retry, is the better fit.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Makes at-least-once delivery behave like exactly-once processing for the receiver's own state | Requires a stable, sender-assigned message ID, which not every producer provides |
| Lets brokers, senders, and operators retry and redrive freely | Adds a write per message and a table that must be pruned |
| Handles concurrent duplicates when backed by a unique constraint | Only covers side effects inside the same transaction as the dedupe record |
| Keeps the business handler unaware of delivery semantics | A retention window that is too short lets late duplicates through |

The central tension is between the scope of the guarantee and its cost. A dedupe record in the same database transaction as the business change is cheap and airtight, but only for that database. The moment the handler calls a payment provider, sends an email, or publishes another message, the transaction can no longer cover the effect. You then need to push idempotence outward: pass the message ID as an idempotency key to the external API, publish outgoing messages through a [Transactional Outbox](../transactional-outbox/) so they commit with the dedupe record, or accept a documented "possibly twice" for low-stakes effects like notifications.

## Implementation notes

- **Choose the ID carefully.** A broker-assigned delivery ID changes on every publish, so it does not catch duplicate publishes. Prefer an ID set by the producer, ideally derived from the business event, and carry it in a header. See [Correlation Identifier](../correlation-identifier/) for the related idea of IDs that link replies to requests.
- **Acknowledge after commit.** Acknowledging first turns duplicates into losses.
- **Handle poison messages.** If the handler fails deterministically, the message comes back forever. Limit deliveries and route failures to a [Dead Letter Channel](../dead-letter-channel/).
- **Think about ordering.** Deduplication does not reorder. If an older update can arrive after a newer one, use version numbers so the receiver ignores stale state, or put a [Resequencer](../resequencer/) upstream.
- **Separate "in progress" from "done" for long work.** When the effect cannot share a transaction, some implementations store a status (`in-progress`, `completed`) with an expiry, so a crash mid-way lets a later delivery retry rather than being treated as finished.
- **Do not rely on a cache alone.** An in-memory set or a [Bloom filter](https://en.wikipedia.org/wiki/Bloom_filter) can cheaply reject obvious duplicates, but evictions and restarts lose memory. Treat them as an optimization in front of the durable check.
- **Test the crash windows.** Kill the consumer after commit and before acknowledge, and deliver the same message to two instances at once. Both tests should leave exactly one ledger entry.

## Known uses

- Apache Camel's Idempotent Consumer EIP, with pluggable repositories backed by memory, files, JDBC, Redis, and others.
- Spring Integration's `IdempotentReceiverInterceptor`, which uses a metadata store to discard or flag duplicates.
- Powertools for AWS Lambda offers an idempotency utility that records handler results in DynamoDB keyed by a hash of the event.
- NServiceBus Outbox stores incoming message IDs and outgoing messages in the business database transaction to deduplicate handling.
- Azure Service Bus duplicate detection and Amazon SQS FIFO deduplication remove duplicate sends within a time window at the broker; they complement, rather than replace, receiver-side idempotence.

## Related patterns

- [Idempotency Key](../idempotency-key/): the request-response counterpart, where a client-supplied key lets an API return the original result on retry.
- [Guaranteed Delivery](../guaranteed-delivery/): the reason duplicates exist; reliable delivery and idempotent receipt work as a pair.
- [Dead Letter Channel](../dead-letter-channel/): redriving from it is safe only when the receiver is idempotent.
- [Competing Consumers](../competing-consumers/): concurrent consumers make the atomic duplicate check necessary.
- [Transactional Client](../transactional-client/): lets the receiver commit the dedupe record, the effect, and the acknowledgment as one unit where the broker supports it.
- [Transactional Outbox](../transactional-outbox/): extends the same transaction to cover the messages the receiver sends.
- [Retry](../retry/): retries on the sending side are safe only because the receiver tolerates them.
- [Message Store](../message-store/): a related store of messages kept for analysis, rather than IDs kept for deduplication.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 10, "Messaging Endpoints", introduces Idempotent Receiver. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Idempotent Receiver", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/IdempotentReceiver.html>
- Chris Richardson, "Pattern: Idempotent Consumer", microservices.io. <https://microservices.io/patterns/communication-style/idempotent-consumer.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018. <https://www.manning.com/books/microservices-patterns>
- Apache Camel documentation, "Idempotent Consumer". <https://camel.apache.org/components/latest/eips/idempotentConsumer-eip.html>
- Spring Integration reference documentation, "Idempotent Receiver Enterprise Integration Pattern". <https://docs.spring.io/spring-integration/reference/handler-advice/idempotent-receiver.html>
- Microsoft, "Duplicate detection", Azure Service Bus documentation. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/duplicate-detection>
- Amazon Web Services, "Exactly-once processing in Amazon SQS", Amazon SQS Developer Guide. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues-exactly-once-processing.html>
- Powertools for AWS Lambda (TypeScript), "Idempotency". <https://docs.powertools.aws.dev/lambda/typescript/latest/features/idempotency/>
- Particular Software, "Outbox", NServiceBus documentation. <https://docs.particular.net/nservicebus/outbox/>
