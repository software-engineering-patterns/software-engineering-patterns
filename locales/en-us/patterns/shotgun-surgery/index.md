---
title: Shotgun Surgery
slug: shotgun-surgery
category: code-smells
kind: code-smell
summary: One logical change forces many small edits scattered across many modules, so a missed edit becomes a bug.
aliases: []
tags:
  - refactoring
  - coupling
  - cohesion
  - maintainability
related:
  - divergent-change
  - repeated-switches
  - duplicated-code
  - common-closure-principle
  - high-cohesion
  - move-function
  - combine-functions-into-class
  - inline-class
---

# Shotgun Surgery

## Summary

Shotgun Surgery is the smell you notice when one small change in requirements forces you to make many small edits in many different modules. The knowledge behind a single decision has been sprayed across the codebase, so changing that decision means hunting down every fragment. It is the mirror image of [Divergent Change](../divergent-change/): there, one module changes for many reasons; here, one reason changes many modules. The cure is to gather the scattered knowledge into one place.

## Symptoms

- A ticket that sounds like a one-line change ("add a same-day shipping option", "raise the free-shipping threshold") produces a pull request that touches eight files in five directories.
- You keep a mental or written checklist for certain changes: "when you add a payment method, remember to update the enum, the validator, the receipt template, the refund handler, and the admin filter."
- Bugs appear because one place was forgotten. The new option works at checkout but shows a blank label on the packing slip, or the email still says the old threshold.
- The same literal, rule, or list of cases appears in several modules, each slightly different in form: a number in one place, a string in another, a conditional in a third.
- Searching the code for a business term returns dozens of hits spread across layers, and none of them is clearly the owner.
- Version control analysis shows strong change coupling: certain files almost always change together, though they live far apart and nothing in the code says they are related.

## Why it hurts

Shotgun Surgery is a [coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) problem in disguise. The modules involved may have no compile-time dependency on each other at all, yet they are coupled through shared knowledge: each one encodes part of the same decision. That hidden coupling is worse than an explicit dependency, because no tool will tell you about it.

- **Missed edits become bugs.** When a change requires edits in N places and nothing enforces consistency, the probability that someone misses one grows with N and with the age of the code. The resulting bug is usually inconsistency: the cart and the invoice disagree.
- **Changes are slow and scary.** Each change starts with an archaeology phase: find every fragment. Experienced developers carry this knowledge in their heads, which makes them a bottleneck and makes onboarding slow.
- **Reviews cannot catch omissions.** A reviewer sees the eight files you touched, not the ninth you forgot.
- **Rules drift apart.** Copies of a rule evolve independently. After a while nobody knows which version is right, and fixing one copy silently diverges it from the rest.
- **Ownership blurs.** No single module is responsible for the concept, so no single test suite covers it completely.

The design principle at stake is to keep together what changes together, which Robert C. Martin expresses at the package level as the [Common Closure Principle](../common-closure-principle/) and which David Parnas expressed in 1972 as [information hiding](https://en.wikipedia.org/wiki/Information_hiding): each module should hide one design decision that is likely to change.

## Causes

- **Copy and paste.** The fastest way to make the shipping page know about free shipping is to copy the rule from the cart. Do this a few times and the rule lives in four places. See [Duplicated Code](../duplicated-code/).
- **Switching on the same type code everywhere.** Each module that needs to behave differently per case gets its own `switch` or `if` chain. Adding a case means visiting every one. This specific form has its own name: [Repeated Switches](../repeated-switches/).
- **Layered architecture taken too literally.** A feature that spans the user interface, the application service, the domain, and the database may require touching each layer. Some of this is inherent, but when every layer re-derives the same rule, you have scattered knowledge rather than layering.
- **Over-eager splitting.** Breaking a cohesive concept into many tiny classes or services, often to cure Divergent Change or to follow a rule of thumb about size, can leave a single concept spread across too many homes.
- **[Cross-cutting concerns](https://en.wikipedia.org/wiki/Cross-cutting_concern).** Logging, authorization, auditing, and caching naturally touch many modules. If each module implements them by hand, any change to the policy becomes shotgun surgery.

## Example

An online shop supports "standard" and "express" shipping. The business asks for a third option, "same-day", available only in some cities, with its own fee and its own label color in the warehouse. Here is where the existing knowledge about shipping methods lives.

```typescript
// cart/pricing.ts
export function shippingFeeCents(method: string, subtotalCents: number): number {
  if (method === "express") return 1_500;
  return subtotalCents >= 5_000 ? 0 : 499; // standard, free over $50
}

// checkout/validation.ts
export function validateShipping(method: string, postalCode: string): string | null {
  if (method !== "standard" && method !== "express") return "Unknown shipping method";
  if (method === "express" && postalCode.startsWith("99")) return "Express is not available in Alaska";
  return null;
}

// warehouse/labels.ts
export function labelColor(method: string): "red" | "white" {
  return method === "express" ? "red" : "white";
}

// notifications/emails.ts
export function deliveryPromise(method: string): string {
  return method === "express"
    ? "Arrives in 1 to 2 business days."
    : "Arrives in 3 to 5 business days. Orders over $50 ship free.";
}

// admin/reports.ts
export const SHIPPING_METHODS_FOR_FILTER = ["standard", "express"];
```

To add same-day shipping you must edit five files in five areas, each with a different encoding of the same facts: a fee, availability rules, a label color, a delivery promise, and membership in the list of methods. Miss the label file and same-day parcels go out with a white label, which the warehouse treats as standard. Note also that "$50" lives as `5_000` in one place and as English text in another, so a threshold change is its own small shotgun.

The refactoring gathers everything the system knows about a shipping method into one module, using [Move Function](../move-function/) and [Combine Functions into Class](../combine-functions-into-class/). Each consumer now asks that module instead of deciding for itself.

```typescript
// shipping/methods.ts: the single owner of shipping knowledge.
export const FREE_SHIPPING_THRESHOLD_CENTS = 5_000;

interface ShippingMethodPolicy {
  label: string;
  labelColor: "red" | "white" | "green";
  feeCents(subtotalCents: number): number;
  isAvailable(postalCode: string): boolean;
  deliveryPromise: string;
}

const SAME_DAY_POSTAL_PREFIXES = ["100", "941", "606"];
const formatDollars = (cents: number) => `$${(cents / 100).toFixed(0)}`;

export const SHIPPING_METHODS = {
  standard: {
    label: "Standard",
    labelColor: "white",
    feeCents: (subtotal) => (subtotal >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : 499),
    isAvailable: () => true,
    deliveryPromise: `Arrives in 3 to 5 business days. Orders over ${formatDollars(FREE_SHIPPING_THRESHOLD_CENTS)} ship free.`,
  },
  express: {
    label: "Express",
    labelColor: "red",
    feeCents: () => 1_500,
    isAvailable: (postalCode) => !postalCode.startsWith("99"),
    deliveryPromise: "Arrives in 1 to 2 business days.",
  },
  sameDay: {
    label: "Same-day",
    labelColor: "green",
    feeCents: () => 2_500,
    isAvailable: (postalCode) => SAME_DAY_POSTAL_PREFIXES.some((p) => postalCode.startsWith(p)),
    deliveryPromise: "Arrives today if ordered before 11 a.m.",
  },
} satisfies Record<string, ShippingMethodPolicy>;

export type ShippingMethod = keyof typeof SHIPPING_METHODS;

export function isShippingMethod(value: string): value is ShippingMethod {
  return Object.hasOwn(SHIPPING_METHODS, value);
}

export function shippingPolicy(method: ShippingMethod): ShippingMethodPolicy {
  return SHIPPING_METHODS[method];
}
```

The consumers shrink to one-line delegations, and none of them mentions a specific method any more.

```typescript
import { isShippingMethod, shippingPolicy, SHIPPING_METHODS, type ShippingMethod } from "../shipping/methods";

// cart/pricing.ts
export const shippingFeeCents = (method: ShippingMethod, subtotalCents: number) =>
  shippingPolicy(method).feeCents(subtotalCents);

// checkout/validation.ts
export function validateShipping(method: string, postalCode: string): string | null {
  if (!isShippingMethod(method)) return "Unknown shipping method";
  const policy = shippingPolicy(method);
  return policy.isAvailable(postalCode) ? null : `${policy.label} is not available for ${postalCode}`;
}

// warehouse/labels.ts
export const labelColor = (method: ShippingMethod) => shippingPolicy(method).labelColor;

// notifications/emails.ts
export const deliveryPromise = (method: ShippingMethod) => shippingPolicy(method).deliveryPromise;

// admin/reports.ts
export const SHIPPING_METHODS_FOR_FILTER = Object.keys(SHIPPING_METHODS) as ShippingMethod[];

// Usage at checkout
const method = "sameDay";
const error = validateShipping(method, "10001");
if (error === null) {
  console.log(shippingFeeCents(method, 3_200), labelColor(method), deliveryPromise(method));
}
```

Adding a fourth method is now one edit in one file. The `satisfies` clause makes the compiler reject a new entry that forgets a label color or a delivery promise, which turns the old checklist into a type error. The threshold also has one home, so the fee and the email text can no longer disagree.

## Refactorings that help

- [Move Function](../move-function/) and [Move Field](../move-field/): move each scattered fragment to the module that should own the concept. Often you create that module first, empty, and then move fragments into it one at a time.
- [Combine Functions into Class](../combine-functions-into-class/): when the fragments operate on the same data, gather them around it. A lookup table of policy objects, as in the example, is a lightweight version.
- [Inline Function](../inline-function/) and [Inline Class](../inline-class/): when the concept was split into too many tiny pieces, merge them back first, then split along better lines. Fowler recommends this route explicitly, accepting a temporarily large class as a step toward a better one.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): when the scattered fragments are switches on the same type code.
- [Split Phase](../split-phase/): occasionally the right move is to compute a fact once, early, and pass the result along rather than having every later stage re-derive it.

## When to use

These are the situations where tolerating the smell is a reasonable choice.

- The change touches several layers for legitimate reasons. Adding a new field to a form usually means editing the user interface, the API contract, the domain model, and a database migration. Each edit expresses a different concern; that is layering, not scattered knowledge. Keep these edits small and mechanical.
- The change happens rarely, perhaps once a year, and the places to edit are few and easy to find with one search. The cost of a new abstraction may outweigh the occasional extra edit.
- The modules belong to separately deployed services owned by different teams. Centralizing a rule in a shared library couples their release cycles; a little duplication, guarded by [Consumer-Driven Contracts](../consumer-driven-contracts/) or shared tests, may be the better deal.
- A cross-cutting concern is already handled by a framework mechanism such as middleware or decorators, and the remaining per-module edits are one-line opt-ins.

## When to not use

These are the situations where you should fix the smell rather than live with it.

- A forgotten edit has already caused a production bug, or reviewers keep catching omissions.
- Your team maintains a "how to add an X" checklist longer than two or three steps.
- The scattered knowledge is a business rule (prices, limits, eligibility, compliance) where inconsistency costs money or creates legal risk.
- The same set of files shows up together in commit after commit, and the change rate is high.
- New team members cannot make the change without help from the one person who knows where all the pieces are.

## Related patterns

- [Divergent Change](../divergent-change/): the opposite smell. One module with many reasons to change versus one reason touching many modules. The ideal is a one-to-one mapping between reasons to change and modules.
- [Repeated Switches](../repeated-switches/): a specific and very common cause of Shotgun Surgery, where the scattered fragments are conditionals on the same type code.
- [Duplicated Code](../duplicated-code/): copied logic is scattered knowledge; removing duplication often removes shotgun surgery too.
- [Common Closure Principle](../common-closure-principle/): group into one component the classes that change for the same reasons.
- [High Cohesion](../high-cohesion/): gathering a concept into one module raises cohesion and lowers hidden coupling.
- [Move Function](../move-function/), [Combine Functions into Class](../combine-functions-into-class/), and [Inline Class](../inline-class/): the main refactorings that consolidate scattered knowledge.

## References and further reading

- Martin Fowler, with contributions by Kent Beck, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code". <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, with Kent Beck, John Brant, William Opdyke, and Don Roberts, *Refactoring: Improving the Design of Existing Code*, Addison-Wesley, 1999.
- Martin Fowler, online catalog of refactorings. <https://refactoring.com/catalog/>
- Wikipedia, "Shotgun surgery". <https://en.wikipedia.org/wiki/Shotgun_surgery>
- David L. Parnas, "On the Criteria to Be Used in Decomposing Systems into Modules", *Communications of the ACM*, 15(12), 1972. <https://doi.org/10.1145/361598.361623>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. Covers the Common Closure Principle.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. <https://www.informit.com/store/refactoring-workbook-9780321109293>
- Adam Tornhill, *Your Code as a Crime Scene*, Pragmatic Bookshelf, 2015. Describes temporal (change) coupling analysis, a practical way to detect this smell from version control history.
- Mika Mäntylä, Jari Vanhanen, and Casper Lassenius, "A Taxonomy and an Initial Empirical Study of Bad Smells in Code", ICSM, IEEE, 2003. <https://doi.org/10.1109/ICSM.2003.1235447>
