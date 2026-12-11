---
title: Loops
slug: loops-code-smell
category: code-smells
kind: code-smell
summary: A hand-written loop that filters, transforms, and accumulates in one body hides what the code computes; a collection pipeline usually says it more plainly.
aliases: []
tags:
  - refactoring
  - collections
  - functional-programming
  - readability
related:
  - replace-loop-with-pipeline
  - split-loop
  - higher-order-function
  - fold
  - long-function
  - mutable-data
  - iterator
  - extract-function
---

# Loops

## Summary

The Loops smell is a `for` or `while` loop that does several jobs at once: skipping some elements, computing something from the rest, and accumulating results into variables declared above it. The loop works, but a reader has to simulate it in their head to learn what it produces. Martin Fowler added this smell to the second edition of *Refactoring* (2018), arguing that once a language has first-class functions, a [collection pipeline](https://martinfowler.com/articles/collection-pipeline/) of operations such as filter, map, and reduce usually states the same intent more directly.

## Symptoms

- A loop body contains a mix of `continue` guards, calculations, and `push` or `+=` statements into several outer variables.
- Accumulator variables (`let total = 0`, `const result = []`) are declared before the loop and only make sense once the loop has finished.
- The loop computes two or three unrelated results in one pass "for efficiency".
- Index arithmetic (`items[i]`, `i < items.length`) appears where the index itself is never used for anything except reaching the element.
- Hand-rolled deduplication, grouping, or searching (`indexOf(x) === -1`, nested loops to find a match) that the standard library already provides.
- A comment above the loop explains what it computes, because the code does not.

None of these alone proves a problem. The smell is strongest when the loop is the main reason a function is long, and when you cannot name the loop's output without reading every line of it.

## Why it hurts

**The intent is buried in mechanics.** A loop tells you *how* to walk a collection, one step at a time. A pipeline tells you *what* you want: "the discontinued items removed, the rest turned into reorder lines, sorted by cost." When you read `filter(needsReorder).map(toReorderLine)`, each stage names its purpose. When you read a 20-line loop, you reconstruct those stages yourself, every time.

**Several concerns share one body.** A loop that computes a list, a total, and a set of distinct keys entangles three calculations. Changing one risks breaking the others, and none of them can be extracted or reused without first untangling the loop. This is where Loops and [Long Function](../long-function/) reinforce each other: the loop is often the largest block in the function, and it resists [Extract Function](../extract-function/) because its pieces all write to shared variables.

**Mutable accumulators invite bugs.** Each accumulator is a small piece of [Mutable Data](../mutable-data/). Off-by-one errors, a `continue` placed above an accumulation that should still run, or a forgotten reset when the loop is later wrapped in another loop are all classic failures. Pipelines replace most of these variables with values computed once.

**It hides the cost of what you are doing.** Ironically, the "single pass for efficiency" loop often contains an `indexOf` inside it, turning a linear walk into quadratic work. When each stage is a named operation, it is easier to see where a `Set` or `Map` belongs.

## Causes

- **Habit and history.** Many developers learned to program in languages where an explicit loop was the only way to process a collection. The habit outlives the limitation.
- **Incremental growth.** The loop started with one job. A second accumulator was added for a new report field, then a filter for a new business rule, and nobody stepped back.
- **Premature performance worry.** "One loop is faster than three" sounds right, and for most in-memory collections of hundreds or thousands of elements it makes no measurable difference.
- **Unfamiliar library functions.** If nobody on the team reaches for `flatMap`, `some`, `Object.groupBy`, or `new Set`, everything becomes a loop.
- **Copy-and-paste templates.** A loop copied from elsewhere arrives with its structure, and new logic is squeezed into it.

## Example

An inventory service builds a reorder report: every active stock item below its reorder point becomes a line, the report needs the total cost, and purchasing wants the list of warehouses involved.

```typescript
interface StockItem {
  sku: string;
  warehouse: string;
  onHand: number;
  reorderPoint: number;
  unitCostCents: number;
  discontinued: boolean;
}

interface ReorderLine {
  sku: string;
  warehouse: string;
  shortfall: number;
  costCents: number;
}

interface ReorderReport {
  lines: ReorderLine[];
  totalCostCents: number;
  warehouses: string[];
}

function buildReorderReport(items: StockItem[]): ReorderReport {
  const lines: ReorderLine[] = [];
  let totalCostCents = 0;
  const warehouses: string[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.discontinued) continue;
    if (item.onHand >= item.reorderPoint) continue;
    const shortfall = item.reorderPoint - item.onHand;
    const costCents = shortfall * item.unitCostCents;
    lines.push({ sku: item.sku, warehouse: item.warehouse, shortfall, costCents });
    totalCostCents += costCents;
    if (warehouses.indexOf(item.warehouse) === -1) {
      warehouses.push(item.warehouse);
    }
  }

  lines.sort((a, b) => b.costCents - a.costCents);
  return { lines, totalCostCents, warehouses };
}
```

Nothing here is wrong, but the loop computes three things, uses an index it never needs, and deduplicates warehouses with a linear search per element. To learn the rule for "needs reordering" you must read two `continue` statements and invert them.

Applying [Split Loop](../split-loop/) and then [Replace Loop with Pipeline](../replace-loop-with-pipeline/) gives each result its own expression, and the business rule gets a name:

```typescript
const needsReorder = (item: StockItem): boolean =>
  !item.discontinued && item.onHand < item.reorderPoint;

const toReorderLine = (item: StockItem): ReorderLine => {
  const shortfall = item.reorderPoint - item.onHand;
  return {
    sku: item.sku,
    warehouse: item.warehouse,
    shortfall,
    costCents: shortfall * item.unitCostCents,
  };
};

function buildReorderReport(items: readonly StockItem[]): ReorderReport {
  const lines = items
    .filter(needsReorder)
    .map(toReorderLine)
    .toSorted((a, b) => b.costCents - a.costCents); // ES2023

  return {
    lines,
    totalCostCents: lines.reduce((sum, line) => sum + line.costCents, 0),
    warehouses: [...new Set(lines.map((line) => line.warehouse))],
  };
}
```

The usage shows where a loop is still the right tool. Submitting purchase orders is a sequence of side effects that should run one at a time, so a `for...of` with `await` reads better than any reduce-over-promises trick:

```typescript
interface InventoryClient {
  listStock(): Promise<StockItem[]>;
}

interface PurchasingClient {
  submitOrder(warehouse: string, lines: ReorderLine[]): Promise<void>;
}

async function submitReorders(inventory: InventoryClient, purchasing: PurchasingClient): Promise<number> {
  const report = buildReorderReport(await inventory.listStock());
  const byWarehouse = Object.groupBy(report.lines, (line) => line.warehouse); // ES2024

  for (const [warehouse, lines = []] of Object.entries(byWarehouse)) {
    await purchasing.submitOrder(warehouse, lines);
  }
  return report.totalCostCents;
}
```

The refactored version walks the list a few times instead of once. For a few thousand stock items that cost is invisible next to the network calls. If profiling ever shows otherwise, you can fuse the stages back together in that one place, with a comment saying why.

## Refactorings that help

- [Replace Loop with Pipeline](../replace-loop-with-pipeline/): the main cure. Turn each part of the loop body into a stage (filter for guards, map for calculations, reduce or a constructor such as `new Set` for accumulation).
- [Split Loop](../split-loop/): the usual first step when one loop computes several results. Give each result its own loop, then convert each loop separately.
- [Extract Function](../extract-function/): name the predicate and the transformation (`needsReorder`, `toReorderLine`) so the pipeline reads as a sentence.
- [Substitute Algorithm](../substitute-algorithm/): replace hand-rolled searching, grouping, or deduplication with a library call or a better data structure.
- [Slide Statements](../slide-statements/): move accumulator declarations next to the code that uses them, which often reveals that a loop can be split.

## When to use

Tolerating an explicit loop is a reasonable choice when:

- The loop performs sequential side effects, especially with `await`, where ordering and back-pressure matter. `for...of` is clearer than chaining promises inside `reduce`.
- Profiling shows a hot path where allocating intermediate arrays matters, such as parsing large buffers or tight numeric code.
- The algorithm carries complex state from one step to the next (a tokenizer, a state machine, a merge of two sorted lists), and a pipeline would need an awkward `reduce` with a tuple accumulator.
- You need early exit with partial results and no library function (`find`, `some`, `every`, `findIndex`) fits.
- The loop is short, does exactly one thing, and is already easy to read.

## When to not use

Fix the loop rather than tolerating it when:

- The loop computes more than one result, or contains several guard clauses followed by accumulation.
- It sits inside a function you need to change, and the loop is what makes the change risky.
- It reimplements something the standard library does: grouping, deduplication, searching, summing, flattening.
- Bugs have already appeared in it, such as a wrong accumulator or a missed reset.
- The same loop shape is copied in several places, a sign of [Duplicated Code](../duplicated-code/) that a shared named stage would remove.

## Related patterns

- [Replace Loop with Pipeline](../replace-loop-with-pipeline/): the refactoring that removes this smell; this page is about recognizing when to apply it.
- [Split Loop](../split-loop/): separates the concerns of a multi-purpose loop before converting it.
- [Long Function](../long-function/): a large loop is often why a function is long; fixing the loop shortens the function.
- [Mutable Data](../mutable-data/): loop accumulators are a local form of mutable state.
- [Higher-Order Function](../higher-order-function/): `filter`, `map`, and `reduce` take functions as arguments, which is what makes pipelines possible.
- [Fold](../fold/): the general operation behind `reduce`; any accumulation loop is a fold in disguise.
- [Iterator](../iterator/): the pattern that lets pipelines and `for...of` walk any collection, including lazy ones built with generators.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code" (with Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Replace Loop with Pipeline", Refactoring catalog. <https://refactoring.com/catalog/replaceLoopWithPipeline.html>
- Martin Fowler, "Split Loop", Refactoring catalog. <https://refactoring.com/catalog/splitLoop.html>
- Martin Fowler, "Refactoring with Loops and Collection Pipelines", martinfowler.com, 2015. <https://martinfowler.com/articles/refactoring-pipelines.html>
- Martin Fowler, "Collection Pipeline", martinfowler.com, 2015. <https://martinfowler.com/articles/collection-pipeline/>
- MDN Web Docs, "Object.groupBy()". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/groupBy>
- Wikipedia, "Map (higher-order function)". <https://en.wikipedia.org/wiki/Map_(higher-order_function)>
- Wikipedia, "Fold (higher-order function)". <https://en.wikipedia.org/wiki/Fold_(higher-order_function)>
- Wikipedia, "Code smell". <https://en.wikipedia.org/wiki/Code_smell>
