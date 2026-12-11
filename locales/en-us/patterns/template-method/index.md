---
title: Template Method
slug: template-method
category: object-oriented-design
kind: pattern
summary: Define the skeleton of an algorithm once in a base class and let subclasses fill in specific steps, so the overall sequence stays fixed while the details vary.
aliases: []
tags:
  - gof
  - behavioral
  - inheritance
  - frameworks
related:
  - strategy
  - factory-method
  - hollywood-principle
  - composition-over-inheritance
  - extract-superclass
  - refused-bequest
  - yo-yo-problem
  - liskov-substitution-principle
---

# Template Method

## Summary

Template Method puts the fixed outline of an algorithm in one method of a base class and leaves some steps abstract, or overridable with a default, for subclasses to supply. The base class controls the order and the invariants; subclasses only fill in the blanks. It is the pattern behind most "extend this class and override these methods" frameworks, and the main use of [inheritance](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) that still holds up well.

## Intent

Define the skeleton of an algorithm in an operation, deferring some steps to subclasses, so that subclasses can redefine certain steps without changing the algorithm's structure. That is close to the [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) book's wording.

## Problem

An online store imports product data every night from several sources. One supplier drops a CSV file at a URL. A marketplace partner exposes a JSON API. A third source, added next quarter, will send XML.

Each import was written by a different developer, and each grew its own version of the same steps: fetch the raw data, parse it into product records, validate each record, write the good ones to the catalog, and report what happened. Over time the copies drifted. The CSV import rejects negative prices; the JSON import forgot to. The JSON import writes in one batch; the CSV import writes row by row and is ten times slower. Only one of them reports skipped rows, so the operations dashboard shows numbers that cannot be compared. When the catalog team asked every import to record its duration, three files had to change, and one was missed.

The steps that genuinely differ are small: how to fetch, and how to parse. Everything around them (validation, writing, reporting, timing) should be identical and written once. You want a way to fix the sequence and the shared steps in one place while letting each source supply its own fetch and parse.

## Context and forces

- **A stable sequence with variable steps.** The order of operations is the same for every variant; only some steps differ.
- **Invariants must hold for all variants.** Validation, error handling, and reporting must not be skipped by a new subclass.
- **Duplication has already caused drift.** Copies of the same workflow disagree in ways nobody intended.
- **Extenders should do the minimum.** Adding a source should mean writing two methods, not reimplementing the workflow.
- **Inheritance couples tightly.** Subclasses depend on the base class's internals and call order, and changes to the base class ripple down.
- **The language may not help.** TypeScript has no `final` keyword, so nothing stops a subclass from overriding the template method itself.

## Solution

Write the algorithm once as a method in an abstract base class: the template method. Have it call a set of step methods in order. Mark the steps that every subclass must provide as abstract. Give optional steps a default implementation that subclasses may override; these are called hook methods. Subclasses implement the abstract steps and override the hooks they care about, and never override the template method itself.

The participants are:

- **Abstract class**: defines the template method (`run` below) and declares the primitive operations it calls.
- **Primitive operations**: abstract steps that subclasses must implement, such as `fetchRaw` and `parse`.
- **Hooks**: steps with a sensible default, often empty, that subclasses may override, such as `shouldSkip` and `afterImport`.
- **Concrete classes**: implement the primitive operations and any hooks, for example `SupplierCsvImport` and `PartnerApiImport`.

Control flows from the base class to the subclass, not the other way. The subclass does not call the framework; the framework calls the subclass when it is time. This inversion is known as the [Hollywood Principle](../hollywood-principle/) ("don't call us, we'll call you") and is a small-scale form of [inversion of control](https://en.wikipedia.org/wiki/Inversion_of_control).

## Structure

```mermaid
classDiagram
    class CatalogImport {
        <<abstract>>
        +run() Promise~ImportSummary~
        #fetchRaw()* Promise~string~
        #parse(raw)* ProductRecord[]
        #shouldSkip(record) boolean
        #afterImport(summary) Promise~void~
    }
    class SupplierCsvImport {
        #fetchRaw() Promise~string~
        #parse(raw) ProductRecord[]
        #shouldSkip(record) boolean
    }
    class PartnerApiImport {
        #fetchRaw() Promise~string~
        #parse(raw) ProductRecord[]
        #afterImport(summary) Promise~void~
    }
    CatalogImport <|-- SupplierCsvImport
    CatalogImport <|-- PartnerApiImport
```

A caller invokes `run()` on any import. `run()` lives only in `CatalogImport`: it calls `fetchRaw`, then `parse`, then for each record `shouldSkip` and the shared validation, then writes, then `afterImport`. The starred methods are abstract and each subclass must supply them; the others are hooks with defaults. Subclasses never see the sequence, only their own steps.

## Example

The base class owns the workflow, the validation rules, the timing, and the report. Subclasses cannot forget any of them.

```typescript
interface ProductRecord {
  sku: string;
  name: string;
  priceCents: number;
  stock: number;
}

interface ImportSummary {
  source: string;
  imported: number;
  skipped: number;
  rejected: { row: number; reason: string }[];
  durationMs: number;
}

interface ProductRepository {
  upsertMany(records: readonly ProductRecord[]): Promise<void>;
}

function validationProblem(r: ProductRecord): string | undefined {
  if (!/^[A-Z0-9-]{3,32}$/.test(r.sku)) return `invalid SKU "${r.sku}"`;
  if (!Number.isInteger(r.priceCents) || r.priceCents < 0) return "price must be a non-negative integer";
  if (!Number.isInteger(r.stock) || r.stock < 0) return "stock must be a non-negative integer";
  return undefined;
}

abstract class CatalogImport {
  protected abstract readonly source: string;

  constructor(private readonly repository: ProductRepository) {}

  // The template method. Subclasses must not override it.
  async run(): Promise<ImportSummary> {
    const started = Date.now();
    const records = this.parse(await this.fetchRaw());

    const accepted: ProductRecord[] = [];
    const rejected: ImportSummary["rejected"] = [];
    let skipped = 0;

    records.forEach((record, index) => {
      if (this.shouldSkip(record)) {
        skipped++;
        return;
      }
      const problem = validationProblem(record);
      if (problem) rejected.push({ row: index + 1, reason: problem });
      else accepted.push(record);
    });

    await this.repository.upsertMany(accepted);

    const summary: ImportSummary = {
      source: this.source,
      imported: accepted.length,
      skipped,
      rejected,
      durationMs: Date.now() - started,
    };
    await this.afterImport(summary);
    return summary;
  }

  // Primitive operations: every import must supply these.
  protected abstract fetchRaw(): Promise<string>;
  protected abstract parse(raw: string): ProductRecord[];

  // Hooks: sensible defaults, override when needed.
  protected shouldSkip(_record: ProductRecord): boolean {
    return false;
  }
  protected async afterImport(_summary: ImportSummary): Promise<void> {}
}
```

Each concrete import is small and says only what is different about its source:

```typescript
class SupplierCsvImport extends CatalogImport {
  protected readonly source = "acme-supplier-csv";

  constructor(repository: ProductRepository, private readonly feedUrl: string) {
    super(repository);
  }

  protected async fetchRaw(): Promise<string> {
    const response = await fetch(this.feedUrl, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`feed download failed: ${response.status}`);
    return response.text();
  }

  // Header: sku,name,price,stock. The supplier never quotes fields.
  protected parse(raw: string): ProductRecord[] {
    return raw
      .trim()
      .split("\n")
      .slice(1)
      .map((line) => {
        const [sku = "", name = "", price = "", stock = ""] = line.split(",");
        return { sku, name, priceCents: Math.round(Number(price) * 100), stock: Number(stock) };
      });
  }

  // The supplier includes sample rows for its own testing.
  protected shouldSkip(record: ProductRecord): boolean {
    return record.sku.startsWith("SAMPLE-");
  }
}

class PartnerApiImport extends CatalogImport {
  protected readonly source = "marketplace-partner-api";

  constructor(
    repository: ProductRepository,
    private readonly baseUrl: string,
    private readonly token: string,
    private readonly notify: (message: string) => Promise<void>,
  ) {
    super(repository);
  }

  protected async fetchRaw(): Promise<string> {
    const response = await fetch(new URL("/v1/products?status=active", this.baseUrl), {
      headers: { authorization: `Bearer ${this.token}` },
    });
    if (!response.ok) throw new Error(`partner API failed: ${response.status}`);
    return response.text();
  }

  protected parse(raw: string): ProductRecord[] {
    const body = JSON.parse(raw) as { items: { id: string; title: string; price_cents: number; qty: number }[] };
    return body.items.map((i) => ({ sku: i.id, name: i.title, priceCents: i.price_cents, stock: i.qty }));
  }

  // The partner wants to hear about rejected rows so they can fix their data.
  protected async afterImport(summary: ImportSummary): Promise<void> {
    if (summary.rejected.length > 0) {
      await this.notify(`${summary.rejected.length} products rejected in tonight's import`);
    }
  }
}
```

The scheduler treats every import the same way:

```typescript
class InMemoryProducts implements ProductRepository {
  readonly bySku = new Map<string, ProductRecord>();
  async upsertMany(records: readonly ProductRecord[]): Promise<void> {
    for (const r of records) this.bySku.set(r.sku, r);
  }
}

const catalog = new InMemoryProducts();
const imports: CatalogImport[] = [
  new SupplierCsvImport(catalog, "https://feeds.acme-supplies.example/products.csv"),
  new PartnerApiImport(catalog, "https://api.partner.example", "token-from-vault", async (m) => console.warn(m)),
];

for (const job of imports) {
  const s = await job.run();
  console.log(`${s.source}: ${s.imported} imported, ${s.skipped} skipped, ${s.rejected.length} rejected in ${s.durationMs} ms`);
}
```

When the catalog team next asks for a new rule, such as rejecting products with empty names, the change goes in one function and every import picks it up.

For comparison, here is the same idea with composition instead of inheritance. The skeleton becomes a function and the steps become an object of functions, which is [Strategy](../strategy/) applied to each step:

```typescript
interface ImportSteps {
  source: string;
  fetchRaw(): Promise<string>;
  parse(raw: string): ProductRecord[];
  shouldSkip?(record: ProductRecord): boolean;
}

async function runImport(steps: ImportSteps, repository: ProductRepository): Promise<number> {
  const records = steps.parse(await steps.fetchRaw()).filter((r) => !steps.shouldSkip?.(r));
  const valid = records.filter((r) => validationProblem(r) === undefined);
  await repository.upsertMany(valid);
  return valid.length;
}
```

Both versions fix the sequence in one place. The class version gives you protected access and a natural home for shared helper methods; the function version is easier to test, combine, and reconfigure at run time.

## When to use

- Several classes implement the same algorithm with small differences, and the duplicated parts have started to drift.
- You are writing a framework or library and want to offer extension points while guaranteeing that setup, teardown, error handling, or logging always run.
- The order of steps is an invariant you must protect, for example "validate before write" or "always release the lock".
- The variants are naturally a family of types that already share a base class.
- You want to offer optional extension points (hooks) with sensible defaults so most subclasses override nothing.
- Test frameworks with setup and teardown around each test, or request handlers that dispatch to per-method handlers.

## When to not use

- The variants need to change at run time or be combined. Inheritance fixes the choice at construction; [Strategy](../strategy/) lets you swap or compose steps.
- Many independent steps vary. Five hooks with two or three implementations each would need a subclass per combination; pass the steps as separate objects instead.
- The language or codebase favors functions. Passing a callback to a function is the same pattern with less machinery; see [Composition over Inheritance](../composition-over-inheritance/).
- Subclasses would need to override most of the steps. Then there is no shared skeleton, only a shared name, and you get a [Refused Bequest](../refused-bequest/).
- The hierarchy is already deep. Each level that adds or overrides steps makes the flow harder to trace, the [Yo-Yo Problem](../yo-yo-problem/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| The algorithm and its invariants are written once | Subclasses are tightly coupled to the base class and its call order |
| Subclasses implement only what differs | The flow is split across classes; you must read up and down the hierarchy |
| Hooks give optional extension points with defaults | Changing the base class can break subclasses in surprising ways (the fragile base class problem) |
| Frameworks can guarantee setup and cleanup | The variant is fixed when the object is created and cannot be changed at run time |
| Familiar to most developers; little extra machinery | Nothing in TypeScript stops a subclass from overriding the template method itself |

The central tension is inheritance against composition. Template Method is the cleanest legitimate use of inheritance: the base class keeps control, and subclasses supply small, well-defined pieces. It still inherits inheritance's costs: tight coupling, a [fragile base class](https://en.wikipedia.org/wiki/Fragile_base_class), and choices frozen at construction. Use it when the family of variants is stable and the base class is designed for extension. When variants multiply along several axes, or you need to change behavior at run time, move the steps into objects you pass in.

## Implementation notes

- **Protect the template method.** TypeScript lacks `final`. Document it, and consider a lint rule, or keep the skeleton in a standalone function that calls the subclass, so overriding it is impossible.
- **Minimize primitive operations.** Every abstract step is a burden on every subclass. Prefer a few abstract steps and a few hooks over many tiny steps.
- **Name steps by role.** Prefixes such as `do` for primitives (as in `doGet`) or `before` and `after` for hooks tell subclass authors what they must and may override.
- **Make hooks safe to ignore.** A hook's default should be a no-op or the common behavior. Subclasses that override a hook should not need to call `super`; if they must, it is easy to forget.
- **Keep steps protected.** Steps are not part of the public interface. Callers use the template method; subclasses implement the steps. This also keeps subclasses honest with the [Liskov Substitution Principle](../liskov-substitution-principle/), since every subclass presents the same public contract.
- **Combine with Factory Method.** A step that creates an object is a [Factory Method](../factory-method/), the creational special case of this pattern.
- **Test the skeleton with a minimal subclass.** A test subclass with canned `fetchRaw` and `parse` results exercises the shared logic without the network. Test each concrete step directly as well.
- **Arrive by refactoring.** When two classes have similar methods, [Extract Superclass](../extract-superclass/) and then pull the shared sequence up into a template method, leaving the differences as steps.

## Known uses

- Java's `java.util.AbstractList` asks subclasses for `get` and `size` and builds iteration, search, and equality on top of them.
- Java's `java.io.InputStream` implements its bulk `read(byte[], int, int)` in terms of the single-byte abstract `read()`.
- The Jakarta (formerly Java) Servlet API's `HttpServlet.service` dispatches to overridable `doGet`, `doPost`, and related methods.
- JUnit 3's `TestCase` runs `setUp`, the test, and `tearDown` in a fixed order; Python's `unittest.TestCase` follows the same shape.
- React class components, where the framework calls lifecycle methods such as `componentDidMount` and `render` that the subclass overrides.

## Related patterns

- [Strategy](../strategy/): varies the whole algorithm, or a step, through composition; Template Method varies steps through inheritance.
- [Factory Method](../factory-method/): a template method step whose job is to create an object.
- [Hollywood Principle](../hollywood-principle/): the base class calls the subclass, not the reverse.
- [Composition over Inheritance](../composition-over-inheritance/): the principle that argues for the function-based alternative when variants multiply.
- [Extract Superclass](../extract-superclass/): the refactoring that usually comes first, before forming the template method.
- [Refused Bequest](../refused-bequest/): the smell when subclasses override most of the steps.
- [Yo-Yo Problem](../yo-yo-problem/): what happens when template methods are layered across a deep hierarchy.
- [Liskov Substitution Principle](../liskov-substitution-principle/): the contract every subclass of the template must honor.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Template Method.
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. Introduces the Hollywood Principle alongside Template Method.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, Addison-Wesley, 1999. The first edition's "Form Template Method" refactoring.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. See "Form Template Method".
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. A chapter compares Template Method and Strategy as inheritance and delegation solutions to the same problem.
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 18, "Favor composition over inheritance", and Item 19, "Design and document for inheritance or else prohibit it".
- Refactoring.Guru, "Template Method". <https://refactoring.guru/design-patterns/template-method>
- Wikipedia, "Template method pattern". <https://en.wikipedia.org/wiki/Template_method_pattern>
