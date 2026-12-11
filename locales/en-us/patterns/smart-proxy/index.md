---
title: Smart Proxy
slug: smart-proxy
category: enterprise-integration
kind: pattern
summary: Intercept request messages to a request-reply service, swap the requestor's return address for your own, and forward each reply back to where it was meant to go, so you can observe or adjust the exchange.
aliases: []
tags:
  - messaging
  - system-management
  - request-reply
  - observability
related:
  - request-reply
  - return-address
  - correlation-identifier
  - wire-tap
  - detour
  - proxy
  - message-store
  - control-bus
---

# Smart Proxy

## Summary

A smart proxy sits in front of a messaging service that answers requests on whatever channel the requestor names. It records each request's [Return Address](../return-address/), replaces it with a reply channel the proxy owns, and when the reply comes back, forwards it to the original address. Because the proxy sees both halves of every exchange, it can measure response times, count failures, log pairs, or enrich replies, all without changing the requestor or the service.

## Intent

Track, measure, or modify request-reply traffic for a service that sends replies to a requestor-supplied return address, which a simple tap on a fixed output channel cannot see.

## Problem

Suppose a logistics company runs a shipping-rate service on its message broker. Warehouses, the web store, and the call-center application all send `RateRequest` messages to the `rates.requests` queue. Following the [Request-Reply](../request-reply/) pattern, each requestor includes a reply-to header naming its own private queue, and the rate service publishes each answer there.

The operations team has a service-level agreement to watch: 95 percent of quotes within 500 milliseconds. To check it, they need the time between each request and its reply. A [Wire Tap](../wire-tap/) on the request queue sees requests. But where do they tap the replies? There is no single reply channel. Every requestor has its own, some are temporary queues that exist only for the life of a connection, and new requestors appear without anyone telling operations. Tapping them all is impossible, and changing the rate service to also publish timing data means touching a service owned by another team for a purely operational concern.

The same structure blocks other useful things: logging complete request-reply pairs for debugging, adding a cache in front of an expensive service, or stamping every reply with a version header. Each needs a component that sees the request and the matching reply together.

## Context and forces

- **Replies are scattered.** The [Return Address](../return-address/) pattern lets each requestor choose its reply channel, which is good for requestors and bad for anyone who wants a central view.
- **The service and its clients should not change.** Instrumentation is an operational need; it should not require code changes in every party.
- **Correlation is required.** To pair a reply with its request, you need a stable [Correlation Identifier](../correlation-identifier/) carried through the service.
- **The proxy adds a hop.** Every request and reply now crosses one more component, which costs latency and adds a failure point.
- **State has to live somewhere.** Between request and reply, the proxy must remember the original return address. That memory can be lost, can grow without bound, and complicates scaling.

## Solution

Insert a smart proxy between requestors and the service. Requestors keep sending to the same logical request channel, but the proxy consumes it. For each request, the proxy:

1. Stores the original return address (and any data it needs, such as a timestamp) keyed by the message's correlation identifier.
2. Replaces the return address with the proxy's own reply channel.
3. Forwards the request to the service's real input channel.

The service replies, as usual, to the address in the message, which is now the proxy's reply channel. For each reply, the proxy looks up the stored entry by correlation identifier, does its work (record latency, log the pair, transform the reply), and forwards the reply to the original return address.

The participants are:

- **Requestors.** Unchanged. They send requests with a return address and wait for replies there.
- **Smart proxy.** Owns the request inbound side, a private reply channel, and a table of pending exchanges.
- **Service.** Unchanged. It honors whatever return address it receives and copies the correlation identifier onto replies.
- **Pending exchange table.** Maps correlation identifier to original return address and metadata, with a time limit.
- **Measurement sink.** Wherever the proxy reports: metrics, a [Message Store](../message-store/), or the [Control Bus](../control-bus/).

Do not confuse this with the object-oriented [Proxy](../proxy/) from the Gang of Four. Both stand in for something and forward calls, and the "smart reference" variant of the GoF Proxy adds bookkeeping in the same spirit. The difference is that a smart proxy works on asynchronous messages and has to solve the problem of returning replies to a destination it rewrote. An [Ambassador](../ambassador/) is a deployment-level out-of-process proxy for outbound network calls; it plays a similar role for synchronous protocols, where the reply comes back on the same connection and the address problem does not exist.

## Structure

```mermaid
sequenceDiagram
    participant W as Warehouse (requestor)
    participant P as Smart proxy
    participant S as Rate service
    W->>P: RateRequest (reply-to: warehouse.replies, corr: 81)
    Note over P: store 81 -> warehouse.replies, t0
    P->>S: RateRequest (reply-to: proxy.replies, corr: 81)
    S->>P: RateQuote (corr: 81) on proxy.replies
    Note over P: look up 81, record t1 - t0
    P->>W: RateQuote (corr: 81) on warehouse.replies
```

The requestor addresses the same channel it always did; operations has simply pointed that channel at the proxy instead of the service. The proxy rewrites only the return address, the service answers the proxy, and the proxy restores the original destination. The pending entry is deleted once the reply is forwarded, or expired if no reply arrives in time.

## Example

The broker client is abstracted as a minimal interface. The proxy keeps pending exchanges in memory with a deadline, reports latency and timeouts, and forwards replies.

```typescript
export interface Message<T = unknown> {
  messageId: string;
  correlationId: string;
  replyTo?: string;
  headers: Record<string, string>;
  body: T;
}

export interface Broker {
  send(channel: string, message: Message): Promise<void>;
  subscribe(channel: string, handler: (message: Message) => Promise<void>): void;
}

export interface ProxyMetrics {
  recordLatency(service: string, ms: number): void;
  recordTimeout(service: string): void;
  recordOrphanReply(service: string): void;
}

interface PendingExchange {
  originalReplyTo: string;
  sentAt: number;
  timer: ReturnType<typeof setTimeout>;
}

export interface SmartProxyOptions {
  serviceName: string;
  inboundChannel: string;  // where requestors send
  serviceChannel: string;  // the real service input
  proxyReplyChannel: string;
  replyTimeoutMs: number;
  now?: () => number;
}

export class SmartProxy {
  private readonly pending = new Map<string, PendingExchange>();
  private readonly now: () => number;

  constructor(
    private readonly broker: Broker,
    private readonly metrics: ProxyMetrics,
    private readonly options: SmartProxyOptions,
  ) {
    this.now = options.now ?? Date.now;
  }

  start(): void {
    this.broker.subscribe(this.options.inboundChannel, (m) => this.onRequest(m));
    this.broker.subscribe(this.options.proxyReplyChannel, (m) => this.onReply(m));
  }

  private async onRequest(request: Message): Promise<void> {
    if (!request.replyTo) {
      // One-way message: nothing to correlate, pass it through.
      await this.broker.send(this.options.serviceChannel, request);
      return;
    }
    if (this.pending.has(request.correlationId)) {
      // A redelivered request: keep the original timing, forward again.
      await this.broker.send(this.options.serviceChannel, {
        ...request,
        replyTo: this.options.proxyReplyChannel,
      });
      return;
    }

    const timer = setTimeout(() => {
      if (this.pending.delete(request.correlationId)) {
        this.metrics.recordTimeout(this.options.serviceName);
      }
    }, this.options.replyTimeoutMs);

    this.pending.set(request.correlationId, {
      originalReplyTo: request.replyTo,
      sentAt: this.now(),
      timer,
    });

    try {
      await this.broker.send(this.options.serviceChannel, {
        ...request,
        replyTo: this.options.proxyReplyChannel,
      });
    } catch (error) {
      clearTimeout(timer);
      this.pending.delete(request.correlationId);
      throw error; // let the broker redeliver the original request
    }
  }

  private async onReply(reply: Message): Promise<void> {
    const exchange = this.pending.get(reply.correlationId);
    if (!exchange) {
      // Late reply after timeout, or a reply from before a proxy restart.
      this.metrics.recordOrphanReply(this.options.serviceName);
      return;
    }

    this.metrics.recordLatency(this.options.serviceName, this.now() - exchange.sentAt);
    await this.broker.send(exchange.originalReplyTo, {
      ...reply,
      replyTo: undefined,
      headers: { ...reply.headers, "x-proxied-by": "rates-smart-proxy" },
    });

    clearTimeout(exchange.timer);
    this.pending.delete(reply.correlationId);
  }

  get inFlight(): number {
    return this.pending.size;
  }
}
```

Wiring it up is a matter of configuration. Operations repoints `rates.requests` to the proxy and moves the service to a new input queue.

```typescript
declare const broker: Broker;

const latencies: number[] = [];

const proxy = new SmartProxy(
  broker,
  {
    recordLatency: (_service, ms) => latencies.push(ms),
    recordTimeout: (service) => console.warn(`${service}: reply timed out`),
    recordOrphanReply: (service) => console.warn(`${service}: reply with no pending request`),
  },
  {
    serviceName: "shipping-rates",
    inboundChannel: "rates.requests",
    serviceChannel: "rates.service.in",
    proxyReplyChannel: "rates.proxy.replies",
    replyTimeoutMs: 5_000,
  },
);
proxy.start();

function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
}

setInterval(() => {
  console.info(`shipping-rates p95=${p95(latencies)}ms inFlight=${proxy.inFlight}`);
  latencies.length = 0;
}, 60_000);
```

Two details deserve attention. The pending entry is created before the request is forwarded, so a very fast reply cannot arrive before the proxy knows to expect it. And replies with no pending entry are counted, not dropped silently: a rising orphan count is often the first sign that the timeout is too short or that the proxy restarted.

## When to use

- You need [response time](https://en.wikipedia.org/wiki/Response_time_(technology)) or error-rate metrics for a messaging service whose replies go to requestor-chosen channels.
- You want to log complete request-reply pairs for debugging or auditing without changing the requestors or the service.
- You want to add a cross-cutting behavior to replies, such as caching, header stamping, or format adaptation, in one place.
- You are verifying a third-party service's [quality of service](https://en.wikipedia.org/wiki/Quality_of_service) against a contract.
- The service and its requestors are owned by different teams, and neither should carry operational instrumentation.

## When to not use

- The service publishes all replies to one fixed channel. A [Wire Tap](../wire-tap/) on the request and reply channels is simpler.
- The exchange is synchronous HTTP or RPC (remote procedure call). Use middleware, a service mesh, or an [Ambassador](../ambassador/); the reply already returns on the same connection.
- The service does not propagate correlation identifiers. Fix that first, or the proxy cannot pair messages.
- Distributed tracing already covers the path and gives you the latency you need.
- Latency budgets are so tight that an extra broker hop each way is unacceptable.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Sees both halves of every exchange without changing requestors or service | Adds two broker hops and their latency |
| Centralizes measurement and cross-cutting reply handling | A new stateful component that can fail and lose pending entries |
| Works with requestors that use temporary or private reply queues | Scaling out needs shared state or affinity for the reply channel |
| Detects slow and lost replies through timeouts | Late replies after a timeout need a policy: forward, drop, or dead-letter |
| Can be inserted and removed through configuration | Depends on correct correlation identifiers end to end |

The central tension is between visibility and simplicity. The smart proxy is the only way to see request-reply pairs when replies are scattered, but it puts a stateful component in the critical path of every request. Keep that component small. A proxy that only measures and forwards is easy to trust; one that grows caching, routing, and transformation logic becomes a service in its own right, and should then be designed as one.

## Implementation notes

- **Decide what happens on proxy restart.** In-memory pending state is lost. Either accept a burst of orphan replies (and decide whether to forward them anyway by carrying the original return address in a header), or keep pending entries in a shared store.
- **Carrying the address in the message.** A stateless variant puts the original return address in a custom header on the forwarded request. It only works if the service copies headers to replies, which many do not.
- **Scaling.** With several proxy instances, either use a shared pending table or give each instance its own reply channel so replies come back to the instance that holds the state.
- **Late replies.** Forwarding a reply after the requestor has given up can cause confusion, so many teams send late replies to a [Dead Letter Channel](../dead-letter-channel/) instead.
- **Use it with a detour.** Combine the proxy with a [Detour](../detour/) so operations can switch instrumentation on and off through the [Control Bus](../control-bus/).
- **Testing.** Inject the clock, simulate a reply arriving before `send` resolves, a reply after timeout, and a redelivered request with the same correlation identifier.

## Known uses

- In *Enterprise Integration Patterns*, the systems management case study instruments the loan broker with a smart proxy that stores each client's return address, sends replies to a fixed channel, and correlates them to measure response times.
- Apache Camel, Spring Integration, and similar integration frameworks provide the building blocks (request-reply exchanges, reply-to headers, correlation) from which teams assemble smart proxies; none of them is a dedicated product feature, so treat these as building blocks rather than ready-made implementations.

## Related patterns

- [Request-Reply](../request-reply/): the exchange the smart proxy instruments.
- [Return Address](../return-address/): the header the proxy rewrites and restores.
- [Correlation Identifier](../correlation-identifier/): how the proxy pairs a reply with its request.
- [Wire Tap](../wire-tap/): the simpler, stateless option when replies use a fixed channel.
- [Detour](../detour/): routes traffic through the proxy only when you want it.
- [Proxy](../proxy/): the object-oriented ancestor, for in-process calls.
- [Ambassador](../ambassador/): the out-of-process proxy for synchronous network calls.
- [Message Store](../message-store/): a natural sink for the request-reply pairs the proxy observes.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Smart Proxy", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SmartProxy.html>
- Gregor Hohpe and Bobby Woolf, "Loan Broker System Management", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SystemManagementExample.html>
- Gregor Hohpe and Bobby Woolf, "Return Address", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ReturnAddress.html>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The Proxy pattern and its smart reference variant.
- Microsoft, "Ambassador pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/ambassador>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 6, "Monitoring Distributed Systems". <https://sre.google/sre-book/monitoring-distributed-systems/>
- Wikipedia, "Proxy server". <https://en.wikipedia.org/wiki/Proxy_server>
