---
title: Railway-Oriented Programming
slug: railway-oriented-programming
category: functional
kind: pattern
summary: Compose steps that can fail as a two-track pipeline, where success flows down one track and the first error switches the rest of the run onto a failure track.
aliases:
  - ROP
  - Two-track error handling
tags:
  - error-handling
  - composition
  - functional-programming
  - validation
related:
  - result-type
  - monad
  - function-composition
  - option-type
  - fail-fast
  - parse-dont-validate
  - functional-core-imperative-shell
---

# Railway-Oriented Programming

## Summary

Railway-Oriented Programming (ROP) is a way to build a workflow out of small functions that can each fail, without writing an `if` after every call. Each step returns a success or a failure, and a handful of adapter functions join the steps into a pipeline with two tracks: values travel along the success track until something fails, at which point the error rides the failure track straight to the end. Scott Wlaschin named and popularized the metaphor in 2014.

## Also known as

ROP, two-track error handling. Under the hood it is monadic composition over a [Result Type](../result-type/), often called `Either` in Haskell, Scala, and fp-ts.

## Intent

Let you write the happy path of a multi-step operation as a straight line of named steps, while every failure is still a typed value that the caller must handle, and none of them is a hidden [exception](https://en.wikipedia.org/wiki/Exception_handling).

## Problem

Picture an order intake endpoint. A request arrives with a customer email, cart lines, and a payment token. Before you can accept the order you must check the email format, reject an empty cart, confirm stock for every line, compute the price, charge the card through a third-party SDK that throws on decline, and write an audit record.

Written naively, the handler is a ladder of guards: validate, `if (!valid) return 400`; check stock, `if (!available) return 409`; wrap the charge in `try`/`catch`, map the exception to a 402. Each guard is easy. The ladder as a whole is not. The real business flow (validate, reserve, price, charge) is buried under error plumbing, the error cases are expressed in three different ways (return codes, `null`, exceptions), and nothing stops the next developer from adding a step and forgetting its guard. Worse, the function's signature says nothing about how it can fail, so the caller who maps failures to HTTP status codes has to read the body to find them all.

Exceptions look like the cure because they skip the guards, but they trade one problem for another: the failure paths become invisible in the types, a typo-level bug and a declined card travel through the same `catch`, and you lose the ability to see, from the signature, which steps can fail and how.

## Context and forces

- **Expected failures are part of the domain.** "Out of stock" and "card declined" are business outcomes, not bugs. They deserve names and types.
- **The happy path should read like the requirement.** Reviewers and domain experts should recognize "validate, reserve, price, charge" in the code.
- **Each step should be small and testable alone.** A function that validates an email should not know about payments.
- **Callers need exhaustive error information.** The HTTP layer must map every failure to a response, and the compiler should complain when a new failure appears.
- **Real code mixes styles.** Some steps cannot fail, some only cause side effects, and some come from libraries that throw.
- **Short-circuiting is usually right, but not always.** Stop at the first stock failure, yes; report only the first of five form-field errors, probably not.

## Solution

Make every fallible step a "switch" function: it takes a plain input and returns a `Result`, which is either `ok(value)` or `err(error)`. Then use a few small adapters to fit every kind of step onto a two-track railway:

- **`andThen`** (also called `bind` or `flatMap`) connects a switch function. On the success track it calls the function; on the failure track it passes the error through untouched.
- **`map`** lifts a function that cannot fail onto the success track.
- **`tee`** runs a side effect (logging, metrics, an audit write) on the success track and passes the input along unchanged.
- **`tryCatch`** wraps a throwing function, converting exceptions into failure values at the boundary.
- **`mapError`** transforms errors on the failure track, typically to unify error types from different subsystems.

The participants are:

- **Result**: a [tagged union](https://en.wikipedia.org/wiki/Tagged_union) of success and failure.
- **Switch functions**: domain steps of the form `input => Result<output, error>`.
- **Adapters**: the combinators above that turn one-track and dead-end functions into two-track ones.
- **Pipeline**: the composed workflow, built with [function composition](https://en.wikipedia.org/wiki/Function_composition_(computer_science)) or a `pipe` helper.
- **Error type**: a union of every domain failure the workflow can produce.
- **Edge handler**: the single place, usually in the imperative shell, that matches on the final `Result` and turns it into a response.

## Structure

```mermaid
flowchart LR
    In([request]) --> V[validateEmail]
    V -- ok --> C[validateCart]
    C -- ok --> S[reserveStock]
    S -- ok --> P[priceOrder]
    P -- ok --> CH[chargeCard]
    CH -- ok --> Out([ok: confirmation])
    V -- err --> F([err: OrderError])
    C -- err --> F
    S -- err --> F
    CH -- err --> F
```

The success track runs left to right through every step. Each switch function can divert to the failure track, and once there, every later adapter just forwards the error. `priceOrder` has no failure exit because it cannot fail; `map` lifts it onto the railway. The edge handler at the right inspects which track the value ended on.

## Example

First, the railway itself: a `Result` type and the adapters.

```typescript
type Result<T, E> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

const andThen =
  <T, U, E>(f: (value: T) => Result<U, E>) =>
  (result: Result<T, E>): Result<U, E> =>
    result.ok ? f(result.value) : result;

const map =
  <T, U, E>(f: (value: T) => U) =>
  (result: Result<T, E>): Result<U, E> =>
    result.ok ? ok(f(result.value)) : result;

const tee =
  <T, E>(f: (value: T) => void) =>
  (result: Result<T, E>): Result<T, E> => {
    if (result.ok) f(result.value);
    return result;
  };

const tryCatch =
  <T, U, E>(f: (value: T) => U, onThrow: (cause: unknown) => E) =>
  (value: T): Result<U, E> => {
    try {
      return ok(f(value));
    } catch (cause) {
      return err(onThrow(cause));
    }
  };

function pipe<A, B>(a: A, ab: (a: A) => B): B;
function pipe<A, B, C>(a: A, ab: (a: A) => B, bc: (b: B) => C): C;
function pipe<A, B, C, D>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D): D;
function pipe<A, B, C, D, E>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E): E;
function pipe<A, B, C, D, E, F>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E, ef: (e: E) => F): F;
function pipe<A, B, C, D, E, F, G>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E, ef: (e: E) => F, fg: (f: F) => G): G;
function pipe(a: unknown, ...fns: Array<(x: unknown) => unknown>): unknown {
  return fns.reduce((acc, fn) => fn(acc), a);
}
```

Next, the domain: one error union and one small function per step.

```typescript
interface OrderLine { sku: string; quantity: number }
interface OrderRequest { customerEmail: string; lines: OrderLine[]; cardToken: string }
interface ReservedOrder extends OrderRequest { reservationId: string }
interface PricedOrder extends ReservedOrder { totalCents: number }
interface Confirmation { orderId: string; chargeId: string; totalCents: number }

type OrderError =
  | { kind: "InvalidEmail"; email: string }
  | { kind: "EmptyCart" }
  | { kind: "OutOfStock"; sku: string; requested: number; available: number }
  | { kind: "PaymentDeclined"; reason: string };

interface Inventory {
  available(sku: string): number;
  reserve(lines: OrderLine[]): string;
}
interface PaymentGateway {
  charge(token: string, amountCents: number): { id: string }; // throws on decline
}
interface PriceList { unitPriceCents(sku: string): number }

const validateEmail = (req: OrderRequest): Result<OrderRequest, OrderError> =>
  /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(req.customerEmail)
    ? ok(req)
    : err({ kind: "InvalidEmail", email: req.customerEmail });

const validateCart = (req: OrderRequest): Result<OrderRequest, OrderError> =>
  req.lines.length > 0 && req.lines.every((l) => l.quantity > 0) ? ok(req) : err({ kind: "EmptyCart" });

const reserveStock =
  (inventory: Inventory) =>
  (req: OrderRequest): Result<ReservedOrder, OrderError> => {
    for (const line of req.lines) {
      const available = inventory.available(line.sku);
      if (available < line.quantity) {
        return err({ kind: "OutOfStock", sku: line.sku, requested: line.quantity, available });
      }
    }
    return ok({ ...req, reservationId: inventory.reserve(req.lines) });
  };

const priceOrder =
  (prices: PriceList) =>
  (order: ReservedOrder): PricedOrder => ({
    ...order,
    totalCents: order.lines.reduce((sum, l) => sum + prices.unitPriceCents(l.sku) * l.quantity, 0),
  });

const chargeCard = (gateway: PaymentGateway) =>
  tryCatch(
    (order: PricedOrder): Confirmation => ({
      orderId: order.reservationId,
      chargeId: gateway.charge(order.cardToken, order.totalCents).id,
      totalCents: order.totalCents,
    }),
    (cause): OrderError => ({
      kind: "PaymentDeclined",
      reason: cause instanceof Error ? cause.message : String(cause),
    }),
  );
```

The workflow now reads like the requirement, and the edge handler is the only place that deals with failure:

```typescript
interface Deps { inventory: Inventory; prices: PriceList; gateway: PaymentGateway; audit: (msg: string) => void }

const placeOrder = (deps: Deps, req: OrderRequest): Result<Confirmation, OrderError> =>
  pipe(
    validateEmail(req),
    andThen(validateCart),
    andThen(reserveStock(deps.inventory)),
    map(priceOrder(deps.prices)),
    tee((o: PricedOrder) => deps.audit(`pricing ${o.reservationId} at ${o.totalCents}`)),
    andThen(chargeCard(deps.gateway)),
  );

function toHttp(result: Result<Confirmation, OrderError>): { status: number; body: unknown } {
  if (result.ok) return { status: 201, body: result.value };
  const e = result.error;
  switch (e.kind) {
    case "InvalidEmail":
      return { status: 400, body: { message: `Invalid email: ${e.email}` } };
    case "EmptyCart":
      return { status: 400, body: { message: "Cart is empty" } };
    case "OutOfStock":
      return { status: 409, body: { sku: e.sku, available: e.available } };
    case "PaymentDeclined":
      return { status: 402, body: { message: e.reason } };
    default: {
      const unreachable: never = e;
      return unreachable;
    }
  }
}

// Usage in a request handler
const response = toHttp(
  placeOrder(deps, { customerEmail: "ana@example.com", lines: [{ sku: "MUG-01", quantity: 2 }], cardToken: "tok_123" }),
);
```

Notice what the pipeline does not contain: no `if` after each step and no `try` around the payment call. If you add a `"FraudSuspected"` case to `OrderError`, the `never` check in `toHttp` fails to compile until you map it.

## When to use

- A workflow chains several steps, more than one of which can fail with a meaningful, expected business error.
- Callers need to distinguish failure kinds (for HTTP status codes, user messages, or retries) and you want the compiler to enforce that every kind is handled.
- You are building a [Functional Core, Imperative Shell](../functional-core-imperative-shell/) design and want the core to return values rather than throw.
- You integrate throwing libraries and want to contain their exceptions at one boundary instead of letting them leak through your domain code.
- Validation and parsing pipelines, where each stage refines the data (see [Parse, Don't Validate](../parse-dont-validate/)).

## When to not use

- The only failures are programmer errors or truly unrecoverable faults (out of memory, corrupted state). Let those throw and crash; wrapping them in `Result` adds ceremony without benefit.
- You need to collect every error rather than stop at the first, as in a form with ten fields. Use an accumulating validation style (an [Applicative Functor](../applicative-functor/) over errors) instead of short-circuiting.
- The flow is one or two steps. A plain `if` is clearer than a combinator library.
- Your team or codebase is firmly exception-based, and a lone island of `Result` would force constant conversion at every boundary.
- Control flow genuinely branches (different steps depending on data, loops, retries). A railway is linear; forcing branching logic into it produces unreadable nested lambdas. Write it as ordinary code that returns a `Result`.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Happy path reads as a list of named domain steps. | Requires a small vocabulary (`andThen`, `map`, `tee`) that newcomers must learn. |
| Every expected failure is visible in the return type. | Error types must be unified, which can mean boilerplate `mapError` calls between subsystems. |
| Exhaustiveness checks catch unhandled failure kinds at compile time. | Stack traces are less useful, because failures are values rather than thrown errors. |
| Steps are small, pure, and trivially unit tested. | Async steps need a parallel set of adapters, or a library that handles promises. |
| Exceptions are contained at explicit boundaries. | Short-circuiting hides later errors, which is wrong for form-style validation. |
| Adding a step is a one-line change. | Overuse turns simple code into point-free puzzles. |

The central tension is visibility versus ceremony. ROP makes failure paths explicit and checkable, which pays off handsomely when there are many of them and they matter to callers. When failures are rare, unrecoverable, or uninteresting, the same explicitness becomes noise. Wlaschin himself wrote a follow-up, "Against Railway-Oriented Programming", warning against using the technique for everything: use it for domain errors, not for every conceivable fault.

## Implementation notes

- **Prefer a library in production.** In TypeScript, neverthrow, fp-ts (`Either` and `TaskEither`), and Effect provide `Result`-like types with async support, good inference, and `pipe`. The hand-rolled version above is fine for learning and for small codebases.
- **Async railways.** Real steps hit databases. Either make every adapter accept `Promise<Result<T, E>>`, or use a dedicated async result type. Do not mix `async` functions that throw with ones that return failures; choose one convention per layer.
- **Errors are data.** Give each error a `kind` discriminator and the fields a caller needs to act. Avoid wrapping a string message alone; you lose the ability to match.
- **Domain errors versus panics.** Keep `tryCatch` narrow. Catching every exception and turning it into `PaymentDeclined` also converts a `TypeError` from a bug into a business outcome. Inspect the cause, and rethrow what you do not recognize.
- **Side effects and ordering.** `tee` runs only on the success track. If you need "always run" behavior (releasing a stock reservation after a failed charge), make that compensation explicit at the edge or in a dedicated step; the railway does not do it for you.
- **Testing.** Test each switch function with inputs that land on each track, then test the pipeline with a stub dependency that fails at each step and assert the right error kind arrives.

## Known uses

- Scott Wlaschin's F# talks and book *Domain Modeling Made Functional* use ROP throughout the order-taking example.
- Rust's `Result` type and the `?` operator implement the same short-circuiting composition in the language itself.
- TypeScript libraries neverthrow, fp-ts, and Effect provide railway-style result types and combinators.
- Haskell's `Either` monad and Scala's `Either` with for-comprehensions are the same idea under monadic names.

## Related patterns

- [Result Type](../result-type/): the two-track data type that ROP composes; ROP is the composition style, Result is the value.
- [Monad](../monad/): `andThen` is monadic bind; ROP is a friendly, domain-first explanation of the `Either` monad.
- [Option Type](../option-type/): a one-track-with-a-gap cousin for absence without an explanation.
- [Function Composition](../function-composition/): ROP is composition, adapted for functions whose output has two shapes.
- [Applicative Functor](../applicative-functor/): the alternative when you need to accumulate all errors instead of stopping at the first.
- [Fail Fast](../fail-fast/): the principle the short-circuiting track enforces.
- [Parse, Don't Validate](../parse-dont-validate/): each step returns a more refined type, which fits a railway naturally.
- [Functional Core, Imperative Shell](../functional-core-imperative-shell/): the edge handler that unwraps the final result belongs in the shell.

## References and further reading

- Scott Wlaschin, "Railway Oriented Programming", fsharpforfunandprofit.com, 2014. The original talk, slides, and article. <https://fsharpforfunandprofit.com/rop/>
- Scott Wlaschin, "Against Railway-Oriented Programming", fsharpforfunandprofit.com, 2019. When not to use the technique. <https://fsharpforfunandprofit.com/posts/against-railway-oriented-programming/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Eugenio Moggi, "Notions of computation and monads", *Information and Computation* 93(1), 1991. The theory behind composing computations with effects such as failure.
- Philip Wadler, "Monads for functional programming", in *Advanced Functional Programming*, Lecture Notes in Computer Science 925, Springer, 1995.
- Rust documentation, "Module std::result". <https://doc.rust-lang.org/std/result/>
- neverthrow, type-safe errors for JavaScript and TypeScript. <https://github.com/supermacro/neverthrow>
- fp-ts documentation. <https://gcanti.github.io/fp-ts/>
- Wikipedia, "Result type". <https://en.wikipedia.org/wiki/Result_type>
