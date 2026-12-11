---
title: Detour
slug: detour
category: enterprise-integration
kind: pattern
summary: A switchable router that, when turned on through a control channel, sends messages through extra steps such as validation, logging, or debugging before they continue to their normal destination.
aliases: []
tags:
  - messaging
  - system-management
  - routing
  - debugging
related:
  - control-bus
  - wire-tap
  - content-based-router
  - message-router
  - pipes-and-filters
  - routing-slip
  - feature-toggle
  - message-filter
---

# Detour

## Summary

A Detour is a router placed in a message flow with two paths: a direct path to the usual destination, and a longer path through additional steps that inspect, validate, or modify each message before rejoining the same destination. Which path is used depends on a switch controlled from outside, usually through a [Control Bus](../control-bus/), not on the content of the message. You turn the detour on to investigate or protect, and off to restore full speed.

## Intent

Let operators insert extra processing steps, such as validation, debugging, or test instrumentation, into a running message flow on demand, and remove them again, without redeploying or changing the components on either side.

## Problem

Your pricing service publishes `PriceChanged` messages that flow through a translator into a storefront catalog. After a release, a handful of products start showing prices of zero. The translator's logs are clean and the pricing team insists their output is correct. You want to validate every message between the two components, log the ones that fail, and hold suspicious ones back for a human to look at.

You could add that validation permanently, but it costs latency and money on every message, forever, to solve an occasional problem. You could deploy a patched translator with debugging code, but that changes the very component you are investigating and takes a release cycle. You could attach a [Wire Tap](../wire-tap/), but a tap only copies messages; it cannot stop a bad price from reaching the storefront.

What you want is a bypass you can open and close at runtime: route through the extra checks while you investigate, then route straight through again when you are done.

## Context and forces

- **Extra steps cost something.** Validation, logging, and enrichment add latency, compute, and sometimes licensing cost. You do not want to pay that on every message permanently.
- **Problems are intermittent.** You need the extra steps when something is wrong, during a test, or during a risky period, not all the time.
- **Components should not change to be observed.** Editing the producer or consumer to add debugging changes the behavior you are trying to understand.
- **Inspection alone may not be enough.** Sometimes you must block or fix messages, not just look at them.
- **Switching must be fast and safe.** Turning the detour on or off should take seconds and must not lose or duplicate messages.
- **Both paths must end in the same place.** Consumers should not notice whether a message took the detour, beyond some extra latency.

## Solution

Insert a router with two output channels between the sender and the receiver. Hohpe and Woolf describe it as a context-based router: its decision depends on state set from outside, not on what is in the message.

- In the **off** state, the router forwards each message unchanged to the original destination channel.
- In the **on** state, the router sends each message to a detour channel. Components on that path inspect or modify the message, and ultimately send it on to the same destination.

The participants are:

- **Detour router**: a [Message Router](../message-router/) whose routing decision reads a switch rather than the message.
- **Switch**: the router's state, changed through the [Control Bus](../control-bus/).
- **Detour path**: one or more filters, arranged as [Pipes and Filters](../pipes-and-filters/), that perform validation, logging, enrichment, or test steps.
- **Destination channel**: shared by both paths.

The detour path can do anything a filter can do: validate a schema and route failures to a quarantine channel, add diagnostic headers, slow messages down to reproduce a race, or apply a temporary fix to known-bad data.

## Structure

```mermaid
flowchart LR
    P[Pricing service] --> IN[(prices.raw)]
    IN --> D{Detour router}
    CB[Control Bus] -. on / off .-> D
    D -->|off| OUT[(prices.catalog)]
    D -->|on| V[Validate prices]
    V --> L[Log and annotate]
    L --> OUT
    V -->|invalid| Q[(prices.quarantine)]
    OUT --> S[Storefront catalog]
```

Normally the router sends every price change straight to `prices.catalog`. When an operator sends "detour on" over the Control Bus, the router switches its output to the validation step. Valid messages are logged, annotated, and forwarded to the same `prices.catalog` channel; invalid ones go to a quarantine channel. The storefront consumes from `prices.catalog` in both cases and does not know the detour exists.

## Example

This TypeScript detour router reads its switch from a small state holder that a control agent updates. The detour path is a list of steps, each of which can pass, modify, or divert a message.

```typescript
interface Message<T> {
  id: string;
  headers: Record<string, string>;
  body: T;
}

interface Channel<T> {
  send(message: Message<T>): Promise<void>;
}

interface PriceChanged {
  sku: string;
  priceCents: number;
  currency: string;
  effectiveFrom: string;
}

type StepResult<T> = { action: "continue"; message: Message<T> } | { action: "divert"; channel: Channel<T>; reason: string };
type DetourStep<T> = (message: Message<T>) => Promise<StepResult<T>>;

export class DetourSwitch {
  private enabled = false;
  private enabledBy?: string;
  private expiresAt?: number;

  turnOn(operator: string, durationMs: number): void {
    this.enabled = true;
    this.enabledBy = operator;
    this.expiresAt = Date.now() + durationMs;
  }

  turnOff(): void {
    this.enabled = false;
    this.enabledBy = undefined;
    this.expiresAt = undefined;
  }

  get isOn(): boolean {
    if (this.enabled && this.expiresAt !== undefined && Date.now() > this.expiresAt) this.turnOff();
    return this.enabled;
  }

  get owner(): string | undefined {
    return this.enabledBy;
  }
}

export class DetourRouter<T> {
  constructor(
    private readonly destination: Channel<T>,
    private readonly steps: readonly DetourStep<T>[],
    private readonly detourSwitch: DetourSwitch,
  ) {}

  async route(message: Message<T>): Promise<void> {
    if (!this.detourSwitch.isOn) {
      await this.destination.send(message);
      return;
    }
    let current: Message<T> = {
      ...message,
      headers: { ...message.headers, "x-detour": "on", "x-detour-owner": this.detourSwitch.owner ?? "unknown" },
    };
    for (const step of this.steps) {
      const result = await step(current);
      if (result.action === "divert") {
        await result.channel.send({ ...current, headers: { ...current.headers, "x-divert-reason": result.reason } });
        return;
      }
      current = result.message;
    }
    await this.destination.send(current);
  }
}
```

Wiring it for the pricing investigation. The validation step diverts zero or negative prices to quarantine, and a logging step records what passed through.

```typescript
declare const catalogChannel: Channel<PriceChanged>;
declare const quarantineChannel: Channel<PriceChanged>;
declare function onControlCommand(handler: (cmd: { kind: string; operator: string; minutes?: number }) => void): void;
declare function consume(queue: string, handler: (m: Message<PriceChanged>) => Promise<void>): void;

const validatePrice: DetourStep<PriceChanged> = async (message) => {
  const { priceCents, currency } = message.body;
  if (!Number.isInteger(priceCents) || priceCents <= 0) {
    return { action: "divert", channel: quarantineChannel, reason: `non-positive price ${priceCents}` };
  }
  if (!/^[A-Z]{3}$/.test(currency)) {
    return { action: "divert", channel: quarantineChannel, reason: `bad currency ${currency}` };
  }
  return { action: "continue", message };
};

const logPrice: DetourStep<PriceChanged> = async (message) => {
  console.info(JSON.stringify({ event: "detour-pass", id: message.id, sku: message.body.sku, price: message.body.priceCents }));
  return { action: "continue", message };
};

const priceDetour = new DetourSwitch();
const router = new DetourRouter(catalogChannel, [validatePrice, logPrice], priceDetour);

onControlCommand((cmd) => {
  if (cmd.kind === "price-detour-on") priceDetour.turnOn(cmd.operator, (cmd.minutes ?? 60) * 60_000);
  if (cmd.kind === "price-detour-off") priceDetour.turnOff();
});

consume("prices.raw", (message) => router.route(message));
```

Two details matter in practice. The switch expires on its own, so a detour that someone forgot to turn off does not become a permanent, unowned validation layer. And every message that took the detour carries an `x-detour` header and the name of the operator who enabled it, so downstream logs make clear which messages were handled differently and why.

## When to use

- You need to investigate a production problem between two components without redeploying either.
- You want temporary validation or sanitization during a risky period, such as the first hours after a partner changes their message format.
- You run test scenarios that need extra steps, like injecting delays or recording messages, only while the test is active.
- The extra processing must be able to block or modify messages, which a [Wire Tap](../wire-tap/) cannot do.
- Operators already have a [Control Bus](../control-bus/) or a similar runtime switch mechanism.

## When to not use

- You only need to see the messages. A [Wire Tap](../wire-tap/) copies traffic to a side channel without touching the main path, which is safer and adds no latency.
- The path should depend on what is in the message, such as order type or region. That is a [Content-Based Router](../content-based-router/), driven by message data rather than an external switch.
- The extra steps should always run. Make them a permanent part of the pipeline instead of a switchable detour.
- Each message should carry its own list of steps. That is a [Routing Slip](../routing-slip/).
- Reordering matters and the detour path is much slower than the direct path. Switching on can let later messages overtake earlier ones; see the implementation notes.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Adds diagnostic or protective steps at runtime, without redeploying | The router is always in the path, even when off, adding a small hop |
| Can block, fix, or annotate messages, not only observe them | Messages on the detour can overtake or fall behind messages on the direct path |
| Neither the sender nor the receiver changes | A forgotten detour becomes undocumented, permanent processing |
| Keeps the cost of extra steps limited to when they are needed | Behavior differs depending on a runtime switch, which complicates reasoning and audits |
| Pairs naturally with a Control Bus for operations | Detour steps run in production and must be as reliable as the main path |

The central tension is between flexibility and predictability. A detour gives operators a powerful lever: change how production processes messages, live, without a release. That same lever means the system's behavior depends on state that is not in source control. Keep detours visible and short-lived: give them owners and expiry times, record every switch in an audit log, and annotate the messages that took the longer path. If a detour stays on for weeks, it is no longer a detour; promote its steps into the regular pipeline through code review.

## Implementation notes

- **Ordering across the switch.** When you turn the detour on, messages already on the direct path may arrive after messages that went through the detour, or the reverse when you turn it off. If order matters, drain the router before switching, or put a [Resequencer](../resequencer/) at the destination.
- **Switch state in a distributed router.** If several router instances consume the same channel, they must all see the switch change. Broadcast the command on a publish-subscribe control channel and accept a short window in which instances disagree.
- **Mark diverted messages.** Quarantined messages need the reason and enough context to be replayed once fixed.
- **Keep the off path trivial.** The off path should be a direct forward with no parsing, so the router adds negligible cost when not in use.
- **Use a feature flag service if you have one.** The switch does not have to arrive over messaging; a [Feature Toggle](../feature-toggle/) system can serve the same role, as long as it is fast to change and audited.
- **Test both paths.** Run the same messages through on and off in tests and compare the destination output.

## Known uses

- Apache Camel lists Detour under System Management in its catalog of supported enterprise integration patterns. In a Camel route you can build one from a Choice whose condition reads a runtime flag.
- Service meshes such as Istio route HTTP traffic through different paths based on runtime configuration rather than code changes, which is a request-response analog of the pattern.
- Hohpe and Woolf's book discusses Detour in its System Management chapter alongside Wire Tap and Control Bus.

## Related patterns

- [Control Bus](../control-bus/): the usual way to turn a detour on and off.
- [Wire Tap](../wire-tap/): copies messages for inspection without changing the path; use it when you only need to look.
- [Content-Based Router](../content-based-router/): chooses a path from message content; a Detour chooses from external state.
- [Message Router](../message-router/): the general pattern a Detour specializes.
- [Pipes and Filters](../pipes-and-filters/): the structure of the detour path.
- [Routing Slip](../routing-slip/): attaches the list of steps to each message instead of switching paths globally.
- [Message Filter](../message-filter/): a common step on the detour path, dropping or diverting unwanted messages.
- [Feature Toggle](../feature-toggle/): a general runtime switch, often a practical way to implement the detour's switch.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Chapter 11, "System Management", introduces Detour. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Detour", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Detour.html>
- Gregor Hohpe and Bobby Woolf, "Control Bus", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ControlBus.html>
- Gregor Hohpe and Bobby Woolf, "Introduction to System Management", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SystemManagementIntro.html>
- Apache Camel documentation, "Enterprise Integration Patterns". <https://camel.apache.org/components/latest/eips/enterprise-integration-patterns.html>
- Pete Hodgson, "Feature Toggles (aka Feature Flags)", martinfowler.com, 2017. <https://martinfowler.com/articles/feature-toggles.html>
