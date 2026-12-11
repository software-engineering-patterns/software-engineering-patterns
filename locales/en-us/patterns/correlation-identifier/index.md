---
title: Correlation Identifier
slug: correlation-identifier
category: enterprise-integration
kind: pattern
summary: Each reply or follow-up message carries an identifier that ties it to the request or conversation it belongs to, so the receiver can match them up.
aliases:
  - Correlation ID
tags:
  - messaging
  - integration
  - request-reply
  - observability
related:
  - request-reply
  - return-address
  - aggregator
  - process-manager
  - saga
  - message-sequence
  - idempotency-key
  - distributed-tracing
---

# Correlation Identifier

## Summary

A correlation identifier is a value carried in a message header that says which earlier message, or which larger conversation, this message belongs to. In its classic form, the requestor gives every request a unique identifier and the replier copies it into the reply, so the requestor can tell which reply answers which request. The same idea scales up to tie together every message in a business transaction, which makes long asynchronous flows possible to process and to debug.

## Also known as

Correlation ID. Messaging APIs name it directly: `JMSCorrelationID` in Jakarta Messaging, `correlation-id` in the Advanced Message Queuing Protocol (AMQP), `CorrelationId` in Azure Service Bus.

## Intent

Let a requestor that has sent many requests match each reply to the request it answers, and more generally let any receiver link a message to the conversation it is part of.

## Problem

Your checkout service sends quote requests to a pricing service over a message broker, following [Request-Reply](../request-reply/). A single checkout instance has 300 quote requests in flight at peak, for 300 different shoppers. Replies arrive on the instance's reply queue in whatever order pricing finishes them, which is not the order they were sent: a cart with forty items takes longer than a cart with one. Some requests time out and their replies show up late. A few replies are duplicates, because the broker redelivered a request after a pricing instance crashed mid-way.

Each reply says "total: 258.00". Which shopper is that for? Without something in the reply that points back at the request, the checkout instance cannot know.

The problem grows beyond replies. An order goes through checkout, payment, inventory, and shipping, as a dozen messages over several minutes. When a customer calls to say the order is stuck, support searches the logs of five services. Without a shared identifier on every message in that flow, there is no way to pull the story together.

## Context and forces

- **Replies arrive out of order.** Repliers work in parallel and at different speeds, so arrival order says nothing.
- **Many conversations share one channel.** A reply queue or event stream carries messages for many requests at once.
- **Requestors must clean up.** A reply for a request that already timed out must be recognized and dropped, not mistaken for a different request's answer.
- **Conversations span many hops.** One business transaction can involve many messages and services, each of which needs to know which transaction it serves.
- **Identifiers must be unique enough.** Two requests with the same identifier cause one shopper to see another's quote.
- **Debugging asynchronous flows is hard.** With no call stack to follow, the identifiers in the messages are the only thread to pull.

## Solution

Give each request a unique identifier. The replier copies that identifier into a correlation identifier header on the reply. When a reply arrives, the requestor looks up the outstanding request by the correlation identifier and completes it.

Hohpe and Woolf describe two common choices for the value. The replier can copy the request's own message identifier into the reply's correlation identifier, or the requestor can set an explicit correlation identifier on the request, which the replier copies through. The value may also be a business key, such as an order number, when that identifies the conversation naturally. Chris Richardson's *Microservices Patterns* describes the same mechanism for asynchronous request/response between microservices: the command message carries a message identifier and a reply channel, and the reply's correlation identifier holds the request's message identifier.

Beyond simple replies, a correlation identifier can thread through a whole conversation. Every message produced while handling a message copies the incoming correlation identifier, so all messages in the business transaction share it. Many teams add a causation identifier too: the message identifier of the message that directly caused this one. Together they give you both the group (everything for order 1042) and the chain (this shipment was booked because of that payment).

The participants are:

- **Requestor or initiator**: assigns the identifier and remembers outstanding requests or conversations under it.
- **Message**: carries its own unique message identifier and, when it relates to an earlier message, a correlation identifier.
- **Replier or handler**: copies the identifier into the reply or into any messages it sends as a result.
- **Correlator**: the code that looks up state by correlation identifier: a pending-request map, an [Aggregator](../aggregator/), a [Process Manager](../process-manager/), or a [Saga](../saga/) instance.

Keep the neighbors apart. A message identifier is unique to one message; a correlation identifier links messages. An [Idempotency Key](../idempotency-key/) identifies one logical operation so that repeats can be detected, not a conversation. A [Message Sequence](../message-sequence/) uses an identifier plus a position to reassemble parts of one large message. A trace identifier in [Distributed Tracing](../distributed-tracing/) correlates technical spans for observability; a correlation identifier is part of the application's own message contract and drives behavior.

## Structure

```mermaid
sequenceDiagram
    participant C as Checkout
    participant P as Pricing
    C->>P: request A (messageId=a1)
    C->>P: request B (messageId=b2)
    P-->>C: reply (correlationId=b2)
    Note over C: pending[b2] resolved for shopper B
    P-->>C: reply (correlationId=a1)
    Note over C: pending[a1] resolved for shopper A
    P-->>C: duplicate reply (correlationId=a1)
    Note over C: no pending[a1]: drop and count
```

Checkout sends two requests and records each under its message identifier. Pricing replies to B first, copying `b2` into the correlation identifier, and checkout completes the right shopper's request. The reply to A arrives next and completes A. A duplicate reply for A finds nothing pending, so checkout drops it instead of misapplying it.

## Example

Replier-side code rarely needs more than one rule: copy the identifier. This helper builds outgoing headers from the message being handled, so that every handler propagates correlation consistently.

```typescript
export interface MessageHeaders {
  messageId: string;      // unique to this message
  correlationId: string;  // shared by the whole conversation
  causationId?: string;   // the message that caused this one
  messageType: string;
  replyTo?: string;
}

export interface Message<T = unknown> {
  headers: MessageHeaders;
  body: T;
}

export interface Broker {
  send(channel: string, message: Message): Promise<void>;
  consume(channel: string, handler: (message: Message) => Promise<void>): void;
}

// Start a new conversation, for example when an HTTP request creates an order.
export function newConversation(messageType: string, correlationId?: string): MessageHeaders {
  const messageId = crypto.randomUUID();
  return { messageId, correlationId: correlationId ?? messageId, messageType };
}

// Continue a conversation: same correlation, new message, causation points at the parent.
export function followUp(parent: MessageHeaders, messageType: string): MessageHeaders {
  return {
    messageId: crypto.randomUUID(),
    correlationId: parent.correlationId,
    causationId: parent.messageId,
    messageType,
  };
}

// Reply to a request: correlate on the request's message id.
export function replyTo(request: MessageHeaders, messageType: string): MessageHeaders {
  return {
    messageId: crypto.randomUUID(),
    correlationId: request.messageId,
    causationId: request.messageId,
    messageType,
  };
}
```

A payment handler continues the order conversation. It logs the correlation identifier with every line and passes it on to the next message.

```typescript
interface PaymentRequested { orderId: string; amountCents: number; currency: string }
interface PaymentCaptured { orderId: string; paymentId: string; amountCents: number }

interface Logger {
  info(message: string, fields: Record<string, unknown>): void;
}

declare const broker: Broker;
declare const log: Logger;
declare function capture(orderId: string, amountCents: number, currency: string): Promise<string>;

broker.consume("payments.commands", async (message) => {
  const fields = {
    correlationId: message.headers.correlationId,
    causationId: message.headers.causationId,
    messageId: message.headers.messageId,
  };
  const request = message.body as PaymentRequested;
  log.info("capturing payment", { ...fields, orderId: request.orderId });

  const paymentId = await capture(request.orderId, request.amountCents, request.currency);

  const captured: Message<PaymentCaptured> = {
    headers: followUp(message.headers, "payments.PaymentCaptured.v1"),
    body: { orderId: request.orderId, paymentId, amountCents: request.amountCents },
  };
  await broker.send("payments.events", captured);
  log.info("payment captured", { ...fields, paymentId });
});
```

An orchestrator correlates on a business key. Here the order number is the correlation identifier, so each incoming message can be routed to the right saga instance without any lookup table.

```typescript
type OrderSagaState = "awaiting-payment" | "awaiting-stock" | "completed" | "canceled";

interface SagaStore {
  load(correlationId: string): Promise<{ state: OrderSagaState } | undefined>;
  save(correlationId: string, state: OrderSagaState): Promise<void>;
}

declare const sagas: SagaStore;

// Placing an order starts a conversation whose correlation id is the order number.
const start: Message<PaymentRequested> = {
  headers: newConversation("payments.RequestPayment.v1", "ord-1042"),
  body: { orderId: "ord-1042", amountCents: 25_800, currency: "USD" },
};
await sagas.save("ord-1042", "awaiting-payment");
await broker.send("payments.commands", start);

broker.consume("orders.saga-inbox", async (message) => {
  const saga = await sagas.load(message.headers.correlationId);
  if (!saga) {
    log.info("no saga for message; dropping", { correlationId: message.headers.correlationId });
    return;
  }
  if (message.headers.messageType === "payments.PaymentCaptured.v1" && saga.state === "awaiting-payment") {
    await sagas.save(message.headers.correlationId, "awaiting-stock");
    await broker.send("inventory.commands", {
      headers: followUp(message.headers, "inventory.ReserveStock.v1"),
      body: { orderId: message.headers.correlationId },
    });
  }
});
```

Searching the logs for `ord-1042` now returns every step of that order across services, and the causation identifiers rebuild the exact chain. The pending-request map in the [Request-Reply](../request-reply/) example is the other common correlator: it follows the reply rule, where the correlation identifier is the request's message identifier.

## When to use

- A requestor has more than one request in flight on a shared reply channel, which is nearly always.
- Replies may arrive out of order, late, or more than once.
- A [Process Manager](../process-manager/), [Saga](../saga/), or [Aggregator](../aggregator/) must route incoming messages to the right instance or group.
- You need to trace a business transaction across many services and messages for support, auditing, or debugging.
- A batch of requests should have its replies grouped for a report or a summary, as when a nightly job tags each request with its run identifier.

## When to not use

- A synchronous call already ties the response to the request through the connection, as with an HTTP response. Adding a correlation header for matching adds nothing (although one for tracing may still help).
- You need to deduplicate retries of the same operation. That is an [Idempotency Key](../idempotency-key/): one key per logical operation, not per conversation.
- You need to reassemble the parts of one split message in order. Use [Message Sequence](../message-sequence/), which adds a position and a size to the identifier.
- The only goal is technical latency analysis across services. Standard trace context (for example the W3C `traceparent` header) and [Distributed Tracing](../distributed-tracing/) tooling do that better than a home-grown header.
- One-way events with no conversation to belong to. A correlation identifier on an isolated event is harmless but meaningless.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Requestors match replies regardless of order, delay, or duplication | Every handler must propagate the identifier; one forgetful handler breaks the chain |
| Lets aggregators, sagas, and process managers find their state | Business-key identifiers can collide across conversations about the same entity |
| Makes asynchronous flows searchable in logs | Random identifiers carry no meaning, so they need logging to be useful |
| Cheap: one header, supported natively by most brokers | Overlaps with tracing and idempotency keys, which confuses teams |
| Allows the reply handler to differ from the requestor | Unbounded pending-request maps leak memory if timeouts are missing |

The central tension is between a narrow and a broad meaning. Narrowly, a correlation identifier matches one reply to one request, which is precise and easy. Broadly, it labels a whole conversation, which is enormously useful for orchestration and debugging, but only if every component faithfully copies it, and only if everyone agrees what "conversation" means. Settle it explicitly: define in your message contract which header carries the conversation identifier, which carries the cause, and which carries the message's own identity, and enforce propagation in a shared helper rather than in each handler.

## Implementation notes

- **Use the broker's header.** `JMSCorrelationID`, AMQP `correlation-id`, and Service Bus `CorrelationId` are understood by tools and by filtering features such as Service Bus correlation filters.
- **Generate identifiers properly.** Use a [universally unique identifier](https://en.wikipedia.org/wiki/Universally_unique_identifier) (UUID) or another collision-resistant scheme. Counters per instance collide after restarts.
- **Choose business keys carefully.** An order number works as a conversation identifier only if each order has at most one conversation of that type at a time. Otherwise combine it with something unique, such as `ord-1042:refund-2`.
- **Remove pending entries on every path.** Success, error reply, timeout, and send failure must all clear the entry, or the map grows forever.
- **Treat unknown identifiers as normal.** Late and duplicate replies will arrive. Drop them, log them, and track the count.
- **Propagate in one place.** A helper such as `followUp` or a messaging middleware is more reliable than asking every handler author to remember.
- **Bridge to tracing.** Put the correlation identifier into log fields and span attributes, and carry trace context alongside it, so that business and technical views join up.

## Known uses

- Jakarta Messaging (formerly JMS) defines the `JMSCorrelationID` header for linking a reply to its request.
- AMQP 0-9-1 and AMQP 1.0 define `message-id` and `correlation-id` properties; the RabbitMQ remote procedure call tutorial uses `correlation_id` to match replies.
- Azure Service Bus offers a `CorrelationId` property and correlation filters that route messages by it.
- Email threading uses the `Message-ID`, `In-Reply-To`, and `References` headers defined in RFC 5322 to link replies to the messages they answer.
- Messaging frameworks such as NServiceBus and MassTransit propagate conversation and correlation identifiers automatically across message handlers.

## Related patterns

- [Request-Reply](../request-reply/): the exchange in which correlation identifiers match replies to requests.
- [Return Address](../return-address/): tells the replier where to send the reply; correlation tells the requestor which request it answers.
- [Aggregator](../aggregator/): groups related messages by correlation identifier before combining them.
- [Process Manager](../process-manager/): uses correlation to route messages to the right process instance.
- [Saga](../saga/): correlates participant replies and events to the right saga instance.
- [Message Sequence](../message-sequence/): uses an identifier plus a position to reassemble a split message.
- [Idempotency Key](../idempotency-key/): identifies one operation for deduplication, a different job from correlation.
- [Distributed Tracing](../distributed-tracing/): correlates technical spans across services for observability.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Correlation Identifier", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CorrelationIdentifier.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, chapter 3 (asynchronous request/response) and chapter 4 (sagas). <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Distributed tracing", microservices.io. <https://microservices.io/patterns/observability/distributed-tracing.html>
- Gregor Hohpe, "Your Coffee Shop Doesn't Use Two-Phase Commit", 2005. Shows correlation in an everyday asynchronous process. <https://www.enterpriseintegrationpatterns.com/ramblings/18_starbucks.html>
- Microsoft, "Messages, payloads, and serialization", Azure Service Bus documentation, including message routing and correlation. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-messages-payloads>
- W3C, "Trace Context", W3C Recommendation. <https://www.w3.org/TR/trace-context/>
- RabbitMQ, "Remote procedure call (RPC)" tutorial (JavaScript). <https://www.rabbitmq.com/tutorials/tutorial-six-javascript>
- P. Resnick (editor), RFC 5322, "Internet Message Format", IETF, 2008. Defines `Message-ID`, `In-Reply-To`, and `References`. <https://www.rfc-editor.org/rfc/rfc5322>
