---
title: 最小可行产品
slug: 最小可行产品
category: organizational
kind: pattern
summary: 构建能让真实的客户证明或证伪你关于一个产品的最有风险的假设的最小的东西，然后决定是坚持还是转向。
aliases:
  - MVP
tags:
  - lean-startup
  - product-management
  - experimentation
  - validated-learning
related:
  - 曳光弹
  - 探针
  - a-b-测试
  - 功能开关
  - 暗发布
  - 镀金
  - 你不会需要它
  - 自产自用
---
# 最小可行产品

## 概要

最小可行产品（MVP）是把某样东西放到真实的客户面前、并产生关于你的产品想法是否值得追求的证据的最廉价的实验。Eric Ries 在 *The Lean Startup* 中把它作为“构建、度量、学习”循环的第一圈而推广开来。关键在于学习，而不是发布：当一个 MVP 清楚地告诉你应当继续、改变方向还是停止时，它就成功了。

## 别名

MVP。具体的形式有它们自己的名称：礼宾式 MVP（concierge MVP，你亲手提供服务）、绿野仙踪式 MVP（Wizard of Oz MVP，客户看到的是一个产品，而人在幕后完成工作）、冒烟测试或落地页 MVP（你度量一个尚不存在的东西的注册量），以及单一功能 MVP。

## 意图

尽可能早、尽可能廉价地用真实的客户行为来检验一个产品或功能背后最有风险的假设，使你只在证据所支持的东西上投入构建。

## 问题

一家网上杂货店认为顾客想要定期配送：“每个星期五给我送这一篮东西”。产品经理勾勒出了完整的功能：一个调度引擎、灵活的频率、暂停和跳过、在商品缺货时进行替换、付款重试、提醒邮件，以及一个用于管理这一切的移动端界面。工程团队估算需要四个月。

四个月是在一个没有人检验过的假设上下的一个大赌注。也许顾客在调查中说他们想要定期订单，但从来不会设置一个。也许他们设置了一个，然后在两个星期之后就取消了，因为他们的需求发生了变化。也许真正的需求是“一键重新订购我上一次的那一篮东西”，而那只需要一个星期就能构建。如果团队构建了整个东西而采用率很低，它就花了三分之一年的时间去学习一件本可以在两个星期之内学到的事情，而且它现在拥有一个必须被维护或被拆除的复杂子系统。

陷阱在于，孤立地看，那些功能中的每一个都是合理的。没有一种首先检验需求的方式，唯一让人感觉安全的做法就是构建顾客可能会要求的一切。

## 背景与制约因素

- **大多数产品想法在某个重要的方面是错误的。** 问题在于你能以多低的代价发现是哪一个方面。
- **顾客所陈述的偏好与他们的行为不同。** 调查和访谈会有所帮助，但当某件事情需要人们付出时间或金钱时，他们实际的做法是更强的信号。
- **构建是一种昂贵的学习方式。** 每一个功能都带有设计、实现、支持和维护的成本。
- **“最小”是令人不舒服的。** 团队和高管担心一个粗糙的产品会损害品牌，或者招来竞争对手。
- **“可行”很容易被忘记。** 一个粗糙到无法交付真正价值的东西，不会产生任何有意义的信号。
- **学习必须是可以度量的。** 如果没有一个被陈述出来的假设和阈值，任何结果都可以被粉饰为成功。

## 解决方案

把产品想法当作一组假设，找出其中最有风险的那一个，然后构建能够产生与之相关的真实客户行为的最小的东西。Ries 把这描述为“构建、度量、学习”循环：你构建一个 MVP，度量客户如何反应，了解假设是否成立，然后要么坚持，要么转向（改变战略中的某一个根本部分）。他强调的是最小化走完这个循环的总时间，而不是为了最小化而最小化产品。

参与者有：

- **假设**：显式的、可证伪的陈述，例如“在看到这个优惠的每周购物者中，至少有 8% 会在两个星期之内设置一个定期订单”。Ries 区分了价值假设（它能交付价值吗？）和增长假设（它将如何传播？）。
- **MVP**：实验本身。它可以是软件、一段视频、一个落地页，或者一个带有薄薄前端的人工服务。
- **可执行的指标**：按群组划分的、直接对应于假设的行为度量，与诸如总页面浏览量之类的虚荣指标相对。
- **决定**：坚持、转向或停止，在一个计划好的检查点上，对照实验开始之前设定的阈值作出。

一幅有用的图景来自 Henrik Kniberg 关于以增量方式造一辆汽车的画。先造一个轮子，然后是一根轴，再然后是一个底盘，直到最后都得不到任何可用的东西。先造一块滑板，然后是一辆踏板车，再然后是一辆自行车，从第一天起就给了顾客某种能载着他们移动的东西，并教会了你他们看重什么。每一步都是一个可行的产品；每一步都是学习下一件事情所需要的最小的东西。

### 它与它的邻居有何不同

一个 MVP 是在客户身上检验一个业务假设。一个[探针](../探针/)是用用完即弃的代码检验一个技术问题，不涉及客户。一颗[曳光弹](../曳光弹/)检验的是一个系统的架构能否连成一体，并且它的代码会被保留。MVP 可以使用其中任何一种，或者根本不使用代码。[a-b-测试](../a-b-测试/)比较的是一个已经存在的东西的不同变体，通常是为了优化它；一个 MVP 问的则是这个东西是否应当存在。[功能开关](../功能开关/)和[暗发布](../暗发布/)是一些交付技术，它们让把 MVP 暴露给一部分顾客以及撤回它都变得很廉价。

## 结构

```mermaid
flowchart LR
    I[Product idea] --> H[Riskiest hypothesis with threshold]
    H --> B[Build smallest viable experiment]
    B --> M[Measure customer behavior by cohort]
    M --> L{Learn: threshold met?}
    L -- yes --> P[Persevere: invest in next riskiest assumption]
    L -- no, but signal --> V[Pivot: change one strategic element]
    L -- no signal --> S[Stop]
    P --> H
    V --> H
```

循环从想法开始，但会立即缩小到一个带有数值阈值、在构建之前就被写下来的假设。实验在真实的客户身上运行，而度量会把他们分组为群组，使你比较的是同类。在检查点上，团队把结果与它所承诺的阈值进行比较，并作出三个决定中的一个。坚持并不意味着“现在就构建一切”；它意味着转向下一个最有风险的假设。

## 示例

杂货团队判断，最有风险的假设是需求。它交付了一个绿野仙踪式的 MVP：在订单确认页面上放一个“每周重复这一篮”按钮，通过一个功能开关展示给 10% 的顾客。点击它会记录这个请求并通知运营团队，由后者手工下达下一周的订单。调度引擎还不存在。

```typescript
// The experiment is defined before any code ships, including how it will be judged.
interface Hypothesis {
  id: string;
  statement: string;
  metric: "signup-rate" | "four-week-retention";
  threshold: number; // fraction, for example 0.08
  minimumSample: number;
}

export const recurringOrderHypotheses: readonly Hypothesis[] = [
  {
    id: "recurring-demand",
    statement: "At least 8% of exposed customers set up a weekly repeat within 14 days.",
    metric: "signup-rate",
    threshold: 0.08,
    minimumSample: 2_000,
  },
  {
    id: "recurring-retention",
    statement: "At least 60% of sign-ups still have an active repeat after four weeks.",
    metric: "four-week-retention",
    threshold: 0.6,
    minimumSample: 150,
  },
];

interface Toggles { isEnabled(flag: string, customerId: string): boolean }
interface Analytics { track(event: string, props: Record<string, string | number>): Promise<void> }
interface OpsInbox { createTask(title: string, details: Record<string, string>): Promise<string> }
interface RepeatRequests {
  save(r: { customerId: string; orderId: string; weekday: number; opsTaskId: string }): Promise<void>;
}

export class RecurringOrderExperiment {
  constructor(
    private readonly toggles: Toggles,
    private readonly analytics: Analytics,
    private readonly ops: OpsInbox,
    private readonly requests: RepeatRequests,
  ) {}

  shouldOffer(customerId: string): boolean {
    return this.toggles.isEnabled("mvp-recurring-orders", customerId);
  }

  async recordExposure(customerId: string, orderId: string): Promise<void> {
    await this.analytics.track("recurring_offer_shown", { customerId, orderId });
  }

  // The customer sees a confirmed weekly repeat; a person fulfills it.
  async requestRepeat(customerId: string, orderId: string, weekday: number): Promise<void> {
    const opsTaskId = await this.ops.createTask("Place weekly repeat order", {
      customerId,
      sourceOrderId: orderId,
      weekday: String(weekday),
    });
    await this.requests.save({ customerId, orderId, weekday, opsTaskId });
    await this.analytics.track("recurring_signup", { customerId, orderId, weekday });
  }
}
```

在检查点上，评估是机械式的。阈值是事先固定好的，所以团队无法说服自己接受某个结果。

```typescript
interface Observation { hypothesisId: string; sample: number; successes: number }

type Verdict =
  | { hypothesisId: string; outcome: "insufficient-data"; sample: number; needed: number }
  | { hypothesisId: string; outcome: "supported" | "refuted"; observed: number; threshold: number };

export function evaluate(hypotheses: readonly Hypothesis[], observations: Observation[]): Verdict[] {
  return hypotheses.map((h) => {
    const obs = observations.find((o) => o.hypothesisId === h.id);
    const sample = obs?.sample ?? 0;
    if (sample < h.minimumSample) {
      return { hypothesisId: h.id, outcome: "insufficient-data", sample, needed: h.minimumSample };
    }
    const observed = (obs?.successes ?? 0) / sample;
    return {
      hypothesisId: h.id,
      outcome: observed >= h.threshold ? "supported" : "refuted",
      observed: Math.round(observed * 1000) / 1000,
      threshold: h.threshold,
    };
  });
}

const verdicts = evaluate(recurringOrderHypotheses, [
  { hypothesisId: "recurring-demand", sample: 2_430, successes: 262 },
  { hypothesisId: "recurring-retention", sample: 262, successes: 121 },
]);
console.table(verdicts);
// recurring-demand: supported (0.108 >= 0.08)
// recurring-retention: refuted (0.462 < 0.6)
```

结果比一个简单的是或否更有意思。需求是真实的，但超过一半的注册者在一个月之内流失了。运营团队的退出记录显示，顾客是在跳过某些周，而不是直接取消。团队的下一个实验首先针对的是“跳过这一周”，而四个月的计划缩减为证据所支持的那些部分。在信任小的差异之前，对样本量进行一次粗略的统计检查是值得的；对于难以判断的情况，使用一次正规的显著性检验。

## 何时使用

- 你正在推出一个新产品或一个重大功能，其核心价值主张尚未在真实的客户身上得到证明。
- 完整的构建代价很高，而最大的风险是没有人想要它，而不是你无法构建它。
- 你可以接触到一部分具有代表性的真实客户，并度量他们的行为。
- 你可以陈述一个带有阈值的可证伪假设，并愿意根据一个否定的结果采取行动。
- 组织能够容忍可见的粗糙以换取学习，或者你可以用开关来限制暴露范围。

## 何时不使用

- 需求不存在疑问：监管要求、合同义务，或者逐个功能地替换一个现有的系统。在这里，风险在于交付，所以改为使用[曳光弹](../曳光弹/)和增量交付。
- 产品是安全关键的（医疗设备、航空电子、支付的正确性），在那里一个“最小”的产品可能会伤害人或者违反法律。
- 问题在于技术可行性。进行一次[探针](../探针/)。
- 你没有办法度量结果，或者没有人会接受一个“停止”的决定。一个没有真正决定的 MVP，只是一次换了一个时髦名字的软启动。
- 市场对糟糕的第一印象惩罚得如此严厉，以至于你不会得到第二次机会，例如在某些企业销售中，一次失败的试点就会让这个客户关闭。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在投入大笔预算之前从真实的行为中学习 | 一个粗糙的产品可能会让早期采用者失望，并损害品牌 |
| 避免构建没有人使用的功能 | 人工的或伪造的后端无法扩展，并且必须被替换 |
| 让成功的标准变得显式，并让决定变得诚实 | 小样本和新奇效应可能会产生误导 |
| 缩短了从想法到证据之间的循环 | “MVP”常常被误用为永久交付低质量产品的借口 |
| 让团队在改变仍然廉价的时候就可以转向 | 竞争对手可能会及早地看到并复制一个想法 |

核心矛盾就在名字之中：“最小”和“可行”朝着相反的方向拉扯。太最小了，顾客体验到的价值就不足以让他们的行为具有任何意义；一个平淡的结果告诉你的是这个粗糙的实验，而不是这个想法。太可行了，你就是用困难的方式构建了完整的产品。解决的方式是问自己：为了公平地检验最有风险的那个假设，顾客必须体验到什么，然后砍掉其他的一切。然后在事后保持诚实：一个奏效了的 MVP 是正确地进行构建的理由，而不是一个可以不断修修补补的基础。

## 实现要点

- **先写下假设和阈值。** 在发布之前，把它们放在工单、代码或一个实验登记表中。
- **优先考虑行为而不是意见。** 注册、付款、留存和重复使用胜过调查的回答。
- **使用群组。** 比较在同一时间、同样条件下接触到实验的顾客；汇总的总数会隐藏趋势。
- **限制暴露范围，并计划好退出。** 使用一个[功能开关](../功能开关/)或[暗发布](../暗发布/)来限制受众，并干净地移除实验。
- **为成功做好计划。** 如果运营团队是手工完成订单的，就事先决定多大的注册量会迫使你停止实验或进行自动化。
- **不要打磨。** 超出假设范围的额外功能就是[镀金](../镀金/)，会模糊信号。
- **先在自己身上试一试。** [自产自用](../自产自用/)能在顾客之前发现令人尴尬的失败，但你的同事并不是你的市场。

## 已知应用

- *The Lean Startup* 描述了 Dropbox 早期的讲解视频，它在产品被广泛提供之前就吸引了一大波测试版注册；以及 Zappos 的创始人 Nick Swinmurn 在本地商店里拍摄鞋子的照片，以检验人们是否会在网上买鞋。
- 同一本书还描述了 Food on the Table，它在实现自动化之前，通过一种人工运行的礼宾式服务来服务它的第一批客户。

## 相关模式

- [探针](../探针/)：回答技术问题；一个 MVP 回答的是市场问题。
- [曳光弹](../曳光弹/)：一条被保留下来、用于检验技术契合度的端到端路径；常常是一个 MVP 验证了需求之后的下一步。
- [a-b-测试](../a-b-测试/)：在某样东西存在之后比较它的变体；一个 MVP 决定的是它是否应当存在。
- [功能开关](../功能开关/)：限制谁能看到实验，并让撤回变得轻而易举。
- [暗发布](../暗发布/)：在不暴露一个新功能的情况下演练它的后端，在一个 MVP 变得可见之前很有用。
- [镀金](../镀金/)：添加未经要求的打磨的反模式，它会让一个 MVP 膨胀。
- [你不会需要它](../你不会需要它/)：只构建证据所支持的东西在代码层面上的近亲。
- [自产自用](../自产自用/)：一个粗糙产品的内部第一批受众。

## 参考文献与延伸阅读

- Eric Ries，*The Lean Startup: How Today's Entrepreneurs Use Continuous Innovation to Create Radically Successful Businesses*，Crown Business，2011 年。
- Eric Ries，“Minimum Viable Product: a guide”，Startup Lessons Learned，2009 年。<http://www.startuplessonslearned.com/2009/08/minimum-viable-product-guide.html>
- Steve Blank，*The Four Steps to the Epiphany: Successful Strategies for Products that Win*，2005 年。精益创业所依据的客户开发方法。
- Ash Maurya，*Running Lean: Iterate from Plan A to a Plan That Works*，第 2 版，O'Reilly，2012 年。
- Henrik Kniberg，“Making sense of MVP (Minimum Viable Product) and why I prefer Earliest Testable/Usable/Lovable”，Crisp 博客，2016 年。<https://blog.crisp.se/2016/01/25/henrikkniberg/making-sense-of-mvp>
- Agile Alliance，“Minimum Viable Product (MVP)”，Agile Glossary。<https://agilealliance.org/glossary/mvp/>
- Wikipedia，“Minimum viable product”。<https://en.wikipedia.org/wiki/Minimum_viable_product>
- Wikipedia，“Lean startup”。<https://en.wikipedia.org/wiki/Lean_startup>
