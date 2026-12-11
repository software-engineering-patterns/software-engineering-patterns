---
title: Message Bus
slug: message-bus
category: enterprise-integration
kind: pattern
summary: Give a set of applications a shared messaging backbone, a common data model, and a common set of commands and events, so that any of them can be added or removed without the others noticing.
aliases:
  - Service bus
  - Integration bus
  - Event bus
tags:
  - messaging
  - integration
  - architecture
  - decoupling
related:
  - message-broker
  - canonical-data-model
  - publish-subscribe-channel
  - channel-adapter
  - messaging-gateway
  - command-message
  - event-message
  - event-driven-architecture
---

# Message Bus

## Summary

A Message Bus is an integration architecture in which separate applications collaborate through one shared messaging infrastructure, agreeing on a common message format and a common catalog of commands and events. Each application connects to the bus once, through its own adapter or gateway, rather than to every other application it needs. New applications plug in by speaking the bus's language; old ones unplug without anyone else changing.

## Also known as

Service bus, integration bus, event bus. The [enterprise service bus](https://en.wikipedia.org/wiki/Enterprise_service_bus) (ESB) is a family of products that implement this idea, often with routing, transformation, and orchestration added on top.

## Intent

Let many independent applications work together while staying decoupled, by giving them one shared communication backbone and one shared vocabulary instead of a web of point-to-point connections.

## Problem

A mid-sized retailer has grown one integration at a time. The e-commerce site calls the order management system directly. Order management writes a file every hour for the warehouse. The warehouse calls billing over SOAP, billing pushes invoices to accounting over FTP, and customer service screen-scrapes three of these systems. A loyalty program is next, and it needs order data, returns data, and customer data.

Count the connections. With `n` applications, point-to-point integration tends toward `n(n - 1)/2` links, each with its own protocol, format, error handling, and owner. Every new application needs several new links. Every change to an application's interface breaks several old ones. Nobody can draw the whole picture any more, and the integrations are where most outages start.

The loyalty program team does not want to build its fourth and fifth custom integration. It wants to say, "tell me whenever an order is placed or returned," once, and get the answer from wherever it comes.

## Context and forces

- **Applications are independent.** They are built by different teams or vendors, on different technologies, with different release schedules.
- **Integration requirements keep growing.** Each new system wants data from several existing ones.
- **Point-to-point integrations multiply.** Their number, and the knowledge each requires, grows faster than the number of applications.
- **Shared language costs effort.** Agreeing on common message formats and meanings across teams is slow, political, and never finished.
- **Central infrastructure is a dependency.** Everything that goes through one backbone depends on that backbone's availability and capacity.
- **Smart infrastructure attracts logic.** Once there is a central component, there is pressure to put routing, transformation, and business rules in it, where few people can see or test them.

## Solution

Establish three things that together form the bus:

1. **A shared messaging infrastructure.** One logical messaging system (one broker cluster, or a set of bridged ones) that every application can reach, with a consistent channel naming scheme.
2. **A common data model.** A [Canonical Data Model](../canonical-data-model/) for messages on the bus, so that an `OrderPlaced` from the web shop and an `OrderPlaced` from the call center look the same.
3. **A common command and event set.** A catalog of the [Command Messages](../command-message/) applications can send and the [Event Messages](../event-message/) they can publish, each with an owner and a schema.

Each application connects to the bus through one interface it controls. Applications built for messaging use a [Messaging Gateway](../messaging-gateway/). Applications that cannot change are connected with a [Channel Adapter](../channel-adapter/) that translates their native model into the canonical one. Events travel on [Publish-Subscribe Channels](../publish-subscribe-channel/) so that any number of applications can react; commands travel on point-to-point channels owned by the application that handles them.

The participants are:

- **Bus infrastructure**: brokers and channels, plus naming and access conventions.
- **Message catalog**: canonical schemas for every command and event, versioned and owned.
- **Bus endpoints**: one gateway or adapter per application.
- **Applications**: the systems that publish, subscribe, send, and handle.
- **Governance**: whoever approves new message types and breaking changes.

It is worth contrasting the bus with the [Message Broker](../message-broker/), its closest neighbor in the catalog. A message broker is a central component that receives messages and decides where they go, a hub-and-spoke router that holds routing logic. A message bus is an architecture of agreements: shared infrastructure, shared formats, shared commands. A bus may use brokers inside it, and a bus may contain a few routing components, but its main promise is that applications can join or leave by conforming to the shared contract, without changing anyone else. Martin Fowler and James Lewis summarized the modern preference as "smart endpoints and dumb pipes": keep the bus simple and put the logic in the applications.

## Structure

```mermaid
flowchart TB
    subgraph Apps[Applications]
        WEB[Web shop]
        OMS[Order management]
        WH[Warehouse, legacy]
        BILL[Billing]
        LOY[Loyalty program, new]
    end
    WEB -- gateway --> BUS
    OMS -- gateway --> BUS
    WH -- channel adapter --> BUS
    BILL -- gateway --> BUS
    LOY -- gateway --> BUS
    BUS[[Message bus: shared channels, canonical model, command and event catalog]]
```

Every application has exactly one connection, to the bus. Order management publishes `OrderPlaced` on the bus. Billing, the warehouse adapter, and the new loyalty program each subscribe to it, without order management knowing how many subscribers there are. When the loyalty program arrives, nothing else changes: it connects its gateway, subscribes to the events it needs, and starts publishing `PointsAwarded` for anyone else who cares.

## Example

The heart of a bus, from an application's point of view, is a typed message catalog and a small client that enforces the bus's conventions: channel names, envelopes, and the difference between publishing events and sending commands. This TypeScript client is built over a pluggable transport so the same code runs on a real broker in production and in memory in tests.

```typescript
// The shared catalog: in practice a versioned package published from one repository.
export interface Money { amountCents: number; currency: string }

export type BusEvent =
  | { type: "sales.OrderPlaced.v1"; orderId: string; customerId: string; total: Money; placedAt: string }
  | { type: "sales.OrderReturned.v1"; orderId: string; refund: Money; returnedAt: string }
  | { type: "loyalty.PointsAwarded.v1"; customerId: string; points: number; reason: string };

export type BusCommand =
  | { type: "billing.CaptureInvoice.v1"; invoiceId: string; orderId: string; amount: Money }
  | { type: "warehouse.ReserveStock.v1"; orderId: string; lines: { sku: string; quantity: number }[] };

type Message = BusEvent | BusCommand;
type ByType<U extends Message, T extends U["type"]> = Extract<U, { type: T }>;

export interface Envelope<M extends Message = Message> {
  messageId: string;
  correlationId: string;
  source: string;
  occurredAt: string;
  message: M;
}

export interface Transport {
  publish(channel: string, envelope: Envelope): Promise<void>;
  subscribe(channel: string, group: string, handler: (envelope: Envelope) => Promise<void>): Promise<void>;
}

// Conventions in one place: events fan out on topics, commands go to the owner's queue.
const eventChannel = (type: string) => `bus.events.${type}`;
const commandChannel = (type: string) => `bus.commands.${type.split(".")[0]}`;

export class MessageBus {
  constructor(private readonly transport: Transport, private readonly applicationName: string) {}

  async publish(event: BusEvent, correlationId: string = crypto.randomUUID()): Promise<void> {
    await this.transport.publish(eventChannel(event.type), this.wrap(event, correlationId));
  }

  async send(command: BusCommand, correlationId: string = crypto.randomUUID()): Promise<void> {
    await this.transport.publish(commandChannel(command.type), this.wrap(command, correlationId));
  }

  async on<T extends BusEvent["type"]>(
    type: T,
    handler: (event: ByType<BusEvent, T>, envelope: Envelope) => Promise<void>,
  ): Promise<void> {
    // Group per application: each application gets its own copy; instances share it.
    await this.transport.subscribe(eventChannel(type), this.applicationName, async (envelope) => {
      await handler(envelope.message as ByType<BusEvent, T>, envelope);
    });
  }

  async handle<T extends BusCommand["type"]>(
    type: T,
    handler: (command: ByType<BusCommand, T>, envelope: Envelope) => Promise<void>,
  ): Promise<void> {
    const owner = type.split(".")[0];
    if (owner !== this.applicationName) {
      throw new Error(`${this.applicationName} cannot handle ${type}; commands belong to ${owner}`);
    }
    await this.transport.subscribe(commandChannel(type), owner, async (envelope) => {
      if (envelope.message.type !== type) return; // the owner's queue carries all of its commands
      await handler(envelope.message as ByType<BusCommand, T>, envelope);
    });
  }

  private wrap(message: Message, correlationId: string): Envelope {
    return {
      messageId: crypto.randomUUID(),
      correlationId,
      source: this.applicationName,
      occurredAt: new Date().toISOString(),
      message,
    };
  }
}
```

Here is the new loyalty program joining the bus. It needs nothing from the teams that own orders or returns: it subscribes to their published events and publishes its own.

```typescript
declare const transport: Transport;
declare const pointsLedger: {
  award(customerId: string, points: number, sourceMessageId: string): Promise<boolean>;
  revokeForOrder(orderId: string, sourceMessageId: string): Promise<void>;
};

const bus = new MessageBus(transport, "loyalty");

await bus.on("sales.OrderPlaced.v1", async (order, envelope) => {
  const points = Math.floor(order.total.amountCents / 100); // one point per currency unit
  const awarded = await pointsLedger.award(order.customerId, points, envelope.messageId);
  if (awarded) {
    await bus.publish(
      { type: "loyalty.PointsAwarded.v1", customerId: order.customerId, points, reason: `order ${order.orderId}` },
      envelope.correlationId,
    );
  }
});

await bus.on("sales.OrderReturned.v1", async (returned, envelope) => {
  await pointsLedger.revokeForOrder(returned.orderId, envelope.messageId);
});
```

The TypeScript types give each application compile-time checks against the catalog, and the `.v1` suffix lets a breaking change ship as `.v2` alongside the old version while subscribers migrate. In a polyglot organization the catalog would be defined in a language-neutral schema (JSON Schema, Avro, or Protocol Buffers) and generated into each language. On the infrastructure side, `bus.events.*` channels map to topics with one subscription per consuming application, and `bus.commands.<owner>` channels map to queues read only by the owning application.

## When to use

- Many applications need to share data and react to each other's activity, and point-to-point links are becoming unmanageable.
- Applications join and leave over time (acquisitions, new products, retirements), and you want each change to be local.
- Several teams own several systems, and you can establish shared ownership of a message catalog.
- You need a single place to observe, secure, and audit cross-application traffic.
- Legacy and modern systems must coexist, with adapters bringing the legacy ones onto a shared vocabulary.

## When to not use

- For a handful of applications with stable, simple integrations. Two direct links are easier than a bus.
- Inside one application or one small service. An in-process [Mediator](../mediator/) or plain function calls do the job without infrastructure.
- When the organization cannot agree on, or maintain, a shared message catalog. A bus without shared semantics is just a shared broker with point-to-point integrations on top.
- When most interactions are synchronous queries that need an immediate answer. Use APIs for those and keep the bus for events and commands.
- When you are tempted to put business logic, orchestration, and transformations into the bus itself. That recreates a central monolith that every team depends on and nobody owns.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Each application integrates once, not once per partner | The bus is critical shared infrastructure that must be highly available |
| Applications join and leave without affecting others | A canonical model needs governance and is slow to change |
| Publishers do not need to know their subscribers | Indirection makes end-to-end flows harder to trace and debug |
| Consistent conventions for security, monitoring, and auditing | Shared schemas couple teams at the vocabulary level |
| Legacy and new systems share one vocabulary through adapters | Heavyweight ESB products invite logic into the middle |

The central tension is between shared agreement and independent change. The bus decouples applications at the connection level (nobody calls anybody directly) by coupling them at the vocabulary level (everybody speaks the canonical language). That trade is usually worth it, because vocabulary changes more slowly than connections, but only if the vocabulary stays small, versioned, and owned. Keep the pipes dumb, keep logic in the applications, version messages instead of editing them, and let each event be owned by the application that knows when it happens.

## Implementation notes

- **Own every message type.** Each command and event in the catalog should name the one application that defines it. Ownership answers "who may change this schema?"
- **Version, do not edit.** Additive changes can stay in place; breaking changes get a new version on a new channel, and the old one is retired once subscribers have moved.
- **Separate commands from events.** Commands have one handler and express intent ("capture this invoice"). Events have any number of subscribers and state facts ("order placed"). Mixing them blurs ownership.
- **Include tracing metadata.** Message identifier, correlation identifier, source, and time in every envelope make cross-application debugging possible. Standard formats such as CloudEvents can help.
- **Design for at-least-once.** Most buses redeliver after failures. Handlers should deduplicate on the message identifier, as the loyalty ledger does above.
- **Provide a [Control Bus](../control-bus/).** Operations (pausing consumers, inspecting channels, replaying messages) deserve their own management channel.
- **Avoid the giant shared model.** A canonical model of the whole enterprise is never finished. Model only what crosses application boundaries, and let each application keep its own internal model.

## Known uses

- Enterprise service bus products such as MuleSoft's Mule runtime and Apache ServiceMix implement the bus with routing and transformation features on top.
- Azure Service Bus and Amazon EventBridge provide managed messaging backbones on which organizations build buses of topics, queues, and rules.
- NServiceBus and MassTransit are .NET libraries that give applications a bus abstraction with commands, events, and conventions over brokers such as RabbitMQ and Azure Service Bus.
- Apache Kafka is widely used as an event backbone, with a schema registry acting as the shared catalog.

## Related patterns

- [Message Broker](../message-broker/): a central routing hub; a bus is the broader architecture of shared infrastructure and agreements.
- [Canonical Data Model](../canonical-data-model/): the shared vocabulary that makes the bus work.
- [Publish-Subscribe Channel](../publish-subscribe-channel/): how events reach every interested application.
- [Channel Adapter](../channel-adapter/): connects applications that cannot speak to the bus natively.
- [Messaging Gateway](../messaging-gateway/): how applications you own connect to the bus.
- [Command Message](../command-message/): the bus's requests for action, each with one handler.
- [Event Message](../event-message/): the bus's announcements of facts, for any number of subscribers.
- [Event-Driven Architecture](../event-driven-architecture/): the architectural style most modern buses serve.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Message Bus", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageBus.html>
- David A. Chappell, *Enterprise Service Bus*, O'Reilly, 2004.
- James Lewis and Martin Fowler, "Microservices", martinfowler.com, 2014. The source of "smart endpoints and dumb pipes." <https://martinfowler.com/articles/microservices.html>
- Microsoft, "Publisher-Subscriber pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- Microsoft, "Asynchronous messaging options", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Chris Richardson, "Pattern: Messaging", microservices.io. <https://microservices.io/patterns/communication-style/messaging.html>
- CloudEvents specification, Cloud Native Computing Foundation. <https://cloudevents.io/>
- Wikipedia, "Enterprise service bus". <https://en.wikipedia.org/wiki/Enterprise_service_bus>
