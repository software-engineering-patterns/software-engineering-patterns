---
title: Claim Check
slug: claim-check
category: enterprise-integration
kind: pattern
summary: Store a large message payload in external storage, send only a small reference through the messaging system, and let the receiver redeem the reference when it needs the data.
aliases:
  - Reference-Based Messaging
  - Large Message Offloading
tags:
  - messaging
  - message-transformation
  - storage
  - payload-size
related:
  - content-filter
  - content-enricher
  - message-store
  - envelope-wrapper
  - valet-key
  - message-expiration
  - guaranteed-delivery
---

# Claim Check

## Summary

A Claim Check splits a message in two: the bulky payload goes into a data store, and a small message carrying a reference to it (the "claim check") travels through the messaging system. The receiver uses the reference to fetch the payload when, and only if, it needs it. The idea comes from a coat check: you hand over the coat, carry a numbered ticket, and redeem the ticket later.

## Also known as

Reference-based messaging, large message offloading. Some products describe the same mechanism as a "data bus" or "attachment" feature.

## Intent

Keep messages small enough for the messaging infrastructure to handle quickly and cheaply, without losing access to the full data, by moving the heavy part of a message out of band and passing a reference in its place.

## Problem

Picture an insurance claims platform. When a customer files a claim, the intake service publishes a `ClaimSubmitted` event. The event carries the policy number, the incident date, a short description, and the evidence: a dozen phone photos and a scanned police report, often 20 to 40 megabytes in total.

The first symptom is a hard failure. Most brokers cap message size. Amazon SQS and Azure Service Bus Standard allow messages in the hundreds of kilobytes, and Apache Kafka's default broker limit is about 1 megabyte. The intake service starts getting rejections on every claim with photos.

Raising the limit makes things worse in quieter ways. Large messages slow the broker down for everyone, because it must replicate, persist, and page through them. Consumer memory spikes when a batch of big messages arrives at once. Retries resend the full payload. And most of the consumers do not even want the photos: the fraud-scoring service reads the policy number and amount, the notification service reads the customer ID, and only the adjuster workbench ever opens an image. Every subscriber pays the bandwidth and storage cost for data that only one of them uses.

There is also a security angle. Photos of damaged property and police reports are sensitive. Once they sit inside the message, they are copied into every subscriber's queue, every retry, every [Dead Letter Channel](../dead-letter-channel/), and every audit log that captures message bodies.

## Context and forces

- **Brokers are built for many small messages.** Throughput, latency, and replication all degrade as message size grows, and size limits are often hard caps you cannot negotiate.
- **Not every receiver needs every byte.** Fan-out multiplies payload costs by the number of subscribers, even when most ignore the heavy fields.
- **Storage is better at big objects.** Object stores and databases handle large binary data cheaply and durably, with their own access control and lifecycle rules.
- **The data must stay reachable.** A reference that points to nothing is worse than no message at all. The store must outlive every message that refers to it.
- **Two systems now need to agree.** Writing the payload and sending the message are separate operations that can fail independently.
- **Sensitive data spreads.** Fewer copies of a payload means fewer places to secure and fewer places to delete it from.

## Solution

Before sending, the sender (or an intermediate transformer) stores the payload in a durable store and receives a unique key. It then sends a message that contains the key, plus whatever small fields receivers need for routing and decisions. A receiver that needs the full data presents the key to the store and retrieves it. A receiver that does not need it simply ignores the reference.

The participants are:

- **Sender**: produces the original message.
- **Check-in step**: a transformer that strips the payload, writes it to the store, and replaces it with a claim check. It can live inside the sender or be a separate filter in the pipeline.
- **Data store**: durable storage for payloads, commonly an object store such as Amazon S3 or Azure Blob Storage, sometimes a database table.
- **Claim check**: the reference, typically a key or URI, often with a content hash, size, and content type so the receiver can validate what it fetches.
- **Check-out step**: a transformer on the receiving side that redeems the claim check and restores the payload, either eagerly for every message or lazily on first access.
- **Receiver**: consumes the slim message and, when needed, the restored payload.

In Hohpe and Woolf's catalog, Claim Check sits beside [Content Filter](../content-filter/) and [Content Enricher](../content-enricher/). It is the combination of the two: a Content Filter removes data on the way in, and a Content Enricher puts it back on the way out, with a store in between.

## Structure

```mermaid
sequenceDiagram
    participant S as Sender
    participant CI as Check-in
    participant DS as Data store
    participant Q as Message channel
    participant CO as Check-out
    participant R as Receiver
    S->>CI: full message (metadata + payload)
    CI->>DS: put(payload)
    DS-->>CI: key
    CI->>Q: slim message (metadata + claim check)
    Q->>CO: slim message
    CO->>DS: get(key)
    DS-->>CO: payload
    CO->>R: full message
```

The sender's full message never touches the channel. Only the slim message travels through the broker, so the broker's size limits and performance characteristics stay comfortable. The check-out step is optional per receiver: a routing or scoring service can act on the metadata alone and never call the store.

## Example

This TypeScript example offloads any payload above a threshold to a blob store. The key is derived from a SHA-256 hash of the content, so writing the same payload twice is harmless, and the receiver can verify integrity after download.

```typescript
import { createHash } from "node:crypto";

export interface BlobStore {
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<Uint8Array>;
}

export interface MessagePublisher {
  publish(topic: string, body: string, headers: Record<string, string>): Promise<void>;
}

export interface ClaimCheck {
  store: "claims-evidence";
  key: string;
  sha256: string;
  sizeBytes: number;
  contentType: string;
}

export type Payload =
  | { kind: "inline"; contentType: string; base64: string }
  | { kind: "claim-check"; ticket: ClaimCheck };

const INLINE_LIMIT_BYTES = 64 * 1024;

export class ClaimCheckIn {
  constructor(private readonly blobs: BlobStore) {}

  async checkIn(body: Uint8Array, contentType: string): Promise<Payload> {
    if (body.byteLength <= INLINE_LIMIT_BYTES) {
      return { kind: "inline", contentType, base64: Buffer.from(body).toString("base64") };
    }
    const sha256 = createHash("sha256").update(body).digest("hex");
    const key = `evidence/${sha256}`;
    await this.blobs.put(key, body, contentType); // write before publishing
    return {
      kind: "claim-check",
      ticket: { store: "claims-evidence", key, sha256, sizeBytes: body.byteLength, contentType },
    };
  }
}

export class ClaimCheckOut {
  constructor(private readonly blobs: BlobStore) {}

  async redeem(payload: Payload): Promise<Uint8Array> {
    if (payload.kind === "inline") return Buffer.from(payload.base64, "base64");
    const body = await this.blobs.get(payload.ticket.key);
    const actual = createHash("sha256").update(body).digest("hex");
    if (actual !== payload.ticket.sha256) {
      throw new Error(`Claim check ${payload.ticket.key} failed integrity check`);
    }
    return body;
  }
}
```

The sender keeps the routing-relevant fields in the message and pushes each piece of evidence through the check-in step:

```typescript
interface ClaimSubmitted {
  type: "ClaimSubmitted";
  claimId: string;
  policyNumber: string;
  incidentDate: string;
  estimatedAmountCents: number;
  evidence: Payload[];
}

async function submitClaim(
  publisher: MessagePublisher,
  checkIn: ClaimCheckIn,
  claim: Omit<ClaimSubmitted, "type" | "evidence">,
  files: { body: Uint8Array; contentType: string }[],
): Promise<void> {
  const evidence = await Promise.all(files.map((f) => checkIn.checkIn(f.body, f.contentType)));
  const event: ClaimSubmitted = { type: "ClaimSubmitted", ...claim, evidence };
  await publisher.publish("claims.submitted", JSON.stringify(event), {
    "content-type": "application/json",
    "message-type": "ClaimSubmitted",
  });
}

// Fraud scoring never redeems the claim checks; it only reads metadata.
function scoreClaim(event: ClaimSubmitted): number {
  return event.estimatedAmountCents > 1_000_000 ? 0.8 : 0.1;
}

// The adjuster workbench redeems them lazily, when an adjuster opens the claim.
async function loadEvidence(checkOut: ClaimCheckOut, event: ClaimSubmitted): Promise<Uint8Array[]> {
  return Promise.all(event.evidence.map((p) => checkOut.redeem(p)));
}
```

Three choices are worth copying. Small payloads stay inline, so the common case avoids a round trip to the store. The payload is written before the message is published, so a receiver can never hold a ticket for data that does not exist yet. And the content hash as key makes the write [idempotent](https://en.wikipedia.org/wiki/Idempotence): if the sender crashes after storing but before publishing and then retries, it overwrites the blob with identical bytes.

## When to use

- Message payloads exceed, or come close to, the broker's size limit.
- A message fans out to many subscribers, and only a few of them need the bulky part.
- Large binary content (documents, images, video, data exports) must accompany an event.
- Sensitive data should live in one access-controlled store instead of being copied into every queue, retry, and log.
- Messages pass through several intermediate steps (routers, filters, translators) that only need the headers and small fields.

## When to not use

- Payloads are small and comfortably within limits. The extra store, the extra network hop, and the extra failure mode buy nothing.
- Receivers sit across a trust boundary that cannot reach your store, and you cannot grant them access.
- Every consumer always needs the full payload immediately and latency matters more than broker load. Consider a broker or tier with larger limits first.
- The data changes after the message is sent and receivers need the version at send time, but your store overwrites in place. Use immutable keys or do not use a claim check.
- You need the message to be fully self-describing for long-term replay, such as an event-sourced log, and you cannot guarantee the store keeps payloads as long as the log keeps events.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Keeps messages small, fast, and within broker limits | Adds a second system that must be available for receivers to do their work |
| Avoids paying payload costs for subscribers that ignore it | Introduces a write-then-publish consistency gap and orphaned blobs |
| Centralizes sensitive data in one access-controlled store | Requires a retention policy that matches the message lifetime |
| Lets receivers fetch payloads lazily or not at all | Adds latency for receivers that do need the payload |
| Works with any broker, without vendor features | Complicates replay, archiving, and debugging, since the message is no longer self-contained |

The central tension is between a lean message flow and a self-contained message. A message with its payload inline is simple to reason about: it either arrived or it did not. A claim check spreads one logical message across two systems with different durability, access control, and retention. That is the right trade when payloads are large or widely fanned out, and a poor one when they are small. Set a size threshold, keep small payloads inline, and treat the store as part of your messaging infrastructure, with the same care for availability and monitoring.

## Implementation notes

- **Write first, then publish.** Never publish a ticket before the payload is durable. The reverse failure (payload written, message never sent) leaves an orphan, which is cheap and easy to clean up.
- **Plan for cleanup.** Use the store's lifecycle rules to expire payloads after the longest plausible message lifetime, including dead-letter dwell time and replay windows. Deleting on consumption only works when exactly one receiver consumes each message. See [Message Expiration](../message-expiration/) for the message-side half of the same problem.
- **Prefer immutable keys.** Content-hash keys or unique IDs mean a ticket always refers to the same bytes. Never reuse a key for different content.
- **Control access.** Receivers need read access to the store. Instead of broad credentials, you can put a short-lived signed URL in the ticket, which is the [Valet Key](../valet-key/) pattern. Keep the URL lifetime longer than the expected queue delay, or let receivers request fresh ones.
- **Keep routing data inline.** Anything that routers, filters, or [Message Filter](../message-filter/) predicates inspect must stay in the slim message or its headers.
- **Watch for the reverse problem.** If every receiver redeems every ticket immediately, you have moved load from the broker to the store, not removed it.
- **Test the unhappy paths.** Simulate a missing blob, a hash mismatch, and a store outage. Decide whether such messages go to a retry queue or to the [Invalid Message Channel](../invalid-message-channel/).

## Known uses

- The Amazon SQS Extended Client Library for Java stores payloads in Amazon S3 and sends a reference through SQS; a similar extended client exists for Amazon SNS.
- Microsoft's Azure Architecture Center documents Claim-Check as a cloud design pattern, including automatic variants driven by Azure Event Grid when a blob is written.
- Apache Camel provides a Claim Check EIP with push, pop, get, and set operations against a repository.
- Spring Integration provides claim check incoming and outgoing transformers backed by a message store.
- NServiceBus has long offered a data bus feature that writes large message properties to shared storage and sends a reference.

## Related patterns

- [Content Filter](../content-filter/): removes data from a message; the check-in half of Claim Check is a Content Filter that saves what it removes.
- [Content Enricher](../content-enricher/): adds data to a message; the check-out half is a Content Enricher that looks the payload up by key.
- [Message Store](../message-store/): stores copies of messages for audit and analysis; Claim Check stores payloads so the message itself can stay small.
- [Envelope Wrapper](../envelope-wrapper/): wraps a message with infrastructure headers; claim check metadata often lives in the envelope.
- [Valet Key](../valet-key/): grants scoped, time-limited access to a storage object; a natural way to let receivers redeem tickets.
- [Message Expiration](../message-expiration/): limits how long a message is valid; payload retention must cover at least that window.
- [Guaranteed Delivery](../guaranteed-delivery/): makes the message durable; the store must be at least as durable for the ticket to be useful.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 8, "Message Transformation", introduces Claim Check.
- Gregor Hohpe and Bobby Woolf, "Claim Check", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/StoreInLibrary.html>
- Microsoft, "Claim-Check pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/claim-check>
- Amazon Web Services, "Managing large Amazon SQS messages using Java and Amazon S3", Amazon SQS Developer Guide. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-s3-messages.html>
- Amazon Web Services, Amazon SQS Extended Client Library for Java, GitHub. <https://github.com/awslabs/amazon-sqs-java-extended-client-lib>
- Amazon Web Services, "Publishing large messages with Amazon SNS", Amazon SNS Developer Guide. <https://docs.aws.amazon.com/sns/latest/dg/large-message-payloads.html>
- Apache Camel documentation, "Claim Check". <https://camel.apache.org/components/latest/eips/claimCheck-eip.html>
- Spring Integration reference documentation, "Claim Check". <https://docs.spring.io/spring-integration/reference/claim-check.html>
- Microsoft, "Azure Blob Storage lifecycle management overview", Azure Blob Storage documentation. <https://learn.microsoft.com/en-us/azure/storage/blobs/lifecycle-management-overview>
