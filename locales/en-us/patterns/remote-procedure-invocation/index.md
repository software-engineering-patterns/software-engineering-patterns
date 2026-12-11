---
title: Remote Procedure Invocation
slug: remote-procedure-invocation
category: enterprise-integration
kind: pattern
summary: Integrate applications by letting one call a procedure exposed by another and wait for its result, as if the call were local.
aliases:
  - Remote Procedure Call
  - RPC
tags:
  - integration-styles
  - synchronous
  - eip
  - distributed-systems
related:
  - messaging
  - shared-database
  - file-transfer
  - request-reply
  - proxy
  - circuit-breaker
  - timeout
  - idempotency-key
---

# Remote Procedure Invocation

## Summary

Remote Procedure Invocation lets one application ask another to do something and wait for the answer. The owning application exposes operations, not data; the caller invokes them over the network through a client stub that looks like an ordinary function. It is the most familiar integration style, because it reuses the programming model everyone already knows, and that familiarity is both its strength and its trap.

## Also known as

Remote procedure call ([RPC](https://en.wikipedia.org/wiki/Remote_procedure_call)). Object-oriented variants are called remote method invocation, distributed objects, or remote services. HTTP APIs in a request and response style, gRPC, SOAP, and JSON-RPC are all modern forms of the same pattern.

## Intent

Let an application use the functionality and data of another application by invoking its operations directly and synchronously, while the owner keeps its data and business rules encapsulated behind those operations.

## Problem

An online store's checkout needs to reserve stock before it takes payment. Stock lives in the inventory application, owned by another team. Exporting stock levels as a nightly file is too stale: by evening, half the "available" items are gone. Reading the inventory database directly would work today, but the inventory team would lose the ability to change their schema, and checkout would have to reimplement the reservation rules (safety stock, per-warehouse allocation, holds for click-and-collect) that already exist in the inventory code.

What checkout actually wants is to say "reserve two units of KETTLE-1 for order 8812" and get back "reserved, reservation R-551, expires in 15 minutes" or "not enough stock". It wants to ask the owner of the data to perform the operation, and it wants the answer before it moves on to payment.

## Context and forces

- **Encapsulation.** The owning application should protect its data and rules. Callers should depend on operations, not on tables.
- **Immediacy.** Many interactions need an answer now: a price, an authorization, a reservation. The caller cannot proceed without it.
- **Familiarity.** Developers know how to call functions. A model that looks like a function call is quick to adopt.
- **The network is not a function call.** Remote calls can be slow, fail halfway, time out without telling you whether they happened, and fail in ways a local call never does. These are the [fallacies of distributed computing](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing).
- **Temporal coupling.** Both applications must be running and healthy at the same moment for the call to succeed.
- **Chattiness.** Interfaces designed like local objects (many small getters) become painfully slow when each call crosses a network.
- **Contract evolution.** The operation signatures are a shared contract; changing them requires care on both sides.

## Solution

The owning application publishes a set of procedures with a defined interface, usually in an [interface description language](https://en.wikipedia.org/wiki/Interface_description_language) such as Protocol Buffers, OpenAPI, or WSDL. Callers invoke a procedure by sending a request containing the operation name and arguments; the provider executes it and sends back a result or an error. Tooling generates a client stub (a remote [Proxy](../proxy/)) so that, in code, the call looks like a method on a local object.

The participants are:

- **Client**: the application that needs something done.
- **Client stub**: marshals arguments, sends the request, waits, and unmarshals the response or error. It is where timeouts, retries, and authentication belong.
- **Transport**: HTTP/1.1, HTTP/2, or another protocol carrying the request and response.
- **Server skeleton or dispatcher**: receives requests, finds the procedure, unmarshals arguments, and invokes it.
- **Service implementation**: the owner's business logic, which keeps sole control of its data.
- **Interface contract**: the operations, their argument and result types, and their error codes.

The key difference from [Shared Database](../shared-database/) is what is shared: behavior instead of data. The key difference from [Messaging](../messaging/) is time: the caller waits, and both sides must be up at once. Messaging can also carry a request and its reply, as the [Request-Reply](../request-reply/) pattern, but there the request sits safely in a channel if the provider is down; with Remote Procedure Invocation, it fails.

## Structure

```mermaid
sequenceDiagram
    participant C as Checkout (client)
    participant S as Client stub
    participant D as Dispatcher
    participant I as Inventory service
    C->>S: reserve({sku, quantity, orderId})
    S->>D: POST /rpc {"method":"reserve", "params":...}
    D->>I: reserve(params)
    I-->>D: Reservation
    D-->>S: {"result": {...}}
    S-->>C: Promise resolves with Reservation
    Note over S,D: On timeout the client cannot know whether reserve ran
```

The client talks to a stub that implements the same interface as the service. The stub turns the call into a request, the dispatcher turns it back into a call, and the result travels the same route in reverse. The note in the diagram is the part the local-call illusion hides: when the response is lost, the client does not know whether the operation happened, so operations that change state must be safe to repeat.

## Example

This example uses [JSON-RPC](https://en.wikipedia.org/wiki/JSON-RPC) 2.0 over HTTP to keep the moving parts visible; gRPC or a typed HTTP API would look the same from the caller's side. The interface is shared as a TypeScript type, the client stub is generated at run time with a `Proxy`, and the stub enforces a timeout and turns remote errors into typed exceptions.

```typescript
// contract.ts: shared by client and server, the "interface description"
export interface Reservation {
  reservationId: string;
  sku: string;
  quantity: number;
  expiresAt: string;
}

export interface InventoryService {
  reserve(request: { orderId: string; sku: string; quantity: number }): Promise<Reservation>;
  release(request: { reservationId: string }): Promise<{ released: boolean }>;
}

export const RpcErrorCodes = { OutOfStock: 1001, MethodNotFound: -32601, InternalError: -32603 } as const;

export interface JsonRpcRequest { jsonrpc: "2.0"; id: number; method: string; params: unknown }
export type JsonRpcResponse =
  | { jsonrpc: "2.0"; id: number; result: unknown }
  | { jsonrpc: "2.0"; id: number; error: { code: number; message: string; data?: unknown } };

export class RemoteError extends Error {
  constructor(public readonly code: number, message: string, public readonly data?: unknown) {
    super(message);
    this.name = "RemoteError";
  }
}
```

The client stub:

```typescript
type Remote<T> = {
  [K in keyof T]: T[K] extends (...args: infer A) => Promise<infer R> ? (...args: A) => Promise<R> : never;
};

export function createRpcClient<T extends object>(
  endpoint: string,
  options: { timeoutMs: number; token: string },
): Remote<T> {
  let nextId = 1;
  return new Proxy({} as Remote<T>, {
    get(_target, method) {
      // Without this guard, awaiting the client would treat it as a thenable.
      if (typeof method !== "string" || method === "then") return undefined;
      return async (params: unknown) => {
        const request: JsonRpcRequest = { jsonrpc: "2.0", id: nextId++, method, params };
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${options.token}` },
          body: JSON.stringify(request),
          signal: AbortSignal.timeout(options.timeoutMs),
        });
        if (!response.ok) throw new RemoteError(response.status, `HTTP ${response.status} calling ${method}`);
        const body = (await response.json()) as JsonRpcResponse;
        if ("error" in body) throw new RemoteError(body.error.code, body.error.message, body.error.data);
        return body.result;
      };
    },
  });
}
```

The server side dispatches requests to an ordinary implementation object, so the inventory team writes plain business code:

```typescript
import { createServer } from "node:http";

export function createDispatcher<T extends object>(service: T) {
  return async (request: JsonRpcRequest): Promise<JsonRpcResponse> => {
    const handler = (service as Record<string, unknown>)[request.method];
    const isPublished = request.method !== "constructor" && Object.hasOwn(Object.getPrototypeOf(service), request.method);
    if (typeof handler !== "function" || !isPublished) {
      return { jsonrpc: "2.0", id: request.id, error: { code: RpcErrorCodes.MethodNotFound, message: "method not found" } };
    }
    try {
      const result: unknown = await handler.call(service, request.params);
      return { jsonrpc: "2.0", id: request.id, result };
    } catch (error) {
      if (error instanceof RemoteError) {
        return { jsonrpc: "2.0", id: request.id, error: { code: error.code, message: error.message, data: error.data } };
      }
      console.error(error);
      return { jsonrpc: "2.0", id: request.id, error: { code: RpcErrorCodes.InternalError, message: "internal error" } };
    }
  };
}

class InventoryServiceImpl implements InventoryService {
  // Reservations are keyed by orderId and sku, so a retried call returns the original reservation.
  private readonly reservations = new Map<string, Reservation>();
  private readonly available = new Map<string, number>([["KETTLE-1", 40]]);

  async reserve(req: { orderId: string; sku: string; quantity: number }): Promise<Reservation> {
    const key = `${req.orderId}:${req.sku}`;
    const existing = this.reservations.get(key);
    if (existing) return existing;
    const onHand = this.available.get(req.sku) ?? 0;
    if (onHand < req.quantity) {
      throw new RemoteError(RpcErrorCodes.OutOfStock, "out of stock", { sku: req.sku, available: onHand });
    }
    this.available.set(req.sku, onHand - req.quantity);
    const reservation: Reservation = {
      reservationId: crypto.randomUUID(),
      sku: req.sku,
      quantity: req.quantity,
      expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    };
    this.reservations.set(key, reservation);
    return reservation;
  }

  async release(req: { reservationId: string }): Promise<{ released: boolean }> {
    for (const [key, r] of this.reservations) {
      if (r.reservationId === req.reservationId) {
        this.reservations.delete(key);
        this.available.set(r.sku, (this.available.get(r.sku) ?? 0) + r.quantity);
        return { released: true };
      }
    }
    return { released: false };
  }
}

const dispatch = createDispatcher(new InventoryServiceImpl());
createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const reply = await dispatch(JSON.parse(Buffer.concat(chunks).toString("utf8")) as JsonRpcRequest);
  res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(reply));
}).listen(8080);
```

And checkout uses the stub as if inventory were a local object, while still handling the failures that make it remote:

```typescript
const inventory = createRpcClient<InventoryService>("http://inventory.internal:8080/rpc", {
  timeoutMs: 800,
  token: process.env.INVENTORY_TOKEN ?? "",
});

export async function reserveForCheckout(orderId: string, sku: string, quantity: number) {
  try {
    return { ok: true as const, reservation: await inventory.reserve({ orderId, sku, quantity }) };
  } catch (error) {
    if (error instanceof RemoteError && error.code === RpcErrorCodes.OutOfStock) {
      return { ok: false as const, reason: "out-of-stock" };
    }
    // Timeout or network failure: the reservation may or may not exist. Retrying is safe
    // because reserve is idempotent per orderId and sku.
    throw error;
  }
}
```

The interesting lines are the ones a local call would never need: a timeout, an explicit error code for a business outcome, and an idempotent `reserve` so that a retry after an ambiguous failure cannot reserve stock twice.

## When to use

- The caller needs an answer before it can continue: a price quote, a credit check, a stock reservation, an authorization.
- The owning application must keep control of its data and rules, and callers should see operations rather than tables.
- The interaction is a query or command with a small payload and a clear result.
- Both sides run in the same organization, with reliable networks and comparable availability targets.
- You are exposing a public API to clients that expect a request and response protocol, such as web and mobile front ends.

## When to not use

- The caller does not need the result right away, for example sending a confirmation email or updating a search index. Use [Messaging](../messaging/) so that work survives the receiver being down.
- A long chain of synchronous calls would make your availability the product of every service's availability. Five services at 99.9 percent each give you about 99.5 percent at best.
- The operation takes minutes. Use [Asynchronous Request-Reply](../asynchronous-request-reply/) or messaging rather than holding a connection open.
- One event needs to reach many interested applications. Calling each of them in turn couples the sender to every receiver; publish an event instead.
- You need to move bulk data, such as nightly extracts of millions of rows. [File Transfer](../file-transfer/) is cheaper.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Encapsulates data and rules behind operations | Caller and provider must be available at the same time |
| Immediate, synchronous answers | Latency adds up along call chains |
| Familiar programming model with strong tooling | Hides network failure modes behind a local-looking call |
| Contracts can be typed and code-generated | Ambiguous failures require idempotent operations |
| Easy to reason about a single interaction | Chatty interfaces perform badly over a network |
| Works well with load balancers, gateways, and caches | Cascading failures when a dependency slows down |

The central tension is between convenience and honesty about the network. Remote Procedure Invocation succeeds because a remote call looks like a local one, and it fails for the same reason. Jim Waldo and colleagues made this argument in "A Note on Distributed Computing": latency, partial failure, and concurrency make remote and local calls fundamentally different, and an interface that hides the difference invites bugs. Use the pattern, but design interfaces for the network: coarse-grained operations, explicit timeouts, typed error codes, and idempotent writes.

## Implementation notes

- **Always set a timeout.** Every remote call needs a [Timeout](../timeout/), and a deadline that propagates through downstream calls so a request does not keep working after its caller gave up.
- **Make writes idempotent.** Use natural keys or an [Idempotency Key](../idempotency-key/) so that retrying after an ambiguous failure is safe.
- **Retry selectively.** [Retry](../retry/) transient errors with backoff, never business errors such as "out of stock".
- **Protect against slow dependencies.** Wrap calls in a [Circuit Breaker](../circuit-breaker/) and provide a fallback when one makes sense.
- **Design coarse-grained operations.** One call that reserves a whole cart beats ten calls that each reserve a line.
- **Version the contract.** Add fields rather than changing them, keep old operations during migrations, and use tooling (Protocol Buffers field numbering, OpenAPI diffing) to catch breaking changes.
- **Do not leak internals.** Map internal exceptions to stable error codes; never send stack traces to callers.
- **Testing.** Contract tests, run against both the stub and the real dispatcher, catch drift that unit tests on either side miss.

## Known uses

- gRPC, which generates client stubs and server skeletons from Protocol Buffers definitions and runs over HTTP/2.
- ONC RPC, specified in RFC 5531, which underlies the Network File System (NFS).
- Java RMI, CORBA, and SOAP web services, earlier generations of the same idea.
- JSON-RPC 2.0, used for example by the Language Server Protocol and many blockchain node APIs.
- Most internal HTTP APIs between microservices, whatever they are called.

## Related patterns

- [Messaging](../messaging/): the asynchronous alternative, where the request waits in a channel instead of failing when the receiver is down.
- [Request-Reply](../request-reply/): request and response carried over messaging channels, giving RPC-like interactions without temporal coupling.
- [Shared Database](../shared-database/): shares data instead of behavior.
- [File Transfer](../file-transfer/): shares data in bulk, on a schedule.
- [Proxy](../proxy/): the client stub is a remote proxy for the service.
- [Circuit Breaker](../circuit-breaker/): keeps a failing provider from dragging its callers down.
- [Timeout](../timeout/): bounds how long a caller waits.
- [Idempotency Key](../idempotency-key/): makes retried remote writes safe.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Remote Procedure Invocation", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/EncapsulatedSynchronousIntegration.html>
- Andrew D. Birrell and Bruce Jay Nelson, "Implementing Remote Procedure Calls", *ACM Transactions on Computer Systems*, 2(1), 1984. <https://doi.org/10.1145/2080.357392>
- Jim Waldo, Geoff Wyant, Ann Wollrath, and Sam Kendall, "A Note on Distributed Computing", Sun Microsystems Laboratories technical report, 1994.
- Chris Richardson, "Pattern: Remote Procedure Invocation (RPI)", microservices.io. <https://microservices.io/patterns/communication-style/rpi.html>
- JSON-RPC Working Group, "JSON-RPC 2.0 Specification". <https://www.jsonrpc.org/specification>
- gRPC documentation, "Core concepts, architecture and lifecycle". <https://grpc.io/docs/what-is-grpc/core-concepts/>
- R. Thurlow, "RPC: Remote Procedure Call Protocol Specification Version 2", RFC 5531, 2009. <https://www.rfc-editor.org/rfc/rfc5531>
- Microsoft, "Interservice communication in microservices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/design/interservice-communication>
