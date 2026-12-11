---
title: Graceful Degradation
slug: graceful-degradation
category: resilience
kind: pattern
summary: Design the system to keep its most important functions working, with reduced quality or features, when parts of it fail or when it runs short of capacity.
aliases:
  - Degraded Mode
  - Brownout
tags:
  - fault-tolerance
  - availability
  - overload
  - product-design
related:
  - fallback
  - load-shedding
  - circuit-breaker
  - feature-toggle
  - static-stability
  - progressive-enhancement
  - health-endpoint-monitoring
  - service-level-objective
---

# Graceful Degradation

## Summary

Graceful degradation means a system loses capabilities in a planned order instead of failing all at once. When a dependency breaks or load exceeds capacity, the system switches off or simplifies its less important features, so the core job (taking orders, playing video, sending messages) keeps working. It is a design decision made in advance, by engineers and product owners together, and not a reaction improvised during an incident.

## Also known as

Degraded mode, reduced functionality mode. When it is triggered by load rather than by failure, it is often called a brownout, after the [electrical term](https://en.wikipedia.org/wiki/Brownout_(electricity)) for a deliberate voltage reduction that avoids a full blackout.

## Intent

Preserve the essential service under partial failure or overload by ranking features by importance, defining what each looks like in a reduced form, and switching between levels of service deliberately and observably.

## Problem

A ticketing site sells seats for a popular concert. Sales open at 10:00, and traffic rises to twenty times its normal level within a minute. Every page does a lot: personalized event suggestions, a live seat map, recently viewed events, a search box with typo-tolerant ranking, and a related-merchandise panel. Each feature makes database queries and service calls.

At 10:01 the search cluster saturates, then the recommendations service, then the shared database. Every feature slows down together, because each one competes for the same resources. By 10:03 nobody can complete a purchase. The features that make money and the features that decorate the page failed as one unit, because the system had no notion that some of them matter more.

If the team had decided in advance that during a sale the site needs only event pages, the seat map, and checkout, they could have turned everything else off at 10:00 and served three times as many buyers with the same hardware.

## Context and forces

- **Features have different value.** Checkout is essential; recommendations are nice to have. The system should know the difference.
- **Failures are partial.** In a distributed system, some component is usually degraded. All-or-nothing behavior turns small faults into full outages.
- **Overload is a capacity failure.** Cutting the cost of each request can rescue a service as effectively as adding machines, and much faster.
- **Degraded modes are rarely used.** Rarely exercised code paths are prone to bugs, so a degradation plan that is never tested may not work.
- **Users notice.** A degraded experience should be honest and coherent, not a page with broken widgets and spinners that never stop.
- **Someone has to decide.** Turning features off has product, revenue, and legal implications; engineers alone should not invent the priority order during an incident.

## Solution

Treat degradation as a feature of the system with its own design.

1. **Classify features.** Rank every capability as critical, important, or optional, with product owners. For each one, define a degraded form: served from cache, simplified, made read-only, deferred, or hidden.
2. **Define service levels.** Group the degraded forms into a small number of named levels, for example `normal`, `reduced`, `essential`, and `emergency`. Each level lists which features are on, simplified, or off.
3. **Choose triggers.** Levels change automatically from signals (latency, error rate, queue depth, CPU, dependency health from circuit breakers) and manually through operator controls such as [feature toggles](../feature-toggle/) used as [kill switches](https://en.wikipedia.org/wiki/Kill_switch).
4. **Make features consult the level.** Each feature asks a central controller whether, and how, it should run.
5. **Recover carefully.** Step back up one level at a time, with hysteresis, so the system does not flap between levels.

The participants are:

- **Degradation controller**: holds the current level, evaluates signals, and applies operator overrides.
- **Signals**: health and load measurements that drive automatic changes.
- **Feature policies**: per-feature rules mapping each level to a behavior.
- **Fallbacks**: the per-call mechanisms that produce reduced results, described in [Fallback](../fallback/).
- **Operator controls**: a way to force a level during incidents or planned events.

Graceful degradation sits above several other patterns. A [Fallback](../fallback/) handles one failed call; graceful degradation decides, for the whole system, which features may be reduced and in what order. [Load Shedding](../load-shedding/) rejects whole requests when the service is overloaded; graceful degradation lowers the cost of each request so that fewer need to be rejected. [Progressive Enhancement](../progressive-enhancement/) is the user interface counterpart that starts from a basic experience and adds features when the browser supports them, where graceful degradation starts from the full experience and removes features when the system cannot afford them.

## Structure

```mermaid
stateDiagram-v2
    [*] --> Normal
    Normal --> Reduced: latency or errors above threshold
    Reduced --> Essential: still above threshold, or dependency down
    Essential --> Emergency: operator override
    Emergency --> Essential: operator releases
    Essential --> Reduced: healthy for 5 minutes
    Reduced --> Normal: healthy for 5 minutes
```

The controller moves down quickly when signals are bad and back up slowly when they recover. Features read the current level on each request. In `normal`, everything runs. In `reduced`, optional features are served from cache or hidden. In `essential`, only the core flow runs. In `emergency`, operators have frozen the system to its smallest safe footprint, such as read-only browsing plus checkout.

## Example

The controller below evaluates a few signals, moves down immediately when they cross thresholds, moves up one level at a time after a quiet period, and honors an operator override.

```typescript
export const LEVELS = ["normal", "reduced", "essential", "emergency"] as const;
export type ServiceLevel = (typeof LEVELS)[number];

export interface HealthSignals {
  p99LatencyMs: number;
  errorRate: number;         // 0..1 over the last minute
  cpuUtilization: number;    // 0..1
  openCircuits: ReadonlySet<string>;
}

export interface DegradationOptions {
  latencyBudgetMs: number;
  errorRateBudget: number;
  cpuBudget: number;
  criticalDependencies: readonly string[];
  recoveryQuietPeriodMs: number;
  onChange?: (from: ServiceLevel, to: ServiceLevel, reason: string) => void;
  now?: () => number;
}

export class DegradationController {
  private level: ServiceLevel = "normal";
  private override: ServiceLevel | undefined;
  private lastBadAt = 0;
  private lastStepUpAt = 0;
  private readonly now: () => number;

  constructor(private readonly options: DegradationOptions) {
    this.now = options.now ?? Date.now;
  }

  get current(): ServiceLevel {
    return this.override ?? this.level;
  }

  atLeast(level: ServiceLevel): boolean {
    return LEVELS.indexOf(this.current) >= LEVELS.indexOf(level);
  }

  setOverride(level: ServiceLevel | undefined, operator: string): void {
    const before = this.current;
    this.override = level;
    if (before !== this.current) this.options.onChange?.(before, this.current, `override by ${operator}`);
  }

  evaluate(signals: HealthSignals): void {
    const target = this.targetFor(signals);
    const now = this.now();
    const currentIndex = LEVELS.indexOf(this.level);
    const targetIndex = LEVELS.indexOf(target.level);

    if (targetIndex > currentIndex) {
      this.lastBadAt = now;
      this.move(target.level, target.reason); // degrade immediately
    } else if (targetIndex < currentIndex) {
      const quiet = now - Math.max(this.lastBadAt, this.lastStepUpAt);
      if (quiet >= this.options.recoveryQuietPeriodMs) {
        this.lastStepUpAt = now;
        this.move(LEVELS[currentIndex - 1], "recovered"); // recover one step at a time
      }
    } else if (targetIndex > 0) {
      this.lastBadAt = now;
    }
  }

  private targetFor(s: HealthSignals): { level: ServiceLevel; reason: string } {
    const o = this.options;
    if (o.criticalDependencies.some((d) => s.openCircuits.has(d))) {
      return { level: "essential", reason: "critical dependency unavailable" };
    }
    const overBudget = [
      s.p99LatencyMs > o.latencyBudgetMs,
      s.errorRate > o.errorRateBudget,
      s.cpuUtilization > o.cpuBudget,
    ].filter(Boolean).length;
    if (overBudget >= 2) return { level: "essential", reason: "multiple budgets exceeded" };
    if (overBudget === 1) return { level: "reduced", reason: "one budget exceeded" };
    return { level: "normal", reason: "healthy" };
  }

  private move(to: ServiceLevel, reason: string): void {
    if (to === this.level) return;
    const before = this.current;
    this.level = to;
    if (before !== this.current) this.options.onChange?.(before, this.current, reason);
  }
}
```

Features consult the controller. The event page below keeps the seat map and the buy button at every level, serves cached suggestions at `reduced`, and drops optional panels entirely at `essential`.

```typescript
const degradation = new DegradationController({
  latencyBudgetMs: 750,
  errorRateBudget: 0.02,
  cpuBudget: 0.85,
  criticalDependencies: ["inventory", "payments"],
  recoveryQuietPeriodMs: 5 * 60_000,
  onChange: (from, to, reason) => log.warn({ from, to, reason }, "service level changed"),
});

setInterval(async () => degradation.evaluate(await collectSignals()), 5_000);

interface EventPage {
  eventId: string;
  seatMap: SeatMap;
  suggestions: EventSummary[] | null;
  merchandise: Product[] | null;
  notice?: string;
}

async function renderEventPage(eventId: string, userId: string): Promise<EventPage> {
  const seatMap = await inventory.seatMap(eventId); // critical at every level

  let suggestions: EventSummary[] | null = null;
  if (!degradation.atLeast("reduced")) suggestions = await recommender.forUser(userId, eventId);
  else if (!degradation.atLeast("essential")) suggestions = await suggestionCache.popular(eventId);

  const merchandise = degradation.atLeast("reduced") ? null : await merch.forEvent(eventId);

  return {
    eventId,
    seatMap,
    suggestions,
    merchandise,
    notice: degradation.atLeast("essential")
      ? "We are experiencing very high demand. Some features are temporarily unavailable."
      : undefined,
  };
}

// During an incident or a planned on-sale, operators can force a level.
degradation.setOverride("essential", "on-call: concert on-sale 10:00");

interface SeatMap { sections: unknown[] }
interface EventSummary { id: string; title: string }
interface Product { sku: string; name: string }
declare const inventory: { seatMap(eventId: string): Promise<SeatMap> };
declare const recommender: { forUser(userId: string, eventId: string): Promise<EventSummary[]> };
declare const suggestionCache: { popular(eventId: string): Promise<EventSummary[]> };
declare const merch: { forEvent(eventId: string): Promise<Product[]> };
declare function collectSignals(): Promise<HealthSignals>;
declare const log: { warn(fields: object, message: string): void };
```

The degraded page is coherent: it shows a clear notice, the remaining features work fully, and nothing waits on a service the system has already decided to skip. Skipping the calls entirely, instead of making them and discarding the results, is what frees capacity for checkout.

## When to use

- Your product has features of clearly different importance that share infrastructure.
- Traffic spikes are predictable (sales, launches, broadcasts) or unpredictable but survivable with less work per request.
- Several dependencies are optional and can fail without making the core flow useless.
- You run user-facing services with availability targets, such as a [Service Level Objective](../service-level-objective/), that are measured on the core journey.
- Operators need a fast, safe lever during incidents that is less drastic than a full outage page.

## When to not use

- When every function is essential and a partial answer is wrong, as in a payment clearing system or a safety controller; there, fail clearly or fail over.
- When a reduced mode would violate legal, contractual, or safety obligations, such as skipping fraud checks or audit logging to save capacity.
- In small systems with one or two features, where a [Fallback](../fallback/) on the single optional dependency is enough and a level controller is overhead.
- When the team cannot test and rehearse the degraded modes. An untested degradation plan can fail worse than no plan.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Keeps the core business function available under failure and overload | Requires product decisions and ongoing agreement on priorities |
| Frees capacity far faster than scaling out | Degraded modes are code paths that need tests, drills, and maintenance |
| Gives operators a safe, rehearsed lever during incidents | Users see a lesser product, which can cost engagement or revenue |
| Makes feature priorities explicit and visible | Automatic triggers can flap or degrade unnecessarily if poorly tuned |
| Contains partial failures instead of amplifying them | Interactions between levels and features can be hard to reason about |

The central tension is between richness and resilience. Every feature you can switch off is a feature that must work in two modes, and every level you add is one more state to test. Keep the number of levels small, rank features with product owners before the incident rather than during it, and rehearse the transitions. A degradation plan that has been exercised in a [Game Day](../game-day/) is worth far more than an elaborate one that exists only in a design document.

## Implementation notes

- **Skip work, do not discard it.** The capacity benefit comes from not making the call. A feature that runs and then hides its result saves nothing.
- **Add hysteresis.** Degrade fast and recover slowly, one level at a time, with a quiet period between steps.
- **Expose the level.** Publish it as a metric, include it in [Health Endpoint Monitoring](../health-endpoint-monitoring/) details, and alert when it changes. Do not mark the instance unhealthy merely because it is degraded; that is the point of degrading.
- **Decide scope.** Levels can be per instance, per region, or global. Global levels need a shared configuration store and should still fall back to a safe local default when that store is unreachable, which is [Static Stability](../static-stability/) applied to the controller itself.
- **Prefer cached and static substitutes.** Degraded forms should depend on less infrastructure, not more.
- **Rehearse.** Force each level in staging and in production during low-traffic windows, and confirm the page is coherent and the savings are real.

## Known uses

- Google's SRE book describes serving degraded results, such as searching a smaller portion of an index or using cached data, as a response to overload.
- Netflix designs its services so that personalization and other non-essential features can fail without stopping playback, using fallbacks and circuit breakers.
- AWS's Well-Architected Framework recommends turning hard dependencies into soft dependencies through graceful degradation.
- Microsoft's Azure Well-Architected Framework lists graceful degradation among its self-preservation strategies for reliability.
- Many retail and ticketing sites run planned "lite" modes during peak sales events, turning off non-essential features through feature flags.

## Related patterns

- [Fallback](../fallback/): the per-call mechanism that produces reduced results for individual features.
- [Load Shedding](../load-shedding/): rejects whole requests when reducing their cost is not enough.
- [Circuit Breaker](../circuit-breaker/): detects failing dependencies and provides a signal for changing levels.
- [Feature Toggle](../feature-toggle/): the mechanism operators use to switch features off quickly.
- [Static Stability](../static-stability/): keeps working on existing state when control systems fail.
- [Progressive Enhancement](../progressive-enhancement/): the user interface counterpart that builds up from a basic experience.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): reports degraded state without taking the instance out of service.
- [Service Level Objective](../service-level-objective/): defines which journeys must stay available, which guides the priority order.

## References and further reading

- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 22, "Addressing Cascading Failures". <https://sre.google/sre-book/addressing-cascading-failures/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 21, "Handling Overload". <https://sre.google/sre-book/handling-overload/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, and Stephen Thorne (editors), *The Site Reliability Workbook*, O'Reilly, 2018, chapter 11, "Managing Load". <https://sre.google/workbook/managing-load/>
- AWS Well-Architected Framework, Reliability Pillar, "REL05-BP01 Implement graceful degradation to transform applicable hard dependencies into soft dependencies". <https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_mitigate_interaction_failure_graceful_degradation.html>
- Microsoft, "Architecture strategies for self-healing and self-preservation", Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/reliability/self-preservation>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Jacob Gabrielson, "Avoiding fallback in distributed systems", Amazon Builders' Library. <https://aws.amazon.com/builders-library/avoiding-fallback-in-distributed-systems/>
- Wikipedia, "Fault tolerance". <https://en.wikipedia.org/wiki/Fault_tolerance>
