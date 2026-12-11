---
title: Microservice Architecture
slug: microservice-architecture
category: architecture
kind: pattern
summary: Build one application as a suite of small services, each owning one business capability and its own data, that teams can deploy independently.
aliases:
  - Microservices
tags:
  - architecture-style
  - distributed-systems
  - independent-deployment
  - team-topology
related:
  - modular-monolith
  - monolithic-architecture
  - service-oriented-architecture
  - database-per-service
  - api-gateway
  - decompose-by-business-capability
  - distributed-monolith
  - strangler-fig-application
---

# Microservice Architecture

## Summary

A microservice architecture splits one application into a set of small services, each built around a business capability, owning its own data, and deployable on its own. Services communicate over the network through well-defined APIs or events, and each is usually owned by one team. You gain independent delivery and scaling per capability; you pay for it with the full cost of a distributed system.

## Also known as

Microservices. James Lewis and Martin Fowler's 2014 article popularized the term and its usual characteristics.

## Intent

Let several teams develop, deploy, and scale parts of one product independently, by drawing hard boundaries around business capabilities and making the network the only way across them.

## Problem

An online retailer started with one application and one database. Five years and eighty engineers later, the application has grown into twelve teams' worth of code. A release goes out every two weeks because coordinating twelve teams' changes, running a 90-minute test suite, and getting sign-off takes that long. A bug in the recommendations code once took down checkout. The search team wants to scale its CPU-hungry indexing separately from the order pipeline but cannot, because they ship as one process. The payments team must pass a stricter compliance audit than everyone else, and the whole codebase falls into its scope.

The teams are not short of skill. They are short of independence. Every team's release depends on every other team's, every component shares the same failure domain, and every scaling decision is made for the whole application at once. Splitting the code into modules helped with readability (see [Modular Monolith](../modular-monolith/)), but not with releases, scaling, or blast radius.

## Context and forces

- **Team autonomy.** Many teams want to ship on their own schedule without a release train. [Conway's law](https://en.wikipedia.org/wiki/Conway%27s_law) says your architecture will mirror your communication structure either way.
- **Different scaling and reliability needs.** Search, checkout, and reporting have very different load and availability profiles.
- **Fault isolation.** A memory leak in one capability should not take down another.
- **Technology fit.** Occasionally a capability benefits from a different language, runtime, or data store.
- **Distribution is expensive.** Network calls fail, add latency, and cannot share a database transaction. The [fallacies of distributed computing](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing) all apply.
- **Operational maturity.** Dozens of deployables need automated deployment, monitoring, tracing, and on-call ownership.

## Solution

Decompose the application by business capability or by domain-driven design subdomain (see [Decompose by Business Capability](../decompose-by-business-capability/) and [Decompose by Subdomain](../decompose-by-subdomain/)), and make each piece a separately deployable service. Lewis and Fowler list the common characteristics:

- **Componentization via services.** Services, not libraries, are the unit of composition, so they can be replaced and deployed independently.
- **Organized around business capabilities.** Each service is end to end for its capability, from API to storage, and owned by a cross-functional team.
- **Products, not projects.** The team that builds a service runs it.
- **Smart endpoints and dumb pipes.** Business logic lives in services; communication uses simple HTTP or a lightweight message broker, not an intelligent bus.
- **Decentralized governance and data management.** Each service picks what suits it and owns its data ([Database per Service](../database-per-service/)).
- **Infrastructure automation.** Continuous delivery is a prerequisite, not an afterthought.
- **Design for failure.** Every remote call can fail, so timeouts, retries, and [Circuit Breakers](../circuit-breaker/) are standard equipment.
- **Evolutionary design.** Services are expected to be split, merged, and replaced.

The participants are:

- **Services**: each one a deployable process with its own API and private datastore.
- **API gateway** or [Backends for Frontends](../backends-for-frontends/): a single entry point for clients that routes and aggregates (see [API Gateway](../api-gateway/)).
- **Communication channels**: synchronous HTTP or gRPC for queries, and asynchronous events for propagating changes (see [Event-Driven Architecture](../event-driven-architecture/)).
- **Platform**: service discovery, configuration, deployment pipelines, observability, and often a [Service Mesh](../service-mesh/).

The crucial difference from [Service-Oriented Architecture](../service-oriented-architecture/) is scope and intent. SOA integrates an enterprise's systems for reuse, often through central infrastructure and shared models. Microservices decompose one product for independent deployability, push logic to the endpoints, and refuse shared databases. The crucial difference from a [Modular Monolith](../modular-monolith/) is that module boundaries are enforced by process and network boundaries, which buys independent deployment and isolation and costs everything that comes with distribution.

## Structure

```mermaid
flowchart LR
    Client[Web and mobile clients] --> GW[API gateway]
    GW --> Cat[Catalog service]
    GW --> Ord[Order service]
    GW --> Pay[Payment service]
    Cat --> CatDB[(Catalog DB)]
    Ord --> OrdDB[(Order DB)]
    Pay --> PayDB[(Payment DB)]
    Ord -- HTTP: reserve stock --> Inv[Inventory service]
    Inv --> InvDB[(Inventory DB)]
    Ord -- OrderPlaced event --> Bus[(Event broker)]
    Bus --> Pay
    Bus --> Ship[Shipping service]
    Ship --> ShipDB[(Shipping DB)]
```

Clients talk to the gateway, which routes to services. Each service owns its database, and no service reads another's tables. The order service makes a synchronous call when it needs an answer now (can I reserve this stock?) and publishes an event when it is announcing a fact (an order was placed). Payment and shipping react to the event on their own schedule. Each box is a separately built and deployed artifact, usually run as several instances behind a load balancer.

## Example

This TypeScript shows the order service's side: its own data, a typed client for the inventory service with a timeout and an idempotency key, and an event published through an outbox. It uses only Node.js built-ins to stay framework-neutral.

```typescript
import { randomUUID } from "node:crypto";

// --- Inventory service client: the only way into another service's data ---
export class InventoryUnavailableError extends Error {}
export class OutOfStockError extends Error {
  constructor(public readonly sku: string) { super(`Out of stock: ${sku}`); }
}

interface ReserveRequest { reservationId: string; lines: { sku: string; quantity: number }[] }

class InventoryClient {
  constructor(private readonly baseUrl: string) {}

  async reserve(request: ReserveRequest, deadline: AbortSignal): Promise<void> {
    let response: Response;
    try {
      response = await fetch(new URL("/v1/reservations", this.baseUrl), {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": request.reservationId },
        body: JSON.stringify(request),
        signal: AbortSignal.any([deadline, AbortSignal.timeout(800)]),
      });
    } catch (cause) {
      throw new InventoryUnavailableError("inventory did not respond", { cause });
    }
    if (response.status === 409) {
      const body = (await response.json()) as { sku: string };
      throw new OutOfStockError(body.sku);
    }
    if (!response.ok) throw new InventoryUnavailableError(`inventory returned ${response.status}`);
  }
}

// --- The order service's own persistence ---
interface Order {
  id: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
  status: "pending" | "confirmed" | "rejected";
}

interface OrderStore {
  // Saves the order and an outbox row atomically in the order service's database.
  saveWithEvent(order: Order, event: { type: string; payload: unknown }): Promise<void>;
}

// --- Application service ---
export class PlaceOrder {
  constructor(private readonly store: OrderStore, private readonly inventory: InventoryClient) {}

  async execute(customerId: string, lines: Order["lines"], deadline: AbortSignal): Promise<Order> {
    const order: Order = { id: randomUUID(), customerId, lines, status: "pending" };

    await this.inventory.reserve(
      { reservationId: order.id, lines: lines.map(({ sku, quantity }) => ({ sku, quantity })) },
      deadline,
    );

    const confirmed: Order = { ...order, status: "confirmed" };
    await this.store.saveWithEvent(confirmed, {
      type: "OrderPlaced",
      payload: {
        orderId: confirmed.id,
        customerId,
        totalCents: lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0),
      },
    });
    return confirmed;
  }
}
```

The HTTP edge of the service maps domain errors to status codes and enforces a request deadline:

```typescript
import { createServer } from "node:http";

declare const store: OrderStore;
const placeOrder = new PlaceOrder(store, new InventoryClient(process.env.INVENTORY_URL ?? "http://inventory:8080"));

createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/v1/orders") {
    res.writeHead(404).end();
    return;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const { customerId, lines } = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
    customerId: string;
    lines: Order["lines"];
  };

  try {
    const order = await placeOrder.execute(customerId, lines, AbortSignal.timeout(2_000));
    res.writeHead(201, { "content-type": "application/json" }).end(JSON.stringify(order));
  } catch (error) {
    if (error instanceof OutOfStockError) {
      res.writeHead(409, { "content-type": "application/json" }).end(JSON.stringify({ sku: error.sku }));
    } else if (error instanceof InventoryUnavailableError) {
      res.writeHead(503, { "retry-after": "5" }).end();
    } else {
      res.writeHead(500).end();
    }
  }
}).listen(8080);
```

Notice what the code does not do. It does not join against the inventory tables, because it cannot: they live in another database owned by another team. It does not call payment or shipping, which react to `OrderPlaced`. And it does not assume the inventory call succeeds. If the order write fails after stock was reserved, the reservation needs to expire or be released by a compensating action, which is why multi-service workflows usually become a [Saga](../saga/).

## When to use

- Several teams (as a rough guide, more than two or three) work on one product and are slowed down by shared releases.
- Parts of the system have clearly different scaling, availability, security, or compliance needs.
- Domain boundaries are well understood, ideally already proven as modules in a monolith.
- You have, or will build, the platform: automated deployment, centralized logging and metrics, [Distributed Tracing](../distributed-tracing/), and on-call ownership per service.
- You are incrementally replacing a legacy system and can carve capabilities out one at a time with a [Strangler Fig Application](../strangler-fig-application/).

## When to not use

- A small team, a new product, or an unproven domain. Fowler's "Monolith First" and "Microservice Premium" arguments apply: the overhead dominates until the system is complex enough to need it.
- Boundaries are unclear. Wrong boundaries are far more expensive to move across a network than across modules, and they produce a [Distributed Monolith](../distributed-monolith/).
- Most operations need strong consistency across what would be several services. Splitting them forces sagas and eventual consistency onto problems that a single transaction solves.
- You lack operational maturity. Without automated deployment and observability, twenty services mean twenty times the toil.
- The goal is code organization alone. A [Modular Monolith](../modular-monolith/) gives you boundaries without the network.
- You are tempted to make services tiny for their own sake; that leads to [Nanoservices](../nanoservices/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Teams deploy independently and often | Network latency, partial failure, and retries everywhere |
| Each service scales and is sized independently | No cross-service transactions; eventual consistency and sagas |
| Failures are isolated to one service, given resilience patterns | Significant platform and operations investment |
| Clear ownership; small codebases are easier to understand | Cross-cutting changes span repositories, teams, and releases |
| Freedom to pick technology per service | End-to-end testing and debugging are much harder |
| Services can be rewritten or replaced individually | Data duplication, contract versioning, and service discovery to manage |

The central tension is between autonomy and distribution cost. Every benefit comes from the process boundary: independent deploys, independent scaling, fault isolation. Every cost comes from it too: the network is slow, unreliable, and transaction-free. Microservices pay off when organizational scale makes coordination the bottleneck, which is a people problem as much as a technical one. Before that point, the "microservice premium" is pure overhead. Start with well-separated modules, extract a service when a specific boundary has a specific reason to be independent, and measure whether lead time actually improves.

## Implementation notes

- **Get boundaries right first.** Use [Bounded Contexts](../bounded-context/) and business capabilities, not technical layers. A "database service" or "validation service" is a sign of the wrong cut.
- **Own your data.** No shared tables. Share data through APIs and events; accept duplication where needed, and use [Event-Carried State Transfer](../event-carried-state-transfer/) to keep copies fresh.
- **Prefer asynchronous collaboration.** Long chains of synchronous calls multiply latency and couple availability. Where you must call synchronously, use [Timeout](../timeout/), [Retry](../retry/), and [Circuit Breaker](../circuit-breaker/), and propagate deadlines.
- **Publish reliably.** Use the [Transactional Outbox](../transactional-outbox/) so a database write and its event cannot diverge.
- **Version contracts and test them.** [Consumer-Driven Contracts](../consumer-driven-contracts/) catch breaking changes before deploy; [Tolerant Reader](../tolerant-reader/) keeps consumers from breaking on additions.
- **Standardize the boring parts.** A [Microservice Chassis](../microservice-chassis/) or [Service Template](../service-template/) gives every service logging, metrics, health checks, and configuration the same way.
- **Watch for the distributed monolith.** If services must be released together, share a database, or call each other synchronously for every request, you have the costs of both styles and the benefits of neither.

## Known uses

- Amazon, Netflix, and Uber have each described large-scale service-oriented or microservice architectures in public talks and engineering blogs.
- Netflix open-sourced much of its early microservice tooling, including Eureka for service discovery and Zuul for gateway routing.
- Amazon Prime Video's 2023 engineering post described moving one monitoring service from distributed serverless components back into a single process, cutting cost, a useful reminder that the style is a choice per system.
- Kubernetes, service meshes such as Istio and Linkerd, and tracing tools such as OpenTelemetry form much of today's common microservice platform.

## Related patterns

- [Monolithic Architecture](../monolithic-architecture/): the single-deployable alternative and the usual starting point.
- [Modular Monolith](../modular-monolith/): module boundaries without network boundaries; a common stepping stone.
- [Service-Oriented Architecture](../service-oriented-architecture/): the enterprise integration ancestor, with central infrastructure and shared models.
- [Database per Service](../database-per-service/): the data ownership rule at the heart of the style.
- [API Gateway](../api-gateway/): the single entry point that hides service topology from clients.
- [Decompose by Business Capability](../decompose-by-business-capability/): a primary technique for finding service boundaries.
- [Distributed Monolith](../distributed-monolith/): the anti-pattern of services that cannot change independently.
- [Strangler Fig Application](../strangler-fig-application/): how most teams migrate toward microservices.

## References and further reading

- James Lewis and Martin Fowler, "Microservices: a definition of this new architectural term", martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, 2nd edition, O'Reilly Media, 2021. <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Microservice Architecture", microservices.io. <https://microservices.io/patterns/microservices.html>
- Martin Fowler, "MicroservicePremium", martinfowler.com, 2015. <https://martinfowler.com/bliki/MicroservicePremium.html>
- Martin Fowler, "Microservice Trade-Offs", martinfowler.com, 2015. <https://martinfowler.com/articles/microservice-trade-offs.html>
- Martin Fowler, "MonolithFirst", martinfowler.com, 2015. <https://martinfowler.com/bliki/MonolithFirst.html>
- Microsoft, "Microservices architecture style", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/microservices>
- Wikipedia, "Microservices". <https://en.wikipedia.org/wiki/Microservices>
