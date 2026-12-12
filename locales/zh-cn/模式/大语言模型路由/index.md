---
title: 大语言模型路由
slug: 大语言模型路由
category: ai-and-ml
kind: pattern
summary: 首先对每一个输入进行分类，然后把它发送到最适合那一类输入的提示、工具集或模型。
aliases:
  - 路由工作流
  - 模型路由
  - 意图路由
  - Routing Workflow
  - Model Routing
  - Intent Routing
tags:
  - llm
  - workflows
  - classification
  - cost-optimization
related:
  - 提示链
  - 基于内容的路由器
  - 策略模式
  - 级联
  - 增强型大语言模型
  - 编排者-工作者
  - 结构化输出
  - 回退
---
# 大语言模型路由

## 概要

大语言模型路由在你的模型调用之前放置一个分类步骤。一个路由器（一个小模型、一个嵌入分类器，或者普通的规则）判断它所面对的是哪一类输入，然后这个输入会由一条专门针对那一类输入的下游路径来处理：它自己的提示、它自己的工具，或者一个更便宜或更强的模型。把“这是什么？”与“我该如何处理它？”分开，让每一条路径都可以被调优，而不会降低其他路径的表现。

## 别名

路由工作流（Routing Workflow）、模型路由（Model Routing，当各条路径主要在模型上有所不同时）、意图路由（Intent Routing，在对话系统中）。

## 意图

通过事先识别出不同的类别，并把每一类分派给一个针对它进行了优化的处理程序，来良好地处理一个混杂的输入流，使改进一个类别永远不会悄悄地破坏另一个类别，并且只在需要的地方花费昂贵的能力。

## 问题

一家软件公司的支持收件箱每天收到大约 8,000 条消息。大约一半是密码和登录问题，四分之一是账单问题，有一些是缺陷报告，还有少数是必须在一个小时之内送达人工处理的法律或安全事务。

团队一开始用一个提示处理一切，运行在他们能力最强的模型上。它是可行的，但成本很高，因为一封重置密码的回复并不需要一个前沿模型。更糟糕的是，每一项改进都会与别的东西相冲突。为账单添加详细的退款规则，会让模型开始向报告缺陷的人提供退款。为缺陷添加“询问复现步骤”，会让它去向一位被锁在账户之外的用户索要复现步骤。这个提示变成了一长串杂乱的“如果用户询问的是 X，那么……”条款，而模型有时会遵循其中的一些。

这些类别是真实存在的、彼此不同的，而每一类都需要不同的指令、工具和模型质量。一个提示无法同时把它们全都服务好。

## 背景与制约因素

- **输入可以分为不同的类别。** 每一个类别都有不同的指令、知识和工具。
- **指令会相互干扰。** 为一个类别优化一个共享的提示，会降低在其他类别上的表现。
- **能力是要花钱的。** 强大的模型更慢也更贵；许多输入对于一个小模型来说已经足够简单了。
- **分类可能会出错。** 一个被错误路由的输入，会得到一个针对错误问题的自信回答。
- **有些类别是高风险的。** 安全报告或法律威胁绝不能被自动处理，即使分类器并不确定。
- **路由会增加一跳。** 分类器的延迟和成本位于每一个请求之前。

## 解决方案

把工作拆分为一个路由器和一组路由。

参与者有：

- **路由器**：把输入分类到一组固定类别中的一个。它可以是一次受[结构化输出](../结构化输出/)约束的大语言模型调用、一个在标注样本上训练出来的传统[统计分类器](https://en.wikipedia.org/wiki/Statistical_classification)、一次嵌入相似度查找，或者简单的规则。它应当在标签之外同时返回一个置信度或理由。
- **路由**：下游的处理程序，每一个类别一个。每一个通常都是一个带有它自己的系统提示、工具、检索索引和模型选择的[增强型大语言模型](../增强型大语言模型/)，或者是一个[提示链](../提示链/)工作流，或者是一条非大语言模型的路径，例如一个人工队列。
- **策略**：把一次分类转化为一个决定的规则，包括置信度阈值、针对未知输入的默认路由，以及迫使某些类别交给人工处理的覆盖规则。

有两种常见的类型。**任务路由**把不同种类的请求发送到不同的提示和工具（账单与技术支持）。**模型路由**把简单的请求发送到一个小而快的模型，把困难的请求发送到一个大模型；诸如 RouteLLM 和 FrugalGPT 之类的研究表明，这可以大幅地削减成本，同时让质量保持在接近始终使用最强模型的水平。

大语言模型路由是消息传递中的[基于内容的路由器](../基于内容的路由器/)的一种特化：路由决定取决于消息的内容。区别在于，这里的内容是自然语言，所以路由器本身就是概率性的，并且像任何其他模型一样，需要阈值、后备方案和评估。它也类似于[策略模式](../策略模式/)，不同之处在于是一个模型而不是调用者来挑选策略。不要把它与[级联](../级联/)混淆，后者先尝试一个便宜的模型，只有当它的答案不够好时才向上升级；而一个路由器在任何处理程序运行之前就作出了决定。

## 结构

```mermaid
flowchart LR
    In[Support message] --> R{Router}
    R -- account_access --> A[Account route: small model + reset tool]
    R -- billing --> B[Billing route: large model + invoices tool]
    R -- bug_report --> C[Bug route: chain that files a ticket]
    R -- security_or_legal --> H[Human queue]
    R -- low confidence --> D[General route: large model]
    A --> Out[Reply]
    B --> Out
    C --> Out
    D --> Out
```

路由器读取消息，并返回一个类别、一个置信度和一行理由。策略首先应用覆盖规则（安全和法律事务总是交给人），然后是置信度阈值，再然后分派到相应的路由。每一条路由都拥有自己的提示和工具，并且永远不会看到为其他路由编写的指令。

## 示例

路由器使用一个小模型，并要求严格的 JSON 回复。路由被注册在一个以类别为键的映射中，所以添加一个类别是一项会在编译时得到检查的修改。

```typescript
interface ModelClient {
  complete(req: { model: string; system: string; prompt: string; json?: boolean }): Promise<string>;
}

const CATEGORIES = ["account_access", "billing", "bug_report", "security_or_legal", "other"] as const;
type Category = (typeof CATEGORIES)[number];

interface Classification { category: Category; confidence: number; reason: string }

interface SupportMessage { id: string; customerId: string; subject: string; body: string }
type RouteResult = { kind: "reply"; text: string } | { kind: "escalated"; queue: string };
type Route = (message: SupportMessage) => Promise<RouteResult>;

const ROUTER_SYSTEM = [
  "Classify the support message into exactly one category:",
  "account_access: login, password, two-factor, locked accounts.",
  "billing: invoices, charges, refunds, plan changes.",
  "bug_report: the product behaves incorrectly.",
  "security_or_legal: vulnerabilities, data breaches, legal threats, law enforcement.",
  "other: anything else.",
  'Reply with JSON: {"category": string, "confidence": number between 0 and 1, "reason": string}.',
].join("\n");

export class SupportRouter {
  constructor(
    private readonly model: ModelClient,
    private readonly routes: Record<Category, Route>,
    private readonly fallback: Route,
    private readonly minConfidence = 0.7,
    private readonly onRouted: (id: string, c: Classification, routed: string) => void = () => {},
  ) {}

  async classify(message: SupportMessage): Promise<Classification> {
    const raw = await this.model.complete({
      model: "small-fast",
      system: ROUTER_SYSTEM,
      prompt: `Subject: ${message.subject}\n\n${message.body.slice(0, 4000)}`,
      json: true,
    });
    try {
      const parsed = JSON.parse(raw) as Partial<Classification>;
      const category = CATEGORIES.find((c) => c === parsed.category) ?? "other";
      const confidence = typeof parsed.confidence === "number" ? Math.min(1, Math.max(0, parsed.confidence)) : 0;
      return { category, confidence, reason: String(parsed.reason ?? "") };
    } catch {
      return { category: "other", confidence: 0, reason: "unparseable router output" };
    }
  }

  async handle(message: SupportMessage): Promise<RouteResult> {
    // Cheap keyword override runs before the model: some risks are not worth a probabilistic call.
    if (/\b(breach|subpoena|vulnerability|lawsuit)\b/i.test(message.body)) {
      this.onRouted(message.id, { category: "security_or_legal", confidence: 1, reason: "keyword" }, "security_or_legal");
      return this.routes.security_or_legal(message);
    }

    const c = await this.classify(message);
    const routed = c.category === "security_or_legal" || c.confidence >= this.minConfidence ? c.category : "fallback";
    this.onRouted(message.id, c, routed);
    return routed === "fallback" ? this.fallback(message) : this.routes[c.category](message);
  }
}
```

接上各条路由。每一条路由都可以自由地使用不同的模型、提示和工具集。

```typescript
declare const model: ModelClient;
declare function lookupInvoices(customerId: string): Promise<string>;
declare function fileBugTicket(message: SupportMessage, summary: string): Promise<string>;
declare function enqueueForHumans(queue: string, message: SupportMessage): Promise<void>;
declare const metrics: { increment(name: string, tags: Record<string, string>): void };

const reply = (text: string): RouteResult => ({ kind: "reply", text });

const routes: Record<Category, Route> = {
  account_access: async (m) => reply(await model.complete({
    model: "small-fast",
    system: "You help users regain account access. Link to the reset page; never ask for passwords.",
    prompt: m.body,
  })),
  billing: async (m) => reply(await model.complete({
    model: "large-careful",
    system: "You answer billing questions using only the invoice data provided. Refunds over $100 need approval; say so.",
    prompt: `Invoices:\n${await lookupInvoices(m.customerId)}\n\nMessage:\n${m.body}`,
  })),
  bug_report: async (m) => {
    const summary = await model.complete({ model: "small-fast", system: "Summarize this bug report in three lines.", prompt: m.body });
    const ticket = await fileBugTicket(m, summary);
    return reply(`Thanks for the report. We filed it as ${ticket} and will update you there.`);
  },
  security_or_legal: async (m) => {
    await enqueueForHumans("security-legal", m);
    return { kind: "escalated", queue: "security-legal" };
  },
  other: async (m) => reply(await model.complete({ model: "large-careful", system: "You are a helpful support agent.", prompt: m.body })),
};

const router = new SupportRouter(model, routes, routes.other, 0.7, (id, c, routed) =>
  metrics.increment("support.routed", { category: c.category, routed }),
);

const result = await router.handle({
  id: "msg_501",
  customerId: "cust_77",
  subject: "Charged twice",
  body: "My card was charged twice for the Pro plan this month.",
});
console.log(result);
```

使用 `Record<Category, Route>` 意味着，如果某个类别缺少一条路由，编译器就会拒绝构建。路由器的指标同时标记了被预测的类别和实际采用的路由，这正是你在调整阈值时要观察的东西。

## 何时使用

- 输入可以分为需要明显不同的指令、工具或知识的类别。
- 一个单一的提示已经积累了相互干扰的条件性指令。
- 许多请求很简单，一个较小的模型就能处理它们，所以路由可以削减成本和延迟。
- 有些类别必须完全绕过自动化，而你需要一道可靠的关卡来把它们分流出去。
- 分类可以做得很准确，无论是通过一个模型，还是通过一个在你的历史数据上训练出来的传统分类器。

## 何时不使用

- 所有的输入都需要同样的处理。一个路由器会增加一跳和一种故障模式，却没有任何好处。
- 类别之间重叠得太多，以至于路由器无法可靠地区分它们；你会把时间都花在调试错误路由上。
- 一个输入同时需要好几个处理程序（一条既是账单问题又是缺陷报告的消息）。使用[编排者-工作者](../编排者-工作者/)或[分段与投票](../分段与投票/)来覆盖多个方面。
- 你无法在尝试之前判断难度。一个在输出质量低时向上升级的[级联](../级联/)，可能比事先预测难度更合适。
- 请求量足够低，以至于始终使用最强的模型比构建和维护路由器的成本还要低。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一条路由都有一个聚焦的提示，所以调优其中一条不会破坏其他的路由 | 错误分类会把输入发送给一个自信却错误的处理程序 |
| 廉价的输入交给廉价的模型，常常能大幅节省成本 | 给每一个请求增加了一次分类调用（延迟和成本） |
| 可以强制把高风险的类别交给人工处理 | 需要版本化和评估更多的提示、模型和路由 |
| 清晰的类别标签改善了分析和报告 | 随着产品和用户的变化，类别的边界会发生漂移 |
| 各条路由可以由不同的团队开发和拥有 | 跨越多个类别的请求不太适合 |

核心矛盾在于专门化与错误路由之间。更多、更细的路由会给每一个处理程序一个更精准的提示，但更多的边界意味着分类器有更多出错的地方，而一条错误的路由常常会产生一个精致的、文不对题的答案，比一个泛泛的答案更难被发现。让类别集合保持很小，在标注数据上按类别度量路由器的[精确率和召回率](https://en.wikipedia.org/wiki/Precision_and_recall)，并给不确定的输入一条有能力的通用路由，而不是一个最佳猜测。

## 实现要点

- **始终要有一个默认路由。** 未知的和低置信度的输入需要一个安全的、通用的处理程序。把它与一个应对路由器故障和超时的[回退](../回退/)配合起来。
- **不要盲目地信任自我报告的置信度。** 模型报告的置信度校准得很差。根据标注数据来校准阈值，或者在可能时使用对数概率或一个训练好的分类器。
- **覆盖规则放在模型之前。** 针对高风险情况的廉价的确定性规则，比任何分类器都更可靠。
- **记录类别、置信度和路由。** 每周抽样检查错误路由，并把它们加入路由器的评估集。
- **考虑非大语言模型的路由器。** 一旦你有了标注数据，一个嵌入最近邻查找或者一个经过微调的小分类器，常常比提示一个模型更快、更便宜，也更稳定。
- **让路由可以交还。** 一条发现自己收到了错误种类输入的路由，应当能够返回“不归我管”并触发后备方案，而不是即兴发挥。

## 已知应用

- Anthropic 的“Building effective agents”描述了针对客户服务查询（一般问题、退款、技术支持）的路由，以及把简单的问题发送给较小的模型、把困难的问题发送给能力更强的模型的做法。
- RouteLLM 来自 LMSYS 及其合作者，是一个开源框架，它使用偏好数据训练在一个强模型和一个弱模型之间进行选择的路由器。
- FrugalGPT 研究了大语言模型级联以及相关的策略，以在达到最强单一模型质量的同时削减成本。
- 好几个模型网关和 API 聚合服务提供了自动模型选择，根据预测的难度或成本把每一个提示路由到一个模型。

## 相关模式

- [基于内容的路由器](../基于内容的路由器/)：这个模式所特化的消息传递模式；大语言模型路由用一个概率性的分类器取代了规则。
- [策略模式](../策略模式/)：每一条路由都是一个策略；路由器在运行时选择其中之一。
- [级联](../级联/)：先尝试廉价的方案，事后再向上升级，而路由是事先作出决定。
- [提示链](../提示链/)：路由常常是一个链的第一个步骤，而每一条路由本身也可能是一个链。
- [增强型大语言模型](../增强型大语言模型/)：每一条路由通常所使用的构件。
- [编排者-工作者](../编排者-工作者/)：当一个输入需要好几个处理程序而不是一个时使用。
- [结构化输出](../结构化输出/)：让路由器的回复保持可以解析，并让它的标签保持在允许的集合之内。
- [回退](../回退/)：针对不确定的或失败的分类的默认路由。

## 参考文献与延伸阅读

- Erik Schluntz 和 Barry Zhang，“Building effective agents”，Anthropic Engineering，2024 年 12 月。<https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic，GitHub 上的 claude-cookbooks 代码仓库，“patterns/agents”目录，其中包括一个路由示例。<https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Isaac Ong 等，“RouteLLM: Learning to Route LLMs with Preference Data”，2024 年。<https://arxiv.org/abs/2406.18665>
- Lingjiao Chen、Matei Zaharia 和 James Zou，“FrugalGPT: How to Use Large Language Models While Reducing Cost and Improving Performance”，2023 年。<https://arxiv.org/abs/2305.05176>
- Yongliang Shen 等，“HuggingGPT: Solving AI Tasks with ChatGPT and its Friends in Hugging Face”，NeurIPS 2023。使用一个模型为子任务挑选专门的模型。<https://arxiv.org/abs/2303.17580>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年。参见“Content-Based Router”。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/ContentBasedRouter.html>
- Microsoft，“AI agent orchestration patterns”，Azure Architecture Center。涵盖了交接编排，这是在智能体之间进行路由的一种相关形式。<https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns>
- Chip Huyen，*AI Engineering: Building Applications with Foundation Models*，O'Reilly Media，2025 年。
