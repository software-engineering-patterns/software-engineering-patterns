---
title: Abstract Factory
slug: abstract-factory
category: object-oriented-design
kind: pattern
summary: Provide one interface for creating a whole family of related objects, so client code gets a matching set without naming any concrete class.
aliases:
  - Kit
tags:
  - gof
  - creational
  - polymorphism
  - dependency-inversion
related:
  - factory-method
  - builder
  - prototype
  - singleton
  - bridge
  - dependency-injection
  - plugin
  - dependency-inversion-principle
---

# Abstract Factory

## Summary

Abstract Factory gives client code one object whose job is to create a family of related products: a connection and a matching command, a button and a matching scrollbar, a charge client and a matching webhook verifier. The client asks the factory for each product through an interface and never names a concrete class. Swap the factory and you swap the whole family at once, with a guarantee that the pieces fit together.

## Also known as

Kit. The [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) book (often called the Gang of Four or GoF book) lists Kit as the alias, after the "WidgetKit" classes in the InterViews toolkit that inspired it.

## Intent

Provide an interface for creating families of related or dependent objects without specifying their concrete classes. The emphasis is on the word "families": one factory, several products, and a rule that you never mix products from different families.

## Problem

Say you run the payments service for a marketplace. You started with one payment provider. Now finance wants a second provider for European customers, and the test suite needs a fake provider that never touches the network. Each provider brings three things your code uses: a client that captures charges, a client that issues refunds, and a verifier that checks the signature on incoming webhooks.

Those three objects are not independent. They share credentials, an API version, and a base URL. A refund issued through provider B for a charge captured by provider A fails at best and gets you a support ticket at worst. A webhook from provider A verified with provider B's signing scheme is rejected, so orders sit unpaid.

The first version of the code picks each piece separately:

```typescript
const charges = region === "eu" ? new ContosoChargeClient(cfg) : new NorthwindChargeClient(cfg);
// ...200 lines later, in another file
const refunds = provider === "contoso" ? new ContosoRefundClient(cfg) : new NorthwindRefundClient(cfg);
// ...and in the webhook handler
const verifier = process.env.PAYMENTS === "contoso" ? new ContosoVerifier(secret) : new NorthwindVerifier(secret);
```

Three conditionals, three different flags, and nothing that stops them from disagreeing. Adding the fake provider means finding every one of them. Adding a third real provider means doing it again. That is [Shotgun Surgery](../shotgun-surgery/), and the bug it invites (a mismatched pair) only shows up in production.

## Context and forces

- **Products come in families.** Some objects only work correctly with their siblings, and the system must never combine members of different families.
- **The family is chosen once.** Configuration, the tenant, the region, or the test harness decides the family at startup or per request; the rest of the code should not care.
- **Client code should depend on abstractions.** Business logic should talk to "a refund client", not to "the Contoso refund client", in line with the [Dependency Inversion Principle](../dependency-inversion-principle/).
- **New families arrive more often than new product kinds.** Adding a provider is common. Adding a fourth kind of object every provider must supply is rare.
- **Construction details are messy.** Each family needs its own credentials, URLs, and setup, and you want that knowledge in one place.
- **Every interface has a price.** A factory interface plus one concrete factory per family is real code to maintain.

## Solution

Declare an abstract factory interface with one creation method per product kind. Write one concrete factory per family; each creates only that family's products, built with that family's shared configuration. The client receives a factory (usually through its constructor) and asks it for products, seeing only the product interfaces.

The participants are:

- **Abstract factory**: declares the creation methods, for example `PaymentProviderFactory` with `createChargeClient()`, `createRefundClient()`, and `createWebhookVerifier()`.
- **Concrete factories**: one per family, such as `NorthwindFactory`, `ContosoFactory`, and `FakePaymentsFactory`.
- **Abstract products**: one interface per product kind, such as `ChargeClient`.
- **Concrete products**: the family-specific implementations.
- **Client**: code that uses only the abstract factory and abstract products.

Each creation method in an abstract factory is often a [Factory Method](../factory-method/). The difference is scale and intent: a factory method creates one product and is overridden by a subclass, while an abstract factory is an object you pass around that creates a coordinated set. The whole design rests on [polymorphism](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)): the client calls `createRefundClient()`, and the factory it holds decides which class answers.

## Structure

```mermaid
classDiagram
    class PaymentProviderFactory {
        <<interface>>
        +createChargeClient() ChargeClient
        +createRefundClient() RefundClient
        +createWebhookVerifier() WebhookVerifier
    }
    class NorthwindFactory
    class ContosoFactory
    class ChargeClient {
        <<interface>>
        +capture(req) Promise~ChargeResult~
    }
    class RefundClient {
        <<interface>>
        +refund(chargeId, amount) Promise~RefundResult~
    }
    class WebhookVerifier {
        <<interface>>
        +verify(body, signature) boolean
    }
    class PaymentService
    PaymentProviderFactory <|.. NorthwindFactory
    PaymentProviderFactory <|.. ContosoFactory
    NorthwindFactory ..> NorthwindChargeClient : creates
    NorthwindFactory ..> NorthwindRefundClient : creates
    ContosoFactory ..> ContosoChargeClient : creates
    ContosoFactory ..> ContosoRefundClient : creates
    ChargeClient <|.. NorthwindChargeClient
    ChargeClient <|.. ContosoChargeClient
    RefundClient <|.. NorthwindRefundClient
    RefundClient <|.. ContosoRefundClient
    PaymentService --> PaymentProviderFactory : uses
    PaymentService --> ChargeClient
    PaymentService --> RefundClient
```

`PaymentService` holds a `PaymentProviderFactory` and depends on the three product interfaces. Each concrete factory creates its own family's products (verifiers are omitted from the diagram for space). Because a concrete factory can only create its own products, a mixed pair cannot be constructed through the factory. Adding a provider means one new concrete factory and its products; nothing on the client side changes.

## Example

The product interfaces describe what the service needs, not what any provider's API looks like.

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

interface ChargeRequest { orderId: string; amountCents: number; currency: string; cardToken: string }
interface ChargeResult { chargeId: string; status: "captured" | "declined" }
interface RefundResult { refundId: string; status: "pending" | "succeeded" }

interface ChargeClient { capture(req: ChargeRequest): Promise<ChargeResult> }
interface RefundClient { refund(chargeId: string, amountCents: number): Promise<RefundResult> }
interface WebhookVerifier { verify(rawBody: string, signature: string): boolean }

interface PaymentProviderFactory {
  readonly provider: string;
  createChargeClient(): ChargeClient;
  createRefundClient(): RefundClient;
  createWebhookVerifier(): WebhookVerifier;
}
```

One concrete family. The factory owns the shared configuration, so the three products cannot disagree about the base URL, API version, or keys.

```typescript
interface NorthwindConfig { baseUrl: string; apiKey: string; webhookSecret: string }

class NorthwindFactory implements PaymentProviderFactory {
  readonly provider = "northwind";
  constructor(private readonly cfg: NorthwindConfig) {}

  private async post<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(new URL(path, this.cfg.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.cfg.apiKey}`, "nw-version": "2024-06" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) throw new Error(`northwind ${path} failed: ${res.status}`);
    return (await res.json()) as T;
  }

  createChargeClient(): ChargeClient {
    return {
      capture: async (req) => {
        const r = await this.post<{ id: string; state: string }>("/charges", {
          reference: req.orderId, amount: req.amountCents, currency: req.currency, source: req.cardToken,
        });
        return { chargeId: r.id, status: r.state === "succeeded" ? "captured" : "declined" };
      },
    };
  }

  createRefundClient(): RefundClient {
    return {
      refund: async (chargeId, amountCents) => {
        const r = await this.post<{ id: string; state: string }>("/refunds", { charge: chargeId, amount: amountCents });
        return { refundId: r.id, status: r.state === "succeeded" ? "succeeded" : "pending" };
      },
    };
  }

  createWebhookVerifier(): WebhookVerifier {
    const secret = this.cfg.webhookSecret;
    return {
      verify(rawBody, signature) {
        const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
        return expected.length === signature.length && timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
      },
    };
  }
}
```

A second family for tests. It records calls in memory, which makes it as useful as any production factory:

```typescript
class FakePaymentsFactory implements PaymentProviderFactory {
  readonly provider = "fake";
  readonly captured: ChargeRequest[] = [];
  readonly refunded: Array<{ chargeId: string; amountCents: number }> = [];

  createChargeClient(): ChargeClient {
    return {
      capture: async (req) => {
        this.captured.push(req);
        return { chargeId: `ch_${this.captured.length}`, status: req.cardToken === "tok_declined" ? "declined" : "captured" };
      },
    };
  }
  createRefundClient(): RefundClient {
    return { refund: async (chargeId, amountCents) => { this.refunded.push({ chargeId, amountCents }); return { refundId: "re_1", status: "succeeded" }; } };
  }
  createWebhookVerifier(): WebhookVerifier {
    return { verify: (_body, signature) => signature === "valid" };
  }
}
```

The client only sees the abstract factory. It asks for its products once and keeps them:

```typescript
class PaymentService {
  private readonly charges: ChargeClient;
  private readonly refunds: RefundClient;

  constructor(private readonly payments: PaymentProviderFactory) {
    this.charges = payments.createChargeClient();
    this.refunds = payments.createRefundClient();
  }

  async pay(orderId: string, amountCents: number, cardToken: string): Promise<ChargeResult> {
    return this.charges.capture({ orderId, amountCents, currency: "USD", cardToken });
  }

  async cancel(chargeId: string, amountCents: number): Promise<RefundResult> {
    return this.refunds.refund(chargeId, amountCents);
  }
}

// Composition root: the only place that knows which family is in use.
function paymentsFor(env: Record<string, string | undefined>): PaymentProviderFactory {
  switch (env.PAYMENTS_PROVIDER) {
    case "northwind":
      return new NorthwindFactory({ baseUrl: env.NW_URL!, apiKey: env.NW_KEY!, webhookSecret: env.NW_WEBHOOK_SECRET! });
    case "fake":
      return new FakePaymentsFactory();
    default:
      throw new Error(`Unknown payments provider: ${env.PAYMENTS_PROVIDER}`);
  }
}

const fake = new FakePaymentsFactory();
const service = new PaymentService(fake);
const charge = await service.pay("ord_1042", 2_599, "tok_visa");
await service.cancel(charge.chargeId, 2_599);
console.log(fake.captured.length, fake.refunded); // 1 [ { chargeId: 'ch_1', amountCents: 2599 } ]
```

Notice what is missing from `PaymentService`: no provider names, no URLs, no conditionals. The `switch` in `paymentsFor` is the one place where configuration becomes a family, and it is exactly where a [Dependency Injection](../dependency-injection/) container would do the same job.

## When to use

- Several objects must be used together and come in interchangeable sets: database drivers (connection, command, parameter), cloud providers (storage, queue, secrets), UI themes or platforms (button, menu, dialog).
- You need to switch the whole set based on configuration, tenant, region, or platform, and a mismatched combination would be a bug.
- You want a fake or in-memory family for tests that can replace the real one in a single line.
- You ship a library and want users to supply their own family of implementations as a [Plugin](../plugin/).
- The product kinds are stable while the list of families grows.

## When to not use

- You only create one kind of object. A [Factory Method](../factory-method/), a plain function, or constructor injection is enough.
- There is only one family and no realistic second one. The interface is [Speculative Generality](../speculative-generality/).
- The products do not actually depend on each other. If any charge client works with any refund client, inject them separately and skip the coordinating factory.
- The set of product kinds changes often. Each new kind means a new method on the interface and an implementation in every concrete factory.
- The family is fixed at build time and a module import or bundler alias already picks the right implementation.
- You need to assemble one complex object step by step. That is [Builder](../builder/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Guarantees products from one family are used together | Adding a new product kind touches the interface and every concrete factory |
| Clients depend only on interfaces, not concrete classes | More types: one factory per family plus one class per product per family |
| Swapping a whole family is a one-line change at the composition root | Indirection hides which concrete class runs, which slows down debugging |
| Family-specific configuration lives in one place | Factories can grow into grab-bags of unrelated creation methods |
| Test families make integration-style tests fast and deterministic | Products with family-specific features must still fit a lowest-common-denominator interface |

The central tension is between adding families and adding product kinds. Abstract Factory makes the first cheap and the second expensive, which is the right deal when providers, platforms, or environments multiply while the set of things you need from each stays put. If you find yourself adding a method to the factory every sprint, the axis of change is the other one, and you would be better off injecting products individually.

## Implementation notes

- **Factories are often single instances.** One factory per family is usually enough, so it is tempting to make it a [Singleton](../singleton/). Prefer creating one instance at the composition root and passing it in; a global factory brings all the testing problems of global state.
- **Prototype-based factories.** Instead of one subclass per family, a factory can hold a [Prototype](../prototype/) of each product and clone it on request. This trades classes for configuration and suits cases where families differ only in data.
- **Avoid the "kind" parameter trap.** A single `create(kind: string)` method is flexible but throws away type safety. In TypeScript, if you go that way, use a mapped type such as `create<K extends keyof Products>(kind: K): Products[K]` so callers still get the right product type.
- **Functions are fine.** A factory can be a plain object literal of creation functions. TypeScript's structural typing checks it against the interface just as well as a class.
- **Decide on sharing.** Should `createChargeClient()` return a new client each time or a shared one? Either is fine; document it, since clients holding connections or pools care.
- **Test each family against one contract.** Write a single test suite that takes a `PaymentProviderFactory` and run it against every concrete factory, including the fake. That keeps the fake honest.
- **Relationship with Bridge.** Abstract Factory often creates and configures a [Bridge](../bridge/): the factory picks the implementation side and hands it to the abstraction.

## Known uses

- ADO.NET's `DbProviderFactory` creates matching `DbConnection`, `DbCommand`, and `DbParameter` objects for a given database provider.
- Java AWT's `Toolkit` historically created the platform-specific peer objects behind each widget.
- Java's XML APIs, such as `javax.xml.parsers.DocumentBuilderFactory`, pick an implementation at run time and produce parsers that belong to it.
- The Design Patterns book cites the InterViews toolkit's "Kit" classes and ET++ window system abstractions as motivating examples for look-and-feel families.

## Related patterns

- [Factory Method](../factory-method/): creates one product through subclassing; an abstract factory is often a bundle of factory methods.
- [Builder](../builder/): assembles one complex object step by step; Abstract Factory returns finished products from a family immediately.
- [Prototype](../prototype/): an alternative way to implement a factory, by cloning configured instances instead of subclassing.
- [Singleton](../singleton/): concrete factories are often needed once, but passing one instance around beats a global.
- [Bridge](../bridge/): an abstract factory can create and configure the implementation side of a bridge.
- [Dependency Injection](../dependency-injection/): the usual way a client receives its factory; a container can play the factory role itself.
- [Plugin](../plugin/): an abstract factory is a natural extension point for third-party families.
- [Dependency Inversion Principle](../dependency-inversion-principle/): the principle the pattern applies to object creation.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Abstract Factory.
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. The factory chapter contrasts Factory Method and Abstract Factory.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. See "Encapsulate Classes with Factory".
- Martin Fowler, "Inversion of Control Containers and the Dependency Injection pattern", 2004. <https://martinfowler.com/articles/injection.html>
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. Covers factories as a tool for dependency inversion.
- Microsoft, "DbProviderFactory Class", .NET API documentation. <https://learn.microsoft.com/en-us/dotnet/api/system.data.common.dbproviderfactory>
- Refactoring.Guru, "Abstract Factory". <https://refactoring.guru/design-patterns/abstract-factory>
- Wikipedia, "Abstract factory pattern". <https://en.wikipedia.org/wiki/Abstract_factory_pattern>
