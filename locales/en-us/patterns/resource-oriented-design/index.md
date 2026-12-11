---
title: Resource-Oriented Design
slug: resource-oriented-design
category: api-design
kind: pattern
summary: Model an API as a hierarchy of named resources manipulated through a small, uniform set of standard methods, instead of as a growing list of bespoke procedures.
aliases:
  - Resource-Oriented Architecture
  - ROA
  - Resource-based API design
tags:
  - rest
  - http
  - api
  - naming
related:
  - hateoas
  - pagination
  - long-running-operation
  - api-versioning
  - conditional-request
  - partial-response
  - remote-procedure-invocation
  - api-first-design
---

# Resource-Oriented Design

## Summary

Resource-oriented design models an API as a set of nouns (resources) arranged in a hierarchy, each with a stable name, and operates on them through a small, uniform set of standard methods: get, list, create, update, and delete. Behavior that does not fit those methods becomes a carefully named custom method on a resource. The result is an API that clients can learn once and then predict, because every resource behaves the same way.

## Also known as

Resource-Oriented Architecture (ROA), the name Leonard Richardson and Sam Ruby gave it in *RESTful Web Services*. Many teams simply say "resource-based" or "RESTful" design, although resource orientation does not require every constraint of REST.

## Intent

Give every important domain concept a stable, addressable name, and make the operations on it uniform, so that the API's surface grows with the number of concepts rather than with the number of use cases.

## Problem

Picture an order management API that grew one endpoint at a time. The first release had `POST /createOrder` and `POST /getOrderById`. The mobile team needed `POST /getOrdersForCustomer`, then `POST /getRecentOrdersForCustomerWithItems`. Fulfillment asked for `POST /markOrderShipped` and `POST /updateOrderAddress`. Support needed `POST /cancelOrderAndRefund`, which nobody could call safely twice. After two years the API has 140 operations, and each one has its own request shape, its own error conventions, and its own idea of what an order identifier looks like.

Every new client has to read the whole list. Caches cannot help because every call is a `POST`. Gateways cannot apply policies such as "reads are retried, writes are not" because the HTTP method says nothing. Authorization rules are written per endpoint, so `getRecentOrdersForCustomerWithItems` quietly skips a tenant check that `getOrderById` has. Nobody can answer "what are all the things you can do to an order?" without grepping the code.

This is [remote procedure call](https://en.wikipedia.org/wiki/Remote_procedure_call) style taken to its natural end. Each operation made sense in isolation; the sum is an API with no shape.

## Context and forces

- **Clients outnumber servers.** Every irregularity in the API is paid for by every client team, in every language, forever.
- **Use cases keep arriving.** If each new use case means a new operation, the surface grows without bound.
- **The domain has a natural structure.** Stores have orders, orders have line items. Users already think in those nouns.
- **Infrastructure understands HTTP semantics.** Caches, proxies, gateways, and retry libraries treat `GET`, `PUT`, and `DELETE` differently from `POST`, but only if you use them as intended.
- **Some operations are not data updates.** "Cancel this order" or "send this invoice" carry business meaning that a plain field update hides.
- **Names outlive implementations.** Identifiers that leak database keys or service boundaries break when those change.

## Solution

Design the nouns first, then let a fixed vocabulary of verbs operate on them.

1. **Identify the resources.** A resource is anything important enough to have its own name: a store, an order, a line item, a shipment. Group them into collections and arrange them in a hierarchy that reflects ownership, for example `stores/{store}/orders/{order}`.
2. **Give each resource a stable name.** Google's API Improvement Proposals call this the resource name: a relative [Uniform Resource Identifier](https://en.wikipedia.org/wiki/Uniform_Resource_Identifier) path made of alternating collection identifiers and resource IDs. The name is the resource's identity in every request, response, log line, and permission check.
3. **Apply standard methods.** Get, List, Create, Update, and Delete map onto HTTP `GET`, `GET` on a collection, `POST`, `PATCH`, and `DELETE`. They have uniform request and response shapes across every resource, which is the point: once a client can list orders, it can list shipments.
4. **Use custom methods sparingly.** When an operation has meaning beyond a field update (cancel, archive, move), expose it as a custom method on the resource, conventionally `POST /v1/stores/berlin/orders/o-123:cancel`. Custom methods are the escape hatch, not the default.
5. **Keep representations consistent.** The same resource returns the same shape from Get, List, Create, and Update, including output-only fields such as `createTime` and `etag`.

The participants are:

- **Resource**: a domain concept with a name, a schema, and a lifecycle.
- **Collection**: a named set of resources of one type, the target of List and Create.
- **Resource name**: the stable, hierarchical identifier.
- **Standard methods**: the uniform operations every resource supports where they make sense.
- **Custom methods**: named, resource-scoped operations for behavior the standard methods cannot express.

This is close to the [REST](https://en.wikipedia.org/wiki/REST) architectural style that Roy Fielding described, but it is narrower. Resource-oriented design is about modeling and naming. Hypermedia-driven navigation, the constraint that REST adds on top, is a separate decision covered in [HATEOAS](../hateoas/).

## Structure

```mermaid
flowchart TD
    Client["API client"] -->|"GET, POST, PATCH, DELETE"| API["Resource API"]
    API --> Stores["stores (collection)"]
    Stores --> Store["stores/berlin"]
    Store --> Orders["stores/berlin/orders (collection)"]
    Orders --> Order["stores/berlin/orders/o-123"]
    Order --> Items[".../orders/o-123/lineItems (collection)"]
    Order -.->|"POST ...:cancel"| Cancel["custom method: cancel"]
```

The client never calls "an operation"; it addresses a resource by name and applies a method. Collections sit at every level of the hierarchy, so List and Create always target a collection and Get, Update, and Delete always target a single resource. The dotted edge is a custom method: still addressed through the resource name, still a `POST`, but with a verb that carries business meaning. Because the shape is regular, a gateway can derive authorization scopes, rate limits, and audit entries from the path and method alone.

## Example

The domain is a multi-store retailer. Orders belong to stores, and the API exposes the five standard methods plus a `cancel` custom method. The handler uses the web-standard `Request` and `Response` types, so it runs on any modern JavaScript runtime.

```typescript
type OrderState = "DRAFT" | "SUBMITTED" | "SHIPPED" | "CANCELED";

interface LineItem {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

interface Order {
  name: string; // "stores/{store}/orders/{order}", output only
  customer: string; // "customers/{customer}"
  lineItems: LineItem[];
  state: OrderState; // changed only through methods, never patched directly
  createTime: string; // output only
  updateTime: string; // output only
  etag: string; // output only
}

interface OrderStore {
  get(name: string): Promise<Order | undefined>;
  list(parent: string, pageSize: number, pageToken?: string): Promise<{ orders: Order[]; nextPageToken: string }>;
  insert(order: Order): Promise<Order>;
  replace(order: Order, expectedEtag: string): Promise<Order>;
  remove(name: string): Promise<boolean>;
}

const ORDER_NAME = /^stores\/([a-z0-9-]{1,63})\/orders\/([a-z0-9-]{1,63})$/;
const STORE_NAME = /^stores\/([a-z0-9-]{1,63})$/;
const MUTABLE_FIELDS = new Set(["customer", "lineItems"]);

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function notFound(name: string): Response {
  return json(404, { error: { code: 404, status: "NOT_FOUND", message: `${name} not found` } });
}

export function createOrdersApi(store: OrderStore, newId: () => string, now: () => Date = () => new Date()) {
  return async function handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/v1\//, "");
    const [resourcePath, customMethod] = path.split(":");

    // Custom method: POST /v1/stores/{store}/orders/{order}:cancel
    if (customMethod === "cancel" && request.method === "POST" && ORDER_NAME.test(resourcePath)) {
      const order = await store.get(resourcePath);
      if (!order) return notFound(resourcePath);
      if (order.state === "SHIPPED") {
        return json(409, { error: { code: 409, status: "FAILED_PRECONDITION", message: "Shipped orders cannot be canceled" } });
      }
      if (order.state === "CANCELED") return json(200, order); // safe to call twice
      const canceled = { ...order, state: "CANCELED" as const, updateTime: now().toISOString() };
      return json(200, await store.replace(canceled, order.etag));
    }
    if (customMethod !== undefined) return json(404, { error: { code: 404, status: "NOT_FOUND", message: "Unknown method" } });

    // Collection: stores/{store}/orders
    if (resourcePath.endsWith("/orders") && STORE_NAME.test(resourcePath.slice(0, -"/orders".length))) {
      const parent = resourcePath.slice(0, -"/orders".length);
      if (request.method === "GET") {
        const pageSize = Math.min(Number(url.searchParams.get("pageSize") ?? 50) || 50, 200);
        const pageToken = url.searchParams.get("pageToken") ?? undefined;
        return json(200, await store.list(parent, pageSize, pageToken));
      }
      if (request.method === "POST") {
        const input = (await request.json()) as Pick<Order, "customer" | "lineItems">;
        const timestamp = now().toISOString();
        const created = await store.insert({
          name: `${parent}/orders/${newId()}`,
          customer: input.customer,
          lineItems: input.lineItems,
          state: "DRAFT",
          createTime: timestamp,
          updateTime: timestamp,
          etag: "",
        });
        return json(201, created);
      }
      return json(405, { error: { code: 405, status: "METHOD_NOT_ALLOWED", message: request.method } });
    }

    // Single resource: stores/{store}/orders/{order}
    if (!ORDER_NAME.test(resourcePath)) return notFound(resourcePath);
    const existing = await store.get(resourcePath);

    switch (request.method) {
      case "GET":
        return existing ? json(200, existing) : notFound(resourcePath);
      case "PATCH": {
        if (!existing) return notFound(resourcePath);
        const patch = (await request.json()) as Partial<Order>;
        const mask = (url.searchParams.get("updateMask") ?? "").split(",").filter(Boolean);
        const rejected = mask.filter((field) => !MUTABLE_FIELDS.has(field));
        if (mask.length === 0 || rejected.length > 0) {
          return json(400, { error: { code: 400, status: "INVALID_ARGUMENT", message: `Cannot update: ${rejected.join(", ") || "empty mask"}` } });
        }
        const updated: Order = { ...existing, updateTime: now().toISOString() };
        if (mask.includes("customer") && patch.customer) updated.customer = patch.customer;
        if (mask.includes("lineItems") && patch.lineItems) updated.lineItems = patch.lineItems;
        return json(200, await store.replace(updated, request.headers.get("if-match") ?? existing.etag));
      }
      case "DELETE":
        return (await store.remove(resourcePath)) ? new Response(null, { status: 204 }) : notFound(resourcePath);
      default:
        return json(405, { error: { code: 405, status: "METHOD_NOT_ALLOWED", message: request.method } });
    }
  };
}
```

A client sees a regular surface and can write one generic helper for every resource type:

```typescript
const api = "https://retail.example.com/v1";

async function getResource<T>(name: string): Promise<T> {
  const response = await fetch(`${api}/${name}`);
  if (!response.ok) throw new Error(`GET ${name} failed with ${response.status}`);
  return (await response.json()) as T;
}

const order = await getResource<Order>("stores/berlin/orders/o-123");

await fetch(`${api}/${order.name}?updateMask=lineItems`, {
  method: "PATCH",
  headers: { "content-type": "application/json", "if-match": order.etag },
  body: JSON.stringify({ lineItems: [...order.lineItems, { sku: "MUG-01", quantity: 2, unitPriceCents: 1200 }] }),
});

await fetch(`${api}/${order.name}:cancel`, { method: "POST" });
```

Three choices are worth noticing. The `state` field is not in the update mask's allowed list, so the only way to cancel is the `cancel` method, which enforces the business rule about shipped orders. The `name` field is the identifier everywhere, so the client never assembles URLs from separate ID fields. And the list method already accepts `pageSize` and `pageToken`, because every collection eventually grows; see [Pagination](../pagination/).

## When to use

- You are designing a public or cross-team API that many clients will consume over years.
- The domain has clear nouns with lifecycles: accounts, orders, documents, devices, jobs.
- You want generic tooling (client generators, gateways, policy engines, audit logs) to work across the whole API from path and method alone.
- You want HTTP caches, conditional requests, and safe retries of idempotent methods to work without special cases.
- Several teams contribute endpoints and you need a shared design vocabulary that keeps them consistent.

## When to not use

- The interaction is fundamentally a computation with no lasting state, such as "translate this text" or "score this image". A single RPC-style method is more honest than inventing a fake resource.
- You need a streaming, bidirectional protocol such as a game server or collaborative editor; message-oriented designs fit better.
- The API is a private, chatty link between two services owned by one team, deployed together. An RPC framework with generated stubs may be simpler, and [Remote Procedure Invocation](../remote-procedure-invocation/) describes that style.
- Clients need to fetch deeply nested graphs of data in one round trip and you control both ends; a query language may serve them better than many resource reads.
- The "resources" would just mirror database tables. Resource design should follow the domain, not the schema, and if you cannot name domain concepts yet, wait.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Small, predictable surface: learn one resource, know them all | Some operations feel forced when squeezed into CRUD (create, read, update, delete) |
| HTTP infrastructure (caches, proxies, retries) works as designed | Fetching related data can take many round trips without extra features |
| Stable names make permissions, logging, and auditing uniform | Choosing the hierarchy is a one-way door; moving a resource later breaks names |
| Scales with domain concepts, not with use cases | Requires up-front modeling effort and design review |
| Generic client libraries and tooling become possible | Custom methods can creep back in and reintroduce RPC sprawl |

The central tension is between uniformity and expressiveness. Standard methods make the API predictable, but a domain is full of verbs, and forcing "approve the loan" into `PATCH {status: APPROVED}` hides rules and invites invalid transitions. The reliable resolution is to keep state transitions with business rules behind custom methods (or to model the action itself as a resource, such as an `approvals` collection), and to use the standard methods for everything else. If more than roughly one method in five is custom, revisit the resource model rather than adding more verbs.

## Implementation notes

- **Name resources with plural collection IDs and lowerCamelCase fields.** Pick one convention and enforce it with a linter; the Google AIP linter is an example of doing this automatically.
- **Keep the hierarchy shallow.** Two or three levels is typical. Deep nesting makes names long and moves painful. A resource with several possible owners usually belongs at the top level with a reference field.
- **Make names opaque to clients beyond their documented pattern.** Clients should store and pass `name`, not parse database keys out of it.
- **Separate output-only fields.** Ignore or reject writes to `createTime`, `etag`, and `state`, and document which is which.
- **Use field masks or JSON Merge Patch for updates.** A `PUT` that replaces the whole resource deletes fields that older clients do not know about.
- **Support optimistic concurrency.** Return an `etag` and honor `If-Match` on writes; see [Conditional Request](../conditional-request/).
- **Return long-running work as a resource too.** When Create or a custom method takes minutes, return an operation resource; see [Long-Running Operation](../long-running-operation/).
- **Test the shape, not only the behavior.** Contract tests that assert every collection supports List with paging and every resource returns the same representation from Get and Update catch drift early.

## Known uses

- Google Cloud APIs follow resource-oriented design throughout, documented in the Google API Design Guide and the API Improvement Proposals (AIP-121 and AIP-122).
- The Kubernetes API is organized as named, versioned resources in namespaces, manipulated with uniform verbs (get, list, watch, create, update, patch, delete).
- GitHub's REST API exposes repositories, issues, and pull requests as nested resources.
- Microsoft's Azure Resource Manager addresses everything through hierarchical resource IDs under subscriptions and resource groups.

## Related patterns

- [HATEOAS](../hateoas/): adds hypermedia links on top of resources so clients discover transitions rather than hardcoding them.
- [Pagination](../pagination/): every List method on a growing collection needs it.
- [Long-Running Operation](../long-running-operation/): models slow work as an operation resource that clients poll.
- [API Versioning](../api-versioning/): resource names usually carry the major version in the path prefix.
- [Conditional Request](../conditional-request/): etags and preconditions make updates to named resources safe under concurrency.
- [Partial Response](../partial-response/): lets clients ask for only some fields of a resource.
- [Remote Procedure Invocation](../remote-procedure-invocation/): the procedure-centered alternative this pattern deliberately avoids for public APIs.
- [API-First Design](../api-first-design/): the process in which resource modeling usually happens.

## References and further reading

- Roy Thomas Fielding, *Architectural Styles and the Design of Network-based Software Architectures*, doctoral dissertation, University of California, Irvine, 2000. <https://ics.uci.edu/~fielding/pubs/dissertation/top.htm>
- Leonard Richardson and Sam Ruby, *RESTful Web Services*, O'Reilly Media, 2007. The book that named resource-oriented architecture.
- Google, "AIP-121: Resource-oriented design", API Improvement Proposals. <https://google.aip.dev/121>
- Google, "AIP-122: Resource names", API Improvement Proposals. <https://google.aip.dev/122>
- Google Cloud, "Resource-oriented design", API Design Guide. <https://cloud.google.com/apis/design/resources>
- JJ Geewax, *API Design Patterns*, Manning, 2021. <https://www.manning.com/books/api-design-patterns>
- Arnaud Lauret, *The Design of Web APIs*, Manning, 2019. <https://www.manning.com/books/the-design-of-web-apis>
- Microsoft, "Web API design best practices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- Kubernetes documentation, "Kubernetes API Concepts". <https://kubernetes.io/docs/reference/using-api/api-concepts/>
- Wikipedia, "Resource-oriented architecture". <https://en.wikipedia.org/wiki/Resource-oriented_architecture>
