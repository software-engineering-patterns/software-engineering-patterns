---
title: Extract Class
slug: extract-class
category: refactorings
kind: refactoring
summary: Split a class that does the work of two by moving a coherent group of fields and methods into a new class, and have the original hold a reference to it.
aliases: []
tags:
  - refactoring
  - classes
  - cohesion
  - decomposition
related:
  - inline-class
  - large-class
  - divergent-change
  - data-clumps
  - move-field
  - move-function
  - single-responsibility-principle
  - replace-primitive-with-object
---

# Extract Class

## Summary

Extract Class takes a class that has grown to carry two or more responsibilities, picks out one coherent group of fields and the methods that work on them, and moves that group into a new class. The original class keeps a reference to the new one and delegates to it where callers still need the old interface. It is the class-level counterpart of [Extract Function](../extract-function/): a way to give a hidden concept a name and a boundary. Its inverse is [Inline Class](../inline-class/).

## Motivation

Classes rarely start out too big. Someone writes a `Subscription` class with a plan, a status, and a renewal date. A month later the billing team adds the customer's card brand and last four digits so the renewal email can say "we will charge your Visa ending 4242". Then expiry dates, so the system can warn about expiring cards. Then a method to format the card label, a method to check whether it has expired, a field for the payment provider's token. Each addition was reasonable on its own. Together they have made `Subscription` two classes sharing one name.

Fowler's guidance in *Refactoring* is that a class should be a crisp abstraction that handles a few clear responsibilities. When you see a subset of the data and a subset of the methods that seem to go together, and that change together, there is a class trying to get out. Concrete signs:

- **A group of fields shares a prefix or suffix**: `cardBrand`, `cardLast4`, `cardExpMonth`, `cardExpYear`. The prefix is the name of the missing class.
- **A group of methods uses only some fields.** If you could draw a line through the class where methods on each side touch only fields on their side, the class has low [cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)).
- **Different changes touch different parts.** Pricing changes edit one half of the class and payment-method changes edit the other half. That is [Divergent Change](../divergent-change/).
- **The same fields appear together in other places** too, such as function parameters or other classes. That is a [Data Clumps](../data-clumps/) smell, and the clump wants to be a class.
- **Subtyping pressure on part of the class.** If you are tempted to subclass because only some features vary (cards versus bank transfers), the varying part probably wants its own class first.

A useful test, adapted from Fowler: ask what would happen if you removed one of these fields or methods. If a cluster of other fields would become meaningless with it, that cluster is a candidate for extraction.

The payoff is the [Single Responsibility Principle](../single-responsibility-principle/) applied to real code rather than to a whiteboard. Each class becomes smaller and easier to test, the new class can be reused (customers have cards too, not only subscriptions), and changes in one area stop rippling into unrelated tests. Extract Class is also the main cure for a [Large Class](../large-class/) and the first step out of a [God Object](../god-object/).

## Mechanics

1. **Decide how to split the responsibilities.** Write down which fields and methods belong to the new concept. If the split is unclear, it is often better to start with the data and let the methods follow.
2. **Create the new class** and name it after the responsibility it takes. If the old class's name no longer fits what remains, rename it too (or plan to).
3. **Create a link from the old class to the new one.** Usually the old class constructs and owns an instance in a field. Avoid a back-link from new to old unless you really need it; one-way references are simpler.
4. **Use [Move Field](../move-field/) on each field you want to move.** Test after each one. Keep the old accessors on the original class as delegating methods for now, so callers do not change yet.
5. **Use [Move Function](../move-function/) to move methods to the new class.** Start with lower-level methods (those called by others rather than calling others), so each move has fewer dependencies to rewire. Test after each move.
6. **Review the interfaces of both classes.** Remove delegating methods that no caller needs, rename methods whose names made sense only in the old context, and decide whether the new class should be exposed to clients.
7. **Decide whether to expose the new object.** If you expose it, decide whether it is a reference or an immutable value. If it can be a value, [Change Reference to Value](../change-reference-to-value/) makes sharing it safe.

## Example

Here is a subscription class for a software-as-a-service product. It has collected payment-card details over time.

```typescript
type Plan = "starter" | "team" | "business";

const MONTHLY_PRICE_CENTS: Record<Plan, number> = {
  starter: 900,
  team: 2_900,
  business: 9_900,
};

export class Subscription {
  constructor(
    readonly accountId: string,
    public plan: Plan,
    public seats: number,
    public renewsOn: Date,
    public cardBrand: string,
    public cardLast4: string,
    public cardExpMonth: number,
    public cardExpYear: number,
    public cardProviderToken: string,
  ) {}

  monthlyChargeCents(): number {
    return MONTHLY_PRICE_CENTS[this.plan] * this.seats;
  }

  cardLabel(): string {
    return `${this.cardBrand} ending ${this.cardLast4}`;
  }

  cardExpiresBefore(date: Date): boolean {
    // Cards are valid through the last day of the expiry month.
    const firstInvalidDay = new Date(this.cardExpYear, this.cardExpMonth, 1);
    return firstInvalidDay <= date;
  }

  renewalNotice(): string {
    const warning = this.cardExpiresBefore(this.renewsOn)
      ? " Your card expires before then, please update it."
      : "";
    return (
      `Your ${this.plan} plan renews on ${this.renewsOn.toDateString()}. ` +
      `We will charge ${this.cardLabel()} ${(this.monthlyChargeCents() / 100).toFixed(2)}.` +
      warning
    );
  }
}
```

The five `card*` fields share a prefix, and `cardLabel` and `cardExpiresBefore` use only them. The account settings page, which deals with customers rather than subscriptions, has duplicated the label logic. That is enough evidence.

**Steps 2 and 3: create the class and link to it.** Construct it in the old constructor so callers are unaffected.

```typescript
export class PaymentCard {
  constructor(
    readonly brand: string,
    readonly last4: string,
    readonly expMonth: number,
    readonly expYear: number,
    readonly providerToken: string,
  ) {
    if (!/^d{4}$/.test(last4)) throw new RangeError("last4 must be four digits");
    if (expMonth < 1 || expMonth > 12) throw new RangeError("expMonth must be 1-12");
  }
}
```

**Step 4: move fields, one at a time, keeping delegating accessors.** After all five moves, the subscription looks like this inside, while its public surface is the same.

```typescript
export class Subscription {
  #card: PaymentCard;

  constructor(
    readonly accountId: string,
    public plan: Plan,
    public seats: number,
    public renewsOn: Date,
    cardBrand: string,
    cardLast4: string,
    cardExpMonth: number,
    cardExpYear: number,
    cardProviderToken: string,
  ) {
    this.#card = new PaymentCard(cardBrand, cardLast4, cardExpMonth, cardExpYear, cardProviderToken);
  }

  get cardBrand(): string {
    return this.#card.brand;
  }
  get cardLast4(): string {
    return this.#card.last4;
  }
  // ...and so on for the other three fields
}
```

**Step 5: move the methods.** `cardLabel` and `cardExpiresBefore` move to `PaymentCard`, losing their `card` prefix because the class name now supplies it.

```typescript
export class PaymentCard {
  // ...constructor as above

  label(): string {
    return `${this.brand} ending ${this.last4}`;
  }

  expiresBefore(date: Date): boolean {
    const firstInvalidDay = new Date(this.expYear, this.expMonth, 1);
    return firstInvalidDay <= date;
  }
}
```

**Steps 6 and 7: clean up the interfaces.** Callers that only read card fields through the subscription are switched to `subscription.card`, and the delegating getters are deleted. The card is immutable, so exposing it is safe, and replacing a card is a single assignment rather than five.

```typescript
export class Subscription {
  constructor(
    readonly accountId: string,
    public plan: Plan,
    public seats: number,
    public renewsOn: Date,
    public card: PaymentCard,
  ) {}

  monthlyChargeCents(): number {
    return MONTHLY_PRICE_CENTS[this.plan] * this.seats;
  }

  renewalNotice(): string {
    const warning = this.card.expiresBefore(this.renewsOn)
      ? " Your card expires before then, please update it."
      : "";
    return (
      `Your ${this.plan} plan renews on ${this.renewsOn.toDateString()}. ` +
      `We will charge ${this.card.label()} ${(this.monthlyChargeCents() / 100).toFixed(2)}.` +
      warning
    );
  }
}

// usage
const card = new PaymentCard("Visa", "4242", 6, 2026, "tok_9f8e7d");
const sub = new Subscription("acct_311", "team", 5, new Date(2026, 6, 1), card);
console.log(sub.renewalNotice());
// Your team plan renews on Wed Jul 01 2026. We will charge Visa ending 4242 145.00. Your card expires before then, please update it.

// The account settings page now reuses the same class.
console.log(card.label(), card.expiresBefore(new Date(2026, 5, 15)));
// Visa ending 4242 false

sub.card = new PaymentCard("Mastercard", "4444", 11, 2029, "tok_1a2b3c");
```

The final constructor signature changed, which is a breaking change for anyone constructing subscriptions. In a codebase with many call sites, keep the old constructor shape for a while (or add a static factory) and migrate callers with [Change Function Declaration](../change-function-declaration/). The refactoring is still worth it: the expiry rule now has unit tests of its own that do not need a plan, seat count, or renewal date, and the next feature, supporting bank debits as an alternative payment method, has an obvious seam where a `PaymentMethod` interface can go.

## When to use

- **When a subset of fields and methods forms its own concept**, often visible as a shared name prefix or a group of fields that are always set together.
- **When a class changes for unrelated reasons.** If two teams or two kinds of feature request keep editing the same class in different places, split along that line.
- **When you want to reuse part of a class elsewhere.** Extracting the part lets other classes hold it without inheriting or copying the rest.
- **When testing one behavior requires constructing a lot of unrelated state.** A smaller class needs only its own data in a test.
- **When only part of a class varies.** Extracting the varying part lets you replace it with different implementations (a step toward [Strategy](../strategy/) or [Replace Subclass with Delegate](../replace-subclass-with-delegate/)) without subclassing the whole thing.

## When to not use

- **When the "responsibility" is one field with no behavior.** A wrapper with a single property and no rules is not a class yet; leave the field where it is, or use [Replace Primitive with Object](../replace-primitive-with-object/) if the value has rules of its own.
- **When the split would cut across a tight cluster.** If the methods you want to move constantly read fields you want to keep, and vice versa, the two halves are really one concept. Extracting creates two classes that chatter with each other ([Feature Envy](../feature-envy/) in both directions).
- **When the class is a data holder at a boundary.** A [Data Transfer Object](../data-transfer-object/) that mirrors a JSON payload or a database row is shaped by its format. Model the concept in your domain code instead of restructuring the transport type.
- **When you would need a back-reference immediately.** If the new class can only do its job by calling back into the old one for most of its data, you have found a [Message Chains](../message-chains/) generator, not a clean boundary. Reconsider the split.
- **When the boundary is speculative.** Splitting a 120-line class into four 30-line classes in case one part is reused someday adds navigation without benefit. Wait until the pressure is real; see [Speculative Generality](../speculative-generality/).

## Inverse refactoring

[Inline Class](../inline-class/) is the exact inverse: it folds a class that no longer pulls its weight back into the class that uses it. The two are often used in sequence. When responsibilities are split badly between two classes, inline one into the other to get a single combined class, then extract again along a better line.

## Related patterns

- [Inline Class](../inline-class/): the inverse, merging a class that does too little back into its user.
- [Large Class](../large-class/): the code smell Extract Class treats most directly.
- [Divergent Change](../divergent-change/): the smell of one class changing for several unrelated reasons, cured by separating those reasons.
- [Data Clumps](../data-clumps/): groups of fields that travel together and want to be a class.
- [Move Field](../move-field/) and [Move Function](../move-function/): the smaller refactorings that carry out the extraction.
- [Single Responsibility Principle](../single-responsibility-principle/): the design principle behind the split.
- [Replace Primitive with Object](../replace-primitive-with-object/): the special case where the extracted class wraps one value.
- [Hide Delegate](../hide-delegate/): what to do if clients start reaching through the original class into the new one more than you want.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 7, "Encapsulation", presents Extract Class. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Extract Class", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/extractClass.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original entry, in the "Moving Features Between Objects" chapter.
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. The chapter on the Single Responsibility Principle explains splitting classes by reason to change.
- Craig Larman, *Applying UML and Patterns*, 3rd edition, Prentice Hall, 2004. The GRASP patterns High Cohesion and Information Expert give vocabulary for deciding where the split goes.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Several refactorings toward Strategy and State start from an extracted class.
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Chapter 20, "This Class Is Too Big and I Don't Want It to Get Any Bigger", covers finding responsibilities in large classes.
- Wikipedia, "Cohesion (computer science)". <https://en.wikipedia.org/wiki/Cohesion_(computer_science)>
- Wikipedia, "Single-responsibility principle". <https://en.wikipedia.org/wiki/Single-responsibility_principle>
