---
title: Single-Table Design
slug: single-table-design
category: data
kind: pattern
summary: Store several entity types in one NoSQL table, with generic, overloaded keys shaped so that each access pattern is a single query.
aliases:
  - Single-Table Modeling
  - Overloaded Table
tags:
  - nosql
  - dynamodb
  - key-value-store
  - schema-design
related:
  - denormalization
  - single-table-inheritance
  - adjacency-list
  - index-table
  - key-range-partitions
  - materialized-view
  - polyglot-persistence
  - database-per-service
---

# Single-Table Design

## Summary

Single-table design puts every entity type of a service (customers, orders, order lines) into one wide-column or key-value table, and gives the rows generic key attributes such as `PK` and `SK` whose values encode the entity type and its relationships. Items that are read together share a partition key, so a single query returns a customer and their latest orders, already "joined". You design the keys from the access patterns, not from the entities, which is the reverse of relational modeling.

## Also known as

Single-table modeling, overloaded table, overloaded keys. Do not confuse it with [Single Table Inheritance](../single-table-inheritance/), the object-relational mapping pattern that stores a class hierarchy in one relational table. The names are similar; the problems are unrelated.

## Intent

Serve every known read path of a service with one request to a horizontally partitioned store that has no joins, by colocating related items under shared partition keys and encoding sort order into composite sort keys.

## Problem

You are moving the order service of an online store from PostgreSQL to Amazon DynamoDB, a [NoSQL](https://en.wikipedia.org/wiki/NoSQL) database that scales by hashing each item's partition key onto storage nodes. The relational schema had three tables (customers, orders, order_items) and the customer page ran one query with two joins.

The first port mirrors that schema: three DynamoDB tables. Now the customer page needs a `GetItem` on Customers, a `Query` on Orders by customer, and then a `BatchGetItem` on OrderItems for every order shown. That is three sequential round trips, each billed separately, each with its own latency tail. The p99 latency of the page doubles. Worse, there is no transaction-free way to keep the three tables consistent, and "the order without its items" becomes a state the user can actually see.

DynamoDB has no join operator by design: joins do not scale predictably across partitions, and predictable latency at any scale is the product's whole promise. If you want one round trip, the data has to be stored the way it is read.

## Context and forces

- **No joins, by design.** The store offers key lookups, range queries within one partition, and secondary indexes. Anything else is a scan.
- **Round trips cost latency and money.** Each request has network overhead and is billed per read or write capacity unit.
- **Access patterns are mostly known.** A transactional service usually has a short, stable list of queries: get customer, list a customer's orders newest first, get an order with its items, find orders by status.
- **Partitions have throughput limits.** Keys must spread load; a key everyone writes to becomes a hot partition.
- **Item collections are the unit of locality.** Items sharing a partition key are stored together, sorted by sort key, and can be read in one `Query`.
- **Flexibility is expensive later.** A new access pattern that the keys do not support may require a backfill or a new index.

## Solution

Start by listing every access pattern, with its inputs and its expected result size. Then design one table whose keys answer all of them.

- **Generic key names.** The table's keys are called `PK` and `SK` (and `GSI1PK`, `GSI1SK` for the first global secondary index), because each entity type puts different things in them.
- **Prefixed key values.** Values carry the entity type: `CUSTOMER#c-42`, `ORDER#o-981`. This keeps different types from colliding and makes items self-describing.
- **Item collections for one-to-many.** A customer and their orders share `PK = CUSTOMER#c-42`. A `Query` on that key returns both in one request.
- **Sort keys for ordering and filtering.** Orders use `SK = #ORDER#2026-12-01T10:15:00Z#o-981`, so the collection is sorted by time and a `begins_with` or range condition selects a window.
- **Inverted or overloaded secondary indexes.** A global secondary index (GSI) re-partitions the same items by different attributes, giving a second access path, for example "order with its items by order id".
- **Duplicated attributes.** Where a read needs a value from a related entity, copy it, as in any deliberate [Denormalization](../denormalization/).
- **Transactions at the edges.** Multi-item writes that must succeed together, such as an order and its lines, use the store's transactional write API.

The participants are the **table** with its generic keys, the **entity mappers** that translate domain objects to items and back, the **access-pattern functions** (one per known query), and the **secondary indexes** that serve the patterns the primary key cannot.

## Structure

```mermaid
flowchart LR
    subgraph P1["Partition CUSTOMER#c-42"]
        C["SK CUSTOMER#c-42<br/>Customer profile"]
        O1["SK #ORDER#2026-12-01...#o-981<br/>Order"]
        O2["SK #ORDER#2026-11-14...#o-950<br/>Order"]
    end
    subgraph P2["Partition ORDER#o-981"]
        I1["SK ITEM#SKU-1<br/>Order line"]
        I2["SK ITEM#SKU-7<br/>Order line"]
    end
    O1 -. "GSI1PK ORDER#o-981" .-> P2
```

The customer partition holds the profile and its orders. Because `#` sorts before letters, a descending query returns the profile first and then orders from newest to oldest, so "customer page" is a single `Query` with a limit. Order lines live in their own partition keyed by order id. The order item also carries `GSI1PK = ORDER#o-981`, and so do its lines, so one query on the GSI returns an order together with all its lines.

## Example

This repository uses the AWS SDK for JavaScript v3 document client. Every access pattern is a method, and every method is one request.

```typescript
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  QueryCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";

export interface Customer { customerId: string; name: string; email: string }
export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
export interface Order {
  orderId: string;
  customerId: string;
  createdAt: string; // ISO 8601, sorts chronologically as a string
  status: "placed" | "shipped" | "delivered";
  totalCents: number;
}

const TABLE = process.env.ORDERS_TABLE ?? "orders";

const keys = {
  customer: (id: string) => ({ PK: `CUSTOMER#${id}`, SK: `CUSTOMER#${id}` }),
  email: (email: string) => ({ PK: `EMAIL#${email.toLowerCase()}`, SK: "EMAIL" }),
  order: (o: Pick<Order, "customerId" | "createdAt" | "orderId">) => ({
    PK: `CUSTOMER#${o.customerId}`,
    SK: `#ORDER#${o.createdAt}#${o.orderId}`,
    GSI1PK: `ORDER#${o.orderId}`,
    GSI1SK: `ORDER#${o.orderId}`,
  }),
  line: (orderId: string, sku: string) => ({
    PK: `ORDER#${orderId}`,
    SK: `ITEM#${sku}`,
    GSI1PK: `ORDER#${orderId}`,
    GSI1SK: `ITEM#${sku}`,
  }),
};

export class OrderStore {
  private readonly db: DynamoDBDocumentClient;

  constructor(client = new DynamoDBClient({})) {
    this.db = DynamoDBDocumentClient.from(client);
  }

  // Access pattern 1: register a customer with a unique email.
  async createCustomer(c: Customer): Promise<void> {
    await this.db.send(new TransactWriteCommand({
      TransactItems: [
        { Put: { TableName: TABLE, Item: { ...keys.customer(c.customerId), Type: "Customer", ...c },
                 ConditionExpression: "attribute_not_exists(PK)" } },
        { Put: { TableName: TABLE, Item: { ...keys.email(c.email), Type: "EmailClaim", customerId: c.customerId },
                 ConditionExpression: "attribute_not_exists(PK)" } },
      ],
    }));
  }

  // Access pattern 2: place an order and its lines atomically.
  async placeOrder(order: Order, lines: OrderLine[]): Promise<void> {
    if (lines.length > 98) throw new Error("Order too large for a single transaction");
    await this.db.send(new TransactWriteCommand({
      TransactItems: [
        { ConditionCheck: { TableName: TABLE, Key: keys.customer(order.customerId),
                            ConditionExpression: "attribute_exists(PK)" } },
        { Put: { TableName: TABLE, Item: { ...keys.order(order), Type: "Order", ...order } } },
        ...lines.map((l) => ({
          Put: { TableName: TABLE, Item: { ...keys.line(order.orderId, l.sku), Type: "OrderLine", ...l } },
        })),
      ],
    }));
  }

  // Access pattern 3: customer page, profile plus the latest orders, one request.
  async customerWithRecentOrders(customerId: string, limit = 10): Promise<{ customer?: Customer; orders: Order[] }> {
    const { Items = [] } = await this.db.send(new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: "PK = :pk",
      ExpressionAttributeValues: { ":pk": `CUSTOMER#${customerId}` },
      ScanIndexForward: false, // CUSTOMER# sorts after #ORDER#, so the profile comes first
      Limit: limit + 1,
    }));
    const customer = Items.find((i) => i.Type === "Customer") as Customer | undefined;
    const orders = Items.filter((i) => i.Type === "Order") as Order[];
    return { customer, orders };
  }

  // Access pattern 4: an order with all its lines, via the inverted index.
  async orderWithLines(orderId: string): Promise<{ order?: Order; lines: OrderLine[] }> {
    const { Items = [] } = await this.db.send(new QueryCommand({
      TableName: TABLE,
      IndexName: "GSI1",
      KeyConditionExpression: "GSI1PK = :pk",
      ExpressionAttributeValues: { ":pk": `ORDER#${orderId}` },
    }));
    return {
      order: Items.find((i) => i.Type === "Order") as Order | undefined,
      lines: Items.filter((i) => i.Type === "OrderLine") as OrderLine[],
    };
  }
}
```

And in use, from a checkout handler and a customer page:

```typescript
const store = new OrderStore();

await store.createCustomer({ customerId: "c-42", name: "Ada Park", email: "ada@example.com" });

await store.placeOrder(
  { orderId: "o-981", customerId: "c-42", createdAt: new Date().toISOString(), status: "placed", totalCents: 5_998 },
  [{ sku: "SKU-1", quantity: 2, unitPriceCents: 2_999 }],
);

const page = await store.customerWithRecentOrders("c-42");
console.log(page.customer?.name, page.orders.map((o) => o.orderId));

const detail = await store.orderWithLines("o-981");
console.log(detail.order?.status, detail.lines.length);
```

Notice that the `Type` attribute, not the key layout, tells the mapper what each item is, so a reader never has to parse keys. The email claim item is a common trick for enforcing uniqueness on a non-key attribute. The size guard exists because DynamoDB transactions are limited in how many items they may touch (100 at the time of writing); larger orders would need a different write strategy.

## When to use

- You have chosen a partitioned key-value or wide-column store (DynamoDB, Cassandra-style stores, Azure Cosmos DB with a shared container) for its predictable latency at scale.
- The service's access patterns are known, few, and stable, as in most transactional microservices.
- Pages or API calls need several related entity types at once and latency matters.
- You want multi-entity transactions, which are only available within one table on some stores.
- Operational simplicity matters: one table means one set of capacity settings, backups, alarms, and streams.

## When to not use

- Access patterns are still being discovered, as in an early product or an analytics workload. A relational database or a store with ad hoc queries will save you painful backfills.
- Analysts need to explore the data. Overloaded keys and mixed item types are hostile to SQL-on-export tools; feed a warehouse through [Change Data Capture](../change-data-capture/) instead.
- Different entity types have wildly different throughput, retention, or backup needs. Separate tables let you tune each one.
- Your team is new to the store. Multiple simple tables with a few extra round trips are easier to learn, and many teams find them adequate, especially with GraphQL resolvers that fetch per type anyway.
- You actually need joins and aggregations across arbitrary dimensions. Use the right tool, per [Polyglot Persistence](../polyglot-persistence/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Each access pattern is one request, with predictable latency | The schema is opaque: key values encode meaning that lives in code |
| No application-side joins; fewer round trips and lower cost | New access patterns may need new indexes or a full backfill |
| Related items can be written in one transaction | Requires up-front, disciplined access-pattern analysis |
| One table to provision, monitor, back up, and stream | Mixed item types complicate exports, analytics, and ad hoc debugging |
| Scales horizontally without query planner surprises | Poor key choices create hot partitions that no capacity setting fixes |

The central tension is between performance tuned to today's queries and flexibility for tomorrow's. A relational schema models the domain and lets the query planner adapt to new questions; a single-table design models the questions and makes the answers cheap, but every new question is a design change. The approach pays off when the list of questions is short and stable, and it becomes a tax when it is not. Alex DeBrie, who did much to popularize the approach, is explicit that multiple tables remain a reasonable choice for many teams.

## Implementation notes

- **Write the access-pattern table first.** For each pattern list the entity, the inputs, the key condition, the index, and any filter. Review it before writing code.
- **Keep keys generic and data explicit.** Store `customerId`, `createdAt`, and `Type` as ordinary attributes too, so you can rebuild keys during a migration.
- **Use sortable values in sort keys.** ISO 8601 timestamps and [ULIDs](https://github.com/ulid/spec) sort lexicographically in time order; plain integers do not unless padded.
- **Beware hot partitions.** A partition key like `STATUS#placed` concentrates every new order on one key. Shard it (`STATUS#placed#3`) or choose a different index design; see [Key-Range Partitions](../key-range-partitions/) for the underlying trade-offs.
- **Sparse indexes are a feature.** Only items that have the GSI key attributes appear in the index, so setting `GSI2PK` only on open orders gives a cheap "open orders" index.
- **Plan migrations as backfills.** Adding a pattern usually means writing a script that scans the table and adds new key attributes, then switching reads over, in the style of [Expand and Contract](../expand-and-contract/).
- **Test against the real engine.** DynamoDB Local or a container emulator catches key-condition and limit mistakes that mocks hide.
- **Adjacency lists fit naturally.** Many-to-many relations are modeled as edge items in both directions, a NoSQL relative of the relational [Adjacency List](../adjacency-list/).

## Known uses

- Amazon's DynamoDB developer guide documents overloaded global secondary indexes and adjacency list designs built on this approach.
- Alex DeBrie's *The DynamoDB Book* is built around single-table design and walks through several complete data models.
- Rick Houlihan's AWS re:Invent talks on advanced DynamoDB design patterns presented single-table modeling to a wide audience.
- Libraries such as ElectroDB and DynamoDB Toolbox exist largely to manage entity mapping and composite keys for single-table designs.

## Related patterns

- [Denormalization](../denormalization/): the general move of storing data the way it is read; single-table design applies it to key layout.
- [Single Table Inheritance](../single-table-inheritance/): a similarly named but unrelated ORM pattern for class hierarchies in relational tables.
- [Index Table](../index-table/): the hand-built secondary index that GSIs automate.
- [Key-Range Partitions](../key-range-partitions/): how stores split data by key, which governs hot-partition risk.
- [Materialized View](../materialized-view/): an alternative way to precompute read-shaped data, often fed by streams from the table.
- [Adjacency List](../adjacency-list/): the relational ancestor of DynamoDB's adjacency list modeling of graphs.
- [Polyglot Persistence](../polyglot-persistence/): pairs a single-table operational store with a warehouse or search engine for flexible queries.
- [Database per Service](../database-per-service/): one table per service is a common way to draw that boundary.

## References and further reading

- Alex DeBrie, *The DynamoDB Book*, self-published, 2020. <https://www.dynamodbbook.com/>
- Alex DeBrie, "The What, Why, and When of Single-Table Design with DynamoDB". <https://www.alexdebrie.com/posts/dynamodb-single-table/>
- Amazon Web Services, "Best practices for designing and architecting with DynamoDB", Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/best-practices.html>
- Amazon Web Services, "Best practices for managing many-to-many relationships in DynamoDB tables" (adjacency list design pattern), Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-adjacency-graphs.html>
- Rick Houlihan, "Amazon DynamoDB Deep Dive: Advanced Design Patterns for DynamoDB" (DAT401), AWS re:Invent 2018.
- Mostafa Elhemali et al., "Amazon DynamoDB: A Scalable, Predictably Performant, and Fully Managed NoSQL Database Service", USENIX Annual Technical Conference, 2022. <https://www.usenix.org/conference/atc22/presentation/elhemali>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapters 2 and 6 on data models and partitioning.
- Wikipedia, "Amazon DynamoDB". <https://en.wikipedia.org/wiki/Amazon_DynamoDB>
