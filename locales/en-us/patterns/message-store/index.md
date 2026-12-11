---
title: Message Store
slug: message-store
category: enterprise-integration
kind: pattern
summary: Capture a copy of every message, or the parts of it you care about, in a central queryable store without slowing down or coupling the live message flow.
aliases:
  - Message Archive
  - Message Log
tags:
  - messaging
  - system-management
  - observability
  - auditing
related:
  - wire-tap
  - message-history
  - control-bus
  - event-sourcing
  - dead-letter-channel
  - guaranteed-delivery
  - correlation-identifier
  - claim-check
---

# Message Store

## Summary

A message store keeps a durable, queryable record of the messages that flow through an integration solution. Components (or a [Wire Tap](../wire-tap/)) send a copy of each message to a separate channel, and a dedicated consumer writes those copies to a database. You can then answer questions like "what happened to order 4711?" or "how many claims did we process per hour last Tuesday?" without touching the live channels or the components on them.

## Also known as

Message Archive, Message Log. Cloud products call similar features "archive", "capture", or "replay" storage.

## Intent

Give operators, auditors, and analysts a central place to report against message traffic while keeping the messaging system itself loosely coupled and transient. Messages on a channel disappear once they are consumed; the message store is where their memory lives.

## Problem

Picture an insurance company that routes claims through a chain of services: intake, fraud scoring, adjudication, and payout. They talk through queues on a [message broker](https://en.wikipedia.org/wiki/Message-oriented_middleware). A customer calls to say a claim submitted three days ago never paid out. The support engineer opens the broker console and finds nothing, because every queue is empty. That is what queues are supposed to look like: messages are delivered, acknowledged, and gone.

So the engineer starts grepping. Intake logs show the claim arrived. Fraud scoring logs are on a different cluster and use a different identifier. Adjudication logs rotated yesterday. Two hours later, someone discovers that the fraud scorer emitted the claim with a status code the adjudicator silently ignored.

The same gap shows up elsewhere. Finance wants the number of claims paid per region per day. Compliance wants proof of exactly what data was sent to the payment processor, and when. An architect wants to know the median time a claim spends between intake and payout. None of these questions can be answered from a channel, because channels hold messages only until somebody reads them, and none should be answered by adding reporting code to every service on the path.

## Context and forces

- **Channels are transient by design.** A broker that kept every message forever would be a database, and a slow one. Consumed messages should leave the channel.
- **Loose coupling hides the big picture.** Each component knows only its own inputs and outputs. Nobody owns the end-to-end view.
- **Reporting must not slow the main flow.** Writing to an audit table synchronously inside every handler adds latency and a new way to fail.
- **Messages can be large and sensitive.** Storing full payloads multiplies storage cost and puts [personal data](https://en.wikipedia.org/wiki/Personal_data) in one more place you must secure and eventually delete.
- **Different questions need different shapes.** An auditor wants the exact bytes. An analyst wants a few indexed fields. An operator wants everything for one correlation identifier.
- **The store must not become a second system of record by accident.** Once people can query it, they will start building features on top of it.

## Solution

Send a duplicate of each interesting message to a separate channel and have a single consumer, the message store, persist it. The original message continues on its way untouched. Because the copy travels asynchronously, in a fire-and-forget fashion, writing to the store does not delay the primary flow.

The participants are:

- **Instrumented channels or components.** Either the sending component publishes a copy itself, or a [Wire Tap](../wire-tap/) inserted into a channel does it transparently.
- **Store channel.** A dedicated channel that carries the copies. Hohpe and Woolf treat it as part of the [Control Bus](../control-bus/), the management side of the system.
- **Message store consumer.** Reads the store channel, extracts what you decided to keep, and writes it to durable storage.
- **Storage.** A relational table, a document database, an object store, or an append-only log, chosen by how you will query it.
- **Query and reporting interface.** Dashboards, ad hoc queries, or an operator tool that looks up a message by its [Correlation Identifier](../correlation-identifier/).

The key design decision is what to store. Keeping the full message gives you replay and forensic detail at the cost of storage and privacy exposure. Keeping only headers and a few business keys gives cheap, fast reporting but no way to reconstruct the payload. Many teams store a generic envelope (message ID, correlation ID, channel, timestamp, message type) plus the payload as an opaque blob with a short retention, and promote a handful of fields to indexed columns.

A message store is distinct from [Message History](../message-history/). Message history travels inside the message and records which components it passed through; it helps the next component and the final recipient. A message store sits outside the flow and remembers messages after they are gone. The two combine well: if each message carries its history, the store can reconstruct the path without joining many records.

It is also distinct from [Event Sourcing](../event-sourcing/). In event sourcing, the stored events are the system of record and the application rebuilds its state from them. A message store is a secondary, observational copy; if you deleted it, the business would keep running.

## Structure

```mermaid
flowchart LR
    Intake[Claim intake] --> Q1[(claims.received)]
    Q1 --> WT1{Wire Tap}
    WT1 --> Fraud[Fraud scoring]
    WT1 -. copy .-> SC[(store channel)]
    Fraud --> Q2[(claims.scored)]
    Q2 --> WT2{Wire Tap}
    WT2 --> Adj[Adjudication]
    WT2 -. copy .-> SC
    SC --> MS[Message store consumer]
    MS --> DB[(Message database)]
    DB --> Ops[Operator lookup and reports]
```

Each wire tap forwards the message to its normal destination and sends a copy to the shared store channel. The message store consumer is the only reader of that channel. It writes each record to the database, where operators and reports query it. Nothing on the main path waits for the database.

## Example

The application side has two halves: a small publisher that sends copies, and the consumer that persists them. The broker client is abstracted behind an interface so the code stays vendor-neutral.

```typescript
export interface Envelope<T = unknown> {
  messageId: string;
  correlationId: string;
  messageType: string;
  channel: string;
  sentAt: string; // ISO 8601
  headers: Record<string, string>;
  body: T;
}

export interface Publisher {
  publish(channel: string, message: Envelope): Promise<void>;
}

// A wire tap around a publisher: forward first, then copy without waiting.
export class TappedPublisher implements Publisher {
  constructor(
    private readonly inner: Publisher,
    private readonly storeChannel: string,
    private readonly onCopyError: (error: unknown) => void = () => {},
  ) {}

  async publish(channel: string, message: Envelope): Promise<void> {
    await this.inner.publish(channel, message);
    this.inner.publish(this.storeChannel, { ...message, channel }).catch(this.onCopyError);
  }
}
```

The consumer decides what to keep. Here the store keeps the envelope, promotes the business keys it can find, redacts fields that must not be retained, and stores the payload with an expiry date.

```typescript
export interface StoredMessage {
  messageId: string;
  correlationId: string;
  messageType: string;
  channel: string;
  sentAt: Date;
  storedAt: Date;
  claimId: string | null;
  region: string | null;
  payload: string; // redacted JSON
  expiresAt: Date;
}

export interface MessageRepository {
  // Must be an upsert keyed by messageId so redelivered copies do not duplicate rows.
  upsert(record: StoredMessage): Promise<void>;
  findByCorrelationId(correlationId: string): Promise<StoredMessage[]>;
}

const REDACTED_FIELDS = new Set(["bankAccount", "dateOfBirth", "nationalId"]);
const PAYLOAD_RETENTION_DAYS = 90;

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) =>
        REDACTED_FIELDS.has(key) ? [key, "[redacted]"] : [key, redact(inner)],
      ),
    );
  }
  return value;
}

function readString(body: unknown, key: string): string | null {
  if (body !== null && typeof body === "object" && key in body) {
    const value = (body as Record<string, unknown>)[key];
    return typeof value === "string" ? value : null;
  }
  return null;
}

export class MessageStoreConsumer {
  constructor(
    private readonly repository: MessageRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async handle(message: Envelope): Promise<void> {
    const storedAt = this.now();
    const expiresAt = new Date(storedAt.getTime() + PAYLOAD_RETENTION_DAYS * 86_400_000);

    await this.repository.upsert({
      messageId: message.messageId,
      correlationId: message.correlationId,
      messageType: message.messageType,
      channel: message.channel,
      sentAt: new Date(message.sentAt),
      storedAt,
      claimId: readString(message.body, "claimId"),
      region: readString(message.body, "region"),
      payload: JSON.stringify(redact(message.body)),
      expiresAt,
    });
  }
}
```

Usage ties the pieces together. Intake publishes through the tapped publisher, and a support tool asks the store for the whole story of a claim.

```typescript
declare const brokerPublisher: Publisher;
declare const repository: MessageRepository;

const publisher = new TappedPublisher(brokerPublisher, "ops.message-store", (error) =>
  console.warn("message store copy failed", error),
);

await publisher.publish("claims.received", {
  messageId: crypto.randomUUID(),
  correlationId: "claim-4711",
  messageType: "ClaimReceived",
  channel: "claims.received",
  sentAt: new Date().toISOString(),
  headers: { source: "web-intake" },
  body: { claimId: "4711", region: "midwest", amountCents: 182_500, bankAccount: "DE89..." },
});

async function traceClaim(claimId: string): Promise<string[]> {
  const records = await repository.findByCorrelationId(`claim-${claimId}`);
  return records
    .sort((a, b) => a.sentAt.getTime() - b.sentAt.getTime())
    .map((r) => `${r.sentAt.toISOString()} ${r.channel} ${r.messageType}`);
}
```

Notice that the copy is sent only after the real publish succeeds, so the store never records a message that was not actually sent. The copy itself is not awaited, so a slow store channel cannot slow intake. The upsert keyed by message ID makes the consumer [idempotent](https://en.wikipedia.org/wiki/Idempotence), which matters because most brokers deliver at least once.

## When to use

- Operators regularly need to trace a business transaction across several asynchronous hops.
- You must keep an [audit trail](https://en.wikipedia.org/wiki/Audit_trail) of what was sent to or received from a partner, regulator, or payment processor.
- You want throughput, latency, and volume reports per message type without instrumenting every service.
- You need to replay a window of past messages into a fixed or new consumer after a bug.
- Several teams own the components on a path and no single service can provide the end-to-end view.

## When to not use

- Your platform already retains messages in a replayable log (for example, a long-retention Kafka topic) and its retention and query tools meet your needs.
- The messages are the system of record. Then you want [Event Sourcing](../event-sourcing/) with its own design rules, not an observational copy.
- Distributed tracing and structured logs already answer your questions about latency and paths, and nobody needs payloads.
- Message volume is enormous and payloads are large, while the questions you ask are statistical. Emit metrics instead.
- Payloads contain data you are not allowed to retain, and you cannot redact reliably.

## Trade-offs

| Pros | Cons |
| --- | --- |
| End-to-end visibility in one place, keyed by correlation identifier | Doubles message traffic on tapped channels |
| Does not slow the main flow when copies are sent asynchronously | The store can lag behind or miss copies, so it is not a perfect record |
| Enables audits, reports, and replay without touching producers or consumers | Storage cost grows with volume and retention |
| Decouples reporting from the operational system | Concentrates sensitive data, raising security and [data retention](https://en.wikipedia.org/wiki/Data_retention) obligations |
| Works with components you cannot modify, through wire taps | Tempts teams to build business features on a secondary copy |

The central tension is between completeness and independence. A fire-and-forget copy keeps the store from hurting the live system, but means the store may occasionally miss a message. Making the copy transactional with the original send guarantees completeness, but couples the main path to the store's availability. Most teams choose independence and accept a small, monitored gap; regulated audit trails sometimes need the opposite, and then a pattern like [Transactional Outbox](../transactional-outbox/) is the honest way to get it.

## Implementation notes

- **Decide the schema up front.** A generic envelope table plus a few promoted business keys serves most needs. Do not try to model every message type relationally.
- **Index by correlation identifier and time.** Those two lookups cover most operator questions.
- **Plan retention and deletion.** Set an expiry on payloads, drop or archive old partitions, and make sure a data-subject deletion request under rules like the [General Data Protection Regulation](https://en.wikipedia.org/wiki/General_Data_Protection_Regulation) reaches the store too.
- **Make the consumer idempotent.** Redelivered copies are normal. Upsert by message ID.
- **Watch the gap.** Count messages on the main channels and rows in the store; alert when they diverge.
- **Large payloads.** Store a reference instead of the body, in the spirit of [Claim Check](../claim-check/), and keep the body in cheaper object storage.
- **Keep it read-only.** If someone wants to drive behavior from the store, that is a sign they need a proper event stream or a separate service with its own contract.
- **Testing.** Feed the consumer duplicate, malformed, and out-of-order copies, and assert the stored rows stay correct.

## Known uses

- Spring Integration defines a `MessageStore` abstraction with in-memory and JDBC (Java Database Connectivity) implementations, used by stateful components such as aggregators and claim checks.
- Amazon EventBridge can archive events from an event bus and replay them later.
- Azure Event Hubs Capture writes streaming data to Azure Blob Storage or Azure Data Lake Storage for later processing.
- Kafka Connect sink connectors, such as Confluent's Amazon S3 sink, are commonly used to persist topic contents to object storage for long-term retention and analysis.
- Apache Camel's Wire Tap enterprise integration pattern is a common way to feed copies of messages to an archive route.

## Related patterns

- [Wire Tap](../wire-tap/): the usual way to get copies onto the store channel without changing components.
- [Message History](../message-history/): records the path inside the message; the store records messages outside the flow.
- [Control Bus](../control-bus/): the management channel family the store channel belongs to.
- [Event Sourcing](../event-sourcing/): stored events as the source of truth, rather than an observational copy.
- [Dead Letter Channel](../dead-letter-channel/): holds undeliverable messages for action; a message store is where you archive them long term.
- [Guaranteed Delivery](../guaranteed-delivery/): persists messages until delivered, then forgets them; the store remembers after delivery.
- [Correlation Identifier](../correlation-identifier/): the key that turns a pile of stored messages into a traceable story.
- [Claim Check](../claim-check/): keeps large payloads out of the store and out of the channel.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Message Store", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageStore.html>
- Gregor Hohpe and Bobby Woolf, "Wire Tap", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/WireTap.html>
- Spring Integration reference, "Message Store". <https://docs.spring.io/spring-integration/reference/message-store.html>
- Amazon Web Services, "Archiving and replaying events in Amazon EventBridge", Amazon EventBridge User Guide. <https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-archive.html>
- Microsoft, "Capture Streaming Events", Azure Event Hubs documentation. <https://learn.microsoft.com/en-us/azure/event-hubs/event-hubs-capture-overview>
- Confluent documentation, "Amazon S3 Sink Connector for Confluent Platform". <https://docs.confluent.io/kafka-connectors/s3-sink/current/overview.html>
- Martin Fowler, "Event Sourcing", martinfowler.com, 2005. <https://martinfowler.com/eaaDev/EventSourcing.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. <https://dataintensive.net/>
