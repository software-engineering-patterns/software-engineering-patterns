---
title: Closure
slug: closure
category: functional
kind: pattern
summary: A function bundled with the variables from the scope where it was created, so it can keep using them after that scope has returned.
aliases:
  - Lexical closure
  - Function closure
tags:
  - functional-programming
  - lexical-scope
  - encapsulation
  - state
related:
  - higher-order-function
  - partial-application
  - currying
  - module
  - private-class-data
  - memoization
  - shared-mutable-state
  - lazy-initialization
---

# Closure

## Summary

A closure is a function together with the variables it captured from the surrounding scope at the moment it was created. The function can read and, if the language allows, update those variables long after the outer function has returned. Closures are how functions remember configuration, how JavaScript modules kept data private before classes had private fields, and the mechanism behind currying, partial application, and nearly every callback you write.

## Also known as

Lexical closure, function closure. The term was introduced by Peter Landin in 1964 for a function paired with the environment needed to evaluate it.

## Intent

Let a function carry its own context (configuration, dependencies, or private mutable state) without passing that context on every call and without exposing it to anyone else.

## Problem

A ticketing site holds seats in a shopping cart for a few minutes while the customer checks out. The first version kept the holds in module-level variables:

```typescript
const holds = new Map<string, { seat: string; expiresAt: number }>();
let holdMinutes = 10;

export function holdSeat(cartId: string, seat: string) { /* reads and writes holds and holdMinutes */ }
export function releaseSeat(cartId: string) { /* ... */ }
```

This works until it does not. The test suite shares one `holds` map, so tests interfere with each other and must run in a fixed order. A second venue with a 5-minute policy needs its own holds, but there is only one map and one `holdMinutes`, so someone adds a `venueId` parameter to every function and a map of maps. A debugging script sets `holdMinutes = 0` "temporarily" and ships. Anything in the module can reach the map and mutate it directly, so invariants such as "a seat has at most one hold" are only as strong as the most careless line in the file.

The state ended up global because nobody gave it a smaller home. Classes are one such home. Closures are another, and in JavaScript they came first.

## Context and forces

- **Some functions need private context.** Configuration, dependencies, caches, and counters belong to a specific function or a specific instance, not to the whole module.
- **Globals are shared by everyone.** Module-level mutable state creates hidden coupling, breaks test isolation, and cannot have two instances (see [Global Data](../global-data/)).
- **Passing context on every call is noisy.** Threading a configuration object through each call is honest but repetitive.
- **Encapsulation needs enforcement.** A naming convention such as an underscore prefix does not stop anyone from touching the data.
- **Captured state lives as long as the function.** Anything a closure holds on to cannot be garbage-collected while the closure is reachable.
- **Mutable captured state is still shared state.** Two closures over the same variable see each other's writes, which is powerful and easy to get wrong.

## Solution

Create the context inside a function (a factory) and return one or more inner functions that use it. Because JavaScript and TypeScript use [lexical scope](https://en.wikipedia.org/wiki/Scope_(computer_science)), each inner function can refer to variables of the enclosing function, and the runtime keeps those variables alive as long as any inner function that refers to them is reachable. Each call to the factory creates a fresh set of variables, so each set of returned functions has its own private state.

The participants are:

- **Factory (enclosing function)**: declares the captured variables and returns the inner functions.
- **Captured environment**: the variables of the factory's scope that the inner functions refer to, technically its [free variables](https://en.wikipedia.org/wiki/Free_variables_and_bound_variables).
- **Inner functions (the closures)**: the operations exposed to callers; the only code that can reach the captured environment.
- **Caller**: uses the returned functions and has no direct access to the environment.

Closures and objects are two views of the same idea: data bundled with the operations that may touch it. A class with private fields and a factory returning closures can express the same design. Closures give true privacy without any keyword and work naturally with functions as values; classes give a named type, `instanceof`, inheritance, and better debugger display. TypeScript's `#private` fields and the [Private Class Data](../private-class-data/) pattern are the class-side equivalent.

Closures also underlie several other entries. [Partial Application](../partial-application/) and [Currying](../currying/) work because the returned function closes over the arguments already supplied. [Higher-Order Functions](../higher-order-function/) that return functions, such as `withRetry` or `debounce`, use closures to remember their configuration. [Memoization](../memoization/) usually keeps its cache in a closure.

## Structure

```mermaid
flowchart TB
    F["createSeatHolds(options)"] -- "creates" --> Env[("Captured environment: holds Map, options, clock")]
    F -- "returns" --> API["{ hold, release, isHeld }"]
    API --> H["hold(cart, seat)"]
    API --> R["release(cart)"]
    API --> I["isHeld(seat)"]
    H -. "reads and writes" .-> Env
    R -. "reads and writes" .-> Env
    I -. "reads" .-> Env
    Caller -- "calls" --> API
```

The factory runs once per instance and creates the environment. The three returned functions share that environment, and nothing else can reach it: the caller holds the functions, not the map. A second call to the factory creates a second, independent environment.

## Example

The seat-hold store becomes a factory. Configuration and the clock are captured once; the `holds` map is private state that only the returned functions can touch.

```typescript
interface SeatHoldOptions {
  holdMinutes: number;
  maxSeatsPerCart: number;
  now?: () => number; // injectable clock for tests
}

interface SeatHolds {
  hold(cartId: string, seatId: string): { ok: true; expiresAt: Date } | { ok: false; reason: string };
  release(cartId: string): number;
  isHeld(seatId: string): boolean;
}

export function createSeatHolds({ holdMinutes, maxSeatsPerCart, now = Date.now }: SeatHoldOptions): SeatHolds {
  const holds = new Map<string, { cartId: string; expiresAt: number }>(); // seatId -> hold

  function isActive(seatId: string): boolean {
    const existing = holds.get(seatId);
    if (existing && existing.expiresAt <= now()) holds.delete(seatId); // lazy expiry
    return holds.has(seatId);
  }

  function seatsHeldBy(cartId: string): number {
    let count = 0;
    for (const [seatId, h] of holds) if (h.cartId === cartId && isActive(seatId)) count++;
    return count;
  }

  return {
    hold(cartId, seatId) {
      if (isActive(seatId) && holds.get(seatId)!.cartId !== cartId) {
        return { ok: false, reason: `seat ${seatId} is held by another cart` };
      }
      if (!holds.has(seatId) && seatsHeldBy(cartId) >= maxSeatsPerCart) {
        return { ok: false, reason: `limit of ${maxSeatsPerCart} seats per cart reached` };
      }
      const expiresAt = now() + holdMinutes * 60_000;
      holds.set(seatId, { cartId, expiresAt });
      return { ok: true, expiresAt: new Date(expiresAt) };
    },
    release(cartId) {
      let released = 0;
      for (const [seatId, h] of holds) {
        if (h.cartId === cartId) {
          holds.delete(seatId);
          released++;
        }
      }
      return released;
    },
    isHeld: isActive,
  };
}
```

Each venue gets its own instance with its own policy, and tests create a fresh instance with a fake clock instead of sharing a module-level map:

```typescript
const arena = createSeatHolds({ holdMinutes: 10, maxSeatsPerCart: 8 });
const jazzClub = createSeatHolds({ holdMinutes: 5, maxSeatsPerCart: 4 });

arena.hold("cart-1", "A-12");
jazzClub.hold("cart-9", "A-12"); // different venue, independent state

// Test with a controllable clock captured by the closure.
let fakeNow = Date.parse("2026-12-11T19:00:00Z");
const holds = createSeatHolds({ holdMinutes: 5, maxSeatsPerCart: 2, now: () => fakeNow });

console.log(holds.hold("cart-a", "B-1"));       // { ok: true, expiresAt: 2026-12-11T19:05:00.000Z }
console.log(holds.hold("cart-b", "B-1"));       // { ok: false, reason: "seat B-1 is held by another cart" }
fakeNow += 5 * 60_000;
console.log(holds.hold("cart-b", "B-1").ok);    // true: the first hold expired
```

Notice the test's clock: `() => fakeNow` is itself a closure over a `let` variable, so advancing `fakeNow` changes what the store sees, with no timers and no sleeping.

Two smaller closures appear in almost every codebase. `once` guarantees an initializer runs a single time, which is a compact form of [Lazy Initialization](../lazy-initialization/), and a debounced handler remembers its pending timer:

```typescript
export function once<T>(init: () => T): () => T {
  let cell: { value: T } | undefined; // undefined until the first call
  return () => (cell ??= { value: init() }).value;
}

export function debounce<Args extends unknown[]>(fn: (...args: Args) => void, waitMs: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: Args): void => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), waitMs);
  };
}

const getPricingClient = once(() => new PricingClient(process.env.PRICING_URL ?? "http://localhost:8080"));
const saveSeatFilter = debounce((query: string) => void fetch(`/api/filters?q=${encodeURIComponent(query)}`), 300);

declare class PricingClient { constructor(baseUrl: string) }
```

## When to use

- A function needs configuration or dependencies fixed once and used on every call: factories for handlers, validators, formatters, and API clients.
- You need private state with true encapsulation, scoped to an instance rather than the module: caches, counters, rate limiters, connection handles, pending timers.
- Returning functions from [Higher-Order Functions](../higher-order-function/): wrappers such as `withRetry`, `debounce`, `throttle`, and `once`.
- Callbacks and event handlers that need values from the code that registered them.
- Building a small module of related operations over shared private data, as in the classic JavaScript [Module](../module/) pattern, when a class would add nothing.

## When to not use

- The captured state is large and the closure lives long (a global event listener, a cache entry). Capturing a big object by accident keeps it in memory; capture only the fields you need.
- Several pieces of code must coordinate around mutable captured variables. That is [Shared Mutable State](../shared-mutable-state/) in a less visible place, and it is harder to inspect than an object's fields.
- You need a named type, `instanceof` checks, inheritance, serialization, or readable debugger output. A class with `#private` fields serves those needs better.
- Many instances are created in a hot path. Each factory call allocates new function objects; class methods live once on the prototype and are shared.
- The "context" is really a parameter that varies per call. Capturing it makes the function lie about its inputs; pass it explicitly and keep the function a [Pure Function](../pure-function/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Real privacy: captured variables are unreachable from outside | Captured state is invisible in signatures and hard to inspect in a debugger |
| Each factory call creates independent state; no globals | Accidental captures cause memory leaks in long-lived handlers |
| Configuration is fixed once, so call sites stay short | Every instance allocates its own function objects |
| Natural fit for callbacks, wrappers, and functions as values | Mutable captures can go stale or race, especially in UI frameworks |
| Enables currying, partial application, and memoization | No named type or `instanceof`; structural typing must carry the contract |

The central tension is between encapsulation and visibility. A closure hides its environment completely, which protects invariants and removes globals. The same hiding makes the environment hard to see when something goes wrong: you cannot log `holds` from outside, and a debugger shows it only as a scope entry. Keep closures small, capture as little as possible, prefer immutable captures (configuration, dependencies) over mutable ones, and switch to a class when the hidden state grows large enough that you need to look at it.

## Implementation notes

- **Closures capture variables, not values.** A closure sees the current value of a captured variable when it runs, not the value at creation time. This is what makes the fake clock work, and what makes stale-value bugs possible.
- **The classic loop bug.** With `var`, all callbacks created in a loop share one variable and see its final value. `let` and `const` create a fresh binding per iteration, so modern code avoids the bug by default.
- **Stale closures in UI frameworks.** A React effect or callback captures the props and state of the render that created it. If it outlives that render (an interval, a subscription), it keeps reading old values. Dependency arrays, functional state updates, and refs exist to manage this.
- **Watch what you capture.** A handler defined inside a function that also holds a 50 MB buffer may keep that buffer alive. Engines generally only retain variables the closure references, but closures created in the same scope may share one environment, so a large variable referenced by any of them can be retained as long as any survives.
- **Remove listeners.** Event listeners and timers are closures registered with long-lived objects. Unsubscribe on teardown to avoid leaks.
- **Return a typed interface.** Declare the factory's return type (`SeatHolds` above) so callers depend on a contract rather than on whatever the factory happened to return.
- **Test through the returned functions.** Inject clocks, random sources, and I/O as factory arguments so tests can control the captured environment.

## Known uses

- Scheme, designed by Gerald Sussman and Guy Steele in 1975, was the first widely known Lisp with lexical scoping and closures as a core feature.
- JavaScript's module pattern and immediately invoked function expressions used closures to create private state before ES modules and private class fields existed.
- React hooks: every function passed to `useEffect` or `useCallback` is a closure over a particular render's props and state.
- Lodash's `debounce`, `throttle`, `once`, and `memoize` keep their timers and caches in closures.
- Java lambdas and anonymous inner classes, C# lambdas, Python's nested functions, and Rust closures all capture variables from their enclosing scope, with language-specific rules about mutability.

## Related patterns

- [Higher-Order Function](../higher-order-function/): functions that return functions rely on closures to remember their arguments.
- [Partial Application](../partial-application/): a partially applied function is a closure over the fixed arguments.
- [Currying](../currying/): each step of a curried function closes over the arguments supplied before it.
- [Module](../module/): the classic JavaScript module pattern is a closure that returns a public interface.
- [Private Class Data](../private-class-data/): the class-based way to get the same encapsulation.
- [Memoization](../memoization/): typically stores its cache in a closure around the memoized function.
- [Lazy Initialization](../lazy-initialization/): `once` is lazy initialization implemented with a closure.
- [Shared Mutable State](../shared-mutable-state/): what closures over mutable variables become when many parties write to them.

## References and further reading

- Wikipedia, "Closure (computer programming)". <https://en.wikipedia.org/wiki/Closure_(computer_programming)>
- Peter J. Landin, "The Mechanical Evaluation of Expressions", *The Computer Journal* 6(4), 1964. Introduces the term "closure". <https://doi.org/10.1093/comjnl/6.4.308>
- Gerald Jay Sussman and Guy L. Steele Jr., "Scheme: An Interpreter for Extended Lambda Calculus", MIT AI Memo 349, 1975.
- Harold Abelson and Gerald Jay Sussman with Julie Sussman, *Structure and Interpretation of Computer Programs*, 2nd edition, MIT Press, 1996. Section 3.1, "Assignment and Local State", builds bank accounts from procedures with local state. <https://en.wikipedia.org/wiki/Structure_and_Interpretation_of_Computer_Programs>
- MDN Web Docs, "Closures". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Closures>
- Kyle Simpson, *You Don't Know JS: Scope & Closures*, O'Reilly Media, 2014. <https://github.com/getify/You-Dont-Know-JS>
- Douglas Crockford, *JavaScript: The Good Parts*, O'Reilly Media, 2008. Chapter 4 covers closures and the module pattern.
- Wikipedia, "Funarg problem", on why returning functions requires keeping their environment alive. <https://en.wikipedia.org/wiki/Funarg_problem>
- Wikipedia, "Immediately invoked function expression". <https://en.wikipedia.org/wiki/Immediately_invoked_function_expression>
