---
title: Lazy Element
slug: lazy-element
category: code-smells
kind: code-smell
summary: A function, class, or hierarchy level that does too little to justify the name, file, and indirection it adds.
aliases:
  - Lazy Class
tags:
  - refactoring
  - simplicity
  - dispensables
  - indirection
related:
  - inline-function
  - inline-class
  - collapse-hierarchy
  - speculative-generality
  - middle-man
  - dead-code
  - keep-it-simple
  - indirection
---

# Lazy Element

## Summary

A Lazy Element is a program element (a function, a class, a module, or a level in an inheritance hierarchy) that no longer pulls its weight. Its body is about as simple as its name, so it adds a hop for the reader without adding meaning. Martin Fowler and Kent Beck listed this smell as "Lazy Class" in the first edition of *Refactoring* (1999); the second edition (2018) widened it to "Lazy Element" because functions and hierarchies can be lazy too. The cure is usually to inline the element into its callers and delete it.

## Symptoms

- A class with one short method and no state of its own, or with state that is only ever read back by that one method.
- A function whose body is a single expression that reads just as clearly as its name: `getZone(order)` returning `order.zone`.
- An abstract base class with exactly one subclass, where the base adds no behavior and the subclass overrides everything.
- A file or module that contains one trivial export and is imported in one place.
- You open the definition to understand a call, and find the call site would have been clearer with the body written inline.
- Code review comments like "why is this its own class?" that nobody can answer.

Notice what is *not* a symptom: being small. A two-line function called `isEligibleForFreeShipping` that wraps a compound condition is doing real work, because its name explains intent the body does not. Fowler is a strong advocate of tiny functions; the test is whether the name says more than the body, not how many lines there are.

## Why it hurts

**Every element costs attention.** Each class or function is something a reader must find, open, understand, and remember. When it carries meaning, that cost buys [abstraction](https://en.wikipedia.org/wiki/Abstraction_(computer_science)). When it carries none, the cost is pure overhead. The aphorism often called the [fundamental theorem of software engineering](https://en.wikipedia.org/wiki/Fundamental_theorem_of_software_engineering) says any problem can be solved by another level of [indirection](../indirection/), and its usual corollary warns that too many levels become a problem of their own.

**It suggests a design that is not there.** A `ZoneRateLookup` class implies there is something interesting about looking up rates: caching, a remote source, versioning. Readers go looking for that complexity and waste time when it does not exist. Worse, they may start adding to the class because its existence implies that is where such logic belongs.

**It scatters simple logic.** Three lazy elements spread across three files turn a ten-line calculation into a scavenger hunt. John Ousterhout calls these "shallow modules": their interface is nearly as complex as their implementation, so they hide nothing.

**It makes change slower.** Every extra element is another place to update when the data shape changes, another constructor to wire up, another mock in a test.

## Causes

- **Shrinkage after refactoring.** The class once did a lot; behavior moved elsewhere and the shell remained. This is the most common cause, and an innocent one.
- **Planned growth that never happened.** Someone created the element expecting it to grow. When the growth was explicitly anticipated, the smell overlaps with [Speculative Generality](../speculative-generality/).
- **Rule-following.** "Every concept gets its own class" or "every function must be under five lines" applied without judgment.
- **Framework ceremony.** A layered template insists on a service, a manager, and a helper for each entity, even when one of them has nothing to do.
- **Fear of deletion.** Removing a class feels riskier than leaving it, so lazy elements accumulate.

## Example

A shipping module computes the cost of sending an order and notifies the customer. Over time, its logic was simplified, but the structure was not.

```typescript
interface Order {
  id: string;
  customerEmail: string;
  weightGrams: number;
  destinationZone: "domestic" | "international";
}

interface Mailer {
  deliver(message: { to: string; subject: string; text: string }): Promise<void>;
}

const ZONE_RATES_CENTS_PER_KG = { domestic: 450, international: 1_800 } as const;

// Once fetched rates from a carrier API; now just reads a constant.
class ZoneRateLookup {
  rateFor(zone: Order["destinationZone"]): number {
    return ZONE_RATES_CENTS_PER_KG[zone];
  }
}

function getZone(order: Order): Order["destinationZone"] {
  return order.destinationZone;
}

class ShippingCostCalculator {
  private readonly rates = new ZoneRateLookup();

  calculate(order: Order): number {
    return Math.ceil(order.weightGrams / 1000) * this.rates.rateFor(getZone(order));
  }
}

abstract class BaseNotifier {
  protected formatSubject(subject: string): string {
    return subject;
  }
  abstract send(to: string, subject: string, body: string): Promise<void>;
}

class EmailNotifier extends BaseNotifier {
  constructor(private readonly mailer: Mailer) {
    super();
  }

  async send(to: string, subject: string, body: string): Promise<void> {
    await this.mailer.deliver({ to, subject: this.formatSubject(subject), text: body });
  }
}
```

Four elements are lazy here. `ZoneRateLookup` wraps an object lookup. `getZone` wraps a property read. `ShippingCostCalculator` is a class with no state worth having, holding one calculation. `BaseNotifier` has a single subclass and its only concrete method returns its argument unchanged.

Applying [Inline Class](../inline-class/), [Inline Function](../inline-function/), and [Collapse Hierarchy](../collapse-hierarchy/) leaves the logic in one readable place. One new function is introduced deliberately, because its name says something the arithmetic does not:

```typescript
const billableKilograms = (weightGrams: number): number => Math.ceil(weightGrams / 1000);

export function shippingCostCents(order: Order): number {
  return billableKilograms(order.weightGrams) * ZONE_RATES_CENTS_PER_KG[order.destinationZone];
}

export class EmailNotifier {
  constructor(private readonly mailer: Mailer) {}

  async send(to: string, subject: string, body: string): Promise<void> {
    await this.mailer.deliver({ to, subject, text: body });
  }
}
```

And the usage, which got simpler as a side effect, because callers no longer construct a calculator object:

```typescript
export async function confirmShipment(order: Order, notifier: Pick<EmailNotifier, "send">): Promise<void> {
  const cost = shippingCostCents(order);
  await notifier.send(
    order.customerEmail,
    `Order ${order.id} has shipped`,
    `Shipping charged: $${(cost / 100).toFixed(2)}`,
  );
}
```

The `Pick<EmailNotifier, "send">` parameter type means tests can pass any object with a matching `send` method. In TypeScript, [structural typing](https://en.wikipedia.org/wiki/Structural_type_system) makes a base class unnecessary for substitution, which is one reason single-subclass hierarchies are so often lazy in this language.

## Refactorings that help

- [Inline Function](../inline-function/): replace calls to a function whose body is as clear as its name, then delete it.
- [Inline Class](../inline-class/): move the features of a class that does too little into the class that uses it, then delete it. This is the inverse of [Extract Class](../extract-class/).
- [Collapse Hierarchy](../collapse-hierarchy/): merge a superclass and subclass that are no longer different enough to be separate.
- [Remove Dead Code](../remove-dead-code/): when inlining shows that the element was not used at all, delete it outright.
- [Remove Middle Man](../remove-middle-man/): when the element is lazy because it only forwards calls to another object.

## When to use

Tolerating a lazy element is reasonable when:

- It is a published interface (an exported library API, a plugin contract, a module boundary another team depends on) and removing it would break consumers for no gain to them.
- It is a seam you actively use: a small wrapper around the clock, the file system, or a third-party SDK that lets tests substitute a fake.
- It names a domain concept that the team discusses, and the implementation is simple today but the name is part of the [ubiquitous language](https://martinfowler.com/bliki/UbiquitousLanguage.html).
- It isolates a dependency you expect to replace soon for a concrete, scheduled reason, not a hypothetical one.
- The element is genuinely small but its name explains intent better than its body, which is not a lazy element at all.

## When to not use

Inline the element rather than tolerating it when:

- Readers repeatedly open it, find nothing interesting, and return to the caller.
- New logic is being added to it simply because it exists, growing a misplaced responsibility.
- It is one of several lazy layers stacked on each other, so a simple call travels through three files.
- It exists only because "we might need it later" and later has not arrived; treat it as [Speculative Generality](../speculative-generality/) and remove it.
- It forces extra wiring, such as dependency-injection registrations or mock setups, that costs more than the element is worth.

## Related patterns

- [Speculative Generality](../speculative-generality/): an element built for an imagined future is lazy for a specific reason; Lazy Element covers elements that are thin for any reason, often after shrinking.
- [Middle Man](../middle-man/): a class whose methods mostly forward to another object; a specific kind of laziness about delegation.
- [Dead Code](../dead-code/): code that is never run; a lazy element is used, but adds nothing.
- [Inline Function](../inline-function/), [Inline Class](../inline-class/), [Collapse Hierarchy](../collapse-hierarchy/): the refactorings that remove the smell.
- [Keep It Simple](../keep-it-simple/): the principle the smell violates.
- [Indirection](../indirection/): every element adds indirection; this smell is indirection that has stopped paying for itself.
- [Large Class](../large-class/): the opposite failure; extracting from a large class can overshoot and produce lazy pieces.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code" (with Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition, Addison-Wesley, 1999, where the smell appears as "Lazy Class".
- Martin Fowler, "Inline Class", Refactoring catalog. <https://refactoring.com/catalog/inlineClass.html>
- Martin Fowler, "Inline Function", Refactoring catalog. <https://refactoring.com/catalog/inlineFunction.html>
- Martin Fowler, "Collapse Hierarchy", Refactoring catalog. <https://refactoring.com/catalog/collapseHierarchy.html>
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018, chapter 4, "Modules Should Be Deep".
- Mika Mäntylä, Jari Vanhanen, and Casper Lassenius, "A Taxonomy and an Initial Empirical Study of Bad Smells in Code", Proceedings of the International Conference on Software Maintenance (ICSM), IEEE, 2003. Groups Lazy Class with the "dispensable" smells.
- Martin Fowler, "CodeSmell", martinfowler.com. <https://martinfowler.com/bliki/CodeSmell.html>
- Wikipedia, "Code smell". <https://en.wikipedia.org/wiki/Code_smell>
