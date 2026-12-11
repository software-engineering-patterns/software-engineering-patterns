---
title: Primitive Obsession
slug: primitive-obsession
category: code-smells
kind: code-smell
summary: Domain concepts such as money, identifiers, email addresses, and units are represented with bare strings and numbers instead of types of their own.
aliases:
  - Stringly Typed Code
tags:
  - refactoring
  - type-safety
  - domain-modeling
  - value-objects
related:
  - value-object
  - branded-type
  - parse-dont-validate
  - replace-primitive-with-object
  - data-clumps
  - money
  - magic-number
  - repeated-switches
---

# Primitive Obsession

## Summary

Primitive Obsession is the habit of representing domain ideas with the language's built-in types: a price as a `number`, a customer ID as a `string`, an email address as a `string`, an order status as a `string`, a distance as a `number` with the unit living in a comment. The code compiles, but the types say almost nothing, so the rules about those values (valid formats, allowed operations, units, currencies) end up scattered or missing. The cure is to give each concept a small type of its own and let it carry its rules.

## Symptoms

- Function signatures full of `string` and `number` where the parameter names do all the explaining: `transfer(fromAccountId: string, toAccountId: string, amount: number, currency: string)`.
- Validation of the same format (email, postal code, SKU, phone number) repeated at many entry points, often with slightly different regular expressions.
- Comments or naming conventions standing in for types: `timeoutMs`, `priceCents`, `weightKg`, `// ISO 4217 code`.
- Arithmetic that ignores meaning: adding amounts in different currencies, comparing a duration in seconds to one in milliseconds, rounding money with floating point.
- Type codes held in strings or numbers (`status: "pending" | "paid"` is better, but plain `string` is common), with switches on them in many places. See [Repeated Switches](../repeated-switches/).
- Bugs where two identifiers of different kinds were swapped: an order ID passed where a customer ID was expected. The compiler could not catch it because both were `string`.
- Utility modules with names like `stringUtils` or `moneyHelpers` that hold behavior which should belong to a domain type.

## Why it hurts

Types are the cheapest documentation and the cheapest test you will ever have. Primitive Obsession gives up both.

- **Invalid values flow freely.** A `string` can hold anything, so every function that receives an email address must either revalidate it or trust that someone did. In practice some paths forget, and malformed data reaches the database or the payment provider.
- **Mix-ups compile.** When IDs, amounts, and units share a primitive type, swapping them is a silent bug. The most famous example of unit confusion is the loss of NASA's [Mars Climate Orbiter](https://en.wikipedia.org/wiki/Mars_Climate_Orbiter) in 1999, when one piece of software produced impulse values in pound-force seconds and another consumed them as newton-seconds. Your stakes are lower, but the mechanism is the same.
- **Behavior has no home.** Money needs rounding rules, currency checks, and formatting. A `number` cannot hold those, so they spread across services and helpers, and each copy rounds slightly differently. That spread leads to [Shotgun Surgery](../shotgun-surgery/) when a rule changes.
- **Precision and representation leak.** Using floating-point `number` for money invites errors like `0.1 + 0.2 !== 0.3`. Once the representation is a bare primitive everywhere, changing it (to integer minor units, or to `bigint`) means touching every use.
- **The code hides the domain.** A reader seeing `(string, string, number, string)` learns nothing. A reader seeing `(AccountId, AccountId, Money)` learns the domain.

In short, Primitive Obsession gives up [type safety](https://en.wikipedia.org/wiki/Type_safety) exactly where your business rules live.

## Causes

- **Primitives are always at hand.** Writing `string` costs nothing; writing a class costs a few minutes and a name. Under pressure, the primitive wins every time.
- **Boundaries are primitive.** HTTP, JSON, SQL, and environment variables all speak in strings and numbers. Code that reads them keeps the primitive types unless someone converts deliberately.
- **A belief that small types are overhead.** Some developers see a one-field class as ceremony, or worry about performance. In TypeScript, a branded type costs nothing at run time.
- **Incremental requirements.** A price starts as a `number` in a single-currency shop. Two years later the shop sells in euros too, and the `number` is everywhere.
- **Type codes instead of types.** Representing variants as a string or integer code, rather than as distinct types or a [tagged union](https://en.wikipedia.org/wiki/Tagged_union), is a classic form of the smell.

## Example

A payments module for a marketplace pays out sellers. Everything is a primitive.

```typescript
interface Payout {
  sellerId: string;
  orderId: string;
  amount: number;   // dollars, or is it cents?
  currency: string; // "USD", "EUR", ...
  email: string;
}

function platformFee(amount: number): number {
  return Math.round(amount * 0.12 * 100) / 100; // 12%, rounded to cents
}

function createPayout(orderId: string, sellerId: string, gross: number, currency: string, email: string): Payout {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Invalid email");
  return { sellerId, orderId, amount: gross - platformFee(gross), currency, email };
}

function totalPaidOut(payouts: Payout[]): number {
  return payouts.reduce((sum, p) => sum + p.amount, 0); // adds USD to EUR without complaint
}

// Arguments swapped: sellerId and orderId are both strings, so this compiles.
const p = createPayout("seller_81", "ord_1042", 199.99, "USD", "shop@example.com");
```

Four problems hide in this short snippet. `orderId` and `sellerId` were swapped at the call site and nothing noticed. `amount` is floating-point dollars, so fees can drift by a cent. `totalPaidOut` happily adds dollars to euros. And the email regular expression is one of several in the codebase; the seller-signup module uses a different one.

The refactoring applies [Replace Primitive with Object](../replace-primitive-with-object/) to money and email, and uses a [Branded Type](../branded-type/) for identifiers, which costs nothing at run time.

```typescript
// Identifiers: zero-cost nominal types.
declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };
export type SellerId = Brand<string, "SellerId">;
export type OrderId = Brand<string, "OrderId">;

export const SellerId = (raw: string): SellerId => {
  if (!raw.startsWith("seller_")) throw new Error(`Not a seller id: ${raw}`);
  return raw as SellerId;
};
export const OrderId = (raw: string): OrderId => {
  if (!raw.startsWith("ord_")) throw new Error(`Not an order id: ${raw}`);
  return raw as OrderId;
};

// Money: integer minor units plus a currency, with the rules inside.
export type Currency = "USD" | "EUR" | "GBP";

export class Money {
  private constructor(readonly minorUnits: number, readonly currency: Currency) {}

  static of(minorUnits: number, currency: Currency): Money {
    if (!Number.isSafeInteger(minorUnits)) throw new Error("Money must be a whole number of minor units");
    return new Money(minorUnits, currency);
  }

  static zero(currency: Currency): Money {
    return new Money(0, currency);
  }

  plus(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minorUnits + other.minorUnits, this.currency);
  }

  minus(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minorUnits - other.minorUnits, this.currency);
  }

  percent(rate: number): Money {
    return new Money(Math.round((this.minorUnits * rate) / 100), this.currency);
  }

  format(locale = "en-US"): string {
    return new Intl.NumberFormat(locale, { style: "currency", currency: this.currency }).format(this.minorUnits / 100);
  }

  private assertSameCurrency(other: Money): void {
    if (other.currency !== this.currency) throw new Error(`Cannot combine ${this.currency} with ${other.currency}`);
  }
}

// Email: parsed once, trusted afterwards.
export class EmailAddress {
  private constructor(readonly value: string) {}

  static parse(raw: string): EmailAddress {
    const trimmed = raw.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed)) throw new Error(`Invalid email: ${raw}`);
    return new EmailAddress(trimmed);
  }

  toString(): string {
    return this.value;
  }
}

interface Payout { sellerId: SellerId; orderId: OrderId; net: Money; email: EmailAddress }

const PLATFORM_FEE_PERCENT = 12;

function createPayout(orderId: OrderId, sellerId: SellerId, gross: Money, email: EmailAddress): Payout {
  return { sellerId, orderId, net: gross.minus(gross.percent(PLATFORM_FEE_PERCENT)), email };
}

function totalPaidOut(payouts: Payout[], currency: Currency): Money {
  return payouts.reduce((sum, p) => sum.plus(p.net), Money.zero(currency)); // throws on mixed currencies
}

// Usage: raw input is converted once, at the edge.
const payout = createPayout(
  OrderId("ord_1042"),
  SellerId("seller_81"),
  Money.of(19_999, "USD"),
  EmailAddress.parse("Shop@Example.com"),
);
console.log(payout.net.format()); // "$175.99"

// createPayout(SellerId("seller_81"), OrderId("ord_1042"), ...) is now a compile error.
```

Each concept now carries its own rules. Swapped IDs fail at compile time. Money is integer cents, so 12 percent of $199.99 rounds once, in one place, to $24.00, and the net is $175.99. Mixing currencies throws instead of producing a meaningless sum. The email is normalized and validated exactly once, at the edge, which is the core idea behind [Parse, Don't Validate](../parse-dont-validate/): once you hold an `EmailAddress`, you never have to check it again.

You do not need a class for everything. Use a branded type when the concept has no behavior beyond identity (most IDs). Use a class or an immutable object with functions when it has rules and operations (money, email, date ranges). Use a union of string literals for a small closed set of codes, and promote it to polymorphic types when behavior starts to vary by code.

## Refactorings that help

- [Replace Primitive with Object](../replace-primitive-with-object/): the primary cure. Wrap the primitive in a small class, then move the behavior that uses it into that class. In the first edition of *Refactoring* this appeared as Replace Data Value with Object.
- [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/): when a primitive type code drives different behavior, turn the codes into types.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): the natural follow-up once type codes have become types.
- [Extract Class](../extract-class/) and [Introduce Parameter Object](../introduce-parameter-object/): when several primitives travel together (amount and currency, for example), they are a [Data Clump](../data-clumps/) as well, and should become one object.
- [Replace Magic Literal](../replace-magic-literal/): give names to the literal values that primitives tend to attract, such as `0.12` or `"USD"`.

## When to use

These are the situations where tolerating the smell is a reasonable choice.

- At system boundaries, primitives are the right representation. JSON payloads, database rows, URL parameters, and log fields should stay primitive; convert into domain types as soon as the data crosses into your code, and back out as late as possible.
- The value has no rules and no behavior, and appears in one or two places. A display label or a free-text note is a `string`, and wrapping it adds nothing.
- Performance-critical numeric code (geometry, signal processing, game physics) where allocating objects in a tight loop has a measured cost. TypeScript branded types avoid the cost while keeping some safety.
- Short-lived scripts and prototypes, where the code will be thrown away before the lack of types can hurt.

## When to not use

These are the situations where you should fix the smell rather than live with it.

- Money, quantities with units, and durations. These cause costly bugs when mishandled, and the rules (rounding, currency, conversion) are subtle enough to deserve one home.
- Identifiers of different entities that flow through the same functions. A swapped ID can charge the wrong customer or leak data across tenants.
- Values with a validated format (email, phone number, IBAN, SKU) that enter the system through more than one path.
- Type codes that several modules switch on.
- Any primitive whose meaning you currently explain with a suffix (`Ms`, `Cents`, `Kg`) or a comment.

## Related patterns

- [Value Object](../value-object/): the design pattern that cures this smell: a small, immutable type defined by its value and carrying its own rules.
- [Branded Type](../branded-type/): a TypeScript technique for nominal typing at zero run-time cost, ideal for identifiers.
- [Parse, Don't Validate](../parse-dont-validate/): convert raw input into a precise type once, at the boundary, so the rest of the code can rely on it.
- [Money](../money/): the classic value object for monetary amounts, from Fowler's *Patterns of Enterprise Application Architecture*.
- [Data Clumps](../data-clumps/): several values that belong together. Primitive Obsession is one value that wants a type; Data Clumps is a group that wants one.
- [Magic Number](../magic-number/): an unexplained literal. Related because primitives attract literals, but a named constant still leaves the type problem unsolved.
- [Repeated Switches](../repeated-switches/): the common consequence of keeping type codes as primitives.

## References and further reading

- Martin Fowler, with contributions by Kent Beck, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code". <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Replace Primitive with Object", refactoring catalog. <https://refactoring.com/catalog/replacePrimitiveWithObject.html>
- Martin Fowler, "ValueObject", martinfowler.com. <https://martinfowler.com/bliki/ValueObject.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, "Money". <https://martinfowler.com/eaaCatalog/money.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003.
- Ward Cunningham, "The CHECKS Pattern Language of Information Integrity", 1994, including the Whole Value pattern. <https://c2.com/ppr/checks.html>
- Alexis King, "Parse, don't validate", 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. <https://www.informit.com/store/refactoring-workbook-9780321109293>
- Wikipedia, "Mars Climate Orbiter". <https://en.wikipedia.org/wiki/Mars_Climate_Orbiter>
