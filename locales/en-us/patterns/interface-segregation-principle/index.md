---
title: Interface Segregation Principle
slug: interface-segregation-principle
category: principles
kind: principle
summary: Give each client a narrow interface containing only the operations it uses, so changes to unrelated operations cannot ripple into it.
aliases:
  - ISP
  - Role interfaces
tags:
  - solid
  - interfaces
  - coupling
  - object-oriented-design
related:
  - single-responsibility-principle
  - dependency-inversion-principle
  - liskov-substitution-principle
  - adapter
  - facade
  - extension-interface
  - test-double
  - refused-bequest
---

# Interface Segregation Principle

## Summary

The Interface Segregation Principle (ISP) says that no client should be forced to depend on methods it does not use. Instead of one wide interface that serves everybody, you offer several narrow ones, each shaped around what a particular kind of client needs. A single class can still implement all of them. What changes is what each client can see, and therefore what can break it.

## Statement

Robert C. Martin's formulation is:

> Clients should not be forced to depend upon interfaces that they do not use.

It is the "I" in SOLID. Martin Fowler describes the resulting interfaces as *role interfaces*, each defined by how a collaborator uses an object, in contrast to *header interfaces* that simply mirror every public method of a class.

## Origin

Martin developed the principle while consulting for Xerox in the 1990s. As he tells it, a new printer system had a single `Job` class used by every task: printing, stapling, faxing. Every task depended on the whole class, so a change for one task forced recompilation and redeployment of all the others, and builds had become painfully slow. The fix was to put a separate interface in front of `Job` for each kind of task. The `Job` class implemented all of them, but the stapling code saw only the stapling interface.

Martin published the principle in a 1996 *C++ Report* article, "The Interface Segregation Principle", and included it in *Agile Software Development* (2002) and *Clean Architecture* (2017). The compilation cost that motivated it is less dramatic in modern languages, but the underlying [coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) problem is the same.

## Explanation

When a client depends on an interface, it depends on all of it. In a statically typed language, that means any change to any method signature in the interface can force the client to change, recompile, or at least be re-reviewed and redeployed. In tests, it means a fake for that client has to implement methods the client never calls. In reasoning, it means a reader cannot tell from the dependency which capabilities the client really needs.

ISP is the client-facing companion to the [Single Responsibility Principle](../single-responsibility-principle/). SRP asks whether a module's implementation serves more than one group of stakeholders. ISP asks whether a module's interface exposes more than a given client should see. They often point at the same class, and they are different questions: a class can have exactly one responsibility and still offer read operations to some clients and write operations to others. ISP says those clients should depend on different interfaces, even if one class implements both.

The principle also improves safety. A reporting job that holds an interface with only query methods cannot accidentally reserve stock, even if the object behind it can. This is the [principle of least privilege](../principle-of-least-privilege/) applied at the type level.

TypeScript has a helpful property here: [structural typing](https://en.wikipedia.org/wiki/Structural_type_system). A class does not need to declare that it implements an interface for its instances to satisfy it. That makes it cheap for each client to define the small interface it needs, right next to itself, and for any object with the right shape to be passed in. The Go language makes the same idea a convention: accept small interfaces declared by the consumer.

## Example

A warehouse system has an inventory service. Over time it grew a single interface used by every part of the system.

```typescript
interface StockLevel { sku: string; warehouseId: string; onHand: number; reserved: number }
interface Reservation { id: string; orderId: string; sku: string; quantity: number }

// Before: one header interface that mirrors the whole implementation.
export interface InventoryService {
  getStock(sku: string, warehouseId: string): Promise<StockLevel>;
  reserve(orderId: string, sku: string, quantity: number): Promise<Reservation>;
  release(reservationId: string): Promise<void>;
  adjustCount(sku: string, warehouseId: string, counted: number, reason: string): Promise<void>;
  listBelowReorderPoint(warehouseId: string): Promise<StockLevel[]>;
  exportAuditCsv(from: Date, to: Date): Promise<string>;
  rebuildSearchIndex(): Promise<void>;
}

// The storefront only shows availability, but depends on all seven methods.
export class AvailabilityBadge {
  constructor(private readonly inventory: InventoryService) {}
  async label(sku: string, warehouseId: string): Promise<string> {
    const s = await this.inventory.getStock(sku, warehouseId);
    const free = s.onHand - s.reserved;
    return free > 10 ? "In stock" : free > 0 ? `Only ${free} left` : "Out of stock";
  }
}
```

Look at what goes wrong in practice:

- To unit test `AvailabilityBadge`, you must write a fake with seven methods, six of which throw "not implemented". Every time someone adds a method to `InventoryService`, every fake in the codebase breaks.
- When the audit team changes `exportAuditCsv` to stream rows, the storefront package's build breaks, and it has to be redeployed for a change it does not care about.
- A code reviewer cannot tell from the constructor that the badge only reads. It could in principle adjust counts or rebuild indexes.
- Someone writing a read-only cache in front of inventory must implement `reserve` and `adjustCount` somehow, usually by throwing, which violates the [Liskov Substitution Principle](../liskov-substitution-principle/).

After segregation, each client depends on a role interface sized to its needs. One class still implements all of them.

```typescript
export interface StockReader {
  getStock(sku: string, warehouseId: string): Promise<StockLevel>;
}

export interface StockReservations {
  reserve(orderId: string, sku: string, quantity: number): Promise<Reservation>;
  release(reservationId: string): Promise<void>;
}

export interface CycleCounting {
  adjustCount(sku: string, warehouseId: string, counted: number, reason: string): Promise<void>;
}

export interface ReorderQuery {
  listBelowReorderPoint(warehouseId: string): Promise<StockLevel[]>;
}

interface Db {
  one<T>(sql: string, params: unknown[]): Promise<T>;
  many<T>(sql: string, params: unknown[]): Promise<T[]>;
  exec(sql: string, params: unknown[]): Promise<void>;
}

// One implementation can satisfy every role.
export class PostgresInventory implements StockReader, StockReservations, CycleCounting, ReorderQuery {
  constructor(private readonly db: Db) {}

  getStock(sku: string, warehouseId: string) {
    return this.db.one<StockLevel>(
      "SELECT sku, warehouse_id AS \"warehouseId\", on_hand AS \"onHand\", reserved FROM stock WHERE sku = $1 AND warehouse_id = $2",
      [sku, warehouseId],
    );
  }

  async reserve(orderId: string, sku: string, quantity: number): Promise<Reservation> {
    const id = crypto.randomUUID();
    await this.db.exec("SELECT reserve_stock($1, $2, $3, $4)", [id, orderId, sku, quantity]);
    return { id, orderId, sku, quantity };
  }

  release(reservationId: string) {
    return this.db.exec("SELECT release_stock($1)", [reservationId]);
  }

  adjustCount(sku: string, warehouseId: string, counted: number, reason: string) {
    return this.db.exec("SELECT adjust_count($1, $2, $3, $4)", [sku, warehouseId, counted, reason]);
  }

  listBelowReorderPoint(warehouseId: string) {
    return this.db.many<StockLevel>(
      "SELECT sku, warehouse_id AS \"warehouseId\", on_hand AS \"onHand\", reserved FROM stock WHERE warehouse_id = $1 AND on_hand <= reorder_point",
      [warehouseId],
    );
  }
}

// Clients name exactly what they need.
export class AvailabilityLabel {
  constructor(private readonly stock: StockReader) {}
  async label(sku: string, warehouseId: string): Promise<string> {
    const s = await this.stock.getStock(sku, warehouseId);
    const free = s.onHand - s.reserved;
    return free > 10 ? "In stock" : free > 0 ? `Only ${free} left` : "Out of stock";
  }
}

export class CheckoutStockStep {
  constructor(private readonly reservations: StockReservations) {}
  async holdItems(orderId: string, lines: { sku: string; quantity: number }[]): Promise<Reservation[]> {
    const held: Reservation[] = [];
    try {
      for (const line of lines) held.push(await this.reservations.reserve(orderId, line.sku, line.quantity));
      return held;
    } catch (error) {
      await Promise.all(held.map((r) => this.reservations.release(r.id)));
      throw error;
    }
  }
}
```

Wiring and testing become simple. The audit export and index rebuild now live behind their own interfaces in the back-office module, out of sight of the storefront.

```typescript
declare const db: Db;
const inventory = new PostgresInventory(db);

const badge = new AvailabilityLabel(inventory);   // sees only getStock
const checkout = new CheckoutStockStep(inventory); // sees only reserve and release

// A test fake implements one method, not seven.
const fakeStock: StockReader = {
  getStock: async (sku, warehouseId) => ({ sku, warehouseId, onHand: 3, reserved: 1 }),
};
const label = await new AvailabilityLabel(fakeStock).label("MUG-12", "ams-1");
console.log(label); // "Only 2 left"
console.log(await badge.label("MUG-12", "ams-1"), typeof checkout.holdItems);
```

A read-through cache can now implement `StockReader` alone, honestly, without pretending it can reserve stock.

## When to use

- One interface is consumed by several kinds of clients, each using a different subset of its methods.
- Test doubles routinely stub out methods with "not implemented".
- Changes to rarely used operations force rebuilds, re-reviews, or redeployments of unrelated clients.
- You want to restrict what a client can do, for example giving reporting code read-only access to a store that also writes.
- Implementations find themselves throwing "not supported" for some interface methods, a sign the interface combines capabilities that do not always go together.
- You publish an API or SDK where different consumers have clearly different needs.

## When to not use

- The interface is already small and cohesive, and every client uses most of it.
- There is only one client. Split later if a second client with different needs appears.
- Splitting would produce a pile of single-method interfaces whose names add nothing over the method name itself. In TypeScript, a function type is often a better fit for one operation.
- The operations must be used together to be correct (for example `begin`, `commit`, and `rollback`), and separating them would let clients misuse them.
- Remote APIs where every extra interface means another endpoint, schema, and version to maintain. There, coarse-grained operations are often the right call; see [Remote Facade](../remote-facade/).

## Applying the principle

1. **Look from the client side.** For each consumer of a wide interface, list the methods it actually calls. Clusters of clients with similar lists suggest the role interfaces.
2. **Name roles after what the client does**, such as `StockReader` or `CycleCounting`, not after the implementation (`IInventoryServicePart2`).
3. **Let the client own the interface when you can.** Defining the interface beside its consumer is the essence of the [Dependency Inversion Principle](../dependency-inversion-principle/), and with structural typing it costs almost nothing.
4. **Keep one implementation if that is simpler.** Segregating interfaces does not require splitting the class. Split the class only if SRP also says so.
5. **Use type utilities sparingly.** `Pick<InventoryService, "getStock">` is a quick start and a fine step in a refactoring, though a named interface documents intent better.
6. **Adapt what you do not own.** When a third-party client library has a huge surface, wrap it in an [Adapter](../adapter/) that exposes only the role your code needs. This also makes it replaceable.
7. **Compose roles where needed.** A client that genuinely needs two roles can depend on `StockReader & StockReservations`.

## Misapplication and limits

- **Interface explosion.** One interface per method, mechanically, produces names that tell you nothing and constructors with a dozen parameters. Segregate by role, not by method.
- **Segregation without real clients.** Splitting an interface according to guesses about future consumers is speculative design. Wait for clients to show their needs.
- **Confusing it with SRP.** ISP narrows what clients see. It does not, by itself, make the implementation cohesive. A class implementing six well-segregated interfaces can still be a [God Object](../god-object/).
- **Breaking atomic protocols.** If correctness depends on calling two operations together, putting them in separate interfaces invites clients to call one without the other.
- **Hiding necessary information.** An interface so narrow that clients have to cast to the concrete type to get their work done has defeated its purpose.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Clients are insulated from changes to operations they do not use | More interface types to name, find, and keep consistent |
| Test doubles are small and easy to write | Discoverability suffers when capabilities are spread across many roles |
| Dependencies document what a client actually needs | Constructors may need several role parameters for the same object |
| Least privilege enforced by the type system | Poorly chosen roles are harder to change than one wide interface |
| Partial implementations (caches, read replicas) become honest | Easy to overdo, producing a single-method interface for everything |

The central tension is between a convenient, complete interface and a precise, minimal one. A wide interface is easy to find and use, and every client pays for every change to it. Narrow role interfaces protect clients and make their needs explicit, at the cost of more types and more thought about roles. Let the clients decide: when different consumers clearly use different subsets, segregate along those lines.

## Related patterns

- [Single Responsibility Principle](../single-responsibility-principle/): the implementation-side counterpart; ISP splits what clients see, SRP splits what the module does.
- [Dependency Inversion Principle](../dependency-inversion-principle/): client-owned abstractions are naturally narrow, so the two principles reinforce each other.
- [Liskov Substitution Principle](../liskov-substitution-principle/): wide interfaces push implementers into throwing "not supported", which breaks substitutability.
- [Adapter](../adapter/): narrows a large third-party interface to the role your code needs.
- [Facade](../facade/): simplifies a subsystem for clients; ISP narrows an interface for a specific client.
- [Extension Interface](../extension-interface/): a component exposes several separate interfaces, which clients discover and use independently.
- [Test Double](../test-double/): small role interfaces make doubles trivial to write.
- [Refused Bequest](../refused-bequest/): the smell of an implementer that does not want part of what it was given, often caused by a fat interface.

## References and further reading

- Robert C. Martin, "The Interface Segregation Principle", *C++ Report*, 1996.
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, chapter 10, "ISP: The Interface Segregation Principle". <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin, "The Principles of OOD", butunclebob.com. <http://butunclebob.com/ArticleS.UncleBob.PrinciplesOfOod>
- Martin Fowler, "RoleInterface", martinfowler.com. <https://martinfowler.com/bliki/RoleInterface.html>
- Martin Fowler, "HeaderInterface", martinfowler.com. <https://martinfowler.com/bliki/HeaderInterface.html>
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Covers Extract Interface as a way to break dependencies for testing.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994.
- Wikipedia, "Interface segregation principle". <https://en.wikipedia.org/wiki/Interface_segregation_principle>
