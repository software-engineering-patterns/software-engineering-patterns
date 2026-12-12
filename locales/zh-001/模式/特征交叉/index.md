---
title: 特征交叉
slug: 特征交叉
category: ai-and-ml
kind: pattern
summary: 把两个或更多的类别特征或分桶特征组合成一个合成特征，使一个简单的模型能够学习它们之间如何相互作用。
aliases:
  - 特征交叉组合
  - 交叉特征
  - 交互特征
  - Feature Crossing
  - Crossed Feature
  - Interaction Feature
tags:
  - machine-learning
  - feature-engineering
  - data-representation
related:
  - 哈希特征
  - 嵌入
  - 转换
  - 特征存储
  - 机器学习流水线
  - 问题重构
---
# 特征交叉

## 概要

特征交叉是通过把两个或更多类别特征（或分桶后的数值特征）的取值连接起来而构建的一个新输入，例如 `hour_of_day x day_of_week`。每一种组合都成为它自己的类别，所以一个只能把每个特征的权重加起来的模型，会为“星期五下午 6 点”得到一个单独的权重，而不必分别根据“星期五”和“下午 6 点”来推断它。这是赋予一个线性模型表达交互作用能力的最古老、也最便宜的方式之一。

## 别名

特征交叉组合（feature crossing）、交叉特征（crossed feature）、交互特征（interaction feature），或者（在统计学中）类别变量之间的交互项。

## 意图

让一个模型显式地学习特征组合的联合效应，使那些只有在两个条件同时成立时才存在的关系变得易于表示、学习得快，并且服务起来成本低廉。

## 问题

你经营着一个杂货配送服务，并预测每一个区域在下一个小时内会收到多少订单，以便调度部门安排骑手。第一个模型是一个带有[独热](https://en.wikipedia.org/wiki/One-hot)输入的[逻辑回归](https://en.wikipedia.org/wiki/Logistic_regression)或线性回归器：一天中的小时、星期几以及取货区域。它训练得很快，能够自我解释，却恰恰在那些重要的地方出错。

模型学到了下午 6 点很繁忙，星期天也很繁忙，所以它预测星期天下午 6 点非常繁忙。实际上，星期天傍晚很清闲，因为人们为周末做了饭，而工作日的下午 6 点才是高峰。一个线性模型的打分是 `w_hour + w_day`：它没有任何一项能够表达“这个小时很繁忙，只有这一天除外”。同样的问题也出现在区域上：大学区在学期中的深夜很繁忙，而在八月则冷冷清清。没有任何单一的针对每个特征的权重能够表达这一点。

你可以求助于一个深度网络或者梯度提升树，它们能够自己发现交互作用。有时这是正确的答案。但它要付出训练时间、可解释性，并且常常需要你所没有的数据。而在基数非常高的稀疏输入上（数百万个用户或产品 ID），线性模型和“宽”模型仍然是标准做法，因为它们的训练和服务都很便宜。

## 背景与制约因素

- **线性模型无法表示交互作用。** 决策边界是输入空间中的一个超平面。诸如异或，或者“只有在两个条件都成立时才繁忙”这样的模式，对它来说是不可见的，除非输入对它们进行了编码。
- **领域知识是廉价的信号。** 运营团队的人员早就知道时间和星期几是相互作用的。直接编码这些知识，就省去了让模型自己去发现它的工夫。
- **基数会相乘。** 把 24 个小时与 7 天交叉，会得到 168 个桶；把 2,000 个区域与 168 个时间桶交叉，会得到 336,000 个。每一个桶都需要足够的样本来学习一个可靠的权重。
- **稀疏的组合会过拟合。** 一个每个桶只有很少样本的交叉会记住噪声。你需要正则化、分桶或哈希来让它保持诚实。
- **服务必须与训练一致。** 交叉必须在两个地方以完全相同的方式计算，包括桶的边界和哈希函数。

## 解决方案

挑选那些你认为它们的交互作用很重要的特征。首先通过分桶把任何连续的特征变成类别（例如，把纬度分成 0.01 度的区间，或者把价格分成十分位数）。然后形成交叉：所有参与特征的取值所组成的字符串或元组，例如 `"hour=18|dow=5"`。把这个交叉当作一个新的类别特征，对它进行独热编码（或者在词汇表很大或是开放式的时候，把它[哈希特征](../哈希特征/)到固定数量的桶中），并把它与原始特征一起馈入模型。

保留原始的、未经交叉的特征很重要。它们为罕见的组合给了模型一个回退：当“区域 1417 在星期二凌晨 3 点”只有三个样本时，针对每个区域和每个小时的权重仍然携带着有用的信息，而 [L1 或 L2 正则化](https://en.wikipedia.org/wiki/Regularization_(mathematics))会让交叉的权重保持很小，除非数据支持它。

参与者：

- **源特征**：原始的类别或数值输入。
- **分桶器**：用固定的边界把连续的值映射到离散的区间。
- **交叉器**：根据两个或更多的离散值构建组合键。
- **编码器**：通过一个词汇表或一个哈希，把键映射到一个向量索引。
- **模型**：通常是线性的，或者是一个宽深模型中“宽”的那一半，它使用交叉后的索引，并为每个桶学习一个权重。

## 结构

```mermaid
flowchart LR
  H[hour_of_day] --> X1[cross: hour x day]
  D[day_of_week] --> X1
  Z[zone_id] --> X2[cross: zone x time bucket]
  T[timestamp] --> B[bucketize into 4-hour bands] --> X2
  X1 --> E[hash into N buckets]
  X2 --> E
  H --> M[linear model]
  D --> M
  Z --> M
  E --> M
  M --> P[predicted orders]
```

原始特征直接流入模型，同时也经过交叉器。连续的输入在交叉之前先进行分桶。每一个交叉后的键都被编码，在这里是通过哈希到一个固定大小的索引空间中，而模型为每一个索引学习一个权重。在预测时，同样的代码会计算出同样的键。

## 示例

下面的代码为配送需求模型构建了一个小型的、不依赖框架的特征编码器。它为一个线性模型产生稀疏索引，并包含一个小时与工作日的交叉，以及一个区域与一个四小时时段的交叉。

```typescript
type OrderContext = {
  zoneId: string;
  placedAt: Date;
  temperatureC: number;
};

type SparseVector = Map<number, number>;

// FNV-1a 32-bit: stable across runtimes, so training and serving agree.
function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function bucketize(value: number, boundaries: readonly number[]): number {
  const index = boundaries.findIndex((b) => value < b);
  return index === -1 ? boundaries.length : index;
}

type FeatureSpec = {
  name: string;
  extract: (ctx: OrderContext) => string;
};

type CrossSpec = {
  name: string;
  parts: readonly FeatureSpec[];
};

class FeatureEncoder {
  constructor(
    private readonly features: readonly FeatureSpec[],
    private readonly crosses: readonly CrossSpec[],
    private readonly bucketCount: number,
  ) {}

  encode(ctx: OrderContext): SparseVector {
    const vector: SparseVector = new Map();
    const add = (key: string) => {
      const index = fnv1a(key) % this.bucketCount;
      vector.set(index, (vector.get(index) ?? 0) + 1);
    };

    for (const f of this.features) add(`${f.name}=${f.extract(ctx)}`);

    for (const cross of this.crosses) {
      const values = cross.parts.map((p) => `${p.name}=${p.extract(ctx)}`);
      add(`${cross.name}:${values.join('|')}`);
    }
    return vector;
  }
}

// Base features, all discrete.
const hour: FeatureSpec = { name: 'hour', extract: (c) => String(c.placedAt.getUTCHours()) };
const weekday: FeatureSpec = { name: 'dow', extract: (c) => String(c.placedAt.getUTCDay()) };
const zone: FeatureSpec = { name: 'zone', extract: (c) => c.zoneId };
const band: FeatureSpec = {
  name: 'band',
  extract: (c) => String(Math.floor(c.placedAt.getUTCHours() / 4)),
};
const temperature: FeatureSpec = {
  name: 'temp',
  extract: (c) => String(bucketize(c.temperatureC, [0, 10, 20, 30])),
};

const encoder = new FeatureEncoder(
  [hour, weekday, zone, temperature],
  [
    { name: 'hour_x_dow', parts: [hour, weekday] },
    { name: 'zone_x_band', parts: [zone, band] },
  ],
  1 << 18,
);

class LinearDemandModel {
  constructor(
    private readonly weights: Float32Array,
    private readonly bias: number,
  ) {}

  predictOrders(x: SparseVector): number {
    let logRate = this.bias;
    for (const [index, value] of x) logRate += this.weights[index] * value;
    return Math.exp(logRate); // Poisson-style regression on order counts
  }
}

// Usage: weights come from offline training that used the same encoder.
const weights = new Float32Array(1 << 18);
const model = new LinearDemandModel(weights, Math.log(12));

const friday6pm: OrderContext = {
  zoneId: 'zone-0417',
  placedAt: new Date('2026-03-13T18:05:00Z'),
  temperatureC: 14,
};
const features = encoder.encode(friday6pm);
console.log(features.size, 'active buckets');
console.log(model.predictOrders(features).toFixed(1), 'orders expected');
```

有几个细节值得指出。哈希是一个固定的、有文档记录的函数，而不是来自某个可能会变化的库的 `String.prototype.hashCode`。编码器是一个由训练作业和服务路径共享的单一对象，这正是[转换](../转换/)模式在发挥作用。基础特征与交叉特征一起留在向量中，所以一个罕见的组合仍然能根据它的组成部分得到一个合理的预测。

## 何时使用

- 你使用一个线性模型、一个广义线性模型，或者一个宽深模型中“宽”的部分，并且你知道有一些特定的交互作用很重要。
- 领域专家能够说出那些共同起作用的特征对：时间与星期几、出发地与目的地、设备与国家、产品类别与价格区间。
- 你需要快速的、可以解释的预测，而每一种组合一个权重，是一位分析师可以阅读和审计的东西。
- 你有足够的数据，使大多数交叉后的桶都能看到数量可观的样本。
- 你希望帮助一个深度模型更快地收敛到一个已知的交互作用上，否则它需要许多样本才能发现它。

## 何时不使用

- 你已经在使用能够自己学习交互作用的梯度提升树或深度网络，并且没有证据表明一个手工交叉会有所帮助；在添加之前先进行度量。
- 交叉后的空间很大，而数据很少，所以大多数桶只会有少数几个样本。考虑使用[嵌入](../嵌入/)或者能够在组合之间共享统计力量的分解方法。
- 特征是连续的，而它们之间的交互作用是平滑的（例如，距离乘以速度）。一个乘积项、一条样条或者一个非线性模型比粗糙的桶更合适。
- 你无法保证训练时和服务时的编码完全相同；一个不匹配的交叉会悄悄地降低每一次预测的质量。
- 你“以防万一”地交叉三个或更多的高基数特征。组合爆炸换来的是记忆，而不是泛化。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 赋予简单模型表达交互作用的能力 | 基数会相乘，所以每个桶的数据量会迅速减少 |
| 训练和服务都很快；适用于稀疏线性求解器 | 没有正则化时，稀疏的桶会过拟合 |
| 可以解释：每种组合一个权重 | 需要领域知识来挑选有用的特征对 |
| 编码了已知的结构，所以模型学习它所需的数据更少 | 哈希会增加碰撞；词汇表需要维护 |
| 即使对于深度模型也能加快收敛 | 又一个必须在训练与服务之间完全一致的转换 |

核心矛盾在于记忆与泛化之间。一个交叉让模型记住每一种组合会发生什么，当这些组合的样本充足并且确实表现不同时，这正是你想要的。你交叉得越多，每一个桶对其相邻桶的泛化就越少。嵌入和深度网络处于另一端：它们在相似的组合之间进行泛化，却可能会模糊那些尖锐的、特定的例外。Google 的宽深架构之所以存在，正是因为这两端相辅相成，而许多生产系统仍然会把少数几个精心挑选的交叉特征馈入一个原本是深度的模型之中。

## 实现要点

- **先分桶。** 永远不要交叉原始的连续值。根据训练数据选择边界（分位数的效果很好），并把它们与模型制品一起固定下来。
- **保留基础特征。** 它们是罕见组合的一种回退。
- **进行正则化。** L1 会把无用的交叉权重压到零；L2 会收缩有噪声的权重。在一个验证集上调整强度，而不是在训练损失上。
- **哈希还是词汇表。** 一个封闭的词汇表（168 个小时-星期组合）可以直接进行独热编码。开放的或巨大的交叉（用户乘以条目）应当进行哈希；关于大小的确定和碰撞方面的取舍，参见[哈希特征](../哈希特征/)。
- **有意识地进行交叉。** 从业务部门已经在谈论的特征对开始。根据每一个新交叉对一个预留指标的影响来验证它，并移除那些不值得保留的交叉。
- **当心数据泄漏。** 一个包含只有在标签之后才能知道的特征（例如“已退款”）的交叉，在离线时会看起来非常出色，在生产环境中却会失败。
- **直接测试编码器。** 固定一个输入并断言确切索引的黄金测试，能够捕捉到对分隔符、桶边界或哈希函数的意外修改。
- **变体。** 多项式特征扩展会自动生成所有成对的乘积。分解机学习每一种成对交互作用的低秩表示。深度交叉网络（Deep and Cross Networks）在一个神经网络内部学习有界阶数的交叉。

## 已知应用

- TensorFlow 提供了用于在预处理中进行哈希交叉的 `tf.keras.layers.HashedCrossing`，而较早的特征列 API 提供了 `crossed_column`。
- Google 用于 Google Play 的 Wide & Deep 推荐系统在它的宽组件中使用了交叉特征（Cheng 等，2016 年）。
- BigQuery ML 提供了一个 `ML.FEATURE_CROSS` 函数，用于模型的 `TRANSFORM` 子句中。
- scikit-learn 的 `PolynomialFeatures` 在 `interaction_only=True` 时会产生乘积形式的交互作用，这是交叉在数值上的对应物。
- Vowpal Wabbit 通过命令行标志支持二次和三次的命名空间交互作用，这是在线广告模型中一种由来已久的方法。

## 相关模式

- [哈希特征](../哈希特征/)：把一个大型交叉保持在固定大小的常用方式。
- [嵌入](../嵌入/)：当组合太稀疏、无法单独学习时的替代方案；嵌入在相似的取值之间共享力量。
- [转换](../转换/)：确保交叉在训练和服务期间以完全相同的方式计算。
- [特征存储](../特征存储/)：一个在模型之间定义、计算并共享交叉特征的地方。
- [机器学习流水线](../机器学习流水线/)：计算交叉特征并对其进行版本管理的流水线步骤。
- [问题重构](../问题重构/)：另一种改变问题表示方式、使一个更简单的模型能够解决它的方法。

## 参考文献与延伸阅读

- Valliappa Lakshmanan、Sara Robinson 和 Michael Munn，*Machine Learning Design Patterns*，O'Reilly Media，2020 年。在数据表示模式中描述了特征交叉。<https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Google，“Feature crosses”，Machine Learning Crash Course。<https://developers.google.com/machine-learning/crash-course/categorical-data/feature-crosses>
- Heng-Tze Cheng 等，“Wide & Deep Learning for Recommender Systems”，载于 Proceedings of the 1st Workshop on Deep Learning for Recommender Systems，2016 年。<https://arxiv.org/abs/1606.07792>
- Ruoxi Wang、Bin Fu、Gang Fu 和 Mingliang Wang，“Deep & Cross Network for Ad Click Predictions”，2017 年。<https://arxiv.org/abs/1708.05123>
- Steffen Rendle，“Factorization Machines”，IEEE International Conference on Data Mining，2010 年。
- Kilian Weinberger、Anirban Dasgupta、John Langford、Alex Smola 和 Josh Attenberg，“Feature Hashing for Large Scale Multitask Learning”，International Conference on Machine Learning，2009 年。<https://arxiv.org/abs/0902.2206>
- Wikipedia，“Feature engineering”。<https://en.wikipedia.org/wiki/Feature_engineering>
- scikit-learn 文档，“Preprocessing data: generating polynomial features”。<https://scikit-learn.org/stable/modules/preprocessing.html#polynomial-features>
