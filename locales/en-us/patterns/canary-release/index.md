---
title: Canary Release
slug: canary-release
category: devops
kind: pattern
summary: Roll a new version out to a small, monitored slice of production traffic first, compare it against the current version, and widen exposure only while the metrics stay healthy.
aliases:
  - Canary Deployment
  - Canarying
  - Progressive Delivery
tags:
  - deployment
  - release-engineering
  - risk-reduction
  - observability
related:
  - blue-green-deployment
  - rolling-deployment
  - feature-toggle
  - a-b-testing
  - traffic-mirroring
  - service-level-objective
  - error-budget
  - service-mesh
---

# Canary Release

## Summary

A canary release sends a small share of real production traffic, often 1 to 5 percent, to a new version while everything else stays on the current one. You compare the two versions on the metrics that matter, and you increase the share step by step only while the new version looks at least as healthy as the old. If it does not, you route the slice back, and only a small fraction of users ever saw the problem.

## Also known as

Canary Deployment, Canarying. Tooling vendors often say "progressive delivery" for automated, multi-step canaries driven by metric analysis. The name comes from the [sentinel species](https://en.wikipedia.org/wiki/Sentinel_species) practice of miners carrying canaries underground as an early warning of toxic gas.

## Intent

Limit the blast radius of a bad release by exposing it to a small, measurable sample of real traffic first, and turn the decision to continue into an evidence-based comparison rather than a hope.

## Problem

A payments platform releases a new version of its authorization service. It passes every test in the [Deployment Pipeline](../deployment-pipeline/), and the staging environment looks fine. In production, one card network sends a response field in a slightly different format than the test fixtures, and the new parser rejects 4 percent of authorizations from that network. Because the release went to all servers at once, every merchant using that network starts seeing declines within a minute. Support lines light up before the on-call engineer has finished reading the alert.

Two facts drive the solution. First, some defects only appear under real traffic: real data, real client versions, real load patterns, and real third parties. No amount of pre-production testing removes that last slice of risk. Second, how much damage a defect does depends on how many users it reaches before someone notices and reacts. If the new version had served 2 percent of traffic for fifteen minutes, the declines would have shown up as a clear difference between the two versions while affecting a tiny fraction of transactions.

## Context and forces

- **Production differs from every test environment.** Data shapes, traffic mix, and dependency behavior cannot be fully reproduced.
- **Blast radius drives cost.** The same defect is an incident at 100 percent exposure and a footnote at 1 percent.
- **Small samples are noisy.** At 1 percent of traffic, a few unlucky requests can look like a regression, and a real regression can hide in the noise.
- **Speed matters.** Every extra hour a canary runs delays the release; every step skipped raises risk.
- **Versions must coexist.** For the duration of the canary, both versions serve real traffic against the same databases, caches, and queues.
- **Users notice inconsistency.** If a user bounces between versions on each request, they may see a feature appear and disappear.

## Solution

Deploy the new version alongside the old one, then shift a small percentage of traffic to it through a router: a load balancer with weighted targets, an API gateway, or a [Service Mesh](../service-mesh/). Collect the same metrics from both versions, compare the canary against a baseline, and advance through a schedule of increasing weights (for example 1, 5, 25, 50, 100 percent) only when the comparison passes. If a comparison fails, set the canary weight to zero.

The participants are:

- **Baseline**: the current version, serving most traffic. Google's SRE guidance recommends comparing against a baseline group of the same size and age as the canary, rather than against the whole fleet, so that warm caches and long uptimes do not skew the comparison.
- **Canary**: the new version, serving a controlled slice.
- **Traffic splitter**: assigns requests or users to baseline or canary by weight, and preferably keeps each user on one side.
- **Canary analysis**: compares metrics such as error rate, latency [percentiles](https://en.wikipedia.org/wiki/Percentile), saturation, and business signals (authorizations approved, orders placed) between the two groups and returns pass, fail, or inconclusive.
- **Promotion controller**: advances, pauses, or rolls back the rollout based on that verdict.

A canary is related to, and different from, several neighbors. [Blue-Green Deployment](../blue-green-deployment/) switches all traffic at once; a canary moves it gradually. A [Rolling Deployment](../rolling-deployment/) also passes through mixed states, but its pace is set by instance replacement, not by a measured verdict, and its traffic share is a side effect of how many instances are updated. [A/B Testing](../a-b-testing/) also splits traffic, but asks a product question ("which version makes users behave better?") and needs statistical power over days, while a canary asks an operational question ("is the new build at least as healthy?") over minutes or hours. [Traffic Mirroring](../traffic-mirroring/) sends copies of requests to the new version without users ever seeing its responses, which is safer still but cannot reveal problems in effects the mirror suppresses.

## Structure

```mermaid
flowchart LR
    Users[Users] --> Splitter{Traffic splitter}
    Splitter -- 95% --> Baseline[Baseline v1]
    Splitter -- 5% --> Canary[Canary v2]
    Baseline --> Metrics[(Metrics)]
    Canary --> Metrics
    Metrics --> Analysis[Canary analysis]
    Analysis -- pass --> Controller[Promotion controller]
    Analysis -- fail --> Controller
    Controller -- set weights --> Splitter
```

The splitter routes most traffic to the baseline and a small slice to the canary. Both emit the same metrics, tagged by version. The analysis compares the two groups over an interval and hands a verdict to the controller, which either raises the canary weight to the next step or drops it to zero. The loop repeats until the canary reaches 100 percent and the baseline is retired.

## Example

The application side has one job: tag every metric with its version so the two groups can be compared. The controller below implements a stepped canary with automated analysis. The splitter is abstract; in practice it would update a weighted route in a load balancer or service mesh.

```typescript
// In the service: every metric carries the version label.
const VERSION = process.env.APP_VERSION ?? "unknown";

export function recordAuthorization(outcome: "approved" | "declined" | "error", latencyMs: number): void {
  metrics.increment("authorizations_total", { version: VERSION, outcome });
  metrics.observe("authorization_latency_ms", latencyMs, { version: VERSION });
}

declare const metrics: {
  increment(name: string, labels: Record<string, string>): void;
  observe(name: string, value: number, labels: Record<string, string>): void;
};
```

```typescript
interface TrafficSplitter {
  setCanaryWeight(percent: number): Promise<void>;
}

interface GroupStats {
  requests: number;
  errors: number;
  p99LatencyMs: number;
  approvalRate: number; // a business signal, not only a technical one
}

interface MetricsSource {
  stats(version: string, windowMinutes: number): Promise<GroupStats>;
}

type Verdict = "pass" | "fail" | "inconclusive";

interface CanaryPolicy {
  steps: number[];            // canary weights, ending at 100
  stepMinutes: number;
  minRequestsPerStep: number; // below this, the sample is too small to judge
  maxErrorRateDelta: number;  // absolute, for example 0.002 = 0.2 percentage points
  maxLatencyRatio: number;    // canary p99 may be at most this multiple of baseline p99
  maxApprovalRateDrop: number;
  maxInconclusive: number;
}

export function judge(baseline: GroupStats, canary: GroupStats, policy: CanaryPolicy): Verdict {
  if (canary.requests < policy.minRequestsPerStep) return "inconclusive";
  const errorRate = (s: GroupStats) => s.errors / Math.max(1, s.requests);
  if (errorRate(canary) - errorRate(baseline) > policy.maxErrorRateDelta) return "fail";
  if (canary.p99LatencyMs > baseline.p99LatencyMs * policy.maxLatencyRatio) return "fail";
  if (baseline.approvalRate - canary.approvalRate > policy.maxApprovalRateDrop) return "fail";
  return "pass";
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function runCanary(
  splitter: TrafficSplitter,
  source: MetricsSource,
  versions: { baseline: string; canary: string },
  policy: CanaryPolicy,
): Promise<"promoted" | "rolled-back"> {
  for (const weight of policy.steps) {
    await splitter.setCanaryWeight(weight);
    if (weight === 100) return "promoted";

    let inconclusive = 0;
    for (;;) {
      await sleep(policy.stepMinutes * 60_000);
      const [b, c] = await Promise.all([
        source.stats(versions.baseline, policy.stepMinutes),
        source.stats(versions.canary, policy.stepMinutes),
      ]);
      const verdict = judge(b, c, policy);
      console.info(`canary ${versions.canary} at ${weight}%: ${verdict}`, { baseline: b, canary: c });
      if (verdict === "pass") break;
      if (verdict === "fail" || ++inconclusive > policy.maxInconclusive) {
        await splitter.setCanaryWeight(0);
        return "rolled-back";
      }
    }
  }
  return "promoted";
}

// Usage from a deployment pipeline
declare const meshSplitter: TrafficSplitter;
declare const prometheus: MetricsSource;

const result = await runCanary(meshSplitter, prometheus, { baseline: "4.18.2", canary: "4.19.0" }, {
  steps: [1, 5, 25, 50, 100],
  stepMinutes: 10,
  minRequestsPerStep: 2_000,
  maxErrorRateDelta: 0.002,
  maxLatencyRatio: 1.2,
  maxApprovalRateDrop: 0.005,
  maxInconclusive: 2,
});
if (result === "rolled-back") process.exitCode = 1;
```

The thresholds here are simple fixed deltas, which is a reasonable start. Mature canary systems such as Netflix and Google's Kayenta use statistical tests (for example the [Mann–Whitney U test](https://en.wikipedia.org/wiki/Mann%E2%80%93Whitney_U_test)) across many metrics and combine the results into a score. Note the `approvalRate` check: a release can be technically healthy, with no errors and normal latency, while quietly declining valid payments. Include at least one business metric.

## When to use

- You run a service with enough traffic that a 1 to 5 percent slice produces meaningful metrics within minutes.
- The cost of a defect scales with the number of users it reaches, and you want to cap that number.
- You can run two versions side by side against the same data, with compatible schemas and message formats.
- You have per-version metrics and can automate the comparison, or at least read it reliably.
- Pre-production testing cannot reproduce the real mix of clients, data, and dependencies.

## When to not use

- For low-traffic services, where a small slice yields too few requests to tell a regression from noise. Use [Blue-Green Deployment](../blue-green-deployment/) with good smoke tests, or a [Dark Launch](../dark-launch/) with synthetic load.
- When two versions cannot safely coexist, for example an incompatible change to a shared database or wire protocol.
- For changes whose effects cannot be measured per version: a migration job, a batch report, or a client-side change whose errors never reach your metrics.
- When the question is about user behavior or business outcomes over days. That is an [A/B Testing](../a-b-testing/) question, and canary thresholds are not a valid experiment.
- When you need to release a specific feature to specific customers. Use a [Feature Toggle](../feature-toggle/) on the already deployed code.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Limits damage from a bad release to a small share of users | Two versions run side by side, so data and protocols must be compatible |
| Catches defects that only real traffic reveals | Small samples are statistically weak; thresholds need tuning |
| Rollback is a weight change, not a redeploy | Releases take longer: tens of minutes to hours per rollout |
| Gives an evidence-based promotion decision | Requires per-version metrics, routing, and analysis tooling |
| Works well with automation and continuous deployment | Users in the canary slice still experience the defect |

The central tension is between speed and confidence. Each step and each minute of observation adds confidence but delays the release, and the smallest steps produce the noisiest data. Settle it by letting traffic volume decide: wait for a minimum number of requests per step rather than a fixed time, start with a tiny weight only long enough to catch crashes, and spend most of the observation at a middle weight where the sample is large and exposure still bounded.

## Implementation notes

- **Use sticky assignment.** Hash a user or session identifier to decide canary membership so a user does not flip between versions per request. Random per-request routing is fine for stateless APIs consumed by machines.
- **Compare against a fresh baseline.** Deploy a new instance of the old version alongside the canary and compare those two, so that cold caches and JIT warm-up do not count against the canary.
- **Watch more than errors.** Latency percentiles, saturation, crash loops, and at least one business metric. Tie thresholds to your [Service Level Objective](../service-level-objective/) where you can.
- **Spend the error budget consciously.** A canary that fails consumes a little [Error Budget](../error-budget/); a canary policy that never fails is probably too lenient or not watching the right signals.
- **Start with internal users.** Many organizations route employees to the canary first ("dogfooding") before any external traffic.
- **Mind shared side effects.** The canary writes real data. A bug that corrupts records is not undone by moving traffic away; pair canaries with backups and idempotent writes.
- **Canary configuration too.** Configuration changes cause a large share of outages. Push them through the same staged rollout as code.

## Known uses

- Google's SRE workbook devotes a chapter to canarying releases, including baseline comparison and metric selection.
- Netflix and Google created Kayenta, an open source automated canary analysis service integrated with Spinnaker.
- Argo Rollouts and Flagger implement stepped canaries with metric analysis on Kubernetes.
- Istio and other service meshes support weighted routing between versions for canary traffic shifting.
- AWS CodeDeploy offers canary deployment configurations for Lambda functions and Amazon ECS services.

## Related patterns

- [Blue-Green Deployment](../blue-green-deployment/): all-at-once switch with instant rollback; often a canary phase runs on the green environment first.
- [Rolling Deployment](../rolling-deployment/): incremental by instance count rather than by measured traffic share.
- [A/B Testing](../a-b-testing/): splits traffic to compare user behavior with statistical rigor, rather than to judge operational health.
- [Traffic Mirroring](../traffic-mirroring/): copies traffic to the new version without exposing users at all; a natural step before a canary.
- [Feature Toggle](../feature-toggle/): canaries a feature instead of a binary, by enabling it for a percentage of users.
- [Service Level Objective](../service-level-objective/): supplies the thresholds a canary judges against.
- [Error Budget](../error-budget/): sets how much risk a release process may consume.
- [Service Mesh](../service-mesh/): provides fine-grained weighted routing and per-version telemetry.

## References and further reading

- Danilo Sato, "CanaryRelease", martinfowler.com, 2014. <https://martinfowler.com/bliki/CanaryRelease.html>
- Alec Warner and Štěpán Davidovič, "Canarying Releases", chapter 16 of *The Site Reliability Workbook*, edited by Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, and Stephen Thorne, O'Reilly, 2018. <https://sre.google/workbook/canarying-releases/>
- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Clare Liguori, "Automating safe, hands-off deployments", Amazon Builders' Library. <https://aws.amazon.com/builders-library/automating-safe-hands-off-deployments/>
- Kayenta, automated canary analysis, source repository. <https://github.com/spinnaker/kayenta>
- Argo Rollouts documentation. <https://argo-rollouts.readthedocs.io/en/stable/>
- Flagger documentation. <https://docs.flagger.app/>
- Istio documentation, "Traffic Shifting". <https://istio.io/latest/docs/tasks/traffic-management/traffic-shifting/>
- Microsoft, "Recommendations for safe deployment practices", Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/operational-excellence/safe-deployments>
