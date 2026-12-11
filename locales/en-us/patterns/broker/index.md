---
title: Broker
slug: broker
category: architecture
kind: pattern
summary: Decouple clients from the location and implementation of remote services by routing every request through an intermediary that finds the right server, forwards the call, and returns the result.
aliases:
  - Broker architecture
  - Object request broker
tags:
  - architecture-style
  - distributed-systems
  - middleware
  - location-transparency
related:
  - proxy
  - remote-procedure-invocation
  - message-broker
  - client-server-architecture
  - service-registry
  - server-side-discovery
  - service-mesh
  - api-gateway
---

# Broker

## Summary

The Broker pattern puts an intermediary between clients and servers in a distributed system. Servers register their services with the broker; clients call services through local proxies as if they were local objects; the broker locates a suitable server, forwards the request, and relays the response. Clients never need to know where a service runs, what language it is written in, or how many copies exist.

## Also known as

Broker architecture, object request broker (ORB), the term used by CORBA (Common Object Request Broker Architecture).

## Intent

Structure a distributed system of decoupled components that interact by remote service invocations, hiding network location, transport, and platform differences behind a uniform intermediary, so that components can be added, moved, replaced, and replicated without changing their callers.

## Problem

A logistics company runs a checkout flow for its business customers. To quote a shipment, the checkout code needs a rate from the rating service, a slot from the warehouse scheduler, and a customs estimate for international parcels. Each service was built by a different team, in a different language, and runs on its own hosts.

Today the checkout code calls each one directly. It holds hard-coded host names, a hand-written HTTP client per service, a different serialization format for the customs service, and three different retry loops. When the rating team moved to a new data center, checkout had to be redeployed with new addresses. When the scheduler was split into two regional instances, every caller had to learn which region to call. Adding a fourth service means writing yet another client by hand.

The callers are full of distribution plumbing that has nothing to do with quoting shipments. They want to write `rates.quote(shipment)` and get an answer, wherever the rating service happens to run today.

## Context and forces

- **Components are distributed and heterogeneous.** Services run on different hosts, languages, and platforms.
- **Locations change.** Services move, scale out, fail over, and get split, and callers should not have to care.
- **Remote calls should look simple.** Application developers want to invoke a service with a method call, not hand-craft requests.
- **Remote calls are not local calls.** They fail partially, take time, and cost bandwidth; too much transparency hides that.
- **Services must be discoverable.** Something has to know which servers offer which services right now.
- **Interoperability.** Systems built on different brokers or protocols sometimes need to talk to each other.
- **The intermediary is in every path.** Whatever sits in the middle adds latency and must be highly available.

## Solution

Introduce a **broker** component that is responsible for coordinating communication: registering servers, locating them for clients, forwarding requests, and returning results and errors. Clients and servers talk only to the broker, through proxies that hide the remote mechanics.

The participants, as described in *Pattern-Oriented Software Architecture* (POSA1), are:

- **Client**: application code that wants a service. It calls methods on a client-side proxy.
- **Client-side proxy**: a local stand-in with the same interface as the remote service. It marshals the call (turns method name and arguments into a message), sends it to the broker, waits for the reply, and unmarshals the result or error. This is a remote [Proxy](../proxy/).
- **Broker**: keeps a registry of which servers offer which services, receives requests, picks a server (possibly load-balancing across several), forwards the request, and routes the reply back. It may also provide naming, security, and lifecycle services.
- **Server-side proxy** (often called a skeleton): receives forwarded requests, unmarshals them, invokes the real service implementation, and marshals the response.
- **Server**: the actual service implementation. It registers itself with the broker at startup.
- **Bridge** (optional): connects two brokers that use different protocols, so that a client on one network can reach a server on another.

Interfaces are usually defined once in an [interface description language](https://en.wikipedia.org/wiki/Interface_description_language) (CORBA IDL, Protocol Buffers, Thrift) and the proxies are generated from it.

### Broker versus Message Broker and similar patterns

The catalog contains several intermediaries that are easy to confuse:

- [Message Broker](../message-broker/) (from *Enterprise Integration Patterns*) is a hub that receives asynchronous messages and routes them to destinations. Senders publish and move on. The POSA Broker is about synchronous remote invocation: a caller makes what looks like a method call and waits for a typed result. Modern products called "message brokers" (RabbitMQ, ActiveMQ) are the former.
- [Remote Procedure Invocation](../remote-procedure-invocation/) is the interaction style a Broker supports; the Broker adds location transparency and a registry on top of it. Plain RPC clients usually connect directly to a known server.
- [Service Registry](../service-registry/) with [Server-Side Discovery](../server-side-discovery/) is the microservices decomposition of the same responsibilities: a registry knows where instances are, and a router or load balancer forwards requests.
- An [API Gateway](../api-gateway/) is an edge intermediary for external clients, focused on routing, aggregation, and security at the system boundary, rather than a general invocation fabric between internal components.
- A [Service Mesh](../service-mesh/) distributes broker duties (discovery, routing, retries, encryption) into a sidecar next to every service, which removes the single central hop.

## Structure

```mermaid
sequenceDiagram
    participant C as Checkout (client)
    participant CP as RatingService proxy
    participant B as Broker
    participant SP as Skeleton
    participant S as Rating server
    S->>B: register("RatingService", endpoint)
    C->>CP: quote(shipment)
    CP->>B: request {service, method, args}
    B->>B: look up a live server
    B->>SP: forward request
    SP->>S: quote(shipment)
    S-->>SP: Quote
    SP-->>B: response
    B-->>CP: response
    CP-->>C: Quote
```

At startup each server registers its services with the broker. When the client calls a method on its proxy, the proxy marshals the call into a request and hands it to the broker. The broker looks up a server that offers the service, forwards the request to that server's skeleton, and relays the response. To the client, `quote` is an ordinary asynchronous method. If the rating service moves or gains a second instance, only the broker's registry changes.

## Example

This TypeScript broker connects services that register by name. The client-side proxy is generated at run time with a JavaScript `Proxy`, typed by the service interface, so the client code reads like local calls. The network is abstracted behind an `Endpoint` function; in production it would be an HTTP or gRPC call, and the broker would run as its own process.

```typescript
// ---- protocol shared by everyone ----
interface BrokerRequest { requestId: string; service: string; method: string; args: unknown[] }
type BrokerResponse =
  | { requestId: string; ok: true; result: unknown }
  | { requestId: string; ok: false; error: { code: string; message: string } };

type Endpoint = (request: string) => Promise<string>; // serialized in, serialized out

export class ServiceUnavailableError extends Error {
  constructor(service: string) {
    super(`No live server for service "${service}"`);
    this.name = "ServiceUnavailableError";
  }
}

export class RemoteError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "RemoteError";
  }
}

// ---- broker ----
export class Broker {
  private readonly registry = new Map<string, Endpoint[]>();
  private readonly cursor = new Map<string, number>();

  register(service: string, endpoint: Endpoint): () => void {
    this.registry.set(service, [...(this.registry.get(service) ?? []), endpoint]);
    return () => this.registry.set(service, (this.registry.get(service) ?? []).filter((e) => e !== endpoint));
  }

  async forward(raw: string): Promise<string> {
    const request = JSON.parse(raw) as BrokerRequest;
    const endpoints = this.registry.get(request.service) ?? [];
    // Try each registered server once, starting from the next one in round-robin order.
    const start = this.cursor.get(request.service) ?? 0;
    this.cursor.set(request.service, start + 1);
    for (let i = 0; i < endpoints.length; i++) {
      const endpoint = endpoints[(start + i) % endpoints.length]!;
      try {
        return await endpoint(raw);
      } catch {
        // transport failure: try the next server
      }
    }
    const failure: BrokerResponse = {
      requestId: request.requestId,
      ok: false,
      error: { code: "UNAVAILABLE", message: new ServiceUnavailableError(request.service).message },
    };
    return JSON.stringify(failure);
  }
}

// ---- server-side proxy (skeleton) ----
export function skeleton<T extends object>(implementation: T): Endpoint {
  return async (raw) => {
    const { requestId, method, args } = JSON.parse(raw) as BrokerRequest;
    const fn = (implementation as Record<string, unknown>)[method];
    let response: BrokerResponse;
    if (typeof fn !== "function") {
      response = { requestId, ok: false, error: { code: "NO_SUCH_METHOD", message: method } };
    } else {
      try {
        response = { requestId, ok: true, result: await fn.apply(implementation, args) };
      } catch (e) {
        response = { requestId, ok: false, error: { code: "SERVER_ERROR", message: (e as Error).message } };
      }
    }
    return JSON.stringify(response);
  };
}

// ---- client-side proxy ----
type Remote<T> = { [K in keyof T]: T[K] extends (...a: infer A) => infer R ? (...a: A) => Promise<Awaited<R>> : never };

export function clientProxy<T extends object>(service: string, toBroker: Endpoint): Remote<T> {
  return new Proxy({} as Remote<T>, {
    get(_target, method) {
      if (typeof method !== "string" || method === "then") return undefined; // not a thenable
      return async (...args: unknown[]) => {
        const request: BrokerRequest = { requestId: crypto.randomUUID(), service, method, args };
        const response = JSON.parse(await toBroker(JSON.stringify(request))) as BrokerResponse;
        if (!response.ok) {
          if (response.error.code === "UNAVAILABLE") throw new ServiceUnavailableError(service);
          throw new RemoteError(response.error.code, response.error.message);
        }
        return response.result;
      };
    },
  });
}
```

Two rating servers and a scheduler register with the broker; the checkout code only knows service names and interfaces.

```typescript
interface Shipment { originZip: string; destinationCountry: string; weightKg: number }
interface Quote { carrier: string; priceCents: number; transitDays: number }

interface RatingService { quote(shipment: Shipment): Promise<Quote> }
interface SchedulerService { nextPickupSlot(warehouseId: string): Promise<string> }

const broker = new Broker();

// Servers register at startup (in production: over the network, with health checks).
const ratingImpl = (carrier: string): RatingService => ({
  async quote({ weightKg, destinationCountry }) {
    const base = destinationCountry === "US" ? 899 : 2_499;
    return { carrier, priceCents: base + Math.ceil(weightKg) * 120, transitDays: destinationCountry === "US" ? 3 : 7 };
  },
});
broker.register("RatingService", skeleton(ratingImpl("rating-east-1")));
const deregisterWest = broker.register("RatingService", skeleton(ratingImpl("rating-west-1")));
broker.register("SchedulerService", skeleton<SchedulerService>({
  async nextPickupSlot(warehouseId) { return `${warehouseId}: 2026-12-12T09:00-11:00`; },
}));

// Client side: the transport to the broker would be an HTTP call in production.
const toBroker: Endpoint = (raw) => broker.forward(raw);
const rates = clientProxy<RatingService>("RatingService", toBroker);
const scheduler = clientProxy<SchedulerService>("SchedulerService", toBroker);

async function quoteCheckout(shipment: Shipment, warehouseId: string) {
  const [quote, slot] = await Promise.all([rates.quote(shipment), scheduler.nextPickupSlot(warehouseId)]);
  return { ...quote, pickup: slot };
}

console.log(await quoteCheckout({ originZip: "60601", destinationCountry: "DE", weightKg: 4.2 }, "wh-chicago"));
deregisterWest(); // the west server is retired; checkout code does not change
console.log(await quoteCheckout({ originZip: "60601", destinationCountry: "US", weightKg: 1.0 }, "wh-chicago"));
```

Checkout calls `rates.quote(shipment)` and receives a `Quote`; it never sees host names, serialization, or which of the two rating servers answered. Retiring a server, adding a third, or moving one to another data center only changes registrations. Errors still surface as typed exceptions, because hiding failure entirely would make the remote call dishonest.

## When to use

- Several distributed services, possibly in different languages or platforms, call each other with request-and-response semantics.
- Service locations, counts, or versions change often, and callers should be insulated from that.
- You want application developers to invoke remote functionality through typed interfaces rather than hand-built requests.
- You need central places to apply cross-cutting policies on remote calls: authentication, quotas, auditing, routing.
- You must connect systems built on different middleware, using bridges between brokers.

## When to not use

- There are only two or three services with stable addresses. A direct client with a configuration entry is simpler; see [Client-Server Architecture](../client-server-architecture/).
- Communication is naturally asynchronous and fire-and-forget. Use [Messaging](../messaging/) with a [Message Broker](../message-broker/) instead of blocking remote calls.
- Latency budgets are tight and an extra network hop per call is unacceptable. Prefer client-side discovery or a [Service Mesh](../service-mesh/), which route directly between services.
- You cannot operate a highly available central component. A broker outage stops every interaction.
- Calls are chatty and fine-grained. Making remote calls look local encourages designs that make hundreds of round trips; design coarse-grained interfaces first, as in [Remote Facade](../remote-facade/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Location transparency: servers move and scale without client changes | Every call pays an extra hop through the broker |
| Typed, local-looking interfaces for remote services | Local-looking calls hide latency and partial failure |
| Central registry enables load balancing and failover | Broker is a single point of failure and potential bottleneck |
| Interoperability across languages and platforms | Generated stubs and IDLs add tooling and versioning overhead |
| One place for security, auditing, and quotas | Debugging spans client, broker, and server processes |
| Bridges connect different middleware worlds | Heavyweight broker platforms have historically been complex to operate |

The central tension is transparency versus honesty about distribution. The broker's promise is that remote services look local, which makes them easy to use and easy to misuse: a loop that calls a remote method per order line feels harmless and costs a network round trip per iteration. Successful broker-based systems keep the location transparency (callers do not know where servers are) and drop the illusion of locality (callers know a call is remote, asynchronous, and fallible). That is why modern RPC frameworks return promises, require deadlines, and expose typed error codes.

## Implementation notes

- **Generate proxies from a contract.** Use an IDL or schema (Protocol Buffers, OpenAPI, Thrift) and generate client and server stubs, so the contract is versioned in one place.
- **Make every call carry a deadline.** A [Timeout](../timeout/) on the client and deadline propagation through the broker prevent one slow server from tying up all callers.
- **Keep the broker highly available.** Run several broker instances behind a load balancer, with registration state replicated or rebuilt from server heartbeats.
- **Use health checks, not just registration.** Servers should renew registrations periodically, and the broker should evict servers that stop renewing.
- **Distinguish transport errors from application errors.** Retry the first kind on another server when the operation is idempotent; never blindly retry the second.
- **Consider dropping the central hop.** Many modern systems keep the broker's registry but let the client-side proxy call servers directly after a lookup ([Client-Side Discovery](../client-side-discovery/)), or push the routing into sidecars ([Service Mesh](../service-mesh/)).
- **Propagate context.** Carry a correlation ID, the caller's identity, and the deadline in every request envelope, so traces span client, broker, and server.

## Known uses

- CORBA, standardized by the Object Management Group, defined object request brokers with IDL-generated stubs and skeletons and inter-ORB bridging through IIOP (Internet Inter-ORB Protocol).
- Java RMI (Remote Method Invocation) uses client stubs and the RMI registry for naming; early versions also generated server-side skeletons.
- Microsoft DCOM (Distributed Component Object Model) brokered calls between COM components on different machines.
- Many gRPC deployments use a proxy or load balancer such as Envoy as the broker between generated client stubs and servers.
- Enterprise service buses and API management platforms often play a broker role between internal consumers and providers.

## Related patterns

- [Proxy](../proxy/): the client-side and server-side proxies are remote proxies.
- [Remote Procedure Invocation](../remote-procedure-invocation/): the interaction style a broker mediates.
- [Message Broker](../message-broker/): an asynchronous message routing hub; same word, different pattern.
- [Client-Server Architecture](../client-server-architecture/): the simpler direct arrangement the broker builds on.
- [Service Registry](../service-registry/) and [Server-Side Discovery](../server-side-discovery/): the registry and forwarding duties of a broker, as separate microservice patterns.
- [Service Mesh](../service-mesh/): a decentralized successor that moves broker duties into per-service sidecars.
- [API Gateway](../api-gateway/): an intermediary at the system edge for external clients.
- [Messaging Bridge](../messaging-bridge/): connects two messaging systems, much as a broker bridge connects two brokers.

## References and further reading

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad, and Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. The "Broker" pattern. <https://www.wiley.com/en-us/Pattern-Oriented+Software+Architecture%2C+Volume+1%2C+A+System+of+Patterns-p-9780471958697>
- Douglas Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000.
- Frank Buschmann, Kevlin Henney, and Douglas C. Schmidt, *Pattern-Oriented Software Architecture, Volume 4: A Pattern Language for Distributed Computing*, Wiley, 2007. Revisits Broker within a larger language of distribution patterns.
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. "Message Broker", for contrast. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageBroker.html>
- Michi Henning and Steve Vinoski, *Advanced CORBA Programming with C++*, Addison-Wesley, 1999.
- gRPC documentation, "Introduction to gRPC". <https://grpc.io/docs/what-is-grpc/introduction/>
- Wikipedia, "Broker pattern". <https://en.wikipedia.org/wiki/Broker_pattern>
- Wikipedia, "Common Object Request Broker Architecture". <https://en.wikipedia.org/wiki/Common_Object_Request_Broker_Architecture>
