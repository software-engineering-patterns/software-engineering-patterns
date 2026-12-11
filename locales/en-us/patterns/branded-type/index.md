---
title: Branded Type
slug: branded-type
category: functional
kind: pattern
summary: Attach a compile-time-only tag to a primitive or structural type so values that share a representation, such as two kinds of string ID, cannot be mixed up.
aliases:
  - Opaque Type
  - Tagged Type
  - Nominal Type Emulation
tags:
  - type-safety
  - typescript
  - domain-modeling
  - nominal-typing
related:
  - smart-constructor
  - parse-dont-validate
  - value-object
  - primitive-obsession
  - make-illegal-states-unrepresentable
  - stringly-typed
  - typestate
  - algebraic-data-type
---

# Branded Type

## Summary

A branded type is an ordinary type, usually a `string` or `number`, intersected with a phantom tag that exists only for the type checker. `CustomerId` and `OrderId` are both strings at run time, but the compiler refuses to accept one where the other is expected. You get the safety of distinct types at zero runtime cost, and you pair the brand with a [Smart Constructor](../smart-constructor/) so the only way to obtain a branded value is through a check.

## Also known as

Opaque Type, Tagged Type, and Nominal Type Emulation. Haskell, Rust, and Scala programmers know the same idea as a newtype; Flow calls it an opaque type alias; Kotlin offers value classes.

## Intent

Give values that share a representation but differ in meaning their own types, so that the compiler catches mix-ups between them, without paying for wrapper objects at run time.

## Problem

Consider a refund service. Its core function looks reasonable:

```typescript
function issueRefund(customerId: string, orderId: string, amount: number): Promise<void> {
  // ...
}
```

Three months later, someone writes `issueRefund(order.id, order.customerId, order.totalCents)`. The arguments are swapped. Both IDs are UUID strings, so the database lookup simply finds nothing, the code takes a "customer not found" path, and the customer gets an email saying their refund failed. Nobody notices for a week. In another corner of the codebase, `amount` is passed in dollars (`49.99`) to a function that expects cents, and a customer is refunded 50 cents instead of $49.99.

The type checker was no help in either case. TypeScript has a [structural type system](https://en.wikipedia.org/wiki/Structural_type_system): two types are compatible when their shapes match, and every `string` has the same shape as every other `string`. A type alias such as `type OrderId = string` is only a nickname. It documents intent but does not enforce it, because `OrderId` and `CustomerId` remain the same type. This is [Primitive Obsession](../primitive-obsession/) in its most dangerous form: the meaning lives in parameter names, and parameter names do not survive a swapped argument.

The famous expensive version of this bug is the [Mars Climate Orbiter](https://en.wikipedia.org/wiki/Mars_Climate_Orbiter), lost in 1999 because one piece of software produced values in pound-force seconds and another consumed them as newton-seconds. Both were numbers.

## Context and forces

- **Representation and meaning differ.** An order ID, a customer ID, and an email address are all strings, but you can do very different things with each.
- **Wrapper objects cost something.** Wrapping every ID in a class allocates objects, complicates JSON serialization, breaks `===` comparisons, and makes map keys awkward.
- **The language is structural.** TypeScript has no built-in `newtype` keyword, so distinct types must be simulated.
- **Validation should happen once.** If a value has already been checked (a well-formed email, a non-negative amount), you want the type to remember that so downstream code does not check again.
- **Interoperability matters.** Branded values must still flow into libraries and APIs that expect plain strings and numbers.
- **Casts are an escape hatch.** Anything enforced only by the type checker can be bypassed with `as`, so the discipline must be easy to follow and easy to audit.

## Solution

Intersect the base type with an object type that carries a unique, phantom property. Nobody ever reads or writes that property at run time; it exists only so the compiler can tell types apart. Because a plain `string` lacks the property, it is not assignable to the branded type. Because the branded type is still a `string` underneath, it remains assignable to `string` and works with every string function.

Then make construction explicit. Provide one function per brand that checks its input and returns the branded type, and treat that function as the only legitimate place where a type assertion (`as`) is allowed. Code that receives a `CustomerId` can trust that it went through the check.

The participants are:

- **Brand utility**: a generic helper type, for example `Brand<T, Name>`, that intersects `T` with the phantom tag.
- **Branded types**: the domain types, such as `CustomerId`, `OrderId`, `Cents`, or `EmailAddress`.
- **Constructors**: functions that validate raw input and return a branded value. When they can fail they are [Smart Constructors](../smart-constructor/).
- **Consumers**: functions whose signatures demand branded types and therefore cannot be called with unchecked or mismatched values.

Using a `unique symbol` for the tag key keeps the property impossible to write by accident, and modeling the tag as a set of names lets one value carry several brands (an `EmailAddress` that is also `Verified`).

## Structure

```mermaid
flowchart LR
    Raw["raw string from HTTP, DB, or CLI"] --> Ctor["parseCustomerId()"]
    Ctor -->|"valid: cast once"| Branded["CustomerId (string & brand)"]
    Ctor -->|invalid| Err["error or Result.failure"]
    Branded --> Consumer["issueRefund(customerId: CustomerId, ...)"]
    Branded -.->|"widens freely"| Str["string APIs: logging, SQL params, JSON"]
    Raw -. "rejected by compiler" .-> Consumer
```

Raw data enters at the edge as plain strings and numbers. The constructor is the gate: it checks the input and, only on success, asserts the branded type. Consumers declare branded parameters, so the compiler rejects any attempt to pass raw or differently branded values. Branded values widen to their base type without ceremony, which keeps them compatible with logging, database drivers, and serializers.

## Example

The brand utility and the domain types:

```typescript
declare const brand: unique symbol;

// The tag is a set of names, so brands can be stacked.
export type Brand<T, Name extends string> = T & { readonly [brand]: { readonly [K in Name]: true } };

export type CustomerId = Brand<string, "CustomerId">;
export type OrderId = Brand<string, "OrderId">;
export type Cents = Brand<number, "Cents">;
export type EmailAddress = Brand<string, "EmailAddress">;
export type VerifiedEmail = Brand<EmailAddress, "Verified">;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseCustomerId(raw: string): CustomerId {
  if (!UUID.test(raw)) throw new TypeError(`Invalid customer id: ${raw}`);
  return raw.toLowerCase() as CustomerId;
}

export function parseOrderId(raw: string): OrderId {
  if (!UUID.test(raw)) throw new TypeError(`Invalid order id: ${raw}`);
  return raw.toLowerCase() as OrderId;
}

export function toCents(amount: number): Cents {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new RangeError(`Amount must be a non-negative whole number of cents, got ${amount}`);
  }
  return amount as Cents;
}

export const dollarsToCents = (dollars: number): Cents => toCents(Math.round(dollars * 100));

export const addCents = (a: Cents, b: Cents): Cents => (a + b) as Cents;

export function parseEmail(raw: string): EmailAddress {
  const trimmed = raw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) throw new TypeError(`Invalid email: ${raw}`);
  return trimmed as EmailAddress;
}

// Only the verification flow can produce this brand.
export function markVerified(email: EmailAddress, tokenMatched: boolean): VerifiedEmail | undefined {
  return tokenMatched ? (email as VerifiedEmail) : undefined;
}
```

The refund service now states what it needs, and the compiler holds callers to it:

```typescript
interface Order {
  id: OrderId;
  customerId: CustomerId;
  totalCents: Cents;
  refundedCents: Cents;
}

declare function loadOrder(id: OrderId): Promise<Order>;
declare function sendReceipt(to: VerifiedEmail, body: string): Promise<void>;

export async function issueRefund(customerId: CustomerId, orderId: OrderId, amount: Cents): Promise<Cents> {
  const order = await loadOrder(orderId);
  if (order.customerId !== customerId) throw new Error("Order does not belong to customer");
  const refunded = addCents(order.refundedCents, amount);
  if (refunded > order.totalCents) throw new RangeError("Refund exceeds order total");
  return refunded;
}

// At the HTTP edge, raw input is parsed exactly once.
export async function handleRefundRequest(body: { customerId: string; orderId: string; amount: number }) {
  const customerId = parseCustomerId(body.customerId);
  const orderId = parseOrderId(body.orderId);
  const amount = dollarsToCents(body.amount);

  await issueRefund(customerId, orderId, amount); // compiles

  // @ts-expect-error: OrderId is not assignable to CustomerId
  await issueRefund(orderId, customerId, amount);

  // @ts-expect-error: a raw number is not Cents
  await issueRefund(customerId, orderId, 49.99);

  console.log(`refund for order ${orderId}`); // branded values widen to string freely
}

const email = parseEmail("Ada@Example.com");
// @ts-expect-error: an unverified address cannot receive receipts
await sendReceipt(email, "Your refund is on its way");
```

Notice what did not change: `orderId` is still a string at run time, so it works in template literals, as a `Map` key, in SQL parameters, and in `JSON.stringify` output. The cost of the pattern is entirely in the type checker.

## When to use

- Several identifiers share a representation (UUIDs, numeric database keys, slugs) and passing the wrong one would be a silent, data-corrupting bug.
- Quantities have units or scales that must not mix: cents versus dollars, milliseconds versus seconds, meters versus feet.
- A value has been validated or normalized (a trimmed, lowercased email; a sanitized HTML fragment; an absolute file path) and you want downstream code to rely on that without rechecking.
- You need distinct types in TypeScript or another structurally typed language, and wrapper classes would get in the way of serialization, equality, or performance.
- You are building on a schema library such as Zod or Effect Schema, which can produce branded types directly from parsing.

## When to not use

- The value needs behavior and several fields (a money amount with a currency, a date range). Use a [Value Object](../value-object/) class or record; a brand on a primitive cannot carry methods.
- Your language already has real nominal types or newtypes (Haskell, Rust, Kotlin, F#). Use the native feature instead of an emulation.
- The distinction is not worth enforcing. Branding every string in a small script adds friction and casts without catching real bugs.
- You cannot control construction. If values arrive through dozens of unchecked `as` casts, the brand gives false confidence; fix the boundary first.
- You need the distinction at run time, for example to dispatch on the kind of ID in a log processor. Brands vanish after compilation; use a tagged [Algebraic Data Type](../algebraic-data-type/) or a prefixed string format instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Catches swapped arguments and unit mix-ups at compile time | Only as strong as the discipline around `as`; a stray cast forges a brand |
| Zero runtime cost: values stay primitives | Brands disappear at run time, so deserialized data must be re-parsed |
| Values remain compatible with string and number APIs | Error messages for branded types can be long and confusing to newcomers |
| Records validation in the type, so checks are not repeated | Arithmetic and string operations return the base type, requiring re-branding |
| Signatures become self-documenting | Another concept for the team to learn, with several competing encodings |

The central tension is between safety and friction. Every brand creates a boundary that raw data must cross through a constructor, which is exactly the point. It also means more ceremony at every edge: HTTP handlers, database mappers, test fixtures. Brand the types where a mix-up would cost real money or data (identifiers, money, units, security-sensitive strings), and leave incidental strings alone. Keep the casts in one module per brand so that a code search for `as CustomerId` returns a handful of lines you can audit.

## Implementation notes

- **Pick one encoding and stick to it.** Common variants include `string & { __brand: "X" }`, `string & { readonly [brand]: "X" }`, and the stackable set form used above. The `unique symbol` key avoids collisions with real properties and stops anyone from writing an object literal that satisfies the brand. Note that two brands using a single literal-typed key would intersect to an impossible type, which is why the example uses a set of names.
- **Brand at the boundary, not inside.** Parse raw input in HTTP handlers, queue consumers, and repository mappers. Inside the domain, functions should accept branded types and never cast.
- **Re-brand after operations.** `a + b` on two `Cents` values yields a `number`. Provide small helpers such as `addCents` so arithmetic stays in the branded world.
- **Mind serialization.** `JSON.parse` gives back plain strings. Schema libraries help here: Zod's `.brand()` and Effect's `Brand` module validate and brand in one step.
- **Test fixtures.** Provide test helpers (`aCustomerId()`) that go through the real constructor, instead of sprinkling `as CustomerId` across test files.
- **Lint the escape hatch.** A lint rule or code review checklist that flags `as <BrandedType>` outside constructor modules keeps the guarantee honest.

## Known uses

- Zod provides `.brand<"Name">()` on schemas, so a successful parse returns a branded type.
- Effect (the TypeScript library) includes a `Brand` module with nominal and refined brands, documented in its "Branded Types" guide.
- io-ts supports branded codecs that combine a runtime check with a branded static type.
- Haskell's `newtype` declaration, Rust's tuple-struct newtype idiom, Kotlin's value classes, and F# single-case unions provide the same guarantee natively, usually with no runtime cost.
- Flow's opaque type aliases hide the underlying type outside the defining module, a language-level version of the same idea.

## Related patterns

- [Smart Constructor](../smart-constructor/): the gate that creates branded values; the brand makes the type distinct, the smart constructor makes it trustworthy.
- [Parse, Don't Validate](../parse-dont-validate/): the principle behind branding validated data, turning a check into a type that downstream code can rely on.
- [Value Object](../value-object/): the heavier alternative when the concept needs behavior, multiple fields, or runtime identity of kind.
- [Primitive Obsession](../primitive-obsession/): the smell that branded types remove cheaply.
- [Stringly Typed](../stringly-typed/): a close cousin smell; brands give meaning to strings that must stay strings.
- [Make Illegal States Unrepresentable](../make-illegal-states-unrepresentable/): brands are one of the lightest tools for this principle.
- [Typestate](../typestate/): uses phantom tags in a similar way to track an object's state, such as verified versus unverified.
- [Algebraic Data Type](../algebraic-data-type/): the right choice when the distinction must survive to run time.

## References and further reading

- Wikipedia, "Newtype". <https://en.wikipedia.org/wiki/Newtype>
- Wikipedia, "Nominal type system". <https://en.wikipedia.org/wiki/Nominal_type_system>
- TypeScript Handbook, "Type Compatibility". Explains the structural typing that makes brands necessary. <https://www.typescriptlang.org/docs/handbook/type-compatibility.html>
- HaskellWiki, "Newtype". <https://wiki.haskell.org/Newtype>
- Alexis King, "Parse, don't validate", 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. Chapters on simple types and constrained values. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Zod documentation, "Defining schemas", section on branded types. <https://zod.dev/api>
- Effect documentation, "Branded Types". <https://effect.website/docs/code-style/branded-types/>
