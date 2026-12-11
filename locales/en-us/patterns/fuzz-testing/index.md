---
title: Fuzz Testing
slug: fuzz-testing
category: testing
kind: pattern
summary: Feed a program large volumes of automatically generated, malformed, or unexpected input and watch for crashes, hangs, and broken invariants.
aliases:
  - Fuzzing
  - Fuzz
tags:
  - robustness
  - security
  - input-handling
  - automation
related:
  - property-based-testing
  - mutation-testing
  - input-validation
  - parse-dont-validate
  - chaos-engineering
  - test-pyramid
  - sandbox
---

# Fuzz Testing

## Summary

Fuzz testing throws huge numbers of generated inputs at a program, most of them strange or broken, and flags any input that makes it crash, hang, exhaust memory, or violate a stated invariant. Modern fuzzers mutate a corpus of example inputs and use code-coverage feedback to keep the mutations that reach new code, so they explore deep paths that no human would think to write a test for.

## Also known as

Fuzzing, or simply fuzz. Coverage-guided fuzzing and grey-box fuzzing name the dominant modern variant.

## Intent

Find the inputs your code was never designed for before an attacker, a corrupted file, or an unlucky customer does, and turn each one into a reproducible regression test.

## Problem

Your warehouse system imports purchase orders as CSV files from dozens of suppliers. The parser has a solid unit test suite: well-formed lines, a missing field, a negative quantity, a price with too many decimals. Every case passes. Then a supplier's export tool writes `1e21` into a quantity column, and the importer accepts it as an integer and tries to reserve a sextillion units. A week later another file contains `N/A` in the price column, and the parser stores `NaN` as the unit price, which poisons every invoice total that touches it.

Each bug was obvious in hindsight and invisible beforehand. Example-based tests only check the cases their author imagined, and the author imagined the inputs the code was written to handle. The space of strings is enormous, and the dangerous ones (odd encodings, extreme numbers, embedded separators, control characters, very long fields) live where you are not looking.

For code that parses untrusted data, the stakes are higher. In memory-unsafe languages these are the inputs that become [buffer overflows](https://en.wikipedia.org/wiki/Buffer_overflow) and remote code execution; in managed languages they become denial of service, data corruption, and [regular expression denial of service](https://en.wikipedia.org/wiki/Regular_expression_denial_of_service).

## Context and forces

- **Input spaces are vast.** You cannot enumerate them, and your intuition about which inputs matter is biased by how you wrote the code.
- **Random input is mostly rejected early.** Pure noise rarely gets past the first syntax check, so naive fuzzing only tests the front door.
- **There is often no precise expected output.** For a random input you rarely know the right answer, so you need cheaper [test oracles](https://en.wikipedia.org/wiki/Test_oracle): "does not crash", "does not hang", "round-trips", "matches a reference implementation".
- **Machine time is cheap; human time is not.** A fuzzer can run millions of executions per hour unattended.
- **Findings must be actionable.** A 40 KB failing input is hard to debug; a minimized 6-byte one is easy.
- **Continuous integration (CI) budgets are finite.** Effective fuzzing runs for hours or days, which does not fit in a pull-request check.

## Solution

Write a small *fuzz target*: a function that takes arbitrary bytes or a string, passes them to the code under test, and fails only when something truly wrong happens. Then let a fuzzing engine call it millions of times.

The participants are:

- **Fuzz target (harness)**: adapts raw input to the code under test and asserts invariants. It must be fast, deterministic, and free of side effects that persist between calls.
- **Seed corpus**: a set of realistic example inputs (valid files, recorded requests) that give the fuzzer a head start past the parser's front door.
- **Mutation engine or generator**: produces new inputs by flipping bits, inserting "interesting" values, splicing corpus entries, or, in grammar-based fuzzers, generating from a grammar of the format.
- **Feedback**: coverage instrumentation that tells the engine whether an input reached new code. Inputs that do are added to the corpus. This is what makes modern fuzzers effective.
- **Oracle**: what counts as a failure. Crashes and uncaught exceptions are the baseline. Sanitizers such as [AddressSanitizer](https://en.wikipedia.org/wiki/AddressSanitizer) turn silent memory errors into crashes; your own assertions turn logic errors into crashes.
- **Minimizer and crash store**: shrink each failing input to a small reproducer and save it, so it can become a permanent regression test.

The technique comes from a 1988 graduate class taught by Barton Miller at the University of Wisconsin, published in 1990 by Miller, Lars Fredriksen, and Bryan So. They piped random characters into standard UNIX utilities and crashed or hung roughly a quarter to a third of them. Coverage guidance, popularized by Michał Zalewski's American Fuzzy Lop (AFL) and by LLVM's libFuzzer, turned it into a mainstream engineering practice.

## Structure

```mermaid
flowchart LR
    Seeds[Seed corpus] --> Corpus[(Corpus)]
    Corpus --> Pick[Pick an input]
    Pick --> Mutate[Mutate]
    Mutate --> Target[Fuzz target]
    Target -->|new coverage| Corpus
    Target -->|crash, hang, or invariant broken| Minimize[Minimize]
    Minimize --> Crashes[(Crash store)]
    Crashes --> Regression[Regression tests]
```

The engine repeatedly picks an input from the corpus, mutates it, and runs the target. If the run reaches code no earlier input reached, the new input joins the corpus and becomes a stepping stone for further mutation. If the run fails, the engine shrinks the input to the smallest version that still fails and stores it. Developers fix the bug and commit the reproducer as an ordinary unit test, so the same bug cannot return.

## Example

Here is the order-line parser from the problem statement, with its bugs intact.

```typescript
// src/order-import.ts
export class OrderImportError extends Error {
  constructor(message: string, readonly line: string) {
    super(message);
    this.name = "OrderImportError";
  }
}

export interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

const SKU_PATTERN = /^[A-Z0-9][A-Z0-9-]{2,31}$/;

export function parseOrderLine(line: string): OrderLine {
  const fields = line.split(",").map((field) => field.trim());
  if (fields.length !== 3) throw new OrderImportError("expected 3 fields", line);

  const [sku, rawQuantity, rawPrice] = fields as [string, string, string];
  if (!SKU_PATTERN.test(sku)) throw new OrderImportError("invalid SKU", line);

  const quantity = Number(rawQuantity);
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new OrderImportError("invalid quantity", line);
  }

  const unitPriceCents = Math.round(Number(rawPrice) * 100);
  return { sku, quantity, unitPriceCents };
}

export function formatOrderLine(order: OrderLine): string {
  return `${order.sku},${order.quantity},${(order.unitPriceCents / 100).toFixed(2)}`;
}
```

The oracle states what must always be true. It never needs to know the right answer for a specific input: rejecting with `OrderImportError` is always acceptable, any other exception is a bug, and any accepted line must satisfy the invariants and survive a format-and-reparse round trip.

```typescript
// fuzz/order-line.oracle.ts
import { isDeepStrictEqual } from "node:util";
import {
  formatOrderLine,
  OrderImportError,
  parseOrderLine,
  type OrderLine,
} from "../src/order-import.js";

export function checkOrderLine(line: string): string | null {
  let parsed: OrderLine;
  try {
    parsed = parseOrderLine(line);
  } catch (error) {
    return error instanceof OrderImportError ? null : `unexpected ${String(error)}`;
  }
  if (!Number.isSafeInteger(parsed.quantity) || parsed.quantity < 1) {
    return `quantity out of range: ${parsed.quantity}`;
  }
  if (!Number.isSafeInteger(parsed.unitPriceCents) || parsed.unitPriceCents < 0) {
    return `price out of range: ${parsed.unitPriceCents}`;
  }
  const reparsed = parseOrderLine(formatOrderLine(parsed));
  return isDeepStrictEqual(reparsed, parsed) ? null : "round trip changed the order line";
}
```

A coverage-guided engine is the right tool for real work, but a small mutation fuzzer shows the moving parts. It uses a seeded [pseudorandom number generator](https://en.wikipedia.org/wiki/Pseudorandom_number_generator) so that every run is reproducible, mutates seeds with a mix of character-level edits and "interesting" tokens, and minimizes whatever it finds.

```typescript
// fuzz/run-order-line-fuzz.ts
import { checkOrderLine } from "./order-line.oracle.js";

type Rng = () => number;

function mulberry32(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const INTERESTING = [
  "", " ", ",", "-1", "0", "1e21", "NaN", "N/A", "0x1F", "Infinity",
  "9".repeat(400), String.fromCharCode(0),
];
const pick = <T>(items: readonly T[], rng: Rng): T => items[Math.floor(rng() * items.length)]!;

function mutate(input: string, rng: Rng): string {
  const at = Math.floor(rng() * (input.length + 1));
  switch (Math.floor(rng() * 4)) {
    case 0: // delete a character
      return input.slice(0, at) + input.slice(at + 1);
    case 1: // insert a random ASCII character
      return input.slice(0, at) + String.fromCharCode(Math.floor(rng() * 128)) + input.slice(at);
    case 2: { // replace one field with an interesting token
      const fields = input.split(",");
      fields[Math.floor(rng() * fields.length)] = pick(INTERESTING, rng);
      return fields.join(",");
    }
    default: // splice the string with a shifted copy of itself
      return input.slice(0, at) + input.slice(Math.floor(rng() * input.length));
  }
}

const kindOf = (failure: string): string => failure.split(":")[0]!;

function minimize(input: string, kind: string): string {
  let current = input;
  for (let i = 0; i < current.length; ) {
    const candidate = current.slice(0, i) + current.slice(i + 1);
    const failure = checkOrderLine(candidate);
    if (failure !== null && kindOf(failure) === kind) current = candidate;
    else i++;
  }
  return current;
}

export function fuzzOrderLines(seed: number, iterations: number): Map<string, string> {
  const rng = mulberry32(seed);
  const corpus = ["ABC-123,2,19.99", "WIDGET-9,100,0.50", "X1Y,1,1000"];
  const failures = new Map<string, string>(); // failure kind -> minimized input

  for (let i = 0; i < iterations; i++) {
    let input = pick(corpus, rng);
    for (let edits = 1 + Math.floor(rng() * 3); edits > 0; edits--) input = mutate(input, rng);

    const failure = checkOrderLine(input);
    if (failure === null) continue;
    const kind = kindOf(failure);
    if (!failures.has(kind)) failures.set(kind, JSON.stringify(minimize(input, kind)));
  }
  return failures;
}

for (const [kind, input] of fuzzOrderLines(20_261_211, 200_000)) {
  console.log(`${kind}: ${input}`);
}
```

With this seed, the run finishes in about a second and reports three minimized inputs. `"C23,2,N"` breaks the price invariant, because `Number("N")` is `NaN`. `"X1Y,9999999999999999,"` breaks the quantity invariant: the number is an integer to JavaScript, but beyond the safe range, and the empty price quietly became zero. `"X1Y,1,-0"` breaks the round trip, because the parser keeps a negative zero that formatting turns into `0.00`. Notice what it does not report: `0x1F` is happily accepted as a quantity of 31, because that breaks no stated invariant. An oracle only catches what it says. Each minimized input becomes a unit test, and the fix is to parse fields with explicit patterns (`/^\d{1,6}$/` for quantity, `/^\d{1,7}(\.\d{1,2})?$/` for price) instead of trusting `Number`, in the spirit of [Parse, Don't Validate](../parse-dont-validate/).

For continuous fuzzing, point a coverage-guided engine at the same oracle. With Jazzer.js, the target is a module that exports a `fuzz` function:

```typescript
// fuzz/order-line.jazzer.ts
import { checkOrderLine } from "./order-line.oracle.js";

export function fuzz(data: Buffer): void {
  const failure = checkOrderLine(data.toString("utf8"));
  if (failure !== null) throw new Error(failure);
}
```

The engine instruments the parser, grows a corpus directory, and writes each crashing input to a file you can replay.

## When to use

- Parsers, decoders, and deserializers for any format that crosses a trust boundary: file uploads, network protocols, configuration, query languages.
- Code written in memory-unsafe languages, or native extensions called from managed code.
- Functions with a cheap, strong oracle: round-trips (encode then decode), differential checks against a reference implementation, or invariants on the output.
- Security-sensitive components such as authentication token handling, image processing, and compression.
- Mature code whose example-based tests all pass and whose bug reports keep coming from "weird input".

## When to not use

- Code whose behavior depends on external state that cannot be reset between runs, such as a live database or a remote API. Fuzz a pure core instead.
- Logic where every input is valid and the only question is whether the business rule is right. [Property-Based Testing](../property-based-testing/) or example tests express those rules better.
- As a gate on every pull request with a long time budget. Run short smoke fuzzing in CI and long campaigns on dedicated infrastructure.
- To measure whether your tests are good. That is [Mutation Testing](../mutation-testing/), which mutates the code instead of the inputs.
- To test resilience to infrastructure faults such as dropped connections; use fault injection or [Chaos Engineering](../chaos-engineering/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Finds bugs no one thought to test for | Only as good as its oracle; logic bugs that break no invariant go unseen |
| Runs unattended and scales with hardware | Needs long runs, and results arrive asynchronously |
| Produces minimized, reproducible failing inputs | Highly structured inputs need grammars or custom mutators to get deep |
| Especially strong at security-relevant memory and parsing bugs | Nondeterministic targets produce findings you cannot reproduce |
| The growing corpus doubles as a regression suite | Harnesses need upkeep as APIs change |

The central tension is between breadth and depth. Unstructured mutation explores widely but spends most of its time on inputs the first check rejects. Structure-aware fuzzing (grammars, typed input providers, dictionaries of tokens) gets deep into the logic, at the cost of encoding assumptions about the format, which are exactly the assumptions a fuzzer is supposed to challenge. Most teams do both: a structured harness for depth and a raw-bytes harness at the outermost boundary.

## Implementation notes

- **Keep targets deterministic.** Seed any randomness, freeze time, and reset global state, or the engine's coverage feedback becomes noise. The discipline of a [Hermetic Test](../hermetic-test/) applies directly.
- **Seed with real data.** A corpus of realistic files lets the fuzzer start inside the parser instead of at its front door.
- **Add a dictionary.** Keywords, delimiters, and magic numbers for your format speed up discovery dramatically.
- **Run with sanitizers** in native code: AddressSanitizer, UndefinedBehaviorSanitizer, and MemorySanitizer turn latent faults into immediate crashes.
- **Isolate runs.** Production engines run targets with time and memory limits, often in a separate process, because a synchronous infinite loop cannot be interrupted from inside JavaScript. Treat a timeout as a finding.
- **Commit reproducers.** Every crash becomes a named unit test, and the corpus directory is worth checking in or caching between CI runs.
- **Know the difference from property-based testing.** Both generate inputs and check properties. Property-based tools generate typed values, run a few hundred cases inside the unit suite, and shrink structurally. Fuzzers work on bytes or strings, use coverage feedback, and run for hours. The boundary is blurring: libraries such as fast-check and Hypothesis borrow fuzzing ideas, and some fuzzers accept typed input.

## Known uses

- OSS-Fuzz, Google's continuous fuzzing service for open source projects, runs libFuzzer, AFL++, and other engines on the ClusterFuzz infrastructure.
- American Fuzzy Lop (AFL) and its community successor AFL++ have found bugs in a long list of widely used libraries and tools.
- LLVM libFuzzer is an in-process coverage-guided engine for C and C++.
- Go has had built-in fuzzing in its standard toolchain (`go test -fuzz`) since Go 1.18.
- Jazzer and Jazzer.js bring coverage-guided fuzzing to the JVM and Node.js.
- The University of Wisconsin fuzz studies have been repeated across decades and platforms since 1990.

## Related patterns

- [Property-Based Testing](../property-based-testing/): the closest relative; typed generators and explicit properties inside the unit suite rather than long, coverage-guided campaigns.
- [Mutation Testing](../mutation-testing/): mutates code to grade tests, where fuzzing mutates inputs to find bugs.
- [Input Validation](../input-validation/): the defense that fuzzing most often proves incomplete.
- [Parse, Don't Validate](../parse-dont-validate/): a design that makes parsers easier to fuzz and harder to break.
- [Chaos Engineering](../chaos-engineering/): injects faults into running infrastructure, where fuzzing injects malformed data into code.
- [Sandbox](../sandbox/): contains the damage when a parser you could not fully fuzz meets hostile input.
- [Test Pyramid](../test-pyramid/): fuzz targets usually sit at the unit level, beside the fast tests.

## References and further reading

- Barton P. Miller, Lars Fredriksen, and Bryan So, "An Empirical Study of the Reliability of UNIX Utilities", *Communications of the ACM*, 1990. <https://doi.org/10.1145/96267.96279>
- Barton P. Miller and colleagues, "Fuzz Testing of Application Reliability", University of Wisconsin. <https://pages.cs.wisc.edu/~bart/fuzz/>
- Andreas Zeller, Rahul Gopinath, Marcel Böhme, Gordon Fraser, and Christian Holler, *The Fuzzing Book*, CISPA Helmholtz Center for Information Security. <https://www.fuzzingbook.org/>
- Michael Sutton, Adam Greene, and Pedram Amini, *Fuzzing: Brute Force Vulnerability Discovery*, Addison-Wesley, 2007.
- LLVM Project, "libFuzzer: a library for coverage-guided fuzz testing". <https://llvm.org/docs/LibFuzzer.html>
- Google, OSS-Fuzz documentation. <https://google.github.io/oss-fuzz/>
- Michał Zalewski, American Fuzzy Lop. <https://lcamtuf.coredump.cx/afl/>
- The Go Authors, "Go Fuzzing". <https://go.dev/doc/security/fuzz/>
- Code Intelligence, Jazzer.js. <https://github.com/CodeIntelligenceTesting/jazzer.js>
- Wikipedia, "Fuzzing". <https://en.wikipedia.org/wiki/Fuzzing>
