---
title: Compensating Transaction
slug: compensating-transaction
category: resilience
kind: pattern
summary: Undo the effects of steps that already committed by running new operations that semantically reverse them, when a multi-step operation cannot be rolled back atomically.
aliases:
  - Compensation
  - Compensating Action
tags:
  - distributed-systems
  - transactions
  - consistency
  - microservices
related:
  - saga
  - two-phase-commit
  - idempotency-key
  - retry
  - transactional-outbox
  - orchestration
  - choreography
  - process-manager
---

# Compensating Transaction

## Summary

A compensating transaction reverses the business effect of work that has already been committed. When a multi-step operation spans services or data stores that cannot share one atomic transaction, and a later step fails, you cannot roll the earlier steps back. Instead, you run new operations that undo them in business terms: refund the charge, release the reservation, cancel the shipment. The system ends up consistent, though not as if nothing had happened.

## Also known as

Compensation, compensating action, semantic undo.

## Intent

Restore a system to a consistent state after a partially completed, eventually consistent operation fails, by recording each completed step and executing a defined reversing action for each one.

## Problem

An online store places an order in three steps, each owned by a different service with its own database: reserve stock in inventory, charge the card through payments, and book a courier through shipping. Each step commits locally as soon as it succeeds.

One afternoon, payment succeeds and stock is reserved, but the shipping service rejects the booking because the delivery address is outside every courier's area. The order cannot be fulfilled. Yet the customer's card has been charged $84.00, and three units of stock are held for an order that will never ship.

A database rollback is not available. The charge was committed in a different system an hour ago in some cases, and already appears on the customer's banking app. Inventory's transaction closed long ago. A [two-phase commit](https://en.wikipedia.org/wiki/Two-phase_commit_protocol) across three services and an external payment provider is not realistic: the provider does not support it, and holding locks across services for seconds or minutes would cripple throughput.

What the store needs is a way to say, for each step that did happen, what the opposite business action is, and a reliable way to run those actions even if the process crashes halfway through cleaning up.

## Context and forces

- **No global transaction.** Services own their data, and external systems do not join your transactions. [ACID](https://en.wikipedia.org/wiki/ACID) guarantees end at each service boundary.
- **Effects are visible immediately.** Other users and systems may have seen or acted on the intermediate state: the stock count dropped, the charge was emailed.
- **Undo is not always exact.** Some actions cannot be reversed literally. A sent email cannot be unsent; a refund is a new transaction, not the deletion of the old one; a canceled booking may carry a fee.
- **Compensation can fail too.** The refund call can time out. The process running the compensation can crash.
- **Order matters.** Steps often depend on earlier ones, so reversals usually run in reverse order.
- **Operations take time.** A long-running business process may span minutes or days, far longer than any lock should be held.

## Solution

For every step in the multi-step operation, define a compensating action alongside the forward action. Record each step durably as it completes. If a later step fails, walk back through the record and run the compensations for the completed steps, usually in reverse order.

The compensating action is a semantic inverse, not a physical one:

| Forward action | Compensating action |
| --- | --- |
| Reserve 3 units of SKU-123 | Release the reservation |
| Charge $84.00 | Refund $84.00 (a new transaction that references the charge) |
| Book courier pickup | Cancel the booking (possibly with a fee) |
| Send "order confirmed" email | Send "order canceled" email |

The participants are:

- **Coordinator**: runs the forward steps, records progress, detects failure, and drives compensation. It can be a central orchestrator or the participants themselves reacting to events.
- **Compensation log**: a durable record of which steps completed, with the data each compensation needs, such as the charge ID or reservation ID.
- **Step handlers**: the services that perform forward and compensating actions.
- **Compensations**: idempotent, retryable operations that reverse each step's business effect.

The work proceeds without locks spanning steps, which is what makes the approach scale, and what makes intermediate states visible. Hector Garcia-Molina and Kenneth Salem formalized this idea in their 1987 paper on sagas: a long-lived transaction is split into a sequence of shorter transactions, each paired with a compensating transaction. Today the [Saga](../saga/) is the name for the whole sequence and its coordination; the compensating transaction is the reversing mechanism inside it. You can use compensation without a full saga framework (for example, to undo a single side effect in an otherwise local operation), and every saga that can fail after its first step depends on compensation.

## Structure

```mermaid
sequenceDiagram
    participant C as Coordinator
    participant L as Compensation log
    participant I as Inventory
    participant P as Payments
    participant S as Shipping
    C->>I: reserve stock
    I-->>C: reservation r-91
    C->>L: record step 1 (r-91)
    C->>P: charge card
    P-->>C: charge ch-55
    C->>L: record step 2 (ch-55)
    C->>S: book courier
    S-->>C: rejected
    C->>L: mark compensating
    C->>P: refund ch-55
    C->>L: step 2 compensated
    C->>I: release r-91
    C->>L: step 1 compensated, order failed
```

The coordinator writes to the log after each forward step and after each compensation, so a crash at any point leaves enough information to resume. On failure, it compensates the completed steps in reverse order. If a compensation fails, it retries; if it keeps failing, the operation is parked for human attention rather than abandoned.

## Example

The orchestrator below runs steps in order, persists progress after each step, compensates in reverse on failure, retries compensations with backoff, and can resume from the log after a crash. Each compensation receives the output of its forward step, such as the charge ID.

```typescript
export interface Step<Ctx, Out> {
  name: string;
  execute: (ctx: Ctx) => Promise<Out>;
  compensate: (ctx: Ctx, output: Out) => Promise<void>;
}

type StepRecord = { name: string; output: unknown; compensated: boolean };

export interface OperationLog {
  id: string;
  status: "running" | "compensating" | "completed" | "compensated" | "needs-attention";
  steps: StepRecord[];
  failure?: string;
}

export interface LogStore {
  save(log: OperationLog): Promise<void>;
  load(id: string): Promise<OperationLog | undefined>;
}

export class CompensationFailedError extends Error {
  constructor(public readonly operationId: string, public readonly step: string, cause: unknown) {
    super(`Compensation of "${step}" failed for ${operationId}`, { cause });
    this.name = "CompensationFailedError";
  }
}

export class CompensatingOrchestrator<Ctx> {
  constructor(
    private readonly steps: ReadonlyArray<Step<Ctx, any>>,
    private readonly store: LogStore,
    private readonly maxCompensationAttempts = 5,
  ) {}

  async run(id: string, ctx: Ctx): Promise<OperationLog> {
    const log: OperationLog = (await this.store.load(id)) ?? { id, status: "running", steps: [] };
    if (log.status === "compensating") return this.compensate(log, ctx);
    if (log.status !== "running") return log; // already finished; running twice is safe

    for (const step of this.steps.slice(log.steps.length)) {
      try {
        const output = await step.execute(ctx);
        log.steps.push({ name: step.name, output, compensated: false });
        await this.store.save(log);
      } catch (error) {
        log.status = "compensating";
        log.failure = `${step.name}: ${String(error)}`;
        await this.store.save(log);
        return this.compensate(log, ctx);
      }
    }
    log.status = "completed";
    await this.store.save(log);
    return log;
  }

  private async compensate(log: OperationLog, ctx: Ctx): Promise<OperationLog> {
    for (const record of [...log.steps].reverse()) {
      if (record.compensated) continue;
      const step = this.steps.find((s) => s.name === record.name);
      if (!step) throw new Error(`Unknown step ${record.name}`);

      for (let attempt = 1; ; attempt++) {
        try {
          await step.compensate(ctx, record.output);
          record.compensated = true;
          await this.store.save(log);
          break;
        } catch (error) {
          if (attempt >= this.maxCompensationAttempts) {
            log.status = "needs-attention";
            await this.store.save(log);
            throw new CompensationFailedError(log.id, record.name, error);
          }
          await new Promise((r) => setTimeout(r, 2 ** attempt * 200 + Math.random() * 200));
        }
      }
    }
    log.status = "compensated";
    await this.store.save(log);
    return log;
  }
}
```

Here are the order steps. Every call passes an idempotency key derived from the order ID and the step, so a retried forward step or compensation never charges or refunds twice.

```typescript
interface PlaceOrder {
  orderId: string;
  customerId: string;
  lines: { sku: string; quantity: number }[];
  totalCents: number;
  currency: string;
  address: { postalCode: string; country: string };
}

const placeOrderSteps = [
  {
    name: "reserve-stock",
    execute: (o: PlaceOrder) => inventory.reserve(o.lines, { idempotencyKey: `${o.orderId}:reserve` }),
    compensate: (o: PlaceOrder, r: { reservationId: string }) =>
      inventory.release(r.reservationId, { idempotencyKey: `${o.orderId}:release` }),
  } satisfies Step<PlaceOrder, { reservationId: string }>,
  {
    name: "charge-card",
    execute: (o: PlaceOrder) =>
      payments.charge(o.customerId, o.totalCents, o.currency, { idempotencyKey: `${o.orderId}:charge` }),
    // A refund is a new transaction that references the original charge.
    compensate: (o: PlaceOrder, c: { chargeId: string }) =>
      payments.refund(c.chargeId, { reason: "order_failed", idempotencyKey: `${o.orderId}:refund` }),
  } satisfies Step<PlaceOrder, { chargeId: string }>,
  {
    name: "book-courier",
    execute: (o: PlaceOrder) => shipping.book(o.orderId, o.address, { idempotencyKey: `${o.orderId}:book` }),
    compensate: (o: PlaceOrder, b: { bookingId: string }) =>
      shipping.cancel(b.bookingId, { idempotencyKey: `${o.orderId}:cancel` }),
  } satisfies Step<PlaceOrder, { bookingId: string }>,
];

const orchestrator = new CompensatingOrchestrator<PlaceOrder>(placeOrderSteps, postgresLogStore);

const order: PlaceOrder = {
  orderId: "ord_2024_0611_7731",
  customerId: "cus_4410",
  lines: [{ sku: "SKU-123", quantity: 3 }],
  totalCents: 8_400,
  currency: "USD",
  address: { postalCode: "99723", country: "US" },
};

const result = await orchestrator.run(order.orderId, order);
if (result.status === "compensated") {
  await notifications.send(order.customerId, "order-could-not-ship", { orderId: order.orderId, reason: result.failure });
}

type Opts = { idempotencyKey: string };
declare const inventory: {
  reserve(lines: PlaceOrder["lines"], opts: Opts): Promise<{ reservationId: string }>;
  release(reservationId: string, opts: Opts): Promise<void>;
};
declare const payments: {
  charge(customerId: string, cents: number, currency: string, opts: Opts): Promise<{ chargeId: string }>;
  refund(chargeId: string, opts: Opts & { reason: string }): Promise<void>;
};
declare const shipping: {
  book(orderId: string, address: PlaceOrder["address"], opts: Opts): Promise<{ bookingId: string }>;
  cancel(bookingId: string, opts: Opts): Promise<void>;
};
declare const notifications: { send(customerId: string, template: string, data: object): Promise<void> };
declare const postgresLogStore: LogStore;
```

The flow in the problem now ends cleanly: shipping rejects the booking, the orchestrator refunds the charge and releases the stock, and the customer receives a clear message instead of a silent charge. If the process crashes after the refund, a recovery job calling `run` with the same order ID finds the log in `compensating` status, skips the refund already marked done, and releases the stock. The customer-facing notification belongs outside the compensations, because "your order could not ship" is a new business event, not the reversal of an earlier one.

## When to use

- A business operation spans several services, databases, or external systems that cannot join a single atomic transaction.
- Each step has a meaningful business reversal: release, refund, cancel, credit.
- Holding locks across all steps would be too slow, or impossible because a participant is an external API.
- The operation can tolerate being temporarily inconsistent and visible in intermediate states.
- You need a dependable record of what happened and what was undone, for support and audit.

## When to not use

- When all the data lives in one database that supports transactions. Use a local transaction; it is simpler and stronger.
- When a step cannot be reversed in any acceptable way, such as releasing a physical shipment or publishing information. Reorder the steps so irreversible ones come last, after every step that can fail, and treat them as the point of no return.
- When intermediate states must never be visible to anyone, for example in a ledger that must always balance. Use a transaction or a design that avoids the intermediate state.
- When the steps are so tightly coupled that every failure needs a different, hand-crafted recovery. Model the process explicitly with a [Process Manager](../process-manager/) instead of pretending each step has one generic inverse.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Works across services and external systems with no shared transaction manager | Only eventual consistency; others can observe and act on intermediate states |
| No long-held distributed locks, so steps scale independently | Every step needs a designed, tested compensation, roughly doubling the work |
| Business-meaningful reversals fit real-world rules (refunds, cancellation fees) | Some actions have no true inverse, or have side effects that remain |
| Durable log gives an audit trail and crash recovery | Compensations can fail and need retries, alerts, and manual intervention paths |
| Can model long-running processes that last minutes or days | Concurrent operations on the same data can conflict with partially applied work |

The central tension is between autonomy and isolation. Compensating transactions let each service commit independently and keep working without global locks, and the price is that other operations can see, and depend on, work that is later undone. A product might be shown as out of stock for a few seconds because of a reservation that is about to be released. Reduce the damage by ordering steps carefully (reversible and likely-to-fail steps first, irreversible ones last), by using pending or tentative states that other readers can recognize, and by making every forward step and compensation idempotent.

## Implementation notes

- **Make compensations [idempotent](https://en.wikipedia.org/wiki/Idempotence).** A compensation may run more than once after crashes and retries. Use an [Idempotency Key](../idempotency-key/) per step, as in the example.
- **Persist before acting on the result.** Record each completed step before starting the next. Use a [Transactional Outbox](../transactional-outbox/) when a step's local write and its outgoing message must commit together.
- **Handle compensation of unknown outcomes.** If a forward call timed out, you do not know whether it happened. Compensations should tolerate "nothing to undo", for example a refund of a charge that does not exist.
- **Put pivot steps last.** Identify the step after which the operation must complete (such as capturing payment or dispatching goods), and ensure everything after it can only be retried, never compensated.
- **Plan for manual resolution.** Some compensations will fail permanently. Route them to a queue that operators review, with enough context in the log to act.
- **Consider semantic locks.** Mark records as pending (an order in `PENDING` state, a reservation that expires) so other operations can tell tentative work from final work.
- **Choose a coordination style.** A central coordinator ([Orchestration](../orchestration/)) makes the compensation order explicit and easy to follow; event-driven participants ([Choreography](../choreography/)) decouple services but spread the logic around.

## Known uses

- Payment platforms model refunds and voids as separate operations that reference the original charge, which is compensation by design.
- Workflow engines such as Temporal, Camunda, and AWS Step Functions support compensation steps in long-running workflows.
- The Business Process Model and Notation (BPMN) standard includes compensation events and compensation handlers.
- Microsoft's Azure Architecture Center documents the Compensating Transaction pattern for cloud workflows, and Axon Framework and Eventuate Tram provide saga support in Java.
- Travel booking systems that reserve flights, hotels, and cars from different providers cancel completed reservations when a later booking fails.

## Related patterns

- [Saga](../saga/): the sequence of local transactions and compensations, and the coordination around it.
- [Two-Phase Commit](../two-phase-commit/): the atomic alternative, viable only when all participants support it and blocking is acceptable.
- [Idempotency Key](../idempotency-key/): makes forward steps and compensations safe to retry.
- [Retry](../retry/): the first response to a transient failure, before deciding to compensate.
- [Transactional Outbox](../transactional-outbox/): reliably records progress and publishes step events together.
- [Orchestration](../orchestration/): a central coordinator that drives steps and compensations.
- [Choreography](../choreography/): participants react to events, including failure events that trigger compensation.
- [Process Manager](../process-manager/): models a multi-step process with explicit state when recovery logic is complex.

## References and further reading

- Hector Garcia-Molina and Kenneth Salem, "Sagas", *Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data*, ACM, 1987. <https://doi.org/10.1145/38713.38742>
- Jim Gray and Andreas Reuter, *Transaction Processing: Concepts and Techniques*, Morgan Kaufmann, 1992.
- Microsoft, "Compensating Transaction pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction>
- Microsoft, "Saga design pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Chris Richardson, "Pattern: Saga", microservices.io. <https://microservices.io/patterns/data/saga.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, chapter 4, "Managing transactions with sagas". <https://www.manning.com/books/microservices-patterns>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017.
- Wikipedia, "Compensating transaction". <https://en.wikipedia.org/wiki/Compensating_transaction>
