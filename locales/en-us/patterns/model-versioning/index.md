---
title: Model Versioning
slug: model-versioning
category: ai-and-ml
kind: pattern
summary: Treat every trained model as an immutable, numbered release with recorded lineage, and serve versions side by side so clients and operators can choose, compare, and roll back.
aliases:
  - Versioned Model Endpoints
  - Model Registry
tags:
  - mlops
  - deployment
  - reproducibility
  - backward-compatibility
related:
  - ml-pipeline
  - continued-model-evaluation
  - stateless-serving-function
  - api-versioning
  - semantic-versioning
  - canary-release
  - checkpoints
  - build-once-deploy-many
---

# Model Versioning

## Summary

Model Versioning gives every trained model an immutable identifier, records exactly what produced it (code, data, features, hyperparameters), and deploys versions as separate, addressable endpoints or aliases. Clients that depend on a model's behavior pin a version; everyone else follows a moving alias such as `production`. Replacing a model becomes a release you can compare, stage, and roll back, instead of an overwrite of a file in a bucket.

## Also known as

Versioned Model Endpoints; Model Registry (strictly, the registry is the store that makes the pattern practical, but many teams use the two names interchangeably).

## Intent

Let a model evolve through retraining and redesign without breaking the applications that consume its predictions, and make any prediction traceable to the exact model, and therefore the exact data and code, that produced it.

## Problem

Imagine a payments company with a fraud-scoring model. The checkout service calls `POST /fraud/score` and blocks any transaction scoring above 0.8. The risk analytics team reads the same scores into dashboards, and a chargeback service uses them to decide which disputes to contest.

The data science team retrains the model every week on fresh transactions, uploads the result to `s3://models/fraud/latest/model.onnx`, and restarts the serving pods. One Tuesday they ship a redesign: a new architecture with calibrated probabilities. The new model is better by every offline metric, but its scores are distributed differently. A score of 0.8 used to mean "top 0.5 percent riskiest"; now it means "top 3 percent". Checkout starts declining six times as many legitimate cards. Nobody changed a line of checkout code, and nothing in the API contract changed: same URL, same JSON shape, same number between 0 and 1.

The incident review uncovers worse problems. The team cannot say which model scored a specific disputed transaction last month, because `latest` has been overwritten four times since. They cannot roll back, because the previous artifact is gone. They cannot reproduce last month's model either, because the training query read from a table that has since been updated. And the analytics team's month-over-month fraud chart has a step change that nobody can explain.

The root cause is that a [machine learning](https://en.wikipedia.org/wiki/Machine_learning) model is a release artifact whose behavior is part of its contract, and it was being managed like a mutable configuration file.

## Context and forces

- **Models change far more often than application code.** Retraining on new data can happen daily or weekly, and each run produces a new artifact with subtly different behavior.
- **Behavior is the contract, not only the schema.** Two models can share an input and output schema while differing in score calibration, label set, or the meaning of a threshold. Consumers often encode assumptions about that behavior.
- **Consumers move at different speeds.** A dashboard can tolerate a new model today; a regulated credit decision may need sign-off before switching.
- **Reproducibility and audit.** Regulators, customers, and your own debugging need to know which model made a decision and how it was built.
- **Fast rollback.** When a new model misbehaves in production, you want the previous one back in seconds, not after a retrain.
- **Cost of running many versions.** Each live version consumes memory, compute, and operational attention.
- **Training-serving skew.** A model is only valid with the feature transformations it was trained with, so the model version and the feature code version must travel together.

## Solution

Treat each trained model like a build artifact in a [Build Once, Deploy Many](../build-once-deploy-many/) pipeline. Every training run that produces a deployable model registers a new, immutable version, and the serving layer can load several versions at once.

The participants are:

- **Model artifact**: the serialized model (weights, graph, preprocessing), stored immutably and identified by a content hash.
- **Model version record**: metadata about one artifact: a version number, the artifact URI and hash, the training code commit, the dataset snapshot, the feature schema version, hyperparameters, evaluation metrics, and the output contract (label set, score semantics). This is the model's [data lineage](https://en.wikipedia.org/wiki/Data_lineage).
- **Model registry**: the store of version records, plus named aliases or stages (`staging`, `production`, `champion`) that point at specific versions. Moving an alias is how you promote or roll back.
- **Serving layer**: loads one or more versions and exposes them at version-specific endpoints (`/fraud/v3/score`) and alias endpoints (`/fraud/production/score`). Every response carries the version that produced it.
- **Consumers**: either pin a version, accepting responsibility for migrating later, or follow an alias, accepting that behavior may change under them within an agreed compatibility promise.

The key decision is what counts as a new *major* version. Lakshmanan, Robinson, and Munn draw the line roughly here: a change that alters what the model means to its consumers (a new output format, a different label set) calls for a new model or endpoint, while an update that keeps the contract, such as a retrain on fresh data, becomes a new version that clients can adopt when ready. Recalibrated scores belong on the breaking side, as the incident above shows. Borrowing from [Semantic Versioning](../semantic-versioning/) makes this explicit: the major number tracks the consumer contract, the minor number tracks retrains, and the registry records both.

## Structure

```mermaid
flowchart LR
    P[ML Pipeline run] -->|register artifact + lineage| R[(Model Registry)]
    R -->|production alias: v3.4| S[Serving layer]
    R -->|staging alias: v4.0| S
    S --> V2[fraud v2.9]
    S --> V3[fraud v3.4]
    S --> V4[fraud v4.0]
    C1[Checkout: pinned v3] --> S
    C2[Dashboards: follows production] --> S
    C3[Shadow evaluator: staging] --> S
```

An [ML Pipeline](../ml-pipeline/) run trains and evaluates a model and registers it with its lineage. The registry assigns a version and records aliases. The serving layer loads every version that is pinned or aliased, so checkout keeps calling major version 3 while dashboards follow `production`, and an evaluator sends mirrored traffic to the `staging` candidate. Promotion is a registry update, not a redeploy, and every prediction is tagged with the version that made it.

## Example

The TypeScript below shows the application side: a registry with immutable version records and aliases, and a scoring router that resolves a pinned major version or an alias, invokes the loaded model, and stamps the version on the response. Training and artifact storage are outside the snippet.

```typescript
import { createHash } from "node:crypto";

export interface ModelVersion {
  readonly name: string;            // "fraud"
  readonly major: number;           // consumer contract
  readonly minor: number;           // retrain within the contract
  readonly artifactUri: string;     // immutable location, never overwritten
  readonly artifactSha256: string;
  readonly trainingCommit: string;
  readonly datasetSnapshot: string; // for example a table snapshot id
  readonly featureSchema: string;   // must match the serving feature code
  readonly outputContract: string;  // "calibrated-probability", "raw-score", ...
  readonly metrics: Readonly<Record<string, number>>;
  readonly registeredAt: Date;
}

export type Alias = "staging" | "production";

export class ModelRegistry {
  private readonly versions = new Map<string, ModelVersion>();
  private readonly aliases = new Map<string, string>(); // "fraud:production" -> "fraud@3.4"

  register(input: Omit<ModelVersion, "minor" | "registeredAt">, artifact: Uint8Array): ModelVersion {
    const hash = createHash("sha256").update(artifact).digest("hex");
    if (hash !== input.artifactSha256) throw new Error("artifact hash does not match record");

    const sameMajor = [...this.versions.values()].filter(
      (v) => v.name === input.name && v.major === input.major,
    );
    if (sameMajor.some((v) => v.outputContract !== input.outputContract)) {
      throw new Error(`output contract changed: register as major ${input.major + 1}`);
    }
    const minor = sameMajor.reduce((max, v) => Math.max(max, v.minor + 1), 0);
    const version: ModelVersion = Object.freeze({ ...input, minor, registeredAt: new Date() });
    this.versions.set(key(version), version);
    return version;
  }

  setAlias(name: string, alias: Alias, major: number, minor: number): void {
    const target = `${name}@${major}.${minor}`;
    if (!this.versions.has(target)) throw new Error(`unknown version ${target}`);
    this.aliases.set(`${name}:${alias}`, target);
  }

  resolve(name: string, selector: Alias | { major: number }): ModelVersion {
    if (typeof selector === "string") {
      const target = this.aliases.get(`${name}:${selector}`);
      const version = target ? this.versions.get(target) : undefined;
      if (!version) throw new Error(`no ${selector} version for ${name}`);
      return version;
    }
    // A pinned major follows the latest minor inside that contract.
    const candidates = [...this.versions.values()]
      .filter((v) => v.name === name && v.major === selector.major)
      .sort((a, b) => b.minor - a.minor);
    if (candidates.length === 0) throw new Error(`no ${name} v${selector.major}`);
    return candidates[0];
  }
}

const key = (v: Pick<ModelVersion, "name" | "major" | "minor">) => `${v.name}@${v.major}.${v.minor}`;

export interface Transaction {
  id: string;
  amountCents: number;
  merchantCategory: string;
  cardAgeDays: number;
}

export interface LoadedModel {
  predict(features: Float32Array): Promise<number>;
}

export interface ScoreResponse {
  transactionId: string;
  score: number;
  modelVersion: string;  // always returned, always logged
  outputContract: string;
}

export class FraudScoringService {
  constructor(
    private readonly registry: ModelRegistry,
    private readonly loaded: Map<string, LoadedModel>, // keyed by "fraud@3.4"
    private readonly featurize: (schema: string, tx: Transaction) => Float32Array,
  ) {}

  async score(tx: Transaction, selector: Alias | { major: number }): Promise<ScoreResponse> {
    const version = this.registry.resolve("fraud", selector);
    const model = this.loaded.get(key(version));
    if (!model) throw new Error(`${key(version)} is registered but not loaded`);

    const features = this.featurize(version.featureSchema, tx); // features match the model
    const score = await model.predict(features);
    return { transactionId: tx.id, score, modelVersion: key(version), outputContract: version.outputContract };
  }
}
```

Usage at the HTTP edge maps URL segments to selectors, so `/fraud/v3/score` pins a contract and `/fraud/production/score` follows the alias:

```typescript
function parseSelector(segment: string): Alias | { major: number } {
  if (segment === "production" || segment === "staging") return segment;
  const match = /^v(\d+)$/.exec(segment);
  if (!match) throw new Error(`bad model selector "${segment}"`);
  return { major: Number(match[1]) };
}

// Checkout pins v3 because its 0.8 threshold was tuned against v3 scores.
const result = await scoring.score(transaction, parseSelector("v3"));
auditLog.write({ ...result, decidedAt: new Date().toISOString() });

// Promotion after evaluation is an alias move; rollback is the same call with the old version.
registry.setAlias("fraud", "production", 4, 0);

declare const scoring: FraudScoringService;
declare const transaction: Transaction;
declare const auditLog: { write(entry: object): void };
declare const registry: ModelRegistry;
```

Three details matter. The registry refuses to register a new contract under an existing major version, which is exactly the mistake from the incident. The feature schema travels with the version, so the right transformation is always applied. And the version string goes into every response and audit record, so "which model decided this?" is a lookup.

## When to use

- More than one application consumes a model's predictions, and they cannot all migrate on the same day.
- Consumers encode assumptions about score semantics, such as thresholds, label sets, or ranking positions.
- You must explain or audit past decisions: credit, fraud, medical triage, content moderation, hiring.
- You retrain regularly and need fast rollback when a new model underperforms in production.
- You want to compare candidates on live traffic with [A/B testing](https://en.wikipedia.org/wiki/A/B_testing), shadow traffic, or a [Canary Release](../canary-release/).

## When to not use

- A one-off analysis or notebook model whose predictions are consumed once and never served.
- A single internal consumer that is deployed together with the model in one release unit; a version tag in the build is enough, without parallel endpoints.
- Models that are cheap to recompute and whose outputs nobody persists or audits, such as a throwaway autocomplete ranking in a prototype.
- As a substitute for monitoring. Keeping old versions around does not tell you when the current one degrades; that is [Continued Model Evaluation](../continued-model-evaluation/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Consumers upgrade on their own schedule | Every live version costs memory, compute, and on-call attention |
| Rollback is an alias move measured in seconds | Old major versions linger unless you enforce a deprecation policy |
| Any prediction can be traced to its code, data, and features | Lineage capture needs discipline across training and data tooling |
| Enables shadow, canary, and A/B comparison of models | Deciding what is "breaking" for a model's behavior is a judgment call |
| Supports audit and regulatory explanation | Pinned consumers can silently fall behind on accuracy and fairness fixes |

The central tension is between stability for consumers and freshness of the model. Pinning protects downstream thresholds and business rules, but it also locks consumers out of improvements, and a stale fraud model is its own kind of incident. Resolve it with an explicit contract: say what a minor version may change (accuracy on fresh data, within a documented calibration tolerance) and what requires a new major version, publish deprecation dates for old majors, and give consumers a staging alias so they can test the next major before they must adopt it.

## Implementation notes

- **Never overwrite an artifact.** Use [content-addressable storage](https://en.wikipedia.org/wiki/Content-addressable_storage) or write-once paths, and verify the hash at load time.
- **Version the whole bundle.** A model is useless without its preprocessing, vocabulary files, and feature definitions. Package them together, or record the exact versions of each, ideally from a [Feature Store](../feature-store/).
- **Distinguish model versions from API versions.** [API Versioning](../api-versioning/) governs the request and response shape. Model Versioning governs the behavior behind it. You often need both, and a new model major does not always require a new API version.
- **Distinguish versions from checkpoints.** [Checkpoints](../checkpoints/) are intermediate training snapshots for resuming and selecting epochs; only the one you ship becomes a registered version.
- **Return and log the version.** Put it in a response header or body, and in every prediction log, so monitoring can slice metrics by version.
- **Automate registration.** Versions should be registered by the [ML Pipeline](../ml-pipeline/) with lineage captured automatically, never by hand uploads.
- **Gate promotion on evaluation.** Move the `production` alias only after offline metrics, fairness checks, and a shadow or canary phase pass.
- **Retire deliberately.** Track which consumers call each major version, warn them, and unload versions nobody calls.

## Known uses

- MLflow Model Registry provides versioned registered models, aliases, and lineage back to training runs.
- TensorFlow Serving loads multiple versions of a model and lets clients request a specific version or a labeled one.
- Amazon SageMaker Model Registry groups model versions into model packages with approval status.
- Azure Machine Learning registers models with automatic version numbers and lineage to jobs and datasets.
- Uber's Michelangelo platform stores every trained model with its configuration, data, and evaluation results, and lets teams deploy and compare versions.

## Related patterns

- [ML Pipeline](../ml-pipeline/): produces and registers each version with its lineage.
- [Continued Model Evaluation](../continued-model-evaluation/): watches live versions and decides when a new one is needed.
- [Stateless Serving Function](../stateless-serving-function/): the serving shape that hosts versioned endpoints.
- [API Versioning](../api-versioning/): versions the interface; Model Versioning versions the behavior behind it.
- [Semantic Versioning](../semantic-versioning/): the numbering convention borrowed to signal contract changes.
- [Canary Release](../canary-release/): how a new version earns the `production` alias with limited exposure.
- [Checkpoints](../checkpoints/): training-time snapshots, distinct from released versions.
- [Build Once, Deploy Many](../build-once-deploy-many/): the same immutability discipline applied to ordinary build artifacts.

## References and further reading

- Valliappa Lakshmanan, Sara Robinson, and Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, chapter 6, "Reproducibility Design Patterns", which covers Model Versioning. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- D. Sculley et al., "Hidden Technical Debt in Machine Learning Systems", Advances in Neural Information Processing Systems 28 (NeurIPS), 2015. <https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html>
- Danilo Sato, Arif Wider, and Christoph Windheuser, "Continuous Delivery for Machine Learning", martinfowler.com, 2019. <https://martinfowler.com/articles/cd4ml.html>
- Google Cloud, "MLOps: Continuous delivery and automation pipelines in machine learning", Cloud Architecture Center. <https://cloud.google.com/architecture/mlops-continuous-delivery-and-automation-pipelines-in-machine-learning>
- MLflow documentation, "MLflow Model Registry". <https://mlflow.org/docs/latest/ml/model-registry/>
- TensorFlow documentation, "TensorFlow Serving Configuration". <https://www.tensorflow.org/tfx/serving/serving_config>
- Amazon Web Services, "Model Registration Deployment with Model Registry", Amazon SageMaker AI Developer Guide. <https://docs.aws.amazon.com/sagemaker/latest/dg/model-registry.html>
- Microsoft, "MLOps model management with Azure Machine Learning", Microsoft Learn. <https://learn.microsoft.com/en-us/azure/machine-learning/concept-model-management-and-deployment>
- Tom Preston-Werner, "Semantic Versioning 2.0.0". <https://semver.org/>
- Wikipedia, "MLOps". <https://en.wikipedia.org/wiki/MLOps>
