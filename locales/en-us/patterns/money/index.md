---
title: Money
slug: money
category: enterprise-application
kind: pattern
summary: Represent a monetary amount as a value object that pairs an exact amount with its currency and owns the arithmetic, rounding, allocation, and formatting rules for it.
aliases:
  - Monetary Amount
tags:
  - poeaa
  - value-object
  - finance
  - precision
related:
  - value-object
  - immutable-object
  - primitive-obsession
  - embedded-value
  - replace-primitive-with-object
  - branded-type
  - monoid
---

# Money

## Summary

Money is a [Value Object](../value-object/) that holds an exact amount together with its currency and knows how to add, subtract, multiply, round, split, and format itself. It replaces the floating-point numbers and loose currency strings that cause most money bugs. Two amounts in different currencies refuse to add, a split never loses a cent, and rounding happens on purpose, in one place, with a named rule.

## Also known as

Monetary Amount, the name used by the Java Money and Currency API (JSR 354).

## Intent

Make it impossible to do the common wrong things with money (mixing currencies, losing precision, rounding inconsistently, dropping pennies in a split) by giving monetary amounts their own immutable type with correct operations.

## Problem

Picture an online store that sells in the United States, the euro area, and Japan. Prices are `number` fields, and the currency lives in a separate `currency` field on the order, when someone remembered to set it.

These bugs reach production within a year:

- **Floating-point drift.** In JavaScript, `0.1 + 0.2` is `0.30000000000000004`. Most decimal fractions cannot be stored exactly in binary [floating-point arithmetic](https://en.wikipedia.org/wiki/Floating-point_arithmetic), so totals computed over many lines occasionally disagree with the payment provider by a cent, and reconciliation flags the order.
- **Mixed currencies.** A cart that contains a gift card bought in euros and items priced in dollars sums the two numbers. The customer is charged 70 "dollars" for 50 dollars and 20 euros.
- **Wrong minor units.** The code assumes every currency has cents. The Japanese yen has no minor unit, so ¥1,500 is sent to the payment provider as 150,000, and the Kuwaiti dinar has three decimal places, so its prices are rounded too early.
- **Lost pennies.** A $100.00 promotion is split evenly across three order lines: each gets $33.33, and $0.01 vanishes from the accounting.
- **Inconsistent rounding.** Tax is rounded half-up in the cart, half-even in the invoice, and truncated in the refund service, so the same order has three totals.

Each fix is local and the bugs keep returning, because the number type has no idea it is money. This is [Primitive Obsession](../primitive-obsession/) at its most expensive.

## Context and forces

- **Money must be exact.** Accounting and payment systems reconcile to the smallest currency unit, and auditors notice a missing cent.
- **Every amount has a currency.** An amount without one is meaningless, and amounts in different currencies cannot be combined without an explicit exchange rate.
- **Currencies differ in precision.** [ISO 4217](https://en.wikipedia.org/wiki/ISO_4217) assigns each currency a number of minor-unit digits: two for the US dollar and euro, zero for the yen, three for the Kuwaiti dinar.
- **Some operations must round.** Applying a 15% discount or a tax rate produces fractions of a cent, and the rounding rule is a business or regulatory decision.
- **Splits must add up.** Allocating an amount across lines, installments, or parties must preserve the total exactly.
- **Developers reach for numbers.** Plain numbers are convenient and supported everywhere: JSON, databases, charts.

## Solution

Create an immutable `Money` type with two fields: an exact amount and a currency. Give it the operations the domain needs and make each one correct:

- **Exact representation.** Store the amount as an integer count of minor units (cents, pence, yen) or as an arbitrary-precision decimal. Never as a binary floating-point number.
- **Currency-safe arithmetic.** Addition, subtraction, and comparison check that both operands share a currency and throw if they do not.
- **Explicit rounding.** Multiplication by a factor (a tax rate, a discount, an exchange rate) takes a [rounding](https://en.wikipedia.org/wiki/Rounding) mode, with a sensible default such as "round half to even" (banker's rounding).
- **Allocation.** Splitting by ratios distributes the leftover minor units so the parts always sum to the whole.
- **Formatting at the edge.** Locale-aware display is a method, separate from the stored amount.

Fowler presents Money in *Patterns of Enterprise Application Architecture* (PoEAA) as one of the base patterns, and his treatment highlights the same points: keep the currency with the amount, be careful about rounding, and provide an allocation method that does not lose pennies. Money is the most widely used example of a value object, so everything in that entry (immutability, value equality, validation at construction) applies here too.

The participants are:

- **Money**: the immutable value with amount, currency, and operations.
- **Currency**: the ISO 4217 code plus its minor-unit digits.
- **Rounding mode**: a named rule passed to operations that can produce fractions.
- **Exchange rate source** (optional): an outside service that converts between currencies explicitly; Money itself never converts implicitly.

## Structure

```mermaid
classDiagram
    class Money {
        <<value object>>
        +minor: bigint
        +currency: Currency
        +of(amount, currency)$ Money
        +plus(other) Money
        +minus(other) Money
        +times(factor, rounding) Money
        +allocate(ratios) Money[]
        +equals(other) boolean
        +format(locale) string
    }
    class Currency {
        <<ISO 4217 code>>
        minor unit digits
    }
    class RoundingMode {
        <<enumeration>>
        half-even
        half-up
        floor
        ceiling
    }
    Money --> Currency
    Money ..> RoundingMode : uses when multiplying
```

A `Money` value pairs a `bigint` count of minor units with a `Currency`. Operations that combine two values check currencies first. Operations that can produce fractions of a minor unit take a `RoundingMode`. Allocation and formatting are methods on the value, so callers never touch the raw integer.

## Example

This implementation stores minor units in a `bigint`, so it is exact for any amount, and accepts decimal factors as strings so that `"0.0825"` is never turned into an inexact binary fraction.

```typescript
const MINOR_DIGITS = { USD: 2, EUR: 2, GBP: 2, JPY: 0, KWD: 3 } as const;
export type Currency = keyof typeof MINOR_DIGITS;
export type RoundingMode = "half-even" | "half-up" | "floor" | "ceiling";

export class CurrencyMismatchError extends Error {
  constructor(a: Currency, b: Currency) {
    super(`Cannot combine ${a} with ${b}`);
    this.name = "CurrencyMismatchError";
  }
}

// Parse a decimal string such as "0.0825" into an exact ratio [numerator, denominator].
function toRatio(value: string): [bigint, bigint] {
  const match = /^(-)?(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!match) throw new RangeError(`Not a decimal number: "${value}"`);
  const [, minus, whole = "0", fraction = ""] = match;
  const numerator = BigInt(whole + fraction) * (minus ? -1n : 1n);
  return [numerator, 10n ** BigInt(fraction.length)];
}

// Integer division with an explicit rounding rule. "half-up" rounds ties away from zero.
function divide(n: bigint, d: bigint, mode: RoundingMode): bigint {
  if (d < 0n) [n, d] = [-n, -d];
  const q = n / d; // truncates toward zero
  const r = n % d;
  if (r === 0n) return q;
  const sign = n < 0n ? -1n : 1n;
  const twiceRemainder = (r < 0n ? -r : r) * 2n;
  switch (mode) {
    case "floor": return sign < 0n ? q - 1n : q;
    case "ceiling": return sign > 0n ? q + 1n : q;
    case "half-up": return twiceRemainder >= d ? q + sign : q;
    case "half-even":
      if (twiceRemainder !== d) return twiceRemainder > d ? q + sign : q;
      return q % 2n === 0n ? q : q + sign;
  }
}

export class Money {
  private constructor(readonly minor: bigint, readonly currency: Currency) {
    Object.freeze(this);
  }

  static of(amount: string, currency: Currency): Money {
    const [n, d] = toRatio(amount);
    const scaled = n * 10n ** BigInt(MINOR_DIGITS[currency]);
    if (scaled % d !== 0n) throw new RangeError(`${amount} is more precise than ${currency} allows`);
    return new Money(scaled / d, currency);
  }

  static ofMinor(minor: bigint, currency: Currency): Money {
    return new Money(minor, currency);
  }

  static zero(currency: Currency): Money {
    return new Money(0n, currency);
  }

  plus(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minor + other.minor, this.currency);
  }

  minus(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minor - other.minor, this.currency);
  }

  times(factor: string, rounding: RoundingMode = "half-even"): Money {
    const [n, d] = toRatio(factor);
    return new Money(divide(this.minor * n, d, rounding), this.currency);
  }

  // Split by integer ratios; leftover minor units go to the first parts, so the sum is exact.
  allocate(ratios: readonly number[]): Money[] {
    if (ratios.length === 0 || ratios.some((r) => !Number.isInteger(r) || r < 0)) {
      throw new RangeError("Ratios must be non-negative integers");
    }
    const total = ratios.reduce((sum, r) => sum + BigInt(r), 0n);
    if (total === 0n) throw new RangeError("Ratios must not all be zero");

    const parts = ratios.map((r) => (this.minor * BigInt(r)) / total);
    let remainder = this.minor - parts.reduce((sum, p) => sum + p, 0n);
    const step = remainder < 0n ? -1n : 1n;
    for (let i = 0; remainder !== 0n; i = (i + 1) % parts.length) {
      if (ratios[i] === 0) continue;
      parts[i] = (parts[i] ?? 0n) + step;
      remainder -= step;
    }
    return parts.map((p) => new Money(p, this.currency));
  }

  equals(other: Money): boolean {
    return this.currency === other.currency && this.minor === other.minor;
  }

  compareTo(other: Money): -1 | 0 | 1 {
    this.assertSameCurrency(other);
    return this.minor < other.minor ? -1 : this.minor > other.minor ? 1 : 0;
  }

  get isNegative(): boolean { return this.minor < 0n; }

  toDecimal(): string {
    const digits = MINOR_DIGITS[this.currency];
    const abs = (this.minor < 0n ? -this.minor : this.minor).toString().padStart(digits + 1, "0");
    const whole = digits ? abs.slice(0, -digits) : abs;
    const fraction = digits ? "." + abs.slice(-digits) : "";
    return (this.minor < 0n ? "-" : "") + whole + fraction;
  }

  // Display only: Number() is exact enough for formatting realistic amounts, never for arithmetic.
  format(locale = "en-US"): string {
    const digits = MINOR_DIGITS[this.currency];
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: this.currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(Number(this.toDecimal()));
  }

  toString(): string { return `${this.toDecimal()} ${this.currency}`; }
  toJSON(): { amount: string; currency: Currency } { return { amount: this.toDecimal(), currency: this.currency }; }

  private assertSameCurrency(other: Money): void {
    if (other.currency !== this.currency) throw new CurrencyMismatchError(this.currency, other.currency);
  }
}
```

Now the problems from the start of this entry, one by one:

```typescript
// Exact sums: no floating-point drift.
const lines = [Money.of("0.10", "USD"), Money.of("0.20", "USD")];
const sum = lines.reduce((acc, m) => acc.plus(m), Money.zero("USD"));
console.log(sum.toString()); // "0.30 USD"

// Discounts and tax round once, by a named rule.
const subtotal = Money.of("19.99", "USD").times("3");       // 59.97 USD
const discount = subtotal.times("0.15");                      // 8.9955 -> 9.00 USD (half-even)
const taxed = subtotal.minus(discount).times("1.0825");       // 50.97 * 1.0825 = 55.175025 -> 55.18 USD
console.log(discount.toString(), taxed.format());             // "9.00 USD" "$55.18"

// Currencies with different minor units.
console.log(Money.of("1500", "JPY").minor);                   // 1500n, not 150000n
console.log(Money.of("12.345", "KWD").format("en-US"));       // "KWD 12.345"
// Money.of("12.345", "USD") throws: more precise than USD allows

// Splits never lose a cent.
const promo = Money.of("100.00", "USD").allocate([1, 1, 1]);
console.log(promo.map(String));                               // ["33.34 USD", "33.33 USD", "33.33 USD"]
const commission = Money.of("0.05", "USD").allocate([70, 30]);
console.log(commission.map(String));                          // ["0.04 USD", "0.01 USD"]

// Mixing currencies is an error, not a silent wrong total.
try {
  Money.of("50.00", "USD").plus(Money.of("20.00", "EUR"));
} catch (error) {
  console.log((error as Error).message);                      // "Cannot combine USD with EUR"
}
```

Currency conversion is deliberately not a method on `Money` that fetches a rate. It is a separate service that takes a rate explicitly, so the rate's source and timestamp can be recorded:

```typescript
interface ExchangeRate { from: Currency; to: Currency; rate: string; asOf: Date }

// Lives in the same module as Money, so it can reuse toRatio and divide.
function convert(amount: Money, rate: ExchangeRate, rounding: RoundingMode = "half-even"): Money {
  if (amount.currency !== rate.from) throw new CurrencyMismatchError(amount.currency, rate.from);
  const [n, d] = toRatio(rate.rate);
  const digitsDelta = MINOR_DIGITS[rate.to] - MINOR_DIGITS[rate.from];
  const numerator = amount.minor * n * 10n ** BigInt(Math.max(digitsDelta, 0));
  const denominator = d * 10n ** BigInt(Math.max(-digitsDelta, 0));
  return Money.ofMinor(divide(numerator, denominator, rounding), rate.to); // one rounding step
}

const yen = convert(Money.of("25.00", "USD"), { from: "USD", to: "JPY", rate: "151.37", asOf: new Date() });
console.log(yen.toString()); // "3784 JPY" (25 * 151.37 = 3784.25, rounded)
```

## When to use

- Your system stores, calculates, or displays monetary amounts: prices, invoices, payments, payroll, ledgers, budgets.
- Amounts in more than one currency can appear anywhere in the system, even rarely.
- You apply percentages, tax rates, discounts, or exchange rates that produce fractions of a minor unit.
- You split amounts across lines, installments, partners, or accounts and must preserve the total.
- Reconciliation with a payment provider, bank, or accounting system has to match to the cent.

## When to not use

- For non-monetary quantities with their own rules (weights, durations, percentages). Use a dedicated value object for each, such as a quantity type with a unit.
- For high-volume numerical analysis (risk simulations, price forecasting) where approximate floating-point results are acceptable and allocating objects is too slow. Convert to Money when results become amounts someone will pay.
- For fractional prices below the currency's minor unit, such as per-unit cloud pricing or fuel prices with tenths of a cent. Use an arbitrary-precision decimal "rate" type for those, and produce Money only when you compute a payable amount.
- As a way to hide currency conversion. If code needs to compare amounts in different currencies, make it call a conversion service explicitly.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Exact arithmetic; no floating-point drift | Every arithmetic operation allocates a new object |
| Currency mismatches fail loudly instead of producing wrong totals | Serialization, persistence, and API contracts need explicit mapping |
| Rounding is explicit, named, and consistent | Developers must learn not to unwrap to `number` for convenience |
| Allocation preserves totals exactly | Currency metadata (minor digits) must be maintained and occasionally updated |
| One place to implement formatting and parsing | `bigint` and decimal values do not mix freely with existing numeric code and libraries |

The central tension is between correctness and convenience. Plain numbers flow everywhere without friction and fail quietly, one cent at a time. A Money type adds friction at every boundary (JSON, database columns, charting libraries) and in exchange makes the most expensive classes of bugs impossible. The friction is lowest when you convert at the edges, as a request is parsed and as a response is written, and use Money exclusively everywhere in between.

## Implementation notes

- **Choose the representation.** Integer minor units (as in the example) are simple and fast; an arbitrary-precision decimal (`BigDecimal` in Java, `decimal` in C#, `decimal.Decimal` in Python) is more flexible for intermediate precision. Avoid JavaScript `number` for storage: it is exact for integers only up to 2^53 − 1, and not at all for most decimal fractions.
- **Store two columns.** Persist an amount column (an integer of minor units or a `DECIMAL` type) and a currency column, mapped with [Embedded Value](../embedded-value/). Never store money in a binary floating-point column.
- **Send strings over the wire.** Represent amounts in JSON as decimal strings or integer minor units with an explicit currency code, and document which. Many payment APIs use integer minor units; check each provider's rules for zero-decimal currencies.
- **Decide on rounding with the business.** Tax authorities and accounting policies specify rounding rules, sometimes per line and sometimes per invoice. Make the mode a parameter, not a hidden constant.
- **Round late.** Keep intermediate results unrounded (or use a higher-precision type) and round once at the point the amount becomes payable, so repeated rounding does not compound.
- **Allocation order matters.** The example gives leftover units to the first parts. If fairness matters across many runs, rotate the starting position or give leftovers to the largest ratios.
- **Treat currency metadata as data.** Minor-unit digits come from ISO 4217 and occasionally change; load them from a maintained source rather than scattering constants.
- **Consider branded types for wire formats.** A [Branded Type](../branded-type/) such as `MinorUnits` can keep raw integers from being mixed up at boundaries before they become Money.
- **Money under addition is a monoid per currency.** Zero is the identity and addition is associative, which makes summing collections and parallel aggregation safe. See [Monoid](../monoid/).

## Known uses

- The Java Money and Currency API, JSR 354, defines `MonetaryAmount` and `CurrencyUnit`; Moneta is its reference implementation.
- Joda-Money provides immutable `Money` and `BigMoney` classes for Java.
- Dinero.js is a JavaScript and TypeScript library for creating, calculating, and formatting immutable money objects.
- Ruby's Money gem, widely used in Rails applications, pairs an integer amount in minor units with a currency and supports allocation.
- Payment APIs such as Stripe's take amounts as integers in the currency's smallest unit and document zero-decimal currencies separately, which is the Money representation at a system boundary.

## Related patterns

- [Value Object](../value-object/): Money is the canonical value object; immutability, value equality, and validation all come from there.
- [Immutable Object](../immutable-object/): Money values are never modified, which makes them safe to share and cache.
- [Primitive Obsession](../primitive-obsession/): the smell Money cures, usually in its most costly form.
- [Replace Primitive with Object](../replace-primitive-with-object/): the refactoring that introduces Money in place of numbers.
- [Embedded Value](../embedded-value/): stores the amount and currency as columns of the owning row.
- [Branded Type](../branded-type/): a lighter, compile-time-only guard for raw amounts at boundaries.
- [Monoid](../monoid/): the algebraic structure that same-currency addition forms, useful for aggregation.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The original catalog entry, "Money", including allocation. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Money", catalog summary on martinfowler.com. <https://martinfowler.com/eaaCatalog/money.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Value objects, of which Money is the standard example.
- Kent Beck, *Test-Driven Development: By Example*, Addison-Wesley, 2002. Part I develops a multi-currency Money class test by test.
- JSR 354, "Money and Currency API", Java Community Process. <https://jcp.org/en/jsr/detail?id=354>
- Joda-Money project documentation. <https://www.joda.org/joda-money/>
- Python documentation, "decimal: Decimal fixed-point and floating-point arithmetic". <https://docs.python.org/3/library/decimal.html>
- Stripe documentation, "Supported currencies", including zero-decimal currencies. <https://docs.stripe.com/currencies>
- MDN Web Docs, "Intl.NumberFormat". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat>
- Wikipedia, "ISO 4217". <https://en.wikipedia.org/wiki/ISO_4217>
