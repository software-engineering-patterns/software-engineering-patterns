---
title: Container-Presentational Components
slug: container-presentational-components
category: user-interface
kind: pattern
summary: Split UI components into presentational components that only render what they receive through props and container components that fetch data, hold state, and pass it down.
aliases:
  - Smart and Dumb Components
  - Stateful and Stateless Components
tags:
  - react
  - components
  - separation-of-concerns
  - front-end
related:
  - higher-order-component
  - render-props
  - provider
  - flux
  - passive-view
  - presentation-model
  - separation-of-concerns
  - atomic-design
---

# Container-Presentational Components

## Summary

The container-presentational split divides UI components into two roles. Presentational components decide how things look: they receive data and callbacks through props and render markup, with no knowledge of where the data came from. Container components decide how things work: they fetch data, subscribe to stores, hold state, and pass the results to presentational components. Dan Abramov popularized the split for React in 2015, and later noted that hooks make the strict split unnecessary in most code, although the underlying idea still pays off.

## Also known as

Smart and Dumb Components, Stateful and Stateless Components, Fat and Skinny Components, and Screen and Component. The underlying idea is [separation of concerns](https://en.wikipedia.org/wiki/Separation_of_concerns) applied at the component boundary.

## Intent

Keep rendering logic free of data access and side effects, so that the visual parts of a UI can be reused, previewed, and tested in isolation, and the data logic can change without touching the markup.

## Problem

Consider an order history page in a customer account area. The first version is one component. It reads the user's ID from the router, calls `fetch("/api/orders?customer=...")` in an effect, keeps `loading`, `error`, `orders`, and `statusFilter` in state, handles a "Cancel order" button by calling the API and refetching, and renders a filterable table with status badges, formatted currency, and an empty state.

That component works, and then three requests arrive in the same sprint. The support team wants the same order table in their internal admin tool, but fed from a different API that returns orders for any customer. The design team wants every state of the table (loading, empty, error, ten orders, a canceled order) in the component gallery so they can review it. And QA wants tests for the empty state and the currency formatting without mocking `fetch` and the router.

None of that is easy, because the markup and the data access are welded together. To show the table in the gallery you have to fake a network. To reuse it in the admin tool you have to fork it or add a `source` prop that switches between two APIs inside the component. Every test of how the table looks drags in how the data arrives.

## Context and forces

- **The same visual element appears with different data sources.** Customer and admin views, live and mock data, real and preview.
- **Designers and developers want to see every visual state.** Component galleries such as Storybook work best with components that take everything as props.
- **Data logic changes on its own schedule.** Moving from REST to GraphQL, or adding caching, should not require editing markup.
- **Tests of rendering should be cheap.** Rendering a component with props is fast and deterministic; rendering one that fetches is neither.
- **Splitting has a cost.** Two components and a props interface where one would do, plus the temptation to split where there is nothing to separate.
- **Hooks blur the line.** A custom hook can pull data logic out of a component without creating a second component at all.

## Solution

Give each component one of two jobs.

- **Presentational component.** Concerned with how things look. Receives data and callbacks exclusively through props. Holds at most UI-only state (is a dropdown open, which row is hovered). Does not import stores, API clients, routers, or context that carries application data. Usually written as a plain function component. Often contains other presentational components and is reused in many places.
- **Container component.** Concerned with how things work. Fetches data, subscribes to stores, reads route parameters, holds application state, and defines the callbacks that perform side effects. Renders little or no markup of its own, typically just one presentational component with props filled in.

The contract between them is the presentational component's props interface. That interface is a small, typed API that says exactly what the view needs. Anything that satisfies it, whether a container, a test, or a gallery story, can drive the view.

This is the React-era form of an old idea. Martin Fowler's [Passive View](../passive-view/) also strips logic out of the view and leaves it to be driven from outside. The difference is that the container is itself a component in the same tree, not a separate presenter object, and the presentational component receives data rather than being poked by setter calls.

## Structure

```mermaid
flowchart TD
    Router[Route params] --> C[OrderHistoryContainer]
    API[(Orders API)] <--> C
    C -- "orders, status, onCancel" --> P[OrderTable]
    P --> Row[OrderRow]
    P --> Badge[StatusBadge]
    Story[Gallery story or test] -- "fixed props" --> P
    Admin[AdminOrdersContainer] -- "orders, status, onCancel" --> P
```

The container owns the conversation with the outside world: route parameters in, API calls out. It turns the results into props and renders the presentational `OrderTable`, which composes smaller presentational pieces. A gallery story, a test, or a different container (the admin tool's) can render the same table by providing the same props.

## Example

First the presentational side. It knows how orders look and nothing about where they come from.

```tsx
export interface OrderSummary {
  id: string;
  placedAt: string; // ISO 8601
  totalCents: number;
  currency: string;
  status: "pending" | "shipped" | "delivered" | "canceled";
}

export type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; orders: OrderSummary[] };

export interface OrderTableProps {
  state: LoadState;
  statusFilter: OrderSummary["status"] | "all";
  onStatusFilterChange: (status: OrderTableProps["statusFilter"]) => void;
  onCancel?: (orderId: string) => void; // omitted where canceling is not allowed
  cancelingId?: string;
}

const money = (cents: number, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

export function OrderTable({ state, statusFilter, onStatusFilterChange, onCancel, cancelingId }: OrderTableProps) {
  if (state.kind === "loading") return <p role="status">Loading orders...</p>;
  if (state.kind === "error") return <p role="alert">Could not load orders: {state.message}</p>;

  const visible = statusFilter === "all" ? state.orders : state.orders.filter((o) => o.status === statusFilter);

  return (
    <section>
      <label>
        Status{" "}
        <select value={statusFilter} onChange={(e) => onStatusFilterChange(e.target.value as OrderTableProps["statusFilter"])}>
          <option value="all">All</option>
          <option value="pending">Pending</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="canceled">Canceled</option>
        </select>
      </label>
      {visible.length === 0 ? (
        <p>No orders match this filter.</p>
      ) : (
        <table>
          <thead>
            <tr><th>Order</th><th>Placed</th><th>Total</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {visible.map((order) => (
              <tr key={order.id}>
                <td>{order.id}</td>
                <td>{new Date(order.placedAt).toLocaleDateString("en-US")}</td>
                <td>{money(order.totalCents, order.currency)}</td>
                <td><StatusBadge status={order.status} /></td>
                <td>
                  {onCancel && order.status === "pending" && (
                    <button disabled={cancelingId === order.id} onClick={() => onCancel(order.id)}>
                      {cancelingId === order.id ? "Canceling..." : "Cancel"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function StatusBadge({ status }: { status: OrderSummary["status"] }) {
  return <span className={`badge badge--${status}`}>{status}</span>;
}
```

Now the container for the customer account page. It reads the route, talks to the API, and owns the state. It renders nothing but the table.

```tsx
import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { OrderTable, type LoadState, type OrderTableProps, type OrderSummary } from "./OrderTable";

export function OrderHistoryContainer() {
  const { customerId } = useParams<{ customerId: string }>();
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [statusFilter, setStatusFilter] = useState<OrderTableProps["statusFilter"]>("all");
  const [cancelingId, setCancelingId] = useState<string>();

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch(`/api/customers/${customerId}/orders`, { signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setState({ kind: "ready", orders: (await res.json()) as OrderSummary[] });
    } catch (err) {
      if (!signal?.aborted) setState({ kind: "error", message: (err as Error).message });
    }
  }, [customerId]);

  useEffect(() => {
    const controller = new AbortController();
    setState({ kind: "loading" });
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const cancel = async (orderId: string) => {
    setCancelingId(orderId);
    try {
      await fetch(`/api/orders/${orderId}/cancel`, { method: "POST" });
      await load();
    } finally {
      setCancelingId(undefined);
    }
  };

  return (
    <OrderTable
      state={state}
      statusFilter={statusFilter}
      onStatusFilterChange={setStatusFilter}
      onCancel={cancel}
      cancelingId={cancelingId}
    />
  );
}
```

The payoff shows up in the other two consumers. A gallery story or a test renders the table with fixed props and no network:

```tsx
import { render, screen } from "@testing-library/react";
import { OrderTable } from "./OrderTable";

test("shows an empty message when the filter matches nothing", () => {
  render(
    <OrderTable
      state={{ kind: "ready", orders: [{ id: "A-1001", placedAt: "2026-03-02T10:00:00Z", totalCents: 4_250, currency: "USD", status: "delivered" }] }}
      statusFilter="pending"
      onStatusFilterChange={() => {}}
    />,
  );
  expect(screen.getByText("No orders match this filter.")).toBeTruthy();
});
```

And the admin tool writes its own small container against a different API, omits `onCancel` because support agents cancel through another workflow, and reuses `OrderTable` unchanged.

With hooks, you can often skip the container component and move its logic into a custom hook such as `useCustomerOrders(customerId)` that returns `{ state, cancel, cancelingId }`. The page component then calls the hook and renders `OrderTable`. The separation survives; only the extra component disappears.

## When to use

- A visual component must render data from more than one source, such as customer and admin views of the same table.
- You maintain a component gallery or design system and need every visual state reproducible from props.
- Rendering tests should run without network mocks, routers, or stores.
- Different people own the look and the data logic, and you want a typed props interface as the handoff.
- The data layer is likely to change (new API, new cache, new store library) while the visuals stay put.

## When to not use

- As a blanket rule for every component. A one-off settings panel with a single data source gains little from being split in two.
- When a custom hook can carry the data logic. A hook gives you the same separation without the extra component.
- For deeply nested consumers that all need the same data. Threading props through many presentational layers creates prop drilling; a [Provider](../provider/) at the top often fits better.
- When the "container" would contain only a single prop pass-through. That is an empty layer, not a separation.
- In server-component frameworks where the server component already fetches and the client component already renders. The framework has drawn the line for you.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Presentational components are reusable across data sources | More files and a props interface for each split |
| Every visual state is reproducible from props in galleries and tests | Encourages premature splitting of components that never vary |
| Data logic can change without touching markup | Containers can become thin pass-throughs that add indirection |
| Props interfaces document exactly what a view needs | Deep trees of presentational components lead to prop drilling |
| Clear ownership between visual and data concerns | Hooks offer the same benefit with less structure, which makes the split feel dated |

The central tension is between separation and ceremony. A presentational component with a clean props interface is one of the most reusable things you can build in a UI codebase. But each split adds a file and an interface, and most components only ever have one data source. Abramov himself wrote in 2019 that he no longer suggests splitting components this way by default, because hooks let you extract the logic without the extra component. The useful rule is the one underneath the pattern: keep rendering code free of data access where reuse or testing will benefit, and use whatever mechanism (container, hook, or [Higher-Order Component](../higher-order-component/)) is lightest.

## Implementation notes

- **Draw the line at the props interface.** If a component imports an API client, a store, or a router hook, it is not presentational, whatever its name says.
- **UI-only state is fine in presentational components.** A hover state or an open menu does not make a component "smart". Application data does.
- **Model loading and errors as data.** A discriminated union such as `LoadState` lets the presentational component render every state, and lets stories cover each one.
- **Make optional capabilities optional props.** Omitting `onCancel` hides the cancel button; that is cleaner than a separate `canCancel` flag.
- **Generate containers when the pattern is mechanical.** React Redux's `connect` is a [Higher-Order Component](../higher-order-component/) that builds a container from two mapping functions.
- **Do not name folders by role.** Grouping files into `containers/` and `components/` directories scatters a feature across the tree. Keep each container next to the view it drives.

## Known uses

- Dan Abramov's 2015 article named the pattern for React, and it shaped early Redux guidance.
- React Redux's `connect` function generates container components that map store state and dispatch to props of a presentational component.
- Component galleries such as Storybook rely on components that render entirely from props.
- Next.js App Router and other React Server Components frameworks split work along a similar line, with server components fetching data and client components handling interaction.

## Related patterns

- [Higher-Order Component](../higher-order-component/): a function that generates containers, as React Redux's `connect` does.
- [Render Props](../render-props/): another way to give a container's data to arbitrary markup, with the caller choosing the view.
- [Provider](../provider/): supplies shared data deep in the tree, reducing the props containers must thread down.
- [Flux](../flux/): the store architecture that early containers subscribed to.
- [Passive View](../passive-view/): the desktop-era pattern of a logic-free view driven from outside.
- [Presentation Model](../presentation-model/): pulls view state and behavior into a separate model object; containers play a similar role inside the component tree.
- [Separation of Concerns](../separation-of-concerns/): the principle this pattern applies.
- [Atomic Design](../atomic-design/): a vocabulary for organizing the presentational components themselves.

## References and further reading

- Dan Abramov, "Presentational and Container Components", Medium, 2015, with a 2019 update note. <https://medium.com/@dan_abramov/smart-and-dumb-components-7ca2f9a7c7d0>
- Lydia Hallie and Addy Osmani, "Container/Presentational Pattern", in *Learning Patterns*, patterns.dev.
- React documentation, "Reusing Logic with Custom Hooks". <https://react.dev/learn/reusing-logic-with-custom-hooks>
- React Redux documentation, "connect()". <https://react-redux.js.org/api/connect>
- React Redux documentation, "Hooks". <https://react-redux.js.org/api/hooks>
- Martin Fowler, "GUI Architectures", martinfowler.com, 2006. <https://martinfowler.com/eaaDev/uiArchs.html>
- Wikipedia, "Separation of concerns". <https://en.wikipedia.org/wiki/Separation_of_concerns>
