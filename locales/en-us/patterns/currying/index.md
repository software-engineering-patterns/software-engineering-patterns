---
title: Currying
slug: currying
category: functional
kind: pattern
summary: Turn a function that takes several arguments into a chain of functions that each take one argument, so any prefix of the arguments can be supplied early.
aliases:
  - Schönfinkelization
tags:
  - functional-programming
  - arity
  - specialization
  - composition
related:
  - partial-application
  - closure
  - higher-order-function
  - function-composition
  - point-free-style
  - dependency-injection
---

# Currying

## Summary

Currying transforms a function of several arguments, `f(a, b, c)`, into a sequence of one-argument functions, `f(a)(b)(c)`. Each call returns a new function waiting for the next argument until the last one arrives and the result is computed. The payoff is that you can stop at any point in the chain and get a specialized function for free, which fits neatly into `map`, `filter`, and composition pipelines that expect one-argument functions.

## Also known as

Schönfinkelization, after Moses Schönfinkel, who used the technique in 1924, before Haskell Curry developed it further in combinatory logic. The name "currying" is usually credited to Christopher Strachey.

## Intent

Make every multi-argument function usable as a one-argument function, so that configuration-like arguments can be fixed early, the remaining function can be passed to higher-order functions and composed with others, and specialization needs no extra helper.

## Problem

A clinic's scheduling service has a function that checks whether an appointment fits on a practitioner's calendar:

```typescript
function fitsCalendar(calendar: Calendar, durationMinutes: number, start: Date): boolean {
  /* checks working hours, existing bookings, and buffers */
}
```

The booking page needs to show every free 30-minute slot for Dr. Okafor today, and the rescheduling job needs every free 60-minute slot across a week for several practitioners. Both start with a list of candidate start times and filter it. Because `fitsCalendar` takes three arguments and `filter` passes one, every call site writes an adapter:

```typescript
const free30 = candidates.filter((start) => fitsCalendar(okafor, 30, start));
const free60 = candidates.filter((start) => fitsCalendar(calendar, 60, start));
```

That is tolerable once. In a codebase with dozens of such functions (`formatMoney(locale, currency, cents)`, `hasPermission(policy, role, action)`, `priceFor(rateTable, zone, weight)`), the arrow-function adapters multiply, and the same "fix the first arguments" step is written by hand in every place. The adapters also obscure intent: the reader has to check which argument the lambda's parameter lands in.

## Context and forces

- **Higher-order functions expect unary functions.** `map`, `filter`, `then`, and `pipe` call their function argument with one value.
- **Arguments have different lifetimes.** A calendar or a currency is known early and changes rarely; a start time or an amount changes on every call.
- **Specialization should be cheap.** Deriving "the 30-minute checker for Dr. Okafor" should not require a new named function every time.
- **Argument order becomes a design decision.** Currying only helps if the arguments most likely to be fixed come first.
- **TypeScript and JavaScript are not curried by default.** Unlike Haskell or F#, every function takes all its arguments at once, so currying is a style you opt into, and it has to coexist with ordinary code.
- **Readability varies by team.** `f(a)(b)(c)` looks natural to someone who writes Haskell and odd to someone who does not.

## Solution

Write (or convert) the function so that it takes its first argument and returns a function that takes the next, and so on:

```typescript
const fitsCalendar = (calendar: Calendar) => (durationMinutes: number) => (start: Date): boolean => { /* ... */ };
```

Each intermediate function remembers the arguments supplied so far through a [Closure](../closure/). Calling it with all arguments, `fitsCalendar(cal)(30)(start)`, gives the same result as the uncurried version. Calling it with some arguments gives a specialized function you can name, store, or pass along.

Order parameters from most stable to least stable: configuration and dependencies first, data last. This "data-last" convention is what makes curried functions compose: the final, varying argument is the one that flows through a pipeline.

The participants are:

- **Curried function**: a chain of one-argument functions.
- **Specialized function**: the result of applying some prefix of the arguments.
- **Curry helper** (optional): a [Higher-Order Function](../higher-order-function/) such as `curry3` that converts an existing multi-argument function into curried form.
- **Consumer**: a higher-order function or pipeline that calls the specialized function with the final argument.

### Currying versus partial application

The two are easy to confuse because they are often used together. Currying is a transformation of a function's shape: it turns one `n`-argument function into `n` nested one-argument functions, and it fixes no values. [Partial Application](../partial-application/) is the act of fixing some arguments of a function to produce a function of the remaining ones. Calling a curried function with its first argument is a partial application, which is why currying makes partial application effortless. You can, however, partially apply an uncurried function directly, with `bind` or a `partial` helper, without ever currying it.

## Structure

```mermaid
flowchart LR
    F["fitsCalendar(calendar)(minutes)(start)"] --> C1["fitsCalendar(okafor)"]
    C1 -- "returns fn of minutes" --> C2["forOkafor(30)"]
    C2 -- "returns fn of start" --> C3["fits30(start)"]
    C3 -- "returns" --> R[boolean]
    C2 -. "passed to" .-> Filter["candidates.filter(fits30)"]
```

Each box is one call, and each call returns a function until the last argument arrives. The dotted line shows the typical use: stop one step early and hand the specialized function to `filter`, which supplies the final argument for every candidate.

## Example

First, the domain and a curried availability check. The arguments are ordered by stability: the calendar outlives the duration, which outlives any one start time.

```typescript
interface Booking { start: Date; end: Date }

interface Calendar {
  practitionerId: string;
  workdayStartHour: number; // local hour, 0..23
  workdayEndHour: number;
  bufferMinutes: number;
  bookings: readonly Booking[];
}

const MINUTE = 60_000;
const addMinutes = (date: Date, minutes: number) => new Date(date.getTime() + minutes * MINUTE);

export const fitsCalendar =
  (calendar: Calendar) =>
  (durationMinutes: number) =>
  (start: Date): boolean => {
    const end = addMinutes(start, durationMinutes);
    const closing = new Date(start);
    closing.setHours(calendar.workdayEndHour, 0, 0, 0);
    const withinHours = start.getHours() >= calendar.workdayStartHour && end <= closing;
    const clashes = calendar.bookings.some(
      (b) =>
        start < addMinutes(b.end, calendar.bufferMinutes) &&
        end > addMinutes(b.start, -calendar.bufferMinutes),
    );
    return withinHours && !clashes;
  };

export const candidateStarts = (day: Date, stepMinutes: number): Date[] => {
  const first = new Date(day);
  first.setHours(0, 0, 0, 0);
  return Array.from({ length: (24 * 60) / stepMinutes }, (_, i) => addMinutes(first, i * stepMinutes));
};
```

Using it, the specialization happens by simply stopping early. No adapter lambdas, and the names say what each function is for:

```typescript
const okafor: Calendar = {
  practitionerId: "pr-okafor",
  workdayStartHour: 9,
  workdayEndHour: 17,
  bufferMinutes: 10,
  bookings: [{ start: new Date("2026-12-14T10:00:00"), end: new Date("2026-12-14T11:00:00") }],
};

const forOkafor = fitsCalendar(okafor);
const okaforFits30 = forOkafor(30);
const okaforFits60 = forOkafor(60);

const day = new Date("2026-12-14T00:00:00");
const slots = candidateStarts(day, 15);

const free30 = slots.filter(okaforFits30);
const free60 = slots.filter(okaforFits60);
console.log(free30.map((d) => d.toTimeString().slice(0, 5)));
// ["09:00", "09:15", "11:15", "11:30", ..., "16:30"]
```

The first free slot after the 10:00 booking is 11:15, because the 10-minute buffer pushes the earliest start to 11:10, and candidates are every 15 minutes. The 09:15 slot ends at 09:45, which clears the 09:50 buffer edge.

Often you already have ordinary multi-argument functions and cannot change their signatures. A typed curry helper converts them. Fixed-arity helpers are simpler to type and read than a fully generic variadic `curry`:

```typescript
export const curry2 =
  <A, B, R>(fn: (a: A, b: B) => R) =>
  (a: A) =>
  (b: B): R =>
    fn(a, b);

export const curry3 =
  <A, B, C, R>(fn: (a: A, b: B, c: C) => R) =>
  (a: A) =>
  (b: B) =>
  (c: C): R =>
    fn(a, b, c);

// An existing, uncurried helper from the billing module.
function formatMoney(locale: string, currency: string, cents: number): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
}

const money = curry3(formatMoney);
const usd = money("en-US")("USD");
const eur = money("de-DE")("EUR");

const invoiceTotals = [12_500, 9_990, 450];
console.log(invoiceTotals.map(usd)); // ["$125.00", "$99.90", "$4.50"]
console.log(eur(12_500));            // "125,00 €"
```

`invoiceTotals.map(usd)` is safe here because `usd` takes exactly one parameter, so the index and array that `map` also passes are ignored. If `usd` had an optional second parameter, they would leak into it.

## When to use

- Functions that take configuration or dependencies plus data, where the configuration is fixed far earlier than the data arrives: formatters, validators, pricing rules, permission checks.
- Building specialized functions for `map`, `filter`, `sort`, event handlers, or composition pipelines that expect one argument.
- Libraries or modules written in a consistent functional style, with data-last argument order, where currying is the house convention.
- Code that composes heavily, where curried, data-last functions make [Function Composition](../function-composition/) and [Point-Free Style](../point-free-style/) work without adapters.

## When to not use

- Most functions in a typical TypeScript codebase are called with all their arguments at once. Currying those only adds parentheses.
- Functions with optional parameters, default values, overloads, or rest parameters. Currying needs a fixed number of arguments to know when to stop, and these features blur that.
- Public APIs consumed by developers who expect ordinary signatures. Curried exports surprise callers and produce confusing errors when called the usual way (`fitsCalendar(cal, 30, start)` silently returns a function).
- When you need to fix arguments in the middle or at the end. Currying fixes a prefix only. [Partial Application](../partial-application/) with a helper or an arrow function handles arbitrary positions.
- When fixing a dependency once for a whole module is the real need. [Dependency Injection](../dependency-injection/) through a constructor or factory is clearer for long-lived collaborators.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Specialization by stopping early, with no extra helpers | Calling with all arguments at once silently returns a function instead of an error |
| Fits naturally into `map`, `filter`, and pipelines | Forces a parameter order; the wrong order makes currying useless |
| Encourages data-last APIs that compose well | Stack traces fill with anonymous nested functions |
| Types stay precise with simple fixed-arity helpers | Generic variadic `curry` types are complex and slow down the type checker |
| Makes configuration explicit in a function's shape | Unfamiliar to many TypeScript developers; reviewers may find `f(a)(b)(c)` odd |

The central tension is between composability and conventionality. In Haskell or F#, every function is curried and the language is built around it, so there is no tension at all. In TypeScript, currying is a dialect. It pays off inside modules where functions are routinely specialized and composed, and it costs clarity at boundaries where other code expects normal signatures. A practical rule: curry deliberately, inside functional modules, with data last; keep exported, widely used functions uncurried, and let callers partially apply them when they want to.

## Implementation notes

- **Order arguments by stability.** Dependencies and configuration first, data last. If you find yourself wanting to fix the last argument, the order is wrong or you need partial application instead.
- **Prefer fixed-arity helpers.** `curry2` and `curry3` are easy to type and understand. Variadic curry types built on conditional types and tuple inference work, but produce error messages few people can read.
- **Watch `Function.length`.** Runtime curry helpers in libraries such as Lodash and Ramda use the function's declared parameter count. Default and rest parameters are not counted, so currying such functions stops too early.
- **Beware loose currying.** Libraries such as Ramda accept `f(a, b)(c)` and `f(a)(b, c)` as well as `f(a)(b)(c)`. That flexibility is convenient but makes types harder and lets mistakes slide.
- **Avoid curried methods that use `this`.** Each nested arrow function captures `this` lexically, which is usually what you want; a nested `function` expression does not, which usually is not.
- **Name partial results.** `forOkafor` and `okaforFits30` are worth naming. A chain like `fitsCalendar(okafor)(30)(start)` inline at every call site defeats the purpose.
- **Testing.** Test the fully applied function with ordinary inputs. Currying adds no logic of its own, so there is little to test beyond one or two specialization checks.

## Known uses

- Haskell, ML, OCaml, and F# curry every function by default: a function "of two arguments" is a function returning a function.
- Ramda curries all of its functions automatically and puts data last, specifically to support composition.
- Lodash provides `_.curry`, and its `lodash/fp` build offers auto-curried, data-last versions of its utilities.
- The [lambda calculus](https://en.wikipedia.org/wiki/Lambda_calculus), where every function takes exactly one argument, relies on currying to express functions of several arguments.
- fp-ts and Effect use data-last, curried signatures for most operators so they work with their `pipe` functions.

## Related patterns

- [Partial Application](../partial-application/): fixing some arguments to get a function of fewer arguments; currying makes it automatic for prefixes.
- [Closure](../closure/): the mechanism that lets each curried step remember earlier arguments.
- [Higher-Order Function](../higher-order-function/): a curried function is a function that returns functions.
- [Function Composition](../function-composition/): curried, data-last functions slot straight into pipelines.
- [Point-Free Style](../point-free-style/): defining functions without naming their data argument, which depends on currying.
- [Dependency Injection](../dependency-injection/): the object-oriented way to fix long-lived dependencies, often clearer than curried parameters for services.

## References and further reading

- Wikipedia, "Currying". <https://en.wikipedia.org/wiki/Currying>
- Moses Schönfinkel, "Über die Bausteine der mathematischen Logik", *Mathematische Annalen* 92, 1924. <https://en.wikipedia.org/wiki/Moses_Sch%C3%B6nfinkel>
- Haskell B. Curry and Robert Feys, *Combinatory Logic*, volume 1, North-Holland, 1958.
- Christopher Strachey, "Fundamental Concepts in Programming Languages", lecture notes, 1967; republished in *Higher-Order and Symbolic Computation* 13, 2000.
- HaskellWiki, "Currying". <https://wiki.haskell.org/Currying>
- Scott Wlaschin, "Currying", F# for Fun and Profit. <https://fsharpforfunandprofit.com/posts/currying/>
- Brian Lonsdorf, *Professor Frisby's Mostly Adequate Guide to Functional Programming*, chapter 4, "Currying". <https://github.com/MostlyAdequate/mostly-adequate-guide>
- Kyle Simpson, *Functional-Light JavaScript*, 2017, chapter 3, "Managing Function Inputs". <https://github.com/getify/Functional-Light-JS>
- Ramda documentation. <https://ramdajs.com/docs/>
