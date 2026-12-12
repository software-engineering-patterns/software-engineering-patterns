---
title: A/B 测试
slug: a-b-测试
category: devops
kind: pattern
summary: 把用户随机地分配到当前的体验或者一个变体上，为每一个组度量一个预先选定的指标，并使用统计学来判断这个变体是否真的带来了改进。
aliases:
  - 在线对照实验
  - 分流测试
  - 分桶测试
  - Online Controlled Experiment
  - Split Testing
  - Bucket Testing
tags:
  - experimentation
  - product-analytics
  - statistics
  - release-engineering
related:
  - 功能开关
  - 金丝雀发布
  - 暗发布
  - 应用指标
  - 持续交付
  - 服务等级目标
  - 蓝绿部署
---
# A/B 测试

## 概要

一次 A/B 测试，或者说在线对照实验，把用户随机地分成一个保留当前体验的对照组，以及一个或多个得到某个变化的实验组。其他的一切都保持不变，所以一旦统计学告诉你，你预先选定的那个指标上的差异大于偶然所能造成的差异，这个差异就可以归因于那个变化。它把产品上的争论（“用户会喜欢新的结账流程的”）变成了度量。

## 别名

在线对照实验（Online Controlled Experiment，这是 Kohavi、Tang 和 Xu 偏爱的术语）、分流测试（Split Testing）、分桶测试（Bucket Testing）。一个有好几个实验组的测试是一次 A/B/n 测试；一个同时改变好几个因素的测试则是一次[多变量测试](https://en.wikipedia.org/wiki/Multivariate_testing_in_marketing)。

## 意图

通过把[随机对照试验](https://en.wikipedia.org/wiki/Randomized_controlled_trial)的逻辑应用于正在运行的软件，确定一个变化是否为用户或业务带来了更好的结果，并基于这些证据作出交付的决定。

## 问题

一家在线旅行社重新设计了它的酒店预订页面：更大的照片、一个固定的“预订”按钮，以及更少的追加销售框。设计师们信心满满。上线之后的那一周，预订量上升了 3%，团队开始庆祝。然后有人指出，上线之后的那一周也是学校假期的开始，一个竞争对手在星期三出现了一次中断，而市场团队把它的搜索广告预算翻了一番。这 3% 是重新设计带来的吗？它到底有没有帮助？也许没有它，预订量会上升 6%。

前后对比无法回答这些问题，因为其他的一切也在随着时间而变化。直觉也好不到哪里去：来自 Microsoft、Google 以及其他公司大型实验项目的已发表经验表明，大多数想法并没有改进它们本来要改进的指标，有些甚至让它们变得更糟。没有一次受控的比较，团队就会交付那些想法，并把日历带来的任何东西都记在它们的功劳簿上。

## 背景与制约因素

- **相关不等于因果。** 季节性、市场推广、中断和新闻都会让指标发生变化；只有随机化才能把你的变化所带来的效果分离出来。
- **效果很小。** 真正的改进常常只有百分之零点几，所以检测到它们需要大量的用户和仔细的统计。
- **时间就是金钱。** 一个实验每运行一天，可能就有一半的用户在得到较差的体验，而团队在等待一个答案。
- **众多的指标会诱惑你。** 看五十个指标，就会有几个仅仅因为偶然而看起来显著（[多重比较问题](https://en.wikipedia.org/wiki/Multiple_comparisons_problem)）。
- **用户必须得到一致的体验。** 一个在一次访问中看到旧的结账流程、在下一次访问中看到新的结账流程的用户会感到困惑，而他们的数据也会被污染。
- **短期效果和长期效果是不同的。** 一个变化可能在这周的点击上获胜，却在这个季度的留存上失败；新鲜感会逐渐消退。

## 解决方案

构建一个由四个部分组成的实验能力，并让每一个重要的产品变化都经过它。

1. **分配。** 通过用一个特定于实验的盐值对一个稳定的标识符进行哈希，确定性地把每一个用户映射到一个变体上，使分配在用户之间是随机的，对于每一个用户是稳定的，并且在各个实验之间是相互独立的。
2. **曝光。** 通过一个[功能开关](../功能开关/)（用 Pete Hodgson 的术语来说，是一个“实验开关”）提供变体，并在用户真正遇到差异的那一刻记录一个曝光事件，而不仅仅是在他们被分配的时候。
3. **度量。** 把曝光与结果事件连接起来，并按变体计算总体评价标准（OEC）：在实验开始之前就选定的、定义成功的那个指标。添加不能变得更糟的护栏指标（延迟、错误、收入、退订）。
4. **分析。** 在首先检查了分组本身是健康的之后，运行一次比较实验组与对照组的[统计假设检验](https://en.wikipedia.org/wiki/Statistical_hypothesis_test)，然后作出决定：交付、迭代，或者放弃。

参与者有**实验定义**（变体、流量分配、OEC、护栏、样本量）、**分配服务**、**变体实现**、**事件流水线**和**分析引擎**。

它与相邻的模式有何不同：

- **[金丝雀发布](../金丝雀发布/)**也会分配流量，但它问的是一个运维问题（“新的构建和旧的一样健康吗？”），运行几分钟到几个小时，并用宽松的阈值比较技术指标。A/B 测试问的是一个产品问题，运行几天到几个星期，并且需要一个具有足够统计功效的检验。
- **[功能开关](../功能开关/)**是提供变体的机制。为 50% 的用户打开一个功能并不是一个实验，直到你添加了随机且稳定的分配、曝光日志，以及一个预先登记的分析。
- **[暗发布](../暗发布/)**把结果完全对用户隐藏起来，所以它可以度量系统的行为，却永远无法度量用户的行为。
- **[多臂老虎机](https://en.wikipedia.org/wiki/Multi-armed_bandit)**在测试运行期间把流量向获胜的变体转移。这降低了探索的成本，却让清晰的推断变得更难；它更适合标题之类的短期选择，而不是产品决定。

## 结构

```mermaid
flowchart LR
    User[User] --> Assign[Assignment: hash of user ID and salt]
    Assign -- control --> A[Current experience]
    Assign -- treatment --> B[Variant]
    A --> Exposure[Exposure events]
    B --> Exposure
    A --> Outcomes[Outcome events]
    B --> Outcomes
    Exposure --> Analysis[Analysis: SRM check, OEC, guardrails]
    Outcomes --> Analysis
    Analysis --> Decision{Ship, iterate, or abandon}
```

一个用户到来，被哈希到一个桶中，而这个桶映射到对照组或实验组。应用渲染相应的体验，并记录一次曝光。结果事件（预订、点击、收入）流入同一条流水线。分析把两者连接起来，验证各个组具有预期的规模，为每一个组计算 OEC 和护栏指标，并报告带有置信区间和 p 值的效应量。

## 示例

分配使用用户 ID 与实验盐值的 [FNV-1a 哈希](https://en.wikipedia.org/wiki/Fowler%E2%80%93Noll%E2%80%93Vo_hash_function)，把每一个用户放入 10,000 个桶中的一个。使用桶而不是直接分组，让你可以在 20% 的流量上运行一个实验，之后再扩大它，而不必重新打乱任何已经被分配的人。

```typescript
export interface Experiment {
  key: string;                 // also the salt, so experiments are independent
  trafficPercent: number;      // share of all users in the experiment at all
  variants: Array<{ name: string; weight: number }>; // weights sum to 100
}

const BUCKETS = 10_000;

function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function assign(experiment: Experiment, userId: string): string | null {
  const bucket = fnv1a(`${experiment.key}:${userId}`) % BUCKETS;
  const inExperiment = bucket < (experiment.trafficPercent / 100) * BUCKETS;
  if (!inExperiment) return null; // user sees the default and is not analyzed

  // Re-hash for the variant split so traffic changes do not move users between variants.
  const point = (fnv1a(`${experiment.key}:variant:${userId}`) % BUCKETS) / BUCKETS * 100;
  let cumulative = 0;
  for (const variant of experiment.variants) {
    cumulative += variant.weight;
    if (point < cumulative) return variant.name;
  }
  return experiment.variants[experiment.variants.length - 1].name;
}
```

在预订页面中，只有当存在差异的那个页面真正被渲染时，才会选择变体并记录曝光。

```typescript
declare function track(event: string, props: Record<string, string | number>): void;
declare function renderClassicHotelPage(hotelId: string): string;
declare function renderRedesignedHotelPage(hotelId: string): string;

const hotelPageRedesign: Experiment = {
  key: "hotel-page-redesign-2026-11",
  trafficPercent: 100,
  variants: [
    { name: "control", weight: 50 },
    { name: "treatment", weight: 50 },
  ],
};

export function renderHotelPage(userId: string, hotelId: string): string {
  const variant = assign(hotelPageRedesign, userId) ?? "control";
  track("experiment_exposure", { experiment: hotelPageRedesign.key, variant, userId });
  return variant === "treatment" ? renderRedesignedHotelPage(hotelId) : renderClassicHotelPage(hotelId);
}
```

分析首先检查[样本比例失配](https://en.wikipedia.org/wiki/Sample_ratio_mismatch)（SRM）：如果一次 50/50 的分组产生了 50,000 和 48,500 个用户，那么就有什么东西坏掉了（一次丢失用户的重定向、一个机器人过滤器、一个变体中的一次崩溃），而其他任何结果都不能被信任。然后，它对转化率运行一次[两比例 z 检验](https://en.wikipedia.org/wiki/Two-proportion_Z-test)。

```typescript
interface GroupResult { users: number; conversions: number }

// Standard normal CDF via the Abramowitz and Stegun approximation of erf (error below 1.5e-7).
function normalCdf(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-x * x);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

function twoSidedP(z: number): number {
  return 2 * (1 - normalCdf(Math.abs(z)));
}

export function sampleRatioMismatchP(control: number, treatment: number, expectedShare = 0.5): number {
  const total = control + treatment;
  const expectedControl = total * expectedShare;
  const expectedTreatment = total - expectedControl;
  const chiSquare =
    (control - expectedControl) ** 2 / expectedControl + (treatment - expectedTreatment) ** 2 / expectedTreatment;
  return twoSidedP(Math.sqrt(chiSquare)); // chi-square with 1 degree of freedom
}

export interface Analysis {
  srmP: number;
  controlRate: number;
  treatmentRate: number;
  relativeLift: number;
  pValue: number;
  ci95: [number, number]; // absolute difference in rates
  verdict: "invalid: sample ratio mismatch" | "significant" | "not significant";
}

export function analyzeConversion(control: GroupResult, treatment: GroupResult, alpha = 0.05): Analysis {
  const srmP = sampleRatioMismatchP(control.users, treatment.users);
  const p1 = control.conversions / control.users;
  const p2 = treatment.conversions / treatment.users;
  const pooled = (control.conversions + treatment.conversions) / (control.users + treatment.users);
  const sePooled = Math.sqrt(pooled * (1 - pooled) * (1 / control.users + 1 / treatment.users));
  const z = (p2 - p1) / sePooled;
  const se = Math.sqrt((p1 * (1 - p1)) / control.users + (p2 * (1 - p2)) / treatment.users);
  const diff = p2 - p1;

  return {
    srmP,
    controlRate: p1,
    treatmentRate: p2,
    relativeLift: diff / p1,
    pValue: twoSidedP(z),
    ci95: [diff - 1.96 * se, diff + 1.96 * se],
    verdict: srmP < 0.001 ? "invalid: sample ratio mismatch" : twoSidedP(z) < alpha ? "significant" : "not significant",
  };
}

// Usage after the planned two weeks, never earlier
const result = analyzeConversion(
  { users: 412_388, conversions: 16_908 },  // control: 4.10%
  { users: 411_920, conversions: 17_507 },  // treatment: 4.25%
);
console.log(result.verdict, (result.relativeLift * 100).toFixed(2) + "% lift", result.pValue.toFixed(4));
```

用这些数字算出来，相对提升约为 3.7%，而 p 值远低于 0.05，所以重新设计很可能起到了帮助作用。真实的平台会增加方差缩减（例如使用实验前数据的 CUPED）、使用 delta 方法的比率指标，以及针对运行许多检验的校正，但形态是一样的。

## 何时使用

- 你正在作出一个价值不确定但可以度量的产品变化：一个新的布局、排序算法、价格展示、新用户引导流程或推荐模型。
- 你有足够的流量，可以在一段合理的时间之内检测到你所关心的效应量；先进行一次[统计功效](https://en.wikipedia.org/wiki/Statistical_power)计算。
- 结果可以在实验的持续时间之内被度量，或者通过一个可信的短期代理指标来度量。
- 人们对一个变化是否好存在分歧，而你希望由数据来决定，而不是由薪水最高的人的意见来决定。
- 你希望捕获意料之外的伤害，例如一个提高了点击却让页面变慢或者降低了收入的功能。

## 何时不使用

- 对于运维层面的发布安全。要检查一个新的构建是否健康，使用[金丝雀发布](../金丝雀发布/)；它的阈值和时间尺度适合那个问题。
- 当流量太低，无法在几个星期之内达到显著性时。一个拥有 400 个客户的 B2B 工具无法检测到一个 2% 的效果；使用定性研究，或者只测试大的变化。
- 当不同组中的用户会相互影响时：市场平台、社交网络和共享的库存违反了独立性假设。改为使用整群设计或轮换设计（switchback）。
- 对于你无论如何都必须作出的法律、安全或道德方面的变化，或者对于扣留起来会不公平的体验，例如无障碍方面的修复。
- 当效果只会在几个月之后才出现（留存、品牌），并且不存在可靠的短期代理指标时。
- 当变化对于实验组无法被撤销时，例如一封一次性的电子邮件或者一个价格承诺，除非你接受这一点。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 确立的是因果关系，而不是相关关系 | 需要大量的流量和时间才能检测到小的效果 |
| 捕获那些有害的想法，而这样的想法很常见 | 很容易出错：偷看、SRM、众多的指标、糟糕的随机化 |
| 量化效果的大小，并带有不确定性 | 在测试期间，有些用户会得到较差的体验 |
| 用证据平息争论 | 优化的是你所度量的东西；选择不当的指标会把你引入歧途 |
| 护栏能检测到对性能和收入的副作用 | 基础设施、流水线和专业知识是一项实实在在的投入 |

核心矛盾在于速度与可信度之间。团队希望在这周就得到答案；小的效果需要几个星期的数据，而每一条捷径（在 p 值第一次低于 0.05 时就停止、事后添加指标、忽略一次 SRM）都会悄无声息地把测试变成一次看起来像科学的抛硬币。在开始之前就决定 OEC、样本量和持续时间，让有效性检查自动化，并以怀疑的态度对待令人惊讶的结果：正如 Kohavi 和他的同事们所说的，特威曼定律（Twyman's law）指出，任何看起来有趣或与众不同的数字通常都是错的。

## 实现要点

- **不要偷看。** 每天检查显著性，并在第一个好的结果出现时停止，会大幅地增加假阳性。要么预先固定持续时间，要么使用为持续监控而设计的序贯检验方法。
- **运行完整的星期。** 行为因星期几而异；一个从星期一运行到星期四的测试是有偏差的。
- **运行一次 A/A 测试。** 把用户分成两个完全相同的组。如果你的流水线在那里发现显著差异的频率超过大约 5%，那么它就是坏的。
- **在差异开始的地方记录曝光。** 把从未到达被修改的页面的用户也计算在内，会稀释效果并把它隐藏起来。
- **注意新奇效应和首因效应。** 现有的用户可能会因为一个新的设计是新的而点击它（[新奇效应](https://en.wikipedia.org/wiki/Novelty_effect)），或者因为它不熟悉而不喜欢它。观察效果如何随着时间而变化。
- **当在实验中途改变流量分配时，要小心[辛普森悖论](https://en.wikipedia.org/wiki/Simpson%27s_paradox)**；仔细地合并各个时间段，或者不要改变分配。
- **进行清理。** 当决定已经作出时，移除失败的变体和实验开关；长期存在的实验分支会腐烂。
- **让护栏与运维联系在一起。** 每一个变体的页面延迟和错误率应当和你的[服务等级目标](../服务等级目标/)一样，输入到同样的警报中。

## 已知应用

- Microsoft 的实验平台在 Bing、Office 和其他产品上运行着大量的对照实验；Kohavi 和 Thomke 在《哈佛商业评论》上的文章描述了对 Bing 广告标题的一个小改动，结果证明它非常有价值。
- Google 在 Tang 等人发表于 KDD 2010 的一篇论文中描述了它的重叠实验基础设施，它让许多实验可以在同样的流量上运行。
- Netflix、Booking.com、LinkedIn 和 Airbnb 都曾公开撰文，把实验作为产品开发的一个核心部分。
- 商业的和开源的平台包括 Optimizely、GrowthBook、Statsig 和 Eppo。

## 相关模式

- [功能开关](../功能开关/)：提供变体的机制；实验开关是其中的一个类别。
- [金丝雀发布](../金丝雀发布/)：也会分配流量，但目的是快速地、用宽松的阈值评判运维上的健康状况。
- [暗发布](../暗发布/)：在不暴露给用户的情况下度量系统的行为；是在一个繁重的功能上进行实验之前常见的一步。
- [应用指标](../应用指标/)：实验所依赖的监测手段。
- [服务等级目标](../服务等级目标/)：提供延迟和错误的护栏阈值。
- [持续交付](../持续交付/)：让交付变体并根据结果进行迭代变得廉价。
- [蓝绿部署](../蓝绿部署/)：有时会被令人困惑地称为“A/B 部署”；它切换的是环境，并不是一个实验。

## 参考文献与延伸阅读

- Ron Kohavi、Diane Tang 和 Ya Xu，*Trustworthy Online Controlled Experiments: A Practical Guide to A/B Testing*，Cambridge University Press，2020 年。<https://experimentguide.com/>
- Ron Kohavi、Roger Longbotham、Dan Sommerfield 和 Randal M. Henne，“Controlled experiments on the web: survey and practical guide”，*Data Mining and Knowledge Discovery* 18，2009 年。<https://doi.org/10.1007/s10618-008-0114-1>
- Ron Kohavi、Alex Deng、Brian Frasca、Toby Walker、Ya Xu 和 Nils Pohlmann，“Online Controlled Experiments at Large Scale”，KDD 2013。<https://doi.org/10.1145/2487575.2488217>
- Ron Kohavi 和 Stefan Thomke，“The Surprising Power of Online Experiments”，*Harvard Business Review*，2017 年。<https://hbr.org/2017/09/the-surprising-power-of-online-experiments>
- Diane Tang、Ashish Agarwal、Deirdre O'Brien 和 Mike Meyer，“Overlapping Experiment Infrastructure: More, Better, Faster Experimentation”，KDD 2010。
- Alex Deng、Ya Xu、Ron Kohavi 和 Toby Walker，“Improving the Sensitivity of Online Controlled Experiments by Utilizing Pre-Experiment Data”，WSDM 2013。
- Pete Hodgson，“Feature Toggles (aka Feature Flags)”，martinfowler.com，2017 年。<https://martinfowler.com/articles/feature-toggles.html>
- Wikipedia，“A/B testing”。<https://en.wikipedia.org/wiki/A/B_testing>
