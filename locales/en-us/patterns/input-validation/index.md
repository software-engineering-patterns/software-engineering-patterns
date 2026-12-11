---
title: Input Validation
slug: input-validation
category: security
kind: pattern
summary: Check every piece of data that crosses a trust boundary against a strict, positive description of what is allowed, and reject anything else before your code acts on it.
aliases:
  - Allowlist Validation
  - Data Validation
tags:
  - injection
  - owasp
  - trust-boundary
  - robustness
related:
  - parse-dont-validate
  - output-encoding
  - parameterized-query
  - defense-in-depth
  - fail-safe-defaults
  - complete-mediation
  - value-object
  - invalid-message-channel
---

# Input Validation

## Summary

Input validation checks data at the point where it enters your system (an HTTP request, a message off a queue, a file upload, a webhook) against a precise description of what is acceptable: type, length, range, format, and allowed values. Anything that does not match is rejected before business logic sees it. It is an early, cheap filter that removes whole classes of bugs and attacks, but it is not a replacement for encoding output or parameterizing queries.

## Also known as

Allowlist Validation (older texts say "whitelist validation"), Data Validation, Positive Validation.

## Intent

Ensure that only well-formed, semantically plausible data enters the system, so that downstream code can rely on its shape and attackers have as little room as possible to smuggle in unexpected values.

## Problem

Imagine an order API for an online store. The endpoint accepts JSON with a SKU, a quantity, a shipping country, a coupon code, and an optional gift note. The first implementation reads `req.body` and passes the fields along.

Within a month, strange things happen. Someone posts a quantity of `-3`, and the order total goes negative, which issues a refund to a card that was never charged. Someone sends a quantity of `"10"` as a string, and the inventory service concatenates instead of adding. A 4 MB gift note fills a database column and slows the packing-slip renderer to a crawl. A request with `"isStaff": true` in the body turns out to be copied straight into the order record, giving a staff discount; this is a [mass assignment vulnerability](https://en.wikipedia.org/wiki/Mass_assignment_vulnerability). A coupon code containing a single quote breaks a hand-built SQL string.

Each bug lives in a different place, and each fix is a scattered `if` deep in the business code. Nobody can say what the API actually accepts, because the answer is "whatever happens to survive".

## Context and forces

- **Every boundary is an attack surface.** Requests, headers, cookies, query strings, files, messages, and responses from third-party APIs can all carry hostile or malformed data.
- **Business code wants to trust its inputs.** Checking types and ranges in every function makes code noisy and still misses cases.
- **Allowlists are strict; denylists leak.** Listing what is permitted is precise. Listing what is forbidden always misses an encoding, a Unicode variant, or a new attack.
- **Users make honest mistakes.** Validation must reject bad data with messages a legitimate client can act on.
- **Validity depends on meaning, not just syntax.** A quantity of 999 is a valid integer and a suspicious order. A delivery date in the past parses fine and makes no sense.
- **Data is used in many output contexts.** A string that is safe in SQL is not necessarily safe in HTML or a shell command, so validation alone cannot guarantee safety downstream.

## Solution

Define, for every input, a positive specification of what is allowed, and enforce it at the trust boundary before the data reaches business logic. Reject what does not conform; do not try to repair it.

Validation happens in two layers:

- **Syntactic validation** checks form: the right type, length limits, character sets, a format such as an ISO 8601 date, and membership in a fixed set (country codes, currency codes).
- **Semantic validation** checks meaning in context: the quantity is between 1 and the per-order limit, the start date precedes the end date, the coupon exists and has not expired, the referenced order belongs to the caller.

The participants are:

- **Trust boundary**: the place where data from a less trusted source enters, such as an HTTP handler, a message consumer, or a file importer.
- **Schema**: the declarative, positive description of acceptable input, including limits and allowed values.
- **Validator**: applies the schema, collects every violation, and either returns a typed, trusted value or a structured rejection.
- **Business logic**: receives only the validated value and never touches the raw input.

Ideally the validator does not merely say yes or no, but returns a new value with a more precise type. That idea has its own entry, [Parse, Don't Validate](../parse-dont-validate/): validation decides whether input is acceptable, and parsing hands the caller proof that it was checked.

Validation reduces risk, but it is not the primary defense against [injection](https://en.wikipedia.org/wiki/Code_injection). A legitimate surname such as O'Brien contains a quote, and a legitimate product review can contain angle brackets. Keep data safe where it is used: [Parameterized Query](../parameterized-query/) for databases and [Output Encoding](../output-encoding/) for HTML and other interpreters.

## Structure

```mermaid
flowchart LR
    Client -- raw JSON --> Handler[HTTP handler]
    Handler --> Size{Size and content type OK?}
    Size -- no --> Reject[400 or 413 with problem details]
    Size -- yes --> Syntax{Matches schema?}
    Syntax -- no --> Reject
    Syntax -- yes --> Semantic{Makes sense in context?}
    Semantic -- no --> Reject422[422 with field errors]
    Semantic -- yes --> Domain[Business logic with typed value]
```

Cheap checks run first: request size and content type, before the body is even parsed. Then the schema checks structure and drops or rejects unknown fields. Semantic checks that need a database lookup run last, on data already known to be well formed. Business logic receives a typed object and never the raw body.

## Example

This TypeScript example validates the order request from the problem without a library, so you can see the mechanics. In a real codebase you would likely use a schema library, but the shape is the same.

```typescript
type Issue = { path: string; message: string };
type Result<T> = { ok: true; value: T } | { ok: false; issues: Issue[] };

const COUNTRIES = new Set(["US", "CA", "GB", "DE", "FR", "JP", "AU"]);

export interface OrderRequest {
  readonly sku: string;
  readonly quantity: number;
  readonly shipToCountry: string;
  readonly couponCode?: string;
  readonly giftNote?: string;
}

const ALLOWED_KEYS = new Set(["sku", "quantity", "shipToCountry", "couponCode", "giftNote"]);

export function validateOrderRequest(input: unknown): Result<OrderRequest> {
  const issues: Issue[] = [];
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, issues: [{ path: "", message: "Expected a JSON object" }] };
  }
  const body = input as Record<string, unknown>;

  for (const key of Object.keys(body)) {
    if (!ALLOWED_KEYS.has(key)) issues.push({ path: key, message: "Unknown field" });
  }

  const { sku, quantity, shipToCountry, couponCode, giftNote } = body;

  if (typeof sku !== "string" || !/^[A-Z0-9]{3,12}(-[A-Z0-9]{1,6})?$/.test(sku)) {
    issues.push({ path: "sku", message: "Must be an uppercase SKU like KETTLE-01" });
  }
  if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
    issues.push({ path: "quantity", message: "Must be a whole number from 1 to 50" });
  }
  if (typeof shipToCountry !== "string" || !COUNTRIES.has(shipToCountry)) {
    issues.push({ path: "shipToCountry", message: "Unsupported country code" });
  }
  if (couponCode !== undefined && (typeof couponCode !== "string" || !/^[A-Z0-9]{4,16}$/.test(couponCode))) {
    issues.push({ path: "couponCode", message: "Must be 4 to 16 letters or digits" });
  }
  if (giftNote !== undefined) {
    if (typeof giftNote !== "string") {
      issues.push({ path: "giftNote", message: "Must be text" });
    } else {
      const normalized = giftNote.normalize("NFC");
      // Allow letters, marks, numbers, punctuation, symbols, spaces, and newlines; no control characters.
      if (normalized.length > 280 || !/^[\p{L}\p{M}\p{N}\p{P}\p{S}\p{Zs}\n]*$/u.test(normalized)) {
        issues.push({ path: "giftNote", message: "At most 280 printable characters" });
      }
    }
  }

  if (issues.length > 0) return { ok: false, issues };
  return {
    ok: true,
    value: {
      sku: sku as string,
      quantity: quantity as number,
      shipToCountry: shipToCountry as string,
      ...(couponCode !== undefined && { couponCode: couponCode as string }),
      ...(giftNote !== undefined && { giftNote: (giftNote as string).normalize("NFC") }),
    },
  };
}
```

Semantic checks need the catalog and the coupon table, so they run after the syntactic pass, on a value already known to be well formed:

```typescript
interface Catalog { find(sku: string): Promise<{ sku: string; maxPerOrder: number; shipsTo: string[] } | undefined> }
interface Coupons { find(code: string): Promise<{ code: string; expiresAt: Date } | undefined> }

async function checkSemantics(order: OrderRequest, catalog: Catalog, coupons: Coupons, now = new Date()): Promise<Issue[]> {
  const issues: Issue[] = [];
  const product = await catalog.find(order.sku);
  if (!product) issues.push({ path: "sku", message: "No such product" });
  else {
    if (order.quantity > product.maxPerOrder) issues.push({ path: "quantity", message: `Limit is ${product.maxPerOrder} per order` });
    if (!product.shipsTo.includes(order.shipToCountry)) issues.push({ path: "shipToCountry", message: "Product does not ship there" });
  }
  if (order.couponCode) {
    const coupon = await coupons.find(order.couponCode);
    if (!coupon || coupon.expiresAt <= now) issues.push({ path: "couponCode", message: "Coupon is invalid or expired" });
  }
  return issues;
}

// At the boundary: the handler is the only code that sees the raw body.
async function handleCreateOrder(rawBody: string, deps: { catalog: Catalog; coupons: Coupons; place(o: OrderRequest): Promise<string> }) {
  if (rawBody.length > 16_384) return { status: 413, body: { title: "Request body too large" } };

  let json: unknown;
  try { json = JSON.parse(rawBody); } catch { return { status: 400, body: { title: "Malformed JSON" } }; }

  const parsed = validateOrderRequest(json);
  if (!parsed.ok) return { status: 400, body: { title: "Invalid order", issues: parsed.issues } };

  const semantic = await checkSemantics(parsed.value, deps.catalog, deps.coupons);
  if (semantic.length > 0) return { status: 422, body: { title: "Order cannot be placed", issues: semantic } };

  const orderId = await deps.place(parsed.value); // typed, checked, no extra fields
  return { status: 201, body: { orderId } };
}
```

Notice what the validator does not do. It does not strip quotes from the coupon code or angle brackets from the gift note to make them "safe". The coupon pattern happens to exclude quotes because real coupon codes never contain them, which is a business rule. The gift note may contain `<3`, and that is fine: the packing-slip renderer will encode it for HTML, and the database layer will bind it as a parameter.

## When to use

- At every trust boundary: public APIs, form handlers, message consumers, file and CSV importers, webhook receivers, and command-line tools that read user files.
- On responses from third-party services, which can change shape or be compromised.
- When values feed into sensitive operations: money, quantities, file paths, redirects, and identifiers used for authorization lookups.
- When the set of valid values is known and small (enums, country codes, currencies). An allowlist is then both easy and airtight.
- When you want clear, consistent error messages for legitimate clients and a documented contract for the API.

## When to not use

- As your only defense against SQL injection, cross-site scripting, or command injection. Use [Parameterized Query](../parameterized-query/) and [Output Encoding](../output-encoding/) at the point of use.
- To "sanitize" free text by stripping or escaping characters on the way in. You will corrupt legitimate data and still miss contexts you did not anticipate.
- Deep inside the domain on values that already passed a boundary and carry a validated type. Repeating the same checks everywhere is noise; use a [Value Object](../value-object/) or a parsed type instead.
- With overly strict rules on human data. Rejecting names with apostrophes, hyphens, or non-Latin scripts, or email addresses with plus signs, turns validation into a bug.
- As a denylist of known-bad patterns. Attackers will find the encoding you did not list.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Rejects malformed and hostile data before it reaches business logic | Rules can drift from the real business rules unless kept close to them |
| Gives the API an explicit, documented contract | Overly strict rules reject legitimate users |
| Reduces attack surface for injection, overflow, and mass assignment | Gives a false sense of security if treated as the only defense |
| Downstream code is simpler because it can trust shapes and ranges | Semantic checks may need database lookups, adding latency |
| Clear errors help honest clients fix their requests | Duplicated validation in client and server can disagree |

The central tension is between strictness and tolerance. A strict validator blocks more attacks and more bugs, and also more legitimate users with unusual names, addresses, and scripts. A tolerant validator lets in more of the real world and more junk. Resolve it by being strict about structure (types, lengths, enums, unknown fields) and careful about free text, where you limit length and control characters but leave content alone, relying on context-specific defenses where the text is used.

## Implementation notes

- **Validate on the server.** Client-side checks improve the user experience and protect nothing, because an attacker can skip the client entirely.
- **Limit size first.** Cap request bodies, header sizes, array lengths, and nesting depth before parsing, or a huge payload becomes a denial-of-service attack.
- **Reject unknown fields** or drop them explicitly. Binding raw request bodies onto domain objects is how mass assignment happens; the OWASP Mass Assignment Cheat Sheet covers it.
- **Normalize before you check.** Apply [Unicode normalization](https://en.wikipedia.org/wiki/Unicode_equivalence) (NFC or NFKC) and decode percent-encoding exactly once, then validate. Checking before decoding is a classic bypass.
- **Beware regular expressions.** Anchor them with `^` and `$`, and avoid nested quantifiers that enable [regular expression denial of service](https://en.wikipedia.org/wiki/Regular_expression_denial_of_service) (ReDoS).
- **Validate file uploads by content, not name.** Check size, sniff the actual type, generate your own file names, and store uploads outside the web root.
- **Use a schema library for real systems.** JSON Schema validators such as Ajv, or TypeScript-first libraries such as Zod, give you declarative schemas, types derived from them, and consistent error reports.
- **Route bad messages somewhere visible.** In messaging systems, send invalid messages to an [Invalid Message Channel](../invalid-message-channel/) instead of dropping them or crashing the consumer.
- **Fail closed.** If a validator throws unexpectedly, reject the input; see [Fail-Safe Defaults](../fail-safe-defaults/).

## Known uses

- OpenAPI and JSON Schema describe request bodies declaratively, and many API gateways and frameworks validate requests against them automatically.
- Ajv validates JSON Schema in JavaScript; Zod, Valibot, and similar libraries do the same with TypeScript type inference.
- Jakarta Bean Validation (formerly JSR 380) adds annotation-based validation to Java objects; ASP.NET Core model validation does the same for .NET.
- Ruby on Rails strong parameters require controllers to permit attributes explicitly, a direct countermeasure to mass assignment.
- CWE-20, "Improper Input Validation", has appeared repeatedly in MITRE's annual CWE Top 25 Most Dangerous Software Weaknesses list.

## Related patterns

- [Parse, Don't Validate](../parse-dont-validate/): turns validation into parsing that returns a more precise type, so the check cannot be forgotten later.
- [Output Encoding](../output-encoding/): the complementary defense on the way out; validation narrows input, encoding neutralizes it for each output context.
- [Parameterized Query](../parameterized-query/): the real defense against SQL injection, which validation only supports.
- [Value Object](../value-object/): carries validated data through the domain so checks happen once, at construction.
- [Defense in Depth](../defense-in-depth/): validation is one layer among several, never the only one.
- [Fail-Safe Defaults](../fail-safe-defaults/): reject when in doubt, including when the validator itself fails.
- [Complete Mediation](../complete-mediation/): every input path, including internal queues and admin tools, deserves the same checks.
- [Invalid Message Channel](../invalid-message-channel/): where messaging systems put inputs that fail validation.

## References and further reading

- OWASP Cheat Sheet Series, "Input Validation Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html>
- OWASP Cheat Sheet Series, "Mass Assignment Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html>
- OWASP, "A03:2021 Injection", OWASP Top 10. <https://owasp.org/Top10/A03_2021-Injection/>
- MITRE, "CWE-20: Improper Input Validation", Common Weakness Enumeration. <https://cwe.mitre.org/data/definitions/20.html>
- Michael Howard and David LeBlanc, *Writing Secure Code*, 2nd edition, Microsoft Press, 2003. Chapter 10, "All Input Is Evil!".
- Gary McGraw, *Software Security: Building Security In*, Addison-Wesley, 2006.
- Alexis King, "Parse, don't validate", 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Wikipedia, "Data validation". <https://en.wikipedia.org/wiki/Data_validation>
