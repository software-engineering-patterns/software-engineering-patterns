---
title: Data Mesh
slug: data-mesh
category: data
kind: pattern
summary: Give analytical data to the business domains that produce it, publish it as owned data products on a shared self-serve platform, and enforce common rules through automated, federated governance.
aliases:
  - Domain-oriented data architecture
tags:
  - data-architecture
  - domain-driven-design
  - governance
  - sociotechnical
related:
  - data-lake
  - data-lakehouse
  - bounded-context
  - platform-team
  - stream-aligned-team
  - conways-law
  - consumer-driven-contracts
  - published-language
---

# Data Mesh

## Summary

Data Mesh is a sociotechnical approach to analytical data in which each business domain owns, builds, and serves its own data as products, rather than handing raw data to a central data team. A shared self-serve platform makes publishing a data product cheap, and a federated governance group sets a small number of global rules that the platform enforces automatically. It is as much an organizational change as a technical one.

## Also known as

Domain-oriented data architecture. Zhamak Dehghani introduced the term in 2019 while at Thoughtworks.

## Intent

Scale analytical data with the organization by putting responsibility for data where the knowledge of that data lives, while keeping data across domains discoverable, trustworthy, and interoperable.

## Problem

Picture a retailer with a central data team of twelve engineers. They own the [data lake](https://en.wikipedia.org/wiki/Data_lake) and warehouse, and every other team depends on them. The checkout team changes how discounts are recorded; three weeks later the marketing dashboard shows a revenue spike that is not real, because the central pipeline still interprets the old format. The data team learns about it from an angry executive. They do not know the checkout domain well, so they ask the checkout team, who say the change was in the release notes.

Meanwhile the request queue for new datasets is two months long. The fulfillment team wants to publish delivery-time data for the customer-service team, but it has to go through the central team, who must learn what "delivered" means in fulfillment's world (handed to the carrier? scanned at the door?). Each new source adds more pipelines that only the central team understands, and the team cannot hire fast enough.

The bottleneck is structural. The people who understand the data (domain teams) do not own it analytically, and the people who own it (the central team) do not understand it. Adding engineers to the central team, or buying a bigger lake, does not change that.

## Context and forces

- **Domain knowledge is distributed.** The meaning of "order", "shipment", or "active customer" lives in the teams that build those systems.
- **Centralization creates a bottleneck.** One team between every producer and every consumer becomes a queue.
- **Consumers need consistency.** Analysts joining data across domains need shared identifiers, formats, and quality guarantees.
- **Autonomy breeds divergence.** Without shared standards, decentralized data becomes a swamp of incompatible tables.
- **Domain teams have limited data skills and time.** Asking every team to run its own data infrastructure from scratch is unrealistic.
- **Compliance is global.** Privacy, retention, and access rules apply everywhere, whoever owns the data.

## Solution

Data Mesh rests on four principles described by Dehghani.

1. **Domain ownership.** Analytical data is owned by the domain that produces or best understands it, aligned with [Bounded Context](../bounded-context/) boundaries. The checkout team owns checkout's analytical data the same way it owns the checkout service.
2. **Data as a product.** Each published dataset is a *data product* with an owner, consumers, documentation, a schema, quality and freshness objectives, and a versioning policy. It should be discoverable, addressable, trustworthy, self-describing, interoperable, and secure.
3. **Self-serve data platform.** A [Platform Team](../platform-team/) provides storage, pipelines, catalog, access control, and monitoring as paved roads, so that publishing a data product takes days, not a dedicated data engineer.
4. **Federated computational governance.** Representatives from domains and the platform agree on a few global standards (identifiers, classification of personal data, interoperability formats), and the platform enforces them in code rather than through review meetings.

The participants are:

- **Data product**: the unit of architecture. It bundles code (pipelines), data, metadata, and infrastructure, and exposes *output ports* such as tables, files, or streams.
- **Domain team**: a [Stream-Aligned Team](../stream-aligned-team/) that owns one or more data products alongside its operational services.
- **Platform**: the self-serve layer that provisions data products, registers them in a catalog, and runs policy checks.
- **Governance group**: a federated body that defines global policies; it does not own data.
- **Consumers**: analysts, data scientists, and other data products that read output ports.

A data mesh is not a technology you install. You can implement one on a warehouse, a [Data Lakehouse](../data-lakehouse/), or a mix; the defining change is who owns what and how standards are applied.

## Structure

```mermaid
flowchart TB
    subgraph Checkout domain
        CS[Checkout service] --> CDP[Data product: orders]
    end
    subgraph Fulfillment domain
        FS[Fulfillment service] --> FDP[Data product: shipments]
    end
    subgraph Customer domain
        CDP --> CX[Data product: customer lifetime value]
        FDP --> CX
    end
    PL[Self-serve platform: storage, catalog, policy engine] -.provisions and checks.-> CDP
    PL -.-> FDP
    PL -.-> CX
    GOV[Federated governance] -->|policies as code| PL
    CX --> AN[Analysts and dashboards]
```

Each domain publishes data products from its own systems. Downstream domains compose source-aligned products into consumer-aligned ones, like customer lifetime value. The platform provisions every product and checks every deployment against policies that the governance group writes. Nobody routes through a central pipeline team.

## Example

Computational governance means policies run as code against each data product's descriptor. The TypeScript below models a data product contract, a set of global policies, and the platform check that blocks publication when a policy fails.

```typescript
type Classification = "public" | "internal" | "personal" | "sensitive-personal";

interface Column {
  name: string;
  type: "string" | "int64" | "decimal" | "timestamp" | "boolean";
  classification: Classification;
  description: string;
}

interface OutputPort {
  name: string;
  kind: "table" | "stream" | "file";
  schemaVersion: string; // semantic version
  columns: Column[];
}

interface DataProduct {
  id: string;               // globally addressable, for example "checkout.orders"
  domain: string;
  owner: { team: string; email: string };
  description: string;
  outputPorts: OutputPort[];
  freshnessSloMinutes: number;
  retentionDays: number;
  inputs: string[];         // ids of upstream data products
}

interface PolicyResult { policy: string; passed: boolean; message?: string }
type Policy = (product: DataProduct) => PolicyResult;

// Global policies agreed by the federated governance group.
const policies: Policy[] = [
  (p) => ({
    policy: "has-owner",
    passed: p.owner.team.length > 0 && p.owner.email.includes("@"),
  }),
  (p) => ({
    policy: "id-is-domain-scoped",
    passed: p.id.startsWith(`${p.domain}.`),
    message: `id must start with "${p.domain}."`,
  }),
  (p) => {
    const personal = p.outputPorts.flatMap((port) => port.columns)
      .filter((c) => c.classification.endsWith("personal"));
    return {
      policy: "personal-data-retention",
      passed: personal.length === 0 || p.retentionDays <= 730,
      message: `products with personal data may retain at most 730 days (columns: ${personal.map((c) => c.name).join(", ")})`,
    };
  },
  (p) => ({
    policy: "customer-id-convention",
    passed: p.outputPorts.every((port) =>
      port.columns.every((c) => !/customer/i.test(c.name) || c.name === "customer_id"),
    ),
    message: "use the shared customer_id column name so products join across domains",
  }),
  (p) => ({
    policy: "documented-columns",
    passed: p.outputPorts.every((port) => port.columns.every((c) => c.description.trim().length >= 10)),
  }),
];

export function evaluate(product: DataProduct): PolicyResult[] {
  return policies.map((check) => check(product));
}

export async function publish(product: DataProduct, catalog: { register(p: DataProduct): Promise<void> }): Promise<void> {
  const failures = evaluate(product).filter((r) => !r.passed);
  if (failures.length > 0) {
    const detail = failures.map((f) => `- ${f.policy}${f.message ? `: ${f.message}` : ""}`).join("\n");
    throw new Error(`Data product ${product.id} violates governance policies:\n${detail}`);
  }
  await catalog.register(product);
}

// Usage: the checkout team publishes its orders product from its own repository's CI pipeline.
const orders: DataProduct = {
  id: "checkout.orders",
  domain: "checkout",
  owner: { team: "checkout", email: "checkout-team@example.com" },
  description: "One row per paid order, including discounts as applied at checkout.",
  freshnessSloMinutes: 15,
  retentionDays: 730,
  inputs: [],
  outputPorts: [{
    name: "orders_v2",
    kind: "table",
    schemaVersion: "2.1.0",
    columns: [
      { name: "order_id", type: "string", classification: "internal", description: "Checkout order identifier" },
      { name: "customer_id", type: "string", classification: "personal", description: "Shared customer key across domains" },
      { name: "discount_cents", type: "int64", classification: "internal", description: "Total discount applied at checkout" },
      { name: "paid_at", type: "timestamp", classification: "internal", description: "When payment was captured, UTC" },
    ],
  }],
};

await publish(orders, { register: async (p) => console.log(`registered ${p.id}`) });
```

The policies are small, and that is the point. Governance owns *what* must be true (personal data has bounded retention, customer keys share a name); the platform runs the checks on every change; the domain team decides everything else. The `customer-id-convention` rule is an example of a [Published Language](../published-language/) for cross-domain joins. Breaking schema changes become a new output port version, which consumers can pin, much like [Consumer-Driven Contracts](../consumer-driven-contracts/) for APIs.

## When to use

- Your organization has many domains and teams, and a central data team has become the bottleneck for new datasets.
- Domain teams already own their operational services and have, or can grow, some data engineering skill.
- Data quality problems trace back to producers changing things that a downstream central team interprets.
- You can fund a real platform team to build paved roads for storage, pipelines, cataloging, and access control.
- Leadership is willing to change ownership and incentives, not only tooling.

## When to not use

- Your company is small, with one or two product teams; a single well-run warehouse with clear ownership is cheaper and faster.
- Domain teams have no capacity or mandate to own data products, so "ownership" would be in name only.
- There is no self-serve platform and no budget for one; asking every team to build its own pipelines produces a fragmented swamp.
- Your main problem is a technical one (slow queries, storage cost). Data Mesh addresses organizational scaling, not engine performance.
- Strong central regulation requires a single team to control every dataset, and the governance model cannot be federated.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Removes the central team as a bottleneck | Requires significant organizational change and executive support |
| Data is owned by people who understand it | Domain teams take on new skills and on-call duties |
| Quality improves because producers are accountable to consumers | Duplicated effort across domains if the platform is weak |
| Global rules applied consistently through automation | Cross-domain consistency depends on governance actually agreeing on standards |
| Scales with the number of domains | Hard to measure success; easy to rename existing silos and call it a mesh |

The central tension is between autonomy and interoperability. Push ownership to domains and you get speed and accountability, but every domain will model data its own way unless a few shared standards hold. Push standards too far and you have recreated the central team as a governance committee. Keep the global policies few, make them executable, and invest in the platform until doing the right thing is also the easiest thing.

## Implementation notes

- **Start with two or three domains.** Pick producers with motivated teams and real consumers. Prove the platform before scaling it.
- **Distinguish source-aligned from consumer-aligned products.** Source-aligned products mirror a domain's facts; consumer-aligned ones (aggregates, features) are owned by the domain that needs them.
- **Treat output ports like APIs.** Version schemas, announce deprecations, and keep old versions alive for a defined window.
- **Publish service-level objectives.** Freshness, completeness, and availability targets let consumers decide whether to depend on a product.
- **Do not confuse a catalog with a mesh.** A catalog makes products findable; ownership and governance make them trustworthy.
- **Watch for [Conway's law](../conways-law/).** Data products will mirror team boundaries, so poorly drawn team boundaries produce poorly drawn data products.
- **Avoid a shared central pipeline repository.** If every domain's transformation code still lives in one repository owned by one team, ownership has not moved.

## Known uses

- Zhamak Dehghani developed the approach with Thoughtworks clients and documented it in her 2019 and 2020 articles on martinfowler.com and her 2022 book.
- Microsoft's Cloud Adoption Framework includes data mesh guidance as part of its cloud-scale analytics scenario.
- Commercial lakehouse and warehouse platforms such as Databricks and Snowflake publish reference material for implementing data products and domain-level sharing on their services.

## Related patterns

- [Data Lake](../data-lake/): the centralized repository that Data Mesh reacts against; a mesh may still use lake storage, partitioned by domain ownership.
- [Data Lakehouse](../data-lakehouse/): a common storage and query layer for the self-serve platform.
- [Bounded Context](../bounded-context/): the domain-driven design boundary that typically defines a data product's domain.
- [Platform Team](../platform-team/): the team type that builds the self-serve data platform.
- [Stream-Aligned Team](../stream-aligned-team/): the team type that owns domain data products.
- [Conway's Law](../conways-law/): explains why data architecture follows team structure, the observation Data Mesh puts to work.
- [Published Language](../published-language/): shared identifiers and formats that make products interoperable.
- [Consumer-Driven Contracts](../consumer-driven-contracts/): a technique for evolving output port schemas safely.

## References and further reading

- Zhamak Dehghani, *Data Mesh: Delivering Data-Driven Value at Scale*, O'Reilly Media, 2022. <https://www.oreilly.com/library/view/data-mesh/9781492092384/>
- Zhamak Dehghani, "How to Move Beyond a Monolithic Data Lake to a Distributed Data Mesh", martinfowler.com, 2019. <https://martinfowler.com/articles/data-monolith-to-mesh.html>
- Zhamak Dehghani, "Data Mesh Principles and Logical Architecture", martinfowler.com, 2020. <https://martinfowler.com/articles/data-mesh-principles.html>
- Microsoft, "What is a data mesh?", Cloud Adoption Framework. <https://learn.microsoft.com/en-us/azure/cloud-adoption-framework/scenarios/cloud-scale-analytics/architectures/what-is-data-mesh>
- Matthew Skelton and Manuel Pais, *Team Topologies*, IT Revolution, 2019, for the team types a mesh depends on.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, for bounded contexts and published languages.
- Joe Reis and Matt Housley, *Fundamentals of Data Engineering*, O'Reilly Media, 2022, which places Data Mesh among other data architectures. <https://www.oreilly.com/library/view/fundamentals-of-data-engineering/9781098108298/>
- Wikipedia, "Data mesh". <https://en.wikipedia.org/wiki/Data_mesh>
