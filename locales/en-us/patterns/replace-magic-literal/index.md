---
title: Replace Magic Literal
slug: replace-magic-literal
category: refactorings
kind: refactoring
summary: Give an unexplained number or string in the code a name by replacing it with a well-named constant (or a typed set of constants), so readers see what it means and changes happen in one place.
aliases:
  - Replace Magic Number with Symbolic Constant
  - Replace Magic Number
tags:
  - refactoring
  - readability
  - constants
  - naming
related:
  - magic-number
  - extract-variable
  - replace-primitive-with-object
  - primitive-obsession
  - duplicated-code
  - inline-variable
  - rename-variable
  - shotgun-surgery
---

# Replace Magic Literal

## Summary

Replace Magic Literal takes a literal value in the code whose meaning is not obvious, such as `14`, `0.0725`, or `"PD"`, and replaces it with a named [constant](https://en.wikipedia.org/wiki/Constant_(computer_programming)) that says what the value is for. In the first edition of Martin Fowler's *Refactoring* the move was called Replace Magic Number with Symbolic Constant; the second edition renamed it Replace Magic Literal because strings, dates, and status codes cause the same trouble as numbers. It is the standard cure for the [Magic Number](../magic-number/) smell, and one of the cheapest refactorings you can do.

## Motivation

A [magic number](https://en.wikipedia.org/wiki/Magic_number_(programming)) is a literal that carries a meaning the code does not state. When you read `if (daysOverdue > 14)`, you know the comparison but not the rule. Is 14 the grace period for a late invoice? The length of a trial? A legal limit that differs by country? The author knew; the reader has to guess, ask, or search the commit history.

Naming the value fixes three problems at once:

- **It states intent.** `daysOverdue > PAYMENT_GRACE_PERIOD_DAYS` reads as a business rule. The reader no longer reverse-engineers meaning from a bare number.
- **It removes hidden duplication.** The same 14 usually appears in several places: the dunning job, the reminder email, the account status page. When the business changes the grace period to 10 days, you change one line instead of hunting every 14 in the codebase and deciding which ones are the grace period and which are something else. Scattered literals are a quiet form of [Duplicated Code](../duplicated-code/), and changing them is a classic case of [Shotgun Surgery](../shotgun-surgery/).
- **It separates equal values that mean different things.** Two literals with the same value but different meanings are the dangerous case. If the grace period and the "number of days to keep a draft invoice" are both 14 today, a global search-and-replace will break one of them tomorrow. Two named constants with the same value keep the meanings apart.

Strings deserve the same attention as numbers. Status codes such as `"PD"` and `"ACT"`, header names, event types, and feature flag keys are all magic literals. A typo in one (`"past_due"` versus `"pastDue"`) compiles fine and fails silently at runtime. In TypeScript, replacing those strings with a constant object and a literal union type turns the typo into a compile error, which is a bigger win than the readability alone.

Not every literal is magic. `0` as the start of a sum, `1` as an increment, `100` in a percentage calculation, and `24 * 60 * 60 * 1000` written out as an expression are usually clear in context. Fowler's own advice in the second edition is to apply this refactoring when the meaning of the literal is not obvious, and to leave well-known values alone. A constant named `ONE` or `ZERO` adds nothing.

## Mechanics

1. **Find a literal whose meaning is not obvious.** Read the surrounding code and decide what the value represents in the domain. If you cannot say it in a few words, ask before naming it: a wrong name is worse than a bare number.
2. **Declare a constant with a name that states the meaning, not the value.** `PAYMENT_GRACE_PERIOD_DAYS = 14`, never `FOURTEEN = 14`. Include the unit in the name or the type when the unit is ambiguous (days, cents, milliseconds, percent).
3. **Choose where the constant lives.** Put it next to the code that owns the rule: module scope in the file that uses it, a domain module when several modules share it, or configuration when the value really varies between environments. Export it only if another module needs it.
4. **Replace each occurrence that has the same meaning.** Search for the literal and inspect every hit. Replace only the ones that mean the same thing; leave others alone or give them their own constants.
5. **Compile and run the tests** after each replacement or small group of replacements.
6. **For a family of related string literals, introduce a typed set.** In TypeScript, an object declared `as const` plus a derived union type (or a string union on its own) gives you autocomplete and compile-time checking for status codes and event names.
7. **Consider a stronger move.** If the literal travels with behavior (formatting, validation, conversion between units), a constant is only the first step. Continue with [Replace Primitive with Object](../replace-primitive-with-object/).

## Example

A subscription billing service decides what to do with unpaid invoices. The rules are correct, and the people who wrote them have since left.

```typescript
interface Invoice {
  id: string;
  accountId: string;
  amountCents: number;
  dueDate: Date;
  status: string;
}

export function assessInvoice(invoice: Invoice, now: Date): { status: string; feeCents: number } {
  const daysOverdue = Math.floor((now.getTime() - invoice.dueDate.getTime()) / 86_400_000);

  if (invoice.status === "PD" || daysOverdue <= 14) {
    return { status: invoice.status, feeCents: 0 };
  }
  if (daysOverdue > 60) {
    return { status: "SUSP", feeCents: Math.min(Math.round(invoice.amountCents * 0.015), 5_000) };
  }
  return { status: "OVD", feeCents: Math.min(Math.round(invoice.amountCents * 0.015), 5_000) };
}

export function shouldSendReminder(invoice: Invoice, now: Date): boolean {
  const daysOverdue = Math.floor((now.getTime() - invoice.dueDate.getTime()) / 86_400_000);
  return invoice.status === "OVD" && daysOverdue % 7 === 0 && daysOverdue <= 60;
}
```

Count the questions a new reader has. What is 86,400,000? What do `"PD"`, `"SUSP"`, and `"OVD"` stand for, and which other values can `status` hold? Is 0.015 a late fee rate, a tax, or a processor surcharge? Is 5,000 cents a cap on the fee, and is it the same rule in both branches? Is the 60 in `shouldSendReminder` the same 60 as in `assessInvoice`, so that changing one requires changing the other?

**Step 1: name the numbers by meaning.** Each constant goes at module scope, with the unit in the name.

```typescript
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const PAYMENT_GRACE_PERIOD_DAYS = 14;
const SUSPENSION_THRESHOLD_DAYS = 60;
const REMINDER_INTERVAL_DAYS = 7;

const LATE_FEE_RATE = 0.015; // 1.5% of the invoice amount
const LATE_FEE_CAP_CENTS = 5_000;
```

`MS_PER_DAY` is written as an expression on purpose: the arithmetic explains itself, and the name explains why you need it. The suspension threshold and the reminder cutoff turned out to be the same rule (stop reminding once the account is suspended), so both uses now share one constant. If they had been different rules that happened to share the value 60, they would get two constants.

**Step 2: replace the status strings with a typed set.** This is where TypeScript pays you back. The bare `string` type let any value through; a literal union does not.

```typescript
export const InvoiceStatus = {
  Open: "OPEN",
  Paid: "PD",
  Overdue: "OVD",
  Suspended: "SUSP",
} as const;

export type InvoiceStatus = (typeof InvoiceStatus)[keyof typeof InvoiceStatus];
```

The stored values (`"PD"`, `"OVD"`) stay the same, because a database column or an external API probably depends on them. Only the code gains names. A `const` object with a derived union is a common alternative to a TypeScript [enum](https://www.typescriptlang.org/docs/handbook/enums.html): it has no extra runtime semantics, works with `isolatedModules` and type-stripping tools, and the union type rejects typos at compile time.

**After.** The rules now read as rules.

```typescript
interface Invoice {
  id: string;
  accountId: string;
  amountCents: number;
  dueDate: Date;
  status: InvoiceStatus;
}

function daysOverdue(invoice: Invoice, now: Date): number {
  return Math.floor((now.getTime() - invoice.dueDate.getTime()) / MS_PER_DAY);
}

function lateFeeCents(invoice: Invoice): number {
  return Math.min(Math.round(invoice.amountCents * LATE_FEE_RATE), LATE_FEE_CAP_CENTS);
}

export function assessInvoice(
  invoice: Invoice,
  now: Date,
): { status: InvoiceStatus; feeCents: number } {
  const overdue = daysOverdue(invoice, now);

  if (invoice.status === InvoiceStatus.Paid || overdue <= PAYMENT_GRACE_PERIOD_DAYS) {
    return { status: invoice.status, feeCents: 0 };
  }
  const status = overdue > SUSPENSION_THRESHOLD_DAYS ? InvoiceStatus.Suspended : InvoiceStatus.Overdue;
  return { status, feeCents: lateFeeCents(invoice) };
}

export function shouldSendReminder(invoice: Invoice, now: Date): boolean {
  const overdue = daysOverdue(invoice, now);
  return (
    invoice.status === InvoiceStatus.Overdue &&
    overdue % REMINDER_INTERVAL_DAYS === 0 &&
    overdue <= SUSPENSION_THRESHOLD_DAYS
  );
}
```

And the usage:

```typescript
const result = assessInvoice(
  {
    id: "INV-2209",
    accountId: "acct_481",
    amountCents: 129_900,
    dueDate: new Date("2026-09-01T00:00:00Z"),
    status: InvoiceStatus.Open,
  },
  new Date("2026-10-15T00:00:00Z"),
);
console.log(result); // { status: "OVD", feeCents: 1949 }

// assessInvoice({ ...invoice, status: "OVERDUE" }, now);
// Error: Type '"OVERDUE"' is not assignable to type 'InvoiceStatus'.
```

Notice that the refactoring also exposed duplication (the fee formula and the day calculation), which [Extract Function](../extract-function/) then removed. That is typical: once values have names, the structure around them becomes visible.

A linter can keep new magic numbers out. ESLint's `no-magic-numbers` rule and its typescript-eslint extension flag numeric literals outside an allow list. Use them with a short allow list (`0`, `1`, `-1`, `100`) and ignore test files, or the rule produces more noise than value.

## When to use

- **When a reader has to ask "what is this number?"** If understanding a literal requires a comment, a search, or a question to a colleague, name it.
- **When the same value with the same meaning appears in more than one place.** One constant turns a multi-file change into a one-line change.
- **When equal literals mean different things.** Give each meaning its own constant so that changing one rule cannot break the other.
- **When a string literal acts as a code or key.** Status codes, event names, role names, and cache keys benefit from a typed set of constants that the compiler can check.
- **When a unit is ambiguous.** `timeout: 30` could be seconds or milliseconds. `REQUEST_TIMEOUT_MS = 30_000` cannot.

## When to not use

- **When the literal is self-explanatory.** `items.length === 0`, `index + 1`, `percent / 100`, and `Math.PI * 2` need no names. A constant called `ZERO` is noise.
- **When the only name you can find restates the value.** `const SIXTY = 60` or `const DEFAULT_VALUE = 60` hides the literal without explaining it. Find out what the value means first.
- **In tests, for example data.** In a test, `amountCents: 129_900` is clearer inline than behind a constant, because the reader wants to see the actual input next to the expected output. Name test values only when they encode a rule (the threshold you are testing around).
- **When the value really is configuration.** A value that differs between environments or customers belongs in configuration or a database, not in a constant. A constant is the right step only for values that change with a code release.
- **When the literal needs behavior, not a name.** If every use of a currency code or a percentage also formats, validates, or converts it, a constant only relocates the problem. Use [Replace Primitive with Object](../replace-primitive-with-object/) and see [Primitive Obsession](../primitive-obsession/).
- **When the constant would live far from its single use.** A one-off value used in a single function can be a well-named local (see [Extract Variable](../extract-variable/)) rather than a module-level export in a shared `constants.ts` file that nobody owns.

A word on that `constants.ts` file: a single module holding every constant in the system is a common result of applying this refactoring mechanically. It groups values by kind (they are all constants) instead of by meaning, so it couples unrelated features and gives no hint of who owns each value. Keep constants with the code whose rules they express.

## Inverse refactoring

There is no named inverse, but inlining a constant is sometimes right. If a constant's name adds nothing (`MAX_RETRIES_THREE = 3`), or if it has only one use and the context makes the value obvious, replace the constant with its literal, the same way [Inline Variable](../inline-variable/) removes a local that does not earn its keep. If a constant's name is merely unclear, [Rename Variable](../rename-variable/) is the better move.

## Related patterns

- [Magic Number](../magic-number/): the code smell this refactoring removes.
- [Extract Variable](../extract-variable/): the local-scope sibling; name an expression inside one function rather than a value shared across a module.
- [Replace Primitive with Object](../replace-primitive-with-object/): the next step when a named value also needs validation, formatting, or arithmetic rules.
- [Primitive Obsession](../primitive-obsession/): the broader smell of using raw numbers and strings for domain concepts.
- [Duplicated Code](../duplicated-code/): repeated literals are duplication that a text search hides.
- [Shotgun Surgery](../shotgun-surgery/): what changing an unnamed, repeated value feels like.
- [Inline Variable](../inline-variable/): undo a constant whose name adds nothing.
- [Rename Variable](../rename-variable/): fix a constant whose name restates its value.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Contains Replace Magic Literal, with the advice to apply it only when the meaning of the literal is not obvious. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Replace Magic Literal", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/replaceMagicLiteral.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original Replace Magic Number with Symbolic Constant.
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004. Chapter 12, "Fundamental Data Types", discusses avoiding magic numbers and magic strings.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. Lists "Replace Magic Numbers with Named Constants" among its heuristics.
- Andrew Hunt and David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999. The DRY (don't repeat yourself) principle, which scattered literals violate.
- ESLint documentation, "no-magic-numbers". <https://eslint.org/docs/latest/rules/no-magic-numbers>
- typescript-eslint documentation, "no-magic-numbers". <https://typescript-eslint.io/rules/no-magic-numbers/>
- TypeScript Handbook, "Enums", including the comparison with `as const` objects. <https://www.typescriptlang.org/docs/handbook/enums.html>
- Wikipedia, "Magic number (programming)". <https://en.wikipedia.org/wiki/Magic_number_(programming)>
