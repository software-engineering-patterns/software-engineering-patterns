---
title: Routing Slip
slug: routing-slip
category: enterprise-integration
kind: pattern
summary: Attach the list of processing steps to the message itself, so each step does its work and forwards the message to the next step named on the slip.
aliases:
  - Itinerary
tags:
  - messaging
  - routing
  - integration
  - workflow
related:
  - process-manager
  - dynamic-router
  - recipient-list
  - content-based-router
  - pipes-and-filters
  - saga
  - message-history
  - envelope-wrapper
---

# Routing Slip

## Summary

A routing slip is a list of processing steps carried inside a message, usually in its header. A router decides the list once, at the start; after that, every step does its job, marks itself done, and sends the message to the next step on the slip. There is no central coordinator watching the message travel: the plan travels with the message.

## Also known as

Itinerary. MassTransit, for example, calls the planned list of activities the itinerary and the record of finished ones the activity log.

## Intent

Route a message through a sequence of processing steps that is not known when you design the system and can differ for every message, without hard-wiring the sequence into the steps and without a central component that must stay involved for the whole journey.

## Problem

Picture the order intake pipeline of a company that sells industrial parts. Every order needs validation and pricing. Beyond that, it depends:

- Orders from new customers need a fraud screen.
- Orders shipped abroad need an export compliance check, and some of those also need a dangerous goods declaration.
- Business customers on credit terms need a credit limit check; card customers do not.
- A few large accounts want a custom packing list generated before the warehouse sees the order.

You could build this as one fixed chain where every step inspects the order and decides whether it applies. That works until you notice that every step now contains routing logic that has nothing to do with its own job, and that the compliance team cannot add a new check without touching the fraud service. You could chain steps with [Content-Based Router](../content-based-router/) components between them, but then the routing knowledge is scattered across a dozen routers, and nobody can answer "which steps will this order go through?" without tracing all of them.

What you want is to decide the route once, in one place, from the facts you have at intake, and then let the steps stay simple: do the work, pass it on.

## Context and forces

- **The sequence varies per message.** The set of applicable steps depends on message content, and the combinations multiply quickly.
- **Steps should not know about each other.** A fraud screen that knows the next step is the compliance check cannot be reused in another flow.
- **The route should be visible.** Operators and auditors want to see, for any message, which steps were planned and which have run.
- **Central coordination costs something.** A coordinator that every message returns to after every step adds a hop, a bottleneck, and a stateful component to operate.
- **Most routes are linear.** In many intake and enrichment flows, steps run one after another, and the decision about which steps apply can be made up front.
- **Things fail midway.** A message may get stuck at step three of five, and someone has to notice and decide what happens next.

## Solution

At the entry point, a component computes the itinerary for the message and attaches it as a routing slip. Each processing step is wrapped in a small piece of generic code that reads the slip, runs the step, records the step as done, and forwards the message to the address of the next step. When the slip is empty, the last wrapper sends the message to a final destination.

The participants are:

- **Slip builder**: inspects the incoming message and writes the itinerary. This is the one place that knows the routing rules.
- **Routing slip**: an ordered list of step addresses (queue names, topics, or endpoint URIs), often paired with a log of completed steps and their results.
- **Processing steps**: ordinary components that transform, validate, or act on the message. They know nothing about routing.
- **Slip router**: the generic wrapper around each step that reads the slip and forwards the message. It is the same code for every step.
- **Final destination**: where the message goes when the slip is exhausted, often given in the slip itself.

The pattern sits between two neighbors. A fixed [Pipes and Filters](../pipes-and-filters/) chain decides the route at design time. A [Process Manager](../process-manager/) decides each next step at run time, after seeing the previous result, from a central place that holds state. A routing slip decides at run time, once, and then gets out of the way. Because the slip is just data in the message, it also gives you a natural [Message History](../message-history/): the completed part of the slip records where the message has been.

## Structure

```mermaid
flowchart LR
    In[Incoming order] --> Builder[Slip builder]
    Builder -->|"slip: fraud, credit, pricing"| Fraud[Fraud screen]
    Fraud -->|"slip: credit, pricing"| Credit[Credit check]
    Credit -->|"slip: pricing"| Pricing[Pricing]
    Pricing -->|"slip: empty"| Out[Fulfillment queue]
    Builder -.->|"other order: compliance, pricing"| Compliance[Export compliance]
    Compliance -.-> Pricing
```

The slip builder attaches a different itinerary to each order. The solid path shows a domestic order on credit terms; the dotted path shows an international card order. Each step sees only the remaining slip, does its work, and forwards the message. No component other than the builder ever decides the route, and no step ever names another step.

## Example

The example keeps the step code free of routing. A `Transport` interface stands in for your queue client (Amazon SQS, RabbitMQ, Azure Service Bus, or anything that can send to a named address).

```typescript
interface Transport {
  send(address: string, message: SlipMessage<unknown>): Promise<void>;
  subscribe(address: string, handler: (message: SlipMessage<unknown>) => Promise<void>): void;
}

interface CompletedStep {
  step: string;
  completedAt: string;
  note?: string;
}

interface RoutingSlip {
  itinerary: string[];        // remaining step addresses, in order
  completed: CompletedStep[]; // what has run so far
  finalDestination: string;
  faultAddress: string;
}

interface SlipMessage<T> {
  messageId: string;
  correlationId: string;
  slip: RoutingSlip;
  body: T;
}

interface Order {
  orderId: string;
  customerId: string;
  isNewCustomer: boolean;
  paymentTerms: "card" | "net30";
  shipToCountry: string;
  hazardousSkus: string[];
  lines: { sku: string; quantity: number }[];
  priceCents?: number;
}
```

The slip builder is the only place that knows the rules. Adding a step for a new market means editing this one function:

```typescript
const HOME_COUNTRY = "US";

function planItinerary(order: Order): string[] {
  const steps = ["order.validate"];
  if (order.isNewCustomer) steps.push("order.fraud-screen");
  if (order.paymentTerms === "net30") steps.push("order.credit-check");
  if (order.shipToCountry !== HOME_COUNTRY) {
    steps.push("order.export-compliance");
    if (order.hazardousSkus.length > 0) steps.push("order.dangerous-goods");
  }
  steps.push("order.pricing");
  return steps;
}

async function acceptOrder(transport: Transport, order: Order): Promise<void> {
  const itinerary = planItinerary(order);
  const [first, ...rest] = itinerary;
  const message: SlipMessage<Order> = {
    messageId: crypto.randomUUID(),
    correlationId: order.orderId,
    slip: { itinerary: rest, completed: [], finalDestination: "fulfillment.orders", faultAddress: "order.faults" },
    body: order,
  };
  await transport.send(first, message);
}
```

Every step is wrapped by the same generic router. The step function receives a body and returns a (possibly changed) body. It never sees the slip:

```typescript
type StepResult<T> = { body: T; note?: string };
type Step<T> = (body: T) => Promise<StepResult<T>>;

class StepRejectedError extends Error {
  constructor(public readonly reason: string) {
    super(reason);
    this.name = "StepRejectedError";
  }
}

function runOnSlip<T>(transport: Transport, address: string, step: Step<T>): void {
  transport.subscribe(address, async (raw) => {
    const message = raw as SlipMessage<T>;
    try {
      const { body, note } = await step(message.body);
      const [next, ...remaining] = message.slip.itinerary;
      const forwarded: SlipMessage<T> = {
        ...message,
        messageId: crypto.randomUUID(),
        body,
        slip: {
          ...message.slip,
          itinerary: remaining,
          completed: [...message.slip.completed, { step: address, completedAt: new Date().toISOString(), note }],
        },
      };
      await transport.send(next ?? message.slip.finalDestination, forwarded);
    } catch (error) {
      if (!(error instanceof StepRejectedError)) throw error; // let the transport redeliver transient failures
      await transport.send(message.slip.faultAddress, {
        ...message,
        slip: { ...message.slip, completed: [...message.slip.completed, { step: address, completedAt: new Date().toISOString(), note: error.reason }] },
      });
    }
  });
}
```

Wiring the steps is now uninteresting, which is the point:

```typescript
declare const transport: Transport;
declare function creditAvailableCents(customerId: string): Promise<number>;
declare function priceLines(lines: Order["lines"]): Promise<number>;

runOnSlip<Order>(transport, "order.credit-check", async (order) => {
  const available = await creditAvailableCents(order.customerId);
  const estimate = await priceLines(order.lines);
  if (estimate > available) throw new StepRejectedError(`credit limit exceeded by ${estimate - available} cents`);
  return { body: order, note: `credit ok, headroom ${available - estimate} cents` };
});

runOnSlip<Order>(transport, "order.pricing", async (order) => ({
  body: { ...order, priceCents: await priceLines(order.lines) },
}));
```

Three details matter. Transient errors are rethrown so the transport redelivers the message to the same step, which means steps must be [idempotent](https://en.wikipedia.org/wiki/Idempotence) (see [Idempotent Receiver](../idempotent-receiver/)). Business rejections go to a fault address with the slip intact, so an operator can see exactly how far the order got. And the completed list gives every order an [audit trail](https://en.wikipedia.org/wiki/Audit_trail) for free.

## When to use

- Each message needs a different, mostly linear sequence of steps, and you can decide that sequence from the message at intake.
- You want processing steps to be reusable building blocks that know nothing about the flows they take part in.
- You want to avoid a central, stateful coordinator for flows that do not need one.
- Auditors or operators need to see the planned route and the progress of each message from the message itself.
- New steps are added often, and you want the change to touch one routing function plus the new step.

## When to not use

- The next step depends on the result of the previous one (approve or reject, retry or escalate). Use a [Process Manager](../process-manager/), which sees each result and decides.
- Steps should run in parallel. A slip is a sequence; for fan-out, use a [Recipient List](../recipient-list/) or [Scatter-Gather](../scatter-gather/).
- The route is the same for every message. A fixed [Pipes and Filters](../pipes-and-filters/) chain is simpler.
- The flow needs long waits, timers, or human approval. Those need durable state somewhere other than in-flight messages.
- Several teams own the steps and cannot agree on a shared slip format and wrapper library. The pattern depends on every step honoring the slip.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Routing logic lives in one place, the slip builder | The route is fixed at intake and cannot react to intermediate results |
| Steps stay simple, reusable, and unaware of each other | Every step must run the same slip-handling wrapper |
| No central coordinator to scale, operate, or keep available | No single place knows where all in-flight messages are |
| The message carries its own plan and history | Messages grow, and the slip header becomes part of your contract |
| Easy to add steps for new cases | Failure handling and compensation are spread across steps |

The central tension is between decentralization and control. A routing slip removes the coordinator and keeps the steps ignorant of the flow, which is excellent for throughput and reuse. The price is that once a message leaves the builder, nobody is steering it. If a flow needs decisions along the way, waits, or a clear owner who notices stuck messages, you are describing a process manager, and stretching the slip to do that work will hurt.

## Implementation notes

- **Put the slip in headers when you can.** It keeps routing metadata separate from business data. An [Envelope Wrapper](../envelope-wrapper/) is a natural home for it.
- **Version the slip format.** Every step depends on it. Add a version field from day one.
- **Watch for stuck messages.** Because no coordinator tracks progress, emit a metric or event at each step with the correlation ID, and alert on orders that have not reached the final destination within a deadline.
- **Allow light branching carefully.** Some implementations let a step insert extra steps into the remaining slip (for example, a fraud screen that adds a manual review). This is handy, but every such rule moves routing logic back into the steps.
- **Compensation is possible.** MassTransit's routing slips (its "Courier" feature) record compensation data for each completed activity and run the compensations in reverse order when a later activity faults, which turns the slip into a decentralized [Saga](../saga/).
- **Test the builder as a pure function.** `planItinerary` takes an order and returns a list; table-driven tests cover every combination cheaply.

## Known uses

- Apache Camel provides a Routing Slip EIP that reads the list of endpoints from a message header.
- MassTransit (for .NET) implements routing slips with activities, an activity log, and compensation.
- Spring Integration supports a routing slip header that lists the channels a message should pass through.
- Paper routing slips on interoffice mail and document folders, which gave the pattern its name.

## Related patterns

- [Process Manager](../process-manager/): the centralized alternative that decides each step after seeing the previous result.
- [Dynamic Router](../dynamic-router/): another way to choose destinations at run time, from a router that learns its rules from the recipients.
- [Recipient List](../recipient-list/): sends one message to several destinations at once; a routing slip sends it to several destinations one after another.
- [Content-Based Router](../content-based-router/): routes one hop by content; a slip decides all the hops up front.
- [Pipes and Filters](../pipes-and-filters/): the fixed-route ancestor of the pattern.
- [Saga](../saga/): a routing slip with compensation data per step is one way to implement a choreographed saga.
- [Message History](../message-history/): the completed part of the slip doubles as the message's history.
- [Envelope Wrapper](../envelope-wrapper/): a common place to carry the slip alongside the payload.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. The original catalog entry for Routing Slip. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Routing Slip", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/RoutingTable.html>
- Apache Camel documentation, "Routing Slip". <https://camel.apache.org/components/latest/eips/routingSlip-eip.html>
- MassTransit documentation, "Routing Slips". <https://masstransit.io/documentation/concepts/routing-slips>
- Spring Integration reference, "Routing Slip". <https://docs.spring.io/spring-integration/reference/router/routing-slip.html>
- Hector Garcia-Molina and Kenneth Salem, "Sagas", Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data, 1987. <https://doi.org/10.1145/38713.38742>
- Microsoft, "Saga distributed transactions pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Wikipedia, "Enterprise Integration Patterns". <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
