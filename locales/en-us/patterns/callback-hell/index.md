---
title: Callback Hell
slug: callback-hell
category: anti-patterns
kind: anti-pattern
summary: Asynchronous steps are chained by nesting callbacks inside callbacks, so control flow, error handling, and the code's shape drift steadily to the right and out of reach.
aliases:
  - Pyramid of doom
  - Callback pyramid
tags:
  - asynchronous-programming
  - javascript
  - error-handling
  - readability
  - concurrency
related:
  - future-and-promise
  - continuation-passing-style
  - arrow-code
  - spaghetti-code
  - error-hiding
  - event-loop
  - structured-concurrency
---

# Callback Hell

## Summary

Callback hell is what asynchronous code looks like when every step that depends on a previous one is written as a function passed into that previous step. Each new step adds a level of nesting, error checks repeat at every level, and the code forms a sideways pyramid that is hard to read, hard to change, and easy to get wrong. It was the defining pain of early [Node.js](https://en.wikipedia.org/wiki/Node.js) and browser JavaScript, and it still appears wherever an API reports completion only through a [callback](https://en.wikipedia.org/wiki/Callback_(computer_programming)).

## Also known as

Pyramid of doom, from the triangular shape the indentation makes (Wikipedia has an article on the [pyramid of doom](https://en.wikipedia.org/wiki/Pyramid_of_doom_(programming)), which also covers deeply nested conditionals). Callback pyramid. Max Ogden's site callbackhell.com popularized the name in the JavaScript community and gave practical advice for escaping it before promises were part of the language.

## Symptoms

- **Indentation that marches right.** The happy path is five or six levels deep, and the closing lines are a staircase of `});`.
- **Repeated error checks.** Every callback starts with `if (err) return callback(err);`, and one of them is missing.
- **Variables hoisted outward to share results.** Because a step needs a value from two levels up, the code declares `let order;` at the top and assigns it from inside a callback.
- **Sequential calls that could be parallel.** Independent lookups run one after another because nesting is the only composition tool in sight.
- **Callbacks called twice or never.** An early `return` is missing after an error, so both the error and the success path run; or a branch forgets to call back at all and the request hangs.
- **Exceptions that escape.** A `throw` inside a callback is not caught by the `try` around the outer call, because the outer call already returned.
- **Hard-to-follow stack traces.** Errors surface with traces that start in the event loop, not in the code that started the operation.

## Causes

- **Callback-only APIs.** Older Node.js core modules and many libraries reported completion with error-first callbacks, `(err, result) => void`. The style is a form of [Continuation-Passing Style](../continuation-passing-style/), and without help it nests by construction.
- **Writing asynchronous code in the order you think it.** "Load the order, then reserve stock, then charge, then email" translates naturally into nested anonymous functions.
- **Anonymous functions everywhere.** Inline closures make each step impossible to name, test, or reuse on its own.
- **No shared vocabulary for composition.** Without [Futures and Promises](../future-and-promise/), there is no value that represents "a result that will arrive later", so you cannot pass it around, combine it, or return it.
- **Incremental growth.** Each new requirement ("also write an audit record") adds one more level, and no single change feels like the one that made it unreadable.

## Consequences

- **Error handling is unreliable.** Each level must remember to forward errors. A single missing check turns a database failure into a silent hang or a crash with no context, which often slides into [Error Hiding](../error-hiding/).
- **Control flow is hard to reason about.** Loops, retries, timeouts, and early exits are awkward to express, so they are often wrong or absent.
- **Refactoring is risky.** Moving a step means moving a closure and everything it captures from outer scopes.
- **Testing is coarse.** Steps buried inside closures cannot be tested alone, so tests drive the whole chain.
- **Performance is left on the table.** Work that could run concurrently runs in sequence because parallelism with raw callbacks requires hand-written counters.
- **Cancellation is nearly impossible.** There is no handle to cancel, so a request that the client abandoned keeps charging cards and sending emails.

## Example

An order fulfillment handler in Node.js, written against callback-style data access, payment, and mail clients.

```typescript
type Callback<T> = (err: Error | null, result?: T) => void;

interface Order { id: string; customerId: string; items: { sku: string; qty: number }[]; totalCents: number }
interface Customer { id: string; email: string; defaultCardToken: string }

declare const ordersDb: { load(id: string, cb: Callback<Order>): void; markPaid(id: string, chargeId: string, cb: Callback<void>): void };
declare const customersDb: { load(id: string, cb: Callback<Customer>): void };
declare const inventory: { reserve(items: Order["items"], cb: Callback<string>): void; release(reservationId: string, cb: Callback<void>): void };
declare const payments: { charge(token: string, cents: number, cb: Callback<{ chargeId: string }>): void };
declare const mailer: { send(to: string, subject: string, cb: Callback<void>): void };

export function fulfillOrder(orderId: string, done: Callback<string>): void {
  ordersDb.load(orderId, (err, order) => {
    if (err || !order) return done(err ?? new Error("order not found"));
    customersDb.load(order.customerId, (err, customer) => {
      if (err || !customer) return done(err ?? new Error("customer not found"));
      inventory.reserve(order.items, (err, reservationId) => {
        if (err || !reservationId) return done(err ?? new Error("reservation failed"));
        payments.charge(customer.defaultCardToken, order.totalCents, (err, charge) => {
          if (err || !charge) {
            inventory.release(reservationId, () => {
              // Release error ignored; original error reported.
              done(err ?? new Error("charge failed"));
            });
            return;
          }
          ordersDb.markPaid(order.id, charge.chargeId, (err) => {
            if (err) return done(err);
            mailer.send(customer.email, "Your order is confirmed", (err) => {
              if (err) console.warn("email failed", err); // keep going
              done(null, charge.chargeId);
            });
          });
        });
      });
    });
  });
}
```

Notice what it costs to read and change this. Loading the order and the customer could not be parallel even if they were independent, because the customer ID comes from the order, but the release-on-failure logic has to be woven into one specific level. If `markPaid` throws synchronously instead of calling back with an error, the exception escapes to the event loop and crashes the process. Adding a timeout around the payment call means wrapping one level in timer bookkeeping and making sure `done` cannot fire twice.

## Refactored solution

The cure is to represent "a result that arrives later" as a value, then compose those values with ordinary control flow. In JavaScript and TypeScript that value is the [Promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise), and the ordinary control flow comes from [async/await](https://en.wikipedia.org/wiki/Async/await) (standardized in ECMAScript 2017).

First convert the callback APIs once, at the edge. Node's `util.promisify` does this for error-first callbacks; for your own code, a small adapter is enough.

```typescript
import { promisify } from "node:util";

const loadOrder = promisify(ordersDb.load).bind(ordersDb) as (id: string) => Promise<Order>;
const loadCustomer = promisify(customersDb.load).bind(customersDb) as (id: string) => Promise<Customer>;
const reserve = promisify(inventory.reserve).bind(inventory) as (items: Order["items"]) => Promise<string>;
const release = promisify(inventory.release).bind(inventory) as (id: string) => Promise<void>;
const charge = promisify(payments.charge).bind(payments) as (token: string, cents: number) => Promise<{ chargeId: string }>;
const markPaid = promisify(ordersDb.markPaid).bind(ordersDb) as (id: string, chargeId: string) => Promise<void>;
const sendMail = promisify(mailer.send).bind(mailer) as (to: string, subject: string) => Promise<void>;

export async function fulfillOrder(orderId: string, signal?: AbortSignal): Promise<string> {
  const order = await loadOrder(orderId);
  const customer = await loadCustomer(order.customerId);
  signal?.throwIfAborted();

  const reservationId = await reserve(order.items);
  let chargeId: string;
  try {
    ({ chargeId } = await charge(customer.defaultCardToken, order.totalCents));
  } catch (err) {
    await release(reservationId).catch((releaseErr) =>
      console.error("release failed after charge failure", { reservationId, releaseErr }));
    throw new Error(`charge failed for order ${order.id}`, { cause: err });
  }

  await markPaid(order.id, chargeId);
  // Confirmation email is best-effort, and the decision is explicit.
  await sendMail(customer.email, "Your order is confirmed").catch((mailErr) =>
    console.warn("confirmation email failed", { orderId, mailErr }));
  return chargeId;
}

// Usage from an HTTP handler, with cancellation tied to the request.
export async function handleFulfill(orderId: string, request: { signal: AbortSignal }) {
  const chargeId = await fulfillOrder(orderId, request.signal);
  return { status: 200, body: { chargeId } };
}
```

The function now reads top to bottom. One `try`/`catch` covers both synchronous throws and asynchronous rejections. The compensation on payment failure is explicit and local. Error causes chain with the ES2022 `cause` option, so logs show what really went wrong. Cancellation travels as an [AbortSignal](https://developer.mozilla.org/en-US/docs/Web/API/AbortController).

When steps really are independent, say, loading the customer's loyalty status and the current shipping rates, run them together with `Promise.all` rather than nesting or awaiting one after the other.

Promises and `await` are the most common fix, but not the only one. Callbackhell.com recommends three techniques that work even without promises, and they are worth keeping: name your functions, keep them shallow, and move them to the top level or their own modules. For streams of events rather than single results, an [Observer](../observer/) or an async iterator (`for await`) is a better fit than a promise chain.

### Migrating an existing codebase

You rarely get to rewrite every callback at once, and you do not need to. A practical order of work:

1. **Wrap at the boundary.** Create promise-returning versions of each callback API in one module, as above, and leave the originals alone. New code uses only the wrappers.
2. **Convert from the leaves inward.** Start with the innermost callbacks, which have no dependents, and turn each enclosing function into an `async` function once everything it calls returns a promise.
3. **Keep a callback facade for old callers.** Node's `util.callbackify` turns an `async` function back into an error-first function, so existing callers keep working while you migrate them.
4. **Turn on the linters.** Rules that flag floating (unawaited) promises and promises passed where a callback is expected catch most of the bugs that migrations introduce. In TypeScript, typescript-eslint's `no-floating-promises` and `no-misused-promises` are the usual pair.
5. **Test the failure paths first.** The original code's error handling was the most fragile part, so write tests that make each dependency fail and check that the compensation runs and the error surfaces with its cause.

Watch for one behavior change: a callback API may have called back synchronously in some branches and asynchronously in others (sometimes called "releasing Zalgo"). After the migration, every continuation runs asynchronously, which is more predictable but can reorder side effects that the old code relied on by accident.

A promise chain can recreate the pyramid if each `.then` nests the next instead of returning it. Return promises from `.then` handlers, or simply use `await`.

## When to use

Callbacks themselves are fine; the hell is the nesting. Nested callbacks are a reasonable choice in a few narrow situations:

- **One or two levels deep.** A single callback for an event listener or a one-step completion handler is clear and needs no refactoring.
- **Event handlers that fire many times.** `server.on("request", ...)` and DOM listeners are callbacks by nature; a promise resolves only once.
- **Hot, low-level code where allocation matters.** Some libraries keep callback-based internals to avoid promise allocation per call, while exposing a promise API on top.
- **Environments without promises.** Very old runtimes or constrained embedded JavaScript engines may leave callbacks as the only tool, in which case named, flat functions are the mitigation.

## When to not use

- **When steps form a sequence with shared state.** That is exactly what `async` functions express directly.
- **When you need reliable error propagation.** Manual `if (err)` checks at every level will eventually miss one.
- **When independent operations should run concurrently.** `Promise.all` and `Promise.allSettled` are clearer and harder to get wrong than counters.
- **When you need timeouts, retries, or cancellation.** These compose naturally with promises and `AbortSignal`, and painfully with nested callbacks.
- **In new code on a modern runtime.** Every mainstream JavaScript runtime and most libraries now offer promise-based APIs, such as `node:fs/promises`.

## Related patterns

- [Future and Promise](../future-and-promise/): the abstraction that turns a pending result into a value; the main cure.
- [Continuation-Passing Style](../continuation-passing-style/): the programming style callbacks implement; callback hell is CPS written by hand without tooling.
- [Arrow Code](../arrow-code/): the same rightward drift caused by nested conditionals instead of nested callbacks.
- [Spaghetti Code](../spaghetti-code/): the broader family of tangled control flow.
- [Error Hiding](../error-hiding/): a frequent consequence, when a forgotten `if (err)` silently drops a failure.
- [Event Loop](../event-loop/): the runtime model that makes callbacks necessary in the first place.
- [Structured Concurrency](../structured-concurrency/): a stricter discipline that ties the lifetime of concurrent tasks to a lexical scope.

## References and further reading

- Max Ogden and contributors, "Callback Hell". <http://callbackhell.com/>
- Wikipedia, "Pyramid of doom (programming)". <https://en.wikipedia.org/wiki/Pyramid_of_doom_(programming)>
- Wikipedia, "Callback (computer programming)". <https://en.wikipedia.org/wiki/Callback_(computer_programming)>
- Wikipedia, "Futures and promises". <https://en.wikipedia.org/wiki/Futures_and_promises>
- MDN Web Docs, "Promise". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise>
- MDN Web Docs, "async function". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function>
- Node.js documentation, "JavaScript Asynchronous Programming and Callbacks". <https://nodejs.org/en/learn/asynchronous-work/javascript-asynchronous-programming-and-callbacks>
- Node.js documentation, "util.promisify" in the Util module. <https://nodejs.org/api/util.html>
- Kyle Simpson, *You Don't Know JS: Async & Performance*, O'Reilly, 2015. Explains why callbacks lose trust and readability and how promises restore them.
