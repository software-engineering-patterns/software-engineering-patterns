---
title: 屏障
slug: 屏障
category: concurrency
kind: pattern
summary: 让一组固定的并行工作者在一个同步点等待，直到它们全部到达，然后把它们一起释放到下一个阶段。
aliases:
  - 循环屏障
  - 会合
  - 同步屏障
  - Cyclic barrier
  - Rendezvous
  - Synchronization barrier
tags:
  - synchronization
  - parallelism
  - phases
  - bulk-synchronous
related:
  - 分叉-合并
  - 工作窃取
  - 线程池
  - 保护性暂挂
  - 监视器对象
  - 结构化并发
  - mapreduce
---
# 屏障

## 概要

一个屏障是一个针对已知数量参与方的同步点。每一个到达屏障的参与方都会停下来等待；当最后一个到达时，所有参与方都会被同时释放，并继续进入下一个阶段。然后一个循环屏障会重置它自己，所以同一组参与方可以重复这个循环：计算一个阶段，在屏障处会合，计算下一个阶段。它是诸如模拟、迭代求解器和模板计算之类的分阶段并行算法的支柱。

## 别名

循环屏障（Java 的 `CyclicBarrier`）、会合（rendezvous）以及同步屏障（synchronization barrier）。一个 GPU 线程块上的屏障常常就被称为“syncthreads”，这个名字来自 CUDA 的 `__syncthreads()`。

## 意图

把一个并行计算划分为若干阶段，使任何工作者都不会在每一个工作者都完成第 *n* 阶段之前开始第 *n + 1* 阶段，同时让工作者、它们的线程以及它们的局部状态跨越各个阶段保持存活。

## 问题

一个零售商为接下来的 90 天模拟 400 个区域仓库的库存，以决定把节日库存放在哪里。每一个模拟的日子有两个步骤。首先，每一个仓库根据它的需求预测进行销售。其次，仓库进行再平衡：每一个仓库把库存差额的一部分向它的邻居转移，这是一个横向转运模型，也是一个经典的[模板计算](https://en.wikipedia.org/wiki/Stencil_code)。四个工作者线程划分仓库，每个 100 个，并在共享内存中共享库存水平。

第一个并行版本只是让每一个工作者循环处理它的日子。结果每次运行都不一样。原因是一次跨越阶段的数据竞争：工作者 2 到达了第 14 天的再平衡步骤，并读取了一个由工作者 3 拥有的邻居的库存，而工作者 3 仍在应用第 14 天的销售，或者已经抢先进入了第 15 天。再平衡读到的是昨天、今天和明天的混合。

第二个版本为每一天的每一个步骤派生全新的工作者并合并它们，即每个步骤一次[分叉-合并](../分叉-合并/)。现在结果是正确的了，但 180 轮的启动工作者、复制配置和预热缓存，代价比模拟本身还要高。模拟需要的是让四个工作者保持运行，并让它们在每一个步骤结束时会合。

## 背景与制约因素

- **各阶段之间存在全局的依赖。** 第二步读取的是每一个工作者在第一步中写入的数据。
- **工作者是长期存在的。** 为每一个阶段创建线程、加载数据和预热缓存的代价太高。
- **参与方的数量是已知的。** 同一组固定的工作者参与每一个阶段。
- **最慢的工作者决定了节奏。** 每个人都要等待最后一个到达者，所以不均衡会直接变成空闲时间。
- **可见性必须得到保证。** 在屏障之前做出的写入必须在屏障之后对每一个参与方都可见，这在真实的硬件上除了一次等待之外还需要一道[内存屏障](https://en.wikipedia.org/wiki/Memory_barrier)。
- **一个缺席的参与方会让所有人挂起。** 如果一个工作者崩溃了，其他工作者会永远等待下去，除非屏障可以被打破。

## 解决方案

给这一组参与方一个共享的屏障对象，它知道要预期多少个参与方。一个典型的实现保存三份状态：

- 当前阶段的一个**到达计数**，
- 一个在屏障每一次触发时递增的**代**（或阶段编号），以及
- 一个在任何参与方放弃时被设置的**已打破**标志。

当一个参与方到达时，它记录当前的代并递增计数。如果它不是最后一个，它就等待直到代发生变化。最后一个到达者把计数重置为零，递增代，并唤醒所有人。在代上而不是在计数上等待，正是让屏障可以安全地重用的原因：一个抢先进入下一个阶段并再次到达的快速参与方，不会与一个还没有离开上一个阶段的缓慢参与方相混淆。经典的算法用“感知反转”（sense reversal）实现了同样的效果。

许多屏障还提供一个**屏障动作**，即在任何人被释放之前由最后一个到达者在每一个阶段恰好运行一次的代码，这对于交换缓冲区、检查收敛或记录进度很方便。Java 的 `CyclicBarrier` 接受一个屏障动作；示例向最后一个到达者返回 `true`，使调用方可以做同样的事情。

参与者有：

- **参与方**：进行计算然后到达的工作者。
- **屏障**：共享的计数、代和已打破标志，再加上等待和唤醒的机制。
- **共享的阶段数据**：每一个参与方在一个阶段中写入、而其他参与方在下一个阶段中读取的东西。
- **屏障动作**（可选）：在所有人都停下来时完成一次的每阶段工作。

不要把一个屏障与它的邻居们相混淆。一次**合并**只等待一次，等待的是随后就会结束的任务。一个**门闩**（Java 的 `CountDownLatch`，C++ 的 `std::latch`）是一次性的，并且把到达与等待分离开来：一些参与方进行倒计数，而另一些进行等待。一个**相位器**（phaser）把屏障推广到会动态注册和注销的参与方。Leslie Valiant 的[整体同步并行](https://en.wikipedia.org/wiki/Bulk_synchronous_parallel)模型把屏障变成了一整个由超步组成的编程模型。

## 结构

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

工作者 1 和 3 提前完成了这个阶段并开始等待。工作者 2，那个落后者，最后一个到达；它的到达重置了计数，推进了代，并释放了所有人。三者都在知道上一个阶段的每一次写入都已完成并可见的情况下开始下一个阶段。

## 示例

模拟运行在 Node.js 工作者线程上，它们通过一个 `SharedArrayBuffer` 共享内存。屏障本身就存在于那块共享内存中，并使用 `Atomics` 进行计数、等待和唤醒。`Atomics.wait` 会阻塞调用的线程，这恰恰是一个屏障所需要的，也正是为什么这段代码在工作者内部而不是在主事件循环上运行。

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

每一个工作者在这些日子里运行它所负责的那部分仓库。库存存在于两个共享的缓冲区中：再平衡步骤读取 `current`（在销售期间由所有人写入），并写入 `next`（只写它自己的仓库），而两个缓冲区在一天结束时进行交换。每天两个屏障让各阶段保持分开。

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

第二个屏障很容易被忘记，而它与第一个同样必要。没有它，一个快速的工作者会交换缓冲区并开始下一天的再平衡，写入一个缓慢的工作者仍在读取的数组。

主线程分配共享内存，划分仓库，启动工作者，并读取结果：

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

现在模拟每次运行都给出相同的答案，而四个工作者在全部 90 天中都保持存活。在屏障之后读取普通的 `Float64Array` 写入是安全的，因为 `Atomics` 操作是顺序一致的：一个工作者在它的 `Atomics.add` 之前写入的一切，对每一个观察到新代的工作者都是可见的。

## 何时使用

- 一个迭代算法以步调一致的阶段运行，而每一个阶段都读取所有工作者在上一个阶段中产生的结果：物理和业务模拟、模板计算、迭代求解器、以超步进行的图算法。
- 工作者创建起来很昂贵，或者持有有价值的局部状态（缓存、数据的分区），所以你希望让它们跨越各个阶段保持存活。
- 参与者的数量在这次运行中是固定的。
- 你需要从否则会在阶段之间发生竞争的并行代码中得到一个确定性的结果。
- 负载测试或基准测试要求许多线程或客户端在同一时刻开始一个操作。

## 何时不使用

- 计算只有一个阶段。使用[分叉-合并](../分叉-合并/)，并在最后合并一次。
- 工作者只需要把工作项相互交接。阶段之间的一个队列或通道（[生产者-消费者](../生产者-消费者/)）让快速的阶段可以领先运行，而不是等待。
- 任务是不规则的并且是动态创建的。屏障让每个人都等待最慢的那一个；[工作窃取](../工作窃取/)则会均衡这样的负载。
- 一次性的“等待直到初始化完成”的信号。一个门闩或一个[Future 与 Promise](../future-与-promise/)才是正确的工具。
- 参与者分布在有着不可靠网络的多台机器上。一个分布式的屏障需要协调服务和失败处理，远远超出了这个模式的范围。
- 参与者的集合会随阶段而变化。使用一个带有动态注册的相位器式的原语。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 简单的思维模型：各阶段永远不会重叠 | 最慢的工作者决定了每一个阶段的节奏 |
| 让分阶段的并行算法变得确定性 | 一个失败的或缓慢的参与方会阻塞所有其他参与方，除非屏障可以被打破或超时 |
| 让工作者及其状态跨越各个阶段保持存活 | 阻塞的等待会占住线程，这在事件循环上是一个问题 |
| 在各阶段之间提供内存可见性 | 每个阶段的同步代价限制了阶段可以有多细的粒度 |
| 与双缓冲组合，实现清晰的读写分离 | 对于循环屏障，参与方的数量是固定的 |

核心矛盾在于简单性与空闲时间之间。一个屏障让推理变得容易，因为每一个阶段都看到上一个阶段的完整结果，而它为此付出的代价是每一个工作者都要等待最慢的那一个。让这个代价保持在低水平的方法是：均衡每个阶段的工作，让阶段相对于屏障的代价足够大，并去掉不需要的屏障。有些算法可以用邻居之间的点对点同步取代一个全局的屏障，这让相距遥远的工作者可以安全地拉开距离。

## 实现要点

- **计数代，而不仅仅是到达。** 一个可重用的屏障必须区分相继的阶段；代计数器（或者感知反转）正是阻止一个快速的参与方溜过下一个阶段的屏障的东西。
- **总是处理失败。** 给等待设定一个超时，并在一个参与方失败时打破屏障，就像示例所做的那样。Java 的 `CyclicBarrier` 出于同样的原因向每一个等待者抛出 `BrokenBarrierException`。
- **让算法随核心数量扩展。** 一个单一的共享计数器在大型机器上会成为一个热点。Mellor-Crummey 和 Scott 所描述的组合树屏障和传播屏障会分散流量。
- **不要阻塞一个事件循环。** 在 JavaScript 中，只在工作者中使用 `Atomics.wait`。对于一个线程上的异步任务，一个由 promise 构建的异步屏障（每一个到达者等待一个由最后一个到达者兑现的共享 promise）提供了同样的阶段语义而不会阻塞。
- **利用最后一个到达者。** 返回的 `true`（或者一个屏障动作）是进行每阶段一次的工作（例如一次收敛检查或进度报告）的地方。
- **用倾斜的时序进行测试。** 在测试中给一些工作者添加随机的延迟；阶段缺陷往往只在一个工作者遥遥领先时才会出现。

## 已知应用

- `java.util.concurrent` 中 Java 的 `CyclicBarrier` 和 `Phaser`。
- .NET 的 `System.Threading.Barrier`，它支持一个阶段后动作以及动态的参与者数量。
- C++20 的 `std::barrier`（带有一个完成函数）以及一次性的 `std::latch`。
- POSIX 线程的 `pthread_barrier_wait`。
- OpenMP 的 `#pragma omp barrier` 以及一个并行循环末尾的隐式屏障。
- 用于分布式内存程序的 MPI 的 `MPI_Barrier`。
- CUDA 的 `__syncthreads()`，它同步一个 GPU 线程块中的所有线程。
- Google 的 Pregel 以及以它为模型的系统（Apache Giraph）以由全局屏障分隔的超步来运行图算法。

## 相关模式

- [分叉-合并](../分叉-合并/)：它的合并是在最后的一次性等待；一个屏障是长期存在的工作者之间在各阶段之间反复发生的等待。
- [工作窃取](../工作窃取/)：动态地均衡不规则的工作，这是与让每个人都等待最慢者相反的策略。
- [线程池](../线程池/)：提供工作者；注意不要在一个小于参与方数量的池上运行屏障的参与方，否则屏障永远不会触发。
- [保护性暂挂](../保护性暂挂/)：一个屏障所特化的那个通用的“等待直到一个条件成立”的模式。
- [监视器对象](../监视器对象/)：用一把锁和一个条件变量实现一个屏障的常见方式。
- [结构化并发](../结构化并发/)：以一次合并结束的有作用域的任务组，这是屏障的一次性亲戚。
- [MapReduce](../mapreduce/)：映射与归约之间的洗牌在一个集群上起到了一个全局屏障的作用。

## 参考文献与延伸阅读

- John M. Mellor-Crummey 和 Michael L. Scott，“Algorithms for Scalable Synchronization on Shared-Memory Multiprocessors”，*ACM Transactions on Computer Systems*，9(1)，1991 年。<https://doi.org/10.1145/103727.103729>
- Leslie G. Valiant，“A Bridging Model for Parallel Computation”，*Communications of the ACM*，33(8)，1990 年。<https://doi.org/10.1145/79173.79181>
- Maurice Herlihy、Nir Shavit、Victor Luchangco 和 Michael Spear，*The Art of Multiprocessor Programming*，第 2 版，Morgan Kaufmann，2020 年。
- Allen B. Downey，*The Little Book of Semaphores*，Green Tea Press。<https://greenteapress.com/wp/semaphores/>
- Brian Goetz、Tim Peierls、Joshua Bloch、Joseph Bowbeer、David Holmes 和 Doug Lea，*Java Concurrency in Practice*，Addison-Wesley，2006 年。
- Oracle，Java SE 21 API 文档，“CyclicBarrier”。<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/CyclicBarrier.html>
- Microsoft，“.NET API reference: Barrier class”。<https://learn.microsoft.com/en-us/dotnet/api/system.threading.barrier>
- cppreference.com，“std::barrier”。<https://en.cppreference.com/w/cpp/thread/barrier>
- Wikipedia，“Barrier (computer science)”。<https://en.wikipedia.org/wiki/Barrier_(computer_science)>
