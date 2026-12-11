---
title: Schema Federation
slug: schema-federation
category: api-design
kind: pattern
summary: Let several teams each own a slice of one GraphQL schema, and compose those slices into a single graph that a router serves to clients as if it were one API.
aliases:
  - GraphQL Federation
  - Federated Graph
  - Supergraph
tags:
  - graphql
  - microservices
  - api-composition
  - team-autonomy
related:
  - api-composition
  - api-gateway
  - gateway-aggregation
  - backends-for-frontends
  - api-first-design
  - bounded-context
  - canonical-data-model
  - consumer-driven-contracts
---

# Schema Federation

## Summary

Schema Federation splits one client-facing [GraphQL](https://en.wikipedia.org/wiki/GraphQL) schema into subgraphs, each owned and deployed by the team that owns the data. A composition step merges the subgraph schemas into a single supergraph, and a router plans each client query across the subgraphs that can answer it. Clients see one coherent graph; teams keep their own services, release cycles, and type definitions.

## Also known as

GraphQL Federation, Federated Graph, Supergraph. "Apollo Federation" is the best-known specification and implementation, and the GraphQL Foundation's Composite Schemas working group is standardizing a vendor-neutral version.

## Intent

Give clients a single, unified API over many independently owned services, while letting each service team define and evolve the part of the schema it knows best, including fields on types that other teams also contribute to.

## Problem

Picture an online store that has moved to microservices. The catalog team owns products, the inventory team owns stock levels and warehouses, the reviews team owns ratings, and the orders team owns carts and orders. The mobile app's product page needs all of it at once: name, price, stock at the nearest warehouse, average rating, and the three most recent reviews.

The first answer was a GraphQL server in front of everything, owned by a "platform" team. Every field on that server is hand-wired to a downstream REST call. Within a year it has become a bottleneck. The reviews team wants to add a `helpfulVotes` field; they file a ticket with the platform team and wait two sprints. The inventory team renames a concept and the gateway's resolvers silently return nulls. The single schema file has 4,000 lines, six teams edit it, and its pull requests collect merge conflicts like lint. Nobody can say who owns `Product.shippingEstimate`, because its resolver calls three services.

The obvious alternative, letting each team expose its own GraphQL endpoint, pushes the problem onto clients. The app now makes four requests, stitches the results together by product identifier, and breaks whenever one team changes a type the others reference.

What you want is one graph for clients and many owners behind it, with the ownership boundaries visible in the schema itself.

## Context and forces

- **Clients want one endpoint and one type system.** A product is one thing to the app, even if four services hold parts of it.
- **Teams want autonomy.** Each team should add fields, ship, and roll back without asking a central team for permission.
- **Ownership must be explicit.** When a field misbehaves at 2 a.m., the on-call engineer needs to know which service resolves it.
- **Types cross service boundaries.** Reviews refer to products; orders refer to products and customers. A naive split either duplicates those types or couples the services tightly.
- **Composition can fail.** Two teams can define the same field differently. You want to discover that in continuous integration, not in production.
- **Query planning costs something.** Every hop between router and subgraph adds latency, and a careless schema produces chatty plans.
- **Operational maturity varies.** Federation adds a router, a schema registry, and composition checks. Small organizations may not have the people to run them.

## Solution

Treat the schema as a composition of parts rather than one file. Each team publishes a **subgraph**: an ordinary GraphQL service whose schema is annotated with federation directives. The key idea is the **entity**, a type that several subgraphs can contribute fields to, identified by a key.

In Apollo Federation 2, a subgraph marks an entity with `@key(fields: "sku")`. The catalog subgraph defines `Product` with its name and price. The inventory subgraph also declares `Product @key(fields: "sku")` and adds `inStock` and `shippingEstimate`. Neither subgraph imports the other's code. Each subgraph implements a **reference resolver** that, given a key such as `{ sku: "SKU-123" }`, returns its own representation of that entity.

The participants are:

- **Subgraph**: a GraphQL service owned by one team, exposing its types and its contributions to shared entities. It answers the special `_entities` query, which takes a list of key representations and returns the matching objects.
- **Entity**: a type with a key that subgraphs use to refer to and extend the same real-world thing.
- **Composition**: a build-time step that merges the subgraph schemas into a **supergraph schema**, checking that they agree (no conflicting field types, every key resolvable, shared value types identical). Composition failures block the release, like a compiler error.
- **Schema registry**: stores each published subgraph schema and the current supergraph, runs composition and breaking-change checks against real client traffic, and hands the router the latest supergraph.
- **Router**: the single endpoint clients call. It parses a query, builds a **query plan** that says which subgraph resolves which fields in which order, executes the plan with parallel and sequential fetches, and merges the results.

Composition is what separates federation from simply proxying requests. Because the router knows, from the supergraph, exactly which subgraph owns each field, it can plan queries without any hand-written glue code. Adding a field is a change to one subgraph, published through the registry; the router picks it up without a deploy of its own.

## Structure

```mermaid
flowchart LR
    Client[Mobile or web client] -->|one GraphQL query| Router
    Registry[(Schema registry)] -->|supergraph schema| Router
    Router -->|fetch 1: product| Catalog[Catalog subgraph]
    Router -->|fetch 2: _entities by sku| Inventory[Inventory subgraph]
    Router -->|fetch 2: _entities by sku| Reviews[Reviews subgraph]
    Catalog -.->|publish subgraph schema| Registry
    Inventory -.->|publish subgraph schema| Registry
    Reviews -.->|publish subgraph schema| Registry
```

Each subgraph publishes its schema to the registry when it deploys (dotted arrows). The registry composes the supergraph and, if composition succeeds, makes it available to the router. At run time a client sends one query to the router. The router fetches the product from the catalog subgraph, then, in parallel, sends the product keys to the inventory and reviews subgraphs through their `_entities` field, and assembles a single response. The client never learns that three services were involved.

## Example

Two subgraphs share the `Product` entity. The catalog subgraph owns the core product data, including weight. The inventory subgraph adds stock information and a shipping estimate, and declares that it needs the weight to compute it.

```typescript
// catalog-subgraph.ts
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { buildSubgraphSchema } from "@apollo/subgraph";
import gql from "graphql-tag";

interface ProductRecord {
  sku: string;
  name: string;
  priceCents: number;
  weightGrams: number;
}

const products = new Map<string, ProductRecord>([
  ["SKU-100", { sku: "SKU-100", name: "Trail Running Shoe", priceCents: 12_900, weightGrams: 640 }],
  ["SKU-200", { sku: "SKU-200", name: "Insulated Bottle", priceCents: 3_400, weightGrams: 410 }],
]);

const typeDefs = gql`
  extend schema
    @link(url: "https://specs.apollo.dev/federation/v2.3", import: ["@key"])

  type Product @key(fields: "sku") {
    sku: ID!
    name: String!
    priceCents: Int!
    weightGrams: Int!
  }

  type Query {
    product(sku: ID!): Product
    featuredProducts: [Product!]!
  }
`;

const resolvers = {
  Query: {
    product: (_: unknown, args: { sku: string }) => products.get(args.sku) ?? null,
    featuredProducts: () => [...products.values()],
  },
  Product: {
    // Called by the router when another subgraph hands us a Product key.
    __resolveReference: (ref: { sku: string }) => products.get(ref.sku) ?? null,
  },
};

const server = new ApolloServer({ schema: buildSubgraphSchema({ typeDefs, resolvers }) });
const { url } = await startStandaloneServer(server, { listen: { port: 4001 } });
console.log(`catalog subgraph ready at ${url}`);
```

The inventory subgraph never imports catalog code. It declares the same entity by key, marks `weightGrams` as `@external` (owned elsewhere), and uses `@requires` so the router fetches the weight from the catalog before asking inventory for the estimate. A [DataLoader](https://github.com/graphql/dataloader) batches lookups, so a list of 50 products becomes one warehouse query, not 50.

```typescript
// inventory-subgraph.ts
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { buildSubgraphSchema } from "@apollo/subgraph";
import DataLoader from "dataloader";
import gql from "graphql-tag";

interface StockLevel {
  sku: string;
  available: number;
  warehouse: string;
}

interface InventoryContext {
  stock: DataLoader<string, StockLevel | null>;
}

// Stand-in for a real warehouse database call that accepts many SKUs at once.
async function loadStockLevels(skus: readonly string[]): Promise<(StockLevel | null)[]> {
  const rows: StockLevel[] = [
    { sku: "SKU-100", available: 12, warehouse: "RNO-1" },
    { sku: "SKU-200", available: 0, warehouse: "CMH-2" },
  ];
  return skus.map((sku) => rows.find((row) => row.sku === sku) ?? null);
}

const typeDefs = gql`
  extend schema
    @link(url: "https://specs.apollo.dev/federation/v2.3", import: ["@key", "@external", "@requires"])

  type Product @key(fields: "sku") {
    sku: ID!
    weightGrams: Int! @external
    inStock: Boolean!
    shippingEstimate: ShippingEstimate! @requires(fields: "weightGrams")
  }

  type ShippingEstimate {
    costCents: Int!
    shipsFrom: String
  }
`;

type ProductRef = { sku: string; weightGrams?: number };

const resolvers = {
  Product: {
    __resolveReference: (ref: ProductRef) => ref,
    inStock: async (product: ProductRef, _: unknown, ctx: InventoryContext) =>
      ((await ctx.stock.load(product.sku))?.available ?? 0) > 0,
    shippingEstimate: async (product: ProductRef, _: unknown, ctx: InventoryContext) => {
      if (product.weightGrams === undefined) {
        throw new Error(`weightGrams missing for ${product.sku}; check @requires`);
      }
      const level = await ctx.stock.load(product.sku);
      const costCents = 499 + Math.ceil(product.weightGrams / 500) * 150;
      return { costCents, shipsFrom: level?.warehouse ?? null };
    },
  },
};

const server = new ApolloServer<InventoryContext>({ schema: buildSubgraphSchema({ typeDefs, resolvers }) });
const { url } = await startStandaloneServer(server, {
  listen: { port: 4002 },
  context: async () => ({ stock: new DataLoader(loadStockLevels) }), // one loader per request
});
console.log(`inventory subgraph ready at ${url}`);
```

In CI, a tool such as Apollo's Rover CLI composes the two schemas into `supergraph.graphql` and fails the build if they disagree. In production you would usually run a dedicated router binary configured with that file. For a small Node.js deployment the gateway library does the same job:

```typescript
// router.ts
import { readFileSync } from "node:fs";
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { ApolloGateway } from "@apollo/gateway";

const gateway = new ApolloGateway({
  supergraphSdl: readFileSync(new URL("./supergraph.graphql", import.meta.url), "utf-8"),
});

const server = new ApolloServer({ gateway });
const { url } = await startStandaloneServer(server, { listen: { port: 4000 } });
console.log(`supergraph router ready at ${url}`);
```

A client now asks one question:

```graphql
query ProductPage {
  featuredProducts {
    name
    priceCents
    inStock
    shippingEstimate { costCents shipsFrom }
  }
}
```

The router's plan has two steps. First it asks the catalog subgraph for `featuredProducts { sku name priceCents weightGrams }`, fetching `weightGrams` even though the client did not ask for it, because `@requires` says inventory needs it. Then it sends one `_entities` request to inventory with representations like `{ __typename: "Product", sku: "SKU-100", weightGrams: 640 }`, and merges the answers by position. Neither team wrote any of that orchestration.

## When to use

- Several teams own different parts of the data behind one client experience, and a central GraphQL team has become a queue.
- Your domain has entities, such as products, customers, or orders, whose fields naturally live in different services.
- Clients benefit from a single typed graph: many front ends, partner integrations, or rapidly changing product pages.
- You already run GraphQL and need to scale its ownership, not its throughput.
- You are prepared to run a schema registry and gate every subgraph deploy on composition and breaking-change checks.

## When to not use

- One team owns the whole API. A single GraphQL server (or a plain REST API) is simpler, faster, and easier to debug.
- Your clients are a handful of internal services that call each other directly; federation optimizes for front-end aggregation, not service-to-service calls.
- Each client needs a very different shape and its own release cadence. [Backends for Frontends](../backends-for-frontends/) gives each client a tailored API instead of a shared graph.
- The services behind the graph have no shared entities. If nothing crosses boundaries, an [API Gateway](../api-gateway/) routing paths to separate APIs is enough.
- You cannot invest in schema governance. Without naming conventions, review, and registry checks, a federated graph drifts into an inconsistent mess faster than a single schema would.
- Latency budgets are tight and queries routinely chain through several subgraphs. Each dependent hop adds a network round trip.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One endpoint and one type system for every client | Adds a router, a registry, and composition tooling to operate |
| Teams ship schema changes independently | Cross-team type design still needs coordination and governance |
| Ownership of every field is explicit in the supergraph | Query plans can chain fetches, adding latency per hop |
| Composition catches conflicts at build time | Debugging spans several services; distributed tracing becomes mandatory |
| No hand-written orchestration code in the gateway | Entity resolvers invite N+1 lookups unless every subgraph batches |
| Clients are insulated from how services are split | Authorization and rate limits must work across subgraphs consistently |

The central tension is between team autonomy and graph coherence. Federation gives each team freedom to extend shared types, but a graph that six teams extend freely can end up with three slightly different notions of "price" and naming that changes from field to field. Federation solves the mechanical problem of combining schemas; it does not solve the design problem of agreeing on what the graph means. Treat the supergraph as a product with its own design review, naming guidelines, and owners, and use the registry to make breaking changes visible before they ship. The autonomy is real, but it sits inside a shared contract.

## Implementation notes

- **Design entities around stable keys.** Use identifiers that every owning service already has, such as a SKU or an order number. Compound keys work, but every subgraph must be able to resolve them cheaply.
- **Batch every reference resolver.** The router sends many representations in one `_entities` call. Resolve them with one data-store query, as the DataLoader in the example does.
- **Keep `@requires` rare.** Each use creates a dependency between subgraphs and a sequential step in the plan. If a computed field needs a lot of another team's data, the field may belong in that team's subgraph.
- **Check against real traffic.** A good registry compares a proposed subgraph schema with recently executed operations, so removing a field that nobody queries passes and removing one that the iOS app uses fails. This is the GraphQL equivalent of [Consumer-Driven Contracts](../consumer-driven-contracts/).
- **Evolve without versions.** GraphQL APIs usually avoid URL-level [API Versioning](../api-versioning/). Add fields, mark old ones with `@deprecated`, watch usage drop, then remove them. Federation 2's `@override` lets you move a field from one subgraph to another without a client-visible change.
- **Hide internals.** Use `@inaccessible` for fields that subgraphs need for planning but clients should not see.
- **Propagate headers and traces.** Forward authentication context and trace identifiers from the router to every subgraph, and look at query plans when latency jumps.
- **Know the older variation.** Schema stitching merges remote schemas at a gateway that owns the glue code. It works, but the gateway team becomes the bottleneck federation was meant to remove.

## Known uses

- Apollo Federation, with Apollo GraphOS as registry and Apollo Router as the Rust-based router, is the reference implementation and the source of the directives used here.
- Netflix moved its studio and consumer APIs to a federated GraphQL architecture and has described the migration publicly on its technology blog.
- Open-source alternatives implement the Apollo Federation subgraph specification, including The Guild's Hive Gateway and WunderGraph Cosmo.
- Subgraph libraries exist for most server stacks, including Netflix DGS for Java and Kotlin, Hot Chocolate for .NET, and Strawberry for Python.

## Related patterns

- [API Composition](../api-composition/): the hand-written version, where a composer service calls several services and joins the results; federation derives the composition from schemas instead of code.
- [API Gateway](../api-gateway/): a single entry point that routes, authenticates, and throttles; a federation router is a specialized gateway that also plans queries.
- [Gateway Aggregation](../gateway-aggregation/): combines several backend calls into one at the gateway, usually per endpoint rather than per field.
- [Backends for Frontends](../backends-for-frontends/): one tailored API per client type; often a better fit when clients differ more than they share.
- [API-First Design](../api-first-design/): federation works best when subgraph schemas are designed and reviewed before resolvers are written.
- [Bounded Context](../bounded-context/): subgraph boundaries should follow bounded contexts, so each team contributes the fields its context owns.
- [Canonical Data Model](../canonical-data-model/): a single enterprise-wide model owned centrally; federation shares entity identity but lets each context own its own fields.
- [Consumer-Driven Contracts](../consumer-driven-contracts/): registry checks against client operations play the same role for a federated graph.

## References and further reading

- Apollo Graph Inc., "Introduction to Apollo Federation", Apollo documentation. <https://www.apollographql.com/docs/graphos/schema-design/federated-schemas/federation>
- Apollo Graph Inc., "Apollo Federation subgraph specification", Apollo documentation. <https://www.apollographql.com/docs/graphos/schema-design/federated-schemas/reference/subgraph-spec>
- GraphQL Foundation, *GraphQL Specification*, October 2021 edition. <https://spec.graphql.org/October2021/>
- GraphQL Foundation, Composite Schemas working group, specification repository on GitHub. <https://github.com/graphql/composite-schemas-spec>
- Apollo Graph Inc., *Principled GraphQL*. <https://principledgraphql.com/>
- Marc-André Giroux, *Production Ready GraphQL*, self-published, 2020.
- Netflix Technology Blog, "How Netflix Scales its API with GraphQL Federation (Part 1)", 2020.
- Chris Richardson, "Pattern: API Composition", microservices.io. <https://microservices.io/patterns/data/api-composition.html>
- Sam Newman, *Building Microservices*, 2nd edition, O'Reilly Media, 2021.
- Wikipedia, "GraphQL". <https://en.wikipedia.org/wiki/GraphQL>
