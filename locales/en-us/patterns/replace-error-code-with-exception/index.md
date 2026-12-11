---
title: Replace Error Code with Exception
slug: replace-error-code-with-exception
category: refactorings
kind: refactoring
summary: Stop signaling failure with special return values such as -1, null, or a status code, and throw an exception that the caller cannot silently ignore.
aliases:
  - Replace Return Code with Exception
tags:
  - refactoring
  - error-handling
  - exceptions
  - api-design
related:
  - result-type
  - exceptions-as-control-flow
  - error-hiding
  - fail-fast
  - introduce-special-case
  - separate-query-from-modifier
  - introduce-assertion
---

# Replace Error Code with Exception

## Summary

Replace Error Code with Exception changes a function that reports failure through its return value (a `-1`, a `false`, a `null`, or a numeric status) so that it throws an [exception](https://en.wikipedia.org/wiki/Exception_handling) instead. The normal return value then means only success, and failure travels on a separate channel that callers cannot accidentally ignore. Martin Fowler cataloged the move in the first edition of *Refactoring* (1999), and it remains in the online refactoring catalog. It belongs to a family of choices about how code reports failure, and it is the right one only when the failure is unusual for the caller; this page also covers when to go the other way.

## Motivation

[Return codes](https://en.wikipedia.org/wiki/Return_code) come from languages without exceptions. In C, a function returns `-1` and sets `errno`, and every caller is expected to check. The trouble is the word "expected". Nothing enforces the check, and in practice many callers skip it, especially the ones written in a hurry, the ones three layers up, and the ones in code paths nobody tests.

Error codes cause several distinct problems:

- **They are easy to ignore.** A caller that forgets to compare against `-1` carries on with a bogus value. The failure surfaces later, somewhere else, with a misleading symptom. This is the opposite of [Fail Fast](../fail-fast/), and it frequently turns into [Error Hiding](../error-hiding/).
- **They overload the return value.** When `-1` means "not found" and any other number means "the index", the return type mixes two meanings. That is the [semipredicate problem](https://en.wikipedia.org/wiki/Semipredicate_problem): what happens when a legitimate result happens to equal the error value?
- **They must be passed up by hand.** If the code that can handle the failure is three calls away from the code that detects it, every function in between needs an `if (result < 0) return result;` line. That plumbing crowds out the real logic.
- **They carry little information.** A `-2` tells you that something failed but not which order, which product, or how many units were missing.

An exception fixes these. It cannot be ignored by accident: if nobody catches it, the operation stops and the failure is reported. It skips the intermediate layers automatically. It carries a type the handler can branch on, a message, structured fields, and a stack trace. And the function's return type now describes the success case only.

Fowler's own caveat is the heart of using this refactoring well: exceptions should be used for exceptional behavior, for failures that the immediate caller does not expect as part of normal flow. If a failure is routine, part of the everyday business (a search that finds nothing, a validation that rejects user input, a coupon code that does not exist), an exception is the wrong tool. Using exceptions for ordinary outcomes is the [Exceptions as Control Flow](../exceptions-as-control-flow/) anti-pattern, and in that case the second edition of *Refactoring* points you toward Replace Exception with Precheck, letting the caller test the condition first. In TypeScript, an explicit [Result Type](../result-type/) is another strong option for expected failures. Choosing among these is the real decision; the mechanics are easy.

## Mechanics

1. **Decide whether the failure is exceptional.** Ask whether a typical caller expects this outcome as part of normal work. If yes, stop and consider a [Result Type](../result-type/) or a precheck instead. If no, continue.
2. **Define the exception type.** Create a subclass of `Error` named after the failure (`InsufficientStockError`, not `InventoryError2`), with fields for the data a handler or a log needs. Decide whether existing error types already cover it.
3. **Find every caller and decide how each should handle failure.** Callers that check the code and recover get a `try/catch` around the call. Callers that only propagate the code can usually just stop checking. Callers that ignored the code get nothing, which is often a bug fix you should mention in the commit.
4. **If there are many callers, migrate in stages.** Fowler's approach is to create a new function that throws, implemented in terms of the old one or vice versa, move callers over one at a time, and delete the old function when it has no callers left. Run the tests after each caller.
5. **Change the function to throw** at the place where it used to return the code, and change its return type so it no longer includes the error value.
6. **Remove the error-code checks** and the propagation boilerplate in intermediate layers.
7. **Compile and test,** including tests that assert the exception is thrown with the right type and data.

## Example

A warehouse service reserves stock for an order line. The original author used error codes, and the callers show the cost.

```typescript
const ERR_UNKNOWN_SKU = -1;
const ERR_INSUFFICIENT_STOCK = -2;
const ERR_WAREHOUSE_LOCKED = -3;

class Inventory {
  private readonly onHand = new Map<string, number>();
  private locked = false;

  constructor(initial: Record<string, number>) {
    for (const [sku, qty] of Object.entries(initial)) this.onHand.set(sku, qty);
  }

  lockForStocktake(): void {
    this.locked = true;
  }

  /** Returns the remaining quantity, or a negative error code. */
  reserve(sku: string, quantity: number): number {
    if (this.locked) return ERR_WAREHOUSE_LOCKED;
    const available = this.onHand.get(sku);
    if (available === undefined) return ERR_UNKNOWN_SKU;
    if (available < quantity) return ERR_INSUFFICIENT_STOCK;
    this.onHand.set(sku, available - quantity);
    return available - quantity;
  }
}

interface OrderLine {
  sku: string;
  quantity: number;
}

function reserveOrder(inventory: Inventory, lines: OrderLine[]): number {
  for (const line of lines) {
    const result = inventory.reserve(line.sku, line.quantity);
    if (result < 0) return result; // propagate
  }
  return 0;
}

function placeOrder(inventory: Inventory, lines: OrderLine[]): string {
  const result = reserveOrder(inventory, lines);
  if (result === ERR_INSUFFICIENT_STOCK) return "Some items are out of stock.";
  if (result === ERR_WAREHOUSE_LOCKED) return "Ordering is paused, try again shortly.";
  return "Order placed.";
}
```

There are three bugs and smells hiding here. `placeOrder` forgot `ERR_UNKNOWN_SKU`, so an order containing a nonexistent product reports "Order placed." `reserveOrder` exists partly to forward codes. And when stock runs out, nobody can tell which SKU (stock keeping unit) caused it or how many units were available, so the customer gets a vague message. There is also a fourth, subtler problem that this refactoring does not solve on its own: earlier lines stay reserved when a later line fails. Exceptions make that easier to handle in one place, as you will see.

Is a stock shortfall exceptional? In this business, the storefront checks availability before showing the checkout button, so by the time `reserve` runs a shortfall means a race with another buyer or a data problem. It is rare and the immediate caller cannot do much about it. An unknown SKU is a programming or data error. A locked warehouse is an operational condition. All three qualify.

**Step 1: define the exception types,** carrying the data a handler needs.

```typescript
export class ReservationError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class UnknownSkuError extends ReservationError {
  constructor(readonly sku: string) {
    super(`Unknown SKU ${sku}`);
  }
}

export class InsufficientStockError extends ReservationError {
  constructor(readonly sku: string, readonly requested: number, readonly available: number) {
    super(`Only ${available} of ${sku} available, ${requested} requested`);
  }
}

export class WarehouseLockedError extends ReservationError {
  constructor() {
    super("Warehouse is locked for stocktake");
  }
}
```

A common base class lets a caller catch the whole family with one `instanceof` check, while specific handlers can still distinguish the cases. Setting `name` from `new.target` gives readable log output for every subclass.

**Step 2: throw instead of returning codes.** The return type now means one thing: the remaining quantity.

```typescript
class Inventory {
  private readonly onHand = new Map<string, number>();
  private locked = false;

  constructor(initial: Record<string, number>) {
    for (const [sku, qty] of Object.entries(initial)) this.onHand.set(sku, qty);
  }

  lockForStocktake(): void {
    this.locked = true;
  }

  reserve(sku: string, quantity: number): number {
    if (this.locked) throw new WarehouseLockedError();
    const available = this.onHand.get(sku);
    if (available === undefined) throw new UnknownSkuError(sku);
    if (available < quantity) throw new InsufficientStockError(sku, quantity, available);
    this.onHand.set(sku, available - quantity);
    return available - quantity;
  }

  release(sku: string, quantity: number): void {
    this.onHand.set(sku, (this.onHand.get(sku) ?? 0) + quantity);
  }
}
```

**Step 3: remove the forwarding and handle failures where you can act on them.** The intermediate function no longer forwards anything. It gains the rollback it always needed, because a `catch` gives it one place to undo partial work.

```typescript
function reserveOrder(inventory: Inventory, lines: readonly OrderLine[]): void {
  const reserved: OrderLine[] = [];
  try {
    for (const line of lines) {
      inventory.reserve(line.sku, line.quantity);
      reserved.push(line);
    }
  } catch (error) {
    for (const line of reserved) inventory.release(line.sku, line.quantity);
    throw error;
  }
}

function placeOrder(inventory: Inventory, lines: readonly OrderLine[]): string {
  try {
    reserveOrder(inventory, lines);
    return "Order placed.";
  } catch (error) {
    if (error instanceof InsufficientStockError) {
      return `Sorry, only ${error.available} of ${error.sku} left.`;
    }
    if (error instanceof WarehouseLockedError) {
      return "Ordering is paused, try again shortly.";
    }
    throw error; // unknown SKU and anything unexpected go to the global handler
  }
}
```

And the usage:

```typescript
const inventory = new Inventory({ "MUG-01": 5, "TEA-07": 1 });

console.log(placeOrder(inventory, [{ sku: "MUG-01", quantity: 2 }, { sku: "TEA-07", quantity: 3 }]));
// "Sorry, only 1 of TEA-07 left."  (the two mugs were released)

console.log(placeOrder(inventory, [{ sku: "MUG-01", quantity: 2 }]));
// "Order placed."

placeOrder(inventory, [{ sku: "MUG-99", quantity: 1 }]);
// throws UnknownSkuError: Unknown SKU MUG-99, instead of silently succeeding
```

Note the `catch (error)`. Under TypeScript's `strict` flag, `useUnknownInCatchVariables` makes `error` have type `unknown`, so you must narrow it with `instanceof` before reading fields. That is a feature: JavaScript can throw anything, and the compiler forces you to check. Also note the final `throw error`. Catching every exception and returning a friendly string would reintroduce exactly the silent failure you just removed.

When wrapping a low-level error in a domain one, pass it as the cause (`new ReservationError("…", { cause: error })`). The standard `Error` `cause` option, available since ES2022, keeps the original stack for debugging.

## When to use

- **When callers routinely forget to check the code.** If you find even one caller that ignores a failure, the API is too easy to misuse.
- **When the failure is rare and the immediate caller cannot fix it.** A missing configuration file, a corrupted record, a lost connection, a violated invariant: these should stop the operation and reach a handler that can log, retry, or report.
- **When several layers do nothing but forward the code.** Exceptions skip those layers and delete the boilerplate.
- **When the error value collides with valid results.** If `-1`, `0`, or `null` could also be a legitimate answer, the return type is ambiguous.
- **When the handler needs details.** An exception object carries typed fields and a stack trace; an integer does not.

## When to not use

- **When the failure is an ordinary, expected outcome.** "No user with that email", "coupon expired", and "form field invalid" are business results, not exceptions. Return them explicitly with a [Result Type](../result-type/), a union such as `{ ok: true; value } | { ok: false; reason }`, or an `undefined` the type system tracks. Throwing for them is [Exceptions as Control Flow](../exceptions-as-control-flow/).
- **When the caller can cheaply check first.** If `inventory.has(sku)` answers the question, letting callers test before calling (Fowler's Replace Exception with Precheck) is simpler than throwing and catching.
- **When every caller must handle the failure and the compiler should enforce it.** TypeScript has no checked exceptions: a function's signature does not declare what it throws. If forgetting to handle a failure would be a serious bug, a Result type makes it part of the signature, which an exception cannot.
- **On a hot path where failures are frequent.** Creating an `Error` captures a stack trace, which costs far more than returning a value. For a parser that rejects most of its inputs, codes or results are better.
- **Across process or language boundaries.** An HTTP API, a message queue, or a command-line tool cannot throw to its caller. Status codes and exit codes are the right contract there; translate exceptions to codes at the boundary, and back again on the other side.
- **When a sensible default exists.** If "no discount" or "guest customer" is a perfectly good answer, return a special-case value instead of failing. See [Introduce Special Case](../introduce-special-case/).

## Inverse refactoring

The first edition of *Refactoring* has no inverse with this name, but moving in the other direction is common in TypeScript codebases today. When you discover that a thrown exception is actually a routine outcome that callers always catch, replace the exception with a returned [Result Type](../result-type/), or with a precheck the caller runs first. The test is the same in both directions: how surprising is this failure to the code that calls the function?

## Related patterns

- [Result Type](../result-type/): the main alternative, making failure an explicit, typed return value; better for expected failures.
- [Exceptions as Control Flow](../exceptions-as-control-flow/): the anti-pattern you create if you apply this refactoring to ordinary outcomes.
- [Error Hiding](../error-hiding/): what ignored error codes, and over-broad `catch` blocks, turn into.
- [Fail Fast](../fail-fast/): the principle exceptions support, stopping at the first sign of an invalid state.
- [Introduce Special Case](../introduce-special-case/): when the "failure" has a sensible default, return an object that represents it instead of signaling an error.
- [Separate Query from Modifier](../separate-query-from-modifier/): a `reserve` that both changes state and reports a code is doing two things; separating them often clarifies which failures are exceptional.
- [Introduce Assertion](../introduce-assertion/): for conditions that should never happen in correct code, an assertion documents the assumption more directly than a domain exception.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original Replace Error Code with Exception, alongside Replace Exception with Test.
- Martin Fowler, "Replace Error Code with Exception", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/replaceErrorCodeWithException.html>
- Martin Fowler, "Replace Exception with Precheck", Refactoring catalog, refactoring.com. The move to use when a failure is not exceptional. <https://refactoring.com/catalog/replaceExceptionWithPrecheck.html>
- Martin Fowler, "Replacing Throwing Exceptions with Notification in Validations", martinfowler.com, 2014. Why validation failures should not be exceptions. <https://martinfowler.com/articles/replaceThrowWithNotification.html>
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Chapter 10, "Exceptions", including the advice to use exceptions only for exceptional conditions.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. Chapter 7, "Error Handling", by Michael Feathers, argues for exceptions over return codes.
- Steve Klabnik and Carol Nichols, *The Rust Programming Language*, chapter 9, "Error Handling". A language that separates recoverable errors (`Result`) from unrecoverable ones (`panic!`), which is a useful model for this decision. <https://doc.rust-lang.org/book/ch09-00-error-handling.html>
- MDN Web Docs, "Error: cause". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/cause>
- TypeScript documentation, "useUnknownInCatchVariables". <https://www.typescriptlang.org/tsconfig/#useUnknownInCatchVariables>
- Wikipedia, "Exception handling". <https://en.wikipedia.org/wiki/Exception_handling>
