---
title: Dynamic Router
slug: dynamic-router
category: enterprise-integration
kind: pattern
summary: A router whose routing rules are built and changed at runtime by control messages from the destinations themselves.
aliases:
  - Self-Configuring Router
tags:
  - messaging
  - integration
  - routing
  - runtime-configuration
related:
  - content-based-router
  - message-router
  - control-bus
  - recipient-list
  - message-filter
  - routing-slip
  - service-registry
  - selective-consumer
---

# Dynamic Router

## Summary

A Dynamic Router routes each message to a destination based on rules that it does not own. Destinations announce themselves over a control channel, saying "send me messages that match these conditions", and withdraw later the same way. The router keeps those announcements in a rule base and routes against it, so you can add, move, or remove receivers without redeploying the router.

## Also known as

Self-Configuring Router. In some frameworks the name "dynamic router" is used for a different idea, a router that computes the next hop at runtime one step at a time; see the implementation notes.

## Intent

Keep the efficiency of a single, central routing decision, while letting the set of destinations and their responsibilities change at runtime under the control of the destinations themselves.

## Problem

A logistics company calculates shipping rates through regional rating engines: one for North America, one for the European Union, one for the United Kingdom, and new ones as the company expands. Requests flow through a [Content-Based Router](../content-based-router/) whose rule table maps destination countries to the right engine.

That worked while there were three engines. Now regional teams launch engines on their own schedules, split regions ("Canada moves to its own engine next Tuesday"), and run temporary engines during migrations. Every change requires a pull request against the router owned by the platform team, a deployment, and careful timing so that the router does not send Canadian requests to an engine that is not live yet, or keep sending them to an engine that has been shut down. Twice in one quarter, a request landed on a decommissioned queue and sat there until a customer complained.

The router has become the place where every region's release plan collides. The knowledge of "I handle Canada now" belongs to the Canadian engine, but the routing table belongs to someone else.

## Context and forces

- **Central routing is efficient.** One decision per message, made in one place, avoids every receiver inspecting and discarding traffic.
- **Central knowledge is a bottleneck.** A router that must be edited whenever a receiver changes couples every receiver team to one release process.
- **Receivers know their own capabilities.** The team that builds the engine knows what it handles and when it is ready.
- **Receivers come and go.** Scaling events, migrations, and failures change the set of destinations without anyone editing configuration.
- **Rules can conflict.** Two receivers may claim the same messages; the router needs a policy for that.
- **The rule base is state.** It must survive router restarts and must not keep routing to receivers that died without saying goodbye.

## Solution

Give the router two inputs: the normal message channel, and a control channel. Receivers send control messages to the router: a subscription that names their channel and describes the messages they want, and an unsubscription when they stop. The router stores the subscriptions in a rule base and routes each incoming message by evaluating it against the current rules.

The participants are:

- **Input channel**: carries the messages to be routed.
- **Control channel**: carries subscribe and unsubscribe messages from receivers. This is often part of a [Control Bus](../control-bus/).
- **Dynamic router**: maintains the rule base from control messages and routes each message against it.
- **Rule base**: the current set of (criteria, destination) pairs, persisted so that it survives restarts.
- **Receivers**: subscribe with their criteria on startup, renew if subscriptions expire, and unsubscribe on shutdown.

Because rules arrive as messages, they must be data, not code: a list of countries, a header value, an expression in a restricted language. The router interprets them.

The router also needs a conflict policy. Common choices are first subscription wins, most specific rule wins, highest declared priority wins, or rejecting an overlapping subscription outright. The [Recipient List](../recipient-list/) variant of this pattern sends to every matching receiver instead of choosing one, which side-steps conflicts when broadcasting is acceptable.

Compared with its neighbors: a Content-Based Router has the same routing behavior with a fixed rule table; a [Selective Consumer](../selective-consumer/) lets each receiver filter a shared channel, so there is no router at all; a [Service Registry](../service-registry/) records where services live for request/response calls, which is the synchronous cousin of the dynamic router's rule base.

## Structure

```mermaid
sequenceDiagram
    participant CA as Canada engine
    participant NA as North America engine
    participant CC as Control channel
    participant DR as Dynamic Router
    participant IN as Rate requests
    NA->>CC: subscribe(countries=US,CA,MX, channel=rates.na)
    CC->>DR: update rule base
    IN->>DR: request for CA
    DR->>NA: route to rates.na
    CA->>CC: subscribe(countries=CA, priority=10, channel=rates.ca)
    CC->>DR: update rule base
    IN->>DR: request for CA
    DR->>CA: route to rates.ca (higher priority)
```

The North America engine subscribes first and receives Canadian requests. When the new Canada engine comes online, it subscribes with a narrower rule and a higher priority, and the router starts sending Canadian requests there without any deployment. If the Canada engine unsubscribes or its lease runs out, Canadian traffic falls back to North America automatically.

## Example

The router stores subscriptions with a lease. Receivers must renew before the lease expires, so a receiver that crashes without unsubscribing disappears from the rule base on its own.

```typescript
interface Message<T> {
  headers: Record<string, string>;
  body: T;
}

interface Channel<T> {
  send(message: Message<T>): Promise<void>;
}

// Rules travel as data over the control channel.
type Criteria =
  | { kind: "header-in"; header: string; values: string[] }
  | { kind: "header-equals"; header: string; value: string };

type ControlMessage =
  | { type: "subscribe"; subscriberId: string; channel: string; criteria: Criteria; priority: number; leaseMs: number }
  | { type: "unsubscribe"; subscriberId: string };

interface Subscription {
  subscriberId: string;
  channel: string;
  criteria: Criteria;
  priority: number;
  expiresAt: number;
}

function matches(criteria: Criteria, headers: Record<string, string>): boolean {
  const actual = headers[criteria.header];
  if (actual === undefined) return false;
  return criteria.kind === "header-in" ? criteria.values.includes(actual) : actual === criteria.value;
}

export class DynamicRouter<T> {
  private readonly rules = new Map<string, Subscription>();

  constructor(
    private readonly resolveChannel: (name: string) => Channel<T>,
    private readonly unroutable: Channel<T>,
    private readonly persist: (rules: Subscription[]) => Promise<void>,
    private readonly now: () => number = Date.now,
  ) {}

  async onControl(message: ControlMessage): Promise<void> {
    if (message.type === "subscribe") {
      this.rules.set(message.subscriberId, {
        subscriberId: message.subscriberId,
        channel: message.channel,
        criteria: message.criteria,
        priority: message.priority,
        expiresAt: this.now() + message.leaseMs,
      });
    } else {
      this.rules.delete(message.subscriberId);
    }
    await this.persist([...this.rules.values()]);
  }

  async route(message: Message<T>): Promise<string | undefined> {
    const now = this.now();
    const candidates = [...this.rules.values()]
      .filter((s) => s.expiresAt > now && matches(s.criteria, message.headers))
      .sort((a, b) => b.priority - a.priority || a.subscriberId.localeCompare(b.subscriberId));

    const winner = candidates[0];
    if (!winner) {
      await this.unroutable.send(message);
      return undefined;
    }
    await this.resolveChannel(winner.channel).send(message);
    return winner.subscriberId;
  }

  restore(saved: Subscription[]): void {
    for (const s of saved) this.rules.set(s.subscriberId, s);
  }
}
```

Each rating engine subscribes on startup, renews on a timer at a fraction of its lease, and unsubscribes on graceful shutdown. The router itself never learns about regions; it only knows headers, priorities, and channel names.

```typescript
interface RateRequest { shipmentId: string; weightGrams: number; destinationCountry: string }

// Router process
const router = new DynamicRouter<RateRequest>(
  (name) => channel<RateRequest>(name),
  channel<RateRequest>("rates.unroutable"),
  (rules) => ruleStore.save("rate-router", rules),
);
router.restore(await ruleStore.load("rate-router"));
subscribe<ControlMessage>("rates.router.control", (m) => router.onControl(m.body));
subscribe<RateRequest>("rates.requests", async (m) => {
  await router.route(m);
});

// Canada rating engine process
const control = channel<ControlMessage>("rates.router.control");
const LEASE_MS = 30_000;

async function announce(): Promise<void> {
  await control.send({
    headers: {},
    body: {
      type: "subscribe",
      subscriberId: "rating-engine-ca",
      channel: "rates.ca",
      criteria: { kind: "header-in", header: "destination-country", values: ["CA"] },
      priority: 10,
      leaseMs: LEASE_MS,
    },
  });
}

await announce();
const renewal = setInterval(() => void announce(), LEASE_MS / 3);

process.once("SIGTERM", async () => {
  clearInterval(renewal);
  await control.send({ headers: {}, body: { type: "unsubscribe", subscriberId: "rating-engine-ca" } });
});

declare function channel<T>(name: string): Channel<T>;
declare function subscribe<T>(name: string, handler: (message: Message<T>) => Promise<void>): void;
declare const ruleStore: {
  save(key: string, rules: Subscription[]): Promise<void>;
  load(key: string): Promise<Subscription[]>;
};
```

Routing on a header (`destination-country`) keeps rule evaluation cheap and keeps the router independent of each message body's format. The deterministic tie-break on subscriber ID means two routers with the same rule base make the same choice, which matters if you run more than one router instance.

## When to use

- Receivers are added, removed, or re-scoped often, and their owners should be able to do that without changing the router.
- You still want a single routing decision per message, rather than every receiver inspecting a shared stream.
- Receivers can describe what they handle in simple, data-driven criteria.
- You run migrations or gradual handovers where responsibility for a subset of messages moves from one receiver to another.
- You already have a control channel or [Control Bus](../control-bus/) and want routing to participate in it.

## When to not use

- The set of destinations is small and stable. A [Content-Based Router](../content-based-router/) with a reviewed rule table is simpler and easier to reason about.
- Receivers are not trustworthy. Any component that can send control messages can redirect traffic to itself, so the control channel needs authentication and authorization you may not have.
- Rules need arbitrary code. Shipping executable predicates over a channel is a security and versioning problem.
- The broker already supports per-subscription filters. Letting receivers filter with a [Selective Consumer](../selective-consumer/) or broker subscription rules achieves similar decoupling without a custom router.
- You need the same message to reach every interested receiver. Use a publish-subscribe channel or a [Recipient List](../recipient-list/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Receivers change routing without router deployments | Routing behavior is no longer visible in source control |
| Single, efficient routing decision per message | The rule base is state that must be persisted, replicated, and expired |
| Crashed receivers drop out automatically with leases | Lease timing creates windows where messages go to a dead receiver or nowhere |
| Supports gradual handovers through priorities | Conflicting subscriptions need a clear, documented policy |
| Fits naturally with a control bus and service discovery | The control channel is a security-sensitive attack surface |

The central tension is between flexibility and predictability. A static router can be reviewed: open the file, and you know where a message goes. A dynamic router's behavior depends on whatever subscriptions arrived most recently, which is powerful during migrations and confusing during incidents. Compensate with visibility. Expose the current rule base through an admin endpoint, log every subscription change, and record which rule routed each message (for example with [Message History](../message-history/)), so that "why did this go there?" has an answer.

## Implementation notes

- **Use leases, not just unsubscribe messages.** Processes crash without saying goodbye. Expiring subscriptions that are not renewed keeps the rule base honest.
- **Persist the rule base.** After a restart, a router with an empty rule base sends everything to the unroutable channel until receivers renew. Restore from storage, or have receivers re-announce when the router signals that it has restarted.
- **Make tie-breaking deterministic.** Sort by priority, then by a stable key, so that multiple router instances agree.
- **Secure the control channel.** Authenticate subscribers and restrict which channels and criteria each may claim.
- **Keep criteria simple.** Header equality, set membership, and prefixes cover most cases and are easy to validate. Avoid a general expression language unless you need it.
- **Know the naming collision.** Apache Camel's core "Dynamic Router" EIP computes the next endpoint repeatedly until it returns null, which behaves more like a dynamic [Routing Slip](../routing-slip/). Camel's separate Dynamic Router component, with its control channel, matches the pattern described here.
- **Test subscription races.** Simulate a subscription arriving while a message is being routed, a lease expiring mid-handover, and two subscribers claiming the same key.

## Known uses

- Apache Camel's Dynamic Router component (available since Camel 3.15) lets participants subscribe and unsubscribe over a control channel with a predicate and an endpoint URI, closely following the pattern.
- Spring Integration routers can change their channel mappings at runtime, including through a control bus, which its documentation calls dynamic routers.
- Service meshes and proxies such as Envoy receive routing configuration at runtime through discovery APIs (the xDS protocol), so routes change as services register and deregister; this is the same idea applied to request traffic.

## Related patterns

- [Content-Based Router](../content-based-router/): the static version, with a rule table owned by the router.
- [Message Router](../message-router/): the general family of routing components.
- [Control Bus](../control-bus/): the management channel through which subscriptions usually travel.
- [Recipient List](../recipient-list/): can be made dynamic in the same way, sending to every matching subscriber.
- [Message Filter](../message-filter/): what each receiver would need without a router; subscriptions are filters held centrally.
- [Routing Slip](../routing-slip/): computes a whole route up front and attaches it to the message.
- [Service Registry](../service-registry/): the request/response analog of a self-maintained rule base.
- [Selective Consumer](../selective-consumer/): pushes the decision to receivers instead of collecting their rules in a router.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> Defines the Dynamic Router and its control channel.
- Gregor Hohpe, "Dynamic Router", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DynamicRouter.html>
- Gregor Hohpe, "Control Bus", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ControlBus.html>
- Apache Camel documentation, "Dynamic Router" component. <https://camel.apache.org/components/latest/dynamic-router-component.html>
- Apache Camel documentation, "Dynamic Router" EIP (core). <https://camel.apache.org/components/latest/eips/dynamicRouter-eip.html>
- Spring Integration reference, "Routers", including the section on dynamic routers. <https://docs.spring.io/spring-integration/reference/router.html>
- Chris Richardson, "Pattern: Service registry", microservices.io. <https://microservices.io/patterns/service-registry.html>
- Envoy documentation, "xDS REST and gRPC protocol". <https://www.envoyproxy.io/docs/envoy/latest/api-docs/xds_protocol>
