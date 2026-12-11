---
title: Substitute Algorithm
slug: substitute-algorithm
category: refactorings
kind: refactoring
summary: Replace the body of a function with a clearer or simpler algorithm that produces the same results, keeping the function's name and signature unchanged.
aliases: []
tags:
  - refactoring
  - algorithms
  - readability
  - performance
related:
  - extract-function
  - inline-function
  - decompose-conditional
  - replace-loop-with-pipeline
  - characterization-test
  - reinventing-the-wheel
  - strategy
  - premature-optimization
---

# Substitute Algorithm

## Summary

Substitute Algorithm replaces the whole body of a function with a different [algorithm](https://en.wikipedia.org/wiki/Algorithm) that gives the same answers. The name, parameters, and return type stay the same; only the "how" changes. You reach for it when you realize there is a simpler way to compute the result, when a library function already does the job, or when the current approach is too slow or too convoluted to change safely. It is the bluntest move in Martin Fowler's *Refactoring* catalog: instead of improving code a step at a time, you throw the old body away and write a new one.

## Motivation

Most [refactorings](https://en.wikipedia.org/wiki/Code_refactoring) are small, mechanical steps that you can apply without thinking hard about the problem the code solves. Substitute Algorithm is different. It asks you to understand the problem well enough to recognize that a better solution exists, and then to swap it in wholesale.

There are a few common reasons to do that:

- **You found a simpler way.** The first version of a function is often written while the author is still discovering the problem. Once you understand it, a nested loop full of flags may collapse into a lookup, a sort, or a single pass. Fowler's own example replaces a chain of `if` statements, each checking for one name, with a list and a single `find`.
- **A library already does it.** Hand-written date arithmetic, deduplication, grouping, or string padding can usually be replaced by a standard library call that is better tested than anything you will write today. See [Reinventing the Wheel](../reinventing-the-wheel/).
- **The algorithm no longer fits the data.** An O(n²) comparison that was fine for 50 records becomes a production incident at 50,000. A different algorithm, not a tweak to the existing one, is what fixes that.
- **You are about to change the behavior.** If the current code is so tangled that adding the next requirement is risky, it can be cheaper to rewrite it in a shape that makes the change obvious, and then make the change as a separate step.

Fowler's advice in the second edition is to decompose first. A large, complex function is too big to substitute in one move, and you will not be confident that the replacement is equivalent. Use [Extract Function](../extract-function/) and [Decompose Conditional](../decompose-conditional/) to break it into pieces, and then substitute the algorithm of the one small piece that deserves it. Substitution works best on a function that is short enough to hold in your head and has a clear contract.

The safety net matters more here than for almost any other refactoring. Because you are writing new logic rather than moving existing lines, every edge case the old code handled (often by accident) is something the new code might handle differently. Good tests, or a direct comparison of old and new outputs, are what make this a refactoring rather than a rewrite with hope attached.

## Mechanics

1. **Shrink the target.** Make sure the code you want to replace lives in a single function with a clear input and output. If it does not, extract it first. The smaller the function, the easier it is to prove the replacement equivalent.
2. **Pin down the current behavior.** Make sure tests cover the function, including the odd cases: empty input, duplicates, ties, boundary values, and invalid data. If the code is legacy and untested, write [Characterization Tests](../characterization-test/) that record what it actually does today, not what you think it should do.
3. **Write the new algorithm alongside the old one.** Give it a temporary name, or keep the old body in a second function, so you can call both. Prefer the simplest correct version first; optimize only if you have a measured reason.
4. **Compare old and new.** Run the existing tests against the new version. Then go further: generate many inputs (randomly, or from production samples) and assert that the old and new functions agree on every one. This differential check is the fastest way to find edge cases nobody wrote a test for.
5. **Decide what "the same" means.** If the outputs differ only in ways callers cannot observe, such as the order of an unordered collection, document that and normalize the comparison. If they differ in a way callers can observe, stop: either fix the new algorithm or treat the difference as a deliberate behavior change in a separate commit.
6. **Swap the body.** Replace the old body with the new one, delete the temporary function, and run the full test suite. Commit.
7. **Keep the comparison test only as long as it is useful.** Once the old implementation is gone, the differential test has nothing to compare against. Turn the edge cases it found into ordinary unit tests.

## Example

A room booking service for a coworking company has a function that finds double bookings. It was written when each location had a dozen rooms and a few dozen bookings a day. Now it runs nightly across every location and takes minutes.

```typescript
export interface Booking {
  id: string;
  roomId: string;
  start: Date;
  end: Date;
}

/** Returns every pair of bookings that overlap in the same room. */
export function findConflicts(bookings: readonly Booking[]): Array<[string, string]> {
  const conflicts: Array<[string, string]> = [];
  for (let i = 0; i < bookings.length; i++) {
    for (let j = i + 1; j < bookings.length; j++) {
      const a = bookings[i]!;
      const b = bookings[j]!;
      if (a.roomId === b.roomId) {
        if (a.start.getTime() < b.end.getTime() && b.start.getTime() < a.end.getTime()) {
          conflicts.push([a.id, b.id]);
        }
      }
    }
  }
  return conflicts;
}
```

The code is correct, but it compares every booking with every other booking, including the ones in different rooms. A better algorithm groups bookings by room, sorts each group by start time, and sweeps through it keeping a list of bookings that are still "active". Only active bookings can overlap the current one.

Before writing it, pin down the behavior. A couple of focused tests describe the contract, and a differential test compares the old and new versions on thousands of random inputs. The pair order and the order of pairs in the result are not part of the contract (callers put them in a set), so the comparison normalizes them.

```typescript
import { findConflicts as findConflictsOld } from "./conflicts-old.js";
import { findConflicts as findConflictsNew, type Booking } from "./conflicts.js";

function normalize(pairs: Array<[string, string]>): string[] {
  return pairs.map(([a, b]) => (a < b ? `${a}|${b}` : `${b}|${a}`)).sort();
}

function randomBookings(count: number): Booking[] {
  const day = Date.UTC(2026, 4, 4);
  return Array.from({ length: count }, (_, i) => {
    const startMinutes = Math.floor(Math.random() * 48) * 15;
    const lengthMinutes = Math.floor(Math.random() * 9) * 15; // 0 to 120, zero included on purpose
    return {
      id: `B${i}`,
      roomId: `R${Math.floor(Math.random() * 4)}`,
      start: new Date(day + startMinutes * 60_000),
      end: new Date(day + (startMinutes + lengthMinutes) * 60_000),
    };
  });
}

test("new conflict finder agrees with the old one", () => {
  for (let run = 0; run < 2_000; run++) {
    const bookings = randomBookings(Math.floor(Math.random() * 30));
    expect(normalize(findConflictsNew(bookings))).toEqual(normalize(findConflictsOld(bookings)));
  }
});
```

The first version of the sweep looked like this:

```typescript
// First attempt: fails the differential test.
for (const booking of sorted) {
  active = active.filter((other) => other.end.getTime() > booking.start.getTime());
  for (const other of active) conflicts.push([other.id, booking.id]);
  active.push(booking);
}
```

The differential test failed within a few runs. The culprit was a zero-length booking, where `start` equals `end`. The old code never reported it as a conflict, because `a.start < b.end` is false when `b` has no duration and starts at the same moment as `a`. The first sweep reported it. Is a zero-length booking a conflict? Maybe not, but deciding that is a product question, and this is a refactoring. So the new algorithm keeps the old rule explicitly:

```typescript
export function findConflicts(bookings: readonly Booking[]): Array<[string, string]> {
  const conflicts: Array<[string, string]> = [];
  const byRoom = Map.groupBy(bookings, (booking) => booking.roomId);

  for (const roomBookings of byRoom.values()) {
    const sorted = roomBookings.toSorted((a, b) => a.start.getTime() - b.start.getTime());
    let active: Booking[] = [];

    for (const booking of sorted) {
      const start = booking.start.getTime();
      const end = booking.end.getTime();
      active = active.filter((other) => other.end.getTime() > start);
      for (const other of active) {
        if (other.start.getTime() < end) conflicts.push([other.id, booking.id]);
      }
      active.push(booking);
    }
  }
  return conflicts;
}
```

(`Map.groupBy` and `toSorted` need an ES2023 or ES2024 `lib` setting in `tsconfig.json`; on older targets, a small grouping loop and `[...roomBookings].sort(...)` do the same job.)

Callers do not change at all:

```typescript
const tonight = await bookingRepository.findForDate(new Date("2026-05-04"));
const conflicts = findConflicts(tonight);
for (const [first, second] of conflicts) {
  await alerts.notifyFrontDesk(`Bookings ${first} and ${second} overlap`);
}
```

The new version groups by room in one pass, sorts each room once, and only compares bookings whose time ranges could overlap. For a typical night of thousands of bookings spread across hundreds of rooms, that turns millions of comparisons into a few thousand. The zero-length case is now a named unit test, the differential test can be retired with the old file, and if the product team later decides zero-length bookings should conflict, that change is one condition in an obvious place.

Notice the order of operations: the speedup was the motivation, but correctness came first. If you had swapped the body in and shipped it, the zero-length difference would have surfaced as an unexplained alert at a front desk.

## When to use

- **When you see a clearly simpler way to compute the same result.** A sequence of special cases that is really a table lookup, a loop that is really a library call, or a recursive solution that is really a single pass.
- **When a standard library or a trusted dependency already implements it.** Replacing hand-rolled sorting, grouping, date math, or parsing with the platform version removes code you would otherwise maintain.
- **When measurement shows the algorithm is the bottleneck.** A profiler points at a function, and the fix is a better [data structure](https://en.wikipedia.org/wiki/Data_structure) or approach rather than micro-tuning the existing loop.
- **When you need to change a function's behavior and the current implementation fights you.** Substitute first, with behavior unchanged, so the following feature change is small and reviewable.
- **When the function is small and well covered by tests.** That is the condition that makes a wholesale swap safe.

## When to not use

- **When the function is large and tangled.** Substituting a 200-line function in one move is a rewrite, not a refactoring. Decompose it with [Extract Function](../extract-function/) first, then substitute the parts that need it.
- **When you cannot verify equivalence.** Without tests or a way to compare old and new outputs, you will not know which accidental behaviors callers depend on. Write characterization tests before touching anything.
- **When "simpler" is a matter of taste.** Swapping a readable loop for a dense chain of combinators, or the reverse, costs review time and adds risk without improving anything. Use [Replace Loop with Pipeline](../replace-loop-with-pipeline/) when the pipeline is clearly clearer, and leave it alone otherwise.
- **When the faster algorithm is not needed.** A cleverer algorithm is usually harder to read. If the current one is fast enough for realistic data, the trade is a bad one. See [Premature Optimization](../premature-optimization/).
- **When you actually want to change behavior.** Fixing a bug and substituting an algorithm in the same commit makes both harder to review and to revert. Do them as two separate steps.
- **When you need different algorithms at run time.** If the choice of algorithm depends on configuration, data size, or the customer, you want the [Strategy](../strategy/) pattern, not a one-time substitution.

## Related patterns

- [Extract Function](../extract-function/): isolate the algorithm in a small function before substituting it.
- [Inline Function](../inline-function/): sometimes the clearest new algorithm comes from first inlining helpers that split a simple idea across several places.
- [Decompose Conditional](../decompose-conditional/): break a complex conditional into named parts, which often reveals that one part can be replaced outright.
- [Replace Loop with Pipeline](../replace-loop-with-pipeline/): a narrower, more mechanical substitution that rewrites a loop as a collection pipeline without changing the algorithm's idea.
- [Replace Inline Code with Function Call](../replace-inline-code-with-function-call/): the smaller cousin, where a fragment (rather than a whole function body) is replaced by a call to code that already exists.
- [Characterization Test](../characterization-test/): the tests that record current behavior so you can prove the substitution preserved it.
- [Reinventing the Wheel](../reinventing-the-wheel/): the anti-pattern this refactoring often cures, by swapping custom code for a standard implementation.
- [Strategy](../strategy/): when several algorithms must coexist and be chosen at run time, rather than one replacing another permanently.
- [Premature Optimization](../premature-optimization/): the reason not to substitute a readable algorithm for a faster, harder one without a measurement.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Substitute Algorithm closes the chapter on encapsulation, with the advice to decompose before substituting. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Substitute Algorithm", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/substituteAlgorithm.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original entry, among the refactorings for composing methods.
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Characterization tests and other techniques for pinning down behavior before you change an implementation.
- Koen Claessen and John Hughes, "QuickCheck: A Lightweight Tool for Random Testing of Haskell Programs", *Proceedings of the Fifth ACM SIGPLAN International Conference on Functional Programming (ICFP)*, 2000. The origin of property-based testing, the general form of the differential check used above. <https://doi.org/10.1145/351240.351266>
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. The item "Know and use the libraries" makes the case for replacing hand-written algorithms with standard ones.
- Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, and Clifford Stein, *Introduction to Algorithms*, 4th edition, MIT Press, 2022. A reference for the algorithms you are likely to substitute in.
- Alexander Shvets, "Substitute Algorithm", Refactoring.Guru. <https://refactoring.guru/substitute-algorithm>
- Wikipedia, "Test oracle". Background on how a test decides whether an output is correct; in a differential test, the old implementation plays that role. <https://en.wikipedia.org/wiki/Test_oracle>
