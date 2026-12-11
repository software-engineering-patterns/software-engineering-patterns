---
title: ML Pipeline
slug: ml-pipeline
category: ai-and-ml
kind: pattern
summary: Express data preparation, training, evaluation, and registration as a versioned graph of containerized, independently rerunnable steps, so a model can be rebuilt automatically and reproducibly.
aliases:
  - Workflow Pipeline
  - Training Pipeline
  - MLOps Pipeline
tags:
  - mlops
  - orchestration
  - reproducibility
  - automation
related:
  - model-versioning
  - feature-store
  - transform-ml
  - continued-model-evaluation
  - deployment-pipeline
  - pipes-and-filters
  - orchestration
  - checkpoints
---

# ML Pipeline

## Summary

An ML pipeline turns the steps that produce a model (ingest, validate, transform, train, evaluate, register) into a declared graph of separate steps, each with typed inputs and outputs, run by an orchestrator. Because each step is isolated, versioned, and records its artifacts, you can rerun one step, cache the rest, retrain on a schedule or a trigger, and know exactly how any model was made. The pipeline, not the model, becomes the thing you develop and ship.

## Also known as

Workflow Pipeline (the name used by Lakshmanan, Robinson, and Munn), Training Pipeline, MLOps Pipeline.

## Intent

Make model production repeatable, automatable, and inspectable by splitting it into well-defined steps that can be developed, tested, scaled, and rerun independently, and by connecting those steps through recorded artifacts rather than shared notebook state.

## Problem

A retail company forecasts weekly demand for 40,000 products so that warehouses can order stock. The first model came from a data scientist's notebook: a cell that queried sales, a few cells of [feature engineering](https://en.wikipedia.org/wiki/Feature_engineering), a training cell, a chart of errors, and a final cell that copied the model file to a shared drive. Every Monday someone opened the notebook, ran the cells top to bottom, eyeballed the chart, and pinged the platform team to deploy.

This worked until it did not. The data scientist went on vacation and the substitute ran the cells in a different order, training on features computed from last week's data. A schema change upstream turned a promotion flag from a boolean into a string, the notebook silently treated every product as "on promotion", and the forecasts doubled. Nobody noticed until the warehouses were full of patio furniture. When the team tried to retrain more often to catch seasonal shifts, they discovered that the full notebook took nine hours on one machine, mostly in a feature step that only needed to run when the raw data changed.

Sculley and colleagues describe this shape as "pipeline jungles" and "glue code": a production ML system where the model is a small box surrounded by ad hoc scripts for data collection, extraction, and verification that nobody can reason about. The problem is not the model. It is that the process that builds the model exists only as a sequence of manual actions.

## Context and forces

- **Models decay.** [Concept drift](https://en.wikipedia.org/wiki/Concept_drift) means a model must be retrained regularly, so the build process runs many times, not once.
- **Steps have very different shapes.** Data validation is cheap, feature computation is data-parallel and heavy, training may need GPUs, evaluation needs the production baseline. One script on one machine fits none of them well.
- **Data is an input, as much as code.** A rebuild with the same code and different data yields a different model, so reproducibility requires pinning both.
- **Silent failures are the dangerous ones.** Bad data rarely crashes training; it produces a plausible but wrong model.
- **Experimentation speed matters.** Data scientists need to iterate quickly, and a heavyweight process that slows experiments will be bypassed.
- **Ownership is split.** Data engineers, data scientists, and platform engineers each own parts of the flow and need clear interfaces between them.

## Solution

Decompose model production into steps connected as a [directed acyclic graph](https://en.wikipedia.org/wiki/Directed_acyclic_graph) (DAG). Each step is a containerized unit with declared, typed inputs and outputs. Steps never share memory or local files; they communicate only through artifacts written to durable storage and recorded in a metadata store. An orchestrator runs the graph, in [topological order](https://en.wikipedia.org/wiki/Topological_sorting), on whatever compute each step needs.

The participants are:

- **Pipeline definition**: code that declares steps, their dependencies, and their parameters. It is versioned in source control like any other code.
- **Steps (components)**: self-contained programs, such as data ingestion, data validation, transformation, training, evaluation, and registration. Each is [idempotent](https://en.wikipedia.org/wiki/Idempotence): the same inputs produce equivalent outputs.
- **Artifacts**: datasets, statistics, schemas, transformed features, trained models, and evaluation reports, each stored immutably and identified by URI and content hash.
- **Metadata store**: records every run, every step execution, and which artifacts each consumed and produced. This is where lineage and caching come from.
- **Orchestrator**: schedules steps, retries failures, caches results whose inputs have not changed, and exposes run history.
- **Gates**: steps whose job is to stop the pipeline, such as a schema check that fails on unexpected data or an evaluation step that refuses to register a model worse than the current one.
- **Triggers**: what starts a run: a schedule, the arrival of new data, a code change, or an alert from [Continued Model Evaluation](../continued-model-evaluation/).

The output of a successful run is a registered model version with full lineage, handed to [Model Versioning](../model-versioning/) for promotion. The pipeline does not deploy to users directly; it produces a candidate.

## Structure

```mermaid
flowchart LR
    T((Trigger)) --> I[Ingest]
    I --> V{Validate data}
    V -->|schema or stats violation| X[Stop and alert]
    V --> F[Transform features]
    F --> TR[Train]
    TR --> E{Evaluate vs production}
    E -->|worse| X
    E -->|better| RG[Register model version]
    I -. artifacts and lineage .-> M[(Metadata store)]
    F -. artifacts and lineage .-> M
    TR -. artifacts and lineage .-> M
    E -. artifacts and lineage .-> M
```

A trigger starts a run. Ingest snapshots the raw data so the run is pinned to it. Validation compares the snapshot's schema and statistics with expectations and stops the run if they diverge. Transformation computes features, ideally with the same code that serving uses (see [Transform](../transform-ml/)). Training produces a model artifact, and evaluation compares it with the model currently in production on the same holdout data. Only a model that passes the gate is registered. Every step records what it read and wrote, so a later run can skip any step whose inputs are unchanged.

## Example

Real pipelines run on an orchestrator such as Kubeflow Pipelines, Apache Airflow, or a cloud service, with each step in its own container. The TypeScript below shows the essential mechanics in miniature: typed steps, a DAG runner with content-hash caching, lineage recording, and gates. Step bodies call out to the services that do the heavy work.

```typescript
import { createHash } from "node:crypto";

export interface Artifact {
  readonly uri: string;
  readonly sha256: string;
}

export interface StepContext {
  readonly runId: string;
  readonly params: Readonly<Record<string, string | number>>;
}

export interface Step<I extends Record<string, Artifact>, O extends Record<string, Artifact>> {
  readonly name: string;
  readonly version: string; // bump when the step's code changes behavior
  readonly dependsOn: readonly string[];
  run(inputs: I, ctx: StepContext): Promise<O>;
}

export class GateFailure extends Error {
  constructor(public readonly step: string, reason: string) {
    super(`${step} gate failed: ${reason}`);
    this.name = "GateFailure";
  }
}

export interface MetadataStore {
  findCached(cacheKey: string): Promise<Record<string, Artifact> | undefined>;
  record(entry: {
    runId: string; step: string; cacheKey: string;
    inputs: Record<string, Artifact>; outputs: Record<string, Artifact>; cached: boolean;
  }): Promise<void>;
}

type AnyStep = Step<Record<string, Artifact>, Record<string, Artifact>>;

export class PipelineRunner {
  constructor(private readonly steps: readonly AnyStep[], private readonly metadata: MetadataStore) {}

  async run(ctx: StepContext): Promise<Map<string, Record<string, Artifact>>> {
    const outputs = new Map<string, Record<string, Artifact>>();
    for (const step of this.topologicalOrder()) {
      const inputs = Object.assign({}, ...step.dependsOn.map((d) => outputs.get(d)!)) as Record<string, Artifact>;
      const cacheKey = this.cacheKey(step, inputs, ctx);

      const cached = await this.metadata.findCached(cacheKey);
      const produced = cached ?? (await step.run(inputs, ctx));
      await this.metadata.record({ runId: ctx.runId, step: step.name, cacheKey, inputs, outputs: produced, cached: !!cached });
      outputs.set(step.name, produced);
    }
    return outputs;
  }

  // Same step code, same parameters, same input content: reuse the earlier result.
  private cacheKey(step: AnyStep, inputs: Record<string, Artifact>, ctx: StepContext): string {
    const inputHashes = Object.entries(inputs).sort().map(([k, a]) => `${k}=${a.sha256}`);
    return createHash("sha256")
      .update(JSON.stringify([step.name, step.version, inputHashes, ctx.params]))
      .digest("hex");
  }

  private topologicalOrder(): AnyStep[] {
    const byName = new Map(this.steps.map((s) => [s.name, s]));
    const visited = new Set<string>();
    const visiting = new Set<string>();
    const order: AnyStep[] = [];
    const visit = (name: string): void => {
      if (visited.has(name)) return;
      if (visiting.has(name)) throw new Error(`cycle at ${name}`);
      const step = byName.get(name);
      if (!step) throw new Error(`unknown step ${name}`);
      visiting.add(name);
      step.dependsOn.forEach(visit);
      visiting.delete(name);
      visited.add(name);
      order.push(step);
    };
    this.steps.forEach((s) => visit(s.name));
    return order;
  }
}
```

Here is the demand forecasting pipeline built from those parts. The validation and evaluation steps are gates; the registration step hands the result to the model registry.

```typescript
declare const warehouse: { snapshotSales(weeks: number): Promise<Artifact> };
declare const dataChecks: { profile(a: Artifact): Promise<{ nullRate: Record<string, number>; schemaMatches: boolean }> };
declare const featureJob: { compute(sales: Artifact, transformVersion: string): Promise<Artifact> };
declare const trainingJob: { fit(features: Artifact, params: Record<string, string | number>): Promise<Artifact> };
declare const evaluator: { mape(model: Artifact | "production", holdout: Artifact): Promise<number> };
declare const modelRegistry: { register(model: Artifact, lineageRunId: string): Promise<string> };
declare const metadataStore: MetadataStore;

const none = {} as Record<string, Artifact>;

const ingest: AnyStep = {
  name: "ingest", version: "1", dependsOn: [],
  run: async (_in, ctx) => ({ sales: await warehouse.snapshotSales(Number(ctx.params.weeks)) }),
};

const validate: AnyStep = {
  name: "validate", version: "3", dependsOn: ["ingest"],
  run: async ({ sales }) => {
    const profile = await dataChecks.profile(sales);
    if (!profile.schemaMatches) throw new GateFailure("validate", "sales schema changed");
    const worst = Object.entries(profile.nullRate).find(([, rate]) => rate > 0.02);
    if (worst) throw new GateFailure("validate", `${worst[0]} is ${(worst[1] * 100).toFixed(1)}% null`);
    return none;
  },
};

const transform: AnyStep = {
  name: "transform", version: "7", dependsOn: ["ingest", "validate"],
  run: async ({ sales }) => ({ features: await featureJob.compute(sales, "demand-features@7") }),
};

const train: AnyStep = {
  name: "train", version: "4", dependsOn: ["transform"],
  run: async ({ features }, ctx) => ({ model: await trainingJob.fit(features, ctx.params) }),
};

const evaluate: AnyStep = {
  name: "evaluate", version: "2", dependsOn: ["train", "transform"],
  run: async ({ model, features }) => {
    const [candidate, production] = await Promise.all([
      evaluator.mape(model, features), evaluator.mape("production", features),
    ]);
    // Require a real improvement, not noise.
    if (candidate > production * 0.98) {
      throw new GateFailure("evaluate", `MAPE ${candidate.toFixed(3)} vs production ${production.toFixed(3)}`);
    }
    return none;
  },
};

const register: AnyStep = {
  name: "register", version: "1", dependsOn: ["train", "evaluate"],
  run: async ({ model }, ctx) => {
    await modelRegistry.register(model, ctx.runId);
    return none;
  },
};

const pipeline = new PipelineRunner([ingest, validate, transform, train, evaluate, register], metadataStore);

try {
  await pipeline.run({ runId: crypto.randomUUID(), params: { weeks: 104, learningRate: 0.05, maxDepth: 8 } });
} catch (error) {
  if (error instanceof GateFailure) console.warn(`pipeline stopped safely: ${error.message}`);
  else throw error;
}
```

Changing only `learningRate` reruns training, evaluation, and registration, while the ingest, validation, and transform results come from cache. A promotion-flag schema change now stops the run at the validate gate instead of producing doubled forecasts, and every registered model points back to a run ID whose lineage names the exact sales snapshot and feature code. (In the evaluation step, a real pipeline would score against a dedicated holdout split rather than the training features; the shortcut keeps the example short.)

## When to use

- A model is retrained more than occasionally, on a schedule or in response to drift.
- More than one person or team contributes to the steps that build a model.
- Steps have very different compute needs, such as distributed feature computation and GPU training.
- You need reproducibility and lineage for audit, debugging, or regulated decisions.
- You want to move from a notebook to continuous training, the "level 1" automation described in Google's MLOps guidance.
- Expensive steps should be cached so that experiments iterate quickly.

## When to not use

- Exploratory research where the steps themselves change hourly; formalizing too early freezes the wrong shape. Promote the work into a pipeline once it stabilizes.
- A model trained once and rarely, if ever, retrained, such as a frozen classifier embedded in a device firmware release.
- Calling a hosted foundation model through an API with no training or fine-tuning; there is nothing to build, although evaluation can still be automated.
- When a whole run takes minutes on one machine and one person owns it. A single well-tested script under version control, with a data check at the top, may be enough until the forces above appear.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Reproducible models with lineage from data to prediction | Orchestrator, metadata store, and containers are real infrastructure to run |
| Gates catch bad data and weak models before release | Debugging across containers is harder than stepping through a notebook |
| Caching and per-step compute make retraining faster and cheaper | Step boundaries add serialization overhead and artifact storage costs |
| Clear interfaces let teams own steps independently | Poorly chosen step granularity creates either monoliths or a swarm of tiny steps |
| Enables continuous training and automated retraining triggers | Gate thresholds need tuning; too strict blocks good models, too loose lets bad ones through |

The central tension is between rigor and iteration speed. Every boundary, schema, and gate adds safety and costs flexibility, and data scientists will route around a pipeline that makes a one-line experiment take an hour. Resolve it by letting the same step code run locally against small samples and in the orchestrator at full scale, by caching aggressively so that only changed steps rerun, and by starting with few, coarse steps (ingest, validate, train, evaluate) and splitting them only when a step's compute needs or ownership diverge.

## Implementation notes

- **Distinguish this from a Deployment Pipeline.** A [Deployment Pipeline](../deployment-pipeline/) builds and releases code. An ML pipeline is itself code that a deployment pipeline should test and release; its runs produce models. Mature setups have both, plus a release path for models through [Model Versioning](../model-versioning/).
- **Distinguish this from Pipes and Filters.** [Pipes and Filters](../pipes-and-filters/) streams records through in-process or messaging stages. An ML pipeline's steps exchange whole artifacts in batches, and its value comes from caching, lineage, and gates.
- **Share transformation code with serving.** Training-serving skew is the classic failure. Use [Transform](../transform-ml/) or a [Feature Store](../feature-store/) so that the transformation step and the serving path run identical logic.
- **Pin data, not only code.** Ingest should snapshot or reference an immutable version of the source data; a query against a live table is not reproducible.
- **Validate distributions, not only schemas.** A column with the right type and twice the usual mean is the more common failure. Compare statistics with a baseline.
- **Make steps idempotent and retryable.** The orchestrator will retry and rerun them. For long training steps, write [Checkpoints](../checkpoints/) so that a retry resumes instead of restarting.
- **Version step code explicitly.** Cache keys must include the step's code version, or a bug fix will be skipped because the inputs look unchanged.
- **Test the pipeline itself.** Run it end to end in continuous integration on a tiny fixture dataset, and unit test each step's logic. Breck and colleagues' ML Test Score is a useful checklist.
- **Prefer orchestration to choreography here.** A central [Orchestration](../orchestration/) engine with visible run history suits ML work far better than steps reacting to each other's events.

## Known uses

- TensorFlow Extended (TFX) defines standard components (ExampleGen, StatisticsGen, SchemaGen, ExampleValidator, Transform, Trainer, Evaluator, Pusher) and runs them on orchestrators such as Kubeflow Pipelines or Apache Airflow.
- Kubeflow Pipelines runs containerized steps as a DAG on Kubernetes with artifact tracking and caching.
- Vertex AI Pipelines and Azure Machine Learning pipelines provide managed pipeline execution with lineage and step reuse.
- Apache Airflow is widely used to schedule training and batch scoring DAGs.
- Uber's Michelangelo platform standardized the workflow of managing data, training, evaluating, and deploying models across Uber's teams.

## Related patterns

- [Model Versioning](../model-versioning/): receives each registered model and governs its release to consumers.
- [Feature Store](../feature-store/): supplies consistent, versioned features to the transform and training steps.
- [Transform](../transform-ml/): keeps preprocessing identical between the pipeline and serving.
- [Continued Model Evaluation](../continued-model-evaluation/): watches production and triggers the pipeline when quality drops.
- [Deployment Pipeline](../deployment-pipeline/): the code-release counterpart that should test and ship the pipeline definition itself.
- [Pipes and Filters](../pipes-and-filters/): a related decomposition for streaming records, without artifact caching or gates.
- [Orchestration](../orchestration/): the coordination style an ML pipeline's runner uses.
- [Checkpoints](../checkpoints/): let long training steps resume after failure.

## References and further reading

- Valliappa Lakshmanan, Sara Robinson, and Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, chapter 6, "Reproducibility Design Patterns", which covers Workflow Pipeline. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- D. Sculley et al., "Hidden Technical Debt in Machine Learning Systems", Advances in Neural Information Processing Systems 28 (NeurIPS), 2015. <https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html>
- Denis Baylor et al., "TFX: A TensorFlow-Based Production-Scale Machine Learning Platform", Proceedings of the 23rd ACM SIGKDD International Conference on Knowledge Discovery and Data Mining, 2017. <https://doi.org/10.1145/3097983.3098021>
- Eric Breck, Shanqing Cai, Eric Nielsen, Michael Salib, and D. Sculley, "The ML Test Score: A Rubric for ML Production Readiness and Technical Debt Reduction", IEEE International Conference on Big Data, 2017.
- Google Cloud, "MLOps: Continuous delivery and automation pipelines in machine learning", Cloud Architecture Center. <https://cloud.google.com/architecture/mlops-continuous-delivery-and-automation-pipelines-in-machine-learning>
- Danilo Sato, Arif Wider, and Christoph Windheuser, "Continuous Delivery for Machine Learning", martinfowler.com, 2019. <https://martinfowler.com/articles/cd4ml.html>
- TensorFlow documentation, "TFX: ML Production Pipelines". <https://www.tensorflow.org/tfx>
- Kubeflow documentation, "Kubeflow Pipelines". <https://www.kubeflow.org/docs/components/pipelines/>
- Microsoft, "What are machine learning pipelines?", Microsoft Learn. <https://learn.microsoft.com/en-us/azure/machine-learning/concept-ml-pipelines>
- Jeremy Hermann and Mike Del Balso, "Meet Michelangelo: Uber's Machine Learning Platform", Uber Engineering Blog, 2017. <https://www.uber.com/blog/michelangelo-machine-learning-platform/>
