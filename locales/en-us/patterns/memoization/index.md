---
title: Memoization
slug: memoization
category: functional
kind: pattern
summary: Remember the result of a pure function for each distinct input, so repeated calls with the same arguments return the stored answer instead of recomputing it.
aliases:
  - Memo function
  - Function result caching
tags:
  - performance
  - caching
  - pure-functions
  - dynamic-programming
related:
  - pure-function
  - lazy-evaluation
  - request-coalescing
  - cache-aside
  - read-through-cache
  - higher-order-function
  - closure
  - proxy
---

# Memoization

## Summary

[Memoization](https://en.wikipedia.org/wiki/Memoization) wraps a function with a private table from arguments to results. The first call with a given input computes and stores the answer; later calls with the same input return it straight from the table. It turns repeated work into a lookup, and it can turn exponential recursive algorithms into polynomial ones. Donald Michie coined the term "memo function" in 1968.

## Also known as

Memo function, function result caching, tabling (in logic programming).

## Intent

Trade memory for time by making a deterministic function remember its own answers, without changing its interface or its callers.

## Problem

An online hardware store sells screws only in packs: 5 for $0.90, 12 for $1.80, 50 for $6.50, and 100 for $11.00. A customer types "I need 237 screws". The cart should suggest the cheapest combination of packs that gives at least 237.

The natural solution is recursive: the cheapest way to get `n` screws is the cheapest, over each pack size, of buying that pack plus the cheapest way to get the remaining `n - size`. That code is five lines and obviously correct. It is also hopeless. The same subproblems (cheapest for 120, cheapest for 115, cheapest for 108) are solved again and again along different branches, and the call count grows exponentially with `n`. For 237 screws the request times out.

A second problem sits next to it. Each cart line also needs a carrier rate for its destination postal code, from a remote rating service. On a busy page the same postal code is looked up dozens of times per minute, each time paying 150 milliseconds of network latency for an answer that changes once a day.

Both problems share a shape: a function that always returns the same output for the same input is being called repeatedly with the same input.

## Context and forces

- **Repeated subproblems.** Recursive algorithms over overlapping subproblems ([dynamic programming](https://en.wikipedia.org/wiki/Dynamic_programming)) recompute the same values many times.
- **Purity is required.** Caching is only safe when the result depends on nothing except the arguments, which is the definition of a [pure function](https://en.wikipedia.org/wiki/Pure_function), or when you accept some staleness.
- **Memory is finite.** An unbounded table on a long-running server is a memory leak with a nice name.
- **Keys must capture identity.** Two argument lists that should hit the same entry must produce the same key, and two that differ must not.
- **Callers should not notice.** The memoized function should have the same signature as the original.
- **Async work has extra failure modes.** Concurrent callers, rejected promises, and stale data all need a policy.

## Solution

Write a [higher-order function](https://en.wikipedia.org/wiki/Higher-order_function) that takes a function and returns a new function with the same signature. The returned function closes over a map from keys to results. On each call it derives a key from the arguments, returns the stored result if present, and otherwise calls the original, stores the result, and returns it.

The participants are:

- **Target function**: a pure (or deliberately treated-as-pure) computation.
- **Key function**: turns the arguments into a stable, comparable key.
- **Memo table**: a map from keys to results, held in a [closure](https://en.wikipedia.org/wiki/Closure_(computer_programming)).
- **Eviction policy**: optional bound on size or age, often least recently used (LRU).
- **Memoized wrapper**: the drop-in replacement the callers use.

For recursive functions, the recursive calls must go through the memoized wrapper, otherwise only the outermost call benefits.

## Structure

```mermaid
sequenceDiagram
    participant Caller
    participant Memo as Memoized wrapper
    participant Table as Memo table
    participant Fn as Target function
    Caller->>Memo: cheapest(237)
    Memo->>Table: lookup key "237"
    Table-->>Memo: miss
    Memo->>Fn: compute(237)
    Fn->>Memo: cheapest(232), cheapest(225), ...
    Note over Memo,Fn: each subproblem is computed once, then served from the table
    Fn-->>Memo: result
    Memo->>Table: store "237"
    Memo-->>Caller: result
```

The caller sees an ordinary function. Inside, the first evaluation of each distinct key goes to the target; every repeat, including the many recursive repeats, is a table hit.

## Example

A general memoizer with a key function and an LRU bound, built on the insertion order of `Map`:

```typescript
interface MemoOptions<Args extends unknown[]> {
  key: (...args: Args) => string;
  maxEntries?: number;
}

type Memoized<Args extends unknown[], R> = ((...args: Args) => R) & { clear(): void; readonly size: number };

function memoize<Args extends unknown[], R>(
  fn: (...args: Args) => R,
  { key, maxEntries = 10_000 }: MemoOptions<Args>,
): Memoized<Args, R> {
  const table = new Map<string, R>();

  const memoized = (...args: Args): R => {
    const k = key(...args);
    if (table.has(k)) {
      const hit = table.get(k) as R;
      table.delete(k); // move to most recently used
      table.set(k, hit);
      return hit;
    }
    const result = fn(...args);
    table.set(k, result);
    if (table.size > maxEntries) {
      const oldest = table.keys().next().value;
      if (oldest !== undefined) table.delete(oldest);
    }
    return result;
  };

  return Object.defineProperties(memoized, {
    clear: { value: () => table.clear() },
    size: { get: () => table.size },
  }) as Memoized<Args, R>;
}
```

The pack-pricing problem, written recursively, with the recursion going through the memoized function:

```typescript
interface Pack { size: number; priceCents: number }
interface Plan { costCents: number; packs: Record<number, number> }

function makePackPlanner(packs: readonly Pack[]) {
  const cheapest: Memoized<[number], Plan> = memoize(
    (needed: number): Plan => {
      if (needed <= 0) return { costCents: 0, packs: {} };
      let best: Plan | undefined;
      for (const pack of packs) {
        const rest = cheapest(needed - pack.size); // recursive call hits the memo
        const cost = rest.costCents + pack.priceCents;
        if (!best || cost < best.costCents) {
          best = { costCents: cost, packs: { ...rest.packs, [pack.size]: (rest.packs[pack.size] ?? 0) + 1 } };
        }
      }
      if (!best) throw new Error("no packs configured");
      return best;
    },
    { key: (needed) => String(Math.max(0, needed)) },
  );
  return cheapest;
}

const screwPacks: Pack[] = [
  { size: 5, priceCents: 90 },
  { size: 12, priceCents: 180 },
  { size: 50, priceCents: 650 },
  { size: 100, priceCents: 1100 },
];

const planScrews = makePackPlanner(screwPacks);
console.log(planScrews(237)); // { costCents: 2830, packs: { '5': 5, '12': 1, '100': 2 } }
console.log(planScrews.size); // 216: one entry per subproblem, each computed once
```

The carrier-rate lookup is asynchronous. Memoizing the promise rather than the resolved value means concurrent callers share one request, and deleting rejected promises means one failure is not remembered forever. A time-to-live keeps the daily rate from going stale:

```typescript
interface Rate { carrier: string; cents: number }

function memoizeAsync<K, V>(fn: (key: K) => Promise<V>, keyOf: (key: K) => string, ttlMs: number) {
  const table = new Map<string, { promise: Promise<V>; expiresAt: number }>();
  return (arg: K): Promise<V> => {
    const k = keyOf(arg);
    const now = Date.now();
    const entry = table.get(k);
    if (entry && entry.expiresAt > now) return entry.promise;
    const promise = fn(arg).catch((error: unknown) => {
      table.delete(k); // do not cache failures
      throw error;
    });
    table.set(k, { promise, expiresAt: now + ttlMs });
    return promise;
  };
}

const fetchRate = async (dest: { country: string; postalCode: string }): Promise<Rate> => {
  const res = await fetch(`https://rates.example.com/v1/quote?country=${dest.country}&zip=${dest.postalCode}`);
  if (!res.ok) throw new Error(`rate lookup failed: ${res.status}`);
  return (await res.json()) as Rate;
};

const rateFor = memoizeAsync(fetchRate, (d) => `${d.country}:${d.postalCode}`, 24 * 60 * 60 * 1000);

// Twenty cart lines to the same destination make one network call.
const destination = { country: "US", postalCode: "94107" };
const rates = await Promise.all(Array.from({ length: 20 }, () => rateFor(destination)));
```

## When to use

- A pure function is called repeatedly with the same arguments, and computing it costs noticeably more than a map lookup.
- Recursive algorithms with overlapping subproblems: optimal packing, edit distance, parsing, path counting, pricing trees.
- Derived values in user interfaces, such as filtered and sorted lists recomputed on every render from inputs that rarely change (React's `useMemo`, reselect selectors).
- Expensive lookups whose results are stable for a known period, where you accept a time-to-live as part of the contract.
- Packrat parsing and other algorithms whose complexity guarantee depends on memoization.

## When to not use

- The function has side effects or depends on hidden state (the clock, a database, a feature flag). Memoizing it returns stale answers and skips the side effects.
- Arguments rarely repeat. You pay for keys and memory and get no hits.
- The computation is cheaper than building the key. Serializing a large object to a string to save a few additions is a net loss.
- Results are large and the input space is unbounded, and you cannot pick a sensible eviction policy.
- You need a shared cache across processes, with invalidation driven by writes. That is a data cache such as [Cache-Aside](../cache-aside/) or [Read-Through Cache](../read-through-cache/), not memoization.
- Results are mutable objects that callers modify. Every caller then shares and corrupts the same instance.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Can turn exponential recursion into polynomial time. | Memory grows with the number of distinct inputs unless bounded. |
| Transparent to callers: same signature, same results. | Correctness depends on purity, which the type system rarely enforces. |
| Easy to add and remove; a one-line wrapper. | Key derivation is subtle: object identity, argument order, and floating-point values all bite. |
| Promise memoization deduplicates concurrent async calls. | Stale results if the "pure" function really depends on changing data. |
| Keeps recursive code in its clear, natural form. | Hidden state inside a function complicates testing and reasoning about memory. |

The central tension is between speed and truthfulness. Memoization is free performance only for genuinely pure functions; the moment the result depends on anything outside the arguments, you are running a cache, and caches need invalidation, expiry, and a story for consistency. Decide which one you are building and design the key and eviction policy for that.

## Implementation notes

- **Key design.** For a single primitive argument, use it directly. For several, join them with a delimiter that cannot appear in the values, or use nested maps. `JSON.stringify` works for plain data but is sensitive to property order. For object arguments that are immutable, a `WeakMap` keyed on identity avoids both serialization and leaks.
- **Recursion must hit the memo.** A common bug is memoizing the outer function while the recursive calls still go to the original. Define the recursive function in terms of the memoized name, as `cheapest` does above.
- **Bottom-up alternative.** Dynamic programming can also fill a table iteratively from the smallest subproblem up. That avoids deep recursion (and stack overflow) at the cost of computing subproblems you might not need.
- **Bounded caches.** LRU with a fixed size is the safe default on servers. A time-to-live is right when results drift.
- **Async specifics.** Store the promise, not the value, to coalesce concurrent calls; evict on rejection. This is the same idea as [Request Coalescing](../request-coalescing/), applied for the lifetime of the cache entry rather than only while a request is in flight.
- **Testing.** Count calls to the target function with a spy and assert that repeated inputs do not call it again. Test eviction by exceeding `maxEntries`.
- **Library support.** Python's `functools.lru_cache` and `functools.cache`, lodash's `memoize`, React's `useMemo` and `memo`, and reselect's selectors are production-grade memoizers.

## Known uses

- Python's standard library provides `functools.lru_cache` as a decorator for memoizing functions.
- React exposes `useMemo` and `React.memo` to skip recomputation and re-rendering when inputs are unchanged.
- Reselect builds memoized selectors for Redux state, recomputing derived data only when its inputs change.
- Packrat parsers memoize parse results per position to guarantee linear-time parsing of parsing expression grammars.
- Prolog systems such as XSB implement tabling, which is memoization of logic queries.

## Related patterns

- [Pure Function](../pure-function/): the precondition that makes memoization safe.
- [Lazy Evaluation](../lazy-evaluation/): call-by-need is memoization of a single deferred value; memoization extends it to a function over many inputs.
- [Request Coalescing](../request-coalescing/): shares one in-flight request among concurrent callers; promise memoization does the same and then keeps the answer.
- [Cache-Aside](../cache-aside/): an application-managed data cache with explicit invalidation, for data that changes.
- [Read-Through Cache](../read-through-cache/): a cache that loads on miss behind a data-store interface, usually shared across processes.
- [Higher-Order Function](../higher-order-function/): `memoize` takes a function and returns one.
- [Closure](../closure/): the memo table lives in the wrapper's closure.
- [Proxy](../proxy/): the object-oriented counterpart, a caching proxy in front of an expensive service object.

## References and further reading

- Donald Michie, "'Memo' Functions and Machine Learning", *Nature* 218, 1968, pages 19 to 22. The paper that coined the term. <https://doi.org/10.1038/218019a0>
- Peter Norvig, "Techniques for Automatic Memoization with Applications to Context-Free Parsing", *Computational Linguistics* 17(1), 1991.
- Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, and Clifford Stein, *Introduction to Algorithms*, MIT Press. The dynamic programming chapter covers memoized top-down solutions.
- Harold Abelson and Gerald Jay Sussman with Julie Sussman, *Structure and Interpretation of Computer Programs*, 2nd edition, MIT Press, 1996. Exercise 3.27 introduces memoization with tables.
- Python documentation, "functools: Higher-order functions and operations on callable objects". <https://docs.python.org/3/library/functools.html>
- React documentation, "useMemo". <https://react.dev/reference/react/useMemo>
- Reselect documentation. <https://reselect.js.org/>
- Wikipedia, "Memoization". <https://en.wikipedia.org/wiki/Memoization>
