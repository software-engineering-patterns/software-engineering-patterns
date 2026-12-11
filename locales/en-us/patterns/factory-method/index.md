---
title: Factory Method
slug: factory-method
category: object-oriented-design
kind: pattern
summary: Define a method for creating an object and let subclasses or callers decide which concrete class it returns, so the surrounding code depends only on an interface.
aliases:
  - Virtual Constructor
tags:
  - gof
  - creational
  - polymorphism
  - inheritance
related:
  - abstract-factory
  - template-method
  - prototype
  - builder
  - replace-constructor-with-factory-function
  - smart-constructor
  - dependency-injection
  - open-closed-principle
---

# Factory Method

## Summary

Factory Method replaces a direct `new ConcreteClass()` inside reusable code with a call to a method whose job is to create the object. A subclass overrides that method to supply its own product, so the reusable code keeps working with an interface and never learns the concrete class. The name is also used loosely for any named function that creates objects; this page covers both and tells them apart.

## Also known as

Virtual Constructor, the alias given in the [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) book: it behaves like a constructor that subclasses can override, something most languages do not allow for real constructors.

## Intent

Define an interface for creating an object, but let subclasses decide which class to instantiate. Factory Method lets a class defer instantiation to subclasses. In practice the important part is that a general workflow needs to create a helper object, and the kind of helper is the one thing that varies.

## Problem

Your warehouse system imports stock levels from suppliers every night. The import workflow is always the same: open the source, read records one by one, validate SKUs and quantities, upsert them in batches of 500, and produce a summary with counts and rejected rows. That workflow has grown careful handling for partial failures, metrics, and idempotency, and it is well tested.

The first supplier sent CSV files, so the import class created a CSV reader directly:

```typescript
class InventoryImport {
  async run(path: string) {
    const reader = new CsvRecordReader(path, { delimiter: "," }); // hard-wired
    for await (const record of reader) { /* validate, batch, upsert */ }
  }
}
```

Then a second supplier sent JSON Lines, and a third wants to be polled through a paginated HTTP API. The tempting fix is a `format` parameter and a `switch` in `run()`. A few months later the `switch` has five branches, each with its own constructor arguments, the import class imports every parser library, and the tests for the batching logic need CSV fixtures because there is no way to run the workflow without a real reader. The workflow and the choice of reader are tangled together, and every new supplier edits the class that should be most stable.

## Context and forces

- **A stable workflow needs a variable collaborator.** The algorithm is fixed; the object it creates and uses is not.
- **The creator should not know concrete classes.** Importing every possible implementation couples the core to all of them.
- **Variants carry their own construction details.** Each reader needs different options, credentials, or files.
- **Subclasses are already the unit of variation.** In many frameworks you extend a base class, so overriding one more method is natural.
- **Testing needs a seam.** You want to run the workflow with an in-memory product.
- **Inheritance couples tightly.** A subclass per variant is heavier than passing a function, and deep hierarchies age badly.

## Solution

Inside the class that owns the workflow (the creator), replace the direct construction with a call to a method, the factory method, that returns the product interface. Declare it abstract, or give it a sensible default. Each subclass overrides it to return its own concrete product. The rest of the creator calls only the product interface.

The participants are:

- **Product**: the interface of the object being created, such as `RecordReader`.
- **Concrete products**: `CsvRecordReader`, `JsonLinesRecordReader`.
- **Creator**: declares the factory method and contains the workflow that uses its result, such as `InventoryImport` with `createReader()`.
- **Concrete creators**: override the factory method, such as `CsvInventoryImport`.

The creator's workflow is usually a [Template Method](../template-method/), and the factory method is one of its hooks. The difference in emphasis is that Factory Method is about which object gets created, while Template Method is about which steps of an algorithm get customized.

There are two looser uses of the name worth separating. A *static factory method* (for example `Temperature.fromCelsius(21)`) is a named alternative to a constructor; it hides construction and can return cached or subtype instances, but involves no subclass override. Joshua Bloch recommends it in *Effective Java*, and [Replace Constructor with Factory Function](../replace-constructor-with-factory-function/) is the refactoring that introduces it. A *parameterized factory method* takes an argument naming the product kind and returns one of several classes. Both are useful; neither is the GoF pattern on its own.

## Structure

```mermaid
classDiagram
    class InventoryImport {
        <<abstract>>
        +run(source) Promise~ImportSummary~
        #createReader(source)* RecordReader
    }
    class CsvInventoryImport {
        #createReader(source) RecordReader
    }
    class JsonLinesInventoryImport {
        #createReader(source) RecordReader
    }
    class RecordReader {
        <<interface>>
        +records() AsyncIterable~RawRecord~
    }
    class CsvRecordReader
    class JsonLinesRecordReader
    InventoryImport <|-- CsvInventoryImport
    InventoryImport <|-- JsonLinesInventoryImport
    InventoryImport --> RecordReader : uses
    RecordReader <|.. CsvRecordReader
    RecordReader <|.. JsonLinesRecordReader
    CsvInventoryImport ..> CsvRecordReader : creates
    JsonLinesInventoryImport ..> JsonLinesRecordReader : creates
```

`InventoryImport.run()` calls `createReader()` and then talks only to `RecordReader`. Each concrete creator overrides that one method. The two hierarchies run in parallel: one creator subclass per product class. That parallel structure is both the pattern's strength (each pairing is explicit) and its main cost.

## Example

The product interface and two concrete readers. Both yield the same raw record shape, whatever the file format.

```typescript
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

interface RawRecord { sku: string; quantity: string; warehouse: string }

interface RecordReader { records(): AsyncIterable<RawRecord> }

async function* linesOf(path: string): AsyncGenerator<string> {
  const rl = createInterface({ input: createReadStream(path, "utf8"), crlfDelay: Infinity });
  for await (const line of rl) if (line.trim() !== "") yield line;
}

class CsvRecordReader implements RecordReader {
  constructor(private readonly path: string, private readonly delimiter = ",") {}

  async *records(): AsyncGenerator<RawRecord> {
    let header: string[] | undefined;
    for await (const line of linesOf(this.path)) {
      const cells = line.split(this.delimiter).map((c) => c.trim()); // no quoted fields in this feed
      if (!header) { header = cells; continue; }
      const row = Object.fromEntries(header.map((h, i) => [h, cells[i] ?? ""]));
      yield { sku: row.sku ?? "", quantity: row.qty ?? "", warehouse: row.warehouse ?? "" };
    }
  }
}

class JsonLinesRecordReader implements RecordReader {
  constructor(private readonly path: string) {}

  async *records(): AsyncGenerator<RawRecord> {
    for await (const line of linesOf(this.path)) {
      const obj = JSON.parse(line) as { item: string; onHand: number; site: string };
      yield { sku: obj.item, quantity: String(obj.onHand), warehouse: obj.site };
    }
  }
}
```

The creator holds the workflow, which is the valuable part, and leaves one decision open:

```typescript
interface StockLevel { sku: string; quantity: number; warehouse: string }
interface StockStore { upsertMany(levels: StockLevel[]): Promise<void> }
interface ImportSummary { imported: number; rejected: Array<{ record: RawRecord; reason: string }> }

abstract class InventoryImport {
  constructor(private readonly store: StockStore, private readonly batchSize = 500) {}

  protected abstract createReader(source: string): RecordReader;

  async run(source: string): Promise<ImportSummary> {
    const summary: ImportSummary = { imported: 0, rejected: [] };
    let batch: StockLevel[] = [];

    for await (const record of this.createReader(source).records()) {
      const quantity = Number(record.quantity);
      if (!/^[A-Z0-9-]{3,32}$/.test(record.sku)) { summary.rejected.push({ record, reason: "bad sku" }); continue; }
      if (!Number.isInteger(quantity) || quantity < 0) { summary.rejected.push({ record, reason: "bad quantity" }); continue; }

      batch.push({ sku: record.sku, quantity, warehouse: record.warehouse });
      if (batch.length === this.batchSize) { await this.store.upsertMany(batch); summary.imported += batch.length; batch = []; }
    }
    if (batch.length > 0) { await this.store.upsertMany(batch); summary.imported += batch.length; }
    return summary;
  }
}

class CsvInventoryImport extends InventoryImport {
  protected createReader(source: string): RecordReader { return new CsvRecordReader(source, ";"); }
}

class JsonLinesInventoryImport extends InventoryImport {
  protected createReader(source: string): RecordReader { return new JsonLinesRecordReader(source); }
}
```

Usage: the scheduler picks the concrete creator once per supplier, and every supplier gets the same validation, batching, and reporting.

```typescript
const store: StockStore = { upsertMany: async (levels) => { /* INSERT ... ON CONFLICT DO UPDATE */ } };

const imports: Record<string, InventoryImport> = {
  "acme-tools": new CsvInventoryImport(store),
  "northwind-parts": new JsonLinesInventoryImport(store),
};

const summary = await imports["acme-tools"]!.run("/data/incoming/acme-2026-03-01.csv");
console.log(`imported ${summary.imported}, rejected ${summary.rejected.length}`);
```

Testing the workflow needs no files at all. A test subclass overrides the factory method to return an in-memory reader:

```typescript
class InMemoryImport extends InventoryImport {
  constructor(store: StockStore, private readonly rows: RawRecord[]) { super(store, 2); }
  protected createReader(): RecordReader {
    const rows = this.rows;
    return { async *records() { yield* rows; } };
  }
}

const saved: StockLevel[] = [];
const result = await new InMemoryImport({ upsertMany: async (l) => { saved.push(...l); } }, [
  { sku: "BOLT-10", quantity: "40", warehouse: "SEA" },
  { sku: "bad sku", quantity: "1", warehouse: "SEA" },
  { sku: "NUT-10", quantity: "-3", warehouse: "SEA" },
]).run("ignored");
// result.imported === 1, result.rejected.length === 2
```

If you would rather not subclass, make the class concrete and pass the factory in through its constructor, as in `new InventoryImport(store, (source) => new CsvRecordReader(source))`. That is the same decision moved from inheritance to composition, essentially a [Strategy](../strategy/) whose job is creation, and in TypeScript it is often the better default.

## When to use

- A reusable workflow or framework class must create objects whose concrete type only the extending code knows (documents in an editor framework, readers in an import pipeline, connections in a driver).
- You already customize behavior by subclassing, and creation is one more thing subclasses should decide.
- You want tests to substitute an in-memory product without touching the workflow.
- Parallel class hierarchies are natural in your domain: each kind of import has exactly one kind of reader.
- You need a hook where subclasses can return a decorated or specialized version of a default product.

## When to not use

- Nothing varies yet. A direct constructor call is clearer until a second product appears.
- You can pass the product, or a function that creates it, through the constructor. Composition avoids a subclass per variant and is usually simpler in TypeScript.
- You need several related products that must match. Group them in an [Abstract Factory](../abstract-factory/) instead of several unrelated factory methods.
- You only want a readable name for construction or validation. Use a static factory, a [Smart Constructor](../smart-constructor/), or [Replace Constructor with Factory Function](../replace-constructor-with-factory-function/).
- The object needs many optional parts assembled in steps. That is [Builder](../builder/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| The creator's workflow depends only on the product interface | Requires a subclass per product, even when the subclass is one line |
| New products are added without editing the creator, per the [Open-Closed Principle](../open-closed-principle/) | Parallel hierarchies of creators and products tend to grow together |
| A natural test seam: override the method to return a fake | Inheritance couples subclasses to the base class's internals |
| A default implementation can be overridden selectively | The concrete class is chosen far from where it is used, which is harder to trace |
| Fits frameworks built around extension by subclassing | Calling an overridable method from a base constructor runs it before the subclass is initialized |

The central tension is inheritance versus composition. Factory Method was designed for frameworks in which you extend base classes, and there it is idiomatic and cheap. In codebases that prefer [Dependency Injection](../dependency-injection/) and small functions, passing a factory function achieves the same separation without a class per variant. Pick the subclass hook when subclassing is already how your framework is extended; otherwise inject the creator.

## Implementation notes

- **Never call the factory method from the base constructor.** In TypeScript and Java, subclass fields are not initialized yet when the base constructor runs, so an override that reads them sees `undefined`. Call it lazily, as `run()` does.
- **Abstract or default.** Make the method abstract when there is no reasonable default; otherwise provide one and let subclasses override only when needed.
- **Return the interface type.** Declare the return type as the product interface even in subclasses, so callers cannot start depending on concrete classes.
- **Parameterized variants need exhaustiveness.** If the method takes a kind argument, type it as a union of string literals and use an exhaustive `switch` with a `never` check so a new kind cannot be forgotten.
- **Name it for intent.** `createReader` or `newDocument` reads better than `factory` or `make`.
- **Protected visibility.** The factory method is usually an extension point for subclasses, not part of the public API.

## Known uses

- Java's `Collection.iterator()` is a factory method: every collection class returns its own `Iterator` implementation, and generic code uses only the interface. JavaScript's `[Symbol.iterator]()` plays the same role.
- Java's `java.net.URLStreamHandler` declares an abstract `openConnection(URL)` that each protocol handler overrides to return its own `URLConnection`.
- The Design Patterns book's motivating example is an application framework in which `Application.createDocument()` is overridden to create the right kind of document, as in MacApp and ET++.
- Many test frameworks and web frameworks expose overridable "create" hooks, such as Django's class-based views overriding `get_queryset()` to supply the objects a generic view works on.

## Related patterns

- [Abstract Factory](../abstract-factory/): a set of related factory methods on one object, used to create matching families.
- [Template Method](../template-method/): the creator's workflow is usually a template method, with the factory method as one of its hooks.
- [Prototype](../prototype/): avoids the parallel creator hierarchy by cloning a configured instance instead of subclassing.
- [Builder](../builder/): for products that need step-by-step assembly rather than one creation call.
- [Replace Constructor with Factory Function](../replace-constructor-with-factory-function/): the refactoring that introduces a named factory in place of a constructor.
- [Smart Constructor](../smart-constructor/): a factory function that validates input and returns only valid values.
- [Dependency Injection](../dependency-injection/): passing the product or a factory in is the composition-based alternative.
- [Open-Closed Principle](../open-closed-principle/): the creator stays closed while new products extend it.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Factory Method.
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 1, "Consider static factory methods instead of constructors", explains the static variant and how it differs from the GoF pattern.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. See "Replace Constructor with Factory Function". <https://martinfowler.com/books/refactoring.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. See "Introduce Polymorphic Creation with Factory Method".
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. The factory chapter builds up to Factory Method from a "simple factory".
- Refactoring.Guru, "Factory Method". <https://refactoring.guru/design-patterns/factory-method>
- Wikipedia, "Factory method pattern". <https://en.wikipedia.org/wiki/Factory_method_pattern>
- Wikipedia, "Factory (object-oriented programming)". <https://en.wikipedia.org/wiki/Factory_(object-oriented_programming)>
