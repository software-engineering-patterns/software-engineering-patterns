---
title: Skeleton Screen
slug: skeleton-screen
category: user-interface
kind: pattern
summary: While content loads, show a gray, content-shaped outline of the page that is about to appear instead of a spinner, then swap the real content into the same layout.
aliases:
  - Skeleton Loader
  - Content Placeholder
  - Ghost Elements
tags:
  - perceived-performance
  - loading-states
  - ux
  - frontend
related:
  - app-shell
  - optimistic-ui
  - lazy-load
  - server-side-rendering
  - progressive-enhancement
  - virtualized-list
  - graceful-degradation
---

# Skeleton Screen

## Summary

A skeleton screen is a loading state that looks like a blank version of the page that is about to appear: gray bars where text will go, boxes where images will go, all in the final layout. It replaces the spinner with a preview of structure, so the user sees progress toward something specific and the page does not jump when the data arrives. It changes how waiting feels, and when done carefully it also removes layout shift; it does not make anything load faster.

## Also known as

Skeleton loader, content placeholder, ghost elements, shimmer (after the animated highlight that many implementations sweep across the placeholders).

## Intent

Make waiting for content feel shorter and more predictable by showing the shape of the result immediately, keeping the layout stable when real content replaces the placeholders, and focusing attention on what is coming instead of on the fact that something is slow.

## Problem

Picture an order management dashboard. You click "Orders" and the app fetches the last 50 orders from an API that usually answers in 300 milliseconds and sometimes takes three seconds. The first version shows a centered spinner on an empty page. Then the list appears all at once, pushing the footer down, shifting the filter bar, and moving the "Export" button out from under the cursor of the user who had been waiting to click it.

Three things are wrong here. First, the spinner says only "wait"; it gives no hint of what is coming or how far along things are, so every second feels long. Second, the switch from empty page to full list is abrupt, and because the layout was not reserved, the content moves under the user's eyes and hands. That movement is measurable as [Cumulative Layout Shift](https://web.dev/articles/optimize-cls) (CLS), one of the Core Web Vitals. Third, on fast responses the spinner flashes for a fraction of a second, which reads as a glitch rather than a loading state.

Luke Wroblewski described the core observation in 2013 while building the Polar mobile app. After the team added spinners, users complained about how much waiting the app involved. His conclusion was that progress indicators make people watch the clock: they call attention to the wait itself. Showing a blank version of the page and gradually loading information into it shifts attention to the content instead.

## Context and forces

- **Perceived time differs from measured time.** [Perceived performance](https://en.wikipedia.org/wiki/Perceived_performance) depends on feedback, predictability, and where attention goes, not only on milliseconds.
- **Users need feedback after about a tenth of a second.** Jakob Nielsen's classic response-time limits put "feels instantaneous" around 0.1 seconds and "flow of thought uninterrupted" around 1 second. Past that, the user needs to see that something is happening.
- **Layout stability matters.** Content that moves after it appears causes misclicks and lost reading position.
- **Flashes are worse than nothing.** A placeholder that appears for 50 milliseconds and vanishes is visual noise.
- **The skeleton must match reality.** A skeleton shaped like a three-column grid that resolves into a single list is a broken promise.
- **Accessibility.** Screen reader users get nothing from gray boxes, and animated shimmer can bother people who are sensitive to motion.
- **Maintenance.** Every skeleton is a second version of a component's layout that must change when the real one does.

## Solution

Render a placeholder version of the target view at once, using the same layout containers and approximate dimensions as the real content, but with neutral blocks in place of text, images, and controls. When data arrives, replace the placeholders in place. Because the boxes already occupy the right space, nothing around them moves.

Two timing rules make the result feel polished. Delay the skeleton briefly (around 100 to 200 milliseconds), so fast responses go straight to content with no flash. Once the skeleton is visible, keep it for a minimum duration (around 300 to 500 milliseconds), so it does not blink out the instant after it appears.

The participants are:

- **Skeleton view**: a stripped-down render of the component with fixed-size placeholder blocks, marked as hidden from assistive technology.
- **Content view**: the real component, sharing layout containers with the skeleton.
- **Loading controller**: tracks the request, decides when to show the skeleton, enforces the minimum display time, and handles errors and cancellation.
- **Live region or busy state**: tells assistive technology that the region is loading (for example with [aria-busy](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-busy)) and when it is ready.

A skeleton screen sits between two neighbors. A spinner or progress bar is generic feedback with no layout information. [Optimistic UI](../optimistic-ui/) shows the predicted result of the user's own action before the server confirms it. A skeleton shows only structure for data the client does not have yet.

## Structure

```mermaid
stateDiagram-v2
    [*] --> Pending: request starts
    Pending --> Content: data arrives before delay
    Pending --> Skeleton: delay elapses
    Skeleton --> Content: data arrives and minimum time met
    Skeleton --> Error: request fails
    Pending --> Error: request fails
    Content --> [*]
    Error --> Pending: retry
```

A load starts in Pending, where the screen still shows whatever it showed before. If data arrives within the delay, the view goes straight to Content and the skeleton never appears. Otherwise the skeleton renders and stays at least for the minimum duration, after which the content replaces it in the same layout slots. Failures move to an Error state that replaces the skeleton with a message and a retry action; a skeleton that shimmers forever after a failure is a common and confusing bug.

## Example

The controller below is framework-free. It takes a loader and a render function, applies the delay and minimum-display rules, and supports cancellation through an `AbortSignal` so that navigating away does not render stale results.

```typescript
export type LoadState<T> =
  | { kind: "pending" }
  | { kind: "skeleton" }
  | { kind: "ready"; data: T }
  | { kind: "error"; message: string };

export interface SkeletonTiming {
  showAfterMs: number;   // do not show a skeleton for fast responses
  minVisibleMs: number;  // once shown, keep it this long to avoid flicker
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function loadWithSkeleton<T>(
  load: (signal: AbortSignal) => Promise<T>,
  render: (state: LoadState<T>) => void,
  signal: AbortSignal,
  timing: SkeletonTiming = { showAfterMs: 150, minVisibleMs: 400 },
): Promise<void> {
  let shownAt = -1;
  render({ kind: "pending" });
  const timer = setTimeout(() => {
    shownAt = performance.now();
    render({ kind: "skeleton" });
  }, timing.showAfterMs);

  try {
    const data = await load(signal);
    clearTimeout(timer);
    if (shownAt >= 0) {
      const remaining = timing.minVisibleMs - (performance.now() - shownAt);
      if (remaining > 0) await wait(remaining);
    }
    if (!signal.aborted) render({ kind: "ready", data });
  } catch (error) {
    clearTimeout(timer);
    if (signal.aborted) return; // the user navigated away; render nothing
    render({ kind: "error", message: error instanceof Error ? error.message : "Unknown error" });
  }
}
```

Here is the controller rendering an order list. The skeleton rows use the same row container and fixed heights as the real rows, so the swap causes no layout shift. Real data is written with `textContent`, never as HTML.

```typescript
interface OrderSummary {
  id: string;
  customer: string;
  totalCents: number;
  placedAt: string; // ISO 8601
}

const found = document.querySelector<HTMLUListElement>("#orders");
if (!found) throw new Error("missing #orders");
const list: HTMLUListElement = found;

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dates = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

function skeletonRow(): HTMLLIElement {
  const row = document.createElement("li");
  row.className = "order-row order-row--skeleton";
  row.setAttribute("aria-hidden", "true");
  for (const width of ["wide", "medium", "narrow"]) {
    const bar = document.createElement("span");
    bar.className = `sk-bar sk-bar--${width}`;
    row.append(bar);
  }
  return row;
}

function orderRow(order: OrderSummary): HTMLLIElement {
  const row = document.createElement("li");
  row.className = "order-row";
  const cells = [
    `#${order.id} · ${order.customer}`,
    dates.format(new Date(order.placedAt)),
    money.format(order.totalCents / 100),
  ];
  for (const text of cells) {
    const cell = document.createElement("span");
    cell.textContent = text;
    row.append(cell);
  }
  return row;
}

function renderOrders(target: HTMLUListElement, state: LoadState<OrderSummary[]>): void {
  target.setAttribute("aria-busy", String(state.kind === "pending" || state.kind === "skeleton"));
  switch (state.kind) {
    case "pending":
      return; // keep the previous content during the short delay
    case "skeleton":
      target.replaceChildren(...Array.from({ length: 8 }, skeletonRow));
      return;
    case "ready":
      target.replaceChildren(...state.data.map(orderRow));
      return;
    case "error": {
      const row = document.createElement("li");
      row.className = "order-row order-row--error";
      row.textContent = `Could not load orders: ${state.message}`;
      target.replaceChildren(row);
      return;
    }
  }
}

let current: AbortController | undefined;

export function showOrders(status: "open" | "shipped"): Promise<void> {
  current?.abort();
  const controller = new AbortController();
  current = controller;
  return loadWithSkeleton<OrderSummary[]>(
    async (signal) => {
      const response = await fetch(`/api/orders?status=${status}&limit=50`, { signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return (await response.json()) as OrderSummary[];
    },
    (state) => renderOrders(list, state),
    controller.signal,
  );
}

void showOrders("open");
```

The CSS (not shown) gives `.order-row` a fixed height, gives each `.sk-bar` a light gray background and rounded corners, and adds a gentle shimmer animation that is turned off under the [prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion) media query. Eight skeleton rows is a guess at the typical first screen; more than one viewport's worth adds nothing.

## When to use

- A view will be empty for long enough to notice (roughly 300 milliseconds to a few seconds) while data loads.
- The shape of the content is known in advance: lists, cards, profiles, feeds, dashboards, article pages.
- Layout shift on load is a real problem, measured or reported.
- You are filling an [App Shell](../app-shell/) with content, and the shell is already on screen.
- Different regions load independently, and you want each to resolve on its own without blocking the others.

## When to not use

- Responses are almost always faster than about 150 milliseconds. Show the content directly.
- Waits are long (tens of seconds) or the work is a job with measurable progress, such as an upload or a report export. Use a progress bar with an estimate.
- The layout of the result is unpredictable: search results that might be one item or a thousand, a document whose structure depends on the data. A wrong skeleton is worse than a neutral spinner.
- The action is a user-initiated write, such as saving a form. Show button state or use [Optimistic UI](../optimistic-ui/).
- The page can be delivered complete from the server with [Server-Side Rendering](../server-side-rendering/) fast enough that no client-side loading state is needed.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Waiting feels shorter and more predictable | Does not reduce actual load time; can hide a slow backend |
| Reserves space, so content arrives without layout shift | Duplicates layout knowledge; skeletons drift from real components |
| Users can orient themselves before content arrives | A mismatched skeleton misleads and then jolts |
| Lets regions load and resolve independently | Many shimmering regions at once look busy and can distract |
| Works well with streaming and incremental rendering | Needs extra work for screen readers and reduced motion |

The central tension is between reassurance and honesty. A skeleton promises "this content is about to appear, looking roughly like this". When the promise is kept quickly, users feel the app is responsive. When the wait stretches on, the same skeleton becomes a polite way of hiding a slow system, and users learn that gray boxes mean "go do something else". Keep skeletons for waits you have already worked to shorten, and measure real load times rather than trusting how the skeleton feels.

## Implementation notes

- **Derive skeletons from the real components.** The most durable approach is a `loading` variant of each component that renders the same containers with placeholder children. Separate hand-drawn skeleton components drift.
- **Fix dimensions.** Reserve heights for rows, cards, and images (an image `aspect-ratio` is ideal). This is where the layout-shift benefit comes from.
- **Use a delay and a minimum display time.** The example's 150 and 400 milliseconds are reasonable starting points; tune them against real latency percentiles.
- **Do not animate heavily.** A slow, low-contrast shimmer is enough. Disable it under reduced-motion preferences. Some teams skip the animation entirely and still get most of the benefit.
- **Announce state to assistive technology.** Hide the placeholders with `aria-hidden`, set `aria-busy` on the region while loading, and make sure the loaded content or an error is announced or focusable.
- **Always handle failure and cancellation.** Replace the skeleton with an error and a retry action, and ignore results from requests the user has abandoned.
- **Stream when you can.** With server rendering and streaming, the server can send the skeleton as the fallback for a region and stream the real content into it, so no client-side request is needed. React's `Suspense` fallback is one widely used form of this.
- **Test the slow path.** Throttle the network in browser developer tools and add artificial latency in development, or the skeleton states will rot unseen.

## Known uses

- Luke Wroblewski's Polar app used skeleton-style progressive loading and his 2013 write-up named and popularized the idea.
- Large social and professional networks (Facebook and LinkedIn among them) show gray, content-shaped placeholders in feeds while posts load.
- YouTube's web app shows placeholder video cards before thumbnails and titles arrive.
- Component libraries ship skeleton components, for example MUI's `Skeleton` and Ant Design's `Skeleton`.

## Related patterns

- [App Shell](../app-shell/): caches the static chrome of an app; skeleton screens fill the content area inside the shell while data loads.
- [Optimistic UI](../optimistic-ui/): shows the expected result of the user's own action immediately; a skeleton shows only structure for data you do not have.
- [Lazy Load](../lazy-load/): defers fetching off-screen content; skeletons are the usual placeholder for those deferred regions.
- [Server-Side Rendering](../server-side-rendering/): can remove the need for a skeleton, or stream one as a fallback for slow regions.
- [Progressive Enhancement](../progressive-enhancement/): start from content that works without script, then add loading states as an enhancement.
- [Virtualized List](../virtualized-list/): long lists often show skeleton rows for items whose data has not been fetched yet.
- [Graceful Degradation](../graceful-degradation/): what the view does when the load fails instead of shimmering forever.

## References and further reading

- Luke Wroblewski, "Mobile Design Details: Avoid The Spinner", LukeW Ideation + Design, September 2013. The post that named skeleton screens. <https://www.lukew.com/ff/entry.asp?1797>
- Samhita Tankala, "Skeleton Screens 101", Nielsen Norman Group, 2023. <https://www.nngroup.com/articles/skeleton-screens/>
- Jakob Nielsen, "Response Times: The 3 Important Limits", Nielsen Norman Group (originally from *Usability Engineering*, 1993). <https://www.nngroup.com/articles/response-times-3-important-limits/>
- Jakob Nielsen, *Usability Engineering*, Academic Press, 1993.
- web.dev, "Optimize Cumulative Layout Shift". <https://web.dev/articles/optimize-cls>
- MDN Web Docs, "aria-busy". <https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-busy>
- MDN Web Docs, "prefers-reduced-motion". <https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion>
- React documentation, "Suspense". <https://react.dev/reference/react/Suspense>
- Wikipedia, "Perceived performance". <https://en.wikipedia.org/wiki/Perceived_performance>
