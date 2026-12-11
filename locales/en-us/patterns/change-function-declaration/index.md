---
title: Change Function Declaration
slug: change-function-declaration
category: refactorings
kind: refactoring
summary: Change a function's name, parameters, or parameter order, and update every caller, so that the declaration says what the function does and asks for what it needs.
aliases:
  - Rename Function
  - Rename Method
  - Add Parameter
  - Remove Parameter
  - Change Signature
tags:
  - refactoring
  - functions
  - naming
  - apis
related:
  - rename-variable
  - rename-field
  - introduce-parameter-object
  - preserve-whole-object
  - replace-parameter-with-query
  - remove-flag-argument
  - inline-function
  - expand-and-contract
---

# Change Function Declaration

## Summary

Change Function Declaration changes how a function presents itself to its callers: its name, the parameters it takes, or their order. Every call site is updated to match, so the behavior of the program stays the same while its vocabulary improves. In the first edition of Martin Fowler's *Refactoring* this was several separate entries (Rename Method, Add Parameter, Remove Parameter), and many tools call it Change Signature. The second edition merged them because the mechanics are the same, and added a migration path for functions with callers you cannot change all at once.

## Motivation

Function declarations are the joints of a system. A reader decides whether to open a function by its name, and a caller decides what to pass by its parameter list. When either is wrong, the cost spreads to every caller: people misread what the function does, pass values it does not need, or work around it.

**Names.** The best time to name a function is after you understand it, which is often well after you wrote it. A function called `calc` or `process` forces every reader to open it. A function called `lateFeeCents` does not. Fowler's advice is to write a comment describing the function's purpose and then turn the comment into the name. If you find yourself explaining a function in a pull request, the explanation is probably the name it should have.

**Parameters.** The parameter list determines what context a function needs and therefore where it can be used:

- **Removing a parameter** the function no longer uses cuts a dependency and stops callers from building a value for nothing.
- **Adding a parameter** lets a function use a value it was previously reaching for through a global or a hard-coded constant, which makes it testable and reusable.
- **Narrowing a parameter** from a whole object to the one field it actually reads (for example from `Account` to `daysOverdue`) decouples the function from that object's shape, so it can be called from code that has a number but no account. The opposite move, passing the whole object instead of several fields, is [Preserve Whole Object](../preserve-whole-object/), and choosing between them is a real design decision rather than a rule.
- **Reordering parameters** can make related functions consistent, though in TypeScript reordering two parameters of the same type is a trap that the compiler will not catch.

There is no permanently right answer for parameters. Fowler stresses that you should expect to change your mind as you understand the domain, and that being comfortable with this refactoring is what lets you do so.

Change Function Declaration is a family hub. Several more specific refactorings are special cases or close relatives: [Introduce Parameter Object](../introduce-parameter-object/) replaces a group of parameters that travel together, [Remove Flag Argument](../remove-flag-argument/) splits a function controlled by a boolean, [Replace Parameter with Query](../replace-parameter-with-query/) drops a parameter the function can work out for itself, and [Parameterize Function](../parameterize-function/) merges near-duplicate functions by adding a parameter. When one of those fits, use it; reach for plain Change Function Declaration for renames and simple additions or removals. For renaming a variable or a record field rather than a function, see [Rename Variable](../rename-variable/) and [Rename Field](../rename-field/).

## Mechanics

Fowler describes two procedures. Use the simple one when you can change the declaration and every caller in one go. Use the migration one when there are many callers, when callers live in other repositories or teams, or when the change is complicated enough that you want small steps.

**Simple mechanics**

1. **If you are removing a parameter, make sure the body does not use it.** Also check overrides and interface implementations: a parameter unused here may be used by another implementation.
2. **Change the declaration** to the new name or parameter list.
3. **Find every reference** to the old declaration and update it. In TypeScript, the type checker finds call sites with the wrong arity or argument types, and "Rename Symbol" (F2 in Visual Studio Code) renames every semantic reference across the project.
4. **Test.**

Do one change at a time: rename, then test; add a parameter, then test. Combining them is how mistakes slip through.

**Migration mechanics**

1. **Refactor the body if needed** so that the part you want to keep is easy to extract.
2. **Use [Extract Function](../extract-function/) on the whole body** to create the new function with the new name and parameters. If the new name clashes with the old one, use a temporary name.
3. **Make the old function delegate** to the new one, adapting arguments as needed. If the new function needs a parameter the old one did not have, the old function supplies a sensible value.
4. **Test.**
5. **Mark the old function as deprecated** so tools flag remaining uses. In TypeScript, a `@deprecated` JSDoc tag makes editors strike through calls to it.
6. **Migrate callers one at a time**, testing after each. Each migration is a small, independent commit.
7. **When no callers remain, use [Inline Function](../inline-function/)** or simply delete the old function. If you used a temporary name, rename the new function to the final one.

For a published API, steps 5 to 7 may take months and span releases. This is the function-level form of [Expand and Contract](../expand-and-contract/): add the new shape, move clients across, then remove the old one. Pair it with an explicit [API Deprecation](../api-deprecation/) policy and, for breaking removals, [API Versioning](../api-versioning/) or a major version bump under [semantic versioning](https://en.wikipedia.org/wiki/Software_versioning).

## Example

A billing module in a subscription product exports this function. It is called from invoicing, from the collections job, and from the code that renders reminder emails.

```typescript
export interface Account {
  id: string;
  ownerEmail: string;
  balanceCents: number;
  daysOverdue: number;
  plan: "starter" | "team" | "enterprise";
}

/** Returns the fee. */
export function fee(account: Account, applyCap: boolean): number {
  if (account.daysOverdue <= 0) return 0;
  const raw = Math.round(account.balanceCents * 0.015) + 500;
  return applyCap ? Math.min(raw, 5_000) : raw;
}

// invoicing.ts
const invoiceFee = fee(account, true);

// collections.ts
const collectionsFee = fee(account, true);

// reminder-email.ts, which only knows a balance and a day count from the email job's payload
const previewFee = fee(
  { id: "", ownerEmail: "", plan: "starter", balanceCents: payload.balanceCents, daysOverdue: payload.daysOverdue },
  true,
);
```

Three problems are visible. The name `fee` does not say which fee. The `Account` parameter forces the email code to fabricate an account just to pass two numbers. And every caller passes `true` for `applyCap`; nobody uses the uncapped path, which is now dead.

**Step 1: remove the unused flag (simple mechanics).** All callers are in this repository, so change the declaration and every call in one commit. Removing the parameter means deleting the uncapped branch. Search confirms no caller passes `false`, so this is safe.

```typescript
export function fee(account: Account): number {
  if (account.daysOverdue <= 0) return 0;
  const raw = Math.round(account.balanceCents * 0.015) + 500;
  return Math.min(raw, 5_000);
}
```

**Step 2: rename and narrow the parameters (migration mechanics).** Suppose a separate analytics package also imports `fee`, owned by another team. You cannot change their code in the same commit, so migrate. Extract the body into a new function with the name and parameters you want, and make the old one delegate.

```typescript
const LATE_FEE_RATE = 0.015;
const LATE_FEE_FLAT_CENTS = 500;
const LATE_FEE_CAP_CENTS = 5_000;

/** Late fee in cents for an overdue balance; zero when nothing is overdue. */
export function lateFeeCents(balanceCents: number, daysOverdue: number): number {
  if (daysOverdue <= 0) return 0;
  const raw = Math.round(balanceCents * LATE_FEE_RATE) + LATE_FEE_FLAT_CENTS;
  return Math.min(raw, LATE_FEE_CAP_CENTS);
}

/** @deprecated Use lateFeeCents(balanceCents, daysOverdue). Will be removed in billing 4.0. */
export function fee(account: Account): number {
  return lateFeeCents(account.balanceCents, account.daysOverdue);
}
```

Run the tests. Nothing has changed for any caller, and editors now draw a strike through every call to `fee`.

**Step 3: migrate callers one at a time.**

```typescript
// invoicing.ts
const invoiceFee = lateFeeCents(account.balanceCents, account.daysOverdue);

// collections.ts
const collectionsFee = lateFeeCents(account.balanceCents, account.daysOverdue);

// reminder-email.ts: no fake account any more
const previewFee = lateFeeCents(payload.balanceCents, payload.daysOverdue);
```

The email code shows why narrowing helped: it had two numbers and now passes two numbers.

**Step 4: remove the old function.** Once the analytics team has migrated and the deprecation window has passed, delete `fee` in the next major release.

```typescript
console.log(lateFeeCents(120_000, 12)); // 2300
console.log(lateFeeCents(900_000, 45)); // 5000, capped
console.log(lateFeeCents(120_000, 0)); // 0
```

**A TypeScript caution.** The new signature takes two `number` parameters, and a caller that swaps them, `lateFeeCents(account.daysOverdue, account.balanceCents)`, still compiles. If that risk is real in your codebase, consider a single options object (`lateFeeCents({ balanceCents, daysOverdue })`), which is [Introduce Parameter Object](../introduce-parameter-object/), or distinct types for cents and days, which is [Replace Primitive with Object](../replace-primitive-with-object/). Making the signature hard to misuse is part of getting the declaration right.

## When to use

- **When a function's name does not describe what it does.** If callers need to read the body to know what `handle`, `process`, or `doIt` does, rename it.
- **When a parameter is no longer used.** Remove it so callers stop computing values for nothing, and so the dependency disappears.
- **When a function reaches for something it should be given.** Add a parameter instead of reading a global, a singleton, or the clock, so the function becomes testable.
- **When a function takes a whole object but reads one or two fields**, and callers that lack the object want to use it.
- **When related functions take their parameters in inconsistent orders**, and callers keep mixing them up.
- **When the domain vocabulary has changed.** If the business now says "subscription" where the code says "plan", rename the functions so code and conversation use the same words. See [Ubiquitous Language](../ubiquitous-language/).

## When to not use

- **When a more specific refactoring fits.** A group of parameters that always travel together calls for [Introduce Parameter Object](../introduce-parameter-object/); a boolean that selects behavior calls for [Remove Flag Argument](../remove-flag-argument/).
- **When the function is a public API and you have no migration path.** Renaming an exported function in a library breaks every consumer. Use the migration mechanics with a deprecation period, or leave it and add a better-named alias.
- **When callers are reached dynamically.** Functions invoked by name through reflection, string-based dispatch, configuration files, route tables, or remote procedure calls are invisible to "find references". A rename can compile cleanly and fail in production.
- **When you are narrowing a parameter that is likely to widen again.** If a function reads one field of an object today and the next feature obviously needs three more, keep the object.
- **When the change mixes refactoring with behavior change.** Removing a parameter that some caller still relies on is a behavior change. Settle the behavior first, as a separate commit with its own tests.
- **When the name is merely different, not better.** Renames cost reviewers attention and churn history. Rename when the new name carries more information, not to match personal taste.

## Inverse refactoring

Change Function Declaration is its own inverse: any rename or parameter change can be reversed by applying it again with the old declaration. The more specific relatives have named inverses, such as [Replace Parameter with Query](../replace-parameter-with-query/) and [Replace Query with Parameter](../replace-query-with-parameter/), and [Parameterize Function](../parameterize-function/) and [Remove Flag Argument](../remove-flag-argument/).

## Related patterns

- [Rename Variable](../rename-variable/) and [Rename Field](../rename-field/): the same naming move for variables and record fields.
- [Introduce Parameter Object](../introduce-parameter-object/): replaces a clump of parameters with one object.
- [Preserve Whole Object](../preserve-whole-object/): passes a whole object instead of several of its fields, the opposite of narrowing.
- [Replace Parameter with Query](../replace-parameter-with-query/): removes a parameter the function can compute itself.
- [Remove Flag Argument](../remove-flag-argument/): splits a function controlled by a boolean parameter.
- [Inline Function](../inline-function/): removes the delegating wrapper at the end of a migration.
- [Expand and Contract](../expand-and-contract/): the general strategy behind the migration mechanics.
- [API Deprecation](../api-deprecation/): the policy side of retiring an old declaration that external callers use.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 6 presents Change Function Declaration with both its simple and migration mechanics. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Change Function Declaration", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/changeFunctionDeclaration.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The separate "Rename Method", "Add Parameter", and "Remove Parameter" entries.
- Danilo Sato, "ParallelChange", martinfowler.com, 2014. The expand, migrate, and contract approach to changing an interface. <https://martinfowler.com/bliki/ParallelChange.html>
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 51, "Design method signatures carefully", on naming and on avoiding long lists of same-typed parameters.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. Chapter 3, "Functions", on function arguments and flag arguments.
- TypeScript documentation, "JSDoc Reference", including the `@deprecated` tag. <https://www.typescriptlang.org/docs/handbook/jsdoc-supported-types.html>
- Tom Preston-Werner, "Semantic Versioning 2.0.0". <https://semver.org/>
- Visual Studio Code documentation, "Refactoring", including Rename Symbol. <https://code.visualstudio.com/docs/editing/refactoring>
