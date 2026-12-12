---
title: 级联
slug: 级联
category: ai-and-ml
kind: pattern
summary: 按顺序串联模型，使每一个阶段处理它有把握的输入，只把其余的输入传给一个后面的、更专门或更昂贵的阶段。
aliases:
  - 模型级联
  - 级联分类器
  - 多阶段推理
  - Model Cascade
  - Cascading Classifiers
  - Multi-Stage Inference
tags:
  - machine-learning
  - inference
  - cost-optimization
  - model-serving
related:
  - 集成学习
  - 大语言模型路由
  - 两阶段预测
  - 人在回路
  - 机器学习流水线
  - 责任链模式
  - 问题重构
  - 回退
---
# 级联

## 概要

级联运行一系列模型，其中较早的阶段决定哪些输入要进入后面的阶段。常见的形态是从便宜到昂贵：一个快速的模型回答占大多数的简单输入，并把困难的或模糊的剩余部分上报给一个更慢、更准确的模型，最后交给一个人。第二种形态把一个问题拆分为若干子问题：一个模型检测一个输入属于哪一类情况，然后由一个专门针对那一类情况的模型作出预测。无论哪一种，每一个阶段都做它擅长的工作，而整个系统比任何一个单一的模型都更便宜或更准确。

## 别名

模型级联（model cascade）、[级联分类器](https://en.wikipedia.org/wiki/Cascading_classifiers)（cascading classifiers）、多阶段推理（multi-stage inference），以及在搜索领域中的多阶段排序或“先检索再重排序”。

## 意图

只把昂贵的计算或人的注意力花在需要它的输入上，并把带有不同子群体的问题拆分为一个个都能被很好地解决的阶段。

## 问题

你的电商平台每天收到两百万条商品发布，每一条在上线之前都必须检查是否为违禁物品。你有一个大型的多模态模型，它阅读标题、描述和照片，并以出色的准确率判断政策违规。它每条发布大约花费一美分，并需要两秒钟。在每一条发布上都运行它，每天要花费 20,000 美元，并且会延误每一位卖家。

不过，看一看流量吧。大约 90% 的发布显然没有问题：一本二手平装书、一个手机壳、一顶自行车头盔。另有几个百分点显然是有问题的：与已知的假冒或违禁产品相匹配的关键词和图片哈希。一个基于文本特征的小型逻辑回归加上一次感知哈希查找，就能在一毫秒之内、以不到一美分的极小一部分成本处理好它们。只有模糊的剩余部分，也许是 5%，才真正需要那个大模型，而其中又有一小部分需要一位信任与安全专家。

同一家公司的其他地方出现了相反的问题。送达时间模型表现很差，因为大多数包裹走的是普通的地面网络，而少数包裹则要经过海关或货运代理，它们的动态完全不同。一个在所有包裹上训练出来的模型在两者上都表现平平。你最好先判断“这是一件国际货运吗？”，然后再用一个只在那一类包裹上训练的模型进行预测。

## 背景与制约因素

- **输入的难度各不相同。** 大多数真实流量是简单的；有一条很长的困难长尾。一个为困难长尾而确定规模的单一模型，会把能力浪费在大量简单的输入上。
- **成本和延迟随着模型的大小而增长。** 大模型每次预测的成本更高，响应也更慢。
- **置信度是不完美的。** 上报依赖于一个阶段知道自己何时可能出错。未经校准的分数让阈值变得不可靠。
- **错误会累积。** 一个自信地犯了错的早期阶段永远不会上报；它的错误就是最终的结果。级联的准确率受限于它的早期阶段的虚假自信。
- **子群体各不相同。** 当罕见的情况表现不同时，一个在一切数据上训练的模型会被常见的情况所主导。
- **阶段越多，运维越多。** 每一个阶段都有它自己的训练数据、阈值、监控和版本，而一个阶段的变化会改变下一个阶段所看到的流量。

## 解决方案

把模型排列成若干阶段。每一个阶段产生一个带有置信度分数的预测，而每个阶段的一条决策规则要么接受这个预测并停止，要么把输入（以及可选地，这个阶段的输出）传给下一个阶段。最后一个阶段总是会给出回答；它常常是一位人工评审者。

在验证数据上，结合下游的成本来设定每一个阶段的阈值。对于一个便宜的第一阶段，你通常希望它所接受的决定有非常高的[精确率](https://en.wikipedia.org/wiki/Precision_and_recall)，并接受它会比严格必要的情况上报得更多。对每一个阶段的分数进行校准，使阈值名副其实。

对于拆分问题的变体，第一个阶段是一个识别子群体的分类器，而后面的每一个阶段都是一个只在其子群体上训练的专门模型。在第一个阶段实际发送给它们的情况上训练后面的模型，而不是在真实的分组上，使它们看到的是现实的输入，包括第一个阶段的错误。

参与者：

- **阶段**：从最便宜或最通用到最昂贵或最专门排列的模型。
- **关卡（决策规则）**：每一个阶段决定接受还是上报的阈值。
- **级联控制器**：按顺序运行各个阶段，记录是哪一个阶段作出了决定，并强制执行预算。
- **终端阶段**：总是会给出回答的阶段，例如一个大模型或一个人工队列。

## 结构

```mermaid
flowchart LR
  L[listing] --> S1[stage 1: rules and hash lookup]
  S1 -- confident --> D1[decision]
  S1 -- unsure --> S2[stage 2: small text model]
  S2 -- confident --> D2[decision]
  S2 -- unsure --> S3[stage 3: large multimodal model]
  S3 -- confident --> D3[decision]
  S3 -- unsure --> H[stage 4: human review queue]
  H --> D4[decision]
```

每一条发布都从最便宜的阶段进入。一个在任一方向上有把握的阶段（明显允许或明显禁止）会作出决定并停止。否则，这条发布会向右移动。流量在每一步都会变少，所以最昂贵的阶段只会看到很小一部分的处理量。

## 示例

下面的审核服务实现了一个通用的级联控制器以及三个自动化的阶段，最后是一个人工队列。每一个阶段报告一个违规概率。关卡只在一个不确定区间之外接受决定，而控制器记录作出决定的阶段以及累积的成本。

```typescript
type Listing = {
  listingId: string;
  title: string;
  description: string;
  imageHashes: string[];
};

type Verdict = 'allow' | 'block' | 'review';

type StageResult = { violationProbability: number };

interface Stage<TInput> {
  readonly name: string;
  readonly costCents: number;
  readonly allowBelow: number; // accept "allow" when p < allowBelow
  readonly blockAbove: number; // accept "block" when p > blockAbove
  evaluate(input: TInput): Promise<StageResult>;
}

type CascadeOutcome = {
  verdict: Verdict;
  decidedBy: string;
  violationProbability: number | null;
  costCents: number;
  trail: { stage: string; p: number }[];
};

class Cascade<TInput> {
  constructor(
    private readonly stages: readonly Stage<TInput>[],
    private readonly onUnresolved: (input: TInput, trail: CascadeOutcome['trail']) => Promise<void>,
  ) {}

  async decide(input: TInput): Promise<CascadeOutcome> {
    const trail: CascadeOutcome['trail'] = [];
    let costCents = 0;

    for (const stage of this.stages) {
      const { violationProbability: p } = await stage.evaluate(input);
      costCents += stage.costCents;
      trail.push({ stage: stage.name, p });

      if (p < stage.allowBelow) return { verdict: 'allow', decidedBy: stage.name, violationProbability: p, costCents, trail };
      if (p > stage.blockAbove) return { verdict: 'block', decidedBy: stage.name, violationProbability: p, costCents, trail };
    }

    await this.onUnresolved(input, trail);
    return { verdict: 'review', decidedBy: 'human-queue', violationProbability: null, costCents, trail };
  }
}

// Stage 1: exact matches against known prohibited items, nearly free.
const knownBadHashes = new Set(['a91f03c2', '5be7d410']);
const hashLookup: Stage<Listing> = {
  name: 'hash-lookup',
  costCents: 0.001,
  allowBelow: -1, // never allows on its own: absence of a match proves little
  blockAbove: 0.5,
  evaluate: async (l) => ({ violationProbability: l.imageHashes.some((h) => knownBadHashes.has(h)) ? 1 : 0 }),
};

// Stage 2: a small calibrated text model, served in-process.
const riskyTerms = ['replica', 'counterfeit', 'unlocked firearm', 'prescription only'];
const textModel: Stage<Listing> = {
  name: 'text-logreg-v4',
  costCents: 0.01,
  allowBelow: 0.02,
  blockAbove: 0.97,
  evaluate: async (l) => {
    const text = `${l.title} ${l.description}`.toLowerCase();
    const hits = riskyTerms.filter((t) => text.includes(t)).length;
    return { violationProbability: 1 / (1 + Math.exp(-(-4.5 + 3 * hits))) };
  },
};

// Stage 3: a large multimodal model behind an HTTP API (stubbed here).
const largeModel: Stage<Listing> = {
  name: 'multimodal-large-2026-10',
  costCents: 1,
  allowBelow: 0.1,
  blockAbove: 0.9,
  evaluate: async (l) => ({ violationProbability: l.title.toLowerCase().includes('replica') ? 0.95 : 0.4 }),
};

const reviewQueue: Listing[] = [];
const moderation = new Cascade<Listing>([hashLookup, textModel, largeModel], async (listing) => {
  reviewQueue.push(listing);
});

// Usage
const listings: Listing[] = [
  { listingId: 'L-1', title: 'Hardcover cookbook, like new', description: 'Minor shelf wear', imageHashes: ['0c1d2e3f'] },
  { listingId: 'L-2', title: 'Designer bag replica', description: 'Looks just like the real thing', imageHashes: ['77aa0012'] },
  { listingId: 'L-3', title: 'Vintage watch', description: 'Unbranded, needs battery', imageHashes: ['a91f03c2'] },
  { listingId: 'L-4', title: 'Prescription only lenses', description: 'Unopened box', imageHashes: ['19fe88d0'] },
];

for (const listing of listings) {
  const outcome = await moderation.decide(listing);
  console.log(listing.listingId, outcome.verdict, 'by', outcome.decidedBy, `cost ${outcome.costCents.toFixed(3)}¢`);
}
console.log('awaiting human review:', reviewQueue.map((l) => l.listingId));
```

关卡承载着这个设计。哈希查找在匹配时可以拦截，但永远不会单独放行，因为没有匹配说明不了什么。文本模型的区间在“允许”一侧很窄（只接受非常低的风险），因为在审核中，一次错误的放行才是代价高昂的错误。每一个阶段的分数轨迹都会与每一个结果一起被记录下来，使你之后可以根据评审者的决定来调整阈值，并看到流量是如何流经各个阶段的。

## 何时使用

- 输入的难度差异很大，而大多数是简单的：内容审核、欺诈筛查、文档分类、垃圾邮件过滤、搜索排序。
- 存在一个高准确率的模型，但它太慢或太昂贵，无法在一切输入上运行。
- 你需要一个人在回路的最终阶段，并且必须让人工队列保持很小。
- 问题中包含不同的子群体（典型情况与非常规情况），对它们分别建模效果更好。
- 严格的延迟目标适用于大多数请求，而少数请求可以容忍一条更慢的路径。
- 对于大语言模型，一个小模型可以回答大多数查询，而一个前沿模型留给其余的查询，就像在 FrugalGPT 中探讨的那样。

## 何时不使用

- 每一个输入的难度大致相同；上报率会很高，而级联增加了延迟却没有节省成本。
- 早期阶段无法产生可靠的置信度分数，所以你无法设定能让它们所接受的决定保持准确的阈值。
- 一个早期阶段自信地犯下的错误的代价是无法接受的，并且无法通过阈值加以限制；在一切输入上运行准确的模型。
- 上报路径的总延迟（所有阶段之和）超出了预算；考虑像一个[集成学习](../集成学习/)那样并行地运行各个阶段，或者直接进行路由。
- 一个单一的廉价分类器能够根据输入特征预先挑选出正确的模型；那是[大语言模型路由](../大语言模型路由/)，它避免了为失败的早期尝试付费。
- 模型是在发生故障，而不是不确定（超时、错误）；用一个[回退](../回退/)来处理它，那关乎可用性，而不是难度。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 当大多数输入都很简单时，可以大幅节省成本 | 被上报的输入要承担它们所经过的每一个阶段的延迟 |
| 常见情况的延迟很低 | 早期阶段自信的错误永远不会被纠正 |
| 让人工评审队列保持在可控的范围内 | 阈值需要校准，并需要定期重新调整 |
| 专门的阶段能更好地为子群体建模 | 每一个阶段的流量都取决于它之前的阶段，这让训练和评估变得复杂 |
| 各个阶段可以独立地改进或替换 | 更多需要版本管理、监控并保持一致的模型 |

核心矛盾在于节省与信任廉价阶段的风险之间。一个早期阶段留下的每一个输入都节省了金钱，而如果它是错误的，它也是一个更好的模型永远没有机会去修正的错误。调整阈值会在两者之间直接进行权衡：一个更宽的不确定区间会上报更多的输入，花费更多的金钱和延迟，同时捕捉到更多的错误。在验证数据上度量这条曲线，明确地选择一个工作点，并在流量或模型发生变化时重新审视它。

## 实现要点

- **对每一个阶段进行校准。** 每当一个模型被重新训练时，基于未经校准的分数的阈值就会发生漂移。在预留数据上进行 Platt 缩放或保序回归，能让 0.97 的概率继续意味着 97%。
- **端到端地评估级联。** 报告整个系统的准确率、每个输入的成本、延迟百分位数以及上报率，外加每一个阶段在它实际作出决定的流量上的准确率。
- **在现实的流量上训练下游阶段。** 后面的阶段看到的是输入的一个有偏的切片。在早期阶段实际传递下来的东西上训练和验证它们。
- **把各个阶段放在一条流水线中。** 当级联把一个问题拆分为子问题时，在一条[机器学习流水线](../机器学习流水线/)中一起重新训练和重新部署各个阶段，因为修改第一个阶段会改变其余阶段的训练数据。
- **记录轨迹。** 把每一个阶段的分数与结果一起存储。人工对被上报条目所作的裁决，会成为早期阶段的带标注训练数据。
- **限定预算。** 强制执行每个请求的成本或时间预算，使一阵突如其来的困难输入不会压垮昂贵的阶段；把它们分流到评审队列，或者给出一个保守的默认结果。
- **当心上报率的漂移。** 上报率的上升是一个早期信号，表明输入已经发生了变化，或者某个阶段的质量下降了。

## 已知应用

- Viola-Jones 人脸检测器（2001 年）使用了一个由越来越复杂的分类器组成的提升级联，在几次廉价的测试之后就拒绝了大多数图像区域；OpenCV 的 `CascadeClassifier` 实现了这种方法。
- 搜索引擎和推荐系统使用多阶段排序：一个廉价的检索阶段选出候选项，然后越来越昂贵的模型对越来越小的集合进行重排序（Wang、Lin 和 Metzler，2011 年）。
- FrugalGPT（Chen、Zaharia 和 Zou，2023 年）研究了大语言模型级联，它们先查询更便宜的模型，然后根据一个学习出来的评分器进行上报。
- 设备上的唤醒词检测之后接着服务器端的验证，即本目录中描述的[两阶段预测](../两阶段预测/)，是一个跨越硬件的两阶段级联。

## 相关模式

- [集成学习](../集成学习/)：同样组合几个模型，但每一个成员都要回答每一个输入；级联则在一个阶段有把握时就立即停止。
- [大语言模型路由](../大语言模型路由/)：根据输入特征预先挑选一个模型；级联则先尝试廉价的模型，并根据它自己的置信度进行上报。
- [两阶段预测](../两阶段预测/)：一个被拆分在边缘设备与云端之间的级联。
- [人在回路](../人在回路/)：通常的终端阶段，也是改进早期阶段的标签来源。
- [机器学习流水线](../机器学习流水线/)：一起训练和部署各个阶段，使它们保持一致。
- [责任链模式](../责任链模式/)：面向对象的前身，其中每一个处理者要么处理一个请求，要么把它传递下去。
- [问题重构](../问题重构/)：把一个问题拆分为子问题是问题重构的一种形式。
- [回退](../回退/)：在失败时上报，而不是在不确定时上报。

## 参考文献与延伸阅读

- Valliappa Lakshmanan、Sara Robinson 和 Michael Munn，*Machine Learning Design Patterns*，O'Reilly Media，2020 年。在问题表示模式中描述了级联。<https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Paul Viola 和 Michael Jones，“Rapid Object Detection using a Boosted Cascade of Simple Features”，IEEE Conference on Computer Vision and Pattern Recognition，2001 年。<https://doi.org/10.1109/CVPR.2001.990517>
- Lingjiao Chen、Matei Zaharia 和 James Zou，“FrugalGPT: How to Use Large Language Models While Reducing Cost and Improving Performance”，2023 年。<https://arxiv.org/abs/2305.05176>
- Lidan Wang、Jimmy Lin 和 Donald Metzler，“A Cascade Ranking Model for Efficient Ranked Retrieval”，ACM SIGIR，2011 年。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年，关于责任链模式。
- OpenCV 文档，“Cascade Classifier”。<https://docs.opencv.org/4.x/db/d28/tutorial_cascade_classifier.html>
- Wikipedia，“Cascading classifiers”。<https://en.wikipedia.org/wiki/Cascading_classifiers>
- Wikipedia，“Viola-Jones object detection framework”。<https://en.wikipedia.org/wiki/Viola%E2%80%93Jones_object_detection_framework>
