---
title: A/B Testing
slug: a-b-testing
category: devops
kind: pattern
summary: Randomly assign users to the current experience or a variant, measure a pre-chosen metric for each group, and use statistics to decide whether the variant actually caused an improvement.
aliases:
  - Online Controlled Experiment
  - Split Testing
  - Bucket Testing
tags:
  - experimentation
  - product-analytics
  - statistics
  - release-engineering
related:
  - feature-toggle
  - canary-release
  - dark-launch
  - application-metrics
  - continuous-delivery
  - service-level-objective
  - blue-green-deployment
---

# A/B Testing

## Summary

An A/B test, or online controlled experiment, splits users at random into a control group that keeps the current experience and one or more treatment groups that get a change. Everything else stays the same, so a difference in the metric you chose in advance can be attributed to the change, once statistics tells you it is larger than chance. It turns product arguments ("users will love the new checkout") into measurements.

## Also known as

Online Controlled Experiment (the term preferred by Kohavi, Tang, and Xu), Split Testing, Bucket Testing. A test with several treatments is an A/B/n test; one that varies several factors at once is a [multivariate test](https://en.wikipedia.org/wiki/Multivariate_testing_in_marketing).

## Intent

Establish whether a change causes a better outcome for users or the business, by applying the logic of a [randomized controlled trial](https://en.wikipedia.org/wiki/Randomized_controlled_trial) to live software, and make shipping decisions on that evidence.

## Problem

An online travel agency redesigns its hotel booking page: larger photos, a sticky "Reserve" button, and fewer upsell boxes. The designers are confident. The week after launch, bookings rise 3 percent, and the team celebrates. Then someone points out that the week after launch was also the start of school holidays, a competitor had an outage on Wednesday, and marketing doubled its search ad budget. Was the redesign responsible for the 3 percent? Did it help at all? Perhaps bookings would have risen 6 percent without it.

Before-and-after comparisons cannot answer these questions, because everything else changes over time too. Intuition is no better: published experience from large experimentation programs at Microsoft, Google, and others is that most ideas do not improve the metrics they were designed to improve, and some make them worse. Without a controlled comparison, teams ship those ideas and credit them with whatever the calendar brought.

## Context and forces

- **Correlation is not causation.** Seasonality, marketing, outages, and news all move metrics; only randomization separates the effect of your change.
- **Effects are small.** Real improvements are often a fraction of a percent, so detecting them needs many users and careful statistics.
- **Time costs money.** Every day an experiment runs, half the users may be getting the worse experience, and the team waits for an answer.
- **Many metrics tempt you.** Look at fifty metrics and a few will look significant by chance (the [multiple comparisons problem](https://en.wikipedia.org/wiki/Multiple_comparisons_problem)).
- **Users must have a consistent experience.** A user who sees the old checkout on one visit and the new one on the next is confused, and their data is contaminated.
- **Short-term and long-term effects differ.** A change can win on clicks this week and lose on retention this quarter; novelty wears off.

## Solution

Build an experimentation capability with four parts, and run every significant product change through it.

1. **Assignment.** Deterministically map each user to a variant by hashing a stable identifier with an experiment-specific salt, so assignment is random across users, stable for each user, and independent across experiments.
2. **Exposure.** Serve the variant through a [Feature Toggle](../feature-toggle/) (an "experiment toggle" in Pete Hodgson's terms) and log an exposure event at the moment the user actually encounters the difference, not merely when they are assigned.
3. **Measurement.** Join exposures with outcome events and compute, per variant, the Overall Evaluation Criterion (OEC): the metric, chosen before the experiment starts, that defines success. Add guardrail metrics (latency, errors, revenue, unsubscribes) that must not get worse.
4. **Analysis.** Run a [statistical hypothesis test](https://en.wikipedia.org/wiki/Statistical_hypothesis_test) comparing treatment with control, after first checking that the split itself is healthy, then decide: ship, iterate, or abandon.

The participants are the **experiment definition** (variants, traffic allocation, OEC, guardrails, sample size), the **assignment service**, the **variant implementation**, the **event pipeline**, and the **analysis engine**.

How it differs from its neighbors:

- A **[Canary Release](../canary-release/)** also splits traffic, but asks an operational question ("is the new build as healthy as the old?"), runs for minutes to hours, and compares technical metrics with loose thresholds. An A/B test asks a product question, runs for days or weeks, and needs a properly powered test.
- A **[Feature Toggle](../feature-toggle/)** is the mechanism for serving variants. Toggling a feature on for 50 percent of users is not an experiment until you add random, stable assignment, exposure logging, and a pre-registered analysis.
- A **[Dark Launch](../dark-launch/)** hides results from users entirely, so it can measure system behavior but never user behavior.
- A **[multi-armed bandit](https://en.wikipedia.org/wiki/Multi-armed_bandit)** shifts traffic toward the winning variant while the test runs. That reduces the cost of exploring but makes clean inference harder; it suits short-lived choices like headlines more than product decisions.

## Structure

```mermaid
flowchart LR
    User[User] --> Assign[Assignment: hash of user ID and salt]
    Assign -- control --> A[Current experience]
    Assign -- treatment --> B[Variant]
    A --> Exposure[Exposure events]
    B --> Exposure
    A --> Outcomes[Outcome events]
    B --> Outcomes
    Exposure --> Analysis[Analysis: SRM check, OEC, guardrails]
    Outcomes --> Analysis
    Analysis --> Decision{Ship, iterate, or abandon}
```

A user arrives and is hashed into a bucket, which maps to control or treatment. The application renders the corresponding experience and logs an exposure. Outcome events (bookings, clicks, revenue) flow into the same pipeline. The analysis joins the two, verifies that the groups have the expected sizes, computes the OEC and guardrails for each group, and reports effect sizes with confidence intervals and p-values.

## Example

Assignment uses the [FNV-1a hash](https://en.wikipedia.org/wiki/Fowler%E2%80%93Noll%E2%80%93Vo_hash_function) of the user ID and experiment salt to place each user in one of 10,000 buckets. Using buckets rather than a direct split lets you run an experiment on 20 percent of traffic and later widen it without reshuffling anyone already assigned.

```typescript
export interface Experiment {
  key: string;                 // also the salt, so experiments are independent
  trafficPercent: number;      // share of all users in the experiment at all
  variants: Array<{ name: string; weight: number }>; // weights sum to 100
}

const BUCKETS = 10_000;

function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function assign(experiment: Experiment, userId: string): string | null {
  const bucket = fnv1a(`${experiment.key}:${userId}`) % BUCKETS;
  const inExperiment = bucket < (experiment.trafficPercent / 100) * BUCKETS;
  if (!inExperiment) return null; // user sees the default and is not analyzed

  // Re-hash for the variant split so traffic changes do not move users between variants.
  const point = (fnv1a(`${experiment.key}:variant:${userId}`) % BUCKETS) / BUCKETS * 100;
  let cumulative = 0;
  for (const variant of experiment.variants) {
    cumulative += variant.weight;
    if (point < cumulative) return variant.name;
  }
  return experiment.variants[experiment.variants.length - 1].name;
}
```

In the booking page, the variant is chosen and the exposure logged only when the page that differs is actually rendered.

```typescript
declare function track(event: string, props: Record<string, string | number>): void;
declare function renderClassicHotelPage(hotelId: string): string;
declare function renderRedesignedHotelPage(hotelId: string): string;

const hotelPageRedesign: Experiment = {
  key: "hotel-page-redesign-2026-11",
  trafficPercent: 100,
  variants: [
    { name: "control", weight: 50 },
    { name: "treatment", weight: 50 },
  ],
};

export function renderHotelPage(userId: string, hotelId: string): string {
  const variant = assign(hotelPageRedesign, userId) ?? "control";
  track("experiment_exposure", { experiment: hotelPageRedesign.key, variant, userId });
  return variant === "treatment" ? renderRedesignedHotelPage(hotelId) : renderClassicHotelPage(hotelId);
}
```

The analysis first checks for a [sample ratio mismatch](https://en.wikipedia.org/wiki/Sample_ratio_mismatch) (SRM): if a 50/50 split produced 50,000 and 48,500 users, something is broken (a redirect losing users, a bot filter, a crash in one variant) and no other result can be trusted. Then it runs a [two-proportion z-test](https://en.wikipedia.org/wiki/Two-proportion_Z-test) on the conversion rate.

```typescript
interface GroupResult { users: number; conversions: number }

// Standard normal CDF via the Abramowitz and Stegun approximation of erf (error below 1.5e-7).
function normalCdf(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-x * x);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

function twoSidedP(z: number): number {
  return 2 * (1 - normalCdf(Math.abs(z)));
}

export function sampleRatioMismatchP(control: number, treatment: number, expectedShare = 0.5): number {
  const total = control + treatment;
  const expectedControl = total * expectedShare;
  const expectedTreatment = total - expectedControl;
  const chiSquare =
    (control - expectedControl) ** 2 / expectedControl + (treatment - expectedTreatment) ** 2 / expectedTreatment;
  return twoSidedP(Math.sqrt(chiSquare)); // chi-square with 1 degree of freedom
}

export interface Analysis {
  srmP: number;
  controlRate: number;
  treatmentRate: number;
  relativeLift: number;
  pValue: number;
  ci95: [number, number]; // absolute difference in rates
  verdict: "invalid: sample ratio mismatch" | "significant" | "not significant";
}

export function analyzeConversion(control: GroupResult, treatment: GroupResult, alpha = 0.05): Analysis {
  const srmP = sampleRatioMismatchP(control.users, treatment.users);
  const p1 = control.conversions / control.users;
  const p2 = treatment.conversions / treatment.users;
  const pooled = (control.conversions + treatment.conversions) / (control.users + treatment.users);
  const sePooled = Math.sqrt(pooled * (1 - pooled) * (1 / control.users + 1 / treatment.users));
  const z = (p2 - p1) / sePooled;
  const se = Math.sqrt((p1 * (1 - p1)) / control.users + (p2 * (1 - p2)) / treatment.users);
  const diff = p2 - p1;

  return {
    srmP,
    controlRate: p1,
    treatmentRate: p2,
    relativeLift: diff / p1,
    pValue: twoSidedP(z),
    ci95: [diff - 1.96 * se, diff + 1.96 * se],
    verdict: srmP < 0.001 ? "invalid: sample ratio mismatch" : twoSidedP(z) < alpha ? "significant" : "not significant",
  };
}

// Usage after the planned two weeks, never earlier
const result = analyzeConversion(
  { users: 412_388, conversions: 16_908 },  // control: 4.10%
  { users: 411_920, conversions: 17_507 },  // treatment: 4.25%
);
console.log(result.verdict, (result.relativeLift * 100).toFixed(2) + "% lift", result.pValue.toFixed(4));
```

With these numbers the lift is about 3.7 percent relative and the p-value is well under 0.05, so the redesign very likely helped. Real platforms add variance reduction (such as CUPED, which uses pre-experiment data), ratio metrics with the delta method, and corrections for running many tests, but the shape is the same.

## When to use

- You are making a product change whose value is uncertain and measurable: a new layout, ranking algorithm, pricing display, onboarding flow, or recommendation model.
- You have enough traffic to detect the effect size you care about within a reasonable time; do a [statistical power](https://en.wikipedia.org/wiki/Statistical_power) calculation first.
- The outcome can be measured within the experiment's duration, or through a trusted short-term proxy.
- People disagree about whether a change is good, and you want data rather than the highest-paid person's opinion to decide.
- You want to catch unintended harm, such as a feature that improves clicks but slows the page or lowers revenue.

## When to not use

- For operational release safety. To check whether a new build is healthy, use a [Canary Release](../canary-release/); its thresholds and timescale fit that question.
- When traffic is too low to reach significance in weeks. A B2B tool with 400 customers cannot detect a 2 percent effect; use qualitative research, or test only large changes.
- When users in different groups affect each other: marketplaces, social networks, and shared inventory violate the independence assumption. Use cluster or switchback designs instead.
- For legal, safety, or ethical changes that you must make anyway, or for experiences that would be unfair to withhold, such as accessibility fixes.
- When the effect only appears over months (retention, brand) and no reliable short-term proxy exists.
- When the change cannot be reversed for the treatment group, such as a one-time email or a price commitment, unless you accept that.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Establishes causation, not correlation | Needs substantial traffic and time to detect small effects |
| Catches ideas that hurt, which are common | Easy to get wrong: peeking, SRM, many metrics, bad randomization |
| Quantifies the size of the effect, with uncertainty | Some users get the worse experience during the test |
| Settles debates with evidence | Optimizes what you measure; poorly chosen metrics lead you astray |
| Guardrails detect side effects on performance and revenue | Infrastructure, pipelines, and expertise are a real investment |

The central tension is between speed and trustworthiness. Teams want answers this week; small effects need weeks of data, and every shortcut (stopping when the p-value first dips below 0.05, adding metrics after the fact, ignoring an SRM) quietly turns the test into a coin flip that looks like science. Decide the OEC, sample size, and duration before you start, automate the validity checks, and treat surprising results with suspicion: Twyman's law, as Kohavi and colleagues put it, says that any figure that looks interesting or different is usually wrong.

## Implementation notes

- **Do not peek.** Checking significance daily and stopping at the first good result inflates false positives dramatically. Either fix the duration in advance or use sequential testing methods designed for continuous monitoring.
- **Run full weeks.** Behavior differs by day of week; a test that runs Monday through Thursday is biased.
- **Run an A/A test.** Split users into two identical groups. If your pipeline finds significant differences there more than about 5 percent of the time, it is broken.
- **Log exposure where the difference starts.** Counting users who never reached the changed page dilutes the effect and hides it.
- **Watch for novelty and primacy effects.** Existing users may click a new design because it is new ([novelty effect](https://en.wikipedia.org/wiki/Novelty_effect)), or dislike it because it is unfamiliar. Look at how the effect changes over time.
- **Beware [Simpson's paradox](https://en.wikipedia.org/wiki/Simpson%27s_paradox)** when changing traffic allocation mid-experiment; combine periods carefully, or do not change allocation.
- **Clean up.** When the decision is made, remove the losing variant and the experiment toggle; long-lived experiment branches rot.
- **Keep guardrails tied to operations.** Page latency and error rates per variant should feed the same alerts as your [Service Level Objective](../service-level-objective/).

## Known uses

- Microsoft's Experimentation Platform runs large numbers of controlled experiments across Bing, Office, and other products; Kohavi and Thomke's Harvard Business Review article describes a small change to Bing ad headlines that turned out to be very valuable.
- Google described its overlapping experiment infrastructure, which lets many experiments run on the same traffic, in a KDD 2010 paper by Tang and colleagues.
- Netflix, Booking.com, LinkedIn, and Airbnb have all written publicly about experimentation as a core part of product development.
- Commercial and open source platforms include Optimizely, GrowthBook, Statsig, and Eppo.

## Related patterns

- [Feature Toggle](../feature-toggle/): the mechanism that serves variants; experiment toggles are one category.
- [Canary Release](../canary-release/): also splits traffic, but to judge operational health, quickly and with loose thresholds.
- [Dark Launch](../dark-launch/): measures system behavior with no user exposure; a common step before an experiment on a heavy feature.
- [Application Metrics](../application-metrics/): the instrumentation that experiments depend on.
- [Service Level Objective](../service-level-objective/): sources guardrail thresholds for latency and errors.
- [Continuous Delivery](../continuous-delivery/): makes it cheap to ship variants and iterate on results.
- [Blue-Green Deployment](../blue-green-deployment/): sometimes confusingly called "A/B deployment"; it switches environments and is not an experiment.

## References and further reading

- Ron Kohavi, Diane Tang, and Ya Xu, *Trustworthy Online Controlled Experiments: A Practical Guide to A/B Testing*, Cambridge University Press, 2020. <https://experimentguide.com/>
- Ron Kohavi, Roger Longbotham, Dan Sommerfield, and Randal M. Henne, "Controlled experiments on the web: survey and practical guide", *Data Mining and Knowledge Discovery* 18, 2009. <https://doi.org/10.1007/s10618-008-0114-1>
- Ron Kohavi, Alex Deng, Brian Frasca, Toby Walker, Ya Xu, and Nils Pohlmann, "Online Controlled Experiments at Large Scale", KDD 2013. <https://doi.org/10.1145/2487575.2488217>
- Ron Kohavi and Stefan Thomke, "The Surprising Power of Online Experiments", *Harvard Business Review*, 2017. <https://hbr.org/2017/09/the-surprising-power-of-online-experiments>
- Diane Tang, Ashish Agarwal, Deirdre O'Brien, and Mike Meyer, "Overlapping Experiment Infrastructure: More, Better, Faster Experimentation", KDD 2010.
- Alex Deng, Ya Xu, Ron Kohavi, and Toby Walker, "Improving the Sensitivity of Online Controlled Experiments by Utilizing Pre-Experiment Data", WSDM 2013.
- Pete Hodgson, "Feature Toggles (aka Feature Flags)", martinfowler.com, 2017. <https://martinfowler.com/articles/feature-toggles.html>
- Wikipedia, "A/B testing". <https://en.wikipedia.org/wiki/A/B_testing>
