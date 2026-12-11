---
title: Iterator
slug: iterator
category: object-oriented-design
kind: pattern
summary: Give sequential access to the elements of a collection through a separate cursor object, without exposing how the collection stores them.
aliases:
  - Cursor
tags:
  - gof
  - behavioral
  - collections
  - lazy-evaluation
related:
  - composite
  - visitor
  - factory-method
  - memento
  - lazy-evaluation
  - pagination
  - fold
  - replace-loop-with-pipeline
---

# Iterator

## Summary

Iterator separates walking through a collection from the collection itself. The collection hands out an iterator object that remembers where it is and returns one element at a time, so client code can loop over a tree, a hash map, a paginated API, or an infinite stream with the same `for` loop. In modern languages the pattern is built in: in TypeScript it is the iteration protocol behind `for...of`, spread syntax, and [generators](https://en.wikipedia.org/wiki/Generator_(computer_programming)).

## Also known as

Cursor, the name the [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) book gives as an alias. Database programmers know the same idea as a [cursor](https://en.wikipedia.org/wiki/Cursor_(databases)) over a result set. C# and .NET call it an enumerator.

## Intent

Provide a way to access the elements of an aggregate object sequentially without exposing its underlying representation. Put differently: the collection decides how its data is laid out, the iterator decides how to walk it, and the client only asks "next?" until the answer is "done".

## Problem

Consider a warehouse staffing system. Shifts are stored in a `Map` keyed by date, because the most common query is "who is working on Tuesday?". Several other parts of the system also need to go through shifts:

- Payroll walks every shift in date order to total hours.
- The scheduling screen lists one employee's shifts for the next two weeks.
- A compliance check looks for anyone working more than six days in a row.

The first implementation exposed the map with a `getShiftsByDate()` method, and each consumer wrote its own nested loop: sort the keys, look up each day, loop over that day's shifts, filter. Three months later the team moved shifts into a sorted array to speed up range queries. Every consumer broke, because every consumer knew the storage layout.

A second problem arrived with the order history export. Orders live behind a REST API that returns 100 at a time with a `nextCursor` token. The first export function loaded every page into one giant array before processing anything. For a large merchant that meant hundreds of thousands of orders in memory and a two-minute wait before the first row was written. When the export only needed "the first order over $1,000", it still fetched everything.

Both problems have the same root: the code that consumes elements is tangled with the code that knows where elements come from and how to get the next one.

## Context and forces

- **Representation should stay private.** Collections change their internal layout for performance; consumers should not notice.
- **One collection, many traversals.** In order, in reverse, filtered by employee, within a date range, depth-first or breadth-first.
- **Several traversals may be in progress at once.** Two consumers iterating the same collection must not share a position.
- **Elements may be expensive or unbounded.** Pages come over the network, files can be larger than memory, and some sequences never end.
- **A uniform interface is valuable.** Code that loops over "a sequence of shifts" should not care whether those shifts came from an array, a tree, or an API.
- **Iteration and mutation interact badly.** Changing a collection while walking it can skip or repeat elements.

## Solution

Move the traversal state (the current position) and the traversal logic (how to get to the next element) out of the collection and into an iterator object. The collection offers a method that creates an iterator. The iterator offers one essential operation: give me the next element, or tell me there are none left. Because each call creates a fresh iterator, several traversals can run at once without stepping on each other.

The participants are:

- **Iterator**: the interface for traversing, in TypeScript `Iterator<T>` with `next(): IteratorResult<T>` (and its async sibling `AsyncIterator<T>`).
- **Concrete iterator**: tracks the position in one traversal. Most of the time a generator function writes this for you.
- **Aggregate**: the interface for creating iterators, in TypeScript `Iterable<T>` with `[Symbol.iterator]()`.
- **Concrete aggregate**: the collection, such as `ShiftSchedule`, which returns iterators that know its internal layout.

The GoF book distinguishes **external iterators**, where the client calls `next()` and controls the loop, from **internal iterators**, where the client passes a function and the collection runs the loop (`forEach`, `map`, `reduce`). JavaScript's protocol is external; array methods are internal. External iterators are more flexible (you can stop early, interleave two sequences, or pause between elements), which is why they are the foundation the language builds on.

Generators make concrete iterators cheap to write. A generator function is a [coroutine](https://en.wikipedia.org/wiki/Coroutine) that pauses at each `yield` and resumes on the next call to `next()`, so the iterator's position is simply the generator's suspended local state. Iteration through a generator is also lazy: no element is computed until someone asks for it, which is what makes [Lazy Evaluation](../lazy-evaluation/) of large or infinite sequences practical.

## Structure

```mermaid
classDiagram
    class Client
    class Iterable~T~ {
        <<interface>>
        +[Symbol.iterator]() Iterator~T~
    }
    class Iterator~T~ {
        <<interface>>
        +next() IteratorResult~T~
        +return?() IteratorResult~T~
    }
    class ShiftSchedule {
        -byDate: Map~string, Shift[]~
        +[Symbol.iterator]() Iterator~Shift~
        +forEmployee(id) Generator~Shift~
    }
    class ShiftGenerator {
        -suspended position
    }
    Client --> Iterable~T~ : asks for iterator
    Client --> Iterator~T~ : calls next()
    Iterable~T~ <|.. ShiftSchedule
    Iterator~T~ <|.. ShiftGenerator
    ShiftSchedule ..> ShiftGenerator : creates
```

The client asks the `ShiftSchedule` for an iterator, then calls `next()` until it reports `done`. The schedule's iterator is a generator that knows the map-by-date layout; the client never sees that map. `return()` is the optional hook a `for...of` loop calls when it exits early, giving the iterator a chance to release resources.

## Example

The collection keeps its storage private and exposes several traversals, all as iterators:

```typescript
type Role = "picker" | "packer" | "driver";

interface Shift {
  id: string;
  employeeId: string;
  date: string;  // YYYY-MM-DD
  start: string; // HH:MM
  end: string;
  role: Role;
}

class ShiftSchedule implements Iterable<Shift> {
  // Stored by date for fast daily lookups; consumers never see this layout.
  private readonly byDate = new Map<string, Shift[]>();

  add(shift: Shift): void {
    const day = this.byDate.get(shift.date) ?? [];
    day.push(shift);
    day.sort((a, b) => a.start.localeCompare(b.start));
    this.byDate.set(shift.date, day);
  }

  on(date: string): readonly Shift[] {
    return this.byDate.get(date) ?? [];
  }

  // Default traversal: every shift in date and start-time order.
  *[Symbol.iterator](): Generator<Shift> {
    for (const date of [...this.byDate.keys()].sort()) {
      yield* this.on(date);
    }
  }

  *between(from: string, to: string): Generator<Shift> {
    for (const shift of this) {
      if (shift.date > to) return; // sorted, so stop early
      if (shift.date >= from) yield shift;
    }
  }

  *forEmployee(employeeId: string): Generator<Shift> {
    for (const shift of this) if (shift.employeeId === employeeId) yield shift;
  }
}
```

Consumers use ordinary language constructs. None of them knows about the map:

```typescript
const schedule = new ShiftSchedule();
schedule.add({ id: "s1", employeeId: "e7", date: "2026-12-14", start: "06:00", end: "14:00", role: "picker" });
schedule.add({ id: "s2", employeeId: "e9", date: "2026-12-14", start: "14:00", end: "22:00", role: "packer" });
schedule.add({ id: "s3", employeeId: "e7", date: "2026-12-15", start: "06:00", end: "12:00", role: "driver" });

const hours = (s: Shift) => {
  const [sh = 0, sm = 0] = s.start.split(":").map(Number);
  const [eh = 0, em = 0] = s.end.split(":").map(Number);
  return (eh * 60 + em - (sh * 60 + sm)) / 60;
};

let total = 0;
for (const shift of schedule) total += hours(shift);       // payroll: 22 hours

const mine = [...schedule.forEmployee("e7")].map((s) => s.date); // ["2026-12-14", "2026-12-15"]
const monday = Array.from(schedule.between("2026-12-14", "2026-12-14"), (s) => s.id); // ["s1", "s2"]
```

Underneath, `for...of` is plain external iteration. Written out by hand, it is the loop the GoF book describes:

```typescript
const it = schedule[Symbol.iterator]();
for (let step = it.next(); !step.done; step = it.next()) {
  console.log(step.value.id);
}
```

Now the order export. An async generator hides the pagination and fetches the next page only when the consumer has finished the current one:

```typescript
interface OrderSummary {
  id: string;
  placedAt: string;
  totalCents: number;
  status: "paid" | "shipped" | "refunded";
}

interface OrdersPage { orders: OrderSummary[]; nextCursor: string | null }

async function* allOrders(baseUrl: string, since: string, pageSize = 100): AsyncGenerator<OrderSummary> {
  let cursor: string | null = null;
  do {
    const url = new URL("/v1/orders", baseUrl);
    url.searchParams.set("since", since);
    url.searchParams.set("limit", String(pageSize));
    if (cursor) url.searchParams.set("cursor", cursor);

    const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
    if (!response.ok) throw new Error(`orders request failed: ${response.status}`);
    const page = (await response.json()) as OrdersPage;

    yield* page.orders;
    cursor = page.nextCursor;
  } while (cursor);
}
```

Consumers look exactly like the synchronous ones, plus `await`:

```typescript
const api = "https://api.shop.example";

// Streams every order through, one page in memory at a time.
let refundedCents = 0;
for await (const order of allOrders(api, "2026-11-01")) {
  if (order.status === "refunded") refundedCents += order.totalCents;
}

// Stops after the first match; later pages are never requested.
async function firstLargeOrder(since: string): Promise<OrderSummary | undefined> {
  for await (const order of allOrders(api, since)) {
    if (order.totalCents > 100_000) return order;
  }
  return undefined;
}
```

Leaving the loop early calls the generator's `return()`, so the generator stops at its current `yield` and never fetches another page. If it had opened a file or a database cursor, a `try...finally` around the loop body inside the generator would close it.

Small generic helpers compose iterators without materializing arrays:

```typescript
function* take<T>(source: Iterable<T>, count: number): Generator<T> {
  if (count <= 0) return;
  for (const item of source) {
    yield item;
    if (--count === 0) return;
  }
}

const nextThreeShifts = [...take(schedule.between("2026-12-14", "2026-12-31"), 3)];
```

Recent JavaScript runtimes ship iterator helpers (`map`, `filter`, `take`, `drop`) on `Iterator.prototype`, so you can often chain these operations directly instead of writing your own.

## When to use

- You want clients to traverse a collection without depending on how it is stored, so you can change the storage later.
- A collection supports several useful traversals (by date, by employee, in reverse, depth-first) and you want each to be a named, reusable method.
- Elements are produced lazily: paginated APIs, files read line by line, database result sets, generated sequences, or infinite streams.
- Consumers may stop early, and you do not want to pay for elements they never look at.
- You want custom collections to work with the language's loops, spread, destructuring, and library functions.

## When to not use

- The data is already an array and consumers need random access, length, or indexing. Return a `readonly T[]` and skip the ceremony.
- You need to apply many different operations to a heterogeneous structure, not just walk it. That is [Visitor](../visitor/), which can use an iterator underneath.
- The consumer needs to revisit elements or iterate twice. A generator can be consumed only once; give callers a fresh iterable or a materialized array.
- The collection is mutated during traversal by other code. Iterators over changing data either fail fast or silently skip and repeat elements; snapshot first or use an immutable structure.
- An aggregate result is all anyone wants. A [Fold](../fold/) (`reduce`) or a query in the database states the intent more clearly than a loop.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Hides the collection's representation from clients | One more object per traversal, with a small runtime cost |
| Several traversals of the same collection can run independently | Single-pass iterators surprise callers who try to iterate twice |
| Lazy: elements are computed or fetched only when requested | Laziness moves errors and side effects to the moment of consumption, which can be far from the call site |
| Uniform protocol works with `for...of`, spread, and library code | Behavior under concurrent modification is easy to leave undefined |
| Early exit stops work and frees resources via `return()` | Long generator pipelines are harder to debug than arrays you can inspect |

The central tension is between laziness and visibility. An array is eager and inspectable: you can log it, measure it, and iterate it twice. An iterator is lazy and opaque: it can stream gigabytes in constant memory and stop the instant you are done, but it does its work later, once, and out of sight. Return arrays when collections are small and finite, and return iterators when size, cost, or early exit matters.

## Implementation notes

- **Prefer generators to hand-written iterator classes.** A generator handles state, `done`, and `return()` correctly for you. Write a class only when the iterator needs extra methods, such as `peek()`.
- **Return a fresh iterator from `[Symbol.iterator]()` each time.** An iterable that returns the same iterator twice breaks the second loop silently.
- **Clean up in `finally`.** Code after a `yield` may never run if the consumer exits early, but a `finally` block does. Close files, cursors, and connections there.
- **Decide on concurrent modification.** Either document that mutation during iteration is undefined, detect it with a version counter and throw (as Java collections do), or iterate over a snapshot. For persistent state that must not change mid-walk, an iterator can capture a [Memento](../memento/) of the position.
- **Keep paging details inside.** For APIs, the iterator should own cursors, page sizes, and retries. Consumers should see only elements. This is the natural client-side partner of server-side [Pagination](../pagination/).
- **Mind backpressure in async iterators.** A `for await` loop pulls one element at a time, which is natural backpressure. Prefetching the next page while the current one is processed speeds things up, but bound the buffer.
- **Composites need tree iterators.** Iterating a [Composite](../composite/) depth-first is a recursive generator with `yield*` on each child. The collection's [Factory Method](../factory-method/) (here `[Symbol.iterator]`) chooses which concrete iterator to return.
- **Loops can become pipelines.** When an iterator loop filters and transforms, [Replace Loop with Pipeline](../replace-loop-with-pipeline/) often makes the intent clearer.

## Known uses

- JavaScript and TypeScript define the iterable and iterator protocols used by `for...of`, spread, `Array.from`, `Map`, `Set`, and generators, plus async iterables for `for await...of`.
- Java defines `Iterable` and `Iterator`, which the enhanced `for` loop uses; its collections throw `ConcurrentModificationException` when modified during iteration.
- C# defines `IEnumerable<T>` and `IEnumerator<T>`, and `yield return` generates enumerators.
- Python's iterator protocol (PEP 234) and generators (PEP 255) underpin every `for` loop in the language.
- Rust's `Iterator` trait provides lazy adapters such as `map` and `filter` that compile down to tight loops.
- Stripe's Node.js library and the AWS SDK for JavaScript v3 expose paginated list endpoints as async iterables, so callers loop over results without handling page tokens.
- The CLU programming language, designed by Barbara Liskov's group in the 1970s, introduced iterators as a language feature.

## Related patterns

- [Composite](../composite/): iterators are the standard way to traverse composite structures, often recursively.
- [Visitor](../visitor/): applies an operation to each element of a structure; Iterator only provides the elements.
- [Factory Method](../factory-method/): a collection's method for creating its iterator is a factory method that picks the right concrete iterator.
- [Memento](../memento/): an iterator can capture its position as a memento so a traversal can be paused and resumed.
- [Lazy Evaluation](../lazy-evaluation/): generators make iteration lazy, computing elements only on demand.
- [Pagination](../pagination/): the server-side pattern that a paginating iterator hides from client code.
- [Fold](../fold/): the internal-iteration counterpart that consumes a whole sequence into one value.
- [Replace Loop with Pipeline](../replace-loop-with-pipeline/): the refactoring that turns explicit loops over iterators into chained operations.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Iterator.
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. Chapter 9 covers Iterator together with Composite.
- Barbara Liskov, Alan Snyder, Russell Atkinson, and Craig Schaffert, "Abstraction Mechanisms in CLU", *Communications of the ACM*, 1977. Introduces iterators as a language construct.
- Jeremy Gibbons and Bruno C. d. S. Oliveira, "The Essence of the Iterator Pattern", *Journal of Functional Programming*, 2009. A functional account of what iteration really requires.
- MDN Web Docs, "Iteration protocols". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Iteration_protocols>
- Ka-Ping Yee and Guido van Rossum, "PEP 234: Iterators", 2001. <https://peps.python.org/pep-0234/>
- Refactoring.Guru, "Iterator". <https://refactoring.guru/design-patterns/iterator>
- Wikipedia, "Iterator pattern". <https://en.wikipedia.org/wiki/Iterator_pattern>
