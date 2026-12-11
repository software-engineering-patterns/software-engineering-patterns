---
title: Islands Architecture
slug: islands-architecture
category: user-interface
kind: pattern
summary: Render a page as static HTML on the server and hydrate only the small interactive regions, each as an independent island, instead of booting a JavaScript application for the whole page.
aliases:
  - Component Islands
  - Partial Hydration
tags:
  - rendering
  - hydration
  - web-performance
  - javascript
related:
  - server-side-rendering
  - static-site-generation
  - progressive-enhancement
  - micro-frontends
  - lazy-load
  - app-shell
---

# Islands Architecture

## Summary

Islands architecture treats a web page as a sea of static, server-rendered HTML with a few islands of interactivity. Each island is a self-contained component that ships its own JavaScript and hydrates on its own, on its own schedule. Everything else on the page stays as plain HTML that costs the browser nothing to run.

## Also known as

Component Islands, the term Katie Sylor-Miller of Etsy coined in 2019. Partial Hydration and Selective Hydration describe the core technique: hydrating parts of the page instead of all of it.

## Intent

Deliver content-heavy pages with the speed of static HTML while keeping rich interactivity where it is needed, by making JavaScript cost proportional to the interactive parts of the page instead of to the page as a whole.

## Problem

Imagine a product page for an outdoor-gear store. It has a header, breadcrumbs, a long description, specifications, a photo gallery, a size picker with an "Add to cart" button, customer reviews, and a footer. Perhaps 10 percent of it reacts to user input.

The team built it with a typical [Server-Side Rendering](../server-side-rendering/) setup for a component framework. The server renders the full page to HTML, which arrives quickly. Then the browser downloads the JavaScript for every component on the page, including the description and footer, and [hydrates](https://en.wikipedia.org/wiki/Hydration_(web_development)) the whole tree: it re-runs every component to attach event handlers and rebuild in-memory state. On a mid-range phone, that takes several seconds. During that time the "Add to cart" button is visible and dead, and taps are lost or delayed. Interaction to Next Paint, one of the Core Web Vitals, looks terrible.

The problem is structural. Hydration in the classic model is all-or-nothing: one root, one bundle, one pass. The static parts of the page pay the same JavaScript tax as the interactive ones.

## Context and forces

- **Most content is static.** Articles, product descriptions, docs, and marketing pages are mostly text and images that never change after rendering.
- **Interactivity is still essential.** Carts, search boxes, carousels, and comment forms need real client-side code.
- **JavaScript is the most expensive byte.** It must be downloaded, parsed, compiled, and executed on the main thread, and phones are much slower at that than laptops.
- **Developers like components.** Teams want to author the whole page in one component model, with shared layouts and props, rather than switching to hand-written scripts.
- **Not every island is urgent.** A cart button matters immediately; a reviews carousel far below the fold can wait until it scrolls into view.
- **Islands are isolated.** If islands share a lot of client state, the architecture fights you.

## Solution

Render the whole page on the server (at request time or build time) to HTML. While rendering, mark each interactive component as an island: emit its server-rendered HTML together with a placeholder that records which component it is, its serialized props, and when it should hydrate. Ship a tiny loader script that finds the placeholders and, for each one, loads only that component's code and hydrates only that subtree.

The participants are:

- **Static shell.** The server-rendered HTML for the page, including the initial HTML of each island. It ships no JavaScript of its own.
- **Island.** An interactive component with its own entry module and serialized props. It hydrates independently of other islands.
- **Island marker.** An element or attribute set in the HTML that names the component, carries its props, and declares the hydration strategy.
- **Island loader.** A small client script that discovers markers and schedules hydration: immediately, when the browser is idle, when the island becomes visible, or when a media query matches.
- **Renderer.** The server-side code (often a framework such as Astro or Fresh) that renders components and emits markers.

Jason Miller, who popularized the term in 2020, contrasts this with progressive hydration of a single application: islands are separate roots, so one slow or broken island cannot block another, and static content never becomes part of any JavaScript tree.

## Structure

```mermaid
flowchart LR
    subgraph Server
        Page[Page template] --> Renderer
        Renderer --> HTML[HTML with island markers]
    end
    HTML --> Browser
    subgraph Browser
        Static[Static HTML: header, text, footer]
        I1[Island: AddToCart, hydrate on load]
        I2[Island: Reviews, hydrate when visible]
        Loader[Island loader]
    end
    Loader -->|"import('/islands/add-to-cart.js')"| I1
    Loader -->|"IntersectionObserver, then import"| I2
```

The server produces complete HTML, so the page is readable before any script runs. The loader scans for markers, and for each island it applies the declared strategy. The "Add to cart" island loads right away. The reviews island waits for an [IntersectionObserver](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API) callback, so its code is never downloaded if the shopper leaves before scrolling. The header, description, and footer are never hydrated at all.

## Example

Frameworks such as Astro implement islands for you, but the mechanism is small enough to show directly. First, a server-side helper renders an island marker around the component's server HTML. Props are serialized as JSON in an attribute and escaped.

```typescript
// server/islands.ts
export type HydrationStrategy = "load" | "idle" | "visible";

const escapeAttribute = (value: string): string =>
  value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

export function island<P extends object>(
  name: string,
  props: P,
  serverHtml: string,
  strategy: HydrationStrategy = "load",
): string {
  return `<div data-island="${name}" data-strategy="${strategy}" data-props="${escapeAttribute(
    JSON.stringify(props),
  )}">${serverHtml}</div>`;
}

// server/product-page.ts
import { island } from "./islands.js";
import { renderAddToCart } from "../islands/add-to-cart.js";
import { renderReviews } from "../islands/reviews.js";

interface Product {
  sku: string;
  name: string;
  descriptionHtml: string;
  sizes: string[];
  reviewCount: number;
}

export function renderProductPage(product: Product): string {
  const cartProps = { sku: product.sku, sizes: product.sizes };
  const reviewProps = { sku: product.sku, total: product.reviewCount };
  return `<!doctype html>
<html lang="en">
<head><title>${product.name}</title><script type="module" src="/islands/loader.js"></script></head>
<body>
  <h1>${product.name}</h1>
  <article>${product.descriptionHtml}</article>
  ${island("add-to-cart", cartProps, renderAddToCart(cartProps), "load")}
  ${island("reviews", reviewProps, renderReviews(reviewProps), "visible")}
</body>
</html>`;
}
```

Each island module exports a server renderer that produces plain HTML, and a `hydrate` function that brings that same HTML to life in the browser. The server HTML is useful even if hydration never happens: here, it is a real form that posts to the cart endpoint.

```typescript
// islands/add-to-cart.ts
export interface AddToCartProps { sku: string; sizes: string[] }

export function renderAddToCart({ sku, sizes }: AddToCartProps): string {
  const options = sizes.map((s) => `<option value="${s}">${s}</option>`).join("");
  return `<form method="post" action="/cart">
    <input type="hidden" name="sku" value="${sku}">
    <select name="size">${options}</select>
    <button type="submit">Add to cart</button>
    <output aria-live="polite"></output>
  </form>`;
}

export function hydrate(root: HTMLElement, props: AddToCartProps): void {
  const form = root.querySelector("form")!;
  const status = root.querySelector("output")!;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const size = new FormData(form).get("size");
    const response = await fetch("/api/cart/items", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sku: props.sku, size, quantity: 1 }),
    });
    status.textContent = response.ok ? "Added to your cart." : "Could not add the item. Please try again.";
  });
}
```

The loader is the only script every page includes. It maps island names to dynamically imported modules, so each island's code is a separate chunk.

```typescript
// islands/loader.ts
type IslandModule = { hydrate: (root: HTMLElement, props: unknown) => void };

const registry: Record<string, () => Promise<IslandModule>> = {
  "add-to-cart": () => import("./add-to-cart.js") as Promise<IslandModule>,
  reviews: () => import("./reviews.js") as Promise<IslandModule>,
};

async function hydrateIsland(root: HTMLElement): Promise<void> {
  const name = root.dataset.island ?? "";
  const load = registry[name];
  if (!load) return console.warn(`Unknown island "${name}"`);
  try {
    const module = await load();
    module.hydrate(root, JSON.parse(root.dataset.props ?? "{}"));
  } catch (error) {
    console.error(`Island "${name}" failed to hydrate; server HTML stays in place`, error);
  }
}

function schedule(root: HTMLElement): void {
  switch (root.dataset.strategy) {
    case "idle":
      if ("requestIdleCallback" in window) requestIdleCallback(() => void hydrateIsland(root));
      else setTimeout(() => void hydrateIsland(root), 200);
      break;
    case "visible": {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          void hydrateIsland(root);
        }
      }, { rootMargin: "200px" });
      observer.observe(root);
      break;
    }
    default:
      void hydrateIsland(root);
  }
}

document.querySelectorAll<HTMLElement>("[data-island]").forEach(schedule);
```

On this page, the browser downloads the loader and the cart island immediately, the reviews island only if the shopper scrolls near it, and nothing at all for the heading and description. A failure in one island leaves the server HTML in place and does not affect the other.

## When to use

- Content-heavy sites: publishing, documentation, marketing, e-commerce product and category pages, blogs.
- Pages where interactive regions are small, few, and mostly independent of each other.
- Audiences on slow phones or networks, where JavaScript execution time dominates responsiveness.
- You want a component authoring model without paying for client-side rendering of the whole page.
- Search engine visibility and fast first paint matter as much as interactivity.

## When to not use

- Highly interactive applications such as editors, dashboards, chat, or design tools, where most of the screen is stateful. A [Single-page application](https://en.wikipedia.org/wiki/Single-page_application) or full SSR with hydration fits better.
- Islands need to share a lot of state, such as a filter panel that rewrites a results grid on every keystroke. Coordinating many islands costs more than one root.
- Client-side navigation with persistent state across pages is a core requirement (for example a music player that keeps playing). Islands pages are usually multi-page applications.
- Your team is committed to a framework whose server renderer cannot emit independent roots, and switching costs exceed the performance gain.

## Trade-offs

| Pros | Cons |
| --- | --- |
| JavaScript cost scales with interactivity, not page size | Sharing state between islands needs explicit plumbing (events, stores, URLs) |
| Fast first paint and early interactivity for the parts that matter | Full-page navigations by default; app-like transitions take extra work |
| Static content works without JavaScript and is fully indexable | Deciding island boundaries and strategies is a design task in its own right |
| Islands fail independently | Each island repeats some framework runtime unless the bundler shares it |
| Lazy strategies avoid loading code the user never needs | Less mature tooling and fewer examples than SPA frameworks |

The central tension is between page-level performance and application-level cohesion. One hydrated tree makes cross-component state, transitions, and routing easy, and charges for it on every page view. Islands make each page cheap, and push the cost of coordination onto you whenever two interactive parts need to talk. Pick islands when the page is mostly a document; pick a single application when the page is mostly an app.

## Implementation notes

- **Make server HTML meaningful.** Render real forms and links inside islands so they work before hydration. This is [Progressive Enhancement](../progressive-enhancement/) applied per component.
- **Escape serialized props.** Props travel through HTML attributes or inline JSON; escape them, and never serialize secrets.
- **Pick strategies on purpose.** Hydrate above-the-fold controls on load, below-the-fold widgets on visibility, and analytics-like extras on idle.
- **Share state through the platform.** Custom DOM events, the URL, or a tiny shared signal store work across islands. If islands need constant two-way synchronization, merge them into one island.
- **Watch for hydration mismatches.** Server and client must render the same markup for the same props; dates, random IDs, and locale formatting are common culprits.
- **Server islands invert the idea.** Some frameworks also let a mostly static page defer a small personalized region to a later server request, which pairs islands with [Static Site Generation](../static-site-generation/) and caching.

## Known uses

- Astro builds pages as static HTML by default and hydrates components marked with `client:load`, `client:idle`, `client:visible`, or `client:media` directives.
- Fresh, a Deno web framework, renders on the server and ships JavaScript only for components placed in its islands directory.
- Etsy's front-end architecture work is where Katie Sylor-Miller first used the term "component islands", as credited by Jason Miller.
- Eleventy offers an `is-land` web component for island-style hydration on static sites.

## Related patterns

- [Server-Side Rendering](../server-side-rendering/): produces the HTML; classic SSR hydrates all of it, islands hydrate only parts.
- [Static Site Generation](../static-site-generation/): islands work well on pages rendered at build time.
- [Progressive Enhancement](../progressive-enhancement/): the principle islands apply at component granularity.
- [Micro-Frontends](../micro-frontends/): also composes independent parts of a page, but to give teams autonomy rather than to save JavaScript.
- [Lazy Load](../lazy-load/): the deferral idea behind visible and idle hydration strategies.
- [App Shell](../app-shell/): the opposite emphasis, caching a JavaScript shell for app-like navigation.

## References and further reading

- Jason Miller, "Islands Architecture", jasonformat.com, 2020. <https://jasonformat.com/islands-architecture/>
- Lydia Hallie and Addy Osmani, "Islands Architecture", in *Learning Patterns*, patterns.dev.
- Jason Miller and Addy Osmani, "Rendering on the Web", web.dev. <https://web.dev/articles/rendering-on-the-web>
- Astro documentation, "Islands architecture". <https://docs.astro.build/en/concepts/islands/>
- Astro documentation, "Template directives reference". <https://docs.astro.build/en/reference/directives-reference/>
- Fresh documentation. <https://fresh.deno.dev/>
- web.dev, "Interaction to Next Paint (INP)". <https://web.dev/articles/inp>
- Wikipedia, "Hydration (web development)". <https://en.wikipedia.org/wiki/Hydration_(web_development)>
