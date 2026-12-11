---
title: App Shell
slug: app-shell
category: user-interface
kind: pattern
summary: Split a web app into a small, cached shell (layout, navigation, core scripts and styles) that loads instantly from the device, and dynamic content that is fetched into it.
aliases:
  - Application Shell Architecture
  - App Shell Model
tags:
  - progressive-web-apps
  - service-worker
  - offline
  - performance
  - frontend
related:
  - skeleton-screen
  - server-side-rendering
  - progressive-enhancement
  - islands-architecture
  - static-site-generation
  - cache-aside
  - graceful-degradation
  - micro-frontends
---

# App Shell

## Summary

The app shell is the minimal HTML, CSS, and JavaScript needed to draw an application's user interface frame: header, navigation, layout, and the code that fetches and renders content. A [service worker](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API) caches the shell on the first visit, so every later visit paints the frame from the device immediately, even on a slow or absent network, and only the content travels over the wire. It is the web's version of how native apps work: the app is installed once, and data is fetched at run time.

## Also known as

Application shell architecture, app shell model. The term comes from Addy Osmani and Matt Gaunt's work on [Progressive Web Apps](https://en.wikipedia.org/wiki/Progressive_web_app) (PWAs) at Google in 2015.

## Intent

Make repeat visits to a web application render meaningful structure instantly and reliably, independent of network quality, by separating the stable interface frame from changing content and caching the frame on the device.

## Problem

A field-service company gives its technicians a web app for their daily job list, job details, and parts inventory. The technicians work in basements, rural sites, and parking garages. Every time they open the app, the browser requests the HTML, a 400 KB JavaScript bundle, styles, fonts, and icons, then calls the jobs API. On a strong connection it takes two seconds. In a basement with one bar of signal, it takes 25 seconds of white screen, or fails outright with the browser's "No internet" page.

The frustrating part is that almost none of those bytes changed since yesterday. The header, the bottom navigation, the job card layout, and the JavaScript that renders them are identical across visits and only change when the team deploys. The browser's HTTP cache helps a little, but the HTML document itself is still fetched from the network on every navigation, so a slow or missing network still means a blank screen. What actually needs the network is the job list: a few kilobytes of JSON.

## Context and forces

- **Repeat visits dominate.** Many apps (email, chat, dashboards, internal tools) are opened many times a day by the same people.
- **Networks are unreliable.** Mobile connections drop, stall, and vary from fast to useless, sometimes in the same minute. "Lie-fi" (a connection that claims to work but barely does) is worse than offline.
- **First paint shapes perception.** Users judge an app in the first second; a frame that appears instantly buys patience for the content.
- **Shell and content change at different rates.** The frame changes per deployment, content changes per minute.
- **Freshness matters.** A cached shell must update when you deploy, without stranding users on an old version for weeks.
- **Search engines and first visits.** Content fetched by client-side JavaScript after the shell loads is slower on the first visit and harder to index than server-rendered HTML.

## Solution

Divide the application into two parts and cache them differently.

The **shell** is the static frame: an HTML document with the layout and navigation, the critical CSS, the JavaScript for routing and rendering, icons, and fonts. It contains no user-specific or time-sensitive data. A service worker precaches the shell when it installs, under a versioned cache name, and serves it from the cache for every navigation request. A deployment produces a new shell version; the new service worker installs it alongside the old one and switches over when it activates.

The **content** is everything dynamic: API responses, user data, images in posts. The shell's JavaScript fetches it at run time with a caching strategy chosen per resource: network-first for data that must be fresh, stale-while-revalidate for data that can lag a little, cache-first for immutable assets such as hashed images.

The participants are:

- **Shell document and assets**: the minimal HTML, CSS, and JavaScript, with no content baked in.
- **Service worker**: a script the browser runs in the background, between the page and the network; it precaches the shell, answers navigations with it, and applies content caching strategies.
- **Shell cache**: a versioned cache holding the shell assets.
- **Content loader**: client code in the shell that fetches data, renders it into the content area, and shows loading and offline states (often a [Skeleton Screen](../skeleton-screen/)).
- **Update flow**: logic that detects a new shell version and activates it at a safe moment.

App shell is a client-side caching architecture. It is often contrasted with [Server-Side Rendering](../server-side-rendering/), where the server returns complete HTML for each URL. The two can be combined: a server can stream the shell first and content after, and a service worker can cache server-rendered shell fragments.

## Structure

```mermaid
sequenceDiagram
    participant B as Browser page
    participant SW as Service worker
    participant C as Shell cache
    participant N as Network
    Note over SW,C: First visit: install precaches shell
    SW->>N: fetch shell assets
    N-->>SW: shell.html, app.js, app.css
    SW->>C: store under shell-v42
    Note over B,N: Later visits
    B->>SW: navigate to /jobs/123
    SW->>C: match shell.html
    C-->>SW: cached shell
    SW-->>B: shell (instant paint)
    B->>SW: GET /api/jobs/123
    SW->>N: network first
    N-->>SW: JSON (or failure)
    SW-->>B: JSON, or cached copy, or offline error
    B->>B: render content into shell
```

On the first visit the page loads normally and the service worker installs in the background, precaching the shell. On later visits, every navigation is answered from the shell cache without touching the network, so the frame paints immediately. The shell's script then requests content; the service worker tries the network, falls back to a cached response if it has one, and the shell renders either the data or an offline state.

## Example

The service worker below precaches a versioned shell, serves the shell for every navigation, uses network-first with a cache fallback for the jobs API, and deletes old shell caches on activation. Build tooling would normally generate the asset list with content hashes.

```typescript
/// <reference lib="webworker" />
const sw = self as unknown as ServiceWorkerGlobalScope;

const SHELL_VERSION = "shell-v42";
const DATA_CACHE = "data-v1";
const SHELL_URL = "/shell.html";
const SHELL_ASSETS = [SHELL_URL, "/assets/app.3f9c1a.js", "/assets/app.91ab07.css", "/assets/icons.svg"];

sw.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL_VERSION).then((cache) => cache.addAll(SHELL_ASSETS)));
});

sw.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.filter((n) => n.startsWith("shell-") && n !== SHELL_VERSION).map((n) => caches.delete(n)),
      );
      await sw.clients.claim();
    })(),
  );
});

sw.addEventListener("message", (event) => {
  if (event.data === "activate-new-shell") void sw.skipWaiting();
});

sw.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== sw.location.origin || request.method !== "GET") return;

  if (request.mode === "navigate") {
    event.respondWith(serveShell());
  } else if (url.pathname.startsWith("/api/jobs")) {
    event.respondWith(networkFirst(request));
  } else if (SHELL_ASSETS.includes(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
});

async function serveShell(): Promise<Response> {
  const cached = await caches.match(SHELL_URL, { cacheName: SHELL_VERSION });
  return cached ?? fetch(SHELL_URL);
}

async function cacheFirst(request: Request): Promise<Response> {
  return (await caches.match(request)) ?? fetch(request);
}

async function networkFirst(request: Request): Promise<Response> {
  const cache = await caches.open(DATA_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await cache.match(request);
    return cached ?? Response.json({ error: "offline" }, { status: 503 });
  }
}
```

The page side registers the service worker, routes inside the shell, and renders content into the `<main>` element. It tells the user when a new shell is waiting instead of swapping code out from under them.

```typescript
interface Job {
  id: string;
  customer: string;
  address: string;
  scheduledFor: string;
  status: "scheduled" | "in-progress" | "done";
}

const main = document.querySelector<HTMLElement>("main");
if (!main) throw new Error("shell markup missing <main>");

async function loadJson<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(response.status === 503 ? "You are offline" : `HTTP ${response.status}`);
  return (await response.json()) as T;
}

function card(title: string, lines: string[]): HTMLElement {
  const article = document.createElement("article");
  const heading = document.createElement("h2");
  heading.textContent = title;
  article.append(heading, ...lines.map((text) => Object.assign(document.createElement("p"), { textContent: text })));
  return article;
}

async function renderRoute(target: HTMLElement, pathname: string): Promise<void> {
  target.setAttribute("aria-busy", "true");
  try {
    const match = /^\/jobs\/([\w-]+)$/.exec(pathname);
    if (match?.[1]) {
      const job = await loadJson<Job>(`/api/jobs/${match[1]}`);
      target.replaceChildren(card(job.customer, [job.address, job.scheduledFor, job.status]));
    } else {
      const jobs = await loadJson<Job[]>("/api/jobs?date=today");
      target.replaceChildren(...jobs.map((j) => card(j.customer, [j.address, j.status])));
    }
  } catch (error) {
    target.replaceChildren(card("Could not load", [error instanceof Error ? error.message : "Unknown error"]));
  } finally {
    target.setAttribute("aria-busy", "false");
  }
}

document.addEventListener("click", (event) => {
  const link = (event.target as Element | null)?.closest("a[data-route]");
  if (!(link instanceof HTMLAnchorElement)) return;
  event.preventDefault();
  history.pushState(null, "", link.pathname);
  void renderRoute(main, link.pathname);
});
window.addEventListener("popstate", () => void renderRoute(main, location.pathname));

async function registerShell(): Promise<void> {
  if (!("serviceWorker" in navigator)) return; // the app still works, just without the offline shell
  const registration = await navigator.serviceWorker.register("/sw.js");
  registration.addEventListener("updatefound", () => {
    const next = registration.installing;
    next?.addEventListener("statechange", () => {
      if (next.state === "installed" && navigator.serviceWorker.controller) {
        showUpdateBanner(() => next.postMessage("activate-new-shell"));
      }
    });
  });
  navigator.serviceWorker.addEventListener("controllerchange", () => location.reload());
}

declare function showUpdateBanner(onAccept: () => void): void;

void renderRoute(main, location.pathname);
void registerShell();
```

On a technician's second visit, the header, navigation, and empty job cards paint from the device in a fraction of a second. If the basement has no signal, the jobs list falls back to the last cached response, and the shell shows an offline message for anything it has never seen.

## When to use

- A single-page application whose users return often, such as email, messaging, project tools, dashboards, and field apps.
- Users are on mobile or unreliable networks, and a blank screen during loading is a real cost.
- The interface frame is stable across routes, and content can be rendered on the client from an API.
- You want installable, offline-capable behavior: launch from the home screen, work through brief network drops.
- Deployments are frequent enough that you have a build pipeline able to version and hash shell assets.

## When to not use

- Content sites (news, documentation, marketing pages) where most visits are first visits from search. [Server-Side Rendering](../server-side-rendering/) or [Static Site Generation](../static-site-generation/) gives faster first visits and better indexing.
- Pages that are mostly content with little interactivity. [Islands Architecture](../islands-architecture/) or plain server-rendered HTML fits better.
- When the "shell" would be most of the app. If every route has a different layout, there is little stable frame to cache.
- When you cannot commit to managing service worker updates. A buggy service worker can pin users to a broken version until it is fixed and replaced.
- When the app must work without JavaScript. An app shell is JavaScript-driven by design; start from [Progressive Enhancement](../progressive-enhancement/) instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Near-instant repeat loads, independent of network quality | First visit is no faster, and can be slower because of the extra service worker download |
| Works offline or on poor connections, at least for the frame | Content still needs the network or a deliberate data caching strategy |
| Reduces bytes per visit to just the content | Client-rendered content is weaker for search indexing and first-visit performance |
| Feels like a native app and supports installation | Service worker lifecycle and cache versioning add real complexity |
| Clean separation of the stable frame from dynamic content | Risk of serving stale code if updates are mishandled |

The central tension is between repeat-visit speed and first-visit speed and freshness. Caching the frame on the device makes the hundredth visit fast and reliable, while the first visit pays for installation and client-side rendering, and every deployment has to propagate through a cache you no longer fully control. The model shines for apps people live in and costs you for sites people pass through. Many teams now blend the two: server-render or stream the first visit for speed and indexing, then let a service worker cache the shell for every visit after.

## Implementation notes

- **Keep the shell small.** Only what the frame needs: layout, navigation, critical CSS, routing, and rendering code. Code-split route-specific logic and load it lazily.
- **Version everything.** Use content-hashed asset names and a versioned cache name, and delete old caches on activation.
- **Plan the update flow.** A new service worker waits until all tabs using the old one close. Either accept that, or show an "Update available" banner that calls `skipWaiting` and reloads, as in the example. Calling `skipWaiting` unconditionally can mix old pages with new code.
- **Have an escape hatch.** Ship a way to unregister or replace a broken service worker, and never cache the service worker script itself with long HTTP cache lifetimes.
- **Choose content strategies per resource.** Network-first for job lists, stale-while-revalidate for reference data, cache-first for hashed assets. Jake Archibald's offline cookbook catalogs these strategies.
- **Design offline states.** Show what is cached, mark data with its age, and queue user changes for later sync rather than failing silently.
- **Use a library for the plumbing.** Workbox provides precaching, routing, and a navigation route helper that serves the shell for navigations.
- **Measure.** Watch first-visit and repeat-visit metrics separately; the pattern improves one and can hurt the other.

## Known uses

- Google's Progressive Web App guidance and samples introduced the model, and Workbox implements it with precaching and navigation routes.
- Angular's service worker serves a configured index document for navigation requests from its cache, which is the app shell model in framework form.
- Many single-page applications deployed to static hosts serve the same `index.html` for every route, the server-side half of the same idea.
- Create React App's original service worker setup precached the build and answered navigations with a fallback to `index.html`, an app shell by another name.

## Related patterns

- [Skeleton Screen](../skeleton-screen/): fills the content area of the shell with placeholders while data loads.
- [Server-Side Rendering](../server-side-rendering/): the alternative for first visits and indexing; often combined, with the server streaming the shell first.
- [Static Site Generation](../static-site-generation/): a better fit for content-heavy, mostly static sites.
- [Islands Architecture](../islands-architecture/): server-rendered pages with isolated interactive regions, the opposite emphasis from a client-rendered shell.
- [Progressive Enhancement](../progressive-enhancement/): treat the service worker and offline shell as an enhancement over a working baseline.
- [Cache-Aside](../cache-aside/): the content caching strategies inside the service worker follow the same read-through logic.
- [Graceful Degradation](../graceful-degradation/): the shell keeps working, with reduced content, when the network fails.
- [Micro-Frontends](../micro-frontends/): an app shell often hosts independently deployed micro-frontends in its content area.

## References and further reading

- Addy Osmani and Matt Gaunt, "Instant Loading Web Apps with an Application Shell Architecture", Chrome for Developers blog. <https://developer.chrome.com/blog/app-shell>
- Chrome for Developers, "Service workers and the application shell model", Workbox documentation. <https://developer.chrome.com/docs/workbox/app-shell-model>
- web.dev, "Architecture", Learn PWA course. <https://web.dev/learn/pwa/architecture>
- Alex Russell, "Progressive Web Apps: Escaping Tabs Without Losing Our Soul", Infrequently Noted, 2015. <https://infrequently.org/2015/06/progressive-apps-escaping-tabs-without-losing-our-soul/>
- Jake Archibald, "The Offline Cookbook", web.dev (now titled "Common techniques to build offline applications"). <https://web.dev/articles/offline-cookbook>
- Jeremy Keith, *Going Offline*, A Book Apart, 2018. <https://abookapart.com/products/going-offline>
- MDN Web Docs, "Service Worker API". <https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API>
- Chrome for Developers, "workbox-routing". <https://developer.chrome.com/docs/workbox/modules/workbox-routing>
- Wikipedia, "Progressive web app". <https://en.wikipedia.org/wiki/Progressive_web_app>
