---
title: Inversion of Control
slug: inversion-of-control
category: object-oriented-design
kind: pattern
summary: Let a framework or container own the flow of control and call your code at the right moments, instead of your code calling a library step by step.
aliases:
  - IoC
  - Hollywood Principle
tags:
  - frameworks
  - callbacks
  - extensibility
  - decoupling
related:
  - dependency-injection
  - hollywood-principle
  - template-method
  - service-locator
  - observer
  - plugin
  - event-loop
  - dependency-inversion-principle
---

# Inversion of Control

## Summary

Inversion of Control (IoC) flips who is in charge. In ordinary code, your program calls library functions in the order it chooses. Under IoC, a framework runs the main loop and calls your code through callbacks, overridable methods, or registered handlers when something happens. Your code supplies the parts that vary; the framework supplies the flow that does not.

## Also known as

IoC, and the [Hollywood Principle](../hollywood-principle/) ("Don't call us, we'll call you"). Martin Fowler traces the term to Ralph Johnson and Brian Foote's 1988 paper "Designing Reusable Classes", and the Hollywood phrasing to a paper by Richard Sweet on the Mesa programming environment.

## Intent

Move the generic flow of an application (when to start, what to do next, how to handle failure, when to stop) into reusable code, and let application-specific code plug into that flow at defined extension points.

## Problem

Your team runs a dozen background workers. Each one sends invoices, syncs inventory, or expires carts. Each was written as a script with its own loop:

```typescript
while (true) {
  const msg = await queue.receive("invoices");
  if (!msg) { await sleep(1_000); continue; }
  try {
    await sendInvoice(JSON.parse(msg.body));
    await queue.ack(msg);
  } catch (err) {
    console.error(err);
    // retry? dead-letter? nobody remembers what this worker does
  }
}
```

Every copy is slightly different. One retries forever, one never retries, one forgets to acknowledge after success and reprocesses every message. None of them shut down cleanly on `SIGTERM`, so deployments drop in-flight work. Adding metrics means editing twelve loops. The interesting part of each worker (what to do with one invoice message) is five lines, buried in fifty lines of plumbing that everyone rewrites and nobody gets quite right.

The plumbing should be written once. The question is how the five interesting lines get to run inside it.

## Context and forces

- **The flow is the same, the steps differ.** Receive, decode, handle, acknowledge, retry, and shut down are identical across workers; only "handle" changes.
- **Control flow is where bugs hide.** Retries, timeouts, ordering, and shutdown are subtle. Centralizing them fixes them everywhere.
- **Application developers should focus on domain logic.** They should not need to understand the queue protocol to send an invoice.
- **Extension points must be stable.** Once many teams plug into a framework, changing the callback contract is expensive.
- **Inverted flow is harder to follow.** When the framework calls you, you cannot read the program top to bottom; you need to know the framework's lifecycle.
- **Debugging crosses a boundary.** Stack traces start inside the framework, and the order of calls is documented rather than visible.

## Solution

Write the flow once, as a framework, and define extension points where application code is called. The application registers or supplies its code; the framework decides when to invoke it. This is the key difference between a library and a [software framework](https://en.wikipedia.org/wiki/Software_framework): you call a library, a framework calls you.

There are several mechanisms for the inversion, and IoC is the name for what they share:

- **Callbacks and handlers**: you pass a function or an object implementing an interface, and the framework calls it on events. This is the most common form in TypeScript, from `addEventListener` to HTTP route handlers. See [callback](https://en.wikipedia.org/wiki/Callback_(computer_programming)).
- **Subclassing hooks**: the framework defines an algorithm in a base class and you override the steps, which is [Template Method](../template-method/).
- **Event loops and observers**: the framework owns an [Event Loop](../event-loop/) and dispatches events to registered [Observers](../observer/).
- **Dependency injection**: a container controls the creation and wiring of your objects instead of your objects creating their collaborators. This is [Dependency Injection](../dependency-injection/), a narrower form of IoC applied to obtaining dependencies.
- **Plugins**: the host discovers and loads your module and calls its entry points, as in the [Plugin](../plugin/) pattern.

The participants are:

- **Framework (host)**: owns the main loop or lifecycle and the policies around it.
- **Extension point**: the contract the framework calls, such as an interface, a callback type, or an abstract method.
- **Application component**: your code, implementing the extension point.
- **Registration**: how the component reaches the framework (constructor argument, `register()` call, decorator, configuration, or discovery).

## Structure

```mermaid
sequenceDiagram
    participant Main as Application main
    participant Runner as JobRunner (framework)
    participant Queue
    participant Handler as InvoiceHandler (your code)
    Main->>Runner: register("invoices", handler)
    Main->>Runner: start()
    loop until stopped
        Runner->>Queue: receive()
        Queue-->>Runner: message
        Runner->>Handler: handle(payload, context)
        Handler-->>Runner: resolved or thrown
        Runner->>Queue: ack() or retry / dead-letter
    end
    Main->>Runner: stop() on SIGTERM
    Runner->>Runner: drain in-flight jobs
```

The application makes two calls into the framework: register and start. After that, the arrows run the other way. The runner owns the loop, decides when to call the handler, interprets the outcome, and applies the retry and acknowledgment policy. The handler never sees the queue and never decides what happens after it returns.

## Example

The framework side defines the extension point and the lifecycle. Handlers receive a decoded payload and a small context; everything else is the runner's job.

```typescript
interface QueueMessage { id: string; body: string; attempt: number }

interface Queue {
  receive(topic: string, waitMs: number): Promise<QueueMessage | undefined>;
  ack(topic: string, id: string): Promise<void>;
  retryLater(topic: string, id: string, delayMs: number): Promise<void>;
  deadLetter(topic: string, id: string, reason: string): Promise<void>;
}

export interface JobContext {
  attempt: number;
  signal: AbortSignal;
  log(message: string): void;
}

export interface JobHandler<T> {
  decode(body: string): T;
  handle(payload: T, ctx: JobContext): Promise<void>;
  maxAttempts?: number;
}

export class JobRunner {
  readonly #handlers = new Map<string, JobHandler<unknown>>();
  readonly #stop = new AbortController();
  readonly #loops: Promise<void>[] = [];

  constructor(private readonly queue: Queue) {}

  register<T>(topic: string, handler: JobHandler<T>): this {
    this.#handlers.set(topic, handler as JobHandler<unknown>);
    return this;
  }

  start(): void {
    for (const [topic, handler] of this.#handlers) {
      this.#loops.push(this.#run(topic, handler));
    }
  }

  async stop(): Promise<void> {
    this.#stop.abort();
    await Promise.all(this.#loops); // let in-flight jobs finish
  }

  async #run(topic: string, handler: JobHandler<unknown>): Promise<void> {
    const signal = this.#stop.signal;
    while (!signal.aborted) {
      const msg = await this.queue.receive(topic, 5_000);
      if (!msg) continue;

      const ctx: JobContext = {
        attempt: msg.attempt,
        signal,
        log: (m) => console.log(`[${topic}:${msg.id}] ${m}`),
      };
      try {
        await handler.handle(handler.decode(msg.body), ctx);
        await this.queue.ack(topic, msg.id);
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        if (msg.attempt >= (handler.maxAttempts ?? 5)) {
          await this.queue.deadLetter(topic, msg.id, reason);
        } else {
          await this.queue.retryLater(topic, msg.id, 2 ** msg.attempt * 1_000);
        }
      }
    }
  }
}
```

The application side is now only domain logic. It implements the extension point and hands it to the framework:

```typescript
interface InvoiceRequested { orderId: string; customerEmail: string; totalCents: number }

interface InvoiceService {
  render(orderId: string, totalCents: number): Promise<Uint8Array>;
  email(to: string, pdf: Uint8Array, signal: AbortSignal): Promise<void>;
}

class SendInvoiceHandler implements JobHandler<InvoiceRequested> {
  readonly maxAttempts = 3;
  constructor(private readonly invoices: InvoiceService) {}

  decode(body: string): InvoiceRequested {
    const data = JSON.parse(body) as Partial<InvoiceRequested>;
    if (!data.orderId || !data.customerEmail || typeof data.totalCents !== "number") {
      throw new Error("malformed InvoiceRequested message");
    }
    return data as InvoiceRequested;
  }

  async handle(msg: InvoiceRequested, ctx: JobContext): Promise<void> {
    const pdf = await this.invoices.render(msg.orderId, msg.totalCents);
    await this.invoices.email(msg.customerEmail, pdf, ctx.signal);
    ctx.log(`invoice sent for ${msg.orderId} (attempt ${ctx.attempt})`);
  }
}

// main.ts
declare const queue: Queue;
declare const invoiceService: InvoiceService;

const runner = new JobRunner(queue)
  .register("invoices", new SendInvoiceHandler(invoiceService));

runner.start();
process.once("SIGTERM", () => void runner.stop().then(() => process.exit(0)));
```

Notice what moved. Retry with backoff, dead-lettering, acknowledgment, and graceful shutdown now exist in one place and are correct for every worker. A handler can be unit-tested by calling `handle` directly with a fake context. And because `SendInvoiceHandler` receives `InvoiceService` through its constructor, the example also shows the narrower form of IoC, dependency injection, living comfortably inside the broader one.

## When to use

- Many components share the same lifecycle or control flow (request handling, job processing, UI events, test execution) and differ only in a few steps.
- The flow involves subtle policies such as retries, ordering, concurrency limits, transactions, or shutdown that should be implemented once and correctly.
- You are building a framework, SDK, or platform that other teams extend without modifying.
- The program is reactive by nature: it waits for events (HTTP requests, messages, clicks, timers) and responds to them.
- You want application code to be testable in isolation from the infrastructure that drives it.

## When to not use

- The flow is unique to one program and unlikely to be reused. A plain, top-to-bottom script is easier to read and debug than a homemade framework.
- The control flow itself is the business logic (a specific multi-step reconciliation with branching rules). Hiding it inside a framework obscures the thing readers most need to see; write it as a direct [Transaction Script](../transaction-script/) or an explicit workflow.
- You only need to obtain dependencies differently. That is [Dependency Injection](../dependency-injection/) or [Service Locator](../service-locator/); you do not need to invert the whole flow.
- Your team does not control or understand the framework's lifecycle. An unfamiliar framework calling your code in undocumented orders produces "magic" bugs.
- Performance requires tight control over scheduling and allocation that a general framework would take away.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Generic flow and its hard policies are written and fixed once | The program's flow is implicit; you must learn the framework lifecycle to follow it |
| Application code is small, focused on the domain, and easy to test | Stack traces and debugging start inside code you did not write |
| Consistency across components (every worker retries the same way) | Extension points constrain you; anything the framework did not anticipate is awkward |
| New components plug in without changing the framework | Changing an extension point contract affects every plugin and team |
| Enables reuse at the level of architecture, not only functions | Easy to over-engineer: a "framework" built for one use case |

The central tension is between reuse of control and visibility of control. A framework makes the right thing automatic by taking the flow away from you, and that is exactly what makes the program harder to trace when something goes wrong. Invert control where the flow is genuinely generic and well understood, keep the extension points few and documented, and keep domain decisions in your code rather than in framework configuration.

## Implementation notes

- **Keep extension points narrow.** A single `handle(payload, ctx)` method is easier to keep stable than a base class with ten overridable hooks.
- **Prefer composition over inheritance for hooks.** Callback interfaces and injected handlers are easier to test and combine than a deep [Template Method](../template-method/) hierarchy. Use subclass hooks when the framework genuinely needs a fixed algorithm skeleton.
- **Pass a context object.** Give handlers what they need from the framework (attempt number, cancellation signal, logger) through an explicit parameter rather than globals. Add fields to the context without breaking handler signatures.
- **Define the contract for errors and cancellation.** Say what happens when a handler throws, hangs, or ignores an `AbortSignal`. Most framework bugs are lifecycle bugs.
- **Document the lifecycle as a sequence.** A diagram of what is called, in what order, and on which failure path does more for users than API reference pages.
- **Do not equate IoC with DI containers.** Fowler wrote the 2004 article that named Dependency Injection precisely because "IoC container" was too vague: every framework inverts control in some way. Use IoC for the general idea and DI for the dependency-wiring case.
- **Test both sides.** Test handlers directly as plain objects. Test the framework with fake handlers that throw, hang, and succeed, to prove its policies.

## Known uses

- Web frameworks such as Express, ASP.NET Core, and Spring MVC own the HTTP server loop and call your route handlers and middleware.
- UI toolkits and the browser DOM run an event loop and invoke registered listeners; React calls your components when it decides to render.
- Test runners (JUnit, xUnit, Jest, `node:test`) discover your test functions and call them, with setup and teardown hooks around each.
- Servlet containers manage the lifecycle of servlets through `init`, `service`, and `destroy` callbacks.
- Spring, Angular, NestJS, and .NET's generic host combine framework-driven lifecycles with dependency injection containers.
- Operating systems invert control for signal handlers and interrupt service routines.

## Related patterns

- [Dependency Injection](../dependency-injection/): IoC applied to the creation and wiring of dependencies.
- [Hollywood Principle](../hollywood-principle/): the design principle "don't call us, we'll call you", the slogan form of IoC.
- [Template Method](../template-method/): IoC through inheritance; the base class calls your overridden steps.
- [Service Locator](../service-locator/): an alternative to DI for obtaining dependencies; it inverts less, because your code still asks.
- [Observer](../observer/): a common IoC mechanism; the subject calls registered observers when events occur.
- [Plugin](../plugin/): the host loads and calls your code through a defined extension point.
- [Event Loop](../event-loop/): the runtime structure behind most IoC in JavaScript and UI frameworks.
- [Dependency Inversion Principle](../dependency-inversion-principle/): a different idea with a similar name; it is about the direction of source code dependencies, not the direction of control flow.

## References and further reading

- Ralph E. Johnson and Brian Foote, "Designing Reusable Classes", *Journal of Object-Oriented Programming*, 1(2), 1988. The early discussion of frameworks that call application code.
- Martin Fowler, "InversionOfControl", martinfowler.com bliki, 2005. A short history of the term and the Hollywood Principle. <https://martinfowler.com/bliki/InversionOfControl.html>
- Martin Fowler, "Inversion of Control Containers and the Dependency Injection pattern", martinfowler.com, 2004. <https://martinfowler.com/articles/injection.html>
- Richard E. Sweet, "The Mesa Programming Environment", *ACM SIGPLAN Notices*, 1985. Fowler cites it as the source of "Hollywood's Law".
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Template Method and the discussion of frameworks versus toolkits.
- Mark Seemann and Steven van Deursen, *Dependency Injection Principles, Practices, and Patterns*, Manning, 2019. <https://www.manning.com/books/dependency-injection-principles-practices-patterns>
- Wikipedia, "Inversion of control". <https://en.wikipedia.org/wiki/Inversion_of_control>
- Spring Framework reference documentation, "Introduction to the Spring IoC Container and Beans". <https://docs.spring.io/spring-framework/reference/core/beans/introduction.html>
