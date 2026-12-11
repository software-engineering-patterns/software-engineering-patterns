---
title: Slide Statements
slug: slide-statements
category: refactorings
kind: refactoring
summary: Move a statement or a group of statements up or down within a function so that code that works together sits together.
aliases:
  - Consolidate Duplicate Conditional Fragments
tags:
  - refactoring
  - readability
  - functions
  - cohesion
related:
  - extract-function
  - split-loop
  - move-statements-into-function
  - move-statements-to-callers
  - split-phase
  - extract-variable
  - long-function
  - mutable-data
---

# Slide Statements

## Summary

Slide Statements moves one statement, or a small contiguous group of statements, to a different position in the same function without changing what the function does. The goal is to put code that works together next to each other: a variable declared right before its first use, the steps of one calculation in one block, the side effects of one action in one place. It is a tiny [refactoring](https://en.wikipedia.org/wiki/Code_refactoring), and it is the preparation step that makes many larger ones possible, most of all [Extract Function](../extract-function/).

## Motivation

Code is easier to read when related things are close together. If five lines touch the same data structure and they are spread across forty lines of unrelated work, the reader has to hold all forty in their head to see the one idea. Slide the five lines together and the idea becomes visible, often with a blank line around it, which is a strong hint that it wants a name.

The most common case is declarations. Many codebases, especially older ones written by people trained on C or Pascal, declare every variable at the top of the function. By the time you reach the line that uses `discount`, you have forgotten where it came from and whether anything in between changed it. Declaring a variable immediately before its first use shortens its live range, the stretch of code where a reader must track its value. Steve McConnell makes the same argument in *Code Complete*: keep the span between references to a variable short, and keep its live time short.

The second case is grouping work for extraction. You want to pull "price the order" into its own function, but the pricing lines are interleaved with an inventory call and a log statement. You cannot extract a fragment that is not contiguous. Slide the pricing lines together first, then extract them. Martin Fowler's second edition of *Refactoring* places Slide Statements in its "Moving Features" chapter alongside [Move Statements into Function](../move-statements-into-function/) and [Move Statements to Callers](../move-statements-to-callers/), and those refactorings lean on it too: you slide a statement next to a call before you move it into or out of the callee.

A third case is repetition at the edges of a conditional. If both branches of an `if` end with the same statement, you can slide it out of the branches to just after the conditional, and the duplication disappears. The first edition of *Refactoring* had a separate entry for this, Consolidate Duplicate Conditional Fragments. The second edition folds it into Slide Statements, which is why that name appears here as an alias.

Kent Beck's *Tidy First?* describes the same move under several of its tidyings, including "Reading Order", "Cohesion Order", and "Move Declaration and Initialization Together". The vocabulary differs, the motive is the same: rearrange code so that a reader encounters it in the order that makes it easiest to understand.

## Mechanics

The only hard part of sliding is knowing whether you are allowed to. Moving a statement changes the order of evaluation, and order matters whenever one statement depends on another through [data dependencies](https://en.wikipedia.org/wiki/Data_dependency) or [side effects](https://en.wikipedia.org/wiki/Side_effect_(computer_science)).

1. **Pick the fragment and its target position.** Decide which statements move and where they go. Usually the target is "just before the first use" or "next to the other lines that do the same job".
2. **Check every statement you would slide past for interference.** Give up, or slide a shorter distance, if any of these hold:
   - The fragment references a variable that is declared or assigned between its old and new position, and you are moving it before that point.
   - A statement between the two positions reads a variable that the fragment declares or assigns, and you are moving the fragment after it.
   - A statement between the two positions modifies something the fragment reads, such as a property of a shared object.
   - The fragment modifies something that a statement in between reads.
   - Both the fragment and a statement in between have externally visible side effects (network calls, database writes, log or audit entries, metrics), and their relative order matters to someone outside the function.
3. **Cut the fragment and paste it at the target.** Your editor's "move line up" and "move line down" commands make this quick and keep each step small.
4. **Run the tests.** If anything fails, undo and slide in smaller steps until you find the statement that interferes.

The interference check is easy when the code follows [Command-Query Separation](../command-query-separation/): a function that only computes and returns a value can slide past almost anything, because it neither changes state nor depends on hidden state. It is hard when functions mutate their arguments or shared objects, because you have to read the callee to know what changes. That difficulty is one of the costs of [Mutable Data](../mutable-data/), and TypeScript's `readonly` modifiers and `const` declarations help you here by letting the compiler prove that a value cannot change between two points.

Async code deserves an extra look. Every `await` is a point where other work can run, so sliding a statement across an `await` can change what state it observes if that state is shared outside the function.

## Example

Here is an order placement function from an online store. It works, but declarations are clustered at the top, the inventory reservation happens long before it is needed, and the pricing calculation is split by unrelated work.

```typescript
interface CartLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

interface Customer {
  id: string;
  region: string;
  loyaltyTier: "standard" | "gold";
  paymentMethodId: string;
}

interface Deps {
  ids: { next(): string };
  pricing: { forRegion(region: string): Promise<{ taxRate: number }> };
  inventory: {
    reserve(orderId: string, lines: readonly CartLine[]): Promise<{ id: string }>;
    release(reservationId: string): Promise<void>;
  };
  payments: {
    charge(
      methodId: string,
      amountCents: number,
      reference: string,
    ): Promise<{ ok: true; id: string } | { ok: false; reason: string }>;
  };
  audit: { record(event: string, data: Record<string, unknown>): void };
}

class PaymentDeclinedError extends Error {
  constructor(readonly orderId: string, readonly reason: string) {
    super(`Payment declined for order ${orderId}: ${reason}`);
  }
}

export async function placeOrder(cart: readonly CartLine[], customer: Customer, deps: Deps) {
  const orderId = deps.ids.next();
  const pricing = await deps.pricing.forRegion(customer.region);
  let discountCents = 0;
  const reservation = await deps.inventory.reserve(orderId, cart);

  const subtotalCents = cart.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  deps.audit.record("order.priced", { orderId, subtotalCents });
  if (customer.loyaltyTier === "gold") {
    discountCents = Math.round(subtotalCents * 0.05);
  }
  const taxCents = Math.round((subtotalCents - discountCents) * pricing.taxRate);
  const totalCents = subtotalCents - discountCents + taxCents;

  const charge = await deps.payments.charge(customer.paymentMethodId, totalCents, orderId);
  if (!charge.ok) {
    await deps.inventory.release(reservation.id);
    throw new PaymentDeclinedError(orderId, charge.reason);
  }
  return { orderId, totalCents, chargeId: charge.id, reservationId: reservation.id };
}
```

You want to extract the pricing into its own function, but the pricing lines are not contiguous. Slide in small steps, running the tests after each.

**Step 1: slide the discount declaration down to its first use.** Between its old and new position, nothing reads or writes `discountCents`, so the move is safe. Once the declaration sits right above the `if`, you can see that the variable is assigned exactly once on each path, so it can become a `const` with a conditional expression. That last change is a small follow-up, not part of the slide itself.

**Step 2: slide the tax rate lookup down to just above the tax calculation.** `pricing` is only read in one place. The lookup is a query with no side effects that matter to the caller, so moving it past the reservation and the subtotal is safe.

**Step 3: slide the audit record below the pricing block.** It reads `orderId` and `subtotalCents`, both of which are already assigned. The statements it slides past only compute local values, so nothing they read changes.

**Step 4: slide the reservation down to just before the charge.** This is the step to think about. The reservation is a remote call with a visible effect: stock is held in the warehouse system. Sliding it later means the audit entry now gets written before stock is reserved rather than after. Nothing in this function reads `reservation` until the failure branch, so the data dependencies are fine. The ordering of the two side effects is the question. Here the audit log is used for pricing analysis and nobody depends on its order relative to reservations, so the slide is acceptable, and it has a pleasant side benefit: stock is now held for a shorter time. On a team where the audit trail is a compliance record of exact operation order, you would leave the reservation where it was.

After the slides, the function reads in three clear paragraphs:

```typescript
export async function placeOrder(cart: readonly CartLine[], customer: Customer, deps: Deps) {
  const orderId = deps.ids.next();

  const subtotalCents = cart.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  const discountCents =
    customer.loyaltyTier === "gold" ? Math.round(subtotalCents * 0.05) : 0;
  const pricing = await deps.pricing.forRegion(customer.region);
  const taxCents = Math.round((subtotalCents - discountCents) * pricing.taxRate);
  const totalCents = subtotalCents - discountCents + taxCents;
  deps.audit.record("order.priced", { orderId, subtotalCents });

  const reservation = await deps.inventory.reserve(orderId, cart);
  const charge = await deps.payments.charge(customer.paymentMethodId, totalCents, orderId);
  if (!charge.ok) {
    await deps.inventory.release(reservation.id);
    throw new PaymentDeclinedError(orderId, charge.reason);
  }
  return { orderId, totalCents, chargeId: charge.id, reservationId: reservation.id };
}
```

The pricing paragraph is now contiguous and has a single output, `totalCents`, so [Extract Function](../extract-function/) is straightforward:

```typescript
async function priceCart(
  cart: readonly CartLine[],
  customer: Customer,
  pricing: Deps["pricing"],
): Promise<{ subtotalCents: number; totalCents: number }> {
  const subtotalCents = cart.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  const discountCents =
    customer.loyaltyTier === "gold" ? Math.round(subtotalCents * 0.05) : 0;
  const { taxRate } = await pricing.forRegion(customer.region);
  const taxCents = Math.round((subtotalCents - discountCents) * taxRate);
  return { subtotalCents, totalCents: subtotalCents - discountCents + taxCents };
}

// Usage inside placeOrder:
const { subtotalCents, totalCents } = await priceCart(cart, customer, deps.pricing);
deps.audit.record("order.priced", { orderId, subtotalCents });
```

None of the individual moves was clever. Together they turned a function you had to trace line by line into one that reads as "price it, reserve it, charge it", and they removed a mutable variable along the way.

## When to use

- **When a variable is declared far from where it is first used.** Slide the declaration down so the reader meets it at the moment it matters, and so tools and reviewers can see that it is assigned only once.
- **When you want to extract a function but the fragment is not contiguous.** Slide the related lines together, then extract.
- **When both branches of a conditional begin or end with the same statement.** Slide the shared statement out of the branches and remove the duplicate.
- **When a function's paragraphs are interleaved.** Grouping lines by the job they do is often enough to make a [Long Function](../long-function/) readable, and it shows you where the function boundaries should be.
- **Before Move Statements into Function or Move Statements to Callers.** Slide the statement next to the call first so the move is a simple cut and paste.
- **When a resource is acquired long before it is needed.** Sliding the acquisition closer to its use, as with the reservation above, shortens the time it is held.

## When to not use

- **When a statement in between has a side effect whose order matters.** Reordering two writes, two remote calls, or a write and a log entry can be a real behavior change even when no variable connects them. If you cannot convince yourself that nobody outside the function cares about the order, leave it.
- **When you cannot tell what a called function mutates.** If a call in between takes a shared object and might change it, sliding a read of that object across the call is a gamble. Make the callee's effects visible first, or use [Separate Query from Modifier](../separate-query-from-modifier/).
- **When the order is deliberate for performance or correctness.** Starting a slow request early so it runs in parallel with local work, or acquiring locks in a fixed order to avoid deadlock, are good reasons for code to sit where it does. Leave a short comment so the next person does not slide it.
- **When you are sliding across an `await` that lets other code touch shared state.** The statement may observe different values on the other side. Keep it where it is unless the state is local.
- **When there are no tests and the code is full of mutation.** The interference check depends on knowing what each statement reads and writes. Without tests and with heavily shared mutable state, the risk outweighs the readability gain. Add characterization tests first.
- **When the slide is only cosmetic in code nobody is changing.** Reordering lines in a stable module creates churn in version control history without helping anyone. Slide as part of a change you are already making.

## Inverse refactoring

Slide Statements is its own inverse. If a slide made things worse, slide the fragment back. The same interference rules apply in both directions.

## Related patterns

- [Extract Function](../extract-function/): the refactoring that Slide Statements most often prepares for, by making a fragment contiguous.
- [Split Loop](../split-loop/): after splitting a loop, you usually slide each new loop next to the code that uses its result.
- [Move Statements into Function](../move-statements-into-function/): slide a statement next to a call, then move it into the callee.
- [Move Statements to Callers](../move-statements-to-callers/): the reverse direction, moving a statement out of a function after sliding it to the edge of the body.
- [Split Phase](../split-phase/): a larger restructuring that sliding and extracting build toward, separating calculation from effects.
- [Extract Variable](../extract-variable/): once related lines sit together, naming intermediate values becomes easier.
- [Long Function](../long-function/): the smell that sliding helps to break into named paragraphs.
- [Mutable Data](../mutable-data/): the smell that makes sliding risky, because hidden writes create hidden dependencies.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 8, "Moving Features", describes Slide Statements and its mechanics. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Slide Statements", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/slideStatements.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. Contains Consolidate Duplicate Conditional Fragments, which the second edition absorbs into Slide Statements.
- Kent Beck, *Tidy First? A Personal Exercise in Empirical Software Design*, O'Reilly Media, 2023. The "Reading Order", "Cohesion Order", and "Move Declaration and Initialization Together" tidyings are the same move from a different angle.
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004. Chapter 10, "General Issues in Using Variables", argues for keeping variable spans and live times short.
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Techniques for getting code under test so that reordering is safe.
- Wikipedia, "Data dependency". <https://en.wikipedia.org/wiki/Data_dependency>
- Wikipedia, "Code refactoring". <https://en.wikipedia.org/wiki/Code_refactoring>
