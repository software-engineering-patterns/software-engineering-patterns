---
title: Bulkhead
slug: bulkhead
category: resilience
kind: pattern
summary: Split resources into isolated pools so that a failure or overload in one part of the system cannot consume the resources every other part needs.
aliases:
  - Resource isolation
  - Compartmentalization
tags:
  - fault-tolerance
  - isolation
  - concurrency
  - distributed-systems
related:
  - circuit-breaker
  - timeout
  - shuffle-sharding
  - cell-based-architecture
  - load-shedding
  - thread-pool
  - throttling
  - fallback
---

# Bulkhead

## Summary

A bulkhead partitions a shared resource (threads, connections, concurrency slots, whole service instances) into separate compartments, each reserved for one dependency, workload, or tenant. When one compartment floods, the others keep working. The name comes from ships, whose hulls are divided by watertight walls so that a single breach does not sink the vessel.

## Also known as

Resource isolation, compartmentalization. At the infrastructure level, related ideas go by "cells" and "shuffle sharding".

## Intent

Contain the blast radius of a failing dependency or a misbehaving workload by giving it a fixed, bounded share of resources, so that the rest of the system keeps the capacity it needs.

## Problem

Your checkout service handles three kinds of outbound calls: charging the card through a payment provider, reserving stock in the inventory service, and fetching "you might also like" suggestions from a recommendation service. All three use one shared HTTP client with a pool of 100 connections, and the service runs on a single event loop with a limited amount of memory.

One evening the recommendation service slows down: responses that usually take 40 milliseconds now take 4 seconds. Recommendations are on every checkout page, so within seconds nearly all 100 connections are held by recommendation calls waiting for their 4-second answers. Payment and inventory calls queue behind them for a free connection. Checkout latency climbs past the storefront's timeout, and customers cannot pay. A cosmetic feature has taken down revenue.

Timeouts help, but they do not solve this. Even with a 1-second timeout, at 200 recommendation requests per second the recommendation calls alone need about 200 concurrent connections ([Little's law](https://en.wikipedia.org/wiki/Little%27s_law): concurrency equals arrival rate times time in the system). The shared pool is the single point through which one slow dependency starves all the others.

## Context and forces

- **Resources are finite and shared by default.** Thread pools, connection pools, file descriptors, memory, and CPU are usually one big pool.
- **Dependencies have unequal importance.** Losing recommendations is a nuisance; losing payments is an incident.
- **Slowness spreads through shared pools.** A slow dependency holds resources longer, so it takes a growing share of any shared pool.
- **Partitioning wastes capacity.** Reserved slots sit idle while a neighbor compartment is full.
- **Sizing is hard.** Too small and a compartment rejects healthy traffic during normal peaks; too large and it no longer isolates anything.
- **Tenants are unequal too.** In a multi-tenant system, one noisy customer can starve the rest.

## Solution

Give each dependency, workload class, or tenant its own bounded pool of resources, and reject or queue work that exceeds that pool rather than letting it borrow from others.

Bulkheads exist at several levels:

- **In-process concurrency limits**: a [semaphore](https://en.wikipedia.org/wiki/Semaphore_(programming)) per dependency caps how many calls may be in flight at once. Cheap and suitable for event-loop runtimes such as Node.js.
- **Separate thread or connection pools**: each dependency gets its own pool, so a blocked pool cannot take threads from another. Common on the Java Virtual Machine (JVM).
- **Separate service instances or clusters**: route critical traffic (checkout) and non-critical traffic (reporting) to different deployments.
- **Cells and shards**: partition whole stacks by customer, so an outage or a poison request affects only one partition.

The participants are:

- **Compartment**: a bounded resource pool with a maximum concurrency and an optional bounded wait queue.
- **Admission check**: decides whether a call gets a slot, waits for one, or is rejected.
- **Protected operation**: the call that runs inside the compartment, ideally with a [Timeout](../timeout/).
- **Rejection handler**: what the caller does when the compartment is full, often a [Fallback](../fallback/).

## Structure

```mermaid
flowchart LR
    R[Incoming checkout requests] --> P[Payments bulkhead<br/>max 40, queue 20]
    R --> I[Inventory bulkhead<br/>max 30, queue 10]
    R --> S[Recommendations bulkhead<br/>max 10, queue 0]
    P --> PP[Payment provider]
    I --> IS[Inventory service]
    S --> RS[Recommendation service]
    S -. full .-> F[Fallback: no suggestions]
```

Each outbound dependency sits behind its own compartment. When the recommendation service slows down, its 10 slots fill and further recommendation calls are rejected at once and served a fallback. The payment and inventory compartments are untouched, so checkout keeps working at full speed.

## Example

This bulkhead is a counting semaphore with a bounded wait queue and a maximum wait time. It never lets one compartment take more than its share, and it rejects immediately when the queue is full.

```typescript
export class BulkheadRejectedError extends Error {
  constructor(public readonly compartment: string, public readonly reason: "queue-full" | "wait-timeout") {
    super(`Bulkhead "${compartment}" rejected the call: ${reason}`);
    this.name = "BulkheadRejectedError";
  }
}

export interface BulkheadOptions {
  name: string;
  maxConcurrent: number;
  maxQueued: number;
  maxWaitMs: number;
}

interface Waiter {
  resolve: () => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class Bulkhead {
  private active = 0;
  private readonly queue: Waiter[] = [];

  constructor(private readonly options: BulkheadOptions) {}

  get stats() {
    return { name: this.options.name, active: this.active, queued: this.queue.length };
  }

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      return await operation();
    } finally {
      this.release();
    }
  }

  private acquire(): Promise<void> {
    if (this.active < this.options.maxConcurrent) {
      this.active++;
      return Promise.resolve();
    }
    if (this.queue.length >= this.options.maxQueued) {
      return Promise.reject(new BulkheadRejectedError(this.options.name, "queue-full"));
    }
    return new Promise<void>((resolve, reject) => {
      const waiter: Waiter = {
        resolve,
        reject,
        timer: setTimeout(() => {
          const index = this.queue.indexOf(waiter);
          if (index >= 0) this.queue.splice(index, 1);
          reject(new BulkheadRejectedError(this.options.name, "wait-timeout"));
        }, this.options.maxWaitMs),
      };
      this.queue.push(waiter);
    });
  }

  private release(): void {
    const next = this.queue.shift();
    if (next) {
      clearTimeout(next.timer);
      next.resolve(); // hand the slot straight to the next waiter; active stays the same
    } else {
      this.active--;
    }
  }
}
```

The checkout service gives each dependency its own compartment. Payments get the most room and are allowed to wait briefly; recommendations get a small compartment with no queue, because a missing suggestion is better than a slow page.

```typescript
interface CartLine { sku: string; quantity: number; priceCents: number }
interface Cart { id: string; customerId: string; lines: CartLine[] }

declare const paymentsClient: { charge(cartId: string, amountCents: number, signal: AbortSignal): Promise<string> };
declare const inventoryClient: { reserve(lines: CartLine[], signal: AbortSignal): Promise<void> };
declare const recommendationsClient: { forCart(cart: Cart, signal: AbortSignal): Promise<string[]> };

const bulkheads = {
  payments: new Bulkhead({ name: "payments", maxConcurrent: 40, maxQueued: 20, maxWaitMs: 250 }),
  inventory: new Bulkhead({ name: "inventory", maxConcurrent: 30, maxQueued: 10, maxWaitMs: 250 }),
  recommendations: new Bulkhead({ name: "recommendations", maxConcurrent: 10, maxQueued: 0, maxWaitMs: 0 }),
};

async function suggestionsFor(cart: Cart): Promise<string[]> {
  try {
    return await bulkheads.recommendations.execute(() =>
      recommendationsClient.forCart(cart, AbortSignal.timeout(300)),
    );
  } catch {
    return []; // non-critical: degrade silently
  }
}

export async function checkout(cart: Cart): Promise<{ chargeId: string; suggestions: string[] }> {
  const total = cart.lines.reduce((sum, line) => sum + line.quantity * line.priceCents, 0);

  const suggestionsPromise = suggestionsFor(cart);

  await bulkheads.inventory.execute(() => inventoryClient.reserve(cart.lines, AbortSignal.timeout(800)));
  const chargeId = await bulkheads.payments.execute(() =>
    paymentsClient.charge(cart.id, total, AbortSignal.timeout(2_000)),
  );

  return { chargeId, suggestions: await suggestionsPromise };
}
```

Now when recommendations slow to 4 seconds, at most 10 checkouts are ever waiting on them, each for at most 300 milliseconds, and everything beyond that gets an empty list instantly. The payment compartment still has all 40 of its slots.

Each compartment's limit should be backed by real capacity: the outbound HTTP agent for payments, for example, should allow at least 40 sockets to that host, or the bulkhead admits calls that then wait on a hidden shared queue.

## When to use

- A service calls several dependencies of different importance through shared pools.
- One dependency is known to be slow or unreliable, and you want to cap the damage it can do.
- Multi-tenant systems where one tenant's burst or pathological query should not starve the others.
- Mixing latency-sensitive traffic (user requests) with heavy traffic (batch exports, reports) on the same infrastructure.
- Blocking I/O models where threads are the scarce resource and a hung call holds a thread.

## When to not use

- A service with one dependency and one workload; there is nothing to isolate from anything else.
- When total capacity is so tight that partitioning leaves every compartment too small for normal peaks. Add capacity first.
- As a replacement for timeouts. A bulkhead without timeouts eventually fills with hung calls and stays full.
- When the real goal is limiting a client's request rate over time. That is [Rate Limiting](../rate-limiting/); a bulkhead limits concurrency, not rate.
- For fine-grained isolation you cannot observe. Ten compartments with no metrics are ten places for traffic to be rejected without anyone knowing.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Contains failures to one compartment | Reserved capacity sits idle while neighbors are saturated |
| Protects critical paths from non-critical ones | Every compartment needs sizing, monitoring, and revisiting |
| Makes resource use per dependency explicit and measurable | Rejections under normal peaks if sized too tightly |
| Works at every scale, from semaphores to cells | Separate pools or clusters cost memory and money |
| Combines naturally with fallbacks for graceful degradation | Adds another layer of queuing that can hide latency |

The central tension is between isolation and utilization. A single shared pool uses every resource efficiently, right up until one dependency eats all of it. Strict compartments guarantee each part a share, at the cost of capacity that sits unused when its owner is quiet. Most systems land in the middle: tight compartments for the risky or non-critical dependencies, generous ones for critical paths, and sizes derived from measured peak concurrency (peak rate times typical latency) plus headroom.

## Implementation notes

- **Size from Little's law.** Peak requests per second times the 99th percentile latency, plus headroom, gives a starting concurrency limit. Revisit it when traffic or latency changes.
- **Keep queues short or empty.** A long wait queue turns rejection into latency. For non-critical calls, reject immediately.
- **Semaphores versus thread pools.** Semaphore bulkheads are cheap and work in single-threaded runtimes, but cannot interrupt a call stuck in blocking code. Thread-pool bulkheads (as in Hystrix and Resilience4j's `ThreadPoolBulkhead`) can abandon a blocked thread, at the cost of context switching.
- **Align with the real resource.** An in-process bulkhead of 40 on top of an HTTP agent with 10 sockets is really a bulkhead of 10. Configure both.
- **Expose metrics.** Publish active, queued, and rejected counts per compartment, and alert on sustained rejection.
- **Isolate at the infrastructure level too.** Separate deployments for critical and batch workloads, per-tenant cells, and [Shuffle Sharding](../shuffle-sharding/) apply the same idea to whole servers.
- **Adaptive limits.** Some systems adjust concurrency limits automatically from observed latency (for example, using algorithms inspired by TCP congestion control), which reduces manual sizing.

## Known uses

- Netflix Hystrix isolated each dependency in its own thread pool or semaphore, and its documentation explains the bulkhead reasoning in detail.
- Resilience4j offers `SemaphoreBulkhead` and `ThreadPoolBulkhead`.
- Polly provides a concurrency limiter strategy for .NET.
- Kubernetes resource requests and limits, and separate node pools, act as infrastructure bulkheads between workloads.
- Amazon Web Services publishes guidance on cell-based architectures and shuffle sharding as isolation techniques for its own services.

## Related patterns

- [Circuit Breaker](../circuit-breaker/): stops calls to a failing dependency over time; the bulkhead caps concurrent use at any instant.
- [Timeout](../timeout/): bounds how long each call holds a slot, so compartments drain.
- [Shuffle Sharding](../shuffle-sharding/): assigns tenants to overlapping subsets of workers to shrink the blast radius further.
- [Cell-Based Architecture](../cell-based-architecture/): bulkheads at the level of entire independent stacks.
- [Thread Pool](../thread-pool/): the mechanism behind thread-pool bulkheads.
- [Load Shedding](../load-shedding/): rejects excess work for the whole service; a bulkhead rejects per compartment.
- [Throttling](../throttling/): regulates consumption over time rather than partitioning it.
- [Fallback](../fallback/): the usual response when a compartment is full.

## References and further reading

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Microsoft, "Bulkhead pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/bulkhead>
- Microsoft, "Noisy Neighbor antipattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/noisy-neighbor/noisy-neighbor>
- Netflix, Hystrix wiki, "How it Works". <https://github.com/Netflix/Hystrix/wiki/How-it-Works>
- Resilience4j documentation, "Bulkhead". <https://resilience4j.readme.io/docs/bulkhead>
- Amazon Builders' Library, "Workload isolation using shuffle-sharding", Amazon Builders' Library. <https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 22, "Addressing Cascading Failures". <https://sre.google/sre-book/addressing-cascading-failures/>
- Wikipedia, "Bulkhead (partition)". <https://en.wikipedia.org/wiki/Bulkhead_(partition)>
