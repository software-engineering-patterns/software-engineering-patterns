---
title: Applicative Functor
slug: applicative-functor
category: functional
kind: pattern
summary: A functor that can also lift plain values and combine several independent wrapped values with one function, so you can validate many fields at once and collect every error, or run independent effects side by side.
aliases:
  - Applicative
  - Idiom
tags:
  - functional-programming
  - type-classes
  - validation
  - composition
related:
  - functor
  - monad
  - monoid
  - result-type
  - option-type
  - parse-dont-validate
  - railway-oriented-programming
  - future-and-promise
---

# Applicative Functor

## Summary

An applicative functor is a [Functor](../functor/) with two extra powers: it can put a plain value into its context (`of`, also called `pure`), and it can apply a function to several wrapped values at once (`ap`, or its friendlier forms `map2` and "combine a record"). Because the wrapped values are independent of each other, an applicative can look at all of them before deciding the outcome. That is what lets a form validator report every invalid field in one pass, and lets `Promise.all` start every request at the same time.

## Also known as

Applicative; idiom (the name Conor McBride and Ross Paterson used in their original paper). The core operation is called `ap`, `<*>`, `zip`, `product`, `map2`, or `liftA2` depending on the library.

## Intent

Combine any number of independent computations that each live in a context (may fail, may be absent, runs asynchronously, needs configuration) using one ordinary function, without the computations having to know about each other and without forcing them into a sequence.

## Problem

Consider the signup endpoint of a business-to-business software product. A new customer submits a form with an email address, a company name, a tax identifier, and a number of seats. Each field has its own parsing rules. The first implementation validates them one after another and returns on the first problem:

```typescript
function parseSignup(form: Record<string, string>) {
  const email = parseEmail(form.email);
  if (!email.ok) return email;
  const company = parseCompanyName(form.companyName);
  if (!company.ok) return company;
  const seats = parseSeats(form.seats);
  if (!seats.ok) return seats;
  // ...
}
```

The customer types a bad email and a seat count of zero, submits, sees "Enter a valid email address", fixes it, submits again, and only then learns about the seat count. Support tickets and abandoned signups follow. The early-return chain is sequencing steps that do not depend on each other: checking the seat count does not need the email. Yet a short-circuiting [Result Type](../result-type/) chain, or a [Monad](../monad/) in general, must stop at the first failure, because the next step might need the previous value.

The same mistake shows up with async code. A checkout page awaits the cart, then the customer profile, then shipping options, one after another, even though none of those requests needs the others' answers. Latency adds up for no reason.

## Context and forces

- **Many inputs, one output.** A signup, an order, or a configuration object is built from several parts, each produced in a context.
- **The parts are independent.** No part needs another part's value to be computed.
- **Users want all the feedback at once.** Reporting one error per round trip is slow and frustrating.
- **Independent effects can overlap.** Independent requests can run concurrently; independent validations can all run.
- **Short-circuiting is still right sometimes.** When the second step needs the first step's value, you must sequence, and that is a monad's job.
- **Errors must be combinable.** To collect several failures, you need a way to merge them, usually concatenating lists, which is a [Monoid](../monoid/) (strictly, a semigroup).

## Solution

Extend a functor with two operations:

- `of<A>(a: A): F<A>` puts a plain value into the context with no effect: a successful validation, a resolved promise, a present optional.
- `ap<A, B>(ff: F<(a: A) => B>, fa: F<A>): F<B>` applies a wrapped function to a wrapped value. Crucially, both arguments are already computed before `ap` runs, so `ap` can inspect both. A validation `ap` that sees two failures can keep both.

From these you derive the ergonomic forms. `map2(fa, fb, f)` combines two values; a "combine record" helper (often called `sequenceS`, `zipOrAccumulate`, or `mapN`) turns an object of wrapped fields into a wrapped object. `Promise.all` is this helper for promises.

The laws (identity, composition, homomorphism, interchange) boil down to one practical promise: `of` adds no effects, and combining is associative, so the grouping of your fields does not change the result.

The participants are:

- **The applicative type** `F<A>`, for example `Validation<A>` or `Promise<A>`.
- **`of`**, which lifts a plain value.
- **`ap`** or **`map2`**, which combines independent wrapped values.
- **The combining function**, often a plain constructor, that builds the result from the unwrapped parts.
- **An error semigroup** (for validation), which says how two failures merge.

The key difference from a monad is that the structure of the computation is fixed before any value is known. That is a limitation (no step can depend on an earlier result) and also the source of every advantage: error accumulation, parallelism, and static analysis of what a computation will do.

## Structure

```mermaid
flowchart LR
    E["parseEmail(raw)"] --> C{"combine"}
    N["parseCompanyName(raw)"] --> C
    T["parseTaxId(raw)"] --> C
    S["parseSeats(raw)"] --> C
    C -- "all valid" --> OK["Validation of Signup: valid"]
    C -- "any invalid" --> ERR["Validation of Signup: every error, merged"]
```

Each parser runs on its own input and produces a wrapped result. None of the arrows connects one parser to another. The combine step receives all four results together; if every one succeeded it applies the constructor to the four values, and if any failed it merges all the failures. Compare this with a monadic chain, which would be a single line of boxes where each box waits for the previous one.

## Example

A `Validation` type with an applicative `ap` that accumulates errors:

```typescript
interface FieldError {
  field: string;
  message: string;
}

type Validation<A> =
  | { readonly ok: true; readonly value: A }
  | { readonly ok: false; readonly errors: readonly FieldError[] };

const valid = <A>(value: A): Validation<A> => ({ ok: true, value });
const invalid = (field: string, message: string): Validation<never> => ({
  ok: false,
  errors: [{ field, message }],
});

const map = <A, B>(va: Validation<A>, f: (a: A) => B): Validation<B> =>
  va.ok ? valid(f(va.value)) : va;

// Both arguments are already evaluated, so ap can keep both sets of errors.
const ap = <A, B>(vf: Validation<(a: A) => B>, va: Validation<A>): Validation<B> => {
  if (vf.ok && va.ok) return valid(vf.value(va.value));
  return { ok: false, errors: [...(vf.ok ? [] : vf.errors), ...(va.ok ? [] : va.errors)] };
};
```

`ap` is the primitive, but application code rarely calls it directly. A record combinator built on the same idea is much friendlier:

```typescript
type Validated<R> = { [K in keyof R]: Validation<R[K]> };

function combine<R extends object>(fields: Validated<R>): Validation<R> {
  const errors: FieldError[] = [];
  const out: Partial<R> = {};
  for (const key of Object.keys(fields) as (keyof R)[]) {
    const field = fields[key];
    if (field.ok) out[key] = field.value;
    else errors.push(...field.errors);
  }
  return errors.length > 0 ? { ok: false, errors } : valid(out as R);
}
```

Now the field parsers. Each one is small, independent, and testable alone, in the spirit of [Parse, Don't Validate](../parse-dont-validate/):

```typescript
interface Signup {
  email: string;
  companyName: string;
  taxId: string;
  seats: number;
}

const parseEmail = (raw: string): Validation<string> => {
  const email = raw.trim().toLowerCase();
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? valid(email) : invalid("email", "Enter a valid email address");
};

const parseCompanyName = (raw: string): Validation<string> => {
  const name = raw.trim();
  return name.length >= 2 && name.length <= 120 ? valid(name) : invalid("companyName", "Company name must be 2 to 120 characters");
};

const parseTaxId = (raw: string): Validation<string> => {
  const id = raw.replace(/[\s-]/g, "").toUpperCase();
  return /^[A-Z0-9]{8,15}$/.test(id) ? valid(id) : invalid("taxId", "Tax ID must be 8 to 15 letters or digits");
};

const parseSeats = (raw: string): Validation<number> => {
  const seats = Number(raw);
  return Number.isInteger(seats) && seats >= 1 && seats <= 500
    ? valid(seats)
    : invalid("seats", "Seats must be a whole number from 1 to 500");
};

function parseSignup(form: Record<string, string | undefined>): Validation<Signup> {
  return combine<Signup>({
    email: parseEmail(form.email ?? ""),
    companyName: parseCompanyName(form.companyName ?? ""),
    taxId: parseTaxId(form.taxId ?? ""),
    seats: parseSeats(form.seats ?? ""),
  });
}

const result = parseSignup({ email: "ana@", companyName: "Northwind Traders", taxId: "DE 123456789", seats: "0" });
// { ok: false, errors: [
//   { field: "email", message: "Enter a valid email address" },
//   { field: "seats", message: "Seats must be a whole number from 1 to 500" } ] }
```

The customer sees both problems at once. For contrast, here is the same combination with `ap` and a curried constructor, which is how the pattern looks in languages with an `<*>` operator:

```typescript
const makeSignup = (email: string) => (companyName: string) => (taxId: string) => (seats: number): Signup =>
  ({ email, companyName, taxId, seats });

const viaAp = ap(ap(ap(map(parseEmail("ana@northwind.example"), makeSignup), parseCompanyName("Northwind")), parseTaxId("DE123456789")), parseSeats("25"));
```

Promises have the same shape. `Promise.all` is the record combinator for async values: every request starts immediately, and the constructor runs once all have arrived.

```typescript
interface CheckoutPage {
  cart: { lines: number };
  profile: { name: string };
  shippingOptions: string[];
}

declare function fetchCart(id: string): Promise<CheckoutPage["cart"]>;
declare function fetchProfile(id: string): Promise<CheckoutPage["profile"]>;
declare function fetchShippingOptions(country: string): Promise<string[]>;

async function loadCheckout(cartId: string, customerId: string, country: string): Promise<CheckoutPage> {
  const [cart, profile, shippingOptions] = await Promise.all([
    fetchCart(cartId),
    fetchProfile(customerId),
    fetchShippingOptions(country),
  ]);
  return { cart, profile, shippingOptions };
}
```

## When to use

- You validate several independent fields or documents and want to report every error at once (forms, CSV imports, configuration files, API request bodies).
- You need several independent async values and want them fetched concurrently rather than one after another.
- You want to build a value from parts that each may be absent, and the result should be present only when every part is.
- You want a computation whose shape is known in advance so a library can analyze it, batch it, or print help for it, as command-line parsers and data loaders do.
- You already have a [Functor](../functor/) and need to combine two or more of its values, not just transform one.

## When to not use

- A later step needs an earlier step's value: look up the customer, then use the customer's region to pick a tax rule. That is sequencing; use [Monad](../monad/) (`flatMap`) or [Railway-Oriented Programming](../railway-oriented-programming/).
- Failing fast is the desired behavior, for example when the first error makes the remaining checks expensive or meaningless (a missing auth token means there is no point validating the payload).
- The "independent" async calls share a rate limit or a connection pool that cannot take them all at once. `Promise.all` will fire them together; you may need a concurrency limit instead.
- There is only one wrapped value. A plain [Functor](../functor/) `map` is enough.
- The error type cannot be merged meaningfully. Accumulation needs a sensible way to combine two failures.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Collects every error in one pass instead of stopping at the first | Cannot express steps that depend on earlier results |
| Independent effects can run concurrently | Curried `ap` style is unfamiliar and hard to read in TypeScript |
| The computation's shape is static, so tools can inspect, batch, or document it | Requires a way to combine errors, which adds design work |
| Parsers stay small, independent, and reusable | Mixing accumulating and short-circuiting code takes care at the boundaries |
| Plain constructors combine wrapped parts without new glue code | Validation types usually lack a lawful `flatMap` that agrees with their `ap` |

The central tension is power versus insight. A monad can do more, because each step can decide what happens next. An applicative can do less, and that is precisely why it can promise more: every part runs, every error is visible, every independent request can overlap. A good rule is to use the least powerful abstraction that fits. Reach for the applicative when parts are independent, and switch to the monad at the exact point where one part starts to depend on another.

## Implementation notes

- **Validation is applicative, not monadic.** A type that accumulates errors in `ap` cannot have a `flatMap` that agrees with it, because `flatMap` must stop when it has no value to pass on. Libraries handle this by keeping `Validation` and `Result` as separate types, or by offering a separate accumulating combinator on `Result`.
- **Use a non-empty error list.** Typing failures as a non-empty array makes "invalid with zero errors" unrepresentable. Cats calls this `ValidatedNel`.
- **Mix styles deliberately.** Parse each field applicatively, then run cross-field rules (password confirmation matches, end date after start date) monadically on the combined value.
- **`Promise.all` fails fast on the first rejection.** It is applicative for promises, but it does not accumulate errors; use `Promise.allSettled` and fold the results if you need every failure.
- **Every monad gives you an applicative for free**, but that derived `ap` sequences effects and stops at the first failure. Error accumulation and parallelism come from a deliberately different `ap`.
- **Test independence.** A useful test feeds every field an invalid value and asserts that the error list has one entry per field.

## Known uses

- Haskell's `Applicative` type class in `base`, plus the `ApplicativeDo` language extension, which lets do-notation compile to applicative operations when steps are independent.
- optparse-applicative, a Haskell command-line parser whose applicative structure lets it generate help text before parsing anything.
- Cats `Validated` and `ValidatedNel` in Scala, and Arrow's `zipOrAccumulate` in Kotlin, for error-accumulating validation.
- fp-ts `sequenceS` and `sequenceT` with an accumulating validation instance.
- Facebook's Haxl library, which uses the applicative structure of data fetches to batch and parallelize them.
- JavaScript's `Promise.all`.

## Related patterns

- [Functor](../functor/): the foundation; an applicative is a functor that can also combine several values.
- [Monad](../monad/): more powerful sequencing where each step can depend on the last, at the cost of short-circuiting and serial execution.
- [Monoid](../monoid/): the algebra used to merge errors when validation accumulates them.
- [Result Type](../result-type/): the short-circuiting, monadic cousin of validation.
- [Option Type](../option-type/): combining several optionals applicatively yields a value only when all are present.
- [Parse, Don't Validate](../parse-dont-validate/): the design stance that turns each field parser into a typed, independent unit.
- [Railway-Oriented Programming](../railway-oriented-programming/): the sequential, fail-fast style that complements applicative validation.
- [Future and Promise](../future-and-promise/): `Promise.all` is the applicative combinator for futures.

## References and further reading

- Conor McBride and Ross Paterson, "Applicative programming with effects", *Journal of Functional Programming*, 18(1), Cambridge University Press, 2008. The paper that introduced the abstraction.
- Brent Yorgey, "The Typeclassopedia", *The Monad.Reader*, Issue 13, 2009. <https://wiki.haskell.org/Typeclassopedia>
- Simon Marlow, Louis Brandy, Jonathan Coens, and Jon Purdy, "There is no fork: an abstraction for efficient, concurrent, and concise data access", *Proceedings of ICFP 2014*, ACM, 2014. The Haxl paper.
- Andrey Mokhov, Neil Mitchell, and Simon Peyton Jones, "Build systems à la carte", *Proceedings of the ACM on Programming Languages*, 2(ICFP), 2018. Contrasts applicative (static) and monadic (dynamic) dependencies.
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Haskell `base` library documentation, "Control.Applicative". <https://hackage.haskell.org/package/base/docs/Control-Applicative.html>
- Typelevel Cats documentation, "Validated". <https://typelevel.org/cats/datatypes/validated.html>
- MDN Web Docs, "Promise.all()". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all>
- Wikipedia, "Applicative functor". <https://en.wikipedia.org/wiki/Applicative_functor>
