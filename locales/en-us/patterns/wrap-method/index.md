---
title: Wrap Method
slug: wrap-method
category: testing
kind: pattern
summary: Add behavior that must run before or after an existing method by renaming the old method and wrapping it in a new one with the original name.
aliases:
  - Wrap Class
tags:
  - legacy-code
  - testability
  - refactoring
  - unit-testing
related:
  - sprout-method
  - seam
  - decorator
  - characterization-test
  - proxy
  - test-double
  - extract-function
---

# Wrap Method

## Summary

When a new requirement says "every time X happens, also do Y", and X is an untested legacy method, rename the old method, create a new method with the original name that calls the old one and then does Y, and test Y on its own. Callers keep calling the same name and now get both behaviors. The class-level version, Wrap Class, puts the new behavior in a wrapper object, which is the [Decorator](../decorator/) pattern applied to legacy code.

## Also known as

Wrap Class is the same idea with an object instead of a method. Both come from Michael Feathers' *Working Effectively with Legacy Code*, in the chapter "I Don't Have Much Time and I Have to Change It".

## Intent

Add behavior that runs alongside an existing method without editing the method's body, so that the new behavior is separate, testable, and easy to remove, and the old logic is untouched.

## Problem

Your warehouse system has an `InventoryService.reserveStock(orderId, lines)` method. It is 120 lines of locking, allocation across bins, backorder handling, and database writes. Nobody has written a test for it, and it is called from checkout, from the admin console, and from a nightly re-allocation job.

Compliance now requires an audit record for every reservation: who reserved what, for which order, and when, written to the audit log. The natural edit is to scatter a few lines into `reserveStock`, perhaps near the end where the reserved quantities are known. That puts a cross-cutting concern (auditing) inside allocation logic, makes the already long method longer, and gives you no way to test that the audit entry is correct without running the whole allocation against a database.

You could add the audit call at each of the three call sites instead, but then the fourth caller, written next year, will forget it.

## Context and forces

- **The new behavior is temporal, not structural.** It happens before or after the existing work, not in the middle of it.
- **All callers must get it.** The requirement says "every reservation", so the change belongs at the method, not at its callers.
- **The old method is risky to edit.** Its body is untested; every line you change there is a line you cannot verify.
- **The new behavior deserves its own tests.** Audit records are a compliance requirement; you want proof that they are right.
- **Names carry meaning.** Renaming a method touches every reader's mental model, so the names you choose for the old and new methods matter.

## Solution

There are two forms of Wrap Method.

**First form (keep the name).**

1. Rename the existing method's declaration, for example `reserveStock` to `allocateStock`, and make it private. Do not rename the call sites: callers keep using the original name, which the wrapper is about to take over.
2. Create a new method with the original name and signature.
3. In the new method, call the renamed method, then (or before it) call a new method that contains the added behavior.
4. Develop the added behavior with tests, as you would a [Sprout Method](../sprout-method/).

**Second form (new name).** Leave the old method as it is and add a new public method, such as `reserveStockAndAudit`, that calls the old one and the new behavior. Callers opt in by switching names. Use this when only some callers should get the new behavior, or when you want an explicit, gradual migration.

The participants are:

- **Original behavior**: the old method body, renamed but otherwise unchanged.
- **Wrapper**: the method that callers use, which coordinates old and new behavior.
- **Added behavior**: a new, separately tested method or collaborator.

**Wrap Class** applies the same idea at the object level: write a new class that implements the same interface, holds an instance of the old class, and adds behavior around each call. That is the [Decorator](../decorator/) pattern. Choose it when the host class is too hard to construct in a test, or when the added behavior is a policy (auditing, caching, metrics) that you may want to apply to other implementations too.

## Structure

```mermaid
sequenceDiagram
    participant Caller
    participant Wrapper as reserveStock() (wrapper)
    participant Old as allocateStock() (old body)
    participant Audit as recordReservation() (new, tested)
    Caller->>Wrapper: reserveStock(orderId, lines, actor)
    Wrapper->>Old: allocateStock(orderId, lines)
    Old-->>Wrapper: Reservation
    Wrapper->>Audit: recordReservation(reservation, actor)
    Wrapper-->>Caller: Reservation
```

The caller does not know anything changed. The wrapper calls the old body first because the audit record needs the reservation's result, then calls the new behavior. If the new behavior had to happen first (a permission check, say), the order would be reversed.

## Example

The class before the change, abridged.

```typescript
// inventory-service.ts (before)
export class InventoryService {
  constructor(private readonly db: WarehouseDb) {}

  async reserveStock(orderId: string, lines: readonly OrderLine[]): Promise<Reservation> {
    // ...120 lines: lock rows, choose bins, split backorders, write allocations...
  }
}
```

The audit behavior is new, so write it first as its own small, testable unit. It depends on an `AuditLog` interface, not on a concrete logger.

```typescript
// reservation-audit.ts
export interface OrderLine { sku: string; quantity: number }
export interface Reservation {
  orderId: string;
  allocated: ReadonlyArray<{ sku: string; quantity: number; bin: string }>;
  backordered: ReadonlyArray<{ sku: string; quantity: number }>;
}
export interface AuditEntry {
  type: "stock.reserved";
  actor: string;
  orderId: string;
  at: string;
  details: { allocatedUnits: number; backorderedUnits: number; skus: string[] };
}
export interface AuditLog { append(entry: AuditEntry): Promise<void> }

export function buildReservationAudit(reservation: Reservation, actor: string, at: Date): AuditEntry {
  const sum = (rows: ReadonlyArray<{ quantity: number }>) => rows.reduce((n, row) => n + row.quantity, 0);
  const skus = [...new Set([...reservation.allocated, ...reservation.backordered].map((row) => row.sku))].sort();
  return {
    type: "stock.reserved",
    actor,
    orderId: reservation.orderId,
    at: at.toISOString(),
    details: { allocatedUnits: sum(reservation.allocated), backorderedUnits: sum(reservation.backordered), skus },
  };
}
```

Now the wrap. The old body moves, untouched, into a private method. The public name becomes a short coordinator.

```typescript
// inventory-service.ts (after)
import { buildReservationAudit, type AuditLog, type OrderLine, type Reservation } from "./reservation-audit.js";

export class InventoryService {
  constructor(
    private readonly db: WarehouseDb,
    private readonly audit: AuditLog,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async reserveStock(orderId: string, lines: readonly OrderLine[], actor: string): Promise<Reservation> {
    const reservation = await this.allocateStock(orderId, lines);
    await this.audit.append(buildReservationAudit(reservation, actor, this.now()));
    return reservation;
  }

  private async allocateStock(orderId: string, lines: readonly OrderLine[]): Promise<Reservation> {
    // ...the same 120 lines as before, not edited...
  }
}
```

Two things changed for callers: the constructor needs an `AuditLog`, and `reserveStock` takes an `actor`. TypeScript's compiler will point at every call site that needs updating, which is exactly the help you want with an untested method. If changing the signature is too disruptive, use the second form instead: keep `reserveStock` as it was and add `reserveStockAndAudit`, then move callers over one at a time.

The tests cover the new behavior without touching a warehouse database.

```typescript
// reservation-audit.test.ts
import { describe, it, expect } from "vitest";
import { buildReservationAudit, type Reservation } from "./reservation-audit.js";

describe("buildReservationAudit", () => {
  const reservation: Reservation = {
    orderId: "ord_1042",
    allocated: [
      { sku: "MUG-RED", quantity: 2, bin: "A-03" },
      { sku: "MUG-RED", quantity: 1, bin: "B-11" },
    ],
    backordered: [{ sku: "TEAPOT", quantity: 1 }],
  };

  it("summarizes allocated and backordered units", () => {
    const entry = buildReservationAudit(reservation, "user:maria", new Date("2026-05-04T09:30:00Z"));
    expect(entry).toEqual({
      type: "stock.reserved",
      actor: "user:maria",
      orderId: "ord_1042",
      at: "2026-05-04T09:30:00.000Z",
      details: { allocatedUnits: 3, backorderedUnits: 1, skus: ["MUG-RED", "TEAPOT"] },
    });
  });
});
```

If you also want a test that `reserveStock` really calls the audit log, you need to construct `InventoryService` with a fake `WarehouseDb`, which is where a [Seam](../seam/) comes in. When that is too hard, Wrap Class is the alternative: an `AuditedInventory` that implements the same interface and holds the real service, testable with a [Test Double](../test-double/) for the inner service.

## When to use

- The new behavior must happen every time an existing method runs, before or after its main work.
- The added behavior is independent of the method's internals: auditing, logging, metrics, notifications, cache invalidation, permission checks.
- The existing method is long and untested, and you want to avoid editing its body.
- You want the new behavior to be easy to find, test, and remove later.
- Only some callers should get the new behavior (use the second form, with a new name).

## When to not use

- The new behavior has to happen in the middle of the method, using intermediate values. Use [Sprout Method](../sprout-method/) at that point instead.
- The added behavior needs to change what the old method does, not just add to it. Wrapping cannot alter the inside; you need [Characterization Test](../characterization-test/) coverage and real refactoring.
- The cross-cutting concern applies to dozens of methods. Wrapping each by hand becomes noise; consider a [Decorator](../decorator/) over the whole interface, middleware, or [aspect-oriented programming](https://en.wikipedia.org/wiki/Aspect-oriented_programming) facilities your platform provides.
- The rename would confuse readers because the old name described the old behavior exactly. Choose the second form or a better pair of names.

## Trade-offs

| Pros | Cons |
| --- | --- |
| The old method body is not edited at all | The old behavior gets a new name, which may be awkward or unclear |
| New behavior is isolated and fully testable | The wrapper itself (the coordination) is often untested |
| All callers get the new behavior automatically (first form) | Changing the signature, as in the example, ripples to every caller |
| Easy to remove: delete the wrapper call | Layers of wrappers over time can obscure what a method really does |
| Wrap Class reuses a well-known design (Decorator) | Wrap Class needs an interface to implement, which legacy classes often lack |

The central tension is between avoiding edits to risky code and adding indirection. Wrap Method is the safest way to attach behavior to a method you do not trust, because the method's body does not change at all. The price is a little more structure: a renamed method, a coordinator, sometimes a new class. That price is usually worth paying once. If you find yourself wrapping the wrapper, it is time to get the original under test and restructure it.

## Implementation notes

- **Rename the declaration, not the references.** An editor's rename refactoring would also rewrite every caller to the old body, which is the opposite of what you want. Rename the declaration by hand, add the wrapper under the original name, and let the compiler confirm that everything still resolves.
- **Name the old method for what it does.** `allocateStock` describes the old body better than `reserveStockOld` or `reserveStockInner`.
- **Decide on failure semantics.** If the audit write fails, should the reservation be rolled back? Wrapping makes this question visible; answer it deliberately, and test that path too.
- **Keep the wrapper boring.** It should read as a short list of calls. Any logic in it is untested logic.
- **Prefer Wrap Class when the policy recurs.** If auditing will apply to inventory, payments, and refunds, a reusable decorator beats three hand-written wrappers.
- **Wrap Method and [Proxy](../proxy/) look alike.** A proxy controls access to an object (lazy loading, remote access, permissions) and usually has the same interface as the subject; Wrap Method is a legacy-code technique for adding behavior safely. The shapes overlap, the reasons differ.

## Known uses

- Feathers presents Wrap Method and Wrap Class next to Sprout Method and Sprout Class as the core techniques for changing untested code under time pressure.
- Middleware chains in web frameworks such as Express and Koa apply the wrapping idea systematically, adding behavior before and after handlers without editing them.

## Related patterns

- [Sprout Method](../sprout-method/): the companion technique for adding new behavior in the middle of an existing method.
- [Decorator](../decorator/): Wrap Class is a Decorator introduced to make legacy code testable.
- [Proxy](../proxy/): same structure, different purpose (controlling access rather than adding behavior).
- [Seam](../seam/): needed when you want to test the wrapper's coordination, not only the new behavior.
- [Characterization Test](../characterization-test/): pins down the wrapped method's behavior before you later refactor it.
- [Test Double](../test-double/): stands in for the inner service when testing a wrap class.
- [Extract Function](../extract-function/): the refactoring you will eventually apply inside the old body once it has tests.

## References and further reading

- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Chapter 6, "I Don't Have Much Time and I Have to Change It". <https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The Decorator pattern.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. <https://martinfowler.com/books/refactoring.html>
- Nicolas Carlo, "The key points of Working Effectively with Legacy Code", Understand Legacy Code. <https://understandlegacycode.com/blog/key-points-of-working-effectively-with-legacy-code/>
- Wikipedia, "Decorator pattern". <https://en.wikipedia.org/wiki/Decorator_pattern>
- Wikipedia, "Legacy code". <https://en.wikipedia.org/wiki/Legacy_code>
