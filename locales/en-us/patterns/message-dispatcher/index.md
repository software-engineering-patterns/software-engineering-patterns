---
title: Message Dispatcher
slug: message-dispatcher
category: enterprise-integration
kind: pattern
summary: One consumer receives messages from a channel and hands each one to a performer, so many performers can work in coordination behind a single endpoint.
aliases:
  - Dispatcher and Performers
tags:
  - messaging
  - concurrency
  - integration
  - eip
related:
  - competing-consumers
  - event-driven-consumer
  - content-based-router
  - selective-consumer
  - thread-pool
  - service-activator
  - sequential-convoy
  - reactor
---

# Message Dispatcher

## Summary

A message dispatcher is a single consumer on a channel that does not process messages itself. It receives each message and passes it to a performer: a worker taken from a pool, or a handler chosen by message type. Because one component sees every message, it can coordinate the performers in ways that independent consumers cannot, such as keeping messages for the same order in sequence or giving each message type its own handler.

## Also known as

Dispatcher and Performers. Inside frameworks the dispatcher is often invisible: a listener container, an executor channel, or a "parallel consumer" library.

## Intent

Let multiple performers process messages from one channel concurrently while a single dispatcher controls which performer gets each message and when.

## Problem

A warehouse management system consumes a single stream of order events: `OrderPlaced`, `OrderAmended`, `OrderCanceled`, and `StockReserved`. Throughput outgrew one handler thread, so the team tried [Competing Consumers](../competing-consumers/) by starting eight consumer processes on the queue.

Throughput went up, and so did a new kind of bug. When a customer placed an order and canceled it two seconds later, the two events often landed on different consumers. Sometimes the cancel was processed first, found no order, and was discarded; then the placement created a pick list for an order that no longer existed. Pickers walked the aisles for goods nobody wanted.

The team also found that each consumer opened its own broker connection and database pool, and that the "one event type per handler" structure they wanted would have required a separate queue and consumer per type, which the upstream team was not willing to publish.

What they needed was parallelism across different orders, strict order within the same order, and one place to route each event type to the right code, all without changing the channel.

## Context and forces

- **Throughput.** Processing must be concurrent; one handler at a time is too slow.
- **Ordering per key.** Messages about the same entity must be processed in arrival order, while unrelated entities can proceed in parallel.
- **Shared resources.** Broker connections, sessions, and caches are expensive or not thread-safe, so not every worker can have its own.
- **Specialized handling.** Different message types need different code, but they arrive on one channel.
- **Control.** Someone has to decide how much work is in flight and when to stop taking messages.
- **Simplicity.** Coordination logic is easy to get subtly wrong, and every in-process queue is one more place for messages to wait or be lost.

## Solution

Put one dispatcher on the channel and give it a set of performers. Hohpe and Woolf describe the solution as a dispatcher "that will consume messages from a channel and distribute them to performers." The dispatcher is the only consumer the broker sees. For each message it obtains a performer, either by taking any free one from a pool or by choosing a specialized one based on message properties, and hands the message over. Performers process messages concurrently, typically on their own threads or async tasks.

This differs from Competing Consumers in where the decision is made. With competing consumers, the broker decides which consumer gets a message and the consumers know nothing of each other. With a message dispatcher, your code decides, inside one process, so it can apply rules the broker does not know about: per-key ordering, type-based routing, priority, or a concurrency limit shared by all performers.

It also differs from a [Content-Based Router](../content-based-router/). A router sends messages to other channels; a dispatcher hands them to objects in the same process, with no extra channel in between. And it differs from a [Selective Consumer](../selective-consumer/), where the messaging system filters messages before delivery; the dispatcher receives everything and decides afterward.

The participants are:

- **Dispatcher**: consumes from the channel, chooses a performer, enforces concurrency limits, and acknowledges or rejects messages when performers finish.
- **Performers**: the objects that do the work. They may be identical workers from a [Thread Pool](../thread-pool/) or specialized handlers registered per message type.
- **Dispatch policy**: the rule for choosing a performer (any free one, by type, by key) and for ordering work.

## Structure

```mermaid
flowchart LR
    Q[(order-events queue)] --> D{Dispatcher}
    D -->|OrderPlaced| P1[Placement performer]
    D -->|OrderAmended| P2[Amendment performer]
    D -->|OrderCanceled| P3[Cancellation performer]
    D -->|StockReserved| P4[Reservation performer]
```

The broker delivers every message to the dispatcher. The dispatcher looks at the message type to choose a performer and at the order ID to choose a lane. Messages in the same lane run one after another; different lanes run in parallel, up to a global limit. When a performer finishes, the dispatcher acknowledges the message to the broker.

## Example

This dispatcher routes order events by type, keeps per-order ordering through lanes (promise chains keyed by order ID), and caps total concurrency. Its `dispatch` method resolves only when a slot is free, so the consumer that calls it naturally slows down when performers are busy.

```typescript
interface InboundMessage {
  type: string;
  key: string; // the entity whose messages must stay in order
  body: unknown;
  ack(): Promise<void>;
  reject(requeue: boolean): Promise<void>;
}

type Performer = (body: unknown) => Promise<void>;

export class MessageDispatcher {
  private readonly performers = new Map<string, Performer>();
  private readonly lanes = new Map<string, Promise<void>>();
  private readonly waiting: Array<() => void> = [];
  private active = 0;

  constructor(private readonly maxInFlight: number) {}

  register<T>(type: string, parse: (raw: unknown) => T, perform: (msg: T) => Promise<void>): this {
    this.performers.set(type, (raw) => perform(parse(raw)));
    return this;
  }

  async dispatch(message: InboundMessage): Promise<void> {
    const performer = this.performers.get(message.type);
    if (!performer) {
      await message.reject(false); // unknown type: let the broker dead-letter it
      return;
    }

    await this.acquire();
    const previous = this.lanes.get(message.key) ?? Promise.resolve();
    const current = previous.then(async () => {
      try {
        await performer(message.body);
        await message.ack();
      } catch (error) {
        console.error(`${message.type} for ${message.key} failed`, error);
        await message.reject(false);
      } finally {
        this.release();
      }
    });
    this.lanes.set(message.key, current);
    void current.then(() => {
      if (this.lanes.get(message.key) === current) this.lanes.delete(message.key);
    });
  }

  async drain(): Promise<void> {
    await Promise.all([...this.lanes.values()]);
  }

  private acquire(): Promise<void> {
    if (this.active < this.maxInFlight) {
      this.active++;
      return Promise.resolve();
    }
    return new Promise((resolve) => this.waiting.push(resolve));
  }

  private release(): void {
    const next = this.waiting.shift();
    if (next) next(); // hand the slot straight to the next waiter
    else this.active--;
  }
}

// Usage
interface OrderPlaced { orderId: string; lines: Array<{ sku: string; quantity: number }> }
interface OrderCanceled { orderId: string; reason: string }

declare const pickLists: {
  create(orderId: string, lines: OrderPlaced["lines"]): Promise<void>;
  cancel(orderId: string): Promise<void>;
};
declare function subscribe(queue: string, onMessage: (m: InboundMessage) => Promise<void>): Promise<void>;

const dispatcher = new MessageDispatcher(16)
  .register("OrderPlaced", (raw) => raw as OrderPlaced, (e) => pickLists.create(e.orderId, e.lines))
  .register("OrderCanceled", (raw) => raw as OrderCanceled, (e) => pickLists.cancel(e.orderId));

// The consumer awaits dispatch, so it stops taking messages when all 16 slots are busy.
await subscribe("warehouse.order-events", (message) => dispatcher.dispatch(message));
```

Two design choices are worth calling out. Lanes give per-order ordering without a lock: each message for order 7781 is chained onto the previous one, so the cancel cannot overtake the placement, while order 7782 proceeds independently. And the slot is acquired before the message joins its lane, which keeps memory bounded but means a message waiting behind a slow predecessor in its lane holds a slot. With many hot keys, consider acquiring the slot inside the lane instead, at the cost of unbounded queuing in memory. Neither choice is free; pick the one whose failure mode you prefer.

## When to use

- You need concurrency, but some messages (same customer, same order, same account) must be processed in sequence.
- One channel carries several message types and you want each type handled by its own performer without introducing more channels.
- Broker connections or sessions are expensive or single-threaded, as Jakarta Messaging sessions are, so you want one receiver feeding many workers.
- You want one global limit on in-flight work across all message types in a process.
- The broker cannot do competing consumers well (for example, a partitioned log where one partition maps to one consumer) and you need more parallelism than you have partitions.

## When to not use

- Messages are independent and unordered. Plain [Competing Consumers](../competing-consumers/) scale across machines with no in-process coordination code.
- Different message types deserve different deployment, scaling, or ownership. Route them to separate channels with a [Content-Based Router](../content-based-router/) or a [Datatype Channel](../datatype-channel/).
- The broker can filter for you. [Selective Consumers](../selective-consumer/) let the messaging system do the routing, which avoids receiving messages only to discard them.
- You need cross-machine ordering per key. An in-process dispatcher only orders within one process; use partitions or sessions, see [Sequential Convoy](../sequential-convoy/).
- Your listener framework already offers concurrency and per-key ordering. Do not build a second dispatcher on top of it.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Per-key ordering with parallelism across keys | Ordering holds only within one process; a rebalance or restart can still reorder |
| One connection or session feeds many performers | The dispatcher is a single point of throughput in that process |
| Type-based routing without extra channels | Messages wait in process memory, invisible to broker metrics |
| A single concurrency limit protects downstream systems | Acknowledgment becomes your responsibility and is easy to get wrong |
| Performers stay simple and unaware of messaging | Hot keys can starve other work if slots are held while waiting |

The central tension is between coordination and simplicity. Competing consumers give you parallelism for free but no control over who gets what. A dispatcher gives you that control, and in exchange you own an in-process scheduler: its queues, its limits, its acknowledgment logic, and its shutdown sequence. That is worth it when ordering per key or type-based routing is a real requirement. When it is not, let the broker do the dispatching.

## Implementation notes

- **Acknowledge in the performer's outcome, not on dispatch.** Acknowledging when the message is handed off loses it if the process dies before the performer finishes.
- **Limit in-flight work and apply it at receive time.** Make the receive path wait when performers are busy, so the broker keeps the backlog instead of process memory.
- **Mind acknowledgment order.** Some brokers acknowledge cumulatively (Kafka commits an offset, not individual messages). With per-key parallelism, commit only up to the lowest offset that has completed, or a crash will skip unfinished messages. Libraries such as Confluent's Parallel Consumer handle this bookkeeping for Kafka.
- **Watch for [starvation](https://en.wikipedia.org/wiki/Starvation_(computer_science)).** A single hot key can occupy its lane indefinitely; monitor lane length and consider a per-key limit.
- **Drain on shutdown.** Stop receiving, wait for lanes to finish, then close the connection.
- **Test ordering explicitly.** Feed interleaved events for a few keys with random performer delays, and assert that each key's events were handled in order.

## Known uses

- Jakarta Messaging defines optional application server facilities (`ConnectionConsumer` and `ServerSessionPool`) through which a server receives messages and hands them to a pool of sessions, the mechanism behind message-driven bean pools.
- Spring Integration models dispatching explicitly with a `MessageDispatcher` interface; executor channels and load-balancing dispatchers hand messages to subscribed handlers.
- Confluent's Parallel Consumer library processes Kafka records concurrently within one consumer, with ordering by key or partition and offset tracking.
- Apache Camel documents how its routes and selectors realize the Message Dispatcher pattern.

## Related patterns

- [Competing Consumers](../competing-consumers/): the broker distributes messages among independent consumers; the dispatcher does it in process.
- [Event-Driven Consumer](../event-driven-consumer/): the usual way the dispatcher itself receives messages.
- [Content-Based Router](../content-based-router/): routes to channels rather than to in-process performers.
- [Selective Consumer](../selective-consumer/): lets the messaging system choose messages per consumer instead.
- [Thread Pool](../thread-pool/): the typical source of generic performers.
- [Service Activator](../service-activator/): a common shape for a performer, turning the message into a service call.
- [Sequential Convoy](../sequential-convoy/): per-group ordering at the broker level.
- [Reactor](../reactor/): a related demultiplexing pattern for I/O events rather than messages.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 10, "Messaging Endpoints".
- Gregor Hohpe and Bobby Woolf, "Message Dispatcher", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageDispatcher.html>
- Apache Camel documentation, "Message Dispatcher". <https://camel.apache.org/components/latest/eips/message-dispatcher.html>
- Spring Integration reference documentation, "Message Channel Implementations". <https://docs.spring.io/spring-integration/reference/channel/implementations.html>
- Confluent, Parallel Consumer for Apache Kafka. <https://github.com/confluentinc/parallel-consumer>
- Jakarta EE, "Jakarta Messaging" specification. <https://jakarta.ee/specifications/messaging/>
- Douglas Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000.
- Brian Goetz et al., *Java Concurrency in Practice*, Addison-Wesley, 2006. Chapters 6 and 8 cover task execution and thread pools.
- Microsoft, "Sequential Convoy pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sequential-convoy>
- Wikipedia, "Thread pool". <https://en.wikipedia.org/wiki/Thread_pool>
