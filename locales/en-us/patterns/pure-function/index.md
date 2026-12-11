---
title: Pure Function
slug: pure-function
category: functional
kind: pattern
summary: A function whose result depends only on its arguments and which changes nothing outside itself, so the same input always gives the same output.
aliases:
  - Side-effect-free function
  - Calculation
tags:
  - functional-programming
  - referential-transparency
  - testability
  - side-effects
related:
  - functional-core-imperative-shell
  - immutable-object
  - memoization
  - higher-order-function
  - function-composition
  - reducer
  - command-query-separation
  - mutable-data
---

# Pure Function

## Summary

A pure function computes its result from its arguments and nothing else, and it has no observable effect on the world while doing so: no writes to shared state, no I/O, no mutation of its inputs. Call it twice with the same arguments and you get the same answer twice. That single guarantee makes the function trivial to test, safe to cache, safe to run in parallel, and easy to reason about in isolation.

## Also known as

Side-effect-free function. Eric Normand's *Grokking Simplicity* calls pure functions "calculations", in contrast to "actions" (code whose result depends on when or how often it runs) and plain "data".

## Intent

Separate the part of a program that decides what should happen from the part that makes it happen, so the deciding part can be understood, tested, and reused without a database, a clock, a network, or a particular order of calls.

## Problem

Consider a function that prices an order for a subscription business. It looks harmless:

```typescript
async function priceOrder(order: Order): Promise<number> {
  const customer = await db.customers.find(order.customerId);
  let total = 0;
  for (const line of order.lines) {
    if (new Date().getMonth() === 11) line.unitPriceCents *= 0.9; // December sale
    total += line.unitPriceCents * line.quantity;
  }
  if (customer.loyaltyTier === "gold") total *= 0.95;
  metrics.increment("orders.priced");
  order.totalCents = Math.round(total);
  return order.totalCents;
}
```

The business rule (a December discount, then a loyalty discount) is about eight lines. Everything else is entanglement. The result depends on the database, on the system clock, and on whatever the caller left in `order.lines`. It mutates the order's line prices, so calling it twice in December discounts twice. It bumps a metric, so a retry inflates your dashboards. To test the December rule you need a database fixture, a way to fake the date, and a metrics stub, and the test still breaks the moment someone reuses the order object.

When a bug report says "gold customers were overcharged on the 31st", you cannot answer by reading the function. You have to reconstruct the state of the world at the time.

## Context and forces

- **Programs must have effects.** A system that reads nothing and writes nothing is useless. The goal is to place effects, not to abolish them.
- **Business rules change most often.** Pricing, eligibility, and scheduling logic is where most edits and most bugs land, so that code benefits most from being easy to test.
- **Hidden inputs defeat reasoning.** A function that reads the clock, a global, or a singleton has more inputs than its signature admits.
- **Hidden outputs defeat reuse.** A function that mutates its arguments or writes to a log cannot be called speculatively, twice, or in parallel without consequences.
- **Concurrency multiplies the cost of shared state.** Code that touches nothing shared needs no locks.
- **Copying has a price.** Avoiding mutation means building new values, which costs allocation and, in hot loops, measurable time.

## Solution

Write the decision logic as functions that satisfy two rules:

1. **Determinism.** The return value depends only on the arguments. No reading of globals, mutable module state, the clock, random number generators, environment variables, or I/O.
2. **No side effects.** The function changes nothing observable outside its own local variables: it does not mutate its arguments, write files, send requests, log, or throw exceptions that depend on hidden state.

A function that meets both rules is [referentially transparent](https://en.wikipedia.org/wiki/Referential_transparency): you can replace any call with its result without changing the program's meaning. That property is what lets you cache it ([Memoization](../memoization/)), reorder it, run it on another thread, or delete a call whose result is unused.

The participants are:

- **Pure core functions**: the calculations, receiving everything they need as arguments and returning new values.
- **Inputs as values**: data passed in, ideally immutable (see [Immutable Object](../immutable-object/)), including the things that used to be hidden, such as "now" or a random seed.
- **Impure shell**: the thin outer code that gathers inputs (queries, clock reads, requests), calls the pure core, and performs the resulting effects. Gary Bernhardt named this arrangement [Functional Core, Imperative Shell](../functional-core-imperative-shell/).

Purity is a property of what a caller can observe. A function may use a local mutable array or a `for` loop internally and still be pure, as long as nothing outside can tell.

## Structure

```mermaid
flowchart LR
    subgraph Shell["Impure shell"]
        A[Load customer and order] --> B[Read clock]
        E[Save priced order] --> F[Emit metric]
    end
    subgraph Core["Pure core"]
        C["priceOrder(order, customer, now)"]
    end
    B --> C
    A --> C
    C -- "PricedOrder (new value)" --> E
```

The shell does all the reading first, hands plain values to the pure function, receives a new value back, and then does all the writing. The arrows into the core carry every input the calculation needs, including the time. Nothing inside the core points outward except its return value.

## Example

The pricing rules become a set of small pure functions that take a `now` argument instead of calling `new Date()` and return a new priced order instead of mutating the input.

```typescript
type LoyaltyTier = "none" | "silver" | "gold";

interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

interface Order {
  readonly id: string;
  readonly customerId: string;
  readonly lines: readonly OrderLine[];
}

interface Customer {
  readonly id: string;
  readonly loyaltyTier: LoyaltyTier;
}

interface PricedLine extends OrderLine {
  readonly discountedUnitCents: number;
  readonly lineTotalCents: number;
}

interface PricedOrder {
  readonly orderId: string;
  readonly lines: readonly PricedLine[];
  readonly subtotalCents: number;
  readonly loyaltyDiscountCents: number;
  readonly totalCents: number;
}

const LOYALTY_RATE: Readonly<Record<LoyaltyTier, number>> = { none: 0, silver: 0.02, gold: 0.05 };

export function seasonalRate(now: Date): number {
  return now.getUTCMonth() === 11 ? 0.1 : 0;
}

export function priceLine(line: OrderLine, seasonal: number): PricedLine {
  const discountedUnitCents = Math.round(line.unitPriceCents * (1 - seasonal));
  return { ...line, discountedUnitCents, lineTotalCents: discountedUnitCents * line.quantity };
}

export function priceOrder(order: Order, customer: Customer, now: Date): PricedOrder {
  const seasonal = seasonalRate(now);
  const lines = order.lines.map((line) => priceLine(line, seasonal));
  const subtotalCents = lines.reduce((sum, l) => sum + l.lineTotalCents, 0);
  const loyaltyDiscountCents = Math.round(subtotalCents * LOYALTY_RATE[customer.loyaltyTier]);
  return {
    orderId: order.id,
    lines,
    subtotalCents,
    loyaltyDiscountCents,
    totalCents: subtotalCents - loyaltyDiscountCents,
  };
}
```

`LOYALTY_RATE` is a module-level constant, which is fine: purity forbids depending on state that can change, not on fixed values. The shell owns every effect and runs them in a clear order:

```typescript
interface Deps {
  loadOrder(id: string): Promise<Order>;
  loadCustomer(id: string): Promise<Customer>;
  savePricing(priced: PricedOrder): Promise<void>;
  clock(): Date;
  metrics: { increment(name: string): void };
}

export async function handlePriceOrder(orderId: string, deps: Deps): Promise<PricedOrder> {
  const order = await deps.loadOrder(orderId);
  const customer = await deps.loadCustomer(order.customerId);
  const priced = priceOrder(order, customer, deps.clock()); // the only line with business rules
  await deps.savePricing(priced);
  deps.metrics.increment("orders.priced");
  return priced;
}
```

Testing the rules now needs no fixtures, fakes, or async code. A table of inputs and expected outputs is the whole test:

```typescript
import assert from "node:assert/strict";

const order: Order = {
  id: "ord-1001",
  customerId: "cus-7",
  lines: [
    { sku: "TEA-OOLONG", quantity: 2, unitPriceCents: 1_250 },
    { sku: "MUG-STONE", quantity: 1, unitPriceCents: 1_800 },
  ],
};
const gold: Customer = { id: "cus-7", loyaltyTier: "gold" };

const december = priceOrder(order, gold, new Date("2026-12-31T23:00:00Z"));
assert.equal(december.subtotalCents, 3_870); // 1125*2 + 1620
assert.equal(december.loyaltyDiscountCents, 194);
assert.equal(december.totalCents, 3_676);

const june = priceOrder(order, gold, new Date("2026-06-15T12:00:00Z"));
assert.equal(june.totalCents, 4_085);

// Calling it again changes nothing: same inputs, same output, input untouched.
assert.deepEqual(priceOrder(order, gold, new Date("2026-06-15T12:00:00Z")), june);
assert.equal(order.lines[0].unitPriceCents, 1_250);
```

The "overcharged on the 31st" bug report is now a one-line test: pass the customer, the order, and the timestamp from the log. Notice too that the test exposes a real question the old code hid: should the December check use UTC or the customer's time zone? Because `now` is an explicit argument, the decision is visible in the signature instead of buried in a call to `new Date()`.

## When to use

- Business rules: pricing, tax, discounts, eligibility, scheduling, routing, validation, and permission checks.
- Data transformation: mapping API payloads to domain objects, formatting, parsing, aggregation, and report building.
- State transitions, such as a [Reducer](../reducer/) that computes the next application state from the current state and an event.
- Anything you want to cache, retry, run speculatively, or run in parallel.
- Code that is hard to test because it reads the clock, random numbers, or configuration; pass those in instead.
- UI rendering in libraries that assume purity, such as React components, which React's documentation asks you to keep pure.

## When to not use

- The job is the effect itself: writing to a database, sending an email, publishing a message. Wrapping such code in pseudo-purity only moves the effect somewhere harder to see. Keep it in the shell, small and obvious.
- Hot loops over large data where allocating new arrays or objects on every step dominates the run time and profiling proves it. Local, contained mutation inside a function that stays pure at its boundary is usually the right compromise.
- Thin glue code with no decisions in it. Splitting a three-line handler into a pure part and an impure part adds names without adding clarity.
- When threading a value through many layers (a clock, a logger) would distort every signature. Inject a dependency at the shell, or use a [Closure](../closure/) or [Partial Application](../partial-application/) to bind it once, rather than passing it through twenty functions.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Tests are tables of inputs and outputs, with no mocks or fixtures | Hidden inputs (time, configuration, randomness) must become explicit parameters |
| Safe to cache, retry, reorder, and parallelize | Building new values instead of mutating costs allocations |
| Bugs reproduce from logged inputs alone | Requires discipline: one stray `console.log` or global read breaks the guarantee, and TypeScript will not tell you |
| Easy to compose into larger functions with predictable behavior | Pushing effects to the edges can mean restructuring existing code substantially |
| Readers can understand a function from its signature and body alone | Deeply nested immutable updates get verbose without helpers such as a [Lens](../lens/) |

The central tension is between honesty and convenience. Reading `new Date()` or a global config deep inside a function is convenient: one line, no plumbing. Making those inputs explicit is honest: the signature now tells the truth about what the function depends on, and every caller pays a small cost to supply them. Pay that cost where the rules live, because that is where you will debug, and let the outer shell stay openly impure.

## Implementation notes

- **Purity is not enforced by TypeScript.** Use `readonly` properties and `ReadonlyArray` to make accidental mutation a compile error, and lint rules (for example, ESLint rules against parameter reassignment) to catch the rest.
- **Hidden impurity hides in ordinary calls.** `Date.now()`, `Math.random()`, `crypto.randomUUID()`, `process.env`, `Array.prototype.sort` (which sorts in place), and reading a mutable module variable all break purity. Prefer `toSorted`, `toReversed`, and spread copies.
- **Exceptions are a gray area.** Throwing for a programming error (an impossible state) is usually accepted. For expected failures, returning a value such as a [Result Type](../result-type/) keeps the function's outcome visible in its type.
- **Logging is an effect.** If you need diagnostics from a pure function, return them as part of the result, or log in the shell before and after the call.
- **Purity is about observation.** Internal memoization caches and local mutable accumulators are fine when no caller can observe them.
- **Pure functions pair with [Command-Query Separation](../command-query-separation/).** Queries that return values without changing state are natural candidates for purity; commands belong in the shell.
- **Test with properties.** Because pure functions are deterministic, property-based testing tools can call them thousands of times with generated inputs and check invariants such as "the total is never negative".

## Known uses

- Haskell enforces purity in the type system: functions that perform I/O must say so in their type through the `IO` type.
- Redux requires reducers to be pure functions of the previous state and an action; its "Three Principles" page states this explicitly.
- React asks components and the functions passed to state updaters to be pure, and its Strict Mode calls some of them twice in development to surface impurity.
- Elm makes every function pure and pushes effects into commands and subscriptions handled by the runtime.
- Build systems such as Bazel rely on deterministic, hermetic build actions so they can cache and reuse outputs.

## Related patterns

- [Functional Core, Imperative Shell](../functional-core-imperative-shell/): the architecture that keeps pure functions in the middle and effects at the edge.
- [Immutable Object](../immutable-object/): immutable inputs make it hard for a function to mutate what it was given.
- [Memoization](../memoization/): only safe for pure functions, because it assumes the same input gives the same output.
- [Higher-Order Function](../higher-order-function/): pure higher-order functions such as `map` stay pure only when the functions passed to them are.
- [Function Composition](../function-composition/): composing pure functions yields a pure function whose behavior follows from its parts.
- [Reducer](../reducer/): a pure function that computes the next state from the current one.
- [Command-Query Separation](../command-query-separation/): the object-oriented cousin that separates asking from changing.
- [Mutable Data](../mutable-data/): the code smell that pure functions help remove.

## References and further reading

- Wikipedia, "Pure function". <https://en.wikipedia.org/wiki/Pure_function>
- Wikipedia, "Side effect (computer science)". <https://en.wikipedia.org/wiki/Side_effect_(computer_science)>
- Eric Normand, *Grokking Simplicity: Taming Complex Software with Functional Thinking*, Manning, 2021. Organizes code into actions, calculations, and data. <https://www.manning.com/books/grokking-simplicity>
- John Hughes, "Why Functional Programming Matters", *The Computer Journal* 32(2), 1989. <https://doi.org/10.1093/comjnl/32.2.98>
- Harold Abelson and Gerald Jay Sussman with Julie Sussman, *Structure and Interpretation of Computer Programs*, 2nd edition, MIT Press, 1996. Chapter 3 discusses what assignment and local state cost in reasoning.
- Gary Bernhardt, "Boundaries", talk, 2012. Introduces functional core, imperative shell. <https://www.destroyallsoftware.com/talks/boundaries>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- React documentation, "Keeping Components Pure". <https://react.dev/learn/keeping-components-pure>
- Redux documentation, "Three Principles". <https://redux.js.org/understanding/thinking-in-redux/three-principles>
- Brian Lonsdorf, *Professor Frisby's Mostly Adequate Guide to Functional Programming*, chapter 3, "Pure Happiness with Pure Functions". <https://github.com/MostlyAdequate/mostly-adequate-guide>
