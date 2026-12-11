---
title: Data Class
slug: data-class
category: code-smells
kind: code-smell
summary: A class that holds fields and accessors but no behavior, while the logic that works on its data lives in other classes that manipulate it in detail.
aliases:
  - Dumb Data Holder
tags:
  - encapsulation
  - domain-modeling
  - refactoring
  - code-quality
related:
  - anemic-domain-model
  - feature-envy
  - insider-trading
  - data-transfer-object
  - value-object
  - encapsulate-record
  - remove-setting-method
  - tell-dont-ask
---

# Data Class

## Summary

A Data Class has fields, getters, setters, and nothing else. On its own, that is not a crime. The smell is what usually surrounds it: other classes read its fields, make decisions, and write results back, so the rules about the data live everywhere except next to the data. Fowler and Beck describe such classes in *Refactoring* as dumb data holders that are almost certainly being manipulated in far too much detail by other classes. The fix is to look at who uses the getters and setters, and move that behavior into the class. The important exception is a deliberately immutable record that carries data between phases or across a boundary, which is fine.

## Symptoms

- A class whose members are all public fields, or private fields with a getter and setter each, and no methods that do anything.
- Every field has a setter, including ones that should never change after creation (an ID, a creation date, an order's currency).
- Services, managers, or utility functions named after the class (`InvoiceService`, `InvoiceUtils`) that contain the logic about it.
- The same calculation on the class's data (a total, an overdue check, a status transition) written in several callers.
- Callers that modify the class's collections directly: `invoice.lines.push(...)`.
- Invalid states that are easy to reach, because nothing in the class stops a caller from setting `status = "paid"` with `paidAt = null`.
- On the caller's side, [Feature Envy](../feature-envy/): functions that touch another object's fields more than their own.

## Why it hurts

[Encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) is about more than hiding fields. It is about putting the rules for some data next to that data, so there is one place that enforces them. A Data Class gives up that place. The rules still exist, but they are spread among the callers, and each caller enforces its own version of them.

That leads to three predictable problems. **Invariants break**: if any code can set any field, sooner or later some code sets a combination that should be impossible, and the bug surfaces far from where it was caused. **Logic duplicates**: three services each compute an invoice total, and one of them forgets the discount. **Changes spread**: changing how the data is stored (a `dueDate` string becomes a `Date`) means editing every caller instead of one class.

A Data Class also weakens the vocabulary of your code. An `Invoice` that can `recordPayment` and answer `isOverdue` reads like the business. An `Invoice` with eight setters reads like a database row, and the business language migrates into procedural services where it is harder to find.

## Causes

- **Database-first design.** Classes are generated from, or hand-written to mirror, tables, and behavior is added "somewhere else".
- **Frameworks that want bags of properties.** Some object-relational mappers and serializers require a no-argument constructor and public setters, and teams take that as the model for all classes.
- **Layered architecture taken literally.** "Entities hold data; services hold logic" becomes a rule rather than a trade-off, producing an [Anemic Domain Model](../anemic-domain-model/).
- **A class extracted halfway.** Someone grouped related fields into a class (a good first step) and stopped before moving the behavior.
- **Functional habits in an object design.** Plain data plus functions is a fine style, but mixing it with mutable objects gives you the costs of both.

## Example

A billing system has an `Invoice` class that holds data, and an `InvoiceService` that does everything to it.

```typescript
export interface InvoiceLine { description: string; quantity: number; unitPriceCents: number }

export class Invoice {
  id = "";
  customerId = "";
  lines: InvoiceLine[] = [];
  taxRate = 0;
  status: "draft" | "issued" | "paid" | "void" = "draft";
  issuedAt: Date | null = null;
  dueAt: Date | null = null;
  paidAt: Date | null = null;
  amountPaidCents = 0;
}

export class InvoiceService {
  total(invoice: Invoice): number {
    const net = invoice.lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    return Math.round(net * (1 + invoice.taxRate));
  }

  issue(invoice: Invoice, now: Date): void {
    invoice.status = "issued";
    invoice.issuedAt = now;
    invoice.dueAt = new Date(now.getTime() + 30 * 86_400_000);
  }

  recordPayment(invoice: Invoice, cents: number, now: Date): void {
    invoice.amountPaidCents += cents;
    if (invoice.amountPaidCents >= this.total(invoice)) {
      invoice.status = "paid";
      invoice.paidAt = now;
    }
  }
}

// Somewhere else, in the reminders job:
function isOverdue(invoice: Invoice, now: Date): boolean {
  return invoice.status === "issued" && invoice.dueAt !== null && invoice.dueAt < now;
}

// And in an admin endpoint:
function addLateFee(invoice: Invoice): void {
  invoice.lines.push({ description: "Late fee", quantity: 1, unitPriceCents: 2_500 });
}
```

Nothing stops `addLateFee` from changing an invoice that has already been paid, or a caller from paying a draft, or the reminders job and the dashboard from disagreeing about what "overdue" means. `recordPayment` trusts that `issue` was called first. Every rule is a convention.

Moving the behavior into the class with [Move Function](../move-function/), hiding the fields with [Encapsulate Record](../encapsulate-record/) and [Encapsulate Collection](../encapsulate-collection/), and dropping setters with [Remove Setting Method](../remove-setting-method/) gives you this:

```typescript
export interface InvoiceLine { readonly description: string; readonly quantity: number; readonly unitPriceCents: number }

type InvoiceStatus = "draft" | "issued" | "paid" | "void";

export class Invoice {
  readonly #lines: InvoiceLine[] = [];
  #status: InvoiceStatus = "draft";
  #dueAt: Date | null = null;
  #paidAt: Date | null = null;
  #amountPaidCents = 0;

  constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly taxRate: number,
    private readonly paymentTermsDays = 30,
  ) {}

  get status(): InvoiceStatus { return this.#status; }
  get lines(): readonly InvoiceLine[] { return [...this.#lines]; }
  get paidAt(): Date | null { return this.#paidAt; }

  get totalCents(): number {
    const net = this.#lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    return Math.round(net * (1 + this.taxRate));
  }

  get balanceCents(): number {
    return Math.max(0, this.totalCents - this.#amountPaidCents);
  }

  addLine(line: InvoiceLine): void {
    if (this.#status === "paid" || this.#status === "void") {
      throw new Error(`Cannot add lines to a ${this.#status} invoice`);
    }
    this.#lines.push(line);
  }

  issue(now: Date): void {
    if (this.#status !== "draft") throw new Error(`Invoice ${this.id} is already ${this.#status}`);
    if (this.#lines.length === 0) throw new Error("Cannot issue an empty invoice");
    this.#status = "issued";
    this.#dueAt = new Date(now.getTime() + this.paymentTermsDays * 86_400_000);
  }

  recordPayment(cents: number, now: Date): void {
    if (this.#status !== "issued") throw new Error(`Cannot pay a ${this.#status} invoice`);
    if (cents <= 0) throw new Error("Payment must be positive");
    this.#amountPaidCents += cents;
    if (this.balanceCents === 0) {
      this.#status = "paid";
      this.#paidAt = now;
    }
  }

  isOverdue(now: Date): boolean {
    return this.#status === "issued" && this.#dueAt !== null && this.#dueAt < now;
  }
}

// Usage
const invoice = new Invoice("INV-2026-0042", "cust-17", 0.2);
invoice.addLine({ description: "Consulting, March", quantity: 12, unitPriceCents: 15_000 });
invoice.issue(new Date("2026-04-01T00:00:00Z"));
if (invoice.isOverdue(new Date("2026-05-15T00:00:00Z"))) {
  invoice.addLine({ description: "Late fee", quantity: 1, unitPriceCents: 2_500 });
}
invoice.recordPayment(invoice.balanceCents, new Date("2026-05-16T00:00:00Z"));
console.log(invoice.status, invoice.paidAt?.toISOString());
```

The impossible states are now impossible: you cannot pay a draft, change a paid invoice, or end up with `status === "paid"` and no `paidAt`. "Overdue" has one definition. `InvoiceService` may still exist, but its job shrinks to orchestration: loading the invoice, calling one of its methods, saving it, and publishing an event.

Notice what was not done. The class did not get a `toPdf` or `sendEmail` method. Rendering and delivery change for different reasons than billing rules, so they stay in other modules that read the invoice through its getters. Curing a Data Class does not mean pulling every related function into it; that road leads to a [Large Class](../large-class/).

## Refactorings that help

- [Encapsulate Record](../encapsulate-record/): replace public fields with accessors so you control how the data is read and written.
- [Remove Setting Method](../remove-setting-method/): for fields that should not change after construction, delete the setter and set them in the constructor.
- [Encapsulate Collection](../encapsulate-collection/): return copies or read-only views and add `add` and `remove` methods that enforce rules.
- [Move Function](../move-function/): move the logic from the callers that use the getters and setters into the class.
- [Extract Function](../extract-function/): when only part of a caller's function concerns the data, extract that part first, then move it.
- [Combine Functions into Class](../combine-functions-into-class/): when several free functions all operate on the same record, give them a class together with that record.

## When to use

A class with only data is the right design when:

- It is a [Data Transfer Object](../data-transfer-object/) or API payload type whose job is to cross a boundary (network, process, persistence) and be serialized. Behavior on it would leak domain logic into the transport layer.
- It is an immutable intermediate result, such as the record passed between the phases of a computation after [Split Phase](../split-phase/). Fowler names this as the main legitimate case.
- It is a [Value Object](../value-object/) with no meaningful behavior beyond equality, or a configuration record read once at startup.
- The code follows a deliberately functional style: immutable data plus pure functions over it, with no setters anywhere. The rules still live in one module, just not on a class.
- It is a read model or report row that only feeds a view.

## When to not use

Move behavior into the class when:

- Its fields are mutable and modified by several other classes.
- It has invariants (status transitions, totals, ranges) that callers currently enforce, or fail to enforce.
- The same calculation on its data appears in more than one place.
- It sits at the center of the domain (an order, an account, an invoice), where the business rules are the point of the code.

## Related patterns

- [Anemic Domain Model](../anemic-domain-model/): the architectural anti-pattern that results when most domain classes are Data Classes and all logic lives in services.
- [Feature Envy](../feature-envy/): the mirror smell on the caller's side; a function that keeps reaching into a Data Class usually belongs in it.
- [Insider Trading](../insider-trading/): when the manipulation runs between modules, Data Classes are often the traded goods.
- [Data Transfer Object](../data-transfer-object/): a legitimate, deliberate data-only class at a boundary.
- [Value Object](../value-object/): small immutable objects, often data-centric, but with equality by value and validation.
- [Tell, Don't Ask](../tell-dont-ask/): the guideline that tells you to send the invoice a command rather than read its fields and decide for it.
- [Make Illegal States Unrepresentable](../make-illegal-states-unrepresentable/): a type-level complement to encapsulation for preventing invalid combinations of fields.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code" (written with Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "AnemicDomainModel", martinfowler.com, 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler, "TellDontAsk", martinfowler.com, 2013. <https://martinfowler.com/bliki/TellDontAsk.html>
- Martin Fowler, online catalog of refactorings, "Encapsulate Record". <https://refactoring.com/catalog/encapsulateRecord.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, chapter 6, "Objects and Data Structures".
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003.
- Wikipedia, "Code smell". <https://en.wikipedia.org/wiki/Code_smell>
