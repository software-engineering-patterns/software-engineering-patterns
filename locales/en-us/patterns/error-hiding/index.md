---
title: Error Hiding
slug: error-hiding
category: anti-patterns
kind: anti-pattern
summary: Code catches an error and then discards it, masks it with a default value, or replaces it with a vaguer one, so failures go unnoticed until they surface somewhere far away.
aliases:
  - Error swallowing
  - Exception swallowing
  - Silent failure
  - Pokemon exception handling
tags:
  - error-handling
  - exceptions
  - observability
  - reliability
  - debugging
related:
  - fail-fast
  - let-it-crash
  - exceptions-as-control-flow
  - result-type
  - exception-tracking
  - structured-logging
  - null-object
  - callback-hell
---

# Error Hiding

## Summary

Error hiding is catching a failure and then making it disappear: an empty `catch` block, a `catch` that returns `null` or a default, a log line nobody reads followed by business as usual, or a rethrow that drops the original cause. The code looks robust because it never crashes, but the failure has not gone away. It shows up later as missing data, wrong totals, or a customer complaint, far from the line that caused it and with no evidence left behind.

## Also known as

Error swallowing or exception swallowing, the most common names in code review. Silent failure, describing the effect. "Pokemon exception handling" ("gotta catch 'em all") is the folklore name for catching every exception type indiscriminately, one of the most common forms. Wikipedia documents the anti-pattern under [error hiding](https://en.wikipedia.org/wiki/Error_hiding).

## Symptoms

- **Empty catch blocks.** `catch {}`, `catch (e) { /* ignore */ }`, or `.catch(() => {})` on a promise.
- **Catch-all handlers deep in the code.** A `try` around an entire function body that catches every error type and continues, rather than catching one specific, expected failure.
- **Defaults returned on failure.** `return []`, `return 0`, or `return null` from a `catch`, so callers cannot tell "no data" from "the database is down".
- **Log and continue.** `console.error(e)` followed by the same code path as success, often at a log level that is filtered out in production.
- **Lost causes.** `throw new Error("Something went wrong")` inside a `catch` that ignores the original error, so the stack trace and message vanish.
- **Bugs that cannot be reproduced.** Reports say "sometimes the invoice total is zero", and nothing in the logs or error tracker explains it.
- **Dashboards that are always green.** Error rates stay flat while customers complain, because errors never reach the point where they are counted.

## Causes

- **Making the compiler or linter stop complaining.** Checked exceptions in Java, or a rule against unhandled promise rejections, push people to add the smallest handler that silences the warning.
- **Fear of crashing.** "The page must never break" turns into "the page must never show an error", which is a different and dangerous requirement.
- **Not knowing what to do with the error.** A low-level function cannot decide whether a failure is fatal, so it decides by default that it is not.
- **Temporary code that stayed.** A `catch {}` added during debugging or a demo, with a TODO that outlived its author.
- **Conflating expected and unexpected failures.** "Customer not found" is an expected outcome and deserves a return value; "connection refused" is a fault and deserves to propagate. Treating both the same way hides the second.
- **Optimistic defaults.** Returning an empty list feels harmless in the moment, without thinking about who will act on that empty list.

## Consequences

- **Corrupted data.** A failed write that is swallowed leaves the system in a state nobody intended, and later steps build on it.
- **Wrong decisions downstream.** A pricing service that returns 0 on error does not crash; it sells everything for free.
- **Long, expensive debugging.** The symptom appears far from the cause in time and place. Without the original error, engineers reconstruct events from guesswork.
- **Lost observability.** Error tracking, alerting, and error budgets all depend on errors being visible. Hidden errors make a failing system look healthy.
- **Security exposure.** Swallowed authorization or validation failures can let requests through that should have been rejected.
- **Erosion of trust in the code.** Once a team finds one silent catch, every unexplained bug becomes "maybe another one", and confidence in the system drops.

## Example

A subscription billing job charges customers at the start of each period. Each helper "handles" its errors so the batch never stops.

```typescript
interface Subscription { id: string; customerId: string; planId: string; periodStart: Date }
interface Plan { id: string; monthlyPriceCents: number }

declare const db: {
  activeSubscriptions(): Promise<Subscription[]>;
  plan(id: string): Promise<Plan>;
  recordInvoice(subscriptionId: string, amountCents: number, chargeId: string | null): Promise<void>;
};
declare const payments: { charge(customerId: string, cents: number): Promise<{ id: string }> };
declare const tax: { rateFor(customerId: string): Promise<number> };

async function priceFor(sub: Subscription): Promise<number> {
  try {
    const plan = await db.plan(sub.planId);
    const rate = await tax.rateFor(sub.customerId);
    return Math.round(plan.monthlyPriceCents * (1 + rate));
  } catch {
    return 0; // "safe" default
  }
}

async function chargeCustomer(customerId: string, cents: number): Promise<string | null> {
  try {
    return (await payments.charge(customerId, cents)).id;
  } catch (e) {
    console.log("charge problem", e);
    return null;
  }
}

export async function runBilling(): Promise<void> {
  const subs = await db.activeSubscriptions();
  for (const sub of subs) {
    try {
      const amount = await priceFor(sub);
      const chargeId = await chargeCustomer(sub.customerId, amount);
      await db.recordInvoice(sub.id, amount, chargeId);
    } catch {
      // keep the batch going
    }
  }
}
```

Follow one bad night through this code. The tax service times out for twenty minutes. `priceFor` returns 0 for every subscription in that window, `chargeCustomer` happily charges 0 cents (or the gateway rejects it and the code records `null`), and `recordInvoice` writes a paid invoice for nothing. The job exits successfully. Monitoring shows no errors. Finance discovers the gap at month end, and nobody can tell which customers were affected without replaying the logs, which only contain "charge problem" at the debug level.

## Refactored solution

The principle is simple: handle an error only where you can do something meaningful about it, and let everything else travel up, with its context intact, to a place that can. In practice that means a few concrete habits.

**Separate expected outcomes from faults.** Model expected outcomes (card declined, customer has no plan) as values, using a [Result Type](../result-type/) or a discriminated union. Let unexpected faults (timeouts, bugs) propagate as exceptions.

**Catch narrowly.** Catch the specific error you expect and know how to handle, and rethrow everything else.

**Preserve the cause.** When you wrap an error to add context, pass the original with the ES2022 `cause` option.

**Decide failure policy at the boundary.** The batch loop is the one place that knows whether one failed subscription should stop the run. It records each failure in a way someone will see, and reports an overall failure if any occurred.

```typescript
// Thrown by our payment gateway adapter when the processor declines the card.
export class CardDeclinedError extends Error {
  constructor(readonly customerId: string, readonly reason: string) {
    super(`card declined for ${customerId}: ${reason}`);
    this.name = "CardDeclinedError";
  }
}

type ChargeOutcome =
  | { kind: "charged"; chargeId: string }
  | { kind: "declined"; reason: string };

async function priceFor(sub: Subscription): Promise<number> {
  // No catch: if pricing fails, the amount is unknown, and guessing is worse than stopping.
  const [plan, rate] = await Promise.all([db.plan(sub.planId), tax.rateFor(sub.customerId)]);
  return Math.round(plan.monthlyPriceCents * (1 + rate));
}

async function chargeCustomer(customerId: string, cents: number): Promise<ChargeOutcome> {
  try {
    const { id } = await payments.charge(customerId, cents);
    return { kind: "charged", chargeId: id };
  } catch (err) {
    if (err instanceof CardDeclinedError) return { kind: "declined", reason: err.reason };
    throw new Error(`payment gateway failed for customer ${customerId}`, { cause: err });
  }
}

interface BillingReport { charged: number; declined: string[]; failed: { subscriptionId: string; error: unknown }[] }

export async function runBilling(log: (event: string, data: object) => void): Promise<BillingReport> {
  const report: BillingReport = { charged: 0, declined: [], failed: [] };
  for (const sub of await db.activeSubscriptions()) {
    try {
      const amount = await priceFor(sub);
      const outcome = await chargeCustomer(sub.customerId, amount);
      if (outcome.kind === "declined") {
        report.declined.push(sub.id); // expected: dunning emails handle it
        continue;
      }
      await db.recordInvoice(sub.id, amount, outcome.chargeId);
      report.charged++;
    } catch (error) {
      // Unexpected fault: record it loudly, keep billing others, fail the run at the end.
      report.failed.push({ subscriptionId: sub.id, error });
      log("billing.subscription_failed", { subscriptionId: sub.id, error: String(error), cause: String((error as Error).cause) });
    }
  }
  return report;
}

// Usage in the scheduled job entry point
const report = await runBilling((event, data) => console.error(JSON.stringify({ event, ...data })));
if (report.failed.length > 0) {
  throw new Error(`billing run finished with ${report.failed.length} failures`); // pages someone
}
```

Now a tax outage produces a set of clearly identified failed subscriptions, zero wrong invoices, an error in the tracker, and a failed job that someone will look at the same morning. Declined cards, which are a normal business outcome, flow through as data and do not page anyone.

A few related habits help:

- **Ship errors to an [Exception Tracking](../exception-tracking/) service** and log them with [Structured Logging](../structured-logging/), so they are searchable and counted.
- **Install last-resort handlers** (`process.on("unhandledRejection")` in Node.js, a global error boundary in a UI) that report and then exit or show an error, rather than ignore.
- **Lint against empty catches.** ESLint's `no-empty` rule and typescript-eslint's `no-floating-promises` flag the most common forms.
- **Make the exceptional case loud in tests.** For each dependency, write a test that makes it fail and asserts that the failure is visible to the caller.

When the right reaction to an unexpected fault is to stop, stop: [Fail Fast](../fail-fast/) at the point of detection, and in systems with supervisors, [Let It Crash](../let-it-crash/) and restart from a known good state.

## When to use

Ignoring or replacing an error is a reasonable, deliberate choice in a few narrow cases, as long as the decision is explicit, local, and commented:

- **Best-effort side effects.** Failing to record an analytics event or warm a cache should not fail a checkout. Catch, count it in a metric, and move on.
- **A documented fallback with a real meaning.** Showing cached recommendations when the recommendation service is down is a product decision, not a hidden error, and it is the job of a [Null Object](../null-object/) or a fallback in a [Circuit Breaker](../circuit-breaker/).
- **Cleanup during error handling.** When closing a file or releasing a lock fails while you are already propagating another error, logging the secondary failure and keeping the primary one is correct.
- **Expected, harmless conditions.** Deleting a temporary file that is already gone, where "not found" is the desired end state.

In all of these, catch the specific error, not everything, and leave a trace.

## When to not use

- **When the value you return on error will be used in a decision or calculation.** A zero price or an empty permission list is worse than a crash.
- **When the operation writes data.** Swallowed write failures lead to silent corruption.
- **When you catch every error type.** A broad catch hides bugs such as type errors and null dereferences that nobody anticipated.
- **When the code is far from anyone who can act.** Low-level helpers should let faults propagate to a boundary that knows the policy.
- **When security checks are involved.** Authentication, authorization, and validation failures must never default to "allow".
- **When the only handling is logging at a level that production filters out.** That is hiding with extra steps.

## Related patterns

- [Fail Fast](../fail-fast/): the opposite stance, stopping at the first sign of an unexpected fault.
- [Let It Crash](../let-it-crash/): the Erlang approach, where processes fail loudly and supervisors recover.
- [Exceptions as Control Flow](../exceptions-as-control-flow/): a different misuse of exceptions; that one uses them for normal outcomes, error hiding discards real faults. They often appear together.
- [Result Type](../result-type/): a way to model expected failures as values so they are handled explicitly.
- [Exception Tracking](../exception-tracking/) and [Structured Logging](../structured-logging/): the observability that makes errors visible instead of hidden.
- [Null Object](../null-object/): a legitimate, explicit default, which differs from a `null` returned to hide a failure.
- [Callback Hell](../callback-hell/): deeply nested callbacks make it easy to drop an error argument without noticing.

## References and further reading

- Wikipedia, "Error hiding". <https://en.wikipedia.org/wiki/Error_hiding>
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. The item "Don't ignore exceptions" addresses empty catch blocks directly.
- Andrew Hunt and David Thomas, *The Pragmatic Programmer: Your Journey to Mastery*, 20th anniversary edition, Addison-Wesley, 2019. The "Dead programs tell no lies" topic argues for crashing early rather than continuing in an unknown state.
- Jim Shore, "Fail Fast", *IEEE Software*, vol. 21, no. 5, 2004.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. The error handling chapter, written by Michael Feathers, covers providing context with exceptions.
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. Stability patterns and the operational cost of failures nobody can see.
- Microsoft Learn, "Best practices for exceptions". <https://learn.microsoft.com/en-us/dotnet/standard/exceptions/best-practices-for-exceptions>
- Wikipedia, "Exception handling". <https://en.wikipedia.org/wiki/Exception_handling>
