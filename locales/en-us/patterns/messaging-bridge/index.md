---
title: Messaging Bridge
slug: messaging-bridge
category: enterprise-integration
kind: pattern
summary: Connect two separate messaging systems with a component that consumes messages from channels in one and republishes them, unchanged, to matching channels in the other.
aliases:
  - Message bridge
  - Broker bridge
  - Shovel
tags:
  - messaging
  - integration
  - migration
  - hybrid-cloud
related:
  - channel-adapter
  - message-translator
  - message-broker
  - guaranteed-delivery
  - idempotent-receiver
  - dead-letter-channel
  - competing-consumers
  - circuit-breaker
---

# Messaging Bridge

## Summary

A Messaging Bridge links two messaging systems that cannot talk to each other. It subscribes to selected channels in one system and republishes each message to a corresponding channel in the other, preserving the payload and identity. Applications on each side keep using their own messaging system and do not know the bridge exists. Bridges are a staple of mergers, hybrid cloud setups, and gradual migrations from one broker to another.

## Also known as

Message bridge, broker bridge. RabbitMQ calls its built-in bridging tool a "shovel," and the term is sometimes used generically.

## Intent

Let applications connected to different messaging systems exchange messages as if they shared one, without changing either application and without forcing everyone onto a single product.

## Problem

A logistics company acquires a smaller competitor. The parent company's services run on a cloud message broker. The acquired company runs its depot software on an on-premises broker of a different make, using a different protocol, inside its own data center.

The business wants the depots to receive dispatch orders from the parent's routing service, and wants the parent's tracking service to receive the depots' parcel scan events. Each side is a working system with its own deployment, its own operations team, and no budget for a rewrite.

The tempting shortcut is to have the routing service call an HTTP endpoint in the depot system. That means changing both systems, hosting and securing new endpoints, and writing retry logic for a flaky site-to-site link, all to replace something messaging already does well. The other shortcut, moving every depot application onto the parent's broker at once, is a big-bang migration with a big-bang risk.

What both sides already agree on is messaging. They just have two separate messaging systems, and a message on one is invisible to the other.

## Context and forces

- **Messaging systems do not interoperate by default.** Different products use different protocols, client libraries, addressing schemes, and header conventions. Even standards such as [AMQP](https://en.wikipedia.org/wiki/Advanced_Message_Queuing_Protocol) have incompatible versions.
- **Applications should not change.** Each side is tested and deployed against its own broker.
- **Reliability must survive the crossing.** Both sides may offer at-least-once delivery; the bridge must not become the weak link that loses messages in between.
- **Features differ.** Maximum message size, header types, sessions, ordering, scheduled delivery, and transactions vary between products.
- **Links between sites are unreliable.** The bridge must keep working through network partitions and catch up afterward.
- **Migration happens in stages.** You want to move consumers one at a time while messages still flow between old and new.

## Solution

Run a bridge: a process (or a broker feature) connected to both messaging systems at once. For each bridged route, it consumes messages from a source channel in system A and publishes them to a target channel in system B. It does not interpret or transform the business payload. It maps only what must be mapped, such as header names and destination addresses.

The participants are:

- **Source messaging system** and **target messaging system**: two independent brokers, possibly different products.
- **Bridge**: holds a consumer on the source and a producer on the target. It may run several instances as [Competing Consumers](../competing-consumers/) for throughput and availability.
- **Route table**: the configured pairs of channels to bridge, such as `dispatch.orders` in the cloud to `DEPOT.DISPATCH.IN` on premises.
- **Header mapping**: copies message identifiers, correlation identifiers, content types, and custom headers into the target system's equivalents.
- **Bridge error channel**: where messages go if the target cannot accept them at all (too large, unsupported header), so they are not lost.

Two common topologies exist. In the first, senders address a dedicated "bridge queue" in their own broker, and the bridge forwards from it. In the second, the bridge maintains a shadow queue in one system for each real destination in the other, so senders address what looks like the real destination and never know a bridge is involved. The second is friendlier to migrations: when a consumer moves to the new broker, you change only bridge configuration.

Draw the boundaries with nearby patterns carefully. A [Channel Adapter](../channel-adapter/) connects one messaging system to an *application* that does not speak messaging; a bridge connects one messaging system to *another messaging system*. A [Message Translator](../message-translator/) changes a message's format; a bridge deliberately does not, and if formats differ you add a translator on one side. A [Message Broker](../message-broker/) routes messages to destinations based on rules and content; a bridge simply connects fixed pairs of channels across systems.

## Structure

```mermaid
flowchart LR
    subgraph Cloud[Cloud broker]
        RS[Routing service] --> DQ[(dispatch.orders)]
        SQ[(parcel.scans)] --> TS[Tracking service]
    end
    subgraph Bridge[Messaging bridge, N instances]
        F1[Forward: dispatch.orders to DEPOT.DISPATCH.IN]
        F2[Forward: DEPOT.SCANS.OUT to parcel.scans]
        ERR[(bridge.errors)]
    end
    subgraph OnPrem[On-premises broker]
        DI[(DEPOT.DISPATCH.IN)] --> DP[Depot software]
        DP --> DO[(DEPOT.SCANS.OUT)]
    end
    DQ --> F1 --> DI
    DO --> F2 --> SQ
    F1 -.-> ERR
    F2 -.-> ERR
```

The routing service publishes dispatch orders to its own broker as always. The bridge consumes them, publishes each one to the on-premises queue, and acknowledges the source only after the target has confirmed. Depot software consumes from its local queue and publishes scan events locally, which the bridge forwards to the cloud in the opposite direction. Messages that the target cannot accept go to the bridge's error channel with an explanation.

## Example

The bridge below works against two transport interfaces, so the same code can bridge any pair of brokers. It preserves the message identifier for downstream deduplication, stamps a hop header to stop messages from looping between two bidirectional routes, checks the target's size limit, and pauses a route while the target is unhealthy instead of churning through retries.

```typescript
interface BridgedMessage {
  id: string;
  body: Uint8Array;
  headers: Record<string, string>;
}

interface SourceTransport {
  consume(channel: string, handler: (message: BridgedMessage) => Promise<"ack" | "retry">): () => Promise<void>;
}

interface TargetTransport {
  readonly maxMessageBytes: number;
  publish(channel: string, message: BridgedMessage): Promise<void>; // resolves after the broker confirms
}

interface Route {
  name: string;
  from: string;
  to: string;
}

export class MessagingBridge {
  private readonly stoppers: (() => Promise<void>)[] = [];

  constructor(
    private readonly bridgeId: string,
    private readonly source: SourceTransport,
    private readonly target: TargetTransport,
    private readonly errorChannel: string,
    private readonly log: (entry: Record<string, unknown>) => void,
  ) {}

  start(routes: Route[]): void {
    for (const route of routes) {
      let pausedUntil = 0;
      const stop = this.source.consume(route.from, async (message) => {
        if (Date.now() < pausedUntil) return "retry";

        const hops = (message.headers["x-bridge-hops"] ?? "").split(",").filter(Boolean);
        if (hops.includes(this.bridgeId)) {
          this.log({ level: "warn", event: "loop-dropped", route: route.name, messageId: message.id });
          return "ack"; // this message already crossed this bridge once
        }

        const forwarded: BridgedMessage = {
          id: message.id, // same id on both sides: receivers can dedupe
          body: message.body,
          headers: {
            ...message.headers,
            "x-bridge-hops": [...hops, this.bridgeId].join(","),
            "x-bridge-source": route.from,
          },
        };

        if (message.body.byteLength > this.target.maxMessageBytes) {
          await this.target.publish(this.errorChannel, {
            ...forwarded,
            headers: { ...forwarded.headers, "x-bridge-error": `body exceeds ${this.target.maxMessageBytes} bytes` },
          });
          return "ack";
        }

        try {
          await this.target.publish(route.to, forwarded);
          return "ack";
        } catch (error) {
          // Infrastructure failure on the far side: back off without burning delivery attempts.
          pausedUntil = Date.now() + 15_000;
          this.log({ level: "error", event: "target-unavailable", route: route.name, error: String(error) });
          return "retry";
        }
      });
      this.stoppers.push(stop);
    }
  }

  async stop(): Promise<void> {
    await Promise.all(this.stoppers.map((stop) => stop()));
  }
}
```

Wiring it up for the acquisition scenario takes one bridge per direction, because each direction has a different source and target.

```typescript
declare function connectCloudBroker(): Promise<SourceTransport & TargetTransport>;
declare function connectDepotBroker(): Promise<SourceTransport & TargetTransport>;

const [cloud, depot] = await Promise.all([connectCloudBroker(), connectDepotBroker()]);
const log = (entry: Record<string, unknown>) => console.log(JSON.stringify(entry));

const toDepot = new MessagingBridge("bridge-dc1", cloud, depot, "BRIDGE.ERRORS", log);
toDepot.start([{ name: "dispatch-orders", from: "dispatch.orders", to: "DEPOT.DISPATCH.IN" }]);

const toCloud = new MessagingBridge("bridge-dc1", depot, cloud, "bridge.errors", log);
toCloud.start([{ name: "parcel-scans", from: "DEPOT.SCANS.OUT", to: "parcel.scans" }]);

process.once("SIGTERM", async () => {
  await Promise.all([toDepot.stop(), toCloud.stop()]);
});
```

Because the bridge acknowledges the source only after the target confirms, a crash between the two steps sends the message again. That is at-least-once delivery across the bridge, and it is why receivers on both sides should be [Idempotent Receivers](../idempotent-receiver/) keyed on the preserved message identifier.

## When to use

- Two organizations, or two parts of one, run different messaging products and need to exchange messages without either rewriting.
- You are migrating from one broker to another and want to move producers and consumers one at a time while traffic keeps flowing.
- You extend an on-premises system with cloud-hosted components, and each side should keep its local broker for latency and resilience.
- Sites are connected by an unreliable link, and you want each site to keep working locally and catch up when the link returns.
- A legacy application can only speak to an old broker, and new services should not have to.

## When to not use

- When an application, not a messaging system, is on the other side. Use a [Channel Adapter](../channel-adapter/).
- When the two sides need a synchronous request and an immediate reply. A bridge adds asynchronous hops and latency.
- When an application depends on a broker feature the other side cannot reproduce, such as distributed transactions, strict sessions, or very large messages. The bridge cannot invent missing semantics.
- When you control both sides and can consolidate onto one messaging system in reasonable time. A permanent bridge is permanent operational cost.
- When message volume is so high that doubling every message's broker work is unaffordable.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Applications on both sides remain unchanged | Every bridged message is handled by two brokers and one more process |
| Enables gradual, low-risk broker migrations | Features present on only one side are lost on the bridged route |
| Each site keeps working through network partitions | Adds latency and another place for backlogs to build up |
| Reuses existing at-least-once delivery guarantees | Duplicates are possible and receivers must deduplicate |
| Can be scaled out with competing bridge instances | Ordering across instances is not preserved unless you partition |

The central tension is between convenience and permanence. A bridge is the least invasive way to connect two messaging worlds, and that is exactly why it tends to stay. Treat it as either a deliberate long-term boundary (between companies or sites, with its own owner, monitoring, and capacity plan) or a temporary migration tool with an end date and a list of routes to retire. The worst bridge is the one installed for a three-month migration that is still running five years later with nobody who remembers its route table.

## Implementation notes

- **Ack only after confirm.** The bridge is a [Guaranteed Delivery](../guaranteed-delivery/) hop. Consume with manual acknowledgment and publish with confirms.
- **Preserve identity.** Carry the message identifier and correlation identifier across unchanged so that deduplication and tracing work end to end.
- **Map headers explicitly.** Header types and reserved names differ between products. Keep a tested mapping rather than copying blindly.
- **Prevent loops.** Bidirectional routes can bounce messages back and forth forever. Stamp hop or origin headers and drop messages that already crossed.
- **Respect the weaker side's limits.** Check size, header count, and rate limits of the target before publishing, and send rejects to a bridge error channel or [Dead Letter Channel](../dead-letter-channel/).
- **Distinguish infrastructure failures from poison.** If the target is down, every message fails; that is not a reason to dead-letter thousands of good messages. Pause the route, as with a [Circuit Breaker](../circuit-breaker/), and keep normal delivery limits for messages that fail individually.
- **Drain before removing.** When migrating, keep the bridge until in-flight messages on the old broker, including those waiting in retry and error queues, have been delivered.
- **Monitor both ends.** Track source queue depth, forwarding rate, and end-to-end age per route.

## Known uses

- RabbitMQ Shovel moves messages from a queue on one broker to an exchange or queue on another, including across AMQP 0-9-1 and AMQP 1.0.
- RabbitMQ Federation links exchanges and queues across brokers and sites over unreliable networks.
- Apache Kafka's MirrorMaker 2 replicates topics between Kafka clusters for geo-replication and migration.
- The NServiceBus Messaging Bridge connects endpoints that use different transports, and Microsoft's Azure Architecture Center describes it as an implementation of the pattern.
- Apache Camel and Spring Integration provide bridge components for connecting channels and endpoints.

## Related patterns

- [Channel Adapter](../channel-adapter/): connects a messaging system to an application rather than to another messaging system.
- [Message Translator](../message-translator/): add one when the two sides need different formats; the bridge itself passes payloads through.
- [Message Broker](../message-broker/): routes by rules and content; a bridge connects fixed pairs of channels across systems.
- [Guaranteed Delivery](../guaranteed-delivery/): the property the bridge must preserve across the crossing.
- [Idempotent Receiver](../idempotent-receiver/): handles the duplicates that at-least-once bridging produces.
- [Dead Letter Channel](../dead-letter-channel/): where messages go that the target can never accept.
- [Competing Consumers](../competing-consumers/): how to scale bridge instances.
- [Circuit Breaker](../circuit-breaker/): pauses forwarding while the target system is down.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Messaging Bridge", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingBridge.html>
- Microsoft, "Messaging Bridge pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/messaging-bridge>
- RabbitMQ documentation, "Shovel plugin". <https://www.rabbitmq.com/docs/shovel>
- RabbitMQ documentation, "Federation plugin". <https://www.rabbitmq.com/docs/federation>
- Apache Kafka documentation, "Geo-Replication (Cross-Cluster Data Mirroring)". <https://kafka.apache.org/documentation/#georeplication>
- Apache Camel documentation, "Messaging Bridge". <https://camel.apache.org/components/latest/eips/messaging-bridge.html>
- Spring Integration reference, "Messaging Bridge". <https://docs.spring.io/spring-integration/reference/bridge.html>
- Wikipedia, "Message-oriented middleware". <https://en.wikipedia.org/wiki/Message-oriented_middleware>
