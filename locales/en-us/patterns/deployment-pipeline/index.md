---
title: Deployment Pipeline
slug: deployment-pipeline
category: devops
kind: pattern
summary: An automated, staged path from commit to production that builds an artifact once and subjects it to progressively more expensive checks, rejecting it at the first failure.
aliases:
  - Build Pipeline
  - CI/CD Pipeline
  - Release Pipeline
tags:
  - devops
  - automation
  - release-engineering
  - testing
related:
  - continuous-integration
  - continuous-delivery
  - continuous-deployment
  - build-once-deploy-many
  - test-pyramid
  - smoke-test
  - infrastructure-as-code
  - gitops
---

# Deployment Pipeline

## Summary

A deployment pipeline is the automated manifestation of your process for getting software from version control into production. Each commit triggers a build that produces one immutable artifact, which then moves through a sequence of stages (fast unit tests, then acceptance tests, then performance and security checks, then deployment to environments) where each stage is more expensive and more production-like than the last. A candidate that fails any stage is rejected; one that passes them all is proven releasable.

## Also known as

Build Pipeline, CI/CD Pipeline, Release Pipeline. Humble and Farley use "deployment pipeline"; many tools say "pipeline" for any sequence of build jobs, including ones that stop well short of production. See also [CI/CD](https://en.wikipedia.org/wiki/CI/CD).

## Intent

Give every change fast, trustworthy feedback on whether it is fit for release, make the path to production visible and repeatable, and ensure that what reaches production is exactly the artifact that was tested.

## Problem

Consider an inventory service with a good unit test suite and a CI server that runs it on every push. Beyond that, things get murky. Acceptance tests run nightly against a shared environment, and when they fail nobody knows which of the day's 30 commits caused it. The performance suite runs "before big releases." Each environment gets its own build from the release branch, with environment-specific settings compiled in, so the binary in production has never actually been tested anywhere. Deployment to staging is a script on someone's laptop; deployment to production is a different script owned by operations.

Ask the team a simple question, "Can commit `a41c9e2` go to production?", and nobody can answer it without an afternoon of archaeology. Which tests ran against it? Which environment has it? Was it the same binary? The process exists, but only as tribal knowledge and scattered jobs, so it cannot give a clear verdict.

## Context and forces

- **Fast feedback and thorough feedback pull in opposite directions.** Developers need an answer in minutes; real confidence needs tests that take much longer.
- **The tested thing must be the shipped thing.** Rebuilding per environment can change dependencies, compiler flags, or configuration, which voids earlier test results.
- **Environments differ in cost.** Production-like environments are expensive and scarce; you cannot run every commit through all of them in parallel.
- **Visibility matters.** Developers, testers, operations, and managers all need to see where each change is and why it stopped.
- **Manual steps still have a place.** Exploratory testing, user acceptance, and some approvals involve people.
- **Pipelines are software too.** They need versioning, review, and maintenance, or they rot like any other code.

## Solution

Model the path to production as an explicit sequence of automated stages, triggered by each commit, operating on one artifact built at the start.

1. **Commit stage.** Compile, run fast unit tests and static analysis, and build the deployable artifact. This is the [Continuous Integration](../continuous-integration/) build. It should finish in minutes, because developers wait for it.
2. **Artifact repository.** Store the artifact with a unique version and a content digest. Every later stage fetches this artifact; nothing is rebuilt ([Build Once, Deploy Many](../build-once-deploy-many/)).
3. **Automated acceptance stage.** Deploy the artifact to a production-like test environment, using the production deployment mechanism, and run end-to-end and [acceptance tests](https://en.wikipedia.org/wiki/Acceptance_testing).
4. **Further automated stages** as needed: capacity and performance, security scanning, compatibility. These can run in parallel with each other.
5. **Manual stages** where they add value: exploratory testing or user acceptance on a candidate that has already passed the automated checks, pulled by testers when they are ready.
6. **Release stage.** Deploy the proven artifact to production, followed by a [Smoke Test](../smoke-test/). In [Continuous Delivery](../continuous-delivery/) this is a button; in [Continuous Deployment](../continuous-deployment/) it is automatic.

Two rules hold the structure together. First, a failure at any stage stops that candidate, and a newer commit will be tried instead. Second, each stage only accepts candidates that passed every earlier stage, so trust accumulates as the candidate moves right.

The participants are:

- **Version control**: the trigger and the source of truth, including the pipeline definition itself.
- **Stages**: units of verification, ordered from cheapest and fastest to most expensive and most production-like.
- **Artifact repository**: stores immutable, versioned artifacts.
- **Environments**: defined with [Infrastructure as Code](../infrastructure-as-code/) so they can be created and compared reliably.
- **Pipeline record**: the evidence of which candidate passed which stage, visible to everyone.

## Structure

```mermaid
flowchart LR
    VCS[Commit] --> Commit[Commit stage: compile, unit tests, build artifact]
    Commit --> Repo[(Artifact repository)]
    Repo --> Accept[Acceptance stage]
    Accept --> Perf[Performance stage]
    Accept --> Sec[Security stage]
    Perf --> UAT[Manual exploratory testing]
    Sec --> UAT
    UAT --> Prod[Production deploy and smoke test]
    Commit -.->|fail| Reject[Candidate rejected]
    Accept -.->|fail| Reject
    Perf -.->|fail| Reject
    Sec -.->|fail| Reject
```

Read left to right, each stage costs more and tells you more. The commit stage weeds out most bad changes cheaply, which is why it gates everything else and why the [Test Pyramid](../test-pyramid/) puts most tests there. Later stages run less often, sometimes on the newest candidate only, skipping intermediate ones. Stages that do not depend on each other run in parallel, so the pipeline is often a [directed acyclic graph](https://en.wikipedia.org/wiki/Directed_acyclic_graph) rather than a straight line. Every stage reads the same artifact from the repository.

## Example

Most teams express their pipeline in a CI tool's configuration format. The ideas are easier to see in plain TypeScript, and some teams do write their pipelines this way with programmable pipeline tools. This model defines stages with dependencies, builds the artifact once in the commit stage, passes its digest to every later stage, runs independent stages in parallel, and records evidence for each candidate.

```typescript
// pipeline/pipeline.ts
export interface Artifact {
  version: string;
  digest: string; // content hash; identifies exactly what was tested
}

export interface StageContext {
  commitSha: string;
  artifact?: Artifact;
}

export interface Stage {
  name: string;
  needs: string[];
  run(ctx: StageContext): Promise<Partial<StageContext> | void>;
}

export interface StageRecord {
  stage: string;
  status: "passed" | "failed" | "skipped";
  durationMs: number;
  error?: string;
}

export async function runPipeline(stages: Stage[], commitSha: string): Promise<StageRecord[]> {
  const ctx: StageContext = { commitSha };
  const records = new Map<string, StageRecord>();
  const pending = new Set(stages.map((s) => s.name));

  while (pending.size > 0) {
    const ready = stages.filter(
      (s) => pending.has(s.name) && s.needs.every((n) => records.get(n)?.status === "passed"),
    );
    const blocked = stages.filter(
      (s) => pending.has(s.name) && s.needs.some((n) => records.has(n) && records.get(n)!.status !== "passed"),
    );

    for (const stage of blocked) {
      records.set(stage.name, { stage: stage.name, status: "skipped", durationMs: 0 });
      pending.delete(stage.name);
    }
    if (ready.length === 0) {
      if (blocked.length === 0) throw new Error("Pipeline has a cycle or an unknown dependency");
      continue;
    }

    // Independent stages run in parallel.
    await Promise.all(
      ready.map(async (stage) => {
        pending.delete(stage.name);
        const started = performance.now();
        try {
          const output = await stage.run({ ...ctx });
          if (output) Object.assign(ctx, output);
          records.set(stage.name, { stage: stage.name, status: "passed", durationMs: performance.now() - started });
        } catch (error) {
          records.set(stage.name, {
            stage: stage.name,
            status: "failed",
            durationMs: performance.now() - started,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }),
    );
  }
  return stages.map((s) => records.get(s.name)!);
}
```

Here is the pipeline for the inventory service. The commit stage is the only one that builds anything. Every other stage uses `ctx.artifact`, and deployments go through one `deploy` function, so production is deployed exactly the way staging was.

```typescript
// pipeline/inventory-pipeline.ts
import { runPipeline, type Stage, type StageContext } from "./pipeline.js";
import { sh, buildImage, deploy, recordEvidence } from "./tasks.js";

function requireArtifact(ctx: StageContext) {
  if (!ctx.artifact) throw new Error("No artifact: the commit stage must run first");
  return ctx.artifact;
}

const stages: Stage[] = [
  {
    name: "commit",
    needs: [],
    async run(ctx) {
      await sh("npm ci && npx tsc --noEmit && npx vitest run --project unit");
      const artifact = await buildImage("inventory-api", ctx.commitSha); // the only build
      return { artifact };
    },
  },
  {
    name: "acceptance",
    needs: ["commit"],
    async run(ctx) {
      const artifact = requireArtifact(ctx);
      await deploy("acceptance", artifact);
      await sh("npx vitest run --project acceptance", { BASE_URL: "https://inventory.acceptance.internal" });
    },
  },
  {
    name: "performance",
    needs: ["acceptance"],
    async run(ctx) {
      await deploy("perf", requireArtifact(ctx));
      await sh("npx tsx perf/reserve-stock-load.ts --p99-budget-ms=250");
    },
  },
  {
    name: "security-scan",
    needs: ["commit"],
    async run(ctx) {
      await sh(`trivy image --exit-code 1 --severity HIGH,CRITICAL ${requireArtifact(ctx).digest}`);
    },
  },
  {
    name: "staging",
    needs: ["performance", "security-scan"],
    async run(ctx) {
      await deploy("staging", requireArtifact(ctx));
      await sh("npx vitest run --project smoke", { BASE_URL: "https://inventory.staging.internal" });
    },
  },
];

const commitSha = process.env.GIT_SHA!;
const records = await runPipeline(stages, commitSha);
await recordEvidence(commitSha, records); // what a release tool reads before deploying to production
console.table(records);
process.exitCode = records.every((r) => r.status === "passed") ? 0 : 1;
```

Notice that the security scan only needs the commit stage, so it runs alongside acceptance and performance. The evidence record answers the question from the problem section directly: for any commit, you can see which stages ran, which passed, and which artifact digest they tested.

## When to use

- You want [Continuous Delivery](../continuous-delivery/) or [Continuous Deployment](../continuous-deployment/); the pipeline is how either is implemented.
- Your release process involves several kinds of testing and several environments, and you need to know at a glance where each change stands.
- Production incidents have been traced to "the build in production was not the build we tested."
- Multiple teams or roles (development, testing, operations, security) need a shared, visible definition of "ready to release."
- Compliance requires evidence of what was tested and approved before each release.

## When to not use

- Libraries published to a package registry, where the "pipeline" is a build, a test run, and a publish step. A simple CI workflow with a release job is enough; do not invent environments that do not exist.
- Very early prototypes with no users, where a single commit build is all the feedback you need.
- As a substitute for fast feedback. Adding stages without keeping the commit stage short turns the pipeline into a slow queue and pushes developers back to batching changes.
- When the same artifact cannot be promoted because environment-specific values are compiled in. Fix that first by moving configuration out of the build ([Externalized Configuration](../externalized-configuration/)); otherwise the pipeline proves less than it appears to.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Fast feedback from the commit stage, thorough feedback from later stages | Building and maintaining the pipeline is ongoing engineering work |
| What reaches production is exactly what was tested | Needs production-like environments, which cost money |
| Every change's status and history are visible | Slow or flaky later stages create queues and erode trust |
| Deployment is rehearsed in every environment before production | Pipeline definitions in tool-specific formats can lock you into a vendor |
| Produces an audit trail of evidence for each release | Long pipelines tempt teams to skip stages "just this once" |

The central tension is between speed of feedback and depth of confidence. Put everything in one stage and developers wait an hour per commit; put too little in the pipeline and green means little. The staged design resolves it by ordering checks from cheap to expensive and by making the early, fast stage reject most bad changes. The ongoing work is to keep each stage honest (no flaky tests, no skipped checks) and fast enough that the whole thing stays the easiest road to production.

## Implementation notes

- **Keep the pipeline definition in version control** next to the code it builds, and review changes to it like any other code.
- **Fail fast, but report everything.** Stop promoting a failed candidate immediately, while still publishing logs and test reports so the cause is easy to find.
- **Later stages pick the newest candidate.** If acceptance tests take 30 minutes and five commits arrive meanwhile, test the newest one next instead of queueing all five.
- **Deploy with the same mechanism everywhere.** If production uses a different script, the pipeline never tested your deployment.
- **Treat pipeline speed as a product metric.** Track lead time from commit to production and the duration of each stage.
- **Make it visible.** A shared view of which commit is in which stage prevents "is it deployed yet?" conversations.
- **Variations.** In [GitOps](../gitops/), the release stage writes the new artifact version to a configuration repository, and an agent in the cluster applies it. The pipeline idea is unchanged; only the last step's mechanism differs.

## Known uses

- Humble and Farley described the deployment pipeline in detail in *Continuous Delivery* (2010), building on their earlier paper with Chris Read, "The Deployment Production Line" (2006), which grew out of ThoughtWorks projects.
- GoCD, created at ThoughtWorks, was designed around deployment pipelines with explicit stages and artifact promotion.
- Jenkins Pipeline, GitLab CI/CD pipelines, GitHub Actions workflows, and Azure Pipelines all express stages and dependencies as code.
- Spinnaker, created at Netflix, models multi-stage delivery pipelines with deployment strategies such as canary and red/black (blue-green).

## Related patterns

- [Continuous Integration](../continuous-integration/): the commit stage of the pipeline.
- [Continuous Delivery](../continuous-delivery/): the discipline the pipeline implements; the pipeline is its central mechanism.
- [Continuous Deployment](../continuous-deployment/): a pipeline whose release stage runs automatically.
- [Build Once, Deploy Many](../build-once-deploy-many/): the rule that every stage uses the same artifact.
- [Test Pyramid](../test-pyramid/): guides which tests go in which stage.
- [Smoke Test](../smoke-test/): the quick check after each deployment stage.
- [Infrastructure as Code](../infrastructure-as-code/): keeps pipeline environments reproducible.
- [GitOps](../gitops/): a variation of the release stage driven by a configuration repository.

## References and further reading

- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010, chapter 5, "Anatomy of the Deployment Pipeline". <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Martin Fowler, "DeploymentPipeline", martinfowler.com, 2013. <https://martinfowler.com/bliki/DeploymentPipeline.html>
- Jez Humble, "Patterns", continuousdelivery.com. <https://continuousdelivery.com/implementing/patterns/>
- Dave Farley, *Continuous Delivery Pipelines: How to Build Better Software Faster*, self-published, 2021.
- DORA, "Capabilities: Deployment automation". <https://dora.dev/capabilities/deployment-automation/>
- Jenkins documentation, "Pipeline". <https://www.jenkins.io/doc/book/pipeline/>
- GitLab documentation, "CI/CD pipelines". <https://docs.gitlab.com/ci/pipelines/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 8, "Release Engineering". <https://sre.google/sre-book/release-engineering/>
- Jez Humble, Chris Read, and Dan North, "The Deployment Production Line", Proceedings of the Agile 2006 Conference, IEEE, 2006.
- Wikipedia, "Continuous delivery" (the "Deployment pipeline" article redirects there). <https://en.wikipedia.org/wiki/Continuous_delivery>
