---
title: Replace Parameter with Query
slug: replace-parameter-with-query
category: refactorings
kind: refactoring
summary: When a function can work out a parameter's value for itself, remove the parameter and have the function compute or look up the value.
aliases:
  - Replace Parameter with Method
tags:
  - refactoring
  - parameters
  - functions
related:
  - replace-query-with-parameter
  - long-parameter-list
  - preserve-whole-object
  - replace-temp-with-query
  - change-function-declaration
  - remove-flag-argument
  - extract-function
---

# Replace Parameter with Query

## Summary

Replace Parameter with Query removes a parameter whose value the function could determine on its own, from another parameter or from state it can already reach, and replaces it with a call to a query (a function that computes the value without side effects). The caller no longer has to work out and pass something the callee could find for itself. In the first edition of Martin Fowler's *Refactoring* it was called Replace Parameter with Method. Its exact inverse is [Replace Query with Parameter](../replace-query-with-parameter/), and knowing when to go which way is most of the skill.

## Motivation

A parameter list is a statement about what a function needs from its caller. Every parameter is a small job you hand to every caller: find this value, compute it correctly, pass it in the right position. When the function could do that job itself, the parameter is duplication. The caller and the callee both "know" how to derive the value, and they can drift apart.

Typical signs:

- **The caller derives the argument from another argument.** `price(order, tierFor(order))`: the function receives the order, so it can call `tierFor` itself.
- **The caller passes a field of the object the method is on.** `this.feeFor(this.plan)` inside a class, where `feeFor` could read `this.plan` directly.
- **Every caller computes the argument the same way.** If all five call sites write `isWeekend(date)` before calling `rateFor(date, isWeekend(date))`, the second argument is a [Duplicated Code](../duplicated-code/) fragment spread across callers.
- **Callers can pass inconsistent values.** If `nights` and `checkIn`/`checkOut` are both parameters, a caller can pass `nights = 3` for a two-night stay. Removing the derivable parameter makes that bug impossible.

The result is a shorter signature (fewer [Long Parameter Lists](../long-parameter-list/)), a single place that defines how the value is computed, and callers that are simpler to write and harder to get wrong. Fowler puts the principle plainly: if a call passes a value that the function could just as easily determine for itself, that is a form of duplication, and you should remove it.

The responsibility moves from caller to callee. That is usually right when the value is a fact about something the function already has. It is wrong when the value is a decision the caller should make, or when computing it would force the function to reach for something it should not depend on.

There is one important constraint. The query you replace the parameter with should be [referentially transparent](https://en.wikipedia.org/wiki/Referential_transparency): given the same inputs, it returns the same result, and calling it has no [side effects](https://en.wikipedia.org/wiki/Side_effect_(computer_science)). Replacing a parameter with a call to `new Date()`, a global configuration object, or a mutable singleton changes the function from "computes a result from its inputs" to "computes a result from its inputs and whatever the world looks like right now". That makes it harder to test and to reason about. That is the moment to stop, and often the moment to apply the inverse.

## Mechanics

1. **If necessary, use [Extract Function](../extract-function/) on the calculation of the parameter.** You want a named query that computes the value from what the callee has, for example `seasonFor(checkIn)` or `this.basePrice`. If the computation is already a function or a field, skip this step.
2. **Replace references to the parameter in the function body with calls to the query.** Run the tests after this step. At this point the parameter is still declared and still passed, but the body ignores it.
3. **Remove the parameter** with [Change Function Declaration](../change-function-declaration/). Update every caller to stop passing it. Run the tests again.

In TypeScript with `strict` mode, step 3 is safe and mechanical: every call site with an extra argument becomes a compile error, so you cannot miss one. In plain JavaScript an extra argument is silently ignored, so you can remove callers' arguments at leisure, but you also get no help finding them.

If callers do not all compute the argument the same way, step 2 changes behavior for some of them. Check every call site before you start. A caller that passes a different value on purpose is a sign the parameter is a real input, not a derived one.

## Example

A booking system for a small hotel chain prices a reservation. The nightly rate depends on the season, which is determined by the check-in date.

```typescript
type Season = "low" | "shoulder" | "high";

const NIGHTLY_RATE_CENTS: Record<Season, number> = {
  low: 9_500,
  shoulder: 12_000,
  high: 16_500,
};

export function seasonFor(date: Date): Season {
  const month = date.getUTCMonth(); // 0-based
  if (month >= 5 && month <= 7) return "high";
  if (month === 3 || month === 4 || month === 8) return "shoulder";
  return "low";
}

export class Reservation {
  constructor(
    readonly guestId: string,
    readonly checkIn: Date,
    readonly checkOut: Date,
    readonly roomCount: number,
  ) {}

  get nights(): number {
    const ms = this.checkOut.getTime() - this.checkIn.getTime();
    return Math.round(ms / 86_400_000);
  }

  totalCents(): number {
    return this.priceFor(this.nights, seasonFor(this.checkIn));
  }

  priceFor(nights: number, season: Season): number {
    const base = NIGHTLY_RATE_CENTS[season] * nights * this.roomCount;
    const longStayDiscount = nights >= 7 ? 0.1 : 0;
    return Math.round(base * (1 - longStayDiscount));
  }
}
```

`priceFor` takes two parameters, and both are things the reservation already knows. The caller is the reservation itself, passing its own data back to itself. A second caller has crept in elsewhere, in the cancellation flow, and it passes the season it read from a stale cache:

```typescript
// cancellation fee preview, elsewhere in the codebase
const fee = reservation.priceFor(reservation.nights, cachedSeason) * 0.2;
```

That second call can disagree with the first. If `cachedSeason` is wrong, the cancellation fee is computed from a different rate than the booking. This is the inconsistency risk that derivable parameters create.

**Step 1: the queries exist.** `this.nights` is already a getter, and `seasonFor` is already a function. Add a getter for the season so the class reads naturally.

```typescript
get season(): Season {
  return seasonFor(this.checkIn);
}
```

**Step 2: use the queries inside the body.** The parameters are still declared, but ignored.

```typescript
priceFor(_nights: number, _season: Season): number {
  const base = NIGHTLY_RATE_CENTS[this.season] * this.nights * this.roomCount;
  const longStayDiscount = this.nights >= 7 ? 0.1 : 0;
  return Math.round(base * (1 - longStayDiscount));
}
```

Run the tests. If the cancellation test now fails, you have found a caller that was passing a different value. Decide whether that was a bug (here it was) or an intended input (then stop and keep the parameter).

**Step 3: remove the parameters** and rename the method, since it no longer prices "for" anything.

```typescript
export class Reservation {
  constructor(
    readonly guestId: string,
    readonly checkIn: Date,
    readonly checkOut: Date,
    readonly roomCount: number,
  ) {}

  get nights(): number {
    const ms = this.checkOut.getTime() - this.checkIn.getTime();
    return Math.round(ms / 86_400_000);
  }

  get season(): Season {
    return seasonFor(this.checkIn);
  }

  totalCents(): number {
    const base = NIGHTLY_RATE_CENTS[this.season] * this.nights * this.roomCount;
    const longStayDiscount = this.nights >= 7 ? 0.1 : 0;
    return Math.round(base * (1 - longStayDiscount));
  }
}

const reservation = new Reservation(
  "guest-381",
  new Date("2026-07-02T15:00:00Z"),
  new Date("2026-07-09T11:00:00Z"),
  1,
);
const fee = Math.round(reservation.totalCents() * 0.2);
console.log(reservation.season, reservation.nights, fee);
```

The cancellation flow and the booking flow now share one definition of the price. The stale cache is gone from this calculation, and nobody can pass a season that contradicts the check-in date. Both queries are pure: they depend only on the reservation's immutable fields, so removing the parameters did not make the method harder to test.

Compare that with a tempting but wrong variation: replacing `season` with a lookup in a global `currentPricingSeason` variable maintained by an admin screen. That would also remove the parameter, but it would make the price depend on mutable [Global Data](../global-data/). The parameter was better than that query.

## When to use

- **When the callee can derive the value from its other parameters.** If the argument is always `f(otherArgument)`, let the function call `f` itself.
- **When the value is state of the object the method belongs to.** A method that receives `this.something` as an argument is asking its caller to do its job.
- **When callers could pass inconsistent values.** Removing a derivable parameter removes a whole class of bugs where the argument contradicts the rest of the input.
- **When every caller computes the argument the same way.** That repeated computation is duplication; centralize it in the callee.
- **After [Preserve Whole Object](../preserve-whole-object/).** Once a function receives an object, parameters that were derived from that object can often be replaced with queries on it.

## When to not use

- **When the query would add an unwanted dependency.** If computing the value means the function must import a repository, a service, or a module it should not know about, keep the parameter. Parameters are how you keep a function decoupled.
- **When the query is not referentially transparent.** Reading the clock, a random number generator, a global setting, or a mutable singleton inside the function makes it nondeterministic. Keep those as parameters, or apply [Replace Query with Parameter](../replace-query-with-parameter/) if they have already crept in.
- **When callers legitimately pass different values.** A "what-if" preview that prices a reservation in a different season, or a test that wants to force a value, is using the parameter as a real input. It is not derived; it is chosen.
- **When the computation is expensive and the caller already has the result.** If the caller computed the value once and passes it into a loop of a thousand calls, recomputing it in each call can matter. Measure first; memoization inside the query is often a better fix than keeping the parameter.
- **When the parameter selects behavior.** A Boolean or enum that switches modes is a different problem; see [Remove Flag Argument](../remove-flag-argument/).

## Inverse refactoring

[Replace Query with Parameter](../replace-query-with-parameter/) is the exact inverse. The two express a trade-off about who is responsible for supplying a value. Replace Parameter with Query simplifies callers and removes duplication. Replace Query with Parameter removes unwanted dependencies from the callee and makes it pure. The same function can move one way and then the other as a design evolves: a function that queries a configuration object might later take that value as a parameter so it can be tested, while a parameter that turned out to be always derivable might be removed. Choose based on which dependency you would rather live with.

## Related patterns

- [Replace Query with Parameter](../replace-query-with-parameter/): the inverse; push a value back to the caller to make the function pure or decoupled.
- [Replace Temp with Query](../replace-temp-with-query/): the same idea one level down, replacing a local variable with a query function.
- [Preserve Whole Object](../preserve-whole-object/): pass the source object, then derive values from it inside the function.
- [Long Parameter List](../long-parameter-list/): the code smell this refactoring helps reduce.
- [Change Function Declaration](../change-function-declaration/): the mechanics for removing the parameter and updating callers.
- [Extract Function](../extract-function/): used to create the query when the derivation is inline at the call sites.
- [Remove Flag Argument](../remove-flag-argument/): the right tool when the parameter controls behavior rather than carrying derivable data.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 11, "Refactoring APIs", presents Replace Parameter with Query alongside its inverse. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Replace Parameter with Query", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/replaceParameterWithQuery.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original entry, named Replace Parameter with Method.
- Alexander Shvets, "Replace Parameter with Method Call", Refactoring.Guru. <https://refactoring.guru/replace-parameter-with-method-call>
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004. Chapter 7 on high-quality routines and their parameters.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, chapter 3, "Functions", on keeping argument counts low.
- Wikipedia, "Referential transparency". <https://en.wikipedia.org/wiki/Referential_transparency>
