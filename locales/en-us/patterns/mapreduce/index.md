---
title: MapReduce
slug: mapreduce
category: data
kind: pattern
summary: Process a huge dataset in parallel by mapping each record to key-value pairs, grouping the pairs by key across machines, and reducing each group to a result.
aliases:
  - Map-Reduce
  - Map and Reduce
tags:
  - batch
  - distributed-systems
  - parallelism
  - big-data
related:
  - fork-join
  - scatter-gather
  - stream-processing
  - pipes-and-filters
  - fixed-partitions
  - extract-transform-load
  - data-lake
  - orchestrator-workers
---

# MapReduce

## Summary

MapReduce is a programming model for batch processing over data too large for one machine. You write two functions: `map`, which turns each input record into zero or more key-value pairs, and `reduce`, which receives all values for one key and produces an output. A framework runs many mappers in parallel, shuffles their output so that every value for a given key reaches the same reducer, and handles partitioning, scheduling, and machine failures for you.

## Also known as

Map-Reduce, map and reduce. The name borrows from the [map](https://en.wikipedia.org/wiki/Map_(higher-order_function)) and [fold](https://en.wikipedia.org/wiki/Fold_(higher-order_function)) operations of functional programming. "MapReduce" also names Google's original system and the Hadoop implementation; this page is about the pattern.

## Intent

Let ordinary developers express large-scale parallel computations as two simple, side-effect-free functions, while the framework takes care of distribution, data movement, and fault tolerance.

## Problem

An online retailer keeps two years of web server access logs in a distributed file system: about 40 terabytes in thousands of compressed files. The merchandising team asks a simple question: for each product, how many distinct visitors viewed its page each day, and how many of those visitors added it to their cart?

On one machine, a script that reads 40 terabytes sequentially at a few hundred megabytes per second needs days, before doing any counting. Holding the per-product, per-day sets of visitors in memory is impossible. So the team writes a distributed program: split the files among 200 machines, have each count locally, then combine. Within a week they are dealing with uneven splits, a machine that dies halfway through and loses its partial counts, a combine step that is itself too big for one machine, and the realization that the next question (top referrers per category) needs the same plumbing written again.

The counting logic is twenty lines. The distribution, recovery, and data-movement logic is thousands, and it is the same for every question.

## Context and forces

- **Data exceeds one machine.** Both reading time and memory force you to spread the work.
- **Machines fail.** At hundreds of nodes, a failure during a multi-hour job is expected, not exceptional.
- **Moving data is expensive.** Network bandwidth is scarcer than local disk bandwidth, so computation should go to the data.
- **Most analyses share a shape.** Extract something per record, group by a key, aggregate per group.
- **Developers are not distributed systems experts.** The model must be simple enough that application developers write correct jobs.
- **Throughput beats latency.** Results in minutes or hours are acceptable for batch questions.

## Solution

Structure the computation as two user-supplied, pure functions, and let a framework run them.

- **Map**: `(inputKey, inputValue) -> list of (k2, v2)`. Called once per input record, independently, in parallel across input splits.
- **Shuffle**: performed by the framework. It partitions map output by key (typically `hash(k2) mod R` for R reducers), sorts each partition by key, and moves it over the network to its reducer.
- **Reduce**: `(k2, list of v2) -> list of output values`. Called once per distinct key with every value emitted for that key.

Two optional functions improve efficiency:

- **Combiner**: a local, per-mapper reduce that pre-aggregates before the shuffle, valid when the reduce operation is [associative](https://en.wikipedia.org/wiki/Associative_property) and commutative (sums, counts, maxima).
- **Partitioner**: overrides the default hash partitioning, for example to send all keys for one customer to one reducer, or to balance a skewed key space.

The framework provides the rest. A coordinator (Google's paper calls it the master) splits the input, schedules map tasks on machines that already hold the data (data locality), tracks progress, re-executes tasks from failed workers, and starts duplicate "backup" tasks for stragglers near the end of a job. Because map and reduce are deterministic and side-effect-free, re-running a task is always safe, which is what makes this simple recovery model work.

## Structure

```mermaid
flowchart LR
    I1[Split 1] --> M1[Map + combine]
    I2[Split 2] --> M2[Map + combine]
    I3[Split 3] --> M3[Map + combine]
    M1 -->|partition 0| R1[Reduce 0]
    M1 -->|partition 1| R2[Reduce 1]
    M2 -->|partition 0| R1
    M2 -->|partition 1| R2
    M3 -->|partition 0| R1
    M3 -->|partition 1| R2
    R1 --> O1[(Output part 0)]
    R2 --> O2[(Output part 1)]
    C[Coordinator] -.schedules, retries.-> M1
    C -.-> R1
```

Each input split goes to one map task. Every map task writes its output into R partitions on local disk. In the shuffle, each reducer pulls its partition from every mapper, merges and sorts them by key, and calls `reduce` once per key. The coordinator watches all of it and reschedules any task whose worker disappears. Output is one file per reducer.

## Example

The TypeScript below implements the model in a single process so the moving parts are visible: a generic job definition, a runner that parallelizes map tasks, an optional combiner, hash partitioning, and a shuffle. It then defines the product-view job from the problem. On a real cluster the runner would be Hadoop, Spark, or a managed service, but the job code would look much the same.

```typescript
interface MapReduceJob<In, K, V, Out> {
  map(record: In, emit: (key: K, value: V) => void): void;
  combine?(key: K, values: V[]): V;           // must be associative and commutative
  reduce(key: K, values: V[]): Out;
  keyToString(key: K): string;                // stable encoding for partitioning and grouping
}

function hashString(s: string): number {
  let h = 2166136261; // FNV-1a
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export async function runMapReduce<In, K, V, Out>(
  job: MapReduceJob<In, K, V, Out>,
  splits: AsyncIterable<In>[],
  reducers: number,
): Promise<Map<string, Out>> {
  // Map phase: one task per split, run concurrently. Each task returns R partitions.
  const mapOutputs = await Promise.all(splits.map(async (split) => {
    const local = new Map<string, { key: K; values: V[] }>();
    for await (const record of split) {
      job.map(record, (key, value) => {
        const k = job.keyToString(key);
        const group = local.get(k) ?? { key, values: [] };
        group.values.push(value);
        local.set(k, group);
      });
    }
    const partitions: Map<string, { key: K; values: V[] }>[] = Array.from({ length: reducers }, () => new Map());
    for (const [k, group] of local) {
      const values = job.combine ? [job.combine(group.key, group.values)] : group.values;
      partitions[hashString(k) % reducers].set(k, { key: group.key, values });
    }
    return partitions;
  }));

  // Shuffle and reduce: reducer r pulls partition r from every map task.
  const results = new Map<string, Out>();
  for (let r = 0; r < reducers; r++) {
    const merged = new Map<string, { key: K; values: V[] }>();
    for (const partitions of mapOutputs) {
      for (const [k, group] of partitions[r]) {
        const target = merged.get(k) ?? { key: group.key, values: [] };
        target.values.push(...group.values);
        merged.set(k, target);
      }
    }
    for (const k of [...merged.keys()].sort()) {
      const { key, values } = merged.get(k)!;
      results.set(k, job.reduce(key, values));
    }
  }
  return results;
}

// The application job: distinct viewers and add-to-cart conversions per product per day.
interface AccessLogLine { timestamp: string; visitorId: string; path: string; method: string }
type ProductDay = { productId: string; day: string };
type Signal = { viewers: Set<string>; adders: Set<string> };

const productPage = /^\/products\/([A-Za-z0-9-]+)$/;
const addToCart = /^\/cart\/items\/([A-Za-z0-9-]+)$/;

export const productEngagementJob: MapReduceJob<AccessLogLine, ProductDay, Signal, { viewers: number; adders: number; conversion: number }> = {
  map(line, emit) {
    const day = line.timestamp.slice(0, 10);
    const view = line.method === "GET" ? productPage.exec(line.path) : null;
    if (view) emit({ productId: view[1], day }, { viewers: new Set([line.visitorId]), adders: new Set() });
    const add = line.method === "POST" ? addToCart.exec(line.path) : null;
    if (add) emit({ productId: add[1], day }, { viewers: new Set(), adders: new Set([line.visitorId]) });
  },
  combine(_key, values) {
    // Set union is associative and commutative, so local pre-aggregation is safe.
    return values.reduce((acc, v) => ({
      viewers: new Set([...acc.viewers, ...v.viewers]),
      adders: new Set([...acc.adders, ...v.adders]),
    }));
  },
  reduce(key, values) {
    const all = productEngagementJob.combine!(key, values);
    const viewers = all.viewers.size;
    const adders = [...all.adders].filter((v) => all.viewers.has(v)).length;
    return { viewers, adders, conversion: viewers === 0 ? 0 : adders / viewers };
  },
  keyToString: (k) => `${k.productId}|${k.day}`,
};

// Usage
declare function readLogSplit(path: string): AsyncIterable<AccessLogLine>;
const splits = ["logs/2026-12-01/part-000.gz", "logs/2026-12-01/part-001.gz"].map(readLogSplit);
const report = await runMapReduce(productEngagementJob, splits, 8);
console.log(report.get("sofa-oslo-3|2026-12-01"));
```

Notice what the job author writes: three small functions with no knowledge of machines, networks, or failures. The combiner is safe because set union does not care about grouping or order. Notice also a classic weakness: shipping visitor sets is expensive for popular products. In production you would emit `(productId, day, visitorId)` as the key in a first job to deduplicate, then count in a second job, or use an approximate distinct counter such as HyperLogLog.

## When to use

- You need to process datasets that are too large for one machine, in batch, with results in minutes or hours.
- The computation fits the shape "transform each record, group by key, aggregate each group", such as counting, indexing, joining, or building inverted indexes.
- The work is [embarrassingly parallel](https://en.wikipedia.org/wiki/Embarrassingly_parallel) per record, and aggregation per key can proceed independently.
- You run on commodity machines where failures are routine and must be handled automatically.
- You want a simple, constrained model that many developers can use correctly.

## When to not use

- You need low-latency or continuous results; use [Stream Processing](../stream-processing/).
- The algorithm is iterative (graph algorithms, machine learning training) and would chain dozens of jobs that each write to disk; dataflow engines such as Apache Spark keep intermediate data in memory and fit far better.
- The data fits comfortably on one machine. A single process, or a columnar database, will be faster and much simpler.
- You can express the query in SQL against a warehouse or lakehouse engine that already parallelizes it for you.
- The work needs fine-grained coordination or shared mutable state between tasks; consider [Fork-Join](../fork-join/) within one machine or a different distributed design.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Scales to thousands of machines with a very simple programming model | High latency: each job is a full batch with disk writes between stages |
| Automatic fault tolerance by re-running deterministic tasks | Iterative and multi-stage algorithms become long chains of jobs |
| Moves computation to the data, saving network bandwidth | The shuffle is expensive and sensitive to key skew |
| Pure functions make jobs easy to test and reason about | Restrictive: many computations need awkward contortions to fit |
| Works on commodity hardware and cheap storage | Largely superseded in practice by higher-level dataflow and SQL engines |

The central tension is simplicity versus expressiveness. MapReduce succeeded because the model is so constrained that a framework can parallelize and recover anything written in it. The same constraint makes multi-step pipelines clumsy and slow, because every step materializes its output. That is why most new work uses dataflow engines (Spark, Flink, Apache Beam) or SQL engines that compile queries into graphs of map-like and reduce-like stages. The pattern lives on inside those systems even when nobody writes a `reduce` function by hand.

## Implementation notes

- **Keep map and reduce deterministic.** No random numbers, clocks, or external calls whose results change, or re-executed tasks will produce different output.
- **Use combiners for associative aggregates.** They often cut shuffle volume by orders of magnitude.
- **Watch for skew.** One very hot key (a bot visitor, a null product ID) sends most data to one reducer and stalls the job. Filter, salt the key, or use a custom partitioner.
- **Write output atomically.** Reducers write to temporary files and rename on success, so a retried task never leaves partial output.
- **Chain jobs deliberately.** Complex pipelines become sequences of jobs; an orchestrator should track their dependencies, as in [Pipes and Filters](../pipes-and-filters/).
- **Test locally.** Because the model is pure, an in-memory runner like the one above makes an excellent test harness for job logic.

## Known uses

- Google's original MapReduce system, described by Jeffrey Dean and Sanjay Ghemawat in 2004, which Google used for building its web search index among many other tasks.
- Apache Hadoop MapReduce, the open-source implementation that, together with HDFS, defined the early big data ecosystem.
- Apache Spark, Apache Flink, and Apache Beam generalize the model into graphs of operators that include `map`, `flatMap`, `groupByKey`, and `reduceByKey`.
- Apache CouchDB uses map and reduce functions to define its views.
- MongoDB offered a `mapReduce` command, later deprecated in favor of its aggregation pipeline.

## Related patterns

- [Fork-Join](../fork-join/): splits work recursively across threads on one machine; MapReduce splits across machines and adds a keyed shuffle.
- [Scatter-Gather](../scatter-gather/): sends one request to many responders and aggregates replies; MapReduce partitions data, not requests.
- [Orchestrator-Workers](../orchestrator-workers/): the coordinator-and-workers shape that MapReduce's master and tasks follow.
- [Stream Processing](../stream-processing/): the continuous counterpart, processing unbounded data as it arrives.
- [Fixed Partitions](../fixed-partitions/): the partitioning technique behind the shuffle's hash-mod-R assignment.
- [Pipes and Filters](../pipes-and-filters/): the broader style for chaining processing stages, which multi-job MapReduce pipelines follow.
- [Extract, Transform, Load](../extract-transform-load/): MapReduce jobs were a common transform engine for large-scale ETL.
- [Data Lake](../data-lake/): the kind of storage MapReduce jobs typically read from and write to.

## References and further reading

- Jeffrey Dean and Sanjay Ghemawat, "MapReduce: Simplified Data Processing on Large Clusters", OSDI 2004. <https://research.google/pubs/mapreduce-simplified-data-processing-on-large-clusters/>
- Jeffrey Dean and Sanjay Ghemawat, "MapReduce: Simplified Data Processing on Large Clusters", *Communications of the ACM* 51(1), 2008. <https://doi.org/10.1145/1327452.1327492>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 10, "Batch Processing". <https://dataintensive.net/>
- Tom White, *Hadoop: The Definitive Guide*, 4th edition, O'Reilly Media, 2015. <https://www.oreilly.com/library/view/hadoop-the-definitive/9781491901687/>
- Jimmy Lin and Chris Dyer, *Data-Intensive Text Processing with MapReduce*, Morgan & Claypool, 2010.
- Matei Zaharia et al., "Resilient Distributed Datasets: A Fault-Tolerant Abstraction for In-Memory Cluster Computing", NSDI 2012. <https://www.usenix.org/conference/nsdi12/technical-sessions/presentation/zaharia>
- Apache Hadoop, "MapReduce Tutorial". <https://hadoop.apache.org/docs/stable/hadoop-mapreduce-client/hadoop-mapreduce-client-core/MapReduceTutorial.html>
- Wikipedia, "MapReduce". <https://en.wikipedia.org/wiki/MapReduce>
