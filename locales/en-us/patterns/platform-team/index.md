---
title: Platform Team
slug: platform-team
category: organizational
kind: pattern
summary: A team that builds and runs an internal platform as a product, offering self-service capabilities that let stream-aligned teams deliver without deep infrastructure expertise.
aliases:
  - Internal Platform Team
  - Platform Engineering Team
tags:
  - organization
  - team-topology
  - platform-engineering
  - developer-experience
related:
  - stream-aligned-team
  - enabling-team
  - complicated-subsystem-team
  - golden-path
  - microservice-chassis
  - inner-platform-effect
  - developer-experience-survey
  - dogfooding
---

# Platform Team

## Summary

A platform team provides internal services (deployment, runtime, data stores, observability, identity) that other teams consume through self-service interfaces. It treats those services as a product, with stream-aligned teams as its customers. Its purpose is to reduce the cognitive load on stream-aligned teams so they can spend their time on their own business stream.

## Also known as

Internal platform team or platform engineering team. The product it builds is often called an [internal developer platform](https://en.wikipedia.org/wiki/Internal_developer_platform). The broader discipline is [platform engineering](https://en.wikipedia.org/wiki/Platform_engineering).

## Intent

Remove undifferentiated technical work from stream-aligned teams by providing reliable, well-documented, self-service capabilities, so that each stream-aligned team needs less specialist knowledge and fewer handoffs to get its work into production.

## Problem

A travel booking company has twelve product teams. Each one runs its own services in the cloud. Each team has written its own deployment scripts, its own Terraform modules for databases, its own logging setup, and its own way of handling secrets. Three of them use different metrics tools. When a security advisory requires every service to rotate credentials and patch a base image, it takes two months, because twelve teams must each learn the issue, find their own copy of the problem, and fix it in their own way.

New engineers spend their first month learning the team's infrastructure rather than the booking domain. Senior engineers in every team are pulled into infrastructure work. The teams are nominally autonomous, but the autonomy is expensive: twelve slightly different solutions to the same non-differentiating problems.

The opposite failure is common too. The company creates an "infrastructure team" that owns all cloud resources. Product teams now file tickets for a database and wait two weeks. The infrastructure team is overwhelmed by requests, designs its own priorities, and builds tooling nobody asked for. Teams start working around it. That is a centralized operations queue, not a platform.

## Context and forces

- **Infrastructure is necessary and undifferentiated.** Every team needs deployment, monitoring, and data stores, but none of them wins customers through those things.
- **Cognitive load limits stream-aligned teams.** Each additional tool a team must master takes attention from its business domain.
- **Tickets create queues.** Ticket-based provisioning reintroduces the handoffs that stream-aligned teams were created to eliminate.
- **Consistency has value.** Shared defaults for security, observability, and compliance make the whole estate safer and easier to operate.
- **Too much consistency stifles.** A mandatory platform that does not fit a team's needs forces workarounds or blocks valid choices.
- **Platforms tend to grow.** Without product discipline, a platform accumulates features nobody uses and becomes a burden of its own.

## Solution

Create a team whose product is the platform and whose customers are the internal teams.

- **Offer capabilities as self-service.** Teams should be able to create a service, a database, or a dashboard through an API, a command-line tool, a portal, or a configuration file, without filing a ticket. The *Team Topologies* term for this interaction is X-as-a-Service.
- **Run it as a product.** Have a product manager or owner, a roadmap, user research with consuming teams, documentation, release notes, and service level objectives for the platform itself.
- **Start with the thinnest viable platform.** *Team Topologies* emphasizes the smallest set of capabilities that meaningfully speeds teams up. Sometimes that is a wiki page describing a standard set of cloud services. Build more only when demand is clear.
- **Make the paved road attractive, not mandatory.** A [Golden Path](../golden-path/) that is clearly easier than the alternatives wins adoption on its merits.
- **Compose, do not reinvent.** Wrap cloud services and open source tools behind a consistent interface rather than building them from scratch. That keeps you away from the [Inner-Platform Effect](../inner-platform-effect/).

The participants are:

- **Platform team**: builds, runs, and evolves the platform.
- **Platform**: a curated set of self-service capabilities with clear interfaces and documentation.
- **Stream-aligned teams**: the platform's customers, who consume capabilities as services.
- **Underlying providers**: cloud services, open source tools, and other internal teams that the platform composes.

## Structure

```mermaid
flowchart TB
    subgraph Consumers
        S1[Booking team]
        S2[Search team]
        S3[Payments team]
    end
    subgraph Platform[Internal platform]
        API[Self-service API, CLI, portal]
        D[Deployment]
        DB[Managed databases]
        O[Observability]
        SEC[Secrets and identity]
    end
    PT[Platform team] -- builds and runs --> Platform
    S1 -- X-as-a-Service --> API
    S2 -- X-as-a-Service --> API
    S3 -- X-as-a-Service --> API
    API --> D
    API --> DB
    API --> O
    API --> SEC
    D --> C[(Cloud provider)]
    DB --> C
```

Stream-aligned teams interact with the platform through a single self-service surface. They do not talk to the platform team for routine work. Behind the surface, the platform composes cloud provider services and tools. The platform team talks to its customers about the roadmap, not about individual requests.

## Example

Self-service often looks like a typed specification that a team commits to its repository. The platform team owns the schema, the validation, and the controller that turns the spec into infrastructure. This TypeScript is the platform's library, published as an internal package. It validates a service definition, applies secure defaults, and submits it to the platform's provisioning API.

```typescript
// @acme/platform: owned by the platform team.
export type Tier = "critical" | "standard" | "experimental";

export interface ServiceSpec {
  name: string;
  owner: string; // owning team, used for routing alerts
  tier: Tier;
  runtime: { image: string; port: number; minReplicas?: number; maxReplicas?: number };
  database?: { engine: "postgres"; sizeGb: number };
  slo?: { availability: number; p99LatencyMs: number };
}

export interface ResolvedSpec extends Required<Omit<ServiceSpec, "database" | "slo">> {
  database?: ServiceSpec["database"] & { backups: "daily" | "hourly"; encrypted: true };
  slo: NonNullable<ServiceSpec["slo"]>;
  runtime: Required<ServiceSpec["runtime"]>;
}

export class SpecError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Invalid service spec:\n- ${problems.join("\n- ")}`);
    this.name = "SpecError";
  }
}

const TIER_DEFAULTS: Record<Tier, { minReplicas: number; availability: number; backups: "daily" | "hourly" }> = {
  critical: { minReplicas: 3, availability: 0.999, backups: "hourly" },
  standard: { minReplicas: 2, availability: 0.995, backups: "daily" },
  experimental: { minReplicas: 1, availability: 0.99, backups: "daily" },
};

export function defineService(spec: ServiceSpec): ResolvedSpec {
  const problems: string[] = [];
  if (!/^[a-z][a-z0-9-]{2,39}$/.test(spec.name)) problems.push("name must be 3-40 lowercase letters, digits, or hyphens");
  if (!spec.owner) problems.push("owner is required so alerts reach a team");
  if (!spec.runtime.image.includes("@sha256:")) problems.push("runtime.image must be pinned by digest");
  if (spec.database && spec.database.sizeGb > 500) problems.push("databases over 500 GB need a capacity review");
  if (problems.length > 0) throw new SpecError(problems);

  const defaults = TIER_DEFAULTS[spec.tier];
  const minReplicas = spec.runtime.minReplicas ?? defaults.minReplicas;
  return {
    name: spec.name,
    owner: spec.owner,
    tier: spec.tier,
    runtime: { ...spec.runtime, minReplicas, maxReplicas: spec.runtime.maxReplicas ?? minReplicas * 4 },
    database: spec.database && { ...spec.database, backups: defaults.backups, encrypted: true },
    slo: spec.slo ?? { availability: defaults.availability, p99LatencyMs: 500 },
  };
}

export async function deploy(spec: ResolvedSpec, token: string): Promise<{ url: string; dashboard: string }> {
  const response = await fetch("https://platform.internal.example.com/v1/services", {
    method: "PUT",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify(spec),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Platform rejected ${spec.name}: HTTP ${response.status}`);
  return (await response.json()) as { url: string; dashboard: string };
}
```

A stream-aligned team uses it with a few lines in its own repository. Its CI pipeline runs this file on every merge to the main branch:

```typescript
// booking-service/platform.ts: owned by the booking team.
import { defineService, deploy } from "@acme/platform";

const spec = defineService({
  name: "booking-api",
  owner: "team-booking",
  tier: "critical",
  runtime: { image: "registry.example.com/booking-api@sha256:4f9c2e7a1b", port: 8080 },
  database: { engine: "postgres", sizeGb: 50 },
});

const token = process.env.PLATFORM_TOKEN;
if (!token) throw new Error("PLATFORM_TOKEN is not set");

const { url, dashboard } = await deploy(spec, token);
console.log(`booking-api deployed at ${url}; metrics at ${dashboard}`);
```

The booking team never wrote a Terraform module, chose a backup schedule, or configured a dashboard. It got hourly backups and three replicas because it declared itself critical. When the next security advisory arrives, the platform team changes the defaults and the controller once, and every service picks up the change. The booking team's cognitive load went down, and nobody filed a ticket.

## When to use

- Several stream-aligned teams solve the same infrastructure problems separately and inconsistently.
- Stream-aligned teams spend a large share of their time on infrastructure rather than their business stream.
- Provisioning currently happens through tickets and queues that slow delivery.
- You need consistent security, compliance, or observability across many services, and want to provide it by default rather than by audit.
- The organization is large enough to fund a team whose customers are other teams, typically once there are several stream-aligned teams.

## When to not use

- You have one or two product teams. A shared document listing the chosen cloud services, or a small [Microservice Chassis](../microservice-chassis/) library, is a thinner and cheaper platform.
- You plan to staff the platform team by renaming an existing operations team that will keep working from tickets. That is a rebrand, not a platform.
- Nobody can act as a product owner for the platform. Without product thinking, the platform grows features nobody uses.
- You want to mandate one way of working for all teams regardless of fit. That breeds workarounds and resentment.
- The capability is specialized knowledge used by one or two streams, such as a recommendation model. That fits a [Complicated-Subsystem Team](../complicated-subsystem-team/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Reduces cognitive load on stream-aligned teams | Requires sustained investment in a team that does not ship customer features |
| Removes ticket queues through self-service | A poor platform becomes a bottleneck that every team depends on |
| Gives consistent security, compliance, and observability by default | Abstractions can hide details that teams occasionally need |
| Fixes cross-cutting problems once instead of in every team | Risk of building an inner platform that reinvents cloud services badly |
| Makes onboarding faster through standard paths | Teams with unusual needs may feel constrained |

The central tension is between standardization and autonomy. A platform succeeds when its standard path is so convenient that teams choose it, while still letting them step off the path when they have a real reason. Platforms that rely on mandates rather than usefulness tend to drift away from what their customers need. Measure adoption, satisfaction, and the time it takes a team to get a new service into production, and let those numbers drive the roadmap.

## Implementation notes

- **Talk to your customers.** Run regular interviews and a [Developer Experience Survey](../developer-experience-survey/) with consuming teams. Prioritize by their pain, not by technical interest.
- **Use your own platform.** [Dogfooding](../dogfooding/) is the fastest way to discover that a capability is awkward.
- **Treat documentation as part of the product.** A capability nobody can find or understand does not reduce cognitive load.
- **Publish service levels.** The platform is a dependency of everything. Give it service level objectives, status pages, and an on-call rotation like any production service.
- **Collaborate briefly, then serve.** When building a new capability, work closely with one or two stream-aligned teams for a limited time (the collaboration mode), then switch to X-as-a-Service once the interface is stable.
- **Prefer composition.** Wrap managed services and established tools instead of writing your own scheduler, database, or CI engine.
- **Distinguish from an enabling team.** A platform team builds a product that teams use continuously. An [Enabling Team](../enabling-team/) builds skills in other teams and then leaves. Some organizations have both, focused on the same technology.
- **Platforms can be layered.** A large platform may itself be built by several teams, some stream-aligned to platform capabilities, consuming a lower-level platform.

## Known uses

- *Team Topologies* (2019) defines the platform team as one of four fundamental team types, alongside stream-aligned, enabling, and complicated-subsystem teams.
- Evan Bottcher's 2018 article "What I Talk About When I Talk About Platforms" on martinfowler.com describes platforms as self-service APIs, tools, services, knowledge, and support arranged as a compelling internal product.
- The Cloud Native Computing Foundation (CNCF) TAG App Delivery published a Platforms White Paper describing the capabilities and attributes of internal platforms for cloud native computing.
- Backstage, open sourced by Spotify and now a CNCF project, is commonly used as a portal for internal developer platforms.

## Related patterns

- [Stream-Aligned Team](../stream-aligned-team/): the platform team's customer.
- [Enabling Team](../enabling-team/): builds capability in other teams through coaching rather than providing a product.
- [Complicated-Subsystem Team](../complicated-subsystem-team/): owns specialist components rather than generic infrastructure.
- [Golden Path](../golden-path/): the supported, recommended route through the platform.
- [Microservice Chassis](../microservice-chassis/): a shared library that can be one of the platform's first products.
- [Inner-Platform Effect](../inner-platform-effect/): the anti-pattern of rebuilding the underlying systems instead of composing them.
- [Developer Experience Survey](../developer-experience-survey/): a way to hear from the platform's customers.
- [Dogfooding](../dogfooding/): using the platform yourself to find its rough edges.

## References and further reading

- Matthew Skelton and Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- Evan Bottcher, "What I Talk About When I Talk About Platforms", martinfowler.com, 2018. <https://martinfowler.com/articles/talk-about-platforms.html>
- CNCF TAG App Delivery, "Platforms White Paper". <https://tag-app-delivery.cncf.io/whitepapers/platforms/>
- Martin Fowler, "Team Topologies", martinfowler.com, 2023. <https://martinfowler.com/bliki/TeamTopologies.html>
- Team Topologies, "Key Concepts". <https://teamtopologies.com/key-concepts>
- Nicole Forsgren, Jez Humble, and Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018. <https://itrevolution.com/product/accelerate/>
- Wikipedia, "Platform engineering". <https://en.wikipedia.org/wiki/Platform_engineering>
- Wikipedia, "Internal developer platform". <https://en.wikipedia.org/wiki/Internal_developer_platform>
