---
title: Transform View
slug: transform-view
category: enterprise-application
kind: pattern
summary: Render output by walking the domain data element by element and applying a transformation rule to each kind of element, instead of filling in a page-shaped template.
aliases:
  - Transformer View
  - XSLT View
tags:
  - web
  - presentation
  - rendering
  - xslt
  - poeaa
related:
  - template-view
  - two-step-view
  - visitor
  - interpreter
  - composite
  - model-view-controller
  - pipes-and-filters
---

# Transform View

## Summary

Transform View produces output by processing the input data, one element at a time, and applying a rule for each kind of element it finds. There is no page-shaped template; there is a set of transformations, one per element type, and the structure of the output follows the structure of the input. XSLT is the classic implementation, and today you meet the same idea whenever a rich-text or Markdown tree is rendered through a map of node renderers.

## Also known as

Transformer View, XSLT View. In content systems the rule set is often called a serializer, a renderer map, or a set of node renderers.

## Intent

Turn domain data into presentation by transforming each element of the input according to rules keyed by element type, so that the output adapts to whatever structure the input has.

## Problem

A retailer's content team writes product descriptions in a structured editor. A description is not a flat string: it is a tree of headings, paragraphs, bulleted lists, emphasized text, links to other products, size-chart tables, and callout boxes such as "Care instructions" or "Recall notice". Every product page, the mobile app, the email newsletter, and the marketplace feed must render these descriptions.

The first attempt used a [Template View](../template-view/) for the product page. It worked for a fixed layout, but a description's structure is not fixed: one has three paragraphs, another a heading, a list nested inside a callout, and a table. The template filled up with loops over "blocks" and a long chain of `if block.type === ...` conditionals, each branch with its own nested loop for children. Then the email team needed the same descriptions with inline styles and no callout icons, and the marketplace feed needed plain text. Each output copied the chain of conditionals. A new block type, "video embed", had to be added in four places, and two of them missed it, silently dropping the video from the newsletter.

The shape of the output depends on the shape of the input. A page-shaped template is the wrong tool for that.

## Context and forces

- **Input structure varies.** Documents, content trees, and hierarchical data have arbitrary nesting and an open set of element types.
- **Several outputs share one input.** HTML for the web, inline-styled HTML for email, plain text for feeds, and perhaps PDF.
- **Rules are local.** How to render a list item rarely depends on anything except the list item and its children.
- **Unknown elements happen.** Content created by a newer editor may contain types an older renderer has never seen.
- **Readability of output.** With a template you can see the page; with transforms you see rules, and the final page only emerges when they run.
- **Escaping and safety still apply.** Text nodes from editors must be escaped, and links must be validated.

## Solution

Write a transformation for each kind of input element. The renderer walks the input tree. For each node it looks up the rule for that node's type, and the rule produces output for the node, usually by recursively transforming the node's children and wrapping the result. The overall output is the composition of those small outputs.

The participants are:

- **Input model**: a tree of typed elements, often a [Composite](../composite/) structure such as an XML document, an [abstract syntax tree](https://en.wikipedia.org/wiki/Abstract_syntax_tree), or a JSON content model.
- **Transformation rules**: one function per element type, each producing output for its element and delegating children back to the walker.
- **Transformer**: the engine that walks the input, selects rules, and joins results. In XSLT this is the processor applying templates by match pattern.
- **Fallback rule**: what to do with an element type that has no rule.

Fowler's description in *Patterns of Enterprise Application Architecture* contrasts the two families directly. A [Template View](../template-view/) is organized around the output: you write the page and pull data into it. A Transform View is organized around the input: you visit each piece of data and push out what it should become. Neither is better in general; they fit different shapes of problem.

Transform View is close in spirit to [Visitor](../visitor/) and [Interpreter](../interpreter/): all three walk a structure and do something per node type. The difference is purpose. Visitor is a general way to add operations to an object structure; Interpreter evaluates a language; Transform View specifically turns data into presentation.

## Structure

```mermaid
flowchart TB
    D[Input tree] --> W[Transformer]
    W -->|node.type = heading| R1[heading rule]
    W -->|node.type = paragraph| R2[paragraph rule]
    W -->|node.type = list| R3[list rule]
    W -->|unknown type| R4[fallback rule]
    R3 -->|children| W
    R1 --> O[Output fragments]
    R2 --> O
    R3 --> O
    R4 --> O
```

The transformer receives the root node and dispatches on its type. A rule that has children, such as a list or a callout, calls the transformer again for each child, so recursion follows the input's nesting. Fragments flow back up and are joined. Swapping the rule set swaps the output format without touching the input or the walker.

## Example

The product description arrives as a JSON content tree. A typed rule table maps every node type to a rendering function. TypeScript's mapped types make the compiler insist that every node type has a rule.

```typescript
type Inline =
  | { type: "text"; value: string }
  | { type: "emphasis"; children: Inline[] }
  | { type: "strong"; children: Inline[] }
  | { type: "productLink"; sku: string; children: Inline[] };

type Block =
  | { type: "heading"; level: 2 | 3; children: Inline[] }
  | { type: "paragraph"; children: Inline[] }
  | { type: "list"; ordered: boolean; items: Block[][] }
  | { type: "callout"; tone: "info" | "warning"; title: string; children: Block[] }
  | { type: "sizeChart"; columns: string[]; rows: string[][] };

type ContentNode = Inline | Block;
type NodeOf<T extends ContentNode["type"]> = Extract<ContentNode, { type: T }>;

interface Transformer {
  node(n: ContentNode): string;
  all(nodes: readonly ContentNode[]): string;
}

type RuleSet = { [T in ContentNode["type"]]: (node: NodeOf<T>, t: Transformer) => string };

function createTransformer(rules: RuleSet): Transformer {
  const t: Transformer = {
    node(n) {
      const rule = rules[n.type] as (node: ContentNode, t: Transformer) => string;
      return rule(n, t);
    },
    all(nodes) {
      return nodes.map((n) => t.node(n)).join("");
    },
  };
  return t;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
```

Now two rule sets: one for the website and one for the marketplace feed, which needs plain text. Each rule handles exactly one element and delegates children back to the transformer.

```typescript
const productUrl = (sku: string) => `/products/${encodeURIComponent(sku)}`;

export const webHtmlRules: RuleSet = {
  text: (n) => escapeHtml(n.value),
  emphasis: (n, t) => `<em>${t.all(n.children)}</em>`,
  strong: (n, t) => `<strong>${t.all(n.children)}</strong>`,
  productLink: (n, t) => `<a href="${productUrl(n.sku)}">${t.all(n.children)}</a>`,
  heading: (n, t) => `<h${n.level}>${t.all(n.children)}</h${n.level}>`,
  paragraph: (n, t) => `<p>${t.all(n.children)}</p>`,
  list: (n, t) => {
    const tag = n.ordered ? "ol" : "ul";
    return `<${tag}>${n.items.map((item) => `<li>${t.all(item)}</li>`).join("")}</${tag}>`;
  },
  callout: (n, t) =>
    `<aside class="callout callout-${n.tone}" role="note"><h4>${escapeHtml(n.title)}</h4>${t.all(n.children)}</aside>`,
  sizeChart: (n) => {
    const head = n.columns.map((c) => `<th scope="col">${escapeHtml(c)}</th>`).join("");
    const body = n.rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`).join("");
    return `<table class="size-chart"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  },
};

export const plainTextRules: RuleSet = {
  text: (n) => n.value,
  emphasis: (n, t) => t.all(n.children),
  strong: (n, t) => t.all(n.children).toUpperCase(),
  productLink: (n, t) => t.all(n.children),
  heading: (n, t) => `${t.all(n.children)}\n\n`,
  paragraph: (n, t) => `${t.all(n.children)}\n\n`,
  list: (n, t) =>
    n.items.map((item, i) => `${n.ordered ? `${i + 1}.` : "-"} ${t.all(item).trim()}\n`).join("") + "\n",
  callout: (n, t) => `${n.title.toUpperCase()}: ${t.all(n.children)}`,
  sizeChart: (n) => [n.columns, ...n.rows].map((r) => r.join(" | ")).join("\n") + "\n\n",
};
```

Using it is one line per output format. The same description feeds both.

```typescript
const description: Block[] = [
  { type: "heading", level: 2, children: [{ type: "text", value: "Trail Runner 3" }] },
  {
    type: "paragraph",
    children: [
      { type: "text", value: "A lightweight shoe for " },
      { type: "emphasis", children: [{ type: "text", value: "technical terrain" }] },
      { type: "text", value: ". Pair it with our " },
      { type: "productLink", sku: "SOCK-MERINO-M", children: [{ type: "text", value: "merino socks" }] },
      { type: "text", value: "." },
    ],
  },
  {
    type: "callout",
    tone: "info",
    title: "Care instructions",
    children: [{ type: "paragraph", children: [{ type: "text", value: "Hand wash cold. Air dry away from heat." }] }],
  },
  { type: "sizeChart", columns: ["US", "EU", "cm"], rows: [["9", "42.5", "27"], ["10", "44", "28"]] },
];

const web = createTransformer(webHtmlRules).all(description);
const feed = createTransformer(plainTextRules).all(description).trim();
```

When the content team adds a "videoEmbed" block, you add it to the `Block` union, and the compiler refuses to build until every rule set has a `videoEmbed` rule. The silent-drop bug from the first version becomes a compile error. Each rule is a few lines and can be unit-tested with a single node.

## When to use

- The input is a tree or document whose structure varies: rich text, Markdown, XML documents, content-management blocks, or nested configuration.
- You need several output formats from the same input, such as web HTML, email HTML, plain text, and a feed.
- Rules are naturally local to each element type and do not need much knowledge of the page around them.
- The input is already XML and your platform has good XSLT support, so the transformation can be declarative.
- You want a compile-time or schema-level guarantee that every element type has a rendering.

## When to not use

- The output has a fixed, designed layout (a dashboard, an invoice, a checkout page) with data poured into slots. A [Template View](../template-view/) is far easier to read and design.
- Designers own the markup and need to see the page in one file. A rule set scatters the page across many small functions.
- The transformation needs heavy cross-element context, such as numbering, tables of contents, or footnotes that refer to each other. Transforms can do it, but you will need multiple passes or accumulated state, and the simplicity disappears.
- You are tempted to introduce XSLT only for its own sake into a stack with no XML. The learning curve and tooling cost rarely pay off.
- You need a site-wide layout around the transformed content. Combine with [Two Step View](../two-step-view/) rather than burying layout in the rules.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Output adapts naturally to arbitrarily structured input | The final page is not visible anywhere in the source |
| Each rule is small, local, and easy to test | Designers find rule sets hard to edit |
| New output formats are new rule sets, with no change to the input | Cross-element features need extra passes or state |
| Typed rule tables or schemas can guarantee every element is handled | XSLT, the classic engine, has a steep learning curve and verbose syntax |
| Avoids logic-heavy templates full of type checks | Deep recursion on very large documents needs care |

The central tension is visibility against adaptability. A template shows you the page, which is exactly what you want when the page has a fixed design. Transform View shows you the rules, which is exactly what you want when the input decides the shape. If you find yourself writing type-dispatch conditionals inside a template, the input is driving the output and you should switch to transforms. If you find yourself writing transforms whose output is one fixed page, switch back.

## Implementation notes

- **Make the fallback explicit.** Decide whether unknown node types should throw, render nothing, or render their children. In production, rendering children with a logged warning is often the kindest choice.
- **Escape in the leaf rules.** Text nodes and attribute values are the only places user text enters the output; escape there, once.
- **Validate links.** Rules that emit URLs should build them, as `productUrl` does, rather than copying arbitrary input into `href` attributes.
- **Prefer exhaustive typing.** A mapped type over a discriminated union, as in the example, turns a missing rule into a compile error.
- **Plan multi-pass needs early.** If you need a table of contents or footnotes, add a first pass that collects them into a context object passed to rules.
- **XSLT specifics.** With XSLT, `xsl:apply-templates` is the recursive "transform my children" call and `xsl:template match=` declares a rule. Browsers expose an `XSLTProcessor` API, though server-side processing is more common.

## Known uses

- XSLT, a W3C standard, was designed for exactly this: transforming XML documents by matching templates to elements. DocBook toolchains use XSLT stylesheets to produce HTML and print output from one source.
- Markdown processors in the unified ecosystem (remark and rehype) parse to syntax trees and render through per-node handlers.
- Rich-text editors and headless content systems commonly ship renderers that map each block or mark type to a component or HTML function; Portable Text from Sanity is one documented example.
- Pandoc converts between document formats by reading into an abstract document tree and writing with a format-specific writer per node type.

## Related patterns

- [Template View](../template-view/): the output-driven alternative; choose it for fixed layouts.
- [Two Step View](../two-step-view/): often built from two transforms, one producing a logical page and one producing HTML.
- [Visitor](../visitor/): a general object-oriented mechanism for per-node-type operations over a structure.
- [Interpreter](../interpreter/): walks a tree to evaluate a language rather than to render it.
- [Composite](../composite/): the usual structure of the input tree.
- [Model-View-Controller](../model-view-controller/): Transform View is one way to implement the view.
- [Pipes and Filters](../pipes-and-filters/): transforms chain naturally into pipelines of successive transformations.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, chapter 14, "Web Presentation Patterns". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Transform View", PoEAA catalog. <https://martinfowler.com/eaaCatalog/transformView.html>
- W3C, "XSL Transformations (XSLT) Version 3.0", W3C Recommendation, 2017. <https://www.w3.org/TR/xslt-30/>
- Michael Kay, *XSLT 2.0 and XPath 2.0 Programmer's Reference*, 4th edition, Wiley/Wrox, 2008.
- MDN Web Docs, "XSLTProcessor". <https://developer.mozilla.org/en-US/docs/Web/API/XSLTProcessor>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994 (Visitor and Interpreter).
- Pandoc, "Pandoc User's Guide". <https://pandoc.org/MANUAL.html>
- Wikipedia, "XSLT". <https://en.wikipedia.org/wiki/XSLT>
