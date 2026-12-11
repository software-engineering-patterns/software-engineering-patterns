---
title: Thread-Local Storage
slug: thread-local-storage
category: concurrency
kind: pattern
summary: Give each thread (or each asynchronous call chain) its own copy of a logically global variable, reached through one shared access point, so it needs no locking and never leaks between concurrent requests.
aliases:
  - Thread-Specific Storage
  - Async Local Storage
  - Context Propagation
tags:
  - concurrency
  - posa2
  - context
  - observability
related:
  - singleton
  - monitor-object
  - thread-pool
  - copy-on-write
  - double-checked-locking
  - structured-concurrency
---

# Thread-Local Storage

## Summary

Thread-Local Storage lets many threads use one logically global name, such as `currentRequest` or `errno`, while each thread actually reads and writes its own private copy. Because no copy is shared, no lock is needed. In asynchronous runtimes such as Node.js, the same idea applies to a chain of async calls instead of a thread, and goes by names like async-local storage or context propagation.

## Also known as

Thread-Specific Storage, the name used in POSA2. Async Local Storage (Node.js), `AsyncLocal<T>` (.NET), context variables (Python's `contextvars`), and context propagation (OpenTelemetry) are the asynchronous variants.

## Intent

Allow multiple threads to use one logically global access point to retrieve an object that is local to each thread, without incurring locking overhead on each access and without passing the object through every function signature.

## Problem

A multi-tenant scheduling service handles booking requests for hundreds of clinics. Every log line must carry the request's correlation ID and tenant ID so that support can trace a complaint. Every database query must go to the tenant's schema. Every outgoing call to the SMS provider must forward the correlation ID in a header.

The first version threaded a `ctx` parameter through every function. It worked, but `ctx` now appears in four hundred signatures, including pure helpers that only pass it along so that something three layers down can log. Adding a field to the context touches nothing, but adding logging to a helper that did not take `ctx` means changing every caller up the stack.

Someone proposed a module-level `let currentTenant`. That works in a test and fails in production: the service handles many requests concurrently, and while request A awaits the database, request B overwrites `currentTenant`. When A resumes, it writes B's booking into B's clinic. A global shared across concurrent work is a [race condition](https://en.wikipedia.org/wiki/Race_condition) with excellent ergonomics.

What you want is something that reads like a global but is private to each unit of concurrent work.

## Context and forces

- **Some data is ambient.** Correlation IDs, the current user, the locale, a transaction handle, and trace spans are relevant everywhere and owned by no single function.
- **Explicit parameters are honest but noisy.** They make dependencies visible and also bury business code under plumbing.
- **Shared globals are convenient but unsafe** once more than one request is in flight.
- **Locks around a shared global do not help.** The problem is not torn writes; it is that each request needs a different value.
- **Hidden state hurts testability.** Anything a function reads implicitly must be set up in every test that calls it.

## Solution

Provide one access point that every thread uses, and have it resolve to a per-thread object behind the scenes.

The participants, as POSA2 describes them, are:

- **Thread-specific object proxy**: the one global name application code uses, such as `requestContext.get()`. It looks up the calling thread's object.
- **Key**: an identifier for this particular thread-local variable, created once.
- **Key factory**: creates keys and, in some implementations, registers cleanup functions.
- **Thread-specific object set**: a table owned by each thread that maps keys to that thread's objects. Because only the owning thread touches its table, lookups need no lock.
- **Thread-specific object**: the value itself, one per thread per key.

Most languages build this in. C and C++ have `thread_local` and `pthread_key_create`, Java has `ThreadLocal<T>`, Rust has `thread_local!`, and .NET has `[ThreadStatic]` and `ThreadLocal<T>`.

In asynchronous code a request does not own a thread: it hops between threads, or shares a single thread with every other request. Thread-local values would leak from one request to another. Async runtimes therefore attach the storage to the logical call chain instead. When a request starts, you run its handler inside a context; every callback, promise continuation, and timer created from that handler inherits the context, and other requests never see it.

## Structure

```mermaid
flowchart LR
    subgraph ReqA["Request A call chain"]
        A1["handler"] --> A2["bookingService"] --> A3["logger"]
    end
    subgraph ReqB["Request B call chain"]
        B1["handler"] --> B2["bookingService"] --> B3["logger"]
    end
    P["requestContext.get()"]
    A3 --> P
    B3 --> P
    P --> SA["Store for A: tenant clinic-17, corr 9f2c"]
    P --> SB["Store for B: tenant clinic-42, corr 77ab"]
```

Both call chains use the same function, `requestContext.get()`, and the same code paths. The runtime routes each lookup to the store that belongs to the calling chain, so the logger in request A sees clinic 17 and the logger in request B sees clinic 42, even when the two requests interleave on one thread.

## Example

Node.js provides `AsyncLocalStorage` in `node:async_hooks`. This example wraps it in a small, typed request context, then uses it for logging, tenant routing, and outbound header propagation.

```typescript
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

export interface RequestContext {
  readonly correlationId: string;
  readonly tenantId: string;
  readonly userId: string | undefined;
  readonly startedAt: number;
}

const storage = new AsyncLocalStorage<RequestContext>();

export const requestContext = {
  run<T>(context: RequestContext, fn: () => Promise<T>): Promise<T> {
    return storage.run(context, fn);
  },

  get(): RequestContext {
    const ctx = storage.getStore();
    if (!ctx) throw new Error("no request context: called outside requestContext.run()");
    return ctx;
  },

  tryGet(): RequestContext | undefined {
    return storage.getStore();
  },
};

export const log = {
  info(message: string, fields: Record<string, unknown> = {}): void {
    const ctx = requestContext.tryGet();
    console.log(
      JSON.stringify({
        level: "info",
        message,
        correlationId: ctx?.correlationId,
        tenantId: ctx?.tenantId,
        elapsedMs: ctx ? Date.now() - ctx.startedAt : undefined,
        ...fields,
      }),
    );
  },
};
```

The context is immutable. If a piece of code needs to add something (an authenticated user, say), it starts a nested `run` with a new object rather than mutating the shared one. Now the business code, which takes no context parameter at all:

```typescript
interface Db {
  query<T>(schema: string, sql: string, params: unknown[]): Promise<T[]>;
}
declare const db: Db;

async function findOpenSlots(clinicRoomId: string, day: string): Promise<string[]> {
  const { tenantId } = requestContext.get();
  const rows = await db.query<{ starts_at: string }>(
    `tenant_${tenantId}`,
    "select starts_at from slots where room_id = $1 and day = $2 and booked = false",
    [clinicRoomId, day],
  );
  log.info("slots loaded", { count: rows.length });
  return rows.map((r) => r.starts_at);
}

async function sendConfirmationSms(phone: string, text: string): Promise<void> {
  const { correlationId } = requestContext.get();
  await fetch("https://sms.example.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-correlation-id": correlationId },
    body: JSON.stringify({ to: phone, text }),
  });
}

export async function bookAppointment(roomId: string, day: string, phone: string): Promise<string> {
  const slots = await findOpenSlots(roomId, day);
  if (slots.length === 0) throw new Error("no open slots");
  await sendConfirmationSms(phone, `Your appointment is booked for ${slots[0]}`);
  log.info("appointment booked", { slot: slots[0] });
  return slots[0]!;
}
```

Finally, the edge of the system establishes the context once per request:

```typescript
import { createServer } from "node:http";

createServer((req, res) => {
  const context: RequestContext = {
    correlationId: String(req.headers["x-correlation-id"] ?? randomUUID()),
    tenantId: String(req.headers["x-tenant-id"] ?? "unknown"),
    userId: undefined,
    startedAt: Date.now(),
  };

  void requestContext.run(context, async () => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      const slot = await bookAppointment(
        url.searchParams.get("room") ?? "",
        url.searchParams.get("day") ?? "",
        url.searchParams.get("phone") ?? "",
      );
      res.writeHead(201, { "content-type": "application/json" }).end(JSON.stringify({ slot }));
    } catch (error) {
      log.info("booking failed", { error: String(error) });
      res.writeHead(409).end();
    }
  });
}).listen(8080);
```

Two requests for different clinics can interleave at every `await` above, and each still logs, queries, and calls out with its own tenant and correlation ID. The business functions stay free of plumbing, and the one place that knows how the context is created is the request boundary.

## When to use

- Cross-cutting, request-scoped data (correlation IDs, trace spans, tenant, locale, the current user) is needed deep in the call stack by code that otherwise has nothing to do with it.
- A per-thread cache or buffer avoids lock contention on a hot path, for example a per-thread random number generator, date formatter, or allocation arena.
- You are wrapping a legacy API that reports results through a global, such as C's [errno](https://en.wikipedia.org/wiki/Errno.h), and must make it safe for threads.
- A framework needs to bind a resource, such as a database transaction, to the current unit of work so that nested calls join it automatically.

## When to not use

- The data is a real input to the function's logic. A price calculation that depends on the customer's currency should take the currency as a parameter, so the dependency is visible and testable.
- Threads come from a [Thread Pool](../thread-pool/) and you cannot reliably clear values at the end of each task. Values leak into the next task that reuses the thread, which is how one customer's data ends up in another customer's log line.
- You need to share state between threads. That calls for a [Monitor Object](../monitor-object/) or another synchronized structure, not private copies.
- The "context" is really global configuration that never varies per request. A plain module constant or a [Singleton](../singleton/) is simpler.
- In async runtimes, do not use thread-local storage at all for request data; use the async-local variant, because many requests share one thread.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No locking: each thread or call chain owns its copy | Hidden dependency: functions read data that does not appear in their signature |
| Removes context parameters from hundreds of signatures | Tests must set up the context, or code fails at a distance |
| Makes legacy global-based APIs safe for threads | Values leak across tasks when pooled threads are not cleaned up |
| Lets frameworks propagate traces and transactions automatically | Async variants have a measurable overhead per async operation |
| One access point is easy to find and change | Easy to overuse until it becomes a grab bag of global state |

The central tension is between explicitness and convenience. Every value you move into thread-local storage disappears from function signatures, which removes noise and also removes information. Reserve it for data that is truly ambient (who, which tenant, which trace) and keep anything that changes a function's result in its parameters.

## Implementation notes

- **Clean up pooled threads.** In Java, call `ThreadLocal.remove()` in a `finally` block at the end of each task. Leaked values cause data mix-ups and, in application servers, classloader memory leaks.
- **Make context values immutable.** Mutating a shared context object from a child task changes it for the parent and siblings too. Create a new context and run the child inside it instead.
- **Know where propagation breaks.** Async context survives `await`, timers, and promise chains, but can be lost through custom thread pools, some native add-ons, and event emitters registered before the context existed. Test the paths that matter.
- **Fail loudly when context is missing.** A `get()` that throws, as above, finds a missing `run()` immediately; a `tryGet()` is for code, like the logger, that can run outside requests.
- **Worker threads are separate.** In Node.js, module-level variables are already per-worker, which is thread-local storage for free, but nothing propagates across `postMessage` unless you send it.
- **Java virtual threads and structured concurrency.** Java's `ScopedValue` offers an immutable, bounded alternative to `ThreadLocal` that suits many cheap threads and fits [Structured Concurrency](../structured-concurrency/).

## Known uses

- The C standard library makes `errno` thread-local in multithreaded programs, the motivating example in the original pattern paper.
- Java's `ThreadLocal` is used by Spring's `TransactionSynchronizationManager` and `SecurityContextHolder`, and by logging frameworks' mapped diagnostic context (MDC) in Log4j and Logback.
- Node.js `AsyncLocalStorage` underpins request context and tracing in OpenTelemetry's JavaScript SDK.
- .NET's `AsyncLocal<T>` carries `Activity.Current` for distributed tracing across `await`.
- Python's `contextvars` module provides context-local state that works correctly with `asyncio` tasks.

## Related patterns

- [Singleton](../singleton/): one instance for the whole process; Thread-Local Storage gives one instance per thread behind a similar global access point.
- [Monitor Object](../monitor-object/): the opposite answer to shared state, synchronizing access to one copy instead of giving each thread its own.
- [Thread Pool](../thread-pool/): the main source of thread-local leaks, because threads outlive the tasks that set values.
- [Copy-on-Write](../copy-on-write/): another way to avoid locks, by sharing immutable snapshots.
- [Double-Checked Locking](../double-checked-locking/): POSA2 uses it to create each thread-specific key exactly once.
- [Structured Concurrency](../structured-concurrency/): scoped, inherited context values fit naturally into task trees.

## References and further reading

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> Chapter 5 covers Thread-Specific Storage.
- Douglas C. Schmidt, Timothy H. Harrison, and Nat Pryce, "Thread-Specific Storage for C/C++: An Object Behavioral Pattern for Accessing per-Thread State Efficiently", Pattern Languages of Programs conference (PLoP), 1997. <https://www.dre.vanderbilt.edu/~schmidt/PDF/TSS-pattern.pdf>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, and Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, section 3.3, "Thread Confinement". <https://jcip.net/>
- Node.js documentation, "Asynchronous context tracking". <https://nodejs.org/api/async_context.html>
- Oracle, Java SE 21 API, "ThreadLocal". <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/ThreadLocal.html>
- Microsoft, ".NET API reference: AsyncLocal<T> Class". <https://learn.microsoft.com/en-us/dotnet/api/system.threading.asynclocal-1>
- Python documentation, "contextvars: Context Variables". <https://docs.python.org/3/library/contextvars.html>
- Wikipedia, "Thread-local storage". <https://en.wikipedia.org/wiki/Thread-local_storage>
