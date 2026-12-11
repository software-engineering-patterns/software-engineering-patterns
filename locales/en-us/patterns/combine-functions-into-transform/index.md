---
title: Combine Functions into Transform
slug: combine-functions-into-transform
category: refactorings
kind: refactoring
summary: Gather the calculations that derive values from a record into one function that takes the record and returns a copy enriched with all the derived fields.
aliases: []
tags:
  - refactoring
  - functions
  - data-transformation
  - immutability
related:
  - combine-functions-into-class
  - split-phase
  - extract-function
  - replace-derived-variable-with-query
  - pure-function
  - content-enricher
  - duplicated-code
---

# Combine Functions into Transform

## Summary

Combine Functions into Transform takes the scattered calculations that derive values from a record (a display price, an availability status, a tax amount) and gathers them into one function, the transform. The transform receives the source record and returns a new record: a copy of the original plus every derived field. Clients read the precomputed fields instead of each recomputing them. It is the data-oriented twin of [Combine Functions into Class](../combine-functions-into-class/), and Martin Fowler introduced both in the second edition of *Refactoring*.

## Motivation

Software often takes data in, computes things from it, and pushes the results out to templates, API responses, reports, or other systems. The derivations tend to appear wherever they are first needed. The product page computes the sale price, the search results compute it again, and the nightly export to a comparison-shopping site computes it a third time with a rounding difference nobody has noticed yet.

Fowler's point is that it helps to have all of these derivations in one place, so you can find them, update them consistently, and avoid [Duplicated Code](../duplicated-code/). He gives two ways to get there. One is to wrap the data in a class and make the derivations methods. The other is a transform: a single function that computes every derived value at once and attaches the results to a copy of the data.

Why choose a transform over a class? The transform keeps the data as plain data. That matters when:

- The data flows into consumers that expect plain objects: view templates, `JSON.stringify`, logging, message queues, a frontend that receives it over HTTP.
- The codebase already prefers [pure functions](../pure-function/) and [immutable](https://en.wikipedia.org/wiki/Immutable_object) records over objects with behavior.
- You want to compute everything once, at a known point in the flow, rather than lazily on each access.

The deciding question, in Fowler's telling, is whether the source data gets updated. A transform takes a snapshot. If some code later changes the original record's price, the enriched copy still carries the old sale price, and you now have two sources of truth that disagree. When the data changes after it arrives, use a class instead, because a class computes derived values from current state.

This refactoring is also close to [Split Phase](../split-phase/). A transform that produces a new data structure, specifically designed for the next stage of processing, is the boundary between two phases. Split Phase is the larger structural move; Combine Functions into Transform is often how its first phase starts.

Do not confuse it with the [Content Enricher](../content-enricher/) messaging pattern. A content enricher adds data fetched from an outside source (looking up a customer's address by ID) to a message in flight. A transform in this refactoring only derives values from what the record already holds.

## Mechanics

1. **Create a transform function that takes the record and returns a copy of it.** Use a deep copy (for plain data, [`structuredClone`](https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone) works well) so that nothing you add can leak back into the original. Write a test that checks the transform does not mutate its input.
2. **Pick one derived calculation and move its logic into the transform as a new field on the result.** If the calculation is long, first apply [Extract Function](../extract-function/) and have the transform call the extracted function.
3. **Change client code to read the new field** instead of computing the value itself.
4. **Run the tests.**
5. **Repeat for each remaining calculation.** Delete each old helper when its last caller has switched to the field.

Name the transform after what it does. Fowler's convention is `enrichX` when the output is the same kind of record with more information, and `transformX` when the output is something different.

In TypeScript, give the transform a distinct return type. The enriched record type (`ListedProduct`) differs from the raw one (`ProductRecord`), so the compiler tells every function whether it has been handed raw or enriched data. That single type distinction prevents most of the bugs where code reads a derived field that was never computed.

## Example

An online store loads products from its inventory service. Three features need values derived from those records.

```typescript
export interface ProductRecord {
  sku: string;
  name: string;
  listPriceCents: number;
  salePriceCents?: number;
  stockOnHand: number;
  reservedUnits: number;
}

// product-page.ts
export function renderPrice(p: ProductRecord): string {
  const price = p.salePriceCents !== undefined && p.salePriceCents < p.listPriceCents ? p.salePriceCents : p.listPriceCents;
  return `$${(price / 100).toFixed(2)}`;
}

// search-results.ts
export function availabilityBadge(p: ProductRecord): string {
  const available = p.stockOnHand - p.reservedUnits;
  if (available <= 0) return "Sold out";
  return available < 5 ? "Only a few left" : "In stock";
}

// feed-export.ts
export function feedRow(p: ProductRecord): string {
  const price = p.salePriceCents ?? p.listPriceCents; // differs from the product page
  const inStock = p.stockOnHand > 0; // ignores reservations
  return [p.sku, p.name, (price / 100).toFixed(2), inStock ? "in stock" : "out of stock"].join("\t");
}
```

The export disagrees with the product page in two ways: it trusts a sale price even when it is higher than the list price, and it ignores reserved units. Customers see "in stock" on the comparison site and "Sold out" on the store.

**Step 1: create the transform.** It starts as a deep copy with a type of its own.

```typescript
export type Availability = "in-stock" | "low-stock" | "sold-out";

export interface ListedProduct extends Readonly<ProductRecord> {
  readonly effectivePriceCents: number;
  readonly discountPercent: number;
  readonly availableUnits: number;
  readonly availability: Availability;
}

export function enrichProduct(record: ProductRecord): ProductRecord {
  return structuredClone(record);
}
```

**Steps 2 to 5: move each derivation in.** Price first, then availability, switching clients over as each field appears. The finished transform:

```typescript
const LOW_STOCK_THRESHOLD = 5;

export function enrichProduct(record: ProductRecord): ListedProduct {
  const result = structuredClone(record);
  const effectivePriceCents = effectivePrice(result);
  const availableUnits = Math.max(result.stockOnHand - result.reservedUnits, 0);

  return {
    ...result,
    effectivePriceCents,
    discountPercent: Math.round((1 - effectivePriceCents / result.listPriceCents) * 100),
    availableUnits,
    availability: availableUnits === 0 ? "sold-out" : availableUnits < LOW_STOCK_THRESHOLD ? "low-stock" : "in-stock",
  };
}

function effectivePrice(p: ProductRecord): number {
  return p.salePriceCents !== undefined && p.salePriceCents < p.listPriceCents ? p.salePriceCents : p.listPriceCents;
}
```

Clients now take a `ListedProduct` and become presentation-only:

```typescript
const formatMoney = (cents: number): string => `$${(cents / 100).toFixed(2)}`;

const BADGE: Record<Availability, string> = {
  "in-stock": "In stock",
  "low-stock": "Only a few left",
  "sold-out": "Sold out",
};

export const renderPrice = (p: ListedProduct): string =>
  p.discountPercent > 0 ? `${formatMoney(p.effectivePriceCents)} (${p.discountPercent}% off)` : formatMoney(p.effectivePriceCents);

export const availabilityBadge = (p: ListedProduct): string => BADGE[p.availability];

export const feedRow = (p: ListedProduct): string =>
  [p.sku, p.name, formatMoney(p.effectivePriceCents), p.availability === "sold-out" ? "out of stock" : "in stock"].join("\t");

// At the boundary: enrich once, then hand plain data to every consumer.
const listed = (await inventory.fetchProducts()).map(enrichProduct);
response.json(listed.filter((p) => p.availability !== "sold-out"));
```

(`inventory` and `response` stand for your inventory client and HTTP framework.) The export and the product page now agree by construction. The enriched products serialize straight to JSON for the frontend, which was the reason to prefer a transform here: these records are read-only snapshots for display, and nobody changes stock levels through them.

A test for the transform is short and needs no mocks:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

test("enrichProduct derives fields without mutating its input", () => {
  const record: ProductRecord = { sku: "MUG-01", name: "Mug", listPriceCents: 2_000, salePriceCents: 1_500, stockOnHand: 6, reservedUnits: 3 };
  const before = structuredClone(record);
  const listed = enrichProduct(record);

  assert.equal(listed.effectivePriceCents, 1_500);
  assert.equal(listed.discountPercent, 25);
  assert.equal(listed.availability, "low-stock");
  assert.deepEqual(record, before);
});
```

## When to use

- **When several modules derive the same values from the same input record**, and you want one consistent definition.
- **When the data is read-only after it arrives.** Imported records, API responses, query results, and events are typical: they are produced once and consumed many times.
- **When the output goes to consumers that want plain data**: templates, serializers, other services, or a frontend.
- **When the codebase favors functional style.** A transform is a pure function from one record type to another, easy to test, compose, and run in a pipeline.
- **When preparing a [Split Phase](../split-phase/).** Enriching the input into an intermediate structure is frequently the first half of separating calculation from presentation.

## When to not use

- **When the source data is modified after enrichment.** The derived fields become stale and silently wrong. Use [Combine Functions into Class](../combine-functions-into-class/), or recompute on demand with [Replace Derived Variable with Query](../replace-derived-variable-with-query/).
- **When derived values are expensive and most consumers need only one of them.** A transform computes everything up front. If one field requires a costly calculation that only one screen uses, compute that one lazily instead.
- **When the derivation needs outside data.** Looking up exchange rates or customer tiers turns a pure transform into one with I/O and failure modes. Keep the lookup separate (a [Content Enricher](../content-enricher/) step, or a parameter to the transform) so the transform stays pure.
- **When the transform would grow into a dumping ground.** Fifty derived fields for twelve consumers, most of which use two, is a sign that you need several smaller, purpose-specific transforms or a different model.
- **When you cannot prevent mutation of the source.** In code where records are routinely mutated in place, a snapshot of derived values is a trap. Fix the mutation story first, perhaps with [Encapsulate Record](../encapsulate-record/).

## Related patterns

- [Combine Functions into Class](../combine-functions-into-class/): the alternative for the same smell; prefer the class when the data changes after it is created.
- [Split Phase](../split-phase/): a transform that produces a new intermediate structure is often the seam between two phases.
- [Extract Function](../extract-function/): used to pull a long calculation out before the transform calls it.
- [Replace Derived Variable with Query](../replace-derived-variable-with-query/): the opposite trade, computing a value on demand instead of storing it; reach for it if stored derived fields keep going stale.
- [Pure Function](../pure-function/): a well-formed transform is one, which is what makes it easy to test and reuse.
- [Content Enricher](../content-enricher/): an integration pattern that adds data from outside sources to a message, as opposed to deriving it from the record itself.
- [Duplicated Code](../duplicated-code/): the smell this refactoring most often removes.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 6 introduces Combine Functions into Transform and discusses when to prefer it over a class. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Combine Functions into Transform", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/combineFunctionsIntoTransform.html>
- Martin Fowler, "Combine Functions into Class", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/combineFunctionsIntoClass.html>
- Martin Fowler, "Collection Pipeline", martinfowler.com, 2015. Pipelines of transformations over plain data, the style this refactoring fits into. <https://martinfowler.com/articles/collection-pipeline/>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. The Content Enricher pattern, for contrast.
- Redux documentation, "Deriving Data with Selectors". A frontend take on computing derived values from plain state. <https://redux.js.org/usage/deriving-data-selectors>
- MDN Web Docs, "structuredClone()". <https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone>
