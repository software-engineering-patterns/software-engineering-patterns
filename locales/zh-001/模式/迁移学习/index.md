---
title: 迁移学习
slug: 迁移学习
category: ai-and-ml
kind: pattern
summary: 从一个在大型相关任务上训练过的模型出发，并让它适应你的任务，使你所需要的带标注数据和计算远远少于从零开始训练。
aliases:
  - 微调
  - 先预训练再微调
  - 从预训练模型中提取特征
  - Fine-Tuning
  - Pretrain then Fine-Tune
  - Feature Extraction from a Pretrained Model
tags:
  - machine-learning
  - model-training
  - deep-learning
  - data-efficiency
related:
  - 嵌入
  - 检查点
  - 少样本提示
  - 模型版本控制
  - 检索增强生成
  - 集成学习
  - 问题重构
---
# 迁移学习

## 概要

[迁移学习](https://en.wikipedia.org/wiki/Transfer_learning)把一个模型在一项任务上学到的东西复用为另一项任务的起点。你拿来一个在大型数据集上预训练过的网络，保留它的大部分层（常常是冻结的），替换掉任务专用的输出层，然后在你自己的小型带标注数据集上进行训练。预训练的层已经知道如何表示图片、文本或音频；你只需要教模型如何处理这些表示。

## 别名

微调（fine-tuning，当预训练的权重会被更新时）、特征提取（feature extraction，当它们被冻结时）、先预训练再微调（pretrain then fine-tune）。与[领域自适应](https://en.wikipedia.org/wiki/Domain_adaptation)密切相关。

## 意图

通过迁移从一个更大的源任务中学到的表示，为一项带标注数据有限、计算资源有限或两者都有限的任务构建一个准确的模型。

## 问题

你的保险公司想把收到的理赔邮件路由到正确的团队：车险、家财险、旅行险、健康险或欺诈审查。你有 3,000 封带标注的邮件，是由一位忙碌的理赔主管花了两周时间标注的。一个在 3,000 个样本上从零开始训练的文本分类器，学到的是一些脆弱的关键词规则：它把任何提到“汽车”的邮件都送到车险，包括一份关于一辆汽车撞进了车库的家财险理赔。它无法识别出“我的航班被取消了，而酒店不肯给我退款”是一份旅行险理赔，因为这些确切的词语只出现在少数几封训练邮件中。

获得 300,000 个标注将花费那位主管好几年的时间。从零开始训练一个大语言模型的成本将远远超过这个项目的价值，而且它仍然需要那些标注。

你想要的是一个已经理解英语的模型，这样 3,000 个样本只需要教会它这五个类别。这样的模型是存在的：别人已经在数十亿个句子上训练了它。任务在于借用它的知识，而不继承它原本的工作。

## 背景与制约因素

- **标注很昂贵；用于预训练的无标注数据和计算则是别人的。** 公开的和商业的预训练模型体现了巨大的训练预算。
- **较低的层是通用的，较高的层是专用的。** 一个视觉网络的早期层检测边缘和纹理；一个语言模型的早期层编码句法和词义。这些都能很好地迁移。最后的几层编码的是源任务，通常无法迁移。
- **源任务与目标任务必须是相关的。** 从照片迁移到 X 光片部分有效；从英语文本迁移到蛋白质序列则效果很差。
- **小数据会让大模型过拟合。** 用 3,000 个样本更新一个有 1 亿个参数的模型的每一个权重，可能会摧毁它原本所知道的东西，这是一种[灾难性干扰](https://en.wikipedia.org/wiki/Catastrophic_interference)。
- **预训练模型带着包袱。** 它们的许可证、偏差、输入格式和大小都会随着它们的知识一起到来。
- **服务成本取决于基础模型。** 一个大型编码器上的一个小小的头，仍然要在每一个请求上为编码器付费。

## 解决方案

从一个预训练模型出发，在一个其输出是通用表示的层（常常被称为瓶颈层）处把它截断，接上一个新的任务专用头，然后进行训练。

两种主要的策略位于一条连续谱的两端：

1. **特征提取。** 完全冻结预训练的层。让你的数据通过它们以得到[嵌入](../嵌入/)，并且只训练新的头。快速、便宜，在数据非常少的情况下也很稳健，而且你可以一次性地预先计算好嵌入。
2. **微调。** 用预训练的权重进行初始化，并在你的数据上继续训练部分或全部的层，通常使用比原始训练小得多的学习率。当你有足够的数据、并且目标领域与源领域不同时更准确，代价是更高的成本和过拟合的风险。

两者之间是逐步解冻：先在一切都被冻结的情况下训练头，然后解冻最上面的一个块，然后是下一个，每一个都使用更低的学习率。诸如适配器（adapters）和低秩适配（LoRA）之类的参数高效变体，在保持原有权重不变的同时，训练少量新增的权重。

参与者：

- **源模型**：在一个大型数据集上预训练过，从一个[检查点](../检查点/)加载。
- **瓶颈层**：其输出成为新任务的表示的那一层。
- **任务头**：一个新的、随机初始化的层（或小型网络），用于目标标签。
- **冻结策略**：哪些层进行训练，以及使用什么样的学习率。
- **目标数据集**：用于你的任务的小型带标注数据集。

## 结构

```mermaid
flowchart LR
  subgraph Pretrained["Pretrained source model (frozen or slow learning rate)"]
    I[input text] --> L1[lower layers: tokens, syntax]
    L1 --> L2[middle layers: meaning]
    L2 --> BN[bottleneck representation]
    BN -.-> OH[original head: discarded]
  end
  BN --> H[new task head: 5 claim types]
  H --> Y[predicted team]
  D[(3,000 labeled emails)] --> H
```

预训练的层把原始输入转化为一个丰富的表示。原来的输出层被丢弃了。一个新的头把表示映射到你的标签，并且在特征提取模式下是唯一被训练的部分。在微调模式下，梯度也会流回到预训练的层中，通常使用小得多的学习率。

## 示例

下面的路由服务使用一个预训练的句子编码器作为一个冻结的特征提取器，并在带标注的理赔上训练一个 [softmax](https://en.wikipedia.org/wiki/Softmax_function) 头。编码器是一个接口：在生产环境中，它包装了一个由推理运行时提供服务的预训练模型；在这里，一个确定性的替身让示例保持自成一体。

```typescript
interface SentenceEncoder {
  readonly modelId: string; // for example "multilingual-e5-small@v2"
  readonly dimensions: number;
  encode(texts: readonly string[]): Promise<Float32Array[]>;
}

const ClaimTeams = ['auto', 'home', 'travel', 'health', 'fraud-review'] as const;
type ClaimTeam = (typeof ClaimTeams)[number];

type LabeledClaim = { text: string; team: ClaimTeam };

class SoftmaxHead {
  readonly weights: Float32Array[]; // one row per class

  constructor(readonly dims: number, readonly classes: number) {
    this.weights = Array.from({ length: classes }, () => new Float32Array(dims + 1)); // +1 bias
  }

  probabilities(x: Float32Array): number[] {
    const logits = this.weights.map((w) => w[this.dims] + x.reduce((s, v, i) => s + v * w[i], 0));
    const max = Math.max(...logits);
    const exps = logits.map((l) => Math.exp(l - max));
    const total = exps.reduce((a, b) => a + b, 0);
    return exps.map((e) => e / total);
  }

  step(x: Float32Array, label: number, learningRate: number, l2: number): void {
    const p = this.probabilities(x);
    for (let c = 0; c < this.classes; c++) {
      const grad = p[c] - (c === label ? 1 : 0);
      const w = this.weights[c];
      for (let i = 0; i < this.dims; i++) w[i] -= learningRate * (grad * x[i] + l2 * w[i]);
      w[this.dims] -= learningRate * grad;
    }
  }
}

class ClaimRouter {
  private constructor(
    private readonly encoder: SentenceEncoder,
    private readonly head: SoftmaxHead,
  ) {}

  // Feature extraction: the encoder is frozen; only the head learns.
  static async train(encoder: SentenceEncoder, data: readonly LabeledClaim[], epochs = 30): Promise<ClaimRouter> {
    const embeddings = await encoder.encode(data.map((d) => d.text)); // computed once
    const labels = data.map((d) => ClaimTeams.indexOf(d.team));
    const head = new SoftmaxHead(encoder.dimensions, ClaimTeams.length);
    for (let epoch = 0; epoch < epochs; epoch++) {
      const lr = 0.5 / (1 + epoch * 0.1);
      embeddings.forEach((x, i) => head.step(x, labels[i], lr, 1e-4));
    }
    return new ClaimRouter(encoder, head);
  }

  async route(emailBody: string): Promise<{ team: ClaimTeam; confidence: number; encoder: string }> {
    const [x] = await this.encoder.encode([emailBody]);
    const p = this.head.probabilities(x);
    const best = p.indexOf(Math.max(...p));
    return { team: ClaimTeams[best], confidence: p[best], encoder: this.encoder.modelId };
  }
}

// Stand-in for a pretrained encoder: hashed, normalized bag of words.
const demoEncoder: SentenceEncoder = {
  modelId: 'demo-hash-encoder@1',
  dimensions: 256,
  async encode(texts) {
    return texts.map((text) => {
      const v = new Float32Array(256);
      for (const word of text.toLowerCase().match(/[a-z]+/g) ?? []) {
        let h = 0;
        for (const ch of word) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
        v[h % 256] += 1;
      }
      const norm = Math.hypot(...v) || 1;
      return v.map((x) => x / norm);
    });
  },
};

const labeled: LabeledClaim[] = [
  { text: 'Rear-ended at a stop light, bumper and trunk damaged', team: 'auto' },
  { text: 'Pipe burst in the basement and flooded the kitchen', team: 'home' },
  { text: 'Flight canceled and the hotel refused to refund my booking', team: 'travel' },
  { text: 'Emergency room visit after a fall, need reimbursement', team: 'health' },
  { text: 'Same receipt submitted under three different policy numbers', team: 'fraud-review' },
];

const router = await ClaimRouter.train(demoEncoder, labeled);
console.log(await router.route('The airline canceled my flight and I lost two hotel nights'));
```

这些设计选择承载着这个模式。编码器的身份随着每一次预测一起传递，所以你能够分辨出是哪一个基础模型产生了它。嵌入对于每一个训练样本只计算一次，这让训练头几乎不花任何成本，并让你在标注变化时可以在几秒钟之内重新训练它。而因为编码器位于一个接口之后，之后转向微调（在那时编码器的权重也会改变）只意味着产生一个新的编码器版本，而不是重写路由器。

## 何时使用

- 你有几百到几万个带标注的样本，太少了，不足以从零开始训练一个深度模型。
- 存在一个针对同一种模态（图片、文本、音频、代码）以及一个相关领域的预训练模型。
- 你需要快速得到一个强大的基线；一个冻结的编码器加上一个线性头，常常是一个出奇地难以超越的基准。
- 许多相关的任务共享同一种输入类型：一个编码器可以为好几个廉价的头提供输入。
- 训练计算资源有限，但在预训练模型上进行推理是负担得起的。

## 何时不使用

- 你在一个与任何可用的预训练模型都非常不同的领域中拥有大量的带标注数据；从零开始训练可能既可行又更好。
- 带有有意义列的结构化表格数据，在那里梯度提升树通常胜过迁移而来的深度表示。
- 预训练模型的许可证、来源或已知偏差使它不适合你的用途。
- 推理必须在微型硬件上运行，而最小的合适预训练模型仍然太大；考虑使用蒸馏或者一个专门构建的小模型。
- 一个使用[少样本提示](../少样本提示/)的大语言模型已经达到了你的准确率目标；完全不进行训练，在构建和维护上可能会更便宜。
- 你所需要的知识是事实性的并且经常变化（产品目录、政策）；[检索增强生成](../检索增强生成/)在查询时提供事实，而不是把它们固化到权重之中。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 用小型带标注数据集得到良好的准确率 | 继承了源模型的偏差、盲点和许可证条款 |
| 大幅节省训练的计算和时间 | 服务成本和延迟由基础模型的大小决定 |
| 强大而快速的基线 | 当源领域与目标领域相差太大时，会出现负迁移 |
| 一个编码器可以服务于许多任务 | 在小数据上进行微调可能会抹去通用知识（灾难性遗忘） |
| 预先计算好的嵌入让重新训练头的成本很低 | 升级基础模型会让建立在它之上的每一个头都失效 |

核心矛盾在于你保留多少与你调整多少之间。冻结一切是便宜的、稳定的、数据高效的，但会把准确率限制在源表示所能表达的关于你的问题的程度。微调一切能完全适应，但需要更多的数据、仔细的学习率以及验证，以避免破坏表示。大多数团队从冻结开始，进行度量，并且只在数据所支持的范围内进行解冻。

## 实现要点

- **精确地匹配预处理。** 使用基础模型的分词器、图片尺寸和归一化方式。这就是应用于别人模型的[转换](../转换/)模式。
- **为预训练的层使用一个较小的学习率**，常常比新头的学习率小 10 到 100 倍，并逐步进行预热。
- **冻结批归一化的统计量**，在用小批量对视觉模型进行微调时，否则它们会偏离预训练权重所期望的值。
- **把基础模型和头一起进行版本管理。** 一个在编码器 v1 的嵌入上训练出来的头，用在编码器 v2 上就毫无意义。在[模型版本控制](../模型版本控制/)中记录这一对组合。
- **在进行微调之前，与一个从零开始的基线**以及一个冻结编码器的基线进行比较评估。如果在预留数据上微调没有胜过冻结的特征，就保留更简单的方案。
- **当心领域偏移。** 按子群体检查错误；预训练模型在源数据中代表性不足的方言、图片条件或术语上常常表现不佳。
- **参数高效的微调**（适配器、LoRA、提示调优）为每一项任务只存储一个小的增量，而不是模型的一份完整副本，当你从一个基础模型为许多任务提供服务时，这一点很重要。

## 已知应用

- 使用来自 torchvision 或 Keras Applications 的、在 ImageNet 上预训练的骨干网络进行图片分类，这是医学影像、零售和制造业检测中的一个标准起点。
- BERT 及其后继者，它们的发布就是明确为了被微调以用于下游的语言任务（Devlin 等，2018 年）。
- ULMFiT 为文本分类引入了区分性学习率和逐步解冻（Howard 和 Ruder，2018 年）。
- Hugging Face Transformers 及其模型中心分发预训练的检查点，并提供为微调而设计的 API。
- Keras 开发者指南记录了一种“冻结、训练头、解冻、微调”的工作流程。

## 相关模式

- [嵌入](../嵌入/)：一个冻结的预训练模型所产生的表示；迁移学习常常就是“在嵌入上训练一个头”。
- [检查点](../检查点/)：让预训练模型变得可移植的已保存状态。
- [少样本提示](../少样本提示/)：通过提示中的示例让一个大模型适应任务，完全不更新权重。
- [检索增强生成](../检索增强生成/)：在查询时添加知识，而不是通过训练把它放进去。
- [模型版本控制](../模型版本控制/)：把基础模型和头的版本作为一个整体进行跟踪。
- [集成学习](../集成学习/)：组合几个经过微调的模型，是榨取更多准确率的一种常见方式。
- [问题重构](../问题重构/)：有时把目标任务重新表述得与源任务相似，能让迁移的效果更好。

## 参考文献与延伸阅读

- Valliappa Lakshmanan、Sara Robinson 和 Michael Munn，*Machine Learning Design Patterns*，O'Reilly Media，2020 年。在修改模型训练的模式中描述了迁移学习。<https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Sinno Jialin Pan 和 Qiang Yang，“A Survey on Transfer Learning”，载于 *IEEE Transactions on Knowledge and Data Engineering*，22(10)，2010 年。<https://doi.org/10.1109/TKDE.2009.191>
- Jason Yosinski、Jeff Clune、Yoshua Bengio 和 Hod Lipson，“How transferable are features in deep neural networks?”，载于 Advances in Neural Information Processing Systems 27，2014 年。<https://arxiv.org/abs/1411.1792>
- Jeremy Howard 和 Sebastian Ruder，“Universal Language Model Fine-tuning for Text Classification”，ACL，2018 年。<https://arxiv.org/abs/1801.06146>
- Jacob Devlin、Ming-Wei Chang、Kenton Lee 和 Kristina Toutanova，“BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding”，2018 年。<https://arxiv.org/abs/1810.04805>
- Edward J. Hu 等，“LoRA: Low-Rank Adaptation of Large Language Models”，2021 年。<https://arxiv.org/abs/2106.09685>
- Keras，“Transfer learning and fine-tuning”，Keras 开发者指南。<https://keras.io/guides/transfer_learning/>
- Wikipedia，“Transfer learning”。<https://en.wikipedia.org/wiki/Transfer_learning>
