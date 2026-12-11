---
title: Custom Assertion
slug: custom-assertion
category: testing
kind: pattern
summary: Wrap a recurring, domain-specific check in a named assertion function that states the expectation in one line and explains failures in domain terms.
aliases:
  - Bespoke Assertion
  - Custom Matcher
  - Domain Assertion
tags:
  - assertions
  - unit-testing
  - readability
  - diagnostics
related:
  - four-phase-test
  - arrange-act-assert
  - test-data-builder
  - parameterized-test
  - approval-testing
  - intention-revealing-interface
  - fragile-test
---

# Custom Assertion

## Summary

A Custom Assertion is a test helper that checks one meaningful condition about the system under test and fails with a message that explains what went wrong in the language of the domain. Instead of five low-level `expect` calls that compare fields one by one, the test says `assertLedgerBalanced(entries)` or `expect(total).toEqualMoney(usd(42_00))`. The test reads as a specification, the checking logic lives in one place, and a failure tells you what broke rather than which line of a long block happened to fail first.

## Also known as

Bespoke Assertion (Gerard Meszaros lists this alias in *xUnit Test Patterns*). In frameworks with matcher libraries the same idea is a Custom Matcher: Hamcrest matchers in Java, `expect.extend` matchers in Jest and Vitest, AssertJ custom assertion classes. Meszaros also names variations, including Custom Equality Assertion, Object Attribute Equality Assertion, Domain Assertion, Diagnostic Assertion, and Verification Method.

## Intent

Raise the level of the verification step of a test to the level of the domain, remove duplicated checking logic across tests, and make test failures diagnose themselves.

## Problem

Picture the billing module of a subscription business. It records every financial event as a set of [double-entry bookkeeping](https://en.wikipedia.org/wiki/Double-entry_bookkeeping) lines: a refund debits "refunds" and credits "accounts receivable", a proration splits a charge across two plans, and a currency conversion posts entries in two currencies. One invariant must hold after every operation: for each currency, debits equal credits.

The tests check that invariant by hand. A typical one ends like this:

```typescript
const usd = entries.filter((e) => e.currency === "USD");
const debits = usd.filter((e) => e.side === "debit").reduce((s, e) => s + e.amountCents, 0);
const credits = usd.filter((e) => e.side === "credit").reduce((s, e) => s + e.amountCents, 0);
expect(debits).toBe(credits);
```

That block appears, with small differences, in forty tests. Some check only USD, so a bug that unbalances EUR entries slips through. Some sum with floating-point dollars instead of integer cents. When one fails, the message reads `expected 129900 to be 130000`, and the developer must re-read the test, rerun it under a debugger, and print the entries to discover that a proration line was posted twice.

Money comparisons have the same problem. Tests write `expect(invoice.total.amountCents).toBe(4200)` and forget to check the currency, or compare whole objects with `toEqual` and get a structural diff of internal fields that hides the one thing that matters.

Every test reimplements a domain rule, a few of them get it wrong, and all of them explain failures badly.

## Context and forces

- **Tests are documentation.** The verification step should read as the expected outcome, not as the arithmetic used to check it.
- **Duplicated checking logic drifts.** Forty copies of an invariant check become forty slightly different invariants.
- **Failures should diagnose themselves.** A failing test in continuous integration (CI) should tell you what is wrong without a debugger session.
- **Generic assertions know nothing about the domain.** `toEqual` compares structure, not meaning; it cannot know that two `Money` values with different currencies are never equal.
- **Helpers can hide too much.** An assertion that silently checks twelve things makes failures surprising and the test's intent vague.
- **Assertion helpers are code too.** A buggy custom assertion can pass everything, so it needs to be simple and tested.

## Solution

Extract the recurring check into a named function (or a framework matcher) that:

1. **Takes the domain values as arguments**, such as a list of ledger entries or an actual and expected amount of money.
2. **Performs the check using domain rules**, in one place.
3. **Fails with a domain message** that includes the relevant actual values: which currency is unbalanced and by how much, which entries were involved.
4. **Throws the framework's assertion failure type**, so the test runner reports it as a failed assertion rather than an unexpected error.

The participants are:

- **Test**: calls the assertion in its verification phase, usually with a single line.
- **Custom Assertion**: the function or matcher that encapsulates the check and the failure message.
- **Built-in assertion facilities**: the framework's `AssertionError`, diff printer, or matcher context, which the custom assertion builds on.
- **Domain types**: the values being checked, often produced by a [Test Data Builder](../test-data-builder/) in the setup phase.

There are two common shapes. A **function assertion** (`assertLedgerBalanced(entries)`) works in any test framework and is the simplest option. A **registered matcher** (`expect(entries).toBeBalanced()`) plugs into the framework's fluent `expect` style, gains negation (`not.toBeBalanced()`) for free, and can participate in asymmetric matching inside `toEqual`.

A Custom Assertion is different from an [Approval Testing](../approval-testing/) check, which compares a whole output against a stored, human-approved snapshot. A custom assertion encodes a rule; an approval test records an example. It also differs from a [Mock Object](../mock-object/) expectation, which verifies interactions with collaborators rather than the state of a result.

## Structure

```mermaid
sequenceDiagram
    participant T as Test
    participant S as System under test
    participant A as Custom assertion
    participant F as Test framework
    T->>S: exercise (post refund)
    S-->>T: ledger entries
    T->>A: assertLedgerBalanced(entries)
    A->>A: sum debits and credits per currency
    alt balanced
        A-->>T: return
    else unbalanced
        A->>F: throw AssertionError("EUR unbalanced by 4.50 ...")
        F-->>T: test fails with domain message
    end
```

The test hands its result to the assertion and moves on. The assertion owns the rule and the message. When it fails, the framework reports the custom message and the call site in the test, so the reader sees both the broken rule and the test that broke it.

## Example

The domain types are small: money in integer cents, and ledger entries.

```typescript
// billing/money.ts
export type Currency = "USD" | "EUR" | "GBP";

export interface Money {
  readonly amountCents: number;
  readonly currency: Currency;
}

export const usd = (cents: number): Money => ({ amountCents: cents, currency: "USD" });
export const eur = (cents: number): Money => ({ amountCents: cents, currency: "EUR" });

export const formatMoney = (m: Money): string =>
  `${(m.amountCents / 100).toFixed(2)} ${m.currency}`;

// billing/ledger.ts
export interface LedgerEntry {
  readonly account: string;
  readonly side: "debit" | "credit";
  readonly amountCents: number;
  readonly currency: Currency;
  readonly memo: string;
}
```

The first custom assertion is a plain function. It works with any runner, uses Node's own `AssertionError`, and trims itself out of the stack trace so the failure points at the test.

```typescript
// test/assertions/ledger.ts
import { AssertionError } from "node:assert";
import type { Currency, LedgerEntry } from "../../billing/ledger";
import { formatMoney } from "../../billing/money";

export function assertLedgerBalanced(entries: readonly LedgerEntry[]): void {
  if (entries.length === 0) {
    throw new AssertionError({
      message: "Expected a balanced ledger, but no entries were posted",
      stackStartFn: assertLedgerBalanced,
    });
  }

  const net = new Map<Currency, number>();
  for (const e of entries) {
    const signed = e.side === "debit" ? e.amountCents : -e.amountCents;
    net.set(e.currency, (net.get(e.currency) ?? 0) + signed);
  }

  const problems = [...net]
    .filter(([, cents]) => cents !== 0)
    .map(([currency, cents]) => {
      const heavier = cents > 0 ? "debits" : "credits";
      const lines = entries
        .filter((e) => e.currency === currency)
        .map((e) => `    ${e.side.padEnd(6)} ${e.account.padEnd(22)} ${formatMoney(e)}  ${e.memo}`)
        .join("\n");
      return `  ${currency}: ${heavier} exceed by ${formatMoney({ amountCents: Math.abs(cents), currency })}\n${lines}`;
    });

  if (problems.length > 0) {
    throw new AssertionError({
      message: `Expected debits to equal credits in every currency:\n${problems.join("\n")}`,
      actual: Object.fromEntries(net),
      expected: Object.fromEntries([...net.keys()].map((c) => [c, 0])),
      operator: "assertLedgerBalanced",
      stackStartFn: assertLedgerBalanced,
    });
  }
}
```

The second is a registered Vitest matcher for money. It refuses to treat amounts in different currencies as equal and prints values the way a person would read them.

```typescript
// test/assertions/money-matchers.ts
import { expect } from "vitest";
import { formatMoney, type Money } from "../../billing/money";

interface MoneyMatchers<R = unknown> {
  toEqualMoney(expected: Money): R;
}

declare module "vitest" {
  interface Assertion<T = any> extends MoneyMatchers<T> {}
  interface AsymmetricMatchersContaining extends MoneyMatchers {}
}

expect.extend({
  toEqualMoney(received: Money, expected: Money) {
    const sameCurrency = received.currency === expected.currency;
    const pass = sameCurrency && received.amountCents === expected.amountCents;
    const reason = sameCurrency ? "" : " (currencies differ)";
    return {
      pass,
      message: () =>
        this.isNot
          ? `expected ${formatMoney(received)} not to equal ${formatMoney(expected)}`
          : `expected ${formatMoney(received)} to equal ${formatMoney(expected)}${reason}`,
      actual: formatMoney(received),
      expected: formatMoney(expected),
    };
  },
});
```

Register the matcher once in the Vitest setup file (`setupFiles` in the config), and the tests read as statements about billing:

```typescript
// test/refunds.test.ts
import { describe, expect, it } from "vitest";
import { issuePartialRefund, prorateUpgrade } from "../billing/refunds";
import { eur, usd } from "../billing/money";
import { assertLedgerBalanced } from "./assertions/ledger";
import { anInvoice } from "./builders";

describe("partial refunds", () => {
  it("posts a balanced set of entries", () => {
    const invoice = anInvoice().withTotal(usd(129_00)).build();

    const result = issuePartialRefund(invoice, usd(30_00));

    assertLedgerBalanced(result.entries);
    expect(result.refunded).toEqualMoney(usd(30_00));
  });

  it("keeps the invoice currency for euro customers", () => {
    const invoice = anInvoice().withTotal(eur(80_00)).build();

    const result = issuePartialRefund(invoice, eur(10_00));

    expect(result.remainingBalance).toEqualMoney(eur(70_00));
  });
});

describe("plan upgrades", () => {
  it("balances proration across both plans", () => {
    const entries = prorateUpgrade({ fromPlan: "basic", toPlan: "pro", daysRemaining: 12 });
    assertLedgerBalanced(entries);
  });
});
```

When the proration code posts a credit without its matching debit, the failure no longer says `expected 129900 to be 130000`. It says:

```text
Expected debits to equal credits in every currency:
  USD: credits exceed by 4.50 USD
    debit  accounts-receivable    12.00 USD  pro plan, 12 days
    credit revenue:pro            12.00 USD  pro plan, 12 days
    credit revenue:basic           4.50 USD  basic plan credit
```

The bug is visible in the report: a basic-plan credit has no matching debit.

## When to use

- The same multi-step check appears in several tests, with small variations that may or may not be intentional.
- The check encodes a domain rule (balanced ledgers, valid state transitions, money equality) that generic equality cannot express.
- Failures in an area are hard to diagnose from default messages, and developers keep adding `console.log` to understand them.
- You compare objects whose meaningful equality differs from structural equality: ignoring generated IDs or timestamps, comparing money with currency, comparing dates at day precision.
- You want tests readable by people who know the domain but not the framework.

## When to not use

- The check happens once. Inline it; a helper used by one test is indirection without payoff.
- A built-in matcher already says it clearly (`toContain`, `toMatchObject`, `toThrow` with a message).
- The assertion would bundle unrelated checks under a vague name such as `assertOrderIsCorrect`; split it or keep explicit assertions.
- You want to check a large, complex output whose expected shape is easier to review than to describe; consider [Approval Testing](../approval-testing/) instead.
- The helper would need branching logic based on the test case to decide what to check. That logic belongs in separate tests or a [Parameterized Test](../parameterized-test/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Tests state outcomes in domain language | Readers must look up what the assertion checks |
| One implementation of each rule, so tests agree | A bug in the assertion can make many tests pass wrongly |
| Failure messages explain the problem in domain terms | Writing good messages takes effort up front |
| Removes duplicated arithmetic from test bodies | Typed matcher registration adds framework-specific boilerplate |
| Matchers compose with negation and asymmetric matching | Overly broad assertions hide which property failed |

The central tension is abstraction versus transparency. A custom assertion makes the test shorter by hiding the checking logic, and hiding logic is only safe when the name says exactly what is checked and the failure message reveals the details. Keep each assertion narrow (one rule, one name), let its message carry the evidence, and the trade favors you. When an assertion starts accepting option flags to switch checks on and off, it has become a second test framework; break it up.

## Implementation notes

- **Fail with the framework's assertion type.** Throwing a plain `Error` works, but runners and IDEs present `AssertionError` (with `actual` and `expected`) as a proper assertion failure, often with a diff.
- **Trim the stack.** Node's `stackStartFn` option (or `Error.captureStackTrace`) keeps the failure pointing at the test line rather than inside the helper.
- **Include evidence in the message.** Show the values that made the rule fail, formatted for humans. A message is the cheapest debugger you will ever write.
- **Test the assertion.** Meszaros calls this a Custom Assertion Test: a few tests that feed the assertion passing and failing inputs and check its result and message. It is worth doing for anything with arithmetic in it.
- **Write it test-first by extraction.** Write the clumsy inline checks in two or three tests first, then extract the common part. You will name the assertion after a real need instead of guessing.
- **Mind negation.** With registered matchers, make sure the message reads correctly for `.not`; Vitest and Jest expose `this.isNot` for this.
- **Keep it free of side effects.** An assertion that mutates its input or calls the system under test makes tests order-dependent.
- **Pair with builders.** A [Test Data Builder](../test-data-builder/) trims the setup phase and a custom assertion trims verification, leaving the action as the visible center of a [Four-Phase Test](../four-phase-test/) or [Arrange-Act-Assert](../arrange-act-assert/) test.

## Known uses

- Jest and Vitest support custom matchers through `expect.extend`, and the community package jest-extended is a large collection of them.
- Hamcrest, available for Java and several other languages, is built around composable matcher objects; JUnit 4's `assertThat` accepted Hamcrest matchers directly.
- AssertJ encourages project-specific assertion classes and ships a generator that creates them from domain classes.
- Chai supports plugins that add domain-specific assertions to its `expect` and `should` styles.
- Testify for Go and NUnit's constraint model offer comparable extension points.

## Related patterns

- [Four-Phase Test](../four-phase-test/): custom assertions keep the verification phase to one clear line.
- [Arrange-Act-Assert](../arrange-act-assert/): the same benefit, in the more common three-step vocabulary.
- [Test Data Builder](../test-data-builder/): the counterpart for the setup phase.
- [Parameterized Test](../parameterized-test/): table-driven cases often share one custom assertion.
- [Approval Testing](../approval-testing/): an alternative when the expected result is easier to review than to state as a rule.
- [Intention-Revealing Interface](../intention-revealing-interface/): the naming principle behind a good assertion name.
- [Fragile Test](../fragile-test/): centralizing checks in one place reduces the number of tests that break when a rule's details change.

## References and further reading

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. Custom Assertion and its variations. <http://xunitpatterns.com/Custom%20Assertion.html>
- Steve Freeman and Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. Discusses readable failure diagnostics and Hamcrest matchers. <http://www.growing-object-oriented-software.com/>
- Vitest documentation, "Extending Matchers". <https://vitest.dev/guide/extending-matchers>
- Jest documentation, "Expect", including `expect.extend`. <https://jestjs.io/docs/expect>
- Node.js documentation, "Assert", including `AssertionError`. <https://nodejs.org/api/assert.html>
- AssertJ documentation, including custom assertions. <https://assertj.github.io/doc/>
- Hamcrest project site. <https://hamcrest.org/>
- Wikipedia, "Assertion (software development)". <https://en.wikipedia.org/wiki/Assertion_(software_development)>
