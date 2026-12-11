---
title: Fold
slug: fold
category: functional
kind: pattern
summary: Collapse a recursive data structure into a single result by supplying one function per case and letting a generic traversal combine the pieces.
aliases:
  - Reduce
  - Accumulate
  - Aggregate
  - Inject
  - Catamorphism
tags:
  - recursion
  - higher-order-functions
  - collections
  - data-processing
related:
  - reducer
  - monoid
  - higher-order-function
  - visitor
  - algebraic-data-type
  - mapreduce
  - replace-loop-with-pipeline
  - trampoline
---

# Fold

## Summary

A fold walks a data structure and combines its elements into one result, using a function you supply for each kind of element and a starting value for the empty case. `Array.prototype.reduce` is the fold everybody has met, but the idea applies to any recursive structure: trees, expression syntax, event logs. Once you write a fold for a structure, most of the loops over it become a choice of combining functions instead of a hand-written traversal.

## Also known as

Reduce (JavaScript, Python, Java streams), Accumulate (C++ `std::accumulate`), Aggregate (C# LINQ), Inject (Ruby, Smalltalk), `foldLeft` and `foldRight` (Scala, Haskell's `foldl` and `foldr`). The general form over any [algebraic data type](https://en.wikipedia.org/wiki/Algebraic_data_type) is called a [catamorphism](https://en.wikipedia.org/wiki/Catamorphism) in the research literature.

## Intent

Separate how a recursive structure is traversed from what is computed during the traversal, so that the traversal is written once and every computation over the structure is expressed as a small set of combining functions.

## Problem

An inventory service stores products in a category tree: "Kitchen" contains "Cookware" and "Small Appliances", "Cookware" contains "Pans" and "Pots", and products hang off every level. The business keeps asking new questions about that tree. What is the total stock value under "Kitchen"? Which categories have no products at any depth? How deep is the tree, so the menu renderer can plan its layout? Render the tree as a nested navigation menu. Count low-stock products per top-level category.

Each question was answered with its own recursive function. Each one re-implements the walk: recurse into children, handle the leaf case, combine results. Two of them forgot that a category can have both products and children. One mutates a shared counter declared outside the function, so running it twice gives a wrong answer. When the team added "featured" subcategories stored in a second array, five functions needed the same fix and only three got it.

The same thing happens with flat lists. A bank account's balance, total fees, and overdraft count are each computed by a separate `for` loop over the same ledger entries, each with its own mutable accumulators, each with slightly different handling of the entry types.

The traversal is the same every time. Only the combining step differs. Yet the code mixes the two together, so every new question repeats the traversal and every change to the structure touches every question.

## Context and forces

- **Recursive structures are common.** Lists, trees, nested JSON, syntax trees, and organization charts all share the shape "a node is either empty or a value plus smaller nodes".
- **Questions multiply faster than structures.** You add new computations over a tree far more often than you change the tree's shape.
- **Hand-written recursion is error-prone.** Forgetting a case, mishandling the empty structure, or leaking mutable state are typical bugs.
- **Readers want intent, not mechanics.** "Sum the stock value" should read like that, not like a stack of index variables.
- **Performance and stack depth matter.** Deep structures can overflow the [call stack](https://en.wikipedia.org/wiki/Call_stack) of a naive recursive traversal, and some languages make one fold direction much cheaper than the other.
- **Parallelism needs algebraic structure.** Splitting a fold across workers is only safe when the combining step is associative.

## Solution

Write one generic function per data structure that knows how to traverse it. It takes, for each case of the structure, a function describing what to do with that case, given the already-folded results of its children. For a list, the cases are "empty" (an initial value) and "element plus rest" (a combining function). For a tree, the case is "node with its children's results".

A helpful way to see it: a fold replaces each constructor in the data with a function. A list built as `cons(1, cons(2, cons(3, empty)))` folded with `(+)` and `0` becomes `1 + (2 + (3 + 0))`. Graham Hutton's 1999 tutorial shows how far this idea reaches: `sum`, `length`, `map`, `filter`, `reverse`, and many more are all folds, and the universal property of fold gives a way to prove facts about them.

The participants are:

- **Structure**: the recursive data, such as an array, a list, or a category tree.
- **Fold function**: the generic traversal, such as `reduce` or `foldCategory`. It is written once per structure.
- **Algebra**: the per-case functions (and initial value) that describe one computation. Different algebras give different answers from the same fold.
- **Result**: the single value produced, which can be a number, a string, a new structure, or a record of several summaries at once.

Lists come with two folds. A left fold (`reduce`) combines from the first element onward with an accumulator, and fits naturally in a loop. A right fold (`reduceRight`, Haskell's `foldr`) combines from the end, matches the structure of the list, and in lazy languages can stop early or work on infinite lists.

## Structure

```mermaid
flowchart TB
    subgraph Data[Category tree]
        K[Kitchen] --> C[Cookware]
        K --> A[Small Appliances]
        C --> P[Pans]
        C --> T[Pots]
    end
    Data --> F["foldCategory(tree, algebra)"]
    Alg1["algebra: stock value"] --> F
    Alg2["algebra: max depth"] --> F
    Alg3["algebra: render menu"] --> F
    F --> R["one result per algebra"]
```

The fold visits leaves first, computes their results with the algebra, then hands those results up to each parent, which combines them with its own data, until the root produces the final answer. The fold never changes; you swap the algebra to ask a different question.

## Example

Start with a flat ledger. One left fold computes several summaries in a single pass, with no mutable state outside the step function:

```typescript
type LedgerEntry =
  | { kind: "deposit"; amountCents: number; at: string }
  | { kind: "withdrawal"; amountCents: number; at: string }
  | { kind: "fee"; amountCents: number; reason: string; at: string };

interface AccountSummary {
  balanceCents: number;
  feesCents: number;
  overdrafts: number;
}

const emptySummary: AccountSummary = { balanceCents: 0, feesCents: 0, overdrafts: 0 };

function applyEntry(acc: AccountSummary, entry: LedgerEntry): AccountSummary {
  switch (entry.kind) {
    case "deposit":
      return { ...acc, balanceCents: acc.balanceCents + entry.amountCents };
    case "withdrawal": {
      const balanceCents = acc.balanceCents - entry.amountCents;
      const wentNegative = acc.balanceCents >= 0 && balanceCents < 0;
      return { ...acc, balanceCents, overdrafts: acc.overdrafts + (wentNegative ? 1 : 0) };
    }
    case "fee":
      return { ...acc, balanceCents: acc.balanceCents - entry.amountCents, feesCents: acc.feesCents + entry.amountCents };
  }
}

const ledger: LedgerEntry[] = [
  { kind: "deposit", amountCents: 50_000, at: "2026-03-01" },
  { kind: "withdrawal", amountCents: 62_000, at: "2026-03-04" },
  { kind: "fee", amountCents: 3_500, reason: "overdraft", at: "2026-03-04" },
  { kind: "deposit", amountCents: 20_000, at: "2026-03-10" },
];

const summary = ledger.reduce(applyEntry, emptySummary);
// { balanceCents: 4500, feesCents: 3500, overdrafts: 1 }
```

Because `applyEntry` is a pure step function, it doubles as the event handler for [Event Sourcing](../event-sourcing/): the current state of an aggregate is a fold over its events.

Now the tree. `foldCategory` is written once. It computes the children's results first and gives them, along with the node, to the algebra:

```typescript
interface Product { sku: string; name: string; unitCostCents: number; onHand: number; reorderLevel: number }

interface Category {
  name: string;
  products: readonly Product[];
  children: readonly Category[];
}

function foldCategory<R>(category: Category, algebra: (node: Category, childResults: R[]) => R): R {
  return algebra(category, category.children.map((child) => foldCategory(child, algebra)));
}

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

// Each question is now just an algebra.
const stockValueCents = (tree: Category) =>
  foldCategory<number>(tree, (node, kids) =>
    sum(node.products.map((p) => p.unitCostCents * p.onHand)) + sum(kids));

const depth = (tree: Category) =>
  foldCategory<number>(tree, (_node, kids) => 1 + Math.max(0, ...kids));

const emptyCategories = (tree: Category) =>
  foldCategory<{ hasProducts: boolean; empty: string[] }>(tree, (node, kids) => {
    const hasProducts = node.products.length > 0 || kids.some((k) => k.hasProducts);
    const empty = kids.flatMap((k) => k.empty);
    return { hasProducts, empty: hasProducts ? empty : [...empty, node.name] };
  }).empty;

const renderMenu = (tree: Category) =>
  foldCategory<string>(tree, (node, kids) =>
    kids.length === 0 ? `<li>${node.name}</li>` : `<li>${node.name}<ul>${kids.join("")}</ul></li>`);

const kitchen: Category = {
  name: "Kitchen",
  products: [],
  children: [
    {
      name: "Cookware",
      products: [{ sku: "PAN-28", name: "Skillet 28 cm", unitCostCents: 2_400, onHand: 40, reorderLevel: 10 }],
      children: [
        { name: "Pans", products: [], children: [] },
        { name: "Pots", products: [{ sku: "POT-5L", name: "Stockpot 5 L", unitCostCents: 3_100, onHand: 4, reorderLevel: 8 }], children: [] },
      ],
    },
    { name: "Small Appliances", products: [], children: [] },
  ],
};

console.log(stockValueCents(kitchen)); // 108400
console.log(depth(kitchen));           // 3
console.log(emptyCategories(kitchen)); // ["Pans", "Small Appliances"]
console.log(renderMenu(kitchen));
```

Adding the "featured subcategories" array from the problem is now a one-line change to `foldCategory`, and every algebra picks it up automatically.

## When to use

- You compute summaries (totals, counts, maxima, rendered output) over a list, tree, or other recursive structure.
- Several computations walk the same structure, and you want the walk written and tested once.
- You want pure, testable step functions instead of loops with mutable accumulators.
- You rebuild state from a sequence of events or commands, as in event sourcing or a Redux-style [Reducer](../reducer/).
- The combining operation is associative with an identity, so the fold can be split across threads or machines.

## When to not use

- A simple `for...of` loop with an early `break` is clearer. `reduce` always visits every element; if you need to stop at the first match, use `find`, `some`, or a loop.
- The step function would be a sprawling block that updates many unrelated fields. Several named operations (`filter`, `map`, `sum`) or a plain loop often read better than one dense `reduce`.
- You are building a large array or object by spreading the accumulator each step (`[...acc, x]`). That is quadratic; use `map`, `flatMap`, or a mutable local accumulator inside a function that stays pure from the outside.
- The structure is very deep and your language lacks tail-call elimination. A naive recursive tree fold can overflow the stack; use an explicit stack or a [Trampoline](../trampoline/).
- The traversal genuinely needs to vary its order or skip subtrees based on results so far. A hand-written traversal or a zipper may be more honest than a contorted algebra.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Traversal is written and tested once per structure | Dense `reduce` calls can be harder to read than an equivalent loop |
| Each computation is a small, pure, reusable algebra | No early exit in a strict fold without extra machinery |
| Changes to the structure are made in one place | Naive recursive folds can overflow the stack on deep data |
| Supports equational reasoning and proofs (the universal property) | Left versus right folds differ in performance and laziness across languages |
| Associative algebras parallelize naturally | Combining several results in one pass needs a tuple or record accumulator |

The central tension is between abstraction and directness. A fold names a pattern of recursion, so readers who know it see the intent at a glance, and the structure's traversal logic lives in one place. Readers who do not know it see an opaque `reduce` with a two-argument callback and an initial value at the end of a long line. Use folds where the step function is small and named, give the algebra a type annotation, and prefer specialized folds (`sum`, `some`, `groupBy`) when the standard library already has one.

## Implementation notes

- **Always pass an initial value.** In JavaScript, `[].reduce(fn)` without one throws a `TypeError`, and with mixed types it silently uses the first element as the accumulator.
- **Name the step function.** `ledger.reduce(applyEntry, emptySummary)` reads as a sentence. Inline arrow functions longer than a line or two hide the intent.
- **Left or right.** In strict languages such as JavaScript, prefer the left fold. In Haskell, `foldl` builds up unevaluated thunks; use `foldl'` for strict accumulation and `foldr` for lazy, short-circuiting work, as the HaskellWiki page on the subject explains.
- **Parallel folds need a [Monoid](../monoid/).** If the step is associative and has an identity, you can fold chunks independently and combine them, which is how [MapReduce](../mapreduce/) and parallel streams work.
- **Make tree folds stack-safe when needed.** For trees with tens of thousands of levels, rewrite the fold with an explicit stack, or use a trampoline.
- **Test algebras alone.** Because each algebra is a function of a node and its children's results, you can test it on hand-built inputs without building a whole tree.

## Known uses

- JavaScript's `Array.prototype.reduce` and `reduceRight`.
- Haskell's `Foldable` type class, with `foldr`, `foldl'`, and `foldMap`.
- Java's `Stream.reduce`, C#'s LINQ `Aggregate`, Rust's `Iterator::fold`, Scala's `foldLeft` and `foldRight`, and Python's `functools.reduce`.
- Redux reducers compute the next application state by folding actions over the current state.
- Event-sourced systems rebuild aggregate state by folding stored events through an apply function.
- Compilers implement many analyses (free variables, constant folding, type checking) as folds over a syntax tree.

## Related patterns

- [Reducer](../reducer/): the step function of a fold, used on its own to process a stream of actions one at a time; a fold applies a reducer to a whole collection.
- [Monoid](../monoid/): an associative operation with an identity, which makes a fold safe to split and parallelize.
- [Higher-Order Function](../higher-order-function/): fold is the archetypal higher-order function, taking the step logic as an argument.
- [Visitor](../visitor/): the object-oriented way to define operations over a structure; a fold is a visitor whose methods return values instead of mutating state.
- [Algebraic Data Type](../algebraic-data-type/): every algebraic data type has a fold that replaces each constructor with a function.
- [MapReduce](../mapreduce/): a distributed fold, with a map phase and an associative reduce phase.
- [Replace Loop with Pipeline](../replace-loop-with-pipeline/): the refactoring that often turns accumulator loops into folds and related collection operations.
- [Trampoline](../trampoline/): keeps deep recursive folds from overflowing the stack.

## References and further reading

- Graham Hutton, "A tutorial on the universality and expressiveness of fold", *Journal of Functional Programming*, 9(4), 1999. <https://doi.org/10.1017/S0956796899003500>
- Erik Meijer, Maarten Fokkinga, and Ross Paterson, "Functional Programming with Bananas, Lenses, Envelopes and Barbed Wire", *Functional Programming Languages and Computer Architecture* (FPCA), Springer, 1991. The paper that popularized catamorphisms in programming.
- Richard Bird, *Introduction to Functional Programming using Haskell*, 2nd edition, Prentice Hall, 1998.
- Wikipedia, "Fold (higher-order function)". <https://en.wikipedia.org/wiki/Fold_(higher-order_function)>
- Wikipedia, "Catamorphism". <https://en.wikipedia.org/wiki/Catamorphism>
- MDN Web Docs, "Array.prototype.reduce()". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce>
- HaskellWiki, "Foldr Foldl Foldl'". <https://wiki.haskell.org/Foldr_Foldl_Foldl%27>
- Python documentation, "functools.reduce". <https://docs.python.org/3/library/functools.html#functools.reduce>
