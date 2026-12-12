---
title: MapReduce
slug: mapreduce
category: data
kind: pattern
summary: 通过把每一条记录映射为键值对、在多台机器之间按键对这些键值对进行分组，并把每一组归约为一个结果，来并行地处理一个巨大的数据集。
aliases:
  - Map-Reduce
  - 映射与归约
  - Map and Reduce
tags:
  - batch
  - distributed-systems
  - parallelism
  - big-data
related:
  - 分叉-合并
  - 分散-聚集
  - 流处理
  - 管道与过滤器
  - 固定分区
  - 抽取-转换-加载
  - 数据湖
  - 编排者-工作者
---
# MapReduce

## 概要

MapReduce 是一种针对大到一台机器无法容纳的数据进行批处理的编程模型。你编写两个函数：`map`，它把每一条输入记录变成零个或多个键值对；以及 `reduce`，它接收一个键的所有值并产生一个输出。一个框架并行地运行许多映射器，对它们的输出进行洗牌，使一个给定键的每一个值都到达同一个归约器，并替你处理分区、调度和机器故障。

## 别名

Map-Reduce、映射与归约（map and reduce）。这个名字借用自函数式编程的 [map](https://en.wikipedia.org/wiki/Map_(higher-order_function)) 和 [fold](https://en.wikipedia.org/wiki/Fold_(higher-order_function)) 操作。“MapReduce”也是 Google 最初的系统以及 Hadoop 实现的名字；这个页面讨论的是这个模式。

## 意图

让普通的开发者把大规模的并行计算表达为两个简单的、没有副作用的函数，而由框架负责分布、数据迁移和容错。

## 问题

一家网上零售商在一个分布式文件系统中保存着两年的 Web 服务器访问日志：数千个压缩文件，大约 40 TB。商品运营团队提出了一个简单的问题：对于每一个商品，每天有多少个不同的访客查看了它的页面，其中又有多少访客把它加入了购物车？

在一台机器上，一个以每秒几百 MB 的速度顺序读取 40 TB 数据的脚本需要好几天，而这还是在进行任何计数之前。在内存中持有按商品、按天的访客集合是不可能的。所以团队编写了一个分布式程序：把文件分给 200 台机器，让每一台在本地计数，然后再合并。不到一周，他们就要应对不均匀的拆分、一台在中途死掉并丢失了它的部分计数的机器、一个本身就大到一台机器无法容纳的合并步骤，以及意识到下一个问题（每个类目的热门引荐来源）需要把同样的管道工作再写一遍。

计数逻辑只有二十行。分布、恢复和数据迁移的逻辑有数千行，而且对于每一个问题都是相同的。

## 背景与制约因素

- **数据超出了一台机器。** 读取时间和内存都迫使你把工作分散开来。
- **机器会出故障。** 在数百个节点的规模下，一次长达数小时的作业期间发生一次故障是预料之中的，而不是例外。
- **迁移数据是昂贵的。** 网络带宽比本地磁盘带宽更稀缺，所以计算应当去往数据所在的地方。
- **大多数分析共享一种形态。** 从每一条记录中提取某样东西，按一个键进行分组，对每一组进行聚合。
- **开发者不是分布式系统专家。** 模型必须足够简单，使应用程序开发者能够编写出正确的作业。
- **吞吐量胜过延迟。** 对于批处理问题，以分钟或小时计的结果是可以接受的。

## 解决方案

把计算组织为两个由用户提供的纯函数，并让一个框架运行它们。

- **Map**：`(inputKey, inputValue) -> list of (k2, v2)`。对每一条输入记录调用一次，独立地、在各个输入分片之间并行地调用。
- **Shuffle**：由框架执行。它按键对映射输出进行分区（对于 R 个归约器，通常是 `hash(k2) mod R`），按键对每一个分区进行排序，并通过网络把它迁移到它的归约器。
- **Reduce**：`(k2, list of v2) -> list of output values`。对每一个不同的键调用一次，带着为那个键发出的每一个值。

两个可选的函数可以提高效率：

- **Combiner**：一个在洗牌之前进行预聚合的、本地的、每个映射器一个的归约，当归约操作满足[结合律](https://en.wikipedia.org/wiki/Associative_property)和交换律时（求和、计数、最大值）是有效的。
- **Partitioner**：覆盖默认的哈希分区，例如把一位客户的所有键发送到一个归约器，或者平衡一个倾斜的键空间。

框架提供了其余的部分。一个协调者（Google 的论文称之为 master）拆分输入，在已经持有数据的机器上调度映射任务（数据局部性），跟踪进度，重新执行来自失败的工作者的任务，并在接近一个作业的末尾时为掉队者启动重复的“备份”任务。因为 map 和 reduce 是确定性的并且没有副作用，所以重新运行一个任务总是安全的，而这正是让这种简单的恢复模型得以工作的原因。

## 结构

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

每一个输入分片去往一个映射任务。每一个映射任务把它的输出写入本地磁盘上的 R 个分区。在洗牌中，每一个归约器从每一个映射器拉取它的分区，按键合并并排序它们，并对每一个键调用一次 `reduce`。协调者监视着这一切，并重新调度任何其工作者消失了的任务。输出是每个归约器一个文件。

## 示例

下面的 TypeScript 在一个单一的进程中实现了这个模型，使各个活动部件都可见：一个通用的作业定义、一个并行化映射任务的运行器、一个可选的合并器、哈希分区，以及一次洗牌。然后它定义了问题中的商品浏览作业。在一个真正的集群上，运行器会是 Hadoop、Spark 或者一个托管服务，但作业代码看起来会大致相同。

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

注意作业作者编写的是什么：三个小函数，对机器、网络或故障一无所知。合并器是安全的，因为集合并集不在乎分组或顺序。也要注意一个经典的弱点：对于热门商品，传输访客集合是昂贵的。在生产环境中，你会在第一个作业中把 `(productId, day, visitorId)` 作为键发出以进行去重，然后在第二个作业中计数，或者使用一个诸如 HyperLogLog 之类的近似去重计数器。

## 何时使用

- 你需要以批处理的方式处理大到一台机器无法容纳的数据集，并在几分钟或几小时之内得到结果。
- 计算适合“转换每一条记录、按键分组、聚合每一组”这种形态，例如计数、建立索引、连接或者构建倒排索引。
- 工作在每一条记录上是[易并行的](https://en.wikipedia.org/wiki/Embarrassingly_parallel)，而每个键的聚合可以独立地进行。
- 你在普通的商用机器上运行，在那里故障是例行公事，并且必须被自动处理。
- 你想要一个许多开发者都可以正确使用的简单的、受约束的模型。

## 何时不使用

- 你需要低延迟或持续的结果；使用[流处理](../流处理/)。
- 算法是迭代式的（图算法、机器学习训练），会串联几十个各自都要写入磁盘的作业；诸如 Apache Spark 之类的数据流引擎把中间数据保存在内存中，要合适得多。
- 数据可以轻松地放进一台机器。一个单一的进程，或者一个列式数据库，会更快、更简单得多。
- 你可以用 SQL 针对一个已经替你进行了并行化的数据仓库或湖仓引擎来表达查询。
- 工作需要在任务之间进行细粒度的协调或者共享可变状态；考虑在一台机器之内使用[分叉-合并](../分叉-合并/)，或者一种不同的分布式设计。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 用一个非常简单的编程模型扩展到数千台机器 | 高延迟：每一个作业都是一次完整的批处理，在阶段之间有磁盘写入 |
| 通过重新运行确定性的任务实现自动容错 | 迭代式和多阶段的算法会变成长长的作业链 |
| 把计算迁移到数据所在的地方，节省网络带宽 | 洗牌很昂贵，并且对键的倾斜很敏感 |
| 纯函数让作业易于测试和推理 | 有限制性：许多计算需要笨拙的扭曲才能适应它 |
| 可以在普通的商用硬件和廉价的存储上工作 | 在实践中很大程度上已被更高层次的数据流和 SQL 引擎所取代 |

核心矛盾在于简单性与表达力之间。MapReduce 之所以成功，是因为这个模型受到如此大的约束，以至于一个框架可以并行化并恢复任何用它编写的东西。同样的约束让多步骤的管道变得笨拙而缓慢，因为每一个步骤都会物化它的输出。这就是为什么大多数新的工作都使用数据流引擎（Spark、Flink、Apache Beam），或者把查询编译为由类似 map 和类似 reduce 的阶段组成的图的 SQL 引擎。即使已经没有人手工编写一个 `reduce` 函数了，这个模式仍然存在于那些系统之中。

## 实现要点

- **让 map 和 reduce 保持确定性。** 不要使用随机数、时钟或者结果会变化的外部调用，否则被重新执行的任务会产生不同的输出。
- **对满足结合律的聚合使用合并器。** 它们常常能把洗牌的数据量削减几个数量级。
- **注意倾斜。** 一个非常热门的键（一个机器人访客、一个空的商品 ID）会把大部分数据发送到一个归约器，并让作业停滞。过滤它，给键加盐，或者使用一个自定义的分区器。
- **以原子的方式写入输出。** 归约器写入临时文件，并在成功时进行重命名，使一个被重试的任务永远不会留下部分输出。
- **有意地串联作业。** 复杂的管道会变成作业的序列；一个编排器应当跟踪它们的依赖关系，就像在[管道与过滤器](../管道与过滤器/)中那样。
- **在本地进行测试。** 因为这个模型是纯粹的，像上面那样的一个内存运行器就是针对作业逻辑的一个极好的测试工具。

## 已知应用

- Google 最初的 MapReduce 系统，由 Jeffrey Dean 和 Sanjay Ghemawat 在 2004 年描述，Google 把它用于构建它的 Web 搜索索引以及许多其他任务。
- Apache Hadoop MapReduce，这个开源实现与 HDFS 一起定义了早期的大数据生态系统。
- Apache Spark、Apache Flink 和 Apache Beam 把这个模型推广为由包括 `map`、`flatMap`、`groupByKey` 和 `reduceByKey` 在内的运算符组成的图。
- Apache CouchDB 使用 map 和 reduce 函数来定义它的视图。
- MongoDB 曾经提供一个 `mapReduce` 命令，后来为了它的聚合管道而被弃用。

## 相关模式

- [分叉-合并](../分叉-合并/)：在一台机器上跨越多个线程递归地拆分工作；MapReduce 跨越多台机器进行拆分，并增加了一次按键的洗牌。
- [分散-聚集](../分散-聚集/)：把一个请求发送给许多响应者并聚合回复；MapReduce 分区的是数据，而不是请求。
- [编排者-工作者](../编排者-工作者/)：MapReduce 的 master 和任务所遵循的协调者加工作者形态。
- [流处理](../流处理/)：持续性的对应物，在无界数据到达时处理它。
- [固定分区](../固定分区/)：洗牌的哈希取模 R 分配背后的分区技术。
- [管道与过滤器](../管道与过滤器/)：串联处理阶段的更宽泛的风格，多作业的 MapReduce 管道遵循它。
- [抽取-转换-加载](../抽取-转换-加载/)：MapReduce 作业曾是大规模 ETL 的一种常见转换引擎。
- [数据湖](../数据湖/)：MapReduce 作业通常从中读取并向其写入的那种存储。

## 参考文献与延伸阅读

- Jeffrey Dean 和 Sanjay Ghemawat，“MapReduce: Simplified Data Processing on Large Clusters”，OSDI 2004。<https://research.google/pubs/mapreduce-simplified-data-processing-on-large-clusters/>
- Jeffrey Dean 和 Sanjay Ghemawat，“MapReduce: Simplified Data Processing on Large Clusters”，*Communications of the ACM* 51(1)，2008 年。<https://doi.org/10.1145/1327452.1327492>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 10 章“Batch Processing”。<https://dataintensive.net/>
- Tom White，*Hadoop: The Definitive Guide*，第 4 版，O'Reilly Media，2015 年。<https://www.oreilly.com/library/view/hadoop-the-definitive/9781491901687/>
- Jimmy Lin 和 Chris Dyer，*Data-Intensive Text Processing with MapReduce*，Morgan & Claypool，2010 年。
- Matei Zaharia 等，“Resilient Distributed Datasets: A Fault-Tolerant Abstraction for In-Memory Cluster Computing”，NSDI 2012。<https://www.usenix.org/conference/nsdi12/technical-sessions/presentation/zaharia>
- Apache Hadoop，“MapReduce Tutorial”。<https://hadoop.apache.org/docs/stable/hadoop-mapreduce-client/hadoop-mapreduce-client-core/MapReduceTutorial.html>
- Wikipedia，“MapReduce”。<https://en.wikipedia.org/wiki/MapReduce>
