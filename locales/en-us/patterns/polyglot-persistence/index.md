---
title: Polyglot Persistence
slug: polyglot-persistence
category: data
kind: pattern
summary: Use different data storage technologies for different kinds of data within one system, choosing each store by how its data is written, read, and kept consistent.
aliases:
  - Multi-store persistence
tags:
  - data-storage
  - nosql
  - architecture
  - microservices
related:
  - database-per-service
  - shared-database
  - change-data-capture
  - transactional-outbox
  - command-query-responsibility-segregation
  - denormalization
  - golden-hammer
  - saga
---

# Polyglot Persistence

## Summary

Polyglot persistence means picking the storage technology per kind of data rather than forcing everything into one database. Orders may live in a relational database, product documents in a document store, carts in a key-value store, and search in a search engine, each chosen because it fits how that data is used. The cost is real: more technologies to run, and consistency across stores that no single transaction can give you.

## Also known as

Multi-store persistence. The name echoes "polyglot programming", Neal Ford's term for using several languages in one application, and Martin Fowler credits Scott Leberknight as the first to use "polyglot persistence".

## Intent

Match each body of data to a store whose data model, query capabilities, consistency guarantees, and scaling behavior suit it, instead of bending every workload around one general-purpose database, while keeping a clear owner and synchronization path for data that crosses stores.

## Problem

An online retailer runs everything on one relational database. For years that was the right call. Then the workload grew in several directions at once.

The product catalog has 2 million products across 400 categories, and each category has its own attributes: screen size for televisions, thread count for sheets, voltage for power tools. The team models this with an entity-attribute-value table, and every product page now assembles a product from dozens of rows. Free-text search runs `LIKE '%term%'` queries that cannot use indexes and cannot rank results by relevance, so the team bolts on a nightly export to a search engine, and customers see yesterday's prices in search results. Shopping carts are written on every click and expire after a week, and they account for 60 percent of write traffic on the primary database while being the least valuable data in it. Recommendations ("customers who bought this also bought") need multi-hop traversals that turn into recursive SQL nobody wants to touch.

None of these are failures of relational databases in general. They are signs that one store is being asked to be a document store, a search engine, a cache, and a [graph database](https://en.wikipedia.org/wiki/Graph_database) at the same time, and it is mediocre at all four while the orders and payments that truly need relational transactions compete with them for capacity.

## Context and forces

- **Data has different shapes.** Tabular facts, variable documents, key-value blobs, text for ranking, and graphs of relationships each have stores designed for them.
- **Access patterns differ.** Point lookups, full-text relevance, range scans over time, and graph traversals favor different indexes and engines.
- **Consistency needs differ.** Payments need atomic transactions; carts and recommendations tolerate [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency).
- **Scaling needs differ.** Carts need cheap horizontal write scaling; orders need strong guarantees more than scale.
- **Every extra store costs operations.** Backups, upgrades, monitoring, security, on-call knowledge, and licenses multiply.
- **Cross-store consistency is hard.** No transaction spans a relational database and a search engine.

## Solution

Partition data by how it is used, choose a store per partition, and make one store the source of truth for each fact. Other stores that need the same data receive it through a reliable, asynchronous propagation path and are treated as derived, rebuildable copies.

The participants are:

- **Systems of record**: the stores that own each kind of data. A fact has exactly one owner.
- **Derived stores**: stores that hold projections of data owned elsewhere, such as a search index built from the catalog.
- **Propagation path**: the mechanism that moves changes from systems of record to derived stores, typically a [Transactional Outbox](../transactional-outbox/) or [Change Data Capture](../change-data-capture/) feeding a log or queue.
- **Data access layer**: repositories or ports in the application that hide each store's API behind domain-oriented interfaces.

In the retailer, that might look like this: orders and payments in a relational database (system of record, with transactions); the product catalog in a document store (system of record for product content); the search index derived from the catalog plus prices; carts in a key-value store with expiry; and a graph store derived from order history for recommendations.

Keep the pattern distinct from its neighbors. [Database per Service](../database-per-service/) is about ownership: each service has a private database. It permits polyglot persistence, but each service could still use the same kind of database. Polyglot persistence is about technology choice per workload, and it applies inside a single application as well. The opposite pole is [Shared Database](../shared-database/), where every component uses one schema, and its anti-pattern cousin is [Golden Hammer](../golden-hammer/), using one familiar store for everything because it is familiar.

## Structure

```mermaid
flowchart LR
    APP[Shop application]
    APP -->|orders, payments| RDB[(Relational DB: system of record)]
    APP -->|product content| DOC[(Document store: system of record)]
    APP -->|carts with expiry| KV[(Key-value store)]
    APP -->|search queries| SE[(Search engine: derived)]
    RDB -->|outbox / CDC| LOG[[Change log]]
    DOC -->|change stream| LOG
    LOG --> IDX[Indexer]
    IDX --> SE
    LOG --> GB[Graph builder]
    GB --> G[(Graph store: derived)]
```

The application writes each fact to its system of record. Changes flow through a log to indexers that maintain derived stores. Reads go to whichever store answers that question best. If a derived store is lost or corrupted, you rebuild it by replaying from the systems of record.

## Example

The application depends on narrow, domain-shaped ports, one per store. The use cases never see a driver.

```typescript
// Ports: one per store, shaped by the domain, not by the database.
export interface CartStore {
  get(cartId: string): Promise<Cart | undefined>;
  save(cart: Cart, ttlSeconds: number): Promise<void>;
  delete(cartId: string): Promise<void>;
}

export interface CatalogDocuments {
  getMany(productIds: readonly string[]): Promise<Map<string, ProductDocument>>;
}

export interface ProductSearchIndex {
  search(query: string, filters: Record<string, string>, limit: number): Promise<string[]>; // ranked product IDs
  upsert(doc: SearchDocument): Promise<void>;
  remove(productId: string): Promise<void>;
}

export interface OrderDatabase {
  transaction<T>(work: (tx: OrderTx) => Promise<T>): Promise<T>;
}

export interface OrderTx {
  currentPrices(skus: readonly string[]): Promise<Map<string, number>>;
  insertOrder(order: NewOrder): Promise<string>;
  appendOutbox(event: OutboxEvent): Promise<void>;
}

export interface Cart { cartId: string; customerId: string; lines: { sku: string; quantity: number }[] }
export interface ProductDocument { productId: string; title: string; attributes: Record<string, string>; imageUrls: string[] }
export interface SearchDocument { productId: string; title: string; attributes: Record<string, string>; priceCents: number }
export interface NewOrder { customerId: string; lines: { sku: string; quantity: number; unitPriceCents: number }[] }
export interface OutboxEvent { type: string; aggregateId: string; payload: unknown }
```

Placing an order reads the cart from the key-value store, then does the work that needs transactions in the relational database, including an outbox record so other stores can catch up.

```typescript
export class CheckoutService {
  constructor(
    private readonly carts: CartStore,
    private readonly orders: OrderDatabase,
  ) {}

  async placeOrder(cartId: string): Promise<string> {
    const cart = await this.carts.get(cartId);
    if (!cart || cart.lines.length === 0) throw new Error("Cart is empty or expired");

    const orderId = await this.orders.transaction(async (tx) => {
      const prices = await tx.currentPrices(cart.lines.map((l) => l.sku));
      const lines = cart.lines.map((l) => {
        const unitPriceCents = prices.get(l.sku);
        if (unitPriceCents === undefined) throw new Error(`SKU ${l.sku} is no longer sold`);
        return { ...l, unitPriceCents };
      });
      const id = await tx.insertOrder({ customerId: cart.customerId, lines });
      await tx.appendOutbox({ type: "OrderPlaced", aggregateId: id, payload: { customerId: cart.customerId, lines } });
      return id;
    });

    // The order is committed. Losing the cart delete is harmless: it expires on its own.
    await this.carts.delete(cartId).catch(() => undefined);
    return orderId;
  }
}
```

Search queries go to the search engine for ranking, then hydrate full product content from the document store, which is the source of truth for content.

```typescript
export class ProductSearchService {
  constructor(
    private readonly index: ProductSearchIndex,
    private readonly catalog: CatalogDocuments,
  ) {}

  async search(query: string, filters: Record<string, string>) {
    const ids = await this.index.search(query, filters, 24);
    const docs = await this.catalog.getMany(ids);
    // Keep the search engine's ranking; drop hits whose product was deleted since indexing.
    return ids.flatMap((id) => {
      const doc = docs.get(id);
      return doc ? [doc] : [];
    });
  }
}

// Indexer: consumes catalog and price changes and keeps the derived search index current.
export async function onCatalogChange(
  index: ProductSearchIndex,
  change: { productId: string; deleted: boolean; doc?: ProductDocument; priceCents?: number },
): Promise<void> {
  if (change.deleted || !change.doc || change.priceCents === undefined) {
    await index.remove(change.productId);
    return;
  }
  await index.upsert({
    productId: change.productId,
    title: change.doc.title,
    attributes: change.doc.attributes,
    priceCents: change.priceCents,
  });
}
```

Each store does what it is good at. The relational database handles the transaction that must be atomic. The key-value store absorbs cart churn with built-in expiry. The search engine ranks. The document store holds flexible product content. The outbox and indexer make the search index a derived, rebuildable copy instead of a second source of truth.

## When to use

- Distinct parts of your data have clearly different shapes or access patterns, and one store is serving some of them badly.
- A workload needs a capability your main database lacks or does poorly: full-text relevance, graph traversal, time-series compression, very high write throughput with expiry.
- You can name a single system of record for each fact and build reliable propagation to derived stores.
- Your team, or a managed service provider, can operate the additional stores competently, including backups and upgrades.
- Services already own their data (for example under [Database per Service](../database-per-service/)), so each can choose its store independently.

## When to not use

- Your current database handles the workload with reasonable tuning. Modern relational databases also offer JSON columns, full-text search, and extensions that may be enough.
- The team is small and has no capacity to run, secure, and monitor several data technologies.
- The data needs strong consistency across what would become separate stores. Splitting it forces you into [Saga](../saga/)-style compensation where a transaction used to suffice.
- You are choosing stores by fashion or by resume, without a specific access pattern that the current store fails.
- A [multi-model database](https://en.wikipedia.org/wiki/Multi-model_database) or a single managed platform covers the needed models with one operational footprint.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Each workload gets a store suited to its model and access pattern | More technologies to learn, run, secure, back up, and pay for |
| Hot, low-value data (carts, sessions) stops competing with critical transactions | No atomic transactions across stores; consistency becomes eventual |
| Stores can scale independently | Synchronization pipelines are new, failure-prone components |
| Specialized capabilities (relevance ranking, traversal) become practical | Data is duplicated, so you must decide and enforce which copy wins |
| Derived stores can be rebuilt or replaced without touching the source | Debugging spans several systems, with different tools and query languages |

The central tension is between fit and operational simplicity. Every new store makes one workload better and the whole system harder to operate and reason about. Add stores one at a time, each for a concrete problem you have measured, and insist on two rules: every fact has one system of record, and every derived store can be rebuilt from the sources. With those rules, polyglot persistence is a deliberate architecture. Without them, it becomes a set of databases that slowly disagree.

## Implementation notes

- **Avoid dual writes.** Writing to the relational database and then to the search engine from the same request leaves them inconsistent whenever the second write fails. Use an outbox or [Change Data Capture](../change-data-capture/) instead.
- **Make derived stores rebuildable.** Keep a documented, tested backfill job that reindexes from the source; you will need it after mapping changes and incidents.
- **Make consumers idempotent.** Propagation will redeliver; upserts keyed by ID with version checks handle that.
- **Expose staleness honestly.** If search results can lag the catalog by seconds, hydrate from the source of truth before showing prices, as the example does with product content.
- **Hide stores behind ports.** Domain-shaped interfaces keep use cases readable and make it possible to replace a store later.
- **Standardize operations.** Use managed services where you can, and keep backups, metrics, and alerting consistent across stores.
- **Watch for [Vendor Lock-in](../vendor-lock-in/)**, especially with proprietary managed stores whose query languages and features have no equivalent elsewhere.

## Known uses

- Martin Fowler's 2011 bliki entry sketches a speculative retailer's web application that spreads sessions, shopping carts, the product catalog, financial data, and recommendations across different kinds of stores, while warning readers not to treat the specific technology choices as recommendations.
- Many e-commerce and media systems pair a primary transactional database with Elasticsearch or OpenSearch for search, fed by change events.
- Microsoft's Azure Architecture Center guidance on data models describes choosing among relational, key-value, document, graph, time-series, and search stores by workload.
- Microservice architectures that follow [Database per Service](../database-per-service/) frequently end up polyglot, as each service picks the store that fits.

## Related patterns

- [Database per Service](../database-per-service/): gives each service a private store; often the organizational precondition for polyglot persistence.
- [Shared Database](../shared-database/): the opposite choice, one schema for all components.
- [Change Data Capture](../change-data-capture/): streams changes from a system of record to derived stores.
- [Transactional Outbox](../transactional-outbox/): publishes changes reliably alongside a local transaction.
- [Command Query Responsibility Segregation](../command-query-responsibility-segregation/): separate read models, often hosted in different stores from the write model.
- [Denormalization](../denormalization/): derived stores usually hold denormalized copies shaped for their queries.
- [Saga](../saga/): coordinates business transactions that now span stores without a shared transaction.
- [Golden Hammer](../golden-hammer/): the anti-pattern of using one familiar tool, or one database, for every problem.

## References and further reading

- Pramod J. Sadalage and Martin Fowler, *NoSQL Distilled: A Brief Guide to the Emerging World of Polyglot Persistence*, Addison-Wesley, 2012. <https://martinfowler.com/books/nosql.html>
- Martin Fowler, "PolyglotPersistence", martinfowler.com, 2011. <https://martinfowler.com/bliki/PolyglotPersistence.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. Chapter 12 discusses deriving data across specialized stores. <https://dataintensive.net/>
- Chris Richardson, "Pattern: Database per service", microservices.io. <https://microservices.io/patterns/data/database-per-service.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018.
- Microsoft, "Understand data models", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/data-guide/technology-choices/understand-data-store-models>
- Martin Kleppmann, "Turning the database inside-out with Apache Samza", Confluent blog, 2015. <https://www.confluent.io/blog/turning-the-database-inside-out-with-apache-samza/>
- Wikipedia, "Polyglot persistence". <https://en.wikipedia.org/wiki/Polyglot_persistence>
