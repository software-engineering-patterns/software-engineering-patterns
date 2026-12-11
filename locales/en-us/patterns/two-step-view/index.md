---
title: Two Step View
slug: two-step-view
category: enterprise-application
kind: pattern
summary: Render a page in two stages, first turning domain data into a logical, presentation-neutral screen and then turning that logical screen into the final formatted output.
aliases:
  - Two-Stage Rendering
tags:
  - web
  - presentation
  - rendering
  - theming
  - poeaa
related:
  - template-view
  - transform-view
  - front-controller
  - model-view-controller
  - server-side-rendering
  - dont-repeat-yourself
  - bridge
---

# Two Step View

## Summary

Two Step View splits rendering into two stages. The first stage takes the domain data for one page and produces a logical screen: a structure that says "here is a title, a field list, a table, and two actions" without any markup. The second stage takes any logical screen and turns it into HTML (or another format) with the site's look applied. Because the second stage is shared, a change to the site's appearance happens in one place, and you can swap it entirely for a different brand or device.

## Also known as

Two-Stage Rendering. A lighter version, where only the page shell is shared, appears in frameworks as layouts or master pages.

## Intent

Separate the decision of what to show on each page from the decision of how every page looks, so that global appearance can change, or vary by brand or device, without editing each page.

## Problem

A software company sells a white-labeled ordering portal to restaurant chains. Each chain gets its own branding: one wants rounded cards and a dark theme, another wants dense tables and its corporate typography, a third wants a large-print accessible variant. The portal has about forty screens: menus, order history, order detail, invoices, account settings, and so on.

The first version used one [Template View](../template-view/) per screen, with CSS classes switched per tenant. That held up while the brands differed only in colors. Then one chain asked for order details as a two-column card layout instead of a table, and another asked for every "danger" button to come with a confirmation step and different wording. Developers started adding `if tenant === ...` to templates. Soon there were forty templates, each with three branches, and a single change to how a field label is rendered (to fix an accessibility bug, say) meant editing over a hundred places.

The duplication is structural. Each template mixes two things: what information belongs on the order detail screen, and how this tenant presents a field, a table, or a button. Those concerns change for different reasons and at different rates.

## Context and forces

- **Global look and feel changes often.** Redesigns, rebrands, accessibility fixes, and new tenants all affect every page.
- **Page content changes per feature.** A screen's fields and actions are decided by product teams, independent of styling.
- **Multiple appearances.** Brands, devices, or output formats need different renderings of the same logical screen.
- **Consistency is a requirement.** Every table, form, and button should look and behave the same across the site.
- **Abstraction limits expressiveness.** A logical screen vocabulary can only express what you put in it; unusual pages push against it.
- **[Don't repeat yourself](../dont-repeat-yourself/).** Copying presentation decisions into every page guarantees drift.

## Solution

Render in two passes with an intermediate representation between them.

1. **First stage (per screen)**: take the domain data for this page and build a logical screen made of presentation-oriented but format-free elements: page title, sections, field lists, tables, buttons, notices. There is one first-stage transform for each screen.
2. **Second stage (shared)**: take any logical screen and render it to the final format. There is one second-stage renderer per appearance (per brand, device, or format), shared by all screens.

The participants are:

- **Domain model or view data**: what the controller loaded.
- **First-stage view**: page-specific code or template that produces the logical screen.
- **Logical screen**: the intermediate model. Its vocabulary is the crucial design decision.
- **Second-stage renderer**: turns logical elements into output. Swapping it changes the look of the whole site.

Either stage can be built as a [Template View](../template-view/) or a [Transform View](../transform-view/). Fowler's original examples use XSLT for both stages, and also show a version with templates for the first stage. The distinguishing feature is the intermediate logical screen, not the technology.

Compare this with the familiar layout feature of frameworks such as Rails, Razor, and Jinja. A layout wraps each page in a shared shell (header, navigation, footer), which removes duplication of the frame but leaves each page's internal markup in its own template. Two Step View goes further: the inside of every page is also expressed in logical terms and formatted by the shared stage.

## Structure

```mermaid
flowchart LR
    D1[Order data] --> S1a[Order detail screen]
    D2[Invoice data] --> S1b[Invoice screen]
    S1a --> L[(Logical screen)]
    S1b --> L
    L --> S2a[Default renderer]
    L --> S2b[Compact brand renderer]
    L --> S2c[Large-print renderer]
    S2a --> H[HTML]
    S2b --> H
    S2c --> H
```

Each first-stage view knows one screen's content and nothing about markup. Each second-stage renderer knows how to draw every kind of logical element and nothing about orders or invoices. The number of things to write is screens plus renderers, instead of screens times appearances.

## Example

The logical screen vocabulary is a small discriminated union. The first stage for the order detail page builds it from domain data; the second stage renders any screen.

```typescript
// The logical screen: what to show, never how.
type Element =
  | { kind: "section"; heading: string; children: Element[] }
  | { kind: "fields"; items: { label: string; value: string; emphasis?: boolean }[] }
  | { kind: "table"; columns: { header: string; numeric?: boolean }[]; rows: string[][] }
  | { kind: "notice"; tone: "info" | "warning"; text: string }
  | { kind: "actions"; items: { label: string; href: string; style: "primary" | "secondary" | "danger" }[] };

interface LogicalScreen {
  title: string;
  breadcrumbs: { label: string; href: string }[];
  body: Element[];
}

// Domain data for this page.
interface Order {
  id: string;
  placedAt: Date;
  status: "placed" | "preparing" | "ready" | "delivered" | "canceled";
  location: string;
  lines: { name: string; quantity: number; priceCents: number }[];
  totalCents: number;
  canCancel: boolean;
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => usd.format(cents / 100);

// First stage: one function per screen, domain data in, logical screen out.
export function orderDetailScreen(order: Order): LogicalScreen {
  const body: Element[] = [];
  if (order.status === "canceled") {
    body.push({ kind: "notice", tone: "warning", text: "This order was canceled and will not be charged." });
  }
  body.push(
    {
      kind: "section",
      heading: "Summary",
      children: [{
        kind: "fields",
        items: [
          { label: "Order", value: order.id },
          { label: "Placed", value: order.placedAt.toLocaleString("en-US") },
          { label: "Location", value: order.location },
          { label: "Status", value: order.status, emphasis: true },
        ],
      }],
    },
    {
      kind: "section",
      heading: "Items",
      children: [{
        kind: "table",
        columns: [{ header: "Item" }, { header: "Qty", numeric: true }, { header: "Price", numeric: true }],
        rows: [
          ...order.lines.map((l) => [l.name, String(l.quantity), money(l.quantity * l.priceCents)]),
          ["Total", "", money(order.totalCents)],
        ],
      }],
    },
    {
      kind: "actions",
      items: [
        { label: "Reorder", href: `/orders/${order.id}/reorder`, style: "primary" },
        ...(order.canCancel
          ? [{ label: "Cancel order", href: `/orders/${order.id}/cancel`, style: "danger" as const }]
          : []),
      ],
    },
  );
  return {
    title: `Order ${order.id}`,
    breadcrumbs: [{ label: "Orders", href: "/orders" }],
    body,
  };
}
```

The second stage is an interface with one method per element kind. A base renderer handles the frame and dispatch; brands override only the elements they render differently.

```typescript
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

interface Brand { name: string; stylesheet: string; logoUrl: string }

class DefaultRenderer {
  constructor(protected readonly brand: Brand) {}

  render(screen: LogicalScreen): string {
    const crumbs = screen.breadcrumbs.map((b) => `<a href="${esc(b.href)}">${esc(b.label)}</a>`).join(" / ");
    return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>${esc(screen.title)} | ${esc(this.brand.name)}</title>
<link rel="stylesheet" href="${esc(this.brand.stylesheet)}"></head>
<body>
<header><img src="${esc(this.brand.logoUrl)}" alt="${esc(this.brand.name)}"><nav>${crumbs}</nav></header>
<main><h1>${esc(screen.title)}</h1>${this.all(screen.body)}</main>
</body>
</html>`;
  }

  protected all(elements: Element[]): string {
    return elements.map((e) => this.element(e)).join("\n");
  }

  protected element(e: Element): string {
    switch (e.kind) {
      case "section": return this.section(e);
      case "fields": return this.fields(e);
      case "table": return this.table(e);
      case "notice": return this.notice(e);
      case "actions": return this.actions(e);
    }
  }

  protected section(e: Extract<Element, { kind: "section" }>): string {
    return `<section><h2>${esc(e.heading)}</h2>${this.all(e.children)}</section>`;
  }

  protected fields(e: Extract<Element, { kind: "fields" }>): string {
    const rows = e.items.map((f) =>
      `<dt>${esc(f.label)}</dt><dd>${f.emphasis ? `<strong>${esc(f.value)}</strong>` : esc(f.value)}</dd>`);
    return `<dl class="fields">${rows.join("")}</dl>`;
  }

  protected table(e: Extract<Element, { kind: "table" }>): string {
    const head = e.columns.map((c) => `<th scope="col"${c.numeric ? ' class="num"' : ""}>${esc(c.header)}</th>`).join("");
    const body = e.rows
      .map((r) => `<tr>${r.map((cell, i) => `<td${e.columns[i]?.numeric ? ' class="num"' : ""}>${esc(cell)}</td>`).join("")}</tr>`)
      .join("");
    return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }

  protected notice(e: Extract<Element, { kind: "notice" }>): string {
    return `<p class="notice notice-${e.tone}" role="${e.tone === "warning" ? "alert" : "status"}">${esc(e.text)}</p>`;
  }

  protected actions(e: Extract<Element, { kind: "actions" }>): string {
    return `<div class="actions">${e.items
      .map((a) => `<a class="button button-${a.style}" href="${esc(a.href)}">${esc(a.label)}</a>`)
      .join("")}</div>`;
  }
}

// A brand that wants tables as stacked cards and a confirmation step on dangerous actions.
class CardBrandRenderer extends DefaultRenderer {
  protected override table(e: Extract<Element, { kind: "table" }>): string {
    const cards = e.rows.map((r) =>
      `<div class="card">${r.map((cell, i) => `<p><span>${esc(e.columns[i]?.header ?? "")}</span> ${esc(cell)}</p>`).join("")}</div>`);
    return `<div class="cards">${cards.join("")}</div>`;
  }

  protected override actions(e: Extract<Element, { kind: "actions" }>): string {
    return super.actions({
      ...e,
      items: e.items.map((a) => (a.style === "danger" ? { ...a, href: `${a.href}?confirm=1` } : a)),
    });
  }
}
```

The controller picks the renderer by tenant and runs both stages.

```typescript
declare function loadOrder(id: string): Promise<Order>;
declare function brandFor(tenantId: string): { brand: Brand; layout: "default" | "cards" };

export async function showOrder(tenantId: string, orderId: string): Promise<string> {
  const { brand, layout } = brandFor(tenantId);
  const renderer = layout === "cards" ? new CardBrandRenderer(brand) : new DefaultRenderer(brand);
  const screen = orderDetailScreen(await loadOrder(orderId));
  return renderer.render(screen);
}
```

Fixing an accessibility bug in how field lists are marked up is now a single change in `fields`, and every screen for every tenant picks it up. A new tenant is a new renderer subclass, usually overriding two or three methods. The first-stage function is a pure function of the order and can be tested by asserting on plain data, with no HTML parsing.

## When to use

- One application serves several brands, tenants, devices, or output formats that must share content but differ in presentation.
- You expect site-wide redesigns or accessibility overhauls and want them to be one change, not forty.
- Screens are built from a recognizable vocabulary of elements (forms, field lists, tables, notices, actions), as in back-office tools and portals.
- You want strong visual consistency enforced by construction rather than by review.
- Teams that build screens should not need to know markup or styling details.

## When to not use

- A single-brand site whose pages share only a header and footer. A framework layout (a partial form of this pattern) gives you most of the benefit for none of the cost.
- Marketing or editorial pages where each page is individually designed; a fixed logical vocabulary will fight the designers.
- Rich interactive applications already built from reusable UI components. A component library plays the role of the second stage, and adding another intermediate model duplicates it.
- When you cannot agree on a logical vocabulary. If every new screen needs a new element kind, the abstraction is not paying for itself.
- Rendering arbitrary content trees whose shape is set by the data. That is [Transform View](../transform-view/) territory, though it can serve as either stage.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Global look changes in one place | An extra intermediate model to design, learn, and maintain |
| Multiple appearances cost screens plus renderers, not screens times appearances | The logical vocabulary limits what pages can express |
| Strong, automatic visual consistency | Pages that need a one-off design require escape hatches |
| First-stage views are pure data and easy to test | Two passes cost some performance and memory |
| Screen builders do not need to know markup | Debugging spans two stages; the final HTML is not visible in either |

The central tension is between consistency and expressiveness. The logical screen is a contract: as long as pages fit inside it, you get consistency and cheap rebranding for free. Every page that does not fit forces a choice between growing the vocabulary (which makes every renderer bigger) and adding an escape hatch (which reintroduces per-page markup). Design the vocabulary from the pages you actually have, keep it small, and accept a few escape hatches rather than one element kind per screen.

## Implementation notes

- **Design the vocabulary from real screens.** List the elements your existing pages use; you will usually find ten to twenty.
- **Keep the logical screen semantic.** "Danger action" is good; "red button" is the second stage leaking into the first.
- **Use exhaustive switches.** A discriminated union with a `switch` over `kind` makes the compiler find every renderer that misses a new element.
- **Provide a raw escape hatch sparingly.** An element that carries pre-rendered, trusted HTML lets unusual pages exist, but each use should be reviewed.
- **Escape in the second stage only.** The logical screen carries plain strings; the renderer escapes them once for its output format.
- **Consider components as the second stage.** In component-based server rendering, a library of layout components can play the second-stage role, while first-stage functions return component props.

## Known uses

- Fowler's PoEAA examples implement both stages with XSLT and also with JSP templates, rendering a logical "screen" XML into HTML.
- Apache Cocoon, an XML publishing framework, built pages as XML pipelines that ended in format-specific serializers, often with a separate presentation stylesheet applied to logical content.
- Framework layout features, such as Rails layouts, Razor layouts, and Jinja template inheritance, implement the shared-frame half of the pattern.
- Design-system component libraries in server-rendered applications often act as the shared second stage, with pages composed only from library components.

## Related patterns

- [Template View](../template-view/): can implement either stage; on its own it leaves presentation decisions in every page.
- [Transform View](../transform-view/): can implement either stage and is the natural fit when the logical screen is a tree.
- [Front Controller](../front-controller/): a convenient place to choose the second-stage renderer per tenant or device.
- [Model-View-Controller](../model-view-controller/): Two Step View refines the "view" into a logical view and a presentation view.
- [Server-Side Rendering](../server-side-rendering/): the broader context in which these rendering patterns operate.
- [Bridge](../bridge/): the same idea of separating an abstraction (logical screen) from interchangeable implementations (renderers).
- [Don't Repeat Yourself](../dont-repeat-yourself/): the principle behind moving presentation into one shared stage.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, chapter 14, "Web Presentation Patterns". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Two Step View", PoEAA catalog. <https://martinfowler.com/eaaCatalog/twoStepView.html>
- Deepak Alur, John Crupi, and Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, 2nd edition, Prentice Hall, 2003 (Composite View, a related approach to assembling pages).
- Oracle, "Core J2EE Patterns: Composite View". <https://www.oracle.com/java/technologies/composite-view.html>
- Ruby on Rails Guides, "Layouts and Rendering in Rails". <https://guides.rubyonrails.org/layouts_and_rendering.html>
- Microsoft, "Layout in ASP.NET Core". <https://learn.microsoft.com/en-us/aspnet/core/mvc/views/layout>
- W3C, "XSL Transformations (XSLT) Version 3.0". <https://www.w3.org/TR/xslt-30/>
- Andy Hunt and Dave Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999 (the DRY principle).
