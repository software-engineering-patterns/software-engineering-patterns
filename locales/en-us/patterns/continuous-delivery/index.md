---
title: Continuous Delivery
slug: continuous-delivery
category: devops
kind: pattern
summary: Keep the software in a releasable state at all times, so that putting any good build into production is a low-risk, push-button business decision.
aliases:
  - CD
tags:
  - devops
  - release-engineering
  - automation
  - deployment
related:
  - continuous-integration
  - deployment-pipeline
  - continuous-deployment
  - build-once-deploy-many
  - feature-toggle
  - blue-green-deployment
  - expand-and-contract
  - infrastructure-as-code
---

# Continuous Delivery

## Summary

Continuous Delivery (CD) is the discipline of building software so that it can be released to production at any time. Every change that passes an automated [Deployment Pipeline](../deployment-pipeline/) produces a release candidate that is known to be deployable, and releasing it is a routine, push-button step. Whether and when to release becomes a business decision, not a technical project.

## Also known as

CD. The abbreviation is ambiguous, because [Continuous Deployment](../continuous-deployment/) uses it too. In this catalog, CD means Continuous Delivery.

## Intent

Make releases boring. Remove the manual, error-prone, high-ceremony work between "the code is done" and "users have it," so that you can release small batches frequently, recover quickly when something goes wrong, and get real feedback from production long before a large investment is finished.

## Problem

Consider a company that sells subscriptions through a web app. Developers practice [Continuous Integration](../continuous-integration/), so the mainline builds and its unit tests pass many times a day. Releasing, though, is another world. Every six weeks a release manager cuts a branch, freezes the code, and hands a build to a QA team, who spend two weeks on manual regression testing. Operations receives a 40-step runbook, a list of SQL scripts to run by hand, and a production configuration file that differs from staging in ways nobody fully remembers.

Release night starts at 10 p.m. Step 23 fails because a configuration key was renamed. A developer is paged, patches the file on the server, and the release limps out at 3 a.m. Two days later, a bug in a change made five weeks earlier surfaces in billing. Finding it means sifting through six weeks of commits, and the fix has to wait for the next release train or go through a stressful emergency hotfix process.

The business pays twice: features sit finished but unused for weeks, and every release is risky precisely because it is big and rare. The pain encourages even fewer releases, which make each one bigger and riskier.

## Context and forces

- **Risk grows with batch size.** A release containing 400 changes has far more ways to fail, and is far harder to diagnose, than one containing four.
- **Manual steps are unreliable.** People skip steps, mistype commands, and rely on undocumented knowledge, especially at 3 a.m.
- **The business wants control over timing.** Marketing launches, regulatory deadlines, and customer commitments do not always line up with when code is ready.
- **Environments drift.** Staging that is configured differently from production cannot prove much about production.
- **Confidence needs evidence.** "It worked on my machine" does not justify a release; automated, repeatable checks do.
- **Not everything is done at once.** Code for unfinished features must coexist with releasable code.
- **Some changes are hard to undo**, such as database schema changes and data migrations.

## Solution

Treat every commit to the mainline as a potential release, and build a system that proves or disproves that potential automatically. Humble and Farley's book describes the principles, which in practice come down to these commitments:

- **Automate the path to production.** Build, test, provisioning, configuration, database migration, and deployment are all scripted and repeatable ([software deployment](https://en.wikipedia.org/wiki/Software_deployment) is code, not a document).
- **Build the binaries once** and promote the same artifact through every environment ([Build Once, Deploy Many](../build-once-deploy-many/)).
- **Use a deployment pipeline** that runs progressively more expensive checks, so a candidate either earns trust or is rejected with a clear reason.
- **Keep environments alike** by defining them with [Infrastructure as Code](../infrastructure-as-code/).
- **Deploy to every environment the same way**, so production deployment has been rehearsed dozens of times before it happens.
- **Separate deploying from releasing.** Unfinished or risky features ship dark behind a [Feature Toggle](../feature-toggle/) and are switched on separately.
- **Make database changes backward compatible** with [Expand and Contract](../expand-and-contract/), so that the old and new versions of the application can run against the same schema and rollback stays possible.
- **Stop the line** when the pipeline fails. A red pipeline means the software is not releasable, and that is the team's top priority.

The participants are:

- **Release candidate**: an immutable, versioned artifact built from one mainline commit.
- **Deployment pipeline**: the automated stages that gather evidence about the candidate.
- **Environments**: test, staging, and production, all defined as code and deployed with the same mechanism.
- **Release decision**: the human or policy that chooses which green candidate goes live and when.
- **Deployment mechanism**: one script or tool, the same for every environment, often with a zero-downtime strategy such as [Blue-Green Deployment](../blue-green-deployment/).

## Structure

```mermaid
flowchart LR
    Commit[Commit to mainline] --> Build[Build artifact once]
    Build --> Tests[Automated test stages]
    Tests -->|fail| Fix[Stop the line, fix]
    Tests -->|pass| Candidate[Releasable candidate]
    Candidate --> Staging[Deploy to staging]
    Staging --> Decision{Business decides to release?}
    Decision -->|yes, push button| Prod[Deploy to production]
    Decision -->|not yet| Wait[Candidate waits, still releasable]
```

A commit produces one artifact. The pipeline subjects it to increasingly expensive automated checks. A failure stops the line, and the team fixes it before doing anything else. A candidate that passes everything is releasable: it can go to production at the press of a button, using the same mechanism that already deployed it to staging. The final step is a decision, not a project. The difference from [Continuous Deployment](../continuous-deployment/) is exactly that diamond: in Continuous Delivery a person or a business rule chooses when to release; in Continuous Deployment every passing candidate goes live automatically.

## Example

The heart of Continuous Delivery is that releasing is cheap and safe. This TypeScript release command is what the "push button" runs for a subscription billing service. It refuses to release anything that has not earned it, checks the evidence the pipeline recorded, verifies that pending database migrations are backward compatible, and then deploys the exact artifact that passed, by its content digest.

```typescript
// tools/release.ts
type StageName = "commit" | "acceptance" | "performance" | "security-scan" | "staging-smoke";

interface StageResult {
  stage: StageName;
  status: "passed" | "failed";
  finishedAt: string;
}

interface ReleaseCandidate {
  version: string;        // for example "2026.12.11-482"
  gitSha: string;
  imageDigest: string;    // sha256:..., the immutable artifact the pipeline tested
  stages: StageResult[];
  migrations: { id: string; compatibility: "expand" | "contract" | "breaking" }[];
}

interface CandidateStore {
  get(version: string): Promise<ReleaseCandidate | undefined>;
  currentProductionVersion(): Promise<string>;
}

interface Deployer {
  deploy(environment: "production", imageDigest: string, version: string): Promise<void>;
}

const REQUIRED_STAGES: StageName[] = ["commit", "acceptance", "performance", "security-scan", "staging-smoke"];

export class ReleaseRefused extends Error {
  constructor(public readonly reasons: string[]) {
    super(`Release refused:\n - ${reasons.join("\n - ")}`);
    this.name = "ReleaseRefused";
  }
}

export function releaseBlockers(candidate: ReleaseCandidate): string[] {
  const reasons: string[] = [];
  for (const stage of REQUIRED_STAGES) {
    const result = candidate.stages.find((s) => s.stage === stage);
    if (!result) reasons.push(`stage "${stage}" has not run`);
    else if (result.status !== "passed") reasons.push(`stage "${stage}" failed`);
  }
  for (const migration of candidate.migrations) {
    if (migration.compatibility === "breaking") {
      reasons.push(`migration ${migration.id} breaks the running version; split it into expand and contract`);
    }
  }
  return reasons;
}

export async function release(
  version: string,
  store: CandidateStore,
  deployer: Deployer,
  requestedBy: string,
): Promise<void> {
  const candidate = await store.get(version);
  if (!candidate) throw new ReleaseRefused([`no release candidate named ${version}`]);

  const blockers = releaseBlockers(candidate);
  if (blockers.length > 0) throw new ReleaseRefused(blockers);

  const previous = await store.currentProductionVersion();
  console.log(`${requestedBy} is releasing ${version} (${candidate.gitSha.slice(0, 8)}), replacing ${previous}`);

  // Same deploy mechanism as staging, same artifact digest that was tested.
  await deployer.deploy("production", candidate.imageDigest, candidate.version);
  console.log(`Released ${version}. To roll back: npm run release -- ${previous}`);
}
```

Here is how it is used. The product manager has decided the new annual billing plan launches on Monday. The code shipped dark weeks ago, so Monday's release is a toggle change. Today's release is just this week's small batch of fixes, chosen from the latest green candidate:

```typescript
// tools/release-cli.ts
import { release, ReleaseRefused } from "./release.js";
import { httpCandidateStore, kubernetesDeployer } from "./adapters.js";

const [version] = process.argv.slice(2);
if (!version) {
  console.error("usage: npm run release -- <version>");
  process.exit(2);
}

try {
  await release(version, httpCandidateStore(), kubernetesDeployer(), process.env.USER ?? "unknown");
} catch (error) {
  if (error instanceof ReleaseRefused) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}
```

Rolling back is the same command with the previous version, which only works because the migrations were backward compatible and the old artifact is still stored by digest. Notice what is absent: no runbook, no manual SQL, no environment-specific build.

## When to use

- You run a service or product whose users benefit from frequent, small improvements, and releases are currently slow, risky, or stressful.
- The business wants to choose release timing (launch dates, customer commitments, regulated approval steps) without waiting for an engineering project each time.
- You already practice [Continuous Integration](../continuous-integration/) and want the rest of the path to production to be as reliable as the build.
- Regulated environments that require sign-off before release. Continuous Delivery keeps the human approval and makes everything around it automated, auditable, and repeatable.
- You want fast recovery: the same mechanism that releases can roll back or roll forward in minutes.

## When to not use

- You do not yet integrate continuously. Without a mainline that is green most of the time, there are no releasable candidates; start with CI.
- Software whose release is governed by an external cadence you cannot influence, such as firmware burned into hardware at a factory. Even then, the internal practices (automation, one artifact, a pipeline) help, but "release at any time" is not the goal.
- One-off scripts, research code, or short-lived prototypes, where building a pipeline costs more than it will ever save.
- When you need every passing change in production automatically and have the monitoring to support it. That is [Continuous Deployment](../continuous-deployment/), a further step.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Small batches make each release lower risk and easier to diagnose | Large upfront investment in automation, tests, and environments |
| Releases become routine, not overnight events | Requires architectural changes: backward-compatible migrations, toggles, configuration as code |
| The business controls timing, independent of engineering work | Manual approval steps can turn back into bottlenecks if candidates pile up |
| Fast feedback from real users on small changes | Toggles and parallel schema versions add temporary complexity |
| Rollback and roll-forward are rehearsed and fast | Weak automated tests make "releasable" meaningless |
| Better delivery performance, as the DORA research reports | Cultural change across development, QA, and operations is often the hardest part |

The central tension is between speed and confidence. Traditional release processes buy confidence by slowing down: freezes, long manual test cycles, and big coordinated releases. Continuous Delivery argues that this is backwards, because the large batches it produces are the main source of risk. It buys confidence instead through automation and repetition, so that the production deployment is the hundredth run of a well-tested procedure. The price is the engineering investment to get there, and the ongoing discipline to keep the pipeline green.

## Implementation notes

- **Start from the bottleneck.** Map the current path from commit to production, measure how long each step takes, and automate the slowest or most error-prone step first.
- **Make the pipeline the only road to production.** If people can hand-deploy around it in an emergency, they will, and the pipeline will stop telling the truth. Make the emergency path go through the pipeline faster instead.
- **Record evidence per artifact.** Store which stages each candidate passed, keyed by digest. Releases and audits then read facts instead of opinions.
- **Decouple deploy from release.** Deploying code dark and turning it on with a toggle lets you release features on a launch date without a deployment on that date.
- **Keep the database in step.** Schema changes follow expand, migrate, contract across several releases. Never ship a migration that the currently running version cannot tolerate.
- **Watch the queue.** If green candidates wait days for approval, the batch size grows again. Measure lead time from commit to production.
- **Use the DORA metrics** (deployment frequency, lead time for changes, change failure rate, and time to restore service) to tell whether things are improving.

## Known uses

- The practice was named and codified by Jez Humble and David Farley in their 2010 book, drawing on work at ThoughtWorks.
- Etsy, Flickr, and many other web companies publicly described moving from infrequent releases to many deployments per day around 2009 to 2011.
- Facebook described its move from weekly to quasi-continuous web releases in "Rapid release at massive scale" (2017).
- Google's *Software Engineering at Google* devotes a chapter to continuous delivery, including its use of flags and progressive rollouts.
- Tools such as Spinnaker, Argo CD, GitLab CI/CD, GitHub Actions, and Azure Pipelines provide building blocks for continuous delivery pipelines.

## Related patterns

- [Continuous Integration](../continuous-integration/): the prerequisite; Continuous Delivery extends it from "the build works" to "the software is releasable."
- [Deployment Pipeline](../deployment-pipeline/): the central mechanism that turns commits into proven release candidates.
- [Continuous Deployment](../continuous-deployment/): removes the manual release decision so every passing change goes live.
- [Build Once, Deploy Many](../build-once-deploy-many/): guarantees that what you tested is what you release.
- [Feature Toggle](../feature-toggle/): separates deploying code from releasing features.
- [Blue-Green Deployment](../blue-green-deployment/): a zero-downtime release and rollback technique.
- [Expand and Contract](../expand-and-contract/): keeps schema changes compatible across releases.
- [Infrastructure as Code](../infrastructure-as-code/): keeps environments reproducible and alike.

## References and further reading

- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Jez Humble, continuousdelivery.com, including the principles and patterns pages. <https://continuousdelivery.com/>
- Martin Fowler, "ContinuousDelivery", martinfowler.com, 2013. <https://martinfowler.com/bliki/ContinuousDelivery.html>
- Nicole Forsgren, Jez Humble, and Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018. <https://itrevolution.com/product/accelerate/>
- DORA, "Capabilities: Continuous delivery". <https://dora.dev/capabilities/continuous-delivery/>
- Titus Winters, Tom Manshreck, and Hyrum Wright (editors), *Software Engineering at Google*, O'Reilly, 2020, chapter 24, "Continuous Delivery". <https://abseil.io/resources/swe-book/html/ch24.html>
- Chuck Rossi, "Rapid release at massive scale", Engineering at Meta, 2017. <https://engineering.fb.com/2017/08/31/web/rapid-release-at-massive-scale/>
- Dave Farley, *Modern Software Engineering: Doing What Works to Build Better Software Faster*, Addison-Wesley, 2021.
- Microsoft, "What is Continuous Delivery?", Microsoft Learn. <https://learn.microsoft.com/en-us/devops/deliver/what-is-continuous-delivery>
- Wikipedia, "Continuous delivery". <https://en.wikipedia.org/wiki/Continuous_delivery>
