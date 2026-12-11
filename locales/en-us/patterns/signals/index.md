---
title: Signals
slug: signals
category: user-interface
kind: pattern
summary: Hold state in reactive cells that record who reads them, so derived values and side effects recompute automatically, and only where something actually changed.
aliases:
  - Fine-Grained Reactivity
  - Reactive Primitives
  - Observables (Knockout, MobX)
tags:
  - reactivity
  - state-management
  - frontend
  - dependency-tracking
related:
  - observer
  - memoization
  - lazy-evaluation
  - model-view-viewmodel
  - flux
  - model-view-update
  - provider
---

# Signals

## Summary

A signal is a value container that knows who depends on it. Reading a signal inside a computation automatically subscribes that computation; writing the signal marks every dependent as stale. Derived values (computeds) recompute lazily when read, and side effects (effects) re-run after the change, each touching only what depends on the changed state. The result is [reactive programming](https://en.wikipedia.org/wiki/Reactive_programming) at the granularity of single values: change a cart quantity and exactly the subtotal, the total, and the three text nodes that show them update, with no diffing of the rest of the page.

## Also known as

Fine-grained reactivity; reactive primitives; observables and computed observables (Knockout, MobX); refs and computed (Vue); runes (Svelte 5). The name "signal" was popularized by S.js and Solid, then adopted by Preact, Angular, Qwik, and the TC39 proposal.

## Intent

Let you declare state and the values derived from it once, and have the system keep everything consistent and minimally updated as state changes, without manually subscribing, unsubscribing, or deciding what to re-render.

## Problem

A checkout page shows a cart: line items with quantity steppers, a subtotal, a discount from a coupon code, shipping that becomes free above $75, tax based on the shipping state, and a total. It also enables the "Place order" button only when the cart is non-empty and the address is valid.

The first implementation keeps state in plain variables and, after every change, calls `renderCart()`, which recomputes everything and rewrites the whole summary panel. It works until the panel grows: changing one quantity now re-renders forty line items, resets the focus in the coupon field, and restarts a CSS transition on the shipping banner. The team switches to manual updates: each handler updates exactly what it affects. Two months later, the handler for the shipping state forgets to refresh the free-shipping banner, the coupon handler recomputes tax twice, and a quantity change briefly shows a total computed from the new subtotal and the old discount. Each bug is small; the pattern of bugs is structural.

Manual updates require every writer to know every reader. Whole-panel re-rendering avoids that knowledge at the cost of doing far more work than needed. What you want is for each value to know its own readers, so the system can update exactly them.

## Context and forces

- **Derived state is everywhere.** Totals, validation, filtered lists, and enabled flags are all functions of other state.
- **Consistency matters.** No part of the interface should ever show a total computed from half-updated inputs (a "glitch").
- **Update cost should match change size.** Changing one value should not re-render everything.
- **Dependencies are dynamic.** Whether tax depends on the shipping state may depend on whether the order ships at all; static subscription lists get this wrong.
- **Writers should not know readers.** Adding a new display of the total should not require editing every handler that changes the cart.
- **Debuggability.** Implicit, automatic dependency tracking is convenient and can be hard to trace when something updates unexpectedly or fails to.

## Solution

Model state as a graph with three kinds of nodes:

- **Signals** (sources): hold a value. Reading `.value` inside a tracking context records a dependency; writing it notifies dependents if the value actually changed.
- **Computeds** (derived values): a pure function of signals and other computeds. They cache their result, track whatever they read while computing, and are marked stale when a dependency changes. They recompute only when read while stale, so unused derivations cost nothing.
- **Effects** (sinks): side effects such as updating the DOM, logging, or saving. They track what they read, and re-run after their dependencies change.

Dependency tracking works through a global "current observer". When a computed or effect runs, it sets itself as the current observer; every signal read during that run adds the observer to its subscriber set. Before each re-run, the observer drops its old subscriptions, so dependencies are always the ones actually read last time, which handles conditional logic correctly.

Updates use a push-pull approach. A write pushes a "stale" mark through the graph and queues affected effects. Effects then run and pull fresh values, and each stale computed recomputes at most once. Because effects run only after marking has finished, they never see a mix of old and new values; this is how signal libraries achieve glitch-free updates. Production libraries add version numbers or equality checks so that a computed whose result did not change does not wake its dependents, and they order recomputation by the graph's [topological order](https://en.wikipedia.org/wiki/Topological_sorting).

Signals are a refinement of [Observer](../observer/), with two differences that matter: subscription is automatic (reading is subscribing), and derived values are first-class, cached, and lazily evaluated, which is [Memoization](../memoization/) with automatic invalidation. They differ from stream libraries such as RxJS, which model sequences of events over time, while a signal always has one current value. They differ from [Flux](../flux/) and [Model-View-Update](../model-view-update/), which route every change through a central dispatcher or update function and re-render from the new state; signals let changes propagate locally through the graph.

## Structure

```mermaid
flowchart LR
    items["signal: items"] --> subtotal["computed: subtotal"]
    coupon["signal: coupon"] --> discount["computed: discount"]
    subtotal --> discount
    subtotal --> shipping["computed: shipping"]
    subtotal --> total["computed: total"]
    discount --> total
    shipping --> total
    total --> totalText["effect: render total"]
    shipping --> banner["effect: free-shipping banner"]
    items --> button["effect: enable Place order"]
```

Signals sit on the left, computeds in the middle, effects on the right. Changing `items` marks `subtotal`, `discount`, `shipping`, and `total` stale and queues the three effects that depend on them. When the effects run, `total` pulls `subtotal` once even though it reaches it through two paths (the "diamond" in the graph), and the effects that do not depend on `items` never run.

## Example

A compact signal implementation in about 100 lines, followed by the checkout cart built on it. It supports signals, lazy computeds, effects with cleanup, and batching. Real libraries add equality cut-offs, cycle detection, and better scheduling, but the core mechanics are these.

```typescript
interface Source { observers: Set<Observer> }
interface Observer { sources: Set<Source>; markStale(): void }

let currentObserver: Observer | null = null;
let batchDepth = 0;
let flushing = false;
const queuedEffects = new Set<EffectNode>();

function track(source: Source): void {
  if (!currentObserver) return;
  source.observers.add(currentObserver);
  currentObserver.sources.add(source);
}

function notify(source: Source): void {
  for (const observer of [...source.observers]) observer.markStale();
}

function untrackAll(observer: Observer): void {
  for (const source of observer.sources) source.observers.delete(observer);
  observer.sources.clear();
}

function runTracked<T>(observer: Observer, fn: () => T): T {
  untrackAll(observer); // dependencies are re-discovered on every run
  const previous = currentObserver;
  currentObserver = observer;
  try {
    return fn();
  } finally {
    currentObserver = previous;
  }
}

export interface ReadonlySignal<T> { readonly value: T; peek(): T }
export interface Signal<T> extends ReadonlySignal<T> { value: T }

class SignalNode<T> implements Source, Signal<T> {
  readonly observers = new Set<Observer>();
  constructor(private current: T) {}
  get value(): T { track(this); return this.current; }
  set value(next: T) {
    if (Object.is(next, this.current)) return;
    this.current = next;
    batch(() => notify(this));
  }
  peek(): T { return this.current; }
}

class ComputedNode<T> implements Source, Observer, ReadonlySignal<T> {
  readonly observers = new Set<Observer>();
  readonly sources = new Set<Source>();
  private stale = true;
  private cached: T | undefined;
  constructor(private readonly compute: () => T) {}
  markStale(): void {
    if (this.stale) return;
    this.stale = true;
    notify(this);
  }
  get value(): T { track(this); return this.peek(); }
  peek(): T {
    if (this.stale) {
      this.cached = runTracked(this, this.compute);
      this.stale = false;
    }
    return this.cached as T;
  }
}

class EffectNode implements Observer {
  readonly sources = new Set<Source>();
  private cleanup: (() => void) | undefined;
  private disposed = false;
  constructor(private readonly fn: () => void | (() => void)) {}
  markStale(): void { if (!this.disposed) queuedEffects.add(this); }
  run(): void {
    if (this.disposed) return;
    this.cleanup?.();
    const result = runTracked(this, this.fn);
    this.cleanup = typeof result === "function" ? result : undefined;
  }
  dispose(): void {
    this.disposed = true;
    this.cleanup?.();
    untrackAll(this);
    queuedEffects.delete(this);
  }
}

function flushEffects(): void {
  if (flushing) return; // the outer loop will pick up newly queued effects
  flushing = true;
  try {
    while (queuedEffects.size > 0) {
      const effects = [...queuedEffects];
      queuedEffects.clear();
      for (const effect of effects) effect.run();
    }
  } finally {
    flushing = false;
  }
}

export function batch<T>(fn: () => T): T {
  batchDepth++;
  try {
    return fn();
  } finally {
    if (--batchDepth === 0) flushEffects();
  }
}

export function signal<T>(initial: T): Signal<T> {
  return new SignalNode(initial);
}

export function computed<T>(fn: () => T): ReadonlySignal<T> {
  return new ComputedNode(fn);
}

export function effect(fn: () => void | (() => void)): () => void {
  const node = new EffectNode(fn);
  node.run();
  return () => node.dispose();
}
```

The cart declares its state and derivations once. Effects bind individual values to individual DOM nodes, so a quantity change touches only the text that shows a changed number.

```typescript
interface LineItem { sku: string; name: string; unitCents: number; quantity: number }
interface Coupon { code: string; percentOff: number }

const FREE_SHIPPING_CENTS = 7_500;
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

const items = signal<readonly LineItem[]>([
  { sku: "TENT-2P", name: "Two-person tent", unitCents: 18_900, quantity: 1 },
  { sku: "MUG-TI", name: "Titanium mug", unitCents: 2_400, quantity: 2 },
]);
const coupon = signal<Coupon | null>(null);
const addressValid = signal(false);

const subtotal = computed(() => items.value.reduce((sum, i) => sum + i.unitCents * i.quantity, 0));
const discount = computed(() => {
  const c = coupon.value;
  return c ? Math.round((subtotal.value * c.percentOff) / 100) : 0;
});
const shipping = computed(() => (subtotal.value - discount.value >= FREE_SHIPPING_CENTS ? 0 : 899));
const total = computed(() => subtotal.value - discount.value + shipping.value);
const canPlaceOrder = computed(() => items.value.length > 0 && addressValid.value);

function bindText(selector: string, source: ReadonlySignal<number>): () => void {
  const node = document.querySelector(selector);
  if (!node) throw new Error(`missing ${selector}`);
  return effect(() => {
    node.textContent = usd.format(source.value / 100);
  });
}

bindText("#subtotal", subtotal);
bindText("#discount", discount);
bindText("#total", total);

effect(() => {
  const banner = document.querySelector<HTMLElement>("#free-shipping");
  if (banner) banner.hidden = shipping.value !== 0;
});

effect(() => {
  const button = document.querySelector<HTMLButtonElement>("#place-order");
  if (button) button.disabled = !canPlaceOrder.value;
});

export function setQuantity(sku: string, quantity: number): void {
  items.value = items.value
    .map((i) => (i.sku === sku ? { ...i, quantity } : i))
    .filter((i) => i.quantity > 0);
}

export function applyCouponAndAddress(code: string, percentOff: number): void {
  // One batch: effects run once, after both writes, and never see half the change.
  batch(() => {
    coupon.value = { code, percentOff };
    addressValid.value = true;
  });
}

setQuantity("MUG-TI", 3);
```

Note that `items` is replaced with a new array rather than mutated. The signal compares with `Object.is`, so in-place mutation would go unnoticed; immutable updates (or a deep-reactive store) are part of the contract.

## When to use

- Interfaces with a lot of derived state: forms with validation, carts and pricing, dashboards, editors, spreadsheets.
- Frequent, small updates where re-rendering a whole component tree costs too much, such as live data, drag interactions, and animations driven by state.
- You want components and modules to share state without a central dispatcher, and without manual subscribe and unsubscribe code.
- Your framework is built on signals (Solid, Preact Signals, Angular, Vue, Svelte 5, Qwik); use its primitives rather than layering another state system on top.
- You need consistency guarantees for derived values: no visible state computed from half-applied changes.

## When to not use

- Simple screens with little shared or derived state, where local component state and re-rendering are fast enough.
- When the team values an explicit, replayable log of every state change (time-travel debugging, audit of user actions). [Flux](../flux/) or [Model-View-Update](../model-view-update/) make each change an explicit message.
- Modeling event streams with timing semantics (debouncing, windowing, merging sources). A signal holds a current value; use a stream library or [Debounce and Throttle](../debounce-and-throttle/) for the time dimension.
- Inside a framework whose rendering model is not built for it. Bolting signals onto a re-render-based framework can create two competing sources of truth.
- When code relies heavily on mutating nested objects in place and you cannot adopt immutable updates or a deep-reactive store.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Updates touch only what depends on the change | Implicit dependencies are harder to trace than explicit subscriptions |
| Derived values stay consistent automatically, glitch-free | Reading outside a tracking context silently does not subscribe |
| Lazy computeds cost nothing until something reads them | Effects writing to signals can create loops and update cascades |
| Writers never need to know readers | Equality semantics surprise people (mutations go unnoticed) |
| Dynamic dependencies handle conditional logic correctly | Memory leaks if effects are not disposed with their owners |

The central tension is between automatic and explicit. Signals remove a whole class of bugs (forgotten updates, double recomputation, inconsistent derived state) by tracking dependencies for you, and in exchange the flow of data is visible only at run time. When something updates unexpectedly, you debug the graph rather than reading the code top to bottom. Keep the graph shallow and well named, keep side effects in a small number of clearly owned effects, and prefer computeds over effects that write other signals.

## Implementation notes

- **Prefer computeds to effects.** Derive values with `computed`; reserve effects for the boundary with the outside world (the DOM, storage, network). An effect that writes a signal is a common source of loops.
- **Own and dispose effects.** Tie every effect to a component or scope that disposes it, or subscriptions outlive the elements they update. Frameworks do this through ownership trees.
- **Use `peek` for untracked reads.** Reading without subscribing is useful in event handlers and for values that should not trigger re-runs.
- **Batch related writes.** Group writes that belong together so effects run once and see a consistent state.
- **Equality cut-offs.** Production implementations stop propagation when a computed's new value equals the old one; add this before using the toy implementation above for anything real.
- **Async data.** Signals are synchronous. Wrap fetches in a resource abstraction that exposes loading, error, and value as signals, and cancel stale requests.
- **Test the graph, not the DOM.** Computeds are pure functions of signals: set inputs, read outputs, no rendering required.

## Known uses

- Knockout (2010) introduced observables and computed observables with automatic dependency tracking to mainstream web development, in a [Model-View-ViewModel](../model-view-viewmodel/) setting.
- MobX applies the same model to application state, commonly with React.
- S.js and Solid made "signals" the term of art and built a renderer that updates DOM nodes directly from them, with no virtual DOM.
- Vue's `ref` and `computed`, Preact Signals, Angular signals, Svelte 5 runes, and Qwik all build on signal-style reactivity.
- A TC39 proposal to add signals to JavaScript reached Stage 1 in 2024, aiming to give frameworks a shared, interoperable core.

## Related patterns

- [Observer](../observer/): the underlying subscription idea; signals make subscription automatic and add cached derivations.
- [Memoization](../memoization/): computeds are memoized functions whose cache is invalidated by dependency tracking.
- [Lazy Evaluation](../lazy-evaluation/): computeds evaluate only when read, so unused derivations cost nothing.
- [Model-View-ViewModel](../model-view-viewmodel/): view models built from observables were the first widespread use of signal-style reactivity.
- [Flux](../flux/): centralizes changes through a dispatcher and store; signals distribute change propagation through a graph.
- [Model-View-Update](../model-view-update/): recomputes the view from a single state after each message; signals update only the affected parts.
- [Provider](../provider/): a common way to hand shared signals to a subtree of components.

## References and further reading

- TC39, "Signals" proposal repository (Stage 1). <https://github.com/tc39/proposal-signals>
- Solid documentation, "Reactivity". <https://docs.solidjs.com/concepts/reactivity>
- Ryan Carniato, "A Hands-on Introduction to Fine-Grained Reactivity", DEV Community. <https://dev.to/ryansolid/a-hands-on-introduction-to-fine-grained-reactivity-3ndf>
- Angular documentation, "Signals". <https://angular.dev/guide/signals>
- Preact documentation, "Signals". <https://preactjs.com/guide/v10/signals/>
- Vue.js documentation, "Reactivity in Depth". <https://vuejs.org/guide/extras/reactivity-in-depth.html>
- Knockout documentation, "Observables". <https://knockoutjs.com/documentation/observables.html>
- Adam Haile, S.js repository. <https://github.com/adamhaile/S>
- MobX documentation. <https://mobx.js.org/README.html>
- Wikipedia, "Reactive programming". <https://en.wikipedia.org/wiki/Reactive_programming>
