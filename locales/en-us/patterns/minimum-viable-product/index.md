---
title: Minimum Viable Product
slug: minimum-viable-product
category: organizational
kind: pattern
summary: Build the smallest thing that lets real customers prove or disprove your riskiest assumption about a product, then decide whether to persevere or pivot.
aliases:
  - MVP
tags:
  - lean-startup
  - product-management
  - experimentation
  - validated-learning
related:
  - tracer-bullet
  - spike
  - a-b-testing
  - feature-toggle
  - dark-launch
  - gold-plating
  - you-arent-gonna-need-it
  - dogfooding
---

# Minimum Viable Product

## Summary

A minimum viable product (MVP) is the cheapest experiment that puts something in front of real customers and produces evidence about whether your product idea is worth pursuing. Eric Ries popularized it in *The Lean Startup* as the first turn of a build, measure, learn loop. The point is learning, not launching: an MVP succeeds when it tells you clearly whether to continue, change direction, or stop.

## Also known as

MVP. Specific forms have their own names: the concierge MVP (you deliver the service by hand), the Wizard of Oz MVP (customers see a product, people do the work behind the curtain), the smoke test or landing page MVP (you measure sign-ups for something that does not exist yet), and the single-feature MVP.

## Intent

Test the riskiest assumptions behind a product or feature with real customer behavior, as early and as cheaply as possible, so that you invest in building only what the evidence supports.

## Problem

An online grocery store believes customers want recurring deliveries: "send me this basket every Friday". The product manager sketches the full feature: a scheduling engine, flexible frequencies, pause and skip, substitutions when items are out of stock, payment retries, reminder emails, and a mobile screen to manage it all. Engineering estimates four months.

Four months is a big bet on an assumption nobody has tested. Maybe customers say they want recurring orders in surveys but never set one up. Maybe they set one up and cancel after two weeks because their needs change. Maybe the real demand is for "reorder my last basket in one tap", which takes a week to build. If the team builds the whole thing and adoption is poor, it has spent a third of a year learning something it could have learned in a fortnight, and it now owns a complex subsystem that must be maintained or ripped out.

The trap is that every one of those features is reasonable in isolation. Without a way to test demand first, the only safe-feeling move is to build everything customers might ask for.

## Context and forces

- **Most product ideas are wrong in some important way.** The question is how cheaply you find out which way.
- **Customers' stated preferences differ from their behavior.** Surveys and interviews help, but what people do when it costs them time or money is the stronger signal.
- **Building is the expensive way to learn.** Every feature carries design, implementation, support, and maintenance costs.
- **"Minimum" is uncomfortable.** Teams and executives worry that a rough offering damages the brand or invites competitors.
- **"Viable" is easy to forget.** Something too crude to deliver real value produces no meaningful signal.
- **Learning must be measurable.** Without a stated hypothesis and threshold, any result can be spun as success.

## Solution

Treat the product idea as a set of hypotheses, find the riskiest one, and build the smallest thing that produces real customer behavior bearing on it. Ries frames this as the build, measure, learn loop: you build an MVP, measure how customers respond, learn whether the hypothesis holds, and then either persevere or pivot (change one fundamental part of the strategy). His emphasis is on minimizing the total time through the loop, not on minimizing the product for its own sake.

The participants are:

- **Hypotheses**: explicit, falsifiable statements such as "at least 8% of weekly shoppers who see the offer will set up a recurring order within two weeks". Ries distinguishes the value hypothesis (does it deliver value?) from the growth hypothesis (how will it spread?).
- **The MVP**: the experiment itself. It can be software, a video, a landing page, or a manual service with a thin front end.
- **Actionable metrics**: per-cohort measurements of behavior that map directly to the hypothesis, as opposed to vanity metrics like total page views.
- **The decision**: persevere, pivot, or stop, made at a planned checkpoint against thresholds set before the experiment started.

A useful picture comes from Henrik Kniberg's drawing of a car built in increments. Building a wheel, then an axle, then a chassis yields nothing usable until the end. Building a skateboard, then a scooter, then a bicycle gives customers something that moves them from day one and teaches you what they value. Each step is a viable product; each is the minimum needed to learn the next thing.

### How it differs from its neighbors

An MVP tests a business hypothesis with customers. A [Spike](../spike/) tests a technical question with throwaway code and no customers. A [Tracer Bullet](../tracer-bullet/) tests whether a system's architecture hangs together, and its code is kept. The MVP may use either, or no code at all. [A/B Testing](../a-b-testing/) compares variants of something that exists, usually to optimize it; an MVP asks whether the thing should exist. [Feature Toggle](../feature-toggle/) and [Dark Launch](../dark-launch/) are delivery techniques that make MVPs cheap to expose to a slice of customers and cheap to withdraw.

## Structure

```mermaid
flowchart LR
    I[Product idea] --> H[Riskiest hypothesis with threshold]
    H --> B[Build smallest viable experiment]
    B --> M[Measure customer behavior by cohort]
    M --> L{Learn: threshold met?}
    L -- yes --> P[Persevere: invest in next riskiest assumption]
    L -- no, but signal --> V[Pivot: change one strategic element]
    L -- no signal --> S[Stop]
    P --> H
    V --> H
```

The loop starts from the idea but immediately narrows to one hypothesis with a numeric threshold, written down before building. The experiment runs with real customers, and measurement groups them into cohorts so that you compare like with like. At the checkpoint, the team compares results with the threshold it committed to and makes one of three decisions. Persevering does not mean "build everything now"; it means moving on to the next riskiest assumption.

## Example

The grocery team decides that the riskiest assumption is demand. It ships a Wizard of Oz MVP: a "Repeat this basket weekly" button on the order confirmation page, shown to 10% of customers through a feature toggle. Clicking it records the request and notifies the operations team, who place the following week's order by hand. No scheduling engine exists yet.

```typescript
// The experiment is defined before any code ships, including how it will be judged.
interface Hypothesis {
  id: string;
  statement: string;
  metric: "signup-rate" | "four-week-retention";
  threshold: number; // fraction, for example 0.08
  minimumSample: number;
}

export const recurringOrderHypotheses: readonly Hypothesis[] = [
  {
    id: "recurring-demand",
    statement: "At least 8% of exposed customers set up a weekly repeat within 14 days.",
    metric: "signup-rate",
    threshold: 0.08,
    minimumSample: 2_000,
  },
  {
    id: "recurring-retention",
    statement: "At least 60% of sign-ups still have an active repeat after four weeks.",
    metric: "four-week-retention",
    threshold: 0.6,
    minimumSample: 150,
  },
];

interface Toggles { isEnabled(flag: string, customerId: string): boolean }
interface Analytics { track(event: string, props: Record<string, string | number>): Promise<void> }
interface OpsInbox { createTask(title: string, details: Record<string, string>): Promise<string> }
interface RepeatRequests {
  save(r: { customerId: string; orderId: string; weekday: number; opsTaskId: string }): Promise<void>;
}

export class RecurringOrderExperiment {
  constructor(
    private readonly toggles: Toggles,
    private readonly analytics: Analytics,
    private readonly ops: OpsInbox,
    private readonly requests: RepeatRequests,
  ) {}

  shouldOffer(customerId: string): boolean {
    return this.toggles.isEnabled("mvp-recurring-orders", customerId);
  }

  async recordExposure(customerId: string, orderId: string): Promise<void> {
    await this.analytics.track("recurring_offer_shown", { customerId, orderId });
  }

  // The customer sees a confirmed weekly repeat; a person fulfills it.
  async requestRepeat(customerId: string, orderId: string, weekday: number): Promise<void> {
    const opsTaskId = await this.ops.createTask("Place weekly repeat order", {
      customerId,
      sourceOrderId: orderId,
      weekday: String(weekday),
    });
    await this.requests.save({ customerId, orderId, weekday, opsTaskId });
    await this.analytics.track("recurring_signup", { customerId, orderId, weekday });
  }
}
```

At the checkpoint, the evaluation is mechanical. The thresholds were fixed in advance, so the team cannot talk itself into a result.

```typescript
interface Observation { hypothesisId: string; sample: number; successes: number }

type Verdict =
  | { hypothesisId: string; outcome: "insufficient-data"; sample: number; needed: number }
  | { hypothesisId: string; outcome: "supported" | "refuted"; observed: number; threshold: number };

export function evaluate(hypotheses: readonly Hypothesis[], observations: Observation[]): Verdict[] {
  return hypotheses.map((h) => {
    const obs = observations.find((o) => o.hypothesisId === h.id);
    const sample = obs?.sample ?? 0;
    if (sample < h.minimumSample) {
      return { hypothesisId: h.id, outcome: "insufficient-data", sample, needed: h.minimumSample };
    }
    const observed = (obs?.successes ?? 0) / sample;
    return {
      hypothesisId: h.id,
      outcome: observed >= h.threshold ? "supported" : "refuted",
      observed: Math.round(observed * 1000) / 1000,
      threshold: h.threshold,
    };
  });
}

const verdicts = evaluate(recurringOrderHypotheses, [
  { hypothesisId: "recurring-demand", sample: 2_430, successes: 262 },
  { hypothesisId: "recurring-retention", sample: 262, successes: 121 },
]);
console.table(verdicts);
// recurring-demand: supported (0.108 >= 0.08)
// recurring-retention: refuted (0.462 < 0.6)
```

The result is more interesting than a yes or no. Demand is real, but more than half of sign-ups drop off within a month. Exit notes from the operations team show customers skipping weeks rather than canceling outright. The team's next experiment targets "skip this week" before anything else, and the four-month plan shrinks to the parts the evidence supports. A rough statistical check on the sample sizes is worth adding before trusting small differences; for close calls, use a proper significance test.

## When to use

- You are launching a new product or a major feature whose core value proposition has not been demonstrated with real customers.
- The full build is expensive, and the biggest risk is that nobody wants it, rather than that you cannot build it.
- You can reach a representative slice of real customers and measure their behavior.
- You can state a falsifiable hypothesis with a threshold and are willing to act on a negative result.
- The organization tolerates visible roughness in exchange for learning, or you can limit exposure with toggles.

## When to not use

- Demand is not in question: regulatory requirements, contractual obligations, or replacing an existing system feature for feature. Here the risk is delivery, so use [Tracer Bullet](../tracer-bullet/) and incremental delivery instead.
- The product is safety-critical (medical devices, avionics, payments correctness), where a "minimum" offering can harm people or break the law.
- The question is technical feasibility. Run a [Spike](../spike/).
- You have no way to measure the outcome, or no one will accept a "stop" decision. An MVP without a real decision is a soft launch with a fashionable name.
- The market punishes a weak first impression so severely that you will not get a second chance, for example some enterprise sales where a failed pilot closes the account.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Learns from real behavior before committing large budgets | A rough product can disappoint early adopters and harm the brand |
| Avoids building features nobody uses | Manual or faked back ends do not scale and must be replaced |
| Makes success criteria explicit and decisions honest | Small samples and novelty effects can mislead |
| Shortens the loop between idea and evidence | "MVP" is often misused as an excuse to ship low quality permanently |
| Lets the team pivot while change is still cheap | Competitors can see and copy an idea early |

The central tension is in the name: "minimum" and "viable" pull in opposite directions. Too minimal, and customers do not experience enough value for their behavior to mean anything; a flat result tells you about the crude experiment, not the idea. Too viable, and you have built the full product the hard way. Resolve it by asking what customers must experience for the riskiest hypothesis to be tested fairly, and cutting everything else. Then be honest afterward: an MVP that worked is a reason to build properly, not a foundation to keep patching.

## Implementation notes

- **Write the hypothesis and threshold first.** Put them in the ticket, the code, or an experiment registry before launch.
- **Prefer behavior over opinion.** Sign-ups, payments, retention, and repeat use beat survey answers.
- **Use cohorts.** Compare customers exposed at the same time under the same conditions; aggregate totals hide trends.
- **Limit exposure and plan the exit.** Use a [Feature Toggle](../feature-toggle/) or [Dark Launch](../dark-launch/) to cap the audience and remove the experiment cleanly.
- **Plan for success.** If the operations team fulfills orders by hand, decide in advance what sign-up volume forces you to stop the experiment or automate.
- **Do not polish.** Extra features beyond the hypothesis are [Gold Plating](../gold-plating/) and blur the signal.
- **Try it on yourself first.** [Dogfooding](../dogfooding/) catches embarrassing failures before customers do, but your colleagues are not your market.

## Known uses

- *The Lean Startup* describes Dropbox's early explainer video, which drew a large wave of beta sign-ups before the product was broadly available, and Zappos founder Nick Swinmurn photographing shoes in local stores to test whether people would buy shoes online.
- The same book describes Food on the Table, which served its first customers through a hand-run, concierge-style service before automating.

## Related patterns

- [Spike](../spike/): answers technical questions; an MVP answers market questions.
- [Tracer Bullet](../tracer-bullet/): a kept end-to-end path that tests technical fit; often the next step after an MVP validates demand.
- [A/B Testing](../a-b-testing/): compares variants once something exists; an MVP decides whether it should.
- [Feature Toggle](../feature-toggle/): limits who sees the experiment and makes withdrawal trivial.
- [Dark Launch](../dark-launch/): exercises the back end of a new feature without exposing it, useful before an MVP goes visible.
- [Gold Plating](../gold-plating/): the anti-pattern of adding unrequested polish, which inflates an MVP.
- [You Aren't Gonna Need It](../you-arent-gonna-need-it/): the code-level cousin of building only what evidence supports.
- [Dogfooding](../dogfooding/): an internal first audience for a rough product.

## References and further reading

- Eric Ries, *The Lean Startup: How Today's Entrepreneurs Use Continuous Innovation to Create Radically Successful Businesses*, Crown Business, 2011.
- Eric Ries, "Minimum Viable Product: a guide", Startup Lessons Learned, 2009. <http://www.startuplessonslearned.com/2009/08/minimum-viable-product-guide.html>
- Steve Blank, *The Four Steps to the Epiphany: Successful Strategies for Products that Win*, 2005. The customer development method that the Lean Startup builds on.
- Ash Maurya, *Running Lean: Iterate from Plan A to a Plan That Works*, 2nd edition, O'Reilly, 2012.
- Henrik Kniberg, "Making sense of MVP (Minimum Viable Product) and why I prefer Earliest Testable/Usable/Lovable", Crisp blog, 2016. <https://blog.crisp.se/2016/01/25/henrikkniberg/making-sense-of-mvp>
- Agile Alliance, "Minimum Viable Product (MVP)", Agile Glossary. <https://agilealliance.org/glossary/mvp/>
- Wikipedia, "Minimum viable product". <https://en.wikipedia.org/wiki/Minimum_viable_product>
- Wikipedia, "Lean startup". <https://en.wikipedia.org/wiki/Lean_startup>
