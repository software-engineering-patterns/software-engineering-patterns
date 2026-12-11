---
title: Client Session State
slug: client-session-state
category: enterprise-application
kind: pattern
summary: Keep a user's session state on the client, in cookies, URLs, hidden fields, or tokens, and send it back with every request so the server stays stateless.
aliases:
  - Cookie Session
  - Stateless Session
tags:
  - poeaa
  - session-state
  - web
  - scalability
  - security
related:
  - server-session-state
  - database-session-state
  - access-token
  - data-transfer-object
  - shared-nothing-architecture
  - memento
  - optimistic-offline-lock
---

# Client Session State

## Summary

Client Session State stores the data of a user's ongoing interaction on the client and has the client send it back with each request. The server reads the state, does its work, and hands back an updated copy, holding nothing in between. Because no server instance remembers anything, any instance can serve any request, which makes scaling and failover simple. The price is that you must protect data you no longer control, keep it small, and pay to move it on every request.

## Also known as

Cookie session, stateless session. Frameworks often name the implementation rather than the pattern: Rails calls its default store `CookieStore`, and Express has a `cookie-session` middleware.

## Intent

Make the server free of per-user conversational state by moving that state to the client, so requests can be handled by any server and nothing is lost when a server restarts.

## Problem

HTTP is a [stateless protocol](https://en.wikipedia.org/wiki/Stateless_protocol): each request stands alone. Yet most applications have a [session](https://en.wikipedia.org/wiki/Session_(computer_science)), a multi-step conversation where later steps depend on earlier ones.

Consider a car insurance quote wizard. Step one collects the driver's age and postal code, step two the vehicle, step three the coverage options, and step four shows the price. Each step needs the answers from the previous ones. You run the site on twelve containers behind a load balancer that rotates traffic freely, and the platform team replaces containers several times a day during deployments.

If you keep the wizard's answers in the memory of the container that served step one, the user's step-two request may land on a different container that has never heard of them. You could pin each user to one container, but then every deployment throws away in-flight quotes, and the load balancer can no longer spread traffic evenly. You could write the answers to a database, but now an anonymous visitor who abandons the form after step one leaves a row behind, and you need a cleanup job for millions of half-finished quotes. The data is small and belongs to this one user. Why not let the user carry it?

## Context and forces

- **Statelessness scales.** A server that holds no session data can be added, removed, or restarted without anyone noticing.
- **The client cannot be trusted.** Anything you send to a browser can be read, copied, replayed, and edited.
- **Bandwidth is not free.** Session data travels on every request, often on requests for images and scripts that do not need it.
- **Storage on the client is limited.** Browsers are only required to support about 4 KB per cookie, and URLs have practical length limits.
- **Abandoned sessions should cost nothing.** Users close tabs constantly; server-side storage for their leftovers must be cleaned up.
- **Revocation matters.** Sometimes you need to end a session immediately, for example after a password change.

## Solution

Serialize the session state, protect it, and give it to the client. On each request, the client returns it, the server verifies and decodes it, works with it, and returns a fresh copy if it changed.

Fowler lists three carriers for the data: URL parameters, hidden form fields, and [HTTP cookies](https://en.wikipedia.org/wiki/HTTP_cookie). Modern applications add bearer tokens in headers and browser storage read by client-side code. Cookies are the most common choice for browser sessions because the browser returns them automatically.

The participants are:

- **Session state**: the small, serializable record of the conversation, often a [Data Transfer Object](../data-transfer-object/) shaped for this purpose.
- **Codec**: serializes the state, adds integrity protection (a [hash-based message authentication code (HMAC)](https://en.wikipedia.org/wiki/HMAC) or an authenticated cipher), optionally encrypts it, and adds an expiry and a format version.
- **Carrier**: the cookie, header, URL parameter, or form field that moves it.
- **Server handler**: decodes and verifies on the way in, re-encodes on the way out, and treats a missing or invalid state as "start a new session".

Integrity protection is not optional. Without it, a user can edit the price in their own cookie. If the state includes anything the user should not read, encrypt it too.

## Structure

```mermaid
sequenceDiagram
    participant B as Browser
    participant LB as Load balancer
    participant S1 as Server A
    participant S2 as Server B
    B->>LB: POST /quote/step-1 (no state)
    LB->>S1: forward
    S1-->>B: 200, Set-Cookie: quote=sealed(state v1)
    B->>LB: POST /quote/step-2, Cookie: quote=sealed(v1)
    LB->>S2: forward (any server works)
    S2->>S2: verify, decrypt, update
    S2-->>B: 200, Set-Cookie: quote=sealed(state v2)
```

Server A creates the state and seals it into a cookie. The next request lands on Server B, which has never seen this user. That does not matter: the state arrives with the request, Server B verifies it with the shared key, updates it, and seals a new version. No server stores anything between requests.

## Example

This codec seals session state with AES-256-GCM, an authenticated cipher that provides both confidentiality and tamper detection. It adds an expiry and a version field so that old cookies can be rejected after a format change.

```typescript
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

interface Envelope<T> {
  v: number;   // format version
  exp: number; // expiry, epoch milliseconds
  data: T;
}

export class SessionCodec<T> {
  private static readonly MAX_COOKIE_BYTES = 4_000;

  constructor(
    private readonly key: Buffer, // 32 bytes, shared by every server instance
    private readonly version: number,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {
    if (key.length !== 32) throw new Error("AES-256-GCM needs a 32-byte key");
  }

  seal(data: T): string {
    const envelope: Envelope<T> = { v: this.version, exp: this.now() + this.ttlMs, data };
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const body = Buffer.concat([cipher.update(JSON.stringify(envelope), "utf8"), cipher.final()]);
    const token = Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
    if (token.length > SessionCodec.MAX_COOKIE_BYTES) {
      throw new Error(`Session state too large: ${token.length} bytes`);
    }
    return token;
  }

  open(token: string | undefined): T | undefined {
    if (!token) return undefined;
    try {
      const raw = Buffer.from(token, "base64url");
      const iv = raw.subarray(0, 12);
      const tag = raw.subarray(12, 28);
      const decipher = createDecipheriv("aes-256-gcm", this.key, iv);
      decipher.setAuthTag(tag);
      const json = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
      const envelope = JSON.parse(json) as Envelope<T>;
      if (envelope.v !== this.version || envelope.exp < this.now()) return undefined;
      return envelope.data;
    } catch {
      return undefined; // tampered, truncated, or sealed with another key
    }
  }
}
```

The quote wizard keeps its answers in the sealed cookie. The handler never trusts a price from the client; it stores only the inputs and recomputes the price on the server.

```typescript
interface QuoteState {
  driverAge?: number;
  postalCode?: string;
  vehicle?: { make: string; model: string; year: number };
  coverage?: "liability" | "comprehensive";
}

const codec = new SessionCodec<QuoteState>(
  Buffer.from(process.env.QUOTE_SESSION_KEY ?? "", "base64"),
  2,              // bump when QuoteState changes shape
  30 * 60 * 1000, // 30 minutes
);

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return undefined;
}

function redirectWithState(location: URL, state: QuoteState): Response {
  const headers = new Headers({ location: location.toString() });
  headers.append(
    "set-cookie",
    `quote=${codec.seal(state)}; Path=/quote; HttpOnly; Secure; SameSite=Lax; Max-Age=1800`,
  );
  return new Response(null, { status: 303, headers });
}

export async function handleVehicleStep(request: Request): Promise<Response> {
  const state = codec.open(readCookie(request, "quote"));
  if (!state?.driverAge || !state.postalCode) {
    return Response.redirect(new URL("/quote/driver", request.url), 303); // start over
  }

  const form = await request.formData();
  const year = Number(form.get("year"));
  if (!Number.isInteger(year) || year < 1980) {
    return new Response("Invalid vehicle year", { status: 400 });
  }

  const next: QuoteState = {
    ...state,
    vehicle: { make: String(form.get("make")), model: String(form.get("model")), year },
  };
  return redirectWithState(new URL("/quote/coverage", request.url), next);
}
```

`HttpOnly` keeps client-side scripts from reading the cookie, `Secure` keeps it off plain HTTP, and `SameSite=Lax` reduces [cross-site request forgery](https://en.wikipedia.org/wiki/Cross-site_request_forgery) exposure. The `Path` limits the cookie to the wizard's URLs, so it does not ride along on every image request.

## When to use

- The session data is small: a few identifiers, form answers, preferences, or a short cart.
- You run many interchangeable server instances and want to avoid sticky sessions or a shared session store.
- Many sessions are anonymous and short-lived, and abandoned ones should cost you nothing.
- The data concerns only this user and does not need to be seen by other users or back-office processes.
- You want deployments and server crashes to leave in-flight sessions intact.

## When to not use

- The state is large (a big cart with full product details, a draft document). It will exceed cookie limits or slow every request.
- You must be able to revoke a session instantly. A sealed cookie stays valid until it expires unless you add a server-side denylist, which brings back server state.
- The data is sensitive enough that you do not want it on the device at all, even encrypted, for regulatory or policy reasons.
- Several devices or browser tabs must share and update the same session. Each client holds its own copy, and the last writer wins.
- Other parts of the system need to read the session, for example a support agent viewing a customer's cart; use [Database Session State](../database-session-state/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Servers hold nothing, so any instance can serve any request | Data must be signed (and usually encrypted) because the client is untrusted |
| Survives server restarts and deployments | Size is limited and the payload travels on every request |
| Abandoned sessions cost nothing and need no cleanup | Revocation before expiry needs extra server-side state |
| No session store to run, scale, or back up | Key rotation and format versioning must be planned |
| Works naturally across regions and clusters | Concurrent tabs can overwrite each other's changes |

The central tension is between server simplicity and trust. Moving state to the client removes a whole tier of infrastructure and makes horizontal scaling trivial, but it hands your data to an adversary by default. Every benefit holds only as long as your cryptography and size discipline hold. If you find yourself adding a denylist, a server-side cache of "real" values, or compression tricks to fit under 4 KB, the pattern is telling you the state belongs on the server.

## Implementation notes

- **Seal, do not merely encode.** Base64 is not protection. Use an authenticated cipher or at least an HMAC, and compare signatures in constant time if you verify them yourself.
- **Store inputs, recompute outputs.** Keep the user's answers and identifiers in the state; recompute prices, permissions, and totals on the server.
- **Plan for key rotation.** Accept a list of keys for opening and use only the newest for sealing, so you can rotate without logging everyone out.
- **Version the format.** A version field lets you reject or migrate state written by older releases.
- **Expire on both sides.** The cookie's `Max-Age` controls the browser; the embedded `exp` controls the server, which must not trust the browser to delete anything.
- **Mind replay.** A sealed cookie can be copied and replayed. If replay of an older state is harmful (for example a one-time discount), keep a small server-side record of consumed values.
- **Scope the cookie.** Use `Path` and `Domain` to keep it off requests that do not need it.
- **Do not confuse it with an access token.** An [Access Token](../access-token/) proves who the caller is and what it may do. Client Session State carries the conversation. They can travel in the same cookie or token, but treat them as separate concerns with separate lifetimes.

## Known uses

- Ruby on Rails uses `ActionDispatch::Session::CookieStore` as its default session store; it encrypts and signs the session into a cookie.
- The Express `cookie-session` middleware stores the whole session in a signed cookie.
- ASP.NET Web Forms used ViewState, a hidden form field carrying page state between postbacks.
- Single-page applications commonly keep wizard and filter state in the URL query string, which also makes it bookmarkable.

## Related patterns

- [Server Session State](../server-session-state/): keeps the state in server memory or a session store and gives the client only an identifier.
- [Database Session State](../database-session-state/): stores the state as rows in the application database, visible to the rest of the system.
- [Access Token](../access-token/): a client-held credential for identity and authorization, often implemented with the same signing techniques.
- [Data Transfer Object](../data-transfer-object/): a convenient, serializable shape for the state the client carries.
- [Shared-Nothing Architecture](../shared-nothing-architecture/): the architecture that Client Session State makes easy at the web tier.
- [Memento](../memento/): a similar idea at object scale, handing out a captured state for later restoration without exposing internals.
- [Optimistic Offline Lock](../optimistic-offline-lock/): carries a version number in the client's state to detect conflicting business transactions.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, chapter 6, "Session State", and chapter 17, "Session State Patterns". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Client Session State", catalog of *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/clientSessionState.html>
- Adam Barth, "HTTP State Management Mechanism", RFC 6265, IETF, 2011. <https://www.rfc-editor.org/rfc/rfc6265>
- OWASP, "Session Management Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html>
- Ruby on Rails API documentation, "ActionDispatch::Session::CookieStore". <https://api.rubyonrails.org/classes/ActionDispatch/Session/CookieStore.html>
- Express documentation, "cookie-session middleware". <https://expressjs.com/en/resources/middleware/cookie-session.html>
- MDN Web Docs, "Using HTTP cookies". <https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies>
- Wikipedia, "Session (computer science)". <https://en.wikipedia.org/wiki/Session_(computer_science)>
