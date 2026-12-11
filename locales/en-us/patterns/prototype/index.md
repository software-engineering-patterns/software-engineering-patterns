---
title: Prototype
slug: prototype
category: object-oriented-design
kind: pattern
summary: Create new objects by copying a fully configured existing instance instead of building each one from scratch through its class.
aliases:
  - Clone
tags:
  - gof
  - creational
  - copying
  - templates
related:
  - abstract-factory
  - factory-method
  - builder
  - memento
  - flyweight
  - copy-on-write
  - immutable-object
  - registry
---

# Prototype

## Summary

Prototype creates objects by cloning a sample instance, the prototype, that is already configured the way you want. The client asks the prototype to copy itself and then adjusts the copy, without knowing its concrete class or how to rebuild its state. It shines when objects are expensive or fiddly to configure and many new objects start out nearly identical.

## Also known as

Clone. Not to be confused with JavaScript's prototype chain, which is a language mechanism for sharing behavior through delegation (see [prototype-based programming](https://en.wikipedia.org/wiki/Prototype-based_programming)). The two share ancestry in the Self language, but this page is about copying configured objects.

## Intent

Specify the kinds of objects to create using a prototypical instance, and create new objects by copying this prototype. That is the [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) book's definition, and it captures the key move: the template is an object, not a class.

## Problem

You are building the scheduling module for a chain of veterinary clinics. Each clinic offers appointment types: "Annual wellness exam", "Dental cleaning", "Post-op check". An appointment type is not a simple record. It has a duration, buffer time for cleanup, the room features it needs (an X-ray, a surgical table), the staff roles required, a reminder schedule (seven days before by email, one day before by SMS), an intake checklist, and pricing rules. Clinic managers configure these in an admin screen, and each clinic tweaks the defaults.

When a receptionist books an appointment, the system needs a fresh object with all of that configuration, which the receptionist then adjusts: this patient needs a longer slot, this owner wants no SMS. The first implementation had a class per appointment type with hard-coded defaults. That broke immediately, because managers create new types at run time and no developer should be in the loop. The second implementation rebuilt each appointment from database rows on every booking: twelve queries, and subtle bugs when the reconstruction forgot to copy a new field.

What you want is simpler. Keep one fully configured sample of each appointment type in memory and copy it whenever someone books one. The trouble is copying correctly. A shallow copy shares the reminder array, so the receptionist who removes the SMS reminder from one booking removes it from the template and every later booking.

## Context and forces

- **Types are defined by data at run time.** Users or configuration create new kinds of objects, so a class per kind does not scale.
- **Configuration is expensive.** Building an object from scratch involves queries, parsing, or many steps.
- **New objects differ only slightly from a template.** Most fields are copied; a few are changed.
- **The client should not know concrete classes.** It holds "some appointment template" and wants another one like it.
- **Copying is subtle.** Nested mutable state must be copied deeply or shared deliberately; identity fields must be reset.
- **Language support varies.** Some runtimes offer cloning primitives with sharp edges.

## Solution

Give the product a `clone()` operation that returns a new, independent instance with the same configuration. Keep configured prototypes somewhere the client can reach them, often a [Registry](../registry/) keyed by name. To create an object, look up the prototype, clone it, and customize the clone.

The participants are:

- **Prototype**: the interface declaring `clone()`.
- **Concrete prototypes**: classes that implement `clone()` by copying their own state correctly, such as `AppointmentTemplate`.
- **Prototype registry** (optional): a lookup of named, preconfigured prototypes, such as one per clinic.
- **Client**: asks a prototype to clone itself, then adjusts the copy.

The heart of the pattern is the `clone()` implementation. Each class knows which of its fields are values, which are mutable objects that need their own copies (a deep copy), and which are shared, immutable resources that can safely be referenced (a shallow copy). See [object copying](https://en.wikipedia.org/wiki/Object_copying) for the general vocabulary.

## Structure

```mermaid
classDiagram
    class Cloneable~T~ {
        <<interface>>
        +clone() T
    }
    class AppointmentTemplate {
        +name: string
        +durationMinutes: number
        +reminders: Reminder[]
        +requirements: Requirements
        +clone() AppointmentTemplate
    }
    class TemplateRegistry {
        -prototypes: Map
        +register(key, prototype)
        +create(key) AppointmentTemplate
    }
    class BookingService
    Cloneable~T~ <|.. AppointmentTemplate
    TemplateRegistry o--> AppointmentTemplate : holds prototypes
    BookingService --> TemplateRegistry : create(key)
```

The registry holds one configured `AppointmentTemplate` per key. `BookingService` asks the registry for a new instance; the registry clones the stored prototype and returns the copy. The service customizes the copy, and the prototype stays untouched for the next booking.

## Example

The template has a mix of state: plain values, mutable arrays that each booking may change, and an immutable pricing rule that can be shared.

```typescript
type Channel = "email" | "sms";
type StaffRole = "veterinarian" | "technician" | "surgeon";

interface Reminder { channel: Channel; hoursBefore: number }

interface Requirements {
  roomFeatures: Set<string>;
  staff: StaffRole[];
}

interface PricingRule {
  readonly baseCents: number;
  readonly perExtraQuarterHourCents: number;
}

interface Cloneable<T> { clone(): T }

class AppointmentTemplate implements Cloneable<AppointmentTemplate> {
  constructor(
    public name: string,
    public durationMinutes: number,
    public bufferMinutes: number,
    public reminders: Reminder[],
    public requirements: Requirements,
    public intakeChecklist: string[],
    public readonly pricing: PricingRule, // immutable, safe to share
  ) {}

  clone(): AppointmentTemplate {
    return new AppointmentTemplate(
      this.name,
      this.durationMinutes,
      this.bufferMinutes,
      this.reminders.map((r) => ({ ...r })),
      { roomFeatures: new Set(this.requirements.roomFeatures), staff: [...this.requirements.staff] },
      [...this.intakeChecklist],
      this.pricing,
    );
  }

  priceCents(): number {
    const extraQuarters = Math.max(0, Math.ceil((this.durationMinutes - 30) / 15));
    return this.pricing.baseCents + extraQuarters * this.pricing.perExtraQuarterHourCents;
  }
}
```

A registry holds the configured prototypes. In production these are loaded once from the database at startup or when a manager saves changes; here they are built inline.

```typescript
class TemplateRegistry {
  private readonly prototypes = new Map<string, AppointmentTemplate>();

  register(key: string, prototype: AppointmentTemplate): void {
    this.prototypes.set(key, prototype.clone()); // store a private copy
  }

  create(key: string): AppointmentTemplate {
    const prototype = this.prototypes.get(key);
    if (!prototype) throw new Error(`Unknown appointment type: ${key}`);
    return prototype.clone();
  }
}

const registry = new TemplateRegistry();
registry.register(
  "wellness",
  new AppointmentTemplate(
    "Annual wellness exam", 30, 10,
    [{ channel: "email", hoursBefore: 168 }, { channel: "sms", hoursBefore: 24 }],
    { roomFeatures: new Set(["exam-table"]), staff: ["veterinarian", "technician"] },
    ["Vaccination history", "Current medications"],
    Object.freeze({ baseCents: 8_500, perExtraQuarterHourCents: 2_000 }),
  ),
);

// Clinics derive their own prototypes from the chain-wide one.
const seniorWellness = registry.create("wellness");
seniorWellness.name = "Senior wellness exam";
seniorWellness.durationMinutes = 45;
seniorWellness.intakeChecklist.push("Bloodwork consent");
registry.register("wellness-senior", seniorWellness);
```

Booking clones a prototype and customizes the copy. Because `clone()` copied the arrays, the change cannot leak back into the template.

```typescript
const booking = registry.create("wellness");
booking.reminders = booking.reminders.filter((r) => r.channel !== "sms"); // owner opted out
booking.durationMinutes = 60; // anxious patient, longer slot

const next = registry.create("wellness");
console.log(booking.reminders.length, next.reminders.length); // 1 2
console.log(booking.priceCents(), next.priceCents()); // 12500 8500
console.log(registry.create("wellness-senior").intakeChecklist.length); // 3
```

Why not `structuredClone`? The built-in [structuredClone](https://developer.mozilla.org/en-US/docs/Web/API/structuredClone) deep-copies plain data, `Map`, `Set`, and `Date` correctly, which makes it a good tool inside a `clone()` method for data-only fields. It does not preserve class identity, though: `structuredClone(template) instanceof AppointmentTemplate` is `false`, and methods such as `priceCents` disappear. It also throws on functions and copies everything deeply, including immutable objects you meant to share. An explicit `clone()` keeps those decisions visible.

## When to use

- Kinds of objects are defined at run time by users or configuration, and you want to create more of them without a class per kind.
- Creating an object from scratch is expensive (database queries, parsing, network calls, heavy computation), and copying is cheap.
- New objects usually start as near-copies of a template and differ in a few fields: document templates, game entities, test fixtures, default settings.
- You want to avoid a parallel hierarchy of factory classes; a registry of prototypes replaces it with data.
- Client code must produce copies of objects whose concrete class it does not know.

## When to not use

- Objects are cheap and simple to construct. A constructor, a factory function, or an object spread is clearer.
- The object holds resources that cannot be meaningfully copied: open sockets, file handles, locks, database transactions.
- The object graph has cycles or shared references that are hard to copy correctly, and getting it wrong would be silent.
- The objects are immutable. You never need to copy them; share them, and create modified versions with "with" methods (see [Immutable Object](../immutable-object/)).
- You need to save and restore an object's state over time. That is [Memento](../memento/), even if it uses copying underneath.
- What you want is a pool of reusable instances. Copies are new objects, not recycled ones.

## Trade-offs

| Pros | Cons |
| --- | --- |
| New kinds of objects are data, not classes | Every class must implement `clone()` correctly, and it must be updated whenever a field is added |
| Expensive configuration happens once | Deep versus shallow copying is easy to get wrong, and bugs show up far from the cause |
| Clients copy objects without knowing their concrete classes | Cycles and shared references make copying complex |
| Removes the need for parallel factory hierarchies | Identity fields (IDs, timestamps, version numbers) must be reset by hand |
| Copies can be customized freely without affecting the template | A mutable prototype in a registry can be changed by accident, corrupting every later copy |

The central tension is between convenience and correctness of copying. Prototype turns object creation into a single cheap operation, but it relies on every `clone()` implementation knowing exactly which state to duplicate and which to share. The safer your objects are by construction (immutable parts shared, mutable parts few and obvious), the better the pattern works. When most of an object is immutable, cloning reduces to copying a handful of fields, and the risk largely disappears.

## Implementation notes

- **Write a test for independence.** Clone, mutate every mutable field of the copy, and assert that the original did not change. This catches the classic shared-array bug.
- **Make the registry defensive.** Clone on the way in and on the way out, as the example does, so neither the registering code nor a client can mutate the stored prototype.
- **Reset identity.** If the object has an ID, creation timestamp, or version, the clone should get new values or none. Copying an ID creates two objects that claim to be the same record.
- **Share immutable parts.** Freeze shared configuration (like `pricing` above) so sharing it is safe by construction. This is where Prototype meets [Copy-on-Write](../copy-on-write/): share until someone needs to change it.
- **Subclasses must override `clone()`.** A subclass that inherits the parent's `clone()` returns a parent instance. Use the polymorphic `this` type or an abstract method so the compiler notices.
- **Language helpers.** Java's `Cloneable` and `Object.clone()` are widely considered a flawed design (Bloch devotes an item to it); copy constructors or explicit `copy()` methods are preferred. In JavaScript, `structuredClone` is fine for plain data. Avoid JSON round-trips: they lose `Date`, `Map`, `Set`, and `undefined`.
- **Prototype-based factories.** An [Abstract Factory](../abstract-factory/) can be implemented as a set of prototypes, one per product, cloned on request; configuring the factory then means registering different prototypes.

## Known uses

- JavaScript's `structuredClone` and `Object.create` support copying and prototype-based object creation at the language level; the language's object model descends from Self, which pioneered creating objects by cloning.
- Java's `Object.clone()` and the `Cloneable` marker interface are the platform's built-in version of the pattern.
- Unity's `Object.Instantiate` clones "prefab" game objects configured in the editor; Godot's `Node.duplicate()` does the same for scene nodes.
- Office suites and document tools create new documents by copying template files rather than building them from scratch.
- The Design Patterns book's motivating example is a music score editor whose palette tools create notes and staves by cloning prototypes.

## Related patterns

- [Abstract Factory](../abstract-factory/): can store prototypes and clone them instead of subclassing per family.
- [Factory Method](../factory-method/): creates through subclassing; Prototype creates through copying and needs no subclass per product.
- [Builder](../builder/): constructs an object in steps; Prototype starts from a finished object and changes it.
- [Memento](../memento/): also copies state, but to restore an object later rather than to create new ones.
- [Flyweight](../flyweight/): shares one instance among many users; Prototype creates many independent instances.
- [Copy-on-Write](../copy-on-write/): defers copying until mutation, a useful technique inside `clone()`.
- [Immutable Object](../immutable-object/): immutable parts can be shared by clones safely, and fully immutable objects need no cloning.
- [Registry](../registry/): the usual home for named prototypes.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Prototype.
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 13, "Override clone judiciously", on the pitfalls of Java's cloning mechanism.
- David Ungar and Randall B. Smith, "Self: The Power of Simplicity", OOPSLA '87 proceedings, ACM, 1987. The language that made cloning the primary way to create objects.
- Mozilla, "structuredClone() global function", MDN Web Docs. <https://developer.mozilla.org/en-US/docs/Web/API/structuredClone>
- Mozilla, "Inheritance and the prototype chain", MDN Web Docs. <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Inheritance_and_the_prototype_chain>
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. Prototype appears in the appendix of leftover patterns.
- Refactoring.Guru, "Prototype". <https://refactoring.guru/design-patterns/prototype>
- Wikipedia, "Prototype pattern". <https://en.wikipedia.org/wiki/Prototype_pattern>
