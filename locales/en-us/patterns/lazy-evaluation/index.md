---
title: Lazy Evaluation
slug: lazy-evaluation
category: functional
kind: pattern
summary: Delay computing a value until something actually needs it, and compute it at most once, so you can describe large or infinite data and pay only for the part you use.
aliases:
  - Call-by-need
  - Deferred evaluation
  - Non-strict evaluation
tags:
  - performance
  - streams
  - generators
  - functional-programming
related:
  - memoization
  - iterator
  - lazy-initialization
  - lazy-load
  - function-composition
  - pipes-and-filters
  - replace-loop-with-pipeline
  - virtualized-list
---

# Lazy Evaluation

## Summary

[Lazy evaluation](https://en.wikipedia.org/wiki/Lazy_evaluation) postpones the evaluation of an expression until its value is demanded, and then caches the result so it is evaluated at most once. It lets you write a producer of data that is large, expensive, or even infinite, combine it with consumers that take only what they need, and have the program do only the work the consumer pulls. Haskell is lazy by default; in strict languages like TypeScript you get the same benefits with thunks, iterators, and generators.

## Also known as

Call-by-need, deferred evaluation, non-strict evaluation (strictly speaking, non-strictness is the semantics and laziness is one implementation of it).

## Intent

Separate *what* values a computation could produce from *how many* of them are needed, so that generation and selection can be written and reused independently, and work that is never needed is never done.

## Problem

Accounts receivable wants a "chase list": the first 20 overdue invoices for customers in good standing, ordered as the billing API returns them. The billing API is paginated, 200 invoices per page, and a large tenant has 400 pages.

The obvious code is eager. Fetch all pages into an array, filter for overdue, filter for good standing (which needs a customer lookup per invoice), then slice the first 20. On a large tenant that is 400 HTTP requests, 80,000 invoices in memory, and thousands of customer lookups, to produce a list that was complete after the second page.

So the team rewrites it as one loop: fetch a page, check each invoice, look up the customer, push to the result, break at 20, fetch the next page. It is fast now, but every concern is tangled together. Pagination, filtering, the customer check, and the limit all live in one 60-line function. When another report needs "the first 50 invoices over $10,000 from European customers", nothing can be reused, so someone copies the loop and edits it.

John Hughes described exactly this tension in "Why Functional Programming Matters": eager evaluation forces you to fuse producers and consumers for efficiency, which destroys modularity. Laziness lets you keep them separate *and* efficient.

## Context and forces

- **Modularity wants small, composable stages.** "All invoices", "only overdue", "only good customers", and "first 20" are separate ideas.
- **Efficiency wants early termination.** Stop fetching as soon as the consumer has enough.
- **Some data is unbounded.** Event streams, retries with growing delays, and ID sequences have no natural end.
- **Some values are expensive and often unused.** A detailed audit diff, a large report section, or a configuration object that only one code path needs.
- **Time and order of effects matter.** In a language with side effects, deferring evaluation also defers when the effects happen, which can surprise you.
- **Memory can go either way.** Laziness avoids building big intermediate collections, but unevaluated thunks can also pile up and leak.

## Solution

Represent a not-yet-computed value as a *[thunk](https://en.wikipedia.org/wiki/Thunk)*: a zero-argument function plus a slot for the result. Forcing the thunk the first time runs the function and stores the result; forcing it again returns the stored result. That is call-by-need, and it is [Memoization](../memoization/) of a single value.

Represent a lazy sequence as something you pull from one element at a time. In TypeScript, the natural tools are [generators](https://en.wikipedia.org/wiki/Generator_(computer_programming)) and the iterator protocol: a generator function runs only until its next `yield`, then suspends until the consumer asks for more. Async generators do the same for sources that need `await`, such as paginated APIs.

Build pipelines from small lazy stages (`map`, `filter`, `take`), each of which pulls from the one before it. The consumer at the end drives the whole chain; when it stops pulling, every stage stops.

The participants are:

- **Thunk**: a deferred, memoized value.
- **Producer**: a generator that can yield an arbitrarily long, possibly infinite, sequence.
- **Lazy transformers**: stages that take an iterable and return an iterable without consuming it eagerly.
- **Consumer**: the code that pulls values (`for...of`, `for await...of`, spread) and decides when to stop.

## Structure

```mermaid
sequenceDiagram
    participant C as Consumer (take 20)
    participant F as filter(goodStanding)
    participant O as filter(overdue)
    participant P as invoicePages
    participant API as Billing API
    C->>F: next()
    F->>O: next()
    O->>P: next()
    P->>API: GET page 1 (only when buffer is empty)
    API-->>P: 200 invoices
    P-->>O: invoice
    O-->>F: overdue invoice
    F-->>C: invoice for good customer
    Note over C,P: repeats until the consumer has 20, then return() closes every stage
```

Demand flows from right to left: the consumer asks, each stage asks the stage before it, and only the producer touches the API. Data flows back one element at a time. When the consumer stops, `return()` propagates back up the chain so the producer can release resources.

## Example

A memoized thunk for single deferred values:

```typescript
class Lazy<T> {
  private state: { forced: false; thunk: () => T } | { forced: true; value: T };

  constructor(thunk: () => T) {
    this.state = { forced: false, thunk };
  }

  get value(): T {
    if (!this.state.forced) {
      this.state = { forced: true, value: this.state.thunk() };
    }
    return this.state.value;
  }

  map<U>(f: (t: T) => U): Lazy<U> {
    return new Lazy(() => f(this.value));
  }
}
```

Reusable lazy stages for async sequences:

```typescript
async function* filterAsync<T>(source: AsyncIterable<T>, keep: (t: T) => boolean | Promise<boolean>): AsyncGenerator<T> {
  for await (const item of source) {
    if (await keep(item)) yield item;
  }
}

async function* takeAsync<T>(source: AsyncIterable<T>, count: number): AsyncGenerator<T> {
  if (count <= 0) return;
  let taken = 0;
  for await (const item of source) {
    yield item;
    if (++taken >= count) return; // leaving the loop calls source.return()
  }
}

async function toArray<T>(source: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const item of source) out.push(item);
  return out;
}
```

The producer knows only about pagination. It fetches a page when, and only when, the consumer has used up the previous one:

```typescript
interface Invoice { id: string; customerId: string; amountCents: number; dueDate: string; paid: boolean }
interface Page { items: Invoice[]; nextCursor: string | null }

interface BillingApi {
  listInvoices(cursor: string | null): Promise<Page>;
  customerStanding(customerId: string): Promise<"good" | "collections" | "closed">;
}

async function* allInvoices(api: BillingApi): AsyncGenerator<Invoice> {
  let cursor: string | null = null;
  let pages = 0;
  try {
    do {
      const page: Page = await api.listInvoices(cursor);
      pages++;
      yield* page.items;
      cursor = page.nextCursor;
    } while (cursor !== null);
  } finally {
    console.info(`invoice scan stopped after ${pages} page(s)`);
  }
}
```

Composition reads as the requirement, and each stage is reusable:

```typescript
const isOverdue = (today: string) => (inv: Invoice) => !inv.paid && inv.dueDate < today;

function chaseList(api: BillingApi, today: string, limit = 20): Promise<Invoice[]> {
  const standing = new Map<string, Lazy<Promise<boolean>>>();
  const inGoodStanding = (inv: Invoice): Promise<boolean> => {
    let lazy = standing.get(inv.customerId);
    if (!lazy) {
      lazy = new Lazy(() => api.customerStanding(inv.customerId).then((s) => s === "good"));
      standing.set(inv.customerId, lazy);
    }
    return lazy.value; // looked up once per customer, and only for overdue invoices
  };

  return toArray(takeAsync(filterAsync(filterAsync(allInvoices(api), isOverdue(today)), inGoodStanding), limit));
}

// A different report reuses the same producer with different stages.
async function firstLargeOverdue(api: BillingApi, today: string): Promise<Invoice | undefined> {
  for await (const inv of filterAsync(allInvoices(api), (i) => isOverdue(today)(i) && i.amountCents > 1_000_000)) {
    return inv;
  }
  return undefined;
}
```

For the large tenant, `chaseList` typically logs "stopped after 2 page(s)". Nothing in `allInvoices` knows about the limit, and nothing in `takeAsync` knows about pagination: the laziness of the generators is what lets them cooperate.

## When to use

- A consumer needs only a prefix of a potentially large result: first N matches, "does any item satisfy X", search until found.
- The source is paginated, streamed, or infinite (cursor-based APIs, message streams, ID or date sequences, retry schedules).
- You want to compose a pipeline of small, reusable transformations without materializing intermediate arrays.
- A value is expensive and needed on only some code paths, such as a detailed diff included only when a log level is enabled.
- You are writing Haskell, or using lazy structures in other languages (Scala's `LazyList`, Java streams, C# LINQ, Python generators), and want to use them idiomatically.

## When to not use

- You need every element anyway and the collection fits comfortably in memory. Eager arrays are simpler to debug and often faster.
- Evaluation has side effects whose timing matters (writes, charges, notifications). Deferring them makes the order of effects depend on who pulls when.
- The lazy sequence would be consumed more than once. Generators are single-use; a second pass silently sees nothing, and re-creating the source repeats the work.
- Errors must surface at a known point. With laziness, a failure in page 37 appears wherever the consumer happens to be when it pulls that far.
- Long-running lazy structures would retain big chains of unevaluated thunks or references to large inputs (a [space leak](https://en.wikipedia.org/wiki/Space_leak)).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Producers and consumers stay separate and reusable, yet only needed work is done. | Harder to predict when (and whether) code runs. |
| Works with unbounded and very large sources. | Space leaks from accumulated thunks or retained references. |
| Avoids intermediate collections in pipelines. | Debugging is harder: stack traces show the consumer, not the producer's logic. |
| Expensive values cost nothing when unused. | Single-use iterators surprise people who iterate twice. |
| Early termination closes resources via `return()`. | Per-element overhead of generators can exceed a tight eager loop. |

The central tension is modularity and efficiency on one side, predictability on the other. Hughes argued that laziness is one of the two kinds of "glue" (with higher-order functions) that make functional programs modular. The price is that evaluation order is no longer the order you read the code. In a pure language that is mostly harmless; in TypeScript, keep side effects at the edges of lazy pipelines and make the consumer the only place that decides how much to pull.

## Implementation notes

- **Strict by default, lazy on purpose.** In TypeScript, laziness is opt-in. Use generators for sequences and a `Lazy` thunk for single values. Do not fake it with getters that recompute every time; that is call-by-name, not call-by-need.
- **Clean up in `finally`.** When a consumer breaks out of `for...of` or `for await...of`, the runtime calls `return()` on the iterator, which runs the producer's `finally` block. Close cursors, connections, and file handles there.
- **Do not forget backpressure.** A pull-based async generator has natural backpressure: it fetches only when asked. Converting it to an event emitter or pre-fetching loses that unless you add a bounded buffer.
- **Memoize, but deliberately.** Thunks remember their value forever. Cache per request (as `chaseList` does with its `standing` map), not globally, unless the data truly never changes.
- **Iterator helpers.** Recent JavaScript runtimes ship `Iterator.prototype.map`, `filter`, `take`, and `drop` for synchronous iterators, which make hand-written stages unnecessary in many cases. Check your target runtime before relying on them.
- **Testing.** Use a fake producer that counts how many items or pages were pulled, and assert that the consumer stopped early.

## Known uses

- Haskell evaluates lazily by default, and its standard list functions are designed around that.
- Python generators and `itertools`, C# LINQ with `IEnumerable`, Java streams, Scala's `LazyList`, and Kotlin sequences all provide lazy, pull-based pipelines.
- JavaScript generators and async generators implement lazy sequences in the language, and Node.js readable streams can be consumed lazily with `for await...of`.
- Database cursors and ORM query builders defer execution until results are iterated.
- The Nix expression language is lazy, so evaluating one package from a large package set evaluates only the definitions that package depends on.

## Related patterns

- [Memoization](../memoization/): call-by-need memoizes one deferred value; memoization caches a function across many inputs.
- [Iterator](../iterator/): the object-oriented protocol that lazy sequences are built on.
- [Lazy Initialization](../lazy-initialization/): defers creating one object until first use; it is lazy evaluation applied to a field or singleton.
- [Lazy Load](../lazy-load/): defers loading related data from a database until accessed, an enterprise-application form of the same idea.
- [Pipes and Filters](../pipes-and-filters/): the architectural cousin; lazy stages are in-process filters with pull-based flow.
- [Replace Loop with Pipeline](../replace-loop-with-pipeline/): the refactoring that turns a hand-fused loop into composable stages, which laziness keeps efficient.
- [Function Composition](../function-composition/): lazy pipelines are compositions of sequence transformers.
- [Virtualized List](../virtualized-list/): renders only the visible rows of a long list, laziness applied to UI.

## References and further reading

- John Hughes, "Why Functional Programming Matters", *The Computer Journal* 32(2), 1989. <https://www.cse.chalmers.se/~rjmh/Papers/whyfp.html>
- Peter Henderson and James H. Morris Jr., "A Lazy Evaluator", *Proceedings of the 3rd ACM Symposium on Principles of Programming Languages* (POPL), 1976.
- Daniel P. Friedman and David S. Wise, "CONS Should Not Evaluate Its Arguments", in *Automata, Languages and Programming* (ICALP), Edinburgh University Press, 1976.
- Harold Abelson and Gerald Jay Sussman with Julie Sussman, *Structure and Interpretation of Computer Programs*, 2nd edition, MIT Press, 1996. Section 3.5, "Streams".
- Chris Okasaki, *Purely Functional Data Structures*, Cambridge University Press, 1998. Lazy evaluation as a tool for amortized efficiency.
- John Launchbury, "A Natural Semantics for Lazy Evaluation", *Proceedings of the 20th ACM Symposium on Principles of Programming Languages* (POPL), 1993.
- MDN Web Docs, "function*". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/function*>
- Wikipedia, "Lazy evaluation". <https://en.wikipedia.org/wiki/Lazy_evaluation>
