---
title: Composed Message Processor
slug: composed-message-processor
category: enterprise-integration
kind: pattern
summary: Process a composite message by splitting it into parts, routing each part to the processor that handles it, and aggregating the results into one reply.
aliases:
  - Split-Route-Aggregate
tags:
  - messaging
  - routing
  - integration
  - composite
related:
  - splitter
  - aggregator
  - content-based-router
  - scatter-gather
  - routing-slip
  - process-manager
  - api-composition
  - correlation-identifier
---

# Composed Message Processor

## Summary

A Composed Message Processor handles a message made of several elements, each of which needs a different kind of processing. It [splits](../splitter/) the message into parts, sends each part to the appropriate processor through a [Content-Based Router](../content-based-router/), and [aggregates](../aggregator/) the individual results back into a single message. From the outside it behaves like one filter: one message in, one message out.

## Also known as

Split-Route-Aggregate, or split-process-join. Hohpe and Woolf present it as a composite pattern built from three simpler ones, and many integration frameworks document it as a recipe rather than a single component.

## Intent

Process each element of a composite message with the system that specializes in it, while presenting the whole operation to the rest of the integration as a single step with a single combined result.

## Problem

A retailer sells three kinds of goods in the same checkout: physical products stocked in warehouses, digital products such as software licenses and e-books, and gift cards. Before accepting an order, it must confirm that every line can be fulfilled. Each kind of line is checked by a different system: the warehouse inventory service, the license server, and the gift card issuer. Each has its own API, latency, and failure modes.

The order service wants one answer: "this order can be fulfilled" or "these lines cannot". It should not know that three systems exist, let alone call them in the right way. The individual systems, in turn, should not receive whole orders full of lines they do not understand.

You could have the order service loop over the lines and call each system. That works until a fourth product type arrives (subscriptions), until the license server is slow and checkout times out, or until another team wants the same validation in a different flow and copies the loop. What you want is to package "check each line with whoever owns it, then summarize" as a reusable step.

## Context and forces

- **One message, several specialists.** Each element of the message belongs to a different processing system.
- **The caller wants one result.** Downstream logic should handle "the validated order", not a scatter of line-level answers.
- **Processors should not see irrelevant data.** Sending whole orders to every system couples them to the order format and leaks data.
- **Parts can be processed in parallel.** Lines are independent, so total latency should approach the slowest check, not the sum.
- **Some parts will fail or never answer.** The combined result must say which lines are unknown, and the step must finish within a deadline.
- **New element types will appear.** Adding one should mean adding a route and a processor, not rewriting the flow.

## Solution

Compose three patterns into a single unit:

1. **Splitter**: break the incoming message into parts, one per element, each tagged with the original message's [Correlation Identifier](../correlation-identifier/), its position, and the total count.
2. **Router**: send each part to the processor that handles its type. Usually this is a [Content-Based Router](../content-based-router/) keyed on a field such as product kind.
3. **Processors**: each handles its parts and replies to a shared results channel, keeping the correlation metadata.
4. **Aggregator**: collect the results by correlation identifier, decide when the set is complete (all parts answered, or the deadline passed), and combine them into one outgoing message.

The participants are the composite input message, the splitter, the router, the specialized processors, the results channel, the aggregator, and the composed output message.

The defining feature, and the difference from [Scatter-Gather](../scatter-gather/), is what each processor receives. In a composed message processor, each processor gets a different part of the message, chosen by content. In scatter-gather, several processors receive the same request and compete or contribute answers. Contrast it as well with a [Routing Slip](../routing-slip/), where one message visits several processors in sequence, and with a [Process Manager](../process-manager/), which decides the next step dynamically based on intermediate results.

## Structure

```mermaid
flowchart LR
    IN[(orders-to-validate)] --> S[[Splitter]]
    S --> R{Content-Based Router}
    R -->|physical| INV[Inventory service]
    R -->|digital| LIC[License server]
    R -->|gift card| GC[Gift card issuer]
    INV --> RES[(line-results)]
    LIC --> RES
    GC --> RES
    RES --> A[[Aggregator]]
    A --> OUT[(validated-orders)]
```

An order arrives and is split into lines. The router sends physical lines to inventory, digital lines to the license server, and gift card lines to the issuer. Each processor replies onto a common results channel with the order ID and line position. The aggregator waits until every line of the order has a result, or the deadline passes, and publishes one validated order. Everything between `orders-to-validate` and `validated-orders` is invisible to the order service.

## Example

In a broker-based system, each box in the diagram is a separate component, and you would build it from the [Splitter](../splitter/) and [Aggregator](../aggregator/) examples on their own pages. Many teams start with an in-process version instead, where the parts are handled concurrently with promises and the "channels" are function calls. The structure is the same, and moving to queues later is mostly wiring. Here is that version as a reusable class.

```typescript
export type PartProcessor<P, R> = (part: P, signal: AbortSignal) => Promise<R>;

export interface ComposedOptions<M, P, R, O> {
  split: (message: M) => P[];
  route: (part: P) => string;
  processors: Readonly<Record<string, PartProcessor<P, R>>>;
  onPartFailure: (part: P, error: unknown) => R; // turn a failure into a result, so one bad part cannot sink the rest
  aggregate: (message: M, results: R[]) => O;
  partTimeoutMs: number;
  maxConcurrency: number;
}

export class ComposedMessageProcessor<M, P, R, O> {
  constructor(private readonly options: ComposedOptions<M, P, R, O>) {}

  async process(message: M): Promise<O> {
    const parts = this.options.split(message);
    const results = new Array<R>(parts.length);
    let nextIndex = 0;

    const worker = async (): Promise<void> => {
      while (nextIndex < parts.length) {
        const index = nextIndex++;
        const part = parts[index];
        results[index] = await this.processPart(part);
      }
    };

    const workers = Array.from({ length: Math.min(this.options.maxConcurrency, parts.length) }, worker);
    await Promise.all(workers);
    return this.options.aggregate(message, results); // results keep the original part order
  }

  private async processPart(part: P): Promise<R> {
    const destination = this.options.route(part);
    const processor = this.options.processors[destination];
    if (!processor) return this.options.onPartFailure(part, new Error(`no processor for route "${destination}"`));
    try {
      return await processor(part, AbortSignal.timeout(this.options.partTimeoutMs));
    } catch (error) {
      return this.options.onPartFailure(part, error);
    }
  }
}
```

Now the order validation built on it. The router keys on the product kind, each processor adapts one external system, and the aggregator decides whether the order as a whole is acceptable.

```typescript
type ProductKind = "physical" | "digital" | "gift-card";

interface OrderLine { lineId: string; sku: string; kind: ProductKind; quantity: number; amountCents?: number }
interface Order { orderId: string; customerId: string; country: string; lines: OrderLine[] }

interface LineCheck {
  lineId: string;
  status: "available" | "unavailable" | "unknown";
  detail?: string;
  etaDays?: number;
}

interface OrderValidation {
  orderId: string;
  decision: "accept" | "reject" | "review";
  lines: LineCheck[];
}

declare const inventory: { reserveCheck(sku: string, qty: number, country: string, signal: AbortSignal): Promise<{ inStock: boolean; etaDays: number }> };
declare const licenses: { canIssue(sku: string, qty: number, country: string, signal: AbortSignal): Promise<boolean> };
declare const giftCards: { validateDenomination(sku: string, amountCents: number, signal: AbortSignal): Promise<boolean> };

type LinePart = { order: Pick<Order, "orderId" | "country">; line: OrderLine };

const validateOrder = new ComposedMessageProcessor<Order, LinePart, LineCheck, OrderValidation>({
  split: (order) => order.lines.map((line) => ({ order: { orderId: order.orderId, country: order.country }, line })),
  route: ({ line }) => line.kind,
  processors: {
    physical: async ({ order, line }, signal) => {
      const result = await inventory.reserveCheck(line.sku, line.quantity, order.country, signal);
      return { lineId: line.lineId, status: result.inStock ? "available" : "unavailable", etaDays: result.etaDays };
    },
    digital: async ({ order, line }, signal) => ({
      lineId: line.lineId,
      status: (await licenses.canIssue(line.sku, line.quantity, order.country, signal)) ? "available" : "unavailable",
      detail: "license availability depends on country",
    }),
    "gift-card": async ({ line }, signal) => ({
      lineId: line.lineId,
      status: (await giftCards.validateDenomination(line.sku, line.amountCents ?? 0, signal)) ? "available" : "unavailable",
    }),
  },
  onPartFailure: ({ line }, error) => ({ lineId: line.lineId, status: "unknown", detail: String(error) }),
  aggregate: (order, lines) => ({
    orderId: order.orderId,
    lines,
    decision: lines.some((l) => l.status === "unavailable")
      ? "reject"
      : lines.some((l) => l.status === "unknown")
        ? "review"
        : "accept",
  }),
  partTimeoutMs: 1_500,
  maxConcurrency: 8,
});

export async function onOrderSubmitted(order: Order): Promise<OrderValidation> {
  const validation = await validateOrder.process(order);
  if (validation.decision === "review") console.warn("order needs manual review", validation);
  return validation;
}
```

Note how the processors never see the whole order, only the line and the two fields they need. Unknown results, from timeouts or an unmapped product kind, become an explicit "review" decision instead of a crash or a silent accept.

## When to use

- A message contains several elements, and different elements must be handled by different systems or services.
- The rest of the flow should see one combined result, as though a single step had processed the message.
- The elements can be processed independently and, ideally, in parallel.
- You expect new element types to appear and want to add them by registering a route and a processor.
- You want to reuse the same "check every line with its owner" logic across several flows.

## When to not use

- All elements go to the same processor. A [Splitter](../splitter/) with [Competing Consumers](../competing-consumers/) and an aggregator is enough; there is nothing to route.
- The same request must go to several processors that each answer it, for example to get competing price quotes. That is [Scatter-Gather](../scatter-gather/).
- The processing steps depend on each other or must run in a sequence. Use a [Routing Slip](../routing-slip/) or a [Process Manager](../process-manager/).
- The split parts never need to be recombined. Drop the aggregator and just split and route.
- You are assembling a read model for a single synchronous API response from several services. [API Composition](../api-composition/) is the better name and fit, without durable aggregation state.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Callers see a single step with one result | Three moving parts (split, route, aggregate) to build, deploy, and monitor |
| Each processor receives only the parts it understands | Total latency is bounded by the slowest part, plus aggregation overhead |
| Parts run in parallel, isolated from each other's failures | Partial results must be expressed and handled explicitly |
| New element types mean a new route and processor, nothing more | Correlation, timeouts, and aggregator state add operational complexity |
| Reusable across flows that need the same composite processing | Debugging spans several components unless tracing follows the correlation ID |

The central tension is between encapsulation and visibility. The pattern's value is that it hides a fan-out and fan-in behind one interface, so the caller sees one message in and one message out. That same hiding makes it easy to forget that a single "validate order" call depends on three systems, each of which can be slow or down. Expose the parts in your observability even as you hide them in your interfaces: tag every part with the parent correlation ID, trace across the split, and make "partial" an explicit outcome the caller must handle.

## Implementation notes

- **Decide in-process or distributed.** The in-process version above is simple and fast, but its state lives in memory for the duration of the call. The broker-based version survives restarts and scales the processors independently, at the cost of durable aggregator state and correlation plumbing.
- **Keep result order deterministic.** Store each result at its part's index, or sort by sequence number in the aggregator, so the output does not depend on which processor finished first.
- **Turn failures into results.** A part that fails or times out should produce a typed "unknown" result, so the aggregator can still complete and the caller can decide. Throwing from one part should not discard the others.
- **Bound concurrency.** An order with 400 lines must not open 400 simultaneous connections to the inventory service. The example uses a small worker pool for that reason.
- **Route unknown types somewhere visible.** An element with no matching processor should produce an explicit failure result or go to an [Invalid Message Channel](../invalid-message-channel/), never vanish.
- **Test the three parts separately.** Split, route, and aggregate are each pure functions over plain data. Test them directly, then test the composition with fake processors that fail, hang, and succeed.

## Known uses

- Apache Camel documents the Composed Message Processor and implements it with its `split` processor plus an aggregation strategy that builds the combined response from the handled parts.
- Spring Integration flows commonly combine a splitter, a router, and an aggregator, relying on the sequence headers the splitter applies for correlation.
- AWS Step Functions' Map state, with a Choice state inside the iteration, implements the same split-route-aggregate shape as a workflow, with the results of all iterations collected into an array.
- Hohpe and Woolf use it in their order processing example, where each order item is validated against the inventory system responsible for that item type.

## Related patterns

- [Splitter](../splitter/): the first stage; breaks the message into parts.
- [Content-Based Router](../content-based-router/): the middle stage; sends each part to its processor.
- [Aggregator](../aggregator/): the last stage; reassembles results into one message.
- [Scatter-Gather](../scatter-gather/): sends the same message to several processors rather than different parts to different processors.
- [Routing Slip](../routing-slip/): processes one message through several steps in sequence.
- [Process Manager](../process-manager/): coordinates multi-step flows whose next step depends on earlier results.
- [API Composition](../api-composition/): the synchronous, query-side cousin used to build one API response from several services.
- [Correlation Identifier](../correlation-identifier/): ties each part and result back to the original message.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. The "Composed Message Processor" pattern. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Composed Message Processor", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DistributionAggregate.html>
- Gregor Hohpe and Bobby Woolf, "Splitter", Enterprise Integration Patterns website. The order example this pattern builds on. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Sequencer.html>
- Apache Camel documentation, "Composed Message Processor". <https://camel.apache.org/components/latest/eips/composed-message-processor.html>
- Spring Integration reference, "Splitter" and "Aggregator". <https://docs.spring.io/spring-integration/reference/splitter.html>
- AWS documentation, "Map workflow state", AWS Step Functions Developer Guide. <https://docs.aws.amazon.com/step-functions/latest/dg/state-map.html>
- Chris Richardson, "Pattern: API Composition", microservices.io. <https://microservices.io/patterns/data/api-composition.html>
- Claus Ibsen and Jonathan Anstey, *Camel in Action*, 2nd edition, Manning, 2018. <https://www.manning.com/books/camel-in-action-second-edition>
