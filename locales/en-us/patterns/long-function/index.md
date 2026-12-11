---
title: Long Function
slug: long-function
category: code-smells
kind: code-smell
summary: A function that does so many things, at so many levels of detail, that you cannot see what it does without reading every line.
aliases:
  - Long Method
tags:
  - readability
  - refactoring
  - maintainability
  - complexity
related:
  - extract-function
  - split-phase
  - decompose-conditional
  - replace-temp-with-query
  - replace-function-with-command
  - large-class
  - arrow-code
  - conditional-complexity
---

# Long Function

## Summary

A Long Function packs many steps, decisions, and levels of detail into one body. To learn what it does, you have to read all of it; to change one step, you have to understand how it interacts with the others through shared local variables. The first edition of *Refactoring* called this smell "Long Method"; the second edition renamed it "Long Function" to cover any callable. Fowler's advice is not "keep functions under N lines" but "separate intention from implementation": whenever you feel the need to explain what a block does, put that block in a function named after the explanation.

## Symptoms

- You have to scroll to see the whole function, or you collapse regions in your editor to navigate it.
- Comments act as section headings: `// validate`, `// compute totals`, `// send email`.
- Many local variables are declared at the top and reassigned throughout.
- Deep nesting of conditionals and loops, often with early `continue` and `break` statements.
- The function's name is vague (`process`, `handle`, `run`) because no precise name could cover everything it does.
- Tests for the function need elaborate setup and many cases, and still miss branches.
- Merge conflicts cluster in this function, because every feature touches it.
- Linters complain: high [cyclomatic complexity](https://en.wikipedia.org/wiki/Cyclomatic_complexity), or rules such as ESLint's `max-lines-per-function` and `complexity` fire.

## Why it hurts

Length itself is a proxy. What hurts is what length usually brings with it.

- **Mixed levels of abstraction.** The function moves between "reserve stock for the order" and "build the SQL string for row 3" in consecutive lines. Your brain has to change zoom constantly, and you lose the overall story.
- **Shared mutable locals.** A variable assigned on line 12, modified on line 40, and read on line 85 is an invisible dependency between three parts of the function. You cannot safely change any one of them without tracing the others.
- **Hard to test.** You cannot test the pricing step without also setting up validation, inventory, payment, and email. So people test less, or test only through slow end-to-end paths.
- **Hard to reuse.** The tax calculation buried in the middle cannot be called from anywhere else, so it gets copied (see [Duplicated Code](../duplicated-code/)).
- **Change magnet.** Because everything lives in one place, every change goes there, and the function keeps growing. Long functions rarely get shorter on their own.
- **Poor names.** A function that does six things cannot have an accurate short name, so it ends up with a vague one ([Mysterious Name](../mysterious-name/)).

Small functions have a cost too: you must jump to their definitions. Fowler's argument in his "FunctionLength" article is that with good names you rarely need to, because the name tells you what the body does. That only works if the names are good.

## Causes

- **Adding is easier than restructuring.** A new requirement arrives; the easiest place to put it is a few more lines in the function that already handles the flow. Repeat for two years.
- **Procedural habits.** Code written as a top-to-bottom script, as in a [Transaction Script](../transaction-script/), tends to grow linearly with the number of business rules.
- **Concern about performance.** Some developers avoid calls for fear of overhead. In modern runtimes, the cost of a function call is negligible for almost all business code.
- **Fear of breaking things.** Without tests, extracting a function feels risky, so people add to what is there.
- **Shared local state.** When many steps read and write the same locals, extracting any step means passing many parameters, which feels worse than leaving it alone. This is solvable (see the refactorings below), but it is a real deterrent.

## Example

Here is an order placement handler from a small e-commerce backend. It is not extreme by industry standards, which is the point: functions like this are everywhere.

```typescript
export async function placeOrder(req: PlaceOrderRequest, deps: Deps): Promise<PlaceOrderResult> {
  // validate
  if (req.lines.length === 0) return { ok: false, error: "Cart is empty" };
  for (const line of req.lines) {
    if (line.quantity <= 0 || !Number.isInteger(line.quantity)) {
      return { ok: false, error: "Invalid quantity for " + line.sku };
    }
  }
  const customer = await deps.customers.findById(req.customerId);
  if (!customer) return { ok: false, error: "Unknown customer" };

  // price
  let subtotal = 0;
  for (const line of req.lines) {
    const product = await deps.catalog.findBySku(line.sku);
    if (!product) return { ok: false, error: "Unknown product " + line.sku };
    let price = product.priceCents;
    if (customer.tier === "member" && product.memberDiscountEligible) {
      price = Math.round(price * 0.9);
    }
    subtotal += price * line.quantity;
  }
  let shipping = subtotal >= 7500 ? 0 : 499;
  if (req.shippingAddress.country !== "US") shipping += 1500;
  const tax = Math.round(subtotal * (await deps.tax.rateFor(req.shippingAddress)));
  const total = subtotal + shipping + tax;

  // reserve stock
  const reservation = await deps.inventory.reserve(req.lines);
  if (!reservation.ok) return { ok: false, error: "Out of stock: " + reservation.sku };

  // charge
  const charge = await deps.payments.charge(customer.paymentMethodId, total);
  if (!charge.ok) {
    await deps.inventory.release(reservation.id);
    return { ok: false, error: "Payment declined" };
  }

  // persist and notify
  const order = await deps.orders.insert({ customerId: customer.id, lines: req.lines, subtotal, shipping, tax, total, chargeId: charge.id });
  await deps.email.send(customer.email, "Your order " + order.id, "Thanks! Total: $" + (total / 100).toFixed(2));
  return { ok: true, orderId: order.id };
}
```

The comments are the giveaway: each one is a function name waiting to happen. The pricing section also fetches each product inside the loop and computes shipping and tax inline, so nobody can test pricing without stubbing six dependencies. Here is the same behavior after applying [Extract Function](../extract-function/) to each commented block and [Split Phase](../split-phase/) to separate pure pricing from side effects.

```typescript
export async function placeOrder(req: PlaceOrderRequest, deps: Deps): Promise<PlaceOrderResult> {
  const validation = await validateRequest(req, deps);
  if (!validation.ok) return validation;
  const { customer, products } = validation;

  const taxRate = await deps.tax.rateFor(req.shippingAddress);
  const pricing = priceOrder(req.lines, products, customer, req.shippingAddress, taxRate);

  const reservation = await deps.inventory.reserve(req.lines);
  if (!reservation.ok) return { ok: false, error: "Out of stock: " + reservation.sku };

  const charge = await chargeOrRelease(customer, pricing.totalCents, reservation.id, deps);
  if (!charge.ok) return { ok: false, error: "Payment declined" };

  const order = await deps.orders.insert({ customerId: customer.id, lines: req.lines, ...pricing, chargeId: charge.id });
  await sendConfirmation(customer, order.id, pricing.totalCents, deps);
  return { ok: true, orderId: order.id };
}

// Pure: no I/O, easy to test exhaustively.
export function priceOrder(
  lines: readonly OrderLine[],
  products: ReadonlyMap<string, Product>,
  customer: Customer,
  address: Address,
  taxRate: number,
): Pricing {
  const subtotalCents = lines.reduce(
    (sum, line) => sum + unitPriceCents(products.get(line.sku)!, customer) * line.quantity,
    0,
  );
  const shippingCents = shippingFeeCents(subtotalCents, address);
  const taxCents = Math.round(subtotalCents * taxRate);
  return { subtotalCents, shippingCents, taxCents, totalCents: subtotalCents + shippingCents + taxCents };
}

function unitPriceCents(product: Product, customer: Customer): number {
  const discounted = customer.tier === "member" && product.memberDiscountEligible;
  return discounted ? Math.round(product.priceCents * 0.9) : product.priceCents;
}

function shippingFeeCents(subtotalCents: number, address: Address): number {
  const base = subtotalCents >= 7500 ? 0 : 499;
  return address.country === "US" ? base : base + 1500;
}
```

The top-level function now reads as a list of steps at one level of abstraction. `priceOrder` is a [Pure Function](../pure-function/) you can test with plain objects in a few milliseconds, and the validation step returns the loaded products so pricing no longer does I/O inside a loop. The helpers `validateRequest`, `chargeOrRelease`, and `sendConfirmation` are extracted the same way and are not shown. The non-null assertion in `priceOrder` is safe because validation has already confirmed that every SKU exists; if that coupling bothers you, have validation return a typed "priced line" structure instead.

The refactored version is not shorter in total. It is longer, because each function has a signature. The gain is that each piece can be read, named, tested, and changed on its own.

## Refactorings that help

- [Extract Function](../extract-function/): the workhorse. In *Refactoring*, Fowler notes that almost all of the time, shortening a function means applying this one refactoring. Look for comments, loop bodies, and conditional branches as candidates.
- [Replace Temp with Query](../replace-temp-with-query/): turns temporary variables into small functions, which removes the shared locals that make extraction awkward.
- [Introduce Parameter Object](../introduce-parameter-object/) and [Preserve Whole Object](../preserve-whole-object/): shrink the parameter lists that extraction would otherwise create.
- [Replace Function with Command](../replace-function-with-command/): when locals are so tangled that extraction is impractical, turn the function into an object whose fields hold the locals, then extract methods freely.
- [Decompose Conditional](../decompose-conditional/): extract the condition and each branch of a complex `if` into named functions.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): when a long `switch` selects behavior by type.
- [Split Loop](../split-loop/): a loop that does two things becomes two loops, each of which can then be extracted.
- [Split Phase](../split-phase/): separate a computation into stages, such as "gather data, then compute, then act", that communicate through an intermediate data structure.

## When to use

Tolerating a long function is reasonable when:

- The function is a flat, linear sequence of simple statements at one level of abstraction, such as a configuration builder, a migration script, or a route table. Splitting it would only scatter a list.
- It implements a well-known algorithm whose published form is a single procedure, and splitting it would obscure the correspondence with the reference.
- It is a hot inner loop where profiling has shown that the structure matters. This is rare in business code and should be backed by measurements.
- A large `switch` statement maps many cases one-to-one onto simple results, and the mapping is the clearest form.
- It is a test that walks through one long scenario step by step, and each step is readable.

John Ousterhout's *A Philosophy of Software Design* is a useful counterweight: he warns against splitting functions so finely that each piece is shallow and the reader must assemble the logic across many tiny functions. Aim for functions that each hide a meaningful amount of complexity behind a simple name.

## When to not use

Break it up when:

- You need comments to explain what sections of the function do.
- The function mixes levels of abstraction, for example business decisions next to string formatting or SQL.
- Different sections change for different reasons, or different people keep editing different parts of it.
- You cannot test one part without setting up all the others.
- Nesting is deep enough to produce [Arrow Code](../arrow-code/), or conditional logic has become hard to follow ([Conditional Complexity](../conditional-complexity/)).
- You are about to add one more step to it. Extract first, then add.

## Related patterns

- [Large Class](../large-class/) and [God Object](../god-object/): the same problem one level up, a class that does too much instead of a function.
- [Arrow Code](../arrow-code/): deeply nested conditionals, a common shape inside long functions.
- [Conditional Complexity](../conditional-complexity/): branching logic that grows until it dominates a function.
- [Long Parameter List](../long-parameter-list/): extracting functions naively creates long parameter lists; the two smells are often fixed together.
- [Mysterious Name](../mysterious-name/): long functions tend to have vague names because no precise name fits.
- [Transaction Script](../transaction-script/): a legitimate pattern that, left unattended, tends to produce long functions.
- [Functional Core, Imperative Shell](../functional-core-imperative-shell/): the structure the refactored example moves toward, with pure computation separated from I/O.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code" (written with Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "FunctionLength", martinfowler.com, 2016. <https://martinfowler.com/bliki/FunctionLength.html>
- Martin Fowler, online catalog of refactorings. <https://refactoring.com/catalog/>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, chapter 3, "Functions".
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018.
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007.
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004.
- Thomas J. McCabe, "A Complexity Measure", *IEEE Transactions on Software Engineering*, 1976. The origin of cyclomatic complexity.
- ESLint, "max-lines-per-function" rule. <https://eslint.org/docs/latest/rules/max-lines-per-function>
- Wikipedia, "Code smell". <https://en.wikipedia.org/wiki/Code_smell>
