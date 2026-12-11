---
title: Message History
slug: message-history
category: enterprise-integration
kind: pattern
summary: Attach to each message a list of every component it has passed through, so you can trace, debug, and audit its path through a loosely coupled system.
aliases:
  - Message trail
  - Hop list
tags:
  - messaging
  - system-management
  - observability
  - debugging
related:
  - wire-tap
  - message-store
  - distributed-tracing
  - correlation-identifier
  - routing-slip
  - aggregator
  - envelope-wrapper
  - log-aggregation
---

# Message History

## Summary

Message History adds a small, growing record to each message's header: every component that processes the message, starting with the one that created it, appends an entry naming itself. When something goes wrong, the message itself tells you where it has been. The pattern restores some of the visibility that loose coupling takes away, without making senders and receivers aware of each other.

## Also known as

Message trail or hop list. The idea predates enterprise messaging: email has long carried a `Received:` header for each relay it passed through, and HTTP proxies add themselves to the `Via` header.

## Intent

Make the path a message took through a distributed messaging system visible from the message itself, to support debugging, impact analysis, loop detection, and auditing.

## Problem

An invoicing service starts receiving `InvoiceRequested` messages with tax amounts that are off by a few cents. The message on its input channel is just a document: an order ID, line items, totals. It does not say which components produced it. In this system an order can travel through a regional translator, one of three tax enrichers depending on the country, an aggregator that combines partial shipments, and sometimes a manual-correction tool that operations uses. Each of those publishes to a channel and forgets about the message.

That loose coupling is the point of messaging. The receiver does not need to know who sent the message, and the sender does not need to know who receives it. But now you need exactly that knowledge. Which tax enricher handled this invoice? Did it go through the correction tool? Did the aggregator combine it with a stale partial shipment? Without a record, you are left correlating timestamps across five sets of logs, if they even share an ID.

The same blindness hurts in other ways. Before changing the `OrderPlaced` format, you want to know which components ever touch it. And if a routing mistake sends messages around a loop, you want the message to notice that it has visited the same router twelve times.

## Context and forces

- **Loose coupling hides paths.** Components do not know their neighbors, so nobody holds the full picture of a message's route.
- **Logs are scattered.** Each component logs locally, possibly in different formats and retention periods, and they may lack a shared identifier.
- **The message travels with its context.** Whatever information rides in the message reaches every later component and the final receiver automatically.
- **Headers have size limits.** Brokers cap header size, and a history that grows without bound will eventually break delivery.
- **History is control data, not business data.** Mixing it into the body couples business schemas to infrastructure concerns.
- **Messages split and merge.** A splitter produces many messages from one; an aggregator produces one from many. A flat list cannot capture a merge faithfully.

## Solution

Attach a Message History to the message: a list of all components the message passed through since its origination. Every component that processes the message, including the originator, appends one entry. Keep the history in the message header, because it is system-level control information, separate from the application data in the body.

Each entry typically records:

- **Component**: a stable name, such as `tax-enricher-eu`.
- **Type**: what kind of step it was (router, translator, enricher, aggregator, endpoint).
- **Instance**: which running instance handled it, for example a host or pod name.
- **Timestamp**: when the component processed the message.

When an [Aggregator](../aggregator/) combines several messages, each with its own history, you have two choices, as Hohpe and Woolf note. Store the history as a tree, so the aggregate's entry contains the histories of all its inputs. Or keep a simple list and continue only one history, typically the one belonging to the message that completed the aggregate, while relying on correlation IDs for the rest.

The participants are:

- **Originator**: creates the message and the first history entry.
- **Intermediate components**: routers, translators, enrichers, and aggregators that each append an entry before publishing.
- **History header**: the serialized list (or tree) carried with the message.
- **Consumers of history**: the final receiver, error handlers, a [Message Store](../message-store/), or a debugging tool.

## Structure

```mermaid
flowchart LR
    O[Order service] -->|history: order-service| T[Regional translator]
    T -->|"history: order-service, translator-us"| E[Tax enricher US]
    E -->|"history: ..., tax-enricher-us"| A[Shipment aggregator]
    A -->|"history: ..., aggregator (with child histories)"| I[Invoicing service]
    I -. on error .-> DLQ[(dead letters, history attached)]
```

Each arrow is a channel, and each label shows the history header as it leaves that component. By the time the invoice request reaches the invoicing service, its header lists every step it took, including the specific tax enricher. If invoicing rejects the message, the history travels with it to the dead letter channel, so whoever investigates sees the whole path at once.

## Example

A small TypeScript library for reading and appending history. It enforces a size cap, supports nested histories for aggregation, and detects loops.

```typescript
export interface HistoryEntry {
  component: string;
  type: "endpoint" | "router" | "translator" | "enricher" | "aggregator" | "splitter";
  instance: string;
  at: string;                    // ISO 8601 timestamp
  children?: HistoryEntry[][];   // histories of messages merged by an aggregator
}

export interface Message<T> {
  id: string;
  headers: Record<string, string>;
  body: T;
}

const HISTORY_HEADER = "x-message-history";
const MAX_HEADER_BYTES = 8_192;
const MAX_VISITS_PER_COMPONENT = 5;

export class RoutingLoopError extends Error {
  constructor(public readonly component: string, public readonly history: HistoryEntry[]) {
    super(`Message visited ${component} more than ${MAX_VISITS_PER_COMPONENT} times`);
    this.name = "RoutingLoopError";
  }
}

export function readHistory(message: Message<unknown>): HistoryEntry[] {
  const raw = message.headers[HISTORY_HEADER];
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HistoryEntry[]) : [];
  } catch {
    return []; // a corrupt history must never block delivery
  }
}

export function withHistory<T>(
  message: Message<T>,
  entry: Omit<HistoryEntry, "at">,
  previous: HistoryEntry[] = readHistory(message),
): Message<T> {
  const visits = previous.filter((e) => e.component === entry.component).length;
  if (visits >= MAX_VISITS_PER_COMPONENT) throw new RoutingLoopError(entry.component, previous);

  let history = [...previous, { ...entry, at: new Date().toISOString() }];
  let serialized = JSON.stringify(history);
  // Trim the oldest intermediate entries, keeping the originator, until it fits.
  while (new TextEncoder().encode(serialized).length > MAX_HEADER_BYTES && history.length > 2) {
    history = [history[0], { component: "...truncated", type: "endpoint", instance: "-", at: history[1].at }, ...history.slice(3)];
    serialized = JSON.stringify(history);
  }
  return { ...message, headers: { ...message.headers, [HISTORY_HEADER]: serialized } };
}

export function mergeHistories(inputs: Message<unknown>[]): HistoryEntry[][] {
  return inputs.map((m) => readHistory(m));
}
```

Each component appends itself before publishing. Here is the tax enricher, and the aggregator that combines partial shipments into one invoice request while preserving each input's path as a child history.

```typescript
interface ShipmentLine { sku: string; quantity: number; netCents: number; taxCents?: number }
interface PartialShipment { orderId: string; shipmentId: string; lines: ShipmentLine[] }
interface InvoiceRequested { orderId: string; lines: ShipmentLine[]; totalTaxCents: number }

declare const instanceName: string;
declare function lookupTaxRate(sku: string, country: string): Promise<number>;
declare function publish<T>(channel: string, message: Message<T>): Promise<void>;

export async function enrichWithUsTax(message: Message<PartialShipment>): Promise<void> {
  const lines = await Promise.all(
    message.body.lines.map(async (line) => ({
      ...line,
      taxCents: Math.round(line.netCents * (await lookupTaxRate(line.sku, "US"))),
    })),
  );
  const enriched = withHistory(
    { ...message, body: { ...message.body, lines } },
    { component: "tax-enricher-us", type: "enricher", instance: instanceName },
  );
  await publish("shipments.taxed", enriched);
}

export async function aggregateShipments(orderId: string, parts: Message<PartialShipment>[]): Promise<void> {
  const lines = parts.flatMap((p) => p.body.lines);
  const invoice: Message<InvoiceRequested> = {
    id: crypto.randomUUID(),
    headers: { "correlation-id": orderId },
    body: { orderId, lines, totalTaxCents: lines.reduce((sum, l) => sum + (l.taxCents ?? 0), 0) },
  };
  const tracked = withHistory(
    invoice,
    { component: "shipment-aggregator", type: "aggregator", instance: instanceName, children: mergeHistories(parts) },
    [], // the aggregate starts a new top-level history; inputs live in children
  );
  await publish("invoices.requested", tracked);
}
```

When the invoicing service finds a wrong tax amount, it logs `readHistory(message)` alongside the error. The log line shows that one partial shipment went through `tax-enricher-us` on a particular instance, and the other went through the manual-correction tool, which is where the rounding difference came from. No log correlation across services was needed.

The loop guard turns a silent infinite loop into a clear error: after the same router appears five times, `withHistory` throws and the message can be sent to a [Dead Letter Channel](../dead-letter-channel/) with its history intact.

## When to use

- Messages pass through several independent components and you regularly need to answer "where has this message been?"
- You must assess the impact of a message format change and want to know which components actually handle a message type.
- Routing is dynamic, through a [Content-Based Router](../content-based-router/), [Dynamic Router](../dynamic-router/), or [Routing Slip](../routing-slip/), so the path varies per message and cannot be read from a diagram.
- You want to detect routing loops before they consume resources indefinitely.
- Dead-lettered or rejected messages need enough context for someone to diagnose them without searching every log.

## When to not use

- You already run [Distributed Tracing](../distributed-tracing/) with trace context propagated through message headers. A trace gives you the path plus timing, sent to a central collector, and a separate history header duplicates it.
- The flow is short and static, such as one producer and one consumer. The path is known; a [Correlation Identifier](../correlation-identifier/) in logs is enough.
- Message volume is high and messages are small, so the history header would dominate their size and cost.
- You need the full history of every message for compliance, independent of whether the message survives. Keep that in a [Message Store](../message-store/) fed by a [Wire Tap](../wire-tap/), because a header disappears when the message is consumed.
- The component names themselves are sensitive and messages leave your trust boundary, for example to a partner system.

## Trade-offs

| Pros | Cons |
| --- | --- |
| The path travels with the message, so any receiver or error handler can see it | Adds bytes to every message, growing with each hop |
| Works without a central collector or shared logging | Every component must cooperate; one that does not append leaves a gap |
| Enables loop detection and impact analysis | Header size limits force truncation for long paths |
| Survives into dead letter queues alongside the failed message | Merges and splits need a tree or a lossy simplification |
| Low-tech and broker-agnostic | Overlaps with distributed tracing, which most teams now run anyway |

The central tension is between self-contained context and centralized observation. A history in the message is always there when you look at the message, and needs no extra infrastructure. But it only describes that one message, it grows with each hop, and it is only as complete as the least cooperative component. Distributed tracing moves the record out of the message into a central store, keeping only a small trace ID in the header, which scales better and adds timing. Many systems end up with a hybrid: propagate trace context everywhere, and keep a compact list of component names in the header for loop detection and for diagnosing dead letters without a trip to the tracing backend.

## Implementation notes

- **Append in shared code.** Put history handling in a messaging library or framework interceptor, not in each component's business logic, so nobody forgets.
- **Cap the size.** Decide a byte limit below your broker's header limit, and truncate predictably, keeping the originator and the most recent entries.
- **Never fail delivery on bad history.** A corrupt or missing header should be logged and replaced, not cause a rejection. The loop guard is the one deliberate exception.
- **Use stable names.** Component names should be logical service names, not container IDs that change every deployment; put the instance in a separate field.
- **Copy history through translators.** A [Message Translator](../message-translator/) or [Envelope Wrapper](../envelope-wrapper/) that builds a new message must carry the history header across, or the trail breaks.
- **Bridge to tracing.** If you also run tracing, include the trace ID in each history entry or alongside it, so you can jump from a dead letter's history to the full trace.

## Known uses

- Spring Integration maintains a `history` message header when message history is enabled, appending an entry for each tracked component the message passes through.
- Apache Camel records message history for the nodes an exchange visits within a Camel context and prints it as a "route stack trace" when an error handler logs an exhausted exception.
- Email relays add a `Received:` trace header for each hop, as specified in RFC 5321, and HTTP intermediaries add themselves to the `Via` header defined in RFC 9110.
- The W3C Trace Context specification standardizes headers for propagating trace identifiers, the basis of the distributed-tracing alternative.

## Related patterns

- [Distributed Tracing](../distributed-tracing/): records the path and timing centrally, carrying only a trace ID with the message; the modern, heavier-weight relative.
- [Correlation Identifier](../correlation-identifier/): links related messages; history records which components a single message passed through.
- [Routing Slip](../routing-slip/): carries the steps a message will take; Message History carries the steps it already took.
- [Wire Tap](../wire-tap/): shows all traffic at one point in the flow, where history shows one message across all points.
- [Message Store](../message-store/): keeps copies of messages centrally, which can include their histories for later analysis.
- [Aggregator](../aggregator/): the component that makes histories branch into trees.
- [Envelope Wrapper](../envelope-wrapper/): must preserve the history header when wrapping and unwrapping.
- [Log Aggregation](../log-aggregation/): the centralized alternative for reconstructing paths from per-component logs.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 11, "System Management", introduces Message History. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Message History", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageHistory.html>
- Spring Integration reference documentation, "Message History". <https://docs.spring.io/spring-integration/reference/message-history.html>
- Apache Camel documentation, "Message History". <https://camel.apache.org/components/latest/eips/message-history.html>
- J. Klensin, "Simple Mail Transfer Protocol", RFC 5321, IETF, 2008, section 4.4, "Trace Information". <https://www.rfc-editor.org/rfc/rfc5321>
- R. Fielding, M. Nottingham, and J. Reschke (editors), "HTTP Semantics", RFC 9110, IETF, 2022, section 7.6.3, "Via". <https://www.rfc-editor.org/rfc/rfc9110>
- W3C, "Trace Context", W3C Recommendation. <https://www.w3.org/TR/trace-context/>
- OpenTelemetry documentation, "Context propagation". <https://opentelemetry.io/docs/concepts/context-propagation/>
