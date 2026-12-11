---
title: Pull Up Constructor Body
slug: pull-up-constructor-body
category: refactorings
kind: refactoring
summary: Move initialization code that several subclass constructors repeat into the superclass constructor, and have each subclass reach it through a super call.
aliases: []
tags:
  - refactoring
  - inheritance
  - constructors
  - duplication
related:
  - pull-up-method
  - pull-up-field
  - extract-superclass
  - replace-constructor-with-factory-function
  - duplicated-code
  - push-down-field
  - template-method
---

# Pull Up Constructor Body

## Summary

Pull Up Constructor Body moves statements that several subclass [constructors](https://en.wikipedia.org/wiki/Constructor_(object-oriented_programming)) repeat into the superclass constructor, then replaces them in each subclass with a `super(...)` call that passes the needed arguments. It is the constructor version of [Pull Up Method](../pull-up-method/), and it needs its own entry because constructors follow special rules: they are not inherited or overridden like ordinary methods, and the language restricts what you can do before and after calling the parent.

## Motivation

When sibling subclasses each set the same fields, validate the same inputs, or register themselves with the same collaborator in their constructors, you have [Duplicated Code](../duplicated-code/) in the place where it is most dangerous. Constructors establish an object's [invariants](https://en.wikipedia.org/wiki/Class_invariant). If one subclass forgets to trim and lowercase an email address that the others normalize, every object of that subclass is subtly broken from birth, and the bug shows up far away from its cause.

For ordinary methods, you would just apply [Pull Up Method](../pull-up-method/). Constructors are different, as Fowler points out. A subclass constructor always runs its parent's constructor, so you cannot "inherit" a constructor body by deleting it. You have to move the shared statements into the superclass constructor and call it explicitly. And there are ordering constraints:

- In TypeScript and JavaScript, a derived class must call `super(...)` before it touches `this`. TypeScript is stricter still when the class has parameter properties or initialized fields: it requires `super` to come before any code that references `this`.
- The superclass constructor runs before the subclass's own field initializers. Under ES2022 class field semantics, a subclass field such as `readonly channel = "sms"` does not exist yet while the parent constructor runs.

These rules shape the refactoring. Statements that only use constructor arguments can move into the parent and run first. Statements that depend on subclass state cannot run in the parent constructor, because that state does not exist yet. For those, Fowler's technique is to extract the shared code into an ordinary method, pull that method up, and call it from each subclass constructor at the right point, after the subclass has set up what it needs.

If the constructors are so different that none of this works cleanly, that is a signal. [Replace Constructor with Factory Function](../replace-constructor-with-factory-function/) lets you write shared creation logic as plain code, without fighting constructor ordering, and it is the usual escape hatch.

## Mechanics

1. **Define a superclass constructor if there is none.** Make sure every subclass constructor calls it with `super(...)`.
2. **Use [Slide Statements](../slide-statements/) to move the common statements up to just after the `super` call** in each subclass constructor. Run the tests. If a common statement cannot slide up because it depends on something the subclass sets first, leave it for step 6.
3. **Move the common statements into the superclass constructor.** Add superclass constructor parameters for any constructor arguments the statements use, and pass them in the `super` call.
4. **Delete the moved statements from each subclass constructor.** Run the tests.
5. **Pull up the fields** the moved statements assign, if they are still declared in the subclasses, using [Pull Up Field](../pull-up-field/). Delete the subclass declarations entirely to avoid the ES2022 redefinition trap.
6. **For common code that must run after subclass-specific setup,** apply [Extract Function](../extract-function/) to it in each subclass, giving the extracted method the same name, then use [Pull Up Method](../pull-up-method/) to move it into the superclass. Each subclass constructor calls it as its last statement.
7. **Run the tests** after each change, and commit.

## Example

A messaging service sends notifications by email and by SMS (Short Message Service). The two subclasses were written months apart, and their constructors overlap heavily.

```typescript
type Priority = "low" | "normal" | "urgent";

abstract class Notification {
  id!: string;
  tenantId!: string;
  createdAt!: Date;
  priority!: Priority;

  abstract maxBodyLength(): number;
}

class EmailNotification extends Notification {
  readonly to: string;
  readonly subject: string;
  readonly body: string;

  constructor(tenantId: string, to: string, subject: string, body: string, urgent: boolean) {
    super();
    if (!tenantId.trim()) throw new Error("tenantId is required");
    this.id = crypto.randomUUID();
    this.tenantId = tenantId;
    this.createdAt = new Date();
    this.to = to.trim().toLowerCase();
    this.subject = subject;
    this.body = body;
    if (this.body.length > this.maxBodyLength()) throw new Error("body too long");
    this.priority = urgent ? "urgent" : this.body.length > 10_000 ? "low" : "normal";
  }

  maxBodyLength(): number {
    return 100_000;
  }
}

class SmsNotification extends Notification {
  readonly phoneNumber: string;
  readonly body: string;

  constructor(tenantId: string, phoneNumber: string, body: string, urgent: boolean) {
    super();
    if (tenantId.trim() === "") throw new Error("tenantId is required");
    this.tenantId = tenantId;
    this.id = crypto.randomUUID();
    this.createdAt = new Date();
    this.phoneNumber = phoneNumber.replace(/[^\d+]/g, "");
    this.body = body;
    if (this.body.length > this.maxBodyLength()) throw new Error("body too long");
    this.priority = urgent ? "urgent" : "normal";
  }

  maxBodyLength(): number {
    return 1_600;
  }
}
```

The superclass uses definite assignment assertions (`!`) to tell the compiler "a subclass will set this", which is a hint that the initialization belongs in the superclass. The tenant check, the ID, the tenant, and the timestamp are the same in both. The body length check is the same shape, but it depends on `body` and `maxBodyLength()`, which belong to the subclass. The priority rules differ.

**Step 1: slide the common statements up.** In `SmsNotification`, swap the `id` and `tenantId` lines so both constructors start with the same four statements after `super()`, and make the tenant checks identical. Run the tests.

**Step 2: move them into the superclass constructor.** The statements only use the `tenantId` argument, so they can run before the subclass does anything.

```typescript
abstract class Notification {
  readonly id: string;
  readonly tenantId: string;
  readonly createdAt: Date;
  priority: Priority = "normal";

  protected constructor(tenantId: string) {
    if (!tenantId.trim()) throw new Error("tenantId is required");
    this.id = crypto.randomUUID();
    this.tenantId = tenantId;
    this.createdAt = new Date();
  }

  abstract maxBodyLength(): number;
  abstract readonly body: string;
}
```

The fields no longer need `!`, and they can become `readonly`, because the superclass now guarantees they are set. The constructor is `protected` because only subclasses should call it.

**Step 3: handle the code that must run later.** The body-length check cannot move into the superclass constructor: when that constructor runs, the subclass has not assigned `body` yet. Calling `this.maxBodyLength()` there would work by accident here, since it returns a constant, but reading `this.body` would see `undefined`. So extract the check into a method with the same name in both subclasses, pull it up, and call it at the end of each subclass constructor.

```typescript
abstract class Notification {
  // ...fields and constructor as above

  protected validateBody(): void {
    if (this.body.length > this.maxBodyLength()) {
      throw new Error(`body exceeds ${this.maxBodyLength()} characters`);
    }
  }
}

class EmailNotification extends Notification {
  readonly to: string;

  constructor(tenantId: string, to: string, readonly subject: string, readonly body: string, urgent: boolean) {
    super(tenantId);
    this.to = to.trim().toLowerCase();
    this.validateBody();
    this.priority = urgent ? "urgent" : body.length > 10_000 ? "low" : "normal";
  }

  maxBodyLength(): number {
    return 100_000;
  }
}

class SmsNotification extends Notification {
  readonly phoneNumber: string;

  constructor(tenantId: string, phoneNumber: string, readonly body: string, urgent: boolean) {
    super(tenantId);
    this.phoneNumber = phoneNumber.replace(/[^\d+]/g, "");
    this.validateBody();
    if (urgent) this.priority = "urgent";
  }

  maxBodyLength(): number {
    return 1_600;
  }
}
```

Usage is unchanged:

```typescript
const outbox: Notification[] = [
  new EmailNotification("acme", " Ops@Acme.Example ", "Disk usage at 91%", "Volume /data on db-2 ...", true),
  new SmsNotification("acme", "+1 (555) 010-4477", "db-2 disk at 91%", true),
];

for (const n of outbox) {
  console.log(n.id, n.tenantId, n.priority, n.createdAt.toISOString());
}
```

The priority rules stayed in the subclasses because they differ. They could later be pulled up as a [Template Method](../template-method/) with an abstract `defaultPriority()` hook, but that is a design decision, not a duplicate to remove.

## When to use

- **When subclass constructors repeat the same assignments.** Setting IDs, timestamps, owners, or tenants in every subclass is the classic sign.
- **When subclass constructors repeat the same validation.** Moving it up means a new subclass cannot forget it, which protects the class's invariants.
- **When the superclass relies on subclasses to initialize its fields.** Definite assignment assertions (`!`) on superclass fields, or fields typed `T | undefined` that are never really undefined, suggest the parent should own its own initialization.
- **After [Pull Up Field](../pull-up-field/).** Once the field lives in the parent, its initialization usually should too.
- **After [Extract Superclass](../extract-superclass/).** The new parent typically starts with no constructor; this is how it gets one.

## When to not use

- **When the shared code depends on subclass state.** Do not move it into the superclass constructor, and do not call overridable methods from the superclass constructor that read subclass fields. Those fields are not initialized yet. Use the extract-and-pull-up-method variation from the mechanics instead.
- **When the constructors only look alike.** Two subclasses might both set `priority = "normal"` today for unrelated reasons. If the defaults are expected to diverge, leave them.
- **When the creation logic is complex or conditional.** If which fields get set depends on the inputs, or creation involves choosing a subclass, a constructor is the wrong home. Use [Replace Constructor with Factory Function](../replace-constructor-with-factory-function/), which can share code freely.
- **When the superclass constructor would need many parameters.** Pulling up five assignments may turn the `super` call into a seven-argument list in every subclass. Consider passing an options object, or check whether those fields belong in the superclass at all.
- **When you cannot change the superclass.** Framework base classes and classes from other teams are out of reach. Introduce your own intermediate class, or share the setup through a helper function.

## Related patterns

- [Pull Up Method](../pull-up-method/): the general version for ordinary methods, and the tool used for shared code that must run after subclass setup.
- [Pull Up Field](../pull-up-field/): usually done just before or after, so the parent declares the fields it now initializes.
- [Extract Superclass](../extract-superclass/): creates the superclass whose constructor receives the shared body.
- [Replace Constructor with Factory Function](../replace-constructor-with-factory-function/): the alternative when constructor ordering rules get in the way.
- [Slide Statements](../slide-statements/): used to line up the common statements before moving them.
- [Duplicated Code](../duplicated-code/): the smell being removed.
- [Template Method](../template-method/): the next step if the remaining differences fit a fixed skeleton with variable steps.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 12, "Dealing with Inheritance", including the variation that extracts and pulls up post-construction code. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Pull Up Constructor Body", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/pullUpConstructorBody.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original entry, with Java examples.
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 19 warns that constructors must not invoke overridable methods, the same hazard that shapes this refactoring.
- TypeScript Handbook, "Classes", covering constructors, `super` calls, and parameter properties. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- MDN Web Docs, "super". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/super>
- MDN Web Docs, "Public class fields", which explains when derived class fields are initialized relative to the `super` call. <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Public_class_fields>
- Wikipedia, "Constructor (object-oriented programming)". <https://en.wikipedia.org/wiki/Constructor_(object-oriented_programming)>
