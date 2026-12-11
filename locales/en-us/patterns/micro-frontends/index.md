---
title: Micro-Frontends
slug: micro-frontends
category: user-interface
kind: pattern
summary: Split a web front end into independently built and deployed applications, each owned end to end by one team, and compose them into a single experience in the browser or on the server.
aliases:
  - Micro Frontends
  - Microfrontends
tags:
  - frontend-architecture
  - team-topology
  - independent-deployment
  - composition
related:
  - microservice-architecture
  - backends-for-frontends
  - app-shell
  - conways-law
  - stream-aligned-team
  - strangler-fig-application
  - modular-monolith
  - server-side-rendering
---

# Micro-Frontends

## Summary

Micro-frontends apply the idea behind microservices to the user interface. Instead of one large front-end codebase that every team edits, you split the interface along business lines into smaller applications that are built, tested, and deployed independently, then compose them into what the user sees as one product. Each team owns a slice of the product from the database to the pixels.

## Also known as

Micro Frontends, Microfrontends. Some teams describe a specific flavor, such as "vertical slices" or "frontend integration via web components", but those are implementation choices within the same pattern.

## Intent

Let several autonomous teams ship parts of one web product on their own schedules, with their own technical decisions, without a shared front-end release train becoming the bottleneck.

## Problem

Picture an online retailer with five product teams: search, product detail, checkout, account, and recommendations. On the back end they already run separate services. On the front end they share one [single-page application](https://en.wikipedia.org/wiki/Single-page_application) with one repository, one build, one dependency tree, and one deployment pipeline.

Every release now needs the whole front end to be green. The checkout team cannot ship a fix to a payment form until the search team finishes a half-merged refactor. Upgrading the UI framework requires a coordinated effort across all five teams. The bundle grows every quarter because nobody feels responsible for the whole. Ownership of shared folders such as `components/` and `utils/` is blurry, so everyone edits them and nobody dares delete anything.

The back-end split gave teams autonomy, and the front end quietly took it away again. You have a [Distributed Monolith](../distributed-monolith/) in reverse: independent services sitting behind a single deployable interface.

## Context and forces

- **Team autonomy versus product coherence.** Teams want to choose, build, and ship freely. Users want one consistent product with one look, one navigation, and one login.
- **Organizational shape leaks into software.** [Conway's law](https://en.wikipedia.org/wiki/Conway%27s_law) says the system will mirror the communication structure. A single front end owned by everyone tends to be owned by no one.
- **Independent deployment has a runtime cost.** Every separately built bundle may carry its own copy of a framework, its own styles, and its own data fetching.
- **Shared things still need sharing.** Design tokens, authentication, analytics, and routing cut across every team.
- **Integration can happen at build time, on the server, at the edge, or in the browser.** Each point has different latency, caching, and coupling characteristics.
- **Migration is rarely green-field.** Most teams adopt the pattern to escape an existing monolith, so the approach has to coexist with legacy code for a long time.

## Solution

Decompose the user interface by business capability, not by technical layer. Each micro-frontend is a self-contained application that renders one part of the product (a page, a region of a page, or a widget) and is owned by one team, ideally the same team that owns the back-end services behind it. A thin container, often called the shell or host, composes them at run time.

The participants are:

- **Container (shell).** Owns the page frame, top-level routing, authentication, and the decision of which micro-frontend appears where. It should contain as little business logic as possible.
- **Micro-frontends.** Independently built and deployed bundles, each exposing a small, stable lifecycle contract (typically `mount` and `unmount`, or a custom element).
- **Manifest or registry.** A runtime lookup from micro-frontend name to the URL of its current build, so a team can deploy without redeploying the container.
- **Communication channel.** A deliberately narrow way for micro-frontends to talk: URL changes, DOM custom events, or a tiny publish-subscribe bus. Shared mutable state is avoided.
- **Shared design system.** A versioned library of tokens and components that gives the product a consistent look without coupling deployments.

The crucial rule from Cam Jackson's write-up on martinfowler.com is that teams integrate at run time through explicit contracts, not by importing each other's source code at build time. Build-time integration through npm packages gives you modular code but brings back the lockstep release.

## Structure

```mermaid
flowchart TB
    Browser[Browser] --> Shell[Container shell]
    Shell --> Manifest[(Manifest: name to bundle URL)]
    Shell -->|"/search"| Search[Search micro-frontend]
    Shell -->|"/product/:id"| Product[Product micro-frontend]
    Shell -->|"/checkout"| Checkout[Checkout micro-frontend]
    Search --> SearchAPI[Search service]
    Product --> CatalogAPI[Catalog service]
    Checkout --> OrdersAPI[Orders service]
    Search -. custom events .-> Shell
    Checkout -. custom events .-> Shell
```

The browser loads the shell, which fetches a manifest listing the current bundle URL for each micro-frontend. On navigation, the shell decides which micro-frontend owns the route, loads its bundle if needed, and calls its `mount` function with a DOM element and a small context object. Each micro-frontend talks to its own back end, often through a [Backends for Frontends](../backends-for-frontends/) layer, and announces cross-cutting facts (such as "an item was added to the cart") through custom events that the shell or other micro-frontends can listen for.

## Example

The contract is the most important artifact, so start there. Every micro-frontend's entry module exports a `mount` function that returns an `unmount` function.

```typescript
// contract.ts, published as a tiny versioned package shared by all teams
export interface MountContext {
  basePath: string;                 // the route prefix this app owns
  locale: string;
  getAccessToken: () => Promise<string>;
  navigate: (path: string) => void; // ask the shell to change routes
}

export type Unmount = () => void;

export interface MicroFrontendModule {
  mount(element: HTMLElement, context: MountContext): Unmount | Promise<Unmount>;
}

export interface CartItemAddedDetail {
  sku: string;
  quantity: number;
}

declare global {
  interface WindowEventMap {
    "cart:item-added": CustomEvent<CartItemAddedDetail>;
  }
}
```

The shell reads a manifest at startup, maps routes to micro-frontends, and loads bundles with native dynamic `import()`, so each team can deploy a new bundle and update the manifest without touching the shell.

```typescript
// shell.ts
import type { MicroFrontendModule, MountContext, Unmount } from "@shop/mfe-contract";

interface ManifestEntry {
  name: string;
  routePrefix: string;
  entryUrl: string; // for example https://cdn.example.com/checkout/2024-06-12.3/entry.js
}

class MicroFrontendHost {
  private current?: { name: string; unmount: Unmount };
  private readonly cache = new Map<string, Promise<MicroFrontendModule>>();

  constructor(
    private readonly outlet: HTMLElement,
    private readonly manifest: ManifestEntry[],
    private readonly baseContext: Omit<MountContext, "basePath">,
  ) {}

  async show(pathname: string): Promise<void> {
    const entry = this.manifest
      .filter((e) => pathname.startsWith(e.routePrefix))
      .sort((a, b) => b.routePrefix.length - a.routePrefix.length)[0];

    if (!entry) {
      this.outlet.textContent = "Page not found";
      return;
    }
    if (this.current?.name === entry.name) return; // the app handles its own sub-routes

    this.current?.unmount();
    this.current = undefined;
    this.outlet.replaceChildren();

    try {
      const module = await this.load(entry);
      const unmount = await module.mount(this.outlet, {
        ...this.baseContext,
        basePath: entry.routePrefix,
      });
      this.current = { name: entry.name, unmount };
    } catch (error) {
      console.error(`Failed to load micro-frontend "${entry.name}"`, error);
      this.outlet.textContent = "This part of the store is temporarily unavailable.";
    }
  }

  private load(entry: ManifestEntry): Promise<MicroFrontendModule> {
    let pending = this.cache.get(entry.name);
    if (!pending) {
      pending = import(/* webpackIgnore: true */ entry.entryUrl) as Promise<MicroFrontendModule>;
      this.cache.set(entry.name, pending);
    }
    return pending;
  }
}

async function startShell(): Promise<void> {
  const manifest = (await (await fetch("/mfe-manifest.json")).json()) as ManifestEntry[];
  const outlet = document.querySelector<HTMLElement>("#app")!;
  const badge = document.querySelector<HTMLElement>("#cart-count")!;

  const host = new MicroFrontendHost(outlet, manifest, {
    locale: navigator.language,
    getAccessToken: () => fetch("/auth/token").then((r) => r.text()),
    navigate: (path) => {
      history.pushState(null, "", path);
      void host.show(path);
    },
  });

  window.addEventListener("popstate", () => void host.show(location.pathname));
  window.addEventListener("cart:item-added", (event) => {
    badge.textContent = String(Number(badge.textContent ?? "0") + event.detail.quantity);
  });

  await host.show(location.pathname);
}

void startShell();
```

A team's micro-frontend implements the contract. It can use any framework internally; this one uses plain DOM code to keep the example short.

```typescript
// product-detail/entry.ts, built and deployed by the product team
import type { MicroFrontendModule, CartItemAddedDetail } from "@shop/mfe-contract";

interface Product { sku: string; name: string; priceCents: number }

export const mount: MicroFrontendModule["mount"] = async (element, context) => {
  const sku = location.pathname.slice(context.basePath.length).replace(/^\//, "");
  const token = await context.getAccessToken();
  const response = await fetch(`/api/catalog/products/${encodeURIComponent(sku)}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const product = (await response.json()) as Product;

  const price = new Intl.NumberFormat(context.locale, { style: "currency", currency: "USD" })
    .format(product.priceCents / 100);

  const section = document.createElement("section");
  section.innerHTML = `<h1></h1><p class="price"></p><button type="button">Add to cart</button>`;
  section.querySelector("h1")!.textContent = product.name;
  section.querySelector(".price")!.textContent = price;

  const onAdd = () => {
    const detail: CartItemAddedDetail = { sku: product.sku, quantity: 1 };
    window.dispatchEvent(new CustomEvent("cart:item-added", { detail }));
  };
  section.querySelector("button")!.addEventListener("click", onAdd);
  element.append(section);

  return () => {
    section.querySelector("button")?.removeEventListener("click", onAdd);
    section.remove();
  };
};
```

Notice what is shared and what is not. Teams share a type-only contract package and a DOM event name. They do not share a store, a router instance, or each other's components. The shell catches a failed load and degrades that region instead of the whole page, which is the front-end version of a [Bulkhead](../bulkhead/).

## When to use

- Several teams (roughly three or more) work on one web product and keep blocking each other's releases.
- Your back end is already split by business capability and you want front-end ownership to follow the same lines.
- You are migrating a legacy front end gradually and need old and new code to coexist on the same pages for months or years.
- Different areas of the product have genuinely different change rates, risk profiles, or performance needs.
- You can invest in a platform effort: a shell, a manifest, a design system, and observability across bundles.

## When to not use

- One or two teams own the whole front end. A well-structured single application with clear module boundaries is simpler and faster.
- The product is small, or the "areas" you would split are tightly interwoven on every screen.
- Performance budgets are strict and you cannot afford duplicated framework runtimes or extra network round trips.
- You want it mainly to let each team pick a different framework. Technology freedom is a side effect, not a goal; unchecked, it produces an inconsistent product and a hard-to-staff codebase.
- Nobody will own the shell, design system, and integration testing. Without that platform work, micro-frontends become a fragmented user experience.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Teams deploy independently and roll back only their own slice | Larger total payload when bundles duplicate dependencies |
| Smaller, more focused codebases that are easier to understand | Operational complexity: manifests, versioning, multiple pipelines |
| Ownership aligns with business capabilities and back-end services | Visual and behavioral inconsistency unless a design system is enforced |
| Incremental migration away from a legacy front end | Cross-cutting concerns (auth, analytics, routing) need explicit design |
| Failures can be isolated to one region of the page | End-to-end testing and local development of the whole product are harder |

The central tension is between team autonomy and product coherence. Every degree of freedom you give a team (its own framework, its own release cadence, its own state) is a degree of consistency you have to recover somewhere else, usually through a shared design system, a strict contract, and a platform team. Micro-frontends pay off when coordination between teams is your biggest cost. When coordination is cheap, the pattern adds cost without removing any.

## Implementation notes

- **Choose an integration point.** Server-side composition (for example [Edge Side Includes](https://en.wikipedia.org/wiki/Edge_Side_Includes) or a composition service) gives fast first paint and works with [Server-Side Rendering](../server-side-rendering/). Run-time composition in the browser, as in the example, is the most flexible. Build-time composition through packages is the easiest, and it gives up independent deployment.
- **Use custom elements as a neutral boundary.** [Web Components](https://en.wikipedia.org/wiki/Web_Components) let a team ship a `<product-reviews>` element that any shell can place, regardless of framework.
- **Share runtimes deliberately.** Tools such as webpack Module Federation can share a single copy of a framework among bundles. Shared runtimes reduce payload and also reintroduce version coupling, so pin carefully.
- **Isolate styles.** Prefix class names, use CSS Modules, or render into a shadow root so one team's CSS cannot restyle another's.
- **Keep communication thin.** Prefer the URL and DOM events. If you find yourself building a shared global store, the boundaries are probably wrong.
- **Test contracts.** Treat the mount contract and event payloads like an API. [Consumer-Driven Contracts](../consumer-driven-contracts/) work for front-end boundaries too.
- **Migrate with a strangler.** Route one path at a time from the legacy application to a new micro-frontend, the front-end form of the [Strangler Fig Application](../strangler-fig-application/).

## Known uses

- Cam Jackson's article on martinfowler.com comes with a working demo application, and the ThoughtWorks Technology Radar has featured the technique across several editions.
- single-spa is an open-source framework for composing micro-frontends in the browser through a lifecycle contract similar to the example.
- Webpack 5 introduced Module Federation, which many teams use to load and share code between independently deployed bundles.
- Michael Geers's book and the micro-frontends.org site describe a custom-element approach used in e-commerce.

## Related patterns

- [Microservice Architecture](../microservice-architecture/): the back-end pattern micro-frontends extend to the interface.
- [Backends for Frontends](../backends-for-frontends/): gives each micro-frontend a back end shaped for it.
- [App Shell](../app-shell/): the static frame the container shell usually renders first.
- [Conway's Law](../conways-law/): the organizational force that motivates the split.
- [Stream-Aligned Team](../stream-aligned-team/): the team shape that owns a micro-frontend end to end.
- [Strangler Fig Application](../strangler-fig-application/): the usual migration path from a front-end monolith.
- [Modular Monolith](../modular-monolith/): the simpler alternative when you need boundaries without independent deployment.
- [Islands Architecture](../islands-architecture/): also composes a page from independent parts, but for performance within one codebase, not for team autonomy.

## References and further reading

- Cam Jackson, "Micro Frontends", martinfowler.com, 2019. <https://martinfowler.com/articles/micro-frontends.html>
- Michael Geers, *Micro Frontends in Action*, Manning, 2020. <https://www.manning.com/books/micro-frontends-in-action>
- Michael Geers, "Micro Frontends: extending the microservice idea to frontend development". <https://micro-frontends.org/>
- Luca Mezzalira, *Building Micro-Frontends*, O'Reilly Media, 2021.
- ThoughtWorks Technology Radar, "Micro frontends". <https://www.thoughtworks.com/radar/techniques/micro-frontends>
- webpack documentation, "Module Federation". <https://webpack.js.org/concepts/module-federation/>
- single-spa documentation. <https://single-spa.js.org/>
- MDN Web Docs, "Web Components". <https://developer.mozilla.org/en-US/docs/Web/API/Web_components>
- Wikipedia, "Micro frontend". <https://en.wikipedia.org/wiki/Micro_frontend>
