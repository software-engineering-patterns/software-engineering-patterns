---
title: Marker Interface
slug: marker-interface
category: object-oriented-design
kind: pattern
summary: Tag a type with an interface that adds no methods, so code can check at compile time or run time that a value has a property the type system cannot otherwise express.
aliases:
  - Tagging Interface
  - Tag Interface
tags:
  - interfaces
  - type-system
  - metadata
  - java
related:
  - branded-type
  - interface-segregation-principle
  - liskov-substitution-principle
  - extension-object
  - intention-revealing-interface
  - stringly-typed
---

# Marker Interface

## Summary

A marker interface declares no behavior of its own. A class implements it only to say "I have this property": I am safe to serialize, safe to log, safe to retry. Code that cares checks for the marker, either through the type system at compile time or with a run-time test. In TypeScript, an empty interface marks nothing, because of structural typing, so the marker must carry a unique symbol property to work.

## Also known as

Tagging interface or tag interface. The Java documentation itself calls `java.util.EventListener` "a tagging interface". The [Wikipedia article](https://en.wikipedia.org/wiki/Marker_interface_pattern) uses the name "marker interface pattern".

## Intent

Attach a semantic property to a type in a way that the compiler can check and that code can test, without adding any methods. Joshua Bloch, in *Effective Java*, argues that this is the advantage of a marker interface over an annotation: it defines a type, so mistakes can be caught at compile time instead of at run time.

## Problem

Consider the event pipeline of an e-commerce platform. Every domain event (`OrderPlaced`, `PaymentCaptured`, `CustomerRegistered`, `AddressChanged`) is written to the application log for debugging. That was fine until the privacy review: `CustomerRegistered` contains an email address and a date of birth, and `AddressChanged` contains a street address. Both ended up in a log index that dozens of engineers can search and that is retained for a year.

The quick fix is a deny list in the logger: skip events whose name is `CustomerRegistered` or `AddressChanged`. Two months later someone adds `PhoneNumberVerified` and forgets the list. The deny list fails open: every new event is logged unless someone remembers to exclude it. A string comparison on class names is also [Stringly Typed](../stringly-typed/) and breaks under minification.

You want the opposite default. An event should reach the log only when its author has explicitly declared it safe, and the compiler should reject `logger.event(customerRegistered)` before the code ships. The property "safe to log" has no methods: there is nothing to call. It is a claim about the data that a type should carry.

## Context and forces

- **Some properties have no behavior.** Safe to log, safe to cache, idempotent, immutable: these are promises, not operations.
- **Fail-closed beats fail-open.** For safety properties, unmarked should mean "not allowed" so new types are excluded until someone thinks about them.
- **Compile-time checks are cheaper than incidents.** A type error in the editor beats a privacy finding in production.
- **Some checks must happen at run time.** Values arriving through generic plumbing (message buses, plugin hooks) have lost their static types.
- **Structural typing ignores names.** In TypeScript, two types with the same shape are the same type, so a marker must change the shape.
- **Markers are inherited.** A subclass of a marked class is marked too, whether or not that is still true.

## Solution

Define an interface whose only purpose is to name the property. Types that have the property implement it; code that requires the property accepts only that interface, and code that receives untyped values tests for it.

The participants are:

- **Marker**: the interface, such as `SafeToLog`. In nominally typed languages (Java, C#) it can be empty. In TypeScript it holds one property keyed by a [unique symbol](https://www.typescriptlang.org/docs/handbook/symbols.html), which makes it impossible to satisfy by accident.
- **Marked types**: the classes or object types that implement the marker, explicitly opting in.
- **Consumer**: a function or service whose parameter type requires the marker (`event(payload: SafeToLog)`), or that checks for it at run time with a type guard.

In a [structural type system](https://en.wikipedia.org/wiki/Structural_type_system) such as TypeScript's, the pattern blends into [Branded Type](../branded-type/). The difference is focus: a branded type marks a value, usually a primitive, so that a `CustomerId` string cannot be passed where an `OrderId` is expected. A marker interface marks a class or object type with a capability that consumers check. Both rely on a property that only deliberate code can supply.

## Structure

```mermaid
classDiagram
    class SafeToLog {
        <<interface>>
        +[SafeToLog]: true
    }
    class OrderPlaced {
        +orderId: string
        +totalCents: number
    }
    class PaymentCaptured {
        +paymentId: string
        +amountCents: number
    }
    class CustomerRegistered {
        +customerId: string
        +email: string
    }
    class EventLogger {
        +event(payload: SafeToLog)
        +maybeEvent(payload: unknown)
    }
    SafeToLog <|.. OrderPlaced
    SafeToLog <|.. PaymentCaptured
    EventLogger ..> SafeToLog : accepts only
```

`OrderPlaced` and `PaymentCaptured` implement the marker; `CustomerRegistered` does not. The logger's typed method accepts only `SafeToLog`, so passing a `CustomerRegistered` fails to compile. Its untyped entry point, used by the generic event bus, checks for the marker at run time and logs only the event name and id for unmarked events.

## Example

First, the trap. In TypeScript an empty interface does nothing useful, because every object structurally satisfies it:

```typescript
interface Serializable {} // a Java habit that does not work here

function persist(value: Serializable): void { /* ... */ }
persist({ socket: new WebSocket("wss://example.com") }); // compiles fine
```

A unique symbol fixes that. The symbol is both the run-time tag and the key of the type's only member, so the marker exists in both worlds:

```typescript
export const SafeToLog: unique symbol = Symbol("SafeToLog");
export interface SafeToLog {
  readonly [SafeToLog]: true;
}

export function isSafeToLog(value: unknown): value is SafeToLog {
  return typeof value === "object" && value !== null && (value as Record<PropertyKey, unknown>)[SafeToLog] === true;
}
```

Events opt in explicitly. Unmarked events are excluded by default:

```typescript
interface DomainEvent {
  readonly type: string;
  readonly aggregateId: string;
  readonly occurredAt: Date;
}

class OrderPlaced implements DomainEvent, SafeToLog {
  readonly [SafeToLog] = true as const;
  readonly type = "OrderPlaced";
  readonly occurredAt = new Date();
  constructor(readonly aggregateId: string, readonly totalCents: number, readonly itemCount: number) {}
}

class PaymentCaptured implements DomainEvent, SafeToLog {
  readonly [SafeToLog] = true as const;
  readonly type = "PaymentCaptured";
  readonly occurredAt = new Date();
  constructor(readonly aggregateId: string, readonly amountCents: number, readonly provider: string) {}
}

class CustomerRegistered implements DomainEvent {
  readonly type = "CustomerRegistered";
  readonly occurredAt = new Date();
  constructor(readonly aggregateId: string, readonly email: string, readonly dateOfBirth: string) {}
}
```

The logger offers a typed path that enforces the marker at compile time and a defensive path for values whose static type has been lost:

```typescript
class EventLogger {
  constructor(private readonly sink: (line: string) => void) {}

  event(payload: DomainEvent & SafeToLog): void {
    this.sink(JSON.stringify({ level: "info", ...payload }));
  }

  maybeEvent(payload: DomainEvent): void {
    if (isSafeToLog(payload)) return this.event(payload);
    // Fail closed: log only metadata for events nobody has reviewed.
    this.sink(JSON.stringify({ level: "info", type: payload.type, aggregateId: payload.aggregateId, redacted: true }));
  }
}

const logger = new EventLogger(console.log);

logger.event(new OrderPlaced("ord-5531", 12_998, 3));
// logger.event(new CustomerRegistered("cust-77", "ana@example.com", "1990-04-12"));
//   compile error: property '[SafeToLog]' is missing

const fromBus: DomainEvent[] = [
  new PaymentCaptured("pay-881", 12_998, "card"),
  new CustomerRegistered("cust-77", "ana@example.com", "1990-04-12"),
];
for (const e of fromBus) logger.maybeEvent(e);
// {"level":"info","type":"PaymentCaptured",...,"amountCents":12998,"provider":"card"}
// {"level":"info","type":"CustomerRegistered","aggregateId":"cust-77","redacted":true}
```

Symbol-keyed properties are skipped by `JSON.stringify`, so the marker does not leak into log lines, and spreading a class instance copies only its own enumerable fields, which is what you want for these flat event objects.

## When to use

- A type has a property that consumers must rely on but that involves no behavior: safe to log, safe to cache, idempotent, immutable, approved for export.
- You want fail-closed behavior, where new types are excluded until their authors opt in.
- You want the compiler to enforce the property at the call sites that matter, not only a run-time check.
- Values flow through generic infrastructure (message buses, middleware, serializers) that must make decisions without knowing every concrete type.
- In Java or C#, you need a type that methods can accept as a parameter, which an annotation or attribute cannot provide.

## When to not use

- The property comes with behavior. If "serializable" means "has a `toJSON()` method", put that method on the interface and drop the marker.
- You only need run-time metadata, such as a framework scanning classes at startup. Annotations, attributes, or decorators fit better, and Microsoft's .NET design guidelines recommend custom attributes over marker interfaces for that reason.
- The property applies to values rather than types (this string is a validated email). Use a [Branded Type](../branded-type/).
- Subclasses might not keep the property. A marker is inherited, so a `SafeToLog` event subclass that adds an email field is still marked. If that risk is high, mark only final classes or use a check that is not inherited.
- The set of marked types is small, fixed, and known. A discriminated union of exactly those types is clearer and fully checked.
- You are in TypeScript and tempted to write an empty interface. It will accept everything and protect nothing.

## Trade-offs

| Pros | Cons |
| --- | --- |
| The property becomes a type that the compiler checks at call sites | Says nothing about how the property is achieved; the marker is a promise, not a proof |
| Opt-in marking makes the default fail closed | Inherited by subclasses even when the property no longer holds |
| Works at run time and compile time when backed by a symbol | In structural type systems, a naive empty marker is worthless |
| Cheap: no methods to implement, no extra objects | Can multiply into many tiny interfaces that are hard to audit |
| Searchable: "find implementations" lists every opted-in type | Cannot carry parameters, unlike annotations or attributes |

The central tension is between a checked promise and a trusted one. The compiler can verify that a class says it is safe to log; it cannot verify that the class actually is. The marker moves the decision to the right place (the author of the type, at the moment of writing it) and makes it visible in code review, but someone still has to make the decision carefully. Pair markers with tests or lint rules where the property can be checked mechanically, for example by asserting that no field named `email` appears on a marked type.

## Implementation notes

- **Use a unique symbol in TypeScript.** A string-named property such as `__safeToLog` also works but can collide and can be set by accident from untyped data such as parsed JSON. A symbol cannot appear in JSON.
- **Export the symbol from one module.** Two copies of the module (for example, two package versions) produce two different symbols, and run-time checks fail. Use `Symbol.for("acme.SafeToLog")` if markers must work across bundles, at the cost of a global name.
- **Keep the type guard next to the marker.** Consumers should never inspect the symbol directly.
- **Prefer intersection types for typed consumers.** `DomainEvent & SafeToLog` keeps the consumer's other requirements in the signature.
- **Watch inheritance.** If subclasses can add sensitive data, review markers on base classes, or seal classes with a convention or lint rule.
- **Consider the annotation alternative.** Bloch's guidance is that if you want to define a type, use a marker interface; if you need to mark elements other than classes, or work within an annotation-heavy framework, use an annotation. TypeScript decorators are the closest analog to annotations but are run-time only.
- **Test the default.** A unit test that constructs an unmarked event and asserts it is redacted protects the fail-closed property from future refactors.

## Known uses

- Java's `java.io.Serializable` marks classes whose instances the built-in serialization may write; `ObjectOutputStream` refuses objects whose classes do not implement it.
- Java's `java.util.RandomAccess` marks list implementations with fast indexed access, so generic algorithms can choose a faster strategy.
- Java's `java.lang.Cloneable` changes the behavior of `Object.clone()`; Bloch cites it as an example of how not to design such an interface, because the marker alters a superclass method rather than defining a type.
- Java's `java.util.EventListener` is documented as a tagging interface that all event listener interfaces extend.
- .NET favors attributes such as `SerializableAttribute`, and its code analysis rule CA1040 warns against empty interfaces unless the marking must be checked at compile time.

## Related patterns

- [Branded Type](../branded-type/): the same unique-property trick applied to values, typically primitives, to get nominal typing in a structural type system.
- [Interface Segregation Principle](../interface-segregation-principle/): a marker is the limiting case of a narrow interface, with zero methods.
- [Liskov Substitution Principle](../liskov-substitution-principle/): a marked class's subclasses inherit the promise and must keep it.
- [Extension Object](../extension-object/): when a capability needs behavior and is optional per instance, ask for an extension instead of checking a marker.
- [Intention-Revealing Interface](../intention-revealing-interface/): a well-named marker states intent in the type system.
- [Stringly Typed](../stringly-typed/): the anti-pattern a marker replaces when code checks class names or string flags.

## References and further reading

- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 41, "Use marker interfaces to define types", and Item 39, "Prefer annotations to naming patterns".
- Java SE documentation, "Interface Serializable". <https://docs.oracle.com/javase/8/docs/api/java/io/Serializable.html>
- Java SE documentation, "Interface RandomAccess". <https://docs.oracle.com/javase/8/docs/api/java/util/RandomAccess.html>
- Java SE documentation, "Interface EventListener". <https://docs.oracle.com/javase/8/docs/api/java/util/EventListener.html>
- Microsoft Learn, "Interface Design" (.NET Framework design guidelines). <https://learn.microsoft.com/en-us/dotnet/standard/design-guidelines/interface>
- Microsoft Learn, "CA1040: Avoid empty interfaces". <https://learn.microsoft.com/en-us/dotnet/fundamentals/code-analysis/quality-rules/ca1040>
- Krzysztof Cwalina and Brad Abrams, *Framework Design Guidelines*, Addison-Wesley, 2005. The printed source of the .NET guidance on markers and attributes.
- TypeScript Handbook, "Type Compatibility". Explains the structural typing that makes empty markers ineffective. <https://www.typescriptlang.org/docs/handbook/type-compatibility.html>
- Wikipedia, "Marker interface pattern". <https://en.wikipedia.org/wiki/Marker_interface_pattern>
