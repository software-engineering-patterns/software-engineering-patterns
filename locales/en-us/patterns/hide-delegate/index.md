---
title: Hide Delegate
slug: hide-delegate
category: refactorings
kind: refactoring
summary: When clients reach through one object to call methods on another object it holds, add a method on the first object that does the call for them, so clients no longer depend on the object behind it.
aliases: []
tags:
  - refactoring
  - encapsulation
  - coupling
  - law-of-demeter
related:
  - remove-middle-man
  - message-chains
  - middle-man
  - law-of-demeter
  - facade
  - delegation
  - extract-class
  - tell-dont-ask
---

# Hide Delegate

## Summary

Hide Delegate adds a simple delegating method to a server object so that clients can ask the server for something instead of asking the server for another object and then asking that object. A call like `order.customer.loyaltyTier` becomes `order.loyaltyTier`. The clients now depend only on `Order`; they no longer need to know that the tier lives on a `Customer`. It is the standard cure for [Message Chains](../message-chains/) and the everyday way to follow the [Law of Demeter](../law-of-demeter/). Its inverse, [Remove Middle Man](../remove-middle-man/), undoes it when the forwarding gets out of hand.

## Motivation

[Encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) is not only about hiding fields. It is also about hiding structure: which objects an object collaborates with, and how they are connected. A client that writes `order.customer.loyaltyTier` has learned three facts. Orders have customers, customers have loyalty tiers, and the way to get an order's tier is through its customer. If any of those facts changes, the client changes too.

And they do change. Suppose the business introduces corporate accounts, where the loyalty tier belongs to the company rather than the individual buyer. Now the tier for an order is `order.customer.company?.loyaltyTier ?? order.customer.loyaltyTier`. If twenty call sites across pricing, email templates, and the shipping module navigate the chain themselves, all twenty need that change, which is [Shotgun Surgery](../shotgun-surgery/). If they had been calling `order.loyaltyTier`, the change would have happened in one getter.

This is the practical content of the Law of Demeter, which Karl Lieberherr and colleagues formulated at Northeastern University in the late 1980s, and which is often summarized as "talk only to your immediate friends". A method should call methods on its own object, its parameters, objects it creates, and its direct fields, not on objects returned by those calls. Chains of property access are the visible symptom of breaking that rule. Hide Delegate fixes it by letting the friend you already have do the navigation for you.

A word of caution about counting dots. The Law of Demeter is about which objects a method knows, not about punctuation. `order.customer.loyaltyTier` and `const c = order.customer; c.loyaltyTier` create exactly the same dependency, even though the second has only one dot per line. Splitting a chain across temporaries to satisfy a linter changes nothing. The question to ask is whether this client should know that customers exist at all, and if it should not, Hide Delegate is the honest fix.

The refactoring also nudges you toward [Tell, Don't Ask](../tell-dont-ask/). Once `Order` owns the question "what tier applies to this order?", it is a short step to `Order` owning the decisions that depend on it, such as whether shipping is free.

Hide Delegate is not a mandate to forward everything. Each delegating method is a small cost, and a class that forwards dozens of calls becomes a [Middle Man](../middle-man/). Fowler is clear that the right amount of hiding changes as the code evolves, and that you should move back and forth between Hide Delegate and Remove Middle Man as needed. The question for any given chain is whether clients should know about the object in the middle.

## Mechanics

1. **For each method on the delegate that clients call through the server, create a simple delegating method on the server.** The method asks the delegate and returns its answer. Name it for what the client wants, not for the path to get there.
2. **Adjust each client to call the server's new method.** Test after each change.
3. **If no client needs to access the delegate directly any longer, remove the server's accessor for the delegate**, or narrow its visibility. In TypeScript, making the field `private` and compiling is a fast way to find stragglers.
4. **Test.**

## Example

An online bookstore models orders and customers. Customers have a loyalty tier that affects shipping and discounts, and a preferred locale for emails.

```typescript
type LoyaltyTier = "standard" | "silver" | "gold";

export class Customer {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly email: string,
    readonly loyaltyTier: LoyaltyTier,
    readonly locale: string,
  ) {}
}

export class Order {
  constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly subtotalCents: number,
  ) {}
}

// shipping.ts
export function shippingCents(order: Order): number {
  if (order.customer.loyaltyTier === "gold") return 0;
  return order.subtotalCents >= 3_500 ? 0 : 499;
}

// discounts.ts
export function loyaltyDiscountCents(order: Order): number {
  const rate = order.customer.loyaltyTier === "gold" ? 0.1
    : order.customer.loyaltyTier === "silver" ? 0.05
    : 0;
  return Math.round(order.subtotalCents * rate);
}

// notifications.ts
export function confirmationEmail(order: Order): { to: string; locale: string; subject: string } {
  return {
    to: order.customer.email,
    locale: order.customer.locale,
    subject: `Order ${order.id} confirmed`,
  };
}
```

Three modules navigate from `Order` to `Customer`, and the loyalty tier is read in four places. The corporate-account feature is on the roadmap. Before it lands, hide the delegate.

**Step 1: add delegating methods to Order.** Not every chain deserves one. The tier is the piece likely to change, so it gets a getter. The email and locale are stable facts about the customer and are only used for notifications; we will come back to those.

```typescript
export class Order {
  constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly subtotalCents: number,
  ) {}

  get loyaltyTier(): LoyaltyTier {
    return this.customer.loyaltyTier;
  }
}
```

**Step 2: switch the clients.**

```typescript
// shipping.ts
export function shippingCents(order: Order): number {
  if (order.loyaltyTier === "gold") return 0;
  return order.subtotalCents >= 3_500 ? 0 : 499;
}

// discounts.ts
export function loyaltyDiscountCents(order: Order): number {
  const rate = order.loyaltyTier === "gold" ? 0.1
    : order.loyaltyTier === "silver" ? 0.05
    : 0;
  return Math.round(order.subtotalCents * rate);
}
```

**The payoff.** When corporate accounts arrive, the rule changes in one place, and shipping and discounts do not change at all.

```typescript
export class Company {
  constructor(readonly name: string, readonly loyaltyTier: LoyaltyTier) {}
}

export class Customer {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly email: string,
    readonly loyaltyTier: LoyaltyTier,
    readonly locale: string,
    readonly company?: Company,
  ) {}
}

export class Order {
  // ...constructor as before

  get loyaltyTier(): LoyaltyTier {
    return this.customer.company?.loyaltyTier ?? this.customer.loyaltyTier;
  }
}

// usage
const acme = new Company("Acme Publishing", "gold");
const buyer = new Customer("C-204", "Priya Natarajan", "priya@acme.example", "standard", "en-US", acme);
const order = new Order("B-90017", buyer, 2_800);

console.log(order.loyaltyTier);            // gold
console.log(shippingCents(order));         // 0
console.log(loyaltyDiscountCents(order));  // 280
```

**Step 3: should the customer accessor go?** Not here. `confirmationEmail` still reads `order.customer.email` and `order.customer.locale`, and that is fine: notifications are genuinely about the customer, and adding `order.customerEmail` and `order.customerLocale` would hide nothing that is likely to change. A partial hide is common and correct. Keep `customer` public and hide only the parts of its structure that are volatile or that encode a business rule.

A practical heuristic for deciding which chains to hide: search the codebase for the chain and count the distinct modules that use it. One module reaching into a delegate is usually a sign that the module is about the delegate. Three or more modules repeating the same navigation, especially with a condition attached, is the signal that the server should answer the question itself.

## When to use

- **When several clients navigate the same chain** from one object to another to get a value or perform an action. One delegating method replaces many copies of the navigation.
- **When the structure behind the server is likely to change.** If you expect the delegate to be replaced, split, or made optional, hide it now so the change stays local.
- **When the chain encodes a business rule.** "The tier comes from the company if there is one, else from the customer" belongs in one method, not repeated at every call site.
- **When you want to narrow a module's public surface.** Hiding the delegate lets you make it private, so other modules cannot grow new dependencies on it.
- **When a test needs elaborate setup only to satisfy a chain.** If a test of shipping must build a full `Customer` just so `order.customer.loyaltyTier` works, a getter on `Order` makes the dependency explicit and easier to stub.

## When to not use

- **When the server would become a Middle Man.** If you find yourself adding a delegating method for most of the delegate's interface, clients really do need the delegate. Give it to them; see [Remove Middle Man](../remove-middle-man/).
- **When navigation is the purpose of the API.** Fluent builders, query builders, and [Fluent Interface](../fluent-interface/) designs return objects meant to be chained. `query.where(...).orderBy(...).limit(10)` is not a Law of Demeter violation in any useful sense.
- **When traversing plain data.** Reading `config.database.pool.max` from an immutable configuration object or a parsed JSON document is navigation through a data structure, not a conversation between objects. Hiding it adds methods without protecting anything.
- **When the intermediate object is a stable, well-known concept** that clients legitimately work with, such as the customer in a notification. Hiding it would force the server to mirror an interface that is not its business.
- **When the delegate is a [Value Object](../value-object/) returned for clients to use.** Returning an `Address` or `Money` and letting clients call methods on it is normal; the value object is the interface.

## Inverse refactoring

[Remove Middle Man](../remove-middle-man/) is the exact inverse. It deletes delegating methods and lets clients call the delegate directly. The two are meant to be used back and forth: hide delegates when chains leak structure, remove the middle man when forwarding methods pile up without adding meaning.

## Related patterns

- [Remove Middle Man](../remove-middle-man/): the inverse, for when there is too much forwarding.
- [Message Chains](../message-chains/): the code smell this refactoring treats.
- [Middle Man](../middle-man/): the opposite smell, which overusing this refactoring produces.
- [Law of Demeter](../law-of-demeter/): the design principle that Hide Delegate applies one method at a time.
- [Tell, Don't Ask](../tell-dont-ask/): the next step, moving the decision that uses the delegated value into the server as well.
- [Facade](../facade/): a design pattern with a similar spirit at a larger scale. A facade gives a simple interface to a whole subsystem; Hide Delegate adds one forwarding method to one class.
- [Delegation](../delegation/): the underlying mechanism, an object handing work to another object it holds.
- [Extract Class](../extract-class/): often creates the delegate in the first place; Hide Delegate keeps clients from depending on the new class's existence.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 7, "Encapsulation", presents Hide Delegate and Remove Middle Man as a pair. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Hide Delegate", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/hideDelegate.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original entry, in the "Moving Features Between Objects" chapter.
- Karl J. Lieberherr and Ian M. Holland, "Assuring Good Style for Object-Oriented Programs", *IEEE Software*, volume 6, issue 5, 1989. The classic statement of the Law of Demeter.
- Andrew Hunt and David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999. The section on decoupling and the Law of Demeter discusses the cost of chained calls and the cost of too many wrappers.
- Martin Fowler, "TellDontAsk", martinfowler.com. <https://martinfowler.com/bliki/TellDontAsk.html>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The Facade pattern, the subsystem-scale relative of this refactoring.
- Wikipedia, "Law of Demeter". <https://en.wikipedia.org/wiki/Law_of_Demeter>
