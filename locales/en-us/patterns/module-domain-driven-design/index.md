---
title: Module
slug: module-domain-driven-design
category: domain-driven-design
kind: pattern
summary: A named group of closely related domain concepts inside a bounded context, chosen so that its boundary tells part of the model's story and keeps coupling between groups low.
aliases:
  - Package
tags:
  - domain-driven-design
  - modularity
  - cohesion
  - code-organization
related:
  - bounded-context
  - ubiquitous-language
  - aggregate
  - module
  - modular-monolith
  - high-cohesion
  - low-coupling
  - acyclic-dependencies-principle
---

# Module

## Summary

In domain-driven design, a Module groups the parts of a model that belong together conceptually, such as the aggregates, value objects, and services of "invoicing", and gives that group a name from the ubiquitous language. Modules divide a single bounded context into chapters that a reader can understand one at a time. Their boundaries are part of the design, so they deserve the same care and refactoring as classes.

## Also known as

Package, after the Java construct that Eric Evans had in mind. In TypeScript the unit is usually a directory with an `index.ts` entry point, or a workspace package. This entry is about the DDD modeling pattern. The object-oriented [Module](../module/) entry covers the code-level idiom of hiding state and functions behind a small exported API, which began as a JavaScript closure trick; DDD modules usually use that mechanism, but their purpose is to divide a model by meaning.

## Intent

Tell the story of the model at a coarser grain than classes, so that people can understand a large model in pieces, and so that the code's physical structure follows the domain's conceptual structure, with high cohesion inside each module and low coupling between them.

## Problem

A billing context starts small, with one folder per technical role: `entities/`, `services/`, `repositories/`, `events/`. Two years later `entities/` holds sixty files. Invoices, credit notes, payment plans, dunning letters, tax rules, and price lists sit side by side in alphabetical order. A developer working on dunning opens five folders to follow one concept. Nothing in the layout says that dunning depends on invoicing but not the other way around, so someone imports a dunning helper into the invoice aggregate, and now the two cannot be understood or changed separately. When the team wants to split collections into its own service, nobody can tell where the seams are.

The domain experts never organized their thinking by "entities" and "services". They talk about invoicing, collections, and pricing. The code has lost the vocabulary they use for the big picture.

## Context and forces

- **Cognitive limits.** People can hold only a few concepts in mind at once. A model of hundreds of classes needs a higher-level structure.
- **The ubiquitous language has big words too.** Experts name areas of their work, and those names should appear in the code, as described in [Ubiquitous Language](../ubiquitous-language/).
- **Cohesion and coupling.** [Cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) is about things that change together staying together; [coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) is about how much one part needs to know of another. Good modules raise the first and lower the second.
- **Technical layering is also real.** Persistence code and domain code should stay apart, and that pressure pulls toward organizing by layer.
- **Boundaries harden.** Once a module boundary exists, imports and team habits build up around it. Renaming or splitting modules later is costly, so many teams never do it.
- **Tooling defaults.** Frameworks and generators often scaffold by technical type, which nudges teams the wrong way.

## Solution

Organize the domain layer of a bounded context into modules named after domain concepts. Choose module boundaries the way you choose class boundaries: around concepts that are cohesive, that change together, and that experts discuss together. Then make each module's interface deliberate:

- **Name modules from the ubiquitous language.** `invoicing`, `collections`, `pricing`, never `utils` or `models`.
- **Put an aggregate and everything it owns in the same module.** Splitting an [Aggregate](../aggregate/) across modules hides its consistency boundary.
- **Expose a small public surface.** Each module has an entry point that exports what other modules may use. Everything else is internal.
- **Keep dependencies one-way.** Arrange modules so that dependencies form a directed acyclic graph, following the [Acyclic Dependencies Principle](../acyclic-dependencies-principle/). If two modules need each other, the boundary is probably wrong, or a [Domain Event](../domain-event/) should replace the reverse call.
- **Layer inside modules, not across them.** Put the domain code of a concept in its module; infrastructure adapters can live in a parallel structure or in an `infrastructure` subfolder of the module, as long as the domain code does not depend on them.
- **Refactor modules as the model deepens.** Evans calls out that modules tend to freeze while classes evolve. Treat a misleading module name or boundary as a model problem and fix it.

The participants are the **modules** themselves, their **public interfaces**, the **dependencies** between them, and the **checks** (compiler settings, lint rules, architecture tests) that keep those dependencies honest.

A module is not a [Bounded Context](../bounded-context/). All modules in a bounded context share one model and one ubiquitous language; a term means the same thing in every module of the context. When a word starts to mean different things in different modules, you have found a bounded context boundary, not a module boundary.

## Structure

```mermaid
flowchart TB
    subgraph Billing["Billing bounded context"]
        Pricing["pricing<br/>PriceList, TaxRule"]
        Invoicing["invoicing<br/>Invoice, CreditNote"]
        Collections["collections<br/>PaymentPlan, DunningLetter"]
    end
    Invoicing --> Pricing
    Collections --> Invoicing
    Collections -.->|subscribes to InvoiceOverdue| Invoicing
```

The billing context contains three modules. `pricing` is the most stable and depends on nothing else. `invoicing` uses pricing to compute totals. `collections` depends on invoicing's public interface and reacts to its events, but invoicing knows nothing about collections. Each arrow passes only through a module's public entry point.

## Example

The file layout for the billing context, organized by domain concept:

```text
src/billing/
  pricing/
    index.ts            // public: PriceList, Money, TaxRule
    price-list.ts
    tax-rule.ts
  invoicing/
    index.ts            // public: Invoice, InvoiceId, InvoiceOverdue, InvoiceRepository
    invoice.ts
    invoice-number-sequence.ts   // internal
  collections/
    index.ts            // public: DunningPolicy, startDunning
    payment-plan.ts
    dunning-letter.ts
    dunning-policy.ts
```

The `invoicing` entry point exports only what other modules should use. Its internal number sequence is not exported.

```typescript
// src/billing/invoicing/index.ts
export { Invoice, type InvoiceId } from "./invoice.js";
export type { InvoiceOverdue } from "./invoice.js";
export type { InvoiceRepository } from "./invoice.js";

// src/billing/invoicing/invoice.ts
import { type Money, addMoney } from "../pricing/index.js";
import { nextInvoiceNumber } from "./invoice-number-sequence.js";

export type InvoiceId = string & { readonly __brand: "InvoiceId" };

export interface InvoiceOverdue {
  type: "InvoiceOverdue";
  invoiceId: InvoiceId;
  customerId: string;
  amountDue: Money;
  daysOverdue: number;
}

export interface InvoiceRepository {
  findOverdue(asOf: Date): Promise<Invoice[]>;
}

export class Invoice {
  private constructor(
    readonly id: InvoiceId,
    readonly number: string,
    readonly customerId: string,
    readonly dueDate: Date,
    private readonly lineTotals: readonly Money[],
  ) {}

  static issue(id: InvoiceId, customerId: string, dueDate: Date, lineTotals: Money[]): Invoice {
    if (lineTotals.length === 0) throw new Error("An invoice needs at least one line");
    return new Invoice(id, nextInvoiceNumber(dueDate), customerId, dueDate, lineTotals);
  }

  get total(): Money {
    return this.lineTotals.reduce(addMoney);
  }

  overdueEvent(asOf: Date): InvoiceOverdue | undefined {
    const days = Math.floor((asOf.getTime() - this.dueDate.getTime()) / 86_400_000);
    if (days <= 0) return undefined;
    return { type: "InvoiceOverdue", invoiceId: this.id, customerId: this.customerId, amountDue: this.total, daysOverdue: days };
  }
}
```

The `collections` module depends on invoicing's public interface, and nothing more. Its own rules (when to send which letter) stay inside it.

```typescript
// src/billing/collections/dunning-policy.ts
import type { InvoiceOverdue } from "../invoicing/index.js";

export type DunningStage = "friendly-reminder" | "formal-notice" | "final-demand";

export class DunningPolicy {
  constructor(private readonly thresholds = { formal: 14, final: 30 }) {}

  stageFor(event: InvoiceOverdue): DunningStage {
    if (event.daysOverdue >= this.thresholds.final) return "final-demand";
    if (event.daysOverdue >= this.thresholds.formal) return "formal-notice";
    return "friendly-reminder";
  }
}

// src/billing/collections/index.ts
export { DunningPolicy, type DunningStage } from "./dunning-policy.js";
```

Conventions decay unless something checks them. A short architecture test, run with the rest of the suite, fails when a module imports another module's internals or when a dependency points the wrong way.

```typescript
// test/architecture.test.ts
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import assert from "node:assert/strict";
import { test } from "node:test";

const root = "src/billing";
const allowed: Record<string, string[]> = {
  pricing: [],
  invoicing: ["pricing"],
  collections: ["invoicing", "pricing"],
};

function* sourceFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* sourceFiles(path);
    else if (path.endsWith(".ts")) yield path;
  }
}

test("billing modules respect their boundaries", () => {
  const violations: string[] = [];
  for (const file of sourceFiles(root)) {
    const owner = relative(root, file).split(sep)[0]!;
    const source = readFileSync(file, "utf8");
    for (const [, target] of source.matchAll(/from\s+["']\.\.\/([^"']+)["']/g)) {
      const [module, ...rest] = target!.split("/");
      if (!module || module === owner) continue;
      if (!allowed[owner]?.includes(module)) violations.push(`${file}: ${owner} may not depend on ${module}`);
      if (rest.join("/") !== "index.js") violations.push(`${file}: import ${module} through its index.js only`);
    }
  }
  assert.deepEqual(violations, []);
});
```

The test is deliberately simple: it handles relative imports one level up, which is how the modules reference each other. Teams with larger code bases usually reach for a dedicated tool instead.

## When to use

- A bounded context has grown beyond what one person can scan in a single folder listing, roughly a few dozen domain types.
- Domain experts already divide their work into named areas, and you want the code to mirror that vocabulary.
- You are preparing to split a system later and want the seams to be visible and enforced now, as in a [Modular Monolith](../modular-monolith/).
- Several developers or pairs work in the same context and keep colliding in the same files.
- You want new team members to find their way by concept rather than by technical type.

## When to not use

- In a small context with a handful of types. A single folder is clearer than three folders with two files each.
- As a substitute for a bounded context. If the same word means different things in two "modules", they need separate models, not separate folders.
- When the grouping would be purely technical (all repositories together, all DTOs together). That organizes by layer, which is a different concern from modeling.
- When you cannot yet name the concepts. Premature module boundaries based on guesses harden quickly; wait until the model has settled a little.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Large models become understandable in named pieces | Boundaries chosen too early are expensive to move |
| Code structure speaks the ubiquitous language | Cross-cutting changes touch several modules |
| Enforced public interfaces reduce accidental coupling | Needs tooling or tests to stay honest |
| Clear seams make later extraction into services easier | Can be mistaken for bounded contexts, blurring a more important boundary |
| Parallel work is easier when modules have owners | Extra entry-point files and import discipline |

The central tension is between stability and fidelity. A module structure is useful only if people trust it, which argues for keeping it stable. But the model deepens over time, and a module layout that reflected last year's understanding now misleads. Evans warns that modules are often treated as fixed while the classes inside them evolve freely. Treat module refactoring as normal model refactoring: small, frequent, and driven by insight, with checks in place so a rename does not silently break boundaries.

## Implementation notes

- **Module, bounded context, or service?** Modules divide one model. A [Bounded Context](../bounded-context/) is a boundary between models. A service is a deployment unit. A bounded context often contains several modules; a [Modular Monolith](../modular-monolith/) often contains several bounded contexts, each made of modules.
- **Package by feature, not by layer.** Grouping by domain concept is often called "package by feature". Within a module you can still separate domain, application, and infrastructure code.
- **Use the language's visibility features.** TypeScript has no package-private visibility, so rely on entry-point files, the `exports` field in `package.json` for workspace packages, and lint or architecture checks. Java has package-private visibility and the Java Platform Module System; .NET has `internal` and separate assemblies.
- **Mind the package principles.** Robert C. Martin's [Common Closure Principle](../common-closure-principle/) (group what changes together) and [Stable Dependencies Principle](../stable-dependencies-principle/) (depend toward stability) give concrete guidance on where to draw lines and which direction arrows should go.
- **Events for reverse dependencies.** When an upstream module must trigger something downstream, publish a [Domain Event](../domain-event/) that the downstream module subscribes to rather than importing downstream code.
- **Shared types.** Truly shared value types such as `Money` belong in the most stable module (here `pricing`) or in a small shared module that depends on nothing.

## Known uses

- Spring Modulith treats each direct subpackage of the application's main package as an application module, verifies that modules only use each other's public API, and documents the module structure.
- ArchUnit lets Java teams express module and layer dependency rules as unit tests.
- The Nx build system offers an `enforce-module-boundaries` lint rule, and dependency-cruiser validates import rules in JavaScript and TypeScript code bases.
- The Java Platform Module System, introduced in Java 9, lets a module declare which packages it exports and which modules it requires.

## Related patterns

- [Bounded Context](../bounded-context/): the larger boundary between models; modules subdivide one context.
- [Ubiquitous Language](../ubiquitous-language/): the source of module names.
- [Aggregate](../aggregate/): the unit that should never be split across modules.
- [Module](../module/): the code-level encapsulation idiom of the same name; DDD modules use it, but choose their boundaries by domain meaning.
- [Modular Monolith](../modular-monolith/): an architecture that applies modular boundaries at the scale of a whole application.
- [High Cohesion](../high-cohesion/) and [Low Coupling](../low-coupling/): the qualities that good module boundaries maximize and minimize.
- [Acyclic Dependencies Principle](../acyclic-dependencies-principle/): keeps the module dependency graph free of cycles.

## References and further reading

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, chapter 5, "A Model Expressed in Software", section "Modules (a.k.a. Packages)". <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Dog Ear Publishing, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 9, "Modules". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017. Covers the component cohesion and coupling principles. <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- David L. Parnas, "On the Criteria to Be Used in Decomposing Systems into Modules", *Communications of the ACM*, 15(12), 1972. <https://doi.org/10.1145/361598.361623>
- Spring Modulith reference documentation. <https://docs.spring.io/spring-modulith/reference/>
- Wikipedia, "Modular programming". <https://en.wikipedia.org/wiki/Modular_programming>
- Wikipedia, "Package principles". <https://en.wikipedia.org/wiki/Package_principles>
