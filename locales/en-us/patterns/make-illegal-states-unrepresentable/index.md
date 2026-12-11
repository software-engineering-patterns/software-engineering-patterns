---
title: Make Illegal States Unrepresentable
slug: make-illegal-states-unrepresentable
category: functional
kind: pattern
summary: Shape your types so that combinations of data that would be invalid in the domain cannot be constructed at all, and the compiler rejects them.
aliases:
  - Make Impossible States Impossible
tags:
  - type-driven-design
  - domain-modeling
  - algebraic-data-types
  - correctness
related:
  - algebraic-data-type
  - parse-dont-validate
  - typestate
  - smart-constructor
  - branded-type
  - option-type
  - primitive-obsession
  - value-object
---

# Make Illegal States Unrepresentable

## Summary

Design data types so that every value the type permits is a valid state of the domain. Instead of one record with many optional fields and a status string, plus rules in comments about which fields go with which status, use a [tagged union](https://en.wikipedia.org/wiki/Tagged_union) whose variants carry exactly the fields that make sense together. Bugs that would have been run-time checks, or silent corruption, become compile errors.

## Also known as

Make impossible states impossible, the title of Richard Feldman's 2016 elm-conf talk on the same idea in Elm.

## Intent

Move domain invariants from scattered run-time checks and developer memory into the structure of the types, so that invalid combinations cannot be built, and code that handles a value is forced to deal with every valid case.

## Problem

An order-fulfillment service models a shipment like this:

```typescript
interface Shipment {
  orderId: string;
  status: string;           // "pending" | "shipped" | "delivered" | "canceled", hopefully
  carrier?: string;         // set when shipped
  trackingNumber?: string;  // set when shipped
  shippedAt?: Date;
  deliveredAt?: Date;       // set when delivered
  cancelReason?: string;    // set when canceled
}
```

This type allows 32 combinations of present and absent optional fields (five fields, each there or not) times any string for `status`. The domain allows four. Every other combination is a bug waiting for an author: a "delivered" shipment with no tracking number, a "canceled" one with a `deliveredAt`, a typo like `"cancelled"` that no `switch` matches. Each consumer writes defensive code (`shipment.trackingNumber ?? "unknown"`), and each defensive branch is a place where the bug is hidden rather than fixed.

Yaron Minsky described the same problem in OCaml at Jane Street: a connection record with optional fields for "when connected", "when disconnected", and "last ping", where the type permitted nonsense such as a disconnected connection with a ping in flight.

## Context and forces

- **Invariants live somewhere.** If not in types, they live in validation code, comments, and tribal knowledge, all of which drift.
- **Consumers outnumber producers.** One place creates a shipment; dozens read it. Every reader pays for every illegal state the type allows.
- **The compiler is a free, tireless reviewer.** It checks every call site on every build, which tests cannot.
- **Storage and wire formats are flat.** Databases and JSON favor wide records with nullable columns, so precise types need a translation at the edges.
- **Some invariants are too rich for the type system.** "Delivery date is after ship date" is awkward to express in most languages' types.
- **Precision costs ceremony.** More types and more pattern matching can feel heavy for simple data.

## Solution

Model the domain with [algebraic data types](../algebraic-data-type/): products ("and") for data that always goes together, and sums ("or") for alternatives. Then remove every representable state that the domain forbids. Practical moves:

- **Replace a status string plus optional fields with a discriminated union.** Each variant holds only the fields valid in that state, and they are required, not optional.
- **Replace pairs of booleans with an enumeration.** `isLoading` and `hasError` allow "loading with an error"; a `status: "idle" | "loading" | "failed" | "loaded"` does not.
- **Encode "at least one" structurally.** "A customer needs an email or a postal address or both" becomes a union of three cases, not two optional fields.
- **Encode non-emptiness.** `readonly [T, ...T[]]` cannot be empty.
- **Wrap constrained primitives.** A quantity that must be a positive integer becomes a [Branded Type](../branded-type/) produced only by a [Smart Constructor](../smart-constructor/).
- **Exhaustively match.** Make the compiler complain when a new variant is added and a `switch` does not handle it.

The participants are the domain types themselves, the constructors (or parsing functions) that produce them from raw input, and the consumers that pattern-match on them.

This pattern is about the *shape of data at rest*. Its siblings cover the other angles: [Parse, Don't Validate](../parse-dont-validate/) is about the boundary where raw input becomes these precise types, and [Typestate](../typestate/) is about restricting which *operations* can be called in which state.

## Structure

```mermaid
classDiagram
    class Shipment {
        <<union>>
    }
    class Pending {
        status = pending
        orderId
    }
    class Shipped {
        status = shipped
        orderId
        carrier
        trackingNumber
        shippedAt
    }
    class Delivered {
        status = delivered
        orderId
        carrier
        trackingNumber
        shippedAt
        deliveredAt
    }
    class Canceled {
        status = canceled
        orderId
        reason
    }
    Shipment <|-- Pending
    Shipment <|-- Shipped
    Shipment <|-- Delivered
    Shipment <|-- Canceled
```

A `Shipment` is exactly one of four variants, distinguished by the literal `status` field. A `Delivered` shipment always has a tracking number and a delivery date; a `Canceled` one never has either. TypeScript narrows the type when you check `status`, so inside each branch only the fields of that variant are available.

## Example

First the shipment, rewritten as a discriminated union, with transitions that can only produce legal states.

```typescript
type OrderId = string & { readonly __brand: "OrderId" };

interface Tracking {
  readonly carrier: "UPS" | "FedEx" | "DHL" | "USPS";
  readonly trackingNumber: string;
  readonly shippedAt: Date;
}

type Shipment =
  | { readonly status: "pending"; readonly orderId: OrderId }
  | { readonly status: "shipped"; readonly orderId: OrderId; readonly tracking: Tracking }
  | { readonly status: "delivered"; readonly orderId: OrderId; readonly tracking: Tracking; readonly deliveredAt: Date }
  | { readonly status: "canceled"; readonly orderId: OrderId; readonly reason: string };

type Pending = Extract<Shipment, { status: "pending" }>;
type Shipped = Extract<Shipment, { status: "shipped" }>;

function ship(s: Pending, tracking: Tracking): Shipped {
  return { status: "shipped", orderId: s.orderId, tracking };
}

function deliver(s: Shipped, deliveredAt: Date): Shipment {
  return { status: "delivered", orderId: s.orderId, tracking: s.tracking, deliveredAt };
}

function cancel(s: Pending, reason: string): Shipment {
  return { status: "canceled", orderId: s.orderId, reason };
}

function assertNever(x: never): never {
  throw new Error(`unhandled variant: ${JSON.stringify(x)}`);
}

function customerMessage(s: Shipment): string {
  switch (s.status) {
    case "pending":
      return "We are preparing your order.";
    case "shipped":
      return `On its way with ${s.tracking.carrier}, tracking ${s.tracking.trackingNumber}.`;
    case "delivered":
      return `Delivered on ${s.deliveredAt.toDateString()}.`;
    case "canceled":
      return `Canceled: ${s.reason}.`;
    default:
      return assertNever(s); // adding a "returned" variant makes this line a compile error
  }
}
```

Notice what is now impossible. You cannot write `{ status: "delivered", orderId }` without tracking and a date; the compiler rejects it. You cannot call `deliver` on a pending shipment, because it takes `Shipped`. And no code needs `trackingNumber ?? "unknown"`.

Next, the classic contact-information case from Scott Wlaschin's *Designing with types* series: a customer must be reachable by email, by post, or both.

```typescript
interface EmailContact { readonly email: string; readonly verified: boolean }
interface PostalContact { readonly street: string; readonly city: string; readonly postalCode: string; readonly country: string }

// Before: { email?: EmailContact; postal?: PostalContact } allows neither.
type ContactInfo =
  | { readonly kind: "emailOnly"; readonly email: EmailContact }
  | { readonly kind: "postalOnly"; readonly postal: PostalContact }
  | { readonly kind: "both"; readonly email: EmailContact; readonly postal: PostalContact };

function sendOrderConfirmation(contact: ContactInfo, orderSummary: string): string[] {
  switch (contact.kind) {
    case "emailOnly":
      return [`email ${contact.email.email}: ${orderSummary}`];
    case "postalOnly":
      return [`print letter to ${contact.postal.city}`];
    case "both":
      return contact.email.verified
        ? [`email ${contact.email.email}: ${orderSummary}`]
        : [`print letter to ${contact.postal.city}`];
  }
}

// Usage
const shipment: Shipment = ship({ status: "pending", orderId: "ord_1001" as OrderId }, {
  carrier: "UPS",
  trackingNumber: "1Z999AA10123456784",
  shippedAt: new Date("2026-05-02T14:30:00Z"),
});
console.log(customerMessage(shipment));
console.log(sendOrderConfirmation({ kind: "postalOnly", postal: { street: "1 Main St", city: "Springfield", postalCode: "62701", country: "US" } }, "Order ord_1001"));
```

The `orderId` cast in the usage stands in for a smart constructor, which is where raw strings from the outside world would be checked once and branded.

## When to use

- A record has a status or type field plus optional fields whose presence depends on it.
- You see two or more booleans that cannot all be true at once (`isDraft`, `isPublished`, `isArchived`).
- Consumers are full of defensive checks, non-null assertions (`!`), or "this should never happen" errors.
- The domain has states with genuinely different data, such as payments (authorized, captured, refunded), shipments, and remote data in UI code (not asked, loading, failed, loaded).
- You are adding a new state and want the compiler to list every place that must handle it.
- The data is central to the domain and read from many places, so its precision pays off widely.

## When to not use

- The data is a pass-through you do not interpret, such as a proxy forwarding JSON. Precise types would be decoration.
- The invariant cannot be expressed reasonably in your type system (cross-field arithmetic, uniqueness across a collection). Enforce it in a [Smart Constructor](../smart-constructor/) or [Design by Contract](../design-by-contract/) check instead of contorting types.
- The model is still being discovered in a prototype and the states change daily. Tighten types once the shape stabilizes.
- The cost of a type error is borne at the boundary anyway, for example a reporting query whose rows you only display. Keep them flat.
- You would need dozens of near-identical variants. That is a sign the model needs a different decomposition, not more cases.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Whole classes of bugs become compile errors | More types and more pattern matching to write |
| Consumers drop defensive checks and non-null assertions | Requires mapping to and from flat database rows and JSON at the edges |
| Exhaustive matching flags every place a new state must be handled | Some invariants do not fit the type system and still need run-time checks |
| Types document the domain precisely for new readers | Overly clever types can be harder to read than a comment |
| Refactoring is safer because the compiler tracks every use | Changing a variant's shape ripples through every consumer (by design, but still work) |

The central tension is between precision and friction. Every illegal state you remove from the type is one less thing to test and one less defensive branch, but every new type is something to name, map, and maintain. Spend precision where data is read often and states differ meaningfully; tolerate looseness at the edges, where data is just passing through, as long as you convert it to precise types before your domain logic touches it.

## Implementation notes

- **Use literal discriminants.** TypeScript narrows unions on a common literal field (`status`, `kind`, `type`). Avoid discriminating on `typeof` or field presence.
- **Turn on strict mode.** `strictNullChecks` is what makes optional fields honest. Add `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` for further precision.
- **Check exhaustiveness.** The `assertNever` helper, or a `satisfies never` check, makes a missing case a compile error.
- **Translate at the boundary.** Convert database rows and JSON into the precise types once, with a parser (see [Parse, Don't Validate](../parse-dont-validate/)), and convert back when writing.
- **Avoid "shared" optional fields between variants.** If two variants share data, put it in a nested object (like `tracking`) that both require.
- **Replace primitives.** `string` for every identifier is [Primitive Obsession](../primitive-obsession/); brands or [Value Objects](../value-object/) stop you passing an `OrderId` where a `CustomerId` belongs.
- **Use `Option` instead of `null` deliberately.** When absence is a legal state, an [Option Type](../option-type/) or a union variant makes that explicit.

## Known uses

- Jane Street's OCaml code base, as described by Yaron Minsky in "Effective ML" and "OCaml for the Masses", applies this as a core design principle.
- Elm applications routinely model remote data as `NotAsked | Loading | Failure | Success` (the `RemoteData` package) instead of a set of booleans.
- Rust's standard library uses `Option` and `Result` so that "no value" and "error" are states the type checker tracks.
- F# domain models in Scott Wlaschin's *Domain Modeling Made Functional* encode order workflows (unvalidated, validated, priced) as distinct types.

## Related patterns

- [Algebraic Data Type](../algebraic-data-type/): the tool used to shape the states.
- [Parse, Don't Validate](../parse-dont-validate/): how raw input is turned into these precise types at the boundary.
- [Typestate](../typestate/): extends the idea from data to operations, so a method is only callable in a valid state.
- [Smart Constructor](../smart-constructor/): enforces invariants the type system cannot express by controlling construction.
- [Branded Type](../branded-type/): distinguishes constrained primitives from raw ones.
- [Option Type](../option-type/): makes absence explicit rather than relying on `null`.
- [Primitive Obsession](../primitive-obsession/): the smell this pattern cures.
- [Value Object](../value-object/): the object-oriented counterpart for small, self-validating domain values.

## References and further reading

- Yaron Minsky, "Effective ML Revisited", Jane Street Tech Blog, 2011. Recaps the 2010 "Effective ML" talk where the phrase was popularized. <https://blog.janestreet.com/effective-ml-revisited/>
- Yaron Minsky, "OCaml for the Masses", *ACM Queue* 9(9), 2011, and *Communications of the ACM* 54(11), 2011.
- Scott Wlaschin, "Designing with types: Making illegal states unrepresentable", F# for Fun and Profit, 2013. <https://fsharpforfunandprofit.com/posts/designing-with-types-making-illegal-states-unrepresentable/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Richard Feldman, "Making Impossible States Impossible", talk at elm-conf, 2016.
- Alexis King, "Parse, don't validate", 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- TypeScript Handbook, "Narrowing" (discriminated unions and exhaustiveness checking). <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, "Algebraic data type". <https://en.wikipedia.org/wiki/Algebraic_data_type>
- Wikipedia, "Tagged union". <https://en.wikipedia.org/wiki/Tagged_union>
