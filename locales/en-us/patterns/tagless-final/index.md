---
title: Tagless Final
slug: tagless-final
category: functional
kind: pattern
summary: Write business logic against an abstract interface of operations whose result type is a parameter, so each interpreter chooses what running the program means.
aliases:
  - Finally Tagless
  - Final Encoding
  - Typed Final Interpreter
tags:
  - effects
  - interpreters
  - domain-specific-languages
  - type-classes
related:
  - free-monad
  - interpreter
  - monad
  - dependency-injection
  - functional-core-imperative-shell
  - strategy
  - test-double
---

# Tagless Final

## Summary

Tagless final describes a set of domain operations as an interface (an "algebra") whose return types are wrapped in an abstract type constructor, and writes business logic as functions that are generic in that constructor. Each concrete interpreter fixes the constructor: one makes every operation a `Promise`, another makes it a pure state transition for tests, another makes it a string for pretty-printing. The program is never turned into a data structure; it is a function waiting for an interpreter.

## Also known as

Finally tagless, final encoding, typed final interpreter. In Scala and Haskell application code it is often called "the tagless final style" or simply "MTL style", after the Haskell `mtl` library whose type classes follow the same shape.

## Intent

Let one piece of business logic run under several interpretations, with each interpretation checked by the type system, without building an intermediate data structure and without committing the logic to any particular effect type.

## Problem

Take the same order-reservation logic used in [Free Monad](../free-monad/): look up stock, reserve when there is enough, record a backorder otherwise, and log the outcome. You want it to run in production against an inventory service that returns promises, and in tests as a fast, deterministic, pure computation with no event loop. You also want a "describe" mode that prints what the code would do for an audit trail.

With a plain injected interface, every operation returns `Promise<T>`, so the test version still has to be asynchronous and the describe version has to fake promises. With a free monad, you can interpret the program any way you like, but you build and walk a tree of instruction objects for every call, write a mapping function for each instruction, and struggle when you want to mix the inventory operations with, say, a payments instruction set.

You want the flexibility of interpretation with less machinery.

## Context and forces

- **The effect type should be a choice, not a given.** Production wants promises, tests want synchronous pure values, analysis wants something else entirely.
- **Type safety across interpreters.** Every interpreter should be forced by the compiler to implement every operation with the right types.
- **Composition of capabilities.** A function that needs inventory and payments should say so in its signature, and nothing more.
- **Performance.** Allocating a data structure for every step, as a free monad does, is overhead you would rather avoid.
- **Language support varies.** Tagless final relies on abstracting over a type constructor (`F<_>`). Haskell and Scala support that directly. TypeScript needs an encoding.
- **Readability.** Highly generic signatures scare newcomers. Too much abstraction can bury a simple workflow.

## Solution

Instead of a data type of instructions (the "initial" encoding used by a free monad), declare an interface of operations: the "final" encoding. Parameterize it by a type constructor `F`, so that an operation returning a number has type `F<number>`. Business logic takes the algebra, plus a [monad](../monad/) instance for `F` to sequence steps, and returns `F<Result>`. It never learns what `F` is.

The name comes from Carette, Kiselyov, and Shan, who used the technique to write typed interpreters for embedded languages without the run-time "tags" that distinguish cases in a data structure. The interface methods are the constructors of the language; implementing the interface is writing an interpreter.

The participants are:

- **Algebra**: an interface such as `Inventory<F>` with one method per domain operation, each returning `F<T>`.
- **Sequencing capability**: a `Monad<F>` (`of` and `flatMap`) so programs can chain dependent steps.
- **Program**: a function generic in `F` that uses only the algebra and the monad.
- **Interpreters**: concrete implementations of the algebra and the monad for a chosen `F`, such as `Promise`, a pure state function, or a constant string.

Compared with [Dependency Injection](../dependency-injection/) of a plain interface, the difference is that the *return type* is abstract too, so interpreters are free to pick a completely different notion of computation. Compared with the [Strategy](../strategy/) pattern, the "strategy" here is a whole language of operations, chosen once at the edge of the program.

## Structure

```mermaid
classDiagram
    class Inventory~F~ {
        <<interface>>
        stockLevel(sku) F~number~
        reserve(sku, qty) F~string~
        log(message) F~void~
    }
    class Monad~F~ {
        <<interface>>
        of(a) F~A~
        flatMap(fa, f) F~B~
    }
    class reserveLine~F~ {
        <<function>>
    }
    class PromiseInterpreter
    class StateInterpreter
    reserveLine ..> Inventory : uses
    reserveLine ..> Monad : uses
    PromiseInterpreter ..|> Inventory : F = Promise
    StateInterpreter ..|> Inventory : F = State
```

The program depends on two interfaces and nothing else. At the edge of the application you pick an interpreter, which fixes `F`, and call the program with it. The result is an `F<Result>` in that interpreter's world: a promise you await in production, or a function you apply to an initial state in tests.

## Example

TypeScript cannot write `F<_>` directly, so this example uses a small, well-known encoding of higher-kinded types: an interface with a `type` field that refers to `this["A"]`. Libraries such as Effect use the same trick.

```typescript
// Minimal higher-kinded type encoding.
interface HKT { readonly A: unknown; readonly type: unknown }
type Kind<F extends HKT, A> = (F & { readonly A: A })["type"];

interface Monad<F extends HKT> {
  of<A>(value: A): Kind<F, A>;
  flatMap<A, B>(fa: Kind<F, A>, f: (a: A) => Kind<F, B>): Kind<F, B>;
}

// The algebra: domain operations with an abstract result type.
interface Inventory<F extends HKT> {
  stockLevel(sku: string): Kind<F, number>;
  reserve(sku: string, quantity: number): Kind<F, string>;
  log(message: string): Kind<F, void>;
}
```

The business program is generic in `F`. It cannot await, cannot touch a database, and cannot cheat: the only things it can do are the operations it was given.

```typescript
interface OrderLine { sku: string; quantity: number }

type LineOutcome =
  | { status: "reserved"; sku: string; reservationId: string }
  | { status: "backordered"; sku: string; shortBy: number };

function reserveLine<F extends HKT>(M: Monad<F>, inv: Inventory<F>, line: OrderLine): Kind<F, LineOutcome> {
  return M.flatMap(inv.stockLevel(line.sku), (onHand) => {
    if (onHand < line.quantity) {
      const outcome: LineOutcome = { status: "backordered", sku: line.sku, shortBy: line.quantity - onHand };
      return M.flatMap(inv.log(`backorder ${line.sku}: short by ${outcome.shortBy}`), () => M.of(outcome));
    }
    return M.flatMap(inv.reserve(line.sku, line.quantity), (reservationId) => {
      const outcome: LineOutcome = { status: "reserved", sku: line.sku, reservationId };
      return M.flatMap(inv.log(`reserved ${line.quantity} x ${line.sku}`), () => M.of(outcome));
    });
  });
}

function reserveOrder<F extends HKT>(M: Monad<F>, inv: Inventory<F>, lines: readonly OrderLine[]): Kind<F, LineOutcome[]> {
  return lines.reduce<Kind<F, LineOutcome[]>>(
    (acc, line) => M.flatMap(acc, (done) => M.flatMap(reserveLine(M, inv, line), (o) => M.of([...done, o]))),
    M.of([]),
  );
}
```

The production interpreter picks `Promise` as `F`:

```typescript
interface PromiseK extends HKT { readonly type: Promise<this["A"]> }

const promiseMonad: Monad<PromiseK> = {
  of: (value) => Promise.resolve(value),
  flatMap: (fa, f) => fa.then(f),
};

interface InventoryClient {
  stockLevel(sku: string): Promise<number>;
  createReservation(sku: string, quantity: number): Promise<string>;
}

const liveInventory = (client: InventoryClient): Inventory<PromiseK> => ({
  stockLevel: (sku) => client.stockLevel(sku),
  reserve: (sku, quantity) => client.createReservation(sku, quantity),
  log: async (message) => console.info(message),
});
```

The test interpreter picks a pure state transition as `F`: a function from the current warehouse state to a result and a new state. No promises, no mocks, no clock.

```typescript
interface Warehouse { readonly stock: ReadonlyMap<string, number>; readonly logs: readonly string[]; readonly nextId: number }

interface StateK extends HKT { readonly type: (w: Warehouse) => readonly [this["A"], Warehouse] }

const stateMonad: Monad<StateK> = {
  of: (value) => (w) => [value, w],
  flatMap: (fa, f) => (w) => {
    const [a, w2] = fa(w);
    return f(a)(w2);
  },
};

const testInventory: Inventory<StateK> = {
  stockLevel: (sku) => (w) => [w.stock.get(sku) ?? 0, w],
  reserve: (sku, quantity) => (w) => {
    const stock = new Map(w.stock).set(sku, (w.stock.get(sku) ?? 0) - quantity);
    return [`res-${w.nextId}`, { ...w, stock, nextId: w.nextId + 1 }];
  },
  log: (message) => (w) => [undefined, { ...w, logs: [...w.logs, message] }],
};

// Usage: the same program, two interpreters.
const order: OrderLine[] = [
  { sku: "MUG-01", quantity: 2 },
  { sku: "TEE-XL", quantity: 5 },
];

const [outcomes, after] = reserveOrder(stateMonad, testInventory, order)({
  stock: new Map([["MUG-01", 10], ["TEE-XL", 3]]),
  logs: [],
  nextId: 1,
});
console.log(outcomes, after.stock.get("MUG-01")); // reserved + backordered, 8 left

declare const client: InventoryClient;
const live = await reserveOrder(promiseMonad, liveInventory(client), order);
```

Notice that the test run is an ordinary synchronous function call. Property-based tests can run it thousands of times per second.

## When to use

- You need the same business logic to run under genuinely different notions of computation: asynchronous I/O, pure state for tests, tracing, cost estimation, or code generation.
- You work in Scala or Haskell, where type classes and higher-kinded types make the style idiomatic and well supported by libraries such as Cats Effect and `mtl`.
- You want function signatures to declare capabilities precisely: a function that takes `Inventory<F>` and `Payments<F>` cannot send email.
- You are writing an embedded [domain-specific language](https://en.wikipedia.org/wiki/Domain-specific_language) with several typed interpretations, such as evaluate, pretty-print, and optimize, which is the original setting from Carette, Kiselyov, and Shan.
- You tried a [Free Monad](../free-monad/) and the per-step allocation or the difficulty of combining instruction sets became a problem.

## When to not use

- Every interpreter you need returns the same effect type, usually `Promise`. A plain interface plus [Dependency Injection](../dependency-injection/) gives you the same swapability with far simpler types.
- You need to inspect or transform the whole program before running it, for example to batch or reorder calls. A free or applicative structure exposes the program as data; tagless final does not.
- Your team writes mainly TypeScript, Java, or Go and has no appetite for higher-kinded type encodings. The cognitive cost is real and the error messages are poor.
- The domain logic is small enough that a [Functional Core, Imperative Shell](../functional-core-imperative-shell/) split already keeps it pure.
- You find yourself writing generic code in `F` that is only ever used with one `F`. That is abstraction with no customer.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No intermediate data structure, so less allocation than a free monad | Programs are functions, so they cannot be inspected or optimized as data |
| Interpreters are checked by the compiler to cover every operation | Heavy generic signatures; hard for newcomers and for languages without higher-kinded types |
| Capabilities compose by adding parameters or type-class constraints | Laws (what `reserve` must guarantee) live in documentation and tests, not types |
| Test interpreters can be pure and synchronous | Easy to over-abstract code that only ever runs one way |
| Adding a new interpreter needs no change to programs | Adding a new operation touches every interpreter (the [expression problem](https://en.wikipedia.org/wiki/Expression_problem) in the other direction) |

The central tension is between abstraction and plainness. Abstracting the effect type buys you interpreters that would be impossible with a fixed `Promise`, but every reader pays for that abstraction on every signature. In Scala and Haskell, where the community and tooling expect it, the price is low. In TypeScript the encoding works, as the example shows, but most teams get most of the benefit from an injected interface returning promises plus a pure core. Choose tagless final when you will genuinely run the logic under more than one effect type.

## Implementation notes

- **Keep algebras small and cohesive.** Split `Inventory`, `Payments`, and `Notifications` rather than one `AppAlgebra`. Programs then declare only what they use.
- **Write down the laws.** "Reserving more than is on hand is allowed and goes negative" or "reserve is idempotent per order" are contracts every interpreter must honor. Encode them as shared tests that run against each interpreter.
- **Avoid leaking the interpreter.** Once a program calls `.then` on its result, it is no longer generic. Code review should catch `F`-specific calls in generic code.
- **Mind stack safety.** The state interpreter above nests closures; very long sequences may overflow the stack. A [Trampoline](../trampoline/) inside `flatMap` fixes that.
- **Prefer `Applicative` where steps are independent.** Requiring only an [Applicative Functor](../applicative-functor/) lets interpreters run independent steps in parallel.
- **In Scala 3 and Haskell, use type-class constraints** (`F[_]: Monad: Inventory`) instead of passing instances by hand.

## Known uses

- Haskell's `mtl` library defines classes such as `MonadState` and `MonadReader` used in the same final style, and much Haskell application code is written against them.
- Cats and Cats Effect in Scala encourage writing services as `trait Service[F[_]]` with interpreters for `IO` and test effects; the Typelevel ecosystem (http4s, Doobie, FS2) is built that way.
- Oleg Kiselyov's tagless-final course and code collection show interpreters for typed embedded languages, including partial evaluators and compilers.

## Related patterns

- [Free Monad](../free-monad/): the initial encoding of the same idea; programs are data, interpretation happens later, and programs can be inspected.
- [Interpreter](../interpreter/): the object-oriented version; tagless final replaces the syntax tree with an interface of constructors.
- [Monad](../monad/): the sequencing capability that tagless final programs require of `F`.
- [Dependency Injection](../dependency-injection/): the simpler technique when the effect type is fixed.
- [Strategy](../strategy/): swapping an algorithm behind an interface; tagless final swaps a whole language.
- [Functional Core, Imperative Shell](../functional-core-imperative-shell/): an architectural alternative for keeping logic pure without abstracting the effect type.
- [Test Double](../test-double/): the conventional way to replace collaborators; a pure test interpreter is a fully lawful double.

## References and further reading

- Jacques Carette, Oleg Kiselyov, and Chung-chieh Shan, "Finally tagless, partially evaluated: Tagless staged interpreters for simpler typed languages", *Journal of Functional Programming* 19(5), Cambridge University Press, 2009. <https://doi.org/10.1017/S0956796809007205>
- Oleg Kiselyov, "Typed Tagless Final Interpreters", lecture notes, in *Generic and Indexed Programming*, Lecture Notes in Computer Science 7470, Springer, 2012. <https://okmij.org/ftp/tagless-final/course/lecture.pdf>
- Oleg Kiselyov, "Tagless-Final Style", collected papers and code. <https://okmij.org/ftp/tagless-final/>
- Paul Chiusano and Rúnar Bjarnason, *Functional Programming in Scala*, Manning, 2014 (second edition with Michael Pilquist, 2023). <https://www.manning.com/books/functional-programming-in-scala-second-edition>
- `mtl` package documentation, Hackage. <https://hackage.haskell.org/package/mtl>
- Typelevel, Cats Effect documentation. <https://typelevel.org/cats-effect/>
- Wikipedia, "Expression problem". <https://en.wikipedia.org/wiki/Expression_problem>
- Wikipedia, "Type class". <https://en.wikipedia.org/wiki/Type_class>
