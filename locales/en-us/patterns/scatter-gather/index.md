---
title: Scatter-Gather
slug: scatter-gather
category: enterprise-integration
kind: pattern
summary: Send the same request to several recipients in parallel, then collect their replies and combine them into a single response.
aliases:
  - Fan-out/Fan-in
  - Broadcast-Aggregate
tags:
  - messaging
  - integration
  - parallelism
  - fan-out
related:
  - recipient-list
  - aggregator
  - publish-subscribe-channel
  - composed-message-processor
  - hedged-requests
  - api-composition
  - fork-join
  - correlation-identifier
---

# Scatter-Gather

## Summary

Scatter-Gather sends one request to several recipients at once, waits for their replies, and combines them into one answer. The "scatter" half is a [Recipient List](../recipient-list/) or a [Publish-Subscribe Channel](../publish-subscribe-channel/); the "gather" half is an [Aggregator](../aggregator/). It is the pattern behind "get quotes from every carrier and show the cheapest", "ask every shard and merge the results", and "call every bank and pick the best rate".

## Also known as

Fan-out/fan-in (the name used by Azure Durable Functions and many workflow engines), Broadcast-Aggregate. Hohpe and Woolf call the two variants distribution and auction.

## Intent

Obtain the best or most complete answer from a set of independent responders, in roughly the time of the slowest responder you are willing to wait for, and present it to the caller as a single response.

## Problem

Your checkout page shows shipping options. Rates come from four carriers, each with its own API: one is fast and reliable, one is slow on Mondays, one occasionally times out, and a regional carrier only serves some postal codes. The customer should see the cheapest and fastest options in under a second, without waiting for the carrier that is having a bad day.

Calling the carriers one after another adds up their latencies: 300 + 450 + 900 + 200 milliseconds is almost two seconds, and a single timeout makes it worse. Calling only your favorite carrier leaves money on the table. You need to ask them all at the same time, decide how long to wait, and pick or merge the answers that came back, treating late or missing answers as a normal outcome rather than an error.

The same shape appears in loan brokers querying banks, flight search querying airlines, a search engine querying index shards, and a pricing engine collecting bids from suppliers. In each case the request is the same, the responders are independent, and the answer depends on several of their replies.

## Context and forces

- **Responders are independent and run in parallel.** Total latency should be close to the slowest awaited response, not the sum.
- **Responders differ in speed and reliability.** Waiting for the slowest one means your [tail latency](https://en.wikipedia.org/wiki/Tail_latency) is the worst of theirs.
- **Not every reply is needed.** Often three out of four quotes are enough to pick a good price.
- **The set of recipients may be known or open.** Sometimes you choose the carriers; sometimes any interested supplier may bid.
- **Replies must be correlated.** In a message-based system, replies from many requests share one channel and must be matched to the right request.
- **Cost scales with fan-out.** Every request multiplies into N calls, N bills, and N times the load on shared infrastructure.

## Solution

Split the work into a scatter phase and a gather phase, joined by a correlation identifier and a completion policy.

1. **Scatter.** Assign the request a [Correlation Identifier](../correlation-identifier/) and send it to every recipient. There are two variants:
   - **Distribution**: a [Recipient List](../recipient-list/) sends the request to a known, chosen set of recipients. You control who is asked and know how many replies to expect.
   - **Auction**: a [Publish-Subscribe Channel](../publish-subscribe-channel/) broadcasts the request to whoever subscribes. Recipients can join without changing the requester, but you no longer know how many replies to expect.
2. **Reply.** Each recipient answers to a shared reply channel (a [Return Address](../return-address/)), copying the correlation identifier.
3. **Gather.** An [Aggregator](../aggregator/) collects replies by correlation identifier and decides when it has enough, using a completion policy: wait for all, a deadline, the first acceptable reply, or a deadline with early release for a good enough reply.
4. **Combine.** The aggregator selects the best reply, merges them, or returns them all, and sends one response to the original requester.

The participants are the requester, the scatter mechanism, the recipients, the reply channel, the aggregator with its completion policy and combining function, and the final response.

Scatter-Gather is easy to confuse with three neighbors. A [Composed Message Processor](../composed-message-processor/) sends *different parts* of a message to different processors, while scatter-gather sends the *same request* to several. [Hedged Requests](../hedged-requests/) send the same request to replicas of the same service and take the first answer, purely to cut latency, whereas scatter-gather asks responders that give different answers and compares them. [API Composition](../api-composition/) calls several services with different queries to assemble one response, which is closer to a composed message processor than to a quote auction.

## Structure

```mermaid
sequenceDiagram
    participant C as Checkout
    participant SG as Scatter-Gather
    participant A as Carrier A
    participant B as Carrier B
    participant D as Carrier C
    C->>SG: rate request (correlation 9f3)
    par scatter
        SG->>A: quote 9f3
        SG->>B: quote 9f3
        SG->>D: quote 9f3
    end
    A-->>SG: 12.40 USD, 3 days
    D-->>SG: 9.95 USD, 5 days
    Note over SG: deadline reached, B still pending
    SG->>B: cancel
    SG-->>C: best options from A and C
```

Checkout sends one rate request. The scatter-gather sends it to three carriers in parallel. Two answer within the deadline; the third is still pending, so its request is canceled and its absence is recorded. The gather step returns the options it has, ranked. Checkout never deals with individual carriers.

## Example

This is a request-time scatter-gather, the most common form in service code: the requester waits, so the gather state lives in memory for the duration of the call. The function supports a hard deadline, a minimum number of replies, and an optional "good enough" test that releases early.

```typescript
export interface Responder<Q, A> {
  name: string;
  ask(request: Q, signal: AbortSignal): Promise<A>;
}

export interface GatherPolicy<A> {
  deadlineMs: number;
  minReplies: number;                   // fewer than this at the deadline counts as failure
  goodEnough?: (reply: A) => boolean;   // release early when a reply is this good
}

export interface Gathered<A> {
  replies: { responder: string; reply: A; elapsedMs: number }[];
  failed: { responder: string; reason: string }[];
  timedOut: string[];
}

export class NotEnoughRepliesError extends Error {
  constructor(public readonly gathered: Gathered<unknown>, needed: number) {
    super(`only ${gathered.replies.length} of ${needed} required replies arrived`);
    this.name = "NotEnoughRepliesError";
  }
}

export function scatterGather<Q, A>(
  request: Q,
  responders: readonly Responder<Q, A>[],
  policy: GatherPolicy<A>,
): Promise<Gathered<A>> {
  const controller = new AbortController();
  const started = performance.now();
  const gathered: Gathered<A> = { replies: [], failed: [], timedOut: [] };
  const pending = new Set(responders.map((r) => r.name));

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      gathered.timedOut = [...pending];
      controller.abort(); // cancel whatever is still in flight
      if (gathered.replies.length >= policy.minReplies) resolve(gathered);
      else reject(new NotEnoughRepliesError(gathered, policy.minReplies));
    };
    const timer = setTimeout(finish, policy.deadlineMs);

    for (const responder of responders) {
      responder
        .ask(request, controller.signal)
        .then((reply) => {
          if (settled) return;
          gathered.replies.push({ responder: responder.name, reply, elapsedMs: performance.now() - started });
          if (policy.goodEnough?.(reply)) finish();
        })
        .catch((error: unknown) => {
          if (!settled) gathered.failed.push({ responder: responder.name, reason: String(error) });
        })
        .finally(() => {
          pending.delete(responder.name);
          if (pending.size === 0) finish();
        });
    }
  });
}
```

The shipping-rate use case. Carriers are filtered first (the distribution variant: you choose who to ask), then asked in parallel with an 800 millisecond deadline. A free-shipping offer is good enough to stop waiting.

```typescript
interface RateRequest {
  correlationId: string;
  originPostalCode: string;
  destinationPostalCode: string;
  destinationCountry: string;
  weightGrams: number;
}

interface RateQuote {
  carrier: string;
  service: string;
  priceCents: number;
  currency: "USD";
  transitDays: number;
}

interface CarrierClient extends Responder<RateRequest, RateQuote[]> {
  serves(request: RateRequest): boolean;
}

declare const carriers: CarrierClient[];

export async function shippingOptions(request: RateRequest): Promise<RateQuote[]> {
  const eligible = carriers.filter((c) => c.serves(request));

  try {
    const gathered = await scatterGather(request, eligible, {
      deadlineMs: 800,
      minReplies: 1,
      goodEnough: (quotes) => quotes.some((q) => q.priceCents === 0 && q.transitDays <= 3),
    });

    if (gathered.timedOut.length > 0 || gathered.failed.length > 0) {
      console.info("partial carrier response", {
        correlationId: request.correlationId,
        timedOut: gathered.timedOut,
        failed: gathered.failed.map((f) => f.responder),
      });
    }

    return gathered.replies
      .flatMap((r) => r.reply)
      .sort((a, b) => a.priceCents - b.priceCents || a.transitDays - b.transitDays)
      .slice(0, 5);
  } catch (error) {
    if (error instanceof NotEnoughRepliesError) {
      return [{ carrier: "house", service: "standard", priceCents: 899, currency: "USD", transitDays: 7 }]; // flat-rate fallback
    }
    throw error;
  }
}
```

The details that matter: the abort signal cancels in-flight carrier calls once the answer is decided, so you do not keep paying for work nobody will read; timed-out carriers are reported separately from failed ones, because "slow" and "broken" call for different fixes; and the caller has a [Fallback](../fallback/) when nobody answers in time.

In an asynchronous, message-based version, the same steps become infrastructure: the requester publishes the request with a correlation ID and a reply channel, a recipient list or topic fans it out, and a durable aggregator (see the [Aggregator](../aggregator/) example) gathers replies and applies the deadline with a timer instead of `setTimeout`.

## When to use

- Several independent responders can each answer the same request, and the best answer depends on comparing or merging their replies.
- You want competitive quotes, bids, or offers: shipping rates, loan rates, supplier prices, ad bids.
- Data is partitioned across shards or regions, and a query must ask each and merge the results.
- You want the total latency to track the slowest awaited responder, not the sum of all responders.
- You can define what "enough replies" means: all of them, a minimum count, a deadline, or a good-enough answer.

## When to not use

- You only need one answer and any replica can give it. Send to one, or use [Hedged Requests](../hedged-requests/) if tail latency is the problem.
- Each responder needs a different part of the message. That is a [Composed Message Processor](../composed-message-processor/).
- The steps depend on each other's results, so they cannot run in parallel. Use a sequence, a [Routing Slip](../routing-slip/), or a [Process Manager](../process-manager/).
- The responders are expensive or rate-limited and the fan-out would multiply cost beyond what the better answer is worth. Ask a smaller, smarter subset.
- You need atomic, all-or-nothing outcomes across responders. Scatter-gather collects answers; it does not coordinate commits. That is the job of a [Saga](../saga/) or a transaction protocol.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Latency approaches the slowest awaited responder, not the sum | Fan-out multiplies load and cost by the number of recipients |
| Better answers by comparing several sources | Tail latency of the whole is at least the worst awaited responder |
| Tolerates slow or failed responders with deadlines and minimums | Partial results are normal and every caller must handle them |
| Distribution variant gives control; auction variant gives openness | Auction variant cannot know how many replies to expect |
| The requester sees one request and one response | Correlation, cancellation, and aggregation state add complexity |

The central tension is between completeness and latency, sharpened by fan-out. If each of ten responders is slow one percent of the time, waiting for all ten means roughly one request in ten is slow, a point Dean and Barroso make forcefully in "The Tail at Scale". The more responders you ask, the more likely you are to be waiting on someone. So decide up front what the answer is worth: set a deadline from the user's patience, a minimum from the business's definition of a useful answer, and accept that the best quote occasionally arrives too late to count.

## Implementation notes

- **Always set a deadline.** A scatter-gather without one inherits the worst latency of every responder, forever. Combine it with per-call [Timeouts](../timeout/) and cancellation so abandoned calls stop consuming resources.
- **Report partial results explicitly.** Return which responders timed out or failed alongside the answer. Monitor those rates per responder; a carrier that times out 30 percent of the time is a vendor conversation, not a tuning problem.
- **Bound the fan-out.** Filter recipients before scattering (only carriers that serve the destination), and cap concurrency when the recipient list can be large.
- **Protect responders.** A popular page that scatters to five services turns one user request into five backend requests. Add caching for repeatable requests and a [Circuit Breaker](../circuit-breaker/) per responder so a dead one is skipped instead of awaited.
- **Correlate in asynchronous versions.** Replies on a shared channel must carry the correlation ID, and the aggregator must ignore replies for requests that already completed.
- **Auction variant: plan for unknown counts.** With publish-subscribe scattering you cannot wait for "all", so use a deadline or a "first good enough" rule.
- **Test with controllable fakes.** Responders that reply after a configurable delay, fail, or never reply make every branch of the completion logic testable.

## Known uses

- Spring Integration's `ScatterGatherHandler` combines a publish-subscribe channel (auction) or recipient list router (distribution) with an aggregating handler.
- Apache Camel documents scatter-gather as a combination of its recipient list or multicast with an aggregation strategy.
- MuleSoft's Scatter-Gather router sends a message to several routes concurrently and collects their results into a single message.
- AWS Step Functions' Parallel state runs fixed branches concurrently and outputs an array of their results; Azure Durable Functions documents the same idea as the fan-out/fan-in pattern.
- Distributed search engines send a query to every shard and merge the per-shard top results, the shape Dean and Barroso analyze in "The Tail at Scale".

## Related patterns

- [Recipient List](../recipient-list/): the scatter half of the distribution variant.
- [Publish-Subscribe Channel](../publish-subscribe-channel/): the scatter half of the auction variant.
- [Aggregator](../aggregator/): the gather half; supplies completeness and combining rules.
- [Composed Message Processor](../composed-message-processor/): splits a message and sends different parts to different processors.
- [Hedged Requests](../hedged-requests/): duplicates a request to equivalent replicas and keeps the first reply, to cut tail latency.
- [API Composition](../api-composition/): synchronous composition of different queries to different services into one response.
- [Fork-Join](../fork-join/): the in-process, compute-oriented ancestor of fan-out and fan-in.
- [Correlation Identifier](../correlation-identifier/): matches replies to their request in asynchronous implementations.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. The "Scatter-Gather" pattern and the loan broker example. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Scatter-Gather", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/BroadcastAggregate.html>
- Gregor Hohpe and Bobby Woolf, "Composed Messaging Example" (the loan broker), Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ComposedMessagingExample.html>
- Jeffrey Dean and Luiz André Barroso, "The Tail at Scale", *Communications of the ACM* 56(2), 2013. <https://doi.org/10.1145/2408776.2408794>
- Spring Integration reference, "Scatter-Gather". <https://docs.spring.io/spring-integration/reference/scatter-gather.html>
- Apache Camel documentation, "Scatter-Gather". <https://camel.apache.org/components/latest/eips/scatter-gather.html>
- MuleSoft documentation, "Scatter-Gather Router". <https://docs.mulesoft.com/mule-runtime/latest/scatter-gather-concept>
- AWS documentation, "Parallel workflow state", AWS Step Functions Developer Guide. <https://docs.aws.amazon.com/step-functions/latest/dg/state-parallel.html>
- Microsoft, "What are Durable Functions?" (fan-out/fan-in pattern), Microsoft Learn. <https://learn.microsoft.com/en-us/azure/durable-task/durable-functions/durable-functions-overview>
