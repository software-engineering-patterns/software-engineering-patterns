---
title: Circular Dependency
slug: circular-dependency
category: anti-patterns
kind: anti-pattern
summary: Two or more modules depend on each other, directly or through a chain, so none of them can be built, tested, reused, or understood alone.
aliases:
  - Cyclic Dependency
  - Dependency Cycle
tags:
  - coupling
  - modularity
  - architecture
  - build-systems
related:
  - acyclic-dependencies-principle
  - dependency-inversion-principle
  - separated-interface
  - observer
  - stable-dependencies-principle
  - layered-architecture
  - big-ball-of-mud
  - dependency-hell
---

# Circular Dependency

## Summary

A circular dependency exists when module A depends on module B and B, directly or through other modules, depends back on A. The modules in the cycle stop being separate units: you cannot compile, test, release, or reason about one without the others, so in practice they form one big module with misleading internal borders. In JavaScript and TypeScript, cycles also cause real runtime bugs, because the order in which modules initialize becomes significant and can leave imports undefined.

## Also known as

Cyclic Dependency, Dependency Cycle. When the members of a cycle are classes that call each other's methods, people also say they are [mutually recursive](https://en.wikipedia.org/wiki/Mutual_recursion). Robert C. Martin's [Acyclic Dependencies Principle](../acyclic-dependencies-principle/) is the rule this anti-pattern breaks: the dependency graph of packages should be a [directed acyclic graph](https://en.wikipedia.org/wiki/Directed_acyclic_graph). Do not confuse it with [Dependency Hell](../dependency-hell/), which is about conflicting third-party package versions rather than cycles among your own modules.

## Symptoms

- **Tools report it.** `madge --circular`, dependency-cruiser, the `import/no-cycle` ESLint rule, or your build system's graph view lists cycles. In large codebases the first run often finds dozens.
- **`undefined` at import time.** A value imported from another module is `undefined`, or you get "ReferenceError: Cannot access 'X' before initialization", and the error disappears or moves when someone reorders imports.
- **Tests that need half the codebase.** Testing a small module pulls in a long chain of imports that loops back on itself, so mocking one of them is not enough.
- **Packages that must be released together.** In a monorepo, publishing `billing` requires a new version of `customers`, which requires a new `billing`. Neither can move first.
- **Build ordering hacks.** Project references or build steps that must run twice, or a `types-only` file created to break a cycle the compiler refused.
- **"Just import it lazily" fixes.** `require()` inside a function body or a dynamic `import()` added solely to dodge a cycle.

## Causes

- **Two-way relationships in the domain.** Customers have orders, and orders have customers. Modeling both directions as module imports produces a cycle immediately.
- **Callbacks wired the direct way.** A low-level module needs to notify a high-level one, so it imports it, while the high-level module already imports the low-level one.
- **Utility modules that grow.** A `utils` or `common` module starts depending on domain modules because a helper needed a type, and every domain module already depends on `utils`.
- **Barrel files.** `index.ts` files that re-export everything make it easy to import `../orders` from inside `orders`' own dependencies without noticing.
- **Gradual erosion.** In a large system, a developer adds one convenient import without seeing that the reverse path exists five modules away. Lakos observed this kind of accidental cyclic physical dependency as a central problem of large C++ systems.
- **Misplaced responsibility.** A function lives in module A but is mostly about B's data, so B's callers import A, and A imports B. This is [Feature Envy](../feature-envy/) at module scale.

## Consequences

- **The cycle is the unit.** Every module in a cycle must be understood, compiled, and tested with the others. Martin describes the effect: the cycle forms a single large component, and a change to any member can affect all of them.
- **Initialization-order bugs.** ECMAScript modules evaluate dependencies before dependents. In a cycle that cannot work for everyone, so one module runs first and sees the other's exports uninitialized. Whether it fails depends on which module the application imported first.
- **Reuse is impossible.** You cannot extract `pricing` into a library if it depends on `orders`, which depends on `pricing`.
- **Slow and fragile builds.** Incremental compilers and build caches lose effectiveness when a change to one module invalidates every module in its cycle.
- **Memory leaks in some runtimes.** At the object level, cycles of references defeat pure [reference counting](https://en.wikipedia.org/wiki/Reference_counting) collectors. JavaScript engines use tracing collectors and handle this, but caches and event listeners that link objects both ways still keep each other alive.
- **Erosion accelerates.** Once a cycle exists, adding another edge inside it costs nothing, so cycles grow until large parts of the system are one tangle, a path toward a [Big Ball of Mud](../big-ball-of-mud/).

## Example

An invoicing service with two modules. `customers.ts` needs a customer's outstanding balance, which it computes from open invoices. `invoices.ts` needs customer payment terms to compute due dates and defines a default invoice for walk-in sales.

```typescript
// customers.ts
import { Invoice, openInvoicesFor } from "./invoices.js";

export class Customer {
  constructor(readonly id: string, readonly name: string, readonly paymentTermsDays: number, readonly creditLimitCents: number) {}

  outstandingCents(all: readonly Invoice[]): number {
    return openInvoicesFor(this.id, all).reduce((sum, inv) => sum + inv.amountCents, 0);
  }

  canBuy(amountCents: number, all: readonly Invoice[]): boolean {
    return this.outstandingCents(all) + amountCents <= this.creditLimitCents;
  }
}

export const WALK_IN = new Customer("walk-in", "Walk-in customer", 0, 0);
```

```typescript
// invoices.ts
import { Customer, WALK_IN } from "./customers.js";

export class Invoice {
  constructor(readonly id: string, readonly customer: Customer, readonly amountCents: number, readonly issuedOn: Date, public paid = false) {}

  get dueOn(): Date {
    const due = new Date(this.issuedOn);
    due.setUTCDate(due.getUTCDate() + this.customer.paymentTermsDays);
    return due;
  }
}

export function openInvoicesFor(customerId: string, all: readonly Invoice[]): Invoice[] {
  return all.filter((inv) => inv.customer.id === customerId && !inv.paid);
}

// Evaluated at module load.
export const CASH_SALE_TEMPLATE = new Invoice("template", WALK_IN, 0, new Date(0), true);
```

```typescript
// main.ts
import { Customer } from "./customers.js"; // customers.ts imports invoices.ts, which evaluates first
// ReferenceError: Cannot access 'WALK_IN' before initialization
```

The order of evaluation decides everything. If the application imports `invoices.ts` first, `invoices.ts` waits for `customers.ts` to finish, `WALK_IN` exists, and all is well. If it imports `customers.ts` first, the loader starts `invoices.ts` before `customers.ts` has run, `WALK_IN` is still in its temporal dead zone, and the application crashes at startup. A harmless-looking change to import order in `main.ts`, or a new test that imports `customers.ts` directly, flips between the two. Bundlers and CommonJS show the same class of bug, sometimes as a silent `undefined` instead of an error. Beyond the crash, the design problem remains: you cannot test credit checks without loading invoices, or invoice due dates without loading customers.

## Refactored solution

Break every cycle by deciding which way the dependency should point and reversing or removing the edges that point the other way. There are three standard moves:

1. **Invert one edge with an interface.** The module that should be more stable declares the interface it needs; the other module implements it. This is the [Dependency Inversion Principle](../dependency-inversion-principle/), and the interface's placement is [Separated Interface](../separated-interface/).
2. **Extract the shared part.** If both modules need the same concept, move it into a third module that both depend on.
3. **Replace a call-back edge with events.** If the lower-level module only needs to notify the higher one, publish an event and let the higher module subscribe, as in [Observer](../observer/).

Here, `customers` is the more stable concept. It should not know what an invoice is; it only needs "how much does this customer owe?".

```typescript
// customers.ts: depends on nothing in this service.
export interface BalanceSource {
  outstandingCents(customerId: string): number;
}

export class Customer {
  constructor(readonly id: string, readonly name: string, readonly paymentTermsDays: number, readonly creditLimitCents: number) {}

  canBuy(amountCents: number, balances: BalanceSource): boolean {
    return balances.outstandingCents(this.id) + amountCents <= this.creditLimitCents;
  }
}

export const WALK_IN = new Customer("walk-in", "Walk-in customer", 0, 0);
```

```typescript
// invoices.ts: depends on customers, never the reverse.
import { type BalanceSource, Customer, WALK_IN } from "./customers.js";

export class Invoice {
  constructor(readonly id: string, readonly customer: Customer, readonly amountCents: number, readonly issuedOn: Date, public paid = false) {}

  get dueOn(): Date {
    const due = new Date(this.issuedOn);
    due.setUTCDate(due.getUTCDate() + this.customer.paymentTermsDays);
    return due;
  }
}

export class InvoiceLedger implements BalanceSource {
  constructor(private readonly invoices: readonly Invoice[]) {}
  outstandingCents(customerId: string): number {
    return this.invoices
      .filter((inv) => inv.customer.id === customerId && !inv.paid)
      .reduce((sum, inv) => sum + inv.amountCents, 0);
  }
}

export const CASH_SALE_TEMPLATE = new Invoice("template", WALK_IN, 0, new Date(0), true);
```

```typescript
// main.ts: the composition root wires the two together.
import { Customer } from "./customers.js";
import { Invoice, InvoiceLedger } from "./invoices.js";

const acme = new Customer("c-17", "Acme Bakery", 30, 500_000);
const ledger = new InvoiceLedger([
  new Invoice("inv-1", acme, 320_000, new Date("2026-11-02")),
  new Invoice("inv-2", acme, 90_000, new Date("2026-11-20"), true),
]);
console.log(acme.canBuy(150_000, ledger)); // true: 320,000 + 150,000 <= 500,000
console.log(acme.canBuy(200_000, ledger)); // false
```

The graph is now `main` to `invoices` to `customers`, with no path back. Import order no longer matters. `Customer` can be tested with a one-line fake `BalanceSource`. If a future reporting module needs customer balances, it depends on `BalanceSource`, not on invoices.

Keep it that way with tooling. Add `import/no-cycle` to ESLint, or run `madge --circular src` or dependency-cruiser in CI (continuous integration) so a new cycle fails the build. In a monorepo, declare allowed dependency directions between packages (several monorepo tools support module boundary rules) so the graph stays layered. For an existing codebase with many cycles, record the current cycles as a baseline, fail only on new ones, and remove old ones as you touch them. Finding cycles is a graph problem: the cycles are the [strongly connected components](https://en.wikipedia.org/wiki/Strongly_connected_component) of the module graph, which Tarjan's algorithm finds in linear time.

## When to use

Cycles are acceptable in a few narrow places:

- **Inside a single cohesive module.** Classes in the same file or small package that model a two-way domain relationship (a tree node and its children, an order and its lines) can reference each other. The Acyclic Dependencies Principle is about the graph between modules and packages, not every class.
- **Mutually recursive functions.** Parsers and interpreters often have `parseExpression` calling `parseTerm` calling `parseExpression`. Keep them in one module.
- **Type-only imports.** `import type` edges are erased at compile time and cannot cause initialization bugs. They still couple the modules conceptually, so treat them as a smaller problem, not a free pass.
- **Generated code** such as ORM (object-relational mapping) entities generated from a schema with two-way relations, as long as nothing hand-written participates in the cycle.

## When to not use

- **Between packages, libraries, or deployable units.** Cycles here prevent independent versioning and release, which defeats the point of separating them.
- **Across architectural layers.** If the domain layer imports from the web layer, the [Layered Architecture](../layered-architecture/) has quietly collapsed.
- **When any module in the cycle runs code at load time.** Top-level constants, registrations, and decorators make initialization order matter, and cycles make it unpredictable.
- **When the cycle passes through a shared `utils` or `common` module.** Those modules should be leaves that depend on nothing in your domain.
- **When teams own different members of the cycle.** Every change then needs coordination across teams, which is the cost modularity was supposed to remove.

## Related patterns

- [Acyclic Dependencies Principle](../acyclic-dependencies-principle/): the principle this anti-pattern violates; the graph of components must have no cycles.
- [Dependency Inversion Principle](../dependency-inversion-principle/): the main technique for reversing one edge of a cycle.
- [Separated Interface](../separated-interface/): puts an interface in the client's module and the implementation elsewhere, which is how the inversion is arranged physically.
- [Observer](../observer/): replaces a call-back dependency with a subscription, removing the reverse edge.
- [Stable Dependencies Principle](../stable-dependencies-principle/): tells you which direction the remaining edge should point, toward the more stable module.
- [Layered Architecture](../layered-architecture/): a structure that forbids upward dependencies, and so forbids most cycles by construction.
- [Big Ball of Mud](../big-ball-of-mud/): where unchecked cycles lead, as more of the system collapses into one tangle.
- [Dependency Hell](../dependency-hell/): a different dependency problem, about incompatible versions of external packages rather than cycles.

## References and further reading

- John Lakos, *Large-Scale C++ Software Design*, Addison-Wesley, 1996. Levelization and the costs of cyclic physical dependencies. <https://www.informit.com/store/large-scale-c-plus-plus-software-design-9780201633627>
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. The Acyclic Dependencies Principle and techniques for breaking cycles.
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017. Component principles, including acyclic dependencies.
- Hayden Melton and Ewan Tempero, "An empirical study of cycles among classes in Java", *Empirical Software Engineering* 12(4), 2007. Finds cycles widespread in real Java codebases. <https://doi.org/10.1007/s10664-006-9033-1>
- Robert Tarjan, "Depth-First Search and Linear Graph Algorithms", *SIAM Journal on Computing*, 1972. The classic algorithm for finding strongly connected components.
- Node.js documentation, "Modules: CommonJS modules", including the section on cycles. <https://nodejs.org/api/modules.html>
- eslint-plugin-import, "import/no-cycle" rule documentation. <https://github.com/import-js/eslint-plugin-import/blob/main/docs/rules/no-cycle.md>
- Madge, a tool for visualizing module graphs and finding circular dependencies. <https://github.com/pahen/madge>
- Wikipedia, "Circular dependency". <https://en.wikipedia.org/wiki/Circular_dependency>
- Wikipedia, "Acyclic dependencies principle". <https://en.wikipedia.org/wiki/Acyclic_dependencies_principle>
