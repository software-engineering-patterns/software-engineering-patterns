---
title: Conditional Complexity
slug: conditional-complexity
category: code-smells
kind: code-smell
summary: Branching logic that has grown so large, nested, or tangled that nobody can tell which path runs for a given input without tracing it by hand.
aliases:
  - Complex Conditional
  - Conditional Sprawl
tags:
  - refactoring
  - complexity
  - readability
  - maintainability
  - polymorphism
related:
  - replace-conditional-logic-with-strategy
  - replace-conditional-with-polymorphism
  - decompose-conditional
  - replace-nested-conditional-with-guard-clauses
  - introduce-null-object
  - repeated-switches
  - arrow-code
  - combinatorial-explosion
---

# Conditional Complexity

## Summary

Conditional Complexity is the smell of branching logic that has outgrown its container. A function that started with one `if` now carries a dozen, nested three deep, each guarding a special case someone added under deadline. Joshua Kerievsky named the smell in *Refactoring to Patterns* and paired it with refactorings that move the variation out of the conditionals and into objects: strategies, states, decorators, and null objects. The fix is rarely "fewer features"; it is giving each variation a place of its own so the decision about which one applies is made once, plainly.

## Symptoms

- A single function holds a long chain of `if`/`else if` or a `switch` with many cases, and several of those cases contain their own nested conditionals.
- Boolean expressions combine three or more conditions with `&&`, `||`, and `!`, and you need a pen to work out when they are true.
- The same flag or type field is tested at several points in one function, because behavior for that variant is scattered between steps.
- New requirements arrive as "add another branch here", and every change touches the same function.
- Tests for the function are numerous, repetitive, and still leave you unsure whether every path is covered.
- Static analysis reports high [cyclomatic complexity](https://en.wikipedia.org/wiki/Cyclomatic_complexity) (the number of independent paths through the code) or high cognitive complexity for the function.
- Code review comments ask "what happens when the customer is a member *and* the parcel is hazardous?" and the author has to run the code to answer.

Conditional Complexity overlaps with several neighbors, and naming the right one points to the right fix. [Repeated Switches](../repeated-switches/) is about the *same* switch appearing in many functions; Conditional Complexity is about one place where the branching itself is too dense. [Arrow Code](../arrow-code/) describes the visual shape of deep nesting; it is one common symptom of Conditional Complexity, which can also appear as long flat chains or tangled boolean expressions. [Combinatorial Explosion](../combinatorial-explosion/) is the class-level version, where variations multiply into many near-duplicate methods or classes instead of branches. A [Flag Argument](../flag-argument/) is often the doorway through which a new branch enters a function. And [Long Function](../long-function/) frequently travels with this smell, because conditionals are the easiest thing to keep appending to.

## Why it hurts

**It is hard to read.** Each branch doubles the number of possible paths a reader must keep in mind. Nesting multiplies them. A function with ten independent decisions has, in principle, over a thousand paths, and the reader has no way to know which combinations the author actually considered.

**It is hard to change safely.** When behavior for one variant is spread across several branches, changing that variant means finding every branch that mentions it. Miss one and you ship a half-applied rule. Adding a variant means reading the whole function to see where it should be handled, which violates the [Open-Closed Principle](../open-closed-principle/): you cannot extend the behavior without modifying the code that already works.

**It is hard to test.** Path coverage grows exponentially with independent decisions. Teams respond by testing the common paths and hoping, and the bugs live in the combinations nobody wrote down.

**It hides the domain.** A chain of conditions on `customer.tier`, `order.region`, and `item.category` usually encodes real business concepts: pricing policies, shipping rules, account states. Buried in branches, those concepts have no names, no documentation, and no single home. The business vocabulary disappears into syntax.

**It attracts more of itself.** The cheapest way to add a special case to a function full of special cases is another `if`. Every addition lowers the bar for the next one, which is why this smell grows steadily rather than appearing all at once.

## Causes

- **Incremental feature work.** Each requirement is small and urgent, and a new branch is the smallest change that satisfies it. No single commit looks wrong.
- **Type codes instead of types.** A string or enum field such as `kind: "standard" | "express" | "freight"` invites code to switch on it, and every switch grows when a new kind arrives. See [Primitive Obsession](../primitive-obsession/).
- **Missing state modeling.** An object that moves through a lifecycle (draft, submitted, approved, shipped) but stores its state as a field ends up with "if status is X and Y then" checks everywhere. The [State](../state/) pattern or a [Finite-State Machine](../finite-state-machine/) would make the transitions explicit.
- **Null checks.** Code that must defend against a missing collaborator at every step grows `if (x != null)` guards that a [Null Object](../null-object/) would remove.
- **Optional embellishments.** Features that wrap core behavior only sometimes (logging, discounts, gift wrapping) get expressed as `if (enabled)` blocks around the core logic rather than as [Decorator](../decorator/) layers.
- **Fear of indirection.** Developers sometimes avoid polymorphism because "it is harder to follow", and end up with something harder still.

## Example

Here is a shipping quote function from an online store. It began with two carriers and a flat rate. Two years later it looks like this.

```typescript
type ShippingMethod = "standard" | "express" | "freight";
type Region = "domestic" | "eu" | "international";

interface Parcel {
  weightKg: number;
  hazardous: boolean;
  oversize: boolean;
}

interface QuoteRequest {
  method: ShippingMethod;
  region: Region;
  parcel: Parcel;
  memberTier: "none" | "silver" | "gold";
  promoCode?: string;
}

function quoteShippingCents(req: QuoteRequest): number {
  let cost = 0;
  if (req.method === "standard") {
    if (req.parcel.hazardous) {
      throw new Error("Standard shipping cannot carry hazardous goods");
    }
    if (req.region === "domestic") {
      cost = req.parcel.weightKg <= 2 ? 499 : 499 + Math.ceil(req.parcel.weightKg - 2) * 150;
    } else if (req.region === "eu") {
      cost = 1299 + Math.ceil(req.parcel.weightKg) * 200;
    } else {
      cost = 2499 + Math.ceil(req.parcel.weightKg) * 350;
    }
    if (req.memberTier === "gold" || (req.memberTier === "silver" && req.region === "domestic")) {
      cost = 0;
    }
  } else if (req.method === "express") {
    if (req.parcel.hazardous && req.region !== "domestic") {
      throw new Error("Express hazardous shipping is domestic only");
    }
    cost = req.region === "domestic" ? 1499 : req.region === "eu" ? 2999 : 5999;
    cost += Math.ceil(req.parcel.weightKg) * (req.region === "international" ? 500 : 250);
    if (req.parcel.hazardous) cost += 2000;
    if (req.memberTier === "gold") cost = Math.round(cost * 0.5);
  } else {
    if (req.parcel.weightKg < 30) {
      throw new Error("Freight requires at least 30 kg");
    }
    cost = 9999 + Math.ceil(req.parcel.weightKg) * 80;
    if (req.parcel.hazardous) cost += 5000;
  }
  if (req.parcel.oversize && req.method !== "freight") {
    cost += 1500;
  }
  if (req.promoCode === "FREESHIP" && req.method === "standard" && req.region === "domestic") {
    cost = 0;
  }
  return cost;
}
```

Every line here is a reasonable business rule. Together they form a function where the gold-member discount, the hazardous surcharge, and the oversize fee are each decided in two or three places, and where the ordering of the final `if` blocks matters in ways nobody wrote down. (Does `FREESHIP` cancel the oversize fee? Here it does, by accident of ordering.) Adding a fourth method, say same-day courier, means reading all of it.

The refactored version gives each shipping method its own [Strategy](../strategy/) and expresses cross-cutting adjustments as an ordered list of small, named rules.

```typescript
class ShippingNotAvailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ShippingNotAvailableError";
  }
}

interface ShippingRate {
  readonly method: ShippingMethod;
  /** Throws ShippingNotAvailableError when the method cannot carry this parcel. */
  baseCents(region: Region, parcel: Parcel): number;
}

const perKg = (weightKg: number, cents: number): number => Math.ceil(weightKg) * cents;

const standardRate: ShippingRate = {
  method: "standard",
  baseCents(region, parcel) {
    if (parcel.hazardous) {
      throw new ShippingNotAvailableError("Standard shipping cannot carry hazardous goods");
    }
    switch (region) {
      case "domestic":
        return 499 + perKg(Math.max(0, parcel.weightKg - 2), 150);
      case "eu":
        return 1299 + perKg(parcel.weightKg, 200);
      case "international":
        return 2499 + perKg(parcel.weightKg, 350);
    }
  },
};

const expressRate: ShippingRate = {
  method: "express",
  baseCents(region, parcel) {
    if (parcel.hazardous && region !== "domestic") {
      throw new ShippingNotAvailableError("Express hazardous shipping is domestic only");
    }
    const base = { domestic: 1499, eu: 2999, international: 5999 }[region];
    const perKgCents = region === "international" ? 500 : 250;
    return base + perKg(parcel.weightKg, perKgCents) + (parcel.hazardous ? 2000 : 0);
  },
};

const freightRate: ShippingRate = {
  method: "freight",
  baseCents(_region, parcel) {
    if (parcel.weightKg < 30) {
      throw new ShippingNotAvailableError("Freight requires at least 30 kg");
    }
    return 9999 + perKg(parcel.weightKg, 80) + (parcel.hazardous ? 5000 : 0);
  },
};

const rates: Record<ShippingMethod, ShippingRate> = {
  standard: standardRate,
  express: expressRate,
  freight: freightRate,
};

/** An adjustment sees the request and the running total, and returns the new total. */
interface Adjustment {
  readonly name: string;
  apply(req: QuoteRequest, cents: number): number;
}

const adjustments: readonly Adjustment[] = [
  {
    name: "member benefit",
    apply: (req, cents) => {
      if (req.method === "standard" && req.memberTier === "gold") return 0;
      if (req.method === "standard" && req.memberTier === "silver" && req.region === "domestic") return 0;
      if (req.method === "express" && req.memberTier === "gold") return Math.round(cents * 0.5);
      return cents;
    },
  },
  {
    name: "oversize surcharge",
    apply: (req, cents) => (req.parcel.oversize && req.method !== "freight" ? cents + 1500 : cents),
  },
  {
    name: "FREESHIP promotion",
    apply: (req, cents) =>
      req.promoCode === "FREESHIP" && req.method === "standard" && req.region === "domestic" ? 0 : cents,
  },
];

export function quoteShippingCents(req: QuoteRequest): number {
  const base = rates[req.method].baseCents(req.region, req.parcel);
  return adjustments.reduce((cents, adjustment) => adjustment.apply(req, cents), base);
}
```

And the caller is unchanged in shape:

```typescript
const quote = quoteShippingCents({
  method: "express",
  region: "domestic",
  parcel: { weightKg: 3.2, hazardous: false, oversize: true },
  memberTier: "gold",
});
console.log(`Express quote: ${(quote / 100).toFixed(2)}`); // (1499 + 1000) * 0.5 + 1500 = 2750 cents
```

A few things changed beyond moving code around. Each method's pricing now lives in one object you can read in isolation and test with a handful of cases. The `switch` on `region` inside `standardRate` is exhaustive over a union type, so TypeScript's strict mode flags a missing return if someone adds a new region. The ordering question that was implicit before is now explicit: adjustments run in list order, the list has names, and a reviewer can see that member benefits come before the oversize fee and the promotion comes last, exactly as the old function behaved. Because this is a refactoring, it preserves that behavior; if the business decides gold members should not pay the oversize fee either, that is now a one-line reordering instead of an archaeology project. A new method such as same-day courier is a new `ShippingRate` plus one entry in `rates`; the `Record<ShippingMethod, ShippingRate>` type refuses to compile until you add it.

Notice what did *not* happen: there are still conditionals. The goal was never zero `if` statements. It was to give each decision one home and a name, and to keep each remaining conditional short enough to read at a glance.

## Refactorings that help

Start with the cheapest refactoring that clarifies the code, and reach for patterns only when the variation is real and recurring.

- [Decompose Conditional](../decompose-conditional/): extract the condition and each branch into well-named functions. Often enough on its own for a dense boolean expression, and a good first step before anything larger.
- [Consolidate Conditional Expression](../consolidate-conditional-expression/): merge several checks that lead to the same result into one named condition.
- [Replace Nested Conditional with Guard Clauses](../replace-nested-conditional-with-guard-clauses/): handle the unusual cases first and return early, flattening [Arrow Code](../arrow-code/) so the main path reads straight down.
- [Replace Conditional Logic with Strategy](../replace-conditional-logic-with-strategy/): Kerievsky's main remedy when the branches choose among variants of one algorithm, as in the shipping example.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): Fowler's version, where the variation belongs to the type of an object you already have. Pair it with [Replace Type Code with Subclasses](../replace-type-code-with-subclasses/) when the type is currently a string or enum.
- [Introduce Null Object](../introduce-null-object/): remove repeated null checks by giving the "nothing here" case an object with do-nothing behavior.
- Model lifecycle-driven branching with the [State](../state/) pattern or an explicit [Finite-State Machine](../finite-state-machine/). Kerievsky calls this "Replace State-Altering Conditionals with State".
- Wrap optional add-on behavior with [Decorator](../decorator/), which Kerievsky describes as "Move Embellishment to Decorator".
- When business users own the rules and they change often, consider a [Specification](../specification/) for composable predicates, or a [Rules Engine](../rules-engine/) or a [decision table](https://en.wikipedia.org/wiki/Decision_table) kept as data.

## When to use

Tolerating the smell is a reasonable choice in these situations:

- The conditional is long but flat and maps one input to one output, such as a `switch` from an error code to a message. A lookup table or plain `switch` is clearer than a class hierarchy.
- The branching lives in a single, well-tested function that rarely changes. Refactoring stable code to patterns buys little and risks regressions.
- The code sits at a system boundary (parsing a request, dispatching a CLI command, mapping a database row) where one central switch is the honest place to make the decision. A factory that picks a strategy is itself a conditional, and that is fine.
- You are prototyping and the variations are not yet known. Wait until the third or fourth variant shows you the real axis of change before introducing abstractions; premature strategies become [Speculative Generality](../speculative-generality/).
- Performance-critical inner loops where measured overhead from dynamic dispatch matters. This is rarer than people assume, so measure first.

## When to not use

The smell must be fixed, not tolerated, in these situations:

- The same function changes in most releases, and each change adds a branch. That is the clearest sign the variation deserves its own home.
- Bugs keep appearing in combinations of conditions, or reviewers cannot answer "what happens when X and Y?" without running the code.
- The same type code or status field is tested in several places within the function, or across functions (at which point you also have [Repeated Switches](../repeated-switches/)).
- The conditional encodes an object's lifecycle and illegal transitions are possible. Model the states explicitly, ideally so that [illegal states are unrepresentable](../make-illegal-states-unrepresentable/).
- Tests require large, repetitive setup to reach a single branch, so coverage is low and getting lower.
- Different teams or business owners are responsible for different branches, so the function has become a merge-conflict hot spot.

## Related patterns

- [Repeated Switches](../repeated-switches/): the same conditional duplicated across functions; Conditional Complexity is one dense conditional in one place.
- [Arrow Code](../arrow-code/): the deep-nesting shape that Conditional Complexity often takes; guard clauses fix the shape.
- [Combinatorial Explosion](../combinatorial-explosion/): variations multiplied into many methods or classes rather than many branches.
- [Long Function](../long-function/): commonly co-occurs, because branches are the easiest thing to append.
- [Flag Argument](../flag-argument/): a boolean parameter that forces a branch inside the callee, often how the complexity starts.
- [Strategy](../strategy/): the pattern most often extracted from a complex conditional that chooses an algorithm.
- [State](../state/): the pattern to extract when the branches depend on an object's lifecycle.
- [Open-Closed Principle](../open-closed-principle/): the principle that complex conditionals usually violate.

## References and further reading

- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Names the Conditional Complexity smell and catalogs Replace Conditional Logic with Strategy, Move Embellishment to Decorator, Replace State-Altering Conditionals with State, and Introduce Null Object.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. The chapter on simplifying conditional logic covers Decompose Conditional, guard clauses, and Replace Conditional with Polymorphism. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Replace Conditional with Polymorphism", Refactoring catalog. <https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html>
- Martin Fowler, "FlagArgument", martinfowler.com, 2011. <https://martinfowler.com/bliki/FlagArgument.html>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The Strategy, State, and Decorator patterns.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. Exercises on conditional-heavy smells and their cures.
- Thomas J. McCabe, "A Complexity Measure", *IEEE Transactions on Software Engineering*, SE-2(4), 1976. The origin of cyclomatic complexity. <https://doi.org/10.1109/TSE.1976.233837>
- G. Ann Campbell, "Cognitive Complexity: A new way of measuring understandability", SonarSource white paper, 2018. A metric that penalizes nesting more heavily than cyclomatic complexity does.
- TypeScript Handbook, "Narrowing", including exhaustiveness checking with `never`. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, "Code smell". <https://en.wikipedia.org/wiki/Code_smell>
