---
title: Orchestration
slug: orchestration
category: cloud
kind: pattern
summary: Put one coordinator in charge of a multistep process, so it tells each service what to do, tracks progress, and decides what happens next, including compensation.
aliases:
  - Service orchestration
  - Workflow orchestration
  - Orchestration-based saga
tags:
  - microservices
  - workflow
  - distributed-systems
  - messaging
related:
  - choreography
  - saga
  - process-manager
  - scheduler-agent-supervisor
  - compensating-transaction
  - routing-slip
  - correlation-identifier
  - idempotent-receiver
---

# Orchestration

## Summary

In orchestration, a dedicated coordinator owns the definition of a multistep business process. It sends commands to the participating services one step at a time, records each outcome, and decides what to do next, including how to undo earlier steps when a later one fails. The participants do their work and report back; they do not need to know that a larger process exists.

## Also known as

Service orchestration, workflow orchestration. Applied to distributed transactions, it is an orchestration-based saga. The coordinator is variously called an orchestrator, a workflow, or a [Process Manager](../process-manager/).

## Intent

Make a long-running, cross-service process explicit, readable, and controllable in one place, so that its sequence, branching, timeouts, retries, and compensations can be understood, monitored, and changed without editing every participant.

## Problem

An insurance company handles a claim in many steps. A claim arrives; the system checks the policy, runs a fraud score, and, depending on the amount, either pays automatically or waits for an adjuster's approval, which might take three days. If the adjuster rejects the claim, a letter goes out. If payment fails because the bank account is closed, the customer is asked for new details and the payment is retried. Regulators require that the company can show, for any claim, which steps ran, when, and with what result.

The team first built this with each service reacting to the previous one's events. It worked for the happy path. Then the branches arrived. The fraud service had to know about approval thresholds to decide which event to emit; the payment service had to listen for both "auto-approved" and "adjuster-approved"; nobody could say where the three-day timeout lived. When an auditor asked for the history of claim 88213, an engineer spent an afternoon joining logs from six services.

The process was real and important, yet it existed nowhere in the code as a single thing.

## Context and forces

- **Process complexity.** Branches, loops, timeouts, waiting for humans, and compensations are hard to express as scattered event handlers.
- **Visibility and audit.** The business wants a status per process instance and a history of every step.
- **Change frequency.** Step order and rules change more often than the services that perform the steps.
- **Participant simplicity.** Services that perform a step should not have to understand the whole process.
- **Coupling to the coordinator.** A central component that knows everyone is a coupling point and a potential bottleneck.
- **Durability.** Processes that run for hours or days must survive restarts and deployments of the coordinator itself.

## Solution

Introduce an orchestrator that owns the process definition and the state of every running instance. For each instance, the orchestrator sends a command to a participant ("score this claim for fraud"), waits for the reply, stores the result, evaluates the next step, and sends the next command. When a step fails in a way that cannot be retried, the orchestrator runs compensating actions for the steps that already succeeded, in reverse order.

The participants are:

- **Orchestrator**: holds the process definition and drives each instance. It persists instance state after every step so it can resume after a crash.
- **Participants**: services that expose commands (through APIs or command channels) and report results. They do not know what step comes next.
- **Process instance state**: current step, collected data, history, and deadlines, keyed by a [Correlation Identifier](../correlation-identifier/).
- **Compensations**: for each step that changes something, an action that semantically undoes it (see [Compensating Transaction](../compensating-transaction/)).
- **Timers**: durable deadlines that wake the orchestrator when a reply or a human decision does not arrive in time.

The defining property, compared with [Choreography](../choreography/), is that the flow is written down in one place. Participants react to commands, not to each other's events. That makes the orchestrator the place to read, test, and change the process, and also a component that everyone depends on.

Orchestration is also a term for container platforms (Kubernetes "orchestrates" containers). That is infrastructure scheduling, a different topic. This entry is about coordinating business processes.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant O as Claim orchestrator
    participant P as Policy service
    participant F as Fraud service
    participant A as Adjuster inbox
    participant Pay as Payment service
    C->>O: Submit claim
    O->>P: VerifyCoverage
    P-->>O: Covered
    O->>F: ScoreClaim
    F-->>O: Score 0.12
    alt amount above threshold
        O->>A: RequestApproval (timeout 3 days)
        A-->>O: Approved
    end
    O->>Pay: PayOut
    Pay-->>O: Paid
    O-->>C: Claim settled
```

Every arrow starts or ends at the orchestrator. The participants never talk to each other. Branching (the approval step) and deadlines live in the orchestrator, which records each reply before choosing the next command. If the payment fails permanently, the orchestrator would run compensations for earlier steps that changed state, for example releasing a reserve held against the policy.

## Example

The orchestrator below runs an order-fulfillment saga. It persists state after every step, retries transient failures, and compensates in reverse order on permanent failure. Participants are plain async clients; in production they might be HTTP calls or request-reply messages.

```typescript
class PermanentStepError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PermanentStepError";
  }
}

interface OrderContext {
  orderId: string;
  customerId: string;
  sku: string;
  quantity: number;
  amountCents: number;
  reservationId?: string;
  paymentId?: string;
  shipmentId?: string;
}

interface Step {
  name: string;
  run(ctx: OrderContext): Promise<Partial<OrderContext>>;
  compensate?(ctx: OrderContext): Promise<void>;
}

type InstanceStatus = "running" | "completed" | "compensating" | "failed";

interface InstanceState {
  ctx: OrderContext;
  status: InstanceStatus;
  completedSteps: string[];
  history: { at: string; step: string; outcome: string }[];
}

interface StateStore {
  load(orderId: string): Promise<InstanceState | undefined>;
  save(state: InstanceState): Promise<void>;
}

class OrderFulfillmentOrchestrator {
  constructor(
    private readonly steps: Step[],
    private readonly store: StateStore,
    private readonly maxAttempts = 3,
  ) {}

  // Start or resume. Safe to call again after a crash: completed steps are skipped.
  async run(initial: OrderContext): Promise<InstanceState> {
    const state: InstanceState = (await this.store.load(initial.orderId)) ?? {
      ctx: initial,
      status: "running",
      completedSteps: [],
      history: [],
    };
    if (state.status === "completed" || state.status === "failed") return state;

    for (const step of this.steps) {
      if (state.completedSteps.includes(step.name)) continue;
      try {
        const output = await this.withRetries(() => step.run(state.ctx));
        state.ctx = { ...state.ctx, ...output };
        state.completedSteps.push(step.name);
        this.record(state, step.name, "succeeded");
        await this.store.save(state);
      } catch (error) {
        this.record(state, step.name, `failed: ${(error as Error).message}`);
        await this.compensate(state);
        return state;
      }
    }
    state.status = "completed";
    await this.store.save(state);
    return state;
  }

  private async compensate(state: InstanceState): Promise<void> {
    state.status = "compensating";
    await this.store.save(state);
    for (const name of [...state.completedSteps].reverse()) {
      const step = this.steps.find((s) => s.name === name);
      if (!step?.compensate) continue;
      await this.withRetries(() => step.compensate!(state.ctx)); // compensations must eventually succeed
      state.completedSteps = state.completedSteps.filter((s) => s !== name);
      this.record(state, name, "compensated");
      await this.store.save(state);
    }
    state.status = "failed";
    await this.store.save(state);
  }

  private async withRetries<T>(action: () => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await action();
      } catch (error) {
        if (error instanceof PermanentStepError || attempt >= this.maxAttempts) throw error;
        await new Promise((r) => setTimeout(r, 100 * 2 ** attempt));
      }
    }
  }

  private record(state: InstanceState, step: string, outcome: string): void {
    state.history.push({ at: new Date().toISOString(), step, outcome });
  }
}
```

The process definition is now a list you can read top to bottom. Each participant client is ignorant of the others.

```typescript
interface InventoryClient {
  reserve(orderId: string, sku: string, qty: number): Promise<string>;
  release(reservationId: string): Promise<void>;
}
interface PaymentClient {
  capture(orderId: string, customerId: string, cents: number): Promise<string>;
  refund(paymentId: string): Promise<void>;
}
interface ShippingClient {
  book(orderId: string, sku: string, qty: number): Promise<string>;
}

function fulfillmentSteps(inventory: InventoryClient, payments: PaymentClient, shipping: ShippingClient): Step[] {
  return [
    {
      name: "reserve-stock",
      run: async (ctx) => ({ reservationId: await inventory.reserve(ctx.orderId, ctx.sku, ctx.quantity) }),
      compensate: async (ctx) => inventory.release(ctx.reservationId!),
    },
    {
      name: "capture-payment",
      run: async (ctx) => ({ paymentId: await payments.capture(ctx.orderId, ctx.customerId, ctx.amountCents) }),
      compensate: async (ctx) => payments.refund(ctx.paymentId!),
    },
    {
      name: "book-shipment",
      run: async (ctx) => ({ shipmentId: await shipping.book(ctx.orderId, ctx.sku, ctx.quantity) }),
    },
  ];
}

class InMemoryStateStore implements StateStore {
  private readonly data = new Map<string, string>();
  async load(orderId: string) {
    const raw = this.data.get(orderId);
    return raw ? (JSON.parse(raw) as InstanceState) : undefined;
  }
  async save(state: InstanceState) {
    this.data.set(state.ctx.orderId, JSON.stringify(state));
  }
}

const orchestrator = new OrderFulfillmentOrchestrator(
  fulfillmentSteps(
    { reserve: async (id) => `res-${id}`, release: async (r) => console.log("released", r) },
    { capture: async (id) => `pay-${id}`, refund: async (p) => console.log("refunded", p) },
    { book: async () => { throw new PermanentStepError("no courier serves this postcode"); } },
  ),
  new InMemoryStateStore(),
);

const result = await orchestrator.run({ orderId: "ord-4711", customerId: "cust-9", sku: "KB-101", quantity: 1, amountCents: 12_900 });
console.log(result.status); // "failed", after "refunded pay-ord-4711" and "released res-ord-4711"
console.table(result.history);
```

Two details matter. Each participant call uses the order id as its natural key, so a step that is retried after a crash does not reserve or charge twice; participants must be [idempotent receivers](../idempotent-receiver/). And the history array is the audit trail the claims team in the problem statement was missing. A production workflow engine adds durable timers, versioned process definitions, and a user interface on top of the same idea.

## When to use

- The process has many steps, conditional branches, loops, or parallel splits that must join again.
- Steps wait on humans or external parties for hours or days, so you need durable timers and escalation.
- The business, auditors, or support staff need the current state and full history of each process instance.
- The order of steps or the business rules change more often than the participating services.
- One team owns the end-to-end process and wants to change it in one place.
- Compensation logic is intricate and must run in a precise order.

## When to not use

- The process is two or three steps that rarely change. A [Choreography](../choreography/) of events, or even a direct call, is simpler.
- Many independent teams want to react to the same business facts in their own way. An orchestrator that must know all of them becomes a shared bottleneck for change.
- You are tempted to put business rules that belong to a participant into the orchestrator. That produces an anemic set of services and a "god" orchestrator; see [God Object](../god-object/).
- You cannot operate a highly available, durable coordinator. A flaky orchestrator stops every process it runs.
- You only need to schedule containers or batch jobs. That is infrastructure orchestration, not this pattern.

## Trade-offs

| Pros | Cons |
| --- | --- |
| The process is explicit, readable, and testable in one place | The orchestrator is a central dependency that must be highly available |
| Clear status and audit history per instance | Participants' APIs couple to the orchestrator's commands |
| Branches, timeouts, retries, and compensations are straightforward to express | Risk of the orchestrator absorbing domain logic that belongs elsewhere |
| Participants stay simple and unaware of the larger flow | Adding a reaction means changing the orchestrator, not just subscribing |
| Changing step order is a single change | Versioning long-running instances across definition changes is hard |
| Easier to reason about failure handling | Another component (or workflow engine) to run, scale, and secure |

The central tension is between legibility and coupling. Orchestration makes the process a first-class, visible artifact, which is exactly what complex and regulated workflows need. The price is a component that knows every participant and becomes a hub of change. Keep the orchestrator thin: it decides *what* happens *when*, while the participants decide *how*. When different parts of the organization want to react to the same outcome, let the orchestrator publish an event at the end and let those consumers choreograph from there.

## Implementation notes

- **Persist before you act, and after.** Save instance state after every step. On restart, resume from the last saved step. This is how workflow engines survive deployments mid-process.
- **Require idempotent participants.** The orchestrator will sometimes resend a command because it crashed after sending but before saving. Pass a stable key (order id plus step name) with every command.
- **Separate retryable from permanent failures.** Timeouts and `503` responses go to [Retry](../retry/) with backoff; business rejections ("card declined") go straight to compensation.
- **Compensations must eventually succeed.** Retry them indefinitely with alerting, or route them to a manual queue. A failed refund is worse than a failed charge.
- **Version process definitions.** Instances that started under version 3 should usually finish under version 3. Engines such as Temporal and Camunda provide explicit versioning mechanisms for this.
- **Do not hand-roll for long processes.** The example is enough for minutes-long flows. For multi-day processes with timers and human tasks, use a workflow engine.
- **Use asynchronous commands where possible.** Sending commands over queues and receiving replies as messages keeps the orchestrator responsive and lets participants be down briefly.

## Known uses

- Temporal (and its predecessor, Uber's Cadence) runs workflows written as ordinary code with durable state and timers.
- AWS Step Functions orchestrates services and Lambda functions using state machines defined in the Amazon States Language.
- Azure Durable Functions implements orchestrator functions that replay from an event history to rebuild state.
- Camunda executes processes modeled in [BPMN](https://en.wikipedia.org/wiki/Business_Process_Model_and_Notation) (Business Process Model and Notation).
- Netflix Conductor, now maintained as Conductor OSS, was built to orchestrate microservice workflows at Netflix.

## Related patterns

- [Choreography](../choreography/): the decentralized alternative, where services react to each other's events with no coordinator.
- [Saga](../saga/): a distributed transaction made of local transactions and compensations; orchestration is one way to drive it.
- [Process Manager](../process-manager/): the Enterprise Integration Patterns formulation of a stateful central coordinator.
- [Scheduler Agent Supervisor](../scheduler-agent-supervisor/): adds a supervisor that detects stuck or failed steps and recovers them.
- [Compensating Transaction](../compensating-transaction/): how the orchestrator undoes completed steps.
- [Routing Slip](../routing-slip/): a lighter option where the itinerary travels with the message instead of living in a coordinator.
- [Correlation Identifier](../correlation-identifier/): ties replies to the right process instance.
- [Mediator](../mediator/): the object-level ancestor, centralizing interaction between colleagues.

## References and further reading

- Chris Richardson, *Microservices Patterns*, Manning, 2018, chapter 4, "Managing transactions with sagas". <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Saga", microservices.io. <https://microservices.io/patterns/data/saga.html>
- Microsoft, "Saga distributed transactions pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Microsoft, "Choreography pattern", Azure Architecture Center, which contrasts choreography with a central orchestrator. <https://learn.microsoft.com/en-us/azure/architecture/patterns/choreography>
- Microsoft, "Scheduler Agent Supervisor pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/scheduler-agent-supervisor>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, 2nd edition, O'Reilly, 2021, chapter 6, "Workflow".
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, "Process Manager". <https://www.enterpriseintegrationpatterns.com/>
- Bernd Ruecker, *Practical Process Automation*, O'Reilly, 2021.
- Hector Garcia-Molina and Kenneth Salem, "Sagas", Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data, 1987. <https://doi.org/10.1145/38713.38742>
- Temporal documentation. <https://docs.temporal.io/>
- AWS, "What is Step Functions?", AWS Step Functions Developer Guide. <https://docs.aws.amazon.com/step-functions/latest/dg/welcome.html>
