---
title: Higher-Order Function
slug: higher-order-function
category: functional
kind: pattern
summary: A function that takes other functions as arguments or returns a function as its result, so behavior can be passed around and assembled like data.
aliases:
  - Functional (in mathematics)
tags:
  - functional-programming
  - first-class-functions
  - abstraction
  - reuse
related:
  - strategy
  - decorator
  - closure
  - function-composition
  - partial-application
  - currying
  - fold
  - callback-hell
---

# Higher-Order Function

## Summary

A higher-order function accepts one or more functions as arguments, returns a function, or both. It lets you write the shape of a computation once (loop over these items, retry this call, time this operation) and leave a slot where the caller plugs in the specific behavior. `map`, `filter`, `reduce`, `sort` with a comparator, and every function that returns a wrapped version of another function are higher-order functions.

## Also known as

In mathematics, a function that maps functions to values is often called a functional, and one that maps functions to functions an operator. Do not confuse either with a [Functor](../functor/), which is a type you can map over, not a function.

## Intent

Abstract over behavior the same way ordinary parameters abstract over values: capture a recurring control structure in one place and let callers supply the part that varies as a function.

## Problem

An inventory service has to answer several questions about stock across warehouses. Which items are below their reorder point? Which are perishable and expire within a week? Which suppliers have late deliveries? Each question was written as its own function:

```typescript
function itemsBelowReorderPoint(items: StockItem[]): StockItem[] {
  const result: StockItem[] = [];
  for (const item of items) {
    if (item.onHand < item.reorderPoint) result.push(item);
  }
  return result;
}

function itemsExpiringSoon(items: StockItem[], now: Date): StockItem[] {
  const result: StockItem[] = [];
  for (const item of items) {
    if (item.expiresAt && item.expiresAt.getTime() - now.getTime() < 7 * 86_400_000) result.push(item);
  }
  return result;
}
// ...a dozen more, each with the same loop and a different "if"
```

The loop, the result array, and the push are identical every time. Only the condition differs. The same duplication shows up around calls to the supplier's API: every call site has its own hand-rolled retry loop with slightly different delays, and only some of them log the elapsed time. When someone fixes a bug in one retry loop, the other seven keep it.

The duplicated part is a control structure, and most languages without first-class functions give you no way to name a control structure with a hole in it. TypeScript does.

## Context and forces

- **Control structures repeat.** Iterating, filtering, accumulating, retrying, caching, timing, and wrapping in a transaction recur across a codebase with only the inner step changing.
- **Functions are values in TypeScript.** They can be stored, passed, and returned like numbers or objects, a property called [first-class functions](https://en.wikipedia.org/wiki/First-class_function).
- **Callers know the specifics; libraries know the structure.** The retry helper should not know about suppliers, and the supplier client should not reimplement retries.
- **Indirection costs readability.** Every function passed as an argument is a jump the reader has to follow. Three nested callbacks are harder to read than a loop.
- **Types must stay precise.** A higher-order helper that erases types to `any` trades duplication for silent bugs.

## Solution

Write a function whose parameters include functions, or whose result is a function. The higher-order function owns the fixed structure; the function argument supplies the variable step.

Two forms cover almost every use:

- **Functions that take functions.** `filter(items, predicate)`, `map(items, transform)`, `reduce(items, step, initial)` (a [Fold](../fold/)), `sort(compare)`, event subscription with a handler, and `withTransaction(db, work)`. The caller supplies behavior; the higher-order function decides when and how often to call it.
- **Functions that return functions.** `withRetry(fn)`, `memoize(fn)`, `debounce(fn, ms)`, and factories such as `isOlderThan(days)` that build a predicate from configuration. The returned function usually remembers its configuration through a [Closure](../closure/).

The participants are:

- **Higher-order function**: implements the reusable structure and declares the type of function it expects or returns.
- **Function argument** (often called a callback or, in sorting, a comparator): implements the varying step and nothing else.
- **Returned function**: a new function that wraps or specializes the input, with the same or a related signature.
- **Caller**: picks the function argument and uses the result.

A useful test: if you deleted the function argument, would what remains be a reusable idea with a name? `retry`, `filter`, and `time` pass. A "helper" that takes three callbacks and calls them in sequence usually does not.

## Structure

```mermaid
flowchart LR
    Caller -- "items, predicate" --> Filter["filter (higher-order)"]
    Filter -- "calls once per item" --> Pred["predicate (function argument)"]
    Pred -- "boolean" --> Filter
    Filter -- "matching items" --> Caller
    Caller -- "fetchQuote" --> Retry["withRetry (higher-order)"]
    Retry -- "returns" --> Wrapped["retryingFetchQuote (new function)"]
```

The top half shows a higher-order function that takes a function: `filter` runs the loop and calls the predicate for each item. The bottom half shows one that returns a function: `withRetry` receives `fetchQuote` and hands back a new function with the same signature that adds retry behavior. In both cases the caller never rewrites the structure.

## Example

The inventory questions collapse into one call to `filter` with small, named predicates. Predicate factories are themselves higher-order: they take configuration and return a function.

```typescript
interface StockItem {
  readonly sku: string;
  readonly warehouse: string;
  readonly onHand: number;
  readonly reorderPoint: number;
  readonly expiresAt?: Date;
  readonly supplierId: string;
}

type Predicate<T> = (value: T) => boolean;

const belowReorderPoint: Predicate<StockItem> = (item) => item.onHand < item.reorderPoint;

const expiresWithin =
  (days: number, now: Date): Predicate<StockItem> =>
  (item) =>
    item.expiresAt !== undefined && item.expiresAt.getTime() - now.getTime() < days * 86_400_000;

const inWarehouse =
  (code: string): Predicate<StockItem> =>
  (item) =>
    item.warehouse === code;

// Higher-order combinators that build predicates from predicates.
const allOf =
  <T>(...predicates: Predicate<T>[]): Predicate<T> =>
  (value) =>
    predicates.every((p) => p(value));

const not =
  <T>(predicate: Predicate<T>): Predicate<T> =>
  (value) =>
    !predicate(value);
```

The questions now read like the business asked them:

```typescript
const stock: StockItem[] = await loadStock();
const now = new Date();

const reorderInDenver = stock.filter(allOf(belowReorderPoint, inWarehouse("DEN-1")));
const clearanceCandidates = stock.filter(allOf(expiresWithin(7, now), not(belowReorderPoint)));
const unitsBySupplier = stock.reduce<Map<string, number>>(
  (totals, item) => totals.set(item.supplierId, (totals.get(item.supplierId) ?? 0) + item.onHand),
  new Map(),
);

declare function loadStock(): Promise<StockItem[]>;
```

The second half of the problem, duplicated retry loops, needs a function that returns a function. `withRetry` takes any async function and gives back one with the same parameter and return types:

```typescript
interface RetryOptions {
  attempts: number;
  baseDelayMs: number;
  shouldRetry?: (error: unknown) => boolean;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function withRetry<Args extends unknown[], R>(
  fn: (...args: Args) => Promise<R>,
  { attempts, baseDelayMs, shouldRetry = () => true }: RetryOptions,
): (...args: Args) => Promise<R> {
  return async (...args: Args): Promise<R> => {
    let lastError: unknown;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        return await fn(...args);
      } catch (error) {
        lastError = error;
        if (attempt === attempts || !shouldRetry(error)) break;
        await sleep(baseDelayMs * 2 ** (attempt - 1));
      }
    }
    throw lastError;
  };
}

export function withTiming<Args extends unknown[], R>(
  name: string,
  fn: (...args: Args) => Promise<R>,
  record: (name: string, ms: number) => void,
): (...args: Args) => Promise<R> {
  return async (...args: Args): Promise<R> => {
    const started = performance.now();
    try {
      return await fn(...args);
    } finally {
      record(name, performance.now() - started);
    }
  };
}
```

Wrapping is now one line per concern, and the types flow through: `getQuote` still takes a supplier ID and a SKU list and still returns a `Promise<SupplierQuote>`.

```typescript
interface SupplierQuote { supplierId: string; unitCostCents: Record<string, number>; leadTimeDays: number }

async function fetchQuote(supplierId: string, skus: readonly string[]): Promise<SupplierQuote> {
  const response = await fetch(`https://suppliers.example.com/${supplierId}/quotes`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ skus }),
    signal: AbortSignal.timeout(3_000),
  });
  if (!response.ok) throw new Error(`quote request failed: ${response.status}`);
  return (await response.json()) as SupplierQuote;
}

const getQuote = withTiming(
  "supplier.quote",
  withRetry(fetchQuote, { attempts: 3, baseDelayMs: 200 }),
  (name, ms) => console.info(`${name} took ${ms.toFixed(0)} ms`),
);

const quote = await getQuote("SUP-42", reorderInDenver.map((item) => item.sku));
```

The generic signatures matter. `Args extends unknown[]` with a rest parameter preserves the wrapped function's parameter list, so a caller passing the wrong argument type gets a compile error at the call site rather than a runtime surprise.

## When to use

- Several functions share a loop, traversal, or control flow and differ only in one step: use `map`, `filter`, `reduce`, `find`, `some`, `every`, or write your own traversal.
- You need cross-cutting behavior around calls (retry, timing, caching, authorization checks, transactions) without editing each call site.
- Selection rules come from configuration and can be represented as small predicates or comparators combined at run time.
- A library or framework must call user code at the right moment: event handlers, middleware, lifecycle hooks, test fixtures.
- A single-method interface exists only to carry one behavior; a function type is the lighter equivalent of [Strategy](../strategy/).

## When to not use

- The "variable step" is the whole function. Passing a callback to a helper that does nothing but call it is indirection without abstraction.
- Callbacks nest several levels deep to sequence asynchronous work. That is [Callback Hell](../callback-hell/); use `async`/`await` instead.
- The behavior needs several related operations, its own state, or an identity you can inspect. An object implementing an interface (a classic Strategy or [Decorator](../decorator/)) is clearer than a bundle of loose functions.
- A plain loop is clearer. A `for` loop with an early `break` and two accumulators often reads better than a `reduce` that builds a tuple.
- Performance-critical inner loops where profiling shows the call overhead or intermediate arrays from chained `map` and `filter` matter.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Removes duplicated control structures; fixes land in one place | Adds indirection: the code that runs is passed in, not written inline |
| Behavior can be configured and combined at run time | Stack traces show anonymous arrow functions and wrapper frames |
| Small predicates and transforms are easy to name and test | Overuse produces dense, clever chains that few teammates can read |
| Wrappers add cross-cutting concerns without touching call sites | Generic typing of wrappers is tricky and easy to get subtly wrong |
| Matches the built-in vocabulary of JavaScript arrays and promises | Chained array methods allocate intermediate arrays |

The central tension is between abstraction and locality. A higher-order function lets you name a pattern and reuse it, which is a big win when the pattern recurs and has subtle edge cases, like retries. It also moves part of the logic out of sight, which is a loss when a reader has to hop between five tiny functions to understand one line. Name your function arguments when they encode business rules, keep anonymous lambdas short, and stop extracting when the name of the abstraction is less clear than the code it replaces.

## Implementation notes

- **Preserve types.** Use generics with `Args extends unknown[]` and rest parameters for wrappers, and give predicate and comparator types names such as `Predicate<T>` so signatures stay readable.
- **Watch `this`.** Passing a method as a callback (`items.map(service.format)`) loses its `this` binding. Use an arrow function or `bind`, or write methods as arrow-function properties.
- **Beware extra arguments.** `Array.prototype.map` passes `(value, index, array)`. `["1", "2", "3"].map(parseInt)` returns `[1, NaN, NaN]` because `parseInt` reads the index as a radix. Wrap callbacks whose optional parameters could collide.
- **Keep function arguments pure where possible.** `map` with a pure transform is easy to reason about; `map` with a transform that writes to a database is a loop in disguise and should be written as one.
- **Name wrapper layers.** `withRetry(withTiming(...))` reads inside out. Compose wrappers with a helper, as described in [Function Composition](../function-composition/), or apply them in a clearly ordered list.
- **Test the parts separately.** Test `withRetry` with a fake function that fails twice then succeeds, and test predicates as plain functions of values.

## Known uses

- JavaScript's `Array.prototype.map`, `filter`, `reduce`, `find`, and `sort`, plus `Promise.prototype.then`.
- Express and Koa middleware: functions that receive a request handler chain and decide whether and when to call the next one.
- React's higher-order components, functions that take a component and return an enhanced component, and hooks that accept callbacks.
- Lodash and Ramda, libraries largely made of higher-order utilities such as `debounce`, `throttle`, `memoize`, and `partial`.
- Java's `java.util.stream` API and C#'s LINQ, which brought `map`/`filter`/`reduce` style operations to mainstream object-oriented languages.
- Lisp's `mapcar` and the many higher-order procedures in *Structure and Interpretation of Computer Programs*, which made the idea a teaching staple.

## Related patterns

- [Strategy](../strategy/): a higher-order function taking a function is Strategy without the interface and the class.
- [Decorator](../decorator/): a function that wraps and returns a function, like `withRetry`, is the functional form of Decorator.
- [Closure](../closure/): returned functions remember their configuration by closing over it.
- [Function Composition](../function-composition/): a higher-order operation that combines functions into a pipeline.
- [Partial Application](../partial-application/) and [Currying](../currying/): higher-order techniques for producing specialized functions from general ones.
- [Fold](../fold/): the most general higher-order traversal; `map` and `filter` can both be written as folds.
- [Callback Hell](../callback-hell/): what happens when callbacks are used to sequence asynchronous work.

## References and further reading

- Wikipedia, "Higher-order function". <https://en.wikipedia.org/wiki/Higher-order_function>
- Harold Abelson and Gerald Jay Sussman with Julie Sussman, *Structure and Interpretation of Computer Programs*, 2nd edition, MIT Press, 1996. Section 1.3, "Formulating Abstractions with Higher-Order Procedures". <https://en.wikipedia.org/wiki/Structure_and_Interpretation_of_Computer_Programs>
- John Hughes, "Why Functional Programming Matters", *The Computer Journal* 32(2), 1989. Argues that higher-order functions and lazy evaluation are the glue that makes modular programs possible. <https://doi.org/10.1093/comjnl/32.2.98>
- Peter Norvig, "Design Patterns in Dynamic Languages", 1996. Shows how first-class functions replace several object-oriented patterns. <https://norvig.com/design-patterns/>
- Kyle Simpson, *Functional-Light JavaScript*, 2017. <https://github.com/getify/Functional-Light-JS>
- Luis Atencio, *Functional Programming in JavaScript*, Manning, 2016. <https://www.manning.com/books/functional-programming-in-javascript>
- Miran Lipovača, *Learn You a Haskell for Great Good!*, No Starch Press, 2011. Chapter "Higher-Order Functions".
- TypeScript Handbook, "More on Functions". <https://www.typescriptlang.org/docs/handbook/2/functions.html>
- Wikipedia, "Map (higher-order function)" and "Fold (higher-order function)". <https://en.wikipedia.org/wiki/Map_(higher-order_function)> and <https://en.wikipedia.org/wiki/Fold_(higher-order_function)>
