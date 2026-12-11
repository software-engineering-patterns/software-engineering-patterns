---
title: Extension Object
slug: extension-object
category: object-oriented-design
kind: pattern
summary: Let an object gain new interfaces after the fact by attaching separate extension objects that clients look up by key, instead of widening the object's own interface.
aliases:
  - Extension
  - Adaptable Object
tags:
  - plop
  - structural
  - extensibility
  - interfaces
related:
  - extension-interface
  - role-object
  - visitor
  - decorator
  - adapter
  - interface-segregation-principle
  - open-closed-principle
  - plugin
---

# Extension Object

## Summary

Extension Object lets a class support interfaces it was never designed for. The class (the subject) exposes one small lookup method, such as `getExtension(key)`, and separate extension objects implement the extra interfaces on its behalf. Clients that need a capability ask for it, get an object or nothing, and the subject's own interface stays small no matter how many modules want something from it.

## Also known as

Extension, and Adaptable Object in the Eclipse world, where the same idea appears as `IAdaptable.getAdapter`. Microsoft's [Component Object Model](https://en.wikipedia.org/wiki/Component_Object_Model) (COM) uses a close relative, `QueryInterface`, which this catalog describes as [Extension Interface](../extension-interface/).

## Intent

Anticipate that an object's interface will need to be extended in the future, and allow additional interfaces to be defined for it without changing its class, its existing clients, or the interfaces it already has. Erich Gamma framed the pattern this way in *Pattern Languages of Program Design 3*: you cannot predict every interface clients will want, so make "ask for an interface" a first-class operation.

## Problem

Picture the product catalog at the center of a retail platform. The `Product` class started with a SKU, a name, a price, and a weight. Then several teams arrived, each with a legitimate need:

- The international shipping team needs a customs declaration: a Harmonized System (HS) tariff code, a country of origin, and a declared value per unit.
- The subscriptions team needs a billing interval and a renewal price for products sold as subscriptions.
- The marketplace team needs seller payout rules for third-party products.

The easy path is to add all of it to `Product`. After a year the class has forty fields, most of them optional, and every team edits the same file. Code that only wants a price now drags in customs and payout types. Half the products are not subscriptions, so `renewalPriceCents` is `undefined` most of the time, and every caller must remember to check. A new team cannot add its capability without a release of the core catalog package.

Subclassing does not help either. A product can be both international and a subscription, so you would need `InternationalSubscriptionProduct` and every other combination, which is the [Combinatorial Explosion](../combinatorial-explosion/) smell. And the capabilities are often known only at run time, after the product has been loaded from the database.

What you want is for `Product` to say "here is how to ask me for more" and nothing else, while each team owns its capability in its own module.

## Context and forces

- **The core abstraction must stay stable.** Many clients depend on `Product`. Each change ripples through all of them.
- **New capabilities keep arriving, often from other teams or plugins.** The owner of the core class cannot and should not anticipate them all.
- **Capabilities are optional and partial.** Only some objects support a given capability, so a wide interface would be full of methods that throw or return nothing.
- **Clients know what they need.** The customs module knows it needs a customs declaration. It does not need, or want, the rest.
- **Type safety still matters.** Looking things up by key is a step away from static typing, and you want to give back as little safety as possible.
- **Indirection costs readers.** A lookup call hides which code runs, and a missing extension shows up at run time rather than compile time.

## Solution

Give the subject a single, generic way to be asked for an extension, and put each extra interface in its own object.

The participants, following Gamma's description, are:

- **Subject**: the class being extended (`Product`). It declares `getExtension(key)`, which returns an extension object or nothing.
- **Extension**: the base type all extensions share, often just a marker or a back-reference to the subject.
- **Abstract extension**: the interface for one capability, such as `CustomsDeclaration`. Clients program against this.
- **Concrete extension**: the implementation for one kind of subject, such as `ProductCustomsDeclaration`. It usually holds a reference to the subject and reads its data.
- **Client**: code that asks the subject for a capability and uses it if present.

Extensions can be created eagerly and stored on the subject, created lazily on first request, or produced by factories registered from outside the subject's module. The last option is the one that makes the pattern scale across teams: the customs module registers "how to build a customs declaration for a product", and the core catalog never imports customs code.

Extension Object sits near several patterns that also add behavior without editing a class. [Decorator](../decorator/) wraps an object and keeps its interface the same; Extension Object adds a different interface beside it. [Visitor](../visitor/) adds operations across a fixed class hierarchy; Extension Object adds interfaces to a class whose operations must stay open. [Role Object](../role-object/) is a specialization where each extension models a role the subject plays in a business context, such as customer or supplier, with its own state and lifecycle.

## Structure

```mermaid
classDiagram
    class Product {
        +sku: string
        +getExtension~T~(key) T or undefined
    }
    class ExtensionRegistry {
        +register~T~(key, factory)
        +create~T~(key, product) T or undefined
    }
    class CustomsDeclaration {
        <<interface>>
        +hsCode() string
        +countryOfOrigin() string
    }
    class Subscription {
        <<interface>>
        +billingInterval() string
        +renewalPriceCents() number
    }
    class ProductCustomsDeclaration
    class ProductSubscription
    class InvoiceBuilder
    Product --> ExtensionRegistry : asks for factories
    CustomsDeclaration <|.. ProductCustomsDeclaration
    Subscription <|.. ProductSubscription
    ProductCustomsDeclaration --> Product : reads
    ProductSubscription --> Product : reads
    InvoiceBuilder --> Product : getExtension(Customs)
    InvoiceBuilder ..> CustomsDeclaration : uses
```

A client such as `InvoiceBuilder` holds a `Product` and calls `getExtension(Customs)`. The product checks its cache, then asks the registry whether any module has registered a factory for that key. If so, the factory builds a `ProductCustomsDeclaration` wrapped around the product, the product caches it, and the client receives it typed as `CustomsDeclaration`. If no factory exists, or the factory decides this product does not qualify, the client receives `undefined` and handles the absence.

## Example

The trickiest part in TypeScript is keeping the lookup type-safe. A typed key object does that: the key carries the extension's type as a phantom type parameter, so `getExtension(Customs)` returns `CustomsDeclaration | undefined` without a cast at the call site.

```typescript
// Core catalog module: knows nothing about customs or subscriptions.
export class ExtensionKey<T> {
  declare readonly __type: T; // phantom, never set at run time
  constructor(readonly name: string) {}
}

type Factory<S, T> = (subject: S) => T | undefined;

export class ExtensionRegistry<S> {
  readonly #factories = new Map<ExtensionKey<unknown>, Factory<S, unknown>>();

  register<T>(key: ExtensionKey<T>, factory: Factory<S, T>): void {
    if (this.#factories.has(key)) throw new Error(`Extension already registered: ${key.name}`);
    this.#factories.set(key, factory);
  }

  create<T>(key: ExtensionKey<T>, subject: S): T | undefined {
    const factory = this.#factories.get(key) as Factory<S, T> | undefined;
    return factory?.(subject);
  }
}

export interface ProductData {
  sku: string;
  name: string;
  priceCents: number;
  weightGrams: number;
  attributes: Readonly<Record<string, string>>;
}

export class Product {
  readonly #cache = new Map<ExtensionKey<unknown>, unknown>();

  constructor(readonly data: ProductData, private readonly registry: ExtensionRegistry<Product>) {}

  get sku(): string { return this.data.sku; }

  getExtension<T>(key: ExtensionKey<T>): T | undefined {
    if (this.#cache.has(key)) return this.#cache.get(key) as T | undefined;
    const extension = this.registry.create(key, this);
    this.#cache.set(key, extension);
    return extension;
  }
}

export const productExtensions = new ExtensionRegistry<Product>();
```

The customs team owns its interface and its implementation. The factory returns `undefined` for products that lack the attributes customs needs, so "this product cannot be shipped abroad" is expressed as a missing extension rather than a half-filled object.

```typescript
// Customs module.
export interface CustomsDeclaration {
  hsCode(): string;
  countryOfOrigin(): string;
  declaredValueCents(quantity: number): number;
}

export const Customs = new ExtensionKey<CustomsDeclaration>("customs");

class ProductCustomsDeclaration implements CustomsDeclaration {
  constructor(private readonly product: Product, private readonly hs: string, private readonly origin: string) {}
  hsCode() { return this.hs; }
  countryOfOrigin() { return this.origin; }
  declaredValueCents(quantity: number) { return this.product.data.priceCents * quantity; }
}

productExtensions.register(Customs, (product) => {
  const { hsCode, originCountry } = product.data.attributes;
  return hsCode && originCountry ? new ProductCustomsDeclaration(product, hsCode, originCountry) : undefined;
});

// Subscriptions module.
export interface Subscription {
  billingInterval(): "monthly" | "yearly";
  renewalPriceCents(): number;
}

export const Subscriptions = new ExtensionKey<Subscription>("subscription");

productExtensions.register(Subscriptions, (product) => {
  const interval = product.data.attributes.billingInterval;
  if (interval !== "monthly" && interval !== "yearly") return undefined;
  const discount = interval === "yearly" ? 0.85 : 1;
  return {
    billingInterval: () => interval,
    renewalPriceCents: () => Math.round(product.data.priceCents * discount),
  };
});
```

Clients ask for exactly what they need and handle absence explicitly:

```typescript
interface InvoiceLine { product: Product; quantity: number }

function buildCommercialInvoice(lines: InvoiceLine[]) {
  return lines.map(({ product, quantity }) => {
    const customs = product.getExtension(Customs);
    if (!customs) throw new Error(`${product.sku} has no customs data and cannot ship internationally`);
    return {
      sku: product.sku,
      hsCode: customs.hsCode(),
      origin: customs.countryOfOrigin(),
      valueCents: customs.declaredValueCents(quantity),
    };
  });
}

const kettle = new Product(
  { sku: "KETTLE-01", name: "Steel kettle", priceCents: 4_999, weightGrams: 1_200,
    attributes: { hsCode: "8516.71", originCountry: "DE" } },
  productExtensions,
);
const coffeeClub = new Product(
  { sku: "COFFEE-CLUB", name: "Coffee of the month", priceCents: 2_400, weightGrams: 500,
    attributes: { billingInterval: "yearly" } },
  productExtensions,
);

console.log(buildCommercialInvoice([{ product: kettle, quantity: 2 }]));
// [{ sku: "KETTLE-01", hsCode: "8516.71", origin: "DE", valueCents: 9998 }]

const renewal = coffeeClub.getExtension(Subscriptions)?.renewalPriceCents();
console.log(renewal); // 2040
console.log(coffeeClub.getExtension(Customs)); // undefined
```

Notice what did not happen: `Product` never imported `CustomsDeclaration` or `Subscription`, and a fourth team can add its own key and factory without a change to the catalog module.

## When to use

- A widely used class keeps attracting optional, team-specific methods, and you want those capabilities owned by the teams that need them.
- Capabilities apply to only some instances and are best modeled as "present or absent" rather than as nullable fields.
- Third parties or plugins must add interfaces to your objects without access to your source, as in IDEs and extensible editors.
- The set of capabilities is open-ended, so you cannot list them all in a union type or a fixed interface.
- You want clients to depend on narrow, role-specific interfaces, in line with the [Interface Segregation Principle](../interface-segregation-principle/).

## When to not use

- The capabilities are few and stable. Add them to the class, or split the class, and let the compiler check every call.
- Every instance supports the capability. Then it belongs in the subject's own interface, and a lookup that can fail only adds noise.
- You need to add new operations across a closed set of classes. [Visitor](../visitor/) is the better fit there.
- You only want to add behavior around existing methods, such as logging or caching. Use [Decorator](../decorator/) or a [Proxy](../proxy/).
- The "extensions" carry business state with their own lifecycle, such as a person being a customer and an employee. [Role Object](../role-object/) models that more directly.
- Your team leans on static analysis to find every use of a feature. String-keyed lookups defeat "find references"; if you cannot use typed keys, think twice.

## Trade-offs

| Pros | Cons |
| --- | --- |
| The subject's interface stays small and stable | Callers must handle a missing extension at run time |
| New interfaces are added without editing the subject or its existing clients | Behavior is scattered across modules, which makes the whole picture harder to see |
| Each team owns its capability, its code, and its tests | Registration order and module loading become part of correctness |
| Capabilities can depend on instance data, not just class | Lookup and caching add a little overhead and memory per object |
| Clients depend only on the narrow interface they use | Easy to overuse, turning a clear model into a bag of loosely typed parts |

The central tension is between a stable, small core and discoverability. A class with every method on it is easy to read and hard to change; a class with `getExtension` is easy to change and harder to read, because the answer to "what can a product do?" now lives in a registry populated by many modules. Use typed keys, keep a single registry per subject type, and document which modules register which keys, so the flexibility does not cost you the ability to reason about the system.

## Implementation notes

- **Typed keys beat strings.** Gamma's original used string names. In TypeScript, a key object with a phantom type gives you a typed result and makes "find references" work. Symbols also work if you pair them with a typed lookup table.
- **Decide on caching deliberately.** Caching an extension per subject is cheap and keeps identity stable, but a cached extension can go stale if the subject's data changes. Either make subjects immutable or invalidate the cache on change.
- **Cache negative results too.** The example stores `undefined` so a repeated failed lookup does not rerun the factory.
- **Keep the registry explicit.** A module-level registry is convenient but behaves like [global data](../global-data/). Passing the registry into the subject, as the example does, keeps tests isolated: each test can build its own registry with only the extensions it needs.
- **Do not let extensions mutate the subject behind its back.** An extension should read the subject or hold its own state. If an extension needs to change core data, go through the subject's public methods.
- **Return absence, not exceptions.** "Not supported" is a normal answer. Reserve exceptions for genuine failures inside a factory.
- **Test the contract.** For each key, test the factory against a representative subject, including the case where it returns nothing. Test clients with a hand-built subject whose registry returns a fake extension.

## Known uses

- The Eclipse platform's `IAdaptable` interface declares `getAdapter(Class)`, and its `IAdapterManager` lets plugins register adapter factories for types they do not own. This is Extension Object with the class object as the typed key.
- Microsoft's COM `IUnknown::QueryInterface` lets a client ask any component for another interface by identifier; it is the closely related [Extension Interface](../extension-interface/) form.
- Robert C. Martin presents the pattern, with a worked example, alongside Visitor and its variants in *Agile Software Development, Principles, Patterns, and Practices*.

## Related patterns

- [Extension Interface](../extension-interface/): the component itself exports several interfaces that clients navigate between; Extension Object attaches separate objects to an existing class.
- [Role Object](../role-object/): a domain-focused specialization in which each extension is a role with its own state, added and removed over the subject's life.
- [Visitor](../visitor/): adds operations to a stable class hierarchy; Extension Object adds interfaces to a class whose clients keep changing.
- [Decorator](../decorator/): adds behavior while keeping the same interface; Extension Object adds a different interface.
- [Adapter](../adapter/): a concrete extension is often an adapter from the subject to the interface the client expects.
- [Interface Segregation Principle](../interface-segregation-principle/): Extension Object is one way to give each client a narrow interface.
- [Open-Closed Principle](../open-closed-principle/): the subject stays closed to modification while its set of interfaces stays open.
- [Plugin](../plugin/): plugins frequently contribute their capabilities as registered extension factories.

## References and further reading

- Erich Gamma, "Extension Object", in Robert C. Martin, Dirk Riehle, and Frank Buschmann (eds.), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998. The original description of the pattern.
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. Covers Extension Object together with Visitor, Acyclic Visitor, and Decorator.
- Douglas Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. Describes the related Extension Interface pattern.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Background on Adapter, Decorator, and Visitor.
- Eclipse documentation, "IAdaptable". <https://help.eclipse.org/latest/topic/org.eclipse.platform.doc.isv/reference/api/org/eclipse/core/runtime/IAdaptable.html>
- Wikipedia, "Component Object Model". <https://en.wikipedia.org/wiki/Component_Object_Model>
- Wikipedia, "Expression problem". Frames the tension between adding operations and adding types that Extension Object and Visitor address from opposite sides. <https://en.wikipedia.org/wiki/Expression_problem>
