---
title: Module
slug: module
category: object-oriented-design
kind: pattern
summary: Group related state and functions behind one named unit that exposes a small public API and keeps everything else private.
aliases:
  - Module Pattern
  - Revealing Module
tags:
  - javascript
  - encapsulation
  - information-hiding
  - code-organization
related:
  - information-hiding
  - singleton
  - facade
  - dependency-injection
  - high-cohesion
  - low-coupling
  - module-domain-driven-design
  - separated-interface
---

# Module

## Summary

A module bundles related state and behavior into one unit, gives that unit a name, and decides explicitly which parts the rest of the program may touch. Everything not exported stays private, so callers depend on a small, deliberate surface instead of on implementation details. In JavaScript the pattern began as a closure trick (an immediately invoked function that returns an object); today ECMAScript modules give you the same thing as a language feature, and the design questions are the same.

## Also known as

Module Pattern; Revealing Module (a variant popularized by Christian Heilmann, where all functions are defined privately and the returned object only maps public names to them).

## Intent

Give a cohesive piece of functionality a single, named home with a clear boundary between its public interface and its private implementation, so that it can change internally without breaking its callers and without polluting the global scope.

## Problem

Imagine the front end of an inventory dashboard written before your team adopted any structure. A file called `stock.js` declares a global `cache` object, a global `lastSync` timestamp, and a dozen functions: `loadStock`, `reserve`, `release`, `formatQuantity`, `syncWithWarehouse`. A second file, written by someone else, also declares a global `cache` for product images. Depending on script order, one silently overwrites the other, and the stock view starts rendering image URLs as quantities.

Even without name collisions, nothing stops the reporting page from writing `cache["SKU-1"] = 0` directly to "fix" a display glitch. Now the cache disagrees with the warehouse, reservations are computed from fiction, and when you try to change the cache into a `Map` with expiry, you discover four other files that poke at its internals. Every function is effectively public, so every function is part of an implicit contract you never agreed to.

What you need is a way to say "this is the stock component, these three functions are how you use it, and everything else is mine". That boundary is what [information hiding](https://en.wikipedia.org/wiki/Information_hiding) is about, and the Module pattern is its most direct expression in code.

## Context and forces

- **Shared namespaces collide.** In a single global scope (browser scripts, a large single file, a plugin host), two pieces of code can pick the same name.
- **Callers latch onto whatever they can reach.** If internal state is reachable, someone will read or write it, and you cannot change it without hunting them down.
- **Related things belong together.** Functions that share state and change for the same reasons are easier to understand side by side, which is [High Cohesion](../high-cohesion/).
- **Small public surfaces are cheaper to keep stable.** Every exported name is a promise; fewer promises mean more freedom to refactor.
- **Module-level state is effectively a singleton.** A module evaluates once per program (per realm), so any state it holds is shared by every importer, which is convenient and also a source of hidden coupling and test pollution.
- **Tests want seams.** A fully closed module is hard to test in isolation unless you design its dependencies to be passed in.

## Solution

Create a scope that only the module's own code can see, define the module's state and helpers inside it, and hand the outside world a single object (or a set of named exports) containing only what callers are meant to use.

Historically, JavaScript had no module scope, so the pattern used a [closure](https://en.wikipedia.org/wiki/Closure_(computer_programming)) inside an [immediately invoked function expression](https://en.wikipedia.org/wiki/Immediately_invoked_function_expression) (IIFE):

```typescript
const StockModule = (() => {
  const cache = new Map<string, number>(); // private
  function load(sku: string): number { return cache.get(sku) ?? 0; }
  return { load }; // public
})();
```

Since ES2015, every file is a module: top-level declarations are private unless exported, and the module evaluates once no matter how many files import it. The participants are:

- **Module**: the unit itself, with a name (a variable, a file path, or a package name) and a private scope.
- **Private members**: state and helper functions visible only inside the module.
- **Public interface**: the exported functions, types, and values; the only things callers may use.
- **Clients**: code that imports or references the module and uses only its public interface.
- **Dependencies**: other modules the module imports, ideally few and pointing in one direction, which keeps [Low Coupling](../low-coupling/).

A good module is defined by what it hides, as David Parnas argued in 1972: put each design decision that is likely to change (a data format, a caching policy, an external API) inside exactly one module.

## Structure

```mermaid
classDiagram
    class StockModule {
        <<module>>
        -cache: Map
        -inFlight: Map
        -lastSyncAt: number
        -fetchLevels(skus)
        -isStale(sku)
        +getAvailable(sku) Promise~number~
        +reserve(sku, qty) Promise~Reservation~
        +onLowStock(listener) Unsubscribe
    }
    class InventoryPage {
    }
    class CheckoutPage {
    }
    class WarehouseClient {
        <<module>>
        +fetchLevels(skus)
    }
    InventoryPage ..> StockModule : imports public API
    CheckoutPage ..> StockModule : imports public API
    StockModule ..> WarehouseClient : imports
```

Both pages import the stock module and see only `getAvailable`, `reserve`, and `onLowStock`. The cache, the in-flight request map, and the staleness rule are private, so the module can switch from polling to server-sent events, or from a `Map` to IndexedDB, without either page noticing. The module in turn depends on a warehouse client through that client's own public interface.

## Example

Here is the stock module as a modern TypeScript ES module. Note what is not exported: the cache, the de-duplication of concurrent requests, the staleness policy, and the listener list.

```typescript
// stock.ts
import { fetchStockLevels, postReservation } from "./warehouse-client.js";

export interface Reservation {
  id: string;
  sku: string;
  quantity: number;
  expiresAt: Date;
}

export type LowStockListener = (sku: string, available: number) => void;

const STALE_AFTER_MS = 30_000;
const LOW_STOCK_THRESHOLD = 5;

interface CacheEntry { available: number; fetchedAt: number }

const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<number>>();
const listeners = new Set<LowStockListener>();

function isStale(entry: CacheEntry | undefined): boolean {
  return !entry || Date.now() - entry.fetchedAt > STALE_AFTER_MS;
}

function store(sku: string, available: number): void {
  cache.set(sku, { available, fetchedAt: Date.now() });
  if (available <= LOW_STOCK_THRESHOLD) {
    for (const listener of listeners) listener(sku, available);
  }
}

async function refresh(sku: string): Promise<number> {
  const pending = inFlight.get(sku);
  if (pending) return pending; // collapse concurrent lookups into one request

  const request = fetchStockLevels([sku])
    .then((levels) => {
      const available = levels[sku] ?? 0;
      store(sku, available);
      return available;
    })
    .finally(() => inFlight.delete(sku));

  inFlight.set(sku, request);
  return request;
}

export async function getAvailable(sku: string): Promise<number> {
  const entry = cache.get(sku);
  return isStale(entry) ? refresh(sku) : entry!.available;
}

export async function reserve(sku: string, quantity: number): Promise<Reservation> {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new RangeError("quantity must be a positive integer");
  }
  const reservation = await postReservation({ sku, quantity });
  const current = cache.get(sku);
  if (current) store(sku, current.available - quantity);
  return { ...reservation, expiresAt: new Date(reservation.expiresAt) };
}

export function onLowStock(listener: LowStockListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
```

Clients import only what they need, and the compiler rejects any attempt to reach the internals:

```typescript
// checkout-page.ts
import { getAvailable, reserve, onLowStock } from "./stock.js";

const stopWatching = onLowStock((sku, available) => {
  showBanner(`${sku} is almost gone: only ${available} left`);
});

async function addToCart(sku: string, quantity: number): Promise<void> {
  const available = await getAvailable(sku);
  if (available < quantity) {
    showBanner(`Sorry, only ${available} in stock`);
    return;
  }
  const reservation = await reserve(sku, quantity);
  cart.add({ sku, quantity, reservationId: reservation.id });
}

// import { cache } from "./stock.js";
// error TS2459: Module '"./stock.js"' declares 'cache' locally, but it is not exported.

declare function showBanner(message: string): void;
declare const cart: { add(line: { sku: string; quantity: number; reservationId: string }): void };
```

Module-level state is shared by every importer, which is exactly right for a cache and exactly wrong for tests that need a fresh one. When you need several independent instances, or you want to inject the warehouse client, turn the module into a factory that returns the same public shape from a closure:

```typescript
// stock-factory.ts
export interface WarehouseClient {
  fetchStockLevels(skus: string[]): Promise<Record<string, number>>;
}

export interface StockService {
  getAvailable(sku: string): Promise<number>;
}

export function createStockService(warehouse: WarehouseClient, staleAfterMs = 30_000): StockService {
  const cache = new Map<string, { available: number; fetchedAt: number }>();

  return {
    async getAvailable(sku) {
      const hit = cache.get(sku);
      if (hit && Date.now() - hit.fetchedAt <= staleAfterMs) return hit.available;
      const levels = await warehouse.fetchStockLevels([sku]);
      const available = levels[sku] ?? 0;
      cache.set(sku, { available, fetchedAt: Date.now() });
      return available;
    },
  };
}

// In a test: a fresh instance with a fake dependency, no network, no shared state.
const service = createStockService({ fetchStockLevels: async () => ({ "SKU-42": 7 }) });
console.log(await service.getAvailable("SKU-42")); // 7
```

The factory form is the revealing module pattern with its dependencies passed in, which is plain [Dependency Injection](../dependency-injection/).

## When to use

- You have a group of functions and state that change together and want to present them to the rest of the code as one named thing.
- Internal details (a cache, a data format, a retry policy, a third-party client) are likely to change and you want exactly one place to change them.
- Code shares a global scope (classic browser scripts, embedded scripting hosts, userscripts) and you need to avoid name collisions.
- You want the language or bundler to enforce boundaries: unexported names cannot be imported, and unused exports can be tree-shaken.
- You need a one-per-program service, such as a configuration reader or a metrics registry, and a module's natural single evaluation is simpler than a [Singleton](../singleton/) class.

## When to not use

- You need many independent instances with their own state. Use a class or a factory function, not module-level variables.
- The module would hold mutable state that tests must reset between cases. Prefer a factory with injected dependencies, or keep the module stateless.
- You are drawing boundaries in a domain model. That is the domain-driven design [Module](../module-domain-driven-design/), a conceptual grouping of domain concepts, which may span several code modules.
- The "module" would be a grab bag (`utils.ts`) of unrelated helpers. A module boundary around unrelated code gives you a name and no cohesion.
- You are reaching for an IIFE in code that already runs as ES modules or CommonJS. The file is already a module; the wrapper adds nesting and nothing else.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Clear public surface; internals can change freely | Private members cannot be patched or extended from outside, even when you wish they could |
| No global name collisions | Module-level state is shared by all importers, like a hidden singleton |
| Encourages cohesion: related code lives in one place | Hard-wired imports make substitution in tests awkward without a factory or module mocking |
| Tooling enforces boundaries and removes unused exports | Too many tiny modules scatter one idea across many files |
| Evaluation happens once, which is a cheap way to hold shared resources | Circular imports between modules can expose half-initialized bindings |

The central tension is between encapsulation and flexibility. The more a module hides, the more freely you can change it, and the less its callers can adapt it to needs you did not foresee. Make the public interface small and intentional, put state that varies per caller or per test behind a factory, and treat each export as a commitment.

## Implementation notes

- **Prefer ES modules to IIFEs.** In TypeScript and modern JavaScript, a file is a module. Use the IIFE form only in environments that run plain scripts.
- **Export types and functions, not mutable state.** ES module exports are live bindings, but importers cannot reassign them. Export functions that read and change state, never the state itself.
- **Beware of circular imports.** A cycle between modules can let one module run before the other has initialized its bindings, leading to `ReferenceError` or `undefined` at startup. Break cycles with a third module or a [Separated Interface](../separated-interface/).
- **Use a barrel file (`index.ts`) deliberately.** Re-exporting a package's public API from one file makes the boundary visible, but barrels that re-export everything defeat the purpose and can slow bundlers.
- **Enforce boundaries at the package level.** The `exports` field in `package.json` restricts which files outsiders may import, turning internal files into truly private ones.
- **Keep side effects out of module evaluation.** A module that opens connections or reads files as soon as it is imported is hard to test and slows startup. Export an `init` function or a factory instead.
- **Test through the public API.** If you need to export something "for tests", that is usually a sign that the module wants a dependency passed in.

## Known uses

- ECMAScript modules (`import` and `export`), standardized in ES2015 and supported natively by browsers and Node.js.
- CommonJS (`module.exports` and `require`) in Node.js, where each file is wrapped in a function scope by the loader.
- jQuery and many libraries of the late 2000s shipped as an IIFE that attached one name to the global object.
- Asynchronous Module Definition (AMD) loaders such as RequireJS formalized the pattern for browsers before native modules existed.
- Python modules, Go packages, and Rust modules provide the same public-versus-private boundary at the language level.

## Related patterns

- [Information Hiding](../information-hiding/): the principle the Module pattern implements; a module exists to hide a design decision.
- [Singleton](../singleton/): a module with state is a de facto singleton, usually a simpler one than a class with a static instance.
- [Facade](../facade/): a module's public API often acts as a facade over several internal helpers or submodules.
- [Dependency Injection](../dependency-injection/): the factory form of a module takes its dependencies as parameters, making it testable.
- [High Cohesion](../high-cohesion/) and [Low Coupling](../low-coupling/): the qualities that tell you where to draw module boundaries.
- [Module (domain-driven design)](../module-domain-driven-design/): a grouping of domain concepts named in the ubiquitous language; related in spirit, different in purpose.
- [Separated Interface](../separated-interface/): places an interface in one module and its implementation in another, breaking dependency cycles.

## References and further reading

- Addy Osmani, *Learning JavaScript Design Patterns*, O'Reilly Media, 2012; 2nd edition, 2023. Covers the Module and Revealing Module patterns and their move to ES modules.
- David L. Parnas, "On the Criteria To Be Used in Decomposing Systems into Modules", *Communications of the ACM* 15(12), 1972. The foundational argument for modules as units of information hiding. <https://doi.org/10.1145/361598.361623>
- Douglas Crockford, *JavaScript: The Good Parts*, O'Reilly Media, 2008. Popularized closures as the way to get private state in JavaScript.
- MDN Web Docs, "JavaScript modules". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules>
- TypeScript Handbook, "Modules". <https://www.typescriptlang.org/docs/handbook/2/modules.html>
- Node.js documentation, "Modules: Packages", for the `exports` field. <https://nodejs.org/api/packages.html>
- Wikipedia, "Module pattern". <https://en.wikipedia.org/wiki/Module_pattern>
