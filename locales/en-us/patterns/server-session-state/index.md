---
title: Server Session State
slug: server-session-state
category: enterprise-application
kind: pattern
summary: Keep a user's session state on the server, as a serialized object found through a session identifier that the client sends with each request.
aliases:
  - Server-Side Session
  - HTTP Session
tags:
  - poeaa
  - session-state
  - web
  - security
related:
  - client-session-state
  - database-session-state
  - serialized-lob
  - access-token
  - cache-aside
  - shared-nothing-architecture
  - unit-of-work
---

# Server Session State

## Summary

Server Session State keeps the data for a user's conversation on the server and gives the client only an opaque session identifier, usually in a cookie. On each request the server looks up the identifier, loads the session object, lets the application use it, and saves it again. The client carries almost nothing and cannot tamper with what it cannot see, but the server now owns storage, expiry, and the question of how many machines can reach that storage.

## Also known as

Server-side session, HTTP session. Most web frameworks provide it out of the box under the name "session" (`HttpSession` in Java servlets, `$_SESSION` in PHP, `request.session` in Django).

## Intent

Hold session state in a server-side store keyed by an identifier, so the state can be large, confidential, and simple to program against, while the client holds only a reference.

## Problem

An online grocery store lets shoppers fill a basket over a long visit. The basket holds dozens of items with chosen substitutions, a selected delivery slot that is held for 20 minutes, applied coupon codes, and a running total that depends on loyalty pricing. Shoppers expect the basket to survive a page refresh and to show up on the next request no matter which server handles it.

Putting all of this in a cookie, as with [Client Session State](../client-session-state/), would quickly exceed the roughly 4 KB that browsers guarantee per cookie, would ship the whole basket with every image request, and would expose loyalty pricing details and slot reservation IDs to anyone who inspects their own cookies. Signing helps against tampering but does nothing for size, and encryption does not make a 30 KB cookie fit.

Yet the basket is not quite business data either. Until checkout, nothing else in the company needs to see it, and most baskets are abandoned. Writing each one into the order tables, with their constraints and reports, is overkill. What you want is a private scratchpad per shopper, on the server, that goes away by itself.

## Context and forces

- **Session data can be large and rich.** Object graphs, lists, and cached lookups are natural to keep while a user works.
- **Confidentiality favors the server.** Data that never leaves the server cannot be read or edited by the client.
- **Programming simplicity matters.** Developers want `session.cart.add(item)`, not a codec and a size budget.
- **Servers come and go.** Instances restart, scale out, and get replaced during deployments.
- **Memory is finite.** Every live and every abandoned session consumes space until it expires.
- **Load balancers prefer freedom.** Spreading traffic evenly is easier when any instance can serve any request.

## Solution

Give each session a random, unguessable identifier and send only that identifier to the client. Keep the session data in a store on the server, keyed by the identifier. At the start of a request, load the session; at the end, save it if it changed. Expire sessions after a period of inactivity.

The data is stored as a whole, typically serialized to a binary or JSON blob. The rest of the application does not query into it; only the session machinery reads and writes it. That opacity is the defining feature and the main difference from [Database Session State](../database-session-state/), which spreads the session into ordinary database records.

Where the store lives is the key design decision:

- **In process memory.** Fastest and simplest, but the session is lost when the process dies, and every later request must reach the same process. That requires [session affinity](https://en.wikipedia.org/wiki/Load_balancing_(computing)), also called sticky sessions, at the load balancer.
- **In a shared store.** A cache such as [Redis](https://en.wikipedia.org/wiki/Redis), or a table holding a [Serialized LOB](../serialized-lob/). Any instance can load any session, so the web tier stays interchangeable.
- **Replicated between servers.** Some application servers copy sessions between cluster members. This avoids a separate store but adds network chatter and complexity.

The participants are:

- **Session identifier**: a long random value in a cookie. It is a credential and must be treated as one.
- **Session store**: maps identifiers to serialized session data, with a time to live.
- **Session manager**: loads, saves, creates, regenerates, and destroys sessions around each request.
- **Session object**: the state itself, as the application sees it.

## Structure

```mermaid
sequenceDiagram
    participant B as Browser
    participant W as Web server (any instance)
    participant S as Session store
    B->>W: GET /basket, Cookie: sid=7f3a...
    W->>S: get(sid)
    S-->>W: serialized session
    W->>W: deserialize, handle request
    W->>S: set(sid, serialized session, TTL)
    W-->>B: 200 (cookie unchanged)
```

The browser holds only `sid`. The web server uses it to fetch the session from the store, works with the deserialized object, and writes it back with a refreshed time to live. Because the store is shared, the next request can go to a different instance and see the same basket.

## Example

The session manager below works against a small key-value interface, so the same code runs on an in-memory map in tests and on a shared cache in production. It generates unguessable identifiers, applies sliding expiration, saves only when something changed, and regenerates the identifier on login to prevent [session fixation](https://en.wikipedia.org/wiki/Session_fixation).

```typescript
import { randomBytes } from "node:crypto";

export interface KeyValueStore {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface BasketItem { sku: string; quantity: number; allowSubstitute: boolean }

export interface ShopperSession {
  userId?: string;
  basket: BasketItem[];
  deliverySlot?: { slotId: string; reservedUntil: string };
  coupons: string[];
}

const emptySession = (): ShopperSession => ({ basket: [], coupons: [] });

export class SessionHandle {
  private dirty = false;
  constructor(public id: string, private data: ShopperSession, readonly isNew: boolean) {}

  read(): Readonly<ShopperSession> {
    return this.data;
  }
  update(change: (draft: ShopperSession) => void): void {
    const draft = structuredClone(this.data);
    change(draft);
    this.data = draft;
    this.dirty = true;
  }
  get changed(): boolean { return this.dirty; }
  markChanged(): void { this.dirty = true; }
}

export class SessionManager {
  constructor(
    private readonly store: KeyValueStore,
    private readonly idleTimeoutSeconds = 30 * 60,
  ) {}

  private static newId(): string {
    return randomBytes(32).toString("base64url"); // 256 bits of randomness
  }
  private static key(id: string): string {
    return `session:${id}`;
  }

  async load(id: string | undefined): Promise<SessionHandle> {
    if (id) {
      const raw = await this.store.get(SessionManager.key(id));
      if (raw) return new SessionHandle(id, JSON.parse(raw) as ShopperSession, false);
    }
    return new SessionHandle(SessionManager.newId(), emptySession(), true);
  }

  async save(session: SessionHandle): Promise<void> {
    // Always refresh the TTL so active shoppers are not logged out (sliding expiration).
    await this.store.set(SessionManager.key(session.id), JSON.stringify(session.read()), this.idleTimeoutSeconds);
  }

  async regenerate(session: SessionHandle): Promise<void> {
    const oldId = session.id;
    session.id = SessionManager.newId();
    session.markChanged();
    await this.save(session);
    await this.store.delete(SessionManager.key(oldId));
  }

  async destroy(session: SessionHandle): Promise<void> {
    await this.store.delete(SessionManager.key(session.id));
  }

  cookieFor(session: SessionHandle): string {
    return `sid=${session.id}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${this.idleTimeoutSeconds}`;
  }
}
```

Request handlers stay simple: they read and update the session as if it were local, and a small wrapper takes care of loading and saving.

```typescript
type Handler = (request: Request, session: SessionHandle) => Promise<Response>;

function readSid(request: Request): string | undefined {
  const match = /(?:^|;\s*)sid=([^;]+)/.exec(request.headers.get("cookie") ?? "");
  return match?.[1];
}

export function withSession(sessions: SessionManager, handler: Handler) {
  return async (request: Request): Promise<Response> => {
    const session = await sessions.load(readSid(request));
    const response = await handler(request, session);
    await sessions.save(session);
    if (session.isNew || session.changed) {
      const headers = new Headers(response.headers);
      headers.append("set-cookie", sessions.cookieFor(session));
      return new Response(response.body, { status: response.status, headers });
    }
    return response;
  };
}

declare const sessions: SessionManager;
declare function verifyPassword(email: string, password: string): Promise<string | undefined>;

export const addToBasket = withSession(sessions, async (request, session) => {
  const { sku, quantity } = (await request.json()) as { sku: string; quantity: number };
  session.update((s) => {
    const line = s.basket.find((item) => item.sku === sku);
    if (line) line.quantity += quantity;
    else s.basket.push({ sku, quantity, allowSubstitute: true });
  });
  return Response.json({ items: session.read().basket.length });
});

export const logIn = withSession(sessions, async (request, session) => {
  const form = await request.formData();
  const userId = await verifyPassword(String(form.get("email")), String(form.get("password")));
  if (!userId) return new Response("Invalid credentials", { status: 401 });
  await sessions.regenerate(session); // new identifier, same basket
  session.update((s) => { s.userId = userId; });
  return Response.json({ ok: true });
});
```

The basket survives the login because regeneration keeps the data and replaces only the identifier. An attacker who planted a known `sid` before login gains nothing.

## When to use

- Session data is too large, too sensitive, or too awkward to send to the client on every request.
- You want the simplest programming model: the session is an object you read and modify.
- You can run a shared session store, or you accept sticky sessions and the loss of sessions when an instance dies.
- The session data is private to one user and nothing else in the system needs to query it.
- You need to end sessions immediately, for example on logout or after a password reset, by deleting them from the store.

## When to not use

- You want a fully stateless web tier with no session infrastructure and the state is small; use [Client Session State](../client-session-state/).
- Other users or back-office processes must see the in-progress data (a support agent viewing a basket, a report on abandoned carts); use [Database Session State](../database-session-state/).
- The data must survive a long absence or a change of device. A session store with a 30-minute idle timeout is the wrong home for a saved basket.
- With in-memory sessions in an environment that replaces instances often (autoscaling, frequent deployments), unless losing sessions is acceptable.
- For API clients that authenticate every request with a token and do not have a conversation; a session adds a lookup and a cookie for nothing.

## Trade-offs

| Pros | Cons |
| --- | --- |
| The client cannot read or tamper with the state | Needs storage, expiry, and capacity planning on the server |
| State can be large and rich without slowing requests | In-memory sessions need sticky routing and vanish on restart |
| Easy to program against: the session is just an object | A shared store adds a network hop and a critical dependency |
| Sessions can be revoked instantly by deleting them | Serialized blobs are opaque to queries and reports |
| Only a small identifier crosses the network | Concurrent requests in one session can overwrite each other |

The central tension is between convenience and statefulness. Server Session State is the most comfortable pattern to program against, which is why every framework ships it, but it quietly reintroduces state into a tier you probably want to treat as disposable. Put the store in process memory and you trade scalability and resilience for speed. Put it in a shared cache and you trade a dependency and a network hop for interchangeable servers. Most production systems choose the shared store, and then make sure that the store being down degrades the site rather than taking it out.

## Implementation notes

- **Treat the identifier as a credential.** Generate it from a cryptographically secure source with at least 128 bits of entropy, send it only over HTTPS with `HttpOnly` and `Secure`, and regenerate it on login and privilege changes.
- **Expire twice.** Use an idle timeout (sliding) and an absolute lifetime, so a stolen session cannot be kept alive forever.
- **Keep sessions lean.** Store identifiers and user choices, not cached copies of products or prices that can go stale.
- **Handle concurrency.** Two parallel requests can load the same session and the second save wins. Either keep updates small and idempotent, lock per session, or store frequently changing parts in separate keys.
- **Version the serialized form.** After a deployment, old sessions in the store must still deserialize. Add a version field or tolerate missing properties.
- **Plan for store outages.** Decide whether a missing store means "anonymous, empty session" or an error page, and test it.
- **Separate session from identity when you can.** For APIs, an [Access Token](../access-token/) often replaces the session lookup entirely.

## Known uses

- The Java Servlet API's `HttpSession`, with application servers offering in-memory, replicated, and persistent session managers.
- Spring Session, which moves `HttpSession` data into Redis, JDBC, or Hazelcast so it is shared across instances.
- PHP's built-in session handling, which stores serialized session data in files by default and supports custom handlers.
- Django's session framework, with database, cache, and file back ends.
- ASP.NET Core session state, backed by any `IDistributedCache` implementation.
- The Express `express-session` middleware, with pluggable stores.

## Related patterns

- [Client Session State](../client-session-state/): the opposite placement, with the whole state on the client and nothing on the server.
- [Database Session State](../database-session-state/): stores session data as queryable records in the application database rather than as an opaque blob.
- [Serialized LOB](../serialized-lob/): a common way to persist a server session in a relational table.
- [Access Token](../access-token/): a client-held credential that removes the need for a server-side session for authentication.
- [Cache-Aside](../cache-aside/): a similar load-and-store discipline around a cache; session stores are often the same cache cluster.
- [Shared-Nothing Architecture](../shared-nothing-architecture/): requires that sessions live in a shared store or on the client, never in one node's memory.
- [Unit of Work](../unit-of-work/): the load, change, and save-if-dirty rhythm of a session manager mirrors it at a smaller scale.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, chapter 6, "Session State", and chapter 17, "Session State Patterns". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Server Session State", catalog of *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/serverSessionState.html>
- OWASP, "Session Management Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html>
- Microsoft, "Session in ASP.NET Core", ASP.NET Core documentation. <https://learn.microsoft.com/en-us/aspnet/core/fundamentals/app-state>
- Spring, "Spring Session" project documentation. <https://spring.io/projects/spring-session>
- Django documentation, "How to use sessions". <https://docs.djangoproject.com/en/stable/topics/http/sessions/>
- PHP manual, "Session Handling". <https://www.php.net/manual/en/book.session.php>
- Express documentation, "express-session middleware". <https://expressjs.com/en/resources/middleware/session.html>
