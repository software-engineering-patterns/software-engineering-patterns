---
title: Barrier
slug: barrier
category: concurrency
kind: pattern
summary: Make a fixed group of parallel workers wait at a synchronization point until all of them have arrived, then release them together into the next phase.
aliases:
  - Cyclic barrier
  - Rendezvous
  - Synchronization barrier
tags:
  - synchronization
  - parallelism
  - phases
  - bulk-synchronous
related:
  - fork-join
  - work-stealing
  - thread-pool
  - guarded-suspension
  - monitor-object
  - structured-concurrency
  - mapreduce
---

# Barrier

## Summary

A barrier is a synchronization point for a known number of parties. Each party that reaches the barrier stops and waits; when the last one arrives, all of them are released at once and continue into the next phase. A cyclic barrier then resets itself, so the same group can repeat the cycle: compute a phase, meet at the barrier, compute the next phase. It is the backbone of phased parallel algorithms such as simulations, iterative solvers, and stencil computations.

## Also known as

Cyclic barrier (Java's `CyclicBarrier`), rendezvous, and synchronization barrier. A barrier on a GPU thread block is often just called "syncthreads", after CUDA's `__syncthreads()`.

## Intent

Separate a parallel computation into phases such that no worker starts phase *n + 1* until every worker has finished phase *n*, while keeping the workers, their threads, and their local state alive across phases.

## Problem

A retailer simulates inventory across 400 regional warehouses for the next 90 days to decide where to place holiday stock. Each simulated day has two steps. First, every warehouse sells according to its demand forecast. Second, warehouses rebalance: each one moves a fraction of the stock difference toward its neighbors, a lateral transshipment model that is a classic [stencil computation](https://en.wikipedia.org/wiki/Stencil_code). Four worker threads split the warehouses, 100 each, and share the stock levels in shared memory.

The first parallel version simply lets each worker loop over its days. The results change from run to run. The reason is a data race across phases: worker 2 reaches the rebalance step for day 14 and reads the stock of a neighbor owned by worker 3, which is still applying day 14's sales, or has already raced ahead into day 15. Rebalancing reads a mixture of yesterday, today, and tomorrow.

The second version spawns fresh workers for every step of every day and joins them, a [Fork-Join](../fork-join/) per step. The results are now correct, but 180 rounds of starting workers, copying configuration, and warming caches cost more than the simulation itself. What the simulation needs is to keep the four workers running and make them meet at the end of each step.

## Context and forces

- **Phases depend on each other globally.** Step two reads data that every worker wrote in step one.
- **Workers are long-lived.** Creating threads, loading data, and warming caches per phase is too expensive.
- **The number of parties is known.** The same fixed set of workers participates in every phase.
- **The slowest worker sets the pace.** Everyone waits for the last arrival, so imbalance turns directly into idle time.
- **Visibility must be guaranteed.** Writes made before the barrier must be visible to every party after it, which on real hardware requires a [memory barrier](https://en.wikipedia.org/wiki/Memory_barrier) as well as a wait.
- **A missing party hangs everyone.** If one worker crashes, the others wait forever unless the barrier can be broken.

## Solution

Give the group a shared barrier object that knows how many parties to expect. A typical implementation keeps three pieces of state:

- an **arrival count** for the current phase,
- a **generation** (or phase number) that increments each time the barrier trips, and
- a **broken** flag that is set if any party gives up.

When a party arrives, it records the current generation and increments the count. If it is not the last, it waits until the generation changes. The last arrival resets the count to zero, increments the generation, and wakes everyone. Waiting on the generation, rather than on the count, is what makes the barrier safely reusable: a fast party that races into the next phase and arrives again cannot be confused with a slow party that has not yet left the previous one. Classic algorithms achieve the same with "sense reversal".

Many barriers also offer a **barrier action**, code run exactly once per phase by the last arrival before anyone is released, which is handy for swapping buffers, checking convergence, or logging progress. Java's `CyclicBarrier` accepts one; the example returns `true` to the last arrival so the caller can do the same.

The participants are:

- **Parties**: the workers that compute and then arrive.
- **Barrier**: the shared count, generation, and broken flag, plus the wait and wake mechanism.
- **Shared phase data**: what each party writes in one phase and others read in the next.
- **Barrier action** (optional): per-phase work done once, while everyone is stopped.

Do not confuse a barrier with its neighbors. A **join** waits once, for tasks that then end. A **latch** (Java's `CountDownLatch`, C++'s `std::latch`) is one-shot and separates arriving from waiting: some parties count down and others wait. A **phaser** generalizes the barrier to parties that register and deregister dynamically. Leslie Valiant's [bulk synchronous parallel](https://en.wikipedia.org/wiki/Bulk_synchronous_parallel) model turns the barrier into an entire programming model of supersteps.

## Structure

```mermaid
sequenceDiagram
    participant W1 as Worker 1
    participant W2 as Worker 2
    participant W3 as Worker 3
    participant B as Barrier (parties = 3)
    W1->>B: arrive (count 1), wait
    W3->>B: arrive (count 2), wait
    Note over W2: still computing phase n
    W2->>B: arrive (count 3): last
    B->>B: count = 0, generation++
    B-->>W1: release
    B-->>W2: release
    B-->>W3: release
    Note over W1,W3: all start phase n + 1
```

Workers 1 and 3 finish the phase early and wait. Worker 2, the straggler, arrives last; its arrival resets the count, advances the generation, and releases everyone. All three start the next phase knowing that every write from the previous phase is complete and visible.

## Example

The simulation runs on Node.js worker threads, which share memory through a `SharedArrayBuffer`. The barrier itself lives in that shared memory and uses `Atomics` for counting, waiting, and waking. `Atomics.wait` blocks the calling thread, which is exactly what a barrier needs and why this runs inside workers rather than on the main event loop.

```typescript
// shared-barrier.ts
const COUNT = 0;
const GENERATION = 1;
const BROKEN = 2;

export class BrokenBarrierError extends Error {
  constructor(reason: string) {
    super(`barrier broken: ${reason}`);
    this.name = "BrokenBarrierError";
  }
}

export class SharedBarrier {
  private readonly state: Int32Array;

  static createBuffer(): SharedArrayBuffer {
    return new SharedArrayBuffer(3 * Int32Array.BYTES_PER_ELEMENT);
  }

  constructor(buffer: SharedArrayBuffer, private readonly parties: number) {
    this.state = new Int32Array(buffer);
  }

  /** Blocks until all parties arrive. Returns true for exactly one party per phase (the last to arrive). */
  arriveAndWait(timeoutMs = 30_000): boolean {
    if (Atomics.load(this.state, BROKEN) === 1) throw new BrokenBarrierError("another party failed");
    const generation = Atomics.load(this.state, GENERATION);
    const arrived = Atomics.add(this.state, COUNT, 1) + 1;

    if (arrived === this.parties) {
      Atomics.store(this.state, COUNT, 0);
      Atomics.add(this.state, GENERATION, 1);
      Atomics.notify(this.state, GENERATION);
      return true;
    }

    const deadline = Date.now() + timeoutMs;
    while (Atomics.load(this.state, GENERATION) === generation) {
      if (Atomics.load(this.state, BROKEN) === 1) throw new BrokenBarrierError("another party failed");
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        this.break();
        throw new BrokenBarrierError(`timed out after ${timeoutMs} ms`);
      }
      Atomics.wait(this.state, GENERATION, generation, remaining);
    }
    return false;
  }

  /** Releases every waiting party with an error; call it when a party cannot continue. */
  break(): void {
    Atomics.store(this.state, BROKEN, 1);
    Atomics.notify(this.state, GENERATION);
  }
}
```

Each worker runs its share of warehouses through the days. Stock lives in two shared buffers: the rebalance step reads `current` (written by everyone during sales) and writes `next` (only its own warehouses), and the buffers swap at the end of the day. Two barriers per day keep the phases apart.

```typescript
// simulation-worker.ts
import { parentPort, workerData } from "node:worker_threads";
import { SharedBarrier } from "./shared-barrier.js";

interface SimulationInput {
  barrierBuffer: SharedArrayBuffer;
  parties: number;
  stockA: SharedArrayBuffer;
  stockB: SharedArrayBuffer;
  neighbors: number[][]; // neighbors[i] lists warehouses adjacent to warehouse i
  owned: number[];       // warehouses this worker simulates
  days: number;
  transferRate: number;  // share of each stock difference moved per day
}

const input = workerData as SimulationInput;
const barrier = new SharedBarrier(input.barrierBuffer, input.parties);
let current = new Float64Array(input.stockA);
let next = new Float64Array(input.stockB);

const forecastDemand = (warehouse: number, day: number): number =>
  20 + ((warehouse * 7 + day * 13) % 11) + (day % 7 >= 5 ? 15 : 0); // weekend peak

try {
  for (let day = 0; day < input.days; day++) {
    for (const w of input.owned) current[w] = Math.max(0, current[w] - forecastDemand(w, day));

    barrier.arriveAndWait(); // every warehouse has sold before anyone reads a neighbor

    for (const w of input.owned) {
      let flow = 0;
      for (const n of input.neighbors[w]) flow += current[n] - current[w];
      next[w] = current[w] + input.transferRate * flow;
    }

    barrier.arriveAndWait(); // every next[w] is written before anyone reuses current
    [current, next] = [next, current];
  }
  parentPort?.postMessage({ ok: true });
} catch (error) {
  barrier.break(); // do not leave the other workers waiting forever
  throw error;
}
```

The second barrier is easy to forget and is just as necessary as the first. Without it, a fast worker would swap buffers and start the next day's rebalance, writing into the array a slow worker is still reading.

The main thread allocates shared memory, partitions warehouses, starts the workers, and reads the result:

```typescript
// run-simulation.ts
import { Worker } from "node:worker_threads";
import { SharedBarrier } from "./shared-barrier.js";

const WAREHOUSES = 400;
const WORKERS = 4;
const DAYS = 90;
const perWorker = WAREHOUSES / WORKERS;

const stockA = new SharedArrayBuffer(WAREHOUSES * Float64Array.BYTES_PER_ELEMENT);
const stockB = new SharedArrayBuffer(WAREHOUSES * Float64Array.BYTES_PER_ELEMENT);
new Float64Array(stockA).fill(2_500); // opening stock per warehouse

// Regional hubs on a ring: each trades with the hub on either side.
const neighbors = Array.from({ length: WAREHOUSES }, (_, i) => [(i + WAREHOUSES - 1) % WAREHOUSES, (i + 1) % WAREHOUSES]);
const barrierBuffer = SharedBarrier.createBuffer();

const workers = Array.from({ length: WORKERS }, (_, w) =>
  new Worker(new URL("./simulation-worker.js", import.meta.url), {
    workerData: {
      barrierBuffer,
      parties: WORKERS,
      stockA,
      stockB,
      neighbors,
      owned: Array.from({ length: perWorker }, (_, k) => w * perWorker + k),
      days: DAYS,
      transferRate: 0.2,
    },
  }),
);

await Promise.all(
  workers.map((worker) => new Promise((resolve, reject) => {
    worker.once("message", resolve);
    worker.once("error", reject);
  })),
);

const finalStock = new Float64Array(DAYS % 2 === 0 ? stockA : stockB);
const shortages = finalStock.filter((units) => units < 100).length;
console.log(`warehouses below safety stock after ${DAYS} days: ${shortages}`);
```

The simulation now gives the same answer every run, and the four workers stay alive for all 90 days. The plain `Float64Array` writes are safe to read after the barrier because `Atomics` operations are sequentially consistent: everything a worker wrote before its `Atomics.add` is visible to every worker that observes the new generation.

## When to use

- An iterative algorithm runs in lockstep phases, and each phase reads results that all workers produced in the previous one: physical and business simulations, stencil computations, iterative solvers, graph algorithms in supersteps.
- Workers are expensive to create or hold valuable local state (caches, partitions of data), so you want to keep them across phases.
- The number of participants is fixed for the run.
- You need a deterministic result from parallel code that would otherwise race across phases.
- Load testing or benchmarking requires many threads or clients to start an operation at the same moment.

## When to not use

- The computation has a single phase. Use [Fork-Join](../fork-join/) and join once at the end.
- Workers only need to hand items to each other. A queue or channel between stages ([Producer-Consumer](../producer-consumer/)) lets fast stages run ahead instead of waiting.
- Tasks are irregular and dynamically created. Barriers make everyone wait for the slowest; [Work Stealing](../work-stealing/) balances such loads instead.
- One-shot "wait until initialization is done" signals. A latch or a [Future and Promise](../future-and-promise/) is the right tool.
- The participants are distributed across machines with unreliable networks. A distributed barrier needs coordination services and failure handling far beyond this pattern.
- The set of participants changes from phase to phase. Use a phaser-style primitive with dynamic registration.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Simple mental model: phases never overlap | The slowest worker sets the pace for every phase |
| Makes phased parallel algorithms deterministic | One failed or slow party blocks all others unless the barrier can break or time out |
| Keeps workers and their state alive across phases | Blocking waits tie up threads, which is a problem on event loops |
| Provides memory visibility between phases | Synchronization cost per phase limits how fine-grained phases can be |
| Composes with double buffering for clean read and write separation | The number of parties is fixed for cyclic barriers |

The central tension is between simplicity and idle time. A barrier makes reasoning easy, since each phase sees the complete results of the previous one, and it pays for that with every worker waiting for the slowest. Keep that cost low by balancing the work per phase, making phases large relative to the barrier's cost, and removing barriers that are not needed. Some algorithms can replace a global barrier with point-to-point synchronization between neighbors, which lets distant workers drift apart safely.

## Implementation notes

- **Count generations, not just arrivals.** A reusable barrier must distinguish successive phases; the generation counter (or sense reversal) is what prevents a fast party from slipping through the next phase's barrier.
- **Always handle failure.** Give waits a timeout and break the barrier when a party fails, as the example does. Java's `CyclicBarrier` throws `BrokenBarrierException` to every waiter for the same reason.
- **Scale the algorithm with the core count.** A single shared counter becomes a hot spot on large machines. Combining-tree and dissemination barriers, described by Mellor-Crummey and Scott, spread the traffic.
- **Do not block an event loop.** In JavaScript, use `Atomics.wait` only in workers. For async tasks on one thread, an async barrier built from promises (each arrival awaits a shared promise that the last arrival resolves) gives the same phase semantics without blocking.
- **Use the last arrival.** The `true` return (or a barrier action) is the place for once-per-phase work such as a convergence check or progress reporting.
- **Test with skewed timing.** Add random delays to some workers in tests; phase bugs tend to appear only when one worker runs far ahead.

## Known uses

- Java's `CyclicBarrier` and `Phaser` in `java.util.concurrent`.
- .NET's `System.Threading.Barrier`, which supports a post-phase action and dynamic participant counts.
- C++20's `std::barrier` (with a completion function) and the one-shot `std::latch`.
- POSIX threads' `pthread_barrier_wait`.
- OpenMP's `#pragma omp barrier` and the implicit barrier at the end of a parallel loop.
- MPI's `MPI_Barrier` for distributed-memory programs.
- CUDA's `__syncthreads()`, which synchronizes all threads in a GPU thread block.
- Google's Pregel and systems modeled on it (Apache Giraph) run graph algorithms in supersteps separated by global barriers.

## Related patterns

- [Fork-Join](../fork-join/): its join is a one-time wait at the end; a barrier is a recurring wait between phases among long-lived workers.
- [Work Stealing](../work-stealing/): balances irregular work dynamically, the opposite strategy to making everyone wait for the slowest.
- [Thread Pool](../thread-pool/): supplies the workers; be careful not to run barrier parties on a pool smaller than the party count, or the barrier never trips.
- [Guarded Suspension](../guarded-suspension/): the general "wait until a condition holds" pattern that a barrier specializes.
- [Monitor Object](../monitor-object/): a common way to implement a barrier with a lock and a condition variable.
- [Structured Concurrency](../structured-concurrency/): scoped task groups that end with a join, the one-shot cousin of a barrier.
- [MapReduce](../mapreduce/): the shuffle between map and reduce acts as a global barrier across a cluster.

## References and further reading

- John M. Mellor-Crummey and Michael L. Scott, "Algorithms for Scalable Synchronization on Shared-Memory Multiprocessors", *ACM Transactions on Computer Systems*, 9(1), 1991. <https://doi.org/10.1145/103727.103729>
- Leslie G. Valiant, "A Bridging Model for Parallel Computation", *Communications of the ACM*, 33(8), 1990. <https://doi.org/10.1145/79173.79181>
- Maurice Herlihy, Nir Shavit, Victor Luchangco, and Michael Spear, *The Art of Multiprocessor Programming*, 2nd edition, Morgan Kaufmann, 2020.
- Allen B. Downey, *The Little Book of Semaphores*, Green Tea Press. <https://greenteapress.com/wp/semaphores/>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, and Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006.
- Oracle, Java SE 21 API documentation, "CyclicBarrier". <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/CyclicBarrier.html>
- Microsoft, ".NET API reference: Barrier class". <https://learn.microsoft.com/en-us/dotnet/api/system.threading.barrier>
- cppreference.com, "std::barrier". <https://en.cppreference.com/w/cpp/thread/barrier>
- Wikipedia, "Barrier (computer science)". <https://en.wikipedia.org/wiki/Barrier_(computer_science)>
