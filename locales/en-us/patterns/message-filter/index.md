---
title: Message Filter
slug: message-filter
category: enterprise-integration
kind: pattern
summary: Pass along only the messages a receiver cares about and discard the rest, based on criteria applied to each message.
aliases:
  - Filter
tags:
  - messaging
  - integration
  - routing
  - filtering
related:
  - content-based-router
  - selective-consumer
  - content-filter
  - message-router
  - idempotent-receiver
  - publish-subscribe-channel
  - pipes-and-filters
  - dynamic-router
---

# Message Filter

## Summary

A Message Filter sits on a channel with one input and one output. For each message, it evaluates a condition and either forwards the message unchanged or discards it. Receivers then see only the messages that matter to them, without having to know about, parse, or reject everything else on the channel.

## Also known as

Filter. In stream processing APIs the same operation appears as `filter`, the [filter higher-order function](https://en.wikipedia.org/wiki/Filter_(higher-order_function)) applied to a stream.

## Intent

Remove uninteresting messages from a channel before they reach a receiver, so that the receiver handles only the messages it was built for.

## Problem

A payments platform publishes every card authorization to a [Publish-Subscribe Channel](../publish-subscribe-channel/): tens of thousands per minute, across all merchants and amounts. The new manual fraud review service only needs authorizations above 5,000 US dollars from merchants in high-risk categories, perhaps 0.1 percent of the traffic.

If the review service subscribes to the full stream, it must deserialize every message, check the amount and merchant category, and throw away 999 of every 1,000. The review service's code is now cluttered with rejection logic, its scaling is driven by traffic it does not care about, and its queue fills with irrelevant messages whenever it falls behind. Asking the authorization service to publish a separate "high-value risky authorization" stream would solve it for this consumer, but the authorization team would then own one bespoke channel per downstream need.

What you want is a small, separate step that lets through only the messages the fraud reviewers should see.

## Context and forces

- **Publishers should not tailor output to each consumer.** Broadcasting one complete stream keeps the publisher simple and decoupled.
- **Consumers should not process what they do not need.** Irrelevant messages cost bandwidth, CPU, queue space, and attention in logs.
- **Discarding is a decision.** Dropping a message on purpose must be distinguishable from losing it by accident.
- **Criteria change.** The fraud threshold will move; the filter should be easy to adjust without touching publisher or consumer.
- **Filtering location matters.** Filtering at the broker saves network traffic; filtering in the consumer keeps logic close to its owner; a separate filter component sits in between.
- **Some filters need memory.** Removing duplicates or rate-limiting per customer requires remembering earlier messages, which changes the operational character of the filter.

## Solution

Place a filter on the path to the receiver. The filter evaluates a predicate against each message. If the predicate is true, the message continues to the output channel unchanged. If not, the filter discards it, optionally sending it to a discard channel or counting it.

The participants are:

- **Input channel**: carries the full stream.
- **Filter**: holds the predicate and applies it to each message. It never modifies the message.
- **Output channel**: carries only accepted messages to the receiver.
- **Discard handling** (optional): a metric, a log at debug level, or a discard channel for audit.

The filter is the simplest member of the routing family, and the differences are worth keeping straight:

- A [Content-Based Router](../content-based-router/) chooses one of several outputs. A filter is a router with one output plus "nowhere".
- A [Selective Consumer](../selective-consumer/) does the same job inside the receiving endpoint, typically through a broker-side selector or subscription filter. A Message Filter is a separate component in the pipeline.
- A [Content Filter](../content-filter/) has a similar name and an unrelated job: it removes fields from inside a message, whereas a Message Filter removes whole messages.
- An [Idempotent Receiver](../idempotent-receiver/) can be seen as a stateful filter whose predicate is "have I seen this message ID before?".

Because a filter has one input and one output, it composes naturally into a [Pipes and Filters](../pipes-and-filters/) pipeline.

## Structure

```mermaid
flowchart LR
    A[Authorization service] --> PS[(authorizations, publish-subscribe)]
    PS --> L[Ledger]
    PS --> AN[Analytics]
    PS --> F{Message Filter: amount over 5000 and high-risk MCC}
    F -->|accept| OUT[(fraud.review-candidates)]
    F -->|reject| DISC[Count and discard]
    OUT --> FR[Fraud review service]
```

Every subscriber gets every authorization. The ledger and analytics want all of them. The fraud review path has a filter in front of it, so its own channel and service only ever carry the small fraction that qualifies. Rejected messages are counted so that a sudden drop to zero accepted messages is noticed.

## Example

A filter is generic infrastructure with a pluggable predicate. This version supports stateless predicates and records accept and reject counts.

```typescript
interface Message<T> {
  headers: { messageId: string; type: string } & Record<string, string>;
  body: T;
}

interface Channel<T> {
  send(message: Message<T>): Promise<void>;
}

export type Predicate<T> = (message: Message<T>) => boolean;

export class MessageFilter<T> {
  private accepted = 0;
  private rejected = 0;

  constructor(
    private readonly name: string,
    private readonly predicate: Predicate<T>,
    private readonly output: Channel<T>,
    private readonly discard?: Channel<T>, // optional audit trail
  ) {}

  async handle(message: Message<T>): Promise<void> {
    if (this.predicate(message)) {
      this.accepted++;
      await this.output.send(message);
      return;
    }
    this.rejected++;
    if (this.discard) await this.discard.send(message);
  }

  stats(): { name: string; accepted: number; rejected: number } {
    return { name: this.name, accepted: this.accepted, rejected: this.rejected };
  }
}
```

The fraud-review filter combines small predicates so that each condition can be tested and changed independently. The threshold and categories come from configuration, so the fraud team can tune them without a code change.

```typescript
interface Authorization {
  authorizationId: string;
  merchantId: string;
  merchantCategoryCode: string; // ISO 18245 MCC, for example "7995" for gambling
  amountMinor: number;
  currency: string;
  approved: boolean;
}

const all =
  <T>(...predicates: Predicate<T>[]): Predicate<T> =>
  (message) =>
    predicates.every((p) => p(message));

interface FraudFilterConfig {
  minAmountMinorUsd: number;
  highRiskCategories: ReadonlySet<string>;
}

function fraudReviewCandidates(config: FraudFilterConfig): Predicate<Authorization> {
  const isApproved: Predicate<Authorization> = (m) => m.body.approved;
  const isUsd: Predicate<Authorization> = (m) => m.body.currency === "USD";
  const isHighValue: Predicate<Authorization> = (m) => m.body.amountMinor >= config.minAmountMinorUsd;
  const isHighRisk: Predicate<Authorization> = (m) => config.highRiskCategories.has(m.body.merchantCategoryCode);
  return all(isApproved, isUsd, isHighValue, isHighRisk);
}

const fraudFilter = new MessageFilter<Authorization>(
  "fraud-review-candidates",
  fraudReviewCandidates({
    minAmountMinorUsd: 500_000, // 5,000.00 USD
    highRiskCategories: new Set(["4829", "6051", "7995"]),
  }),
  channel<Authorization>("fraud.review-candidates"),
);

subscribe<Authorization>("payments.authorizations", (message) => fraudFilter.handle(message));
setInterval(() => metrics.gauge("filter.stats", fraudFilter.stats()), 30_000);

declare function channel<T>(name: string): Channel<T>;
declare function subscribe<T>(name: string, handler: (message: Message<T>) => Promise<void>): void;
declare const metrics: { gauge(name: string, value: Record<string, string | number>): void };
```

Note the `isUsd` predicate. The first draft of this filter compared amounts without checking currency, and it would have silently treated 5,000 Japanese yen (about 35 dollars) as high value. Filters fail quietly, so their predicates deserve tests with realistic, awkward data: other currencies, missing fields, boundary amounts.

If your broker supports subscription filters (for example SQL-like filters on topic subscriptions, or filter policies on a notification topic), you can push the same predicate to the broker and skip running a filter component. The logic is the same; only its location changes.

## When to use

- A receiver needs a small, well-defined subset of a larger stream that other receivers consume in full.
- You cannot or do not want to change the publisher to produce a tailored stream.
- You want rejection logic out of the receiver's business code, so the receiver can assume every message it sees is relevant.
- You are building a processing pipeline and need a step that removes test messages, heartbeats, or events for other tenants.
- You need to block known-bad or unwanted messages (for example, events from a decommissioned region) before they reach downstream systems.

## When to not use

- Every message must reach some handler. Discarding is the filter's job; if rejected messages should go somewhere, use a [Content-Based Router](../content-based-router/) with explicit destinations.
- The broker can filter for you. Broker-side subscription filters or a [Selective Consumer](../selective-consumer/) save network traffic and an extra component.
- You want to remove sensitive or bulky fields, not whole messages. That is a [Content Filter](../content-filter/).
- The predicate needs expensive lookups per message. Enrich the stream first, or reconsider whether a filter is the right place for that decision.
- The fraction you keep is large and the cost of handling extra messages in the receiver is trivial. A filter adds a hop and a component to operate.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Receivers see only relevant messages | Discarded messages are gone; a wrong predicate loses data quietly |
| Publisher stays generic and decoupled | Another component or hop to deploy and monitor |
| Filter criteria can change independently of publisher and receiver | Criteria split business logic between filter and receiver |
| Composes cleanly in pipelines | Stateful filters (deduplication, throttling) need storage and cleanup |
| Reduces load, queue depth, and noise for the receiver | Filtering after transport still pays network cost for discarded messages |

The central tension is between simplicity and silence. A filter is about as simple as integration components get, and that simplicity hides its main risk: a filter that drops everything looks exactly like a quiet day. Treat the accept and reject counts as first-class metrics, alert on an unusual ratio, and when in doubt keep a discard channel with a short retention period so you can find out what you threw away.

## Implementation notes

- **Never mutate.** A filter that changes messages is a translator in disguise. Keep it read-only.
- **Prefer stateless predicates.** If you need state, as for deduplication, name it as such (an [Idempotent Receiver](../idempotent-receiver/)) and design its storage, expiry, and recovery deliberately.
- **Filter as early as is cheap.** Broker-side filtering saves the most; a filter component near the source saves the receiver's network and queue; filtering inside the receiver saves nothing but code clarity.
- **Route on headers where possible.** A filter that reads only headers avoids deserializing bodies it is about to discard.
- **Be explicit about missing data.** Decide whether a message without `merchantCategoryCode` passes or fails, and test it. Undefined comparisons in JavaScript evaluate to false silently.
- **Version the predicate.** Log the filter's configuration at startup so that you can tell which rule was in force when a message was dropped.

## Known uses

- Apache Camel provides a Filter EIP (`filter(predicate)`) that stops non-matching messages.
- Spring Integration's filter endpoint passes or drops messages and can send rejected messages to a discard channel.
- Amazon SNS subscription filter policies let each subscriber receive only messages whose attributes or body match the policy.
- Azure Service Bus topic subscriptions support SQL and correlation filters so that each subscription receives a subset of the topic's messages.
- Kafka Streams offers `filter` and `filterNot` operations on streams.

## Related patterns

- [Content-Based Router](../content-based-router/): chooses among several destinations; a filter has one destination or none.
- [Selective Consumer](../selective-consumer/): applies the same idea inside the receiving endpoint or the broker.
- [Content Filter](../content-filter/): removes data from inside a message rather than removing messages.
- [Message Router](../message-router/): the broader family of components that decide where messages go.
- [Idempotent Receiver](../idempotent-receiver/): a stateful filter that drops duplicates.
- [Publish-Subscribe Channel](../publish-subscribe-channel/): the broadcast channel that filters most often sit behind.
- [Pipes and Filters](../pipes-and-filters/): the architectural style in which filters are composed into pipelines.
- [Dynamic Router](../dynamic-router/): combined with filters when receivers announce their own criteria.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> Defines the Message Filter as a routing pattern and compares it with the Selective Consumer.
- Gregor Hohpe, "Message Filter", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Filter.html>
- Gregor Hohpe, "Selective Consumer", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageSelector.html>
- Apache Camel documentation, "Filter". <https://camel.apache.org/components/latest/eips/filter-eip.html>
- Spring Integration reference, "Filter". <https://docs.spring.io/spring-integration/reference/filter.html>
- Amazon Web Services, "Amazon SNS message filtering", Amazon SNS Developer Guide. <https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html>
- Microsoft, "Topic filters and actions", Azure Service Bus documentation. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/topic-filters>
- Apache Kafka documentation, "Kafka Streams". <https://kafka.apache.org/documentation/streams/>
- Wikipedia, "Enterprise Integration Patterns". <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
