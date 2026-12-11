---
title: Function Composition
slug: function-composition
category: functional
kind: pattern
summary: Build a new function by feeding the output of one function into the input of the next, so small steps combine into a pipeline.
aliases:
  - Compose
  - Pipe
  - Function pipeline
tags:
  - functional-programming
  - pipelines
  - modularity
  - reuse
related:
  - pure-function
  - higher-order-function
  - point-free-style
  - pipes-and-filters
  - railway-oriented-programming
  - decorator
  - replace-loop-with-pipeline
  - monoid
---

# Function Composition

## Summary

Function composition combines two functions into a third: apply the first, then pass its result to the second. Repeat that and you get a pipeline in which each step is a small, separately testable function and the whole is defined by listing the steps in order. In TypeScript you compose with a `pipe` or `flow` helper, or by writing nested calls, and the type checker confirms that each step's output fits the next step's input.

## Also known as

Compose, pipe, flow, function pipeline. Mathematicians write the composition of `f` and `g` as `g ∘ f`. Libraries differ on direction: `compose(g, f)` applies right to left, as in mathematics, while `pipe(f, g)` and `flow(f, g)` apply left to right, in reading order.

## Intent

Express a complex transformation as an ordered sequence of simple ones, so that each step can be named, tested, reused, and reordered independently, and the overall transformation is visible at a glance.

## Problem

A wholesale business accepts bulk orders as CSV uploads from retailers. Each row has to be parsed, trimmed and normalized (uppercase SKUs, quantities as integers), checked against basic rules, enriched with catalog prices, and converted to the shape the order service expects. The first version did it in one function:

```typescript
function importRow(raw: string): OrderLineInput {
  const cols = raw.split(",");
  const sku = cols[0].trim().toUpperCase();
  const qty = parseInt(cols[1], 10);
  if (!sku || Number.isNaN(qty) || qty <= 0) throw new Error("bad row");
  const price = catalog[sku];
  if (price === undefined) throw new Error("unknown SKU");
  return { sku, quantity: qty, unitPriceCents: price, requestedBy: cols[2]?.trim() ?? "" };
}
```

Then the requirements grew. One retailer sends semicolons instead of commas. Another sends SKUs with spaces. Quantities over 500 need a manual-approval flag. The same normalization is needed for orders entered in the web form, which skips the CSV parsing step. Each change goes into the middle of a function that does five jobs, and reusing "normalize, then validate, then price" for the web form means copying lines out of it. There is no way to test the normalization without also writing CSV.

The steps were always separate ideas. The code simply had no way to say "this, then this, then this" other than writing them one after another in a single body.

## Context and forces

- **Transformations decompose naturally into steps.** Parse, normalize, validate, enrich, and format are separate concerns with separate reasons to change.
- **Steps get reused in different combinations.** The web form and the CSV import share most steps but not all.
- **Reading order matters.** A pipeline read top to bottom is easier to follow than nested calls read inside out.
- **Types must line up.** Each step's output must be a valid input to the next, and you want the compiler to check that, not a runtime error.
- **Not every step is a simple value-to-value function.** Some can fail, some are asynchronous, and some need configuration.
- **Over-decomposition hurts.** Twelve one-line functions with clever names can be harder to read than six honest lines.

## Solution

Write each step as a function with one input and one output. Then combine them with a composition helper that returns a new function:

- `compose(g, f)` returns `(x) => g(f(x))`.
- `pipe(f, g, h)` returns `(x) => h(g(f(x)))`, listing steps in the order they run.

Composition works best with [pure functions](../pure-function/): if every step is pure, the composed function is pure, and its behavior is the sum of its parts. It is also [associative](https://en.wikipedia.org/wiki/Associative_property): `pipe(pipe(f, g), h)` behaves the same as `pipe(f, pipe(g, h))`. That means you can group steps into named sub-pipelines (`normalize`, `validate`) without changing behavior, which is what makes composition a design tool and not just syntax. Functions from a type to itself, under composition and with the identity function as the neutral element, form a [Monoid](../monoid/), the algebraic name for "combinable, with a neutral element".

The participants are:

- **Steps**: unary functions, each doing one transformation.
- **Composition operator**: `pipe`, `flow`, or `compose`, a [Higher-Order Function](../higher-order-function/) that takes functions and returns their combination.
- **Composed function**: the new function, which you name and call like any other.
- **Adapters**: small functions that reshape outputs or fix extra arguments (often through [Partial Application](../partial-application/) or [Currying](../currying/)) so that steps fit together.

Composition differs from [Pipes and Filters](../pipes-and-filters/), the architectural pattern, in scale and mechanism: Pipes and Filters connects independent components, often processes, through streams or queues, while function composition happens inside one process through ordinary function calls. The idea is the same; the cost and failure modes are very different.

## Structure

```mermaid
flowchart LR
    In["raw CSV line"] --> P[parseCsvLine]
    P --> N[normalize]
    N --> V[validate]
    V --> E["enrichWith(catalog)"]
    E --> Out["Result&lt;OrderLineInput&gt;"]
    subgraph importRow ["importRow = pipe(parseCsvLine, normalize, validate, enrichWith(catalog))"]
        P
        N
        V
        E
    end
```

Data flows left to right through four steps. The box is the composed function: callers see one function, `importRow`, from a raw line to a result. The web form reuses `normalize`, `validate`, and `enrichWith(catalog)` in a second pipeline that starts from form fields instead of CSV.

## Example

First, a typed `pipe` helper. TypeScript cannot express "any number of functions whose types chain" in one signature, so libraries use overloads. Five steps is enough for this example; real libraries go further.

```typescript
export function pipe<A, B>(ab: (a: A) => B): (a: A) => B;
export function pipe<A, B, C>(ab: (a: A) => B, bc: (b: B) => C): (a: A) => C;
export function pipe<A, B, C, D>(ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D): (a: A) => D;
export function pipe<A, B, C, D, E>(
  ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E,
): (a: A) => E;
export function pipe<A, B, C, D, E, F>(
  ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E, ef: (e: E) => F,
): (a: A) => F;
export function pipe(...fns: Array<(x: any) => unknown>): (x: unknown) => unknown {
  return (x) => fns.reduce((acc, fn) => fn(acc), x);
}
```

Some steps can fail. Rather than throwing, each step returns a `Result`, and a small helper `andThen` lifts a fallible step so it skips work once an earlier step has failed. This is the idea behind [Railway-Oriented Programming](../railway-oriented-programming/).

```typescript
type Result<T> = { ok: true; value: T } | { ok: false; error: string };
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = <T = never>(error: string): Result<T> => ({ ok: false, error });

const andThen =
  <A, B>(step: (a: A) => Result<B>) =>
  (input: Result<A>): Result<B> =>
    input.ok ? step(input.value) : input;

interface RawLine { sku: string; quantity: string; requestedBy: string }
interface NormalizedLine { sku: string; quantity: number; requestedBy: string }
interface OrderLineInput extends NormalizedLine { unitPriceCents: number; needsApproval: boolean }

const parseCsvLine = (line: string): Result<RawLine> => {
  const cols = line.split(/[,;]/).map((c) => c.trim());
  return cols.length < 2 ? fail(`expected at least 2 columns, got ${cols.length}`)
    : ok({ sku: cols[0], quantity: cols[1], requestedBy: cols[2] ?? "" });
};

const normalize = (raw: RawLine): NormalizedLine => ({
  sku: raw.sku.replace(/\s+/g, "").toUpperCase(),
  quantity: Number(raw.quantity),
  requestedBy: raw.requestedBy.trim(),
});

const validate = (line: NormalizedLine): Result<NormalizedLine> =>
  !/^[A-Z0-9-]{3,20}$/.test(line.sku) ? fail(`invalid SKU "${line.sku}"`)
    : !Number.isInteger(line.quantity) || line.quantity <= 0 ? fail(`invalid quantity for ${line.sku}`)
    : ok(line);

const enrichWith =
  (catalog: ReadonlyMap<string, number>) =>
  (line: NormalizedLine): Result<OrderLineInput> => {
    const unitPriceCents = catalog.get(line.sku);
    return unitPriceCents === undefined
      ? fail(`unknown SKU ${line.sku}`)
      : ok({ ...line, unitPriceCents, needsApproval: line.quantity > 500 });
  };

const map =
  <A, B>(fn: (a: A) => B) =>
  (input: Result<A>): Result<B> =>
    input.ok ? ok(fn(input.value)) : input;
```

Now each pipeline is a definition, not a procedure. The CSV import and the web form share the middle, and the compiler checks every joint:

```typescript
const catalog = new Map<string, number>([["TEA-OOLONG", 1_250], ["MUG-STONE", 1_800]]);

const checkAndPrice = pipe(validate, andThen(enrichWith(catalog)));

const importCsvLine = pipe(parseCsvLine, map(normalize), andThen(checkAndPrice));

const importFormLine = pipe(normalize, checkAndPrice);

console.log(importCsvLine("tea-oolong; 12; Dana"));
// { ok: true, value: { sku: "TEA-OOLONG", quantity: 12, requestedBy: "Dana", unitPriceCents: 1250, needsApproval: false } }
console.log(importCsvLine("MUG STONE,600"));
// { ok: false, error: "unknown SKU MUGSTONE" }
console.log(importFormLine({ sku: "mug-stone", quantity: "2.5", requestedBy: "Lee" }));
// { ok: false, error: "invalid quantity for MUG-STONE" }
```

If you forget `map(normalize)` in the CSV pipeline, `pipe` fails to type-check, because the next step expects a `Result<NormalizedLine>` and `parseCsvLine` produces a `Result<RawLine>`. The second output also shows why separate steps help: the "MUG STONE" bug (should spaces become hyphens rather than vanish?) is a question about `normalize` alone, and its test needs no CSV and no catalog.

## When to use

- A transformation is naturally a sequence of steps: parsing, normalizing, validating, enriching, formatting, serializing.
- The same steps appear in several flows in different combinations.
- You want each step testable as a small [Pure Function](../pure-function/) and the overall flow readable as a list.
- Data processing over collections, where a chain of `map`, `filter`, and `reduce` replaces a loop with tangled accumulators (see [Replace Loop with Pipeline](../replace-loop-with-pipeline/)).
- Wrapping functions with cross-cutting behavior: `pipe` over wrapper functions applies several [Decorator](../decorator/)-style layers in a clear order.

## When to not use

- The steps share a lot of intermediate state. If step four needs outputs from steps one, two, and three, threading a growing tuple or object through a pipeline is clumsier than a function with local variables.
- The flow branches heavily on intermediate results. A pipeline is a line; a decision tree is better written as code with `if` statements.
- Composition would require many adapter functions just to make shapes fit. When adapters outnumber steps, the abstraction is fighting you.
- The team is unfamiliar with the style and the pipeline adds nothing over three sequential `const` declarations, which are also composition and need no helper.
- Point-free chains so terse that nobody can tell what flows between steps. See [Point-Free Style](../point-free-style/) for where that line is.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Each step is small, named, and testable alone | Indirection: the flow is in a list, the logic is elsewhere |
| Pipelines are easy to read, reorder, and reuse | Type inference struggles with generic steps; you may need annotations |
| Associativity lets you group steps into named sub-pipelines freely | Debugging is harder: no local variables to inspect between steps |
| The compiler checks every connection between steps | Errors and async steps need extra machinery (`Result`, async pipe) |
| Encourages pure, single-purpose functions | Overloaded `pipe` signatures cap the number of steps per call |

The central tension is between declarative clarity and operational transparency. A pipeline tells you what happens in what order, which is excellent for understanding and changing the design. It hides intermediate values, which is inconvenient when you are debugging at 2 a.m. Keep both: name your intermediate pipelines so the stack trace means something, add a `tap` step (a function that logs its input and returns it unchanged) when you need to see inside, and fall back to plain `const` statements when a flow has more decisions than steps.

## Implementation notes

- **Prefer left-to-right.** `pipe` and `flow` read in execution order, which most teams find easier than mathematical `compose`.
- **Keep steps unary.** Composition works on one-argument functions. Use [Partial Application](../partial-application/) or a factory like `enrichWith(catalog)` to fix configuration ahead of time.
- **Async composition.** For steps that return promises, write an async pipe that awaits each step, or use a library such as Effect or fp-ts that models effects explicitly. Mixing sync and async steps in a sync `pipe` silently passes promises along.
- **Error handling.** Either let exceptions propagate (simple, but every step can throw) or use `Result` and helpers like `andThen` and `map` so failures are values. Do not mix both within one pipeline.
- **Watch the pipeline operator.** The TC39 pipeline operator proposal (`|>`) would make composition syntax rather than library code. It is not part of the language yet, so do not rely on it without a transpiler.
- **Debug with `tap`.** `const tap = <T>(fn: (x: T) => void) => (x: T): T => { fn(x); return x; };` lets you log between steps without breaking the chain.

## Known uses

- Unix shell pipelines, where `|` composes programs that read standard input and write standard output, the oldest widely used composition in software.
- Ramda's `pipe` and `compose`, Lodash's `flow` and `flowRight`, and fp-ts's `pipe` and `flow`.
- Redux's `compose` utility, used to combine store enhancers and middleware.
- Haskell's `.` operator and F#'s `>>` and `|>` operators, which make composition part of everyday syntax.
- RxJS's `pipe` method, which composes operators over observable streams.

## Related patterns

- [Pure Function](../pure-function/): composition is safest and most predictable when every step is pure.
- [Higher-Order Function](../higher-order-function/): `pipe` and `compose` are higher-order functions.
- [Point-Free Style](../point-free-style/): defining functions purely as compositions, without naming their arguments.
- [Pipes and Filters](../pipes-and-filters/): the architectural counterpart, composing independent components through streams.
- [Railway-Oriented Programming](../railway-oriented-programming/): composing steps that can fail by routing errors around the remaining steps.
- [Decorator](../decorator/): composing wrappers is the functional way to stack decorators.
- [Replace Loop with Pipeline](../replace-loop-with-pipeline/): the refactoring that turns loops into composed collection operations.
- [Monoid](../monoid/): the algebra that explains why grouping composed steps does not change behavior.

## References and further reading

- Wikipedia, "Function composition (computer science)". <https://en.wikipedia.org/wiki/Function_composition_(computer_science)>
- Wikipedia, "Function composition" (the mathematical operation). <https://en.wikipedia.org/wiki/Function_composition>
- John Hughes, "Why Functional Programming Matters", *The Computer Journal* 32(2), 1989. <https://doi.org/10.1093/comjnl/32.2.98>
- Brian Lonsdorf, *Professor Frisby's Mostly Adequate Guide to Functional Programming*, chapter 5, "Coding by Composing". <https://github.com/MostlyAdequate/mostly-adequate-guide>
- Scott Wlaschin, "Function composition", F# for Fun and Profit. <https://fsharpforfunandprofit.com/posts/function-composition/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. Builds a whole order-taking workflow by composing typed steps. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Martin Fowler, "Replace Loop with Pipeline", Refactoring catalog. <https://refactoring.com/catalog/replaceLoopWithPipeline.html>
- TC39, "Pipe Operator (|>) for JavaScript" proposal. <https://github.com/tc39/proposal-pipeline-operator>
- Kyle Simpson, *Functional-Light JavaScript*, 2017, chapter 4, "Composing Functions". <https://github.com/getify/Functional-Light-JS>
