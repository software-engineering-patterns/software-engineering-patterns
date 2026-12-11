---
title: Replace Temp with Query
slug: replace-temp-with-query
category: refactorings
kind: refactoring
summary: Turn a local variable that holds the result of a calculation into a function (usually a method or getter) that computes it, so other code can use the calculation and long functions become easier to split.
aliases: []
tags:
  - refactoring
  - functions
  - local-variables
  - decomposition
related:
  - extract-function
  - extract-variable
  - inline-variable
  - replace-derived-variable-with-query
  - split-variable
  - long-function
  - command-query-separation
  - replace-function-with-command
---

# Replace Temp with Query

## Summary

Replace Temp with Query takes a temporary local variable that captures the result of an expression, moves that expression into a function, and replaces every use of the variable with a call to the function. The function is a query: it returns a value and has no side effects. The refactoring exists mainly to make other refactorings possible, especially [Extract Function](../extract-function/), because local variables are the thing that makes a long function hard to break apart. It works best inside a class, where the query can read the object's fields instead of taking parameters.

## Motivation

Temporary variables feel harmless, and many are. A `const basePrice = this.quantity * this.itemPrice` at the top of a method names an idea and avoids repeating the arithmetic. The problem shows up when you try to split the method.

Every local variable that a fragment reads becomes a parameter when you extract that fragment, and every local the fragment writes becomes a return value. A forty-line method with six temps can turn each extraction into a function with five parameters, which is often worse than what you started with. Fowler's observation in *Refactoring* is that temps are the main reason long methods resist decomposition, and that turning them into queries removes that resistance. Once `basePrice` is a method on the object, any extracted fragment can call `this.basePrice` itself; nothing needs to be passed around.

There is a second benefit: reuse. A temp is visible only inside the function that declared it. If the same calculation is needed in three methods of the class, each one recomputes it inline, often with small differences. A query method is a single definition that every method in the class can use, and if the rule changes there is one place to change it.

A third, subtler benefit is clarity of data flow. A variable declared with `let` and assigned in several places forces the reader to track its value through the function. A query has no history: it always means the same thing. Replacing temps with queries pushes code toward the style of [referential transparency](https://en.wikipedia.org/wiki/Referential_transparency), where an expression can be replaced with its value without changing behavior.

This refactoring has limits that you must respect:

- **The variable must be calculated once and never reassigned.** If a temp is assigned in several places, it is really several variables sharing a name; apply [Split Variable](../split-variable/) first.
- **The calculation must give the same answer every time it is called** within the context where you use it. A temp that snapshots `Date.now()`, a random number, or the current state of a mutable collection before a loop modifies it cannot simply become a query, because calling it later would give a different result.
- **The query must be free of side effects.** That is [Command-Query Separation](../command-query-separation/) in action. If the expression changes state, separate the change first with [Separate Query from Modifier](../separate-query-from-modifier/).

The usual objection is performance: now the calculation runs every time the query is called instead of once. In nearly all business code this does not matter, and Fowler is explicit that you should refactor for clarity first and profile later. If the profiler later shows a query is hot, you can cache it, and that is much easier in a well-factored class than in a tangled method.

## Mechanics

1. **Check that the variable is determined before it is used, and that the code computing it returns the same value each time.** Look for reassignments, reads of mutable state that changes between the assignment and the uses, and calls with side effects.
2. **If the variable is not already read-only, make it so** (`const` in TypeScript), and compile. The compiler will tell you about any hidden reassignment.
3. **Test.**
4. **Extract the assignment's right-hand side into a function.** If you are in a class, make it a method or a getter so it can read fields. Use [Extract Function](../extract-function/), and if the expression reads other temps, either pass them as parameters or replace those temps with queries first, working from the innermost dependency outward.
5. **Test.**
6. **Use [Inline Variable](../inline-variable/) to remove the temp**, replacing each read of the variable with a call to the new function.
7. **Test, then commit.**

Repeat for each temp you want to remove. The order matters: start with temps that depend on nothing but fields and parameters, then move to temps that depend on those.

## Example

A coworking space bills members for meeting-room bookings. The pricing method on the booking has grown several temps.

```typescript
type MembershipTier = "basic" | "pro" | "enterprise";

interface Room {
  name: string;
  hourlyRateCents: number;
  seats: number;
}

export class Booking {
  constructor(
    readonly room: Room,
    readonly start: Date,
    readonly end: Date,
    readonly tier: MembershipTier,
  ) {}

  priceCents(): number {
    const hours = (this.end.getTime() - this.start.getTime()) / 3_600_000;
    const basePrice = Math.round(hours * this.room.hourlyRateCents);
    let discountRate: number;
    if (this.tier === "enterprise") discountRate = 0.25;
    else if (this.tier === "pro") discountRate = 0.1;
    else discountRate = 0;
    const discount = Math.round(basePrice * discountRate);
    const peakSurcharge = this.start.getHours() >= 9 && this.start.getHours() < 17
      ? Math.round(basePrice * 0.15)
      : 0;
    return basePrice - discount + peakSurcharge;
  }
}
```

Meanwhile, the invoice module needs the billable hours and the discount to show on the line item, so it has copied the same arithmetic. That duplication is the trigger.

**Step 1: hours.** It depends only on fields, is assigned once, and is already `const`. Extract it into a getter and inline the temp.

```typescript
  get hours(): number {
    return (this.end.getTime() - this.start.getTime()) / 3_600_000;
  }
```

**Step 2: basePrice.** Now it depends only on `this.hours` and a field.

```typescript
  get basePriceCents(): number {
    return Math.round(this.hours * this.room.hourlyRateCents);
  }
```

**Step 3: discountRate.** This one is a `let` assigned in three branches, which looks like a disqualification. It is not: the branches are mutually exclusive, so the variable gets exactly one value. Step 2 of the mechanics, making it `const`, forces you to rewrite it as a single expression, which you would want anyway.

```typescript
  get discountRate(): number {
    switch (this.tier) {
      case "enterprise":
        return 0.25;
      case "pro":
        return 0.1;
      case "basic":
        return 0;
    }
  }
```

Because `tier` is a union type, TypeScript's exhaustiveness checking accepts this `switch` without a default case, and it will fail to compile if a new tier is added without a rate.

**Step 4: discount and peak surcharge.**

```typescript
  get discountCents(): number {
    return Math.round(this.basePriceCents * this.discountRate);
  }

  get isPeak(): boolean {
    const hour = this.start.getHours();
    return hour >= 9 && hour < 17;
  }

  get peakSurchargeCents(): number {
    return this.isPeak ? Math.round(this.basePriceCents * 0.15) : 0;
  }
```

The `hour` temp inside `isPeak` stays. It is local to a tiny function, used twice, and never gets in the way of an extraction. Replace Temp with Query is a tool for unblocking decomposition, not a rule that all locals are bad.

**After.** The pricing method is one line, and the invoice module uses the same queries instead of its own copy.

```typescript
  priceCents(): number {
    return this.basePriceCents - this.discountCents + this.peakSurchargeCents;
  }

// invoice.ts
export function invoiceLine(b: Booking): string {
  const money = (cents: number) => (cents / 100).toFixed(2);
  return [
    `${b.room.name}, ${b.hours.toFixed(1)} h`,
    `base ${money(b.basePriceCents)}`,
    b.discountCents > 0 ? `member discount -${money(b.discountCents)}` : "",
    b.peakSurchargeCents > 0 ? `peak +${money(b.peakSurchargeCents)}` : "",
    `total ${money(b.priceCents())}`,
  ].filter(Boolean).join(" | ");
}

const booking = new Booking(
  { name: "Harbor Room", hourlyRateCents: 4_000, seats: 8 },
  new Date(2026, 4, 12, 10, 0),
  new Date(2026, 4, 12, 12, 30),
  "pro",
);
console.log(invoiceLine(booking));
// Harbor Room, 2.5 h | base 100.00 | member discount -10.00 | peak +15.00 | total 105.00
```

`basePriceCents` is now computed several times per invoice line. That is a handful of multiplications. If it ever mattered, you could compute the values once in the constructor, because every field is `readonly` and the booking never changes; the queries make that change local to one class.

## When to use

- **When a temp stands between you and an extraction.** If extracting a fragment would require passing a temp as a parameter, turning the temp into a query lets the extracted function call it instead.
- **When the same calculation appears in several methods of a class**, each with its own local copy. One query replaces all of them.
- **When other classes need the intermediate value.** A public getter exposes `discountCents` cleanly, where previously callers had to duplicate the logic or the method had to return a tuple.
- **When the temp is an immutable derivation of the object's state.** Fields that never change after construction are ideal inputs for queries.
- **When you are preparing to move logic.** A query method can be moved to another class with [Move Function](../move-function/); a temp in the middle of a method cannot.

## When to not use

- **When the variable is a snapshot.** If the temp captures state that changes later in the function, such as a balance before a withdrawal or `Date.now()` at the start of a request, the temp is deliberately freezing a moment. A query would return the new value and change behavior.
- **When the computation is expensive and called repeatedly in a loop.** A query that hits a database, the network, or scans a large collection should not be called a thousand times where a temp evaluated it once. Keep the temp, or cache the result explicitly.
- **When the calculation has side effects.** A temp holding the result of `queue.pop()` or `counter.next()` cannot become a query without calling the side effect again.
- **When the function is already small.** In a ten-line function with one temp, the temp is the clearer choice. [Extract Variable](../extract-variable/) exists precisely to add helpful temps.
- **Outside a class, when the query would need many parameters.** In plain functions, a query cannot read fields, so every input becomes a parameter. If the replacement needs four arguments, the gain is small; consider [Combine Functions into Class](../combine-functions-into-class/) or [Replace Function with Command](../replace-function-with-command/) to get an object whose fields the queries can read.

## Inverse refactoring

Fowler's catalog has no direct inverse. The closest moves in the other direction are [Extract Variable](../extract-variable/), which introduces a named temp for an expression, and [Inline Function](../inline-function/), which folds a query back into its caller. Together they undo this refactoring when a query turns out not to be worth its own name.

## Related patterns

- [Extract Function](../extract-function/): the refactoring this one usually unblocks, and the mechanism it uses in step 4.
- [Inline Variable](../inline-variable/): the final step, removing the temp once the query exists.
- [Extract Variable](../extract-variable/): the opposite direction, naming an expression locally when a query would be overkill.
- [Replace Derived Variable with Query](../replace-derived-variable-with-query/): the same idea applied to fields rather than locals, removing mutable state that duplicates a calculation.
- [Split Variable](../split-variable/): the prerequisite when one temp is assigned for more than one purpose.
- [Long Function](../long-function/): the code smell this refactoring helps cure.
- [Command-Query Separation](../command-query-separation/): the principle that makes queries safe to call as often as you like.
- [Replace Function with Command](../replace-function-with-command/): turns a function's locals into fields when there is no class for queries to live in.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 7, "Encapsulation", presents Replace Temp with Query and its mechanics. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Replace Temp with Query", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/replaceTempWithQuery.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original entry, listed in the "Composing Methods" chapter.
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997. The Composed Method and Explaining Temporary Variable patterns frame when temps help and when they get in the way.
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007. Discussion of local variables, fields, and the trade-off between computing and storing values.
- Bertrand Meyer, *Object-Oriented Software Construction*, 2nd edition, Prentice Hall, 1997. The source of the command-query separation principle that keeps queries side-effect free.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Compose Method builds on removing temps that block extraction.
- Wikipedia, "Referential transparency". <https://en.wikipedia.org/wiki/Referential_transparency>
- Wikipedia, "Code refactoring". <https://en.wikipedia.org/wiki/Code_refactoring>
