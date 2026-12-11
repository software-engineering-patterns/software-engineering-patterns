---
title: Active Object
slug: active-object
category: concurrency
kind: pattern
summary: Give an object its own thread of control and a request queue, so callers invoke its methods asynchronously and get a future back while the object runs them one at a time.
aliases:
  - Concurrent Object
tags:
  - concurrency
  - asynchronous
  - posa2
  - futures
related:
  - monitor-object
  - future-and-promise
  - actor-model
  - command
  - proxy
  - producer-consumer
  - half-sync-half-async
  - thread-pool
---

# Active Object

## Summary

An active object separates calling a method from running it. A proxy turns each call into a request object, puts it on a queue, and immediately hands the caller a future. A scheduler running on the object's own thread of control takes requests off the queue and executes them one at a time against the real implementation, so the implementation never needs a lock.

## Also known as

Concurrent Object, the alias listed in POSA2. Many actor libraries also describe their actors as active objects.

## Intent

Decouple method invocation from method execution, so that clients can call an object concurrently without blocking, while the object processes those calls sequentially in its own thread and can decide the order in which to run them.

## Problem

Picture the inventory service of an online store. Checkout, the returns desk, the warehouse scanner app, and a nightly restock job all change stock levels for the same SKUs. Each operation reads the current quantity, checks a rule ("never sell below zero", "hold back five units for marketplace orders"), writes the new quantity to the database, and publishes an event.

In a multithreaded runtime, two checkouts can read "3 units left" at the same moment and both sell 2. In Node.js you might think the single thread protects you, but it does not: each operation awaits the database write, and while it waits, another operation runs and reads the old quantity. Either way you have a [race condition](https://en.wikipedia.org/wiki/Race_condition).

The obvious fix is a lock around every method. That works until the methods get interesting. A reservation for an item that is out of stock should wait for the restock job instead of failing. Callers on the request path should not block while the database is slow. And every new method is one more place where someone can forget to take the lock, or take two locks in the wrong order.

What you want is for the inventory to behave like a single clerk behind a counter: everyone drops off a request slip and gets a claim ticket, and the clerk works through the slips in an order the clerk chooses.

## Context and forces

- **Callers should not block.** Request handlers want to fire off work and get on with other things, collecting the result later.
- **The state should stay simple.** The code that owns the stock levels is easier to write and test if it can assume nothing else touches the state while it runs.
- **Some calls must wait for a condition.** A reservation may need to wait until stock arrives, and that waiting should not hold up unrelated calls.
- **Order matters, but not always first-come, first-served.** Restocks should jump ahead of reservations that are waiting for them.
- **Concurrency has overhead.** A queue, a scheduler, and a context switch per call cost more than a direct method call.

## Solution

Split the object into a public face that callers see and a private engine that does the work, joined by a queue.

The participants are:

- **Proxy**: exposes the same methods as the real object. Each method packages its arguments into a method request, enqueues it, and returns a [future](https://en.wikipedia.org/wiki/Futures_and_promises) (a `Promise` in TypeScript). It is a [Proxy](../proxy/) in the classic sense.
- **Method request**: a [Command](../command/) object that holds the call's arguments, a guard that says whether the call can run yet, and the code that runs it.
- **Activation list**: the queue of pending method requests.
- **Scheduler**: runs in the active object's thread of control. It repeatedly picks a runnable request from the activation list (one whose guard is true) and executes it.
- **Servant**: the real implementation. Only the scheduler calls it, one request at a time, so it holds plain, unsynchronized state.
- **Future**: the caller's handle to the eventual result or error.

The guard is what makes this more than a queue in front of a class. A method request whose precondition is false stays on the list while later requests run, and the scheduler checks it again after each state change.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant P as Proxy
    participant A as Activation list
    participant S as Scheduler
    participant V as Servant
    C->>P: reserve(order, sku, qty)
    P->>A: enqueue(MethodRequest)
    P-->>C: Promise
    S->>A: take next runnable request
    A-->>S: MethodRequest (guard true)
    S->>V: reserve(order, sku, qty)
    V-->>S: reservation id
    S-->>C: resolve Promise
```

The client's call returns as soon as the proxy has queued the request. From then on the client holds only a future. The scheduler, which owns the servant, dequeues requests whose guards pass, runs them in turn, and settles each future. Requests whose guards fail stay queued until a later request changes the servant's state.

## Example

This example serializes inventory operations in one async scheduler loop. The servant's methods await database writes, and the scheduler waits for each one to finish before starting the next, so no two operations ever interleave. Reservations can optionally wait for stock to arrive.

```typescript
interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

interface Runnable {
  readonly name: string;
  canRun(): boolean;
  run(): Promise<void>;
  fail(reason: unknown): void;
}

class MethodRequest<T> implements Runnable {
  private readonly result = deferred<T>();

  constructor(
    readonly name: string,
    private readonly body: () => Promise<T>,
    private readonly guard: () => boolean = () => true,
  ) {}

  get promise(): Promise<T> {
    return this.result.promise;
  }

  canRun(): boolean {
    return this.guard();
  }

  async run(): Promise<void> {
    try {
      this.result.resolve(await this.body());
    } catch (error) {
      this.result.reject(error);
    }
  }

  fail(reason: unknown): void {
    this.result.reject(reason);
  }
}

export class QueueFullError extends Error {}

class Scheduler {
  private readonly activationList: Runnable[] = [];
  private wake: (() => void) | undefined;
  private stopped = false;
  private readonly loop: Promise<void>;

  constructor(private readonly capacity: number) {
    this.loop = this.dispatch();
  }

  submit<T>(request: MethodRequest<T>): Promise<T> {
    if (this.stopped) return Promise.reject(new Error("scheduler stopped"));
    if (this.activationList.length >= this.capacity) {
      return Promise.reject(new QueueFullError(`${request.name}: activation list full`));
    }
    this.activationList.push(request);
    this.nudge();
    return request.promise;
  }

  // Re-check guards, for example after a deadline passes.
  nudge(): void {
    this.wake?.();
    this.wake = undefined;
  }

  async stop(): Promise<void> {
    this.stopped = true;
    this.nudge();
    await this.loop;
    for (const pending of this.activationList.splice(0)) {
      pending.fail(new Error("scheduler stopped"));
    }
  }

  private async dispatch(): Promise<void> {
    while (!this.stopped) {
      const index = this.activationList.findIndex((r) => r.canRun());
      if (index >= 0) {
        const [next] = this.activationList.splice(index, 1);
        await next!.run(); // one request at a time, even across awaits
        continue;
      }
      await new Promise<void>((resolve) => (this.wake = resolve));
    }
  }
}

interface StockStore {
  saveLevel(sku: string, quantity: number): Promise<void>;
  saveReservation(orderId: string, sku: string, quantity: number): Promise<string>;
}

export class InsufficientStockError extends Error {}

// The servant: plain state, no locks.
class InventoryServant {
  private readonly levels = new Map<string, number>();

  constructor(private readonly store: StockStore) {}

  available(sku: string): number {
    return this.levels.get(sku) ?? 0;
  }

  async restock(sku: string, quantity: number): Promise<number> {
    const next = this.available(sku) + quantity;
    await this.store.saveLevel(sku, next);
    this.levels.set(sku, next);
    return next;
  }

  async reserve(orderId: string, sku: string, quantity: number): Promise<string> {
    const current = this.available(sku);
    if (current < quantity) {
      throw new InsufficientStockError(`${sku}: wanted ${quantity}, have ${current}`);
    }
    await this.store.saveLevel(sku, current - quantity);
    this.levels.set(sku, current - quantity);
    return this.store.saveReservation(orderId, sku, quantity);
  }
}

// The proxy: the only thing callers see.
export class Inventory {
  constructor(
    private readonly servant: InventoryServant,
    private readonly scheduler: Scheduler,
  ) {}

  restock(sku: string, quantity: number): Promise<number> {
    return this.scheduler.submit(
      new MethodRequest("restock", () => this.servant.restock(sku, quantity)),
    );
  }

  reserve(orderId: string, sku: string, quantity: number, waitMs = 0): Promise<string> {
    const deadline = Date.now() + waitMs;
    if (waitMs > 0) setTimeout(() => this.scheduler.nudge(), waitMs);
    return this.scheduler.submit(
      new MethodRequest(
        "reserve",
        () => this.servant.reserve(orderId, sku, quantity),
        // Run when stock is there, or when it is time to give up and fail.
        () => this.servant.available(sku) >= quantity || Date.now() >= deadline,
      ),
    );
  }

  available(sku: string): Promise<number> {
    return this.scheduler.submit(
      new MethodRequest("available", async () => this.servant.available(sku)),
    );
  }

  shutdown(): Promise<void> {
    return this.scheduler.stop();
  }
}

export function createInventory(store: StockStore): Inventory {
  return new Inventory(new InventoryServant(store), new Scheduler(10_000));
}
```

Here it is in use. Two checkouts race for the last units, and a backorder waits for the restock that arrives a moment later.

```typescript
const store: StockStore = {
  async saveLevel() {
    await new Promise((r) => setTimeout(r, 20)); // simulated database latency
  },
  async saveReservation(orderId) {
    return `res-${orderId}`;
  },
};

const inventory = createInventory(store);
await inventory.restock("SKU-BLUE-MUG", 3);

const results = await Promise.allSettled([
  inventory.reserve("A-100", "SKU-BLUE-MUG", 2),
  inventory.reserve("A-101", "SKU-BLUE-MUG", 2),          // fails: only 1 left
  inventory.reserve("A-102", "SKU-BLUE-MUG", 4, 5_000),   // waits for stock
  (async () => {
    await new Promise((r) => setTimeout(r, 100));
    return inventory.restock("SKU-BLUE-MUG", 10);
  })(),
]);

console.log(results.map((r) => r.status)); // fulfilled, rejected, fulfilled, fulfilled
console.log(await inventory.available("SKU-BLUE-MUG")); // 7
await inventory.shutdown();
```

The servant awaits a 20 ms write in the middle of `reserve`, which is exactly where a naive async class would let a second reservation read stale stock. Here it cannot, because the scheduler does not start the next request until the current one settles. The backorder (`A-102`) sits on the activation list while other work runs, and the restock's arrival makes its guard true.

## When to use

- Many callers invoke operations on one stateful component, and you want the component's code to be written as if it were single-threaded.
- Callers should get a future back instead of blocking, for example a UI thread that must stay responsive or a request handler with its own timeout.
- Some operations have preconditions that may become true later, and you want them to wait without blocking other operations.
- You want to control execution order with a policy (priority, fairness, deadline) rather than whoever grabbed the lock first.
- The object wraps a resource that must only be touched from one thread, such as a UI toolkit, a hardware device, or a non-thread-safe client library.

## When to not use

- The operations are short and contention is low. A [Monitor Object](../monitor-object/) or a simple lock costs far less than a queue and a context switch per call.
- Callers need the result immediately and would just await the future on the next line anyway; you have added latency and gained nothing.
- The work is CPU-bound and parallelizable. One active object runs one request at a time; use a [Thread Pool](../thread-pool/) or [Fork-Join](../fork-join/) instead.
- You need many independent components that each serialize their own state and message each other. That is the [Actor Model](../actor-model/), with its supervision and addressing, rather than one hand-built active object.
- The state lives in a database that already provides transactions or [Optimistic Concurrency Control](../optimistic-concurrency-control/); serializing in memory duplicates that work and breaks once you run two instances.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Servant code needs no locks and is easy to reason about | Every call pays for allocation, queuing, and a thread or task hop |
| Callers never block on the servant | Results arrive later; callers must handle futures and errors asynchronously |
| Guards let calls wait for preconditions without blocking others | A guard that never becomes true leaves a request queued forever unless you add deadlines |
| The scheduler can apply ordering policies | One scheduler is a throughput ceiling and a single point of contention |
| Easy to test the servant on its own, synchronously | Debugging is harder: stack traces stop at the queue |

The central tension is between simplicity inside the object and cost at its edges. Moving all synchronization into one queue makes the servant trivially correct, but every caller now deals with asynchrony, and the queue becomes the bottleneck. Use an active object when correctness of complicated, stateful logic is worth more than the latency of each call, and bound the activation list so a flood of callers gets rejected rather than queued without limit.

## Implementation notes

- **Bound the activation list.** An unbounded queue hides overload until memory runs out. Reject with a clear error, as `QueueFullError` does, and let callers apply [Load Shedding](../load-shedding/) or back off.
- **Give guards deadlines.** A guarded request with no timeout is a leak waiting to happen. The example nudges the scheduler when a deadline passes so the request can run and fail cleanly.
- **Scanning for runnable requests is O(n).** That is fine for hundreds of queued requests. For more, keep separate queues per guard condition and only re-check the ones a state change could affect.
- **Real threads.** In Java or C++, the scheduler runs on a dedicated thread and the activation list is a thread-safe queue. In JavaScript you can put the servant in a worker (`worker_threads` or a Web Worker) and use `postMessage` as the activation list, which adds true parallelism with the caller at the cost of copying arguments.
- **Do not call back into the proxy from the servant and await it.** The scheduler is busy running the current request, so the nested request can never start: a self-deadlock.
- **Test the servant directly.** It is a plain class; unit-test its rules synchronously and keep a few integration tests for ordering and guard behavior.

## Known uses

- Lavender and Schmidt describe the pattern from its use in communication gateways and in the ACE (ADAPTIVE Communication Environment) C++ framework, which ships `ACE_Task` and `ACE_Activation_Queue` for building active objects.
- Android's `Looper` and `Handler` turn a thread into an active object: other threads post messages to the handler, and the looper runs them on its own thread.
- UI toolkits such as Swing (`SwingUtilities.invokeLater`) and WPF (`Dispatcher.InvokeAsync`) make the UI thread an active object that owns all widget state.
- Actor runtimes such as Akka and Microsoft Orleans generalize the idea: each actor is an active object with a mailbox and a single logical thread.

## Related patterns

- [Monitor Object](../monitor-object/): the synchronous alternative. Callers run the method on their own thread under a lock instead of handing it to the object's thread.
- [Future and Promise](../future-and-promise/): the result handle every active object method returns.
- [Command](../command/): the method request is a command object with a guard.
- [Proxy](../proxy/): the client-facing half of the pattern.
- [Actor Model](../actor-model/): many active objects that communicate only by messages, with addressing and supervision.
- [Producer-Consumer](../producer-consumer/): the activation list is a producer-consumer queue with a single consumer.
- [Half-Sync/Half-Async](../half-sync-half-async/): often uses active objects as the queueing layer between the asynchronous and synchronous halves.
- [Thread Pool](../thread-pool/): what you reach for when requests are independent and you want parallelism rather than serialization.

## References and further reading

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> Chapter 5 covers Active Object.
- R. Greg Lavender and Douglas C. Schmidt, "Active Object: An Object Behavioral Pattern for Concurrent Programming", in *Pattern Languages of Program Design 2*, edited by John Vlissides, James Coplien, and Norman Kerth, Addison-Wesley, 1996. <https://www.dre.vanderbilt.edu/~schmidt/PDF/Act-Obj.pdf>
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, 2nd edition, Addison-Wesley, 1999.
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, and Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006. <https://jcip.net/>
- Android Developers, "Looper" API reference. <https://developer.android.com/reference/android/os/Looper>
- Node.js documentation, "Worker threads". <https://nodejs.org/api/worker_threads.html>
- Wikipedia, "Active object". <https://en.wikipedia.org/wiki/Active_object>
