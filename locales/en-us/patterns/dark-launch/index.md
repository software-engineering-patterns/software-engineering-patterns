---
title: Dark Launch
slug: dark-launch
category: devops
kind: pattern
summary: Run new back-end behavior in production on real user requests without showing its results to anyone, so you can measure its load, performance, and correctness before the public launch.
aliases:
  - Dark Launching
  - Dark Release
tags:
  - deployment
  - release-engineering
  - capacity-planning
  - risk-reduction
related:
  - feature-toggle
  - traffic-mirroring
  - canary-release
  - blue-green-deployment
  - branch-by-abstraction
  - continuous-delivery
  - application-metrics
  - trunk-based-development
---

# Dark Launch

## Summary

A dark launch ships new functionality to production and invokes it from real user traffic, but hides its output: users get exactly the experience they had before, while the new code path runs behind the scenes. You learn how the feature behaves under real load, with real data, long before anyone can see it. When the numbers look right, you turn on the visible part.

## Also known as

Dark Launching, Dark Release. Some teams say "launching in shadow mode", which overlaps with [Traffic Mirroring](../traffic-mirroring/); the distinction is drawn below.

## Intent

Separate the operational risk of a new feature (load, latency, failures, data correctness) from the product risk of exposing it, and retire the operational risk first, with production traffic, while users are unaffected.

## Problem

An online retailer plans to add "customers also bought" recommendations to the checkout page. The recommendation engine is a new service that queries a large model and a product graph. In load tests it handled 2,000 requests per second comfortably. But nobody knows the real checkout traffic shape: bursts during promotions, the long tail of carts with 80 items, the share of carts from wholesale accounts with unusual catalogs. If the engine turns out to add 400 milliseconds to checkout, or to fall over at the Black Friday peak, the retailer finds out at the worst moment, in front of customers, with marketing having already announced the feature.

The team could run more synthetic [load tests](https://en.wikipedia.org/wiki/Load_testing), but synthetic traffic always misses something. They could release to a small share of users, but then those users see a half-tested feature. What they want is the real traffic without the real exposure.

## Context and forces

- **Real traffic is the best load test.** Its mix, its bursts, and its data cannot be faithfully synthesized.
- **Exposure creates commitments.** Once users see a feature, removing it is a product decision, not a technical one.
- **The new path costs resources.** Calling it in the background consumes capacity in the caller and in the new service, and that cost is exactly what you want to measure.
- **The user path must not slow down.** The dark call must not add latency or failures to the request that triggered it.
- **Side effects are dangerous.** If the new code writes data, sends emails, or charges cards, running it invisibly can cause very visible harm.
- **Marketing and engineering timelines differ.** The code is ready well before the launch date; the public announcement is a separate event.

## Solution

Deploy the new code to production and call it from the existing request path, but discard or quietly record its result instead of showing it. Control the call with a [Feature Toggle](../feature-toggle/), so you can ramp the fraction of requests that trigger the dark path from 1 percent to 100 percent, and turn it off instantly if it causes trouble. Measure everything about the dark path: latency, error rate, resource use in both caller and callee, and, where possible, whether its results are correct. When the numbers satisfy you, add the user-facing part. Martin Fowler's description suggests building that visible part last, behind a Keystone Interface: a final piece of UI that, once added, makes the already running functionality visible.

The participants are:

- **Existing request path**: serves the user as before and remains the source of truth for the response.
- **Dark path**: the new functionality, invoked with real inputs.
- **Toggle**: decides, per request, whether to invoke the dark path, and at what sampling rate.
- **Isolation wrapper**: runs the dark call asynchronously or with a strict time limit, catches all of its errors, and suppresses its side effects.
- **Telemetry**: records the dark path's behavior, and optionally compares its results with the existing path's.

How it differs from its neighbors:

- A **[Feature Toggle](../feature-toggle/)** is a mechanism; a dark launch is one use of it, with the toggle controlling invocation rather than visibility.
- **[Traffic Mirroring](../traffic-mirroring/)** copies requests at the network layer to a separate deployment and discards its responses. A dark launch happens inside the application, which chooses what to call and with which data, and it typically targets a new capability rather than a new version of an existing one.
- A **[Canary Release](../canary-release/)** exposes the new version's results to a slice of users. In a dark launch, no user sees the results at any traffic share.
- **[Blue-Green Deployment](../blue-green-deployment/)** concerns which build serves traffic. A dark launch runs inside whichever build is live.

## Structure

```mermaid
sequenceDiagram
    participant U as User
    participant C as Checkout service
    participant T as Toggle
    participant R as Recommendation service (dark)
    participant M as Metrics
    U->>C: POST /checkout
    C->>T: dark-launch "recommendations"?
    T-->>C: yes (sampled 10%)
    C-)R: getRecommendations(cart) in background
    C-->>U: checkout page (unchanged)
    R--)C: results or error
    C->>M: latency, errors, result size
```

The checkout service serves the user exactly as before. When the toggle samples the request, the service fires the dark call without waiting for it, returns the normal response, and records what happened to the dark call when it completes. The recommendation service sees real traffic; the user sees nothing new.

## Example

The helper below runs a dark call in the background, with a sampling rate, a hard timeout, and complete error isolation. It records latency and outcome, and it can optionally compare the dark result with a value from the live path.

```typescript
interface DarkLaunchToggles {
  sampleRate(feature: string): number; // 0..1, read from the toggle system on each call
}

interface DarkMetrics {
  timing(name: string, ms: number, tags: Record<string, string>): void;
  increment(name: string, tags: Record<string, string>): void;
}

interface DarkCallOptions<T> {
  feature: string;
  timeoutMs: number;
  call: (signal: AbortSignal) => Promise<T>;
  inspect?: (result: T) => Record<string, string>; // extra tags, never the raw result
}

export class DarkLauncher {
  constructor(
    private readonly toggles: DarkLaunchToggles,
    private readonly metrics: DarkMetrics,
    private readonly random: () => number = Math.random,
  ) {}

  /** Fire and forget. Never throws, never delays the caller. */
  run<T>(options: DarkCallOptions<T>): void {
    if (this.random() >= this.toggles.sampleRate(options.feature)) return;

    const started = performance.now();
    const signal = AbortSignal.timeout(options.timeoutMs);
    const tags = { feature: options.feature };

    void options
      .call(signal)
      .then((result) => {
        const extra = options.inspect?.(result) ?? {};
        this.metrics.increment("dark_launch.calls", { ...tags, ...extra, outcome: "ok" });
      })
      .catch((error: unknown) => {
        const outcome = signal.aborted ? "timeout" : "error";
        this.metrics.increment("dark_launch.calls", { ...tags, outcome });
        if (outcome === "error") console.warn(`dark launch ${options.feature} failed`, error);
      })
      .finally(() => {
        this.metrics.timing("dark_launch.latency_ms", performance.now() - started, tags);
      });
  }
}
```

Here it is in the checkout flow. The recommendation client is the new code; the checkout response does not depend on it in any way.

```typescript
interface Cart { id: string; customerId: string; lines: Array<{ sku: string; quantity: number }> }
interface Recommendation { sku: string; score: number }

interface RecommendationClient {
  forCart(cart: Cart, options: { signal: AbortSignal; dryRun: true }): Promise<Recommendation[]>;
}

declare const toggles: DarkLaunchToggles;
declare const metrics: DarkMetrics;
declare const recommendations: RecommendationClient;
declare function priceCart(cart: Cart): Promise<{ totalCents: number }>;
declare function renderCheckout(cart: Cart, totals: { totalCents: number }): string;

const dark = new DarkLauncher(toggles, metrics);

export async function checkoutPage(cart: Cart): Promise<string> {
  dark.run({
    feature: "checkout-recommendations",
    timeoutMs: 800,
    call: (signal) => recommendations.forCart(cart, { signal, dryRun: true }),
    inspect: (recs) => ({ empty: String(recs.length === 0) }),
  });

  const totals = await priceCart(cart);
  return renderCheckout(cart, totals); // unchanged: no recommendations shown yet
}
```

Three details matter. The `dryRun: true` flag tells the recommendation service not to write impression logs or update models from this traffic, because no user saw anything. The timeout caps how long background work can hold resources in the checkout process. And the dark call starts before the pricing work so that it runs concurrently with the real request, which is what you will do when the feature goes live; measuring it in that position tells you the true cost.

When you go live, you replace the fire-and-forget call with an awaited call (with its own [timeout](../timeout/) and fallback) and add the recommendations panel to the page. That last change is the keystone.

## When to use

- A new feature adds significant load or latency to an existing request path, and you need to know how much before users depend on it.
- A new back-end service must be proven at production scale before a public launch date.
- You are replacing an algorithm and want to compare the new results with the old ones on real inputs before switching.
- Real traffic patterns (bursts, data skew, long tails) are hard to reproduce in a test environment.
- Product and engineering want to decouple "the code is in production" from "the feature is announced".

## When to not use

- When the new path has side effects you cannot suppress, such as charging cards, sending messages, or writing to systems of record without a dry-run mode.
- When the caller cannot afford the extra load. A dark launch spends real capacity; on a saturated service it can cause the outage it was meant to prevent.
- When you need to learn how users react. Nobody sees a dark feature, so use [A/B Testing](../a-b-testing/) or a [Canary Release](../canary-release/) for that.
- When you want to test a whole new version of an existing service against identical inputs without touching application code. [Traffic Mirroring](../traffic-mirroring/) does that at the infrastructure layer.
- When the data involved cannot legally be sent to the new component yet, for example a new vendor that has not passed privacy review.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Validates load, latency, and errors with real traffic and real data | Consumes production capacity for work whose results are thrown away |
| Users see nothing, so a failure is invisible to them | Side effects must be carefully disabled or they leak into the real world |
| Ramp and kill switch through a toggle | Adds temporary code and toggles that must be removed later |
| Decouples deployment from the public launch | Measures system behavior only, not user behavior |
| Enables result comparison between old and new logic | Background work can still exhaust shared resources such as connection pools |

The central tension is between realism and safety. The more faithfully the dark path mirrors what the live feature will do, the more you learn, and the more chances it has to affect real users through shared resources or side effects. Push realism on reads and load, and refuse it on writes: run the real queries at real volume, but make every externally visible effect a no-op until launch.

## Implementation notes

- **Isolate resources.** Give the dark client its own connection pool or concurrency limit (see [Bulkhead](../bulkhead/)) so a slow new service cannot starve the live path.
- **Sample, then ramp.** Start at 1 percent, watch the caller's own latency as well as the dark path's, and increase in steps. The toggle is your kill switch.
- **Compare results when replacing logic.** For a new implementation of existing behavior, run both, return the old result, and log mismatches. GitHub's open source Scientist library is built around exactly this idea.
- **Keep dark results out of analytics.** Tag dark traffic so dashboards, billing, and machine-learning training data do not count it as real.
- **Plan the cleanup.** After launch, delete the dark wrapper and the toggle. Dark-launch toggles are short-lived release toggles in Pete Hodgson's classification, and stale ones become dead code.
- **Watch the caller.** The main risk of a dark launch is not the new service failing; it is the old service slowing down because of the extra work.

## Known uses

- Facebook engineers described dark launching Facebook Chat in 2008: the chat back end received real traffic from existing users' pages before the chat interface was visible.
- GitHub's Scientist library (Ruby, with ports to other languages) runs a candidate code path alongside the existing one in production and reports mismatches, a dark launch for refactorings.
- Feature management products such as LaunchDarkly and Unleash, and open standards like OpenFeature, provide the sampling toggles that dark launches rely on.

## Related patterns

- [Feature Toggle](../feature-toggle/): the mechanism that controls whether the dark path runs and at what rate.
- [Traffic Mirroring](../traffic-mirroring/): the infrastructure-level counterpart, copying whole requests to a separate deployment.
- [Canary Release](../canary-release/): the next step after a dark launch, when some users see the results.
- [Branch by Abstraction](../branch-by-abstraction/): introduces the seam where old and new implementations can run side by side.
- [Bulkhead](../bulkhead/): keeps the dark path's resource use from harming the live path.
- [Application Metrics](../application-metrics/): what you actually learn from a dark launch.
- [Trunk-Based Development](../trunk-based-development/): dark launching lets unfinished features merge and deploy continuously.
- [Continuous Delivery](../continuous-delivery/): the broader practice that separates deployment from release.

## References and further reading

- Martin Fowler, "DarkLaunching", martinfowler.com, 2020. <https://martinfowler.com/bliki/DarkLaunching.html>
- Pete Hodgson, "Feature Toggles (aka Feature Flags)", martinfowler.com, 2017. <https://martinfowler.com/articles/feature-toggles.html>
- Eugene Letuchy, "Facebook Chat", Facebook Engineering note, 2008.
- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Gene Kim, Jez Humble, Patrick Debois, John Willis, and Nicole Forsgren, *The DevOps Handbook*, 2nd edition, IT Revolution, 2021. Discusses dark launches as a low-risk release technique. <https://itrevolution.com/product/the-devops-handbook-second-edition/>
- GitHub, Scientist: "A Ruby library for carefully refactoring critical paths". <https://github.com/github/scientist>
- Wikipedia, "Feature toggle". <https://en.wikipedia.org/wiki/Feature_toggle>
