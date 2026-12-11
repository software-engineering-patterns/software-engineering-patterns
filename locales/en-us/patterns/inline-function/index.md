---
title: Inline Function
slug: inline-function
category: refactorings
kind: refactoring
summary: Replace calls to a function with the function's body, then delete the function, when the body is as clear as the name or the indirection no longer earns its keep.
aliases:
  - Inline Method
tags:
  - refactoring
  - readability
  - functions
  - indirection
related:
  - extract-function
  - inline-variable
  - lazy-element
  - middle-man
  - remove-middle-man
  - inline-class
  - change-function-declaration
  - speculative-generality
---

# Inline Function

## Summary

Inline Function replaces every call to a function with the body of that function and then deletes the function. You use it when a function's name tells the reader nothing that its body does not already say, when a chain of functions only delegates to the next one, or as a temporary step to regroup badly split code before extracting it again. It is the inverse of [Extract Function](../extract-function/), and in the first edition of Martin Fowler's *Refactoring* it was called Inline Method.

## Motivation

Small, well-named functions are usually a gift to the reader. Each name explains intent, and you only open the body when you care about the details. But indirection has a price. Every function is one more name to learn, one more hop in "go to definition", and one more place where a reader wonders whether something subtle is going on. When a function's body is already as clear as its name, the function costs more than it gives back, and you should fold it into its callers.

Fowler gives three main reasons to inline in the second edition of *Refactoring*:

- **The body is as clear as the name.** A function named `isPaid(order)` whose body is `order.status === "paid"` adds a hop without adding meaning. If the expression reads well on its own, let it stand on its own.
- **Indirection has piled up.** Code that evolved through several rounds of change often ends up with functions that call functions that call functions, each layer passing its arguments straight through. Readers have to walk the chain to find the one line that does work. This is the [Lazy Element](../lazy-element/) smell at the function level, and at the class level it becomes [Middle Man](../middle-man/).
- **You want to regroup.** Sometimes a set of functions is split along the wrong lines. The quickest fix is to inline them all into one big function, look at the whole, and then [extract](../extract-function/) again along better boundaries. Kent Beck calls the first half of this move "One Pile" in *Tidy First?*: when the pieces are confusing, put them back together before you split them again.

Inlining is also a common cleanup after other refactorings. If you used [Change Function Declaration](../change-function-declaration/) with a migration wrapper, the old function becomes a thin forwarder, and Inline Function is how you remove it once callers move over. If an abstraction was added for a future that never arrived, inlining it is a direct answer to [Speculative Generality](../speculative-generality/).

Note that this is a source-level refactoring for human readers. It has little to do with performance. Compilers and JavaScript engines already perform [inline expansion](https://en.wikipedia.org/wiki/Inline_expansion) on hot call sites, so you rarely gain speed by inlining by hand. Inline for clarity, and measure before you inline for speed.

## Mechanics

Work in small steps and run the tests after each one. Some editors, such as JetBrains WebStorm, offer an automated "Inline" action for functions that handles the simple cases, but you should still understand what it does so you can review the result.

1. **Check that the function is not polymorphic.** If it is a method that a subclass overrides, or an implementation of an interface that callers reach through the interface, you cannot inline it: the call site does not know which body will run. Inline only functions with exactly one implementation.
2. **Find all the callers.** Use your editor's "find all references" rather than a text search, because a text search misses calls through aliases and finds unrelated functions that share the name. If the function is exported from a published package, you do not control every caller; see the "When to not use" list below.
3. **Replace each call with the body.** Substitute arguments for parameters as you go. If a parameter is used more than once and the argument is an expression with side effects or real cost, assign it to a local variable first so it is evaluated exactly once.
4. **Test after each replacement.** You do not have to inline every call in one sitting. Inlining one call at a time and committing between them keeps each step trivially reviewable.
5. **Remove the function definition** once no callers remain. Run the tests again.

Several things make the substitution harder, and each deserves a moment of care:

- **Early returns.** A `return` in the middle of the function body would return from the caller once inlined. Restructure the body into a single expression or a conditional assignment first, or decide that the function is not a good candidate.
- **Recursion.** A recursive function cannot be inlined into itself; leave it as a function.
- **`this` and closures.** A method body refers to `this`, and a nested function may capture local variables. When you move the body into a caller in another class or module, those references need rewriting, and private members may not be reachable from there at all.
- **Evaluation order.** A function call evaluates all its arguments before running the body. After inlining, an argument expression may run later, or not at all if it ends up on the right side of `&&`. That only matters when the arguments have side effects, which is a good reason to check.

If the body is complex enough that these issues pile up, Fowler's advice is to stop: a function that is hard to inline is probably a function that deserves to exist.

## Example

Here is part of a fulfillment service in a warehouse system. It has grown through several pull requests, each adding a small helper, and now reading `release` means opening five functions to find two lines of logic.

```typescript
type OrderStatus = "pending" | "paid" | "shipped" | "canceled";

interface OrderLine {
  sku: string;
  quantity: number;
}

interface Order {
  id: string;
  status: OrderStatus;
  onHold: boolean;
  warehouseId: string;
  lines: OrderLine[];
}

interface InventoryClient {
  reserve(warehouseId: string, sku: string, quantity: number): Promise<void>;
}

export class FulfillmentService {
  constructor(private readonly inventory: InventoryClient) {}

  async release(order: Order): Promise<boolean> {
    if (!this.canRelease(order)) return false;
    await this.reserveStock(order);
    return true;
  }

  private canRelease(order: Order): boolean {
    return this.isReleasable(order);
  }

  private isReleasable(order: Order): boolean {
    return this.isPaid(order) && this.isNotOnHold(order);
  }

  private isPaid(order: Order): boolean {
    return order.status === "paid";
  }

  private isNotOnHold(order: Order): boolean {
    return !order.onHold;
  }

  private async reserveStock(order: Order): Promise<void> {
    await this.doReserve(order.warehouseId, order.lines);
  }

  private async doReserve(warehouseId: string, lines: OrderLine[]): Promise<void> {
    for (const line of lines) {
      await this.inventory.reserve(warehouseId, line.sku, line.quantity);
    }
  }
}
```

Some of these functions earn their names and some do not. `canRelease` is a pure pass-through to `isReleasable`. `isPaid` and `isNotOnHold` wrap expressions that already read like English. `doReserve` is a classic "do" helper that `reserveStock` forwards to without adding anything.

**Step 1: inline the pass-through.** `canRelease` has one caller and is not overridden (it is private, and the class is not designed for subclassing). Replace the call with its body, run the tests, and delete it.

```typescript
async release(order: Order): Promise<boolean> {
  if (!this.isReleasable(order)) return false;
  await this.reserveStock(order);
  return true;
}
```

**Step 2: inline the trivial predicates.** Replace each call inside `isReleasable` with the expression it wraps. Neither argument has side effects, so evaluation order does not matter.

```typescript
private isReleasable(order: Order): boolean {
  return order.status === "paid" && !order.onHold;
}
```

Notice that we kept `isReleasable`. It combines two rules into one business concept, "this order may leave the warehouse", and that concept is likely to grow (fraud checks, address validation). The name says something the body does not.

**Step 3: inline the forwarder.** `doReserve` takes the order's pieces as separate parameters. When you inline it, substitute `order.warehouseId` and `order.lines` for the parameters.

```typescript
export class FulfillmentService {
  constructor(private readonly inventory: InventoryClient) {}

  async release(order: Order): Promise<boolean> {
    if (!this.isReleasable(order)) return false;
    await this.reserveStock(order);
    return true;
  }

  private isReleasable(order: Order): boolean {
    return order.status === "paid" && !order.onHold;
  }

  private async reserveStock(order: Order): Promise<void> {
    for (const line of order.lines) {
      await this.inventory.reserve(order.warehouseId, line.sku, line.quantity);
    }
  }
}
```

Callers see no difference, which is how a refactoring should feel from the outside:

```typescript
const inventory: InventoryClient = {
  async reserve(warehouseId, sku, quantity) {
    console.log(`reserve ${quantity} x ${sku} in ${warehouseId}`);
  },
};

const service = new FulfillmentService(inventory);
const released = await service.release({
  id: "ORD-2201",
  status: "paid",
  onHold: false,
  warehouseId: "WH-EAST",
  lines: [
    { sku: "BOLT-M8", quantity: 200 },
    { sku: "NUT-M8", quantity: 200 },
  ],
});
console.log(released); // true
```

The class went from seven members to four, and every remaining function has a name that adds information. A reader can now see the whole release rule without leaving the screen.

**A note on regrouping.** Suppose instead that `reserveStock` and a sibling `releaseStock` had each been split into three helpers along arbitrary lines ("validate", "build request", "send"). Inlining all six into their two parents often reveals that the real seam is different: perhaps both share a "lines grouped by warehouse" step that deserves to be one function. Inline first, look at the whole, then extract again. The detour through one larger function is usually faster than trying to rearrange the small pieces in place.

## When to use

- **When the body says it as clearly as the name.** A one-line function wrapping an expression that reads naturally (`order.lines.length === 0`, `!user.disabled`) can usually go, unless the name captures a domain concept the expression does not.
- **When functions only forward to other functions.** A chain where each layer passes the same arguments to the next adds hops without adding meaning. Collapse it so readers reach the logic in one step.
- **When a group of functions is split along the wrong boundaries.** Inline them back into one place, then extract along the seams that the whole reveals.
- **When removing a migration wrapper.** After a [Change Function Declaration](../change-function-declaration/) migration, the old name is a forwarder. Inline it into any remaining callers and delete it.
- **When cleaning up abstractions built for a future that did not arrive.** A strategy hook with one implementation and no prospect of a second is a candidate. See [Speculative Generality](../speculative-generality/).
- **When a function is badly named and you cannot find a good name.** Sometimes the honest move is to inline it, look at the code in context, and decide whether a better extraction exists.

## When to not use

- **When the function is polymorphic.** If subclasses override the method, or callers reach it through an interface with several implementations, inlining one body at one call site changes behavior for the others.
- **When the function is part of a published interface.** You cannot inline into callers you do not control. Deprecate it with a clear replacement instead, and inline only inside your own codebase. See [API Deprecation](../api-deprecation/).
- **When the name captures a domain concept.** `isEligibleForFreeShipping(order)` may contain only one comparison today, but the name is the business rule. Inlining it scatters the rule across call sites, and the next change to the rule becomes [Shotgun Surgery](../shotgun-surgery/).
- **When there are many callers and the body is more than trivial.** Inlining a five-line body into twenty places creates [Duplicated Code](../duplicated-code/). Inline only if the body is so short that the duplication is harmless.
- **When the body has early returns, recursion, or heavy use of private state.** These make the substitution error-prone. If inlining requires restructuring the body first, ask whether the function is doing a real job.
- **When the motive is speed.** Engines already inline hot calls. Inline by hand for performance only when a profiler shows the call itself is the cost, which is rare.

## Inverse refactoring

[Extract Function](../extract-function/) is the exact inverse: it takes a fragment, gives it a name, and replaces it with a call. The two are often used together. Inline a confusing group of functions to see the whole, then extract again along better lines. If you find yourself inlining a function you extracted last week, that is not a failure; it is the normal rhythm of learning where the real seams in a piece of code are.

## Related patterns

- [Extract Function](../extract-function/): the inverse, and the natural next step after inlining to regroup.
- [Inline Variable](../inline-variable/): the same idea for a local variable whose name adds nothing to its expression.
- [Lazy Element](../lazy-element/): the code smell of a function or class that does too little to justify its existence.
- [Middle Man](../middle-man/): the class-level version of excessive forwarding, treated by [Remove Middle Man](../remove-middle-man/).
- [Inline Class](../inline-class/): folds a class that does too little into another, as Inline Function does for functions.
- [Change Function Declaration](../change-function-declaration/): its migration mechanics leave forwarders that Inline Function removes.
- [Speculative Generality](../speculative-generality/): indirection added for imagined needs is a frequent target for inlining.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 6 covers Inline Function alongside Extract Function. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Inline Function", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/inlineFunction.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original "Inline Method" entry.
- Kent Beck, *Tidy First? A Personal Exercise in Empirical Software Design*, O'Reilly Media, 2023. The "One Pile" tidying: gather scattered pieces together before reorganizing them.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Uses inlining as a step in several pattern-directed refactorings, including "Inline Singleton".
- Martin Fowler, "FunctionLength", martinfowler.com, 2016. The case for small, intention-revealing functions, which also tells you when a function is not earning its place. <https://martinfowler.com/bliki/FunctionLength.html>
- Visual Studio Code documentation, "Refactoring". Describes the editor's code actions, including refactorings provided by the TypeScript language service. <https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia, "Inline expansion". The compiler optimization, which is related to but distinct from this refactoring. <https://en.wikipedia.org/wiki/Inline_expansion>
- Wikipedia, "Code refactoring". <https://en.wikipedia.org/wiki/Code_refactoring>
