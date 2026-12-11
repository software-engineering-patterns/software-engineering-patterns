---
title: Build Once, Deploy Many
slug: build-once-deploy-many
category: devops
kind: pattern
summary: Build each version into a single immutable artifact exactly once, then promote that same artifact through every environment, supplying environment differences as runtime configuration.
aliases:
  - Only Build Your Binaries Once
  - Artifact Promotion
tags:
  - devops
  - continuous-delivery
  - deployment
  - supply-chain
related:
  - deployment-pipeline
  - continuous-delivery
  - externalized-configuration
  - immutable-infrastructure
  - gitops
  - semantic-versioning
  - fail-fast
  - secrets-management
---

# Build Once, Deploy Many

## Summary

Build Once, Deploy Many means compiling and packaging a given commit into one artifact, identifying it immutably (by a content digest or unique version), and deploying that exact artifact to testing, staging, and production. Nothing is rebuilt per environment. Whatever differs between environments, such as database URLs or feature settings, is supplied at deploy time or run time, never baked into the build.

## Also known as

"Only build your binaries once", the name Jez Humble and David Farley use for the practice in *Continuous Delivery*. Also artifact promotion, or "promote, don't rebuild".

## Intent

Guarantee that the artifact running in production is byte-for-byte the one that passed every earlier test stage, so that test results actually apply to what you release.

## Problem

An invoicing team has a pipeline with three branches: `develop`, `release`, and `main`. Each branch builds its own Docker image when it changes, tagged with the environment name: `invoicing:staging`, `invoicing:prod`. The staging build sets `NODE_ENV=staging` and bundles a staging configuration file; the production build bundles a production one.

A release passes a week of testing in staging. On release day, the team merges to `main`, the production build runs, and the deployment succeeds. Within an hour, PDF generation fails for every customer. Investigation shows that between the staging build and the production build, a transitive dependency published a new minor version with a breaking change, and the production build picked it up because the lock file was not respected in that build step. The image in production had never been tested. Neither had the production configuration file, which contained a typo in a queue name.

The team tested one thing and shipped another. Every rebuild is an opportunity for a different compiler, base image, dependency resolution, or build flag to change the output, and every environment-specific build bakes in configuration that only gets exercised in that environment.

## Context and forces

- **Builds are not reliably reproducible.** Floating dependency versions, base image updates, timestamps, and build-machine differences change outputs. [Reproducible builds](https://en.wikipedia.org/wiki/Reproducible_builds) are possible but take deliberate effort.
- **Testing is evidence about a specific artifact.** A passed test says nothing about a different binary built later from the same commit.
- **Environments legitimately differ.** Hostnames, credentials, capacity settings, and third-party endpoints are not the same in staging and production.
- **Speed matters.** Rebuilding for each environment wastes pipeline time, sometimes many minutes per stage.
- **Traceability is required.** Incident responders and auditors need to go from a running process to the exact commit and build that produced it.
- **Secrets must not be in artifacts.** Anything baked into an image is readable by anyone who can pull it.

## Solution

Split the delivery process into three distinct steps, as the [Twelve-Factor App](https://12factor.net/build-release-run) methodology calls them: build, release, and run. The build step turns a commit into an artifact once. The release step combines that artifact with an environment's configuration. The run step executes the release.

The build happens at the start of the [Deployment Pipeline](../deployment-pipeline/), right after [Continuous Integration](../continuous-integration/) checks. The artifact is published to a repository and identified immutably: a container image digest such as `sha256:3f1c...`, or a version number that the repository refuses to overwrite. Every later stage, from integration tests to production, pulls that identifier. Promotion between stages means recording that the artifact passed a stage and allowing the next stage to deploy it; it never means rebuilding.

The application is written to read environment-specific values at startup through [Externalized Configuration](../externalized-configuration/), validates them, and refuses to start if they are wrong. Secrets come from a secret store at runtime.

The participants are:

- **Build stage**: compiles, packages, and tags the artifact once per commit.
- **Artifact repository**: stores artifacts immutably; examples include container registries and [binary repository managers](https://en.wikipedia.org/wiki/Binary_repository_manager).
- **Artifact identifier**: a content digest or unique version, recorded with the source commit and build metadata.
- **Promotion record**: evidence that a given artifact passed a given stage, often a signed attestation.
- **Environment configuration**: per-environment values supplied at deploy or run time.
- **Deployment stages**: each pulls the same artifact by identifier and combines it with its own configuration.

## Structure

```mermaid
flowchart LR
    Commit[Commit abc123] --> Build[Build once]
    Build --> Repo[(Artifact repository: digest sha256:3f1c)]
    Repo --> Test[Test env]
    Repo --> Stage[Staging]
    Repo --> Prod[Production]
    CfgT[Test config] --> Test
    CfgS[Staging config] --> Stage
    CfgP[Production config and secrets] --> Prod
    Test -->|attest: passed| Repo
    Stage -->|attest: passed| Repo
```

One commit produces one artifact. Each environment pulls the same digest and supplies its own configuration. Each stage that passes records an attestation against the digest, and the next stage checks those attestations before deploying. Production therefore runs exactly the bytes that test and staging validated, combined with configuration that is the only intended difference.

## Example

Two pieces of TypeScript make this work. First, the application loads all environment-specific settings at startup and fails fast if anything is missing or malformed, so a configuration mistake is caught when the release starts instead of when the first invoice is generated.

```typescript
export interface InvoicingConfig {
  environment: "test" | "staging" | "production";
  databaseUrl: URL;
  invoiceQueueName: string;
  pdfServiceUrl: URL;
  maxInvoiceLines: number;
}

export class ConfigError extends Error {
  constructor(problems: string[]) {
    super(`Invalid configuration:\n  - ${problems.join("\n  - ")}`);
    this.name = "ConfigError";
  }
}

export function loadConfig(env: Record<string, string | undefined>): InvoicingConfig {
  const problems: string[] = [];

  const required = (key: string): string => {
    const value = env[key]?.trim();
    if (!value) problems.push(`${key} is required`);
    return value ?? "";
  };
  const url = (key: string): URL => {
    const raw = required(key);
    try {
      return new URL(raw);
    } catch {
      if (raw) problems.push(`${key} is not a valid URL`);
      return new URL("http://invalid.local");
    }
  };

  const environment = required("APP_ENV");
  if (environment && !["test", "staging", "production"].includes(environment)) {
    problems.push(`APP_ENV must be test, staging, or production, got "${environment}"`);
  }

  const maxLines = Number(env["MAX_INVOICE_LINES"] ?? "500");
  if (!Number.isInteger(maxLines) || maxLines <= 0) problems.push("MAX_INVOICE_LINES must be a positive integer");

  const config: InvoicingConfig = {
    environment: environment as InvoicingConfig["environment"],
    databaseUrl: url("DATABASE_URL"),
    invoiceQueueName: required("INVOICE_QUEUE_NAME"),
    pdfServiceUrl: url("PDF_SERVICE_URL"),
    maxInvoiceLines: maxLines,
  };

  if (problems.length > 0) throw new ConfigError(problems);
  return config;
}

// At startup: the same image reads different values in each environment.
const config = loadConfig(process.env);
console.info(JSON.stringify({ event: "startup", environment: config.environment, build: process.env.BUILD_DIGEST }));
```

Second, the promotion step in the pipeline deploys by digest and refuses any artifact that has not passed the earlier stages. It has no build step at all.

```typescript
export type Stage = "test" | "staging" | "production";

const prerequisites: Record<Stage, Stage[]> = {
  test: [],
  staging: ["test"],
  production: ["test", "staging"],
};

export interface Attestation {
  digest: string;
  stage: Stage;
  passed: boolean;
  pipelineRunId: string;
}

export interface ArtifactRepository {
  exists(image: string, digest: string): Promise<boolean>;
  attestations(digest: string): Promise<Attestation[]>;
  attest(attestation: Attestation): Promise<void>;
}

export interface Deployer {
  deploy(stage: Stage, imageRef: string): Promise<void>;
  smokeTest(stage: Stage): Promise<boolean>;
}

export async function promote(
  image: string,
  digest: string,
  target: Stage,
  runId: string,
  repo: ArtifactRepository,
  deployer: Deployer,
): Promise<void> {
  if (!/^sha256:[0-9a-f]{64}$/.test(digest)) {
    throw new Error(`Refusing mutable reference "${digest}"; promote by content digest`);
  }
  if (!(await repo.exists(image, digest))) throw new Error(`${image}@${digest} is not in the repository`);

  const passed = new Set((await repo.attestations(digest)).filter((a) => a.passed).map((a) => a.stage));
  const missing = prerequisites[target].filter((s) => !passed.has(s));
  if (missing.length > 0) {
    throw new Error(`${digest} has not passed: ${missing.join(", ")}`);
  }

  await deployer.deploy(target, `${image}@${digest}`);
  const healthy = await deployer.smokeTest(target);
  await repo.attest({ digest, stage: target, passed: healthy, pipelineRunId: runId });
  if (!healthy) throw new Error(`Smoke tests failed in ${target} for ${digest}`);
}

// Pipeline usage: the digest came from the single build stage earlier in this run.
await promote(
  "registry.example.com/invoicing",
  "sha256:3f1c9a0e7b6d5c4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f",
  "production",
  "run-8812",
  artifactRepo,
  kubernetesDeployer,
);

declare const artifactRepo: ArtifactRepository;
declare const kubernetesDeployer: Deployer;
```

With this in place, the release-day failure in the problem cannot happen. The production deployment uses the digest that passed staging, so the dependency is the one that was tested. The queue name typo is in configuration, and the fail-fast loader reports it the moment the new version starts, typically during a [Rolling Deployment](../rolling-deployment/) or [Canary Release](../canary-release/) that stops before any customer is affected.

## When to use

- You have more than one environment between a commit and production, and test results in earlier environments are meant to justify releasing.
- Your builds are not fully reproducible, which is nearly always the case unless you have invested heavily in it.
- You need traceability from a running artifact back to its commit, build, and test evidence.
- Pipelines are slow and rebuilding per stage wastes time.
- You are adopting [Continuous Delivery](../continuous-delivery/), where every commit should be a release candidate.

## When to not use

- When the target platforms genuinely need different binaries (for example, separate builds for different processor architectures or operating systems). Build once per target, then promote each of those artifacts.
- For mobile app store releases where the store re-signs or repackages the build; apply the principle up to the store submission and accept the store's step.
- When configuration truly must be compiled in, such as some embedded firmware. Prefer a single build with a configuration partition if the hardware allows it; otherwise test each variant on its own.
- If environment-specific behavior is implemented as `if (env === "production")` branches scattered through the code. Fix that first; otherwise the same artifact behaves differently in ways tests never saw.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Production runs exactly what was tested | Requires discipline to keep configuration out of builds |
| Faster pipelines: one build, many deploys | Applications must load and validate configuration at runtime |
| Clear traceability from digest to commit and evidence | Artifact repositories need retention policies and access control |
| Rollback is redeploying a known earlier digest | Frontend bundles that inline environment values need extra work |
| Enables signing and supply-chain attestations | Configuration itself becomes a new thing to test and version |

The central tension is between convenience at build time and confidence at release time. Baking configuration into the build is convenient: one file, one place, no runtime loading. But it means every environment gets a different artifact, and test evidence stops transferring. Build Once, Deploy Many moves environment differences to the edge of the system, where they are explicit and small. The cost is a little more runtime plumbing; the gain is that "it passed staging" finally means something about production.

## Implementation notes

- **Promote by digest, not tag.** Tags like `latest` or `staging` are mutable pointers. Record and deploy content digests; use tags only as human-friendly labels.
- **Make the repository immutable.** Configure the registry or package repository to reject overwriting an existing version.
- **Record build metadata.** Embed or attach the commit SHA, build time, and pipeline run ID. Expose them through a version endpoint and logs.
- **Sign and attest.** Supply-chain frameworks such as SLSA (Supply-chain Levels for Software Artifacts) and tools such as Sigstore let you sign artifacts and record provenance, so deployments can verify where an artifact came from.
- **Handle frontend builds.** Single-page applications often inline environment values at build time. Instead, serve a small runtime configuration file or inject values into the HTML at deploy time.
- **Version configuration separately.** Configuration changes are changes too. Keep them in version control, review them, and deploy them through the same stages, often with [GitOps](../gitops/).
- **Keep secrets out.** Load them at runtime from a secret store; see [Secrets Management](../secrets-management/).
- **Relation to Immutable Infrastructure.** [Immutable Infrastructure](../immutable-infrastructure/) applies the same rule to whole server images: build once, test, and replace rather than modify. Build Once, Deploy Many is about the application artifact and its journey through environments.
- **Version numbers are for humans.** [Semantic Versioning](../semantic-versioning/) communicates compatibility, but the digest is what guarantees identity.

## Known uses

- Container registries such as Docker Hub, Amazon ECR, and Azure Container Registry address images by content digest and support tag immutability settings.
- Binary repository managers such as JFrog Artifactory and Sonatype Nexus support promoting artifacts between repositories without rebuilding.
- Kubernetes deployments can reference images by digest (`image@sha256:...`), so the manifest pins the exact bytes.
- The SLSA framework defines provenance requirements that make promoted artifacts verifiable.

## Related patterns

- [Deployment Pipeline](../deployment-pipeline/): the pipeline whose first stage builds the artifact and whose later stages promote it.
- [Continuous Delivery](../continuous-delivery/): relies on this practice so that every candidate is tested as released.
- [Externalized Configuration](../externalized-configuration/): the application-side enabler that keeps environment values out of the artifact.
- [Immutable Infrastructure](../immutable-infrastructure/): the same build-once discipline applied to server images.
- [GitOps](../gitops/): promotion by pull request that moves a digest from one environment's declaration to the next.
- [Fail Fast](../fail-fast/): validate configuration at startup so mistakes surface on deploy.
- [Semantic Versioning](../semantic-versioning/): human-readable versions on top of immutable identifiers.
- [Secrets Management](../secrets-management/): where credentials come from instead of the artifact.

## References and further reading

- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. Chapter 5, "Anatomy of the Deployment Pipeline", describes "Only Build Your Binaries Once". <https://martinfowler.com/books/continuousDelivery.html>
- Adam Wiggins, *The Twelve-Factor App*, "V. Build, release, run". <https://12factor.net/build-release-run>
- Adam Wiggins, *The Twelve-Factor App*, "III. Config". <https://12factor.net/config>
- Jez Humble, continuousdelivery.com. <https://continuousdelivery.com/>
- Nicole Forsgren, Jez Humble, and Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018. <https://itrevolution.com/product/accelerate/>
- SLSA, "Supply-chain Levels for Software Artifacts" specification. <https://slsa.dev/spec/v1.0/>
- Sigstore documentation. <https://docs.sigstore.dev/>
- Kief Morris, "ImmutableServer", martinfowler.com, 2013. <https://martinfowler.com/bliki/ImmutableServer.html>
