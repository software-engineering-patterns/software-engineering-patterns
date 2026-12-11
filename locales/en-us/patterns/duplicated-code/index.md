---
title: Duplicated Code
slug: duplicated-code
category: code-smells
kind: code-smell
summary: The same logic, or the same knowledge, appears in more than one place, so every change has to be found and made consistently in all of them.
aliases:
  - Duplicate Code
  - Code Clones
tags:
  - maintainability
  - refactoring
  - dry
  - code-quality
related:
  - copy-and-paste-programming
  - dont-repeat-yourself
  - rule-of-three
  - extract-function
  - pull-up-method
  - parameterize-function
  - shotgun-surgery
  - replace-inline-code-with-function-call
---

# Duplicated Code

## Summary

[Duplicate code](https://en.wikipedia.org/wiki/Duplicate_code) is the same structure, or the same business rule, written out in two or more places. Each copy has to be read and understood separately, and when the rule changes, every copy has to change in the same way. In *Refactoring*, Martin Fowler and Kent Beck put it near the top of their list of smells: if you see the same code structure in more than one place, your program will be better if you find a way to unify them. The subtle part is telling real duplication (one piece of knowledge, written twice) from coincidental similarity (two pieces of knowledge that happen to look alike today).

## Symptoms

- Two functions, or two branches of one function, with the same sequence of statements and small differences in names or literals.
- A bug fix that has to be applied in several places, and a later bug report that turns out to be "we fixed it in one place but not the other".
- Two numbers that should always agree (a quote and an invoice, a preview and a confirmation) that occasionally do not.
- Sibling classes with near-identical methods.
- The same validation rule implemented in the front end, the API handler, and a batch job, each slightly differently.
- Search results for a business term (a threshold, a fee, a status) returning the same constant in many files.
- A clone detector such as jscpd, or the duplication report of a static analysis tool, flags the same blocks repeatedly.

## Why it hurts

Duplication multiplies the cost of every change to the duplicated logic. That is the obvious cost, and it is real, but it is not the worst one.

The worst cost is **divergence**. Copies drift. One copy gets a bug fix, another gets a new edge case, a third is left alone. After a year, the copies differ in ways nobody intended, and nobody can tell which differences are deliberate. Readers now have to compare the copies line by line to work out whether the difference between `>=` and `>` in two shipping calculations is a business rule or an accident.

Duplication also **hides concepts**. If "how we compute a shipping fee" is written out inline in three places, the codebase has no single thing called the shipping fee policy. There is no place to put tests for it, no place to document it, no name to search for, and no obvious owner. Pulling the copies together often reveals a concept the domain experts already had a word for.

Finally, duplication **inflates the codebase**, which makes everything slower: reading, reviewing, searching, testing, and compiling.

## Causes

- **Copy and paste under time pressure.** The quickest way to get a second feature that resembles the first is to copy the first. That habit is described in the [Copy-and-Paste Programming](../copy-and-paste-programming/) anti-pattern; this smell is the code it leaves behind.
- **Parallel development.** Two people or two teams solve the same problem at the same time without knowing it.
- **Fear of touching shared code.** Changing the original might break its existing callers, so the developer copies it and modifies the copy.
- **Organizational boundaries.** Teams that cannot easily change each other's code reimplement what they need. Sometimes this is the right call (see below).
- **Missing abstraction.** The language, framework, or codebase lacks the concept that would let you express the shared logic once, so people write it out each time.
- **Layered duplication.** The same rule appears in the user interface, the service, and the database because each layer wants to validate on its own.

## Example

An online store computes shipping in two places: once at checkout to show the customer a quote, and again in billing to put a line on the invoice. The billing team copied the checkout function a year ago. Since then, each side changed independently.

```typescript
// checkout/shipping-quote.ts
export function quoteShippingCents(order: Order): number {
  const weightKg = order.lines.reduce((sum, line) => sum + line.weightKg * line.quantity, 0);
  let fee = 499 + Math.max(0, weightKg - 2) * 125;
  if (order.destination.country !== "US") fee += 1500;
  if (order.subtotalCents >= 7500) fee = 0;
  return Math.round(fee);
}

// billing/invoice-lines.ts
export function shippingInvoiceLine(invoice: Invoice): InvoiceLine {
  let kg = 0;
  for (const item of invoice.items) kg += item.weightKg * item.quantity;
  let shipping = 499 + Math.max(0, Math.ceil(kg) - 2) * 125;
  if (invoice.shipTo.country !== "US") shipping += 1500;
  if (invoice.subtotalCents > 7500) shipping = 0;
  return { description: "Shipping", amountCents: Math.round(shipping) };
}
```

Look closely and you will find two differences. Billing rounds weight up to the next whole kilogram (`Math.ceil`), and billing waives shipping only for orders strictly over $75, while checkout waives it at exactly $75. A customer with a $75.00 order sees free shipping at checkout and is then charged for it on the invoice. Support tickets follow.

Neither version is obviously "the right one". This is typical: by the time duplication causes a visible bug, the first job is to ask the business which rule is correct. Suppose the answer is "round weight up, and $75 or more ships free". The fix is to express that rule once, as a pure function over the facts it needs, and make both callers use it.

```typescript
// shipping/shipping-fee-policy.ts
export interface ShipmentFacts {
  totalWeightKg: number;
  destinationCountry: string;
  orderSubtotalCents: number;
}

const BASE_FEE_CENTS = 499;
const INCLUDED_WEIGHT_KG = 2;
const PER_EXTRA_KG_CENTS = 125;
const INTERNATIONAL_SURCHARGE_CENTS = 1500;
const FREE_SHIPPING_THRESHOLD_CENTS = 7500;

export function shippingFeeCents(facts: ShipmentFacts): number {
  if (facts.orderSubtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS) return 0;

  const billableKg = Math.max(0, Math.ceil(facts.totalWeightKg) - INCLUDED_WEIGHT_KG);
  const surcharge = facts.destinationCountry === "US" ? 0 : INTERNATIONAL_SURCHARGE_CENTS;
  return BASE_FEE_CENTS + billableKg * PER_EXTRA_KG_CENTS + surcharge;
}

export function totalWeightKg(lines: ReadonlyArray<{ weightKg: number; quantity: number }>): number {
  return lines.reduce((sum, line) => sum + line.weightKg * line.quantity, 0);
}
```

```typescript
// checkout/shipping-quote.ts
import { shippingFeeCents, totalWeightKg } from "../shipping/shipping-fee-policy";

export function quoteShippingCents(order: Order): number {
  return shippingFeeCents({
    totalWeightKg: totalWeightKg(order.lines),
    destinationCountry: order.destination.country,
    orderSubtotalCents: order.subtotalCents,
  });
}

// billing/invoice-lines.ts
import { shippingFeeCents, totalWeightKg } from "../shipping/shipping-fee-policy";

export function shippingInvoiceLine(invoice: Invoice): InvoiceLine {
  const amountCents = shippingFeeCents({
    totalWeightKg: totalWeightKg(invoice.items),
    destinationCountry: invoice.shipTo.country,
    orderSubtotalCents: invoice.subtotalCents,
  });
  return { description: "Shipping", amountCents };
}
```

The policy now has a name, a home, and one set of tests. Notice that the shared function takes plain facts rather than an `Order` or an `Invoice`. That keeps checkout and billing from becoming coupled to each other's data models; they depend only on the shipping module. Before switching each caller over, add a [Characterization Test](../characterization-test/) or two to pin down the current behavior, so that the only behavior that changes is the one the business asked you to change.

## Refactorings that help

- [Extract Function](../extract-function/): the basic move. Pull the duplicated statements into one function and call it from each place.
- [Slide Statements](../slide-statements/): when the copies are interleaved with other code, first move the duplicated lines next to each other so they can be extracted cleanly.
- [Parameterize Function](../parameterize-function/): when two functions differ only in a literal value (`applyTenPercentDiscount` and `applyFivePercentDiscount`), merge them into one that takes the value as a parameter.
- [Replace Inline Code with Function Call](../replace-inline-code-with-function-call/): when a library or an existing function already does what the inline code does, call it.
- [Pull Up Method](../pull-up-method/) and [Pull Up Field](../pull-up-field/): when sibling subclasses share code, move it into the superclass. [Extract Superclass](../extract-superclass/) creates that superclass if there is none.
- [Substitute Algorithm](../substitute-algorithm/): when two copies compute the same result in different ways, pick the clearer one and replace the other.
- [Combine Functions into Transform](../combine-functions-into-transform/): when several places derive the same values from a record, compute them once.

## When to use

Tolerating some duplication is a reasonable, sometimes better, choice:

- **Only two occurrences, and you are not sure they are the same concept yet.** The [Rule of Three](../rule-of-three/) suggests waiting for the third copy, when the shape of the real abstraction is clearer.
- **The similarity is coincidental.** Two rules that look alike but belong to different business concepts will change for different reasons. A tax rounding rule and a loyalty points rounding rule may share three lines today and disagree tomorrow. Merging them creates coupling, not reuse. Sandi Metz's essay "The Wrong Abstraction" argues that duplication is far cheaper than the wrong abstraction.
- **Across service or team boundaries.** Sharing a library between independently deployed services couples their release cycles. Duplicating a small piece of logic can be cheaper than coordinating every change.
- **Tests.** Test code favors readability over reuse. A little repeated setup that makes each test readable on its own is often better than a clever shared helper.
- **Generated code**, where the generator, not the output, is the source of truth.

## When to not use

Remove the duplication when:

- The copies encode one business rule, one policy, or one calculation that must give the same answer everywhere, such as prices, fees, taxes, permissions, or eligibility.
- A bug has already been fixed in one copy and not in the others, or two outputs that should agree have disagreed.
- The duplicated code is security relevant (input validation, authorization checks, escaping). Inconsistent copies are how bypasses happen.
- You have reached the third copy, or you are about to make it.
- You are changing the logic anyway. Unify first, then change once.
- Every change to one feature reliably requires the same edit somewhere else, which is the [Shotgun Surgery](../shotgun-surgery/) smell growing out of duplication.

## Related patterns

- [Copy-and-Paste Programming](../copy-and-paste-programming/): the anti-pattern (a working habit) that most often produces this smell (the resulting code).
- [Don't Repeat Yourself](../dont-repeat-yourself/): the principle behind the cure. It is about knowledge having one authoritative representation, not about text never repeating.
- [Rule of Three](../rule-of-three/): a heuristic for when to extract shared code.
- [Shotgun Surgery](../shotgun-surgery/): what changing duplicated logic feels like.
- [Divergent Change](../divergent-change/): the opposite failure, where too much unrelated logic is merged into one module.
- [Extract Function](../extract-function/), [Parameterize Function](../parameterize-function/), and [Pull Up Method](../pull-up-method/): the main refactorings that remove duplication.
- [Speculative Generality](../speculative-generality/): what you get when you abstract too early, before real duplication exists.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code" (written with Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, online catalog of refactorings. <https://refactoring.com/catalog/>
- Andrew Hunt and David Thomas, *The Pragmatic Programmer: Your Journey to Mastery*, 20th anniversary edition, Addison-Wesley, 2019. The source of the DRY principle.
- Sandi Metz, "The Wrong Abstraction", 2016. <https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Don Roberts's rule of three, as described by Martin Fowler in *Refactoring*, chapter 2.
- Michael Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003.
- jscpd, a copy and paste detector for many languages. <https://github.com/kucherenko/jscpd>
- Wikipedia, "Duplicate code". <https://en.wikipedia.org/wiki/Duplicate_code>
- Wikipedia, "Code smell". <https://en.wikipedia.org/wiki/Code_smell>
