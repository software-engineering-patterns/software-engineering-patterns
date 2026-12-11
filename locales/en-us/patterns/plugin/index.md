---
title: Plugin
slug: plugin
category: object-oriented-design
kind: pattern
summary: Choose which implementation of an interface the application uses from configuration at startup, rather than hard-coding the choice in the code that compiles against the interface.
aliases:
  - Plug-in
tags:
  - poeaa
  - configuration
  - extensibility
  - dependency-management
related:
  - separated-interface
  - service-locator
  - dependency-injection
  - component-configurator
  - microkernel-architecture
  - strategy
  - service-stub
  - registry
---

# Plugin

## Summary

Plugin links an implementation to an interface during configuration rather than during compilation. Code depends only on an interface (a [Separated Interface](../separated-interface/)); a small factory reads configuration at startup, loads the implementation named there, and hands it out. The same build can then use a real tax engine in production, a stub in tests, and a regional engine in another country, without anyone editing the code that calculates invoices. The same idea, scaled up, is how editors, build tools, and browsers let third parties add features.

## Also known as

Plug-in. In larger systems the same mechanism is called an extension, add-on, or module, and the overall design a "plugin architecture".

## Intent

Link classes during configuration rather than compilation, so that the implementation behind an interface can vary by environment, deployment, or customer without changing or rebuilding the code that uses it. The first clause is Martin Fowler's one-line description in *Patterns of Enterprise Application Architecture* (PoEAA).

## Problem

Consider an invoicing service for a software company that sells in the United States, the European Union, and Canada. Invoices need sales tax or VAT (value-added tax). In production the service calls a commercial tax engine. Developers do not have credentials for that engine on their laptops. The test suite needs predictable tax amounts. The Canadian subsidiary uses a different tax provider entirely, required by its accountants.

The first attempt puts the choice in code:

```typescript
const tax =
  process.env.NODE_ENV === "test" ? new FixedRateTax(0.1)
  : process.env.REGION === "ca" ? new CanadianTaxProvider(process.env.CA_TAX_KEY!)
  : new CommercialTaxEngine(process.env.TAX_ENGINE_URL!, process.env.TAX_ENGINE_KEY!);
```

That conditional soon appears in the invoice service, the quote generator, and the refund calculator. The production bundle imports the test stub and every provider's SDK, whether used or not. Adding a fourth provider for Australia means editing and redeploying all three services. And every service now depends at compile time on every implementation, which is precisely the coupling the interface was supposed to remove.

The code that uses tax calculation should know the interface and nothing else. Someone has to pick the implementation, but that someone should be the deployment, not the invoice logic.

## Context and forces

- **Code should depend on abstractions.** Business logic that imports a specific provider is hard to test and hard to change, as the [Dependency Inversion Principle](../dependency-inversion-principle/) says.
- **Different environments need different implementations.** Production, staging, local development, tests, and regions rarely agree.
- **Implementations have heavy or private dependencies.** SDKs, credentials, and native libraries should only be loaded where they are used.
- **Configuration changes faster than code.** Switching providers should be a deployment setting, not a pull request.
- **Third parties may supply implementations.** Partners, customers, or other teams may want to provide their own without access to your source.
- **[Late binding](https://en.wikipedia.org/wiki/Late_binding) loses compile-time checks.** If the implementation is named in a file, the compiler cannot verify it exists or matches the interface.

## Solution

Define the interface in a place that does not depend on any implementation. Write each implementation in its own module. Create a plugin factory that, at startup, reads a configuration entry for the interface, loads the named implementation, checks that it satisfies the interface, and returns an instance. All code that needs the service asks the factory (or receives the instance from whoever asked the factory) and never names a concrete class.

The participants are:

- **Separated interface**: the contract, such as `TaxCalculator`, defined in a package that implementations depend on and not the reverse.
- **Plugin implementations**: modules that implement the interface, each possibly with its own dependencies.
- **Configuration**: a file, environment variable, or service that maps the interface to an implementation for this environment.
- **Plugin factory**: reads the configuration, loads and validates the implementation, and constructs it. Fowler notes that it is usually a single, reusable mechanism shared by many interfaces.
- **Clients**: code that uses the interface and is unaware of which implementation it got.

The binding happens once, at configuration time, which in practice means startup. That distinguishes Plugin from [Component Configurator](../component-configurator/), which manages components that come and go while the process runs, and from [Strategy](../strategy/), where the code itself chooses among variants it already knows.

## Structure

```mermaid
classDiagram
    class TaxCalculator {
        <<interface>>
        +calculate(invoice) Promise~TaxResult~
    }
    class CommercialTaxEngine
    class CanadianTaxProvider
    class FixedRateTax
    class PluginFactory {
        +get(key) Promise~T~
    }
    class PluginConfig {
        tax: module path and options
    }
    class InvoiceService {
        +issue(draft) Promise~Invoice~
    }
    TaxCalculator <|.. CommercialTaxEngine
    TaxCalculator <|.. CanadianTaxProvider
    TaxCalculator <|.. FixedRateTax
    PluginFactory ..> PluginConfig : reads
    PluginFactory ..> TaxCalculator : loads implementation of
    InvoiceService --> TaxCalculator : uses
```

`InvoiceService` points only at the `TaxCalculator` interface. The plugin factory reads the configuration for the current environment, imports the module it names, and returns an instance typed as `TaxCalculator`. None of the three implementations is referenced from the invoice code, so each deployment loads exactly one of them.

## Example

The separated interface lives in its own small module. Implementations import it; it imports nothing from them.

```typescript
// tax/tax-calculator.ts
export interface InvoiceLine {
  sku: string;
  description: string;
  amountCents: number;
  taxCode: string; // for example "SAAS" or "PROFESSIONAL_SERVICES"
}

export interface TaxableInvoice {
  customerCountry: string;
  customerRegion?: string;
  customerTaxId?: string;
  lines: readonly InvoiceLine[];
}

export interface TaxResult {
  totalTaxCents: number;
  lines: readonly { sku: string; rate: number; taxCents: number }[];
}

export interface TaxCalculator {
  calculate(invoice: TaxableInvoice): Promise<TaxResult>;
}

/** Every tax plugin module default-exports a factory with this shape. */
export type TaxPluginFactory = (options: Record<string, string>) => TaxCalculator;
```

Two implementations, each in its own module. The test plugin is trivial; the production one wraps an HTTP API and owns its credentials.

```typescript
// tax/plugins/fixed-rate.ts
import type { TaxPluginFactory } from "../tax-calculator.js";

const create: TaxPluginFactory = (options) => {
  const rate = Number(options.rate ?? "0.1");
  return {
    async calculate(invoice) {
      const lines = invoice.lines.map((l) => ({ sku: l.sku, rate, taxCents: Math.round(l.amountCents * rate) }));
      return { totalTaxCents: lines.reduce((sum, l) => sum + l.taxCents, 0), lines };
    },
  };
};
export default create;
```

```typescript
// tax/plugins/commercial-engine.ts
import type { TaxPluginFactory, TaxResult } from "../tax-calculator.js";

const create: TaxPluginFactory = ({ baseUrl, apiKeyEnv }) => {
  const apiKey = process.env[apiKeyEnv ?? ""];
  if (!baseUrl || !apiKey) throw new Error("commercial-engine plugin needs baseUrl and an API key");

  return {
    async calculate(invoice) {
      const response = await fetch(new URL("/v1/calculations", baseUrl), {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify(invoice),
        signal: AbortSignal.timeout(3_000),
      });
      if (!response.ok) throw new Error(`tax engine returned ${response.status}`);
      return (await response.json()) as TaxResult;
    },
  };
};
export default create;
```

The plugin factory is generic: it knows how to read configuration, import a module, validate it, and cache the instance. It knows nothing about tax.

```typescript
// plugins/plugin-factory.ts
import { readFile } from "node:fs/promises";

interface PluginEntry { module: string; options?: Record<string, string> }
type PluginConfig = Record<string, PluginEntry>;

export class PluginFactory {
  private readonly instances = new Map<string, Promise<unknown>>();

  private constructor(private readonly config: PluginConfig) {}

  static async fromFile(path: string): Promise<PluginFactory> {
    return new PluginFactory(JSON.parse(await readFile(path, "utf8")) as PluginConfig);
  }

  get<T>(key: string, isValid: (candidate: unknown) => candidate is T): Promise<T> {
    let instance = this.instances.get(key);
    if (!instance) {
      instance = this.load(key, isValid);
      this.instances.set(key, instance);
    }
    return instance as Promise<T>;
  }

  private async load<T>(key: string, isValid: (candidate: unknown) => candidate is T): Promise<T> {
    const entry = this.config[key];
    if (!entry) throw new Error(`No plugin configured for "${key}"`);

    const mod = (await import(entry.module)) as { default?: unknown };
    if (typeof mod.default !== "function") {
      throw new Error(`Plugin module ${entry.module} must default-export a factory function`);
    }
    const instance: unknown = mod.default(entry.options ?? {});
    if (!isValid(instance)) {
      throw new Error(`Plugin ${entry.module} does not implement the "${key}" interface`);
    }
    return instance;
  }
}
```

Each environment has its own configuration file, selected by the deployment. Production uses the commercial engine; tests use the fixed rate.

```json
{
  "tax": {
    "module": "./tax/plugins/commercial-engine.js",
    "options": { "baseUrl": "https://tax-engine.example.com", "apiKeyEnv": "TAX_ENGINE_KEY" }
  }
}
```

Startup asks the factory once and passes the result to the services that need it. The invoice service is an ordinary class that receives a `TaxCalculator` in its constructor:

```typescript
// main.ts
import type { TaxCalculator, TaxableInvoice } from "./tax/tax-calculator.js";
import { PluginFactory } from "./plugins/plugin-factory.js";

const isTaxCalculator = (c: unknown): c is TaxCalculator =>
  typeof c === "object" && c !== null && typeof (c as TaxCalculator).calculate === "function";

class InvoiceService {
  constructor(private readonly tax: TaxCalculator) {}

  async issue(draft: TaxableInvoice & { customerId: string }) {
    const subtotal = draft.lines.reduce((sum, l) => sum + l.amountCents, 0);
    const tax = await this.tax.calculate(draft);
    return { customerId: draft.customerId, subtotalCents: subtotal, taxCents: tax.totalTaxCents, totalCents: subtotal + tax.totalTaxCents };
  }
}

const plugins = await PluginFactory.fromFile(process.env.PLUGIN_CONFIG ?? "./config/plugins.production.json");
const invoices = new InvoiceService(await plugins.get("tax", isTaxCalculator));

const invoice = await invoices.issue({
  customerId: "cus_311",
  customerCountry: "US",
  customerRegion: "WA",
  lines: [{ sku: "PLAN-TEAM", description: "Team plan, annual", amountCents: 120_000, taxCode: "SAAS" }],
});
console.log(invoice.totalCents);
```

Adding the Australian provider is now a new module plus a configuration file for that deployment. The invoice service, the quote generator, and the refund calculator do not change, and the production bundle in the United States never loads the Australian SDK.

## When to use

- The implementation behind an interface depends on the environment: production, staging, local development, tests, or region.
- Implementations pull in heavy, licensed, or platform-specific dependencies that should only load where needed.
- Operators should be able to switch implementations through configuration, without a code change.
- Third parties or other teams supply implementations of an interface you publish, as in an editor, a build tool, or a payment platform.
- You want tests to run against a [Service Stub](../service-stub/) selected by configuration rather than by conditionals scattered through the code.

## When to not use

- There is one implementation and no realistic prospect of another. Import it directly.
- The variants are all yours, ship in the same build, and are chosen by business rules at run time. Use [Strategy](../strategy/) with a registry.
- Components must be loaded, paused, and replaced while the process runs. That is [Component Configurator](../component-configurator/).
- You already use a [Dependency Injection](../dependency-injection/) container whose composition root can choose implementations per environment. A separate plugin factory duplicates it.
- You cannot accept losing compile-time checking for the binding (for example, in safety-critical code), or you cannot allow loading code that is not part of the signed build.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Business code depends only on interfaces | The binding is checked at startup, not at compile time |
| Implementations vary per environment without code changes | Configuration becomes code-like and needs review, versioning, and tests |
| Only the needed implementation and its dependencies are loaded | Debugging requires knowing which plugin a given deployment loaded |
| Third parties can extend the system without source access | A published plugin interface is hard to change without breaking plugins |
| Tests swap in stubs through configuration, not conditionals | Dynamic loading can complicate bundling, tree shaking, and security review |

The central tension is between decoupling and verifiability. Moving the choice of implementation out of the code removes compile-time dependencies and lets each deployment pick what it needs, and it also moves errors from the compiler to startup. Recover safety by validating every plugin as soon as it loads, failing fast if configuration is wrong, and logging which implementation each interface resolved to.

## Implementation notes

- **Fail at startup, not on first use.** Resolve all configured plugins during boot so a bad module path stops the deployment immediately.
- **Validate the shape.** A run-time type guard (or a schema) is the only check you get; make it meaningful.
- **Keep the interface package tiny and stable.** Plugins depend on it, so every change is a breaking change for someone. Version it explicitly if third parties implement it.
- **Prefer passing the instance over calling the factory everywhere.** Calling the factory from deep inside business code turns it into a [Service Locator](../service-locator/). Resolve plugins at the composition root and inject them.
- **Mind your bundler.** Dynamic `import()` with a computed path may not be bundled automatically; either ship plugin modules alongside the bundle or map keys to static imports per build target.
- **Treat third-party plugins as untrusted.** In-process plugins run with your privileges. Systems that host many third-party plugins often isolate them in separate processes, as Visual Studio Code does with its extension host.
- **Log the resolution.** One line per interface at startup ("tax -> commercial-engine") saves hours of "which one is it using?" debugging.

## Known uses

- Fowler's PoEAA example uses Plugin to choose an ID generator: an in-memory counter for tests and a database sequence in production.
- Java's `java.util.ServiceLoader` discovers implementations of a service interface from configuration files on the class path; JDBC (Java Database Connectivity) drivers are found this way.
- webpack and ESLint plugins implement documented interfaces and are named in a configuration file.
- Visual Studio Code extensions declare contribution points in a manifest and are loaded into a separate extension host process.
- Browser extensions, audio plug-in formats, and image editors with filter plug-ins all follow the same shape.

## Related patterns

- [Separated Interface](../separated-interface/): the interface a plugin implements; Plugin is the mechanism that supplies the implementation.
- [Service Locator](../service-locator/): a registry clients query for services; a plugin factory is often wrapped by one, with the same hidden-dependency risks.
- [Dependency Injection](../dependency-injection/): an alternative way to bind implementations at the composition root; containers often read the same kind of configuration.
- [Component Configurator](../component-configurator/): adds run-time loading, suspension, and unloading on top of plugin-style binding.
- [Microkernel Architecture](../microkernel-architecture/): an architecture built around a minimal core and plugins.
- [Strategy](../strategy/): interchangeable algorithms chosen by code; a plugin is chosen by configuration.
- [Service Stub](../service-stub/): a common test-time plugin standing in for an external service.
- [Registry](../registry/): a well-known place to find shared objects, often populated with plugin instances.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The source of the Plugin pattern. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Plugin", PoEAA catalog. <https://martinfowler.com/eaaCatalog/plugin.html>
- Martin Fowler, "Separated Interface", PoEAA catalog. <https://martinfowler.com/eaaCatalog/separatedInterface.html>
- Martin Fowler, "Inversion of Control Containers and the Dependency Injection pattern", martinfowler.com, 2004. Compares plugin-style service location with dependency injection. <https://martinfowler.com/articles/injection.html>
- Oracle, "ServiceLoader", Java SE 8 API documentation. <https://docs.oracle.com/javase/8/docs/api/java/util/ServiceLoader.html>
- Visual Studio Code documentation, "Contribution Points". <https://code.visualstudio.com/api/references/contribution-points>
- webpack documentation, "Plugins". <https://webpack.js.org/concepts/plugins/>
- Wikipedia, "Plug-in (computing)". <https://en.wikipedia.org/wiki/Plug-in_(computing)>
