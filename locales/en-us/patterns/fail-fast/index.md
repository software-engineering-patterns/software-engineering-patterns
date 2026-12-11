---
title: Fail Fast
slug: fail-fast
category: principles
kind: principle
summary: Detect errors as early as possible and stop with a clear, visible failure instead of continuing in a bad state.
aliases:
  - Fail-fast
  - Crash early
tags:
  - error-handling
  - assertions
  - debugging
  - reliability
related:
  - error-hiding
  - design-by-contract
  - let-it-crash
  - robustness-principle
  - parse-dont-validate
  - circuit-breaker
  - fail-safe-defaults
  - introduce-assertion
---

# Fail Fast

## Summary

Fail Fast means that when your code detects something wrong, it stops right there and reports it loudly, rather than guessing, substituting a default, or carrying on. A failure close to its cause, with a precise message, takes minutes to fix. The same defect, discovered hours later as corrupted data or a strange symptom three modules away, can take days. Failing fast does not reduce the number of bugs you write; it makes them cheap to find.

## Statement

Jim Shore, in his 2004 *IEEE Software* column "Fail Fast", describes it this way: when a problem occurs, a system that fails fast fails immediately and visibly. He contrasts it with "failing slowly": software that works around a problem automatically, keeps running, and then fails in strange ways later on.

The Pragmatic Programmer states a closely related tip as "Crash Early": a dead program normally does a lot less damage than a crippled one.

## Origin

The term comes from systems design, where a [fail-fast system](https://en.wikipedia.org/wiki/Fail-fast_system) is one that reports a failure at its interface immediately rather than attempting to continue a possibly flawed process. Jim Gray's work on fault-tolerant systems at Tandem in the 1980s built on this: components that stop cleanly when they detect an internal error let the rest of the system detect the failure and take over.

Shore's 2004 column, in Martin Fowler's "Design" department of *IEEE Software*, brought the idea to everyday application code. His running example is a method that reads a `maxConnections` setting from a configuration file. The "robust" version returns a default of 10 when the property is missing. If a typo in the configuration file hides the real setting, the system quietly runs with the wrong value, and someone discovers it weeks later as a mysterious slowdown. The fail-fast version throws an exception naming the property and the file, and the typo is found the moment the system starts. Shore then argues that [assertions](https://en.wikipedia.org/wiki/Assertion_(software_development)) are the key tool, that their messages should include the information needed to fix the problem, and that a global error handler should catch failures at the top level so that failing fast does not mean an unfriendly crash for users.

The idea appears in many other places: Java's "fail-fast" iterators, which throw `ConcurrentModificationException` when a collection is modified during iteration rather than returning unpredictable results; Bertrand Meyer's [Design by Contract](../design-by-contract/), where precondition violations stop execution at the call that broke the contract; and Erlang's "let it crash" philosophy, discussed below.

## Explanation

Every defect has a cause and a symptom. The distance between them, in time and in code, determines how hard the defect is to fix. Failing fast shrinks that distance.

Consider what happens when code is "forgiving". A function receives `undefined` where it expected a customer ID, so it uses an empty string. The empty string flows into a query that returns no rows, so a report shows zero revenue for that customer. A finance analyst notices a week later. Nobody can tell from the report which of a dozen services produced the empty ID. If the first function had thrown `TypeError: customerId is required (order 8812, source: import job)`, the fix would have been obvious and immediate.

Failing fast has several parts:

- **Check assumptions at boundaries.** Validate configuration at startup, arguments at public entry points, and external data when it arrives.
- **Prefer exceptions to silent defaults** for conditions that indicate a defect or a misconfiguration.
- **Make illegal states impossible or immediately detectable.** Constructors that refuse to build invalid objects fail fast permanently.
- **Write messages for the person who has to fix it.** Include the value, the expectation, and the context. The stack trace already tells you where.
- **Catch at the top, not in the middle.** One top-level handler per request, job, or message logs the failure, returns a clean error, and keeps the process serving other work.

Fail Fast is about defects and invalid states, not about every unhappy path. A customer entering an expired card is an expected business outcome; return a result and show a helpful message. A payment amount of `NaN` reaching the charging code is a bug; stop.

It is also worth separating the principle from runtime resilience patterns that borrow the phrase. A [Circuit Breaker](../circuit-breaker/) "fails fast" by rejecting calls to a dependency known to be down; that is about saving resources during an outage, not about exposing defects. [Let It Crash](../let-it-crash/) is an Erlang architecture where crashing processes are restarted by supervisors; it relies on failing fast inside each process and adds a recovery structure around it.

## Example

A billing service needs configuration at startup and computes invoice lines. The slow-failing version looks friendly.

```typescript
// Fails slowly: every problem is papered over.
const config = {
  taxRate: Number(process.env.TAX_RATE) || 0,          // typo in env var => no tax charged
  currency: process.env.CURRENCY ?? "USD",
  paymentApiUrl: process.env.PAYMENT_API_URL ?? "",    // empty => every charge fails later
};

function lineTotalCents(unitPriceCents: number, quantity: number): number {
  return Math.round(unitPriceCents * (quantity || 1) * (1 + config.taxRate)); // 0 quantity becomes 1
}
```

If `TAX_RATE` is misspelled in a deployment manifest, the service starts, passes its health check, and bills customers without tax for a month. A quantity of zero, which signals a bug upstream, quietly becomes one.

The fail-fast version checks everything once, at the edges, with messages that point straight at the fix.

```typescript
class ConfigurationError extends Error {
  override name = "ConfigurationError";
}

function assert(condition: unknown, message: () => string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message()}`);
}

function requireEnv(env: Record<string, string | undefined>, key: string): string {
  const value = env[key];
  if (value === undefined || value.trim() === "") {
    throw new ConfigurationError(`Missing required environment variable ${key}`);
  }
  return value;
}

interface BillingConfig {
  readonly taxRate: number;
  readonly currency: "USD" | "EUR";
  readonly paymentApiUrl: URL;
}

function loadBillingConfig(env: Record<string, string | undefined>): BillingConfig {
  const rawRate = requireEnv(env, "TAX_RATE");
  const taxRate = Number(rawRate);
  if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 0.5) {
    throw new ConfigurationError(`TAX_RATE must be a number between 0 and 0.5, got "${rawRate}"`);
  }

  const currency = requireEnv(env, "CURRENCY");
  if (currency !== "USD" && currency !== "EUR") {
    throw new ConfigurationError(`CURRENCY must be USD or EUR, got "${currency}"`);
  }

  let paymentApiUrl: URL;
  try {
    paymentApiUrl = new URL(requireEnv(env, "PAYMENT_API_URL"));
  } catch (cause) {
    throw new ConfigurationError("PAYMENT_API_URL is not a valid URL", { cause });
  }

  return Object.freeze({ taxRate, currency, paymentApiUrl });
}

function lineTotalCents(config: BillingConfig, unitPriceCents: number, quantity: number): number {
  assert(Number.isSafeInteger(unitPriceCents) && unitPriceCents >= 0,
    () => `unitPriceCents must be a non-negative integer, got ${unitPriceCents}`);
  assert(Number.isSafeInteger(quantity) && quantity > 0,
    () => `quantity must be a positive integer, got ${quantity}`);
  return Math.round(unitPriceCents * quantity * (1 + config.taxRate));
}

// Startup: refuse to run with bad configuration.
declare const env: Record<string, string | undefined>;
declare function startServer(config: BillingConfig): void;

let config: BillingConfig;
try {
  config = loadBillingConfig(env);
} catch (error) {
  console.error(`Billing service cannot start: ${(error as Error).message}`);
  throw error; // the deployment fails its readiness check; the old version keeps serving
}
startServer(config);

// Per request: a top-level handler turns a defect into a clean 500 and an alert.
async function handleInvoiceRequest(run: () => Promise<unknown>): Promise<{ status: number; body: unknown }> {
  try {
    return { status: 200, body: await run() };
  } catch (error) {
    console.error("invoice request failed", error); // reported to exception tracking
    return { status: 500, body: { error: "internal_error" } };
  }
}
```

The misspelled `TAX_RATE` now stops the rollout in the first minute with a message that names the variable. A zero quantity throws at the line that received it, with the value in the message. And because failures are caught once at the top of each request, one bad request returns a clean error while the service keeps handling the others.

## When to use

- Loading configuration, secrets, and feature flags at startup.
- Public functions and constructors, where invalid arguments indicate a bug in the caller.
- Invariants inside domain objects: a negative balance, an order with no lines, a state transition that should be impossible.
- Development and test environments, where every early failure is a cheap bug report.
- Data pipelines, where one bad record silently propagating can corrupt downstream tables.
- Concurrent code, where continuing after a detected inconsistency can cause damage that is very hard to reproduce.

## When to not use

- Expected business outcomes such as a declined card, an out-of-stock item, or a failed login. Model them as results, not crashes.
- Input from untrusted users, where you should validate and respond helpfully rather than throw an unhandled error. (Validating early is still failing fast for the request; it just ends in a 400, not a crash.)
- Safety-critical control loops where stopping is more dangerous than continuing in a degraded mode; use [Fail-Safe Defaults](../fail-safe-defaults/) and [Graceful Degradation](../graceful-degradation/).
- Optional features whose failure should not take down the core path, such as recommendations on a checkout page. Contain them with a [Fallback](../fallback/).
- Interoperating with many external implementations you cannot fix, where the [Robustness Principle](../robustness-principle/) and a [Tolerant Reader](../tolerant-reader/) may serve better for non-critical fields.

## Applying the principle

1. **Validate configuration at startup** and refuse to start if it is wrong. Make your readiness check depend on it.
2. **Guard public entry points** with clear argument checks, using [Introduce Assertion](../introduce-assertion/) for assumptions that are currently implicit.
3. **Parse into precise types** at the boundary ([Parse, Don't Validate](../parse-dont-validate/)) so invalid data cannot exist past it.
4. **Never swallow exceptions.** An empty `catch` block is [Error Hiding](../error-hiding/), the direct opposite of this principle.
5. **Write actionable messages**: the value, the expectation, and enough context to locate the source.
6. **Install a top-level handler** per request, job, or message that logs, reports to exception tracking, and returns a clean error.
7. **Test the failure paths.** A check that never fires in tests is a check you do not know works.

## Misapplication and limits

The most common misuse is crashing a whole process for one bad request. Failing fast should stop the unit of work that hit the defect, not every unit of work in flight. That is why the top-level handler matters.

The second is treating user mistakes as defects. Throwing an unhandled exception because a user typed letters into a phone field is failing fast in the wrong place. Validate, explain, and let them retry.

The third is assertion noise. Checking every trivial condition clutters code and hides the important checks. Assert what would be hard to diagnose later, not what the type system already guarantees.

Finally, in production you sometimes want to fail fast and keep going: report the anomaly loudly, quarantine the affected item, and continue with the rest. That is still the principle, as long as the failure is visible and nothing proceeds with corrupted state.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Defects surface close to their cause, so they are cheap to fix | More visible failures, especially early on |
| Prevents corrupted data from spreading | A poorly scoped failure can take down more than it should |
| Misconfiguration is caught at deploy time, not by customers | Requires a top-level handling strategy to keep users safe |
| Assertions document assumptions in code | Too many checks clutter code and slow hot paths slightly |
| Builds confidence that a running system is in a valid state | Can conflict with interoperating with sloppy external peers |

The central tension is between short-term availability and long-term correctness. Carrying on after an error keeps things running today, and fails later in ways that are slower and costlier to diagnose. Stopping immediately costs a visible failure now. Choose the scope carefully: fail the smallest unit of work that contains the defect, catch it at the top, and make the failure impossible to ignore.

## Related patterns

- [Error Hiding](../error-hiding/): the anti-pattern of swallowing errors, which Fail Fast exists to prevent.
- [Design by Contract](../design-by-contract/): preconditions and invariants are fail-fast checks with a formal basis.
- [Let It Crash](../let-it-crash/): an architecture that builds on failing fast inside each process and adds supervised restarts.
- [Robustness Principle](../robustness-principle/): the opposite instinct, tolerating imperfect input; reconcile the two by being tolerant only where meaning is not at stake.
- [Parse, Don't Validate](../parse-dont-validate/): turns boundary checks into types so invalid data cannot travel further.
- [Circuit Breaker](../circuit-breaker/): a resilience pattern that fails fast against a known-down dependency, a different meaning of the same phrase.
- [Fail-Safe Defaults](../fail-safe-defaults/): when something goes wrong, deny or stop in the safe direction.
- [Introduce Assertion](../introduce-assertion/): the refactoring that makes an implicit assumption an explicit, fail-fast check.

## References and further reading

- Jim Shore, "Fail Fast", *IEEE Software*, September/October 2004. <https://martinfowler.com/ieeeSoftware/failFast.pdf>
- David Thomas and Andrew Hunt, *The Pragmatic Programmer: Your Journey to Mastery*, 20th anniversary edition, Addison-Wesley, 2019. <https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Bertrand Meyer, *Object-Oriented Software Construction*, 2nd edition, Prentice Hall, 1997.
- Jim Gray, "Why Do Computers Stop and What Can Be Done About It?", Tandem Technical Report 85.7, 1985.
- Joe Armstrong, "Making reliable distributed systems in the presence of software errors", PhD thesis, Royal Institute of Technology, Stockholm, 2003. <https://www.erlang.org/download/armstrong_thesis_2003.pdf>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Oracle, Java SE documentation, "ConcurrentModificationException". <https://docs.oracle.com/javase/8/docs/api/java/util/ConcurrentModificationException.html>
- Wikipedia, "Fail-fast system". <https://en.wikipedia.org/wiki/Fail-fast_system>
