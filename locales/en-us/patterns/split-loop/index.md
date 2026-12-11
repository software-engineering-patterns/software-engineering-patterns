---
title: Split Loop
slug: split-loop
category: refactorings
kind: refactoring
summary: Turn one loop that does several jobs into several loops that each do one job, so each can be understood, extracted, and changed on its own.
aliases:
  - Loop Fission
tags:
  - refactoring
  - loops
  - readability
  - decomposition
related:
  - replace-loop-with-pipeline
  - extract-function
  - slide-statements
  - loops-code-smell
  - split-phase
  - premature-optimization
  - split-variable
  - long-function
---

# Split Loop

## Summary

Split Loop takes a loop whose body does two or more unrelated things and copies it, so that each copy does exactly one of those things. The result iterates the same collection more than once, which feels wasteful, but each loop now has one purpose, one output, and can be extracted into a well-named function or replaced with a collection pipeline. Martin Fowler describes it in the second edition of *Refactoring*, and compilers have long performed the same transformation for different reasons under the name [loop fission](https://en.wikipedia.org/wiki/Loop_fission_and_fusion).

## Motivation

A loop that does several things is a small [Long Function](../long-function/) hiding inside a bigger one. Every time you want to change one of its jobs, you have to read and understand all of them, because the jobs share the loop variable, the body, and often a few accumulators declared just above. Mixing them also makes it hard to see which variables belong to which calculation, and a bug in one accumulator sits right next to code you were not trying to touch.

Splitting the loop gives each calculation its own block. Each block now has one input (the collection) and one output (the accumulated value). That shape is exactly what [Extract Function](../extract-function/) wants: a contiguous fragment with no tangled locals. It is also what [Replace Loop with Pipeline](../replace-loop-with-pipeline/) wants: once a loop computes one thing, it usually maps cleanly onto `filter`, `map`, and `reduce`.

The objection everyone raises is performance. Two passes over a list must be slower than one. Fowler's answer is to refactor first and optimize later, guided by measurement. Iterating an in-memory array of a few thousand elements twice costs microseconds; it is almost never the bottleneck of a real program, and if a profiler says it is, you can fuse the loops back together after you have made the code clear. A related point: once the loops are separate and extracted, you often discover that some callers need only one of the results, so the split ends up doing less work overall. Treating the extra pass as a cost before measuring is [Premature Optimization](../premature-optimization/).

Fowler's chapter on code smells lists [Loops](../loops-code-smell/) as a smell in its own right, on the grounds that collection pipelines usually express the intent better. Split Loop is the first step in treating that smell when the loop is doing several things at once.

Compilers use loop fission to improve cache locality or enable vectorization, and the inverse, loop fusion, to reduce loop overhead. The refactoring borrows the mechanical transformation but has a different goal: you split for readers, not for the processor.

## Mechanics

1. **Copy the loop.** Duplicate the whole loop, including its header, so you have two identical loops one after the other.
2. **Remove one job from each copy.** In the first copy, delete the statements that belong to the second job; in the second copy, delete the statements that belong to the first. If there are three jobs, make three copies.
3. **Check for duplicated side effects.** If the body contains a statement with an external effect, such as writing to a log, sending a message, or mutating the elements, make sure that statement survives in exactly one loop. Duplicating a side effect is the one way this refactoring can change behavior.
4. **Check that the collection can be iterated twice.** An array or a `Map` can. A generator, an async iterable from a stream, or a database cursor usually cannot: the second loop would see nothing. Materialize it into an array first, or do not split.
5. **Run the tests.**
6. **Slide each accumulator's declaration next to its loop.** Use [Slide Statements](../slide-statements/) so each loop and the variable it fills form one contiguous block.
7. **Extract each block into a function.** Name each one after the value it computes. Then consider whether each can become a pipeline.

## Example

A logistics service builds a daily summary of parcels that went out from a warehouse. One loop computes everything.

```typescript
interface Parcel {
  trackingId: string;
  weightKg: number;
  promisedBy: Date;
  deliveredAt?: Date;
  destinationCountry: string;
}

interface DispatchSummary {
  totalWeightKg: number;
  heaviest?: Parcel;
  lateCount: number;
  countries: string[];
}

export function summarizeDispatch(parcels: readonly Parcel[], now: Date): DispatchSummary {
  let totalWeightKg = 0;
  let heaviest: Parcel | undefined;
  let lateCount = 0;
  const countries = new Set<string>();

  for (const parcel of parcels) {
    totalWeightKg += parcel.weightKg;
    if (!heaviest || parcel.weightKg > heaviest.weightKg) {
      heaviest = parcel;
    }
    const arrived = parcel.deliveredAt ?? now;
    if (arrived > parcel.promisedBy) {
      lateCount++;
    }
    countries.add(parcel.destinationCountry);
  }

  return { totalWeightKg, heaviest, lateCount, countries: [...countries].sort() };
}
```

The loop computes four independent values. None of the four statements reads anything that another one writes, so the split is safe. There are no external side effects, and `parcels` is an array.

**Step 1: copy the loop four times and remove all but one job from each copy.**

```typescript
export function summarizeDispatch(parcels: readonly Parcel[], now: Date): DispatchSummary {
  let totalWeightKg = 0;
  for (const parcel of parcels) {
    totalWeightKg += parcel.weightKg;
  }

  let heaviest: Parcel | undefined;
  for (const parcel of parcels) {
    if (!heaviest || parcel.weightKg > heaviest.weightKg) {
      heaviest = parcel;
    }
  }

  let lateCount = 0;
  for (const parcel of parcels) {
    const arrived = parcel.deliveredAt ?? now;
    if (arrived > parcel.promisedBy) {
      lateCount++;
    }
  }

  const countries = new Set<string>();
  for (const parcel of parcels) {
    countries.add(parcel.destinationCountry);
  }

  return { totalWeightKg, heaviest, lateCount, countries: [...countries].sort() };
}
```

The declarations were slid down to sit with their loops as part of the same step. Run the tests. The function is longer, and that is fine: it is now four paragraphs with obvious boundaries.

**Step 2: extract each paragraph into a function.** Each one has a single input and a single output, so extraction is mechanical. While you are there, the simpler ones turn naturally into pipelines.

```typescript
function totalWeight(parcels: readonly Parcel[]): number {
  return parcels.reduce((sum, p) => sum + p.weightKg, 0);
}

function heaviestParcel(parcels: readonly Parcel[]): Parcel | undefined {
  let heaviest: Parcel | undefined;
  for (const parcel of parcels) {
    if (!heaviest || parcel.weightKg > heaviest.weightKg) heaviest = parcel;
  }
  return heaviest;
}

function isLate(parcel: Parcel, now: Date): boolean {
  return (parcel.deliveredAt ?? now) > parcel.promisedBy;
}

function lateCount(parcels: readonly Parcel[], now: Date): number {
  return parcels.filter((p) => isLate(p, now)).length;
}

function destinationCountries(parcels: readonly Parcel[]): string[] {
  return [...new Set(parcels.map((p) => p.destinationCountry))].sort();
}

export function summarizeDispatch(parcels: readonly Parcel[], now: Date): DispatchSummary {
  return {
    totalWeightKg: totalWeight(parcels),
    heaviest: heaviestParcel(parcels),
    lateCount: lateCount(parcels, now),
    countries: destinationCountries(parcels),
  };
}

// Usage
const summary = summarizeDispatch(
  [
    { trackingId: "PK-1001", weightKg: 2.4, promisedBy: new Date("2026-03-02"), destinationCountry: "DE" },
    {
      trackingId: "PK-1002",
      weightKg: 7.9,
      promisedBy: new Date("2026-03-01"),
      deliveredAt: new Date("2026-03-03"),
      destinationCountry: "FR",
    },
  ],
  new Date("2026-03-04"),
);
console.log(summary.lateCount); // 2
```

`heaviestParcel` stays as a loop. You could write it as a `reduce`, but the loop is already clear, and the point of splitting was to give it a name, not to eliminate every `for`.

Look at what the split bought you. The rule for lateness, which used to be two lines buried in the middle of the loop, is now a named [pure function](../pure-function/) that the customer service dashboard can reuse. When the product team asks for "late parcels per country", you can compose `isLate` with a grouping function instead of adding a fifth job to the shared loop. And a test for the country list no longer needs to construct dates.

If a profiler later shows that `summarizeDispatch` runs over millions of parcels in a hot path, you can fuse the loops again inside one function, behind the same signature. You will be fusing code that you understand, with tests for each calculation.

## When to use

- **When a loop computes two or more independent results.** Each accumulator is a separate job and deserves its own loop.
- **When you want to extract part of a loop body but it shares the loop with unrelated code.** Splitting is the step that makes [Extract Function](../extract-function/) possible.
- **When you plan to convert a loop into a pipeline.** A loop that does one thing maps onto `filter`, `map`, or `reduce`; a loop that does four things does not. Split first, then apply [Replace Loop with Pipeline](../replace-loop-with-pipeline/).
- **When one job changes much more often than the others.** If the late-parcel rule changes every quarter and the weight total never does, separating them means each change touches less code.
- **When a variable is reused across jobs inside the loop.** Splitting often reveals that a temporary served two purposes; follow up with [Split Variable](../split-variable/).

## When to not use

- **When the jobs depend on each other within one iteration.** If the second statement reads a value the first one computed for the same element, or the iteration stops early based on a combination of results, the jobs are not independent. Extract the shared part into a function instead, or leave the loop whole.
- **When the source can only be consumed once.** Generators, `for await` over a network stream, and database cursors are exhausted after the first pass. Splitting would make the second loop silently do nothing. Materializing a huge stream into memory to enable the split is usually the wrong trade.
- **When the body has side effects that must happen once per element in a fixed interleaving.** For example, "write the record, then update the progress counter" for each element. Splitting would write all records first, then update the counter, which can change what observers see.
- **When measurement shows the loop is a real hot spot.** A tight numeric loop over millions of elements in a rendering, simulation, or data processing path may genuinely need a single pass. Keep the fused loop, give it a clear name, and test each computed value.
- **When each iteration is expensive.** If computing each element costs a remote call or heavy work (the loop body calls `fetch`), iterating twice doubles that cost. Compute the elements once into an array, then split loops over that array.
- **When the loop is short and already clear.** Two simple accumulators in a five-line loop may not be worth separating. Split when the combination costs the reader effort.

## Inverse refactoring

Fowler's catalog has no named inverse, but the reverse transformation exists: loop fusion, combining several loops over the same collection into one. Use it as a deliberate optimization once profiling shows the extra passes matter, and keep the fused loop inside a single, well-named function so callers are unaffected.

## Related patterns

- [Replace Loop with Pipeline](../replace-loop-with-pipeline/): the usual next step once each loop does one thing.
- [Extract Function](../extract-function/): name each split loop after the value it computes.
- [Slide Statements](../slide-statements/): move each accumulator's declaration next to its own loop after the split.
- [Loops](../loops-code-smell/): the code smell that Split Loop and Replace Loop with Pipeline treat together.
- [Split Phase](../split-phase/): the same idea at a larger scale, separating one function into sequential stages.
- [Split Variable](../split-variable/): splitting a loop often exposes a variable doing two jobs.
- [Premature Optimization](../premature-optimization/): the reason to accept an extra pass until measurement says otherwise.
- [Long Function](../long-function/): a multi-purpose loop is one of its most common forms.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 8, "Moving Features", covers Split Loop, and chapter 3 lists Loops among the code smells. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Split Loop", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/splitLoop.html>
- Martin Fowler, "Refactoring with Loops and Collection Pipelines", martinfowler.com, 2015. Worked examples of turning loops into pipelines, the usual follow-up to a split. <https://martinfowler.com/articles/refactoring-pipelines.html>
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007. Discusses writing code for readers first and optimizing where measurement points.
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004. Chapter 16, "Controlling Loops", recommends that each loop perform one function.
- Donald E. Knuth, "Structured Programming with go to Statements", *ACM Computing Surveys* 6(4), 1974. The source of the often quoted remark about premature optimization. <https://doi.org/10.1145/356635.356640>
- Wikipedia, "Loop fission and fusion". <https://en.wikipedia.org/wiki/Loop_fission_and_fusion>
