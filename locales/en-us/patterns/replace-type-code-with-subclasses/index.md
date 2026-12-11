---
title: Replace Type Code with Subclasses
slug: replace-type-code-with-subclasses
category: refactorings
kind: refactoring
summary: Turn a field that says what kind of thing an object is into a set of subclasses, so behavior that varies by kind can live in each subclass instead of in conditionals.
aliases:
  - Replace Type Code with State/Strategy
  - Extract Subclass
tags:
  - refactoring
  - inheritance
  - polymorphism
  - conditionals
related:
  - remove-subclass
  - replace-conditional-with-polymorphism
  - replace-primitive-with-object
  - repeated-switches
  - push-down-method
  - replace-constructor-with-factory-function
  - replace-subclass-with-delegate
  - primitive-obsession
---

# Replace Type Code with Subclasses

## Summary

Replace Type Code with Subclasses takes a field that classifies an object (a string such as `"engineer"`, an enum member, an integer constant) and turns each value of that field into a subclass. Once the kinds are real types, the behavior that used to sit in `switch` statements on the field can move into the subclass it belongs to. It appears in chapter 12 of Martin Fowler's *Refactoring*, second edition, and it is usually the setup move for [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/).

## Motivation

A type code is a perfectly reasonable way to start. When an order can be "standard", "express", or "overnight", a field holding one of those values is the simplest thing that works. Trouble shows up later, when the same field gets checked in several places:

- Shipping cost switches on the type.
- Delivery estimate switches on the type.
- The label printer switches on the type.
- A validation rule applies only when the type is "overnight".

That is the [Repeated Switches](../repeated-switches/) smell. Every new kind means hunting down every `switch` and adding a branch, and missing one is a silent bug. Subclasses fix this by putting all the behavior for one kind in one place. Add a kind, add a class, and the compiler (with an abstract method) tells you what you still have to implement.

There is a second, quieter reason. Sometimes fields or methods only make sense for one kind. A sales quota is meaningful for a salesperson and meaningless for an engineer, yet with a type code every employee carries a nullable `quotaCents` field and every reader has to remember when it is set. A subclass can hold that field and nobody else has to see it. Fowler calls this out explicitly: subclasses let you express that a feature applies only to some kinds, which a type code field cannot.

Fowler describes two flavors of the refactoring:

- **Direct inheritance.** The class with the type code (say `Employee`) gets subclasses (`Engineer`, `Salesperson`). This is the simplest option and works when the type never changes after construction and the class is not already using inheritance for something else.
- **Indirect inheritance.** The type code becomes its own small class (say `EmployeeRole`), and *that* class gets subclasses. The original object holds a role. You need this when the kind can change at runtime (an engineer is promoted to manager) or when the original class already has subclasses along a different axis. The first edition of *Refactoring* called this variant Replace Type Code with State/Strategy, because the role object is the [State](../state/) or [Strategy](../strategy/) pattern.

If you are not sure which you need, ask "can this object change kind while it is alive?" A yes means indirect.

## Mechanics

These steps follow Fowler's second edition. Run tests after each one.

1. **Encapsulate the type code.** Make sure everything reads the type through a getter (`get type()`), not the raw field. If you are going for indirect inheritance, first apply [Replace Primitive with Object](../replace-primitive-with-object/) so the type code is a class you can subclass.
2. **Create a subclass for one type code value.** Override the type getter in the subclass to return that literal value.
3. **Create selector logic.** Construction has to pick the right subclass for a given type code, so introduce a factory function that switches on the code and calls the matching constructor. If callers call `new Employee(...)` directly, use [Replace Constructor with Factory Function](../replace-constructor-with-factory-function/) first. This is the one `switch` that remains, and it is fine: it lives in exactly one place.
4. **Test.**
5. **Repeat steps 2 to 4 for each type code value.** Test after each subclass.
6. **Remove the type code field** from the superclass. Keep the abstract getter if outside code still asks for the type (for reporting or serialization).
7. **Test.**
8. **Move the behavior.** Use [Push Down Method](../push-down-method/) and [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/) on every method that switched on the type. Push fields that only one kind uses down with [Push Down Field](../push-down-field/).

Step 8 is where the payoff comes from. Steps 1 to 7 only create the shape; until you move the conditionals, you have added classes without removing any complexity.

## Example

A payroll module stores the kind of employee as a string and switches on it in two places.

```typescript
type EmployeeType = "engineer" | "salesperson" | "manager";

export class Employee {
  constructor(
    readonly name: string,
    readonly type: EmployeeType,
    readonly baseSalaryCents: number,
    readonly quarterlySalesCents = 0, // only meaningful for salespeople
    readonly reportCount = 0, // only meaningful for managers
  ) {}

  monthlyPayCents(): number {
    const base = Math.round(this.baseSalaryCents / 12);
    switch (this.type) {
      case "engineer":
        return base;
      case "salesperson":
        return base + Math.round(this.quarterlySalesCents * 0.05 / 3);
      case "manager":
        return base + this.reportCount * 10_000;
    }
  }

  onCallEligible(): boolean {
    switch (this.type) {
      case "engineer":
        return true;
      case "salesperson":
      case "manager":
        return false;
    }
  }
}

const staff = [
  new Employee("Ana", "engineer", 132_000_00),
  new Employee("Ben", "salesperson", 84_000_00, 450_000_00),
  new Employee("Chloe", "manager", 150_000_00, 0, 6),
];
```

Every constructor call has to know which optional arguments apply to which kind, and `new Employee("Dev", "engineer", 120_000_00, 900_000_00)` compiles happily even though a sales figure on an engineer is nonsense.

**Steps 1 to 5: subclasses and a factory.** The type getter becomes abstract, each subclass returns its literal, and a factory picks the subclass.

```typescript
export abstract class Employee {
  constructor(readonly name: string, readonly baseSalaryCents: number) {}

  abstract get type(): EmployeeType;
  abstract monthlyPayCents(): number;

  onCallEligible(): boolean {
    return false;
  }

  protected baseMonthlyCents(): number {
    return Math.round(this.baseSalaryCents / 12);
  }
}

export class Engineer extends Employee {
  get type(): EmployeeType {
    return "engineer";
  }
  monthlyPayCents(): number {
    return this.baseMonthlyCents();
  }
  override onCallEligible(): boolean {
    return true;
  }
}

export class Salesperson extends Employee {
  static readonly COMMISSION_RATE = 0.05;

  constructor(name: string, baseSalaryCents: number, readonly quarterlySalesCents: number) {
    super(name, baseSalaryCents);
  }
  get type(): EmployeeType {
    return "salesperson";
  }
  monthlyPayCents(): number {
    const commission = (this.quarterlySalesCents * Salesperson.COMMISSION_RATE) / 3;
    return this.baseMonthlyCents() + Math.round(commission);
  }
}

export class Manager extends Employee {
  static readonly PER_REPORT_CENTS = 10_000;

  constructor(name: string, baseSalaryCents: number, readonly reportCount: number) {
    super(name, baseSalaryCents);
  }
  get type(): EmployeeType {
    return "manager";
  }
  monthlyPayCents(): number {
    return this.baseMonthlyCents() + this.reportCount * Manager.PER_REPORT_CENTS;
  }
}
```

**Step 3, in detail.** Data arriving from a database or an HTTP request still carries the string. The factory is the single place where that string is turned into a type.

```typescript
interface EmployeeRecord {
  name: string;
  type: EmployeeType;
  baseSalaryCents: number;
  quarterlySalesCents?: number;
  reportCount?: number;
}

export function createEmployee(record: EmployeeRecord): Employee {
  switch (record.type) {
    case "engineer":
      return new Engineer(record.name, record.baseSalaryCents);
    case "salesperson":
      return new Salesperson(record.name, record.baseSalaryCents, record.quarterlySalesCents ?? 0);
    case "manager":
      return new Manager(record.name, record.baseSalaryCents, record.reportCount ?? 0);
  }
}

const payroll = [
  createEmployee({ name: "Ana", type: "engineer", baseSalaryCents: 132_000_00 }),
  createEmployee({ name: "Ben", type: "salesperson", baseSalaryCents: 84_000_00, quarterlySalesCents: 450_000_00 }),
  createEmployee({ name: "Chloe", type: "manager", baseSalaryCents: 150_000_00, reportCount: 6 }),
];

for (const e of payroll) {
  console.log(e.name, e.type, e.monthlyPayCents(), e.onCallEligible());
}
```

Notice what changed. The `switch` statements in `monthlyPayCents` and `onCallEligible` are gone. `quarterlySalesCents` exists only on `Salesperson`, so it can no longer be set on an engineer by accident. Adding a `Contractor` kind means adding one class and one factory branch; the abstract `monthlyPayCents` makes the compiler refuse to build until you write the pay rule. Because `EmployeeType` is a union, TypeScript also checks that the factory's `switch` is exhaustive.

**The indirect variant.** Suppose people get promoted. With direct subclasses, an `Engineer` object cannot become a `Manager`; you would have to create a new object and update every reference to it. Instead, make the role the thing with subclasses:

```typescript
abstract class Role {
  abstract readonly type: EmployeeType;
  abstract monthlyPayCents(baseMonthlyCents: number): number;
}

class EngineerRole extends Role {
  readonly type = "engineer";
  monthlyPayCents(base: number): number {
    return base;
  }
}

class ManagerRole extends Role {
  readonly type = "manager";
  constructor(readonly reportCount: number) {
    super();
  }
  monthlyPayCents(base: number): number {
    return base + this.reportCount * 10_000;
  }
}

class StaffMember {
  constructor(readonly name: string, private baseSalaryCents: number, private role: Role) {}

  promote(newRole: Role): void {
    this.role = newRole;
  }
  monthlyPayCents(): number {
    return this.role.monthlyPayCents(Math.round(this.baseSalaryCents / 12));
  }
}

const ana = new StaffMember("Ana", 132_000_00, new EngineerRole());
ana.promote(new ManagerRole(4));
console.log(ana.monthlyPayCents());
```

This is composition rather than inheritance on the main class, and it is the same shape you reach with [Replace Subclass with Delegate](../replace-subclass-with-delegate/) when you start from a hierarchy that turned out to be too rigid.

**A TypeScript-specific alternative.** In TypeScript you can often get most of the benefit without classes by using a [tagged union](https://en.wikipedia.org/wiki/Tagged_union) (a discriminated union): one object type per kind, each with a literal `type` field, and functions that `switch` on it with exhaustiveness checking. That keeps kind-specific fields on the right variant. It does not remove the `switch` statements, though. Choose classes when behavior varies a lot by kind and you want it grouped per kind; choose a union when the data varies by kind and the operations are few and change together.

## When to use

- **When several functions switch on the same type field.** Each new kind would otherwise touch all of them. This is the classic trigger.
- **When some fields or methods only make sense for some kinds.** Subclasses let the type system say "only salespeople have a quota" instead of a comment.
- **When you are about to apply Replace Conditional with Polymorphism.** You need the subclasses to have somewhere to put the branches.
- **When the set of kinds is open and growing.** New product types, new payment methods, new notification channels: adding a class is cheaper and safer than editing every `switch`.
- **When kinds can change at runtime, in the indirect form.** Put the variation in a role or state object so the main object keeps its identity.

## When to not use

- **When the type code is only data.** If nothing branches on it, or it is only displayed and stored, subclasses add ceremony for no gain. A union type or an enum is enough.
- **When there is a single `switch`, in a single place.** One well-contained conditional is easier to read than three classes. Wait for the second or third switch before reaching for a hierarchy.
- **When the kinds differ only in constants.** If `Engineer` and `Manager` would differ only by a rate or a label, a lookup table or a field does the job. That situation is what [Remove Subclass](../remove-subclass/) undoes.
- **When the object can change kind and you were about to use direct inheritance.** You will end up copying objects to "change their class". Use the indirect form instead.
- **When the class already has subclasses on a different axis.** Subclassing on two axes at once produces a combinatorial explosion (`ExpressDomesticOrder`, `ExpressInternationalOrder`, ...). Use the indirect form, or delegation.
- **When the data crosses a serialization boundary constantly.** If every object comes from and goes back to JSON, a discriminated union may fit better than classes you have to rehydrate on every request.

## Inverse refactoring

[Remove Subclass](../remove-subclass/) is the inverse. Use it when the subclasses have stopped earning their keep: they differ only in a constant or two, or the behavior that justified them has moved elsewhere.

## Related patterns

- [Remove Subclass](../remove-subclass/): the inverse, folding subclasses back into a type field.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): the follow-up that moves each `switch` branch into its subclass.
- [Replace Primitive with Object](../replace-primitive-with-object/): the first step of the indirect variant, turning the code into a class you can subclass.
- [Repeated Switches](../repeated-switches/): the smell this refactoring most often treats.
- [Primitive Obsession](../primitive-obsession/): a type code is a primitive standing in for a concept.
- [Replace Constructor with Factory Function](../replace-constructor-with-factory-function/): needed so construction can choose the subclass.
- [Push Down Method](../push-down-method/): moves kind-specific behavior into the subclasses you just created.
- [Replace Subclass with Delegate](../replace-subclass-with-delegate/): the escape hatch when the hierarchy you built turns out to be too rigid.
- [State](../state/) and [Strategy](../strategy/): the design patterns behind the indirect variant.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 12, "Dealing with Inheritance", covers Replace Type Code with Subclasses with both direct and indirect variants. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Replace Type Code with Subclasses", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/replaceTypeCodeWithSubclasses.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. Includes the separate Replace Type Code with Subclasses and Replace Type Code with State/Strategy refactorings.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The State and Strategy patterns used by the indirect variant.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. "Replace Conditional Logic with Strategy" and "Replace State-Altering Conditionals with State" extend this refactoring.
- TypeScript Handbook, "Narrowing", including discriminated unions and exhaustiveness checking. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- TypeScript Handbook, "Classes", including abstract classes and members. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, "Inheritance (object-oriented programming)". <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
