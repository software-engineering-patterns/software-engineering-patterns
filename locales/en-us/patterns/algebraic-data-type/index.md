---
title: Algebraic Data Type
slug: algebraic-data-type
category: functional
kind: pattern
summary: Build data types by combining fields ("and", a product) and alternatives ("or", a sum), so each value is exactly one known case and the compiler can check that every case is handled.
aliases:
  - ADT
  - Sum and product types
  - Tagged union
  - Discriminated union
tags:
  - type-design
  - domain-modeling
  - pattern-matching
  - functional-programming
related:
  - make-illegal-states-unrepresentable
  - option-type
  - result-type
  - visitor
  - finite-state-machine
  - fold
  - lens
  - state
---

# Algebraic Data Type

## Summary

An [algebraic data type](https://en.wikipedia.org/wiki/Algebraic_data_type) (ADT) is a type built from two operations: products, which group several values together (a record with this field *and* that field), and sums, which offer a choice between alternatives (this case *or* that case). Paired with [pattern matching](https://en.wikipedia.org/wiki/Pattern_matching), sums let the compiler prove that your code handles every case. In TypeScript, the everyday form is the discriminated union.

## Also known as

ADT (not to be confused with *abstract* data type, which is about hiding representation). The sum half is also called a [tagged union](https://en.wikipedia.org/wiki/Tagged_union), variant, discriminated union, choice type, or sealed hierarchy.

## Intent

Model data as the exact set of shapes it can take, with each shape carrying only the fields that make sense for it, so that impossible combinations cannot be constructed and every consumer is forced to consider every shape.

## Problem

A logistics service tracks shipments. The first version used one interface with optional fields for everything:

```text
status: "pending" | "dispatched" | "delivered" | "returned"
carrier?: string; trackingNumber?: string; dispatchedAt?: Date
deliveredAt?: Date; signedBy?: string; returnReason?: string
```

Within a year the data contained shipments marked "delivered" with no delivery date, "pending" shipments with tracking numbers, and "returned" ones with no reason. Every function that read a shipment started with a defensive block: if the status is delivered and `deliveredAt` is defined, and so on. Some functions forgot. The customer notification email printed "Delivered on undefined" for a week.

When the team added an "exception" status for lost parcels, they grepped for `status ===` and updated the places they found. They missed the billing job, which silently charged a delivery fee on lost parcels because its `if/else` chain treated every unknown status as delivered.

The type said every field could be present in every state. The real domain says nothing of the kind: a tracking number exists exactly when a carrier has the parcel. The type and the domain disagreed, and the compiler sided with the type.

## Context and forces

- **Domains have cases.** Payment methods, shipment states, API responses, and parse results are naturally "one of these".
- **Each case has its own data.** A card payment has a last-four; a bank transfer has an account reference. Forcing both into one record makes most fields optional.
- **Optional fields multiply invalid states.** Six optional fields allow 64 combinations; the domain may permit four.
- **New cases arrive.** You want the compiler, not a grep, to find every place that must change.
- **Some operations are added more often than cases.** ADTs make new operations cheap and new cases expensive, the reverse of class hierarchies. This is the [expression problem](https://en.wikipedia.org/wiki/Expression_problem).
- **Serialization matters.** Data crosses process boundaries, and a tag field survives JSON where class identity does not.

## Solution

Describe the data as a sum of products. Each alternative is a record type that carries a literal tag (often `kind` or `type`) plus exactly the fields valid for that case. The union of the alternatives is the type. Consumers switch on the tag; the type checker narrows the value to the matching alternative inside each branch, so its fields are available without optional checks. An exhaustiveness check at the end (assigning the leftover value to `never`) turns a forgotten case into a compile error.

ADTs can be recursive: a case can contain values of the type itself, which is how you model trees, expressions, and rule sets. Recursive ADTs are consumed by structural recursion, generalized as a [Fold](../fold/).

The participants are:

- **Product types**: records or tuples that group fields.
- **Sum type**: the union of alternatives, each tagged.
- **Constructors**: small functions that build each case, often validating inputs (see [Smart Constructor](../smart-constructor/)).
- **Pattern match**: a `switch` on the tag with narrowing in each branch.
- **Exhaustiveness check**: a `never` assignment, or a compiler feature, that fails when a case is unhandled.

The name comes from counting. A product of a type with 2 values and a type with 3 values has 2 x 3 = 6 values; a sum has 2 + 3 = 5. Thinking in those terms tells you how many states your type admits and whether that matches the domain.

## Structure

```mermaid
classDiagram
    class Shipment {
        <<union>>
    }
    class Pending {
        kind = "pending"
        warehouse: string
    }
    class Dispatched {
        kind = "dispatched"
        carrier: string
        trackingNumber: string
        dispatchedAt: Date
    }
    class Delivered {
        kind = "delivered"
        trackingNumber: string
        deliveredAt: Date
        signedBy: string or null
    }
    class Lost {
        kind = "lost"
        trackingNumber: string
        reportedAt: Date
    }
    Shipment <|-- Pending
    Shipment <|-- Dispatched
    Shipment <|-- Delivered
    Shipment <|-- Lost
```

`Shipment` is the sum of four products. No case carries a field that does not belong to it, so "pending with a tracking number" is not expressible. A function over `Shipment` matches on `kind` and, within each branch, sees only that case's fields.

## Example

The shipment model as a discriminated union, with constructors and transitions:

```typescript
type Shipment =
  | { readonly kind: "pending"; readonly orderId: string; readonly warehouse: string }
  | { readonly kind: "dispatched"; readonly orderId: string; readonly carrier: string; readonly trackingNumber: string; readonly dispatchedAt: Date }
  | { readonly kind: "delivered"; readonly orderId: string; readonly trackingNumber: string; readonly deliveredAt: Date; readonly signedBy: string | null }
  | { readonly kind: "lost"; readonly orderId: string; readonly trackingNumber: string; readonly reportedAt: Date };

type Dispatched = Extract<Shipment, { kind: "dispatched" }>;

const pending = (orderId: string, warehouse: string): Shipment => ({ kind: "pending", orderId, warehouse });

// Transitions accept only the case they apply to.
function dispatch(s: Extract<Shipment, { kind: "pending" }>, carrier: string, trackingNumber: string, at: Date): Dispatched {
  return { kind: "dispatched", orderId: s.orderId, carrier, trackingNumber, dispatchedAt: at };
}

function deliver(s: Dispatched, at: Date, signedBy: string | null): Shipment {
  return { kind: "delivered", orderId: s.orderId, trackingNumber: s.trackingNumber, deliveredAt: at, signedBy };
}

function assertNever(x: never): never {
  throw new Error(`Unhandled case: ${JSON.stringify(x)}`);
}

function customerMessage(s: Shipment): string {
  switch (s.kind) {
    case "pending":
      return `Your order ${s.orderId} is being prepared at our ${s.warehouse} warehouse.`;
    case "dispatched":
      return `Shipped with ${s.carrier}. Track it with ${s.trackingNumber}.`;
    case "delivered":
      return `Delivered on ${s.deliveredAt.toDateString()}${s.signedBy ? `, signed by ${s.signedBy}` : ""}.`;
    case "lost":
      return `We are sorry: parcel ${s.trackingNumber} is lost. A replacement is on its way.`;
    default:
      return assertNever(s);
  }
}

function deliveryFeeCents(s: Shipment): number {
  switch (s.kind) {
    case "delivered":
      return 599;
    case "pending":
    case "dispatched":
    case "lost":
      return 0;
    default:
      return assertNever(s);
  }
}
```

Adding a fifth case, say `{ kind: "returned"; reason: string }`, makes both `customerMessage` and `deliveryFeeCents` fail to compile until you decide what each should do. That is exactly the bug the billing job had.

A recursive ADT models promotion rules, where rules can combine other rules. A single recursive function interprets the tree:

```typescript
interface Cart { readonly subtotalCents: number; readonly itemCount: number; readonly couponCodes: readonly string[] }

type Promotion =
  | { readonly kind: "percentOff"; readonly percent: number }
  | { readonly kind: "fixedOff"; readonly cents: number }
  | { readonly kind: "ifMinItems"; readonly minItems: number; readonly then: Promotion }
  | { readonly kind: "ifCoupon"; readonly code: string; readonly then: Promotion }
  | { readonly kind: "best"; readonly options: readonly Promotion[] };

function discountCents(p: Promotion, cart: Cart): number {
  switch (p.kind) {
    case "percentOff":
      return Math.round((cart.subtotalCents * p.percent) / 100);
    case "fixedOff":
      return Math.min(p.cents, cart.subtotalCents);
    case "ifMinItems":
      return cart.itemCount >= p.minItems ? discountCents(p.then, cart) : 0;
    case "ifCoupon":
      return cart.couponCodes.includes(p.code) ? discountCents(p.then, cart) : 0;
    case "best":
      return Math.max(0, ...p.options.map((o) => discountCents(o, cart)));
    default:
      return assertNever(p);
  }
}

const springSale: Promotion = {
  kind: "best",
  options: [
    { kind: "ifMinItems", minItems: 3, then: { kind: "percentOff", percent: 15 } },
    { kind: "ifCoupon", code: "SPRING10", then: { kind: "fixedOff", cents: 1000 } },
  ],
};

console.log(discountCents(springSale, { subtotalCents: 8000, itemCount: 3, couponCodes: ["SPRING10"] })); // 1200
```

Because `Promotion` is plain data with a tag, the marketing team's rule editor can store it as JSON, and a schema validator at the boundary can parse it back into the union.

## When to use

- A value is one of a fixed set of alternatives, each with its own data: payment methods, workflow states, API responses, parse results, commands, and events.
- You keep finding optional fields that are "required when status is X". That is a sum type trying to get out.
- You want the compiler to find every consumer when a new case is added.
- You need data that serializes cleanly, such as messages or events, where a tag field survives the wire.
- You are modeling trees: expression languages, rule engines, document structures, abstract syntax trees.
- You want to [Make Illegal States Unrepresentable](../make-illegal-states-unrepresentable/) in a domain model.

## When to not use

- The set of variants is open and plugins or other teams add new ones. Use an interface with polymorphic methods, so new variants do not require editing a central union.
- Every case shares nearly all fields and differs in one flag that no code branches on. A single record is simpler.
- Each variant carries substantial behavior that belongs with its data. A class hierarchy, or the [State](../state/) pattern, may organize that behavior better.
- Your language cannot check exhaustiveness and the team will not adopt the `never` idiom. You keep the shape benefits but lose the main safety net.
- The union is huge (dozens of cases) and most consumers care about two. Consider splitting it, or grouping cases into a nested sum.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Invalid combinations of fields cannot be constructed. | Adding a case means editing every consumer (by design, but still work). |
| Exhaustiveness checks turn missed cases into compile errors. | Behavior is spread across functions rather than grouped per variant. |
| Narrowing removes optional-field checks inside each branch. | Unions do not support extension by third parties without editing the source. |
| Plain data with tags serializes and versions cleanly. | Tags and constructors add some boilerplate in languages without native support. |
| New operations are cheap: write another function. | Deep recursive types need care for stack depth and performance. |

The central tension is the expression problem. ADTs make it cheap to add operations and expensive to add cases; class hierarchies with virtual methods make it cheap to add cases and expensive to add operations. Choose based on which axis your domain grows along. Shipment states change rarely and gain new reports often, so a union fits. A payment-provider plugin system gains new providers often, so an interface fits.

## Implementation notes

- **Pick one tag name** (`kind` or `type`) across the codebase and make it a string literal, so it survives JSON and logs.
- **Exhaustiveness.** Use `assertNever` in a `default` branch, or enable a lint rule such as typescript-eslint's `switch-exhaustiveness-check`. Without one of these, TypeScript reports a forgotten case only indirectly, as a missing return, and only when the function declares a return type that excludes `undefined`.
- **Narrow transitions.** Use `Extract<Union, { kind: "x" }>` for functions that apply to one case, as `dispatch` and `deliver` do. The type system then enforces the state machine.
- **Validate at the edges.** JSON from the network is not a `Shipment` until you parse it. Use a schema library or a hand-written parser that returns a [Result Type](../result-type/).
- **Other languages.** Rust `enum`, Swift `enum` with associated values, Kotlin `sealed` classes, Java's sealed interfaces with records and pattern matching in `switch`, F# discriminated unions, and OCaml and Haskell variants all express the same idea with native exhaustiveness checking.
- **Avoid boolean soup.** Two booleans that are never both true are a three-case sum in disguise.

## Known uses

- The HOPE language (Burstall, MacQueen, and Sannella, around 1980) introduced algebraic data types with pattern matching; Standard ML, Miranda, and Haskell carried them forward.
- Rust's `Option` and `Result` are sum types in the standard library, and `match` checks exhaustiveness.
- TypeScript's discriminated unions are documented in the handbook's narrowing chapter and are widely used for Redux actions.
- Java added sealed classes (JEP 409) and pattern matching for `switch` (JEP 441), giving the language exhaustive sum types.
- Compilers represent abstract syntax trees as recursive ADTs in OCaml, Haskell, Rust, and many other implementation languages.

## Related patterns

- [Make Illegal States Unrepresentable](../make-illegal-states-unrepresentable/): the design principle; ADTs are the main tool for applying it.
- [Option Type](../option-type/) and [Result Type](../result-type/): the two most common ADTs, standardized for absence and failure.
- [Visitor](../visitor/): the object-oriented encoding of pattern matching over a closed set of cases; an ADT with a `switch` is usually simpler in languages that support it.
- [Finite-State Machine](../finite-state-machine/): an ADT of states plus typed transition functions is a compact, checked state machine.
- [State](../state/): the object-oriented alternative, which bundles behavior with each state instead of matching on it.
- [Fold](../fold/): the general way to consume a recursive ADT, one handler per case.
- [Lens](../lens/): lenses focus on fields of products, while prisms focus on cases of sums.
- [Smart Constructor](../smart-constructor/): controls how each case is built so that its invariants hold.

## References and further reading

- Wikipedia, "Algebraic data type". <https://en.wikipedia.org/wiki/Algebraic_data_type>
- R. M. Burstall, D. B. MacQueen, and D. T. Sannella, "HOPE: An Experimental Applicative Language", *Proceedings of the 1980 LISP Conference*, ACM, 1980.
- Benjamin C. Pierce, *Types and Programming Languages*, MIT Press, 2002. Chapters on variants and recursive types.
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. Choice types in domain models. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Yaron Minsky, Anil Madhavapeddy, and Jason Hickey, *Real World OCaml*, chapter "Variants". <https://dev.realworldocaml.org/variants.html>
- TypeScript Handbook, "Narrowing", section on discriminated unions. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- The Rust Programming Language, chapter 6, "Enums and Pattern Matching". <https://doc.rust-lang.org/book/ch06-00-enums.html>
- OpenJDK, "JEP 409: Sealed Classes". <https://openjdk.org/jeps/409>
- Wikipedia, "Expression problem". <https://en.wikipedia.org/wiki/Expression_problem>
