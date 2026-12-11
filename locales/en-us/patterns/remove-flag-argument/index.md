---
title: Remove Flag Argument
slug: remove-flag-argument
category: refactorings
kind: refactoring
summary: Replace a boolean or enum argument that callers pass to pick which logic a function runs with a separate, explicitly named function for each choice.
aliases:
  - Replace Parameter with Explicit Methods
tags:
  - refactoring
  - api-design
  - functions
  - readability
related:
  - flag-argument
  - parameterize-function
  - decompose-conditional
  - change-function-declaration
  - separate-query-from-modifier
  - feature-toggle
  - combinatorial-explosion
---

# Remove Flag Argument

## Summary

Remove Flag Argument takes a function whose caller passes a literal, usually `true` or `false`, to tell it which of two (or more) behaviors to run, and replaces it with one explicitly named function per behavior. `cancelSubscription(sub, true)` becomes `cancelImmediately(sub)`, and `cancelSubscription(sub, false)` becomes `cancelAtPeriodEnd(sub)`. Call sites start saying what they mean. Martin Fowler includes it in the "Refactoring APIs" chapter of the second edition of *Refactoring*; in the first edition it was Replace Parameter with Explicit Methods.

## Motivation

A [Boolean](https://en.wikipedia.org/wiki/Boolean_data_type) argument at a call site tells the reader almost nothing. Look at this:

```typescript
await cancelSubscription(sub, true);
```

True what? Immediately? With refund? Notify the customer? You have to open the function to find out, and the next reviewer will too. Fowler's bliki entry "FlagArgument" makes the same complaint: the meaning of the flag is hidden from the code that chooses it.

The reader's problem is the visible half. The other half is structural. A flag argument means the function contains two different behaviors joined by an `if`. Each caller wants exactly one of them, and always the same one, because it passes a literal. The function's real API is two functions pretending to be one. The [Flag Argument](../flag-argument/) smell page covers the symptoms in more depth; this page is about the fix.

Explicit functions help in several ways:

- **Call sites document themselves.** `cancelAtPeriodEnd(sub)` needs no explanation.
- **Each function has one job,** and its parameters can be exactly what that job needs. Immediate cancellation needs a refund calculation; end-of-period cancellation needs a scheduled date. With one function, both sets of parameters leak into both paths.
- **Tools work better.** "Find all references" on `cancelImmediately` lists every place that cancels immediately. "Find all references" on `cancelSubscription` lists everything, and you have to read every flag.
- **Flags multiply badly.** Two booleans make four paths, three make eight, most of which nobody tests. See [Combinatorial Explosion](../combinatorial-explosion/).

Fowler defines a flag argument narrowly: the caller passes a *literal* to select which code runs. If the value comes from data (a checkbox in an admin form, a field in a request), the parameter is carrying information, not selecting a code path at design time, and the trade-off changes. That distinction drives the mechanics below.

## Mechanics

1. **Create an explicit function for each value of the flag.** If the original function has a clear dispatch conditional at the top, apply [Decompose Conditional](../decompose-conditional/) to turn each branch into its own function. If the flag is woven through the body, start by creating wrapper functions that call the original with each literal; you can untangle the body later.
2. **For each caller that passes a literal, replace the call with the matching explicit function.** Test after each.
3. **Handle callers that pass a computed value.** Either have them choose the explicit function with their own conditional, or keep the original function as a thin dispatcher for those callers only.
4. **When no caller passes the flag any more, remove the original function,** or make it private if it still holds the shared logic.
5. **Clean up the explicit functions.** Remove parameters each one no longer needs, using [Change Function Declaration](../change-function-declaration/).

## Example

**Before.** A billing service cancels subscriptions either immediately (with a prorated refund) or at the end of the current billing period.

```typescript
interface Subscription {
  id: string;
  customerId: string;
  priceCents: number;
  periodStart: Date;
  periodEnd: Date;
  status: "active" | "canceling" | "canceled";
  cancelAt?: Date;
}

interface BillingGateway {
  refund(customerId: string, amountCents: number, reason: string): Promise<void>;
}

interface SubscriptionStore {
  save(sub: Subscription): Promise<void>;
}

const DAY_MS = 86_400_000;

export async function cancelSubscription(
  sub: Subscription,
  immediate: boolean,
  deps: { gateway: BillingGateway; store: SubscriptionStore; now: Date },
): Promise<Subscription> {
  if (immediate) {
    const totalDays = (sub.periodEnd.getTime() - sub.periodStart.getTime()) / DAY_MS;
    const unusedDays = Math.max(0, (sub.periodEnd.getTime() - deps.now.getTime()) / DAY_MS);
    const refundCents = Math.floor((sub.priceCents * unusedDays) / totalDays);
    if (refundCents > 0) {
      await deps.gateway.refund(sub.customerId, refundCents, `Prorated refund for ${sub.id}`);
    }
    const canceled: Subscription = { ...sub, status: "canceled", cancelAt: deps.now };
    await deps.store.save(canceled);
    return canceled;
  } else {
    const canceling: Subscription = { ...sub, status: "canceling", cancelAt: sub.periodEnd };
    await deps.store.save(canceling);
    return canceling;
  }
}
```

Callers look like this:

```typescript
// Customer clicked "Cancel" in account settings
await cancelSubscription(sub, false, deps);

// Fraud team blocks an account
await cancelSubscription(sub, true, deps);
```

The end-of-period path never touches `gateway` or `now`, yet it has to receive them.

**Step 1: decompose the conditional into two explicit functions.** Each one takes only what it uses.

```typescript
export async function cancelImmediately(
  sub: Subscription,
  deps: { gateway: BillingGateway; store: SubscriptionStore; now: Date },
): Promise<Subscription> {
  const refundCents = proratedRefundCents(sub, deps.now);
  if (refundCents > 0) {
    await deps.gateway.refund(sub.customerId, refundCents, `Prorated refund for ${sub.id}`);
  }
  const canceled: Subscription = { ...sub, status: "canceled", cancelAt: deps.now };
  await deps.store.save(canceled);
  return canceled;
}

export async function cancelAtPeriodEnd(
  sub: Subscription,
  store: SubscriptionStore,
): Promise<Subscription> {
  const canceling: Subscription = { ...sub, status: "canceling", cancelAt: sub.periodEnd };
  await store.save(canceling);
  return canceling;
}

function proratedRefundCents(sub: Subscription, now: Date): number {
  const totalDays = (sub.periodEnd.getTime() - sub.periodStart.getTime()) / DAY_MS;
  const unusedDays = Math.max(0, (sub.periodEnd.getTime() - now.getTime()) / DAY_MS);
  return Math.floor((sub.priceCents * unusedDays) / totalDays);
}
```

**Step 2: replace literal callers.** The application wires its dependencies once:

```typescript
declare const gateway: BillingGateway;
declare const store: SubscriptionStore;
declare const subscriptions: { get(id: string): Promise<Subscription> };

// Customer clicked "Cancel" in account settings
await cancelAtPeriodEnd(sub, store);

// Fraud team blocks an account
await cancelImmediately(sub, { gateway, store, now: new Date() });
```

**Step 3: a caller with a computed value.** The support console has a checkbox, "Cancel immediately and refund". There the flag really is data from a person. Let the boundary make the choice explicitly:

```typescript
async function handleSupportCancel(request: { subscriptionId: string; immediate: boolean }): Promise<Subscription> {
  const sub = await subscriptions.get(request.subscriptionId);
  return request.immediate
    ? cancelImmediately(sub, { gateway, store, now: new Date() })
    : cancelAtPeriodEnd(sub, store);
}
```

The conditional has not disappeared, and it should not: the decision is real. It has moved to the one place that has a reason to make it, next to the user input, instead of hiding inside the billing logic where every caller pays for it.

**Step 4.** With no callers left, delete `cancelSubscription`. The prorating math is now a [pure function](../pure-function/) you can test with dates alone.

### What about an options object?

A common halfway fix is to replace the positional boolean with a named property: `cancelSubscription(sub, { immediate: true })`. That solves the readability problem at the call site, and for a genuinely data-driven choice, or for many independent options that tweak one behavior (`{ includeArchived: true, limit: 50 }`), it is a good design. It does not fix the structural problem when the option selects between two different algorithms. The function still contains both, still needs both sets of dependencies, and still makes "find all references" useless. Use named options for configuration; use separate functions for separate behaviors.

## When to use

- **When callers pass a literal `true`, `false`, or enum value.** That literal is a design-time choice, and a function name expresses it better.
- **When the function body splits into separate branches on the flag.** Two behaviors in one function is the structure this refactoring undoes.
- **When the branches need different dependencies or parameters.** Splitting lets each function ask for exactly what it uses.
- **When there are several flags.** Every extra boolean doubles the paths. Explicit functions for the combinations that are actually used shrink the surface to what callers need.
- **When you are designing a new public API.** It is much cheaper to avoid a flag in a published interface than to remove it later.

## When to not use

- **When the value comes from data at most call sites.** If nearly every caller passes a variable from user input or configuration, a dispatcher has to exist somewhere. Keep the parameter, ideally as a named option or a descriptive enum rather than a bare boolean.
- **When the flag tweaks one value rather than choosing a path.** `formatPrice(cents, { showCurrency: true })` changes a detail of the same algorithm. That is configuration; [Parameterize Function](../parameterize-function/) is the relevant refactoring, in the other direction.
- **When the combinations really are all used.** Three independent options used in all eight combinations would need eight functions. Named options in one function are clearer there.
- **When it is a runtime [Feature Toggle](../feature-toggle/).** A toggle read from configuration to switch between old and new code is meant to be temporary and data-driven. Remove the toggle and the old path when the rollout ends, rather than splitting into permanent functions.
- **When the function is a published API you cannot change.** Add the explicit functions alongside it, mark the flagged version deprecated, and migrate callers over time.

## Inverse refactoring

There is no named inverse in Fowler's second edition. The opposite direction, merging several functions into one with a parameter, is [Parameterize Function](../parameterize-function/), and it is the right move when the functions share one algorithm and differ only in data. In the first edition, Parameterize Method and Replace Parameter with Explicit Methods sat side by side as counterparts. If you ever find yourself wanting to merge explicit functions back behind a boolean, check first whether the bodies are really the same; if they branch, keep them apart.

## Related patterns

- [Flag Argument](../flag-argument/): the code smell this refactoring removes.
- [Parameterize Function](../parameterize-function/): the opposite move, for parameters that carry data rather than select behavior.
- [Decompose Conditional](../decompose-conditional/): the first mechanical step when the function dispatches on the flag at the top.
- [Change Function Declaration](../change-function-declaration/): trims each explicit function's parameters afterward.
- [Separate Query from Modifier](../separate-query-from-modifier/): another API refactoring that splits one function into two with clearer purposes.
- [Feature Toggle](../feature-toggle/): a runtime flag with a different purpose and lifecycle, not a candidate for this refactoring.
- [Combinatorial Explosion](../combinatorial-explosion/): what multiple flags in one function grow into.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 11, "Refactoring APIs", presents Remove Flag Argument. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Remove Flag Argument", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/removeFlagArgument.html>
- Martin Fowler, "FlagArgument", martinfowler.com, 2011. The short essay behind the refactoring, including the distinction between literal and data-driven flags. <https://martinfowler.com/bliki/FlagArgument.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition, Addison-Wesley, 1999. The Replace Parameter with Explicit Methods entry.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. Chapter 3, "Functions", argues against flag arguments because they announce that a function does more than one thing.
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004. Chapter 7, "High-Quality Routines", on routine parameters and cohesion.
- Pete Hodgson, "Feature Toggles (aka Feature Flags)", martinfowler.com, 2017. For the runtime-flag case that is a different concern. <https://martinfowler.com/articles/feature-toggles.html>
- Wikipedia, "Boolean data type". <https://en.wikipedia.org/wiki/Boolean_data_type>
