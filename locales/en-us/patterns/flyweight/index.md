---
title: Flyweight
slug: flyweight
category: object-oriented-design
kind: pattern
summary: Share one immutable object among many uses by keeping the state that is the same everywhere inside it and passing the state that differs in from outside.
aliases: []
tags:
  - gof
  - structural
  - performance
  - memory
related:
  - object-pool
  - immutable-object
  - value-object
  - singleton
  - composite
  - memoization
  - identity-map
  - factory-method
---

# Flyweight

## Summary

Flyweight cuts memory use when a program needs a very large number of similar objects. You split each object's state into *intrinsic* state, which is identical across many objects and can be shared, and *extrinsic* state, which is unique to each use. One shared, immutable flyweight holds the intrinsic part; the caller keeps the extrinsic part and passes it in when it calls the flyweight. A factory makes sure each distinct flyweight is created only once.

## Intent

Use sharing to support large numbers of fine-grained objects efficiently. The objects are fine-grained (seats, characters, map tiles, particles), the numbers are large (tens of thousands to millions), and the sharing is safe because the shared part never changes.

## Problem

Your ticketing site shows an interactive seat map for a 60,000-seat stadium. The first version created one `Seat` object per seat, each carrying everything needed to draw it and price it: section name, tier label, price, fill color, outline color, icon path, accessibility features, and a refund policy text, plus its own row, number, position, and status.

On a desktop browser it was sluggish. On mid-range phones the tab was killed for using too much memory during big on-sales, exactly when it mattered most. A heap snapshot showed the problem: every seat held its own copies of strings and arrays that were identical for thousands of seats. There are only about a dozen distinct kinds of seat (club, lower bowl, upper bowl, accessible, companion, restricted view), yet the page held 60,000 copies of their descriptions. Garbage collection pauses during scrolling made the map stutter.

The per-seat data that really differs is small: position, row, number, which kind of seat it is, and whether it is available. Everything else is shared, but the object model does not know that.

## Context and forces

- **The object count is large.** Tens of thousands or more instances, often created at once.
- **Most state is repeated.** Large parts of each object are identical across many instances.
- **The repeated state can be made immutable.** Shared state that changes would leak changes across every user.
- **The unique state can live elsewhere.** The caller can compute or store the differing part and pass it in.
- **Identity does not matter.** Code does not rely on each seat being a distinct object with its own `===` identity.
- **Clarity has a price.** Splitting state and passing extrinsic data into every call makes the code less obvious than one plain object per thing.

## Solution

Identify the intrinsic state that many objects share and move it into an immutable flyweight class. Remove the extrinsic state from that class and give the flyweight's methods parameters for it. Route all creation through a flyweight factory that caches instances by their intrinsic key, so asking for the same kind twice returns the same object. Clients store extrinsic state compactly (often in arrays) together with a reference or index to the flyweight.

The participants are:

- **Flyweight**: the interface whose operations accept extrinsic state, for example `SeatType.draw(surface, x, y, status)`.
- **Concrete flyweight**: an immutable object holding intrinsic state, such as one `SeatType` for "Lower Bowl, accessible".
- **Flyweight factory**: creates and caches flyweights by key, here `SeatTypeRegistry`. Clients never call the constructor directly.
- **Client**: stores extrinsic state (row, number, position, status) and the flyweight reference, and supplies the extrinsic state on each call. Here, `SeatMap`.

Because flyweights are shared, they must be [immutable objects](../immutable-object/). That is the one rule you cannot bend.

The same idea of keeping one copy of each distinct value shows up under other names: [string interning](https://en.wikipedia.org/wiki/String_interning) for strings and [hash consing](https://en.wikipedia.org/wiki/Hash_consing) for data structures in functional languages.

## Structure

```mermaid
classDiagram
    class SeatMap {
        -xs: Float32Array
        -ys: Float32Array
        -typeIndex: Uint8Array
        -status: Uint8Array
        +render(surface)
        +quote(seatIds) number
    }
    class SeatTypeRegistry {
        -cache: Map~string, SeatType~
        +get(spec) SeatType
    }
    class SeatType {
        +tier: string
        +priceCents: number
        +fill: string
        +features: string[]
        +draw(surface, x, y, status)
        +label(section, row, seatNumber) string
    }
    SeatMap --> SeatTypeRegistry : asks for
    SeatTypeRegistry o--> "many" SeatType : caches
    SeatMap ..> SeatType : passes extrinsic state
```

The `SeatMap` holds 60,000 seats as parallel typed arrays of extrinsic state plus a small table of a handful of `SeatType` flyweights. To draw seat *i*, it looks up the flyweight by index and calls `draw` with that seat's position and status. The registry guarantees that equal specifications yield the same `SeatType` instance.

## Example

The flyweight holds intrinsic state only and is frozen so nothing can change it by accident:

```typescript
interface Surface {
  fillCircle(x: number, y: number, radius: number, color: string): void;
  strokeCircle(x: number, y: number, radius: number, color: string): void;
}

enum SeatStatus { Available = 0, Held = 1, Sold = 2 }

interface SeatTypeSpec {
  tier: "club" | "lower" | "upper";
  priceCents: number;
  accessible: boolean;
  restrictedView: boolean;
}

class SeatType {
  readonly fill: string;
  readonly features: readonly string[];

  constructor(readonly tier: SeatTypeSpec["tier"], readonly priceCents: number, accessible: boolean, restrictedView: boolean) {
    this.fill = { club: "#7c3aed", lower: "#2563eb", upper: "#0891b2" }[tier];
    this.features = Object.freeze([
      ...(accessible ? ["wheelchair space", "companion seat adjacent"] : []),
      ...(restrictedView ? ["restricted view"] : []),
    ]);
    Object.freeze(this);
  }

  draw(surface: Surface, x: number, y: number, status: SeatStatus): void {
    const color = status === SeatStatus.Available ? this.fill : "#9ca3af";
    surface.fillCircle(x, y, 4, color);
    if (this.features.length > 0) surface.strokeCircle(x, y, 5, "#f59e0b");
  }

  label(section: string, row: number, seatNumber: number): string {
    const price = (this.priceCents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
    const extras = this.features.length ? `, ${this.features.join(", ")}` : "";
    return `Section ${section}, row ${row}, seat ${seatNumber}: ${price}${extras}`;
  }
}

class SeatTypeRegistry {
  private readonly cache = new Map<string, SeatType>();
  private readonly list: SeatType[] = [];

  /** Returns the shared instance and its small integer index. */
  get(spec: SeatTypeSpec): { type: SeatType; index: number } {
    const key = `${spec.tier}|${spec.priceCents}|${spec.accessible}|${spec.restrictedView}`;
    let type = this.cache.get(key);
    if (!type) {
      if (this.list.length === 255) throw new RangeError("too many seat types for a Uint8Array index");
      type = new SeatType(spec.tier, spec.priceCents, spec.accessible, spec.restrictedView);
      this.cache.set(key, type);
      this.list.push(type);
    }
    return { type, index: this.list.indexOf(type) };
  }

  byIndex(index: number): SeatType {
    const type = this.list[index];
    if (!type) throw new RangeError(`unknown seat type ${index}`);
    return type;
  }

  get size() { return this.list.length; }
}
```

The client stores extrinsic state compactly. Typed arrays keep 60,000 seats in a few contiguous buffers instead of 60,000 heap objects:

```typescript
interface SeatRecord { section: string; row: number; seat: number; x: number; y: number; spec: SeatTypeSpec }

class SeatMap {
  private readonly xs: Float32Array;
  private readonly ys: Float32Array;
  private readonly rows: Uint16Array;
  private readonly numbers: Uint16Array;
  private readonly typeIndex: Uint8Array;
  private readonly status: Uint8Array;
  private readonly sectionIndex: Uint16Array;
  private readonly sectionNames: string[] = []; // each distinct name stored once (interned)

  constructor(records: readonly SeatRecord[], private readonly types: SeatTypeRegistry) {
    const n = records.length;
    this.xs = new Float32Array(n);
    this.ys = new Float32Array(n);
    this.rows = new Uint16Array(n);
    this.numbers = new Uint16Array(n);
    this.typeIndex = new Uint8Array(n);
    this.status = new Uint8Array(n); // all Available
    this.sectionIndex = new Uint16Array(n);
    const sectionIds = new Map<string, number>();
    records.forEach((r, i) => {
      this.xs[i] = r.x;
      this.ys[i] = r.y;
      this.rows[i] = r.row;
      this.numbers[i] = r.seat;
      let sectionId = sectionIds.get(r.section);
      if (sectionId === undefined) {
        sectionId = this.sectionNames.push(r.section) - 1;
        sectionIds.set(r.section, sectionId);
      }
      this.sectionIndex[i] = sectionId;
      this.typeIndex[i] = types.get(r.spec).index;
    });
  }

  render(surface: Surface): void {
    for (let i = 0; i < this.xs.length; i++) {
      this.types.byIndex(this.typeIndex[i]!).draw(surface, this.xs[i]!, this.ys[i]!, this.status[i]! as SeatStatus);
    }
  }

  markSold(seatId: number): void { this.status[seatId] = SeatStatus.Sold; }

  tooltip(seatId: number): string {
    return this.types.byIndex(this.typeIndex[seatId]!).label(this.sectionNames[this.sectionIndex[seatId]!]!, this.rows[seatId]!, this.numbers[seatId]!);
  }

  quote(seatIds: readonly number[]): number {
    return seatIds.reduce((sum, id) => sum + this.types.byIndex(this.typeIndex[id]!).priceCents, 0);
  }
}
```

Usage: load the venue once, then render and price without allocating per seat.

```typescript
const registry = new SeatTypeRegistry();

function* generateVenue(): Generator<SeatRecord> {
  for (let section = 101; section <= 140; section++) {
    for (let row = 1; row <= 30; row++) {
      for (let seat = 1; seat <= 50; seat++) {
        yield {
          section: String(section),
          row,
          seat,
          x: (section - 101) * 260 + seat * 5,
          y: row * 9,
          spec: { tier: row <= 10 ? "lower" : "upper", priceCents: row <= 10 ? 14_500 : 6_500, accessible: row === 1 && seat <= 4, restrictedView: seat > 47 },
        };
      }
    }
  }
}

const map = new SeatMap([...generateVenue()], registry);
console.log(registry.size); // a handful of shared SeatTypes for 60,000 seats
map.markSold(12);
console.log(map.tooltip(0)); // "Section 101, row 1, seat 1: $145.00, wheelchair space, companion seat adjacent"
console.log(map.quote([200, 201]));
```

The seat types are created once and shared by every seat that matches. Rendering allocates nothing per seat, which also removes most garbage collection pressure while scrolling.

## When to use

- You need very many objects (tens of thousands or more) and memory or garbage collection is a measured problem, not a guess.
- Most of each object's state can be made extrinsic, leaving a small number of distinct intrinsic combinations.
- The shared state can be immutable.
- Your code does not depend on object identity for the fine-grained objects.
- Typical domains: glyphs in text layout, tiles and sprites in maps and games, seats in venue maps, cells in spreadsheets, particles, cached small values such as boxed integers or interned strings.

## When to not use

- The number of objects is modest. A few thousand plain objects are rarely a problem in modern runtimes, and the split makes code harder to read.
- The intrinsic state is not really shared: if nearly every object has a unique combination, the factory cache just adds overhead.
- The shared state must change per object. Mutable shared state is a bug factory; give each object its own copy.
- You need to reuse expensive objects one client at a time (database connections, buffers). That is an [Object Pool](../object-pool/): pooled objects are borrowed exclusively and can hold mutable state, while flyweights are shared simultaneously and must be immutable.
- You need one canonical object per database row so that updates are seen everywhere. That is an [Identity Map](../identity-map/), which is about consistency rather than memory.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Large reduction in memory and allocation when sharing is high | Code is less direct: state is split and passed around |
| Fewer objects means less garbage collection work | Callers must store and supply extrinsic state correctly |
| Shared immutable objects are thread-safe by construction | Extra lookups and parameters cost some CPU per operation |
| Changes to shared presentation (a tier's color) update every use at once | The factory cache can grow without bound if keys are not controlled |
| Encourages compact, data-oriented storage of per-item state | Identity and `instanceof`-style reasoning about individual items is lost |

The central tension is between memory and clarity. A plain object per item is the easiest model to read and debug; Flyweight trades that for a model where an "item" is partly an index into arrays and partly a shared object. Make the trade when a profiler shows the cost, keep the flyweight small and frozen, and hide the split behind a client class (like `SeatMap`) so the rest of the application still sees simple operations.

## Implementation notes

- **Measure first.** Use heap snapshots or allocation profiles to confirm that duplicated state dominates. Many perceived memory problems are leaks, not duplication.
- **Freeze flyweights.** In TypeScript, `readonly` fields prevent accidental writes at compile time and `Object.freeze` enforces it at run time. A flyweight with a mutable field is a shared global variable in disguise.
- **Control the key space.** Build cache keys from the intrinsic fields only, and bound the cache when keys come from user input. A `WeakRef`-based cache can let unused flyweights be collected.
- **Store extrinsic state as data.** Parallel typed arrays (a "structure of arrays") are a natural fit and are friendly to CPU caches. This is where Flyweight meets data-oriented design.
- **Combine with Composite carefully.** In a [Composite](../composite/) of shared leaves, a leaf cannot store its parent or position, because it has many. Pass that context down during traversal.
- **Factory, not constructor.** Make the constructor private or module-internal so all creation goes through the factory; otherwise duplicates creep back in. See [Factory Method](../factory-method/).
- **Flyweight is not Singleton.** A [Singleton](../singleton/) has exactly one instance of a class; a flyweight factory has one instance per distinct key, possibly many per class.
- **Related to Value Object and Memoization.** Flyweights are usually [Value Objects](../value-object/) that happen to be shared. A flyweight factory looks like [Memoization](../memoization/) of a constructor, but its goal is sharing memory, not saving computation.

## Known uses

- String interning: Java's `String.intern()`, string literals in the Java Virtual Machine, and identifiers in many language runtimes share one copy of each distinct string.
- Java's `Integer.valueOf` caches boxed values in at least the range -128 to 127, so equal small integers share one object. CPython does the same for small integers.
- Paul Calder and Mark Linton's glyph work in the InterViews toolkit, which the Design Patterns book cites as the origin of the pattern: each character in a document is a shared glyph object positioned by its context.
- Swing's `JTable` uses one cell renderer component to paint every cell, passing each cell's value and position on each call.
- Game engines and map renderers share one tile or sprite definition among many placements; GPU instanced rendering applies the same idea to geometry.

## Related patterns

- [Object Pool](../object-pool/): reuses objects by lending them out one at a time; flyweights are shared by many at once and are immutable.
- [Immutable Object](../immutable-object/): a precondition for safe sharing.
- [Value Object](../value-object/): flyweights are usually value objects with sharing added.
- [Singleton](../singleton/): one instance per class; a flyweight factory keeps one instance per key.
- [Composite](../composite/): flyweights often appear as shared leaves in large composites.
- [Memoization](../memoization/): caches results of a computation; a flyweight factory caches instances to share them.
- [Identity Map](../identity-map/): one object per database identity for consistency, not to save memory.
- [Factory Method](../factory-method/): the usual way to route creation through the flyweight cache.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Flyweight, using glyphs in a document editor.
- Paul R. Calder and Mark A. Linton, "Glyphs: Flyweight Objects for User Interfaces", *Proceedings of the 3rd Annual ACM SIGGRAPH Symposium on User Interface Software and Technology (UIST)*, 1990.
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. Flyweight appears in the appendix of leftover patterns.
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014. The "Flyweight" chapter applies the pattern to terrain tiles and forests. <https://gameprogrammingpatterns.com/flyweight.html>
- Oracle, Java SE API documentation for `Integer.valueOf(int)`. <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Integer.html>
- Refactoring.Guru, "Flyweight". <https://refactoring.guru/design-patterns/flyweight>
- Wikipedia, "Flyweight pattern". <https://en.wikipedia.org/wiki/Flyweight_pattern>
