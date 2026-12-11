---
title: Content Negotiation
slug: content-negotiation
category: api-design
kind: pattern
summary: Serve different representations of the same resource, such as JSON or CSV, English or German, from one URI, chosen from what the client says it accepts.
aliases:
  - Conneg
  - Server-Driven Negotiation
  - Proactive Negotiation
tags:
  - http
  - rest
  - media-types
  - interoperability
related:
  - api-versioning
  - format-indicator
  - message-translator
  - problem-details
  - tolerant-reader
  - partial-response
  - backends-for-frontends
---

# Content Negotiation

## Summary

Content negotiation lets one URI identify a resource while the server picks a representation that suits each client: a format (JSON, CSV, XML), a language, or a compression scheme. The client states its preferences in request headers such as `Accept` and `Accept-Language`, and the server chooses the best available match, labels it with `Content-Type` and `Content-Language`, and tells caches which headers influenced the choice with `Vary`.

## Also known as

Conneg, Server-Driven Negotiation, or Proactive Negotiation (the term RFC 9110 uses). The less common alternative, where the server lists options and the client picks, is Reactive or Agent-Driven Negotiation.

## Intent

Separate the identity of a resource from the format of its representations, so that different clients can obtain the form they understand best from the same address, and new formats can be added without new URIs.

## Problem

A billing service exposes invoices at `/v1/invoices`. The web app wants JSON. The finance team wants to open the same list in a spreadsheet, so someone adds `/v1/invoices.csv`. Then a European subsidiary wants invoice line descriptions in German, so `/v1/de/invoices` appears. A partner integration still needs XML, and `/v1/invoices.xml` follows. Each variant got its own handler, its own authorization check, and its own bugs: the CSV export ignores the date filter, and the German route forgot the tenant check.

Links break too. A JSON invoice that links to `/v1/customers/42` sends a CSV-preferring client to JSON. And because every variant has its own URI, the same invoice is cached four times under four keys, with no way to tell they are the same resource.

The underlying confusion is between *what* the client wants (the invoices for March) and *how* it wants them represented. The [Media type](https://en.wikipedia.org/wiki/Media_type) system and HTTP's negotiation headers exist to keep those apart.

## Context and forces

- **Clients differ in what they can consume.** Browsers, spreadsheets, partner systems, and mobile apps need different formats.
- **A resource should have one identity.** Links, bookmarks, permissions, and caches all work better when one URI means one thing.
- **Not every client can set headers.** A link in an email or a spreadsheet's "import from URL" feature may only control the URL.
- **Caches must not mix variants.** A shared cache that serves a CSV body to a JSON client breaks things in confusing ways.
- **Defaults matter.** Many clients send `Accept: */*` or nothing at all.
- **Errors need a format too.** A client that asked for CSV still needs a machine-readable error when something fails.

## Solution

Treat the URI as the resource and let request headers select the representation, following RFC 9110 section 12:

1. **Clients send preferences.** `Accept: text/csv, application/json;q=0.5` says "CSV preferred, JSON acceptable". The `q` parameter is a quality value between 0 and 1; `q=0` means "not acceptable". Wildcards such as `text/*` and `*/*` are allowed, and a more specific range overrides a less specific one. `Accept-Language` and `Accept-Encoding` work the same way for languages and [compression](https://en.wikipedia.org/wiki/HTTP_compression).
2. **The server chooses.** It compares what it can produce with what the client accepts, picks the highest-quality match, and breaks ties with its own preference order.
3. **The server labels the result.** `Content-Type`, `Content-Language`, and `Content-Encoding` describe what was actually sent.
4. **The server tells caches.** `Vary: Accept, Accept-Language` makes shared caches store a separate entry per combination of those header values.
5. **The server handles "no match".** When nothing acceptable exists, respond `406 Not Acceptable`, or ignore the header and send the default representation, which RFC 9110 also permits. For request bodies, the mirror case is `415 Unsupported Media Type` when the `Content-Type` the client sent is not supported.

The participants are the **client**, which declares preferences; the **negotiator**, which parses the headers and selects a variant; the **representation writers** (serializers), one per supported format; and **caches**, which honor `Vary`.

[Content negotiation](https://en.wikipedia.org/wiki/Content_negotiation) is often used for [API Versioning](../api-versioning/) through vendor media types such as `application/vnd.example.invoice.v2+json`. That is a legitimate choice, but it is versioning delivered through negotiation, and it inherits negotiation's costs: versions are invisible in URLs and logs, and every cache must vary on `Accept`.

## Structure

```mermaid
flowchart TD
    R[GET /v1/invoices<br/>Accept: text/csv, application/json;q=0.5] --> N{Negotiator}
    N -->|parse q-values and wildcards| S[Score each supported type]
    S --> B{Best score above 0?}
    B -->|yes, text/csv| W1[CSV writer]
    B -->|yes, application/json| W2[JSON writer]
    B -->|no| E[406 Not Acceptable<br/>problem+json listing supported types]
    W1 --> H[Set Content-Type and Vary: Accept]
    W2 --> H
    H --> C[(Shared cache keys on URI + Accept)]
```

The handler fetches the resource once, independent of format. The negotiator scores every format the server supports against the client's `Accept` header, using the most specific matching range for each. The best positive score selects a writer. The response always carries `Vary: Accept`, so caches keep the CSV and JSON variants apart.

## Example

A small, dependency-free negotiator that implements `q` values, wildcards, and specificity, used by the invoice listing.

```typescript
interface MediaRange {
  type: string;
  subtype: string;
  q: number;
}

function parseAccept(header: string | null): MediaRange[] {
  if (header === null || header.trim() === "") return [{ type: "*", subtype: "*", q: 1 }];
  return header.split(",").flatMap((part) => {
    const [mediaRange, ...params] = part.trim().split(";").map((s) => s.trim());
    const [type, subtype] = (mediaRange ?? "").toLowerCase().split("/");
    if (!type || !subtype) return [];
    const qParam = params.find((p) => p.toLowerCase().startsWith("q="));
    const q = qParam ? Number.parseFloat(qParam.slice(2)) : 1;
    return Number.isNaN(q) ? [] : [{ type, subtype, q: Math.min(Math.max(q, 0), 1) }];
  });
}

function specificity(range: MediaRange, type: string, subtype: string): number {
  if (range.type === type && range.subtype === subtype) return 3;
  if (range.type === type && range.subtype === "*") return 2;
  if (range.type === "*" && range.subtype === "*") return 1;
  return 0; // does not match
}

/** Returns the best supported media type, or undefined when none is acceptable. */
export function negotiate(acceptHeader: string | null, supported: readonly string[]): string | undefined {
  const ranges = parseAccept(acceptHeader);
  let best: { mediaType: string; q: number } | undefined;

  for (const mediaType of supported) {
    // Server preference breaks ties, so list `supported` in preferred order.
    const [type, subtype] = mediaType.split("/") as [string, string];
    let matched: { q: number; spec: number } | undefined;
    for (const range of ranges) {
      const spec = specificity(range, type, subtype);
      if (spec > 0 && (matched === undefined || spec > matched.spec)) matched = { q: range.q, spec };
    }
    if (matched && matched.q > 0 && (best === undefined || matched.q > best.q)) {
      best = { mediaType, q: matched.q };
    }
  }
  return best?.mediaType;
}
```

The handler loads invoices once and hands them to a writer chosen by the negotiator. Errors are negotiated too: a client that cannot accept JSON still gets a [Problem Details](../problem-details/) body, because RFC 9110 lets a server send an error in a form the client did not ask for.

```typescript
interface Invoice {
  number: string;
  customer: string;
  issuedOn: string; // ISO date
  totalCents: number;
  currency: string;
}

type Writer = (invoices: Invoice[]) => string;

const csvCell = (value: string): string => (/[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);

const WRITERS: Record<string, Writer> = {
  "application/json": (invoices) => JSON.stringify({ invoices }),
  "text/csv": (invoices) =>
    [
      "number,customer,issued_on,total,currency",
      ...invoices.map((i) =>
        [i.number, i.customer, i.issuedOn, (i.totalCents / 100).toFixed(2), i.currency].map(csvCell).join(","),
      ),
    ].join("\r\n"),
};
const SUPPORTED = Object.keys(WRITERS); // JSON first: preferred on ties and for */*

export async function listInvoices(
  request: Request,
  load: (month: string) => Promise<Invoice[]>,
): Promise<Response> {
  const mediaType = negotiate(request.headers.get("accept"), SUPPORTED);
  if (mediaType === undefined) {
    return Response.json(
      {
        type: "https://api.example.com/problems/not-acceptable",
        title: "No acceptable representation",
        status: 406,
        detail: `Supported media types: ${SUPPORTED.join(", ")}`,
      },
      { status: 406, headers: { "content-type": "application/problem+json", vary: "Accept" } },
    );
  }

  const month = new URL(request.url).searchParams.get("month") ?? new Date().toISOString().slice(0, 7);
  const invoices = await load(month); // one query, whatever the format
  return new Response(WRITERS[mediaType]!(invoices), {
    headers: {
      "content-type": mediaType === "text/csv" ? "text/csv; charset=utf-8" : mediaType,
      vary: "Accept",
      "cache-control": "private, max-age=60",
    },
  });
}
```

Clients ask for what they need from the same URI:

```typescript
// The web app
const json = await fetch("https://billing.example.com/v1/invoices?month=2026-03", {
  headers: { accept: "application/json" },
});

// The finance export: CSV preferred, JSON as a fallback
const csv = await fetch("https://billing.example.com/v1/invoices?month=2026-03", {
  headers: { accept: "text/csv, application/json;q=0.5" },
});
console.log(csv.headers.get("content-type")); // "text/csv; charset=utf-8"
```

Adding XML later means adding one writer. The filter, authorization, and query logic stay in one place, so the CSV export can no longer ignore the date filter.

## When to use

- The same resource genuinely has several useful representations: JSON for programs, CSV for spreadsheets, PDF for printing, images in several formats.
- You serve users in several languages and want one URI per resource rather than one per language.
- You want compression (`Accept-Encoding`) handled transparently by servers and proxies.
- Clients are programs that can set headers reliably, such as API clients and SDKs (software development kits).
- You are adopting a standard format alongside a legacy one, for example `application/problem+json` next to an existing error format.

## When to not use

- Clients cannot set headers: links in emails, browser address bars, or tools that only take a URL. Offer a query parameter or a file extension as well, or instead.
- The "representations" are really different resources, such as a summary and a full report with different data. Give them different URIs, or use [Partial Response](../partial-response/) for field selection.
- Caching through infrastructure that ignores or mishandles `Vary`, so that variants would leak between clients.
- Debuggability and discoverability matter more than URI purity. Format in the URL is visible in logs, easy to share, and easy to try in a browser.
- You need different response shapes per client type. That is a job for [Backends for Frontends](../backends-for-frontends/), not format negotiation.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One URI per resource, regardless of format or language | Representation choice is invisible in the URL, logs, and bookmarks |
| Shared logic: query, filter, and authorization written once | Caches must vary on headers, reducing hit rates |
| New formats added without new endpoints | Parsing `Accept` correctly (wildcards, `q`, specificity) is fiddly |
| Standard HTTP mechanism understood by browsers, proxies, and CDNs | Some clients send vague headers such as `*/*`, making the default decisive |
| Clean way to roll out new media types alongside old ones | Errors and edge cases (`406`, `415`) need deliberate design |

The central tension is between a clean resource model and practical visibility. Content negotiation keeps URIs meaningful and logic in one place, but hides the chosen representation in headers that people do not see when they paste a link or read an access log. Many APIs settle on negotiation as the mechanism and a query parameter (such as `?format=csv`) as an explicit override that takes precedence, which keeps both programs and humans happy.

## Implementation notes

- **Always send `Vary`.** Any response whose content depends on `Accept`, `Accept-Language`, or `Accept-Encoding` must list those headers in `Vary`, including error responses and `304` responses.
- **Decide what `*/*` and a missing header mean.** Order your supported types so the default is deliberate, usually JSON for an API.
- **Return `406` or a default, consistently.** Returning `406` is strict and clear; falling back to the default is friendlier to sloppy clients. Pick one per API and document it.
- **Reject unknown request bodies with `415`.** Negotiation covers what you send; `Content-Type` checks cover what you receive. For `PATCH`, the `Accept-Patch` header (RFC 5789) advertises supported body types; otherwise list them in a problem detail.
- **Give each variant its own ETag.** A [Conditional Request](../conditional-request/) must not treat the CSV and JSON bodies as the same bytes.
- **Use a library in production** when your framework offers one. Most web frameworks include tested negotiators; the example shows the rules, not a reason to reimplement them.
- **Distinguish from message formats in integration.** In messaging, a [Format Indicator](../format-indicator/) in each message tells the receiver how to parse it, and a [Message Translator](../message-translator/) converts between formats. Content negotiation happens before the response is produced, between client and server.
- **Read leniently.** Clients that receive JSON should still follow the [Tolerant Reader](../tolerant-reader/) approach, since negotiation selects a format, not an exact schema.

## Known uses

- Web browsers send `Accept`, `Accept-Language`, and `Accept-Encoding` on every request, and web servers and CDNs use them to choose compressed, localized, or modern image formats.
- The GitHub REST API recommends `Accept: application/vnd.github+json` and supports custom media types for some endpoints, such as raw or HTML renderings of file contents.
- ASP.NET Core and Spring MVC select output formatters or message converters based on the `Accept` header.
- RDF (Resource Description Framework) and Linked Data servers commonly serve Turtle, JSON-LD, or HTML from the same URI through negotiation.

## Related patterns

- [API Versioning](../api-versioning/): media-type versioning is one versioning strategy built on content negotiation.
- [Format Indicator](../format-indicator/): the messaging counterpart, a field that tells the receiver which format a message uses.
- [Message Translator](../message-translator/): converts between formats inside an integration pipeline rather than at request time.
- [Problem Details](../problem-details/): the format to use for `406` and `415` responses.
- [Tolerant Reader](../tolerant-reader/): keeps clients robust as negotiated representations evolve.
- [Partial Response](../partial-response/): selects fields rather than formats; both create cache variants.
- [Backends for Frontends](../backends-for-frontends/): tailors data shapes per client type, which negotiation should not try to do.

## References and further reading

- R. Fielding, M. Nottingham, and J. Reschke (editors), RFC 9110, "HTTP Semantics", IETF, 2022. Section 12 defines content negotiation; section 12.5 defines the `Accept` family of headers. <https://www.rfc-editor.org/rfc/rfc9110>
- N. Freed, J. Klensin, and T. Hansen, RFC 6838, "Media Type Specifications and Registration Procedures", IETF, 2013. Defines vendor trees such as `vnd.` and structured suffixes. <https://www.rfc-editor.org/rfc/rfc6838>
- Roy Thomas Fielding, "Architectural Styles and the Design of Network-based Software Architectures", doctoral dissertation, University of California, Irvine, 2000. Chapter 5 separates resources from their representations. <https://ics.uci.edu/~fielding/pubs/dissertation/top.htm>
- MDN Web Docs, "Content negotiation". <https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Content_negotiation>
- MDN Web Docs, "Vary". <https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Vary>
- Leonard Richardson and Mike Amundsen, *RESTful Web APIs*, O'Reilly Media, 2013.
- Microsoft, "Web API design best practices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- GitHub, "Getting started with the REST API", GitHub Docs. <https://docs.github.com/en/rest/using-the-rest-api/getting-started-with-the-rest-api>
- Wikipedia, "Content negotiation". <https://en.wikipedia.org/wiki/Content_negotiation>
