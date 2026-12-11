---
title: Microkernel Architecture
slug: microkernel-architecture
category: architecture
kind: pattern
summary: Keep a small, stable core that provides only the essential mechanisms, and deliver features as plug-in modules that the core discovers, loads, and calls through a fixed contract.
aliases:
  - Microkernel
  - Plug-in architecture
tags:
  - posa
  - extensibility
  - plug-ins
  - modularity
related:
  - plugin
  - component-configurator
  - extension-interface
  - reflection-architecture
  - layered-architecture
  - open-closed-principle
  - rules-engine
  - broker
---

# Microkernel Architecture

## Summary

A microkernel architecture splits a system into a minimal core and a set of plug-in modules. The core provides the few mechanisms every feature needs (registration, lifecycle, communication, shared services) and nothing else; the plug-ins provide the actual features and talk to the core through a published, versioned contract. You extend or customize the system by adding, removing, or swapping plug-ins, not by editing the core.

## Also known as

Microkernel, plug-in architecture. Mark Richards and Neal Ford use "microkernel architecture" for the application-level style; the name comes from operating systems, where a [microkernel](https://en.wikipedia.org/wiki/Microkernel) keeps only scheduling, memory, and messaging in the kernel and runs drivers and file systems as separate servers.

## Intent

Make a system adaptable to changing requirements and to many deployment variants by separating a minimal functional core from extended functionality and customer-specific parts, so that each can evolve on its own schedule.

## Problem

Picture an order fulfillment service for a retailer that ships through several carriers. The first release supported one carrier, with its API calls written straight into the checkout flow. Then came a second carrier, then a regional courier for same-day delivery in two cities, then a freight forwarder for bulky items. Each integration added its own branch to the rate-quoting function, its own label format, its own error handling, and its own configuration keys.

Now the core shipping logic (pick the cheapest eligible option, book it, store the tracking number) is buried among four carrier integrations. A bug fix for the regional courier requires a release of the entire service. A partner who wants their own carrier integration has to fork the codebase. Tests for the cheapest-option rule spin up mocks for every carrier because they are all wired into one function.

What changes often (the carriers) and what rarely changes (the rules for choosing and booking a shipment) live in the same code. The system needs a seam where new carriers plug in.

## Context and forces

- **Features vary across customers, markets, or deployments.** One core product is sold or deployed in many configurations.
- **The core must stay stable.** Plug-ins come and go; the contract they rely on should not.
- **Third parties may write extensions.** You cannot review or recompile their code with yours.
- **Failures must be contained.** A broken plug-in should not take down the whole system.
- **Too small a core pushes complexity outward.** If the core offers too little, every plug-in reimplements logging, configuration, and retries.
- **Too large a core defeats the purpose.** Every feature added to the core makes it harder to change and harder to version.

## Solution

Separate the system into a core and plug-ins, and make the boundary between them an explicit contract.

POSA1 describes the operating-system flavor with five participants:

- **Microkernel**: provides the core mechanisms such as communication, resource handling, and plug-in management.
- **Internal servers**: extend the microkernel with functionality that depends on the platform, such as device drivers. Only the microkernel calls them.
- **External servers**: use the microkernel to implement a particular view of the system, sometimes called a personality. Different external servers can offer different APIs over the same core.
- **Adapters**: hide the external servers from clients, so clients see one stable interface.
- **Clients**: applications that use the services through adapters.

Application-level systems usually simplify this to the two roles that Richards and Ford describe:

- **Core system**: the minimal logic needed to run the system, plus a plug-in registry and the contract plug-ins implement.
- **Plug-in modules**: independent components that implement the contract, contain specialized processing, and ideally do not depend on each other.

The contract is the heart of the design. It specifies what a plug-in must provide, what services the core offers in return, and how versions are negotiated. Plug-ins are discovered through a registry: a configuration file, a directory scan, a package manifest, or explicit registration at startup.

## Structure

```mermaid
flowchart LR
    Client[Checkout service] --> Core
    subgraph Core["Core system (fulfillment kernel)"]
        Registry[Plug-in registry]
        Contract[[Carrier contract v2]]
        Services[Core services: config, logging]
    end
    Registry --> P1[Parcel carrier plug-in]
    Registry --> P2[Same-day courier plug-in]
    Registry --> P3[Freight plug-in]
    P1 -. implements .-> Contract
    P2 -. implements .-> Contract
    P3 -. implements .-> Contract
    P1 -. uses .-> Services
```

The client only ever calls the core. At startup, the core loads plug-in manifests, checks that each targets a contract version it supports, activates it with a handle to the core services, and records it in the registry. When the client asks for shipping quotes, the core fans the request out to every plug-in that can handle the shipment, isolates any that fail or time out, and applies the core rule (cheapest eligible quote) to the results.

## Example

The core defines the contract and the services it offers. Plug-ins receive those services at activation, so they never import core internals.

```typescript
// contract.ts: the only module plug-ins may import.
export const CARRIER_API_VERSION = 2;

export interface Shipment {
  orderId: string;
  destinationPostalCode: string;
  destinationCountry: string;
  weightGrams: number;
  declaredValueCents: number;
}

export interface Quote {
  carrierId: string;
  serviceLevel: "standard" | "express" | "same-day" | "freight";
  priceCents: number;
  estimatedDays: number;
}

export interface CoreServices {
  config(key: string): string | undefined;
  log(level: "info" | "warn" | "error", message: string, fields?: Record<string, unknown>): void;
}

export interface CarrierPlugin {
  readonly carrierId: string;
  supports(shipment: Shipment): boolean;
  quote(shipment: Shipment, signal: AbortSignal): Promise<Quote[]>;
  book(shipment: Shipment, quote: Quote): Promise<{ trackingNumber: string }>;
}

export interface PluginManifest {
  name: string;
  apiVersion: number;
  activate(services: CoreServices): CarrierPlugin | Promise<CarrierPlugin>;
}
```

```typescript
// kernel.ts: the core system.
import { CARRIER_API_VERSION, type CarrierPlugin, type CoreServices, type PluginManifest, type Quote, type Shipment } from "./contract.js";

export class FulfillmentKernel {
  private readonly plugins = new Map<string, CarrierPlugin>();

  constructor(private readonly services: CoreServices, private readonly quoteTimeoutMs = 1_500) {}

  async register(manifest: PluginManifest): Promise<void> {
    if (manifest.apiVersion !== CARRIER_API_VERSION) {
      this.services.log("warn", "plug-in skipped: incompatible contract", { name: manifest.name, apiVersion: manifest.apiVersion });
      return;
    }
    const plugin = await manifest.activate(this.services);
    if (this.plugins.has(plugin.carrierId)) throw new Error(`Duplicate carrier id: ${plugin.carrierId}`);
    this.plugins.set(plugin.carrierId, plugin);
    this.services.log("info", "plug-in registered", { name: manifest.name, carrierId: plugin.carrierId });
  }

  async quotes(shipment: Shipment): Promise<Quote[]> {
    const eligible = [...this.plugins.values()].filter((p) => p.supports(shipment));
    const results = await Promise.allSettled(
      eligible.map((p) => p.quote(shipment, AbortSignal.timeout(this.quoteTimeoutMs))),
    );
    return results.flatMap((result, i) => {
      if (result.status === "fulfilled") return result.value;
      // One misbehaving plug-in must not break checkout.
      this.services.log("error", "quote failed", { carrierId: eligible[i]!.carrierId, reason: String(result.reason) });
      return [];
    });
  }

  async shipCheapest(shipment: Shipment): Promise<{ quote: Quote; trackingNumber: string }> {
    const [best] = (await this.quotes(shipment)).sort((a, b) => a.priceCents - b.priceCents);
    if (!best) throw new Error(`No carrier can ship order ${shipment.orderId}`);
    const { trackingNumber } = await this.plugins.get(best.carrierId)!.book(shipment, best);
    return { quote: best, trackingNumber };
  }
}
```

A plug-in is a separate module, possibly a separate package, that exports a manifest:

```typescript
// plugins/same-day-courier.ts
import { CARRIER_API_VERSION, type PluginManifest } from "../contract.js";

const SERVED_PREFIXES = ["941", "100"]; // San Francisco and Manhattan ZIP prefixes

export const manifest: PluginManifest = {
  name: "same-day-courier",
  apiVersion: CARRIER_API_VERSION,
  activate(services) {
    const baseUrl = services.config("SAME_DAY_COURIER_URL") ?? "https://api.courier.example.com";
    return {
      carrierId: "same-day-courier",
      supports: (s) => s.destinationCountry === "US" && SERVED_PREFIXES.some((p) => s.destinationPostalCode.startsWith(p)) && s.weightGrams <= 10_000,
      async quote(s, signal) {
        const res = await fetch(`${baseUrl}/v1/rates?zip=${s.destinationPostalCode}&grams=${s.weightGrams}`, { signal });
        if (!res.ok) throw new Error(`courier rates returned ${res.status}`);
        const { cents } = (await res.json()) as { cents: number };
        return [{ carrierId: "same-day-courier", serviceLevel: "same-day", priceCents: cents, estimatedDays: 0 }];
      },
      async book(s) {
        const res = await fetch(`${baseUrl}/v1/bookings`, { method: "POST", body: JSON.stringify({ orderId: s.orderId }) });
        if (!res.ok) throw new Error(`courier booking returned ${res.status}`);
        return (await res.json()) as { trackingNumber: string };
      },
    };
  },
};
```

At startup, the host reads the list of enabled plug-ins from configuration and loads them dynamically:

```typescript
import { FulfillmentKernel } from "./kernel.js";
import type { PluginManifest } from "./contract.js";

const services = {
  config: (key: string) => process.env[key],
  log: (level: string, message: string, fields?: Record<string, unknown>) => console.log(JSON.stringify({ level, message, ...fields })),
};

const kernel = new FulfillmentKernel(services);
const enabled = (process.env.CARRIER_PLUGINS ?? "parcel-carrier,same-day-courier").split(",");

for (const name of enabled) {
  const { manifest } = (await import(`./plugins/${name}.js`)) as { manifest: PluginManifest };
  await kernel.register(manifest);
}

const result = await kernel.shipCheapest({
  orderId: "ord_7781", destinationPostalCode: "94107", destinationCountry: "US", weightGrams: 1_200, declaredValueCents: 4_900,
});
console.log(`Booked ${result.quote.carrierId}, tracking ${result.trackingNumber}`);
```

(The host here runs on Node.js, which supplies `process.env`.) A new carrier is a new file and one configuration change. The kernel's cheapest-quote rule is tested once, against fake plug-ins.

## When to use

- A product is deployed in many variants (per customer, per country, per edition) that differ in well-defined areas.
- Third parties, or other teams, need to extend the product without access to its source.
- The variable parts can be described by a stable contract: "a carrier", "a file format", "a tax rule set", "a language server".
- You want to ship and version extensions independently of the core.
- Product-like applications such as IDEs, browsers, design tools, and workflow engines, where extensibility is a feature users pay for.

## When to not use

- The system has one deployment and one team, and the "plug-ins" would always ship together. Ordinary modules and interfaces give you the same seams with less machinery.
- You cannot yet say what the extension points are. A contract designed too early freezes the wrong abstraction.
- Plug-ins would need deep, chatty access to each other's data. That turns the registry into a dependency hub and the contract into a leaky one.
- You need independent scaling or deployment of each part across machines. That is a [Microservice Architecture](../microservice-architecture/) concern; a microkernel is usually one deployable unit.

## Trade-offs

| Pros | Cons |
| --- | --- |
| New features arrive as plug-ins without touching the core | Contract design is hard, and changing it breaks every plug-in |
| Customer-specific variants are configuration, not forks | Dynamic loading and version checks add startup complexity |
| Plug-ins can be developed, tested, and released independently | Plug-ins usually share a process, so isolation is limited without sandboxing |
| A small core is easier to understand, secure, and keep stable | Cross-plug-in features (one plug-in needing another) are awkward |
| Failures can be contained per plug-in | Performance can suffer from indirection and fan-out through the core |

The central tension is the size of the core. Every service you add to the core saves plug-in authors effort and makes the core harder to keep stable. Every service you leave out keeps the core small and pushes duplication into plug-ins. A good rule is to put a capability in the core only when most plug-ins need it and it is unlikely to change, and to version the contract explicitly from the first release.

## Implementation notes

- **Version the contract.** Put an API version in each manifest and refuse or adapt mismatches. Support at least one previous version during migrations.
- **Pass services in, do not let plug-ins import the core.** Handing a `CoreServices` object to `activate` keeps the dependency pointing at the contract only, which is the [Dependency Inversion Principle](../dependency-inversion-principle/) at system scale.
- **Contain failures.** Use timeouts and `Promise.allSettled` as in the example. For untrusted plug-ins, run them in a separate process, worker, or sandbox and talk over messages.
- **Keep plug-ins independent.** If two plug-ins must collaborate, route the collaboration through a contract the core defines.
- **Lifecycle matters.** Many systems need `activate`, `deactivate`, and sometimes hot reload; see [Component Configurator](../component-configurator/) for that dynamic part.
- **Distinguish from Plugin (PoEAA).** Martin Fowler's [Plugin](../plugin/) pattern is about choosing one implementation of an interface by configuration at link time. A microkernel is a whole-system structure around a core and many extensions.

## Known uses

- Operating systems such as Mach, QNX, and the L4 family keep a minimal kernel and run drivers and services in user space.
- The Eclipse IDE is built on an OSGi runtime, where nearly every feature, including the Java tooling, is a plug-in bundle.
- Visual Studio Code keeps a compact editor core and delivers language support and tools through extensions that run in a separate extension host process.
- Web browsers expose extension APIs that let third parties add behavior without modifying the browser.
- Build tools such as webpack and ESLint are organized around a core engine plus plug-ins and rules.

## Related patterns

- [Plugin](../plugin/): the smaller object-level pattern for selecting an implementation by configuration; a microkernel uses many plug-ins.
- [Component Configurator](../component-configurator/): adds run-time loading, unloading, and reconfiguration of components.
- [Extension Interface](../extension-interface/): lets one component expose several versioned interfaces, which helps evolve a plug-in contract.
- [Reflection](../reflection-architecture/): the other POSA1 pattern for adaptable systems, which changes behavior through metaobjects instead of plug-ins.
- [Layered Architecture](../layered-architecture/): often used inside the core, and a contrast in how variation is handled.
- [Open-Closed Principle](../open-closed-principle/): the principle the microkernel applies at the level of a whole system.
- [Rules Engine](../rules-engine/): a specialized core where business rules play the role of plug-ins.
- [Broker](../broker/): the POSA1 pattern for distributed communication, sometimes combined with a microkernel when plug-ins run out of process.

## References and further reading

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad, and Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. The Microkernel pattern appears under adaptable systems. <https://www.wiley.com/en-us/Pattern+Oriented+Software+Architecture+Volume+1%3A+A+System+of+Patterns-p-9780471958697>
- Mark Richards and Neal Ford, *Fundamentals of Software Architecture: An Engineering Approach*, O'Reilly, 2020. Includes a chapter on the microkernel architecture style. <https://www.oreilly.com/library/view/fundamentals-of-software/9781492043447/>
- Mark Richards, *Software Architecture Patterns*, O'Reilly, 2015. A short report that introduced the microkernel style to many application developers.
- Jochen Liedtke, "On µ-Kernel Construction", *Proceedings of the 15th ACM Symposium on Operating Systems Principles*, 1995.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The Plugin pattern.
- Visual Studio Code, "Extension API" documentation. <https://code.visualstudio.com/api>
- OSGi Working Group, OSGi specifications. <https://www.osgi.org/>
- Wikipedia, "Microkernel". <https://en.wikipedia.org/wiki/Microkernel>
- Wikipedia, "Plug-in (computing)". <https://en.wikipedia.org/wiki/Plug-in_(computing)>
