---
title: Polling Consumer
slug: polling-consumer
category: enterprise-integration
kind: pattern
summary: A receiver that asks the channel for the next message when it is ready, so the consumer controls the pace of consumption.
aliases:
  - Synchronous Receiver
  - Pull Consumer
tags:
  - messaging
  - queues
  - integration
  - eip
  - flow-control
related:
  - event-driven-consumer
  - competing-consumers
  - message-endpoint
  - point-to-point-channel
  - queue-based-load-leveling
  - backpressure
  - idempotent-receiver
  - transactional-client
---

# Polling Consumer

## Summary

A polling consumer pulls messages from a channel when it decides it is ready for one. The application calls "receive", blocks or waits for a short time, processes what it got, and then asks again. Because the consumer drives the loop, it never receives more work than it can handle, and it can stop, slow down, or batch whenever it likes.

## Also known as

Synchronous Receiver, Pull Consumer. Most queue client libraries simply call this "receive" or "poll", and cloud brokers call the underlying mode "pull".

## Intent

Let the consumer control when it takes the next message, so that consumption is paced by the consumer's own capacity rather than by the rate at which producers send.

## Problem

A logistics company generates shipping labels. Order services put a "create label" message on a queue for every packed parcel. Label creation calls a carrier API that allows a limited number of requests per second and takes up to a second to answer, and the label printer workstation only has a few worker processes.

The first version registered a callback with the broker, which pushed messages to the worker as fast as they arrived. At 8 a.m., when the overnight orders were packed, thousands of messages landed in a few minutes. The broker pushed them all at the worker, which started hundreds of concurrent carrier calls, hit the carrier's rate limit, ran out of memory holding unacknowledged messages, and crashed. When it restarted, the broker redelivered everything and the cycle repeated.

The work itself was fine, and the queue was doing its job of absorbing the burst. The problem was who decided when the next message should be processed. The worker needed to say "give me one when I am free", not "send me everything you have".

## Context and forces

- **Consumers have finite capacity.** Threads, connections, memory, and downstream rate limits put a ceiling on how much work a consumer can do at once.
- **Producers are bursty.** Traffic arrives in waves; a queue exists precisely so consumers do not have to keep up in real time.
- **Idle polling wastes resources.** Asking an empty queue every few milliseconds burns CPU, network, and, on metered cloud brokers, money.
- **Latency matters too.** Polling too rarely leaves messages waiting in the queue after the consumer is free.
- **The consumer may need to stop.** Deployments, maintenance windows, and downstream outages are easier when the consumer can simply stop asking.
- **Batching is cheaper.** Many operations (database inserts, carrier bulk endpoints) are more efficient for 50 items than for 50 single items.

## Solution

Make the consumer explicitly request messages. The consumer runs a loop: ask the channel for up to N messages, wait a bounded time if none are available, process what arrived, acknowledge each processed message, and repeat. When the consumer is busy, it is simply not asking, so messages stay safely on the channel.

This is [pull technology](https://en.wikipedia.org/wiki/Pull_technology) applied to messaging. In *Enterprise Integration Patterns*, Gregor Hohpe and Bobby Woolf describe it as a consumer that "explicitly makes a call when it wants to receive a message", in contrast to an [Event-Driven Consumer](../event-driven-consumer/) whose code is invoked by the messaging system when a message arrives.

The participants are:

- **Channel**: usually a [Point-to-Point Channel](../point-to-point-channel/) (a queue), although pull subscriptions on topics work the same way.
- **Poller**: the loop that calls receive, decides how many messages to request, and how long to wait.
- **Handler**: the application logic that processes one message or a batch.
- **Acknowledger**: confirms successful processing so the broker can delete the message, or releases it for redelivery on failure.

The single most useful refinement is [long polling](https://en.wikipedia.org/wiki/Push_technology#Long_polling): the receive call waits on the broker side for up to some seconds until a message arrives, then returns immediately. You get near-push latency without hammering an empty queue.

## Structure

```mermaid
sequenceDiagram
    participant P as Producer
    participant Q as Queue
    participant C as Polling Consumer
    participant H as Handler
    P->>Q: send(message)
    loop until stopped
        C->>Q: receive(max 10, wait 20s)
        Q-->>C: 0..10 messages
        C->>H: handle(batch)
        H-->>C: results
        C->>Q: acknowledge processed messages
    end
```

Producers write to the queue whenever they like. The consumer loop asks for a batch, waiting on the broker side if the queue is empty. Only after the handler finishes does the loop ask again, so the number of messages in flight never exceeds what the consumer requested. Messages that are not acknowledged become visible again after a timeout and are redelivered.

## Example

This consumer reads label requests from Amazon Simple Queue Service (SQS) using the AWS SDK for JavaScript v3. It long-polls, processes messages with bounded concurrency, deletes successful ones, backs off when the carrier is overloaded, and stops cleanly on shutdown.

```typescript
import {
  SQSClient,
  ReceiveMessageCommand,
  DeleteMessageBatchCommand,
  type Message,
} from "@aws-sdk/client-sqs";

interface LabelRequest {
  parcelId: string;
  carrier: "ups" | "dhl" | "fedex";
  weightGrams: number;
  destinationPostcode: string;
}

class CarrierBusyError extends Error {}

interface PollingConsumerOptions {
  queueUrl: string;
  batchSize: number; // SQS allows 1 to 10
  waitTimeSeconds: number; // long polling, up to 20
  visibilityTimeoutSeconds: number;
  backoffMs: number;
}

export class LabelRequestConsumer {
  private stopped = false;
  private readonly abort = new AbortController();

  constructor(
    private readonly sqs: SQSClient,
    private readonly options: PollingConsumerOptions,
    private readonly handle: (request: LabelRequest) => Promise<void>,
  ) {}

  async run(): Promise<void> {
    while (!this.stopped) {
      let messages: Message[];
      try {
        const result = await this.sqs.send(
          new ReceiveMessageCommand({
            QueueUrl: this.options.queueUrl,
            MaxNumberOfMessages: this.options.batchSize,
            WaitTimeSeconds: this.options.waitTimeSeconds,
            VisibilityTimeout: this.options.visibilityTimeoutSeconds,
          }),
          { abortSignal: this.abort.signal },
        );
        messages = result.Messages ?? [];
      } catch (error) {
        if (this.stopped) break;
        console.error("receive failed, retrying", error);
        await sleep(this.options.backoffMs);
        continue;
      }

      if (messages.length === 0) continue; // long poll already waited

      const outcomes = await Promise.allSettled(
        messages.map((m) => this.handle(JSON.parse(m.Body ?? "{}") as LabelRequest)),
      );

      const done = messages.filter((_, i) => outcomes[i].status === "fulfilled");
      if (done.length > 0) {
        await this.sqs.send(
          new DeleteMessageBatchCommand({
            QueueUrl: this.options.queueUrl,
            Entries: done.map((m, i) => ({ Id: String(i), ReceiptHandle: m.ReceiptHandle! })),
          }),
        );
      }

      // Failed messages are left alone; they reappear after the visibility timeout.
      const carrierBusy = outcomes.some(
        (o) => o.status === "rejected" && o.reason instanceof CarrierBusyError,
      );
      if (carrierBusy) await sleep(this.options.backoffMs);
    }
  }

  stop(): void {
    this.stopped = true;
    this.abort.abort(); // cut a pending long poll short
  }
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Usage
const consumer = new LabelRequestConsumer(
  new SQSClient({ region: "eu-west-1" }),
  {
    queueUrl: "https://sqs.eu-west-1.amazonaws.com/123456789012/label-requests",
    batchSize: 10,
    waitTimeSeconds: 20,
    visibilityTimeoutSeconds: 60,
    backoffMs: 5_000,
  },
  async (request) => {
    const response = await fetch("https://carrier-gateway.internal/labels", {
      method: "POST",
      headers: { "content-type": "application/json", "idempotency-key": request.parcelId },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 429) throw new CarrierBusyError("carrier rate limit");
    if (!response.ok) throw new Error(`label creation failed: ${response.status}`);
  },
);

process.once("SIGTERM", () => consumer.stop());
await consumer.run();
```

A few details carry the pattern. The batch size caps concurrency at ten carrier calls per process, no matter how deep the queue gets. The 20-second wait means an idle consumer makes about three requests a minute instead of thousands. The visibility timeout (60 seconds) must comfortably exceed the time to process a batch, or a slow message reappears and gets processed twice; the idempotency key makes that harmless. And when the carrier says "slow down", the consumer just waits before asking again, which is [Backpressure](../backpressure/) in its simplest form.

## When to use

- The consumer has a hard capacity limit (a rate-limited API, a small database connection pool, a single-threaded device) and must not be flooded.
- You want batch processing: bulk inserts, bulk API calls, or periodic jobs that drain whatever accumulated.
- Consumption should start and stop on the consumer's schedule, for example a nightly reconciliation that empties a queue and exits.
- The broker or protocol is pull-based by design, as with Apache Kafka, Amazon SQS, or pull subscriptions in Google Cloud Pub/Sub.
- You run short-lived workers (cron jobs, serverless invocations, batch containers) that cannot hold a long-lived push subscription.

## When to not use

- Latency must be very low and traffic is steady; a push-based [Event-Driven Consumer](../event-driven-consumer/) avoids the polling round trip.
- You would be polling with short timeouts because the broker lacks long polling. Tight polling loops waste CPU and, on per-request priced services, money.
- The framework you already use offers a managed listener container with prefetch limits. Writing your own loop duplicates work it already does well.
- The source is not a message channel at all, for example a database table you poll for changes. Consider [Change Data Capture](../change-data-capture/) instead of polling a table.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Consumer controls throughput; impossible to be overrun | Adds latency between arrival and processing, up to the poll interval |
| Natural batching and simple flow control | Empty polls cost requests, CPU, and sometimes money |
| Easy to pause, stop, or run on a schedule | The loop, back-off, and shutdown logic are your responsibility |
| Works with short-lived processes and serverless functions | A blocking receive ties up a thread or connection while it waits |
| Simple mental model: one loop, one place to reason about concurrency | Poorly chosen timeouts cause duplicate processing or slow recovery |

The central tension is between responsiveness and efficiency. Poll often and you react quickly but pay for many empty requests; poll rarely and you save resources but leave messages waiting. Long polling removes most of that tension, because the broker holds the request open until a message appears, so prefer it wherever the broker supports it. What remains is the choice of batch size: larger batches improve throughput and amortize overhead, while smaller batches reduce latency and the blast radius of a failed batch.

## Implementation notes

- **Always set a wait time.** A receive with no wait on an empty queue returns instantly; in a loop, that becomes a [busy-waiting](https://en.wikipedia.org/wiki/Busy_waiting) spin. If the broker has no long polling, sleep with back-off after empty polls.
- **Size the visibility or lock timeout to the work.** The timeout must exceed the slowest realistic batch. For long jobs, extend it while you work (SQS `ChangeMessageVisibility`, Azure Service Bus lock renewal).
- **Acknowledge after processing, never before.** Acknowledging first turns any crash into a lost message. Acknowledging after means at-least-once delivery, so pair the consumer with an [Idempotent Receiver](../idempotent-receiver/).
- **Handle poison messages.** A message that always fails will reappear forever. Count deliveries and move it to a [Dead Letter Channel](../dead-letter-channel/) after a few attempts; most brokers can do this for you.
- **Shut down gracefully.** Stop polling, let in-flight messages finish or release them, then exit. Abort a pending long poll rather than waiting up to 20 seconds.
- **Scale by adding pollers.** Several polling consumers on the same queue become [Competing Consumers](../competing-consumers/), and the queue balances work between them automatically.
- **Test the loop with a fake channel.** Inject the client so tests can return scripted batches, empty polls, and errors, and assert on acknowledgments.

## Known uses

- Amazon SQS exposes only a pull API (`ReceiveMessage` with long polling up to 20 seconds); even AWS Lambda's SQS integration is a managed poller that calls it on your behalf.
- The Apache Kafka consumer is pull-based: applications call `poll()` in a loop, and the Kafka design documentation explains why pull was chosen over push.
- Google Cloud Pub/Sub offers pull subscriptions alongside push and streaming pull.
- Spring Integration provides a `PollingConsumer` endpoint driven by a configurable poller.
- Jakarta Messaging (formerly JMS) offers synchronous `receive()` and `receive(timeout)` on message consumers.
- Apache Camel implements the pattern through its polling consumer support.

## Related patterns

- [Event-Driven Consumer](../event-driven-consumer/): the push-based alternative, where the messaging system calls your code.
- [Competing Consumers](../competing-consumers/): what you get when several polling consumers read the same queue.
- [Message Endpoint](../message-endpoint/): the general idea of the application's connection to a channel; a polling consumer is one kind.
- [Point-to-Point Channel](../point-to-point-channel/): the queue a polling consumer usually reads.
- [Queue-Based Load Leveling](../queue-based-load-leveling/): relies on consumers that pull at their own pace while the queue absorbs bursts.
- [Backpressure](../backpressure/): a polling consumer applies backpressure implicitly by not asking for more.
- [Idempotent Receiver](../idempotent-receiver/): makes the redeliveries that at-least-once polling produces safe.
- [Transactional Client](../transactional-client/): wraps receive, process, and acknowledge in one transaction.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 10, "Messaging Endpoints".
- Gregor Hohpe and Bobby Woolf, "Polling Consumer", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/PollingConsumer.html>
- Amazon Web Services, "Amazon SQS short and long polling", Amazon SQS Developer Guide. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-short-and-long-polling.html>
- Amazon Web Services, "Amazon SQS visibility timeout", Amazon SQS Developer Guide. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html>
- Apache Kafka documentation, "Design". <https://kafka.apache.org/documentation/#design>
- Google Cloud, "Pull subscriptions", Pub/Sub documentation. <https://cloud.google.com/pubsub/docs/pull>
- Spring Integration reference documentation, "Polling Consumer". <https://docs.spring.io/spring-integration/reference/polling-consumer.html>
- Apache Camel documentation, "Polling Consumer". <https://camel.apache.org/components/latest/eips/polling-consumer.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. Chapter 11 discusses message brokers and consumer flow control.
- Wikipedia, "Polling (computer science)". <https://en.wikipedia.org/wiki/Polling_(computer_science)>
