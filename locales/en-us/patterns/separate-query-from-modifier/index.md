---
title: Separate Query from Modifier
slug: separate-query-from-modifier
category: refactorings
kind: refactoring
summary: Split a function that both returns a value and changes state into a side-effect-free query and a separate modifier, so callers can ask without accidentally acting.
aliases: []
tags:
  - refactoring
  - api-design
  - side-effects
  - functions
related:
  - command-query-separation
  - command-query-responsibility-segregation
  - extract-function
  - pure-function
  - change-function-declaration
  - remove-flag-argument
  - principle-of-least-astonishment
---

# Separate Query from Modifier

## Summary

Separate Query from Modifier takes a function that does two things at once, answering a question and changing something, and splits it into two: a query that returns the answer and has no observable [side effects](https://en.wikipedia.org/wiki/Side_effect_(computer_science)), and a modifier that makes the change. Callers that only want the answer call the query and stop worrying. It is the refactoring that brings code into line with Bertrand Meyer's [Command-Query Separation](../command-query-separation/) principle, and it appears in the "Refactoring APIs" chapter of Martin Fowler's *Refactoring*.

## Motivation

A function that returns a value looks like a question. Developers call questions freely: in a dashboard, in a log statement, in a test assertion, twice in a row because it is convenient. When the question also does something (sends an email, increments a counter, consumes an item from a queue), those innocent calls become bugs.

Fowler's rule of thumb is that any function that returns a value should not have observable side effects. "Observable" matters. Caching a computed result, logging for debugging, or lazily initializing a field are not observable to callers in a way they care about. Sending a reminder email, writing a row, or changing what the next call returns are.

Once a function is a pure query, a lot of things get easier:

- You can call it as often as you like, from anywhere, in any order.
- You can move calls around, cache results, or delete a call whose result is unused, all without changing behavior.
- You can test it with plain input and output, without mocks for the email service.
- Readers can trust the name. `totalOverdue()` that sends emails violates the [Principle of Least Astonishment](../principle-of-least-astonishment/).

The modifier side also gets clearer. A function that returns nothing announces "I am here to change something", and reviewers look at its call sites with that in mind.

This refactoring is about individual functions. [Command Query Responsibility Segregation](../command-query-responsibility-segregation/) (CQRS) is a different, much larger idea that applies the same split to whole models and data stores, with separate read and write models. You can apply Separate Query from Modifier a hundred times in a codebase that has nothing to do with CQRS.

## Mechanics

These are Fowler's steps. Test after each.

1. **Copy the function and name the copy as a query.** Look at what the function returns. If it returns a total, call the copy `totalOverdueCents`; if it returns the first match, call it `findFirstMiscreant`. A name that reads as a noun or a question is a good sign.
2. **Remove every side effect from the new query function.**
3. **Run static checks** (in TypeScript, the compiler and linter).
4. **Find each call of the original function.** If the call uses the return value, replace it with a call to the query, then insert a call to the original function on the next line. Test after each call site.
5. **Remove the return value from the original function.** Change its return type to `void` and delete the `return` expressions. [Change Function Declaration](../change-function-declaration/) applies if you also rename it to read as a command.
6. **Test.**
7. **Tidy up duplication.** The modifier often repeats the query's search logic. Have the modifier call the query, or extract the shared part with [Extract Function](../extract-function/).

Step 4 is where you discover how many callers wanted only the answer. Often several of the newly inserted modifier calls turn out to be unwanted, and deleting them fixes bugs that nobody had diagnosed.

## Example

**Before.** A billing module has a function that finds overdue invoices, sends each customer a reminder, and returns the total overdue amount.

```typescript
interface Invoice {
  id: string;
  customerEmail: string;
  amountCents: number;
  dueDate: Date;
  paid: boolean;
  lastReminderAt?: Date;
}

interface Mailer {
  send(to: string, subject: string, body: string): Promise<void>;
}

export async function checkOverdueInvoices(
  invoices: Invoice[],
  mailer: Mailer,
  now: Date,
): Promise<number> {
  let total = 0;
  for (const inv of invoices) {
    if (!inv.paid && inv.dueDate < now) {
      total += inv.amountCents;
      await mailer.send(inv.customerEmail, `Invoice ${inv.id} is overdue`, "Please pay at your earliest convenience.");
      inv.lastReminderAt = now;
    }
  }
  return total;
}
```

The nightly job calls it to send reminders and log the total. Then the finance dashboard team needed the overdue total, found this function, and called it on every page load. Customers started getting a reminder each time someone in finance refreshed the dashboard.

**Step 1 to 3: a pure query.** Copy, rename, strip side effects. It no longer needs the mailer, it is synchronous, and it takes `readonly` input to make the promise explicit.

```typescript
export function overdueInvoices(invoices: readonly Invoice[], now: Date): Invoice[] {
  return invoices.filter((inv) => !inv.paid && inv.dueDate < now);
}

export function totalOverdueCents(invoices: readonly Invoice[], now: Date): number {
  return overdueInvoices(invoices, now).reduce((sum, inv) => sum + inv.amountCents, 0);
}
```

Splitting out `overdueInvoices` anticipates step 7: the modifier needs the same selection.

**Step 4: update callers.** Both callers load invoices through a repository and log through a logger, declared here so the snippets type-check:

```typescript
interface InvoiceRepository {
  openInvoices(): Promise<Invoice[]>;
  recordReminder(invoiceId: string, at: Date): Promise<void>;
}
declare const invoiceRepo: InvoiceRepository;
declare const mailer: Mailer;
declare const logger: { info(message: string): void };
```

The dashboard only wants the number:

```typescript
// Dashboard: before, this sent emails on every refresh.
const overdue = totalOverdueCents(await invoiceRepo.openInvoices(), new Date());
```

The nightly job wants both, so it gets the query and then the original:

```typescript
const now = new Date();
const invoices = await invoiceRepo.openInvoices();
const total = totalOverdueCents(invoices, now);
await checkOverdueInvoices(invoices, mailer, now);
logger.info(`Overdue total: ${(total / 100).toFixed(2)}`);
```

**Steps 5 to 7: a pure modifier.** Remove the return value, rename it to read as a command, and reuse the query for selection.

```typescript
export async function sendOverdueReminders(
  invoices: readonly Invoice[],
  mailer: Mailer,
  now: Date,
): Promise<void> {
  for (const inv of overdueInvoices(invoices, now)) {
    await mailer.send(inv.customerEmail, `Invoice ${inv.id} is overdue`, "Please pay at your earliest convenience.");
    await invoiceRepo.recordReminder(inv.id, now);
  }
}
```

**After.** The nightly job now reads as two statements with two clear purposes:

```typescript
const now = new Date();
const invoices = await invoiceRepo.openInvoices();
await sendOverdueReminders(invoices, mailer, now);
logger.info(`Overdue total: ${(totalOverdueCents(invoices, now) / 100).toFixed(2)}`);
```

You can unit test `totalOverdueCents` with an array literal and a fixed date. You can test `sendOverdueReminders` with a fake mailer and check exactly which emails went out. And nobody can send emails by asking a question. As a bonus, the modifier persists the reminder through the repository instead of mutating the input object, which removes a second hidden side effect.

## When to use

- **When a function returns a value and also changes state that callers can observe.** That combination is the target of this refactoring.
- **When callers call a function only for its return value.** If some call sites ignore the side effect, or worse, do not know about it, separate them.
- **When a test needs mocks just to check a calculation.** Pulling the calculation into a query lets you test it without the side-effect machinery.
- **When the same function is called twice in a row "to be safe".** Repeated calls are harmless only for queries; make sure it is one.
- **When you want to cache or memoize a result.** You can only cache what has no side effects.

## When to not use

- **When the combination must be atomic.** `Array.prototype.pop`, `Map.prototype.delete` returning a boolean, an SQL `UPDATE ... RETURNING`, or a queue's "take next job" combine reading and writing on purpose. Splitting them creates a check-then-act [race condition](https://en.wikipedia.org/wiki/Race_condition): two workers both query "next job is 42", then both claim it. Keep the combined operation, name it as a command (`claimNextJob`), and document that it returns what it changed.
- **When the return value describes the effect.** A modifier that returns the created entity's ID, the number of rows updated, or a success flag is reporting on the change, not answering an independent question. Fowler accepts this; Meyer's strict form of the principle does not, but most codebases find it pragmatic.
- **When the side effect is not observable.** Lazy initialization, memoization, metrics counters, and debug logging do not change what callers see. Leave them inside the query.
- **When splitting doubles an expensive operation.** If the query and the modifier both scan a million records, the nightly job now scans twice. Pass the query's result into the modifier, as the example does with `invoices`, or keep them combined in that one hot path.
- **When the fluent interface is the point.** Builders and chained APIs return `this` from modifiers. That return is for chaining, not a query, and is fine.

## Related patterns

- [Command-Query Separation](../command-query-separation/): the principle; this refactoring is how you apply it to existing code.
- [Command Query Responsibility Segregation](../command-query-responsibility-segregation/): an architectural pattern that splits whole read and write models, far beyond a single function.
- [Pure Function](../pure-function/): the query you extract is often pure, or close to it.
- [Extract Function](../extract-function/): used to share selection logic between the new query and the modifier.
- [Change Function Declaration](../change-function-declaration/): rename the modifier so its name reads as a command.
- [Remove Flag Argument](../remove-flag-argument/): another API refactoring that splits one function into two with clearer purposes.
- [Principle of Least Astonishment](../principle-of-least-astonishment/): a query with hidden effects is the definition of surprising.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 11, "Refactoring APIs", opens with Separate Query from Modifier. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Separate Query from Modifier", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/separateQueryFromModifier.html>
- Martin Fowler, "CommandQuerySeparation", martinfowler.com, 2005. A short discussion of the principle and the exceptions Fowler accepts, such as stack pop. <https://martinfowler.com/bliki/CommandQuerySeparation.html>
- Bertrand Meyer, *Object-Oriented Software Construction*, 2nd edition, Prentice Hall, 1997. The origin of the Command-Query Separation principle.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition, Addison-Wesley, 1999. The original entry under the same name.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. Chapter 3, "Functions", discusses side effects and command query separation.
- Greg Young, "CQRS Documents", 2010, and Martin Fowler, "CQRS", martinfowler.com, 2011, for the architectural pattern that shares the name. <https://martinfowler.com/bliki/CQRS.html>
- Wikipedia, "Command-query separation". <https://en.wikipedia.org/wiki/Command%E2%80%93query_separation>
