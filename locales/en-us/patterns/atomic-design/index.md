---
title: Atomic Design
slug: atomic-design
category: user-interface
kind: pattern
summary: Build interfaces from a hierarchy of components (atoms, molecules, organisms, templates, and pages) so that a design system grows from small, reusable parts into complete screens.
aliases:
  - Atomic Web Design
tags:
  - design-systems
  - components
  - frontend
  - ui-architecture
related:
  - composite
  - compound-components
  - container-presentational-components
  - micro-frontends
  - provider
  - higher-order-component
---

# Atomic Design

## Summary

Atomic Design is a methodology for building interface design systems, introduced by Brad Frost in 2013. It borrows a chemistry metaphor: atoms (basic elements such as buttons and inputs) combine into molecules (a search field), molecules into organisms (a site header), organisms are arranged in templates (page layouts without real content), and templates become pages when real content is poured in. The levels give designers and developers a shared vocabulary and a direction for composition: small, generic parts at the bottom, specific screens at the top.

## Also known as

Atomic web design, the title of Frost's original 2013 article.

## Intent

Give a team a consistent way to decompose interfaces into reusable components, compose them back into screens, and talk about the result, so that the design system and the product stay in step and the same button is not reinvented in 14 slightly different shades.

## Problem

An online retailer has grown its web store over six years and four redesigns. A front-end audit finds 23 button styles, 9 different product card implementations (one per team that needed a product card), three search boxes with different keyboard behavior, and a checkout page that uses a font size that appears nowhere else. Designers deliver full-page mockups for each feature; developers slice each mockup into one-off markup. Nobody can say which card is "the" card, so the next team builds a tenth.

The cost shows up everywhere. A brand color change takes a sprint. Accessibility fixes to the search box get applied to one of the three. Designers and developers argue past each other because "the product tile", "the item card", and "ProductBox" are the same thing in three vocabularies. Page-by-page design produced a pile of pages, not a system.

What the team lacks is a model for how pieces relate: which parts are fundamental, which are combinations, and how the combinations become screens.

## Context and forces

- **Interfaces are built from repeating parts.** The same few elements appear in hundreds of places.
- **Pages are the wrong unit of design.** Responsive layouts, many screen sizes, and component frameworks make the fixed page a poor abstraction; screens are assembled, not drawn.
- **Consistency and autonomy pull against each other.** Teams want to ship without waiting for a central design group, but users want one coherent product.
- **Shared language reduces friction.** Designers, developers, and product managers need to name the same thing the same way.
- **Abstraction has a price.** Every generic component is harder to change than a local one, because every user of it is affected.
- **Context matters.** A component looks right or wrong only when you see it with real content in a real layout.

## Solution

Organize the interface as five levels, each built from the one below:

- **Atoms**: the smallest meaningful elements, such as a button, a text input, a label, a price, an icon. In code, these wrap native elements and apply design tokens (named values for color, spacing, typography). Underneath atoms sit the tokens themselves, which many design systems treat as a subatomic layer.
- **Molecules**: small groups of atoms that work together as a unit with one job, such as a search field (label, input, and button) or a quantity stepper.
- **Organisms**: larger, distinct sections of an interface composed of molecules and atoms, such as a site header, a product grid, or a checkout summary. Organisms are where components start to look like recognizable parts of a product.
- **Templates**: page-level layouts that place organisms into a structure, showing the content skeleton without final content. A template answers "what goes where" and is tested with representative content of realistic length.
- **Pages**: specific instances of templates with real content and real data. Pages are where you test whether the system holds up: long product names, missing images, empty search results.

Frost stresses that this is a mental model, not a linear process. You do not design every atom first and pages last; you move between levels, discovering atoms by looking at pages and testing atoms by seeing them in pages. The participants are the levels themselves, the design tokens beneath them, and a pattern library (a living catalog, such as Storybook or Pattern Lab) where each component can be viewed and tested in isolation.

Atomic Design is a classification and composition discipline for a design system, not a code-level design pattern. Structurally, components containing components is the [Composite](../composite/) pattern; Atomic Design adds a vocabulary and rules about which level may contain which. It also differs from [Container-Presentational Components](../container-presentational-components/), which splits components by responsibility (data versus display) rather than by size; the two combine well, with pages acting as containers and everything below as presentational.

## Structure

```mermaid
flowchart BT
    Tokens["Design tokens: color, space, type"] --> Atoms
    Atoms["Atoms: Button, TextInput, Price, Thumbnail"] --> Molecules
    Molecules["Molecules: SearchField, ProductCard"] --> Organisms
    Organisms["Organisms: SiteHeader, ProductGrid"] --> Templates
    Templates["Templates: CatalogTemplate (layout slots)"] --> Pages
    Pages["Pages: CatalogPage (real data)"]
```

Each level depends only on levels below it. Tokens feed atoms; atoms know nothing about the molecules that use them. Templates define slots and accept organisms; pages fetch data and fill templates. A change to a token or atom ripples upward through every component built from it, which is the point: one fix, applied everywhere.

## Example

The retailer's catalog in React and TypeScript, one level at a time. Styling lives in CSS that reads the tokens as custom properties; only the structure is shown here.

```tsx
// tokens.ts: the subatomic layer
export const tokens = {
  color: { brand: "#0b5fff", danger: "#c62828", text: "#1a1a1a" },
  space: { xs: "4px", sm: "8px", md: "16px", lg: "24px" },
  radius: { sm: "4px", md: "8px" },
} as const;

// atoms.tsx
import type { ComponentPropsWithoutRef, ReactNode } from "react";

type ButtonProps = ComponentPropsWithoutRef<"button"> & { variant?: "primary" | "secondary" };

export function Button({ variant = "primary", className = "", ...rest }: ButtonProps) {
  return <button className={`btn btn--${variant} ${className}`} {...rest} />;
}

export function TextInput(props: ComponentPropsWithoutRef<"input">) {
  return <input className="text-input" {...props} />;
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function Price({ cents, compareAtCents }: { cents: number; compareAtCents?: number }) {
  return (
    <span className="price">
      {usd.format(cents / 100)}
      {compareAtCents !== undefined && compareAtCents > cents && (
        <s className="price__was">{usd.format(compareAtCents / 100)}</s>
      )}
    </span>
  );
}

export function Thumbnail({ src, alt }: { src?: string; alt: string }) {
  return src ? <img className="thumb" src={src} alt={alt} loading="lazy" /> : <div className="thumb thumb--empty" />;
}

export function Heading({ level, children }: { level: 2 | 3; children: ReactNode }) {
  const Tag = level === 2 ? "h2" : "h3";
  return <Tag className={`heading heading--${level}`}>{children}</Tag>;
}
```

Molecules combine atoms around one job. They own small bits of interaction state, but no data fetching.

```tsx
// molecules.tsx
import { useId, useState, type FormEvent } from "react";
import { Button, Heading, Price, TextInput, Thumbnail } from "./atoms";

export function SearchField({ onSearch, initial = "" }: { onSearch: (q: string) => void; initial?: string }) {
  const [query, setQuery] = useState(initial);
  const id = useId();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSearch(query.trim());
  };
  return (
    <form role="search" className="search-field" onSubmit={submit}>
      <label htmlFor={id}>Search products</label>
      <TextInput id={id} type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      <Button type="submit">Search</Button>
    </form>
  );
}

export interface ProductSummary {
  sku: string;
  name: string;
  imageUrl?: string;
  priceCents: number;
  compareAtCents?: number;
  inStock: boolean;
}

export function ProductCard({ product, onAdd }: { product: ProductSummary; onAdd: (sku: string) => void }) {
  return (
    <article className="product-card">
      <Thumbnail src={product.imageUrl} alt={product.name} />
      <Heading level={3}>{product.name}</Heading>
      <Price cents={product.priceCents} compareAtCents={product.compareAtCents} />
      <Button disabled={!product.inStock} onClick={() => onAdd(product.sku)}>
        {product.inStock ? "Add to cart" : "Out of stock"}
      </Button>
    </article>
  );
}
```

Organisms assemble molecules into recognizable sections; the template defines layout slots; the page connects real data. Only the page knows where data comes from.

```tsx
// organisms.tsx
import type { ReactNode } from "react";
import { Heading } from "./atoms";
import { ProductCard, SearchField, type ProductSummary } from "./molecules";

export function SiteHeader({ cartCount, onSearch }: { cartCount: number; onSearch: (q: string) => void }) {
  return (
    <header className="site-header">
      <a href="/" className="site-header__logo">Northwind Outfitters</a>
      <SearchField onSearch={onSearch} />
      <a href="/cart" aria-label={`Cart, ${cartCount} items`}>Cart ({cartCount})</a>
    </header>
  );
}

export function ProductGrid({ title, products, onAdd }: {
  title: string;
  products: readonly ProductSummary[];
  onAdd: (sku: string) => void;
}) {
  return (
    <section className="product-grid" aria-label={title}>
      <Heading level={2}>{title}</Heading>
      {products.length === 0 ? (
        <p>No products match your search.</p>
      ) : (
        <ul>
          {products.map((p) => (
            <li key={p.sku}><ProductCard product={p} onAdd={onAdd} /></li>
          ))}
        </ul>
      )}
    </section>
  );
}

// templates.tsx
export function CatalogTemplate({ header, sidebar, main }: { header: ReactNode; sidebar: ReactNode; main: ReactNode }) {
  return (
    <div className="catalog-layout">
      <div className="catalog-layout__header">{header}</div>
      <aside className="catalog-layout__sidebar">{sidebar}</aside>
      <main className="catalog-layout__main">{main}</main>
    </div>
  );
}

// pages/CatalogPage.tsx
import { useEffect, useState } from "react";

declare function fetchProducts(query: string): Promise<ProductSummary[]>;
declare function addToCart(sku: string): Promise<number>; // resolves the new cart count
declare function CategoryFilters(): ReactNode;

export function CatalogPage() {
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    let current = true;
    fetchProducts(query).then((result) => { if (current) setProducts(result); });
    return () => { current = false; };
  }, [query]);

  const add = (sku: string) => void addToCart(sku).then(setCartCount);

  return (
    <CatalogTemplate
      header={<SiteHeader cartCount={cartCount} onSearch={setQuery} />}
      sidebar={<CategoryFilters />}
      main={<ProductGrid title={query ? `Results for "${query}"` : "All products"} products={products} onAdd={add} />}
    />
  );
}
```

Each component appears in the pattern library with representative states: the `ProductCard` with a 90-character name, without an image, on sale, and out of stock. The checkout team that needs a product card now has one to reuse, and the brand color lives in one token.

## When to use

- You are building or rescuing a design system shared by several teams or products.
- Designers and developers need a shared vocabulary for interface parts.
- The same interface elements recur across many screens, and inconsistency is a visible problem.
- You work in a component framework (React, Vue, Angular, Svelte, Web Components) where composition is the natural unit.
- You maintain a pattern library and want a consistent way to organize it.

## When to not use

- A small app or prototype with a handful of screens and one developer. The taxonomy costs more than it saves.
- When the team would spend more time debating "is this a molecule or an organism?" than building. Use plainer categories (primitives, components, layouts) instead.
- When components are genuinely one-off and domain-specific. Forcing them into reusable levels creates premature abstractions nobody else uses.
- As a code folder structure that every team must follow literally. The levels describe relationships; directories named `atoms/` and `molecules/` can become friction when components move between levels.
- When independent teams must ship on independent schedules with separate stacks. Shared atoms help, but enforce consistency through tokens and guidelines, as in [Micro-Frontends](../micro-frontends/), rather than one shared component tree.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Shared vocabulary for designers and developers | Level boundaries are fuzzy, and classification debates waste time |
| Consistency: one fix in an atom applies everywhere | Changes to low-level components have wide blast radius |
| Encourages reuse and discourages duplicate components | Over-abstraction: generic components with too many props |
| Pattern library makes components testable in isolation | Requires ongoing ownership and governance of the system |
| Templates and pages test components with realistic content | The chemistry metaphor can confuse newcomers and stakeholders |

The central tension is between reuse and fit. The more generic and lower-level a component is, the more places can use it, and the harder it is to change without breaking someone. Atomic Design pushes you to find the reusable core, which is right for buttons and inputs and often wrong for a feature-specific panel. Treat the levels as a thinking tool, keep genuinely specific components local until a second use appears, and let tokens and a few well-tested atoms carry most of the consistency.

## Implementation notes

- **Start with an interface inventory.** Screenshot every button, input, and card in the product and group them. The duplicates you find are your first atoms and molecules.
- **Tokens first.** Color, spacing, typography, radius, and motion values as named tokens, published in a format every platform can consume. The Design Tokens Community Group works on a standard format.
- **Atoms wrap native elements.** Pass through native props (as `ComponentPropsWithoutRef<"button">` does) so accessibility attributes and event handlers work without special cases.
- **Keep data out of lower levels.** Atoms, molecules, and organisms take props; pages fetch. This keeps components previewable and testable.
- **Document states, not only defaults.** Long text, empty, loading, error, disabled, right-to-left, and dark mode.
- **Use composition over configuration.** When a molecule grows a dozen boolean props, split it, or expose slots in the style of [Compound Components](../compound-components/).
- **Version and govern.** Publish the library as a versioned package, write a changelog, and decide who reviews new components.
- **Test at the right level.** Visual regression and accessibility checks in the pattern library for atoms and molecules; integration tests for pages.

## Known uses

- Pattern Lab, an open-source pattern library tool maintained by Brad Frost, Dave Olsen, and Brian Muenzenmeyer, is built around the atomic levels.
- Storybook is widely used to catalog components by atomic level, and Frost has written about pairing the two.
- Many public design systems organize their components in layers that mirror atoms, molecules, and organisms, even when they use different names (for example primitives, components, and patterns).

## Related patterns

- [Composite](../composite/): the structural pattern underneath, where components contain components; Atomic Design adds levels and naming.
- [Compound Components](../compound-components/): a technique for building flexible molecules and organisms from cooperating parts.
- [Container-Presentational Components](../container-presentational-components/): splits by responsibility; pages act as containers, lower levels as presentational components.
- [Provider](../provider/): supplies theme tokens and shared context to every level without threading props.
- [Higher-Order Component](../higher-order-component/): an older way to add behavior to components across levels, now often replaced by hooks.
- [Micro-Frontends](../micro-frontends/): independently deployed frontends that can share atoms and tokens while owning their organisms and pages.

## References and further reading

- Brad Frost, *Atomic Design*, self-published, 2016. Free to read online. <https://atomicdesign.bradfrost.com/>
- Brad Frost, "Atomic Design Methodology", chapter 2 of *Atomic Design*. <https://atomicdesign.bradfrost.com/chapter-2/>
- Brad Frost, "Atomic Web Design", bradfrost.com, 2013. The original article. <https://bradfrost.com/blog/post/atomic-web-design/>
- Brad Frost, "Atomic Design and Storybook", bradfrost.com. <https://bradfrost.com/blog/post/atomic-design-and-storybook/>
- Alla Kholmatova, *Design Systems: A practical guide to creating design languages for digital products*, Smashing Magazine, 2017. <https://www.smashingmagazine.com/design-systems-book/>
- Pattern Lab documentation. <https://patternlab.io/>
- Design Tokens Community Group, W3C. <https://www.designtokens.org/>
- Storybook documentation. <https://storybook.js.org/>
- Wikipedia, "Design system". <https://en.wikipedia.org/wiki/Design_system>
