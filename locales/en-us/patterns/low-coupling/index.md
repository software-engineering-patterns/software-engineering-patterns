---
title: Low Coupling
slug: low-coupling
category: grasp
kind: pattern
summary: Assign responsibilities so that classes depend on as few other classes, and on as little about them, as the design allows.
aliases: []
tags:
  - grasp
  - coupling
  - modularity
  - dependency-management
related:
  - high-cohesion
  - information-expert
  - indirection
  - protected-variations
  - law-of-demeter
  - dependency-inversion-principle
  - information-hiding
  - shotgun-surgery
---

# Low Coupling

## Summary

Low Coupling is the GRASP (General Responsibility Assignment Software Patterns) principle that asks you to choose, among the possible ways to assign a responsibility, the one that creates the fewest and weakest dependencies between classes. [Coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) measures how strongly one element is connected to, knows about, or relies on others. Less of it means changes stay local, classes are easier to understand alone, and parts can be reused and tested without dragging the rest of the system along.

## Intent

Keep the number and strength of dependencies between design elements low, so that a change in one element forces as few changes as possible elsewhere. Larman treats it as an evaluative principle: you apply it to compare alternative designs, not as a recipe that produces one.

## Problem

An inventory system for a chain of hardware stores has a nightly job that reorders stock. Its `ReorderJob` class looks like this:

```typescript
class ReorderJob {
  async run() {
    const pg = new PgClient(process.env.DATABASE_URL!);
    const rows = await pg.query("SELECT * FROM stock s JOIN products p ON p.sku = s.sku WHERE s.on_hand < p.reorder_point");
    for (const row of rows) {
      const qty = row.reorder_point * 2 - row.on_hand;
      if (row.supplier_code === "ACME") await new AcmeSoapClient().placeOrder(row.sku, qty);
      else await new FastenCoRestClient(process.env.FASTENCO_KEY!).order({ item: row.sku, count: qty });
      await new SmtpMailer("smtp.internal").send("purchasing@example.com", `Reordered ${qty} of ${row.sku}`);
    }
  }
}
```

This one class knows the database driver, the SQL schema of two tables, the reorder formula, two supplier protocols, the mail server, and the purchasing team's address. When the database schema changes, it breaks. When a supplier changes its API, it breaks. When purchasing wants a Slack message instead of email, it breaks. You cannot test the reorder formula without a database and two supplier sandboxes. Each of those changes also ripples into every other class written in the same style: the [Shotgun Surgery](../shotgun-surgery/) smell, and the defining symptom of high coupling.

## Context and forces

- **Dependencies are unavoidable.** Objects collaborate by knowing each other. A design with zero coupling does nothing useful.
- **Some dependencies are stable, others volatile.** Depending on the language's standard library is cheap. Depending on a vendor's SDK, a database schema, or another team's internal class is expensive.
- **Kinds of coupling differ in strength.** Knowing a type name is weaker than calling its methods, which is weaker than reading its fields, which is weaker than subclassing it or sharing global mutable state with it.
- **Decoupling has a cost.** Interfaces, events, and adapters add indirection, files, and concepts. Too much of it makes code hard to follow.
- **Other principles pull the other way.** Putting behavior with data ([Information Expert](../information-expert/)) usually lowers coupling, but splitting classes for focus ([High Cohesion](../high-cohesion/)) can raise the number of connections.

## Solution

When you assign a responsibility, compare the alternatives by how much they couple, and prefer the one that adds the fewest and weakest dependencies, especially to things that are likely to change. In practice:

- **Give work to the class that already knows the data**, so no one else has to reach in for it. Expert and Low Coupling usually agree.
- **Depend on narrow interfaces you own** instead of concrete infrastructure classes, so volatile details sit behind a stable boundary (the [Dependency Inversion Principle](../dependency-inversion-principle/)).
- **Pass the data a function needs**, not the whole object graph that happens to contain it.
- **Talk to immediate collaborators only**, following the [Law of Demeter](../law-of-demeter/), instead of navigating chains of other objects' internals.
- **Hide design decisions** inside the module that makes them, per Parnas's [information hiding](https://en.wikipedia.org/wiki/Information_hiding).
- **Create objects where coupling already exists** (see [Creator](../creator/)) and inject the rest.

The classic structured design literature gives a vocabulary for strength. From strongest (worst) to weakest: content coupling (reaching into another module's internals), common coupling (shared global data), control coupling (passing flags that steer another module's logic), stamp coupling (passing a whole record when a part is needed), and data coupling (passing only the needed values). Later work added finer distinctions, notably [connascence](https://en.wikipedia.org/wiki/Connascence), a vocabulary for kinds of coupling introduced by Meilir Page-Jones in the 1990s.

## Structure

```mermaid
classDiagram
    class ReorderJob {
        +run() Promise~ReorderSummary~
    }
    class StockLevels {
        <<interface>>
        +belowReorderPoint() Promise~StockItem[]~
    }
    class SupplierOrders {
        <<interface>>
        +place(supplierCode, sku, quantity) Promise~string~
    }
    class Notifier {
        <<interface>>
        +notify(summary) Promise~void~
    }
    class ReorderPolicy {
        +quantityFor(item) number
    }
    ReorderJob --> StockLevels
    ReorderJob --> SupplierOrders
    ReorderJob --> Notifier
    ReorderJob --> ReorderPolicy
    StockLevels <|.. PostgresStockLevels
    SupplierOrders <|.. SupplierRouter
    Notifier <|.. EmailNotifier
```

`ReorderJob` now depends on three small interfaces and one plain policy class, all defined by the inventory module itself. The concrete implementations depend on the interfaces, not the other way around. A schema change touches `PostgresStockLevels`; a supplier change touches the router or one adapter; a new notification channel is a new `Notifier`.

## Example

```typescript
interface StockItem { sku: string; supplierCode: string; onHand: number; reorderPoint: number }

interface StockLevels { belowReorderPoint(): Promise<StockItem[]> }
interface SupplierOrders { place(supplierCode: string, sku: string, quantity: number): Promise<string> }
interface Notifier { notify(summary: ReorderSummary): Promise<void> }

interface ReorderSummary { placed: { sku: string; quantity: number; reference: string }[]; failed: string[] }

// Pure rule: data coupling only. Takes the values it needs, returns a number.
class ReorderPolicy {
  constructor(private readonly targetMultiplier = 2) {}

  quantityFor(item: Pick<StockItem, "onHand" | "reorderPoint">): number {
    return Math.max(0, item.reorderPoint * this.targetMultiplier - item.onHand);
  }
}

class ReorderJob {
  constructor(
    private readonly stock: StockLevels,
    private readonly suppliers: SupplierOrders,
    private readonly notifier: Notifier,
    private readonly policy: ReorderPolicy,
  ) {}

  async run(): Promise<ReorderSummary> {
    const summary: ReorderSummary = { placed: [], failed: [] };
    for (const item of await this.stock.belowReorderPoint()) {
      const quantity = this.policy.quantityFor(item);
      if (quantity === 0) continue;
      try {
        const reference = await this.suppliers.place(item.supplierCode, item.sku, quantity);
        summary.placed.push({ sku: item.sku, quantity, reference });
      } catch {
        summary.failed.push(item.sku);
      }
    }
    await this.notifier.notify(summary);
    return summary;
  }
}
```

Supplier differences are contained in one router that maps a supplier code to an adapter. Only the adapters know each vendor's protocol:

```typescript
interface SupplierAdapter { order(sku: string, quantity: number): Promise<string> }

class SupplierRouter implements SupplierOrders {
  constructor(private readonly adapters: ReadonlyMap<string, SupplierAdapter>) {}

  place(supplierCode: string, sku: string, quantity: number): Promise<string> {
    const adapter = this.adapters.get(supplierCode);
    if (!adapter) return Promise.reject(new Error(`no adapter for supplier ${supplierCode}`));
    return adapter.order(sku, quantity);
  }
}
```

The composition root is the one place that knows every concrete class:

```typescript
const job = new ReorderJob(
  new PostgresStockLevels(pool),
  new SupplierRouter(new Map([["ACME", new AcmeAdapter(acmeConfig)], ["FASTENCO", new FastenCoAdapter(fastenCoKey)]])),
  new EmailNotifier(mailer, "purchasing@example.com"),
  new ReorderPolicy(2),
);
await job.run();
```

And a test needs no database, supplier, or mail server:

```typescript
const sent: ReorderSummary[] = [];
const testJob = new ReorderJob(
  { belowReorderPoint: async () => [{ sku: "BOLT-M8", supplierCode: "ACME", onHand: 30, reorderPoint: 100 }] },
  { place: async (_code, sku, qty) => `PO-${sku}-${qty}` },
  { notify: async (s) => { sent.push(s); } },
  new ReorderPolicy(2),
);
const result = await testJob.run();
// result.placed[0] => { sku: "BOLT-M8", quantity: 170, reference: "PO-BOLT-M8-170" }
```

Count what each class knows now. `ReorderPolicy` knows two numbers. `ReorderJob` knows four abstractions it owns. Each adapter knows one external system. The original class knew everything.

## When to use

- Always, as a lens when comparing two ways to assign a responsibility. It is a tie-breaker that rarely hurts to apply.
- A change in one area keeps forcing edits in unrelated classes.
- Classes cannot be unit-tested without real databases, networks, or clocks.
- Code reaches through chains of objects (`a.b().c().d`) or reads other classes' fields to make decisions.
- Shared global or module-level mutable state is read and written from many places.
- Modules owned by different teams depend on each other's internals, so teams cannot release independently.

## When to not use

- The dependency is on something stable and fundamental: the language's standard library, a mature collection type, a well-established framework you have committed to. Hiding `Array` or `Date` behind interfaces adds cost and no benefit.
- Two classes always change together and belong to the same concept. Forcing an interface between them hides their real relationship; merge them or keep them in one module.
- The code is a short-lived script, a prototype, or a one-off migration where change is not expected.
- Decoupling would require speculative interfaces for variation that no one has asked for. That is [Speculative Generality](../speculative-generality/).
- Performance-critical inner loops where the indirection of interfaces or events has a measured cost.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Changes stay local; fewer ripple effects | More interfaces, adapters, and wiring code |
| Classes are easier to understand alone | Following a request end to end means jumping across more files |
| Units can be tested with simple fakes | Over-abstracted designs hide what the system actually does |
| Parts can be reused and replaced independently | Indirection can obscure performance characteristics |
| Teams can work and release more independently | Pushing coupling down sometimes only moves it to configuration or runtime wiring |

The central tension is that coupling is not an evil to be eliminated but a cost to be spent wisely. Some coupling is the point of the design: an order must know its lines. Low Coupling asks you to spend that budget on stable things and on relationships that reflect the domain, and to avoid spending it on volatile details or incidental knowledge. Pair it with High Cohesion: the two together describe modules that are strong inside and loose between.

## Implementation notes

- **Measure dependencies, not just classes.** Static analysis tools report afferent and efferent coupling (how many depend on a module, and how many it depends on). A module with high values on both is fragile and central.
- **Watch the strength, not only the count.** Five calls through a narrow interface are better than one direct field access into another module's internals.
- **Own the interfaces you depend on.** Define `StockLevels` in the inventory module, not in the database module. That keeps the dependency arrow pointing at stable policy.
- **Events reduce temporal and call coupling.** Publishing "stock reordered" instead of calling purchasing directly lets new listeners appear without changing the publisher, at the cost of harder tracing.
- **Do not hide coupling in globals.** A service locator or a global registry removes visible imports but keeps the coupling, now invisible. Prefer explicit constructor parameters.
- **Use [Indirection](../indirection/) and [Protected Variations](../protected-variations/) deliberately.** They are the GRASP mechanisms for lowering coupling at a specific point of change.

## Known uses

- The Unix philosophy of small programs that communicate through text streams is a large-scale exercise in data coupling.
- Plugin architectures in editors such as Visual Studio Code expose a narrow extension API so extensions do not depend on the editor's internals.
- Ports and adapters ([Hexagonal Architecture](../hexagonal-architecture/)) structures whole applications around the principle that the domain depends only on interfaces it owns.

## Related patterns

- [High Cohesion](../high-cohesion/): its partner principle; a cohesive module tends to need fewer outside connections.
- [Information Expert](../information-expert/): putting behavior with its data usually lowers coupling.
- [Indirection](../indirection/): introduces an intermediate object to decouple two others.
- [Protected Variations](../protected-variations/): lowers coupling specifically at predicted points of change.
- [Law of Demeter](../law-of-demeter/): a concrete rule that limits structural coupling between objects.
- [Dependency Inversion Principle](../dependency-inversion-principle/): makes high-level policy independent of low-level details.
- [Information Hiding](../information-hiding/): Parnas's foundational idea; hidden decisions cannot couple other modules to them.
- [Shotgun Surgery](../shotgun-surgery/): the code smell that signals high coupling.

## References and further reading

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, 3rd edition, Prentice Hall, 2004. Low Coupling as a GRASP evaluative principle.
- W. P. Stevens, G. J. Myers, and L. L. Constantine, "Structured Design", *IBM Systems Journal*, vol. 13, no. 2, 1974. The paper that introduced coupling and cohesion as design measures.
- Edward Yourdon and Larry L. Constantine, *Structured Design: Fundamentals of a Discipline of Computer Program and Systems Design*, Prentice Hall, 1979. The book-length treatment, including the levels of coupling.
- David L. Parnas, "On the Criteria To Be Used in Decomposing Systems into Modules", *Communications of the ACM*, 1972. <https://doi.org/10.1145/361598.361623>
- Vlad Khononov, *Balancing Coupling in Software Design: Universal Design Principles for Architecting Modular Software Systems*, Addison-Wesley, 2024.
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. Dependency inversion and package coupling metrics.
- Wikipedia, "Coupling (computer programming)". <https://en.wikipedia.org/wiki/Coupling_(computer_programming)>
- Wikipedia, "GRASP (object-oriented design)". <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
