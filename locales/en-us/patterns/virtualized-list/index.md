---
title: Virtualized List
slug: virtualized-list
category: user-interface
kind: pattern
summary: Render only the rows of a long list that are in or near the viewport, and recycle them as the user scrolls, so the cost of the list depends on the window size rather than the item count.
aliases:
  - List Virtualization
  - Windowing
  - Virtual Scrolling
tags:
  - performance
  - rendering
  - dom
  - frontend
related:
  - pagination
  - lazy-load
  - flyweight
  - object-pool
  - skeleton-screen
  - debounce-and-throttle
  - memoization
---

# Virtualized List

## Summary

A virtualized list keeps the full data set in memory but creates interface elements only for the handful of rows the user can currently see, plus a small buffer. A spacer gives the scroll container its full height, so the scrollbar behaves as if every row existed, and as the user scrolls, the same few row elements are repositioned and refilled with new data. A list of 100,000 items costs about as much to render as a list of 30.

## Also known as

List virtualization, windowing (the term used by the react-window library), virtual scrolling, and, in native toolkits, cell reuse or recycling (as in Android's `RecyclerView` and iOS's `UITableView`).

## Intent

Make the rendering cost of a long, scrollable collection proportional to what is visible rather than to the size of the collection, keeping scrolling smooth, memory bounded, and the first render fast.

## Problem

A warehouse team uses a web app to browse its inventory: 48,000 stock-keeping units (SKUs), each a row with a code, a name, a bin location, and an on-hand count. The first version fetches the whole catalog (a few megabytes of JSON, acceptable on the office network) and renders one table row per SKU.

The page takes eight seconds to become usable. Scrolling stutters. Typing in the filter box freezes the tab for a second on every keystroke, because each change rebuilds 48,000 rows. Memory sits at over a gigabyte on the low-end tablets used on the warehouse floor, and those tablets occasionally crash the tab.

The data is not the problem; 48,000 small objects are cheap. The [Document Object Model](https://en.wikipedia.org/wiki/Document_Object_Model) (DOM) is. Each row is a handful of elements, each element costs memory, style computation, and layout, and the browser has to consider all of them on every change. Lighthouse, the page auditing tool, warns about pages with more than about 1,400 elements; this page has around 250,000. Yet the tablet screen shows only 20 rows at a time.

## Context and forces

- **The data set is large and must feel continuous.** Users scroll, scan, and jump; they do not want to click "next page" 480 times.
- **DOM nodes are expensive.** Creation, style, layout, paint, and memory all scale with node count.
- **Scrolling must stay smooth.** Work done in scroll handlers competes with the 16-millisecond frame budget of a 60 Hz display.
- **Native browser features assume real elements.** Find-in-page, text selection across rows, anchor links, and screen reader navigation only see what is in the DOM.
- **Row heights may vary.** Fixed heights make the arithmetic trivial; variable heights need measurement and estimation.
- **Accessibility.** Assistive technology needs to know the list's real size and each row's position, even though most rows do not exist.

## Solution

Treat the visible area as a window sliding over the data. On every scroll or resize, compute which item indexes intersect the viewport, add a few rows of overscan above and below to cover fast scrolling, and render only those. A tall, empty spacer element inside the scroll container is sized to the total height of all rows, so the scrollbar's length and position stay truthful. Rendered rows are positioned absolutely (usually with a CSS `transform`) at the offset where they would be if every row existed.

The participants are:

- **Scroll container**: a fixed-height element that scrolls; its `scrollTop` and height define the window.
- **Spacer**: an empty element with the total height of the list, so the container scrolls the right distance.
- **Range calculator**: maps the scroll offset and viewport height to a start and end index. With fixed row heights it is division; with variable heights it uses cached measurements and a [binary search](https://en.wikipedia.org/wiki/Binary_search) over cumulative offsets.
- **Row pool**: a small set of row elements reused for whichever items are in range, in the spirit of [Object Pool](../object-pool/).
- **Row renderer**: fills a row element with an item's data.

This is different from [Pagination](../pagination/), which splits the data into pages the user steps through, and from infinite scroll, a form of [Lazy Load](../lazy-load/) that appends more items as you near the end but keeps every loaded item in the DOM. The two combine well: fetch pages lazily, render them virtually.

## Structure

```mermaid
flowchart TB
    Data["Items in memory (48,000)"] --> Range
    Scroll["scroll / resize events"] --> Frame["requestAnimationFrame"]
    Frame --> Range["Range calculator: start..end + overscan"]
    Range --> Pool["Row pool (about 30 elements)"]
    Pool --> Render["Row renderer fills and positions rows"]
    Render --> Container
    subgraph Container["Scroll container (fixed height)"]
        Spacer["Spacer: height = count x rowHeight"]
    end
```

Scroll and resize events are coalesced into at most one update per animation frame. The range calculator turns the scroll offset into a slice of indexes. The pool grows only when the window needs more rows than it has, which happens once at startup or on resize. The renderer assigns each pooled row an item and a vertical offset, inside the spacer that keeps the scroll geometry honest.

## Example

This framework-free implementation handles fixed-height rows, which covers tables, logs, and most admin lists. It coalesces scroll events with [requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame), watches the container size with a `ResizeObserver`, reuses row elements, and exposes the list's real size to assistive technology.

```typescript
export interface VirtualListOptions<T> {
  container: HTMLElement; // must have a fixed height set in CSS
  items: readonly T[];
  rowHeight: number;
  overscan?: number;
  label: string;
  renderRow: (row: HTMLElement, item: T, index: number) => void;
}

export class VirtualList<T> {
  private readonly spacer = document.createElement("div");
  private readonly pool: HTMLElement[] = [];
  private readonly resizeObserver: ResizeObserver;
  private readonly overscan: number;
  private items: readonly T[] = [];
  private viewportHeight: number;
  private frame = 0;

  constructor(private readonly options: VirtualListOptions<T>) {
    const { container } = options;
    this.overscan = options.overscan ?? 6;
    this.viewportHeight = container.clientHeight;

    container.style.overflowY = "auto";
    container.setAttribute("role", "list");
    container.setAttribute("aria-label", options.label);
    this.spacer.style.position = "relative";
    container.replaceChildren(this.spacer);

    container.addEventListener("scroll", this.schedule, { passive: true });
    this.resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      this.viewportHeight = entry.contentRect.height;
      this.schedule();
    });
    this.resizeObserver.observe(container);
    this.setItems(options.items);
  }

  setItems(items: readonly T[]): void {
    this.items = items;
    this.spacer.style.height = `${items.length * this.options.rowHeight}px`;
    for (const row of this.pool) delete row.dataset.index; // force refill
    this.render();
  }

  scrollToIndex(index: number): void {
    this.options.container.scrollTop = index * this.options.rowHeight;
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.options.container.removeEventListener("scroll", this.schedule);
    this.resizeObserver.disconnect();
  }

  private readonly schedule = (): void => {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.render();
    });
  };

  private range(): { start: number; end: number } {
    const { rowHeight } = this.options;
    const scrollTop = this.options.container.scrollTop;
    const first = Math.floor(scrollTop / rowHeight);
    const visible = Math.ceil(this.viewportHeight / rowHeight);
    return {
      start: Math.max(0, first - this.overscan),
      end: Math.min(this.items.length, first + visible + this.overscan),
    };
  }

  private render(): void {
    const { start, end } = this.range();
    const { rowHeight, renderRow } = this.options;

    while (this.pool.length < end - start) {
      const row = document.createElement("div");
      row.setAttribute("role", "listitem");
      row.style.cssText = `position:absolute;left:0;right:0;height:${rowHeight}px;`;
      this.spacer.append(row);
      this.pool.push(row);
    }

    this.pool.forEach((row, slot) => {
      const index = start + slot;
      if (index >= end) {
        row.hidden = true;
        delete row.dataset.index;
        return;
      }
      row.hidden = false;
      row.style.transform = `translateY(${index * rowHeight}px)`;
      row.setAttribute("aria-posinset", String(index + 1));
      row.setAttribute("aria-setsize", String(this.items.length));
      if (row.dataset.index !== String(index)) {
        renderRow(row, this.items[index] as T, index);
        row.dataset.index = String(index);
      }
    });
  }
}
```

Here it is in the inventory screen. The filter recomputes the matching items (cheap, since it is plain data) and hands them to the list, which re-renders only the visible rows. The filter input is debounced so that fast typing does not refilter on every keystroke.

```typescript
interface Sku {
  code: string;
  name: string;
  bin: string;
  onHand: number;
}

function renderSkuRow(row: HTMLElement, sku: Sku): void {
  row.className = sku.onHand === 0 ? "sku-row sku-row--empty" : "sku-row";
  row.replaceChildren(
    ...[sku.code, sku.name, sku.bin, String(sku.onHand)].map((text) => {
      const cell = document.createElement("span");
      cell.textContent = text;
      return cell;
    }),
  );
}

async function mountInventory(): Promise<void> {
  const container = document.querySelector<HTMLElement>("#inventory");
  const filter = document.querySelector<HTMLInputElement>("#sku-filter");
  if (!container || !filter) throw new Error("inventory markup missing");

  const response = await fetch("/api/inventory/skus");
  const all = (await response.json()) as Sku[];

  const list = new VirtualList<Sku>({
    container,
    items: all,
    rowHeight: 36,
    label: "Inventory",
    renderRow: renderSkuRow,
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  filter.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const query = filter.value.trim().toLowerCase();
      const matches = query
        ? all.filter((s) => s.code.toLowerCase().includes(query) || s.name.toLowerCase().includes(query))
        : all;
      list.setItems(matches);
      list.scrollToIndex(0);
    }, 200);
  });
}

void mountInventory();
```

With a 720-pixel viewport and 36-pixel rows, the list keeps about 32 row elements alive (20 visible plus 6 of overscan on each side) regardless of whether there are 48,000 matches or 12.

## When to use

- A scrollable list, table, grid, or log has hundreds to millions of items, and rendering them all is measurably slow or memory-hungry.
- Users need continuous scrolling and fast jumps rather than discrete pages.
- Rows are uniform or their heights can be estimated well: tables, chat histories, file browsers, logs, spreadsheets.
- You target low-end devices where DOM size directly limits what is usable.
- The list updates frequently (live prices, streaming logs), so re-rendering everything on each change is not an option.

## When to not use

- The list is short (a few hundred simple rows). Modern browsers handle that fine, and virtualization only adds complexity.
- Users depend on find-in-page, printing, or selecting text across the whole list. Off-screen rows do not exist, so the browser cannot find, print, or select them.
- Content is mostly static prose or a document that search engines must index. Use [Pagination](../pagination/) or server-rendered pages.
- Rows have wildly varying, content-dependent heights that cannot be estimated, and scroll position accuracy matters. Consider CSS `content-visibility: auto` first, which skips rendering work for off-screen content while keeping it in the DOM.
- The real bottleneck is fetching the data, not rendering it. Fix the data loading with paging or [Lazy Load](../lazy-load/) instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Render and update cost depends on viewport size, not item count | Find-in-page, printing, and cross-row text selection break |
| Fast first render and bounded memory | Variable row heights need measurement, estimation, and scroll correction |
| Smooth scrolling through very large data sets | Fast scrolling can briefly show blank areas before rows render |
| Works with live, frequently changing data | Accessibility needs explicit work (set size, position, focus management) |
| Pairs naturally with lazy data fetching | Row state (focus, input values, animations) is lost when rows are recycled |

The central tension is between rendering cost and the browser's built-in behavior. The browser gives you find, selection, accessibility, focus, and anchor links for free, as long as every element exists. Virtualization buys performance by removing most elements, and every built-in behavior that depended on them now has to be rebuilt or given up. Virtualize when the numbers force you to, and when you do, decide explicitly which of those behaviors you will reimplement (keyboard navigation and screen reader positions, at minimum) and which you will accept losing.

## Implementation notes

- **Coalesce scroll work into animation frames.** Reading `scrollTop` and writing transforms once per frame keeps scrolling smooth; doing it on every scroll event wastes work. This is throttling by frame, as described in [Debounce and Throttle](../debounce-and-throttle/).
- **Variable heights.** Estimate a default height, measure rows after they render (a `ResizeObserver` per row works), store measured heights, and maintain cumulative offsets so you can binary-search the first visible index. When a measurement differs from the estimate above the viewport, adjust `scrollTop` to keep the visible content from jumping.
- **Overscan.** A few rows above and below hide blank flashes during fast scrolling. Too many undoes the benefit.
- **Stable keys and recycled state.** A recycled row must not keep the previous item's focus, input text, checkbox state, or expanded state. Keep that state in your data model, keyed by item identity, and restore it when the row is rendered.
- **Accessibility.** Expose the real count and each row's position (`aria-setsize` and `aria-posinset` for lists, `aria-rowcount` and `aria-rowindex` for grids), keep keyboard focus on a rendered row, and scroll the focused item into range when the user arrows past the edge.
- **Grids and two dimensions.** Spreadsheets virtualize both rows and columns; the arithmetic is the same on each axis.
- **Consider `content-visibility` first.** For moderately long pages, CSS `content-visibility: auto` with `contain-intrinsic-size` lets the browser skip rendering off-screen sections while keeping them findable and accessible.
- **Test at scale.** Generate 100,000 fake rows in development and profile on the slowest device you support.

## Known uses

- react-window and react-virtualized (by Brian Vaughn) for React, and TanStack Virtual, a headless library for React, Solid, Vue, Svelte, and plain JavaScript.
- Android's `RecyclerView` and iOS's `UITableView` and `UICollectionView`, which reuse cells as the user scrolls.
- Windows Presentation Foundation's `VirtualizingStackPanel`, used by list controls by default.
- Code editors such as Visual Studio Code (through the Monaco editor) render only visible lines of very large files.
- Data grid components such as AG Grid virtualize both rows and columns.

## Related patterns

- [Pagination](../pagination/): splits data into discrete pages; virtualization keeps continuous scrolling while bounding render cost, and the two combine for very large server-side data sets.
- [Lazy Load](../lazy-load/): defers fetching data or assets until needed; virtualization defers rendering. Infinite scroll is lazy loading without virtualization.
- [Flyweight](../flyweight/): shares objects to save memory; virtualized rows are a similar idea, a few heavy objects standing in for many items.
- [Object Pool](../object-pool/): the row pool reuses expensive elements instead of creating and discarding them.
- [Skeleton Screen](../skeleton-screen/): placeholder rows for items whose data is still loading.
- [Debounce and Throttle](../debounce-and-throttle/): scroll handling is throttled to animation frames, and filter inputs are usually debounced.
- [Memoization](../memoization/): caching rendered rows or measured heights by item key avoids repeated work.

## References and further reading

- patterns.dev (Lydia Hallie and Addy Osmani), "List Virtualization", in the Performance Patterns section.
- web.dev, "Virtualize large lists with react-window". <https://web.dev/articles/virtualize-long-lists-react-window>
- web.dev, "How large DOM sizes affect interactivity, and what you can do about it". <https://web.dev/articles/dom-size-and-interactivity>
- web.dev, "content-visibility: the new CSS property that boosts your rendering performance". <https://web.dev/articles/content-visibility>
- Brian Vaughn, react-window repository and documentation. <https://github.com/bvaughn/react-window>
- TanStack Virtual documentation. <https://tanstack.com/virtual/latest>
- MDN Web Docs, "Window: requestAnimationFrame() method". <https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame>
- MDN Web Docs, "content-visibility". <https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/content-visibility>
- W3C Web Accessibility Initiative, "Feed Pattern", ARIA Authoring Practices Guide. <https://www.w3.org/WAI/ARIA/apg/patterns/feed/>
