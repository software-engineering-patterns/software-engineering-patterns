---
title: Proxy
slug: proxy
category: object-oriented-design
kind: pattern
summary: Put a stand-in object with the same interface in front of a real object to control access to it, whether that means calling it across a network, creating it lazily, or checking permissions first.
aliases:
  - Surrogate
tags:
  - gof
  - structural
  - access-control
  - lazy-loading
  - remote-objects
related:
  - decorator
  - adapter
  - facade
  - lazy-load
  - lazy-initialization
  - ambassador
  - smart-proxy
  - remote-procedure-invocation
---

# Proxy

## Summary

A proxy implements the same interface as some real object (the subject) and sits between it and its clients. Clients think they are talking to the subject; the proxy decides when, whether, and how the call reaches it. The classic kinds are the remote proxy (the subject lives in another process), the virtual proxy (the subject is expensive and is created only when needed), and the protection proxy (callers must be allowed to perform the operation).

## Also known as

Surrogate, the alias given by the Design Patterns book. Many frameworks call generated remote proxies "stubs" or "client stubs".

## Intent

Provide a surrogate or placeholder for another object to control access to it. The emphasis is on *control*: the proxy manages the relationship with the subject, including where it lives, when it exists, and who may use it.

## Problem

Your order service needs stock levels from the inventory service, which runs elsewhere and exposes an HTTP API. Order code calls `inventory.available(sku)` in a dozen places, and a few admin screens call `inventory.adjust(sku, delta, reason)` to correct counts after a stocktake.

Three problems show up. First, every call site builds URLs, adds auth headers, parses JSON, and maps HTTP errors, so the network leaks into business logic and unit tests need an HTTP mock. Second, building the client is expensive: it resolves the service address through discovery and loads TLS (Transport Layer Security) client certificates. Command-line tools that never touch inventory still pay that startup cost because the client is created eagerly at boot. Third, adjustments must be restricted: only staff with the right role may adjust stock, and large adjustments need a supervisor. Today that check is copied into the two admin screens that know about it, and a third screen added last month forgot it.

All three problems have the same shape. Something needs to stand between the callers and the real inventory, with exactly the same interface, so that callers stay oblivious.

## Context and forces

- **Clients should code against one interface.** Order logic wants `InventoryService`, not HTTP, discovery, or authorization details.
- **The subject is remote, expensive, or sensitive.** Each of those calls for a different kind of control.
- **Control must be consistent.** A permission check that each caller must remember will eventually be forgotten.
- **Substitutability matters.** Tests and tools should be able to swap in a fake or a local implementation without changing callers.
- **Transparency is never perfect.** A remote call can fail and is slower than a local one; a lazy object can fail on first use. The proxy cannot fully hide that.
- **Each layer adds latency and indirection,** which matters on hot paths.

## Solution

Define the subject's interface and make the proxy implement it. The proxy holds (or knows how to obtain) a reference to the real subject. Each method performs the control logic appropriate to the kind of proxy and then forwards to the subject, or, for a remote proxy, sends the request across the network itself.

The participants are:

- **Subject**: the interface shared by the real object and the proxy, here `InventoryService`.
- **Real subject**: the object the proxy represents. For a remote proxy, the real subject lives in another process and the proxy is its local representative.
- **Proxy**: implements the subject interface and controls access. Common kinds:
  - *Remote proxy*: encodes calls and sends them to a subject in another address space (`RemoteInventory`).
  - *Virtual proxy*: defers creating an expensive subject until it is first used (`LazyInventory`).
  - *Protection proxy*: checks the caller's permissions before forwarding (`AuthorizingInventory`).
  - *Smart reference*: adds bookkeeping on access, such as reference counting, locking, or caching.

The difference from a [Decorator](../decorator/) is purpose, not shape. A decorator adds optional responsibilities that a client stacks as it likes; a proxy controls access to its subject and usually decides on its own how the subject is created or reached.

## Structure

```mermaid
classDiagram
    class InventoryService {
        <<interface>>
        +available(sku) Promise~number~
        +adjust(sku, delta, reason) Promise~number~
    }
    class RemoteInventory {
        -baseUrl: string
        +available(sku) Promise~number~
        +adjust(sku, delta, reason) Promise~number~
    }
    class LazyInventory {
        -subject: Promise~InventoryService~
        +available(sku) Promise~number~
        +adjust(sku, delta, reason) Promise~number~
    }
    class AuthorizingInventory {
        -subject: InventoryService
        +available(sku) Promise~number~
        +adjust(sku, delta, reason) Promise~number~
    }
    class OrderService
    OrderService --> InventoryService
    InventoryService <|.. RemoteInventory
    InventoryService <|.. LazyInventory
    InventoryService <|.. AuthorizingInventory
    AuthorizingInventory o--> InventoryService : guards
    LazyInventory o--> InventoryService : creates on first use
    RemoteInventory ..> InventoryAPI : HTTP
```

`OrderService` depends only on `InventoryService`. At run time it receives an `AuthorizingInventory`, which guards a `LazyInventory`, which builds a `RemoteInventory` on first use; the remote proxy then speaks HTTP to the real inventory service. Each proxy is invisible to the caller.

## Example

The subject interface and the remote proxy. All network detail lives here, so callers never see a URL.

```typescript
interface InventoryService {
  available(sku: string): Promise<number>;
  /** Returns the new on-hand quantity. */
  adjust(sku: string, delta: number, reason: string): Promise<number>;
}

class InventoryUnavailableError extends Error {}
class ForbiddenError extends Error {}

class RemoteInventory implements InventoryService {
  constructor(private readonly baseUrl: URL, private readonly accessToken: () => Promise<string>) {}

  async available(sku: string): Promise<number> {
    const body = await this.call<{ available: number }>("GET", `/v1/skus/${encodeURIComponent(sku)}/availability`);
    return body.available;
  }

  async adjust(sku: string, delta: number, reason: string): Promise<number> {
    const body = await this.call<{ onHand: number }>("POST", `/v1/skus/${encodeURIComponent(sku)}/adjustments`, { delta, reason });
    return body.onHand;
  }

  private async call<T>(method: "GET" | "POST", path: string, payload?: object): Promise<T> {
    let res: Response;
    try {
      res = await fetch(new URL(path, this.baseUrl), {
        method,
        headers: { authorization: `Bearer ${await this.accessToken()}`, "content-type": "application/json" },
        body: payload ? JSON.stringify(payload) : undefined,
        signal: AbortSignal.timeout(2_000),
      });
    } catch (err) {
      throw new InventoryUnavailableError("inventory service unreachable", { cause: err });
    }
    if (res.status === 403) throw new ForbiddenError("inventory service refused the request");
    if (!res.ok) throw new InventoryUnavailableError(`inventory service returned ${res.status}`);
    return (await res.json()) as T;
  }
}
```

A virtual proxy defers the expensive setup until the first call, and shares one in-flight creation among concurrent callers:

```typescript
class LazyInventory implements InventoryService {
  private subject: Promise<InventoryService> | undefined;

  constructor(private readonly create: () => Promise<InventoryService>) {}

  private real(): Promise<InventoryService> {
    this.subject ??= this.create().catch((err: unknown) => {
      this.subject = undefined; // allow a later call to retry creation
      throw err;
    });
    return this.subject;
  }

  async available(sku: string) { return (await this.real()).available(sku); }
  async adjust(sku: string, delta: number, reason: string) { return (await this.real()).adjust(sku, delta, reason); }
}
```

A protection proxy enforces the rules in exactly one place. Reads pass straight through; writes are checked:

```typescript
interface Principal { userId: string; roles: ReadonlySet<string> }

class AuthorizingInventory implements InventoryService {
  constructor(
    private readonly subject: InventoryService,
    private readonly currentPrincipal: () => Principal,
    private readonly supervisorThreshold = 100,
  ) {}

  available(sku: string) { return this.subject.available(sku); }

  adjust(sku: string, delta: number, reason: string) {
    const who = this.currentPrincipal();
    if (!who.roles.has("inventory:adjust")) {
      return Promise.reject(new ForbiddenError(`${who.userId} may not adjust stock`));
    }
    if (Math.abs(delta) > this.supervisorThreshold && !who.roles.has("inventory:supervisor")) {
      return Promise.reject(new ForbiddenError(`adjustments over ${this.supervisorThreshold} units need a supervisor`));
    }
    return this.subject.adjust(sku, delta, `${reason} [by ${who.userId}]`);
  }
}
```

Wiring happens once. Callers receive an `InventoryService` and never learn which proxies sit in front of the real one:

```typescript
declare function discoverService(name: string): Promise<URL>;
declare function loadClientToken(): Promise<string>;
declare function currentPrincipal(): Principal; // e.g. read from per-request context

const inventory: InventoryService = new AuthorizingInventory(
  new LazyInventory(async () => new RemoteInventory(await discoverService("inventory"), loadClientToken)),
  currentPrincipal,
);

class OrderService {
  constructor(private readonly inventory: InventoryService) {}

  async canFulfill(lines: readonly { sku: string; quantity: number }[]): Promise<boolean> {
    const levels = await Promise.all(lines.map((l) => this.inventory.available(l.sku)));
    return lines.every((l, i) => levels[i]! >= l.quantity);
  }
}

const orders = new OrderService(inventory);
console.log(await orders.canFulfill([{ sku: "BEAN-1KG", quantity: 2 }]));
```

JavaScript also has a built-in `Proxy` object that intercepts property access on any object. It is the language feature behind many dynamic proxies, and it can build a generic proxy without writing one method per interface member:

```typescript
function traced<T extends object>(target: T, onCall: (method: string, ms: number) => void): T {
  return new Proxy(target, {
    get(obj, prop, receiver) {
      const value: unknown = Reflect.get(obj, prop, receiver);
      if (typeof value !== "function") return value;
      return async (...args: unknown[]) => {
        const started = performance.now();
        try {
          return await value.apply(obj, args);
        } finally {
          onCall(String(prop), performance.now() - started);
        }
      };
    },
  });
}

const observed = traced(inventory, (method, ms) => console.log(`inventory.${method} took ${ms.toFixed(1)} ms`));
```

Generic proxies like `traced` are convenient but bypass the compiler's view of each method, so reserve them for truly uniform concerns and test them well.

## When to use

- The real object lives in another process or machine and you want callers to use it through a local interface (remote proxy, client stub).
- The real object is expensive to create or load, and many code paths never use it (virtual proxy).
- Access must be checked consistently before the real object is reached (protection proxy).
- You need bookkeeping on every access: reference counting, locking, auditing, caching results, or tracking dirty state (smart reference).
- You want to substitute the real object in tests or tools without changing callers.

## When to not use

- You want to add optional, client-chosen behavior such as logging or metrics in stackable layers. That is [Decorator](../decorator/), even though the code looks alike.
- The interface the client needs differs from the subject's. That is [Adapter](../adapter/).
- You want a simpler interface over several objects. That is [Facade](../facade/).
- Hiding the network would mislead callers. A remote call that looks local invites chatty, latency-heavy usage; the [fallacies of distributed computing](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing) apply. Sometimes an explicitly asynchronous, coarse-grained client is more honest than a transparent proxy.
- The concern belongs outside the process, such as mutual TLS, retries, or routing for every outbound call of a service. An [Ambassador](../ambassador/) or service mesh proxy handles that without code changes.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Callers stay ignorant of location, lifecycle, and access rules | Transparency can hide latency and failure modes that callers should respect |
| Access control and bookkeeping live in one place | One more layer to debug, and stack traces get longer |
| Expensive subjects are created only when needed | Lazy creation moves failures from startup to first use, which is harder to detect |
| Easy substitution for tests and local tools | Identity checks (`===`, `instanceof`) on the proxy and the subject differ |
| Generic proxies (dynamic or language-level) cover many interfaces at once | Dynamic proxies weaken static typing and can surprise with property access semantics |

The central tension is between transparency and honesty. A proxy is valuable precisely because callers cannot tell it apart from the real object, but some differences, such as a network round trip or a permission failure, are things callers ought to design for. Keep the interface honest about those realities (asynchronous methods, typed errors such as `InventoryUnavailableError` and `ForbiddenError`), and let the proxy hide only what truly does not matter to the caller.

## Implementation notes

- **Make the interface fit the slowest implementation.** If the subject can be remote, its interface should be asynchronous and its errors explicit, even for the local implementation.
- **Lazy creation needs concurrency care.** Cache the creation promise, not the result, so two concurrent first calls do not create two subjects, and clear it on failure so a transient error is not cached forever.
- **Decide who owns the subject.** A virtual or remote proxy usually creates and disposes of its subject; a protection proxy usually receives one. Document it, especially when the subject holds connections.
- **Protection proxies are a second line of defense.** The remote service must still enforce authorization. A client-side check gives fast, friendly errors but is never the only check.
- **Caching proxies need invalidation rules.** Caching `available` for even a few seconds can oversell; decide the staleness you can tolerate, or use [Cache-Aside](../cache-aside/) with explicit expiry.
- **Know the language features.** JavaScript's `Proxy` and `Reflect`, Java's `java.lang.reflect.Proxy`, and .NET's `DispatchProxy` create proxies at run time. Generated stubs from an interface definition language (gRPC, OpenAPI) are remote proxies produced at build time.
- **Name collisions.** [Lazy Load](../lazy-load/) lists the virtual proxy as one of its forms. [Smart Proxy](../smart-proxy/) in enterprise integration is a messaging pattern that tracks request-reply messages, not this object pattern.

## Known uses

- JavaScript's `Proxy` object, standardized in ECMAScript 2015, powers Vue 3's reactivity system and Immer's draft objects.
- Java's `java.lang.reflect.Proxy` creates dynamic proxies at run time; the Spring Framework uses JDK dynamic proxies or CGLIB-generated subclasses to apply transactions and security around beans.
- Hibernate returns proxies for lazily loaded associations, loading the real entity from the database on first access.
- gRPC and Java RMI (Remote Method Invocation) generate client stubs that are remote proxies for server objects.
- Mocking libraries such as Moq for .NET and Mockito for Java generate proxy objects that record and verify calls.

## Related patterns

- [Decorator](../decorator/): same structure; decorators add stackable responsibilities chosen by the client, while a proxy controls access and often manages its subject.
- [Adapter](../adapter/): offers a different interface to its subject; a proxy offers the same one.
- [Facade](../facade/): a new, simpler interface over many objects; a proxy stands in for one.
- [Lazy Load](../lazy-load/): the enterprise pattern for deferred loading, with virtual proxy as one of its implementation styles.
- [Lazy Initialization](../lazy-initialization/): deferring creation inside an object; a virtual proxy does it from outside, transparently.
- [Ambassador](../ambassador/): an out-of-process proxy, deployed next to a service, that handles network concerns on its behalf.
- [Smart Proxy](../smart-proxy/): an enterprise integration pattern for tracking messages in request-reply flows; similar name, different problem.
- [Remote Procedure Invocation](../remote-procedure-invocation/): the integration style that remote proxies make look like local calls.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Proxy, including remote, virtual, and protection proxies.
- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad, and Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. Includes Proxy with a detailed set of variants.
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. Chapter 11 covers remote, virtual, and protection proxies.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. See "Lazy Load" for virtual proxies in data access. <https://martinfowler.com/eaaCatalog/lazyLoad.html>
- MDN Web Docs, "Proxy". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy>
- Microsoft, "Ambassador pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/ambassador>
- Refactoring.Guru, "Proxy". <https://refactoring.guru/design-patterns/proxy>
- Wikipedia, "Proxy pattern". <https://en.wikipedia.org/wiki/Proxy_pattern>
