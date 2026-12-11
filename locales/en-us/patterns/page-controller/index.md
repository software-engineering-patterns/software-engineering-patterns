---
title: Page Controller
slug: page-controller
category: enterprise-application
kind: pattern
summary: Handle each page or action of a web site with its own controller object that reads the request, calls the domain, and picks the view.
aliases:
  - Page Handler
  - Code-Behind
tags:
  - web
  - presentation
  - model-view-controller
  - http
related:
  - front-controller
  - application-controller
  - model-view-controller
  - template-view
  - transform-view
  - service-layer
  - two-step-view
---

# Page Controller

## Summary

A Page Controller is an object (or module) that handles the requests for one specific page or action on a web site. It decodes the request, calls into the model to do the work, and chooses and populates the view that renders the response. The web server or routing layer maps each URL to its own page controller, so the structure of the code mirrors the structure of the site.

## Also known as

Page handler. In ASP.NET Web Forms the per-page code-behind class plays this role, and ASP.NET Core Razor Pages calls it a page model. File-based routing frameworks call each file a route or page module.

## Intent

Give every page or action on a web site one obvious place for its input handling and control logic, separate from the domain logic it calls and from the template that renders its output.

## Problem

You are building the account area of a store. There is an order list page, an order details page with a "cancel order" button, and an address book with an edit form. The earliest version of each is a single server page, in the tradition of [PHP](https://en.wikipedia.org/wiki/PHP), [JavaServer Pages](https://en.wikipedia.org/wiki/JavaServer_Pages), and [Active Server Pages](https://en.wikipedia.org/wiki/Active_Server_Pages): a template with code mixed in that reads query parameters, opens a database connection, checks that the order belongs to the signed-in customer, and prints HTML.

That works for a while. Then the cancel button needs to validate input, call the payment provider to refund, show an error message if the order has already shipped, and redirect afterwards so that refreshing the browser does not cancel twice. The template grows conditionals, the ownership check is copy-pasted into three pages, and the designer editing the HTML keeps breaking the refund logic. Nobody can test "cancel fails for shipped orders" without rendering a page.

You want the code that interprets a request to live somewhere other than the HTML, and you want each page's logic to be easy to find: the order details page's logic should be in the order details page's controller.

## Context and forces

- **Web sites are organized as pages and actions.** Developers, testers, and support staff think "the order details page", so code organized that way is easy to navigate.
- **Request handling is control logic, not presentation.** Parsing parameters, checking permissions, calling services, and choosing what to show do not belong in templates.
- **Common behavior exists across pages.** Authentication, error handling, and layout apply almost everywhere and should not be copied.
- **Most pages are simple.** A heavyweight dispatch architecture is overkill for "load this and show it".
- **Navigation flow can get complicated.** Wizards and multi-step checkouts make page-by-page logic hard to keep consistent.
- **HTTP has rules.** `GET` should be safe to repeat; state-changing actions should use `POST` and usually redirect afterwards.

## Solution

Create one controller per logical page or action. The routing layer, whether the web server, a framework's file-based routing, or a simple table, maps each URL to its controller. The controller:

1. decodes the request: path parameters, query string, form fields, and session;
2. performs any page-specific checks, such as whether this customer may see this order;
3. calls the model, typically through a [Service Layer](../service-layer/), to read data or perform an action;
4. chooses a view and passes it the data it needs, or redirects.

The view, usually a [Template View](../template-view/), only renders. The model knows nothing of HTTP. Shared behavior goes in a base class or helper functions that every page controller uses, not in a central dispatcher.

This is the controller of [Model-View-Controller](../model-view-controller/) as it is most often applied on the server side of the web, with one controller per page instead of one per widget.

The participants are:

- **Page controller**: one per page or action; handles the request and chooses the response.
- **Model**: domain objects and services that do the real work.
- **View**: a template that renders the data the controller hands it.
- **Router**: maps URLs to page controllers; often provided by the web server or framework.
- **Helpers or base class**: shared request handling such as authentication, error pages, and layout.

## Structure

```mermaid
sequenceDiagram
    participant Browser
    participant Router
    participant Ctrl as OrderDetailsPage
    participant Svc as OrderService
    participant View as orderDetailsView
    Browser->>Router: GET /account/orders/42
    Router->>Ctrl: get(request, { orderId: "42" })
    Ctrl->>Svc: getOrderForCustomer("42", customerId)
    Svc-->>Ctrl: order
    Ctrl->>View: render({ order, flash })
    View-->>Ctrl: HTML
    Ctrl-->>Browser: 200 OK
    Browser->>Router: POST /account/orders/42/cancel
    Router->>Ctrl: post(request, { orderId: "42" })
    Ctrl->>Svc: cancelOrder("42", customerId)
    Ctrl-->>Browser: 303 See Other to /account/orders/42
```

The router decides which page controller gets the request based only on the URL. The order details controller owns both the display (`GET`) and the cancel action (`POST`) for that page. On `GET` it fetches data and renders a template. On `POST` it performs the action and redirects, following the [Post/Redirect/Get](https://en.wikipedia.org/wiki/Post/Redirect/Get) convention so a browser refresh does not repeat the cancellation.

## Example

This example uses the standard Fetch API `Request` and `Response` types, which Node.js, Deno, Bun, and edge runtimes all provide, and no framework. First, the shared pieces: a page controller interface, a helper base class, and a minimal router.

```typescript
// web/page-controller.ts
export type Params = Record<string, string>;

export interface Session {
  customerId: string;
  flash?: string;
}

export interface PageController {
  get?(request: Request, params: Params, session: Session): Promise<Response>;
  post?(request: Request, params: Params, session: Session): Promise<Response>;
}

export abstract class BasePage {
  protected html(body: string, status = 200): Response {
    return new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8" } });
  }

  protected redirect(location: string): Response {
    return new Response(null, { status: 303, headers: { location } });
  }

  protected notFound(): Response {
    return this.html("<h1>Not found</h1>", 404);
  }
}

export class NotFoundError extends Error {}
export class DomainRuleError extends Error {}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
```

The model is a service the controllers call. It knows nothing about requests or HTML:

```typescript
// domain/order-service.ts
export interface OrderView {
  id: string;
  status: "paid" | "shipped" | "cancelled";
  placedAt: Date;
  totalCents: number;
  lines: { name: string; quantity: number }[];
}

export interface OrderService {
  listForCustomer(customerId: string): Promise<OrderView[]>;
  getForCustomer(orderId: string, customerId: string): Promise<OrderView>; // throws NotFoundError
  cancel(orderId: string, customerId: string): Promise<void>;               // throws DomainRuleError
}
```

Each page gets its own controller. The order details controller handles displaying the order and the cancel action, and delegates rendering to a template function:

```typescript
// web/pages/order-details-page.ts
const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

function orderDetailsView(order: OrderView, flash?: string): string {
  const lines = order.lines
    .map((l) => `<li>${escapeHtml(l.name)} &times; ${l.quantity}</li>`)
    .join("");
  const cancelForm =
    order.status === "paid"
      ? `<form method="post" action="/account/orders/${encodeURIComponent(order.id)}/cancel">
           <button>Cancel order</button>
         </form>`
      : "";
  return `<h1>Order ${escapeHtml(order.id)}</h1>
    ${flash ? `<p class="flash">${escapeHtml(flash)}</p>` : ""}
    <p>Status: ${order.status}. Total: ${money(order.totalCents)}</p>
    <ul>${lines}</ul>
    ${cancelForm}`;
}

export class OrderDetailsPage extends BasePage {
  constructor(private readonly orders: OrderService) {
    super();
  }

  async get(_request: Request, params: Params, session: Session): Promise<Response> {
    try {
      const order = await this.orders.getForCustomer(params.orderId!, session.customerId);
      const flash = session.flash;
      session.flash = undefined;
      return this.html(orderDetailsView(order, flash));
    } catch (error) {
      if (error instanceof NotFoundError) return this.notFound();
      throw error;
    }
  }

  async post(_request: Request, params: Params, session: Session): Promise<Response> {
    const orderId = params.orderId!;
    try {
      await this.orders.cancel(orderId, session.customerId);
      session.flash = "Your order has been canceled and a refund is on its way.";
    } catch (error) {
      if (error instanceof NotFoundError) return this.notFound();
      if (!(error instanceof DomainRuleError)) throw error;
      session.flash = error.message;
    }
    return this.redirect(`/account/orders/${encodeURIComponent(orderId)}`);
  }
}

// web/pages/order-list-page.ts
export class OrderListPage extends BasePage {
  constructor(private readonly orders: OrderService) {
    super();
  }

  async get(_request: Request, _params: Params, session: Session): Promise<Response> {
    const orders = await this.orders.listForCustomer(session.customerId);
    const rows = orders
      .map((o) => `<li><a href="/account/orders/${encodeURIComponent(o.id)}">${escapeHtml(o.id)}</a>
        ${o.placedAt.toDateString()}, ${money(o.totalCents)}, ${o.status}</li>`)
      .join("");
    return this.html(`<h1>Your orders</h1><ul>${rows}</ul>`);
  }
}
```

Finally, the routing table maps URLs to page controllers. In many frameworks this table is implicit in the file system; here it is a short list:

```typescript
// web/server.ts
interface Route {
  pattern: RegExp;
  page: PageController;
}

export function createHandler(orders: OrderService, loadSession: (r: Request) => Promise<Session>) {
  const details = new OrderDetailsPage(orders);
  const routes: Route[] = [
    { pattern: /^\/account\/orders$/, page: new OrderListPage(orders) },
    { pattern: /^\/account\/orders\/(?<orderId>[\w-]+)$/, page: details },
    { pattern: /^\/account\/orders\/(?<orderId>[\w-]+)\/cancel$/, page: { post: details.post.bind(details) } },
  ];

  return async (request: Request): Promise<Response> => {
    const { pathname } = new URL(request.url);
    for (const { pattern, page } of routes) {
      const match = pattern.exec(pathname);
      if (!match) continue;
      const handler = request.method === "GET" ? page.get : request.method === "POST" ? page.post : undefined;
      if (!handler) return new Response("Method not allowed", { status: 405 });
      const session = await loadSession(request);
      return handler.call(page, request, { ...match.groups }, session);
    }
    return new Response("Not found", { status: 404 });
  };
}

// With Deno: Deno.serve(createHandler(orderService, sessions.load));
// With Bun:  Bun.serve({ fetch: createHandler(orderService, sessions.load) });
```

Testing a page controller needs no server: construct it with a fake `OrderService`, call `post` with a `Request`, and assert on the `Response` status and `location` header. The domain rule ("shipped orders cannot be canceled") is tested separately against the service, without any HTTP at all.

## When to use

- The site's logic maps naturally to pages and actions, and most pages have straightforward "load and display" or "submit and redirect" behavior.
- You want a new developer to find the code for a page by looking at its URL.
- You are using a framework with file-based routing or page models (Razor Pages, Next.js, SvelteKit, Remix) that already implements this structure.
- Pages differ in their dependencies and logic enough that a single central dispatcher would be a big switch statement.
- You want to move logic out of server pages and templates into testable code, one page at a time.

## When to not use

- Every request must pass through the same complex pipeline (security, localization, tenant resolution, auditing) and helpers are being forgotten. A [Front Controller](../front-controller/) puts that pipeline in one place.
- Navigation is a complex flow, such as a multi-step checkout whose next screen depends on state. Put the flow logic in an [Application Controller](../application-controller/) so page controllers do not each encode part of it.
- You are building a JSON API with no pages. Resource-oriented handlers or a router with middleware fit better than a page metaphor.
- The page is a rich client-side application. The server serves data, and "page" logic lives in client components.
- The controllers would each be a single line forwarding to a template. Static pages or plain templates are enough.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Code structure mirrors site structure, so it is easy to find a page's logic | Shared behavior must be pulled in by each controller and can be forgotten |
| Simple and direct; little framework machinery needed | Base-class hierarchies for shared behavior get deep and rigid |
| Each page can be tested and changed in isolation | Complex navigation logic spreads across many controllers |
| Keeps request handling out of templates and HTTP out of the domain | Many small controllers; similar pages duplicate code |
| Works with file-based routing and incremental adoption | Cross-cutting changes (a new security check) touch every controller |

The central tension is between locality and central control. Page Controller puts each page's handling exactly where you would look for it, which keeps simple sites simple. It has no single place for things that apply to every request, so those have to be remembered in each controller or inherited from a base class. Front Controller makes the opposite trade. In practice, most modern frameworks combine the two: a front controller (the framework's request pipeline and middleware) runs the shared behavior, and then dispatches to page-level handlers that look exactly like page controllers.

## Implementation notes

- **Keep controllers thin.** A page controller decodes input, calls one or two service methods, and picks a view. If it contains business rules, move them into the model.
- **Prefer composition for shared behavior.** Middleware, decorators, or helper functions for authentication and error handling compose better than a deep `BasePage` hierarchy.
- **Follow HTTP semantics.** Use `GET` for reads and `POST` for changes, redirect after a successful `POST`, and return proper status codes (`404` for missing, `403` for forbidden, `303` for redirects after a form).
- **Escape everything the view renders.** Even a tiny hand-rolled template, like the one above, must escape user data to prevent cross-site scripting. Real template engines do this by default.
- **Protect state-changing actions.** Forms that `POST` need protection against cross-site request forgery, usually a token checked by shared middleware.
- **Decide what a "page" is.** Fowler allows one controller per page or per action. Grouping a page's display and its form actions in one controller, as above, keeps related code together.
- **Test at two levels.** Unit test controllers with fake services and inspect the `Response`. Exercise a few full requests through the router in integration tests.

## Known uses

- ASP.NET Core Razor Pages pairs each page with a page model class whose `OnGet` and `OnPost` handlers implement the page's control logic.
- ASP.NET Web Forms used a code-behind class per `.aspx` page.
- Java servlets paired with JSP views, one servlet per page or action, was the classic Java form described in Fowler's catalog entry.
- Next.js's Pages Router maps each file under `pages/` to a route, with `getServerSideProps` loading data for that page.
- Remix and React Router route modules export a `loader` for reads and an `action` for form submissions, per route.
- SvelteKit's `+page.server.ts` files export a `load` function and form `actions` for each page.

## Related patterns

- [Front Controller](../front-controller/): one handler for all requests that dispatches to commands; the main alternative, and often combined with page-level handlers.
- [Application Controller](../application-controller/): centralizes screen flow and navigation decisions that page controllers would otherwise scatter.
- [Model-View-Controller](../model-view-controller/): the broader pattern; Page Controller is its server-side web form, one controller per page.
- [Template View](../template-view/): the usual view for a page controller, an HTML template with markers for data.
- [Transform View](../transform-view/): an alternative view style that transforms domain data element by element into HTML.
- [Two Step View](../two-step-view/): renders a logical page first and applies a site-wide layout second, which keeps page controllers' views consistent.
- [Service Layer](../service-layer/): the model interface that page controllers call, keeping business logic out of the web layer.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The original catalog entry, with server page and script handler variations. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Page Controller", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/pageController.html>
- Deepak Alur, John Crupi, and Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, 2nd edition, Prentice Hall, 2003. Covers Front Controller and related web-tier patterns that Page Controller is usually compared with.
- Microsoft, "Razor Pages architecture and concepts in ASP.NET Core". <https://learn.microsoft.com/en-us/aspnet/core/razor-pages/>
- Next.js documentation, "Pages Router". <https://nextjs.org/docs/pages>
- SvelteKit documentation, "Routing". <https://svelte.dev/docs/kit/routing>
- Remix documentation, "loader". <https://remix.run/docs/en/main/route/loader>
- Wikipedia, "Model-view-controller". <https://en.wikipedia.org/wiki/Model%E2%80%93view%E2%80%93controller>
- Wikipedia, "Post/Redirect/Get". <https://en.wikipedia.org/wiki/Post/Redirect/Get>
