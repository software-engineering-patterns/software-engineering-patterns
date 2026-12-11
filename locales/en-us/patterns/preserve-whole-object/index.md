---
title: Preserve Whole Object
slug: preserve-whole-object
category: refactorings
kind: refactoring
summary: When a caller pulls several values out of one object only to pass them to a function, pass the object itself and let the function read what it needs.
aliases: []
tags:
  - refactoring
  - parameters
  - functions
  - coupling
related:
  - introduce-parameter-object
  - long-parameter-list
  - data-clumps
  - feature-envy
  - replace-parameter-with-query
  - change-function-declaration
  - move-function
  - law-of-demeter
---

# Preserve Whole Object

## Summary

Preserve Whole Object replaces a group of parameters that were all read from the same object with a single parameter: the object itself. Instead of `discountFor(customer.tier, customer.joinedAt, customer.lifetimeSpendCents)`, the caller writes `discountFor(customer)` and the function reads the three values for itself. It is one of the API refactorings in Martin Fowler's *Refactoring*, and it shortens parameter lists, removes duplicated unpacking code from callers, and makes the function more resilient when it later needs one more value from the same object.

## Motivation

Look for the pattern where a caller takes an object apart only so a function can put the pieces back together. The caller does not care about the pieces; it holds a customer and wants a discount. Every call site repeats the same unpacking, and each one is a place where someone can pass `customer.joinedAt` where `customer.lastOrderAt` was meant, because both are dates and the compiler cannot tell them apart.

Passing the whole object fixes several things at once:

- **Shorter parameter lists.** A [Long Parameter List](../long-parameter-list/) is hard to read and easy to get wrong, especially when several parameters share a type. One well-typed parameter is hard to misuse.
- **Less duplicated unpacking.** Every caller that did `a.x, a.y, a.z` shrinks to `a`. That unpacking is a small piece of [Duplicated Code](../duplicated-code/), repeated at every call site.
- **Easier evolution.** When the discount rule later depends on the customer's region too, you change the function body and nothing else. With separate parameters you would change every caller, which is the shape of [Shotgun Surgery](../shotgun-surgery/).
- **A clearer signal about where logic belongs.** Once the function takes a `Customer` and spends its whole body asking that customer questions, it is plain that the logic might live on `Customer` itself. Fowler calls this out directly: when several pieces of one object travel together into a function, that often reveals [Feature Envy](../feature-envy/), and a [Move Function](../move-function/) is the next step.

The usual objection is coupling. A function that takes three numbers depends on nothing; a function that takes a `Customer` depends on the `Customer` type. That objection is real, and it is the main reason not to apply this refactoring (see below). But in most application code the function already knows about the domain object conceptually; the separate parameters only hide that fact. In TypeScript you also have a middle path that other languages lack: thanks to [structural typing](https://en.wikipedia.org/wiki/Structural_type_system), you can accept the whole object while declaring only the slice you use, for example `Pick<Customer, "tier" | "joinedAt" | "lifetimeSpendCents">`. Callers pass the object; the function stays decoupled from fields it does not read.

Preserve Whole Object is close to [Introduce Parameter Object](../introduce-parameter-object/), and the two are easy to confuse. Introduce Parameter Object applies when a group of values travels together but no object holds them yet: you create a new type for the [Data Clump](../data-clumps/). Preserve Whole Object applies when the object already exists and the caller is tearing it apart. If you find yourself writing a new `DiscountInputs` type whose fields are copied straight from `Customer`, you probably want Preserve Whole Object instead.

## Mechanics

Fowler's second edition describes a sequence that keeps the code working at every step and works even when you cannot change all callers at once.

1. **Create an empty function with the parameter list you want.** Give it a temporary, easily searchable name, such as `discountForCustomer`. It takes the whole object.
2. **Make the new function call the old one.** In the body, unpack the object and delegate: `return discountFor(c.tier, c.joinedAt, c.lifetimeSpendCents)`. Run the type checker.
3. **Change each caller to use the new function, one at a time.** Run the tests after each change. Some callers may now have local variables that existed only to feed the old call; remove them with [Remove Dead Code](../remove-dead-code/) or [Inline Variable](../inline-variable/).
4. **Inline the old function into the new one.** Once nobody else calls the original, apply [Inline Function](../inline-function/) so the logic lives in the new function and reads directly from the object.
5. **Rename the new function to the original name** with [Change Function Declaration](../change-function-declaration/), and update the callers. Editors that support "Rename Symbol" do this in one step.

Not every caller has to move. If a caller assembles the values from several sources (a form, a query result, a message) rather than from one object, leave it on the old function for now. You can keep both functions side by side while you migrate, and decide later whether that caller should build a proper object or keep the primitive version.

If your editor supports "Change Signature" with default expressions, it can sometimes do steps 1 to 4 in one go. Review the result, because tools sometimes leave behind the now-unused local variables at the call sites.

## Example

A subscription business computes a loyalty discount when renewing a plan. The rule depends on the customer's tier, how long they have been a customer, and how much they have spent.

```typescript
type Tier = "basic" | "plus" | "pro";

interface Customer {
  id: string;
  name: string;
  tier: Tier;
  joinedAt: Date;
  lifetimeSpendCents: number;
  region: "us" | "eu" | "apac";
}

const MS_PER_YEAR = 365.25 * 24 * 60 * 60 * 1000;

export function loyaltyDiscountRate(
  tier: Tier,
  joinedAt: Date,
  lifetimeSpendCents: number,
  asOf: Date,
): number {
  const years = (asOf.getTime() - joinedAt.getTime()) / MS_PER_YEAR;
  let rate = tier === "pro" ? 0.05 : tier === "plus" ? 0.03 : 0;
  if (years >= 3) rate += 0.02;
  if (lifetimeSpendCents >= 500_000) rate += 0.03;
  return Math.min(rate, 0.1);
}
```

Three different places call it: the renewal job, the checkout page, and the account dashboard that previews next year's price.

```typescript
// renewal job
const rate = loyaltyDiscountRate(
  customer.tier,
  customer.joinedAt,
  customer.lifetimeSpendCents,
  runDate,
);

// account dashboard
const preview = loyaltyDiscountRate(
  account.owner.tier,
  account.owner.joinedAt,
  account.owner.lifetimeSpendCents,
  new Date(),
);
```

Every caller unpacks the same three fields in the same order. Now the business wants EU customers to get an extra percent. With the current signature, that means a fourth customer-derived parameter and an edit at every call site.

**Step 1 and 2: a new function that delegates.**

```typescript
export function loyaltyDiscountRateFor(customer: Customer, asOf: Date): number {
  return loyaltyDiscountRate(
    customer.tier,
    customer.joinedAt,
    customer.lifetimeSpendCents,
    asOf,
  );
}
```

**Step 3: move callers over, one at a time,** running the tests after each.

```typescript
const rate = loyaltyDiscountRateFor(customer, runDate);
const preview = loyaltyDiscountRateFor(account.owner, new Date());
```

**Steps 4 and 5: inline and rename.** With no callers left on the old function, fold its body into the new one and take back the original name. This is also where TypeScript lets you narrow the dependency. The parameter type names only the fields the rule reads, so a test can pass a small literal and the function is not coupled to `name` or `id`.

```typescript
export type LoyaltyProfile = Pick<
  Customer,
  "tier" | "joinedAt" | "lifetimeSpendCents" | "region"
>;

export function loyaltyDiscountRate(customer: LoyaltyProfile, asOf: Date): number {
  const years = (asOf.getTime() - customer.joinedAt.getTime()) / MS_PER_YEAR;
  let rate = customer.tier === "pro" ? 0.05 : customer.tier === "plus" ? 0.03 : 0;
  if (years >= 3) rate += 0.02;
  if (customer.lifetimeSpendCents >= 500_000) rate += 0.03;
  if (customer.region === "eu") rate += 0.01;
  return Math.min(rate, 0.1);
}
```

The EU rule landed in one place. The callers did not change, because they were already passing the customer.

```typescript
const rate = loyaltyDiscountRate(customer, runDate);

// In a unit test, a literal that satisfies the narrowed type is enough.
const rateForTest = loyaltyDiscountRate(
  { tier: "plus", joinedAt: new Date("2021-01-01"), lifetimeSpendCents: 120_000, region: "eu" },
  new Date("2026-01-01"),
);
```

Notice that `asOf` stayed a parameter. It does not come from the customer, and passing it in keeps the function deterministic and testable. That is a deliberate use of [Replace Query with Parameter](../replace-query-with-parameter/): the date is an input, not something the function should look up.

Now look at the body. Every line asks the customer a question. That is a hint that the rule might belong on a `Customer` or `LoyaltyProfile` class as a method, and a [Move Function](../move-function/) would get it there. Whether to take that step depends on whether your codebase models customers as plain data or as rich objects; both are reasonable.

## When to use

- **When callers pull two or more values from the same object only to pass them along.** The repeated `x.a, x.b, x.c` at each call site is the clearest signal.
- **When the function is likely to need more data from that object later.** Business rules grow. Passing the object means the next field is a change to one function, not to every caller.
- **When several parameters share a type and are easy to swap.** Two dates or three numbers in a row are an accident waiting to happen; one object parameter cannot be passed in the wrong order.
- **When you are preparing to move logic onto the object.** Taking the whole object first makes the function's dependence on it explicit, which sets up a [Move Function](../move-function/) to cure [Feature Envy](../feature-envy/).
- **When the callee already depends on the object's module.** If the function lives in the same module or layer as the type, passing the object adds no new coupling.

## When to not use

- **When the function must not depend on the object's type.** A general utility, such as a date-difference helper or a currency formatter, should not take a `Customer`. Passing primitives keeps it reusable across the codebase. Coupling a low-level module to a high-level domain type inverts your dependencies.
- **When the callee lives in another bounded context or service.** Passing a whole internal entity across a module, package, or network boundary leaks its shape. Send only the values the other side needs, or a dedicated type that belongs to that boundary.
- **When the function uses one value.** `formatTier(customer.tier)` is clearer than `formatTier(customer)`. The refactoring earns its keep with two or more values from the same source.
- **When callers do not all have the whole object.** If some callers build the values from a form, a query result, or a message, forcing them to construct a fake `Customer` is worse than the original parameter list. Use [Introduce Parameter Object](../introduce-parameter-object/) to define a smaller type both sides can supply, or narrow the parameter with `Pick`.
- **When the object is mutable and shared, and the function runs later.** Passing an object to a function that stores it or runs asynchronously means the function sees the object as it is at that moment, not as it was at the call. If the caller meant to pass a snapshot, pass the values or a copy.
- **When it would widen a security or privacy surface.** A function that logs or serializes its arguments will now handle the entire object, including fields such as email or payment details it never needed.

## Inverse refactoring

Fowler's catalog does not name a direct inverse. In practice, when you need to decouple a function from a type, you change its signature to take only the values it uses with [Change Function Declaration](../change-function-declaration/), and callers unpack the object again. In TypeScript, narrowing the parameter type with `Pick` or a small interface often gives you that decoupling without changing call sites.

## Related patterns

- [Introduce Parameter Object](../introduce-parameter-object/): the sibling for when no object holds the values yet; create one, then pass it.
- [Long Parameter List](../long-parameter-list/): the code smell this refactoring most often treats.
- [Data Clumps](../data-clumps/): values that always travel together; if they already live in one object, preserve it.
- [Feature Envy](../feature-envy/): a function that reads many fields from one object may belong on that object.
- [Replace Parameter with Query](../replace-parameter-with-query/): removes a parameter the function can derive for itself, often from the whole object you now pass.
- [Change Function Declaration](../change-function-declaration/): the general refactoring for reshaping signatures, used in the final rename step.
- [Move Function](../move-function/): the frequent follow-up once the function's dependence on the object is explicit.
- [Law of Demeter](../law-of-demeter/): a reminder to pass the object the function talks to directly, not a distant owner it would have to navigate through.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 11, "Refactoring APIs", covers Preserve Whole Object with the delegating-function mechanics used here. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Preserve Whole Object", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/preserveWholeObject.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original catalog entry and the related "Long Parameter List" smell.
- Alexander Shvets, "Preserve Whole Object", Refactoring.Guru. <https://refactoring.guru/preserve-whole-object>
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004. Chapter 7 discusses how to choose routine parameters and keep parameter lists short.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, chapter 3, "Functions", on function arguments and argument objects.
- TypeScript Handbook, "Utility Types", including `Pick`. <https://www.typescriptlang.org/docs/handbook/utility-types.html>
- Wikipedia, "Coupling (computer programming)". <https://en.wikipedia.org/wiki/Coupling_(computer_programming)>
