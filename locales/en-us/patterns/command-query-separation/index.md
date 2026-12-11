---
title: Command-Query Separation
slug: command-query-separation
category: principles
kind: principle
summary: Every method should either change state and return nothing, or return a value and change nothing, never both.
aliases:
  - CQS
tags:
  - object-oriented-design
  - api-design
  - side-effects
  - design-by-contract
related:
  - separate-query-from-modifier
  - command-query-responsibility-segregation
  - design-by-contract
  - tell-dont-ask
  - pure-function
  - principle-of-least-astonishment
  - idempotency-key
---

# Command-Query Separation

## Summary

Command-Query Separation (CQS) divides every method into one of two kinds. A command changes the state of the system and returns nothing. A query returns information and has no observable [side effects](https://en.wikipedia.org/wiki/Side_effect_(computer_science)). When an API keeps the two apart, you can call any query as often as you like, in any order, from a debugger or an assertion, without worrying that you changed something by looking at it.

## Statement

Bertrand Meyer's formulation is that functions should not produce abstract side effects. The short version, often quoted from his work and widely repeated, is that asking a question should not change the answer.

In practice:

- **Queries** return a value and leave observable state unchanged.
- **Commands** change state and return no value (`void` in TypeScript).
- A method that does both is a "modifier with a result" and should normally be split.

## Origin

Meyer introduced CQS in *Object-Oriented Software Construction* (first edition 1988, second edition 1997) as part of the design of the Eiffel language and its method. It is closely tied to his [Design by Contract](../design-by-contract/): preconditions, postconditions, and class invariants are written as boolean expressions that call queries. If a query could change state, then evaluating a contract could change the behavior of the program being checked, and turning contract checking on or off would change results. Side-effect-free queries make contracts safe to evaluate.

Meyer was careful about the word "abstract". A query may change concrete internal state, for example by caching a computed value or by recording an access count, as long as no client can observe the difference through the class's public interface. What matters is the abstract state, the state a client can reason about.

The idea spread well beyond Eiffel. Martin Fowler's short 2005 bliki entry introduced it to many developers and noted the classic exception, the stack `pop` operation. His refactoring catalog contains [Separate Query from Modifier](../separate-query-from-modifier/), the mechanical way to apply CQS to existing code.

## Explanation

The value of CQS comes from what queries let you assume.

**Queries are safe to repeat.** If `cart.total()` is a true query, calling it twice gives the same answer, and calling it zero times changes nothing. You can call it in a log line, a template, an assertion, or a debugger watch window. A method like `iterator.next()` breaks this: adding a log line that calls it changes the program.

**Queries can be reordered and cached.** Code that only reads can be rearranged freely, memoized, or moved off a hot path. Code that mixes reads with writes cannot, because the order of side effects matters.

**Commands are visible.** When state changes only through methods that return `void`, every state change in the code is a statement standing on its own line. You cannot hide a mutation inside an `if` condition or a string interpolation.

**Reasoning becomes local.** Reading `if (account.canWithdraw(amount)) account.withdraw(amount)`, you know the first call did not move money. That certainty is what lets you read code quickly.

CQS is a method-level principle. It is easy to confuse with [Command Query Responsibility Segregation](../command-query-responsibility-segregation/) (CQRS), which Greg Young derived from it. CQRS is an architectural pattern that uses separate models, and often separate data stores, for writes and reads. CQS asks you to split methods; CQRS asks you to split models. You can follow CQS faithfully without ever adopting CQRS.

## Example

A loyalty program awards points on purchases and lets customers redeem them. Here is a version that mixes commands and queries.

```typescript
class LoyaltyAccount {
  private points = 0;
  private history: { at: Date; delta: number; reason: string }[] = [];

  // Looks like a query, but it also expires old points as a side effect.
  getBalance(now = new Date()): number {
    this.expireOlderThan(new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000));
    return this.points;
  }

  // Changes state AND returns a value that callers use as a condition.
  redeem(amount: number): boolean {
    if (amount > this.points) return false;
    this.points -= amount;
    this.history.push({ at: new Date(), delta: -amount, reason: "redeem" });
    return true;
  }

  private expireOlderThan(cutoff: Date): void {
    /* removes old entries and reduces points */
  }
}
```

Two bugs are waiting here. A support dashboard that calls `getBalance()` to show a number silently expires points, so whether a customer loses points depends on whether someone looked. And a caller can write `if (account.redeem(500) || account.redeem(250))`, burying a mutation in a condition where reviewers skim past it.

The CQS version splits each mixed method.

```typescript
interface LedgerEntry {
  readonly at: Date;
  readonly delta: number;
  readonly reason: "purchase" | "redeem" | "expiry";
}

class InsufficientPointsError extends Error {
  constructor(readonly requested: number, readonly available: number) {
    super(`Cannot redeem ${requested} points; ${available} available`);
    this.name = "InsufficientPointsError";
  }
}

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

class LoyaltyAccount {
  #entries: LedgerEntry[] = [];

  // Queries: return values, change nothing.
  balance(): number {
    return this.#entries.reduce((sum, e) => sum + e.delta, 0);
  }

  canRedeem(amount: number): boolean {
    return amount > 0 && amount <= this.balance();
  }

  // Redemptions and earlier expiries consume the oldest points first.
  expiringBefore(cutoff: Date): number {
    let earnedBeforeCutoff = 0;
    let alreadySpent = 0;
    for (const e of this.#entries) {
      if (e.delta > 0 && e.at < cutoff) earnedBeforeCutoff += e.delta;
      if (e.delta < 0) alreadySpent -= e.delta;
    }
    return Math.max(0, Math.min(earnedBeforeCutoff - alreadySpent, this.balance()));
  }

  entries(): readonly LedgerEntry[] {
    return [...this.#entries];
  }

  // Commands: change state, return nothing.
  earn(points: number, at: Date): void {
    if (!Number.isInteger(points) || points <= 0) throw new RangeError("points must be a positive integer");
    this.#entries.push({ at, delta: points, reason: "purchase" });
  }

  redeem(amount: number, at: Date): void {
    if (!this.canRedeem(amount)) throw new InsufficientPointsError(amount, this.balance());
    this.#entries.push({ at, delta: -amount, reason: "redeem" });
  }

  expire(now: Date): void {
    const amount = this.expiringBefore(new Date(now.getTime() - ONE_YEAR_MS));
    if (amount > 0) this.#entries.push({ at: now, delta: -amount, reason: "expiry" });
  }
}

// Usage: a nightly job expires points; the dashboard only reads.
const account = new LoyaltyAccount();
account.earn(800, new Date("2025-03-01"));
account.earn(300, new Date("2026-11-20"));

const today = new Date("2026-12-11");
account.expire(today);           // command, run by the scheduler; running it twice is harmless
console.log(account.balance());  // query: 300, and safe to call again

if (account.canRedeem(250)) {
  account.redeem(250, today);    // command, on its own line
}
```

Expiry is now an explicit command run by a scheduled job, so looking at the balance never changes it. Redemption failure is signaled by an exception carrying the details, and the `canRedeem` query lets callers check first. The ledger also became append-only, which makes the history auditable.

## When to use

- Designing the public interface of a domain object, service, or library.
- Any query that might be called from logs, templates, assertions, contracts, or a debugger.
- Code you want to test easily: queries can be asserted on without setting up mocks for side effects.
- APIs where callers may retry or cache reads, such as HTTP `GET` handlers, which the HTTP specification defines as safe methods.
- Codebases where reviewers need to spot every state change quickly.

## When to not use

- Atomic operations on shared state, where checking and acting must happen together: `compareAndSet`, `Map.prototype.delete` returning whether a key existed, `queue.poll()`, or `INSERT ... RETURNING id`. Splitting them reintroduces race conditions.
- Commands that create something and must return its generated identifier, when the identifier cannot reasonably be chosen by the caller.
- Fluent builders and [Fluent Interfaces](../fluent-interface/) that return `this` for chaining; they deliberately trade CQS for readability.
- Stack and iterator operations like `pop` and `next`, where the combined form is the expected, idiomatic interface.
- Remote calls where a round trip for the command and another for the query would double latency.

## Applying the principle

1. **Name by kind.** Queries get noun or question names (`balance`, `isOverdue`, `canRedeem`). Commands get verbs (`redeem`, `expire`, `ship`).
2. **Make commands return `void` by default.** If a command needs to report failure, throw an exception or, in codebases that avoid exceptions, return a result type and document it as the command's outcome.
3. **Hunt for hidden writes in queries.** Lazy cleanup, auto-expiry, counters, and "touch" timestamps inside getters are the usual suspects. Move them into explicit commands.
4. **Split mixed methods** with [Separate Query from Modifier](../separate-query-from-modifier/): create the query, make the original call it, then change callers to use the query plus the command.
5. **Let callers choose identifiers** where you can. If the client generates an order ID or an [Idempotency Key](../idempotency-key/), the create command no longer needs to return anything, and retries become safe.

## Misapplication and limits

CQS concerns observable state. A query that fills a cache, writes a debug log, or records a metric does not violate it, because callers cannot see the difference. Treating every internal write as a violation leads to awkward code with no benefit.

The opposite mistake is splitting operations that must be atomic. "Check then act" across two calls is a classic [race condition](https://en.wikipedia.org/wiki/Race_condition) once more than one thread or process shares the object. In the example, a single-threaded in-memory account is fine; a database-backed account would put the check and the write in one transaction, or use a conditional update.

Concurrency also changes what "query" means. Under concurrent updates, two calls to `balance()` may legitimately return different values. CQS guarantees that your query did not cause the difference, not that nothing else did.

Finally, strict CQS sits uneasily with [Tell, Don't Ask](../tell-dont-ask/), which encourages commands that return an outcome. Returning a description of what a command did, rather than unrelated state, is a pragmatic middle ground.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Queries are safe to call anywhere, repeat, and cache | Some operations are naturally atomic and must combine both |
| State changes are explicit and easy to find in review | Can force two calls (check, then act) where one would do |
| Contracts and assertions can call queries safely | Commands need another channel (exceptions, results) to report failure |
| Simplifies testing and reasoning about code | Creating entities often needs a returned identifier |
| Encourages clear naming of methods by intent | Fluent and iterator-style APIs deliberately break it |

The central tension is between predictability and atomicity. CQS makes code predictable by guaranteeing that reading never writes, but some writes only make sense combined with a read in one indivisible step. Follow CQS as the default and treat each exception as a deliberate, documented decision: name it clearly (`pop`, `takeNext`, `insertReturningId`) so callers know they are holding a command.

## Related patterns

- [Separate Query from Modifier](../separate-query-from-modifier/): the refactoring that applies CQS to an existing method.
- [Command Query Responsibility Segregation](../command-query-responsibility-segregation/): the architectural pattern derived from CQS, splitting whole models rather than methods.
- [Design by Contract](../design-by-contract/): Meyer's method, which relies on side-effect-free queries in assertions.
- [Tell, Don't Ask](../tell-dont-ask/): moves decisions into objects; complementary, with a small tension over command return values.
- [Pure Function](../pure-function/): the functional-programming version of a query, with no side effects at all.
- [Principle of Least Astonishment](../principle-of-least-astonishment/): a getter that changes state is one of the most surprising things an API can do.
- [Idempotency Key](../idempotency-key/): lets callers supply identifiers so create commands need not return them.

## References and further reading

- Bertrand Meyer, *Object-Oriented Software Construction*, 2nd edition, Prentice Hall, 1997.
- Martin Fowler, "CommandQuerySeparation", martinfowler.com, 2005. <https://martinfowler.com/bliki/CommandQuerySeparation.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. See "Separate Query from Modifier".
- Wikipedia, "Command-query separation". <https://en.wikipedia.org/wiki/Command%E2%80%93query_separation>
- Greg Young, "CQRS Documents", 2010.
- Martin Fowler, "CQRS", martinfowler.com, 2011. <https://martinfowler.com/bliki/CQRS.html>
- R. Fielding, M. Nottingham, and J. Reschke (editors), RFC 9110, "HTTP Semantics", 2022, section 9.2.1, "Safe Methods". <https://www.rfc-editor.org/rfc/rfc9110>
- Eiffel Software, "Eiffel documentation". <https://www.eiffel.org/documentation>
