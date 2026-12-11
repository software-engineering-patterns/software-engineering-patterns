---
title: Reactive Systems
slug: reactive-systems
category: architecture
kind: pattern
summary: Build systems from components that communicate by asynchronous messages, so the whole stays responsive under load and failure by being resilient, elastic, and message-driven.
aliases:
  - Reactive architecture
  - Reactive Manifesto
tags:
  - distributed-systems
  - resilience
  - scalability
  - messaging
related:
  - actor-model
  - backpressure
  - supervisor-tree
  - let-it-crash
  - bulkhead
  - circuit-breaker
  - event-driven-architecture
  - queue-based-load-leveling
---

# Reactive Systems

## Summary

A reactive system is an architecture whose components talk only through asynchronous messages, contain their own failures, and add or remove capacity as load changes, so that the system as a whole keeps answering users promptly. The Reactive Manifesto names four properties: responsive, resilient, elastic, and message-driven. Message passing is the means, elasticity and resilience are the forms, and responsiveness is the value the user sees.

## Also known as

Reactive architecture. The style is often referred to by its founding document, the Reactive Manifesto.

## Intent

Keep a system responsive, meaning it answers within a bounded time, even when parts of it fail and when load rises or falls sharply, by designing every component to be isolated, asynchronous, supervised, and able to push back on its callers.

## Problem

A payments platform authorizes card transactions for online shops. It was built in the usual synchronous style: each incoming HTTP request takes a thread, calls the fraud service, calls the card network gateway, writes to the database, and returns. Under normal load, it answers in 150 milliseconds.

On the first evening of a big sale, traffic triples. The card network gateway, shared by every merchant, slows from 80 milliseconds to two seconds per call. Every request thread now waits two seconds, the thread pool fills, requests queue in front of it, and the queue grows without limit. Latency climbs past the shops' 10-second timeouts, so shops retry, which adds more load. The fraud service, which was fine, starts timing out too, because its callers are all stuck. Autoscaling adds instances, but each new instance also blocks on the same slow gateway and joins the pile. One worker process hits an out-of-memory error from the unbounded queue and takes 4,000 in-flight requests down with it.

Nothing here is an exotic bug. The system was designed to work when everything is fast and healthy, and its synchronous, tightly coupled, unbounded structure turned one slow dependency into a platform-wide outage.

## Context and forces

- **Users judge by responsiveness.** A slow answer is often worse than a fast, honest "try again shortly".
- **Failure is normal.** Networks partition, dependencies slow down, processes crash. A design that assumes otherwise fails badly.
- **Load is uneven.** Sales, batch jobs, and viral moments produce spikes many times the average.
- **Blocking ties up resources.** Threads, connections, and memory held while waiting cannot serve anyone else.
- **Unbounded queues hide overload** until memory runs out, and then fail all at once.
- **Asynchrony is harder to program and debug** than straight-line calls, and message ordering, delivery, and tracing all need deliberate design.

## Solution

The Reactive Manifesto, published in 2014 by Jonas Bonér, Dave Farley, Roland Kuhn, and Martin Thompson, describes four properties that reinforce each other:

- **Responsive.** The system responds in a timely manner whenever possible, with consistent latency bounds. This is the goal.
- **Resilient.** The system stays responsive in the face of failure. Failures are contained within components, isolated from each other, and recovered by supervisors rather than by the caller.
- **Elastic.** The system stays responsive under varying load by adding and removing resources, which requires that components have no central bottlenecks and can be replicated.
- **Message-driven.** Components interact through asynchronous [message passing](https://en.wikipedia.org/wiki/Message_passing). This gives loose coupling, location transparency, isolation, and the ability to apply [Backpressure](../backpressure/) by observing and limiting message queues.

In practice, the participants are:

- **Components** (often actors or services) that own their state and process one message at a time from a bounded mailbox, as in the [Actor Model](../actor-model/).
- **Bounded mailboxes or queues** that make overload visible and let a component refuse or slow incoming work.
- **Supervisors** that watch components and restart them into a known good state when they fail, following [Let It Crash](../let-it-crash/) and organized into a [Supervisor Tree](../supervisor-tree/).
- **Timeouts and fail-fast responses**, so every request either completes in time or gets an explicit answer.
- **Elastic pools** of replicated workers that grow and shrink with queue depth.

Do not confuse reactive systems with [reactive programming](https://en.wikipedia.org/wiki/Reactive_programming). Reactive programming is a style of writing code with asynchronous data streams, as in RxJS or Project Reactor. It is a useful tool *inside* a component, but a single service written with observables is not a reactive system if it has unbounded buffers, no supervision, and a shared database that everything blocks on. A reactive system is also more specific than [Event-Driven Architecture](../event-driven-architecture/): events are one kind of message, but reactive design adds explicit demands about bounded resources, failure containment, and elasticity.

## Structure

```mermaid
flowchart LR
    Client -->|request| Edge[Edge: timeout, admission]
    Edge -->|message| MB[[Bounded mailbox]]
    MB --> W1[Worker 1]
    MB --> W2[Worker 2]
    MB -.->|scale out on depth| W3[Worker n]
    SUP[Supervisor] -. restarts .-> W1
    SUP -. restarts .-> W2
    W1 --> GW[Card gateway, behind circuit breaker]
    W2 --> GW
    Edge -->|full: reject fast| Client
```

The edge turns each request into a message with a deadline and offers it to a bounded mailbox. If the mailbox is full, the edge rejects immediately with a clear "busy" response, which is backpressure reaching the client. Workers take messages, process them, and reply asynchronously. When the mailbox gets deep, the pool adds workers up to a limit; when it drains, extra workers retire. A supervisor replaces any worker that crashes, so one bad message or a corrupted connection does not poison the rest. Calls to the slow dependency sit behind a [Circuit Breaker](../circuit-breaker/), so a failing gateway produces quick, explicit failures rather than piled-up waits.

## Example

This component brings the four properties together in one process: a bounded mailbox for backpressure, per-message deadlines for responsiveness, an elastic worker pool, and supervised workers that are replaced after a crash. In a production system each piece would usually come from a runtime such as Akka or Erlang/OTP, or from infrastructure such as a message broker and an autoscaler; the shape of the code stays the same.

```typescript
export class OverloadedError extends Error {}
export class DeadlineExceededError extends Error {}
export class EscalatedError extends Error {}

interface Envelope<T, R> {
  message: T;
  deadline: number;
  resolve: (result: R) => void;
  reject: (error: Error) => void;
}

interface Worker<T, R> {
  handle(message: T): Promise<R>;
}

interface ComponentOptions<T, R> {
  name: string;
  mailboxCapacity: number;
  minWorkers: number;
  maxWorkers: number;
  maxRestartsPerMinute: number;
  createWorker: () => Worker<T, R>; // a fresh worker has clean state
  onEscalate: (name: string, error: Error) => void;
}

export class ReactiveComponent<T, R> {
  private readonly mailbox: Envelope<T, R>[] = [];
  private readonly idle: Array<() => void> = [];
  private liveWorkers = 0;
  private restarts: number[] = [];
  private escalated = false;

  constructor(private readonly options: ComponentOptions<T, R>) {
    for (let i = 0; i < options.minWorkers; i++) this.spawn();
  }

  ask(message: T, timeoutMs: number): Promise<R> {
    if (this.escalated) return Promise.reject(new EscalatedError(`${this.options.name} is down`));
    if (this.mailbox.length >= this.options.mailboxCapacity) {
      return Promise.reject(new OverloadedError(`${this.options.name} is busy`)); // backpressure
    }
    return new Promise<R>((resolve, reject) => {
      const timer = setTimeout(() => reject(new DeadlineExceededError(`${this.options.name} timed out`)), timeoutMs);
      this.mailbox.push({
        message,
        deadline: Date.now() + timeoutMs,
        resolve: (r) => { clearTimeout(timer); resolve(r); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      if (this.mailbox.length > this.liveWorkers && this.liveWorkers < this.options.maxWorkers) this.spawn();
      this.idle.shift()?.();
    });
  }

  private spawn(): void {
    this.liveWorkers++;
    void this.run(this.options.createWorker());
  }

  private async run(initialWorker: Worker<T, R>): Promise<void> {
    let worker = initialWorker;
    for (;;) {
      const envelope = this.mailbox.shift();
      if (!envelope) {
        if (this.liveWorkers > this.options.minWorkers) { this.liveWorkers--; return; } // scale in
        await new Promise<void>((wake) => this.idle.push(wake));
        continue;
      }
      if (Date.now() > envelope.deadline) continue; // the caller has given up; skip the work
      try {
        envelope.resolve(await worker.handle(envelope.message));
      } catch (error) {
        const failure = error instanceof Error ? error : new Error(String(error));
        envelope.reject(failure);
        if (!this.recordRestart()) { this.escalate(failure); return; }
        worker = this.options.createWorker(); // let it crash: replace, do not repair
      }
    }
  }

  private recordRestart(): boolean {
    const now = Date.now();
    this.restarts = this.restarts.filter((t) => now - t < 60_000);
    this.restarts.push(now);
    return this.restarts.length <= this.options.maxRestartsPerMinute;
  }

  private escalate(error: Error): void {
    this.escalated = true;
    for (const envelope of this.mailbox.splice(0)) envelope.reject(new EscalatedError(error.message));
    this.options.onEscalate(this.options.name, error);
  }
}
```

Here it is protecting card authorization. The HTTP layer translates the component's explicit failures into fast, honest responses, so shops get a `503` with `Retry-After` in milliseconds instead of a hang.

```typescript
interface AuthorizationRequest { merchantId: string; paymentId: string; amountCents: number; cardToken: string }
interface AuthorizationResult { paymentId: string; approved: boolean; authCode?: string }

declare function connectToCardGateway(): {
  authorize(req: AuthorizationRequest): Promise<AuthorizationResult>;
};
declare function alertOnCall(message: string): void;

const authorizer = new ReactiveComponent<AuthorizationRequest, AuthorizationResult>({
  name: "card-authorizer",
  mailboxCapacity: 500,
  minWorkers: 4,
  maxWorkers: 32,
  maxRestartsPerMinute: 20,
  createWorker: () => {
    const gateway = connectToCardGateway(); // each worker owns its connection
    return { handle: (req) => gateway.authorize(req) };
  },
  onEscalate: (name, error) => alertOnCall(`${name} escalated: ${error.message}`),
});

async function handleAuthorize(req: AuthorizationRequest): Promise<{ status: number; body: unknown; headers?: Record<string, string> }> {
  try {
    return { status: 200, body: await authorizer.ask(req, 3_000) };
  } catch (error) {
    if (error instanceof OverloadedError) return { status: 503, body: { error: "busy" }, headers: { "retry-after": "1" } };
    if (error instanceof DeadlineExceededError) return { status: 504, body: { error: "timeout", paymentId: req.paymentId } };
    if (error instanceof EscalatedError) return { status: 503, body: { error: "unavailable" }, headers: { "retry-after": "30" } };
    return { status: 502, body: { error: "gateway error" } };
  }
}
```

Compare this with the problem scenario. The mailbox is bounded, so overload produces fast rejections instead of memory exhaustion. Every request has a deadline, and work for callers who have already given up is skipped. The pool grows toward 32 workers under load and shrinks back to 4. A worker whose connection breaks is replaced rather than repaired, and if replacements keep failing, the component stops accepting work and escalates to a human instead of thrashing. Across a fleet, the same ideas appear as broker-backed queues, consumer autoscaling, and orchestrators that restart failed containers.

## When to use

- Services that must stay responsive under unpredictable spikes, such as payments, ticketing, messaging, gaming, and IoT ingestion.
- Systems with many slow or unreliable dependencies, where blocking on them would exhaust threads and connections.
- High-concurrency workloads where a thread per request is too expensive.
- Platforms that need to scale out across many machines without a central coordinator in the request path.
- Long-running systems where self-healing (supervised restarts, automatic failover) is cheaper than human intervention.

## When to not use

- Small, low-traffic internal tools where a simple synchronous design is easier to build, read, and debug.
- Workflows that genuinely need strong, immediate consistency across many components in one transaction.
- Teams without the tooling for asynchronous systems: distributed tracing, correlation ids, and queue monitoring. Without them, failures become mysteries.
- As a label for adopting a reactive programming library in one service. The library does not give you bounded resources, supervision, or elasticity.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Predictable latency under load and partial failure | Asynchronous code and message flows are harder to follow and debug |
| Failures are contained and healed by supervisors | More moving parts: mailboxes, supervisors, brokers, autoscalers |
| Backpressure makes overload explicit and survivable | Callers must handle rejection and timeouts as normal outcomes |
| Scales out by adding replicas, without shared bottlenecks | Eventual consistency between components is the norm |
| Loose coupling allows independent deployment and location transparency | Ordering, duplicate delivery, and idempotency need deliberate design |

The central tension is between predictable behavior under stress and simplicity under normal conditions. A synchronous design is easier on a quiet day and fails badly on a busy one; a reactive design asks you to treat overload, failure, and delay as ordinary inputs everywhere, which costs effort on every feature. The investment pays off where load spikes and dependency failures are real and frequent, and the effort should go first into the basics: bounded queues, timeouts, and explicit rejection.

## Implementation notes

- **Bound everything.** Mailboxes, queues, connection pools, and retry budgets all need limits. An unbounded buffer only postpones failure and makes it worse.
- **Give every message a deadline** and propagate it downstream, so components stop working on requests nobody is waiting for.
- **Prefer explicit rejection to silent slowness.** A quick `503` with `Retry-After` lets clients back off; see [Load Shedding](../load-shedding/).
- **Supervise, do not catch everything.** Let a component fail, and let its supervisor restart it in a clean state with a restart budget. Escalate when the budget runs out.
- **Isolate resources** with [Bulkhead](../bulkhead/) so one slow dependency cannot consume every worker.
- **Smooth spikes with queues** where the work can be asynchronous, as in [Queue-Based Load Leveling](../queue-based-load-leveling/).
- **Trace across messages.** Carry correlation ids in every message and use distributed tracing, or debugging will be guesswork.
- **Test under failure.** Inject latency and crashes in tests and staging, and watch that latency bounds hold.

## Known uses

- Erlang/OTP, used in telecom switches and messaging systems, embodies supervision, isolated processes, and message passing.
- Akka (Scala and Java) provides actors, supervision, clustering, and Akka Streams, which implements the Reactive Streams specification for backpressure.
- The Reactive Streams specification standardized asynchronous stream processing with non-blocking backpressure for the JVM, and was adopted into Java 9 as `java.util.concurrent.Flow`.
- Project Reactor and Spring WebFlux, and Vert.x, offer non-blocking runtimes for building reactive services on the JVM.

## Related patterns

- [Actor Model](../actor-model/): the computational model behind many reactive runtimes, with isolated state and mailboxes.
- [Backpressure](../backpressure/): how consumers signal producers to slow down; essential for message-driven systems.
- [Supervisor Tree](../supervisor-tree/): hierarchical supervision that structures resilience.
- [Let It Crash](../let-it-crash/): the philosophy of restarting into a clean state instead of defensive repair.
- [Bulkhead](../bulkhead/): isolates resources so failures stay contained.
- [Circuit Breaker](../circuit-breaker/): turns a failing dependency into fast, explicit failures.
- [Event-Driven Architecture](../event-driven-architecture/): a broader style built on events; reactive systems add bounded resources, supervision, and elasticity.
- [Queue-Based Load Leveling](../queue-based-load-leveling/): absorbs spikes with a queue between producers and consumers.

## References and further reading

- Jonas Bonér, Dave Farley, Roland Kuhn, and Martin Thompson, "The Reactive Manifesto", version 2.0, 2014. <https://www.reactivemanifesto.org/>
- Roland Kuhn with Brian Hanafee and Jamie Allen, *Reactive Design Patterns*, Manning, 2017. <https://www.manning.com/books/reactive-design-patterns>
- Reactive Streams specification. <https://www.reactive-streams.org/>
- Joe Armstrong, "Making reliable distributed systems in the presence of software errors", PhD thesis, Royal Institute of Technology (KTH), Stockholm, 2003. The origin of the "let it crash" approach in Erlang.
- Akka documentation. <https://akka.io/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. Stability patterns that reactive systems rely on.
- Wikipedia, "Reactive programming", for the distinct programming-style meaning. <https://en.wikipedia.org/wiki/Reactive_programming>
