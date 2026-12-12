---
title: 哈希特征
slug: 哈希特征
category: ai-and-ml
kind: pattern
summary: 用一个确定性的哈希把一个类别值映射到固定数量的桶之一，使一个模型能够接受它在训练中从未见过的取值，同时让它的输入大小保持有界。
aliases:
  - 特征哈希
  - 哈希技巧
  - Feature Hashing
  - Hashing Trick
tags:
  - machine-learning
  - feature-engineering
  - categorical-data
  - hashing
related:
  - 嵌入
  - 特征交叉
  - 转换
  - 特征存储
  - 无状态服务函数
  - 模型版本控制
---
# 哈希特征

## 概要

哈希特征用一个[哈希函数](https://en.wikipedia.org/wiki/Hash_function)取代了词汇表查找：原始的类别值被哈希，然后对 N 取模的哈希值从 N 个桶中选出一个。无论存在多少个不同的取值，模型的输入大小都固定为 N，在训练期间没见过的取值仍然会落入一个有效的桶中，而你永远不必构建或发布一个词汇表。代价是，不相关的取值偶尔会共享同一个桶。

## 别名

特征哈希（Feature Hashing）、哈希技巧（Hashing Trick）。“哈希特征”（Hashed Feature）这个名称来自 Lakshmanan、Robinson 和 Munn 的 *Machine Learning Design Patterns*。

## 意图

用一种有界的、确定性的编码来表示高基数的或开放式的[类别变量](https://en.wikipedia.org/wiki/Categorical_variable)，这种编码不需要词汇表，能够优雅地处理新的取值，并接受一定程度的受控碰撞。

## 问题

你正在为一个外卖平台构建一个预测送达时间的模型。最具预测力的输入之一是餐馆：有些厨房一贯很快，另一些则一贯很慢。如今大约有 180,000 家餐馆，并且每周有 300 到 500 家新餐馆加入。

标准的方法是使用一个词汇表：列出训练数据中的每一个餐馆 ID，给每一个分配一个索引，并对它进行[独热](https://en.wikipedia.org/wiki/One-hot)编码。这会遇到三个问题。

词汇表在服务时是不完整的。一个用星期一的快照训练出来的模型，会在星期二看到星期一还不存在的餐馆。一个词汇表除了一个单一的“未知”位置之外，没有地方安放它们，而这会把所有新餐馆都混为一谈。

词汇表很大，并且不断变化。每一次重新训练都会产生一个新的、有 180,000 个条目的映射，它必须与模型一起发布，并与服务代码保持同步。如果服务一侧在本周的模型上使用了上周的词汇表，索引 4,182 就意味着另一家餐馆，而且不会有任何东西大声地报错。

模型的输入是巨大的。一个 180,000 位宽的独热输入意味着每一个第一层单元有 180,000 个权重，其中大部分只在少数几个订单上得到训练。而这正是[冷启动](https://en.wikipedia.org/wiki/Cold_start_(recommender_systems))问题的一个缩影：新餐馆根本没有任何历史。

## 背景与制约因素

- **基数很高并且是开放的。** 新的取值不断地到来，而你无法在训练时把它们全部列举出来。
- **训练和服务必须一致。** 任何编码都必须在训练流水线和服务代码中产生相同的结果，而两者可能使用不同的语言。
- **模型大小很重要。** 输入宽度决定了参数数量、内存以及每个参数所需要的数据量。
- **碰撞会丢失信息。** 桶越少，共享同一个桶的不相关取值就越多，这会模糊它们的信号。
- **热门的取值占据主导。** 当一个繁忙的取值与一个罕见的取值共享一个桶时，这个桶学到的是那个繁忙取值的行为。

## 解决方案

选择一个桶数 N。在训练时和服务时，计算原始值的一个确定性哈希（最好是一个在不同平台和版本之间都保持稳定的指纹函数，而不是一个语言运行时的默认哈希），对 N 取模，并把结果用作类别索引。把这个索引作为一个独热向量、一个稀疏输入或者一次嵌入查找馈入模型。

参与者有：

- **原始类别值**：餐馆 ID、邮政编码、用户代理或者单词。
- **哈希函数**：一个快速的、确定性的、分布良好的非加密哈希，例如 FarmHash 指纹、MurmurHash 或 [Fowler-Noll-Vo](https://en.wikipedia.org/wiki/Fowler%E2%80%93Noll%E2%80%93Vo_hash_function)（FNV）。可以选择用一个盐值作为种子。
- **桶数 N**：一个超参数，根据不同取值的数量以及你能够容忍的碰撞率来设定。
- **桶索引**：模型所使用的编码后的特征。
- **可选的符号哈希**：对于词袋风格的特征，用第二个哈希来选择 +1 或 -1，使碰撞在期望上相互抵消，就像 Weinberger 及其同事的表述中那样。

哈希很容易与两个近邻相混淆。与[嵌入](../嵌入/)不同，这种映射是固定的、任意的：共享一个桶的餐馆之间没有任何共同之处。两者可以很好地组合起来：先哈希到 N 个桶中，然后为每一个桶学习一个嵌入。而与[特征交叉](../特征交叉/)不同，哈希并不会创造新的信息；它只是压缩已有的取值。对两个类别特征进行的特征交叉之所以常常要被哈希，正是因为它的基数是这两者基数的乘积。

## 结构

```mermaid
flowchart LR
    A["restaurant_id = 'r-77120'"] --> B["fingerprint hash (FNV-1a, salted)"]
    B --> C["hash mod N (N = 50,000)"]
    C --> D[bucket 31,904]
    D --> E[One-hot, sparse input, or embedding lookup]
    E --> F[Model]
    G["new restaurant 'r-190455' (unseen)"] --> B
```

每一个取值，无论见过还是没见过，都走同一条路径：哈希，对 N 取模，使用这个桶。训练和服务运行的是完全相同的函数，所以没有需要保持同步的词汇表文件。一家新餐馆会落入某一个桶中，这至少给了它与它共享这个桶的那些餐馆的平均行为，而之后的重新训练会把它自己的订单纳入进来。

## 示例

这个哈希器在 UTF-8 字节上使用 32 位的 FNV-1a。FNV-1a 足够简单，可以在 Python 训练流水线和 TypeScript 服务代码中以完全相同的方式重新实现，而这正是这里最重要的属性。盐值让你可以在不修改代码的情况下，为一个新的模型版本改变桶的分配。

```typescript
const utf8 = new TextEncoder();

/** 32-bit FNV-1a over UTF-8 bytes. Deterministic across runtimes and releases. */
export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (const byte of utf8.encode(input)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export interface HashedFeatureSpec {
  name: string;
  numBuckets: number;
  salt: string; // bump with the model version to reshuffle collisions
}

export class HashedFeature {
  constructor(readonly spec: HashedFeatureSpec) {
    if (!Number.isInteger(spec.numBuckets) || spec.numBuckets < 2) {
      throw new Error(`${spec.name}: numBuckets must be an integer >= 2`);
    }
  }

  bucket(value: string): number {
    const canonical = value.trim().toLowerCase();
    return fnv1a32(`${this.spec.salt}:${canonical}`) % this.spec.numBuckets;
  }

  /** Sparse bag of hashed tokens with a sign hash, so collisions cancel in expectation. */
  bag(tokens: readonly string[]): Map<number, number> {
    const out = new Map<number, number>();
    for (const token of tokens) {
      const index = this.bucket(token);
      const sign = fnv1a32(`sign:${this.spec.salt}:${token}`) & 1 ? 1 : -1;
      out.set(index, (out.get(index) ?? 0) + sign);
    }
    return out;
  }
}

/** Probability that a given value shares its bucket with at least one other of n values. */
export function collisionProbability(distinctValues: number, numBuckets: number): number {
  return 1 - Math.pow(1 - 1 / numBuckets, distinctValues - 1);
}
```

这里，这些特征被用在一个送达时间服务函数中。同样的规格从一份共享的配置中导出到训练流水线，而模型版本记录了它是用哪些规格训练出来的。

```typescript
interface DeliveryRequest {
  restaurantId: string;
  dropoffPostalCode: string;
  orderItems: string[];
  distanceKm: number;
}

interface ModelInput {
  restaurantBucket: number;
  postalBucket: number;
  itemTokens: Map<number, number>;
  distanceKm: number;
}

declare const deliveryModel: { version: string; predictMinutes(input: ModelInput): Promise<number> };

export const FEATURE_SPECS = {
  restaurant: { name: "restaurant_id", numBuckets: 50_000, salt: "delivery-v12" },
  postal: { name: "dropoff_postal_code", numBuckets: 5_000, salt: "delivery-v12" },
  items: { name: "order_item_tokens", numBuckets: 2 ** 16, salt: "delivery-v12" },
} as const satisfies Record<string, HashedFeatureSpec>;

const restaurant = new HashedFeature(FEATURE_SPECS.restaurant);
const postal = new HashedFeature(FEATURE_SPECS.postal);
const items = new HashedFeature(FEATURE_SPECS.items);

export async function predictDeliveryMinutes(req: DeliveryRequest): Promise<number> {
  return deliveryModel.predictMinutes({
    restaurantBucket: restaurant.bucket(req.restaurantId),
    postalBucket: postal.bucket(req.dropoffPostalCode),
    itemTokens: items.bag(req.orderItems.flatMap((item) => item.toLowerCase().split(/\s+/))),
    distanceKm: req.distanceKm,
  });
}

// Sizing check during design: 180,000 restaurants into 50,000 buckets.
console.log(collisionProbability(180_000, 50_000).toFixed(3)); // about 0.973
```

最后一行是一项很有用的、令人清醒的检查。在有 180,000 家餐馆和 50,000 个桶的情况下，几乎每一家餐馆都与其他餐馆共享它的桶，平均每个桶大约有 3.6 家餐馆。这仍然可以运作得很好，因为模型还能看到距离、邮政编码和菜品，也因为繁忙的餐馆会在它们的桶中占据主导。但这是一种有意为之的取舍，这些数字应当出现在设计评审中。如果针对每家餐馆的精度更重要，就提高 N，或者添加一个聚合特征（例如来自一个[特征存储](../特征存储/)的、这家餐馆的历史备餐时间中位数），它携带着哈希无法携带的、针对每个取值的信息。

## 何时使用

- 高基数的类别特征，对于它们，一个词汇表会很大并且维护成本很高（ID、邮政编码、URL、设备型号）。
- 开放的词汇表，在训练与服务之间会出现新的取值，而你希望它们得到一个真正的桶，而不是一个共享的“未知”位置。
- 组合基数呈爆炸式增长的特征交叉，例如出发机场乘以目的地机场。
- 线性模型中的文本特征，使用哈希技巧处理词袋或 n-gram 输入，而无需一个词典。
- 随每一个模型一起发布并同步一个词汇表文件会带来运维风险的情况。

## 何时不使用

- 低基数的特征（支付方式、星期几）。一个词汇表是精确的、小的、可以解释的。
- 当你需要针对每一个类别取值解释或审计预测时，因为一个桶混合了不相关的取值。
- 当个别罕见的取值非常重要、而碰撞会把它们隐藏起来时，例如与某一家特定商户相关的欺诈信号。使用一个带有嵌入的词汇表，或者添加针对每个实体的聚合特征。
- 当类别之间存在着你希望模型加以利用的有意义的相似性时。使用[嵌入](../嵌入/)，也许可以建立在哈希桶之上。
- 当取值的分布高度偏斜、而你的桶又太少时：少数几个重量级的取值会淹没它们所落入的桶。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无论基数如何，输入大小都是有界的 | 碰撞会合并不相关的取值，并丢失信息 |
| 没见过的取值在服务时会映射到一个真正的桶 | 桶是不可解释的；你无法反转一个哈希 |
| 没有需要构建、发布或保持同步的词汇表 | 热门的取值在它们的桶中占据主导，并让罕见的取值产生偏差 |
| 训练和服务中使用同一个函数，易于移植 | 桶的数量是又一个需要调优的超参数 |
| 很自然地适用于特征交叉和文本 | 更改哈希、盐值或 N 会让训练好的模型失效 |

核心矛盾在于紧凑性与保真度之间。更少的桶会缩小模型，并帮助罕见的取值从它们的桶友那里借力，但它们也会混合那些本应保持分离的信号。更多的桶保留了细节，却又带回了你一开始就面临的稀疏性和大小问题。把 N 当作一个超参数，在几个取值上度量模型质量，并计算预期的碰撞率，使这个选择变得明确。Lakshmanan 及其同事指出，当哈希与携带着针对每个取值的信息的特征（例如聚合）结合在一起时效果最好，而不是作为一个重要实体的唯一表示。

## 实现要点

- **使用一个稳定的指纹哈希。** 语言的默认哈希（例如 Python 内置的针对字符串的 `hash`，它在每个进程中都是随机化的）在不同的运行之间会给出不同的结果。使用一个有文档记录的算法，并在每一种语言中用固定的向量对它进行测试。
- **在哈希之前进行规范化。** 去除首尾空白和转换为小写必须在训练和服务中以完全相同的方式进行，否则“R-77120”和“r-77120”会落入不同的桶中。
- **对规格进行版本管理。** 通过[模型版本控制](../模型版本控制/)，把 numBuckets、盐值和哈希算法与模型一起存储。不匹配会产生错误的预测，而不是错误报告。
- **在可以的时候把它保留在模型图中。** 诸如 TensorFlow 之类的框架提供了在导出的模型内部运行的哈希预处理层，这就是[转换](../转换/)模式，它消除了跨语言的风险。
- **加密哈希是不必要的。** 你需要的是速度和良好的分布，而不是抵御攻击的能力。如果用户可以自由地选择取值，并能从碰撞中获益，那就加盐并定期轮换。
- **添加聚合特征。** 针对每一个原始取值的历史计数或比率，能够恢复被碰撞抹去的、针对每个实体的信号。
- **注意取模偏差。** 使用 32 位哈希并且桶数远低于 2^32 时，取模偏差可以忽略不计；对于非常大的 N，使用一个 64 位的哈希。
- **显式地测试碰撞。** 在真实数据上记录元素最多的桶，并检查没有任何一个桶混合了标签差异很大的取值。

## 已知应用

- Vowpal Wabbit 让哈希技巧在针对文本和稀疏特征的大规模在线学习中流行起来。
- scikit-learn 提供了用于哈希稀疏特征的 `FeatureHasher` 和 `HashingVectorizer`。
- TensorFlow 提供了 `tf.keras.layers.Hashing` 预处理层，而 Lakshmanan 及其同事用 BigQuery 中的一个 farm fingerprint 哈希展示了这个模式。
- Apache Spark MLlib 提供了 `HashingTF` 和 `FeatureHasher` 转换器。

## 相关模式

- [嵌入](../嵌入/)：学习取值之间的相似性；常常应用于哈希桶之上，把有界的大小与学习到的结构结合起来。
- [特征交叉](../特征交叉/)：创建通常会被哈希的高基数组合。
- [转换](../转换/)：把哈希放在模型内部，使训练和服务不会产生分歧。
- [特征存储](../特征存储/)：提供针对每个实体的聚合，以弥补碰撞。
- [无状态服务函数](../无状态服务函数/)：当哈希不在模型图中时，它在预测时运行的地方。
- [模型版本控制](../模型版本控制/)：把桶数、盐值和哈希算法与一个特定的模型联系在一起。

## 参考文献与延伸阅读

- Valliappa Lakshmanan、Sara Robinson 和 Michael Munn，*Machine Learning Design Patterns*，O'Reilly Media，2020 年，第 2 章“Data Representation Design Patterns”。<https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Kilian Weinberger、Anirban Dasgupta、John Langford、Alex Smola 和 Josh Attenberg，“Feature Hashing for Large Scale Multitask Learning”，载于 Proceedings of the 26th International Conference on Machine Learning (ICML)，2009 年。<https://arxiv.org/abs/0902.2206>
- Qinfeng Shi、James Petterson、Gideon Dror、John Langford、Alex Smola 和 S. V. N. Vishwanathan，“Hash Kernels for Structured Data”，载于 Journal of Machine Learning Research，2009 年。
- scikit-learn 文档，“FeatureHasher”。<https://scikit-learn.org/stable/modules/generated/sklearn.feature_extraction.FeatureHasher.html>
- TensorFlow 文档，“tf.keras.layers.Hashing”。<https://www.tensorflow.org/api_docs/python/tf/keras/layers/Hashing>
- Wikipedia，“Feature hashing”。<https://en.wikipedia.org/wiki/Feature_hashing>
- Wikipedia，“Fowler-Noll-Vo hash function”。<https://en.wikipedia.org/wiki/Fowler%E2%80%93Noll%E2%80%93Vo_hash_function>
