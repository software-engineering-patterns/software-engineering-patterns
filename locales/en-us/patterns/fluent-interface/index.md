---
title: Fluent Interface
slug: fluent-interface
category: object-oriented-design
kind: pattern
summary: Design an API so that calls chain together and read like a sentence in the problem domain, usually by having each method return an object that offers the next sensible step.
aliases:
  - Fluent API
  - Method chaining
tags:
  - api-design
  - dsl
  - readability
  - method-chaining
related:
  - builder
  - test-data-builder
  - query-object
  - command-query-separation
  - message-chains
  - immutable-object
  - specification
  - typestate
---

# Fluent Interface

## Summary

A fluent interface is an API designed for readability at the call site: you chain calls such as `orders().paid().placedInLast(30).largestFirst().first(20)`, and the code reads close to how a domain expert would say it. The mechanism is [method chaining](https://en.wikipedia.org/wiki/Method_chaining), where each call returns an object to call next, but the pattern is about designing a small internal language, not about returning `this`. Martin Fowler and Eric Evans named it in 2005.

## Also known as

Fluent API. Method chaining is often used as a synonym, but it is only the technique; a chain of generic setters is chained without being fluent. Fowler's *Domain-Specific Languages* treats fluent interfaces as one way to build an internal [domain-specific language](https://en.wikipedia.org/wiki/Domain-specific_language) (DSL).

## Intent

Make an API read like a description of what the caller wants, by choosing method names from the domain and shaping their return types so each call leads naturally to the next. Fowler's bliki entry stresses that the main goal is the flow of the resulting code, and that designing for that flow takes more effort than designing an ordinary command-and-query API.

## Problem

Consider the order history screen in a back-office tool. Support agents filter orders by customer, status, date range, and minimum value, sort them, and page through them. The repository grew a search method:

```typescript
const results = await repo.searchOrders(
  "cust-77",
  ["paid", "shipped"],
  new Date("2026-11-01"),
  undefined,
  50_000,
  "total_cents",
  "DESC",
  20,
);
```

Nobody can read that call without the method's signature open. Which `undefined` is that? Is `50_000` a minimum or a maximum, in dollars or cents? Adding "orders with a refund" means a ninth parameter and edits at every call site. This is a [Long Parameter List](../long-parameter-list/), and the usual fix, an options object, helps with naming but still reads like a form rather than a request, and does nothing to stop contradictory combinations such as "newest first" and "largest first" both set.

There is also a reuse problem. The support tool, the finance export, and the fraud dashboard each want slight variations on the same base search ("paid or shipped orders worth more than $500 in the last 30 days"). With a parameter list, each copies the base arguments and tweaks one.

## Context and forces

- **Call sites are read far more often than API definitions.** An API used in hundreds of places pays back extra design effort many times.
- **Domain vocabulary helps.** `placedInLast(30)` says more than `{ placedFrom: subDays(now, 30) }`.
- **Optional parts combine freely.** Searches, queries, test fixtures, and configuration have many optional parts in no fixed order.
- **Some parts must come in order.** "Every 15 minutes between 9 and 17" makes no sense as "between 9 and 17 every".
- **Chaining clashes with [Command-Query Separation](../command-query-separation/).** A method that both modifies state and returns an object for chaining is both a command and a query.
- **Debugging chains is harder.** A long expression puts many steps on one line, which hurts stack traces and breakpoints.
- **Mutable chains alias.** If each call mutates and returns `this`, two callers sharing a base object will interfere with each other.

## Solution

Design an object whose methods are named in the domain's language and return an object on which the next sensible method is available. Finish the chain with a terminal method that produces the result (`toSql()`, `build()`, `execute()`).

Choices that make a fluent interface good rather than merely chained:

- **Name methods for the reader.** `largestFirst()` instead of `orderBy("total_cents", "DESC")`. Fowler calls the fluent interface a kind of internal DSL for exactly this reason.
- **Return new objects instead of mutating.** Each call returns a fresh [Immutable Object](../immutable-object/), so partial chains can be shared and extended safely.
- **Use types to guide the order when order matters.** A progressive interface returns a different type at each stage, so the editor offers only the valid next steps, a lightweight form of [Typestate](../typestate/).
- **Keep a clear terminal operation.** Building the description and executing it are separate, which keeps the chain free of side effects until the end.

The participants are:

- **Fluent object**: holds the accumulated description and exposes chaining methods.
- **Stage types** (optional): interfaces that restrict the methods available at each step.
- **Terminal method**: turns the description into a result.
- **Client**: writes the chain.

A fluent interface overlaps with [Builder](../builder/) but is not the same thing. A builder separates the construction of a complex object from its representation, and may or may not be fluent. A fluent interface may build nothing at all: assertion libraries, stream pipelines, and HTTP routing APIs are fluent without being builders. It also differs from the [Message Chains](../message-chains/) smell: `order.getCustomer().getAddress().getCity()` navigates through different objects' internals, while a fluent chain keeps talking to one conceptual object.

## Structure

```mermaid
classDiagram
    class OrderSearch {
        -state: SearchState
        +forCustomer(id) OrderSearch
        +inStatus(statuses) OrderSearch
        +placedInLast(days) OrderSearch
        +worthAtLeast(cents) OrderSearch
        +largestFirst() OrderSearch
        +first(n) OrderSearch
        +toSql() SqlQuery
    }
    class SearchState {
        <<immutable>>
    }
    class SqlQuery {
        +text: string
        +values: unknown[]
    }
    OrderSearch *-- SearchState
    OrderSearch ..> OrderSearch : returns new
    OrderSearch ..> SqlQuery : produces
```

Every chaining method copies the current `SearchState`, changes one part, and returns a new `OrderSearch`. Nothing is shared or mutated, so a base search can be stored in a constant and extended by many callers. The terminal `toSql()` converts the description into a [parameterized query](../parameterized-query/), and only then does anything touch the database.

## Example

The fluent object speaks the language of order searches. It is immutable: every method returns a new instance through a private helper.

```typescript
type OrderStatus = "pending" | "paid" | "shipped" | "canceled";

interface SearchState {
  readonly customerId?: string;
  readonly statuses: readonly OrderStatus[];
  readonly placedFrom?: Date;
  readonly minTotalCents?: number;
  readonly sort: { readonly column: "placed_at" | "total_cents"; readonly direction: "ASC" | "DESC" };
  readonly limit: number;
}

interface SqlQuery { text: string; values: unknown[] }

export class OrderSearch {
  private constructor(private readonly state: SearchState) {}

  static orders(): OrderSearch {
    return new OrderSearch({ statuses: [], sort: { column: "placed_at", direction: "DESC" }, limit: 100 });
  }

  forCustomer(customerId: string): OrderSearch { return this.#with({ customerId }); }

  inStatus(...statuses: OrderStatus[]): OrderSearch { return this.#with({ statuses }); }

  paid(): OrderSearch { return this.inStatus("paid", "shipped"); }

  placedInLast(days: number, now: Date = new Date()): OrderSearch {
    if (days <= 0) throw new RangeError("days must be positive");
    return this.#with({ placedFrom: new Date(now.getTime() - days * 86_400_000) });
  }

  worthAtLeast(cents: number): OrderSearch { return this.#with({ minTotalCents: cents }); }

  largestFirst(): OrderSearch { return this.#with({ sort: { column: "total_cents", direction: "DESC" } }); }

  newestFirst(): OrderSearch { return this.#with({ sort: { column: "placed_at", direction: "DESC" } }); }

  first(n: number): OrderSearch {
    if (!Number.isInteger(n) || n < 1 || n > 500) throw new RangeError("page size must be 1-500");
    return this.#with({ limit: n });
  }

  toSql(): SqlQuery {
    const where: string[] = [];
    const values: unknown[] = [];
    const param = (v: unknown) => { values.push(v); return `$${values.length}`; };

    const s = this.state;
    if (s.customerId) where.push(`customer_id = ${param(s.customerId)}`);
    if (s.statuses.length) where.push(`status = ANY(${param(s.statuses)})`);
    if (s.placedFrom) where.push(`placed_at >= ${param(s.placedFrom)}`);
    if (s.minTotalCents !== undefined) where.push(`total_cents >= ${param(s.minTotalCents)}`);

    const text = [
      "SELECT id, customer_id, status, total_cents, placed_at FROM orders",
      where.length ? `WHERE ${where.join(" AND ")}` : "",
      `ORDER BY ${s.sort.column} ${s.sort.direction}`,
      `LIMIT ${param(s.limit)}`,
    ].filter(Boolean).join(" ");
    return { text, values };
  }

  #with(patch: Partial<SearchState>): OrderSearch {
    return new OrderSearch({ ...this.state, ...patch });
  }
}
```

Call sites now read like the request a support agent would make, and shared bases are safe because nothing mutates:

```typescript
const now = new Date("2026-12-11T12:00:00Z");

// A named, reusable base search.
const bigRecentOrders = OrderSearch.orders().paid().worthAtLeast(50_000).placedInLast(30, now);

const supportView = bigRecentOrders.forCustomer("cust-77").newestFirst().first(20);
const financeView = bigRecentOrders.largestFirst().first(500);

console.log(supportView.toSql());
// {
//   text: "SELECT ... FROM orders WHERE customer_id = $1 AND status = ANY($2) AND placed_at >= $3
//          AND total_cents >= $4 ORDER BY placed_at DESC LIMIT $5",
//   values: ["cust-77", ["paid", "shipped"], 2026-11-11T12:00:00.000Z, 50000, 20]
// }
console.log(financeView.toSql().text.includes("customer_id")); // false: the base was not changed
```

When order matters, a progressive interface uses one type per stage. Here a reminder schedule must state a frequency, then a unit, then a time window, and the editor will offer nothing else:

```typescript
interface ReminderSchedule { intervalMinutes: number; window: { from: string; to: string } | "always" }

interface UnitStep { minutes(): WindowStep; hours(): WindowStep }
interface WindowStep { between(from: string, to: string): ReminderSchedule; anyTime(): ReminderSchedule }

function every(n: number): UnitStep {
  const window = (intervalMinutes: number): WindowStep => ({
    between: (from, to) => ({ intervalMinutes, window: { from, to } }),
    anyTime: () => ({ intervalMinutes, window: "always" }),
  });
  return { minutes: () => window(n), hours: () => window(n * 60) };
}

const paymentReminder = every(4).hours().between("09:00", "18:00");
// every(4).between(...) is a compile error: UnitStep has no 'between'
```

## When to use

- An API is called from many places and the readability of call sites matters more than the size of the implementation.
- Requests have many optional parts that combine freely: search filters, query builders, test fixtures, HTTP clients, validation schemas.
- You are building an internal DSL for a domain with its own vocabulary, such as schedules, pricing rules, or routing.
- You want to share partial configurations (a base query, a default request) and extend them safely, which an immutable fluent object supports well.
- The steps have a natural order that types can enforce, so a progressive interface prevents invalid sequences at compile time.
- Test setup is noisy; a fluent [Test Data Builder](../test-data-builder/) makes each test state only what matters to it.

## When to not use

- The API has a few required parameters and no optional ones. A plain function call with named parameters is clearer.
- Methods have side effects that callers need to see. Hiding a database write in the middle of a chain is a debugging trap; keep commands separate from the fluent description.
- The chain would need branching, loops, or error handling mid-way. Fluent code reads well only when it is linear; if callers build chains with `if` statements around each step, an options object may be clearer.
- You cannot afford the design effort. A half-fluent API with generic names (`.set("x", 1).set("y", 2)`) gives you the costs of chaining without the readability.
- Mutation is required for performance and the object will be shared. A mutable fluent object that returns `this` invites aliasing bugs.
- The domain has no settled vocabulary yet. Fluent names lock in language that may change; wait until the terms are stable.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Call sites read like domain statements | More design and implementation effort than a plain API |
| Optional parts combine without long parameter lists | Each chaining method blurs [Command-Query Separation](../command-query-separation/) unless the object is immutable |
| Immutable chains allow safe sharing of partial configurations | Long chains are harder to debug and give less precise stack traces |
| Progressive types guide callers and block invalid sequences | Stage types multiply and can be hard for maintainers to follow |
| Editors' autocomplete becomes documentation | Methods named for reading can be awkward to call in isolation or from other languages |

The central tension is between readability for callers and simplicity for implementers. A fluent interface concentrates complexity inside the API, with careful naming, copied state, and sometimes a type per stage, so that every call site gets simpler. That is a good trade for an API used in hundreds of places and a bad one for an internal helper with three callers. Fowler's caution in his original note still applies: the effort goes into making the result read fluently, and if you are not willing to spend it, a conventional API is better.

## Implementation notes

- **Prefer immutable fluent objects.** Returning a new instance from every call removes aliasing bugs and makes the result of any partial chain a reusable value.
- **Separate description from execution.** Let the chain build a description and execute it in one terminal call, as `toSql()` does here, or as Java streams defer work until a terminal operation.
- **Validate early.** Check arguments in each step (`first(0)` throws immediately) so errors point at the bad call, not at the terminal method.
- **Format chains one call per line.** Formatters such as Prettier do this for long chains; it makes diffs and breakpoints work line by line.
- **Use stage types only where order is real.** Every stage interface is something a maintainer must understand. For freely ordered options, one fluent type is enough.
- **Subclassing fluent classes is awkward.** Inherited methods return the base type and lose subclass methods. TypeScript's polymorphic `this` type helps for mutable APIs; for immutable ones, prefer composition or a generic self type.
- **Keep the vocabulary consistent.** Pick one tense and style (`placedInLast`, `worthAtLeast`) and stick to it, as you would in any [intention-revealing interface](../intention-revealing-interface/).
- **Test by reading.** The best review of a fluent API is a set of realistic call sites; if they do not read well aloud, rename.

## Known uses

- jMock, the Java mocking library, is the example Fowler used when naming the pattern; its authors, Steve Freeman and Nat Pryce, wrote about evolving its embedded DSL.
- Java's Stream API (`list.stream().filter(...).map(...).collect(...)`) and .NET's LINQ method syntax are fluent pipelines with deferred execution.
- SQL builders such as jOOQ for Java, and Knex and Kysely for TypeScript, express queries as fluent chains.
- Assertion libraries such as Chai (`expect(total).to.be.above(0)`) and AssertJ use fluent chains to read like sentences.
- jQuery popularized fluent DOM manipulation in JavaScript (`$("#cart").addClass("open").fadeIn()`).
- Schema libraries such as Zod build validators fluently (`z.string().email().max(254)`).
- Java's `HttpRequest.Builder` is a fluent builder in the standard library.

## Related patterns

- [Builder](../builder/): often implemented fluently, but about constructing a complex object; a fluent interface need not build anything.
- [Test Data Builder](../test-data-builder/): a fluent builder specialized for readable test fixtures.
- [Query Object](../query-object/): the fluent order search above is a query object with a fluent surface.
- [Specification](../specification/): composable business rules that are often combined fluently (`isPaid().and(isLarge())`).
- [Immutable Object](../immutable-object/): the safest foundation for a fluent interface.
- [Typestate](../typestate/): the idea behind progressive interfaces, encoding valid sequences in types.
- [Command-Query Separation](../command-query-separation/): the principle mutable fluent interfaces bend, and immutable ones respect.
- [Message Chains](../message-chains/): the smell that looks similar but navigates through many objects' internals.

## References and further reading

- Martin Fowler, "FluentInterface", bliki, 2005. The note that named the pattern, coined with Eric Evans. <https://martinfowler.com/bliki/FluentInterface.html>
- Martin Fowler with Rebecca Parsons, *Domain-Specific Languages*, Addison-Wesley, 2010. Covers Method Chaining, Expression Builder, and related internal DSL techniques. <https://martinfowler.com/books/dsl.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Background on intention-revealing interfaces and side-effect-free functions.
- Steve Freeman and Nat Pryce, "Evolving an Embedded Domain-Specific Language in Java", in *Companion to OOPSLA 2006*, ACM, 2006. The design history of jMock's fluent API.
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 2, "Consider a builder when faced with many constructor parameters", shows a fluent builder.
- Java SE documentation, "Interface Stream". <https://docs.oracle.com/javase/8/docs/api/java/util/stream/Stream.html>
- Microsoft Learn, "Language Integrated Query (LINQ)". <https://learn.microsoft.com/en-us/dotnet/csharp/linq/>
- Wikipedia, "Fluent interface". <https://en.wikipedia.org/wiki/Fluent_interface>
