---
title: Result Type
slug: result-type
category: functional
kind: pattern
summary: Return either a success value or a typed error from a function that can fail, so expected failures appear in the signature and the compiler makes callers handle them, instead of hiding them in exceptions.
aliases:
  - Either
  - Expected
  - Outcome
tags:
  - functional-programming
  - error-handling
  - type-safety
  - domain-modeling
related:
  - option-type
  - railway-oriented-programming
  - monad
  - applicative-functor
  - exceptions-as-control-flow
  - replace-error-code-with-exception
  - algebraic-data-type
  - parse-dont-validate
---

# Result Type

## Summary

A result type is a value that is either `Ok(value)` or `Err(error)`. A function that can fail in expected ways returns `Result<T, E>` instead of throwing, so its signature lists both what it produces and how it can fail, and callers must look at the outcome before they can use the value. With a discriminated union for `E`, the compiler can even check that every kind of failure is handled. Exceptions remain for bugs and truly unexpected faults; results carry the failures that are part of the business.

## Also known as

Either (Haskell, Scala, fp-ts), where `Left` holds the error and `Right` the success by convention. `std::expected` in C++23. Outcome, or the "Try" type in some libraries, which specifically wraps a caught exception.

## Intent

Make expected failures part of a function's type, as ordinary values, so they cannot be ignored silently, can be handled exhaustively, and can be composed with the same tools as successes.

## Problem

An order service has a `placeOrder` function. It can fail in at least four ways that are part of normal business: an item is out of stock, the shipping address is not deliverable, the card is declined, or the coupon has expired. The current code throws for all of them:

```typescript
async function placeOrder(input: PlaceOrderInput): Promise<Order> {
  const items = await reserveStock(input.lines);          // throws OutOfStockError
  const address = validateAddress(input.address);          // throws AddressError
  await chargeCard(input.paymentToken, total(items));      // throws CardDeclinedError
  return saveOrder(items, address);
}
```

The signature says "returns an order". It says nothing about the four failures, so the HTTP handler catches `unknown`, checks `instanceof` against whatever error classes the author remembered, and falls through to a 500 for the rest. When a teammate adds a fifth failure (a fraud check), nothing in the compiler tells the handler, the mobile app, or the batch importer that a new case exists. Customers with a flagged card see "Something went wrong" instead of "Please contact your bank". Meanwhile, a genuine bug, such as a `TypeError` from a missing field, travels through the very same `catch` blocks as a declined card, and gets logged at the same level.

[Exception handling](https://en.wikipedia.org/wiki/Exception_handling) is excellent for faults the immediate caller cannot do anything about. It is a poor fit for outcomes the caller is expected to handle, because exceptions are invisible in TypeScript signatures and travel non-locally.

## Context and forces

- **Some failures are business outcomes.** A declined card is not a crash; every caller must decide what to show or do.
- **Signatures should tell the truth.** If a function can fail in four ways, readers and the compiler should see them.
- **New failure kinds will be added.** You want the compiler to point at every place that must handle a new case.
- **Bugs must stay loud.** Unexpected faults should not be quietly converted into "business errors" and swallowed.
- **Error handling should not bury the happy path.** Checking every step by hand can drown the logic.
- **The ecosystem throws.** Libraries, `fetch`, and `JSON.parse` use exceptions; you need a boundary where they become results.

## Solution

Define `Result<T, E>` as a [tagged union](https://en.wikipedia.org/wiki/Tagged_union) with two cases, and make fallible domain functions return it. Model `E` as its own discriminated union of the specific failures, each with the data the caller needs to respond (which SKU is out of stock, which decline reason the card network gave).

Callers then do one of three things:

- **Handle** the result by switching on it, ideally exhaustively.
- **Propagate** it: if it is an error, return it unchanged; otherwise continue with the value. Rust's `?` operator does this in one character; in TypeScript it is an early `return`.
- **Transform** it with combinators: `map` changes the success value (Result is a [Functor](../functor/)), `mapErr` changes the error, and `andThen` chains another fallible step (Result is a [Monad](../monad/)). Chaining results end to end is the style that [Railway-Oriented Programming](../railway-oriented-programming/) describes and draws as two parallel tracks.

The participants are:

- **`Result<T, E>`**, with cases `Ok<T>` and `Err<E>`.
- **Domain error types**, a closed union describing expected failures.
- **Fallible functions** that return results.
- **Boundary adapters** that convert thrown exceptions from libraries into results, and results back into HTTP responses, messages, or exit codes.

Keep the division clear. Results are for failures the caller can reasonably act on. Exceptions (or Rust's `panic!`) are for violated invariants and faults nobody nearby can fix. Mixing the two, for example catching every exception and wrapping it as a result, erases that distinction.

## Structure

```mermaid
flowchart LR
    I["PlaceOrderInput"] --> R["reserveStock"]
    R -- "Ok" --> A["validateAddress"]
    A -- "Ok" --> C["chargeCard"]
    C -- "Ok" --> S["Ok(Order)"]
    R -- "Err: out-of-stock" --> E["Err(PlaceOrderError)"]
    A -- "Err: undeliverable-address" --> E
    C -- "Err: card-declined" --> E
    E --> H["handler: exhaustive switch to HTTP response"]
    S --> H
```

Each step either passes a success to the next step or diverts to the error track, and once on the error track the remaining steps are skipped. The handler at the end receives a single `Result` and maps every case, success and each error kind, to a response. Adding a new error kind to the union makes the handler fail to compile until it handles that case.

## Example

The core type and a few combinators:

```typescript
type Result<T, E> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

const Result = {
  map: <T, U, E>(r: Result<T, E>, f: (t: T) => U): Result<U, E> => (r.ok ? ok(f(r.value)) : r),
  mapErr: <T, E, F>(r: Result<T, E>, f: (e: E) => F): Result<T, F> => (r.ok ? r : err(f(r.error))),
  andThen: <T, U, E, F>(r: Result<T, E>, f: (t: T) => Result<U, F>): Result<U, E | F> => (r.ok ? f(r.value) : r),
};

// Boundary adapter: turn a throwing promise into a result, with a chosen error mapping.
async function fromPromise<T, E>(promise: Promise<T>, onError: (cause: unknown) => E): Promise<Result<T, E>> {
  try {
    return ok(await promise);
  } catch (cause) {
    return err(onError(cause));
  }
}
```

The domain errors are a closed union, each case carrying what a caller needs:

```typescript
type PlaceOrderError =
  | { kind: "out-of-stock"; sku: string; available: number }
  | { kind: "undeliverable-address"; reason: string }
  | { kind: "card-declined"; declineCode: string }
  | { kind: "payment-provider-unavailable" };

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
interface Address { line1: string; postalCode: string; country: string }
interface PlaceOrderInput { customerId: string; lines: OrderLine[]; address: Address; paymentToken: string }
interface Order { id: string; totalCents: number; chargeId: string }

declare function reserveStock(lines: OrderLine[]): Promise<Result<OrderLine[], PlaceOrderError>>;
declare function chargeCardApi(token: string, cents: number): Promise<{ chargeId: string }>;
declare function saveOrder(input: PlaceOrderInput, totalCents: number, chargeId: string): Promise<Order>;

const SHIPPABLE = new Set(["US", "CA"]);

function validateAddress(address: Address): Result<Address, PlaceOrderError> {
  if (!SHIPPABLE.has(address.country)) return err({ kind: "undeliverable-address", reason: `We do not ship to ${address.country}` });
  if (address.postalCode.trim() === "") return err({ kind: "undeliverable-address", reason: "Postal code is required" });
  return ok(address);
}

class CardDeclined extends Error {
  constructor(public readonly code: string) { super(`card declined: ${code}`); }
}
```

The workflow propagates errors with early returns, the TypeScript spelling of Rust's `?`. The payment adapter decides which exceptions are business outcomes; anything else is rethrown as the bug it is:

```typescript
async function chargeCard(token: string, cents: number): Promise<Result<string, PlaceOrderError>> {
  const charged = await fromPromise(chargeCardApi(token, cents), (cause): PlaceOrderError => {
    if (cause instanceof CardDeclined) return { kind: "card-declined", declineCode: cause.code };
    if (cause instanceof TypeError) throw cause; // a programming error, not a business outcome
    return { kind: "payment-provider-unavailable" };
  });
  return Result.map(charged, (c) => c.chargeId);
}

async function placeOrder(input: PlaceOrderInput): Promise<Result<Order, PlaceOrderError>> {
  const address = validateAddress(input.address);
  if (!address.ok) return address;

  const reserved = await reserveStock(input.lines);
  if (!reserved.ok) return reserved;

  const totalCents = reserved.value.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  const charge = await chargeCard(input.paymentToken, totalCents);
  if (!charge.ok) return charge;

  return ok(await saveOrder(input, totalCents, charge.value));
}
```

At the edge, an exhaustive switch maps every outcome to a response. The `never` check makes a new error kind a compile error here until someone decides how to present it:

```typescript
interface HttpResponse { status: number; body: unknown }

function toHttp(result: Result<Order, PlaceOrderError>): HttpResponse {
  if (result.ok) return { status: 201, body: result.value };
  const e = result.error;
  switch (e.kind) {
    case "out-of-stock":
      return { status: 409, body: { message: `Only ${e.available} left of ${e.sku}`, sku: e.sku } };
    case "undeliverable-address":
      return { status: 422, body: { message: e.reason } };
    case "card-declined":
      return { status: 402, body: { message: "Your card was declined. Please contact your bank.", code: e.declineCode } };
    case "payment-provider-unavailable":
      return { status: 503, body: { message: "Payments are temporarily unavailable. Please try again." } };
    default: {
      const unhandled: never = e;
      throw new Error(`Unhandled error: ${JSON.stringify(unhandled)}`);
    }
  }
}
```

## When to use

- A function has failure modes that callers are expected to handle: validation, business rule violations, not-found with a reason, declined payments, conflicts.
- You want the set of failures visible in signatures and checked exhaustively, so adding a failure kind forces every consumer to respond.
- Failures need structured data (which SKU, which field, which decline code), not just a message.
- You compose many fallible steps and want a uniform way to chain them, as in [Railway-Oriented Programming](../railway-oriented-programming/).
- You want a clear line between expected outcomes (results) and bugs (exceptions) in logs, metrics, and alerting.

## When to not use

- For programming errors and broken invariants: null dereferences, impossible states, failed assertions. Throw, crash loudly, and fix the code.
- For faults no caller in the call chain can handle, such as running out of memory or a corrupted configuration at startup. Let them propagate to a top-level handler.
- When the only failure is "no value" and the reason does not matter. An [Option Type](../option-type/) is simpler.
- When you need to collect every failure, as in form validation. A short-circuiting result stops at the first error; use an accumulating validation, an [Applicative Functor](../applicative-functor/).
- In a small codebase or a thin script built around exceptions, where results would only be converted back to exceptions one call later.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Expected failures are visible in signatures | More verbose than throwing; every step must check or propagate |
| Exhaustive handling, enforced by the compiler | TypeScript has no `?` operator, so propagation means early returns or combinator chains |
| Errors are typed values carrying structured data | Async code mixes `Promise` and `Result`, and the combination is clumsy without a library |
| Clear separation of business failures from bugs | Wrapping every exception as a result destroys that separation |
| Composes with `map`, `andThen`, and pattern matching | Error unions grow and must be mapped between layers |

The central tension is explicitness against noise. Results make every failure path visible, which is exactly what you want for the failures your users see, and exactly what you do not want for the hundred unlikely faults that only a top-level handler can deal with. Draw the line deliberately: results for outcomes the business has a policy for, exceptions for everything else, and adapters at the boundary that translate one into the other.

## Implementation notes

- **Keep error unions per operation, not global.** A `PlaceOrderError` that lists only the failures of placing an order is more useful than an `AppError` with sixty cases. Map between layers with `mapErr`.
- **Convert at boundaries.** Wrap throwing libraries with an adapter like `fromPromise`, but map only the exceptions you understand; rethrow the rest.
- **Return `Promise<Result<T, E>>`, not a promise that rejects with `E`.** A rejected promise is an exception again, and its type is `any`.
- **Use a library for heavy use.** neverthrow, Effect, and fp-ts provide `ResultAsync`, generator-based syntax, or `Either`, which reduce the boilerplate considerably.
- **Do not ignore results.** Rust marks `Result` as `#[must_use]`; in TypeScript, the lint rule that flags floating promises does not catch an unused result, so code review and naming help.
- **Avoid `unwrap` outside tests.** It turns an expected failure back into a crash.
- **Prefer this over error codes.** A result is a typed, structured error code that the compiler tracks. The refactoring [Replace Error Code with Exception](../replace-error-code-with-exception/) solves the same "ignored error code" problem in the opposite direction; pick per failure kind, not per codebase.

## Known uses

- Rust's `Result<T, E>`, the default error mechanism for recoverable errors, with the `?` operator for propagation.
- Haskell's `Either` and `ExceptT`; Scala's `Either` and Cats `EitherT`.
- Swift's `Result`, added to the standard library in Swift 5.
- Kotlin's `Result` and Arrow's `Either`; F#'s `Result` type, used heavily with railway-oriented style.
- C++23's `std::expected`.
- TypeScript libraries neverthrow, Effect, and fp-ts.
- Go's convention of returning `(value, error)` pairs is a close relative without a sum type, so nothing stops a caller from using the value without checking the error.

## Related patterns

- [Option Type](../option-type/): absence without a reason; Result adds the reason.
- [Railway-Oriented Programming](../railway-oriented-programming/): a style for composing result-returning functions into two-track pipelines.
- [Monad](../monad/): Result's `andThen` is monadic `flatMap`, which is why it short-circuits.
- [Applicative Functor](../applicative-functor/): the accumulating alternative when you need every error, not the first.
- [Exceptions as Control Flow](../exceptions-as-control-flow/): the anti-pattern that results often replace.
- [Replace Error Code with Exception](../replace-error-code-with-exception/): the opposite move, appropriate for failures callers cannot handle.
- [Algebraic Data Type](../algebraic-data-type/): Result is a two-case sum type, and its error is usually another.
- [Parse, Don't Validate](../parse-dont-validate/): parsers naturally return results, turning raw input into typed values or explained failures.

## References and further reading

- Steve Klabnik and Carol Nichols, *The Rust Programming Language*, chapter 9.2, "Recoverable Errors with Result". <https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html>
- *The Rust Standard Library* documentation, "Module std::result". <https://doc.rust-lang.org/std/result/>
- Scott Wlaschin, "Railway Oriented Programming", F# for Fun and Profit. <https://fsharpforfunandprofit.com/rop/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Joe Duffy, "The Error Model", 2016. A detailed comparison of error codes, exceptions, and typed results from the Midori project. <https://joeduffyblog.com/2016/02/07/the-error-model/>
- Swift Evolution, "SE-0235: Add Result to the Standard Library". <https://github.com/swiftlang/swift-evolution/blob/main/proposals/0235-add-result.md>
- Haskell `base` library documentation, "Data.Either". <https://hackage.haskell.org/package/base/docs/Data-Either.html>
- neverthrow. <https://github.com/supermacro/neverthrow>
- Wikipedia, "Result type". <https://en.wikipedia.org/wiki/Result_type>
