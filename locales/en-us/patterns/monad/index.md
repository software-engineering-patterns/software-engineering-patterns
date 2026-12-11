---
title: Monad
slug: monad
category: functional
kind: pattern
summary: A type with a way to wrap a plain value and a flatMap operation that chains steps, where each step receives the previous result and returns a new wrapped value, so the context (failure, absence, logging, async, many results) is handled once instead of at every step.
aliases:
  - Computation builder
  - Workflow
tags:
  - functional-programming
  - type-classes
  - effects
  - composition
related:
  - functor
  - applicative-functor
  - monoid
  - option-type
  - result-type
  - railway-oriented-programming
  - future-and-promise
  - free-monad
---

# Monad

## Summary

A monad is a type `M<A>` with two operations: `of` puts a plain value into the context, and `flatMap` (also called `bind`, `chain`, `andThen`, `then`, or `>>=`) runs a step that takes the current value and returns a new `M<B>`. `flatMap` takes care of whatever the context means, such as stopping on failure, skipping on absence, appending to a log, waiting for an async result, or trying every combination, so each step can be written as if the context were not there. Promises with `await`, `Array.prototype.flatMap`, and optional chaining are all close relatives you already use.

## Also known as

Computation builder (F#'s term for the syntax that consumes monads), workflow. Haskell's `do` notation, Scala's `for` comprehensions, C#'s LINQ query syntax, and JavaScript's `async`/`await` are all syntax for monadic sequencing.

## Intent

Sequence computations that each produce a value in some context, where later steps depend on the values of earlier ones, while writing the context-handling logic exactly once in `flatMap` rather than repeating it between every pair of steps.

## Problem

Take an online store's price calculator. A cart goes through member discounts, then a coupon, then sales tax. Customer service keeps asking why a customer paid what they paid, so the business wants an itemized explanation on every invoice: one line per adjustment, in order.

A natural first attempt threads an array through every step by hand:

```typescript
function price(cart: Cart, trail: string[]): number {
  let cents = cart.subtotalCents;
  trail.push(`Subtotal: ${fmt(cents)}`);
  const discount = memberDiscount(cart.tier, cents);
  cents = discount.cents;
  if (discount.note) trail.push(discount.note);
  const coupon = applyCoupon(cart.couponCode, cents); // depends on the discounted amount
  cents = coupon.cents;
  if (coupon.note) trail.push(coupon.note);
  // ...and the same three lines again for tax, shipping, gift cards
  return cents;
}
```

Every step returns two things, an amount and maybe a note, and the glue code between steps unpacks both, forwards the amount, and appends the note. The glue is identical each time and easy to get wrong: forget one `push` and the invoice no longer explains the total. The steps also mutate a shared array, so you cannot test one step's explanation in isolation or reuse a step in a different order.

Notice that each step needs the previous step's result. The coupon threshold applies to the amount after the member discount, and tax applies after the coupon. That dependency is what rules out a plain [Functor](../functor/) `map` (which cannot add notes) or an [Applicative Functor](../applicative-functor/) (which combines independent values), and it is exactly the job a monad does.

## Context and forces

- **Steps depend on earlier results.** The next step cannot even be chosen until the previous value is known.
- **Each step carries extra context.** A note, a possible failure, a possible absence, a pending async value, a set of alternatives.
- **The glue between steps is always the same.** Unwrap, check or merge the context, pass the value on.
- **Steps should stay small and pure.** A step that returns its own context instead of mutating shared state is trivial to test and reorder.
- **Readers want straight-line code.** Deeply nested callbacks or checks obscure the business flow.
- **Abstraction has a reputation.** The word "monad" scares people; the pattern must earn its keep in plain code.

## Solution

Define a wrapper type `M<A>` and two functions:

- `of<A>(a: A): M<A>` wraps a value with an empty context: no notes, no failure, already resolved.
- `flatMap<A, B>(ma: M<A>, f: (a: A) => M<B>): M<B>` extracts the value from `ma` (if there is one), passes it to `f`, and merges the context of `ma` with the context of the `M<B>` that `f` returned.

The name `flatMap` explains itself. Mapping a step that returns `M<B>` over an `M<A>` gives a nested `M<M<B>>`; flattening merges the two layers of context into one. Every monad is a functor, since `map(ma, f)` equals `flatMap(ma, a => of(f(a)))`.

Three laws make chains predictable:

1. **Left identity.** `flatMap(of(a), f)` equals `f(a)`. Wrapping then chaining adds nothing.
2. **Right identity.** `flatMap(ma, of)` equals `ma`. Chaining a bare wrap changes nothing.
3. **Associativity.** `flatMap(flatMap(ma, f), g)` equals `flatMap(ma, a => flatMap(f(a), g))`. You can group steps into helper functions any way you like.

The participants are:

- **The monadic type** `M<A>`, which pairs a value with its context.
- **`of`**, the neutral wrap.
- **`flatMap`**, the single place where context is merged or acted on.
- **Steps**, ordinary functions `A => M<B>` (sometimes called Kleisli arrows), each concerned only with its own work.

Eugenio Moggi introduced monads as a way to model "notions of computation" such as state, exceptions, and nondeterminism in the semantics of programming languages. Philip Wadler then showed how to use them to structure functional programs, and Haskell adopted them for input and output. You do not need any of that theory to use the pattern; you need `flatMap` and the three laws.

## Structure

```mermaid
flowchart LR
    S["of(subtotal)"] --> F1{"flatMap"}
    F1 -- "value" --> D["memberDiscount: number to M of number"]
    D --> F2{"flatMap"}
    F2 -- "value" --> C["coupon: number to M of number"]
    C --> F3{"flatMap"}
    F3 -- "value" --> T["salesTax: number to M of number"]
    T --> R["M of total, with merged context"]
```

The chain is a line: each `flatMap` hands the current value to the next step and merges the context that step returns. Steps never see the context, only the value. What "merge" means is the monad's choice: append notes (a writer monad), stop at the first error ([Result Type](../result-type/)), stop when absent ([Option Type](../option-type/)), wait for completion ([Future and Promise](../future-and-promise/)), or try every alternative (arrays).

## Example

The explained-pricing problem calls for a writer monad: each value carries a trail of explanation lines, and `flatMap` concatenates trails. Concatenation is a [Monoid](../monoid/), which is exactly what a writer needs.

```typescript
interface Explained<A> {
  readonly value: A;
  readonly trail: readonly string[];
}

const Explained = {
  of: <A>(value: A): Explained<A> => ({ value, trail: [] }),
  note: <A>(value: A, line: string): Explained<A> => ({ value, trail: [line] }),
  map: <A, B>(ea: Explained<A>, f: (a: A) => B): Explained<B> => ({ value: f(ea.value), trail: ea.trail }),
  flatMap: <A, B>(ea: Explained<A>, f: (a: A) => Explained<B>): Explained<B> => {
    const eb = f(ea.value);
    return { value: eb.value, trail: [...ea.trail, ...eb.trail] };
  },
};
```

Each pricing step is a small pure function that returns an amount and its own explanation. None of them knows about the others or about the trail so far:

```typescript
type Tier = "standard" | "silver" | "gold";

interface Cart {
  subtotalCents: number;
  tier: Tier;
  couponCode?: string;
  shipToState: string;
}

const fmt = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const TAX_RATES: Record<string, number> = { CA: 0.0725, NY: 0.04, OR: 0 };
type Step = (cents: number) => Explained<number>;

const memberDiscount = (tier: Tier): Step => (cents) => {
  const rate = { standard: 0, silver: 0.05, gold: 0.1 }[tier];
  if (rate === 0) return Explained.of(cents);
  const off = Math.round(cents * rate);
  return Explained.note(cents - off, `${tier} member discount: -${fmt(off)}`);
};

const coupon = (code: string | undefined): Step => (cents) => {
  if (code !== "SAVE10") return Explained.of(cents);
  if (cents < 5_000) return Explained.note(cents, "Coupon SAVE10 not applied: needs $50.00 after discounts");
  return Explained.note(cents - 1_000, "Coupon SAVE10: -$10.00");
};

const salesTax = (state: string): Step => (cents) => {
  const rate = TAX_RATES[state] ?? 0;
  const tax = Math.round(cents * rate);
  return Explained.note(cents + tax, `Sales tax ${state} (${(rate * 100).toFixed(2)}%): +${fmt(tax)}`);
};
```

The calculator is now a list of steps folded together with `flatMap`. Adding shipping or gift cards means adding one function to the list:

```typescript
function price(cart: Cart): Explained<number> {
  const steps: Step[] = [memberDiscount(cart.tier), coupon(cart.couponCode), salesTax(cart.shipToState)];
  const start = Explained.note(cart.subtotalCents, `Subtotal: ${fmt(cart.subtotalCents)}`);
  return steps.reduce(Explained.flatMap, start);
}

const invoice = price({ subtotalCents: 6_000, tier: "gold", couponCode: "SAVE10", shipToState: "CA" });
console.log(fmt(invoice.value)); // $47.19
console.log(invoice.trail.join("\n"));
// Subtotal: $60.00
// gold member discount: -$6.00
// Coupon SAVE10: -$10.00
// Sales tax CA (7.25%): +$3.19
```

The coupon step saw $54.00, not $60.00, because `flatMap` passed it the discounted amount. That dependency is the monadic part.

You already know other monads by their shapes. Arrays flatten "zero or more" results, and promises flatten "later" results, with `await` as built-in do-notation:

```typescript
interface Order { id: string; lines: { sku: string; warehouse: string }[] }
interface Shipment { orderId: string; warehouse: string }
declare const orders: Order[];
declare function findCart(id: string): Promise<{ id: string; total: number }>;
declare function reserveStock(cart: { id: string }): Promise<{ reservationId: string }>;

// Array: each order becomes one shipment per warehouse.
const shipments: Shipment[] = orders.flatMap((order) =>
  [...new Set(order.lines.map((l) => l.warehouse))].map((warehouse) => ({ orderId: order.id, warehouse })),
);

// Promise: the second call needs the first call's result.
async function reserve(cartId: string) {
  const cart = await findCart(cartId);
  return reserveStock(cart);
}
```

Finally, the laws make good unit tests for any monad you write:

```typescript
import assert from "node:assert/strict";

const f: Step = memberDiscount("silver");
const g: Step = salesTax("NY");
const m = Explained.note(8_000, "Subtotal: $80.00");

assert.deepEqual(Explained.flatMap(Explained.of(8_000), f), f(8_000)); // left identity
assert.deepEqual(Explained.flatMap(m, Explained.of), m); // right identity
assert.deepEqual(
  Explained.flatMap(Explained.flatMap(m, f), g),
  Explained.flatMap(m, (x) => Explained.flatMap(f(x), g)),
); // associativity
```

## When to use

- A sequence of steps where each needs the previous result, and every step can fail, be absent, emit notes, or run asynchronously.
- The same unwrap-check-forward glue appears between many steps and you want it written once.
- You want steps to be small pure functions that can be tested, reordered, and reused in other workflows.
- The language or library already offers monadic syntax (`async`/`await`, `for` comprehensions, LINQ, `do` notation) and you want your own types to plug into the same habits.
- You need to model effects as values, for example to describe a workflow first and run it later, as [Free Monad](../free-monad/) and effect systems do.

## When to not use

- The steps are independent. Use an [Applicative Functor](../applicative-functor/) so you can collect every error or run work concurrently; a monadic chain would serialize and short-circuit for no reason.
- You only transform a single wrapped value with plain functions. [Functor](../functor/) `map` is simpler.
- You would need to stack several monads (async plus failure plus logging plus configuration). Monad transformers in TypeScript get heavy quickly; an effect library or plain `async` code with a [Result Type](../result-type/) is usually clearer.
- The team does not read the style. Hand-rolled `flatMap` chains in a codebase built around exceptions and loops can cost more in confusion than they save.
- Performance-critical inner loops, where allocating a wrapper per step shows up in profiles.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Context handling written once, in `flatMap` | Unfamiliar vocabulary and a reputation for being hard |
| Steps become small, pure, independently testable functions | Without language syntax, long chains of callbacks get noisy |
| Dependent sequencing reads as straight-line code with suitable syntax | Different monads do not compose directly; stacking needs transformers or an effect system |
| Laws allow safe refactoring and regrouping of steps | Short-circuiting monads stop at the first error, which is wrong for validation |
| One mental model covers failure, absence, async, logging, and lists | TypeScript cannot abstract over all monads without type-level encodings |

The central tension is power against predictability. `flatMap` lets each step choose what happens next, which makes monads the most flexible of the functor family and the natural fit for real workflows. That same power means nothing can be known about a chain until it runs: no error accumulation, no automatic parallelism, no static inspection. Use a monad where steps truly depend on each other, and prefer the simpler [Functor](../functor/) or [Applicative Functor](../applicative-functor/) everywhere else.

## Implementation notes

- **Name it what your team understands.** `andThen`, `chain`, or `flatMap` work better in most codebases than `bind`. The pattern matters, not the word.
- **Promises are monad-like but not lawful.** `then` both maps and flattens, and it flattens any object with a `then` method, so you cannot have a `Promise<Promise<A>>`. In practice this rarely matters, but it does mean promise code is not a perfect test bed for the laws.
- **Use generators for do-notation.** Some TypeScript libraries, Effect among them, use generator functions and `yield*` to give any monad an `await`-like syntax.
- **Keep effects out of steps.** A step that logs to the console or writes to a database defeats the point; return the effect as data (a note, an event, a command) and let the caller run it.
- **Watch stack depth.** Very long chains of synchronous `flatMap` calls can overflow the stack in some encodings; a [Trampoline](../trampoline/) fixes that.
- **Know your instances.** Option, Result, Array, Promise, writer (log), reader (configuration), and state are the ones you meet most often.

## Known uses

- Haskell's `Monad` type class and `do` notation, used for `IO`, `Maybe`, `Either`, lists, parsers, and state.
- Scala `for` comprehensions, which desugar to `flatMap` and `map`, and the Cats and ZIO libraries.
- F# computation expressions, including `async`, `task`, and `seq`.
- C# LINQ, whose `SelectMany` is `flatMap` and whose query syntax works with any type that provides it.
- JavaScript promises with `async`/`await`, and `Array.prototype.flatMap`.
- Java's `Optional.flatMap` and `Stream.flatMap`; Rust's `Option::and_then` and `Result::and_then`, with the `?` operator as shorthand.

## Related patterns

- [Functor](../functor/): `map` without the ability to add context; every monad is a functor.
- [Applicative Functor](../applicative-functor/): combines independent values; weaker than a monad, and therefore able to accumulate errors and run in parallel.
- [Monoid](../monoid/): the writer monad needs a monoid to merge its logs.
- [Option Type](../option-type/) and [Result Type](../result-type/): the two most common monads in everyday code.
- [Railway-Oriented Programming](../railway-oriented-programming/): a visual, practical presentation of the Result monad.
- [Future and Promise](../future-and-promise/): asynchronous values whose `then` behaves like `flatMap`.
- [Free Monad](../free-monad/): builds a monadic program as data, to be interpreted later.

## References and further reading

- Eugenio Moggi, "Notions of computation and monads", *Information and Computation*, 93(1), 1991. The paper that brought monads into programming language semantics.
- Philip Wadler, "Comprehending Monads", *Mathematical Structures in Computer Science*, 2(4), 1992.
- Philip Wadler, "The essence of functional programming", *Proceedings of the 19th ACM Symposium on Principles of Programming Languages* (POPL), 1992.
- Philip Wadler, "Monads for functional programming", in *Advanced Functional Programming*, Lecture Notes in Computer Science 925, Springer, 1995. The friendliest of Wadler's monad papers. <https://homepages.inf.ed.ac.uk/wadler/topics/monads.html>
- Simon Peyton Jones and Philip Wadler, "Imperative functional programming", *Proceedings of the 20th ACM Symposium on Principles of Programming Languages* (POPL), 1993.
- Brent Yorgey, "The Typeclassopedia", *The Monad.Reader*, Issue 13, 2009. <https://wiki.haskell.org/Typeclassopedia>
- Graham Hutton, *Programming in Haskell*, 2nd edition, Cambridge University Press, 2016.
- Haskell `base` library documentation, "Control.Monad". <https://hackage.haskell.org/package/base/docs/Control-Monad.html>
- Wikipedia, "Monad (functional programming)". <https://en.wikipedia.org/wiki/Monad_(functional_programming)>
