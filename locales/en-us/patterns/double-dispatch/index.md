---
title: Double Dispatch
slug: double-dispatch
category: object-oriented-design
kind: pattern
summary: Choose the code to run based on the run-time types of two objects by making two chained virtual calls, each of which resolves one of the types.
aliases:
  - Multiple polymorphism
tags:
  - polymorphism
  - behavioral
  - dispatch
  - type-systems
related:
  - visitor
  - polymorphism-grasp
  - replace-conditional-with-polymorphism
  - algebraic-data-type
  - open-closed-principle
  - interpreter
  - composite
---

# Double Dispatch

## Summary

Ordinary method calls in object-oriented languages pick an implementation from the run-time type of one object, the receiver. Double Dispatch picks an implementation from the run-time types of two objects: the first call resolves the receiver's type, and that receiver then calls back into the argument, passing itself, so the second call resolves the other type. Dan Ingalls described the technique in 1986 for Smalltalk, and it is the engine inside the [Visitor](../visitor/) pattern.

## Also known as

Multiple polymorphism, the term in Ingalls's original paper. Double dispatch is the two-argument special case of [multiple dispatch](https://en.wikipedia.org/wiki/Multiple_dispatch), which some languages (Common Lisp's CLOS, Julia) provide natively.

## Intent

Select behavior according to the concrete types of two participants in an operation without type tests, so that each combination has its own clearly located implementation and the compiler can help you keep the set of combinations complete.

## Problem

An invoicing service computes sales tax for each invoice line. The tax depends on two things at once: what is being sold and where it is being sold. A physical good in a US state is taxed at the state rate unless it is food and the state exempts food. A digital download in a US state is taxed only in states that tax digital goods. A service is untaxed in the simplified model. In an EU country, physical goods pay the standard value-added tax (VAT) rate, food and e-books pay a reduced rate, and services pay the standard rate.

The first implementation looks like this:

```typescript
function taxFor(item: LineItem, place: Jurisdiction): number {
  if (place instanceof UsState) {
    if (item instanceof PhysicalGood) { /* food exemption, state rate */ }
    else if (item instanceof DigitalGood) { /* digital flag */ }
    else if (item instanceof ServiceItem) { return 0; }
  } else if (place instanceof EuCountry) {
    if (item instanceof PhysicalGood) { /* reduced rate for food */ }
    // ...
  }
  throw new Error("unsupported combination");
}
```

Every new product type or jurisdiction means finding every such nest of type tests and adding branches. Forget one and the error surfaces at run time, in production, on the first invoice that hits the missing combination. Ordinary polymorphism does not help directly: a method on `LineItem` knows the item's type but sees the jurisdiction only through its interface, and vice versa. Overloading looks like it might help, but in TypeScript there are no run-time overloads at all, and in Java and C# overloads are chosen at compile time from the declared type, not the actual one.

## Context and forces

- **Behavior depends on a pair of types.** Neither type alone determines the result.
- **Single dispatch is what the language gives you.** Virtual calls select on the receiver only.
- **Type tests are brittle.** `instanceof` chains scatter knowledge of every combination and fail silently or at run time when a type is added.
- **You want compile-time completeness.** Adding a type should produce errors at every place that must handle it.
- **The two hierarchies change at different rates.** Jurisdictions are added often; product kinds rarely. Which side changes more decides which side is cheap to extend.
- **Cyclic knowledge has a cost.** Making two hierarchies know about each other couples them.

## Solution

Split the decision into two virtual calls.

1. The client calls a method on the first object, passing the second: `item.taxIn(jurisdiction)`. Single dispatch resolves the item's concrete type.
2. Inside, each concrete item calls a method on the second object whose name (or, in languages with overloading, whose parameter type) encodes its own type, passing itself: `jurisdiction.taxOnPhysical(this)`. Single dispatch now resolves the jurisdiction's type, and the item's type is already fixed by which method was called.

The method that finally runs, such as `EuCountry.taxOnPhysical`, knows both concrete types statically and contains just the rule for that pair.

Participants:

- **Primary element** (`LineItem` and its subclasses): declares the first dispatch method and, in each subclass, forwards to the type-specific method on the other participant.
- **Secondary handler** (`Jurisdiction` and its subclasses): declares one method per primary element type and implements the rule for each pair.
- **Client**: calls the first method and never tests types.

[Visitor](../visitor/) is exactly this arrangement with the secondary handler renamed "visitor", the first method renamed `accept`, and the goal of adding new operations over a stable element hierarchy. Double Dispatch is the mechanism; Visitor is one design built on it.

## Structure

```mermaid
sequenceDiagram
    participant C as Invoice (client)
    participant I as PhysicalGood
    participant J as EuCountry
    C->>I: taxIn(jurisdiction)
    Note over I: dispatch 1 resolves item type
    I->>J: taxOnPhysical(this)
    Note over J: dispatch 2 resolves jurisdiction type
    J-->>I: tax in cents
    I-->>C: tax in cents
```

The invoice holds lines typed as `LineItem` and a jurisdiction typed as `Jurisdiction`. It calls `taxIn`. The first virtual call lands in `PhysicalGood`, which knows it is physical and so calls `taxOnPhysical`. The second virtual call lands in `EuCountry`. Two hops, no type tests, and the rule lives in a method named for its pair.

## Example

The rates below are illustrative, not tax advice.

```typescript
type Cents = number;

interface Jurisdiction {
  readonly code: string;
  taxOnPhysical(item: PhysicalGood): Cents;
  taxOnDigital(item: DigitalGood): Cents;
  taxOnService(item: ServiceItem): Cents;
}

interface LineItem {
  readonly sku: string;
  readonly priceCents: Cents;
  taxIn(place: Jurisdiction): Cents;
}

class PhysicalGood implements LineItem {
  constructor(readonly sku: string, readonly priceCents: Cents, readonly isFood: boolean) {}
  taxIn(place: Jurisdiction): Cents { return place.taxOnPhysical(this); }
}

class DigitalGood implements LineItem {
  constructor(readonly sku: string, readonly priceCents: Cents, readonly isEbook: boolean) {}
  taxIn(place: Jurisdiction): Cents { return place.taxOnDigital(this); }
}

class ServiceItem implements LineItem {
  constructor(readonly sku: string, readonly priceCents: Cents) {}
  taxIn(place: Jurisdiction): Cents { return place.taxOnService(this); }
}

const pct = (cents: Cents, rate: number): Cents => Math.round(cents * rate);

class UsState implements Jurisdiction {
  constructor(
    readonly code: string,
    private readonly rate: number,
    private readonly taxesDigital: boolean,
    private readonly exemptsFood: boolean,
  ) {}
  taxOnPhysical(item: PhysicalGood): Cents {
    return item.isFood && this.exemptsFood ? 0 : pct(item.priceCents, this.rate);
  }
  taxOnDigital(item: DigitalGood): Cents {
    return this.taxesDigital ? pct(item.priceCents, this.rate) : 0;
  }
  taxOnService(_item: ServiceItem): Cents { return 0; }
}

class EuCountry implements Jurisdiction {
  constructor(readonly code: string, private readonly standard: number, private readonly reduced: number) {}
  taxOnPhysical(item: PhysicalGood): Cents {
    return pct(item.priceCents, item.isFood ? this.reduced : this.standard);
  }
  taxOnDigital(item: DigitalGood): Cents {
    return pct(item.priceCents, item.isEbook ? this.reduced : this.standard);
  }
  taxOnService(item: ServiceItem): Cents { return pct(item.priceCents, this.standard); }
}
```

The client sees only the two interfaces:

```typescript
function invoiceTax(lines: readonly LineItem[], place: Jurisdiction): Cents {
  return lines.reduce((sum, line) => sum + line.taxIn(place), 0);
}

const cart: LineItem[] = [
  new PhysicalGood("COFFEE-1KG", 2_400, true),
  new PhysicalGood("GRINDER", 8_900, false),
  new DigitalGood("BREW-GUIDE-EPUB", 1_200, true),
  new ServiceItem("INSTALL", 5_000),
];

const places: Record<string, Jurisdiction> = {
  "US-WA": new UsState("US-WA", 0.065, true, true),
  "US-CA": new UsState("US-CA", 0.0725, false, true),
  NL: new EuCountry("NL", 0.21, 0.09),
};

for (const [code, place] of Object.entries(places)) {
  console.log(code, invoiceTax(cart, place));
}
// US-WA 657   (grinder 579 + e-book 78)
// US-CA 645   (grinder only)
// NL 3243     (216 + 1869 + 108 + 1050)
```

Add a `Subscription` item type and the compiler stops you until `Jurisdiction` gets `taxOnSubscription` and both jurisdictions implement it. Add a `CanadianProvince` and you write one class; nothing else changes.

### The TypeScript-native alternative

TypeScript programmers often model closed sets of variants as discriminated unions rather than class hierarchies. You can get the same "every pair handled" guarantee with a table keyed by both discriminants, using a template literal type so the compiler checks the whole matrix:

```typescript
type Item =
  | { kind: "physical"; priceCents: Cents; isFood: boolean }
  | { kind: "digital"; priceCents: Cents; isEbook: boolean }
  | { kind: "service"; priceCents: Cents };
type Place = { kind: "us"; rate: number; taxesDigital: boolean } | { kind: "eu"; standard: number; reduced: number };

type Rule<I extends Item["kind"], P extends Place["kind"]> =
  (item: Extract<Item, { kind: I }>, place: Extract<Place, { kind: P }>) => Cents;
type RuleTable = { [K in `${Item["kind"]}:${Place["kind"]}`]:
  K extends `${infer I extends Item["kind"]}:${infer P extends Place["kind"]}` ? Rule<I, P> : never };

const rules: RuleTable = {
  "physical:us": (i, p) => (i.isFood ? 0 : pct(i.priceCents, p.rate)),
  "digital:us": (i, p) => (p.taxesDigital ? pct(i.priceCents, p.rate) : 0),
  "service:us": () => 0,
  "physical:eu": (i, p) => pct(i.priceCents, i.isFood ? p.reduced : p.standard),
  "digital:eu": (i, p) => pct(i.priceCents, i.isEbook ? p.reduced : p.standard),
  "service:eu": (i, p) => pct(i.priceCents, p.standard),
};

function taxOf(item: Item, place: Place): Cents {
  const rule = rules[`${item.kind}:${place.kind}`] as (i: Item, p: Place) => Cents;
  return rule(item, place);
}
```

Here the dispatch is a table lookup instead of two virtual calls, and a missing key is a compile error. The single cast in `taxOf` is the price of TypeScript not correlating the two discriminants on its own.

## When to use

- The result of an operation depends on the concrete types of two objects, such as collision handling between game entities, tax by item and jurisdiction, or conversion between pairs of formats.
- You are about to write nested `instanceof` or `switch` blocks on two type codes.
- You want the compiler to flag every missing combination when a type is added.
- You are implementing [Visitor](../visitor/) and want to understand why `accept` exists.
- One hierarchy is stable and the other grows: put the type-specific methods on the growing side's interface so growth means adding classes.

## When to not use

- Behavior depends on one type only. Plain polymorphism, or [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/), is enough.
- Both hierarchies grow often. Each new type on the primary side touches every class on the secondary side. This is the [expression problem](https://en.wikipedia.org/wiki/Expression_problem), and double dispatch only moves the pain.
- The combinations are mostly the same, with a few exceptions. A default rule plus a small lookup of overrides is simpler than N times M methods.
- Your language has multiple dispatch or exhaustive [pattern matching](https://en.wikipedia.org/wiki/Pattern_matching) on tuples (Julia, CLOS, Rust, Scala, OCaml). Use the native feature.
- You cannot change the primary classes (they come from a library). You cannot add the first dispatch method, so use a lookup table keyed by type instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No type tests; each pair's rule has its own named method | Two hierarchies become mutually aware, a cyclic dependency |
| Compiler reports missing combinations when a type is added | Adding a primary type touches every secondary class |
| Works with ordinary single-dispatch languages | Control flow bounces between objects and is harder to trace |
| Combines naturally with Visitor, Composite, and Interpreter | N times M methods grow quickly; boilerplate in each primary class |
| Fast: two virtual calls, no reflection | Symmetric operations (A with B equals B with A) need care to avoid duplicated rules |

The central tension is which axis of change you make cheap. Double dispatch makes adding secondary types (jurisdictions, visitors, operations) cheap and adding primary types expensive. If you guess wrong about which side grows, you get the worst of both. Look at your change history before choosing, and prefer a table-driven or pattern-matching design when both sides change often.

## Implementation notes

- **Do not rely on overloading for the second dispatch.** In Java and C#, writing `visit(Physical)` and `visit(Digital)` as overloads works only because the call happens inside the concrete class, where `this` has a precise static type. Called from outside with a base-typed variable, the overload is picked statically and the wrong method runs. TypeScript has no run-time overloads, so use distinct method names.
- **Handle symmetric pairs explicitly.** For collisions, decide whether `asteroid.collideWith(ship)` and `ship.collideWith(asteroid)` share one rule, and route one to the other.
- **Provide defaults deliberately.** An abstract base handler with a default implementation saves boilerplate but brings back the silent-fallthrough problem the pattern was meant to remove. Prefer explicit methods for anything that matters.
- **Arithmetic is the classic case.** Ingalls's paper used numeric coercion: `Integer + Float` should produce a `Float` regardless of operand order. Python's `__add__` and `__radd__` protocol is a language-level version of the same idea.
- **Testing.** Write a table-driven test with one row per pair. If the table has a missing row, so might the code.

## Known uses

- Ingalls's paper applied the technique in Smalltalk to mixed-type arithmetic and to displaying graphical objects on different output media, where the code depends on both the shape and the medium.
- The javac compiler tree API (`com.sun.source.tree.Tree.accept` with a `TreeVisitor`) and the Eclipse JDT `ASTVisitor` are Visitor, and therefore double dispatch, over syntax trees.
- Python's binary operators try the left operand's method and fall back to the right operand's reflected method (for example `__radd__`), so the result depends on both operand types.
- C#'s `dynamic` type performs overload resolution at run time on argument types, which gives double dispatch without the callback.
- Julia and Common Lisp's CLOS choose methods from the types of all arguments, making double dispatch a built-in feature.

## Related patterns

- [Visitor](../visitor/): the best-known application of double dispatch, adding operations over an element hierarchy.
- [Polymorphism](../polymorphism-grasp/): single dispatch, the building block double dispatch chains twice.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): the refactoring for one type axis; double dispatch extends it to two.
- [Algebraic Data Type](../algebraic-data-type/): the functional alternative, where exhaustive matching on a pair of variants replaces the two calls.
- [Open-Closed Principle](../open-closed-principle/): double dispatch keeps one hierarchy open for extension and the other closed.
- [Interpreter](../interpreter/) and [Composite](../composite/): tree structures where Visitor and double dispatch often operate.

## References and further reading

- Daniel H. H. Ingalls, "A Simple Technique for Handling Multiple Polymorphism", *Proceedings of OOPSLA '86*, ACM, 1986. <https://doi.org/10.1145/28697.28732>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The Visitor chapter discusses double dispatch.
- Scott Meyers, *More Effective C++: 35 New Ways to Improve Your Programs and Designs*, Addison-Wesley, 1996. Item 31, "Making functions virtual with respect to more than one object", works through collision handling.
- Philip Wadler, "The Expression Problem", email to the java-genericity mailing list, 1998. <https://homepages.inf.ed.ac.uk/wadler/papers/expression/expression.txt>
- Sonya E. Keene, *Object-Oriented Programming in Common Lisp: A Programmer's Guide to CLOS*, Addison-Wesley, 1989. Native multimethods.
- Julia documentation, "Methods". <https://docs.julialang.org/en/v1/manual/methods/>
- Wikipedia, "Double dispatch". <https://en.wikipedia.org/wiki/Double_dispatch>
