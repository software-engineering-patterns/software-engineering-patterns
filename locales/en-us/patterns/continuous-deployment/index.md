---
title: Continuous Deployment
slug: continuous-deployment
category: devops
kind: pattern
summary: Every change that passes the automated pipeline goes to production automatically, with no human release step, guarded by monitoring and automatic rollback.
aliases: []
tags:
  - devops
  - release-engineering
  - automation
  - deployment
related:
  - continuous-delivery
  - deployment-pipeline
  - canary-release
  - feature-toggle
  - trunk-based-development
  - smoke-test
  - service-level-objective
  - rolling-deployment
---

# Continuous Deployment

## Summary

Continuous Deployment takes [Continuous Delivery](../continuous-delivery/) one step further: there is no manual release decision. Every commit that passes the automated [Deployment Pipeline](../deployment-pipeline/) is deployed to production on its own, typically within minutes to an hour of being merged. Production monitoring, progressive rollout, and automatic rollback replace the human gate.

## Intent

Shorten the time from a merged change to real user feedback to the minimum the automation allows, keep every production change as small as possible, and remove the queue of finished-but-unreleased work, by trusting automated verification instead of human approval.

## Problem

Imagine a team running a food delivery app that already practices Continuous Delivery. Every green build is releasable, and a release takes one click. Yet in practice the button gets pressed twice a week, by whoever is on call, after a quick look at the change list. Between presses, 30 to 60 changes pile up.

The human gate adds little safety. The person pressing the button cannot meaningfully review 40 changes, so the approval becomes a ritual. It does add delay and batch size: when a Tuesday release causes a spike in failed checkouts, the team has to bisect 40 changes from eight people, some of whom have moved on to other work and lost the context. A one-line fix for a typo on the restaurant page waits three days to reach users for no reason except that the next release is on Thursday.

Timothy Fitz described this dynamic at IMVU in 2009: once your automated tests and production monitoring are good enough that a human adds nothing at the gate, the gate's main effect is to make each release bigger and slower.

## Context and forces

- **Batch size drives risk.** One change per deployment makes cause and effect obvious; forty do not.
- **Human approval of large batches is shallow.** People cannot meaningfully review what they did not write, so the gate often gives a feeling of safety rather than safety.
- **Automated tests never catch everything.** Some failures only show up under real traffic, real data, and real scale.
- **Production can verify.** Metrics, logs, and [synthetic monitoring](../synthetic-monitoring/) can detect regressions quickly if you measure the right things.
- **Some changes need a human anyway**, such as features that marketing must announce, legal review, or customer communication.
- **The cost of a bad deployment varies.** A broken button on a web page differs from a corrupted ledger or an unsafe medical device.
- **Rollback must be cheap** for automatic deployment to be safe.

## Solution

Remove the manual release step and invest the effort it used to take into automated safeguards that run before and after each deployment.

- **Deploy every green commit.** When the pipeline passes, the deployment starts automatically. Nobody presses a button.
- **Keep changes small.** [Trunk-Based Development](../trunk-based-development/) and frequent integration mean each deployment contains one or a few commits.
- **Separate deploy from release.** Code that is not ready for users ships dark behind a [Feature Toggle](../feature-toggle/). Deployment is continuous; feature release remains a separate, deliberate choice, often made by the product team.
- **Roll out progressively.** Deploy to a small slice first, as a [Canary Release](../canary-release/), and widen only if health stays good. A [Rolling Deployment](../rolling-deployment/) is the minimum.
- **Verify automatically after deploying.** Run [Smoke Tests](../smoke-test/) against the new version and compare error rates and latency with the previous version, using objectives such as a [Service Level Objective](../service-level-objective/).
- **Roll back automatically** when verification fails, and stop further deployments until a human looks.
- **Provide a brake.** A deployment freeze switch lets people pause the flow during an incident or a sensitive business event.

The participants are:

- **Deployment pipeline**: produces a verified artifact for each commit.
- **Deploy controller**: picks up green artifacts, deploys them progressively, and decides to promote or roll back.
- **Health signals**: error rate, latency, saturation, and business metrics such as completed orders.
- **Rollback mechanism**: returns to the previous artifact quickly, which requires backward-compatible data changes.
- **Freeze switch**: an operator-controlled stop for the automation.
- **Feature toggles**: control what users see, independently of what is deployed.

## Structure

```mermaid
flowchart LR
    Merge[Merge to mainline] --> Pipeline[Deployment pipeline]
    Pipeline -->|fail| Stop[Stop the line]
    Pipeline -->|pass| Freeze{Deploy freeze on?}
    Freeze -->|yes| Hold[Hold until lifted]
    Freeze -->|no| Canary[Deploy to canary slice]
    Canary --> Verify{Healthy compared with baseline?}
    Verify -->|yes| Full[Roll out to all instances]
    Verify -->|no| Rollback[Automatic rollback and alert]
```

The only difference from Continuous Delivery's structure is that the "business decides" diamond is gone, replaced by automated checks after deployment. A merged change flows straight through the pipeline into a canary slice. The deploy controller compares the canary's health with the baseline and either promotes the change to every instance or rolls it back and pages a human. A freeze switch can hold the flow, but the default is to ship.

## Example

This TypeScript deploy controller runs after the pipeline publishes a green artifact. It deploys to a canary slice, watches health for a fixed window, compares it with the stable version, and either promotes or rolls back. The infrastructure calls sit behind small interfaces, so the decision logic is easy to test.

```typescript
// deploy-controller/controller.ts
interface Artifact {
  version: string;
  imageDigest: string;
  commitSha: string;
}

interface HealthSnapshot {
  requests: number;
  errorRate: number;     // 0..1
  p99LatencyMs: number;
  checkoutSuccessRate: number; // business signal, 0..1
}

interface Platform {
  deployCanary(artifact: Artifact, trafficPercent: number): Promise<void>;
  promote(artifact: Artifact): Promise<void>;
  rollbackCanary(): Promise<void>;
  health(slice: "canary" | "stable", windowSeconds: number): Promise<HealthSnapshot>;
}

interface Controls {
  isDeployFrozen(): Promise<boolean>;
  notify(message: string): Promise<void>;
}

interface Policy {
  canaryTrafficPercent: number;
  observationSeconds: number;
  checkIntervalSeconds: number;
  minRequests: number;
  maxErrorRateIncrease: number;     // absolute, for example 0.005
  maxLatencyRatio: number;          // canary p99 / stable p99
  maxCheckoutSuccessDrop: number;   // absolute, for example 0.01
}

export type Verdict = { healthy: true } | { healthy: false; reason: string };

export function judge(canary: HealthSnapshot, stable: HealthSnapshot, policy: Policy): Verdict {
  if (canary.requests < policy.minRequests) return { healthy: true }; // not enough data yet to judge
  if (canary.errorRate - stable.errorRate > policy.maxErrorRateIncrease) {
    return { healthy: false, reason: `error rate ${canary.errorRate.toFixed(4)} vs ${stable.errorRate.toFixed(4)}` };
  }
  if (canary.p99LatencyMs > stable.p99LatencyMs * policy.maxLatencyRatio) {
    return { healthy: false, reason: `p99 ${canary.p99LatencyMs} ms vs ${stable.p99LatencyMs} ms` };
  }
  if (stable.checkoutSuccessRate - canary.checkoutSuccessRate > policy.maxCheckoutSuccessDrop) {
    return { healthy: false, reason: "checkout success rate dropped" };
  }
  return { healthy: true };
}

const sleep = (seconds: number) => new Promise((r) => setTimeout(r, seconds * 1000));

export async function deployContinuously(
  artifact: Artifact,
  platform: Platform,
  controls: Controls,
  policy: Policy,
): Promise<"deployed" | "rolled-back" | "held"> {
  if (await controls.isDeployFrozen()) {
    await controls.notify(`Deploy of ${artifact.version} held: freeze is on.`);
    return "held";
  }

  await platform.deployCanary(artifact, policy.canaryTrafficPercent);
  const checks = Math.ceil(policy.observationSeconds / policy.checkIntervalSeconds);

  for (let i = 0; i < checks; i++) {
    await sleep(policy.checkIntervalSeconds);
    const [canary, stable] = await Promise.all([
      platform.health("canary", policy.checkIntervalSeconds),
      platform.health("stable", policy.checkIntervalSeconds),
    ]);
    const verdict = judge(canary, stable, policy);
    if (!verdict.healthy) {
      await platform.rollbackCanary();
      await controls.notify(
        `Rolled back ${artifact.version} (${artifact.commitSha.slice(0, 8)}): ${verdict.reason}. Deploys paused for review.`,
      );
      return "rolled-back";
    }
  }

  await platform.promote(artifact);
  await controls.notify(`Deployed ${artifact.version} to all instances.`);
  return "deployed";
}
```

The pipeline's last stage calls it with a conservative policy. The controller is plain code, so you can unit test `judge` with fabricated snapshots and run the whole flow against a fake `Platform`.

```typescript
// deploy-controller/main.ts
import { deployContinuously } from "./controller.js";
import { kubernetesPlatform, slackAndFlagControls } from "./adapters.js";

const artifact = {
  version: process.env.BUILD_VERSION!,
  imageDigest: process.env.IMAGE_DIGEST!,
  commitSha: process.env.GIT_SHA!,
};

const outcome = await deployContinuously(artifact, kubernetesPlatform("orders-api"), slackAndFlagControls(), {
  canaryTrafficPercent: 5,
  observationSeconds: 600,
  checkIntervalSeconds: 60,
  minRequests: 500,
  maxErrorRateIncrease: 0.005,
  maxLatencyRatio: 1.25,
  maxCheckoutSuccessDrop: 0.01,
});

process.exitCode = outcome === "rolled-back" ? 1 : 0;
```

The business signal matters. Many regressions return `200 OK` and still break the product, so a drop in completed checkouts is often the earliest honest alarm.

## When to use

- Web services and backend APIs that you operate yourself, where deploying a new version is under your control and takes minutes.
- Teams with a reliable, fast pipeline and good production monitoring, who find the manual release step has become a rubber stamp.
- Products where fast feedback from real users matters more than coordinating releases with external events.
- When rollback is cheap and safe, because database changes are backward compatible and artifacts are kept.
- When you want the smallest possible change per deployment so that incidents are easy to attribute.

## When to not use

- Software that users install and update themselves (mobile apps through app stores, desktop applications, embedded firmware). You can deploy continuously to internal testers, but the public release has its own cadence.
- Systems where a single bad change can cause irreversible harm, such as medical devices, flight control, or some financial settlement systems, unless regulation and your safety case explicitly allow automated release.
- When the test suite or monitoring is weak. Without strong automated verification, removing the human gate removes the only safety you had. Practice Continuous Delivery first.
- Contracts or regulations that require documented human approval of each production change. Continuous Delivery with an automated, auditable approval step fits better.
- When deployments are disruptive (downtime, lost sessions, cache warm-up storms). Fix the deployment mechanism before deploying more often.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Smallest possible batches, so incidents point at one change | Requires very strong automated tests and production monitoring |
| No queue of finished but unreleased work | Bugs that slip through reach real users without a human glance |
| Developers see their change in production while the context is fresh | Every change must be backward compatible with data and with the previous version |
| Removes release ceremony and on-call release duty | Feature launches need toggles to stay coordinated with the business |
| Forces investment in rollback, observability, and resilience | Harder to satisfy some audit and change-approval regimes |

The central tension is between automated trust and human judgment. A human gate feels safe, but in practice it is a weak check that makes batches bigger. Continuous Deployment removes it and moves judgment earlier (into tests, code review, and toggles) and later (into monitoring and automatic rollback). That is a good trade only when those automated checks are better than the human's glance. If they are not, you will ship bugs faster, so be honest about the quality of your safety net before removing the gate.

## Implementation notes

- **Choose health signals carefully.** Error rate and latency catch crashes. Business metrics (orders, sign-ins, payments) catch the subtler failures. Compare against the stable version running at the same time, not against yesterday.
- **Require enough traffic to judge.** A canary that has served 20 requests proves nothing. Set a minimum request count and a minimum observation time.
- **Pause after an automatic rollback.** Keep deploying other commits on top of a regression and you lose the clean attribution that makes this pattern work.
- **Make the freeze switch easy to find** and log who used it. Holidays, major sales events, and active incidents are typical reasons.
- **Keep database changes compatible.** Use expand and contract, so rolling back the application never meets a schema it cannot read.
- **Keep the change log readable.** Link each deployment to its commit, pull request, and author, so anyone can see what is live.
- **Code review still matters**, and arguably more, because it is now the last human look before production.

## Known uses

- IMVU, as described by Timothy Fitz in 2009, ran a cluster-wide test suite on every commit and deployed passing changes to production many times a day.
- Etsy publicly described deploying to production dozens of times per day with its Deployinator tool in the early 2010s.
- Facebook's web tier moved to a quasi-continuous push model, described in "Rapid release at massive scale" (2017).
- Many software-as-a-service companies deploy each merged pull request automatically using tools such as Argo CD, Spinnaker, or GitHub Actions combined with progressive delivery controllers like Argo Rollouts or Flagger.

## Related patterns

- [Continuous Delivery](../continuous-delivery/): the prerequisite; Continuous Deployment removes its manual release decision.
- [Deployment Pipeline](../deployment-pipeline/): provides the automated verification each commit must pass.
- [Canary Release](../canary-release/): the usual progressive rollout behind automatic deployment.
- [Rolling Deployment](../rolling-deployment/): a simpler way to replace instances gradually.
- [Feature Toggle](../feature-toggle/): decouples feature release from continuous deployment.
- [Trunk-Based Development](../trunk-based-development/): keeps each deployed batch small.
- [Smoke Test](../smoke-test/): a fast post-deployment check of critical paths.
- [Service Level Objective](../service-level-objective/): defines the health thresholds that trigger rollback.

## References and further reading

- Timothy Fitz, "Continuous Deployment", 2009. <https://timothyfitz.com/2009/02/08/continuous-deployment/>
- Timothy Fitz, "Continuous Deployment at IMVU: Doing the impossible fifty times a day", 2009. <https://timothyfitz.com/2009/02/10/continuous-deployment-at-imvu-doing-the-impossible-fifty-times-a-day/>
- Jez Humble, "Continuous Delivery vs Continuous Deployment", continuousdelivery.com, 2010. <https://continuousdelivery.com/2010/08/continuous-delivery-vs-continuous-deployment/>
- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Eric Ries, *The Lean Startup*, Crown Business, 2011, which discusses continuous deployment at IMVU.
- Chuck Rossi, "Rapid release at massive scale", Engineering at Meta, 2017. <https://engineering.fb.com/2017/08/31/web/rapid-release-at-massive-scale/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, and Stephen Thorne (editors), *The Site Reliability Workbook*, O'Reilly, 2018, chapter 16, "Canarying Releases". <https://sre.google/workbook/canarying-releases/>
- Nicole Forsgren, Jez Humble, and Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018. <https://itrevolution.com/product/accelerate/>
- Wikipedia, "Continuous deployment". <https://en.wikipedia.org/wiki/Continuous_deployment>
