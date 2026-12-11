---
title: Double-Checked Locking
slug: double-checked-locking
category: concurrency
kind: pattern
summary: Check a condition without a lock, and only if it looks unmet, take the lock and check again before doing the expensive one-time work.
aliases:
  - Double-Checked Locking Optimization
  - DCL
tags:
  - concurrency
  - lazy-initialization
  - locking
  - memory-model
related:
  - lazy-initialization
  - singleton
  - scoped-locking
  - thread-safe-interface
  - monitor-object
  - future-and-promise
  - read-write-lock
---

# Double-Checked Locking

## Summary

Double-checked locking guards a piece of one-time (or rarely repeated) work, such as building a shared object or refreshing a cached credential. Callers first test the condition without any lock; only when it looks unmet do they acquire the lock, test again, and do the work if it is still needed. The fast path costs a read, the slow path is correct, and the work happens exactly once even when many callers arrive together. It is also one of the most famously misimplemented patterns in software, so the details matter.

## Also known as

Double-Checked Locking Optimization (the name used by Douglas Schmidt and Tim Harrison, and in POSA2). Often shortened to DCL.

## Intent

Reduce the cost of acquiring a lock on a hot path when the lock is only needed the first time (or the rare time) a condition becomes false, while still guaranteeing that the guarded work runs once and that every caller sees its fully completed result.

## Problem

Your billing service calls a payment provider that uses [OAuth](https://en.wikipedia.org/wiki/OAuth) client credentials. Each request needs an access token, and a token lasts an hour. Fetching one is slow (a network round trip) and rate-limited by the provider.

The first version checks "do I have a fresh token?" and fetches one if not. Under light traffic it works. Then a deploy restarts the service during peak hours, and 200 requests arrive in the first second. Every one of them sees "no token", every one calls the token endpoint, and the provider rejects most of them for exceeding its rate limit. Those requests fail, and the next hour's expiry triggers the same stampede on a smaller scale. That is a [race condition](https://en.wikipedia.org/wiki/Race_condition) with a [thundering herd](https://en.wikipedia.org/wiki/Thundering_herd_problem) attached.

The obvious fix is to put the whole "check and maybe fetch" sequence under a lock. That is correct, but now every request, for the whole hour the token is valid, queues on a lock just to read a string that almost never changes. In a multithreaded runtime that serialization shows up as contention on every request; in an async runtime it adds a queue hop and turns concurrent requests into a single-file line whenever any one of them is slow to release.

You want the lock only when it can matter: when the token is missing or stale.

## Context and forces

- **The condition is almost always already satisfied.** Initialization happens once; refresh happens once an hour. Reads happen thousands of times a second.
- **The guarded work must not run twice.** Duplicate work wastes money, trips rate limits, or, for true singletons, creates two instances that should be one.
- **Locks cost something on every acquisition**, even uncontended ones, and contended locks serialize callers.
- **Readers must never see a half-built result.** On many platforms, without explicit memory ordering, another thread can observe the reference to a new object before it observes the object's fields. This is the force that broke the pattern for years.
- **Simpler alternatives often exist.** Many languages now ship a lazy or once primitive that does all of this correctly.

## Solution

Test the condition twice: once without the lock, and once with it.

1. Read the shared state without locking. If the condition holds (the object exists, the token is fresh), return immediately. This is the fast path, and it is taken almost every time.
2. Otherwise, acquire the lock.
3. Read the shared state again, under the lock. Another caller may have completed the work while you waited. If the condition now holds, release the lock and return.
4. Still unmet: do the work, build the result completely, and only then publish it to the shared field.
5. Release the lock.

The participants are:

- **Guarded state**: the shared field holding the result (the singleton, the token, the parsed configuration).
- **Condition**: the predicate that says whether the work is needed ("is the field set?", "is the token still fresh?").
- **Lock**: a [mutex](https://en.wikipedia.org/wiki/Lock_(computer_science)) that serializes the slow path.
- **Initializer**: the expensive work that runs at most once per needed transition.

The critical rule is safe publication. The unlocked first read in step 1 is a read that is not synchronized with the write in step 4. On the Java Virtual Machine (JVM) before Java 5, and in C++ before C++11, compilers and processors were allowed to reorder the stores that construct an object with the store that publishes its address. A reader could see a non-null reference to an object whose constructor had not visibly finished. The fix is a [memory barrier](https://en.wikipedia.org/wiki/Memory_barrier): in Java, declare the field `volatile` (which the revised [Java memory model](https://en.wikipedia.org/wiki/Java_memory_model) in JSR 133 made sufficient); in C++11 and later, use `std::atomic` with acquire and release ordering, or just use `std::call_once` or a function-local static.

## Structure

```mermaid
flowchart TD
    A[Caller needs the resource] --> B{First check: ready? no lock}
    B -- yes --> R[Return cached result]
    B -- no --> C[Acquire lock]
    C --> D{Second check: ready? under lock}
    D -- yes --> E[Release lock] --> R
    D -- no --> F[Do the expensive work]
    F --> G[Publish complete result]
    G --> E
```

Most callers go straight from the first check to the return and never touch the lock. When the condition is unmet, callers line up at the lock. The first one through does the work and publishes. Every caller behind it finds the condition satisfied on its second check and returns without repeating the work. Remove the second check and every queued caller repeats the work in turn, which is the bug you set out to fix.

## Example

JavaScript runs your code on one thread, so there is no torn memory to worry about, but `await` creates exactly the same check-then-act race: between "the token is missing" and "store the new token", any number of other requests can run. This TypeScript token provider uses double-checked locking with a small async mutex.

```typescript
export class AsyncMutex {
  private tail: Promise<void> = Promise.resolve();

  async runExclusive<T>(work: () => Promise<T>): Promise<T> {
    const previous = this.tail;
    let release!: () => void;
    this.tail = new Promise<void>((resolve) => (release = resolve));
    await previous;
    try {
      return await work();
    } finally {
      release();
    }
  }
}

export interface AccessToken {
  value: string;
  expiresAt: number; // epoch milliseconds
}

export class TokenProvider {
  private token: AccessToken | undefined;
  private readonly refreshLock = new AsyncMutex();

  constructor(
    private readonly fetchToken: () => Promise<AccessToken>,
    private readonly refreshSkewMs = 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  async getToken(): Promise<string> {
    const current = this.token;
    if (current && this.isFresh(current)) return current.value; // first check, no lock

    return this.refreshLock.runExclusive(async () => {
      const latest = this.token;
      if (latest && this.isFresh(latest)) return latest.value; // second check, under lock

      const fresh = await this.fetchToken();
      this.token = fresh; // publish only a complete token
      return fresh.value;
    });
  }

  /** Called when the provider rejects a token early (revoked, rotated keys). */
  invalidate(rejected: string): void {
    if (this.token?.value === rejected) this.token = undefined;
  }

  private isFresh(token: AccessToken): boolean {
    return token.expiresAt - this.refreshSkewMs > this.now();
  }
}
```

Here it is wired into a payment client. The `invalidate` method compares values so that a slow request holding an old token cannot throw away a newer one that another request already fetched.

```typescript
const tokens = new TokenProvider(async () => {
  const response = await fetch("https://auth.payments.example.com/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: process.env.PAYMENTS_CLIENT_ID ?? "",
      client_secret: process.env.PAYMENTS_CLIENT_SECRET ?? "",
    }),
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error(`token endpoint returned ${response.status}`);
  const body = (await response.json()) as { access_token: string; expires_in: number };
  return { value: body.access_token, expiresAt: Date.now() + body.expires_in * 1_000 };
});

export async function capturePayment(paymentId: string, amountCents: number): Promise<void> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await tokens.getToken();
    const response = await fetch(`https://api.payments.example.com/v1/payments/${paymentId}/capture`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ amountCents }),
    });
    if (response.status === 401 && attempt === 0) {
      tokens.invalidate(token); // token was rejected early; refresh once and retry
      continue;
    }
    if (!response.ok) throw new Error(`capture failed with ${response.status}`);
    return;
  }
}

// After a restart, 200 concurrent captures trigger exactly one token request.
await Promise.all(pendingCaptures.map((p) => capturePayment(p.id, p.amountCents)));

declare const pendingCaptures: { id: string; amountCents: number }[];
```

For pure one-time initialization in JavaScript, an even simpler idiom exists: cache the promise itself (`this.ready ??= this.load()`). The first caller creates the promise synchronously, and every later caller awaits the same one, so no lock is needed. Double-checked locking earns its keep when the condition can become false again (expiry, invalidation) or when a failed attempt must not be cached forever.

## When to use

- A shared resource is expensive to create or refresh, is needed on a hot path, and is almost always already available.
- Duplicate creation is harmful: it hits a rate limit, costs money, opens extra connections, or breaks an "only one instance" invariant.
- The value can expire or be invalidated, so a simple "initialize once" primitive does not fit.
- Your platform gives you a clear, documented way to publish safely (`volatile` in Java, atomics with acquire and release in C++ or Rust, or a single-threaded event loop).
- Profiling shows that the lock on the read path actually costs something.

## When to not use

- Your language has a built-in lazy or once primitive (`Lazy<T>` in .NET, `OnceLock` in Rust, `sync.Once` in Go, the holder-class idiom in Java, function-local statics in C++11). Use it; it encodes the same pattern correctly.
- You cannot explain your platform's memory model well enough to prove the unlocked read is safe. The broken version passes every test on x86 and fails in production on weaker hardware.
- The object is cheap to create. Eager initialization at startup removes the problem entirely.
- The lock is uncontended and the path is not hot. A plain lock around the whole check is simpler and correct.
- The guarded state is a mutable collection that callers keep reading and writing. Double-checked locking protects publication of a value, not ongoing access; use a [Read-Write Lock](../read-write-lock/) or a [Monitor Object](../monitor-object/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Fast path costs only a read, with no lock acquisition | Notoriously easy to get wrong; the broken form looks correct |
| Guarantees the expensive work runs once per needed transition | Correctness depends on the language memory model, not just the code |
| Prevents thundering-herd refreshes of shared credentials and caches | Two checks and a lock are harder to read than one lazy primitive |
| Works for values that expire, unlike one-shot initialization primitives | Callers that arrive during a slow refresh still wait on the lock |
| Easy to add observability around the slow path | Failure handling (what if initialization throws?) needs explicit design |

The central tension is between speed on the common path and confidence in correctness. The pattern exists purely as an optimization, and its unlocked read is exactly the kind of data race that memory models are designed to make undefined or surprising. Pay for the cleverness only when you can show the lock matters, and prefer a library primitive that someone else has already proven correct. When you do write it by hand, keep it small, comment the reason for both checks, and keep the publication step as a single assignment of a fully built value.

## Implementation notes

- **Publish once, publish complete.** Build the object in a local variable and assign it to the shared field in a single step at the end. Never assign the field and then fill it in.
- **Mark the field correctly.** Java needs `volatile` on the field. C++ needs `std::atomic<T*>` with `memory_order_acquire` on the read and `memory_order_release` on the write. In .NET, use `Volatile.Read` and `Volatile.Write` or, better, `Lazy<T>`.
- **Copy to a local before checking.** Read the shared field once into a local and test the local, as the example does. Reading the field twice can return two different values.
- **Decide what failure means.** If initialization throws, leave the field unset so the next caller can try again. Caching a rejected promise forever is a common bug in the "cache the promise" idiom.
- **Refresh before expiry.** A skew (the example uses 60 seconds) means callers refresh while the old token still works, so requests in flight do not fail at the boundary.
- **Test with concurrency.** Fire many concurrent callers at a stub initializer that counts calls and resolves slowly, then assert the count is one. In threaded languages, add stress tests on weakly ordered hardware such as ARM, and use tools like ThreadSanitizer or jcstress.
- **Shared memory in JavaScript.** If you ever share state across worker threads with `SharedArrayBuffer`, the same memory-model concerns return; use `Atomics` operations for both the first check and the publication.

## Known uses

- .NET's `System.Lazy<T>` in its thread-safe mode and `LazyInitializer.EnsureInitialized` implement the pattern for you.
- Rust's `std::sync::OnceLock` and Go's `sync.Once` use an atomic fast-path check followed by a locked slow path.
- C++11 guarantees thread-safe initialization of function-local statics, and compilers typically implement it with a guard-variable check followed by a lock.
- Many OAuth client libraries guard token refresh with a check, a lock, and a re-check, as in the example.

## Related patterns

- [Lazy Initialization](../lazy-initialization/): the broader idea of deferring creation until first use; double-checked locking is one thread-safe way to do it.
- [Singleton](../singleton/): the classic client of the pattern, and the setting in which its breakage became famous.
- [Scoped Locking](../scoped-locking/): ensures the lock in the slow path is always released, even when initialization throws.
- [Thread-Safe Interface](../thread-safe-interface/): another POSA2 pattern for keeping locking overhead off internal calls.
- [Monitor Object](../monitor-object/): the simpler, always-locked alternative when access is ongoing rather than one-time.
- [Future and Promise](../future-and-promise/): caching a shared promise is the lock-free JavaScript idiom for one-shot initialization.
- [Read-Write Lock](../read-write-lock/): the right tool when the protected data is read and modified repeatedly, not just published once.

## References and further reading

- Douglas C. Schmidt and Tim Harrison, "Double-Checked Locking: An Optimization Pattern for Efficiently Initializing and Accessing Thread-safe Objects", in *Pattern Languages of Program Design 3*, Addison-Wesley, 1997. The original pattern write-up. <https://www.dre.vanderbilt.edu/~schmidt/PDF/DC-Locking.pdf>
- Douglas Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. Includes the Double-Checked Locking Optimization pattern.
- Scott Meyers and Andrei Alexandrescu, "C++ and the Perils of Double-Checked Locking", *Dr. Dobb's Journal*, 2004. <https://www.aristeia.com/Papers/DDJ_Jul_Aug_2004_revised.pdf>
- David Bacon, Joshua Bloch, Jeff Bogda, and others, "The 'Double-Checked Locking is Broken' Declaration". <https://www.cs.umd.edu/~pugh/java/memoryModel/DoubleCheckedLocking.html>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, and Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, chapter 16, "The Java Memory Model". <https://jcip.net/>
- Microsoft, "Lazy<T> Class", .NET API documentation. <https://learn.microsoft.com/en-us/dotnet/api/system.lazy-1>
- Rust standard library documentation, "OnceLock". <https://doc.rust-lang.org/std/sync/struct.OnceLock.html>
- Go standard library documentation, package `sync` (`Once`). <https://pkg.go.dev/sync>
- Wikipedia, "Double-checked locking". <https://en.wikipedia.org/wiki/Double-checked_locking>
