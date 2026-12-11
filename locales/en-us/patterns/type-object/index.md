---
title: Type Object
slug: type-object
category: object-oriented-design
kind: pattern
summary: Model the kinds of a thing as instances of a "type" class instead of as subclasses, so new kinds can be defined as data at run time without writing or deploying code.
aliases:
  - Item Descriptor
  - Metaobject
tags:
  - data-driven
  - modeling
  - extensibility
  - runtime-configuration
related:
  - flyweight
  - prototype
  - strategy
  - entity-attribute-value-model
  - replace-type-code-with-subclasses
  - metadata-mapping
  - rules-engine
  - composition-over-inheritance
---

# Type Object

## Summary

Type Object replaces a hierarchy of subclasses with two classes: one for the things themselves and one for their kinds. Each thing holds a reference to its type object, which carries the data and behavior shared by every thing of that kind. Because kinds are now objects, you can load them from a database or a file and add a new kind without a code change or a deploy.

## Also known as

Item Descriptor, and loosely Metaobject. The pattern was written up by Ralph Johnson and Bobby Woolf in *Pattern Languages of Program Design 3*; Robert Nystrom's *Game Programming Patterns* popularized it for game development, where a "breed" object defines what every monster of that breed has in common.

## Intent

Let an application create new categories of objects at run time by representing each category as an instance of a type class, and have each object delegate its category-wide properties and behavior to its type.

## Problem

Your online store started with three product kinds, so the developers modeled them as classes:

```typescript
abstract class Product { abstract taxCode(): string; abstract returnWindowDays(): number }
class Book extends Product { /* taxCode "BOOK", 30 days, needs ISBN */ }
class Electronics extends Product { /* taxCode "GENERAL", 15 days, needs warranty months */ }
class Grocery extends Product { /* taxCode "FOOD", no returns, needs expiry date */ }
```

Then merchandising wanted wine (age verification, a different tax code, no returns), then gift cards (no shipping, no tax at purchase), then furniture (freight shipping class, 60-day returns, assembly option), then "electronics, refurbished" with a shorter warranty. Each new kind is a new subclass, a code review, a release, and a coordinated catalog migration. The merchandising team has forty more categories in a spreadsheet. Meanwhile, the subclasses differ almost entirely in *data* (a tax code, a return window, a list of required attributes, a shipping class), and the few differences in behavior are variations of the same rules with different parameters.

The class hierarchy has become a configuration file that only developers can edit.

## Context and forces

- **The number of kinds is large and grows.** New kinds arrive on a business timeline, not a release timeline.
- **Kinds differ mostly in data.** Tax codes, limits, durations, required fields, and display settings vary; the algorithms that use them do not.
- **Non-developers own the kinds.** Merchandisers, game designers, or operations staff should be able to add and tune them.
- **Many instances share each kind.** Thousands of products are "Books"; storing the shared data once saves space and keeps it consistent.
- **The compiler is a safety net you would give up.** Subclasses get type checking; data-defined kinds must be validated at run time.
- **Some kinds really do behave differently.** A data model can only express behavior you anticipated as configurable parameters.

## Solution

Split the concept into two classes:

- **Type object class** (`ProductType`, `Breed`, `AccountType`): each instance represents one kind and holds everything shared by its members, such as the tax code, the return policy, and the attribute schema. It often also acts as a factory for its instances.
- **Typed object class** (`Product`, `Monster`, `Account`): each instance represents one thing and holds a reference to its type object plus its own per-instance data.

Typed objects delegate type-level questions to their type: `product.returnWindowDays()` returns `this.type.returnWindowDays`. New kinds are created by constructing new type objects, typically from rows in a database or entries in a JSON file.

Two common extensions make the pattern practical. First, **type inheritance**: a type object may have a parent type and inherit any value it does not override, so "Refurbished Electronics" only states what differs from "Electronics". Second, **behavior selection**: where kinds do need different behavior, the type object holds a key that selects a [Strategy](../strategy/), so data can choose among behaviors that code provides.

This is [Composition over Inheritance](../composition-over-inheritance/) applied to classification. Instead of "a Book *is a* Product", you say "this product *has a* type, and its type is Book".

## Structure

```mermaid
classDiagram
    class ProductType {
        +id: string
        +name: string
        +parent: ProductType
        +taxCode: string
        +returnWindowDays: number
        +attributes: AttributeSpec[]
        +createProduct(sku, attrs) Product
    }
    class Product {
        +sku: string
        +type: ProductType
        +attributes: Record
        +returnWindowDays() number
    }
    class ProductTypeCatalog {
        +load(rows)
        +get(id) ProductType
    }
    Product --> ProductType : type
    ProductType --> ProductType : parent
    ProductTypeCatalog o-- ProductType : owns
```

A `ProductTypeCatalog` loads type definitions from storage and links each to its parent. A `ProductType` creates `Product` instances after validating their attributes against its schema. Each `Product` answers type-level questions by asking its type, which walks up to its parent when it has no value of its own.

## Example

Type definitions arrive as data. In production they would come from a table that merchandisers edit through an admin screen.

```typescript
type AttributeKind = "string" | "number" | "date";

interface AttributeSpec { name: string; kind: AttributeKind; required: boolean }

interface ProductTypeRow {
  id: string;
  name: string;
  parentId?: string;
  taxCode?: string;
  returnWindowDays?: number;
  shippingClass?: "parcel" | "freight" | "digital";
  ageRestricted?: boolean;
  attributes?: AttributeSpec[];
}

const rows: ProductTypeRow[] = [
  { id: "physical", name: "Physical goods", taxCode: "GENERAL", returnWindowDays: 30, shippingClass: "parcel", ageRestricted: false, attributes: [] },
  { id: "electronics", name: "Electronics", parentId: "physical", returnWindowDays: 15,
    attributes: [{ name: "warrantyMonths", kind: "number", required: true }] },
  { id: "electronics-refurb", name: "Refurbished electronics", parentId: "electronics",
    attributes: [{ name: "conditionGrade", kind: "string", required: true }] },
  { id: "wine", name: "Wine", parentId: "physical", taxCode: "ALCOHOL", returnWindowDays: 0, ageRestricted: true,
    attributes: [{ name: "vintage", kind: "number", required: false }] },
  { id: "gift-card", name: "Gift card", taxCode: "EXEMPT", returnWindowDays: 0, shippingClass: "digital", ageRestricted: false },
];
```

The type object resolves inherited values through its parent, validates attributes, and acts as the factory for products of its kind:

```typescript
type Attrs = Record<string, string | number>;

export class ProductType {
  constructor(private readonly row: ProductTypeRow, readonly parent?: ProductType) {}

  get id() { return this.row.id; }
  get name() { return this.row.name; }

  #inherit<K extends keyof ProductTypeRow>(key: K): NonNullable<ProductTypeRow[K]> {
    const own = this.row[key];
    if (own !== undefined) return own as NonNullable<ProductTypeRow[K]>;
    if (this.parent) return this.parent.#inherit(key);
    throw new Error(`Product type ${this.id} has no ${String(key)}`);
  }

  get taxCode() { return this.#inherit("taxCode"); }
  get returnWindowDays() { return this.#inherit("returnWindowDays"); }
  get shippingClass() { return this.#inherit("shippingClass"); }
  get ageRestricted() { return this.#inherit("ageRestricted"); }

  // Attribute specs accumulate down the hierarchy.
  get attributes(): AttributeSpec[] {
    return [...(this.parent?.attributes ?? []), ...(this.row.attributes ?? [])];
  }

  isA(ancestorId: string): boolean {
    return this.id === ancestorId || (this.parent?.isA(ancestorId) ?? false);
  }

  createProduct(sku: string, title: string, priceCents: number, attrs: Attrs): Product {
    for (const spec of this.attributes) {
      const value = attrs[spec.name];
      if (value === undefined) {
        if (spec.required) throw new Error(`${this.name} requires attribute "${spec.name}"`);
        continue;
      }
      const ok = spec.kind === "number" ? typeof value === "number" : typeof value === "string";
      if (!ok) throw new Error(`Attribute "${spec.name}" must be a ${spec.kind}`);
    }
    return new Product(sku, title, priceCents, this, attrs);
  }
}

export class Product {
  constructor(
    readonly sku: string,
    readonly title: string,
    readonly priceCents: number,
    readonly type: ProductType,
    readonly attributes: Readonly<Attrs>,
  ) {}

  canReturn(daysSincePurchase: number): boolean {
    return daysSincePurchase <= this.type.returnWindowDays;
  }

  needsAgeCheck(): boolean {
    return this.type.ageRestricted;
  }
}
```

A catalog builds the types once and links parents, rejecting cycles and unknown parents at load time rather than at checkout:

```typescript
export class ProductTypeCatalog {
  readonly #types = new Map<string, ProductType>();

  constructor(rows: readonly ProductTypeRow[]) {
    const byId = new Map(rows.map((r) => [r.id, r]));
    const build = (id: string, seen: Set<string>): ProductType => {
      const existing = this.#types.get(id);
      if (existing) return existing;
      const row = byId.get(id);
      if (!row) throw new Error(`Unknown product type ${id}`);
      if (seen.has(id)) throw new Error(`Cycle in product types at ${id}`);
      seen.add(id);
      const parent = row.parentId ? build(row.parentId, seen) : undefined;
      const type = new ProductType(row, parent);
      this.#types.set(id, type);
      return type;
    };
    for (const row of rows) build(row.id, new Set());
  }

  get(id: string): ProductType {
    const type = this.#types.get(id);
    if (!type) throw new Error(`Unknown product type ${id}`);
    return type;
  }
}

const catalog = new ProductTypeCatalog(rows);

const laptop = catalog.get("electronics-refurb").createProduct(
  "LAP-REF-0042", "14-inch laptop, refurbished", 54_900,
  { warrantyMonths: 6, conditionGrade: "A" },
);
console.log(laptop.type.taxCode);         // "GENERAL", inherited from physical
console.log(laptop.canReturn(20));        // false: 15-day window from electronics
console.log(laptop.type.isA("physical")); // true

const rioja = catalog.get("wine").createProduct("WINE-RIO-2019", "Rioja Reserva 2019", 2_400, { vintage: 2019 });
console.log(rioja.needsAgeCheck());       // true
```

Adding "Furniture" with freight shipping and a 60-day return window is now a new row, not a new class. What still requires code is a genuinely new *behavior*, for example a furniture-specific assembly scheduling step. For that, add an optional `fulfillmentStrategy` key to the row and map it to a [Strategy](../strategy/) in code, so data chooses among behaviors that developers wrote and tested.

## When to use

- You have many kinds of a thing and they differ mainly in data: limits, rates, durations, flags, required fields.
- New kinds must be added or tuned without a code release, by people who are not developers.
- Kinds form a natural hierarchy where most values are inherited and a few are overridden.
- Many instances share each kind, and you want that shared data stored and changed in one place.
- You are building a game, catalog, workflow tool, or insurance or banking product system where designers or analysts configure "products" or "breeds".

## When to not use

- There are a few kinds and they rarely change. Subclasses, or a discriminated union with a `switch`, keep compile-time checking and are easier to read; see [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/).
- Kinds differ mainly in *behavior*, not data. Data cannot express arbitrary new algorithms; you will end up building an interpreter. Use subclasses or [Strategy](../strategy/), or if rules truly must be configurable, a deliberate [Rules Engine](../rules-engine/).
- Each instance, not each kind, needs arbitrary attributes. That is an [Entity-Attribute-Value Model](../entity-attribute-value-model/) problem, with its own costs.
- You want new objects by copying a configured example. That is [Prototype](../prototype/), which clones an instance rather than referencing a shared type.
- The goal is only to save memory by sharing immutable state among many small objects, with no notion of user-defined kinds. That is [Flyweight](../flyweight/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| New kinds are data: no code change, no deploy | The compiler no longer checks kinds; validation moves to load time and run time |
| Non-developers can define and tune kinds | Behavior beyond configurable parameters still needs code, and the boundary can be unclear |
| Shared data is stored once and changed in one place | Two objects per concept (type and instance) make the model less obvious to read |
| Type hierarchies can be reshaped without refactoring classes | Bad data (a cycle, a missing value) can break production if not validated |
| Scales to hundreds of kinds without class explosion | Tends to grow into an inner platform if every behavior becomes configurable |

The central tension is between flexibility for the people who define kinds and safety for the people who maintain the code. Moving kinds out of the type system and into data hands control to the business and removes a release from every change, but it also removes the compiler from the loop and invites a slow drift toward a homemade programming language. Draw the line explicitly: data chooses values and selects among named behaviors; code defines what those behaviors are. When people start asking for conditions and loops in the type table, stop and reconsider, because that path leads to the [Inner Platform Effect](../inner-platform-effect/).

## Implementation notes

- **Validate the whole catalog at load time.** Check parents exist, there are no cycles, required inherited values resolve, and strategy keys map to known code. Reject a bad catalog before it reaches checkout.
- **Make type objects immutable.** Load them once, share them, and reload the whole catalog atomically when definitions change. Mutating a type while instances use it causes inconsistent reads.
- **Decide how inheritance works.** Nystrom discusses copying inherited values down when types are loaded versus delegating to the parent on each access. Copy-down is faster and simpler to reason about; delegation reflects parent edits without a reload.
- **Store the type reference, not the type data.** Persist `typeId` on each product row. Copying tax codes onto every product defeats the pattern and makes changes inconsistent.
- **Version type definitions when history matters.** An order placed under a 30-day return policy should keep that policy even if the type changes later; snapshot the relevant values onto the order.
- **Keep a typed escape hatch.** Where kinds truly behave differently, map a type field to a [Strategy](../strategy/) registered in code, rather than encoding behavior as strings to interpret.
- **Test with real catalog data.** Run your catalog validation in continuous integration against a copy of production definitions so bad data is caught before it is promoted.

## Known uses

- Game engines and games commonly define monsters, items, and weapons as data files whose entries are type objects, as described in Nystrom's "Type Object" chapter.
- Issue trackers such as Jira let administrators define issue types and their fields as configuration rather than code.
- E-commerce platforms commonly model product types or product templates that define which attributes a product must have.
- Smalltalk and other reflective languages make classes themselves objects at run time, the language-level form of the same idea; see [metaclass](https://en.wikipedia.org/wiki/Metaclass).

## Related patterns

- [Flyweight](../flyweight/): also shares data among many objects; the type object's shared data is similar to a flyweight's intrinsic state, but Type Object is about defining kinds at run time.
- [Prototype](../prototype/): creates objects by cloning a configured example rather than by referencing a shared type.
- [Strategy](../strategy/): the usual way to let a data-defined type select among behaviors written in code.
- [Entity-Attribute-Value Model](../entity-attribute-value-model/): stores arbitrary per-instance attributes as rows; often used together with Type Object to define which attributes each type requires.
- [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/): the opposite move, appropriate when kinds are few and differ in behavior.
- [Metadata Mapping](../metadata-mapping/): another way of moving structure from code into data.
- [Rules Engine](../rules-engine/): where you end up if types must carry configurable logic rather than configurable values.
- [Composition over Inheritance](../composition-over-inheritance/): the principle Type Object applies to classification.

## References and further reading

- Ralph Johnson and Bobby Woolf, "Type Object", in Robert C. Martin, Dirk Riehle, and Frank Buschmann (eds.), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998. The original pattern description.
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014, "Type Object". <https://gameprogrammingpatterns.com/type-object.html>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. See Flyweight, Prototype, and Strategy for the neighboring patterns.
- Martin Fowler, *Analysis Patterns: Reusable Object Models*, Addison-Wesley, 1997. Discusses the knowledge level and operational level split, a closely related modeling idea.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. See "Replace Type Code with Subclasses" for the opposite direction. <https://martinfowler.com/books/refactoring.html>
- Wikipedia, "Metaobject". <https://en.wikipedia.org/wiki/Metaobject>
- Wikipedia, "Data-driven programming". <https://en.wikipedia.org/wiki/Data-driven_programming>
