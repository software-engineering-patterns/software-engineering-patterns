---
title: Large Class
slug: large-class
category: code-smells
kind: code-smell
summary: A class that tries to do too much, shown by too many fields, too many methods, or too much code, so it is hard to understand, test, and change safely.
aliases:
  - Bloated Class
  - Blob
tags:
  - cohesion
  - maintainability
  - refactoring
  - code-quality
related:
  - god-object
  - divergent-change
  - long-function
  - data-clumps
  - extract-class
  - extract-superclass
  - single-responsibility-principle
  - high-cohesion
---

# Large Class

## Summary

A Large Class is a class that has taken on more than one job. You usually notice it by size: dozens of fields, a long list of methods, a file you scroll through for minutes. Size is the symptom, not the disease. The disease is low [cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)): groups of fields and methods that have little to do with each other share one class because it was the convenient place to put them. In *Refactoring*, Martin Fowler and Kent Beck observe that a class with too many fields is a natural home for [Duplicated Code](../duplicated-code/), and that the cure is almost always to find the smaller classes hiding inside it and pull them out.

## Symptoms

- Many instance fields, especially groups of fields that share a prefix or suffix (`billingStreet`, `billingCity`, `billingPostcode`; `retryCount`, `retryAt`, `retryReason`).
- Fields that are only used by a few methods, and methods that only use a few fields. If you drew a graph of which methods touch which fields, it would fall into clusters.
- Constructors with long parameter lists and setup code that most callers do not need.
- The class name is vague or carries a suffix such as `Manager`, `Service`, `Helper`, or `Processor` because no more specific name fits everything it does.
- Different callers use disjoint subsets of the public methods.
- Many unrelated reasons to change: the class shows up in commits about billing, emails, and reporting alike (that is [Divergent Change](../divergent-change/)).
- Tests need large fixtures, and a test for one feature fails because of a change to an unrelated feature in the same class.
- The file grows in almost every pull request, and merge conflicts in it are routine.

## Why it hurts

A class is a unit of understanding. When you open it, you expect to hold its purpose in your head. A class with five responsibilities forces you to load all five to change any one of them, because you cannot easily tell which fields the method you are editing really depends on.

Large classes also **hide concepts**. A cluster of fields named `cardLast4`, `cardBrand`, `cardExpiryMonth`, and `cardExpiryYear` is a payment method that never got its own name. Without a name, it has no tests of its own, no invariants (is an expired card allowed?), and no place for the logic that belongs with it, so that logic is spread across the methods of the large class and often duplicated.

They **concentrate change and risk**. Every feature touches the same file, which makes reviews slower, merge conflicts more frequent, and regressions more likely, because a change aimed at one responsibility can disturb another through shared state.

And they **resist reuse and testing**. You cannot reuse the dunning logic elsewhere without dragging along the billing, notification, and persistence code it sits next to. To test one behavior you have to build the entire object.

## Causes

- **Accretion.** Each feature adds "just one more field" to the class that is already open in the editor. No single change looks bad.
- **A name that invites everything.** `OrderManager` can accept any order-related code, so it does.
- **Fear of creating classes.** Some teams treat new classes as overhead, or a framework makes them awkward to wire up.
- **Procedural thinking in an object language.** Data and the functions over it get collected into one service class per feature instead of being modeled as several collaborating objects.
- **Missing domain vocabulary.** Nobody has named the concepts (billing schedule, retry policy, payment method), so there is nothing to extract into.

## Example

A subscription platform has a `Subscription` class. It started small. Now it handles the plan, the billing cycle, the stored card, failed-payment retries (dunning), and customer emails.

```typescript
type Plan = "basic" | "pro" | "team";

export class Subscription {
  plan: Plan;
  seats: number;
  // billing cycle
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  billingInterval: "month" | "year";
  // stored card
  cardBrand: string;
  cardLast4: string;
  cardExpiryMonth: number;
  cardExpiryYear: number;
  // dunning
  failedAttempts = 0;
  nextRetryAt: Date | null = null;
  // notifications
  customerEmail: string;
  lastReminderSentAt: Date | null = null;

  constructor(init: {
    plan: Plan; seats: number; start: Date; interval: "month" | "year"; email: string;
    card: { brand: string; last4: string; expMonth: number; expYear: number };
  }) {
    this.plan = init.plan;
    this.seats = init.seats;
    this.billingInterval = init.interval;
    this.currentPeriodStart = init.start;
    this.currentPeriodEnd = Subscription.addInterval(init.start, init.interval);
    this.customerEmail = init.email;
    this.cardBrand = init.card.brand;
    this.cardLast4 = init.card.last4;
    this.cardExpiryMonth = init.card.expMonth;
    this.cardExpiryYear = init.card.expYear;
  }

  priceCents(): number {
    const perSeat = { basic: 900, pro: 2900, team: 4900 }[this.plan];
    const monthly = perSeat * this.seats;
    return this.billingInterval === "year" ? monthly * 10 : monthly;
  }

  advancePeriod(): void {
    this.currentPeriodStart = this.currentPeriodEnd;
    this.currentPeriodEnd = Subscription.addInterval(this.currentPeriodStart, this.billingInterval);
  }

  cardExpiresBefore(date: Date): boolean {
    const expiry = new Date(Date.UTC(this.cardExpiryYear, this.cardExpiryMonth, 1));
    return expiry <= date;
  }

  recordFailedPayment(now: Date): void {
    this.failedAttempts++;
    const delayDays = [1, 3, 7][this.failedAttempts - 1];
    this.nextRetryAt = delayDays ? new Date(now.getTime() + delayDays * 86_400_000) : null;
  }

  shouldCancelForNonPayment(): boolean {
    return this.failedAttempts >= 3 && this.nextRetryAt === null;
  }

  renewalReminderText(): string {
    return `Your ${this.plan} plan renews on ${this.currentPeriodEnd.toDateString()} ` +
      `for $${(this.priceCents() / 100).toFixed(2)}, charged to ${this.cardBrand} ending ${this.cardLast4}.`;
  }

  private static addInterval(from: Date, interval: "month" | "year"): Date {
    const d = new Date(from);
    if (interval === "month") d.setUTCMonth(d.getUTCMonth() + 1);
    else d.setUTCFullYear(d.getUTCFullYear() + 1);
    return d;
  }
}
```

This is only about 80 lines, but the clusters are already visible. `advancePeriod` and `addInterval` touch only the period fields. `cardExpiresBefore` touches only card fields. `recordFailedPayment` and `shouldCancelForNonPayment` touch only dunning fields. In a real codebase each cluster grows its own edge cases (proration, card updates, grace periods), and the class doubles in size every few months.

Applying [Extract Class](../extract-class/) once per cluster gives each concept a name and a home:

```typescript
type Plan = "basic" | "pro" | "team";
type Interval = "month" | "year";

export class BillingPeriod {
  constructor(readonly start: Date, readonly interval: Interval) {}

  get end(): Date {
    const d = new Date(this.start);
    if (this.interval === "month") d.setUTCMonth(d.getUTCMonth() + 1);
    else d.setUTCFullYear(d.getUTCFullYear() + 1);
    return d;
  }

  next(): BillingPeriod {
    return new BillingPeriod(this.end, this.interval);
  }
}

export class PaymentCard {
  constructor(
    readonly brand: string,
    readonly last4: string,
    private readonly expMonth: number,
    private readonly expYear: number,
  ) {}

  expiresBefore(date: Date): boolean {
    return new Date(Date.UTC(this.expYear, this.expMonth, 1)) <= date;
  }

  describe(): string {
    return `${this.brand} ending ${this.last4}`;
  }
}

export class DunningSchedule {
  private static readonly retryDelaysDays = [1, 3, 7];
  #failedAttempts = 0;
  #nextRetryAt: Date | null = null;

  recordFailure(now: Date): void {
    this.#failedAttempts++;
    const delay = DunningSchedule.retryDelaysDays[this.#failedAttempts - 1];
    this.#nextRetryAt = delay ? new Date(now.getTime() + delay * 86_400_000) : null;
  }

  get nextRetryAt(): Date | null { return this.#nextRetryAt; }
  get exhausted(): boolean { return this.#failedAttempts >= DunningSchedule.retryDelaysDays.length && this.#nextRetryAt === null; }
}

export class Subscription {
  readonly dunning = new DunningSchedule();

  constructor(
    readonly plan: Plan,
    readonly seats: number,
    public period: BillingPeriod,
    public card: PaymentCard,
    readonly customerEmail: string,
  ) {}

  priceCents(): number {
    const perSeat = { basic: 900, pro: 2900, team: 4900 }[this.plan];
    return perSeat * this.seats * (this.period.interval === "year" ? 10 : 1);
  }

  renew(): void {
    this.period = this.period.next();
  }
}

export function renewalReminderText(sub: Subscription): string {
  return `Your ${sub.plan} plan renews on ${sub.period.end.toDateString()} ` +
    `for $${(sub.priceCents() / 100).toFixed(2)}, charged to ${sub.card.describe()}.`;
}

// Usage
const sub = new Subscription(
  "pro", 4,
  new BillingPeriod(new Date(Date.UTC(2026, 0, 15)), "month"),
  new PaymentCard("Visa", "4242", 3, 2027),
  "billing@acme.example",
);
sub.dunning.recordFailure(new Date());
if (sub.card.expiresBefore(sub.period.end)) console.log("Ask the customer to update their card");
console.log(renewalReminderText(sub));
```

Each new class is small enough to test exhaustively: `BillingPeriod.next` across month ends and leap years, `DunningSchedule` across retry counts, `PaymentCard.expiresBefore` at the boundary month. `Subscription` shrank to the plan, seats, and price, which is what the name promised. The reminder text moved out to a function, because formatting email copy is a presentation concern that changes for different reasons than billing rules.

## Refactorings that help

- [Extract Class](../extract-class/): the main tool. Find a cluster of fields and the methods that use them, and move them into a new class.
- [Extract Superclass](../extract-superclass/): when the cluster is behavior shared with other classes, pull it up into a common parent. Prefer delegation when the "is a" relationship is doubtful.
- [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/): when fields and methods apply only to some kinds of object (only "team" plans have seat admins), split by kind.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): when the class is large because of repeated switches on a type field.
- [Introduce Parameter Object](../introduce-parameter-object/): fields that always travel together, a [Data Clumps](../data-clumps/) signal, often become the first extracted class.
- [Extract Function](../extract-function/) and [Move Function](../move-function/): break up long methods first, so you can see which fields each piece really uses, then move the pieces to their new homes.

A useful trick from Fowler: look at how clients use the class. If different clients use different subsets of its features, each subset is a candidate for a separate class.

## When to use

Leaving a class large is a reasonable choice when:

- The class is a single cohesive concept with naturally many attributes, such as a generated data transfer object for a large external API payload.
- It is a [Facade](../facade/) that deliberately offers a broad, simple interface over several subsystems, and each method is a short delegation.
- It is generated code (protocol buffers, ORM models, parser output) that you do not edit by hand.
- The code is scheduled for deletion or replacement soon, and splitting it would only add churn.
- Splitting would scatter a tightly coupled algorithm (a state machine, a numeric solver) across classes that would then need to share all their state anyway.

## When to not use

Split the class when:

- You can name two or more distinct responsibilities, and the fields fall into clusters along those lines.
- Changes for unrelated features keep landing in the same file, and reviews or merges are slowing down because of it.
- Tests for one behavior require setting up state for several others.
- The same small group of fields is duplicated or passed around elsewhere.
- The class is growing toward a [God Object](../god-object/) that the rest of the system depends on.

## Related patterns

- [God Object](../god-object/): the anti-pattern at the end of this road, where one class knows and controls most of the system. A Large Class is the local smell; a God Object is the architectural consequence.
- [Divergent Change](../divergent-change/): one class changed for many different reasons. Often the same problem seen from the version history rather than the source.
- [Long Function](../long-function/): the method-level analog, and frequently found inside large classes.
- [Data Clumps](../data-clumps/): groups of fields that travel together and want to become their own class.
- [Single-Responsibility Principle](../single-responsibility-principle/): the principle that tells you where to cut.
- [High Cohesion](../high-cohesion/): the GRASP principle that a split restores.
- [Lazy Element](../lazy-element/): the opposite smell, a class too small to earn its keep. Do not overcorrect into dozens of trivial classes.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code" (written with Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, online catalog of refactorings, "Extract Class". <https://refactoring.com/catalog/extractClass.html>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, chapter 10, "Classes".
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. The source of the Single Responsibility Principle as commonly stated.
- William J. Brown, Raphael C. Malveau, Hays W. McCormick III, and Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. Describes "The Blob".
- Craig Larman, *Applying UML and Patterns*, 3rd edition, Prentice Hall, 2004. The GRASP principles, including High Cohesion.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003.
- Wikipedia, "God object". <https://en.wikipedia.org/wiki/God_object>
- Wikipedia, "Code smell". <https://en.wikipedia.org/wiki/Code_smell>
