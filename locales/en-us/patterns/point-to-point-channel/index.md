---
title: Point-to-Point Channel
slug: point-to-point-channel
category: enterprise-integration
kind: pattern
summary: A channel that delivers each message to exactly one receiver, even when several receivers are listening.
aliases:
  - Queue
  - Message Queue
tags:
  - messaging
  - queues
  - integration
  - eip
related:
  - message-channel
  - publish-subscribe-channel
  - competing-consumers
  - command-message
  - queue-based-load-leveling
  - idempotent-receiver
  - dead-letter-channel
  - polling-consumer
---

# Point-to-Point Channel

## Summary

A point-to-point channel guarantees that each message it carries is consumed by exactly one receiver. Many receivers may listen on the channel, but when one of them takes a message, no other receiver gets it. This is the semantics of a work queue, and it is the right channel for commands and jobs that must be done once, not once per listener.

## Also known as

Queue, message queue. In Jakarta Messaging (formerly JMS) it is a `Queue` as opposed to a `Topic`; in Azure Service Bus and Amazon SQS it is simply a queue.

## Intent

Ensure that exactly one receiver consumes any given message, so that the work the message describes is performed once.

## Problem

An online store sends payment capture requests to a payment service. When an order ships, the fulfillment service publishes "capture $84.20 for order 7781". To handle Black Friday traffic, the payment team runs six instances of their capture worker.

The first design used the broker's broadcast feature, because it was what the team already had for order events. Every instance received every capture request. Each instance checked the database, saw the payment was not yet captured, and called the payment provider. Several customers were charged twice before anyone noticed, and the "fix" (a distributed lock around each capture) cut throughput to one instance's worth.

The work in a capture request must happen once. You want to add workers to go faster, not to do the same work more times. The channel itself should make the choice of who does the work, and it should make it exactly once per message.

## Context and forces

- **Some messages describe work, not news.** A command such as "capture this payment" or "generate this invoice" should run once. An event such as "order shipped" may interest many parties.
- **Throughput needs horizontal scale.** You want to add receivers to process more messages per second without coordination code.
- **Receivers fail.** A receiver can crash after taking a message and before finishing it. The message must not be lost.
- **Exactly-once processing is hard.** Brokers can usually promise at-least-once delivery, which means a message can occasionally arrive twice.
- **Ordering competes with parallelism.** Several receivers working in parallel will finish messages in a different order than they were sent.
- **Senders should not choose a specific worker.** Addressing a particular instance couples the sender to the receiver's deployment.

## Solution

Send the message on a point-to-point channel. The channel holds messages until a receiver takes them and hands each message to one receiver only. If several receivers are attached, they become [Competing Consumers](../competing-consumers/): the channel distributes messages among them, and each message is consumed once.

To survive receiver failures, brokers combine point-to-point delivery with acknowledgments. A receiver takes a message, which hides it from other receivers for a while (a lease, lock, or visibility timeout). If the receiver acknowledges before the lease expires, the message is removed. If it crashes or the lease expires, the message becomes available again for another receiver. After a configured number of failed attempts, the broker moves the message to a [Dead Letter Channel](../dead-letter-channel/).

The participants are:

- **Sender**: publishes the message to the channel. It does not know how many receivers exist or which will process the message.
- **Point-to-point channel**: a [message queue](https://en.wikipedia.org/wiki/Message_queue) that stores messages durably and delivers each to one receiver.
- **Receivers**: one or more consumers attached to the channel, usually identical instances of the same service.
- **Dead letter channel**: where messages go when they cannot be processed after repeated attempts.

Note what the channel does not promise. Exactly-one consumption from the channel's point of view is not the same as exactly-once processing: if a receiver finishes the work and crashes before acknowledging, the message is redelivered and the work happens again. Make receivers an [Idempotent Receiver](../idempotent-receiver/) so that a duplicate is harmless.

## Structure

```mermaid
flowchart LR
    F[Fulfillment service] -->|CapturePayment| Q[(payments.capture<br/>point-to-point)]
    Q -->|message 1| W1[Capture worker A]
    Q -->|message 2| W2[Capture worker B]
    Q -->|message 3| W3[Capture worker C]
    Q -.->|after max attempts| DLQ[(payments.capture.dlq)]
```

The fulfillment service sends each capture request once. The queue gives message 1 to worker A, message 2 to worker B, and message 3 to worker C. No message goes to two workers at the same time. If worker B crashes while holding message 2, the lease expires and the queue hands message 2 to another worker. A message that fails repeatedly is moved to the dead letter queue instead of blocking the others.

## Example

The receiver below is written against a small queue interface modeled on the receive, acknowledge, and lease-extension operations most brokers offer. It processes capture commands with a bounded number of concurrent messages and records processed command IDs so redeliveries are harmless.

```typescript
interface QueueMessage<T> {
  messageId: string;
  deliveryCount: number;
  body: T;
}

interface PointToPointQueue<T> {
  send(body: T, options?: { messageId?: string }): Promise<void>;
  receive(options: { maxMessages: number; waitSeconds: number; leaseSeconds: number }): Promise<QueueMessage<T>[]>;
  complete(message: QueueMessage<T>): Promise<void>;  // remove from the queue
  abandon(message: QueueMessage<T>): Promise<void>;   // make visible again now
}

interface CapturePayment {
  commandId: string;
  orderId: string;
  paymentIntentId: string;
  amountCents: number;
  currency: string;
}
```

The sender publishes a command and moves on. It sets the message ID to the command ID, which lets brokers with duplicate detection discard accidental resends:

```typescript
async function requestCapture(queue: PointToPointQueue<CapturePayment>, order: { id: string; paymentIntentId: string; totalCents: number }) {
  const command: CapturePayment = {
    commandId: "capture-" + order.id,
    orderId: order.id,
    paymentIntentId: order.paymentIntentId,
    amountCents: order.totalCents,
    currency: "USD",
  };
  await queue.send(command, { messageId: command.commandId });
}
```

Each worker instance runs the same loop. Running six copies of this process gives you six competing consumers with no other coordination:

```typescript
interface ProcessedCommands {
  has(commandId: string): Promise<boolean>;
  record(commandId: string): Promise<void>;
}

interface PaymentProvider {
  capture(paymentIntentId: string, amountCents: number, idempotencyKey: string): Promise<void>;
}

export async function runCaptureWorker(
  queue: PointToPointQueue<CapturePayment>,
  processed: ProcessedCommands,
  provider: PaymentProvider,
  signal: AbortSignal,
): Promise<void> {
  while (!signal.aborted) {
    const batch = await queue.receive({ maxMessages: 10, waitSeconds: 20, leaseSeconds: 60 });

    await Promise.all(
      batch.map(async (message) => {
        const { commandId, paymentIntentId, amountCents } = message.body;
        try {
          if (await processed.has(commandId)) {
            await queue.complete(message); // duplicate delivery: already done
            return;
          }
          // The idempotency key makes a repeated capture a no-op at the provider.
          await provider.capture(paymentIntentId, amountCents, commandId);
          await processed.record(commandId);
          await queue.complete(message);
        } catch (error) {
          console.error("capture failed", { commandId, attempt: message.deliveryCount, error });
          await queue.abandon(message); // broker dead-letters after max attempts
        }
      }),
    );
  }
}

declare const captureQueue: PointToPointQueue<CapturePayment>;
declare const processedCommands: ProcessedCommands;
declare const paymentProvider: PaymentProvider;

const shutdown = new AbortController();
process.once("SIGTERM", () => shutdown.abort());
await runCaptureWorker(captureQueue, processedCommands, paymentProvider, shutdown.signal);
```

Two layers of protection against double charges are visible here. The worker's processed-command table lets it skip redeliveries it has already handled without calling the provider again. The [idempotency](https://en.wikipedia.org/wiki/Idempotence) key passed to the payment provider covers the narrow windows the table cannot: a worker that captured the payment and crashed before recording it, or two deliveries of the same message racing each other after a lease expired. Recording only after the capture succeeds matters; recording first would let a crash between the two steps mark a capture as done that never happened. The channel guarantees one consumer at a time; the receiver turns that into one effect.

## When to use

- The message is a command or job that must be performed once: capture a payment, send an email, resize an image, generate a report.
- You want to scale processing by adding identical receivers without writing coordination code.
- You need to absorb bursts: the queue buffers work while receivers process at their own pace (see [Queue-Based Load Leveling](../queue-based-load-leveling/)).
- The sender and receiver should be decoupled in time, so the receiver can be down for maintenance without the sender failing.
- Exactly one service is responsible for handling a given kind of request, and you want that ownership expressed in the topology.

## When to not use

- Several independent parties need the same message, such as email, analytics, and loyalty all reacting to "order placed". Use a [Publish-Subscribe Channel](../publish-subscribe-channel/).
- Strict global ordering matters more than throughput. Competing receivers reorder work; use a single receiver, or partitioned or session-based ordering keyed by an entity.
- The caller needs an immediate answer to continue. A synchronous call, or [Request-Reply](../request-reply/) with a timeout, fits better than fire-and-forget.
- You plan to have many different kinds of receiver on one queue, each taking only some messages. That is a sign you need separate channels, perhaps a [Datatype Channel](../datatype-channel/) per message type.
- Messages must be replayed later by new consumers. A queue deletes messages once consumed; an append-only log retains them.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Each message is consumed by one receiver, matching command semantics | Exactly-once processing still requires idempotent receivers |
| Scale out by adding receivers; the channel balances the load | Parallel receivers process messages out of order |
| Durable buffer decouples sender and receiver in time | Queue depth can hide a growing backlog until latency is unacceptable |
| Failed receivers do not lose messages; leases and redelivery recover them | Poison messages can loop until they reach the dead letter queue |
| Clear ownership: one queue, one responsible service | Adding a second interested party means changing the topology |

The central tension is between "once" and "reliably". The channel can make sure only one receiver holds a message at a time, and acknowledgments make sure the message is not lost when a receiver dies. Those two mechanisms together produce at-least-once processing, not exactly once: the gap between doing the work and acknowledging it can always produce a duplicate. Accept that and design receivers to tolerate duplicates, rather than chasing a broker feature that promises otherwise across every failure mode.

## Implementation notes

- **Set the lease longer than the work.** If processing can take longer than the visibility timeout or lock duration, extend the lease periodically, or a second receiver will start the same message.
- **Cap delivery attempts.** Configure a maximum delivery count and a dead letter channel, and alert on dead letter queue depth.
- **Limit concurrency per receiver.** Prefetch or batch sizes that are too large starve other receivers and make crashes more expensive.
- **Use message IDs for duplicate detection.** Where the broker supports it, a deterministic message ID lets it discard accidental resends from the sender.
- **Partition when you need order.** Group messages by a key (for example, order ID) into sessions or partitions so that messages for one entity are processed in order while different entities run in parallel.
- **Monitor queue age, not only depth.** The age of the oldest message tells you how far behind you are in time, which is what users feel.
- **Keep one message type per queue.** It makes receivers simpler and dead letters easier to understand.

## Known uses

- Amazon SQS standard and FIFO queues, with visibility timeouts and redrive policies to dead letter queues.
- Azure Service Bus queues, with peek-lock receive, sessions for ordered processing, and duplicate detection.
- RabbitMQ queues with several consumers attached, where the broker delivers each message to one consumer and requires acknowledgment.
- Jakarta Messaging `Queue` destinations in Java application servers.
- Background job systems such as Sidekiq, Celery, and BullMQ are point-to-point channels with a job-oriented API on top.

## Related patterns

- [Message Channel](../message-channel/): the general concept; point-to-point is one of its two basic delivery semantics.
- [Publish-Subscribe Channel](../publish-subscribe-channel/): the other basic semantics, delivering a copy to every subscriber.
- [Competing Consumers](../competing-consumers/): several receivers on one point-to-point channel, sharing the load.
- [Command Message](../command-message/): the kind of message that usually travels on a point-to-point channel.
- [Queue-Based Load Leveling](../queue-based-load-leveling/): uses a queue as a buffer to smooth bursts of work.
- [Idempotent Receiver](../idempotent-receiver/): makes redelivered messages harmless.
- [Dead Letter Channel](../dead-letter-channel/): where messages go when no receiver can process them.
- [Polling Consumer](../polling-consumer/): the receive loop most queue clients use.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 4, "Messaging Channels".
- Gregor Hohpe and Bobby Woolf, "Point-to-Point Channel", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/PointToPointChannel.html>
- Microsoft, "Competing Consumers pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/competing-consumers>
- Microsoft, "Queue-Based Load Leveling pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Microsoft, "Service Bus queues, topics, and subscriptions", Azure documentation. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-queues-topics-subscriptions>
- Amazon Web Services, "Amazon SQS visibility timeout". <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html>
- RabbitMQ documentation, "AMQP 0-9-1 Model Explained". <https://www.rabbitmq.com/tutorials/amqp-concepts>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. Chapter 11 compares message queues with log-based brokers.
- Wikipedia, "Message queue". <https://en.wikipedia.org/wiki/Message_queue>
