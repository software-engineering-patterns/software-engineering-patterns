---
title: Dependency Injection
slug: dependency-injection
category: object-oriented-design
kind: pattern
summary: Give an object the collaborators it needs from the outside, usually through its constructor, instead of letting it create or look them up itself.
aliases:
  - DI
  - Constructor Injection
tags:
  - inversion-of-control
  - testability
  - composition
  - decoupling
related:
  - inversion-of-control
  - service-locator
  - dependency-inversion-principle
  - strategy
  - abstract-factory
  - test-double
  - seam
  - singleton
---

# Dependency Injection

## Summary

Dependency Injection (DI) means an object receives the objects it depends on instead of constructing them or fetching them from a global. The most common form is constructor injection: the class lists its collaborators as constructor parameters, and one place near the program's entry point builds the object graph. DI does not require a framework; a container is an optional convenience on top of plain constructors.

## Also known as

DI, Constructor Injection (for its most common form). Martin Fowler coined the name in his 2004 article "Inversion of Control Containers and the Dependency Injection pattern", choosing it as a more specific label than [Inversion of Control](../inversion-of-control/).

## Intent

Separate the use of a dependency from its creation and configuration, so a class depends only on the abstractions it calls and the decision about which implementation to use lives in one place outside the class.

## Problem

Your subscription billing service has a `RenewalService` that charges customers whose plan renews today. The first version did everything itself:

```typescript
class RenewalService {
  private readonly db = new PostgresSubscriptions(process.env.DATABASE_URL!);
  private readonly payments = new StripeLikeClient(process.env.PAYMENTS_KEY!);
  private readonly mailer = new SmtpMailer("smtp.internal", 587);

  async renewDue(): Promise<void> {
    const due = await this.db.findDueOn(new Date());
    // charge each one, email a receipt
  }
}
```

It works until you try to test it. A unit test for "a declined card puts the subscription into a grace period" needs a real database, real payment credentials, and an SMTP server, and it depends on today's date. You cannot run the same logic against a sandbox payment provider in staging without editing the class. When the payments team switches providers, every class that wrote `new StripeLikeClient(...)` has to change. And nobody can tell from the outside what `RenewalService` needs: its dependencies are buried in field initializers and environment variables.

The class is doing two jobs: the renewal policy, and deciding how the world it runs in is assembled. The second job is the problem.

## Context and forces

- **Business logic should be testable without infrastructure.** Fast tests need [test doubles](../test-double/) for databases, clocks, payment gateways, and mail.
- **Implementations vary by environment.** Production, staging, local development, and tests each want different payment providers, stores, and clocks.
- **Dependencies should be visible.** A reader, a reviewer, and the compiler should all see what a class needs.
- **Object graphs get deep.** A handler needs a service that needs a repository that needs a pool. Someone has to build all of that, once, in the right order, with the right lifetimes.
- **Lifetimes differ.** A connection pool is shared for the process, a unit of work lives for one request, a value object is created per call.
- **Wiring is boilerplate.** Constructing everything by hand gets tedious in large applications, which tempts teams toward containers and their magic.
- **Indirection costs readability.** If "go to definition" lands on an interface and the concrete class is chosen in a config file, newcomers get lost.

## Solution

Have each class declare its dependencies as constructor parameters, typed by the narrowest interface it needs. The class never calls `new` on a collaborator with behavior and never reaches into a global. Then build the object graph in a single place at the edge of the application, which Mark Seemann calls the [Composition Root](https://blog.ploeh.dk/2011/07/28/CompositionRoot/): the `main` function, the server bootstrap, or the test setup.

The participants are:

- **Client (consumer)**: the class that needs services, such as `RenewalService`.
- **Service abstraction**: the interface the client depends on, such as `PaymentGateway`. The client owns this interface, which is the [Dependency Inversion Principle](../dependency-inversion-principle/).
- **Service implementation**: a concrete class, such as an HTTP payment client or an in-memory fake.
- **Injector**: the code that creates implementations and passes them to clients. It is either hand-written (Pure DI) or a DI container.

There are three classic injection styles:

- **Constructor injection**: dependencies are constructor parameters. The object is complete and valid as soon as it exists. Prefer this.
- **Setter (property) injection**: dependencies are assigned after construction. Useful for optional dependencies with a sensible default; risky because the object can be used before it is ready.
- **Method (parameter) injection**: the dependency is passed to the method that uses it, useful when it varies per call (a request context, a cancellation signal).

DI is one specific way to achieve [Inversion of Control](../inversion-of-control/): control over *creating* dependencies moves out of the class. Its main alternative is [Service Locator](../service-locator/), where the class still asks for its dependencies, just from a central registry. With DI the class asks for nothing; it is given what it needs.

## Structure

```mermaid
classDiagram
    class RenewalService {
        -subscriptions: SubscriptionStore
        -payments: PaymentGateway
        -notifier: Notifier
        -clock: Clock
        +renewDue() Promise~RenewalReport~
    }
    class SubscriptionStore {
        <<interface>>
    }
    class PaymentGateway {
        <<interface>>
    }
    class Notifier {
        <<interface>>
    }
    class Clock {
        <<interface>>
    }
    class CompositionRoot {
        +main()
    }
    RenewalService --> SubscriptionStore
    RenewalService --> PaymentGateway
    RenewalService --> Notifier
    RenewalService --> Clock
    SubscriptionStore <|.. PostgresSubscriptionStore
    PaymentGateway <|.. HttpPaymentGateway
    Notifier <|.. EmailNotifier
    Clock <|.. SystemClock
    CompositionRoot ..> RenewalService : constructs
    CompositionRoot ..> PostgresSubscriptionStore : constructs
    CompositionRoot ..> HttpPaymentGateway : constructs
```

`RenewalService` points only at interfaces. The composition root is the one component that knows every concrete class: it creates the implementations and hands them to `RenewalService`'s constructor. Swapping an implementation means editing the root, not the service. Tests play the role of a second composition root that passes fakes.

## Example

Start with the abstractions the service needs. They are small and named after what the service does with them, not after a vendor.

```typescript
interface Subscription {
  id: string;
  customerEmail: string;
  priceCents: number;
  paymentMethodId: string;
  renewsOn: string; // ISO date, YYYY-MM-DD
  status: "active" | "grace" | "canceled";
}

interface SubscriptionStore {
  findDueOn(date: string): Promise<Subscription[]>;
  markRenewed(id: string, nextRenewal: string): Promise<void>;
  markInGrace(id: string): Promise<void>;
}

type ChargeResult = { ok: true; chargeId: string } | { ok: false; reason: string };

interface PaymentGateway {
  charge(paymentMethodId: string, amountCents: number, idempotencyKey: string): Promise<ChargeResult>;
}

interface Notifier {
  send(to: string, subject: string, body: string): Promise<void>;
}

interface Clock {
  today(): string;
}

interface RenewalReport { renewed: number; failed: number }
```

The service receives everything through its constructor. It has no imports of concrete infrastructure.

```typescript
const addMonth = (isoDate: string): string => {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString().slice(0, 10);
};

export class RenewalService {
  constructor(
    private readonly subscriptions: SubscriptionStore,
    private readonly payments: PaymentGateway,
    private readonly notifier: Notifier,
    private readonly clock: Clock,
  ) {}

  async renewDue(): Promise<RenewalReport> {
    const today = this.clock.today();
    const due = await this.subscriptions.findDueOn(today);
    const report: RenewalReport = { renewed: 0, failed: 0 };

    for (const sub of due) {
      const result = await this.payments.charge(sub.paymentMethodId, sub.priceCents, `renewal:${sub.id}:${today}`);
      if (result.ok) {
        await this.subscriptions.markRenewed(sub.id, addMonth(today));
        await this.notifier.send(sub.customerEmail, "Your subscription renewed", `Receipt ${result.chargeId}`);
        report.renewed++;
      } else {
        await this.subscriptions.markInGrace(sub.id);
        await this.notifier.send(sub.customerEmail, "Payment failed", `We could not charge your card: ${result.reason}`);
        report.failed++;
      }
    }
    return report;
  }
}
```

The composition root wires the production graph. This is Pure DI: no container, just constructors. The compiler checks every parameter.

```typescript
// main.ts: the only file that knows the concrete classes.
import { PostgresSubscriptionStore } from "./infra/postgres-subscriptions.js";
import { HttpPaymentGateway } from "./infra/http-payment-gateway.js";
import { EmailNotifier } from "./infra/email-notifier.js";
import { createPool } from "./infra/db.js";

const systemClock: Clock = { today: () => new Date().toISOString().slice(0, 10) };

async function main(): Promise<void> {
  const pool = await createPool(process.env.DATABASE_URL ?? "postgres://localhost/billing");
  const renewals = new RenewalService(
    new PostgresSubscriptionStore(pool),
    new HttpPaymentGateway(process.env.PAYMENTS_URL ?? "https://payments.example", process.env.PAYMENTS_KEY ?? ""),
    new EmailNotifier({ host: "smtp.internal", port: 587 }),
    systemClock,
  );

  const report = await renewals.renewDue();
  console.log(`Renewed ${report.renewed}, failed ${report.failed}`);
  await pool.end();
}

await main();
```

A test is just a different composition root. No mocking library, no module patching, no environment variables:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

test("a declined card moves the subscription into grace", async () => {
  const sub: Subscription = {
    id: "sub_1", customerEmail: "ana@example.com", priceCents: 1_200,
    paymentMethodId: "pm_declines", renewsOn: "2026-03-01", status: "active",
  };
  const graced: string[] = [];
  const sent: string[] = [];

  const service = new RenewalService(
    {
      findDueOn: async () => [sub],
      markRenewed: async () => assert.fail("should not renew"),
      markInGrace: async (id) => void graced.push(id),
    },
    { charge: async () => ({ ok: false, reason: "card_declined" }) },
    { send: async (_to, subject) => void sent.push(subject) },
    { today: () => "2026-03-01" },
  );

  const report = await service.renewDue();

  assert.deepEqual(report, { renewed: 0, failed: 1 });
  assert.deepEqual(graced, ["sub_1"]);
  assert.deepEqual(sent, ["Payment failed"]);
});
```

When the graph grows to hundreds of classes, a container can automate the wiring. In TypeScript, containers such as InversifyJS, tsyringe, and the one in NestJS read constructor parameter types through decorator metadata or explicit tokens. The design of `RenewalService` does not change at all; only the composition root does. That is the test of good DI: your classes should not know whether a container exists.

## When to use

- A class talks to anything slow, nondeterministic, or external: databases, HTTP services, queues, the file system, the clock, random numbers.
- You need different implementations per environment (sandbox versus live payments, in-memory versus real storage).
- You want unit tests that run in milliseconds and do not need a network.
- A class's behavior should be configurable with a [Strategy](../strategy/) chosen at startup.
- You are building an application with a clear entry point where the whole object graph can be assembled.
- Several components should share one instance of a resource (a pool, a cache) without making it a global [Singleton](../singleton/).

## When to not use

- The collaborator is a stable, pure, in-process helper such as a date formatter, a `Money` value type, or a parsing function. Import it and call it; injecting it adds parameters without adding a seam anyone will use.
- The object is a value or entity rather than a service. Entities should be created with their data, not with repositories injected into them.
- A script or small CLI tool has one implementation of everything and no tests that need fakes. Hard-wired code is shorter and clearer.
- You are tempted to introduce a container to manage a dozen classes. Pure DI in a composition root is simpler until the wiring itself becomes a burden.
- You cannot control construction (some framework-instantiated objects). Then a narrowly scoped [Service Locator](../service-locator/) at that boundary may be the pragmatic choice.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Dependencies are explicit in the constructor signature | Constructors can grow long, and the composition root becomes a large file |
| Unit tests pass simple fakes, no module mocking needed | More interfaces and indirection; "go to definition" lands on an abstraction |
| Implementations can change per environment without touching consumers | Containers add magic: wiring errors may appear at run time instead of compile time |
| Shared resources and lifetimes are managed in one place | Lifetime mistakes (a request-scoped object captured by a singleton) are subtle bugs |
| Encourages small classes that depend on narrow abstractions | Overuse produces interfaces with exactly one implementation and no test that needs another |

The central tension is between explicitness and convenience. Constructor injection makes every dependency visible, which is its main virtue, and that visibility shows up as long parameter lists and a large wiring file. Containers hide the wiring to recover convenience, and in doing so can hide the very dependencies DI was supposed to expose. Prefer Pure DI until the wiring hurts, keep the container (if any) confined to the composition root, and treat a constructor with eight parameters as a design signal that the class does too much, not as a reason to switch to a locator.

## Implementation notes

- **Prefer constructor injection.** It makes invalid states unrepresentable: an object without its dependencies cannot exist. Use setter injection only for genuinely optional dependencies, and give them a [Null Object](../null-object/) default.
- **Keep the container at the root.** If application classes call `container.resolve(...)`, you have built a [Service Locator](../service-locator/), with its hidden dependencies, on top of a DI tool.
- **Mind lifetimes.** Containers typically offer singleton (one per process), scoped (one per request), and transient (new each time) lifetimes. A singleton that holds a scoped dependency (a "captive dependency") silently shares one request's state with every request.
- **Inject factories for runtime values.** When a dependency needs data only known at call time (a tenant ID), inject a factory function or an [Abstract Factory](../abstract-factory/) rather than the container.
- **Avoid injecting configuration bags.** Pass the specific values a class needs, or a small typed settings object, not the whole `process.env`.
- **Treat a long constructor as a smell.** Many parameters usually mean too many responsibilities. Split the class, or group cohesive dependencies behind a facade.
- **Wrap time and randomness.** A `Clock` or `IdGenerator` dependency is cheap and makes time-dependent logic testable; it is often the first [seam](../seam/) worth adding to legacy code.
- **In TypeScript, interfaces vanish at run time.** Containers cannot resolve an interface type by itself, so they need tokens (symbols or classes) and usually the `emitDecoratorMetadata` compiler option. Pure DI sidesteps this.

## Known uses

- Spring Framework's IoC container is built around constructor and setter injection of beans.
- Microsoft.Extensions.DependencyInjection is the built-in container for ASP.NET Core and .NET generic hosts, with singleton, scoped, and transient lifetimes.
- Angular has a hierarchical injector; components and services declare dependencies through constructors or the `inject()` function.
- NestJS, a Node.js server framework, resolves providers into controllers and services through constructor injection.
- Google Guice (runtime, reflection-based) and Dagger (compile-time code generation) are widely used Java containers.
- InversifyJS and Microsoft's tsyringe provide containers for TypeScript applications.

## Related patterns

- [Inversion of Control](../inversion-of-control/): the broader principle; DI is the form of IoC that applies to obtaining dependencies.
- [Service Locator](../service-locator/): the main alternative; the class pulls dependencies from a registry instead of having them pushed in.
- [Dependency Inversion Principle](../dependency-inversion-principle/): says what to depend on (abstractions owned by the high-level module); DI is how those abstractions get their implementations.
- [Strategy](../strategy/): a strategy is usually delivered to its context by DI.
- [Abstract Factory](../abstract-factory/): inject a factory when the client must create dependencies at run time.
- [Test Double](../test-double/): DI is what makes substituting fakes, stubs, and mocks straightforward.
- [Seam](../seam/): a constructor parameter is an object seam, the place where behavior can change without editing the class.
- [Singleton](../singleton/): DI replaces global singletons with single instances that are created once and passed around.

## References and further reading

- Martin Fowler, "Inversion of Control Containers and the Dependency Injection pattern", martinfowler.com, 2004. The article that named the pattern and compared it with Service Locator. <https://martinfowler.com/articles/injection.html>
- Mark Seemann and Steven van Deursen, *Dependency Injection Principles, Practices, and Patterns*, Manning, 2019. The most thorough treatment, including Pure DI, lifetimes, and anti-patterns. <https://www.manning.com/books/dependency-injection-principles-practices-patterns>
- Mark Seemann, "Composition Root", blog.ploeh.dk, 2011. <https://blog.ploeh.dk/2011/07/28/CompositionRoot/>
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. Covers the Dependency Inversion Principle.
- Michael Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Shows how parameterizing constructors creates seams for testing.
- Microsoft, "Dependency injection in .NET", Microsoft Learn. <https://learn.microsoft.com/en-us/dotnet/core/extensions/dependency-injection/overview>
- Angular, "Dependency injection in Angular". <https://angular.dev/guide/di>
- Spring Framework reference documentation, "Introduction to the Spring IoC Container and Beans". <https://docs.spring.io/spring-framework/reference/core/beans/introduction.html>
- Wikipedia, "Dependency injection". <https://en.wikipedia.org/wiki/Dependency_injection>
