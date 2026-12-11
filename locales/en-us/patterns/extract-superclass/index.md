---
title: Extract Superclass
slug: extract-superclass
category: refactorings
kind: refactoring
summary: When two classes do similar things, create a common parent and move their shared fields and methods into it, so the shared behavior is written once.
aliases: []
tags:
  - refactoring
  - inheritance
  - duplication
related:
  - pull-up-method
  - pull-up-field
  - pull-up-constructor-body
  - extract-class
  - collapse-hierarchy
  - duplicated-code
  - alternative-classes-with-different-interfaces
  - replace-superclass-with-delegate
---

# Extract Superclass

## Summary

Extract Superclass creates a new parent class for two or more classes that share fields and behavior, then moves the shared parts up into it. Afterward each original class keeps only what makes it different. It is the inheritance-based answer to [Duplicated Code](../duplicated-code/) spread across classes; its composition-based sibling is [Extract Class](../extract-class/). Martin Fowler covers it in chapter 12 of *Refactoring*, second edition, as a sequence of smaller moves: [Pull Up Field](../pull-up-field/), [Pull Up Method](../pull-up-method/), and [Pull Up Constructor Body](../pull-up-constructor-body/).

## Motivation

Similar classes appear for innocent reasons. Two teams build two features. A class is copied and adapted because the deadline is tomorrow. A second kind of document is added a year after the first, and the obvious starting point is the first one. The result is two classes with the same fields under slightly different names, methods that do the same thing in slightly different ways, and bug fixes that land in one and not the other.

Extract Superclass names the common concept and gives the shared code one home. Fowler is clear that this does not require a grand up-front design. A common view of object-oriented design is that you should plan hierarchies from a real-world taxonomy ("a manager is an employee"). In practice, he argues, many good hierarchies are discovered as a program evolves: you notice two classes doing the same thing and pull the commonality up. The superclass that results often names a concept the domain experts already had a word for but the code did not.

Signals that call for it:

- Two classes have several fields with the same meaning, even if the names differ (`customerId` and `clientId`).
- Two classes have methods with the same purpose and nearly the same body.
- Callers treat the two classes the same way and would like to accept either one through a common type.
- Two classes are [Alternative Classes with Different Interfaces](../alternative-classes-with-different-interfaces/): the same job, mismatched method names. Renaming them to agree is often the first step, and a superclass follows.

**Extract Superclass or Extract Class?** Both remove duplication between classes. Extract Superclass uses [inheritance](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)); Extract Class uses [delegation](../delegation/), with each original class holding an instance of a new shared component. Fowler's advice is to try Extract Superclass first when the classes really are kinds of one concept, because it is simpler, and to remember that [Replace Superclass with Delegate](../replace-superclass-with-delegate/) is available if the inheritance later becomes a problem. If the shared code is a capability rather than an identity ("both can be priced", "both keep an audit trail"), or if either class already has a superclass, go straight to Extract Class.

## Mechanics

These steps follow Fowler's second edition. Test after each step.

1. **Create an empty superclass** and make the original classes extend it. If needed, use [Change Function Declaration](../change-function-declaration/) on constructors so they can call `super`.
2. **Test.**
3. **Move common elements up one at a time.** Use [Pull Up Constructor Body](../pull-up-constructor-body/) for shared initialization, [Pull Up Method](../pull-up-method/) for shared methods, and [Pull Up Field](../pull-up-field/) for shared fields. Rename first if two fields or methods mean the same thing under different names. Fields usually go first, since methods depend on them.
4. **Look at what is left in the subclasses.** Where two methods share most of their body, use [Extract Function](../extract-function/) on the common part and pull that up. Where two methods have the same outline with different steps, consider a [Template Method](../template-method/): the outline moves up, the steps stay down as abstract methods.
5. **Check clients.** Code that used either original class can often be changed to depend on the superclass type instead. That is where much of the long-term value lies.

The order matters. Moving one piece at a time, with a passing test after each, turns what feels like a large redesign into a dozen dull and safe steps.

## Example

A billing system has invoices and credit notes. They were written by different people at different times.

```typescript
interface BillingLine {
  description: string;
  quantity: number;
  unitPriceCents: number;
}

export class Invoice {
  private readonly lines: BillingLine[] = [];

  constructor(
    readonly number: string,
    readonly customerId: string,
    readonly issuedOn: Date,
    readonly dueOn: Date,
  ) {}

  addLine(line: BillingLine): void {
    this.lines.push(line);
  }

  totalCents(): number {
    let total = 0;
    for (const l of this.lines) total += l.quantity * l.unitPriceCents;
    return total;
  }

  isOverdue(today: Date): boolean {
    return today > this.dueOn && this.totalCents() > 0;
  }

  heading(): string {
    return `INVOICE ${this.number} for ${this.customerId}, issued ${this.issuedOn.toISOString().slice(0, 10)}`;
  }
}

export class CreditNote {
  private readonly items: BillingLine[] = [];

  constructor(
    readonly noteNumber: string,
    readonly clientId: string,
    readonly createdOn: Date,
    readonly originalInvoiceNumber: string,
  ) {}

  add(item: BillingLine): void {
    this.items.push(item);
  }

  amountCents(): number {
    return this.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
  }

  heading(): string {
    return `CREDIT NOTE ${this.noteNumber} for ${this.clientId}, issued ${this.createdOn.toISOString().slice(0, 10)} (refs ${this.originalInvoiceNumber})`;
  }
}
```

Both have a number, a customer, an issue date, a list of lines, a total, and a heading. The accounting export needs to iterate over "all billing documents" and today it has two loops.

**Step 0: make the names agree.** Before moving anything, rename so equal things have equal names: `noteNumber` to `number`, `clientId` to `customerId`, `createdOn` to `issuedOn`, `add` to `addLine`, `amountCents` to `totalCents`. Each rename is its own small refactoring, with tests in between.

**Steps 1 to 3: an empty superclass, then pull up fields, constructor body, and methods.**

**Step 4: the headings share an outline.** Both build "LABEL number for customer, issued date" and the credit note adds a suffix. The outline moves up; the parts that differ become abstract or overridable.

```typescript
export abstract class BillingDocument {
  protected readonly lines: BillingLine[] = [];

  constructor(
    readonly number: string,
    readonly customerId: string,
    readonly issuedOn: Date,
  ) {}

  addLine(line: BillingLine): void {
    this.lines.push(line);
  }

  totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  heading(): string {
    const date = this.issuedOn.toISOString().slice(0, 10);
    return `${this.label} ${this.number} for ${this.customerId}, issued ${date}${this.headingSuffix()}`;
  }

  protected abstract get label(): string;

  protected headingSuffix(): string {
    return "";
  }

  /** Signed amount for the ledger: invoices are debits, credit notes are credits. */
  abstract ledgerAmountCents(): number;
}

export class Invoice extends BillingDocument {
  constructor(number: string, customerId: string, issuedOn: Date, readonly dueOn: Date) {
    super(number, customerId, issuedOn);
  }

  protected get label(): string {
    return "INVOICE";
  }

  isOverdue(today: Date): boolean {
    return today > this.dueOn && this.totalCents() > 0;
  }

  ledgerAmountCents(): number {
    return this.totalCents();
  }
}

export class CreditNote extends BillingDocument {
  constructor(number: string, customerId: string, issuedOn: Date, readonly originalInvoiceNumber: string) {
    super(number, customerId, issuedOn);
  }

  protected get label(): string {
    return "CREDIT NOTE";
  }

  protected override headingSuffix(): string {
    return ` (refs ${this.originalInvoiceNumber})`;
  }

  ledgerAmountCents(): number {
    return -this.totalCents();
  }
}
```

**Step 5: clients use the superclass.** The accounting export collapses to a single loop over the shared type.

```typescript
function exportLedger(documents: readonly BillingDocument[]): string[] {
  return documents.map(
    (d) => [d.issuedOn.toISOString().slice(0, 10), d.number, d.customerId, d.ledgerAmountCents()].join(","),
  );
}

const inv = new Invoice("INV-2041", "CUST-88", new Date("2026-05-01"), new Date("2026-05-31"));
inv.addLine({ description: "Consulting, May", quantity: 12, unitPriceCents: 15_000 });

const cn = new CreditNote("CN-0007", "CUST-88", new Date("2026-05-20"), "INV-2041");
cn.addLine({ description: "Goodwill discount", quantity: 1, unitPriceCents: 20_000 });

console.log(exportLedger([inv, cn]));
console.log(cn.heading()); // CREDIT NOTE CN-0007 for CUST-88, issued 2026-05-20 (refs INV-2041)
```

Two pieces deliberately stayed in subclasses. `dueOn` and `isOverdue` belong only to invoices; a credit note is never overdue. `originalInvoiceNumber` belongs only to credit notes. Resist the temptation to pull these up "for symmetry" with optional fields; that is how a superclass becomes a junk drawer and subclasses start inheriting things they reject (the [Refused Bequest](../refused-bequest/) smell).

The extraction also surfaced a real domain concept. The finance team always spoke of "billing documents"; the code now does too, and the sign convention for the ledger, previously duplicated in the export, now lives with the documents themselves.

## When to use

- **When two or more classes share fields and behavior and are genuinely kinds of one thing.** Invoices and credit notes are both billing documents; savings and checking accounts are both accounts.
- **When callers want to treat the classes uniformly.** A common supertype lets one loop, one function signature, or one collection hold them all.
- **When a fix keeps having to be applied twice.** Duplicate logic in sibling classes drifts. One home stops the drift.
- **When you see the same outline with different steps.** Extract Superclass sets up a [Template Method](../template-method/), which is often the cleanest form for this kind of duplication.
- **When the classes have no superclass yet.** In single-inheritance languages like TypeScript, the slot is free, so using it costs little.

## When to not use

- **When the shared code is a capability, not an identity.** If an `Invoice` and a `Shipment` both need to format addresses, an address formatter they both use is better than a fake common parent. Use [Extract Class](../extract-class/).
- **When either class already extends something else.** TypeScript has single inheritance. Use [Extract Class](../extract-class/) or a shared module of functions.
- **When the similarity is coincidental.** Two classes that happen to share three lines of code today but evolve for different reasons should stay separate; coupling them through a superclass ties their futures together.
- **When subclasses would need to override most of what you pull up.** That is a sign the "common" behavior is not common. A superclass full of methods every child overrides is worse than no superclass.
- **When the hierarchy would be deep.** Adding a level on top of an existing two-level hierarchy makes readers climb several files to understand one method, the [Yo-yo Problem](../yo-yo-problem/).

## Inverse refactoring

There is no exact inverse. When a superclass you extracted ends up with only one subclass that adds little, [Collapse Hierarchy](../collapse-hierarchy/) merges the two. When inheritance turns out to be the wrong relationship, [Replace Superclass with Delegate](../replace-superclass-with-delegate/) keeps the shared code but turns it into a component.

## Related patterns

- [Pull Up Method](../pull-up-method/), [Pull Up Field](../pull-up-field/), and [Pull Up Constructor Body](../pull-up-constructor-body/): the individual moves Extract Superclass is built from.
- [Extract Class](../extract-class/): the composition-based alternative; prefer it for shared capabilities or when a superclass slot is taken.
- [Collapse Hierarchy](../collapse-hierarchy/): merges a parent and child that no longer differ enough to justify two classes.
- [Replace Superclass with Delegate](../replace-superclass-with-delegate/): the way out if the extracted inheritance later proves wrong.
- [Template Method](../template-method/): the pattern you often end up with when the shared code is an outline with varying steps.
- [Duplicated Code](../duplicated-code/): the smell this refactoring treats.
- [Alternative Classes with Different Interfaces](../alternative-classes-with-different-interfaces/): classes that do the same job under different names, often a precursor.
- [Refused Bequest](../refused-bequest/): what you get if you pull up things only some subclasses want.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 12, "Dealing with Inheritance", covers Extract Superclass and the Pull Up refactorings. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Extract Superclass", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/extractSuperclass.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999.
- William F. Opdyke, *Refactoring Object-Oriented Frameworks*, PhD thesis, University of Illinois at Urbana-Champaign, 1992. Includes early formal treatment of creating abstract superclasses from existing classes.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The Template Method pattern and the discussion of inheritance versus composition.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. "Form Template Method" picks up where Extract Superclass leaves off, when sibling methods share an outline.
- TypeScript Handbook, "Classes", including `extends`, abstract classes, and `override`. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, "Inheritance (object-oriented programming)". <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
