---
title: Complicated-Subsystem Team
slug: complicated-subsystem-team
category: organizational
kind: pattern
summary: A team that owns a part of the system requiring deep specialist knowledge, exposing it through a simple interface so stream-aligned teams can use it without mastering it.
aliases:
  - Specialist Component Team
tags:
  - organization
  - team-topology
  - specialization
  - ownership
related:
  - stream-aligned-team
  - platform-team
  - enabling-team
  - core-domain
  - bounded-context
  - anti-corruption-layer
  - inverse-conway-maneuver
---

# Complicated-Subsystem Team

## Summary

A complicated-subsystem team owns a component whose inner workings need rare, specialist expertise: a pricing optimization engine, a video codec, a fraud-detection model, a tax calculation engine, a real-time trading algorithm. It hides that complexity behind a clear interface. Stream-aligned teams use the subsystem as a service, which keeps the specialist knowledge out of their already full heads.

## Also known as

Specialist component team. The name comes from *Team Topologies* by Matthew Skelton and Manuel Pais. It is a deliberately narrow kind of component team: the narrowness is the point.

## Intent

Reduce the [cognitive load](https://en.wikipedia.org/wiki/Cognitive_load) on stream-aligned teams by isolating a genuinely complicated part of the system with a small group of specialists who can own it in depth, and by connecting it to the rest of the system through a stable, simple interface.

## Problem

A grocery delivery company has stream-aligned teams for ordering, dispatch, and driver experience. Dispatch needs routes: given today's orders, drivers, vans, and delivery windows, which van goes where, in what order? That is a vehicle routing problem with time windows, a hard optimization problem. Good solutions need operations research expertise, careful benchmarking, and constant tuning.

At first the dispatch team owns routing along with everything else: assigning drivers, notifying customers, handling failed deliveries. It hires one operations research specialist. The specialist builds a solver that works, but nobody else on the team understands it. The team's sprint planning is split between customer-facing features and solver research that moves on a different rhythm. When the specialist goes on vacation, a solver bug stops all route changes for a week. When the specialist leaves, the team freezes the solver, and route quality slowly degrades as the business grows.

The opposite move is also tempting: split every technical layer into its own component team. That recreates the handoff-heavy organization that stream-aligned teams were meant to replace. The problem is to isolate the hard thing without fragmenting everything else.

## Context and forces

- **Some knowledge is deep and rare.** Mathematics, signal processing, machine learning, regulatory calculation, and real-time systems take years to master.
- **Stream-aligned teams have limited cognitive load.** Adding a specialist domain to a team that already owns a business stream overloads it.
- **Specialists need peers.** A lone expert inside a feature team has nobody to review their work and is a single point of failure.
- **Specialist work has a different rhythm.** Research and benchmarking do not fit neatly into feature sprints.
- **Every extra team adds a boundary.** Each new team creates handoffs and interfaces, so specialist teams must be rare and justified.
- **Interfaces must stay simple.** A subsystem that requires deep knowledge to call has not reduced anyone's load.

## Solution

Create a small team of specialists who own the complicated part end to end, and make their main product a simple, stable interface.

- **Justify it with complexity, not with reuse.** The reason for the team is that the subsystem needs specialist knowledge. Shared, generic infrastructure belongs on the [Platform Team](../platform-team/). Merely reusable code does not justify a complicated-subsystem team.
- **Expose it as a service.** Stream-aligned teams consume the subsystem through an API or library, in the X-as-a-Service interaction mode. They do not need to know how the solver, model, or engine works.
- **Collaborate while the interface forms.** Early on, the specialist team and the main consuming team work closely (the collaboration mode) to discover the right inputs, outputs, and failure behavior. Then they switch to X-as-a-Service.
- **Keep the team small and focused.** One subsystem per team. If the team starts accumulating unrelated components, it is turning into a generic component team.
- **Own operations too.** The team runs its subsystem in production, with its own service level objectives.

The participants are:

- **Complicated-subsystem team**: specialists who own the subsystem.
- **Subsystem**: the complicated component, such as a solver, model, or engine.
- **Interface**: a small, documented, versioned contract that hides the complexity.
- **Consuming stream-aligned teams**: one or more teams that use the subsystem to deliver their streams.

## Structure

```mermaid
flowchart LR
    subgraph Dispatch[Dispatch stream-aligned team]
        DS[Dispatch service]
        FB[Fallback: nearest-neighbor heuristic]
    end
    subgraph Routing[Routing complicated-subsystem team]
        API[Route planning API v2]
        SOLVER[VRP solver, tuning, benchmarks]
    end
    DS -- X-as-a-Service --> API
    API --> SOLVER
    DS -. on timeout .-> FB
    DE[Driver experience team] -- X-as-a-Service --> API
```

The dispatch team calls a small API with orders, vans, and time windows, and receives routes. Behind the API, the routing team owns the solver, its tuning, and its benchmarks. The driver experience team uses the same API to re-plan a single route when a driver is delayed. If the solver is too slow, dispatch falls back to a simple heuristic it owns, so the subsystem is important but not a single point of failure.

## Example

The interface is where this pattern lives or dies. Here is the routing team's published contract and client. Notice what the interface does not expose: solver choice, search parameters, distance matrices. It accepts business concepts and returns business concepts.

```typescript
// @acme/route-planning: published by the routing team.
export interface Stop {
  orderId: string;
  location: { lat: number; lng: number };
  window: { from: string; to: string }; // ISO timestamps
  serviceMinutes: number;
}

export interface Vehicle {
  vehicleId: string;
  depot: { lat: number; lng: number };
  capacityCrates: number;
  shift: { from: string; to: string };
}

export interface PlanRequest {
  stops: Stop[];
  vehicles: Vehicle[];
  crates: Record<string, number>; // orderId -> crate count
  deadlineMs: number;             // how long the caller is willing to wait
}

export interface PlannedRoute {
  vehicleId: string;
  orderIds: string[]; // in visiting order
  etas: string[];
  totalKm: number;
}

export interface PlanResult {
  routes: PlannedRoute[];
  unassigned: string[];
  quality: "optimal" | "good" | "best-effort";
}

export class RoutePlanningClient {
  constructor(private readonly baseUrl: string) {}

  async plan(request: PlanRequest): Promise<PlanResult> {
    const response = await fetch(`${this.baseUrl}/v2/plans`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      // Leave the solver the time the caller asked for, plus network slack.
      signal: AbortSignal.timeout(request.deadlineMs + 500),
    });
    if (response.status === 422) {
      const { problems } = (await response.json()) as { problems: string[] };
      throw new RangeError(`Unplannable request: ${problems.join("; ")}`);
    }
    if (!response.ok) throw new Error(`Route planning failed: HTTP ${response.status}`);
    return (await response.json()) as PlanResult;
  }
}
```

The dispatch team uses it with no knowledge of vehicle routing algorithms. It owns its own fallback, because what to do when routing is unavailable is a dispatch decision, not a routing decision.

```typescript
// dispatch-service/planDay.ts: owned by the dispatch team.
import { RoutePlanningClient, type PlanRequest, type PlanResult, type Stop, type Vehicle } from "@acme/route-planning";

const routing = new RoutePlanningClient("https://route-planning.internal.example.com");

export async function planDay(stops: Stop[], vehicles: Vehicle[], crates: Record<string, number>): Promise<PlanResult> {
  const request: PlanRequest = { stops, vehicles, crates, deadlineMs: 20_000 };
  try {
    return await routing.plan(request);
  } catch (error) {
    if (error instanceof RangeError) throw error; // bad input: fix it, do not hide it
    console.warn("route planning unavailable, using nearest-neighbor fallback", error);
    return nearestNeighborFallback(stops, vehicles);
  }
}

function nearestNeighborFallback(stops: Stop[], vehicles: Vehicle[]): PlanResult {
  // Deliberately simple: round-robin stops sorted by window start. Good enough for a bad day.
  const sorted = [...stops].sort((a, b) => a.window.from.localeCompare(b.window.from));
  const routes = vehicles.map((v) => ({ vehicleId: v.vehicleId, orderIds: [] as string[], etas: [] as string[], totalKm: 0 }));
  if (routes.length === 0) return { routes: [], unassigned: stops.map((s) => s.orderId), quality: "best-effort" };
  sorted.forEach((stop, i) => {
    const route = routes[i % routes.length];
    route.orderIds.push(stop.orderId);
    route.etas.push(stop.window.from);
  });
  return { routes, unassigned: [], quality: "best-effort" };
}
```

This split lets each team focus. The routing team can swap its solver, add traffic data, or tune for fuel use without any change in dispatch, as long as the contract holds. The dispatch team can redesign how drivers are assigned without learning about metaheuristics. The `quality` field and the `deadlineMs` parameter are the only places where the solver's nature leaks through, and both are expressed in terms the consumer cares about.

## When to use

- A component needs expertise that most engineers do not have and cannot reasonably learn on the job, such as mathematical optimization, machine learning models, audio or video processing, cryptography, or complex regulatory calculation.
- Specialist work is overloading a stream-aligned team or slowing its stream.
- One or two specialists are isolated inside feature teams and have become single points of failure.
- The subsystem can be hidden behind an interface that is much simpler than its implementation.
- The subsystem changes on a different rhythm from the streams that use it, for example through research and benchmarking cycles.

## When to not use

- The component is merely shared or reusable, not complicated. Shared infrastructure belongs to a [Platform Team](../platform-team/); shared libraries can be owned by any team.
- You want a team per technical layer (a database team, a frontend team). That reintroduces handoffs and is the opposite of this pattern.
- The specialist knowledge can be taught to stream-aligned teams in weeks. An [Enabling Team](../enabling-team/) is cheaper and avoids a new boundary.
- The subsystem's interface cannot be made simple, so every consumer must still understand the internals. Rethink the boundary first.
- The complicated part is the company's [Core Domain](../core-domain/) and belongs to a single stream. Consider making it that stream-aligned team's responsibility and staffing the team with the specialists it needs.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Keeps specialist complexity out of stream-aligned teams | Adds a team boundary and an interface to maintain |
| Gives specialists peers, review, and a sustainable rhythm | Consumers depend on another team's roadmap for subsystem changes |
| Lets the subsystem evolve independently behind a stable contract | Can drift into a general-purpose component team that owns too much |
| Reduces key-person risk | Specialists may lose touch with how the subsystem is used |
| Clear ownership of quality, performance, and operations of the subsystem | Hard to staff; the expertise is rare by definition |

The central tension is between isolation and flow. Isolating complexity helps stream-aligned teams, but every new team boundary adds coordination. Use this team type sparingly, only where the knowledge is truly specialized, and keep the interface so simple that consuming it costs far less than understanding it would. When consumers must coordinate with the subsystem team for every change, the boundary is in the wrong place.

## Implementation notes

- **Design the contract in business terms.** Inputs and outputs should be things consumers already understand. Leak implementation details only when they matter to the consumer, and then name them in consumer terms.
- **Version the interface.** Specialist teams iterate fast internally; consumers need stability. Publish versioned APIs and deprecate deliberately.
- **Let consumers own their fallbacks.** The subsystem team cannot know what each stream should do when the subsystem is unavailable. Patterns such as [Anti-Corruption Layer](../anti-corruption-layer/) help consumers keep the subsystem's model out of their own [Bounded Context](../bounded-context/).
- **Keep specialists close to users.** Rotate specialists through consumer teams occasionally, or have them join planning, so the subsystem solves real problems.
- **Benchmark in public.** Publish quality metrics (route length, model precision, calculation accuracy) so consumers can see the subsystem improve and catch regressions.
- **Watch the count.** If your organization has many complicated-subsystem teams, some of them are probably component teams in disguise.

## Known uses

- *Team Topologies* (2019) defines the complicated-subsystem team as one of four fundamental team types, citing examples such as video processing codecs, mathematical models, real-time trade reconciliation, and face recognition engines.
- Martin Fowler's 2023 summary of *Team Topologies* describes these teams as handling components that need deep specialist knowledge.
- Machine learning model teams that publish prediction APIs (fraud scores, recommendations, demand forecasts) for product teams commonly follow this shape.

## Related patterns

- [Stream-Aligned Team](../stream-aligned-team/): the consumer of the subsystem, which this team exists to unburden.
- [Platform Team](../platform-team/): also provides services to stream-aligned teams, but for broad, generic capabilities rather than deep specialist ones.
- [Enabling Team](../enabling-team/): transfers learnable knowledge; a complicated-subsystem team keeps knowledge that is too deep to transfer.
- [Core Domain](../core-domain/): sometimes the complicated part is the core domain, which changes how you staff it.
- [Bounded Context](../bounded-context/): a subsystem usually forms its own bounded context with its own model.
- [Anti-Corruption Layer](../anti-corruption-layer/): protects consumers from the subsystem's internal model.
- [Inverse Conway Maneuver](../inverse-conway-maneuver/): the deliberate team design in which this team type is one option.

## References and further reading

- Matthew Skelton and Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- Team Topologies, "Key Concepts". <https://teamtopologies.com/key-concepts>
- Martin Fowler, "Team Topologies", martinfowler.com, 2023. <https://martinfowler.com/bliki/TeamTopologies.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003.
- Melvin E. Conway, "How Do Committees Invent?", *Datamation*, April 1968. <https://www.melconway.com/Home/Committees_Paper.html>
- David L. Parnas, "On the Criteria to Be Used in Decomposing Systems into Modules", *Communications of the ACM*, 1972. <https://doi.org/10.1145/361598.361623>
- Wikipedia, "Vehicle routing problem". <https://en.wikipedia.org/wiki/Vehicle_routing_problem>
