---
title: Free Monad
slug: free-monad
category: functional
kind: pattern
summary: Describe a program as a data structure of instructions, then run it later with whichever interpreter you choose.
aliases:
  - Free Structure
  - Operational Monad
tags:
  - effects
  - interpreters
  - domain-specific-languages
  - testability
related:
  - monad
  - interpreter
  - tagless-final
  - command
  - algebraic-data-type
  - functional-core-imperative-shell
  - trampoline
  - test-double
---

# Free Monad

## Summary

A free monad turns a sequence of effectful steps ("read the stock level, then reserve three units, then log the result") into plain data: a tree of instructions where each step carries a continuation for the next. Building that tree performs no effects. A separate interpreter walks the tree and decides what each instruction means, so the same business program can run against a real database, an in-memory test fixture, or a dry-run printer.

## Also known as

Free structure, operational monad. Some libraries name the encoding after its shape, such as "Freer" for the variant that needs no functor instance, or "program as data".

## Intent

Separate *what* a program does from *how* its effects are carried out, by representing the program as an inspectable value built from a small instruction set, and supplying one or more interpreters that give that instruction set its meaning.

## Problem

Picture the reservation logic in an order service. For each line on an order it checks how many units are on hand, reserves stock when there is enough, records a backorder when there is not, and writes an audit log line either way. The first version calls the inventory database client and the logger directly:

- Unit tests need a database, or a pile of mocks whose call order must match the implementation exactly.
- A product manager asks for a "what would happen" preview before committing a large wholesale order, and the only way to get one is to copy the logic into a second function that skips the writes.
- The operations team wants every inventory call wrapped with a timeout, a trace span, and a retry. That wrapping gets sprinkled through business code because the calls happen inline.

The deeper problem is that the business decision and the act of performing it are fused. Once the code has called `reserve()`, the reservation has happened. Nothing can look at the plan before it runs.

## Context and forces

- **Business rules should be testable without infrastructure.** You want to assert "a short line produces a backorder" without starting PostgreSQL.
- **The same logic needs several execution strategies.** Production, tests, previews, and batch replays all want the same steps with different effects.
- **Sequencing matters.** Later steps depend on earlier results (you cannot decide to reserve until you know the stock level), so a flat list of commands is not enough.
- **Cross-cutting concerns want one home.** Tracing, retries, and metrics are easier to add in one interpreter than at every call site.
- **Indirection costs something.** Every step now allocates an object and a closure, and stack traces point into the interpreter rather than the business code.
- **Your language shapes the cost.** Haskell and Scala have the type machinery to make the encoding generic; in TypeScript you write a little more by hand.

## Solution

Define the operations your domain needs as a closed set of instruction types, an [algebraic data type](https://en.wikipedia.org/wiki/Algebraic_data_type). Each instruction carries its inputs and a continuation: a function from the instruction's result to the rest of the program. Then define a program type with two cases:

- **Pure**: the program is finished and holds its result.
- **Step**: the program has one instruction to perform, whose continuation yields the remaining program.

On top of that, write `pure` and `flatMap`, which make the program type a [monad](../monad/), so steps can be chained and later steps can depend on earlier results. The monad is called "free" because it adds no meaning of its own: it is the most general monad you can build from the instruction set, in the sense of a [free object](https://en.wikipedia.org/wiki/Free_object) in algebra. All meaning comes from the interpreter.

The participants are:

- **Instruction set (algebra)**: the data type listing every operation, such as `GetStock`, `Reserve`, and `Log`.
- **Program**: the free monad over that instruction set, built from `pure`, `flatMap`, and one smart constructor per instruction.
- **Business programs**: ordinary functions that return programs, composed from the smart constructors.
- **Interpreters**: functions that walk a program and perform or simulate each instruction, producing a `Promise`, a test result, a log of planned actions, or anything else.

Free monads are the functional cousin of the [Command](../command/) and [Interpreter](../interpreter/) patterns: commands become data, and an interpreter evaluates a small language. What the free monad adds is sequencing with data dependency, so a command can decide the next command from the previous one's result.

## Structure

```mermaid
flowchart LR
    BP[Business program] -->|builds| P[Program value: tree of instructions]
    P --> I1[Production interpreter]
    P --> I2[Test interpreter]
    P --> I3[Dry-run interpreter]
    I1 --> DB[(Inventory database)]
    I1 --> LOG[Logger]
    I2 --> MEM[In-memory stock map]
    I3 --> PLAN[List of planned actions]
```

The business program never touches the database. It returns a value. Each interpreter pattern-matches on the current instruction, obtains a result in its own way (a network call, a map lookup, a canned answer), feeds that result to the continuation, and repeats until it reaches `Pure`. Because the interpreter is a loop rather than nested calls, it also keeps deep programs off the call stack, much like a [Trampoline](../trampoline/).

## Example

TypeScript has no higher-kinded types, so this example specializes the free monad to one instruction set instead of writing a generic `Free<F, A>`. That is how most TypeScript code bases use the idea in practice.

```typescript
// The instruction set. Each instruction holds its inputs and a continuation.
type InventoryOp<Next> =
  | { readonly kind: "getStock"; readonly sku: string; readonly next: (onHand: number) => Next }
  | {
      readonly kind: "reserve";
      readonly sku: string;
      readonly quantity: number;
      readonly next: (reservationId: string) => Next;
    }
  | { readonly kind: "log"; readonly message: string; readonly next: () => Next };

// The free monad over InventoryOp.
type Program<A> =
  | { readonly tag: "pure"; readonly value: A }
  | { readonly tag: "step"; readonly op: InventoryOp<Program<A>> };

function mapOp<A, B>(op: InventoryOp<A>, f: (a: A) => B): InventoryOp<B> {
  switch (op.kind) {
    case "getStock":
      return { kind: "getStock", sku: op.sku, next: (onHand) => f(op.next(onHand)) };
    case "reserve":
      return { kind: "reserve", sku: op.sku, quantity: op.quantity, next: (id) => f(op.next(id)) };
    case "log":
      return { kind: "log", message: op.message, next: () => f(op.next()) };
  }
}

const pure = <A>(value: A): Program<A> => ({ tag: "pure", value });

function flatMap<A, B>(program: Program<A>, f: (a: A) => Program<B>): Program<B> {
  return program.tag === "pure"
    ? f(program.value)
    : { tag: "step", op: mapOp(program.op, (rest) => flatMap(rest, f)) };
}

// Smart constructors: one per instruction.
const getStock = (sku: string): Program<number> =>
  ({ tag: "step", op: { kind: "getStock", sku, next: (onHand) => pure(onHand) } });
const reserve = (sku: string, quantity: number): Program<string> =>
  ({ tag: "step", op: { kind: "reserve", sku, quantity, next: (id) => pure(id) } });
const log = (message: string): Program<void> =>
  ({ tag: "step", op: { kind: "log", message, next: () => pure(undefined) } });
```

The business logic reads like ordinary sequential code, except that it returns a description instead of doing the work.

```typescript
interface OrderLine { sku: string; quantity: number }

type LineOutcome =
  | { status: "reserved"; sku: string; reservationId: string }
  | { status: "backordered"; sku: string; shortBy: number };

function reserveLine(line: OrderLine): Program<LineOutcome> {
  return flatMap(getStock(line.sku), (onHand) => {
    if (onHand < line.quantity) {
      const shortBy = line.quantity - onHand;
      return flatMap(log(`backorder ${line.sku}: short by ${shortBy}`), () =>
        pure<LineOutcome>({ status: "backordered", sku: line.sku, shortBy }),
      );
    }
    return flatMap(reserve(line.sku, line.quantity), (reservationId) =>
      flatMap(log(`reserved ${line.quantity} x ${line.sku} as ${reservationId}`), () =>
        pure<LineOutcome>({ status: "reserved", sku: line.sku, reservationId }),
      ),
    );
  });
}

function reserveOrder(lines: readonly OrderLine[]): Program<LineOutcome[]> {
  return lines.reduce<Program<LineOutcome[]>>(
    (acc, line) => flatMap(acc, (done) => flatMap(reserveLine(line), (outcome) => pure([...done, outcome]))),
    pure([]),
  );
}
```

Now the interpreters. The production one performs real I/O. The test one is a pure function over an in-memory map. Both are loops, so a long order does not grow the stack while running.

```typescript
interface InventoryClient {
  stockLevel(sku: string): Promise<number>;
  createReservation(sku: string, quantity: number): Promise<string>;
}

async function runWithClient<A>(
  program: Program<A>,
  client: InventoryClient,
  logger: (message: string) => void,
): Promise<A> {
  let current = program;
  while (current.tag === "step") {
    const op = current.op;
    switch (op.kind) {
      case "getStock":
        current = op.next(await client.stockLevel(op.sku));
        break;
      case "reserve":
        current = op.next(await client.createReservation(op.sku, op.quantity));
        break;
      case "log":
        logger(op.message);
        current = op.next();
        break;
    }
  }
  return current.value;
}

interface TestRun<A> { result: A; stock: Map<string, number>; logs: string[] }

function runInMemory<A>(program: Program<A>, initialStock: ReadonlyMap<string, number>): TestRun<A> {
  const stock = new Map(initialStock);
  const logs: string[] = [];
  let nextId = 1;
  let current = program;
  while (current.tag === "step") {
    const op = current.op;
    switch (op.kind) {
      case "getStock":
        current = op.next(stock.get(op.sku) ?? 0);
        break;
      case "reserve":
        stock.set(op.sku, (stock.get(op.sku) ?? 0) - op.quantity);
        current = op.next(`test-res-${nextId++}`);
        break;
      case "log":
        logs.push(op.message);
        current = op.next();
        break;
    }
  }
  return { result: current.value, stock, logs };
}

// Usage
const order: OrderLine[] = [
  { sku: "MUG-01", quantity: 2 },
  { sku: "TEE-XL", quantity: 5 },
];
const plan = reserveOrder(order); // nothing has happened yet

const preview = runInMemory(plan, new Map([["MUG-01", 10], ["TEE-XL", 3]]));
console.log(preview.result);
// [{ status: "reserved", ... }, { status: "backordered", sku: "TEE-XL", shortBy: 2 }]

declare const inventoryClient: InventoryClient;
const outcomes = await runWithClient(plan, inventoryClient, (m) => console.info(m));
```

The same `plan` value served as a preview and as the real run. The test interpreter doubles as the "what would happen" feature from the problem statement, given a snapshot of current stock.

## When to use

- You have a small, stable set of domain operations and several ways you need to run them: production, tests, simulation, replay, or a cost estimate.
- You want to inspect, log, optimize, or transform a program before it runs, for example batching several `getStock` calls into one query.
- You are building an embedded [domain-specific language](https://en.wikipedia.org/wiki/Domain-specific_language) for workflows, test scenarios, or migrations, and the steps depend on each other's results.
- Your team already works in Haskell, Scala, or PureScript, where libraries make the encoding cheap.
- You need to serialize a suspended workflow at a known step, which is far easier when the workflow is data.

## When to not use

- The code has one execution strategy and plain [dependency injection](https://en.wikipedia.org/wiki/Dependency_injection) of an interface already makes it testable. Passing a fake `InventoryClient` is simpler.
- Performance is tight. Every step allocates objects and closures, and the interpreter adds a dispatch per instruction.
- The instruction set changes often or must be combined with many others. Combining instruction sets needs coproducts and injection machinery (Swierstra's "data types à la carte"), which is heavy in TypeScript.
- Your team is unfamiliar with monadic code and the alternative, [Tagless Final](../tagless-final/) or a simple [Functional Core, Imperative Shell](../functional-core-imperative-shell/) split, would get the same testability with less ceremony.
- You need rich debugging. Stack traces through an interpreter loop say little about which business line produced an error.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Business logic is pure data, testable with no mocks and no I/O | Boilerplate: instruction types, functor mapping, smart constructors |
| One program, many interpreters (production, test, preview, audit) | Allocation and dispatch overhead on every step |
| Programs can be inspected and rewritten before they run | Programs built with `flatMap` are opaque past the next step, so static analysis is limited |
| Cross-cutting concerns live in one interpreter instead of every call site | Composing several instruction sets is awkward without language support |
| Interpreter loops are stack safe for long sequential programs | Debugging and stack traces point at the interpreter, not the business code |

The central tension is between flexibility and directness. A free monad gives you the maximum freedom to reinterpret a program, because the program is nothing but data. You pay for that freedom with indirection on every line. Spend it where you actually use more than one interpreter, or where inspecting the plan before execution is a real feature. If your only goal is unit testing, an injected interface or a [Test Double](../test-double/) is cheaper and most readers will understand it at a glance.

## Implementation notes

- **Keep the instruction set small and domain-shaped.** `Reserve` is better than `SqlQuery`; a generic instruction leaks infrastructure back into the business program.
- **Write interpreters as loops.** A recursive interpreter overflows the stack on long programs. The loop in the example processes one step at a time.
- **Left-nested `flatMap` is quadratic.** Folding a long list into `flatMap(flatMap(flatMap(...)))`, as `reserveOrder` does, re-walks earlier steps. For large inputs, use a "Freer" or codensity-style encoding that stores continuations in a queue, as described in Kiselyov and Ishii's "Freer Monads, More Extensible Effects".
- **Consider generator syntax.** Libraries such as Effect use `function*` and `yield*` to give monadic code a sequential look, which removes most of the nesting shown above.
- **Applicative parts can be analyzed.** If some steps are independent, an applicative (rather than monadic) structure lets an interpreter see them all at once and batch or parallelize them. See [Applicative Functor](../applicative-functor/).
- **Test the interpreter separately.** The business programs are tested with the in-memory interpreter; the production interpreter gets a small integration test against real infrastructure.

## Known uses

- The Haskell `free` package provides `Free`, `F` (Church-encoded), and related structures, and is widely used for embedded DSLs.
- Cats provides `Free` for Scala, with documentation that walks through a key-value store DSL.
- Scalaz introduced `Free` to the Scala ecosystem, and Rúnar Bjarnason's "Stackless Scala With Free Monads" used it for stack-safe trampolining on the Java virtual machine.
- Haskell effect libraries such as `freer-simple` and `polysemy` build on free and freer monad ideas to compose effects.

## Related patterns

- [Monad](../monad/): the free monad is the monad you get from an instruction set with no extra rules.
- [Tagless Final](../tagless-final/): the main alternative; it uses an interface of operations instead of a data structure, trading inspectability for less allocation and easier composition.
- [Interpreter](../interpreter/): the object-oriented ancestor; a free monad is an interpreter whose language supports sequencing with results.
- [Command](../command/): instructions in a free monad are commands with continuations attached.
- [Algebraic Data Type](../algebraic-data-type/): the instruction set is a sum type.
- [Functional Core, Imperative Shell](../functional-core-imperative-shell/): a lighter way to keep business logic pure; the interpreter is the shell.
- [Trampoline](../trampoline/): the interpreter loop is a trampoline that keeps deep programs off the stack.
- [Test Double](../test-double/): the simpler, object-oriented way to swap infrastructure in tests.

## References and further reading

- Wouter Swierstra, "Data types à la carte", *Journal of Functional Programming* 18(4), Cambridge University Press, 2008. The paper that showed how to build and combine free monads over composable instruction sets. <https://doi.org/10.1017/S0956796808006758>
- Gabriella Gonzalez, "Why free monads matter", Haskell for all, 2012. <https://haskellforall.com/2012/06/you-could-have-invented-free-monads>
- Gabriella Gonzalez, "Purify code using free monads", Haskell for all, 2012. <https://haskellforall.com/2012/07/purify-code-using-free-monads>
- Rúnar Óli Bjarnason, "Stackless Scala With Free Monads", 2012. Introduces the free monad as a trampoline for stack safety on the Java virtual machine.
- Oleg Kiselyov and Hiromi Ishii, "Freer Monads, More Extensible Effects", Haskell Symposium, ACM, 2015.
- Paul Chiusano and Rúnar Bjarnason, *Functional Programming in Scala*, Manning, 2014 (second edition with Michael Pilquist, 2023), chapter on external effects and I/O. <https://www.manning.com/books/functional-programming-in-scala-second-edition>
- Cats documentation, "Free Monad". <https://typelevel.org/cats/datatypes/freemonad.html>
- Edward Kmett, `free` package documentation, Hackage. <https://hackage.haskell.org/package/free>
- Wikipedia, "Monad (functional programming)". <https://en.wikipedia.org/wiki/Monad_(functional_programming)>
