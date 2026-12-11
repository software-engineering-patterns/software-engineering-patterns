---
title: Request-Reply
slug: request-reply
category: enterprise-integration
kind: pattern
summary: Get a response over one-way messaging by sending a request on one channel and receiving the reply on a separate reply channel.
aliases:
  - Request-Response
  - Messaging RPC
tags:
  - messaging
  - integration
  - asynchronous
  - two-way-communication
related:
  - return-address
  - correlation-identifier
  - command-message
  - document-message
  - remote-procedure-invocation
  - asynchronous-request-reply
  - messaging-gateway
  - scatter-gather
---

# Request-Reply

## Summary

Messaging channels are one-way: a sender puts a message in, a receiver takes it out. Request-Reply builds a two-way conversation on top of them. The requestor sends a request message on a request channel and listens on a reply channel; the replier processes the request and sends a reply message back. Two companion patterns make it work at scale: a [Return Address](../return-address/) says where to send the reply, and a [Correlation Identifier](../correlation-identifier/) says which request the reply answers.

## Also known as

Request-Response, the general [request-response](https://en.wikipedia.org/wiki/Request%E2%80%93response) message exchange pattern. When the request is a command and the requestor waits for the result, it is often called Messaging RPC.

## Intent

When an application sends a message, let it receive a response from the receiver, without giving up the reliability and decoupling of messaging.

## Problem

Your checkout service asks a pricing service for a final quote: base prices, promotions, tax, and shipping for a cart. The pricing service runs behind a message broker because quotes are expensive to compute and traffic is bursty; requests queue up at peak and drain when capacity frees up. Sending the cart as a [Command Message](../command-message/) is easy. Getting the quote back is not.

A message channel has no return path. The pricing service has no connection back to the caller, only a queue it reads from. Several checkout instances send requests at the same time, so even if pricing posts its answers somewhere, each instance needs to receive only its own answers, and needs to match each answer with the right waiting customer. Meanwhile some quotes will never come back: pricing may crash, the request may expire, or the reply may arrive long after the customer gave up.

You could switch to a synchronous HTTP call, but then you lose the queue's buffering, its delivery guarantees, and the ability for pricing to scale as [Competing Consumers](../competing-consumers/). You want the answer and the messaging.

## Context and forces

- **Channels are one-way.** A message has no inherent path back to its sender.
- **Many requestors, many repliers.** Replies must reach the right requestor instance and the right waiting caller within it.
- **The caller wants an answer.** Some callers block until it arrives; others continue and handle the reply as a callback.
- **Replies can be late or never.** Without a deadline, a requestor leaks memory and threads waiting for answers that will not come.
- **Failures must travel back too.** "Cart contains an unknown SKU" is an answer the requestor needs, not something to bury in a dead-letter queue.
- **Synchronous calls are simpler.** Every bit of machinery here must earn its keep against a plain HTTP request.

## Solution

Use a pair of channels: one for requests and one for replies. The requestor sends a request message and then waits for a reply message on the reply channel. The replier receives the request, does the work, and sends the reply.

Hohpe and Woolf describe the request as typically a command message and the reply as typically a document message carrying the result, or an error. They also describe common flavors:

- **Messaging RPC**: the request invokes an operation, and the reply carries its return value or failure.
- **Messaging query**: the request asks for data, and the reply is a document containing it.
- **Notify and acknowledge**: the request is a notification, and the reply only confirms receipt.

The requestor can consume replies in two ways. A synchronous requestor blocks a thread until the reply arrives, which is simple but holds resources. An asynchronous requestor registers a callback (or, in TypeScript, a pending promise) and continues; a separate consumer receives replies and completes the right callback. The asynchronous form scales much better and is the natural fit for Node.js.

The participants are:

- **Requestor**: sends the request, stamps it with a return address and a correlation identifier, and waits for the reply.
- **Request channel**: usually a [Point-to-Point Channel](../point-to-point-channel/) owned by the replier.
- **Replier**: processes requests and sends replies to the address each request names, often through a [Service Activator](../service-activator/).
- **Reply channel**: a queue owned by the requestor, often one per requestor instance or a temporary queue.
- **Return Address** and **Correlation Identifier**: the two headers that let a shared replier answer many requestors correctly.

Do not confuse this pattern with [Asynchronous Request-Reply](../asynchronous-request-reply/), the HTTP technique where a server returns `202 Accepted` and a status URL that the client polls. Both decouple the request from its answer, but that one is a protocol over HTTP, while Request-Reply runs entirely over messaging channels. And unlike [Remote Procedure Invocation](../remote-procedure-invocation/), the requestor and replier never hold a direct connection to each other.

## Structure

```mermaid
sequenceDiagram
    participant C as Checkout (requestor)
    participant RQ as pricing.requests
    participant P as Pricing (replier)
    participant RP as checkout-7.replies
    C->>RQ: QuoteCart {cart}, replyTo=checkout-7.replies, correlationId=c1
    Note over C: pending[c1] waits with a 3 s deadline
    RQ-->>P: deliver
    P->>P: compute quote
    P->>RP: Quote {total...}, correlationId=c1
    RP-->>C: deliver
    C->>C: resolve pending[c1]
```

Checkout instance 7 sends a quote request on the pricing request queue, naming its own reply queue and a fresh correlation identifier, and records a pending entry with a deadline. Any pricing instance picks up the request, computes the quote, and sends it to the reply queue the request named, copying the correlation identifier. Checkout's reply consumer looks up the pending entry by correlation identifier and completes it. If the deadline passes first, the entry is removed and the caller gets a timeout.

## Example

The requestor keeps a map of pending requests keyed by correlation identifier, each with its own timer. One consumer on the instance's reply queue completes them.

```typescript
export interface MessageHeaders {
  messageId: string;
  messageType: string;
  replyTo?: string;
  correlationId?: string;
  expiresAt?: string;
}

export interface Message<T = unknown> {
  headers: MessageHeaders;
  body: T;
}

export interface Broker {
  send(queue: string, message: Message): Promise<void>;
  consume(queue: string, handler: (message: Message) => Promise<void>): void;
}

export type Reply<T> =
  | { ok: true; result: T }
  | { ok: false; error: { code: string; message: string } };

export class RequestTimeoutError extends Error {
  constructor(public readonly correlationId: string, timeoutMs: number) {
    super(`No reply for ${correlationId} within ${timeoutMs} ms`);
    this.name = "RequestTimeoutError";
  }
}

export class RemoteError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "RemoteError";
  }
}

interface Pending {
  resolve: (body: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class Requestor {
  private readonly pending = new Map<string, Pending>();

  constructor(private readonly broker: Broker, private readonly replyQueue: string) {
    broker.consume(replyQueue, async (message) => this.onReply(message));
  }

  request<TReq, TRes>(queue: string, type: string, body: TReq, timeoutMs: number): Promise<TRes> {
    const correlationId = crypto.randomUUID();

    const reply = new Promise<TRes>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(correlationId);
        reject(new RequestTimeoutError(correlationId, timeoutMs));
      }, timeoutMs);
      this.pending.set(correlationId, { resolve: (b) => resolve(b as TRes), reject, timer });
    });

    const message: Message<TReq> = {
      headers: {
        messageId: correlationId,
        messageType: type,
        replyTo: this.replyQueue,
        correlationId,
        expiresAt: new Date(Date.now() + timeoutMs).toISOString(),
      },
      body,
    };
    this.broker.send(queue, message).catch((error: unknown) => {
      const entry = this.pending.get(correlationId);
      if (!entry) return;
      clearTimeout(entry.timer);
      this.pending.delete(correlationId);
      entry.reject(error instanceof Error ? error : new Error(String(error)));
    });

    return reply;
  }

  private async onReply(message: Message): Promise<void> {
    const id = message.headers.correlationId;
    const entry = id ? this.pending.get(id) : undefined;
    if (!id || !entry) return; // late or unknown reply: drop it and count it
    clearTimeout(entry.timer);
    this.pending.delete(id);
    const reply = message.body as Reply<unknown>;
    if (reply.ok) entry.resolve(reply.result);
    else entry.reject(new RemoteError(reply.error.code, reply.error.message));
  }
}
```

The replier is a plain service wrapped so that every request gets exactly one reply, success or failure, sent where the request asked.

```typescript
export function serveRequests<TReq, TRes>(
  broker: Broker,
  queue: string,
  handle: (body: TReq) => Promise<TRes>,
): void {
  broker.consume(queue, async (request) => {
    const { replyTo, correlationId, expiresAt } = request.headers;
    if (expiresAt && Date.parse(expiresAt) < Date.now()) return; // nobody is waiting anymore

    let reply: Reply<TRes>;
    try {
      reply = { ok: true, result: await handle(request.body as TReq) };
    } catch (error) {
      const code = error instanceof RemoteError ? error.code : "internal";
      reply = { ok: false, error: { code, message: error instanceof Error ? error.message : "unknown" } };
    }

    if (!replyTo) return; // a request without a return address is fire-and-forget
    await broker.send(replyTo, {
      headers: {
        messageId: crypto.randomUUID(),
        messageType: `${request.headers.messageType}.reply`,
        ...(correlationId ? { correlationId } : {}),
      },
      body: reply,
    });
  });
}
```

Using both sides for cart quotes:

```typescript
interface QuoteCart { cartId: string; lines: { sku: string; quantity: number }[]; postalCode: string }
interface Quote { cartId: string; subtotalCents: number; taxCents: number; shippingCents: number; totalCents: number }

declare const broker: Broker;
declare const instanceId: string;
declare function computeQuote(cart: QuoteCart): Promise<Quote>;

// Pricing service
serveRequests<QuoteCart, Quote>(broker, "pricing.requests", computeQuote);

// Checkout service: one reply queue per instance
const requestor = new Requestor(broker, `checkout.${instanceId}.replies`);

async function quoteForCheckout(cart: QuoteCart): Promise<Quote | undefined> {
  try {
    return await requestor.request<QuoteCart, Quote>("pricing.requests", "pricing.QuoteCart.v1", cart, 3_000);
  } catch (error) {
    if (error instanceof RequestTimeoutError) return undefined; // show "calculating..." and retry
    throw error;
  }
}
```

The expiration header lets the pricing service skip requests that nobody is waiting for anymore, which matters after a backlog: without it, pricing would spend its recovery computing thousands of quotes for customers who already left.

## When to use

- You need an answer from a service that you reach through messaging, for buffering, load leveling, or reliability reasons.
- The replier scales as competing consumers on a shared queue, and you want requestors to stay unaware of how many instances exist.
- An orchestrator, such as a [Saga](../saga/) or [Process Manager](../process-manager/), sends commands and must learn each outcome.
- Requests and replies cross network or organizational boundaries where a direct connection is impractical, but a broker is shared.
- You want to fan a request out to several repliers and gather the answers, as in [Scatter-Gather](../scatter-gather/).

## When to not use

- A synchronous HTTP or gRPC call with a timeout would do. Messaging RPC adds a broker hop, reply queues, and correlation code for an answer you could have fetched directly.
- The requestor does not need an answer. Use a one-way [Command Message](../command-message/) or [Event Message](../event-message/).
- The operation is long-running (minutes or hours). Holding a pending promise in memory that long is fragile; model it as a command plus a later event, or use a persisted [Process Manager](../process-manager/).
- You are exposing long-running work to web clients over HTTP. [Asynchronous Request-Reply](../asynchronous-request-reply/) with a status endpoint suits browsers better.
- You cannot tolerate the latency of two broker hops in a hot path.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Two-way communication with messaging's buffering and delivery guarantees | More moving parts than a direct call: reply queues, correlation, timers |
| Repliers scale independently and stay unaware of requestors | Two broker hops add latency to every exchange |
| Requestor and replier need not know each other's network location | Timeouts are ambiguous: the request may still be processed after the caller gave up |
| Errors travel back as replies, preserving the conversation | Pending state lives in requestor memory and is lost on restart |
| Supports asynchronous callbacks that scale better than blocking threads | Harder to trace and debug than a stack of synchronous calls |

The central tension is between decoupling and simplicity. Request-Reply gives you an answer without tying the caller to the replier's availability at the instant of the call, but it reinvents, on top of messaging, the basic shape of a remote call that HTTP gives you for free. It pays off when the broker already earns its place (load leveling, reliability, orchestration) and you add replies to it. It rarely pays off when the only reason for the broker is to make a synchronous query asynchronous.

## Implementation notes

- **Always set a deadline.** Every pending request needs a timeout, and the request should carry an expiration so that repliers skip abandoned work.
- **Treat timeouts as "unknown", not "failed".** The replier may still act on the request. Make commands idempotent and let the caller retry safely, or query for the outcome later.
- **Choose the reply channel scope deliberately.** A temporary queue per requestor instance is the usual choice. A queue per request is simple but costly at volume; a reply queue shared by all instances means any instance may receive a reply meant for another, so you need a shared store of pending requests or a routing step in front of the instances. RabbitMQ's direct reply-to feature avoids declaring reply queues at all.
- **Reply to failures too.** Business errors and validation failures belong in the reply. Only unprocessable messages should go to a [Dead Letter Channel](../dead-letter-channel/).
- **Drop late replies on purpose.** A reply with an unknown correlation identifier is normal after a timeout. Log it and count it; a rising count means your timeout is too short or the replier too slow.
- **Hide the mechanics.** A [Messaging Gateway](../messaging-gateway/) presents the exchange as an ordinary `async` function, as `quoteForCheckout` does above.
- **Test the edges.** Simulate a missing reply, a duplicate reply, an error reply, and a reply arriving after the timeout.

## Known uses

- Jakarta Messaging (formerly JMS) provides `JMSReplyTo` and `JMSCorrelationID` headers, temporary queues, and a `QueueRequestor` helper for synchronous request-reply.
- The RabbitMQ tutorials include a remote procedure call example built from a reply queue, `reply_to`, and `correlation_id` message properties, and RabbitMQ offers a direct reply-to feature for the same purpose.
- NATS has built-in request-reply: a request carries a unique inbox subject as its reply subject.
- Azure Service Bus supports request-reply through the `ReplyTo`, `ReplyToSessionId`, and `CorrelationId` message properties.
- Spring for Apache Kafka offers `ReplyingKafkaTemplate`, which adds reply topic and correlation headers to Kafka records.

## Related patterns

- [Return Address](../return-address/): the request header that tells the replier where to send the reply.
- [Correlation Identifier](../correlation-identifier/): the reply header that tells the requestor which request it answers.
- [Command Message](../command-message/): the usual form of the request.
- [Document Message](../document-message/): the usual form of the reply.
- [Remote Procedure Invocation](../remote-procedure-invocation/): the direct, synchronous style that Request-Reply emulates over messaging.
- [Asynchronous Request-Reply](../asynchronous-request-reply/): the HTTP polling technique with a similar goal and different mechanics.
- [Messaging Gateway](../messaging-gateway/): hides the exchange behind a plain method call.
- [Scatter-Gather](../scatter-gather/): sends one request to many repliers and aggregates the replies.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Request-Reply", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/RequestReply.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, chapter 3, on asynchronous request/response over messaging. <https://www.manning.com/books/microservices-patterns>
- RabbitMQ, "Remote procedure call (RPC)" tutorial (JavaScript). <https://www.rabbitmq.com/tutorials/tutorial-six-javascript>
- RabbitMQ, "Direct Reply-to". <https://www.rabbitmq.com/docs/direct-reply-to>
- NATS documentation, "Request-Reply". <https://docs.nats.io/nats-concepts/core-nats/reqreply>
- Microsoft, "Messages, payloads, and serialization", Azure Service Bus documentation, including request-response routing properties. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-messages-payloads>
- Microsoft, "Asynchronous Request-Reply pattern", Azure Architecture Center. The HTTP counterpart. <https://learn.microsoft.com/en-us/azure/architecture/patterns/async-request-reply>
- Wikipedia, "Request-response". <https://en.wikipedia.org/wiki/Request%E2%80%93response>
