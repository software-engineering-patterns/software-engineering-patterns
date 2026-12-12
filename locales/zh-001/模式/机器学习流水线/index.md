---
title: 机器学习流水线
slug: 机器学习流水线
category: ai-and-ml
kind: pattern
summary: 把数据准备、训练、评估和注册表达为一张带版本的图，其中的步骤是容器化的、可以独立重新运行的，使一个模型能够被自动地、可重现地重新构建。
aliases:
  - 工作流流水线
  - 训练流水线
  - MLOps 流水线
  - Workflow Pipeline
  - Training Pipeline
  - MLOps Pipeline
tags:
  - mlops
  - orchestration
  - reproducibility
  - automation
related:
  - 模型版本控制
  - 特征存储
  - 转换
  - 持续模型评估
  - 部署流水线
  - 管道与过滤器
  - 编排
  - 检查点
---
# 机器学习流水线

## 概要

机器学习流水线把产生一个模型的各个步骤（摄取、验证、转换、训练、评估、注册）变成一张由独立步骤组成的已声明的图，每一个步骤都有有类型的输入和输出，并由一个编排器来运行。因为每一个步骤都是隔离的、带版本的，并且会记录它的制品，你可以重新运行一个步骤，缓存其余的步骤，按计划或在某个触发条件下重新训练，并确切地知道任何一个模型是如何制造出来的。你所开发和发布的东西变成了流水线，而不是模型。

## 别名

工作流流水线（Workflow Pipeline，Lakshmanan、Robinson 和 Munn 所使用的名称）、训练流水线（Training Pipeline）、MLOps 流水线（MLOps Pipeline）。

## 意图

通过把模型的生产拆分为一些定义明确、可以独立开发、测试、扩展和重新运行的步骤，并通过被记录下来的制品而不是共享的笔记本状态来连接这些步骤，让模型的生产变得可重复、可自动化、可检查。

## 问题

一家零售公司为 40,000 种产品预测每周的需求，以便仓库订购库存。第一个模型来自一位数据科学家的笔记本：一个查询销售数据的单元格，几个进行[特征工程](https://en.wikipedia.org/wiki/Feature_engineering)的单元格，一个训练单元格，一张误差图表，以及最后一个把模型文件复制到一个共享驱动器上的单元格。每个星期一都有人打开这个笔记本，从上到下运行各个单元格，目测一下图表，然后通知平台团队进行部署。

这种方式一直有效，直到它失效为止。那位数据科学家去度假了，代班的人以不同的顺序运行了这些单元格，在根据上周的数据计算出的特征上进行了训练。一次上游的模式变更把一个促销标记从布尔值变成了字符串，而笔记本悄悄地把每一种产品都当作“正在促销”，于是预测翻了一番。直到仓库里堆满了庭院家具才有人注意到。当团队试图更频繁地重新训练以捕捉季节性变化时，他们发现整个笔记本在一台机器上要运行九个小时，而大部分时间花在一个只有在原始数据发生变化时才需要运行的特征步骤上。

Sculley 及其同事把这种形态描述为“流水线丛林”和“胶水代码”：一个生产环境中的机器学习系统，其中模型只是一个小盒子，周围环绕着用于数据收集、提取和验证的临时脚本，而没有人能够理清它们。问题不在于模型。问题在于，构建模型的过程只是作为一连串手工操作而存在。

## 背景与制约因素

- **模型会衰退。** [概念漂移](https://en.wikipedia.org/wiki/Concept_drift)意味着一个模型必须定期重新训练，所以构建过程会运行许多次，而不是一次。
- **步骤的形态差别很大。** 数据验证很便宜，特征计算是数据并行的、很繁重，训练可能需要 GPU，评估需要生产环境的基线。一台机器上的一个脚本对其中任何一个都不太合适。
- **数据和代码一样是一种输入。** 用同样的代码和不同的数据进行一次重新构建，会产生一个不同的模型，所以可重现性要求把两者都固定下来。
- **悄无声息的失败才是危险的。** 糟糕的数据很少会让训练崩溃；它会产生一个看似合理、实则错误的模型。
- **实验的速度很重要。** 数据科学家需要快速迭代，而一个会拖慢实验的笨重流程会被绕过。
- **所有权是分散的。** 数据工程师、数据科学家和平台工程师各自拥有流程的一部分，并且需要彼此之间清晰的接口。

## 解决方案

把模型的生产分解为一些步骤，并把它们连接成一个[有向无环图](https://en.wikipedia.org/wiki/Directed_acyclic_graph)（DAG）。每一个步骤都是一个容器化的单元，带有已声明的、有类型的输入和输出。步骤之间从不共享内存或本地文件；它们只通过写入持久存储、并被记录在一个元数据存储中的制品进行通信。一个编排器按照[拓扑顺序](https://en.wikipedia.org/wiki/Topological_sorting)在每一个步骤所需要的任何计算资源上运行这张图。

参与者有：

- **流水线定义**：声明步骤、它们的依赖关系以及它们的参数的代码。它像任何其他代码一样在源代码管理中进行版本管理。
- **步骤（组件）**：自成一体的程序，例如数据摄取、数据验证、转换、训练、评估和注册。每一个都是[幂等](https://en.wikipedia.org/wiki/Idempotence)的：同样的输入产生等价的输出。
- **制品**：数据集、统计量、模式、转换后的特征、训练好的模型以及评估报告，每一个都以不可变的方式存储，并由 URI 和内容哈希来标识。
- **元数据存储**：记录每一次运行、每一个步骤的执行，以及每一个步骤使用和产生了哪些制品。血缘和缓存正是来自这里。
- **编排器**：调度步骤，重试失败，缓存那些输入没有变化的结果，并展示运行历史。
- **关卡**：其工作是让流水线停下来的步骤，例如一项在遇到意外数据时失败的模式检查，或者一个拒绝注册比当前模型更差的模型的评估步骤。
- **触发器**：启动一次运行的东西：一个计划、新数据的到达、一次代码变更，或者来自[持续模型评估](../持续模型评估/)的一个警报。

一次成功运行的输出是一个带有完整血缘的已注册模型版本，它被交给[模型版本控制](../模型版本控制/)以进行提升。流水线并不直接向用户进行部署；它产生的是一个候选模型。

## 结构

```mermaid
flowchart LR
    T((Trigger)) --> I[Ingest]
    I --> V{Validate data}
    V -->|schema or stats violation| X[Stop and alert]
    V --> F[Transform features]
    F --> TR[Train]
    TR --> E{Evaluate vs production}
    E -->|worse| X
    E -->|better| RG[Register model version]
    I -. artifacts and lineage .-> M[(Metadata store)]
    F -. artifacts and lineage .-> M
    TR -. artifacts and lineage .-> M
    E -. artifacts and lineage .-> M
```

一个触发器启动一次运行。摄取为原始数据创建快照，使这次运行固定在它上面。验证把快照的模式和统计量与预期进行比较，如果两者有分歧就停止运行。转换计算特征，最好使用与服务所用的相同的代码（参见[转换](../转换/)）。训练产生一个模型制品，而评估在同样的预留数据上把它与当前生产环境中的模型进行比较。只有通过了关卡的模型才会被注册。每一个步骤都会记录它读取和写入了什么，所以之后的一次运行可以跳过任何输入没有变化的步骤。

## 示例

真实的流水线运行在诸如 Kubeflow Pipelines、Apache Airflow 或某个云服务之类的编排器上，每一个步骤都在它自己的容器之中。下面的 TypeScript 代码以缩影的形式展示了其中的基本机制：有类型的步骤、一个带有内容哈希缓存的 DAG 运行器、血缘记录以及关卡。步骤的主体会调用那些完成繁重工作的服务。

```typescript
import { createHash } from "node:crypto";

export interface Artifact {
  readonly uri: string;
  readonly sha256: string;
}

export interface StepContext {
  readonly runId: string;
  readonly params: Readonly<Record<string, string | number>>;
}

export interface Step<I extends Record<string, Artifact>, O extends Record<string, Artifact>> {
  readonly name: string;
  readonly version: string; // bump when the step's code changes behavior
  readonly dependsOn: readonly string[];
  run(inputs: I, ctx: StepContext): Promise<O>;
}

export class GateFailure extends Error {
  constructor(public readonly step: string, reason: string) {
    super(`${step} gate failed: ${reason}`);
    this.name = "GateFailure";
  }
}

export interface MetadataStore {
  findCached(cacheKey: string): Promise<Record<string, Artifact> | undefined>;
  record(entry: {
    runId: string; step: string; cacheKey: string;
    inputs: Record<string, Artifact>; outputs: Record<string, Artifact>; cached: boolean;
  }): Promise<void>;
}

type AnyStep = Step<Record<string, Artifact>, Record<string, Artifact>>;

export class PipelineRunner {
  constructor(private readonly steps: readonly AnyStep[], private readonly metadata: MetadataStore) {}

  async run(ctx: StepContext): Promise<Map<string, Record<string, Artifact>>> {
    const outputs = new Map<string, Record<string, Artifact>>();
    for (const step of this.topologicalOrder()) {
      const inputs = Object.assign({}, ...step.dependsOn.map((d) => outputs.get(d)!)) as Record<string, Artifact>;
      const cacheKey = this.cacheKey(step, inputs, ctx);

      const cached = await this.metadata.findCached(cacheKey);
      const produced = cached ?? (await step.run(inputs, ctx));
      await this.metadata.record({ runId: ctx.runId, step: step.name, cacheKey, inputs, outputs: produced, cached: !!cached });
      outputs.set(step.name, produced);
    }
    return outputs;
  }

  // Same step code, same parameters, same input content: reuse the earlier result.
  private cacheKey(step: AnyStep, inputs: Record<string, Artifact>, ctx: StepContext): string {
    const inputHashes = Object.entries(inputs).sort().map(([k, a]) => `${k}=${a.sha256}`);
    return createHash("sha256")
      .update(JSON.stringify([step.name, step.version, inputHashes, ctx.params]))
      .digest("hex");
  }

  private topologicalOrder(): AnyStep[] {
    const byName = new Map(this.steps.map((s) => [s.name, s]));
    const visited = new Set<string>();
    const visiting = new Set<string>();
    const order: AnyStep[] = [];
    const visit = (name: string): void => {
      if (visited.has(name)) return;
      if (visiting.has(name)) throw new Error(`cycle at ${name}`);
      const step = byName.get(name);
      if (!step) throw new Error(`unknown step ${name}`);
      visiting.add(name);
      step.dependsOn.forEach(visit);
      visiting.delete(name);
      visited.add(name);
      order.push(step);
    };
    this.steps.forEach((s) => visit(s.name));
    return order;
  }
}
```

下面是由这些部件构建而成的需求预测流水线。验证和评估步骤是关卡；注册步骤把结果交给模型注册表。

```typescript
declare const warehouse: { snapshotSales(weeks: number): Promise<Artifact> };
declare const dataChecks: { profile(a: Artifact): Promise<{ nullRate: Record<string, number>; schemaMatches: boolean }> };
declare const featureJob: { compute(sales: Artifact, transformVersion: string): Promise<Artifact> };
declare const trainingJob: { fit(features: Artifact, params: Record<string, string | number>): Promise<Artifact> };
declare const evaluator: { mape(model: Artifact | "production", holdout: Artifact): Promise<number> };
declare const modelRegistry: { register(model: Artifact, lineageRunId: string): Promise<string> };
declare const metadataStore: MetadataStore;

const none = {} as Record<string, Artifact>;

const ingest: AnyStep = {
  name: "ingest", version: "1", dependsOn: [],
  run: async (_in, ctx) => ({ sales: await warehouse.snapshotSales(Number(ctx.params.weeks)) }),
};

const validate: AnyStep = {
  name: "validate", version: "3", dependsOn: ["ingest"],
  run: async ({ sales }) => {
    const profile = await dataChecks.profile(sales);
    if (!profile.schemaMatches) throw new GateFailure("validate", "sales schema changed");
    const worst = Object.entries(profile.nullRate).find(([, rate]) => rate > 0.02);
    if (worst) throw new GateFailure("validate", `${worst[0]} is ${(worst[1] * 100).toFixed(1)}% null`);
    return none;
  },
};

const transform: AnyStep = {
  name: "transform", version: "7", dependsOn: ["ingest", "validate"],
  run: async ({ sales }) => ({ features: await featureJob.compute(sales, "demand-features@7") }),
};

const train: AnyStep = {
  name: "train", version: "4", dependsOn: ["transform"],
  run: async ({ features }, ctx) => ({ model: await trainingJob.fit(features, ctx.params) }),
};

const evaluate: AnyStep = {
  name: "evaluate", version: "2", dependsOn: ["train", "transform"],
  run: async ({ model, features }) => {
    const [candidate, production] = await Promise.all([
      evaluator.mape(model, features), evaluator.mape("production", features),
    ]);
    // Require a real improvement, not noise.
    if (candidate > production * 0.98) {
      throw new GateFailure("evaluate", `MAPE ${candidate.toFixed(3)} vs production ${production.toFixed(3)}`);
    }
    return none;
  },
};

const register: AnyStep = {
  name: "register", version: "1", dependsOn: ["train", "evaluate"],
  run: async ({ model }, ctx) => {
    await modelRegistry.register(model, ctx.runId);
    return none;
  },
};

const pipeline = new PipelineRunner([ingest, validate, transform, train, evaluate, register], metadataStore);

try {
  await pipeline.run({ runId: crypto.randomUUID(), params: { weeks: 104, learningRate: 0.05, maxDepth: 8 } });
} catch (error) {
  if (error instanceof GateFailure) console.warn(`pipeline stopped safely: ${error.message}`);
  else throw error;
}
```

只修改 `learningRate` 会重新运行训练、评估和注册，而摄取、验证和转换的结果则来自缓存。一次促销标记的模式变更现在会让运行在验证关卡处停下来，而不是产生翻了一番的预测，并且每一个被注册的模型都指回一个运行 ID，其血缘指明了确切的销售快照和特征代码。（在评估步骤中，一条真实的流水线会针对一个专门的预留划分而不是训练特征进行打分；这里的捷径只是为了让示例保持简短。）

## 何时使用

- 一个模型被重新训练的次数不只是偶尔，而是按计划进行，或者是为了应对漂移。
- 不止一个人或团队为构建一个模型的步骤作出贡献。
- 各个步骤的计算需求差别很大，例如分布式的特征计算和 GPU 训练。
- 为了审计、调试或受监管的决定，你需要可重现性和血缘。
- 你希望从一个笔记本转向持续训练，即 Google 的 MLOps 指南中所描述的“第 1 级”自动化。
- 昂贵的步骤应当被缓存起来，使实验能够快速迭代。

## 何时不使用

- 探索性的研究，其中的步骤本身每个小时都在变化；过早地进行规范化会把错误的形态固定下来。等工作稳定下来之后，再把它提升为一条流水线。
- 一个只训练一次、很少（如果有的话）重新训练的模型，例如嵌入在一次设备固件发布中的一个冻结的分类器。
- 通过一个 API 调用一个托管的基础模型，而不进行任何训练或微调；没有任何东西需要构建，尽管评估仍然可以自动化。
- 当一次完整的运行在一台机器上只需要几分钟，并且只有一个人负责它时。在上述制约因素出现之前，一个处于版本控制之下、经过充分测试、并在开头进行数据检查的单一脚本可能就足够了。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 可重现的模型，带有从数据到预测的血缘 | 编排器、元数据存储和容器都是需要运行的真实基础设施 |
| 关卡能在发布之前捕捉到糟糕的数据和薄弱的模型 | 跨容器进行调试比在一个笔记本中逐步执行更难 |
| 缓存和按步骤分配的计算让重新训练变得更快、更便宜 | 步骤边界增加了序列化开销和制品存储成本 |
| 清晰的接口让团队可以独立地拥有各个步骤 | 选择不当的步骤粒度，要么会产生单体，要么会产生一大群微小的步骤 |
| 使持续训练和自动化的重新训练触发成为可能 | 关卡阈值需要调优；太严格会挡住好的模型，太宽松会放过坏的模型 |

核心矛盾在于严谨性与迭代速度之间。每一个边界、模式和关卡都增加了安全性，也损失了灵活性，而如果一条流水线让一个只有一行代码的实验花上一个小时，数据科学家就会绕过它。解决的办法是：让同样的步骤代码既能在本地针对小样本运行，也能在编排器中以完整规模运行；积极地进行缓存，使只有发生了变化的步骤才会重新运行；并且从少数几个粗粒度的步骤（摄取、验证、训练、评估）开始，只有当一个步骤的计算需求或所有权出现分化时才对它进行拆分。

## 实现要点

- **把它与部署流水线区分开来。** 一条[部署流水线](../部署流水线/)构建并发布代码。一条机器学习流水线本身就是一段应当由部署流水线来测试和发布的代码；它的运行产生的是模型。成熟的方案两者都有，外加一条通过[模型版本控制](../模型版本控制/)发布模型的路径。
- **把它与管道与过滤器区分开来。** [管道与过滤器](../管道与过滤器/)让记录流经进程内的或基于消息传递的各个阶段。一条机器学习流水线的步骤以批量的方式交换完整的制品，而它的价值来自缓存、血缘和关卡。
- **与服务共享转换代码。** 训练-服务偏差是经典的失败。使用[转换](../转换/)或者一个[特征存储](../特征存储/)，使转换步骤和服务路径运行完全相同的逻辑。
- **固定数据，而不仅仅是代码。** 摄取应当为源数据的一个不可变版本创建快照或引用它；一次针对实时表的查询是不可重现的。
- **验证分布，而不仅仅是模式。** 一个类型正确、而均值是平常两倍的列，是更常见的失败。把统计量与一个基线进行比较。
- **让步骤是幂等的、可以重试的。** 编排器会重试和重新运行它们。对于漫长的训练步骤，写入[检查点](../检查点/)，使一次重试能够继续，而不是重新开始。
- **显式地对步骤代码进行版本管理。** 缓存键必须包含步骤的代码版本，否则一次缺陷修复会因为输入看起来没有变化而被跳过。
- **测试流水线本身。** 在持续集成中，在一个微小的固定数据集上端到端地运行它，并对每一个步骤的逻辑进行单元测试。Breck 及其同事的 ML Test Score 是一份很有用的检查清单。
- **在这里优先选择编排而不是协同。** 一个带有可见运行历史的中心化[编排](../编排/)引擎，比各个步骤相互对彼此的事件作出反应要适合机器学习工作得多。

## 已知应用

- TensorFlow Extended（TFX）定义了标准的组件（ExampleGen、StatisticsGen、SchemaGen、ExampleValidator、Transform、Trainer、Evaluator、Pusher），并在诸如 Kubeflow Pipelines 或 Apache Airflow 之类的编排器上运行它们。
- Kubeflow Pipelines 在 Kubernetes 上把容器化的步骤作为一个 DAG 来运行，并带有制品跟踪和缓存。
- Vertex AI Pipelines 和 Azure Machine Learning 流水线提供了带有血缘和步骤复用的托管流水线执行。
- Apache Airflow 被广泛地用于调度训练和批量打分的 DAG。
- Uber 的 Michelangelo 平台在 Uber 的各个团队之间标准化了管理数据、训练、评估和部署模型的工作流程。

## 相关模式

- [模型版本控制](../模型版本控制/)：接收每一个被注册的模型，并管理它向使用者的发布。
- [特征存储](../特征存储/)：为转换和训练步骤提供一致的、带版本的特征。
- [转换](../转换/)：让预处理在流水线与服务之间保持一致。
- [持续模型评估](../持续模型评估/)：观察生产环境，并在质量下降时触发流水线。
- [部署流水线](../部署流水线/)：代码发布方面的对应物，应当用它来测试和发布流水线定义本身。
- [管道与过滤器](../管道与过滤器/)：一种针对流式记录的相关分解方式，没有制品缓存或关卡。
- [编排](../编排/)：机器学习流水线的运行器所使用的协调方式。
- [检查点](../检查点/)：让漫长的训练步骤在失败之后能够继续。

## 参考文献与延伸阅读

- Valliappa Lakshmanan、Sara Robinson 和 Michael Munn，*Machine Learning Design Patterns*，O'Reilly Media，2020 年，第 6 章“Reproducibility Design Patterns”，其中涵盖了工作流流水线。<https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- D. Sculley 等，“Hidden Technical Debt in Machine Learning Systems”，载于 Advances in Neural Information Processing Systems 28 (NeurIPS)，2015 年。<https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html>
- Denis Baylor 等，“TFX: A TensorFlow-Based Production-Scale Machine Learning Platform”，载于 Proceedings of the 23rd ACM SIGKDD International Conference on Knowledge Discovery and Data Mining，2017 年。<https://doi.org/10.1145/3097983.3098021>
- Eric Breck、Shanqing Cai、Eric Nielsen、Michael Salib 和 D. Sculley，“The ML Test Score: A Rubric for ML Production Readiness and Technical Debt Reduction”，IEEE International Conference on Big Data，2017 年。
- Google Cloud，“MLOps: Continuous delivery and automation pipelines in machine learning”，Cloud Architecture Center。<https://cloud.google.com/architecture/mlops-continuous-delivery-and-automation-pipelines-in-machine-learning>
- Danilo Sato、Arif Wider 和 Christoph Windheuser，“Continuous Delivery for Machine Learning”，martinfowler.com，2019 年。<https://martinfowler.com/articles/cd4ml.html>
- TensorFlow 文档，“TFX: ML Production Pipelines”。<https://www.tensorflow.org/tfx>
- Kubeflow 文档，“Kubeflow Pipelines”。<https://www.kubeflow.org/docs/components/pipelines/>
- Microsoft，“What are machine learning pipelines?”，Microsoft Learn。<https://learn.microsoft.com/en-us/azure/machine-learning/concept-ml-pipelines>
- Jeremy Hermann 和 Mike Del Balso，“Meet Michelangelo: Uber's Machine Learning Platform”，Uber Engineering 博客，2017 年。<https://www.uber.com/blog/michelangelo-machine-learning-platform/>
