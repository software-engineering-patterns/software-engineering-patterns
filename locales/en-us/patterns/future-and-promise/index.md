---
title: Future and Promise
slug: future-and-promise
category: concurrency
kind: pattern
summary: Represent a result that does not exist yet as an ordinary value you can pass around, combine, and wait on, while a separate writer side fills it in exactly once.
aliases:
  - Future
  - Promise
  - Deferred
  - Task
  - Eventual
tags:
  - asynchrony
  - async-await
  - composition
  - non-blocking
related:
  - callback-hell
  - asynchronous-completion-token
  - asynchronous-request-reply
  - event-loop
  - structured-concurrency
  - active-object
  - request-coalescing
  - monad
---

# Future and Promise

## Summary

A future is a placeholder for a value that some concurrent computation will produce later; a promise is the writable side that delivers that value, or an error, exactly once. Because the placeholder is an ordinary value, you can return it, store it, hand it to other code, and combine it with other placeholders before the result exists. In TypeScript, `Promise<T>` plays both roles, and [async/await](https://en.wikipedia.org/wiki/Async/await) is syntax built on top of it.

## Also known as

Future, Promise, Deferred (jQuery, Twisted), Task (.NET), `CompletableFuture` (Java), and "eventual" (the E language). The words are used inconsistently. In Java, C++, and Scala, the *future* is the read side and the *promise* is the write side. In JavaScript, a single object called `Promise` is the read side, and the `resolve` and `reject` functions handed to its executor are the write side.

## Intent

Separate starting a computation from consuming its result, so the caller can keep working, start other operations in parallel, and compose results without nesting callbacks or parking a thread while it waits.

## Problem

Picture a checkout page that needs three things before it can render: a price quote from the pricing service, stock levels from inventory, and a shipping estimate. Each call takes about 150 ms. With [callbacks](https://en.wikipedia.org/wiki/Callback_(computer_programming)), the natural way to write it is to nest them: call pricing, and in its callback call inventory, and in that callback call shipping. The page now takes 450 ms instead of 150 ms, because nothing runs in parallel. Error handling is copied into every callback. And when the product manager asks for "wait for all three, but show the page without shipping if that one fails", the nesting turns into a hand-rolled state machine with counters and flags. This is how codebases slide into [Callback Hell](../callback-hell/).

The opposite approach, blocking a thread per call, reads nicely but costs a thread stack per in-flight request and does not exist at all in a single-threaded runtime like Node.js or the browser.

A second, quieter problem sits underneath. Suppose these services are reached through one WebSocket connection that multiplexes requests. Replies come back on a single `message` handler, in any order. The code that sent "quote SKU 42" somewhere deep in the checkout flow needs *its* reply, not the next reply. Without a first-class handle for "the answer to this particular request", every caller has to register a continuation in some shared table, and the logic for timeouts and dropped connections gets scattered across all of them.

## Context and forces

- **Waiting dominates.** Most of the elapsed time in service code is spent waiting on the network or disk, not computing.
- **Callers want to overlap work.** Starting three independent calls at once should be as easy as starting one.
- **Errors must travel with results.** A failure in a background computation has to reach the code that wanted the value, with its stack and context, not vanish into a log.
- **A result is produced once.** A reply, a database row, or a computed price arrives a single time; later attempts to overwrite it are bugs.
- **Sequential-looking code is easier to read.** Developers reason better about "get price, then check stock" than about a web of callbacks.
- **Time is not free.** You need timeouts and cancellation, and the basic abstraction does not provide them.
- **One value, not a stream.** Some sources produce many values over time; a single-assignment placeholder does not fit them.

## Solution

Split the result into two capabilities over a shared, write-once cell:

- The **future** (read side) lets anyone holding it register what should happen when the value arrives, or suspend until it does (`then`, `await`). It is safe to share widely, because holding it grants no power to change the outcome.
- The **promise** (write side, or resolver) lets the producer settle the cell exactly once, with a value or an error. Any later attempt is ignored.

The cell moves from *pending* to either *fulfilled* or *rejected*, and once settled it never changes. Continuations registered before settlement run when it settles; continuations registered after run promptly with the stored outcome. That one rule removes a whole class of races: it does not matter whether the consumer subscribes before or after the producer finishes.

On top of that core sit **combinators**: transform a result (`then`), recover from an error (`catch`), wait for all of several futures (`Promise.all`), take whichever settles first (`Promise.race`), or collect every outcome without failing fast (`Promise.allSettled`). Chaining with `then` makes futures compose like a [Monad](../monad/), which is exactly what `async`/`await` desugars into.

The participants are:

- **Producer**: starts the work and holds the resolver.
- **Promise (resolver)**: the write-once capability.
- **Future**: the read-only handle returned to callers.
- **Consumer**: awaits the future or attaches continuations.
- **Combinators**: functions that build new futures from existing ones.

The idea is old. Daniel Friedman and David Wise used the term "promise" in 1976, Henry Baker and Carl Hewitt described "futures" in 1977, and Robert Halstead built them into Multilisp in 1985. Barbara Liskov and Liuba Shrira's 1988 paper introduced typed promises for asynchronous remote calls and showed how they let a program stream many calls without waiting for each reply, which is still the reason the pattern matters in distributed systems.

## Structure

```mermaid
sequenceDiagram
    participant C as Consumer
    participant P as Producer
    participant R as Remote service
    C->>P: call("pricing.quote")
    P->>R: send request (id 7)
    P-->>C: future (pending)
    C->>C: start other calls, keep working
    R-->>P: reply (id 7)
    P->>P: resolver.resolve(value)
    P-->>C: future fulfilled, continuation runs
```

The consumer gets a future back immediately, before the remote service has done anything. It can start more work or pass the future along. When the reply with the matching identifier arrives, the producer looks up the resolver for that identifier and settles it, and the consumer's continuation runs on the next turn of the [Event Loop](../event-loop/). The identifier used to find the right resolver is an [Asynchronous Completion Token](../asynchronous-completion-token/).

## Example

This RPC client multiplexes calls over one WebSocket. Each call creates a promise with `Promise.withResolvers` (ES2024), files the write side under a fresh request identifier, and returns the read side. The message handler settles whichever promise the reply belongs to. Timeouts and connection loss reject the pending futures, so no caller waits forever.

```typescript
type RpcResponse =
  | { id: string; ok: true; result: unknown }
  | { id: string; ok: false; error: string };

export class RpcTimeoutError extends Error {
  constructor(public readonly method: string, public readonly timeoutMs: number) {
    super(`RPC ${method} timed out after ${timeoutMs} ms`);
    this.name = "RpcTimeoutError";
  }
}

interface PendingCall {
  resolve: (value: unknown) => void;
  reject: (reason: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class RpcClient {
  private readonly pending = new Map<string, PendingCall>();

  constructor(private readonly socket: WebSocket) {
    socket.addEventListener("message", (event) => this.onMessage(String(event.data)));
    socket.addEventListener("close", () => this.failAll(new Error("connection closed")));
  }

  call<T>(method: string, params: unknown, timeoutMs = 2_000): Promise<T> {
    const id = crypto.randomUUID();
    const { promise, resolve, reject } = Promise.withResolvers<unknown>();
    const timer = setTimeout(() => {
      this.pending.delete(id);
      reject(new RpcTimeoutError(method, timeoutMs));
    }, timeoutMs);
    this.pending.set(id, { resolve, reject, timer });
    this.socket.send(JSON.stringify({ id, method, params }));
    return promise as Promise<T>; // the caller only ever sees the read side
  }

  private onMessage(raw: string): void {
    const message = JSON.parse(raw) as RpcResponse;
    const entry = this.pending.get(message.id);
    if (!entry) return; // a late reply after a timeout: nobody is waiting
    this.pending.delete(message.id);
    clearTimeout(entry.timer);
    if (message.ok) entry.resolve(message.result);
    else entry.reject(new Error(message.error));
  }

  private failAll(reason: Error): void {
    for (const [id, entry] of this.pending) {
      clearTimeout(entry.timer);
      entry.reject(reason);
      this.pending.delete(id);
    }
  }
}
```

The checkout code starts all three calls before awaiting any of them. Price and stock are mandatory, so it fails fast if either fails. Shipping is optional, so its outcome is collected with `allSettled`, and that handler is attached right away so a shipping failure can never surface as an unhandled rejection while the code is still awaiting the other two.

```typescript
interface PriceQuote { sku: string; unitPriceCents: number }
interface Availability { sku: string; inStock: number }
interface ShippingEstimate { carrier: string; days: number; costCents: number }

interface CheckoutSummary {
  sku: string;
  quantity: number;
  available: boolean;
  subtotalCents: number;
  shipping: ShippingEstimate | null;
}

async function buildCheckoutSummary(
  rpc: RpcClient,
  sku: string,
  quantity: number,
  postalCode: string,
): Promise<CheckoutSummary> {
  // Start everything first: each call returns a pending future immediately.
  const priceF = rpc.call<PriceQuote>("pricing.quote", { sku, quantity });
  const stockF = rpc.call<Availability>("inventory.check", { sku });
  const shippingF = Promise.allSettled([
    rpc.call<ShippingEstimate>("shipping.estimate", { sku, quantity, postalCode }, 800),
  ]);

  const [price, stock] = await Promise.all([priceF, stockF]);
  const [shipping] = await shippingF;

  return {
    sku,
    quantity,
    available: stock.inStock >= quantity,
    subtotalCents: price.unitPriceCents * quantity,
    shipping: shipping.status === "fulfilled" ? shipping.value : null,
  };
}
```

The most common mistake with futures is to await each call as you make it, which quietly turns parallel work back into sequential work:

```typescript
// Sequential by accident: inventory is not asked until pricing has answered.
const price = await rpc.call<PriceQuote>("pricing.quote", { sku, quantity });
const stock = await rpc.call<Availability>("inventory.check", { sku });
```

Because a future is a value, you can also cache it. Storing the in-flight future, rather than the eventual result, means that ten simultaneous requests for the same SKU share one network call. This is the core of [Request Coalescing](../request-coalescing/):

```typescript
const inFlight = new Map<string, Promise<PriceQuote>>();

function quoteOnce(rpc: RpcClient, sku: string): Promise<PriceQuote> {
  let future = inFlight.get(sku);
  if (!future) {
    future = rpc
      .call<PriceQuote>("pricing.quote", { sku, quantity: 1 })
      .finally(() => inFlight.delete(sku));
    inFlight.set(sku, future);
  }
  return future;
}
```

## When to use

- You call remote services, databases, or file systems and want to overlap waits instead of serializing them.
- You need to combine several asynchronous results: all of them, the first of them, or every outcome regardless of failure.
- Replies arrive on a shared channel and must be routed back to the caller that asked, as in RPC over WebSockets, message queues, or worker threads.
- You hand work to another thread, worker, or [Active Object](../active-object/) and want a handle to its eventual answer.
- You want to deduplicate concurrent requests for the same key by sharing one in-flight result.
- You are on a single-threaded runtime where blocking is not an option at all.

## When to not use

- The operation produces many values over time (price ticks, log lines, query rows in pages). Use an async iterator, a stream, or an observable instead of a future per item.
- The work is fast, synchronous, and CPU-bound. Wrapping it in a promise adds a microtask hop and no parallelism.
- You need cancellation as a first-class operation. A plain future cannot stop the work behind it; pair it with an `AbortSignal` or a scope from [Structured Concurrency](../structured-concurrency/), or pick a library whose tasks are cancellable.
- The caller must not wait at all and does not care about the outcome. Fire-and-forget through a queue says that more honestly than a future nobody reads.
- The "later" is minutes or hours away and must survive a restart. In-memory futures die with the process; use [Asynchronous Request-Reply](../asynchronous-request-reply/) with a status endpoint or a durable workflow.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Starting and combining parallel work is short and readable | Easy to serialize work by accident with an early `await` |
| Errors propagate along the chain like exceptions | Forgotten futures turn failures into unhandled rejections or silent losses |
| Write-once semantics remove subscribe-before-or-after races | No built-in cancellation; abandoned work keeps running |
| Futures are values: cacheable, storable, passable | Hides the cost of what runs behind it; a cheap-looking `await` may be a network round trip |
| `async`/`await` makes asynchronous code read like sequential code | Function coloring: once one function returns a future, its callers usually must too |

The central tension is between convenience and visibility. Futures make concurrency look like ordinary sequential code, which is their great gift, and that same smoothness hides where waits happen, which work runs in parallel, and what happens to work nobody is waiting for any more. Keep the gift and recover the visibility by starting independent calls together on purpose, by giving every future an owner who awaits it or explicitly ignores it, and by attaching a timeout or abort signal to anything that crosses a network.

## Implementation notes

- **Eager versus lazy.** JavaScript promises and Java's `CompletableFuture` start work when created. Rust futures and many effect libraries are lazy and do nothing until polled or run. Know which you have before you build a list of them "for later".
- **Never let a rejection go unobserved.** Node.js terminates the process on an unhandled rejection by default. Attach handlers as soon as you create a future you plan to await later, as the `allSettled` call above does.
- **Settle exactly once.** If you write your own resolver logic, guard against double settlement; the built-in promise ignores it silently, which can hide a bug where two code paths both think they own the outcome.
- **Timeouts belong at the call site.** Wrap remote calls with a deadline (`AbortSignal.timeout` for `fetch`) and see [Deadline Propagation](../deadline-propagation/) for passing the remaining budget downstream.
- **Clean up on every path.** In the example, a timeout deletes the pending entry and a reply clears the timer. Leaked entries in a correlation table are a slow memory leak.
- **Promise pipelining.** Liskov and Shrira, and later the E language and Cap'n Proto, let a caller send a call to the result of a call that has not returned yet, saving round trips. Ordinary JavaScript promises do not do this across the network.
- **Testing.** Inject the transport and a fake clock so tests can settle futures in any order and advance time to trigger timeouts without sleeping.

## Known uses

- JavaScript `Promise` (standardized in ECMAScript 2015, based on the community Promises/A+ specification) and `async`/`await` (ECMAScript 2017).
- Java `Future` (Java 5) and `CompletableFuture` (Java 8), which separates completion from consumption.
- .NET `Task<T>` with `TaskCompletionSource<T>` as the write side, and the Task-based Asynchronous Pattern built on them.
- C++ `std::future` and `std::promise` (C++11).
- Scala `Future` and `Promise` in the standard library.
- Python `asyncio.Future` and `concurrent.futures.Future`.
- Rust's `Future` trait, the lazy, poll-based variant behind `async fn`.

## Related patterns

- [Callback Hell](../callback-hell/): the anti-pattern futures were largely invented to escape.
- [Asynchronous Completion Token](../asynchronous-completion-token/): the identifier that routes a reply to the right resolver, as in the example's request IDs.
- [Asynchronous Request-Reply](../asynchronous-request-reply/): the same idea across service boundaries and long durations, with a durable status resource instead of an in-memory cell.
- [Event Loop](../event-loop/): the scheduler that runs promise continuations in JavaScript.
- [Active Object](../active-object/): returns futures for method calls executed on its own thread.
- [Structured Concurrency](../structured-concurrency/): gives futures owners and scopes so none are abandoned or left running.
- [Request Coalescing](../request-coalescing/): shares one in-flight future among many callers.
- [Monad](../monad/): the algebraic structure behind `then` chaining.
- [Actor Model](../actor-model/): actors often answer a request by completing a future that the asker holds.

## References and further reading

- Barbara Liskov and Liuba Shrira, "Promises: Linguistic Support for Efficient Asynchronous Procedure Calls in Distributed Systems", Proceedings of the ACM SIGPLAN Conference on Programming Language Design and Implementation (PLDI), 1988. <https://doi.org/10.1145/53990.54016>
- Henry G. Baker Jr. and Carl Hewitt, "The Incremental Garbage Collection of Processes", Proceedings of the Symposium on Artificial Intelligence and Programming Languages, ACM, 1977.
- Daniel P. Friedman and David S. Wise, "The Impact of Applicative Programming on Multiprocessing", International Conference on Parallel Processing, 1976.
- Robert H. Halstead Jr., "Multilisp: A Language for Concurrent Symbolic Computation", ACM Transactions on Programming Languages and Systems, 1985.
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, and Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006.
- Promises/A+ specification. <https://promisesaplus.com/>
- MDN Web Docs, "Promise". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise>
- Microsoft, "Task-based asynchronous pattern (TAP) in .NET". <https://learn.microsoft.com/en-us/dotnet/standard/asynchronous-programming-patterns/task-based-asynchronous-pattern-tap>
- Wikipedia, "Futures and promises". <https://en.wikipedia.org/wiki/Futures_and_promises>
