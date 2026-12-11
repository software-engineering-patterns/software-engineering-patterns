---
title: Parser Combinator
slug: parser-combinator
category: functional
kind: pattern
summary: Build parsers as ordinary values and combine small ones into larger ones with higher-order functions, so the grammar is written directly in the host language.
aliases:
  - Combinator Parsing
  - Monadic Parser
tags:
  - parsing
  - higher-order-functions
  - domain-specific-languages
  - composition
related:
  - interpreter
  - parse-dont-validate
  - monad
  - applicative-functor
  - function-composition
  - higher-order-function
  - algebraic-data-type
  - smart-constructor
---

# Parser Combinator

## Summary

A parser combinator library represents a parser as a function from input to "a result and the remaining input, or a failure". Small parsers recognize single tokens, and combinators such as `seq`, `alt`, `many`, and `map` glue them into parsers for whole languages. The grammar becomes ordinary code in your host language: typed, testable, refactorable, and with no separate generator step.

## Also known as

Combinator Parsing, Monadic Parser (because the usual parser type forms a [monad](https://en.wikipedia.org/wiki/Monad_(functional_programming))). Libraries often call it "parsec-style" parsing after the influential Haskell library Parsec.

## Intent

Let developers write a parser for a small or medium language by composing tiny, independently testable parsers, so the code mirrors the grammar and produces typed results directly.

## Problem

The orders dashboard of an online store has a search box. Support staff want to type queries such as `status:paid amount>=100 -customer:"ACME Ltd"`. The first implementation splits on spaces and then on colons. It breaks on quoted names with spaces, cannot express `>=`, silently ignores typos like `amout>100`, and reports every problem as "invalid query". A second attempt uses one large regular expression. It handles quotes but is unreadable, and nobody dares to add the `created:2026-03-01..2026-03-31` range syntax the finance team asked for.

A parser generator such as ANTLR or yacc would handle the grammar, but it brings a build step, generated code to keep in sync, a separate grammar language to learn, and a runtime library, all for a ten-rule grammar inside a web app. A hand-written [recursive descent parser](https://en.wikipedia.org/wiki/Recursive_descent_parser) is a reasonable option, but each rule re-implements the same chores: track the position, try alternatives, backtrack, collect errors, skip whitespace.

What you want is the clarity of a grammar, the convenience of plain code, and typed output, without the generator.

## Context and forces

- **The language is small but real.** Search queries, configuration snippets, schedule expressions, unit-annotated quantities, and log formats all need structure beyond `split`.
- **Grammars grow.** New operators and syntax arrive over time; the parser must stay easy to change.
- **Error messages matter.** Users need to know where the input went wrong and what was expected.
- **Types should flow.** The parser's output should be a typed [abstract syntax tree](https://en.wikipedia.org/wiki/Abstract_syntax_tree) or domain object, not loose strings.
- **Tooling cost.** A separate grammar file and code generator add build complexity that may not pay for itself.
- **Performance is usually secondary,** but not always: very large inputs or hot paths favor generated or hand-tuned parsers.

## Solution

Define a parser type, a function that takes the input and a position and returns either a success (a value and the new position) or a failure (the position and what was expected). Then provide two kinds of building blocks:

- **Primitive parsers**: `literal(">=")`, `regex(/[a-z]+/)`, `eof`. Each recognizes a small piece of input.
- **Combinators**: [higher-order functions](https://en.wikipedia.org/wiki/Higher-order_function) that take parsers and return new parsers. `seq(a, b, c)` runs parsers in order and returns a tuple of results. `alt(a, b)` tries alternatives. `many(p)` repeats. `optional(p)` makes something optional. `map(p, f)` transforms a result. `lazy(() => p)` allows recursive grammars.

Because every combinator returns a parser, you can name intermediate parsers, test them alone, and reuse them, exactly as you would with functions. The grammar's rules become constants in your code.

The approach was developed in the functional programming community. Philip Wadler's 1985 paper "How to Replace Failure by a List of Successes" introduced the list-of-results representation, Hutton and Meijer's "Monadic Parser Combinators" (1996) showed how monads organize the library, and Parsec (2001) made the technique practical with good error messages and predictable performance.

The participants are:

- **Parser type**: the function type and its result type.
- **Primitives**: parsers for literals, character classes, and end of input.
- **Combinators**: sequencing, choice, repetition, transformation, and recursion.
- **Grammar**: the domain parsers built from the above, such as `term` and `query`.
- **Runner**: a top-level function that runs the grammar on the whole input and formats errors.

## Structure

```mermaid
flowchart TB
    Query["query = seq(ws, many(token(term)), eof)"] --> Term
    Term["term = seq(optional('-'), field, op, value)"] --> Field["field = regex(identifier)"]
    Term --> Op["op = alt('>=', '<=', '>', '<', ':')"]
    Term --> Value["value = alt(quoted, number, word)"]
    Value --> Quoted["quoted = regex(string literal)"]
    Value --> Number["number = regex(digits)"]
    Value --> Word["word = regex(non-space)"]
```

The tree of parsers mirrors the grammar. Leaves are primitive parsers; inner nodes are combinators that decide how their children's results are sequenced, chosen, or repeated. Running `query` on the input calls down through the tree, and each parser reports success with a value and a new position, or failure with what it expected.

## Example

A compact combinator kernel. Real projects would use a library (see Known uses), but writing the kernel once shows there is no magic:

```typescript
type Success<T> = { ok: true; value: T; pos: number };
type Failure = { ok: false; pos: number; expected: string[] };
export type Parser<T> = (input: string, pos: number) => Success<T> | Failure;

type ValuesOf<Ps extends readonly Parser<unknown>[]> = { [K in keyof Ps]: Ps[K] extends Parser<infer T> ? T : never };

export const literal = <S extends string>(text: S): Parser<S> => (input, pos) =>
  input.startsWith(text, pos) ? { ok: true, value: text, pos: pos + text.length } : { ok: false, pos, expected: [JSON.stringify(text)] };

export const regex = (re: RegExp, label: string): Parser<string> => {
  const sticky = new RegExp(re.source, re.flags.replace("y", "") + "y");
  return (input, pos) => {
    sticky.lastIndex = pos;
    const m = sticky.exec(input);
    return m ? { ok: true, value: m[0], pos: pos + m[0].length } : { ok: false, pos, expected: [label] };
  };
};

export const eof: Parser<null> = (input, pos) =>
  pos === input.length ? { ok: true, value: null, pos } : { ok: false, pos, expected: ["end of input"] };

export const map = <A, B>(p: Parser<A>, f: (a: A) => B): Parser<B> => (input, pos) => {
  const r = p(input, pos);
  return r.ok ? { ok: true, value: f(r.value), pos: r.pos } : r;
};

export const seq = <Ps extends readonly Parser<unknown>[]>(...parsers: Ps): Parser<ValuesOf<Ps>> => (input, pos) => {
  const values: unknown[] = [];
  let at = pos;
  for (const p of parsers) {
    const r = p(input, at);
    if (!r.ok) return r;
    values.push(r.value);
    at = r.pos;
  }
  return { ok: true, value: values as unknown as ValuesOf<Ps>, pos: at };
};

// Try each alternative from the same position; report the furthest failure.
export const alt = <T>(...parsers: Parser<T>[]): Parser<T> => (input, pos) => {
  let best: Failure = { ok: false, pos, expected: [] };
  for (const p of parsers) {
    const r = p(input, pos);
    if (r.ok) return r;
    if (r.pos > best.pos) best = r;
    else if (r.pos === best.pos) best = { ...best, expected: [...best.expected, ...r.expected] };
  }
  return best;
};

// Repeat until p fails without consuming input; a failure after consuming input is a real error.
export const many = <T>(p: Parser<T>): Parser<T[]> => (input, pos) => {
  const values: T[] = [];
  let at = pos;
  for (;;) {
    const r = p(input, at);
    if (!r.ok) return r.pos > at ? r : { ok: true, value: values, pos: at };
    if (r.pos === at) return { ok: true, value: values, pos: at }; // guard against infinite loops
    values.push(r.value);
    at = r.pos;
  }
};

export const lazy = <T>(thunk: () => Parser<T>): Parser<T> => (input, pos) => thunk()(input, pos);

export const optional = <T>(p: Parser<T>): Parser<T | undefined> => alt<T | undefined>(p, (_input, pos) => ({ ok: true, value: undefined, pos }));
```

The search grammar, written as named parsers that read almost like the grammar itself:

```typescript
type Op = ":" | ">=" | "<=" | ">" | "<";
interface Term { negated: boolean; field: string; op: Op; value: string | number }

const ws = regex(/\s*/, "whitespace");
const token = <T>(p: Parser<T>): Parser<T> => map(seq(p, ws), ([value]) => value);

const field = regex(/[a-z][a-z_]*/, "field name");
const op = alt<Op>(literal(">="), literal("<="), literal(">"), literal("<"), literal(":"));
const quoted = map(regex(/"(?:[^"\\]|\\.)*"/, "quoted string"), (s) => JSON.parse(s) as string);
const number = map(regex(/-?\d+(?:\.\d+)?(?=\s|$)/, "number"), Number);
const word = regex(/[^\s"]+/, "value");
const value = alt<string | number>(quoted, number, word);

const term: Parser<Term> = map(
  seq(optional(literal("-")), field, op, value),
  ([minus, f, o, v]) => ({ negated: minus !== undefined, field: f, op: o, value: v }),
);

const query: Parser<Term[]> = map(seq(ws, many(token(term)), eof), ([, terms]) => terms);

export function parseQuery(input: string): { ok: true; terms: Term[] } | { ok: false; message: string } {
  const r = query(input, 0);
  if (r.ok) return { ok: true, terms: r.value };
  const expected = [...new Set(r.expected)].join(", ");
  return { ok: false, message: `${input}\n${" ".repeat(r.pos)}^ expected ${expected} at column ${r.pos + 1}` };
}
```

Using it, and turning the typed result into a filter over orders:

```typescript
interface OrderRow { id: string; status: string; customer: string; amountCents: number }

const fieldsOf: Record<string, (o: OrderRow) => string | number> = {
  status: (o) => o.status,
  customer: (o) => o.customer,
  amount: (o) => o.amountCents / 100,
};

function toPredicate(terms: Term[]): (o: OrderRow) => boolean {
  const checks = terms.map((t) => {
    const get = fieldsOf[t.field];
    if (!get) throw new Error(`Unknown field "${t.field}"`);
    const test = (actual: string | number): boolean => {
      switch (t.op) {
        case ":": return String(actual).toLowerCase() === String(t.value).toLowerCase();
        case ">": return actual > t.value;
        case ">=": return actual >= t.value;
        case "<": return actual < t.value;
        case "<=": return actual <= t.value;
      }
    };
    return (o: OrderRow) => test(get(o)) !== t.negated;
  });
  return (o) => checks.every((check) => check(o));
}

const orders: OrderRow[] = [
  { id: "o-1", status: "paid", customer: "ACME Ltd", amountCents: 25_000 },
  { id: "o-2", status: "paid", customer: "Globex", amountCents: 14_000 },
  { id: "o-3", status: "pending", customer: "Initech", amountCents: 90_000 },
];

const parsed = parseQuery('status:paid amount>=100 -customer:"ACME Ltd"');
if (parsed.ok) console.log(orders.filter(toPredicate(parsed.terms)).map((o) => o.id)); // ["o-2"]

const bad = parseQuery("status:paid amount=>100");
if (!bad.ok) console.log(bad.message);
// status:paid amount=>100
//                   ^ expected ">=", "<=", ">", "<", ":" at column 19
```

Adding the date range syntax later is one new parser (`seq(date, literal(".."), date)`) added to `value`. Each piece can be unit tested: `quoted('"a \\"b\\""', 0)` returns the unescaped string and the position after the closing quote.

## When to use

- You need to parse a small to medium language: search queries, filter expressions, configuration formats, templating syntax, units and quantities, schedule expressions, or a custom [domain-specific language](https://en.wikipedia.org/wiki/Domain-specific_language).
- You want the parser's output to be typed domain values, and you want the grammar to live next to the code that uses it.
- The grammar changes often and must stay readable to people who are not parsing specialists.
- You want good, position-aware error messages without hand-writing error tracking in every rule.
- Your language has first-class functions and a type system that can carry parser result types.

## When to not use

- A regular expression or `split` really does suffice, such as extracting a version number from a known format.
- A standard format already has a mature parser: JSON, YAML, CSV, XML, URLs, dates. Use the library.
- The grammar is large, ambiguous, or left-recursive (for example, a full programming language with many precedence levels). A parser generator or a carefully hand-written parser may be clearer and faster; combinators need extra work to handle left recursion.
- Throughput is critical (multi-gigabyte logs, network protocols at line rate). Naive combinators allocate per step and backtrack; prefer a specialized, tuned parser.
- The team needs a grammar specification that non-programmers or other languages share. A grammar file used by a generator is a better shared artifact.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Grammar is plain code: typed, refactorable, testable piece by piece | Naive implementations backtrack and allocate, so they can be slow |
| No code generator or separate build step | Left-recursive rules loop forever unless rewritten or specially supported |
| Results are typed values, not strings to post-process | Error messages need deliberate design (furthest failure, labels, commit points) |
| Easy to extend with new combinators and domain-specific helpers | Deeply nested combinators can produce confusing type errors |
| Small rules can be reused across several grammars | Readers must learn the combinator vocabulary of the chosen library |

The central tension is between convenience and control. Combinators make a parser easy to write and change because the grammar and the code are the same thing. That convenience hides decisions a generator or hand-written parser would make explicit: how much backtracking happens, where errors are reported, how precedence is resolved. Choose a library with clear semantics for choice and commitment, label your rules so errors read well, and benchmark before using it on large inputs.

## Implementation notes

- **Understand your choice semantics.** The kernel above backtracks freely in `alt`, much like a [parsing expression grammar](https://en.wikipedia.org/wiki/Parsing_expression_grammar). Parsec instead commits once an alternative consumes input and requires an explicit `try` to backtrack, which gives better errors and performance.
- **Order alternatives carefully.** `alt(literal(">"), literal(">="))` will never match `>=` fully, because `>` succeeds first. Put longer tokens first, or tokenize separately.
- **Handle whitespace in one place.** A `token` wrapper that skips trailing whitespace keeps the grammar free of `ws` noise.
- **Eliminate left recursion.** Rewrite `expr = expr "+" term | term` as `term (("+") term)*` and fold the results, or use a library's operator-precedence helper (Megaparsec and Parsec both provide one).
- **Use `lazy` for recursion.** Recursive rules such as parenthesized expressions need a delayed reference so the parser constant is defined before it is used.
- **Report the furthest failure.** Tracking the deepest position reached and the set of expected tokens there gives messages that point at the real problem.
- **Validate after parsing.** Keep the grammar about syntax; check semantics (unknown fields, type mismatches) on the typed tree, as `toPredicate` does. This is [Parse, Don't Validate](../parse-dont-validate/) applied to text.
- **Test bottom-up.** Every parser is a function, so test primitives and small rules directly, then the whole grammar with property-based round-trip tests if you also have a printer.

## Known uses

- Parsec, Megaparsec, and attoparsec in Haskell. Pandoc's readers and ShellCheck's parser are built on Parsec.
- FParsec for F#, and the scala-parser-combinators module and fastparse for Scala.
- nom, combine, and chumsky in Rust; nom is widely used for binary formats and protocols.
- Parsimmon and arcsecond in JavaScript and TypeScript.
- Graham Hutton's textbook *Programming in Haskell* builds a parser combinator library from scratch as a teaching example.

## Related patterns

- [Interpreter](../interpreter/): evaluates sentences of a language represented as a tree; parser combinators are a convenient way to build that tree from text.
- [Parse, Don't Validate](../parse-dont-validate/): the principle of turning raw input into precise types; combinators do this for structured text.
- [Monad](../monad/): the parser type's `flatMap` lets later parsing depend on earlier results, as in length-prefixed formats.
- [Applicative Functor](../applicative-functor/): `seq` with `map` is applicative composition, which suffices for context-free grammars and enables static analysis of the grammar.
- [Function Composition](../function-composition/): combinators are composition specialized to parsers.
- [Higher-Order Function](../higher-order-function/): every combinator is one.
- [Algebraic Data Type](../algebraic-data-type/): the usual target of parsing, a typed syntax tree with one case per construct.
- [Smart Constructor](../smart-constructor/): the gate for single values; a parser is the gate for structured text.

## References and further reading

- Graham Hutton and Erik Meijer, "Monadic Parser Combinators", Technical Report NOTTCS-TR-96-4, Department of Computer Science, University of Nottingham, 1996. <https://www.cs.nott.ac.uk/~pszgmh/monparsing.pdf>
- Graham Hutton and Erik Meijer, "Monadic Parsing in Haskell", *Journal of Functional Programming*, 8(4), 1998. <https://doi.org/10.1017/S0956796898003050>
- Philip Wadler, "How to Replace Failure by a List of Successes", *Functional Programming Languages and Computer Architecture* (FPCA), Springer, 1985.
- Graham Hutton, "Higher-Order Functions for Parsing", *Journal of Functional Programming*, 2(3), 1992.
- Daan Leijen and Erik Meijer, "Parsec: Direct Style Monadic Parser Combinators for the Real World", Technical Report UU-CS-2001-27, Utrecht University, 2001.
- Bryan Ford, "Parsing Expression Grammars: A Recognition-Based Syntactic Foundation", *Proceedings of the ACM Symposium on Principles of Programming Languages* (POPL), 2004.
- Graham Hutton, *Programming in Haskell*, 2nd edition, Cambridge University Press, 2016. Includes a chapter on monadic parsers.
- Scott Wlaschin, "Understanding Parser Combinators", F# for Fun and Profit. <https://fsharpforfunandprofit.com/posts/understanding-parser-combinators/>
- Wikipedia, "Parser combinator". <https://en.wikipedia.org/wiki/Parser_combinator>
