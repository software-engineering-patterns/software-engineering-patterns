---
title: Guarded Suspension
slug: guarded-suspension
category: concurrency
kind: pattern
summary: A caller that needs a precondition to hold suspends until another party makes it true, then re-checks it and proceeds, instead of failing or spinning.
aliases:
  - Guarded Wait
  - Guarded Method
tags:
  - concurrency
  - state-dependence
  - condition-variable
  - synchronization
related:
  - balking
  - monitor-object
  - producer-consumer
  - future-and-promise
  - timeout
  - polling-consumer
  - state-watch
  - asynchronous-request-reply
---

# Guarded Suspension

## Summary

Guarded Suspension makes a method wait for its precondition. The method checks a guard condition; if the guard is false, the caller is suspended (not spinning, not failing) until some other activity changes the state and sends a notification. The woken caller checks the guard again and proceeds only when it holds. It is the pattern behind every blocking queue, every condition variable, and every "wait until ready" call you have used.

## Also known as

Guarded Wait, Guarded Method. Doug Lea's *Concurrent Programming in Java* discusses it under guarded methods and guarded waits. The underlying mechanism is a [condition variable](https://en.wikipedia.org/wiki/Condition_variable), as provided by a [monitor](https://en.wikipedia.org/wiki/Monitor_(synchronization)).

## Intent

Let an operation that cannot proceed in the current state wait efficiently until the state changes, while guaranteeing that it proceeds only when its precondition is actually true at the moment it acts.

## Problem

A checkout page submits a card payment. The payment provider confirms most payments asynchronously: your server receives an "authorized" or "declined" webhook a second or two after the charge request. The product team wants the checkout request to wait briefly for the final status, so that most customers see "Payment confirmed" on the next screen instead of "We are processing your payment".

The first implementation polls: every 200 milliseconds, read the status from a map, and return if it is final. It works, but every waiting checkout burns timer callbacks and database reads, the response is up to 200 milliseconds slower than it needs to be, and on a busy day thousands of loops spin over unchanged data. That is [busy waiting](https://en.wikipedia.org/wiki/Busy_waiting) with a sleep in it.

The second implementation stores a single callback per payment and calls it from the webhook. Now two browser tabs waiting on the same payment overwrite each other's callback, a webhook that arrives before the request starts waiting is lost, and nobody handles the case where the webhook never comes.

What you want is a clean way to say "suspend me until this payment's status is final, or until 10 seconds pass", with the webhook handler able to say "something changed, waiters should look again".

## Context and forces

- **The precondition depends on someone else.** Another thread, request, or event will eventually change the state; the waiting caller cannot make it true itself.
- **Failing immediately is unhelpful.** The state is expected to change soon, and the caller needs the result. (If it is not needed, see [Balking](../balking/).)
- **Spinning wastes resources** and adds latency equal to the polling interval.
- **Wake-ups are not guarantees.** A notification means "the state changed", not "your condition is now true". Another waiter may have consumed the change first, and some platforms produce [spurious wakeups](https://en.wikipedia.org/wiki/Spurious_wakeup).
- **Waiting forever is a bug.** Every wait needs a bound: a timeout, a cancellation signal, or both.
- **Check and act must be atomic.** If time passes between "the guard is true" and "I act on it", the guard can become false again.

## Solution

Wrap state-dependent methods in a guard loop tied to a condition that other methods signal:

1. Acquire exclusive access to the state (a lock in threaded code; in JavaScript, a synchronous section of code).
2. **While** the guard is false, suspend on the condition. Suspension releases the lock so others can change the state.
3. When woken, re-evaluate the guard. Loop back if it is still false.
4. With the guard true and exclusive access still held, perform the action.
5. Any method that changes state in a way that might make a guard true notifies the condition's waiters.

The participants are:

- **Guarded object**: holds the shared state and the methods that wait on it.
- **Guard**: a predicate over the state ("payment status is final", "queue is not empty").
- **Condition**: the wait set where suspended callers park until notified.
- **State-changing methods**: update the state and notify waiters.

The single most important detail is the word *while* in step 2. Using *if* instead (check once, wait once, then act) is the classic Guarded Suspension bug, because a woken caller may find the guard false again.

## Structure

```mermaid
sequenceDiagram
    participant C as Checkout request
    participant B as Payment status board
    participant W as Webhook handler
    C->>B: waitForFinal(pay_123, 10 s)
    B->>B: guard: status final? no
    Note over C,B: caller suspended, no polling
    W->>B: update(pay_123, pending_3ds)
    B-->>C: notify
    C->>B: re-check guard: still not final
    Note over C,B: suspended again
    W->>B: update(pay_123, authorized)
    B-->>C: notify
    C->>B: re-check guard: final
    B-->>C: return authorized
```

The checkout request suspends without consuming anything but memory. The first webhook changes the state but not to a final value, so the woken caller re-checks and suspends again. The second webhook makes the guard true and the caller proceeds. If neither webhook had arrived within 10 seconds, the wait would have ended with a timeout instead.

## Example

A small condition class provides the guard loop. Its `when` method runs the action synchronously in the same turn as the final guard check, which is what makes the check and the action atomic on a single-threaded event loop.

```typescript
export class GuardTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`guard not satisfied within ${timeoutMs} ms`);
    this.name = "GuardTimeoutError";
  }
}

export interface WaitOptions {
  timeoutMs: number;
  signal?: AbortSignal;
}

export class AsyncCondition {
  private readonly waiters = new Set<() => void>();

  /** Suspend until guard() is true, then run action() in the same synchronous step. */
  async when<T>(guard: () => boolean, action: () => T, options: WaitOptions): Promise<T> {
    const deadline = Date.now() + options.timeoutMs;
    while (!guard()) {
      options.signal?.throwIfAborted();
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new GuardTimeoutError(options.timeoutMs);
      await this.nextNotification(remaining, options.signal);
    }
    return action();
  }

  notifyAll(): void {
    const waking = [...this.waiters];
    this.waiters.clear();
    for (const wake of waking) wake();
  }

  private nextNotification(timeoutMs: number, signal?: AbortSignal): Promise<void> {
    return new Promise<void>((resolve) => {
      const wake = (): void => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", wake);
        this.waiters.delete(wake);
        resolve();
      };
      const timer = setTimeout(wake, timeoutMs);
      signal?.addEventListener("abort", wake, { once: true });
      this.waiters.add(wake);
    });
  }
}
```

The payment status board uses one condition for all payments. Webhooks update the state and notify; checkout requests wait with a bound and an abort signal from the incoming request, so a customer who closes the tab stops the wait.

```typescript
type PaymentStatus = "created" | "pending_3ds" | "authorized" | "declined" | "failed";
const FINAL: ReadonlySet<PaymentStatus> = new Set(["authorized", "declined", "failed"]);

export class PaymentStatusBoard {
  private readonly statuses = new Map<string, PaymentStatus>();
  private readonly changed = new AsyncCondition();

  update(paymentId: string, status: PaymentStatus): void {
    const previous = this.statuses.get(paymentId);
    if (previous && FINAL.has(previous)) return; // final states never regress
    this.statuses.set(paymentId, status);
    this.changed.notifyAll();
  }

  async waitForFinal(paymentId: string, options: WaitOptions): Promise<PaymentStatus> {
    return this.changed.when(
      () => FINAL.has(this.statuses.get(paymentId) ?? "created"),
      () => this.statuses.get(paymentId)!,
      options,
    );
  }
}

const board = new PaymentStatusBoard();

// Webhook handler: change state, notify.
export function onPaymentWebhook(event: { paymentId: string; status: PaymentStatus }): void {
  board.update(event.paymentId, event.status);
}

// Checkout handler: wait up to 10 s, then fall back to a "processing" page.
export async function confirmCheckout(paymentId: string, request: { signal: AbortSignal }) {
  try {
    const status = await board.waitForFinal(paymentId, { timeoutMs: 10_000, signal: request.signal });
    return status === "authorized"
      ? { page: "order-confirmed" }
      : { page: "payment-problem", status };
  } catch (error) {
    if (error instanceof GuardTimeoutError) return { page: "payment-processing" };
    throw error;
  }
}
```

A webhook that arrives before the checkout request starts waiting is not lost: the guard reads the stored state first and returns immediately. Two tabs waiting on the same payment both wake. And no request waits longer than its deadline.

## When to use

- An operation needs a precondition that another activity will establish soon: data arriving, a resource freeing up, a state machine reaching a target state.
- The caller genuinely needs to proceed with the result rather than give up.
- You are building a synchronizer: a blocking queue, a latch, a bounded resource, a "wait until ready" gate.
- State changes happen in the same process, so a direct notification is possible.
- You can bound every wait with a timeout or cancellation.

## When to not use

- The caller does not need to wait because the work in progress covers its need. Use [Balking](../balking/).
- The condition is "this one asynchronous result is ready". A [Future and Promise](../future-and-promise/) is a one-shot specialization that is simpler to use.
- The state lives in another process or service and cannot notify you. Use [State Watch](../state-watch/) if the store supports watches, or explicit polling with backoff; across HTTP, see [Asynchronous Request-Reply](../asynchronous-request-reply/).
- Waiting would hold a scarce resource, such as a database transaction, a lock other parties need, or a thread in a small pool. Suspending there invites deadlock or pool starvation.
- The wait could be long (minutes or more). Persist the work and resume it from an event instead of holding a request open.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No CPU spent while waiting, unlike polling | Every wait needs a timeout and cancellation path, or it can hang forever |
| Caller resumes immediately when the state changes | Missed or forgotten notifications cause silent hangs |
| Encapsulates waiting inside the object, so callers see a simple blocking call | `notifyAll` wakes every waiter, most of which re-check and sleep again |
| Correct under concurrent waiters when the guard is re-checked | Easy to write incorrectly with `if` instead of `while` |
| Building block for queues, latches, and semaphores | Waiting callers hold memory and, in threaded code, threads |

The central tension is between waiting efficiently and waiting safely. Suspension is efficient only if notifications are reliable, and it is safe only if every waiter re-checks its guard, honors a deadline, and acts atomically with the final check. The broad notification used in the example (wake everyone, let each re-check) is wasteful when many waiters watch unrelated state, but it is hard to get wrong. Targeted notifications (one condition per key, or `notify` instead of `notifyAll`) are cheaper and introduce the risk of waking the wrong waiter or none at all. Start broad, measure, and narrow only when the wake-up cost shows up.

## Implementation notes

- **Always loop.** Check the guard in a `while` loop, never an `if`. Java's `Object.wait` and POSIX condition variables explicitly allow spurious wakeups.
- **Act atomically with the final check.** In threaded code, act while still holding the lock. On an event loop, do not `await` between the final guard check and the action; that is why the example's `when` takes the action as a callback. Resolving a promise and acting in the caller's continuation leaves a gap in which another woken waiter can act on the same state.
- **Notify after every relevant change.** Any method that might make some guard true must notify. A forgotten notification is the most common cause of hangs.
- **Prefer `notifyAll` unless you can prove otherwise.** Single `notify` is safe only when all waiters wait for the same condition and any one of them can make progress.
- **Separate conditions for separate guards.** Java's `Lock.newCondition()` and Python's `threading.Condition` let you keep "not full" and "not empty" waiters apart, which is how bounded queues avoid waking producers for consumer events.
- **Bound the number of waiters** if many callers can wait on the same object; each waiter costs memory and, in threaded runtimes, a thread.
- **Test with a fake clock** for timeouts, and with deliberately interleaved notifications for the re-check logic.

## Known uses

- Java's `Object.wait` and `notifyAll`, `Condition.await`, and every `BlockingQueue` implementation.
- Python's `threading.Condition.wait_for(predicate, timeout)`, which bakes the guard loop into the library.
- POSIX `pthread_cond_wait`, whose documentation requires callers to re-check the predicate after waking.
- .NET's `Monitor.Wait` and `Monitor.PulseAll`.
- Go's `sync.Cond`, whose documentation shows the wait inside a loop.

## Related patterns

- [Balking](../balking/): same guard, opposite reaction: return immediately instead of waiting.
- [Monitor Object](../monitor-object/): supplies the lock and condition variables that guarded methods use.
- [Producer-Consumer](../producer-consumer/): a bounded buffer is two guarded suspensions, "not full" for producers and "not empty" for consumers.
- [Future and Promise](../future-and-promise/): a one-shot guarded suspension on "the result is available".
- [Timeout](../timeout/): every suspension needs one.
- [Polling Consumer](../polling-consumer/): the polling alternative, appropriate when the source cannot notify you.
- [State Watch](../state-watch/): the distributed analog, where a store notifies clients of key changes.
- [Asynchronous Request-Reply](../asynchronous-request-reply/): what to do when the wait is too long for one request.

## References and further reading

- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, 2nd edition, Addison-Wesley, 1999, chapter 3, "State Dependence".
- Mark Grand, *Patterns in Java, Volume 1: A Catalog of Reusable Design Patterns Illustrated with UML*, Wiley, 1998. Catalogs Guarded Suspension among its concurrency patterns.
- C. A. R. Hoare, "Monitors: An Operating System Structuring Concept", *Communications of the ACM* 17(10), 1974. <https://doi.org/10.1145/355620.361161>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, and Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, chapter 14, "Building Custom Synchronizers". <https://jcip.net/>
- Python documentation, "threading: Thread-based parallelism", section on Condition objects. <https://docs.python.org/3/library/threading.html>
- Go standard library documentation, package `sync` (`Cond`). <https://pkg.go.dev/sync>
- Wikipedia, "Guarded suspension". <https://en.wikipedia.org/wiki/Guarded_suspension>
