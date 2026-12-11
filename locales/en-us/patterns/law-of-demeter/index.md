---
title: Law of Demeter
slug: law-of-demeter
category: principles
kind: principle
summary: A method should talk only to its immediate collaborators (its own object, its parameters, objects it creates, and its direct components), never reach through them to strangers.
aliases:
  - LoD
  - Principle of Least Knowledge
  - Don't Talk to Strangers
tags:
  - coupling
  - object-oriented-design
  - encapsulation
  - modularity
related:
  - tell-dont-ask
  - information-hiding
  - message-chains
  - hide-delegate
  - middle-man
  - feature-envy
  - low-coupling
  - fluent-interface
---

# Law of Demeter

## Summary

The Law of Demeter (LoD) limits what a method may know about the structure of the objects around it. A method may call methods on its own object, on its parameters, on objects it creates, and on the objects it holds directly. It should not call methods on objects returned by those calls, because that ties the caller to a chain of internal relationships it has no business knowing. The everyday summary is "only talk to your immediate friends".

## Statement

Karl Lieberherr and Ian Holland gave the object form of the law in their 1989 *IEEE Software* article "Assuring Good Style for Object-Oriented Programs". Paraphrased, a method `m` of an object `o` should invoke methods only on:

1. `o` itself;
2. `m`'s parameters;
3. objects created or instantiated within `m`;
4. `o`'s direct component objects (its fields);
5. global objects accessible to `o`, in the scope of `m` (some formulations include this, some leave it out).

Anything else is a "stranger". In particular, an object returned from a call to a friend is a stranger unless it also falls into one of the categories above. The informal slogans that grew around it are "each unit should have only limited knowledge about other units" and "don't talk to strangers".

## Origin

The [Law of Demeter](https://en.wikipedia.org/wiki/Law_of_Demeter) comes from the Demeter Project at Northeastern University, a research effort on adaptive programming led by Karl Lieberherr. Ian Holland proposed the rule in 1987. The project took its name from Demeter, the Greek goddess of agriculture and a sister of Zeus; the group had been building tools for a hardware description language called Zeus, and later described Demeter-style development as growing software rather than building it.

The law first appeared in print in Lieberherr, Holland, and Arthur Riel's OOPSLA 1988 paper "Object-Oriented Programming: An Objective Sense of Style", which presented it as a language-independent style rule that a tool could check mechanically. The 1989 *IEEE Software* article expanded the argument and showed how to transform code that violates the law into code that follows it.

The idea reached a wide audience through Andrew Hunt and David Thomas's *The Pragmatic Programmer* (1999), which discussed it under the heading of decoupling and popularized the image of a "train wreck" of chained calls, and through Robert C. Martin's *Clean Code* (2008).

## Explanation

The law is a concrete rule for achieving [loose coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)). When code writes `order.customer.wallet.defaultCard.charge(amount)`, it depends on five things: that orders have customers, customers have wallets, wallets have default cards, and cards can be charged. Each of those is a design decision belonging to some other class. If the wallet starts supporting multiple payment methods with a priority order, or the customer's payment details move into a separate billing account, every caller that walked the chain must change.

Following the law means the caller asks its immediate friend to do the work: `order.chargeCustomer(amount)` or `customer.pay(amount)`. The knowledge of how payment is routed stays in one place. This is [Information Hiding](../information-hiding/) applied to the navigation of object graphs: the shape of the graph is itself a secret worth hiding.

Two other ideas sit close by. [Tell, Don't Ask](../tell-dont-ask/) says to tell objects what to do rather than querying their state and deciding for them; following it tends to satisfy the law automatically. And the [Message Chains](../message-chains/) code smell, from Fowler's *Refactoring*, is what a violation looks like in practice, with [Hide Delegate](../hide-delegate/) as the standard fix.

The law is about knowledge of structure, not punctuation. Counting dots is a poor proxy. `text.trim().toLowerCase().split(",")` has three dots and no violation in spirit: each call returns a value of a well-known, stable type, and nothing about the structure of some other object leaks. Likewise, a fluent builder that returns `this` is talking to the same friend repeatedly. What the law targets is navigation through another object's internals.

Robert C. Martin makes a useful distinction in *Clean Code*: the law applies to objects, which hide data behind behavior, not to plain data structures, which exist to expose data. Reading `config.database.host` from a parsed configuration record is fine, because the record has no behavior to protect and its structure is its contract.

## Example

A subscription billing job renews monthly plans. Here is a version that reaches through the object graph:

```typescript
class Card {
  constructor(public readonly token: string, public readonly expiresAt: Date) {}
}

class Wallet {
  constructor(public readonly cards: Card[], public defaultCardIndex = 0) {}
}

class Customer {
  constructor(public readonly id: string, public readonly wallet: Wallet) {}
}

class Subscription {
  constructor(
    public readonly id: string,
    public readonly customer: Customer,
    public readonly priceCents: number,
  ) {}
}

interface PaymentGateway {
  charge(cardToken: string, amountCents: number, reference: string): Promise<{ ok: boolean }>;
}

// The renewal job knows how wallets store cards, how defaults work, and how expiry is checked.
async function renew(subscription: Subscription, gateway: PaymentGateway, now: Date): Promise<boolean> {
  const wallet = subscription.customer.wallet;
  const card = wallet.cards[wallet.defaultCardIndex];
  if (!card || card.expiresAt <= now) return false;
  const result = await gateway.charge(card.token, subscription.priceCents, subscription.id);
  return result.ok;
}
```

The renewal function depends on `Subscription`, `Customer`, `Wallet`, and `Card`, plus the indexing convention for default cards and the rule for expiry. When the business adds "fall back to the next valid card if the default has expired", the change lands in every function that walked this path: renewals, one-off purchases, and the "update your card" reminder email.

Here is the same behavior with each object talking only to its friends:

```typescript
interface PaymentGateway {
  charge(cardToken: string, amountCents: number, reference: string): Promise<{ ok: boolean }>;
}

type ChargeOutcome = "charged" | "declined" | "no-usable-card";

class Card {
  constructor(private readonly token: string, private readonly expiresAt: Date) {}

  isUsableOn(date: Date): boolean {
    return this.expiresAt > date;
  }

  async charge(gateway: PaymentGateway, amountCents: number, reference: string): Promise<boolean> {
    return (await gateway.charge(this.token, amountCents, reference)).ok;
  }
}

class Wallet {
  constructor(private readonly cards: readonly Card[]) {}

  // Policy lives here: cards are kept in priority order; try each usable one.
  async pay(gateway: PaymentGateway, amountCents: number, reference: string, now: Date): Promise<ChargeOutcome> {
    const usable = this.cards.filter((card) => card.isUsableOn(now));
    if (usable.length === 0) return "no-usable-card";
    for (const card of usable) {
      if (await card.charge(gateway, amountCents, reference)) return "charged";
    }
    return "declined";
  }
}

class Customer {
  constructor(readonly id: string, private readonly wallet: Wallet) {}

  pay(gateway: PaymentGateway, amountCents: number, reference: string, now: Date): Promise<ChargeOutcome> {
    return this.wallet.pay(gateway, amountCents, reference, now);
  }
}

class Subscription {
  constructor(
    readonly id: string,
    private readonly customer: Customer,
    private readonly priceCents: number,
  ) {}

  renew(gateway: PaymentGateway, now: Date): Promise<ChargeOutcome> {
    return this.customer.pay(gateway, this.priceCents, this.id, now);
  }
}

// Usage: the billing job talks only to the subscription.
const gateway: PaymentGateway = {
  async charge(token, amountCents, reference) {
    console.log(`charge ${token} ${amountCents} for ${reference}`);
    return { ok: !token.startsWith("tok_declined") };
  },
};

const subscription = new Subscription(
  "sub_123",
  new Customer("cus_42", new Wallet([
    new Card("tok_declined_visa", new Date("2027-05-01")),
    new Card("tok_mastercard", new Date("2028-01-01")),
  ])),
  12_00,
);

const outcome = await subscription.renew(gateway, new Date("2026-12-11"));
console.log(outcome); // "charged", via the second card
```

Each method calls only its own fields and parameters. The fallback rule lives in `Wallet`, where the cards are, and the billing job does not know that wallets or cards exist. Notice that `Customer.pay` is a pure forwarding method; that is the price of the law, and a later section discusses when it becomes too high.

## When to use

- When callers navigate two or more levels into another object's internals to do their work.
- When a change to one class's internal structure regularly forces changes in unrelated callers.
- When the same chain of calls appears in several places, which signals missing behavior on the first object.
- In domain models with rich behavior, where objects should own their rules.
- At module and service boundaries, where callers should depend on a published interface and not on internal composition.
- When tests need deep mock setups (a mock returning a mock returning a mock) just to reach the thing under test.

## When to not use

- For plain data structures, records, and data transfer objects whose structure is their published contract.
- For fluent interfaces and builders that return the same object or a well-defined next step.
- For transformations on values of standard, stable types, such as strings, arrays, dates, and promises.
- For functional pipelines where each step returns a new value rather than exposing internal state.
- When obeying the law would force dozens of pure forwarding methods onto a class that then becomes a [Middle Man](../middle-man/).
- In throwaway scripts and queries where the object graph is stable and no one will maintain the code.

## Applying the principle

- **Look for the chain.** A call on the result of a call on the result of a call, where the intermediate results are domain objects, is the signal.
- **Ask what the caller wants.** A chain usually computes a question the first object could answer. Give it a method with that name: `subscription.renew()` instead of walking to the card.
- **Move behavior toward data.** If a function reads several fields from a distant object, the logic probably belongs on that object. This is the cure for [Feature Envy](../feature-envy/) too.
- **Use Hide Delegate, sparingly.** Fowler's [Hide Delegate](../hide-delegate/) refactoring adds a method on the server that forwards to its delegate. Apply it where the client's need is real and stable.
- **Pass what is needed.** Rather than passing an `Order` so a function can dig out `order.customer.address.postalCode`, pass the postal code. Narrow parameters reduce what the function knows.
- **Watch your test doubles.** If a unit test needs nested mocks, the production code probably violates the law.

## Misapplication and limits

The most visible misapplication is dot counting. Banning `a.b().c()` mechanically outlaws perfectly good code (string handling, collection pipelines, builders) and invites silly workarounds like assigning each step to a temporary variable, which keeps the coupling and hides the chain.

The opposite failure is wrapping everything. If every question about a customer becomes a method on `Order`, then `Order` grows a large surface of forwarding methods and changes whenever `Customer` gains a feature. Fowler's *Refactoring* treats this as the [Middle Man](../middle-man/) smell, with Remove Middle Man as the cure. There is no rule that settles the balance; judge by which side changes more often and which callers need the knowledge.

The law also interacts badly with some architectural styles. In a read-heavy reporting layer, navigating a query result graph is the whole point, and turning it into behavior-rich objects buys nothing. And in a service-based system, the law's spirit is better expressed as "do not depend on another service's internal data model" than as rules about method calls.

Finally, the law addresses structural coupling only. You can obey it perfectly and still have tightly coupled code, for example through shared mutable state or temporal ordering assumptions.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Callers depend on fewer classes and less internal structure | Adds forwarding methods, which can bloat interfaces |
| Internal restructuring stays local to the owning class | Can push unrelated responsibilities onto the first object in the chain |
| Encourages behavior to live with the data it uses | Dot-counting interpretations ban harmless code |
| Simplifies tests: fewer nested mocks and setups | Less natural for data structures and query results |
| Makes object graphs easier to change and refactor | Wrapper methods can obscure where work really happens |

The central tension is between caller knowledge and server surface area. Each chain you remove moves knowledge from many callers into one class, which is good until that class becomes a switchboard that forwards every request. Apply the law where the internal structure is likely to change and where several callers share the same need; tolerate a short, read-only chain where the structure is stable and only one caller cares.

## Related patterns

- [Tell, Don't Ask](../tell-dont-ask/): tell objects what to do instead of interrogating their state; following it usually satisfies the law.
- [Information Hiding](../information-hiding/): the broader principle; LoD hides how an object graph is wired.
- [Message Chains](../message-chains/): the code smell that signals a violation.
- [Hide Delegate](../hide-delegate/): the refactoring that removes a chain by adding a forwarding method.
- [Middle Man](../middle-man/): the opposite smell, when forwarding is overdone.
- [Feature Envy](../feature-envy/): a method more interested in another object's data, often found at the end of a chain.
- [Low Coupling](../low-coupling/): the GRASP principle that LoD makes concrete for method calls.
- [Fluent Interface](../fluent-interface/): a deliberate design where chained calls do not violate the law.

## References and further reading

- Karl J. Lieberherr, Ian M. Holland, and Arthur J. Riel, "Object-Oriented Programming: An Objective Sense of Style", *OOPSLA '88 Proceedings*, ACM, 1988, pages 323–334. <https://doi.org/10.1145/62083.62113>
- Karl J. Lieberherr and Ian M. Holland, "Assuring Good Style for Object-Oriented Programs", *IEEE Software* 6(5), 1989, pages 38–48. <https://doi.org/10.1109/52.35588>
- Karl J. Lieberherr, *Adaptive Object-Oriented Software: The Demeter Method with Propagation Patterns*, PWS Publishing, 1996.
- Andrew Hunt and David Thomas, *The Pragmatic Programmer*, 20th Anniversary Edition, Addison-Wesley, 2019. <https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, chapter 6, "Objects and Data Structures".
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Covers Message Chains, Middle Man, Hide Delegate, and Remove Middle Man. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "TellDontAsk", martinfowler.com, 2013. <https://martinfowler.com/bliki/TellDontAsk.html>
- David Bock, "The Paperboy, The Wallet, and The Law of Demeter", a widely circulated teaching paper on the law.
- Wikipedia, "Law of Demeter". <https://en.wikipedia.org/wiki/Law_of_Demeter>
