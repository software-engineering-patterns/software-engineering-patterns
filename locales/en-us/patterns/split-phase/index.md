---
title: Split Phase
slug: split-phase
category: refactorings
kind: refactoring
summary: Split code that does two different things in sequence into two phases joined by an explicit intermediate data structure, so each phase can be understood and changed on its own.
aliases: []
tags:
  - refactoring
  - decomposition
  - separation-of-concerns
  - functions
related:
  - extract-function
  - combine-functions-into-transform
  - split-loop
  - divergent-change
  - long-function
  - separation-of-concerns
  - pipes-and-filters
  - replace-function-with-command
---

# Split Phase

## Summary

Split Phase takes a piece of code that deals with two different concerns one after the other, such as parsing input and then computing with it, and separates them into two sequential phases. The first phase produces an intermediate data structure; the second phase consumes only that structure. Each phase can then be read, tested, and changed without thinking about the other. Martin Fowler added it to the catalog in the second edition of *Refactoring*, and it is the refactoring equivalent of the way a [compiler](https://en.wikipedia.org/wiki/Compiler) is built.

## Motivation

When a piece of code mixes two topics, every change to either topic requires you to understand both. Fowler's favorite signal is code that first massages its inputs into a usable shape and then does the real work. Parsing a request and pricing an order. Reading a CSV file and summarizing it. Loading a configuration and applying it. The two halves have different reasons to change: the input format changes when a partner updates their API, the business logic changes when the pricing team updates their rules. That combination is the [Divergent Change](../divergent-change/) smell at function level.

The cleanest fix is a hard boundary. Phase one turns messy, outside-world input into a clean, typed, validated intermediate structure. Phase two works only with that structure and knows nothing about where it came from. Compilers have always been built this way: [lexical analysis](https://en.wikipedia.org/wiki/Lexical_analysis) turns text into tokens, parsing turns tokens into an [abstract syntax tree](https://en.wikipedia.org/wiki/Abstract_syntax_tree), and later phases optimize and generate code from the tree. Each phase is a small program with a single job and a well-defined input and output.

You do not need a compiler-sized problem to benefit. Three payoffs show up even in small functions:

- **Each phase is testable on its own.** The calculation can be tested with plain objects, without constructing JSON strings or HTTP requests. The parser can be tested without knowing the business rules.
- **Phases become replaceable.** Once pricing takes an intermediate structure, a second input path (a CSV batch import, a message from a queue) needs only a new first phase.
- **The intermediate structure documents the contract.** Its type says exactly what the second phase needs, which is often less than the raw input contains and always cleaner.

This is the larger sibling of [Extract Function](../extract-function/). Extract Function names one fragment; Split Phase separates a whole function along a seam, and the intermediate data structure is what makes the separation real. Without it you would have two functions still passing the same raw input between them, with the second one quietly depending on details the first was supposed to hide. It also differs from [Split Loop](../split-loop/), which separates two activities that share one loop rather than two stages that run one after another.

## Mechanics

These follow the second edition of *Refactoring*. Run the tests after every step.

1. **Extract the second-phase code into its own function** with [Extract Function](../extract-function/). At first it takes whatever parameters it needs, including raw inputs.
2. **Introduce an intermediate data structure** and add it as an extra argument to the extracted function. It starts empty.
3. **Examine each parameter of the second-phase function.** If a parameter is something the first phase computes or derives, move it into the intermediate structure and have the second phase read it from there. Remove the parameter. Repeat until the second phase takes only the intermediate structure (and any genuine dependencies of its own, such as a rate table).
4. **Watch for second-phase code that still reaches into raw input.** Each such use is a piece of first-phase work hiding in the second phase. Move the calculation into the first phase and pass the result through the intermediate structure.
5. **Extract the first-phase code into its own function** that returns the intermediate structure.

In a larger split, the first phase can become an object of its own (using [Replace Function with Command](../replace-function-with-command/)) when it needs several helper functions and shared state.

## Example

A logistics service exposes an HTTP endpoint that quotes the price of shipping a set of parcels. The handler body arrives as JSON from many different clients, some of which send weights as strings.

```typescript
type Zone = "domestic" | "eu" | "world";

interface RateCard {
  baseCents: Record<Zone, number>;
  perKgCents: Record<Zone, number>;
  remoteSurchargeCents: number;
}

const EU_COUNTRIES = new Set(["AT", "BE", "DE", "DK", "ES", "FI", "FR", "IE", "IT", "NL", "PL", "PT", "SE"]);
const REMOTE_ZIP_PREFIXES = ["995", "996", "967", "968"]; // Alaska and Hawaii

export function quoteShipment(body: unknown, rates: RateCard): { zone: Zone; totalCents: number } {
  if (typeof body !== "object" || body === null) throw new Error("Body must be a JSON object");
  const raw = body as Record<string, unknown>;

  const country = String(raw.destinationCountry ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) throw new Error(`Invalid destinationCountry: ${String(raw.destinationCountry)}`);

  const parcels = Array.isArray(raw.parcels) ? raw.parcels : [];
  if (parcels.length === 0) throw new Error("At least one parcel is required");

  let totalGrams = 0;
  for (const parcel of parcels) {
    const grams = Number((parcel as { weightGrams?: unknown }).weightGrams);
    if (!Number.isFinite(grams) || grams <= 0) throw new Error("Each parcel needs a positive weightGrams");
    totalGrams += grams;
  }

  const zone: Zone = country === "US" ? "domestic" : EU_COUNTRIES.has(country) ? "eu" : "world";
  let totalCents = rates.baseCents[zone] + Math.ceil(totalGrams / 1000) * rates.perKgCents[zone];

  const postcode = String(raw.postcode ?? "").trim();
  if (zone === "domestic" && REMOTE_ZIP_PREFIXES.some((p) => postcode.startsWith(p))) {
    totalCents += rates.remoteSurchargeCents;
  }
  return { zone, totalCents };
}
```

Two things are going on: decoding an untrusted request, and applying pricing rules. Notice the postcode: the pricing logic near the bottom reads `raw.postcode` directly, so pricing still depends on the request format. Now the business wants a nightly batch job that quotes shipments from a CSV file. Reusing this function would mean dressing up CSV rows as fake JSON bodies.

**Step 1: extract the second phase.** Pull the pricing code into `priceShipment`. For now it takes the raw values it used.

**Steps 2 and 3: introduce the intermediate structure and move parameters into it.** Define what pricing actually needs: a country, a postcode, and a total weight. The country, weight, and postcode move into the structure one at a time, with the tests run after each move.

```typescript
export interface ShipmentRequest {
  readonly destinationCountry: string; // ISO 3166-1 alpha-2, uppercase
  readonly postcode: string;
  readonly totalWeightGrams: number;
}
```

**Step 4: catch stragglers.** The postcode lookup was reading from `raw`. Trimming and defaulting it is decoding work, so that part moves into the first phase. What remains in pricing is the business rule about remote areas.

**Step 5: extract the first phase.** What is left in the handler becomes `parseShipmentRequest`, which returns the intermediate structure.

```typescript
// Phase 1: decode untrusted input into a validated ShipmentRequest.
export function parseShipmentRequest(body: unknown): ShipmentRequest {
  if (typeof body !== "object" || body === null) throw new Error("Body must be a JSON object");
  const raw = body as Record<string, unknown>;

  const destinationCountry = String(raw.destinationCountry ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(destinationCountry)) {
    throw new Error(`Invalid destinationCountry: ${String(raw.destinationCountry)}`);
  }

  const parcels = Array.isArray(raw.parcels) ? raw.parcels : [];
  if (parcels.length === 0) throw new Error("At least one parcel is required");

  const weights = parcels.map((parcel) => Number((parcel as { weightGrams?: unknown }).weightGrams));
  if (weights.some((g) => !Number.isFinite(g) || g <= 0)) throw new Error("Each parcel needs a positive weightGrams");

  return {
    destinationCountry,
    postcode: String(raw.postcode ?? "").trim(),
    totalWeightGrams: weights.reduce((sum, g) => sum + g, 0),
  };
}

// Phase 2: apply pricing rules to a clean request. No knowledge of JSON or HTTP.
export function priceShipment(request: ShipmentRequest, rates: RateCard): { zone: Zone; totalCents: number } {
  const zone = zoneFor(request.destinationCountry);
  const billableKg = Math.ceil(request.totalWeightGrams / 1000);
  const remote = zone === "domestic" && REMOTE_ZIP_PREFIXES.some((p) => request.postcode.startsWith(p));

  const totalCents =
    rates.baseCents[zone] + billableKg * rates.perKgCents[zone] + (remote ? rates.remoteSurchargeCents : 0);
  return { zone, totalCents };
}

function zoneFor(country: string): Zone {
  if (country === "US") return "domestic";
  return EU_COUNTRIES.has(country) ? "eu" : "world";
}

export function quoteShipment(body: unknown, rates: RateCard): { zone: Zone; totalCents: number } {
  return priceShipment(parseShipmentRequest(body), rates);
}
```

The HTTP handler's behavior is unchanged. The new batch job needs only a first phase of its own:

```typescript
// Phase 1 for a different input format: one CSV row per shipment.
function parseCsvRow(line: string): ShipmentRequest {
  const [country = "", postcode = "", grams = ""] = line.split(",").map((s) => s.trim());
  const totalWeightGrams = Number(grams);
  if (!Number.isFinite(totalWeightGrams) || totalWeightGrams <= 0) throw new Error(`Bad weight in row: ${line}`);
  return { destinationCountry: country.toUpperCase(), postcode, totalWeightGrams };
}

declare const csvText: string;
declare const currentRates: RateCard;

const quotes = csvText
  .split("\n")
  .filter((line) => line.trim() !== "")
  .map((line) => priceShipment(parseCsvRow(line), currentRates));
```

And pricing rules can be tested with plain objects: `priceShipment({ destinationCountry: "US", postcode: "99501", totalWeightGrams: 2_300 }, rates)` checks the Alaska surcharge without building a request body.

## When to use

- **When a function first prepares or decodes its input, then computes with it.** Parsing then pricing, loading then validating, reading then summarizing.
- **When the two halves change for different reasons.** Format changes and rule changes landing in the same function is the [Divergent Change](../divergent-change/) smell.
- **When you need a second input source or output target.** A split lets you add a CSV parser, a queue consumer, or a different renderer beside the existing one, sharing the other phase.
- **When you want to test business rules without constructing raw input.** The intermediate structure makes test data short and readable.
- **When a [Long Function](../long-function/) has an obvious "first we do this, then we do that" shape.** Split the phases before extracting smaller pieces inside each.
- **When separating calculation from presentation.** Compute a result model, then render it as text, HTML, or PDF in a second phase.

## When to not use

- **When the "phases" are tightly interleaved.** If each step of the calculation needs a different fragment of raw input in a way that cannot be precomputed, forcing an intermediate structure produces a copy of the raw input under another name. Look for a different seam first, or use [Slide Statements](../slide-statements/) to see if the code can be regrouped.
- **When the intermediate structure would be huge and transient for a tiny function.** A ten-line function that reads two fields and multiplies them does not need two phases and a new type.
- **When memory or streaming matters.** Materializing the full intermediate structure before the second phase starts can be wrong for very large inputs. Stream records through both phases one at a time instead, or use a [Pipes and Filters](../pipes-and-filters/) design.
- **When the input already arrives clean and typed.** If a framework has validated and typed the request for you, the first phase may already exist; splitting again adds a layer without benefit.
- **When you are not sure where the seam is.** A wrong split creates an intermediate structure that both phases fight over. Extract smaller functions first, and let the seam reveal itself.

## Related patterns

- [Extract Function](../extract-function/): the building block; Split Phase is a coordinated series of extractions joined by an intermediate data structure.
- [Combine Functions into Transform](../combine-functions-into-transform/): a transform that produces a new structure often becomes the first phase.
- [Split Loop](../split-loop/): separates two activities sharing one loop, where Split Phase separates two stages in sequence.
- [Divergent Change](../divergent-change/): the smell of one unit changing for unrelated reasons, which Split Phase cures.
- [Long Function](../long-function/): a frequent host for two phases waiting to be separated.
- [Separation of Concerns](../separation-of-concerns/): the principle the refactoring applies at function scale.
- [Pipes and Filters](../pipes-and-filters/): the architectural pattern of chaining many phases; Split Phase is the refactoring that gets you from one to two.
- [Replace Function with Command](../replace-function-with-command/): turns a complex first phase into an object with its own helpers and state.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 6 introduces Split Phase, with examples of order pricing and a command-line program. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Split Phase", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/splitPhase.html>
- Alfred V. Aho, Monica S. Lam, Ravi Sethi, and Jeffrey D. Ullman, *Compilers: Principles, Techniques, and Tools*, 2nd edition, Addison-Wesley, 2006. The classic account of a program organized as phases with intermediate representations.
- Edsger W. Dijkstra, "On the role of scientific thought", EWD 447, 1974. The essay that introduced the phrase "separation of concerns". <https://www.cs.utexas.edu/~EWD/transcriptions/EWD04xx/EWD447.html>
- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad, and Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. The Pipes and Filters pattern, the multi-stage generalization.
- Alexis King, "Parse, don't validate", 2019. An argument for turning untrusted input into precise types in a first phase. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Wikipedia, "Compiler". <https://en.wikipedia.org/wiki/Compiler>
