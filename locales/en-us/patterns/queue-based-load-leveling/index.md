---
title: Queue-Based Load Leveling
slug: queue-based-load-leveling
category: resilience
kind: pattern
summary: Put a durable queue between the producers of work and the service that does it, so bursts pile up in the queue and the service drains them at a steady rate it can sustain.
aliases:
  - Load Leveling
  - Queue Buffering
tags:
  - messaging
  - scalability
  - availability
  - cloud
related:
  - competing-consumers
  - throttling
  - backpressure
  - load-shedding
  - priority-queue
  - asynchronous-request-reply
  - dead-letter-channel
  - idempotent-receiver
---

# Queue-Based Load Leveling

## Summary

Queue-based load leveling places a durable queue between the code that creates work and the service that performs it. Producers enqueue tasks as fast as they arrive; the service pulls them off at the rate it can handle. Traffic spikes turn into a temporarily longer queue instead of an overloaded, failing service.

## Also known as

Load leveling, queue buffering. In the Microsoft Azure Architecture Center catalog the pattern is named "Queue-Based Load Leveling".

## Intent

Decouple the rate at which work arrives from the rate at which it is processed, so that a service sized for average load survives peak load without failing or dropping requests.

## Problem

An online store reserves stock in a legacy enterprise resource planning (ERP) system each time a customer places an order. The ERP's API handles about 40 reservations per second before its response times climb and it starts returning errors. On a normal day the store sends 10 per second. During a flash sale it sends 400 per second for twenty minutes.

When the checkout service calls the ERP synchronously, the flash sale goes badly. The ERP slows down, checkout requests wait on it, checkout's own connection pool fills, customers see timeouts, and many of them click "Place order" again, adding load. The ERP falls over completely, and orders that did reach it are now in an unknown state. Buying an ERP large enough for 400 per second would cost far more than twenty minutes a month justify, and the ERP vendor may not offer it at all.

The orders themselves do not need to be reserved in the same second they are placed. They need to be accepted reliably, and reserved soon. That gap between "accept" and "do" is what this pattern exploits.

## Context and forces

- **Demand is bursty, capacity is not.** Downstream services often have hard limits: licensed throughput, connection caps, third-party quotas, a single-threaded legacy system.
- **Over-provisioning for peak is expensive.** Capacity sized for the worst five minutes sits idle the rest of the month, and some systems cannot scale at all.
- **Synchronous coupling spreads overload.** When the caller waits, the callee's slowness becomes the caller's slowness, and then the caller's caller's.
- **Some work can be deferred.** Many tasks (reservations, emails, reports, thumbnails) are acceptable seconds or minutes later, as long as they are not lost.
- **Queues hide problems.** A queue that grows forever is an outage in slow motion; arrival rate must still fall below service rate on average.
- **Asynchrony changes the interface.** The caller no longer gets the result in its response and needs another way to learn the outcome.

## Solution

Introduce a [message queue](https://en.wikipedia.org/wiki/Message_queue) between the task producers and the service. Producers send a message describing each task and return immediately. A consumer reads messages at a controlled rate, typically bounded by a fixed concurrency or a request-per-second budget that matches the service's sustainable capacity, and calls the service. The queue absorbs the difference between arrival and processing rates.

The participants are:

- **Producer**: accepts work, validates it, writes a message to the queue, and acknowledges receipt to its own caller (often with HTTP `202 Accepted` and a status location).
- **Queue**: durable storage that holds messages until a consumer acknowledges them. It provides at-least-once delivery, a visibility timeout so a crashed consumer's message is redelivered, and a dead-letter destination for messages that keep failing.
- **Consumer**: pulls messages, calls the service, and acknowledges success. Its concurrency is the leveling knob.
- **Service**: the constrained resource being protected.
- **Status store** (optional): records task outcomes so producers' callers can poll for results, as in [Asynchronous Request-Reply](../asynchronous-request-reply/).

How this differs from its neighbors matters, because they are often combined:

- [Competing Consumers](../competing-consumers/) adds consumers to drain a queue *faster*. Load leveling caps consumption to drain it *no faster than the service can bear*. The same queue can do both, with an autoscaler bounded by the service's limit.
- [Throttling](../throttling/) and [Rate Limiting](../rate-limiting/) reject or delay excess requests at the front door. Load leveling accepts them and defers the work.
- [Backpressure](../backpressure/) slows the producer down. Load leveling deliberately does not, up to the queue's limits.
- [Load Shedding](../load-shedding/) drops work under overload. Load leveling stores it, and sheds only when the backlog itself gets too large.

## Structure

```mermaid
flowchart LR
    C1[Checkout instance 1] -->|enqueue| Q[(Reservation queue)]
    C2[Checkout instance 2] -->|enqueue| Q
    C3[Checkout instance 3] -->|enqueue| Q
    Q -->|"at most 4 in flight"| W[Reservation consumer]
    W -->|"~40 req/s"| E[ERP system]
    Q -.->|after 5 failed receives| D[(Dead-letter queue)]
    W -->|outcome| S[(Status store)]
```

Checkout instances enqueue one message per order, at whatever rate customers produce them. The consumer keeps a fixed number of reservations in flight, which caps load on the ERP. During the flash sale the queue grows; afterward the consumer works through it. Messages that fail repeatedly move to a [Dead Letter Channel](../dead-letter-channel/) for inspection instead of blocking the line.

## Example

The application code depends on a small queue interface. Managed queue services (Amazon SQS, Azure Queue Storage, Azure Service Bus, Google Cloud Pub/Sub) and brokers (RabbitMQ) all provide the operations it needs: send, receive with a visibility timeout, acknowledge, and delayed redelivery. The redelivery limit and dead-letter queue are configured on the queue itself.

```typescript
export interface QueueMessage<T> {
  id: string;
  body: T;
  sentAt: number;       // epoch ms, set by the queue
  receiveCount: number; // 1 on first delivery
}

export interface WorkQueue<T> {
  send(body: T): Promise<void>;
  receive(waitMs: number): Promise<QueueMessage<T> | undefined>;
  ack(message: QueueMessage<T>): Promise<void>;
  retryLater(message: QueueMessage<T>, delayMs: number): Promise<void>;
  approximateDepth(): Promise<number>;
}

export interface ReserveStock {
  orderId: string;
  lines: { sku: string; quantity: number }[];
}

type ReservationStatus = "pending" | "reserved" | "rejected" | "expired";

export interface StatusStore {
  set(orderId: string, status: ReservationStatus): Promise<void>;
}
```

The producer side validates, records a pending status, and enqueues. It refuses new work only when the backlog is so deep that it could not be drained in a reasonable time, which is a deliberate, explicit form of [Load Shedding](../load-shedding/) at the edge of the queue.

```typescript
type SubmitResult =
  | { accepted: true; statusUrl: string }
  | { accepted: false; retryAfterSeconds: number };

export class ReservationIntake {
  constructor(
    private readonly queue: WorkQueue<ReserveStock>,
    private readonly statuses: StatusStore,
    private readonly maxBacklog: number,
  ) {}

  async submit(command: ReserveStock): Promise<SubmitResult> {
    if (command.lines.length === 0) throw new Error("order has no lines");
    if ((await this.queue.approximateDepth()) >= this.maxBacklog) {
      return { accepted: false, retryAfterSeconds: 30 };
    }
    await this.statuses.set(command.orderId, "pending");
    await this.queue.send(command);
    return { accepted: true, statusUrl: `/orders/${command.orderId}/reservation` };
  }
}
```

The consumer runs a fixed number of loops. That number, not the arrival rate, determines how hard the ERP is hit. Messages older than the business deadline are expired rather than processed, so that a huge backlog does not cause stale reservations hours later.

```typescript
export class TransientError extends Error {}

export interface LevelingConsumerOptions {
  concurrency: number; // the leveling knob: matches what the service sustains
  maxAgeMs: number;    // work older than this is no longer useful
  pollWaitMs: number;
}

export class LevelingConsumer<T> {
  constructor(
    private readonly queue: WorkQueue<T>,
    private readonly handle: (body: T) => Promise<void>,
    private readonly onExpired: (body: T) => Promise<void>,
    private readonly options: LevelingConsumerOptions,
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    const loops = Array.from({ length: this.options.concurrency }, () => this.loop(signal));
    await Promise.all(loops);
  }

  private async loop(signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const message = await this.queue.receive(this.options.pollWaitMs);
      if (!message) continue;

      if (Date.now() - message.sentAt > this.options.maxAgeMs) {
        await this.onExpired(message.body);
        await this.queue.ack(message);
        continue;
      }

      try {
        await this.handle(message.body);
        await this.queue.ack(message);
      } catch (error) {
        if (error instanceof TransientError) {
          const delayMs = Math.min(1_000 * 2 ** message.receiveCount, 60_000);
          await this.queue.retryLater(message, delayMs);
        }
        // Other errors: do not ack. The visibility timeout redelivers the message,
        // and the queue moves it to the dead-letter queue after maxReceiveCount.
        console.error(`reservation ${message.id} failed (attempt ${message.receiveCount})`, error);
      }
    }
  }
}
```

Wiring it together: checkout calls the intake, and a separate deployment runs the consumer with a concurrency that keeps the ERP at about its sustainable rate. Because messages can be delivered more than once, the ERP call uses the order ID as an idempotency key.

```typescript
interface ErpClient {
  reserve(orderId: string, lines: ReserveStock["lines"], idempotencyKey: string): Promise<"ok" | "insufficient-stock">;
}
declare const reservationQueue: WorkQueue<ReserveStock>;
declare const statusStore: StatusStore;
declare const erp: ErpClient;

// In the checkout service:
const intake = new ReservationIntake(reservationQueue, statusStore, 600_000);

export async function placeOrder(orderId: string, lines: ReserveStock["lines"]) {
  return intake.submit({ orderId, lines });
}

// In the reservation worker deployment:
const consumer = new LevelingConsumer<ReserveStock>(
  reservationQueue,
  async ({ orderId, lines }) => {
    const result = await erp.reserve(orderId, lines, orderId);
    await statusStore.set(orderId, result === "ok" ? "reserved" : "rejected");
  },
  async ({ orderId }) => statusStore.set(orderId, "expired"),
  { concurrency: 4, maxAgeMs: 6 * 60 * 60 * 1_000, pollWaitMs: 20_000 },
);

const shutdown = new AbortController();
process.once("SIGTERM", () => shutdown.abort());
await consumer.run(shutdown.signal);
```

With each ERP call taking about 100 milliseconds, four loops keep roughly 40 requests per second flowing. The flash sale's 480,000 orders arrive in twenty minutes and are drained in a little over three hours, with the ERP at a steady, healthy load the whole time. The backlog peaks around 430,000 messages, under the intake limit of 600,000, and no order gets near the six-hour expiry. If that delay is unacceptable to the business, the pattern has told you something valuable: you need more ERP capacity, not a cleverer integration.

## When to use

- A downstream service has a hard or expensive capacity limit, and incoming load is bursty.
- The work can be completed asynchronously: the caller needs to know it was accepted, not that it finished.
- Losing a task is unacceptable, so dropping excess load is not an option.
- You want to size a service for average load and absorb peaks cheaply in storage.
- Producers and the service evolve, deploy, or fail independently, and you want one to keep working while the other is down for a while.

## When to not use

- The caller needs the result synchronously and quickly, such as a price quote or an authorization decision. A queue adds latency and complexity without helping.
- Arrival rate exceeds service rate on average, not just at peaks. The queue will grow without bound; you need more capacity, [Throttling](../throttling/), or [Load Shedding](../load-shedding/).
- Work loses its value quickly (live location updates, real-time bids). Draining a backlog of stale tasks is wasted effort; drop or coalesce instead.
- Strict global ordering across all tasks is required and the consumer must therefore be single-threaded. Leveling still works, but be honest that throughput is capped at one.
- The system is small and the load is flat. A direct call with a [Timeout](../timeout/) and [Retry](../retry/) is simpler.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Protects constrained services from bursts and keeps their load steady | Adds latency: tasks wait in line during peaks |
| Size capacity for average load rather than peak | Changes the interface to asynchronous; callers need status polling or notifications |
| Producers stay responsive and available while the service is slow or down | Requires idempotent processing because delivery is at least once |
| Durable queue means accepted work is not lost | Another component to operate, monitor, and pay for |
| Decouples deployment and failure of producers and consumers | A growing backlog can hide an outage until results are hours late |

The central tension is between absorbing load and hiding overload. A queue makes a service look healthy from the outside even when it is falling hopelessly behind. [Little's law](https://en.wikipedia.org/wiki/Little%27s_law) gives the honest view: average wait equals backlog divided by throughput. Monitor the age of the oldest message, not just queue depth, and decide in advance how old work may get before you expire it or stop accepting more. A queue is a buffer for peaks, not a substitute for capacity.

## Implementation notes

- **Alert on message age.** Depth tells you how much work is waiting; the oldest message's age tells you how late you are. Page on age.
- **Design for at-least-once delivery.** Consumers will see duplicates after crashes and visibility timeouts. Use an [Idempotent Receiver](../idempotent-receiver/) or idempotency keys on downstream calls.
- **Configure a dead-letter queue.** Without one, a poison message is retried forever and wastes a share of your carefully limited capacity. Route it to a [Dead Letter Channel](../dead-letter-channel/) after a few attempts.
- **Bound the backlog and expire stale work.** Amazon's Builders' Library article on queue backlogs describes how a backlog that takes hours to drain turns a short outage into a long one. A time-to-live per message, and a maximum backlog at intake, keep recovery bounded.
- **Choose a leveling mechanism.** Fixed concurrency adapts automatically to the service's latency. A token-bucket rate limit gives a precise request rate. Many teams use both: concurrency as the primary limit and a rate cap as a guard.
- **Autoscale consumers within limits.** Scaling consumers on queue depth is good, as long as the maximum matches the downstream limit. Otherwise you have rebuilt the original overload with extra steps.
- **Use priorities when not all work is equal.** If some tasks must jump the line, use a [Priority Queue](../priority-queue/) or separate queues per class.
- **Visibility timeout longer than processing time.** If it is too short, a slow but healthy consumer's message is redelivered to another consumer while still in progress.

## Known uses

- Amazon SQS in front of AWS Lambda functions or worker fleets, with the event source's maximum concurrency setting acting as the leveling knob.
- Azure Queue Storage and Azure Service Bus queues in front of Azure Functions or worker roles, as described in the Azure Architecture Center pattern.
- RabbitMQ work queues with a consumer prefetch limit, which caps how many unacknowledged messages each consumer holds.
- Background job systems such as Sidekiq, Celery, and BullMQ, which persist jobs and run them through fixed-size worker pools.
- Payment and order pipelines generally, where order acceptance is decoupled from fulfillment steps that call slower partner systems.

## Related patterns

- [Competing Consumers](../competing-consumers/): multiple consumers on one queue to increase throughput; pair it with leveling by capping consumer count.
- [Throttling](../throttling/): controls how much a consumer or tenant may use; leveling defers work rather than refusing it.
- [Backpressure](../backpressure/): pushes the slowdown upstream; the alternative when work cannot be deferred indefinitely.
- [Load Shedding](../load-shedding/): what to do when the backlog itself grows too large.
- [Priority Queue](../priority-queue/): lets urgent tasks bypass a long backlog.
- [Asynchronous Request-Reply](../asynchronous-request-reply/): how callers learn the outcome of queued work.
- [Dead Letter Channel](../dead-letter-channel/): where messages go when processing keeps failing.
- [Idempotent Receiver](../idempotent-receiver/): makes at-least-once delivery safe.

## References and further reading

- Microsoft, "Queue-Based Load Leveling pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Microsoft, "Competing Consumers pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/competing-consumers>
- Microsoft, "Priority Queue pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/priority-queue>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.enterpriseintegrationpatterns.com/>
- David Yanacek, "Avoiding insurmountable queue backlogs", Amazon Builders' Library. <https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 21, "Handling Overload". <https://sre.google/sre-book/handling-overload/>
- Amazon Web Services, "Using Lambda with Amazon SQS", AWS Lambda Developer Guide. <https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapter 11, "Stream Processing". <https://dataintensive.net/>
