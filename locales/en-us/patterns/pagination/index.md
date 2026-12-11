---
title: Pagination
slug: pagination
category: api-design
kind: pattern
summary: Return a large collection in bounded pages, with a token or link the client sends back to fetch the next page, so neither side has to hold the whole result at once.
aliases:
  - Paging
  - Cursor-based pagination
  - Keyset pagination
tags:
  - api
  - http
  - performance
  - collections
related:
  - resource-oriented-design
  - hateoas
  - partial-response
  - batch-request
  - rate-limiting
  - iterator
  - conditional-request
---

# Pagination

## Summary

Pagination splits the result of a List or search call into pages of bounded size. Each response carries the items for one page and a continuation marker, usually an opaque page token or a `next` link, that the client sends back to get the following page. Done well, it keeps response sizes and database work constant no matter how large the collection grows.

## Also known as

Paging. The main variants have their own names: offset pagination (`?offset=200&limit=50`), page-number pagination (`?page=5`), keyset or seek pagination (continue after the last key seen), and cursor pagination (an opaque token, usually wrapping a keyset position).

## Intent

Bound the cost of every List response for both server and client, while letting the client walk the entire collection reliably, even as it changes underneath.

## Problem

A warehouse system exposes `GET /v1/warehouses/fra-1/stockMovements`. In the first month there are 4,000 movements and the endpoint returns them all in 80 milliseconds. A year later there are 9 million. The endpoint now builds a 2-gigabyte JSON array, the server runs out of memory under three concurrent calls, the database spends seconds sorting rows nobody will read, and the mobile app that only wanted "the latest 20" times out.

The team adds `?offset=&limit=`. Memory is fine again, but two new problems appear. Deep pages are slow, because `OFFSET 8000000` makes the database read and discard eight million rows. And an overnight export job that walks every page reports duplicates and gaps: whenever a new movement is inserted at the head of the list while the job is on page 300, every later item shifts by one position, so one row is seen twice; a deletion makes one row vanish from the walk entirely.

The collection is too large to return whole, and positional slicing of a live collection is both slow and wrong.

## Context and forces

- **Collections grow without bound.** A List method without a size limit is a time bomb, even if today's data is small.
- **Response size must be predictable.** Servers, proxies, and mobile clients all have memory and time limits.
- **Deep pages must stay cheap.** Offset-based queries get linearly slower as the offset grows.
- **Data changes during a walk.** Inserts and deletes between page requests shift positions.
- **Clients want different things.** A UI wants the first page fast; a sync job wants every item exactly once; a report wants a total count.
- **Changing pagination later is breaking.** Adding paging to a List method that used to return everything silently truncates results for existing clients.

## Solution

Every List method accepts a requested page size and an optional continuation token, and returns one page of results plus the token for the next page. An empty or missing next token means the walk is complete.

The participants are:

- **Page size**: the client's requested maximum, capped by a server maximum. The server may return fewer items, even zero, without that meaning "the end".
- **Page token**: an opaque string produced by the server and passed back unchanged by the client. Internally it usually encodes a keyset position (the sort key and unique ID of the last item returned) plus enough context to reject misuse.
- **Next page token**: returned with each page; empty when there are no more results.
- **Stable sort order**: a total order on items, such as `(createTime, id)`, that does not change during a walk. Without a unique tiebreaker, items with equal sort keys can be skipped or repeated.
- **Paging client**: code that loops until the token is empty, often wrapped as an [Iterator](../iterator/) or async generator.

Opaque tokens are the important design choice. Because clients cannot construct or interpret them, the server can switch from offsets to keysets, add a shard identifier, or change the encoding without a breaking change. Google's AIP-158 requires opaque page tokens, and the Zalando RESTful API guidelines tell you to prefer cursor-based pagination over offset-based pagination.

Keyset pagination fixes both offset problems at once. The query for the next page is "items that sort after the last one I returned", which an index answers directly however deep the walk, and which is unaffected by inserts or deletes earlier in the order.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant A as List API
    participant D as Database
    C->>A: GET /stockMovements?pageSize=100
    A->>D: ORDER BY create_time DESC, id DESC LIMIT 101
    D-->>A: 101 rows
    A-->>C: 100 items, nextPageToken = token(last key)
    C->>A: GET /stockMovements?pageSize=100&pageToken=...
    A->>A: decode token, check filter matches
    A->>D: WHERE (create_time, id) < (last key) ... LIMIT 101
    D-->>A: 37 rows
    A-->>C: 37 items, nextPageToken = ""
```

The server fetches one row more than the page size to learn whether another page exists without a separate count query. The token wraps the key of the last returned row. On the next call the server decodes it, verifies that the client has not changed the filter since the walk began, and continues with an index seek. An empty token ends the walk.

## Example

The server encodes the keyset position and a fingerprint of the query parameters in a base64url token. If a client tries to reuse a token with a different filter, it gets a clear `400` rather than silently wrong results.

```typescript
import { createHash } from "node:crypto";

interface StockMovement {
  id: string;
  sku: string;
  quantityDelta: number;
  reason: "RECEIPT" | "PICK" | "ADJUSTMENT" | "RETURN";
  createTime: string; // ISO 8601
}

interface ListRequest {
  warehouse: string;
  sku?: string;
  pageSize?: number;
  pageToken?: string;
}

interface ListResponse {
  stockMovements: StockMovement[];
  nextPageToken: string;
}

interface PageCursor {
  v: 1;
  createTime: string;
  id: string;
  query: string; // fingerprint of filter parameters
}

interface Db {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

export class InvalidPageTokenError extends Error {
  readonly status = 400;
}

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 500;

function fingerprint(request: ListRequest): string {
  return createHash("sha256")
    .update(JSON.stringify([request.warehouse, request.sku ?? null]))
    .digest("base64url")
    .slice(0, 16);
}

function encodeCursor(cursor: PageCursor): string {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

function decodeCursor(token: string, expectedQuery: string): PageCursor {
  let cursor: PageCursor;
  try {
    cursor = JSON.parse(Buffer.from(token, "base64url").toString("utf8")) as PageCursor;
  } catch {
    throw new InvalidPageTokenError("Malformed page token");
  }
  if (cursor.v !== 1 || typeof cursor.id !== "string" || typeof cursor.createTime !== "string") {
    throw new InvalidPageTokenError("Unsupported page token");
  }
  if (cursor.query !== expectedQuery) {
    throw new InvalidPageTokenError("Page token does not match the request parameters");
  }
  return cursor;
}

export async function listStockMovements(db: Db, request: ListRequest): Promise<ListResponse> {
  const pageSize = Math.min(Math.max(request.pageSize ?? DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE);
  const query = fingerprint(request);
  const after = request.pageToken ? decodeCursor(request.pageToken, query) : undefined;

  const params: unknown[] = [request.warehouse];
  let where = "warehouse = $1";
  if (request.sku) {
    params.push(request.sku);
    where += ` AND sku = $${params.length}`;
  }
  if (after) {
    params.push(after.createTime, after.id);
    where += ` AND (create_time, id) < ($${params.length - 1}, $${params.length})`;
  }
  params.push(pageSize + 1);

  const rows = await db.query<StockMovement>(
    `SELECT id, sku, quantity_delta AS "quantityDelta", reason, create_time AS "createTime"
       FROM stock_movements
      WHERE ${where}
      ORDER BY create_time DESC, id DESC
      LIMIT $${params.length}`,
    params,
  );

  const hasMore = rows.length > pageSize;
  const page = hasMore ? rows.slice(0, pageSize) : rows;
  const last = page.at(-1);

  return {
    stockMovements: page,
    nextPageToken: hasMore && last ? encodeCursor({ v: 1, createTime: last.createTime, id: last.id, query }) : "",
  };
}
```

The composite index `(warehouse, create_time DESC, id DESC)` makes every page, first or ten-thousandth, a single index seek.

On the client, an async generator hides the loop so that callers just iterate:

```typescript
async function* allStockMovements(
  baseUrl: string,
  warehouse: string,
  filter: { sku?: string } = {},
  signal?: AbortSignal,
): AsyncGenerator<StockMovement> {
  let pageToken = "";
  do {
    const url = new URL(`${baseUrl}/v1/warehouses/${warehouse}/stockMovements`);
    url.searchParams.set("pageSize", "500");
    if (filter.sku) url.searchParams.set("sku", filter.sku);
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`List failed: ${response.status}`);
    const page = (await response.json()) as ListResponse;

    yield* page.stockMovements;
    pageToken = page.nextPageToken;
  } while (pageToken);
}

// Usage: a nightly reconciliation that walks everything exactly once.
let netChange = 0;
for await (const movement of allStockMovements("https://inventory.example.com", "fra-1", { sku: "PALLET-EU" })) {
  netChange += movement.quantityDelta;
}
console.log(`Net change for PALLET-EU: ${netChange}`);
```

Note the loop condition: the client stops on an empty token, never on a short or empty page. A server may legitimately return fewer items than requested, for example when a filter removes most rows in a scanned range.

## When to use

- Any List or search method over a collection that can grow, which is nearly all of them. Add paging in the first version, even if the first collections are tiny.
- Clients need to walk an entire collection reliably, as in exports, synchronization, and reconciliation jobs.
- The UI shows "load more" or infinite scroll and needs the first page fast.
- You need predictable latency and memory per request to set sensible timeouts and [Rate Limiting](../rate-limiting/) budgets.

## When to not use

- The collection is small and bounded by design, such as the list of supported currencies or the days of the week. Paging adds friction for no gain.
- Users genuinely need to jump to "page 47 of 120" in a stable, rarely changing dataset; offset or page-number pagination is acceptable there, with a cap on depth.
- The client needs a consistent snapshot of a huge dataset for analytics. An export job that writes a file, or a database snapshot, is faster and more consistent than millions of page calls.
- The client wants specific items it already knows by ID. Use a [Batch Request](../batch-request/) Get instead of paging through a filter.
- The client needs a continuous feed of changes. Paging re-reads; a change stream or webhook pushes only what changed.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Constant cost per page regardless of collection size | Clients must loop, which is more code than one call |
| Keyset tokens give stable walks under inserts and deletes | No random access to arbitrary pages with cursors |
| Opaque tokens let the server change strategy freely | Total counts are expensive and often omitted |
| Bounded memory and response size everywhere | Sort orders are limited to those backed by indexes |
| Natural fit for streaming UIs and incremental sync | A walk is not a snapshot; concurrent updates can still move items |

The central tension is between flexibility for the reader and consistency for the server. Offsets give clients random access and easy page numbers, but cost more the deeper they go and misbehave when data moves. Cursors are cheap and stable, but only go forward (or backward) one page at a time and constrain sorting. For public APIs, default to opaque cursor tokens: they are the only choice that leaves room to change your mind, because an opaque token can wrap an offset today and a keyset tomorrow.

## Implementation notes

- **Ship pagination in version one.** Adding it later truncates results for clients that do not know to loop, which is a breaking change. Google's AIP-158 makes this point explicitly.
- **Treat the page size as a maximum.** Document that pages may be short and that only an empty token means the end.
- **Bind tokens to their query.** Reject a token used with different filter or sort parameters; the fingerprint in the example is one way. Consider signing or encrypting tokens so clients cannot forge positions or read internal keys.
- **Give tokens an expiry when they reference server state.** Tokens that wrap a snapshot ID or a search session should expire, and the error should tell clients to restart the walk.
- **Always add a unique tiebreaker to the sort.** Sorting on `createTime` alone skips or repeats items with equal timestamps.
- **Make total counts optional.** Counting nine million rows costs more than returning a page. Offer an estimate or a separate count method if clients need it.
- **Expose links too.** HTTP `Link` headers with `rel="next"` ([RFC 8288](https://www.rfc-editor.org/rfc/rfc8288)) let generic clients page without knowing your parameter names; see [HATEOAS](../hateoas/).
- **Combine with field selection.** Large pages of large items are still large; [Partial Response](../partial-response/) lets clients ask for fewer fields per item.
- **Test with concurrent writes.** Insert and delete rows between page fetches in an integration test and assert that every surviving item is seen exactly once.

## Known uses

- Google Cloud APIs use `page_size`, `page_token`, and `next_page_token` uniformly, as specified in AIP-158.
- Stripe's API uses `limit` with `starting_after` and `ending_before` object IDs, a keyset style, and returns `has_more`.
- GitHub's REST API returns `Link` headers with `next`, `prev`, `first`, and `last` relations, and uses cursors on some endpoints.
- The GraphQL Cursor Connections Specification, from the Relay project, defines `first`, `after`, `edges`, and `pageInfo` for cursor paging in GraphQL schemas.
- The Kubernetes API supports chunked List calls through `limit` and an opaque `continue` token.

## Related patterns

- [Resource-Oriented Design](../resource-oriented-design/): defines the List standard method that pagination completes.
- [HATEOAS](../hateoas/): `next` links are the hypermedia form of a page token.
- [Partial Response](../partial-response/): reduces the size of each item, while pagination reduces the number of items.
- [Batch Request](../batch-request/): fetches known items by ID in one call; pagination walks unknown ones by filter.
- [Rate Limiting](../rate-limiting/): bounded pages make per-request cost predictable enough to budget.
- [Iterator](../iterator/): the client-side abstraction that hides the page loop.
- [Conditional Request](../conditional-request/): lets clients re-check a first page cheaply with `If-None-Match`.

## References and further reading

- Google, "AIP-158: Pagination", API Improvement Proposals. <https://google.aip.dev/158>
- Zalando, "RESTful API and Event Guidelines", section on pagination. <https://opensource.zalando.com/restful-api-guidelines/>
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun, and Cesare Pautasso, *Patterns for API Design: Simplifying Integration with Loosely Coupled Message Exchanges*, Addison-Wesley, 2022. Includes a Pagination pattern with its variants. <https://api-patterns.org/>
- JJ Geewax, *API Design Patterns*, Manning, 2021. <https://www.manning.com/books/api-design-patterns>
- Markus Winand, "We need tool support for keyset pagination", Use The Index, Luke. <https://use-the-index-luke.com/no-offset>
- Mark Nottingham, "Web Linking", RFC 8288, IETF, 2017. <https://www.rfc-editor.org/rfc/rfc8288>
- GitHub Docs, "Using pagination in the REST API". <https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api>
- Stripe API Reference, "Pagination". <https://docs.stripe.com/api/pagination>
- Relay, "GraphQL Cursor Connections Specification". <https://relay.dev/graphql/connections.htm>
- Wikipedia, "Pagination". <https://en.wikipedia.org/wiki/Pagination>
