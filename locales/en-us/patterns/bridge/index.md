---
title: Bridge
slug: bridge
category: object-oriented-design
kind: pattern
summary: Split an abstraction from its implementation into two separate class hierarchies joined by a reference, so each side can grow without multiplying the other.
aliases:
  - Handle/Body
tags:
  - gof
  - structural
  - composition
  - decoupling
related:
  - adapter
  - strategy
  - abstract-factory
  - combinatorial-explosion
  - parallel-inheritance-hierarchies
  - composition-over-inheritance
  - dependency-inversion-principle
  - messaging-bridge
---

# Bridge

## Summary

Bridge separates what a thing does for its clients (the abstraction) from how it gets done on a particular platform or format (the implementation). Each side gets its own hierarchy, and the abstraction holds a reference to an implementation object instead of inheriting from it. When you have two independent dimensions of variation, Bridge turns an M × N grid of subclasses into M + N classes.

## Also known as

Handle/Body. The [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) book lists it as an alias, borrowed from James Coplien's C++ idioms. C++ developers also know a narrow form of it as "pimpl" (pointer to implementation), a way to hide a class's private members behind an [opaque pointer](https://en.wikipedia.org/wiki/Opaque_pointer).

## Intent

Decouple an abstraction from its implementation so that the two can vary independently. The key word is *independently*: you expect to add new abstractions and new implementations over time, and you do not want every addition on one side to force additions on the other.

## Problem

Your back office produces reports: invoices, low-stock alerts, monthly sales summaries. Customers want invoices as HTML in the browser, the accounting team wants Markdown they can paste into their wiki, and the warehouse terminal only shows plain text. The first version used inheritance: `InvoiceReport`, then `HtmlInvoiceReport` and `MarkdownInvoiceReport` as subclasses that override how headings and tables are written.

It worked for one report. With three reports and three formats you have nine classes, and every one of them mixes two concerns: what belongs in the report (line items, totals, the threshold for "low stock") and how a heading or table is spelled in a given format. Adding a CSV-friendly format means three new classes. Adding a new report means three new classes. Fixing an HTML escaping bug means finding every HTML subclass and hoping they all built tables the same way. The team has started copying code between `HtmlInvoiceReport` and `HtmlLowStockReport`, and the copies have already drifted.

This is the [Combinatorial Explosion](../combinatorial-explosion/) smell, and the two families that must grow in lockstep are a case of [Parallel Inheritance Hierarchies](../parallel-inheritance-hierarchies/). Inheritance binds the two dimensions together at compile time. You need them joined at run time instead.

## Context and forces

- **Two dimensions vary.** Reports change because the business changes; formats change because consumers change. The two rates of change are unrelated.
- **Subclassing multiplies.** Inheritance can express only one axis cleanly. The second axis becomes a cross product.
- **The implementation side has a small vocabulary.** Every format can write a heading, a paragraph, and a table. Reports are built from those primitives.
- **Clients should not see the implementation.** Code that asks for an invoice should not need to know which format class does the escaping.
- **Choice may happen at run time.** The format often comes from an HTTP `Accept` header, a user preference, or the device.
- **Indirection costs something.** A second hierarchy and a reference between them is more to read than one class, so the benefit has to be real.

## Solution

Split the design into two hierarchies. The abstraction hierarchy describes the operations clients use, expressed in high-level terms. The implementation hierarchy offers a narrow set of primitive operations that each platform or format implements. The abstraction holds a reference to an implementor (the "bridge") and builds its high-level behavior out of calls to those primitives.

The participants are:

- **Abstraction**: the interface clients use, for example `Report` with a `render()` method. It keeps a reference to an implementor.
- **Refined abstractions**: variants of the abstraction, such as `InvoiceReport` and `LowStockReport`. They add or change high-level behavior using only the implementor's primitives.
- **Implementor**: the interface for the primitives, for example `DocumentFormat` with `heading`, `paragraph`, `table`, and `document`. It does not have to mirror the abstraction's interface; usually it is lower level.
- **Concrete implementors**: `HtmlFormat`, `MarkdownFormat`, `PlainTextFormat`.

The mechanism is ordinary object composition, which is why Bridge is often cited as a textbook case of [Composition over Inheritance](../composition-over-inheritance/). It also applies the [Dependency Inversion Principle](../dependency-inversion-principle/): reports depend on the `DocumentFormat` abstraction, never on HTML or Markdown details.

## Structure

```mermaid
classDiagram
    class Report {
        <<abstract>>
        #format: DocumentFormat
        +render() RenderedDocument
        #compose()* string[]
    }
    class InvoiceReport {
        #compose() string[]
    }
    class LowStockReport {
        #compose() string[]
    }
    class DocumentFormat {
        <<interface>>
        +heading(text, level) string
        +paragraph(text) string
        +table(columns, rows) string
        +document(title, blocks) string
    }
    class HtmlFormat
    class MarkdownFormat
    class PlainTextFormat
    Report <|-- InvoiceReport
    Report <|-- LowStockReport
    Report o--> DocumentFormat : bridge
    DocumentFormat <|.. HtmlFormat
    DocumentFormat <|.. MarkdownFormat
    DocumentFormat <|.. PlainTextFormat
```

The left side grows when the business needs a new report; the right side grows when a consumer needs a new format. The single aggregation arrow between `Report` and `DocumentFormat` is the bridge. A client picks one report class and one format object and connects them at construction time, so three reports and three formats need six classes, not nine, and a fourth of either adds one class.

## Example

The implementor is a small, stateless interface. Each method returns a string fragment, which keeps format objects safe to share across requests.

```typescript
type Cell = string | number;

interface DocumentFormat {
  readonly mediaType: string;
  heading(text: string, level: 1 | 2 | 3): string;
  paragraph(text: string): string;
  table(columns: readonly string[], rows: readonly (readonly Cell[])[]): string;
  document(title: string, blocks: readonly string[]): string;
}

const HTML_ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => HTML_ENTITIES[c] ?? c);

class HtmlFormat implements DocumentFormat {
  readonly mediaType = "text/html";
  heading(text: string, level: 1 | 2 | 3) { return `<h${level}>${escapeHtml(text)}</h${level}>`; }
  paragraph(text: string) { return `<p>${escapeHtml(text)}</p>`; }
  table(columns: readonly string[], rows: readonly (readonly Cell[])[]) {
    const head = columns.map((c) => `<th>${escapeHtml(c)}</th>`).join("");
    const body = rows
      .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(String(c))}</td>`).join("")}</tr>`)
      .join("");
    return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }
  document(title: string, blocks: readonly string[]) {
    return `<!doctype html><html><head><title>${escapeHtml(title)}</title></head><body>${blocks.join("\n")}</body></html>`;
  }
}

class MarkdownFormat implements DocumentFormat {
  readonly mediaType = "text/markdown";
  heading(text: string, level: 1 | 2 | 3) { return `${"#".repeat(level)} ${text}`; }
  paragraph(text: string) { return text; }
  table(columns: readonly string[], rows: readonly (readonly Cell[])[]) {
    const line = (cells: readonly Cell[]) => `| ${cells.join(" | ")} |`;
    return [line(columns), line(columns.map(() => "---")), ...rows.map(line)].join("\n");
  }
  document(_title: string, blocks: readonly string[]) { return blocks.join("\n\n") + "\n"; }
}

class PlainTextFormat implements DocumentFormat {
  readonly mediaType = "text/plain";
  heading(text: string, level: 1 | 2 | 3) {
    return level === 1 ? `${text.toUpperCase()}\n${"=".repeat(text.length)}` : text.toUpperCase();
  }
  paragraph(text: string) { return text; }
  table(columns: readonly string[], rows: readonly (readonly Cell[])[]) {
    const all = [columns, ...rows].map((r) => r.map(String));
    const widths = columns.map((_, i) => Math.max(...all.map((r) => r[i]?.length ?? 0)));
    return all.map((r) => r.map((c, i) => c.padEnd(widths[i]!)).join("  ")).join("\n");
  }
  document(_title: string, blocks: readonly string[]) { return blocks.join("\n\n") + "\n"; }
}
```

The abstraction side knows about invoices and stock levels and nothing about angle brackets or pipes. The base class offers one higher-level helper, `section`, built from two primitives:

```typescript
interface RenderedDocument { mediaType: string; body: string }

abstract class Report {
  constructor(protected readonly format: DocumentFormat) {}

  render(): RenderedDocument {
    return { mediaType: this.format.mediaType, body: this.format.document(this.title(), this.compose()) };
  }

  protected section(title: string, ...paragraphs: string[]): string[] {
    return [this.format.heading(title, 2), ...paragraphs.map((p) => this.format.paragraph(p))];
  }

  protected abstract title(): string;
  protected abstract compose(): string[];
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => usd.format(cents / 100);

interface InvoiceLine { sku: string; description: string; quantity: number; unitPriceCents: number }
interface Invoice { number: string; customer: string; issuedOn: string; lines: InvoiceLine[] }

class InvoiceReport extends Report {
  constructor(format: DocumentFormat, private readonly invoice: Invoice) { super(format); }

  protected title() { return `Invoice ${this.invoice.number}`; }

  protected compose(): string[] {
    const { invoice, format } = this;
    const total = invoice.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    return [
      format.heading(this.title(), 1),
      format.paragraph(`Billed to ${invoice.customer} on ${invoice.issuedOn}.`),
      format.table(
        ["SKU", "Item", "Qty", "Amount"],
        invoice.lines.map((l) => [l.sku, l.description, l.quantity, money(l.quantity * l.unitPriceCents)]),
      ),
      ...this.section("Total due", `${money(total)}, payable within 30 days.`),
    ];
  }
}

interface StockLevel { sku: string; onHand: number; reorderPoint: number }

class LowStockReport extends Report {
  constructor(format: DocumentFormat, private readonly levels: StockLevel[], private readonly warehouse: string) {
    super(format);
  }

  protected title() { return `Low stock: ${this.warehouse}`; }

  protected compose(): string[] {
    const low = this.levels.filter((l) => l.onHand <= l.reorderPoint);
    if (low.length === 0) return [this.format.heading(this.title(), 1), this.format.paragraph("Nothing to reorder.")];
    return [
      this.format.heading(this.title(), 1),
      this.format.table(["SKU", "On hand", "Reorder at"], low.map((l) => [l.sku, l.onHand, l.reorderPoint])),
    ];
  }
}
```

At the edge, one lookup chooses the implementor, and any report can be paired with any format:

```typescript
const formats = new Map<string, DocumentFormat>(
  [new HtmlFormat(), new MarkdownFormat(), new PlainTextFormat()].map((f) => [f.mediaType, f]),
);

function negotiate(accept: string | undefined): DocumentFormat {
  const wanted = (accept ?? "").split(",").map((t) => t.split(";")[0]!.trim());
  return wanted.map((t) => formats.get(t)).find((f) => f !== undefined) ?? formats.get("text/plain")!;
}

const invoice: Invoice = {
  number: "INV-2041",
  customer: "Northwind Cafe",
  issuedOn: "2026-11-30",
  lines: [
    { sku: "BEAN-1KG", description: "Espresso beans, 1 kg", quantity: 6, unitPriceCents: 2_400 },
    { sku: "FILTER-100", description: "Paper filters", quantity: 2, unitPriceCents: 650 },
  ],
};

const forBrowser = new InvoiceReport(negotiate("text/html,application/xhtml+xml"), invoice).render();
const forWiki = new InvoiceReport(negotiate("text/markdown"), invoice).render();
const forTerminal = new LowStockReport(
  negotiate(undefined),
  [{ sku: "BEAN-1KG", onHand: 4, reorderPoint: 10 }, { sku: "FILTER-100", onHand: 80, reorderPoint: 20 }],
  "Reno DC",
).render();

console.log(forWiki.body);
// # Invoice INV-2041
//
// Billed to Northwind Cafe on 2026-11-30.
//
// | SKU | Item | Qty | Amount |
// ...
```

Adding a CSV-ish "spreadsheet paste" format is one new class. Adding a returns report is one new class. Neither change touches the other side, and an HTML escaping fix lives in exactly one method.

## When to use

- A class varies along two independent axes (what it does and which platform, vendor, format, or device it does it on), and subclassing would produce a cross product.
- You want to choose or switch the implementation at run time, for example from configuration, content negotiation, or the host operating system.
- You want clients insulated from implementation changes, including recompilation or rebuilds, as in the C++ pimpl idiom or a public SDK that hides its transport.
- Several abstractions should share one implementation object, such as many report instances reusing one stateless format.
- You are designing a portability layer up front: windowing systems, storage engines, database drivers, payment providers with a common set of primitives.

## When to not use

- There is only one dimension of variation. If formats vary but reports do not, you just need [Strategy](../strategy/) or a plain interface.
- The two existing interfaces are already written and merely incompatible. Making them work together after the fact is [Adapter](../adapter/), not Bridge.
- There is only one implementation and no credible second. A bridge to a single implementor is indirection with no payoff.
- The primitives cannot be made common. If each implementation needs a different set of operations, the implementor interface either grows to the union of everything (and most methods throw "unsupported") or shrinks to the point of uselessness.
- Performance is critical in a tight loop and the extra virtual call or allocation is measurable. This is rare, but it does happen in rendering and parsing hot paths.

## Trade-offs

| Pros | Cons |
| --- | --- |
| M + N classes instead of M × N | Two hierarchies and a reference between them are harder to grasp at first sight |
| Abstraction and implementation evolve and ship independently | Designing a good primitive set up front takes real knowledge of the implementations |
| Implementation can be chosen and swapped at run time | The lowest-common-denominator interface can hide features unique to one implementation |
| Implementation details are hidden from clients | Debugging crosses an extra layer of delegation |
| Concrete implementors can be shared and tested in isolation | Easy to over-apply where one axis would do |

The central tension is between the flexibility of two free axes and the difficulty of choosing the right seam. Bridge pays off only if the implementor interface captures what every implementation can genuinely do. Choose primitives that are small and composable (heading, paragraph, table), let the abstraction build richer behavior on top, and accept that a feature only one implementation supports may need an optional capability rather than a mandatory method.

## Implementation notes

- **Design the implementor around primitives, not around the abstraction.** If `DocumentFormat` grows a `renderInvoice` method, the bridge has collapsed back into one dimension.
- **Handle optional capabilities explicitly.** Expose a capabilities object or optional methods (`pageBreak?(): string`) and let the abstraction degrade gracefully, rather than throwing from unsupported methods.
- **Keep implementors stateless when you can.** Stateless implementors can be shared freely across abstractions and requests. If an implementor must hold state (a buffer, a connection), create one per abstraction instance or pass a factory.
- **Pick the implementor in one place.** A lookup table, a factory, or an [Abstract Factory](../abstract-factory/) that produces a matched set of implementors keeps the choice out of business code.
- **In TypeScript, the implementor can be a plain object.** An object literal satisfying `DocumentFormat` works as well as a class, which makes test doubles trivial: a recording format that returns tagged strings lets you assert a report's structure without parsing HTML.
- **Do not confuse it with the messaging pattern.** [Messaging Bridge](../messaging-bridge/) from enterprise integration connects two messaging systems so messages flow between them. It shares the name and nothing else.
- **Arriving by refactoring.** When you find a subclass hierarchy that varies on two axes, [Replace Subclass with Delegate](../replace-subclass-with-delegate/) pulls one axis out into its own hierarchy, which is the first half of introducing a bridge.

## Known uses

- The Design Patterns book describes the window system abstraction in the ET++ toolkit, where `Window` delegates to a platform-specific window implementation.
- Java's AWT components delegate to native "peer" objects (the `java.awt.peer` interfaces) so the same `Button` abstraction runs on several windowing systems.
- JDBC lets application code use `Connection`, `Statement`, and `ResultSet` while vendor drivers supply the implementation, and the driver is chosen at run time from the connection URL.
- The C++ pimpl idiom, used widely in Qt (its "d-pointer") to keep binary compatibility across library releases.
- Operating system device driver models, where a generic block or network device interface is implemented per hardware vendor.

## Related patterns

- [Adapter](../adapter/): makes unrelated, existing interfaces work together after they are designed; Bridge is designed up front so two hierarchies can vary.
- [Strategy](../strategy/): swaps one algorithm behind an interface; Bridge has a whole abstraction hierarchy on the other side of the reference, and its implementor offers primitives rather than one algorithm.
- [Abstract Factory](../abstract-factory/): can create and configure a matched implementor for a bridge, for example all the widgets of one platform.
- [Combinatorial Explosion](../combinatorial-explosion/): the smell Bridge removes when two axes are multiplied into subclasses.
- [Parallel Inheritance Hierarchies](../parallel-inheritance-hierarchies/): a related smell; Bridge replaces lockstep subclassing with one reference.
- [Composition over Inheritance](../composition-over-inheritance/): the principle behind joining the two sides at run time.
- [Dependency Inversion Principle](../dependency-inversion-principle/): the abstraction depends on the implementor interface, not on concrete platforms.
- [Messaging Bridge](../messaging-bridge/): an unrelated enterprise integration pattern with a similar name.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Bridge.
- James O. Coplien, *Advanced C++ Programming Styles and Idioms*, Addison-Wesley, 1992. The source of the Handle/Body idiom.
- Herb Sutter, *Exceptional C++*, Addison-Wesley, 1999. Covers the pimpl idiom and its compilation firewall.
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. Bridge appears in the appendix of leftover patterns.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. See "Replace Subclass with Delegate". <https://martinfowler.com/books/refactoring.html>
- Refactoring.Guru, "Bridge". <https://refactoring.guru/design-patterns/bridge>
- Wikipedia, "Bridge pattern". <https://en.wikipedia.org/wiki/Bridge_pattern>
