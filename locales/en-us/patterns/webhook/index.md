---
title: Webhook
slug: webhook
category: api-design
kind: pattern
summary: Let clients register a URL, and have the server send an HTTP request to it whenever an event they care about happens, so they learn about changes without polling.
aliases:
  - Web hook
  - HTTP callback
  - Reverse API
tags:
  - api
  - events
  - http
  - integration
  - security
related:
  - long-running-operation
  - publish-subscribe-channel
  - polling-consumer
  - idempotent-receiver
  - transactional-outbox
  - exponential-backoff-with-jitter
  - dead-letter-channel
  - api-versioning
---

# Webhook

## Summary

A webhook is a user-defined HTTP callback. A client registers a URL and the event types it wants; when one of those events happens, the server sends a signed HTTP `POST` describing it to that URL. The client finds out about changes within seconds without polling, and the server sends traffic only when something actually happened.

## Also known as

Web hook; HTTP callback; push notification over HTTP. The Standard Webhooks specification describes webhooks as a sort of "reverse API", because the provider calls the consumer instead of the other way around.

## Intent

Notify external systems of events as they happen, across organizational boundaries, using nothing more than HTTP endpoints both sides already know how to run.

## Problem

An online store uses a payment provider. When a customer pays by bank transfer, the money arrives hours or days later. The store needs to know when it does, so it can ship the order.

The first integration polls. Every minute a job calls `GET /v1/payments?status=pending` for each of the store's 3,000 pending payments. That is 4.3 million requests a day, almost all of which return "still pending". The provider rate-limits the store, so the job falls behind, and customers wait up to an hour after paying before their order ships. Multiply by the provider's 200,000 merchants and the provider is spending most of its API capacity answering "no change".

[Polling](https://en.wikipedia.org/wiki/Polling_(computer_science)) puts the burden of discovering change on the party that does not know when change happens. The provider knows the exact moment a transfer settles; the store does not. The provider should say so.

## Context and forces

- **Events are rare compared with polls.** Most polling requests return nothing new, wasting capacity on both sides.
- **Latency matters.** Customers notice when an order ships an hour after payment instead of a minute.
- **The consumer is on the open internet.** It is a different organization, behind its own firewall, with its own uptime, and with no access to the provider's message broker.
- **HTTP is universal.** Every platform can receive an HTTP request; few consumers will run a broker client for every provider they use.
- **Anyone can send an HTTP request.** The consumer must be able to tell a genuine event from a forged or replayed one.
- **Consumers fail.** Endpoints go down, deploy, time out, and return errors. Delivery must survive that without losing events or flooding the consumer when it comes back.

## Solution

The provider offers a subscription API and a delivery system. Consumers register an endpoint URL, choose event types, and receive a signing secret. When an event occurs, the provider records it durably, then delivers it to every matching endpoint with an HTTP `POST`, signs each delivery, and retries failures on a backoff schedule. Consumers verify the signature, deduplicate by event ID, acknowledge quickly with a `2xx` status, and process asynchronously.

The participants are:

- **Webhook subscription**: the endpoint URL, the subscribed event types, the signing secret, and status (active, disabled).
- **Event**: an immutable record with a unique ID, a type such as `payment.succeeded`, a timestamp, and a payload.
- **Dispatcher**: reads new events, fans them out to subscriptions, and schedules deliveries.
- **Delivery attempt**: one HTTP request with signature headers, its response status, and the time of the next retry.
- **Receiver**: the consumer's endpoint, which verifies, deduplicates, enqueues, and acknowledges.

The Standard Webhooks specification codifies current practice. Each delivery carries `webhook-id` (stable across retries), `webhook-timestamp` (Unix seconds), and `webhook-signature`, which is an [HMAC](https://en.wikipedia.org/wiki/HMAC)-SHA256 over `id.timestamp.body` encoded in base64 and prefixed with a version, as in `v1,K5oZ...`. Signing the timestamp lets receivers reject old requests and so blocks [replay attacks](https://en.wikipedia.org/wiki/Replay_attack).

Jeff Lindsay coined the term in 2007, borrowing "hook" from the programming idea of a user-supplied callback. A webhook is simply that callback, invoked across the internet.

## Structure

```mermaid
sequenceDiagram
    participant Co as Consumer
    participant P as Provider API
    participant O as Event outbox
    participant D as Dispatcher
    participant R as Consumer endpoint
    Co->>P: POST /webhookEndpoints {url, events}
    P-->>Co: {id, secret}
    Note over P,O: later, a payment settles
    P->>O: insert event (same transaction as state change)
    D->>O: read new events
    D->>R: POST signed event (attempt 1)
    R-->>D: 503
    D->>R: POST signed event (attempt 2, after backoff)
    R->>R: verify, dedupe, enqueue
    R-->>D: 204
```

The provider writes the event in the same database transaction as the state change, using the [Transactional Outbox](../transactional-outbox/) pattern, so an event is never lost and never sent for a change that rolled back. The dispatcher delivers asynchronously and retries with [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/). Because a retry can follow a delivery that actually succeeded but timed out, the consumer sees at-least-once delivery and must be an [Idempotent Receiver](../idempotent-receiver/).

## Example

The provider side signs and delivers, recording each attempt and computing the next retry. The secret is stored per endpoint, never shared across consumers.

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

interface WebhookEvent {
  id: string; // "evt_..." stable across retries
  type: string; // "payment.succeeded"
  createdAt: Date;
  data: Record<string, unknown>;
}

interface WebhookEndpoint {
  id: string;
  url: string;
  secret: string; // "whsec_" + base64 key
  eventTypes: ReadonlySet<string>;
  disabled: boolean;
}

interface DeliveryResult {
  delivered: boolean;
  status?: number;
  nextAttemptAt?: Date;
  giveUp: boolean;
}

// Roughly 5 s, 5 min, 30 min, 2 h, 5 h, 10 h, 10 h: about 27 hours in total.
const RETRY_SCHEDULE_MS = [5_000, 300_000, 1_800_000, 7_200_000, 18_000_000, 36_000_000, 36_000_000];

function signingKey(secret: string): Buffer {
  return Buffer.from(secret.replace(/^whsec_/, ""), "base64");
}

export function sign(secret: string, id: string, timestamp: number, body: string): string {
  const mac = createHmac("sha256", signingKey(secret)).update(`${id}.${timestamp}.${body}`).digest("base64");
  return `v1,${mac}`;
}

export async function deliver(endpoint: WebhookEndpoint, event: WebhookEvent, attempt: number): Promise<DeliveryResult> {
  const body = JSON.stringify({ type: event.type, timestamp: event.createdAt.toISOString(), data: event.data });
  const timestamp = Math.floor(Date.now() / 1000); // signed per attempt, so retries carry a fresh timestamp

  let status: number | undefined;
  try {
    const response = await fetch(endpoint.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "webhook-id": event.id,
        "webhook-timestamp": String(timestamp),
        "webhook-signature": sign(endpoint.secret, event.id, timestamp, body),
      },
      body,
      redirect: "manual", // never follow redirects to unvetted hosts
      signal: AbortSignal.timeout(15_000),
    });
    status = response.status;
    if (response.ok) return { delivered: true, status, giveUp: false };
  } catch {
    // network error or timeout: fall through to retry
  }

  const baseDelay = RETRY_SCHEDULE_MS[attempt];
  if (baseDelay === undefined) return { delivered: false, status, giveUp: true };
  const jittered = baseDelay * (0.8 + Math.random() * 0.4);
  return { delivered: false, status, giveUp: false, nextAttemptAt: new Date(Date.now() + jittered) };
}
```

The consumer verifies the raw body before parsing it, rejects stale timestamps, ignores duplicates, and acknowledges before doing real work:

```typescript
const TOLERANCE_SECONDS = 5 * 60;

export class WebhookVerificationError extends Error {}

export function verify(secret: string, headers: Headers, rawBody: string, nowSeconds = Math.floor(Date.now() / 1000)): void {
  const id = headers.get("webhook-id");
  const timestamp = Number(headers.get("webhook-timestamp"));
  const signatures = headers.get("webhook-signature");
  if (!id || !Number.isInteger(timestamp) || !signatures) {
    throw new WebhookVerificationError("Missing webhook headers");
  }
  if (Math.abs(nowSeconds - timestamp) > TOLERANCE_SECONDS) {
    throw new WebhookVerificationError("Timestamp outside tolerance");
  }

  const expected = Buffer.from(sign(secret, id, timestamp, rawBody).slice("v1,".length), "base64");
  // The header may carry several signatures during secret rotation: "v1,abc v1,def".
  const matches = signatures.split(" ").some((candidate) => {
    const [version, value] = candidate.split(",", 2);
    if (version !== "v1" || !value) return false;
    const actual = Buffer.from(value, "base64");
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  });
  if (!matches) throw new WebhookVerificationError("No matching signature");
}

interface ProcessedEvents {
  // Returns false if the ID was already recorded.
  recordIfNew(eventId: string): Promise<boolean>;
}

interface JobQueue {
  enqueue(job: { eventId: string; type: string; data: unknown }): Promise<void>;
}

export function createWebhookReceiver(secret: string, processed: ProcessedEvents, queue: JobQueue) {
  return async function receive(request: Request): Promise<Response> {
    const rawBody = await request.text(); // verify the exact bytes that were signed
    try {
      verify(secret, request.headers, rawBody);
    } catch (error) {
      if (error instanceof WebhookVerificationError) return new Response(error.message, { status: 401 });
      throw error;
    }

    const eventId = request.headers.get("webhook-id")!;
    if (!(await processed.recordIfNew(eventId))) return new Response(null, { status: 204 }); // duplicate

    const event = JSON.parse(rawBody) as { type: string; data: unknown };
    await queue.enqueue({ eventId, type: event.type, data: event.data });
    return new Response(null, { status: 204 }); // acknowledge fast; process asynchronously
  };
}

// Usage in the store: ship the order once payment is confirmed.
declare const processedEvents: ProcessedEvents;
declare const jobs: JobQueue;
export const handlePaymentWebhook = createWebhookReceiver(
  process.env.PAYMENTS_WEBHOOK_SECRET ?? "",
  processedEvents,
  jobs,
);
```

Two details prevent most real-world webhook bugs. The receiver verifies the raw text, because parsing and reserializing JSON changes whitespace and key order and breaks the signature. And the receiver acknowledges as soon as the event is safely enqueued; doing the shipping work inline would risk timeouts, which trigger retries, which cause duplicate work if deduplication were missing.

In a real system, recording the event ID and enqueuing the job should happen atomically (or the consumer should dedupe again in the worker), so that a crash between the two steps does not drop an event.

## When to use

- External consumers need to react to events in near real time: payments settled, repositories pushed, tickets updated, documents signed.
- Events are infrequent compared with how often consumers would otherwise poll.
- Consumers are other organizations that can run an HTTPS endpoint but will not connect to your message broker.
- You want to announce completion of a [Long-Running Operation](../long-running-operation/) without clients polling it.
- You run a platform where integrations and automation (chat notifications, CI builds) are a selling point.

## When to not use

- Consumers cannot accept inbound HTTP, such as mobile apps, browser clients, and systems behind strict firewalls. Use push notifications, server-sent events, or let them poll.
- Both sides are your own services on the same infrastructure. A [Publish-Subscribe Channel](../publish-subscribe-channel/) on your broker gives ordering, replay, and back-pressure that webhooks lack.
- Consumers need strict ordering or a complete, replayable history. Webhooks arrive out of order and expire after retries are exhausted; offer an events API that consumers can page through instead, or alongside.
- Event volume is very high (thousands per second per consumer). A streaming connection or batch feed is cheaper for both sides than one HTTP request per event.
- The consumer would only re-fetch the resource anyway and latency does not matter; a [Polling Consumer](../polling-consumer/) with conditional requests may be simpler to operate.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Near real-time notification with no wasted polling | Consumers must run, secure, and monitor a public endpoint |
| Works with any HTTP stack, across organizations | At-least-once delivery forces deduplication on the consumer |
| Provider load scales with events, not with consumers times poll rate | No ordering guarantee; events arrive late or out of order |
| Simple to start consuming | Providers must build retries, signing, logging, and endpoint management |
| Natural fit for integrations and automation | Outbound requests to user-supplied URLs are a security risk for the provider |

The central tension is between simplicity of the transport and strength of the guarantees. Webhooks are attractive because they are just HTTP, but plain HTTP gives you no ordering, no replay, and no back-pressure. Everything reliable about a good webhook system is built on top: durable outboxes, retries, signatures, idempotent receivers, and an events API for recovering missed events. Treat a webhook as a prompt to look, not as the source of truth. Many robust consumers use a thin payload (event type and resource ID), then fetch the current resource state through the API, which sidesteps both ordering and staleness.

## Implementation notes

- **Protect against server-side request forgery.** A consumer-supplied URL can point at your internal network. Require HTTPS, resolve the host and reject private, loopback, and link-local addresses at delivery time (not only at registration), and do not follow redirects. See [server-side request forgery](https://en.wikipedia.org/wiki/Server-side_request_forgery).
- **Use a unique secret per endpoint and support rotation.** Sign with both old and new secrets during a rotation window, which is why the signature header may contain several values.
- **Compare signatures in constant time.** `timingSafeEqual` avoids leaking how many bytes matched.
- **Retry, then disable.** After the retry schedule is exhausted, park the event (a [Dead Letter Channel](../dead-letter-channel/) for deliveries), notify the endpoint owner, and disable endpoints that fail for days.
- **Give consumers a way to recover.** A delivery log, a "resend" button, and an events List endpoint let consumers fill gaps after an outage.
- **Version payloads.** Webhook payloads are part of your contract; pin them to the consumer's API version, as described in [API Versioning](../api-versioning/).
- **Keep payloads small.** Standard Webhooks recommends small payloads; send large data as a link.
- **Make local testing easy.** Offer a test-event button, a CLI that forwards events to localhost, and a published verification library, because signature bugs are the most common integration failure.
- **Know the standard alternatives.** The W3C WebSub recommendation standardizes subscription and verification for content feeds using the same callback idea.

## Known uses

- Stripe sends signed events such as `payment_intent.succeeded` to registered endpoints, with retries for up to three days and a `Stripe-Signature` header.
- GitHub webhooks deliver repository, issue, and pull request events, signed with HMAC-SHA256 in the `X-Hub-Signature-256` header.
- Slack incoming and outgoing webhooks connect chat channels to external systems.
- Shopify, Twilio, and many other platforms use webhooks for order, message, and call status events.
- The Standard Webhooks specification is used by providers that adopt its headers and signature scheme, and ships open source libraries for verification in several languages.

## Related patterns

- [Long-Running Operation](../long-running-operation/): webhooks can announce that an operation finished, replacing or supplementing polling.
- [Publish-Subscribe Channel](../publish-subscribe-channel/): the in-house messaging equivalent, with a broker instead of public HTTP endpoints.
- [Polling Consumer](../polling-consumer/): the pull-based alternative webhooks replace.
- [Idempotent Receiver](../idempotent-receiver/): required on the consumer side because delivery is at least once.
- [Transactional Outbox](../transactional-outbox/): how the provider records events reliably together with state changes.
- [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/): the retry schedule for failed deliveries.
- [Dead Letter Channel](../dead-letter-channel/): where deliveries go after retries are exhausted.
- [API Versioning](../api-versioning/): payload shapes need versioning just like responses.

## References and further reading

- Jeff Lindsay, "Web hooks to revolutionize the web", blog post, 2007. The post that introduced the term.
- Standard Webhooks, "Standard Webhooks specification". <https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md>
- Standard Webhooks website. <https://www.standardwebhooks.com/>
- Julien Genestoux and Aaron Parecki (editors), "WebSub", W3C Recommendation, 2018. <https://www.w3.org/TR/websub/>
- H. Krawczyk, M. Bellare, and R. Canetti, "HMAC: Keyed-Hashing for Message Authentication", RFC 2104, IETF, 1997. <https://www.rfc-editor.org/rfc/rfc2104>
- Stripe Documentation, "Webhooks". <https://docs.stripe.com/webhooks>
- GitHub Docs, "Webhooks documentation". <https://docs.github.com/en/webhooks>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Background on publish-subscribe, idempotent receivers, and guaranteed delivery.
- Wikipedia, "Webhook". <https://en.wikipedia.org/wiki/Webhook>
