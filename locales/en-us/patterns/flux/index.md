---
title: Flux
slug: flux
category: user-interface
kind: pattern
summary: Route every change to client-side state through a single dispatcher as a plain action object, so data flows in one direction from actions to stores to views.
aliases:
  - Flux Architecture
  - Unidirectional Data Flow
tags:
  - react
  - state-management
  - unidirectional-data-flow
  - front-end
related:
  - model-view-controller
  - model-view-update
  - reducer
  - observer
  - command
  - mediator
  - event-sourcing
  - provider
---

# Flux

## Summary

Flux is an application architecture for client-side user interfaces in which state changes travel in one direction only: a view or a server response creates an action, a single dispatcher hands that action to every store, the stores update themselves, and the views re-render from the stores. Views never write to stores directly, and stores never call each other's setters. Facebook introduced it in 2014 alongside React, and it shaped almost every state library that followed, Redux most visibly.

## Also known as

Flux Architecture. Many people use "[unidirectional data flow](https://en.wikipedia.org/wiki/Unidirectional_data_flow)" as a loose synonym, although that phrase also covers related designs such as [Model-View-Update](../model-view-update/) and Redux.

## Intent

Make the way client-side state changes predictable and traceable by funneling every change through one place, in one direction, as a plain data description of what happened.

## Problem

Picture an online store's web client. A cart badge in the header shows the item count. The product page shows "3 left in stock". A mini-cart drawer lists line items with prices. A promotions banner says "Free shipping unlocked" when the subtotal passes $75.

In the first version, each widget owns a small model object, and the models talk to each other. When you click "Add to cart", the product view calls `cartModel.add(item)`. The cart model updates itself and notifies the header. It also calls `inventoryModel.reserve(sku)`, which notifies the product page. The promotions model listens to the cart model and recomputes the banner, which sometimes calls back into the cart to apply a discount line, which notifies the header again.

This is classic two-way [Model-View-Controller](../model-view-controller/) wiring at scale, and it breaks in familiar ways. A bug report says the badge sometimes shows 2 while the drawer shows 3. To find out why, you have to trace a web of [observer](https://en.wikipedia.org/wiki/Observer_pattern) callbacks across four models, and the order of those callbacks depends on who subscribed first. A promotion that triggers a cart update that triggers another promotion check can loop. Nobody can answer the simple question "what changed, and why?" because changes have no name: they are just method calls scattered through the code.

Facebook described exactly this kind of trouble with its unread-message count, which kept reappearing after users had read their messages. The fix was not a cleverer model. It was a rule about how changes may flow.

## Context and forces

- **Many views depend on overlapping data.** The cart count, the subtotal, and the stock level appear in several places at once and must agree.
- **Changes come from several sources.** User clicks, server responses, WebSocket pushes, and timers all mutate state.
- **Cascading updates are hard to reason about.** When models update other models, the final state depends on callback order.
- **Debugging needs a narrative.** You want a log of named events that explains how the screen reached its current state.
- **Some state depends on other state.** Shipping cost depends on the cart subtotal, so its store must update after the cart store.
- **Ceremony has a cost.** Every change now needs an action type, a dispatch, and a handler. For a small form that is overhead with little payoff.

## Solution

Separate "describing a change" from "applying a change", and force every change through a single choke point.

The participants are:

- **Action**: a plain object with a `type` and a payload, such as `{ type: "cart/item-added", sku: "TEE-RED-M", quantity: 1 }`. An action describes something that happened. It holds no behavior. Helper functions that build actions are called action creators.
- **Dispatcher**: the single hub. It receives each action and delivers it to every registered store callback, synchronously, one action at a time. It refuses to start a new dispatch while one is in progress, which rules out cascades. It also offers `waitFor`, so a store can say "apply the cart store's update before mine".
- **Store**: holds the state and logic for one domain (cart, inventory, shipping). It registers a callback with the dispatcher, updates its own state in response to the actions it cares about, and emits a change event. Stores expose getters only; there are no public setters.
- **View**: renders from store state and subscribes to change events. In Flux terms, a top-level "controller-view" reads from stores and passes data down to child components. Views create actions in response to user input but never touch stores directly.

The rule that ties them together: data flows action, dispatcher, store, view, and back to action. Nothing flows backward. A store cannot dispatch from inside its handler, and a view cannot mutate a store. The dispatcher is a [Mediator](../mediator/) with a narrow contract, and each action is close to a [Command](../command/) object, except that it carries a fact rather than an instruction.

## Structure

```mermaid
flowchart LR
    V[View] -- user input --> AC[Action creator]
    API[Server response] --> AC
    AC -- action --> D[Dispatcher]
    D -- every action --> S1[CartStore]
    D -- every action --> S2[InventoryStore]
    D -- every action --> S3[ShippingStore]
    S3 -. waitFor .-> S1
    S1 -- change event --> V
    S2 -- change event --> V
    S3 -- change event --> V
```

A click in the view calls an action creator, which builds an action and dispatches it. The dispatcher calls every store's registered callback with that action. The shipping store needs the new subtotal, so it calls `waitFor` on the cart store's token before computing. Each store that changed emits a change event, and the views re-read the stores and re-render. Server responses enter the same way, as actions, so they follow the same path as user input.

## Example

The dispatcher below follows the shape of the original Facebook `Dispatcher`: `register`, `dispatch`, `waitFor`, and a guard against nested dispatches.

```typescript
type DispatchToken = string;

export class Dispatcher<A> {
  private callbacks = new Map<DispatchToken, (action: A) => void>();
  private pending = new Set<DispatchToken>();
  private handled = new Set<DispatchToken>();
  private current: A | null = null;
  private dispatching = false;
  private nextId = 1;

  register(callback: (action: A) => void): DispatchToken {
    const token = `store_${this.nextId++}`;
    this.callbacks.set(token, callback);
    return token;
  }

  waitFor(tokens: DispatchToken[]): void {
    if (!this.dispatching) throw new Error("waitFor must be called while dispatching");
    for (const token of tokens) {
      if (this.pending.has(token)) {
        if (!this.handled.has(token)) throw new Error(`Circular waitFor on ${token}`);
        continue;
      }
      this.invoke(token);
    }
  }

  dispatch(action: A): void {
    if (this.dispatching) throw new Error("Cannot dispatch in the middle of a dispatch");
    this.dispatching = true;
    this.current = action;
    this.pending.clear();
    this.handled.clear();
    try {
      for (const token of this.callbacks.keys()) {
        if (!this.pending.has(token)) this.invoke(token);
      }
    } finally {
      this.dispatching = false;
      this.current = null;
    }
  }

  private invoke(token: DispatchToken): void {
    this.pending.add(token);
    this.callbacks.get(token)!(this.current as A);
    this.handled.add(token);
  }
}
```

Actions are a discriminated union, so each store's `switch` is checked by the compiler.

```typescript
export type ShopAction =
  | { type: "cart/item-added"; sku: string; unitPriceCents: number; quantity: number }
  | { type: "cart/item-removed"; sku: string }
  | { type: "inventory/loaded"; stock: Record<string, number> }
  | { type: "checkout/completed"; orderId: string };

export const dispatcher = new Dispatcher<ShopAction>();

export const cartActions = {
  addItem(sku: string, unitPriceCents: number, quantity = 1) {
    dispatcher.dispatch({ type: "cart/item-added", sku, unitPriceCents, quantity });
  },
  removeItem(sku: string) {
    dispatcher.dispatch({ type: "cart/item-removed", sku });
  },
};

export async function loadInventory(): Promise<void> {
  const response = await fetch("/api/inventory");
  const stock = (await response.json()) as Record<string, number>;
  dispatcher.dispatch({ type: "inventory/loaded", stock }); // server data enters as an action too
}
```

Stores share a tiny base class for change notification. Each exposes getters and registers one callback.

```typescript
abstract class Store {
  private listeners = new Set<() => void>();
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  protected emitChange(): void {
    for (const listener of this.listeners) listener();
  }
}

interface LineItem { sku: string; unitPriceCents: number; quantity: number }

class CartStore extends Store {
  private items: ReadonlyArray<LineItem> = [];
  readonly token = dispatcher.register((action) => {
    switch (action.type) {
      case "cart/item-added": {
        const existing = this.items.find((i) => i.sku === action.sku);
        this.items = existing
          ? this.items.map((i) => (i.sku === action.sku ? { ...i, quantity: i.quantity + action.quantity } : i))
          : [...this.items, { sku: action.sku, unitPriceCents: action.unitPriceCents, quantity: action.quantity }];
        this.emitChange();
        break;
      }
      case "cart/item-removed":
        this.items = this.items.filter((i) => i.sku !== action.sku);
        this.emitChange();
        break;
      case "checkout/completed":
        this.items = [];
        this.emitChange();
        break;
    }
  });

  getItems = (): ReadonlyArray<LineItem> => this.items;
  getSubtotalCents = (): number => this.items.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0);
}

export const cartStore = new CartStore();

class ShippingStore extends Store {
  private feeCents = 599;
  readonly token = dispatcher.register((action) => {
    if (action.type.startsWith("cart/") || action.type === "checkout/completed") {
      dispatcher.waitFor([cartStore.token]); // read the subtotal only after the cart has updated
      const next = cartStore.getSubtotalCents() >= 7_500 ? 0 : 599;
      if (next !== this.feeCents) {
        this.feeCents = next;
        this.emitChange();
      }
    }
  });

  getFeeCents = (): number => this.feeCents;
}

export const shippingStore = new ShippingStore();
```

A React view reads stores through `useSyncExternalStore`, which subscribes and re-renders on change. The view only reads state and calls action creators.

```tsx
import { useSyncExternalStore } from "react";

export function MiniCart() {
  const items = useSyncExternalStore(cartStore.subscribe, cartStore.getItems);
  const subtotal = useSyncExternalStore(cartStore.subscribe, cartStore.getSubtotalCents);
  const shipping = useSyncExternalStore(shippingStore.subscribe, shippingStore.getFeeCents);

  return (
    <aside aria-label="Cart">
      <ul>
        {items.map((item) => (
          <li key={item.sku}>
            {item.sku} x {item.quantity}
            <button onClick={() => cartActions.removeItem(item.sku)}>Remove</button>
          </li>
        ))}
      </ul>
      <p>Subtotal: ${(subtotal / 100).toFixed(2)}</p>
      <p>{shipping === 0 ? "Free shipping unlocked" : `Shipping: $${(shipping / 100).toFixed(2)}`}</p>
    </aside>
  );
}
```

Notice what you get for the ceremony. Every change has a name you can log. The shipping fee can never be computed from a stale subtotal, because `waitFor` orders the stores explicitly instead of relying on subscription order. And if a store tried to dispatch from inside its handler, the dispatcher would throw immediately rather than letting a cascade start.

## When to use

- Several views show overlapping data that must stay consistent, such as counts, totals, and status flags.
- State changes come from many sources (user input, server pushes, polling) and you want them all to follow one path.
- You need to answer "how did the screen get into this state?" from a log of named events.
- Derived state in one domain depends on another, and you want that ordering explicit rather than accidental.
- A large team works on the same client, and a uniform, boring shape for changes is worth more than local cleverness.

## When to not use

- Most state is local to one component, such as a form field or an open/closed toggle. Component state is simpler and clearer.
- The app is mostly server data that you fetch, cache, and display. A data-fetching cache library fits that job better than hand-written stores.
- You are starting fresh in React today. A single-store [Reducer](../reducer/) design (Redux or `useReducer` with context) gives the same one-way flow with less machinery, and Facebook's own Flux library is archived.
- Updates are fine-grained and performance-sensitive, and a reactive model such as [Signals](../signals/) would track dependencies for you.
- The team is small and the screen count is low. The action boilerplate will outweigh the debugging benefit.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Every change is a named, loggable action | Boilerplate: action types, creators, and store handlers for each change |
| One direction of flow removes update cascades and order bugs | Indirection makes simple changes take several files to follow |
| `waitFor` makes dependencies between stores explicit | Multiple stores still need manual coordination; `waitFor` chains can grow tangled |
| Views become simple functions of store state | Stores are mutable singletons, which complicates testing and server rendering |
| Server responses and user input follow the same path | Asynchronous workflows have no standard home; teams invent their own conventions |

The central tension is between traceability and directness. Flux makes every change pass through the same gate so that you can see and order it, and the price is that even trivial changes take the long way around. The pattern pays off once the cost of "I don't know why this number is wrong" exceeds the cost of writing an action for every change. Redux tightened the trade by collapsing many stores into one and replacing store mutation with a [Pure Function](../pure-function/) reducer, which removed the need for `waitFor` and made time-travel debugging practical.

## Implementation notes

- **Keep actions as facts.** Name them in the past tense (`item-added`, `checkout-completed`) so they describe what happened. Several stores can react to one fact; an imperative "set cart count" action couples the view to one store's internals.
- **Do async work in action creators, not stores.** Fetch in the creator, then dispatch success or failure actions. Stores stay synchronous and easy to test.
- **Never dispatch from a store handler.** The dispatcher's guard is there for a reason. If a store needs to trigger follow-up work, do it in the action creator after the first dispatch returns.
- **Return immutable snapshots from getters.** `useSyncExternalStore` compares by reference, so a store that mutates its array in place will not re-render the view.
- **Test stores by dispatching.** Create a fresh dispatcher per test, register the store, dispatch a sequence of actions, and assert on the getters.
- **Log at the dispatcher.** One line in `dispatch` gives you a full action log, which is most of what Redux DevTools later productized.
- **Consider fewer stores.** Many Flux codebases drifted toward one store per screen or one store total, which is how Redux arrived.

## Known uses

- Facebook used Flux in its web chat and notification features, and published the `flux` package with the `Dispatcher` used in this example; the repository is now archived.
- Redux describes itself as an evolution of Flux and lists it as prior art.
- Vuex, the earlier official state library for Vue, was explicitly inspired by Flux, Redux, and the Elm Architecture.
- NgRx brings a Redux-style, Flux-descended store to Angular applications.

## Related patterns

- [Model-View-Controller](../model-view-controller/): the architecture Flux was positioned against; Flux replaces two-way model-view links with one-way flow.
- [Model-View-Update](../model-view-update/): the Elm Architecture's take on one-way flow, with a single model and a pure update function.
- [Reducer](../reducer/): the pure function that Redux uses in place of mutable Flux stores.
- [Observer](../observer/): how stores notify views of change.
- [Mediator](../mediator/): the dispatcher is a mediator that all stores talk through.
- [Command](../command/): actions resemble command objects, but describe events rather than instructions.
- [Event Sourcing](../event-sourcing/): the server-side cousin, where a log of events is the source of truth.
- [Provider](../provider/): the usual way to make stores available to a React tree without passing them through props.

## References and further reading

- Facebook, "Flux: An Application Architecture for React", React blog, May 2014. <https://legacy.reactjs.org/blog/2014/05/06/flux.html>
- Facebook, Flux documentation, "In-Depth Overview". <https://facebookarchive.github.io/flux/docs/in-depth-overview>
- Facebook, `flux` repository on GitHub (archived). <https://github.com/facebookarchive/flux>
- Jing Chen and Tom Occhino, "Hacker Way: Rethinking Web App Development at Facebook", talk at F8, 2014. The talk that introduced Flux publicly.
- Redux documentation, "Prior Art". <https://redux.js.org/understanding/history-and-design/prior-art>
- Redux documentation, "Three Principles". <https://redux.js.org/understanding/thinking-in-redux/three-principles>
- Evan Czaplicki and contributors, "The Elm Architecture", An Introduction to Elm. <https://guide.elm-lang.org/architecture/>
- React documentation, "useSyncExternalStore". <https://react.dev/reference/react/useSyncExternalStore>
- Martin Fowler, "GUI Architectures", martinfowler.com, 2006. <https://martinfowler.com/eaaDev/uiArchs.html>
