---
title: Service Activator
slug: service-activator
category: enterprise-integration
kind: pattern
summary: A thin messaging endpoint that receives a message, turns it into an ordinary call on an application service, and sends any result back as a reply.
aliases: []
tags:
  - messaging
  - endpoints
  - integration
  - decoupling
related:
  - messaging-gateway
  - channel-adapter
  - event-driven-consumer
  - request-reply
  - command-message
  - service-layer
  - invalid-message-channel
  - return-address
---

# Service Activator

## Summary

A Service Activator connects a message channel to a plain application service. It receives a message, extracts the data, calls the service the same way any other client would, and, if the call returns something, packages the result as a reply message. The service itself never knows it was invoked through messaging, so the same code can serve HTTP requests, batch jobs, tests, and queues.

## Intent

Let an application expose a service to messaging clients without putting any messaging code inside the service, so that the service can be invoked synchronously, asynchronously, or from different messaging technologies.

## Problem

Your inventory team has a well-tested `InventoryService.reserve(sku, quantity, orderId)` method. The storefront calls it over HTTP. Now the order pipeline, which runs on a message broker, needs to reserve stock asynchronously, and a warehouse system wants to send reservation commands through a different queue with a slightly different envelope.

The tempting shortcut is to make `InventoryService` read from the queue itself: subscribe in the constructor, parse JSON in the method, acknowledge at the end. Within a month the service has broker imports, retry flags, and reply-queue names mixed into the business logic. Unit tests need a fake broker. The HTTP path starts carrying fields that only make sense for messages. And when the warehouse integration arrives with its own message format, you either duplicate the business method or teach it a second envelope.

The real need is narrower: something has to sit between the channel and the service, own every messaging concern, and leave the service as an ordinary method call.

## Context and forces

- **Business logic should be transport-agnostic.** A service that only works when called from a queue is harder to test and reuse.
- **Messaging has its own concerns.** Deserialization, header handling, acknowledgment, reply addressing, correlation, error routing, and transactions all need a home.
- **One service, many entry points.** The same operation may be invoked through HTTP, a scheduler, and several channels with different message formats.
- **Synchronous services, asynchronous callers.** The service may be a fast, local method call; the caller may be on another continent and expect an answer minutes later.
- **Errors mean different things.** A malformed message is not the same as a business rejection, and neither is the same as a transient database outage.
- **Thin is good, invisible is risky.** A very generic, reflection-based activator saves code but hides which messages call which methods.

## Solution

Place a Service Activator between the channel and the service. The activator is a [Message Endpoint](../message-endpoint/) that does four jobs:

1. **Receive** a message from the channel, as an [Event-Driven Consumer](../event-driven-consumer/) or a [Polling Consumer](../polling-consumer/).
2. **Translate** the message into the service's parameters, validating structure and types.
3. **Invoke** the service like any other client, typically a method on a [Service Layer](../service-layer/) object.
4. **Reply**, for two-way interactions, by wrapping the return value in a reply message, sending it to the request's [Return Address](../return-address/), and copying the request's [Correlation Identifier](../correlation-identifier/).

The participants are:

- **Request channel**: where callers send [Command Messages](../command-message/) or documents.
- **Service Activator**: owns all messaging details, including acknowledgment and error routing.
- **Service**: plain application code with no messaging dependencies.
- **Reply channel** (optional): where results go, chosen by the request.
- **Invalid Message Channel**: where the activator sends messages it cannot interpret.

An activator can be hard-wired to one operation or dispatch on a message type or header to several. Hohpe and Woolf note it can be one-way (fire and forget) or two-way ([Request-Reply](../request-reply/)).

## Structure

```mermaid
flowchart LR
    C[Client] -->|ReserveStock command| Q[(inventory.commands)]
    Q --> A[Service Activator]
    A -->|reserve sku, qty, orderId| S[InventoryService]
    S -->|Reservation| A
    A -->|reply + correlation id| RQ[(reply channel from message)]
    A -->|unparseable| IQ[(invalid messages)]
    H[HTTP controller] -->|same call| S
```

The client sends a command to the request channel and names a reply channel in a header. The activator consumes it, validates the payload, and calls `InventoryService`. It wraps the result in a reply, copies the correlation ID, and sends it where the request asked. Malformed messages go to the invalid message channel. Note the HTTP controller on the side: it calls the very same service method, which is the whole point.

## Example

The service is plain TypeScript and knows nothing about messages.

```typescript
export class InsufficientStockError extends Error {
  constructor(public readonly sku: string, public readonly available: number) {
    super(`Only ${available} units of ${sku} available`);
    this.name = "InsufficientStockError";
  }
}

export interface Reservation {
  reservationId: string;
  sku: string;
  quantity: number;
  expiresAt: string;
}

export interface InventoryService {
  reserve(sku: string, quantity: number, orderId: string): Promise<Reservation>;
}
```

The activator owns parsing, dispatching, replies, and error routing. The broker client is a small interface so the example is not tied to one product.

```typescript
interface Message {
  id: string;
  headers: Record<string, string | undefined>;
  body: string;
}

interface Broker {
  consume(queue: string, handler: (m: Message) => Promise<void>): void;
  send(queue: string, message: Omit<Message, "id">): Promise<void>;
}

interface ReserveStockCommand {
  sku: string;
  quantity: number;
  orderId: string;
}

function parseReserveStock(body: string): ReserveStockCommand {
  const data: unknown = JSON.parse(body);
  if (typeof data !== "object" || data === null) throw new TypeError("Body must be an object");
  const { sku, quantity, orderId } = data as Record<string, unknown>;
  if (typeof sku !== "string" || typeof orderId !== "string") throw new TypeError("sku and orderId are required");
  if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity <= 0) {
    throw new TypeError("quantity must be a positive integer");
  }
  return { sku, quantity, orderId };
}

export class ReserveStockActivator {
  constructor(
    private readonly broker: Broker,
    private readonly inventory: InventoryService,
    private readonly invalidChannel = "inventory.invalid",
  ) {}

  start(requestQueue: string): void {
    this.broker.consume(requestQueue, (message) => this.handle(message));
  }

  private async handle(message: Message): Promise<void> {
    let command: ReserveStockCommand;
    try {
      command = parseReserveStock(message.body);
    } catch (error) {
      await this.broker.send(this.invalidChannel, {
        headers: { ...message.headers, "x-invalid-reason": String(error), "x-original-id": message.id },
        body: message.body,
      });
      return; // consumed: retrying a malformed message will never help
    }

    const replyTo = message.headers["reply-to"];
    const correlationId = message.headers["correlation-id"] ?? message.id;

    try {
      const reservation = await this.inventory.reserve(command.sku, command.quantity, command.orderId);
      if (replyTo) await this.reply(replyTo, correlationId, "StockReserved", reservation);
    } catch (error) {
      if (error instanceof InsufficientStockError) {
        // A business outcome, not a failure: tell the caller.
        if (replyTo) {
          await this.reply(replyTo, correlationId, "StockUnavailable", {
            sku: error.sku,
            available: error.available,
            orderId: command.orderId,
          });
        }
        return;
      }
      throw error; // infrastructure failure: let the broker redeliver
    }
  }

  private reply(queue: string, correlationId: string, type: string, payload: unknown): Promise<void> {
    return this.broker.send(queue, {
      headers: { "correlation-id": correlationId, "message-type": type, "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  }
}

declare const broker: Broker;
declare const inventoryService: InventoryService;

new ReserveStockActivator(broker, inventoryService).start("inventory.commands");
```

The activator sorts outcomes into three buckets. A malformed message goes to the [Invalid Message Channel](../invalid-message-channel/) and is consumed, because redelivering it will never help. A business rejection, insufficient stock, becomes a normal reply that the order pipeline can act on. Anything else is rethrown so the broker redelivers it and, after enough attempts, moves it to a [Dead Letter Channel](../dead-letter-channel/). Because redelivery is possible, `reserve` should be keyed on `orderId` so that a second delivery returns the existing reservation; see [Idempotent Receiver](../idempotent-receiver/).

Testing the service needs no broker at all. Testing the activator needs only a fake `Broker` and a stub `InventoryService`.

## When to use

- You have an existing service, often in a [Service Layer](../service-layer/), that must also be reachable through messaging.
- The same operation is invoked from several transports or message formats and you want one implementation of the business logic.
- You want messaging concerns (acknowledgment, replies, correlation, error channels) in one testable place.
- You plan to swap brokers or run the service in a different hosting model later, such as a serverless function triggered by a queue.
- Consumers need asynchronous access to a service that is synchronous internally.

## When to not use

- The application you need to connect is a third-party system whose code you cannot change. That calls for a [Channel Adapter](../channel-adapter/), which connects an application's existing API, files, or database to the messaging system.
- Your application is the caller, sending requests out over messaging. That is a [Messaging Gateway](../messaging-gateway/), the mirror image of the activator.
- The handler is pure messaging plumbing with no reusable service behind it, for example a [Message Translator](../message-translator/) step in a pipeline. A separate service layer would be ceremony.
- A generic, reflection-driven activator would let any message invoke any method. That turns the queue into a remote procedure call surface with no contract; prefer explicit mappings.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Keeps business code free of messaging dependencies | One more layer per operation to write and maintain |
| Lets one service serve HTTP, queues, and batch callers | Easy to blur: activators accumulate business rules over time |
| Centralizes acknowledgment, replies, and error routing | Generic, reflection-based activators hide which messages call what |
| Makes both service and activator easy to unit test | The service's synchronous signature can encourage chatty, fine-grained messages |
| Smooths broker migrations | Errors must be mapped carefully between exceptions and messages |

The central tension is between thinness and responsibility. The activator should be as thin as possible so that business behavior lives in the service and is shared by every entry point. Yet it is also the only place that can tell a malformed message from a business rejection from a transient outage, and getting that classification wrong causes either lost messages or endless redelivery. Keep business decisions in the service and messaging decisions in the activator; if you find yourself writing an `if` about customer status inside the activator, move it.

## Implementation notes

- **Map errors deliberately.** Decide which exceptions become replies, which go to the invalid message channel, and which trigger redelivery. Write that mapping down and test it.
- **Mind transactions.** If the service writes to a database and the activator acknowledges the message, consider a [Transactional Client](../transactional-client/) or an idempotent service so that a crash between the two does not double-apply work.
- **Pass context explicitly.** Correlation IDs, tenant IDs, and tracing headers should travel from message headers into the service through an explicit context object, not through globals.
- **Scale with consumers.** Running several activator instances on one queue gives you [Competing Consumers](../competing-consumers/) for free, as long as the service tolerates concurrency.
- **Serverless platforms are activators.** Queue-triggered functions such as AWS Lambda with Amazon SQS or Azure Functions with a Service Bus trigger implement the receive half; your function body should still delegate to a plain service.
- **Keep the message contract separate.** Define `ReserveStockCommand` as a message schema, distinct from the service's method parameters, so each can evolve on its own.

## Known uses

- Spring Integration's `@ServiceActivator` annotation and `<service-activator>` element invoke a bean method for each message and send non-null return values to the output or reply channel.
- Apache Camel documents the Service Activator EIP, implemented by routing to a bean or processor.
- Jakarta EE (formerly Java EE) [message-driven beans](https://en.wikipedia.org/wiki/Message-driven_bean) receive messages and typically delegate to session beans that hold business logic.
- AWS Lambda event source mappings for Amazon SQS and Azure Functions Service Bus triggers deliver messages to a function that calls application code.

## Related patterns

- [Messaging Gateway](../messaging-gateway/): the outbound mirror image; it hides messaging from code that sends requests, while the activator hides it from code that receives them.
- [Channel Adapter](../channel-adapter/): connects an application you do not control to a channel; the activator connects a service you do control.
- [Event-Driven Consumer](../event-driven-consumer/) and [Polling Consumer](../polling-consumer/): the two ways an activator can receive messages.
- [Request-Reply](../request-reply/), [Return Address](../return-address/), [Correlation Identifier](../correlation-identifier/): the conventions a two-way activator follows when replying.
- [Command Message](../command-message/): the usual kind of message an activator turns into a method call.
- [Service Layer](../service-layer/): the usual target of the activator's call.
- [Invalid Message Channel](../invalid-message-channel/): where the activator sends messages it cannot understand.
- [Message Dispatcher](../message-dispatcher/): distributes messages among several performers, which may themselves be activators.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 10, "Messaging Endpoints", introduces Service Activator. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Service Activator", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingAdapter.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, "Service Layer". <https://martinfowler.com/eaaCatalog/serviceLayer.html>
- Spring Integration reference documentation, "Service Activator". <https://docs.spring.io/spring-integration/reference/service-activator.html>
- Apache Camel documentation, "Service Activator". <https://camel.apache.org/components/latest/eips/service-activator.html>
- Amazon Web Services, "Using Lambda with Amazon SQS", AWS Lambda Developer Guide. <https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html>
- Microsoft, "Azure Service Bus trigger for Azure Functions", Azure Functions documentation. <https://learn.microsoft.com/en-us/azure/azure-functions/functions-bindings-service-bus-trigger>
- Wikipedia, "Message-driven bean". <https://en.wikipedia.org/wiki/Message-driven_bean>
