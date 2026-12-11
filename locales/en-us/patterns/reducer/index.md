---
title: Reducer
slug: reducer
category: functional
kind: pattern
summary: Compute the next state of a piece of data as a pure function of the current state and one action, so every change is explicit, replayable, and easy to test.
aliases:
  - Reducer function
  - Update function
  - State transition function
tags:
  - functional-programming
  - state-management
  - immutability
  - redux
related:
  - fold
  - flux
  - model-view-update
  - event-sourcing
  - pure-function
  - finite-state-machine
  - algebraic-data-type
  - immutable-object
---

# Reducer

## Summary

A reducer is a function with the shape `(state, action) => nextState`. It takes the current state and one description of something that happened, and returns a new state without mutating the old one or touching the outside world. Because it is pure, you can replay a list of actions through it, test it with plain values, and reason about every state change in one place.

## Also known as

Reducer function, update function (the name used by the Elm Architecture), state transition function. In event-sourced systems the same function is often called `apply`, `evolve`, or `when`.

## Intent

Centralize every change to a piece of state in a single [pure function](../pure-function/) that maps the old state and an action to the new state, so that state changes are explicit, ordered, deterministic, and replayable.

## Problem

Picture the order screen of a warehouse management tool. An order can have lines added and removed, a discount code applied, a shipping address set, and then it moves through `draft`, `submitted`, `picking`, `shipped`, and `canceled`. The first version kept the order in a mutable object, and every button handler, websocket listener, and retry callback changed it directly:

```typescript
order.lines.push(line);
order.totalCents += line.unitPriceCents * line.quantity;
if (socketMessage.type === "picked") order.status = "picking";
```

Six months later the bugs are hard to pin down. A websocket update arrives while a user edits a line, and the total no longer matches the lines. An order shows as `shipped` with a pending discount change. Support asks "how did this order get into this state?" and nobody can say, because the changes are spread across fifteen files and none of them leaves a trace. Tests need a fake DOM, a fake socket, and careful timing, because the logic that decides the next state is tangled with the code that reacts to events.

What you want is one place that answers the question "given this order and this event, what is the order now?", with no hidden inputs and no side effects.

## Context and forces

- **State changes come from many sources.** User input, server pushes, timers, and retries all want to change the same data.
- **Order matters.** Applying "remove line" before "add line" gives a different result than the reverse, so changes must be sequenced.
- **You need to explain the current state.** Debugging, auditing, and support all benefit from knowing which changes produced it.
- **Invariants span fields.** The total must match the lines; a shipped order must not accept new lines. Scattered mutations break cross-field rules.
- **Tests should be cheap.** The rules for changing state are the most valuable logic to test and should not need infrastructure.
- **Side effects are unavoidable somewhere.** You still have to call APIs, write to storage, and update the screen.
- **Copying data costs something.** Returning new state instead of mutating it costs allocations and some extra code.

## Solution

Describe every change as an **action**: a plain data value, usually an object with a `type` field and a payload, such as `{ type: "lineAdded", line }`. Write one **reducer** that accepts the current state and an action and returns the next state. The reducer must be pure: no I/O, no randomness, no clock reads, no mutation of its arguments. Anything it needs, such as a timestamp or a generated ID, arrives inside the action.

The name comes from [fold](https://en.wikipedia.org/wiki/Fold_(higher-order_function)), which many languages call `reduce`. The reducer is exactly the step function you would pass to `Array.prototype.reduce`: folding a list of actions over an initial state with the reducer yields the final state. That identity is the source of most of the pattern's power. Replaying history, rebuilding state from an event log, and time-travel debugging are all the same `reduce` call.

The participants are:

- **State**: an immutable value (see [Immutable Object](../immutable-object/)) holding everything the reducer governs.
- **Action**: a description of what happened, best modeled as an [algebraic data type](../algebraic-data-type/) (in TypeScript, a discriminated union) so the compiler knows every case.
- **Reducer**: the pure function `(state, action) => state`. Usually a `switch` on the action type, delegating to small helpers.
- **Store or runner** (optional): the impure shell that holds the current state, accepts dispatched actions, runs the reducer, and notifies subscribers. In event-sourced code, the runner is a loop over stored events.
- **Effect handlers** (outside the reducer): the code that talks to the network, storage, or screen, reacting to state changes or dispatching new actions.

This split is a small instance of [Functional Core, Imperative Shell](../functional-core-imperative-shell/): the reducer is the core, the store and effect handlers are the shell.

## Structure

```mermaid
flowchart LR
    UI[UI events] --> D[dispatch action]
    WS[Server push] --> D
    T[Timers] --> D
    D --> R["reducer(state, action)"]
    S[(Current state)] --> R
    R --> N[(Next state)]
    N --> S
    N --> V[Subscribers: view, persistence, effects]
    V -.->|may dispatch| D
```

Every source of change produces an action and dispatches it. The runner passes the current state and the action to the reducer, stores the returned value as the new current state, and notifies subscribers. Subscribers render, persist, or start side effects, and any result they produce comes back as another action. Changes therefore flow in one direction, and the reducer is the only place where the shape of the state is decided.

## Example

The domain is the order from the problem. Actions are a discriminated union, and the state uses a union for status so the reducer can refuse illegal transitions.

```typescript
type OrderStatus = "draft" | "submitted" | "picking" | "shipped" | "canceled";

interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

interface OrderState {
  readonly id: string;
  readonly status: OrderStatus;
  readonly lines: readonly OrderLine[];
  readonly discountPercent: number;
  readonly submittedAt: string | null;
  readonly trackingNumber: string | null;
}

type OrderAction =
  | { type: "lineAdded"; line: OrderLine }
  | { type: "lineRemoved"; sku: string }
  | { type: "discountApplied"; code: string; percent: number }
  | { type: "submitted"; at: string }
  | { type: "pickingStarted" }
  | { type: "shipped"; trackingNumber: string }
  | { type: "canceled"; reason: string };

export const initialOrder = (id: string): OrderState => ({
  id,
  status: "draft",
  lines: [],
  discountPercent: 0,
  submittedAt: null,
  trackingNumber: null,
});

function assertNever(value: never): never {
  throw new Error(`Unhandled action: ${JSON.stringify(value)}`);
}

export function orderReducer(state: OrderState, action: OrderAction): OrderState {
  switch (action.type) {
    case "lineAdded": {
      if (state.status !== "draft") return state;
      const existing = state.lines.find((l) => l.sku === action.line.sku);
      const lines = existing
        ? state.lines.map((l) =>
            l.sku === action.line.sku ? { ...l, quantity: l.quantity + action.line.quantity } : l,
          )
        : [...state.lines, action.line];
      return { ...state, lines };
    }
    case "lineRemoved":
      if (state.status !== "draft") return state;
      return { ...state, lines: state.lines.filter((l) => l.sku !== action.sku) };
    case "discountApplied":
      if (state.status !== "draft") return state;
      return { ...state, discountPercent: Math.min(Math.max(action.percent, 0), 50) };
    case "submitted":
      if (state.status !== "draft" || state.lines.length === 0) return state;
      return { ...state, status: "submitted", submittedAt: action.at };
    case "pickingStarted":
      return state.status === "submitted" ? { ...state, status: "picking" } : state;
    case "shipped":
      return state.status === "picking"
        ? { ...state, status: "shipped", trackingNumber: action.trackingNumber }
        : state;
    case "canceled":
      return state.status === "shipped" ? state : { ...state, status: "canceled" };
    default:
      return assertNever(action);
  }
}

// Derived data is computed from state, never stored beside it.
export const orderTotalCents = (order: OrderState): number => {
  const gross = order.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  return Math.round(gross * (1 - order.discountPercent / 100));
};
```

A few details matter. The reducer returns the same `state` reference when an action does not apply, which lets subscribers skip work with a cheap identity check. The timestamp for `submitted` arrives in the action, so the reducer never calls `Date.now()`. The `default` branch passes the action to `assertNever`, so adding a new action type without handling it is a compile error. The total is derived, which removes the "total does not match lines" bug class entirely.

Because the reducer is a fold step, rebuilding an order from a stored history is one line:

```typescript
const history: OrderAction[] = [
  { type: "lineAdded", line: { sku: "MUG-RED", quantity: 2, unitPriceCents: 1_250 } },
  { type: "lineAdded", line: { sku: "TEA-EARL", quantity: 1, unitPriceCents: 899 } },
  { type: "discountApplied", code: "SPRING10", percent: 10 },
  { type: "submitted", at: "2026-03-14T09:30:00Z" },
  { type: "pickingStarted" },
];

const order = history.reduce(orderReducer, initialOrder("ord-1042"));
console.log(order.status, orderTotalCents(order)); // "picking" 3059
```

For a live application, a small store holds the current value and runs the reducer on every dispatch. This is the impure shell; it is about twenty lines and has no business rules in it.

```typescript
type Listener<S> = (state: S, previous: S) => void;

export function createStore<S, A>(reducer: (state: S, action: A) => S, initial: S) {
  let state = initial;
  const listeners = new Set<Listener<S>>();

  return {
    getState: (): S => state,
    dispatch(action: A): void {
      const previous = state;
      state = reducer(state, action);
      if (state !== previous) listeners.forEach((listen) => listen(state, previous));
    },
    subscribe(listener: Listener<S>): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const store = createStore(orderReducer, initialOrder("ord-2001"));

store.subscribe((next, prev) => {
  if (next.status === "submitted" && prev.status === "draft") {
    // Side effect lives outside the reducer.
    void fetch(`/api/orders/${next.id}/submit`, { method: "POST" });
  }
});

store.dispatch({ type: "lineAdded", line: { sku: "KETTLE-01", quantity: 1, unitPriceCents: 4_999 } });
store.dispatch({ type: "submitted", at: new Date().toISOString() });
store.dispatch({ type: "lineAdded", line: { sku: "MUG-RED", quantity: 1, unitPriceCents: 1_250 } }); // ignored
```

Testing the rules needs no store, no network, and no clock:

```typescript
import assert from "node:assert/strict";

const shipped = [
  { type: "lineAdded", line: { sku: "A", quantity: 1, unitPriceCents: 100 } },
  { type: "submitted", at: "2026-01-01T00:00:00Z" },
  { type: "pickingStarted" },
  { type: "shipped", trackingNumber: "1Z999" },
] satisfies OrderAction[];

const finalState = shipped.reduce(orderReducer, initialOrder("t-1"));
assert.equal(finalState.status, "shipped");
assert.equal(orderReducer(finalState, { type: "canceled", reason: "late" }), finalState);
```

As the state grows, split it. Each slice gets its own reducer, and a parent reducer delegates, which is what Redux's `combineReducers` does:

```typescript
interface WarehouseState { readonly orders: Readonly<Record<string, OrderState>> }
type WarehouseAction = { type: "order"; orderId: string; action: OrderAction };

function warehouseReducer(state: WarehouseState, wa: WarehouseAction): WarehouseState {
  const current = state.orders[wa.orderId] ?? initialOrder(wa.orderId);
  const next = orderReducer(current, wa.action);
  return next === current ? state : { ...state, orders: { ...state.orders, [wa.orderId]: next } };
}
```

## When to use

- Several sources (user input, server pushes, timers) change the same piece of state and you need one authoritative place for the rules.
- You need to explain, audit, or replay how state was reached, for example to reproduce a bug from a recorded action log.
- The state has invariants that span fields or a lifecycle with legal and illegal transitions.
- You use [Event Sourcing](../event-sourcing/) and need to rebuild an aggregate or a projection from its events.
- You build a user interface with a unidirectional data flow, such as [Flux](../flux/), Redux, React's `useReducer`, or [Model-View-Update](../model-view-update/).
- You want the most important logic covered by fast, deterministic unit tests on plain values.

## When to not use

- The state is local and trivial, such as a single toggle or a text field. A plain variable or `useState` is clearer than an action type and a switch.
- Most of the work is side effects (calling APIs, streaming files) with little state logic. A reducer would be an empty pass-through and the real complexity would sit elsewhere.
- State is very large and changes at high frequency, such as a physics simulation or a large editable grid, where copying on every change is measurably too slow and structural sharing libraries do not close the gap.
- The team would route every trivial change through global actions, producing boilerplate and a [God Object](../god-object/) of state. Keep reducers scoped to data that genuinely needs central rules.
- You need behavior that varies by object identity and encapsulated mutable state, which is the home ground of the object-oriented [State](../state/) pattern.

## Trade-offs

| Pros | Cons |
| --- | --- |
| All state transitions live in one pure function, easy to read and review | Every change needs an action type, a case, and often a helper: more ceremony than direct mutation |
| Deterministic and trivially unit-testable with plain values | Immutable updates of deep structures are verbose without helpers |
| Action logs enable replay, time-travel debugging, and audit | Copying state costs allocations; large states need structural sharing |
| Illegal transitions can be refused centrally, and exhaustiveness checked by the compiler | Side effects must be designed separately (middleware, effects, subscribers), which adds concepts |
| Composes: slice reducers combine into larger ones | A single global store can become a dumping ground for unrelated state |

The central tension is between explicitness and directness. Writing `order.lines.push(line)` is shorter and more obvious than dispatching an action and handling it in a switch. The reducer pays off only when the rules for changing state are numerous, shared across sources, or need to be explained after the fact. Use it where those conditions hold, keep each reducer small and focused on one slice of state, and leave simple local state as simple local state.

## Implementation notes

- **Keep reducers pure.** No `fetch`, no `Date.now()`, no `Math.random()`, no logging that matters. Pass timestamps and IDs in the action. A test that runs the same action twice and gets different results means the reducer has a hidden input.
- **Never mutate.** Return new objects for every changed path and reuse references for unchanged ones. Mutating the incoming state breaks identity checks, memoized selectors, and replay. Libraries like Immer let you write mutating-looking code that produces immutable results.
- **Name actions as facts.** `lineAdded` and `submitted` describe what happened; the reducer decides what that means. Commands such as `addLine` belong before the reducer, where validation and effects happen (see [Command](../command/)). In event-sourced code this distinction is mandatory: events are facts that already occurred, so the reducer must not reject them.
- **Decide how to handle invalid actions.** In a UI store, ignoring an action that does not apply (returning `state`) is usually right. In a domain model, validate commands before turning them into events, and keep the event reducer total.
- **Model status as a union.** Reducers combine naturally with a [Finite-State Machine](../finite-state-machine/) and with [Make Illegal States Unrepresentable](../make-illegal-states-unrepresentable/): a tagged state type makes illegal transitions harder to express.
- **Derive, do not duplicate.** Store the minimal state and compute totals, counts, and filtered lists with selector functions, memoized if they are expensive.
- **Handle effects outside.** Common shapes are subscribers that react to state changes (as in the example), middleware that intercepts actions (Redux thunks and sagas), and reducers that return `[state, effects]` pairs for a runtime to execute (Elm's `Cmd`). The last keeps the reducer pure while making effects testable data.
- **Snapshot long histories.** Replaying thousands of events on every load is slow. Save the folded state periodically and replay only the tail, as described in [Snapshot](../snapshot-event-sourcing/).
- **Version the state shape.** If states or action logs are persisted, plan migrations, because an old log replayed through a new reducer may produce surprises.

## Known uses

- Redux, the JavaScript state container, is built around reducers and documents the purity and immutability rules in its style guide.
- React provides the `useReducer` hook for component state managed by a reducer.
- The Elm Architecture uses an `update` function that maps a message and a model to a new model (plus commands), the same pattern with effects returned as data.
- NgRx (for Angular) and Vuex's mutations follow the same model, and Redux Toolkit's `createSlice` generates reducers with Immer.
- Event-sourcing frameworks rebuild aggregates by folding events: Axon Framework uses event sourcing handlers, and the "decider" style popularized in the F# community defines an `evolve` function with exactly the reducer shape.
- `Array.prototype.reduce` in JavaScript, `foldl` in Haskell, and `Iterator::fold` in Rust all take a reducer as their step function.

## Related patterns

- [Fold](../fold/): the general recursion scheme; a reducer is the step function you hand to a fold, applied over time instead of over a list.
- [Flux](../flux/): the unidirectional architecture whose stores Redux reimagined as a single reducer, without a separate dispatcher.
- [Model-View-Update](../model-view-update/): the Elm Architecture, in which the update function is a reducer that can also return effects.
- [Event Sourcing](../event-sourcing/): stores events instead of state; the current state is the reducer folded over the event stream.
- [Pure Function](../pure-function/): the property that makes a reducer replayable and testable.
- [Finite-State Machine](../finite-state-machine/): a reducer over a tagged status is a transition function; the machine view helps you enumerate legal transitions.
- [State](../state/): the object-oriented alternative, where an object changes its own behavior by swapping state objects, instead of a function computing the next value.
- [Command](../command/): commands request a change and may be rejected; the reducer applies the resulting facts.
- [Algebraic Data Type](../algebraic-data-type/): the natural way to type actions and state so the compiler checks every case.

## References and further reading

- Redux documentation, "Redux Fundamentals, Part 3: State, Actions, and Reducers". <https://redux.js.org/tutorials/fundamentals/part-3-state-actions-reducers>
- Redux documentation, "Redux Style Guide". <https://redux.js.org/style-guide/>
- React documentation, "useReducer". <https://react.dev/reference/react/useReducer>
- Evan Czaplicki and contributors, "The Elm Architecture", An Introduction to Elm. <https://guide.elm-lang.org/architecture/>
- Graham Hutton, "A tutorial on the universality and expressiveness of fold", *Journal of Functional Programming*, volume 9, issue 4, 1999.
- Martin Fowler, "Event Sourcing", martinfowler.com, 2005. <https://martinfowler.com/eaaDev/EventSourcing.html>
- MDN Web Docs, "Array.prototype.reduce()". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce>
- Gary Bernhardt, "Boundaries", talk, 2012. Introduces the functional core, imperative shell split that reducers embody. <https://www.destroyallsoftware.com/talks/boundaries>
- Wikipedia, "Fold (higher-order function)". <https://en.wikipedia.org/wiki/Fold_(higher-order_function)>
