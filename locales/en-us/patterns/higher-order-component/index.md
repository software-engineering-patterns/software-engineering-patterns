---
title: Higher-Order Component
slug: higher-order-component
category: user-interface
kind: pattern
summary: A function that takes a component and returns a new component that wraps it, adding data, behavior, or checks without changing the original.
aliases:
  - HOC
  - Component Enhancer
tags:
  - react
  - components
  - composition
  - code-reuse
related:
  - higher-order-function
  - decorator
  - render-props
  - container-presentational-components
  - provider
  - mixin
  - function-composition
---

# Higher-Order Component

## Summary

A higher-order component (HOC) is a function that takes a component and returns a new component. The returned component renders the original, usually with extra props injected, and can add behavior around it: reading shared data, checking permissions, tracking analytics, or catching errors. The idea is the [higher-order function](https://en.wikipedia.org/wiki/Higher-order_function) applied to UI components. HOCs were the main way to share logic between React class components from 2015 until hooks arrived in 2019, and you still meet them in libraries and older codebases.

## Also known as

HOC, Component Enhancer, Wrapper Component. Some libraries call a configured HOC factory an "enhancer" or a "connector".

## Intent

Reuse cross-cutting component logic by wrapping components in a function, so that the logic lives in one place and the wrapped components stay unaware of how their extra props were obtained.

## Problem

Consider the internal support tool of an online store. Support agents see a dozen panels: order lookup, refund issuing, address correction, account notes, fraud flags. Every panel needs the same three things. It needs the signed-in agent. It must hide itself, or show a "you do not have access" message, unless the agent holds a specific permission such as `refunds:issue`. And it must send a "panel viewed" analytics event when it mounts, tagged with the panel name.

In the first version every panel does this itself. Each one reads the session, checks the permission with slightly different code, and fires the analytics event in its own effect. Then security asks that permission denials be logged. Product asks for the panel name on every analytics event to follow a new naming scheme. Twelve panels need the same edit, and two of them get it wrong.

In the class-component era there was no clean way to share this. React's early `createClass` mixins let several sources write to the same component's state and lifecycle methods, which caused name clashes and hidden dependencies; the React team eventually published "Mixins Considered Harmful" to steer people away. Inheritance from a shared base panel class tied every panel to one hierarchy. What you want is a way to say "this panel requires `refunds:issue`" once, declaratively, and have the check, the logging, and the session wiring happen around it.

## Context and forces

- **The same concern appears in many components.** Authentication, permissions, analytics, feature flags, and data subscriptions cut across features.
- **Components should stay focused.** A refund form should be about refunds, not about session plumbing.
- **Composition beats inheritance.** React deliberately has no component inheritance story, and [mixins](https://en.wikipedia.org/wiki/Mixin) proved fragile.
- **Type safety matters.** Injected props must disappear from the outer component's prop type, or callers will be asked for props they cannot provide.
- **Wrappers are invisible at the call site.** Whatever the HOC does is hidden from the code that renders the component, which helps and hurts.
- **Hooks now exist.** In function components, a custom hook usually solves the same problem with less indirection.

## Solution

Write a function that receives a component and returns a new one.

```text
enhance: (Wrapped: Component<P>) => Component<P minus injected props>
```

The participants are:

- **Wrapped component**: the original component. It declares the props it needs, including the ones the HOC will inject, and knows nothing about the HOC.
- **Higher-order component**: the function. It defines and returns an inner component that obtains the extra data (from context, a store, or a subscription), decides whether and how to render, and renders the wrapped component with its own props plus the injected ones.
- **Enhanced component**: the returned component. Callers render it like any other, passing only the props the HOC does not supply.
- **HOC factory** (optional): a function that takes configuration and returns a HOC, such as `withPermission("refunds:issue")`. This lets HOCs be configured and then composed.

The rules that keep HOCs sane come straight from the React documentation: do not mutate the wrapped component, pass through unrelated props, set a display name for debugging, and apply HOCs outside render so the component identity stays stable.

A HOC is the UI form of the [Decorator](../decorator/) pattern: it keeps the interface (a component), wraps an instance of it, and adds behavior before or after delegating.

## Structure

```mermaid
flowchart LR
    Caller["Caller renders SecureRefundPanel with orderId"] --> U[withCurrentAgent]
    U --> A[withPermission]
    A --> T[withPanelTracking]
    T --> W[RefundPanel]
    Ctx[(Session context)] -.-> U
    Analytics[(Analytics client)] -.-> T
```

Each HOC adds one layer around the component. The caller renders the outermost enhanced component and passes only `orderId`. `withCurrentAgent` reads the session and injects `agent`. `withPermission` checks the agent's permissions and renders a denial instead of the panel when needed. `withPanelTracking` fires the analytics event, and because it sits inside the permission check, it only counts views that were allowed. The innermost `RefundPanel` receives `orderId` and `agent` and renders the form.

## Example

The session and analytics pieces are assumed to exist elsewhere in the app.

```tsx
import { createContext, useContext, useEffect, type ComponentType } from "react";

export interface Agent {
  id: string;
  name: string;
  permissions: ReadonlySet<string>;
}

export const SessionContext = createContext<Agent | null>(null);
declare const analytics: { track(event: string, properties: Record<string, string>): void };
declare const auditLog: { permissionDenied(agentId: string, permission: string): void };

const nameOf = (c: { displayName?: string; name: string }) => c.displayName || c.name || "Component";
```

The first HOC injects the signed-in agent. Its output type removes `agent` from the props, so callers are never asked for it.

```tsx
export interface WithAgentProps {
  agent: Agent;
}

export function withCurrentAgent<P extends WithAgentProps>(Wrapped: ComponentType<P>) {
  function WithCurrentAgent(props: Omit<P, keyof WithAgentProps>) {
    const agent = useContext(SessionContext);
    if (!agent) return <p role="alert">Your session has expired. Please sign in again.</p>;
    // TypeScript cannot prove Omit<P, "agent"> & { agent } is P for a generic P, so assert it.
    const full = { ...props, agent } as unknown as P;
    return <Wrapped {...full} />;
  }
  WithCurrentAgent.displayName = `withCurrentAgent(${nameOf(Wrapped)})`;
  return WithCurrentAgent;
}
```

The second is a factory: configure it with a permission, get a HOC back. It needs `agent` from the layer outside it, so it keeps `agent` in its own props.

```tsx
export function withPermission(permission: string) {
  return function <P extends WithAgentProps>(Wrapped: ComponentType<P>) {
    function WithPermission(props: P) {
      const allowed = props.agent.permissions.has(permission);
      useEffect(() => {
        if (!allowed) auditLog.permissionDenied(props.agent.id, permission);
      }, [allowed, props.agent.id]);

      if (!allowed) return <p>You need the "{permission}" permission to use this panel.</p>;
      return <Wrapped {...props} />;
    }
    WithPermission.displayName = `withPermission(${permission})(${nameOf(Wrapped)})`;
    return WithPermission;
  };
}

export function withPanelTracking(panelName: string) {
  return function <P extends object>(Wrapped: ComponentType<P>) {
    function WithPanelTracking(props: P) {
      useEffect(() => {
        analytics.track("support_panel_viewed", { panel: panelName });
      }, []);
      return <Wrapped {...props} />;
    }
    WithPanelTracking.displayName = `withPanelTracking(${nameOf(Wrapped)})`;
    return WithPanelTracking;
  };
}
```

The wrapped component is ordinary. It declares what it needs and does its one job.

```tsx
interface RefundPanelProps extends WithAgentProps {
  orderId: string;
}

function RefundPanel({ orderId, agent }: RefundPanelProps) {
  const issueRefund = async (form: FormData) => {
    await fetch(`/api/orders/${orderId}/refunds`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        amountCents: Math.round(Number(form.get("amount")) * 100),
        reason: form.get("reason"),
        issuedBy: agent.id,
      }),
    });
  };

  return (
    <form action={issueRefund}>
      <h2>Refund order {orderId}</h2>
      <label>Amount (USD) <input name="amount" type="number" step="0.01" min="0.01" required /></label>
      <label>Reason <textarea name="reason" required /></label>
      <button type="submit">Issue refund as {agent.name}</button>
    </form>
  );
}

// Compose once, at module level, never inside render.
export const SecureRefundPanel = withCurrentAgent(
  withPermission("refunds:issue")(withPanelTracking("refunds")(RefundPanel)),
);

// Usage: the caller supplies only what the HOCs do not.
export function OrderPage({ orderId }: { orderId: string }) {
  return <SecureRefundPanel orderId={orderId} />;
}
```

Every other panel now gets the same treatment in one line, and a change to permission logging happens in exactly one function.

For comparison, the same behavior in a hooks-first codebase looks like this. It is shorter and easier to type, which is why new code usually prefers it.

```tsx
function useRequiredPermission(permission: string, panelName: string) {
  const agent = useContext(SessionContext);
  const allowed = agent?.permissions.has(permission) ?? false;
  useEffect(() => analytics.track("support_panel_viewed", { panel: panelName }), [panelName]);
  useEffect(() => {
    if (agent && !allowed) auditLog.permissionDenied(agent.id, permission);
  }, [agent, allowed, permission]);
  return { agent, allowed };
}
```

What the hook cannot do is decide, from outside, that the component should not render at all. The component has to call the hook and branch on `allowed` itself. That ability to wrap rendering, rather than feed data into it, is where HOCs still earn their keep.

## When to use

- You need to wrap rendering itself: guard a component behind a permission or feature flag, add an error boundary, or swap in a fallback.
- You are working with class components, which cannot call hooks.
- A library needs to enhance components it does not own, for example by connecting them to a store or injecting translations.
- The same configured enhancement applies to many components, and expressing it as `export default withX(Component)` reads clearly.
- You want the wrapped component to stay a pure function of props for testing, with the enhancement applied only at export.

## When to not use

- In new function-component code where a custom hook gives the same data. Hooks avoid wrapper layers and are simpler to type.
- When the caller should choose what to render with the shared data. [Render Props](../render-props/) or a hook gives the caller that control; a HOC decides for them.
- When you would stack more than two or three HOCs. The prop-name collisions and the "wrapper hell" in the component tree outweigh the benefit.
- When the injected prop names could collide with props the component already uses. HOCs merge props silently.
- For data that many descendants need. A [Provider](../provider/) shares it once instead of wrapping each consumer.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Cross-cutting logic lives in one function | Injected props are invisible at the call site, so data appears "from nowhere" |
| Works with class and function components alike | Props from different HOCs can collide and overwrite each other silently |
| Can wrap rendering: guard, replace, or decorate the output | Each HOC adds a layer to the component tree and to stack traces |
| Wrapped components stay simple and testable without the HOC | Typing generic HOCs correctly in TypeScript needs `Omit` and casts |
| Configurable through factories and composable by nesting | Static methods and refs do not pass through without extra work |

The central tension is between encapsulation and visibility. A HOC hides its mechanics completely, which is exactly why it is attractive: the wrapped component never sees the session or the analytics client. But the same hiding makes it hard to tell where a prop came from, and when three HOCs each inject props, collisions are silent. Hooks moved the balance in 2019 by making shared logic explicit at the point of use. Reach for a HOC today when you need to control whether and how a component renders, not merely to give it data.

## Implementation notes

- **Never call a HOC inside render.** `const Enhanced = withX(Component)` inside a render function creates a new component type on every render, so React unmounts and remounts the subtree and its state is lost.
- **Do not mutate the input.** Patching `Wrapped.prototype` or its lifecycle methods breaks when two HOCs patch the same method. Wrap instead.
- **Set `displayName`.** `withPermission(refunds:issue)(RefundPanel)` in React DevTools is far easier to debug than a row of anonymous wrappers.
- **Forward refs when needed.** A ref on the enhanced component points at the wrapper, not the inner component. Use `forwardRef` in older React, or pass `ref` as a regular prop in React 19.
- **Hoist statics deliberately.** Static members of a class component are not copied to the wrapper. The `hoist-non-react-statics` package exists for this.
- **Order matters.** HOCs compose from the inside out. A permission check that needs `agent` must be applied inside the HOC that injects `agent`. A small `compose` helper (see [Function Composition](../function-composition/)) makes the order explicit.
- **Test the pieces separately.** Test the wrapped component with plain props, and test each HOC by wrapping a trivial component that renders its props.

## Known uses

- React Redux's `connect` is the best-known HOC: `connect(mapState, mapDispatch)(Component)` returns a component subscribed to the store.
- React Router up to version 5 provided `withRouter` to inject route props.
- Relay's `createFragmentContainer` wrapped components with their data requirements in the pre-hooks API.
- React's own `React.memo` takes a component and returns a memoized component, which is HOC-shaped.
- Many internationalization, theming, and analytics libraries offered `withTranslation`, `withTheme`, or `withTracking` wrappers alongside hooks.

## Related patterns

- [Higher-Order Function](../higher-order-function/): the functional-programming idea a HOC applies to components.
- [Decorator](../decorator/): the object-oriented pattern a HOC mirrors: same interface, wrapped behavior.
- [Render Props](../render-props/): the alternative where the caller supplies a rendering function and keeps control of the output.
- [Container-Presentational Components](../container-presentational-components/): HOCs such as `connect` generate containers automatically.
- [Provider](../provider/): HOCs frequently read from a provider's context and inject the value as props.
- [Mixin](../mixin/): the approach React abandoned in favor of HOCs.
- [Function Composition](../function-composition/): how several HOCs combine into one enhancer.

## References and further reading

- React documentation (legacy), "Higher-Order Components". <https://legacy.reactjs.org/docs/higher-order-components.html>
- Dan Abramov, "Mixins Considered Harmful", React blog, July 2016. <https://legacy.reactjs.org/blog/2016/07/13/mixins-considered-harmful.html>
- Sebastian Markbåge, "Higher-order Components", GitHub Gist. An early sketch of the idea. <https://gist.github.com/sebmarkbage/ef0bf1f338a7182b6775>
- React documentation (legacy), "Introducing Hooks". <https://legacy.reactjs.org/docs/hooks-intro.html>
- React documentation, "Reusing Logic with Custom Hooks". <https://react.dev/learn/reusing-logic-with-custom-hooks>
- React Redux documentation, "connect()". <https://react-redux.js.org/api/connect>
- Lydia Hallie and Addy Osmani, "HOC Pattern", in *Learning Patterns*, patterns.dev.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The Decorator pattern.
- Wikipedia, "Higher-order function". <https://en.wikipedia.org/wiki/Higher-order_function>
