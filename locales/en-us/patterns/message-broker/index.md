---
title: Message Broker
slug: message-broker
category: enterprise-integration
kind: pattern
summary: Route messages between many applications through one central hub that receives each message, works out its destinations, translates it as needed, and forwards it.
aliases:
  - Integration hub
  - Hub-and-spoke integration
tags:
  - messaging
  - routing
  - integration
  - middleware
related:
  - broker
  - message-bus
  - message-router
  - message-translator
  - canonical-data-model
  - content-based-router
  - publish-subscribe-channel
  - normalizer
---

# Message Broker

## Summary

A message broker is a central integration hub. Applications send their messages to the broker and receive messages from it; the broker decides where each message must go, converts it into the format each receiver expects, and delivers it. The senders and receivers know only the broker, so the routing and translation rules that would otherwise be scattered across every pairwise connection live in one place.

## Also known as

Integration hub, [hub-and-spoke](https://en.wikipedia.org/wiki/Spoke%E2%80%93hub_distribution_paradigm) integration. Be careful with the name: in everyday speech "message broker" also means a [message-oriented middleware](https://en.wikipedia.org/wiki/Message-oriented_middleware) server such as RabbitMQ or ActiveMQ. Those products provide channels and delivery. The pattern described here is about the routing and translation logic that sits in the middle, which you may build on top of such a product.

## Intent

Decouple the destination of a message from its sender and keep central control over the flow of messages, by routing every message through a hub that owns the rules for where messages go and how they are transformed.

## Problem

A distributor of medical supplies runs six core systems: a customer relationship management (CRM) system, an order management system, a warehouse management system, a billing system, a supplier portal, and a reporting warehouse. Over the years each pair that needed to talk got its own connection. The order system sends orders to the warehouse in fixed-width text and to billing as XML. The CRM pushes customer changes to orders, billing, and reporting in three different shapes. When billing moved from one vendor product to another, four other systems had to change their outbound code.

With n systems, point-to-point integration can need up to n(n-1)/2 connections, each with its own routing decisions and format conversions. Six systems means up to 15 integrations; twelve means up to 66. Nobody can answer "who receives customer updates?" without reading the code of every sender. Adding a seventh system, the new e-commerce storefront, means touching most of the existing ones.

The routing knowledge is the problem. It is spread across every sender, and every sender pays for every change in every receiver.

## Context and forces

- **Many applications, many flows.** The number of integrations grows much faster than the number of systems.
- **Senders should not know receivers.** A sender that names its receivers must change whenever they change.
- **Formats differ and will keep differing.** Packaged applications and legacy systems cannot be made to agree on one schema.
- **Someone needs the big picture.** Operations, security, and audit teams want one place to see, monitor, and control which messages go where.
- **Central components concentrate risk.** A hub that every message passes through is a throughput bottleneck and a single point of failure unless you design for both.
- **Central teams become bottlenecks too.** If every change to a flow needs the integration team, delivery slows down.

## Solution

Put a message broker at the center. Each application connects to the broker with one inbound and one outbound channel, usually through a [Channel Adapter](../channel-adapter/) or a [Messaging Gateway](../messaging-gateway/). The broker receives each message, translates it into a common internal form, applies routing rules to decide the destinations, translates the message into each destination's format, and sends it on.

The participants are:

- **Spoke applications**: the systems being integrated. Each one talks only to the broker.
- **Inbound translators**: convert each application's native format into the broker's internal model, often a [Canonical Data Model](../canonical-data-model/). Together they act as a [Normalizer](../normalizer/).
- **Routing rules**: decide, per message, which applications should receive it. Internally these are [Message Router](../message-router/) components, often [Content-Based Router](../content-based-router/) and recipient-list rules.
- **Outbound translators**: convert from the internal model to each receiver's format, using [Message Translator](../message-translator/) components.
- **Broker runtime**: hosts the rules and translators, manages channels, and provides monitoring and error handling.

The EIP book presents Message Broker as an architectural pattern that bundles these smaller routing and transformation patterns into one hub. Compare it with three neighbors:

- The [Broker](../broker/) architecture pattern (from the POSA books) is about remote invocation: clients call services through proxies, and the broker locates servers. Message Broker is about routing asynchronous messages between applications.
- A [Message Bus](../message-bus/) is shared infrastructure where applications agree on common channels, message formats, and commands, so they can talk without a smart hub in the middle. A bus pushes the agreement to the edges; a broker keeps the intelligence in the center.
- A [Publish-Subscribe Channel](../publish-subscribe-channel/) lets receivers choose what they hear by subscribing. A broker decides for them, according to central rules.

## Structure

```mermaid
flowchart LR
    CRM[CRM] --> In1[Inbound translator]
    Orders[Order system] --> In2[Inbound translator]
    In1 --> Router{Routing rules}
    In2 --> Router
    Router --> Out1[Outbound translator]
    Router --> Out2[Outbound translator]
    Router --> Out3[Outbound translator]
    Out1 --> Billing[Billing]
    Out2 --> WMS[Warehouse]
    Out3 --> Reporting[Reporting]
    subgraph Broker[Message broker hub]
        In1
        In2
        Router
        Out1
        Out2
        Out3
    end
```

Messages enter on the left in each sender's native format. Inbound translators convert them into the canonical form, the routing rules pick destinations, and outbound translators produce each receiver's format. Adding the storefront means one inbound translator, perhaps one outbound translator, and a few routing rules. No existing application changes.

## Example

The broker below is the application-side core of such a hub. A `Transport` interface stands in for the underlying messaging product. Routing rules are data plus predicates, so they can be listed, tested, and reviewed in one file.

```typescript
interface RawMessage {
  source: string;       // which application sent it
  contentType: string;  // "application/json", "text/x-fixed-width", ...
  body: string;
  headers: Record<string, string>;
}

interface Transport {
  subscribe(channel: string, handler: (message: RawMessage) => Promise<void>): void;
  send(channel: string, message: RawMessage): Promise<void>;
}

// Canonical model shared inside the hub.
type CanonicalEvent =
  | { kind: "CustomerChanged"; customerId: string; name: string; creditHold: boolean; region: string }
  | { kind: "OrderPlaced"; orderId: string; customerId: string; lines: { sku: string; quantity: number }[]; region: string };

interface Spoke {
  name: string;
  inboundChannel: string;
  outboundChannel: string;
  toCanonical?: (message: RawMessage) => CanonicalEvent;
  fromCanonical?: (event: CanonicalEvent) => RawMessage;
}

interface RoutingRule {
  name: string;
  matches: (event: CanonicalEvent) => boolean;
  destinations: string[];
}

class UnroutableMessageError extends Error {}

class MessageBroker {
  private readonly spokes = new Map<string, Spoke>();

  constructor(
    private readonly transport: Transport,
    private readonly rules: RoutingRule[],
    private readonly invalidChannel: string,
  ) {}

  register(spoke: Spoke): void {
    this.spokes.set(spoke.name, spoke);
    if (spoke.toCanonical) {
      this.transport.subscribe(spoke.inboundChannel, (message) => this.route(spoke, message));
    }
  }

  private async route(sender: Spoke, message: RawMessage): Promise<void> {
    let event: CanonicalEvent;
    try {
      event = sender.toCanonical!(message);
    } catch (error) {
      await this.transport.send(this.invalidChannel, { ...message, headers: { ...message.headers, error: String(error) } });
      return;
    }

    const destinations = new Set(this.rules.filter((r) => r.matches(event)).flatMap((r) => r.destinations));
    destinations.delete(sender.name); // never echo a message back to its sender
    if (destinations.size === 0) throw new UnroutableMessageError(`no route for ${event.kind} from ${sender.name}`);

    await Promise.all(
      [...destinations].map(async (name) => {
        const target = this.spokes.get(name);
        if (!target?.fromCanonical) throw new UnroutableMessageError(`destination ${name} is not registered`);
        const outbound = target.fromCanonical(event);
        outbound.headers["correlation-id"] = message.headers["correlation-id"] ?? crypto.randomUUID();
        await this.transport.send(target.outboundChannel, outbound);
      }),
    );
  }
}
```

The interesting part for the business is the rule table and the translators. The warehouse wants fixed-width text; reporting wants JSON; billing must hear about customers on credit hold immediately:

```typescript
declare const transport: Transport;

const rules: RoutingRule[] = [
  { name: "orders-to-fulfillment", matches: (e) => e.kind === "OrderPlaced", destinations: ["warehouse", "billing", "reporting"] },
  { name: "customer-to-orders", matches: (e) => e.kind === "CustomerChanged", destinations: ["orders", "reporting"] },
  { name: "credit-holds-to-billing", matches: (e) => e.kind === "CustomerChanged" && e.creditHold, destinations: ["billing"] },
];

const broker = new MessageBroker(transport, rules, "hub.invalid");

broker.register({
  name: "crm",
  inboundChannel: "crm.out",
  outboundChannel: "crm.in",
  toCanonical: (m) => {
    const c = JSON.parse(m.body) as { id: string; displayName: string; onHold: "Y" | "N"; territory: string };
    return { kind: "CustomerChanged", customerId: c.id, name: c.displayName, creditHold: c.onHold === "Y", region: c.territory };
  },
});

broker.register({
  name: "warehouse",
  inboundChannel: "wms.out",
  outboundChannel: "wms.in",
  fromCanonical: (e) => {
    if (e.kind !== "OrderPlaced") throw new UnroutableMessageError("warehouse accepts orders only");
    const lines = e.lines.map((l) => `${l.sku.padEnd(12)}${String(l.quantity).padStart(6, "0")}`).join("\n");
    return { source: "hub", contentType: "text/x-fixed-width", body: `ORD${e.orderId.padEnd(16)}\n${lines}`, headers: {} };
  },
});

broker.register({
  name: "reporting",
  inboundChannel: "reporting.out",
  outboundChannel: "reporting.in",
  fromCanonical: (e) => ({ source: "hub", contentType: "application/json", body: JSON.stringify(e), headers: {} }),
});
// orders and billing are registered the same way.
```

Notice what is absent: the CRM does not know that billing exists, and the warehouse does not know where orders come from. The rule table is also the documentation of the integration landscape.

## When to use

- You integrate many applications, especially packaged or legacy systems you cannot change, and point-to-point connections are multiplying.
- Applications use different formats and protocols, and you want one place to own the conversions.
- A central team is responsible for integration, monitoring, and compliance, and needs one place to see and control the flows.
- Routing rules change more often than the applications, for example as regions, partners, or subsidiaries are added.
- You need consistent cross-cutting handling of every message: auditing, invalid message handling, and replay.

## When to not use

- You have a handful of services owned by one team that can agree on event formats. A [Publish-Subscribe Channel](../publish-subscribe-channel/) or a [Message Bus](../message-bus/) with "smart endpoints and dumb pipes" is simpler.
- Many autonomous teams ship independently. A central hub that every change must go through becomes an organizational bottleneck.
- You need very high throughput or very low latency on a few flows. A direct channel avoids the extra hop and the translation cost.
- The broker would start to hold business logic (pricing, eligibility, approvals). That belongs in the applications or in a [Process Manager](../process-manager/).
- You only need location transparency for remote calls. That is the [Broker](../broker/) architecture pattern, not this one.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Reduces up to n(n-1)/2 point-to-point integrations to n connections to the hub | The hub is a potential single point of failure and throughput bottleneck |
| Senders and receivers do not know each other | Every flow depends on the hub team and its release cycle |
| Routing and translation rules live in one reviewable place | The hub can grow into a large, fragile repository of logic |
| Central monitoring, auditing, and error handling | An extra hop and extra transformations on every message |
| New applications plug in without changing existing ones | Canonical models drift into compromises that fit no system well |

The central tension is between central control and team autonomy. A hub gives you one place to see, govern, and change every integration, which is exactly what a company with many packaged applications needs. The same hub becomes a queue of change requests and a dumping ground for logic when many independent teams build their own services. This is the main reason the microservices movement favored "smart endpoints and dumb pipes". Use a broker where the applications cannot be smart, and keep it thin.

## Implementation notes

- **Keep the hub stateless and scale it horizontally.** Run several instances reading from the same inbound channels as [Competing Consumers](../competing-consumers/). Keep any state in the messaging system or a database.
- **Consider a hierarchy of brokers.** The EIP book recommends this for large landscapes: a local broker per business unit or region routes local traffic, and a higher-level broker handles traffic between them, much like subnets in a network.
- **Use an invalid message channel.** Messages that fail translation must go somewhere visible, never be silently dropped (see [Invalid Message Channel](../invalid-message-channel/)).
- **Treat the rule table as code.** Version it, review it, and test it with sample messages for every rule.
- **Version the canonical model.** Adding fields is easy; changing meaning is not. Translators make breaking changes survivable, but only if you version deliberately.
- **Do not let the hub orchestrate.** Routing and translating are its job. Multi-step business processes belong in a process manager, which may well run next to the broker.

## Known uses

- Integration brokers such as IBM Integration Bus (formerly WebSphere Message Broker), TIBCO, and Microsoft BizTalk Server, which provide hub-based routing and transformation.
- Apache Camel and Spring Integration, commonly used to build broker-style hubs in Java.
- Cloud event routers such as Amazon EventBridge, where central rules match events and route them to targets, optionally transforming the input.
- Azure Logic Apps enterprise integration features, which provide schema mapping and routing for business-to-business messages.

## Related patterns

- [Broker](../broker/): the architecture pattern for remote invocation through an intermediary; related in spirit, different in purpose.
- [Message Bus](../message-bus/): the alternative that relies on shared formats and channels instead of a smart hub.
- [Message Router](../message-router/): the routing building block inside the broker.
- [Message Translator](../message-translator/): the transformation building block inside the broker.
- [Canonical Data Model](../canonical-data-model/): the shared internal model that keeps translators from multiplying.
- [Content-Based Router](../content-based-router/): the most common kind of routing rule in a hub.
- [Publish-Subscribe Channel](../publish-subscribe-channel/): lets receivers choose by subscribing, instead of a central rule.
- [Normalizer](../normalizer/): converts many inbound formats into one, as the broker's inbound side does.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. The original catalog entry for Message Broker. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Message Broker", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageBroker.html>
- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad, and Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. Describes the Broker architecture pattern for comparison.
- James Lewis and Martin Fowler, "Microservices", martinfowler.com, 2014. Discusses "smart endpoints and dumb pipes" as a reaction to central integration hubs. <https://martinfowler.com/articles/microservices.html>
- Apache Camel documentation, "Message Broker". <https://camel.apache.org/components/latest/eips/message-broker.html>
- Amazon Web Services, "What Is Amazon EventBridge?", Amazon EventBridge User Guide. <https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html>
- Microsoft, "Publisher-Subscriber pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- Wikipedia, "Message broker". <https://en.wikipedia.org/wiki/Message_broker>
- Wikipedia, "Enterprise service bus". <https://en.wikipedia.org/wiki/Enterprise_service_bus>
