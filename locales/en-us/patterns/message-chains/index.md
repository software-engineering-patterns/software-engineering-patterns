---
title: Message Chains
slug: message-chains
category: code-smells
kind: code-smell
summary: Code that reaches through a series of objects (a.b().c().d()) to get what it needs, binding itself to the shape of every object along the way.
aliases:
  - Train Wreck
tags:
  - refactoring
  - coupling
  - object-oriented-design
  - encapsulation
related:
  - law-of-demeter
  - hide-delegate
  - middle-man
  - feature-envy
  - tell-dont-ask
  - move-function
  - fluent-interface
  - insider-trading
---

# Message Chains

## Summary

A Message Chain appears when a client asks one object for another object, asks that one for a third, and so on, before finally doing something useful: `invoice.customer.account.billingProfile.address.countryCode`. The client now depends on every link in the navigation path, so any change to how those objects relate breaks it. Martin Fowler and Kent Beck named the smell in *Refactoring*; Robert C. Martin calls the same shape a "train wreck". The fix is to stop navigating and instead ask a nearby object for what you need, usually by moving the behavior closer to the data.

## Also known as

Train Wreck, from the way a long chain of calls joined by dots looks like a line of coupled railroad cars.

## Symptoms

- Expressions with three or more navigational steps through different kinds of objects: `order.getCustomer().getAccount().getManager().getEmail()`.
- The same long path repeated in several places, often with slight variations.
- Temporary variables that exist only to hold an intermediate link (`const account = customer.account; const profile = account.billingProfile;`).
- Chains of [optional chaining](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining) (`a?.b?.c?.d`) where nobody can explain which links may really be missing.
- Test setups that build an entire object graph just so the code under test can walk to one value at the end.
- A small change to one class's internal structure produces compile errors in distant modules.

## Why it hurts

**It couples the client to the whole path.** The client depends on `Invoice` having a `customer`, on `Customer` having an `account`, on `Account` having a `billingProfile`, and so on. That is several [coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) relationships where one would do. When the business decides billing profiles belong to the customer rather than the account, every chain must change. This is the problem the [Law of Demeter](../law-of-demeter/) addresses: a method should talk to its immediate collaborators, not to strangers it reached through them.

**It puts behavior in the wrong place.** A chain usually ends with a decision about the final object's data: is the customer VAT-registered, which tax rate applies, what label goes on the envelope. That logic belongs with the data. Leaving it in the client is a form of [Feature Envy](../feature-envy/), and copying the chain into a second client duplicates the logic.

**It makes tests expensive.** To test a function that walks four links, you build or mock four objects. Mocks that return mocks are a strong sign the design is asking the wrong objects.

**It spreads null handling.** Each link might be absent. Either every client checks every step, or the chain crashes at an unexpected dot. Optional chaining makes the crash quieter, but turns a structural question into silent `undefined` values.

## Causes

- **Data-centric object design.** Classes expose their fields and their collaborators, and behavior lives in services that pull data out. Objects become a graph to traverse rather than collaborators to ask, often alongside an [Anemic Domain Model](../anemic-domain-model/).
- **Convenience under time pressure.** The value is reachable, and writing a chain is faster than finding the right home for the logic.
- **Object-relational mapping (ORM) navigation.** Entity graphs loaded by an ORM make deep navigation look natural, and lazy loading hides that each dot might be a database query.
- **Organic growth.** Each link was added sensibly at the time; nobody noticed the path getting longer.

## Example

An invoicing module computes value-added tax (VAT) and prints a mailing header. Both functions walk the same path through four objects.

```typescript
class Address {
  constructor(
    readonly street: string,
    readonly city: string,
    readonly countryCode: string,
  ) {}
}

class BillingProfile {
  constructor(
    readonly address: Address,
    readonly vatId: string | null,
  ) {}
}

class Account {
  constructor(
    readonly id: string,
    readonly billingProfile: BillingProfile,
  ) {}
}

class Customer {
  constructor(
    readonly name: string,
    readonly account: Account,
  ) {}
}

class Invoice {
  constructor(
    readonly number: string,
    readonly customer: Customer,
    readonly subtotalCents: number,
  ) {}
}

const VAT_RATES = new Map<string, number>([
  ["DE", 0.19],
  ["FR", 0.2],
  ["NL", 0.21],
]);

function vatCents(invoice: Invoice, sellerCountry: string): number {
  const country = invoice.customer.account.billingProfile.address.countryCode;
  const registered = invoice.customer.account.billingProfile.vatId !== null;
  const reverseCharge = registered && country !== sellerCountry;
  const rate = reverseCharge ? 0 : (VAT_RATES.get(country) ?? 0);
  return Math.round(invoice.subtotalCents * rate);
}

function mailingHeader(invoice: Invoice): string {
  const address = invoice.customer.account.billingProfile.address;
  return [invoice.customer.name, address.street, `${address.city}, ${address.countryCode}`].join("\n");
}
```

Both functions know that a customer has an account and that the account has a billing profile. Neither cares about accounts. And the tax rule (business customers abroad are reverse-charged) lives in a free function far from the data it reads.

Fowler's advice for this smell is to look at what the end of the chain is used for, then use [Extract Function](../extract-function/) on that code and [Move Function](../move-function/) to push it down the chain. Where a client still needs to cross one link, [Hide Delegate](../hide-delegate/) removes the step it should not know about.

```typescript
class BillingProfile {
  constructor(
    private readonly address: Address,
    private readonly vatId: string | null,
  ) {}

  vatRate(sellerCountry: string): number {
    const reverseCharge = this.vatId !== null && this.address.countryCode !== sellerCountry;
    return reverseCharge ? 0 : (VAT_RATES.get(this.address.countryCode) ?? 0);
  }

  mailingLines(): string[] {
    return [this.address.street, `${this.address.city}, ${this.address.countryCode}`];
  }
}

class Account {
  constructor(
    readonly id: string,
    readonly billingProfile: BillingProfile,
  ) {}
}

class Customer {
  constructor(
    readonly name: string,
    private readonly account: Account,
  ) {}

  // Hide Delegate: callers no longer need to know accounts exist.
  get billingProfile(): BillingProfile {
    return this.account.billingProfile;
  }
}

class Invoice {
  constructor(
    readonly number: string,
    private readonly customer: Customer,
    readonly subtotalCents: number,
  ) {}

  vatCents(sellerCountry: string): number {
    return Math.round(this.subtotalCents * this.customer.billingProfile.vatRate(sellerCountry));
  }

  mailingHeader(): string {
    return [this.customer.name, ...this.customer.billingProfile.mailingLines()].join("\n");
  }
}

// Usage
const customer = new Customer(
  "Brightwater GmbH",
  new Account("acc-381", new BillingProfile(new Address("Hafenstrasse 12", "Hamburg", "DE"), "DE811907980")),
);
const invoice = new Invoice("INV-2026-0412", customer, 125_000);

console.log(invoice.mailingHeader());
console.log(`VAT: ${invoice.vatCents("NL") / 100}`); // reverse-charged: 0
```

The tax rule now sits beside the data it reads, `Account` is invisible to invoicing code, and if billing profiles later move from accounts to customers, only `Customer.billingProfile` changes. Notice that `Invoice` still writes `this.customer.billingProfile.vatRate(...)`. That is fine: each step goes to a direct collaborator and asks a question with a business meaning. Counting dots is a heuristic, not the rule.

## Refactorings that help

- [Hide Delegate](../hide-delegate/): add a method on the first object in the chain so that clients do not need to know about the next one.
- [Extract Function](../extract-function/) then [Move Function](../move-function/): extract what the client does with the end of the chain and move it to the object that owns the data. This is usually better than hiding every delegate, because it moves behavior rather than adding forwarding methods.
- [Move Field](../move-field/): when a chain exists because data lives on the wrong object, move the data.
- [Replace Query with Parameter](../replace-query-with-parameter/): when a function navigates from an object only to reach one value, pass that value in instead.

## When to use

Tolerating a chain is reasonable when:

- The chain is a [Fluent Interface](../fluent-interface/) or builder that returns the same object (or the same kind of object) at each step: `query.where(...).orderBy(...).limit(10)`. That is not navigation through strangers.
- It is a collection pipeline over values (`orders.filter(...).map(...)`). Each step returns a new value of a known, stable type, so there is no hidden structure to depend on.
- You are navigating plain data at a boundary, such as a parsed JSON response or a configuration object whose shape is defined by an external schema you do not control. Map it once into your own types near the edge.
- The path is part of a published, stable domain model that the whole team treats as a contract, and the chain appears once.
- It is test code asserting on a deeply nested result, where clarity beats indirection.

## When to not use

Fix the chain rather than tolerating it when:

- The same path appears in several clients, or a change to an intermediate class has already caused ripple edits.
- The client makes a business decision using data at the end of the chain; that decision belongs with the data.
- Tests need mocks that return mocks to exercise the code.
- Links may be missing, and clients each handle absence differently.
- Fixing it by hiding every step would turn the first object into a [Middle Man](../middle-man/); in that case move the behavior instead.

## Related patterns

- [Law of Demeter](../law-of-demeter/): the principle that message chains violate; talk only to your immediate collaborators.
- [Hide Delegate](../hide-delegate/): the refactoring that shortens a chain by adding a forwarding method.
- [Middle Man](../middle-man/): the opposite smell. Over-applying Hide Delegate produces a class that only forwards; Remove Middle Man is the inverse refactoring. Good design sits between the two.
- [Feature Envy](../feature-envy/): a chain that ends in a calculation is often a function envying the last object in the chain.
- [Tell, Don't Ask](../tell-dont-ask/): ask objects to do things rather than pulling their data out, which removes most chains.
- [Insider Trading](../insider-trading/): modules that know too much about each other's internals; long chains are one way that knowledge leaks.
- [Fluent Interface](../fluent-interface/): a deliberate chaining style that is not this smell, because it does not navigate through different objects.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code" (with Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Hide Delegate", Refactoring catalog. <https://refactoring.com/catalog/hideDelegate.html>
- Karl Lieberherr, Ian Holland, and Arthur Riel, "Object-Oriented Programming: An Objective Sense of Style", Proceedings of OOPSLA '88, ACM, 1988. The paper that introduced the Law of Demeter.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, chapter 6, "Objects and Data Structures", which discusses train wrecks.
- David Thomas and Andrew Hunt, *The Pragmatic Programmer*, 20th anniversary edition, Addison-Wesley, 2019. Its discussion of decoupling covers train wrecks and the Law of Demeter.
- Sandi Metz, *Practical Object-Oriented Design in Ruby*, Addison-Wesley, 2012, chapter 4, "Creating Flexible Interfaces", on the Law of Demeter.
- Martin Fowler, "TellDontAsk", martinfowler.com. <https://martinfowler.com/bliki/TellDontAsk.html>
- Wikipedia, "Law of Demeter". <https://en.wikipedia.org/wiki/Law_of_Demeter>
- Wikipedia, "Method chaining". <https://en.wikipedia.org/wiki/Method_chaining>
