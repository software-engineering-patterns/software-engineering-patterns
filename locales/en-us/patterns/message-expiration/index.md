---
title: Message Expiration
slug: message-expiration
category: enterprise-integration
kind: pattern
summary: Stamp a message with the time after which it is no longer useful, so the messaging system or the receiver discards it instead of acting on stale data.
aliases:
  - Message Time-to-Live
  - Message TTL
tags:
  - messaging
  - integration
  - freshness
  - time-to-live
related:
  - dead-letter-channel
  - message
  - timeout
  - deadline-propagation
  - request-reply
  - invalid-message-channel
  - queue-based-load-leveling
  - idempotent-receiver
---

# Message Expiration

## Summary

Message Expiration attaches a lifetime to a message: either a duration, the message's [time to live](https://en.wikipedia.org/wiki/Time_to_live) (TTL), or an absolute expiry timestamp. If the message has not been consumed by then, the messaging system drops it or moves it to a [Dead Letter Channel](../dead-letter-channel/), and a careful receiver also refuses to act on it. The point is to stop stale messages from triggering actions that no longer make sense.

## Also known as

Message Time-to-Live, Message TTL, absolute expiry time.

## Intent

Let the sender state how long a message stays meaningful, so that late delivery degrades into a clean, observable discard instead of a wrong action.

## Problem

A ride-hailing platform sends a "trip offer" command to a driver's app through a queue: a passenger two blocks away wants a ride, accept within 20 seconds. One evening the push notification service backs up for four minutes. When it recovers, it drains the queue at full speed, and hundreds of drivers receive offers for passengers who already got a car, canceled, or walked away. Drivers accept, drive to empty corners, and the support queue fills up.

Nothing was lost; that was the problem. [Message-oriented middleware](https://en.wikipedia.org/wiki/Message-oriented_middleware) is built for [Guaranteed Delivery](../guaranteed-delivery/): it holds messages until someone takes them, however long that is. For many messages that is exactly right. An invoice is still an invoice tomorrow. But a quote, an offer, a one-time code, a cache invalidation, or a "user is typing" indicator has a shelf life. Delivered late, it is worse than not delivered at all, because the receiver cannot tell a fresh message from a stale one unless the message says so.

## Context and forces

- **Queues absorb delays on purpose.** Buffering through outages is one of the main reasons to use messaging, and it guarantees that some messages will be old when they arrive.
- **Value decays with time.** Some messages lose value gradually (a stock quote), others drop to zero or below at a cliff (an offer that has expired).
- **Only the sender knows the shelf life.** The receiver sees a message, not the business context that says "this matters for 20 seconds".
- **Clocks disagree.** Sender, broker, and receiver clocks drift, so an absolute timestamp is only as good as clock synchronization.
- **Silent drops hide trouble.** If expired messages vanish without a trace, nobody notices that a consumer has been four minutes behind all evening.
- **Backlogs need relief.** After an outage, processing a mountain of obsolete messages delays the fresh ones behind them.

## Solution

Have the sender set an expiration on each message whose value is time-bound, and make both the infrastructure and the receiver honor it.

- **Sender**: sets either a relative TTL ("valid for 20 seconds") or an absolute expiry ("valid until 18:04:12Z"). Brokers that accept a TTL convert it to an absolute time when the message is sent.
- **Messaging system**: discards messages that expire before delivery, or moves them to a dead letter channel so that someone can see they expired.
- **Receiver**: checks the expiry again on receipt, because brokers may not expire every message promptly, and because the message may expire while it waits in the consumer's own prefetch buffer or in-process queue.
- **Dead letter channel or metric**: records expirations, so that a rise in expired messages becomes an alert rather than a mystery.

Expiration answers "is this message still worth processing?". It does not answer "how long should the sender wait for a reply?"; that is a [Timeout](../timeout/) on the sender's side, often set to the same value. In a [Request-Reply](../request-reply/) exchange, the two belong together: if the requester stops waiting after 5 seconds, the request should expire after 5 seconds too, so the replier does not do work that nobody will read.

## Structure

```mermaid
flowchart LR
    S[Sender] -->|"message, expires 18:04:12Z"| Q[(Channel)]
    Q -->|delivered before expiry| R[Receiver]
    Q -->|expired in channel| DLC[(Dead Letter Channel)]
    R -->|expired on receipt| DROP[Discard and count]
    R -->|still fresh| H[Business handler]
```

The sender stamps an expiry. While the message waits in the channel, the broker may expire it and route it to a dead letter channel. If the broker delivers it, the receiver checks the expiry once more before calling the business logic, and records any late discards. Fresh messages flow through untouched.

## Example

The dispatch service publishes driver offers with an absolute expiry header. The consumer in the notification service checks expiry before pushing to the driver's phone, tolerating a small amount of clock skew.

```typescript
import { randomUUID } from "node:crypto";

interface MessageHeaders {
  messageId: string;
  type: string;
  createdAt: string; // ISO 8601
  expiresAt?: string; // ISO 8601; absent means "never expires"
}

interface Message<T> {
  headers: MessageHeaders;
  body: T;
}

interface TripOffer {
  offerId: string;
  driverId: string;
  pickup: { lat: number; lng: number };
  fareCents: number;
}

interface Producer {
  send(queue: string, message: Message<unknown>, options?: { ttlMs?: number }): Promise<void>;
}

export async function offerTrip(producer: Producer, offer: TripOffer, validForMs = 20_000): Promise<void> {
  const now = Date.now();
  const message: Message<TripOffer> = {
    headers: {
      messageId: randomUUID(),
      type: "dispatch.trip-offer",
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + validForMs).toISOString(),
    },
    body: offer,
  };
  // Pass the TTL to the broker too, so it can drop the message while it waits in the queue.
  await producer.send("driver-notifications", message, { ttlMs: validForMs });
}
```

The consumer side wraps the business handler in an expiry check. It is a small, reusable decorator, so every consumer applies the same rule.

```typescript
type Handler<T> = (message: Message<T>) => Promise<void>;

interface ExpiryOptions {
  clockSkewToleranceMs: number;
  now?: () => number;
  onExpired: (message: Message<unknown>, lateByMs: number) => Promise<void>;
}

export function rejectExpired<T>(handler: Handler<T>, options: ExpiryOptions): Handler<T> {
  const now = options.now ?? Date.now;
  return async (message) => {
    const { expiresAt } = message.headers;
    if (expiresAt) {
      const expiry = Date.parse(expiresAt);
      if (Number.isNaN(expiry)) throw new Error(`Unparseable expiresAt: ${expiresAt}`);
      const lateBy = now() - expiry - options.clockSkewToleranceMs;
      if (lateBy > 0) {
        await options.onExpired(message, lateBy);
        return; // acknowledge and drop: retrying an expired message never helps
      }
    }
    await handler(message);
  };
}

// Usage in the notification service
const handleOffer = rejectExpired<TripOffer>(
  async ({ body }) => {
    await pushToDriver(body.driverId, {
      title: "New trip nearby",
      offerId: body.offerId,
      fareCents: body.fareCents,
    });
  },
  {
    clockSkewToleranceMs: 500,
    onExpired: async (message, lateByMs) => {
      metrics.increment("messages.expired", { type: message.headers.type });
      if (lateByMs > 60_000) console.warn(`Offer ${message.headers.messageId} arrived ${lateByMs} ms late`);
      await deadLetters.send("driver-notifications.expired", message);
    },
  },
);

consume("driver-notifications", handleOffer);

declare function pushToDriver(driverId: string, payload: Record<string, unknown>): Promise<void>;
declare function consume<T>(queue: string, handler: Handler<T>): void;
declare const metrics: { increment(name: string, tags: Record<string, string>): void };
declare const deadLetters: { send(queue: string, message: Message<unknown>): Promise<void> };
```

Two choices are worth copying. The expired message is acknowledged, not rejected for redelivery, since redelivering it can only make it older. And the expiry check happens immediately before the side effect, not when the message is first pulled from the broker, because a busy consumer can hold a prefetched message long enough for it to expire.

## When to use

- The message represents an offer, quote, bid, or reservation hold with a business deadline.
- The message is a request whose requester will have given up after a known time.
- The message carries a snapshot (a price, a location, a status) that is superseded by newer messages, so an old copy is noise.
- After an outage, you want the backlog to shrink by itself instead of replaying obsolete work.
- The message triggers a user-facing notification that would confuse or annoy if delivered late.

## When to not use

- The message records a fact that stays true, such as "order 1182 was placed" or "payment captured". Expiring it loses data that other systems depend on.
- The message is a command that must eventually run, such as "issue refund". Use [Guaranteed Delivery](../guaranteed-delivery/), retries, and alerting instead.
- You are trying to fix a slow consumer. Expiration hides the symptom; scale or fix the consumer, and consider [Queue-Based Load Leveling](../queue-based-load-leveling/) or backpressure.
- Clocks between sender and receiver are unreliable and the lifetime is so short (tens of milliseconds) that skew dominates it.
- You want to limit how long data is stored for compliance. Use retention policies on the channel and storage, which apply to all messages, rather than per-message TTL.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Prevents actions based on stale data | Messages are deliberately thrown away; a wrong TTL loses real work |
| Backlogs after an outage shrink on their own | Depends on reasonably synchronized clocks |
| The sender, who knows the business deadline, sets it | Brokers differ in when and how reliably they expire messages |
| Expired messages can feed a dead letter channel for visibility | Silent expiry without metrics hides consumer lag |
| Requesters and repliers can agree on the same deadline | Adds a header every producer and consumer must honor consistently |

The central tension is between freshness and completeness. Messaging is usually chosen because it does not lose things; expiration intentionally loses things. That is correct only when a late message is worth less than no message. Set TTLs from the business deadline, not from a guess about how fast consumers are, and always count expirations. If the count is ever more than occasional, the TTL is not your problem: your consumers are too slow.

## Implementation notes

- **Prefer absolute expiry on the wire.** A relative TTL is ambiguous once a message has been copied, bridged, or retried, because nobody knows when the clock started. Convert to an absolute timestamp at the sender.
- **Know your broker's semantics.** Some brokers expire messages only when they reach the head of the queue, so expired messages can occupy space behind a slow consumer. Some move expired messages to a dead letter destination only if you enable it. Read the documentation for your broker rather than assuming.
- **Check again in the consumer.** Broker expiry is a best effort optimization. The consumer check is the guarantee.
- **Allow for [clock skew](https://en.wikipedia.org/wiki/Clock_skew).** Keep servers synchronized with NTP and add a small tolerance, measured in hundreds of milliseconds, to the comparison.
- **Do not retry expired messages.** Acknowledge them and record them. An expired message bouncing between retry and dead letter queues is pure waste.
- **Propagate deadlines.** If processing a message calls downstream services, pass the remaining time along, as in [Deadline Propagation](../deadline-propagation/), so the whole chain stops when the message stops mattering.
- **Test with an injectable clock.** The `now` option in the example makes "this message is 25 seconds old" a one-line test setup.

## Known uses

- JMS lets a producer set a time to live; the provider computes the `JMSExpiration` header from it and should not deliver the message after that time.
- AMQP 1.0 defines a `ttl` field in the message header and an `absolute-expiry-time` field in the message properties.
- RabbitMQ supports per-queue and per-message TTL, and can dead-letter expired messages through a dead letter exchange.
- Azure Service Bus gives every message a time to live, and can move expired messages to the entity's dead-letter subqueue when dead-lettering on expiration is enabled.
- DNS records and IP packets use the same idea under the name TTL: a resolver stops trusting a cached record after its TTL, and routers drop packets whose hop count reaches zero.

## Related patterns

- [Dead Letter Channel](../dead-letter-channel/): the place expired messages go when you want to inspect them.
- [Invalid Message Channel](../invalid-message-channel/): for messages that are malformed, as opposed to merely late.
- [Timeout](../timeout/): the sender-side limit on waiting; expiration is the message-side limit on usefulness.
- [Deadline Propagation](../deadline-propagation/): carries the same deadline through synchronous downstream calls.
- [Request-Reply](../request-reply/): requests should expire when the requester stops waiting.
- [Guaranteed Delivery](../guaranteed-delivery/): the opposite default, keeping messages until they are consumed.
- [Queue-Based Load Leveling](../queue-based-load-leveling/): buffers work on purpose; expiration decides which buffered work still matters.
- [Message](../message/): expiry is one of the standard header fields a message may carry.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> Introduces Message Expiration among the message construction patterns.
- Gregor Hohpe, "Message Expiration", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageExpiration.html>
- Jakarta Messaging 3.1 specification, Eclipse Foundation. Defines message time to live and the `JMSExpiration` header. <https://jakarta.ee/specifications/messaging/3.1/>
- OASIS, *Advanced Message Queuing Protocol (AMQP) Version 1.0*, Part 3: Messaging, 2012. <https://docs.oasis-open.org/amqp/core/v1.0/os/amqp-core-messaging-v1.0-os.html>
- RabbitMQ documentation, "Time-to-Live and Expiration". <https://www.rabbitmq.com/docs/ttl>
- RabbitMQ documentation, "Dead Letter Exchanges". <https://www.rabbitmq.com/docs/dlx>
- Microsoft, "Message expiration (Time to Live)", Azure Service Bus documentation. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-expiration>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Wikipedia, "Time to live". <https://en.wikipedia.org/wiki/Time_to_live>
