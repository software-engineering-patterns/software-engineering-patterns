---
title: Front Controller
slug: front-controller
category: enterprise-application
kind: pattern
summary: Route every web request through a single handler object that performs shared work once and then dispatches to the command that handles that specific request.
aliases:
  - Dispatcher
  - Front Dispatcher
tags:
  - web
  - presentation
  - routing
  - poeaa
  - core-j2ee
related:
  - page-controller
  - application-controller
  - command
  - interceptor
  - model-view-controller
  - chain-of-responsibility
  - api-gateway
  - template-view
---

# Front Controller

## Summary

A Front Controller is one object that receives every HTTP request for a web application. It does the work every request needs (decoding, authentication, logging, locale, error handling), decides which handler applies, and hands the request to that handler. Behavior that used to be copied into dozens of page scripts lives in one place, and adding a new page means registering a new handler, not repeating the boilerplate.

## Also known as

Dispatcher, Front Dispatcher. In most modern frameworks you meet it under a product name: the dispatcher servlet, the router, the request pipeline, or the kernel.

## Intent

Provide a single, centralized entry point for request handling, so that cross-cutting request processing is written once and the choice of which code handles a request is made in one configurable place.

## Problem

Picture an order-management web application that grew one page at a time. Each URL maps to its own script: `/orders/list`, `/orders/view`, `/orders/cancel`, `/invoices/download`. Every script starts with the same twenty lines: parse the session cookie, load the user, check that they belong to the right tenant, set the locale, open a database transaction, write an access log line, and wrap everything in a try/catch that renders the error page.

Then security asks for a new rule: every state-changing request must carry a valid [cross-site request forgery](https://en.wikipedia.org/wiki/Cross-site_request_forgery) token. You grep for `POST` and find 43 scripts. You patch 41 of them. The two you missed are found later by a penetration tester. Next quarter, someone adds tracing headers, and the same hunt begins.

The duplication is only half the trouble. Because each script is its own entry point, there is no single place to see what URLs exist, no single place to decide what happens on an unknown path, and no way to test the shared behavior without spinning up each page. The web server's file layout has quietly become your routing table.

## Context and forces

- **Shared behavior is real and growing.** Authentication, authorization, auditing, localization, compression, and error handling apply to nearly every request.
- **Duplication drifts.** Copied boilerplate starts identical and diverges as people fix bugs in some copies and not others.
- **Routing deserves to be explicit.** You want one place that answers "what handles this URL?" and that can change without moving files.
- **Handlers should stay small.** The code that cancels an order should be about canceling orders, not about cookies.
- **Flexibility versus indirection.** A central dispatcher adds a layer between the URL and the code. Too much cleverness in that layer makes the application hard to follow.
- **Performance matters at the entry point.** Anything in the front controller runs on every request, so it must be cheap.

## Solution

Route all requests to one handler object, the front controller, usually by configuring the web server or framework to send every path to it. The front controller has two jobs. First, it runs the shared processing, ideally as a chain of small, composable steps. Second, it resolves the request to a command object and executes it.

The participants are:

- **Front controller (handler)**: receives every request, runs the shared pipeline, and dispatches.
- **Filters or interceptors**: small steps that wrap request handling (authentication, logging, transactions). They are often built as a [Chain of Responsibility](../chain-of-responsibility/) or with [Interceptor](../interceptor/).
- **Dispatcher or router**: maps a request (method, path, sometimes headers) to a command. The mapping can be a static table, a naming convention, or configuration.
- **Commands**: one object per action, in the sense of the [Command](../command/) pattern. Each receives a request context and produces a result.
- **View**: renders the result, typically through [Template View](../template-view/) or [Transform View](../transform-view/).

Fowler's version in *Patterns of Enterprise Application Architecture* (PoEAA) splits the controller into a web handler and a command hierarchy, and he notes that the handler can pick commands statically (a lookup table) or dynamically (by deriving a class name from the URL). The Core J2EE Patterns catalog by Alur, Crupi, and Malks describes the same idea for servlets, together with Intercepting Filter for the pre- and post-processing.

## Structure

```mermaid
flowchart LR
    Client -->|HTTP request| FC[Front controller]
    FC --> F1[Auth filter]
    F1 --> F2[Logging filter]
    F2 --> R[Router]
    R -->|GET /orders/:id| C1[ShowOrder command]
    R -->|POST /orders/:id/cancel| C2[CancelOrder command]
    R -->|no match| C3[NotFound command]
    C1 --> V[View]
    C2 --> V
    C3 --> V
    V -->|HTTP response| Client
```

Every request enters through the front controller. It passes through the filter chain, where each filter can enrich the context, short-circuit with a response (a 401, for instance), or let the request continue. The router then picks exactly one command. The command talks to the domain or [Service Layer](../service-layer/), returns a result, and the view turns that result into a response. Nothing in the command knows how the request was authenticated or logged.

## Example

This example uses Node's built-in `http` module so the pattern is visible without a framework. Commands are plain functions, filters compose around them, and the router is a small table.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

interface User { id: string; tenantId: string; roles: string[] }

interface RequestContext {
  method: string;
  path: string;
  params: Record<string, string>;
  query: URLSearchParams;
  headers: IncomingMessage["headers"];
  body: unknown;
  user?: User;
  isPublic: boolean;
  requestId: string;
}

type Result =
  | { kind: "json"; status: number; data: unknown }
  | { kind: "redirect"; location: string }
  | { kind: "error"; status: number; message: string };

type Command = (ctx: RequestContext) => Promise<Result>;
type Filter = (ctx: RequestContext, next: Command) => Promise<Result>;

interface Route { method: string; pattern: RegExp; keys: string[]; command: Command; public?: boolean }

class Router {
  private readonly routes: Route[] = [];

  add(method: string, path: string, command: Command, options: { public?: boolean } = {}): this {
    const keys: string[] = [];
    const source = path.replace(/:(\w+)/g, (_, key: string) => {
      keys.push(key);
      return "([^/]+)";
    });
    this.routes.push({ method, pattern: new RegExp(`^${source}$`), keys, command, public: options.public });
    return this;
  }

  resolve(method: string, path: string): { route: Route; params: Record<string, string> } | undefined {
    for (const route of this.routes) {
      if (route.method !== method) continue;
      const match = route.pattern.exec(path);
      if (!match) continue;
      const params = Object.fromEntries(route.keys.map((k, i) => [k, decodeURIComponent(match[i + 1])]));
      return { route, params };
    }
    return undefined;
  }
}

class FrontController {
  constructor(private readonly router: Router, private readonly filters: Filter[]) {}

  async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? "/", "http://localhost");
    const ctx: RequestContext = {
      method: req.method ?? "GET",
      path: url.pathname,
      params: {},
      query: url.searchParams,
      headers: req.headers,
      body: await readJson(req),
      isPublic: false,
      requestId: crypto.randomUUID(),
    };

    const resolved = this.router.resolve(ctx.method, ctx.path);
    ctx.isPublic = resolved?.route.public ?? false;
    const command: Command = resolved
      ? async (c) => resolved.route.command({ ...c, params: resolved.params })
      : async () => ({ kind: "error", status: 404, message: "Not found" });

    // Compose filters so the first one in the list runs outermost.
    const pipeline = this.filters.reduceRight<Command>((next, filter) => (c) => filter(c, next), command);
    write(res, await pipeline(ctx));
  }
}

const errorFilter: Filter = async (ctx, next) => {
  try {
    return await next(ctx);
  } catch (error) {
    console.error(`[${ctx.requestId}] unhandled error`, error);
    return { kind: "error", status: 500, message: "Something went wrong" };
  }
};

const loggingFilter: Filter = async (ctx, next) => {
  const started = performance.now();
  const result = await next(ctx);
  const status = result.kind === "redirect" ? 303 : result.status;
  console.info(`${ctx.method} ${ctx.path} ${status} ${Math.round(performance.now() - started)}ms`);
  return result;
};

const authFilter = (sessions: Map<string, User>): Filter => async (ctx, next) => {
  if (ctx.isPublic) return next(ctx);
  const token = ctx.headers.authorization?.replace(/^Bearer /, "");
  const user = token ? sessions.get(token) : undefined;
  if (!user) return { kind: "error", status: 401, message: "Sign in required" };
  return next({ ...ctx, user });
};

// Commands: each one is about its action and nothing else.
const showOrder: Command = async (ctx) => {
  const order = await orders.find(ctx.user!.tenantId, ctx.params.orderId);
  return order
    ? { kind: "json", status: 200, data: order }
    : { kind: "error", status: 404, message: "Order not found" };
};

const cancelOrder: Command = async (ctx) => {
  await orders.cancel(ctx.user!.tenantId, ctx.params.orderId, ctx.user!.id);
  return { kind: "redirect", location: `/orders/${ctx.params.orderId}` };
};

function write(res: ServerResponse, result: Result): void {
  if (result.kind === "redirect") {
    res.writeHead(303, { location: result.location }).end();
    return;
  }
  const payload = result.kind === "json" ? result.data : { error: result.message };
  res.writeHead(result.status, { "content-type": "application/json" }).end(JSON.stringify(payload));
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  if (chunks.length === 0) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return undefined;
  }
}

declare const orders: {
  find(tenantId: string, orderId: string): Promise<unknown | undefined>;
  cancel(tenantId: string, orderId: string, actorId: string): Promise<void>;
};
declare const sessions: Map<string, User>;
```

Wiring it up is where the payoff shows. The routing table is one readable list, and the shared behavior is one ordered list of filters.

```typescript
const router = new Router()
  .add("GET", "/health", async () => ({ kind: "json", status: 200, data: { ok: true } }), { public: true })
  .add("GET", "/orders/:orderId", showOrder)
  .add("POST", "/orders/:orderId/cancel", cancelOrder);

const controller = new FrontController(router, [errorFilter, loggingFilter, authFilter(sessions)]);

createServer((req, res) => {
  void controller.handle(req, res);
}).listen(8080);
```

When security asks for request-forgery checks on every POST, you add one filter to that list. When you need an endpoint that skips authentication, such as a health check, you make that decision visibly with the route's `public` flag, rather than by forgetting to paste a block of code.

## When to use

- Many requests share processing steps such as authentication, auditing, transactions, or localization, and you want them written once.
- You want a single, inspectable routing table instead of a URL space that mirrors the file system.
- You need consistent handling of unknown paths, errors, and content negotiation across the whole application.
- Different teams add pages, and you want a small, uniform contract (a command) for them to implement.
- You plan to add behavior at run time, such as feature flags or tenant-specific filters, without touching every handler.

## When to not use

- A tiny site with a handful of pages and no shared logic, where a [Page Controller](../page-controller/) per page is simpler and just as clear.
- When the framework you already use provides a front controller (almost every modern web framework does). Use its router and middleware instead of building another dispatcher on top.
- As a place to put multi-step navigation or screen-flow logic. That belongs in an [Application Controller](../application-controller/), which the front controller delegates to.
- As a home for business rules. If filters start checking credit limits or stock levels, the logic has escaped its layer.
- When you need cross-service concerns at the network edge (rate limits, TLS termination, request fan-out across services). That is an [API Gateway](../api-gateway/), which plays a similar role between services rather than inside one application.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Cross-cutting request logic lives in one place | Every request pays for the shared pipeline, so it must stay lean |
| A single routing table documents the URL space | One more level of indirection between a URL and the code that runs |
| Commands are small, uniform, and easy to unit-test | Dynamic dispatch by naming convention can make "what runs here?" hard to answer |
| Filters can be added, removed, or reordered by configuration | Filter order matters and bugs from misordering are subtle |
| Consistent errors, not-found pages, and logging | A bug in the front controller breaks every page at once |

The central tension is between centralization and transparency. Pulling everything into one entry point removes duplication and makes policy enforceable, but it also hides the path from URL to code behind a router and a filter chain. Keep the routing table explicit and close to the code, keep filters few and well named, and prefer static route registration over clever reflection unless you have a strong reason.

## Implementation notes

- **Keep the controller thin.** It should construct the context, run filters, dispatch, and render. Domain decisions belong in commands and the services they call.
- **Make filter order explicit.** Error handling usually goes outermost, then logging and tracing, then authentication, then authorization, then transactions. Write that order down in one list.
- **Short-circuit cleanly.** A filter that rejects a request returns a result rather than throwing, so the outer filters can still log and decorate the response.
- **Prefer static routes.** Lookup tables are fast, greppable, and safe. Building class names from URL segments invites path-manipulation bugs and surprises.
- **Test in two layers.** Unit-test each command with a hand-built context. Then run a few end-to-end tests through the front controller to verify routing and filter order.
- **Watch out for per-request allocation.** Composing the filter pipeline once at startup, instead of on every request, is an easy win in hot paths.

## Known uses

- Spring MVC's `DispatcherServlet` is a textbook front controller: one servlet receives requests and delegates to handler mappings, handler adapters, and view resolvers.
- ASP.NET Core sends every request through a middleware pipeline and endpoint routing before invoking a controller action or minimal API handler.
- Express, Koa, and Fastify in Node.js route all requests through an application object with an ordered middleware stack.
- Ruby on Rails routes requests through Rack middleware into its router, which dispatches to controller actions.
- PHP frameworks such as Symfony and Laravel funnel requests through a single `index.php` entry point and an HTTP kernel; PSR-15 standardizes the middleware contract.

## Related patterns

- [Page Controller](../page-controller/): the alternative, one controller per page or action; simpler, but shared logic must be inherited or repeated.
- [Application Controller](../application-controller/): decides screen flow and which view comes next; a front controller often delegates to one.
- [Command](../command/): the usual shape of the handlers the front controller dispatches to.
- [Interceptor](../interceptor/): the mechanism for plugging pre- and post-processing into the pipeline.
- [Chain of Responsibility](../chain-of-responsibility/): the structure behind most filter and middleware chains.
- [Model-View-Controller](../model-view-controller/): the front controller is the "controller" input side of web MVC frameworks.
- [Template View](../template-view/): a common way to render what the dispatched command returns.
- [API Gateway](../api-gateway/): a single entry point in front of many services, operating at the network level rather than inside one application.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, chapter 14, "Web Presentation Patterns". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Front Controller", PoEAA catalog. <https://martinfowler.com/eaaCatalog/frontController.html>
- Deepak Alur, John Crupi, and Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, 2nd edition, Prentice Hall, 2003.
- Oracle, "Core J2EE Patterns: Front Controller". <https://www.oracle.com/java/technologies/front-controller.html>
- Oracle, "Core J2EE Patterns: Intercepting Filter". <https://www.oracle.com/java/technologies/intercepting-filter.html>
- Spring Framework reference, "DispatcherServlet". <https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-servlet.html>
- Microsoft, "ASP.NET Core Middleware". <https://learn.microsoft.com/en-us/aspnet/core/fundamentals/middleware/>
- PHP-FIG, "PSR-15: HTTP Server Request Handlers". <https://www.php-fig.org/psr/psr-15/>
- Wikipedia, "Front controller". <https://en.wikipedia.org/wiki/Front_controller>
