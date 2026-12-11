---
title: Trampoline
slug: trampoline
category: functional
kind: pattern
summary: Make deep or mutual recursion stack-safe by having each step return a description of the next call, which a small loop then runs, instead of calling it directly.
aliases:
  - Trampolined Style
  - Stack-Safe Recursion
tags:
  - recursion
  - stack-safety
  - tail-calls
  - interpreters
related:
  - continuation-passing-style
  - lazy-evaluation
  - free-monad
  - fold
  - monad
  - finite-state-machine
  - closure
  - interpreter
---

# Trampoline

## Summary

A trampoline turns recursion into iteration without rewriting your algorithm as a loop. Instead of calling the next step, a function returns a small value saying "call this next" (a thunk) or "here is the answer". A driver loop keeps bouncing: it calls the thunk, looks at what comes back, and repeats until it gets an answer. The [call stack](https://en.wikipedia.org/wiki/Call_stack) never grows beyond a couple of frames, so recursion depth is limited by memory, not by the stack.

## Also known as

Trampolined Style, Stack-Safe Recursion. The driver is sometimes called the run loop or the bounce loop.

## Intent

Let a program written in recursive style run to any depth in a language or runtime that does not eliminate [tail calls](https://en.wikipedia.org/wiki/Tail_call), by replacing direct calls with returned descriptions of calls and executing them in a loop.

## Problem

A payments company imports bank statement files. Each record is a line of comma-separated values, and some fields are quoted so they can contain commas and escaped quotes. The parser is written as a small [finite-state machine](https://en.wikipedia.org/wiki/Finite-state_machine) where each state is a function: `inField` handles plain characters, `inQuoted` handles characters inside quotes, `afterQuote` decides whether a quote ended the field or was escaped. Each state reads one character and calls the next state with the next index. The code is short, mirrors the specification, and the tests pass.

Then a bank sends a statement where one memo field contains a 400 KB base64 attachment. Each character is one nested call, and the parser dies with `RangeError: Maximum call stack size exceeded`. The import job crashes, the whole batch is retried, and it crashes again.

The functions are tail-recursive: each state's last act is to call the next state. In a language with proper tail calls, those calls would reuse the current frame. The ECMAScript 2015 specification does require proper tail calls in strict mode, but in practice only Safari's JavaScriptCore implements them; V8 (Node.js, Chrome) and SpiderMonkey (Firefox) do not. The JVM, Python, and Go also do not eliminate tail calls in general.

You could rewrite the parser as one big `while` loop with a `state` variable and a `switch`. That works, but the mutual recursion that made the code read like the specification is gone. The same problem shows up with non-tail recursion: folding a deeply nested tree, evaluating a long chain of rule references, or walking a linked list built by a data import that went wrong.

## Context and forces

- **Recursion is the natural expression.** State machines, tree walks, and interpreters read best as functions calling functions.
- **The stack is small and fixed.** A typical JavaScript engine allows somewhere in the order of ten thousand frames, and the exact limit varies with engine, platform, and frame size.
- **Input size is not under your control.** Real data is occasionally much bigger or deeper than test data.
- **Tail-call elimination is not portable.** You cannot rely on the runtime to do it for you.
- **Performance matters, but not at any price.** Allocating a thunk per step is slower than a hand-written loop, yet far cheaper than a crash.
- **Code must stay testable and readable.** A mechanical transformation is better than a clever rewrite that nobody can review.

## Solution

Change the return type of each recursive function. Instead of returning `A`, it returns a `Trampoline<A>`, which is either `done(value)` or `more(() => nextStep)`. Wherever the function used to make a tail call `f(x)`, it now returns `more(() => f(x))`: the call is described, not made. A separate `run` function holds a loop that unwraps `more` steps until it reaches `done`.

Each bounce returns to `run` before the next step starts, so the stack depth stays constant. The cost is one small object and one closure per step.

For recursion that is not in tail position (for example, "fold the children, then add my own value"), the simple form is not enough, because the work after the recursive call still has to be remembered. The general trampoline adds a `flatMap` case that means "run this, then feed the result to that". The run loop keeps the pending continuations on an explicit heap-allocated stack instead of the call stack. This general form is a [Monad](../monad/), and Rúnar Bjarnason showed in "Stackless Scala With Free Monads" that it is a [Free Monad](../free-monad/) over thunks.

The participants are:

- **Step functions**: the recursive functions, rewritten to return `Trampoline<A>`.
- **Trampoline values**: `done`, `more` (a suspended thunk), and optionally `flatMap` (sequencing).
- **Run loop**: the driver that bounces until done, and, in the general form, manages a stack of continuations.

## Structure

```mermaid
sequenceDiagram
    participant Caller
    participant Run as run loop
    participant Step as step function
    Caller->>Run: run(inField(line, 0))
    loop until done
        Run->>Step: call thunk
        Step-->>Run: more(next thunk)
    end
    Step-->>Run: done(fields)
    Run-->>Caller: fields
```

The caller hands an initial trampoline to `run`. Each iteration calls the current thunk, which does one step of real work and returns either the next thunk or the final value. Control always comes back to the loop, so the stack never deepens, however many steps there are.

## Example

The simple form handles tail calls, including mutual recursion. Here is the CSV field scanner from the problem:

```typescript
type Bounce<A> = { readonly tag: "done"; readonly value: A } | { readonly tag: "more"; readonly next: () => Bounce<A> };

const done = <A>(value: A): Bounce<A> => ({ tag: "done", value });
const more = <A>(next: () => Bounce<A>): Bounce<A> => ({ tag: "more", next });

function bounce<A>(start: Bounce<A>): A {
  let current = start;
  while (current.tag === "more") current = current.next();
  return current.value;
}

interface ScanState { line: string; i: number; field: string; fields: string[] }

const emit = (s: ScanState): string[] => [...s.fields, s.field];

function inField(s: ScanState): Bounce<string[]> {
  if (s.i >= s.line.length) return done(emit(s));
  const ch = s.line[s.i];
  if (ch === ",") return more(() => inField({ ...s, i: s.i + 1, field: "", fields: emit(s) }));
  if (ch === '"' && s.field === "") return more(() => inQuoted({ ...s, i: s.i + 1 }));
  return more(() => inField({ ...s, i: s.i + 1, field: s.field + ch }));
}

function inQuoted(s: ScanState): Bounce<string[]> {
  if (s.i >= s.line.length) throw new SyntaxError("Unterminated quoted field");
  const ch = s.line[s.i];
  if (ch === '"') return more(() => afterQuote({ ...s, i: s.i + 1 }));
  return more(() => inQuoted({ ...s, i: s.i + 1, field: s.field + ch }));
}

function afterQuote(s: ScanState): Bounce<string[]> {
  if (s.i < s.line.length && s.line[s.i] === '"') {
    return more(() => inQuoted({ ...s, i: s.i + 1, field: s.field + '"' })); // escaped quote
  }
  return more(() => inField(s));
}

export const parseCsvLine = (line: string): string[] => bounce(inField({ line, i: 0, field: "", fields: [] }));

const memo = "x".repeat(400_000);
const record = parseCsvLine(`2026-03-04,ACME Ltd,"Invoice ""Q1"", paid",${memo}`);
console.log(record.length, record[2]); // 4 Invoice "Q1", paid
```

The state functions read exactly as before; only `return f(s)` became `return more(() => f(s))`. The 400,000-character line now parses with a stack depth of two. (A production scanner would avoid copying `fields` on every comma, but the point here is stack safety.)

Non-tail recursion needs the general form. Consider an org chart whose cost must be rolled up, where a migration bug produced a reporting chain 100,000 managers deep:

```typescript
type Trampoline<A> =
  | { readonly tag: "done"; readonly value: A }
  | { readonly tag: "suspend"; readonly thunk: () => Trampoline<A> }
  | { readonly tag: "flatMap"; readonly source: Trampoline<unknown>; readonly f: (x: unknown) => Trampoline<A> };

const pure = <A>(value: A): Trampoline<A> => ({ tag: "done", value });
const suspend = <A>(thunk: () => Trampoline<A>): Trampoline<A> => ({ tag: "suspend", thunk });
const flatMap = <A, B>(source: Trampoline<A>, f: (a: A) => Trampoline<B>): Trampoline<B> =>
  ({ tag: "flatMap", source, f: f as (x: unknown) => Trampoline<B> });
const map = <A, B>(t: Trampoline<A>, f: (a: A) => B): Trampoline<B> => flatMap(t, (a) => pure(f(a)));

function run<A>(program: Trampoline<A>): A {
  let current: Trampoline<unknown> = program;
  const continuations: Array<(x: unknown) => Trampoline<unknown>> = [];
  for (;;) {
    if (current.tag === "suspend") {
      current = current.thunk();
    } else if (current.tag === "flatMap") {
      continuations.push(current.f);
      current = current.source;
    } else {
      const k = continuations.pop();
      if (!k) return current.value as A;
      current = k(current.value);
    }
  }
}

interface Employee { id: string; salaryCents: number; reports: readonly Employee[] }

// Reads like the naive recursive version, but never grows the call stack.
function totalCostCents(e: Employee): Trampoline<number> {
  return suspend(() =>
    e.reports.reduce<Trampoline<number>>(
      (soFar, report) => flatMap(soFar, (acc) => map(totalCostCents(report), (c) => acc + c)),
      pure(e.salaryCents),
    ),
  );
}

let chain: Employee = { id: "e-0", salaryCents: 100_000, reports: [] };
for (let n = 1; n < 100_000; n++) chain = { id: `e-${n}`, salaryCents: 100_000, reports: [chain] };

console.log(run(totalCostCents(chain))); // 10000000000
```

The naive version, `e.salaryCents + sum(e.reports.map(totalCostCents))`, overflows long before 100,000 levels. The trampolined version uses heap memory proportional to the depth and a constant amount of stack.

## When to use

- Recursion depth depends on input you do not control: user files, imported data, deeply nested JSON, long event chains.
- You have mutually recursive functions, such as the states of a state machine or the rules of a recursive descent parser, and want to keep that structure.
- You are writing an interpreter, evaluator, or effect system whose programs can run for an unbounded number of steps.
- Your runtime does not eliminate tail calls (Node.js, browsers other than Safari, the JVM, Python).
- You are porting code from a language with tail-call elimination (Scheme, Haskell, OCaml) and want to keep its shape.

## When to not use

- The recursion is simple tail recursion over one function. A `while` loop is shorter, faster, and clearer than a trampoline.
- Depth is bounded and small by construction, such as a balanced tree of known size or a configuration file with a fixed nesting limit.
- The code is on a hot path where allocating a closure per step is measurable. Hand-convert to a loop with an explicit stack.
- Your language guarantees tail-call elimination (Scheme, and many functional language implementations) or offers a checked annotation (Kotlin's `tailrec`, Scala's `@tailrec`). Use the native facility.
- The work is asynchronous anyway. Each `await` already returns to the event loop, so a chain of awaits does not grow the synchronous stack in the same way, though it can still grow memory.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Recursion depth limited by heap, not stack | One allocation (object and closure) per step makes it slower than a loop |
| Keeps the recursive, specification-like shape of the code | Return types change throughout, which is invasive in large code bases |
| Works for mutual recursion, where loop conversion is awkward | Stack traces show the run loop, not the logical call chain |
| The general form composes like any monad | The general form needs casts or a richer type system to type precisely |
| A mechanical, reviewable transformation | Easy to break by accidentally calling a step directly instead of returning it |

The central tension is between expressiveness and raw efficiency. A trampoline lets you keep recursive code that matches the problem, at the cost of allocation and indirection. A hand-written loop is faster but often less clear, especially for mutual recursion and non-tail calls, which force you to manage an explicit stack yourself. Use a trampoline where correctness on large inputs matters and the code's structure helps you get it right, and measure before you reach for the loop.

## Implementation notes

- **Never call a step function directly from another step.** Always return `more(() => next(...))`. A single direct call reintroduces stack growth that only shows up on large inputs. A test with a very large input is the only reliable guard.
- **Distinguish thunks from values.** If your result type could itself be a function, the simple "return a function to continue" encoding (as in Clojure's `trampoline`) becomes ambiguous; a tagged union avoids this.
- **Prefer a library in production.** Effect systems such as Cats Effect and Effect (TypeScript), and utilities such as Cats `Eval` and Scala's `TailCalls`, implement stack-safe run loops and handle the corner cases.
- **Debugging.** Because the stack shows only the run loop, add an optional step counter or trace hook to `run` when diagnosing problems.
- **Combine with CPS.** [Continuation-Passing Style](../continuation-passing-style/) turns every call into a tail call; a trampoline then makes those tail calls stack-safe. Many compilers of functional languages to C or JavaScript use this combination.
- **Watch memory.** Stack safety moves the depth into the heap. A 10-million-step non-tail recursion still keeps 10 million continuations alive.

## Known uses

- Clojure's `trampoline` function exists because the JVM lacks tail-call elimination; Clojure's documentation recommends it for mutual recursion.
- Scala's standard library provides `scala.util.control.TailCalls`, with `done`, `tailcall`, and `result`.
- The Cats library's `Eval` and the run loops of Cats Effect `IO` and ZIO are trampolined to keep long `flatMap` chains stack-safe.
- PureScript's `MonadRec` type class, described in Phil Freeman's paper "Stack Safety for Free", provides stack-safe monadic recursion.
- Compilers that translate Scheme or other tail-calling languages to C have used trampolines to implement proper tail calls, a technique discussed alongside Henry Baker's "Cheney on the M.T.A." approach.

## Related patterns

- [Continuation-Passing Style](../continuation-passing-style/): makes every call a tail call; the trampoline makes those calls cheap on the stack.
- [Lazy Evaluation](../lazy-evaluation/): a trampoline's `more` step is a thunk, the same delayed computation lazy languages use everywhere.
- [Free Monad](../free-monad/): the general trampoline is the free monad over thunks, and free monad interpreters are typically trampolined.
- [Monad](../monad/): the general trampoline's `pure` and `flatMap` make it a monad, so it composes with ordinary monadic code.
- [Fold](../fold/): deep tree folds are a common reason to reach for a trampoline.
- [Finite-State Machine](../finite-state-machine/): states written as mutually recursive functions are the classic simple-trampoline use case.
- [Closure](../closure/): each suspended step is a closure that captures the arguments of the next call.
- [Interpreter](../interpreter/): interpreters for languages with unbounded recursion need a stack-safe evaluation loop.

## References and further reading

- Steven E. Ganz, Daniel P. Friedman, and Mitchell Wand, "Trampolined Style", *Proceedings of the ACM SIGPLAN International Conference on Functional Programming* (ICFP), 1999.
- Rúnar Óli Bjarnason, "Stackless Scala With Free Monads", 2012. <https://blog.higher-order.com/assets/trampolines.pdf>
- Phil Freeman, "Stack Safety for Free", 2015.
- Henry G. Baker, "CONS Should Not CONS Its Arguments, Part II: Cheney on the M.T.A.", *ACM SIGPLAN Notices*, 1995.
- Wikipedia, "Trampoline (computing)". <https://en.wikipedia.org/wiki/Trampoline_(computing)>
- Wikipedia, "Tail call". <https://en.wikipedia.org/wiki/Tail_call>
- ClojureDocs, "clojure.core/trampoline". <https://clojuredocs.org/clojure.core/trampoline>
- Scala API documentation, "scala.util.control.TailCalls". <https://www.scala-lang.org/api/current/scala/util/control/TailCalls$.html>
