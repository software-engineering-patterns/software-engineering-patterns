---
title: Message Endpoint
slug: message-endpoint
category: enterprise-integration
kind: pattern
summary: The piece of an application that connects it to a messaging channel, so the rest of the code sends and receives data without knowing anything about messaging.
aliases:
  - Endpoint
tags:
  - messaging
  - integration
  - encapsulation
  - eip
related:
  - messaging-gateway
  - service-activator
  - channel-adapter
  - messaging-mapper
  - polling-consumer
  - event-driven-consumer
  - transactional-client
  - message-channel
---

# Message Endpoint

## Summary

A message endpoint is the code that sits between an application and the messaging system (the [message-oriented middleware](https://en.wikipedia.org/wiki/Message-oriented_middleware)). On the sending side it turns application data into messages and puts them on a channel; on the receiving side it takes messages off a channel and turns them back into calls the application understands. Everything about brokers, serialization, headers, acknowledgments, and retries stays inside the endpoint, so the rest of the application deals only in its own domain types.

## Also known as

Endpoint. Most integration frameworks use the word for any component attached to a channel.

## Intent

Connect an application to a messaging channel through a dedicated layer of code that knows both the application's interface and the messaging system's client API, so that neither has to know about the other.

## Problem

Consider an inventory service that must react to new orders by reserving stock, and must announce when stock runs low. The first implementation calls the broker client library directly from the domain code. The `reserveStock` function opens a channel, parses a JSON buffer, checks a header to find the message version, calls the business logic, acknowledges the delivery tag, and catches errors to decide whether to requeue. The `adjustStock` function, three files away, builds a JSON payload by hand, sets a content type, generates a message ID, and publishes to a hard-coded exchange name.

Six months later the team wants to move from one broker to another. Every file that touches inventory logic imports the broker library, and every unit test needs a fake broker. Worse, the acknowledgment logic has been copied into four handlers, and one of them acknowledges before the database write commits, so a crash at the wrong moment silently loses a reservation.

The domain code should be about stock. The messaging details should live in one place, built once and built correctly.

## Context and forces

- **Messaging APIs are low level.** Connections, channels, delivery tags, prefetch counts, and acknowledgment modes have nothing to do with your business.
- **Applications think in domain terms.** A service wants to call `reserve(orderId, lines)`, not to decode a byte buffer.
- **Correctness lives in the details.** When to acknowledge, how to handle poison messages, and how to propagate correlation IDs are easy to get wrong when every handler does it by hand.
- **Testability.** Domain logic should be testable without a broker. Messaging behavior should be testable without the domain.
- **Portability.** Brokers change. The fewer files import the client library, the cheaper the change.
- **Encapsulation has a cost.** A thin wrapper that only renames the broker API adds indirection without value.

## Solution

Write a message endpoint for each point where the application touches a channel. An endpoint is code that the application owns and that is custom to both the application and the messaging client. Hohpe and Woolf describe an endpoint as either a sender or a receiver; one instance does not do both, and it is bound to a particular channel. An application that sends and receives on several channels has several endpoints.

A sending endpoint:

1. Accepts a domain command or event from the application.
2. Converts it to a message: chooses a body format, adds headers (type, version, correlation ID, timestamp), and serializes. The conversion step is often a [Messaging Mapper](../messaging-mapper/).
3. Publishes it to the channel and reports success or failure in domain terms.

A receiving endpoint:

1. Takes messages from the channel, either by pulling ([Polling Consumer](../polling-consumer/)) or by being called ([Event-Driven Consumer](../event-driven-consumer/)).
2. Validates and deserializes the message, rejecting what it cannot handle.
3. Invokes the application, usually a service method. An endpoint that does this is a [Service Activator](../service-activator/).
4. Acknowledges, retries, or rejects the message according to the outcome, often within a transaction ([Transactional Client](../transactional-client/)).

Message Endpoint is the umbrella term. Most of the patterns named above describe one aspect of an endpoint: how it presents itself to the application ([Messaging Gateway](../messaging-gateway/)), how it consumes ([Polling Consumer](../polling-consumer/), [Event-Driven Consumer](../event-driven-consumer/), [Competing Consumers](../competing-consumers/), [Selective Consumer](../selective-consumer/)), how it handles transactions and duplicates ([Transactional Client](../transactional-client/), [Idempotent Receiver](../idempotent-receiver/)), and how it invokes the application ([Service Activator](../service-activator/)). A [Channel Adapter](../channel-adapter/) is an endpoint you attach to an application that was never designed for messaging, such as a database or a legacy system.

## Structure

```mermaid
flowchart LR
    subgraph Inventory service
        D[Domain logic<br/>InventoryService]
        SE[Sending endpoint<br/>StockEventsPublisher]
        RE[Receiving endpoint<br/>OrderPlacedReceiver]
    end
    IN[(orders.placed)] --> RE
    RE -->|reserve| D
    D -->|stockLow| SE
    SE --> OUT[(inventory.stock-low)]
```

The domain logic in the middle imports no messaging code. The receiving endpoint is bound to `orders.placed`; it decodes messages and calls the domain. The domain calls the sending endpoint through an interface it owns, and the endpoint publishes to `inventory.stock-low`. Swapping brokers means rewriting two small classes.

## Example

The domain owns its interfaces. It declares what it needs to publish, in its own terms:

```typescript
// Domain layer: no messaging imports.
export interface StockLevelEvents {
  stockLow(event: { sku: string; available: number; threshold: number }): Promise<void>;
}

export class OutOfStockError extends Error {
  constructor(public readonly sku: string) {
    super("Out of stock: " + sku);
  }
}

export class InventoryService {
  constructor(
    private readonly repo: { reserve(orderId: string, sku: string, qty: number): Promise<number> },
    private readonly events: StockLevelEvents,
    private readonly lowStockThreshold = 10,
  ) {}

  async reserve(orderId: string, lines: { sku: string; quantity: number }[]): Promise<void> {
    for (const line of lines) {
      const remaining = await this.repo.reserve(orderId, line.sku, line.quantity);
      if (remaining < this.lowStockThreshold) {
        await this.events.stockLow({ sku: line.sku, available: remaining, threshold: this.lowStockThreshold });
      }
    }
  }
}
```

The messaging client is described by a small interface. Any real broker library can sit behind it:

```typescript
export interface Delivery {
  body: Uint8Array;
  headers: Record<string, string>;
  ack(): Promise<void>;
  reject(requeue: boolean): Promise<void>;
}

export interface BrokerClient {
  publish(channel: string, body: Uint8Array, headers: Record<string, string>): Promise<void>;
  consume(channel: string, onDelivery: (d: Delivery) => Promise<void>): Promise<() => Promise<void>>;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
```

The sending endpoint implements the domain's interface and knows about channels, headers, and serialization:

```typescript
export class StockEventsPublisher implements StockLevelEvents {
  private static readonly channel = "inventory.stock-low";

  constructor(private readonly broker: BrokerClient, private readonly source = "inventory-service") {}

  async stockLow(event: { sku: string; available: number; threshold: number }): Promise<void> {
    await this.broker.publish(StockEventsPublisher.channel, encoder.encode(JSON.stringify(event)), {
      "message-id": crypto.randomUUID(),
      "message-type": "StockLow",
      "message-version": "1",
      "content-type": "application/json",
      source: this.source,
      "occurred-at": new Date().toISOString(),
    });
  }
}
```

The receiving endpoint is bound to one channel, decodes, calls the domain, and owns the acknowledgment policy:

```typescript
interface OrderPlacedMessage {
  orderId: string;
  lines: { sku: string; quantity: number }[];
}

function parseOrderPlaced(d: Delivery): OrderPlacedMessage | undefined {
  if (d.headers["message-type"] !== "OrderPlaced") return undefined;
  try {
    const value = JSON.parse(decoder.decode(d.body)) as Partial<OrderPlacedMessage>;
    return typeof value.orderId === "string" && Array.isArray(value.lines) ? (value as OrderPlacedMessage) : undefined;
  } catch {
    return undefined;
  }
}

export class OrderPlacedReceiver {
  private static readonly channel = "orders.placed";

  constructor(
    private readonly broker: BrokerClient,
    private readonly inventory: InventoryService,
    private readonly log: Pick<Console, "info" | "warn" | "error">,
  ) {}

  start(): Promise<() => Promise<void>> {
    return this.broker.consume(OrderPlacedReceiver.channel, (d) => this.handle(d));
  }

  private async handle(d: Delivery): Promise<void> {
    const message = parseOrderPlaced(d);
    if (!message) {
      this.log.warn("rejecting malformed message", { id: d.headers["message-id"] });
      await d.reject(false); // broker dead-letters it; retrying will not help
      return;
    }
    try {
      await this.inventory.reserve(message.orderId, message.lines);
      await d.ack(); // only after the reservation is committed
    } catch (error) {
      if (error instanceof OutOfStockError) {
        this.log.info("out of stock, not retrying", { orderId: message.orderId, sku: error.sku });
        await d.ack();
        return;
      }
      this.log.error("transient failure, requeueing", { orderId: message.orderId, error });
      await d.reject(true);
    }
  }
}
```

Composition happens at startup, the only place that knows about both sides:

```typescript
declare const broker: BrokerClient;
declare const stockRepository: { reserve(orderId: string, sku: string, qty: number): Promise<number> };

const inventory = new InventoryService(stockRepository, new StockEventsPublisher(broker));
const stopReceiving = await new OrderPlacedReceiver(broker, inventory, console).start();
```

`InventoryService` can now be unit tested with a fake `StockLevelEvents` and an in-memory repository. The endpoints are tested separately with a fake `BrokerClient`, which is where you assert that a malformed message is rejected without requeueing and that the acknowledgment happens after the reservation.

## When to use

- Any application that sends or receives messages. Every messaging client has endpoints; the question is whether you design them or let them happen.
- You want domain code to be testable and readable without broker concepts.
- Several handlers would otherwise duplicate acknowledgment, retry, validation, and header logic.
- You expect to change brokers, run against different brokers in different environments, or support both messaging and HTTP for the same operation.
- You need one place to enforce cross-cutting conventions: message IDs, correlation, tracing headers, schema versions.

## When to not use

- A short script or one-off tool that publishes a handful of messages. A thin wrapper may cost more than it saves.
- When a framework already provides the endpoint layer (for example annotation-driven listeners) and your code is only the handler. Do not wrap the wrapper; write a [Service Activator](../service-activator/) method and configure the framework.
- When the application cannot be modified, such as a packaged product or a database. Use a [Channel Adapter](../channel-adapter/) outside it instead.
- When you are tempted to hide that the call is asynchronous. An endpoint that pretends a remote, eventually consistent operation is a local synchronous call invites misuse; expose the asynchrony in the interface.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Domain code is free of broker APIs and easier to test | Another layer of code to write and maintain |
| Acknowledgment, retry, and validation rules live in one place per channel | A leaky endpoint (exposing delivery tags or broker errors) gives none of the benefits |
| Changing brokers touches only the endpoints | Lowest-common-denominator interfaces can hide useful broker features |
| A natural home for conventions: IDs, correlation, tracing, versioning | Many channels mean many endpoints, which can feel repetitive |
| Clear seam for contract and integration testing | Hiding messaging too well can make asynchronous behavior look synchronous |

The central tension is between isolation and fidelity. A good endpoint isolates the domain from messaging so thoroughly that the domain could be driven by HTTP or a test harness instead. But messaging has real semantics (at-least-once delivery, ordering, latency, failure modes) that the application must still respect. The best endpoints hide the mechanics and expose the semantics: they take care of bytes and acknowledgments, while their interfaces make it obvious that a call may be delivered twice, later, or not at all.

## Implementation notes

- **Acknowledge after the side effect commits.** Acknowledge too early and a crash loses the message; too late and you process it twice. Pair at-least-once delivery with an [Idempotent Receiver](../idempotent-receiver/).
- **Distinguish poison from transient failures.** Malformed or permanently invalid messages should go to an [Invalid Message Channel](../invalid-message-channel/) or [Dead Letter Channel](../dead-letter-channel/) immediately. Transient failures deserve a retry, with a limit.
- **Publish reliably.** Publishing an event after a database commit can lose the event if the process crashes in between. The [Transactional Outbox](../transactional-outbox/) pattern makes the endpoint write to the database and let a relay publish.
- **Keep the domain interface asynchronous.** Return promises and avoid synchronous-looking request methods that block on a reply unless you implement [Request-Reply](../request-reply/) explicitly.
- **One endpoint, one channel, one direction.** Splitting send and receive into separate classes keeps each small and testable.
- **Propagate context.** Copy correlation IDs and trace context from inbound to outbound messages. Standards such as CloudEvents and W3C Trace Context give you shared names for them.

## Known uses

- Jakarta Messaging (formerly the Java Message Service, JMS) defines message producers and consumers as the endpoint API for Java applications.
- Spring Integration models every component attached to a channel as an endpoint, with polling and event-driven variants.
- Apache Camel route endpoints are URIs such as a queue, topic, or file, each implemented by a component.
- MassTransit and NServiceBus for .NET structure applications around receive endpoints and message handlers.

## Related patterns

- [Messaging Gateway](../messaging-gateway/): an endpoint that presents a domain-specific interface to the application and hides messaging completely.
- [Service Activator](../service-activator/): a receiving endpoint that invokes an existing service, usable both from messaging and from other callers.
- [Channel Adapter](../channel-adapter/): an endpoint for an application that cannot be changed to use messaging itself.
- [Messaging Mapper](../messaging-mapper/): the part of an endpoint that converts between domain objects and messages.
- [Polling Consumer](../polling-consumer/) and [Event-Driven Consumer](../event-driven-consumer/): the two ways a receiving endpoint gets messages.
- [Transactional Client](../transactional-client/): an endpoint that ties sending or receiving to a transaction.
- [Message Channel](../message-channel/): the thing every endpoint connects to.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 3 introduces Message Endpoint; chapter 10, "Messaging Endpoints", covers its variants.
- Gregor Hohpe and Bobby Woolf, "Message Endpoint", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageEndpoint.html>
- Spring Integration reference documentation, "Message Endpoints". <https://docs.spring.io/spring-integration/reference/endpoint.html>
- Spring Integration reference documentation, "Messaging Gateways". <https://docs.spring.io/spring-integration/reference/gateway.html>
- Jakarta EE, "Jakarta Messaging" specification. <https://jakarta.ee/specifications/messaging/>
- Chris Richardson, *Microservices Patterns*, Manning, 2018. Chapter 3 covers messaging-based interprocess communication and the transactional outbox.
- Chris Richardson, "Pattern: Messaging", microservices.io. <https://microservices.io/patterns/communication-style/messaging.html>
- CloudEvents specification. <https://cloudevents.io/>
- Wikipedia, "Message-oriented middleware". <https://en.wikipedia.org/wiki/Message-oriented_middleware>
