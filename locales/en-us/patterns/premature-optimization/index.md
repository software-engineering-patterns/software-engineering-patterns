---
title: Premature Optimization
slug: premature-optimization
category: anti-patterns
kind: anti-pattern
summary: Making code faster, more compact, or more clever before you know it matters, trading clarity for performance gains you have not measured.
aliases:
  - Optimizing Without Measuring
tags:
  - performance
  - simplicity
  - maintainability
  - profiling
related:
  - keep-it-simple
  - you-arent-gonna-need-it
  - n-1-query-problem
  - memoization
  - cache-aside
  - gold-plating
  - application-metrics
  - golden-hammer
---

# Premature Optimization

## Summary

Premature optimization is spending design effort and code complexity on performance before you know where the performance problems are. It shows up as hand-rolled caches, bit-twiddling, object pools, denormalized data, and clever data structures in code that was never slow, while the real bottleneck sits somewhere else untouched. The phrase comes from Donald Knuth's 1974 paper, and the full sentence is more balanced than the slogan: "We should forget about small efficiencies, say about 97% of the time: premature optimization is the root of all evil. Yet we should not pass up our opportunities in that critical 3%." The anti-pattern is the missing measurement, not the optimization.

## Also known as

Optimizing without measuring, micro-optimization, "speed for its own sake". You will also see the British spelling, *premature optimisation*. Michael A. Jackson's rules of program optimization put it bluntly: don't do it, and (for experts only) don't do it yet.

## Symptoms

- **Clever code with no benchmark behind it.** Bit shifts instead of division, manual loop unrolling, or hand-written parsing, and no profile or test showing the plain version was too slow.
- **Caches without a hit rate.** A [memoization](../memoization/) layer or in-process cache that nobody measured, with no invalidation story and no metric showing it helps.
- **Object pools and buffer reuse in garbage-collected languages** for objects that are cheap to allocate, adding lifecycle bugs to save microseconds.
- **Denormalized data "for speed"** in a system with a few thousand rows, which now needs synchronization logic to stay consistent.
- **Design discussions that start with performance.** The first question about a new feature is "but is it fast?" rather than "is it correct, and does anyone need it?"
- **Comments like "faster this way".** Assertions of speed with no number attached.
- **Slow pages that the optimized code is not part of.** The checkout takes three seconds, and the team's carefully tuned function accounts for two milliseconds of it.

## Causes

- **Intuition about performance is unreliable.** Rob Pike's rules of programming open with the observation that you cannot tell where a program will spend its time, because bottlenecks occur in surprising places. Without a profiler, people optimize what looks expensive, not what is.
- **Optimization is fun and visible.** Shaving microseconds is a satisfying puzzle with a clear score, more immediately rewarding than clarifying a domain model.
- **Habits from other contexts.** Techniques that mattered in embedded C, game engines, or high-frequency trading get carried into a web service where the database round trip dominates everything.
- **Fear of future scale.** "What if we have a million users?" leads to complexity for a load that may never arrive, the performance form of [You Aren't Gonna Need It](../you-arent-gonna-need-it/).
- **No measurement tools in place.** If you cannot easily profile or trace production, every performance decision is a guess.
- **Misreading Knuth in reverse.** Some teams treat "premature optimization is evil" as permission to ignore performance entirely, which creates the opposite problem.

## Consequences

- **Harder code for no benefit.** Clever code is harder to read, review, and change. The cost is paid every time someone touches it; the speed gain may be zero.
- **New bugs.** Caches serve stale data, pools leak or reuse objects that were still referenced, and manual tricks break on edge cases (negative numbers, Unicode, overflow).
- **The real bottleneck survives.** Effort spent on a function that runs for microseconds is effort not spent on the query that runs for seconds.
- **Locked-in designs.** Structural optimizations such as denormalized tables or custom binary formats are expensive to undo when requirements change.
- **Misleading confidence.** The team believes the system is "already optimized" and stops looking.
- **The opposite failure is real too.** Ignoring performance in decisions that are expensive to change later, such as data access patterns, API granularity, and algorithmic complexity on large inputs, is not avoided premature optimization; it is a design mistake.

## Example

An order history page is slow. A developer, sure that formatting is the hot spot, rewrites the formatter with a hand-rolled cache and integer tricks.

```typescript
interface OrderRow { id: string; customerId: string; placedAt: Date; totalCents: number }
interface LineRow { orderId: string; sku: string; quantity: number }
interface Db {
  ordersFor(customerId: string): Promise<OrderRow[]>;
  linesFor(orderId: string): Promise<LineRow[]>;
}

// "Optimized" money formatting: a cache plus integer arithmetic.
const formatCache = new Map<number, string>();
function formatCents(cents: number): string {
  const hit = formatCache.get(cents);
  if (hit !== undefined) return hit;
  const dollars = (cents / 100) | 0; // truncates toward zero; wraps for very large values
  const rem = cents - dollars * 100;
  const out = "$" + dollars + "." + (rem < 10 ? "0" + rem : rem);
  formatCache.set(cents, out); // grows forever
  return out;
}

export async function orderHistory(db: Db, customerId: string) {
  const orders = await db.ordersFor(customerId);
  const result = [];
  for (const o of orders) {
    const lines = await db.linesFor(o.id); // one query per order
    result.push({ id: o.id, total: formatCents(o.totalCents), itemCount: lines.reduce((n, l) => n + l.quantity, 0) });
  }
  return result;
}
```

The formatter now has three bugs: no thousands separators, wrong output for refunds such as `-5` cents (it prints `$0.0-5`), and a cache that grows without bound in a long-running server. And the page is no faster, because formatting 200 numbers takes microseconds while the loop issues 201 sequential database queries, the [N+1 Query Problem](../n-1-query-problem/). A ten-minute look at a trace would have shown it.

## Refactored solution

Write the clear version first, measure where time goes, and optimize only the part the measurements point to. Then keep the measurement, as a benchmark or a production metric, so the optimization stays justified.

```typescript
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const formatCents = (cents: number): string => usd.format(cents / 100);

interface BatchDb extends Db {
  lineCountsFor(orderIds: string[]): Promise<Map<string, number>>; // one GROUP BY query
}

async function timed<T>(label: string, work: () => Promise<T>, record: (label: string, ms: number) => void): Promise<T> {
  const start = performance.now();
  try {
    return await work();
  } finally {
    record(label, performance.now() - start);
  }
}

export async function orderHistory(db: BatchDb, customerId: string, record: (label: string, ms: number) => void) {
  const orders = await timed("orders.query", () => db.ordersFor(customerId), record);
  const counts = await timed("lines.query", () => db.lineCountsFor(orders.map((o) => o.id)), record);
  return orders.map((o) => ({
    id: o.id,
    total: formatCents(o.totalCents),
    itemCount: counts.get(o.id) ?? 0,
  }));
}

// Usage: in production, record feeds a histogram; here it logs.
const fakeDb: BatchDb = {
  ordersFor: async () => [{ id: "A-1", customerId: "c-1", placedAt: new Date(), totalCents: -5 }],
  linesFor: async () => [],
  lineCountsFor: async (ids) => new Map(ids.map((id) => [id, 3])),
};
orderHistory(fakeDb, "c-1", (label, ms) => console.log(`${label} ${ms.toFixed(1)}ms`)).then((rows) => console.log(rows));
```

The formatter is now one line, correct for negatives, separators, and locales, and still far too fast to matter on this page. The real fix is the batched query: two round trips instead of 201. The timing hooks stay in place, so if the page slows down again, the data says where.

A working method for performance:

1. **Set a target.** "The order history page responds in under 300 ms at the 95th percentile" is something you can test. "Fast" is not.
2. **Measure before changing anything.** Use a [profiler](https://en.wikipedia.org/wiki/Profiling_(computer_programming)), distributed traces, or [application metrics](../application-metrics/) on realistic data.
3. **Fix the biggest cost first.** [Amdahl's law](https://en.wikipedia.org/wiki/Amdahl%27s_law) says that speeding up a part that takes 1 percent of the time can never save more than 1 percent.
4. **Prefer structural fixes over tricks.** Fewer round trips, better indexes, the right algorithm, or caching at the right layer with [Cache-Aside](../cache-aside/) usually beat micro-optimizations.
5. **Measure again,** and keep a benchmark or alert so regressions are caught.
6. **Leave the rest clear.** Code that is not on the hot path should be optimized for the reader.

## When to use

Optimizing early is sometimes correct, because the "critical 3%" is known in advance:

- **Algorithmic complexity on known large inputs.** Choosing an O(n log n) approach over O(n²) for a dataset you know will have millions of records is design, not premature optimization.
- **Decisions that are expensive to reverse.** Data access patterns, API granularity, storage layout, and network topology are hard to change later; a little early thought about performance is cheap insurance.
- **Performance is the product.** Game engines, trading systems, databases, compilers, and real-time control systems have performance requirements from day one, and teams there profile constantly.
- **Hard resource limits.** Embedded devices, mobile battery budgets, or serverless cost ceilings make efficiency a functional requirement.
- **Known hot paths from previous systems.** If you have measured the same workload before, you are not guessing.

## When to not use

- **When you have no measurement.** No profile, no trace, no benchmark: no optimization.
- **When the code is not on a hot path.** Configuration loading, admin screens, and one-off scripts rarely deserve clever code.
- **When the optimization hurts correctness or clarity** and the gain is small or unknown.
- **When requirements are still moving.** Optimized structures make change expensive at the moment change is most likely.
- **When a simpler structural fix exists.** Batch the queries, add the index, or cache the response before you tune the loop.

## Related patterns

- [Keep It Simple](../keep-it-simple/): the default this anti-pattern violates; simple code is easier to optimize later, once you know where.
- [You Aren't Gonna Need It](../you-arent-gonna-need-it/): building for load you do not have is a specific case of building what you do not need.
- [N+1 Query Problem](../n-1-query-problem/): a common real bottleneck that premature micro-optimization overlooks.
- [Memoization](../memoization/) and [Cache-Aside](../cache-aside/): legitimate optimizations when measurements justify them and invalidation is understood.
- [Gold Plating](../gold-plating/): adding unrequested features; premature optimization is adding unrequested speed. Both spend effort on value nobody asked for.
- [Application Metrics](../application-metrics/): the measurements that turn a guess into a decision.
- [Golden Hammer](../golden-hammer/): reaching for a favorite performance technique whether or not the problem calls for it.

## References and further reading

- Donald E. Knuth, "Structured Programming with go to Statements", *ACM Computing Surveys*, 6(4), 1974. The source of the "premature optimization" quotation, in a discussion of when efficiency matters. <https://doi.org/10.1145/356635.356640>
- Rob Pike, "Notes on Programming in C", 1989. Includes his rules about measuring before tuning.
- Michael A. Jackson, *Principles of Program Design*, Academic Press, 1975. Source of the "rules of optimization".
- Jon Bentley, *Programming Pearls*, 2nd edition, Addison-Wesley, 1999. Practical performance work driven by measurement and better algorithms.
- Brendan Gregg, *Systems Performance: Enterprise and the Cloud*, 2nd edition, Addison-Wesley, 2020. Methodologies for finding real bottlenecks.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Discusses refactoring and performance, and why well-factored code is easier to tune. <https://refactoring.com/>
- Wikipedia, "Program optimization". <https://en.wikipedia.org/wiki/Program_optimization>
- Wikipedia, "Amdahl's law". <https://en.wikipedia.org/wiki/Amdahl%27s_law>
