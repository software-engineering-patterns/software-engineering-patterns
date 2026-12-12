---
title: 分叉-合并
slug: 分叉-合并
category: concurrency
kind: pattern
summary: 把一个任务拆分为独立的子任务，并行地运行它们，等待它们全部完成，并组合它们的结果，递归地进行，直到各个部分小到可以直接求解。
aliases:
  - Fork/Join
  - 分治并行
  - Spawn-sync
  - Divide and conquer parallelism
tags:
  - parallelism
  - divide-and-conquer
  - multicore
  - data-parallelism
related:
  - 工作窃取
  - 线程池
  - mapreduce
  - 分散-聚集
  - 屏障
  - 结构化并发
  - future-与-promise
  - 幺半群
---
# 分叉-合并

## 概要

分叉-合并通过把一个计算拆分为子任务（分叉），并发地运行它们，等待它们中的每一个（合并），并归并它们的结果，来让这个计算并行化。递归地应用时，它把一个[分治算法](https://en.wikipedia.org/wiki/Divide-and-conquer_algorithm)变成一个并行的算法：大的问题不断拆分，直到各部分低于一个阈值，小的部分被顺序地求解，而结果沿着树向上归并回来。它是为一个大型的 CPU 密集型作业用上一台机器的每一个核心的标准方式。

## 别名

Fork/Join（Java 的框架）、分治并行（divide-and-conquer parallelism），以及 spawn-sync（Cilk 中表示分叉和合并的关键字）。

## 意图

通过并行地运行一个大型的、可分割的计算中相互独立的部分，减少它所经过的时间，同时让程序的结构保持与顺序的分治版本一样简单。

## 问题

每天夜里，一家支付公司都要对前一天的分类账进行对账：在 40,000 个商户中大约有 2,000 万条扣款、退款和手续费条目。作业计算每一个商户的总交易额、退款和手续费，并把它们与银行的结算文件进行比较。写成一个单独的循环时，它在一个核心上需要 40 分钟，而批处理机器上的其他 15 个核心都闲置着。结算窗口是 30 分钟。

显而易见的修复方法是把分类账切成 16 个相等的块，每个核心一块。这有所帮助，但比预期的要少：各个块的代价并不相等（有些包含货币兑换，有些商户有着数量多得离谱的小额退款），所以有几个块完成得很晚，而机器的其余部分要等待它们。与此同时，有人建议在线程之间共享一个全局的总额 `Map`，这会在公司最关乎金钱的代码中带来锁、竞争以及[竞态条件](https://en.wikipedia.org/wiki/Race_condition)的风险。

作业需要的是一种方式：把工作拆分为小到足以实现均衡的部分，让每一个部分产生它自己的部分结果而不进行任何共享的写入，并以一种给出与顺序循环完全相同答案的方式组合部分结果。

## 背景与制约因素

- **工作是可分割的。** 输入可以被拆分为可以独立处理的部分。
- **部分结果必须能够组合。** 归并操作必须是[可结合的](https://en.wikipedia.org/wiki/Associative_property)，使拆分的分组方式不会改变答案；总额、计数、最小值以及有序的段都符合条件。
- **粒度很重要。** 每一个任务都有创建、调度以及（在某些运行时中）把数据复制过去的开销。太细的任务会把时间浪费在开销上；太粗的任务会让核心闲置。参见[粒度](https://en.wikipedia.org/wiki/Granularity_(parallel_computing))。
- **负载是不均衡的。** 大小相等的数据块很少是代价相等的工作块。
- **顺序的部分限制了加速。** 拆分、归并以及加载输入常常是顺序的，而[阿姆达尔定律](https://en.wikipedia.org/wiki/Amdahl%27s_law)相应地给收益设定了上限。
- **共享的写入会毁掉收益。** 并行部分之内的锁或有竞争的原子操作，会把并行代码变回带着额外步骤的串行代码。

## 解决方案

把计算写成一个带有一个顺序基本情形的递归函数：

1. 如果问题小于一个阈值，就用普通的顺序代码直接求解它。
2. 否则，把它拆分为两个或更多个独立的子问题。
3. 分叉：开始并发地求解子问题。一个常见的改进是分叉除一个之外的所有子问题，并在当前线程中求解最后一个，这节省了一个任务。
4. 合并：等待每一个子问题完成。
5. 组合部分结果并返回。

Melvin Conway 在 1963 年把分叉和合并描述为多处理器系统的原语。Doug Lea 2000 年的论文“A Java Fork/Join Framework”把递归的形式变成了一个实用的库，而同样的设计是 Java 的 `ForkJoinPool`、并行流以及许多其他运行时的基础。

参与者有：

- **任务**：一个子问题的描述，常常只是共享的、只读的输入之上的一个索引范围。
- **阈值**：低于它时一个任务会被顺序地运行的大小。
- **拆分器**：把一个任务划分为子任务。
- **求解器**：用于小任务的顺序算法。
- **组合器**：归并部分结果；理想情况下是可结合的并带有一个单位元，这让它成为一个[幺半群](../幺半群/)。
- **执行器**：一个运行被分叉的任务的工作者线程池，通常由[工作窃取](../工作窃取/)进行调度，使不均衡的任务可以自行均衡。

分叉-合并描述的是计算的*形态*。工作窃取描述的是一个运行时如何*调度*它所创建的任务。它们是两个独立的思想，而几乎总是被一起使用。

## 结构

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

树通过拆分向下生长，直到每一个叶子都低于阈值（在一次真实的运行中，层级和叶子的数量比图中画出的多得多）。叶子在工作者池上并行地运行。结果向上流回：每一个内部节点合并它的子节点并归并它们的结果，而根节点的归并就是最终的答案。因为归并是可结合的，所以结果不依赖于叶子完成的顺序。

## 示例

Node.js 在每一个隔离环境中用一个线程运行 JavaScript，所以 CPU 并行意味着[工作者线程](https://nodejs.org/api/worker_threads.html)。递归和归并在主线程上运行；叶子在一个小的工作者池中运行。同一个文件既充当主程序，也充当工作者脚本。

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

一个最小的池把每一个叶子交给一个空闲的工作者，并把其余的放入队列。一个生产环境的池还会替换崩溃的工作者；参见[线程池](../线程池/)。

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

分叉-合并函数本身很短。两半都被分叉，`Promise.all` 就是合并，而归并发生在返回向上的途中。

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

叶子的数量多于工作者（把 2,000 万个条目对半拆分，直到每一块最多 250,000 个，会为 16 个工作者得到 128 个叶子），这是有意为之的：当一个叶子出乎意料地昂贵时，其他的工作者会继续拉取剩下的叶子，而不是等待，所以不均衡块的问题大部分都消失了。而且因为 `mergeTotals` 是可结合的，答案与在整个分类账上运行 `summarize` 完全相同，这让并行版本很容易与顺序版本进行对照测试。

## 何时使用

- 一个在大型数据集之上的 CPU 密集型作业可以被拆分为独立的部分：聚合、排序、搜索、图像或视频处理、带有独立试验的模拟。
- 算法天然是递归的（归并排序、快速排序、树的遍历、通过细分进行的数值积分）。
- 部分结果用一个可结合的操作进行组合。
- 你有多个核心，而作业所经过的时间很重要。
- 在一个请求之内，你需要好几个独立的计算，它们的结果在应答之前被组合起来。

## 何时不使用

- 数据只需要几毫秒的顺序工作就能处理完。任务的开销会超过收益。
- 子任务在计算期间依赖于彼此的中间结果。改为在各阶段之间使用一个[屏障](../屏障/)，或者使用一条流水线。
- 工作主要是在等待 I/O。使用 future 的普通并发就足够了；你不需要并行的 CPU。
- 数据集比一台机器还大。使用[MapReduce](../mapreduce/)或一个分布式引擎，它们在一个集群上带着容错应用同样的拆分并组合的思想。
- 归并不是可结合的，或者不廉价。一个与叶子一样昂贵的归并会让根节点成为一个顺序的瓶颈。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 为一个作业用上每一个核心，常常带来接近线性的加速 | 任务的创建、调度和数据复制增加了开销 |
| 保持了顺序算法的结构和可读性 | 阈值的调优是特定于工作负载和硬件的 |
| 部分结果避免了共享的写入和锁 | 正确的、确定性的结果要求可结合性 |
| 许多小任务自动地均衡不均衡的工作 | 顺序的拆分、归并和 I/O 限制了加速（阿姆达尔定律） |
| 确定性的结果让与顺序版本的对照测试变得容易 | 跨越许多子任务的异常和取消需要小心处理 |

核心矛盾在于粒度。细粒度的任务能很好地均衡负载并让每一个核心保持忙碌，而粗粒度的任务让开销保持在低水平。带有阈值的递归形式能兼顾两者：树足够深，可以产生比核心多得多的任务，而叶子足够大，可以分摊它们的代价。从一个大约需要一毫秒或更多工作的叶子开始，进行度量，然后调整；对于一个有着共享内存的 JVM，正确的答案与 Node.js 大不相同，在 Node.js 中每一个叶子的输入都要被复制到另一个线程。

## 实现要点

- **在 Node.js 中避免复制。** 对对象数组进行结构化克隆代价很高。对于真实的工作负载，把分类账以列式的类型化数组存储在一个 `SharedArrayBuffer` 上，并只把索引范围发送给工作者，使分叉几乎不花费任何代价。
- **自己计算其中一半。** 在基于线程的运行时中，经典的惯用法是分叉左半部分，在当前线程中计算右半部分，然后合并左半部分。它让任务的数量减半。
- **在合并时不要阻塞一个池线程**，除非运行时支持这样做。Java 的 `ForkJoinPool` 让一个正在合并的线程在它等待期间运行其他任务；而一个普通的固定线程池可能会在每一个线程都在等待仍然留在队列中的任务时死锁。
- **传播失败并取消兄弟任务。** 当一个叶子失败时，完成其他的叶子通常已经没有意义了。来自[结构化并发](../结构化并发/)的基于作用域的 API 会自动取消兄弟任务。
- **当心浮点数的归并。** 浮点数加法并不完全是可结合的，所以并行的求和可能会在最后几位上与顺序的求和不同。当精确的可重现性很重要时，使用整数（就像上面那样以分为单位）或补偿求和。
- **在几种输入大小下与顺序版本进行基准测试。** 低于某个大小时，并行版本会更慢，而分派代码应当回退到顺序执行。

## 已知应用

- Java 的 `ForkJoinPool` 和 `RecursiveTask`（Java 7），它们也为并行流提供动力。
- .NET 的任务并行库：`Parallel.Invoke`、`Parallel.For` 和 PLINQ。
- Cilk 和 OpenCilk，它们的 `cilk_spawn` 和 `cilk_sync` 关键字直接表达了分叉和合并。
- C、C++ 和 Fortran 中带有 `taskwait` 的 OpenMP 并行区域和任务。
- Rust 的 Rayon 库，它的 `join` 函数是它的并行迭代器的构建块。
- Intel oneTBB 的 `parallel_invoke`、`task_group` 和 `parallel_reduce`。

## 相关模式

- [工作窃取](../工作窃取/)：通过让空闲的工作者从繁忙的工作者那里拿取任务，让分叉-合并变得高效的调度算法。
- [线程池](../线程池/)：执行被分叉的任务的工作者线程。
- [MapReduce](../mapreduce/)：跨越一个集群而不是跨越核心进行拆分、处理和组合。
- [分散-聚集](../分散-聚集/)：消息传递中的亲戚，它把一个请求扇出给好几个接收者，并聚合它们的应答。
- [屏障](../屏障/)：在一个计算的各阶段之间同步并行的工作者，而一次合并只在最后等待一次。
- [结构化并发](../结构化并发/)：让分叉和合并成为词法作用域，带有自动的取消和错误传播。
- [Future 与 Promise](../future-与-promise/)：被分叉的子任务通常返回 future，而合并就是等待它们。
- [幺半群](../幺半群/)：让部分结果的组合变得正确的代数形态（可结合的归并加上单位元）。

## 参考文献与延伸阅读

- Doug Lea，“A Java Fork/Join Framework”，载于 ACM 2000 Conference on Java Grande 会议论文集，2000 年。<https://doi.org/10.1145/337449.337465>
- Doug Lea，*Concurrent Programming in Java: Design Principles and Patterns*，第 2 版，Addison-Wesley，1999 年。
- Melvin E. Conway，“A Multiprocessor System Design”，AFIPS Fall Joint Computer Conference，1963 年。
- Timothy G. Mattson、Beverly A. Sanders 和 Berna L. Massingill，*Patterns for Parallel Programming*，Addison-Wesley，2004 年。
- Michael McCool、Arch D. Robison 和 James Reinders，*Structured Parallel Programming: Patterns for Efficient Computation*，Morgan Kaufmann，2012 年。
- Oracle，Java SE 21 API 文档，“ForkJoinPool”。<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ForkJoinPool.html>
- Microsoft，“Task Parallel Library (TPL)”。<https://learn.microsoft.com/en-us/dotnet/standard/parallel-programming/task-parallel-library-tpl>
- Wikipedia，“Fork–join model”。<https://en.wikipedia.org/wiki/Fork%E2%80%93join_model>
