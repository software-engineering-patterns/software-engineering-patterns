---
title: Service Template
slug: service-template
category: microservices
kind: pattern
summary: Start every new service by copying a maintained, working project skeleton that already contains the build, deployment, and operational setup your organization expects.
aliases:
  - Service Scaffold
  - Project Template
  - Starter Template
tags:
  - microservices
  - scaffolding
  - developer-experience
  - platform-engineering
related:
  - microservice-chassis
  - golden-path
  - convention-over-configuration
  - externalized-configuration
  - health-endpoint-monitoring
  - microservice-architecture
  - service-per-team
---

# Service Template

## Summary

A service template is a runnable example project that you copy to create a new service. It already includes the directory layout, build scripts, test setup, container definition, deployment pipeline, and a dependency on your [Microservice Chassis](../microservice-chassis/), so the new service builds, passes its pipeline, and deploys on day one. You replace the sample business logic with your own and keep everything else.

## Also known as

Service Scaffold, Project Template, Starter Template. Internal developer portals often present templates as the entry point to a "golden path".

## Intent

Remove the days of setup work that come before the first line of business logic in a new service, and make every new service start out consistent with the organization's current standards.

## Problem

A team at a logistics company needs a new Route Pricing service. Before they can write any pricing code, someone must create a repository, choose a directory layout, configure the TypeScript compiler and linter, set up unit and contract tests, write a Dockerfile, create a CI pipeline, register the service in the deployment system, add dashboards and alerts, and wire in logging, metrics, and health checks.

The engineer doing this usually copies the most recent service they worked on. That service has a stale base image, a lint rule everyone disabled, a hardcoded port, and a half-removed experiment with a different test runner. Those quirks get copied too. A month later, the new service fails a security scan for the base image and its alerts do not fire because the metric names differ from the dashboards.

Copying is the right instinct. Copying an arbitrary service is the problem. The organization has no single place that says "this is what a correct new service looks like today".

## Context and forces

- **Setup work is large and repetitive.** Most of it is the same for every service in a given language and runtime.
- **Standards change.** Base images, CI steps, and lint rules move over time, and new services should start on the latest version.
- **Teams need room to diverge.** Once a service exists, its team owns it and may change anything.
- **Copied code drifts.** Changes to the template do not flow automatically into services created from it.
- **A chassis cannot do everything.** Build files, pipelines, and repository layout are not things a runtime library can supply.
- **Several stacks may be supported.** A polyglot organization needs one template per supported stack, each with an owner.

## Solution

Maintain a small number of service templates, one per supported stack, as first-class products. Each template is a complete, runnable service with placeholder names and a minimal example endpoint. A generator copies the template, substitutes the service name, owner, and similar parameters, and often creates the repository and pipeline as well.

The participants are:

- **Template repository**: a working service in its own right, built and tested in CI so that it never rots. It contains placeholders such as `{{serviceName}}` in file contents and paths.
- **Generator**: a command-line tool or developer portal action that asks for parameters, validates them, renders the template, and (optionally) creates the repository, pipeline, and catalog entry.
- **Chassis dependency**: the template depends on the [Microservice Chassis](../microservice-chassis/) so that runtime concerns keep improving after the copy.
- **Template owner**: usually a platform team that keeps the template current and publishes changes.

The key distinction: a template is source code you copy once, so later changes to the template do not reach existing services. Anything you want to keep updating across the fleet belongs in the chassis, a shared CI configuration, or a base image, not in template files.

## Structure

```mermaid
flowchart LR
    dev[Developer] -->|name, owner, options| gen[Generator]
    tpl[(Template repository<br/>tested in CI)] --> gen
    gen --> repo[(New service repository)]
    gen --> ci[CI pipeline created]
    gen --> cat[Service catalog entry]
    repo -->|depends on| chassis[Microservice chassis package]
    repo -->|first deploy| env[Staging environment]
```

The developer supplies a few parameters. The generator reads the current template, renders it into a new repository, and registers the surrounding infrastructure. From then on, the new repository belongs to the team; the only ongoing link to the platform is through versioned dependencies such as the chassis.

## Example

The generator below renders a template directory into a new service. It validates the service name, substitutes placeholders in file paths and contents, refuses to overwrite an existing directory, and skips binary files.

```typescript
import { mkdir, readdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";

export interface TemplateParams {
  serviceName: string;   // kebab-case, for example "route-pricing"
  owningTeam: string;
  description: string;
  port: number;
}

const BINARY_EXTENSIONS = new Set([".png", ".jpg", ".ico", ".woff2"]);

export function validateParams(p: TemplateParams): string[] {
  const problems: string[] = [];
  if (!/^[a-z][a-z0-9-]{2,40}$/.test(p.serviceName)) problems.push("serviceName must be kebab-case, 3-41 chars");
  if (!/^[a-z][a-z0-9-]+$/.test(p.owningTeam)) problems.push("owningTeam must be a team slug");
  if (!Number.isInteger(p.port) || p.port < 1024 || p.port > 65535) problems.push("port must be 1024-65535");
  return problems;
}

function placeholders(p: TemplateParams): Record<string, string> {
  const pascal = p.serviceName.replace(/(^|-)([a-z])/g, (_m, _d, c: string) => c.toUpperCase());
  return {
    serviceName: p.serviceName,
    ServiceName: pascal,
    owningTeam: p.owningTeam,
    description: p.description,
    port: String(p.port),
  };
}

function render(text: string, values: Record<string, string>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (match, key: string) => {
    if (!(key in values)) throw new Error(`Unknown placeholder ${match}`);
    return values[key];
  });
}

async function copyTree(from: string, to: string, values: Record<string, string>): Promise<string[]> {
  const written: string[] = [];
  await mkdir(to, { recursive: true });
  for (const entry of await readdir(from, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const source = path.join(from, entry.name);
    const target = path.join(to, render(entry.name, values));
    if (entry.isDirectory()) {
      written.push(...(await copyTree(source, target, values)));
    } else if (BINARY_EXTENSIONS.has(path.extname(entry.name))) {
      await writeFile(target, await readFile(source));
      written.push(target);
    } else {
      await writeFile(target, render(await readFile(source, "utf8"), values));
      written.push(target);
    }
  }
  return written;
}

export async function generateService(templateDir: string, outputRoot: string, params: TemplateParams): Promise<string[]> {
  const problems = validateParams(params);
  if (problems.length > 0) throw new Error(`Invalid parameters: ${problems.join("; ")}`);

  const target = path.join(outputRoot, params.serviceName);
  const exists = await stat(target).then(() => true, () => false);
  if (exists) throw new Error(`${target} already exists; refusing to overwrite`);

  return copyTree(templateDir, target, placeholders(params));
}

// Usage: node generate.js route-pricing pricing-team "Prices delivery routes" 8080
const [serviceName, owningTeam, description, port] = process.argv.slice(2);
const files = await generateService("./templates/typescript-http", "./services", {
  serviceName,
  owningTeam,
  description,
  port: Number(port),
});
console.log(`Created ${files.length} files. Next: git init, push, and open the pipeline.`);
```

Inside the template, the entry point is a real service with placeholders. Because the template's own CI renders it with sample values and runs the tests, a broken template is caught before anyone copies it:

```typescript
// templates/typescript-http/src/main.ts
import { startService, env } from "@acme/service-chassis";

interface {{ServiceName}}Config { port: number }

await startService<{{ServiceName}}Config>({
  name: "{{serviceName}}",
  version: process.env.APP_VERSION ?? "dev",
  config: { port: env.int({{port}}) },
  routes: {
    // Replace this sample route with your own endpoints.
    "GET /hello": async () => ({ status: 200, body: { service: "{{serviceName}}", team: "{{owningTeam}}" } }),
  },
});
```

The template also carries a Dockerfile, a pipeline definition that calls the organization's shared CI steps, a catalog descriptor naming the owning team, and starter dashboards. None of that is TypeScript, but all of it is where the time savings come from.

## When to use

- Your organization creates new services regularly, say more than a few per quarter.
- New services should meet a baseline (security scanning, observability, ownership metadata) from their first commit.
- Setting up a new service currently takes days, or depends on one person who knows how.
- You already have, or are building, a [Microservice Chassis](../microservice-chassis/) and want new services to start on it.
- You want to steer teams toward a supported stack without forbidding alternatives, the idea behind a [Golden Path](../golden-path/).

## When to not use

- You create a new service once a year. Write a good checklist instead.
- Most of what you want to share needs to stay current across existing services. Put it in a chassis, shared pipeline, or base image; a template only helps at creation time.
- Nobody will own the template. An unmaintained template is worse than none, because it spreads outdated practices with an official stamp.
- Your services differ so much (stream processors, batch jobs, web APIs) that one template would be mostly deletions. Offer several narrow templates or none.
- The template is a vehicle for mandating a framework the teams have not agreed to. You will get forks and resentment.

## Trade-offs

| Pros | Cons |
| --- | --- |
| New services start in minutes with a working pipeline | Copied files drift from the template immediately after generation |
| Every new service starts on current standards | Template must be maintained and tested like a product |
| Encodes conventions so teams need not rediscover them | One template per stack multiplies the maintenance |
| Lowers the barrier to splitting out a new service | Can encourage creating services that should have been modules |
| Teams own the result and can change anything | Fixes to template files must be pushed to old services by hand |

The central tension is between a strong start and ongoing alignment. A template gives every new service a correct first day, and then lets go: from the moment of copying, the service and template evolve separately. That is a feature, since teams need ownership, but it means a template alone cannot keep a fleet consistent. Pair it with dependencies that can be upgraded (the chassis, shared CI steps, base images) and keep the copied part as thin as possible.

## Implementation notes

- **Test the template.** Render it with sample parameters in CI, build it, run its tests, and ideally deploy it to a sandbox. A template that only compiles on the platform team's laptops will be abandoned within months.
- **Minimize copied logic.** Prefer a one-line reference to shared CI steps over a 200-line pipeline file that will drift.
- **Validate parameters.** Service names become DNS names, package names, and metric prefixes; reject anything that breaks one of them.
- **Generate the surroundings too.** Creating the repository, pipeline, and catalog entry in the same action removes the most error-prone manual steps.
- **Offer updates, carefully.** Tools such as Cruft (built on Cookiecutter) can apply template changes to existing projects as patches. Treat this as a convenience, not as a guarantee of alignment.
- **Do not confuse it with the Gang of Four pattern.** A service template is a project skeleton. [Template Method](../template-method/) is an object-oriented pattern for varying steps of an algorithm and is unrelated.
- **Lean on [Convention over Configuration](../convention-over-configuration/).** The fewer files the template needs, the less there is to drift.

## Known uses

- Backstage, the developer portal originally built at Spotify, offers Software Templates that scaffold repositories and register them in its catalog. Spotify describes these as the start of its golden paths.
- Spring Initializr (start.spring.io) generates Spring Boot project skeletons with chosen dependencies.
- Cookiecutter and Yeoman are widely used general-purpose project generators that render template directories.

## Related patterns

- [Microservice Chassis](../microservice-chassis/): the dependency a template pulls in; the chassis stays upgradable while the template is copied once.
- [Golden Path](../golden-path/): the supported, paved route through tools and practices; templates are usually its entry point.
- [Convention over Configuration](../convention-over-configuration/): reduces how much a template must spell out.
- [Externalized Configuration](../externalized-configuration/): templates should wire configuration from the environment from day one.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): a working health endpoint is part of a good template's baseline.
- [Service per Team](../service-per-team/) and [Microservice Architecture](../microservice-architecture/): the organizational and architectural context that makes creating services frequent enough to template.

## References and further reading

- Chris Richardson, "Pattern: Service Template", microservices.io. <https://microservices.io/patterns/service-template.html>
- Chris Richardson, "Pattern: Microservice chassis", microservices.io. <https://microservices.io/patterns/microservice-chassis.html>
- Chris Richardson, *Microservices Patterns: With examples in Java*, Manning, 2018. <https://www.manning.com/books/microservices-patterns>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, 2nd edition, O'Reilly, 2021.
- ThoughtWorks, "Tailored service templates", Technology Radar. <https://www.thoughtworks.com/radar/techniques/tailored-service-templates>
- Spotify Engineering, "How We Use Golden Paths to Solve Fragmentation in Our Software Ecosystem", 2020. <https://engineering.atspotify.com/2020/08/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem>
- Backstage documentation, "Software Templates". <https://backstage.io/docs/features/software-templates/>
- Cookiecutter documentation. <https://cookiecutter.readthedocs.io/>
- Spring Initializr. <https://start.spring.io/>
