---
title: Messaging Gateway
slug: messaging-gateway
category: enterprise-integration
kind: pattern
summary: Wrap all messaging-specific code behind a small, domain-specific interface so the rest of the application calls ordinary methods and never touches channels, messages, or correlation.
aliases:
  - Messaging Facade
tags:
  - messaging
  - endpoints
  - encapsulation
  - integration
related:
  - gateway
  - messaging-mapper
  - service-activator
  - request-reply
  - correlation-identifier
  - channel-adapter
  - message-endpoint
  - facade
---

# Messaging Gateway

## Summary

A Messaging Gateway is a class that hides the messaging system from application code. It exposes methods in the language of the domain, such as `requestCreditScore(applicant)`, and internally builds messages, sends them to the right channels, and waits for or routes the replies. The rest of the application depends on the gateway's interface and does not know whether a message broker, an HTTP call, or a test double sits behind it.

## Also known as

Messaging facade. Spring Integration calls its implementation simply a "gateway", and Apache Camel provides the same idea through proxies generated from an interface.

## Intent

Encapsulate access to the messaging system from the rest of the application, so that business code calls domain-specific methods and stays free of messaging APIs, message formats, and channel names.

## Problem

A lending platform needs a credit score before approving a loan. The credit bureau integration runs as a separate service reachable only through a [message broker](https://en.wikipedia.org/wiki/Message_broker): you send a request message to `credit.score.requests` with a reply-to address and a correlation ID, and a reply arrives some time later on your reply queue.

The first implementation puts this logic directly in the loan approval service. The `approveLoan` function creates a broker connection, generates a correlation ID, serializes the applicant into the bureau's JSON format, sets the `reply-to` header, publishes, subscribes to the reply queue, filters replies by correlation ID, parses the response, and handles a timeout. Forty lines of plumbing surround four lines of lending policy.

Then the same credit check is needed in the pre-approval flow, and the plumbing is copied. A unit test for the approval rule now needs a fake broker. When the platform team switches brokers, they find broker client calls in nine files across three services. When the bureau changes its message format, every copy needs updating. Nobody can read the lending rules without reading the messaging code first.

## Context and forces

- **Messaging APIs are generic and low level.** Connections, sessions, channels, headers, acknowledgments, and serialization are unrelated to the business question being asked.
- **Business code should express intent.** "Get the credit score for this applicant" is the thought; the code should look like that.
- **Asynchrony leaks.** Request-reply over messaging requires correlation, timeouts, and reply handling that callers should not reimplement.
- **Testability matters.** Business logic should be testable without a broker.
- **The infrastructure changes.** Brokers, channel names, and message formats change on a different schedule than business rules.
- **Hiding too much is dangerous.** Messaging calls are remote and can be slow or fail. An interface that looks like a local call can mislead its callers.

## Solution

Create a gateway: a class with a domain-specific interface that is the only place in the application that touches the messaging API for a given interaction. Its methods take and return domain objects. Internally, it:

1. Converts domain objects into messages, usually by delegating to a [Messaging Mapper](../messaging-mapper/).
2. Sends them to the correct channel with the right headers.
3. For request-reply interactions, assigns a [Correlation Identifier](../correlation-identifier/), sets a [Return Address](../return-address/), waits for the matching reply, and converts it back to a domain object.
4. Translates messaging failures (timeouts, broker errors, error replies) into domain-meaningful exceptions.

The participants are:

- **Gateway interface**: domain-specific methods, defined in terms the application understands. Defining it as an interface (or a TypeScript type) lets you swap implementations.
- **Messaging implementation**: the class that implements the interface using the messaging client.
- **Messaging system**: channels and the broker behind them.
- **Application code**: depends on the interface only.

Gateways come in two flavors. A **synchronous gateway** returns the reply to the caller, blocking or, in TypeScript, returning a promise that resolves when the reply arrives. An **asynchronous gateway** returns immediately after sending and delivers the reply later through a callback, an event, or a separate handler. TypeScript promises blur this line, but the distinction still matters for timeouts and for what happens when the caller has gone away before the reply arrives.

A Messaging Gateway is the outbound, application-facing side of a [Message Endpoint](../message-endpoint/). Its mirror image is the [Service Activator](../service-activator/), which receives messages and invokes an ordinary service method. It is a specialization of Fowler's [Gateway](../gateway/) for messaging, and a relative of the [Facade](../facade/): it simplifies a complex subsystem. It differs from a [Channel Adapter](../channel-adapter/), which connects an application that knows nothing about messaging (often one you cannot modify) to a channel from the outside, and from an [API Gateway](../api-gateway/), which is a network-level entry point for external clients.

## Structure

```mermaid
classDiagram
    class LoanApprovalService {
        +approve(application) Decision
    }
    class CreditBureauGateway {
        <<interface>>
        +getCreditScore(applicant) Promise~CreditScore~
    }
    class MessagingCreditBureauGateway {
        -bus MessageBus
        -pending Map
        +getCreditScore(applicant) Promise~CreditScore~
        -onReply(message)
    }
    class InMemoryCreditBureauGateway {
        +getCreditScore(applicant) Promise~CreditScore~
    }
    class MessageBus {
        <<interface>>
        +send(channel, message)
        +subscribe(channel, handler)
    }
    LoanApprovalService --> CreditBureauGateway
    CreditBureauGateway <|.. MessagingCreditBureauGateway
    CreditBureauGateway <|.. InMemoryCreditBureauGateway
    MessagingCreditBureauGateway --> MessageBus
```

The loan approval service knows only `CreditBureauGateway`. In production it receives the messaging implementation, which uses the bus and keeps a table of pending requests keyed by correlation ID. In tests it receives an in-memory stub. Only the messaging implementation imports anything broker-related.

## Example

The TypeScript below shows a synchronous request-reply gateway. It subscribes once to a private reply channel, matches replies to pending requests by correlation ID, and enforces a timeout so callers never wait forever.

```typescript
import { randomUUID } from "node:crypto";

// Messaging abstraction, implemented elsewhere for the actual broker.
export interface BusMessage {
  body: string;
  headers: Record<string, string>;
}
export interface MessageBus {
  send(channel: string, message: BusMessage): Promise<void>;
  subscribe(channel: string, handler: (message: BusMessage) => void): Promise<void>;
}

// Domain types and the gateway interface the application depends on.
export interface Applicant { applicantId: string; nationalId: string; dateOfBirth: string }
export interface CreditScore { score: number; band: "A" | "B" | "C" | "D"; retrievedAt: Date }

export class CreditBureauUnavailableError extends Error {}
export class ApplicantNotFoundError extends Error {}

export interface CreditBureauGateway {
  getCreditScore(applicant: Applicant): Promise<CreditScore>;
}

interface Pending {
  resolve: (score: CreditScore) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class MessagingCreditBureauGateway implements CreditBureauGateway {
  private readonly pending = new Map<string, Pending>();

  private constructor(
    private readonly bus: MessageBus,
    private readonly replyChannel: string,
    private readonly timeoutMs: number,
  ) {}

  static async create(bus: MessageBus, instanceId: string, timeoutMs = 5_000): Promise<MessagingCreditBureauGateway> {
    const gateway = new MessagingCreditBureauGateway(bus, `credit.score.replies.${instanceId}`, timeoutMs);
    await bus.subscribe(gateway.replyChannel, (m) => gateway.onReply(m));
    return gateway;
  }

  getCreditScore(applicant: Applicant): Promise<CreditScore> {
    const correlationId = randomUUID();
    return new Promise<CreditScore>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(correlationId);
        reject(new CreditBureauUnavailableError(`No credit score reply within ${this.timeoutMs} ms`));
      }, this.timeoutMs);
      this.pending.set(correlationId, { resolve, reject, timer });

      const request = {
        subject: { id: applicant.nationalId, dob: applicant.dateOfBirth },
        product: "consumer-loan",
      };
      this.bus
        .send("credit.score.requests", {
          body: JSON.stringify(request),
          headers: {
            "correlation-id": correlationId,
            "reply-to": this.replyChannel,
            "message-type": "CreditScoreRequest.v1",
          },
        })
        .catch((error: unknown) => {
          clearTimeout(timer);
          this.pending.delete(correlationId);
          reject(new CreditBureauUnavailableError(`Could not send request: ${String(error)}`));
        });
    });
  }

  private onReply(message: BusMessage): void {
    const correlationId = message.headers["correlation-id"];
    const entry = correlationId ? this.pending.get(correlationId) : undefined;
    if (!correlationId || !entry) return; // late or unknown reply; the caller already gave up
    clearTimeout(entry.timer);
    this.pending.delete(correlationId);

    const reply = JSON.parse(message.body) as
      | { status: "ok"; score: number; band: CreditScore["band"] }
      | { status: "not-found" }
      | { status: "error"; reason: string };

    if (reply.status === "ok") entry.resolve({ score: reply.score, band: reply.band, retrievedAt: new Date() });
    else if (reply.status === "not-found") entry.reject(new ApplicantNotFoundError("Bureau has no record"));
    else entry.reject(new CreditBureauUnavailableError(reply.reason));
  }
}
```

The business code reads like business code:

```typescript
type Decision = { outcome: "approved" | "declined" | "manual-review"; reason: string };

export class LoanApprovalService {
  constructor(private readonly creditBureau: CreditBureauGateway) {}

  async approve(applicant: Applicant, amountCents: number): Promise<Decision> {
    try {
      const { band } = await this.creditBureau.getCreditScore(applicant);
      if (band === "A" || (band === "B" && amountCents <= 2_000_000)) return { outcome: "approved", reason: `band ${band}` };
      if (band === "D") return { outcome: "declined", reason: "band D" };
      return { outcome: "manual-review", reason: `band ${band}` };
    } catch (error) {
      if (error instanceof ApplicantNotFoundError) return { outcome: "manual-review", reason: "no credit file" };
      if (error instanceof CreditBureauUnavailableError) return { outcome: "manual-review", reason: "bureau unavailable" };
      throw error;
    }
  }
}

// In a unit test, no broker is needed.
const stubBureau: CreditBureauGateway = {
  getCreditScore: async () => ({ score: 780, band: "A", retrievedAt: new Date() }),
};
const decision = await new LoanApprovalService(stubBureau).approve(
  { applicantId: "a-1", nationalId: "123-45-6789", dateOfBirth: "1990-04-01" },
  1_500_000,
);
```

The gateway turns messaging-level outcomes into domain exceptions. `LoanApprovalService` never sees a correlation ID, a channel name, or a JSON body, and the bureau's message format is confined to one class. A late reply after a timeout is ignored instead of crashing, because the caller has already been told the bureau was unavailable.

## When to use

- Application code needs to send messages or perform request-reply over a messaging system, and you want business logic free of messaging APIs.
- The same messaging interaction is used from several places in the code.
- You want to unit test business logic without a broker.
- You might change the broker, the channel layout, or the message format without changing the business code.
- You want to offer a synchronous-looking API over an asynchronous request-reply exchange, with timeouts handled in one place.

## When to not use

- The application is itself a pipeline of message processors (routers, filters, translators), where messages are the domain. Hiding them adds indirection with no benefit.
- You cannot modify the application, or it should remain unaware of messaging entirely. A [Channel Adapter](../channel-adapter/) connects it from outside.
- You need to receive messages and invoke application logic. That is the job of a [Service Activator](../service-activator/), the gateway's inbound counterpart.
- The gateway would hide latency and failure modes that callers must handle. If callers need to know that an operation is asynchronous and may complete hours later, model that explicitly instead of disguising it as a method call that returns a value.
- A framework already generates the gateway from an interface, as Spring Integration and Apache Camel can. Use it instead of hand-writing the plumbing.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Business code reads as domain logic, free of messaging plumbing | One more layer to write, name, and maintain |
| Messaging code lives in one place and changes in one place | A method-call interface can hide remote latency and partial failure |
| Business logic is testable with a simple stub | Synchronous gateways hold resources while waiting for replies |
| Broker, channel, and format changes stay local | Pending-request state lives in memory and is lost on restart |
| Messaging errors become meaningful domain exceptions | A gateway that grows to cover every interaction becomes a god object |

The central tension is encapsulation versus honesty. A gateway is valuable precisely because it hides messaging details, and dangerous when it hides the fact that a call is remote, asynchronous, and fallible. Keep the interface domain-shaped and return promises; make the failure modes part of the interface through specific error types; and give every request-reply method a timeout. The goal is to hide how the conversation happens, not that it happens.

## Implementation notes

- **One gateway per collaborator.** Group methods by the remote service or capability they talk to (`CreditBureauGateway`, `InventoryGateway`), not one gateway for all messaging.
- **Delegate conversion.** Keep the mapping between domain objects and message bodies in a [Messaging Mapper](../messaging-mapper/) so the gateway focuses on the exchange itself.
- **Use a private reply channel per instance**, or a shared one with selective consumption, and always match replies with a [Correlation Identifier](../correlation-identifier/).
- **Plan for restarts.** In-memory pending tables vanish when a process dies. If replies must not be lost, persist the request and process replies with a handler that does not depend on the original caller, in the style of a [Process Manager](../process-manager/).
- **Combine with resilience patterns.** A [Timeout](../timeout/) is mandatory for request-reply, and a [Circuit Breaker](../circuit-breaker/) around the gateway method keeps a dead bureau from tying up callers.
- **Fire-and-forget methods** should still return a promise that settles when the broker has accepted the message, so callers know whether the send succeeded.
- **Test the gateway itself** against an in-memory bus that can deliver replies late, out of order, or not at all.

## Known uses

- Spring Integration's messaging gateway generates a proxy from a Java interface; method calls become messages on configured channels, with optional reply channels and timeouts.
- Apache Camel supports the Messaging Gateway pattern through bean integration and proxies that turn interface calls into route invocations.
- Many teams hand-write gateway classes around clients for RabbitMQ, Apache Kafka, Amazon SQS, or Azure Service Bus, as in the example above, often as part of a hexagonal (ports and adapters) architecture where the gateway interface is a port.

## Related patterns

- [Gateway](../gateway/): Fowler's general pattern for encapsulating access to an external system; Messaging Gateway is its messaging-specific form.
- [Messaging Mapper](../messaging-mapper/): converts domain objects to and from messages; gateways usually delegate to one.
- [Service Activator](../service-activator/): the inbound counterpart that receives messages and calls application services.
- [Request-Reply](../request-reply/): the message exchange a synchronous gateway hides.
- [Correlation Identifier](../correlation-identifier/): how the gateway matches replies to requests.
- [Channel Adapter](../channel-adapter/): connects an application to messaging from the outside, without the application's knowledge.
- [Message Endpoint](../message-endpoint/): the general concept of an application's connection to a channel; a gateway is one kind of endpoint.
- [Facade](../facade/): the object-oriented pattern for simplifying a subsystem; a gateway is a facade over the messaging API.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 10, "Messaging Endpoints", introduces Messaging Gateway.
- Gregor Hohpe and Bobby Woolf, "Messaging Gateway", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingGateway.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, "Gateway". <https://martinfowler.com/eaaCatalog/gateway.html>
- Spring Integration reference documentation, "Messaging Gateways". <https://docs.spring.io/spring-integration/reference/gateway.html>
- Apache Camel documentation, "Messaging Gateway". <https://camel.apache.org/components/latest/eips/messaging-gateway.html>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The Facade pattern.
- Alistair Cockburn, "Hexagonal Architecture", 2005. <https://alistair.cockburn.us/hexagonal-architecture/>
- Wikipedia, "Facade pattern". <https://en.wikipedia.org/wiki/Facade_pattern>
