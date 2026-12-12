---
title: 工作窃取
slug: 工作窃取
category: concurrency
kind: pattern
summary: 给每一个工作者它自己的双端任务队列，并让空闲的工作者从一个繁忙工作者的队列的远端窃取任务，使负载在没有一个共享的中心队列的情况下自行均衡。
aliases:
  - 工作窃取调度器
  - 任务窃取
  - Work-stealing scheduler
  - Task stealing
tags:
  - scheduling
  - load-balancing
  - parallelism
  - multicore
related:
  - 分叉-合并
  - 线程池
  - 生产者-消费者
  - 竞争消费者
  - 环形缓冲区
  - 结构化并发
  - 屏障
---
# 工作窃取

## 概要

在一个工作窃取调度器中，每一个工作者线程都拥有一个由任务组成的双端队列（deque）。一个工作者把它创建的任务压入它自己的双端队列的底部，也从底部弹出工作。当它的双端队列为空时，它就变成了一个窃取者：它随机挑选另一个工作者，并从那个工作者的双端队列的*顶部*窃取一个任务。繁忙的工作者很少触及共享的状态，空闲的工作者能很快找到工作，而负载会自行均衡，这就是为什么几乎每一个现代的任务运行时都在使用它。

## 别名

工作窃取调度器（Work-stealing scheduler）、任务窃取（task stealing）。相反的策略，即繁忙的工作者把多余的任务推给空闲的工作者或推入一个中心队列，被称为工作共享（work sharing）。

## 意图

让每一个工作者都在动态创建的、大小不均的任务上保持忙碌，同时尽可能少地进行同步，并尽可能多地保持缓存[局部性](https://en.wikipedia.org/wiki/Locality_of_reference)。

## 问题

在一次模式变更之后，一个搜索团队必须对一个商品目录重新建立索引。目录是一棵类目树：“家居”包含“厨房”，“厨房”包含“小家电”，“小家电”包含“水壶”，依此类推，每一层都有商品。有些分支很小；仅“电子产品”一项就占了 40% 的商品。没有人能预先知道树的形状；你只有通过获取一个类目页面才能发现它的子节点。

第一次尝试给八个工作者中的每一个分配一个顶级类目。七个在几分钟内就完成了，而“电子产品”的那个工作者运行了一个小时。第二次尝试把每一个任务都放进一个所有工作者都从中拉取的共享队列。现在均衡很好，但每一个被获取的类目都会压入几十个新任务，而共享队列变成了程序中最热的对象：在一个多线程的运行时中，每一次压入和弹出都在同一把锁或同一个原子量上竞争，而队列以广度优先的方式增长，同时在内存中持有数十万个待处理的商品任务。

作业需要像共享队列那样的动态均衡，却又不需要共享队列。

## 背景与制约因素

- **任务会创建任务。** 递归的和树形的工作（[分叉-合并](../分叉-合并/)、图遍历、解析器、爬虫）在运行时生成它自己的工作。
- **任务的代价是不可预测的。** 静态的分区无法知道哪一个分支是昂贵的那一个。
- **共享队列会产生竞争。** 一个每一个工作者在每一次操作时都会触及的单一队列，会限制在许多核心上的扩展。
- **局部性会带来回报。** 一个由某个工作者创建的任务，通常处理的是那个工作者刚刚触及过、并且仍在缓存中的数据。
- **内存应当保持有界。** 对一棵大树进行广度优先的展开，可能会比深度优先的展开持有多得多的待处理工作。
- **空闲的工作者是一种浪费。** 但寻找工作也是有代价的，所以在所有人都很忙时，搜索必须廉价而罕见。

## 解决方案

给每一个工作者一个带有两种访问方式的[双端队列](https://en.wikipedia.org/wiki/Double-ended_queue)：

- **所有者在底部工作。** 它把新创建的任务压入底部，并从底部弹出。这是后进先出的，所以所有者以深度优先的方式运行，处理最新鲜、对缓存最友好的任务，并让它的双端队列保持很短。
- **窃取者从顶部拿取。** 当一个工作者自己的双端队列为空时，它选择一个受害者，通常是随机的，并窃取受害者双端队列顶部最旧的那个任务。在递归的工作负载中，最旧的任务往往是剩下的最大的子问题（一整棵子树），所以一次窃取会转移大量的工作，而窃取者很少需要再回来。

因为所有者和窃取者在相反的两端工作，所以它们只有在双端队列只剩下一项时才会发生冲突。诸如 Chase-Lev 双端队列之类的并发实现让所有者的压入和弹出几乎没有代价，并用一次单独的[比较并交换](https://en.wikipedia.org/wiki/Compare-and-swap)来解决对最后一项的竞争。

Robert Blumofe 和 Charles Leiserson 在 1999 年证明，随机化的工作窃取在 *P* 个处理器上执行一个总工作量为 *T₁*、关键路径长度为 *T∞* 的完全严格的多线程计算，期望时间为 *T₁/P + O(T∞)*，这在渐近意义上是最优的，并且空间最多是顺序空间的 *P* 倍。这个思想至少可以追溯到 F. Warren Burton 和 M. Ronan Sleep 1981 年关于函数式程序的工作，而 Cilk 语言让它变得切实可行。

参与者有：

- **工作者**：一个执行任务的线程（或者，在示例中，一个异步循环）。
- **双端队列**：每个工作者一个；底部给所有者，顶部给窃取者。
- **任务**：一个可能会把更多任务派生到它的工作者的双端队列上的工作单元。
- **受害者选择**：通常是均匀随机的，有时会偏向附近的核心。
- **终止检测和停放**：空闲的工作者在没有东西可窃取时如何睡眠，以及调度器如何知道所有的工作都已完成。

## 结构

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

工作者 1 和 2 很忙，各自在它自己的双端队列的底部以深度优先的方式工作，而不触及任何其他人的双端队列。工作者 3 已经没有工作了，它随机挑选了工作者 1，并窃取了工作者 1 的双端队列顶部的任务，那是一整个尚未探索的子类目。然后工作者 3 把那棵子树展开到它自己的双端队列中，并在很长一段时间内都保持忙碌，而无需再次窃取。

## 示例

这个调度器把这个策略应用于一次异步的爬取。在一个单独的 JavaScript 线程中，“工作者”是并发的异步循环，所以示例把进行中的 I/O 限制在工作者的数量，并完全按照一个多线程运行时使用它的方式展示了调度的纪律（自己的双端队列后进先出，窃取最旧的先进先出，睡眠和唤醒，终止）。在一个多线程的运行时中，双端队列需要无锁的 Chase-Lev 算法；在这里，事件循环让每一个操作都是原子的。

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

爬取本身是一个递归的作业。每一个类目页面都为每一个子类目派生一个作业，为每一个商品派生一个作业，而调度器负责谁来运行什么。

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

对于八个工作者只有四个根，在静态分配下会让一半的工作者闲置。在这里，空闲的工作者立即从繁忙的工作者那里窃取最旧的作业，也就是子类目的爬取，所以在几次获取之内，全部八个工作者都忙碌起来，并且一直保持忙碌，直到最后一个商品。每一个工作者仍然在它自己的双端队列上以深度优先的方式运行，这让待处理的商品作业的数量保持很小。

## 何时使用

- 任务会动态地派生子任务：递归的分治、树和图的遍历、爬虫、编译器、构建系统。
- 任务的代价差别很大并且无法预测，所以静态的分区会让工作者闲置。
- 许多核心会在一个单一的共享队列上产生竞争。
- 你正在构建或选择一个通用的任务运行时，它必须在不针对每一个工作负载进行调优的情况下表现良好。

## 何时不使用

- 任务是均匀的，并且是预先已知的。一次静态的拆分或者一个简单的并行循环更廉价，也更容易推理。
- 任务从外部到达（HTTP 请求、队列消息），而不是由正在运行的任务派生出来的。一个带有[竞争消费者](../竞争消费者/)的共享队列或者一个[线程池](../线程池/)更简单，而在请求的速率下竞争很少会成为瓶颈。
- 任务必须以一个严格的全局顺序或者按优先级运行。窃取会重新排列执行的顺序；使用一个优先级队列或一个单一的有序队列。
- 任务被固定到资源上（一个 GPU、一个特定的插槽、一个与线程绑定的 UI 工具包），无法在任何工作者上运行。
- 你只有少数几个工作者和粗粒度的任务。这套机制的代价比不均衡还要高。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 为不规则的、动态的工作提供自动的负载均衡 | 并发的双端队列很微妙；正确的无锁版本需要小心的内存顺序 |
| 所有者很少进行同步；竞争只在有人空闲时才出现 | 执行顺序是不确定的，这让调试变得复杂 |
| 后进先出的本地执行让缓存保持温热，并让内存保持有界 | 被窃取的任务会失去局部性，并且可能会触及远程的内存 |
| 对于分叉-合并计算是可证明地高效的 | 在窃取尝试上空转的空闲工作者会浪费 CPU，除非它们被停放 |
| 随着核心数量的增长，没有中心瓶颈 | 任务之间没有全局的优先级或公平性 |

核心矛盾在于局部性与均衡之间。以深度优先的方式运行你自己的任务是一个工作者能做的最高效的事情，而窃取会有意地打破那种局部性来修复不均衡。工作窃取通过让窃取变得罕见而量大来解决这个矛盾：窃取者拿走最旧的、最大的任务，所以每一次窃取都能换来很长一段本地工作。当窃取变得频繁时，这通常意味着任务太小，或者工作负载太扁平，无法从中受益。

## 实现要点

- **使用一个经过验证的双端队列。** Chase-Lev 循环双端队列是标准的无锁设计；在弱内存模型上的正确实现很微妙，所以优先使用一个库或运行时，而不是自己编写。
- **停放空闲的工作者。** 在失败的窃取上空转会消耗 CPU。真正的调度器会尝试几轮窃取，然后睡眠，并在新的工作出现时被唤醒，很像示例中的 `sleepers`。
- **正确地检测终止。** 对排队中的加上正在运行的任务进行计数，就像 `outstanding` 所做的那样，或者使用一个阶段计数器。只检查所有的双端队列是否为空，会漏掉那些正在运行并且即将派生子任务的任务。
- **有时窃取一半。** 有些运行时一次窃取一个受害者双端队列的一半，以减少扁平工作负载的窃取次数。
- **注意合并。** 在分叉-合并运行时中，一个等待子任务的工作者应当在它等待期间运行其他任务（它自己的或者窃取来的），而不是阻塞线程。
- **度量窃取。** 每一个工作者已执行的和被窃取的任务的计数器，就像这里的 `WorkerStats` 那样，可以很快地显示出工作是不是太细粒度了，或者分布得很糟糕。

## 已知应用

- Cilk 和 OpenCilk，工作窃取在其中被开发和分析的研究语言。
- Java 的 `ForkJoinPool`，它也充当并行流以及 `CompletableFuture` 异步方法的默认执行器。
- .NET 线程池，它给每一个工作者线程一个本地队列，并让空闲的线程从其他线程那里窃取。
- Go 运行时调度器，其中每一个逻辑处理器都有一个由 goroutine 组成的本地运行队列，而空闲的处理器会从其他处理器那里窃取。
- Tokio，Rust 的异步运行时，它的多线程调度器使用带有窃取的每工作者队列。
- 用于 Rust 的 Rayon 和用于 C++ 的 Intel oneTBB。

## 相关模式

- [分叉-合并](../分叉-合并/)：工作窃取最擅长调度的程序结构；分叉-合并是并行地运行*什么*，工作窃取是在*哪里*以及*何时*运行。
- [线程池](../线程池/)：一组可重用的工作者；一个带有单一共享队列的池是工作共享的替代方案。
- [生产者-消费者](../生产者-消费者/)：生产者与消费者之间的一个共享缓冲区，这恰恰是工作窃取所避免的中心队列。
- [竞争消费者](../竞争消费者/)：通过一个共享的消息队列在进程或机器之间进行负载均衡。
- [环形缓冲区](../环形缓冲区/)：Chase-Lev 双端队列以及示例中的 `WorkDeque` 背后的循环数组。
- [结构化并发](../结构化并发/)：拥有被派生任务的作用域，而工作窃取运行时常常执行这些任务。
- [屏障](../屏障/)：一种基于阶段的替代方案，其中工作者相互等待，而不是共享工作。

## 参考文献与延伸阅读

- Robert D. Blumofe 和 Charles E. Leiserson，“Scheduling Multithreaded Computations by Work Stealing”，*Journal of the ACM*，46(5)，1999 年。<https://doi.org/10.1145/324133.324234>
- Matteo Frigo、Charles E. Leiserson 和 Keith H. Randall，“The Implementation of the Cilk-5 Multithreaded Language”，载于 ACM SIGPLAN Conference on Programming Language Design and Implementation（PLDI）会议论文集，1998 年。<https://doi.org/10.1145/277650.277725>
- David Chase 和 Yossi Lev，“Dynamic Circular Work-Stealing Deque”，载于 ACM Symposium on Parallelism in Algorithms and Architectures（SPAA）会议论文集，2005 年。<https://doi.org/10.1145/1073970.1073974>
- Nimar S. Arora、Robert D. Blumofe 和 C. Greg Plaxton，“Thread Scheduling for Multiprogrammed Multiprocessors”，载于 ACM Symposium on Parallel Algorithms and Architectures（SPAA）会议论文集，1998 年。
- F. Warren Burton 和 M. Ronan Sleep，“Executing Functional Programs on a Virtual Tree of Processors”，载于 Conference on Functional Programming Languages and Computer Architecture 会议论文集，1981 年。
- Maurice Herlihy、Nir Shavit、Victor Luchangco 和 Michael Spear，*The Art of Multiprocessor Programming*，第 2 版，Morgan Kaufmann，2020 年。
- Carl Lerche，“Making the Tokio scheduler 10x faster”，Tokio 博客，2019 年。<https://tokio.rs/blog/2019-10-scheduler>
- Oracle，Java SE 21 API 文档，“ForkJoinPool”。<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ForkJoinPool.html>
- Wikipedia，“Work stealing”。<https://en.wikipedia.org/wiki/Work_stealing>
