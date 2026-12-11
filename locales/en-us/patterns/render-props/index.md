---
title: Render Props
slug: render-props
category: user-interface
kind: pattern
summary: A component shares its state and behavior by calling a function prop that returns the markup to render, so the caller decides what the output looks like.
aliases:
  - Render Prop
  - Function as Child
  - Children as a Function
tags:
  - react
  - components
  - composition
  - inversion-of-control
related:
  - higher-order-component
  - compound-components
  - container-presentational-components
  - higher-order-function
  - inversion-of-control
  - template-method
  - strategy
  - closure
---

# Render Props

## Summary

A render prop is a prop whose value is a function that returns UI. A component that owns some state or behavior (a timer, a mouse position, a fetch, a selection) calls that function with its current state and renders whatever comes back. The component supplies the logic; the caller supplies the markup. Michael Jackson popularized the technique in 2017, the React documentation later gave it a page of its own, and it became the main alternative to higher-order components until hooks took over most of its uses.

## Also known as

Render Prop, Function as Child, Children as a Function. The last two names describe the common variant where the function is passed as `children` instead of as a prop named `render`.

## Intent

Share stateful logic between components by handing the caller a function hook into rendering, so the logic is reused while the caller keeps full control of the output.

## Problem

Consider the checkout flow of a ticketing site. When a customer picks seats for a concert, the seats are held for ten minutes. The hold appears in three places, and each looks different. The site header shows a small pill: "Seats held 8:42". The checkout page shows a progress bar that turns red under one minute, plus a "Need more time?" button that extends the hold once. And the seat map shows nothing until the hold expires, at which point it overlays "Your hold expired. Choose seats again."

All three need the same logic: compute the remaining time from a server-supplied expiry, tick every second, stop ticking when the component unmounts, call the extend endpoint and pick up the new expiry, and announce expiry exactly once. Writing that three times invites three slightly different bugs: one leaks an interval, one drifts because it counts ticks instead of comparing against the clock, one fires the expiry callback twice.

You could build a `HoldTimer` component with props for every visual variant (`variant="pill" | "bar" | "overlay"`), but every new placement would mean another variant and another branch inside the shared component. You could write a [Higher-Order Component](../higher-order-component/) `withHoldTimer`, but then the timer's values arrive as props injected from outside, the parent cannot easily pass a hold ID per instance, and the names `remainingMs` and `extend` might collide with props the component already has. What you want is to share the ticking logic and leave every pixel to the caller.

## Context and forces

- **Logic repeats, markup does not.** The same state machine needs very different visuals in different places.
- **The shared component should not grow a variant per use.** Every new layout option inside it is a branch you maintain forever.
- **Callers need the values, not a finished widget.** They want `remainingMs` and `extend` to build their own UI.
- **Configuration differs per instance.** Each hold has its own ID and expiry, which should be ordinary props, not HOC configuration.
- **Explicit data flow is valuable.** You want to see, at the call site, where `remainingMs` comes from.
- **Nesting has a cost.** Several render-prop components used together produce deeply indented "callback pyramid" JSX.

## Solution

Build a component that owns the logic and renders nothing of its own. Instead, it accepts a function prop and calls it with its state.

The participants are:

- **Render-prop component (the provider of logic)**: holds the state, runs the effects, and exposes a small, typed object of values and actions. Its render method returns `props.children(state)` or `props.render(state)`.
- **Render function (the caller's markup)**: a function from that state object to UI. It is usually written inline at the call site, as a [closure](https://en.wikipedia.org/wiki/Closure_(computer_programming)) over the caller's own props and state.
- **State object**: the contract between the two. Keep it small and stable: values the caller needs to draw, plus functions it may call.

This is [inversion of control](https://en.wikipedia.org/wiki/Inversion_of_control) at the rendering step. The shared component calls back into the caller's code at exactly one point, "now render this", much like a [Template Method](../template-method/) defers one step to a subclass, except the deferred step is a function passed in at run time, which makes it closer to [Strategy](../strategy/).

## Structure

```mermaid
sequenceDiagram
    participant Parent as CheckoutPage
    participant Timer as HoldTimer
    participant Fn as Render function
    Parent->>Timer: render with holdId, expiresAt, children
    loop every second
        Timer->>Timer: recompute remainingMs
        Timer->>Fn: children({ remainingMs, expired, extend })
        Fn-->>Timer: progress bar markup
    end
    Fn->>Timer: extend() on button click
    Timer->>Timer: update expiresAt from server
```

The parent renders `HoldTimer` with ordinary props and an inline function as children. Each second, the timer recomputes its state and calls the function, which returns whatever markup the parent wants. When the user clicks "Need more time?", the parent's markup calls `extend`, which the timer supplied; the timer talks to the server and updates its own state, and the next call to the function reflects the new expiry.

## Example

The render-prop component owns all the timing logic.

```tsx
import { useEffect, useRef, useState, type ReactNode } from "react";

export interface HoldState {
  remainingMs: number;
  expired: boolean;
  canExtend: boolean;
  extending: boolean;
  extend: () => Promise<void>;
}

interface HoldTimerProps {
  holdId: string;
  expiresAt: Date;
  onExpire?: () => void;
  children: (hold: HoldState) => ReactNode;
}

export function HoldTimer({ holdId, expiresAt: initialExpiry, onExpire, children }: HoldTimerProps) {
  const [expiresAt, setExpiresAt] = useState(initialExpiry);
  const [now, setNow] = useState(() => Date.now());
  const [extended, setExtended] = useState(false);
  const [extending, setExtending] = useState(false);
  const expiredNotified = useRef(false);

  const remainingMs = Math.max(0, expiresAt.getTime() - now);
  const expired = remainingMs === 0;

  useEffect(() => {
    if (expired) return;
    const id = setInterval(() => setNow(Date.now()), 1_000); // compare with the clock, never count ticks
    return () => clearInterval(id);
  }, [expired]);

  useEffect(() => {
    if (expired && !expiredNotified.current) {
      expiredNotified.current = true;
      onExpire?.();
    }
  }, [expired, onExpire]);

  const extend = async () => {
    if (extended || expired) return;
    setExtending(true);
    try {
      const res = await fetch(`/api/holds/${holdId}/extend`, { method: "POST" });
      if (!res.ok) throw new Error(`Extend failed: HTTP ${res.status}`);
      const body = (await res.json()) as { expiresAt: string };
      setExpiresAt(new Date(body.expiresAt));
      setExtended(true);
    } finally {
      setExtending(false);
    }
  };

  return <>{children({ remainingMs, expired, canExtend: !extended && !expired, extending, extend })}</>;
}

export const formatClock = (ms: number) => {
  const total = Math.ceil(ms / 1_000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};
```

Three callers, three looks, one implementation. The header pill:

```tsx
export function HeaderHoldPill({ hold }: { hold: { id: string; expiresAt: Date } }) {
  return (
    <HoldTimer holdId={hold.id} expiresAt={hold.expiresAt}>
      {({ remainingMs, expired }) =>
        expired ? null : <span className="pill">Seats held {formatClock(remainingMs)}</span>
      }
    </HoldTimer>
  );
}
```

The checkout page, with a progress bar and the extend button:

```tsx
const HOLD_MS = 10 * 60 * 1_000;

export function CheckoutHoldBanner({ hold, onExpire }: { hold: { id: string; expiresAt: Date }; onExpire: () => void }) {
  return (
    <HoldTimer holdId={hold.id} expiresAt={hold.expiresAt} onExpire={onExpire}>
      {({ remainingMs, expired, canExtend, extending, extend }) => (
        <div className={remainingMs < 60_000 ? "hold hold--urgent" : "hold"}>
          <progress max={HOLD_MS} value={remainingMs} aria-label="Time left to complete checkout" />
          <span>{expired ? "Hold expired" : `${formatClock(remainingMs)} left`}</span>
          {canExtend && (
            <button onClick={() => void extend()} disabled={extending}>
              {extending ? "Extending..." : "Need more time?"}
            </button>
          )}
        </div>
      )}
    </HoldTimer>
  );
}
```

And the seat map overlay, which only cares about expiry and closes over its own `onReset` prop:

```tsx
export function SeatMapHoldGuard({ hold, onReset, children }: {
  hold: { id: string; expiresAt: Date };
  onReset: () => void;
  children: ReactNode;
}) {
  return (
    <HoldTimer holdId={hold.id} expiresAt={hold.expiresAt}>
      {({ expired }) => (
        <div className="seat-map">
          {children}
          {expired && (
            <div role="alertdialog" className="overlay">
              <p>Your hold expired. Choose seats again.</p>
              <button onClick={onReset}>Start over</button>
            </div>
          )}
        </div>
      )}
    </HoldTimer>
  );
}
```

The custom hook version of the same logic, `useHold(holdId, expiresAt)` returning `HoldState`, would let each caller write `const hold = useHold(...)` and skip the nesting. In new code that is usually the better choice. The render-prop form remains useful when the logic needs to live in the tree, for example to render a boundary, scope a context, or be used from code that cannot call hooks.

## When to use

- Several places need the same stateful logic with entirely different markup.
- The caller should see, at the call site, which values it uses and where they come from.
- The shared logic must sit in the component tree, for example to provide context to the rendered output, measure a DOM node, or render a portal.
- You are writing a library that must support class components or callers that cannot use hooks.
- You want per-instance configuration through ordinary props rather than HOC factory arguments.

## When to not use

- In function components where a custom hook can return the same state. A hook avoids an extra component and the nested JSX.
- When you would nest three or more render-prop components. The indentation pyramid hurts readability; combine them in a hook or one composite component.
- When the caller always renders the same thing. Then a normal component with props is simpler.
- For a related set of subcomponents that share implicit state, such as tabs or menus. [Compound Components](../compound-components/) express that more naturally.
- In hot paths where the inline function defeats memoization of a pure child and the extra renders are measurable.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Caller controls every pixel of output | Nested render props produce deep, hard-to-read JSX |
| Data flow is explicit at the call site, with no hidden injected props | Inline functions are new on every render, which defeats `React.memo` on children |
| No prop-name collisions, unlike stacked HOCs | The shared component cannot easily be used outside rendering, for example in an event handler |
| Per-instance configuration through normal props | Hooks now cover most of the same ground with less ceremony |
| Works with class components and in the tree (boundaries, portals, context) | The shape of the state object is an API you must keep stable |

The central tension is between flexibility and readability. Render props give the caller complete control and make data flow visible, which is a real improvement over [Higher-Order Components](../higher-order-component/). But each render prop adds a level of indentation and a closure, and combining several quickly becomes a pyramid. Hooks resolved most of this for function components by letting you call the logic directly. Keep render props for cases where the shared piece genuinely needs to be a component in the tree.

## Implementation notes

- **Pick one convention.** Use either `children` as a function or a prop named `render`, and stick to it across a codebase. `children` reads better in JSX; a named prop allows several render slots, such as `renderItem` and `renderEmpty`.
- **Type the render function strictly.** `children: (state: HoldState) => ReactNode` gives callers full autocomplete and stops them from passing plain elements by mistake.
- **Keep the state object small.** Expose values and actions, not setters for internal state. The smaller the contract, the freer you are to change the implementation.
- **Mind `PureComponent` and `React.memo`.** A render prop defined inline is a new function each render, so a memoized render-prop component re-renders anyway. Define the function once if that matters.
- **Use the clock, not tick counts.** Any timer component should recompute from `Date.now()`, because intervals drift and pause in background tabs.
- **Test through the render function.** Render the component with a function that captures the state it receives, then assert on that state as time advances under fake timers.

## Known uses

- React's Context API, as introduced in React 16.3, exposed `<Context.Consumer>`, which takes a function as its child.
- React Router versions 4 and 5 supported `render` and `children` function props on `<Route>`.
- Formik's `<Formik>` component accepts a function as children that receives form state and handlers.
- Downshift, an accessible autocomplete library, was built around a render prop before adding hooks.
- React Motion and react-virtualized used render props to let callers draw animated or virtualized items.

## Related patterns

- [Higher-Order Component](../higher-order-component/): the other pre-hooks reuse technique; it injects props from outside where render props let the caller pull them in.
- [Compound Components](../compound-components/): share implicit state among several cooperating children instead of passing state to one function.
- [Container-Presentational Components](../container-presentational-components/): a render-prop component is a container whose presentational part is chosen per call site.
- [Higher-Order Function](../higher-order-function/): a render-prop component is a component that takes a function.
- [Inversion of Control](../inversion-of-control/): the shared component calls the caller's code, not the other way round.
- [Template Method](../template-method/) and [Strategy](../strategy/): the class-based ancestors of "defer one step to someone else".
- [Closure](../closure/): the render function closes over the caller's props, which is what makes inline use so convenient.

## References and further reading

- React documentation (legacy), "Render Props". <https://legacy.reactjs.org/docs/render-props.html>
- Michael Jackson, "Use a Render Prop!", React Training blog, 2017.
- React documentation, "Reusing Logic with Custom Hooks". <https://react.dev/learn/reusing-logic-with-custom-hooks>
- React documentation (legacy), "Introducing Hooks". <https://legacy.reactjs.org/docs/hooks-intro.html>
- Kent C. Dodds, "Inversion of Control", kentcdodds.com. <https://kentcdodds.com/blog/inversion-of-control>
- Lydia Hallie and Addy Osmani, "Render Props Pattern", in *Learning Patterns*, patterns.dev.
- Formik documentation, "<Formik />". <https://formik.org/docs/api/formik>
- Downshift repository on GitHub. <https://github.com/downshift-js/downshift>
- Wikipedia, "Inversion of control". <https://en.wikipedia.org/wiki/Inversion_of_control>
