---
title: Document Message
slug: document-message
category: enterprise-integration
kind: pattern
summary: A message that transfers a self-contained data structure between applications and leaves the decision about what to do with it to the receiver.
aliases:
  - Data Message
tags:
  - messaging
  - integration
  - data-transfer
  - distributed-systems
related:
  - message
  - command-message
  - event-message
  - claim-check
  - canonical-data-model
  - event-carried-state-transfer
  - data-transfer-object
  - guaranteed-delivery
---

# Document Message

## Summary

A document message is a [Message](../message/) whose job is to move data. It carries a complete, self-describing record, such as a purchase order, a customer profile, or a price list, from one application to another. It does not tell the receiver what to do; the receiver decides how to use the data, whether that means storing it, indexing it, or replying with it.

## Also known as

Data Message. Integration teams also say "payload message" or simply "document", a term that comes from business document exchange such as [electronic data interchange](https://en.wikipedia.org/wiki/Electronic_data_interchange) (EDI).

## Intent

Transfer a data structure between applications reliably, as a unit, so that the receiver gets everything it needs without calling back to the sender.

## Problem

Your product catalog service is the system of record for products: names, descriptions, prices, dimensions, and stock-keeping unit (SKU) codes. The search service needs a copy to build its index. The pricing service needs a copy to compute promotions. The warehouse service needs dimensions for packing.

The first version uses [Shared Database](../shared-database/): everyone reads the catalog tables directly. That falls apart the first time the catalog team renames a column. The second version has each consumer call the catalog's REST API whenever it needs a product. Now the search indexer issues 200,000 requests during a full reindex, the catalog service becomes the bottleneck for every other team, and when it is down, search cannot rebuild.

What the consumers actually want is the data itself, delivered to them, in a form they can store and use on their own schedule. They do not want to be told what to do with it, and the catalog team does not want to know. The catalog should be able to say "here is product KB-201 as it stands now" and move on.

## Context and forces

- **The sender owns the data, the receivers own its use.** Coupling the catalog to "update the search index" or "recompute promotions" would leak every consumer's concerns into the producer.
- **Completeness beats chattiness.** A receiver that gets half a record and must call back for the rest is coupled in time to the sender again.
- **Size matters.** Messaging systems have size limits (often tens or hundreds of kilobytes, sometimes a few megabytes), and large messages are slow to move and store.
- **Order and staleness matter.** Two updates to the same product can arrive out of order. An old document must not overwrite a newer one.
- **Delivery matters more than timing.** Losing a purchase order is a serious error; receiving it a minute late usually is not.
- **Formats evolve.** The catalog will add fields, and consumers deploy on their own schedules, so the document format must tolerate change.

## Solution

Put the data structure into the body of a message and send it. The message carries the whole record, or a whole, meaningful unit of it, along with metadata that identifies it: a document type, a schema version, the business key, and a version or timestamp that lets receivers detect stale copies.

Hohpe and Woolf contrast the document message with its two siblings. A [Command Message](../command-message/) asks the receiver to run a specific operation. An [Event Message](../event-message/) announces that something happened, and its timing is the main point. A document message emphasizes content: the data is what counts, and the receiver decides what to do with it. They also point out that reliability usually matters more than speed for documents, so [Guaranteed Delivery](../guaranteed-delivery/) is a common companion, while message expiration usually is not.

Document messages travel over either kind of channel. On a [Point-to-Point Channel](../point-to-point-channel/), one receiver gets the document, as with a purchase order sent to a single supplier. On a [Publish-Subscribe Channel](../publish-subscribe-channel/), every subscriber gets a copy, as with product data replicated to search, pricing, and the warehouse.

The participants are:

- **Sender**: the system of record that owns the data.
- **Document**: the self-contained data structure, with an identifier, a schema version, and a version number or timestamp.
- **Channel**: point-to-point for a single recipient, publish-subscribe for replication.
- **Receivers**: each stores or uses the document for its own purposes, typically by upserting a local copy.

The reply message in a [Request-Reply](../request-reply/) exchange is very often a document message: the request asks a question, the reply carries the data that answers it.

## Structure

```mermaid
flowchart LR
    C[Catalog service] -->|ProductDocument v7 for KB-201| T((catalog.products topic))
    T --> S[Search indexer]
    T --> P[Pricing service]
    T --> W[Warehouse service]
    S --> SI[(Search index)]
    P --> PD[(Price rules store)]
    W --> WD[(Packing data)]
```

The catalog publishes a complete product document every time a product changes. Each subscriber receives its own copy and upserts it into its own store, keeping the fields it cares about. No subscriber calls back to the catalog, and the catalog does not know or care how many subscribers there are. If a subscriber is offline, its durable subscription holds the documents until it returns.

## Example

The catalog publishes a complete product document. Note the explicit document type, schema version, and a monotonically increasing per-product version.

```typescript
export interface ProductDocument {
  sku: string;
  version: number; // increases on every change to this product
  name: string;
  description: string;
  priceCents: number;
  currency: string;
  dimensionsMm: { length: number; width: number; height: number };
  weightGrams: number;
  status: "active" | "discontinued";
  updatedAt: string; // ISO 8601
}

export interface DocumentEnvelope<T> {
  documentType: string;   // for example "catalog.Product"
  schemaVersion: number;  // format of the body
  documentId: string;     // business key
  messageId: string;      // unique per message
  sentAt: string;
  body: T;
}

export interface Publisher {
  publish(topic: string, key: string, message: DocumentEnvelope<unknown>): Promise<void>;
}

export class ProductDocumentPublisher {
  constructor(private readonly publisher: Publisher) {}

  async publish(product: ProductDocument): Promise<void> {
    await this.publisher.publish("catalog.products", product.sku, {
      documentType: "catalog.Product",
      schemaVersion: 2,
      documentId: product.sku,
      messageId: crypto.randomUUID(),
      sentAt: new Date().toISOString(),
      body: product,
    });
  }
}
```

Keying the message by SKU matters on partitioned logs such as Apache Kafka, where messages with the same key stay in order within a partition. On brokers without that guarantee, the version check on the receiver does the same job.

Each receiver keeps only what it needs and refuses to let an older document overwrite a newer one.

```typescript
interface SearchEntry {
  sku: string;
  version: number;
  title: string;
  text: string;
  priceCents: number;
  visible: boolean;
}

export interface SearchIndex {
  get(sku: string): Promise<SearchEntry | undefined>;
  put(entry: SearchEntry): Promise<void>;
}

export class ProductSearchIndexer {
  constructor(private readonly index: SearchIndex) {}

  async onDocument(message: DocumentEnvelope<unknown>): Promise<void> {
    if (message.documentType !== "catalog.Product") return;
    if (message.schemaVersion > 2) {
      throw new Error(`Unsupported catalog.Product schema ${message.schemaVersion}`);
    }
    const product = message.body as ProductDocument; // validate with a schema in production

    const current = await this.index.get(product.sku);
    if (current && current.version >= product.version) {
      return; // stale or duplicate document: keep what we have
    }

    await this.index.put({
      sku: product.sku,
      version: product.version,
      title: product.name,
      text: product.description,
      priceCents: product.priceCents,
      visible: product.status === "active",
    });
  }
}
```

Usage, with the broker client declared:

```typescript
declare const broker: Publisher & {
  subscribe(topic: string, group: string, handler: (m: DocumentEnvelope<unknown>) => Promise<void>): void;
};
declare const searchIndex: SearchIndex;

const indexer = new ProductSearchIndexer(searchIndex);
broker.subscribe("catalog.products", "search-indexer", (m) => indexer.onDocument(m));

const catalog = new ProductDocumentPublisher(broker);
await catalog.publish({
  sku: "KB-201",
  version: 7,
  name: "Mechanical keyboard, tenkeyless",
  description: "Hot-swappable switches, aluminum case.",
  priceCents: 12_900,
  currency: "USD",
  dimensionsMm: { length: 360, width: 140, height: 40 },
  weightGrams: 980,
  status: "active",
  updatedAt: new Date().toISOString(),
});
```

The version check makes the handler [idempotent](https://en.wikipedia.org/wiki/Idempotence): redelivering version 7 changes nothing, and a late version 6 is ignored. Because every message is a complete document, a receiver that lost its data can rebuild by replaying the topic or by asking the catalog to republish everything, without any special recovery protocol.

## When to use

- A system of record must share its data with other applications that store or process it independently.
- You are replicating reference data (products, customers, price lists, exchange rates) to services that need local copies for speed or autonomy.
- You are exchanging business documents between organizations or departments: purchase orders, invoices, shipping notices.
- You are answering a query in a [Request-Reply](../request-reply/) exchange, where the reply carries the requested data.
- Receivers must be able to work while the sender is offline, so they cannot depend on calling back for details.

## When to not use

- You want the receiver to perform a specific action. Say so with a [Command Message](../command-message/) instead of hoping the receiver infers intent from data.
- The interesting thing is that something happened and its timing, not the full state. An [Event Message](../event-message/) is lighter and clearer.
- The data is large (images, PDFs, multi-megabyte exports). Store it elsewhere and send a reference with [Claim Check](../claim-check/).
- Receivers need strong, immediate consistency with the source. Replicated documents are eventually consistent by nature.
- The data is sensitive and most receivers need only a few fields. Broadcasting full documents spreads personal data to systems that should never hold it; send a filtered document per consumer or use a [Content Filter](../content-filter/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Receivers get everything they need, with no callbacks to the sender | Messages are larger, costing bandwidth, storage, and broker limits |
| Sender and receivers are decoupled in time and in purpose | Every receiver depends on the document's shape, so schema changes need care |
| Complete documents make replays and rebuilds simple | Receivers hold copies that are eventually consistent with the source |
| Version numbers make processing idempotent and order-tolerant | Broadcasting full records can over-share sensitive data |
| Works on both point-to-point and publish-subscribe channels | Receivers must decide what changed, since the document says only what is |

The central tension is between self-sufficiency and size. The more complete the document, the less the receiver depends on the sender, and the heavier and more widely coupled the message becomes. A thin message keeps the contract small but forces receivers to call back for detail, which reintroduces the time coupling that messaging was meant to remove. A good rule is to include everything that defines the entity as a unit, version it, and move bulky attachments out of band.

## Implementation notes

- **Version the format and the data separately.** A schema version tells the receiver how to parse; a per-entity version tells it whether the copy is newer than what it has.
- **Design for tolerant readers.** Receivers should ignore unknown fields and supply defaults for missing optional ones, so that the sender can add fields without coordinating a big-bang release.
- **Prefer full state over partial updates.** A document that says "price changed to 129.00" is really an event; a receiver that misses it has no way to recover. Full documents are self-healing.
- **Use a canonical format when many systems exchange the same documents.** A [Canonical Data Model](../canonical-data-model/) avoids a translator for every pair of systems.
- **Mind the broker limits.** Amazon SQS, for example, caps message size, and large messages slow every consumer. Compress, trim, or use a claim check.
- **Distinguish from transfer objects.** A [Data Transfer Object](../data-transfer-object/) is an in-process or RPC data carrier; a document message is that kind of carrier traveling asynchronously through a channel, with delivery and versioning concerns of its own.
- **Test with out-of-order and duplicate deliveries.** Feed the receiver version 7, then version 6, then version 7 again, and assert the final state.

## Known uses

- EDI standards such as ANSI ASC X12 and UN/EDIFACT define business documents (purchase orders, invoices, advance ship notices) that trading partners exchange as messages.
- Apache Kafka log-compacted topics are commonly used to distribute the latest full state of each entity, keyed by its identifier.
- Change data capture tools such as Debezium publish row-level change messages that include the full row after the change.
- Replies in SOAP and other request-reply protocols carry documents: the result of a query, serialized as XML or JSON.

## Related patterns

- [Message](../message/): the general pattern; a document message is one of its intents.
- [Command Message](../command-message/): asks the receiver to perform an action, whereas a document leaves the action to the receiver.
- [Event Message](../event-message/): announces a fact and its timing; when an event carries full state, it blends into a document.
- [Event-Carried State Transfer](../event-carried-state-transfer/): the microservices term for events that carry enough data for receivers to keep local copies.
- [Claim Check](../claim-check/): keeps large document bodies out of the channel.
- [Canonical Data Model](../canonical-data-model/): a shared document format across many applications.
- [Data Transfer Object](../data-transfer-object/): the in-process cousin of a document.
- [Guaranteed Delivery](../guaranteed-delivery/): ensures a document is not lost when a broker restarts.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Document Message", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DocumentMessage.html>
- Gregor Hohpe, "Message Construction", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageConstructionIntro.html>
- Martin Fowler, "What do you mean by 'Event-Driven'?", martinfowler.com, 2017. Describes event-carried state transfer, where events act as documents. <https://martinfowler.com/articles/201701-event-driven.html>
- Ben Stopford, *Designing Event-Driven Systems*, O'Reilly, 2018. Covers using logs to share data between services. <https://www.confluent.io/designing-event-driven-systems/>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The Data Transfer Object pattern.
- Microsoft, "Asynchronous messaging options", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Wikipedia, "Electronic data interchange". <https://en.wikipedia.org/wiki/Electronic_data_interchange>
