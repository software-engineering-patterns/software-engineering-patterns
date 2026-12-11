---
title: Extension Interface
slug: extension-interface
category: object-oriented-design
kind: pattern
summary: Let a component export several separate interfaces and let clients ask at run time for the one they need, so the component can grow new capabilities without breaking existing clients.
aliases: []
tags:
  - posa
  - components
  - interface-design
  - versioning
related:
  - extension-object
  - interface-segregation-principle
  - role-object
  - adapter
  - plugin
  - component-configurator
  - separated-interface
  - open-closed-principle
---

# Extension Interface

## Summary

With Extension Interface, a component does not present one ever-growing interface. It presents several small ones, each describing one role or capability, plus a root interface through which a client asks "do you support this?" and gets back either that interface or a clear "no". New capabilities arrive as new interfaces, old interfaces never change, and clients only depend on the parts they use. Microsoft's [Component Object Model](https://en.wikipedia.org/wiki/Component_Object_Model) (COM), with `IUnknown::QueryInterface`, is the best-known example.

## Intent

Allow multiple interfaces to be exported by a component, to prevent bloating of interfaces and breaking of client code when developers extend or modify the functionality of the component. This is close to the wording in *Pattern-Oriented Software Architecture, Volume 2* (POSA2).

## Problem

Suppose your commerce platform integrates several payment providers behind a `PaymentProvider` interface. At first it had two methods: `authorize` and `capture`. Then the card processor added refunds, so `refund` joined the interface. Then subscriptions, so `createSubscription` and `cancelSubscription`. Then dispute handling. Then 3-D Secure challenges.

Now there are twelve methods, and most providers implement only some of them. The bank-transfer provider used in two European markets cannot do subscriptions or disputes, so its class is full of methods that throw `new Error("not supported")`. Callers cannot tell from the type which methods will work; they find out in production. The refund screen in the back office calls `provider.refund` for a bank transfer and gets an exception that the support agent does not understand.

Versioning is worse. The card processor releases a refunds API that supports partial refunds with reason codes. Changing `refund(paymentId)` to `refund(paymentId, amount, reason)` breaks every caller and every provider at once. Adding `refundV2` beside it makes the interface uglier still. Every change to the one big interface ripples through every implementation and every client, which is exactly what the [Interface Segregation Principle](../interface-segregation-principle/) warns against.

## Context and forces

- **Components grow.** Providers, drivers, and services keep acquiring capabilities after their first release.
- **Not every implementation supports every capability.** A fat interface forces fake implementations that fail at run time.
- **Published interfaces must stay stable.** Clients built against an interface must keep working when the component evolves.
- **Clients want minimal dependencies.** A refund screen should depend on refunds, not on subscriptions and disputes.
- **Capabilities must be discoverable at run time.** Which provider is in use, and what it supports, is often only known after configuration.
- **Discovery has a cost.** Every query is a run-time check the compiler cannot do for you, and every interface is another type to name and document.

## Solution

Split the component's functionality into separate extension interfaces, each cohesive around one role. Give every component a root interface whose single essential operation is to return a requested extension interface by its identifier, or report that it is not supported. Clients start from the root (or from any extension interface, which also gives access to the root), query for the capability they need, and use it. When the component needs a new or changed capability, you add a new extension interface with a new identifier and leave existing ones untouched.

The participants are:

- **Component**: the implementation, which may realize many extension interfaces.
- **Extension interfaces**: small, role-specific interfaces such as `Charges`, `Refunds`, and `Subscriptions`. Once published, they do not change.
- **Root interface**: the query operation (and, in POSA2's version, lifecycle operations such as reference counting) that every component supports.
- **Interface identifiers**: unique keys for each extension interface. COM uses [globally unique identifiers](https://en.wikipedia.org/wiki/Universally_unique_identifier) (GUIDs); in TypeScript, a typed token works well.
- **Component factory**: creates components and returns an initial interface to clients.
- **Client**: queries for and uses extension interfaces, handling the "not supported" case explicitly.

In TypeScript, you can keep discovery type-safe by giving each identifier a phantom type parameter, so that querying with the `Refunds` token returns `Refunds | undefined` with no casts in client code.

## Structure

```mermaid
classDiagram
    class ComponentRoot {
        <<interface>>
        +queryExtension(id) Extension
        +supportedExtensions() string[]
    }
    class Charges {
        <<interface>>
        +authorize(request)
        +capture(authorizationId)
    }
    class Refunds {
        <<interface>>
        +refund(paymentId)
    }
    class PartialRefunds {
        <<interface>>
        +refundAmount(paymentId, cents, reason)
    }
    class Subscriptions {
        <<interface>>
        +subscribe(plan)
    }
    class CardProcessor
    class BankTransferProvider
    ComponentRoot <|.. CardProcessor
    ComponentRoot <|.. BankTransferProvider
    CardProcessor ..> Charges : provides
    CardProcessor ..> Refunds : provides
    CardProcessor ..> PartialRefunds : provides
    CardProcessor ..> Subscriptions : provides
    BankTransferProvider ..> Charges : provides
    BankTransferProvider ..> Refunds : provides
```

Both providers implement the root interface. The card processor provides four extension interfaces, the bank-transfer provider two. A client that needs partial refunds asks for `PartialRefunds`; the card processor returns it, the bank-transfer provider returns nothing, and the client takes its fallback path. The original `Refunds` interface still exists unchanged, so older clients keep working.

## Example

First, the identifiers and the root interface. The `ExtensionId<T>` type carries the interface type, so queries are checked by the compiler.

```typescript
export interface ExtensionId<T> {
  readonly key: symbol;
  readonly name: string;
  readonly __type?: T; // phantom: never set, only used for type inference
}

export function defineExtension<T>(name: string): ExtensionId<T> {
  return { key: Symbol(name), name };
}

export interface ComponentRoot {
  queryExtension<T>(id: ExtensionId<T>): T | undefined;
  supportedExtensions(): string[];
}

/** Helper base class: components register what they provide once, in the constructor. */
export abstract class ExtensibleComponent implements ComponentRoot {
  private readonly provided = new Map<symbol, { name: string; impl: unknown }>();

  protected provide<T>(id: ExtensionId<T>, impl: T): void {
    this.provided.set(id.key, { name: id.name, impl });
  }

  queryExtension<T>(id: ExtensionId<T>): T | undefined {
    return this.provided.get(id.key)?.impl as T | undefined;
  }

  supportedExtensions(): string[] {
    return [...this.provided.values()].map((p) => p.name);
  }
}
```

Next, the published extension interfaces. Notice that partial refunds arrive as a new interface rather than a changed `Refunds`:

```typescript
export interface Charges {
  authorize(request: { orderId: string; amountCents: number; currency: string }): Promise<{ authorizationId: string }>;
  capture(authorizationId: string): Promise<{ paymentId: string }>;
}

export interface Refunds {
  refund(paymentId: string): Promise<{ refundId: string }>;
}

export type RefundReason = "duplicate" | "fraudulent" | "requested_by_customer";

export interface PartialRefunds {
  refundAmount(paymentId: string, amountCents: number, reason: RefundReason): Promise<{ refundId: string }>;
}

export interface Subscriptions {
  subscribe(customerId: string, planId: string): Promise<{ subscriptionId: string }>;
  cancel(subscriptionId: string): Promise<void>;
}

export const ChargesExt = defineExtension<Charges>("payments.charges/1");
export const RefundsExt = defineExtension<Refunds>("payments.refunds/1");
export const PartialRefundsExt = defineExtension<PartialRefunds>("payments.partial-refunds/1");
export const SubscriptionsExt = defineExtension<Subscriptions>("payments.subscriptions/1");
```

Two components with different capabilities. Each implements only what it can actually do, with no methods that throw "not supported":

```typescript
class CardProcessor extends ExtensibleComponent {
  constructor(private readonly api: CardApiClient) {
    super();
    this.provide(ChargesExt, {
      authorize: (r) => this.api.post("/authorizations", r),
      capture: (id) => this.api.post(`/authorizations/${id}/capture`, {}),
    });
    this.provide(RefundsExt, { refund: (paymentId) => this.api.post("/refunds", { paymentId }) });
    this.provide(PartialRefundsExt, {
      refundAmount: (paymentId, amountCents, reason) => this.api.post("/refunds", { paymentId, amountCents, reason }),
    });
    this.provide(SubscriptionsExt, {
      subscribe: (customerId, planId) => this.api.post("/subscriptions", { customerId, planId }),
      cancel: async (id) => { await this.api.post(`/subscriptions/${id}/cancel`, {}); },
    });
  }
}

class BankTransferProvider extends ExtensibleComponent {
  constructor(private readonly bank: BankGateway) {
    super();
    this.provide(ChargesExt, {
      authorize: async (r) => ({ authorizationId: await this.bank.createMandate(r.orderId, r.amountCents) }),
      capture: async (id) => ({ paymentId: await this.bank.collect(id) }),
    });
    this.provide(RefundsExt, { refund: async (paymentId) => ({ refundId: await this.bank.reverse(paymentId) }) });
  }
}

interface CardApiClient { post<T>(path: string, body: object): Promise<T> }
interface BankGateway {
  createMandate(orderId: string, amountCents: number): Promise<string>;
  collect(mandateId: string): Promise<string>;
  reverse(paymentId: string): Promise<string>;
}
```

A client that needs a capability asks for it and handles absence on purpose. The back-office refund flow prefers partial refunds, falls back to full refunds when the whole amount is being returned, and otherwise opens a manual task:

```typescript
async function refundFromBackOffice(
  provider: ComponentRoot,
  payment: { id: string; amountCents: number },
  refundCents: number,
  reason: RefundReason,
): Promise<string> {
  const partial = provider.queryExtension(PartialRefundsExt);
  if (partial) {
    return (await partial.refundAmount(payment.id, refundCents, reason)).refundId;
  }

  const full = provider.queryExtension(RefundsExt);
  if (full && refundCents === payment.amountCents) {
    return (await full.refund(payment.id)).refundId;
  }

  return openManualRefundTask(payment.id, refundCents, reason);
}

declare function openManualRefundTask(paymentId: string, cents: number, reason: RefundReason): Promise<string>;
declare const providers: Record<string, ComponentRoot>;

// The admin UI only shows the "Partial refund" button where it will work.
const canPartiallyRefund = providers["sepa-transfer"]?.queryExtension(PartialRefundsExt) !== undefined;
```

When the card processor later adds a refunds API with metadata, you publish `payments.partial-refunds/2` as a new identifier and interface. Components that support it provide both versions; clients upgrade when they are ready.

## When to use

- A component's capabilities grow over time and you must not break clients built against earlier versions.
- Different implementations of the same component type support different subsets of functionality.
- Clients are developed independently of components (third-party drivers, providers, or extensions) and need to discover capabilities at run time.
- You are designing a binary or cross-language component model, where interfaces are contracts that cannot be recompiled together.
- One interface is turning into a "fat interface" full of methods that some implementations cannot honor.

## When to not use

- All implementations support the same operations. A single, cohesive interface is simpler and fully checked by the compiler.
- You control every client and every implementation and can change them together. Refactor the interface instead of versioning it.
- You want to add behavior to existing objects from outside, without the component's cooperation. That is [Extension Object](../extension-object/), where extensions are attached and managed separately.
- An object needs to take on different roles over its lifetime, depending on context. [Role Object](../role-object/) models roles explicitly as attached objects.
- The real need is converting one interface to another for a single client. Use an [Adapter](../adapter/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Existing interfaces never change, so old clients keep working | Clients must handle "not supported" at run time, which the compiler cannot force |
| Implementations provide only what they truly support | More interfaces and identifiers to name, document, and version |
| Clients depend only on the capabilities they use | Querying adds indirection and a small run-time cost |
| Capabilities are discoverable, enabling adaptive UIs and fallbacks | Hard to see a component's full surface without querying or reading docs |
| Supports independent evolution of components and clients | Identity rules (does querying twice return the same object?) must be defined and honored |

The central tension is between static safety and independent evolution. A single interface lets the compiler check every call, and works well when everything ships together. Extension interfaces give up some of that checking in exchange for components and clients that can evolve on different schedules. Use typed identifiers to recover as much safety as possible, and keep the number of extension interfaces proportional to real variation among implementations.

## Implementation notes

- **Treat published interfaces as immutable.** Changing an interface after publishing it defeats the pattern. Add a new identifier instead, and put a version in the name.
- **Define query rules.** COM specifies that queries are reflexive, symmetric, and transitive, and that querying for the root always returns the same identity. Write down equivalent rules for your component model.
- **Use typed tokens, not strings.** A phantom-typed identifier, as in the example, ties the token to the interface so callers need no casts.
- **Provide a capability listing.** `supportedExtensions()` helps admin tools, diagnostics, and tests, even though clients should still query rather than parse the list.
- **Consider lifecycle.** POSA2's root interface includes reference counting so components know when they can be destroyed. In garbage-collected languages you can usually drop this, but components holding connections may still need an explicit `dispose`.
- **Keep discovery out of hot loops.** Query once, keep the reference, and use it many times.
- **Test the matrix.** For each client, test with a component that supports the capability and one that does not, so the fallback path is exercised.

## Known uses

- Microsoft COM, where every interface derives from `IUnknown` and `QueryInterface` returns other interfaces by GUID; POSA2 cites COM as the primary known use.
- The CORBA Component Model (CCM), whose components expose multiple "facets" that clients navigate between.
- Eclipse's `IAdaptable` interface, whose `getAdapter(Class)` method returns an object implementing a requested type or `null`.
- OpenGL and Vulkan extension mechanisms, which let applications query whether a driver supports a named extension before using it.
- The Language Server Protocol's capability negotiation, in which clients and servers announce which optional features they support.

## Related patterns

- [Extension Object](../extension-object/): attaches extensions to objects from outside and manages them separately; Extension Interface is provided by the component itself.
- [Interface Segregation Principle](../interface-segregation-principle/): the principle behind splitting one fat interface into role interfaces.
- [Role Object](../role-object/): models context-specific roles as separate objects attached to a core object.
- [Adapter](../adapter/): an extension interface is sometimes implemented as an internal adapter over the component's core.
- [Plugin](../plugin/) and [Component Configurator](../component-configurator/): load components whose capabilities clients then discover through extension interfaces.
- [Separated Interface](../separated-interface/): publishes interfaces in a package separate from their implementations, which suits independently versioned extension interfaces.
- [Open-Closed Principle](../open-closed-principle/): new capabilities are added as new interfaces, without modifying published ones.

## References and further reading

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. The canonical Extension Interface description. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Don Box, *Essential COM*, Addison-Wesley, 1998. A deep explanation of `IUnknown`, `QueryInterface`, and interface-based component design.
- Microsoft, "IUnknown::QueryInterface(REFIID,void**)", Win32 documentation. <https://learn.microsoft.com/en-us/windows/win32/api/unknwn/nf-unknwn-iunknown-queryinterface(q)>
- Microsoft, "The Component Object Model". <https://learn.microsoft.com/en-us/windows/win32/com/the-component-object-model>
- Erich Gamma, "Extension Object", in Robert C. Martin, Dirk Riehle, and Frank Buschmann (editors), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998. The closely related pattern for attaching extensions externally.
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. Discusses the Interface Segregation Principle.
- Eclipse documentation, "IAdaptable". <https://help.eclipse.org/latest/topic/org.eclipse.platform.doc.isv/reference/api/org/eclipse/core/runtime/IAdaptable.html>
- Wikipedia, "Component Object Model". <https://en.wikipedia.org/wiki/Component_Object_Model>
