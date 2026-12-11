---
title: Structured Concurrency
slug: structured-concurrency
category: concurrency
kind: pattern
summary: Tie every concurrent task to a lexical scope that cannot exit until all of its tasks have finished, so errors and cancellation flow along the call tree.
aliases:
  - Nurseries
  - Task groups
  - Task scopes
tags:
  - concurrency
  - cancellation
  - error-handling
  - async
related:
  - fork-join
  - future-and-promise
  - deadline-propagation
  - timeout
  - resource-acquisition-is-initialization
  - let-it-crash
  - hedged-requests
  - thread-pool
---

# Structured Concurrency

## Summary

Structured concurrency says that concurrent tasks, like ordinary function calls, must have a clear parent and a clear end. You start tasks inside a scope, and the scope does not return until every task it started has finished. If one task fails, the scope cancels its siblings, waits for them to stop, and reports the error to the caller, so no task outlives its parent and no failure goes unnoticed.

## Also known as

Nurseries (the Trio name), task groups (Python `asyncio`, Swift), task scopes (Java's `StructuredTaskScope`), and coroutine scopes (Kotlin).

## Intent

Make the lifetime of concurrent work follow the structure of the code, so that cancellation, error propagation, and resource cleanup work for tasks the same way they work for nested function calls.

## Problem

Your product page handler loads three things in parallel: catalog details, stock levels, and reviews. The first version looks like this: start three promises, then `await` them one by one. It is fast and it works in the demo.

Then the inventory service goes down. The `await` on stock throws, the handler returns a 503 error, and the request is over. Except it is not: the catalog and review calls are still running. Nobody canceled them, so they finish whenever they finish, holding sockets and connection pool slots. If the reviews call then fails too, its rejection has no handler left, and Node.js logs an unhandled rejection or crashes the process, depending on settings. Under a traffic spike with a sick inventory service, orphaned calls pile up faster than they drain.

The deeper issue is that "start a task" is a `goto`. Nathaniel J. Smith made this argument in his 2018 essay on the subject: a fire-and-forget `spawn`, `go` statement, or unawaited promise jumps control flow off into the void, with no guarantee that it ever comes back. Just as [structured programming](https://en.wikipedia.org/wiki/Structured_programming) tamed jumps by insisting that every block has one entry and one exit, structured concurrency tames task spawning by insisting that every task joins back at the end of the block that started it.

## Context and forces

- **Parallelism saves latency.** Independent calls should run at the same time.
- **Errors must not vanish.** A failure in any child should reach a caller who can handle it.
- **Abandoned work wastes resources.** When the result is no longer needed, the work should stop.
- **Cleanup must be reliable.** Code that opens a resource for a block of work expects nothing to use it after the block exits.
- **Cancellation must be cooperative.** Most runtimes cannot kill a task safely; it has to notice a signal and stop at a safe point.
- **Some work really should outlive the request.** Background jobs, caches, and server loops exist, and need a deliberate home.

## Solution

Introduce a scope object (a nursery or task group) and make it the only way to start concurrent work.

1. Open a scope. It owns a cancellation token shared by all of its tasks, and it is itself a child of the caller's cancellation token.
2. Spawn tasks into the scope. Each receives the scope's cancellation token.
3. When any task fails, the scope records the error and cancels every other task.
4. At the end of the block, the scope waits for every task to finish, successfully, with an error, or by acknowledging cancellation.
5. Only then does the scope return its result or rethrow the error (or a group of errors).

The participants are:

- **Scope**: owns the tasks, the cancellation token, and the collected errors. It is the join point.
- **Child tasks**: units of concurrent work that observe the cancellation token.
- **Cancellation token**: in JavaScript, an `AbortSignal`; it chains from parent scope to child scope.
- **Body**: the code inside the scope that spawns tasks and usually combines their results.

The result is a tree of tasks that mirrors the call tree. Canceling a node cancels its subtree, an error at a leaf travels up to the nearest handler, and when a function returns, you know it left nothing running. That last property is what makes the pattern compose: a function that uses concurrency internally looks, from the outside, exactly like a function that does not.

Structured concurrency is a discipline over other mechanisms. [Future and Promise](../future-and-promise/) is the handle for one result; [Fork-Join](../fork-join/) is a strategy for splitting computation into parallel parts and joining them. Structured concurrency adds the rules about lifetime, failure, and cancellation that make either of them safe to use everywhere.

## Structure

```mermaid
flowchart TD
    Caller[caller with request signal] --> Scope[task group scope]
    Scope --> A[task: load product]
    Scope --> B[task: load stock]
    Scope --> C[task: load reviews]
    B -. fails .-> Scope
    Scope -. cancels .-> A
    Scope -. cancels .-> C
    Scope --> Join{all tasks settled?}
    Join -- yes --> Result[return value or rethrow error to caller]
```

The caller opens a scope that inherits its cancellation signal. The scope starts three tasks. When the stock task fails, the scope cancels the other two and then waits at the join point until all three have actually stopped. Only then does control return to the caller, carrying the stock error. If the caller's own signal fires first, for example because the HTTP client disconnected, the cancellation flows down through the scope to every task.

## Example

JavaScript has no built-in task group, but `AbortController` and promises are enough to build one. This version collects real failures, ignores the cancellation errors it caused itself, and chains to an optional parent signal.

```typescript
export class TaskGroup {
  private readonly controller = new AbortController();
  private readonly running = new Set<Promise<void>>();
  private readonly errors: unknown[] = [];
  private readonly detachParent: () => void;
  private closed = false;

  constructor(parent?: AbortSignal) {
    const onParentAbort = () => this.cancel(parent?.reason);
    if (parent?.aborted) onParentAbort();
    else parent?.addEventListener("abort", onParentAbort, { once: true });
    this.detachParent = () => parent?.removeEventListener("abort", onParentAbort);
  }

  get signal(): AbortSignal {
    return this.controller.signal;
  }

  spawn<T>(task: (signal: AbortSignal) => Promise<T>): Promise<T> {
    if (this.closed) throw new Error("cannot spawn into a closed task group");
    const result = (async () => task(this.signal))();
    const settled = result.then(
      () => undefined,
      (error: unknown) => {
        if (this.isCancellation(error)) return;
        this.errors.push(error);
        this.cancel(error); // first real failure cancels the siblings
      },
    );
    this.running.add(settled);
    void settled.finally(() => this.running.delete(settled));
    return result;
  }

  cancel(reason: unknown = new Error("task group canceled")): void {
    if (!this.controller.signal.aborted) this.controller.abort(reason);
  }

  async drain(): Promise<unknown[]> {
    while (this.running.size > 0) await Promise.all(this.running); // tasks may spawn tasks
    this.closed = true;
    this.detachParent();
    return this.errors;
  }

  private isCancellation(error: unknown): boolean {
    const signal = this.controller.signal;
    return signal.aborted && (error === signal.reason || (error instanceof Error && error.name === "AbortError"));
  }
}

export async function withTaskGroup<T>(
  body: (group: TaskGroup) => Promise<T>,
  parent?: AbortSignal,
): Promise<T> {
  const group = new TaskGroup(parent);
  let outcome: { ok: true; value: T } | { ok: false; error: unknown };
  try {
    outcome = { ok: true, value: await body(group) };
  } catch (error) {
    outcome = { ok: false, error };
    group.cancel(error);
  }
  const childErrors = await group.drain(); // never return while children run
  if (childErrors.length === 1) throw childErrors[0];
  if (childErrors.length > 1) throw new AggregateError(childErrors, "several tasks failed");
  if (!outcome.ok) throw outcome.error;
  return outcome.value;
}
```

Here is the product page handler rewritten with it. Reviews are optional, so that task turns its own failure into an empty list, but it still rethrows when the failure is a cancellation.

```typescript
interface Product { sku: string; name: string; priceCents: number }
interface StockLevel { sku: string; available: number }
interface Review { author: string; rating: number; body: string }
interface ProductPage { product: Product; stock: StockLevel; reviews: Review[] }

async function getJson<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(new URL(path, "https://internal.example.com"), { signal });
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  return (await response.json()) as T;
}

export function loadProductPage(sku: string, signal: AbortSignal): Promise<ProductPage> {
  return withTaskGroup(async (group) => {
    const product = group.spawn((s) => getJson<Product>(`/catalog/${sku}`, s));
    const stock = group.spawn((s) => getJson<StockLevel>(`/inventory/${sku}`, s));
    const reviews = group.spawn(async (s) => {
      try {
        return await getJson<Review[]>(`/reviews/${sku}?limit=20`, s);
      } catch (error) {
        if (s.aborted) throw error; // cancellation is not ours to swallow
        return []; // reviews are optional
      }
    });
    return { product: await product, stock: await stock, reviews: await reviews };
  }, signal);
}

// In the HTTP handler: one deadline for the whole tree of work.
const page = await loadProductPage("KB-101", AbortSignal.timeout(800));
```

If the inventory call fails, the catalog and review requests are aborted, `loadProductPage` waits for them to stop, and the caller receives the inventory error. If the 800 millisecond deadline passes, all three are aborted together. In both cases, when the function returns, nothing it started is still running.

## When to use

- Request handlers that fan out to several services and combine the results.
- Any code that starts tasks and needs failures in those tasks to reach a caller.
- Work that should stop when the user navigates away, the client disconnects, or a deadline passes.
- Racing or hedging: start several attempts, take the first good answer, and cancel the rest (see [Hedged Requests](../hedged-requests/)).
- Libraries that use concurrency internally but want to look like ordinary functions to their callers.

## When to not use

- Truly long-lived background work, such as a server's accept loop or a cache refresher. It still belongs in a scope, but that scope is the application's lifetime, not the request's; do not force it into a request scope.
- Fire-and-forget side effects that must survive the request, such as sending a receipt email after checkout. Hand them to a durable queue instead of a task.
- Runtimes or libraries that ignore cancellation. A scope that waits for an uncancelable task just waits; fix cancellation support first or isolate the call.
- Single sequential operations. A scope with one task adds ceremony and nothing else.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No orphaned tasks: a function's concurrency ends when it returns | The scope waits for the slowest child to acknowledge cancellation |
| Errors always reach a caller, never an unhandled rejection | Requires cooperative cancellation all the way down |
| Cancellation and deadlines propagate automatically down the tree | Background work needs an explicit, longer-lived scope |
| Cleanup is reliable because resources outlive every task that uses them | Multiple concurrent failures need aggregation, such as `AggregateError` |
| Concurrent code composes like sequential code | Unfamiliar to teams used to spawning freely; some APIs fight it |

The central tension is between control and convenience. Unstructured spawning is easy to write and easy to get wrong, because each task's lifetime is a private agreement nobody enforces. Structured concurrency enforces the agreement, which occasionally makes you wait for a slow cancellation or create an application-level scope for genuine background work. That cost is small compared with debugging a request that "finished" while its tasks kept writing to a closed database connection.

## Implementation notes

- **Pass the signal everywhere.** Every I/O call inside a task should take the task's `AbortSignal`. A call that ignores it keeps the whole scope waiting.
- **Separate cancellation from failure.** Swallowing errors in a task is fine only when the error is not cancellation, as the reviews task shows. Otherwise you turn "stop" into "carry on".
- **Put deadlines at the top.** A deadline on the outer signal reaches every task, which is the in-process half of [Deadline Propagation](../deadline-propagation/). Individual tasks can add a tighter [Timeout](../timeout/).
- **Decide on error policy.** "Fail on first error, cancel the rest" is the common default. Some scopes instead collect all results, or succeed on the first success; Java's structured task scope offers these as joiner policies.
- **Clean up with scopes.** Combine a task group with [Resource Acquisition Is Initialization](../resource-acquisition-is-initialization/) style cleanup, such as `try`/`finally` or `await using`, so resources close only after their tasks are done.
- **Lint for loose promises.** Rules such as `@typescript-eslint/no-floating-promises` catch tasks started outside any scope.

## Known uses

- Trio, the Python async library, introduced nurseries, and Python 3.11 added `asyncio.TaskGroup` along the same lines.
- Kotlin coroutines require every coroutine to be launched in a `CoroutineScope`, and a parent waits for its children.
- Swift concurrency provides `withTaskGroup` and `async let`, with automatic cancellation of child tasks.
- Java added `StructuredTaskScope` as a preview API, first in JDK 21 (JEP 453) and revised in later releases.
- Tokio, in Rust, offers `JoinSet`, which aborts its tasks when dropped.
- Martin Sústrik's libdill, a C library, was an early implementation that used the term in 2016.

## Related patterns

- [Fork-Join](../fork-join/): a parallel decomposition strategy; structured concurrency supplies the lifetime and failure rules around the fork and the join.
- [Future and Promise](../future-and-promise/): the handle for each child's result; on its own it says nothing about who waits for it.
- [Deadline Propagation](../deadline-propagation/): carries deadlines across service boundaries, as cancellation signals carry them across the task tree.
- [Timeout](../timeout/): a local bound on one task, often combined with the scope's overall deadline.
- [Resource Acquisition Is Initialization](../resource-acquisition-is-initialization/): the same scope-bound lifetime idea, applied to resources instead of tasks.
- [Let It Crash](../let-it-crash/): Erlang's supervision trees also link task lifetimes in a hierarchy, but restart failed children instead of failing the parent.
- [Hedged Requests](../hedged-requests/): a structured race where the losers are canceled.
- [Thread Pool](../thread-pool/): an executor for tasks; structured concurrency governs task lifetimes regardless of which pool runs them.

## References and further reading

- Nathaniel J. Smith, "Notes on structured concurrency, or: Go statement considered harmful", 2018. <https://vorpus.org/blog/notes-on-structured-concurrency-or-go-statement-considered-harmful/>
- Martin Sústrik, "Structured Concurrency", 250bpm, 2016. <https://250bpm.com/p/structured-concurrency>
- Wikipedia, "Structured concurrency". <https://en.wikipedia.org/wiki/Structured_concurrency>
- OpenJDK, "JEP 453: Structured Concurrency (Preview)". <https://openjdk.org/jeps/453>
- Python documentation, "Coroutines and Tasks", section "Task Groups". <https://docs.python.org/3/library/asyncio-task.html>
- Trio documentation, "Trio's core functionality". <https://trio.readthedocs.io/en/stable/reference-core.html>
- Kotlin documentation, "Coroutines basics". <https://kotlinlang.org/docs/coroutines-basics.html>
- Apple Developer Documentation, "TaskGroup". <https://developer.apple.com/documentation/swift/taskgroup>
- Edsger W. Dijkstra, "Go To Statement Considered Harmful", *Communications of the ACM*, 11(3), 1968. The argument structured concurrency extends to tasks.
