---
title: Repeated Switches
slug: repeated-switches
category: code-smells
kind: code-smell
summary: The same switch or if-else chain on the same type code appears in several places, so adding a case means finding and editing every copy.
aliases:
  - Switch Statements
tags:
  - refactoring
  - conditionals
  - polymorphism
  - object-oriented-design
related:
  - replace-conditional-with-polymorphism
  - shotgun-surgery
  - conditional-complexity
  - strategy
  - state
  - visitor
  - open-closed-principle
  - algebraic-data-type
---

# Repeated Switches

## Summary

Repeated Switches is the smell of the same conditional appearing again and again: a `switch` on `plan.tier` in pricing, another in seat limits, another in feature checks, another in the billing email. Each one encodes part of what a tier means, so adding a new tier means finding every switch and adding a case, and forgetting one produces a bug. A single switch is fine. The smell is the repetition. The usual cure is to replace the repeated conditionals with [polymorphism](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)), or with one table of per-case behavior, so that each case is defined in one place.

The smell was called Switch Statements in the first edition of Fowler's *Refactoring* (1999), which treated switch statements in general with suspicion. The second edition (2018) renamed it Repeated Switches and narrowed it: a lone, well-placed switch is not a smell; the same switching logic duplicated across the code is.

## Symptoms

- Searching for one type code (`"enterprise"`, `PlanTier.Team`, `case 3:`) returns hits in many files, each inside a `switch` or an `if`/`else if` chain.
- The chains list the same set of cases, in the same or different orders, sometimes with a `default` that silently handles cases nobody thought about.
- Adding a variant requires a checklist ("add it to the price switch, the limits switch, the feature gate, the label, the export") and the checklist is sometimes wrong.
- A bug report reads like "the new plan works everywhere except X", where X is the switch somebody missed.
- A `default` branch throws "unknown tier" at run time, which is how you discover a missed case in production.
- The cases differ in several related ways at once: a price, a limit, a label, a policy. That bundle of differences is a type that has not been named.

## Why it hurts

Repeated Switches is a particular, very common form of [Shotgun Surgery](../shotgun-surgery/). The knowledge of what a variant means is scattered across every switch that mentions it.

- **Adding a case is expensive and risky.** Each switch is a place to edit, and nothing in a plain `switch` on a `string` tells you that you missed one. The [Open-Closed Principle](../open-closed-principle/) is violated in the most practical way: extending the system means modifying many existing functions.
- **Defaults hide mistakes.** A `default:` branch that returns a reasonable value turns a missed case into wrong behavior rather than an error. A new "business" plan quietly gets the free plan's seat limit.
- **Logic is duplicated.** The switches often share structure, and fixes applied to one are not applied to the others.
- **The concept is invisible.** "What does an enterprise plan include?" has no single answer in the code. You have to read every switch and assemble it in your head.
- **Testing is scattered.** Each switch needs its own tests per case, and there is no natural place to test a variant as a whole.

## Causes

- **Type codes instead of types.** A string or enum field drives behavior, and every module that needs that behavior switches on the field. This usually starts as [Primitive Obsession](../primitive-obsession/).
- **Procedural decomposition.** Code organized around operations (a pricing module, a limits module, an email module) naturally grows one switch per operation.
- **Incremental features.** The first switch was the right call. The second was copied from the first. By the fifth, the pattern has become the architecture.
- **Fear of class hierarchies.** Developers who have been burned by deep inheritance avoid polymorphism entirely, even where it fits well.
- **Boundaries between teams.** Each team adds its own conditional on a shared type code rather than asking the owning team to add behavior to the type.

## Example

A software-as-a-service product sells three subscription tiers. The tier is a string, and four modules switch on it.

```typescript
type Tier = "free" | "team" | "enterprise";

interface Subscription { tier: Tier; seats: number }

// billing/pricing.ts
export function monthlyPriceCents(sub: Subscription): number {
  switch (sub.tier) {
    case "free": return 0;
    case "team": return 1_200 * sub.seats;
    case "enterprise": return Math.max(50_000, 2_500 * sub.seats);
    default: return 0;
  }
}

// accounts/limits.ts
export function seatLimit(tier: Tier): number {
  if (tier === "team") return 50;
  if (tier === "enterprise") return Number.POSITIVE_INFINITY;
  return 3;
}

// auth/sso.ts
export function canUseSingleSignOn(tier: Tier): boolean {
  return tier === "enterprise";
}

// web/labels.ts
export function tierLabel(tier: Tier): string {
  switch (tier) {
    case "free": return "Free";
    case "team": return "Team";
    case "enterprise": return "Enterprise";
    default: return "Unknown";
  }
}
```

The business adds a "business" tier: $20 per seat, up to 250 seats, with single sign-on. Extending the `Tier` union makes nothing fail to compile, because every function has a `default`, an implicit fallthrough, or an equality check that just returns `false`. A new business customer would pay $0, get 3 seats, no single sign-on, and see "Unknown" in the header. Four bugs from one change.

There are two good cures in TypeScript. The object-oriented one applies [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): each tier becomes an object that answers all the questions about itself, and a single lookup creates it.

```typescript
interface TierPolicy {
  readonly label: string;
  readonly seatLimit: number;
  readonly singleSignOn: boolean;
  monthlyPriceCents(seats: number): number;
}

const TIERS = {
  free: { label: "Free", seatLimit: 3, singleSignOn: false, monthlyPriceCents: () => 0 },
  team: { label: "Team", seatLimit: 50, singleSignOn: false, monthlyPriceCents: (seats) => 1_200 * seats },
  business: { label: "Business", seatLimit: 250, singleSignOn: true, monthlyPriceCents: (seats) => 2_000 * seats },
  enterprise: {
    label: "Enterprise",
    seatLimit: Number.POSITIVE_INFINITY,
    singleSignOn: true,
    monthlyPriceCents: (seats) => Math.max(50_000, 2_500 * seats),
  },
} satisfies Record<string, TierPolicy>;

export type Tier = keyof typeof TIERS;

export class Subscription {
  constructor(readonly tier: Tier, readonly seats: number) {
    if (seats > this.policy.seatLimit) throw new Error(`${this.policy.label} allows at most ${this.policy.seatLimit} seats`);
  }

  private get policy(): TierPolicy {
    return TIERS[this.tier]; // the one place that dispatches on the tier
  }

  get monthlyPriceCents(): number { return this.policy.monthlyPriceCents(this.seats); }
  get label(): string { return this.policy.label; }
  get canUseSingleSignOn(): boolean { return this.policy.singleSignOn; }
}

// Usage
const acme = new Subscription("business", 40);
console.log(acme.label, acme.monthlyPriceCents, acme.canUseSingleSignOn); // Business 80000 true
```

Now a tier is defined in one place, and `satisfies Record<string, TierPolicy>` means a new tier that forgets its seat limit or price is a compile error. Consumers ask the subscription instead of switching. When per-tier behavior gets richer (different proration rules, different trial handling), the plain objects can become classes implementing `TierPolicy`, which is the textbook [Strategy](../strategy/) arrangement.

The functional cure keeps the switches but makes them safe. TypeScript checks exhaustiveness on a [tagged union](https://en.wikipedia.org/wiki/Tagged_union) when you remove the `default` and assign the leftover value to `never`:

```typescript
function assertNever(value: never): never {
  throw new Error(`Unhandled case: ${String(value)}`);
}

export function tierLabel(tier: "free" | "team" | "business" | "enterprise"): string {
  switch (tier) {
    case "free": return "Free";
    case "team": return "Team";
    case "business": return "Business";
    case "enterprise": return "Enterprise";
    default: return assertNever(tier); // compile error here if a case is missing
  }
}
```

This turns every forgotten case into a compile error, which removes most of the risk. It does not remove the scattering: you still visit every switch. Choose between the two cures by asking which axis changes more often. This trade-off is known as the [expression problem](https://en.wikipedia.org/wiki/Expression_problem). If you add new variants more often than new operations, gather behavior per variant (polymorphism, policy tables). If you add new operations more often than new variants, as with an abstract syntax tree in a compiler, keep the operations together and use exhaustive switches or the [Visitor](../visitor/) pattern.

## Refactorings that help

- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): the primary cure. Create one type per case and move each branch into the corresponding type.
- [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/): a preparatory step when the type code lives on an existing class.
- [Replace Conditional Logic with Strategy](../replace-conditional-logic-with-strategy/): Joshua Kerievsky's variant, which moves the varying logic into strategy objects rather than subclasses, useful when the host class already has a superclass or the variant can change at run time.
- [Replace Primitive with Object](../replace-primitive-with-object/): turn the string or enum code into an object first, which gives the behavior somewhere to go.
- [Introduce Special Case](../introduce-special-case/): when one of the repeated branches is a check for a special value (such as a missing customer), give that value its own object.
- [Combine Functions into Class](../combine-functions-into-class/): gather the per-case functions into one place if you prefer a table of policies over a class hierarchy.

## When to use

These are the situations where tolerating the smell is a reasonable choice.

- The switch appears once. A single switch in a factory that maps a code to an object is the standard way to enter a polymorphic world; Robert C. Martin's *Clean Code* makes the same allowance.
- The set of cases is closed and stable, the operations change often, and the switches are exhaustive with compile-time checking. This is the functional side of the expression problem, and it is a deliberate design rather than a smell.
- The switch is at a boundary, translating external codes (HTTP status codes, message types, database enums) into your own types. Mapping code at a boundary is expected to switch.
- There are two cases and they are unlikely to grow. Replacing a single `if` on a boolean flag with a class hierarchy is over-engineering.

## When to not use

These are the situations where you should fix the smell rather than live with it.

- The same type code is switched on in three or more places, and new cases are added several times a year.
- A missed case has already caused a production bug, especially one masked by a `default` branch.
- The cases differ in a bundle of related ways (price, limits, labels, permissions) that together describe a concept.
- Teams other than the owner of the type code are adding their own switches on it.
- The switches have no exhaustiveness checking and cannot easily be given any.

## Related patterns

- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): the refactoring that resolves the smell.
- [Shotgun Surgery](../shotgun-surgery/): the broader smell; repeated switches are among its most common causes.
- [Conditional Complexity](../conditional-complexity/): Kerievsky's smell about a single conditional that has grown large and tangled. Repeated Switches is about the same conditional duplicated; Conditional Complexity is about one conditional being too complicated. Both often lead to [Strategy](../strategy/).
- [Strategy](../strategy/) and [State](../state/): the patterns most often introduced to replace the switches, depending on whether the variant is chosen once or changes over an object's lifetime.
- [Visitor](../visitor/): the object-oriented way to keep operations together when variants are stable and operations are not.
- [Algebraic Data Type](../algebraic-data-type/): closed unions with exhaustive matching, the functional alternative that makes repeated switches safe.
- [Open-Closed Principle](../open-closed-principle/): the principle that repeated switches violate.

## References and further reading

- Martin Fowler, with contributions by Kent Beck, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code". <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, with Kent Beck, John Brant, William Opdyke, and Don Roberts, *Refactoring: Improving the Design of Existing Code*, Addison-Wesley, 1999. The "Switch Statements" smell.
- Martin Fowler, "Replace Conditional with Polymorphism", refactoring catalog. <https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. <https://www.informit.com/store/refactoring-to-patterns-9780321213358>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. Chapter 3 discusses switch statements.
- Philip Wadler, "The Expression Problem", email to the Java Genericity mailing list, 1998. See also Wikipedia, "Expression problem". <https://en.wikipedia.org/wiki/Expression_problem>
- TypeScript Handbook, "Narrowing", including exhaustiveness checking with `never`. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. <https://www.informit.com/store/refactoring-workbook-9780321109293>
