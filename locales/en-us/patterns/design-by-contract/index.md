---
title: Design by Contract
slug: design-by-contract
category: principles
kind: principle
summary: Specify each routine's obligations and guarantees as preconditions, postconditions, and invariants, so that callers and implementers know exactly who is responsible for what.
aliases:
  - DbC
  - Contract programming
  - Programming by contract
tags:
  - correctness
  - assertions
  - api-design
  - object-oriented-design
related:
  - liskov-substitution-principle
  - fail-fast
  - introduce-assertion
  - command-query-separation
  - robustness-principle
  - consumer-driven-contracts
  - branded-type
  - typestate
---

# Design by Contract

## Summary

Design by Contract (DbC) treats the relationship between a routine and its callers like a business contract. The caller promises to satisfy the routine's preconditions; in return, the routine promises its postconditions, and every object keeps its class invariant intact between calls. Writing these conditions down, and checking them at runtime, makes responsibility explicit: when something goes wrong, the contract tells you whose bug it is.

## Statement

Every routine has a contract made of three kinds of assertion:

- **[Precondition](https://en.wikipedia.org/wiki/Precondition)**: what must be true when the routine is called. It is the caller's obligation and the routine's benefit.
- **[Postcondition](https://en.wikipedia.org/wiki/Postcondition)**: what the routine guarantees when it returns normally. It is the routine's obligation and the caller's benefit.
- **[Class invariant](https://en.wikipedia.org/wiki/Class_invariant)**: what is true of every instance whenever no routine on it is executing. Every public routine may assume it on entry and must restore it on exit.

Two rules follow. A routine must not check its own precondition defensively and then do something else; if the precondition is violated, the caller has a bug and the right response is to report it. And when a subclass redefines a routine, it may only weaken the precondition and strengthen the postcondition, so that code written against the parent's contract still works.

## Origin

Bertrand Meyer coined the term and built the method into the Eiffel programming language in the mid-1980s. He described it in *Object-Oriented Software Construction* (1988; second edition 1997) and in "Applying 'Design by Contract'", published in *IEEE Computer* in 1992. "Design by Contract" is a registered trademark of Eiffel Software, which is why some other languages and libraries say "contract programming" instead.

The ideas rest on earlier work on program correctness. Robert Floyd and Tony Hoare in the late 1960s showed how to reason about programs with assertions before and after each statement; [Hoare logic](https://en.wikipedia.org/wiki/Hoare_logic) writes this as `{P} C {Q}`: if P holds before command C, Q holds after. Meyer's contribution was to make those assertions part of everyday object-oriented design, executable at runtime, inherited through class hierarchies, and visible in documentation.

The subcontracting rule anticipates the [Liskov Substitution Principle](../liskov-substitution-principle/) as formalized by Barbara Liskov and Jeannette Wing in 1994 under the name [behavioral subtyping](https://en.wikipedia.org/wiki/Behavioral_subtyping). Meyer also formulated [Command-Query Separation](../command-query-separation/), and the two fit together: queries without side effects are what you use to write contracts.

## Explanation

Without contracts, every routine faces the same question: what if my input is wrong? Teams answer it inconsistently. Some routines check everything, some check nothing, and many check some things at several layers. The result is duplicated validation, contradictory error handling, and, worst of all, no shared understanding of who is supposed to guarantee what.

DbC answers it with a division of labor. Take a stock ledger with a `reserve(sku, quantity)` operation:

| | Obligations | Benefits |
| --- | --- | --- |
| **Caller** | Pass a known SKU and a positive quantity no larger than what is available | Stock is reserved, available count drops by exactly that quantity |
| **Ledger** | Reserve exactly that quantity and keep the counts consistent | Need not handle unknown SKUs, zero, or negative quantities |

The ledger's precondition is the caller's problem. If the caller might pass an unavailable quantity, the caller checks first (with a query such as `available(sku)`) or uses a different operation designed for that case (such as `tryReserve`, whose contract allows failure and reports it as a result). Either way, the decision lives in one place.

This is a sharp contrast with [defensive programming](https://en.wikipedia.org/wiki/Defensive_programming), which says each routine should protect itself against any input. Meyer argued that redundant defensive checks add complexity without adding correctness: if a precondition is part of the contract, checking it inside the routine and "handling" the violation hides a caller bug rather than fixing it. DbC still checks the precondition (at least during development), but treats a violation as a bug to report loudly, which is the [Fail Fast](../fail-fast/) principle applied to contracts.

It also differs from the [Robustness Principle](../robustness-principle/) ("be liberal in what you accept"). The robustness principle is a stance for protocols at trust boundaries, where you cannot fix the other side. DbC is for code whose callers are part of the same program and can be fixed. At a trust boundary (user input, network requests, files), you validate and return errors; behind it, you state contracts and assert them.

The term "contract" also appears in [Consumer-Driven Contracts](../consumer-driven-contracts/), a testing pattern where service consumers publish their expectations of an API. That is a different idea at a different level: it checks the shape of messages between deployed services, not the logical conditions of routines inside one program.

Contracts serve several purposes at once:

- **Specification.** They say precisely what a routine does, more compactly than prose.
- **Documentation.** Tools can extract them; a reader sees them next to the signature.
- **Testing aid.** Runtime-checked contracts turn every test, and every manual run, into a check of the specification. A failing postcondition pinpoints the broken routine.
- **Debugging aid.** A violated precondition blames the caller; a violated postcondition or invariant blames the routine.

## Example

TypeScript has no built-in contract syntax, but [assertion](https://en.wikipedia.org/wiki/Assertion_(software_development)) functions (the `asserts` return type, added in TypeScript 3.7) get you most of the way, and the compiler narrows types after them. Here is a small contract module and a stock ledger that uses it.

```typescript
// contracts.ts
export class ContractViolation extends Error {
  constructor(public readonly kind: "precondition" | "postcondition" | "invariant", message: string) {
    super(`${kind} violated: ${message}`);
    this.name = "ContractViolation";
  }
}

// Cheap checks always run; expensive ones can be disabled in production builds.
export const checkExpensiveContracts = process.env.CONTRACTS !== "cheap";

export function precondition(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ContractViolation("precondition", message);
}

export function postcondition(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ContractViolation("postcondition", message);
}

export function invariant(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ContractViolation("invariant", message);
}
```

```typescript
// stock-ledger.ts
import { checkExpensiveContracts, invariant, postcondition, precondition } from "./contracts.js";

interface StockLevel { onHand: number; reserved: number }

export class StockLedger {
  private readonly levels = new Map<string, StockLevel>();

  // Queries: no side effects, safe to use inside contracts.
  knows(sku: string): boolean {
    return this.levels.has(sku);
  }

  available(sku: string): number {
    const level = this.levels.get(sku);
    return level ? level.onHand - level.reserved : 0;
  }

  receive(sku: string, quantity: number): void {
    precondition(Number.isInteger(quantity) && quantity > 0, `quantity must be a positive integer, got ${quantity}`);
    const before = this.available(sku);

    const level = this.levels.get(sku) ?? { onHand: 0, reserved: 0 };
    this.levels.set(sku, { ...level, onHand: level.onHand + quantity });

    postcondition(this.available(sku) === before + quantity, "available stock grows by the received quantity");
    this.checkInvariant();
  }

  reserve(sku: string, quantity: number): void {
    precondition(this.knows(sku), `unknown SKU ${sku}`);
    precondition(Number.isInteger(quantity) && quantity > 0, `quantity must be a positive integer, got ${quantity}`);
    precondition(quantity <= this.available(sku), `only ${this.available(sku)} of ${sku} available, asked for ${quantity}`);
    const before = this.available(sku);

    const level = this.levels.get(sku)!;
    this.levels.set(sku, { ...level, reserved: level.reserved + quantity });

    postcondition(this.available(sku) === before - quantity, "available stock shrinks by the reserved quantity");
    this.checkInvariant();
  }

  // A second operation whose contract allows the "not enough stock" case.
  tryReserve(sku: string, quantity: number): { ok: true } | { ok: false; available: number } {
    precondition(Number.isInteger(quantity) && quantity > 0, `quantity must be a positive integer, got ${quantity}`);
    const available = this.available(sku);
    if (!this.knows(sku) || quantity > available) return { ok: false, available };
    this.reserve(sku, quantity);
    return { ok: true };
  }

  private checkInvariant(): void {
    if (!checkExpensiveContracts) return;
    for (const [sku, { onHand, reserved }] of this.levels) {
      invariant(onHand >= 0 && reserved >= 0, `${sku}: counts must not be negative`);
      invariant(reserved <= onHand, `${sku}: reserved ${reserved} exceeds on hand ${onHand}`);
    }
  }
}
```

At the boundary, an HTTP handler validates untrusted input and turns problems into responses. Behind the boundary, code relies on contracts.

```typescript
// reserve-handler.ts
import { StockLedger } from "./stock-ledger.js";

const ledger = new StockLedger();
ledger.receive("MUG-001", 40);

export async function handleReserve(request: Request): Promise<Response> {
  const body = (await request.json()) as { sku?: unknown; quantity?: unknown };
  if (typeof body.sku !== "string" || typeof body.quantity !== "number" || !Number.isInteger(body.quantity) || body.quantity <= 0) {
    return Response.json({ error: "sku must be a string and quantity a positive integer" }, { status: 400 });
  }

  const result = ledger.tryReserve(body.sku, body.quantity);
  return result.ok
    ? Response.json({ reserved: body.quantity }, { status: 201 })
    : Response.json({ error: "insufficient stock", available: result.available }, { status: 409 });
}
```

The handler never calls `reserve` with an unchecked quantity, so a `ContractViolation` reaching production means a programming error, and it should be logged and alerted on, not shown to a customer as "insufficient stock". Notice also that `tryReserve` has a weaker precondition than `reserve`: it is the operation designed for callers that cannot know availability in advance.

You can move some preconditions into the type system. A [Branded Type](../branded-type/) such as `PositiveInt`, created only by a validating constructor, turns "quantity must be a positive integer" from a runtime check into a compile-time one, and the [Typestate](../typestate/) pattern does the same for preconditions about an object's state.

## When to use

- Domain logic with real rules (stock levels, account balances, schedules) where a silently violated rule corrupts data.
- Library and module APIs used by other developers, where precise obligations prevent misuse and blame-shifting.
- Class hierarchies and interface implementations, to make the substitutability rules explicit and checkable.
- Code paths that are hard to test exhaustively, where runtime-checked postconditions and invariants catch errors during ordinary use and testing.
- Refactoring legacy code, where adding assertions documents what you have learned (see [Introduce Assertion](../introduce-assertion/)).

## When to not use

- As a replacement for input validation at trust boundaries. User input, network payloads, and files must be validated and turned into error responses, not asserted.
- For conditions that are expected to fail in normal operation, such as "the item is in stock". Model those as results or exceptions in the contract, not as preconditions.
- For checks so expensive that they change the complexity of the routine (verifying a sort by re-sorting) in hot production paths. Run those only in tests or debug builds.
- For trivial getters and simple data holders, where the contract would only restate the code.
- When the type system can express the condition directly. Prefer a type to a runtime assertion where you can.

## Applying the principle

1. **Start from queries.** Design side-effect-free queries (`available`, `knows`, `isEmpty`) so that contracts can be expressed in terms of them. This is where Command-Query Separation earns its keep.
2. **Write preconditions callers can check.** A precondition must be something the caller can establish or test using public queries. Otherwise, it cannot honestly be the caller's obligation.
3. **State postconditions in terms of observable change.** Capture the "before" values you need (like `before` in the example) and compare after.
4. **Check the invariant at the end of every public mutating routine.** Keep it cheap or make it switchable.
5. **Decide what runs in production.** Many teams keep preconditions on always (they are usually cheap and catch integration bugs) and disable expensive postconditions and invariants outside tests. Make the choice explicit, as the `CONTRACTS` flag does.
6. **Respect the subcontracting rule.** An implementation of an interface or a subclass may accept more and promise more, never accept less or promise less.
7. **Make violations loud.** A contract violation is a bug. Log it with context, fail the request or the job, and alert. Never catch `ContractViolation` and continue.

## Misapplication and limits

The most common misuse is turning business rules that can legitimately fail into preconditions, then catching the violation to show a user message. That makes exceptions carry normal control flow (see [Exceptions as Control Flow](../exceptions-as-control-flow/)) and blurs the line between bugs and expected outcomes.

Another is side effects inside assertions. If a contract calls something that changes state, disabling contracts changes behavior. Contracts must use pure queries only.

Runtime-checked contracts are only as good as the paths you exercise. They catch violations when they happen, not before. Static verification of contracts exists (tools around Eiffel, Ada SPARK, Dafny) but is rare in mainstream application code.

In languages without native support, contracts are invisible to tools: they do not appear in generated documentation and are not inherited automatically. In TypeScript, a subclass that overrides a method does not inherit the parent's `precondition` calls; you have to structure the code (for example, a public method in the base class that checks the contract and calls a protected abstract hook) to make contracts stick.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Clear division of responsibility between caller and routine | Extra code to write and keep in sync with behavior |
| Bugs surface close to their cause, with blame assigned | Runtime cost, which forces decisions about what to check in production |
| Contracts double as precise, executable documentation | Without language support, contracts are not inherited or extracted by tools |
| Removes redundant defensive checks across layers | Misused for expected failures, it pushes exceptions into normal flow |
| Makes substitutability rules explicit for subclasses and implementations | Only checks the paths you run; it is not a proof |

The central tension is between precision and cost. Every contract you write pins down behavior more exactly and catches more bugs, and every contract is code that must be maintained and, if checked at runtime, executed. Spend contracts where violated assumptions would corrupt data or mislead callers, lean on the type system where it can carry the condition, and leave the trivial code alone.

## Related patterns

- [Liskov Substitution Principle](../liskov-substitution-principle/): the subtyping rule that DbC's subcontracting rule makes concrete.
- [Fail Fast](../fail-fast/): how to respond to a contract violation: stop and report, do not limp on.
- [Introduce Assertion](../introduce-assertion/): the refactoring that adds contract checks to existing code.
- [Command-Query Separation](../command-query-separation/): Meyer's companion principle; pure queries make contracts possible.
- [Robustness Principle](../robustness-principle/): the opposing stance, appropriate at protocol boundaries rather than inside a program.
- [Consumer-Driven Contracts](../consumer-driven-contracts/): a different use of "contract", for testing service APIs between teams.
- [Branded Type](../branded-type/): moves simple preconditions from runtime checks into types.
- [Typestate](../typestate/): encodes preconditions about an object's state in its type.

## References and further reading

- Bertrand Meyer, *Object-Oriented Software Construction*, 2nd edition, Prentice Hall, 1997. The definitive treatment, including the subcontracting rules.
- Bertrand Meyer, "Applying 'Design by Contract'", *IEEE Computer*, 25(10), 1992. <https://doi.org/10.1109/2.161279>
- C. A. R. Hoare, "An Axiomatic Basis for Computer Programming", *Communications of the ACM*, 12(10), 1969. <https://doi.org/10.1145/363235.363259>
- Barbara Liskov and Jeannette Wing, "A Behavioral Notion of Subtyping", *ACM Transactions on Programming Languages and Systems*, 16(6), 1994.
- Richard Mitchell and Jim McKim, *Design by Contract, by Example*, Addison-Wesley, 2002.
- Eiffel documentation, "ET: Design by Contract (tm), Assertions and Exceptions". <https://www.eiffel.org/doc/eiffel/ET-_Design_by_Contract_%28tm%29%2C_Assertions_and_Exceptions>
- TypeScript 3.7 release notes, "Assertion Functions". <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-3-7.html>
- Wikipedia, "Design by contract". <https://en.wikipedia.org/wiki/Design_by_contract>
