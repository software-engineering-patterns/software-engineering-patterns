---
title: Replace Constructor with Factory Function
slug: replace-constructor-with-factory-function
category: refactorings
kind: refactoring
summary: Replace direct calls to a constructor with a named function that creates the object, so creation can have a meaningful name, choose a subclass, reuse instances, or validate first.
aliases:
  - Replace Constructor with Factory Method
  - Replace Constructors with Creation Methods
tags:
  - refactoring
  - object-creation
  - constructors
  - encapsulation
related:
  - factory-method
  - factory
  - builder
  - replace-type-code-with-subclasses
  - remove-setting-method
  - change-function-declaration
  - remove-flag-argument
---

# Replace Constructor with Factory Function

## Summary

Replace Constructor with Factory Function hides a class's constructor behind an ordinary function (or a static method) that creates and returns the object. Callers write `createExpressShipment(order)` instead of `new Shipment(order, "express", true)`. Because the factory is just a function, it can have a name that says what kind of object you get, it can return a subclass or a cached instance, and it can validate inputs before any object exists. Martin Fowler's first edition called it Replace Constructor with Factory Method; Joshua Bloch's *Effective Java* makes the same argument as "consider static factory methods instead of constructors".

## Motivation

Constructors are special functions, and their specialness is also their limitation. In TypeScript, and in most class-based languages:

- **A constructor has one name: the class name.** `new Shipment(...)` cannot tell you whether you are making a standard, express, or freight shipment. You fall back on type codes and flag arguments that callers must get right.
- **A constructor must be called with `new`.** That makes it awkward to pass around as a function, and code that wants "something that creates shipments" has to know it is dealing with a class.
- **A constructor always creates a new instance of exactly that class.** It cannot return a subclass chosen by its arguments, reuse an existing instance, or return `null` or an error result for invalid input. (JavaScript technically allows a constructor to return a different object, but TypeScript code that relies on it is surprising and hard to type well.)
- **A class can have only one constructor implementation.** TypeScript supports overload signatures, but a single body must handle every combination, which tends to produce a tangle of optional parameters and type checks.

A factory function has none of these limits. It has a name you choose, and you can have as many as you need. It can be passed as a value. It can return any subtype, decide between a fresh object and a cached one, or return a `Result` instead of throwing. And because callers depend on the function rather than on `new ClassName`, you can later change what it returns without touching them.

That last point is often the real motivation. Fowler's own example replaces `new Employee(name, "E")`, where `"E"` is a type code for engineer, with `createEngineer(name)`. Once callers use the factory, the type code is hidden, and you can go on to [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/) without any caller noticing. The factory is the seam that makes the bigger change safe.

### How this differs from the creational patterns

This catalog has several entries about object creation, and they are easy to blur together:

- **This refactoring** is a small, local change: wrap a constructor in a function with a better name. No new interfaces, no hierarchy of creators.
- **[Factory Method](../factory-method/)** is the Gang of Four pattern in which a superclass defines a creation method and subclasses override it to decide which concrete class to create. It is about polymorphic creation through inheritance. A factory function produced by this refactoring is not overridden by anyone.
- **[Factory](../factory/)** names the general idea of an object or function whose job is to create other objects, including the Domain-Driven Design sense of a factory for complex aggregates.
- **[Abstract Factory](../abstract-factory/)** provides an interface for creating families of related objects, so client code can switch families at once.
- **[Builder](../builder/)** separates step-by-step construction of a complex object from its final representation. Reach for it when there are many optional parts, rather than a few distinct, named kinds.

Applying this refactoring is often the first step toward one of those patterns, and often the only step you need.

## Mechanics

1. **Create a factory function.** Its body calls the constructor with the same arguments, or with fixed values for arguments that the name now implies (for example, a type code). Give it a name that says what it creates.
2. **Replace each call to the constructor with a call to the factory function.** Run the tests after each one, or after each batch of mechanical replacements.
3. **Limit the constructor's visibility as far as you can.** In TypeScript, mark it `private` if the factory is a static method on the class. If the factory is a top-level function in the same module, the compiler cannot enforce that only it calls `new`, so rely on not exporting the class value (export only its type), a lint rule, or a code review convention.

Fowler's second edition uses a top-level function and notes that the visibility restriction is hard to express in JavaScript. In TypeScript a static method with a `private constructor` gives you the enforcement for free, at the cost of the factory living on the class. Both are reasonable; choose based on whether you want the constructor sealed.

## Example

A fulfillment service creates shipments. The constructor takes a service-level type code and a Boolean flag, and it has grown a list of rules that callers have to know.

```typescript
type ServiceLevel = "standard" | "express" | "freight";

export class Shipment {
  constructor(
    readonly orderId: string,
    readonly serviceLevel: ServiceLevel,
    readonly weightGrams: number,
    readonly requiresSignature: boolean,
  ) {}

  get carrierCode(): string {
    switch (this.serviceLevel) {
      case "standard": return "POST";
      case "express": return "AIR";
      case "freight": return "LTL";
    }
  }

  get promisedDays(): number {
    return this.serviceLevel === "express" ? 1 : this.serviceLevel === "standard" ? 5 : 10;
  }
}
```

The callers spread the business rules around: express shipments always require a signature, freight is only for parcels over 30 kilograms, and nobody remembers which Boolean means what.

```typescript
// checkout
const s1 = new Shipment(order.id, "express", parcel.weightGrams, true);

// warehouse bulk import
const s2 = new Shipment(row.orderId, "freight", row.weightGrams, false);

// customer service re-ship tool
const s3 = new Shipment(ticket.orderId, "standard", ticket.weightGrams, false);
```

**Step 1: create named factories.** Put the rules that every caller was repeating into them. A private constructor keeps anyone from bypassing those rules.

```typescript
export class Shipment {
  private constructor(
    readonly orderId: string,
    readonly serviceLevel: ServiceLevel,
    readonly weightGrams: number,
    readonly requiresSignature: boolean,
  ) {}

  static standard(orderId: string, weightGrams: number): Shipment {
    return new Shipment(orderId, "standard", weightGrams, false);
  }

  static express(orderId: string, weightGrams: number): Shipment {
    return new Shipment(orderId, "express", weightGrams, true);
  }

  static freight(orderId: string, weightGrams: number): Shipment {
    if (weightGrams < 30_000) {
      throw new RangeError(`Freight requires at least 30 kg, got ${weightGrams / 1000} kg`);
    }
    return new Shipment(orderId, "freight", weightGrams, false);
  }

  // carrierCode and promisedDays unchanged
}
```

**Step 2: replace the constructor calls.** The calls now read like the business language.

```typescript
const s1 = Shipment.express(order.id, parcel.weightGrams);
const s2 = Shipment.freight(row.orderId, row.weightGrams);
const s3 = Shipment.standard(ticket.orderId, ticket.weightGrams);
```

**Step 3: the constructor is already private,** so any leftover `new Shipment(...)` is a compile error.

The factories open doors the constructor kept shut. The bulk importer receives the service level as a string from a spreadsheet, so it wants one function that picks the right factory and reports bad rows without throwing:

```typescript
type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export function shipmentFromRow(row: {
  orderId: string;
  serviceLevel: string;
  weightGrams: number;
}): Result<Shipment> {
  try {
    switch (row.serviceLevel) {
      case "standard": return { ok: true, value: Shipment.standard(row.orderId, row.weightGrams) };
      case "express": return { ok: true, value: Shipment.express(row.orderId, row.weightGrams) };
      case "freight": return { ok: true, value: Shipment.freight(row.orderId, row.weightGrams) };
      default: return { ok: false, error: `Unknown service level "${row.serviceLevel}"` };
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

const results = importedRows.map(shipmentFromRow);
const failures = results.filter((r) => !r.ok);
```

A constructor could not have returned a `Result`. And later, when express shipments need extra fields for the air carrier's customs data, you can apply [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/) and have `Shipment.express` return an `ExpressShipment`. No caller changes, because no caller ever named the concrete class.

The factory functions are also plain values, which helps wherever a function is expected:

```typescript
const reshipFactories = { standard: Shipment.standard, express: Shipment.express } as const;
const make = reshipFactories[ticket.requestedLevel];
const reship = make(ticket.orderId, ticket.weightGrams);
```

The static methods in this example do not use `this`, so passing them around unbound is safe.

## When to use

- **When the constructor takes a type code or flag that callers must get right.** Named factories such as `express` and `freight` replace the code with a meaning. See [Remove Flag Argument](../remove-flag-argument/).
- **When you want to return a subclass, or might later.** The factory is the seam for [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/) and for returning different implementations of an interface.
- **When creation should sometimes reuse an instance.** Caching, interning, or returning a shared constant (such as `Money.zero("USD")`) is impossible with `new`.
- **When invalid input should produce a result rather than an exception,** or when validation should run before any object exists.
- **When several ways of creating an object take the same parameter types.** `Temperature.fromCelsius(21)` and `Temperature.fromFahrenheit(70)` cannot both be constructors with one number.
- **When you need a creation function as a value,** for dependency injection, configuration tables, or higher-order code.

## When to not use

- **When the class has one obvious way to be created.** `new Point(x, y)` is perfectly clear. A `createPoint` wrapper adds a name without adding meaning.
- **When a framework must instantiate the class.** Dependency injection containers, ORMs, and decorator-based frameworks often call constructors directly. Keep the constructor accessible for them, and add factories for application code if you still want them.
- **When subclassing is expected.** A `private` constructor prevents subclasses from calling `super(...)`. Use `protected` if subclasses are part of the design.
- **When the object has many optional parts.** Ten factories for ten combinations is worse than one [Builder](../builder/) or one options object.
- **When you actually need polymorphic creation.** If different contexts must create different families of objects, a single factory function will turn into a switch statement. Use [Factory Method](../factory-method/) or [Abstract Factory](../abstract-factory/) instead.

## Inverse refactoring

Fowler's catalog has no named inverse. When a factory function turns out to add nothing (it calls the constructor with the same arguments and has no better name), apply [Inline Function](../inline-function/) to its callers and make the constructor public again.

## Related patterns

- [Factory Method](../factory-method/): the Gang of Four pattern for creation through overridable methods; this refactoring is often its first step.
- [Factory](../factory/): the broader idea of a dedicated creator object or function.
- [Abstract Factory](../abstract-factory/): creating families of related objects behind an interface.
- [Builder](../builder/): the better tool when creation involves many optional parts.
- [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/): the refactoring this one most often enables.
- [Remove Setting Method](../remove-setting-method/): moves values into construction; named factories keep the resulting constructors readable.
- [Remove Flag Argument](../remove-flag-argument/): a type code or Boolean passed to a constructor is a flag argument, and named factories remove it.
- [Change Function Declaration](../change-function-declaration/): use it to rename factories once their roles settle.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 11, "Refactoring APIs", includes Replace Constructor with Factory Function with the `createEngineer` example. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Replace Constructor with Factory Function", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/replaceConstructorWithFactoryFunction.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original Replace Constructor with Factory Method.
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 1, "Consider static factory methods instead of constructors".
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. "Replace Constructors with Creation Methods" and the follow-on refactorings toward Factory.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Factory Method and Abstract Factory.
- Alexander Shvets, "Replace Constructor with Factory Method", Refactoring.Guru. <https://refactoring.guru/replace-constructor-with-factory-method>
- Wikipedia, "Factory method pattern". <https://en.wikipedia.org/wiki/Factory_method_pattern>
