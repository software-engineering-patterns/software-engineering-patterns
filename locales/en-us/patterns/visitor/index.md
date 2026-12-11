---
title: Visitor
slug: visitor
category: object-oriented-design
kind: pattern
summary: Represent an operation over the elements of an object structure as a separate object, so you can add new operations without changing the element classes.
aliases: []
tags:
  - gof
  - behavioral
  - double-dispatch
  - syntax-trees
related:
  - double-dispatch
  - composite
  - interpreter
  - iterator
  - algebraic-data-type
  - open-closed-principle
  - strategy
---

# Visitor

## Summary

Visitor takes an operation that would otherwise be spread as one method across every class in a structure (evaluate, print, validate) and gathers it into a single visitor object with one method per element type. Each element has a single `accept(visitor)` method that calls back the right visitor method, a technique called [double dispatch](https://en.wikipedia.org/wiki/Double_dispatch). You can then add new operations by writing new visitors, without touching the element classes.

## Intent

Represent an operation to be performed on the elements of an object structure. Visitor lets you define a new operation without changing the classes of the elements on which it operates. This is the wording of the [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) book, and it is precise about the trade: new operations are cheap, new element types are not.

## Problem

A promotions engine lets marketers build eligibility rules for discounts: "gold customers who either buy the KETTLE-01 kettle or spend at least $100, unless the cart contains a gift card". The rules are trees made of a few node types: minimum subtotal, contains SKU, customer tier, and the combinators all-of, any-of, and not. Marketers build them in an admin screen, and the trees are stored as JSON.

The first operation was evaluation: does this cart qualify? So each node class got an `evaluate(cart)` method. Then the admin screen needed a readable description, so every class got `describe()`. Then the cache team needed to know which SKUs a rule mentions, so the storefront can invalidate promotions when those products change: every class got `referencedSkus()`. Then the pricing team wanted a cost estimate to reject rules too expensive to run at checkout. Then compliance wanted a check for rules that target protected categories.

Each new requirement edits all six node classes. The node classes, which should be a small, stable vocabulary, now import formatting helpers, cache keys, and compliance lists. The code for "describe a rule" is spread across six files, so reviewing it means opening all of them. And each team needs to change the same core files for its own feature, so they constantly conflict.

The node types barely change. The operations keep coming. You want each operation in one place.

## Context and forces

- **The structure is stable.** The set of element types (here, rule node types) changes rarely, and adding one is a deliberate, reviewed event.
- **Operations multiply.** New analyses, transformations, and renderings of the structure arrive regularly, often from different teams.
- **Each operation needs type-specific logic.** Describing an all-of node is different from describing a SKU check, so you cannot write one generic method.
- **Operations should be cohesive.** All the logic for "describe" belongs together, along with any state it accumulates.
- **Element classes should stay focused.** They should model the domain, not host every concern that wants to walk them.
- **Single dispatch is not enough.** Most object-oriented languages choose a method by the type of one object only; you need the choice to depend on both the operation and the element type.

## Solution

Declare a visitor interface with one method per concrete element type, such as `visitMinSubtotal` and `visitAllOf`. Give each element a method `accept(visitor)` that calls the visitor method for its own type, passing itself. Write each operation as a class that implements the visitor interface. To run an operation, call `element.accept(operation)`.

The participants are:

- **Visitor**: the interface with one `visitX` method per concrete element type. Making it generic in the result type, `RuleVisitor<R>`, lets each operation return its own kind of value.
- **Concrete visitors**: the operations, such as `Evaluate`, `Describe`, and `ReferencedSkus`. Each keeps its own state, such as the cart being evaluated.
- **Element**: the interface with `accept(visitor)`.
- **Concrete elements**: the node classes. Each `accept` is one line and never changes.
- **Object structure**: the collection or tree of elements, often a [Composite](../composite/). Here, composite nodes hold children, and visitors recurse into them.

The two calls (`rule.accept(visitor)` then `visitor.visitAllOf(rule)`) are the double dispatch. The first selects on the element's type, the second on the visitor's type, so the method that runs depends on both.

## Structure

```mermaid
classDiagram
    class Rule {
        <<interface>>
        +accept(visitor) R
    }
    class RuleVisitor~R~ {
        <<interface>>
        +visitMinSubtotal(rule) R
        +visitContainsSku(rule) R
        +visitCustomerTier(rule) R
        +visitAllOf(rule) R
        +visitAnyOf(rule) R
        +visitNot(rule) R
    }
    class MinSubtotal
    class ContainsSku
    class AllOf {
        +rules: Rule[]
    }
    class Evaluate
    class Describe
    class ReferencedSkus
    Rule <|.. MinSubtotal
    Rule <|.. ContainsSku
    Rule <|.. AllOf
    AllOf o--> Rule : children
    RuleVisitor <|.. Evaluate
    RuleVisitor <|.. Describe
    RuleVisitor <|.. ReferencedSkus
    Rule ..> RuleVisitor : accept calls
```

The diagram omits `CustomerTierIs`, `AnyOf`, and `Not` for space; they follow the same shape. Elements depend only on the visitor interface. Each concrete visitor implements every `visit` method. Adding a new operation means adding a box on the right; adding a new element type means adding a method to `RuleVisitor` and therefore to every visitor on the right.

## Example

The element classes are small. Their only behavior is `accept`.

```typescript
type Tier = "standard" | "gold" | "platinum";

interface RuleVisitor<R> {
  visitMinSubtotal(rule: MinSubtotal): R;
  visitContainsSku(rule: ContainsSku): R;
  visitCustomerTier(rule: CustomerTierIs): R;
  visitAllOf(rule: AllOf): R;
  visitAnyOf(rule: AnyOf): R;
  visitNot(rule: Not): R;
}

interface Rule {
  accept<R>(visitor: RuleVisitor<R>): R;
}

class MinSubtotal implements Rule {
  constructor(readonly cents: number) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitMinSubtotal(this); }
}

class ContainsSku implements Rule {
  constructor(readonly sku: string) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitContainsSku(this); }
}

class CustomerTierIs implements Rule {
  constructor(readonly tier: Tier) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitCustomerTier(this); }
}

class AllOf implements Rule {
  constructor(readonly rules: readonly Rule[]) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitAllOf(this); }
}

class AnyOf implements Rule {
  constructor(readonly rules: readonly Rule[]) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitAnyOf(this); }
}

class Not implements Rule {
  constructor(readonly rule: Rule) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitNot(this); }
}
```

Each operation is one class, with all of its logic together:

```typescript
interface CartSnapshot {
  subtotalCents: number;
  skus: ReadonlySet<string>;
  customerTier: Tier;
}

class Evaluate implements RuleVisitor<boolean> {
  constructor(private readonly cart: CartSnapshot) {}
  visitMinSubtotal(r: MinSubtotal): boolean { return this.cart.subtotalCents >= r.cents; }
  visitContainsSku(r: ContainsSku): boolean { return this.cart.skus.has(r.sku); }
  visitCustomerTier(r: CustomerTierIs): boolean { return this.cart.customerTier === r.tier; }
  visitAllOf(r: AllOf): boolean { return r.rules.every((child) => child.accept(this)); }
  visitAnyOf(r: AnyOf): boolean { return r.rules.some((child) => child.accept(this)); }
  visitNot(r: Not): boolean { return !r.rule.accept(this); }
}

const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

class Describe implements RuleVisitor<string> {
  visitMinSubtotal(r: MinSubtotal): string { return `subtotal is at least ${dollars(r.cents)}`; }
  visitContainsSku(r: ContainsSku): string { return `cart contains ${r.sku}`; }
  visitCustomerTier(r: CustomerTierIs): string { return `customer is ${r.tier}`; }
  visitAllOf(r: AllOf): string { return `(${r.rules.map((c) => c.accept(this)).join(" and ")})`; }
  visitAnyOf(r: AnyOf): string { return `(${r.rules.map((c) => c.accept(this)).join(" or ")})`; }
  visitNot(r: Not): string { return `not ${r.rule.accept(this)}`; }
}

class ReferencedSkus implements RuleVisitor<string[]> {
  visitMinSubtotal(): string[] { return []; }
  visitContainsSku(r: ContainsSku): string[] { return [r.sku]; }
  visitCustomerTier(): string[] { return []; }
  visitAllOf(r: AllOf): string[] { return r.rules.flatMap((c) => c.accept(this)); }
  visitAnyOf(r: AnyOf): string[] { return r.rules.flatMap((c) => c.accept(this)); }
  visitNot(r: Not): string[] { return r.rule.accept(this); }
}
```

Using them looks the same for every operation:

```typescript
const goldKettlePromo: Rule = new AllOf([
  new CustomerTierIs("gold"),
  new AnyOf([new ContainsSku("KETTLE-01"), new MinSubtotal(10_000)]),
  new Not(new ContainsSku("GIFT-CARD")),
]);

const cart: CartSnapshot = {
  subtotalCents: 6_499,
  skus: new Set(["KETTLE-01", "MUG-02"]),
  customerTier: "gold",
};

console.log(goldKettlePromo.accept(new Evaluate(cart)));   // true
console.log(goldKettlePromo.accept(new Describe()));
// (customer is gold and (cart contains KETTLE-01 or subtotal is at least $100.00) and not cart contains GIFT-CARD)
console.log(goldKettlePromo.accept(new ReferencedSkus())); // ["KETTLE-01", "GIFT-CARD"]
```

When compliance asks for its check next quarter, it writes one new class that implements `RuleVisitor<string[]>` and returns violations. No node class changes. And when someone adds a seventh node type, the compiler lists every visitor that lacks the new method, which is exactly the list of operations that need a decision.

In TypeScript you often get the same benefits with less code from a [tagged union](https://en.wikipedia.org/wiki/Tagged_union) and an exhaustive `switch`, because the language can dispatch on the `kind` field directly:

```typescript
type RuleNode =
  | { kind: "minSubtotal"; cents: number }
  | { kind: "containsSku"; sku: string }
  | { kind: "allOf"; rules: RuleNode[] }
  | { kind: "not"; rule: RuleNode };

function referencedSkus(node: RuleNode): string[] {
  switch (node.kind) {
    case "minSubtotal": return [];
    case "containsSku": return [node.sku];
    case "allOf": return node.rules.flatMap(referencedSkus);
    case "not": return referencedSkus(node.rule);
    default: {
      const unhandled: never = node; // compile error if a kind is missing
      throw new Error(`unknown rule ${JSON.stringify(unhandled)}`);
    }
  }
}
```

This is the functional answer to the same problem, an [Algebraic Data Type](../algebraic-data-type/) with [pattern matching](https://en.wikipedia.org/wiki/Pattern_matching). It also maps directly onto the JSON the admin screen stores. Prefer it for data you own; keep the class-based Visitor when elements carry behavior or invariants of their own, or when you are extending a library that already exposes a visitor interface.

## When to use

- The element types of a structure are stable, but you keep adding operations over them.
- Many distinct, unrelated operations need type-specific logic for each element, and you do not want to clutter the element classes with them.
- You are working with [abstract syntax trees](https://en.wikipedia.org/wiki/Abstract_syntax_tree): compilers, linters, code formatters, query builders, and rule engines.
- Operations need to accumulate state across a traversal (a symbol table, a running cost, a list of violations), which fits naturally in a visitor's fields.
- Different teams own different operations and should not need to edit shared element classes.
- Your language lacks pattern matching on types and you want the compiler to flag every operation that misses a new element type.

## When to not use

- The element types change often. Each new type forces a change to the visitor interface and every visitor, the reverse of what the pattern optimizes for.
- There are only one or two operations. Methods on the elements, or plain polymorphism, are simpler.
- Your language has discriminated unions and exhaustive pattern matching (TypeScript, Rust, Kotlin, Scala, F#, modern Java and C#). The union-and-switch form above gives the same safety with less ceremony.
- Operations need private access to element internals. Visitors work through public members, so you would have to weaken encapsulation.
- You only need to walk a structure and do the same thing at every element. That is an [Iterator](../iterator/) or a simple recursive function.

## Trade-offs

| Pros | Cons |
| --- | --- |
| New operations are added without touching element classes | New element types require changing every visitor |
| Each operation's logic and state live together in one class | Element classes must expose enough public state for visitors to work |
| Element classes stay small and focused on the domain | Two-step dispatch through `accept` is indirect and confuses newcomers |
| The compiler flags visitors that miss an element type | Boilerplate: one `accept` per element and one method per element in every visitor |
| Works across class hierarchies that share no useful base class | Traversal order is easy to get inconsistent when each visitor recurses on its own |

The central tension is the [expression problem](https://en.wikipedia.org/wiki/Expression_problem): you can make it easy to add new types or easy to add new operations, but ordinary designs do not make both easy. Classic object-oriented code (a method per operation on each class) makes new types cheap and new operations expensive. Visitor flips that. Choose it when your structure is stable and your operations are not, and be honest about which of the two is really changing.

## Implementation notes

- **Decide who traverses.** Recursing inside the visitor (as above) gives each operation control over order and short-circuiting. A separate walker that calls the visitor at each node removes repeated recursion code but makes early exit harder. Compilers often offer both.
- **Return values instead of mutating.** A generic `RuleVisitor<R>` lets visitors return results, which composes better than visitors that write into a shared field. Use accumulator fields only when the result is naturally built up, like a symbol table.
- **Offer a default base visitor.** A base class whose methods recurse into children and return a neutral value lets each concrete visitor override only the nodes it cares about. Babel and ESLint visitors work this way, keyed by node type.
- **Name methods by type.** Use `visitAllOf` rather than overloading `visit`; TypeScript has no run-time overloading, and distinct names make dispatch explicit.
- **Consider Acyclic Visitor for open hierarchies.** Robert C. Martin's variant replaces the single visitor interface with one small interface per element type and a run-time check, so new element types do not force changes to every visitor. You trade compile-time completeness for that flexibility.
- **Rebuild immutable trees with transforming visitors.** A visitor that returns new nodes (`RuleVisitor<Rule>`) is the standard way to simplify, optimize, or rewrite trees without mutating them.
- **Test each visitor against small trees.** Visitors are pure functions of the tree and their inputs, which makes table-driven tests straightforward.

## Known uses

- Babel plugins declare a visitor object with methods keyed by syntax node type, and the Babel traverser calls them while walking the tree.
- ESLint rules return an object of node-type handlers that the linter calls as it walks the syntax tree.
- ANTLR can generate a visitor interface for any grammar, with one method per parse rule.
- The .NET Roslyn compiler platform provides `CSharpSyntaxVisitor` and `CSharpSyntaxWalker` base classes for analyzers and code fixes.
- Java's annotation processing API defines `ElementVisitor` and `TypeVisitor` in `javax.lang.model`.

## Related patterns

- [Double Dispatch](../double-dispatch/): the mechanism Visitor uses to choose behavior by both element and operation type.
- [Composite](../composite/): the usual structure a visitor walks; composite nodes pass the visitor to their children.
- [Interpreter](../interpreter/): defines a grammar as a class hierarchy; Visitor is the common way to add evaluation, printing, and analysis to it.
- [Iterator](../iterator/): walks a structure without type-specific behavior; Visitor adds behavior per element type.
- [Algebraic Data Type](../algebraic-data-type/): the functional alternative, with pattern matching replacing `accept` and `visit`.
- [Open-Closed Principle](../open-closed-principle/): Visitor keeps element classes closed to modification while staying open to new operations, and gives up the same property for new element types.
- [Strategy](../strategy/): also packages behavior in an object, but a strategy is one algorithm with one interface, not one method per element type.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Visitor.
- Robert Nystrom, *Crafting Interpreters*, Genever Benning, 2021, chapter "Representing Code". Builds a syntax tree visitor step by step and discusses the expression problem. <https://craftinginterpreters.com/representing-code.html>
- Robert C. Martin, "Acyclic Visitor", in Robert C. Martin, Dirk Riehle, and Frank Buschmann (editors), *Pattern Languages of Program Design 3*, Addison-Wesley, 1997.
- Jens Palsberg and C. Barry Jay, "The Essence of the Visitor Pattern", Proceedings of the 22nd International Computer Software and Applications Conference (COMPSAC), IEEE, 1998.
- Philip Wadler, "The Expression Problem", message to the java-genericity mailing list, 1998. The note that named the problem Visitor sits on one side of.
- Terence Parr, *The Definitive ANTLR 4 Reference*, Pragmatic Bookshelf, 2013. Covers generated listeners and visitors for parse trees.
- Jamie Kyle, "Babel Plugin Handbook". <https://github.com/jamiebuilds/babel-handbook>
- Refactoring.Guru, "Visitor". <https://refactoring.guru/design-patterns/visitor>
- Wikipedia, "Visitor pattern". <https://en.wikipedia.org/wiki/Visitor_pattern>
