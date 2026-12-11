---
title: Debounce and Throttle
slug: debounce-and-throttle
category: user-interface
kind: pattern
summary: Tame bursts of events by running a handler once after the burst ends (debounce) or at most once per interval while it lasts (throttle).
aliases:
  - Debouncing
  - Throttling (client-side)
  - Rate-limiting event handlers
tags:
  - events
  - performance
  - input-handling
  - frontend
related:
  - throttling
  - rate-limiting
  - backpressure
  - virtualized-list
  - event-loop
  - observer
  - optimistic-ui
---

# Debounce and Throttle

## Summary

User interfaces receive events in bursts: a keystroke every 80 milliseconds, dozens of scroll events per second, a resize event for every pixel a window is dragged. Debouncing waits until the burst has paused for a set time, then runs the handler once with the latest input. Throttling runs the handler at most once per interval while the burst continues. Both turn a flood of events into a controlled trickle of work; they differ in whether the user sees results during the burst or only after it.

## Also known as

Debouncing; throttling (client-side); rate-limiting event handlers. "Debounce" comes from electronics, where a mechanical [switch](https://en.wikipedia.org/wiki/Switch#Contact_bounce) bounces between open and closed for a few milliseconds when pressed, and circuits or firmware ignore the bounces so that one press counts once.

## Intent

Decouple how often events arrive from how often expensive work runs, so the interface stays responsive and backends are not flooded, while still reacting to the user's actual intent: the final value of a search box, the current scroll position, the settled size of a window.

## Problem

An online store has a product search box with live suggestions. The first implementation listens to the `input` event and calls the search API on every keystroke. A customer typing "wireless headphones" at normal speed fires 19 requests in under two seconds. Seventeen of those are for prefixes nobody wanted ("w", "wi", "wir"...). The suggestion list flickers through each result set. Worse, responses arrive out of order: the reply for "wireless head" lands after the reply for "wireless headphones" and overwrites it, so the customer sees stale suggestions for the text they finished typing.

On the same site, the product page saves a "recently viewed" scroll position and lazily loads reviews based on scroll depth. The scroll handler runs layout-reading code on every scroll event, which on a phone means dozens of times per second, and scrolling becomes jerky. Meanwhile, the order notes field autosaves on every keystroke, and the API team is asking why one customer produced 600 PATCH requests in ten minutes.

Each case has the same shape: events arrive much faster than the work they trigger is worth doing.

## Context and forces

- **Events are cheap to produce and expensive to handle.** A keystroke costs nothing; a network request, a re-render of a long list, or a layout read can cost a lot.
- **The user cares about intent, not every intermediate state.** The final search term matters more than each prefix.
- **Some feedback must stay continuous.** A sticky header or a progress indicator that only updates when scrolling stops feels broken.
- **Latency is visible.** Every millisecond of delay before acting is delay the user can feel. Long debounce waits make an interface feel sluggish.
- **Work must not be lost.** An autosave that is still waiting when the user closes the tab loses data.
- **Asynchronous results can race.** Reducing how often you call does not by itself stop an old response from overwriting a newer one.

## Solution

Wrap the handler in a function that decides, for each incoming call, whether to run the handler now, later, or not at all. There are two policies.

**Debounce** delays the handler until no new call has arrived for `wait` milliseconds. Every new call restarts the timer. The handler runs once, on the trailing edge of the burst, with the most recent arguments. A leading-edge variant runs immediately on the first call and then ignores the rest of the burst, which suits buttons that must not be double-submitted.

**Throttle** runs the handler at most once per `interval` milliseconds. The first call runs immediately; calls during the interval are collapsed into one trailing call with the latest arguments, which runs when the interval ends. During a continuous burst the handler therefore runs at a steady rate.

Rules of thumb for choosing: if only the final value matters (search terms, form validation, window resize layout), debounce. If the user needs to see progress during the burst (scroll-linked effects, drag previews, progress reporting, periodic autosave), throttle. For visual updates tied to scrolling or pointer movement, throttle to the display's frame rate with [requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) instead of a fixed interval.

The participants are:

- **Event source**: the input, scroll container, window, or socket producing events.
- **Wrapper**: the debounced or throttled function, holding a timer, the latest arguments, and the time of the last run.
- **Handler**: the expensive work.
- **Control methods**: `cancel` to drop pending work (for example when a component unmounts) and `flush` to run pending work immediately (for example before the page unloads).

Do not confuse this pattern with its server-side namesakes. [Throttling](../throttling/) in cloud architecture is a service limiting the resources a tenant or operation may consume, and [Rate Limiting](../rate-limiting/) rejects requests beyond a quota. Those protect a shared service from its clients. Debounce and throttle run inside the client and decide how often the client produces work in the first place; they reduce load but enforce nothing.

## Structure

```mermaid
sequenceDiagram
    participant U as User events
    participant D as Debounced (wait 250 ms)
    participant T as Throttled (interval 250 ms)
    U->>D: event at 0 ms
    U->>T: event at 0 ms
    T-->>T: run now (leading)
    U->>D: event at 100 ms (timer restarts)
    U->>T: event at 100 ms (saved for trailing)
    U->>D: event at 200 ms (timer restarts)
    U->>T: event at 200 ms (replaces saved)
    T-->>T: run at 250 ms with 200 ms args
    D-->>D: quiet for 250 ms, run at 450 ms with 200 ms args
```

Three events arrive 100 milliseconds apart. The throttled wrapper runs on the first event and again when its interval ends, using the latest arguments, so it produces regular output during the burst. The debounced wrapper keeps postponing; it runs once, 250 milliseconds after the last event, with the final arguments.

## Example

Both wrappers below are typed generically over the handler's arguments, collapse calls to the latest arguments, and expose `cancel` and `flush`. The clock is injectable for tests.

```typescript
export interface Controlled<A extends unknown[]> {
  (...args: A): void;
  cancel(): void;
  flush(): void;
}

type Timer = ReturnType<typeof setTimeout>;

export function debounce<A extends unknown[]>(
  fn: (...args: A) => void,
  waitMs: number,
  { leading = false, trailing = true }: { leading?: boolean; trailing?: boolean } = {},
): Controlled<A> {
  let timer: Timer | undefined;
  let pendingArgs: A | undefined;

  const invokePending = (): void => {
    const args = pendingArgs;
    pendingArgs = undefined;
    if (args) fn(...args);
  };

  const debounced = (...args: A): void => {
    const startingBurst = timer === undefined;
    if (timer !== undefined) clearTimeout(timer);
    if (leading && startingBurst) fn(...args);
    else pendingArgs = args;
    timer = setTimeout(() => {
      timer = undefined;
      if (trailing) invokePending();
      else pendingArgs = undefined;
    }, waitMs);
  };

  const cancel = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    pendingArgs = undefined;
  };

  const flush = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    invokePending();
  };

  return Object.assign(debounced, { cancel, flush });
}

export function throttle<A extends unknown[]>(
  fn: (...args: A) => void,
  intervalMs: number,
  now: () => number = () => performance.now(),
): Controlled<A> {
  let lastRun = Number.NEGATIVE_INFINITY;
  let timer: Timer | undefined;
  let pendingArgs: A | undefined;

  const run = (args: A): void => {
    lastRun = now();
    fn(...args);
  };

  const runPending = (): void => {
    timer = undefined;
    const args = pendingArgs;
    pendingArgs = undefined;
    if (args) run(args);
  };

  const throttled = (...args: A): void => {
    const remaining = intervalMs - (now() - lastRun);
    if (remaining <= 0 && timer === undefined) {
      run(args); // leading edge
      return;
    }
    pendingArgs = args; // keep only the latest call for the trailing edge
    timer ??= setTimeout(runPending, Math.max(remaining, 0));
  };

  const cancel = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    pendingArgs = undefined;
  };

  const flush = (): void => {
    if (timer === undefined) return;
    clearTimeout(timer);
    runPending();
  };

  return Object.assign(throttled, { cancel, flush });
}
```

The search box debounces requests and also cancels the previous request with an `AbortController`, because debouncing reduces the number of requests but cannot stop an older one from finishing last.

```typescript
interface Suggestion {
  sku: string;
  name: string;
}

const searchInput = document.querySelector<HTMLInputElement>("#product-search");
const suggestionList = document.querySelector<HTMLUListElement>("#suggestions");
if (!searchInput || !suggestionList) throw new Error("search markup missing");

let inFlight: AbortController | undefined;

function showSuggestions(items: Suggestion[]): void {
  suggestionList!.replaceChildren(
    ...items.map((item) => {
      const li = document.createElement("li");
      li.textContent = item.name;
      li.dataset.sku = item.sku;
      return li;
    }),
  );
}

const fetchSuggestions = debounce(async (query: string) => {
  inFlight?.abort();
  if (query.length < 2) {
    showSuggestions([]);
    return;
  }
  const controller = new AbortController();
  inFlight = controller;
  try {
    const url = `/api/products/suggest?q=${encodeURIComponent(query)}`;
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    showSuggestions((await response.json()) as Suggestion[]);
  } catch (error) {
    if (!controller.signal.aborted) console.warn("suggestions failed", error);
  }
}, 250);

searchInput.addEventListener("input", () => fetchSuggestions(searchInput.value.trim()));
```

The order notes field autosaves with a throttle, so a long typing session saves every five seconds rather than never (as a debounce would while the user keeps typing) or on every keystroke. Pending work is flushed when the page is hidden, so the last edit is not lost.

```typescript
const notes = document.querySelector<HTMLTextAreaElement>("#order-notes");
if (!notes) throw new Error("notes markup missing");
const orderId = notes.dataset.orderId ?? "";

const saveNotes = throttle((text: string) => {
  void fetch(`/api/orders/${orderId}/notes`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text }),
    keepalive: true, // lets the request finish if the page is closing
  });
}, 5_000);

notes.addEventListener("input", () => saveNotes(notes.value));
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") saveNotes.flush();
});
```

## When to use

- Search-as-you-type, autocomplete, and live validation that call a server: debounce.
- Recomputing layout or charts after a window or panel resize: debounce.
- Scroll- or pointer-driven effects such as sticky headers, parallax, drag previews, and "load more" checks: throttle, ideally to animation frames.
- Periodic autosave, analytics heartbeats, or progress reporting during continuous activity: throttle.
- Preventing double submission of a button or form: leading-edge debounce (better still, disable the control while the request runs).
- Collapsing bursts of messages from a WebSocket or an [Observer](../observer/) subscription before re-rendering.

## When to not use

- When every event matters, such as keystrokes in a text editor's undo history, or financial order entry. Dropping or merging events changes meaning.
- When the handler is cheap. Debouncing a function that takes microseconds only adds latency.
- As protection for a server. Clients can be modified or buggy; enforce limits on the server with [Rate Limiting](../rate-limiting/) or [Throttling](../throttling/).
- When a native mechanism already solves the problem: `IntersectionObserver` for "is this element visible", `ResizeObserver` for element size, CSS for scroll-linked styling, `passive` listeners for scroll performance.
- When the producer can be told to slow down. Between components you control, [Backpressure](../backpressure/) is more precise than discarding intermediate events.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Cuts redundant work, requests, and re-renders dramatically | Adds latency: debounced results appear only after the user pauses |
| Keeps the main thread free for input and animation | Intermediate states are dropped, which is wrong when they matter |
| Tiny, dependency-free, easy to apply at the edge of a handler | Timers make code harder to test without fake clocks |
| Throttle keeps feedback flowing during continuous input | Pending work can be lost on unmount or unload without `flush` |
| Composes with cancellation to tame racing requests | Does not by itself prevent out-of-order async results |

The central tension is between responsiveness and efficiency. A longer debounce wait means fewer requests and a slower-feeling interface; a shorter one feels snappy and does more work. Throttle trades the same way through its interval. Pick numbers from the user's perspective first (150 to 300 milliseconds for typing feels natural to most people) and then check that the resulting load is acceptable, instead of choosing a long delay to protect a backend that should protect itself.

## Implementation notes

- **Keep one wrapper instance.** Creating a new debounced function on every render (a common mistake in component frameworks) gives each call its own timer, and nothing is debounced. Create it once and hold it in a stable reference.
- **Clean up.** Call `cancel` when a component unmounts or a dialog closes, so stale handlers do not run against removed elements.
- **Flush on exit.** For saves, flush on `visibilitychange` or `pagehide` and use `keepalive` or `navigator.sendBeacon` so the request survives the page.
- **Handle races separately.** Pair debounced fetches with `AbortController`, or tag responses with a request counter and ignore older ones.
- **Add a maximum wait when needed.** A debounce with no upper bound never fires while events keep coming. Lodash's `debounce` offers a `maxWait` option for this; its `throttle` is implemented as a debounce whose `maxWait` equals the wait.
- **Frame-based throttling.** For visual work, schedule at most one `requestAnimationFrame` callback at a time and read the latest state inside it; see the scroll handling in [Virtualized List](../virtualized-list/).
- **Test with fake timers.** Most test runners can replace `setTimeout` and advance time; the `now` parameter makes throttle deterministic too.
- **Respect the event loop.** Timer callbacks run as tasks on the [Event Loop](../event-loop/); a busy main thread delays them, so treat the wait as a minimum, not an exact time.

## Known uses

- Lodash and Underscore provide `debounce` and `throttle`, the de facto reference implementations in JavaScript.
- RxJS provides `debounceTime`, `throttleTime`, and `auditTime` operators for streams.
- Browsers throttle timers in background tabs and coalesce input events to the frame rate internally.
- Keyboard firmware and microcontroller code debounce mechanical switches, the origin of the term.

## Related patterns

- [Throttling](../throttling/): the server-side pattern for capping resource use by tenants or operations; similar word, different place and purpose.
- [Rate Limiting](../rate-limiting/): rejects requests beyond a quota at the server or gateway; the enforcement that client-side throttling cannot provide.
- [Backpressure](../backpressure/): lets a consumer signal a producer to slow down, instead of the consumer silently dropping events.
- [Virtualized List](../virtualized-list/): relies on frame-throttled scroll handling and often a debounced filter.
- [Event Loop](../event-loop/): the scheduling model that runs the timers these wrappers depend on.
- [Observer](../observer/): event subscriptions are the usual source of the bursts being tamed.
- [Optimistic UI](../optimistic-ui/): pairs with debounced saves so the interface shows changes immediately while the server catches up.

## References and further reading

- Lodash documentation, "_.debounce" and "_.throttle". <https://lodash.com/docs/#debounce>
- David Corbacho, "Debouncing and Throttling Explained Through Examples", CSS-Tricks, 2016. <https://css-tricks.com/debouncing-throttling-explained-examples/>
- MDN Web Docs, "Debounce" (glossary). <https://developer.mozilla.org/en-US/docs/Glossary/Debounce>
- MDN Web Docs, "Throttle" (glossary). <https://developer.mozilla.org/en-US/docs/Glossary/Throttle>
- MDN Web Docs, "Window: requestAnimationFrame() method". <https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame>
- MDN Web Docs, "AbortController". <https://developer.mozilla.org/en-US/docs/Web/API/AbortController>
- web.dev, "Optimize Interaction to Next Paint". <https://web.dev/articles/optimize-inp>
- Wikipedia, "Switch", section "Contact bounce". <https://en.wikipedia.org/wiki/Switch#Contact_bounce>
