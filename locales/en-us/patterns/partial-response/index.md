---
title: Partial Response
slug: partial-response
category: api-design
kind: pattern
summary: Let the client say which fields of a resource it needs, and return only those.
aliases:
  - Field Selection
  - Sparse Fieldsets
  - Field Mask
  - Wish List
tags:
  - http
  - rest
  - performance
  - payload-size
related:
  - extraneous-fetching
  - pagination
  - backends-for-frontends
  - content-filter
  - conditional-request
  - api-composition
  - resource-oriented-design
---

# Partial Response

## Summary

A partial response lets the client name the fields it wants, for example `?fields=id,status,total`, and the server returns a representation containing only those fields. It shrinks payloads, avoids expensive work for data nobody reads, and lets one general-purpose endpoint serve very different clients. The cost is a more complex contract, more cache variants, and a parser and projection layer on the server.

## Also known as

Field Selection, Sparse Fieldsets (JSON:API), Field Mask or Read Mask (Google APIs), `$select` (OData and Microsoft Graph), and Wish List (Zimmermann and colleagues, *Patterns for API Design*). A close variant offers a small set of named **views** such as `BASIC` and `FULL` instead of arbitrary field lists.

## Intent

Let each client receive exactly the subset of a resource representation it needs, so that the server does less work, the network carries fewer bytes, and the API does not grow a separate endpoint for every screen.

## Problem

An order management API returns a complete order from `GET /v1/orders/{id}`: header fields, customer profile, shipping and billing addresses, 40 line items with product details, payment authorizations, shipment tracking pulled live from a carrier, and an audit history. The full document is about 60 KB and takes 180 ms to build, most of it in the carrier lookup.

Three clients use it. The warehouse picking app needs only line item SKUs and quantities. The customer's mobile app shows a list of orders with status and total. A back-office tool needs everything. The mobile list makes 20 calls per screen and throws away more than 95 percent of each response. Users on slow networks wait for data they never see, and the carrier lookup runs thousands of times an hour for nobody.

This is [Extraneous Fetching](../extraneous-fetching/) designed into the interface. The team could add `/v1/orders/{id}/summary` and `/v1/orders/{id}/picking`, but every new screen would then need a new endpoint, and the endpoints would drift apart.

## Context and forces

- **Clients differ.** A mobile list, a batch export, and an admin console need very different slices of the same resource.
- **Bytes and work both cost.** Payload size hurts slow networks; computing unused fields (joins, remote lookups) hurts the server.
- **Endpoint proliferation hurts maintainability.** One endpoint per use case multiplies documentation, tests, and inconsistencies.
- **Caches like a small number of variants.** Every distinct field list is a different cache key.
- **Contracts must stay stable.** Clients that rely on a field being present need a predictable rule for what an omitted or unknown field means.
- **Authorization applies per field.** Some fields (cost price, personal data) may be visible only to some callers, regardless of what they request.

## Solution

Accept a field selection parameter and project the representation onto it before serializing.

1. **Define the syntax.** A comma-separated list of field paths, with dots or parentheses for nesting, is the common choice: `fields=id,status,total,customer.name`. Google APIs accept a [FieldMask](https://protobuf.dev/reference/protobuf/google.protobuf/) through a system parameter or header; JSON:API uses `fields[orders]=status,total`; OData uses `$select`.
2. **Define the default.** When the client sends no selection, return the full resource or a documented default view. Changing that default later is a breaking change.
3. **Validate the selection.** Reject unknown paths with a `400 Bad Request` rather than silently ignoring them, so typos surface during development. Some APIs ignore unknown fields for [forward compatibility](https://en.wikipedia.org/wiki/Forward_compatibility); either way, document it.
4. **Always include identity.** Return the resource identifier (and usually its type and version) even when not asked, so clients can correlate and update caches.
5. **Push the selection down.** Use the selection to skip expensive work: do not join tables, call remote services, or decrypt fields that were not requested.
6. **Apply authorization after selection.** A requested field the caller may not see is either omitted or rejected; it is never returned just because someone asked.

The participants are the **client**, which states its wish list; the **selection parser**, which turns the parameter into a tree of paths; the **resource assembler**, which builds only the parts the tree asks for; and the **projector**, which trims the result to the tree before serialization.

The **view** variant replaces arbitrary paths with a handful of named projections (`view=BASIC`, `view=FULL`). Views are easier to document, cache, and optimize, and Google's AIP-157 now recommends view enumerations as the primary mechanism, with field masks as the fine-grained alternative. Choose views when you can predict the use cases, field lists when you cannot.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Handler
    participant SP as Selection parser
    participant A as Resource assembler
    participant X as Carrier service
    C->>H: GET /orders/42?fields=id,status,lines.sku
    H->>SP: parse("id,status,lines.sku")
    SP-->>H: selection tree (validated)
    H->>A: build(order 42, tree)
    Note over A,X: tracking not requested, so no carrier call
    A-->>H: partial order
    H->>H: project onto tree, add id
    H-->>C: 200 {"id":42,"status":"packed","lines":[{"sku":"A-1"}]}
```

The handler parses and validates the selection first, so a bad path fails fast and cheaply. The assembler consults the selection tree before each expensive step. The projector then removes anything the assembler produced as a side effect, guaranteeing that the response matches the selection exactly. Because the field list is in the URL, shared caches key on it automatically.

## Example

The order service accepts `fields` with dotted paths. Selections apply through arrays, so `lines.sku` means "the `sku` of every line".

```typescript
type Selection = Map<string, Selection>; // empty map = take the whole subtree

class InvalidSelectionError extends Error {}

const ORDER_SCHEMA = {
  id: true,
  status: true,
  placedAt: true,
  total: { amountCents: true, currency: true },
  customer: { id: true, name: true, email: true },
  lines: { sku: true, quantity: true, unitPriceCents: true, description: true },
  tracking: { carrier: true, trackingNumber: true, lastEvent: true },
} as const;

type Schema = { readonly [key: string]: true | Schema };

export function parseFields(raw: string | null, schema: Schema = ORDER_SCHEMA): Selection | undefined {
  if (raw === null || raw.trim() === "") return undefined; // no selection: default view
  const root: Selection = new Map();
  for (const path of raw.split(",").map((p) => p.trim()).filter(Boolean)) {
    let node = root;
    let shape: Schema | true = schema;
    for (const segment of path.split(".")) {
      if (shape === true || !(segment in shape)) {
        throw new InvalidSelectionError(`Unknown field "${path}"`);
      }
      shape = shape[segment];
      if (!node.has(segment)) node.set(segment, new Map());
      node = node.get(segment)!;
    }
  }
  return root;
}

export function project(value: unknown, selection: Selection | undefined): unknown {
  if (selection === undefined || selection.size === 0) return value;
  if (Array.isArray(value)) return value.map((item) => project(item, selection));
  if (value === null || typeof value !== "object") return value;
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [key, child] of selection) {
    if (key in source) out[key] = project(source[key], child);
  }
  return out;
}

const wants = (selection: Selection | undefined, field: string): boolean =>
  selection === undefined || selection.has(field);
```

The handler uses `wants` to skip the costly parts and `project` to trim the result. It always adds `id`.

```typescript
interface OrderRow { id: string; status: string; placedAt: string; totalCents: number; currency: string; customerId: string }

interface OrderStore {
  findOrder(id: string): Promise<OrderRow | undefined>;
  findLines(orderId: string): Promise<unknown[]>;
  findCustomer(customerId: string): Promise<unknown>;
}
interface CarrierClient { trackingFor(orderId: string): Promise<unknown> }

export async function getOrder(request: Request, store: OrderStore, carrier: CarrierClient): Promise<Response> {
  const url = new URL(request.url);
  const orderId = url.pathname.split("/").pop()!;

  let selection: Selection | undefined;
  try {
    selection = parseFields(url.searchParams.get("fields"));
  } catch (error) {
    if (!(error instanceof InvalidSelectionError)) throw error;
    return Response.json(
      { type: "https://api.example.com/problems/invalid-fields", title: "Invalid field selection", status: 400, detail: error.message },
      { status: 400, headers: { "content-type": "application/problem+json" } },
    );
  }

  const order = await store.findOrder(orderId);
  if (!order) return new Response(null, { status: 404 });

  // Only pay for what was asked for.
  const [lines, customer, tracking] = await Promise.all([
    wants(selection, "lines") ? store.findLines(order.id) : undefined,
    wants(selection, "customer") ? store.findCustomer(order.customerId) : undefined,
    wants(selection, "tracking") ? carrier.trackingFor(order.id) : undefined,
  ]);

  const full = {
    id: order.id,
    status: order.status,
    placedAt: order.placedAt,
    total: { amountCents: order.totalCents, currency: order.currency },
    customer,
    lines,
    tracking,
  };
  const body = { id: order.id, ...(project(full, selection) as object) };
  return Response.json(body, { headers: { "cache-control": "private, max-age=30" } });
}
```

The mobile order list now asks for just what it shows:

```typescript
const response = await fetch("https://api.example.com/v1/orders/ord_8812?fields=status,total,placedAt");
const summary = (await response.json()) as {
  id: string;
  status: string;
  placedAt: string;
  total: { amountCents: number; currency: string };
};
```

The response is a few hundred bytes instead of 60 KB, and the carrier service is never called. The back-office tool sends no `fields` and gets the whole order as before, so existing clients are unaffected.

## When to use

- Resources are large or contain expensive-to-compute parts, and many clients use only a small slice.
- Clients are diverse (mobile, web, partner integrations) and you cannot predict every slice in advance.
- Bandwidth or device constraints matter, as on mobile networks or in IoT (Internet of Things) deployments.
- You are tempted to add near-duplicate endpoints such as `/summary` and `/details` for the same resource.
- A public API serves third parties whose needs you do not control.

## When to not use

- Resources are small. Projecting a 1 KB document saves nothing and adds a parser, tests, and cache fragmentation.
- You control every client and can design purpose-built responses, for example through a [Backends for Frontends](../backends-for-frontends/) layer.
- Cache hit rate matters more than payload size. Arbitrary field lists produce many cache keys; named views or no selection at all cache better.
- The problem is too many rows rather than too many fields. That calls for [Pagination](../pagination/) and filtering.
- Clients need data from several resources in one call. Field selection on one resource will not help; look at [API Composition](../api-composition/) or a query language such as GraphQL.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Smaller payloads and faster clients on slow networks | More complex contract: syntax, defaults, unknown-field rules |
| Server skips expensive work for unrequested fields | Every distinct selection is a separate cache entry |
| One endpoint serves many use cases | Harder to test every combination; bugs hide in rare selections |
| New clients need no new endpoints | Server must push selection into data access to get real savings |
| Clients declare dependencies explicitly, which helps evolution | Field-level authorization and documentation get more involved |

The central tension is flexibility versus predictability. Arbitrary field selection gives every client a perfect fit, but the server must handle combinations nobody tested, caches fill with variants, and the savings appear only if the selection reaches the data layer. Named views give up some precision for far simpler caching, documentation, and optimization. A pragmatic middle ground is a small set of views for the common cases, with a field list for the long tail.

## Implementation notes

- **Projection alone saves only bytes.** If you build the full object and then trim it, the database and remote calls still run. Push the selection into queries and service calls where the cost is.
- **Compute ETags on the projected representation.** A [Conditional Request](../conditional-request/) must validate the bytes the client actually received; two selections of the same order need different entity tags.
- **Normalize the selection for caching.** Sort and deduplicate paths before building cache keys so `status,id` and `id,status` share an entry.
- **Bound the selection.** Limit nesting depth and path count so selections cannot become a denial-of-service vector.
- **Use field selection on writes too.** Google APIs use an update mask on `PATCH` so that a client changes only the fields it names; that is the write-side cousin of this pattern.
- **Log selections.** Knowing which fields clients actually request tells you what is safe to deprecate and which views to add.
- **Do not confuse with message filtering.** The [Content Filter](../content-filter/) pattern from enterprise integration removes data from messages flowing through a pipeline; Partial Response puts the choice in the client's hands at request time.

## Known uses

- Google APIs support partial responses through field masks (for example the `fields` system parameter) and view enumerations, as described in AIP-157.
- JSON:API defines sparse fieldsets with the `fields[TYPE]` query parameter.
- OData and Microsoft Graph use the `$select` query option.
- Stripe returns compact objects by default and lets clients pull in related objects with the `expand[]` parameter, a complementary approach that grows the response on request rather than shrinking it.
- GraphQL makes field selection the core of every query.

## Related patterns

- [Extraneous Fetching](../extraneous-fetching/): the anti-pattern partial responses address.
- [Pagination](../pagination/): limits the number of items; partial response limits the fields per item. They combine well.
- [Backends for Frontends](../backends-for-frontends/): tailors responses on the server per client type instead of letting the client choose.
- [Content Filter](../content-filter/): removes unneeded data from messages inside an integration pipeline.
- [Conditional Request](../conditional-request/): needs ETags computed per projection.
- [API Composition](../api-composition/): assembles data from several services; field selection can tell the composer which services to call.
- [Resource-Oriented Design](../resource-oriented-design/): defines the resources whose fields are being selected.

## References and further reading

- Google, "AIP-157: Partial responses", API Improvement Proposals. <https://google.aip.dev/157>
- Google, "AIP-161: Field masks", API Improvement Proposals. <https://google.aip.dev/161>
- JSON:API, "JSON:API Specification", section on sparse fieldsets. <https://jsonapi.org/format/>
- Microsoft, "Use query parameters to customize responses", Microsoft Graph documentation. <https://learn.microsoft.com/en-us/graph/query-parameters>
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun, and Cesare Pautasso, *Patterns for API Design: Simplifying Integration with Loosely Coupled Message Exchanges*, Addison-Wesley, 2022. Describes the Wish List and Wish Template patterns. <https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- JJ Geewax, *API Design Patterns*, Manning, 2021. Covers partial retrievals and updates with field masks. <https://www.manning.com/books/api-design-patterns>
- Stripe, "Expanding responses", Stripe API reference. <https://docs.stripe.com/api/expanding_objects>
- Microsoft, "Extraneous Fetching antipattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/extraneous-fetching/>
- Zalando, "RESTful API and Event Guidelines". <https://opensource.zalando.com/restful-api-guidelines/>
