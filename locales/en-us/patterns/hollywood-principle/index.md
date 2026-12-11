---
title: Hollywood Principle
slug: hollywood-principle
category: principles
kind: principle
summary: "Don't call us, we'll call you": let the framework or higher-level component decide when your code runs, instead of your code driving the flow.
aliases:
  - Don't call us, we'll call you
tags:
  - frameworks
  - inversion-of-control
  - callbacks
  - object-oriented-design
related:
  - inversion-of-control
  - template-method
  - dependency-injection
  - dependency-inversion-principle
  - observer
  - plugin
  - event-loop
  - tell-dont-ask
---

# Hollywood Principle

## Summary

The Hollywood Principle is summed up in the phrase a casting agent gives a hopeful actor: "Don't call us, we'll call you." Low-level components do not reach up and drive the system. Instead they make themselves available (by implementing a hook, registering a handler, or overriding a step) and the higher-level component calls them when the time is right. It is the everyday face of [inversion of control](https://en.wikipedia.org/wiki/Inversion_of_control), and it is what separates a framework from a library.

## Statement

Don't call us, we'll call you. In design terms: let high-level components control when and how low-level components are invoked, and keep low-level components from calling up into the high-level ones.

## Origin

The phrase was used for software in Richard E. Sweet's 1985 paper "The Mesa Programming Environment", describing how the Xerox Mesa development environment called into tools rather than having tools drive the environment. Graphical user interface toolkits made the idea familiar to every programmer: you do not write a loop that polls the mouse, you register a click handler and the toolkit's [event loop](../event-loop/) calls it.

Ralph Johnson and Brian Foote's 1988 paper "Designing Reusable Classes" described the same inversion as the defining property of object-oriented frameworks: the framework holds the main control flow and calls methods that applications supply. Martin Fowler traces the term "inversion of control" to that paper. The *Design Patterns* book by Gamma, Helm, Johnson, and Vlissides (1994) gave the principle its widest audience by naming it in the discussion of [Template Method](../template-method/): a template method in a base class calls operations that subclasses override, never the other way around. *Head First Design Patterns* later presented the Hollywood Principle as a named design principle in its own right in the same chapter.

## Explanation

In ordinary library use, your code is in charge. You call `parseCsv(text)`, get a result, and decide what to do next. The flow of control goes from your code into the library and back.

The Hollywood Principle reverses that for a particular kind of component. A framework owns the flow: it decides when a request arrives, when a test runs, when a scheduled job fires, when a component renders. Your code fills in the parts that vary and waits to be called. Three common mechanisms deliver the call:

- **Subclass hooks.** A base class defines the algorithm and calls abstract or overridable steps, as in Template Method.
- **Callbacks and handlers.** You pass a function or object to the framework, which calls it on an event, as in [Observer](../observer/) or a [callback](https://en.wikipedia.org/wiki/Callback_(computer_programming)) registered with an HTTP router.
- **Lifecycle interfaces.** You implement an interface such as `start`, `stop`, or `handle`, and a container calls those methods in a defined order, as in [Plugin](../plugin/) architectures.

Why invert control at all? Because the hard, repeated parts of a program are usually the control flow: scheduling, retries, concurrency, error handling, resource cleanup, ordering of lifecycle steps. If every component drives its own flow, each one reimplements those parts, slightly differently. When the framework owns the flow and calls components, the hard parts are written once and every component inherits them.

There is a second benefit: dependency direction. A low-level component that calls up into the framework must know about the framework's internals, and the framework must know about it, which creates a cycle. A low-level component that only implements a hook knows a narrow interface, and the framework knows only that interface. That is why the principle is often mentioned together with the [Dependency Inversion Principle](../dependency-inversion-principle/), although they are different ideas.

It is worth being precise about the neighbors, because the terms are often blurred:

- **Inversion of control** is the general phenomenon: something else decides when your code runs. The [Inversion of Control](../inversion-of-control/) entry covers its mechanisms. The Hollywood Principle is the design guideline that asks you to build components this way.
- **[Dependency Injection](../dependency-injection/)** is a narrower inversion: something else decides which collaborators your object receives. It inverts the creation and wiring of dependencies, not the flow of calls.
- **[Dependency Inversion Principle](../dependency-inversion-principle/)** is about the direction of source-code dependencies (both sides depend on abstractions), not about who calls whom at runtime.

## Example

A logistics company runs dozens of scheduled background jobs: syncing carrier rates, expiring abandoned carts, sending shipment reminders. In the first design, each job drives its own loop.

```typescript
// Each job controls its own flow: timing, locking, retries, logging.
async function syncCarrierRatesForever(): Promise<void> {
  while (true) {
    const lock = await acquireLock("sync-carrier-rates");
    if (lock) {
      try {
        await syncRates();
      } catch (e) {
        console.log("failed", e); // and no retry, unlike the cart job
      } finally {
        await lock.release();
      }
    }
    await new Promise((r) => setTimeout(r, 15 * 60_000));
  }
}

declare function acquireLock(name: string): Promise<{ release(): Promise<void> } | null>;
declare function syncRates(): Promise<void>;
```

Every job has a copy of the loop, the lock handling, and the error handling, and each copy is a little different. Shutting down cleanly is impossible because nobody can stop the loops.

With the Hollywood Principle, jobs only declare what they do. A runner owns the schedule, locking, retries, timeouts, metrics, and shutdown, and calls each job when it is due.

```typescript
interface JobContext {
  readonly runId: string;
  readonly signal: AbortSignal;
  log(message: string, fields?: Record<string, unknown>): void;
}

interface ScheduledJob {
  readonly name: string;
  readonly everyMs: number;
  readonly maxAttempts: number;
  run(context: JobContext): Promise<void>; // the only thing a job must provide
}

interface Lock { release(): Promise<void> }
interface LockService { tryAcquire(name: string, ttlMs: number): Promise<Lock | null> }

class JobRunner {
  #jobs: ScheduledJob[] = [];
  #timers = new Map<string, ReturnType<typeof setInterval>>();
  #shutdown = new AbortController();

  constructor(private readonly locks: LockService) {}

  register(job: ScheduledJob): void {
    this.#jobs.push(job);
  }

  start(): void {
    for (const job of this.#jobs) {
      const timer = setInterval(() => void this.#invoke(job), job.everyMs);
      this.#timers.set(job.name, timer);
    }
  }

  stop(): void {
    this.#shutdown.abort();
    for (const timer of this.#timers.values()) clearInterval(timer);
    this.#timers.clear();
  }

  // The framework calls the job; the job never calls the framework's control flow.
  async #invoke(job: ScheduledJob): Promise<void> {
    const lock = await this.locks.tryAcquire(job.name, job.everyMs);
    if (!lock) return; // another instance is running it

    const runId = crypto.randomUUID();
    const context: JobContext = {
      runId,
      signal: AbortSignal.any([this.#shutdown.signal, AbortSignal.timeout(job.everyMs)]),
      log: (message, fields) => console.log(JSON.stringify({ job: job.name, runId, message, ...fields })),
    };

    try {
      for (let attempt = 1; attempt <= job.maxAttempts; attempt++) {
        try {
          await job.run(context);
          context.log("succeeded", { attempt });
          return;
        } catch (error) {
          context.log("attempt failed", { attempt, error: String(error) });
          if (context.signal.aborted || attempt === job.maxAttempts) throw error;
        }
      }
    } catch {
      context.log("gave up");
    } finally {
      await lock.release();
    }
  }
}

// Application code: jobs say what to do, not when or how.
declare function fetchCarrierRates(signal: AbortSignal): Promise<Array<{ carrier: string; cents: number }>>;
declare function saveRates(rates: Array<{ carrier: string; cents: number }>): Promise<void>;
declare const lockService: LockService;

const syncCarrierRates: ScheduledJob = {
  name: "sync-carrier-rates",
  everyMs: 15 * 60_000,
  maxAttempts: 3,
  async run({ signal, log }) {
    const rates = await fetchCarrierRates(signal);
    await saveRates(rates);
    log("rates updated", { count: rates.length });
  },
};

const runner = new JobRunner(lockService);
runner.register(syncCarrierRates);
runner.start();
process.once("SIGTERM", () => runner.stop());
```

Adding a job is now a matter of writing `run`. Locking, retries, timeouts, structured logs, and graceful shutdown are consistent across every job because they exist in one place. The job knows only the narrow `JobContext` interface; it cannot reach into the runner's timers, and it does not need to.

## When to use

- Building a framework, runtime, or platform that many teams extend: web servers, job runners, test runners, UI toolkits, plugin hosts.
- Cross-cutting control flow (scheduling, retries, transactions, lifecycle ordering) is duplicated across many components.
- Components respond to events whose timing they cannot predict, such as user input, incoming messages, or timer ticks.
- You want to enforce an algorithm's skeleton while letting specific steps vary, as with Template Method.
- You need to add, remove, or replace components without changing the code that coordinates them.

## When to not use

- Simple, linear programs and scripts, where a few direct calls are clearer than registration and callbacks.
- Utility code that callers should drive: parsers, formatters, math helpers. Those are libraries, and they should stay libraries.
- When the inverted flow would hide important ordering or business logic in framework configuration that nobody can read.
- When you have one implementation and no realistic prospect of more. A framework with one client is often [speculative generality](../speculative-generality/).
- When debugging matters more than extensibility, for instance in a small team's critical path, and long stack traces through framework code would slow everyone down.

## Applying the principle

1. **Identify the control flow that repeats.** Look for loops, retry blocks, lifecycle sequences, and error handling copied across components.
2. **Move that flow into one coordinator** (a base class, a runner, a dispatcher) and keep it there.
3. **Define a narrow hook.** Expose the minimal interface the coordinator calls, such as `run(context)` or `handle(event)`. Pass in a context object rather than letting components reach back into the coordinator.
4. **Do not let components call up.** If a component needs a framework service, provide it through the context or by [Dependency Injection](../dependency-injection/), not by importing the coordinator.
5. **Document the call order.** Users of a framework cannot see the flow in their own code, so lifecycle diagrams and clear names (`beforeEach`, `onShutdown`) matter.
6. **Make the inverted flow testable.** Provide a way to invoke a single hook directly in tests, as the example allows by calling `syncCarrierRates.run` with a fake context.

## Misapplication and limits

Inverted control makes code harder to follow. When everything is a callback, reading a single file no longer tells you what happens or in what order. This is the classic cost of frameworks, and it grows with the number of hooks and how "magic" their registration is (annotations, naming conventions, classpath scanning).

Deeply nested callbacks are their own problem: [Callback Hell](../callback-hell/) appears when every step of a sequential workflow is expressed as "call me back when done". Promises and `async`/`await` restore a readable, linear flow without giving up the framework's control of when things start.

The principle also tempts teams to build frameworks too early. A homegrown framework with complex lifecycle rules and one user is worse than three plain functions. Extract the coordinator after the duplication appears, not before (see [Rule of Three](../rule-of-three/)).

Finally, "we'll call you" depends on the framework calling reliably and in a documented order. When it does not, users write workarounds that call into the framework from the side, and the inversion breaks down.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Shared control flow is written once and behaves consistently | Flow is harder to trace by reading application code |
| Components stay small and focused on their own behavior | Framework rules and lifecycle must be learned |
| Low-level code depends only on narrow hooks, which reduces coupling | Stack traces and debugging pass through framework code |
| Easy to add, remove, or replace components | Risk of premature frameworks with one client |
| Cross-cutting concerns (timeouts, retries, logging) are enforced | Over-use leads to callback-heavy, fragmented code |

The central tension is between control and comprehension. Giving the framework control of the flow removes duplication and enforces consistency, but it moves the story of what happens out of the code you are reading. Invert control where the flow really is shared and stable, keep hooks narrow and well named, and leave simple sequential logic as plain calls.

## Related patterns

- [Inversion of Control](../inversion-of-control/): the general mechanism; the Hollywood Principle is the design rule that asks for it.
- [Template Method](../template-method/): the class-based form, where a base class calls steps that subclasses override.
- [Dependency Injection](../dependency-injection/): inverts who supplies collaborators, not who drives the flow.
- [Dependency Inversion Principle](../dependency-inversion-principle/): governs the direction of source-code dependencies; often used together.
- [Observer](../observer/): subscribers wait to be notified rather than polling the subject.
- [Plugin](../plugin/): extensions implement an interface and the host calls them.
- [Event Loop](../event-loop/): the runtime mechanism that calls your handlers when events arrive.
- [Tell, Don't Ask](../tell-dont-ask/): a different inversion, about where decisions live rather than who drives the flow.

## References and further reading

- Richard E. Sweet, "The Mesa Programming Environment", *ACM SIGPLAN Notices*, volume 20, issue 7, 1985, pages 216–229.
- Ralph E. Johnson and Brian Foote, "Designing Reusable Classes", *Journal of Object-Oriented Programming*, volume 1, issue 2, 1988.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. See "Template Method".
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly, 2020. See the Template Method chapter.
- Martin Fowler, "InversionOfControl", martinfowler.com, 2005. <https://martinfowler.com/bliki/InversionOfControl.html>
- Martin Fowler, "Inversion of Control Containers and the Dependency Injection pattern", martinfowler.com, 2004. <https://martinfowler.com/articles/injection.html>
- Wikipedia, "Inversion of control". <https://en.wikipedia.org/wiki/Inversion_of_control>
- Wikipedia, "Software framework". <https://en.wikipedia.org/wiki/Software_framework>
