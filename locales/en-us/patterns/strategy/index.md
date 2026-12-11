---
title: Strategy
slug: strategy
category: object-oriented-design
kind: pattern
summary: Define a family of interchangeable algorithms behind one interface so the code that uses them can pick one at run time without knowing how it works.
aliases:
  - Policy
tags:
  - gof
  - behavioral
  - polymorphism
  - composition
related:
  - state
  - template-method
  - command
  - decorator
  - open-closed-principle
  - composition-over-inheritance
  - replace-conditional-logic-with-strategy
  - higher-order-function
---

# Strategy

## Summary

Strategy puts each variant of an algorithm in its own object behind a shared interface, and lets the code that needs the algorithm (the context) hold a reference to whichever variant applies. Swapping behavior becomes a matter of passing a different object, not editing a growing `if`/`switch` block. In TypeScript, a strategy is often just a function with a well-chosen type.

## Also known as

Policy. The name comes from the [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) book, which lists Policy as an alias; C++ developers also know "policy-based design", a compile-time cousin built on templates.

## Intent

Define a family of algorithms, encapsulate each one, and make them interchangeable, so the algorithm can vary independently of the clients that use it. That is close to the book's own wording, and it holds up well three decades later.

## Problem

Picture the checkout service of an online store. It needs a shipping quote for every cart. In the first release there was one rule: a flat $5.99. Then the business added free shipping over $75. Then heavy items needed weight-based pricing. Then a premium carrier needed a live quote from its API, and the marketplace team wanted sellers to choose their own rule.

The function now looks like this:

```typescript
async function quoteShipping(cart: Cart, method: string): Promise<number> {
  if (method === "flat") return cart.subtotalCents >= 7_500 ? 0 : 599;
  if (method === "weight") return 300 + Math.ceil(cart.weightGrams / 500) * 150;
  if (method === "express") {
    const res = await fetch(/* carrier API */ "...");
    // 40 lines of request building, parsing, and error handling
  }
  // ...and three more branches, each with its own edge cases
  throw new Error("unknown method");
}
```

Every new rule means editing this function, retesting every branch, and merging around other teams who are editing it too. The carrier integration drags HTTP concerns into code that should be about prices. Unit tests for the flat rate have to step around the network branch. Worst of all, the same `method` string is switched on in the order confirmation email and the admin dashboard, so each new rule touches three places. This is the [Repeated Switches](../repeated-switches/) smell, and it is the classic doorway into Strategy.

## Context and forces

- **The algorithms vary, the surrounding workflow does not.** Checkout always needs a quote, then a total, then a payment. Only the quoting rule changes.
- **New variants keep arriving.** Product, sales, and partners invent rules faster than you can release the core service.
- **Variants have different dependencies.** One needs a rate table, another an HTTP client, another nothing at all. Mixing those dependencies in one function makes everything hard to construct and test.
- **The choice is made at run time.** Configuration, the customer, the seller, or an experiment decides which rule applies.
- **Callers should not care.** The checkout flow should not know whether a price came from arithmetic or a remote call.
- **Indirection has a cost.** Every interface is one more thing to name, find, and read. Two stable branches rarely justify one.

## Solution

Extract the varying algorithm behind an interface. Write one implementation per variant. Give the context a reference to an implementation (usually through its constructor, which is plain [Dependency Injection](../dependency-injection/)) and have it delegate the varying step to that reference. Selection happens once, at the edge of the system, instead of being repeated in every branch of the workflow.

The participants are:

- **Strategy**: the interface common to all variants, for example `ShippingStrategy` with a `quote(cart)` method.
- **Concrete strategies**: the individual algorithms, such as `FlatRateShipping` or `CarrierApiShipping`.
- **Context**: the object that uses a strategy, such as `Checkout`. It owns the workflow and calls the strategy for the varying step. It may pass the data the strategy needs or pass itself so the strategy can pull what it needs.
- **Client** (or a factory or registry): decides which concrete strategy the context gets.

The underlying mechanism is [polymorphism](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)): the context calls one method and the object behind it decides what happens. Strategy is also the textbook case for [Composition over Inheritance](../composition-over-inheritance/). Instead of subclassing `Checkout` into `FlatRateCheckout` and `ExpressCheckout`, you compose one `Checkout` with different quoting objects, and you can change the composition at run time.

## Structure

```mermaid
classDiagram
    class Checkout {
        -shipping: ShippingStrategy
        +total(cart) Promise~Total~
    }
    class ShippingStrategy {
        <<interface>>
        +quote(cart) Promise~Quote~
    }
    class FlatRateShipping {
        +quote(cart) Promise~Quote~
    }
    class WeightBasedShipping {
        +quote(cart) Promise~Quote~
    }
    class CarrierApiShipping {
        +quote(cart) Promise~Quote~
    }
    Checkout o--> ShippingStrategy : delegates to
    ShippingStrategy <|.. FlatRateShipping
    ShippingStrategy <|.. WeightBasedShipping
    ShippingStrategy <|.. CarrierApiShipping
```

The `Checkout` context holds one `ShippingStrategy`. When it computes a total it asks that strategy for a quote and carries on with its own workflow (tax, rounding, totals). Each concrete strategy implements the interface in its own way and brings its own dependencies. The arrow from `Checkout` points at the interface only, so adding a fourth strategy changes nothing in `Checkout`, which is the [Open-Closed Principle](../open-closed-principle/) at work.

## Example

The example keeps the shipping domain from the problem. The strategy interface is small and asynchronous, because one variant needs the network and the interface must fit the most demanding variant.

```typescript
interface CartLine { sku: string; quantity: number; unitPriceCents: number; weightGrams: number }

interface Cart {
  lines: readonly CartLine[];
  destinationCountry: string;
}

interface ShippingQuote {
  amountCents: number;
  carrier: string;
  estimatedDays: number;
}

interface ShippingStrategy {
  readonly id: string;
  quote(cart: Cart): Promise<ShippingQuote>;
}

const subtotal = (cart: Cart) =>
  cart.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
const weight = (cart: Cart) =>
  cart.lines.reduce((sum, l) => sum + l.weightGrams * l.quantity, 0);

class FlatRateShipping implements ShippingStrategy {
  readonly id = "flat";
  constructor(private readonly feeCents: number, private readonly freeOverCents: number) {}

  async quote(cart: Cart): Promise<ShippingQuote> {
    const free = subtotal(cart) >= this.freeOverCents;
    return { amountCents: free ? 0 : this.feeCents, carrier: "postal", estimatedDays: 5 };
  }
}

class WeightBasedShipping implements ShippingStrategy {
  readonly id = "weight";
  constructor(private readonly baseCents: number, private readonly perHalfKiloCents: number) {}

  async quote(cart: Cart): Promise<ShippingQuote> {
    const units = Math.ceil(weight(cart) / 500);
    return { amountCents: this.baseCents + units * this.perHalfKiloCents, carrier: "ground", estimatedDays: 4 };
  }
}

class CarrierApiShipping implements ShippingStrategy {
  readonly id = "express";
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async quote(cart: Cart): Promise<ShippingQuote> {
    const response = await fetch(new URL("/v2/rates", this.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ country: cart.destinationCountry, grams: weight(cart) }),
      signal: AbortSignal.timeout(1_500),
    });
    if (!response.ok) throw new Error(`carrier rate request failed: ${response.status}`);
    const body = (await response.json()) as { price_cents: number; transit_days: number };
    return { amountCents: body.price_cents, carrier: "express-co", estimatedDays: body.transit_days };
  }
}
```

The context knows the workflow and nothing about how quotes are made:

```typescript
interface Total { subtotalCents: number; shippingCents: number; taxCents: number; totalCents: number }

class Checkout {
  constructor(private readonly shipping: ShippingStrategy, private readonly taxRate: number) {}

  async total(cart: Cart): Promise<Total> {
    const subtotalCents = subtotal(cart);
    const { amountCents: shippingCents } = await this.shipping.quote(cart);
    const taxCents = Math.round((subtotalCents + shippingCents) * this.taxRate);
    return { subtotalCents, shippingCents, taxCents, totalCents: subtotalCents + shippingCents + taxCents };
  }
}
```

Selection happens once, at the edge. A registry maps the customer's choice to a strategy, so the string `"express"` is interpreted in exactly one place:

```typescript
const strategies = new Map<string, ShippingStrategy>(
  [
    new FlatRateShipping(599, 7_500),
    new WeightBasedShipping(300, 150),
    new CarrierApiShipping("https://rates.express-co.example", "secret-from-config"),
  ].map((s) => [s.id, s]),
);

function checkoutFor(methodId: string): Checkout {
  const strategy = strategies.get(methodId);
  if (!strategy) throw new Error(`Unknown shipping method: ${methodId}`);
  return new Checkout(strategy, 0.08);
}

const cart: Cart = {
  destinationCountry: "US",
  lines: [{ sku: "KETTLE-01", quantity: 1, unitPriceCents: 4_999, weightGrams: 1_200 }],
};

const total = await checkoutFor("weight").total(cart);
console.log(total); // { subtotalCents: 4999, shippingCents: 750, taxCents: 460, totalCents: 6209 }
```

Because a TypeScript function is a value, you do not always need classes. When a strategy has no state and one operation, a function type is the lighter form of the same pattern, and every [higher-order function](https://en.wikipedia.org/wiki/Higher-order_function) that takes a callback is using it:

```typescript
type SortStrategy = (a: CartLine, b: CartLine) => number;

const byPrice: SortStrategy = (a, b) => a.unitPriceCents - b.unitPriceCents;
const byWeight: SortStrategy = (a, b) => b.weightGrams - a.weightGrams;

// Pack heaviest items first; show cheapest first on the receipt.
const packingOrder = cart.lines.toSorted(byWeight);
const receiptOrder = cart.lines.toSorted(byPrice);
```

Tests get simpler too. `Checkout` can be tested with a two-line fake strategy and no network, and each concrete strategy can be tested on its own without a checkout:

```typescript
const fixed: ShippingStrategy = { id: "test", quote: async () => ({ amountCents: 1_000, carrier: "test", estimatedDays: 1 }) };
const result = await new Checkout(fixed, 0.1).total(cart);
// result.totalCents === Math.round(4_999 + 1_000 + 599.9) === 6599
```

## When to use

- You have several variants of one algorithm (pricing, sorting, routing, retry policy, compression, authentication) and the set is growing.
- A conditional on a type code or mode string decides the algorithm, and the same conditional appears in several places.
- The variants have different dependencies, and you want each one constructible and testable on its own.
- The algorithm must be chosen or swapped at run time, from configuration, user input, a tenant setting, or an experiment.
- You want third parties or other teams to add variants without editing your core code (a plugin point).
- A family of related classes differs only in one behavior; collapse them into one class plus strategies.

## When to not use

- There are two variants and no sign of a third. An `if` is clearer than an interface, two classes, and a registry. Wait for the [Rule of Three](../rule-of-three/).
- The variants need wildly different inputs. If `quote` would need a different argument list per variant, the abstraction is fake and callers will end up type-checking the strategy anyway.
- The behavior should change automatically as the object's own state changes. That is [State](../state/), where the object swaps its own behavior; with Strategy, the client chooses.
- Only one step of a fixed skeleton varies and the variants are naturally subclasses. [Template Method](../template-method/) can be simpler, at the cost of inheritance.
- Variation is speculative. Building strategy interfaces for algorithms nobody has asked to vary is [Speculative Generality](../speculative-generality/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Removes repeated conditionals; each variant lives in one place | More types and files; the flow is harder to follow by reading top to bottom |
| New variants are added without editing the context | Clients must know enough about the variants to choose one |
| Each variant is small, focused, and unit-testable alone | The interface must suit every variant, so it can become too wide or too vague |
| Behavior can be swapped at run time and composed with other objects | Data passed to strategies that do not need it, or strategies reaching back into the context, adds coupling |
| Context tests use trivial fakes instead of real dependencies | Indirection makes "go to definition" land on an interface instead of the code that runs |

The central tension is between flexibility and directness. A `switch` statement shows every rule in one screen, which is pleasant when there are three stable rules and painful when there are twelve owned by four teams. Strategy trades that single readable place for many small, isolated places with a clean seam between them. Make the trade when change is real and recurring, keep the interface as narrow as the hardest variant allows, and put the selection logic in one obvious spot so readers can still find which strategy runs.

## Implementation notes

- **Decide how data flows.** Either the context passes the data each call needs (simple, decoupled, but the signature must fit every variant) or it passes itself so strategies can pull data (flexible, but couples strategies to the context). Prefer passing data; reach for the second only when variants need very different subsets.
- **Prefer functions for single-method, stateless strategies.** A `type Comparator = (a, b) => number` is a strategy with no ceremony. Switch to classes or objects when a strategy needs configuration, several methods, or an identity (like the `id` above).
- **Make the strategy optional when there is a sensible default.** A context with a default strategy is easy to use and still open to replacement. A [Null Object](../null-object/) strategy (for example, "no discount") often removes a nullable check.
- **Keep selection in one place.** A `Map` registry, a factory, or your dependency injection container should own the mapping from configuration to strategy. If you find `instanceof FlatRateShipping` in the context, the abstraction has leaked.
- **Use the type system to keep the set closed or open on purpose.** If the variants are a closed set you own, a union of string literals plus a `Record<ShippingMethodId, ShippingStrategy>` makes the compiler flag a missing strategy. If outside code should add variants, expose the interface and a registration function instead.
- **Stateless strategies can be shared.** A single instance can serve every context and every request. Strategies with mutable state must not be shared across concurrent requests.
- **Test both sides.** Test each concrete strategy as a pure unit, test the context with a fake strategy, and keep one integration test that runs the real wiring.
- **Arrive by refactoring.** You rarely need to start with Strategy. [Replace Conditional Logic with Strategy](../replace-conditional-logic-with-strategy/) and [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/) describe the safe, stepwise route from the `switch` to the pattern.

## Known uses

- JavaScript's `Array.prototype.sort` and Java's `Collections.sort` take a comparison function or `Comparator`, the most widely used strategy in practice.
- .NET collections accept `IComparer<T>` and `IEqualityComparer<T>` implementations to change ordering and equality.
- Passport.js, the Node.js authentication middleware, calls its authentication mechanisms "strategies" and loads one per provider (local password, OAuth, SAML, and so on).
- Java's `java.util.concurrent.ThreadPoolExecutor` takes a `RejectedExecutionHandler` that decides what happens when the pool is saturated.
- Java AWT and Swing containers delegate component placement to a `LayoutManager`, a strategy for layout.
- The Design Patterns book cites line-breaking strategies in the ET++ and InterViews toolkits as its motivating example.

## Related patterns

- [State](../state/): the same structure, but the object switches its own behavior as its state changes; with Strategy, the client chooses.
- [Template Method](../template-method/): varies part of an algorithm through inheritance; Strategy varies the whole algorithm through composition.
- [Command](../command/): also wraps behavior in an object, but to request an action later, queue it, or undo it, rather than to choose among algorithms.
- [Decorator](../decorator/): changes an object's "skin" by wrapping it; Strategy changes its "guts" by replacing an inner part (the Design Patterns book's own contrast).
- [Open-Closed Principle](../open-closed-principle/): Strategy is one of the most direct ways to keep a module open for extension and closed for modification.
- [Composition over Inheritance](../composition-over-inheritance/): the design principle Strategy puts into practice.
- [Replace Conditional Logic with Strategy](../replace-conditional-logic-with-strategy/): the refactoring that introduces the pattern into existing code.
- [Higher-Order Function](../higher-order-function/): the functional form of Strategy, where the algorithm is simply a function argument.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Strategy.
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. Chapter 1 introduces design patterns through Strategy.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. See "Replace Conditional with Polymorphism". <https://martinfowler.com/books/refactoring.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. See "Replace Conditional Logic with Strategy".
- Joshua Bloch, *Effective Java*, 2nd edition, Addison-Wesley, 2008, Item 21, "Use function objects to represent strategies".
- Peter Norvig, "Design Patterns in Dynamic Languages", 1996. Shows how first-class functions make many patterns, Strategy included, nearly invisible. <https://norvig.com/design-patterns/>
- Refactoring.Guru, "Strategy". <https://refactoring.guru/design-patterns/strategy>
- Wikipedia, "Strategy pattern". <https://en.wikipedia.org/wiki/Strategy_pattern>
