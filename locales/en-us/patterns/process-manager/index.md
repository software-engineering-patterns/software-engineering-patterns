---
title: Process Manager
slug: process-manager
category: enterprise-integration
kind: pattern
summary: Coordinate a multi-step, message-driven process from one stateful component that receives every intermediate result and decides which message to send next.
aliases:
  - Process coordinator
  - Workflow coordinator
tags:
  - messaging
  - workflow
  - orchestration
  - integration
  - state-machine
related:
  - routing-slip
  - saga
  - orchestration
  - choreography
  - correlation-identifier
  - aggregator
  - mediator
  - message-store
---

# Process Manager

## Summary

A process manager is a component that runs a business process made of several message exchanges. It keeps one state record per running process instance, receives every reply and event that belongs to that instance, and decides from the current state and the new message what to send next. The steps stay simple services; the process manager holds the flow.

## Also known as

Process coordinator, workflow coordinator. In domain-driven design and CQRS circles the same idea is often called a "saga", which overlaps with, but is not the same as, the [Saga](../saga/) pattern for distributed transactions.

## Intent

Route a message through several processing steps when the steps are not known at design time and are not strictly sequential: when the next step depends on intermediate results, when steps run in parallel, and when the process must wait, time out, or compensate.

## Problem

Consider order fulfillment in an online store. When an order is placed:

1. The inventory service must reserve stock, and the payment service must authorize the card. These can run at the same time.
2. If both succeed, the shipping service books a carrier.
3. If payment is declined, the stock reservation must be released and the customer told.
4. If stock is short, the order may be split: ship what is available now, back-order the rest, and only capture payment for what ships.
5. If the payment service has not answered within 15 minutes, the order goes to a manual review queue.

A [Routing Slip](../routing-slip/) cannot express this, because it plans the whole route at the start and steps 3 to 5 depend on results that do not exist yet. You could let the services react to each other's events (inventory publishes "reserved", payment listens and authorizes, shipping listens for "authorized"), but then the rules of the process are smeared across four codebases. Ask "what happens when payment times out after stock is reserved?" and nobody can point to the answer.

The process has rules of its own, and they need a home.

## Context and forces

- **The next step depends on what just happened.** Branches, retries, and alternative paths are driven by intermediate results.
- **Some steps run in parallel and must be joined.** Shipping waits for both reservation and authorization.
- **Processes take time.** Minutes, days, or weeks may pass between steps, and the process must survive restarts and deployments.
- **Messages arrive out of order and more than once.** The coordinator must handle duplicates and late replies.
- **Services should stay ignorant of the flow.** The payment service authorizes payments; it should not know that shipping comes next.
- **A central coordinator is a dependency.** It must be available, scalable, and correct, and it can grow into a god object if every rule lands there.

## Solution

Introduce a process manager that sits at the hub of the flow. A trigger message (here, `OrderPlaced`) creates a new process instance with its own state record. The process manager sends command messages to the services and asks them to reply to its own input channel. Every reply carries a [Correlation Identifier](../correlation-identifier/) so the process manager can load the right instance. For each incoming message it loads the state, applies the process rules, saves the new state, and sends the next commands.

The participants are:

- **Trigger message**: starts a new process instance.
- **Process manager**: the stateless processing logic plus the routing rules. It is often modeled as a [finite-state machine](https://en.wikipedia.org/wiki/Finite-state_machine).
- **Process instance state**: one durable record per running process, keyed by correlation ID, holding the current state and any data the remaining steps need.
- **Processing steps**: the services that do the actual work, each with a request channel and a reply channel.
- **Timers**: scheduled messages that wake the process manager when an expected reply does not arrive in time.

The process manager is the messaging form of [Orchestration](../orchestration/). Its counterpart is [Choreography](../choreography/), where there is no hub and each service reacts to events. It is also the usual way to implement an orchestrated [Saga](../saga/): the saga describes how to keep data consistent across services with compensating actions, and a process manager is the component that drives those actions. An [Aggregator](../aggregator/) is also stateful and correlation-driven, but it only collects related messages into one; a process manager decides what happens next.

## Structure

```mermaid
sequenceDiagram
    participant Shop as Order service
    participant PM as Fulfillment process manager
    participant Store as Process state store
    participant Inv as Inventory
    participant Pay as Payments
    participant Ship as Shipping
    Shop->>PM: OrderPlaced(orderId)
    PM->>Store: create instance (Started)
    PM->>Inv: ReserveStock(orderId)
    PM->>Pay: AuthorizePayment(orderId)
    Inv-->>PM: StockReserved(orderId)
    PM->>Store: save (Reserved, awaiting payment)
    Pay-->>PM: PaymentAuthorized(orderId)
    PM->>Store: save (ReadyToShip)
    PM->>Ship: BookShipment(orderId)
    Ship-->>PM: ShipmentBooked(orderId)
    PM->>Store: save (Completed)
```

Every arrow into the process manager is a reply correlated by order ID. After each reply the process manager loads the instance, decides, saves, and sends. The services never talk to each other. If `PaymentDeclined` had arrived instead, the process manager would have sent `ReleaseStock` to inventory and `NotifyCustomer` to the notification service.

## Example

The core of a good process manager is a pure decision function: given the current state and one message, return the new state and the commands to send. Keeping it pure makes the rules easy to read and to test. The surrounding handler deals with loading, saving, and sending.

```typescript
type FulfillmentEvent =
  | { type: "OrderPlaced"; orderId: string; amountCents: number; skus: string[] }
  | { type: "StockReserved"; orderId: string }
  | { type: "StockUnavailable"; orderId: string; missingSkus: string[] }
  | { type: "PaymentAuthorized"; orderId: string; authorizationId: string }
  | { type: "PaymentDeclined"; orderId: string; reason: string }
  | { type: "PaymentTimedOut"; orderId: string }
  | { type: "ShipmentBooked"; orderId: string; trackingNumber: string };

type Command =
  | { to: "inventory"; type: "ReserveStock" | "ReleaseStock"; orderId: string; skus: string[] }
  | { to: "payments"; type: "AuthorizePayment"; orderId: string; amountCents: number }
  | { to: "payments"; type: "VoidAuthorization"; orderId: string; authorizationId: string }
  | { to: "shipping"; type: "BookShipment"; orderId: string }
  | { to: "notifications"; type: "NotifyCustomer"; orderId: string; template: string }
  | { to: "review"; type: "OpenManualReview"; orderId: string; reason: string }
  | { to: "timer"; type: "ScheduleTimeout"; orderId: string; event: "PaymentTimedOut"; afterMs: number };

type Status = "Started" | "ReadyToShip" | "Shipping" | "Completed" | "Canceled" | "InReview";

interface FulfillmentState {
  orderId: string;
  status: Status;
  skus: string[];
  stockReserved: boolean;
  authorizationId?: string;
  version: number;
}

interface Decision { state: FulfillmentState; commands: Command[] }

const PAYMENT_TIMEOUT_MS = 15 * 60_000;

function decide(state: FulfillmentState | undefined, event: FulfillmentEvent): Decision | undefined {
  if (event.type === "OrderPlaced") {
    if (state) return undefined; // duplicate trigger
    return {
      state: { orderId: event.orderId, status: "Started", skus: event.skus, stockReserved: false, version: 0 },
      commands: [
        { to: "inventory", type: "ReserveStock", orderId: event.orderId, skus: event.skus },
        { to: "payments", type: "AuthorizePayment", orderId: event.orderId, amountCents: event.amountCents },
        { to: "timer", type: "ScheduleTimeout", orderId: event.orderId, event: "PaymentTimedOut", afterMs: PAYMENT_TIMEOUT_MS },
      ],
    };
  }
  if (!state || state.status !== "Started") {
    return state?.status === "Shipping" && event.type === "ShipmentBooked"
      ? { state: { ...state, status: "Completed" }, commands: [{ to: "notifications", type: "NotifyCustomer", orderId: state.orderId, template: "order-shipped" }] }
      : undefined; // late or duplicate message for a finished step: ignore
  }

  switch (event.type) {
    case "StockReserved":
      return advance({ ...state, stockReserved: true });
    case "PaymentAuthorized":
      return advance({ ...state, authorizationId: event.authorizationId });
    case "PaymentDeclined":
      return cancel(state, "payment-declined");
    case "StockUnavailable":
      return cancel(state, "out-of-stock");
    case "PaymentTimedOut":
      return state.authorizationId
        ? undefined // already authorized; the timer fired late
        : { state: { ...state, status: "InReview" }, commands: [{ to: "review", type: "OpenManualReview", orderId: state.orderId, reason: "payment timeout" }] };
    default:
      return undefined;
  }
}

// Join point: ship only when both parallel branches have succeeded.
function advance(state: FulfillmentState): Decision {
  if (state.stockReserved && state.authorizationId) {
    return { state: { ...state, status: "Shipping" }, commands: [{ to: "shipping", type: "BookShipment", orderId: state.orderId }] };
  }
  return { state, commands: [] };
}

// Compensate whatever already succeeded.
function cancel(state: FulfillmentState, template: string): Decision {
  const commands: Command[] = [{ to: "notifications", type: "NotifyCustomer", orderId: state.orderId, template }];
  if (state.stockReserved) commands.push({ to: "inventory", type: "ReleaseStock", orderId: state.orderId, skus: state.skus });
  if (state.authorizationId) commands.push({ to: "payments", type: "VoidAuthorization", orderId: state.orderId, authorizationId: state.authorizationId });
  return { state: { ...state, status: "Canceled" }, commands };
}
```

The handler wraps the decision in the mechanics: load by correlation ID, decide, save with an optimistic version check, then send. Saving and sending should be atomic; the [Transactional Outbox](../transactional-outbox/) is the usual way to get there.

```typescript
class ConcurrencyError extends Error {}

interface ProcessStore {
  load(orderId: string): Promise<FulfillmentState | undefined>;
  // Writes the state and queues the commands in one transaction; throws ConcurrencyError on a stale version.
  saveAndQueue(state: FulfillmentState, expectedVersion: number | undefined, commands: Command[]): Promise<void>;
}

class FulfillmentProcessManager {
  constructor(private readonly store: ProcessStore) {}

  async handle(event: FulfillmentEvent): Promise<void> {
    for (let attempt = 1; attempt <= 3; attempt++) {
      const current = await this.store.load(event.orderId);
      const decision = decide(current, event);
      if (!decision) return;
      const next = { ...decision.state, version: (current?.version ?? -1) + 1 };
      try {
        await this.store.saveAndQueue(next, current?.version, decision.commands);
        return;
      } catch (error) {
        if (!(error instanceof ConcurrencyError) || attempt === 3) throw error;
        // Another reply for the same order won the race; reload and decide again.
      }
    }
  }
}
```

Testing the rules needs no infrastructure at all:

```typescript
const placed = decide(undefined, { type: "OrderPlaced", orderId: "o-1", amountCents: 12_500, skus: ["PUMP-7"] })!;
const reserved = decide(placed.state, { type: "StockReserved", orderId: "o-1" })!;
const declined = decide(reserved.state, { type: "PaymentDeclined", orderId: "o-1", reason: "insufficient funds" })!;
console.log(declined.state.status, declined.commands.map((c) => c.type));
// Canceled [ 'NotifyCustomer', 'ReleaseStock' ]
```

## When to use

- A business process spans several services, and the next step depends on the results of earlier ones.
- Steps run in parallel and must be joined, or the process must wait for timers, deadlines, or human decisions.
- Failures in late steps require compensating earlier ones, and you want those rules in one place.
- You need to answer "where is order 4711 right now, and why?" from a single record.
- The process changes more often than the services that do the work.

## When to not use

- The route can be fully decided at the start and is linear. A [Routing Slip](../routing-slip/) is lighter and needs no central state.
- The flow is a simple reaction (an order is placed, so send a confirmation email). [Choreography](../choreography/) through events is enough, and a coordinator only adds a hop.
- All the work happens inside one service and one database. A local transaction or an in-process [Mediator](../mediator/) is simpler.
- You would end up moving the services' business logic into the process manager. If it starts calculating prices itself, push that logic back into the services.
- Your team is about to build its own durable timer, retry, and versioning machinery. Consider an existing workflow engine first.

## Trade-offs

| Pros | Cons |
| --- | --- |
| The process rules live in one readable, testable place | Adds a stateful component that must be durable and highly available |
| Supports branching, parallel steps, joins, timeouts, and compensation | Every step costs an extra hop through the hub |
| Services stay focused and unaware of the flow | Risk of a god object that absorbs domain logic from the services |
| Each instance's state answers "where is it and why?" | Requires correlation, idempotency, and concurrency control |
| Changing the flow is a change to one component | Long-running instances make process changes a versioning problem |

The central tension is between visibility and coupling. Putting the flow in one place makes it easy to understand, monitor, and change, which is why business-critical processes usually end up with a coordinator. That same central place becomes something every step depends on, and a convenient spot to dump logic that belongs in the services. Keep the process manager about sequencing and decisions, keep the domain rules in the services, and make its state durable from day one.

## Implementation notes

- **Model it as a state machine.** Explicit states and transitions make it obvious which messages are valid when, and what to do with the ones that are not.
- **Expect duplicates and stragglers.** Messaging is usually at-least-once. Ignore messages that do not apply to the current state rather than failing on them, and make commands idempotent so resending is safe (see [Idempotent Receiver](../idempotent-receiver/)).
- **Use optimistic concurrency.** Two replies for the same instance can arrive at once. A version check plus retry, as above, keeps the state consistent.
- **Save and send atomically.** If you save state and then crash before sending, the process stalls; if you send and then fail to save, you send twice. An outbox table fixes both.
- **Version running processes.** When you change the flow, instances started under the old rules may still be running for days. Carry a process version in the state and keep the old branch until those instances drain.
- **Keep timeouts as messages.** A scheduled message through the normal channel survives restarts; an in-memory timer does not.
- **Prefer an engine for complex flows.** Temporal, AWS Step Functions, Camunda, and the saga support in NServiceBus and MassTransit give you durable state, timers, and retries. The pattern still guides how you design what runs on them.

## Known uses

- NServiceBus sagas: message handlers with persisted state, correlation by message properties, and timeout requests.
- MassTransit state machine sagas, which grew out of its Automatonymous state machine library.
- Temporal and its predecessor Cadence, where a workflow function is a durable process manager written as ordinary code.
- AWS Step Functions and Azure Logic Apps, which run process definitions with branches, parallel states, waits, and retries.
- BPMN engines such as Camunda, which execute modeled business processes.

## Related patterns

- [Routing Slip](../routing-slip/): the decentralized alternative for routes that can be planned up front.
- [Saga](../saga/): the consistency pattern a process manager often implements, using compensating actions.
- [Orchestration](../orchestration/): the broader architectural style; a process manager is the messaging form of an orchestrator.
- [Choreography](../choreography/): the hub-less alternative, where services react to each other's events.
- [Correlation Identifier](../correlation-identifier/): how replies find the right process instance.
- [Aggregator](../aggregator/): also stateful and correlated, but only combines messages rather than directing a process.
- [Mediator](../mediator/): the in-process object-oriented cousin that coordinates collaborators without them referring to each other.
- [Message Store](../message-store/): useful alongside a process manager for auditing every message an instance received.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. The original catalog entry for Process Manager. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Process Manager", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ProcessManager.html>
- Gregor Hohpe, "Starbucks Does Not Use Two-Phase Commit", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/ramblings/18_starbucks.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018. Chapter 4 covers orchestration-based sagas. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Saga", microservices.io. <https://microservices.io/patterns/data/saga.html>
- Microsoft, "Saga distributed transactions pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Particular Software, "Sagas", NServiceBus documentation. <https://docs.particular.net/nservicebus/sagas/>
- Temporal documentation, "Workflows". <https://docs.temporal.io/workflows>
- Hector Garcia-Molina and Kenneth Salem, "Sagas", Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data, 1987. <https://doi.org/10.1145/38713.38742>
