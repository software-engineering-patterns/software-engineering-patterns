---
title: Event-Driven Consumer
slug: event-driven-consumer
category: enterprise-integration
kind: pattern
summary: A receiver that the messaging system invokes through a callback as soon as a message arrives, so the application never has to ask.
aliases:
  - Asynchronous Receiver
  - Push Consumer
  - Message Listener
tags:
  - messaging
  - integration
  - eip
  - asynchronous
related:
  - polling-consumer
  - message-endpoint
  - competing-consumers
  - message-dispatcher
  - service-activator
  - observer
  - backpressure
  - idempotent-receiver
---

# Event-Driven Consumer

## Summary

An event-driven consumer registers a callback with the messaging system and then does nothing until a message arrives. The messaging client calls the handler with each message as it is delivered, so the application reacts immediately without running its own receive loop. It is the push-based counterpart of the [Polling Consumer](../polling-consumer/), and the default style of most message listener APIs.

## Also known as

Asynchronous Receiver, Push Consumer. Jakarta Messaging (formerly JMS) calls the callback a `MessageListener`; Spring calls the hosting component a message listener container.

## Intent

Process messages as soon as they become available, by letting the messaging system hand each message to application code through a callback, rather than having the application repeatedly ask for one.

## Problem

A payments platform publishes a "payment captured" message whenever a card charge succeeds. The order service must mark the order as paid and release it to the warehouse within seconds, because customers watch the order page and the warehouse picks in near real time.

The first implementation was a loop that called `receive()` with a one-second timeout. It worked, but every instance held a thread blocked in that call all day, most of the time on an empty queue. When the team added a second queue for refunds and a third for chargebacks, they had three loops per instance, three sets of timeout and shutdown logic, and still up to a second of extra latency whenever a message arrived just after a poll gave up. The code that actually mattered, "mark the order as paid", was buried inside plumbing that had nothing to do with orders.

What the team wanted was to say "when a payment-captured message arrives, call this function" and let the messaging client worry about connections, threads, and waiting.

## Context and forces

- **Latency.** Messages should be handled the moment they arrive, without a polling interval in the way.
- **Idle cost.** Most of the time there is nothing to do; a consumer should not burn a thread or a network request waiting.
- **Separation of concerns.** Business handlers should not contain receive loops, timeouts, and reconnection logic.
- **Flow control.** A push-based system can deliver faster than the handler can process, so something must limit how much is in flight.
- **Concurrency.** Callbacks may arrive on threads (or event-loop turns) the application did not create, which affects ordering and shared state.
- **Error handling.** When the messaging system calls you, it also needs to learn whether you succeeded, so failures can be retried or dead-lettered.

## Solution

Give the messaging client a handler and let it call you. The application subscribes to a channel with a callback and returns. The client library (or the broker, through the client) delivers each message by invoking the callback. When the handler completes, it acknowledges the message; when it fails, it rejects it so the broker can redeliver it or route it to a [Dead Letter Channel](../dead-letter-channel/).

Hohpe and Woolf describe it as a consumer "that is automatically handed messages as they're delivered on the channel." They also note that how the messaging system obtains the message is an implementation detail. That matters in practice: many "event-driven" listeners are a framework-owned polling loop that invokes your callback, which is still this pattern from the application's point of view. The defining property is inversion of control, the [callback](https://en.wikipedia.org/wiki/Callback_(computer_programming)), and not the wire protocol.

The participants are:

- **Channel**: a queue or subscription that holds messages until they are delivered.
- **Messaging client or listener container**: maintains the connection, receives deliveries, schedules callbacks, and enforces a limit on unacknowledged messages (often called prefetch).
- **Handler**: the application callback, ideally a thin adapter that converts the message into a call on a domain service, which is the [Service Activator](../service-activator/) pattern.
- **Acknowledgment**: the handler's signal back to the broker that the message was processed, rejected, or should be retried.

## Structure

```mermaid
sequenceDiagram
    participant B as Broker
    participant C as Messaging client
    participant H as Handler
    participant S as Order service
    H->>C: subscribe(queue, handler, prefetch 20)
    Note over C,H: application code is idle
    B->>C: deliver(message)
    C->>H: handler(message)
    H->>S: markPaid(orderId)
    S-->>H: ok
    H->>C: ack(message)
    C->>B: ack
```

The application subscribes once and is then idle. When the broker delivers a message, the client invokes the handler, which calls domain logic and acknowledges. The prefetch limit tells the broker how many unacknowledged messages it may push to this consumer at once; when that many are in flight, the broker waits for acknowledgments before sending more.

## Example

This order-service consumer uses RabbitMQ through the `amqplib` library for Node.js. The handler is a thin adapter around a domain service, prefetch bounds the work in flight, and shutdown stops new deliveries before draining.

```typescript
import amqp from "amqplib";
import type { Channel, ConsumeMessage } from "amqplib";

interface PaymentCaptured {
  paymentId: string;
  orderId: string;
  amountCents: number;
  currency: string;
  capturedAt: string;
}

interface OrderService {
  markPaid(orderId: string, paymentId: string, amountCents: number): Promise<void>;
}

class InvalidMessageError extends Error {}

function parsePaymentCaptured(msg: ConsumeMessage): PaymentCaptured {
  const body = JSON.parse(msg.content.toString("utf8")) as Partial<PaymentCaptured>;
  if (!body.paymentId || !body.orderId || typeof body.amountCents !== "number") {
    throw new InvalidMessageError("payment-captured message is missing fields");
  }
  return body as PaymentCaptured;
}

export class PaymentCapturedConsumer {
  private consumerTag?: string;
  private inFlight = 0;
  private drained?: () => void;

  constructor(
    private readonly channel: Channel,
    private readonly queue: string,
    private readonly orders: OrderService,
  ) {}

  async start(prefetch = 20): Promise<void> {
    await this.channel.assertQueue(this.queue, {
      durable: true,
      deadLetterExchange: "payments.dlx",
    });
    await this.channel.prefetch(prefetch);
    const { consumerTag } = await this.channel.consume(
      this.queue,
      (msg) => {
        if (msg === null) return; // the broker canceled this consumer
        void this.onMessage(msg);
      },
      { noAck: false },
    );
    this.consumerTag = consumerTag;
  }

  private async onMessage(msg: ConsumeMessage): Promise<void> {
    this.inFlight++;
    try {
      const event = parsePaymentCaptured(msg);
      await this.orders.markPaid(event.orderId, event.paymentId, event.amountCents);
      this.channel.ack(msg);
    } catch (error) {
      // Bad data goes straight to the dead-letter exchange; other failures get one more try.
      const retry = !(error instanceof InvalidMessageError) && !msg.fields.redelivered;
      console.error("payment-captured failed", { retry, error });
      this.channel.nack(msg, false, retry);
    } finally {
      this.inFlight--;
      if (this.inFlight === 0) this.drained?.();
    }
  }

  async stop(): Promise<void> {
    if (this.consumerTag) await this.channel.cancel(this.consumerTag);
    if (this.inFlight > 0) await new Promise<void>((resolve) => (this.drained = resolve));
  }
}

// Usage
const connection = await amqp.connect(process.env.AMQP_URL ?? "amqp://localhost");
const channel = await connection.createChannel();

const orders: OrderService = {
  async markPaid(orderId, paymentId, amountCents) {
    // Update the order row only if it is not already paid, so redeliveries are harmless.
    console.log(`order ${orderId} paid by ${paymentId}: ${amountCents}`);
  },
};

const consumer = new PaymentCapturedConsumer(channel, "orders.payment-captured", orders);
await consumer.start();

process.once("SIGTERM", async () => {
  await consumer.stop();
  await channel.close();
  await connection.close();
});
```

Notice what the application does not contain: no loop, no receive timeout, no sleeping. The handler runs only when there is work. The `prefetch(20)` call is the crucial line. Without it, RabbitMQ pushes as many messages as the queue holds, and a burst can overwhelm the process. With it, at most 20 unacknowledged messages are in flight per channel, which gives a push consumer the same [Backpressure](../backpressure/) a polling consumer gets for free. Shutdown first cancels the subscription, so the broker stops delivering, then waits for in-flight handlers to finish and acknowledge.

## When to use

- Messages should be handled with minimal latency, and the time between arrival and processing matters to users.
- Traffic is irregular and you do not want threads or requests spent waiting on empty queues.
- You want handlers to contain only business logic, with connection management and threading left to a client library or container.
- One process consumes from several channels; registering several callbacks is simpler than running several receive loops.
- Your runtime is already event-driven, such as Node.js with its [event loop](https://en.wikipedia.org/wiki/Event_loop), where blocking receive calls would be unnatural.

## When to not use

- The consumer must decide when to work, for example a nightly batch, a scheduled reconciliation, or a job that drains a queue and exits. Use a [Polling Consumer](../polling-consumer/).
- The client library gives you no way to limit unacknowledged deliveries, and the handler cannot keep up with bursts. Without prefetch limits, push delivery turns into memory exhaustion.
- You need to batch many messages into one operation. Polling consumers batch naturally; event-driven ones need an extra buffering layer.
- Strict processing order is required and the client dispatches callbacks concurrently. Either force one delivery at a time or use an ordered mechanism such as message sessions or partitions.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Lowest latency from arrival to handling | Control flow is inverted; the client decides when your code runs |
| No idle threads or empty polls in application code | Needs explicit flow control (prefetch, concurrency limits) to avoid overload |
| Business handlers stay small and free of plumbing | Callback threads or concurrent handlers complicate ordering and shared state |
| Many channels can be consumed with little code | Errors in callbacks are easy to swallow; unhandled rejections can lose acknowledgments |
| Fits event-loop runtimes and listener containers | Harder to pause or batch than a loop you own |

The central tension is between responsiveness and control. Push delivery is fast and keeps application code clean, but it hands the timing of your code to someone else. You win control back through configuration: a prefetch or concurrency limit decides how much work can be in flight, an acknowledgment mode decides when a message counts as done, and a cancel-then-drain shutdown decides how to stop. Get those three right and an event-driven consumer is the easiest kind to live with; leave them at their defaults and it is the easiest kind to overload.

## Implementation notes

- **Set a prefetch or concurrency limit.** In RabbitMQ use `basic.qos` (prefetch); in Azure Service Bus set `maxConcurrentCalls`; in Spring set the listener container's concurrency. Unbounded push is the most common failure of this pattern.
- **Use manual acknowledgment.** Auto-acknowledge on delivery means a crash mid-handler loses the message. Acknowledge after the work is committed, and make the handler an [Idempotent Receiver](../idempotent-receiver/) because redeliveries will happen.
- **Never let a handler fail silently.** In Node.js, an async callback that throws produces an unhandled rejection and the message is never acknowledged or rejected. Catch every error inside the handler and decide explicitly.
- **Distinguish poison messages from transient failures.** Malformed data should go to a dead-letter destination at once; a database timeout deserves a retry, ideally with a delay.
- **Watch the consumer's lifetime.** Brokers can cancel consumers (queue deleted, node failover). Handle the cancel notification and reconnect, or let the process exit and be restarted.
- **Keep handlers thin.** Convert the message, call a domain service, acknowledge. This keeps the domain logic testable without a broker.
- **Test without a broker.** Call the handler directly with a fake message and a fake channel, and assert on `ack` and `nack` calls.

## Known uses

- Jakarta Messaging's `MessageListener` interface and Jakarta EE message-driven beans are the classic form of the pattern.
- RabbitMQ consumers registered with `basic.consume` receive pushed deliveries; RabbitMQ's documentation recommends this over polling with `basic.get`.
- Spring's `@JmsListener`, `@RabbitListener`, and `@KafkaListener` annotations hide the receive loop inside a listener container and invoke your method per message. Spring Integration exposes the same idea as an `EventDrivenConsumer` endpoint.
- The Azure Service Bus SDKs provide a processor that invokes a message handler with configurable concurrency.
- Google Cloud Pub/Sub supports push subscriptions, where the service calls an HTTPS endpoint for each message.

## Related patterns

- [Polling Consumer](../polling-consumer/): the pull-based alternative, where the application decides when to receive.
- [Message Endpoint](../message-endpoint/): the general connection between application and channel; this is one style of endpoint.
- [Service Activator](../service-activator/): the handler that turns a message into a call on an ordinary service.
- [Competing Consumers](../competing-consumers/): several event-driven consumers on one queue share the load.
- [Message Dispatcher](../message-dispatcher/): one consumer that hands each message to a pool of performers, often behind an event-driven callback.
- [Observer](../observer/): the in-process object pattern behind callback registration.
- [Backpressure](../backpressure/): what prefetch limits provide for a push consumer.
- [Idempotent Receiver](../idempotent-receiver/): makes redeliveries safe.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 10, "Messaging Endpoints".
- Gregor Hohpe and Bobby Woolf, "Event-Driven Consumer", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/EventDrivenConsumer.html>
- RabbitMQ documentation, "Consumers". <https://www.rabbitmq.com/docs/consumers>
- RabbitMQ documentation, "Consumer Prefetch". <https://www.rabbitmq.com/docs/consumer-prefetch>
- RabbitMQ documentation, "Consumer Acknowledgements and Publisher Confirms". <https://www.rabbitmq.com/docs/confirms>
- Spring Integration reference documentation, "Message Endpoints". <https://docs.spring.io/spring-integration/reference/endpoint.html>
- Jakarta EE, "Jakarta Messaging" specification. <https://jakarta.ee/specifications/messaging/>
- Google Cloud, "Subscription overview", Pub/Sub documentation. <https://cloud.google.com/pubsub/docs/subscription-overview>
- Wikipedia, "Event-driven programming". <https://en.wikipedia.org/wiki/Event-driven_programming>
