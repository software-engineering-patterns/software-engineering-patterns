---
title: Customer-Supplier
slug: customer-supplier
category: domain-driven-design
kind: pattern
summary: An upstream team (the supplier) and a downstream team (the customer) agree that the downstream's needs are planned into the upstream's work, with automated acceptance tests written by the customer and run by the supplier.
aliases:
  - Customer/Supplier Development Teams
  - Customer/Supplier
tags:
  - domain-driven-design
  - context-mapping
  - strategic-design
  - team-collaboration
related:
  - context-map
  - bounded-context
  - conformist
  - partnership
  - open-host-service
  - anti-corruption-layer
  - consumer-driven-contracts
  - published-language
---

# Customer-Supplier

## Summary

Customer-Supplier describes a relationship between two bounded contexts in which one depends on the other, and the upstream team commits to serving the downstream team's needs. The downstream team acts as a customer: it states requirements, takes part in planning, and writes automated acceptance tests that the upstream team runs as part of its own build. The result is an [upstream](https://en.wikipedia.org/wiki/Upstream_(software_development)) team that can change freely as long as it keeps its customer's tests green.

## Also known as

Customer/Supplier Development Teams, the name Eric Evans uses in *Domain-Driven Design*. Context maps usually mark the two ends with "U" and "D" for upstream and downstream.

## Intent

Make a one-directional dependency between two teams explicit and healthy: give the downstream team a real voice in the upstream team's priorities, and give the upstream team a safety net that tells it when a change would break its customer.

## Problem

An online retailer splits its platform into an ordering context and a shipping context, each with its own team. Shipping reads order data from an API that the ordering team owns. The ordering team plans its own work, ships weekly, and treats the API as an implementation detail of its context. One sprint, they rename `deliveryAddress` to `shippingAddress` and make phone numbers optional, both reasonable changes for ordering. Shipping finds out on Monday morning, when the label printer stops producing labels for courier deliveries that need a phone number.

The shipping team asks for an "address validated" flag they need for a new carrier. It lands in the ordering team's backlog behind twenty items the ordering product owner cares about more, and stays there for a quarter. Shipping starts scraping the flag out of a nightly database export instead.

Neither team is acting in bad faith. The problem is that the dependency is real and one-directional, but nothing in planning, process, or tooling reflects it. The downstream team has no say, and the upstream team has no warning.

## Context and forces

- **The dependency runs one way.** Shipping needs ordering; ordering does not need shipping. Success of the downstream depends on decisions made upstream.
- **The upstream team has its own goals.** It answers to its own product owner and users, and the downstream is one stakeholder among many.
- **Both teams report to a shared management chain**, or at least can escalate to one. That makes negotiation possible, and that matters: without it, the relationship degrades to [Conformist](../conformist/).
- **Changes upstream are inevitable.** The upstream model must evolve, and freezing its interface would stall it.
- **Manual coordination does not scale.** Meetings and wiki pages do not catch a renamed field at 4 p.m. on a Friday.
- **Downstream teams know their needs best.** Only the customer can say precisely what it relies on.

## Solution

Establish the relationship formally, with both a social and a technical part.

On the social side:

- **Name the roles.** Record on the [Context Map](../context-map/) which context is upstream (supplier) and which is downstream (customer).
- **Plan together.** The downstream team takes part in the upstream team's planning, the way a customer would. Its requests are prioritized alongside other work, and the upstream team commits to dates it can keep.
- **Escalate through a shared authority.** When priorities clash, a manager or product lead responsible for both teams decides, rather than leaving the downstream to beg.

On the technical side:

- **Customer-owned acceptance tests.** The downstream team writes automated tests that describe exactly what it depends on in the upstream interface: fields, meanings, status codes, event shapes. Evans calls for these to be jointly developed and run as part of the upstream team's build. Today this is commonly done with [Consumer-Driven Contracts](../consumer-driven-contracts/).
- **The supplier runs them on every change.** A failing customer test blocks the upstream merge in the same way the upstream team's own tests do.
- **Downstream translation stays downstream.** The customer translates the supplier's model into its own, often in a thin [Anti-Corruption Layer](../anti-corruption-layer/) or translator, so that its model does not bend to every upstream detail.

The participants are the **upstream (supplier) team and context**, the **downstream (customer) team and context**, the **interface** between them (an API, events, or a library), the **acceptance test suite** owned by the customer, and the **shared planning and escalation path**.

How it differs from its neighbors: in a [Partnership](../partnership/), two teams depend on each other and succeed or fail together; in Customer-Supplier, the dependency is one-way and the supplier can succeed without the customer. In [Conformist](../conformist/), the downstream depends on an upstream that will not accommodate it, so it adopts the upstream model as is. An [Open Host Service](../open-host-service/) is what a supplier builds when it has many customers and cannot tailor its interface to each one.

## Structure

```mermaid
flowchart LR
    subgraph Upstream["Ordering context (supplier, U)"]
        API[Orders API]
        CI[Supplier build pipeline]
    end
    subgraph Downstream["Shipping context (customer, D)"]
        Tests[Customer acceptance tests]
        Translator[Order translator]
        Model[Shipping model]
    end
    API -->|order data| Translator --> Model
    Tests -->|published to| CI
    CI -->|verifies| API
    Downstream -.->|requirements in planning| Upstream
```

Data flows from upstream to downstream through the orders API and a downstream translator. Tests flow the other way: the customer publishes its acceptance tests, and the supplier's pipeline runs them against the real API on every change. Requirements flow upstream through joint planning.

## Example

The shipping team writes its expectations as data plus small checks, in a package it owns and publishes. Each case names a provider state that the ordering team knows how to set up.

```typescript
// shipping-contracts/src/orders-api.contract.ts
// Owned by the Shipping team. Run by the Ordering team in CI.

export type ProviderState = "order ORD-1001 is paid and has a courier address" | "order ORD-404 does not exist";

export interface ContractCase {
  name: string;
  given: ProviderState;
  path: string;
  expectStatus: number;
  check?: (body: unknown) => string[]; // returns a list of problems, empty if fine
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

function requireStrings(obj: unknown, path: string, fields: string[]): string[] {
  if (!isRecord(obj)) return [`${path} must be an object`];
  return fields.filter((f) => typeof obj[f] !== "string" || obj[f] === "").map((f) => `${path}.${f} must be a non-empty string`);
}

export const ordersApiContract: ContractCase[] = [
  {
    name: "paid order exposes what we need to print a courier label",
    given: "order ORD-1001 is paid and has a courier address",
    path: "/orders/ORD-1001",
    expectStatus: 200,
    check: (body) => {
      if (!isRecord(body)) return ["body must be an object"];
      const problems = [
        ...requireStrings(body, "order", ["id", "status"]),
        ...requireStrings(body.shippingAddress, "order.shippingAddress", ["line1", "city", "postalCode", "country", "phone"]),
      ];
      if (body.status !== "paid") problems.push("order.status must be 'paid'");
      if (!Array.isArray(body.lines) || body.lines.length === 0) problems.push("order.lines must be a non-empty array");
      return problems;
    },
  },
  { name: "unknown order returns 404", given: "order ORD-404 does not exist", path: "/orders/ORD-404", expectStatus: 404 },
];
```

Note what the contract does not check. It ignores every field shipping does not use, so the ordering team can add, rename, or remove anything else without asking. That is the point: the tests encode the customer's real dependency, not the supplier's whole model.

The ordering team runs the customer's cases against its real API in its own pipeline. A failure here blocks the merge.

```typescript
// ordering-service/test/customer-contracts.test.ts
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { ordersApiContract, type ProviderState } from "@shop/shipping-contracts";
import { startOrdersApi, type RunningApi } from "../src/server.js";
import { seed } from "./fixtures.js";

const states: Record<ProviderState, () => Promise<void>> = {
  "order ORD-1001 is paid and has a courier address": () => seed.paidOrder("ORD-1001", { phone: "+1 503 555 0100" }),
  "order ORD-404 does not exist": async () => {},
};

let api: RunningApi;
before(async () => { api = await startOrdersApi({ port: 0, database: "memory" }); });
after(async () => { await api.stop(); });

for (const contractCase of ordersApiContract) {
  test(`customer Shipping: ${contractCase.name}`, async () => {
    await api.reset();
    await states[contractCase.given]();
    const response = await fetch(new URL(contractCase.path, api.baseUrl));
    assert.equal(response.status, contractCase.expectStatus);
    if (contractCase.check) assert.deepEqual(contractCase.check(await response.json()), []);
  });
}
```

On the downstream side, a small translator turns the supplier's representation into shipping's own model, so the shipping model does not depend on ordering's naming.

```typescript
// shipping-service/src/ordering-translator.ts
export interface ShipmentRequest {
  reference: string;
  recipient: { street: string; city: string; postcode: string; countryCode: string; phone: string };
  itemCount: number;
}

interface OrdersApiOrder {
  id: string;
  shippingAddress: { line1: string; city: string; postalCode: string; country: string; phone: string };
  lines: { quantity: number }[];
}

export async function fetchShipmentRequest(baseUrl: string, orderId: string): Promise<ShipmentRequest> {
  const response = await fetch(new URL(`/orders/${encodeURIComponent(orderId)}`, baseUrl));
  if (!response.ok) throw new Error(`Ordering returned ${response.status} for ${orderId}`);
  const order = (await response.json()) as OrdersApiOrder;
  const a = order.shippingAddress;
  return {
    reference: order.id,
    recipient: { street: a.line1, city: a.city, postcode: a.postalCode, countryCode: a.country, phone: a.phone },
    itemCount: order.lines.reduce((n, l) => n + l.quantity, 0),
  };
}
```

With this in place, the renamed address field from the problem statement would have failed the ordering team's build with a message naming the shipping team and the field. The ordering team could then keep the old name, add the new one alongside it, or talk to shipping before merging.

## When to use

- One context clearly depends on another, and the upstream is not dependent on the downstream.
- Both teams sit under a shared management structure that can arbitrate priorities, so the upstream has a real incentive to serve the downstream.
- The upstream interface changes often enough that unannounced breakage is a real risk.
- The downstream has specific needs (new fields, new events) that must get into the upstream's plans on a predictable schedule.
- The upstream has only a few downstream teams, so per-customer tests and planning involvement are affordable.

## When to not use

- When the upstream is an external vendor or a team with no incentive to help you. Plan for [Conformist](../conformist/) or protect yourself with an [Anti-Corruption Layer](../anti-corruption-layer/).
- When both teams depend on each other. That is a [Partnership](../partnership/), with joint planning and integration in both directions.
- When the upstream serves many consumers. Tailoring to each becomes impossible; publish an [Open Host Service](../open-host-service/) with a [Published Language](../published-language/) and use consumer contracts only to learn what is in use.
- When the two contexts share a small, identical model that both teams own. That is a [Shared Kernel](../shared-kernel/).
- When the downstream's needs are trivial and stable, a versioned interface with good release notes may be all you need.

## Trade-offs

| Pros | Cons |
| --- | --- |
| The downstream gets a real voice in upstream priorities | The upstream team takes on extra planning and test maintenance |
| Breaking changes are caught in the supplier's build, before release | Customer tests can over-specify and slow the supplier down |
| The supplier can refactor freely within the tested contract | Depends on organizational goodwill and a shared escalation path |
| Makes the dependency and its direction explicit on the context map | Does not scale to many customers per supplier |
| Shared tests document what the integration actually relies on | Provider states and test fixtures must be maintained across teams |

The central tension is between the supplier's freedom to evolve and the customer's need for stability. Without the pattern, the supplier has full freedom and the customer absorbs every break. With badly written customer tests that assert on everything, the customer gets stability and the supplier is frozen. The resolution is precision: customer tests should assert only on what the customer actually uses, and planning should cover new needs rather than old ones. Done that way, both sides get most of what they want, and the remaining conflicts go to the shared authority above them, where they belong.

## Implementation notes

- **Tests are the contract.** Evans's original formulation centers on automated acceptance tests that the customer helps write and the supplier runs. [Consumer-Driven Contracts](../consumer-driven-contracts/) is the same idea at the level of service interfaces; tools such as Pact automate the exchange of contracts and verification results between pipelines.
- **Provider states.** Give each case a named precondition that the supplier knows how to set up. This keeps the customer's tests readable and lets the supplier change its fixtures freely.
- **Assert on use, not on shape.** Check only fields the downstream reads. A [Tolerant Reader](../tolerant-reader/) on the downstream side pairs well with narrow contracts.
- **Version and deprecate.** When the supplier must break a contract, use [API Versioning](../api-versioning/) or an expand-and-contract migration and agree on a deadline with the customer.
- **Watch for drift into Conformist.** If the customer's requests stop being honored, the relationship has changed. Update the context map, and consider adding an anti-corruption layer before the upstream model seeps into yours.
- **Team topology.** The pattern maps well to a stream-aligned team consuming a platform or another stream-aligned team. In *Team Topologies* terms, the relationship often starts as collaboration and settles into "X-as-a-Service".

## Related patterns

- [Context Map](../context-map/): where the upstream and downstream roles are recorded.
- [Bounded Context](../bounded-context/): the units whose relationship this pattern describes.
- [Conformist](../conformist/): what the downstream falls back to when the upstream will not accommodate it.
- [Partnership](../partnership/): mutual dependency between two teams, as opposed to one-way dependency.
- [Open Host Service](../open-host-service/): the supplier's choice when it has many customers.
- [Anti-Corruption Layer](../anti-corruption-layer/): downstream translation that keeps the supplier's model out of the customer's.
- [Consumer-Driven Contracts](../consumer-driven-contracts/): the modern mechanism for customer-owned acceptance tests.
- [Published Language](../published-language/): a well-documented exchange format a supplier can offer to all its customers.
- [Shared Kernel](../shared-kernel/): joint ownership of a small shared model, an alternative when the dependency is mutual and the concepts identical.

## References and further reading

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, chapter 14, "Maintaining Model Integrity", section "Customer/Supplier Development Teams". <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Dog Ear Publishing, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 3, "Context Maps". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021. Discusses Customer-Supplier alongside Conformist, Anti-Corruption Layer, and Open Host Service.
- Ian Robinson, "Consumer-Driven Contracts: A Service Evolution Pattern", martinfowler.com, 2006. <https://martinfowler.com/articles/consumerDrivenContracts.html>
- Matthew Skelton and Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- DDD Crew, "Context Mapping", GitHub. <https://github.com/ddd-crew/context-mapping>
- Pact documentation. <https://docs.pact.io/>
