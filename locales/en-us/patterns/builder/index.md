---
title: Builder
slug: builder
category: object-oriented-design
kind: pattern
summary: Separate the step-by-step construction of a complex object from its final representation, so the same steps can produce valid, often immutable, results.
aliases: []
tags:
  - gof
  - creational
  - immutability
  - fluent-api
related:
  - abstract-factory
  - factory-method
  - fluent-interface
  - immutable-object
  - composite
  - introduce-parameter-object
  - long-parameter-list
  - typestate
---

# Builder

## Summary

Builder moves the construction of a complicated object into a separate object that collects the parts one step at a time and produces the result at the end. Callers set only what they need, in a readable order, and the builder checks that the whole is valid before handing it over. The same construction steps can also drive different builders to produce different representations of the same thing.

## Intent

Separate the construction of a complex object from its representation so that the same construction process can create different representations. That is the [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) book's wording. In everyday code a second intent has become just as common: build an object with many optional parts without a constructor nobody can read, and without exposing a half-built object.

## Problem

You are writing the invoicing module for a subscription business. An invoice has a customer, a currency, an issue date, a due date derived from payment terms, one or more line items, optional discounts, an optional purchase order number, tax settings, and notes. Some fields depend on others: the due date comes from the issue date and the terms, the discount cannot exceed the subtotal, and every line must use the invoice's currency.

The first attempt is a constructor:

```typescript
const invoice = new Invoice("cus_88", "USD", new Date(), 30, lines, undefined, 0.0725, undefined, "Thanks!", true);
```

Nobody can tell what `30`, `0.0725`, or `true` mean without opening the class. Swapping two numbers compiles fine. Adding a field means touching every call site. This is the [Long Parameter List](../long-parameter-list/) smell, and its usual workaround in older Java code, the "telescoping constructor" (a chain of overloads with more and more parameters), only hides it.

The second attempt makes everything mutable and uses setters. Now an invoice can exist with no lines, a due date before its issue date, or a currency that changes after lines are added. Every consumer has to check validity again, and a half-configured invoice can leak into the PDF renderer if someone forgets a setter.

Finance then asks for the same invoice data rendered as a PDF, as an e-invoicing XML document for a government portal, and as a plain-text email summary. The code that walks the invoice and emits headers, lines, and totals is the same each time; only the output format differs.

## Context and forces

- **Many parts, most of them optional.** A constructor with a dozen positional arguments is unreadable and fragile.
- **The finished object should be valid and preferably immutable.** You want invariants checked once, at creation, rather than at every use.
- **Construction has an order or rules.** Some parts depend on others, and some combinations are illegal.
- **The same assembly steps can target different outputs.** A document, an email, and a data file can all be built by the same walk over the data.
- **Readability at the call site matters.** Construction code is read far more often than it is written, frequently in tests.
- **Extra types cost something.** A builder doubles the surface area of the class it builds.

## Solution

Create a builder object that accumulates parts through named methods and exposes a final `build()` (or `getResult()`) method. `build()` validates the accumulated state and returns the finished product, usually an [immutable object](https://en.wikipedia.org/wiki/Immutable_object). The product's constructor can then be private or take one already-validated record.

The GoF participants are:

- **Builder**: the interface declaring the construction steps, such as `addHeader`, `addLine`, `addTotals`.
- **Concrete builders**: implement the steps for one representation and expose the result, such as `TextStatementBuilder` and `HtmlStatementBuilder`.
- **Director**: optional; knows the order of steps and drives any builder through them.
- **Product**: the object being built.

The more common modern form, popularized by Joshua Bloch's *Effective Java*, drops the director and the builder interface. There is one builder per product, its methods return `this` so calls chain into a [Fluent Interface](../fluent-interface/), and `build()` is the single gate where validation happens. Both forms share the core idea: construction is its own responsibility, separate from the product.

## Structure

```mermaid
classDiagram
    class StatementDirector {
        +render(invoice, builder)
    }
    class StatementBuilder {
        <<interface>>
        +header(invoice)
        +line(item)
        +totals(invoice)
        +result() string
    }
    class TextStatementBuilder
    class HtmlStatementBuilder
    class InvoiceBuilder {
        +forCustomer(id) InvoiceBuilder
        +addLine(line) InvoiceBuilder
        +dueInDays(n) InvoiceBuilder
        +build() Invoice
    }
    class Invoice {
        <<immutable>>
    }
    StatementDirector --> StatementBuilder : drives
    StatementBuilder <|.. TextStatementBuilder
    StatementBuilder <|.. HtmlStatementBuilder
    InvoiceBuilder ..> Invoice : creates
```

The diagram shows both forms. On the right, `InvoiceBuilder` collects parts and creates an immutable `Invoice` only when `build()` succeeds. On the left, the director knows the order of a statement (header, each line, totals) and drives whichever `StatementBuilder` it is given; each concrete builder turns the same steps into a different representation.

## Example

First the fluent form. The product is a frozen value whose constructor is private, so the only way to get one is through the builder.

```typescript
type Currency = "USD" | "EUR" | "GBP";

interface InvoiceLine { readonly sku: string; readonly description: string; readonly quantity: number; readonly unitPriceCents: number }

class Invoice {
  private constructor(
    readonly customerId: string,
    readonly currency: Currency,
    readonly issuedOn: Date,
    readonly dueOn: Date,
    readonly lines: readonly InvoiceLine[],
    readonly discountCents: number,
    readonly taxRate: number,
    readonly purchaseOrder: string | undefined,
  ) {
    Object.freeze(this);
  }

  get subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
  get totalCents(): number {
    const taxable = this.subtotalCents - this.discountCents;
    return taxable + Math.round(taxable * this.taxRate);
  }

  static builder(customerId: string, currency: Currency): InvoiceBuilder {
    return new InvoiceBuilder(customerId, currency);
  }

  /** @internal Only InvoiceBuilder calls this. */
  static fromBuilder(b: Omit<Invoice, "subtotalCents" | "totalCents">): Invoice {
    return new Invoice(b.customerId, b.currency, b.issuedOn, b.dueOn, b.lines, b.discountCents, b.taxRate, b.purchaseOrder);
  }
}

class InvoiceBuilder {
  private issuedOn = new Date();
  private termsDays = 30;
  private readonly lines: InvoiceLine[] = [];
  private discountCents = 0;
  private taxRate = 0;
  private purchaseOrder: string | undefined;

  constructor(private readonly customerId: string, private readonly currency: Currency) {}

  issuedAt(date: Date): this { this.issuedOn = date; return this; }
  dueInDays(days: number): this { this.termsDays = days; return this; }
  withTaxRate(rate: number): this { this.taxRate = rate; return this; }
  withPurchaseOrder(po: string): this { this.purchaseOrder = po; return this; }
  withDiscount(cents: number): this { this.discountCents = cents; return this; }

  addLine(sku: string, description: string, quantity: number, unitPriceCents: number): this {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError(`Invalid quantity for ${sku}: ${quantity}`);
    this.lines.push(Object.freeze({ sku, description, quantity, unitPriceCents }));
    return this;
  }

  build(): Invoice {
    if (this.lines.length === 0) throw new Error("An invoice needs at least one line");
    const subtotal = this.lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    if (this.discountCents < 0 || this.discountCents > subtotal) throw new RangeError("Discount must be between 0 and the subtotal");
    if (this.taxRate < 0 || this.taxRate > 0.5) throw new RangeError(`Implausible tax rate: ${this.taxRate}`);

    const dueOn = new Date(this.issuedOn);
    dueOn.setUTCDate(dueOn.getUTCDate() + this.termsDays);

    return Invoice.fromBuilder({
      customerId: this.customerId,
      currency: this.currency,
      issuedOn: new Date(this.issuedOn),
      dueOn,
      lines: [...this.lines],
      discountCents: this.discountCents,
      taxRate: this.taxRate,
      purchaseOrder: this.purchaseOrder,
    });
  }
}
```

The call site reads like a description of the invoice, and every argument is labeled by the method it goes through:

```typescript
const invoice = Invoice.builder("cus_88", "USD")
  .issuedAt(new Date("2026-03-01T00:00:00Z"))
  .dueInDays(15)
  .addLine("PLAN-PRO", "Pro plan, March", 1, 4_900)
  .addLine("SEAT", "Additional seats", 3, 1_200)
  .withDiscount(500)
  .withTaxRate(0.08)
  .withPurchaseOrder("PO-7731")
  .build();

console.log(invoice.dueOn.toISOString().slice(0, 10), invoice.totalCents); // 2026-03-16 8640
```

Test code benefits most. A test-data builder with sensible defaults lets each test state only what it cares about: `anInvoice().withDiscount(10_000).build()` reads as "an invoice whose discount is too large" and fails in `build()` with a clear message.

Now the GoF form, for the "different representations" requirement. The director owns the order of steps; each builder owns a format.

```typescript
interface StatementBuilder {
  header(invoice: Invoice): void;
  line(line: InvoiceLine, currency: Currency): void;
  totals(invoice: Invoice): void;
  result(): string;
}

const money = (cents: number, currency: Currency) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

class TextStatementBuilder implements StatementBuilder {
  private readonly out: string[] = [];
  header(inv: Invoice) { this.out.push(`Invoice for ${inv.customerId}, due ${inv.dueOn.toDateString()}`); }
  line(l: InvoiceLine, c: Currency) { this.out.push(`  ${l.quantity} x ${l.description.padEnd(24)} ${money(l.quantity * l.unitPriceCents, c)}`); }
  totals(inv: Invoice) { this.out.push(`Total: ${money(inv.totalCents, inv.currency)}`); }
  result() { return this.out.join("\n"); }
}

class HtmlStatementBuilder implements StatementBuilder {
  private readonly rows: string[] = [];
  private head = "";
  private foot = "";
  private static esc(s: string) { return s.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`); }
  header(inv: Invoice) { this.head = `<h1>Invoice for ${HtmlStatementBuilder.esc(inv.customerId)}</h1>`; }
  line(l: InvoiceLine, c: Currency) {
    this.rows.push(`<tr><td>${l.quantity}</td><td>${HtmlStatementBuilder.esc(l.description)}</td><td>${money(l.quantity * l.unitPriceCents, c)}</td></tr>`);
  }
  totals(inv: Invoice) { this.foot = `<p><strong>Total: ${money(inv.totalCents, inv.currency)}</strong></p>`; }
  result() { return `${this.head}<table>${this.rows.join("")}</table>${this.foot}`; }
}

function renderStatement(invoice: Invoice, builder: StatementBuilder): string {
  builder.header(invoice);
  for (const l of invoice.lines) builder.line(l, invoice.currency);
  builder.totals(invoice);
  return builder.result();
}

const emailBody = renderStatement(invoice, new TextStatementBuilder());
const portalHtml = renderStatement(invoice, new HtmlStatementBuilder());
```

Adding an e-invoicing XML format means one new builder. The walk over the invoice, which in real systems grows sections for taxes, discounts, and payment instructions, stays in one place.

## When to use

- An object has many optional fields, or several fields of the same type that are easy to swap by accident.
- The finished object should be immutable, and you want to validate cross-field rules once, before it exists.
- Construction happens in stages, possibly spread across several functions or driven by parsed input, and a half-built object must not escape.
- The same assembly process must produce several representations (text, HTML, XML, a syntax tree, an SQL string).
- You build test fixtures with many defaults and want each test to override only what it is about.
- You are building a tree, such as a [Composite](../composite/) of menu items or a query, where nested builder calls mirror the structure.

## When to not use

- The object has three or four required fields and no optional ones. A constructor or a factory function is shorter and just as clear.
- TypeScript object literals already solve your problem. A single options object with named, typed properties (see [Introduce Parameter Object](../introduce-parameter-object/)) gives readable call sites without a second class, and the constructor can still validate.
- The object is a plain data record with no invariants. A builder adds ceremony with no safety gain.
- You need to choose among families of products rather than assemble one product. That is [Abstract Factory](../abstract-factory/).
- The builder would only wrap setters on a mutable object. That is a [Fluent Interface](../fluent-interface/) at best and gives none of the validation benefits.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Readable call sites; every value is named | A second class to write and keep in sync with the product |
| Validation happens once, in `build()`, so products are always valid | Missing required fields are often found at run time, not compile time |
| Products can be immutable without huge constructors | Builders are mutable and usually not safe to share between threads or requests |
| The same steps can produce different representations | The director plus builder interface form adds indirection for simple outputs |
| Excellent for test data with defaults | Easy to overuse for objects that an object literal would describe |

The central tension is between safety and ceremony. A builder turns construction into a guarded, readable process and lets the product stay immutable and valid, at the cost of duplicating the product's shape in another class. In TypeScript, where named options objects are cheap and type-checked, the bar for a builder is higher than in Java: reach for it when construction has real rules, real stages, or several outputs, not merely many fields.

## Implementation notes

- **Required fields go in the builder's constructor.** `Invoice.builder(customerId, currency)` cannot be called without them, so the compiler catches what `build()` otherwise would.
- **Typestate builders.** For stricter guarantees, encode progress in types so `build()` only exists once required steps have happened. This is the [Typestate](../typestate/) pattern; it is powerful and also harder to read, so save it for public APIs.
- **Copy on build.** Copy arrays and dates into the product, as the example does. Otherwise further calls on the builder can mutate an object you already handed out.
- **Decide whether a builder is reusable.** Either reset it in `build()`, document that it can build many products, or throw on a second call. Silent sharing of internal arrays is the classic bug.
- **Return `this` with the polymorphic `this` type** so subclasses of a builder keep their own methods in a chain.
- **Avoid "God builders".** If one builder has forty methods, the product is probably doing too much; consider splitting it with [Extract Class](../extract-class/).
- **Director is optional.** Use one when several outputs share a nontrivial walk; otherwise let callers drive the builder directly.

## Known uses

- Java's `StringBuilder` and .NET's `StringBuilder` assemble an immutable string from many appended parts.
- Java's `java.net.http.HttpRequest.newBuilder()` builds immutable HTTP requests; Protocol Buffers generates a builder for every message type in Java.
- Project Lombok's `@Builder` annotation generates Bloch-style builders for Java classes.
- Query builders such as Knex.js and jOOQ assemble SQL statements step by step and render them for different database dialects.
- The Design Patterns book's motivating example is an RTF reader acting as director, driving converters that produce plain text, TeX, or an editable text widget.

## Related patterns

- [Abstract Factory](../abstract-factory/): returns finished products from a family in one call; Builder assembles one product over several calls.
- [Factory Method](../factory-method/): a single creation step chosen by a subclass; a builder may call factory methods for its parts.
- [Fluent Interface](../fluent-interface/): the chained style most builders use; fluency is a style, while Builder is about separating construction.
- [Immutable Object](../immutable-object/): the usual product of a builder, which is mutable so the product does not have to be.
- [Composite](../composite/): builders are a common way to assemble composite trees.
- [Introduce Parameter Object](../introduce-parameter-object/): the lighter alternative when you only need named arguments.
- [Long Parameter List](../long-parameter-list/): the smell that most often motivates a builder.
- [Typestate](../typestate/): makes builder steps type-checked so incomplete objects cannot be built.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Builder.
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 2, "Consider a builder when faced with many constructor parameters".
- Steve Freeman and Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. Shows test data builders in practice.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. See "Encapsulate Composite with Builder".
- Martin Fowler, "FluentInterface", 2005. <https://martinfowler.com/bliki/FluentInterface.html>
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. Builder appears in the appendix of leftover patterns.
- Refactoring.Guru, "Builder". <https://refactoring.guru/design-patterns/builder>
- Wikipedia, "Builder pattern". <https://en.wikipedia.org/wiki/Builder_pattern>
