---
title: Golden Path
slug: golden-path
category: organizational
kind: pattern
summary: Offer an opinionated, well-supported, and optional route for common engineering tasks, so the easiest way to build something is also the recommended way.
aliases:
  - Paved road
  - Paved path
tags:
  - platform-engineering
  - developer-experience
  - standardization
  - self-service
related:
  - platform-team
  - service-template
  - microservice-chassis
  - convention-over-configuration
  - golden-hammer
  - enabling-team
  - deployment-pipeline
  - inner-source
---

# Golden Path

## Summary

A golden path is a recommended, supported, end-to-end way to do a common engineering task, such as creating a backend service, a website, or a data pipeline. It bundles a starting template, pre-wired tooling, documentation, and a team that stands behind it. Teams may leave the path when they have good reason, but staying on it is so much easier that most choose to.

## Also known as

Paved road (Netflix's term); paved path. Spotify's engineering blog popularized "Golden Path" in 2020, describing it as the "opinionated and supported" path to build something.

## Intent

Reduce the cost of starting and running software by making one well-trodden route cheap and reliable, without forbidding the alternatives, so that standardization comes from convenience rather than mandate.

## Problem

An online travel company has grown from 30 to 400 engineers in four years. Every team has made reasonable local choices. Today there are five web frameworks, three ways to deploy, four logging libraries, two metrics systems, and a dozen hand-rolled CI configurations. A new engineer needs three weeks to ship a first change, because each repository is set up differently and the setup knowledge lives in people's heads. Engineers call it "ask around until someone knows" development.

Security asks every team to patch a vulnerable dependency; it takes two months, because each stack patches differently. The observability team cannot build shared dashboards because services emit metrics in incompatible ways. When a team reorganizes, its services become orphans that nobody else knows how to operate.

Leadership's first instinct is a mandate: one framework, one deployment tool, no exceptions. That fails in a different way. The mandated stack does not fit the data team or the mobile team, the review board for exceptions becomes a bottleneck, and teams quietly work around it. What the company needs is a way to make the common choice the easy choice while leaving room for the cases it does not fit.

## Context and forces

- **Autonomy is valuable.** Teams that choose their own tools move fast and own their outcomes.
- **Fragmentation is expensive.** Every additional stack multiplies the cost of security patches, upgrades, onboarding, and operations.
- **Most needs are common.** The majority of new services need the same things: a build, a deployment pipeline, logging, metrics, health checks, and secrets.
- **Mandates breed workarounds.** A rule without a better path behind it is followed reluctantly and evaded quietly.
- **Some needs are special.** Machine learning, real-time systems, and experiments legitimately need different tools.
- **A path must be maintained.** Templates rot, versions age, and documentation drifts unless someone owns them.

## Solution

Pick the most common kinds of software your organization builds and, for each, define one supported path from "I need a new one" to "it is running in production and someone is on call". Make that path fast, documented, and owned, and make it the default without making it mandatory. In larger organizations, golden paths are usually the most visible part of an [internal developer platform](https://en.wikipedia.org/wiki/Internal_developer_platform).

A golden path typically includes:

- **A template or scaffolder** that creates a new repository with a working skeleton: build file, tests, Dockerfile, CI pipeline, logging and metrics libraries, health endpoint, and ownership metadata. This is the [Service Template](../service-template/) pattern, often built on a [Microservice Chassis](../microservice-chassis/) library.
- **A step-by-step tutorial** that walks an engineer through the path, explaining the choices.
- **Pre-wired infrastructure**: a [Deployment Pipeline](../deployment-pipeline/), environments, dashboards, and alerts that work on day one.
- **A support commitment**: a named team that maintains the path, answers questions, and ships upgrades.
- **Visible conventions**: [Convention over Configuration](../convention-over-configuration/) so that services on the path look alike and tools can rely on that.

The participants are:

- **Platform or enabling team**: owns the path, its templates, and its upgrades. Usually a [Platform Team](../platform-team/), sometimes with help from an [Enabling Team](../enabling-team/) for adoption.
- **Stream-aligned teams**: the users of the path. They choose to adopt it and give feedback on it.
- **Template and tooling**: the scaffolder, libraries, and pipeline definitions.
- **Developer portal or catalog**: where paths are discovered and where services record their owners and metadata, for example Backstage.
- **Off-path teams**: teams that deliberately diverge. They own the extra cost of their choice, and their needs inform the next version of the path.

What makes a path golden, rather than a mandated standard, is the deal it offers: if you stay on it, the platform team carries the upgrades, the security patches, and the support. If you leave it, you can, but you carry them yourself. The same deal keeps the path honest. If many teams leave it, that is a signal the path does not serve them.

A golden path is not a [Golden Hammer](../golden-hammer/). The golden hammer anti-pattern applies one familiar tool to every problem whether it fits or not. A golden path covers a defined, common case, says clearly what it is not for, and leaves the exit open.

## Structure

```mermaid
flowchart LR
    Need[Team needs a new backend service] --> Portal[Developer portal: choose a golden path]
    Portal --> Scaffold[Scaffolder creates repo from template]
    Scaffold --> Repo[Repo with build, tests, CI, observability, ownership]
    Repo --> Pipeline[Pre-wired deployment pipeline]
    Pipeline --> Prod[Running in production with dashboards and alerts]
    Platform[Platform team] -->|maintains and upgrades| Scaffold
    Platform -->|publishes| Portal
    Prod -->|conformance and feedback| Platform
    Need -.->|deliberate exception| OffPath[Off-path stack, team owns the cost]
    OffPath -.->|requirements| Platform
```

A team that needs a new service finds the relevant path in the developer portal and runs the scaffolder. It gets a repository that already builds, tests, deploys, and emits standard telemetry. The platform team maintains the template and pushes upgrades; a conformance check reports which services have drifted from the path. Teams that leave the path do so deliberately, and their reasons feed back into the path's next version.

## Example

The core artifact of a golden path is the template plus a way to keep services close to it over time. This TypeScript example defines a small template catalog, a scaffolder that renders a new service from a template, and a conformance check that compares existing services against the current path.

```typescript
import { mkdir, writeFile, readFile, access } from "node:fs/promises";
import { join, dirname } from "node:path";

export interface GoldenPath {
  id: string;
  version: string;
  description: string;
  notFor: string[];             // be explicit about what the path does not cover
  owners: string;               // team that supports the path
  files: Record<string, string>; // path -> template with {{placeholders}}
  conformance: ConformanceRule[];
}

export interface ConformanceRule {
  id: string;
  description: string;
  check: (repoDir: string) => Promise<boolean>;
}

export interface ServiceParams {
  name: string;
  owner: string;
  tier: "critical" | "standard";
}

const fileExists = (p: string) => access(p).then(() => true, () => false);

function render(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const value = values[key];
    if (value === undefined) throw new Error(`Template placeholder {{${key}}} has no value`);
    return value;
  });
}

export async function scaffold(path: GoldenPath, params: ServiceParams, targetDir: string): Promise<string[]> {
  if (!/^[a-z][a-z0-9-]{2,40}$/.test(params.name)) {
    throw new Error(`Service name "${params.name}" must be lowercase kebab-case`);
  }
  const values = { ...params, pathId: path.id, pathVersion: path.version };
  const written: string[] = [];
  for (const [relative, template] of Object.entries(path.files)) {
    const out = join(targetDir, relative);
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, render(template, values));
    written.push(relative);
  }
  return written;
}

export async function conformance(path: GoldenPath, repoDir: string) {
  const results = await Promise.all(
    path.conformance.map(async (rule) => ({ rule: rule.id, description: rule.description, passed: await rule.check(repoDir) })),
  );
  const manifest = await readFile(join(repoDir, "catalog-info.yaml"), "utf8").catch(() => "");
  const onVersion = manifest.match(/golden-path-version: "?([\d.]+)"?/)?.[1];
  return { results, onVersion: onVersion ?? "off-path", latest: path.version };
}
```

The platform team defines the backend service path once. The template files are abbreviated here; a real path carries a full build, test setup, and pipeline definition.

```typescript
const backendService: GoldenPath = {
  id: "backend-service-ts",
  version: "3.2.0",
  description: "HTTP service on Node.js with standard logging, metrics, health checks, and CI/CD",
  notFor: ["batch jobs (use data-pipeline)", "latency-critical streaming (talk to the platform team)"],
  owners: "team-developer-platform",
  files: {
    "catalog-info.yaml": [
      "apiVersion: backstage.io/v1alpha1",
      "kind: Component",
      "metadata:",
      "  name: {{name}}",
      "  annotations:",
      "    golden-path-id: {{pathId}}",
      '    golden-path-version: "{{pathVersion}}"',
      "spec:",
      "  type: service",
      "  lifecycle: production",
      "  owner: {{owner}}",
      "",
    ].join("\n"),
    "src/server.ts": [
      'import { createService } from "@travelco/service-chassis";',
      'const service = createService({ name: "{{name}}", tier: "{{tier}}" });',
      'service.get("/health/ready", () => ({ status: "ok" }));',
      "await service.listen();",
      "",
    ].join("\n"),
    ".ci/pipeline.yaml": "uses: travelco/pipelines/node-service@v3\nwith:\n  service: {{name}}\n  tier: {{tier}}\n",
  },
  conformance: [
    { id: "ownership", description: "Has catalog-info.yaml with an owner",
      check: async (dir) => (await readFile(join(dir, "catalog-info.yaml"), "utf8").catch(() => "")).includes("owner:") },
    { id: "shared-pipeline", description: "Uses the shared pipeline v3",
      check: async (dir) => (await readFile(join(dir, ".ci/pipeline.yaml"), "utf8").catch(() => "")).includes("node-service@v3") },
    { id: "chassis", description: "Depends on the service chassis",
      check: async (dir) => (await readFile(join(dir, "package.json"), "utf8").catch(() => "")).includes("@travelco/service-chassis") },
    { id: "health", description: "Exposes a readiness endpoint",
      check: async (dir) => (await fileExists(join(dir, "src/server.ts"))) &&
        (await readFile(join(dir, "src/server.ts"), "utf8")).includes("/health/ready") },
  ],
};
```

A product team creates a new service in one command, and the platform team runs the conformance check across all repositories every night:

```typescript
const created = await scaffold(backendService, { name: "fare-alerts", owner: "team-pricing", tier: "standard" }, "./fare-alerts");
console.log(`Created ${created.length} files. Next: open the Golden Path tutorial, step 2.`);

const report = await conformance(backendService, "./legacy-bookings");
console.log(report);
// {
//   results: [
//     { rule: "ownership", description: "Has catalog-info.yaml with an owner", passed: true },
//     { rule: "shared-pipeline", description: "Uses the shared pipeline v3", passed: false },
//     { rule: "chassis", description: "Depends on the service chassis", passed: true },
//     { rule: "health", description: "Exposes a readiness endpoint", passed: true },
//   ],
//   onVersion: "2.4.0",
//   latest: "3.2.0",
// }
```

The output is information, not enforcement. The legacy bookings service is on an older version of the path and has not moved to the v3 pipeline; the platform team can open a pull request to upgrade it, or ask why it has not moved. Notice too the `notFor` list: a golden path that says plainly where it stops is much more trustworthy than one that claims to fit everything.

## When to use

- Many teams repeatedly build the same kind of thing (HTTP services, web front ends, data pipelines).
- Fragmentation is visibly costing you: slow onboarding, slow security patching, inconsistent operations.
- You have, or can fund, a team to own the path and keep it current.
- You want consistency without a central approval board for technology choices.
- New engineers take weeks to ship their first change because every repository is set up differently.

## When to not use

- The organization is small enough that a shared wiki page and a couple of conversations keep everyone aligned. A full golden path program is overhead until fragmentation hurts.
- Nobody will maintain it. An unmaintained template is worse than none, because it spreads outdated versions and patterns to every new service.
- The work is genuinely diverse, with no common shape across teams (a research lab, a portfolio of unrelated acquisitions).
- You intend to make the path mandatory. Then you are designing a standard, and you should be honest about it, including an exception process.
- The "path" would encode one team's preferences rather than the needs of its users. Talk to the users first.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Fast start: a production-ready service in minutes rather than weeks | Requires a funded team to build and maintain the path |
| Consistency makes security patching, upgrades, and operations cheaper | Templates are copied once; services drift unless upgrades are pushed |
| Preserves autonomy; teams may leave the path | Off-path services still exist and still need care |
| Onboarding and moving between teams become easier | A path that lags behind teams' needs drives them away |
| Encodes good practice (observability, security, ownership) by default | Risk of the path becoming a disguised mandate or a golden hammer |

The central tension is between standardization and autonomy. Too little standardization, and the organization pays fragmentation costs everywhere. Too much, enforced by rules, and it pays in workarounds, resentment, and poor fit. The golden path resolves the tension with incentives: it makes the standard choice clearly cheaper, then measures adoption as a signal of whether the path is good. If teams are leaving the path, the right response is to improve the path, not to forbid leaving.

## Implementation notes

- **Treat the path as a product.** Interview users, measure time to first deploy, and publish a roadmap. The [Platform Team](../platform-team/) owning it should behave like a product team.
- **Start with one path.** Pick the most common kind of software and make its path excellent before adding more.
- **Solve drift.** Scaffolding is a one-time copy. Push upgrades as automated pull requests, keep shared logic in versioned libraries such as a [Microservice Chassis](../microservice-chassis/), and run conformance checks.
- **Be explicit about boundaries.** List what each path does not cover and whom to talk to instead.
- **Make leaving deliberate, not punitive.** A short note in the catalog explaining why a service is off-path is enough. Collect those reasons.
- **Accept contributions.** Run the templates as an [Inner Source](../inner-source/) project, so teams who need a small change can propose it instead of forking.
- **Measure outcomes.** Time from "new repo" to "first production deploy", the share of services on the latest version, and survey results tell you whether the path works.

## Known uses

- Spotify described its Golden Paths in 2020, with tutorials for backend, web, data, and machine learning work, and open-sourced Backstage, its developer portal, whose Software Templates feature implements scaffolding.
- Netflix engineers have long used the term "paved road" for the well-supported tools and practices their central teams provide, with teams free to go off-road.
- Backstage, now a Cloud Native Computing Foundation project, is used by many organizations as the portal and catalog for their golden paths.
- The CNCF Platforms white paper describes golden paths and templates as typical capabilities of an internal platform.

## Related patterns

- [Platform Team](../platform-team/): the team type that usually builds and maintains golden paths.
- [Service Template](../service-template/): the starting repository a golden path generates; the path adds tutorials, support, and upgrades around it.
- [Microservice Chassis](../microservice-chassis/): a shared library that keeps cross-cutting concerns upgradable after scaffolding.
- [Convention over Configuration](../convention-over-configuration/): the principle that makes services on the path look alike.
- [Golden Hammer](../golden-hammer/): the anti-pattern a golden path must avoid by staying optional and scoped.
- [Enabling Team](../enabling-team/): helps stream-aligned teams adopt the path and learn its practices.
- [Deployment Pipeline](../deployment-pipeline/): a core component pre-wired by most golden paths.
- [Inner Source](../inner-source/): lets users contribute improvements to the path's templates.

## References and further reading

- Gary Niemen, "How We Use Golden Paths to Solve Fragmentation in Our Software Ecosystem", Spotify Engineering, 2020. <https://engineering.atspotify.com/2020/08/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem>
- Backstage documentation, "Software Templates". <https://backstage.io/docs/features/software-templates/>
- Matthew Skelton and Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- CNCF TAG App Delivery, "CNCF Platforms White Paper". <https://tag-app-delivery.cncf.io/whitepapers/platforms/>
- Evan Bottcher, "What I Talk About When I Talk About Platforms", martinfowler.com, 2018. <https://martinfowler.com/articles/talk-about-platforms.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018. Covers the Service Template and Microservice Chassis patterns.
- Wikipedia, "Platform engineering". <https://en.wikipedia.org/wiki/Platform_engineering>
