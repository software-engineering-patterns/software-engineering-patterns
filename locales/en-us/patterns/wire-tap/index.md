---
title: Wire Tap
slug: wire-tap
category: enterprise-integration
kind: pattern
summary: Copy every message on a channel to a second channel for inspection, without changing what the original receiver gets.
aliases:
  - Tap
  - Message tap
tags:
  - messaging
  - system-management
  - monitoring
  - debugging
related:
  - detour
  - message-store
  - recipient-list
  - point-to-point-channel
  - publish-subscribe-channel
  - control-bus
  - message-history
  - interceptor
---

# Wire Tap

## Summary

A Wire Tap sits on a message channel and sends each message it receives to two places: the original destination and a secondary channel. The main flow continues unchanged, while the copy goes to a monitor, an audit log, a debugger, or an analytics system. It is the messaging equivalent of a [network tap](https://en.wikipedia.org/wiki/Network_tap): you get to see the traffic without becoming part of it.

## Also known as

Tap or message tap. In HTTP infrastructure the closely related idea of copying live requests to another service is called traffic mirroring or shadowing.

## Intent

Inspect, record, or analyze the messages that flow across a channel, especially a point-to-point channel, without consuming them away from their intended receiver and without changing the sender or the receiver.

## Problem

Your order service sends `OrderPlaced` document messages over a [Point-to-Point Channel](../point-to-point-channel/) to the fulfillment service. A point-to-point channel guarantees that exactly one consumer gets each message, which is exactly what you want for fulfillment. Now three new needs arrive at once. Compliance wants every order recorded in an audit store. The data team wants order events in the analytics pipeline. And an engineer chasing a bug wants to see the raw messages for an hour.

If any of them simply attach a consumer to the queue, they become a competing consumer: each message goes either to fulfillment or to the new consumer, never both. Half the orders stop shipping. Changing the order service to publish a second copy works, but it ties the sender to every new observer and puts a second send (with its own failure modes) into the critical path. Changing fulfillment to forward copies mixes an unrelated responsibility into a service that should only ship orders.

You need a way to get a copy of each message off the channel without stealing it from the receiver and without touching either end.

## Context and forces

- **Point-to-point channels deliver each message once.** Any additional consumer competes for messages rather than observing them.
- **Senders and receivers should stay unaware of observers.** Monitoring needs come and go faster than business code changes.
- **Observation must not hurt the main flow.** A slow or broken audit store must not delay or fail order fulfillment.
- **Copies have a cost.** Every tapped message doubles some traffic and storage, and copies of sensitive data spread that data further.
- **Ordering and completeness expectations differ.** Debugging can tolerate drops; compliance auditing usually cannot.
- **Taps are often temporary.** You want to add one for an investigation and remove it afterward, safely.

## Solution

Insert a small component into the channel that reads each incoming message and publishes it, unmodified, to two output channels: the primary channel, which the original receiver now consumes from, and a secondary tap channel. Hohpe and Woolf describe it as a fixed [Recipient List](../recipient-list/) with exactly two outputs.

To insert the tap you add one channel: the sender keeps publishing to the original channel, the tap consumes from it, and the receiver is pointed at the tap's primary output. Because all inspection logic lives behind the tap channel, the tap itself is generic and can be reused on any channel.

The participants are:

- **Input channel**: where the sender publishes, unchanged.
- **Wire tap**: consumes each message and forwards it to both outputs.
- **Primary output**: the channel the original receiver now reads.
- **Tap channel**: where copies go; often a [Publish-Subscribe Channel](../publish-subscribe-channel/) so that several observers can share one tap.
- **Observers**: auditors, a [Message Store](../message-store/), debuggers, analytics loaders.

If the channel is already publish-subscribe, you usually do not need a tap at all: add another subscriber. The Wire Tap is for channels whose semantics would otherwise make an observer compete with the receiver.

## Structure

```mermaid
flowchart LR
    O[Order service] --> IN[(orders.placed)]
    IN --> W[Wire Tap]
    W --> MAIN[(orders.placed.primary)]
    MAIN --> F[Fulfillment service]
    W -. copy .-> TAP[(orders.placed.tap)]
    TAP --> A[Audit store]
    TAP --> D[Analytics loader]
    CB[Control Bus] -. enable / sample rate .-> W
```

The order service publishes as before. The tap forwards each message to `orders.placed.primary` first, then sends a copy to `orders.placed.tap`, a publish-subscribe channel with two subscribers. Fulfillment reads from the primary channel and sees the same messages it always did. A [Control Bus](../control-bus/) can turn the copy on and off or change a sampling rate without redeploying.

## Example

This TypeScript wire tap forwards to the primary channel first and treats the copy as best effort, so a broken observer cannot hold up orders. A filter and sampling rate limit what gets copied, and a redaction function removes data observers should not see.

```typescript
interface Message<T> {
  id: string;
  headers: Record<string, string>;
  body: T;
}

interface Channel<T> {
  send(message: Message<T>): Promise<void>;
}

interface OrderPlaced {
  orderId: string;
  customerId: string;
  email: string;
  lines: { sku: string; quantity: number; priceCents: number }[];
  totalCents: number;
}

interface WireTapOptions<T> {
  enabled: () => boolean;
  sampleRate: () => number; // 0..1
  include?: (message: Message<T>) => boolean;
  redact?: (body: T) => T;
  onTapFailure?: (error: unknown, message: Message<T>) => void;
}

export class WireTap<T> {
  private copied = 0;
  private tapFailures = 0;

  constructor(
    private readonly primary: Channel<T>,
    private readonly tap: Channel<T>,
    private readonly options: WireTapOptions<T>,
  ) {}

  async receive(message: Message<T>): Promise<void> {
    // The main flow comes first and its failure is the caller's failure.
    await this.primary.send(message);

    if (!this.shouldCopy(message)) return;
    const copy: Message<T> = {
      id: message.id,
      headers: { ...message.headers, "x-tapped-at": new Date().toISOString() },
      body: this.options.redact ? this.options.redact(structuredClone(message.body)) : structuredClone(message.body),
    };
    // Fire and forget: never let the observer slow down or fail the primary path.
    this.tap.send(copy).then(
      () => { this.copied++; },
      (error: unknown) => {
        this.tapFailures++;
        this.options.onTapFailure?.(error, message);
      },
    );
  }

  get stats(): { copied: number; tapFailures: number } {
    return { copied: this.copied, tapFailures: this.tapFailures };
  }

  private shouldCopy(message: Message<T>): boolean {
    if (!this.options.enabled()) return false;
    if (this.options.include && !this.options.include(message)) return false;
    return Math.random() < this.options.sampleRate();
  }
}
```

Wiring the tap into the order flow. The tap configuration lives in a small settings object that a control agent can change at runtime.

```typescript
declare const fulfillmentChannel: Channel<OrderPlaced>; // orders.placed.primary
declare const tapChannel: Channel<OrderPlaced>;         // orders.placed.tap (publish-subscribe)
declare function consume(queue: string, handler: (m: Message<OrderPlaced>) => Promise<void>): void;

const tapSettings = { enabled: true, sampleRate: 1.0 };

const orderTap = new WireTap<OrderPlaced>(fulfillmentChannel, tapChannel, {
  enabled: () => tapSettings.enabled,
  sampleRate: () => tapSettings.sampleRate,
  redact: (order) => ({ ...order, email: "redacted" }),
  onTapFailure: (error, message) =>
    console.warn(JSON.stringify({ event: "wire-tap-failed", id: message.id, error: String(error) })),
});

consume("orders.placed", (message) => orderTap.receive(message));
```

The primary send is awaited and the tap send is not. If the primary send fails, the error propagates and the broker redelivers the message, which may produce a duplicate copy on the tap channel, so observers should be idempotent too (see [Idempotent Receiver](../idempotent-receiver/)). If the tap send fails, the order still ships and the failure is counted and logged. For compliance auditing, where a missing copy is unacceptable, you would await both sends inside one broker transaction instead and accept that an audit outage pauses orders. That choice is a business decision, not a technical detail.

## When to use

- You need to observe traffic on a [Point-to-Point Channel](../point-to-point-channel/) without competing with its consumer.
- You want to feed an audit log, [Message Store](../message-store/), or analytics system from live traffic without changing senders or receivers.
- You are debugging a production flow and need to see real messages for a while.
- You want to test a new consumer version against live traffic by feeding it copies, with its outputs discarded.
- Several observers need the same copy; one tap feeding a publish-subscribe channel serves them all.

## When to not use

- The channel is already a [Publish-Subscribe Channel](../publish-subscribe-channel/) or a log such as a Kafka topic with consumer groups. Add a subscriber or a new consumer group; a tap adds a hop for nothing.
- You need to change, block, or reroute messages. A tap only copies. Use a [Detour](../detour/), which can send messages through extra processing steps.
- You need to know which components a message passed through. A tap shows one point in the flow; [Message History](../message-history/) or [Distributed Tracing](../distributed-tracing/) records the whole path.
- The messages contain data that must not leave a controlled boundary, and you cannot redact it reliably.
- Latency budgets are so tight that even one extra hop on the main path is unacceptable. Use broker-level mirroring or tracing features instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Observers see every message without stealing it from the receiver | Adds one hop and one channel to the main path |
| Sender and receiver need no changes | Copies spread sensitive data to more places |
| Generic and reusable on any channel | Doubles traffic for tapped channels, which costs throughput and storage |
| Easy to add and remove, especially under Control Bus control | Best-effort taps can silently miss messages; reliable taps couple the main flow to observers |
| Natural feed for audit, analytics, and message stores | Inserting the tap means re-pointing the receiver, which is a deployment change |

The central tension is between isolation and completeness. A tap that never blocks the main flow (fire and forget, as in the example) protects fulfillment from a slow auditor, but it can drop copies. A tap that guarantees every copy (sending both in one transaction) gives auditors a complete record, but now an audit outage stops orders. Decide per tap which side matters more, write that decision down, and measure it: count copies made and copies failed, and alert when they diverge.

## Implementation notes

- **Forward primary first.** Send to the primary channel before the tap, so a failing tap cannot delay or block the main message.
- **Copy, do not share.** Clone the message before handing it to the tap so an observer cannot mutate what the receiver sees, especially in in-process implementations.
- **Redact at the tap.** Strip or mask personal and payment data before it reaches observers that do not need it.
- **Mark copies.** A header such as `x-tapped-at` keeps observers from treating copies as originals and helps if a copy is ever accidentally routed back into the main flow.
- **Sample when volume is high.** A debugging tap rarely needs every message; a sampling rate controlled at runtime keeps costs bounded.
- **Inserting a tap is a topology change.** Plan it like one: deploy the tap and primary channel first, then switch the receiver to the new channel, then verify no messages remain on the old path.

## Known uses

- Apache Camel's Wire Tap EIP sends a copy of the exchange to a tap endpoint on a separate thread, so the original route is not blocked.
- Spring Integration provides a `WireTap` channel interceptor, including conditional and global wire taps that apply to many channels by name pattern.
- RabbitMQ's Firehose tracer publishes a copy of every message passing through a virtual host to a dedicated exchange.
- Envoy's tap filter and Istio's traffic mirroring copy HTTP traffic to another destination, the request-response analog of the pattern.
- Network engineers use hardware [port mirroring](https://en.wikipedia.org/wiki/Port_mirroring) and network taps for the same purpose at the packet level.

## Related patterns

- [Detour](../detour/): reroutes messages through extra steps that may change or block them; a Wire Tap only copies.
- [Recipient List](../recipient-list/): the general pattern; a Wire Tap is a fixed recipient list with two outputs.
- [Message Store](../message-store/): the most common consumer of a tap, keeping messages for later analysis.
- [Point-to-Point Channel](../point-to-point-channel/): the channel type that makes a tap necessary.
- [Publish-Subscribe Channel](../publish-subscribe-channel/): makes a tap unnecessary for observation, and is often used as the tap channel itself.
- [Control Bus](../control-bus/): switches taps on and off and adjusts sampling at runtime.
- [Message History](../message-history/): records the path of a message, where a tap shows the traffic at one point.
- [Interceptor](../interceptor/): the in-process mechanism many frameworks use to implement a tap on a channel.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 11, "System Management", introduces Wire Tap. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Wire Tap", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/WireTap.html>
- Apache Camel documentation, "Wire Tap". <https://camel.apache.org/components/latest/eips/wireTap-eip.html>
- Spring Integration reference documentation, "Configuring Message Channels", including the Wire Tap section. <https://docs.spring.io/spring-integration/reference/channel/configuration.html>
- RabbitMQ documentation, "Firehose Tracer". <https://www.rabbitmq.com/docs/firehose>
- Istio documentation, "Mirroring". <https://istio.io/latest/docs/tasks/traffic-management/mirroring/>
- Envoy documentation, "Tap" HTTP filter. <https://www.envoyproxy.io/docs/envoy/latest/configuration/http/http_filters/tap_filter>
- Wikipedia, "Network tap". <https://en.wikipedia.org/wiki/Network_tap>
