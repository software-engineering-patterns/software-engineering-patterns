---
title: Push Down Field
slug: push-down-field
category: refactorings
kind: refactoring
summary: Move a field from a superclass into the subclass, or the few subclasses, that actually use it, so other subclasses stop carrying state that means nothing to them.
aliases: []
tags:
  - refactoring
  - inheritance
  - cohesion
  - object-oriented
related:
  - pull-up-field
  - push-down-method
  - refused-bequest
  - temporary-field
  - large-class
  - replace-type-code-with-subclasses
  - remove-subclass
---

# Push Down Field

## Summary

Push Down Field moves a field out of a superclass and into the subclass, or subclasses, that use it. Every other subclass stops inheriting a value it never reads. It is the inverse of [Pull Up Field](../pull-up-field/), and it usually follows [Push Down Method](../push-down-method/): once the behavior that uses a piece of state has moved to a subclass, the state should follow.

## Motivation

Superclasses tend to accumulate fields. The first version of a class models one kind of thing, so all its fields make sense. Later, subclasses split off for variations, but the original fields stay where they were. Or a field is added to the parent because it was the convenient place, even though only one child needed it. Over time, the superclass carries a collection of fields where each subclass uses only some, and every instance holds a few values that are permanently `null`, `0`, or an empty string.

That has costs beyond wasted memory, which is rarely the issue:

- **It obscures what each subclass is.** A reader looking at the superclass sees an overdraft limit and assumes every account can go overdrawn. They have to read every subclass to discover that only one actually uses it.
- **It forces placeholder values.** Constructors for the other subclasses pass `0`, `null`, or `undefined` for a value that does not apply. The [type system](https://en.wikipedia.org/wiki/Type_system) cannot help, because the field's type in the superclass has to allow every subclass's placeholder.
- **It invites bugs.** Generic code that iterates over all instances may read the field and treat the placeholder as real. A savings account with an overdraft limit of zero is technically valid data, so nothing stops a report from summing it.
- **It is a form of [Refused Bequest](../refused-bequest/).** Subclasses inherit state they have no use for, which is the data counterpart of inheriting methods they cannot honor.

Fowler's guidance is short: if a field is used only by one subclass, or by a small proportion of subclasses, move it to those subclasses. In TypeScript the move also improves the types. A field that was `number | null` on the parent, because some subclasses had no value, can become a plain required `number` on the subclass that always has one.

## Mechanics

1. **Find every use of the field.** Include reads and writes in the superclass, the subclasses, and outside code. In TypeScript, your editor's "find all references" works through inheritance.
2. **Declare the field in each subclass that needs it.** If the superclass constructor initialized it, have the subclass constructor take the value and assign it instead.
3. **Remove the field from the superclass.** Also remove its constructor parameter, and update the `super(...)` calls in every subclass.
4. **Compile.** Every reference through a superclass-typed variable now fails. For each, either narrow the type to the subclass, or push down the method containing the reference with [Push Down Method](../push-down-method/).
5. **Remove the field from any subclass that does not need it,** if you declared it there in step 2 out of caution.
6. **Tighten the type** on the subclass declaration if the superclass version allowed placeholders: drop `| null`, `| undefined`, or the optional marker.
7. **Run the tests.**

If step 4 produces many errors in code that reads the field polymorphically, stop and reconsider. The field may be part of what every subclass means, just with a different value for each, in which case it belongs on the parent.

## Example

A banking application models accounts. Overdraft protection was added to the `Account` superclass when checking accounts were the only kind. Savings and certificate of deposit (CD) accounts came later and inherited the field.

```typescript
abstract class Account {
  constructor(
    readonly accountNumber: string,
    protected balanceCents: number,
    readonly overdraftLimitCents: number,
  ) {}

  get balance(): number {
    return this.balanceCents;
  }

  abstract canWithdraw(amountCents: number): boolean;

  withdraw(amountCents: number): void {
    if (!this.canWithdraw(amountCents)) throw new Error("insufficient funds");
    this.balanceCents -= amountCents;
  }
}

class CheckingAccount extends Account {
  canWithdraw(amountCents: number): boolean {
    return this.balanceCents + this.overdraftLimitCents >= amountCents;
  }
}

class SavingsAccount extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly interestRateBps: number) {
    super(accountNumber, balanceCents, 0); // savings accounts cannot go overdrawn
  }

  canWithdraw(amountCents: number): boolean {
    return this.balanceCents >= amountCents;
  }
}

class CertificateOfDeposit extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly maturesOn: Date) {
    super(accountNumber, balanceCents, 0);
  }

  canWithdraw(_amountCents: number): boolean {
    return new Date() >= this.maturesOn;
  }
}

// Somewhere in the risk reporting module
function totalOverdraftExposure(accounts: Account[]): number {
  return accounts.reduce((sum, a) => sum + a.overdraftLimitCents, 0);
}
```

Only `CheckingAccount` reads `overdraftLimitCents`. The other two pass a hard-coded `0` with a comment explaining that the value is meaningless for them. The risk report sums the field across all accounts, which happens to give the right answer today because of those zeros. If someone later constructs a savings account with a nonzero value by mistake, the report silently overstates exposure.

**Step 1.** References: `CheckingAccount.canWithdraw`, the two `super` calls, and `totalOverdraftExposure`.

**Steps 2 and 3: declare it on the subclass, remove it from the superclass.**

```typescript
abstract class Account {
  constructor(
    readonly accountNumber: string,
    protected balanceCents: number,
  ) {}

  get balance(): number {
    return this.balanceCents;
  }

  abstract canWithdraw(amountCents: number): boolean;

  withdraw(amountCents: number): void {
    if (!this.canWithdraw(amountCents)) throw new Error("insufficient funds");
    this.balanceCents -= amountCents;
  }
}

class CheckingAccount extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly overdraftLimitCents: number) {
    super(accountNumber, balanceCents);
  }

  canWithdraw(amountCents: number): boolean {
    return this.balanceCents + this.overdraftLimitCents >= amountCents;
  }
}

class SavingsAccount extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly interestRateBps: number) {
    super(accountNumber, balanceCents);
  }

  canWithdraw(amountCents: number): boolean {
    return this.balanceCents >= amountCents;
  }
}

class CertificateOfDeposit extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly maturesOn: Date) {
    super(accountNumber, balanceCents);
  }

  canWithdraw(_amountCents: number): boolean {
    return new Date() >= this.maturesOn;
  }
}
```

The comment "savings accounts cannot go overdrawn" is gone because the code now says it: a savings account has no overdraft limit to set.

**Step 4: fix the risk report.** The compiler rejects `a.overdraftLimitCents` on an `Account`. Narrow to the accounts that actually have the field:

```typescript
function totalOverdraftExposure(accounts: readonly Account[]): number {
  return accounts
    .filter((a): a is CheckingAccount => a instanceof CheckingAccount)
    .reduce((sum, a) => sum + a.overdraftLimitCents, 0);
}

// Usage
const accounts: Account[] = [
  new CheckingAccount("CHK-0091", 12_500, 50_000),
  new SavingsAccount("SAV-0442", 1_250_000, 425),
  new CertificateOfDeposit("CD-0007", 500_000, new Date("2027-09-30")),
];

console.log(totalOverdraftExposure(accounts)); // 50000
```

The answer is the same, but the report now says what it means: overdraft exposure comes from checking accounts. When the bank launches a business line of credit with its own overdraft-like limit, the compiler will not quietly include or exclude it; someone has to decide.

## When to use

- **When only one subclass, or a small share of subclasses, uses a superclass field.** Move it to where it is read.
- **When other subclasses pass placeholder values for the field.** Constructors that pass `0`, `null`, or `""` with a comment explaining that it does not apply are the clearest signal.
- **After [Push Down Method](../push-down-method/).** Once the methods that used the field have moved to a subclass, the field usually has no reason to stay in the parent.
- **When the superclass field's type is looser than any subclass needs.** A field typed `number | null` on the parent because some subclasses lack a value becomes a required `number` on the subclass that always has one.
- **When the superclass is turning into a [Large Class](../large-class/).** Pushing down fields that belong to particular variants is one of the simplest ways to shrink it.
- **After [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/).** Fields that only applied to one value of the old type code belong in that value's new subclass.

## When to not use

- **When every subclass uses the field with its own value.** A field whose value varies by subclass is still shared state. Overdraft limits that are zero for savings by policy, but that the risk system must treat uniformly, may be better as a superclass field or an abstract getter each subclass implements.
- **When most subclasses use it.** Pushing a field into eight of nine subclasses duplicates its declaration and initialization eight times. Introduce an intermediate superclass for the eight instead.
- **When the superclass's own methods read the field.** You cannot push it down without also pushing down those methods, or replacing the read with an abstract hook. Do the method work first.
- **When the field is part of a persisted or serialized shape.** If the superclass maps to a single database table with [Single Table Inheritance](../single-table-inheritance/), or the objects are serialized to a fixed JSON schema, moving the field in code may need a matching data migration. That is fine, but plan it; it is not a purely local refactoring.
- **When the field is in a published base class.** External code that reads it through the superclass type will break.

## Inverse refactoring

[Pull Up Field](../pull-up-field/) moves a field from subclasses into their superclass. Use it when several subclasses each declare the same field for the same purpose. The deciding question in both directions is whether the field means something for every kind of object in the hierarchy.

## Related patterns

- [Pull Up Field](../pull-up-field/): the inverse; move state up when every subclass shares it.
- [Push Down Method](../push-down-method/): usually applied first, so the field's readers are already in the subclass.
- [Refused Bequest](../refused-bequest/): subclasses inheriting fields they never use is one form of this smell.
- [Temporary Field](../temporary-field/): a related smell where a field is only meaningful some of the time; pushing it down to a subclass is one cure when "some of the time" corresponds to a kind of object.
- [Large Class](../large-class/): superclasses bloated with variant-specific fields shrink with this refactoring.
- [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/): creates the subclasses that fields get pushed into.
- [Remove Subclass](../remove-subclass/): the opposite direction for the whole hierarchy, when subclasses no longer pull their weight.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 12, "Dealing with Inheritance". <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Push Down Field", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/pushDownField.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original Push Down Field entry.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Single Table Inheritance and its alternatives, relevant when pushed-down fields are persisted. <https://martinfowler.com/books/eaa.html>
- William F. Opdyke, *Refactoring Object-Oriented Frameworks*, PhD thesis, University of Illinois at Urbana-Champaign, 1992. Early analysis of moving variables between classes in a hierarchy.
- TypeScript Handbook, "Narrowing", covering `instanceof` narrowing and type predicates. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, "Inheritance (object-oriented programming)". <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
