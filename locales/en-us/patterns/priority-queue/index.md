---
title: Priority Queue
slug: priority-queue
category: cloud
kind: pattern
summary: Process urgent messages ahead of routine ones by giving requests a priority and letting consumers take higher-priority work first.
aliases:
  - Prioritized Queue
  - Priority Lanes
tags:
  - messaging
  - scheduling
  - quality-of-service
  - scalability
related:
  - queue-based-load-leveling
  - competing-consumers
  - throttling
  - load-shedding
  - content-based-router
  - autoscaling
  - sequential-convoy
---

# Priority Queue

## Summary

A priority queue lets important work jump the line. Each request carries a priority, and consumers take higher-priority requests before lower-priority ones, either from a single queue that the broker keeps sorted or from separate queues per priority level. The result is that a burst of routine work cannot delay the requests that matter most.

## Also known as

Prioritized queue. In multi-queue designs, the separate queues are often called priority lanes or tiers.

## Intent

Give different classes of asynchronous work different service levels, so that high-priority requests are handled quickly even when the system is busy with lower-priority work.

## Problem

A logistics company runs a background service that generates shipping labels. Requests arrive on a queue from three sources: the checkout flow, where a customer is waiting for a confirmation; the warehouse, which reprints damaged labels for parcels already on the conveyor; and a nightly batch that pre-generates labels for 200,000 scheduled subscription orders.

Every night at 1 a.m. the batch job drops 200,000 messages onto the queue. Workers chew through them at roughly 500 per minute, so the backlog takes over six hours to clear. At 2 a.m., a warehouse worker scans a torn label and requests a reprint. That request sits behind about 170,000 batch messages, and the parcel misses the truck. A customer who checks out at 3 a.m. waits hours for a confirmation that normally takes seconds.

A plain queue is [first in, first out (FIFO)](https://en.wikipedia.org/wiki/FIFO_(computing_and_electronics)): it treats every message as equally urgent. Adding workers helps, but you would need enough capacity to clear the worst burst instantly, and that capacity would sit idle most of the day. What you actually want is for the reprint and the checkout to skip ahead of the batch.

## Context and forces

- **Not all work is equally urgent.** Some requests have a person waiting, a contract with a deadline, or money attached; others can wait hours.
- **Capacity is finite and costly.** Provisioning for the worst-case burst at full speed for every class of work is wasteful.
- **Bursts are uneven.** Low-priority work often arrives in large batches that would swamp a shared FIFO queue.
- **Starvation is a real risk.** If high-priority work never stops, low-priority work may never run at all.
- **Brokers differ.** Some message brokers sort by priority natively; many cloud queues do not, and only offer FIFO or best-effort order.
- **Priority must be trustworthy.** If any producer can mark everything urgent, priority stops meaning anything.

## Solution

Attach a priority to each message and make consumers favor higher priorities. There are two common implementations.

**Single queue with priority ordering.** The broker keeps messages ordered by priority, so a consumer always receives the most urgent available message. Internally this is the classic [priority queue](https://en.wikipedia.org/wiki/Priority_queue) data structure, usually a heap. It is simple for producers and consumers, but it requires broker support, and most brokers only approximate strict ordering under concurrency.

**Multiple queues, one per priority.** Producers route each message to the queue for its priority. Consumers then either:

- run as **separate pools per queue**, sized so that the high-priority pool has more capacity relative to its expected load; or
- run as **one shared pool** that checks the high-priority queue first and falls through to lower ones only when higher ones are empty, or that reads queues in a weighted proportion.

Separate pools give strong isolation and are easy to scale independently. A shared pool uses capacity more efficiently but needs a fair selection policy to avoid starving the lower tiers.

The participants are:

- **Producer**: creates the request and assigns its priority based on business rules, not caller preference.
- **Router**: places the message in the right queue, or sets the priority attribute the broker sorts by. This is often a [Content-Based Router](../content-based-router/).
- **Queues**: one sorted queue, or one queue per priority level.
- **Consumers**: take work according to a selection policy: strict priority, weighted, or strict with aging.
- **Policy owner**: the person or configuration that decides what each priority means, often expressed as a target latency per tier.

To avoid [starvation](https://en.wikipedia.org/wiki/Starvation_(computer_science)), most production designs use one of two safeguards: [aging](https://en.wikipedia.org/wiki/Aging_(scheduling)), where waiting work gradually gains priority, or weighted selection, where every tier is guaranteed some share of consumer attention.

## Structure

```mermaid
flowchart LR
    Checkout[Checkout] --> Router
    Warehouse[Warehouse reprints] --> Router
    Batch[Nightly batch] --> Router
    Router{Assign priority} -->|high| QH[[High queue]]
    Router -->|normal| QN[[Normal queue]]
    Router -->|low| QL[[Low queue]]
    QH --> Pool[Shared worker pool]
    QN --> Pool
    QL --> Pool
    QH --> Dedicated[Dedicated high-priority workers]
```

Producers never choose a queue directly; they describe the request and the router assigns a priority from business rules. The shared worker pool polls queues according to its selection policy, so it drains the high queue first while still giving the low queue a guaranteed slice. A small dedicated pool on the high queue keeps a latency floor for urgent work even when the shared pool is busy with a long-running low-priority job. Each queue's depth and age of oldest message are separate signals for [Autoscaling](../autoscaling/).

## Example

This TypeScript worker reads from three queues using weighted selection with a strict override: if the high queue has waited longer than its target, the worker serves it next regardless of weights. The queue client is a thin interface, so the same logic works with any broker that offers receive, complete, and abandon operations.

```typescript
type Priority = "high" | "normal" | "low";

interface QueueMessage<T> {
  id: string;
  body: T;
  enqueuedAt: number; // epoch ms
}

interface QueueClient<T> {
  receive(): Promise<QueueMessage<T> | undefined>; // undefined when empty
  peekOldestEnqueuedAt(): Promise<number | undefined>;
  complete(message: QueueMessage<T>): Promise<void>;
  abandon(message: QueueMessage<T>): Promise<void>; // makes it visible again for retry
}

interface TierConfig<T> {
  priority: Priority;
  queue: QueueClient<T>;
  weight: number;      // share of attention when every tier has work
  maxWaitMs: number;   // latency target; exceeding it forces this tier next
}

export class PriorityWorker<T> {
  private credits = new Map<Priority, number>();

  constructor(
    private readonly tiers: TierConfig<T>[], // ordered from highest to lowest priority
    private readonly handle: (body: T, priority: Priority) => Promise<void>,
    private readonly now: () => number = Date.now,
  ) {
    for (const t of tiers) this.credits.set(t.priority, 0);
  }

  async runOnce(): Promise<boolean> {
    const order = await this.selectionOrder();
    for (const tier of order) {
      const message = await tier.queue.receive();
      if (!message) {
        this.credits.set(tier.priority, 0); // an empty tier forfeits its share this round
        continue;
      }
      this.credits.set(tier.priority, (this.credits.get(tier.priority) ?? 0) - 1);
      try {
        await this.handle(message.body, tier.priority);
        await tier.queue.complete(message);
      } catch (error) {
        await tier.queue.abandon(message);
        console.error(`failed ${tier.priority} message ${message.id}`, error);
      }
      return true;
    }
    return false; // nothing to do anywhere
  }

  private async selectionOrder(): Promise<TierConfig<T>[]> {
    // 1. Any tier past its latency target goes first, highest priority first.
    const now = this.now();
    const overdue: TierConfig<T>[] = [];
    for (const tier of this.tiers) {
      const oldest = await tier.queue.peekOldestEnqueuedAt();
      if (oldest !== undefined && now - oldest > tier.maxWaitMs) overdue.push(tier);
    }

    // 2. Otherwise, weighted round robin: refill credits when all are spent.
    if ([...this.credits.values()].every((c) => c <= 0)) {
      for (const t of this.tiers) this.credits.set(t.priority, t.weight);
    }
    const byCredit = [...this.tiers].sort(
      (a, b) => (this.credits.get(b.priority) ?? 0) - (this.credits.get(a.priority) ?? 0),
    );
    return [...overdue, ...byCredit.filter((t) => !overdue.includes(t))];
  }
}
```

Producers do not pick a tier themselves. A small routing function encodes the business rules in one place:

```typescript
interface LabelRequest {
  orderId: string;
  source: "checkout" | "warehouse-reprint" | "subscription-batch";
  carrier: string;
}

function priorityFor(request: LabelRequest): Priority {
  switch (request.source) {
    case "warehouse-reprint": return "high";   // parcel is physically waiting
    case "checkout": return "normal";          // customer is waiting, seconds matter
    case "subscription-batch": return "low";   // due tomorrow
  }
}

declare const queues: Record<Priority, QueueClient<LabelRequest> & { send(body: LabelRequest): Promise<void> }>;
declare function generateLabel(request: LabelRequest): Promise<void>;

export async function requestLabel(request: LabelRequest): Promise<void> {
  await queues[priorityFor(request)].send(request);
}

const worker = new PriorityWorker<LabelRequest>(
  [
    { priority: "high", queue: queues.high, weight: 6, maxWaitMs: 30_000 },
    { priority: "normal", queue: queues.normal, weight: 3, maxWaitMs: 60_000 },
    { priority: "low", queue: queues.low, weight: 1, maxWaitMs: 8 * 60 * 60_000 },
  ],
  (request) => generateLabel(request),
);

export async function runWorker(signal: AbortSignal): Promise<void> {
  while (!signal.aborted) {
    const didWork = await worker.runOnce();
    if (!didWork) await new Promise((resolve) => setTimeout(resolve, 500));
  }
}
```

With weights of 6, 3, and 1, a worker that sees all three queues busy spends roughly 60, 30, and 10 percent of its time on each, so the batch still progresses overnight. The per-tier `maxWaitMs` adds a hard guarantee: if reprints start backing up past 30 seconds, they go first no matter what the weights say. Note that the low tier's eight-hour target still ensures it is never starved indefinitely.

## When to use

- Different requests have genuinely different urgency, and you can state it as a business rule (customer waiting, contractual deadline, paid tier, operational emergency).
- Large bursts of low-urgency work share infrastructure with latency-sensitive work.
- You offer service tiers with different response time commitments and want one platform to serve them all.
- Provisioning enough capacity to serve every request at top speed during peaks is too expensive.

## When to not use

- All work has the same urgency. A plain FIFO queue with [Competing Consumers](../competing-consumers/) is simpler and fairer.
- Messages for the same entity must be processed in order. Priorities reorder messages by design; use [Sequential Convoy](../sequential-convoy/) and keep related messages in one priority.
- The real problem is that total demand exceeds total capacity. Priorities only decide who waits; you still need [Autoscaling](../autoscaling/), [Throttling](../throttling/), or [Load Shedding](../load-shedding/).
- The priority is chosen by untrusted callers without limits. Everyone will mark their requests urgent.
- The work is synchronous and the caller is waiting on the connection. Request admission and [Rate Limiting](../rate-limiting/) are better tools there than a queue.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Urgent work meets its latency target during bursts | Low-priority work can starve without aging or weights |
| Capacity can be sized for urgent load instead of total peak load | More queues, more consumers, and more configuration to run |
| Supports tiered service levels on shared infrastructure | Breaks global ordering; related messages may be processed out of order |
| Makes business priorities explicit and auditable | Native broker priorities are often approximate under concurrency |
| Separate queues give independent metrics and scaling signals | Priority inflation erodes the scheme unless producers are governed |

The central tension is between responsiveness for urgent work and fairness for everything else. Strict priority gives the best latency to the top tier but can starve the bottom tier forever during a sustained surge. Weighted or aging policies protect the bottom tier but let some low-priority work run while urgent work waits. Resolve it by stating a latency target for each tier, including the lowest, choosing weights that meet all targets at expected load, and monitoring the age of the oldest message in every queue, not only queue depth.

## Implementation notes

- **Keep the number of levels small.** Two or three tiers are easy to reason about. Ten levels give a false sense of precision and make capacity planning hard.
- **Assign priority on the trusted side.** Derive priority from the request's source, customer tier, or deadline in a router you control, and validate any caller-supplied priority.
- **Watch long-running low-priority jobs.** A shared worker that just started a 20-minute low-priority job cannot preempt it. Keep jobs short, split big ones, or reserve dedicated workers for the high tier.
- **Know your broker.** RabbitMQ supports per-queue priorities when the queue is declared with a maximum priority. JMS defines message priority levels 0 to 9, which brokers honor on a best-effort basis. Amazon SQS and Azure Service Bus queues have no message priority, so the multi-queue approach (or Service Bus topics with filtered subscriptions per priority) is the usual answer.
- **Retries keep their priority.** A failed high-priority message that goes back on the low queue will miss its target. Dead-lettered messages need a priority-aware path as well (see [Dead Letter Channel](../dead-letter-channel/)).
- **Scale tiers independently.** Use per-queue depth and message age as autoscaling inputs; the high tier usually needs to scale earlier.
- **Test with a synthetic burst.** Load the low queue with a large batch, trickle high-priority messages, and assert that high-priority latency stays within target while the batch still finishes.

## Known uses

- RabbitMQ priority queues, enabled through the `x-max-priority` queue argument.
- The Java Message Service (JMS) API, whose messages carry a priority from 0 to 9 that brokers such as Apache ActiveMQ use for ordering.
- Sidekiq, the Ruby job processor, which supports strictly ordered and weighted queue lists.
- Operating system process schedulers, which have used priority classes and aging for decades; the cloud pattern applies the same ideas to message processing.

## Related patterns

- [Queue-Based Load Leveling](../queue-based-load-leveling/): smooths bursts with a buffer; Priority Queue adds an opinion about which buffered work goes first.
- [Competing Consumers](../competing-consumers/): scales consumption of one queue; each priority tier is usually served by competing consumers.
- [Throttling](../throttling/): limits how much work a tenant or caller may submit; priorities decide the order of what has been accepted.
- [Load Shedding](../load-shedding/): drops work when overloaded, usually starting with the lowest priority.
- [Content-Based Router](../content-based-router/): routes each message to the queue for its priority.
- [Autoscaling](../autoscaling/): adds consumers when a tier falls behind its latency target.
- [Sequential Convoy](../sequential-convoy/): preserves order within a group; it conflicts with priority reordering unless a group stays in one tier.

## References and further reading

- Microsoft, "Priority Queue pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/priority-queue>
- Microsoft, "Queue-Based Load Leveling pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.enterpriseintegrationpatterns.com/>
- Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, and Clifford Stein, *Introduction to Algorithms*, 4th edition, MIT Press, 2022. Chapter 6 covers heaps and priority queues.
- David Yanacek, "Avoiding insurmountable queue backlogs", Amazon Builders' Library. <https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/>
- RabbitMQ documentation, "Priority Support in Queues". <https://www.rabbitmq.com/docs/priority>
- Wikipedia, "Priority queue". <https://en.wikipedia.org/wiki/Priority_queue>
- Wikipedia, "Aging (scheduling)". <https://en.wikipedia.org/wiki/Aging_(scheduling)>
