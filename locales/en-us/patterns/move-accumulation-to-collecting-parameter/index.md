---
title: Move Accumulation to Collecting Parameter
slug: move-accumulation-to-collecting-parameter
category: refactorings
kind: refactoring
summary: When a long method builds up a result in a local variable, pass that accumulator into smaller extracted methods as a parameter, so each one adds its part to the same collection.
aliases:
  - Collecting Parameter
tags:
  - refactoring
  - functions
  - decomposition
  - composite
related:
  - extract-function
  - long-function
  - composite
  - visitor
  - builder
  - replace-loop-with-pipeline
  - pure-function
  - split-loop
---

# Move Accumulation to Collecting Parameter

## Summary

Move Accumulation to Collecting Parameter breaks up a long method that accumulates a result (a list of errors, the lines of a report, a string of markup) by extracting its pieces into smaller methods and passing the accumulator to each of them as a parameter. Every extracted method adds its contribution to the same object, called the collecting parameter, instead of returning a partial result that the caller has to merge. Joshua Kerievsky described the refactoring in *Refactoring to Patterns* (2004); the underlying pattern, Collecting Parameter, comes from Kent Beck's *Smalltalk Best Practice Patterns* (1997).

## Motivation

[Extract Function](../extract-function/) is the usual way to shorten a [Long Function](../long-function/), and its default advice is to return values rather than mutate arguments. That advice works well for calculations that produce a single value. It gets awkward when the original method's job is to accumulate: it starts with an empty list or buffer, and dozens of lines each push something into it, often conditionally, often in loops, sometimes in recursive walks over a tree.

If you extract those pieces to return their results, you get one of two shapes:

- **Each extracted method returns its own collection,** and the caller concatenates them. That is fine for three flat sections. In a recursive walk over a deep tree it creates and copies an intermediate array at every node, and the merging code distracts from the logic.
- **Each method returns several things** (some lines and a count, some errors and a flag), which is the warning sign from Extract Function's mechanics that the fragment is tangled with its surroundings.

A collecting parameter solves both. The caller creates one accumulator and hands it down. Each method appends what it knows about and returns nothing (or returns the accumulator for chaining). The top-level method becomes a short list of named steps, as in Beck's Composed Method pattern, and recursion over a [Composite](../composite/) structure becomes natural: each node writes itself into the collector and passes it to its children.

Beck's original examples collected objects into a collection across a set of helper methods. Kerievsky's example in *Refactoring to Patterns* builds an XML string from a tree of tag nodes, collecting into a `StringBuffer`. The idea also appears in Fowler's [Notification](https://martinfowler.com/eaaDev/Notification.html) pattern, where validation code collects errors into a notification object rather than throwing on the first one.

The cost is that the extracted methods now have a [side effect](https://en.wikipedia.org/wiki/Side_effect_(computer_science)) on their argument. That is a real cost: such methods are less reusable than [pure functions](../pure-function/), their order matters, and a reader must know that a parameter is an output. Keep the scope tight, so the mutation is local to one operation, and the trade is usually worth it.

## Mechanics

1. **Identify the accumulation method** and its accumulator: the local variable that starts empty and receives results throughout the method. Make sure tests cover the full output.
2. **Choose the collector type.** An array, a string builder, or a small dedicated class. A dedicated class (such as `ValidationErrors` or `SlipWriter`) is worth it when appending involves formatting, indentation, or counting, because it gives that logic one home.
3. **Pick a fragment that contributes to the accumulator** and extract it into a method that takes the accumulator as a parameter and appends to it. Return `void`, or return the accumulator if chaining reads better.
4. **Replace the fragment with a call** that passes the accumulator. Run the tests.
5. **Repeat** for every other fragment until the original method is a sequence of calls on the collector.
6. **For a recursive structure,** move the collecting method onto the node type, so that each node appends its own contribution and then calls its children with the same collector.
7. **Keep the collector local to the operation.** Create it in the top-level method and return its final contents. Do not store it in a field or share it across calls.

## Example

A warehouse prints packing slips. Orders contain items and bundles, and bundles can contain other items and bundles (a gift box holding a set of mugs). The slip lists everything with indentation, flags items that are on backorder, and ends with a count of physical pieces to pick.

```typescript
type SlipEntry =
  | { kind: "item"; sku: string; name: string; quantity: number; backordered: boolean }
  | { kind: "bundle"; name: string; quantity: number; contents: SlipEntry[] };

interface PackingOrder {
  id: string;
  shipTo: string;
  entries: SlipEntry[];
}

export function packingSlip(order: PackingOrder): string {
  let out = `PACKING SLIP ${order.id}\nShip to: ${order.shipTo}\n\n`;
  let pieces = 0;
  let backorders = 0;

  for (const entry of order.entries) {
    if (entry.kind === "item") {
      out += `${entry.quantity} x ${entry.sku} ${entry.name}${entry.backordered ? " [BACKORDER]" : ""}\n`;
      if (entry.backordered) backorders++;
      else pieces += entry.quantity;
    } else {
      out += `${entry.quantity} x ${entry.name} (bundle)\n`;
      for (const child of entry.contents) {
        if (child.kind === "item") {
          const qty = child.quantity * entry.quantity;
          out += `    ${qty} x ${child.sku} ${child.name}${child.backordered ? " [BACKORDER]" : ""}\n`;
          if (child.backordered) backorders++;
          else pieces += qty;
        } else {
          out += `    (nested bundle ${child.name} not expanded)\n`;
        }
      }
    }
  }

  out += `\nPieces to pick: ${pieces}\n`;
  if (backorders > 0) out += `Backordered lines: ${backorders}\n`;
  return out;
}
```

The method accumulates three things at once (text, a piece count, a backorder count), duplicates the item-formatting logic for the two levels it knows about, and gives up on deeper nesting because writing a third level by hand was too much. Extracting the item logic to return a value would need to return a string and two numbers. A collecting parameter fits.

**Step 1: create a collector** that owns the output and the running totals, plus the indentation that the nested levels need.

```typescript
class SlipWriter {
  private readonly lines: string[] = [];
  private depth = 0;
  pieces = 0;
  backorders = 0;

  line(text: string): void {
    this.lines.push("    ".repeat(this.depth) + text);
  }

  indented(write: () => void): void {
    this.depth++;
    try {
      write();
    } finally {
      this.depth--;
    }
  }

  toString(): string {
    return this.lines.join("\n") + "\n";
  }
}
```

**Step 2: extract the per-entry logic,** passing the writer in. Each function appends its part and returns nothing. The bundle function calls back into the entry function, so recursion handles any depth. The quantity multiplier is passed down because a bundle of two gift boxes means twice the contents.

```typescript
function writeEntry(entry: SlipEntry, slip: SlipWriter, multiplier = 1): void {
  if (entry.kind === "item") writeItem(entry, slip, multiplier);
  else writeBundle(entry, slip, multiplier);
}

function writeItem(
  item: Extract<SlipEntry, { kind: "item" }>,
  slip: SlipWriter,
  multiplier: number,
): void {
  const qty = item.quantity * multiplier;
  slip.line(`${qty} x ${item.sku} ${item.name}${item.backordered ? " [BACKORDER]" : ""}`);
  if (item.backordered) slip.backorders++;
  else slip.pieces += qty;
}

function writeBundle(
  bundle: Extract<SlipEntry, { kind: "bundle" }>,
  slip: SlipWriter,
  multiplier: number,
): void {
  const qty = bundle.quantity * multiplier;
  slip.line(`${qty} x ${bundle.name} (bundle)`);
  slip.indented(() => {
    for (const child of bundle.contents) writeEntry(child, slip, qty);
  });
}
```

**Step 3: the top-level function becomes a composed method.** It creates the collector, delegates, and returns the result. The collector never escapes.

```typescript
export function packingSlip(order: PackingOrder): string {
  const slip = new SlipWriter();
  slip.line(`PACKING SLIP ${order.id}`);
  slip.line(`Ship to: ${order.shipTo}`);
  slip.line("");

  for (const entry of order.entries) writeEntry(entry, slip);

  slip.line("");
  slip.line(`Pieces to pick: ${slip.pieces}`);
  if (slip.backorders > 0) slip.line(`Backordered lines: ${slip.backorders}`);
  return slip.toString();
}
```

And the usage, with a bundle nested inside a bundle, which the old code could not print:

```typescript
console.log(
  packingSlip({
    id: "ORD-5120",
    shipTo: "Sam Okafor, 12 Harbor Rd, Portland, ME",
    entries: [
      { kind: "item", sku: "TEA-07", name: "Loose-leaf tea", quantity: 2, backordered: false },
      {
        kind: "bundle",
        name: "Holiday gift box",
        quantity: 2,
        contents: [
          { kind: "item", sku: "CARD-01", name: "Greeting card", quantity: 1, backordered: false },
          {
            kind: "bundle",
            name: "Mug pair",
            quantity: 1,
            contents: [{ kind: "item", sku: "MUG-01", name: "Ceramic mug", quantity: 2, backordered: true }],
          },
        ],
      },
    ],
  }),
);
// PACKING SLIP ORD-5120
// Ship to: Sam Okafor, 12 Harbor Rd, Portland, ME
//
// 2 x TEA-07 Loose-leaf tea
// 2 x Holiday gift box (bundle)
//     2 x CARD-01 Greeting card
//     2 x Mug pair (bundle)
//         4 x MUG-01 Ceramic mug [BACKORDER]
//
// Pieces to pick: 4
// Backordered lines: 1
```

Compare this with the alternative of returning values. `writeEntry` would return `{ lines: string[]; pieces: number; backorders: number }`, every bundle would merge its children's results and re-indent their lines, and the merging would be the largest part of the code. With the collector, each function says only what it contributes.

If the entry types were classes rather than a discriminated union, step 2 would move `writeTo(slip)` onto each class, exactly as Kerievsky does with his tag nodes. Each node writes itself and delegates to its children, which is the [Composite](../composite/) pattern with a collecting parameter threaded through it. When you need several unrelated operations over the same tree (slips, invoices, weight totals), a [Visitor](../visitor/) separates them from the node classes, and the visitor itself often plays the role of the collector.

## When to use

- **When a long method accumulates results and you want to split it** into named steps without making each step return partial results for the caller to merge.
- **When the accumulation crosses a recursive structure,** such as a tree of bundles, a document outline, or a menu hierarchy, and each node should contribute its part.
- **When you want all errors, not just the first.** Validation that collects every problem into a notification object gives users one complete list instead of fixing one field at a time.
- **When appending involves shared state,** such as indentation, separators, numbering, or running totals that a dedicated collector class can own.
- **When intermediate collections would be wasteful,** for example generating a large report or document where concatenating arrays at every level adds up.

## When to not use

- **When each piece naturally returns a value.** If extracted functions can return a number or a short array and the caller combines them in one line, returning values is simpler and keeps the functions pure. Prefer [Extract Function](../extract-function/) in its usual form.
- **When the accumulation is a simple transformation of a collection.** `items.filter(…).map(…)` or a `reduce` (a [fold](https://en.wikipedia.org/wiki/Fold_(higher-order_function))) says it better. See [Replace Loop with Pipeline](../replace-loop-with-pipeline/).
- **When the collector would outlive the operation.** A collecting parameter stored in a field, or shared between requests, becomes hidden mutable state with ordering bugs and concurrency hazards.
- **When callers would be surprised by mutation.** Public APIs that mutate an argument are easy to misuse. Keep collecting parameters inside a module, behind a function that creates the collector and returns the finished result.
- **When the result needs a complex, validated construction.** If the end product is an object with rules about which parts are required and in what order, a [Builder](../builder/) expresses those rules better than an open collector.

## Inverse refactoring

There is no named inverse. To reverse it, change each collecting method to return its contribution, then have callers combine the results, typically with spread syntax, `flatMap`, or a fold. This is worth doing when the pieces turn out to be independent and reusable, or when you want to test each one as a pure function without setting up a collector.

## Related patterns

- [Extract Function](../extract-function/): the basic move; this refactoring is Extract Function with an accumulator passed in instead of a value returned.
- [Long Function](../long-function/): the smell that usually prompts it.
- [Composite](../composite/): the tree structure that collecting parameters traverse most naturally.
- [Visitor](../visitor/): separates operations from a node hierarchy; a visitor often is the collector.
- [Builder](../builder/): a collector with rules about what is required, for constructing complex objects step by step.
- [Replace Loop with Pipeline](../replace-loop-with-pipeline/): the better choice when the accumulation is a plain filter, map, or reduce.
- [Pure Function](../pure-function/): what you give up in the extracted methods, and why the collector should stay local.
- [Split Loop](../split-loop/): untangles a loop that accumulates several unrelated things before you decide which ones need a collector.

## References and further reading

- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. The source of Move Accumulation to Collecting Parameter, with an example that builds XML from a tree of tag nodes. <https://martinfowler.com/books/r2p.html>
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997. Defines the Collecting Parameter and Composed Method patterns.
- Martin Fowler, "Notification", martinfowler.com, 2004. A collecting parameter for validation errors. <https://martinfowler.com/eaaDev/Notification.html>
- Martin Fowler, "Replacing Throwing Exceptions with Notification in Validations", martinfowler.com, 2014. <https://martinfowler.com/articles/replaceThrowWithNotification.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Extract Function and Replace Loop with Pipeline, the alternatives this refactoring sits between. <https://martinfowler.com/books/refactoring.html>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The Composite and Visitor patterns.
- Ward Cunningham's wiki, "Collecting Parameter". <https://wiki.c2.com/?CollectingParameter>
- Wikipedia, "Composite pattern". <https://en.wikipedia.org/wiki/Composite_pattern>
