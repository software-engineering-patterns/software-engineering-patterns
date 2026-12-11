---
title: Template View
slug: template-view
category: enterprise-application
kind: pattern
summary: Render output by writing the page as a static template with markers that are replaced by dynamic values when the page is requested.
aliases:
  - Server Page
  - Template Engine
tags:
  - web
  - presentation
  - rendering
  - html
  - poeaa
related:
  - transform-view
  - two-step-view
  - front-controller
  - page-controller
  - model-view-controller
  - server-side-rendering
  - separation-of-concerns
---

# Template View

## Summary

Template View renders a page by starting from the page itself: mostly static markup with embedded markers where dynamic values go. At request time a template engine fills the markers from a model prepared by the controller. Because the template looks like the output, designers and developers can read and edit it directly, which is why nearly every server-rendered web framework ships a template engine.

## Also known as

Server Page (as in JSP, ASP, and PHP pages), template engine, or [web template system](https://en.wikipedia.org/wiki/Web_template_system).

## Intent

Separate how a page looks from the code that computes its data, by expressing the page as markup with placeholders and filling the placeholders from a prepared model at render time.

## Problem

An invoicing application emails customers an HTML invoice and shows the same invoice on screen. The first version builds the HTML in code: a function concatenates strings, loops over line items, formats currency, and appends closing tags. It works until the design team asks for a new layout. Every change, even moving the tax line, means editing TypeScript, finding the right `+` in a 200-line function, and hoping the tags still balance.

Then a bug report arrives. A customer named their company `<script>alert(1)</script> Ltd`, and the invoice page ran the script. Somebody forgot to escape one field among dozens. This is a [cross-site scripting](https://en.wikipedia.org/wiki/Cross-site_scripting) (XSS) hole, and string-building code makes it easy to create and hard to spot.

What the team wants is to see the page as a page: a file that reads like the HTML it produces, where the dynamic parts are obvious, where escaping happens by default, and where a designer can adjust the layout without touching business code.

## Context and forces

- **Pages are mostly static.** The structure and styling of an invoice change rarely compared with the numbers on it.
- **Different people own different parts.** Designers own markup and styles; developers own data and logic.
- **Dynamic parts need logic.** Loops over line items, conditionals for optional discounts, and formatting of money and dates must live somewhere.
- **Logic in templates spreads.** Every template language makes it possible to write real code in the page, and over time that code accumulates until the template is a program.
- **Safety by default.** Values from users must be escaped for the output context (HTML text, attributes, URLs), and escaping must not depend on memory.
- **Tooling matters.** Editors, linters, and previews work best when the template resembles the final output.

## Solution

Write each page as a template: static markup with markers for dynamic content. The markers can be simple substitutions (`{{ customer.name }}`), conditionals, and loops. A template engine parses the template and, at request time, evaluates the markers against a model supplied by the controller.

Fowler's key advice is to keep the template as dumb as possible and push the logic into a **helper object**. The template asks the helper simple questions ("is the invoice overdue?", "what is the formatted total?") and never computes anything itself. This keeps the template readable by non-programmers and keeps the logic testable.

The participants are:

- **Template**: the page with embedded markers.
- **Template engine**: parses the template, evaluates markers, escapes output, and produces the result.
- **Model or view model**: the data the controller prepares for the page.
- **Helper**: an object that wraps the model and exposes presentation-ready values and simple predicates.
- **Controller**: picks the template and builds the model; see [Front Controller](../front-controller/) and [Page Controller](../page-controller/).

The defining choice is the direction of the render. In Template View, the **output drives** the process: you walk the template and pull data in where markers ask for it. Its sibling, [Transform View](../transform-view/), is the reverse: you walk the **input data** and emit output for each element you meet. When you need a site-wide look on top of either, add [Two Step View](../two-step-view/).

## Structure

```mermaid
flowchart LR
    C[Controller] -->|builds| M[Model]
    C -->|selects| T[Template]
    M --> H[Helper]
    T --> E[Template engine]
    H --> E
    E -->|escaped HTML| R[Response]
```

The controller loads domain data and wraps it in a helper. It chooses a template by name and hands both to the engine. The engine walks the template from top to bottom, copying static markup and asking the helper for each marked value, escaping each one before writing it. The template never reaches into the database or the domain model directly.

## Example

Modern TypeScript can express Template View without a separate template language, using tagged template literals. The `html` tag below escapes every interpolated value unless it is already marked as safe HTML, so the default is the secure choice.

```typescript
class SafeHtml {
  constructor(readonly value: string) {}
  toString(): string {
    return this.value;
  }
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

type Interpolation = string | number | SafeHtml | null | undefined | false | Interpolation[];

function render(value: Interpolation): string {
  if (value === null || value === undefined || value === false) return "";
  if (value instanceof SafeHtml) return value.value;
  if (Array.isArray(value)) return value.map(render).join("");
  return escapeHtml(String(value));
}

export function html(strings: TemplateStringsArray, ...values: Interpolation[]): SafeHtml {
  let out = strings[0];
  values.forEach((value, i) => {
    out += render(value) + strings[i + 1];
  });
  return new SafeHtml(out);
}
```

The helper turns domain data into exactly what the page needs: formatted strings and yes-or-no answers. It holds all the logic that would otherwise leak into the template.

```typescript
interface Invoice {
  number: string;
  customerName: string;
  issuedOn: Date;
  dueOn: Date;
  currency: string;
  lines: { description: string; quantity: number; unitPriceCents: number }[];
  discountCents: number;
  taxRate: number; // 0.2 for 20%
  paidOn?: Date;
}

class InvoiceHelper {
  private readonly money: Intl.NumberFormat;
  private readonly date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

  constructor(private readonly invoice: Invoice, private readonly today: Date) {
    this.money = new Intl.NumberFormat("en-US", { style: "currency", currency: invoice.currency });
  }

  get number() { return this.invoice.number; }
  get customerName() { return this.invoice.customerName; }
  get issuedOn() { return this.date.format(this.invoice.issuedOn); }
  get dueOn() { return this.date.format(this.invoice.dueOn); }

  get lines() {
    return this.invoice.lines.map((l) => ({
      description: l.description,
      quantity: l.quantity,
      unitPrice: this.formatCents(l.unitPriceCents),
      amount: this.formatCents(l.quantity * l.unitPriceCents),
    }));
  }

  private get subtotalCents() {
    return this.invoice.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
  private get taxCents() {
    return Math.round((this.subtotalCents - this.invoice.discountCents) * this.invoice.taxRate);
  }

  get hasDiscount() { return this.invoice.discountCents > 0; }
  get subtotal() { return this.formatCents(this.subtotalCents); }
  get discount() { return this.formatCents(-this.invoice.discountCents); }
  get tax() { return this.formatCents(this.taxCents); }
  get total() { return this.formatCents(this.subtotalCents - this.invoice.discountCents + this.taxCents); }
  get isPaid() { return this.invoice.paidOn !== undefined; }
  get isOverdue() { return !this.isPaid && this.today > this.invoice.dueOn; }

  private formatCents(cents: number) {
    return this.money.format(cents / 100);
  }
}
```

The template now reads like the page. It contains only substitution, one loop, and conditionals on helper predicates.

```typescript
export const invoiceTemplate = (h: InvoiceHelper) => html`
  <article class="invoice">
    <header>
      <h1>Invoice ${h.number}</h1>
      <p>Billed to ${h.customerName}</p>
      <p>Issued ${h.issuedOn}, due ${h.dueOn}</p>
      ${h.isOverdue && html`<p class="badge badge-overdue">Overdue</p>`}
      ${h.isPaid && html`<p class="badge badge-paid">Paid</p>`}
    </header>
    <table>
      <thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead>
      <tbody>
        ${h.lines.map((line) => html`
          <tr><td>${line.description}</td><td>${line.quantity}</td><td>${line.unitPrice}</td><td>${line.amount}</td></tr>
        `)}
      </tbody>
    </table>
    <dl class="totals">
      <dt>Subtotal</dt><dd>${h.subtotal}</dd>
      ${h.hasDiscount && html`<dt>Discount</dt><dd>${h.discount}</dd>`}
      <dt>Tax</dt><dd>${h.tax}</dd>
      <dt>Total</dt><dd>${h.total}</dd>
    </dl>
  </article>`;

// In a page controller:
declare function loadInvoice(id: string): Promise<Invoice>;

export async function showInvoice(invoiceId: string): Promise<string> {
  const invoice = await loadInvoice(invoiceId);
  return invoiceTemplate(new InvoiceHelper(invoice, new Date())).toString();
}
```

The customer called `<script>alert(1)</script> Ltd` now renders as harmless text, because every value passes through `escapeHtml` unless it is a `SafeHtml` produced by the `html` tag itself. The helper is testable with plain assertions (`expect(helper.total).toBe("$123.00")`), and the template has nothing left worth unit-testing beyond a snapshot.

The same structure applies unchanged with a dedicated template language such as Handlebars, Jinja, Razor, or ERB: the template has markers, the helper or view model does the thinking, and the engine escapes by default.

## When to use

- Server-rendered HTML pages, emails, or documents whose structure is mostly fixed and whose content varies.
- Teams where designers or content editors need to change markup without touching application logic.
- You want the source of a page to resemble its output, so that editors, previews, and code review are straightforward.
- Producing text formats other than HTML from a fixed shape, such as configuration files, SQL migration scaffolds, or plain-text emails.
- Any situation where your framework's default rendering is a template engine; using it as intended beats fighting it.

## When to not use

- The output's structure is driven by the structure of the input, for example rendering an arbitrary document tree or a content model whose element types vary. [Transform View](../transform-view/) handles that more naturally.
- You must apply one global look to many pages and swap it per tenant or device. Use [Two Step View](../two-step-view/), possibly with templates for each step.
- Highly interactive client-side interfaces, where a component framework that re-renders on state changes is a better fit than one-shot templates.
- When templates have already become programs, with database calls, business rules, and nested conditionals. Adding more templates will not help; move the logic into helpers and the domain first.
- Machine-readable output such as JSON for an API. Serialize data structures directly instead of templating text.

## Trade-offs

| Pros | Cons |
| --- | --- |
| The template looks like the output, so it is easy to read and edit | Template languages make it easy to embed logic, and logic accumulates |
| Designers and developers can work on separate files | Templates are hard to unit-test; bugs show up at render time |
| Mature engines provide context-aware escaping by default | Each engine has its own syntax, quirks, and learning curve |
| Fast to build the common case of mostly static pages | Repeated layout fragments tend to be copied between templates unless you add a layout step |
| Works with any controller style | Errors in templates are often caught late, unless the engine is type-checked |

The central tension is between expressiveness and discipline. A template language powerful enough to handle real pages is powerful enough to hold business logic, and the convenience of writing "just one more condition" in the template is constant. The pattern works when you treat the template as a dumb rendering of a smart helper: the helper is ordinary, tested code, and the template stays close to plain markup.

## Implementation notes

- **Escape by default.** Choose an engine that escapes all output unless explicitly told not to, and review every "raw" or "unescaped" marker in code review.
- **Escape for the context.** Text inside an HTML attribute, a URL, a script, or CSS each needs different escaping. Engines with context-aware escaping are worth preferring.
- **Use helpers or view models.** Fowler recommends a helper object; Model-View-ViewModel calls the same idea a view model. Either way, the template asks, the helper answers.
- **Prefer type-checked templates.** JSX, TSX, typed template literals, and some compiled engines catch misspelled fields at build time rather than in production.
- **Use partials for repetition.** Shared fragments, such as an address block, belong in partial templates; shared page layout belongs in a [Two Step View](../two-step-view/) or layout feature.
- **Test the helper, snapshot the template.** Most logic sits in the helper; a few rendering snapshots catch accidental markup changes.

## Known uses

- JavaServer Pages (JSP), classic Active Server Pages (ASP), and PHP are the original server-page forms of the pattern.
- Razor in ASP.NET Core, ERB in Ruby on Rails, Jinja in Python web frameworks, Blade in Laravel, and Thymeleaf in Spring applications are template engines in the same family.
- Mustache and Handlebars are "logic-less" engines that deliberately restrict what templates can do, enforcing the helper discipline.
- JSX in React, used for server-side rendering, is a template view embedded in the host language with type checking and escaping by default.

## Related patterns

- [Transform View](../transform-view/): the alternative that walks the input data instead of the output template.
- [Two Step View](../two-step-view/): adds a second rendering step for site-wide layout; each step can be a template view.
- [Front Controller](../front-controller/): a common source of the model and template choice.
- [Page Controller](../page-controller/): often paired with one template per page.
- [Model-View-Controller](../model-view-controller/): Template View is a common implementation of the "view" in server-side MVC.
- [Server-Side Rendering](../server-side-rendering/): the broader practice of producing HTML on the server, frequently with templates.
- [Separation of Concerns](../separation-of-concerns/): the principle the helper discipline enforces.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, chapter 14, "Web Presentation Patterns". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Template View", PoEAA catalog. <https://martinfowler.com/eaaCatalog/templateView.html>
- Terence Parr, "Enforcing Strict Model-View Separation in Template Engines", Proceedings of the 13th International World Wide Web Conference (WWW 2004), ACM, 2004.
- Microsoft, "Layout in ASP.NET Core" (Razor views and layouts). <https://learn.microsoft.com/en-us/aspnet/core/mvc/views/layout>
- Ruby on Rails Guides, "Layouts and Rendering in Rails". <https://guides.rubyonrails.org/layouts_and_rendering.html>
- Mustache, "Logic-less templates". <https://mustache.github.io/>
- Pallets Projects, Jinja documentation. <https://jinja.palletsprojects.com/>
- OWASP, "Cross Site Scripting Prevention Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html>
- Wikipedia, "Web template system". <https://en.wikipedia.org/wiki/Web_template_system>
