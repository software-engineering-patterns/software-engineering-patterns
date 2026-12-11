---
title: Provider
slug: provider
category: user-interface
kind: pattern
summary: Place a value at the top of a component subtree so any descendant can read it directly, without passing it through every component in between.
aliases:
  - Context Provider
  - Provider Pattern
tags:
  - react
  - state-management
  - dependency-injection
  - front-end
related:
  - dependency-injection
  - service-locator
  - global-data
  - compound-components
  - flux
  - observer
  - thread-local-storage
  - higher-order-component
---

# Provider

## Summary

The Provider pattern makes a value available to an entire subtree of a component tree. A provider component sits near the top and holds the value; any descendant, at any depth, can read it by asking for it, without intermediate components passing it along as props. React's Context API is the best-known implementation, and the same idea appears in Vue's `provide`/`inject`, Svelte's context, Angular's hierarchical injectors, and Flutter's `provider` package. It is scoped [dependency injection](https://en.wikipedia.org/wiki/Dependency_injection) through the UI tree.

## Also known as

Context Provider, Provider Pattern. The consuming side is often called a "consumer", and the problem it solves is usually called "prop drilling".

## Intent

Share data or services with many components in a subtree without threading them through the props of every component in between, while keeping the value scoped to that subtree and replaceable for testing.

## Problem

Consider the storefront of an online shop. The shopping cart is needed in many places: the header badge shows the item count, product cards show "In cart" and an add button, the mini-cart drawer lists items, the checkout page shows totals, and a recommendations carousel deep inside a product page hides items already in the cart.

The cart state lives in the `App` component, and every consumer is several levels down. So `App` passes `cart` and `addToCart` to `Layout`, which passes them to `Header` and to `Page`. `Page` passes them to `ProductPage`, which passes them to `ProductDetails` and `RecommendationsSection`, which passes them to `Carousel`, which passes them to each `ProductCard`. Most of those components never use the cart. They forward it because something beneath them does.

This prop drilling hurts in three ways. Every intermediate component's props interface mentions the cart, so adding a new cart action means editing six signatures. Components that ought to be reusable (`Carousel`, `Layout`) are now coupled to cart types. And moving `RecommendationsSection` to another page breaks until someone rebuilds the chain of props on the new path.

A module-level variable, `export const cart = ...`, would avoid the chain, but then every test shares one cart, a server rendering two requests at once mixes their carts, and you cannot render a preview with a fake cart. You want something that behaves like a global for the components that need it, yet is scoped and replaceable like a prop.

## Context and forces

- **Some data is needed widely and deeply.** Current user, theme, locale, currency, feature flags, the cart, a data-fetching client.
- **Intermediate components should not care.** Layout and list components should stay generic and not forward data they never use.
- **Scope matters.** A test, a storybook preview, a modal rendered with a different theme, or a server request needs its own value.
- **Globals are tempting and dangerous.** A module-level singleton is easy to reach and impossible to override per subtree. See [Global Data](../global-data/).
- **Dependencies should still be visible.** Hidden inputs make components harder to understand and reuse.
- **Updates have a cost.** When a provided value changes, every component that reads it re-renders.

## Solution

Create a context object, render a provider component with the value high in the tree, and read the value with a lookup in any descendant. The lookup walks up the tree and returns the value from the nearest provider.

The participants are:

- **Context**: a typed key that identifies one kind of provided value, such as `CartContext`. It may define a default for when no provider exists, but a missing provider is usually a bug.
- **Provider component**: owns or receives the value and renders `<CartContext.Provider value={...}>` around its children. It decides the scope: everything below it sees this value.
- **Consumer**: any descendant that reads the value, in React through `useContext`, usually wrapped in a custom hook such as `useCart()` that adds a missing-provider check.
- **Nested provider** (optional): a provider lower in the tree that overrides the value for its subtree, such as a dark-theme section inside a light page.

The important distinction from neighbors in this catalog:

- Compared with [Dependency Injection](../dependency-injection/), Provider is DI where the "container" is the component tree and the scope is a subtree. Consumers still ask for the dependency by key, so the consuming side looks more like a lookup than like constructor injection.
- Compared with [Service Locator](../service-locator/), the lookup is not global. It resolves against the nearest ancestor, which is what makes per-subtree overrides and isolated tests possible.
- Compared with [Global Data](../global-data/), the value has an owner and a scope, and you can replace it by rendering another provider.
- Compared with [Thread-Local Storage](../thread-local-storage/), the scope is a position in the UI tree rather than an execution thread, but the motivation is the same: ambient context without parameter threading.

## Structure

```mermaid
flowchart TD
    App --> CP["CartProvider (value: cart, actions)"]
    CP --> Layout
    Layout --> Header
    Header --> Badge["CartBadge: useCart()"]
    Layout --> Page
    Page --> ProductPage
    ProductPage --> Recs[RecommendationsSection]
    Recs --> Carousel
    Carousel --> Card["ProductCard: useCart(), useCartActions()"]
    Page --> Checkout["CheckoutSummary: useCart()"]
```

`CartProvider` wraps the application once. `Layout`, `Page`, `ProductPage`, `RecommendationsSection`, and `Carousel` know nothing about the cart. The three consumers read it directly with hooks, and React re-renders them when the provided value changes.

## Example

The cart logic is a [Reducer](../reducer/), so the state changes are pure and easy to test. The provider owns the reducer, syncs with the server, and splits state and actions into two contexts so that components that only dispatch do not re-render when the cart contents change.

```tsx
import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from "react";

export interface CartLine { sku: string; name: string; unitPriceCents: number; quantity: number }
export interface CartState {
  lines: CartLine[];
  status: "idle" | "syncing" | "error";
  revision: number; // bumped by local edits only, so loading never triggers a save
}

type CartAction =
  | { type: "added"; line: Omit<CartLine, "quantity">; quantity: number }
  | { type: "removed"; sku: string }
  | { type: "loaded"; lines: CartLine[] }
  | { type: "sync-started" }
  | { type: "sync-succeeded" }
  | { type: "sync-failed" };

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "added": {
      const existing = state.lines.find((l) => l.sku === action.line.sku);
      const lines = existing
        ? state.lines.map((l) => (l.sku === action.line.sku ? { ...l, quantity: l.quantity + action.quantity } : l))
        : [...state.lines, { ...action.line, quantity: action.quantity }];
      return { ...state, lines, revision: state.revision + 1 };
    }
    case "removed":
      return { ...state, lines: state.lines.filter((l) => l.sku !== action.sku), revision: state.revision + 1 };
    case "loaded":
      return { ...state, lines: action.lines, status: "idle" };
    case "sync-started":
      return { ...state, status: "syncing" };
    case "sync-succeeded":
      return { ...state, status: "idle" };
    case "sync-failed":
      return { ...state, status: "error" };
  }
}

export interface CartActions {
  add: (line: Omit<CartLine, "quantity">, quantity?: number) => void;
  remove: (sku: string) => void;
}

export interface CartApi {
  load(): Promise<CartLine[]>;
  save(lines: CartLine[]): Promise<void>;
}

const CartStateContext = createContext<CartState | null>(null);
const CartActionsContext = createContext<CartActions | null>(null);
```

The provider itself. Note the injected `api`, which makes the provider easy to render with a fake in tests and previews.

```tsx
export function CartProvider({ api, initial, children }: { api: CartApi; initial?: CartLine[]; children: ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, { lines: initial ?? [], status: "idle", revision: 0 });

  useEffect(() => {
    if (initial) return;
    let canceled = false;
    api.load().then((lines) => {
      if (!canceled) dispatch({ type: "loaded", lines });
    });
    return () => {
      canceled = true;
    };
  }, [api, initial]);

  useEffect(() => {
    if (state.revision === 0) return; // nothing edited locally yet
    const timer = setTimeout(() => {
      dispatch({ type: "sync-started" });
      api.save(state.lines).then(
        () => dispatch({ type: "sync-succeeded" }),
        () => dispatch({ type: "sync-failed" }),
      );
    }, 500); // debounce rapid clicks into one save
    return () => clearTimeout(timer);
  }, [api, state.revision, state.lines]);

  // dispatch is stable, so this object is created once and consumers of actions never re-render.
  const actions = useMemo<CartActions>(
    () => ({
      add: (line, quantity = 1) => dispatch({ type: "added", line, quantity }),
      remove: (sku) => dispatch({ type: "removed", sku }),
    }),
    [],
  );

  return (
    <CartActionsContext.Provider value={actions}>
      <CartStateContext.Provider value={state}>{children}</CartStateContext.Provider>
    </CartActionsContext.Provider>
  );
}

export function useCart(): CartState & { itemCount: number; subtotalCents: number } {
  const state = useContext(CartStateContext);
  if (!state) throw new Error("useCart must be used inside <CartProvider>");
  const itemCount = state.lines.reduce((n, l) => n + l.quantity, 0);
  const subtotalCents = state.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  return { ...state, itemCount, subtotalCents };
}

export function useCartActions(): CartActions {
  const actions = useContext(CartActionsContext);
  if (!actions) throw new Error("useCartActions must be used inside <CartProvider>");
  return actions;
}
```

Consumers anywhere in the tree. Nothing between `App` and these components mentions the cart.

```tsx
export function CartBadge() {
  const { itemCount, status } = useCart();
  return (
    <a href="/cart" aria-label={`Cart, ${itemCount} items`}>
      Cart ({itemCount}){status === "error" && " - not saved"}
    </a>
  );
}

export function ProductCard({ product }: { product: { sku: string; name: string; priceCents: number } }) {
  const { lines } = useCart();
  const { add } = useCartActions();
  const inCart = lines.some((l) => l.sku === product.sku);
  return (
    <article>
      <h3>{product.name}</h3>
      <button disabled={inCart} onClick={() => add({ sku: product.sku, name: product.name, unitPriceCents: product.priceCents })}>
        {inCart ? "In cart" : "Add to cart"}
      </button>
    </article>
  );
}

const httpCartApi: CartApi = {
  load: async () => (await (await fetch("/api/cart")).json()) as CartLine[],
  save: async (lines) => {
    const res = await fetch("/api/cart", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(lines) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  },
};

export function App({ children }: { children: ReactNode }) {
  return <CartProvider api={httpCartApi}>{children}</CartProvider>;
}
```

And a test renders the same consumer under its own provider, with a fake API and a known cart. No module mocking, no shared global state between tests.

```tsx
import { render, screen } from "@testing-library/react";

test("badge shows the item count from the nearest provider", () => {
  const fakeApi: CartApi = { load: async () => [], save: async () => {} };
  render(
    <CartProvider api={fakeApi} initial={[{ sku: "MUG-01", name: "Mug", unitPriceCents: 1_200, quantity: 3 }]}>
      <CartBadge />
    </CartProvider>,
  );
  expect(screen.getByRole("link", { name: "Cart, 3 items" })).toBeTruthy();
});
```

## When to use

- Many components at different depths need the same value: the signed-in user, theme, locale, currency, feature flags, or a client object.
- Intermediate components are generic (layouts, lists, carousels) and should not forward data they do not use.
- The value must be scoped: per test, per preview, per server request, or per subtree with a nested override.
- You want to inject a service (an API client, an analytics client) into components without importing a module-level singleton.
- You are building [Compound Components](../compound-components/), whose parts share state through a private provider.

## When to not use

- The data is needed only one or two levels down. Plain props are clearer and make the dependency visible.
- The value changes very often (pointer position, scroll offset, a text field on every keystroke) and many components read it. Every change re-renders every consumer; use a store with selector-based subscriptions or [Signals](../signals/).
- You are tempted to put the whole application state in one provider. That recreates a global with worse update performance; split by concern or use a dedicated store library.
- The value is truly constant and has no reason to differ per subtree or test, such as a pure formatting function. Import it.
- Component composition can solve the drilling: pass the deeply nested element as `children` from the component that has the data, and the intermediates never see it.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Removes prop drilling through components that do not use the data | Dependencies become implicit; a component's props no longer list everything it needs |
| Scoped: tests, previews, and subtrees can supply their own value | Every consumer re-renders when the value changes, unless you split contexts or memoize |
| Supports nested overrides, such as a different theme in one section | A missing provider fails at run time, not compile time |
| Keeps intermediate components generic and reusable | Easy to overuse as a global state bucket |
| Natural home for injected services and compound-component state | Deep provider nesting at the root ("provider hell") obscures the app's structure |

The central tension is between convenience and explicitness. Props make every dependency visible in a component's signature, which helps reuse and reading, but they force every layer to carry data it does not use. A provider removes that burden by making the dependency ambient, which is exactly what makes it convenient and exactly what makes it easy to hide too much. Use providers for values that are truly cross-cutting and that benefit from scoping, and keep using props for everything else.

## Implementation notes

- **Wrap `useContext` in a custom hook.** `useCart()` gives a better name, a clear error when the provider is missing, and a place to add derived values.
- **Default to `null` and throw.** A fake default value makes a missing provider silently "work" with wrong data.
- **Split state from actions.** Components that only dispatch should subscribe to a stable actions context, so they skip re-renders when the state changes.
- **Memoize the value.** Passing `value={{ state, add }}` creates a new object on every render of the provider, which re-renders every consumer even if nothing changed.
- **Inject services through the provider.** Taking `api` as a prop, as `CartProvider` does, is what makes the provider testable. It is [Dependency Injection](../dependency-injection/) at the edge of the tree.
- **Compose root providers.** A small `AppProviders` component that nests theme, auth, query client, and cart providers keeps `App` readable.
- **Prefer composition first.** React's own guidance is to try passing components as `children` before reaching for context, because it keeps data flow explicit.

## Known uses

- React's Context API (`createContext`, `useContext`, and the provider component) is the reference implementation.
- React Redux's `<Provider store={store}>` and TanStack Query's `QueryClientProvider` make a store or client available to the whole tree.
- Theme providers in MUI, Emotion, and styled-components supply design tokens to every styled component below them.
- Vue's `provide` and `inject`, Svelte's `setContext` and `getContext`, and Angular's hierarchical dependency injection implement the same idea.
- Flutter's `provider` package wraps `InheritedWidget` and is a common choice for state management in Flutter apps.

## Related patterns

- [Dependency Injection](../dependency-injection/): Provider is DI scoped by the component tree.
- [Service Locator](../service-locator/): consumers look up by key, but Provider resolves against the nearest ancestor instead of a global registry.
- [Global Data](../global-data/): the smell that a provider replaces with a scoped, replaceable value, and that an overused provider can recreate.
- [Thread-Local Storage](../thread-local-storage/): ambient context scoped to a thread rather than a subtree.
- [Compound Components](../compound-components/): use a private provider to share state among their parts.
- [Flux](../flux/): stores are usually handed to the tree through a provider.
- [Observer](../observer/): how consumers are notified when the provided value changes.
- [Higher-Order Component](../higher-order-component/): an older way to read a context and inject it as props.

## References and further reading

- React documentation, "Passing Data Deeply with Context". <https://react.dev/learn/passing-data-deeply-with-context>
- React documentation, "createContext". <https://react.dev/reference/react/createContext>
- React documentation, "useContext". <https://react.dev/reference/react/useContext>
- React documentation, "Scaling Up with Reducer and Context". <https://react.dev/learn/scaling-up-with-reducer-and-context>
- Lydia Hallie and Addy Osmani, "Provider Pattern", in *Learning Patterns*, patterns.dev.
- Kent C. Dodds, "How to use React Context effectively", kentcdodds.com. <https://kentcdodds.com/blog/how-to-use-react-context-effectively>
- Vue documentation, "Provide / Inject". <https://vuejs.org/guide/components/provide-inject.html>
- Angular documentation, "Dependency injection". <https://angular.dev/guide/di>
- `provider` package for Flutter, pub.dev. <https://pub.dev/packages/provider>
- Martin Fowler, "Inversion of Control Containers and the Dependency Injection pattern", martinfowler.com, 2004. <https://martinfowler.com/articles/injection.html>
