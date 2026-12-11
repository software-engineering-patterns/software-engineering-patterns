---
title: Server-Side Rendering
slug: server-side-rendering
category: user-interface
kind: pattern
summary: Generate a page's HTML on the server for each request, so the browser can display meaningful content before, or without, running application JavaScript.
aliases:
  - SSR
  - Universal Rendering
  - Isomorphic Rendering
tags:
  - rendering
  - hydration
  - web-performance
  - seo
related:
  - static-site-generation
  - islands-architecture
  - progressive-enhancement
  - app-shell
  - skeleton-screen
  - backends-for-frontends
  - cache-aside
  - micro-frontends
---

# Server-Side Rendering

## Summary

With server-side rendering (SSR), the server runs your view code for each request and responds with complete HTML for the page, already filled with data. The browser can paint content as soon as the HTML arrives. If the page needs interactivity, client JavaScript then "hydrates" that HTML instead of building the page from scratch.

## Also known as

SSR. Universal rendering and isomorphic rendering describe the modern variant where the same components run on the server and in the browser. Traditional server-side templating (PHP, JSP, Rails views) is the same idea without client-side hydration.

## Intent

Shorten the time until the user sees real content, make every page indexable and shareable without executing JavaScript, and move data fetching close to the data, while still allowing a rich client experience after load.

## Problem

Consider an order-tracking page for a retailer, built as a client-rendered [single-page application](https://en.wikipedia.org/wiki/Single-page_application). A customer taps a link in a shipping email on a phone with a weak signal. The server returns an almost empty HTML document with a `<div id="root"></div>` and a 400 KB script. The phone downloads the script, parses and runs it, the app boots, discovers the route, calls the orders API, waits for the response, and finally renders the order status. That is three sequential network round trips plus heavy main-thread work before the customer sees a single word. The page shows a spinner for four or five seconds.

The same page fares badly elsewhere. Link previews in chat apps show a blank card, because their crawlers do not run JavaScript. Some search crawlers index the page late or partially. Customers with script blocked, or with a script that failed to load from a flaky CDN, see nothing at all.

The underlying issue is that the browser cannot show anything until the application has run, and the application cannot run until it has been downloaded.

## Context and forces

- **Perceived speed drives behavior.** Time to first meaningful content, measured for example as Largest Contentful Paint, strongly affects bounce and conversion.
- **Servers are close to data.** A server in the same region as the database fetches in milliseconds what a phone needs hundreds of milliseconds for.
- **Crawlers and previews want HTML.** [Search engine optimization](https://en.wikipedia.org/wiki/Search_engine_optimization) and social previews work best with content in the initial response.
- **Rendering costs server CPU.** Every request now runs view code, which needs capacity and adds to [time to first byte](https://en.wikipedia.org/wiki/Time_to_first_byte).
- **Interactivity still needs JavaScript.** Rendered HTML looks ready before it is, and hydration can make it unresponsive for a while.
- **Personalized data resists caching.** Pages that differ per user cannot be served from a shared cache as easily as static files.

## Solution

On each request, the server resolves the route, fetches the data the page needs, renders the view to an HTML string or stream, and sends it with the data embedded. In the universal variant, the browser then downloads the same components and hydrates: it attaches event handlers to the existing DOM and adopts the embedded data as initial state, without re-fetching.

The participants are:

- **Request handler.** Maps the URL to a page and owns status codes, redirects, and caching headers.
- **Data loader.** Fetches what the page needs on the server, often in parallel, close to the services.
- **Renderer.** Turns components or templates plus data into HTML. Streaming renderers flush the head and early markup before slow data is ready.
- **Serialized state.** The data used for rendering, embedded safely in the HTML so the client does not fetch it again.
- **Hydration script (optional).** Client code that attaches behavior to the server-rendered DOM.

SSR answers one question: where and when HTML is produced. It answers "on the server, per request". [Static Site Generation](../static-site-generation/) answers "on the server, at build time". [Islands Architecture](../islands-architecture/) keeps SSR's HTML and changes how much of it is hydrated.

## Structure

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Web server
    participant API as Orders service
    B->>S: GET /orders/A1001
    S->>API: fetch order A1001
    S-->>B: stream head and page header
    API-->>S: order data
    S-->>B: stream order HTML and serialized state
    B->>B: paint content (no JavaScript needed)
    B->>S: GET /assets/order-page.js
    B->>B: hydrate: attach handlers, adopt state
```

The server starts responding before the order data arrives, so the browser can begin fetching stylesheets and paint the frame. When the data lands, the server renders and flushes the rest. The page is readable at that point. The client script then hydrates, making buttons such as "Cancel order" interactive without re-requesting the order.

## Example

This example uses Node's built-in HTTP server and plain template functions so you can see every moving part; frameworks such as Next.js, Nuxt, SvelteKit, and Remix automate the same steps. The server streams the page in two flushes and embeds state safely.

```typescript
// server.ts
import { createServer, type ServerResponse } from "node:http";

interface Order {
  id: string;
  status: "processing" | "shipped" | "delivered" | "canceled";
  items: { name: string; quantity: number }[];
  cancellable: boolean;
}

const escapeHtml = (s: string): string =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

// JSON inside <script> must not contain "</script>", so escape every "<".
const serializeState = (value: unknown): string =>
  JSON.stringify(value).replaceAll("<", "\\u003c");

function renderOrder(order: Order): string {
  const items = order.items
    .map((i) => `<li>${escapeHtml(i.name)} &times; ${i.quantity}</li>`)
    .join("");
  const cancel = order.cancellable
    ? `<form method="post" action="/orders/${escapeHtml(order.id)}/cancel">
         <button type="submit">Cancel order</button>
       </form>`
    : "";
  return `<h1>Order ${escapeHtml(order.id)}</h1>
    <p class="status" data-status>${order.status}</p>
    <ul>${items}</ul>${cancel}`;
}

async function fetchOrder(id: string): Promise<Order | undefined> {
  const response = await fetch(`http://orders.internal/v1/orders/${encodeURIComponent(id)}`, {
    signal: AbortSignal.timeout(1_500),
  });
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`orders service returned ${response.status}`);
  return (await response.json()) as Order;
}

async function handleOrderPage(id: string, res: ServerResponse): Promise<void> {
  const orderPromise = fetchOrder(id); // start fetching before writing anything
  orderPromise.catch(() => {}); // handled below; avoid an unhandled rejection while we write the head

  res.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "private, no-store", // personalized page
  });
  res.write(`<!doctype html><html lang="en"><head>
    <meta charset="utf-8"><title>Your order</title>
    <link rel="stylesheet" href="/assets/site.css">
    <script type="module" src="/assets/order-page.js"></script>
    </head><body><header>Outdoor Supply Co.</header><main id="order">`);

  try {
    const order = await orderPromise;
    if (!order) {
      res.end(`<p>We could not find that order.</p></main></body></html>`);
      return;
    }
    res.end(`${renderOrder(order)}</main>
      <script type="application/json" id="initial-state">${serializeState(order)}</script>
      </body></html>`);
  } catch (error) {
    console.error("order page render failed", error);
    res.end(`<p>Order details are temporarily unavailable. Please refresh in a moment.</p></main></body></html>`);
  }
}

createServer((req, res) => {
  const match = /^\/orders\/([\w-]+)$/.exec(req.url ?? "");
  if (req.method === "GET" && match) {
    void handleOrderPage(match[1], res);
    return;
  }
  res.writeHead(404).end("Not found");
}).listen(3000);
```

Because the status line has already been sent when the body starts streaming, a missing order gets a friendly message with status 200. If correct status codes matter for that case, await the data before calling `writeHead` and stream only the slow parts after it. That choice between streaming early and knowing the status first is one of the real design decisions in SSR.

The client script hydrates the page. Module scripts are deferred, so it runs after the document is parsed. It reads the embedded state instead of calling the API again, and upgrades the cancel form into an in-place action. Without the script, the form still works as a normal POST.

```typescript
// order-page.ts (browser)
interface Order { id: string; status: string; cancellable: boolean }

const stateElement = document.getElementById("initial-state");
if (stateElement?.textContent) {
  const order = JSON.parse(stateElement.textContent) as Order;
  const statusElement = document.querySelector<HTMLElement>("[data-status]")!;
  const form = document.querySelector<HTMLFormElement>("#order form");

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector("button")!;
    button.disabled = true;
    const response = await fetch(`/api/orders/${encodeURIComponent(order.id)}/cancel`, { method: "POST" });
    if (response.ok) {
      statusElement.textContent = "canceled";
      form.remove();
    } else {
      button.disabled = false;
      statusElement.textContent = `${order.status} (cancellation failed, please try again)`;
    }
  });
}
```

## When to use

- Content must appear quickly on first load, especially on mobile networks and lower-end devices.
- Pages are personalized or change too often to prebuild, such as account pages, search results, or inventory-dependent listings.
- Search ranking, link previews, or access for clients without JavaScript matter.
- The data a page needs lives near your servers, and fetching it from the browser would take several round trips.
- You want one component model for both server and client, so that the same view renders initial HTML and later updates.

## When to not use

- Content is the same for every visitor and changes rarely. [Static Site Generation](../static-site-generation/) serves it faster and cheaper from a CDN.
- The application lives behind a login, is used for hours at a time, and first-load speed matters little (internal dashboards, editors). A client-rendered app with an [App Shell](../app-shell/) is simpler.
- Your servers cannot absorb the rendering load at peak, and you have no caching story for rendered output.
- Most of the page is interactive, so hydration costs nearly as much as client rendering and SSR mainly adds a fast but unresponsive first paint.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Fast first contentful paint, no blank page while scripts load | Server CPU and memory per request; needs capacity planning |
| Content is indexable and previewable without JavaScript | Time to first byte grows with the slowest data dependency unless you stream |
| Data fetching happens close to services, in parallel | Hydration can leave a page visible yet unresponsive |
| Works with progressive enhancement: forms and links function before scripts | Code must run in two environments; browser-only APIs need guards |
| Per-request rendering handles personalization naturally | Personalized HTML is hard to cache at the edge |

The central tension is between the speed of seeing and the speed of doing. SSR makes the page visible early, and in its universal form it then asks the browser to download and execute the same components to make it interactive. If hydration is heavy, you have moved the wait rather than removed it, and users may tap buttons that do not respond yet. Streaming, selective hydration, and islands all exist to narrow that gap.

## Implementation notes

- **Stream when data is slow.** Flush the head early so the browser starts loading CSS and fonts while the server waits for data. React's `renderToPipeableStream` and similar APIs do this with suspense boundaries.
- **Avoid hydration mismatches.** Server and client must produce identical markup. Timestamps, random IDs, locale and time zone formatting, and `window` checks in render code are frequent causes.
- **Serialize state safely.** Escape `<` in embedded JSON to prevent script injection, and never embed data the user should not see.
- **Cache what you can.** Cache data with [Cache-Aside](../cache-aside/), cache anonymous pages at a CDN with short lifetimes, and mark personalized responses `private`.
- **Set budgets on data fetching.** Use timeouts on every upstream call so one slow service cannot hold the whole response.
- **Design for no JavaScript first.** Real links and forms in the server HTML make hydration an enhancement rather than a requirement; see [Progressive Enhancement](../progressive-enhancement/).
- **Measure on real devices.** Track Largest Contentful Paint and Interaction to Next Paint separately; SSR usually improves the first and can worsen the second.

## Known uses

- Next.js, Nuxt, SvelteKit, Remix, and Angular's server rendering support provide universal SSR with hydration for their respective frameworks.
- React provides `renderToPipeableStream` for streaming server rendering and `hydrateRoot` for client hydration.
- Classic server-rendered frameworks such as Ruby on Rails, Django, Laravel, and ASP.NET MVC render HTML per request with templates.
- Hotwire (Turbo) and htmx build interactivity by fetching server-rendered HTML fragments instead of JSON.

## Related patterns

- [Static Site Generation](../static-site-generation/): renders at build time instead of per request; the better choice for content shared by all visitors.
- [Islands Architecture](../islands-architecture/): keeps server-rendered HTML and hydrates only interactive regions.
- [Progressive Enhancement](../progressive-enhancement/): the design principle that makes server HTML useful before scripts load.
- [App Shell](../app-shell/): the client-rendered alternative that caches a UI frame and fetches content later.
- [Skeleton Screen](../skeleton-screen/): a placeholder that streaming SSR can flush while data is pending.
- [Backends for Frontends](../backends-for-frontends/): an SSR server often acts as the BFF for its pages.
- [Cache-Aside](../cache-aside/): keeps per-request rendering fast by caching upstream data.
- [Micro-Frontends](../micro-frontends/): can be composed on the server, with each team's fragment rendered by SSR.

## References and further reading

- Jason Miller and Addy Osmani, "Rendering on the Web", web.dev. <https://web.dev/articles/rendering-on-the-web>
- Lydia Hallie and Addy Osmani, "Server-side Rendering", in *Learning Patterns*, patterns.dev.
- React documentation, "renderToPipeableStream". <https://react.dev/reference/react-dom/server/renderToPipeableStream>
- React documentation, "hydrateRoot". <https://react.dev/reference/react-dom/client/hydrateRoot>
- web.dev, "Largest Contentful Paint (LCP)". <https://web.dev/articles/lcp>
- web.dev, "Interaction to Next Paint (INP)". <https://web.dev/articles/inp>
- Wikipedia, "Hydration (web development)". <https://en.wikipedia.org/wiki/Hydration_(web_development)>
- Wikipedia, "Server-side scripting". <https://en.wikipedia.org/wiki/Server-side_scripting>
