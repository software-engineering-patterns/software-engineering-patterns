---
title: Arrow Code
slug: arrow-code
category: code-smells
kind: code-smell
summary: Deeply nested conditionals and loops that push the real work far to the right, forming an arrowhead shape that is hard to read, test, and change.
aliases:
  - Arrow Anti-Pattern
  - Deep Nesting
  - Pyramid of Doom
tags:
  - readability
  - control-flow
  - refactoring
  - code-quality
related:
  - replace-nested-conditional-with-guard-clauses
  - conditional-complexity
  - long-function
  - callback-hell
  - extract-function
  - decompose-conditional
  - spaghetti-code
  - fail-fast
---

# Arrow Code

## Summary

Arrow code is a function whose `if` statements and loops are nested so deeply that the indentation forms an arrowhead pointing to the right, with the important work buried at the tip. Jeff Atwood named and described it in his 2006 Coding Horror post "Flattening Arrow Code". The reader has to hold every enclosing condition in mind to understand a single line, and the `else` branches that handle failures end up far from the conditions they belong to. The usual cure is to check for failure early and return, so that the main path runs down the left margin.

## Symptoms

- Indentation that climbs four, five, or more levels, then steps back down through a staircase of closing braces.
- The "happy path", the thing the function exists to do, sits at the deepest level of [nesting](https://en.wikipedia.org/wiki/Nesting_(computing)).
- `else` blocks at the bottom of the function that handle errors for conditions checked at the top, so you scroll to match them up.
- Comments on closing braces such as `} // end if customer active`.
- Lines that wrap or scroll horizontally because the indentation ate the screen.
- Static analysis flags it: ESLint's `max-depth` rule, high [cyclomatic complexity](https://en.wikipedia.org/wiki/Cyclomatic_complexity), and especially high cognitive complexity, a metric from SonarSource that adds a penalty for each level of nesting.
- In asynchronous code, the same shape made of callbacks inside callbacks, often called the "pyramid of doom".

## Why it hurts

**Readers must keep a stack in their heads.** To understand the line at the tip, you need to know every condition above it: the customer exists, and is active, and the order is not shipped, and the window has not passed, and the amount is positive. Human working memory is small. Every extra level is another item the reader can drop.

**Error handling drifts away from its cause.** In arrow code, the check `if (order)` is on line 3 and its `else { throw new Error("Order not found") }` is on line 40. Matching them up is error-prone, and editing one without the other is easy. Bugs hide in the mismatched `else`.

**Every new rule makes it worse.** The path of least resistance is to wrap the existing tip in one more `if`. The arrow grows a level each time, and the function never gets refactored because each change looks small.

**Tests are hard to write and hard to trust.** Reaching the happy path requires satisfying every enclosing condition, and each early failure needs its own setup. Coverage reports show which lines ran, but rarely make it obvious which combination of conditions a branch was reached with.

**It hides the structure of the decision.** Many arrow functions are really a list of independent preconditions followed by one action. The nesting makes them look like a tree of interdependent choices, which is a more complicated thing than what the code actually does.

## Causes

- **Single exit point dogma.** An old rule of [structured programming](https://en.wikipedia.org/wiki/Structured_programming) style says every function should have one `return` at the bottom. In languages with exceptions and garbage collection, that rule mostly forces nesting. Atwood's post and Fowler's guard clause refactoring both argue for early returns instead.
- **Incremental growth.** Each requirement adds one more wrapper around the existing core.
- **Writing the happy path first**, then wrapping it in checks as edge cases are discovered.
- **Mixed concerns in one function.** Validation, authorization, lookup, and the actual work all live in one body, so their conditions stack.
- **Callback-style asynchronous code**, where each step's continuation is nested inside the previous one. In TypeScript, `async`/`await` removes most of this cause.

## Example

A support tool issues refunds. The function grew over several sprints, each adding a check.

```typescript
interface Order {
  id: string;
  customerId: string;
  status: "pending" | "paid" | "shipped" | "delivered" | "refunded";
  totalCents: number;
  deliveredAt: Date | null;
}
interface Agent { id: string; canRefund: boolean; refundLimitCents: number }
type RefundResult = { ok: true; refundId: string } | { ok: false; reason: string };

declare const orders: { find(id: string): Promise<Order | null> };
declare const gateway: { refund(orderId: string, amountCents: number): Promise<string> };

const REFUND_WINDOW_DAYS = 30;
const MS_PER_DAY = 86_400_000;

export async function refundOrder(orderId: string, amountCents: number, agent: Agent, now: Date): Promise<RefundResult> {
  const order = await orders.find(orderId);
  if (order) {
    if (agent.canRefund) {
      if (order.status === "paid" || order.status === "delivered") {
        if (amountCents > 0 && amountCents <= order.totalCents) {
          if (amountCents <= agent.refundLimitCents) {
            if (
              order.deliveredAt === null ||
              now.getTime() - order.deliveredAt.getTime() <= REFUND_WINDOW_DAYS * MS_PER_DAY
            ) {
              const refundId = await gateway.refund(order.id, amountCents);
              return { ok: true, refundId };
            } else {
              return { ok: false, reason: "Refund window has closed" };
            }
          } else {
            return { ok: false, reason: "Amount exceeds your refund limit" };
          }
        } else {
          return { ok: false, reason: "Invalid refund amount" };
        }
      } else {
        return { ok: false, reason: `Cannot refund an order that is ${order.status}` };
      }
    } else {
      return { ok: false, reason: "You are not allowed to issue refunds" };
    }
  } else {
    return { ok: false, reason: "Order not found" };
  }
}
```

The one line that matters, the call to the payment gateway, is six levels deep. To check that "Amount exceeds your refund limit" really belongs to the limit check, you have to count braces. And when product asks for "orders with an open dispute cannot be refunded", the obvious edit is a seventh level.

Look at the conditions and you will see they do not depend on each other's branches. Each one is a precondition that either holds or ends the function. So invert each one into a [guard](https://en.wikipedia.org/wiki/Guard_(computer_science)) that returns immediately, and pull the compound date test into a named function:

```typescript
function withinRefundWindow(order: Order, now: Date): boolean {
  if (order.deliveredAt === null) return true;
  return now.getTime() - order.deliveredAt.getTime() <= REFUND_WINDOW_DAYS * MS_PER_DAY;
}

const fail = (reason: string): RefundResult => ({ ok: false, reason });

export async function refundOrder(orderId: string, amountCents: number, agent: Agent, now: Date): Promise<RefundResult> {
  const order = await orders.find(orderId);
  if (!order) return fail("Order not found");
  if (!agent.canRefund) return fail("You are not allowed to issue refunds");
  if (order.status !== "paid" && order.status !== "delivered") {
    return fail(`Cannot refund an order that is ${order.status}`);
  }
  if (amountCents <= 0 || amountCents > order.totalCents) return fail("Invalid refund amount");
  if (amountCents > agent.refundLimitCents) return fail("Amount exceeds your refund limit");
  if (!withinRefundWindow(order, now)) return fail("Refund window has closed");

  const refundId = await gateway.refund(order.id, amountCents);
  return { ok: true, refundId };
}

// Usage
const result = await refundOrder("ord_981", 1500, { id: "agt_7", canRefund: true, refundLimitCents: 5000 }, new Date());
if (!result.ok) console.warn(result.reason);
```

Each rule is now one line, with its failure message beside it. The happy path is at the left margin, at the bottom, where readers look for it. Adding the dispute rule is one more guard in the obvious place. The behavior is unchanged; a quick way to prove it is to write one test per failure reason against the old version, then run them against the new one.

Loops produce the same shape. A `for` over orders containing an `if` for status containing a `for` over lines containing an `if` for stock is four levels before any work happens. Inside a loop, `continue` plays the role that `return` plays in a function: skip the items that do not qualify at the top of the body, and the processing stays at one level. Often a `filter` before the loop says the same thing more clearly still.

A note on readability claims: guard clauses are not a matter of taste alone. Cognitive complexity, the metric mentioned above, scores the original function far higher than the flattened one, even though both have the same number of decision points and therefore the same cyclomatic complexity. Nesting is precisely what makes the difference.

When the list of guards itself grows long, the next step is to separate validation from action: [Extract Function](../extract-function/) on the guards to produce a `validateRefund` that returns the first failure, leaving `refundOrder` with two lines. If the rules start varying by customer tier or region, that is a sign of [Conditional Complexity](../conditional-complexity/) rather than nesting, and a different set of refactorings applies.

## Refactorings that help

- [Replace Nested Conditional with Guard Clauses](../replace-nested-conditional-with-guard-clauses/): the primary cure. Invert each precondition and return or throw early.
- [Decompose Conditional](../decompose-conditional/): give compound conditions a name, like `withinRefundWindow`.
- [Extract Function](../extract-function/): move the body of a deep loop or a deep branch into its own function, which resets the nesting level.
- [Consolidate Conditional Expression](../consolidate-conditional-expression/): when several nested checks lead to the same result, combine them into one condition.
- [Split Loop](../split-loop/) and [Replace Loop with Pipeline](../replace-loop-with-pipeline/): when the nesting comes from loops containing filters, `filter` and `map` flatten it.
- For callback pyramids, convert to `async`/`await` or promise chains; see [Callback Hell](../callback-hell/).

## When to use

Some nesting is honest and fine:

- **Two or three levels** where each level is a genuine part of the algorithm, such as iterating rows and columns of a grid.
- **Branches that are truly hierarchical**, where the inner decision only makes sense inside the outer one and both sides of each branch do real work. Guard clauses fit preconditions, not balanced choices.
- **Resource scopes that must nest**, such as a transaction inside a lock, especially in languages without `using` or `try`-with-resources. TypeScript's `using` declarations (available since TypeScript 5.2) can flatten some of these.
- **Performance-critical inner loops** where extracting functions measurably hurts and a profiler says so.

## When to not use

Flatten the code when:

- Nesting reaches four levels or more, or your linter's `max-depth` threshold.
- The nested conditions are independent preconditions, each with its own failure outcome.
- `else` branches are far from their `if`, or closing braces carry comments.
- You are about to add another condition. Flatten first, then add the guard.
- The function is security sensitive, such as authorization checks, where a misplaced `else` can grant access.

## Related patterns

- [Replace Nested Conditional with Guard Clauses](../replace-nested-conditional-with-guard-clauses/): the refactoring that cures this smell.
- [Conditional Complexity](../conditional-complexity/): a close neighbor. Arrow code is about the shape (depth); conditional complexity is about the amount and variability of branching logic, which can be flat and still hard to follow.
- [Long Function](../long-function/): arrow code is usually long too, and extracting functions helps both.
- [Callback Hell](../callback-hell/): the asynchronous version of the same shape, caused by nested continuations rather than nested conditions.
- [Spaghetti Code](../spaghetti-code/): unstructured control flow across a program. Arrow code is overly structured control flow within one function.
- [Fail Fast](../fail-fast/): the principle behind guard clauses: detect invalid states early and stop.

## References and further reading

- Jeff Atwood, "Flattening Arrow Code", Coding Horror, 2006. <https://blog.codinghorror.com/flattening-arrow-code/>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Describes Replace Nested Conditional with Guard Clauses and Decompose Conditional. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, online catalog of refactorings. <https://refactoring.com/catalog/>
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004. Discusses the costs of deep nesting and techniques for reducing it.
- G. Ann Campbell, "Cognitive Complexity: A new way of measuring understandability", SonarSource white paper. <https://www.sonarsource.com/docs/CognitiveComplexity.pdf>
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007. Discusses guard clauses.
- ESLint documentation, "max-depth" rule. <https://eslint.org/docs/latest/rules/max-depth>
- Wikipedia, "Pyramid of doom (programming)". <https://en.wikipedia.org/wiki/Pyramid_of_doom_(programming)>
- Wikipedia, "Guard (computer science)". <https://en.wikipedia.org/wiki/Guard_(computer_science)>
