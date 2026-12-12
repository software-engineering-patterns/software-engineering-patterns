---
title: 智能体检索
slug: 智能体检索
category: ai-and-ml
kind: pattern
summary: 让一个语言模型自己驱动检索，决定是否搜索、使用哪些来源和查询、结果是否足够，以及何时再次搜索。
aliases:
  - 智能体 RAG
  - 迭代检索
  - 主动检索
  - Agentic RAG
  - Iterative Retrieval
  - Active Retrieval
tags:
  - llm
  - retrieval
  - agents
  - search
related:
  - 检索增强生成
  - 自主智能体
  - react
  - 工具使用
  - 反思
  - 大语言模型路由
  - 上下文窗口管理
---
# 智能体检索

## 概要

智能体检索让一个[大语言模型](https://en.wikipedia.org/wiki/Large_language_model)（LLM）负责搜索过程。它不再是一次固定的“嵌入问题、获取排名靠前的段落、作出回答”的过程，而是由模型把问题分解为子查询，选择要搜索哪些来源，判断结果是否真的回答了问题，并在没有回答时用更好的查询再次搜索。它用额外的延迟和成本，换取对一次搜索无法处理的问题的回答。

## 别名

智能体 RAG（agentic RAG）、迭代检索（iterative retrieval）、主动检索（active retrieval）。研究中的变体包括 Self-RAG、Corrective RAG、FLARE 和 IRCoT，每一个都是关于何时以及如何检索的一种不同策略。

## 意图

通过让模型规划、评判并重复它自己的检索，直到它在一个预算之内拥有足够的证据为止，从庞大的或异构的语料库中回答复杂的、由多个部分组成的或表述模糊的问题。

## 问题

一个工程组织把发布说明、事故报告、事后复盘和运行手册保存在三个不同的系统中。一位值班工程师问内部助手：“在 3.14 版本发布之后，结账的 p99 延迟翻了一番。这种情况以前发生过吗，是什么修复了它？”

一条经典的[检索增强生成](../检索增强生成/)流水线会对整句话进行嵌入，并拉取排名前六的分块。它得到了 3.14 的发布说明，以及一份关于延迟仪表盘的通用运行手册。它没有得到八个月前的那份事后复盘，因为那份文档从未提到过“3.14”；它谈论的是支付客户端中的一次连接池修改，那次修改是在 3.6 中发布的。找到它需要两跳：首先从 3.14 的发布说明中得知支付客户端再次被升级了，然后在事故历史中搜索“支付客户端 连接池 延迟”。一个一次性的检索器无法进行第二跳，因为在读到第一跳的结果之前，它并不知道需要第二跳。

更糟糕的是，这条流水线无论如何都会作出回答。在上下文中有六个关系松散的分块的情况下，模型给出了一个自信的、泛泛的回答，内容是检查仪表盘和进行回滚。

## 背景与制约因素

- **有些问题是多跳的。** 第二步的查询取决于第一步找到了什么。
- **问题的表述与文档不同。** 用户问的是症状；文档描述的是原因。
- **知识分布在多个来源之中**，它们有不同的搜索接口：一个向量索引、一个工单系统、一个代码搜索。
- **检索到的段落常常是无关的。** 前 k 个结果总是会返回 k 个结果，无论其中是否有好的结果。
- **大多数问题是简单的。** 为每一个问题都付出一个迭代循环的代价，会浪费金钱和时间。
- **延迟预算是真实存在的。** 一个支持聊天可以等上几秒钟；一个自动补全框则不能。

## 解决方案

把检索作为一组行动交给模型，并把它包装在一个带有显式判断步骤的循环之中：

1. **决定是否检索。** 有些问题根本不需要搜索；Self-RAG 训练模型显式地作出这个判断。
2. **规划查询。** 把问题分解为子问题，为每一个子问题编写有针对性的查询，并为每一个查询选择一个来源（应用于索引的[大语言模型路由](../大语言模型路由/)）。
3. **从选定的来源中检索**，在查询相互独立的地方并行进行。
4. **为证据评分。** 让模型（或者一个更便宜的分类器）判断每一个段落是否相关，并判断收集到的证据是否回答了问题。
5. **迭代或停止。** 如果证据不足，就根据已经找到的东西以及还缺少的东西编写新的查询。当证据足够或者预算耗尽时停止。
6. **根据证据作出回答**，引用段落，并说明哪些东西没能找到。

参与者有：

- **规划者**：把问题以及迄今为止的证据转化为下一组查询。
- **检索器**：针对每一个来源（向量、关键词、结构化）的搜索工具。
- **评分者**：过滤段落，并决定证据是否足够。Corrective RAG（CRAG）在这里使用了一个单独的轻量级评估器。
- **证据存储**：跨轮次收集到的、去除了重复的相关段落。
- **生成器**：根据证据存储撰写最终的、带有引用的答案。
- **控制器**：循环本身、它的预算以及它的停止规则。

你可以用两种方式构建它。作为一个*受控的工作流*，你的代码固定各个阶段（规划、检索、评分、决定），而由模型填写每一个阶段；这是可预测的，也很容易评估。作为一个*使用工具的智能体*，你把搜索工具暴露给一个[自主智能体](../自主智能体/)，并让它自由地调用这些工具，通常是在一个[ReAct](../react/)循环中；这更灵活，也更不可预测。示例使用的是受控的形式。

## 结构

```mermaid
flowchart TD
    Q[Question] --> Plan[Plan sub-queries and sources]
    Plan --> Ret[Retrieve in parallel]
    Ret --> Grade[Grade passages, keep relevant]
    Grade --> Ev[(Evidence)]
    Ev --> Suff{Enough to answer?}
    Suff -->|no, budget left| Plan
    Suff -->|yes| Gen[Generate cited answer]
    Suff -->|no, budget spent| Partial[Answer with stated gaps]
```

每一轮都会把迄今为止收集到的证据反馈到规划中，使后面的查询可以使用之前发现的名称、版本和术语。充分性检查是这个模式的核心：正是它让系统在需要时可以进行第二跳，而在不需要时在一跳之后就停止。

## 示例

一个针对三个工程来源的受控智能体检索循环。模型为规划和评分返回结构化的 JSON；代码拥有循环和预算。

```typescript
type Source = "release_notes" | "incidents" | "runbooks";

interface Passage { id: string; source: Source; title: string; url: string; text: string }
interface Retriever { search(query: string, k: number): Promise<Passage[]> }

interface Llm {
  json<T>(system: string, user: string, schemaHint: string): Promise<T>;
  text(system: string, user: string): Promise<string>;
}

interface Plan { queries: { source: Source; query: string }[] }
interface Grade { relevantIds: string[]; sufficient: boolean; missing: string }

export interface ResearchAnswer {
  answer: string;
  citations: Passage[];
  rounds: number;
  complete: boolean;
}

export class AgenticRetriever {
  constructor(
    private readonly llm: Llm,
    private readonly retrievers: Record<Source, Retriever>,
    private readonly maxRounds = 3,
    private readonly maxQueriesPerRound = 4,
  ) {}

  async ask(question: string): Promise<ResearchAnswer> {
    const evidence = new Map<string, Passage>();
    const tried = new Set<string>();
    let missing = "everything";
    let sufficient = false;
    let round = 0;

    while (round < this.maxRounds && !sufficient) {
      round++;
      const plan = await this.llm.json<Plan>(
        "You plan searches over an engineering knowledge base. Sources: release_notes (what shipped in each version), " +
          "incidents (incident reports and postmortems), runbooks (operational procedures). " +
          "Write short keyword-rich queries. Use names and versions found in the evidence. Do not repeat earlier queries.",
        `Question: ${question}\nStill missing: ${missing}\nEarlier queries: ${[...tried].join(" | ") || "none"}\n` +
          `Evidence so far:\n${this.render(evidence)}`,
        '{"queries":[{"source":"incidents","query":"..."}]}',
      );

      const fresh = plan.queries
        .filter((q) => !tried.has(`${q.source}:${q.query}`))
        .slice(0, this.maxQueriesPerRound);
      if (fresh.length === 0) break; // the planner has run out of ideas
      fresh.forEach((q) => tried.add(`${q.source}:${q.query}`));

      const results = (await Promise.all(fresh.map((q) => this.retrievers[q.source].search(q.query, 5)))).flat();
      const candidates = results.filter((p) => !evidence.has(p.id));

      const grade = await this.llm.json<Grade>(
        "You judge search results. Keep only passages that help answer the question. " +
          "Then decide whether the kept evidence plus earlier evidence is sufficient for a specific, sourced answer.",
        `Question: ${question}\nEarlier evidence:\n${this.render(evidence)}\nNew candidates:\n` +
          candidates.map((p) => `<${p.id}> ${p.title}\n${p.text.slice(0, 800)}`).join("\n\n"),
        '{"relevantIds":["..."],"sufficient":false,"missing":"what is still unknown"}',
      );

      const keep = new Set(grade.relevantIds);
      for (const p of candidates) if (keep.has(p.id)) evidence.set(p.id, p);
      sufficient = grade.sufficient && evidence.size > 0;
      missing = grade.missing;
    }

    const citations = [...evidence.values()];
    const answer = await this.llm.text(
      "Answer for an on-call engineer using only the evidence. Cite passages like <id>. " +
        (sufficient ? "" : "The evidence is incomplete: state clearly what you could not confirm."),
      `Question: ${question}\nEvidence:\n${this.render(evidence)}`,
    );
    return { answer, citations, rounds: round, complete: sufficient };
  }

  private render(evidence: Map<string, Passage>): string {
    if (evidence.size === 0) return "(none)";
    return [...evidence.values()].map((p) => `<${p.id}> [${p.source}] ${p.title}\n${p.text.slice(0, 1_200)}`).join("\n\n");
  }
}
```

使用它：

```typescript
declare const llm: Llm;
declare const releaseNotesIndex: Retriever;
declare const incidentIndex: Retriever;
declare const runbookIndex: Retriever;

const researcher = new AgenticRetriever(llm, {
  release_notes: releaseNotesIndex,
  incidents: incidentIndex,
  runbooks: runbookIndex,
});

const result = await researcher.ask("Checkout p99 latency doubled after release 3.14. Has this happened before, and what fixed it?");
console.log(`${result.complete ? "Answer" : "Partial answer"} after ${result.rounds} round(s):\n${result.answer}`);
result.citations.forEach((c) => console.log(`  <${c.id}> ${c.title} ${c.url}`));
```

在第一轮中，规划者在发布说明中搜索“3.14”，并在事故中搜索“结账 延迟”。评分者保留了提到一次支付客户端升级的 3.14 发布说明，并报告历史记录仍然缺失。在第二轮中，现在已经知道了支付客户端的规划者，在事故中搜索“支付客户端 连接池 延迟”，并找到了那份旧的事后复盘。评分者宣布证据已经足够，于是循环以一个同时引用了两份文档的答案结束。

## 何时使用

- 问题常常需要不止一跳，后面的搜索依赖于前面的搜索找到了什么。
- 知识分布在好几个具有不同搜索接口的来源之中，而正确的来源取决于问题。
- 用户用自己的话（症状、目标）来提问，而文档使用的是不同的词汇（原因、内部名称）。
- 一个错误的或泛泛的答案代价高到足以证明多花几秒钟和一些令牌是值得的，例如在研究、诊断、尽职调查和分析工具中。
- 你已经在真实的问题上度量过经典的 RAG，并发现它的失败是检索的失败，而不是生成的失败。

## 何时不使用

- 大多数问题都是一次搜索就能回答的简单查询。使用[检索增强生成](../检索增强生成/)，或许只把困难的问题路由到智能体路径上。
- 延迟必须很低并且可以预测，例如在输入提示、语音或高流量的聊天中。
- 语料库足够小，可以直接放进上下文窗口中。
- 你无法评估检索的质量。没有一个测试集，你就无法判断额外的轮次是有帮助的，还是只是在花钱。
- 这项任务实际上是一个行动工作流，而不是一个研究问题。使用一个通用的[自主智能体](../自主智能体/)，把搜索作为它的工具之一。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 回答一次性检索所遗漏的多跳问题 | 每个问题需要好几次模型调用：更高的延迟和成本 |
| 过滤掉无关的段落，而不是把它们喂给生成器 | 评分者可能会错误地拒绝好的证据或接受坏的证据 |
| 可以基于一次显式的充分性检查说出“我找不到 X” | 行为在不同的运行之间会有差异；更难测试 |
| 把每一个子查询路由到最合适的来源 | 更多的活动部件：需要调优的规划者、评分者、预算和停止规则 |
| 在学到语料库的词汇时，相应地调整查询 | 如果没有一个严格的预算，可能会在无法回答的问题上陷入循环 |

核心矛盾在于彻底性与成本之间。每多一轮都可能找到让答案变得正确的那个段落，而无论它是否找到了任何东西，每一轮都会增加几秒钟和若干次模型调用。充分性判断决定了你最终落在哪里：一个严格的评分者会产生更多的轮次和更好的答案，一个宽松的评分者则会提前停止。在一个标注好的问题集上对它进行调优，严格地限制轮次，并考虑用一个路由器把简单的问题送到一次性路径上。

## 实现要点

- **按照难度进行路由。** 一个廉价的分类器或者第一次规划调用可以判定一个问题只需要一次搜索；对于这些问题跳过循环。
- **用更便宜的模型进行评分。** 相关性评分是一项狭窄的分类任务。一个小模型或者一个重排序器常常能以一小部分的成本把它做好。
- **对查询和段落去重。** 跟踪已经尝试过什么以及证据中已经有什么，使循环无法重复自己。
- **把发现的术语反馈到规划中。** 第二跳之所以可行，是因为规划者看到了证据。给它展示标题和关键片段，而不仅仅是 ID。
- **限制上下文。** 证据每一轮都在增长；截断段落，并给证据存储设定上限（参见[上下文窗口管理](../上下文窗口管理/)）。
- **并行地运行相互独立的查询。** 每一轮进行一次规划，在轮次之内并行地进行检索，让延迟接近于轮数乘以一次搜索，而不是查询数乘以一次搜索。
- **记录每一轮。** 存储计划、查询、结果和评分。大多数质量问题会表现为某一轮中的一个糟糕的查询或一个错误的评分。
- **按阶段进行评估。** 度量最终答案的质量，也度量每一轮的检索召回率以及评分者的精确率。复用你的 RAG 系统的测试集。
- **检查生成器的论断。** 在生成之后进行一次[反思](../反思/)或评审步骤，可以验证每一个论断是否得到了被引用证据的支持，而这也正是 Self-RAG 的评审令牌所做的事情。

## 已知应用

- Self-RAG 训练一个模型发出特殊的反思令牌，用来决定何时进行检索，以及检索到的段落和生成的论断是否相关、是否得到了支持。
- Corrective RAG 增加了一个检索评估器，当检索到的文档看起来很差时，它会触发网络搜索或查询改写。
- FLARE 在生成过程中主动地进行检索，每当模型即将生成的句子中有低置信度的令牌时，就发出一次新的搜索。
- Microsoft 的 Azure AI Search 提供了一项“智能体检索”功能，在其中一个模型规划子查询，并行地运行它们，并合并结果。
- 好几家 AI 供应商的“深度研究”功能会运行长时间的、多轮次的搜索循环，以产出带有引用的报告。

## 相关模式

- [检索增强生成](../检索增强生成/)：一次性的基线；智能体检索把它包装在一个带有判断的循环之中。
- [自主智能体](../自主智能体/)：通用的循环；智能体检索是一个专门用于收集证据的智能体。
- [ReAct](../react/)：交织的推理与搜索行动，这是最初的多跳问答场景。
- [工具使用](../工具使用/)：在使用智能体形式时搜索工具的暴露方式。
- [反思](../反思/)：对草稿的评审；这个模式中的评分者就是应用于证据的反思。
- [大语言模型路由](../大语言模型路由/)：为每一个子查询选择一个来源，或者在一次性路径与智能体路径之间作出选择。
- [上下文窗口管理](../上下文窗口管理/)：让累积起来的证据保持在预算之内。

## 参考文献与延伸阅读

- Akari Asai、Zeqiu Wu、Yizhong Wang、Avirup Sil 和 Hannaneh Hajishirzi，“Self-RAG: Learning to Retrieve, Generate, and Critique through Self-Reflection”，ICLR 2024。<https://arxiv.org/abs/2310.11511>
- Shi-Qi Yan、Jia-Chen Gu、Yun Zhu 和 Zhen-Hua Ling，“Corrective Retrieval Augmented Generation”，2024 年。<https://arxiv.org/abs/2401.15884>
- Zhengbao Jiang 及其同事，“Active Retrieval Augmented Generation”（FLARE），EMNLP 2023。<https://arxiv.org/abs/2305.06983>
- Harsh Trivedi、Niranjan Balasubramanian、Tushar Khot 和 Ashish Sabharwal，“Interleaving Retrieval with Chain-of-Thought Reasoning for Knowledge-Intensive Multi-Step Questions”（IRCoT），ACL 2023。<https://arxiv.org/abs/2212.10509>
- Ofir Press 及其同事，“Measuring and Narrowing the Compositionality Gap in Language Models”（Self-Ask），Findings of EMNLP 2023。<https://arxiv.org/abs/2210.03350>
- Shunyu Yao 及其同事，“ReAct: Synergizing Reasoning and Acting in Language Models”，ICLR 2023。<https://arxiv.org/abs/2210.03629>
- Microsoft，“Agentic retrieval in Azure AI Search”，Microsoft Learn。<https://learn.microsoft.com/en-us/azure/search/agentic-retrieval-overview>
- Patrick Lewis 及其同事，“Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks”，NeurIPS 2020。<https://arxiv.org/abs/2005.11401>
