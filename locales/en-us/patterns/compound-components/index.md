---
title: Compound Components
slug: compound-components
category: user-interface
kind: pattern
summary: A set of components that work together as one widget, sharing implicit state through their parent so the caller composes the markup freely without wiring that state by hand.
aliases:
  - Compound Component Pattern
tags:
  - react
  - components
  - composition
  - accessibility
related:
  - provider
  - render-props
  - higher-order-component
  - composite
  - mediator
  - container-presentational-components
  - atomic-design
---

# Compound Components

## Summary

Compound components are a group of components designed to be used together, such as `Tabs`, `Tabs.List`, `Tabs.Tab`, and `Tabs.Panel`. The parent owns the shared state (which tab is selected) and makes it available to its children, usually through context, so the caller can arrange the pieces in any order and nest them inside any markup without passing that state around. The HTML `<select>` and `<option>` elements are the classic analogy: neither does much alone, and together they form one control.

## Also known as

Compound Component Pattern. Libraries often describe the result as a "composable" or "anatomy-based" API, where each named part of a widget is its own component.

## Intent

Give a multi-part widget a declarative, flexible API by splitting it into cooperating components that share state implicitly, so callers control structure and layout while the widget controls behavior.

## Problem

Consider the product detail page of an online store. Below the photos sits a tab strip: Description, Specifications, Reviews (with a count badge), and Shipping and Returns. The first implementation is a single component configured through props:

```tsx
<ProductTabs
  tabs={[
    { id: "description", label: "Description", content: <Description /> },
    { id: "specs", label: "Specifications", content: <SpecTable /> },
    { id: "reviews", label: "Reviews", badge: 128, content: <Reviews /> },
  ]}
  defaultTab="description"
/>
```

It works until people start using it. Marketing wants a "Size guide" link to sit inside the tab strip but not be a tab. The mobile design wants the panels above a sticky tab strip. One team wants the Reviews tab disabled until reviews load. Another wants an icon before one label and a tooltip on another. Each request turns into another prop: `tabsPosition`, `extraTabListContent`, `disabled`, `icon`, `renderLabel`, `tooltip`. After a year the component has 20 props, a configuration object that mirrors the markup it generates, and a "render everything" function full of conditions.

This is sometimes called an "apropcalypse". The component owns both the behavior (selection, keyboard navigation, ARIA attributes) and the structure (what goes where), and every structural variation leaks into its props. What callers actually want is to write the markup themselves and have the behavior come along for free.

## Context and forces

- **Behavior is shared and fiddly.** Selection, focus management, arrow-key navigation, and the [WAI-ARIA](https://en.wikipedia.org/wiki/WAI-ARIA) roles and attributes must be correct everywhere the widget appears.
- **Structure varies per use.** Order, wrappers, extra elements, icons, and layout differ from page to page.
- **Configuration objects scale badly.** Each structural need becomes a prop, and the props start to describe markup.
- **The pieces need shared state without visible wiring.** Passing `selectedId` and `onSelect` to every tab by hand is repetitive and error-prone.
- **Parts must not be used alone.** A `Tab` outside a `Tabs` is a bug, and it should fail loudly.
- **Implicit state is harder to discover.** Callers cannot see from the props of `Tab` where its selected state comes from.

## Solution

Split the widget into a parent and a set of named parts.

The participants are:

- **Root component** (`Tabs`): owns the shared state, supports both controlled (`value` and `onValueChange`) and uncontrolled (`defaultValue`) use, generates IDs, and publishes everything through a private context. It renders its children unchanged.
- **Part components** (`Tabs.List`, `Tabs.Tab`, `Tabs.Panel`): each reads the shared context and renders one piece of the widget with the right behavior and accessibility attributes. Each throws a clear error if used outside a root.
- **Shared context**: the private channel between root and parts. It is not exported, so the only way to reach the state is through the parts (or a deliberately exported hook).
- **Caller markup**: arranges the parts and any other elements freely.

Earlier implementations walked `props.children` with `React.Children.map` and injected props with `cloneElement`. That only works for direct children, so wrapping a `Tab` in a tooltip breaks it. The context-based form shown here lets parts appear at any depth, which is why it is now the standard approach.

Structurally, the root acts as a small [Mediator](../mediator/) for its parts: tabs and panels never talk to each other, only to the shared state. The [Provider](../provider/) pattern is the mechanism; compound components are the API design built on top of it.

## Structure

```mermaid
flowchart TD
    Root["Tabs (state: selected value, ids)"] -- private context --> List[Tabs.List]
    Root -- private context --> T1[Tabs.Tab value=description]
    Root -- private context --> T2[Tabs.Tab value=reviews]
    Root -- private context --> P1[Tabs.Panel value=description]
    Root -- private context --> P2[Tabs.Panel value=reviews]
    List --> T1
    List --> T2
    List --> Link[Size guide link: plain markup]
```

The caller writes the tree. The root sits at the top and publishes state through context. Tabs and panels may be nested inside any wrappers, in any order, alongside ordinary elements. Each part pulls what it needs from context: a tab knows whether it is selected and how to select itself; a panel knows whether it is visible and which tab labels it.

## Example

The root and the private context.

```tsx
import { createContext, useCallback, useContext, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

interface TabsContextValue {
  selected: string;
  select: (value: string) => void;
  tabId: (value: string) => string;
  panelId: (value: string) => string;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext(part: string): TabsContextValue {
  const ctx = useContext(TabsContext);
  if (!ctx) throw new Error(`<Tabs.${part}> must be rendered inside <Tabs>`);
  return ctx;
}

type TabsProps = { children: ReactNode; className?: string } & (
  | { value: string; onValueChange: (value: string) => void; defaultValue?: never }
  | { defaultValue: string; value?: never; onValueChange?: (value: string) => void }
);

function Tabs({ children, className, ...props }: TabsProps) {
  const [internal, setInternal] = useState(props.defaultValue ?? "");
  const controlled = props.value !== undefined;
  const selected = props.value ?? internal;
  const { onValueChange } = props;
  const baseId = useId();

  const select = useCallback(
    (value: string) => {
      if (!controlled) setInternal(value);
      onValueChange?.(value);
    },
    [controlled, onValueChange],
  );

  const ctx: TabsContextValue = {
    selected,
    select,
    tabId: (v) => `${baseId}-tab-${v}`,
    panelId: (v) => `${baseId}-panel-${v}`,
  };

  return (
    <TabsContext.Provider value={ctx}>
      <div className={className}>{children}</div>
    </TabsContext.Provider>
  );
}
```

The parts. `List` handles arrow-key navigation following the WAI-ARIA Authoring Practices for tabs; `Tab` and `Panel` wire up roles and IDs.

```tsx
function List({ children, label }: { children: ReactNode; label: string }) {
  useTabsContext("List");
  const ref = useRef<HTMLDivElement>(null);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const tabs = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]:not([disabled])') ?? []);
    const index = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    const next =
      event.key === "ArrowRight" ? tabs[(index + 1) % tabs.length]
      : event.key === "ArrowLeft" ? tabs[(index - 1 + tabs.length) % tabs.length]
      : event.key === "Home" ? tabs[0]
      : event.key === "End" ? tabs[tabs.length - 1]
      : undefined;
    if (!next) return;
    event.preventDefault();
    next.focus();
    next.click(); // automatic activation: focusing a tab selects it
  };

  return (
    <div role="tablist" aria-label={label} ref={ref} onKeyDown={onKeyDown}>
      {children}
    </div>
  );
}

function Tab({ value, disabled, children }: { value: string; disabled?: boolean; children: ReactNode }) {
  const { selected, select, tabId, panelId } = useTabsContext("Tab");
  const isSelected = selected === value;
  return (
    <button
      type="button"
      role="tab"
      id={tabId(value)}
      aria-controls={panelId(value)}
      aria-selected={isSelected}
      tabIndex={isSelected ? 0 : -1}
      disabled={disabled}
      onClick={() => select(value)}
    >
      {children}
    </button>
  );
}

function Panel({ value, children }: { value: string; children: ReactNode }) {
  const { selected, tabId, panelId } = useTabsContext("Panel");
  return (
    <div role="tabpanel" id={panelId(value)} aria-labelledby={tabId(value)} hidden={selected !== value} tabIndex={0}>
      {selected === value ? children : null}
    </div>
  );
}

const TabsNamespace = Object.assign(Tabs, { List, Tab, Panel });
export { TabsNamespace as Tabs };
```

The product page now writes its own structure. The size-guide link sits inside the tab strip, the Reviews tab is disabled until the count loads, and a tooltip wraps one tab without breaking anything, because the parts find their state through context rather than through their position.

```tsx
export function ProductDetails({ product, reviewCount }: { product: Product; reviewCount: number | null }) {
  return (
    <Tabs defaultValue="description" className="product-tabs">
      <Tabs.List label="Product information">
        <Tabs.Tab value="description">Description</Tabs.Tab>
        <Tabs.Tab value="specs">Specifications</Tabs.Tab>
        <Tooltip content="Verified purchases only">
          <Tabs.Tab value="reviews" disabled={reviewCount === null}>
            Reviews {reviewCount !== null && <span className="badge">{reviewCount}</span>}
          </Tabs.Tab>
        </Tooltip>
        <Tabs.Tab value="shipping">Shipping and Returns</Tabs.Tab>
        <a href={`/size-guide/${product.category}`} className="tabs__aside">Size guide</a>
      </Tabs.List>

      <Tabs.Panel value="description"><Description html={product.descriptionHtml} /></Tabs.Panel>
      <Tabs.Panel value="specs"><SpecTable specs={product.specs} /></Tabs.Panel>
      <Tabs.Panel value="reviews"><Reviews productId={product.id} /></Tabs.Panel>
      <Tabs.Panel value="shipping"><ShippingPolicy region="us" /></Tabs.Panel>
    </Tabs>
  );
}

interface Product { id: string; category: string; descriptionHtml: string; specs: Record<string, string> }
declare function Tooltip(props: { content: string; children: ReactNode }): ReactNode;
declare function Description(props: { html: string }): ReactNode;
declare function SpecTable(props: { specs: Record<string, string> }): ReactNode;
declare function Reviews(props: { productId: string }): ReactNode;
declare function ShippingPolicy(props: { region: string }): ReactNode;
```

A page that needs to sync the selected tab with the URL uses the controlled form, `<Tabs value={tab} onValueChange={setTab}>`, and nothing else changes. The keyboard behavior, roles, and ID wiring are the same on every page, and none of the structural requests from the problem needed a new prop.

## When to use

- A widget has several distinct parts (trigger, list, item, panel, header) and callers need to arrange them differently.
- The parts share state that callers should not have to wire up: selection, open or closed, focused item, active step.
- You are building a design system or component library where flexibility of layout matters more than a minimal call site.
- Accessibility behavior (roles, keyboard handling, focus) is subtle and must be implemented once and reused correctly.
- A configuration-object API has accumulated props that describe markup rather than behavior.

## When to not use

- The widget has one fixed layout and few options. A single component with plain props is easier to use and document.
- Callers need the shared state to render arbitrary output. A [Render Props](../render-props/) API or a hook that returns the state is more direct.
- The parts would be meaningful on their own. If a "part" is useful outside the parent, it is just a component.
- The data is a long, uniform list better described as an array (for example 200 table rows). Use a data prop and a row renderer.
- The team cannot tolerate implicit coupling. Compound parts depend on an ancestor that their props do not mention.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Callers control structure, order, and wrappers with plain markup | More components to learn and document than one configurable component |
| Behavior and accessibility live in one place and stay consistent | Parts depend implicitly on an ancestor, which props do not reveal |
| Avoids prop explosion from structural variations | Invalid compositions (a panel with no tab) are possible and only caught at run time |
| Parts can be wrapped and nested anywhere when context is used | A context value change re-renders every part; large widgets may need memoization |
| Supports controlled and uncontrolled use with the same parts | Server-rendered or statically analyzed trees cannot always tell which parts exist |

The central tension is between flexibility and guidance. A single configurable component tells callers exactly what is possible, and its props are a complete, typed list of options; but every new layout needs a new prop. Compound components hand layout to the caller and keep only behavior, which ends the prop explosion, at the cost of an API that is learned from examples rather than from one props table. Most mature component libraries have settled on compound components for interactive widgets and plain props for simple ones.

## Implementation notes

- **Use context, not `cloneElement`.** `React.Children.map` with `cloneElement` only reaches direct children and breaks as soon as a caller wraps a part. The React documentation now lists it among legacy APIs.
- **Fail loudly outside the root.** The `useTabsContext` guard turns a confusing `undefined` into a clear error message.
- **Support controlled and uncontrolled modes.** Follow the same convention as form inputs: `value` with `onValueChange`, or `defaultValue` alone.
- **Generate IDs with `useId`.** It is stable across server and client rendering, which ARIA attributes such as `aria-controls` need.
- **Follow the WAI-ARIA Authoring Practices.** They specify the roles, states, and keyboard behavior for tabs, accordions, menus, and listboxes. Copy them, do not improvise.
- **Expose a namespace.** `Object.assign(Tabs, { List, Tab, Panel })` gives `Tabs.Tab` autocompletion. Some libraries export separate names (`TabsList`, `TabsTrigger`) instead, which tree-shakes and works better with server components.
- **Test the composition.** Render realistic markup with wrappers, then drive it with keyboard events as a user would.

## Known uses

- Radix UI Primitives build every widget from named parts, such as `Tabs.Root`, `Tabs.List`, `Tabs.Trigger`, and `Tabs.Content`.
- Headless UI and Reach UI expose menus, listboxes, and tabs as compound components.
- React Router's `<Routes>` and `<Route>` cooperate in a similar way.
- Vue achieves the same effect with `provide` and `inject` plus slots, and Svelte with its context API.
- The HTML `<select>`/`<option>` and `<table>`/`<tr>`/`<td>` elements are the platform's own compound components.

## Related patterns

- [Provider](../provider/): the context mechanism that compound components use internally to share state.
- [Render Props](../render-props/): shares state with one caller-supplied function instead of a set of named parts.
- [Higher-Order Component](../higher-order-component/): an older way to inject shared state, ill-suited to multi-part widgets.
- [Composite](../composite/): the parent-and-parts tree that compound components form, with uniform treatment of the whole.
- [Mediator](../mediator/): the root coordinates the parts so they never reference each other.
- [Container-Presentational Components](../container-presentational-components/): the parts are presentational in shape but read implicit state, which blurs that split on purpose.
- [Atomic Design](../atomic-design/): a vocabulary for the parts and the larger widgets they form.

## References and further reading

- Kent C. Dodds, "React Hooks: Compound Components", kentcdodds.com. <https://kentcdodds.com/blog/compound-components-with-react-hooks>
- Lydia Hallie and Addy Osmani, "Compound Pattern", in *Learning Patterns*, patterns.dev.
- W3C, WAI-ARIA Authoring Practices Guide, "Tabs Pattern". <https://www.w3.org/WAI/ARIA/apg/patterns/tabs/>
- Radix UI documentation, "Tabs". <https://www.radix-ui.com/primitives/docs/components/tabs>
- React documentation, "Passing Data Deeply with Context". <https://react.dev/learn/passing-data-deeply-with-context>
- React documentation, "cloneElement". <https://react.dev/reference/react/cloneElement>
- React documentation, "Children". <https://react.dev/reference/react/Children>
- Vue documentation, "Provide / Inject". <https://vuejs.org/guide/components/provide-inject.html>
- Headless UI documentation. <https://headlessui.com/>
