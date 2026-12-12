---
title: 集成学习
slug: 集成学习
category: ai-and-ml
kind: pattern
summary: 把为解决同一个问题而训练的几个模型的预测组合起来，使它们各自的错误部分地相互抵消，而组合后的预测比其中任何一个都更准确、更稳定。
aliases:
  - 集成方法
  - 模型集成
  - 模型委员会
  - Ensemble Learning
  - Model Ensembling
  - Committee of Models
tags:
  - machine-learning
  - model-training
  - bias-variance
  - accuracy
related:
  - 级联
  - 分段与投票
  - 迁移学习
  - 大语言模型评审
  - 持续模型评估
  - 模型版本控制
  - 策略模式
---
# 集成学习

## 概要

一个集成在同一项任务上训练几个模型，并通过平均、投票或一个学习出来的组合器来聚合它们的输出。因为不同的模型会犯不同的错误，聚合的结果通常比它最好的成员更好。三个经典的家族是装袋法（在重新采样的数据上训练许多模型，以降低方差）、提升法（按顺序训练模型，让它们相互修正错误，以降低偏差）以及堆叠法（一个第二层的模型学习如何组合第一层的模型）。

## 别名

[集成学习](https://en.wikipedia.org/wiki/Ensemble_learning)（ensemble learning）、模型集成（model ensembling）、模型委员会（committee of models）、模型平均（model averaging）。

## 意图

通过组合多个多样化的模型，而不是寻找一个最好的单一模型，来降低预测误差，尤其是高容量模型的方差和简单模型的偏差。

## 问题

你的贷款团队预测一笔小企业贷款在一年之内违约的概率。现有三个模型。一个基于申请数据的梯度提升树模型总体得分最高。一个基于征信数据的逻辑回归较弱，但它很稳定，校准得也很好。一个在交易历史上训练的神经网络对于拥有丰富银行数据的企业表现出色，对于新企业则表现飘忽不定。

每一个模型都有不同的失败特征。树模型对去年申请者的种种怪癖过拟合了；在一个稍有不同的样本上重新训练，个别分数就会变动好几个点。逻辑回归遗漏了非线性的模式。神经网络对于信用档案单薄的申请者噪声很大。挑选“最好的”模型意味着接受它特有的弱点，而[偏差-方差权衡](https://en.wikipedia.org/wiki/Bias%E2%80%93variance_tradeoff)告诉我们，没有任何单一的模型能坐享免费的午餐。

在查看验证误差时，你注意到这些模型常常在不同的申请者身上出错。当树模型高估了一项风险时，回归模型常常并没有这样做。这种分歧是信息，而选择其中一个就是把它扔掉了。

## 背景与制约因素

- **误差是有结构的。** 每一个模型的误差都可以分解为偏差（系统性的偏离）、方差（对训练样本的敏感性）以及不可约的噪声。不同的技术针对的是不同的部分。
- **多样性才是回报的来源。** 对同一个模型的十个副本取平均，什么也得不到。成员们必须以不同的方式犯错，通过不同的数据样本、特征、算法或随机初始化。
- **计算和延迟会成倍增加。** 五个成员需要五倍的训练，并且除非进行蒸馏，还需要五倍的推理。
- **解释变得更难。** 监管机构和顾客可能会要求给出一个决定的理由；一个委员会比一张单一的评分卡更难解释。
- **运维也会成倍增加。** 每一个成员都需要监控、重新训练和版本管理，并且它们必须保持兼容。
- **校准对于组合很重要。** 只有当每一个成员的概率大致意味着同一件事时，对概率取平均才有意义。

## 解决方案

训练几个单独来看都合理、整体上又多样化的模型，然后组合它们的预测。

- **装袋法**（[自助聚合](https://en.wikipedia.org/wiki/Bootstrap_aggregating)）：在训练数据的一个自助样本（有放回地抽取）上训练每一个成员，然后取平均或进行投票。这降低了方差，适合于不稳定的高容量学习器，例如深树。[随机森林](https://en.wikipedia.org/wiki/Random_forest)在每一次分裂时加入随机的特征子集，以获得额外的多样性。
- **[提升法](https://en.wikipedia.org/wiki/Boosting_(machine_learning))**：按顺序训练弱学习器，每一个都聚焦于前面的学习器做错了的样本（AdaBoost），或者拟合残差（梯度提升）。这降低了偏差。结果是一个单一的加性模型，这就是为什么梯度提升树在实践中感觉像是一个模型。
- **堆叠法**（堆叠泛化）：训练异构的基础模型，然后在它们的折外预测上训练一个元模型，以学习对每一个模型应当信任多少，这种信任程度可能取决于输入。
- **简单的平均或投票**，在独立训练的模型之间进行，包括几个使用不同随机种子的深度网络，这是最便宜的变体，而且效果常常出奇地好。

参与者：

- **基础模型（成员）**：每一个都被训练来解决整个问题。
- **多样性来源**：重新采样、特征子集、不同的算法或者不同的种子。
- **组合器**：一条平均规则、一次投票或者一个经过训练的元模型。
- **集成外观**：把委员会作为一个单一的模型呈现给调用方。

## 结构

```mermaid
flowchart LR
  X[loan application] --> M1[gradient-boosted trees]
  X --> M2[logistic regression]
  X --> M3[neural network]
  M1 --> C{combiner}
  M2 --> C
  M3 --> C
  C --> Y[default probability]
  C --> U[disagreement score]
```

每一个成员都接收同样的输入，并产生它自己的预测。组合器把它们合并起来，要么通过一条固定的规则，要么通过一个在预留的成员预测上训练出来的元模型。一个有用的副产品是成员输出的离散程度，它表明集成对这个输入有多不确定。

## 示例

下面的评分服务包装了三个现有的信用模型。它支持加权平均和堆叠，在堆叠中，一个小型的逻辑元模型在预留的预测上进行拟合。它还报告成员之间的分歧，贷款工作流利用这一点把不确定的申请发送给一位核保人员。

```typescript
type LoanApplication = {
  applicantId: string;
  annualRevenue: number;
  yearsInBusiness: number;
  requestedAmount: number;
  bureauScore: number | null;
};

interface RiskModel {
  readonly name: string;
  predictDefault(app: LoanApplication): Promise<number>; // probability in [0, 1]
}

interface Combiner {
  combine(memberProbabilities: readonly number[]): number;
}

class WeightedAverage implements Combiner {
  constructor(private readonly weights: readonly number[]) {}
  combine(p: readonly number[]): number {
    const total = this.weights.reduce((a, b) => a + b, 0);
    return p.reduce((sum, v, i) => sum + v * this.weights[i], 0) / total;
  }
}

const logit = (p: number) => Math.log(Math.max(p, 1e-6) / Math.max(1 - p, 1e-6));
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

// Stacking: a logistic meta-model over member logits, fitted on held-out data.
class LogisticStacker implements Combiner {
  private constructor(private readonly coefficients: number[]) {}

  static fit(heldOut: readonly { members: number[]; defaulted: 0 | 1 }[], epochs = 500): LogisticStacker {
    const k = heldOut[0].members.length;
    const w = Array(k + 1).fill(0); // last entry is the intercept
    for (let e = 0; e < epochs; e++) {
      for (const row of heldOut) {
        const z = row.members.reduce((s, p, i) => s + w[i] * logit(p), w[k]);
        const err = sigmoid(z) - row.defaulted;
        row.members.forEach((p, i) => (w[i] -= 0.05 * (err * logit(p) + 0.01 * w[i])));
        w[k] -= 0.05 * err;
      }
    }
    return new LogisticStacker(w);
  }

  combine(p: readonly number[]): number {
    const k = p.length;
    return sigmoid(p.reduce((s, v, i) => s + this.coefficients[i] * logit(v), this.coefficients[k]));
  }
}

type EnsembleScore = {
  probability: number;
  disagreement: number; // standard deviation of member probabilities
  members: Record<string, number>;
};

class RiskEnsemble {
  constructor(
    private readonly members: readonly RiskModel[],
    private readonly combiner: Combiner,
  ) {}

  async score(app: LoanApplication): Promise<EnsembleScore> {
    const probabilities = await Promise.all(this.members.map((m) => m.predictDefault(app)));
    const mean = probabilities.reduce((a, b) => a + b, 0) / probabilities.length;
    const variance = probabilities.reduce((a, b) => a + (b - mean) ** 2, 0) / probabilities.length;
    return {
      probability: this.combiner.combine(probabilities),
      disagreement: Math.sqrt(variance),
      members: Object.fromEntries(this.members.map((m, i) => [m.name, probabilities[i]])),
    };
  }
}

// Stand-ins for deployed models, each with a different view of risk.
const trees: RiskModel = {
  name: 'gbt-application-v7',
  predictDefault: async (a) => sigmoid(-1.5 - 0.4 * a.yearsInBusiness + 2 * (a.requestedAmount / a.annualRevenue)),
};
const bureau: RiskModel = {
  name: 'logreg-bureau-v3',
  predictDefault: async (a) => (a.bureauScore === null ? 0.15 : sigmoid(4 - a.bureauScore / 150)),
};
const transactions: RiskModel = {
  name: 'nn-transactions-v12',
  predictDefault: async (a) => (a.yearsInBusiness < 1 ? 0.35 : 0.08),
};

const heldOut = [
  { members: [0.10, 0.12, 0.08], defaulted: 0 as const },
  { members: [0.62, 0.40, 0.55], defaulted: 1 as const },
  { members: [0.20, 0.05, 0.30], defaulted: 0 as const },
  { members: [0.45, 0.50, 0.70], defaulted: 1 as const },
  { members: [0.30, 0.20, 0.40], defaulted: 0 as const },
  { members: [0.25, 0.30, 0.35], defaulted: 1 as const },
];

const ensemble = new RiskEnsemble([trees, bureau, transactions], LogisticStacker.fit(heldOut));
const result = await ensemble.score({
  applicantId: 'biz-88231',
  annualRevenue: 420_000,
  yearsInBusiness: 0.5,
  requestedAmount: 150_000,
  bureauScore: null,
});

const needsUnderwriter = result.disagreement > 0.12 || result.probability > 0.3;
console.log(result, needsUnderwriter ? 'route to underwriter' : 'auto-decision');

// A simpler alternative when no held-out data is available yet.
const averaged = new RiskEnsemble([trees, bureau, transactions], new WeightedAverage([2, 1, 1]));
console.log((await averaged.score({ applicantId: 'biz-1', annualRevenue: 1_000_000, yearsInBusiness: 6, requestedAmount: 80_000, bureauScore: 720 })).probability);
```

堆叠器是在成员们在没有任何一个成员训练过的数据上所作的预测之上拟合的。在训练集的预测上拟合它，会教它去信任过拟合得最厉害的那一个成员。这里的六个预留行只是为了让示例保持简短；在实践中你会使用数千行，通常来自[k 折交叉验证](https://en.wikipedia.org/wiki/Cross-validation_(statistics))。成员们通过 `Promise.all` 并发地运行，所以延迟是最慢的那个成员的延迟，而不是它们的总和。

## 何时使用

- 一两个百分点的准确率提升值很多钱，例如在信贷、欺诈、广告和搜索排序中。
- 你最好的单一模型是高方差的：在一个新的样本或种子上重新训练时，它的预测会明显地变动。
- 你已经有几个不错的、彼此不同的模型（例如，来自不同的团队或数据源），并且必须在它们之中作出选择。
- 你想要一个廉价的不确定性信号：成员之间的分歧是“这个输入不寻常”的一个实用代理指标。
- 以梯度提升树或随机森林为默认选择的表格问题；你已经在使用一个集成了，而主要的工作就是对它进行调优。

## 何时不使用

- 延迟或成本预算无法承受每个请求使用几个模型；考虑把它们[知识蒸馏](https://en.wikipedia.org/wiki/Knowledge_distillation)为一个模型，或者使用一个只在需要时才调用昂贵模型的[级联](../级联/)。
- 决定必须用简单的理由代码向监管机构或顾客解释，而集成带来的收益不足以证明这种解释负担是值得的。
- 成员之间高度相关（同样的数据、同样的特征、同样的算法）；你为几乎相同的预测付出了好几倍的代价。
- 问题受限于数据质量或标签噪声，而不是模型的方差；组合模型并不能修正错误的标签。
- 你是在针对每一个输入选择一个不同的模型；那是路由，就像在[大语言模型路由](../大语言模型路由/)或[级联](../级联/)中那样，而不是集成，在集成中每一个成员都要回答每一个问题。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 通常比任何单一成员都更准确 | 训练和推理的成本成倍增加 |
| 降低方差（装袋法）或偏差（提升法） | 更难解释和审计 |
| 在不同的重新训练之间预测更稳定 | 更多需要版本管理、监控并保持兼容的制品 |
| 成员之间的分歧提供了一个不确定性信号 | 当成员之间相关时，收益会急剧缩小 |
| 让团队可以组合来自不同数据源的模型 | 堆叠增加了又一个可能过拟合的模型 |

核心矛盾在于准确性与简单性之间。集成能够可靠地赢得基准测试和竞赛，这就是为什么它们在表格机器学习中无处不在。然而，每一个成员都是又一个可能发生漂移、出现故障或需要解释的东西。在作出决定之前，问一问在计入延迟预算和运维成本之后，有多少收益能在生产环境中保留下来。常常是一个调优得很好的梯度提升模型（它在内部就是一个集成），再加上至多一个异构的伙伴，就能获得大部分的好处。

## 实现要点

- **有意地制造多样性。** 改变数据（自助抽样、时间窗口）、特征、算法和种子。在验证数据上度量成员误差之间的两两相关性；几乎在一切事情上都意见一致的成员几乎没有增加任何东西。
- **在取平均之前进行校准。** 对每一个成员应用诸如 Platt 缩放或保序回归之类的[校准](https://en.wikipedia.org/wiki/Calibration_(statistics))，或者让一个堆叠器去学习权重。
- **只在折外预测上进行堆叠。** 来自训练集预测的泄漏是堆叠中的经典缺陷。
- **把集成作为一个整体进行版本管理。** 替换一个成员会改变堆叠器权重的含义；重新训练组合器，并用[模型版本控制](../模型版本控制/)发布一个新的集成版本。
- **优雅地降级。** 预先决定当一个成员超时时会发生什么：丢弃它并重新归一化权重，或者让请求失败。
- **单独监控每一个成员。** 针对每一个成员的[持续模型评估](../持续模型评估/)能捕捉到那个已经发生漂移、而集成的平均值看起来仍然正常的成员。
- **当服务成本很重要时，考虑蒸馏**：训练一个单一的学生模型来模仿集成的输出。

## 已知应用

- 随机森林（Breiman，2001 年）以及诸如 XGBoost、LightGBM 和 CatBoost 之类的梯度提升树库，这些是处理表格数据的标准工具。
- scikit-learn 提供了 `BaggingClassifier`、`RandomForestClassifier`、`GradientBoostingClassifier`、`VotingClassifier` 和 `StackingClassifier`。
- Netflix 大奖在 2009 年由一个团队赢得，他们的解决方案融合了大量的模型。
- 图片分类基准经常报告由使用不同种子或架构训练的网络所组成的集成的结果。

## 相关模式

- [级联](../级联/)：同样使用几个模型，但按顺序调用它们并提前停止；集成则对每一个输入都调用所有的成员。
- [分段与投票](../分段与投票/)：在大语言模型工作流中的对应物，并行地运行几次模型调用并对结果进行投票。
- [大语言模型评审](../大语言模型评审/)：使用一个模型来评估另一个模型的输出，而不是组合独立的答案。
- [迁移学习](../迁移学习/)：一个预训练模型的几个经过微调的变体，是集成成员的一个常见来源。
- [持续模型评估](../持续模型评估/)：在生产环境中监控每一个成员以及组合后的输出。
- [模型版本控制](../模型版本控制/)：把成员和组合器作为一个可部署的版本进行跟踪。
- [策略模式](../策略模式/)：组合器是一个策略对象；平均、投票和堆叠是可以互换的。

## 参考文献与延伸阅读

- Valliappa Lakshmanan、Sara Robinson 和 Michael Munn，*Machine Learning Design Patterns*，O'Reilly Media，2020 年。在问题表示模式中描述了集成。<https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Thomas G. Dietterich，“Ensemble Methods in Machine Learning”，载于 *Multiple Classifier Systems*（MCS 2000），Lecture Notes in Computer Science 1857，Springer，2000 年。<https://doi.org/10.1007/3-540-45014-9_1>
- Leo Breiman，“Bagging Predictors”，载于 *Machine Learning* 24，1996 年。<https://doi.org/10.1007/BF00058655>
- Leo Breiman，“Random Forests”，载于 *Machine Learning* 45，2001 年。<https://doi.org/10.1023/A:1010933404324>
- David H. Wolpert，“Stacked Generalization”，载于 *Neural Networks* 5(2)，1992 年。<https://doi.org/10.1016/S0893-6080(05)80023-1>
- Tianqi Chen 和 Carlos Guestrin，“XGBoost: A Scalable Tree Boosting System”，KDD，2016 年。<https://arxiv.org/abs/1603.02754>
- Geoffrey Hinton、Oriol Vinyals 和 Jeff Dean，“Distilling the Knowledge in a Neural Network”，2015 年。<https://arxiv.org/abs/1503.02531>
- scikit-learn 文档，“Ensembles: Gradient boosting, random forests, bagging, voting, stacking”。<https://scikit-learn.org/stable/modules/ensemble.html>
- Wikipedia，“Ensemble learning”。<https://en.wikipedia.org/wiki/Ensemble_learning>
