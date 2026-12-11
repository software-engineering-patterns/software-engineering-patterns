---
title: Sequential Coupling
slug: sequential-coupling
category: anti-patterns
kind: anti-pattern
summary: A class works only if callers invoke its methods in one particular order, and nothing in its interface tells them what that order is.
aliases:
  - Temporal Coupling
tags:
  - api-design
  - coupling
  - object-oriented-design
  - encapsulation
related:
  - typestate
  - builder
  - template-method
  - resource-acquisition-is-initialization
  - finite-state-machine
  - temporary-field
  - design-by-contract
  - fluent-interface
---

# Sequential Coupling

## Summary

Sequential coupling is an object whose methods must be called in a fixed order (`init()` before `load()`, `open()` before `write()`, `close()` before `submit()`) while its interface lets you call any of them at any time. The order lives in documentation, in the heads of the original authors, or in an exception that fires at run time. Every caller must rediscover the protocol, and the compiler cannot help, because as far as the type system is concerned every sequence is legal.

## Also known as

Temporal Coupling, the name used by Andrew Hunt and David Thomas in *The Pragmatic Programmer* and by Mark Seemann, who calls it a design smell in API (application programming interface) design. Be careful: in distributed systems, "temporal coupling" more often means that two services must both be available at the same moment for a request to succeed. That is a different problem with different cures (asynchronous [Messaging](../messaging/), queues). This page is about call order inside one object or module.

## Symptoms

- **Methods named `init`, `setup`, `begin`, `start`, `open`, `prepare`, or `configure`.** The Wikipedia definition points to these prefixes as the classic tell. A public `initialize()` method almost always means the constructor did not finish the job.
- **Runtime errors about state.** "Connection not open", "Not initialized", "Call prepare() first", "Builder already consumed". The object knows the order; it just cannot express it in types.
- **Nullable fields set by one method and read by another.** A field that is `undefined` until `connect()` runs, guarded by `if (!this.socket) throw`, is the [Temporary Field](../temporary-field/) smell and the mechanism of sequential coupling.
- **Silent misbehavior instead of errors.** The worse variant does not throw: calling `flush()` before `open()` does nothing, and data is lost. Wikipedia's analogy is a car that does not crash when you press the gas without starting the engine; it simply does not move.
- **Copy-pasted call sequences.** Every caller has the same five lines in the same order, because that is the only order that works. Those lines are the protocol, written down once per caller.
- **Tests that set up objects step by step** and break when someone reorders the setup.

## Causes

- **Two-phase construction.** Frameworks and older patterns that require a no-argument constructor followed by setters or an `init` method push the real construction work into a separate call.
- **Asynchronous setup.** Constructors in TypeScript cannot be `async`, so a class that needs a network connection grows an `await client.connect()` that callers must remember.
- **Wrapping a stateful protocol directly.** File handles, database transactions, payment terminals, and printer queues have real lifecycles. Exposing each protocol step as a public method mirrors the wire protocol instead of designing an API.
- **Incremental growth.** A class starts with one method. A second method needs some preparation, so a `prepare()` is added "for now". Then a `finish()` to clean up.
- **Optimizing for flexibility.** Authors expose every step so advanced callers can interleave them, and every ordinary caller pays for it.

## Consequences

- **Bugs move from compile time to run time.** The order is a precondition (in [Design by Contract](../design-by-contract/) terms) that no type checks. Misuse surfaces in production, sometimes as data loss rather than an exception.
- **Callers are coupled to the object's internal state machine.** Changing the protocol (adding a required `authenticate()` step, for instance) silently breaks every caller that does not know about it.
- **Resource leaks.** If `close()` must follow `open()`, any caller that throws in between leaks a connection, a file handle, or a lock, unless every caller writes the same `try`/`finally`.
- **Discoverability suffers.** Autocomplete offers all methods at all times, so a new developer has no way to learn the order from the code itself.
- **Concurrency hazards.** Two callers sharing one object can interleave steps, so one caller's `begin()` meets the other's `commit()`.

## Example

A warehouse service generates shipping labels through a carrier API. The carrier requires a batch to be opened, shipments added, the batch closed (which locks pricing), and then submitted. The client class mirrors those steps.

```typescript
interface Shipment { orderId: string; weightGrams: number; postalCode: string }
interface CarrierHttp {
  post<T>(path: string, body: unknown): Promise<T>;
}

export class LabelBatchClient {
  private accountId?: string;
  private batchId?: string;
  private closed = false;

  constructor(private readonly http: CarrierHttp) {}

  configure(accountId: string): void {
    this.accountId = accountId;
  }

  async open(): Promise<void> {
    if (!this.accountId) throw new Error("configure() must be called before open()");
    const res = await this.http.post<{ batchId: string }>("/batches", { accountId: this.accountId });
    this.batchId = res.batchId;
  }

  async add(shipment: Shipment): Promise<void> {
    if (!this.batchId) throw new Error("Batch not open");
    if (this.closed) throw new Error("Batch already closed");
    await this.http.post(`/batches/${this.batchId}/shipments`, shipment);
  }

  async close(): Promise<void> {
    if (!this.batchId) throw new Error("Batch not open");
    await this.http.post(`/batches/${this.batchId}/close`, {});
    this.closed = true;
  }

  async submit(): Promise<string[]> {
    // Forgot to check "closed"; the carrier rejects it with an opaque 409.
    const res = await this.http.post<{ labelUrls: string[] }>(`/batches/${this.batchId}/submit`, {});
    return res.labelUrls;
  }
}

// Every caller must know the dance.
async function printNightlyLabels(http: CarrierHttp, shipments: Shipment[]): Promise<string[]> {
  const client = new LabelBatchClient(http);
  client.configure("ACME-WEST");
  await client.open();
  for (const s of shipments) await client.add(s); // if this throws, the batch stays open on the carrier side
  await client.close();
  return client.submit();
}
```

The class has five public methods and exactly one correct way to call them. `submit()` before `close()` returns a confusing HTTP 409 from the carrier. An exception in the `for` loop leaves an open batch on the carrier's side, which counts against a daily limit. A second caller that reuses the same client after `submit()` gets "Batch already closed" from `add()`. Nothing in the signatures hints at any of this.

## Refactored solution

There are three complementary cures. Pick the lightest one that removes the ordering burden from callers.

**1. Do the required setup in construction.** Required values go in constructor parameters, and async setup goes in a static factory, so an object that exists is already usable. That removes `configure()` and `open()` from the protocol.

**2. Encode the remaining states in types.** Each step returns a new object that exposes only the operations valid in the next state. This is the [Typestate](../typestate/) technique, related to a staged [Builder](../builder/). An open batch has `add()` and `close()`; a closed batch has only `submit()`. Wrong orders no longer compile.

**3. Own the sequence for the caller.** When most callers want the same full sequence, provide one function that runs it, with cleanup guaranteed. This is the "execute around" idea behind [Template Method](../template-method/) and [Resource Acquisition Is Initialization](../resource-acquisition-is-initialization/): the caller supplies the variable part, and the API supplies the order.

```typescript
interface Shipment { orderId: string; weightGrams: number; postalCode: string }
interface CarrierHttp { post<T>(path: string, body: unknown): Promise<T> }

export class OpenBatch {
  private constructor(private readonly http: CarrierHttp, readonly batchId: string) {}

  static async open(http: CarrierHttp, accountId: string): Promise<OpenBatch> {
    const res = await http.post<{ batchId: string }>("/batches", { accountId });
    return new OpenBatch(http, res.batchId);
  }

  async add(shipment: Shipment): Promise<void> {
    await this.http.post(`/batches/${this.batchId}/shipments`, shipment);
  }

  async close(): Promise<ClosedBatch> {
    await this.http.post(`/batches/${this.batchId}/close`, {});
    return new ClosedBatch(this.http, this.batchId);
  }

  async abandon(): Promise<void> {
    await this.http.post(`/batches/${this.batchId}/cancel`, {});
  }
}

export class ClosedBatch {
  constructor(private readonly http: CarrierHttp, readonly batchId: string) {}

  async submit(): Promise<string[]> {
    const res = await this.http.post<{ labelUrls: string[] }>(`/batches/${this.batchId}/submit`, {});
    return res.labelUrls;
  }
}

// The common case: one call, ordering and cleanup handled inside.
export async function createLabels(
  http: CarrierHttp,
  accountId: string,
  shipments: readonly Shipment[],
): Promise<string[]> {
  const batch = await OpenBatch.open(http, accountId);
  try {
    for (const s of shipments) await batch.add(s);
  } catch (err) {
    await batch.abandon();
    throw err;
  }
  const closed = await batch.close();
  return closed.submit();
}

// Usage
declare const http: CarrierHttp;
const urls = await createLabels(http, "ACME-WEST", [
  { orderId: "ord-881", weightGrams: 1_200, postalCode: "94107" },
  { orderId: "ord-882", weightGrams: 450, postalCode: "10001" },
]);
console.log(`Printed ${urls.length} labels`);

// Advanced callers still get control, but the types enforce the order:
// (await OpenBatch.open(http, "ACME-WEST")).submit();  // compile error: no 'submit' on OpenBatch
```

The state machine still exists, because the carrier's protocol has one, but it is now visible in the types: `OpenBatch` and `ClosedBatch` are the states, and the methods are the transitions. There are no nullable fields and no "not open" checks, because an `OpenBatch` that is not open cannot be constructed. Most callers never see the states at all; they call `createLabels`.

On TypeScript 5.2 or later with the `esnext.disposable` library available, you can also implement `Symbol.asyncDispose` on `OpenBatch` and let callers write `await using batch = await OpenBatch.open(...)`, so cleanup runs automatically on scope exit. That is the language-level form of RAII (resource acquisition is initialization).

## When to use

Some ordering requirements are acceptable and even expected:

- **Well-known lifecycle protocols.** `open`/`read`/`close` on files and `begin`/`commit`/`rollback` on database transactions are so familiar that a thin wrapper exposing them is fine, especially when a higher-level helper also exists.
- **Low-level building blocks behind a safer facade.** A driver can expose raw steps if the library's public entry point owns the sequence.
- **Framework lifecycle hooks.** UI (user interface) components with `mount` and `unmount` callbacks are sequentially coupled, but the framework, not the application, calls them in order. The [Hollywood Principle](../hollywood-principle/) makes this safe.
- **Performance-critical code** where allocating a new object per state transition is measurably too expensive, and the API is internal with few callers.

## When to not use

- **When the object is a public or widely used API.** Every caller pays for the protocol, and every protocol change breaks some of them.
- **When a missing step fails silently.** Data loss or no-ops are worse than exceptions; redesign so the wrong order cannot happen.
- **When the steps hold resources.** Connections, locks, and file handles need guaranteed cleanup, which means an API that owns the sequence.
- **When the order exists only because construction was split.** If `init()` just finishes what the constructor started, merge them.
- **When callers all repeat the same sequence.** Write it once as a function and let callers use that.

## Related patterns

- [Typestate](../typestate/): the type-level cure; each state is a distinct type with only its valid operations.
- [Builder](../builder/): a staged or step builder turns a required construction order into types, and a single `build()` replaces scattered setters.
- [Template Method](../template-method/): the classic refactoring for sequential coupling; the base algorithm owns the order and subclasses fill in the steps.
- [Resource Acquisition Is Initialization](../resource-acquisition-is-initialization/): ties setup and cleanup to object lifetime so callers cannot forget either.
- [Finite-State Machine](../finite-state-machine/): makes the hidden protocol explicit when the states are many or the transitions are data-driven.
- [Temporary Field](../temporary-field/): the code smell of fields valid only between certain calls, the usual mechanism behind sequential coupling.
- [Design by Contract](../design-by-contract/): names the ordering as a precondition; useful for documenting it, though only types can enforce it before run time.
- [Fluent Interface](../fluent-interface/): chained calls can either hide the order (good) or make long required chains (bad); combine with typestate to get the good kind.

## References and further reading

- Wikipedia, "Sequential coupling". <https://en.wikipedia.org/wiki/Sequential_coupling>
- Andrew Hunt and David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999. The section on temporal coupling and designing for concurrency.
- Mark Seemann, "Design Smell: Temporal Coupling", ploeh blog, May 24, 2011. Part of his series on poka-yoke (mistake-proofing) API design. <https://blog.ploeh.dk/2011/05/24/DesignSmellTemporalCoupling/>
- Robert E. Strom and Shaula Yemini, "Typestate: A Programming Language Concept for Enhancing Software Reliability", *IEEE Transactions on Software Engineering*, 1986. The origin of typestate.
- Wikipedia, "Typestate analysis". <https://en.wikipedia.org/wiki/Typestate_analysis>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Template Method and Builder.
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Builders for objects with many parameters, and the problems of two-phase construction.
- Bertrand Meyer, *Object-Oriented Software Construction*, 2nd edition, Prentice Hall, 1997. Preconditions and class invariants as the contract a caller must honor.
- TypeScript documentation, "TypeScript 5.2 release notes", for `using` declarations and explicit resource management. <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html>
