---
title: HATEOAS
slug: hateoas
category: api-design
kind: pattern
summary: Include links to the currently allowed next actions in every API response, so clients navigate and change state by following server-provided links instead of building URLs and rules themselves.
aliases:
  - Hypermedia as the Engine of Application State
  - Hypermedia API
  - Hypermedia controls
tags:
  - rest
  - hypermedia
  - http
  - api
related:
  - resource-oriented-design
  - pagination
  - content-negotiation
  - api-versioning
  - tolerant-reader
  - long-running-operation
  - finite-state-machine
---

# HATEOAS

## Summary

HATEOAS (Hypermedia as the Engine of Application State) means that an API response tells the client what it can do next, in the form of links and forms, and the client acts by following them. The client knows a single entry point and a set of link relation names; the server decides which transitions are available and where they live. URL structure and many workflow rules move out of client code and into the server.

## Also known as

Hypermedia as the Engine of Application State; hypermedia API; hypermedia controls. It corresponds to level 3 of the Richardson Maturity Model, which Martin Fowler's write-up labels "Hypermedia Controls".

## Intent

Decouple clients from the server's URL layout and state-transition rules by delivering the available transitions inside each representation, so the server can evolve workflows and addresses without breaking clients.

## Problem

An online store's order API has a dozen rules about what may happen to an order. A draft can be edited, submitted, or deleted. A submitted order can be paid or canceled. A paid order can be canceled only within 30 minutes, and never once it has shipped. Orders above a credit limit need an approval step first.

The web app, the iOS app, the Android app, and two partner integrations all duplicate those rules to decide which buttons to show and which URLs to call. When the business adds "orders over 5,000 euros need a second approval", five teams change their code, two of them get it slightly wrong, and for a few weeks the Android app shows a "Pay" button that returns `409 Conflict` when pressed. Meanwhile the backend team wants to split payments into a separate service with its own host name, and cannot, because every client has `/orders/{id}/payment` hardcoded.

The clients are coupled to two things they should not own: the server's address space and the server's state machine.

## Context and forces

- **Workflows change more often than clients ship.** Mobile apps in particular stay installed for years at old versions.
- **Business rules belong on the server.** Clients that reimplement them drift out of sync.
- **URL layouts are implementation details.** Moving a capability to another service, host, or path should not require a client release.
- **Clients still need to understand meaning.** A link is useless unless the client knows what "pay" or "cancel" means; hypermedia moves addresses and availability, not semantics.
- **Payload size and chattiness matter.** Links add bytes, and following them adds round trips.
- **Tooling expects fixed endpoints.** Code generators and API documentation typically describe a static URL tree, which fits awkwardly with discovered links.

## Solution

Make every representation carry hypermedia controls: links (and, where useful, forms describing the method and fields) annotated with a link relation type. The server includes a control only when that transition is currently allowed for this caller. Clients start from a well-known entry point, look up controls by relation name, and follow them.

The participants are:

- **Entry point**: the one URL the client is configured with, often returning links to top-level collections.
- **Representation**: the resource state plus its hypermedia controls, in a media type that defines how links are expressed (for example HAL, JSON:API, Siren, or plain JSON with a documented `links` object).
- **Link relation**: the name that gives a link its meaning, such as `self`, `next`, `payment`, or `cancel`. Standard relations are registered by IANA under [RFC 8288](https://www.rfc-editor.org/rfc/rfc8288); domain-specific ones are documented by the API or expressed as URIs.
- **Server-side link builder**: the component that inspects state and permissions and decides which controls to emit.
- **Hypermedia client**: code that navigates by relation name and treats URLs as opaque.

This is the constraint Roy Fielding named in his dissertation as part of [REST](https://en.wikipedia.org/wiki/REST)'s uniform interface, and in a 2008 blog post he argued that an API that does not follow it should not call itself RESTful. In practice it builds on [Resource-Oriented Design](../resource-oriented-design/): resources give you things to link to, and HATEOAS tells clients which links are live right now.

## Structure

```mermaid
stateDiagram-v2
    [*] --> Draft: follow "orders" then POST
    Draft --> Submitted: follow "submit"
    Draft --> [*]: follow "delete"
    Submitted --> AwaitingApproval: follow "pay" (over credit limit)
    Submitted --> Paid: follow "pay"
    AwaitingApproval --> Paid: follow "approve"
    Submitted --> Canceled: follow "cancel"
    Paid --> Canceled: follow "cancel" (within 30 minutes)
    Paid --> Shipped
```

The diagram is the order's [finite-state machine](https://en.wikipedia.org/wiki/Finite-state_machine), and every arrow labeled "follow" is a link the server emits only while that transition is legal. A client rendering an order shows a "Cancel" button if and only if a `cancel` link is present. When the 30-minute window closes, the link disappears from the next response, and every client stops offering the action without knowing why. This is the [hypermedia](https://en.wikipedia.org/wiki/Hypermedia) idea behind the web, applied to machine clients: a browser does not know a site's URL scheme either; it follows the links in the page.

## Example

The server side builds links from the order's state and the caller's permissions. The representation follows HAL's conventions (`_links` keyed by relation), extended with a `method` hint so clients do not guess.

```typescript
type OrderStatus = "DRAFT" | "SUBMITTED" | "AWAITING_APPROVAL" | "PAID" | "SHIPPED" | "CANCELED";

interface Link {
  href: string;
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  title?: string;
}

interface OrderRecord {
  id: string;
  status: OrderStatus;
  totalCents: number;
  currency: string;
  paidAt?: Date;
}

interface Caller {
  customerId: string;
  canApprove: boolean;
  creditLimitCents: number;
}

interface OrderRepresentation {
  id: string;
  status: OrderStatus;
  total: { amountCents: number; currency: string };
  _links: Record<string, Link>;
}

const CANCEL_WINDOW_MS = 30 * 60 * 1000;

export function representOrder(order: OrderRecord, caller: Caller, baseUrl: string, now = new Date()): OrderRepresentation {
  const self = `${baseUrl}/orders/${order.id}`;
  const links: Record<string, Link> = { self: { href: self } };

  switch (order.status) {
    case "DRAFT":
      links.edit = { href: self, method: "PATCH" };
      links.submit = { href: `${self}/submission`, method: "POST" };
      links.delete = { href: self, method: "DELETE" };
      break;
    case "SUBMITTED":
      // Payments live in another service; clients never see the difference.
      links.pay = { href: `https://payments.example.com/intents?order=${order.id}`, method: "POST", title: "Pay for this order" };
      links.cancel = { href: `${self}/cancellation`, method: "POST" };
      break;
    case "AWAITING_APPROVAL":
      if (caller.canApprove) links.approve = { href: `${self}/approval`, method: "POST" };
      break;
    case "PAID":
      if (order.paidAt && now.getTime() - order.paidAt.getTime() < CANCEL_WINDOW_MS) {
        links.cancel = { href: `${self}/cancellation`, method: "POST" };
      }
      links.receipt = { href: `${self}/receipt` };
      break;
    case "SHIPPED":
      links.tracking = { href: `${self}/shipment` };
      break;
    case "CANCELED":
      break;
  }

  return {
    id: order.id,
    status: order.status,
    total: { amountCents: order.totalCents, currency: order.currency },
    _links: links,
  };
}
```

A response for a freshly submitted order looks like this:

```json
{
  "id": "o-7781",
  "status": "SUBMITTED",
  "total": { "amountCents": 48900, "currency": "EUR" },
  "_links": {
    "self": { "href": "https://shop.example.com/api/orders/o-7781" },
    "pay": { "href": "https://payments.example.com/intents?order=o-7781", "method": "POST", "title": "Pay for this order" },
    "cancel": { "href": "https://shop.example.com/api/orders/o-7781/cancellation", "method": "POST" }
  }
}
```

The client starts from one entry point and navigates by relation name. It never concatenates a path.

```typescript
interface Resource {
  _links: Record<string, Link>;
}

export class LinkNotAvailableError extends Error {
  constructor(public readonly rel: string) {
    super(`Transition "${rel}" is not available on this resource`);
    this.name = "LinkNotAvailableError";
  }
}

export class HypermediaClient {
  constructor(private readonly entryPoint: string, private readonly token: string) {}

  async root<T extends Resource>(): Promise<T> {
    return this.request<T>({ href: this.entryPoint });
  }

  can(resource: Resource, rel: string): boolean {
    return rel in resource._links;
  }

  async follow<T extends Resource>(resource: Resource, rel: string, body?: unknown): Promise<T> {
    const link = resource._links[rel];
    if (!link) throw new LinkNotAvailableError(rel);
    return this.request<T>(link, body);
  }

  private async request<T>(link: Link, body?: unknown): Promise<T> {
    const response = await fetch(link.href, {
      method: link.method ?? "GET",
      headers: {
        accept: "application/hal+json",
        authorization: `Bearer ${this.token}`,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${link.method ?? "GET"} ${link.href} failed: ${response.status}`);
    return (await response.json()) as T;
  }
}

// Usage: render actions from links, then follow one.
const client = new HypermediaClient("https://shop.example.com/api", "token-from-login");
const home = await client.root<Resource>();
const draft = await client.follow<OrderRepresentation>(home, "orders", { items: [{ sku: "LAMP-3", quantity: 1 }] });
const submitted = await client.follow<OrderRepresentation>(draft, "submit");

const actions = ["pay", "cancel", "approve"].filter((rel) => client.can(submitted, rel));
console.log(`Show buttons: ${actions.join(", ")}`); // "pay, cancel"

if (client.can(submitted, "pay")) {
  await client.follow(submitted, "pay", { method: "card", cardToken: "tok_visa_4242" });
}
```

When the business adds the second-approval rule, only `representOrder` changes. When payments move to their own host, only the `href` changes. The clients keep working because they depend on relation names (`pay`, `cancel`) and on the absence of a link meaning "not now".

## When to use

- Several independently released clients (mobile apps, partner integrations) share a workflow whose rules change.
- You want to relocate capabilities across services or hosts without coordinating client releases.
- The UI should reflect server-side permissions and state precisely, showing only the actions that will succeed.
- The API is long-lived and public, and you want to limit what clients may assume about URL structure.
- Collections are paginated and you want clients to follow `next` and `prev` links rather than compute offsets.

## When to not use

- One team owns both the server and its only client, deployed together. Shared code or a typed contract gives the same safety with less ceremony.
- High-volume machine-to-machine calls where every byte and round trip counts, and the workflow is fixed.
- Clients are generated from an OpenAPI description and teams expect a static URL tree; partial hypermedia that nobody follows only adds noise.
- The interaction is a single operation with no workflow (look up an exchange rate, validate an address).
- You cannot commit to stable, documented relation names. Hypermedia with ad hoc relation names just moves the coupling from paths to strings.

## Trade-offs

| Pros | Cons |
| --- | --- |
| URLs can change without breaking clients | Larger payloads and extra work to build links per response |
| Workflow rules live in one place, the server | Clients still need out-of-band knowledge of relation meanings |
| Clients show only actions that will succeed | Navigating link by link can add round trips |
| Encourages explicit, documented state machines | Few client libraries and code generators support it well |
| Pagination, related resources, and actions share one mechanism | Easy to do halfway: links present, but clients ignore them |

The central tension is between server freedom and client simplicity. Hypermedia lets the server evolve URLs and rules freely, but only if clients actually navigate by link and tolerate new or missing links. Many teams add `_links` to responses and then watch clients hardcode paths anyway, getting the cost without the benefit. Decide which coupling you most need to remove. If it is workflow rules, emit action links and make "link present" the documented way to know an action is allowed. If it is URL layout, require clients to start from the entry point and enforce it by occasionally changing non-entry URLs in a test environment.

## Implementation notes

- **Choose a media type and stick to it.** HAL is simple and widely understood; JSON:API, Siren, and Collection+JSON add forms or richer controls. Advertise it through the `Content-Type` and support it through [Content Negotiation](../content-negotiation/).
- **Prefer registered relation names.** Use `self`, `next`, `prev`, `edit`, and `collection` from the IANA registry, and document custom ones in one place.
- **Absence is a signal.** Document that a missing link means the transition is not available. Then clients can hide a button instead of handling a `409`.
- **Keep the server authoritative.** Links are a hint for the client, not a security boundary. Validate every transition again when the request arrives; the state may have changed since the link was emitted.
- **Use links for paging.** HTTP `Link` headers with `rel="next"` are a lightweight starting point; see [Pagination](../pagination/).
- **Link to operations.** A slow action can return a link to its operation resource; see [Long-Running Operation](../long-running-operation/).
- **Pair with tolerant clients.** Clients should ignore unknown links and fields, which is the [Tolerant Reader](../tolerant-reader/) pattern; that is what makes adding a new transition non-breaking.
- **Test with a link-following client.** Contract tests that start at the entry point and reach every state by relation name catch both broken links and clients that cheat.

## Known uses

- The web itself: HTML pages with links and forms are the original hypermedia application, and browsers are generic hypermedia clients.
- Spring HATEOAS provides link builders and HAL rendering for Java services.
- The GitHub REST API returns pagination links in the HTTP `Link` header and URL fields such as `comments_url` in representations.
- The Atom Publishing Protocol (RFC 5023) uses link relations to tell clients where to post and edit entries.

## Related patterns

- [Resource-Oriented Design](../resource-oriented-design/): provides the named resources that links point to; HATEOAS adds discoverable transitions on top.
- [Pagination](../pagination/): `next` and `prev` links are the most common hypermedia controls in practice.
- [Content Negotiation](../content-negotiation/): how client and server agree on a hypermedia-capable media type.
- [API Versioning](../api-versioning/): hypermedia reduces the need for new versions when only URLs or workflows change, though it does not remove it for schema changes.
- [Tolerant Reader](../tolerant-reader/): clients must ignore unknown links for hypermedia evolution to be safe.
- [Long-Running Operation](../long-running-operation/): a link to the operation resource tells clients where to poll.
- [Finite-State Machine](../finite-state-machine/): the server-side model whose legal transitions become links.

## References and further reading

- Roy Thomas Fielding, *Architectural Styles and the Design of Network-based Software Architectures*, doctoral dissertation, University of California, Irvine, 2000, chapter 5, "Representational State Transfer (REST)". <https://ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm>
- Roy T. Fielding, "REST APIs must be hypertext-driven", Untangled (blog), 2008. <https://roy.gbiv.com/untangled/2008/rest-apis-must-be-hypertext-driven>
- Martin Fowler, "Richardson Maturity Model: steps toward the glory of REST", martinfowler.com, 2010. <https://martinfowler.com/articles/richardsonMaturityModel.html>
- Jim Webber, Savas Parastatidis, and Ian Robinson, *REST in Practice: Hypermedia and Systems Architecture*, O'Reilly Media, 2010.
- Leonard Richardson, Mike Amundsen, and Sam Ruby, *RESTful Web APIs*, O'Reilly Media, 2013.
- Mark Nottingham, "Web Linking", RFC 8288, IETF, 2017. <https://www.rfc-editor.org/rfc/rfc8288>
- Mike Kelly, "JSON Hypertext Application Language", Internet-Draft. <https://datatracker.ietf.org/doc/html/draft-kelly-json-hal>
- JSON:API specification. <https://jsonapi.org/>
- Wikipedia, "HATEOAS". <https://en.wikipedia.org/wiki/HATEOAS>
