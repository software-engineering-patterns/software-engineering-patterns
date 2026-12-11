---
title: Rename Field
slug: rename-field
category: refactorings
kind: refactoring
summary: Change the name of a field in a record, class, or data structure so that it says what the data means, updating every reader and writer, including those outside the codebase.
aliases: []
tags:
  - refactoring
  - naming
  - data
  - api-evolution
related:
  - rename-variable
  - change-function-declaration
  - encapsulate-record
  - mysterious-name
  - expand-and-contract
  - tolerant-reader
  - ubiquitous-language
  - versioned-database-migrations
---

# Rename Field

## Summary

Rename Field changes the name of a property on a record, class, or other data structure so that the name says what the data means. Inside a single TypeScript codebase, an editor's rename command does most of the work. The difficulty grows with how far the field has traveled: into JSON payloads, database columns, message schemas, analytics queries, and other teams' code. Martin Fowler covers it in the "Organizing Data" chapter of the second edition of *Refactoring*, where the mechanics for widely used records go through [Encapsulate Record](../encapsulate-record/) so the rename can happen in stages.

## Motivation

Data structures shape how people think about a program. Fowler makes this point by quoting Fred Brooks's observation that the tables (the data) reveal a system more than its flowcharts (the code). A field name is read far more often than it is written, in code, in logs, in database consoles, in API documentation, and in conversations. When the name is wrong, every one of those readers pays.

Field names go wrong in predictable ways:

- **The meaning shifted.** A field called `date` on an invoice started as the issue date; after a billing change, the code started storing the due date there. Everyone who reads `invoice.date` now has to know the history.
- **The name was always vague.** `status`, `type`, `value`, `flag`, and `data` say nothing about what they hold. They are field-level instances of [Mysterious Name](../mysterious-name/).
- **The vocabulary changed.** The business now says "customer" where the code says `client`, or "fulfillment center" where the code says `warehouse`. Domain-Driven Design calls the shared vocabulary of developers and domain experts the [Ubiquitous Language](../ubiquitous-language/); field names that disagree with it cause translation errors in every conversation.
- **Units are missing.** `timeout`, `amount`, and `weight` invite bugs that `timeoutMs`, `amountCents`, and `weightKg` prevent. The [Mars Climate Orbiter](https://en.wikipedia.org/wiki/Mars_Climate_Orbiter) was lost because one team's software produced impulse values in pound-force seconds while another's expected newton-seconds; a unit in the name is a cheap defense.
- **Abbreviations from another era.** `cust_nm` and `ord_dt` were reasonable when column names were limited to a few characters. They no longer are.

Renaming a field is also a design tool. If you cannot find a good name, the field may hold two things, or the record may be missing a concept. Trying to rename is often how you discover that.

## Mechanics

The right mechanics depend on the field's reach. Work out which of these three cases you are in before you start.

**Case 1: the field is used only inside code you control and compile together.** This is most fields in an application.

1. Use your editor's rename symbol command (F2 in Visual Studio Code, Shift+F6 in WebStorm). TypeScript's language service renames the property declaration and every typed access, including object literals checked against the type and destructuring patterns.
2. Search for string-based access the type system cannot see: `record["oldName"]`, `keyof` unions written as string literals, test fixtures in JSON files, mapping configuration for an object-relational mapper (ORM), and validation schemas.
3. Run the type checker and the tests.

**Case 2: the record is widely used, or you want to rename in small steps.** These are Fowler's mechanics.

1. If the record is not already encapsulated, apply [Encapsulate Record](../encapsulate-record/) so that all access goes through accessors.
2. Rename the private field inside the class and update the accessors to use it. Run the tests.
3. If the constructor takes the old name as a parameter, use [Change Function Declaration](../change-function-declaration/) to rename it.
4. Rename the accessors. Run the tests.

Encapsulation lets you rename the internal field first and the public name later, each as a small, safe step, and lets you keep an old accessor as a deprecated alias for a while.

**Case 3: the field crosses a boundary.** It appears in a public API, a message on a queue, a database column, a file format, or a cache. Here, code you cannot recompile reads or writes the old name, possibly for months. Use [Expand and Contract](../expand-and-contract/), also called parallel change:

1. **Expand.** Add the new name alongside the old. Writers write both. Readers prefer the new name and fall back to the old.
2. **Migrate.** Move every consumer and producer to the new name. For a database, backfill the new column and keep both in sync, typically through [Versioned Database Migrations](../versioned-database-migrations/).
3. **Contract.** When telemetry shows nobody reads or writes the old name, remove it.

Consumers built as a [Tolerant Reader](../tolerant-reader/), ignoring fields they do not know, make the expand step painless.

## Example

An invoicing service has an `Invoice` type whose `date` field means the payment due date. A recent bug, a reminder email sent on the issue date, came from someone reasonably assuming `date` meant the date the invoice was issued. The team decides to rename it to `dueDate`. The type is exposed through a public REST endpoint used by a mobile app and two partner integrations.

```typescript
// Before
export interface Invoice {
  id: string;
  customerId: string;
  issuedAt: Date;
  date: Date; // due date
  totalCents: number;
}

export function isOverdue(invoice: Invoice, today: Date): boolean {
  return today > invoice.date;
}

export function toApi(invoice: Invoice) {
  return {
    id: invoice.id,
    customer_id: invoice.customerId,
    issued_at: invoice.issuedAt.toISOString(),
    date: invoice.date.toISOString(),
    total_cents: invoice.totalCents,
  };
}
```

**Step 1: rename inside the codebase.** Use the editor's rename command on `date` in the `Invoice` interface. The TypeScript language service updates `isOverdue`, `toApi`, and every other typed reference. It does not touch the string key `date` in the API payload, which is what you want: the wire format is a separate contract. The comment `// due date` is now redundant and goes.

**Step 2: expand the API.** Send both names, and mark the old one as deprecated in the type that describes the payload so internal clients see the warning in their editors.

```typescript
export interface Invoice {
  id: string;
  customerId: string;
  issuedAt: Date;
  dueDate: Date;
  totalCents: number;
}

export interface InvoicePayload {
  id: string;
  customer_id: string;
  issued_at: string;
  due_date: string;
  /** @deprecated Use due_date. Will be removed after 2027-06-30. */
  date: string;
  total_cents: number;
}

export function isOverdue(invoice: Invoice, today: Date): boolean {
  return today > invoice.dueDate;
}

export function toApi(invoice: Invoice): InvoicePayload {
  const dueDate = invoice.dueDate.toISOString();
  return {
    id: invoice.id,
    customer_id: invoice.customerId,
    issued_at: invoice.issuedAt.toISOString(),
    due_date: dueDate,
    date: dueDate,
    total_cents: invoice.totalCents,
  };
}

// Incoming updates from partners may still use the old name.
export function readDueDate(body: { due_date?: string; date?: string }): Date {
  const raw = body.due_date ?? body.date;
  if (raw === undefined) throw new Error("due_date is required");
  return new Date(raw);
}

// Usage
const payload = toApi({
  id: "INV-2026-0412",
  customerId: "cus_118",
  issuedAt: new Date("2026-11-01"),
  dueDate: new Date("2026-12-01"),
  totalCents: 48_000,
});
console.log(payload.due_date === payload.date); // true
```

**Step 3: migrate and observe.** Announce the change in the API changelog and documentation. Log or count requests whose bodies use `date` instead of `due_date`, and ask the partner teams to move. Update the mobile app; because old app versions stay installed for months, the old field has to stay in responses until usage of those versions falls below an agreed threshold.

**Step 4: contract.** Once the metric for incoming `date` reaches zero and the oldest supported app version reads `due_date`, remove `date` from `InvoicePayload`, from `toApi`, and from `readDueDate`. The compiler then points you at anything that still referred to the deprecated property.

If `date` were also a database column, you would run the same three phases there: add a `due_date` column, write both and backfill, switch reads, then drop the old column in a later migration. Renaming a column in a single migration while application instances are running breaks every instance still running the old code during a rolling deployment.

The code change in step 1 took seconds. Steps 2 to 4 took weeks, and that is normal. The cost of renaming grows with the distance a name has traveled, which is a good argument for spending a few extra minutes choosing field names for anything you publish.

## When to use

- **When a field's name no longer matches what it holds.** Meaning drift, as with `date` becoming the due date, is the most dangerous case because readers trust the wrong name.
- **When the business vocabulary has changed.** Align field names with the language domain experts use, so conversations and code say the same thing.
- **When a field lacks units or other essential qualifiers.** `amount` to `amountCents`, `timeout` to `timeoutMs`.
- **When you cannot explain a field without its history.** If understanding `flag2` requires a story, the name is failing.
- **Before you publish a field.** Renaming is nearly free while the field lives only inside one codebase. Fix names before they reach an API, a schema, or a file format.
- **As part of a larger restructuring.** When you split a record or move a field with Move Field, rename fields that no longer make sense in their new home.

## When to not use

- **When the field is in a public contract and the new name is only slightly better.** An expand-and-contract migration across external consumers costs real coordination. Renaming `qty` to `quantity` in a public API used by hundreds of integrators is rarely worth it. Fix it in the next major version, or document the meaning clearly.
- **When the name is mandated by an external standard or system.** Fields defined by a protocol, a regulator's file format, or a third-party API should keep their names at the boundary. Map them to good internal names in an adapter or an [Anti-Corruption Layer](../anti-corruption-layer/) instead.
- **When you cannot find every reader.** Fields used in ad hoc analytics queries, data warehouse pipelines, log searches, or spreadsheets owned by other teams will break silently. Find and notify those readers first, or treat the field as public.
- **When renaming to match a convention adds no meaning.** Changing `customer_id` to `customerId` in a payload only to suit your internal casing is churn. Translate at the boundary.
- **When the real problem is that the field holds two things.** Renaming will only pick which half the name lies about. Split the field into two fields first.
- **When a rename would collide with ongoing work on other branches.** A rename across hundreds of files creates merge conflicts for everyone. Coordinate the timing, or use the encapsulated, staged approach so the public name changes in a small commit.

## Related patterns

- [Rename Variable](../rename-variable/): the same idea for local variables, where the scope is small and the change is usually trivial.
- [Change Function Declaration](../change-function-declaration/): renames functions, including accessors and constructor parameters that expose a field.
- [Encapsulate Record](../encapsulate-record/): wraps a record in accessors so a widely used field can be renamed in stages.
- [Mysterious Name](../mysterious-name/): the code smell that most Rename Field changes address.
- [Expand and Contract](../expand-and-contract/): the migration pattern for renaming fields that cross API, message, or database boundaries.
- [Tolerant Reader](../tolerant-reader/): consumers that ignore unknown fields make adding the new name safe.
- [Ubiquitous Language](../ubiquitous-language/): the shared vocabulary that good field names should follow.
- [Versioned Database Migrations](../versioned-database-migrations/): how column renames are rolled out alongside code changes.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 9, "Organizing Data", covers Rename Field and its staged mechanics. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Rename Field", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/renameField.html>
- Danilo Sato, "ParallelChange", martinfowler.com, 2014. The expand, migrate, contract approach for changing published interfaces. <https://martinfowler.com/bliki/ParallelChange.html>
- Scott W. Ambler and Pramod J. Sadalage, *Refactoring Databases: Evolutionary Database Design*, Addison-Wesley, 2006. Includes Rename Column with a transition period for existing applications.
- Pramod Sadalage and Martin Fowler, "Evolutionary Database Design", martinfowler.com. <https://martinfowler.com/articles/evodb.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. The source of the ubiquitous language idea that good field names express.
- Frederick P. Brooks Jr., *The Mythical Man-Month*, anniversary edition, Addison-Wesley, 1995. Contains the remark about tables and flowcharts that Fowler cites when motivating this refactoring.
- Visual Studio Code documentation, "Refactoring", including Rename Symbol. <https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia, "Mars Climate Orbiter". <https://en.wikipedia.org/wiki/Mars_Climate_Orbiter>
