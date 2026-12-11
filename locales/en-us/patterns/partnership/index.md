---
title: Partnership
slug: partnership
category: domain-driven-design
kind: pattern
summary: When two teams' bounded contexts succeed or fail together, have them plan, integrate, and release jointly as partners instead of one dictating to the other.
aliases: []
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - team-organization
related:
  - shared-kernel
  - customer-supplier
  - context-map
  - bounded-context
  - separate-ways
  - continuous-integration
  - conways-law
  - feature-toggle
---

# Partnership

## Summary

Partnership is a relationship between two teams whose [Bounded Contexts](../bounded-context/) depend on each other so closely that one cannot succeed while the other fails. Instead of an upstream dictating terms to a downstream, the two teams coordinate their planning, jointly manage the integration, and schedule their releases together. Evans added it to the context-mapping vocabulary in the 2015 *Domain-Driven Design Reference*.

## Intent

Make a mutual dependency between two teams explicit and manageable by establishing joint planning, a jointly owned integration, and coordinated delivery, so neither team's changes break the other and both reach their shared goal.

## Problem

A food-delivery company is launching scheduled deliveries: customers order today for delivery at 7 p.m. tomorrow. The ordering team owns the order lifecycle and the customer experience. The dispatch team owns courier assignment and routing. Neither can ship the feature alone. Ordering needs dispatch to accept a future time slot and confirm capacity. Dispatch needs ordering to send scheduled orders with a delivery window and to handle cancellations before the slot starts.

At first, the teams treat this like any upstream-downstream integration. Ordering asks dispatch for an API; dispatch puts it on its backlog for next quarter. Ordering builds against a guessed interface. Dispatch ships something different. Each team's sprint review shows green, and the end-to-end flow does not work. The marketing launch date slips twice. Both teams blame each other, because each sees the other as the dependency.

The real issue is structural. These two contexts have a mutual dependency on a shared outcome. Neither is upstream. A relationship designed for one-directional dependence cannot manage it.

## Context and forces

- **Mutual dependency.** Each team needs things from the other. Neither can be treated as a fixed supplier.
- **Shared goal.** The business outcome (the scheduled-delivery feature) only exists when both sides work together.
- **Separate models still matter.** Ordering and dispatch have legitimately different models of an "order"; merging them into one context would lose that clarity.
- **Coordination costs time.** Joint planning, shared ceremonies, and synchronized releases slow each team's independent flow.
- **Trust and proximity vary.** Partnership works when teams can talk easily and want to cooperate. It fails across organizational, political, or geographical distance.
- **Relationships change.** A partnership that fits a launch may be unnecessary once the feature stabilizes.

## Solution

When a failure in either of two contexts would mean the shared goal fails for both, make the teams that own them partners. In practice:

- **Joint planning.** The teams plan the features that cross their boundary together and align their milestones.
- **Joint management of the integration.** The interface between the contexts belongs to both teams. Either may propose changes; neither changes it unilaterally.
- **Shared integration tests.** A test suite that exercises the end-to-end interaction runs in both teams' pipelines, so any change that breaks the partner fails before merging.
- **Coordinated releases.** Changes that affect the interface ship together, often behind a [Feature Toggle](../feature-toggle/) both teams control.
- **Direct communication.** Developers talk to each other, not through a ticket queue.

The participants are:

- **Two bounded contexts**, each with its own model and code.
- **Two teams**, each owning one context, with a standing agreement to cooperate.
- **The integration contract**, jointly owned and evolved.
- **A joint test suite and release plan**, the practical machinery that keeps the partnership honest.

Partnership is easy to confuse with two neighbors on the [Context Map](../context-map/). A [Shared Kernel](../shared-kernel/) means the teams share actual code or schema, a subset of the model that both use. Partnership shares no model; it shares responsibility and a schedule. A [Customer-Supplier](../customer-supplier/) relationship is one-directional: the downstream customer's needs shape the upstream supplier's plans, but the supplier does not depend on the customer. Partnership is two-directional.

## Structure

```mermaid
flowchart LR
    subgraph Ordering["Ordering team / context"]
        OModel["Order, DeliveryWindow"]
    end
    subgraph Dispatch["Dispatch team / context"]
        DModel["Job, Slot, Courier"]
    end
    OModel -- "reserve slot, cancel" --> DModel
    DModel -- "slot confirmed, slot lost" --> OModel
    Contract[["Jointly owned contract<br/>+ shared integration tests<br/>+ release toggle"]]
    Ordering -.- Contract
    Dispatch -.- Contract
```

Both contexts send to and receive from each other, which is what makes the dependency mutual. The contract box is not a shared runtime component. It represents an agreement: the message and API definitions, a test suite that both pipelines run, and a release toggle the teams flip together.

## Example

The dispatch team exposes a slot-reservation API, and the ordering team consumes it. The dispatch team in turn depends on ordering for cancellation events. The interesting part is not the API but the jointly maintained integration test that both repositories run, and the release toggle that guards the feature.

```typescript
// Dispatch context: its own model of slots and capacity.
export interface SlotReservation {
  reservationId: string;
  orderRef: string;
  windowStart: Date;
  windowEnd: Date;
  status: "held" | "confirmed" | "released";
}

export class NoCapacityError extends Error {}

export class SlotService {
  private readonly reservations = new Map<string, SlotReservation>();
  constructor(private readonly capacityPerWindow: number) {}

  reserve(orderRef: string, windowStart: Date, windowEnd: Date): SlotReservation {
    const taken = [...this.reservations.values()].filter(
      (r) => r.status !== "released" && r.windowStart.getTime() === windowStart.getTime(),
    ).length;
    if (taken >= this.capacityPerWindow) throw new NoCapacityError(`No couriers free at ${windowStart.toISOString()}`);
    const reservation: SlotReservation = {
      reservationId: crypto.randomUUID(), orderRef, windowStart, windowEnd, status: "held",
    };
    this.reservations.set(reservation.reservationId, reservation);
    return reservation;
  }

  confirm(reservationId: string): void {
    this.mustFind(reservationId).status = "confirmed";
  }

  // Called when ordering publishes an OrderCanceled event: dispatch depends on ordering here.
  releaseForOrder(orderRef: string): void {
    for (const r of this.reservations.values()) if (r.orderRef === orderRef) r.status = "released";
  }

  private mustFind(id: string): SlotReservation {
    const r = this.reservations.get(id);
    if (!r) throw new Error(`Unknown reservation ${id}`);
    return r;
  }
}
```

```typescript
// Ordering context: its own model of scheduled orders.
export interface DispatchPort {
  reserve(orderRef: string, windowStart: Date, windowEnd: Date): { reservationId: string };
  confirm(reservationId: string): void;
  releaseForOrder(orderRef: string): void;
}

export interface Flags { isEnabled(flag: "scheduled-delivery"): boolean }

export type ScheduledOrder = {
  orderId: string;
  window: { start: Date; end: Date };
  reservationId: string;
  state: "placed" | "canceled";
};

export class SchedulingService {
  constructor(private readonly dispatch: DispatchPort, private readonly flags: Flags) {}

  place(orderId: string, start: Date): ScheduledOrder {
    if (!this.flags.isEnabled("scheduled-delivery")) throw new Error("Scheduled delivery is not available yet");
    const end = new Date(start.getTime() + 30 * 60_000);
    const { reservationId } = this.dispatch.reserve(orderId, start, end);
    this.dispatch.confirm(reservationId);
    return { orderId, window: { start, end }, reservationId, state: "placed" };
  }

  cancel(order: ScheduledOrder): ScheduledOrder {
    this.dispatch.releaseForOrder(order.orderId); // in production, an OrderCanceled event
    return { ...order, state: "canceled" };
  }
}
```

The partnership lives in this test file. It sits in a small repository both teams own (the `@acme/dispatch` and `@acme/ordering` packages are the two teams' builds), and each team's CI pipeline runs it against its latest build, so a change on either side that breaks the other fails before merge. The example uses Node.js's built-in test runner.

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { SlotService, NoCapacityError } from "@acme/dispatch";
import { SchedulingService, type Flags } from "@acme/ordering";

const enabled: Flags = { isEnabled: () => true };
const sevenPm = new Date("2026-12-12T19:00:00Z");

test("a canceled scheduled order frees its courier slot for another customer", () => {
  const dispatch = new SlotService(1);
  const ordering = new SchedulingService(dispatch, enabled);

  const first = ordering.place("ord-1", sevenPm);
  assert.throws(() => ordering.place("ord-2", sevenPm), NoCapacityError);

  ordering.cancel(first);
  const second = ordering.place("ord-2", sevenPm);
  assert.equal(second.state, "placed");
});

test("the feature stays off until both teams flip the shared toggle", () => {
  const ordering = new SchedulingService(new SlotService(5), { isEnabled: () => false });
  assert.throws(() => ordering.place("ord-3", sevenPm), /not available yet/);
});
```

Neither team could have written the first test alone. It encodes the shared outcome, "capacity is not lost when customers cancel", that only exists across both contexts. When the dispatch team later changes `releaseForOrder` to require a reason code, this test fails in their pipeline, and the change goes into joint planning instead of production.

## When to use

- Two contexts have a genuine mutual dependency: each needs the other to deliver a shared business outcome.
- The teams can communicate easily and have a cooperative working culture, ideally in the same organization and similar time zones.
- A significant feature crosses both contexts and both must evolve their models to support it.
- Neither team has natural authority over the other, so an upstream-downstream relationship would be artificial.
- The coupling is real but the models are distinct enough that merging the contexts, or sharing a [Shared Kernel](../shared-kernel/), would be wrong.

## When to not use

- The dependency runs one way. Use [Customer-Supplier](../customer-supplier/), or [Conformist](../conformist/) if the upstream will not cooperate.
- The teams are far apart in organization, incentives, or geography, so joint planning would be slow and frustrating.
- The integration's value is small. [Separate Ways](../separate-ways/) may be the better answer.
- The two contexts are so entangled that they really are one model. Merge them into one bounded context and one team.
- You have many teams that all depend on each other. Pairwise partnerships among many teams produce a coordination web that stalls everyone; rethink boundaries or introduce an [Open Host Service](../open-host-service/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Shared outcomes get delivered without one team blocking the other | Ongoing coordination overhead: joint planning, meetings, synchronized releases |
| Integration problems surface early through shared tests | Each team loses some autonomy over its schedule |
| Each context keeps its own model and code | Depends on goodwill; breaks down if trust erodes or priorities diverge |
| Clear, explicit acknowledgment of mutual dependency | Tends to lock teams together longer than necessary |
| Encourages direct developer-to-developer communication | Does not scale to many teams |

The central tension is collaboration versus autonomy. A partnership trades each team's independent flow for the ability to deliver something neither could build alone. That trade is excellent during a period of joint discovery and a bad deal as a permanent arrangement. Team Topologies makes a similar point about its "collaboration" interaction mode: it is powerful for innovation and expensive to sustain. Treat a partnership as something with a lifespan, and plan to move toward a looser relationship once the shared feature stabilizes.

## Implementation notes

- **Write the partnership on the context map** with both teams named, the shared goal, and an expected review date.
- **Automate the shared tests.** Joint integration or contract tests, run in both pipelines, are what turn good intentions into enforcement. [Continuous Integration](../continuous-integration/) across the two codebases is the technical heart of the pattern.
- **Coordinate releases with toggles.** A [Feature Toggle](../feature-toggle/) lets both teams deploy independently while releasing together.
- **Hold short joint planning sessions.** A recurring cross-team planning slot is usually enough; daily joint standups are rarely needed.
- **Keep models separate.** Resist the temptation to share domain classes "to save time". That turns the partnership into a Shared Kernel without anyone deciding so.
- **Mind [Conway's Law](../conways-law/).** If the two teams constantly need each other, the bounded context boundary may be in the wrong place. Consider whether a reorganization, or an [Inverse Conway Maneuver](../inverse-conway-maneuver/), would remove the need for the partnership.
- **Plan the exit.** When the feature stabilizes, downgrade to Customer-Supplier or an Open Host Service so each team regains its independence.

## Known uses

- Evans's *Domain-Driven Design Reference* (2015) lists Partnership among the context-mapping patterns, alongside the relationships from his 2003 book.
- Vlad Khononov's *Learning Domain-Driven Design* presents Partnership as one of the cooperation patterns for integrating bounded contexts, next to Shared Kernel.
- The DDD Crew's context-mapping cheat sheet includes Partnership as a team relationship type for drawing context maps.

## Related patterns

- [Shared Kernel](../shared-kernel/): the other close-cooperation relationship; teams share part of the model itself, rather than only responsibility and schedule.
- [Customer-Supplier](../customer-supplier/): a one-directional dependency where the downstream's needs shape the upstream's plan; often what a partnership becomes once things settle.
- [Separate Ways](../separate-ways/): the opposite choice, no integration and no coordination.
- [Context Map](../context-map/): where the partnership is recorded and reviewed.
- [Bounded Context](../bounded-context/): partnerships connect two contexts that stay distinct.
- [Continuous Integration](../continuous-integration/): the practice that keeps both sides integrated continuously.
- [Feature Toggle](../feature-toggle/): decouples deployment from coordinated release.
- [Conway's Law](../conways-law/): explains why persistent partnerships may signal misplaced boundaries.

## References and further reading

- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, chapter 14, "Maintaining Model Integrity". <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 3, "Context Maps". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly Media, 2021, chapter 4, "Integrating Bounded Contexts". <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Matthew Skelton and Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- DDD Crew, "Context Mapping" reference and cheat sheet. <https://github.com/ddd-crew/context-mapping>
- Martin Fowler, "Continuous Integration", martinfowler.com. <https://martinfowler.com/articles/continuousIntegration.html>
- Wikipedia, "Conway's law". <https://en.wikipedia.org/wiki/Conway%27s_law>
