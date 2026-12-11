---
title: Content Filter
slug: content-filter
category: enterprise-integration
kind: pattern
summary: Remove the data items a receiver does not need from each message, and simplify its structure, so the receiver gets only what it should see.
aliases:
  - Field filter
  - Message projection
tags:
  - messaging
  - transformation
  - integration
  - privacy
related:
  - content-enricher
  - message-filter
  - claim-check
  - message-translator
  - selective-consumer
  - canonical-data-model
  - anti-corruption-layer
  - normalizer
---

# Content Filter

## Summary

A content filter takes a message and passes on a smaller one: it drops the fields a receiver does not need, and often flattens deep or repeating structures into a simple shape. Every message still gets through; each one just carries less. It is the inverse of a content enricher, and it should not be confused with a message filter, which drops whole messages.

## Also known as

Field filter, message projection. In database terms the operation is a [projection](https://en.wikipedia.org/wiki/Projection_(relational_algebra)): keep some columns, discard the rest.

## Intent

Simplify dealing with a large or complex message when a receiver is interested in only a few data items, and keep data the receiver must not see from ever reaching it.

## Problem

A subscription box company publishes an `OrderCompleted` event from its order system. The event is built for internal consumers and it shows: customer name, email, phone, full shipping and billing addresses, the last four digits and expiry month of the card, gift messages, a nested tree of lines with bundles inside bundles, internal margin figures, and the fraud score.

Two new consumers appear. A marketing analytics vendor wants to measure which bundles sell in which regions. A carbon accounting partner wants item weights and destination regions to estimate shipping emissions. Neither needs, and neither should receive, names, emails, card data, gift messages, or margins. Both struggle with the nested bundle tree.

Sending them the full event would leak [personal data](https://en.wikipedia.org/wiki/Personal_data) and commercial secrets to third parties, enlarge the scope of every privacy audit, and force two external teams to parse a structure that will keep changing as the internal team adds fields. Asking the order system to publish one tailored event per consumer couples it to every partner's needs. Something in between has to cut each message down to what each receiver should get.

## Context and forces

- **Producers publish rich messages.** Internal events and packaged-application exports carry everything, because many consumers need different subsets.
- **Receivers need little.** Most consumers use a handful of fields, and every extra field is a field they might start depending on.
- **Some data must not cross a boundary.** Privacy law, contracts, and security policy limit what each receiver may hold. [Data minimization](https://en.wikipedia.org/wiki/Data_minimization) is a legal principle in some jurisdictions, not only good taste.
- **Structure matters as much as size.** Packaged applications often export deep, repeating hierarchies modeled after their internal tables, and receivers want a flat record.
- **Producer schemas evolve.** If a receiver sees every field, every internal change becomes an external change.
- **Every filter is one more mapping to maintain.** Mappings rot when nobody owns them.

## Solution

Put a content filter on the path to each receiver that needs a reduced view. The filter reads each message and builds a new one that contains only the selected fields, possibly renamed, coarsened, or flattened. It does not look up anything new and it does not decide whether the message should be delivered; it only reduces.

The participants are:

- **Source message**: the full, rich message as the producer publishes it.
- **Content filter**: a transformer that selects, flattens, and in some cases masks fields.
- **Filtered message**: the reduced message, with its own schema, owned by the boundary rather than by the producer.
- **Receiver**: sees only the filtered message.

Three neighbors are easy to confuse with this one:

- A [Message Filter](../message-filter/) removes whole messages from a channel based on a condition. A content filter removes parts of every message. One answers "should this message go through?", the other "what should this message contain?".
- A [Selective Consumer](../selective-consumer/) lets a receiver choose which messages to take from a channel. Like the message filter, it works on whole messages.
- A [Content Enricher](../content-enricher/) adds data; a content filter removes it. They often work as a pair, and the [Claim Check](../claim-check/) is exactly that pair: filter a large item out and store it, then enrich it back in where it is needed.

A content filter is a particular [Message Translator](../message-translator/). When the reduced message also renames concepts into the receiver's vocabulary, it starts to act as one side of an [Anti-Corruption Layer](../anti-corruption-layer/).

## Structure

```mermaid
flowchart LR
    Orders[Order system] -->|"OrderCompleted: customer, payment, addresses, nested lines, margins"| Topic[(orders.completed)]
    Topic --> F1[Analytics filter]
    Topic --> F2[Emissions filter]
    F1 -->|"orderRef, region, bundles, totals"| Vendor[Analytics vendor]
    F2 -->|"orderRef, destination region, weights"| Partner[Carbon partner]
```

The order system publishes one rich event. Each external path has its own filter that produces a small, flat message for one receiver. The receivers never see the original event, and each filter is the single place to review what crosses that boundary.

## Example

The full event is deep and full of sensitive data. The filtered message for the analytics vendor is flat, small, and safe to share.

```typescript
import { createHmac } from "node:crypto";

interface Address { line1: string; line2?: string; city: string; region: string; postalCode: string; country: string }

interface OrderLine {
  sku: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  unitCostCents: number;      // internal margin data
  weightGrams: number;
  children?: OrderLine[];     // bundles contain lines, which may contain bundles
}

interface OrderCompleted {
  orderId: string;
  completedAt: string;
  customer: { id: string; fullName: string; email: string; phone?: string };
  shippingAddress: Address;
  billingAddress: Address;
  payment: { method: "card" | "wallet"; last4?: string; expiryMonth?: string };
  giftMessage?: string;
  fraudScore: number;
  lines: OrderLine[];
  totals: { subtotalCents: number; discountCents: number; shippingCents: number; taxCents: number };
}

// What the analytics vendor receives: flat and free of direct identifiers.
interface AnalyticsOrder {
  schema: "analytics.order.v1";
  orderRef: string;            // keyed hash, stable per order, not reversible by the vendor
  customerRef: string;         // keyed hash, lets the vendor count repeat customers
  completedOn: string;         // date only
  country: string;
  region: string;
  postalPrefix: string;        // coarsened location
  items: { sku: string; quantity: number; bundleSku?: string }[];
  revenueCents: number;
}
```

The filter is an explicit allowlist. Anything not named here never leaves, including fields the order team adds next year:

```typescript
export class AnalyticsContentFilter {
  constructor(private readonly pseudonymKey: Buffer) {}

  filter(order: OrderCompleted): AnalyticsOrder {
    const { country, region, postalCode } = order.shippingAddress;
    return {
      schema: "analytics.order.v1",
      orderRef: this.pseudonym("order", order.orderId),
      customerRef: this.pseudonym("customer", order.customer.id),
      completedOn: order.completedAt.slice(0, 10),
      country,
      region,
      postalPrefix: postalCode.replace(/\s+/g, "").slice(0, 3),
      items: flattenLines(order.lines),
      revenueCents: order.totals.subtotalCents - order.totals.discountCents,
    };
  }

  private pseudonym(kind: string, id: string): string {
    return createHmac("sha256", this.pseudonymKey).update(`${kind}:${id}`).digest("base64url").slice(0, 22);
  }
}

// Flatten the bundle tree into one list; keep only which top-level bundle an item came from.
function flattenLines(lines: OrderLine[], bundleSku?: string): AnalyticsOrder["items"] {
  return lines.flatMap((line) =>
    line.children?.length
      ? flattenLines(line.children, bundleSku ?? line.sku)
      : [{ sku: line.sku, quantity: line.quantity, ...(bundleSku ? { bundleSku } : {}) }],
  );
}
```

Wiring it on the outbound path, plus a test that guards the boundary. The test serializes the filtered output and checks that no sensitive value from the input survives:

```typescript
interface Bus {
  consume<T>(topic: string, handler: (message: T) => Promise<void>): void;
  publish(topic: string, message: unknown): Promise<void>;
}

declare const bus: Bus;
declare const pseudonymKey: Buffer;
declare const sampleOrder: OrderCompleted;

const analyticsFilter = new AnalyticsContentFilter(pseudonymKey);

bus.consume<OrderCompleted>("orders.completed", async (order) => {
  await bus.publish("partners.analytics.orders", analyticsFilter.filter(order));
});

// Boundary test: nothing sensitive leaks, whatever the order contains.
const out = JSON.stringify(analyticsFilter.filter(sampleOrder));
const forbidden = [
  sampleOrder.orderId,
  sampleOrder.customer.id,
  sampleOrder.customer.fullName,
  sampleOrder.customer.email,
  sampleOrder.shippingAddress.line1,
  sampleOrder.payment.last4,
  sampleOrder.giftMessage,
].filter((v): v is string => Boolean(v));
for (const value of forbidden) {
  if (out.includes(value)) throw new Error(`content filter leaked a sensitive value: ${value}`);
}
```

Note the design choice: the filter builds a new object field by field instead of deleting known-sensitive fields from a copy. A denylist fails open; the day someone adds `customer.dateOfBirth`, it leaks. An allowlist fails closed.

## When to use

- A receiver needs a small subset of a large message, and you want to stop it from depending on the rest.
- Messages cross a trust, privacy, or organizational boundary, and some fields must not go across.
- A packaged application exports deep, repeating structures and the receiver wants a flat record.
- Bandwidth, storage, or per-message pricing at the receiver makes size matter.
- You want the producer's internal schema to evolve without breaking external consumers.

## When to not use

- You want to stop some messages entirely, not trim them. That is a [Message Filter](../message-filter/) or a [Selective Consumer](../selective-consumer/).
- The receiver needs data the message lacks. Filtering cannot help; you need a [Content Enricher](../content-enricher/).
- The large part is a single attachment or blob that a later step needs. Use a [Claim Check](../claim-check/) so the data can be retrieved again.
- The consumer is an internal service owned by the same team and uses most of the fields. A filter adds a mapping to maintain for little gain.
- Sensitive data should never have been in the event at all. Fix the producer's contract; a filter downstream does not remove the data from the topic it was published to.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Receivers get small, simple messages that are easier to process | One more transformation and schema to maintain per receiver |
| Sensitive data stays out of systems that should not hold it | Filtering is lossy; data dropped here cannot be recovered downstream |
| The producer can change internal fields without breaking receivers | Filters drift if nobody owns them when the source schema changes |
| Flattening hides packaged-application structure | Pseudonymization and coarsening need careful design to actually protect privacy |
| Reduces bandwidth, storage, and cost at the receiver | The full message still exists upstream and must be protected there |

The central tension is between minimalism and future needs. A tight filter keeps receivers decoupled and keeps sensitive data contained, but every field you drop is a field a receiver might later want, and asking for it means a change at the boundary. That friction is usually a feature: it makes each widening of what crosses the boundary a deliberate, reviewed decision. Start with the smallest message that meets the receiver's need, and add fields on request.

## Implementation notes

- **Allowlist, do not denylist.** Build the output from named fields. New fields in the source then stay inside by default.
- **Give the filtered message its own schema and version.** It is a contract with the receiver, separate from the producer's schema.
- **Pseudonymize with a keyed hash.** A plain hash of an email or ID can be reversed by guessing. Use a secret key (HMAC) and rotate it according to your retention policy. Remember that pseudonymized data is often still personal data in law.
- **Coarsen instead of dropping when useful.** Dates instead of timestamps, postal prefixes instead of full codes, age bands instead of birth dates.
- **Filter as close to the source as possible.** Data that never reaches a shared topic cannot leak from it. When the producer is yours, publishing a separate, minimal event may be better than filtering later.
- **Test the boundary.** A leak test like the one above, run with realistic fixtures, is cheap insurance.
- **Use declarative tools for simple cases.** Many platforms can drop or rename fields by configuration; keep code for flattening and masking.

## Known uses

- Apache Camel's Content Filter EIP, typically implemented with XPath, JSONPath, or a processor that builds a reduced message.
- Kafka Connect single message transforms such as ReplaceField, which include, exclude, or rename fields as records flow between Kafka and external systems.
- Amazon EventBridge input transformers, which select fields from an event with JSON paths and build a smaller input for a target.
- GraphQL, where each client query selects exactly the fields it wants from a richer schema.
- Logging pipelines that redact or drop sensitive fields before shipping records to a third-party log service.

## Related patterns

- [Content Enricher](../content-enricher/): the inverse operation, adding data the receiver needs.
- [Message Filter](../message-filter/): drops whole messages by condition; a content filter trims every message.
- [Claim Check](../claim-check/): filters out a large item, stores it, and enriches it back in later.
- [Message Translator](../message-translator/): the general transformation pattern; a content filter is a reducing translator.
- [Selective Consumer](../selective-consumer/): lets a consumer pick which messages it receives, rather than which fields.
- [Canonical Data Model](../canonical-data-model/): a shared model that filters often project from.
- [Anti-Corruption Layer](../anti-corruption-layer/): a boundary that translates and reduces another model into yours.
- [Normalizer](../normalizer/): turns many formats into one; filters often follow it.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. The original catalog entry for Content Filter. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Content Filter", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ContentFilter.html>
- Apache Camel documentation, "Content Filter". <https://camel.apache.org/components/latest/eips/content-filter-eip.html>
- Amazon Web Services, "Amazon EventBridge input transformation", Amazon EventBridge User Guide. <https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-transform-target-input.html>
- GraphQL Foundation, "Queries", GraphQL documentation. <https://graphql.org/learn/queries/>
- Microsoft, "Claim-Check pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/claim-check>
- Wikipedia, "Data minimization". <https://en.wikipedia.org/wiki/Data_minimization>
- Wikipedia, "Enterprise Integration Patterns". <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
