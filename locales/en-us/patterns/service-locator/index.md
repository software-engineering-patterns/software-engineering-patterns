---
title: Service Locator
slug: service-locator
category: object-oriented-design
kind: pattern
summary: Provide a central registry that code asks, at run time, for the implementation of a service it needs, so callers depend on the registry instead of on concrete classes.
aliases:
  - Service Registry (in-process)
tags:
  - instance-lookup
  - decoupling
  - global-state
  - dependency-management
related:
  - dependency-injection
  - inversion-of-control
  - registry
  - singleton
  - null-object
  - service-registry
  - plugin
  - test-double
---

# Service Locator

## Summary

A Service Locator is an object that knows how to get hold of every service an application might need. Code that needs a payment gateway or a logger asks the locator for it (`locator.get(PaymentGateway)`) instead of constructing a concrete class. It decouples callers from implementations, but each caller now depends on the locator and hides its real dependencies inside method bodies, which is why many practitioners treat it as a fallback to [Dependency Injection](../dependency-injection/) rather than a first choice.

## Also known as

Sometimes called an in-process service registry. Do not confuse it with the microservices [Service Registry](../service-registry/), which tracks network locations of running service instances; the two share an idea but solve different problems at different scales.

## Intent

Decouple code that uses a service from the code that chooses and creates the service's implementation, by routing every request for a service through one well-known lookup point that can be configured at startup or changed at run time.

## Problem

Your e-commerce platform accepts webhooks from a dozen partners: payment providers, carriers, marketplaces. A small framework loads a handler class by name from configuration and calls it with `new HandlerClass()`; it was written years ago, many teams depend on it, and it always calls a zero-argument constructor.

The `CarrierStatusHandler` needs the order repository, the notification service, and a clock. It cannot receive them through its constructor, so the first version built them itself:

```typescript
export class CarrierStatusHandler {
  private readonly orders = new PostgresOrderRepository(process.env.DATABASE_URL!);
  private readonly notifications = new SmsNotifier(process.env.SMS_KEY!);
  // ...
}
```

Now every handler opens its own database pool, tests need real infrastructure, and changing the SMS provider means editing thirty handler classes. You cannot change the framework this quarter. You need a way for code that is instantiated outside your control to obtain shared, configurable services.

## Context and forces

- **Some objects are constructed by code you do not control.** Legacy frameworks, reflection-based loaders, and some UI toolkits call parameterless constructors.
- **Implementations must be chosen in one place.** Production, staging, and tests need different services without editing consumers.
- **Services should be shared.** One database pool and one HTTP client per process, not one per handler.
- **Dependencies should be visible.** A reader should know what a class needs without reading every method body.
- **Tests should be isolated.** A global registry shared by all tests is easy to leave dirty.
- **Failures should be early.** Discovering a missing registration at 3 a.m. on the first webhook of a rare type is worse than failing at startup.

## Solution

Create a locator object with two operations: register an implementation for a service key, and get the implementation for a key. Configure it once at startup (the same place [Dependency Injection](../dependency-injection/) would build its object graph). Consumers call `get` when they need a service.

The participants are:

- **Service interface**: what consumers depend on, such as `OrderRepository`.
- **Service key**: identifies a service. In TypeScript, interfaces do not exist at run time, so keys are typed tokens (a `symbol` or an object carrying a phantom type).
- **Service Locator**: the registry. It maps keys to instances or to factories, and may cache instances.
- **Configurator**: startup code that registers implementations.
- **Consumer**: code that asks the locator for services.

Martin Fowler's 2004 article frames the choice clearly. Both Service Locator and Dependency Injection remove the dependency on concrete classes; they differ in direction. With DI, the dependency is pushed into the class and the class never mentions the mechanism. With a Service Locator, the class pulls the dependency and must know about the locator. Both are forms of decoupling, but only DI is a full [Inversion of Control](../inversion-of-control/) of dependency acquisition.

The locator is often made reachable as a global ([Singleton](../singleton/) or static), which is the source of most of its problems. A locator that is passed explicitly to the few places that need it keeps most of the benefits and fewer of the costs.

## Structure

```mermaid
classDiagram
    class ServiceLocator {
        -factories: Map
        -instances: Map
        +register(key, factory)
        +get(key) T
        +verify(keys)
    }
    class CarrierStatusHandler {
        +handle(event)
    }
    class OrderRepository {
        <<interface>>
    }
    class Notifier {
        <<interface>>
    }
    class Startup {
        +configure()
    }
    CarrierStatusHandler ..> ServiceLocator : get(Orders), get(Notify)
    Startup ..> ServiceLocator : register(...)
    ServiceLocator ..> OrderRepository : returns
    ServiceLocator ..> Notifier : returns
    OrderRepository <|.. PostgresOrderRepository
    Notifier <|.. SmsNotifier
```

At startup the configurator registers a factory for each key. When the framework creates a `CarrierStatusHandler`, the handler asks the locator for the services it needs. The locator calls the factory on first use, caches the instance, and returns it. The handler depends on interfaces and on the locator, never on `PostgresOrderRepository` or `SmsNotifier`.

## Example

A typed locator keeps the compiler on your side. A `ServiceKey<T>` carries the service type so `get` returns the right type without casts at the call site.

```typescript
export class ServiceKey<T> {
  declare readonly _type: T; // phantom field: carries T at compile time only
  constructor(readonly name: string) {}
}

export class ServiceLocator {
  readonly #factories = new Map<ServiceKey<unknown>, () => unknown>();
  readonly #instances = new Map<ServiceKey<unknown>, unknown>();

  register<T>(key: ServiceKey<T>, factory: () => T): void {
    this.#factories.set(key, factory);
    this.#instances.delete(key);
  }

  get<T>(key: ServiceKey<T>): T {
    if (this.#instances.has(key)) return this.#instances.get(key) as T;
    const factory = this.#factories.get(key);
    if (!factory) throw new Error(`No service registered for ${key.name}`);
    const instance = factory() as T;
    this.#instances.set(key, instance);
    return instance;
  }

  // Fail at startup, not on the first request that needs a missing service.
  verify(keys: readonly ServiceKey<unknown>[]): void {
    const missing = keys.filter((k) => !this.#factories.has(k)).map((k) => k.name);
    if (missing.length) throw new Error(`Missing services: ${missing.join(", ")}`);
  }
}
```

Service contracts and their keys live together, in a module consumers can import without pulling in any implementation:

```typescript
export interface Order { id: string; customerPhone: string; status: "paid" | "shipped" | "delivered" }

export interface OrderRepository {
  find(id: string): Promise<Order | undefined>;
  updateStatus(id: string, status: Order["status"]): Promise<void>;
}

export interface Notifier {
  text(phone: string, message: string): Promise<void>;
}

export const Services = {
  orders: new ServiceKey<OrderRepository>("OrderRepository"),
  notifier: new ServiceKey<Notifier>("Notifier"),
} as const;

// One process-wide locator, configured at startup.
export const locator = new ServiceLocator();
```

The handler is still constructed by the legacy framework with no arguments. It resolves its services in the constructor, not deep inside methods, so its dependencies are at least listed in one obvious place:

```typescript
interface CarrierEvent { orderId: string; status: "in_transit" | "delivered" }

export class CarrierStatusHandler {
  readonly #orders = locator.get(Services.orders);
  readonly #notifier = locator.get(Services.notifier);

  async handle(event: CarrierEvent): Promise<void> {
    const order = await this.#orders.find(event.orderId);
    if (!order) return; // unknown order: ignore, carrier retries are noisy
    if (event.status === "delivered" && order.status !== "delivered") {
      await this.#orders.updateStatus(order.id, "delivered");
      await this.#notifier.text(order.customerPhone, `Order ${order.id} was delivered.`);
    }
  }
}
```

Startup registers the real implementations and verifies the registrations before accepting traffic:

```typescript
import { PostgresOrderRepository } from "./infra/postgres-orders.js";
import { SmsNotifier } from "./infra/sms.js";
import { createPool } from "./infra/db.js";

const pool = await createPool(process.env.DATABASE_URL ?? "postgres://localhost/shop");
locator.register(Services.orders, () => new PostgresOrderRepository(pool));
locator.register(Services.notifier, () => new SmsNotifier(process.env.SMS_KEY ?? ""));
locator.verify(Object.values(Services));
```

A test replaces registrations before creating the handler. This works, but notice the cost: nothing in the handler's signature told the test which services to register, and the global must be reset so the next test does not see these fakes.

```typescript
const texts: string[] = [];
locator.register(Services.orders, () => ({
  find: async (id) => ({ id, customerPhone: "+15550100", status: "shipped" }),
  updateStatus: async () => {},
}));
locator.register(Services.notifier, () => ({ text: async (_phone, msg) => void texts.push(msg) }));

await new CarrierStatusHandler().handle({ orderId: "o-42", status: "delivered" });
console.log(texts); // ["Order o-42 was delivered."]
```

The cleanest long-term move is to make the locator the composition root of a small island: let the framework create a thin adapter that resolves services from the locator and passes them to a `CarrierStatusService` through its constructor. The locator call then lives at one boundary, and the logic underneath is ordinary dependency-injected code.

## When to use

- Objects are created by a framework or loader that you cannot change and that only calls parameterless constructors.
- You are retrofitting decoupling onto a large legacy codebase where threading constructor parameters through every layer is not yet feasible. A locator is a reasonable intermediate step toward DI.
- A plugin host must let independently written plugins obtain host services (logging, configuration, storage) without the host knowing the plugins' constructors.
- A game or simulation needs a few truly cross-cutting services (audio, input, logging) that almost every object uses, and the codebase already favors global access; Robert Nystrom's *Game Programming Patterns* discusses this case.
- You need to swap a service at run time across the whole process (for example, replacing audio with a silent [Null Object](../null-object/) when the device is lost).

## When to not use

- You control object construction. Use [Dependency Injection](../dependency-injection/) through constructors; it makes dependencies visible and checkable by the compiler.
- You are writing a reusable library. A library that calls a global locator forces every consumer to configure that locator; accept dependencies as parameters instead.
- You already have a DI container and are tempted to call `container.resolve()` from application classes. That turns the container into a locator and gives up the benefits you adopted it for.
- Tests run in parallel in the same process and share the global locator; registrations from one test will leak into another.
- You need to find services across a network. That is a [Service Registry](../service-registry/) with client-side or server-side discovery, not an in-process locator.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Works where you cannot control constructors | Dependencies are hidden in method bodies; signatures lie about what a class needs |
| Consumers depend on interfaces, not concrete classes | Every consumer now depends on the locator itself |
| Simple to introduce incrementally into legacy code | Missing registrations fail at run time, possibly long after startup |
| Implementations can be swapped globally at run time | Global mutable state complicates tests and parallel test runs |
| Lazy factories avoid constructing unused services | Reuse in another application requires bringing the locator and its configuration along |

The central tension is between reach and honesty. A locator can reach any object anywhere, including objects created by code you do not own, and that reach is why it survives in frameworks and legacy systems. The price is that a class's real dependencies are no longer stated in its interface, so the compiler cannot check them and a reader cannot see them. Mark Seemann's widely cited argument that Service Locator is an anti-pattern rests on exactly this point. Treat the locator as a boundary tool: use it where construction is out of your hands, resolve once at that boundary, and inject from there inward.

## Implementation notes

- **Use typed keys.** String keys with `as` casts at every call site invite typos and wrong types. A `ServiceKey<T>` or a class-based token keeps lookups type-safe.
- **Resolve in the constructor, not in methods.** Pulling services at the top of the class at least documents dependencies in one place and fails at construction rather than mid-operation.
- **Verify at startup.** Check that every expected key is registered before serving traffic.
- **Decide on lifetimes explicitly.** The example caches one instance per key. If you need per-request instances, register a factory and document that `get` creates a new object each time, or create a scoped child locator per request.
- **Provide a safe default.** Nystrom recommends registering a [Null Object](../null-object/) by default (for example, a silent audio service) so a missing provider degrades gracefully instead of crashing. Use this only for services where "do nothing" is genuinely acceptable.
- **Reset in tests.** Give the locator a way to clear or snapshot and restore registrations, and call it in test teardown. Better still, pass a fresh locator instance to the code under test.
- **Do not hide the locator behind more globals.** A static `Locator.instance` plus a static `Locator.get` makes replacement harder. Passing the locator to the few places that need it is a cheap improvement.

## Known uses

- Java EE applications traditionally used JNDI (Java Naming and Directory Interface) lookups to obtain data sources and enterprise beans; the *Core J2EE Patterns* book documents Service Locator as a wrapper around those lookups.
- In .NET, `IServiceProvider.GetService` is a locator interface; Microsoft's dependency injection guidelines advise against using it as a service locator in application code.
- Android's `Context.getSystemService` returns platform services such as the location or notification manager by name.
- Angular's `Injector.get` can be used as a locator, although Angular code normally prefers constructor injection or the `inject()` function.
- Game engines commonly expose engine services (audio, input, physics) through locator-style global access, as described in *Game Programming Patterns*.

## Related patterns

- [Dependency Injection](../dependency-injection/): the main alternative; dependencies are pushed in rather than pulled out, so they stay visible.
- [Inversion of Control](../inversion-of-control/): the broader principle; a locator inverts the choice of implementation but not the act of acquiring it.
- [Registry](../registry/): Fowler's enterprise pattern for a well-known object that finds other objects; a Service Locator is a registry specialized for services.
- [Singleton](../singleton/): locators are often implemented as singletons and inherit their global-state problems.
- [Null Object](../null-object/): a sensible default registration so a missing service does nothing instead of failing.
- [Service Registry](../service-registry/): the distributed cousin that maps service names to network addresses.
- [Plugin](../plugin/): plugins frequently obtain host services through a locator handed to them at load time.
- [Test Double](../test-double/): the fakes you register in the locator during tests.

## References and further reading

- Martin Fowler, "Inversion of Control Containers and the Dependency Injection pattern", martinfowler.com, 2004. The standard comparison of Service Locator and Dependency Injection. <https://martinfowler.com/articles/injection.html>
- Deepak Alur, John Crupi, and Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, 2nd edition, Prentice Hall, 2003. Contains the Service Locator pattern for JNDI lookups.
- Mark Seemann, "Service Locator is an Anti-Pattern", blog.ploeh.dk, 2010. <https://blog.ploeh.dk/2010/02/03/ServiceLocatorisanAnti-Pattern/>
- Mark Seemann and Steven van Deursen, *Dependency Injection Principles, Practices, and Patterns*, Manning, 2019. Treats Service Locator in its anti-patterns chapter. <https://www.manning.com/books/dependency-injection-principles-practices-patterns>
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014, "Service Locator". <https://gameprogrammingpatterns.com/service-locator.html>
- Microsoft, "Dependency injection guidelines", Microsoft Learn. <https://learn.microsoft.com/en-us/dotnet/core/extensions/dependency-injection/guidelines>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, "Registry". <https://martinfowler.com/eaaCatalog/registry.html>
- Wikipedia, "Service locator pattern". <https://en.wikipedia.org/wiki/Service_locator_pattern>
