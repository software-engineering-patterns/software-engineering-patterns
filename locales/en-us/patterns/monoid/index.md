---
title: Monoid
slug: monoid
category: functional
kind: pattern
summary: A type with an associative way to combine two values and an empty value that changes nothing, which lets you merge any number of values in any grouping, in parallel, incrementally, or across machines, and always get the same answer.
aliases:
  - Combinable
tags:
  - functional-programming
  - algebra
  - aggregation
  - parallelism
related:
  - fold
  - reducer
  - mapreduce
  - conflict-free-replicated-data-type
  - applicative-functor
  - monad
  - composite
  - functor
---

# Monoid

## Summary

A monoid is a type together with a combine operation and an empty value. Combining must be [associative](https://en.wikipedia.org/wiki/Associative_property): `(a + b) + c` equals `a + (b + c)`. The empty value must be an [identity element](https://en.wikipedia.org/wiki/Identity_element): combining it with anything leaves that thing unchanged. Numbers under addition, strings under concatenation, and lists under append are monoids, and so is any record whose fields are monoids. Those two small rules are enough to let you split work into chunks, summarize each chunk anywhere, and merge the summaries later with confidence.

## Also known as

Combinable. Haskell calls the operations `mempty` and `<>` (formerly `mappend`); Cats and fp-ts call them `empty` and `combine` or `concat`. A monoid without the empty value is a [semigroup](https://en.wikipedia.org/wiki/Semigroup).

## Intent

Describe how values of a type merge, once, as a small reusable object, so that aggregation code can be generic, parallel, incremental, and correct regardless of how the input is grouped or split.

## Problem

A retail company with 400 stores wants a sales dashboard: order count, revenue, largest single order, and first and last sale time, per store, per region, per day, and for the month. The first implementation loads every order for the selected range and loops over them:

```typescript
let count = 0, revenue = 0, largest = 0, first = Infinity, last = -Infinity;
for (const o of orders) {
  count++;
  revenue += o.totalCents;
  largest = Math.max(largest, o.totalCents);
  first = Math.min(first, o.placedAt);
  last = Math.max(last, o.placedAt);
}
```

This is fine for one store on one day. For the month across all stores it means scanning tens of millions of rows on every page load. The obvious fix is to precompute daily summaries per store and combine those. But then the team writes a second, slightly different loop that merges summaries, and a third that merges regional summaries in a worker pool. One of them initializes `largest` to `undefined` instead of zero. Another computes "average order value" per store and then averages the averages, which gives the wrong answer whenever stores have different order counts. Each merge path is its own little piece of arithmetic with its own bugs.

## Context and forces

- **Data is too large for one pass.** You need to split it by time, shard, or partition and summarize the parts.
- **Partial results must merge correctly.** Daily rollups must add up to the monthly figure; shard summaries must add up to the global one.
- **Grouping is out of your control.** Parallel workers, streaming windows, and retries combine pieces in arbitrary groupings.
- **Empty inputs happen.** A store with no sales today must produce a summary that does not disturb the totals.
- **Some statistics do not merge.** Averages, medians, and distinct counts cannot be combined from their final values alone.
- **The merge logic should exist once.** Every aggregation path should use the same definition.

## Solution

Define a `Monoid<A>` with two members: `empty: A` and `concat(x: A, y: A): A`. Then insist on the two laws:

1. **Associativity.** `concat(concat(x, y), z)` equals `concat(x, concat(y, z))`.
2. **Identity.** `concat(empty, x)` and `concat(x, empty)` both equal `x`.

Associativity is what buys parallelism: you can split a list anywhere, combine each part independently, and combine the results, and the answer is the same as a single left-to-right pass. Identity is what buys safe handling of empty partitions and gives every [Fold](../fold/) a starting value.

Build bigger monoids from smaller ones. A record whose fields are each monoids is itself a monoid, combining field by field. That is the key move: design the summary type so every field is mergeable, and the whole summary becomes mergeable for free.

When a statistic does not merge directly, store something that does. An average is not a monoid, but the pair (sum, count) is, and the average is computed at the end. Distinct counts are not a monoid as integers, but sets under union are, and so are probabilistic sketches such as HyperLogLog.

The participants are:

- **The carrier type** `A`: the summary being merged.
- **`empty`**: the neutral summary of nothing.
- **`concat`**: the associative merge.
- **A lift function** that turns one input record into a summary of one.
- **A fold** (`concatAll`) that merges any number of summaries.

Commutativity (`concat(x, y)` equals `concat(y, x)`) is a separate, optional property. Sums and maximums have it; string concatenation does not. Some distributed systems need it because they cannot control arrival order.

## Structure

```mermaid
flowchart TB
    O1["orders, store 17, day 1"] --> L1["summarize"]
    O2["orders, store 17, day 2"] --> L2["summarize"]
    O3["orders, store 42, day 1"] --> L3["summarize"]
    O4["orders, store 42, day 2"] --> L4["summarize"]
    L1 --> C1{"concat"}
    L2 --> C1
    L3 --> C2{"concat"}
    L4 --> C2
    C1 --> C3{"concat"}
    C2 --> C3
    C3 --> M["monthly summary, all stores"]
```

Each leaf turns raw orders into a summary using the lift function and `concatAll`. Summaries are then merged pairwise in a tree. Because `concat` is associative, the tree's shape does not matter: you can merge by store first, by day first, or in whatever order workers finish, and you get the same monthly figure. Stored daily summaries can be merged again tomorrow without rereading a single order.

## Example

A tiny monoid toolkit: the interface, a few primitive instances, a record combinator, and a fold.

```typescript
interface Monoid<A> {
  readonly empty: A;
  concat(x: A, y: A): A;
}

const sum: Monoid<number> = { empty: 0, concat: (x, y) => x + y };
const max: Monoid<number> = { empty: -Infinity, concat: (x, y) => Math.max(x, y) };
const min: Monoid<number> = { empty: Infinity, concat: (x, y) => Math.min(x, y) };

// A record of monoids is a monoid, combined field by field.
function struct<A extends object>(fields: { [K in keyof A]: Monoid<A[K]> }): Monoid<A> {
  const keys = Object.keys(fields) as (keyof A)[];
  const build = (pick: <K extends keyof A>(k: K) => A[K]): A => {
    const out = {} as A;
    for (const k of keys) out[k] = pick(k);
    return out;
  };
  return {
    empty: build((k) => fields[k].empty),
    concat: (x, y) => build((k) => fields[k].concat(x[k], y[k])),
  };
}

const concatAll = <A>(m: Monoid<A>, values: Iterable<A>): A => {
  let acc = m.empty;
  for (const v of values) acc = m.concat(acc, v);
  return acc;
};
```

The sales summary is designed so every field merges. Note that it stores revenue and order count, not average order value:

```typescript
interface Order {
  storeId: string;
  totalCents: number;
  placedAt: number; // epoch milliseconds
}

interface SalesSummary {
  orders: number;
  revenueCents: number;
  largestOrderCents: number;
  firstSaleAt: number;
  lastSaleAt: number;
}

const SalesSummary: Monoid<SalesSummary> = struct<SalesSummary>({
  orders: sum,
  revenueCents: sum,
  largestOrderCents: max,
  firstSaleAt: min,
  lastSaleAt: max,
});

const summarize = (order: Order): SalesSummary => ({
  orders: 1,
  revenueCents: order.totalCents,
  largestOrderCents: order.totalCents,
  firstSaleAt: order.placedAt,
  lastSaleAt: order.placedAt,
});

const averageOrderCents = (s: SalesSummary): number | undefined =>
  s.orders === 0 ? undefined : Math.round(s.revenueCents / s.orders);
```

A nightly job writes one summary per store per day. The dashboard merges stored summaries, never raw orders, and the answer is identical to a full scan:

```typescript
const ordersByStoreDay: Order[][] = [
  [{ storeId: "17", totalCents: 4_500, placedAt: Date.parse("2026-05-01T09:12:00Z") },
   { storeId: "17", totalCents: 12_000, placedAt: Date.parse("2026-05-01T17:40:00Z") }],
  [{ storeId: "42", totalCents: 800, placedAt: Date.parse("2026-05-01T08:03:00Z") }],
  [], // store 99 was closed: its summary is SalesSummary.empty
];

const daily = ordersByStoreDay.map((orders) => concatAll(SalesSummary, orders.map(summarize)));
const month = concatAll(SalesSummary, daily);

console.log(month.orders, month.revenueCents, month.largestOrderCents, averageOrderCents(month));
// 3 17300 12000 5767

// Associativity in action: any grouping gives the same answer.
const [a, b, c] = daily;
console.log(
  JSON.stringify(SalesSummary.concat(SalesSummary.concat(a, b), c)) ===
    JSON.stringify(SalesSummary.concat(a, SalesSummary.concat(b, c))),
); // true
```

The same `concatAll` would merge summaries from a pool of workers, from a streaming window, or from a cache of yesterday's rollups. There is one definition of "merge", and it is tested once.

## When to use

- You aggregate large data sets by splitting them into partitions, shards, time buckets, or batches and merging the partial results.
- You maintain rollups (hourly, daily, monthly) and want higher levels computed from lower ones instead of from raw data.
- You want to parallelize a reduction safely, or stream it with windows that merge.
- You merge configuration layers, permission sets, feature flags, or validation errors, and want a single, testable definition of how two layers combine.
- You need a starting value for a [Fold](../fold/) or a [Reducer](../reducer/) and want empty inputs handled without special cases.

## When to not use

- The operation is not associative. Subtraction, averaging final averages, and "last write wins" without a reliable tiebreaker all break the laws and will give grouping-dependent answers.
- There is no sensible empty value. Use a semigroup (combine only), and handle the empty case explicitly, often with an [Option Type](../option-type/).
- The data fits comfortably in memory and is aggregated in exactly one place. A plain loop is clearer.
- The statistic is exact and holistic, such as an exact median or exact percentile over all data, and no mergeable summary is precise enough for the business. You need the raw data or an approximate sketch that the business has accepted.
- Merges must respect business invariants that span values (for example, inventory that may not go negative). A monoid merge has no way to reject a combination.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Correct results under any grouping, so parallel and incremental aggregation are safe | Forces you to redesign summaries (store sum and count, not average) |
| One small definition of "merge", reusable across batch, stream, and cache | Laws are not checked by the compiler; a non-associative `concat` fails silently |
| Records of monoids are monoids, so complex summaries compose from simple parts | Identity values like `Infinity` need care when displayed or serialized |
| Empty partitions are handled by `empty`, with no special cases | Some useful statistics only have approximate monoid forms |
| Enables rollups that avoid rescanning raw data | The vocabulary is abstract for people who think of it as "just adding things up" |

The central tension is between convenience of the final number and mergeability of the intermediate one. The numbers people want to see (averages, rates, percentiles) are usually not monoids. The numbers you must store to get there (sums, counts, sketches) are less friendly but merge perfectly. Store the mergeable form, derive the friendly form at the edge, and you get both.

## Implementation notes

- **Test the laws.** Generate random values and check associativity and identity with a property-based testing tool. Floating-point addition is only approximately associative, so use integers (cents, not dollars) for money.
- **Watch the identity values.** `-Infinity` and `Infinity` are the right identities for `max` and `min`, but `JSON.stringify` turns them into `null`. Either map them at the serialization boundary or wrap the field in an optional type whose empty value is "none".
- **A type can have several monoids.** Numbers combine under sum, product, min, and max. Pass the monoid explicitly rather than attaching one to the type.
- **Functions into a monoid form a monoid.** Combining two `(order) => Discount` functions point by point gives a new one, a neat way to merge policies or rules.
- **Commutative and idempotent monoids converge.** If `concat` is also commutative and idempotent (like set union or max), duplicates and reordering cannot change the result. That is the basis of state-based [Conflict-Free Replicated Data Types](../conflict-free-replicated-data-type/).
- **Errors and logs are monoids too.** Error accumulation in an [Applicative Functor](../applicative-functor/) and log merging in a writer [Monad](../monad/) both rely on one.

## Known uses

- Twitter's Algebird library for Scala provides monoids for sums, top-K lists, HyperLogLog, Count-Min sketches, and Bloom filters, and powers the Summingbird framework, which runs the same aggregation on batch and streaming systems.
- Hadoop MapReduce combiners and Apache Spark's `reduce` and `aggregate` require the combining function to be associative (and commutative for some operations), so results do not depend on partitioning.
- Haskell's `Semigroup` and `Monoid` type classes in `base`, used throughout the ecosystem.
- Cats `Monoid` in Scala and fp-ts `Monoid` in TypeScript.
- Java's `Stream.reduce(identity, accumulator)` documents that the accumulator must be associative and the identity must be an identity, the monoid laws by another name.

## Related patterns

- [Fold](../fold/): the traversal that consumes a monoid; the monoid supplies the starting value and the combining step.
- [Reducer](../reducer/): a step function `(state, input) => state`; when state and input share a type and the step is associative, it is a monoid.
- [MapReduce](../mapreduce/): the map phase lifts records into summaries; the reduce phase merges them with a monoid.
- [Conflict-Free Replicated Data Type](../conflict-free-replicated-data-type/): replicas converge because merging is associative, commutative, and idempotent.
- [Applicative Functor](../applicative-functor/): accumulating validation merges errors with a monoid.
- [Monad](../monad/): the writer monad merges logs with a monoid.
- [Composite](../composite/): an object-oriented way to treat a group like an individual; a monoid gives the same "a whole is like a part" property to values.

## References and further reading

- Brent Yorgey, "The Typeclassopedia", *The Monad.Reader*, Issue 13, 2009. Includes the Semigroup and Monoid classes and their laws. <https://wiki.haskell.org/Typeclassopedia>
- Brent A. Yorgey, "Monoids: Theme and Variations (Functional Pearl)", *Proceedings of the 2012 Haskell Symposium*, ACM, 2012.
- Jimmy Lin, "Monoidify! Monoids as a Design Principle for Efficient MapReduce Algorithms", arXiv, 2013.
- Oscar Boykin, Sam Ritchie, Ian O'Connell, and Jimmy Lin, "Summingbird: A Framework for Integrating Batch and Online MapReduce Computations", *Proceedings of the VLDB Endowment*, 7(13), 2014.
- Marc Shapiro, Nuno Preguiça, Carlos Baquero, and Marek Zawirski, "Conflict-free Replicated Data Types", *Stabilization, Safety, and Security of Distributed Systems* (SSS 2011), Lecture Notes in Computer Science 6976, Springer, 2011.
- Haskell `base` library documentation, "Data.Monoid". <https://hackage.haskell.org/package/base/docs/Data-Monoid.html>
- Typelevel Cats documentation, "Monoid". <https://typelevel.org/cats/typeclasses/monoid.html>
- Twitter, Algebird. <https://github.com/twitter/algebird>
- Wikipedia, "Monoid". <https://en.wikipedia.org/wiki/Monoid>
