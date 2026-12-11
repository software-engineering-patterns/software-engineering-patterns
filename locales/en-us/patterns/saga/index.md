---
title: Saga
slug: saga
category: distributed-systems
kind: pattern
summary: Run a business transaction that spans several services as a sequence of local transactions, undoing completed steps with compensating actions when a later step fails.
aliases:
  - Long-running transaction
  - Long-lived transaction
tags:
  - distributed-systems
  - microservices
  - consistency
  - transactions
  - workflow
related:
  - compensating-transaction
  - two-phase-commit
  - transactional-outbox
  - orchestration
  - choreography
  - process-manager
  - idempotent-receiver
  - routing-slip
---

# Saga

## Summary

A saga splits one business transaction into a sequence of local transactions, each committed by a single service against its own database. If a step fails, the saga runs compensating transactions for the steps that already committed, in reverse order, so the system ends in a consistent state without ever holding a lock across services. You trade the instant, all-or-nothing atomicity of a distributed transaction for [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency) and explicit undo logic.

## Also known as

Long-running transaction, long-lived transaction (LLT). Hector Garcia-Molina and Kenneth Salem coined "saga" in 1987 for long-lived transactions inside a single database; the microservices community later borrowed the term for workflows that cross service boundaries.

## Intent

Keep data consistent across several services, each owning its own database, for a business operation that must either complete as a whole or be semantically undone, without using a distributed lock or a global commit protocol.

## Problem

Picture an online store split into an order service, an inventory service, a payment service, and a shipping service, each with its own database (see [Database per Service](../database-per-service/)). Placing an order has to do four things: create the order, reserve stock, charge the customer's card, and book a courier. In a monolith with one relational database you would wrap all four writes in one [ACID](https://en.wikipedia.org/wiki/ACID) transaction and let the database roll everything back if the courier booking failed.

With four databases, there is no single transaction to wrap them in. The textbook answer is [Two-Phase Commit](../two-phase-commit/) (2PC), but it is a poor fit here. The payment provider is a third-party HTTP API that will never join your transaction coordinator. Your message broker and your NoSQL inventory store may not support the XA protocol at all. And 2PC holds locks in every participant until the slowest one votes, so one sluggish service blocks stock and payment rows for everyone else.

Without some discipline, failures leave a mess. The card is charged, the courier booking fails, and now a customer has paid for stock that is still reserved and an order that will never ship. Someone has to notice, refund the charge, and release the stock. A saga makes that "someone" a designed, tested part of the system instead of a support ticket.

## Context and forces

- **Each service owns its data.** No service may write directly into another's tables, so cross-service atomicity has to be built from messages or calls.
- **Global locks do not scale.** Holding locks across services for the length of a remote call harms availability and throughput, and some participants (external APIs) cannot hold locks at all.
- **Some steps cannot be rolled back.** An email sent or a card charged stays done. The best you can do is a semantic undo: a follow-up email, a refund.
- **Business operations often take a long time.** Waiting for a fraud check, a human approval, or a warehouse can take minutes or days, far longer than any database transaction should stay open.
- **Failures happen mid-flight.** The process running the workflow can crash between steps, so progress must be recorded durably and the workflow must resume.
- **Intermediate states are visible.** Without isolation, other requests can see an order that is "pending payment" and must behave sensibly.

## Solution

Model the business transaction as an ordered list of steps. Each step is a local transaction in one service, and each step that might need undoing has a matching compensating transaction that semantically reverses it. Run the steps one by one. If every step succeeds, the saga is complete. If step *n* fails, run the compensations for steps *n - 1* down to 1, and the saga ends in a consistent, if unsuccessful, state.

Chris Richardson's classification of steps is the most useful tool for designing one:

- **Compensatable transactions** can be undone by a compensation: reserve stock (compensate: release it), create an order in a pending state (compensate: mark it rejected).
- **The pivot transaction** is the go or no-go point. Once it commits, the saga is committed to finishing. Authorizing the payment is a typical pivot.
- **Retriable transactions** follow the pivot and are guaranteed to succeed eventually, given enough retries: confirm the order, book shipping with a fallback courier.

Order the steps so that risky, easily undone work comes first, the pivot sits in the middle, and only work that can always be retried to success comes after it.

There are two ways to coordinate the steps:

- **[Orchestration](../orchestration/):** a saga orchestrator tells each participant what to do and reacts to its reply. The flow lives in one place, which makes it easy to read, test, and monitor.
- **[Choreography](../choreography/):** there is no coordinator. Each service listens for events from the previous step and publishes its own. This keeps services decoupled but scatters the flow across many codebases.

The participants are:

- **Saga definition**: the ordered steps, their compensations, and their classification.
- **Saga coordinator** (orchestrator, or the collective event handlers in choreography): drives the steps and decides when to compensate.
- **Saga log**: durable state recording which steps have committed, so a crashed coordinator can resume.
- **Participants**: the services that execute local transactions and compensations, idempotently.

## Structure

```mermaid
sequenceDiagram
    participant O as Order saga orchestrator
    participant I as Inventory service
    participant P as Payment service
    participant S as Shipping service
    O->>I: reserveStock(orderId)
    I-->>O: reserved
    O->>P: authorizePayment(orderId) (pivot)
    P-->>O: declined
    Note over O: payment failed, compensate
    O->>I: releaseStock(orderId)
    I-->>O: released
    Note over O: saga ends as "compensated", order rejected
```

The orchestrator persists its progress after each step. Here inventory commits a reservation, then the payment (the pivot) fails. The orchestrator walks backward through the committed steps and runs their compensations, so stock returns to the shelf. Had payment succeeded, the saga would have passed the pivot and the shipping step would be retried until it succeeded instead of triggering a rollback.

## Example

This orchestrator runs steps in order, persists progress to a saga log, compensates in reverse on failure before the pivot, and retries steps after the pivot instead of compensating. The saga ID doubles as an [Idempotency Key](../idempotency-key/) for every participant call, so retries and replays after a crash are safe.

```typescript
type StepKind = "compensatable" | "pivot" | "retriable";
type SagaStatus = "running" | "compensating" | "completed" | "compensated" | "stuck";

interface SagaStep<C> {
  name: string;
  kind: StepKind;
  execute(ctx: C): Promise<void>;
  compensate?(ctx: C): Promise<void>; // required for compensatable steps
}

interface SagaRecord {
  sagaId: string;
  sagaType: string;
  status: SagaStatus;
  completedSteps: string[];
  failure?: string;
  updatedAt: Date;
}

interface SagaLog {
  save(record: SagaRecord): Promise<void>;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function withRetries(action: () => Promise<void>, attempts: number): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await action();
    } catch (error) {
      if (attempt >= attempts) throw error;
      await sleep(Math.min(30_000, 200 * 2 ** attempt) * Math.random());
    }
  }
}

export class SagaOrchestrator<C extends { sagaId: string }> {
  constructor(
    private readonly sagaType: string,
    private readonly steps: readonly SagaStep<C>[],
    private readonly log: SagaLog,
  ) {
    for (const step of steps) {
      if (step.kind === "compensatable" && !step.compensate) {
        throw new Error(`Step "${step.name}" is compensatable but has no compensation`);
      }
    }
  }

  async run(ctx: C): Promise<SagaRecord> {
    const record: SagaRecord = {
      sagaId: ctx.sagaId,
      sagaType: this.sagaType,
      status: "running",
      completedSteps: [],
      updatedAt: new Date(),
    };
    await this.persist(record);

    let pastPivot = false;
    for (const step of this.steps) {
      try {
        // After the pivot there is no going back: retry hard instead of compensating.
        await withRetries(() => step.execute(ctx), pastPivot ? 10 : 1);
      } catch (error) {
        record.failure = `${step.name}: ${String(error)}`;
        if (pastPivot) {
          record.status = "stuck"; // needs an operator; never silently compensate past the pivot
          await this.persist(record);
          return record;
        }
        return this.compensate(ctx, record);
      }
      record.completedSteps.push(step.name);
      if (step.kind === "pivot") pastPivot = true;
      await this.persist(record);
    }

    record.status = "completed";
    await this.persist(record);
    return record;
  }

  private async compensate(ctx: C, record: SagaRecord): Promise<SagaRecord> {
    record.status = "compensating";
    await this.persist(record);
    for (const name of [...record.completedSteps].reverse()) {
      const step = this.steps.find((s) => s.name === name);
      if (!step?.compensate) continue;
      // Compensations must eventually succeed, so they get generous retries.
      await withRetries(() => step.compensate!(ctx), 20);
    }
    record.status = "compensated";
    await this.persist(record);
    return record;
  }

  private persist(record: SagaRecord): Promise<void> {
    record.updatedAt = new Date();
    return this.log.save({ ...record, completedSteps: [...record.completedSteps] });
  }
}
```

Here is the order placement saga. Creating the order in a pending state and reserving stock are compensatable, authorizing payment is the pivot, and confirming the order and booking shipping are retriable.

```typescript
interface PlaceOrderContext {
  sagaId: string;
  orderId: string;
  customerId: string;
  lines: { sku: string; quantity: number }[];
  totalCents: number;
}

declare const orders: {
  createPending(orderId: string, customerId: string): Promise<void>;
  reject(orderId: string, reason: string): Promise<void>;
  confirm(orderId: string): Promise<void>;
};
declare const inventory: {
  reserve(key: string, lines: PlaceOrderContext["lines"]): Promise<void>;
  release(key: string): Promise<void>;
};
declare const payments: {
  authorize(key: string, customerId: string, amountCents: number): Promise<void>;
};
declare const shipping: { book(key: string, orderId: string): Promise<void> };
declare const sagaLog: SagaLog;

const placeOrder = new SagaOrchestrator<PlaceOrderContext>(
  "place-order",
  [
    {
      name: "create-order",
      kind: "compensatable",
      execute: (c) => orders.createPending(c.orderId, c.customerId),
      compensate: (c) => orders.reject(c.orderId, "saga compensated"),
    },
    {
      name: "reserve-stock",
      kind: "compensatable",
      execute: (c) => inventory.reserve(c.sagaId, c.lines),
      compensate: (c) => inventory.release(c.sagaId),
    },
    {
      name: "authorize-payment",
      kind: "pivot",
      execute: (c) => payments.authorize(c.sagaId, c.customerId, c.totalCents),
    },
    { name: "confirm-order", kind: "retriable", execute: (c) => orders.confirm(c.orderId) },
    { name: "book-shipping", kind: "retriable", execute: (c) => shipping.book(c.sagaId, c.orderId) },
  ],
  sagaLog,
);

const result = await placeOrder.run({
  sagaId: crypto.randomUUID(),
  orderId: "ord-10482",
  customerId: "cus-311",
  lines: [{ sku: "KB-TKL-RED", quantity: 1 }],
  totalCents: 12_900,
});
console.log(`Saga ${result.sagaId} finished as ${result.status}`);
```

Three details carry most of the weight. The order is created as "pending" first, so customers and other services see an honest intermediate state instead of a confirmed order that might vanish. Each participant receives the saga ID as an idempotency key, which makes repeated calls harmless. And the saga never compensates after the pivot: a booking failure there is retried, and if retries run out the saga is parked as "stuck" for a human rather than refunding a customer whose payment went through.

In production you would not run this in memory alone. Participants would be called through messages written with a [Transactional Outbox](../transactional-outbox/), and a recovery job would reload records left in "running" or "compensating" after a crash and continue them from `completedSteps`.

## When to use

- A business operation must update data owned by two or more services, and each service has its own database.
- One or more participants cannot take part in a distributed transaction: third-party APIs, message brokers, or NoSQL stores without XA support.
- The operation can take seconds to days (approvals, fraud checks, warehouse picking), so holding locks for its duration is impossible.
- Every step that might need undoing has a meaningful business-level reversal: release, cancel, refund, credit.
- You can tolerate, and design the user experience around, intermediate states like "pending" or "processing".

## When to not use

- All the data lives in one database. Use a local ACID transaction; it is simpler and stronger.
- You need strict isolation, such as a bank ledger where no reader may ever see a half-applied transfer. A saga cannot give you that.
- A step has no sensible compensation and cannot be placed after a pivot. Redesign the flow, or keep that work inside one service.
- The "services" are really one deployable unit split for organizational reasons. Merging the data may be cheaper than building sagas between them.
- The operation is a single call to one service that retries internally. [Retry](../retry/) with an idempotency key is enough.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No distributed locks, so services stay available and independent | No isolation: other transactions see intermediate states |
| Works with participants that cannot join 2PC, such as external APIs | Every compensatable step needs a hand-written, tested compensation |
| Supports long-running business processes of minutes or days | Compensation is semantic, not exact: a refund is not an unsent charge |
| Progress is explicit and observable in the saga log | More moving parts: a coordinator or event chain, a log, recovery jobs |
| Failure handling becomes a designed part of the domain | Debugging a choreographed saga means correlating events across services |

The central tension is between autonomy and isolation. Sagas buy each service the freedom to commit locally and move on, and they pay with the "I" in ACID. Between the first step and the last, the world can see a reserved-but-unpaid order, and a concurrent saga can act on that state. Treat this as a design problem, not a bug. Use countermeasures such as semantic locks (a "pending" flag that other operations respect), commutative updates, rereading values before the pivot, and ordering steps so the riskiest work happens before anything visible is committed.

## Implementation notes

- **Make every step and every compensation idempotent.** Messages are delivered at least once and the coordinator may replay a step after a crash. Participants should deduplicate, for example with a [Transactional Inbox](../transactional-inbox/) or an [Idempotent Receiver](../idempotent-receiver/).
- **Compensations must not fail permanently.** Retry them with backoff, alert when they keep failing, and give operators a way to finish them by hand.
- **Handle the "compensate before execute" race.** With asynchronous messaging, a cancel request can arrive before the original reserve request. Participants should record a tombstone so the late reserve becomes a no-op.
- **Publish reliably.** A step that updates its database and then sends a message must not lose the message if it crashes in between. Pair sagas with the [Transactional Outbox](../transactional-outbox/).
- **Correlate everything.** Put the saga ID on every message and log line (see [Correlation Identifier](../correlation-identifier/)); it is the only way to trace a saga across services.
- **Choose the style by complexity.** Choreography is fine for three or four steps owned by one team. Beyond that, an orchestrator keeps the flow understandable. An orchestrated saga is a specific use of the [Process Manager](../process-manager/) pattern from enterprise integration.
- **Distinguish from neighbors.** [Compensating Transaction](../compensating-transaction/) describes how to undo one piece of work; a saga is the whole sequence that decides when to invoke those undos. A [Routing Slip](../routing-slip/) passes a list of steps along with the message, which suits linear flows without central state but makes compensation harder.
- **Test failure at every step.** Parameterize a test that fails step 1, then step 2, and so on, and assert the final state of every participant.

## Known uses

- Temporal and Cadence are workflow engines frequently used to implement orchestrated sagas, with durable execution standing in for the saga log.
- AWS Step Functions documentation describes implementing sagas with state machines and catch-and-compensate branches.
- The Eventuate Tram Sagas framework, by Chris Richardson, implements orchestrated sagas for Java and Spring.
- NServiceBus and MassTransit offer saga support (MassTransit calls its orchestrators "state machine sagas").
- Axon Framework provides saga support for event-driven Java applications.

## Related patterns

- [Compensating Transaction](../compensating-transaction/): the undo action for a single step; sagas compose many of them.
- [Two-Phase Commit](../two-phase-commit/): the atomic, locking alternative that sagas replace when participants are autonomous.
- [Transactional Outbox](../transactional-outbox/): lets each saga step commit its state and its outgoing message atomically.
- [Transactional Inbox](../transactional-inbox/): makes participants safe against redelivered saga commands.
- [Orchestration](../orchestration/): central coordination style for sagas.
- [Choreography](../choreography/): event-driven coordination style for sagas.
- [Process Manager](../process-manager/): the messaging pattern an orchestrated saga is built on.
- [Routing Slip](../routing-slip/): a lighter way to sequence steps, with weaker failure handling.

## References and further reading

- Hector Garcia-Molina and Kenneth Salem, "Sagas", *Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data*, 1987. The original paper. <https://doi.org/10.1145/38713.38742>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, chapter 4, "Managing transactions with sagas". <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Saga", microservices.io. <https://microservices.io/patterns/data/saga.html>
- Microsoft, "Saga design pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Microsoft, "Compensating Transaction pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, "Process Manager". <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ProcessManager.html>
- Pat Helland, "Life beyond Distributed Transactions: an Apostate's Opinion", Conference on Innovative Data Systems Research (CIDR), 2007.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapter 9, "Consistency and Consensus".
- Wikipedia, "Long-running transaction". <https://en.wikipedia.org/wiki/Long-running_transaction>
- Wikipedia, "Compensating transaction". <https://en.wikipedia.org/wiki/Compensating_transaction>
