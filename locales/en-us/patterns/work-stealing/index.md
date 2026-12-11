---
title: Work Stealing
slug: work-stealing
category: concurrency
kind: pattern
summary: Give each worker its own double-ended queue of tasks and let idle workers steal from the far end of a busy worker's queue, so load balances itself without a shared central queue.
aliases:
  - Work-stealing scheduler
  - Task stealing
tags:
  - scheduling
  - load-balancing
  - parallelism
  - multicore
related:
  - fork-join
  - thread-pool
  - producer-consumer
  - competing-consumers
  - ring-buffer
  - structured-concurrency
  - barrier
---

# Work Stealing

## Summary

In a work-stealing scheduler, every worker thread owns a double-ended queue (deque) of tasks. A worker pushes the tasks it creates onto the bottom of its own deque and pops work from the bottom too. When its deque is empty, it becomes a thief: it picks another worker at random and steals a task from the *top* of that worker's deque. Busy workers rarely touch shared state, idle workers find work quickly, and the load balances itself, which is why nearly every modern task runtime uses it.

## Also known as

Work-stealing scheduler, task stealing. The opposite policy, where busy workers push surplus tasks to idle ones or to a central queue, is called work sharing.

## Intent

Keep every worker busy on dynamically created, unevenly sized tasks, with as little synchronization and as much cache [locality](https://en.wikipedia.org/wiki/Locality_of_reference) as possible.

## Problem

A search team has to reindex a product catalog after a schema change. The catalog is a category tree: "Home" contains "Kitchen", which contains "Small appliances", which contains "Kettles", and so on, with products at every level. Some branches are tiny; "Electronics" alone holds 40% of the products. Nobody knows the shape of the tree in advance; you discover children only by fetching a category page.

The first attempt hands one top-level category to each of eight workers. Seven finish in minutes, and the "Electronics" worker runs for an hour. The second attempt puts every task in one shared queue that all workers pull from. Balance is now good, but each fetched category pushes dozens of new tasks, and the shared queue becomes the hottest object in the program: in a multi-threaded runtime every push and pop contends on the same lock or atomic, and the queue grows breadth-first, holding hundreds of thousands of pending product tasks in memory at once.

The job needs dynamic balancing like the shared queue, without the shared queue.

## Context and forces

- **Tasks create tasks.** Recursive and tree-shaped work ([Fork-Join](../fork-join/), graph traversal, parsers, crawlers) generates its own work as it runs.
- **Task costs are unpredictable.** Static partitioning cannot know which branch is the expensive one.
- **Shared queues contend.** A single queue that every worker touches on every operation limits scaling on many cores.
- **Locality pays.** A task created by a worker usually works on data that worker just touched and still has in cache.
- **Memory should stay bounded.** Breadth-first expansion of a large tree can hold far more pending work than depth-first expansion.
- **Idle workers are waste.** But looking for work also costs something, so searching must be cheap and rare when everyone is busy.

## Solution

Give each worker a [double-ended queue](https://en.wikipedia.org/wiki/Double-ended_queue) with two kinds of access:

- **The owner works at the bottom.** It pushes newly created tasks onto the bottom and pops from the bottom. That is last in, first out, so the owner runs depth-first, on the freshest and most cache-friendly tasks, and keeps its deque short.
- **Thieves take from the top.** When a worker's own deque is empty, it chooses a victim, usually at random, and steals the oldest task at the top of the victim's deque. In recursive workloads the oldest task tends to be the largest remaining subproblem (a whole subtree), so one steal transfers a lot of work and thieves come back rarely.

Because the owner and thieves work at opposite ends, they conflict only when the deque has one item left. Concurrent implementations such as the Chase-Lev deque make the owner's push and pop nearly free, and use a single [compare-and-swap](https://en.wikipedia.org/wiki/Compare-and-swap) to settle the race over the last item.

Robert Blumofe and Charles Leiserson proved in 1999 that randomized work stealing executes a fully strict multithreaded computation with total work *T₁* and critical-path length *T∞* on *P* processors in expected time *T₁/P + O(T∞)*, which is asymptotically optimal, and with space at most *P* times the sequential space. The idea dates back at least to F. Warren Burton and M. Ronan Sleep's 1981 work on functional programs, and the Cilk language made it practical.

The participants are:

- **Worker**: a thread (or, in the example, an asynchronous loop) that executes tasks.
- **Deque**: one per worker; bottom for the owner, top for thieves.
- **Task**: a unit of work that may spawn further tasks onto its worker's deque.
- **Victim selection**: usually uniform random, sometimes biased toward nearby cores.
- **Termination detection and parking**: how idle workers sleep when there is nothing to steal, and how the scheduler knows all work is done.

## Structure

```mermaid
flowchart LR
    subgraph W1[Worker 1: busy]
        D1["deque: top [crawl Electronics/TV] ... [reindex P-17] bottom"]
    end
    subgraph W2[Worker 2: busy]
        D2["deque: top [crawl Garden] ... bottom"]
    end
    subgraph W3[Worker 3: idle]
        D3["deque: empty"]
    end
    W1 -- "push/pop bottom (LIFO)" --> D1
    W2 -- "push/pop bottom (LIFO)" --> D2
    W3 -. "steal top (oldest, biggest)" .-> D1
```

Workers 1 and 2 are busy, each working depth-first at the bottom of its own deque without touching anyone else's. Worker 3 has run dry, picks worker 1 at random, and steals the task at the top of worker 1's deque, which is an entire unexplored subcategory. Worker 3 then expands that subtree into its own deque and is busy for a long time without stealing again.

## Example

This scheduler applies the policy to an asynchronous crawl. In a single JavaScript thread the "workers" are concurrent async loops, so the example bounds in-flight I/O at the worker count and shows the scheduling discipline (own-deque LIFO, steal-oldest FIFO, sleeping and waking, termination) exactly as a multi-threaded runtime uses it. In a multi-threaded runtime the deque would need the lock-free Chase-Lev algorithm; here the event loop makes each operation atomic.

```typescript
export class WorkDeque<T> {
  private items: (T | undefined)[] = new Array(16);
  private top = 0;    // next index a thief takes
  private bottom = 0; // next free index for the owner

  get size(): number {
    return this.bottom - this.top;
  }

  pushBottom(item: T): void {
    if (this.size === this.items.length) this.grow();
    this.items[this.bottom % this.items.length] = item;
    this.bottom++;
  }

  popBottom(): T | undefined {
    if (this.size === 0) return undefined;
    this.bottom--;
    return this.take(this.bottom);
  }

  stealTop(): T | undefined {
    if (this.size === 0) return undefined;
    const item = this.take(this.top);
    this.top++;
    return item;
  }

  private take(index: number): T | undefined {
    const slot = index % this.items.length;
    const item = this.items[slot];
    this.items[slot] = undefined; // let the garbage collector reclaim finished tasks
    return item;
  }

  private grow(): void {
    const next = new Array<T | undefined>(this.items.length * 2);
    for (let i = this.top; i < this.bottom; i++) next[i % next.length] = this.items[i % this.items.length];
    this.items = next;
  }
}

export type Job = (spawn: (child: Job) => void) => Promise<void>;
export interface WorkerStats { executed: number; stolen: number }

export class WorkStealingScheduler {
  private readonly deques: WorkDeque<Job>[];
  private readonly stats: WorkerStats[];
  private readonly sleepers: Array<() => void> = [];
  private readonly errors: unknown[] = [];
  private outstanding = 0; // queued plus running

  constructor(private readonly workers: number, private readonly random: () => number = Math.random) {
    this.deques = Array.from({ length: workers }, () => new WorkDeque<Job>());
    this.stats = Array.from({ length: workers }, () => ({ executed: 0, stolen: 0 }));
  }

  async run(roots: readonly Job[]): Promise<WorkerStats[]> {
    roots.forEach((job, i) => this.submit(i % this.workers, job));
    await Promise.all(this.deques.map((_, id) => this.workerLoop(id)));
    if (this.errors.length > 0) throw new AggregateError(this.errors, `${this.errors.length} jobs failed`);
    return this.stats;
  }

  private submit(workerId: number, job: Job): void {
    this.outstanding++;
    this.deques[workerId].pushBottom(job);
    this.sleepers.shift()?.(); // wake one idle worker so it can steal
  }

  private async workerLoop(id: number): Promise<void> {
    for (;;) {
      const job = this.deques[id].popBottom() ?? this.steal(id);
      if (job) {
        try {
          await job((child) => this.submit(id, child)); // children go to this worker's own deque
        } catch (error) {
          this.errors.push(error);
        } finally {
          this.stats[id].executed++;
          if (--this.outstanding === 0) for (const wake of this.sleepers.splice(0)) wake();
        }
        continue;
      }
      if (this.outstanding === 0) return; // nothing queued or running anywhere: done
      await new Promise<void>((resolve) => this.sleepers.push(resolve));
    }
  }

  private steal(thief: number): Job | undefined {
    const start = Math.floor(this.random() * this.workers);
    for (let k = 0; k < this.workers; k++) {
      const victim = (start + k) % this.workers;
      if (victim === thief) continue;
      const job = this.deques[victim].stealTop();
      if (job) {
        this.stats[thief].stolen++;
        return job;
      }
    }
    return undefined;
  }
}
```

The crawl itself is a recursive job. Each category page spawns a job per subcategory and a job per product, and the scheduler takes care of who runs what.

```typescript
interface CategoryPage { id: string; childCategoryIds: string[]; productIds: string[] }

declare function fetchCategory(id: string): Promise<CategoryPage>;
declare function reindexProduct(productId: string): Promise<void>;

let reindexed = 0;

const crawl = (categoryId: string): Job => async (spawn) => {
  const page = await fetchCategory(categoryId);
  for (const childId of page.childCategoryIds) spawn(crawl(childId));
  for (const productId of page.productIds) {
    spawn(async () => {
      await reindexProduct(productId);
      reindexed++;
    });
  }
};

const scheduler = new WorkStealingScheduler(8);
const stats = await scheduler.run(["electronics", "home", "garden", "toys"].map(crawl));

console.log(`reindexed ${reindexed} products`);
console.table(stats); // a high "stolen" count on one worker shows it helped with Electronics
```

Four roots for eight workers would leave half the workers idle under static assignment. Here the idle workers immediately steal the oldest jobs from the busy ones, which are subcategory crawls, so within a few fetches all eight are busy and stay busy until the last product. Each worker still runs depth-first on its own deque, which keeps the number of pending product jobs small.

## When to use

- Tasks spawn subtasks dynamically: recursive divide and conquer, tree and graph traversal, crawlers, compilers, build systems.
- Task costs vary widely and cannot be predicted, so static partitioning leaves workers idle.
- Many cores would contend on a single shared queue.
- You are building or choosing a general-purpose task runtime that must perform well without per-workload tuning.

## When to not use

- Tasks are uniform and known up front. A static split or a simple parallel loop is cheaper and easier to reason about.
- Tasks arrive from outside (HTTP requests, queue messages) rather than being spawned by running tasks. A shared queue with [Competing Consumers](../competing-consumers/) or a [Thread Pool](../thread-pool/) is simpler, and contention is rarely the bottleneck at request rates.
- Tasks must run in a strict global order or by priority. Stealing reorders execution; use a priority queue or a single ordered queue.
- Tasks are pinned to resources (a GPU, a specific socket, a thread-affine UI toolkit) and cannot run on any worker.
- You have a handful of workers and coarse tasks. The machinery costs more than the imbalance.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Automatic load balancing for irregular, dynamic work | Concurrent deques are subtle; correct lock-free versions need careful memory ordering |
| Owners rarely synchronize; contention appears only when someone is idle | Execution order is nondeterministic, which complicates debugging |
| LIFO local execution keeps caches warm and memory bounded | Stolen tasks lose locality and may touch remote memory |
| Provably efficient for fork-join computations | Idle workers spinning on steal attempts waste CPU unless they park |
| No central bottleneck as core counts grow | No global priority or fairness between tasks |

The central tension is between locality and balance. Running your own tasks depth-first is the most efficient thing a worker can do, and stealing breaks that locality on purpose to fix imbalance. Work stealing resolves the tension by making stealing rare and large: thieves take the oldest, biggest task, so each steal buys a long stretch of local work. When stealing becomes frequent, it usually means tasks are too small or the workload is too flat to benefit from it.

## Implementation notes

- **Use a proven deque.** The Chase-Lev circular deque is the standard lock-free design; correct implementations for weak memory models are subtle, so prefer a library or runtime over writing your own.
- **Park idle workers.** Spinning on failed steals burns CPU. Real schedulers try a few rounds of stealing, then sleep, and are woken when new work appears, much like `sleepers` in the example.
- **Detect termination correctly.** Count queued plus running tasks, as `outstanding` does, or use a phase counter. Checking only that all deques are empty misses tasks that are running and about to spawn children.
- **Steal half, sometimes.** Some runtimes steal half of a victim's deque at once to reduce the number of steals for flat workloads.
- **Mind the join.** In fork-join runtimes a worker that waits for a child should run other tasks (its own or stolen ones) while it waits, rather than blocking the thread.
- **Measure steals.** Per-worker counters of executed and stolen tasks, like `WorkerStats` here, quickly show whether work is too fine-grained or badly distributed.

## Known uses

- Cilk and OpenCilk, the research languages where work stealing was developed and analyzed.
- Java's `ForkJoinPool`, which also serves as the default executor for parallel streams and `CompletableFuture` async methods.
- The .NET thread pool, which gives each worker thread a local queue and lets idle threads steal from others.
- The Go runtime scheduler, where each logical processor has a local run queue of goroutines and idle processors steal from others.
- Tokio, Rust's asynchronous runtime, whose multi-threaded scheduler uses per-worker queues with stealing.
- Rayon for Rust and Intel oneTBB for C++.

## Related patterns

- [Fork-Join](../fork-join/): the program structure that work stealing schedules best; fork-join is *what* to run in parallel, work stealing is *where* and *when*.
- [Thread Pool](../thread-pool/): a set of reusable workers; a pool with a single shared queue is the work-sharing alternative.
- [Producer-Consumer](../producer-consumer/): a shared buffer between producers and consumers, which is exactly the central queue that work stealing avoids.
- [Competing Consumers](../competing-consumers/): load balancing across processes or machines via a shared message queue.
- [Ring Buffer](../ring-buffer/): the circular array behind Chase-Lev deques and the example's `WorkDeque`.
- [Structured Concurrency](../structured-concurrency/): scopes that own spawned tasks, which work-stealing runtimes often execute.
- [Barrier](../barrier/): a phase-based alternative where workers wait for each other instead of sharing work.

## References and further reading

- Robert D. Blumofe and Charles E. Leiserson, "Scheduling Multithreaded Computations by Work Stealing", *Journal of the ACM*, 46(5), 1999. <https://doi.org/10.1145/324133.324234>
- Matteo Frigo, Charles E. Leiserson, and Keith H. Randall, "The Implementation of the Cilk-5 Multithreaded Language", Proceedings of the ACM SIGPLAN Conference on Programming Language Design and Implementation (PLDI), 1998. <https://doi.org/10.1145/277650.277725>
- David Chase and Yossi Lev, "Dynamic Circular Work-Stealing Deque", Proceedings of the ACM Symposium on Parallelism in Algorithms and Architectures (SPAA), 2005. <https://doi.org/10.1145/1073970.1073974>
- Nimar S. Arora, Robert D. Blumofe, and C. Greg Plaxton, "Thread Scheduling for Multiprogrammed Multiprocessors", Proceedings of the ACM Symposium on Parallel Algorithms and Architectures (SPAA), 1998.
- F. Warren Burton and M. Ronan Sleep, "Executing Functional Programs on a Virtual Tree of Processors", Proceedings of the Conference on Functional Programming Languages and Computer Architecture, 1981.
- Maurice Herlihy, Nir Shavit, Victor Luchangco, and Michael Spear, *The Art of Multiprocessor Programming*, 2nd edition, Morgan Kaufmann, 2020.
- Carl Lerche, "Making the Tokio scheduler 10x faster", Tokio blog, 2019. <https://tokio.rs/blog/2019-10-scheduler>
- Oracle, Java SE 21 API documentation, "ForkJoinPool". <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ForkJoinPool.html>
- Wikipedia, "Work stealing". <https://en.wikipedia.org/wiki/Work_stealing>
