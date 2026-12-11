---
title: Model-View-Update
slug: model-view-update
category: user-interface
kind: pattern
summary: Describe an interface as immutable state, a pure view function that renders it, and a pure update function that turns messages into the next state, with side effects returned as data.
aliases:
  - MVU
  - The Elm Architecture
  - TEA
tags:
  - user-interface
  - unidirectional-data-flow
  - functional-programming
  - state-management
related:
  - model-view-controller
  - model-view-viewmodel
  - flux
  - reducer
  - pure-function
  - algebraic-data-type
  - functional-core-imperative-shell
  - event-sourcing
---

# Model-View-Update

## Summary

Model-View-Update (MVU) builds an interface from three parts. The model is a single immutable value holding all state. The view is a [pure function](https://en.wikipedia.org/wiki/Pure_function) from that model to a description of the screen. The update function takes the current model and a message (something that happened) and returns the next model, plus any side effects to run, described as data. A small runtime wires them into a loop, so data flows in one direction only.

## Also known as

MVU, The Elm Architecture, or TEA, after the [Elm programming language](https://en.wikipedia.org/wiki/Elm_(programming_language)) where it emerged. Libraries in other ecosystems (Elmish for F#, Bubble Tea for Go, Iced for Rust) use the same names.

## Intent

Make every state change in an interface explicit, centralized, and reproducible, so that the screen is always a predictable function of one value, and so that the logic can be tested without rendering anything.

## Problem

Consider a shopping cart page. It loads products from an API, lets the user add items, change quantities, and remove lines, and accepts a coupon code that must be checked by the server. The subtotal, discount, and "free shipping" banner depend on all of that.

Built with mutable objects and observers, the page works at first. Then the bugs arrive. The coupon check returns after the user has emptied the cart, and the discount appears on an empty cart. Changing a quantity updates the line total but not the banner, because the banner subscribed to a different event. A bug report says "after doing a few things, the total was wrong", and nobody can reproduce it because the state lives in a dozen objects that each changed in response to the others.

The root cause is that state is scattered and changes arrive from many directions. To answer "what is the state now, and how did it get here?" you have to replay a web of callbacks in your head.

## Context and forces

- **One source of truth.** Derived values (subtotal, discount, banner) must never disagree with each other.
- **Reproducibility.** You want to recreate a bug from a sequence of user actions, and ideally replay it in a test.
- **Asynchronous results arrive late.** Server responses can land after the user has moved on, and must be handled deliberately.
- **Side effects are hard to test.** Code that fetches, stores, or logs as it computes needs mocks everywhere.
- **Rendering everything from scratch sounds slow.** A naive "rebuild the screen on every change" needs an efficient renderer (virtual DOM diffing, fine-grained updates) to be practical.
- **Ceremony grows with the app.** Every interaction needs a message type and a branch in the update function.

## Solution

Turn the interface into a loop around one value:

1. The runtime holds the current **model**.
2. It calls **view(model)** and renders the result. The view is pure: no state, no fetching, just a description of what to show and which **message** each interaction should produce.
3. When the user interacts, the runtime dispatches that message.
4. It calls **update(message, model)**, which returns a new model and a list of **commands** (descriptions of side effects such as "fetch products" or "validate coupon SUMMER10").
5. The runtime stores the new model, renders again, and executes the commands. Each command eventually produces another message, which re-enters the loop at step 3.

The participants are:

- **Model**: an immutable record of everything the screen needs. Prefer types that make invalid states unrepresentable (a remote resource is `loading`, `loaded`, or `failed`, never "loading and failed").
- **Message**: a [tagged union](https://en.wikipedia.org/wiki/Tagged_union) of every event the screen understands, both user actions and effect results.
- **Update**: a pure function `(msg, model) => [model, commands]`. All state transitions live here.
- **View**: a pure function from model to a virtual description of the interface, with messages attached to interactions.
- **Command**: data describing a side effect. The update function never performs effects; it asks the runtime to.
- **Runtime**: the small imperative shell that renders, dispatches, and runs commands. In Elm it is built into the language; elsewhere it is a library or a few dozen lines.

Compare this with [Model-View-ViewModel](../model-view-viewmodel/), where the view model is a mutable object with observable properties and two-way bindings. In MVU there is no two-way anything: the view only emits messages, and only update produces state. It is the same discipline as [Functional Core, Imperative Shell](../functional-core-imperative-shell/), applied to a user interface.

## Structure

```mermaid
flowchart LR
    Model[(Model)] -- view --> Html[Virtual view]
    Html -- user interaction --> Msg[Message]
    Msg -- update --> Model
    Msg -- update --> Cmd[Commands]
    Cmd -- runtime performs effect --> Msg
```

The arrows only go one way around the loop. The view cannot change the model, and the update function cannot touch the screen or the network. The runtime is the only part that does input and output, which is what lets everything else be pure.

## Example

Model, messages, and commands for the cart. Note how the coupon result carries the code it was checked for, so a stale answer can be recognized.

```typescript
export interface Product { sku: string; name: string; priceCents: number }
export interface CartLine { sku: string; quantity: number }

type Remote<T> = { status: "loading" } | { status: "loaded"; data: T } | { status: "failed"; error: string };
type Coupon = { code: string; state: "editing" | "checking" } | { code: string; state: "valid"; percentOff: number } | { code: string; state: "invalid" };

export interface Model {
  readonly products: Remote<readonly Product[]>;
  readonly lines: readonly CartLine[];
  readonly coupon: Coupon;
}

export type Msg =
  | { type: "ProductsLoaded"; products: Product[] }
  | { type: "ProductsFailed"; error: string }
  | { type: "AddToCart"; sku: string }
  | { type: "SetQuantity"; sku: string; quantity: number }
  | { type: "CouponTyped"; code: string }
  | { type: "ApplyCoupon" }
  | { type: "CouponChecked"; code: string; percentOff: number | null };

export type Cmd =
  | { type: "FetchProducts" }
  | { type: "CheckCoupon"; code: string };

export const init: [Model, Cmd[]] = [
  { products: { status: "loading" }, lines: [], coupon: { code: "", state: "editing" } },
  [{ type: "FetchProducts" }],
];
```

The update function is the whole behavior of the page. It is pure, so every case is a one-line test.

```typescript
export function update(msg: Msg, model: Model): [Model, Cmd[]] {
  switch (msg.type) {
    case "ProductsLoaded":
      return [{ ...model, products: { status: "loaded", data: msg.products } }, []];
    case "ProductsFailed":
      return [{ ...model, products: { status: "failed", error: msg.error } }, []];
    case "AddToCart": {
      const existing = model.lines.find((l) => l.sku === msg.sku);
      const lines = existing
        ? model.lines.map((l) => (l.sku === msg.sku ? { ...l, quantity: l.quantity + 1 } : l))
        : [...model.lines, { sku: msg.sku, quantity: 1 }];
      return [{ ...model, lines }, []];
    }
    case "SetQuantity": {
      const lines = model.lines
        .map((l) => (l.sku === msg.sku ? { ...l, quantity: Math.max(0, Math.floor(msg.quantity)) } : l))
        .filter((l) => l.quantity > 0);
      return [{ ...model, lines }, []];
    }
    case "CouponTyped":
      return [{ ...model, coupon: { code: msg.code.toUpperCase(), state: "editing" } }, []];
    case "ApplyCoupon":
      if (model.coupon.code === "" || model.lines.length === 0) return [model, []];
      return [{ ...model, coupon: { code: model.coupon.code, state: "checking" } }, [{ type: "CheckCoupon", code: model.coupon.code }]];
    case "CouponChecked":
      if (msg.code !== model.coupon.code || model.coupon.state !== "checking") return [model, []]; // stale reply
      return [
        { ...model, coupon: msg.percentOff === null ? { code: msg.code, state: "invalid" } : { code: msg.code, state: "valid", percentOff: msg.percentOff } },
        [],
      ];
  }
}

export function totals(model: Model): { subtotalCents: number; discountCents: number; freeShipping: boolean } {
  const catalog = model.products.status === "loaded" ? model.products.data : [];
  const subtotalCents = model.lines.reduce((sum, line) => {
    const product = catalog.find((p) => p.sku === line.sku);
    return sum + (product ? product.priceCents * line.quantity : 0);
  }, 0);
  const discountCents = model.coupon.state === "valid" ? Math.round((subtotalCents * model.coupon.percentOff) / 100) : 0;
  return { subtotalCents, discountCents, freeShipping: subtotalCents - discountCents >= 50_00 };
}
```

The view describes the screen as data, with messages attached to events. A minimal `h` helper and runtime stand in for Elm's virtual DOM; a real project would use an efficient diffing renderer.

```typescript
type VNode = { tag: string; text?: string; attrs?: Record<string, string>; on?: Partial<Record<"click" | "input", (value: string) => Msg>>; children?: VNode[] };
const h = (tag: string, props: Omit<VNode, "tag" | "children"> = {}, children: VNode[] = []): VNode => ({ tag, ...props, children });
const usd = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

export function view(model: Model): VNode {
  if (model.products.status === "loading") return h("p", { text: "Loading products..." });
  if (model.products.status === "failed") return h("p", { text: `Could not load products: ${model.products.error}` });

  const t = totals(model);
  return h("main", {}, [
    h("ul", {}, model.products.data.map((p) =>
      h("li", {}, [h("span", { text: `${p.name} ${usd(p.priceCents)}` }), h("button", { text: "Add", on: { click: () => ({ type: "AddToCart", sku: p.sku }) } })]))),
    h("ul", {}, model.lines.map((line) =>
      h("li", {}, [
        h("span", { text: line.sku }),
        h("input", { attrs: { type: "number", value: String(line.quantity) }, on: { input: (v) => ({ type: "SetQuantity", sku: line.sku, quantity: Number(v) }) } }),
      ]))),
    h("input", { attrs: { value: model.coupon.code, placeholder: "Coupon" }, on: { input: (v) => ({ type: "CouponTyped", code: v }) } }),
    h("button", { text: model.coupon.state === "checking" ? "Checking..." : "Apply", on: { click: () => ({ type: "ApplyCoupon" }) } }),
    ...(model.coupon.state === "invalid" ? [h("p", { text: "That coupon is not valid." })] : []),
    h("p", { text: `Subtotal ${usd(t.subtotalCents)}, discount ${usd(t.discountCents)}` }),
    ...(t.freeShipping ? [h("p", { text: "You qualify for free shipping." })] : []),
  ]);
}
```

The runtime is the only impure part: it renders, dispatches, and turns commands into real requests.

```typescript
function render(node: VNode, dispatch: (msg: Msg) => void): HTMLElement {
  const el = document.createElement(node.tag);
  if (node.text !== undefined) el.textContent = node.text;
  for (const [name, value] of Object.entries(node.attrs ?? {})) el.setAttribute(name, value);
  if (node.on?.click) { const toMsg = node.on.click; el.addEventListener("click", () => dispatch(toMsg(""))); }
  if (node.on?.input) { const toMsg = node.on.input; el.addEventListener("change", () => dispatch(toMsg((el as HTMLInputElement).value))); }
  for (const child of node.children ?? []) el.append(render(child, dispatch));
  return el;
}

async function perform(cmd: Cmd): Promise<Msg> {
  switch (cmd.type) {
    case "FetchProducts":
      try {
        const res = await fetch("/api/products");
        if (!res.ok) return { type: "ProductsFailed", error: `HTTP ${res.status}` };
        return { type: "ProductsLoaded", products: (await res.json()) as Product[] };
      } catch (e) {
        return { type: "ProductsFailed", error: String(e) };
      }
    case "CheckCoupon": {
      const res = await fetch(`/api/coupons/${encodeURIComponent(cmd.code)}`).catch(() => null);
      const body = res?.ok ? ((await res.json()) as { percentOff: number }) : null;
      return { type: "CouponChecked", code: cmd.code, percentOff: body?.percentOff ?? null };
    }
  }
}

export function start(root: HTMLElement): void {
  let [model, initialCmds] = init;
  const dispatch = (msg: Msg): void => {
    const [next, cmds] = update(msg, model);
    model = next;
    root.replaceChildren(render(view(model), dispatch));
    for (const cmd of cmds) void perform(cmd).then(dispatch);
  };
  root.replaceChildren(render(view(model), dispatch));
  for (const cmd of initialCmds) void perform(cmd).then(dispatch);
}

start(document.getElementById("cart")!);
```

The race from the problem statement is now a one-line rule in `update`: a `CouponChecked` message for a code that is no longer being checked is ignored. And it is tested without a browser:

```typescript
const [checking] = update({ type: "ApplyCoupon" }, { ...init[0], lines: [{ sku: "TEA-01", quantity: 1 }], coupon: { code: "SUMMER10", state: "editing" } });
const [retyped] = update({ type: "CouponTyped", code: "WINTER5" }, checking);
const [after] = update({ type: "CouponChecked", code: "SUMMER10", percentOff: 10 }, retyped);
console.assert(after.coupon.state === "editing" && after.coupon.code === "WINTER5");
```

## When to use

- State is shared across many parts of a screen and derived values must never disagree.
- You need reproducible behavior: logging messages, replaying sessions, or time-travel debugging.
- Asynchronous results can race with user actions and you want those races handled in one visible place.
- Your language has good support for tagged unions and exhaustive matching (Elm, F#, Rust, TypeScript, Swift).
- Your rendering layer can efficiently re-render from state (a virtual DOM, a diffing terminal renderer, an immediate-mode GUI).

## When to not use

- Your platform's renderer is retained-mode and imperative, with no diffing. Rebuilding widgets on every message will be slow and will lose focus and scroll position; [Model-View-ViewModel](../model-view-viewmodel/) or [Model-View-Presenter](../model-view-presenter/) fit better.
- The interface is mostly static with a few isolated interactive widgets. Local component state is simpler.
- High-frequency updates (drag handles, animations at 60 frames per second) where routing every pixel change through a global update function is wasteful. Keep those in local state.
- Your team is unfamiliar with immutable data and tagged unions and the app is small; the learning curve will dominate.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One source of truth; derived values cannot disagree | Every interaction needs a message type and an update branch |
| Update and view are pure and trivially testable | Rendering from scratch needs an efficient renderer |
| Message log makes bugs reproducible and debuggable | Large apps need deliberate decomposition of model and messages |
| Side effects are explicit, as returned data | Local, ephemeral state (hover, focus) is awkward to route globally |
| Races are handled in one visible function | Immutable updates of deep structures are verbose without helpers |

The central tension is centralization versus locality. Routing everything through one update function is what makes behavior predictable and replayable, and it is also what makes a large application feel like one giant switch statement. Resolve it by nesting: split the model and messages by feature, give each feature its own update and view, and compose them in a parent, while leaving truly local, ephemeral state (an open dropdown) in the rendering layer.

## Implementation notes

- **Model remote data as a union.** `loading | loaded | failed` beats three booleans that can contradict each other.
- **Make messages past-tense facts or clear intents.** `CouponChecked` and `AddToCart` read well in a log; `SetState` tells you nothing.
- **Tag async results** with whatever identifies the request (the coupon code above, or a request counter), so stale replies can be dropped.
- **Keep commands as data.** The moment update calls `fetch` directly, you lose purity and testability.
- **Subscriptions** (timers, WebSocket messages, window resize) are a third kind of input in Elm; model them as message sources registered by the runtime.
- **Test update as a table.** Given a model and a message, assert the next model and the commands. No mocks are needed.
- **Use exhaustive switches.** With TypeScript's strict mode and a union return type, a missing case is a compile error.

## Known uses

- Elm, where the pattern originated and where the runtime enforces it.
- Redux, which credits Elm as an influence in its documentation; a Redux reducer is an update function without built-in commands.
- Elmish for F#, and Fabulous, which applies it to mobile and desktop apps.
- Bubble Tea, a Go framework for terminal user interfaces based on The Elm Architecture.
- Iced, a Rust GUI library inspired by Elm.
- The Composable Architecture for Swift, which draws on Elm and Redux.

## Related patterns

- [Reducer](../reducer/): the pure `(state, action) => state` function at the heart of MVU's update.
- [Flux](../flux/): Facebook's unidirectional architecture with a dispatcher and stores; MVU has one store and no separate dispatcher.
- [Model-View-Controller](../model-view-controller/): mutable model with observers, rather than immutable state and messages.
- [Model-View-ViewModel](../model-view-viewmodel/): mutable view model with two-way bindings; MVU is strictly one-way.
- [Functional Core, Imperative Shell](../functional-core-imperative-shell/): the general design MVU applies, with the runtime as the shell.
- [Pure Function](../pure-function/): what view and update must be.
- [Algebraic Data Type](../algebraic-data-type/): the natural way to type messages and model states.
- [Event Sourcing](../event-sourcing/): a message log in MVU is a small, in-memory cousin of an event store.

## References and further reading

- Evan Czaplicki and contributors, "The Elm Architecture", *An Introduction to Elm*. <https://guide.elm-lang.org/architecture/>
- "Commands and Subscriptions", *An Introduction to Elm*. <https://guide.elm-lang.org/effects/>
- Evan Czaplicki, "A Farewell to FRP", elm-lang.org, 2016. <https://elm-lang.org/news/farewell-to-frp>
- Redux documentation, "Prior Art". <https://redux.js.org/understanding/history-and-design/prior-art>
- Redux documentation, "Three Principles". <https://redux.js.org/understanding/thinking-in-redux/three-principles>
- Elmish documentation. <https://elmish.github.io/elmish/>
- Bubble Tea, Charm. <https://github.com/charmbracelet/bubbletea>
- Point-Free, "The Composable Architecture". <https://github.com/pointfreeco/swift-composable-architecture>
- Wikipedia, "Elm (programming language)". <https://en.wikipedia.org/wiki/Elm_(programming_language)>
