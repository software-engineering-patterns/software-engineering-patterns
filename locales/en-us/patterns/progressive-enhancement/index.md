---
title: Progressive Enhancement
slug: progressive-enhancement
category: user-interface
kind: pattern
summary: Build a baseline that works for everyone with plain HTML and server round trips, then layer CSS and JavaScript on top as enhancements for browsers that support them.
aliases:
  - PE
  - Layered Enhancement
tags:
  - resilience
  - accessibility
  - html
  - javascript
related:
  - graceful-degradation
  - server-side-rendering
  - islands-architecture
  - optimistic-ui
  - static-site-generation
  - fallback
---

# Progressive Enhancement

## Summary

Progressive enhancement starts from content and core functionality delivered as semantic HTML that works in any browser, with every action handled by real links and forms. Presentation (CSS) and behavior (JavaScript) are added in layers, each one tested for support before it is used. If a layer is missing or fails, the user drops back to the layer beneath it instead of to a broken page.

## Also known as

PE, layered enhancement. It is often contrasted with graceful degradation, which starts from the richest experience and patches in fallbacks for weaker clients.

## Intent

Make the core task of every page work for every user, on every device and network, and treat richer behavior as an improvement on top of that baseline instead of a precondition for it.

## Problem

A grocery chain lets customers reserve a pickup time slot. The page was built as a client-rendered widget: a `<div>` that a script fills with clickable tiles, each wired to a `fetch` call. It works well on the developers' laptops.

In production, a few percent of sessions never complete a booking. The logs reveal several causes. Some customers are on trains where the 300 KB bundle times out halfway. A corporate proxy strips scripts from an unfamiliar domain. A browser extension throws an error during startup, which stops the widget from rendering. A screen reader user cannot select a tile, because the tiles are `<div>` elements without roles or keyboard support. An older tablet lacks an API the bundle assumed. For all of these customers, the result is the same: an empty box and no way to book.

None of them lacked a capable device or a willing user. They lacked the one thing the design depended on: a perfectly delivered, perfectly executing script. This is why the GOV.UK service manual tells teams that all government services must follow progressive enhancement, even when part of a service needs JavaScript.

## Context and forces

- **Delivery is unreliable.** Networks drop, CDNs fail, proxies interfere, and extensions break pages. Scripts are the most fragile layer because a single error can stop all of them.
- **Devices vary enormously.** Old browsers, low-end phones, e-readers, and assistive technology all visit your site.
- **HTML is remarkably robust.** Browsers ignore what they do not understand and still render the rest. Forms and links have worked since the early web.
- **Users expect rich interaction.** Instant validation, no full-page reloads, and smooth transitions are now normal.
- **Teams build with JavaScript-first tools.** Many frameworks make it easier to render everything on the client than to start from HTML.
- **Accessibility is a requirement.** Semantic elements bring keyboard support and screen reader semantics for free; custom widgets must re-create them by hand.

## Solution

Build in three layers, in this order, and keep each one independent of the layers above it.

1. **Content and function in HTML.** Use semantic elements. Every action is a link (`<a href>`) or a form (`<form action method>`) that the server can handle with a full page response.
2. **Presentation in CSS.** Layout and styling enhance the HTML. Use feature queries (`@supports`) for newer techniques, so older browsers still get a readable page.
3. **Behavior in JavaScript.** Scripts intercept the same links and forms the baseline uses, check that the features they need exist, and then provide a richer path: in-place updates, live validation, animations. If a check fails or a script throws, the baseline still works.

The participants are:

- **Baseline markup.** Semantic HTML that carries all content and every action.
- **Server endpoints.** Handle plain form posts and navigations, and can also answer enhanced requests (for example JSON or HTML fragments).
- **Feature detection.** Code that tests for the capabilities an enhancement needs, rather than sniffing browser names.
- **Enhancement scripts.** [Unobtrusive JavaScript](https://en.wikipedia.org/wiki/Unobtrusive_JavaScript) that attaches to existing elements and never becomes the only way to complete a task.

Progressive enhancement is a design approach, not a rendering technique. [Server-Side Rendering](../server-side-rendering/), [Static Site Generation](../static-site-generation/), and [Islands Architecture](../islands-architecture/) make it easy, because they all deliver HTML first. A client-rendered application can still apply it within its own boundaries, but it starts at a disadvantage.

## Structure

```mermaid
flowchart TB
    subgraph Layer3[Layer 3: JavaScript behavior]
        JS[Intercept submit, fetch JSON, update in place]
    end
    subgraph Layer2[Layer 2: CSS presentation]
        CSS[Layout, styling, @supports for newer features]
    end
    subgraph Layer1[Layer 1: HTML content and function]
        Form[form method=post action=/pickup-slots] --> Server[Server handles POST, redirects]
    end
    Layer3 -->|enhances| Layer1
    Layer2 -->|styles| Layer1
    JS -. on failure, falls back to .-> Form
```

The HTML form is the foundation and talks to the server on its own. CSS styles it. JavaScript, when it loads and the needed features exist, intercepts the submit event and performs the same action through `fetch`, updating the page in place. If the script fails to load, throws, or detects a missing feature, it leaves the form alone and the browser submits normally.

## Example

The baseline is a server-rendered form with radio buttons, one per slot. It works with no JavaScript at all. The server handler accepts both a normal form post and an enhanced request, using the `Accept` header to tell them apart.

```typescript
// server/pickup-slots.ts (a framework-neutral handler using web-standard Request and Response)
interface Slot { id: string; label: string; remaining: number }

declare function listSlots(storeId: string): Promise<Slot[]>;
declare function reserveSlot(customerId: string, slotId: string): Promise<{ ok: true } | { ok: false; reason: string }>;
declare function escapeHtml(text: string): string;

export async function renderSlotForm(storeId: string, error?: string): Promise<string> {
  const slots = await listSlots(storeId);
  const options = slots
    .map((s) => `<label><input type="radio" name="slotId" value="${escapeHtml(s.id)}" required
      ${s.remaining === 0 ? "disabled" : ""}> ${escapeHtml(s.label)} (${s.remaining} left)</label>`)
    .join("");
  return `<form method="post" action="/pickup-slots" class="slot-picker">
    <fieldset><legend>Choose a pickup time</legend>${options}</fieldset>
    ${error ? `<p role="alert">${escapeHtml(error)}</p>` : ""}
    <p class="status" aria-live="polite"></p>
    <button type="submit">Reserve slot</button>
  </form>`;
}

export async function handleReserve(request: Request, customerId: string): Promise<Response> {
  const form = await request.formData();
  const slotId = String(form.get("slotId") ?? "");
  const wantsJson = request.headers.get("accept")?.includes("application/json") ?? false;
  const result = await reserveSlot(customerId, slotId);

  if (wantsJson) {
    return Response.json(result, { status: result.ok ? 200 : 409 });
  }
  if (result.ok) {
    return Response.redirect(new URL("/pickup-slots/confirmed", request.url), 303); // Post/Redirect/Get
  }
  const html = await renderSlotForm("store-42", result.reason);
  return new Response(html, { status: 409, headers: { "content-type": "text/html; charset=utf-8" } });
}
```

The enhancement script finds the form, checks for the features it relies on, and takes over submission. It posts the same `FormData` to the same URL, so there is one server code path to maintain. Any unexpected failure falls back to a normal submit.

```typescript
// client/enhance-slot-picker.ts
type ReserveResult = { ok: true } | { ok: false; reason: string };

function supportsEnhancement(): boolean {
  return "fetch" in window && "FormData" in window && "AbortSignal" in window && "timeout" in AbortSignal;
}

function enhanceSlotPicker(form: HTMLFormElement): void {
  const status = form.querySelector<HTMLElement>(".status");
  const button = form.querySelector<HTMLButtonElement>("button[type=submit]");
  if (!status || !button) return; // markup changed; keep the baseline

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = "Reserving...";

    try {
      const response = await fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(8_000),
      });
      const result = (await response.json()) as ReserveResult;
      if (result.ok) {
        window.location.assign("/pickup-slots/confirmed");
        return;
      }
      status.textContent = result.reason;
      button.disabled = false;
    } catch {
      // Network trouble or an unexpected response: let the browser do a normal post.
      form.submit();
    }
  });

  form.classList.add("is-enhanced"); // CSS can now style for the richer experience
}

if (supportsEnhancement()) {
  document.querySelectorAll<HTMLFormElement>("form.slot-picker").forEach(enhanceSlotPicker);
}
```

Note what the script does not do. It does not render the slots, invent its own markup, or call an endpoint the baseline cannot reach. It assumes the HTML is already working and makes it better. The `is-enhanced` class lets CSS hide affordances that only make sense with scripting, so a non-enhanced visitor never sees a control that does nothing.

## When to use

- Public-facing services where you cannot control the browser, device, or network: government, health, banking, retail, news.
- Core tasks such as signing up, searching, buying, booking, and paying, which must work under poor conditions.
- Sites with legal or ethical accessibility obligations.
- Content sites that already render HTML on the server or at build time, where the baseline is nearly free.
- Teams that want resilience against their own script errors and third-party failures.

## When to not use

- Applications whose core function is inherently client-side, such as image editors, games, maps, real-time collaborative canvases, or video calls. A meaningful HTML baseline does not exist there; provide a clear message instead.
- Internal tools used on a known, managed browser fleet, where the extra baseline work buys little.
- Offline-first applications whose main value comes from client-side storage and sync.
- Prototypes and throwaway demos where speed of building matters more than reach. Revisit before launch.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Core tasks work despite script failures, slow networks, and old devices | Two paths (baseline and enhanced) to design and test |
| Accessibility improves because semantic HTML carries meaning and keyboard support | Requires server-side handling for every action, not only JSON APIs |
| Content is fast to render and easy for search engines to index | Some rich interactions are awkward to express as links and forms first |
| Enhancements can be shipped, removed, or fail independently | Fights the defaults of client-rendered frameworks |
| Encourages a clean separation of content, presentation, and behavior | Designers must plan the baseline experience, not only the ideal one |

The central tension is between reach and richness. Designing the baseline first costs effort up front and constrains how some interactions are built. In return, every enhancement becomes optional, which means every failure in the enhancement layer is survivable. Teams that skip the baseline usually find out what it was worth during their first CDN outage or their first accessibility audit.

## Implementation notes

- **Start with the HTML, literally.** Build and test the page with JavaScript disabled before writing enhancement code.
- **Use one server path.** Let enhanced requests hit the same endpoints with a different `Accept` header, or return HTML fragments, so business rules live in one place.
- **Detect features, not browsers.** Test for the specific APIs you need. Load modern scripts with `<script type="module">`, which older browsers ignore.
- **Fail toward the baseline.** Wrap enhancements so an exception leaves the original behavior intact, as the `catch` in the example does.
- **Keep semantics.** If you replace a native control with a custom one, keep roles, labels, focus handling, and keyboard support.
- **Distinguish it from graceful degradation.** [Graceful Degradation](../graceful-degradation/) in this catalog describes a running system shedding features under stress; in front-end discussions the term also names the top-down design approach that progressive enhancement reverses.
- **Pair with optimism carefully.** [Optimistic UI](../optimistic-ui/) is a fine enhancement as long as the underlying form still works without it.

## Known uses

- The GOV.UK service manual requires services to use progressive enhancement and documents how to build that way.
- Remix and SvelteKit form actions are designed so that forms submit without JavaScript and are enhanced when it loads.
- Hotwire (Turbo) and htmx intercept standard links and forms to update pages in place, falling back to normal navigation.
- Many content sites built with static generators or [Islands Architecture](../islands-architecture/) ship working HTML first and add scripts only to specific widgets.

## Related patterns

- [Graceful Degradation](../graceful-degradation/): reduces functionality under failure at run time; progressive enhancement designs the reduced version first.
- [Server-Side Rendering](../server-side-rendering/): delivers the HTML baseline per request.
- [Static Site Generation](../static-site-generation/): delivers the HTML baseline from prebuilt files.
- [Islands Architecture](../islands-architecture/): applies enhancement to individual components with independent hydration.
- [Optimistic UI](../optimistic-ui/): an enhancement that makes actions feel instant, layered on a working form.
- [Fallback](../fallback/): the general resilience idea of a lesser alternative when the preferred path fails.

## References and further reading

- Steven Champeon and Nick Finck, "Inclusive Web Design for the Future", presentation at SXSW Interactive, 2003. The talk that introduced the term.
- Aaron Gustafson, "Understanding Progressive Enhancement", *A List Apart*, 2008. <https://alistapart.com/article/understandingprogressiveenhancement/>
- Aaron Gustafson, *Adaptive Web Design: Crafting Rich Experiences with Progressive Enhancement*, 2nd edition, New Riders, 2015.
- Jeremy Keith, *Resilient Web Design*, 2016. <https://resilientwebdesign.com/>
- Government Digital Service, "Using progressive enhancement", GOV.UK Service Manual. <https://www.gov.uk/service-manual/technology/using-progressive-enhancement>
- MDN Web Docs, "Progressive enhancement" (glossary). <https://developer.mozilla.org/en-US/docs/Glossary/Progressive_Enhancement>
- SvelteKit documentation, "Form actions". <https://svelte.dev/docs/kit/form-actions>
- Wikipedia, "Progressive enhancement". <https://en.wikipedia.org/wiki/Progressive_enhancement>
