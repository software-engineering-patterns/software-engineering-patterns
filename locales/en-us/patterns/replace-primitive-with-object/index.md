---
title: Replace Primitive with Object
slug: replace-primitive-with-object
category: refactorings
kind: refactoring
summary: Wrap a primitive value that carries domain meaning, such as a priority, an email address, or an amount, in a small class of its own so the rules and behavior for that value have one home.
aliases:
  - Replace Data Value with Object
  - Replace Type Code with Class
tags:
  - refactoring
  - encapsulation
  - value-objects
  - domain-modeling
related:
  - primitive-obsession
  - value-object
  - change-reference-to-value
  - change-value-to-reference
  - replace-type-code-with-subclasses
  - introduce-parameter-object
  - encapsulate-variable
  - branded-type
---

# Replace Primitive with Object

## Summary

Replace Primitive with Object takes a value that the code stores as a bare string or number, such as a ticket priority, a phone number, or a temperature, and wraps it in a small class. The class becomes the single place where the value is validated, compared, formatted, and converted. It is the standard cure for [Primitive Obsession](../primitive-obsession/), and the usual way a codebase grows its first [value objects](https://en.wikipedia.org/wiki/Value_object). In the first edition of Martin Fowler's *Refactoring* the same move appeared as two entries, Replace Data Value with Object and Replace Type Code with Class; the second edition merged them under this name.

## Motivation

Early in a project, a primitive is often the honest choice. A support ticket has a priority, and the priority is a string: `"low"`, `"normal"`, `"high"`, `"urgent"`. A customer has a phone number, and the phone number is a string. Nobody wants a class for something that simple.

Then the code grows. Someone needs to sort tickets by priority, so a helper appears that maps strings to numbers. Someone else needs "is this at least high?", and writes a second, slightly different mapping in the escalation module. The reporting page displays priorities with a capital letter, the email template displays them in uppercase, and the API rejects unknown values in one endpoint but not in another. Each piece of logic about priorities lives next to whoever needed it, and none of it lives with the priority itself.

This is what Fowler means when he says that simple values rarely stay simple. The data starts as a primitive because that is all it needs to be. Over time it attracts behavior, and that behavior scatters, because a string has nowhere to put it. The symptoms are familiar:

- The same validation or parsing appears in several places, each slightly different ([Duplicated Code](../duplicated-code/)).
- Functions take three strings in a row, and nothing stops a caller from passing them in the wrong order.
- Comparisons on the value use magic numbers or lookup tables defined far from where the value is created.
- A bug fix to the formatting of the value requires touching many files ([Shotgun Surgery](../shotgun-surgery/)).

Wrapping the primitive in a class gives the behavior a home. Once the class exists, you notice new behavior that belongs there, and moving it in is cheap. Fowler describes this as one of the most valuable refactorings in the toolkit precisely because the payoff compounds: the first version of the class may only hold the value and a `toString`, but it becomes the obvious place for the next rule.

There is a second, quieter benefit: the type system starts working for you. In TypeScript, a `string` parameter accepts any string. A `Priority` parameter accepts only a priority, so a call that passes a customer ID where a priority was expected stops compiling. That is the same goal a [Branded Type](../branded-type/) pursues with less runtime machinery; this refactoring goes further by giving the value behavior as well as identity.

## Mechanics

1. **Encapsulate the field if it is not already.** Apply [Encapsulate Variable](../encapsulate-variable/) so all reads and writes of the primitive go through accessors. This gives you one place to change the representation.
2. **Create a simple value class for the data.** Its constructor takes the existing primitive and stores it. Give it a getter that returns the primitive. Validate in the constructor if the domain has rules, but at first keep the accepted values the same as today so nothing breaks.
3. **Run static checks.** In TypeScript, compile with `strict` enabled.
4. **Change the setter to create an instance of the new class** and store that in the field, then change the field's declared type.
5. **Change the getter to return the primitive** by unwrapping the new object (`this._priority.value`). Callers still see the primitive, so nothing outside the class changes yet.
6. **Test.**
7. **Consider renaming the accessors** with [Change Function Declaration](../change-function-declaration/) so the old getter is clearly the primitive one (`priorityString`) and a new getter returns the object.
8. **Move behavior into the new class one piece at a time.** Each comparison, formatting function, or validation rule that callers performed on the primitive becomes a method on the class. Use [Move Function](../move-function/) and run the tests after each move.
9. **Decide whether the class is a value or a reference.** Almost always it should be an immutable value with equality based on its contents; see [Change Reference to Value](../change-reference-to-value/). If many objects must share and update one instance, you want [Change Value to Reference](../change-value-to-reference/) instead.

Steps 4 and 5 are the trick that keeps this safe in a large codebase: the class appears internally first, and callers move over gradually. You never need a big-bang change.

## Example

A helpdesk application stores ticket priority as a string. Here is the code before the refactoring, including two of the places that interpret the string.

```typescript
// tickets.ts
export class Ticket {
  constructor(
    readonly id: string,
    readonly subject: string,
    private _priority: string,
  ) {}

  get priority(): string {
    return this._priority;
  }

  set priority(value: string) {
    this._priority = value;
  }
}

// escalation.ts
const RANK: Record<string, number> = { low: 0, normal: 1, high: 2, urgent: 3 };

export function needsPager(ticket: Ticket): boolean {
  return (RANK[ticket.priority] ?? 0) >= 2;
}

// queue.ts
export function sortForAgents(tickets: Ticket[]): Ticket[] {
  const order = ["urgent", "high", "normal", "low"];
  return [...tickets].sort(
    (a, b) => order.indexOf(a.priority) - order.indexOf(b.priority),
  );
}
```

There are two separate rankings of the same four values, and an unknown string like `"hgih"` is silently ranked as low in one place and sorted first in the other (`indexOf` returns -1). Nothing validates the input.

**Step 1 and 2: create the value class.** It holds the string, validates it, and is immutable.

```typescript
// priority.ts
const LEVELS = ["low", "normal", "high", "urgent"] as const;
export type PriorityName = (typeof LEVELS)[number];

export class Priority {
  readonly #index: number;

  constructor(value: string) {
    const index = LEVELS.indexOf(value as PriorityName);
    if (index < 0) {
      throw new RangeError(`Unknown priority: "${value}"`);
    }
    this.#index = index;
  }

  get value(): PriorityName {
    return LEVELS[this.#index];
  }

  toString(): string {
    return this.value;
  }
}
```

**Steps 4 and 5: use the class inside Ticket, keep the outside the same.** The getter still returns a string, so `escalation.ts` and `queue.ts` compile and behave as before, except that invalid priorities are now rejected at the door.

```typescript
export class Ticket {
  #priority: Priority;

  constructor(
    readonly id: string,
    readonly subject: string,
    priority: string,
  ) {
    this.#priority = new Priority(priority);
  }

  get priorityString(): string {
    return this.#priority.value;
  }

  get priority(): Priority {
    return this.#priority;
  }

  set priority(value: Priority) {
    this.#priority = value;
  }
}
```

Here step 7 has already happened: `priorityString` is the old string view and `priority` now returns the object. In a real codebase you would do the rename first, update callers of the string getter with your editor's rename tool, then add the object getter.

**Step 8: move behavior in.** The ranking logic that lived in two modules becomes methods on `Priority`. Because `LEVELS` is ordered, the index is the rank.

```typescript
export class Priority {
  // ...constructor, value, and toString as before

  static readonly URGENT = new Priority("urgent");
  static readonly HIGH = new Priority("high");

  equals(other: Priority): boolean {
    return this.#index === other.#index;
  }

  higherThan(other: Priority): boolean {
    return this.#index > other.#index;
  }

  atLeast(other: Priority): boolean {
    return this.#index >= other.#index;
  }

  static compareDescending(a: Priority, b: Priority): number {
    return b.#index - a.#index;
  }
}
```

**After.** The callers now read like the business rules they implement, and there is one ranking.

```typescript
// escalation.ts
export function needsPager(ticket: Ticket): boolean {
  return ticket.priority.atLeast(Priority.HIGH);
}

// queue.ts
export function sortForAgents(tickets: Ticket[]): Ticket[] {
  return [...tickets].sort((a, b) =>
    Priority.compareDescending(a.priority, b.priority),
  );
}

// usage
const tickets = [
  new Ticket("T-101", "Password reset", "low"),
  new Ticket("T-102", "Checkout returns 500", "urgent"),
  new Ticket("T-103", "Invoice PDF misaligned", "normal"),
];

for (const t of sortForAgents(tickets)) {
  console.log(t.id, t.priority.toString(), needsPager(t));
}
// T-102 urgent true
// T-103 normal false
// T-101 low false

new Ticket("T-104", "Typo", "hgih"); // throws RangeError: Unknown priority: "hgih"
```

Notice what the class did not need: no framework, no inheritance, no setters. It is a few lines of code that turn a free-floating string into a concept with rules. The next requirement, say "urgent tickets older than an hour page the on-call lead", has an obvious place for its first half.

A note on JavaScript equality: two `Priority` instances created from `"high"` are different objects, so `===` compares references and returns `false`. That is why the class has an `equals` method, and why code that used to compare strings with `===` must be updated as part of step 8. If you want `===` to keep working, cache one instance per level (a small [Flyweight](../flyweight/)) and make the constructor private behind a `Priority.of(name)` factory.

## When to use

- **When the same parsing, validation, or formatting for a value appears in more than one place.** The class gives that logic a single home and removes the duplicates.
- **When a primitive has rules that the type does not express.** An email address is not any string, a percentage is not any number, a quantity cannot be negative. A constructor that enforces the rule makes invalid states unrepresentable after construction.
- **When several values of the same primitive type travel together and are easy to swap.** Functions taking `(customerId: string, orderId: string, sku: string)` are an accident waiting to happen. Distinct classes (or at least distinct types) make the compiler catch swapped arguments.
- **When a number carries a unit.** Amounts with a currency, durations, distances, and weights all belong in objects so you cannot add meters to feet. Fowler's [Money](../money/) and Quantity patterns are the classic examples.
- **When a type code drives behavior in a few places.** Wrapping the code in a class is the first step; if the behavior grows into `switch` statements, continue with [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/) or [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/).

## When to not use

- **When the value really has no behavior and no rules.** A free-text note on an order is a string. Wrapping it adds a class and a conversion with nothing to show for it, which drifts toward [Speculative Generality](../speculative-generality/).
- **When a type alias or union is enough.** If all you need is to restrict a string to a fixed set and the logic around it is trivial, `type PriorityName = "low" | "normal" | "high" | "urgent"` gives compile-time safety with zero runtime cost. Reach for a class when behavior appears.
- **At serialization boundaries.** JSON, database rows, and message payloads carry primitives. Convert to the object when data enters your domain code and back when it leaves, rather than trying to push value classes through every DTO. See [Data Transfer Object](../data-transfer-object/).
- **In very hot loops over large arrays.** Millions of tiny objects cost allocation and garbage collection time in JavaScript engines. Keep typed arrays or primitives in the numeric kernel and wrap values at its edges. Measure before deciding.
- **When the team cannot update the callers.** If the primitive is part of a published library API, changing its type is a breaking change. Introduce the object internally and keep the primitive at the boundary until a major version.

## Inverse refactoring

There is no named inverse in Fowler's catalog. When a wrapper class turns out to hold no behavior after all, [Inline Class](../inline-class/) folds it back into its owner, and the field reverts to a primitive. That is rare in practice; value classes tend to attract behavior rather than lose it.

## Related patterns

- [Primitive Obsession](../primitive-obsession/): the code smell this refactoring treats.
- [Value Object](../value-object/): the design pattern the new class usually becomes, immutable and compared by value.
- [Change Reference to Value](../change-reference-to-value/): the follow-up that makes the new class immutable with value equality.
- [Change Value to Reference](../change-value-to-reference/): the opposite choice, when one shared, updatable instance is required.
- [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/): the next step when a wrapped type code starts selecting different behavior.
- [Introduce Parameter Object](../introduce-parameter-object/): the sibling refactoring for several primitives that always travel together ([Data Clumps](../data-clumps/)).
- [Branded Type](../branded-type/): a compile-time-only alternative in TypeScript that distinguishes values without wrapping them.
- [Money](../money/): the best-known specific application, an amount paired with its currency.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 7, "Encapsulation", presents Replace Primitive with Object. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Replace Primitive with Object", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/replacePrimitiveWithObject.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original Replace Data Value with Object and Replace Type Code with Class entries.
- Martin Fowler, "ValueObject", martinfowler.com. Why small immutable objects compared by value are worth having. <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Chapter 5 introduces Value Objects as a building block of the domain model.
- Martin Fowler, *Analysis Patterns: Reusable Object Models*, Addison-Wesley, 1996. The Quantity and Range patterns are early, detailed arguments for wrapping numbers with units.
- Ward Cunningham, "The CHECKS Pattern Language of Information Integrity", in *Pattern Languages of Program Design*, Addison-Wesley, 1995. Introduces Whole Value, the idea that domain quantities deserve their own types.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. Exercises on Primitive Obsession and the refactorings that cure it.
- Wikipedia, "Value object". <https://en.wikipedia.org/wiki/Value_object>
