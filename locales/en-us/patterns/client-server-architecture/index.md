---
title: Client-Server Architecture
slug: client-server-architecture
category: architecture
kind: pattern
summary: Split a system into servers that own resources and offer services, and clients that request those services over a network.
aliases:
  - Client-server model
  - Client/server
tags:
  - architecture-style
  - distributed-systems
  - networking
related:
  - peer-to-peer-architecture
  - layered-architecture
  - broker
  - remote-procedure-invocation
  - request-reply
  - api-gateway
  - backends-for-frontends
  - timeout
---

# Client-Server Architecture

## Summary

In a client-server architecture, a server owns a resource (data, computation, a device) and exposes it as a service, and clients send requests to the server and receive responses. Clients initiate every interaction; servers wait, answer, and never call clients unprompted. It is the default shape of the web, of databases, of email, and of most business systems, and its strength is that one authoritative place holds the shared state.

## Also known as

Client-server model, client/server, request-response architecture.

## Intent

Centralize shared resources and the rules that protect them in one place (the server), let many independent consumers (clients) use them over a network, and allow both sides to evolve, scale, and be deployed separately as long as the protocol between them holds.

## Problem

A regional chain runs twelve hardware stores. Each store has its own point-of-sale application with its own local inventory database. Every night the stores email inventory spreadsheets to headquarters, where someone merges them by hand.

During the day, a contractor calls Store 3 asking for forty bags of cement. Store 3 has ten. The clerk phones Store 7, which "should have plenty", and sends the contractor across town. Store 7 sold its last thirty bags an hour ago. Meanwhile, the online shop, which reads last night's merged spreadsheet, keeps selling cement that no store has. Price changes take a week to reach every register because someone has to update each database. When a register's disk fails, that store loses a day of sales records.

The stores need one shared, current view of inventory and prices, protected by rules that every register obeys, without every register having to know about every other register.

## Context and forces

- **Shared state needs one owner.** Stock levels, account balances, and reservations must be consistent; many copies drift.
- **Consumers are many and varied.** Registers, a website, a mobile app, and a reporting tool all need the same data in different shapes.
- **Clients are less trustworthy and less reliable.** They run on devices you do not control, go offline, and may be tampered with. Business rules enforced only on the client are suggestions.
- **The network is not free.** Every request adds latency and can fail, time out, or arrive twice.
- **Central things become bottlenecks.** A single server is a capacity limit and a single point of failure.
- **Independent evolution.** You want to upgrade the server without forcing every client to update the same day, and vice versa.

## Solution

Split the system into two roles connected by a network protocol, as described in the [client-server model](https://en.wikipedia.org/wiki/Client%E2%80%93server_model):

- **Server**: a long-running process that owns a resource, listens at a known address, enforces the rules for using the resource, and answers requests. It serves many clients concurrently.
- **Client**: a process that knows the server's address, sends requests when it needs something, and presents or uses the responses. Clients do not talk to each other.
- **Protocol**: the contract between them: message formats, operations, error codes, and versioning rules. HTTP, SQL wire protocols, SMTP (Simple Mail Transfer Protocol), and gRPC are all client-server protocols.

The asymmetry is the point. The server is the authority; the client is a consumer. Clients come and go, and the server does not need to know they exist until they call.

Two choices shape every client-server design:

- **Thin or thick client.** A [thin client](https://en.wikipedia.org/wiki/Thin_client) does little more than display what the server sends; a [fat client](https://en.wikipedia.org/wiki/Fat_client) runs substantial logic locally. Thick clients feel faster and work offline, but duplicate logic and are harder to update.
- **Stateless or stateful server interaction.** A [stateless protocol](https://en.wikipedia.org/wiki/Stateless_protocol) puts everything needed to process a request into the request itself, so any server replica can answer it. Roy Fielding's REST (Representational State Transfer) style builds on client-server plus statelessness precisely so that servers can scale horizontally behind a load balancer.

Client-server is a distribution decision, and it combines with structural ones. The server is usually internally a [Layered Architecture](../layered-architecture/), and the classic three-tier system puts presentation on the client, business logic on an application server, and data on a database server.

## Structure

```mermaid
flowchart LR
    R1[Register, Store 3] -->|HTTPS request| LB
    R2[Register, Store 7] -->|HTTPS request| LB
    W[Online shop] -->|HTTPS request| LB
    LB[Load balancer] --> S1[Inventory server A]
    LB --> S2[Inventory server B]
    S1 --> DB[(Inventory database)]
    S2 --> DB
```

Every arrow starts at a client. Registers and the online shop send requests to one well-known address. A load balancer spreads them across identical, stateless server replicas, which share one database as the source of truth. Responses travel back along the same connection. No register ever talks to another register; when Store 3 wants to know what Store 7 has, it asks the server.

## Example

The inventory server exposes two operations: query stock and reserve stock. Reservation is the rule that must live on the server, because two registers may try to sell the last bag of cement at the same moment. The server uses Node's built-in `http` module.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

interface StockLevel { sku: string; storeId: string; onHand: number }
interface ReserveRequest { sku: string; storeId: string; quantity: number; requestId: string }

// Stand-in for the database; a real server would use a transaction or a conditional UPDATE.
const stock = new Map<string, number>([["CEMENT-40LB@store-3", 10], ["CEMENT-40LB@store-7", 0]]);
const completedRequests = new Map<string, StockLevel>(); // makes reserve idempotent

function key(sku: string, storeId: string): string {
  return `${sku}@${storeId}`;
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://localhost");

    if (req.method === "GET" && url.pathname === "/stock") {
      const sku = url.searchParams.get("sku") ?? "";
      const levels: StockLevel[] = [...stock.entries()]
        .filter(([k]) => k.startsWith(`${sku}@`))
        .map(([k, onHand]) => ({ sku, storeId: k.split("@")[1]!, onHand }));
      return send(res, 200, levels);
    }

    if (req.method === "POST" && url.pathname === "/reservations") {
      const body = (await readJson(req)) as ReserveRequest;
      const previous = completedRequests.get(body.requestId);
      if (previous) return send(res, 200, previous); // retry of a request we already handled

      const k = key(body.sku, body.storeId);
      const onHand = stock.get(k) ?? 0;
      if (!Number.isInteger(body.quantity) || body.quantity <= 0) {
        return send(res, 400, { error: "quantity must be a positive integer" });
      }
      if (onHand < body.quantity) {
        return send(res, 409, { error: "insufficient stock", onHand });
      }
      stock.set(k, onHand - body.quantity);
      const result: StockLevel = { sku: body.sku, storeId: body.storeId, onHand: onHand - body.quantity };
      completedRequests.set(body.requestId, result);
      return send(res, 201, result);
    }

    send(res, 404, { error: "not found" });
  } catch {
    send(res, 500, { error: "internal error" });
  }
});

server.listen(8080);
```

The client is a small typed wrapper that every register and the online shop share. It hides the protocol, applies a timeout, and turns HTTP status codes into meaningful results.

```typescript
import type { ReserveRequest, StockLevel } from "./inventory-protocol"; // types shared with the server

export class InsufficientStockError extends Error {
  constructor(public readonly onHand: number) {
    super(`Only ${onHand} in stock`);
    this.name = "InsufficientStockError";
  }
}

export class InventoryClient {
  constructor(private readonly baseUrl: string, private readonly timeoutMs = 3_000) {}

  async stockFor(sku: string): Promise<StockLevel[]> {
    const response = await fetch(`${this.baseUrl}/stock?sku=${encodeURIComponent(sku)}`, {
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) throw new Error(`Stock query failed: HTTP ${response.status}`);
    return (await response.json()) as StockLevel[];
  }

  // Pass the same requestId when retrying, so the server can deduplicate.
  async reserve(sku: string, storeId: string, quantity: number, requestId: string = crypto.randomUUID()): Promise<StockLevel> {
    const response = await fetch(`${this.baseUrl}/reservations`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sku, storeId, quantity, requestId } satisfies ReserveRequest),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (response.status === 409) {
      const body = (await response.json()) as { onHand: number };
      throw new InsufficientStockError(body.onHand);
    }
    if (!response.ok) throw new Error(`Reservation failed: HTTP ${response.status}`);
    return (await response.json()) as StockLevel;
  }
}

// At the Store 3 register
const inventory = new InventoryClient("https://inventory.example.internal");

const levels = await inventory.stockFor("CEMENT-40LB");
const elsewhere = levels.filter((l) => l.storeId !== "store-3" && l.onHand >= 30);
console.log(elsewhere.length ? `Try ${elsewhere[0]!.storeId}` : "No other store has 30 bags");

try {
  await inventory.reserve("CEMENT-40LB", "store-3", 10);
} catch (error) {
  if (error instanceof InsufficientStockError) console.log(`Sold out here: ${error.onHand} left`);
  else throw error;
}
```

The rule "never sell stock you do not have" lives only on the server; a modified or buggy register cannot break it. The `requestId` lets a client safely retry a reservation after a timeout without reserving twice, a technique covered in [Idempotency Key](../idempotency-key/). The `StockLevel` and `ReserveRequest` types are shared between both sides, which is the protocol contract expressed in code.

## When to use

- Several users or devices must share one consistent, current set of data.
- Business rules, security checks, or licensing must be enforced in a place the user cannot tamper with.
- You want to update logic centrally without redeploying every client.
- Clients are resource-constrained (browsers, phones, kiosks, embedded devices) and the heavy lifting belongs on managed hardware.
- You need central auditing, backup, and access control over a resource.

## When to not use

- Participants have roughly equal roles and resources, and a central server would be the only bottleneck; consider [Peer-to-Peer Architecture](../peer-to-peer-architecture/).
- The application must work fully offline for long periods, and a central authority is not available; use local-first designs with replication, for example a [Conflict-Free Replicated Data Type](../conflict-free-replicated-data-type/).
- The server must push events to many consumers as they happen and clients mostly listen; an [Event-Driven Architecture](../event-driven-architecture/) with a [Publish-Subscribe Channel](../publish-subscribe-channel/) fits better than repeated polling.
- Clients and servers need location transparency, dynamic discovery, and many heterogeneous services; add a [Broker](../broker/) between them.
- Everything runs in one process on one machine. A network boundary adds failure modes for no benefit.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One authoritative copy of shared data | The server is a bottleneck and, without replication, a single point of failure |
| Rules and security enforced where clients cannot bypass them | Every interaction pays network latency and can fail partway |
| Server and clients deploy and evolve independently | Protocol changes need versioning and backward compatibility |
| Simple mental model: who calls whom is always clear | Server capacity must grow with the number of clients |
| Clients can be thin and cheap | Clients are useless when the server or network is down |
| Central backup, audit, and access control | Server operators carry the cost of everyone's requests |

The central tension is centralization. Putting the resource and its rules in one place is what makes the data consistent and the rules trustworthy, and it is also what makes the server a bottleneck, a cost center, and a target. Most of modern infrastructure (load balancers, read replicas, caches, CDNs, failover) exists to keep the logical simplicity of "one server" while physically spreading the load. When even that is not enough, or when no party should be trusted as the central authority, you are in peer-to-peer territory.

## Implementation notes

- **Never trust the client.** Validate every input on the server, even if the client already validated it.
- **Prefer stateless request handling.** Keep session state in the request (a token) or in a shared store, so any replica can serve any request and you can scale out.
- **Design for partial failure.** Clients need a [Timeout](../timeout/) on every call, careful [Retry](../retry/) behavior, and idempotent operations on the server.
- **Version the protocol.** Add fields rather than changing them; support old clients for a defined period. Registers in stores may update weeks after the server does.
- **Choose the interaction style deliberately.** [Request-Reply](../request-reply/) over HTTP is the default; [Remote Procedure Invocation](../remote-procedure-invocation/) frameworks such as gRPC make calls look local, which is convenient and can hide network costs.
- **Shape the API for each client type when they diverge.** An [API Gateway](../api-gateway/) or [Backends for Frontends](../backends-for-frontends/) sits on the server side and tailors responses for web, mobile, and partner clients.
- **Test the contract.** Share types or a schema (OpenAPI, Protocol Buffers) between client and server, and run contract tests in both builds.

## Known uses

- The World Wide Web: browsers are clients and web servers answer HTTP requests, as specified in RFC 9110.
- Relational databases such as PostgreSQL and MySQL: applications connect as clients over a wire protocol.
- Email: mail clients use SMTP to send and IMAP to read from mail servers.
- The Domain Name System: resolvers query name servers, which are themselves clients of other name servers.
- X Window System: an inverted naming case where the "server" is the display on the user's machine and applications are its clients.

## Related patterns

- [Peer-to-Peer Architecture](../peer-to-peer-architecture/): the symmetric alternative, where every node is both client and server.
- [Layered Architecture](../layered-architecture/): the usual internal structure of a server, and the basis of n-tier deployments.
- [Broker](../broker/): adds an intermediary that locates servers and forwards requests, decoupling clients from server locations.
- [Remote Procedure Invocation](../remote-procedure-invocation/): one way for clients to call servers, making remote calls look like local ones.
- [Request-Reply](../request-reply/): the basic message exchange that client-server relies on.
- [API Gateway](../api-gateway/): a single server-side entry point in front of many servers.
- [Backends for Frontends](../backends-for-frontends/): one server per client type, so each client gets an API shaped for it.
- [Timeout](../timeout/): the first defense every client needs against a slow server.

## References and further reading

- Len Bass, Paul Clements, and Rick Kazman, *Software Architecture in Practice*, 4th edition, Addison-Wesley, 2021. Treats client-server as a component-and-connector pattern.
- Roy Thomas Fielding, "Architectural Styles and the Design of Network-based Software Architectures", doctoral dissertation, University of California, Irvine, 2000. Chapter 3 surveys client-server and its variants; chapter 5 derives REST from them. <https://ics.uci.edu/~fielding/pubs/dissertation/top.htm>
- David Garlan and Mary Shaw, "An Introduction to Software Architecture", Carnegie Mellon University technical report CMU-CS-94-166, 1994. <https://www.cs.cmu.edu/afs/cs/project/able/www/paper_abstracts/intro_softarch.html>
- R. Fielding, M. Nottingham, and J. Reschke (editors), "HTTP Semantics", RFC 9110, IETF, 2022. <https://www.rfc-editor.org/rfc/rfc9110>
- Andrew S. Tanenbaum and Maarten van Steen, *Distributed Systems: Principles and Paradigms*, 2nd edition, Pearson Prentice Hall, 2007. Chapter 2 on system architectures.
- Microsoft, "N-tier architecture style", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/n-tier>
- Wikipedia, "Client-server model". <https://en.wikipedia.org/wiki/Client%E2%80%93server_model>
