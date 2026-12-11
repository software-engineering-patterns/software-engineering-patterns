---
title: Dead Letter Channel
slug: dead-letter-channel
category: enterprise-integration
kind: pattern
summary: When the messaging system cannot deliver a message, it moves the message to a dedicated channel instead of losing it or retrying it forever.
aliases:
  - Dead letter queue
  - DLQ
  - Dead letter topic
  - Dead letter exchange
tags:
  - messaging
  - error-handling
  - fault-tolerance
  - integration
related:
  - invalid-message-channel
  - guaranteed-delivery
  - message-expiration
  - retry
  - idempotent-receiver
  - competing-consumers
  - message-store
  - channel-purger
---

# Dead Letter Channel

## Summary

A Dead Letter Channel is where the messaging system puts messages it has given up on delivering: messages that expired, messages that exceeded their maximum delivery attempts, and messages that could not be routed anywhere. Instead of being dropped or redelivered forever, the message lands in a channel that operators and tools can monitor, inspect, and replay from. The name borrows from the postal service's [dead mail](https://en.wikipedia.org/wiki/Dead_mail) office for undeliverable letters.

## Also known as

Dead letter queue (DLQ), dead letter topic, dead letter exchange (RabbitMQ). Some teams call the replay step "redrive", after the term Amazon SQS uses.

## Intent

Bound the effort the messaging system spends on a message it cannot deliver, and preserve that message, with the reason it failed, somewhere visible, so that one bad message cannot loop forever and nothing is lost silently.

## Problem

A payment service consumes `PaymentCaptured` events from a queue and writes them to a ledger. One event references a merchant account that was deleted an hour earlier, so the ledger insert violates a foreign key. The consumer throws, the broker redelivers, the consumer throws again. The broker will keep doing this as long as you let it.

Three bad things follow. The consumer burns CPU and log volume on a message that will never succeed. If the queue is ordered, every payment behind it waits. And with several consumers competing, the poison message bounces between them, sometimes crashing processes that then drop the healthy messages they were holding.

Other undeliverable messages look different but cause the same pain. A price update sits in the queue past its expiry because consumers were down for maintenance; delivering it now would apply a stale price. A message is published to an exchange whose binding was removed in a deployment, so the broker has no queue to put it in. A queue hits its length limit during a traffic spike.

In each case the messaging system faces a message it cannot deliver usefully. It needs a rule for when to stop trying, and a place to put the message when it stops.

## Context and forces

- **Retries help with transient faults and hurt with permanent ones.** A deadlock clears on the second attempt. A missing foreign key does not.
- **The broker cannot tell the difference.** From the broker's point of view, a consumer that crashed and a consumer that rejected a message look the same: no acknowledgment.
- **[Guaranteed Delivery](../guaranteed-delivery/) promises not to lose messages.** Dropping an undeliverable message breaks that promise.
- **Throughput and ordering matter.** A message retried at the head of a queue blocks everything behind it.
- **Somebody must eventually decide.** A dead message needs a human or an automated policy to fix and replay it, or to discard it consciously.
- **Volume can be large.** An outage in a downstream dependency can dead-letter thousands of messages in minutes, so the channel, its alerts, and its replay tools must cope with bulk.

## Solution

Configure the messaging system with a delivery policy and a dead letter channel. The policy says when a message is dead: delivery count above a limit, age above its time to live, no matching route, or explicit rejection without requeue. When the policy triggers, the system moves the message, along with metadata describing why, to the dead letter channel, and removes it from the original channel.

The participants are:

- **Source channel**: the queue or subscription the message was on.
- **Messaging system**: the broker, or a consumer library acting on its behalf, that counts attempts, checks expiry, and performs the move.
- **Delivery policy**: maximum delivery attempts, time to live, and which rejections count as final.
- **Dead letter channel**: the destination for dead messages. Usually one per source queue, sometimes one shared per system.
- **Dead letter metadata**: reason, source channel, delivery count, first and last failure times, and the last error the consumer reported.
- **Operator tooling**: alerts on dead letter depth, a viewer to inspect messages, and a redrive tool that moves them back to the source after the cause is fixed.

It helps to be clear about what belongs where. The Dead Letter Channel is the messaging system's mechanism for messages it could not deliver. The [Invalid Message Channel](../invalid-message-channel/) is the receiving application's mechanism for messages it received but judged malformed. Many brokers provide one dead letter queue that serves both, which is fine, as long as the metadata records which kind of failure put each message there. Treating them the same in your runbooks leads to replaying messages that can never succeed.

## Structure

```mermaid
sequenceDiagram
    participant P as Producer
    participant Q as payments.captured
    participant C as Consumer
    participant D as payments.captured.dlq
    participant O as Operator tool
    P->>Q: PaymentCaptured
    loop up to maxDeliveries
        Q->>C: deliver (attempt n)
        C-->>Q: failure, no ack
    end
    Q->>D: move with reason and delivery count
    D->>O: depth alert
    O->>D: inspect, then fix the cause
    O->>Q: redrive selected messages
    Q->>C: deliver again
    C-->>Q: ack
```

The producer publishes as usual. The broker delivers the message, the consumer fails, and the broker counts the attempt. After the configured number of attempts, the broker moves the message to the dead letter queue with diagnostic properties. An alert on the dead letter queue's depth brings in a person, who finds and fixes the cause (here, restoring the merchant record) and then redrives the messages to the source queue, where they now succeed.

## Example

Most brokers implement the move for you, so the application-side work is in three places: classifying failures so permanent ones die quickly, recording useful diagnostics, and building safe redrive tooling. The consumer below runs on a broker with a configured maximum delivery count, and short-circuits that count for failures it knows are permanent.

```typescript
interface Delivery<T> {
  messageId: string;
  body: T;
  deliveryCount: number;
  enqueuedAt: Date;
}

interface QueueReceiver<T> {
  receive(maxMessages: number): Promise<Delivery<T>[]>;
  complete(delivery: Delivery<T>): Promise<void>;
  abandon(delivery: Delivery<T>): Promise<void>; // makes it visible again; counts an attempt
  deadLetter(delivery: Delivery<T>, reason: string, description: string): Promise<void>;
}

interface PaymentCaptured {
  paymentId: string;
  merchantId: string;
  amountCents: number;
  currency: string;
  capturedAt: string;
}

export class PermanentFailure extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "PermanentFailure";
  }
}

const MAX_DELIVERIES = 5; // mirrors the queue's configured limit

export async function runLedgerConsumer(
  receiver: QueueReceiver<PaymentCaptured>,
  recordInLedger: (event: PaymentCaptured) => Promise<void>,
  log: (entry: Record<string, unknown>) => void,
  signal: AbortSignal,
): Promise<void> {
  while (!signal.aborted) {
    const batch = await receiver.receive(10);
    for (const delivery of batch) {
      try {
        await recordInLedger(delivery.body);
        await receiver.complete(delivery);
      } catch (error) {
        if (error instanceof PermanentFailure) {
          // No point waiting for the broker to count to MAX_DELIVERIES.
          await receiver.deadLetter(delivery, error.code, error.message);
          log({ level: "warn", event: "dead-lettered", messageId: delivery.messageId, code: error.code });
        } else {
          log({
            level: delivery.deliveryCount >= MAX_DELIVERIES ? "error" : "info",
            event: "delivery-failed",
            messageId: delivery.messageId,
            attempt: delivery.deliveryCount,
            error: String(error),
          });
          await receiver.abandon(delivery); // the broker dead-letters after the limit
        }
      }
    }
  }
}
```

The redrive tool is where most real damage happens, because people run it in a hurry during an incident. This version moves messages back in small batches, preserves their identifiers so that an [Idempotent Receiver](../idempotent-receiver/) can drop duplicates, skips messages whose reason says they can never succeed, and stops at a cap so that a mistake does not flood the source queue.

```typescript
interface DeadLetter<T> {
  messageId: string;
  body: T;
  reason: string;           // for example "MaxDeliveryCountExceeded" or "merchant-not-found"
  sourceQueue: string;
  deadLetteredAt: Date;
}

interface DeadLetterQueue<T> {
  peekBatch(max: number): Promise<DeadLetter<T>[]>;
  remove(letter: DeadLetter<T>): Promise<void>;
}

interface QueueSender<T> {
  send(queue: string, body: T, options: { messageId: string; headers: Record<string, string> }): Promise<void>;
}

export interface RedriveOptions {
  maxMessages: number;
  batchSize: number;
  pauseBetweenBatchesMs: number;
  include: (letter: DeadLetter<unknown>) => boolean;
}

export async function redrive<T>(
  dlq: DeadLetterQueue<T>,
  sender: QueueSender<T>,
  options: RedriveOptions,
): Promise<{ moved: number; skipped: number }> {
  let moved = 0;
  let skipped = 0;
  while (moved < options.maxMessages) {
    const batch = await dlq.peekBatch(Math.min(options.batchSize, options.maxMessages - moved));
    const eligible = batch.filter((letter) => options.include(letter));
    skipped += batch.length - eligible.length;
    if (eligible.length === 0) break;
    for (const letter of eligible) {
      await sender.send(letter.sourceQueue, letter.body, {
        messageId: letter.messageId, // same id, so duplicates are detectable downstream
        headers: { "x-redriven-at": new Date().toISOString(), "x-dead-letter-reason": letter.reason },
      });
      await dlq.remove(letter); // only after the send succeeded
      moved++;
    }
    await new Promise((resolve) => setTimeout(resolve, options.pauseBetweenBatchesMs));
  }
  return { moved, skipped };
}

// During an incident review: replay only messages that died from the outage.
declare const paymentsDlq: DeadLetterQueue<PaymentCaptured>;
declare const paymentsSender: QueueSender<PaymentCaptured>;

const result = await redrive(paymentsDlq, paymentsSender, {
  maxMessages: 5_000,
  batchSize: 50,
  pauseBetweenBatchesMs: 500,
  include: (letter) => letter.reason === "MaxDeliveryCountExceeded",
});
console.log(`redriven ${result.moved}, left for review ${result.skipped}`);
```

On the infrastructure side, the queue itself carries the policy. In Amazon SQS that is a redrive policy with a `maxReceiveCount` on the source queue. In RabbitMQ it is a `dead-letter-exchange` argument or policy on the queue, plus a delivery limit on quorum queues. In Azure Service Bus every queue and subscription has a built-in dead-letter subqueue and a `MaxDeliveryCount` setting.

## When to use

- You use [Guaranteed Delivery](../guaranteed-delivery/) and cannot afford to lose messages, yet must stop retrying messages that will never succeed.
- Consumers retry on failure, so a single poison message could otherwise loop forever.
- Messages carry a time to live through [Message Expiration](../message-expiration/), and you want to know which ones expired instead of losing them silently.
- Routing is configured at runtime (bindings, subscriptions, filters), so a message can end up with no destination.
- You run [Competing Consumers](../competing-consumers/), where one poison message can repeatedly crash workers.

## When to not use

- As the only error handling for transient faults. If a downstream API is down for ten minutes and your delivery limit is three quick attempts, you will dead-letter healthy messages. Use a [Retry](../retry/) policy with backoff first.
- For best-effort data where loss is acceptable, such as frequently refreshed sensor readings. Dropping the message is simpler.
- When there is no owner. A dead letter queue that nobody alerts on or drains is a slow memory leak with a misleading name.
- As a work queue for normal business outcomes, such as "payment declined". A declined payment is a valid result and deserves its own event, not a dead letter.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Poison messages stop blocking and crashing consumers | Removing a message from the stream breaks per-key ordering |
| Undeliverable messages are kept, not lost | Requires monitoring, ownership, and runbooks |
| Delivery limits cap wasted work | Limits that are too low dead-letter messages during brief outages |
| Metadata explains why each message died | Redrive can create duplicates and must be idempotent downstream |
| Supported natively by most brokers | Dead letters age; replaying an old message may apply stale data |

The central tension is between giving a message enough chances and protecting everything else from it. A high delivery limit tolerates longer outages but lets poison messages consume more resources and delay more traffic. A low limit protects throughput but dead-letters good messages whenever a dependency hiccups. The usual resolution is to combine three things: backoff between attempts so that a modest limit spans a meaningful amount of time, explicit early dead-lettering for failures known to be permanent, and redrive tooling good enough that dead-lettering a healthy message is a minor inconvenience rather than a crisis.

## Implementation notes

- **Alert on depth and age.** A nonzero dead letter queue deserves attention; a growing one deserves a page. Track the age of the oldest message too.
- **Keep the reason.** Store the last exception message and stack summary with the dead letter. "MaxDeliveryCountExceeded" alone tells you nothing about why.
- **Mind the retention period.** Dead letter queues usually have their own message retention. For SQS standard queues, the retention clock for a dead-lettered message starts from the original enqueue time, so set the dead letter queue's retention longer than the source queue's.
- **Consider ordering consequences.** If consumers depend on order per key (for example per account), dead-lettering one message can let later messages for the same key apply out of order. Either pause that key or make handlers tolerant.
- **Watch for poison in pub-sub.** With topics and subscriptions, configure a dead letter destination per subscription; one subscriber's failure should not affect others.
- **Purge deliberately.** Messages that can never succeed should be archived to a [Message Store](../message-store/) or discarded consciously with a [Channel Purger](../channel-purger/), with a record of the decision.
- **Test the limit.** Write an integration test that publishes a message the handler always rejects, and assert that it reaches the dead letter queue after the configured number of attempts with the expected metadata.

## Known uses

- Amazon SQS supports dead-letter queues through a redrive policy with `maxReceiveCount`, and provides a redrive feature to move messages back to the source queue.
- RabbitMQ dead-letters messages that are rejected without requeue, expire, exceed a queue length limit, or exceed a quorum queue delivery limit, routing them to a configured dead letter exchange.
- Azure Service Bus gives every queue and topic subscription a dead-letter subqueue and dead-letters messages that exceed `MaxDeliveryCount` or expire (when enabled).
- Google Cloud Pub/Sub supports dead-letter topics on subscriptions with a maximum number of delivery attempts.
- Amazon SNS supports dead-letter queues for messages that cannot be delivered to a subscribed endpoint.
- Apache Camel implements a Dead Letter Channel error handler that applies redelivery policies before moving a message to a dead letter endpoint.

## Related patterns

- [Invalid Message Channel](../invalid-message-channel/): the application-level counterpart for messages that arrive fine but cannot be understood.
- [Guaranteed Delivery](../guaranteed-delivery/): the promise not to lose messages, which the dead letter channel keeps when delivery is impossible.
- [Message Expiration](../message-expiration/): one of the main reasons a message becomes dead.
- [Retry](../retry/): handles transient faults before the dead letter channel takes over.
- [Idempotent Receiver](../idempotent-receiver/): makes redrive safe when a message was partly processed before failing.
- [Competing Consumers](../competing-consumers/): where poison messages do the most damage without a delivery limit.
- [Message Store](../message-store/): long-term archive for dead messages that must be kept.
- [Channel Purger](../channel-purger/): clears a channel deliberately, including a dead letter queue after review.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Dead Letter Channel", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DeadLetterChannel.html>
- Amazon Web Services, "Using dead-letter queues in Amazon SQS", Amazon SQS Developer Guide. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html>
- RabbitMQ documentation, "Dead Letter Exchanges". <https://www.rabbitmq.com/docs/dlx>
- Microsoft, "Overview of Service Bus dead-letter queues", Azure Service Bus documentation. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-dead-letter-queues>
- Google Cloud, "Dead-letter topics", Pub/Sub documentation. <https://cloud.google.com/pubsub/docs/dead-letter-topics>
- Apache Camel documentation, "Dead Letter Channel". <https://camel.apache.org/components/latest/eips/dead-letter-channel.html>
- Robin Moffatt, "Kafka Connect Deep Dive: Error Handling and Dead Letter Queues", Confluent blog. <https://www.confluent.io/blog/kafka-connect-deep-dive-error-handling-dead-letter-queues/>
- Wikipedia, "Dead letter queue". <https://en.wikipedia.org/wiki/Dead_letter_queue>
