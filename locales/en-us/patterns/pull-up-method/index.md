---
title: Pull Up Method
slug: pull-up-method
category: refactorings
kind: refactoring
summary: Move a method that two or more subclasses define identically into their shared superclass, so the behavior lives in one place.
aliases: []
tags:
  - refactoring
  - inheritance
  - duplication
  - object-oriented
related:
  - push-down-method
  - pull-up-field
  - pull-up-constructor-body
  - extract-superclass
  - duplicated-code
  - template-method
  - parameterize-function
  - replace-superclass-with-delegate
---

# Pull Up Method

## Summary

Pull Up Method moves a method that appears in several subclasses into their common superclass and deletes the copies. After the refactoring, the method is defined once and every subclass [inherits](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) it. It is the most frequently used refactoring in the "Dealing with Inheritance" chapter of Martin Fowler's *Refactoring*, and the direct cure for [Duplicated Code](../duplicated-code/) that lives in sibling classes.

## Motivation

Duplication between sibling classes is easy to create and hard to notice. Someone adds a method to one subclass, a colleague needs the same thing in another, and copy-paste is the shortest path. Months later a bug gets fixed in one copy and not the other, and the two subclasses quietly start to behave differently for no reason anyone intended.

Fowler's view is that eliminating duplicate code is important because two copies of the same behavior are a risk: a change to one may not be made to the other. When the duplication is in subclasses of the same parent, the fix is right there in the language. Put the method in the parent once.

The easy case is two methods with identical bodies. More often, you find methods that do the same thing but look slightly different: different variable names, a different field name for the same concept, a different order of independent statements. In those cases, do the preparatory work first. Make the methods identical, then pull up. Typical preparation includes:

- **[Change Function Declaration](../change-function-declaration/)** so the methods have the same name and parameters.
- **[Pull Up Field](../pull-up-field/)** or a field rename, so both methods read the same data.
- **[Parameterize Function](../parameterize-function/)** when the methods differ only by a literal value, such as a rate or a label.
- **[Substitute Algorithm](../substitute-algorithm/)** when two methods compute the same result in different ways, and one way is clearly better.
- **[Extract Function](../extract-function/)** when only part of each method is duplicated. Extract the shared part in each subclass under the same name, pull that up, and leave the differing parts behind.

The most interesting case is a method whose overall shape is the same in each subclass but which calls something that differs. Fowler's example is a cost calculation that multiplies a subclass-specific monthly cost by twelve. You can still pull up the method if you declare the varying piece as an [abstract method](https://en.wikipedia.org/wiki/Method_(computer_programming)#Abstract_methods) in the superclass. At that point you have arrived at the [Template Method](../template-method/) pattern, which is often where repeated Pull Up Method leads.

Pull Up Method also matters because of what it tells the reader. A method defined on the superclass is a statement that every kind of this thing supports this behavior. A method copied into three of four subclasses invites the question of whether the fourth was forgotten.

## Mechanics

1. **Inspect the methods to confirm they are identical.** If they are not, refactor them until they are, using the preparatory moves above. Run the tests after each step.
2. **Check that every method call and field reference in the body can be resolved from the superclass.** Fields used by the method must exist in the superclass; if they do not, apply [Pull Up Field](../pull-up-field/) first. Methods called by the body must exist on the superclass, either as concrete methods or as abstract declarations.
3. **If the signatures differ, use Change Function Declaration** to make them the same signature you want on the superclass.
4. **Create a new method in the superclass and copy the body of one of the subclass methods into it.** Mark the superclass method `protected` or `public` to match how callers use it.
5. **Compile.** In TypeScript, the compiler reports any member the body uses that the superclass does not have. If a called method is genuinely subclass-specific, declare it `abstract` on the superclass (which requires the superclass itself to be `abstract`).
6. **Delete one subclass method and run the tests.** The subclass now inherits the superclass version.
7. **Delete the remaining subclass methods one at a time, running the tests after each.**

With `noImplicitOverride` enabled in `tsconfig.json`, the compiler helps further: if a subclass method you forgot to delete still exists, it now needs the `override` keyword, so the build flags every leftover copy.

## Example

A billing system models payment methods. Card payments and bank transfers are subclasses of a common `PaymentMethod`. Both grew a method that decides whether a payment can still be refunded, and both grew a statement description that follows the same shape.

```typescript
abstract class PaymentMethod {
  constructor(
    readonly paymentId: string,
    readonly amountCents: number,
    readonly capturedAt: Date,
  ) {}
}

class CardPayment extends PaymentMethod {
  constructor(
    paymentId: string,
    amountCents: number,
    capturedAt: Date,
    readonly last4: string,
  ) {
    super(paymentId, amountCents, capturedAt);
  }

  isRefundable(now: Date): boolean {
    const ageMs = now.getTime() - this.capturedAt.getTime();
    return ageMs <= 180 * 24 * 60 * 60 * 1000;
  }

  statementLine(): string {
    return `Card ending ${this.last4}: ${(this.amountCents / 100).toFixed(2)}`;
  }
}

class BankTransferPayment extends PaymentMethod {
  constructor(
    paymentId: string,
    amountCents: number,
    capturedAt: Date,
    readonly ibanSuffix: string,
  ) {
    super(paymentId, amountCents, capturedAt);
  }

  canRefund(asOf: Date): boolean {
    const days = (asOf.getTime() - this.capturedAt.getTime()) / 86_400_000;
    return days <= 180;
  }

  statementLine(): string {
    return `Transfer from account ...${this.ibanSuffix}: ${(this.amountCents / 100).toFixed(2)}`;
  }
}
```

Two kinds of duplication are visible. `isRefundable` and `canRefund` do the same thing with different names and a slightly different calculation. `statementLine` has the same structure in both classes, but the label differs.

**Step 1: make the refund methods identical.** Use Change Function Declaration to rename `canRefund` to `isRefundable` (and its parameter to `now`), updating callers. Then use Substitute Algorithm so both bodies use the same arithmetic. Pull the magic number out as a constant while you are there. Run the tests.

**Step 2: pull up the refund method.** Every member it uses (`capturedAt`) is already on the superclass, so the body can move as is.

```typescript
const REFUND_WINDOW_MS = 180 * 24 * 60 * 60 * 1000;

abstract class PaymentMethod {
  constructor(
    readonly paymentId: string,
    readonly amountCents: number,
    readonly capturedAt: Date,
  ) {}

  isRefundable(now: Date): boolean {
    return now.getTime() - this.capturedAt.getTime() <= REFUND_WINDOW_MS;
  }
}
```

Delete `isRefundable` from `CardPayment`, run the tests, then delete it from `BankTransferPayment` and run them again.

**Step 3: pull up the statement line with an abstract hook.** The two `statementLine` methods differ only in their label. Extract the label into a method named `statementLabel` in each subclass, so the remaining bodies are identical. Then pull up `statementLine` and declare `statementLabel` as `abstract` on the superclass.

```typescript
abstract class PaymentMethod {
  constructor(
    readonly paymentId: string,
    readonly amountCents: number,
    readonly capturedAt: Date,
  ) {}

  isRefundable(now: Date): boolean {
    return now.getTime() - this.capturedAt.getTime() <= REFUND_WINDOW_MS;
  }

  statementLine(): string {
    return `${this.statementLabel()}: ${(this.amountCents / 100).toFixed(2)}`;
  }

  protected abstract statementLabel(): string;
}

class CardPayment extends PaymentMethod {
  constructor(paymentId: string, amountCents: number, capturedAt: Date, readonly last4: string) {
    super(paymentId, amountCents, capturedAt);
  }

  protected override statementLabel(): string {
    return `Card ending ${this.last4}`;
  }
}

class BankTransferPayment extends PaymentMethod {
  constructor(paymentId: string, amountCents: number, capturedAt: Date, readonly ibanSuffix: string) {
    super(paymentId, amountCents, capturedAt);
  }

  protected override statementLabel(): string {
    return `Transfer from account ...${this.ibanSuffix}`;
  }
}
```

Usage does not change, which is the test of a correct refactoring:

```typescript
const payments: PaymentMethod[] = [
  new CardPayment("pay_101", 4_250, new Date("2026-06-01"), "4242"),
  new BankTransferPayment("pay_102", 120_000, new Date("2026-01-15"), "3000"),
];

const now = new Date("2026-08-01");
for (const p of payments) {
  console.log(p.statementLine(), p.isRefundable(now) ? "(refundable)" : "");
}
```

The refund window now lives in one place, so a change to the policy (say, a shorter window for bank transfers in one market) is a deliberate override in one subclass rather than an accidental divergence. And a third payment method, such as a digital wallet, gets the refund rule and the statement format for free; the compiler forces it to supply a label.

## When to use

- **When two or more subclasses contain the same method.** This is the textbook case: identical bodies, identical signatures.
- **When subclass methods do the same job under different names or with cosmetic differences.** Make them identical with renames and small refactorings, then pull up.
- **When methods share a skeleton but differ in one step.** Extract the differing step, pull up the skeleton, and declare the step abstract. That gives you a [Template Method](../template-method/).
- **After [Extract Superclass](../extract-superclass/).** Once two unrelated classes share a new parent, Pull Up Method is how their common behavior moves into it.
- **When a behavior belongs to every subtype conceptually.** If every payment method can be refunded, the parent should say so, even if only two subclasses exist today.

## When to not use

- **When the methods only look alike.** Two methods with identical code may encode two different business rules that happen to coincide today. If the refund windows for cards and transfers are set by different regulations, pulling them up couples rules that will change independently. Duplication of code is not always duplication of knowledge; see [Don't Repeat Yourself](../dont-repeat-yourself/).
- **When not every subclass should have the method.** Pulling a method up gives it to every subclass, including ones for which it makes no sense. A subclass that then throws "not supported" from an inherited method is showing [Refused Bequest](../refused-bequest/) and may break the [Liskov Substitution Principle](../liskov-substitution-principle/). Consider an intermediate superclass for the subclasses that share it, or a delegate.
- **When the method depends on state only the subclasses have.** If pulling it up would require dragging several unrelated fields into the parent, the parent becomes a grab bag. Ask whether the behavior belongs in a separate collaborator instead.
- **When the superclass is not yours.** You cannot pull a method into a framework base class or a class published by another team. Introduce your own intermediate superclass, or move the shared logic into a function both subclasses call.
- **When inheritance is the wrong tool.** If the subclasses exist only to share code, deepening the hierarchy makes the problem worse. [Replace Superclass with Delegate](../replace-superclass-with-delegate/) and [Composition over Inheritance](../composition-over-inheritance/) are worth considering first.

## Inverse refactoring

[Push Down Method](../push-down-method/) moves a method from a superclass into the subclasses that actually use it. Use it when a pulled-up method turns out to be relevant to only some subclasses, or when the subclasses' versions start to diverge for real business reasons.

## Related patterns

- [Push Down Method](../push-down-method/): the inverse; move behavior down when only some subclasses need it.
- [Pull Up Field](../pull-up-field/): often a prerequisite, so the pulled-up method can see the data it uses.
- [Pull Up Constructor Body](../pull-up-constructor-body/): the same move for duplicated constructor code, which needs special handling because constructors are not inherited the same way.
- [Extract Superclass](../extract-superclass/): creates the parent class that methods are pulled up into.
- [Template Method](../template-method/): the design pattern that emerges when you pull up a method skeleton and leave abstract steps in the subclasses.
- [Duplicated Code](../duplicated-code/): the smell this refactoring removes.
- [Parameterize Function](../parameterize-function/): merges near-identical methods that differ by a value, as preparation.
- [Replace Superclass with Delegate](../replace-superclass-with-delegate/): the alternative when shared behavior does not justify an inheritance relationship.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 12, "Dealing with Inheritance", opens with Pull Up Method. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Pull Up Method", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/pullUpMethod.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original Pull Up Method entry, with Java examples.
- William F. Opdyke, *Refactoring Object-Oriented Frameworks*, PhD thesis, University of Illinois at Urbana-Champaign, 1992. Defines the preconditions that make moving members between classes in a hierarchy behavior preserving.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The Template Method pattern that pulled-up skeletons produce.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. "Form Template Method" combines Pull Up Method with extraction to reach Template Method.
- Andrew Hunt and David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999. The DRY principle and the distinction between duplicated knowledge and duplicated text.
- TypeScript Handbook, "Classes", covering `abstract` members and the `override` keyword. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, "Inheritance (object-oriented programming)". <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
