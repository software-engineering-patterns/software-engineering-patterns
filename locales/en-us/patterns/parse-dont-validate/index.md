---
title: Parse, Don't Validate
slug: parse-dont-validate
category: functional
kind: pattern
summary: Check untrusted input once at the boundary by converting it into a more precise type, so the rest of the program receives proof that the checks passed instead of rechecking.
aliases:
  - Parse at the Boundary
tags:
  - type-driven-design
  - input-handling
  - correctness
  - security
related:
  - make-illegal-states-unrepresentable
  - smart-constructor
  - branded-type
  - input-validation
  - result-type
  - parser-combinator
  - anti-corruption-layer
  - fail-fast
---

# Parse, Don't Validate

## Summary

A validator looks at input and answers yes or no, then hands the *same loosely typed value* onward. A parser looks at input and either fails or returns a *new, more precise value* whose type records what was checked. Parse, Don't Validate says: at every boundary where untrusted data enters your program, write parsers, not validators, so that downstream code can rely on types instead of on the hope that someone, somewhere, checked.

## Also known as

Parse at the boundary. The phrase "Parse, don't validate" is the title of Alexis King's 2019 essay that named the pattern.

## Intent

Make it impossible for unchecked data to reach code that assumes it was checked, by having the checking step return evidence in the type system that later code requires as input.

## Problem

An order API receives JSON from a mobile app. The handler starts with a validation function:

```typescript
function validateOrderRequest(body: any): void {
  if (!Array.isArray(body.items) || body.items.length === 0) throw new Error("items required");
  for (const item of body.items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) throw new Error("bad quantity");
  }
  if (typeof body.email !== "string" || !body.email.includes("@")) throw new Error("bad email");
}
```

After `validateOrderRequest(body)` returns, `body` is still `any`. The pricing function does `body.items[0].sku`, which the compiler happily accepts even though nothing checked `sku`. A second endpoint reuses the pricing function and forgets to call the validator. A refactor moves validation after a call that already used `body.email`. Six months later, `items` can be empty on one path, a quantity of `0` sneaks through on another, and someone adds a defensive `if (items.length === 0) return 0` deep in the pricing code, which silently prices an order at zero.

This scattering of checks throughout processing code is what the language-theoretic security (LangSec) community calls "shotgun parsing". Every check is somewhere, so no check is anywhere you can rely on.

## Context and forces

- **Input is untrusted.** Anything from the network, a file, a queue, or an environment variable can be malformed or hostile.
- **Domain code wants guarantees.** Pricing logic should be able to assume a non-empty list of positive quantities without rechecking.
- **Checks drift from uses.** When validation and use are separate, adding a new field or a new path breaks the link without any error.
- **Fail early, fail once.** Rejecting bad input before any side effect avoids half-processed requests.
- **Error reporting matters.** Clients deserve all the problems with a payload, with paths, not just the first exception.
- **TypeScript types vanish at run time.** A type annotation on `JSON.parse` output is a promise, not a check.

## Solution

Write a function for each boundary type that takes `unknown` and returns either a precise domain type or a structured error, usually as a [Result Type](../result-type/). The precise type should make the checked properties part of its shape:

- A non-empty list becomes `readonly [T, ...T[]]`, not `T[]`.
- A positive integer quantity becomes a [Branded Type](../branded-type/) `Quantity` that only the parser can create.
- An email becomes `Email`, not `string`.
- Mutually exclusive options become a union, following [Make Illegal States Unrepresentable](../make-illegal-states-unrepresentable/).

Call the parser once, at the edge: the HTTP handler, the message consumer, the configuration loader. Everything inside accepts only the parsed types. If a function needs a non-empty list, its parameter type says so, and the only way to get one is through a parser or a [Smart Constructor](../smart-constructor/).

The participants are:

- **Raw input**: `unknown` data from outside.
- **Parsers**: total functions from raw input to `Result<DomainType, ParseError[]>`, composed from smaller parsers for fields and primitives, often with [Parser Combinators](../parser-combinator/) or a schema library.
- **Domain types**: precise types whose construction is restricted to parsers.
- **Domain code**: functions that take domain types and never re-check them.

The difference from plain [Input Validation](../input-validation/) is the output. Input validation, a security control, decides whether to accept data. Parsing also decides, then *changes the type* so the decision is remembered. The two work together: the parser is where your validation rules run.

## Structure

```mermaid
flowchart LR
    RAW[unknown JSON] --> P{parsePlaceOrder}
    P -->|ok| CMD[PlaceOrder: NonEmpty of OrderLine, Email]
    P -->|error| ERR[400 with list of problems]
    CMD --> PRICE[priceOrder]
    CMD --> RESERVE[reserveStock]
    PRICE --> OUT[Order]
    RESERVE --> OUT
```

There is one gate. Data either passes through the parser and comes out with a precise type, or it is rejected with every problem listed. `priceOrder` and `reserveStock` cannot be called with raw input, because their parameter types demand the parsed form.

## Example

A small hand-written parser toolkit keeps the example self-contained. In a real project, a schema library would generate most of this.

```typescript
type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

interface ParseError { path: string; message: string }

type NonEmpty<T> = readonly [T, ...T[]];
type Sku = string & { readonly __brand: "Sku" };
type Quantity = number & { readonly __brand: "Quantity" };
type Email = string & { readonly __brand: "Email" };

interface OrderLine { readonly sku: Sku; readonly quantity: Quantity }
interface PlaceOrder {
  readonly customerEmail: Email;
  readonly lines: NonEmpty<OrderLine>;
  readonly delivery: { readonly kind: "pickup"; readonly storeId: string } | { readonly kind: "ship"; readonly postalCode: string };
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

function parseSku(x: unknown, path: string): Result<Sku, ParseError[]> {
  return typeof x === "string" && /^[A-Z0-9-]{3,32}$/.test(x)
    ? ok(x as Sku)
    : err([{ path, message: "expected an uppercase SKU of 3 to 32 characters" }]);
}

function parseQuantity(x: unknown, path: string): Result<Quantity, ParseError[]> {
  return typeof x === "number" && Number.isInteger(x) && x >= 1 && x <= 999
    ? ok(x as Quantity)
    : err([{ path, message: "expected an integer from 1 to 999" }]);
}

function parseEmail(x: unknown, path: string): Result<Email, ParseError[]> {
  return typeof x === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)
    ? ok(x.toLowerCase() as Email)
    : err([{ path, message: "expected an email address" }]);
}

function parseLine(x: unknown, path: string): Result<OrderLine, ParseError[]> {
  if (!isRecord(x)) return err([{ path, message: "expected an object" }]);
  const sku = parseSku(x.sku, `${path}.sku`);
  const quantity = parseQuantity(x.quantity, `${path}.quantity`);
  if (sku.ok && quantity.ok) return ok({ sku: sku.value, quantity: quantity.value });
  return err([...(sku.ok ? [] : sku.error), ...(quantity.ok ? [] : quantity.error)]);
}

function parseLines(x: unknown, path: string): Result<NonEmpty<OrderLine>, ParseError[]> {
  if (!Array.isArray(x)) return err([{ path, message: "expected an array" }]);
  const results = x.map((item, i) => parseLine(item, `${path}[${i}]`));
  const errors = results.flatMap((r) => (r.ok ? [] : r.error));
  if (errors.length > 0) return err(errors);
  const [first, ...rest] = results.flatMap((r) => (r.ok ? [r.value] : []));
  return first === undefined ? err([{ path, message: "expected at least one line" }]) : ok([first, ...rest]);
}

function parseDelivery(x: unknown, path: string): Result<PlaceOrder["delivery"], ParseError[]> {
  if (isRecord(x) && x.kind === "pickup" && typeof x.storeId === "string") return ok({ kind: "pickup", storeId: x.storeId });
  if (isRecord(x) && x.kind === "ship" && typeof x.postalCode === "string" && x.postalCode.trim() !== "") {
    return ok({ kind: "ship", postalCode: x.postalCode.trim() });
  }
  return err([{ path, message: 'expected { kind: "pickup", storeId } or { kind: "ship", postalCode }' }]);
}

export function parsePlaceOrder(body: unknown): Result<PlaceOrder, ParseError[]> {
  if (!isRecord(body)) return err([{ path: "$", message: "expected a JSON object" }]);
  const email = parseEmail(body.customerEmail, "$.customerEmail");
  const lines = parseLines(body.lines, "$.lines");
  const delivery = parseDelivery(body.delivery, "$.delivery");
  if (email.ok && lines.ok && delivery.ok) {
    return ok({ customerEmail: email.value, lines: lines.value, delivery: delivery.value });
  }
  return err([email, lines, delivery].flatMap((r) => (r.ok ? [] : r.error)));
}
```

Domain code takes the parsed types and trusts them. Look at what `priceOrder` no longer has to do: no empty check, no quantity check, no `any`.

```typescript
declare function unitPriceCents(sku: Sku): number;

function priceOrder(order: PlaceOrder): number {
  const subtotal = order.lines.reduce((sum, line) => sum + unitPriceCents(line.sku) * line.quantity, 0);
  const shipping = order.delivery.kind === "ship" ? 599 : 0;
  return subtotal + shipping;
}

function largestLine(lines: NonEmpty<OrderLine>): OrderLine {
  // No "if empty" branch needed: the type guarantees lines[0] exists.
  return lines.reduce((best, line) => (line.quantity > best.quantity ? line : best), lines[0]);
}

// The HTTP handler is the only place raw input appears.
async function handlePlaceOrder(request: Request): Promise<Response> {
  const parsed = parsePlaceOrder(await request.json().catch(() => null));
  if (!parsed.ok) {
    return Response.json({ errors: parsed.error }, { status: 400 });
  }
  const order = parsed.value;
  return Response.json({ totalCents: priceOrder(order), biggestItem: largestLine(order.lines).sku });
}
```

A request with an empty `lines` array and a quantity of zero gets a single 400 response listing both problems with their paths. A request that passes is handed to code whose types prove it is well formed.

## When to use

- Data crosses a trust boundary: HTTP bodies, query strings, message payloads, files, environment variables, database rows written by other systems.
- Several functions downstream would otherwise re-check the same conditions, or worse, assume someone else did.
- You have invariants that types can carry: non-emptiness, ranges, formats, mutually exclusive options.
- Configuration loading: parse `process.env` into a typed config object at startup and fail fast if anything is missing, instead of reading strings ad hoc throughout the code.
- You want error responses that list all problems with their locations.

## When to not use

- The check depends on mutable external state that can change after parsing, such as "the coupon code exists and is unused". Parse the *format* at the boundary, but check *availability* at the point of use, inside the transaction.
- The data is opaque to you, such as a blob you store and return unchanged. Check size limits and move on.
- Internal calls between modules that already exchange precise types. Parsing again adds cost and no safety.
- The type system cannot carry the property usefully and a branded type would be noise, for example a free-text comment whose only rule is a maximum length. A plain check is fine.
- Hot paths where input is already trusted and allocating new objects per message is too expensive. Measure first; usually it is not.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Checks happen once, at a known place, before any side effect | Requires precise types, brands, and parser code for each boundary type |
| Downstream code cannot receive unchecked data, by construction | Brands need casts inside parsers, which must be kept honest by review |
| No defensive checks scattered through domain code | Parsing allocates new values; usually negligible, occasionally measurable |
| Errors can be collected and reported with paths | Over-precise types can make simple tests verbose to set up |
| Closes the "forgot to validate on this path" class of security bugs | Only checks what can be known at parse time; time-of-check versus time-of-use still applies to external state |

The central tension is between precision and convenience. A parser that returns `PlaceOrder` instead of `void` forces you to name and define the precise types, which is more code on day one. In exchange, the type system carries the guarantee everywhere afterward, which is exactly where validators fail: not at the check, but at the distance between the check and the use.

## Implementation notes

- **Accept `unknown`, never `any`.** `unknown` forces you to narrow before use; `any` lets unchecked access through silently.
- **Use a schema library at scale.** Zod, Valibot, io-ts, and Effect Schema let you declare a schema once and derive both the parser and the TypeScript type. Make sure the library's output type is the precise one, including brands.
- **Accumulate errors** rather than throwing on the first, so clients can fix everything in one round trip. An [Applicative Functor](../applicative-functor/) is the general shape for this.
- **Normalize while parsing.** Lowercasing emails or trimming whitespace belongs in the parser, so every downstream value is canonical.
- **Keep brand casts inside parsers and smart constructors.** A lint rule that flags `as Sku` outside those modules keeps the guarantee honest.
- **Parse outputs too.** Responses from third-party APIs are input to you. Parsing them at an [Anti-Corruption Layer](../anti-corruption-layer/) catches upstream contract changes at the edge.
- **Fail before side effects.** Parse the entire request before reserving stock or charging cards, in the spirit of [Fail Fast](../fail-fast/).

## Known uses

- Haskell's `aeson` library decodes JSON into typed values through `FromJSON` instances, the everyday form of the approach in the language Alexis King's essay uses.
- Zod, Valibot, and Effect Schema are widely used TypeScript libraries whose `parse` functions return typed values or structured errors.
- Elm's JSON decoders are the only way to bring JSON into an Elm program, so all external data is parsed at the boundary by design.
- Rust's `serde` derives deserializers that produce fully typed structs or fail, and the `TryFrom` trait is the idiomatic way to write parsers for newtypes.

## Related patterns

- [Make Illegal States Unrepresentable](../make-illegal-states-unrepresentable/): defines the precise types; this pattern is how raw data is turned into them.
- [Smart Constructor](../smart-constructor/): a parser for a single value type; parsers for larger structures are built from them.
- [Branded Type](../branded-type/): the TypeScript technique that lets the type remember a check.
- [Input Validation](../input-validation/): the security control; a parser is a validator that also returns evidence.
- [Result Type](../result-type/): the usual return type of a parser.
- [Parser Combinator](../parser-combinator/): a way to build large parsers from small ones.
- [Anti-Corruption Layer](../anti-corruption-layer/): parses and translates another system's model at the boundary.
- [Fail Fast](../fail-fast/): reject bad input as early as possible.

## References and further reading

- Alexis King, "Parse, don't validate", 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Len Sassaman, Meredith L. Patterson, Sergey Bratus, and Anna Shubina, "The Halting Problems of Network Stack Insecurity", *;login:* 36(6), USENIX, 2011. The LangSec paper on recognizing input fully before processing it.
- LangSec: Language-theoretic Security, project site. <https://langsec.org/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Yaron Minsky, "Effective ML Revisited", Jane Street Tech Blog, 2011. <https://blog.janestreet.com/effective-ml-revisited/>
- Zod documentation. <https://zod.dev/>
- TypeScript Handbook, "Narrowing". <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, "Parsing". <https://en.wikipedia.org/wiki/Parsing>
