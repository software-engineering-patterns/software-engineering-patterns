---
title: Divergent Change
slug: divergent-change
category: code-smells
kind: code-smell
summary: One module keeps being edited for several unrelated reasons, a sign that it mixes concerns that should live apart.
aliases: []
tags:
  - refactoring
  - cohesion
  - modularity
  - maintainability
related:
  - shotgun-surgery
  - large-class
  - god-object
  - single-responsibility-principle
  - common-closure-principle
  - high-cohesion
  - split-phase
  - extract-class
---

# Divergent Change

## Summary

Divergent Change is the smell you notice when one module changes for many different reasons. You open the same class to adjust a database query on Monday, a tax rule on Tuesday, and a report layout on Wednesday, and each time you have to step around the code that belongs to the other two concerns. Martin Fowler and Kent Beck named it in *Refactoring*: one module, changed in divergent ways. The cure is to separate the concerns so that each kind of change has exactly one home.

## Symptoms

- When you describe a recent change to a class, you say "I had to change X in there", and X is a different topic every week: the schema, the pricing rules, the export format, the API client.
- The class imports from unrelated layers at once: a database driver, a domain rule table, a templating or formatting library, an HTTP client.
- Its methods fall into groups that never call each other and never share fields. One group touches fields A and B, another touches C and D.
- Different people, or different teams, edit the same file for different stakeholders, and they meet in merge conflicts even though their work is unrelated.
- In [version control](https://en.wikipedia.org/wiki/Version_control) history, the commits touching the file have messages that span several features or business areas, and few commits touch only part of it in a consistent way.
- Tests for the class need elaborate setup for concerns the test does not care about. A tax-rule test has to fake a database connection; a layout test has to supply tax rates.
- You hesitate before every edit because you are not sure which of the class's many jobs the change might disturb.

The quickest diagnostic is a question Fowler suggests in spirit: "If I add a new database, I change these three methods; if I add a new financial instrument, I change these four." When you can sort a module's methods into lists like that, you have found the seams along which to split it.

## Why it hurts

The cost of Divergent Change comes from low [cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)). A module whose parts serve different purposes forces every reader and every editor to load all of those purposes into their head, even when they care about only one.

- **Every change has a larger blast radius than it should.** You meant to adjust a tax rate, but the file also holds SQL and rendering logic, so code review must check that nothing else moved. The risk is real: shared local variables and helper functions make accidental coupling between concerns easy.
- **Context switching is expensive.** To change one concern you first have to find it among the others. The more concerns a module holds, the longer that search takes and the easier it is to edit the wrong place.
- **Testing gets harder.** Unit tests for one concern drag in collaborators from the others. Tests become slow, brittle, and full of mocks that exist only because the class does too much.
- **Parallel work collides.** Two developers working on unrelated features both need to edit the same file, so they serialize their work or resolve conflicts that should never have happened.
- **Reuse is blocked.** You cannot reuse the tax calculation in a new checkout flow without also pulling in the database access and the HTML rendering that live next to it.

This is the problem the [Single Responsibility Principle](../single-responsibility-principle/) describes from the other side. Robert C. Martin phrases a responsibility as a reason to change, tied to a group of people who request that change. Divergent Change is what you observe in the code when a module answers to several such groups at once.

## Causes

- **Growth by accretion.** A class starts small and focused. Each new requirement adds "just one more method" to the place that already has the data, and after a year it serves five masters.
- **Organizing by data instead of by change.** Everything about invoices goes into `InvoiceService` because it is about invoices, even though loading, pricing, and printing an invoice change for different reasons and at different rates.
- **Missing layers.** In a codebase without a clear split between persistence, domain logic, and presentation, all three end up in whatever class handles a request.
- **Deadline pressure.** Adding a branch to an existing method is faster than designing a new collaborator, and nobody comes back to split it.
- **Fear of small classes.** Some teams treat many small modules as overhead, so they pile concerns into a few large ones that feel easier to find.

## Example

Here is an invoice service in a billing system. It loads an invoice from the database, computes tax, and renders the result as HTML or CSV. Every one of those three steps changes for a different reason: the schema, tax law, and finance's reporting preferences.

```typescript
interface Db {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

interface InvoiceRow { id: string; customer_name: string; country: string; issued_at: string }
interface LineRow {
  description: string;
  quantity: number;
  unit_price_cents: number;
  category: "standard" | "reduced" | "exempt";
}

export class InvoiceService {
  constructor(private readonly db: Db) {}

  async renderInvoice(invoiceId: string, format: "html" | "csv"): Promise<string> {
    // Persistence: changes when the schema changes.
    const [invoice] = await this.db.query<InvoiceRow>(
      "SELECT id, customer_name, country, issued_at FROM invoices WHERE id = $1",
      [invoiceId],
    );
    if (!invoice) throw new Error(`Invoice ${invoiceId} not found`);
    const lines = await this.db.query<LineRow>(
      "SELECT description, quantity, unit_price_cents, category FROM invoice_lines WHERE invoice_id = $1",
      [invoiceId],
    );

    // Tax: changes when tax law changes.
    let netCents = 0;
    let taxCents = 0;
    for (const line of lines) {
      const lineNet = line.quantity * line.unit_price_cents;
      netCents += lineNet;
      let rate = 0;
      if (invoice.country === "DE") rate = line.category === "reduced" ? 0.07 : line.category === "exempt" ? 0 : 0.19;
      if (invoice.country === "FR") rate = line.category === "reduced" ? 0.055 : line.category === "exempt" ? 0 : 0.2;
      taxCents += Math.round(lineNet * rate);
    }

    // Presentation: changes when finance wants a new layout.
    const money = (cents: number) => (cents / 100).toFixed(2);
    if (format === "csv") {
      const rows = lines.map((l) => `${l.description},${l.quantity},${money(l.unit_price_cents)}`);
      return ["description,quantity,unit_price", ...rows, `TOTAL,,${money(netCents + taxCents)}`].join("\n");
    }
    return `<h1>Invoice ${invoice.id}</h1><p>${invoice.customer_name}</p>` +
      `<p>Net ${money(netCents)} Tax ${money(taxCents)} Total ${money(netCents + taxCents)}</p>`;
  }
}
```

Ask the three questions. A column rename touches the first block. A new reduced-rate category in France touches the second. A request for a PDF export touches the third. All three land in the same method, so all three reviews must read all of it, and a tax test needs a fake database.

The refactoring applies [Split Phase](../split-phase/) to turn the method into a pipeline (load, price, render) with an explicit intermediate data structure, then [Extract Class](../extract-class/) to give each phase its own home.

```typescript
// Domain model shared by the phases.
export type TaxCategory = "standard" | "reduced" | "exempt";
export interface InvoiceLine { description: string; quantity: number; unitPriceCents: number; category: TaxCategory }
export interface Invoice { id: string; customerName: string; country: string; issuedAt: Date; lines: InvoiceLine[] }
export interface PricedInvoice { invoice: Invoice; netCents: number; taxCents: number; totalCents: number }

// Phase 1: persistence. Only schema changes come here.
export class InvoiceRepository {
  constructor(private readonly db: Db) {}

  async findById(id: string): Promise<Invoice> {
    const [row] = await this.db.query<InvoiceRow>(
      "SELECT id, customer_name, country, issued_at FROM invoices WHERE id = $1",
      [id],
    );
    if (!row) throw new Error(`Invoice ${id} not found`);
    const lines = await this.db.query<LineRow>(
      "SELECT description, quantity, unit_price_cents, category FROM invoice_lines WHERE invoice_id = $1",
      [id],
    );
    return {
      id: row.id,
      customerName: row.customer_name,
      country: row.country,
      issuedAt: new Date(row.issued_at),
      lines: lines.map((l) => ({
        description: l.description,
        quantity: l.quantity,
        unitPriceCents: l.unit_price_cents,
        category: l.category,
      })),
    };
  }
}

// Phase 2: tax rules. Pure, so tests need no database.
const VAT_RATES: Record<string, Record<TaxCategory, number>> = {
  DE: { standard: 0.19, reduced: 0.07, exempt: 0 },
  FR: { standard: 0.2, reduced: 0.055, exempt: 0 },
};

export function priceInvoice(invoice: Invoice): PricedInvoice {
  const rates = VAT_RATES[invoice.country];
  let netCents = 0;
  let taxCents = 0;
  for (const line of invoice.lines) {
    const lineNet = line.quantity * line.unitPriceCents;
    netCents += lineNet;
    taxCents += Math.round(lineNet * (rates?.[line.category] ?? 0));
  }
  return { invoice, netCents, taxCents, totalCents: netCents + taxCents };
}

// Phase 3: presentation. One renderer per format.
export interface InvoiceRenderer { render(priced: PricedInvoice): string }
const money = (cents: number) => (cents / 100).toFixed(2);

export const htmlRenderer: InvoiceRenderer = {
  render: ({ invoice, netCents, taxCents, totalCents }) =>
    `<h1>Invoice ${invoice.id}</h1><p>${invoice.customerName}</p>` +
    `<p>Net ${money(netCents)} Tax ${money(taxCents)} Total ${money(totalCents)}</p>`,
};

export const csvRenderer: InvoiceRenderer = {
  render: ({ invoice, totalCents }) =>
    [
      "description,quantity,unit_price",
      ...invoice.lines.map((l) => `${l.description},${l.quantity},${money(l.unitPriceCents)}`),
      `TOTAL,,${money(totalCents)}`,
    ].join("\n"),
};

// The orchestrator is now three lines that read like the business process.
export class InvoiceService {
  constructor(private readonly repository: InvoiceRepository) {}

  async renderInvoice(invoiceId: string, renderer: InvoiceRenderer): Promise<string> {
    const invoice = await this.repository.findById(invoiceId);
    return renderer.render(priceInvoice(invoice));
  }
}

// Usage
declare const db: Db;
const service = new InvoiceService(new InvoiceRepository(db));
const csv = await service.renderInvoice("INV-2026-0042", csvRenderer);
console.log(csv);
```

Now the column rename touches only `InvoiceRepository`, the new French rate touches only `VAT_RATES`, and a PDF export is a new `InvoiceRenderer` with no edits to existing code. The tax rules can be tested with a plain object literal. Notice that the refactored code is longer. That is normal: you paid a few lines of structure to make each future change smaller and safer.

## Refactorings that help

- [Split Phase](../split-phase/): when the concerns happen in sequence (read input, compute, produce output), split the code into phases joined by an intermediate data structure. This is often the first move, because it separates concerns without yet deciding on classes.
- [Extract Class](../extract-class/): when the concerns are interleaved rather than sequential, move each group of related fields and methods into its own class.
- [Extract Function](../extract-function/): break long methods into named pieces first, so that the groups of behavior become visible before you move them.
- [Move Function](../move-function/): once a separate home exists, move each function to the module whose concern it serves.
- [Combine Functions into Class](../combine-functions-into-class/): if the extracted functions share data, gather them around that data in a new class.

A practical order: extract functions until each one serves a single concern, tag each function with the reason it would change, then split or move along those tags. Commit and run the tests after each small step.

## When to use

These are the situations where tolerating the smell is a reasonable choice.

- The module is young and the concerns have not yet stabilized. Splitting too early can draw the boundaries in the wrong place; waiting until you see two or three real changes reveals the true seams.
- The module is small enough to read in one sitting, and the "different reasons" rarely occur. A 60-line script that reads a file, sums a column, and prints a line does not need three classes.
- The code is a throwaway prototype, a one-off migration script, or a spike that will be deleted.
- The concerns always change together in practice. If every schema change also changes the rendering, they may be one concern after all, and splitting them would create [Shotgun Surgery](../shotgun-surgery/) instead.

## When to not use

These are the situations where you should fix the smell rather than live with it.

- Different teams or stakeholders request changes to the same module, and their work collides in reviews or merges.
- You cannot test one concern without setting up the others, and the test suite is getting slow or flaky as a result.
- A recent bug came from a change to one concern breaking another, because they shared a variable or helper.
- You need to reuse one concern elsewhere (for example the tax rules in a quoting tool) and cannot, because it is tangled with persistence or presentation.
- The module is a hotspot: it changes far more often than its neighbors, so every improvement in its structure pays off repeatedly.

## Related patterns

- [Shotgun Surgery](../shotgun-surgery/): the mirror image. Divergent Change is one module changed for many reasons; Shotgun Surgery is one reason forcing changes to many modules. Over-splitting to cure one can cause the other.
- [Large Class](../large-class/): often the same module seen through size rather than change history. A large class usually suffers Divergent Change, but a small class can too.
- [God Object](../god-object/): the anti-pattern at the end of the road, where one object knows and does nearly everything.
- [Single Responsibility Principle](../single-responsibility-principle/): the design principle this smell violates.
- [Common Closure Principle](../common-closure-principle/): the package-level version of the same idea: group together what changes for the same reason.
- [High Cohesion](../high-cohesion/): the property you restore when you remove this smell.
- [Split Phase](../split-phase/) and [Extract Class](../extract-class/): the two main refactorings that resolve it.

## References and further reading

- Martin Fowler, with contributions by Kent Beck, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code". <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, with Kent Beck, John Brant, William Opdyke, and Don Roberts, *Refactoring: Improving the Design of Existing Code*, Addison-Wesley, 1999. The first edition, where the smell was introduced.
- Martin Fowler, online catalog of refactorings. <https://refactoring.com/catalog/>
- Robert C. Martin, "The Single Responsibility Principle", The Clean Code Blog, 2014. <https://blog.cleancoder.com/uncle-bob/2014/05/08/SingleReponsibilityPrinciple.html>
- David L. Parnas, "On the Criteria to Be Used in Decomposing Systems into Modules", *Communications of the ACM*, 15(12), 1972. <https://doi.org/10.1145/361598.361623>
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. <https://www.informit.com/store/refactoring-workbook-9780321109293>
- Mika Mäntylä, Jari Vanhanen, and Casper Lassenius, "A Taxonomy and an Initial Empirical Study of Bad Smells in Code", Proceedings of the International Conference on Software Maintenance (ICSM), IEEE, 2003. <https://doi.org/10.1109/ICSM.2003.1235447>
- Adam Tornhill, *Your Code as a Crime Scene*, Pragmatic Bookshelf, 2015. Shows how to find change hotspots and change coupling in version control history.
- Wikipedia, "Code smell". <https://en.wikipedia.org/wiki/Code_smell>
