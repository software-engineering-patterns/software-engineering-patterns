---
title: Return Address
slug: return-address
category: enterprise-integration
kind: pattern
summary: The request message carries the address of the channel where the reply should go, so a replier can answer any requestor without knowing it in advance.
aliases:
  - Reply-To
tags:
  - messaging
  - integration
  - routing
  - request-reply
related:
  - request-reply
  - correlation-identifier
  - routing-slip
  - service-activator
  - messaging-gateway
  - invalid-message-channel
  - dead-letter-channel
  - message-router
---

# Return Address

## Summary

A return address is a header on a request message that names the channel where the reply should be sent. The replier reads it and sends its reply there, instead of to a fixed, hard-coded reply channel. This lets one replier serve many requestors, lets each requestor choose where its answers land, and even lets a requestor direct the reply to a different component entirely.

## Also known as

Reply-To, the name used by most messaging APIs (`JMSReplyTo` in Jakarta Messaging, `reply_to` in the Advanced Message Queuing Protocol (AMQP), `ReplyTo` in Azure Service Bus) and by the `Reply-To` header in email.

## Intent

Tell the replier where to send the reply, so that repliers stay independent of the applications that call them.

## Problem

Your credit check service answers one question: may this business customer place an order of this size on credit? Three different applications ask it.

- The online ordering service asks during checkout. It runs ten instances, each of which needs its own replies, because each holds the waiting customer in memory.
- The sales representatives' customer relationship management (CRM) tool asks when a rep drafts a large quote. Its replies should land on the CRM's own queue.
- A nightly account review job asks about every active account. It wants the replies to go not to itself but to a results aggregator that builds a report.

The first version of the credit service sends every reply to `credit.replies`. Now the ordering instances receive each other's replies and the CRM's, and must filter or forward them. Adding the CRM meant a code change in the credit service to send its replies elsewhere, based on some guess about who asked. The nightly job is impossible without yet another special case.

The credit service should not need to know who its callers are or how they are deployed. Its job is to answer the question and put the answer wherever the asker wants it.

## Context and forces

- **Repliers should be reusable.** A service that hard-codes its callers' reply channels must change whenever a new caller appears.
- **Requestors know their own topology.** Only the caller knows whether replies should go to an instance queue, a shared queue, or another component.
- **Messages carry no inherent origin.** Unlike a TCP connection, a message pulled off a queue has no built-in path back to the sender.
- **Reply channels can be temporary.** Many requestors create a short-lived queue per instance or per session, whose name is not known in advance.
- **A caller-supplied address is input.** If an attacker or a bug can set it, the replier might send data to the wrong place.
- **Some requests need no reply.** The replier must behave sensibly when no address is given.

## Solution

The requestor puts the address of its chosen reply channel in a header of the request message. The replier, when it has a result, reads that header and sends the reply to the named channel. The replier contains no knowledge of where replies go; it simply follows the instructions on each request.

The name comes from the return address on a paper letter: whoever answers the letter does not need to know the sender in advance, because the envelope says where to write back. The address also does not have to be the requestor's own. A requestor can direct replies to another application that will process them, which separates the component that asks from the component that handles the answer.

The participants are:

- **Requestor**: chooses the reply channel and stamps its address on the request.
- **Request message**: carries the return address in a header, usually alongside a [Correlation Identifier](../correlation-identifier/).
- **Replier**: reads the return address and sends the reply there. It is usually a [Service Activator](../service-activator/) or a generic reply wrapper around a service.
- **Reply channel**: the destination named in the header. It may belong to the requestor or to a third party.

A return address answers "where should the reply go?" The correlation identifier answers "which request is this reply for?" Most [Request-Reply](../request-reply/) designs need both.

It also differs from routing patterns. A [Routing Slip](../routing-slip/) carries a whole itinerary of processing steps, and each step forwards the message to the next. A [Message Router](../message-router/) decides destinations from rules or content. A return address is the simplest case: one destination, chosen by the sender, used once for the reply.

## Structure

```mermaid
flowchart LR
    O[Ordering instance 4] -->|replyTo=ordering.4.replies| Q((credit.requests))
    C[CRM tool] -->|replyTo=crm.credit-replies| Q
    N[Nightly review job] -->|replyTo=accounts.review-results| Q
    Q --> S[Credit check service]
    S -->|reply| R1((ordering.4.replies))
    S -->|reply| R2((crm.credit-replies))
    S -->|reply| R3((accounts.review-results))
    R3 --> A[Review results aggregator]
```

All three requestors send to the same request queue. The credit service handles each request the same way, then sends the reply to whatever channel the request named. Ordering instance 4 gets only its own replies. The CRM gets its replies on its queue. The nightly job's replies go to an aggregator, which the job never hears from directly.

## Example

The replier side reads the return address, checks it against a policy, and sends the reply there. Requests with an invalid address are diverted, not answered.

```typescript
export interface MessageHeaders {
  messageId: string;
  messageType: string;
  replyTo?: string;
  correlationId?: string;
}

export interface Message<T = unknown> {
  headers: MessageHeaders;
  body: T;
}

export interface Broker {
  send(channel: string, message: Message): Promise<void>;
  consume(channel: string, handler: (message: Message) => Promise<void>): void;
}

// A caller-supplied destination is untrusted input.
export interface ReturnAddressPolicy {
  allows(address: string): boolean;
}

export class PrefixPolicy implements ReturnAddressPolicy {
  constructor(private readonly allowedPrefixes: readonly string[]) {}
  allows(address: string): boolean {
    return /^[a-z0-9.-]+$/.test(address) && this.allowedPrefixes.some((p) => address.startsWith(p));
  }
}

export interface CreditCheckRequest {
  customerId: string;
  amountCents: number;
  currency: string;
}

export interface CreditDecision {
  customerId: string;
  approved: boolean;
  availableCreditCents: number;
  reason?: string;
}

export class CreditCheckReplier {
  constructor(
    private readonly broker: Broker,
    private readonly policy: ReturnAddressPolicy,
    private readonly decide: (request: CreditCheckRequest) => Promise<CreditDecision>,
  ) {}

  start(requestChannel: string): void {
    this.broker.consume(requestChannel, (message) => this.onRequest(message));
  }

  private async onRequest(request: Message): Promise<void> {
    const { replyTo, messageId, correlationId } = request.headers;

    if (replyTo === undefined) {
      // No return address: nobody wants an answer. Decide anyway if it has side effects; here it does not.
      return;
    }
    if (!this.policy.allows(replyTo)) {
      await this.broker.send("credit.invalid-requests", request);
      return;
    }

    const decision = await this.decide(request.body as CreditCheckRequest);
    await this.broker.send(replyTo, {
      headers: {
        messageId: crypto.randomUUID(),
        messageType: "credit.CreditDecision.v1",
        correlationId: correlationId ?? messageId,
      },
      body: decision,
    });
  }
}
```

The requestors choose their own addresses. Note that the nightly job sends replies to a different application.

```typescript
declare const broker: Broker;
declare const instanceId: string;
declare function evaluateCredit(request: CreditCheckRequest): Promise<CreditDecision>;
declare function activeAccounts(): AsyncIterable<{ customerId: string; exposureCents: number }>;

// Credit service: knows nothing about its callers.
new CreditCheckReplier(
  broker,
  new PrefixPolicy(["ordering.", "crm.", "accounts."]),
  evaluateCredit,
).start("credit.requests");

// Ordering service instance: replies come back to this instance only.
async function requestCreditCheck(customerId: string, amountCents: number): Promise<string> {
  const messageId = crypto.randomUUID();
  await broker.send("credit.requests", {
    headers: {
      messageId,
      messageType: "credit.CheckCredit.v1",
      replyTo: `ordering.${instanceId}.replies`,
      correlationId: messageId,
    },
    body: { customerId, amountCents, currency: "USD" } satisfies CreditCheckRequest,
  });
  return messageId; // the caller waits for a reply with this correlation id
}

// Nightly review job: fire the requests, let the aggregator handle the answers.
async function runNightlyReview(runId: string): Promise<void> {
  for await (const account of activeAccounts()) {
    await broker.send("credit.requests", {
      headers: {
        messageId: crypto.randomUUID(),
        messageType: "credit.CheckCredit.v1",
        replyTo: "accounts.review-results",
        correlationId: `${runId}:${account.customerId}`,
      },
      body: { customerId: account.customerId, amountCents: account.exposureCents, currency: "USD" },
    });
  }
}
```

The credit service never changed to support the CRM or the nightly job. The nightly job does not even listen for replies; the aggregator on `accounts.review-results` consumes them and uses the run identifier in the correlation identifier to group them into a report. That separation of asking from handling is the part of this pattern teams most often overlook.

## When to use

- One replier serves several requestors, or will in the future.
- Requestors run as several instances, each needing its own replies, or use temporary reply queues whose names are not known in advance.
- The component that should process the reply is different from the one that sends the request, such as a batch job feeding an [Aggregator](../aggregator/).
- You want the replier to be deployable and testable without knowledge of its callers' topology.
- You are building a generic request-reply layer, such as a [Messaging Gateway](../messaging-gateway/), that many services share.

## When to not use

- There is exactly one requestor and one fixed reply channel, and that will not change. A configured reply channel is simpler and avoids validating caller input.
- The interaction is one-way. Commands and events that expect no answer should carry no return address, so that repliers do not waste work sending replies nobody reads.
- The message must pass through several processing steps before a final destination. Use a [Routing Slip](../routing-slip/) or a [Process Manager](../process-manager/).
- Reply destinations must be decided by central policy (compliance, data residency) rather than by callers. Route replies through a [Message Router](../message-router/) the platform team controls.
- The transport already provides a return path, as with HTTP or gRPC responses. Adding a reply-to header there duplicates what the connection does.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Repliers serve any number of requestors without code changes | The reply destination is caller-supplied input that must be validated |
| Requestors choose instance queues, shared queues, or third-party handlers | Replies to deleted or temporary queues fail and need a fallback |
| Separates the component that asks from the one that handles the answer | Flows are harder to trace because destinations are decided at runtime |
| Works with temporary and dynamically named reply channels | Replier needs send permission to many destinations |
| Small, standard header supported by most brokers | Without a correlation identifier, the requestor still cannot match replies |

The central tension is between flexibility and control. Letting each request say where its reply goes makes repliers reusable and requestors free to arrange their own topology, but it hands a routing decision to the caller. In a trusted internal system that is almost always the right trade. Across trust boundaries, constrain it: allow only a known set of destinations, scope the replier's send permissions, and route requests with invalid addresses to an [Invalid Message Channel](../invalid-message-channel/).

## Implementation notes

- **Use the broker's standard header.** Prefer `JMSReplyTo`, the AMQP `reply-to` property, or Service Bus `ReplyTo` over a custom field, so that tools and frameworks recognize it.
- **Validate the address.** Check syntax and an allowlist, and give the replier only the send permissions it needs. Otherwise a malformed or malicious request can make the replier send data anywhere it can reach.
- **Handle undeliverable replies.** A temporary reply queue disappears when its requestor dies. Catch the send failure, log it with the correlation identifier, and move on; do not retry forever or block the request queue. Some teams send such replies to a [Dead Letter Channel](../dead-letter-channel/).
- **Decide what a missing address means.** Usually it means "no reply wanted". Document that, and still perform the work if the request is a command with side effects.
- **Pair it with correlation.** Copy the request's correlation identifier (or message identifier) into the reply so that the requestor can match it.
- **Consider direct reply mechanisms.** RabbitMQ's direct reply-to and NATS inbox subjects are return addresses that avoid creating real queues.
- **Test with several addresses.** Unit test the replier with valid, invalid, and missing addresses, and with a broker stub that fails the reply send.

## Known uses

- Jakarta Messaging (formerly JMS) defines the `JMSReplyTo` header, which holds a `Destination`, often a `TemporaryQueue` created by the requestor.
- AMQP 0-9-1 (used by RabbitMQ) and AMQP 1.0 define a `reply-to` message property. RabbitMQ's direct reply-to uses the special address `amq.rabbitmq.reply-to`.
- NATS request-reply sets a unique inbox subject as the reply subject of each request.
- Azure Service Bus messages have `ReplyTo` and `ReplyToSessionId` properties for routing replies.
- Email has the `Reply-To` header defined in RFC 5322, which tells a mail client where replies should go, independent of the `From` address. SMTP's reverse-path (the bounce address) plays a similar role for delivery failures.

## Related patterns

- [Request-Reply](../request-reply/): the conversation in which a return address is used.
- [Correlation Identifier](../correlation-identifier/): the companion header that matches replies to requests.
- [Routing Slip](../routing-slip/): carries a multi-step itinerary, where a return address carries one destination.
- [Message Router](../message-router/): decides destinations by rules instead of by sender instruction.
- [Service Activator](../service-activator/): commonly reads the return address and sends the reply on behalf of a service.
- [Messaging Gateway](../messaging-gateway/): sets the return address so application code never sees it.
- [Invalid Message Channel](../invalid-message-channel/): where requests with unusable return addresses go.
- [Dead Letter Channel](../dead-letter-channel/): a place for replies that cannot be delivered.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Return Address", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ReturnAddress.html>
- Eclipse Foundation, *Jakarta Messaging 3.1* specification, including the `JMSReplyTo` header. <https://jakarta.ee/specifications/messaging/3.1/>
- OASIS, *Advanced Message Queuing Protocol (AMQP) Version 1.0*, Part 3: Messaging, message properties. <https://docs.oasis-open.org/amqp/core/v1.0/os/amqp-core-messaging-v1.0-os.html>
- RabbitMQ, "Direct Reply-to". <https://www.rabbitmq.com/docs/direct-reply-to>
- Microsoft, "Messages, payloads, and serialization", Azure Service Bus documentation. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-messages-payloads>
- P. Resnick (editor), RFC 5322, "Internet Message Format", IETF, 2008. Defines the `Reply-To` header. <https://www.rfc-editor.org/rfc/rfc5322>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, chapter 3. <https://www.manning.com/books/microservices-patterns>
- Wikipedia, "Bounce address". <https://en.wikipedia.org/wiki/Bounce_address>
