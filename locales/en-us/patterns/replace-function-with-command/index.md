---
title: Replace Function with Command
slug: replace-function-with-command
category: refactorings
kind: refactoring
summary: Turn a function into an object with an execute method, so its local variables become fields and the logic can be split, extended, undone, or run later.
aliases:
  - Replace Method with Method Object
  - Method Object
tags:
  - refactoring
  - functions
  - objects
  - decomposition
related:
  - replace-command-with-function
  - command
  - extract-function
  - long-function
  - combine-functions-into-class
  - split-phase
  - replace-temp-with-query
  - closure
---

# Replace Function with Command

## Summary

Replace Function with Command moves a function into a class of its own. The function's parameters become constructor arguments, its body becomes an `execute` method, and its local variables can become fields. Fowler calls such an object a command. The payoff is flexibility a plain function lacks: you can break a tangled body into small methods that share state through fields, override steps in subclasses, add operations such as undo, and create the command in one place and run it in another. In the first edition of *Refactoring* this was Replace Method with Method Object, after Kent Beck's Method Object pattern. Its inverse is [Replace Command with Function](../replace-command-with-function/).

## Motivation

Functions are the right default. They are simple, they compose, and a reader can see everything that goes in and comes out. Fowler is explicit that you should reach for a command only when you need something a function cannot give you. Those needs are real, though:

- **A long function that resists [Extract Function](../extract-function/).** The usual reason a function is hard to split is that its fragments read and write many shared local variables. Each extraction would need five parameters and three return values. In a command, those locals become fields, and every extracted method can read and update them without passing anything. This is Beck's original reason for the Method Object pattern in *Smalltalk Best Practice Patterns*.
- **Complementary operations.** A command can carry an `undo` alongside `execute`, keep the data needed to reverse itself, or report progress. A function has nowhere to keep that.
- **A lifecycle separate from the call.** You can build a command in one place, validate it, put it in a queue, log it, and execute it later or elsewhere. Parameters live in fields until then.
- **Customization through inheritance.** Steps become methods that a subclass can override, which is the shape of the Template Method pattern.
- **Richer configuration.** A command can take optional settings through setters or a builder before it runs, where a function would need an ever-longer list of optional parameters.

### This refactoring versus the Command pattern

The [Command](../command/) design pattern from the Gang of Four book exists to decouple the object that triggers a request from the object that performs it: menu items, undo stacks, job queues, macro recording. Those commands usually share an interface such as `execute(): void` so an invoker can treat them uniformly.

Replace Function with Command borrows the shape but often has a narrower goal. Most of the time you apply it to get fields in place of locals so you can decompose a hard function. There may be only one call site, no invoker, and no undo. The resulting object is sometimes called a method object or function object, to distinguish it from a full Command pattern participant. Once you have the object, growing it into a real Command pattern (adding a shared interface, a queue, or undo) is a small step, but you do not have to take it.

In JavaScript and TypeScript, [closures](../closure/) give you a third option. A function that returns an object of inner functions closing over shared variables can solve the shared-locals problem too. Classes tend to be clearer when there are many steps, and they make the state visible in one list of fields.

## Mechanics

1. **Create an empty class for the function.** Name it after the function or after what it calculates, for example `CommissionCalculation` or `CommissionCalculator`.
2. **Use [Move Function](../move-function/) to move the function into the class.** Keep the original function as a forwarding function until the end, so callers do not need to change yet. Name the method after a convention your team uses for commands: `execute`, `run`, `call`, or something domain-specific such as `calculate`.
3. **Consider making each parameter a field set in the constructor.** Parameters that every step needs belong in the constructor. If the command is meant to be configured and then executed, keep only required data in the constructor.
4. **Run the tests.** Behavior has not changed; only the shape has.
5. **Turn local variables into fields one at a time,** where doing so helps extraction. Then use [Extract Function](../extract-function/) on fragments of `execute`, which can now read and write those fields directly. Run the tests after each extraction.
6. **Decide on the forwarding function.** Keep it if callers should not know about the class, or inline it if they benefit from holding the command.

Turning locals into fields trades explicit data flow for convenience. Do it only for variables that several extracted methods need. A field that only one method uses should stay a local inside that method.

## Example

A sales organization pays commissions monthly. The calculation started small and grew rules over the years: tiered rates, a bonus for new accounts, clawbacks for refunds, and a cap.

```typescript
interface Sale {
  id: string;
  amountCents: number;
  accountIsNew: boolean;
  refundedCents: number;
}

interface CommissionPlan {
  tiers: { upToCents: number; rate: number }[]; // ascending; last tier upToCents = Infinity
  newAccountBonusCents: number;
  capCents: number;
}

export function calculateCommission(sales: Sale[], plan: CommissionPlan): number {
  let netRevenue = 0;
  let newAccounts = 0;
  let clawback = 0;
  for (const sale of sales) {
    netRevenue += sale.amountCents - sale.refundedCents;
    if (sale.accountIsNew && sale.refundedCents === 0) newAccounts++;
    if (sale.refundedCents > 0 && sale.accountIsNew) clawback += plan.newAccountBonusCents / 2;
  }

  let commission = 0;
  let previousCap = 0;
  for (const tier of plan.tiers) {
    if (netRevenue <= previousCap) break;
    const inTier = Math.min(netRevenue, tier.upToCents) - previousCap;
    commission += inTier * tier.rate;
    previousCap = tier.upToCents;
  }

  commission += newAccounts * plan.newAccountBonusCents;
  commission -= clawback;
  commission = Math.max(0, Math.min(commission, plan.capCents));
  return Math.round(commission);
}
```

The payroll team now wants a statement that shows each component (tiered commission, bonus, clawback, and whether the cap applied) so reps can see why they got what they got. Extracting functions for each component is awkward: `netRevenue`, `newAccounts`, and `clawback` are produced by one loop and consumed in several places. Each extracted function would need several of them passed in, and the statement would need all of them returned out.

**Steps 1 to 4: move the function into a class with a forwarding function.**

```typescript
export class CommissionCalculation {
  constructor(
    private readonly sales: readonly Sale[],
    private readonly plan: CommissionPlan,
  ) {}

  execute(): number {
    const { sales, plan } = this;
    let netRevenue = 0;
    let newAccounts = 0;
    let clawback = 0;
    for (const sale of sales) {
      netRevenue += sale.amountCents - sale.refundedCents;
      if (sale.accountIsNew && sale.refundedCents === 0) newAccounts++;
      if (sale.refundedCents > 0 && sale.accountIsNew) clawback += plan.newAccountBonusCents / 2;
    }
    let commission = 0;
    let previousCap = 0;
    for (const tier of plan.tiers) {
      if (netRevenue <= previousCap) break;
      commission += (Math.min(netRevenue, tier.upToCents) - previousCap) * tier.rate;
      previousCap = tier.upToCents;
    }
    commission += newAccounts * plan.newAccountBonusCents - clawback;
    return Math.round(Math.max(0, Math.min(commission, plan.capCents)));
  }
}

export function calculateCommission(sales: Sale[], plan: CommissionPlan): number {
  return new CommissionCalculation(sales, plan).execute();
}
```

**Step 5: turn shared locals into fields, then extract.** The totals become fields computed once; each rule becomes a small method that reads them.

```typescript
export interface CommissionStatement {
  netRevenueCents: number;
  tieredCents: number;
  bonusCents: number;
  clawbackCents: number;
  capped: boolean;
  payoutCents: number;
}

export class CommissionCalculation {
  private netRevenue = 0;
  private newAccounts = 0;
  private clawback = 0;

  constructor(
    private readonly sales: readonly Sale[],
    private readonly plan: CommissionPlan,
  ) {}

  execute(): CommissionStatement {
    this.summarizeSales();
    const tiered = this.tieredCommission();
    const bonus = this.newAccounts * this.plan.newAccountBonusCents;
    const uncapped = tiered + bonus - this.clawback;
    const payout = Math.max(0, Math.min(uncapped, this.plan.capCents));
    return {
      netRevenueCents: this.netRevenue,
      tieredCents: Math.round(tiered),
      bonusCents: bonus,
      clawbackCents: this.clawback,
      capped: uncapped > this.plan.capCents,
      payoutCents: Math.round(payout),
    };
  }

  private summarizeSales(): void {
    for (const sale of this.sales) {
      this.netRevenue += sale.amountCents - sale.refundedCents;
      if (!sale.accountIsNew) continue;
      if (sale.refundedCents === 0) this.newAccounts++;
      else this.clawback += this.plan.newAccountBonusCents / 2;
    }
  }

  protected tieredCommission(): number {
    let commission = 0;
    let floor = 0;
    for (const tier of this.plan.tiers) {
      if (this.netRevenue <= floor) break;
      commission += (Math.min(this.netRevenue, tier.upToCents) - floor) * tier.rate;
      floor = tier.upToCents;
    }
    return commission;
  }
}
```

Usage reads naturally, and the old function stays for callers that only want the number:

```typescript
export function calculateCommission(sales: Sale[], plan: CommissionPlan): number {
  return new CommissionCalculation(sales, plan).execute().payoutCents;
}

const plan: CommissionPlan = {
  tiers: [
    { upToCents: 5_000_000, rate: 0.05 },
    { upToCents: Infinity, rate: 0.08 },
  ],
  newAccountBonusCents: 50_000,
  capCents: 1_500_000,
};

const statement = new CommissionCalculation(marchSales, plan).execute();
console.table(statement);
```

Two details make this version safe. First, `execute` should be called once per instance, because `summarizeSales` accumulates into fields. Many teams enforce that by creating the command and executing it in a single expression, as above, or by guarding with a flag that throws on a second call. Second, `tieredCommission` is `protected`, so a `PartnerCommissionCalculation` subclass can override the tier logic for channel partners while reusing everything else. That kind of variation would have needed a callback parameter or a flag in the function version.

Once the dust settles, check whether you still need the class. If the only gain was the statement, you might now split the work with [Split Phase](../split-phase/) into a pure `summarize(sales)` that returns the totals and a pure `commissionFrom(summary, plan)`, and then apply [Replace Command with Function](../replace-command-with-function/). The command was a useful scaffold for the decomposition; it does not have to be the final design.

## When to use

- **When a long function resists extraction because of shared local variables.** Turning those locals into fields lets you extract freely.
- **When you need operations beyond calling,** such as undo, progress reporting, or describing the action for an audit log.
- **When creation and execution happen at different times or places.** Queued jobs, scheduled tasks, and retryable operations benefit from an object that holds its own parameters.
- **When steps need to vary by subclass.** A command with overridable steps supports variations without flag parameters.
- **When the function has many optional settings.** Configuring a command before executing it can be clearer than a dozen optional parameters.

## When to not use

- **When a function is enough.** Most functions do not need to be objects. A command adds a class, a constructor, mutable fields, and an "execute once" rule. Fowler recommends functions by default and commands only when their extra capability pays for that complexity.
- **When the shared state could be passed as a small record instead.** If the locals that resist extraction are two or three values computed together, extract a function that returns them as an object, or apply [Split Phase](../split-phase/). That keeps data flow explicit.
- **When several functions share data, rather than one function sharing locals.** That is [Combine Functions into Class](../combine-functions-into-class/): a class grouping related operations on common data, rather than one operation turned into an object.
- **When you want concurrency safety and the command would be shared.** A command that stores intermediate results in fields is not safe to execute twice or concurrently. Create a fresh instance per execution.
- **When the language offers a lighter tool you already use.** In functional TypeScript code, a closure or a small module of pure functions may express the same decomposition with less ceremony.

## Inverse refactoring

[Replace Command with Function](../replace-command-with-function/) is the inverse. Apply it when a command's extra capabilities are no longer used: it has one caller, executes immediately, has no undo, and is not subclassed. Collapsing it back into a function removes the class, the fields, and the "call execute exactly once" rule. Many command classes end their lives this way after the decomposition they enabled has been simplified further.

## Related patterns

- [Replace Command with Function](../replace-command-with-function/): the inverse; collapse a command that no longer needs to be an object.
- [Command](../command/): the design pattern that this refactoring produces the raw material for; add a shared interface, an invoker, and undo to get there.
- [Extract Function](../extract-function/): the refactoring this one most often enables, once locals have become fields.
- [Long Function](../long-function/): the code smell that usually prompts the change.
- [Combine Functions into Class](../combine-functions-into-class/): groups several functions around shared data; this refactoring turns one function into an object.
- [Split Phase](../split-phase/): an alternative that keeps data flow explicit by passing an intermediate data structure between phases.
- [Replace Temp with Query](../replace-temp-with-query/): turns temporary variables into methods, which works especially well inside a command.
- [Closure](../closure/): the functional way to share state among inner functions without a class.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 11, "Refactoring APIs", presents Replace Function with Command and its inverse, Replace Command with Function. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Replace Function with Command", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/replaceFunctionWithCommand.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original Replace Method with Method Object.
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997. The Method Object pattern, the source of this refactoring.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The Command and Template Method patterns.
- Alexander Shvets, "Replace Method with Method Object", Refactoring.Guru. <https://refactoring.guru/replace-method-with-method-object>
- Wikipedia, "Command pattern". <https://en.wikipedia.org/wiki/Command_pattern>
- Wikipedia, "Function object". <https://en.wikipedia.org/wiki/Function_object>
