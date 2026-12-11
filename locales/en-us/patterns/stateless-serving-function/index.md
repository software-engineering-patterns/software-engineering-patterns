---
title: Stateless Serving Function
slug: stateless-serving-function
category: ai-and-ml
kind: pattern
summary: Export a trained model as a function that maps a request to a prediction with no per-request state, and serve it behind a web endpoint that can scale out freely.
aliases:
  - Online prediction endpoint
  - Model-as-a-service
tags:
  - machine-learning
  - model-serving
  - inference
  - scalability
related:
  - batch-serving
  - two-phase-predictions
  - model-versioning
  - transform-ml
  - feature-store
  - autoscaling
  - serverless-architecture
  - health-endpoint-monitoring
---

# Stateless Serving Function

## Summary

A Stateless Serving Function turns a trained model into a pure function from input features to a prediction, exported in a language-neutral format and hosted behind an HTTP or gRPC endpoint. The model weights are loaded once and never change while serving, and no request depends on any earlier one. That lets you run as many identical copies as the traffic needs, put them behind a load balancer, and call the model from any language.

## Also known as

Online prediction endpoint, real-time inference endpoint, model-as-a-service. Serving systems such as TensorFlow Serving, TorchServe, and KServe implement it as a product.

## Intent

Make a trained model callable by many clients, in any language, with low latency and horizontal scalability, by packaging it as a [stateless](https://en.wikipedia.org/wiki/Stateless_protocol) function behind a network interface.

## Problem

A data science team has trained a churn model in Python. It lives in a notebook: load a pickled object, call `predict` on a dataframe, get probabilities. Now three consumers want it. The customer-support web app (TypeScript) wants a churn score when an agent opens an account. The retention email service (Go) wants it before sending offers. And the mobile backend wants it to decide whether to show a discount banner.

The first attempt embeds the Python model in each service. That fails at once: two services are not Python, the model's dependencies conflict with the web app's, and every model update now requires redeploying three services. The second attempt is a small Flask app that a data scientist wrote, which keeps a global dataframe of recent requests "for debugging", loads the model lazily on first request, and falls over at 50 requests per second because each process can only handle one call at a time.

What you need is the model as a service: one artifact, served by a process designed for inference, scaled independently of its callers, and updated without touching them.

## Context and forces

- **Training and serving have different needs.** Training wants notebooks, big machines, and flexible libraries. Serving wants low latency, small images, and predictable behavior.
- **Consumers are polyglot.** Clients written in many languages need the same predictions; a network call is the common denominator.
- **Traffic varies.** Requests spike with business hours and campaigns; you want to add and remove replicas freely.
- **Inference must be reproducible.** The same input should produce the same output, regardless of which replica handles it or what came before.
- **Preprocessing must match training.** If serving computes features differently from training, accuracy silently collapses. This is training-serving skew.
- **Models change.** You will retrain and redeploy often, and clients should not need to change when you do.
- **Loading is expensive.** Model weights can take seconds or minutes to load, so you load them once per process, not per request.

## Solution

Export the model, together with its preprocessing, as a single function with a declared input and output signature. Host that function in a serving process that loads it at startup, exposes it over HTTP or gRPC, and keeps no mutable state between requests. Run several identical replicas behind a load balancer and scale them with demand.

"Stateless" refers to request-handling state. The process does hold state: the model weights and any lookup tables. But that state is read-only after startup, identical across replicas, and replaced only by deploying a new version. Nothing a request does affects the next request. That property is what makes replicas interchangeable and the service easy to scale, cache, retry, and roll back.

The participants are:

- **Exported model artifact**: the trained model in a portable format (TensorFlow SavedModel, ONNX, TorchScript) with a declared signature: named inputs, types, shapes, and outputs.
- **Preprocessing**: the feature transformations, preferably exported inside the artifact or shared with training code, as in the [Transform](../transform-ml/) pattern.
- **Serving function**: the code that validates a request, converts it to tensors, invokes the model, and formats the response.
- **Serving runtime and endpoint**: the HTTP or gRPC server, with health checks and metrics, packaged as a container or deployed to a serverless platform.
- **Load balancer and autoscaler**: distribute requests and adjust the number of replicas.
- **Clients**: any service that sends features and receives predictions.

Two companion ideas complete the pattern. Clients should be able to send a batch of instances in one request, since models are much more efficient on batches. And responses should include the model version, so that every prediction can be traced back to the artifact that made it.

## Structure

```mermaid
flowchart LR
    subgraph Training
        Train[Training job] --> Export[Export model plus preprocessing with signature]
    end
    Export --> Registry[(Model registry)]
    Registry --> R1[Replica 1: serving function]
    Registry --> R2[Replica 2: serving function]
    Registry --> R3[Replica N: serving function]
    ClientA[Support web app] --> LB[Load balancer]
    ClientB[Email service] --> LB
    ClientC[Mobile backend] --> LB
    LB --> R1
    LB --> R2
    LB --> R3
```

Training produces an artifact with a fixed signature and publishes it to a registry. Each serving replica loads the artifact at startup and is ready when the load completes. Clients only know the endpoint URL and the request schema. Because every replica is identical and stateless, the load balancer can send any request anywhere, and the autoscaler can add or remove replicas at any time.

## Example

This TypeScript service serves the churn model exported to ONNX, using the `onnxruntime-node` package and Node's built-in HTTP server. Preprocessing lives in one module that the training pipeline also uses to build its feature vectors, so both sides compute features the same way.

```typescript
// features.ts: shared by the training pipeline and the serving function.
export const PLANS = ["basic", "plus", "pro"] as const;
export type Plan = (typeof PLANS)[number];

export interface CustomerFeatures {
  tenureMonths: number;
  monthlySpendUsd: number;
  supportTickets90d: number;
  daysSinceLastLogin: number;
  plan: Plan;
}

export const FEATURE_WIDTH = 4 + PLANS.length;

export function parseFeatures(value: unknown): CustomerFeatures {
  if (typeof value !== "object" || value === null) throw new TypeError("instance must be an object");
  const v = value as Record<string, unknown>;
  const num = (key: string): number => {
    const n = v[key];
    if (typeof n !== "number" || !Number.isFinite(n) || n < 0) throw new TypeError(`${key} must be a non-negative number`);
    return n;
  };
  if (!PLANS.includes(v.plan as Plan)) throw new TypeError(`plan must be one of ${PLANS.join(", ")}`);
  return {
    tenureMonths: num("tenureMonths"),
    monthlySpendUsd: num("monthlySpendUsd"),
    supportTickets90d: num("supportTickets90d"),
    daysSinceLastLogin: num("daysSinceLastLogin"),
    plan: v.plan as Plan,
  };
}

export function toVector(f: CustomerFeatures): number[] {
  return [
    Math.min(f.tenureMonths, 120) / 120,
    Math.log1p(f.monthlySpendUsd),
    Math.min(f.supportTickets90d, 20),
    Math.min(f.daysSinceLastLogin, 365) / 365,
    ...PLANS.map((p) => (p === f.plan ? 1 : 0)),
  ];
}
```

```typescript
// server.ts: the stateless serving function.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import * as ort from "onnxruntime-node";
import { FEATURE_WIDTH, parseFeatures, toVector, type CustomerFeatures } from "./features.js";

const MAX_INSTANCES = 256;
const MAX_BODY_BYTES = 1_000_000;

class ChurnModel {
  private constructor(
    private readonly session: ort.InferenceSession,
    readonly version: string,
  ) {}

  static async load(path: string, version: string): Promise<ChurnModel> {
    return new ChurnModel(await ort.InferenceSession.create(path), version);
  }

  async predict(instances: readonly CustomerFeatures[]): Promise<number[]> {
    const data = new Float32Array(instances.length * FEATURE_WIDTH);
    instances.forEach((instance, row) => data.set(toVector(instance), row * FEATURE_WIDTH));
    const input = new ort.Tensor("float32", data, [instances.length, FEATURE_WIDTH]);
    const outputs = await this.session.run({ [this.session.inputNames[0]!]: input });
    const probabilities = outputs[this.session.outputNames[0]!]!.data as Float32Array;
    return Array.from(probabilities, (p) => Math.round(p * 10_000) / 10_000);
  }
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) throw new RangeError("request body too large");
    chunks.push(chunk as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

// Loaded once per process; read-only afterward.
const model = await ChurnModel.load(
  process.env.MODEL_PATH ?? "/models/churn/model.onnx",
  process.env.MODEL_VERSION ?? "churn-2026-11-28",
);

const server = createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/healthz") return send(res, 200, { status: "ok", modelVersion: model.version });
  if (req.method !== "POST" || req.url !== "/v1/models/churn:predict") return send(res, 404, { error: "not found" });

  let instances: CustomerFeatures[];
  try {
    const body = (await readJson(req)) as { instances?: unknown };
    if (!Array.isArray(body.instances) || body.instances.length === 0 || body.instances.length > MAX_INSTANCES) {
      return send(res, 400, { error: `instances must be an array of 1 to ${MAX_INSTANCES} items` });
    }
    instances = body.instances.map(parseFeatures);
  } catch (error) {
    return send(res, 400, { error: error instanceof Error ? error.message : "invalid request" });
  }

  try {
    const probabilities = await model.predict(instances);
    send(res, 200, {
      modelVersion: model.version,
      predictions: probabilities.map((churnProbability) => ({ churnProbability })),
    });
  } catch (error) {
    console.error("inference failed", error);
    send(res, 500, { error: "inference failed" });
  }
});

server.listen(Number(process.env.PORT ?? 8080));
process.on("SIGTERM", () => server.close(() => process.exit(0)));
```

Any client can now call the model, in any language:

```typescript
const response = await fetch("https://ml.internal.example.com/v1/models/churn:predict", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    instances: [
      { tenureMonths: 7, monthlySpendUsd: 49, supportTickets90d: 3, daysSinceLastLogin: 21, plan: "plus" },
    ],
  }),
  signal: AbortSignal.timeout(500),
});
const { modelVersion, predictions } = (await response.json()) as {
  modelVersion: string;
  predictions: { churnProbability: number }[];
};
console.log(modelVersion, predictions[0]?.churnProbability);
```

The service keeps no request history, loads the model before it starts listening, validates input strictly (bad input is a 400, not a strange prediction), caps batch size, and reports the model version on every response. The input format with an `instances` array mirrors the convention used by TensorFlow Serving's REST API and KServe's V1 protocol, which keeps clients portable across serving stacks.

## When to use

- Several applications, possibly in different languages, need predictions from the same model.
- Predictions are needed synchronously, within a user interaction or a request path, typically in tens to hundreds of milliseconds.
- Traffic varies enough that you want to scale replicas up and down independently of the calling services.
- You retrain and redeploy the model frequently and want clients unaffected by those deployments.
- The inputs needed for prediction are available at request time, either in the request or from a low-latency [Feature Store](../feature-store/).

## When to not use

- You need predictions for millions of records on a schedule, and nobody waits for any single one. [Batch Serving](../batch-serving/) is far cheaper.
- The model must run where there is no reliable network, such as on a device. Embed it there, possibly as the first phase of [Two-Phase Predictions](../two-phase-predictions/).
- The prediction depends on a session's accumulated state, such as a streaming model that carries hidden state across events. Keep the state in the client or in an external store and pass it in, or use a stateful stream processor.
- One small model is called by one service in the same language at very high rates. An in-process library call may be simpler and faster than a network hop.
- Inputs are huge (long videos, large documents) and a synchronous call would time out. Use an asynchronous job API instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Language-neutral access for every client through a stable API | Adds a network hop and serialization cost to every prediction |
| Replicas are interchangeable, so scaling, retries, and rollbacks are simple | Cold starts are slow when large models must load before serving |
| Model deployments are independent of client deployments | Input validation and schema versioning become a public contract to maintain |
| Exported signatures with preprocessing reduce training-serving skew | Preprocessing that needs external data (aggregates, history) does not fit inside the function |
| Fits standard infrastructure: containers, load balancers, autoscalers, serverless | Idle replicas, especially with GPUs, cost money even when traffic is low |

The central tension is between simplicity and the state the model really needs. A pure function from request to prediction is easy to scale and reason about, but useful features often depend on history (a customer's last 30 days of activity) that the request does not contain. Pushing that state into the function breaks statelessness; making the client compute it spreads feature logic across services. The usual resolution is to keep the serving function stateless and fetch history-based features from a shared, read-optimized store, so all clients and the training pipeline see the same values.

## Implementation notes

- **Load before listening.** Report ready only after the model is loaded and a warm-up inference has run, and wire that into [Health Endpoint Monitoring](../health-endpoint-monitoring/) so the load balancer never routes to a cold replica.
- **Put preprocessing inside the exported artifact where possible.** Otherwise share one preprocessing module between training and serving, as in the example, and test that both produce identical vectors for the same input.
- **Accept batches and enable server-side batching.** Many runtimes can group concurrent requests into one tensor batch for better throughput on accelerators, at a small latency cost.
- **Version everything.** Return the model version in every response, keep old versions deployable, and route by version during rollouts; see [Model Versioning](../model-versioning/).
- **Choose the right scaling signal.** CPU utilization is a poor proxy for GPU-bound inference. Scale on request concurrency or latency with [Autoscaling](../autoscaling/), and keep a minimum replica count to avoid [cold starts](https://en.wikipedia.org/wiki/Cold_start_(computing)).
- **Serverless fits small models.** A [Serverless Architecture](../serverless-architecture/) works well for models that load in a second or two and see bursty traffic; large models do better on always-on replicas.
- **Pass through client keys.** Let clients attach an identifier to each instance and echo it back, so they can match results to inputs even if order changes or the request is retried.
- **Log inputs and outputs.** A sample of requests and predictions, keyed by an identifier, is what later lets you join predictions with ground truth for [Continued Model Evaluation](../continued-model-evaluation/).

## Known uses

- TensorFlow Serving loads SavedModel artifacts and exposes them through REST and gRPC APIs, with a `:predict` endpoint that accepts an `instances` array.
- KServe provides a standard inference protocol and autoscaling (including scale-to-zero) for models on Kubernetes.
- Managed endpoints such as Azure Machine Learning online endpoints, Amazon SageMaker real-time endpoints, and Google Cloud Vertex AI endpoints host exported models as scalable, stateless services.
- ONNX Runtime and NVIDIA Triton Inference Server are widely used runtimes behind such endpoints.
- Clipper, a research system from UC Berkeley, explored adaptive batching and model selection layered over stateless model containers.

## Related patterns

- [Batch Serving](../batch-serving/): the offline counterpart, scoring large datasets on a schedule instead of answering requests one by one.
- [Two-Phase Predictions](../two-phase-predictions/): commonly uses a stateless serving function as its cloud phase.
- [Model Versioning](../model-versioning/): lets several versions of the function run side by side for rollouts and compatibility.
- [Transform](../transform-ml/): keeps preprocessing identical between training and serving by packaging it with the model.
- [Feature Store](../feature-store/): supplies history-based features at request time, so the function itself can stay stateless.
- [Autoscaling](../autoscaling/): adjusts replica count, which statelessness makes safe.
- [Serverless Architecture](../serverless-architecture/): a hosting option for lightweight serving functions.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): reports readiness only once the model is loaded.

## References and further reading

- Valliappa Lakshmanan, Sara Robinson, and Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, chapter 5, "Stateless Serving Function". <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Christopher Olston and colleagues, "TensorFlow-Serving: Flexible, High-Performance ML Serving", 2017. <https://arxiv.org/abs/1712.06139>
- Daniel Crankshaw and colleagues, "Clipper: A Low-Latency Online Prediction Serving System", USENIX NSDI 2017. <https://www.usenix.org/conference/nsdi17/technical-sessions/presentation/crankshaw>
- TensorFlow, "Serving models" (TFX guide). <https://www.tensorflow.org/tfx/guide/serving>
- KServe documentation. <https://kserve.github.io/website/>
- ONNX Runtime documentation. <https://onnxruntime.ai/>
- Microsoft, "Online endpoints for real-time inference", Azure Machine Learning documentation. <https://learn.microsoft.com/en-us/azure/machine-learning/concept-endpoints-online>
- Chip Huyen, *Designing Machine Learning Systems*, O'Reilly Media, 2022. <https://www.oreilly.com/library/view/designing-machine-learning/9781098107956/>
