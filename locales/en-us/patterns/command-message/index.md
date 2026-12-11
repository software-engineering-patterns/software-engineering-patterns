---
title: Command Message
slug: command-message
category: enterprise-integration
kind: pattern
summary: A message that asks one specific receiver to perform an action, carrying the operation name and its arguments.
aliases: []
tags:
  - messaging
  - integration
  - asynchronous
  - distributed-systems
related:
  - message
  - document-message
  - event-message
  - request-reply
  - command
  - point-to-point-channel
  - idempotent-receiver
  - service-activator
---

# Command Message

## Summary

A command message is a [Message](../message/) whose purpose is to make another application do something. It names an operation, such as "reserve stock" or "issue refund", and carries the arguments that operation needs. It travels over a messaging channel instead of a direct call, so the sender can hand off work reliably even when the receiver is busy or offline.

## Intent

Invoke a procedure in another application reliably and asynchronously, by turning the call into a message that a messaging system can store, deliver, and retry.

## Problem

Your order service needs the inventory service to reserve stock when a customer checks out. The obvious approach is a synchronous HTTP call: `POST /reservations`. That works until the inventory service is deploying, overloaded, or briefly unreachable. Then checkout fails, or it hangs, or (worse) it times out after the inventory service actually made the reservation, and nobody knows whether to try again.

You could add retries and timeouts around the HTTP call, and you should if you keep it. But the deeper issue is that the order service only needs the reservation to happen eventually and reliably. It does not need the inventory service to be up at the same moment. A [remote procedure call](https://en.wikipedia.org/wiki/Remote_procedure_call) couples the two services in time: both must be running, reachable, and fast for the request to succeed.

Messaging removes that time coupling, but a raw message channel only moves bytes. If you put "some data about order 1042" on a queue, the receiver has to guess what you want done with it. You need a way to say "please do this specific thing" through a channel that does not require the receiver to be listening right now.

## Context and forces

- **Time coupling is expensive.** Synchronous calls fail whenever the callee is unavailable, and availability multiplies: two services at 99.9 percent give you less than 99.9 percent together.
- **Some work must happen exactly once in effect.** Reserving stock twice or charging a card twice is a real business error, yet messaging systems typically deliver at least once.
- **The sender knows what it wants.** Unlike an event, a command expresses intent from the sender's point of view, and the sender takes responsibility for that request.
- **The receiver owns the decision.** The inventory service may still refuse a reservation (out of stock, unknown warehouse). A command is a request, not a guarantee.
- **Results are often needed.** Many commands need an answer eventually, which pulls in reply channels and correlation.
- **Commands go stale.** A "reserve stock for checkout" command that sits in a queue for six hours may be worse than useless by the time it runs.

## Solution

Package the request as a message whose body (or a header) names the operation and whose body carries the arguments. Send it over a [Point-to-Point Channel](../point-to-point-channel/), so that exactly one consumer processes each command. The receiving application reads the message, dispatches on the operation name to the right handler, and performs the work.

In *Enterprise Integration Patterns*, Gregor Hohpe and Bobby Woolf describe the command message as the messaging counterpart of a procedure call, and note that messaging systems have no special "command" message type: a command message is an ordinary message whose content happens to be a command. The distinction lives in your design and naming, not in the broker. A SOAP request message is a classic example.

The participants are:

- **Sender**: the application that wants the action performed. It builds the command and puts it on the channel.
- **Command message**: carries a type (the operation name, ideally versioned), a unique message identifier, the arguments, and optional metadata such as an expiration time and a [Return Address](../return-address/).
- **Command channel**: usually a point-to-point queue owned by the receiver. Several instances of the receiver can share it as [Competing Consumers](../competing-consumers/).
- **Receiver**: the application that owns the operation. Often a [Service Activator](../service-activator/) bridges the message to an ordinary service method.

Three message kinds share the EIP catalog, and it helps to tell them apart by what the sender expects:

- A command message says "do this" and is addressed to one owner.
- A [Document Message](../document-message/) says "here is some data" and leaves its use to the receiver.
- An [Event Message](../event-message/) says "this happened" and does not care who, if anyone, reacts.

The same idea at the object level is the Gang of Four [Command](../command/) pattern, which turns a request into an object. A command message is that object serialized and sent across a process boundary.

## Structure

```mermaid
sequenceDiagram
    participant O as Order service (sender)
    participant Q as inventory.commands queue
    participant I as Inventory service (receiver)
    O->>Q: ReserveStock {orderId, lines} + messageId, type, expiresAt
    Note over O: Checkout continues; no waiting on inventory
    Q-->>I: deliver (at least once)
    I->>I: check expiry, deduplicate by messageId
    I->>I: dispatch on type to ReserveStock handler
    I-->>Q: acknowledge
```

The order service puts a `ReserveStock` command on the inventory service's command queue and moves on. The broker holds the message until an inventory instance takes it. The receiver checks that the command has not expired, skips it if it has already processed the same message identifier, dispatches on the message type, runs the handler, and only then acknowledges the message. If the receiver crashes mid-way, the broker redelivers.

## Example

The sender and receiver share a small set of typed command definitions. The broker client is declared as an interface, because the pattern is the same whether the channel is RabbitMQ, Azure Service Bus, Amazon SQS, or a JMS queue.

```typescript
export interface MessageHeaders {
  messageId: string;
  messageType: string; // operation name, versioned
  sentAt: string;      // ISO 8601
  replyTo?: string;
  correlationId?: string;
  expiresAt?: string;
}

export interface Message<TBody = unknown> {
  headers: MessageHeaders;
  body: TBody;
}

export interface MessageProducer {
  send(channel: string, message: Message): Promise<void>;
}

export interface MessageConsumer {
  subscribe(channel: string, handler: (message: Message) => Promise<void>): void;
}

// Commands are named in the imperative and addressed to one owner.
export interface ReserveStock {
  orderId: string;
  warehouseId: string;
  lines: { sku: string; quantity: number }[];
}

export interface ReleaseStock {
  orderId: string;
  reason: "order-canceled" | "payment-failed";
}

export type InventoryCommand =
  | { type: "inventory.ReserveStock.v1"; body: ReserveStock }
  | { type: "inventory.ReleaseStock.v1"; body: ReleaseStock };

type CommandType = InventoryCommand["type"];
type BodyOf<T extends CommandType> = Extract<InventoryCommand, { type: T }>["body"];

const COMMAND_TYPES: ReadonlySet<string> = new Set<CommandType>([
  "inventory.ReserveStock.v1",
  "inventory.ReleaseStock.v1",
]);

function isCommandType(type: string): type is CommandType {
  return COMMAND_TYPES.has(type);
}

export const INVENTORY_COMMANDS = "inventory.commands";
```

The sender side wraps the channel in a small typed client so that callers cannot send a misspelled command.

```typescript
export class InventoryCommandSender {
  constructor(private readonly producer: MessageProducer) {}

  async send(
    command: InventoryCommand,
    options: { replyTo?: string; ttlMs?: number } = {},
  ): Promise<string> {
    const now = new Date();
    const messageId = crypto.randomUUID();
    await this.producer.send(INVENTORY_COMMANDS, {
      headers: {
        messageId,
        messageType: command.type,
        sentAt: now.toISOString(),
        ...(options.replyTo ? { replyTo: options.replyTo } : {}),
        ...(options.ttlMs
          ? { expiresAt: new Date(now.getTime() + options.ttlMs).toISOString() }
          : {}),
      },
      body: command.body,
    });
    return messageId;
  }
}
```

The receiver dispatches on the message type. It drops expired commands, routes unknown types to an invalid-message channel instead of crashing, and ignores duplicates.

```typescript
type HandlerMap = {
  [T in CommandType]: (body: BodyOf<T>, headers: MessageHeaders) => Promise<void>;
};

export interface ProcessedMessageStore {
  has(messageId: string): Promise<boolean>;
  add(messageId: string): Promise<void>;
}

export class InventoryCommandProcessor {
  constructor(
    private readonly handlers: HandlerMap,
    private readonly processed: ProcessedMessageStore,
    private readonly producer: MessageProducer,
    private readonly now: () => number = Date.now,
  ) {}

  async onMessage(message: Message): Promise<void> {
    const { headers } = message;

    if (headers.expiresAt && Date.parse(headers.expiresAt) < this.now()) {
      return; // stale command: acknowledge and drop
    }
    if (!isCommandType(headers.messageType)) {
      await this.producer.send("inventory.invalid", message);
      return;
    }
    if (await this.processed.has(headers.messageId)) {
      return; // redelivery of a command we already handled
    }

    // Validate message.body against the command's schema before this cast in production.
    const handler = this.handlers[headers.messageType] as (
      body: unknown,
      headers: MessageHeaders,
    ) => Promise<void>;
    await handler(message.body, headers);
    await this.processed.add(headers.messageId);
  }
}
```

Wiring it together in each service:

```typescript
interface StockLedger {
  reserve(orderId: string, warehouseId: string, lines: ReserveStock["lines"]): Promise<void>;
  release(orderId: string): Promise<void>;
}

declare const broker: MessageProducer & MessageConsumer;
declare const processedStore: ProcessedMessageStore;
declare const stock: StockLedger;

// Inventory service: one owner for these commands.
const processor = new InventoryCommandProcessor(
  {
    "inventory.ReserveStock.v1": (cmd) => stock.reserve(cmd.orderId, cmd.warehouseId, cmd.lines),
    "inventory.ReleaseStock.v1": (cmd) => stock.release(cmd.orderId),
  },
  processedStore,
  broker,
);
broker.subscribe(INVENTORY_COMMANDS, (message) => processor.onMessage(message));

// Order service: ask for a reservation and keep going.
const inventory = new InventoryCommandSender(broker);
await inventory.send(
  {
    type: "inventory.ReserveStock.v1",
    body: { orderId: "ord-1042", warehouseId: "wh-east", lines: [{ sku: "KB-201", quantity: 2 }] },
  },
  { replyTo: "orders.inventory-replies", ttlMs: 15 * 60_000 },
);
```

Two details matter. The `has` then `add` sequence is not atomic: in production, record the message identifier in the same database transaction as the stock change, which is the [Idempotent Receiver](../idempotent-receiver/) pattern. And the reply channel is optional: if the order service needs to know whether the reservation succeeded, it supplies a return address and the inventory service answers with a reply, as described in [Request-Reply](../request-reply/).

## When to use

- One service needs another service to perform an action it owns, and the action can complete after the sender moves on.
- The receiver may be unavailable or slow at times, and you want work to queue up instead of failing.
- You want to level load: a burst of checkout traffic becomes a queue the inventory service drains at its own pace.
- The work is expensive or long-running (report generation, video transcoding, bulk email) and should not hold an HTTP connection open.
- You are orchestrating a multi-step process, such as a [Saga](../saga/) orchestrator telling participants what to do next.

## When to not use

- The caller needs the answer right now to continue a user interaction, and the operation is fast. A direct, synchronous call with a timeout is simpler and easier to debug.
- You want to tell the world that something happened and let others decide what to do. That is an [Event Message](../event-message/); disguising it as a command couples the sender to every reactor.
- You only need to hand over data, and the receiver decides how to use it. Send a [Document Message](../document-message/).
- The operation cannot be made idempotent and you cannot deduplicate, yet the broker delivers at least once. Fix that first, or you will double-charge someone.
- Many receivers should act on the same request. Commands have one owner; fanning a command out to several handlers usually signals that it is really an event.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Removes time coupling: the receiver need not be up when the command is sent | The sender no longer knows immediately whether the action succeeded |
| The broker stores and redelivers, so transient failures do not lose work | At-least-once delivery forces idempotent handlers or deduplication |
| Queues absorb bursts and let receivers scale as competing consumers | Adds a broker to operate, monitor, and secure |
| Explicit, typed operations make the contract between services clear | Sender and receiver share a command vocabulary, a form of coupling |
| Natural fit for orchestration and long-running work | Harder to debug than a stack trace from a direct call |

The central tension is between reliability and immediacy. A command message trades an instant answer for the guarantee that the request will eventually be processed, even through outages. That is a good trade when the business can tolerate "reservation pending" for a few seconds, and a bad one when a user is staring at a spinner waiting for a yes or no. Decide per operation, not per system: many teams use synchronous calls for queries and command messages for state changes that matter.

## Implementation notes

- **Name commands in the imperative.** `ReserveStock`, `IssueRefund`, `SendInvoice`. Past-tense names (`StockReserved`) belong to events, and mixing them confuses everyone.
- **Version the type.** Put a version in the message type or a [Format Indicator](../format-indicator/) header, so that receivers can support old and new shapes during a rollout.
- **Set an expiration.** Commands tied to a user action lose value quickly. A [Message Expiration](../message-expiration/) header lets the broker or receiver discard them.
- **Treat refusal as a normal outcome.** "Out of stock" is a business result, not an exception. Send it as a reply or an event; do not let it bounce the message to the dead-letter queue forever.
- **Route poison messages.** A command that fails repeatedly should land in a [Dead Letter Channel](../dead-letter-channel/) after a bounded number of attempts, with enough headers to diagnose it.
- **Publish reliably.** If the sender changes its own database and sends a command, use a [Transactional Outbox](../transactional-outbox/) so the two cannot diverge.
- **Test the handler without the broker.** Because the processor takes a plain `Message`, unit tests can feed it messages directly, including duplicates and expired ones.

## Known uses

- NServiceBus distinguishes commands from events in its API: commands are sent to one logical endpoint, events are published to subscribers, and by default the framework rejects an attempt to publish a command or send an event.
- MassTransit offers separate `Send` (to a specific queue) and `Publish` (to subscribers) operations for the same reason.
- Jakarta Messaging (formerly JMS) has no command type of its own; command messages are ordinary messages on a queue, often with a `JMSType` or custom property naming the operation.
- SOAP over JMS and SOAP over HTTP request messages are command messages: the body names an operation and its parameters.
- Saga frameworks such as Eventuate Tram send command messages from orchestrators to participant services and receive replies on a reply channel.

## Related patterns

- [Message](../message/): the general pattern; a command message is one of its intents.
- [Document Message](../document-message/): carries data for the receiver to use as it sees fit, with no requested action.
- [Event Message](../event-message/): announces a fact to any interested subscriber; the sender requests nothing.
- [Command](../command/): the in-process object pattern that a command message serializes across a network.
- [Request-Reply](../request-reply/): pairs a command with a reply when the sender needs a result.
- [Point-to-Point Channel](../point-to-point-channel/): the usual channel for commands, so that one receiver performs the action.
- [Idempotent Receiver](../idempotent-receiver/): makes redelivered commands safe.
- [Service Activator](../service-activator/): connects an incoming command to an ordinary service method.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. The source of the pattern. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Command Message", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CommandMessage.html>
- Gregor Hohpe, "Message Construction" (introduction to command, document, and event messages), enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageConstructionIntro.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, chapters 3 and 4 on messaging and sagas. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Messaging", microservices.io. <https://microservices.io/patterns/communication-style/messaging.html>
- Martin Fowler, "What do you mean by 'Event-Driven'?", martinfowler.com, 2017. Useful for separating commands from event notifications. <https://martinfowler.com/articles/201701-event-driven.html>
- Microsoft, "Asynchronous messaging options", Azure Architecture Center. Discusses commands versus events in Azure messaging services. <https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The object-level Command pattern.
- Wikipedia, "Message-oriented middleware". <https://en.wikipedia.org/wiki/Message-oriented_middleware>
