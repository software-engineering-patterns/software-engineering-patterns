---
title: Move Statements to Callers
slug: move-statements-to-callers
category: refactorings
kind: refactoring
summary: When a function's callers need different versions of some behavior inside it, move that behavior out of the function and into each caller.
aliases: []
tags:
  - refactoring
  - functions
  - abstraction
related:
  - move-statements-into-function
  - extract-function
  - inline-function
  - slide-statements
  - change-function-declaration
  - remove-flag-argument
  - divergent-change
  - separate-query-from-modifier
---

# Move Statements to Callers

## Summary

Move Statements to Callers takes some statements out of a function and puts a copy of them in each place that calls it. You use it when the behavior a function bundles together is no longer the same for every caller: some need it, some need a variation, and some need none of it. Moving the varying part out leaves a function that does only what all callers agree on, and lets each caller do the rest its own way. It is the inverse of [Move Statements into Function](../move-statements-into-function/) and was added in the second edition of Martin Fowler's *Refactoring*.

## Motivation

Functions are the basic unit of [abstraction](https://en.wikipedia.org/wiki/Abstraction_(computer_science)) in most programs, and the boundaries of an abstraction are not always right the first time. They also drift. A function starts life doing one coherent thing for two callers. A year later there are five callers, and two of them want almost all of it but not the last step, or want that last step done differently. The boundary that made sense for two callers is now in the way.

The tempting fix is to add a parameter: `recordPayment(payment, { sendReceipt: false })`. That works once, and then the next caller needs a different receipt format and the options object grows another field. A function steered by flags is harder to read, harder to test (each flag doubles the combinations), and harder to change, because every branch has some caller somewhere. That is the [Remove Flag Argument](../remove-flag-argument/) smell in the making. Fowler's alternative is to move the varying behavior out to the callers, where each one can do exactly what it needs without the shared function knowing about any of them.

Signals that you need this refactoring:

- **A new caller needs the function minus its last step.** The step it does not want is exactly what should move out.
- **Callers want variations of one part of the function.** One wants an email, one a printed receipt, one nothing.
- **The function is collecting flags or mode parameters.** Each flag guards a piece of behavior that some callers want and others do not.
- **The function changes for unrelated reasons.** Changes to receipt wording and changes to payment storage both land in the same function. That is [Divergent Change](../divergent-change/), and splitting the varying concern out to the callers addresses it.
- **A side effect surprises callers.** Someone calls a function to compute or store something and discovers it also sends an email. Moving the side effect to the callers makes it visible where it happens, which echoes [Separate Query from Modifier](../separate-query-from-modifier/).

This refactoring is most useful for small adjustments to an existing boundary. Fowler notes that when the boundary is badly wrong, a better approach is often to inline the whole function into its callers with [Inline Function](../inline-function/) and then extract new functions along better lines, using [Slide Statements](../slide-statements/) and [Extract Function](../extract-function/).

## Mechanics

1. **In a simple case, cut and paste.** If the function has only one or two callers and is simple, cut the statements from the function, paste them after each call, and test. You are done.
2. **Otherwise, slide the statements to the edge of the function.** Use [Slide Statements](../slide-statements/) to move everything you want to move out to the end (or the start) of the function, checking that the reordering is safe.
3. **Extract the statements you want to keep.** Apply [Extract Function](../extract-function/) to the part of the function that stays shared. Give the new function a temporary, searchable name.
4. **Inline the original function into every caller.** Use [Inline Function](../inline-function/). Each caller now contains a call to the extracted function followed by its own copy of the moved statements. Test after each caller.
5. **Rename the extracted function to the original name,** using [Change Function Declaration](../change-function-declaration/), or to a better name that matches its narrower job. Test.
6. **Now let the callers diverge.** Each caller changes its copy of the moved statements as it needs to, in separate commits. If two callers still share the same copy, consider extracting a small helper for just that part.

Step 6 is where the value comes from, but it is not part of the refactoring itself. The refactoring ends with identical copies in every caller and unchanged behavior; the variations are feature work on top.

## Example

A billing system records incoming payments. Recording a payment saves it, applies it to the invoice, and emails a receipt.

```typescript
export interface Payment {
  id: string;
  invoiceId: string;
  amountCents: number;
  method: "card" | "bank-transfer" | "cash";
  receivedAt: Date;
  payerEmail: string;
}

export interface PaymentRepository {
  save(payment: Payment): Promise<void>;
}

export interface InvoiceLedger {
  applyPayment(invoiceId: string, amountCents: number): Promise<{ balanceCents: number }>;
}

export interface Mailer {
  send(to: string, subject: string, body: string): Promise<void>;
}

export function receiptText(payment: Payment, balanceCents: number): string {
  return [
    `We received ${(payment.amountCents / 100).toFixed(2)} for invoice ${payment.invoiceId}.`,
    balanceCents > 0 ? `Remaining balance: ${(balanceCents / 100).toFixed(2)}.` : "Your invoice is paid in full.",
  ].join("\n");
}

export class PaymentRecorder {
  constructor(
    private readonly payments: PaymentRepository,
    private readonly ledger: InvoiceLedger,
    private readonly mailer: Mailer,
  ) {}

  async recordPayment(payment: Payment): Promise<number> {
    await this.payments.save(payment);
    const { balanceCents } = await this.ledger.applyPayment(payment.invoiceId, payment.amountCents);
    await this.mailer.send(payment.payerEmail, `Receipt for invoice ${payment.invoiceId}`, receiptText(payment, balanceCents));
    return balanceCents;
  }
}
```

Two callers use it today: the card processor webhook and the nightly bank reconciliation job. Both want the email. Now two new callers arrive. Finance needs to import five years of historical payments from the old system, and emailing customers a receipt for a payment they made in 2022 would be alarming. The retail team is adding a point-of-sale terminal that prints a receipt instead.

The first instinct is a flag:

```typescript
// Tempting, but each new channel adds another branch here.
async recordPayment(payment: Payment, options: { receipt: "email" | "print" | "none" } = { receipt: "email" }) { /* ... */ }
```

Instead, move the receipt out to the callers.

**Step 1: slide.** The email is already the last statement before the `return`, and nothing after it depends on it. No sliding needed.

**Step 2: extract what stays.** The shared part is saving and applying the payment.

```typescript
async zzSaveAndApply(payment: Payment): Promise<number> {
  await this.payments.save(payment);
  const { balanceCents } = await this.ledger.applyPayment(payment.invoiceId, payment.amountCents);
  return balanceCents;
}

async recordPayment(payment: Payment): Promise<number> {
  const balanceCents = await this.zzSaveAndApply(payment);
  await this.mailer.send(payment.payerEmail, `Receipt for invoice ${payment.invoiceId}`, receiptText(payment, balanceCents));
  return balanceCents;
}
```

**Step 3: inline `recordPayment` into each caller.** Because the callers live outside the class, they need the mailer, which they already have from the same dependency container. Here is the card webhook after inlining:

```typescript
export async function handleCardPaymentSucceeded(event: CardPaymentEvent, deps: Dependencies): Promise<void> {
  const payment = toPayment(event);
  const balanceCents = await deps.paymentRecorder.zzSaveAndApply(payment);
  await deps.mailer.send(payment.payerEmail, `Receipt for invoice ${payment.invoiceId}`, receiptText(payment, balanceCents));
}
```

The bank reconciliation job gets the same two lines. Test after each.

**Step 4: rename.** With no callers left, delete the old `recordPayment` and rename `zzSaveAndApply` to `recordPayment`. Its job is now exactly what its name says. Behavior is unchanged, and this is the commit.

```typescript
export class PaymentRecorder {
  constructor(
    private readonly payments: PaymentRepository,
    private readonly ledger: InvoiceLedger,
  ) {}

  async recordPayment(payment: Payment): Promise<number> {
    await this.payments.save(payment);
    const { balanceCents } = await this.ledger.applyPayment(payment.invoiceId, payment.amountCents);
    return balanceCents;
  }
}
```

The recorder no longer needs a mailer at all, which also makes its tests simpler: no fake mailer, no assertions that an email was not sent.

**Step 5: let the callers diverge.** The two email callers share identical code, so a small helper keeps them from duplicating it. The new callers do their own thing:

```typescript
export async function emailReceipt(mailer: Mailer, payment: Payment, balanceCents: number): Promise<void> {
  await mailer.send(payment.payerEmail, `Receipt for invoice ${payment.invoiceId}`, receiptText(payment, balanceCents));
}

// Card webhook and bank reconciliation
const balance = await deps.paymentRecorder.recordPayment(payment);
await emailReceipt(deps.mailer, payment, balance);

// Historical import: no receipt
for (const legacy of legacyPayments) {
  await deps.paymentRecorder.recordPayment(fromLegacy(legacy));
}

// Point of sale: printed receipt
const posBalance = await deps.paymentRecorder.recordPayment(payment);
await deps.receiptPrinter.print(terminalId, receiptText(payment, posBalance));
```

Compare this with the flag version. Adding a sixth channel, say an SMS receipt, now touches only the new caller. The recorder stays small, and nobody reading the import job has to wonder whether it secretly emails customers.

One caution about ordering: in the original function, the email was sent after the ledger update and before the function returned. Each caller preserves that order. If the callers had wrapped `recordPayment` in a database transaction, moving the email out might now send it after the commit instead of before, which is usually better, but it is a change you should notice and confirm.

## When to use

- **When a new caller needs the function without one of its steps.** Move that step out so the function does only what every caller agrees on.
- **When callers need different variations of part of the function.** Let each caller implement its own variation.
- **When a function is growing flags or mode parameters.** Each flag marks behavior that some callers want and others do not; move that behavior out instead.
- **When a hidden side effect surprises callers.** Making the side effect explicit at the call site is clearer than documenting it.
- **When you are narrowing a function to a single responsibility.** Moving secondary steps out is one way to get there.

## When to not use

- **When every caller still wants the same behavior.** Moving it out only creates duplication. Leave it in, or if it has already been copied out, use [Move Statements into Function](../move-statements-into-function/).
- **When the statements enforce an invariant.** If a payment must always be applied to its invoice when saved, moving the second step to callers lets a caller forget it. Keep invariants inside the function.
- **When there are many callers and only one needs a variation.** Copying statements into twenty callers so one can differ is a poor trade. Give that one caller a separate function, or use a small, honest parameter.
- **When the function is a public API.** External callers cannot absorb the moved statements. Introduce a new, narrower function alongside the old one and deprecate the old one gradually.
- **When the boundary is wrong in a bigger way.** If you would move most of the function's body out, inline the whole function and re-extract along better lines.

## Inverse refactoring

[Move Statements into Function](../move-statements-into-function/) is the exact inverse. Use it when statements copied into every caller turn out to be the same everywhere. Over time a codebase often moves behavior in and out of a function as callers converge and diverge; both directions are healthy as long as each move reflects how callers actually use the function today.

## Related patterns

- [Move Statements into Function](../move-statements-into-function/): the inverse, for consolidating code that every caller repeats.
- [Extract Function](../extract-function/): extracts the part of the function that stays shared during the mechanics.
- [Inline Function](../inline-function/): inlines the original function into its callers; also the better tool when the whole boundary is wrong.
- [Slide Statements](../slide-statements/): moves the statements to the edge of the function before they move out.
- [Change Function Declaration](../change-function-declaration/): gives the narrowed function its final name.
- [Remove Flag Argument](../remove-flag-argument/): the problem this refactoring prevents when callers start to need different behavior.
- [Divergent Change](../divergent-change/): a function that changes for unrelated reasons often has a part that belongs with its callers.
- [Separate Query from Modifier](../separate-query-from-modifier/): a related move that pulls side effects out of a function so its main job is clear.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Move Statements to Callers appears in the chapter on moving features, next to its inverse. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Move Statements to Callers", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/moveStatementsToCallers.html>
- Martin Fowler, "Changes for the 2nd Edition of Refactoring", martinfowler.com. Lists the refactorings that were new in the second edition. <https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. Chapter 3 argues against flag arguments and for functions without hidden side effects.
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018. A discussion of where to draw module and function boundaries, and when general-purpose code should leave special cases to its callers.
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007. Principles such as local consequences and minimizing repetition that guide where behavior should live.
- Wikipedia, "Side effect (computer science)". <https://en.wikipedia.org/wiki/Side_effect_(computer_science)>
