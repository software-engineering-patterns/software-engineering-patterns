---
title: Registry
slug: registry
category: enterprise-application
kind: pattern
summary: A well-known object that other objects use to find common objects and services when passing them along explicitly is impractical.
aliases: []
tags:
  - poeaa
  - object-lookup
  - global-state
  - testing
related:
  - service-locator
  - singleton
  - dependency-injection
  - thread-local-storage
  - global-data
  - identity-map
  - separated-interface
  - service-registry
---

# Registry

## Summary

A Registry is a well-known place, reachable from anywhere, where code looks up shared objects and services: the clock, the tax table, the current tenant's configuration, the identity map for this request. It trades explicit parameter passing for convenience. Done carefully, with a narrow interface, an explicit scope, and a way to substitute contents in tests, it keeps deep code simple. Done carelessly, it is a global variable with a nicer name.

## Intent

Give objects a single, known way to find common collaborators that they cannot conveniently receive through their constructors or method parameters, while keeping that lookup replaceable and scoped.

## Problem

Picture an invoicing domain model. Deep inside, `InvoiceLine.taxCents()` needs the regional tax table, and `Invoice.issue()` needs the current time and the exchange rate service. Invoices are created by the web layer, by a nightly billing job, by a CSV import, and by an admin console. Some are rebuilt from the database by a mapper that knows nothing about tax.

If every collaborator travels by parameter, the tax table has to ride along through the controller, the service, the factory, the mapper, the invoice, and finally the line. Each layer carries it only to pass it on. Worse, objects reconstituted by persistence code have no natural place to receive it: the mapper would need the tax table too, purely so it can hand it to lines it builds.

So people reach for the shortcut: a module-level `const taxTable = loadTaxTable()` that every file imports. It works until the first test that needs a different tax rate, the first multi-tenant deployment where each tenant has its own table, or the first time two concurrent requests need different exchange rate snapshots. The global cannot vary by scope, and tests start leaking state into one another.

## Context and forces

- **Some collaborators are needed everywhere and deep down.** Clocks, configuration, reference data, and per-request context are classic examples.
- **Parameter threading is noisy.** Passing a value through five layers that do not use it obscures every signature along the way.
- **Some objects are not created by your code.** Objects rebuilt by an ORM or a deserializer cannot easily take constructor arguments.
- **Hidden dependencies hurt.** A class that silently reaches for a global is harder to understand, reuse, and test than one that declares what it needs.
- **Scope matters.** Some lookups are process-wide, some per request or per thread, some per user session.
- **Tests must substitute.** Any lookup that cannot be overridden in a test will eventually make a test slow or flaky.

## Solution

Create a Registry object with explicit, typed methods for each thing it holds, such as `Registry.clock()` and `Registry.taxTable()`, and make the registry itself reachable through a well-known static access point. Behind the static methods, delegate to a registry instance, so that the instance can be swapped as a whole: one for production, one for a test, one per request or tenant.

Fowler's description in *Patterns of Enterprise Application Architecture* (PoEAA) emphasizes three choices:

- **Interface.** Prefer explicit, named, typed methods over a generic `get("taxTable")`. The explicit methods document what the registry holds and let the compiler check callers.
- **Scope.** Decide whether the data is process-wide, thread-scoped (or, in JavaScript, scoped to an asynchronous context), or session-scoped. The access point hides that choice from callers.
- **Substitution.** Keep the data in an instance, not in static fields, so tests and special contexts can install a different instance.

The participants are:

- **Registry**: the well-known lookup with its typed accessors.
- **Registry instance**: the object holding the actual references for one scope.
- **Scope mechanism**: what picks the current instance, such as a process-wide default or a per-request context.
- **Clients**: code that asks the registry for what it needs.

Fowler is candid that a registry is a last resort: he recommends passing objects through parameters or reaching them through other objects first, and using a registry only when that is impractical. A [Service Locator](../service-locator/) is a registry specialized for services, usually keyed by interface; [Dependency Injection](../dependency-injection/) is the alternative that removes the lookup entirely.

## Structure

```mermaid
classDiagram
    class Registry {
        <<static access point>>
        +clock()$ Clock
        +taxTable()$ TaxTable
        +exchangeRates()$ ExchangeRates
        +install(instance)$
        +runScoped(instance, fn)$
    }
    class RegistryInstance {
        -clock: Clock
        -taxTable: TaxTable
        -exchangeRates: ExchangeRates
        +with(overrides) RegistryInstance
    }
    class Invoice
    class InvoiceLine
    Registry --> RegistryInstance : current scope
    Invoice ..> Registry : looks up clock
    InvoiceLine ..> Registry : looks up tax table
```

Clients call static accessors on `Registry`. Each accessor finds the current `RegistryInstance` (the one bound to the current request if there is one, otherwise the process default) and returns the requested object. Tests and request handlers install or scope a different instance without touching client code.

## Example

The example uses Node.js's `AsyncLocalStorage` to give each request its own registry scope, with a process-wide default underneath. The domain classes are plain TypeScript.

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

export interface Clock { now(): Date }
export interface TaxTable { rateFor(region: string, category: string): number }
export interface ExchangeRates { rate(from: string, to: string): number }

interface Services {
  readonly clock: Clock;
  readonly taxTable: TaxTable;
  readonly exchangeRates: ExchangeRates;
}

export class RegistryInstance {
  constructor(private readonly services: Services) {}

  get clock(): Clock { return this.services.clock; }
  get taxTable(): TaxTable { return this.services.taxTable; }
  get exchangeRates(): ExchangeRates { return this.services.exchangeRates; }

  with(overrides: Partial<Services>): RegistryInstance {
    return new RegistryInstance({ ...this.services, ...overrides });
  }
}

const scope = new AsyncLocalStorage<RegistryInstance>();
let processDefault: RegistryInstance | undefined;

export const Registry = {
  install(instance: RegistryInstance): void {
    processDefault = instance;
  },

  runScoped<T>(instance: RegistryInstance, fn: () => T): T {
    return scope.run(instance, fn);
  },

  current(): RegistryInstance {
    const instance = scope.getStore() ?? processDefault;
    if (!instance) throw new Error("Registry used before Registry.install() was called");
    return instance;
  },

  clock: (): Clock => Registry.current().clock,
  taxTable: (): TaxTable => Registry.current().taxTable,
  exchangeRates: (): ExchangeRates => Registry.current().exchangeRates,
};
```

Domain code asks for what it needs at the point of use. The tax table does not travel through every constructor:

```typescript
export class InvoiceLine {
  constructor(
    readonly description: string,
    readonly category: "standard" | "food" | "digital",
    readonly netCents: number,
  ) {}

  taxCents(region: string): number {
    return Math.round(this.netCents * Registry.taxTable().rateFor(region, this.category));
  }
}

export class Invoice {
  private issuedAt?: Date;

  constructor(readonly number: string, readonly region: string, readonly lines: readonly InvoiceLine[]) {}

  get totalCents(): number {
    return this.lines.reduce((sum, line) => sum + line.netCents + line.taxCents(this.region), 0);
  }

  issue(): void {
    if (this.issuedAt) throw new Error(`Invoice ${this.number} was already issued`);
    this.issuedAt = Registry.clock().now();
  }

  get issuedOn(): Date | undefined { return this.issuedAt; }
}
```

At startup the application installs the production registry. Per request, it can scope a variant, for example a tenant whose tax table differs:

```typescript
declare function loadTaxTable(tenant: string): TaxTable;
declare const liveRates: ExchangeRates;

const systemClock: Clock = { now: () => new Date() };
const production = new RegistryInstance({
  clock: systemClock,
  taxTable: loadTaxTable("default"),
  exchangeRates: liveRates,
});
Registry.install(production);

async function handleIssueInvoice(tenant: string, invoice: Invoice): Promise<number> {
  const tenantRegistry = production.with({ taxTable: loadTaxTable(tenant) });
  return Registry.runScoped(tenantRegistry, async () => {
    invoice.issue();
    return invoice.totalCents; // every lookup inside sees this tenant's table
  });
}
```

Tests run inside their own scope, so nothing leaks between them, even when they run concurrently:

```typescript
const fixedClock: Clock = { now: () => new Date("2026-03-01T09:00:00Z") };
const flatTax: TaxTable = { rateFor: () => 0.2 };

Registry.runScoped(production.with({ clock: fixedClock, taxTable: flatTax }), () => {
  const invoice = new Invoice("INV-7", "EU-DE", [new InvoiceLine("Kettle", "standard", 5_000)]);
  invoice.issue();
  console.assert(invoice.totalCents === 6_000);
  console.assert(invoice.issuedOn?.toISOString() === "2026-03-01T09:00:00.000Z");
});
```

Compare the [Dependency Injection](../dependency-injection/) version: `new InvoiceLine(description, category, netCents, taxTable)` and `invoice.issue(clock)`. That version is more explicit and needs no registry, and for application services you should prefer it. The registry earns its place where objects are built far from the code that knows the collaborators, as with lines rebuilt by a mapper.

## When to use

- Many objects, often deep in a domain model, need the same few collaborators (clock, reference data, configuration), and threading them through every constructor would touch dozens of signatures for no gain.
- Objects are created by code you do not control, such as an ORM or a deserializer, so constructor injection is awkward or impossible.
- You need per-request or per-tenant context (the current user, the tenant's settings, a request-scoped [Identity Map](../identity-map/)) available without passing a context parameter everywhere.
- You are working in legacy code full of globals and want a first step toward substitutability: route globals through a registry, then replace them with injection one by one.

## When to not use

- Your objects are created by a composition root or a dependency injection container. Inject the collaborators; a registry would only hide dependencies the container can already supply.
- In library code. A library that reaches into a global registry forces its own lifecycle and configuration on every application that uses it.
- When only one or two classes need the collaborator. Pass it in.
- As a bag for mutable shared state that many parts of the system write to. That is [Global Data](../global-data/) and [Shared Mutable State](../shared-mutable-state/) wearing a pattern name.
- When you need to discover network locations of service instances. That is a [Service Registry](../service-registry/), a different pattern with the same word in its name.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Removes parameters that exist only to be passed along | Dependencies become hidden; a class's signature no longer tells you what it needs |
| Works for objects created by frameworks, mappers, or deserializers | Code fails at run time, not compile time, when the registry is not initialized |
| A single place to swap implementations for tests or tenants | Easy to misuse as a dumping ground for global state |
| Scoping (process, request, tenant) is decided in one place | Scope mechanisms such as async context add overhead and can be lost across some callbacks |
| A practical stepping stone away from raw globals in legacy code | Reusing a class elsewhere means bringing the registry along |

The central tension is between convenience and explicitness. Parameters make every dependency visible but can turn signatures into noise; a registry removes that noise and hides the dependency along with it. Use the registry for a small number of ubiquitous, mostly read-only collaborators, give it explicit typed accessors, and keep its scope and substitution story clear. If the list of things in your registry keeps growing, that is a signal to move toward dependency injection.

## Implementation notes

- **Explicit accessors beat string keys.** `Registry.taxTable()` is discoverable and type-checked; `Registry.get("taxTable")` is neither.
- **Hold data in an instance.** Static fields cannot be swapped as a unit. A replaceable instance lets tests, tenants, and requests each see a consistent set.
- **Pick the scope deliberately.** Process-wide registries suit immutable reference data. Request-scoped data needs [Thread-Local Storage](../thread-local-storage/) in threaded runtimes or an async context mechanism such as `AsyncLocalStorage` in Node.js.
- **Fail loudly when uninitialized.** A clear error message beats a `TypeError` about `undefined` three calls later.
- **Prefer read-mostly contents.** A registry that hands out immutable or effectively immutable objects is far safer than one whose contents change while requests are running.
- **Avoid lazy creation surprises.** If an accessor creates its object on first use, it must be safe under concurrency and must not hide expensive I/O inside an innocent-looking call.
- **Do not let it become a [Singleton](../singleton/) graveyard.** A registry is often implemented with a singleton access point, but its value comes from being replaceable. If tests cannot swap the contents, you have lost the main benefit.
- **Plan an exit.** When a class's dependencies become stable and few, move them to constructor parameters and remove its registry calls.

## Known uses

- Python's standard `logging` module keeps a registry of named loggers: `logging.getLogger("billing")` returns the same logger object from anywhere in the process.
- Java's `java.sql.DriverManager` keeps a registry of loaded JDBC drivers and finds one that accepts a given connection URL.
- Browsers expose a `CustomElementRegistry` through `window.customElements`, where scripts register and look up custom element definitions by tag name.
- The Java Naming and Directory Interface (JNDI) served as the registry for data sources and enterprise components in Java EE application servers.
- The Prometheus client for Node.js (`prom-client`) provides a default metrics registry that collectors register with and that the metrics endpoint reads from.

## Related patterns

- [Service Locator](../service-locator/): a registry specialized for looking up service implementations, usually by interface; the same trade-offs, often more pronounced.
- [Singleton](../singleton/): often used to implement the registry's access point; a registry adds replaceable contents and scoping on top.
- [Dependency Injection](../dependency-injection/): the explicit alternative; prefer it wherever you control object creation.
- [Thread-Local Storage](../thread-local-storage/): the usual mechanism for thread-scoped or request-scoped registries.
- [Global Data](../global-data/): the smell a registry turns into when its contents are mutable and unscoped.
- [Identity Map](../identity-map/): typically reached through a request-scoped registry so all code in a unit of work shares one map.
- [Separated Interface](../separated-interface/): a registry is one way to find the implementation of a separated interface without importing it.
- [Service Registry](../service-registry/): a distributed-systems pattern for discovering service instances on the network, unrelated despite the similar name.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The original catalog entry, "Registry". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Registry", catalog summary on martinfowler.com. <https://martinfowler.com/eaaCatalog/registry.html>
- Martin Fowler, "Inversion of Control Containers and the Dependency Injection pattern", martinfowler.com, 2004. Compares service locators and dependency injection. <https://martinfowler.com/articles/injection.html>
- Mark Seemann, "Service Locator is an Anti-Pattern", ploeh blog, 2010. The strongest case against lookup-style access. <https://blog.ploeh.dk/2010/02/03/ServiceLocatorisanAnti-Pattern/>
- Mark Seemann and Steven van Deursen, *Dependency Injection Principles, Practices, and Patterns*, Manning, 2019.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. "Singleton", including its discussion of a registry of singletons.
- Node.js documentation, "Asynchronous context tracking" (`AsyncLocalStorage`). <https://nodejs.org/api/async_context.html>
- Python documentation, "logging: Logging facility for Python". <https://docs.python.org/3/library/logging.html>
- Wikipedia, "Service locator pattern". <https://en.wikipedia.org/wiki/Service_locator_pattern>
