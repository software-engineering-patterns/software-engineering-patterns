---
title: 问题重构
slug: 问题重构
category: ai-and-ml
kind: pattern
summary: 改变一个机器学习问题的输出表示，例如把一个回归问题变成一个对数值桶进行的分类问题，使模型能够表达它真正需要表达的东西。
aliases:
  - 问题重新表述
  - 输出重构
  - Problem reframing
  - Output reframing
tags:
  - machine-learning
  - problem-representation
  - uncertainty
  - model-design
related:
  - 再平衡
  - 级联
  - 集成学习
  - 嵌入
  - 两阶段预测
  - 持续模型评估
---
# 问题重构

## 概要

问题重构改变的是一个机器学习问题的提出方式：标签是什么，以及模型的输出采取什么形态。经典的做法是把一个[回归](https://en.wikipedia.org/wiki/Regression_analysis)问题变成一个对数值桶进行的[分类](https://en.wikipedia.org/wiki/Statistical_classification)问题，使模型返回一个完整的概率分布，而不是单个数字；反过来的做法以及对目标的改变，也都是问题重构。当显而易见的表述方式隐藏了不确定性、忽视了标签中的结构，或者优化了错误的东西时，你就会求助于它。

## 别名

问题重新表述（problem reframing）、输出重构（output reframing）。具体的形式有它们自己的名称：分桶回归、序数回归、以分类代替回归。

## 意图

选择与预测所要支持的决定最相匹配的输出表示，即使它与对问题最字面的理解不同。

## 问题

一个外卖应用在结账时显示一个预计送达时间。第一个模型是那个显而易见的模型：对分钟数进行回归，用均方误差在历史订单上进行训练。它的平均误差在仪表盘上看起来还不错。顾客们却仍然不满意。

仔细观察会发现，许多餐馆的送达时间是双峰的。要么骑手已经在附近，订单在大约 20 分钟内送达，要么餐馆积压了订单，需要 45 分钟。为了最小化平方误差，回归模型为这些订单预测了 32 分钟：一个几乎没有任何订单会真正在那时送达的时间。更糟糕的是，产品团队希望显示一个范围（“25 到 40 分钟”），并在第 90 百分位数超过餐馆的目标时承诺发放一张迟到补偿券。单个数字无法支持其中的任何一项。

“距离送达还有多少分钟？”这个问题听起来像是回归。而它所服务的决定（显示什么范围，是否提醒顾客）需要的是一个分布。

## 背景与制约因素

- **字面上的表述并不总是有用的那一个。** 用户提出的问题与一个模型最擅长学习的表示可能是不同的。
- **点估计隐藏了不确定性。** 用平方误差训练的回归返回的是一个条件均值，它可能落在一个多峰分布的两个峰之间，并且对离散程度只字未提。
- **分类免费提供了分布。** 一个在各个桶上的 [softmax](https://en.wikipedia.org/wiki/Softmax_function) 输出产生的概率，可以被你转化为分位数、区间和风险估计。
- **分桶会损失精度。** 一个从 40 到 50 分钟的桶无法区分 41 和 49，而太多的桶会让训练数据过于分散。
- **顺序很重要。** 对于一次 12 分钟的送达，普通的分类把“10 到 15 分钟”和“120 到 180 分钟”当作同样错误的答案；标签有一个顺序，而损失忽视了它。
- **目标会偏离初衷。** 预测点击很容易，数据也很充足；预测满意度才是业务想要的。重新设定目标可以缩小这个差距，代价是标签的噪声更大。

## 解决方案

问一问预测将被用来做什么，然后选择服务于这一用途的标签和输出形态，即使这意味着要提出一个不同的学习问题。常见的问题重构有：

- **从回归到分类。** 把连续的目标离散化为若干个桶，并训练一个分类器。输出是每一个桶的概率，从中你可以推导出一个均值、一个中位数、任何一个分位数，或者超过一个阈值的概率。这能优雅地处理多峰的目标。
- **从分类到回归。** 当类别实际上是一个刻度上的点时（从 1 到 5 的顾客满意度、严重性级别），或者当类别是从一个连续的量推导出来的时候（如果损失超过一个阈值就是欺诈），就预测底层的量，然后再对它设定阈值。[序数回归](https://en.wikipedia.org/wiki/Ordinal_regression)介于两者之间。
- **从单标签到多标签。** 当一个条目可以同时属于几个类别时，把它重构为带有独立 sigmoid 输出的[多标签分类](https://en.wikipedia.org/wiki/Multi-label_classification)，而不是一个强迫只有一个胜者的 softmax。
- **改变目标。** 用一个更接近目标的标签取代一个容易获得的代理标签：预测观看时长而不是点击，或者预测一个欺诈案例的预期代价而不是一个二元标记。
- **多任务表述。** 训练一个带有两个头的模型，例如一个回归头和一个分桶分类头，使它们相互正则化，而你会同时得到两种输出。

参与者有：

- **标签编码器**：把原始结果（分钟、美元、类别）映射为重构后的训练标签。
- **模型**：用相匹配的损失在重构后的标签上进行训练。
- **输出解码器**：把模型的原始输出转换回产品所需要的量（点估计、区间、超过一个阈值的概率）。
- **使用者**：作出决定的面向用户的功能或下游服务。

编码器和解码器必须在桶的边界或刻度上完全一致，所以把它们当作一个带版本的整体，与模型一起发布。

## 结构

```mermaid
flowchart LR
    Outcome[Raw outcome: minutes to delivery] --> Encoder[Label encoder: minutes to bucket index]
    Encoder --> Training[Train classifier with softmax over buckets]
    Training --> Model[Model]
    Request[Checkout request] --> Model
    Model --> Probs[Bucket probabilities]
    Probs --> Decoder[Output decoder]
    Decoder --> Mean[Expected minutes]
    Decoder --> Range[P10 to P90 range]
    Decoder --> Risk[Probability of exceeding promise]
```

左侧在训练时运行，把每一个历史结果转化为一个桶标签。右侧在服务时运行：模型产生在同样一组桶上的概率，而解码器计算出使用者所要求的任何东西。因为解码器处理的是一个完整的分布，新的产品问题（“这个订单需要超过一个小时的可能性有多大？”）很少需要一个新的模型。

## 示例

这个 TypeScript 模块定义了送达时间的分桶方案，对训练标签进行编码，并把一个模型的桶概率解码为结账页面所需要的数字。在一个桶之内，它假定取值是均匀分布的，这让分位数保持连续。

```typescript
export interface Bucket {
  lowerMinutes: number;
  upperMinutes: number; // exclusive; Infinity for the open-ended last bucket
  representativeMinutes: number; // value used when computing the mean
}

export function buildBuckets(edges: readonly number[], tailWidth: number): Bucket[] {
  const buckets: Bucket[] = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const lower = edges[i]!;
    const upper = edges[i + 1]!;
    buckets.push({ lowerMinutes: lower, upperMinutes: upper, representativeMinutes: (lower + upper) / 2 });
  }
  const last = edges.at(-1)!;
  buckets.push({ lowerMinutes: last, upperMinutes: Number.POSITIVE_INFINITY, representativeMinutes: last + tailWidth / 2 });
  return buckets;
}

// Narrow buckets where most orders land, wider ones in the tail.
export const ETA_BUCKETS: readonly Bucket[] = buildBuckets(
  [0, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90, 120],
  60,
);

export function encodeLabel(actualMinutes: number, buckets: readonly Bucket[] = ETA_BUCKETS): number {
  if (!Number.isFinite(actualMinutes) || actualMinutes < 0) {
    throw new RangeError(`Invalid delivery time: ${actualMinutes}`);
  }
  const index = buckets.findIndex((b) => actualMinutes >= b.lowerMinutes && actualMinutes < b.upperMinutes);
  return index === -1 ? buckets.length - 1 : index;
}

export interface EtaSummary {
  expectedMinutes: number;
  p10Minutes: number;
  p50Minutes: number;
  p90Minutes: number;
  probabilityLaterThan(minutes: number): number;
}

export function decodeDistribution(probabilities: readonly number[], buckets: readonly Bucket[] = ETA_BUCKETS): EtaSummary {
  if (probabilities.length !== buckets.length) {
    throw new Error(`Expected ${buckets.length} probabilities, got ${probabilities.length}`);
  }
  const total = probabilities.reduce((sum, p) => sum + p, 0);
  if (Math.abs(total - 1) > 1e-3) throw new Error(`Probabilities sum to ${total}, not 1`);

  const cdf = (minutes: number): number => {
    let mass = 0;
    buckets.forEach((b, i) => {
      const p = probabilities[i]!;
      if (minutes >= b.upperMinutes) mass += p;
      else if (minutes > b.lowerMinutes && Number.isFinite(b.upperMinutes)) {
        mass += (p * (minutes - b.lowerMinutes)) / (b.upperMinutes - b.lowerMinutes);
      }
    });
    return Math.min(1, mass);
  };

  const quantile = (q: number): number => {
    let cumulative = 0;
    for (const [i, b] of buckets.entries()) {
      const p = probabilities[i]!;
      if (cumulative + p >= q && p > 0) {
        if (!Number.isFinite(b.upperMinutes)) return b.lowerMinutes; // open tail: report its floor
        return b.lowerMinutes + ((q - cumulative) / p) * (b.upperMinutes - b.lowerMinutes);
      }
      cumulative += p;
    }
    return buckets.at(-1)!.lowerMinutes;
  };

  return {
    expectedMinutes: buckets.reduce((sum, b, i) => sum + probabilities[i]! * b.representativeMinutes, 0),
    p10Minutes: quantile(0.1),
    p50Minutes: quantile(0.5),
    p90Minutes: quantile(0.9),
    probabilityLaterThan: (minutes) => 1 - cdf(minutes),
  };
}
```

训练使用 `encodeLabel` 来构建目标；服务在 softmax 输出上使用 `decodeDistribution`。然后，结账服务根据分布而不是一个单一的猜测来作出产品决定。

```typescript
interface EtaModel {
  version: string;
  predictProbabilities(features: Record<string, number>): Promise<number[]>;
}

declare const etaModel: EtaModel;

interface CheckoutQuote {
  label: string;
  promisedMinutes: number;
  offerLateVoucher: boolean;
  modelVersion: string;
}

export async function quoteDelivery(
  features: Record<string, number>,
  restaurantTargetMinutes: number,
): Promise<CheckoutQuote> {
  const probabilities = await etaModel.predictProbabilities(features);
  const eta = decodeDistribution(probabilities);

  const low = Math.round(eta.p10Minutes / 5) * 5;
  const high = Math.max(low + 5, Math.round(eta.p90Minutes / 5) * 5);
  return {
    label: `${low} to ${high} min`,
    promisedMinutes: high,
    // Offer a voucher when there is a meaningful chance of missing the restaurant's target.
    offerLateVoucher: eta.probabilityLaterThan(restaurantTargetMinutes) > 0.25,
    modelVersion: etaModel.version,
  };
}

// Training side: the same buckets turn historical outcomes into class labels.
const historical = [{ minutes: 18.4 }, { minutes: 47.0 }, { minutes: 133.5 }];
console.log(historical.map((o) => encodeLabel(o.minutes))); // [2, 8, 13]
```

对于那家双峰的餐馆，模型把它的大部分概率质量放在了 15 到 25 分钟和 40 到 50 分钟这两个桶中。P10 到 P90 的范围如实地反映了这种离散程度，而补偿券的逻辑使用的是一个订单迟到的真实概率，而不是与一个具有误导性的均值之间的距离。

## 何时使用

- 目标是连续的，而你需要区间、分位数或越过一个阈值的概率，而不仅仅是一个点估计。
- 目标分布是多峰的或者严重偏斜的，所以一个条件均值会落在很少有真实结果出现的地方。
- 类别标签实际上是有序的级别，或者是一个连续量上的阈值，而把它们当作互不相关的类别会丢掉信息。
- 你所拥有的标签是业务目标的一个薄弱的代理，而一个更接近目标的不同标签是可以获得的。
- 一个条目可以同时带有几个标签，而一个单标签的 softmax 会强迫作出一个错误的选择。

## 何时不使用

- 你需要一个连续值上的高精度（传感器校准、金融金额），而误差容限比任何合理的桶宽度都要窄。
- 目标是单峰的、表现良好的，而一个带有已知误差范围的点估计就是使用者所需要的全部。
- 你的数据太少，填不满许多个桶；稀疏的桶会给出有噪声的概率。改为考虑分位数回归。
- 重构后的标签比原来的标签更难收集或噪声更大，所以模型学到的会更少而不是更多。
- 真正的问题在于一个原本表述得很好的分类器中的类别不平衡；[再平衡](../再平衡/)能更直接地解决这个问题。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 捕捉了点估计所隐藏的不确定性和多峰性 | 分桶会损失每一个桶之内的分辨率 |
| 一个模型就能回答许多产品问题（均值、范围、超过一个阈值的风险） | 桶的边界变成了一项需要调优和版本管理的设计决定 |
| softmax 分类对目标中的离群值很稳健 | 普通的交叉熵忽视了桶之间的顺序 |
| 改变目标可以让模型与真正的业务目标保持一致 | 一个新的目标可能会有噪声更大或到达更慢的标签 |
| 重构为回归保留了分类会丢弃的序数信息 | 对一个回归设定阈值增加了又一个可以调节的参数 |

核心矛盾在于表达能力与精度之间。一个在各个桶上的分布比单个数字更多地说明了世界，但它以更粗糙的分辨率说明每一部分。更细的桶恢复了精度，却让每一个桶缺少训练样本。一种实用的解决方法是把桶的边界放在决定发生变化的地方（餐馆目标的周围，承诺阈值的周围），而在其他地方保持粗糙，或者训练一个同时预测桶分布和一个回归值的多任务模型。

## 实现要点

- **根据数据和决定选择边界。** 基于分位数的边界让每一个桶有相近的训练样本数量。基于决定的边界把分辨率放在重要的地方。把两者混合起来效果很好。
- **把编码器和解码器与模型一起进行版本管理。** 一个在 14 个桶上训练出来的模型无法用一个 15 个桶的方案来解码。把桶的定义放在模型制品之内，或者放在随它一起传递的[转换](../转换/)步骤之中。
- **在存在顺序时尊重它。** 可选的做法包括序数回归、累积链接损失，或者把目标概率质量分散到相邻桶上的标签平滑。
- **检查校准。** 只有当桶概率经过校准时，它们才有用。在预留数据上为每一个桶绘制预测频率与观测频率的对比图，并在生产环境中用[持续模型评估](../持续模型评估/)重新检查。
- **考虑保持连续性的替代方案。** [分位数回归](https://en.wikipedia.org/wiki/Quantile_regression)直接预测特定的分位数；混合密度网络预测一个[混合模型](https://en.wikipedia.org/wiki/Mixture_model)的参数。两者都避免了分桶，代价是更复杂的训练。
- **问题重构同样适用于罕见的类别。** 当正例罕见到几乎不存在时，把一个分类器重构为异常检测，或者重构为对预期损失的回归，效果可能比重采样更好。

## 已知应用

- Lakshmanan、Robinson 和 Munn 描述了把降雨量预测重构为对雨量桶进行的分类，使模型能够在表示不下雨的概率的同时，表示雨量的离散程度。
- Covington、Adams 和 Sargin 的 YouTube 推荐论文描述了使用加权逻辑回归、在预期观看时长而不是点击率上进行训练，以避免奖励标题党。
- WaveNet 通过把采样值量化为 256 个级别，并用一个 softmax 来预测它们，对原始音频进行建模，这是一个被重构为分类的回归问题。

## 相关模式

- [再平衡](../再平衡/)：处理偏斜的类别频率；重构为异常检测或回归是它的退路之一。
- [级联](../级联/)：把一个问题拆分为若干阶段，有时是在把第一阶段重构为一个更简单的问题之后。
- [集成学习](../集成学习/)：组合几个模型；一个多任务的问题重构在一个模型之内就能获得部分同样的好处。
- [嵌入](../嵌入/)：重构输入的表示，而问题重构改变的是输出的表示。
- [两阶段预测](../两阶段预测/)：常常把第一阶段重构为一个粗略的“是或否”问题，使它能够放进一个小型设备中。
- [持续模型评估](../持续模型评估/)：在生产环境中验证桶概率保持着良好的校准。

## 参考文献与延伸阅读

- Valliappa Lakshmanan、Sara Robinson 和 Michael Munn，*Machine Learning Design Patterns*，O'Reilly Media，2020 年，第 3 章“Reframing”。<https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Paul Covington、Jay Adams 和 Emre Sargin，“Deep Neural Networks for YouTube Recommendations”，载于 Proceedings of the 10th ACM Conference on Recommender Systems (RecSys)，2016 年。
- Aaron van den Oord 及其同事，“WaveNet: A Generative Model for Raw Audio”，2016 年。<https://arxiv.org/abs/1609.03499>
- Christopher M. Bishop，“Mixture Density Networks”，Technical Report NCRG/94/004，Aston University，1994 年。
- Roger Koenker，*Quantile Regression*，Cambridge University Press，2005 年。
- Ian Goodfellow、Yoshua Bengio 和 Aaron Courville，*Deep Learning*，MIT Press，2016 年。<https://www.deeplearningbook.org/>
- Wikipedia，“Ordinal regression”。<https://en.wikipedia.org/wiki/Ordinal_regression>
- Wikipedia，“Multi-label classification”。<https://en.wikipedia.org/wiki/Multi-label_classification>
