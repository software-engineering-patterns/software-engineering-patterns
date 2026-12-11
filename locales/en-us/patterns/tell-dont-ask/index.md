---
title: Tell, Don't Ask
slug: tell-dont-ask
category: principles
kind: principle
summary: Tell an object what you want done instead of pulling its data out, deciding for it, and pushing the result back in.
aliases:
  - TDA
tags:
  - object-oriented-design
  - encapsulation
  - responsibility-assignment
  - coupling
related:
  - law-of-demeter
  - information-expert
  - feature-envy
  - anemic-domain-model
  - command-query-separation
  - information-hiding
  - move-function
  - hollywood-principle
---

# Tell, Don't Ask

## Summary

Tell, Don't Ask is a guideline for where behavior lives. Instead of asking an object for its state, making a decision with that state, and then telling the object what its new state should be, you tell the object what you want and let it decide how. The decision moves next to the data it depends on, so the rule that governs an object's state is written once, inside the object, instead of being repeated in every caller.

## Statement

Andy Hunt and Dave Thomas, who popularized the phrase, put it roughly like this: you should tell objects what to do, not ask them about their state, make a decision on their behalf, and then tell them what to do. They credit Alec Sharp's *Smalltalk by Example* (1997) for the contrast underneath it: procedural code gets information and then makes decisions, while object-oriented code tells objects to do things.

A practical restatement: when a caller reads an object's fields only to decide how to change that same object, the decision belongs inside the object.

## Origin

Hunt and Thomas wrote about the principle in their "Pragmatic Programmer" column in *IEEE Software*, in an article titled "The Art of Enbugging" (2003), as one of several habits that keep coupling down and stop bugs from spreading. They tied it closely to the [Law of Demeter](../law-of-demeter/): both are about how much one piece of code should know about the insides of another.

The idea is older than the name. It is the practical consequence of [encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) and of Craig Larman's [Information Expert](../information-expert/) guideline (assign a responsibility to the class that has the information needed to fulfill it). Steve Freeman and Nat Pryce later made it a central heuristic in *Growing Object-Oriented Software, Guided by Tests* (2009), where objects that tell their collaborators what to do are easier to test with mock objects because you can check the messages they send.

Martin Fowler's 2013 bliki entry adds a useful note of caution. He says he does not use the phrase much himself, because it pushes people toward removing every query method, which he calls being a "getter eradicator". What he values is the underlying goal: put data and the behavior that uses it together.

## Explanation

Look at the shape of an "ask" interaction. A caller reads two or three values from an object, combines them with an `if`, computes a new value, and writes it back with a setter. Three things are wrong with that shape.

First, the rule is in the wrong place. The rule "a reservation cannot exceed available stock" is a fact about stock. When it lives in the checkout controller, it also needs to live in the admin tool, the import job, and the returns flow. Those copies drift apart, and one day the import job forgets to check.

Second, the object cannot protect its own [invariants](https://en.wikipedia.org/wiki/Class_invariant). If anybody can set `available` to any number, then "available is never negative" is a hope, not a guarantee. An object that exposes a `reserve(quantity)` method instead of a setter can enforce the rule on every path, because there is only one path.

Third, the caller is coupled to the representation. If stock later splits into "on hand" and "allocated", every caller that read `available` and did arithmetic on it must change. A caller that only says `reserve(3)` does not care.

A "tell" interaction inverts this. The caller expresses intent in the vocabulary of the domain ("reserve three units for this order", "apply this coupon", "mark this invoice as paid"), and the object decides whether that is allowed and what changes. The caller may still need an answer, for example whether the reservation succeeded, and that is fine: the object returns an outcome, not its internals.

Tell, Don't Ask is not a ban on queries. Displaying an invoice total, rendering a report, or sending data across a network all legitimately read state. The guideline targets one specific pattern: reading an object's state in order to make a decision that changes that same object. That pattern is the code smell called [Feature Envy](../feature-envy/), and the usual cure is [Move Function](../move-function/).

## Example

An online shop reserves stock when a customer checks out. In the "ask" version, the checkout service does the thinking.

```typescript
// Ask: the caller pulls state out, decides, and pushes state back in.
class StockItem {
  constructor(
    public sku: string,
    public onHand: number,
    public reserved: number,
    public discontinued: boolean,
  ) {}
}

class CheckoutService {
  reserveLine(item: StockItem, quantity: number): void {
    if (item.discontinued) {
      throw new Error(`SKU ${item.sku} is discontinued`);
    }
    const available = item.onHand - item.reserved;
    if (quantity > available) {
      throw new Error(`Only ${available} of ${item.sku} left`);
    }
    item.reserved = item.reserved + quantity;
  }
}
```

The rules about discontinued items and availability now live in `CheckoutService`. The back-office "manual reservation" screen has its own copy, and last quarter someone wrote a bulk importer that sets `reserved` directly. Nothing stops `reserved` from exceeding `onHand`.

In the "tell" version, the stock item owns its rules and reports outcomes as values.

```typescript
type ReservationOutcome =
  | { kind: "reserved"; reservationId: string; remaining: number }
  | { kind: "insufficient"; available: number }
  | { kind: "discontinued" };

class StockItem {
  #onHand: number;
  #reservations = new Map<string, number>();

  constructor(
    readonly sku: string,
    onHand: number,
    private discontinued = false,
  ) {
    if (!Number.isInteger(onHand) || onHand < 0) {
      throw new RangeError(`onHand must be a non-negative integer, got ${onHand}`);
    }
    this.#onHand = onHand;
  }

  reserve(orderId: string, quantity: number): ReservationOutcome {
    if (this.discontinued) return { kind: "discontinued" };
    const available = this.#available();
    if (quantity > available) return { kind: "insufficient", available };

    const existing = this.#reservations.get(orderId) ?? 0;
    this.#reservations.set(orderId, existing + quantity);
    return { kind: "reserved", reservationId: `${this.sku}:${orderId}`, remaining: this.#available() };
  }

  release(orderId: string): void {
    this.#reservations.delete(orderId);
  }

  discontinue(): void {
    this.discontinued = true;
  }

  #available(): number {
    let reserved = 0;
    for (const qty of this.#reservations.values()) reserved += qty;
    return this.#onHand - reserved;
  }
}

class CheckoutService {
  reserveLine(item: StockItem, orderId: string, quantity: number): string {
    const outcome = item.reserve(orderId, quantity);
    switch (outcome.kind) {
      case "reserved":
        return outcome.reservationId;
      case "insufficient":
        throw new Error(`Only ${outcome.available} of ${item.sku} left`);
      case "discontinued":
        throw new Error(`${item.sku} is no longer sold`);
    }
  }
}

// Usage
const mug = new StockItem("MUG-BLUE-350", 5);
const checkout = new CheckoutService();
checkout.reserveLine(mug, "order-1042", 3); // "MUG-BLUE-350:order-1042"
mug.reserve("order-1043", 4); // { kind: "insufficient", available: 2 }
```

The checkout service still makes a decision, but it is a decision that belongs to checkout: how to report each outcome to the customer. Whether stock is available is now answered in exactly one place. The representation also changed (reservations per order instead of a single counter) and the checkout code did not notice, because it never knew.

## When to use

- A caller reads an object's fields and then writes back to the same object based on what it read.
- The same business rule (eligibility, limits, state transitions) appears in several services or controllers.
- An object has an invariant that must hold no matter who changes it, such as "balance never goes below the overdraft limit".
- You are modeling a rich domain with entities and aggregates, where behavior should sit with the data.
- Tests for a class need lots of setup of another object's fields, a sign that the class is doing that object's thinking.

## When to not use

- At system boundaries, where objects are deliberately plain data: [Data Transfer Objects](../data-transfer-object/), API payloads, database rows, and event messages.
- In read paths such as views, reports, and exports, where the whole point is to display or transmit state.
- When the decision combines data from several objects and belongs to none of them. Put it in a [Domain Service](../domain-service/) that asks each object for what it needs.
- In functional designs built on immutable values and pure functions, where "ask, then compute a new value" is the intended style and there is no hidden state to protect.
- When following it would push unrelated responsibilities into an object, for example teaching an `Invoice` how to render itself as a PDF.

## Applying the principle

1. **Look for getter-decide-setter sequences.** A block that reads two fields, branches, and calls a setter on the same object is the classic target.
2. **Name the intent.** Ask what the caller is trying to achieve in domain terms: `reserve`, `approve`, `cancel`, `applyDiscount`. That name becomes the method.
3. **Move the logic.** Use [Move Function](../move-function/) to bring the decision into the object, then remove or restrict the setters it used.
4. **Return outcomes, not internals.** If the caller needs to know what happened, return a result type or a domain event. Keep the fields private.
5. **Keep queries that are genuinely for reading.** A `total()` method used by a receipt template is fine. Remove only the queries that existed to let others make the object's decisions.

## Misapplication and limits

The most common misreading is "never write a getter". That leads to objects that know how to render themselves, serialize themselves, and email themselves, which violates [Separation of Concerns](../separation-of-concerns/) and creates [God Objects](../god-object/). Fowler's warning about getter eradicators is aimed at exactly this.

A second misreading is to apply the principle across process boundaries. Telling a remote service to do something is often right, but you cannot hide every query behind a command over a network; sometimes the client simply needs the data.

A third limit is that "tell" can hide control flow. If `order.submit()` silently reserves stock, charges a card, and sends email, the caller has lost the ability to see or order those steps. Telling should delegate decisions about an object's own state, not bury a whole workflow.

Finally, the principle sits comfortably with [Command-Query Separation](../command-query-separation/), but they pull in slightly different directions. A strict CQS method that changes state returns nothing, while a "tell" method often wants to return an outcome. Returning a result describing what the command did is a reasonable compromise that most teams accept.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Business rules live in one place, next to their data | Objects can grow large if every related decision is pushed into them |
| Objects can enforce their invariants on every path | Taken literally, it produces objects with presentation and persistence logic |
| Callers are insulated from changes in representation | Some decisions span objects and fit none of them |
| Call sites read as domain intent, not field arithmetic | Can hide workflows behind innocent-looking method names |
| Interactions are easy to verify with mocks | Tests that mock every "tell" can become brittle |

The central tension is between cohesion and concentration. Moving decisions toward data raises cohesion and protects invariants, but every move adds responsibility to the target object. Use the question "whose rule is this?" as the tiebreaker. If the rule is about the object's own state, tell the object. If it is about how several objects work together, or about how state is shown to a user, keep it outside and ask.

## Related patterns

- [Law of Demeter](../law-of-demeter/): limits how far a caller reaches into an object graph; Tell, Don't Ask limits what it does with what it finds.
- [Information Expert](../information-expert/): the GRASP guideline that assigns a responsibility to the class with the information, which is the same idea phrased as a design rule.
- [Feature Envy](../feature-envy/): the smell of a method more interested in another object's data, which Tell, Don't Ask cures.
- [Anemic Domain Model](../anemic-domain-model/): the anti-pattern that results when every decision lives outside the objects.
- [Command-Query Separation](../command-query-separation/): separates methods that change state from methods that report it; compatible, with a small tension over return values.
- [Information Hiding](../information-hiding/): the broader principle of hiding design decisions, which Tell, Don't Ask enforces at the method level.
- [Move Function](../move-function/): the refactoring that relocates a decision to the object that owns the data.
- [Hollywood Principle](../hollywood-principle/): a different inversion, about who controls the flow of calls rather than where decisions live.

## References and further reading

- Andy Hunt and Dave Thomas, "The Art of Enbugging", *IEEE Software*, 2003.
- Martin Fowler, "TellDontAsk", martinfowler.com, 2013. <https://martinfowler.com/bliki/TellDontAsk.html>
- Martin Fowler, "GetterEradicator", martinfowler.com. <https://martinfowler.com/bliki/GetterEradicator.html>
- Alec Sharp, *Smalltalk by Example: The Developer's Guide*, McGraw-Hill, 1997.
- Steve Freeman and Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009.
- Craig Larman, *Applying UML and Patterns*, 3rd edition, Prentice Hall, 2004.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018.
- Martin Fowler, "AnemicDomainModel", martinfowler.com, 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Wikipedia, "Law of Demeter". <https://en.wikipedia.org/wiki/Law_of_Demeter>
