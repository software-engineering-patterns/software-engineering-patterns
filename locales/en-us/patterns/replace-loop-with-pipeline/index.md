---
title: Replace Loop with Pipeline
slug: replace-loop-with-pipeline
category: refactorings
kind: refactoring
summary: Rewrite a loop that filters, transforms, and accumulates a collection as a chain of collection operations such as filter, map, and reduce.
aliases:
  - Replace Loop with Collection Pipeline
tags:
  - refactoring
  - loops
  - functional-programming
  - collections
related:
  - split-loop
  - loops-code-smell
  - higher-order-function
  - pure-function
  - extract-function
  - lazy-evaluation
  - pipes-and-filters
  - mutable-data
---

# Replace Loop with Pipeline

## Summary

Replace Loop with Pipeline turns an imperative loop over a collection into a chain of operations, each of which takes a collection and returns a new one: `filter` to drop elements, `map` to transform them, `flatMap` to expand them, `reduce` to fold them into a single value. Martin Fowler calls such a chain a collection pipeline. The pipeline reads top to bottom as a description of what happens to the data, instead of a description of how an index walks through it. In TypeScript, the array methods and [higher-order functions](https://en.wikipedia.org/wiki/Higher-order_function) built into the language make this refactoring cheap and idiomatic.

## Motivation

Loops are the oldest way of processing collections, and they are flexible: anything can happen inside the body. That flexibility is the problem. To understand a loop, you read the whole body, track every variable it touches, and work out which `continue` skips which elements. The loop says how; you have to reconstruct the what.

A pipeline puts the what on the surface. Compare "for each order, skip it if it is canceled, skip it if it is under the threshold, otherwise push its customer id onto a list" with `orders.filter(isActive).filter(isLarge).map(o => o.customerId)`. Each stage has one job, its name says what that job is, and data flows in one direction. Fowler's second edition lists [Loops](../loops-code-smell/) as a code smell for this reason: in a language with first-class functions, a plain loop is often a missed opportunity to say what you mean.

There are practical benefits beyond reading:

- **Fewer mutable variables.** A loop typically needs an accumulator declared with `let` or an array that it pushes into. A pipeline produces its result as an expression, so the result can be a `const`. That removes a source of the bugs described under [Mutable Data](../mutable-data/).
- **Composable stages.** Each predicate or transformation is a small function that you can name, test, and reuse. `isLowOnStock` can be used by the reorder job and the dashboard alike.
- **Easier change.** Adding a stage, such as "also exclude discontinued items", is a one-line insertion rather than another `if` buried in the body.
- **Type inference.** TypeScript follows the element type through each stage, and type-guard predicates passed to `filter` narrow the element type for the stages after them.

Fowler explored this in his 2015 article "Refactoring with Loops and Collection Pipelines" before it became a named refactoring in the second edition of *Refactoring*. The idea is older than either: Unix shell [pipelines](https://en.wikipedia.org/wiki/Pipeline_(software)), Smalltalk's collection protocol, and Lisp's sequence functions all express computation as a series of transformations over a stream of values.

Do not confuse this with [Pipes and Filters](../pipes-and-filters/), which is an architectural pattern for connecting independent processing components, often across processes, with queues or streams between them. Replace Loop with Pipeline works inside a single function on an in-memory collection.

## Mechanics

1. **Make sure the loop does one thing.** If it accumulates several results, apply [Split Loop](../split-loop/) first. A pipeline expresses one computation.
2. **Create a variable for the pipeline's input.** Usually this is the collection the loop iterates. If the loop iterates something else, like a range of indexes or the lines of a string, start from an expression that produces an array (`text.split("\n")`, `Array.from({ length: n }, (_, i) => i)`).
3. **Move each part of the loop body into a pipeline stage, starting from the top.** A guard with `continue` becomes a `filter` with the inverted condition. A computation of a new value becomes a `map`. A nested loop that produces several values per element becomes a `flatMap`. Run the tests after each stage.
4. **Replace the accumulation.** `result.push(x)` disappears once `map` produces the values. A running total becomes a `reduce`, or a dedicated operation like `some`, `every`, `find`, or `length` when one fits.
5. **Assign the pipeline to the result variable and delete the loop.** Make the result `const`.
6. **Extract and name the stages that are not obvious.** A lambda longer than a line or two should become a named function. Run the tests.

## Example

A warehouse service builds a reorder list: SKUs (stock keeping units) at a given warehouse that have fallen below their reorder point, ignoring discontinued products, with the quantity to order, sorted by urgency. Here is the loop version:

```typescript
interface StockRecord {
  sku: string;
  warehouseId: string;
  onHand: number;
  reorderPoint: number;
  targetLevel: number;
  discontinued: boolean;
  supplierIds: string[];
}

interface ReorderLine {
  sku: string;
  quantity: number;
  coverage: number; // fraction of the reorder point still on hand
  supplierId: string;
}

export function buildReorderList(stock: readonly StockRecord[], warehouseId: string): ReorderLine[] {
  const result: ReorderLine[] = [];
  for (let i = 0; i < stock.length; i++) {
    const record = stock[i];
    if (record.warehouseId !== warehouseId) continue;
    if (record.discontinued) continue;
    if (record.onHand >= record.reorderPoint) continue;
    if (record.supplierIds.length === 0) continue;
    result.push({
      sku: record.sku,
      quantity: record.targetLevel - record.onHand,
      coverage: record.onHand / record.reorderPoint,
      supplierId: record.supplierIds[0],
    });
  }
  result.sort((a, b) => a.coverage - b.coverage);
  return result;
}
```

With `noUncheckedIndexedAccess` enabled in `tsconfig.json`, `stock[i]` and `record.supplierIds[0]` would also have type `... | undefined`, which is one more small reason to prefer iteration over indexing.

The loop does one thing, so there is nothing to split. Convert it stage by stage.

**Step 1: start the pipeline and convert the first guard.** `continue` when the warehouse differs becomes `filter` when it matches.

```typescript
const candidates = stock.filter((r) => r.warehouseId === warehouseId);
for (const record of candidates) {
  // remaining guards and push unchanged
}
```

**Step 2: convert the remaining guards.** Each `continue` becomes another `filter`. Run the tests after each.

**Step 3: replace the `push` with a `map`, and the sort.** The array produced by `map` is new, so sorting it does not affect the caller's data. With an ES2023 `lib` setting, `toSorted` makes that explicit.

After naming the predicates that carry domain rules, the result is:

```typescript
const isAt = (warehouseId: string) => (r: StockRecord) => r.warehouseId === warehouseId;
const isActive = (r: StockRecord) => !r.discontinued;
const isBelowReorderPoint = (r: StockRecord) => r.onHand < r.reorderPoint;

type SourcedStock = StockRecord & { supplierIds: [string, ...string[]] };
const hasSupplier = (r: StockRecord): r is SourcedStock => r.supplierIds.length > 0;

const toReorderLine = (r: SourcedStock): ReorderLine => ({
  sku: r.sku,
  quantity: r.targetLevel - r.onHand,
  coverage: r.onHand / r.reorderPoint,
  supplierId: r.supplierIds[0],
});

export function buildReorderList(stock: readonly StockRecord[], warehouseId: string): ReorderLine[] {
  return stock
    .filter(isAt(warehouseId))
    .filter(isActive)
    .filter(isBelowReorderPoint)
    .filter(hasSupplier)
    .map(toReorderLine)
    .toSorted((a, b) => a.coverage - b.coverage);
}

// Usage
const lines = buildReorderList(
  [
    { sku: "TEA-07", warehouseId: "BER-1", onHand: 4, reorderPoint: 20, targetLevel: 60, discontinued: false, supplierIds: ["SUP-3"] },
    { sku: "MUG-02", warehouseId: "BER-1", onHand: 15, reorderPoint: 25, targetLevel: 80, discontinued: false, supplierIds: ["SUP-1"] },
    { sku: "OLD-99", warehouseId: "BER-1", onHand: 0, reorderPoint: 10, targetLevel: 10, discontinued: true, supplierIds: ["SUP-1"] },
  ],
  "BER-1",
);
console.log(lines.map((l) => `${l.sku}: ${l.quantity}`)); // ["TEA-07: 56", "MUG-02: 65"]
```

The function body now states the business rule in the order a person would explain it. Two details are worth pointing out. `hasSupplier` is a type guard, so after that stage TypeScript knows each record has at least one supplier, and `toReorderLine` can read `supplierIds[0]` as a `string` even with `noUncheckedIndexedAccess` on. And each predicate is a [pure function](../pure-function/), so the rule "below reorder point" can be tested with a single object literal.

Four separate `filter` calls each create an intermediate array. For a few thousand stock records that cost is negligible. If this ran over millions of rows in a hot path, you could combine the predicates into one `filter`, or use the iterator helpers standardized in ECMAScript 2025 (`stock.values().filter(...).map(...)`), which process elements lazily one at a time without intermediate arrays. Measure before you reach for either.

## When to use

- **When a loop filters, transforms, or accumulates a collection, and the body is mostly guards and pushes.** This is the classic shape, and it converts almost line for line.
- **When a loop's result is built up in a mutable accumulator.** Turning it into an expression lets the result be `const` and removes a class of ordering bugs.
- **When the same filtering or mapping logic appears in several loops.** Name the predicate once and use it in each pipeline.
- **When a loop is hard to change because new conditions keep piling up in the body.** A pipeline makes each condition a separate, insertable stage.
- **When you want type narrowing to flow through the computation.** Type-guard predicates in `filter` narrow the element type for every later stage.
- **After Split Loop.** Once each loop computes one value, most of them become one- or two-stage pipelines.

## When to not use

- **When the loop needs early exit with complex state.** Finding the first element that satisfies a condition is easy (`find`, `some`). Stopping when a running total crosses a threshold, or when two conditions interact across iterations, is awkward as a pipeline and often clearer as a loop.
- **When each iteration performs sequential async work.** `for (const x of xs) await process(x)` runs one at a time. `xs.map(async ...)` starts everything at once, and `forEach` with an async callback does not wait at all. A loop is the honest way to express sequential awaits; for controlled concurrency use a dedicated helper, not a bare pipeline.
- **When the reduce would be harder to read than the loop.** A `reduce` with a complex accumulator object and several branches inside the callback is a loop wearing a disguise. Keep the loop, or split the computation further.
- **When profiling shows the intermediate arrays matter.** In tight paths over very large arrays, a single loop can be measurably faster and allocate less. Keep the loop, name it well, and leave a comment pointing at the measurement.
- **When the body exists mainly for side effects.** Sending an email to each customer is a loop, not a pipeline. Using `map` for effects and discarding the result confuses readers. Keep effectful iteration as `for...of`, ideally after a pipeline has selected which elements to act on.
- **When your team does not read pipelines fluently.** This is rarely a lasting reason, since the array methods are standard JavaScript, but a long chain of clever point-free stages can lose readers who would follow a loop. Favor named predicates over dense inline lambdas.

## Inverse refactoring

Fowler names no inverse, though you can always replace a pipeline with a loop. Do so for the reasons listed above: measured performance, complex early exits, or sequential async work. When you do, keep the predicates as named functions and call them from the loop body.

## Related patterns

- [Split Loop](../split-loop/): the usual first step, so that each loop computes a single result before you convert it.
- [Loops](../loops-code-smell/): the code smell this refactoring addresses.
- [Higher-Order Function](../higher-order-function/): the language feature that pipeline stages are built on.
- [Pure Function](../pure-function/): pipeline stages work best when predicates and transforms have no side effects.
- [Extract Function](../extract-function/): name nontrivial stages so the pipeline reads as a sentence.
- [Lazy Evaluation](../lazy-evaluation/): iterator-based pipelines process elements on demand instead of building intermediate arrays.
- [Pipes and Filters](../pipes-and-filters/): the architectural pattern with the same shape at the level of components and processes.
- [Mutable Data](../mutable-data/): pipelines remove the mutable accumulators that loops usually need.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 8, "Moving Features", describes Replace Loop with Pipeline. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Replace Loop with Pipeline", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/replaceLoopWithPipeline.html>
- Martin Fowler, "Collection Pipeline", martinfowler.com, 2015. Defines the collection pipeline and surveys it across languages. <https://martinfowler.com/articles/collection-pipeline/>
- Martin Fowler, "Refactoring with Loops and Collection Pipelines", martinfowler.com, 2015. A series of worked conversions from loops to pipelines. <https://martinfowler.com/articles/refactoring-pipelines.html>
- MDN Web Docs, "Array". Reference for `filter`, `map`, `flatMap`, `reduce`, `toSorted`, and related methods. <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array>
- MDN Web Docs, "Iterator". Reference for the iterator helper methods that allow lazy pipelines. <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Iterator>
- Harold Abelson and Gerald Jay Sussman with Julie Sussman, *Structure and Interpretation of Computer Programs*, 2nd edition, MIT Press, 1996. Section 2.2.3 presents sequences as conventional interfaces, the idea behind collection pipelines.
- Wikipedia, "Pipeline (software)". <https://en.wikipedia.org/wiki/Pipeline_(software)>
