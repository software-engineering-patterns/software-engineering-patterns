---
title: Functor
slug: functor
category: functional
kind: pattern
summary: A type that wraps values in some structure or context and offers a lawful map operation, so you can transform the values without unpacking or disturbing the structure around them.
aliases:
  - Mappable
tags:
  - functional-programming
  - type-classes
  - category-theory
  - composition
related:
  - applicative-functor
  - monad
  - option-type
  - result-type
  - higher-order-function
  - function-composition
  - pure-function
  - fold
---

# Functor

## Summary

A functor is any type that holds values inside some structure (a list, an optional value, a pending network response, a paginated page) and provides a `map` operation that applies an ordinary function to those values while leaving the structure exactly as it was. Two simple laws make `map` predictable: mapping the identity function changes nothing, and mapping two functions one after the other equals mapping their composition. If you have called `Array.prototype.map`, you have already used one.

## Also known as

Mappable. Haskell calls the operation `fmap`; Rust, Java, Scala, and JavaScript call it `map`; the Fantasy Land specification for JavaScript calls the interface Functor and the method `fantasy-land/map`.

## Intent

Separate "what to do with a value" from "where the value lives". You write a plain function from `A` to `B` once, and every functor lifts it into its own world: from a list of `A` to a list of `B`, from a maybe-`A` to a maybe-`B`, from a loading-or-failed-or-loaded `A` to the same state holding a `B`.

## Problem

Picture the orders screen of a back-office app. The API returns a page of order records in its own wire format: snake_case keys, timestamps as ISO strings, amounts as integer cents. The screen needs view rows with `Date` objects and formatted currency. On top of that, the page is wrapped in a remote-data state, because the request may be idle, loading, failed, or done.

The first version of the converter looks like this:

```typescript
function toView(state: any) {
  if (state.status !== "success") return state;
  const rows = [];
  for (const dto of state.data.items) {
    rows.push({ id: dto.id, placedAt: new Date(dto.placed_at), total: formatMoney(dto) });
  }
  return { status: "success", data: { items: rows, cursor: state.data.cursor, total: state.data.total } };
}
```

The actual business logic, turning one order record into one row, is a single line. Everything else is plumbing: checking the state, looping, and rebuilding the page while remembering to copy `cursor` and `total`. The next screen (invoices) needs the same plumbing with a different one-liner in the middle, and so does the one after that (refunds). Somebody will eventually forget to copy `cursor`, and pagination will silently break on one screen only. The plumbing is also where the types get lost, which is why this version is typed with `any`.

## Context and forces

- **Business logic is naturally about single values.** "Format this order" does not care whether there are zero, one, or fifty orders, or whether they have arrived yet.
- **Data arrives wrapped.** Collections, optional values, async results, pages, trees, and parse results all hold values inside extra structure.
- **The wrapper's rules must be preserved.** A page must keep its cursor; a failed request must stay failed; a tree must keep its shape.
- **Repetition breeds drift.** Hand-written unwrap-transform-rewrap code is copied, and copies diverge.
- **Types should survive the trip.** A transformation from `OrderDto` to `OrderRow` should turn `Page<OrderDto>` into `Page<OrderRow>` without casts.
- **TypeScript has no higher-kinded types.** You cannot write a single generic `Functor<F>` interface directly, so the pattern usually lives as a convention: every container gets its own `map`.

## Solution

Give each wrapper type a `map` function with the signature `map<A, B>(fa: F<A>, f: (a: A) => B): F<B>`. The function reaches into the structure, applies `f` to every value it holds (zero, one, or many), and rebuilds the same structure around the results. It never inspects what `f` does and never changes the structure based on the values.

The name comes from [category theory](https://en.wikipedia.org/wiki/Category_theory), where a [functor](https://en.wikipedia.org/wiki/Functor) maps both objects and arrows between categories while preserving identity and composition. In programming the two laws are:

1. **Identity.** `map(fa, x => x)` equals `fa`.
2. **Composition.** `map(fa, x => g(f(x)))` equals `map(map(fa, f), g)`.

The laws are what make the pattern useful rather than decorative. Identity says `map` cannot sneak in changes of its own, such as dropping items or resetting a cursor. Composition says you can fuse two passes into one, or split one into two, without changing the result, which lets you refactor pipelines with confidence.

The participants are:

- **The functor type** `F<A>`: the structure or context, such as `Array<A>`, `Page<A>`, or `RemoteData<E, A>`.
- **`map`**: the operation that lifts a function into the structure.
- **The mapped function** `f: A => B`: plain code that knows nothing about `F`. It should be a [Pure Function](../pure-function/) for the laws to hold in practice.

Functors compose. If `Page` is a functor and `RemoteData` is a functor, then `RemoteData<E, Page<A>>` is a functor too: you map the outer with a function that maps the inner. That is how the order screen will collapse to one line.

## Structure

```mermaid
flowchart LR
    A["A: OrderDto"] -- "f" --> B["B: OrderRow"]
    FA["F of A: Page of OrderDto"] -- "map(f)" --> FB["F of B: Page of OrderRow"]
    A -. "held inside" .-> FA
    B -. "held inside" .-> FB
```

The top row is ordinary code: one function from one value to one value. The bottom row is the same function after `map` has lifted it into the structure `F`. The dotted arrows show that each `F` simply holds values of the type above it. The square "commutes": converting a DTO and then wrapping it gives the same answer as wrapping it and then mapping, which is the composition law in picture form.

## Example

Start with the two wrappers from the problem. Each gets a small, typed `map`.

```typescript
type RemoteData<E, A> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "failure"; error: E }
  | { status: "success"; data: A };

const mapRemote = <E, A, B>(rd: RemoteData<E, A>, f: (a: A) => B): RemoteData<E, B> =>
  rd.status === "success" ? { status: "success", data: f(rd.data) } : rd;

interface Page<A> {
  readonly items: readonly A[];
  readonly cursor: string | null;
  readonly totalCount: number;
}

const mapPage = <A, B>(page: Page<A>, f: (a: A) => B): Page<B> => ({
  ...page,
  items: page.items.map(f),
});
```

The domain code is now a plain function about one order:

```typescript
interface OrderDto {
  id: string;
  placed_at: string;
  total_cents: number;
  currency: string;
}

interface OrderRow {
  id: string;
  placedAt: Date;
  total: string;
}

const toRow = (dto: OrderDto): OrderRow => ({
  id: dto.id,
  placedAt: new Date(dto.placed_at),
  total: new Intl.NumberFormat("en-US", { style: "currency", currency: dto.currency }).format(
    dto.total_cents / 100,
  ),
});
```

And the screen composes the two functors with the domain function. No status checks, no loops, no copying of `cursor`:

```typescript
const ordersState: RemoteData<Error, Page<OrderDto>> = {
  status: "success",
  data: {
    items: [
      { id: "ord_1042", placed_at: "2026-03-02T14:05:00Z", total_cents: 12_950, currency: "USD" },
      { id: "ord_1043", placed_at: "2026-03-02T15:40:00Z", total_cents: 4_200, currency: "USD" },
    ],
    cursor: "eyJpZCI6Im9yZF8xMDQzIn0",
    totalCount: 318,
  },
};

const view: RemoteData<Error, Page<OrderRow>> = mapRemote(ordersState, (page) => mapPage(page, toRow));
// view.status === "success", rows formatted, cursor and totalCount untouched.
// If ordersState were "loading" or "failure", view would be the same state, retyped.
```

The invoices and refunds screens reuse `mapRemote` and `mapPage` with their own one-line converters. Because each `map` is written once, the cursor bug from the problem can only exist in one place, and the tests below would catch it.

The laws are cheap to test with ordinary assertions, and they are the best regression test a `map` can have:

```typescript
import assert from "node:assert/strict";

const samplePage: Page<OrderDto> = ordersState.status === "success" ? ordersState.data : { items: [], cursor: null, totalCount: 0 };
const cents = (dto: OrderDto) => dto.total_cents;
const withTax = (amount: number) => Math.round(amount * 1.08);

// Identity: mapping x => x changes nothing, including cursor and totalCount.
assert.deepEqual(mapPage(samplePage, (x) => x), samplePage);

// Composition: one pass with the composed function equals two passes.
assert.deepEqual(
  mapPage(samplePage, (dto) => withTax(cents(dto))),
  mapPage(mapPage(samplePage, cents), withTax),
);
```

## When to use

- You have a wrapper type (page, tree, optional value, result, remote-data state, event envelope) and code keeps unwrapping it, changing the contents, and rewrapping it.
- You want domain functions that operate on single values to work unchanged on collections, async results, and optional values.
- You are designing a library type and want callers to transform its contents without depending on its internals.
- You want to refactor a data pipeline (merge or split passes) and need a guarantee that the result will not change.
- You are building toward [Applicative Functor](../applicative-functor/) or [Monad](../monad/); both require a lawful `map` first.

## When to not use

- The transformation must change the structure itself, for example filtering out cancelled orders or sorting by date. That is not `map`; use `filter`, a sort, or a [Fold](../fold/).
- The function you want to apply returns another wrapped value (an optional, a result, a promise). Mapping produces nested `F<F<B>>`; you want `flatMap` from [Monad](../monad/).
- You need to combine two independent wrapped values, such as a validated email and a validated address. Plain `map` only handles one; reach for [Applicative Functor](../applicative-functor/).
- The mapped function has side effects that must run a precise number of times or in a precise order. Functor laws let implementations fuse, skip, or defer calls (lazy collections do), so effects inside `map` are a trap.
- The team gains nothing from the vocabulary. A local `for` loop over one array, in one place, does not need an abstraction named after category theory.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Domain logic shrinks to plain functions on single values | Each container needs its own `map`; TypeScript cannot abstract over all functors at once without encoding tricks |
| Structure-preserving rules live in exactly one place per type | The laws are conventions; the compiler does not check them |
| Composition law permits safe fusion and refactoring of pipelines | Nested functors lead to nested `map` calls that some readers find dense |
| Types flow through: `Page<OrderDto>` becomes `Page<OrderRow>` without casts | Effects inside mapped functions break the reasoning the laws give you |
| Shared vocabulary across arrays, optionals, results, and async values | The abstract name can intimidate people who already use `.map` daily |

The central tension is between generality and directness. A `map` turns every wrapper into something you can treat uniformly, and the laws make that uniformity trustworthy. The cost is one more level of indirection and, in TypeScript, some repetition, because the language cannot express "any `F` with a `map`" as a single interface. In practice the trade is lopsided in favor of `map` for types you own: write it once, test the two laws, and the rest of the codebase gets simpler.

## Implementation notes

- **Keep `map` total and structure-blind.** It must not branch on the values, drop elements, or touch metadata. If it does, it is a different operation and deserves a different name.
- **Promises are almost functors.** `Promise.prototype.then` maps, but it also flattens any returned thenable, so `then` with a function that returns a promise behaves like `flatMap`. This breaks the composition law for such functions, which is why the Fantasy Land community does not treat native promises as lawful. Use `then` as `map` only with functions that return plain values.
- **Higher-kinded encodings exist.** Libraries such as fp-ts and Effect simulate [higher-kinded types](https://en.wikipedia.org/wiki/Higher-kinded_type) with type-level registries so that one `Functor` interface can describe many containers. They work, at the cost of heavier types and error messages. For most application code, a `map` per type is enough.
- **Mind multi-parameter types.** For `RemoteData<E, A>` or `Result<E, A>`, `map` targets the last parameter by convention. A separate `mapError` (sometimes called `mapLeft`) handles the other side, and having both makes the type a bifunctor.
- **Contravariant cousins.** Some types consume values instead of producing them, such as comparators and validators. They support `contramap` (adapt the input), not `map`. A `Comparator<Order>` built from a `Comparator<number>` by `contramap(order => order.totalCents)` is the pattern in reverse.
- **Test the laws with properties.** Property-based testing tools such as fast-check can generate random pages and functions and check identity and composition across thousands of cases.

## Known uses

- JavaScript's `Array.prototype.map`, the most widely used functor operation in practice.
- Haskell's `Functor` [type class](https://en.wikipedia.org/wiki/Type_class) in the `base` library, with `fmap` and the `<$>` operator.
- Rust's `Option::map`, `Result::map`, and `Iterator::map`.
- Java's `Optional.map` and `Stream.map`.
- Scala's standard collections, plus the `Functor` type class in the Cats library.
- The Fantasy Land and Static Land specifications, which define a Functor interface for JavaScript libraries; fp-ts provides `Functor` instances for its data types.

## Related patterns

- [Applicative Functor](../applicative-functor/): adds the ability to combine several independent wrapped values; every applicative is a functor.
- [Monad](../monad/): adds `flatMap` for sequencing steps where each step returns a wrapped value; every monad is a functor.
- [Option Type](../option-type/): a functor over "maybe a value"; `map` skips the function when the value is absent.
- [Result Type](../result-type/): a functor over "a value or an error"; `map` transforms the success and passes errors through.
- [Higher-Order Function](../higher-order-function/): `map` is a higher-order function, and the functor pattern is what makes it reusable across structures.
- [Function Composition](../function-composition/): the composition law ties `map` directly to composing plain functions.
- [Pure Function](../pure-function/): the laws only hold in practice when the mapped functions are pure.
- [Fold](../fold/): when you need to collapse the structure into a summary rather than preserve it.

## References and further reading

- Philip Wadler, "Theorems for free!", *Proceedings of the Fourth International Conference on Functional Programming Languages and Computer Architecture* (FPCA), ACM, 1989. Shows how a polymorphic type constrains what a function can do, including how it must commute with `map`.
- Philip Wadler, "Comprehending Monads", *Mathematical Structures in Computer Science*, 2(4), 1992. Introduces `map` as part of the structure behind list comprehensions and monads.
- Brent Yorgey, "The Typeclassopedia", *The Monad.Reader*, Issue 13, 2009. The standard tour of Functor, Applicative, Monad, and Monoid. <https://wiki.haskell.org/Typeclassopedia>
- Saunders Mac Lane, *Categories for the Working Mathematician*, 2nd edition, Springer, 1998. The mathematical source of the term.
- Bartosz Milewski, *Category Theory for Programmers*, 2019. A programmer-oriented treatment of functors and their laws.
- Haskell `base` library documentation, "Data.Functor". <https://hackage.haskell.org/package/base/docs/Data-Functor.html>
- Fantasy Land Specification. <https://github.com/fantasyland/fantasy-land>
- fp-ts documentation. <https://gcanti.github.io/fp-ts/>
- Wikipedia, "Functor (functional programming)". <https://en.wikipedia.org/wiki/Functor_(functional_programming)>
