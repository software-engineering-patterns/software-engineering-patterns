---
title: Composite
slug: composite
category: object-oriented-design
kind: pattern
summary: Compose objects into tree structures and let clients treat a single object and a group of objects through the same interface.
aliases:
  - Object Tree
tags:
  - gof
  - structural
  - recursion
  - trees
related:
  - decorator
  - iterator
  - visitor
  - interpreter
  - chain-of-responsibility
  - flyweight
  - builder
  - command
---

# Composite

## Summary

Composite gives individual objects (leaves) and containers of objects (composites) one shared interface, and lets containers hold either kind. Clients call an operation on the root of a [tree](https://en.wikipedia.org/wiki/Tree_(data_structure)) and the operation recurses through it, so the client never has to ask "is this one thing or many?" It is the standard way to model part-whole hierarchies such as documents, menus, file systems, product bundles, and organization charts.

## Also known as

Object Tree is an informal name. The pattern is sometimes described as "part-whole hierarchy", which is the phrase the Design Patterns book uses in its intent.

## Intent

Compose objects into tree structures to represent part-whole hierarchies, and let clients treat individual objects and compositions of objects uniformly. The second half is the point. Trees are easy to build; the pattern is about clients not caring about the difference between a node and a subtree.

## Problem

An online coffee equipment store sells single products (a grinder, a kettle, a bag of beans) and kits. A "Pour-Over Essentials" kit contains a kettle, a dripper, and two packs of filters. Then marketing creates a "Home Barista Starter" kit that contains a grinder, two bags of beans, and the whole Pour-Over Essentials kit, with an extra 10% off.

The first implementation stored kits as a list of SKUs (stock keeping units) and computed a kit's price in the cart service with a loop. When kits started containing kits, someone added a second loop for one level of nesting. Now the same "if it is a kit, loop over its parts" logic appears in pricing, in shipping weight, in the stock availability check, in the packing slip, and in the returns flow. Each copy handles nesting slightly differently. The availability check only goes one level deep, so the site happily sells Starter kits when the warehouse is out of filters. Every new feature that touches catalog items has to know about kits, and every feature written by someone who forgot has a bug.

The repeated type check on "single or group" is the smell. You want a kit to answer "what do you cost?" and "how many can I sell?" the same way a single product does.

## Context and forces

- **The structure is recursive.** Groups contain items and other groups, to any depth.
- **Clients want one vocabulary.** The cart, the shipping calculator, and the packing slip should not branch on the kind of item.
- **Group behavior is usually an aggregation of child behavior.** Price is a discounted sum, weight is a sum, availability is a minimum over parts.
- **New kinds of leaf appear.** Gift cards, digital downloads, and services should slot into kits without touching kit code.
- **Some operations only make sense for groups.** Adding a child to a single product is meaningless, which pulls against having one uniform interface.
- **Invariants span the tree.** A kit must not contain itself, directly or indirectly, and a shared part must be counted correctly.

## Solution

Define a component interface that declares the operations clients need. Implement it in leaf classes, which do the work themselves, and in a composite class, which holds a list of child components and implements each operation by delegating to its children and combining the results. Because a composite is itself a component, composites can contain composites, and the recursion follows naturally.

The participants are:

- **Component**: the shared interface, for example `CatalogItem` with `priceCents()`, `weightGrams()`, and `requirements()`.
- **Leaf**: an object with no children that implements the operations directly, such as `Product`.
- **Composite**: an object that stores children and implements the operations by iterating over them, such as `Bundle`. It also offers child management (`add`, and often `remove`).
- **Client**: works with any `CatalogItem` through the component interface.

A design choice sits in the middle of the pattern: where to declare child management. The Design Patterns book discusses *transparency* (declare `add` and `remove` on the component, so clients never need to know the concrete type, at the cost of leaves that must reject them) versus *safety* (declare them only on the composite, so the type system prevents adding children to a leaf, at the cost of a type check when building trees). In TypeScript, safety is usually the better default: trees are built in a few places and used in many.

## Structure

```mermaid
classDiagram
    class CatalogItem {
        <<interface>>
        +sku: string
        +name: string
        +priceCents() number
        +weightGrams() number
        +requirements(multiplier, into) Map
        +outline(depth) string[]
    }
    class Product {
        +priceCents() number
        +weightGrams() number
    }
    class Bundle {
        -entries: BundleEntry[]
        +add(item, quantity) Bundle
        +priceCents() number
        +weightGrams() number
    }
    CatalogItem <|.. Product
    CatalogItem <|.. Bundle
    Bundle o--> "0..*" CatalogItem : children
```

`Product` and `Bundle` both implement `CatalogItem`. The aggregation from `Bundle` back to `CatalogItem` (not to `Product`) is what makes the structure recursive: a bundle's children can be products or other bundles. A client holding a `CatalogItem` calls `priceCents()`; a product returns its price, and a bundle asks each child and applies its discount.

## Example

The component interface covers what the store needs from any sellable item. `requirements` flattens an item into the leaf SKUs it consumes, which is the correct way to check stock when the same part appears in several branches.

```typescript
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => usd.format(cents / 100);

interface CatalogItem {
  readonly sku: string;
  readonly name: string;
  priceCents(): number;
  weightGrams(): number;
  /** Adds the leaf SKUs this item consumes, times multiplier, to the map. */
  requirements(multiplier: number, into: Map<string, number>): Map<string, number>;
  outline(depth?: number): string[];
}

class Product implements CatalogItem {
  constructor(
    readonly sku: string,
    readonly name: string,
    private readonly unitPriceCents: number,
    private readonly unitWeightGrams: number,
  ) {}

  priceCents() { return this.unitPriceCents; }
  weightGrams() { return this.unitWeightGrams; }

  requirements(multiplier: number, into: Map<string, number>) {
    return into.set(this.sku, (into.get(this.sku) ?? 0) + multiplier);
  }

  outline(depth = 0) {
    return [`${"  ".repeat(depth)}${this.name} (${this.sku}) ${money(this.unitPriceCents)}`];
  }
}

interface BundleEntry { item: CatalogItem; quantity: number }

class Bundle implements CatalogItem {
  private readonly entries: BundleEntry[] = [];

  constructor(readonly sku: string, readonly name: string, private readonly discountPercent = 0) {}

  add(item: CatalogItem, quantity = 1): this {
    if (!Number.isInteger(quantity) || quantity < 1) throw new RangeError(`Invalid quantity ${quantity}`);
    if (item === this || (item instanceof Bundle && item.contains(this))) {
      throw new Error(`Adding ${item.sku} to ${this.sku} would create a cycle`);
    }
    this.entries.push({ item, quantity });
    return this;
  }

  contains(target: CatalogItem): boolean {
    return this.entries.some(({ item }) => item === target || (item instanceof Bundle && item.contains(target)));
  }

  priceCents() {
    const gross = this.entries.reduce((sum, e) => sum + e.item.priceCents() * e.quantity, 0);
    return Math.round((gross * (100 - this.discountPercent)) / 100);
  }

  weightGrams() {
    return this.entries.reduce((sum, e) => sum + e.item.weightGrams() * e.quantity, 0);
  }

  requirements(multiplier: number, into: Map<string, number>) {
    for (const e of this.entries) e.item.requirements(multiplier * e.quantity, into);
    return into;
  }

  outline(depth = 0) {
    const pad = "  ".repeat(depth);
    const off = this.discountPercent ? `, ${this.discountPercent}% off` : "";
    return [
      `${pad}${this.name} (${this.sku}) ${money(this.priceCents())}${off}`,
      ...this.entries.flatMap((e) =>
        e.item.outline(depth + 1).map((line, i) => (i === 0 && e.quantity > 1 ? `${line} x${e.quantity}` : line)),
      ),
    ];
  }
}
```

Building the tree happens in one place, typically from catalog data:

```typescript
const grinder = new Product("GRND-200", "Burr grinder", 12_900, 2_300);
const kettle = new Product("KTL-GOOSE", "Gooseneck kettle", 5_900, 1_100);
const dripper = new Product("DRP-02", "Ceramic dripper", 2_400, 450);
const filters = new Product("FLT-100", "Paper filters, 100 pack", 650, 180);
const beans = new Product("BEAN-1KG", "Espresso beans, 1 kg", 2_400, 1_000);

const pourOver = new Bundle("KIT-POUR", "Pour-Over Essentials", 5)
  .add(kettle)
  .add(dripper)
  .add(filters, 2);

const starter = new Bundle("KIT-START", "Home Barista Starter", 10)
  .add(grinder)
  .add(beans, 2)
  .add(pourOver)
  .add(filters); // the same leaf can appear in several branches
```

Now every client treats a kit exactly like a product. The cart does not know which is which, and the stock check aggregates demand across the whole tree before comparing it with what is on hand:

```typescript
interface CartLine { item: CatalogItem; quantity: number }

function cartTotals(lines: readonly CartLine[]) {
  return {
    subtotalCents: lines.reduce((s, l) => s + l.item.priceCents() * l.quantity, 0),
    shippingGrams: lines.reduce((s, l) => s + l.item.weightGrams() * l.quantity, 0),
  };
}

function sellable(item: CatalogItem, onHand: ReadonlyMap<string, number>): number {
  const needed = item.requirements(1, new Map());
  let max = Number.POSITIVE_INFINITY;
  for (const [sku, perUnit] of needed) max = Math.min(max, Math.floor((onHand.get(sku) ?? 0) / perUnit));
  return Number.isFinite(max) ? max : 0;
}

const cart: CartLine[] = [
  { item: starter, quantity: 1 },
  { item: beans, quantity: 3 },
];

const stock = new Map([["GRND-200", 14], ["KTL-GOOSE", 9], ["DRP-02", 30], ["FLT-100", 20], ["BEAN-1KG", 50]]);

console.log(cartTotals(cart));
console.log(sellable(starter, stock)); // 6: filters run out first (3 per kit, 20 on hand)
console.log(starter.outline().join("\n"));
// Home Barista Starter (KIT-START) ... , 10% off
//   Burr grinder (GRND-200) $129.00
//   Espresso beans, 1 kg (BEAN-1KG) $24.00 x2
//   Pour-Over Essentials (KIT-POUR) ... , 5% off
//     Gooseneck kettle (KTL-GOOSE) $59.00
//     ...
```

A gift card, a subscription, or a digital download becomes another class implementing `CatalogItem`, and it can be placed into any bundle without editing `Bundle`, the cart, or the stock check.

## When to use

- Your domain has a genuine part-whole hierarchy of arbitrary depth: kits of kits, folders of folders, sections of sections, teams of teams.
- Clients should treat a single item and a group of items the same way, and you find "if it is a group, loop" logic repeated across features.
- Group behavior is a natural aggregation of child behavior (sum, minimum, all, any, concatenation).
- You need to build structures at run time from data, such as a menu from configuration or a rules tree from a policy file.
- You want new leaf types to fit into existing groups without changing the group code.

## When to not use

- The hierarchy has a fixed, shallow shape (an order always has lines, and lines never contain orders). Plain types with explicit fields are clearer.
- Leaves and groups need very different operations. Forcing them behind one interface produces methods that throw "not supported" on half the classes.
- The structure is a graph with shared nodes and cycles rather than a tree. Composite's recursive operations assume a tree; on a graph they double count or never terminate.
- Operations change much more often than node types. If you keep adding new operations (export, audit, tax), consider [Visitor](../visitor/) or plain functions over a discriminated union.
- You need strong per-type rules on what a group may contain ("a pallet may contain cases but not other pallets"). A uniform component interface makes such constraints awkward to express in types.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Clients use one interface for one item or a whole tree | The component interface can grow too general to say anything specific |
| Recursion lives in one class instead of every caller | Restricting which children a composite accepts needs run-time checks |
| New leaf and composite types plug in without client changes | Deep trees can make simple calls expensive and hard to profile |
| Natural fit for data-driven structures built at run time | Transparency (child methods on leaves) and safety (child methods only on composites) cannot both be had |
| Operations compose well: sum, min, and outline follow the same shape | Shared children and cycles need explicit handling |

The central tension is between uniformity and specificity. The more the component interface hides the difference between leaves and composites, the simpler clients become, but the less the type system can say about what is allowed where. Keep the component interface to operations that make sense for every node, keep child management on the composite, and validate structural rules (no cycles, allowed child types) at construction time, so the rest of the code can trust the tree.

## Implementation notes

- **Guard against cycles at insert time.** A bundle that contains itself through a nested child turns every recursive call into a stack overflow. Check on `add`, as the example does, or validate when loading from data.
- **Be careful with shared children.** If the same leaf appears in two branches, aggregate before you compare. The naive "minimum over children of each child's availability" overstates stock when parts are shared, which is why the example flattens requirements first.
- **Decide whether children know their parent.** A parent reference makes upward navigation easy (breadcrumbs, cascading styles) but must be kept consistent when nodes move. Many trees, the DOM included, keep one.
- **Cache with care.** Composites can cache expensive aggregates such as price, but every change below them must invalidate the cache up the chain. Immutable trees avoid the problem: rebuild instead of mutate.
- **Consider a discriminated union in TypeScript.** For data-heavy trees, `type Item = { kind: "product"; ... } | { kind: "bundle"; children: Item[] }` plus recursive functions is a functional take on the same idea. The compiler enforces exhaustive handling, and adding an operation does not touch the node types.
- **Traverse with an iterator.** Expose a generator (`*walk()`) when clients need to visit every node; that is [Iterator](../iterator/) over a composite, and it keeps traversal order in one place.
- **Test with small trees.** A leaf, an empty composite, a one-level composite, a nested composite, and a shared child cover most bugs.

## Known uses

- The browser DOM (Document Object Model): every `Node` can have child nodes, and operations such as `textContent` work on a single text node or a whole subtree.
- Java AWT and Swing: `Container` extends `Component` and holds child components, so a panel lays out and paints like any widget.
- JUnit 3: `TestSuite` implements `Test` and contains tests or other suites, so running one test or the whole project uses the same call.
- React and other component frameworks render a tree where a component may return primitive elements or other components.
- Scene graphs in 3D engines, for example `Object3D` in three.js, where transforms apply to a node and all of its children.
- The Design Patterns book's motivating example: `Graphic`, with `Line` and `Text` as leaves and `Picture` as the composite.

## Related patterns

- [Decorator](../decorator/): also a recursive wrapper with the same interface, but a decorator has exactly one child and adds behavior; a composite has many children and aggregates them.
- [Iterator](../iterator/): traverses a composite without exposing its structure.
- [Visitor](../visitor/): adds new operations over a composite structure without changing node classes.
- [Interpreter](../interpreter/): represents a grammar's abstract syntax tree as a composite and evaluates it recursively.
- [Chain of Responsibility](../chain-of-responsibility/): often uses the child-to-parent links of a composite to pass a request upward, as in UI event bubbling.
- [Flyweight](../flyweight/): shares leaf objects in large composites, such as characters in a document.
- [Builder](../builder/): assembles complex composite trees step by step.
- [Command](../command/): a macro command is a composite of commands.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Composite, including the transparency and safety discussion.
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. Covers Iterator and Composite together using nested menus.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. See "Replace Implicit Tree with Composite" and "Replace One/Many Distinctions with Composite".
- MDN Web Docs, "Node". <https://developer.mozilla.org/en-US/docs/Web/API/Node>
- Refactoring.Guru, "Composite". <https://refactoring.guru/design-patterns/composite>
- Wikipedia, "Composite pattern". <https://en.wikipedia.org/wiki/Composite_pattern>
