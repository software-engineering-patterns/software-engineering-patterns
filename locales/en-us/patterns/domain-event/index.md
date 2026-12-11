---
title: Domain Event
slug: domain-event
category: domain-driven-design
kind: pattern
summary: An immutable record of something that happened in the domain that domain experts care about, named in the past tense and raised by the model so that other parts of the system can react.
aliases:
  - Business Event
tags:
  - domain-driven-design
  - events
  - eventual-consistency
  - decoupling
related:
  - aggregate
  - application-service
  - transactional-outbox
  - event-sourcing
  - event-message
  - event-carried-state-transfer
  - bounded-context
  - idempotent-receiver
---

# Domain Event

## Summary

A domain event captures a fact that the business cares about, such as "invoice paid" or "shipment delayed", as an object in the model. The aggregate that made the change raises the event; handlers elsewhere react to it, inside the same bounded context or, after translation, in other contexts. Events turn hidden side effects into explicit, named parts of the ubiquitous language.

## Also known as

Business Event. Inside a single process the mechanism is sometimes called "domain event dispatching"; once an event crosses a bounded context it is usually called an integration event.

## Intent

Make the important things that happen in a domain explicit and first-class, so that the model can say "this happened" without knowing who needs to hear it, and so that reactions to a change can be added, removed, or deferred without touching the code that made the change.

## Problem

A billing team owns an `Invoice` aggregate. When the last payment arrives, several things must follow: payment reminders should stop, the customer's credit hold should lift, the warehouse should release a held shipment, and accounting wants a ledger entry. The first version puts all of that inside `Invoice.recordPayment`, or inside the service that calls it. The method now depends on the reminder scheduler, the credit system, the warehouse client, and the ledger. Every new reaction means editing payment code. Tests for "record a payment" need four fakes. And because everything happens in one transaction, a slow warehouse call holds a database lock on the invoice.

Worse, the business conversation is lost. Finance people talk about "when an invoice is paid" as a moment that triggers things. The code has no such moment; it has a numeric comparison buried in the middle of a method, followed by a list of calls.

## Context and forces

- **Experts speak in events.** "When an order ships", "once the policy lapses", "after the claim is approved". Events are often the clearest part of the ubiquitous language, as practices like [Event Storming](../event-storming/) show.
- **Aggregates should stay small and focused.** An aggregate protects its own invariants; it should not orchestrate other aggregates or systems.
- **Some reactions must be consistent, most need only be eventual.** Stopping reminders can lag by a few seconds. Few things truly need to commit in the same transaction as the payment. [Eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency) between aggregates is usually acceptable and much cheaper.
- **Other bounded contexts need to know.** Shipping and accounting live elsewhere, with their own models and release schedules.
- **Messages can be lost or duplicated.** Once events leave the process, you face the usual distributed-systems problems.
- **Indirection has a cost.** Every event makes the flow of control harder to follow in a debugger.

## Solution

Model each significant occurrence as an immutable event object with a past-tense name from the ubiquitous language, a timestamp, the identity of the aggregate that raised it, and the data a reader needs to understand what happened. The aggregate records events as part of its state changes. After the change is persisted, the application layer dispatches the events to handlers.

The participants are:

- **Domain event**: a small immutable value, named as a fact (`InvoicePaid`, not `PayInvoice`). It carries an identifier so handlers can detect duplicates.
- **Raising aggregate**: the [Aggregate](../aggregate/) whose state change constitutes the event. It decides when the event happens; that decision is a business rule.
- **Collector**: the place events wait until they are dispatched, typically a list on the aggregate that the [Application Service](../application-service/) drains.
- **Dispatcher**: an in-process [publish-subscribe](https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern) mechanism that routes each event to its handlers.
- **Handlers**: code that reacts, usually by running another use case against another aggregate, or by translating the event for the outside world.
- **Outbox and translator** (for cross-context delivery): a store that saves outgoing messages in the same transaction as the aggregate, plus a mapping from internal domain events to stable, versioned integration messages.

Domain events are a modeling pattern first and a messaging pattern second. The modeling work (finding the events experts care about and naming them well) delivers value even if every handler runs synchronously in the same process.

## Structure

```mermaid
sequenceDiagram
    participant AS as Application service
    participant Inv as Invoice aggregate
    participant DB as Database (aggregate + outbox)
    participant D as Dispatcher
    participant H as Local handler
    participant Relay as Outbox relay
    AS->>Inv: recordPayment(amount)
    Inv-->>Inv: record PaymentRecorded, InvoicePaid
    AS->>Inv: pullEvents()
    AS->>DB: save invoice, append integration events (one transaction)
    AS->>D: dispatch(events)
    D->>H: InvoicePaid
    Relay->>DB: read unpublished messages
    Relay-->>Relay: publish to broker for other contexts
```

The application service calls the aggregate, which records events as it changes state. The service collects those events, saves the aggregate together with any outgoing integration messages, and dispatches the domain events to local handlers. A separate relay process forwards the outbox rows to a message broker, where other bounded contexts consume them.

## Example

A billing context. `Invoice` raises `PaymentRecorded` for every payment and `InvoicePaid` when the balance reaches zero. Deciding that an invoice is paid is the aggregate's job; reacting to it is not.

```typescript
// ---- Domain events: immutable, past tense, self-describing ----
interface EventBase {
  readonly eventId: string;
  readonly occurredAt: Date;
  readonly invoiceId: string;
}
export interface PaymentRecorded extends EventBase {
  readonly type: "PaymentRecorded";
  readonly amountCents: number;
}
export interface InvoicePaid extends EventBase {
  readonly type: "InvoicePaid";
  readonly customerId: string;
  readonly totalCents: number;
}
export type InvoiceEvent = PaymentRecorded | InvoicePaid;

// ---- Aggregate: decides when events happen ----
export class Invoice {
  private pending: InvoiceEvent[] = [];

  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly totalCents: number,
    private paidCents = 0,
  ) {}

  get isPaid(): boolean {
    return this.paidCents >= this.totalCents;
  }

  recordPayment(amountCents: number, now: Date): void {
    if (!Number.isInteger(amountCents) || amountCents <= 0) throw new Error("Payment must be a positive amount");
    if (this.isPaid) throw new Error(`Invoice ${this.id} is already paid`);

    this.paidCents += amountCents;
    this.pending.push({ type: "PaymentRecorded", eventId: crypto.randomUUID(), occurredAt: now, invoiceId: this.id, amountCents });

    if (this.isPaid) {
      this.pending.push({
        type: "InvoicePaid", eventId: crypto.randomUUID(), occurredAt: now,
        invoiceId: this.id, customerId: this.customerId, totalCents: this.totalCents,
      });
    }
  }

  pullEvents(): InvoiceEvent[] {
    const raised = this.pending;
    this.pending = [];
    return raised;
  }
}
```

A small typed dispatcher routes each event to the handlers registered for its type. The `Extract` helper gives each handler the precise event type it asked for.

```typescript
type EventOfType<K extends InvoiceEvent["type"]> = Extract<InvoiceEvent, { type: K }>;
type AnyHandler = (event: InvoiceEvent) => Promise<void>;

export class DomainEventDispatcher {
  private readonly handlers = new Map<InvoiceEvent["type"], AnyHandler[]>();

  on<K extends InvoiceEvent["type"]>(type: K, handler: (event: EventOfType<K>) => Promise<void>): void {
    const list = this.handlers.get(type) ?? [];
    list.push((event) => handler(event as EventOfType<K>));
    this.handlers.set(type, list);
  }

  async dispatch(events: readonly InvoiceEvent[]): Promise<void> {
    for (const event of events) {
      for (const handler of this.handlers.get(event.type) ?? []) await handler(event);
    }
  }
}
```

The application service saves the invoice, writes a translated integration message to the outbox in the same transaction, and then dispatches domain events to local handlers. Only `InvoicePaid` is published outside the context; `PaymentRecorded` stays internal.

```typescript
export interface IntegrationMessage {
  id: string;
  type: string;
  schemaVersion: number;
  occurredAt: string;
  payload: Record<string, unknown>;
}

interface InvoiceRepository { get(id: string): Promise<Invoice>; save(invoice: Invoice): Promise<void> }
interface Outbox { append(messages: readonly IntegrationMessage[]): Promise<void> }
interface TransactionRunner { inTransaction<T>(work: () => Promise<T>): Promise<T> }

// The published contract is separate from the internal event shape.
function toIntegrationMessage(event: InvoicePaid): IntegrationMessage {
  return {
    id: event.eventId,
    type: "billing.invoice-paid",
    schemaVersion: 1,
    occurredAt: event.occurredAt.toISOString(),
    payload: { invoiceId: event.invoiceId, customerId: event.customerId, amountCents: event.totalCents },
  };
}

export class PaymentsService {
  constructor(
    private readonly invoices: InvoiceRepository,
    private readonly outbox: Outbox,
    private readonly tx: TransactionRunner,
    private readonly dispatcher: DomainEventDispatcher,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async recordPayment(invoiceId: string, amountCents: number): Promise<void> {
    const events = await this.tx.inTransaction(async () => {
      const invoice = await this.invoices.get(invoiceId);
      invoice.recordPayment(amountCents, this.now());
      const raised = invoice.pullEvents();
      await this.invoices.save(invoice);
      const outgoing = raised.filter((e): e is InvoicePaid => e.type === "InvoicePaid").map(toIntegrationMessage);
      await this.outbox.append(outgoing);
      return raised;
    });
    await this.dispatcher.dispatch(events);
  }
}

// ---- Wiring: reactions are added without touching Invoice ----
interface ReminderSchedule { cancelFor(invoiceId: string): Promise<void> }
declare const reminders: ReminderSchedule;
declare const invoices: InvoiceRepository;
declare const outbox: Outbox;
declare const tx: TransactionRunner;

const dispatcher = new DomainEventDispatcher();
dispatcher.on("InvoicePaid", async (event) => {
  await reminders.cancelFor(event.invoiceId); // idempotent: canceling twice is fine
});
dispatcher.on("PaymentRecorded", async (event) => {
  console.info(`payment of ${event.amountCents} cents on ${event.invoiceId}`);
});

const payments = new PaymentsService(invoices, outbox, tx, dispatcher);
await payments.recordPayment("inv-2026-0042", 12_500);
```

Two design choices are visible. First, local handlers run after the commit, so the payment is never rolled back because a reminder service hiccuped; if the process crashes between commit and dispatch, the reminder is canceled late or by a periodic sweep, which this business accepts. Second, anything another context depends on goes through the outbox, so it cannot be lost even if the process dies.

## When to use

- Domain experts describe the business in terms of things that happen, and those moments trigger further work.
- A change to one aggregate should cause changes in other aggregates, and eventual consistency between them is acceptable.
- Other bounded contexts or services need to learn about changes without the source calling them directly.
- You want an audit-friendly record of what happened and when, in business terms.
- New reactions to existing events are added often, and you want to add them without editing the code that raises the event.

## When to not use

- For simple applications where a direct method call is clear and no one else cares about the change. An event with exactly one handler that must run synchronously is an indirect function call.
- When the reaction must be atomic with the change and lives in the same aggregate. Put it in the aggregate method instead.
- As a disguised command. "SendWelcomeEmail" phrased as "WelcomeEmailRequested" is still a command; model it as one.
- When your team cannot yet operate the infrastructure for reliable delivery across processes (outbox relay, broker, idempotent consumers). Start with in-process events.
- For high-frequency technical changes (cache refreshed, row updated) that have no business meaning. Those are infrastructure notifications, not domain events.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Makes business moments explicit in code and in conversation | Control flow becomes harder to trace and debug |
| Decouples the source of a change from its reactions | Ordering, duplication, and loss must be handled once events leave the process |
| Keeps aggregates small and transactions short | Eventual consistency confuses users and developers who expect immediate effects |
| Enables integration between bounded contexts without direct calls | Event schemas become contracts that are hard to change |
| Supports audit trails, analytics, and later [Event Sourcing](../event-sourcing/) | Easy to over-produce events nobody uses |

The central tension is between decoupling and traceability. Every event you add loosens the link between cause and effect, which is exactly what makes the system easy to extend, and exactly what makes it hard to answer "why did this happen?" at three in the morning. Keep the balance by limiting events to facts that experts recognize, keeping handler registration in one visible place, and propagating a correlation identifier from the triggering request through every event and handler so traces stay connected.

## Implementation notes

- **Domain event versus integration event.** Domain events are internal to a [Bounded Context](../bounded-context/) and can change with the model. Integration events, sent as an [Event Message](../event-message/) on a broker, are a public contract. Translate between them explicitly, as the example does, rather than publishing your internal classes.
- **Domain event versus Event Sourcing.** With [Event Sourcing](../event-sourcing/), events are the system of record and the aggregate's state is derived from them. You can use domain events without event sourcing; most systems do.
- **Thin or fat events.** A thin event carries identifiers and lets consumers call back for details. A fat event carries the state consumers need, which is [Event-Carried State Transfer](../event-carried-state-transfer/). Fat events reduce coupling at run time and increase coupling to the schema.
- **When to dispatch.** Dispatching before commit lets handlers join the same transaction, which is simple but couples aggregates and lengthens locks. Dispatching after commit is safer for the source but can lose reactions on a crash. The [Transactional Outbox](../transactional-outbox/) closes that gap for anything that matters.
- **Idempotent handlers.** Delivery across processes is at least once. Use the event identifier to make consumers an [Idempotent Receiver](../idempotent-receiver/).
- **Name events in the past tense, from the domain.** `InvoicePaid` is a fact. `InvoiceUpdated` says nothing; `InvoiceStatusChangedToPaid` leaks implementation.
- **Static dispatch is a trap.** Udi Dahan's early "Domain Events" articles used a static `DomainEvents.Raise` call from inside entities. The later consensus, reflected in Microsoft's guidance, is to collect events on the aggregate and dispatch them from the application layer, which is easier to test and to reason about.
- **Version from day one.** Put a schema version on every integration message and follow additive, backward-compatible changes.

## Known uses

- Spring Data supports domain events through the `@DomainEvents` annotation and the `AbstractAggregateRoot` base class, publishing events when an aggregate is saved through a repository.
- Microsoft's eShopOnContainers reference application raises domain events on aggregates and dispatches them through MediatR before saving, as documented in the .NET microservices architecture guide.
- Axon Framework for Java builds its programming model around events applied by aggregates and handled by event handlers.

## Related patterns

- [Aggregate](../aggregate/): raises domain events when its state changes in a meaningful way.
- [Application Service](../application-service/): collects events after the use case and dispatches or stores them.
- [Transactional Outbox](../transactional-outbox/): makes publication of events to other services reliable.
- [Event Sourcing](../event-sourcing/): stores the event stream as the source of truth rather than as a side effect.
- [Event Message](../event-message/): the messaging pattern used to carry integration events between contexts.
- [Event-Carried State Transfer](../event-carried-state-transfer/): a style of event that carries enough data for consumers to avoid calling back.
- [Bounded Context](../bounded-context/): the boundary that separates internal domain events from published integration events.
- [Idempotent Receiver](../idempotent-receiver/): how consumers cope with duplicate deliveries.
- [Observer](../observer/): the in-process object-oriented pattern that the dispatcher resembles.

## References and further reading

- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Dog Ear Publishing, 2015. Adds Domain Events to the patterns of the original book. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 8, "Domain Events". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Martin Fowler, "Domain Event", martinfowler.com, 2005. <https://martinfowler.com/eaaDev/DomainEvent.html>
- Martin Fowler, "What do you mean by 'Event-Driven'?", martinfowler.com, 2017. <https://martinfowler.com/articles/201701-event-driven.html>
- Microsoft, "Domain events: Design and implementation", .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/domain-events-design-implementation>
- Chris Richardson, "Pattern: Domain event", microservices.io. <https://microservices.io/patterns/data/domain-event.html>
- Udi Dahan, "Domain Events - Salvation", udidahan.com, 2009. <https://udidahan.com/2009/06/14/domain-events-salvation/>
- Mathias Verraes, "Domain Events", verraes.net, 2014. <https://verraes.net/2014/11/domain-events/>
- Harry Percival and Bob Gregory, *Architecture Patterns with Python*, O'Reilly, 2020, chapter 8, "Events and the Message Bus". <https://www.cosmicpython.com/book/chapter_08_events_and_message_bus.html>
- Spring Data Commons reference, "Publishing Events from Aggregate Roots". <https://docs.spring.io/spring-data/commons/reference/repositories/core-domain-events.html>
