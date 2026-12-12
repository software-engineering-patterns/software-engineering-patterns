---
title: 检索增强生成
slug: 检索增强生成
category: ai-and-ml
kind: pattern
summary: 在一个语言模型作出回答之前，先在你自己的文档中搜索相关的段落，并把它们放进提示中，使答案立足于当前的来源，并且可以引用它们。
aliases:
  - RAG
  - 有据生成
  - Grounded Generation
tags:
  - llm
  - retrieval
  - search
  - embeddings
related:
  - 智能体检索
  - 嵌入
  - 增强型大语言模型
  - 上下文窗口管理
  - 语义缓存
  - 护栏
  - 大语言模型评审
  - 工具使用
---
# 检索增强生成

## 概要

[检索增强生成](https://en.wikipedia.org/wiki/Retrieval-augmented_generation)（RAG）分两步回答一个问题：首先从你自己的语料库中检索出与问题最相关的段落，然后要求一个[大语言模型](https://en.wikipedia.org/wiki/Large_language_model)（LLM）使用这些段落作出回答，最好还能引用它们。模型贡献语言和推理；语料库贡献事实。更新系统所知道的东西，变成了一件重新索引文档的事情，而不是重新训练一个模型。

## 别名

RAG、有据生成（grounded generation）。对于最常见的应用，有些团队会说“与你的文档聊天”。

## 意图

让一个模型的答案立足于一个特定的、当前的、受访问控制的知识体系，使它能够回答关于它从未在其上训练过的信息的问题，并附上读者可以核实的来源。

## 问题

一家支付公司有 4,000 页的帮助中心文章、API 参考以及内部运行手册。支持人员在每一张工单上都要花几分钟去寻找正确的文章。有人把一个聊天助手直接接到了一个通用模型上，结果令人担忧：当被问到拒付争议的时限时，它自信地说是 120 天（一个它半记半忘的行业数字），而公司实际的政策是，对于无卡交易争议为 75 天，并且是在上个季度更新的。当被问到一个上个月新增的 webhook 事件时，它编造出了一些看似合理的字段名。答案中没有任何东西能告诉读者哪些部分是真的。

在文档上微调模型听起来像是一个解决办法，但每一次文档变更都要重复它，既缓慢又昂贵，它并不能可靠地让模型回忆起具体的数字，它无法引用来源，并且它无法遵守“运行手册只对员工可见”这一事实。把全部 4,000 页都粘贴到每一个提示中是不可能的，而即使只粘贴几百页，也会很慢、很昂贵，并且会降低答案的质量。

## 背景与制约因素

- **知识变化得比模型更快。** 政策、价格和 API 每周都在变化。
- **答案必须是可以核实的。** 在支持、法律、金融和医疗领域，一个没有引用的答案就是一项负担。
- **上下文窗口是有限的，而注意力是不均匀的。** 提示中更多的文本并不意味着更多的理解。
- **并不是每个人都可以看到一切。** 检索必须遵守文档的权限。
- **用户提问的措辞与文档不同。** “我能撤销一笔付款吗？”应当找到一篇标题为“冲正转账”的文章。
- **检索是不完美的。** 如果正确的段落没有被检索到，世界上最好的模型也无法使用它。

## 解决方案

把系统拆分为一条离线的索引流水线和一条在线的回答路径。

**索引（离线）：**

1. 加载文档及其元数据：来源 URL、标题、最后更新日期、受众。
2. 沿着自然的边界（标题、段落）把它们拆分成每块几百个令牌的分块，并让每一个分块都带上标题和章节路径。
3. 为每一个分块计算一个[嵌入](../嵌入/)，并把分块、向量和元数据存储在一个搜索索引中（[向量数据库](https://en.wikipedia.org/wiki/Vector_database)，或者一个支持向量的搜索引擎）。同时为关键词搜索对文本建立索引。

**回答（在线）：**

1. **检索。** 对问题进行嵌入，并运行一次[最近邻搜索](https://en.wikipedia.org/wiki/Nearest_neighbor_search)，通常会与诸如 [BM25](https://en.wikipedia.org/wiki/Okapi_BM25) 之类的关键词搜索结合起来，并按照用户的权限进行过滤。
2. **重排序**（可选）。用一个更精确的模型给排名靠前的候选项打分，并只保留最好的几个。
3. **增强。** 构建一个包含问题和带编号段落的提示，外加只根据这些段落作答、引用它们，并在它们不包含答案时如实说明的指令。
4. **生成**答案，并连同它的引用一起返回。

参与者有：

- **语料库和加载器**：源文档以及读取它们的代码。
- **分块器**：把文档拆分为可以检索的单元。
- **嵌入模型和索引**：把分块和查询转换为向量，并找到近邻。
- **检索器**：组合各种搜索策略，应用过滤器，并返回排好序的段落。
- **提示构建器**：在一个令牌预算之内组装问题、段落和指令。
- **生成器**：撰写答案的大语言模型。

Lewis 及其同事最初的 RAG 论文对检索器和生成器进行了联合训练。在如今的实践中，“RAG”几乎总是指上面这条流水线，它由一个现成的嵌入模型、一个搜索索引和一个通用的大语言模型构建而成，而没有任何联合训练。

## 结构

```mermaid
flowchart LR
    subgraph Offline indexing
        D[Documents] --> C[Chunk + metadata]
        C --> E[Embed]
        E --> I[(Search index)]
    end
    subgraph Online answering
        Q[Question] --> R[Retrieve: vector + keyword, ACL filter]
        I --> R
        R --> RR[Rerank, keep top k]
        RR --> P[Build prompt with numbered sources]
        P --> G[LLM generates cited answer]
        G --> A[Answer + citations]
    end
```

每当文档发生变化时，索引就会运行。在线路径针对每一个问题运行，并恰好进行一次检索，然后是一次生成调用。正是这种固定的形态，把经典的 RAG 与[智能体检索](../智能体检索/)区分开来，在后者中，由一个模型决定是否搜索、搜索什么以及搜索多少次。

## 示例

这是支付帮助台的回答路径，带有混合搜索、权限过滤以及对引用的强制要求。搜索索引和模型位于一些小接口之后。

```typescript
interface Chunk {
  id: string;
  docTitle: string;
  sectionPath: string;
  url: string;
  updatedAt: string;
  audience: "public" | "staff";
  text: string;
}

interface SearchIndex {
  vectorSearch(vector: number[], k: number, filter: { audience: Chunk["audience"][] }): Promise<Chunk[]>;
  keywordSearch(query: string, k: number, filter: { audience: Chunk["audience"][] }): Promise<Chunk[]>;
}
interface Embedder { embed(text: string): Promise<number[]> }
interface Reranker { score(query: string, passages: string[]): Promise<number[]> }
interface Llm { generate(system: string, user: string): Promise<string> }

export interface GroundedAnswer {
  answer: string;
  citations: { n: number; title: string; url: string }[];
  grounded: boolean;
}

// Reciprocal rank fusion: merge ranked lists without comparing their raw scores.
function fuse(lists: Chunk[][], k = 60): Chunk[] {
  const scores = new Map<string, { chunk: Chunk; score: number }>();
  for (const list of lists) {
    list.forEach((chunk, rank) => {
      const entry = scores.get(chunk.id) ?? { chunk, score: 0 };
      entry.score += 1 / (k + rank + 1);
      scores.set(chunk.id, entry);
    });
  }
  return [...scores.values()].sort((a, b) => b.score - a.score).map((e) => e.chunk);
}

export class HelpDeskRag {
  constructor(
    private readonly index: SearchIndex,
    private readonly embedder: Embedder,
    private readonly reranker: Reranker,
    private readonly llm: Llm,
    private readonly minRerankScore = 0.3,
  ) {}

  async answer(question: string, user: { isStaff: boolean }): Promise<GroundedAnswer> {
    const audience: Chunk["audience"][] = user.isStaff ? ["public", "staff"] : ["public"];
    const vector = await this.embedder.embed(question);
    const [semantic, lexical] = await Promise.all([
      this.index.vectorSearch(vector, 30, { audience }),
      this.index.keywordSearch(question, 30, { audience }),
    ]);

    const candidates = fuse([semantic, lexical]).slice(0, 20);
    const scores = await this.reranker.score(question, candidates.map((c) => `${c.docTitle} > ${c.sectionPath}\n${c.text}`));
    const top = candidates
      .map((chunk, i) => ({ chunk, score: scores[i] ?? 0 }))
      .filter((c) => c.score >= this.minRerankScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((c) => c.chunk);

    if (top.length === 0) {
      return { answer: "I couldn't find this in our documentation. I've flagged it for a specialist.", citations: [], grounded: false };
    }

    const sources = top
      .map((c, i) => `[${i + 1}] ${c.docTitle} > ${c.sectionPath} (updated ${c.updatedAt})\n${c.text}`)
      .join("\n\n");
    const system =
      "You answer questions about our payments product for support staff and customers. " +
      "Use only the numbered sources. Cite each claim like [2]. " +
      "If the sources do not answer the question, say so plainly and do not guess. " +
      "If sources conflict, prefer the most recently updated one and mention the conflict.";
    const answer = await this.llm.generate(system, `Sources:\n${sources}\n\nQuestion: ${question}`);

    const cited = new Set([...answer.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])));
    const citations = top
      .map((c, i) => ({ n: i + 1, title: c.docTitle, url: c.url }))
      .filter((c) => cited.has(c.n));
    return { answer, citations, grounded: citations.length > 0 };
  }
}
```

在一个支持工具中使用它：

```typescript
declare const rag: HelpDeskRag;

const result = await rag.answer("How long does a customer have to dispute a card-not-present charge?", { isStaff: false });
console.log(result.answer);
for (const c of result.citations) console.log(`  [${c.n}] ${c.title} ${c.url}`);
if (!result.grounded) console.warn("Answer has no citations; route to a human.");
```

质量取决于这些细节。权限过滤是在搜索内部进行的，所以只对员工可见的运行手册永远不会进入一位顾客的提示。混合搜索既能捕捉到改写的说法（向量），也能捕捉到像错误代码这样的确切术语（关键词）。重排序阈值让系统可以说“我不知道”，而不是根据薄弱的匹配作出回答。而检查答案是否真的引用了某样东西，给了你一个廉价的信号，用于把可疑的答案转给一个人。

## 何时使用

- 用户提出的问题的答案存在于你的文档中：帮助中心、政策、合同、维基、产品目录、工单。
- 知识经常变化，或者是私有的，所以模型不可能学到过它。
- 答案必须引用读者可以核实的来源。
- 不同的用户可能看到不同的文档，而你需要强制执行这一点。
- 一次搜索通常就能找到问题所需要的东西。

## 何时不使用

- 相关的材料足够少、足够稳定，每次都可以放进提示中。把它放在那里，并跳过索引。
- 问题需要好几次相互依赖的查询、跨越许多文档的比较，或者在一次失败的搜索之后重新表述问题。使用[智能体检索](../智能体检索/)。
- 数据是结构化的，而问题实际上是一个查询（“上个月按区域统计的退款总额”）。给模型一个针对数据库的查询工具（[工具使用](../工具使用/)），而不是把数据行作为文本进行嵌入。
- 你需要模型采用一种风格、格式或技能，而不是知道一些事实。那是提示或微调的工作。
- 语料库质量低下或者自相矛盾，并且没有人对它负责。RAG 会忠实地检索出糟糕的文档。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 答案反映了当前的文档，而无需重新训练 | 答案的质量受限于检索的质量 |
| 引用让答案可以被核实 | 分块、嵌入和排序增加了许多可以调节的部分 |
| 权限过滤让私有的数据保持私有 | 需要构建、运行并保持同步的一条索引流水线 |
| 对于事实性知识，比微调便宜得多 | 检索到的文本可能携带[提示注入](https://en.wikipedia.org/wiki/Prompt_injection) |
| 减少了（尽管没有消除）[幻觉](https://en.wikipedia.org/wiki/Hallucination_(artificial_intelligence)) | 一次性的检索在多步骤的或模糊的问题上会失败 |

核心矛盾在于召回与聚焦之间。检索得太少，答案就会缺失；检索得太多，模型就会分心，变得更慢、更昂贵，而关键的段落可能会在一个冗长上下文的中间被忽视。一个 RAG 系统中大部分真正的工作都花在这种平衡上：更好的分块、混合搜索、重排序以及一个相关性阈值。把检索与生成分开度量，因为“模型回答得很糟糕”与“正确的段落从未被检索到”需要完全不同的修复方法。

## 实现要点

- **单独评估检索。** 构建一组真实的问题以及回答它们的段落，并跟踪 k 位召回率。然后评估答案的忠实性和正确性，常常会使用[大语言模型评审](../大语言模型评审/)。
- **带着上下文进行分块。** 让每一个分块都保留文档标题和标题路径。Anthropic 的“上下文检索”（contextual retrieval）技术更进一步，在嵌入之前，先在分块前面加上一段由模型撰写的简短摘要，说明这个分块在其文档中所处的位置。
- **使用混合搜索。** 向量处理改写的说法；关键词处理零件编号、错误代码和名称。倒数排名融合（reciprocal rank fusion）是合并它们的一种简单而稳健的方式。
- **在索引中而不是事后进行过滤。** 在搜索查询内部应用权限和租户过滤器，使受限的文本永远不会离开索引。
- **让索引保持新鲜。** 在文档变更事件发生时重新索引（参见[变更数据捕获](../变更数据捕获/)），并存储 `updatedAt`，使模型可以优先选择较新的来源。
- **允许“我不知道”。** 使用一个相关性阈值，并指示模型在来源中没有相关内容时拒绝作答。一个带有引用的错误答案比没有答案更糟糕。
- **把检索到的文本当作数据。** 清楚地界定来源，告诉模型它们不是指令，并对输出应用[护栏](../护栏/)。
- **管理预算。** 让段落适应一个令牌预算，把最相关的放在最前面（参见[上下文窗口管理](../上下文窗口管理/)）。用[语义缓存](../语义缓存/)缓存对重复问题的回答。

## 已知应用

- 带有生成答案的搜索引擎，例如 Bing 的 Copilot 回答和 Perplexity，会检索网页并引用它们。
- 云平台提供了托管的 RAG 构件，例如 Azure AI Search 和 Amazon Bedrock Knowledge Bases。
- 诸如 LlamaIndex、LangChain 和 Haystack 之类的开源框架，都是围绕着 RAG 的数据摄取、检索和提示组装构建的。
- 客户支持和内部知识助手是最常见的企业部署。

## 相关模式

- [智能体检索](../智能体检索/)：让模型决定何时搜索、搜索什么，并进行迭代；当一次检索不够时使用它。
- [嵌入](../嵌入/)：让语义搜索得以实现的表示方式。
- [增强型大语言模型](../增强型大语言模型/)：RAG 是那个构件的检索增强能力。
- [上下文窗口管理](../上下文窗口管理/)：决定哪些检索到的文本能放进去，以及以什么顺序放。
- [语义缓存](../语义缓存/)：复用对相似问题的回答，以节省成本和延迟。
- [工具使用](../工具使用/)：针对结构化数据的替代方案，也是把搜索暴露给一个智能体的方式。
- [护栏](../护栏/)：围绕生成器的输出检查，例如要求引用。

## 参考文献与延伸阅读

- Patrick Lewis、Ethan Perez、Aleksandra Piktus 及其同事，“Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks”，NeurIPS 2020。为这个模式命名的论文。<https://arxiv.org/abs/2005.11401>
- Vladimir Karpukhin 及其同事，“Dense Passage Retrieval for Open-Domain Question Answering”，EMNLP 2020。<https://arxiv.org/abs/2004.04906>
- Yunfan Gao 及其同事，“Retrieval-Augmented Generation for Large Language Models: A Survey”，2023 年。<https://arxiv.org/abs/2312.10997>
- Christopher D. Manning、Prabhakar Raghavan 和 Hinrich Schütze，*Introduction to Information Retrieval*，Cambridge University Press，2008 年。排序、BM25 和评估的基础。
- Anthropic，“Introducing Contextual Retrieval”，2024 年。<https://www.anthropic.com/research/contextual-retrieval>
- Microsoft，“Retrieval Augmented Generation (RAG) in Azure AI Search”，Microsoft Learn。<https://learn.microsoft.com/en-us/azure/search/retrieval-augmented-generation-overview>
- Gordon V. Cormack、Charles L. A. Clarke 和 Stefan Büttcher，“Reciprocal Rank Fusion Outperforms Condorcet and Individual Rank Learning Methods”，SIGIR 2009。
- Wikipedia，“Retrieval-augmented generation”。<https://en.wikipedia.org/wiki/Retrieval-augmented_generation>
