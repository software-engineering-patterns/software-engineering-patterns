---
title: 转换
slug: 转换
category: ai-and-ml
kind: pattern
summary: 把模型的特征转换保持为一个显式的、带版本的制品，它只在训练数据上拟合一次，并在训练和服务期间以完全相同的方式应用。
aliases:
  - 预处理制品
  - 转换函数
  - 拟合好的预处理流水线
  - Preprocessing Artifact
  - Transform Function
  - Fitted Preprocessing Pipeline
tags:
  - machine-learning
  - mlops
  - reproducibility
  - training-serving-skew
related:
  - 特征存储
  - 机器学习流水线
  - 无状态服务函数
  - 特征交叉
  - 哈希特征
  - 模型版本控制
  - 持续模型评估
---
# 转换

## 概要

转换（Transform）模式把调用方发送的原始输入与模型所使用的工程化特征分开，并把两者之间的映射作为一个一等的制品捕捉下来。映射所需要的统计量（均值、词汇表、桶边界）只根据训练数据计算一次，与模型一起保存，并在预测时原封不动地复用。模型与它的转换作为一个整体进行部署，所以服务路径不会偏离训练路径。

## 别名

预处理制品（preprocessing artifact）、拟合好的预处理流水线（fitted preprocessing pipeline）或者转换函数（transform function）。TensorFlow Extended（TFX）把它的实现称为 tf.Transform；BigQuery ML 把它作为 `CREATE MODEL` 的 `TRANSFORM` 子句暴露出来。

## 意图

消除由于一个模型被训练的地方与它被使用的地方之间预处理不同而导致的[训练-服务偏差](https://developers.google.com/machine-learning/guides/rules-of-ml)，并让每一个模型都可以从它的原始输入重现出来。

## 问题

你的支付团队用 Python 训练一个欺诈模型。训练笔记本在模型看到原始交易之前对它做了十几件事：对金额进行对数变换，用训练集的均值和标准差对它进行标准化，通过一个包含 500 个最常见代码的词汇表映射商户类别代码，对顾客的账户年龄进行分桶，并推导出“顾客所在本地时区的一天中的小时”。

模型被发布到一个在结账时为交易打分的 TypeScript 服务中。一位后端工程师通过阅读笔记本重新实现了预处理。三个月之后，精确率下降了，而没有人能说出原因。调查发现，服务用 UTC 而不是本地时间来计算小时，词汇表是根据上周的数据重新生成的，现在把代码映射到了不同的索引，而标准化使用的是某人根据之前一次训练运行硬编码进去的一个均值。每一个缺陷都很小。合在一起，它们意味着模型在服务时看到的输入，与它训练时所用的输入完全不同。

这是[概念漂移](https://en.wikipedia.org/wiki/Concept_drift)的一个更安静的表亲：世界没有变化，变化的是你的代码。Sculley 及其同事把它列为机器学习系统的隐性技术债务之一，而它是一个模型在离线时非常出色、在生产环境中却表现平平的最常见原因之一。

## 背景与制约因素

- **原始输入不是特征。** 调用方发送的是交易，而不是 z 分数。每一次都必须有人在两者之间架起桥梁。
- **有些转换是有状态的。** 标准化需要一个均值；独热编码需要一个词汇表；分位数分桶需要边界。这些状态来自训练数据，并且必须与模型一起固定下来。
- **训练和服务常常运行在不同的语言和环境中。** 一个 Python 的批处理作业，一个 TypeScript 或 Go 的低延迟服务，一个手机上的移动应用。
- **模型会被重新训练。** 每一次重新训练都可能计算出新的统计量。把新模型与旧的统计量混用，或者反过来，是一种无声的失败。
- **客户端应当保持简单。** 如果每一个调用方都必须进行预处理，那么每一个调用方都可能出错。
- **有些特征需要模型所不具备的上下文。** 一位顾客的 30 天消费额来自一个数据库，而不是来自请求；那是一个特征检索问题，而不是一个转换。

## 解决方案

把预处理拆分为两个阶段，并把结果打包起来。

1. **分析**：对训练数据进行一次完整的遍历，计算每一种转换所需要的状态（统计量、词汇表、边界）。每一次训练运行只进行一次。
2. **转换**：一个纯函数把一个原始输入加上那份固定下来的状态映射为模型的特征向量。训练流水线在每一个样本上运行它；服务路径在每一个请求上运行它。

固定下来的状态和转换逻辑被保存为一个制品，与模型权重一起进行版本管理，并在服务时一起加载。调用方发送原始输入；其余的事情由模型包来完成。

参与者：

- **原始输入模式**：调用方发送的内容，在边界处进行验证。
- **分析器**：根据训练集计算转换状态。
- **转换状态**：分析器序列化后的输出，一旦写入就不可变。
- **转换函数**：纯粹的、确定性的，由训练和服务共享。
- **模型包**：转换状态、转换函数版本和模型权重，作为一个整体进行部署。

## 结构

```mermaid
flowchart TB
  subgraph Training
    D[(raw training data)] --> A[analyze: compute stats, vocab, boundaries]
    A --> S[transform state v42]
    D --> T1[transform]
    S --> T1
    T1 --> TR[train model]
    TR --> W[weights v42]
  end
  S --> B[[model bundle v42]]
  W --> B
  subgraph Serving
    R[raw request] --> T2[transform]
    B --> T2
    T2 --> M[model v42]
    B --> M
    M --> O[prediction]
  end
```

分析器只在训练期间运行。同样的转换代码在两个子图中运行，从模型包中读取同样的状态。因为状态和权重共享一个版本，一次部署永远不可能把一个模型与别人的统计量配对在一起。

## 示例

下面的欺诈服务加载一个包含转换状态和模型权重的模型包。分析器和转换位于一个共享的包中，由训练作业（为了演示，这里同样用 TypeScript 编写）和结账服务共同使用。

```typescript
type RawTransaction = {
  amountCents: number;
  merchantCategoryCode: string;
  accountOpenedAt: string; // ISO 8601
  occurredAt: string; // ISO 8601
  customerTimeZone: string; // IANA name, for example "America/Chicago"
};

type TransformState = {
  version: string;
  logAmountMean: number;
  logAmountStd: number;
  mccVocabulary: string[]; // index 0 is reserved for out-of-vocabulary
  accountAgeBoundariesDays: number[];
};

// Analyze phase: runs once, over the training set.
function analyze(rows: readonly RawTransaction[], version: string): TransformState {
  const logAmounts = rows.map((r) => Math.log1p(r.amountCents / 100));
  const mean = logAmounts.reduce((a, b) => a + b, 0) / logAmounts.length;
  const variance = logAmounts.reduce((a, b) => a + (b - mean) ** 2, 0) / logAmounts.length;

  const counts = new Map<string, number>();
  for (const r of rows) counts.set(r.merchantCategoryCode, (counts.get(r.merchantCategoryCode) ?? 0) + 1);
  const topCodes = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 500)
    .map(([code]) => code);

  return {
    version,
    logAmountMean: mean,
    logAmountStd: Math.sqrt(variance) || 1,
    mccVocabulary: ['<oov>', ...topCodes],
    accountAgeBoundariesDays: [7, 30, 90, 365, 1825],
  };
}

function localHour(isoInstant: string, timeZone: string): number {
  const formatted = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    hourCycle: 'h23',
    timeZone,
  }).format(new Date(isoInstant));
  return Number(formatted);
}

// Transform phase: pure and deterministic, shared by training and serving.
function transform(raw: RawTransaction, state: TransformState): Float32Array {
  const z = (Math.log1p(raw.amountCents / 100) - state.logAmountMean) / state.logAmountStd;

  const mccIndex = Math.max(0, state.mccVocabulary.indexOf(raw.merchantCategoryCode));

  const ageDays = (Date.parse(raw.occurredAt) - Date.parse(raw.accountOpenedAt)) / 86_400_000;
  const ageBucket = state.accountAgeBoundariesDays.findIndex((b) => ageDays < b);

  const hour = localHour(raw.occurredAt, raw.customerTimeZone);
  const angle = (2 * Math.PI * hour) / 24;

  return Float32Array.from([
    z,
    mccIndex,
    ageBucket === -1 ? state.accountAgeBoundariesDays.length : ageBucket,
    Math.sin(angle),
    Math.cos(angle),
  ]);
}

// Serving: the bundle travels as one artifact.
type ModelBundle = {
  transform: TransformState;
  predict: (features: Float32Array) => number; // returns fraud probability
};

class FraudScorer {
  constructor(private readonly bundle: ModelBundle) {}

  score(raw: RawTransaction): { probability: number; modelVersion: string } {
    const features = transform(raw, this.bundle.transform);
    return {
      probability: this.bundle.predict(features),
      modelVersion: this.bundle.transform.version,
    };
  }
}

// Usage with a stand-in model; in production, predict wraps the trained weights.
const trainingRows: RawTransaction[] = [
  { amountCents: 4_250, merchantCategoryCode: '5411', accountOpenedAt: '2023-01-04T00:00:00Z', occurredAt: '2026-02-10T17:30:00Z', customerTimeZone: 'America/Chicago' },
  { amountCents: 129_900, merchantCategoryCode: '5732', accountOpenedAt: '2026-02-01T00:00:00Z', occurredAt: '2026-02-10T03:12:00Z', customerTimeZone: 'America/Chicago' },
];
const state = analyze(trainingRows, 'fraud-2026-02-14');
const scorer = new FraudScorer({
  transform: state,
  predict: (f) => 1 / (1 + Math.exp(-(0.8 * f[0] - 0.3 * f[2] - 2))),
});

console.log(scorer.score({
  amountCents: 89_000,
  merchantCategoryCode: '5732',
  accountOpenedAt: '2026-02-08T00:00:00Z',
  occurredAt: '2026-02-12T09:45:00Z',
  customerTimeZone: 'America/New_York',
}));
```

请注意结账服务中没有包含什么：没有均值，没有词汇表，也没有它自己的时区逻辑。它加载一个模型包并调用 `score`。当训练团队添加一个特征时，他们修改 `transform`，重新训练，并发布一个新的模型包；服务代码保持不变。在一个使用多种语言的团队中，同样的效果可以通过把转换导出到模型图本身之中（tf.Transform、ONNX 预处理算子）来获得，或者通过把模型和转换包装在一个单一的服务容器中来获得。

## 何时使用

- 任何其输入需要超出“把原始数字直接传过去”的预处理的模型，在实践中这几乎是每一个模型。
- 训练和服务运行在不同的代码库、语言或团队之中。
- 预处理依赖于根据训练数据计算出的统计量，例如归一化、词汇表或分位数分桶。
- 你按计划重新训练，并且需要每一个模型都准确地携带它训练时所用的统计量。
- 好几个客户端（网页、移动端、批处理）调用同一个模型，而你希望它们只发送原始输入。

## 何时不使用

- 特征依赖于请求之外的数据，例如一位顾客的终身消费额；那属于[特征存储](../特征存储/)，而转换使用它的输出。
- 转换的成本很高，并且被许多模型共享（例如，一个大型的文本编码器）；在上游计算一次并存储结果，可能比把它嵌入到每一个模型中更便宜。
- 一次性的分析，其中的模型永远不会离开笔记本。在有东西依赖于它之前，让它保持简单。
- 适用于一个数据集所有使用者的纯粹数据清洗，例如修复格式错误的记录。那属于数据流水线，而不是一个模型私有的转换。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消除了训练-服务偏差的一个主要来源 | 转换代码必须在服务环境中运行，这可能会限制语言或库的选择 |
| 模型和预处理一起进行版本管理；回滚是原子性的 | 服务延迟包含了转换的成本 |
| 客户端发送原始数据，并保持简单 | 分析阶段增加了一次对训练数据的完整扫描 |
| 可重现：任何模型都可以从原始数据重新构建 | 在模型之间重复的繁重转换会浪费计算 |
| 让特征契约变得明确、可以测试 | 调试需要能够同时展示原始输入、特征和预测的工具 |

核心矛盾在于把逻辑放在靠近模型的地方，还是广泛地共享它。把转换与模型绑定在一起，给了你一致性和原子性的版本管理。把转换推到上游的共享流水线或特征存储中，给了你复用和更低的服务延迟，代价是多了一个其版本必须相匹配的制品。一条好的规则是：依赖于模型训练数据的转换（统计量、词汇表）放在模型的转换之中；依赖于外部世界的特征（聚合、查询）放在一个共享的存储之中。

## 实现要点

- **让转换保持纯粹。** 不读取时钟，没有随机性，不进行网络调用。如果你需要当前时间，就把它放在原始输入中传进来。
- **固定排序和平局决胜规则。** 词汇表的顺序必须是确定性的，就像上面使用 `localeCompare` 进行平局决胜那样，否则对同样数据进行的两次分析会产生不同的索引。
- **保留一个词汇表外的位置。** 在服务时出现未知的类别是必然的，而不是一种边界情况。
- **黄金测试。** 在一个固定的样本上运行训练一侧的转换，存储输出，并断言服务一侧的转换产生完全相同的向量。对于任何一侧的每一次修改，都在 CI 中运行这项测试。
- **记录原始输入和特征。** 在服务时记录计算出的特征，能让[持续模型评估](../持续模型评估/)把服务时的分布与训练时的分布进行比较，并及早发现偏差。
- **让状态与权重一起进行版本管理。** 把它们存储在同一个目录或注册表条目中；参见[模型版本控制](../模型版本控制/)。
- **变体。** 把转换嵌入模型图中（Keras 预处理层、tf.Transform），使用一个拟合好的流水线对象（scikit-learn 的 `Pipeline` 加上 `ColumnTransformer`），或者在 SQL 中声明它（BigQuery ML 的 `TRANSFORM`）。

## 已知应用

- TensorFlow Extended 的 tf.Transform 把预处理拆分为分析和转换两个阶段，并把结果作为服务图的一部分导出。
- BigQuery ML 的 `CREATE MODEL ... TRANSFORM` 子句把预处理与模型一起存储，并在预测时自动地重新应用它。
- scikit-learn 的 `Pipeline` 和 `ColumnTransformer` 把拟合好的预处理与一个估计器捆绑在一起，使一个被序列化的对象就能处理两者。
- 诸如 `Normalization` 和 `StringLookup` 之类的 Keras 预处理层有一个 `adapt` 方法，它根据数据计算状态，并把状态保存在模型之内。

## 相关模式

- [特征存储](../特征存储/)：存储并提供依赖于外部数据的特征；与处理请求本地预处理的转换模式相辅相成。
- [机器学习流水线](../机器学习流水线/)：编排分析、转换和训练步骤，并记录它们的制品。
- [无状态服务函数](../无状态服务函数/)：接受原始输入、并运行打包在一起的转换和模型的服务包装层。
- [特征交叉](../特征交叉/)和[哈希特征](../哈希特征/)：典型的转换，它们的确切定义必须在训练与服务之间保持一致。
- [模型版本控制](../模型版本控制/)：把转换状态和权重当作一个带版本的整体。
- [持续模型评估](../持续模型评估/)：检测由缺失的或不匹配的转换所导致的偏差。

## 参考文献与延伸阅读

- Valliappa Lakshmanan、Sara Robinson 和 Michael Munn，*Machine Learning Design Patterns*，O'Reilly Media，2020 年。在可重现性模式中描述了转换模式。<https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- D. Sculley 等，“Hidden Technical Debt in Machine Learning Systems”，载于 Advances in Neural Information Processing Systems 28，2015 年。<https://papers.nips.cc/paper/5656-hidden-technical-debt-in-machine-learning-systems>
- Martin Zinkevich，“Rules of Machine Learning: Best Practices for ML Engineering”，Google for Developers。<https://developers.google.com/machine-learning/guides/rules-of-ml>
- TensorFlow，“Get started with TensorFlow Transform”。<https://www.tensorflow.org/tfx/transform/get_started>
- scikit-learn 文档，“Pipelines and composite estimators”。<https://scikit-learn.org/stable/modules/compose.html>
- Google Cloud，“Feature preprocessing with the TRANSFORM clause”，BigQuery ML 文档。<https://cloud.google.com/bigquery/docs/bigqueryml-transform>
- Wikipedia，“Data preprocessing”。<https://en.wikipedia.org/wiki/Data_preprocessing>
- Wikipedia，“Feature scaling”。<https://en.wikipedia.org/wiki/Feature_scaling>
