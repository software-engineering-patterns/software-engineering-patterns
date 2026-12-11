---
title: Separated Interface
slug: separated-interface
category: enterprise-application
kind: pattern
summary: Declare an interface in one package and implement it in another, so the code that uses the interface never depends on the package that implements it.
aliases: []
tags:
  - poeaa
  - modularity
  - dependency-management
  - interfaces
related:
  - dependency-inversion-principle
  - plugin
  - dependency-injection
  - hexagonal-architecture
  - gateway
  - service-stub
  - registry
  - acyclic-dependencies-principle
---

# Separated Interface

## Summary

Separated Interface puts an interface in a different package from its implementation. Usually the interface lives next to the code that calls it (often the domain), and the implementation lives in an outer package that depends on the domain, not the other way around. The pattern turns a dependency that points the wrong way into one that points the right way, without changing what happens at run time.

## Intent

Reduce coupling between packages by letting a client depend only on an interface it owns, while the implementation, and everything the implementation drags in, sits in a package the client never imports.

## Problem

Picture a billing module inside a larger commerce system. When an invoice is issued, billing must deliver it to the customer. The first implementation is the obvious one: the `InvoiceService` imports the team's email client, which wraps an external email provider's HTTP API, and calls it directly.

Months later the costs of that import are visible:

- The billing package now depends on the email package, which depends on an HTTP library, a templating engine, and the provider's configuration. Building or testing billing means building all of that.
- The email package needs `Invoice` to render the message, so it imports billing. You now have a [dependency cycle](https://en.wikipedia.org/wiki/Circular_dependency) between two packages, and the build tool or bundler starts warning about circular imports. (The catalog calls this [Circular Dependency](../circular-dependency/).)
- Finance wants invoices delivered through a customer portal for some customers and by postal mail for others. Each new channel means editing billing.
- Unit tests for invoicing either send real email or patch module imports, which is brittle.

The business rules in billing do not care how an invoice travels. They care that it gets delivered and that they learn the delivery reference. The dependency points from the stable, valuable code toward volatile infrastructure, which is backwards.

## Context and forces

- **Packages have dependency directions.** You want stable, high-value code (domain rules) to depend on nothing volatile, as the [Stable Dependencies Principle](../stable-dependencies-principle/) puts it.
- **Some calls must still go outward.** Domain code really does need to send email, fetch exchange rates, or write files.
- **Cycles are expensive.** A cycle between packages means they must be built, versioned, and reasoned about together, which the [Acyclic Dependencies Principle](../acyclic-dependencies-principle/) forbids.
- **Implementations multiply.** Production, test fakes, and alternative providers each want to satisfy the same contract.
- **Someone must still create the implementation.** Removing the import from the client means another place in the system has to know the concrete class.
- **Indirection costs reading time.** "Go to definition" on an interface shows the contract, not the code that runs.

## Solution

Define an interface for the capability the client needs, and put that interface in the client's package (or, when several clients share it, in a small package of its own). Put the implementation in a different package that depends on the interface's package. At run time the client receives an instance of the implementation, typed as the interface, from something outside both: a constructor argument wired in a composition root, a factory, a [Plugin](../plugin/) lookup, or a [Registry](../registry/).

The participants are:

- **Client**: the code that needs the capability, such as `InvoiceService` in the billing package.
- **Separated interface**: the contract, such as `InvoiceDelivery`, declared where the client can import it without importing anything else.
- **Implementation**: one or more classes in other packages, such as `EmailInvoiceDelivery`, that import the interface and implement it.
- **Assembler**: the code that chooses an implementation and hands it to the client. Fowler points out that this is the remaining coupling: something has to know the concrete class, and the pattern works best when that something is a single, outermost place.

This is the packaging half of the [Dependency Inversion Principle](../dependency-inversion-principle/). The principle says high-level modules should not depend on low-level modules, and both should depend on abstractions owned by the high-level side. Separated Interface is the concrete move that achieves it in your folder structure, and it is the mechanism behind every "port" in [Hexagonal Architecture](../hexagonal-architecture/).

## Structure

```mermaid
flowchart LR
    subgraph billing["package: billing"]
        InvoiceService --> InvoiceDelivery["«interface» InvoiceDelivery"]
    end
    subgraph email["package: email-delivery"]
        EmailInvoiceDelivery
    end
    subgraph app["package: app (composition root)"]
        main
    end
    EmailInvoiceDelivery -. implements .-> InvoiceDelivery
    email --> billing
    app --> billing
    app --> email
```

Billing owns both the service and the interface, and imports nothing from the other packages. The email-delivery package imports billing to implement the interface and to read the `Invoice` type. The application package imports both and connects them. Every arrow points toward billing, so billing can be compiled, tested, and reasoned about on its own.

## Example

The example uses a TypeScript monorepo with three workspace packages. The file paths in the comments show where each piece lives; the import paths are the point.

The billing package declares what it needs, in its own vocabulary:

```typescript
// packages/billing/src/invoice.ts
export interface Invoice {
  readonly number: string;
  readonly customerEmail: string;
  readonly customerName: string;
  readonly totalCents: number;
  readonly currency: string;
  readonly dueDate: Date;
}

// packages/billing/src/invoice-delivery.ts  (the separated interface)
export interface DeliveryReceipt {
  readonly channel: "email" | "portal" | "post";
  readonly reference: string;
}

export interface InvoiceDelivery {
  deliver(invoice: Invoice): Promise<DeliveryReceipt>;
}

// packages/billing/src/invoice-service.ts
import type { Invoice } from "./invoice.js";
import type { InvoiceDelivery, DeliveryReceipt } from "./invoice-delivery.js";

export interface InvoiceLog {
  markIssued(invoiceNumber: string, receipt: DeliveryReceipt): Promise<void>;
}

export class InvoiceService {
  constructor(private readonly delivery: InvoiceDelivery, private readonly log: InvoiceLog) {}

  async issue(invoice: Invoice): Promise<DeliveryReceipt> {
    if (invoice.totalCents <= 0) throw new Error(`Invoice ${invoice.number} has no amount due`);
    const receipt = await this.delivery.deliver(invoice);
    await this.log.markIssued(invoice.number, receipt);
    return receipt;
  }
}

// packages/billing/src/index.ts
export type { Invoice } from "./invoice.js";
export type { InvoiceDelivery, DeliveryReceipt } from "./invoice-delivery.js";
export { InvoiceService, type InvoiceLog } from "./invoice-service.js";
```

Nothing in billing mentions HTTP, email providers, or templates. The implementation lives in a package that depends on billing:

```typescript
// packages/email-delivery/src/email-invoice-delivery.ts
import type { Invoice, InvoiceDelivery, DeliveryReceipt } from "@acme/billing";

export interface EmailApiConfig {
  baseUrl: string;
  apiKey: string;
  fromAddress: string;
}

export class EmailInvoiceDelivery implements InvoiceDelivery {
  constructor(private readonly config: EmailApiConfig) {}

  async deliver(invoice: Invoice): Promise<DeliveryReceipt> {
    const amount = new Intl.NumberFormat("en-US", { style: "currency", currency: invoice.currency })
      .format(invoice.totalCents / 100);

    const response = await fetch(new URL("/v1/messages", this.config.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.config.apiKey}` },
      body: JSON.stringify({
        from: this.config.fromAddress,
        to: invoice.customerEmail,
        subject: `Invoice ${invoice.number}`,
        text: `Hello ${invoice.customerName}, your invoice for ${amount} is due ${invoice.dueDate.toDateString()}.`,
      }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`Email provider rejected invoice ${invoice.number}: ${response.status}`);

    const { id } = (await response.json()) as { id: string };
    return { channel: "email", reference: id };
  }
}
```

The application package is the only place that knows both sides. It picks an implementation and injects it:

```typescript
// packages/app/src/main.ts
import { InvoiceService, type InvoiceLog } from "@acme/billing";
import { EmailInvoiceDelivery } from "@acme/email-delivery";

declare const invoiceLog: InvoiceLog; // backed by the database in the real app

const delivery = new EmailInvoiceDelivery({
  baseUrl: "https://api.mail-provider.example",
  apiKey: "loaded-from-secret-store",
  fromAddress: "billing@acme.example",
});

const invoices = new InvoiceService(delivery, invoiceLog);

const receipt = await invoices.issue({
  number: "INV-2026-0042",
  customerEmail: "pat@example.com",
  customerName: "Pat",
  totalCents: 12_950,
  currency: "USD",
  dueDate: new Date("2026-12-31"),
});
console.log(receipt); // { channel: "email", reference: "msg_..." }
```

Tests for billing never load the email package. A fake that implements the same interface is enough, which is the [Service Stub](../service-stub/) pattern:

```typescript
// packages/billing/test/invoice-service.test.ts
import { InvoiceService, type InvoiceDelivery, type Invoice } from "../src/index.js";

const sent: Invoice[] = [];
const fakeDelivery: InvoiceDelivery = {
  deliver: async (invoice) => {
    sent.push(invoice);
    return { channel: "email", reference: "test-1" };
  },
};
const service = new InvoiceService(fakeDelivery, { markIssued: async () => {} });
// await service.issue(sampleInvoice); then assert on sent
```

When finance asks for portal delivery, a new `PortalInvoiceDelivery` goes in its own package, and the composition root chooses per customer. Billing does not change, and it never learns that the portal exists.

## When to use

- A domain or application package needs to call infrastructure (email, payments, storage, a third-party API) and you want the domain to stay free of that infrastructure's dependencies.
- Two packages have started importing each other, and you need to break the cycle.
- You expect several implementations of one capability: production, test fakes, and alternative vendors.
- The implementation is heavy to build or load (native drivers, large SDKs), and you want the client to compile and test without it.
- You are publishing a library or framework and want third parties to supply implementations of contracts you define.

## When to not use

- Client and implementation live in the same package and always change together. An interface separated from its only implementation by nothing but a file adds ceremony and no decoupling.
- The dependency already points the right way: application code calling a stable, general-purpose library (a date library, a JSON parser) needs no interface of its own.
- There is one implementation, no testing pain, and no realistic second implementation. Wait until one of those appears; this is [You Aren't Gonna Need It](../you-arent-gonna-need-it/).
- The "interface" would simply mirror a vendor SDK method for method. That just moves the coupling; define the contract in the client's terms, or wrap the vendor in a [Gateway](../gateway/) first.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Dependencies point toward stable code; the client builds and tests alone | One more type, and often one more package, to name and maintain |
| Breaks package cycles | The concrete class must still be chosen somewhere, which needs wiring code or a container |
| Many implementations, including test fakes, can satisfy one contract | Navigating from caller to running code takes an extra hop |
| The contract is phrased in the client's vocabulary, not the vendor's | An interface designed too early tends to fit the first implementation and nothing else |
| Implementation packages can be swapped or loaded selectively | Package boundaries must be enforced, or someone will import the implementation directly |

The central tension is between decoupling and directness. Each separated interface buys independence for the client at the cost of an extra abstraction and an assembly step. The payoff is large when the client is valuable and stable and the implementation is volatile or heavy, which describes almost every domain-to-infrastructure call. It is close to zero when both sides are small and change together. Ask which way you want the arrow to point, and introduce the interface only where the current arrow points the wrong way.

## Implementation notes

- **Let the client own the contract.** Name methods in the client's terms (`deliver(invoice)`), not the provider's (`postMessage(payload)`). This keeps the interface stable when you change vendors.
- **Choose where the interface lives.** In the client package is the default. Move it to a separate, tiny contracts package when several unrelated clients use it or when the implementations should not depend on the whole client.
- **Use type-only imports.** In TypeScript, `import type` guarantees the implementation package needs the client package only at compile time for the interface, which keeps bundles small and avoids load-order surprises.
- **Enforce the boundary.** A lint rule (for example, `import/no-restricted-paths` from eslint-plugin-import) or a dependency checker in CI stops someone from importing the implementation back into the client.
- **Keep assembly in one place.** [Dependency Injection](../dependency-injection/) through constructors, wired in one composition root, is the simplest assembler. A [Plugin](../plugin/) reads configuration to choose the implementation; a [Registry](../registry/) or [Service Locator](../service-locator/) lets the client look it up, at the cost of a hidden dependency.
- **Keep interfaces narrow.** One interface per capability the client needs, not one interface for everything a vendor offers. This is the [Interface Segregation Principle](../interface-segregation-principle/).
- **Do not separate every class.** Domain objects calling other domain objects in the same package need no interface.

## Known uses

- JDBC: the `java.sql` interfaces (`Connection`, `Statement`, `ResultSet`) ship with the Java platform, and each database vendor's driver implements them in a separate artifact. Applications compile against the interfaces only.
- SLF4J: application and library code depends on the `slf4j-api` artifact, and the logging implementation (Logback, Log4j, and others) is supplied separately at deployment time.
- OpenTelemetry: the specification separates the API packages that instrumented libraries depend on from the SDK packages that applications install to actually collect and export telemetry.
- Go's code review guidance recommends that interfaces generally belong in the package that uses values of the interface type, not the package that implements them, which is this pattern as a language convention.
- Hexagonal Architecture's ports are separated interfaces owned by the application core, with adapters implementing them in outer packages.

## Related patterns

- [Dependency Inversion Principle](../dependency-inversion-principle/): the principle; Separated Interface is the packaging technique that applies it.
- [Plugin](../plugin/): chooses the implementation of a separated interface from configuration at startup rather than in code.
- [Dependency Injection](../dependency-injection/): the most common way to hand the implementation to the client.
- [Hexagonal Architecture](../hexagonal-architecture/): applies separated interfaces systematically as ports around the application core.
- [Gateway](../gateway/): the implementation behind a separated interface is often a gateway to an external system.
- [Service Stub](../service-stub/): a test implementation of a separated interface that removes a slow or unavailable dependency.
- [Registry](../registry/): one way for the client to find an implementation at run time without importing it.
- [Acyclic Dependencies Principle](../acyclic-dependencies-principle/): separated interfaces are the standard tool for breaking package cycles.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The original catalog entry, "Separated Interface". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Separated Interface", catalog summary on martinfowler.com. <https://martinfowler.com/eaaCatalog/separatedInterface.html>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. The Dependency Inversion Principle and the package principles, including the Acyclic Dependencies Principle.
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017. Component principles and the dependency rule.
- Alistair Cockburn, "Hexagonal Architecture". <https://alistair.cockburn.us/hexagonal-architecture>
- Martin Fowler, "Inversion of Control Containers and the Dependency Injection pattern", martinfowler.com, 2004. Discusses how implementations are assembled behind interfaces. <https://martinfowler.com/articles/injection.html>
- The Go Authors, "Go Code Review Comments", section "Interfaces". <https://go.dev/wiki/CodeReviewComments>
- SLF4J user manual. <https://www.slf4j.org/manual.html>
- OpenTelemetry, "Overview" (specification), describing the API and SDK separation. <https://opentelemetry.io/docs/specs/otel/overview/>
- Wikipedia, "Dependency inversion principle". <https://en.wikipedia.org/wiki/Dependency_inversion_principle>
