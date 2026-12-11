---
title: Conditional Request
slug: conditional-request
category: api-design
kind: pattern
summary: Attach a precondition about the resource's current version to an HTTP request so the server skips unchanged transfers and rejects writes based on stale data.
aliases:
  - ETag Validation
  - Conditional GET
  - Precondition Check
tags:
  - http
  - rest
  - caching
  - concurrency
related:
  - optimistic-offline-lock
  - optimistic-concurrency-control
  - idempotency-key
  - cache-aside
  - versioned-value
  - partial-response
  - problem-details
---

# Conditional Request

## Summary

A conditional request carries a precondition, such as "only if the resource has changed since version X" or "only if it is still at version X", and the server evaluates it before doing the work. On reads, this lets the server answer `304 Not Modified` with no body when the client's copy is current. On writes, it lets the server refuse with `412 Precondition Failed` when someone else changed the resource first, which prevents lost updates.

## Also known as

ETag Validation, Conditional GET (for the read side), Precondition Check. Google's AIP-154 calls the write-side use "resource freshness validation". *Patterns for API Design* names the read-side pattern Conditional Request.

## Intent

Make HTTP requests depend on the version of the resource the client last saw, so that unchanged data is not transferred again and changes based on stale data are rejected instead of silently overwriting newer work.

## Problem

A merchandising team edits product prices in a web console. Ana opens product `P-1001` at $49.00 to apply a 10 percent discount. A minute later Ben opens the same product to fix a typo in its description. Ana saves first, with a price of $44.10. Ben saves next. His console sends the whole product as it looked when he opened it, including the old $49.00 price. The discount vanishes. No error, no log entry, just a [lost update](https://en.wikipedia.org/wiki/Lost_update) that someone will notice days later when sales reports disagree with the campaign.

On the read side, the same console polls the product list every 30 seconds to show fresh stock levels. The list is 400 KB of JSON and changes a few times an hour. Almost every poll downloads 400 KB of identical data.

Both problems have the same root: the server cannot tell which version of the resource the client is working from.

## Context and forces

- **HTTP is stateless.** The server does not remember what each client last read, so the client must say so.
- **Concurrent edits are normal.** Multiple users, background jobs, and integrations update the same resources.
- **Locks do not fit the web.** Holding a pessimistic lock while a user thinks for ten minutes in a browser is impractical.
- **Bandwidth and server work cost money.** Re-sending unchanged representations wastes both.
- **Caches need a cheap way to revalidate.** A [web cache](https://en.wikipedia.org/wiki/Web_cache) wants to ask "is my copy still good?" without downloading it again.
- **Clients vary in sophistication.** Some will not send preconditions unless forced.

## Solution

Give every representation a **validator** and let clients send it back as a precondition. RFC 9110 defines two validators and four main precondition headers.

**Validators**, sent in responses:

- [`ETag`](https://en.wikipedia.org/wiki/HTTP_ETag) (entity tag): an opaque string identifying a specific version of the representation, such as `"v17"`. A **strong** ETag changes whenever the bytes change. A **weak** ETag, prefixed `W/`, changes only when the meaning changes significantly.
- `Last-Modified`: a timestamp with one-second resolution. Simpler, but too coarse when two writes land in the same second.

**Preconditions**, sent in requests:

- `If-None-Match: "v17"` on `GET`: "send the body only if the current ETag differs." The server answers `304 Not Modified` when it matches. This uses weak comparison.
- `If-Modified-Since`: the timestamp version of the same check.
- `If-Match: "v17"` on `PUT`, `PATCH`, or `DELETE`: "apply this only if the current ETag is still `"v17"`." The server answers `412 Precondition Failed` otherwise. This uses strong comparison.
- `If-Unmodified-Since`: the timestamp version of `If-Match`.

Two special forms are worth knowing. `If-None-Match: *` on a `PUT` means "create only if nothing exists yet", which prevents two clients from both creating the same resource. `If-Range` makes a range request conditional, so a resumed download does not splice bytes from two different versions of a file.

To make clients use preconditions on writes, a server can respond `428 Precondition Required` (RFC 6585) to unconditional updates.

The participants are the **client**, which stores the validator it received and returns it; the **server**, which computes validators and evaluates preconditions before acting; the **version source**, typically a row version number, revision counter, or content hash; and optionally **intermediary caches**, which use the same headers to revalidate stored responses.

This is [Optimistic Offline Lock](../optimistic-offline-lock/) expressed in HTTP: the ETag is the version number, and `412` is the conflict.

## Structure

```mermaid
sequenceDiagram
    participant A as Ana's console
    participant B as Ben's console
    participant S as Product API
    A->>S: GET /products/P-1001
    S-->>A: 200, ETag: "7"
    B->>S: GET /products/P-1001
    S-->>B: 200, ETag: "7"
    A->>S: PATCH price, If-Match: "7"
    S-->>A: 200, ETag: "8"
    B->>S: PATCH description, If-Match: "7"
    S-->>B: 412 Precondition Failed
    B->>S: GET /products/P-1001, If-None-Match: "7"
    S-->>B: 200, ETag: "8" (fresh copy)
    B->>S: PATCH description, If-Match: "8"
    S-->>B: 200, ETag: "9"
```

Both consoles read version 7. Ana's write succeeds and bumps the version to 8. Ben's write still claims version 7, so the server refuses it instead of overwriting Ana's price. Ben's console refetches (a conditional `GET` that returns the new body because the ETag changed), reapplies his edit, and succeeds. A later poll that sends `If-None-Match: "9"` gets a bodiless `304` until something changes.

## Example

The product API derives a strong ETag from a row version column that the database increments on every update. The update is a single compare-and-set statement, so the check and the write cannot race.

```typescript
interface Product {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  version: number;
}

interface ProductStore {
  find(id: string): Promise<Product | undefined>;
  // UPDATE products SET ..., version = version + 1 WHERE id = $1 AND version = $2 RETURNING *
  updateIfVersion(id: string, expectedVersion: number, changes: Partial<Product>): Promise<Product | undefined>;
}

const etagFor = (p: Product): string => `"${p.version}"`;

function parseEtagList(header: string | null): string[] | "*" | undefined {
  if (header === null) return undefined;
  if (header.trim() === "*") return "*";
  return header.split(",").map((tag) => tag.trim()).filter(Boolean);
}

const stripWeak = (tag: string): string => (tag.startsWith("W/") ? tag.slice(2) : tag);

function problem(status: number, title: string, detail: string): Response {
  return Response.json(
    { type: `https://api.example.com/problems/${status}`, title, status, detail },
    { status, headers: { "content-type": "application/problem+json" } },
  );
}

export async function getProduct(request: Request, store: ProductStore, id: string): Promise<Response> {
  const product = await store.find(id);
  if (!product) return problem(404, "Product not found", id);

  const etag = etagFor(product);
  const ifNoneMatch = parseEtagList(request.headers.get("if-none-match"));
  // Weak comparison for If-None-Match.
  if (ifNoneMatch === "*" || ifNoneMatch?.some((tag) => stripWeak(tag) === etag)) {
    return new Response(null, { status: 304, headers: { etag, "cache-control": "private, no-cache" } });
  }
  const { version: _version, ...body } = product;
  return Response.json(body, { headers: { etag, "cache-control": "private, no-cache" } });
}

export async function patchProduct(request: Request, store: ProductStore, id: string): Promise<Response> {
  const ifMatch = parseEtagList(request.headers.get("if-match"));
  if (ifMatch === undefined) {
    return problem(428, "Precondition required", "Send If-Match with the ETag you last read.");
  }

  const current = await store.find(id);
  if (!current) return problem(404, "Product not found", id);

  // Strong comparison for If-Match: weak tags never match.
  const matches = ifMatch === "*" || ifMatch.some((tag) => !tag.startsWith("W/") && tag === etagFor(current));
  if (!matches) {
    return problem(412, "Precondition failed", `Product changed; current ETag is ${etagFor(current)}.`);
  }

  const changes = (await request.json()) as Pick<Partial<Product>, "name" | "description" | "priceCents">;
  const updated = await store.updateIfVersion(id, current.version, changes);
  if (!updated) {
    // Someone wrote between our read and our update.
    return problem(412, "Precondition failed", "Product changed during the update.");
  }
  const { version: _version, ...body } = updated;
  return Response.json(body, { headers: { etag: etagFor(updated) } });
}
```

On the client, an edit is a read-modify-write loop. On `412`, the console refetches and reapplies the user's change if it does not conflict, or shows both versions if it does.

```typescript
interface ProductView { id: string; name: string; description: string; priceCents: number }

async function editProduct(
  id: string,
  change: (current: ProductView) => Partial<ProductView> | "conflict",
  maxAttempts = 3,
): Promise<ProductView> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const read = await fetch(`https://api.example.com/v1/products/${id}`);
    const etag = read.headers.get("etag");
    if (!read.ok || etag === null) throw new Error(`Cannot read product ${id}: ${read.status}`);
    const current = (await read.json()) as ProductView;

    const patch = change(current);
    if (patch === "conflict") throw new Error("Change conflicts with a newer edit; ask the user.");

    const write = await fetch(`https://api.example.com/v1/products/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", "if-match": etag },
      body: JSON.stringify(patch),
    });
    if (write.status === 412) continue; // someone else won; try again on fresh data
    if (!write.ok) throw new Error(`Update failed: ${write.status}`);
    return (await write.json()) as ProductView;
  }
  throw new Error(`Product ${id} kept changing; gave up after ${maxAttempts} attempts`);
}

// Ben's typo fix: safe to reapply on any version.
await editProduct("P-1001", () => ({ description: "Organic cotton crew-neck tee" }));
```

The `change` callback is where the business decides what a conflict means. Fixing a description can be reapplied to any newer version. A price change computed from the old price ("minus 10 percent") should be recomputed from the fresh one, or returned to the user.

## When to use

- Several users, jobs, or systems can update the same resource, and silently losing an update would be harmful.
- Clients poll or refresh resources that change much less often than they are read.
- You want browsers, CDNs (content delivery networks), or reverse proxies to revalidate cached responses cheaply.
- Users edit data in long-lived sessions where pessimistic locks are impractical.
- Clients create resources with client-chosen identifiers and must not overwrite each other (`If-None-Match: *`).
- Large downloads may be resumed and must not mix versions (`If-Range`).

## When to not use

- Resources are append-only or effectively immutable. A versioned URL with a long cache lifetime does better than revalidation.
- Writes are commutative increments, such as "add 5 to the counter". A server-side atomic operation avoids conflicts entirely.
- Contention is constant and high, so most writes would fail and retry. Serialize the writes through a queue or redesign the resource.
- The representation is cheap and tiny and the write path already uses domain-level conflict checks. Headers add ceremony without benefit.
- You need to make retries of the same request safe. That is the job of an [Idempotency Key](../idempotency-key/); a precondition detects concurrent changes by others, not duplicates of your own request.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Prevents lost updates without server-side locks | Clients must store and send validators, and handle `412` |
| `304` responses save bandwidth and serialization work | The server still does a lookup to compute the current ETag |
| Works with standard HTTP caches and browsers | ETags computed by hashing full responses can be expensive |
| Uses standard headers that tools and libraries understand | Weak versus strong semantics are easy to get wrong |
| Makes conflicts explicit and recoverable | Under heavy contention, retry loops waste work |

The central tension is between concurrency and effort. Optimistic preconditions let everyone work in parallel and only pay when a conflict happens, but they push conflict handling to the client, which must refetch and decide how to merge. Requiring `If-Match` with `428` makes the protection universal, at the cost of rejecting naive clients. For most business APIs that trade is worth it: a clear `412` is far better than a silent overwrite.

## Implementation notes

- **Derive ETags from versions, not hashes, when you can.** A version column or revision counter is free to read and changes exactly when the data does. Hashing the serialized body works for any resource but costs CPU on every request.
- **Make the check and the write atomic.** Checking the ETag and then updating in separate steps leaves a race. Use a conditional `UPDATE ... WHERE version = ?`, a compare-and-set, or a transaction.
- **ETags belong to representations.** Different encodings, languages, or [Partial Response](../partial-response/) field selections of the same resource need different ETags. Weak ETags or a suffix per variant handle this.
- **Return the new ETag on every successful write,** so the client can chain the next edit without a read.
- **Use Problem Details for `412` and `428`.** Include the current ETag or a link to the current state, so the client can recover. See [Problem Details](../problem-details/).
- **Mind intermediaries.** Some proxies and compression layers alter or weaken ETags. Test through your real CDN and gateway.
- **For gRPC and non-HTTP APIs,** put an `etag` field on the resource and accept it on update and delete requests, as AIP-154 describes.
- **Test the race.** Two concurrent writers with the same ETag: exactly one must succeed.

## Known uses

- Every major web browser and HTTP cache uses `If-None-Match` and `If-Modified-Since` to revalidate cached responses.
- The GitHub REST API returns ETags and does not count `304` responses to conditional requests against the primary rate limit, as its best-practices guide explains.
- Kubernetes uses `resourceVersion` for optimistic concurrency on updates, returning a conflict when the version is stale.
- Google Cloud APIs expose `etag` fields on resources and accept them on mutations, following AIP-154.
- WebDAV servers and object stores such as Amazon S3 support conditional reads and writes with ETags.

## Related patterns

- [Optimistic Offline Lock](../optimistic-offline-lock/): the enterprise-application pattern this implements in HTTP terms.
- [Optimistic Concurrency Control](../optimistic-concurrency-control/): the general concurrency technique underneath.
- [Versioned Value](../versioned-value/): the per-key version history a server may keep to produce validators.
- [Idempotency Key](../idempotency-key/): makes repeating your own request safe; a precondition guards against other writers.
- [Cache-Aside](../cache-aside/): an application-level cache; conditional requests let HTTP caches stay correct without one.
- [Partial Response](../partial-response/): each field selection is a separate representation with its own ETag.
- [Problem Details](../problem-details/): a good body for `412` and `428` responses.

## References and further reading

- R. Fielding, M. Nottingham, and J. Reschke (editors), RFC 9110, "HTTP Semantics", IETF, 2022. Section 13 defines conditional requests; section 8.8 defines validators. <https://www.rfc-editor.org/rfc/rfc9110>
- R. Fielding, M. Nottingham, and J. Reschke (editors), RFC 9111, "HTTP Caching", IETF, 2022. <https://www.rfc-editor.org/rfc/rfc9111>
- M. Nottingham and R. Fielding, RFC 6585, "Additional HTTP Status Codes", IETF, 2012. Defines `428 Precondition Required`. <https://www.rfc-editor.org/rfc/rfc6585>
- Google, "AIP-154: Resource freshness validation", API Improvement Proposals. <https://google.aip.dev/154>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Describes Optimistic Offline Lock (contributed by David Rice).
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun, and Cesare Pautasso, *Patterns for API Design*, Addison-Wesley, 2022. Describes the Conditional Request pattern. <https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- MDN Web Docs, "HTTP conditional requests". <https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Conditional_requests>
- GitHub, "Best practices for using the REST API", GitHub Docs. <https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api>
- Wikipedia, "HTTP ETag". <https://en.wikipedia.org/wiki/HTTP_ETag>
