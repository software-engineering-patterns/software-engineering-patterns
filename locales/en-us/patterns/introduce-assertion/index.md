---
title: Introduce Assertion
slug: introduce-assertion
category: refactorings
kind: refactoring
summary: When code only works if some condition is true, state that condition in an assertion so readers can see the assumption and violations fail immediately.
aliases: []
tags:
  - refactoring
  - assertions
  - correctness
  - debugging
related:
  - design-by-contract
  - fail-fast
  - replace-nested-conditional-with-guard-clauses
  - introduce-special-case
  - replace-error-code-with-exception
  - comments-code-smell
---

# Introduce Assertion

## Summary

Introduce Assertion takes an assumption that a piece of code silently relies on, such as "this list is never empty here" or "the discount rate is between 0 and 1", and writes it down as an [assertion](https://en.wikipedia.org/wiki/Assertion_(software_development)): a statement that throws if the condition is ever false. The assertion changes nothing when the program is correct. Its value is in what it tells the reader and in how fast it stops a program that has gone wrong. It appears in the "Simplifying Conditional Logic" chapter of Martin Fowler's *Refactoring* and in the first edition under the same name.

## Motivation

Every nontrivial function has assumptions that are true only because of something that happened elsewhere. The allocation function assumes its caller already checked total stock. The pricing function assumes the rate was validated when the promotion was created. The scheduler assumes slots are sorted by start time. These facts are usually invisible: they live in the original author's head, in a comment, or in nothing at all. The next person to edit the caller breaks the assumption without knowing it existed, and the failure shows up three modules away as a negative stock count or an invoice for minus four dollars.

An assertion does two jobs.

- **It documents.** A line that reads `assert(slots are sorted)` is a comment the compiler and runtime enforce. Unlike a comment, it cannot quietly go out of date, because the moment it stops being true, it fails. See [Comments](../comments-code-smell/) for why executable statements beat prose.
- **It fails fast.** When an assumption is violated, the program stops at the point where the bad state is first visible, with a message that names the broken assumption. That is the [Fail Fast](../fail-fast/) principle applied to a single line, and it turns a long debugging session into a stack trace.

Fowler is clear about the limit. An assertion states something that should *always* be true if the code is correct. If it can be false because of user input, network data, or a configuration file, it is not an assertion; it is validation, and it needs real error handling. The test: if you deleted every assertion in the program, a correct program would behave exactly the same. Assertions catch programmer errors, not user errors.

This is also the everyday, lightweight form of [Design by Contract](../design-by-contract/). Bertrand Meyer's Eiffel language builds [preconditions](https://en.wikipedia.org/wiki/Precondition), postconditions, and class invariants into the language. In TypeScript you get the same benefit, one assumption at a time, with a function that throws.

## Mechanics

1. **Find an assumption.** Look for comments that say "should never happen", "always", "at this point X is set", or "caller guarantees". Look for non-null assertions (`!`), type casts (`as`), and `default:` branches that return nonsense. Each one hides an assumption.
2. **Confirm it really is always true.** Trace the callers. If any input path can make the condition false, stop: you need validation and error handling, not an assertion.
3. **Write the assertion** at the point where the code starts relying on the condition. Give it a message that says what was expected, in domain terms.
4. **Remove what the assertion replaces.** Delete the comment that described the assumption and, if the assertion narrows a type, the cast or `!` that it makes unnecessary.
5. **Run the tests.** Behavior must be unchanged. If a test now fails on the assertion, you found a bug, which is a good outcome, but fix it as a separate change.

## Example

**Before.** An inventory service allocates order lines across warehouses. It assumes three things: the caller has already checked that total stock is sufficient, the warehouse list is sorted by shipping priority, and quantities are positive integers. None of that is written down except one comment.

```typescript
interface WarehouseStock {
  warehouseId: string;
  priority: number; // lower ships first
  available: number;
}

interface Allocation {
  warehouseId: string;
  quantity: number;
}

// Caller has already confirmed enough total stock.
export function allocate(sku: string, quantity: number, stock: WarehouseStock[]): Allocation[] {
  const allocations: Allocation[] = [];
  let remaining = quantity;
  for (const w of stock) {
    if (remaining === 0) break;
    const take = Math.min(w.available, remaining);
    if (take > 0) {
      allocations.push({ warehouseId: w.warehouseId, quantity: take });
      remaining -= take;
    }
  }
  return allocations;
}
```

When someone later adds a fast path that skips the stock check, `allocate` returns a partial allocation without complaint. The order is confirmed, the customer is charged, and the shortfall is found days later in the warehouse.

**After.** First, a small assertion function. TypeScript's `asserts condition` return type, available since TypeScript 3.7, tells the compiler that the condition holds after the call, so assertions also narrow types.

```typescript
export class AssertionError extends Error {
  override name = "AssertionError";
}

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new AssertionError(message);
}
```

Now the assumptions become code:

```typescript
export function allocate(sku: string, quantity: number, stock: readonly WarehouseStock[]): Allocation[] {
  assert(Number.isInteger(quantity) && quantity > 0, `allocate(${sku}): quantity must be a positive integer, got ${quantity}`);
  assert(
    stock.every((w, i) => i === 0 || stock[i - 1]!.priority <= w.priority),
    `allocate(${sku}): warehouses must be sorted by priority`,
  );

  const allocations: Allocation[] = [];
  let remaining = quantity;
  for (const w of stock) {
    if (remaining === 0) break;
    const take = Math.min(w.available, remaining);
    if (take > 0) {
      allocations.push({ warehouseId: w.warehouseId, quantity: take });
      remaining -= take;
    }
  }

  assert(remaining === 0, `allocate(${sku}): ${remaining} units unallocated; caller must check total stock first`);
  return allocations;
}
```

The comment is gone because the last assertion says the same thing, with teeth. The function now has a visible precondition and a postcondition.

Here is the narrowing benefit in a second, smaller case. A lookup that "cannot" miss used to need a non-null assertion:

```typescript
const priceBySku = new Map<string, number>([["MUG-01", 1_250], ["TEA-07", 1_899]]);

function unitPriceCents(sku: string): number {
  const price = priceBySku.get(sku);
  assert(price !== undefined, `no price for ${sku}; catalog and cart are out of sync`);
  return price; // narrowed to number, no "!" needed
}

console.log(allocate("MUG-01", 5, [
  { warehouseId: "east", priority: 1, available: 3 },
  { warehouseId: "west", priority: 2, available: 10 },
])); // [{ warehouseId: "east", quantity: 3 }, { warehouseId: "west", quantity: 2 }]
console.log(unitPriceCents("TEA-07")); // 1899
```

The `!` operator says "trust me" to the compiler and nothing at runtime. The assertion says the same thing to the compiler and checks it at runtime.

### Assertions or validation?

Contrast this with a checkout endpoint that receives a quantity from a web form. The quantity can be zero, negative, or `"abc"` because users type things. Checking it is validation: return a 400 response with a helpful message. Do not call `assert` there. If you see an assertion fire in production logs because of user input, that is a sign the boundary is missing its validation, and an assertion is being used for a job it was not meant for.

## When to use

- **When a comment states an assumption.** "Never null here", "already sorted", "caller checked": each of these is an assertion waiting to be written.
- **When you are about to use `!` or `as` to silence the type checker.** An assertion gives you the same narrowing with a runtime check and a useful message.
- **When debugging keeps landing far from the cause.** Assertions at module boundaries and after complex calculations catch corrupted state where it starts.
- **When an algorithm has an invariant.** Sums that must balance, counters that must stay non-negative, collections that must stay sorted. Asserting the [invariant](https://en.wikipedia.org/wiki/Invariant_(mathematics)#Invariants_in_computer_science) after each mutation catches bugs during development and testing.
- **When you are refactoring risky code.** Temporary assertions about intermediate state give you an extra safety net while you restructure; keep the ones that turn out to document something real.

## When to not use

- **For anything that can legitimately be false.** User input, data from other services, file contents, and environment variables need validation with proper errors, not assertions.
- **For conditions the type system already guarantees.** Asserting `typeof quantity === "number"` on a parameter typed `number` in strict TypeScript is noise, unless the value crosses an untyped boundary.
- **When the check is expensive on a hot path.** Asserting that a 100,000-element array is sorted on every call costs linear time. Either check cheaply (first and last element), check only in development builds, or move the guarantee into a type such as a `SortedSlots` class whose constructor checks once.
- **When you are tempted to assert everything.** Fowler warns against this. Assert what the code genuinely relies on and what a reader would want to know. A function with more assertions than logic hides its purpose.
- **When the assertion has side effects.** `assert(queue.shift() !== undefined, ...)` changes state. If anyone strips or disables assertions later, behavior changes. Keep assertion conditions pure.
- **When you would catch the assertion error to drive control flow.** If code catches `AssertionError` and continues, the condition was not an assumption. Use a normal conditional or a [Guard Clause](../replace-nested-conditional-with-guard-clauses/).

## Implementation notes

Unlike Java (`-ea`), C (`NDEBUG`), or Python (`-O`), JavaScript has no built-in switch that strips assertions in production, so your assertions run everywhere. That is usually what you want for cheap checks: a production failure with a precise message beats silent corruption. Node.js ships an `assert` module (`node:assert`) with typed signatures, and small libraries such as tiny-invariant exist for browser bundles. Whatever you use, make sure the error type is distinct, so monitoring can tell "the program has a bug" apart from "the user made a mistake".

## Related patterns

- [Design by Contract](../design-by-contract/): the full discipline of preconditions, postconditions, and invariants; Introduce Assertion is its incremental, one-line form.
- [Fail Fast](../fail-fast/): the principle behind it; stop at the first sign of an impossible state.
- [Replace Nested Conditional with Guard Clauses](../replace-nested-conditional-with-guard-clauses/): guard clauses handle unusual but legitimate cases and continue or return; assertions handle impossible cases and throw.
- [Replace Error Code with Exception](../replace-error-code-with-exception/): for expected failures that callers should handle, rather than programmer errors.
- [Introduce Special Case](../introduce-special-case/): an alternative when the "impossible" value turns out to be a legitimate case with a sensible default.
- [Comments](../comments-code-smell/): an assumption written as a comment is usually better written as an assertion.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 10, "Simplifying Conditional Logic", covers Introduce Assertion and the rule that assertions must never be needed for correct behavior. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Introduce Assertion", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/introduceAssertion.html>
- Bertrand Meyer, *Object-Oriented Software Construction*, 2nd edition, Prentice Hall, 1997. The definitive treatment of Design by Contract, assertions, and class invariants.
- C. A. R. Hoare, "An Axiomatic Basis for Computer Programming", *Communications of the ACM* 12(10), 1969. The logical foundation of preconditions and postconditions. <https://doi.org/10.1145/363235.363259>
- Andrew Hunt and David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999. Includes the tips "Use Assertions to Prevent the Impossible" and "Crash Early".
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004. Chapter 8, "Defensive Programming", discusses when to use assertions versus error handling.
- TypeScript 3.7 release notes, "Assertion Functions". <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-3-7.html>
- Node.js documentation, "Assert". <https://nodejs.org/api/assert.html>
- Wikipedia, "Assertion (software development)". <https://en.wikipedia.org/wiki/Assertion_(software_development)>
