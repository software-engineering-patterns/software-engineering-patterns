---
title: Extract Function
slug: extract-function
category: refactorings
kind: refactoring
summary: Take a fragment of code that does one recognizable thing, move it into its own function, and name that function after what the fragment is for.
aliases:
  - Extract Method
tags:
  - refactoring
  - readability
  - functions
  - decomposition
related:
  - inline-function
  - extract-variable
  - long-function
  - duplicated-code
  - replace-temp-with-query
  - split-phase
  - decompose-conditional
  - comments-code-smell
---

# Extract Function

## Summary

Extract Function takes a fragment of code that does one recognizable thing, moves it into a new function, and replaces the fragment with a call to that function. The new function is named after what the code is for, not how it does it. It is the most common [refactoring](https://en.wikipedia.org/wiki/Code_refactoring) there is, and it is how most long, tangled functions start to become readable. In the first edition of Martin Fowler's *Refactoring* it was called Extract Method, and most editors still use that name.

## Motivation

The best reason to extract a function is to separate intention from implementation. When you read a block of code and have to stop and work out what it does, that block deserves a name. Once it has one, the next reader sees the name, understands the purpose, and only dives into the body when they care about the details.

Fowler's rule of thumb in the second edition of *Refactoring* is to extract a fragment whenever you need effort to figure out what it does, even if the result is a one-line function. That surprises people who learned to fear small functions for performance or for "jumping around". Both fears are mostly outdated:

- **Performance.** Modern compilers and JavaScript engines [inline](https://en.wikipedia.org/wiki/Inline_expansion) small hot functions for you. A function call is almost never your bottleneck, and if a profiler says it is, you can inline that one call. See [Premature Optimization](../premature-optimization/).
- **Navigation.** Short functions only cost you navigation when they are badly named. A good name means you do not need to open the function at all. "Go to definition" handles the rest.

Typical signals that call for Extract Function:

- A [Long Function](../long-function/), where you need to scroll to understand it, or where blank lines and comments divide it into "paragraphs".
- A comment explaining what the next few lines do. The comment is usually the name the function should have had (see [Comments](../comments-code-smell/)).
- [Duplicated Code](../duplicated-code/), where the same fragment appears in two or more places. Extract once, call it twice.
- A conditional whose branches or condition are hard to read (see [Decompose Conditional](../decompose-conditional/)).
- A loop that does several things, where each body deserves its own name after [Split Loop](../split-loop/).
- Code that mixes levels of [abstraction](https://en.wikipedia.org/wiki/Abstraction_(computer_science)): business rules next to string formatting next to database calls.

Extract Function is also an enabling step. Many bigger refactorings, such as [Move Function](../move-function/), [Split Phase](../split-phase/), [Replace Temp with Query](../replace-temp-with-query/), and [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/), begin by pulling a fragment into its own function so it can be moved, reused, or overridden.

Kent Beck described the goal state as the Composed Method pattern in *Smalltalk Best Practice Patterns*: every method does one identifiable task, and every operation in it sits at the same level of abstraction. Extract Function is the move you repeat to get there.

## Mechanics

Do this in small steps, with tests passing after each one. If you have an [integrated development environment](https://en.wikipedia.org/wiki/Integrated_development_environment) with automated "Extract Function" support (Visual Studio Code, WebStorm, and most TypeScript-aware editors have it), let the tool do steps 2 to 5, then review what it produced.

1. **Create a new function and name it after its intent.** Ask "what does this do?", not "how does it do it?". If you cannot think of a good name, that is a sign the fragment is not a coherent unit; try a smaller or larger fragment. A placeholder name is fine for a minute, but rename it before you commit.
2. **Copy the fragment into the new function.** Leave the original in place for now.
3. **Look for variables that the fragment uses but does not declare.** These are local variables and parameters of the source function.
   - Variables the fragment only reads become parameters.
   - Variables declared only for use inside the fragment move into the new function.
   - A variable the fragment assigns and the caller uses afterward becomes the return value. If there is exactly one, return it. If there are several, that usually means the fragment does too much: pick a smaller fragment, or use [Replace Temp with Query](../replace-temp-with-query/) or [Split Variable](../split-variable/) first. Returning an object or tuple works as a last resort.
   - Watch for parameters the fragment mutates. Prefer returning a new value over mutating an argument.
4. **Compile.** In TypeScript with `strict` enabled, the type checker catches most missed variables immediately: anything you forgot is an "unknown name" error.
5. **Replace the original fragment with a call to the new function.** Assign the return value to the variable the caller needs.
6. **Run the tests.** The behavior must be exactly the same as before. Commit.
7. **Look for duplicates.** Search for other code that does the same thing, and replace it with a call to the new function using [Replace Inline Code with Function Call](../replace-inline-code-with-function-call/).

If step 3 turns into a long list of parameters and outputs, stop. The fragment is tangled with its surroundings. Back out, untangle first with [Slide Statements](../slide-statements/) to group related lines, or extract a smaller piece. Fowler's last-resort tool for a function that resists extraction because of its local variables is [Replace Function with Command](../replace-function-with-command/), which turns the locals into fields.

## Example

Here is a function that prints a receipt for an order in an online shop. It works, it has tests, and nobody enjoys reading it.

```typescript
interface LineItem {
  sku: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
}

interface Order {
  id: string;
  customerName: string;
  placedAt: Date;
  items: LineItem[];
  couponCode?: string;
  shippingCountry: string;
}

export function printReceipt(order: Order): string {
  const lines: string[] = [];

  // header
  lines.push("==============================");
  lines.push(`Receipt for order ${order.id}`);
  lines.push(`Customer: ${order.customerName}`);
  lines.push(`Date: ${order.placedAt.toISOString().slice(0, 10)}`);
  lines.push("==============================");

  // items and subtotal
  let subtotal = 0;
  for (const item of order.items) {
    const lineTotal = item.quantity * item.unitPriceCents;
    subtotal += lineTotal;
    lines.push(
      `${item.quantity} x ${item.description.padEnd(20)} ${(lineTotal / 100).toFixed(2)}`,
    );
  }

  // discount: 10% off with SAVE10, capped at $25
  let discount = 0;
  if (order.couponCode === "SAVE10") {
    discount = Math.min(Math.round(subtotal * 0.1), 2_500);
  }

  // shipping: free over $50 domestic, flat $15 international
  let shipping = 0;
  if (order.shippingCountry !== "US") {
    shipping = 1_500;
  } else if (subtotal - discount < 5_000) {
    shipping = 599;
  }

  const total = subtotal - discount + shipping;
  lines.push(`Subtotal: ${(subtotal / 100).toFixed(2)}`);
  if (discount > 0) lines.push(`Discount: -${(discount / 100).toFixed(2)}`);
  lines.push(`Shipping: ${(shipping / 100).toFixed(2)}`);
  lines.push(`Total: ${(total / 100).toFixed(2)}`);
  return lines.join("\n");
}
```

The comments are doing the work that names should do, and the money formatting `(x / 100).toFixed(2)` appears five times. Let's extract in steps, running the tests after each.

**Step 1: no local variables.** The header uses only `order` and `lines`. Rather than passing `lines` in and mutating it, have the new function return its own lines.

```typescript
function receiptHeader(order: Order): string[] {
  return [
    "==============================",
    `Receipt for order ${order.id}`,
    `Customer: ${order.customerName}`,
    `Date: ${order.placedAt.toISOString().slice(0, 10)}`,
    "==============================",
  ];
}
```

**Step 2: a duplicated expression.** Formatting money is one line, but it appears five times and its intent is not obvious at a glance. A one-line function is fine.

```typescript
function formatMoney(cents: number): string {
  return (cents / 100).toFixed(2);
}
```

**Step 3: a variable that is read.** The discount rule reads `subtotal` and `order.couponCode` and produces one value. Read-only inputs become parameters; the single assigned value becomes the return value.

```typescript
const SAVE10_RATE = 0.1;
const SAVE10_CAP_CENTS = 2_500;

function discountFor(couponCode: string | undefined, subtotalCents: number): number {
  if (couponCode !== "SAVE10") return 0;
  return Math.min(Math.round(subtotalCents * SAVE10_RATE), SAVE10_CAP_CENTS);
}

function shippingFor(country: string, discountedSubtotalCents: number): number {
  if (country !== "US") return 1_500;
  return discountedSubtotalCents < 5_000 ? 599 : 0;
}
```

**Step 4: a loop that does two things.** The item loop both accumulates the subtotal and formats lines. Extracting it as is would need two outputs, which is the warning sign from the mechanics. So first apply [Split Loop](../split-loop/), then extract each half. The subtotal becomes a query, which also lets you drop the mutable `let`.

```typescript
function lineTotal(item: LineItem): number {
  return item.quantity * item.unitPriceCents;
}

function subtotalOf(items: readonly LineItem[]): number {
  return items.reduce((sum, item) => sum + lineTotal(item), 0);
}

function itemLines(items: readonly LineItem[]): string[] {
  return items.map(
    (item) => `${item.quantity} x ${item.description.padEnd(20)} ${formatMoney(lineTotal(item))}`,
  );
}
```

**After.** The top-level function now reads like the table of contents of a receipt.

```typescript
export function printReceipt(order: Order): string {
  const subtotal = subtotalOf(order.items);
  const discount = discountFor(order.couponCode, subtotal);
  const shipping = shippingFor(order.shippingCountry, subtotal - discount);
  const total = subtotal - discount + shipping;

  return [
    ...receiptHeader(order),
    ...itemLines(order.items),
    ...totalsLines({ subtotal, discount, shipping, total }),
  ].join("\n");
}

function totalsLines(t: { subtotal: number; discount: number; shipping: number; total: number }): string[] {
  return [
    `Subtotal: ${formatMoney(t.subtotal)}`,
    ...(t.discount > 0 ? [`Discount: -${formatMoney(t.discount)}`] : []),
    `Shipping: ${formatMoney(t.shipping)}`,
    `Total: ${formatMoney(t.total)}`,
  ];
}
```

And the usage is unchanged, which is the point: callers and tests never notice.

```typescript
const receipt = printReceipt({
  id: "ORD-1042",
  customerName: "Dana Reyes",
  placedAt: new Date("2026-03-14T10:22:00Z"),
  items: [
    { sku: "MUG-01", description: "Ceramic mug", quantity: 2, unitPriceCents: 1_250 },
    { sku: "TEA-07", description: "Loose-leaf tea", quantity: 1, unitPriceCents: 1_899 },
  ],
  couponCode: "SAVE10",
  shippingCountry: "US",
});
console.log(receipt);
```

Notice what you gained beyond readability. The discount and shipping rules are now [pure functions](../pure-function/) that you can [unit test](https://en.wikipedia.org/wiki/Unit_testing) directly, without building a full order and parsing a string. The pricing math is separated from the formatting, which is the first step toward [Split Phase](../split-phase/): one phase calculates a receipt model, a second renders it as text, HTML, or a PDF. And a product manager asking "how is shipping calculated?" can now be shown a five-line function.

## When to use

- **When you have to read a fragment twice to understand it.** If a comment explains what a block does, extract the block and use the comment as the function name.
- **When a function does several things in sequence.** Extract each step so the parent reads as a short list of named steps. See [Long Function](../long-function/).
- **When the same fragment appears in more than one place.** Extract once and call it from each place to remove [Duplicated Code](../duplicated-code/).
- **When you want to test a piece of logic on its own.** A pure, extracted calculation is far easier to test than the same lines buried inside a handler.
- **When you are preparing a bigger change.** Extracting the part you need to change isolates it, so the next refactoring or feature touches one small function.

## When to not use


- **When you cannot find a good name.** A function called `doStuff`, `processPart2`, or `helper` hides code without explaining it. That is worse than leaving it inline. Look for a different boundary, or leave it alone until the domain is clearer. See [Mysterious Name](../mysterious-name/).
- **When the body already says it as clearly as a name would.** Extracting `order.items.length === 0` into `hasNoItems(order)` can help; extracting `a + b` into `add(a, b)` does not. The test is whether a reader has to think to understand the inline code.
- **When the fragment is tangled with its surroundings.** If the extraction needs five parameters and returns three values, you are moving the tangle rather than removing it. Untangle first, or extract a smaller piece. A [Long Parameter List](../long-parameter-list/) is the visible symptom.
- **When you would scatter a single concept.** Chopping a cohesive 15-line algorithm into five three-line functions that only make sense together forces the reader to reassemble it. Extract along lines of meaning, not line counts.
- **When there are no tests and no reliable tool.** Manual extraction in a dynamically typed codebase without tests can silently change behavior: a missed variable, a changed evaluation order, a lost early `return`. Get the code under test first, as Michael Feathers describes in *Working Effectively with Legacy Code*, or use your editor's automated refactoring.
- **When the fragment has early exits.** A `return`, `break`, or `continue` in the middle of the fragment changes control flow in the caller. You can still extract, but you need to translate the exit into a return value the caller checks, which is often a sign to restructure with [Replace Nested Conditional with Guard Clauses](../replace-nested-conditional-with-guard-clauses/) first.
- **On a genuine hot path where measurement says the call matters.** Rare in TypeScript, but possible in tight numeric loops in some engines. Measure first.

## Inverse refactoring

[Inline Function](../inline-function/) is the exact inverse. Use it when a function's body is as clear as its name, when indirection has piled up into a chain of functions that just delegate to each other, or as a temporary step: inline a badly split group of functions back into one, then extract again along better boundaries. That inline-then-re-extract move is often the fastest way to fix a previous round of over-eager extraction.

## Related patterns

- [Inline Function](../inline-function/): the inverse; undo an extraction that did not earn its keep.
- [Extract Variable](../extract-variable/): the lighter-weight sibling, naming an expression locally instead of creating a function.
- [Long Function](../long-function/): the code smell Extract Function treats most often.
- [Duplicated Code](../duplicated-code/): extract the shared fragment once and call it from every place it appeared.
- [Comments](../comments-code-smell/): a comment describing a block is usually a function name waiting to happen.
- [Replace Temp with Query](../replace-temp-with-query/): turns temporary variables into functions, which removes the locals that make extraction awkward.
- [Split Phase](../split-phase/): a larger restructuring built from several extractions, separating calculation from presentation.
- [Decompose Conditional](../decompose-conditional/): Extract Function applied to the condition and each branch of an `if`.
- [Change Function Declaration](../change-function-declaration/): rename or reshape the extracted function once its role is clearer.
- [Single Responsibility Principle](../single-responsibility-principle/): the design principle that small, well-named functions put into practice at the smallest scale.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 6 opens with Extract Function, including its mechanics and the "intention versus implementation" rationale. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Extract Function", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/extractFunction.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original "Extract Method" entry.
- Martin Fowler, "FunctionLength", martinfowler.com, 2016. Fowler's argument for small functions named after their intent. <https://martinfowler.com/bliki/FunctionLength.html>
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997. Introduces the Composed Method pattern that Extract Function produces.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. The "Compose Method" refactoring builds on repeated extraction.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, chapter 3, "Functions".
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. How to get untested code under test so extraction is safe.
- William F. Opdyke, *Refactoring Object-Oriented Frameworks*, PhD thesis, University of Illinois at Urbana-Champaign, 1992. Early formal treatment of behavior-preserving refactorings.
- Visual Studio Code documentation, "Refactoring", including Extract Method and Extract Function for TypeScript. <https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia, "Code refactoring". <https://en.wikipedia.org/wiki/Code_refactoring>
