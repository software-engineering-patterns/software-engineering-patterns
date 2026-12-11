---
title: Option Type
slug: option-type
category: functional
kind: pattern
summary: Represent a value that may be absent with an explicit type, either Some(value) or None, so the compiler makes every caller handle the missing case instead of letting null slip through.
aliases:
  - Maybe
  - Optional
tags:
  - functional-programming
  - type-safety
  - null-safety
  - error-handling
related:
  - result-type
  - null-object
  - functor
  - monad
  - algebraic-data-type
  - make-illegal-states-unrepresentable
  - special-case
  - parse-dont-validate
---

# Option Type

## Summary

An option type wraps a value that might not exist. A value of type `Option<A>` is either `Some(a)` or `None`, and you cannot use the `a` inside without first saying what happens when there is none. Absence moves from an invisible possibility in every reference (the [null pointer](https://en.wikipedia.org/wiki/Null_pointer)) into the type signature, where the compiler checks it. In TypeScript, `T | undefined` under `strictNullChecks` already gives you most of this; an explicit `Option` earns its place when absence must nest, travel through generic code, or be chained with other wrapped values.

## Also known as

Maybe (Haskell, Elm), Optional (Java, Swift), Option (Rust, Scala, F#, OCaml). Swift's `T?` and Kotlin's `T?` are [nullable types](https://en.wikipedia.org/wiki/Nullable_type) checked by the compiler, a closely related design.

## Intent

Make "there might be no value here" part of the type, so absence is visible at every use, handled exactly where it matters, and impossible to forget.

## Problem

An e-commerce service ships orders. Each order may have its own shipping address; if not, the customer's default address is used; and if the customer has none either, the order must wait for the customer to add one. The code that picks the address looks harmless:

```typescript
function shippingAddressFor(order: Order): Address {
  return order.shippingAddress || customers.get(order.customerId).defaultAddress;
}
```

There are three ways for this to fail at run time, and no hint of any of them in the signature. The customer lookup can return `undefined` for a deleted account, and `.defaultAddress` on `undefined` throws. The default address itself can be `null`, so the function promises an `Address` and returns `null`, and the crash happens three calls later in the label printer. And `||` treats an empty-string field as missing, which may or may not be what anyone intended.

Tony Hoare, who introduced null references in ALGOL W in 1965, later called the decision his "billion-dollar mistake", because every reference type quietly includes a value that is not really of that type. The deeper problem is not null itself; it is that the type `Address` says nothing about whether you will actually get one.

A second, subtler problem appears in the same service's cache. Customer profiles are cached, including the fact that a customer does not exist (negative caching), so that repeated lookups for a deleted account do not hit the database. With `Map<string, Profile | undefined>`, `cache.get(id)` returns `undefined` for both "not cached" and "cached as missing". Two different kinds of absence collapse into one.

## Context and forces

- **Absence is normal.** Lookups miss, optional fields are omitted, searches find nothing. These are not errors.
- **Absence is easy to forget.** If the type does not show it, every caller must remember it, and some will not.
- **The right fallback depends on the caller.** One caller uses a default, another prompts the user, a third skips the item.
- **Absence can nest.** "Not looked up yet" and "looked up and not found" are different states.
- **Generic code must not swallow absence.** A `find<T>` over a list of `T | undefined` cannot tell a missing element from an element that is `undefined`.
- **Ergonomics matter.** If handling the missing case is clumsy, developers will cast it away.

## Solution

Give absence its own type, a [tagged union](https://en.wikipedia.org/wiki/Tagged_union) of two cases, `Some` holding a value and `None` holding nothing. Functions that might not produce a value return `Option<A>` instead of `A`. Callers cannot reach the value without handling `None`, either by matching on the two cases or by using combinators:

- `map(f)` transforms the value if present (Option is a [Functor](../functor/)).
- `flatMap(f)` chains another lookup that might also be absent (Option is a [Monad](../monad/)).
- `getOrElse(default)` supplies a fallback at the point where the caller knows what it should be.
- `orElse(alternative)` tries another source.
- `match({ some, none })` handles both cases explicitly.

The participants are:

- **`Option<A>`**: the union type.
- **`Some<A>`** and **`None`**: its two cases.
- **Constructors**: `some(a)`, `none`, and `fromNullable(x)`, which converts the outside world's `null` and `undefined` at the boundary.
- **Combinators**: `map`, `flatMap`, `getOrElse`, `orElse`, `match`.

Option is about absence without a reason. If the caller needs to know why there is no value (not found, forbidden, timed out), use a [Result Type](../result-type/) instead. If the caller should not have to think about absence at all because a neutral behavior exists, a [Null Object](../null-object/) or [Special Case](../special-case/) may fit better.

## Structure

```mermaid
classDiagram
    class Option~A~ {
        <<union>>
        +map(f) Option~B~
        +flatMap(f) Option~B~
        +getOrElse(fallback) A
    }
    class Some~A~ {
        +kind: "some"
        +value: A
    }
    class None {
        +kind: "none"
    }
    Option <|-- Some
    Option <|-- None
```

`Option<A>` is exactly one of two shapes. `Some` carries the value; `None` carries nothing. Combinators look at the tag: on `Some` they apply the function, on `None` they pass `None` along untouched, so a chain of lookups stops quietly at the first miss. Only the final consumer decides what to do with `None`.

## Example

A small `Option` implementation. In TypeScript a discriminated union plus a few functions is enough; no class hierarchy needed.

```typescript
type Option<A> = { readonly kind: "some"; readonly value: A } | { readonly kind: "none" };

const some = <A>(value: A): Option<A> => ({ kind: "some", value });
const none: Option<never> = { kind: "none" };
const fromNullable = <A>(a: A | null | undefined): Option<A> => (a == null ? none : some(a));

const Option = {
  map: <A, B>(oa: Option<A>, f: (a: A) => B): Option<B> => (oa.kind === "some" ? some(f(oa.value)) : none),
  flatMap: <A, B>(oa: Option<A>, f: (a: A) => Option<B>): Option<B> => (oa.kind === "some" ? f(oa.value) : none),
  orElse: <A>(oa: Option<A>, alternative: () => Option<A>): Option<A> => (oa.kind === "some" ? oa : alternative()),
  getOrElse: <A>(oa: Option<A>, fallback: () => A): A => (oa.kind === "some" ? oa.value : fallback()),
  match: <A, R>(oa: Option<A>, cases: { some: (a: A) => R; none: () => R }): R =>
    oa.kind === "some" ? cases.some(oa.value) : cases.none(),
};
```

The domain functions say in their signatures that they might find nothing:

```typescript
interface Address { line1: string; city: string; postalCode: string; country: string }
interface Customer { id: string; email: string; defaultAddress: Address | null }
interface Order { id: string; customerId: string; shippingAddress?: Address }

const customers = new Map<string, Customer>();

const findCustomer = (id: string): Option<Customer> => fromNullable(customers.get(id));
const defaultAddressOf = (c: Customer): Option<Address> => fromNullable(c.defaultAddress);

function shippingAddressFor(order: Order): Option<Address> {
  return Option.orElse(fromNullable(order.shippingAddress), () =>
    Option.flatMap(findCustomer(order.customerId), defaultAddressOf),
  );
}
```

The caller decides what absence means for it. The fulfillment job holds the order; the order page shows a prompt:

```typescript
type FulfillmentStep = { action: "print-label"; address: Address } | { action: "hold"; reason: string };

const nextStep = (order: Order): FulfillmentStep =>
  Option.match<Address, FulfillmentStep>(shippingAddressFor(order), {
    some: (address) => ({ action: "print-label", address }),
    none: () => ({ action: "hold", reason: "Waiting for the customer to add a shipping address" }),
  });

const addressLine = (order: Order): string =>
  Option.getOrElse(
    Option.map(shippingAddressFor(order), (a) => `${a.line1}, ${a.city} ${a.postalCode}`),
    () => "No shipping address yet",
  );
```

The cache problem is where an explicit `Option` beats `T | undefined`, because options nest and unions do not. `undefined` from the map means "not cached"; a cached `none` means "we checked, and there is no such customer":

```typescript
interface Profile { customerId: string; displayName: string }
declare function loadProfile(id: string): Promise<Profile | null>;

const profileCache = new Map<string, Option<Profile>>();

async function getProfile(id: string): Promise<Option<Profile>> {
  const cached = profileCache.get(id);
  if (cached !== undefined) return cached; // a hit, possibly a cached "not found"
  const loaded = fromNullable(await loadProfile(id));
  profileCache.set(id, loaded);
  return loaded;
}
```

For the simple cases, idiomatic TypeScript gets most of the benefit with no wrapper at all. With `strictNullChecks` on, `Address | undefined` is an option type that the compiler enforces, and optional chaining and nullish coalescing are its `flatMap` and `getOrElse`:

```typescript
function shippingAddressLite(order: Order): Address | undefined {
  return order.shippingAddress ?? customers.get(order.customerId)?.defaultAddress ?? undefined;
}
```

## When to use

- A function can legitimately return nothing: a lookup by ID, a search, the first element of a possibly empty list, parsing an optional header.
- A field or parameter is genuinely optional in the domain, and you want every reader to see that.
- You need to distinguish layers of absence, such as "not loaded" versus "loaded and empty", or store absence in a generic container.
- You chain several lookups, each of which may miss, and want the chain to stop quietly at the first miss.
- Your language lacks compiler-checked null safety, so an explicit type is the only way to make absence visible.

## When to not use

- The caller needs to know why the value is missing. Use a [Result Type](../result-type/) with an error describing the reason.
- In TypeScript with `strictNullChecks`, for a plain optional field or return value. `T | undefined` with `?.` and `??` is the idiomatic, zero-cost option type; a wrapper adds friction with every library you call.
- A neutral default behavior exists that every caller would choose anyway, such as "no discount" or "guest user". A [Null Object](../null-object/) removes the branching altogether.
- The value must always be present, and its absence would be a bug. Make the field required and fail fast at the boundary instead of propagating an option.
- Wrapping collections: an empty list already represents "none"; `Option<Order[]>` usually invites confusion between "no list" and "empty list".

## Trade-offs

| Pros | Cons |
| --- | --- |
| Absence is visible in signatures and checked by the compiler | Another wrapper type to learn, import, and convert at boundaries |
| Callers choose the fallback where they have the context to choose well | In TypeScript, overlaps heavily with `T \| undefined`, so teams must pick a convention |
| Chains of lookups stop cleanly at the first miss | Says nothing about why the value is missing |
| Options nest, so distinct kinds of absence stay distinct | Overuse spreads options deep into code that should simply require a value |
| Works uniformly in generic code | An allocation per wrapped value, which matters only in hot paths |

The central tension is explicitness versus friction. Every place that might lack a value should say so, but every wrapper also costs a conversion, an import, and a decision at the call site. The pragmatic answer in TypeScript is to let the compiler's null checks do most of the work, convert to an explicit `Option` only when absence nests or travels through generic code, and push absence handling to the edges so the core of the program works with values that are definitely there.

## Implementation notes

- **Convert at the boundary.** Use `fromNullable` where data enters from JSON, databases, or libraries, and keep `null` out of the core.
- **Never return `null` from a function typed as `Option`.** That reintroduces the problem with extra steps. The same goes for Java's `Optional`, which should never be `null` itself.
- **Do not use options for fields in persisted or wire formats** unless the serializer understands them. Store the plain nullable value and convert on read.
- **Avoid `get()` or `unwrap()` in application code.** Rust's `unwrap` and Java's `Optional.get` throw on absence; each call is a small claim that you know better than the type.
- **Prefer `??` over `||`** in plain TypeScript, so that `0`, `""`, and `false` are not treated as missing.
- **Combine independent options applicatively.** Building an object from three optional parts that must all be present is an [Applicative Functor](../applicative-functor/) operation, not three nested checks.

## Known uses

- Haskell's `Maybe` and Elm's `Maybe`, which have no null at all.
- Rust's `Option<T>`, with `map`, `and_then`, `unwrap_or`, and the `?` operator for early return on `None`.
- Java's `java.util.Optional`, introduced in Java 8 as a return type for queries that may have no result.
- Swift's `Optional` (`T?`) with `if let` and optional chaining; Kotlin's nullable types with `?.` and `?:`.
- Scala's `Option`, OCaml's and F#'s `option`.
- TypeScript's `strictNullChecks`, optional chaining (`?.`), and nullish coalescing (`??`); fp-ts and Effect provide explicit `Option` types.

## Related patterns

- [Result Type](../result-type/): like Option, but the failure case carries an error explaining what went wrong.
- [Null Object](../null-object/): replaces absence with an object that does nothing, so callers need not check at all.
- [Special Case](../special-case/): a domain-specific object for an unusual case (an unknown customer), a richer cousin of Null Object.
- [Functor](../functor/) and [Monad](../monad/): Option is one of the simplest instances of each, and the easiest place to learn them.
- [Algebraic Data Type](../algebraic-data-type/): Option is a two-case sum type, the canonical example.
- [Make Illegal States Unrepresentable](../make-illegal-states-unrepresentable/): Option makes "used a missing value" a compile error rather than a run-time crash.
- [Parse, Don't Validate](../parse-dont-validate/): parsing at the boundary turns nullable input into options or required values, once.

## References and further reading

- Tony Hoare, "Null References: The Billion Dollar Mistake", talk at QCon London, 2009. <https://www.infoq.com/presentations/Null-References-The-Billion-Dollar-Mistake-Tony-Hoare/>
- Yaron Minsky, "OCaml for the Masses", *ACM Queue*, 9(9), 2011. Discusses option types and how a type system rules out whole classes of errors.
- *The Rust Standard Library* documentation, "Module std::option". <https://doc.rust-lang.org/std/option/>
- Oracle, Java SE 8 API documentation, "Class Optional<T>". <https://docs.oracle.com/javase/8/docs/api/java/util/Optional.html>
- Haskell `base` library documentation, "Data.Maybe". <https://hackage.haskell.org/package/base/docs/Data-Maybe.html>
- TypeScript documentation, TSConfig reference, "strictNullChecks". <https://www.typescriptlang.org/tsconfig#strictNullChecks>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Wikipedia, "Option type". <https://en.wikipedia.org/wiki/Option_type>
