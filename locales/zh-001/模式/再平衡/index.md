---
title: 再平衡
slug: 再平衡
category: ai-and-ml
kind: pattern
summary: 通过改变模型看到的类别构成、每个类别在损失中所占的权重，或者问题的表述方式，在严重不平衡的数据上训练出一个有用的分类器。
aliases:
  - 类别再平衡
  - 不平衡数据处理
  - Class rebalancing
  - Imbalanced-data handling
tags:
  - machine-learning
  - classification
  - imbalanced-data
  - training-data
related:
  - 问题重构
  - 集成学习
  - 级联
  - 持续模型评估
  - 机器学习流水线
  - 特征存储
---
# 再平衡

## 概要

再平衡是一族用于在某一个类别很罕见时训练分类器的技术：欺诈、缺陷、客户流失、罕见病。你对常见的类别进行下采样，对罕见的类别进行上采样或合成，在损失中给罕见的类别更高的权重，或者完全重新表述问题，然后用那些无法通过总是预测多数类而被钻空子的指标进行评估。做得好的话，模型学到的是罕见类别是什么样子，而不是学到它可以被放心地忽略。

## 别名

类别再平衡（class rebalancing）、不平衡数据处理（imbalanced-data handling）、重采样（resampling）。各项技术都有它们自己的名称：欠采样（或下采样）、过采样（或上采样）、SMOTE、类别加权、代价敏感学习。

## 意图

给一个模型提供关于一个罕见但重要的类别的足够信号，使它学会识别这个类别，同时让它的预测如实地反映这个类别在生产环境中实际上有多罕见。

## 问题

你正在为一家支付公司构建一个银行卡欺诈模型。你拉取了一个月的交易：420 万笔合法交易，2,900 笔欺诈交易。也就是大约 0.07% 的欺诈。你训练了一个梯度提升分类器，验证报告显示准确率为 99.93%。大家高兴了大约十分钟，直到有人注意到模型什么都没有标记出来。对每一笔交易都预测“合法”，恰好就能得到这个准确率。这就是准确率悖论，而模型找到了获得低损失的最偷懒的途径。

问题比一个糟糕的指标更深。在训练期间，几乎每一个梯度步骤都是由合法交易驱动的。少数几个欺诈样本对总损失的贡献如此之小，以至于模型没有任何理由在特征空间中为它们划出一块区域。即使它确实学到了一些东西，它对欺诈的打分也聚集在零附近，而默认的 0.5 阈值永远不会被触发。

你需要模型关注罕见的类别，你需要一种方式来度量它是否做到了，而且你需要最终的分数在风险团队设定一条拦截规则时具有意义。

## 背景与制约因素

- **罕见的类别才是重要的那一个。** 漏掉一笔欺诈性的扣款会损失真金白银；错误地标记一笔合法交易，会花费一次客服电话以及一些顾客好感。代价是不对称的，并且通常大致是已知的。
- **数据只在一个方向上是廉价的。** 你有数百万个多数类样本，却无法在不等上几个月的情况下轻易获得更多的少数类样本。
- **标准的损失对每一个样本一视同仁。** 在一个数据集上取平均的[交叉熵](https://en.wikipedia.org/wiki/Cross-entropy)由最常见的那个类别所主导。
- **准确率会说谎。** 在严重不平衡的情况下，准确率奖励的是那个平凡的模型。[精确率和召回率](https://en.wikipedia.org/wiki/Precision_and_recall)、[F 分数](https://en.wikipedia.org/wiki/F-score)以及精确率-召回率曲线下面积才能说出真相。
- **重采样会扭曲概率。** 一个在 50/50 的混合数据上训练出来的模型会以为欺诈很常见，而它的原始分数会高估风险，除非你对它们进行修正。
- **合成的样本可能会产生误导。** 插值得到的少数类样本可能会落在真实欺诈从未出现过的区域，尤其是在带有类别特征或高维特征的情况下。
- **扔掉数据让人感觉不对。** 下采样丢弃了你所收集的大部分东西，这会损失信息，并引出一个问题：你碰巧保留下来的是哪一个子集。

## 解决方案

改变模型从中学习的东西、每一个错误的代价，或者它所回答的问题。然后用适合罕见事件的指标进行度量，并有意识地选择工作阈值。

主要的调节手段，大致按照你应当尝试它们的顺序排列：

1. **首先选择正确的评估指标。** 在一个保持自然类别分布的测试集上使用精确率、召回率、F1 以及精确率-召回率曲线下面积（PR AUC）。永远不要对测试集或验证集进行再平衡；它们必须看起来像生产环境。
2. **类别加权。** 把少数类样本的损失乘以一个权重，通常是 `total / (classes * classCount)`。不会扔掉任何东西，也不会出现任何虚假的数据。大多数库都直接支持这一点。
3. **对多数类进行下采样。** 保留所有的少数类样本以及随机的一部分多数类样本，使训练集中有比如说 10% 的欺诈。训练会变快，而模型会经常看到欺诈。为了利用所有被丢弃的数据，在不同的多数类子集上训练几个模型并把它们组合起来，这与[集成学习](../集成学习/)天然契合。
4. **对少数类进行上采样。** 重复少数类样本，或者合成新的样本。SMOTE（Synthetic Minority Over-sampling Technique，合成少数类过采样技术）在一个少数类样本与它的一个少数类邻居之间的连线上创建新的点。在混合了类别特征和数值特征的表格数据上要谨慎地使用它。
5. **焦点损失或代价敏感的损失。** 诸如焦点损失（focal loss）之类的损失会自动降低简单样本的权重，当多数类绝大多数都很简单时，这很有帮助。
6. **问题重构。** 如果罕见的类别极其罕见，或者定义不清，就把它当作[异常检测](https://en.wikipedia.org/wiki/Anomaly_detection)来处理，或者预测一个连续的量（以美元计的预期损失），然后对它设定阈值。参见[问题重构](../问题重构/)。

参与者有：

- **采样器**：通过下采样、上采样或两者兼用来构建训练集，并记录采样率。
- **加权策略**：为损失计算每个类别或每个样本的权重。
- **训练器**：在再平衡后的数据上拟合模型。
- **校准器**：把原始分数映射回真实世界中的概率，撤销重采样所引入的先验偏移。
- **阈值选择器**：在一个具有自然分布的验证集上，根据业务成本或一个精确率目标来挑选决策阈值。

## 结构

```mermaid
flowchart LR
    Raw[Raw labeled data, natural class mix] --> Split[Stratified split]
    Split --> Train[Training set]
    Split --> Holdout[Validation and test sets, natural mix]
    Train --> Sampler[Sampler: downsample or upsample]
    Sampler --> Trainer[Trainer with class weights]
    Trainer --> Model[Model]
    Model --> Calibrator[Calibrator: undo prior shift]
    Holdout --> Threshold[Threshold selector]
    Calibrator --> Threshold
    Threshold --> Deploy[Model plus operating threshold]
```

首先进行划分，并且是分层的，使每一个分区都得到它应得的那一份罕见类别。只有训练分区会被重采样。模型的分数会针对采样率进行修正，然后根据看起来像生产环境的预留数据来选择阈值。发布出去的是模型连同它的校准和阈值，因为一个没有阈值的模型只是半个决定。

## 示例

这个 TypeScript 模块处理欺诈模型在数据一侧的工作：一次可重现的分层划分、对合法交易的下采样、平衡的类别权重、针对下采样分数的先验修正，以及根据一个精确率目标进行的阈值选择。训练本身则委托给你所使用的任何库。

```typescript
export interface Transaction {
  id: string;
  features: number[];
  isFraud: boolean;
}

export interface ScoredExample {
  score: number;
  isFraud: boolean;
}

// Small seeded PRNG so every experiment can be reproduced exactly.
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], rand: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

// Each class is split separately so the rare class is represented in both parts.
export function stratifiedSplit<T>(
  rows: readonly T[],
  isPositive: (row: T) => boolean,
  testFraction: number,
  rand: () => number,
): { train: T[]; test: T[] } {
  const train: T[] = [];
  const test: T[] = [];
  for (const group of [rows.filter(isPositive), rows.filter((r) => !isPositive(r))]) {
    const shuffled = shuffle(group, rand);
    const cut = Math.round(shuffled.length * testFraction);
    test.push(...shuffled.slice(0, cut));
    train.push(...shuffled.slice(cut));
  }
  return { train: shuffle(train, rand), test };
}

export function downsampleNegatives<T>(
  rows: readonly T[],
  isPositive: (row: T) => boolean,
  targetPositiveShare: number,
  rand: () => number,
): { rows: T[]; negativeKeepRate: number } {
  const positives = rows.filter(isPositive);
  const negatives = rows.filter((r) => !isPositive(r));
  const wantedNegatives = (positives.length * (1 - targetPositiveShare)) / targetPositiveShare;
  const negativeKeepRate = Math.min(1, wantedNegatives / negatives.length);
  const kept = negatives.filter(() => rand() < negativeKeepRate);
  return { rows: shuffle([...positives, ...kept], rand), negativeKeepRate };
}

// The "balanced" heuristic: rarer classes get proportionally larger weights.
export function balancedClassWeights(positives: number, negatives: number): Record<"fraud" | "legit", number> {
  const total = positives + negatives;
  return { fraud: total / (2 * positives), legit: total / (2 * negatives) };
}

// Undo the prior shift: downsampling negatives by rate r inflates the odds by 1/r.
export function correctForDownsampling(score: number, negativeKeepRate: number): number {
  const scaled = score * negativeKeepRate;
  return scaled / (scaled + (1 - score));
}

// Highest-recall threshold that still meets the precision the risk team asked for.
export function chooseThreshold(
  scored: readonly ScoredExample[],
  minPrecision: number,
): { threshold: number; precision: number; recall: number } | undefined {
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  const totalPositives = sorted.filter((s) => s.isFraud).length;
  if (totalPositives === 0) return undefined;

  let truePositives = 0;
  let falsePositives = 0;
  let best: { threshold: number; precision: number; recall: number } | undefined;
  for (const example of sorted) {
    if (example.isFraud) truePositives++;
    else falsePositives++;
    const precision = truePositives / (truePositives + falsePositives);
    const recall = truePositives / totalPositives;
    if (precision >= minPrecision && (best === undefined || recall > best.recall)) {
      best = { threshold: example.score, precision, recall };
    }
  }
  return best;
}
```

下面是这个模块在一个训练脚本中的使用。测试集保持了自然的 0.07% 欺诈率，所以它所报告的精确率和召回率，正是风险团队将会看到的那些。

```typescript
interface FraudModel {
  predict(features: number[]): number; // probability of fraud on the training distribution
}

declare function loadTransactions(month: string): Promise<Transaction[]>;
declare function trainGradientBoosting(
  rows: Transaction[],
  options: { classWeights?: Record<"fraud" | "legit", number> },
): Promise<FraudModel>;

const rand = mulberry32(20261101);
const transactions = await loadTransactions("2026-10");
const { train, test } = stratifiedSplit(transactions, (t) => t.isFraud, 0.2, rand);

// Downsample to 10 percent fraud, then weight what imbalance remains.
const { rows: balanced, negativeKeepRate } = downsampleNegatives(train, (t) => t.isFraud, 0.1, rand);
const fraudCount = balanced.filter((t) => t.isFraud).length;
const model = await trainGradientBoosting(balanced, {
  classWeights: balancedClassWeights(fraudCount, balanced.length - fraudCount),
});

// Weighting also shifts scores, so production systems usually fit a
// calibration curve on held-out data instead of relying on the formula alone.
const scored = test.map((t) => ({
  score: correctForDownsampling(model.predict(t.features), negativeKeepRate),
  isFraud: t.isFraud,
}));

const operatingPoint = chooseThreshold(scored, 0.8);
if (!operatingPoint) throw new Error("No threshold reaches 80 percent precision; revisit features");
console.log(
  `Block above ${operatingPoint.threshold.toFixed(4)}: ` +
    `precision ${(operatingPoint.precision * 100).toFixed(1)}%, recall ${(operatingPoint.recall * 100).toFixed(1)}%`,
);
```

重要的细节正是那些很容易出错的细节。划分发生在任何重采样之前，所以没有任何被复制的或合成的欺诈样本会泄漏到测试集中。采样率会被返回并在之后使用，因为一个在 10% 欺诈的数据上训练出来的模型给出的分数，在一个只有 0.07% 欺诈的世界中并不是一个概率。而阈值来自一项业务要求（“被拦截的交易中至少有 80% 应当确实是欺诈”），而不是默认的 0.5。

## 何时使用

- 你所关心的类别只占数据的几个百分点或更少，而一个基线模型基本上忽略了它。
- 假阴性和假阳性的代价不同，而你可以把这种差异表达为权重，或者一个精确率或召回率目标。
- 在完整的数据集上训练很慢，而对多数类进行下采样能加快实验的速度，又不会损失太多信号。
- 你能够保留一个具有自然类别分布的验证集和测试集，以如实地度量效果。
- 下游的使用者需要经过校准的概率，而你准备好在重采样之后修正分数。

## 何时不使用

- 不平衡的程度很轻微（比如 30/70），而一个普通的模型已经达到了所要求的召回率。这时再平衡只会增加复杂性和校准偏差，收益却很小。
- 你的少数类样本太少（几十个），以至于任何重采样都无法教会模型它们是什么样子。收集更多的标签，使用规则，或者把问题重构为异常检测。
- 分数的使用者需要原始的概率，而你之后没有办法对它们进行校准。
- 少数类样本大部分是标签噪声。对噪声进行上采样会让模型学会噪声。
- 你只需要一个排序（例如，每天供人工审查的前 100 个案例）。一个排序指标加上一个固定的审查预算可能就足够了，而无需改变训练数据的构成。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 让模型真正学习罕见的类别，而不是忽略它 | 改变了模型的先验，所以在修正之前，原始分数会高估罕见的类别 |
| 下采样缩小了训练集，并加快了迭代 | 除非与集成相结合，否则下采样会丢弃信息 |
| 类别权重完全不改变数据，尝试起来很便宜 | 很大的权重会让训练噪声更大，并可能破坏优化的稳定性 |
| 上采样和 SMOTE 保留了每一个多数类样本 | 被复制的或合成的少数类样本会助长过拟合，并可能产生不现实的点 |
| 迫使你选择能反映真实代价的指标和阈值 | 增加了采样率、权重和校准，作为必须随模型一起传递的配置 |

核心矛盾在于给罕见的类别更响亮的声音与让模型对世界的看法保持准确之间。每一种再平衡技术都在关于罕见类别有多常见这一点上对模型撒了一个小谎，而这个谎言改善了它对类别之间边界的学习。然后，你必须在推理时收回这个谎言，通过先验修正、校准，或者在自然数据上选择的一个阈值。跳过第二步的团队，最终得到的是在生产环境中过于频繁地拉响警报的模型。

## 实现要点

- **先划分，后重采样。** 只对训练分区进行重采样。如果一个被复制的或由 SMOTE 生成的样本在测试集中有一个近乎一模一样的孪生样本，你的指标就会乐观得离谱。
- **对每一次划分都进行分层。** 在只有 0.07% 正例的情况下，一个随机的 10% 验证划分可能只包含极少数的欺诈案例。分层划分或分层交叉验证能让数量保持稳定。
- **对于罕见的类别，优先使用 PR AUC 而不是 ROC AUC。** 即使在有用阈值上的精确率很差，[受试者工作特征](https://en.wikipedia.org/wiki/Receiver_operating_characteristic)曲线也可能看起来非常出色，因为假阳性率被庞大的多数类稀释了。
- **把采样的元数据与模型一起记录下来。** 把负例保留率、类别权重和校准映射与模型制品存放在一起，使服务代码应用同样的修正。
- **下采样加上集成。** 在 N 个互不相交的多数类子集上训练 N 个模型，每一个都包含全部的少数类样本，然后对它们取平均。你利用了所有的数据，而每一个模型都训练得很快。
- **结合对时间的感知。** 欺诈模式会发生漂移。在按类别划分的同时也按时间划分（在九月的数据上训练，在十月的数据上测试），并用[持续模型评估](../持续模型评估/)观察生产环境中的类别比例。
- **把它固化到流水线中。** 采样是训练的一部分，所以它属于可重现的[机器学习流水线](../机器学习流水线/)，并使用一个固定的种子。

## 已知应用

- Scikit-learn 在许多估计器上暴露了 `class_weight="balanced"`，它使用的加权公式与上面的示例相同。
- imbalanced-learn 库提供了随机欠采样和过采样、SMOTE 及其变体，以及能接入 scikit-learn 流水线的平衡集成分类器。
- Keras 在 `Model.fit` 中接受一个 `class_weight` 参数，而 XGBoost 为二元不平衡提供了 `scale_pos_weight`。
- 焦点损失是为密集目标检测而引入的，在那里背景区域的数量远远超过目标，如今它在检测库中很常见。
- Google 的 Machine Learning Crash Course 推荐对不平衡的数据集使用下采样加上权重提升。

## 相关模式

- [问题重构](../问题重构/)：当再平衡无济于事时，把罕见类别分类器变成异常检测，或者变成对预期代价的回归。
- [集成学习](../集成学习/)：与下采样天然搭配，让每一个成员看到一个不同的多数类子集。
- [级联](../级联/)：对罕见情况的另一种回答，把不寻常的输入路由到一个专门的模型，而不是对单一模型重新加权。
- [持续模型评估](../持续模型评估/)：观察生产环境中的类别比例和召回率是否仍然与你训练时所针对的相符。
- [机器学习流水线](../机器学习流水线/)：采样、加权和校准在每一次重新训练时都可重现地运行的地方。
- [特征存储](../特征存储/)：为训练和服务提供一致的特征，当罕见类别的信号很薄弱时，这一点更加重要。

## 参考文献与延伸阅读

- Valliappa Lakshmanan、Sara Robinson 和 Michael Munn，*Machine Learning Design Patterns*，O'Reilly Media，2020 年，第 3 章“Rebalancing”。<https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Nitesh V. Chawla、Kevin W. Bowyer、Lawrence O. Hall 和 W. Philip Kegelmeyer，“SMOTE: Synthetic Minority Over-sampling Technique”，载于 *Journal of Artificial Intelligence Research* 16，2002 年。<https://doi.org/10.1613/jair.953>
- Haibo He 和 Edwardo A. Garcia，“Learning from Imbalanced Data”，载于 *IEEE Transactions on Knowledge and Data Engineering* 21(9)，2009 年。<https://doi.org/10.1109/TKDE.2008.239>
- Tsung-Yi Lin、Priya Goyal、Ross Girshick、Kaiming He 和 Piotr Dollár，“Focal Loss for Dense Object Detection”，ICCV 2017。<https://arxiv.org/abs/1708.02002>
- Gary King 和 Langche Zeng，“Logistic Regression in Rare Events Data”，载于 *Political Analysis* 9(2)，2001 年。
- Google，Machine Learning Crash Course，“Imbalanced datasets”。<https://developers.google.com/machine-learning/crash-course/overfitting/imbalanced-datasets>
- Guillaume Lemaître、Fernando Nogueira 和 Christos K. Aridas，“Imbalanced-learn: A Python Toolbox to Tackle the Curse of Imbalanced Datasets in Machine Learning”，载于 *Journal of Machine Learning Research* 18，2017 年。文档：<https://imbalanced-learn.org/stable/>
- Wikipedia，“Oversampling and undersampling in data analysis”。<https://en.wikipedia.org/wiki/Oversampling_and_undersampling_in_data_analysis>
