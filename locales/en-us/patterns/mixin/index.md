---
title: Mixin
slug: mixin
category: object-oriented-design
kind: pattern
summary: Package a reusable slice of behavior as a class that is parameterized by its superclass, so you can add it to many unrelated classes without a deep inheritance tree.
aliases:
  - Mix-in
  - Abstract subclass
tags:
  - inheritance
  - code-reuse
  - composition
  - typescript
related:
  - composition-over-inheritance
  - decorator
  - delegation
  - template-method
  - higher-order-component
  - liskov-substitution-principle
  - extension-object
  - refused-bequest
---

# Mixin

## Summary

A mixin is a fragment of a class: a bundle of fields and methods that is written once and then combined with many different base classes. In TypeScript and JavaScript, a mixin is usually a function that takes a class and returns a subclass of it with extra behavior. Mixins let you share cross-cutting capabilities such as timestamps, soft deletion, or event recording across unrelated classes without forcing them into one tall hierarchy.

## Also known as

Mix-in, and abstract subclass, the term Gilad Bracha and William Cook used for a subclass definition whose superclass is left open. Languages with first-class support call the idea by other names: Ruby modules, Dart `mixin` declarations, and Python mixin classes combined through [multiple inheritance](https://en.wikipedia.org/wiki/Multiple_inheritance).

## Intent

Define a reusable increment of behavior independently of any particular superclass, and apply it to whichever classes need it, producing new classes whose behavior is the composition of the base and the mixins. Bracha and Cook's 1990 paper "Mixin-based Inheritance" showed that this one mechanism can express the inheritance styles of Smalltalk, Beta, and CLOS. The name itself comes from the [Flavors](https://en.wikipedia.org/wiki/Flavors_(programming_language)) system at MIT, named after the mix-ins (candy, nuts) added to ice cream.

## Problem

Consider the domain layer of an order management system. It has `Order`, `Invoice`, `Customer`, and `Shipment` classes. Several capabilities cut across them:

- Most entities need `createdAt` and `updatedAt` timestamps, updated on every change.
- Invoices and customers must be soft-deleted for audit reasons rather than removed.
- Orders and invoices use optimistic concurrency, so they carry a version number checked on save.
- Orders, invoices, and shipments record domain events for the outbox.

The first idea is a base class, `Entity`, that does all four. Now `Customer` inherits a version number it never uses and `Shipment` inherits soft deletion it must not support, which is the [Refused Bequest](../refused-bequest/) smell. The second idea is a chain: `TimestampedEntity`, then `SoftDeletableEntity extends TimestampedEntity`, then `VersionedEntity extends SoftDeletableEntity`. That works until `Shipment` needs versioning but not soft deletion, and the order of the chain is suddenly wrong for someone.

Copying the code into each class is the third idea, and it ends with four slightly different implementations of `touch()`, one of which forgets to update `updatedAt` on restore. You want each capability written once and combined freely, per class, with the compiler still knowing what every class can do.

## Context and forces

- **Capabilities are orthogonal.** Timestamps, soft deletion, versioning, and event recording do not depend on each other and apply to different subsets of classes.
- **Single inheritance is a straitjacket.** TypeScript, Java, and C# allow one superclass, so one hierarchy cannot express every combination.
- **The capabilities need access to `this`.** They read and write the entity's own fields and must be callable as methods, so plain helper functions feel awkward.
- **Types should stay precise.** After composition, `invoice.softDelete()` should type-check and `shipment.softDelete()` should not.
- **Composition order can matter.** When two capabilities override the same method, the result depends on which is applied last.
- **Hidden coupling is a known danger.** Mixins that silently depend on each other's fields or method names become hard to change.

## Solution

Write each capability as a function from a base class to a subclass that adds the capability. Apply the functions in sequence to build the concrete class. Because the superclass is a parameter, the same mixin can sit on top of any base, and the [prototype chain](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Inheritance_and_the_prototype_chain) that results is an ordinary linear one.

The participants are:

- **Base class**: the class being extended, which provides the core domain behavior.
- **Mixin**: a function `(Base) => class extends Base { ... }` that adds fields and methods. It may declare a constraint on what the base must provide.
- **Mixed class**: the result of applying one or more mixins to a base. Clients use it like any other class.
- **Client**: code that uses the mixed class, often through an interface describing one capability.

A mixin differs from [Decorator](../decorator/) in when and where it composes. A decorator wraps one object at run time and forwards calls to it; a mixin builds a new class at definition time, and every instance of that class has the behavior. It differs from [Delegation](../delegation/) in that the behavior becomes part of the object itself instead of living in a helper the object forwards to. Many teams treat mixins as the compromise between full [Composition over Inheritance](../composition-over-inheritance/) and classic inheritance: you still inherit, but from small, focused pieces you choose per class.

## Structure

```mermaid
classDiagram
    class AggregateRoot {
        +id: string
    }
    class Timestamped {
        <<mixin>>
        +createdAt: Date
        +updatedAt: Date
        +touch()
    }
    class SoftDeletable {
        <<mixin>>
        +deletedAt: Date or null
        +softDelete()
        +restore()
    }
    class Versioned {
        <<mixin>>
        +version: number
        +assertVersion(expected)
    }
    class Invoice
    AggregateRoot <|-- Timestamped : applied to
    Timestamped <|-- SoftDeletable : applied to
    SoftDeletable <|-- Versioned : applied to
    Versioned <|-- Invoice
```

Each mixin is drawn as a class because, once applied, it is one: `Versioned(SoftDeletable(Timestamped(AggregateRoot)))` produces a chain of three anonymous subclasses on top of `AggregateRoot`, and `Invoice` extends the top of the chain. A different class, such as `Shipment`, can apply only `Timestamped` and `Versioned` and get a different, shorter chain built from the same mixin definitions.

## Example

TypeScript supports this style directly: a class expression can extend a value of a constructor type. The mixin constructor type must use a rest parameter of `any[]`; that is a language requirement for mixin classes, not sloppiness.

```typescript
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Constructor<T = object> = new (...args: any[]) => T;

function Timestamped<TBase extends Constructor>(Base: TBase) {
  return class extends Base {
    createdAt = new Date();
    updatedAt = new Date();

    touch(): void {
      this.updatedAt = new Date();
    }
  };
}

// A constrained mixin: it only applies to bases that already have touch().
function SoftDeletable<TBase extends Constructor<{ touch(): void }>>(Base: TBase) {
  return class extends Base {
    deletedAt: Date | null = null;

    get isDeleted(): boolean {
      return this.deletedAt !== null;
    }

    softDelete(): void {
      if (this.deletedAt) return;
      this.deletedAt = new Date();
      this.touch();
    }

    restore(): void {
      this.deletedAt = null;
      this.touch();
    }
  };
}

function Versioned<TBase extends Constructor>(Base: TBase) {
  return class extends Base {
    version = 1;

    assertVersion(expected: number): void {
      if (expected !== this.version) {
        throw new Error(`Stale write: expected version ${expected}, found ${this.version}`);
      }
    }

    bumpVersion(): void {
      this.version += 1;
    }
  };
}
```

The domain classes pick only what they need. The base class carries what is true of every aggregate:

```typescript
class AggregateRoot {
  constructor(readonly id: string) {}
}

class Invoice extends Versioned(SoftDeletable(Timestamped(AggregateRoot))) {
  #lines: { sku: string; amountCents: number }[] = [];

  constructor(id: string, readonly customerId: string) {
    super(id);
  }

  addLine(sku: string, amountCents: number, expectedVersion: number): void {
    this.assertVersion(expectedVersion);
    if (this.isDeleted) throw new Error(`Invoice ${this.id} is deleted`);
    this.#lines.push({ sku, amountCents });
    this.bumpVersion();
    this.touch();
  }

  get totalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.amountCents, 0);
  }
}

class Shipment extends Versioned(Timestamped(AggregateRoot)) {
  constructor(id: string, readonly carrier: string) {
    super(id);
  }
}

const invoice = new Invoice("inv-2041", "cust-77");
invoice.addLine("KETTLE-01", 4_999, 1);
invoice.softDelete();
console.log(invoice.totalCents, invoice.version, invoice.isDeleted); // 4999 2 true

const shipment = new Shipment("shp-9", "ground");
// shipment.softDelete(); // compile error: Property 'softDelete' does not exist
```

Clients that care about one capability can depend on it by type, without knowing the concrete class. `InstanceType<ReturnType<typeof SoftDeletable>>` is unwieldy, so a small named interface reads better:

```typescript
interface SoftDeletableEntity {
  readonly id: string;
  readonly isDeleted: boolean;
  softDelete(): void;
}

function purgeRequest(entities: SoftDeletableEntity[]): string[] {
  for (const e of entities) e.softDelete();
  return entities.map((e) => e.id);
}

purgeRequest([invoice]); // OK, Invoice is structurally a SoftDeletableEntity
```

Note the constraint on `SoftDeletable`: applying it directly to `AggregateRoot` fails to compile, because `AggregateRoot` has no `touch()`. The constraint turns a hidden dependency between mixins into a checked one.

## When to use

- Several unrelated classes need the same small, self-contained capability, and a common base class would force it on classes that should not have it.
- The capability needs to live on the object, with access to `this`, because callers invoke it as a method or frameworks inspect it as a property.
- You want to combine capabilities per class in different subsets, which a single inheritance chain cannot express.
- Your language or framework has first-class mixins or traits (Ruby, Scala, Dart, Python), so the idiom is familiar to the team.
- You are building a framework or library where users compose base classes from documented capabilities.

## When to not use

- The behavior can be a separate object the class holds and calls. [Delegation](../delegation/) or plain composition is easier to test and reason about, and keeps the class's public surface smaller.
- Mixins depend on each other's fields or override the same methods. Hidden coupling and order-dependent behavior are exactly what made React abandon mixins in favor of other approaches.
- You need to add behavior to individual objects at run time. That is [Decorator](../decorator/).
- In React components, prefer hooks or a [Higher-Order Component](../higher-order-component/); React's own team documented why mixins caused problems at scale.
- A function that takes the entity as a parameter would do. If `touch(entity)` is enough, a module function is simpler than a class factory.
- The resulting class is shared across package boundaries with declaration files. Anonymous mixin classes complicate emitted types, especially with private or protected members.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Each capability is written once and reused across unrelated classes | Behavior is spread across several definitions, so reading a class means reading its mixins |
| Classes take exactly the capabilities they need | Name clashes between mixins are resolved silently by application order |
| Mixed-in methods have full access to `this` and play well with frameworks | Prototype chains grow longer and stack traces show anonymous classes |
| The compiler tracks which capabilities each class has | Type signatures and error messages for mixin types are hard to read |
| Constraints can make dependencies between mixins explicit | Still inheritance: the mixin and the class share state and can break each other |

The central tension is between convenience and coupling. A mixin is still inheritance, so it shares the base's state and namespace; what it fixes is the rigidity of a single hierarchy, not the tight coupling that inheritance brings.Scala traits are a close relative that use the same linearization idea. Use mixins for small, stable, orthogonal capabilities with few fields and clear names, and reach for composition the moment a mixin needs to coordinate with another mixin or grows a complicated lifecycle. Traits in the sense of Schärli and colleagues, as found in Pharo and PHP, address some of these problems by detecting conflicts instead of resolving them silently; see [traits](https://en.wikipedia.org/wiki/Trait_(computer_programming)) for the comparison.

## Implementation notes

- **Keep mixins small and orthogonal.** One capability, a handful of members, and no knowledge of other mixins except through declared constraints.
- **Prefix or namespace internal state.** Two mixins with a `status` field will collide silently. ECMAScript private fields (`#field`) are per class and avoid that, at the cost of being invisible to other mixins and subclasses.
- **Mind constructor parameters.** The `any[]` rest signature means the mixin cannot type the base constructor's arguments. Avoid mixins with their own constructor parameters; initialize fields with defaults instead.
- **Declaration emit has limits.** With `declaration: true`, exported classes built from mixins with private or protected members can trigger errors, because anonymous class expressions cannot be described in a `.d.ts` file. Keep mixin members public or keep the mixed classes internal.
- **Application order is part of the design.** If two mixins override the same method and call `super`, the outermost runs first. Document the order or, better, avoid overlapping overrides.
- **The TypeScript handbook also describes an alternative.** It applies mixins by copying prototype members onto a class declared with matching interfaces (declaration merging). It avoids class factories but bypasses some type checking; prefer the factory style shown here for new code.
- **Test mixins on a minimal base.** Apply each mixin to a tiny test class and verify its behavior once, rather than retesting it in every entity.

## Known uses

- Ruby's standard library builds collections on the `Enumerable` and `Comparable` modules: a class defines `each` or `<=>`, includes the module, and gains dozens of methods.
- Python's `socketserver` module provides `ThreadingMixIn` and `ForkingMixIn`, which combine with server classes to choose a concurrency model.
- Scala's traits and Dart's `mixin` declarations make mixin composition a language feature with defined linearization rules.
- The TypeScript handbook documents the class factory pattern used in this page as the recommended way to write mixins.
- React's early `createClass` API supported mixins; the React team later published "Mixins Considered Harmful", explaining the problems they saw and the alternatives they recommended.

## Related patterns

- [Composition over Inheritance](../composition-over-inheritance/): mixins soften the rigidity of single inheritance, but the principle often points to delegation instead.
- [Decorator](../decorator/): adds behavior to one object at run time by wrapping; a mixin adds behavior to every instance of a class at definition time.
- [Delegation](../delegation/): the behavior lives in a separate object the class forwards to, rather than in the class's own prototype chain.
- [Template Method](../template-method/): a mixin often calls a hook method the base must provide, as `SoftDeletable` calls `touch()`.
- [Higher-Order Component](../higher-order-component/): the React analog of a class factory, wrapping components instead of extending classes.
- [Liskov Substitution Principle](../liskov-substitution-principle/): a mixed class must still honor the contracts of its base, which overriding mixins can quietly break.
- [Extension Object](../extension-object/): adds interfaces to an existing object without changing its class, where a mixin changes the class.
- [Refused Bequest](../refused-bequest/): the smell mixins help avoid, when a shared base class hands subclasses behavior they do not want.

## References and further reading

- Gilad Bracha and William Cook, "Mixin-based Inheritance", in *Proceedings of OOPSLA/ECOOP '90*, ACM, 1990. The paper that defined mixins as abstract subclasses.
- David A. Moon, "Object-Oriented Programming with Flavors", in *Proceedings of OOPSLA '86*, ACM, 1986. The system where mixins originated.
- TypeScript Handbook, "Mixins". <https://www.typescriptlang.org/docs/handbook/mixins.html>
- Dan Abramov, "Mixins Considered Harmful", React blog, 2016. <https://legacy.reactjs.org/blog/2016/07/13/mixins-considered-harmful.html>
- Dart documentation, "Mixins". <https://dart.dev/language/mixins>
- Scala documentation, "Class Composition with Mixins". <https://docs.scala-lang.org/tour/mixin-class-composition.html>
- Python documentation, "socketserver". <https://docs.python.org/3/library/socketserver.html>
- Wikipedia, "Mixin". <https://en.wikipedia.org/wiki/Mixin>
