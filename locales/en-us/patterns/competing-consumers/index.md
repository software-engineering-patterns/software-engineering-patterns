---
title: Competing Consumers
slug: competing-consumers
category: enterprise-integration
kind: pattern
summary: Run several consumers on the same point-to-point channel so they share the work, with each message processed by only one of them.
aliases:
  - Worker Pool
  - Work Queue
  - Consumer Group
tags:
  - messaging
  - scalability
  - queues
  - integration
  - eip
related:
  - point-to-point-channel
  - polling-consumer
  - event-driven-consumer
  - message-dispatcher
  - queue-based-load-leveling
  - idempotent-receiver
  - sequential-convoy
  - priority-queue
---

# Competing Consumers

## Summary

Competing consumers are several independent receivers attached to one [Point-to-Point Channel](../point-to-point-channel/). The channel hands each message to exactly one of them, so adding consumers adds throughput, and losing one only slows the system down. It is the standard way to scale message processing horizontally and to keep processing going when individual workers fail.

## Also known as

Worker Pool, Work Queue. In Apache Kafka the equivalent is a consumer group; in NATS it is a queue group.

## Intent

Process messages from one channel concurrently by multiple consumers, so that throughput scales with the number of consumers and the failure of any one consumer does not stop processing.

## Problem

An accounting platform generates PDF invoices at month end. On the last business day, customers trigger about 400,000 invoice renders in a few hours. Each render loads the account's line items, lays out the document, and uploads the PDF to object storage, taking between one and five seconds.

One worker process on one machine handles roughly 1,500 invoices an hour. At that rate, month end would take more than ten days. Making the single worker multithreaded helps until the machine runs out of CPU and memory, and then the problem is back, with the added risk that if that one machine dies, invoicing stops entirely.

The team needs to throw more machines at the work during the peak and fewer during the quiet weeks, without the producers knowing or caring how many workers exist, and without any invoice being rendered twice or skipped.

## Context and forces

- **Load varies.** Peaks may be 50 times the baseline, and paying for peak capacity all month is wasteful.
- **Producers should not know about consumers.** The billing service should send "render invoice 2024-11-00042" without choosing which worker does it.
- **Each job must be done once.** Two workers rendering and emailing the same invoice is a visible bug.
- **Workers fail.** Machines restart, deployments roll, containers get evicted; work in progress must not be lost.
- **Some work must stay in order.** Updates to the same account may need to be applied in sequence, which parallelism threatens.
- **Downstream systems have limits.** Fifty workers can overwhelm a database that was comfortable with five.

## Solution

Create multiple consumers on a single point-to-point channel and let the messaging system decide which consumer receives each message. Hohpe and Woolf summarize it as: "Create multiple Competing Consumers on a single channel so that the consumers can process multiple messages concurrently."

The channel does the coordination. A consumer that takes a message holds it under a lock or lease (called visibility timeout, peek-lock, or unacknowledged delivery depending on the broker). If the consumer acknowledges, the message is removed. If the consumer crashes or the lease expires, the message becomes available to another consumer. Consumers never talk to each other; they compete only through the channel.

Two notes keep the idea honest. First, it only works on point-to-point semantics: attach several consumers to a [Publish-Subscribe Channel](../publish-subscribe-channel/) and each gets its own copy, which multiplies work instead of dividing it. Second, the guarantee is at-least-once, not exactly-once: a consumer can finish the work and crash before acknowledging, and another consumer will do it again.

The participants are:

- **Producer**: sends messages to the channel, unaware of how many consumers exist.
- **Channel**: a queue (or a partitioned log) that assigns each message to one consumer and redelivers on failure.
- **Consumers**: identical, stateless workers, each a [Polling Consumer](../polling-consumer/) or an [Event-Driven Consumer](../event-driven-consumer/).
- **Scaler** (optional): adjusts the number of consumers based on queue depth or message age.

## Structure

```mermaid
flowchart LR
    P1[Billing service] --> Q[(invoice-render queue)]
    P2[Admin re-send tool] --> Q
    Q -->|message 1| W1[Worker A]
    Q -->|message 2| W2[Worker B]
    Q -->|message 3| W3[Worker C]
    S[Autoscaler] -. reads queue depth .-> Q
    S -. adds or removes .-> W3
```

Producers write to one queue. Each message goes to whichever worker asks first or has free capacity. The autoscaler watches the backlog and changes the number of workers. Nothing about the producers changes when workers come and go.

## Example

The worker below renders invoices. It is written against a small queue interface, so the same code runs on Amazon SQS, Azure Service Bus, or RabbitMQ through a thin adapter. Run as many copies as you like; the queue makes them compete, which is a form of [load balancing](https://en.wikipedia.org/wiki/Load_balancing_(computing)) that needs no load balancer.

```typescript
interface LeasedMessage<T> {
  id: string;
  body: T;
  deliveryCount: number;
  complete(): Promise<void>; // delete from the queue
  abandon(): Promise<void>; // make visible to other consumers again
  deadLetter(reason: string): Promise<void>;
}

interface WorkQueue<T> {
  receive(max: number, waitSeconds: number): Promise<LeasedMessage<T>[]>;
}

interface RenderInvoice {
  invoiceId: string;
  accountId: string;
  period: string; // for example "2024-11"
}

interface ProcessedStore {
  has(key: string): Promise<boolean>;
  mark(key: string, ttlSeconds: number): Promise<void>;
}

const MAX_DELIVERIES = 5;

export class InvoiceRenderWorker {
  private running = true;

  constructor(
    private readonly workerId: string,
    private readonly queue: WorkQueue<RenderInvoice>,
    private readonly processed: ProcessedStore,
    private readonly render: (job: RenderInvoice) => Promise<void>,
    private readonly concurrency = 4,
  ) {}

  async run(): Promise<void> {
    while (this.running) {
      const batch = await this.queue.receive(this.concurrency, 20);
      await Promise.all(batch.map((m) => this.process(m)));
    }
  }

  stop(): void {
    this.running = false;
  }

  private async process(message: LeasedMessage<RenderInvoice>): Promise<void> {
    if (message.deliveryCount > MAX_DELIVERIES) {
      await message.deadLetter("too many failed attempts");
      return;
    }

    // Another worker may already have finished this invoice before crashing.
    const key = `invoice-render:${message.body.invoiceId}`;
    if (await this.processed.has(key)) {
      await message.complete();
      return;
    }

    try {
      await this.render(message.body); // overwrites the same PDF path, so a rare re-render is harmless
      await this.processed.mark(key, 7 * 24 * 3600);
      await message.complete();
      console.log(`${this.workerId} rendered ${message.body.invoiceId}`);
    } catch (error) {
      await message.abandon();
      console.error(`${this.workerId} failed ${message.body.invoiceId}`, error);
    }
  }
}

// How many workers should run? Aim to clear the backlog within a target time.
export function desiredWorkers(params: {
  backlog: number;
  perWorkerPerMinute: number;
  targetMinutes: number;
  min: number;
  max: number;
}): number {
  const needed = Math.ceil(params.backlog / (params.perWorkerPerMinute * params.targetMinutes));
  return Math.min(params.max, Math.max(params.min, needed));
}

// Usage: each container starts one worker.
declare const queue: WorkQueue<RenderInvoice>;
declare const processed: ProcessedStore;
declare function renderAndUpload(job: RenderInvoice): Promise<void>;

const worker = new InvoiceRenderWorker(
  process.env.HOSTNAME ?? "worker-local",
  queue,
  processed,
  renderAndUpload,
);
process.once("SIGTERM", () => worker.stop());
await worker.run();

// 400,000 invoices, 100 per worker per minute, finish within 2 hours, at most 60 workers.
console.log(desiredWorkers({ backlog: 400_000, perWorkerPerMinute: 100, targetMinutes: 120, min: 2, max: 60 }));
// 34
```

The worker contains no coordination code at all. It never asks which other workers exist, and it does not need to. The queue's lease guarantees that only one worker holds a message at a time, and the processed-key store turns most duplicate deliveries into no-ops. The key is written only after the render succeeds, so a crash mid-render leads to a retry rather than a silently skipped invoice; the remaining window (a crash between upload and marking) costs one harmless re-render, because the upload overwrites the same object. The `desiredWorkers` function is the logic an autoscaler such as KEDA (Kubernetes Event-driven Autoscaling) or a cloud autoscaling rule applies: scale on backlog, cap the maximum to protect downstream systems.

## When to use

- One consumer cannot keep up with the arrival rate, and the work for each message is independent of the others.
- Load is bursty and you want to add and remove capacity without touching producers.
- You need availability: if a worker dies, others should carry on and pick up its unfinished messages.
- Messages are commands or jobs (render, resize, send, import) that should happen once, not notifications every listener needs.
- You want to combine with [Queue-Based Load Leveling](../queue-based-load-leveling/), letting the queue absorb a spike while a bounded pool of consumers drains it.

## When to not use

- Messages must be processed in strict global order. Parallel consumers reorder work; use a single consumer, or partition by key and see [Sequential Convoy](../sequential-convoy/).
- Every consumer needs every message, as with cache invalidation or audit feeds. That is a [Publish-Subscribe Channel](../publish-subscribe-channel/).
- The bottleneck is a shared downstream resource (one database, one rate-limited API). More consumers only increase contention; fix the bottleneck or [throttle](../throttling/).
- Work for different message types needs to be coordinated within one process with shared resources, such as a single connection or a cache. A [Message Dispatcher](../message-dispatcher/) inside one consumer may fit better.
- Handlers cannot be made idempotent and duplicates are unacceptable. At-least-once delivery will eventually produce a duplicate.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Throughput scales horizontally by adding consumers | Message ordering is lost across consumers |
| Failure of one consumer does not stop processing | Duplicate processing is possible; handlers must be idempotent |
| Producers are unaware of consumer count | Downstream systems can be overwhelmed by many consumers |
| Natural fit for autoscaling on queue depth | Poison messages can repeatedly crash workers without dead-lettering |
| No coordination code in consumers | Harder to reason about which consumer did what; tracing and correlation IDs become necessary |

The central tension is between parallelism and order. Every consumer you add increases throughput and resilience, and also increases the chance that two related messages are processed simultaneously or out of sequence. Most systems resolve this by keeping parallelism between independent keys and serializing within a key: Kafka partitions by message key, Azure Service Bus offers sessions, Amazon SQS FIFO queues offer message groups. You trade a little peak parallelism for per-key order, which is usually the order that matters.

## Implementation notes

- **Make consumers idempotent.** Use the [Idempotent Receiver](../idempotent-receiver/) pattern: a processed-message store, a natural idempotency key, or an upsert, so redelivery is harmless.
- **Tune the lease.** The visibility or lock timeout must exceed the processing time, or a slow worker's message is handed to a second worker while the first is still busy. Renew the lock for long jobs.
- **Limit prefetch.** If each consumer prefetches 1,000 messages, one consumer can hoard the queue while others sit idle. Keep prefetch close to the consumer's concurrency.
- **Dead-letter poison messages.** Track delivery count and move repeated failures to a [Dead Letter Channel](../dead-letter-channel/) so one bad message cannot cycle through every worker.
- **Know your broker's model.** In Kafka, each partition is assigned to one consumer in a group, so a topic with 12 partitions supports at most 12 active consumers in that group; extra consumers sit idle. Classic queues (RabbitMQ, SQS, Service Bus) have no such cap.
- **Scale on the right signal.** Queue depth works for uniform jobs; the age of the oldest message works better when job sizes vary. Set a maximum that downstream systems can tolerate.
- **Prioritize with separate queues.** Competing consumers serve messages roughly in arrival order. For urgent work, use a [Priority Queue](../priority-queue/) setup with dedicated consumers.
- **Test with chaos.** Kill workers mid-message in tests and verify that every message is processed at least once and that duplicates have no visible effect.

## Known uses

- Amazon SQS, Azure Service Bus queues, and RabbitMQ queues all deliver each message to one of many consumers; the RabbitMQ "Work Queues" tutorial teaches exactly this setup.
- Apache Kafka consumer groups divide a topic's partitions among group members.
- NATS queue groups distribute each message to one member of the group.
- Background job systems such as Celery (Python) and Sidekiq (Ruby) run pools of workers that compete for jobs from a broker or Redis.
- KEDA scales Kubernetes deployments of consumers based on queue length for many brokers.

## Related patterns

- [Point-to-Point Channel](../point-to-point-channel/): the channel semantics that make competition possible.
- [Polling Consumer](../polling-consumer/) and [Event-Driven Consumer](../event-driven-consumer/): the two ways each competing consumer can receive.
- [Message Dispatcher](../message-dispatcher/): distributes messages to performers inside one consumer, rather than having separate consumers compete on the channel.
- [Queue-Based Load Leveling](../queue-based-load-leveling/): the queue absorbs spikes; competing consumers drain it.
- [Idempotent Receiver](../idempotent-receiver/): the companion that makes duplicate deliveries safe.
- [Sequential Convoy](../sequential-convoy/): restores per-group ordering among competing consumers.
- [Priority Queue](../priority-queue/): gives urgent messages their own consumers.
- [Selective Consumer](../selective-consumer/): competing consumers that also filter which messages they accept.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 10, "Messaging Endpoints".
- Gregor Hohpe and Bobby Woolf, "Competing Consumers", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CompetingConsumers.html>
- Microsoft, "Competing Consumers pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/competing-consumers>
- Microsoft, "Queue-Based Load Leveling pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- RabbitMQ, "Work Queues" tutorial (JavaScript). <https://www.rabbitmq.com/tutorials/tutorial-two-javascript>
- Apache Kafka documentation, "Introduction: Main Concepts and Terminology". <https://kafka.apache.org/documentation/#intro_concepts_and_terms>
- NATS documentation, "Queue Groups". <https://docs.nats.io/nats-concepts/core-nats/queue>
- Amazon Web Services, "Amazon SQS visibility timeout", Amazon SQS Developer Guide. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. Chapter 11 covers load balancing versus fan-out among consumers.
- Wikipedia, "Producer-consumer problem". <https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem>
