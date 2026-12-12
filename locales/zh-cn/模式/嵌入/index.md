---
title: 嵌入
slug: 嵌入
category: ai-and-ml
kind: pattern
summary: 把诸如单词、产品或用户之类的高基数或非结构化输入表示为稠密的低维向量，这些向量经过学习，使相似的条目彼此靠近。
aliases:
  - 嵌入向量
  - 稠密表示
  - 向量嵌入
  - Embedding
  - Dense Representation
  - Vector Embeddings
tags:
  - machine-learning
  - feature-engineering
  - representation-learning
  - vector-search
related:
  - 哈希特征
  - 特征交叉
  - 迁移学习
  - 特征存储
  - 转换
  - 语义缓存
  - 检索增强生成
  - 智能体记忆
---
# 嵌入

## 概要

一个嵌入把一个有许多可能取值的输入（一个单词、一个产品 ID、一位用户、一张图片、一个句子）映射为一个由实数组成的短向量。这个映射是学习出来的，所以对于任务而言行为相似的输入，最终会在向量空间中彼此靠近。模型得到的是一个紧凑的、信息丰富的输入，而不是一个巨大的稀疏输入，而应用程序则得到了一种方式，可以度量那些没有自然数值形式的事物之间的相似度。

## 别名

嵌入向量（Embedding）、稠密表示（Dense Representation）、向量嵌入（Vector Embeddings）。在自然语言处理中，经典的例子是[词嵌入](https://en.wikipedia.org/wiki/Word_embedding)。

## 意图

把类别型的、文本型的或其他非结构化的数据转化为稠密的数值特征，并保留对于一项任务而言重要的关系，使模型能够在相似的输入之间进行泛化，并使相似度可以被直接计算出来。

## 问题

你正在为一家拥有 60,000 种产品的网上杂货店构建一个需求预测模型。产品 ID 显然是一个关键的输入。把一个类别值馈入模型的教科书式方法是[独热编码](https://en.wikipedia.org/wiki/One-hot)：一个有 60,000 个位置、除了一个之外全部为零的向量。这有三个问题。

第一，它巨大而稀疏，所以模型的第一层对于每一个单元都需要 60,000 个权重，而其中大部分只在极少的样本上得到训练。第二，它对关系一无所知。燕麦奶与杏仁奶之间的差异，就像燕麦奶与木炭块之间的差异一样大：每一对独热向量之间的距离都相等。模型在看到燕麦奶时，无法借用它在杏仁奶上学到的东西。第三，一个昨天才上市的新产品根本没有任何位置。

产品团队还想要一个“顾客也考虑过”的小组件，以及一个能理解“无乳制品的奶”应当匹配燕麦奶的搜索框。精确的字符串匹配也无法做到这一点。这两个问题需要的是同一样东西：一种让意义成为几何的表示方式。

## 背景与制约因素

- **基数很高。** ID、单词和邮政编码可以有数千到数百万个取值。
- **每个取值的数据量很不均匀。** 少数取值很常见；大多数则很罕见，而罕见的取值需要从相似的取值那里借力。
- **相似度是有用的信号。** 下游任务（推荐、搜索、聚类、去重）需要一种能够反映意义的距离。
- **维度是有代价的。** 更宽的向量能捕捉更多的细微差别，但需要更多的内存、计算和训练数据。
- **学习出来的表示是不透明的。** 单个维度很少有一个人能够说出名字的含义，这让调试和解释变得复杂。
- **向量与产生它们的模型绑定在一起。** 重新训练或者更换嵌入模型会产生一个新的、不兼容的空间。

## 解决方案

用对一个嵌入表的查找取代稀疏的输入：这个嵌入表是一个矩阵，词汇表中的每一个条目对应一行 D 个数字（通常是 8 到 1,024 个）。在训练期间，表中的值与模型的其余部分一起被学习，所以各行会不断移动，直到对预测产生相似影响的条目彼此靠近为止。从业者们的一条有用的经验法则是，从类别数的四次方根左右的维度开始，然后从那里进行调优。

嵌入大致有两种类型：

- **任务训练的嵌入**是作为你自己模型的第一层学习出来的，例如需求预测器中的一个产品嵌入。它们捕捉的是对于那项任务有用的任何东西。
- **预训练的嵌入**来自一个在大型通用语料库上训练的模型，例如用于单词的 word2vec，或者用于文本的一个句子嵌入模型。你把它们作为特征复用，或者用于相似度搜索，这是[迁移学习](../迁移学习/)的一种形式。

参与者有：

- **词汇表**：把原始取值映射到行索引，并为词汇表之外（OOV）的取值保留一行。
- **嵌入表**：学习出来的矩阵，与模型一起存储，并与它一起进行版本管理。
- **编码器**：对于诸如文本或图片之类的非结构化输入，一个直接产生向量、而不是查找某一行的网络。
- **使用者**：下游的模型层，或者使用诸如[余弦相似度](https://en.wikipedia.org/wiki/Cosine_similarity)之类的度量、在已存储的向量上进行的相似度搜索。
- **向量存储**：对于搜索场景，一个支持在大量向量上进行[最近邻搜索](https://en.wikipedia.org/wiki/Nearest_neighbor_search)的索引。

与[哈希特征](../哈希特征/)的关键区别在于，一个哈希桶是固定的、任意的，所以发生碰撞的取值是偶然共享一个桶的，而一个嵌入是学习出来的，所以取值之所以共享结构，是因为它们的行为相似。两者可以很好地结合起来：先进行哈希以限制词汇表的大小，然后对这些桶进行嵌入。

## 结构

```mermaid
flowchart LR
    A["Raw value: 'oat-milk-1l'"] --> B[Vocabulary lookup]
    B -- index 4182 --> C[Embedding table<br/>60,001 x 32]
    B -- unknown --> O[OOV row 0]
    O --> C
    C --> D["Dense vector [0.12, -0.53, ...]"]
    D --> E[Downstream model layers]
    D --> F[Vector store for similarity search]
```

一个原始的类别值经过词汇表得到一个行索引，未知的取值会进入一个共享的 OOV 行，而这一行就变成了一个稠密向量。在训练和服务期间，这个向量馈入模型的其余部分。同样的向量在训练之后被导出，可以填充一个用于相似度查询的向量存储。对于文本和图片，词汇表和嵌入表被一个编码器模型所取代，但输出的是同一种向量。

## 示例

第一部分展示了在服务时对一个从训练中导出的、任务训练的产品嵌入的使用：一个词汇表、一个嵌入表、一个 OOV 行，以及针对一个多值特征（购物车中的产品）的平均池化。

```typescript
export interface ExportedEmbedding {
  modelVersion: string;
  dimension: number;
  vocabulary: string[];   // index i + 1 maps to vocabulary[i]; row 0 is OOV
  weights: number[][];    // (vocabulary.length + 1) x dimension
}

export class EmbeddingTable {
  private readonly index = new Map<string, number>();
  private readonly rows: Float32Array[];

  constructor(private readonly exported: ExportedEmbedding) {
    if (exported.weights.length !== exported.vocabulary.length + 1) {
      throw new Error("weights must have one row per vocabulary entry plus an OOV row");
    }
    exported.vocabulary.forEach((value, i) => this.index.set(value, i + 1));
    this.rows = exported.weights.map((row) => Float32Array.from(row));
  }

  get version(): string {
    return this.exported.modelVersion;
  }

  lookup(value: string): Float32Array {
    return this.rows[this.index.get(value) ?? 0];
  }

  meanOf(values: readonly string[]): Float32Array {
    const out = new Float32Array(this.exported.dimension);
    if (values.length === 0) return out;
    for (const v of values) {
      const row = this.lookup(v);
      for (let d = 0; d < out.length; d++) out[d] += row[d] / values.length;
    }
    return out;
  }
}
```

第二部分使用预训练的文本嵌入来实现“相似产品”和语义搜索。每一个被存储的向量都记录了是哪一个模型产生了它，因为来自不同模型的向量位于不同的空间之中，绝对不能相互比较。

```typescript
export interface SentenceEncoder {
  readonly modelId: string;
  encode(texts: string[]): Promise<Float32Array[]>;
}

function normalize(v: Float32Array): Float32Array {
  const norm = Math.hypot(...v);
  return norm === 0 ? v : v.map((x) => x / norm);
}

function dot(a: Float32Array, b: Float32Array): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

interface Product { sku: string; name: string; description: string }

export class ProductVectorIndex {
  private readonly vectors = new Map<string, Float32Array>();

  constructor(private readonly encoder: SentenceEncoder) {}

  async indexProducts(products: Product[], batchSize = 64): Promise<void> {
    for (let i = 0; i < products.length; i += batchSize) {
      const batch = products.slice(i, i + batchSize);
      const encoded = await this.encoder.encode(batch.map((p) => `${p.name}. ${p.description}`));
      batch.forEach((p, j) => this.vectors.set(p.sku, normalize(encoded[j])));
    }
  }

  async search(query: string, k = 10, excludeSku?: string): Promise<{ sku: string; score: number }[]> {
    const [q] = await this.encoder.encode([query]);
    return this.rank(normalize(q), k, excludeSku);
  }

  similarTo(sku: string, k = 10): { sku: string; score: number }[] {
    const v = this.vectors.get(sku);
    return v ? this.rank(v, k, sku) : [];
  }

  private rank(q: Float32Array, k: number, excludeSku?: string) {
    return [...this.vectors]
      .filter(([sku]) => sku !== excludeSku)
      .map(([sku, v]) => ({ sku, score: dot(q, v) })) // cosine, since both are unit length
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
  }
}
```

使用方式把两者联系在一起：购物车嵌入成为预测器的一个特征，而文本索引为搜索提供支持。

```typescript
declare function loadExport(path: string): Promise<ExportedEmbedding>;
declare const sentenceEncoder: SentenceEncoder;
declare const catalog: Product[];

const productEmbeddings = new EmbeddingTable(await loadExport("models/demand-v7/product_embedding.json"));
const cartFeature = productEmbeddings.meanOf(["oat-milk-1l", "granola-500g", "new-sku-launched-today"]);
console.log(productEmbeddings.version, cartFeature.length); // new SKU silently used the OOV row

const productIndex = new ProductVectorIndex(sentenceEncoder);
await productIndex.indexProducts(catalog);
const hits = await productIndex.search("dairy-free milk for coffee", 5);
console.log(hits.map((h) => `${h.sku} ${h.score.toFixed(3)}`).join(", "));
```

在生产环境中，索引会存放在一个向量数据库中，以 SKU 和编码器模型 ID 作为键，而两个部分都会从一个模型注册表中读取它们的表，使服务所用的正是训练所产生的那个版本。

## 何时使用

- 高基数的类别特征（产品 ID、用户 ID、邮政编码、商户 ID），对于它们，独热编码太大或者太稀疏。
- 其取值之间存在着有助于泛化的关系的输入，例如相似的产品、邻近的地点或者相关的单词。
- 需要变成数值特征的文本、图片或音频。
- 基于相似度的功能：推荐、语义搜索、去重、聚类、[检索增强生成](../检索增强生成/)以及[语义缓存](../语义缓存/)。
- 当你自己的带标注数据有限时，复用来自一个大型预训练模型的知识。

## 何时不使用

- 低基数的类别（少数几种支付方式或者星期几）。独热编码更简单、精确，并且容易解释。
- 当你出于监管或审计的原因需要可解释的特征时，例如必须逐个特征进行解释的信贷决定。
- 当你的数据太少、无法学习出一个好的任务专用嵌入表，而又不存在合适的预训练模型时。
- 当用户想要的是精确匹配时，例如查找一个订单号或 SKU。使用一个索引，而不是一个向量空间。
- 当词汇表变动得太快、以至于大多数取值在服务时都是没见过的时候。改为考虑使用[哈希特征](../哈希特征/)或者从属性中派生出来的特征。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 对庞大词汇表的紧凑表示 | 维度是不透明的，难以解释 |
| 相似的条目共享统计上的力量 | 需要足够的数据，或者一个好的预训练模型 |
| 直接使相似度搜索和聚类成为可能 | 向量与一个模型版本绑定在一起；更换它意味着对一切重新进行嵌入 |
| 可以在不同的任务和团队之间复用 | 没见过的取值会落入一个 OOV 行，除非加以处理 |
| 适用于文本、图片和其他非结构化的输入 | 可能会编码并放大训练数据中存在的偏差 |

核心矛盾在于表达能力与控制之间。一个嵌入会捕捉到你从未明确指定的关系，这正是它能够泛化的原因，也是它可能会让你感到意外的原因：两个条目可能会因为与你的意图毫无关系的原因而彼此靠近，而训练数据中的偏差会变成几何。让嵌入在任务上接受评估（离线指标加上对最近邻的抽查），并为需要可解释性的决定保留一条更简单、可以解释的路径。

## 实现要点

- **让向量与它们的模型一起进行版本管理。** 在每一个向量旁边存储编码器或模型的 ID。混用不同的空间，会得到看似合理、实则毫无意义的相似度。
- **在变化时重新嵌入。** 更换编码器意味着重新计算整个存储。为回填做好计划，或者在迁移期间让新旧索引并行运行。
- **为余弦相似度进行归一化。** 归一化为单位长度，让你可以使用点积，并让分数具有可比性。
- **处理未知的取值。** 保留一个 OOV 行，或者把未知的取值哈希到少数几个桶中，使新的条目得到比一个共享向量更好的东西。
- **通过一个存储来共享嵌入。** 预先计算好的用户和条目嵌入是[特征存储](../特征存储/)中常见的条目。
- **检查近邻。** 对于一个条目样本，查看它们的最近邻。毫无意义的近邻比汇总指标能更快地揭示出糟糕的训练数据或数据泄漏。
- **与交叉特征结合。** 对一个[特征交叉](../特征交叉/)（例如，门店乘以一天中的小时）进行嵌入，可以紧凑地捕捉交互作用。
- **在大规模时使用近似搜索。** 对于数万个向量，暴力搜索是可以的；超过这个规模，就要使用一个近似最近邻索引。

## 已知应用

- 来自 Google 的 Mikolov 及其同事的 word2vec 学习出了几何结构能够捕捉类比关系的词向量，并让嵌入在业界流行起来。
- Covington、Adams 和 Sargin 所描述的 YouTube 推荐系统，为候选生成学习用户和视频的嵌入。
- Sentence-BERT 以及类似的句子嵌入模型为语义搜索以及大语言模型应用的检索提供支持。
- TensorFlow 和 PyTorch 提供了嵌入层（`tf.keras.layers.Embedding` 和 `torch.nn.Embedding`）作为基本的构件。

## 相关模式

- [哈希特征](../哈希特征/)：用固定的、任意的桶限制词汇表的大小；嵌入则学习哪些取值属于同一类。
- [特征交叉](../特征交叉/)：创建常常会被嵌入的组合类别。
- [迁移学习](../迁移学习/)：预训练的嵌入是最常见的复用形式。
- [转换](../转换/)：让词汇表和预处理在训练与服务之间保持一致。
- [特征存储](../特征存储/)：存储并提供预先计算好的嵌入。
- [语义缓存](../语义缓存/)：使用文本嵌入来匹配等价的请求。
- [检索增强生成](../检索增强生成/)：使用嵌入为一个提示查找相关的文档。
- [智能体记忆](../智能体记忆/)：使用嵌入来检索相关的记忆。

## 参考文献与延伸阅读

- Valliappa Lakshmanan、Sara Robinson 和 Michael Munn，*Machine Learning Design Patterns*，O'Reilly Media，2020 年，第 2 章“Data Representation Design Patterns”。<https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Tomas Mikolov、Kai Chen、Greg Corrado 和 Jeffrey Dean，“Efficient Estimation of Word Representations in Vector Space”，arXiv，2013 年。<https://arxiv.org/abs/1301.3781>
- Paul Covington、Jay Adams 和 Emre Sargin，“Deep Neural Networks for YouTube Recommendations”，载于 Proceedings of the 10th ACM Conference on Recommender Systems (RecSys)，2016 年。<https://doi.org/10.1145/2959100.2959190>
- Nils Reimers 和 Iryna Gurevych，“Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks”，EMNLP-IJCNLP 2019。<https://arxiv.org/abs/1908.10084>
- Google，“Embeddings”，Machine Learning Crash Course。<https://developers.google.com/machine-learning/crash-course/embeddings>
- Wikipedia，“Embedding (machine learning)”。<https://en.wikipedia.org/wiki/Embedding_(machine_learning)>
- Wikipedia，“Word embedding”。<https://en.wikipedia.org/wiki/Word_embedding>
