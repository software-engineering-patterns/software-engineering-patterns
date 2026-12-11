---
title: Continuation-Passing Style
slug: continuation-passing-style
category: functional
kind: pattern
summary: Write functions that never return a result directly, but instead receive an extra function, the continuation, and call it with the result, making control flow an explicit value.
aliases:
  - CPS
tags:
  - control-flow
  - recursion
  - asynchrony
  - compilers
related:
  - trampoline
  - callback-hell
  - future-and-promise
  - higher-order-function
  - closure
  - monad
  - railway-oriented-programming
---

# Continuation-Passing Style

## Summary

In [continuation-passing style](https://en.wikipedia.org/wiki/Continuation-passing_style) (CPS), a function does not return its result to its caller. It takes an extra argument, the *continuation*, which is a function representing "the rest of the computation", and it finishes by calling that continuation with the result. Because "what happens next" becomes an ordinary value, you can call it later (asynchrony), call one of several (early exit and error handling), call it from a loop instead of the stack (deep recursion), or not call it at all (cancellation).

## Also known as

CPS. The style written directly against an API is often just called "callbacks"; Node.js's `(err, result) => ...` convention is CPS with a single continuation that carries both outcomes.

## Intent

Make control flow explicit and first-class, so that returning, failing, suspending, and resuming are things your code does by calling functions rather than things the runtime does implicitly with the [call stack](https://en.wikipedia.org/wiki/Call_stack).

## Problem

A manufacturing company prices its products by rolling up a bill of materials (BOM). A finished bicycle contains a frame and two wheels; a wheel contains a rim, a hub, and 32 spokes; a hub contains bearings; and so on. The cost of an assembly is its own labor cost plus the quantity-weighted cost of every component.

The obvious recursive function, `cost(part) = part.labor + sum(cost(child) * quantity)`, is correct and clear. It runs fine for bicycles. Then the company imports BOMs from a supplier's product lifecycle management system, where configurable products are modeled as long chains of single-component "variant" wrappers. Some chains are tens of thousands of levels deep. The rollup crashes with `RangeError: Maximum call stack size exceeded`. The algorithm is linear, the data fits in memory, and the program still dies, because the language keeps one stack frame per pending addition and the stack is small.

A second problem lives in the same service. Before a price is published, it passes through an approval step: a margin check that may approve, reject, or escalate to a human. The first version returned a status object and every caller wrote an `if` ladder over the status, sometimes forgetting the escalation case.

Both problems come from leaving "what happens next" implicit. The stack holds it in the first case; the caller's `if` ladder reconstructs it in the second.

## Context and forces

- **The call stack is limited.** JavaScript engines give you thousands to tens of thousands of frames, not millions, and do not reliably eliminate [tail calls](https://en.wikipedia.org/wiki/Tail_call).
- **Recursive code is the clearest form** for tree-shaped data. Rewriting it as a manual loop with an explicit stack is error-prone.
- **Some operations have several outcomes** (approve, reject, escalate) that each lead to different next steps.
- **Some results arrive later.** I/O completes after the current call has returned.
- **Readability matters.** Hand-written CPS nests deeply and can become [Callback Hell](../callback-hell/).
- **Compilers need a simple, explicit intermediate form** where every intermediate value is named and every jump is explicit.

## Solution

Give each function an extra parameter `k` of type `(result) => R` and, instead of `return x`, write `return k(x)`. A function that calls another passes a new continuation that says what to do with the inner result. Every call is now a tail call, because nothing is left to do after it: the rest of the work lives in the continuation.

Several useful techniques build on that one move:

- **Multiple continuations.** Pass one continuation per outcome, for example `onApproved`, `onRejected`, and `onEscalated`. The callee chooses which to call; the caller cannot forget a case because it must supply all of them.
- **Asynchronous continuations.** Call `k` later, from an I/O completion. This is how callback-based APIs work.
- **Stack-safe recursion.** Combine CPS with a [Trampoline](../trampoline/): instead of calling the next step directly, return a description of it, and let a loop run the steps. The pending work lives in continuation closures on the heap, not in stack frames.
- **Compilation.** Translate source programs into CPS so that evaluation order, intermediate values, and control transfers (exceptions, generators, [call/cc](https://en.wikipedia.org/wiki/Call-with-current-continuation)) are all explicit.

The participants are:

- **CPS function**: takes its normal arguments plus one or more continuations.
- **Continuation**: a function that receives a result and carries on the computation.
- **Initial continuation**: the identity-like function supplied at the top level that turns the CPS world back into a plain value.
- **Driver** (optional): a trampoline loop or event loop that invokes continuations.

## Structure

```mermaid
flowchart TD
    A["rollUp(bike, k0)"] --> B["rollUp(frame, k1)"]
    B -->|"k1(frameCost)"| C["rollUp(wheel, k2)"]
    C -->|"k2(wheelCost)"| D["k0(labor + frame + 2 x wheel)"]
    D --> E[[trampoline loop returns the value]]
```

Each call hands its child a continuation (`k1`, `k2`) that knows how to resume once the child's cost is known. No call waits on the stack for another to return; instead, the chain of continuations, held as closures on the heap, records the pending work. The trampoline repeatedly runs "the next step" until a final value appears.

## Example

The direct-style rollup, which is correct but not stack-safe:

```typescript
interface BomLine { readonly part: Part; readonly quantity: number }
interface Part { readonly sku: string; readonly laborCents: number; readonly components: readonly BomLine[] }

function rollUpDirect(part: Part): number {
  let total = part.laborCents;
  for (const line of part.components) total += rollUpDirect(line.part) * line.quantity;
  return total;
}
```

The CPS version, driven by a trampoline. Each step returns either a final value or a thunk for the next step:

```typescript
type Step<T> = { readonly done: true; readonly value: T } | { readonly done: false; readonly next: () => Step<T> };
type Cont<A, T> = (a: A) => Step<T>;

const done = <T>(value: T): Step<T> => ({ done: true, value });
const more = <T>(next: () => Step<T>): Step<T> => ({ done: false, next });

function runTrampoline<T>(step: Step<T>): T {
  while (!step.done) step = step.next();
  return step.value;
}

function rollUpK<T>(part: Part, k: Cont<number, T>): Step<T> {
  return sumLinesK(part.components, 0, 0, (componentsCents) => k(part.laborCents + componentsCents));
}

function sumLinesK<T>(lines: readonly BomLine[], index: number, acc: number, k: Cont<number, T>): Step<T> {
  const line = lines[index];
  if (line === undefined) return more(() => k(acc));
  return more(() =>
    rollUpK(line.part, (partCents) => sumLinesK(lines, index + 1, acc + partCents * line.quantity, k)),
  );
}

const rollUpCost = (root: Part): number => runTrampoline(rollUpK(root, (cents) => done(cents)));

// A supplier BOM: 100,000 levels of variant wrappers around a bearing.
let deep: Part = { sku: "BRG-6001", laborCents: 120, components: [] };
for (let i = 0; i < 100_000; i++) {
  deep = { sku: `VAR-${i}`, laborCents: 0, components: [{ part: deep, quantity: 1 }] };
}

console.log(rollUpCost(deep)); // 120
try {
  rollUpDirect(deep);
} catch (e) {
  console.log((e as Error).name); // "RangeError": stack overflow in direct style
}
```

The approval workflow with one continuation per outcome. The type forces every caller to say what happens in each case:

```typescript
interface PriceProposal { sku: string; costCents: number; priceCents: number; proposedBy: string }

interface ApprovalHandlers<R> {
  approved: (p: PriceProposal) => R;
  rejected: (p: PriceProposal, reason: string) => R;
  escalated: (p: PriceProposal, approverRole: "pricing-manager" | "finance-director") => R;
}

function reviewPrice<R>(p: PriceProposal, k: ApprovalHandlers<R>): R {
  if (p.priceCents <= p.costCents) return k.rejected(p, "price at or below cost");
  const margin = (p.priceCents - p.costCents) / p.priceCents;
  if (margin < 0.1) return k.escalated(p, "finance-director");
  if (margin < 0.25) return k.escalated(p, "pricing-manager");
  return k.approved(p);
}

// One caller publishes; another only explains. Neither re-inspects a status object.
const publish = (p: PriceProposal) =>
  reviewPrice(p, {
    approved: (ok) => `published ${ok.sku} at ${ok.priceCents}`,
    rejected: (bad, reason) => `rejected ${bad.sku}: ${reason}`,
    escalated: (pending, role) => `queued ${pending.sku} for ${role}`,
  });

console.log(publish({ sku: "BIKE-ROAD-56", costCents: 61_000, priceCents: 89_900, proposedBy: "dana" }));
```

The rollup still reads as recursion, but the call stack never grows past a few frames: the trampoline loop calls `next`, which returns immediately with the following step. The memory that the stack would have used is now a chain of closures on the heap, which is far larger.

## When to use

- Deep or unbounded recursion over trees, graphs, or long chains in a language without guaranteed tail-call elimination, combined with a trampoline.
- An operation has several distinct outcomes and you want each caller to handle all of them explicitly.
- You are writing a compiler, interpreter, or code generator; CPS is a standard intermediate representation, and an interpreter in CPS can implement exceptions, generators, and early exit simply.
- You need to capture "the rest of the computation" as a value, for backtracking search, coroutines, or resumable workflows.
- You are adapting to or wrapping a callback-based API and want to understand its control flow precisely.

## When to not use

- Ordinary asynchronous application code in TypeScript. Use promises and `async`/`await`, which the compiler and runtime turn into continuations for you, with better error propagation and stack traces. See [Future and Promise](../future-and-promise/).
- Shallow recursion that never approaches the stack limit. Direct style is clearer.
- Two-outcome success and failure flows where a [Result Type](../result-type/) with [Railway-Oriented Programming](../railway-oriented-programming/) is easier to compose and test.
- Code maintained by a team unfamiliar with the style. Hand-written CPS is easy to get subtly wrong (calling a continuation twice, or never) and hard to review.
- Hot paths where allocating a closure per step would dominate the cost. Rewrite as an explicit loop with a manual stack.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Control flow (return, failure, suspension) becomes a first-class value. | Code nests and inverts; readers must follow continuations instead of reading top to bottom. |
| Every call is a tail call, so a trampoline makes deep recursion stack-safe. | Allocates a closure per step; slower than direct recursion or a loop. |
| Multiple continuations force callers to handle every outcome. | Easy to call a continuation twice or forget to call it, with no compiler help. |
| Natural fit for asynchronous APIs and event loops. | Error handling and stack traces are worse than with promises or exceptions. |
| Standard compiler intermediate form that makes evaluation order explicit. | Unidiomatic in most modern application code. |

The central tension is power against legibility. CPS can express any control flow you like, which is why compilers love it and why it underlies promises, generators, and `async` functions. That same generality, written by hand, produces code that is hard to read and easy to break. Use CPS where its power solves a concrete problem (stack depth, multi-way outcomes, interpreters) and let the language generate it everywhere else.

## Implementation notes

- **Typing continuations.** Make the final answer type a generic parameter (`T` above) so the same CPS function works with any initial continuation.
- **Trampolines must bounce.** Every path must return a `Step` promptly. If a continuation calls another CPS function directly and that function calls the next continuation directly, the stack grows again. Wrap the recursive calls in `more`.
- **Call exactly once.** For non-backtracking code, each continuation should be called exactly once on every path. Add tests that count calls; a double call in an approval workflow can publish twice.
- **Async CPS.** Node.js-style callbacks take `(error, result)` as a single continuation. Wrap them once with `util.promisify` or a `new Promise` and leave CPS at the boundary.
- **Relationship to monads.** CPS functions with a fixed answer type form the continuation monad. Promises are, roughly, continuations that are stored and called at most once.
- **Compilers.** Appel's *Compiling with Continuations* describes how the Standard ML of New Jersey compiler uses CPS as its intermediate language, and Kennedy's "Compiling with Continuations, Continued" revisits the trade-offs against alternatives such as A-normal form and [static single-assignment form](https://en.wikipedia.org/wiki/Static_single-assignment_form).

## Known uses

- Standard ML of New Jersey compiles through a CPS intermediate representation, as described by Appel.
- Scheme exposes continuations directly through `call-with-current-continuation`, and many Scheme implementations use CPS internally.
- Node.js core APIs historically used error-first callbacks, a CPS convention, before promise-based variants were added.
- Compilers that implement `async`/`await` and generators (for example, TypeScript downleveling to older JavaScript targets) transform functions into state machines that resume through continuations.

## Related patterns

- [Trampoline](../trampoline/): the driver loop that turns CPS into stack-safe iteration.
- [Callback Hell](../callback-hell/): the anti-pattern of deeply nested hand-written continuations in application code.
- [Future and Promise](../future-and-promise/): a value that stores continuations for later and is the usual replacement for asynchronous CPS.
- [Higher-Order Function](../higher-order-function/): CPS functions are higher-order by construction.
- [Closure](../closure/): continuations capture the pending work, and the variables it needs, as closures.
- [Monad](../monad/): the continuation monad packages CPS composition behind `bind`.
- [Railway-Oriented Programming](../railway-oriented-programming/): a two-outcome flow expressed with return values instead of two continuations.

## References and further reading

- Andrew W. Appel, *Compiling with Continuations*, Cambridge University Press, 1992.
- Gerald Jay Sussman and Guy L. Steele Jr., "Scheme: An Interpreter for Extended Lambda Calculus", MIT AI Memo 349, 1975. Introduced the term "continuation-passing style".
- John C. Reynolds, "The Discoveries of Continuations", *Lisp and Symbolic Computation* 6, 1993.
- Gordon D. Plotkin, "Call-by-name, call-by-value and the lambda-calculus", *Theoretical Computer Science* 1(2), 1975.
- Daniel P. Friedman and Mitchell Wand, *Essentials of Programming Languages*, 3rd edition, MIT Press, 2008. Chapters on continuation-passing interpreters and the CPS transformation.
- Andrew Kennedy, "Compiling with Continuations, Continued", *Proceedings of the 12th ACM SIGPLAN International Conference on Functional Programming* (ICFP), 2007.
- Node.js documentation, "JavaScript Asynchronous Programming and Callbacks". <https://nodejs.org/en/learn/asynchronous-work/javascript-asynchronous-programming-and-callbacks>
- Wikipedia, "Continuation-passing style". <https://en.wikipedia.org/wiki/Continuation-passing_style>
- Wikipedia, "Continuation". <https://en.wikipedia.org/wiki/Continuation>
