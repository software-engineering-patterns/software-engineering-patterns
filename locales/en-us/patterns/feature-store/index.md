---
title: Feature Store
slug: feature-store
category: ai-and-ml
kind: pattern
summary: Define machine learning features once, compute them in one place, and serve the same values to training as point-in-time-correct history and to production as low-latency lookups.
aliases:
  - Feature Platform
tags:
  - machine-learning
  - mlops
  - data-engineering
  - feature-engineering
related:
  - transform-ml
  - ml-pipeline
  - embeddings
  - model-versioning
  - stateless-serving-function
  - batch-serving
  - lambda-architecture
  - materialized-view
---

# Feature Store

## Summary

A feature store is a shared system that owns the definitions of machine learning features, computes them, and serves them through two interfaces: an offline store that returns historical values for building training sets, and an online store that returns the latest values for live predictions in milliseconds. Because both read from the same definitions, the model sees the same features in training and in production, and teams can reuse features instead of rebuilding them.

## Also known as

Feature Platform. Some organizations use "feature store" for the storage layer only and "feature platform" for the whole system, including computation and the registry.

## Intent

Decouple feature engineering from model development, guarantee consistency between the features a model was trained on and the features it receives when serving, and make features discoverable and reusable across teams and models.

## Problem

A payments company runs a fraud model that scores each card transaction before authorization. Two of its strongest [features](https://en.wikipedia.org/wiki/Feature_(machine_learning)) are "number of transactions this card made in the last hour" and "average amount this customer spent over the last 30 days".

The data scientist who built the model computed these in a notebook with SQL against the data warehouse. To ship the model, a backend engineer reimplemented them in the authorization service in TypeScript, reading from the transactions database. Six months later, offline accuracy is excellent and production accuracy is mediocre. The investigation finds three problems:

- The SQL counted declined transactions; the service does not. This is training-serving skew: the same feature name, two different computations.
- The training query computed "average over the last 30 days" using the warehouse as of the day the query ran, not as of each transaction's timestamp. For older transactions, the feature included purchases that happened *after* them. The model learned from information it could never have at prediction time, a form of [leakage](https://en.wikipedia.org/wiki/Leakage_(machine_learning)).
- Meanwhile the chargebacks team built their own "transactions in last hour" with a third definition, and the marketing team has a fourth.

Each problem is a discipline failure, but they recur because the architecture makes them easy. Features are code without an owner, computed twice in two languages, against two data sources, with no shared notion of time.

## Context and forces

- **Training and serving need different access patterns.** Training wants months of history for millions of entities in bulk; serving wants a handful of current values for one entity in a few milliseconds.
- **Time correctness matters.** Each training example must see feature values as they were at its own timestamp, or offline metrics lie.
- **Features are expensive to build and valuable to share.** A good aggregate takes real effort; rebuilding it per team wastes that effort and multiplies definitions.
- **Freshness varies.** Some features change hourly (spend velocity), some daily (account age), some in real time (transactions in the last minute).
- **Platforms cost.** A feature store is infrastructure with storage, pipelines, and on-call needs. Small teams may not recoup it.

## Solution

Make the feature definition the unit of work. A feature definition names an entity (card, customer, merchant), a computation, a freshness requirement, and a time-to-live. The platform runs the computation and writes results with timestamps to an offline store. A materialization job copies the latest value per entity into an online store. Training jobs request features through a point-in-time join; serving code requests them by entity key.

The participants are:

- **Feature registry**: the catalog of feature definitions, owners, entities, schemas, and lineage. It is how teams discover and reuse features.
- **Transformation engine**: batch jobs, stream processors, or on-demand functions that compute feature values from raw data.
- **Offline store**: a columnar or warehouse store of timestamped feature values, used for training and batch scoring.
- **Online store**: a low-latency key-value store holding the latest value per entity and feature, used for real-time inference.
- **Point-in-time join**: the retrieval operation that, for each training row with an entity key and event timestamp, returns the latest feature value whose timestamp is at or before the event and within the time-to-live.
- **Materialization**: the process that keeps the online store in sync with the offline store or the stream.

The feature store is a close relative of the [Transform](../transform-ml/) pattern. Transform keeps preprocessing identical by packaging it with the model. A feature store keeps features identical by computing them once outside any model and serving them to many models. Many systems use both: shared aggregates from the store, model-specific scaling and encoding in the model's own transform.

## Structure

```mermaid
flowchart LR
    R[(Raw events and tables)] --> T[Transformation engine<br/>batch and streaming]
    REG[Feature registry] -.definitions.-> T
    T --> OFF[(Offline store<br/>timestamped history)]
    T --> ON[(Online store<br/>latest values)]
    OFF -- materialize --> ON
    OFF -- point-in-time join --> TR[Training job]
    TR --> M[Model]
    ON -- lookup by entity key --> S[Serving function]
    M --> S
```

Feature definitions in the registry drive the transformation engine, which writes timestamped values to the offline store and current values to the online store (directly from streams, or by materialization from the offline store). Training reads history through point-in-time joins, so each example sees the world as it was. Serving reads the latest values by key. Both paths share definitions, so the same name always means the same computation. The split between a batch path and a streaming path echoes the [Lambda Architecture](../lambda-architecture/).

## Example

The example shows the application side of a small feature store for the fraud model: typed feature definitions, a point-in-time join over offline history, a materialization step, and an online lookup used during authorization. In production the offline store would be a warehouse or lakehouse table, the online store a key-value database, and the transformations Spark, SQL, or stream jobs.

```typescript
export type EntityKey = string;

export interface FeatureDefinition {
  name: string;           // e.g. "card.txn_count_1h"
  entity: "card" | "customer" | "merchant";
  ttlMs: number;          // older values are treated as missing
  defaultValue: number;
  owner: string;
  description: string;
}

export interface FeatureRow {
  feature: string;
  entity: EntityKey;
  eventTime: number;      // when the value became true
  value: number;
}

export class FeatureRegistry {
  private readonly defs = new Map<string, FeatureDefinition>();

  register(def: FeatureDefinition): void {
    if (this.defs.has(def.name)) throw new Error(`Feature ${def.name} already registered`);
    this.defs.set(def.name, def);
  }

  get(name: string): FeatureDefinition {
    const def = this.defs.get(name);
    if (!def) throw new Error(`Unknown feature ${name}`);
    return def;
  }
}

export class OfflineStore {
  private readonly history = new Map<string, FeatureRow[]>(); // key: feature|entity, sorted by eventTime

  constructor(private readonly registry: FeatureRegistry) {}

  append(rows: FeatureRow[]): void {
    for (const row of rows) {
      const key = `${row.feature}|${row.entity}`;
      const list = this.history.get(key) ?? [];
      list.push(row);
      list.sort((a, b) => a.eventTime - b.eventTime);
      this.history.set(key, list);
    }
  }

  /** Latest value at or before asOf and within TTL: never a value from the future. */
  valueAsOf(feature: string, entity: EntityKey, asOf: number): number {
    const def = this.registry.get(feature);
    const list = this.history.get(`${feature}|${entity}`) ?? [];
    let lo = 0, hi = list.length - 1, found: FeatureRow | undefined;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (list[mid].eventTime <= asOf) { found = list[mid]; lo = mid + 1; } else hi = mid - 1;
    }
    return found && asOf - found.eventTime <= def.ttlMs ? found.value : def.defaultValue;
  }

  pointInTimeJoin<T extends { entity: EntityKey; timestamp: number }>(
    labels: T[],
    features: string[],
  ): (T & Record<string, number>)[] {
    return labels.map((row) => {
      const values: Record<string, number> = {};
      for (const f of features) values[f] = this.valueAsOf(f, row.entity, row.timestamp);
      return { ...row, ...values };
    });
  }

  latest(feature: string): FeatureRow[] {
    return [...this.history.entries()]
      .filter(([key]) => key.startsWith(`${feature}|`))
      .map(([, rows]) => rows[rows.length - 1]);
  }
}

export interface OnlineStore {
  put(feature: string, entity: EntityKey, value: number, eventTime: number): Promise<void>;
  getMany(features: string[], entity: EntityKey): Promise<Map<string, { value: number; eventTime: number }>>;
}

export async function materialize(offline: OfflineStore, online: OnlineStore, features: string[]): Promise<void> {
  for (const feature of features) {
    for (const row of offline.latest(feature)) {
      await online.put(feature, row.entity, row.value, row.eventTime);
    }
  }
}
```

Training and serving then use the same feature names, through the two different paths.

```typescript
declare const registry: FeatureRegistry;
declare const offline: OfflineStore;
declare const online: OnlineStore;
declare const fraudModel: { score(features: Record<string, number>): number };

const HOUR = 3_600_000;
registry.register({
  name: "card.txn_count_1h", entity: "card", ttlMs: 2 * HOUR, defaultValue: 0,
  owner: "risk-features", description: "Authorized and declined transactions on the card in the last hour",
});
registry.register({
  name: "card.avg_amount_30d", entity: "card", ttlMs: 48 * HOUR, defaultValue: 0,
  owner: "risk-features", description: "Mean authorized amount in USD over the trailing 30 days",
});

const FRAUD_FEATURES = ["card.txn_count_1h", "card.avg_amount_30d"];

// Training: each labeled transaction sees features as of its own timestamp.
interface LabeledTxn { entity: string; timestamp: number; amount: number; isFraud: boolean }
export function buildTrainingSet(labels: LabeledTxn[]) {
  return offline.pointInTimeJoin(labels, FRAUD_FEATURES);
}

// Serving: the authorization path reads the latest values by card id.
export async function scoreAuthorization(cardId: string, amount: number, now = Date.now()): Promise<number> {
  const stored = await online.getMany(FRAUD_FEATURES, cardId);
  const features: Record<string, number> = { amount };
  for (const name of FRAUD_FEATURES) {
    const def = registry.get(name);
    const hit = stored.get(name);
    features[name] = hit && now - hit.eventTime <= def.ttlMs ? hit.value : def.defaultValue;
  }
  return fraudModel.score(features);
}
```

Notice that the TTL and default come from the registry on both paths. If a stream falls behind and a value goes stale, serving falls back to the same default that training used for missing history, instead of silently feeding the model an old number.

## When to use

- Several models or teams need overlapping features, such as customer, merchant, or product aggregates.
- Models make real-time predictions from features that are expensive to compute on the request path (rolling counts, long-window averages, embeddings).
- You have seen, or fear, training-serving skew from duplicated feature logic.
- Training data needs point-in-time correctness because labels arrive long after events (fraud, churn, credit risk).
- You need governance: lineage, ownership, and access control for features built from sensitive data.

## When to not use

- A single model with a few features computed from the request itself. Package the logic with the model using [Transform](../transform-ml/).
- Batch-only scoring where training and scoring run the same SQL in the same warehouse. A well-tested query and [Batch Serving](../batch-serving/) are enough.
- Early experimentation, when you do not yet know which features matter. Formalize later, once features stabilize.
- A small team without the capacity to operate another stateful platform. A managed offering or plain tables with clear conventions may serve better.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One definition per feature, used in training and serving | Significant platform to build or buy, and to operate |
| Point-in-time joins prevent leakage in training data | Streaming features add complexity and failure modes |
| Low-latency feature access for online inference | Online store adds cost and another dependency on the request path |
| Features become discoverable and reusable | Shared features need ownership and change management, or one team's change breaks another's model |
| Lineage and monitoring of feature freshness and drift | Can encourage feature sprawl if nothing is retired |

The central tension is shared consistency against team autonomy and speed. Centralizing features eliminates duplicate logic and skew, but every shared feature becomes an interface that other teams depend on, which slows change. Treat features like public APIs: version them, give them owners, deprecate them deliberately, and let teams keep experimental features private until they are worth sharing.

## Implementation notes

- **Store event time, not processing time.** Point-in-time joins only work if every value carries the time it became true.
- **Use TTLs.** A value older than its TTL should be treated as missing, in training and serving alike.
- **Version definitions.** Changing a computation creates a new feature version; old models keep reading the old one until retrained.
- **Backfill carefully.** When you add a feature, compute history for the training window. Be aware that backfilled values must not use data that arrived later than the event time it claims.
- **Monitor freshness and skew.** Alert when materialization lags, and compare online feature distributions with training distributions to catch drift.
- **Log served features.** Logging the exact features used for each prediction gives you training data free of skew for the next model.
- **Keep on-demand features separate.** Values that depend on the request itself (the transaction amount) are computed at request time; only precomputed aggregates belong in the store.
- **Embeddings fit too.** Precomputed user and item [Embeddings](../embeddings/) are a common feature type.

## Known uses

- Uber's Michelangelo platform, described in 2017, included a centralized feature store in which teams create and share canonical features, with offline data in an HDFS data lake queried through Spark and Hive and precomputed online features stored in Cassandra.
- Feast is an open-source feature store with offline and online stores, a registry, and point-in-time joins.
- Major cloud machine learning platforms, including Google Vertex AI, Amazon SageMaker, and Databricks, offer managed feature stores.
- Tecton offers a commercial feature platform founded by members of the Michelangelo team.

## Related patterns

- [Transform](../transform-ml/): keeps preprocessing consistent by packaging it with the model; the feature store does so by sharing computed features across models.
- [ML Pipeline](../ml-pipeline/): orchestrates the training jobs that read from the offline store.
- [Embeddings](../embeddings/): a common kind of stored feature.
- [Model Versioning](../model-versioning/): models must be tied to the feature versions they were trained on.
- [Stateless Serving Function](../stateless-serving-function/): the online prediction path that reads from the online store.
- [Batch Serving](../batch-serving/): reads the offline store for bulk scoring.
- [Lambda Architecture](../lambda-architecture/): the batch-plus-streaming shape many feature pipelines follow.
- [Materialized View](../materialized-view/): the online store is effectively a materialized view of the latest feature values.

## References and further reading

- Valliappa Lakshmanan, Sara Robinson, and Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, chapter 6, "Reproducibility Design Patterns". <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Jeremy Hermann and Mike Del Balso, "Meet Michelangelo: Uber's Machine Learning Platform", Uber Engineering blog, 2017. <https://www.uber.com/blog/michelangelo-machine-learning-platform/>
- D. Sculley et al., "Hidden Technical Debt in Machine Learning Systems", Advances in Neural Information Processing Systems 28 (NeurIPS 2015). <https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html>
- Chip Huyen, *Designing Machine Learning Systems*, O'Reilly Media, 2022.
- Feast documentation. <https://docs.feast.dev/>
- Feast documentation, "Point-in-time joins". <https://docs.feast.dev/getting-started/concepts/point-in-time-joins>
- Wikipedia, "Leakage (machine learning)". <https://en.wikipedia.org/wiki/Leakage_(machine_learning)>
