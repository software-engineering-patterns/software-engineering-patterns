---
title: Replace Query with Parameter
slug: replace-query-with-parameter
category: refactorings
kind: refactoring
summary: When a function reaches out to read a value from a global, the clock, or another object it should not depend on, make that value a parameter and let the caller supply it.
aliases: []
tags:
  - refactoring
  - parameters
  - testability
  - purity
related:
  - replace-parameter-with-query
  - pure-function
  - global-data
  - dependency-injection
  - functional-core-imperative-shell
  - change-function-declaration
  - extract-function
  - mutable-data
---

# Replace Query with Parameter

## Summary

Replace Query with Parameter takes a value that a function looks up for itself (from a global variable, a singleton, the system clock, or an object it has no business knowing about) and turns it into a parameter. The caller now supplies the value, and the function computes its result from its inputs alone. It is the inverse of [Replace Parameter with Query](../replace-parameter-with-query/), and it is one of the most direct ways to turn a function with hidden dependencies into a [pure function](../pure-function/) that is easy to test and to reuse.

## Motivation

Every reference a function makes to something outside its parameters is a dependency. Some dependencies are fine: a function in the pricing module can reasonably call another pricing function. Others are a problem:

- **Global or module-level state.** A function that reads `config.taxRate` or `currentUser` works only in an environment where that global has been set up correctly. That is [Global Data](../global-data/), and it turns every test into a setup exercise.
- **The clock and other ambient sources.** A function that calls `new Date()` or `Date.now()` returns a different result tomorrow. Tests that depend on it fail at midnight, on leap days, or in a different time zone on a continuous integration machine.
- **Mutable shared objects.** If the function reads a field of an object that other code changes, its result depends on the order of events elsewhere. That is the [Mutable Data](../mutable-data/) smell at work.
- **Dependencies that point the wrong way.** A domain function that reads from an HTTP request object or a UI component's state couples business rules to infrastructure. Lower-level, more stable code should not know about higher-level, more volatile code.

Moving the value into a parameter fixes all of these. The function becomes [referentially transparent](https://en.wikipedia.org/wiki/Referential_transparency): same inputs, same output. That property is what makes a function cheap to test, safe to cache, and simple to reason about. Fowler's second edition describes the trade-off clearly: the cost is that callers now have to know how to supply the value, and the benefit is that the function no longer has to. You are moving responsibility up the call stack, toward code that already deals with the outside world.

That last point is why this refactoring sits so naturally with [Functional Core, Imperative Shell](../functional-core-imperative-shell/). The shell reads the clock, loads configuration, and gathers inputs. The core receives them as parameters and decides. Each application of Replace Query with Parameter moves one more dependency from the core to the shell.

It is also the function-level relative of [Dependency Injection](../dependency-injection/). Dependency injection usually means passing collaborators (a repository, a clock, a logger) into an object's constructor. Replace Query with Parameter does the same thing for a single value at a single function boundary. When the value is a service rather than data, injection through a constructor is often the better form; when it is a plain value, a parameter is simpler.

## Mechanics

1. **Use [Extract Variable](../extract-variable/) on the query code** to separate the lookup from the rest of the function body. You want one line like `const now = new Date();` at the top, and the rest of the body reading only `now`.
2. **Apply [Extract Function](../extract-function/) to the body without the lookup.** Give the new function a temporary name. It takes the extracted value as a parameter, plus whatever the original took.
3. **Inline the variable** you extracted in step 1, so the original function is now just "look up the value, then call the new function with it".
4. **Use [Inline Function](../inline-function/) on the original function** at each call site. Callers now perform the lookup themselves and call the new function. Run the tests after each caller.
5. **Rename the new function** to the original name with [Change Function Declaration](../change-function-declaration/).

These steps keep the code working at every stage. If you control all the callers and the function is small, you can do it in one move: add the parameter, update the callers, delete the lookup. Strict TypeScript flags every call site that is missing the new argument.

A useful halfway house is a default parameter: `function isTrialExpired(account: Account, now: Date = new Date())`. Existing callers keep working, and tests pass an explicit date. Treat that as a migration step rather than an end state for domain code, because a default value is still a hidden query that production callers rely on without seeing it.

## Example

A software-as-a-service product gives new accounts a 14-day trial. The billing module decides whether a trial has expired and how many days remain.

```typescript
// billing/trial.ts
import { settings } from "../config/settings";

export interface Account {
  id: string;
  plan: "trial" | "starter" | "business";
  createdAt: Date;
  trialExtensionDays: number;
}

const MS_PER_DAY = 86_400_000;

export function trialDaysRemaining(account: Account): number {
  if (account.plan !== "trial") return 0;
  const length = settings.trialLengthDays + account.trialExtensionDays;
  const elapsed = Math.floor((Date.now() - account.createdAt.getTime()) / MS_PER_DAY);
  return Math.max(length - elapsed, 0);
}

export function isTrialExpired(account: Account): boolean {
  return account.plan === "trial" && trialDaysRemaining(account) === 0;
}
```

There are two hidden inputs: `Date.now()` and `settings.trialLengthDays`, a mutable module-level object loaded from environment variables at startup. The tests for this look like this:

```typescript
// A flaky test: depends on the real clock and on global settings.
settings.trialLengthDays = 14;
const account: Account = {
  id: "acct-77",
  plan: "trial",
  createdAt: new Date(Date.now() - 10 * 86_400_000),
  trialExtensionDays: 0,
};
expect(trialDaysRemaining(account)).toBe(4);
```

The test mutates a global (and must remember to reset it), and it constructs a date relative to the current time, which works until a daylight-saving transition shifts the arithmetic. Worse, the marketing team wants a preview page that shows "your trial would end on..." for a hypothetical trial length. That is impossible while the length is read from a global.

**Step 1: extract the lookups as variables.**

```typescript
export function trialDaysRemaining(account: Account): number {
  const now = Date.now();
  const trialLengthDays = settings.trialLengthDays;
  if (account.plan !== "trial") return 0;
  const length = trialLengthDays + account.trialExtensionDays;
  const elapsed = Math.floor((now - account.createdAt.getTime()) / MS_PER_DAY);
  return Math.max(length - elapsed, 0);
}
```

**Steps 2 to 5: extract the body, move the lookups to callers, and rename.** Use a `Date` rather than a raw number for the time, so the parameter documents itself.

```typescript
// billing/trial.ts: no imports from config, no clock
export interface TrialPolicy {
  trialLengthDays: number;
}

export function trialDaysRemaining(account: Account, policy: TrialPolicy, asOf: Date): number {
  if (account.plan !== "trial") return 0;
  const length = policy.trialLengthDays + account.trialExtensionDays;
  const elapsed = Math.floor((asOf.getTime() - account.createdAt.getTime()) / MS_PER_DAY);
  return Math.max(length - elapsed, 0);
}

export function isTrialExpired(account: Account, policy: TrialPolicy, asOf: Date): boolean {
  return account.plan === "trial" && trialDaysRemaining(account, policy, asOf) === 0;
}
```

The lookups now live in the code that already deals with the outside world: the request handler and the nightly job.

```typescript
// http/accountBanner.ts
import { settings } from "../config/settings";
import { trialDaysRemaining, type Account } from "../billing/trial";

export function bannerFor(account: Account): string | null {
  const days = trialDaysRemaining(account, settings, new Date());
  return days > 0 ? `${days} days left in your trial` : null;
}

// http/trialPreview.ts: the feature that was impossible before
export function previewTrialEnd(account: Account, lengthDays: number): number {
  return trialDaysRemaining(account, { trialLengthDays: lengthDays }, new Date());
}
```

And the test becomes a plain table of inputs and outputs, with no setup or teardown:

```typescript
const policy: TrialPolicy = { trialLengthDays: 14 };
const account: Account = {
  id: "acct-77",
  plan: "trial",
  createdAt: new Date("2026-03-01T00:00:00Z"),
  trialExtensionDays: 0,
};

expect(trialDaysRemaining(account, policy, new Date("2026-03-11T00:00:00Z"))).toBe(4);
expect(isTrialExpired(account, policy, new Date("2026-03-15T00:00:00Z"))).toBe(true);
```

`settings` happens to be structurally compatible with `TrialPolicy`, so callers can pass it directly. That is [Preserve Whole Object](../preserve-whole-object/) and structural typing working together: the billing module declares only what it needs, and it no longer imports the configuration module at all.

The cost is visible too. Each caller now passes two more arguments. If twenty callers all write `settings, new Date()`, consider a small wrapper in the shell layer, or a class that receives the policy and a clock once through its constructor. The goal was to remove the hidden dependency from the core logic, not to make every call site verbose.

## When to use

- **When a function reads the clock, a random source, or other ambient input.** Pass the time or the random value in, and the function becomes deterministic.
- **When a function reads global or module-level configuration.** Turning the value into a parameter removes setup and teardown from tests and allows per-call variation such as previews and what-if calculations.
- **When a function depends on a module it should not know about.** If business logic reads from a request, a session, or a UI store, pass the value in and cut the dependency.
- **When you want to cache or memoize the result.** Memoization is only correct for referentially transparent functions. Making hidden inputs explicit is the prerequisite.
- **When you are moving toward a functional core.** Each hidden lookup you hoist out is one more piece of logic you can test without mocks.

## When to not use

- **When it would push a tedious lookup onto many callers for no real gain.** If the value is stable, derived from the function's own inputs, and has no testability problem, a parameter only adds noise. That is the case for [Replace Parameter with Query](../replace-parameter-with-query/).
- **When callers could pass inconsistent values.** If the value must always match another input (the season of a check-in date, the currency of an amount), a parameter invites mismatches. Derive it instead.
- **When the dependency is a collaborator, not a value.** Passing a repository or an HTTP client into every function call is clumsy. Use constructor injection; see [Dependency Injection](../dependency-injection/).
- **When the function sits at the shell already.** A request handler or a scheduled job is where lookups belong. Making it take `now` as a parameter only moves the lookup to a caller that has nothing better to do with it.
- **When the parameter list is already long.** Adding a sixth argument trades one smell for another. Group related inputs with [Introduce Parameter Object](../introduce-parameter-object/) first, or pass a context object.

## Inverse refactoring

[Replace Parameter with Query](../replace-parameter-with-query/) is the exact inverse: remove a parameter the function can determine for itself. Neither direction is better in general. Replace Query with Parameter favors purity and decoupling at the cost of busier callers; its inverse favors simple callers and a single derivation at the cost of a dependency in the callee. A good rule of thumb: derive values that are facts about the function's own inputs, and accept as parameters values that come from the outside world.

## Related patterns

- [Replace Parameter with Query](../replace-parameter-with-query/): the inverse; let the function compute a value instead of asking for it.
- [Pure Function](../pure-function/): the property this refactoring restores, one hidden input at a time.
- [Global Data](../global-data/): the code smell this refactoring removes from the function's body.
- [Mutable Data](../mutable-data/): hidden reads of mutable shared state are a common target.
- [Dependency Injection](../dependency-injection/): the same idea at the object level, for collaborators rather than values.
- [Functional Core, Imperative Shell](../functional-core-imperative-shell/): the architecture that results when lookups move to the edges.
- [Extract Function](../extract-function/) and [Change Function Declaration](../change-function-declaration/): the building blocks of the mechanics.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 11, "Refactoring APIs", introduces Replace Query with Parameter as the inverse of Replace Parameter with Query. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Replace Query with Parameter", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/replaceQueryWithParameter.html>
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Techniques such as Parameterize Method and Parameterize Constructor for breaking hidden dependencies to get code under test.
- Gary Bernhardt, "Boundaries", talk at SCNA 2012, and the related "Functional Core, Imperative Shell" screencast at Destroy All Software, on pushing side effects to the edges.
- Mark Seemann and Steven van Deursen, *Dependency Injection Principles, Practices, and Patterns*, Manning, 2019. Covers method injection as a pattern and explains why Ambient Context, such as a global clock, is an anti-pattern.
- Wikipedia, "Referential transparency". <https://en.wikipedia.org/wiki/Referential_transparency>
- Wikipedia, "Pure function". <https://en.wikipedia.org/wiki/Pure_function>
