---
title: 模型版本控制
slug: 模型版本控制
category: ai-and-ml
kind: pattern
summary: 把每一个训练好的模型都当作一个带有编号、不可变、并记录了血缘的发布版本，并让各个版本并行提供服务，使客户端和运维人员能够选择、比较和回滚。
aliases:
  - 带版本的模型端点
  - 模型注册表
  - Versioned Model Endpoints
  - Model Registry
tags:
  - mlops
  - deployment
  - reproducibility
  - backward-compatibility
related:
  - 机器学习流水线
  - 持续模型评估
  - 无状态服务函数
  - api-版本控制
  - 语义化版本
  - 金丝雀发布
  - 检查点
  - 一次构建-多次部署
---
# 模型版本控制

## 概要

模型版本控制给每一个训练好的模型一个不可变的标识符，准确地记录是什么产生了它（代码、数据、特征、超参数），并把各个版本部署为独立的、可以寻址的端点或别名。依赖于一个模型行为的客户端固定一个版本；其他所有人则跟随一个移动的别名，例如 `production`。替换一个模型变成了一次你可以比较、分阶段推出和回滚的发布，而不是对一个存储桶中某个文件的覆盖。

## 别名

带版本的模型端点（Versioned Model Endpoints）；模型注册表（Model Registry）（严格地说，注册表是让这个模式变得切实可行的存储，但许多团队把这两个名称混用）。

## 意图

让一个模型能够通过重新训练和重新设计而不断演进，而不会破坏使用其预测的应用程序，并让任何一次预测都能被追溯到产生它的确切模型，从而追溯到确切的数据和代码。

## 问题

设想一家有着一个欺诈评分模型的支付公司。结账服务调用 `POST /fraud/score`，并拦截任何得分高于 0.8 的交易。风险分析团队把同样的分数读入仪表盘，而一个拒付服务使用它们来决定对哪些争议提出异议。

数据科学团队每周在新的交易上重新训练模型，把结果上传到 `s3://models/fraud/latest/model.onnx`，然后重启服务 Pod。某个星期二，他们发布了一次重新设计：一个带有经过校准的概率的新架构。新模型在每一项离线指标上都更好，但它的分数分布不同。分数 0.8 过去意味着“风险最高的前 0.5%”；现在它意味着“前 3%”。结账开始拒绝六倍于从前的合法银行卡。没有人修改过一行结账代码，API 契约中也没有任何变化：同样的 URL、同样的 JSON 形态、同样一个介于 0 和 1 之间的数字。

事故复盘发现了更糟糕的问题。团队无法说出上个月是哪一个模型给某一笔有争议的交易打的分，因为从那以后 `latest` 已经被覆盖了四次。他们无法回滚，因为之前的制品已经没有了。他们也无法重现上个月的模型，因为训练查询读取的那张表此后已经被更新过了。而分析团队的逐月欺诈图表上有一个没有人能解释的阶跃变化。

根本原因在于，一个[机器学习](https://en.wikipedia.org/wiki/Machine_learning)模型是一个发布制品，它的行为是它的契约的一部分，而它却被当作一个可变的配置文件来管理。

## 背景与制约因素

- **模型的变化比应用程序代码频繁得多。** 在新数据上的重新训练可能每天或每周都会发生，而每一次运行都会产生一个行为略有不同的新制品。
- **行为就是契约，而不仅仅是模式。** 两个模型可以共享同一个输入和输出模式，却在分数校准、标签集合或者一个阈值的含义上有所不同。使用者常常会对那种行为作出假设并把它编码下来。
- **使用者以不同的速度前进。** 一个仪表盘今天就可以接受一个新模型；一个受监管的信贷决定在切换之前可能需要审批。
- **可重现性与审计。** 监管机构、顾客以及你自己的调试工作，都需要知道是哪一个模型作出了一个决定，以及它是如何构建的。
- **快速回滚。** 当一个新模型在生产环境中行为异常时，你希望在几秒钟之内恢复之前的那一个，而不是在一次重新训练之后。
- **运行许多版本的成本。** 每一个在线的版本都要消耗内存、计算以及运维上的注意力。
- **训练-服务偏差。** 一个模型只有与它训练时所用的特征转换一起才是有效的，所以模型版本和特征代码版本必须一起传递。

## 解决方案

像对待[一次构建，多次部署](../一次构建-多次部署/)流水线中的一个构建制品那样对待每一个训练好的模型。每一次产生可部署模型的训练运行都会注册一个新的、不可变的版本，而服务层可以同时加载好几个版本。

参与者有：

- **模型制品**：序列化后的模型（权重、计算图、预处理），以不可变的方式存储，并由一个内容哈希来标识。
- **模型版本记录**：关于一个制品的元数据：一个版本号、制品的 URI 和哈希、训练代码的提交、数据集快照、特征模式版本、超参数、评估指标，以及输出契约（标签集合、分数语义）。这就是模型的[数据血缘](https://en.wikipedia.org/wiki/Data_lineage)。
- **模型注册表**：版本记录的存储，外加指向特定版本的命名别名或阶段（`staging`、`production`、`champion`）。移动一个别名就是你进行提升或回滚的方式。
- **服务层**：加载一个或多个版本，并在特定版本的端点（`/fraud/v3/score`）和别名端点（`/fraud/production/score`）上暴露它们。每一个响应都带有产生它的版本。
- **使用者**：要么固定一个版本，并承担之后进行迁移的责任；要么跟随一个别名，并接受行为可能在一项商定的兼容性承诺之内在它们脚下发生变化。

关键的决定在于什么才算作一个新的*主*版本。Lakshmanan、Robinson 和 Munn 大致把界线划在这里：一项改变了模型对其使用者的含义的变更（一种新的输出格式、一个不同的标签集合）需要一个新的模型或端点，而一项保持契约不变的更新，例如在新数据上重新训练，则成为一个新的版本，客户端可以在准备好时采用它。经过重新校准的分数属于破坏性的一侧，正如上面的事故所显示的那样。借用[语义化版本](../语义化版本/)能让这一点变得明确：主版本号跟踪使用者契约，次版本号跟踪重新训练，而注册表把两者都记录下来。

## 结构

```mermaid
flowchart LR
    P[ML Pipeline run] -->|register artifact + lineage| R[(Model Registry)]
    R -->|production alias: v3.4| S[Serving layer]
    R -->|staging alias: v4.0| S
    S --> V2[fraud v2.9]
    S --> V3[fraud v3.4]
    S --> V4[fraud v4.0]
    C1[Checkout: pinned v3] --> S
    C2[Dashboards: follows production] --> S
    C3[Shadow evaluator: staging] --> S
```

一次[机器学习流水线](../机器学习流水线/)运行训练并评估一个模型，并把它连同它的血缘一起注册。注册表分配一个版本并记录别名。服务层加载每一个被固定或被设置了别名的版本，所以结账服务继续调用主版本 3，而仪表盘跟随 `production`，同时一个评估器把镜像流量发送给 `staging` 候选模型。提升是一次注册表更新，而不是一次重新部署，并且每一次预测都被标记上了作出它的版本。

## 示例

下面的 TypeScript 代码展示了应用程序一侧：一个带有不可变版本记录和别名的注册表，以及一个评分路由器，它解析一个被固定的主版本或一个别名，调用已加载的模型，并在响应上盖上版本的印记。训练和制品存储不在这段代码之内。

```typescript
import { createHash } from "node:crypto";

export interface ModelVersion {
  readonly name: string;            // "fraud"
  readonly major: number;           // consumer contract
  readonly minor: number;           // retrain within the contract
  readonly artifactUri: string;     // immutable location, never overwritten
  readonly artifactSha256: string;
  readonly trainingCommit: string;
  readonly datasetSnapshot: string; // for example a table snapshot id
  readonly featureSchema: string;   // must match the serving feature code
  readonly outputContract: string;  // "calibrated-probability", "raw-score", ...
  readonly metrics: Readonly<Record<string, number>>;
  readonly registeredAt: Date;
}

export type Alias = "staging" | "production";

export class ModelRegistry {
  private readonly versions = new Map<string, ModelVersion>();
  private readonly aliases = new Map<string, string>(); // "fraud:production" -> "fraud@3.4"

  register(input: Omit<ModelVersion, "minor" | "registeredAt">, artifact: Uint8Array): ModelVersion {
    const hash = createHash("sha256").update(artifact).digest("hex");
    if (hash !== input.artifactSha256) throw new Error("artifact hash does not match record");

    const sameMajor = [...this.versions.values()].filter(
      (v) => v.name === input.name && v.major === input.major,
    );
    if (sameMajor.some((v) => v.outputContract !== input.outputContract)) {
      throw new Error(`output contract changed: register as major ${input.major + 1}`);
    }
    const minor = sameMajor.reduce((max, v) => Math.max(max, v.minor + 1), 0);
    const version: ModelVersion = Object.freeze({ ...input, minor, registeredAt: new Date() });
    this.versions.set(key(version), version);
    return version;
  }

  setAlias(name: string, alias: Alias, major: number, minor: number): void {
    const target = `${name}@${major}.${minor}`;
    if (!this.versions.has(target)) throw new Error(`unknown version ${target}`);
    this.aliases.set(`${name}:${alias}`, target);
  }

  resolve(name: string, selector: Alias | { major: number }): ModelVersion {
    if (typeof selector === "string") {
      const target = this.aliases.get(`${name}:${selector}`);
      const version = target ? this.versions.get(target) : undefined;
      if (!version) throw new Error(`no ${selector} version for ${name}`);
      return version;
    }
    // A pinned major follows the latest minor inside that contract.
    const candidates = [...this.versions.values()]
      .filter((v) => v.name === name && v.major === selector.major)
      .sort((a, b) => b.minor - a.minor);
    if (candidates.length === 0) throw new Error(`no ${name} v${selector.major}`);
    return candidates[0];
  }
}

const key = (v: Pick<ModelVersion, "name" | "major" | "minor">) => `${v.name}@${v.major}.${v.minor}`;

export interface Transaction {
  id: string;
  amountCents: number;
  merchantCategory: string;
  cardAgeDays: number;
}

export interface LoadedModel {
  predict(features: Float32Array): Promise<number>;
}

export interface ScoreResponse {
  transactionId: string;
  score: number;
  modelVersion: string;  // always returned, always logged
  outputContract: string;
}

export class FraudScoringService {
  constructor(
    private readonly registry: ModelRegistry,
    private readonly loaded: Map<string, LoadedModel>, // keyed by "fraud@3.4"
    private readonly featurize: (schema: string, tx: Transaction) => Float32Array,
  ) {}

  async score(tx: Transaction, selector: Alias | { major: number }): Promise<ScoreResponse> {
    const version = this.registry.resolve("fraud", selector);
    const model = this.loaded.get(key(version));
    if (!model) throw new Error(`${key(version)} is registered but not loaded`);

    const features = this.featurize(version.featureSchema, tx); // features match the model
    const score = await model.predict(features);
    return { transactionId: tx.id, score, modelVersion: key(version), outputContract: version.outputContract };
  }
}
```

在 HTTP 边缘的使用方式把 URL 片段映射为选择器，所以 `/fraud/v3/score` 固定了一个契约，而 `/fraud/production/score` 跟随别名：

```typescript
function parseSelector(segment: string): Alias | { major: number } {
  if (segment === "production" || segment === "staging") return segment;
  const match = /^v(\d+)$/.exec(segment);
  if (!match) throw new Error(`bad model selector "${segment}"`);
  return { major: Number(match[1]) };
}

// Checkout pins v3 because its 0.8 threshold was tuned against v3 scores.
const result = await scoring.score(transaction, parseSelector("v3"));
auditLog.write({ ...result, decidedAt: new Date().toISOString() });

// Promotion after evaluation is an alias move; rollback is the same call with the old version.
registry.setAlias("fraud", "production", 4, 0);

declare const scoring: FraudScoringService;
declare const transaction: Transaction;
declare const auditLog: { write(entry: object): void };
declare const registry: ModelRegistry;
```

有三个细节很重要。注册表拒绝在一个已有的主版本之下注册一个新的契约，而这恰恰就是那次事故中所犯的错误。特征模式随着版本一起传递，所以总是会应用正确的转换。而版本字符串会进入每一个响应和审计记录，所以“是哪一个模型作出了这个决定？”只是一次查找。

## 何时使用

- 不止一个应用程序使用一个模型的预测，而它们无法全部在同一天进行迁移。
- 使用者对分数语义作出了假设并把它编码了下来，例如阈值、标签集合或排名位置。
- 你必须解释或审计过去的决定：信贷、欺诈、医疗分诊、内容审核、招聘。
- 你定期进行重新训练，并且在一个新模型在生产环境中表现不佳时需要快速回滚。
- 你希望用 [A/B 测试](https://en.wikipedia.org/wiki/A/B_testing)、影子流量或者一次[金丝雀发布](../金丝雀发布/)在实时流量上比较候选模型。

## 何时不使用

- 一次性的分析或笔记本中的模型，其预测只被使用一次，从不提供服务。
- 一个与模型在同一个发布单元中一起部署的单一内部使用者；构建中的一个版本标签就足够了，无需并行的端点。
- 重新计算成本很低、并且其输出没有人会持久保存或审计的模型，例如一个原型中用完即弃的自动补全排序。
- 作为监控的替代品。保留旧版本并不能告诉你当前版本何时质量下降；那是[持续模型评估](../持续模型评估/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 使用者按照自己的计划进行升级 | 每一个在线的版本都要花费内存、计算以及值班人员的注意力 |
| 回滚只是一次别名的移动，以秒计 | 除非你强制执行一项弃用策略，否则旧的主版本会一直存在 |
| 任何预测都能被追溯到它的代码、数据和特征 | 捕获血缘需要在训练和数据工具之间保持纪律 |
| 使对模型进行影子、金丝雀和 A/B 比较成为可能 | 判断对于一个模型的行为而言什么是“破坏性的”，是一个需要判断力的决定 |
| 支持审计和监管方面的解释 | 固定了版本的使用者可能会悄悄地落后于准确性和公平性方面的修复 |

核心矛盾在于使用者的稳定性与模型的新鲜度之间。固定版本保护了下游的阈值和业务规则，但也把使用者锁在了改进之外，而一个过时的欺诈模型本身就是一种事故。用一份明确的契约来解决这个问题：说明一个次版本可以改变什么（在新数据上的准确率，在一个有文档记录的校准容差之内），以及什么需要一个新的主版本，公布旧主版本的弃用日期，并给使用者一个 staging 别名，使他们能够在必须采用下一个主版本之前对它进行测试。

## 实现要点

- **永远不要覆盖一个制品。** 使用[内容寻址存储](https://en.wikipedia.org/wiki/Content-addressable_storage)或者一次性写入的路径，并在加载时验证哈希。
- **对整个包进行版本管理。** 一个模型离开了它的预处理、词汇表文件和特征定义就毫无用处。把它们打包在一起，或者记录每一样东西的确切版本，最好是来自一个[特征存储](../特征存储/)。
- **把模型版本与 API 版本区分开来。** [API 版本控制](../api-版本控制/)管理的是请求和响应的形态。模型版本控制管理的是它背后的行为。你常常两者都需要，而一个新的模型主版本并不总是需要一个新的 API 版本。
- **把版本与检查点区分开来。** [检查点](../检查点/)是用于恢复和选择轮次的中间训练快照；只有你发布的那一个才会成为一个被注册的版本。
- **返回并记录版本。** 把它放在一个响应头或响应体中，以及每一条预测日志中，使监控能够按版本切分指标。
- **自动化注册。** 版本应当由[机器学习流水线](../机器学习流水线/)来注册，并自动捕获血缘，而永远不要通过手工上传。
- **用评估为提升把关。** 只有在离线指标、公平性检查以及一个影子或金丝雀阶段都通过之后，才移动 `production` 别名。
- **有意识地淘汰。** 跟踪哪些使用者在调用每一个主版本，警告他们，并卸载没有人调用的版本。

## 已知应用

- MLflow Model Registry 提供了带版本的已注册模型、别名，以及可以追溯到训练运行的血缘。
- TensorFlow Serving 加载一个模型的多个版本，并让客户端可以请求一个特定的版本或者一个带有标签的版本。
- Amazon SageMaker Model Registry 把模型版本分组为带有审批状态的模型包。
- Azure Machine Learning 以自动的版本号注册模型，并带有可以追溯到作业和数据集的血缘。
- Uber 的 Michelangelo 平台把每一个训练好的模型连同它的配置、数据和评估结果一起存储，并让团队可以部署和比较各个版本。

## 相关模式

- [机器学习流水线](../机器学习流水线/)：产生每一个版本，并把它连同它的血缘一起注册。
- [持续模型评估](../持续模型评估/)：观察在线的版本，并决定何时需要一个新的版本。
- [无状态服务函数](../无状态服务函数/)：托管带版本端点的服务形态。
- [API 版本控制](../api-版本控制/)：对接口进行版本管理；模型版本控制则对它背后的行为进行版本管理。
- [语义化版本](../语义化版本/)：被借用来表示契约变更的编号惯例。
- [金丝雀发布](../金丝雀发布/)：一个新版本在有限的曝光下赢得 `production` 别名的方式。
- [检查点](../检查点/)：训练时的快照，与发布的版本不同。
- [一次构建，多次部署](../一次构建-多次部署/)：应用于普通构建制品的同一种不可变性纪律。

## 参考文献与延伸阅读

- Valliappa Lakshmanan、Sara Robinson 和 Michael Munn，*Machine Learning Design Patterns*，O'Reilly Media，2020 年，第 6 章“Reproducibility Design Patterns”，其中涵盖了模型版本控制。<https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- D. Sculley 等，“Hidden Technical Debt in Machine Learning Systems”，载于 Advances in Neural Information Processing Systems 28 (NeurIPS)，2015 年。<https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html>
- Danilo Sato、Arif Wider 和 Christoph Windheuser，“Continuous Delivery for Machine Learning”，martinfowler.com，2019 年。<https://martinfowler.com/articles/cd4ml.html>
- Google Cloud，“MLOps: Continuous delivery and automation pipelines in machine learning”，Cloud Architecture Center。<https://cloud.google.com/architecture/mlops-continuous-delivery-and-automation-pipelines-in-machine-learning>
- MLflow 文档，“MLflow Model Registry”。<https://mlflow.org/docs/latest/ml/model-registry/>
- TensorFlow 文档，“TensorFlow Serving Configuration”。<https://www.tensorflow.org/tfx/serving/serving_config>
- Amazon Web Services，“Model Registration Deployment with Model Registry”，Amazon SageMaker AI Developer Guide。<https://docs.aws.amazon.com/sagemaker/latest/dg/model-registry.html>
- Microsoft，“MLOps model management with Azure Machine Learning”，Microsoft Learn。<https://learn.microsoft.com/en-us/azure/machine-learning/concept-model-management-and-deployment>
- Tom Preston-Werner，“Semantic Versioning 2.0.0”。<https://semver.org/>
- Wikipedia，“MLOps”。<https://en.wikipedia.org/wiki/MLOps>
