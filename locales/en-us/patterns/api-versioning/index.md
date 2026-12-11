---
title: API Versioning
slug: api-versioning
category: api-design
kind: pattern
summary: Give an API an explicit version identifier so that breaking changes ship under a new version while existing clients keep the contract they were built against.
aliases:
  - Version Identifier
  - Versioned API
tags:
  - api
  - compatibility
  - evolution
  - http
related:
  - api-deprecation
  - expand-and-contract
  - tolerant-reader
  - content-negotiation
  - consumer-driven-contracts
  - resource-oriented-design
  - hateoas
  - adapter
---

# API Versioning

## Summary

API versioning attaches an explicit version to every request, in the URL path, a header, a query parameter, or the media type, so that the server knows which contract the client expects. Compatible changes ship within a version; incompatible ones ship under a new version, and the old one keeps working until it is retired. It is the mechanism that lets an API change its mind without breaking the clients that already depend on it.

## Also known as

Version Identifier (the name in Zimmermann and colleagues' *Patterns for API Design*). Variants are often named by where the version lives: URI versioning, header versioning, media type versioning, and date-based versioning.

## Intent

Let an API evolve, including incompatible changes, while giving every existing client a stable contract and a predictable, announced path to the new one.

## Problem

A logistics company's shipment API returns weights as a number of kilograms: `"weight": 12.5`. A large customer in the United States asks for pounds, and the product team decides the clean design is an object: `"weight": { "value": 12.5, "unit": "KG" }`. The change is merged on a Tuesday. By Wednesday morning, three partner warehouses have stopped printing labels, because their integrations read `weight` as a number and now get `[object Object]`. One of them is a fixed-function label printer whose firmware is updated twice a year.

The team reverts and tries again with a new field, `weightDetail`, next to the old one. That works, but the next request is harder: the `status` enum needs to split `IN_TRANSIT` into three values, a validation rule must become stricter, and the `createShipment` call should require a customs declaration for international parcels. None of those can be made compatible by adding fields. The team needs a way to change the contract for new clients while the label printers keep the old one.

## Context and forces

- **You do not control client upgrade schedules.** Partners, mobile apps, and embedded devices upgrade on their own timelines, sometimes never.
- **Most changes can be compatible.** Adding optional fields, new resources, and new enum values (for tolerant clients) need no new version, and every new version you create has a cost.
- **Some changes cannot be compatible.** Renaming or removing fields, changing types, tightening validation, and changing default behavior all break someone.
- **Every live version costs money.** Each one needs testing, documentation, support, and security patches.
- **The version must be unambiguous.** A request that does not say which contract it expects will eventually be served the wrong one.
- **Infrastructure needs to see it.** Gateways, caches, and routing are simpler if the version is visible in the URL.

## Solution

Choose one place for the version identifier, define precisely what counts as a breaking change, and serve each supported version from one codebase.

1. **Pick a version scheme.** Common choices:
   - **Major version in the path**: `/v1/shipments`, `/v2/shipments`. Visible, cache-friendly, easy to route. Google's AIP-185 requires this form, with only the major version exposed.
   - **Header or query parameter**: `Api-Version: 2025-06-01` or `?api-version=2025-06-01`. Keeps URLs stable across versions. Azure's REST API guidelines use a required `api-version` query parameter carrying a date.
   - **Media type**: `Accept: application/vnd.example.shipment.v2+json`, negotiated through [Content Negotiation](../content-negotiation/). Precise, but awkward for humans and tooling.
   - **Date-pinned accounts**: each client is pinned to the API version current when it first integrated and can override it per request. Stripe popularized this approach.
2. **Define the compatibility policy.** Write down what may change within a version (additive changes) and what requires a new one. Google's AIP-180 is a detailed example of such a policy.
3. **Implement versions as transformations, not forks.** Keep one current domain model and one current handler. Older versions are thin [Adapter](../adapter/) layers that translate requests up to the current shape and responses back down to the old shape.
4. **Announce lifecycles.** Each version has a support window. Retirement follows the process described in [API Deprecation](../api-deprecation/), using signals such as the `Deprecation` (RFC 9745) and `Sunset` (RFC 8594) response headers.

The participants are:

- **Version identifier**: the token the client sends and the server routes on.
- **Current contract**: the newest representation and behavior, implemented by the real handler.
- **Version transformers**: small, ordered functions that convert between adjacent versions.
- **Version resolver**: reads the identifier (or the client's pinned default) and picks the transformer chain.
- **Compatibility policy**: the written rules that decide whether a change needs a new version at all.

## Structure

```mermaid
flowchart LR
    C1["Client pinned to 2024-03-01"] --> R["Version resolver"]
    C2["Client on 2025-06-01"] --> R
    R --> H["Current handler (latest contract)"]
    H --> T2["Transformer: 2025-06-01 to 2024-09-15"]
    T2 --> T1["Transformer: 2024-09-15 to 2024-03-01"]
    T1 --> C1
    H --> C2
```

The handler always produces the latest representation. A response for an older client passes through the transformers between the latest version and the client's version, newest first, each undoing exactly one breaking change. Requests flow the other way through the inverse transformations. Adding a version means adding one transformer, and retiring a version means deleting one. The cost of supporting old versions stays proportional to the number of breaking changes, not to the number of endpoints times versions.

## Example

The shipment API uses date-based versions sent in an `Api-Version` header, with a per-account default. Two breaking changes have happened since the oldest supported version: `weight` became an object, and `IN_TRANSIT` was split into finer statuses.

```typescript
type ApiVersion = "2024-03-01" | "2024-09-15" | "2025-06-01";

const VERSIONS: readonly ApiVersion[] = ["2024-03-01", "2024-09-15", "2025-06-01"];
const LATEST: ApiVersion = "2025-06-01";

type ShipmentStatus = "CREATED" | "PICKED_UP" | "IN_LINEHAUL" | "OUT_FOR_DELIVERY" | "DELIVERED";

// The current (latest) representation.
interface Shipment {
  id: string;
  status: ShipmentStatus;
  weight: { value: number; unit: "KG" | "LB" };
  destinationCountry: string;
}

type Json = Record<string, unknown>;

interface VersionChange {
  // The version that introduced the change; responses for older clients are downgraded.
  introducedIn: ApiVersion;
  description: string;
  downgradeShipment(shipment: Json): Json;
}

const CHANGES: readonly VersionChange[] = [
  {
    introducedIn: "2024-09-15",
    description: "weight became an object with value and unit",
    downgradeShipment(shipment) {
      const weight = shipment.weight as Shipment["weight"];
      const kilograms = weight.unit === "KG" ? weight.value : Math.round(weight.value * 0.45359237 * 1000) / 1000;
      return { ...shipment, weight: kilograms };
    },
  },
  {
    introducedIn: "2025-06-01",
    description: "IN_TRANSIT split into PICKED_UP, IN_LINEHAUL, and OUT_FOR_DELIVERY",
    downgradeShipment(shipment) {
      const inTransit: readonly string[] = ["PICKED_UP", "IN_LINEHAUL", "OUT_FOR_DELIVERY"];
      return inTransit.includes(shipment.status as string) ? { ...shipment, status: "IN_TRANSIT" } : shipment;
    },
  },
];

export class UnsupportedVersionError extends Error {
  readonly status = 400;
  constructor(requested: string) {
    super(`Unsupported Api-Version "${requested}". Supported: ${VERSIONS.join(", ")}`);
  }
}

export function resolveVersion(header: string | null, accountDefault: ApiVersion): ApiVersion {
  if (header === null) return accountDefault;
  if ((VERSIONS as readonly string[]).includes(header)) return header as ApiVersion;
  throw new UnsupportedVersionError(header);
}

export function renderShipment(shipment: Shipment, version: ApiVersion): Json {
  let body: Json = { ...shipment };
  // Apply downgrades newest first, stopping at the client's version.
  for (const change of [...CHANGES].reverse()) {
    if (change.introducedIn > version) body = change.downgradeShipment(body);
  }
  return body;
}
```

The handler is written once, against the latest model, and the version only matters at the edge:

```typescript
interface Account {
  id: string;
  pinnedVersion: ApiVersion; // set when the account first called the API
}

declare function authenticate(request: Request): Promise<Account>;
declare function loadShipment(accountId: string, id: string): Promise<Shipment | undefined>;

export async function getShipment(request: Request, shipmentId: string): Promise<Response> {
  const account = await authenticate(request);
  let version: ApiVersion;
  try {
    version = resolveVersion(request.headers.get("api-version"), account.pinnedVersion);
  } catch (error) {
    if (error instanceof UnsupportedVersionError) return Response.json({ error: error.message }, { status: 400 });
    throw error;
  }

  const shipment = await loadShipment(account.id, shipmentId);
  if (!shipment) return Response.json({ error: "Shipment not found" }, { status: 404 });

  const headers = new Headers({ "api-version": version, vary: "Api-Version" });
  if (version === "2024-03-01") {
    headers.set("deprecation", "@1796083200"); // RFC 9745 date: 2026-12-01
    headers.set("sunset", "Tue, 01 Jun 2027 00:00:00 GMT");
  }
  return Response.json(renderShipment(shipment, version), { headers });
}

// A label printer pinned to 2024-03-01 receives:
//   { "id": "shp_81", "status": "IN_TRANSIT", "weight": 12.5, "destinationCountry": "DE" }
// A client sending Api-Version: 2025-06-01 receives:
//   { "id": "shp_81", "status": "IN_LINEHAUL", "weight": { "value": 12.5, "unit": "KG" }, "destinationCountry": "DE" }
```

Each `VersionChange` is small, testable in isolation, and documents itself through `description`, which can feed a changelog. The response echoes the version actually used, so clients and support staff can see which contract was applied. The `Vary` header tells caches that the same URL produces different bodies per version.

## When to use

- The API has external or independently deployed clients you cannot upgrade in lockstep.
- You expect incompatible changes over the API's life, which is nearly always true for public APIs.
- Contracts or service-level agreements promise customers stability for a defined period.
- Several client generations must coexist, such as mobile apps that users do not update.
- You need a clear, auditable answer to "which contract did this client get?"

## When to not use

- Every change you have planned can be made additively. Prefer [Expand and Contract](../expand-and-contract/) and [Tolerant Reader](../tolerant-reader/) clients over minting versions.
- Server and clients are deployed together by one team. Change both in one release instead.
- As a substitute for design. Bumping to `v2` every quarter because the first design was rushed spreads clients across many versions and multiplies support cost.
- Internal service-to-service calls where [Consumer-Driven Contracts](../consumer-driven-contracts/) can tell you exactly which consumers a change breaks, so you can fix them directly.
- For hiding behavior changes that clients would not notice anyway, such as performance fixes. Versions are for contract changes.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Existing clients keep working through incompatible changes | Every supported version is code to test, document, and secure |
| Breaking changes become explicit, planned events | Clients drift and pile up on old versions without active deprecation |
| The version is a clear, observable contract per request | Path versions duplicate the URL space; header versions hide from caches and logs |
| Transformer chains keep old versions cheap | Some changes (removed capabilities, new required inputs) cannot be fully transformed |
| Enables deprecation with dates and headers | Encourages breaking changes that additive design could have avoided |

The central tension is between freedom to change and cost of coexistence. Versioning buys the freedom to make breaking changes, and every version you add is a promise you must keep until retirement. The teams that do this well treat a new version as a last resort: they make additive changes by default, keep a written compatibility policy, implement old versions as transformations over one codebase, and pair versioning with a firm [API Deprecation](../api-deprecation/) process so that old versions actually go away.

## Implementation notes

- **Expose only major versions in paths.** Minor and patch levels, in the [semantic versioning](https://en.wikipedia.org/wiki/Semantic_versioning) sense, are compatible by definition and should not require clients to change URLs.
- **Write down what "breaking" means.** Include behavioral changes: stricter validation, new required fields, changed defaults, different error codes, and new enum values for clients known to be strict.
- **Default unversioned requests deliberately.** Either reject them or pin them to a stored per-client version. Silently serving "latest" to unversioned clients is how breaking changes leak.
- **Test every supported version.** Run the contract test suite against each version; transformer chains make this cheap.
- **Version webhooks and events too.** Payloads pushed to clients need the same pinning, or a webhook change breaks integrations that never called the API.
- **Track version usage.** Metrics per version and per client tell you who to contact before a sunset, and when a version is safe to delete.
- **Hypermedia helps with some changes.** If clients follow links rather than build URLs, moving resources does not need a version at all; see [HATEOAS](../hateoas/).
- **Use the version in the resource name prefix.** With [Resource-Oriented Design](../resource-oriented-design/), `/v1/` sits before the resource name and is not part of the resource's identity.

## Known uses

- Google Cloud APIs expose major versions in the path (`v1`, `v2`) and use channels such as `v1beta1` for pre-release surfaces, as described in AIP-185.
- Azure REST APIs require an `api-version` query parameter with a date value on every request.
- Stripe pins each account to a dated API version, accepts a `Stripe-Version` header to override it, and implements old versions as backward transformations.
- GitHub's REST API uses date-based versions selected with the `X-GitHub-Api-Version` header.
- Kubernetes serves multiple versions of each resource kind (for example `v1beta1` and `v1`) and converts between them on the server.

## Related patterns

- [API Deprecation](../api-deprecation/): the process for announcing and retiring old versions; versioning without deprecation only accumulates.
- [Expand and Contract](../expand-and-contract/): makes many changes compatible in steps, avoiding a new version entirely.
- [Tolerant Reader](../tolerant-reader/): clients that ignore unknown fields make additive changes safe within a version.
- [Content Negotiation](../content-negotiation/): the mechanism behind media type versioning.
- [Consumer-Driven Contracts](../consumer-driven-contracts/): tells you which consumers a change would break, often showing that a new version is unnecessary.
- [Adapter](../adapter/): each version transformer is an adapter between adjacent contracts.
- [Resource-Oriented Design](../resource-oriented-design/) and [HATEOAS](../hateoas/): designs that reduce how often you need a new version.

## References and further reading

- Google, "AIP-185: API Versioning", API Improvement Proposals. <https://google.aip.dev/185>
- Google, "AIP-180: Backwards compatibility", API Improvement Proposals. <https://google.aip.dev/180>
- Microsoft, "Microsoft REST API Guidelines" (including the Azure REST API guidelines). <https://github.com/microsoft/api-guidelines>
- Brandur Leach, "APIs as infrastructure: future-proofing Stripe with versioning", Stripe blog, 2017. <https://stripe.com/blog/api-versioning>
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun, and Cesare Pautasso, *Patterns for API Design: Simplifying Integration with Loosely Coupled Message Exchanges*, Addison-Wesley, 2022. <https://api-patterns.org/>
- JJ Geewax, *API Design Patterns*, Manning, 2021. <https://www.manning.com/books/api-design-patterns>
- Erik Wilde, "The Sunset HTTP Header Field", RFC 8594, IETF, 2019. <https://www.rfc-editor.org/rfc/rfc8594>
- "The Deprecation HTTP Response Header Field", RFC 9745, IETF, 2025. <https://www.rfc-editor.org/rfc/rfc9745>
- Martin Fowler, "TolerantReader", martinfowler.com, 2011. <https://martinfowler.com/bliki/TolerantReader.html>
- Wikipedia, "Software versioning". <https://en.wikipedia.org/wiki/Software_versioning>
