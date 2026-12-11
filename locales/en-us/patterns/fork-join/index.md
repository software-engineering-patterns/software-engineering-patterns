---
title: Fork-Join
slug: fork-join
category: concurrency
kind: pattern
summary: Split a task into independent subtasks, run them in parallel, wait for all of them to finish, and combine their results, recursively until the pieces are small enough to solve directly.
aliases:
  - Fork/Join
  - Divide and conquer parallelism
  - Spawn-sync
tags:
  - parallelism
  - divide-and-conquer
  - multicore
  - data-parallelism
related:
  - work-stealing
  - thread-pool
  - mapreduce
  - scatter-gather
  - barrier
  - structured-concurrency
  - future-and-promise
  - monoid
---

# Fork-Join

## Summary

Fork-Join parallelizes a computation by splitting it into subtasks (the fork), running them concurrently, waiting for every one of them (the join), and merging their results. Applied recursively, it turns a [divide-and-conquer algorithm](https://en.wikipedia.org/wiki/Divide-and-conquer_algorithm) into a parallel one: big problems split until the pieces fall below a threshold, small pieces are solved sequentially, and results merge back up the tree. It is the standard way to use every core of a machine for one large CPU-bound job.

## Also known as

Fork/Join (Java's framework), divide-and-conquer parallelism, and spawn-sync (Cilk's keywords for fork and join).

## Intent

Reduce the elapsed time of a large, divisible computation by running independent parts of it in parallel, while keeping the program's structure as simple as the sequential divide-and-conquer version.

## Problem

Every night, a payments company reconciles the previous day's ledger: about 20 million entries of charges, refunds, and fees across 40,000 merchants. The job computes gross volume, refunds, and fees per merchant and compares them with the bank's settlement file. Written as a single loop it takes 40 minutes on one core, while the other 15 cores on the batch machine sit idle. The settlement window is 30 minutes.

The obvious fix is to cut the ledger into 16 equal chunks, one per core. That helps, but less than expected: chunks are not equally expensive (some contain currency conversions, some merchants have pathological numbers of tiny refunds), so a few chunks finish late and the rest of the machine waits for them. Meanwhile, someone suggests sharing one global `Map` of totals between threads, which brings locks, contention, and the risk of a [race condition](https://en.wikipedia.org/wiki/Race_condition) in the most money-sensitive code the company has.

What the job needs is a way to split work into pieces small enough to balance, have each piece produce its own partial result with no shared writes, and combine partial results in a way that gives exactly the same answer as the sequential loop.

## Context and forces

- **The work is divisible.** The input can be split into parts that can be processed independently.
- **Partial results must combine.** The merge operation has to be [associative](https://en.wikipedia.org/wiki/Associative_property) so that the grouping of the split does not change the answer; totals, counts, minimums, and sorted runs qualify.
- **Granularity matters.** Every task has overhead to create, schedule, and (in some runtimes) copy data to. Too-fine tasks waste time on overhead; too-coarse tasks leave cores idle. See [granularity](https://en.wikipedia.org/wiki/Granularity_(parallel_computing)).
- **Load is uneven.** Equal-sized pieces of data are rarely equal-cost pieces of work.
- **Sequential parts limit speedup.** Splitting, merging, and loading input are often sequential, and [Amdahl's law](https://en.wikipedia.org/wiki/Amdahl%27s_law) caps the gain accordingly.
- **Shared writes destroy the benefit.** Locks or contended atomics inside the parallel part turn parallel code back into serial code with extra steps.

## Solution

Write the computation as a recursive function with a sequential base case:

1. If the problem is smaller than a threshold, solve it directly with ordinary sequential code.
2. Otherwise, split it into two or more independent subproblems.
3. Fork: start solving the subproblems concurrently. A common refinement is to fork all but one and solve the last in the current thread, which saves a task.
4. Join: wait for every subproblem to finish.
5. Combine the partial results and return.

Melvin Conway described fork and join as primitives for multiprocessor systems in 1963. Doug Lea's 2000 paper "A Java Fork/Join Framework" turned the recursive form into a practical library, and the same design underlies Java's `ForkJoinPool`, parallel streams, and many other runtimes.

The participants are:

- **Task**: a description of a subproblem, often just an index range over shared, read-only input.
- **Threshold**: the size below which a task runs sequentially.
- **Splitter**: divides a task into subtasks.
- **Solver**: the sequential algorithm for small tasks.
- **Combiner**: merges partial results; ideally associative with an identity value, which makes it a [Monoid](../monoid/).
- **Executor**: a pool of worker threads that runs forked tasks, usually scheduled by [Work Stealing](../work-stealing/) so that uneven tasks balance themselves.

Fork-Join describes the *shape* of the computation. Work Stealing describes how a runtime *schedules* the tasks it creates. They are separate ideas that are almost always used together.

## Structure

```mermaid
flowchart TB
    R["reconcile(0..20M)"] -->|fork| A["reconcile(0..10M)"]
    R -->|fork| B["reconcile(10M..20M)"]
    A -->|fork| A1["solve 0..5M"]
    A -->|fork| A2["solve 5M..10M"]
    B -->|fork| B1["solve 10M..15M"]
    B -->|fork| B2["solve 15M..20M"]
    A1 -->|join| MA[merge]
    A2 -->|join| MA
    B1 -->|join| MB[merge]
    B2 -->|join| MB
    MA -->|join| M[merge: totals per merchant]
    MB -->|join| M
```

The tree grows downward by splitting until each leaf is below the threshold (in a real run there are many more levels and leaves than drawn). Leaves run in parallel on the worker pool. Results flow back up: each internal node joins its children and merges their results, and the root's merge is the final answer. Because the merge is associative, the result does not depend on the order in which leaves finish.

## Example

Node.js runs JavaScript on one thread per isolate, so CPU parallelism means [worker threads](https://nodejs.org/api/worker_threads.html). The recursion and merging run on the main thread; leaves run in a small worker pool. The same file serves as both the main program and the worker script.

```typescript
import { Worker, isMainThread, parentPort } from "node:worker_threads";
import { availableParallelism } from "node:os";

interface LedgerEntry {
  merchantId: string;
  kind: "charge" | "refund" | "fee";
  amountCents: number;
}

interface MerchantTotal { grossCents: number; refundsCents: number; feesCents: number }
type MerchantTotals = Record<string, MerchantTotal>;

// Sequential solver: runs inside a worker on one leaf.
function summarize(entries: readonly LedgerEntry[]): MerchantTotals {
  const totals: MerchantTotals = {};
  for (const entry of entries) {
    const total = (totals[entry.merchantId] ??= { grossCents: 0, refundsCents: 0, feesCents: 0 });
    if (entry.kind === "charge") total.grossCents += entry.amountCents;
    else if (entry.kind === "refund") total.refundsCents += entry.amountCents;
    else total.feesCents += entry.amountCents;
  }
  return totals;
}

// Combiner: associative, with {} as the identity.
function mergeTotals(left: MerchantTotals, right: MerchantTotals): MerchantTotals {
  const merged: MerchantTotals = { ...left };
  for (const [merchantId, r] of Object.entries(right)) {
    const l = merged[merchantId];
    merged[merchantId] = l
      ? { grossCents: l.grossCents + r.grossCents, refundsCents: l.refundsCents + r.refundsCents, feesCents: l.feesCents + r.feesCents }
      : r;
  }
  return merged;
}
```

A minimal pool hands each leaf to an idle worker and queues the rest. A production pool would also replace crashed workers; see [Thread Pool](../thread-pool/).

```typescript
interface QueuedJob<In, Out> { input: In; resolve: (output: Out) => void; reject: (error: unknown) => void }

class WorkerPool<In, Out> {
  private readonly idle: Worker[] = [];
  private readonly queue: QueuedJob<In, Out>[] = [];

  constructor(script: URL, size: number) {
    for (let i = 0; i < size; i++) this.idle.push(new Worker(script));
  }

  run(input: In): Promise<Out> {
    return new Promise((resolve, reject) => {
      this.queue.push({ input, resolve, reject });
      this.dispatch();
    });
  }

  private dispatch(): void {
    while (this.idle.length > 0 && this.queue.length > 0) {
      const worker = this.idle.pop() as Worker;
      const job = this.queue.shift() as QueuedJob<In, Out>;
      const onMessage = (output: Out) => {
        cleanup();
        this.idle.push(worker);
        job.resolve(output);
        this.dispatch();
      };
      const onError = (error: unknown) => {
        cleanup();
        job.reject(error);
      };
      const cleanup = () => {
        worker.off("message", onMessage);
        worker.off("error", onError);
      };
      worker.on("message", onMessage);
      worker.on("error", onError);
      worker.postMessage(job.input);
    }
  }

  async close(): Promise<void> {
    await Promise.all(this.idle.map((worker) => worker.terminate()));
  }
}
```

The fork-join function itself is short. Both halves are forked, `Promise.all` is the join, and the merge happens on the way back up.

```typescript
const LEAF_SIZE = 250_000; // tuned by measurement: large enough to amortize copying to a worker

async function reconcile(
  entries: readonly LedgerEntry[],
  from: number,
  to: number,
  pool: WorkerPool<readonly LedgerEntry[], MerchantTotals>,
): Promise<MerchantTotals> {
  if (to - from <= LEAF_SIZE) return pool.run(entries.slice(from, to));
  const middle = from + Math.floor((to - from) / 2);
  const [left, right] = await Promise.all([
    reconcile(entries, from, middle, pool),
    reconcile(entries, middle, to, pool),
  ]);
  return mergeTotals(left, right);
}

declare function loadLedger(day: string): Promise<LedgerEntry[]>;
declare function compareWithSettlement(day: string, totals: MerchantTotals): Promise<void>;

if (isMainThread) {
  const day = "2026-12-10";
  const entries = await loadLedger(day);
  const pool = new WorkerPool<readonly LedgerEntry[], MerchantTotals>(new URL(import.meta.url), availableParallelism());
  try {
    const totals = await reconcile(entries, 0, entries.length, pool);
    await compareWithSettlement(day, totals);
  } finally {
    await pool.close();
  }
} else {
  parentPort?.on("message", (chunk: LedgerEntry[]) => parentPort?.postMessage(summarize(chunk)));
}
```

The leaves outnumber the workers (halving 20 million entries until each piece is at most 250,000 gives 128 leaves for 16 workers), which is deliberate: when a leaf is unexpectedly expensive, the other workers keep pulling the remaining leaves instead of waiting, so the uneven-chunk problem mostly disappears. And because `mergeTotals` is associative, the answer is identical to running `summarize` over the whole ledger, which makes the parallel version easy to test against the sequential one.

## When to use

- A CPU-bound job over a large dataset can be split into independent parts: aggregations, sorting, searching, image or video processing, simulations with independent trials.
- The algorithm is naturally recursive (merge sort, quicksort, tree traversal, numerical integration by subdivision).
- Partial results combine with an associative operation.
- You have multiple cores and the job's elapsed time matters.
- Inside one request, you need several independent computations whose results are combined before replying.

## When to not use

- The data fits in a few milliseconds of sequential work. Task overhead will exceed the gain.
- Subtasks depend on each other's intermediate results during the computation. Use a [Barrier](../barrier/) between phases or a pipeline instead.
- The work is mostly waiting on I/O. Plain concurrency with futures is enough; you do not need parallel CPUs.
- The dataset is larger than one machine. Use [MapReduce](../mapreduce/) or a distributed engine, which apply the same split-and-combine idea across a cluster with fault tolerance.
- The merge is not associative or not cheap. A merge that is as expensive as the leaves makes the root a sequential bottleneck.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Uses every core for one job, often with near-linear speedup | Task creation, scheduling, and data copying add overhead |
| Keeps the sequential algorithm's structure and readability | Threshold tuning is workload- and hardware-specific |
| Partial results avoid shared writes and locks | Associativity is required for correct, deterministic results |
| Many small tasks balance uneven work automatically | Sequential split, merge, and I/O limit speedup (Amdahl's law) |
| Deterministic results make testing against the sequential version easy | Exceptions and cancellation across many subtasks need care |

The central tension is granularity. Fine-grained tasks balance load well and keep every core busy, and coarse-grained tasks keep overhead low. The recursive form with a threshold handles both: the tree is deep enough to produce many more tasks than cores, and the leaves are big enough to amortize their cost. Start with a leaf that takes roughly a millisecond or more of work, measure, and adjust; the right answer for a JVM with shared memory is very different from Node.js, where every leaf's input is copied to another thread.

## Implementation notes

- **Avoid copying in Node.js.** Structured cloning arrays of objects is expensive. For real workloads, store the ledger in columnar typed arrays on a `SharedArrayBuffer` and send only index ranges to workers, so the fork costs almost nothing.
- **Compute one half yourself.** In thread-based runtimes, the classic idiom is to fork the left half, compute the right half in the current thread, then join the left. It halves the number of tasks.
- **Do not block a pool thread while joining** unless the runtime supports it. Java's `ForkJoinPool` lets a joining thread run other tasks while it waits; a plain fixed thread pool can deadlock when every thread waits on tasks still sitting in the queue.
- **Propagate failure and cancel siblings.** When one leaf fails, there is usually no point finishing the others. Scope-based APIs from [Structured Concurrency](../structured-concurrency/) cancel siblings automatically.
- **Watch floating-point merges.** Floating-point addition is not exactly associative, so parallel sums can differ in the last digits from sequential ones. Use integers (cents, as above) or compensated summation when exact reproducibility matters.
- **Benchmark against the sequential version** at several input sizes. Below some size, the parallel version will be slower, and the dispatching code should fall back to sequential.

## Known uses

- Java's `ForkJoinPool` and `RecursiveTask` (Java 7), which also power parallel streams.
- .NET's Task Parallel Library: `Parallel.Invoke`, `Parallel.For`, and PLINQ.
- Cilk and OpenCilk, whose `cilk_spawn` and `cilk_sync` keywords express fork and join directly.
- OpenMP parallel regions and tasks with `taskwait` in C, C++, and Fortran.
- Rust's Rayon library, whose `join` function is the building block for its parallel iterators.
- Intel oneTBB's `parallel_invoke`, `task_group`, and `parallel_reduce`.

## Related patterns

- [Work Stealing](../work-stealing/): the scheduling algorithm that makes fork-join efficient by letting idle workers take tasks from busy ones.
- [Thread Pool](../thread-pool/): the worker threads that execute forked tasks.
- [MapReduce](../mapreduce/): split, process, and combine across a cluster instead of across cores.
- [Scatter-Gather](../scatter-gather/): the messaging relative, which fans a request out to several recipients and aggregates their replies.
- [Barrier](../barrier/): synchronizes parallel workers between phases of a computation, where a join waits once at the end.
- [Structured Concurrency](../structured-concurrency/): makes fork and join lexical scopes, with automatic cancellation and error propagation.
- [Future and Promise](../future-and-promise/): forked subtasks usually return futures, and joining is awaiting them.
- [Monoid](../monoid/): the algebraic shape (associative merge plus identity) that makes combining partial results correct.

## References and further reading

- Doug Lea, "A Java Fork/Join Framework", Proceedings of the ACM 2000 Conference on Java Grande, 2000. <https://doi.org/10.1145/337449.337465>
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, 2nd edition, Addison-Wesley, 1999.
- Melvin E. Conway, "A Multiprocessor System Design", AFIPS Fall Joint Computer Conference, 1963.
- Timothy G. Mattson, Beverly A. Sanders, and Berna L. Massingill, *Patterns for Parallel Programming*, Addison-Wesley, 2004.
- Michael McCool, Arch D. Robison, and James Reinders, *Structured Parallel Programming: Patterns for Efficient Computation*, Morgan Kaufmann, 2012.
- Oracle, Java SE 21 API documentation, "ForkJoinPool". <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ForkJoinPool.html>
- Microsoft, "Task Parallel Library (TPL)". <https://learn.microsoft.com/en-us/dotnet/standard/parallel-programming/task-parallel-library-tpl>
- Wikipedia, "Fork–join model". <https://en.wikipedia.org/wiki/Fork%E2%80%93join_model>
