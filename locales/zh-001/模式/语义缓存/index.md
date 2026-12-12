---
title: 语义缓存
slug: 语义缓存
category: ai-and-ml
kind: pattern
summary: 当一个新请求的意思与一个之前的请求相同时，复用一个已存储的模型响应，判断的依据是嵌入的相似度，而不是完全相同的文本。
aliases:
  - 相似度缓存
  - 大语言模型响应缓存
  - Similarity Cache
  - LLM Response Cache
tags:
  - llm
  - caching
  - embeddings
  - cost-optimization
  - latency
related:
  - 旁路缓存
  - 记忆化
  - 嵌入
  - 检索增强生成
  - 大语言模型路由
  - 护栏
  - 上下文窗口管理
---
# 语义缓存

## 概要

语义缓存位于一个大语言模型之前，把每一个答案连同产生它的那个请求的嵌入一起存储起来。当一个新的请求到来时，缓存会寻找一个嵌入足够接近的已存储请求，如果找到了，就返回已存储的答案，而无需调用模型。诸如“我该如何重置我的密码？”和“我忘记密码了，现在怎么办？”这样的改写说法会成为缓存命中，而一个精确匹配的缓存永远做不到这一点。

## 别名

相似度缓存（Similarity Cache）、大语言模型响应缓存（LLM Response Cache）。有些供应商把它称为“语义层缓存”或“提示缓存”，但后一个名称最好留给提供商一侧的前缀缓存，那是一种不同的机制，下文会进行描述。

## 意图

对于许多请求用不同的话问同一件事的工作负载，削减[大语言模型](https://en.wikipedia.org/wiki/Large_language_model)（LLM）调用的成本和延迟，同时让从缓存中提供的错误答案的比例保持在足够低、可以接受的水平。

## 问题

设想一个网上商店的客户支持助手。它每天回答大约 200,000 个问题。每一个答案需要两到四秒钟，并在模型费用上花费不到一美分，而在那样的处理量下，这加起来就是一笔真金白银。当你查看日志时，流量中有很大一部分是同样的几百个问题：我的订单在哪里，我该如何退货，你们是否送货到加拿大，我该如何修改我的收货地址。

你尝试了一个以请求文本为键的普通缓存。命中率接近于零。用户从来不会两次输入同一句话：“do u ship to canada”、“你们送货到加拿大吗？”以及“我能从多伦多下单吗？”是三个不同的键。转换为小写并去除标点符号会有一点帮助，但它无法识别出“送货”和“发货”在这里是同一个意思，或者多伦多意味着加拿大。

你想要的是一个以请求的*意思*为键的缓存。这正是一个嵌入所能给你的：一个向量，在其中相似的意思彼此靠近。困难在于，“彼此靠近”是一个程度问题，所以缓存现在可能会以一种精确匹配缓存永远不会出现的方式出错。“我该如何取消我的订单？”和“我该如何取消我的订阅？”在嵌入空间中非常接近，却需要截然不同的答案。

## 背景与制约因素

- **模型调用既缓慢又按量计费。** 几秒钟的延迟以及按令牌计费，让每一次避免的调用都很有价值。
- **自然语言没有规范形式。** 精确匹配的键几乎从不重复，所以传统的缓存会未命中。
- **相似并不等于等价。** 两个请求可能是近邻，却仍然需要不同的答案，所以每一次命中都带有一定的出错风险。
- **答案可能依赖于隐藏的上下文。** 来自两位用户的同一个问题，或者在两个版本的系统提示之下的同一个问题，可能需要不同的答案。一个忽视这种上下文的缓存会泄露数据，或者提供过时的行为。
- **答案会过时。** 价格、政策和库存水平都会变化；一个被缓存的答案只是一个快照。
- **缓存本身也有成本。** 每一次查找都需要一次嵌入调用和一次向量搜索，这给每一次未命中都增加了延迟。

## 解决方案

把缓存当作一个[最近邻搜索](https://en.wikipedia.org/wiki/Nearest_neighbor_search)问题来对待。对于每一个请求，计算一个嵌入，在同一个作用域内的已存储条目中搜索最相似的那一个，并且只有在相似度超过一个阈值时才提供它的答案。在未命中时，调用模型，然后存储请求的嵌入和答案，以备下次使用。

参与者有：

- **客户端**：否则会直接调用模型的应用程序代码。
- **嵌入器**：把请求文本转化为一个向量（参见[嵌入](../嵌入/)）。通常是一个小而便宜的嵌入模型，而不是生成模型。
- **向量索引**：存储条目，并按照一种相似度度量返回最近的邻居，最常用的是[余弦相似度](https://en.wikipedia.org/wiki/Cosine_similarity)。在生产环境中，这是一个[向量数据库](https://en.wikipedia.org/wiki/Vector_database)，或者一个现有存储的向量扩展。
- **作用域键**：在考虑相似度之前就必须完全匹配的上下文，例如租户、区域设置、模型版本和系统提示版本。
- **相似度策略**：阈值，加上任何额外的检查（精确匹配的快速路径、实体检查、一个验证者），它们决定一个候选项是否算作一次命中。
- **准入与淘汰策略**：哪些答案被允许进入缓存，以及它们何时过期。
- **模型客户端**：真正的大语言模型调用，在未命中时使用。

它的形态与[旁路缓存](../旁路缓存/)相同：在缓存中查找，回退到数据源，填充缓存。区别在于查找。旁路缓存问的是“这个键存在吗？”，并得到一个确定的答案。语义缓存问的是“有没有什么东西足够接近？”，并得到一个概率性的答案，所以你必须像对待一个分类器那样对它进行调优和监控。

## 结构

```mermaid
flowchart TD
    A[Client request] --> B[Normalize text and build scope key]
    B --> C{Exact match in scope?}
    C -- yes --> H[Return cached answer]
    C -- no --> D[Embed request]
    D --> E[Search vector index within scope]
    E --> F{Best similarity >= threshold<br/>and not expired?}
    F -- yes --> H
    F -- no --> G[Call LLM]
    G --> I{Answer cacheable?}
    I -- yes --> J[Store embedding, answer, expiry]
    I -- no --> K[Return answer]
    J --> K
```

一个请求首先会得到一个作用域键和一个规范化的形式。在规范化文本上进行的精确匹配查找几乎是免费的，并且能捕捉到字面上的重复。如果它未命中，请求就会被嵌入，并且只与同一个作用域中的条目进行比较。一个高于阈值、并且还没有过期的候选项就是一次命中。否则由模型作出回答，而在答案被存储之前，一项准入检查会决定这个答案是否可以被复用给其他人。

## 示例

下面的缓存使用一个内存中的索引，以保持自成一体；在生产环境中，你会在同样的接口之后把 `InMemoryVectorIndex` 换成一个向量数据库。

```typescript
export interface Embedder {
  embed(text: string): Promise<Float32Array>;
}

export interface CacheEntry {
  id: string;
  scope: string;
  normalized: string;
  vector: Float32Array;
  answer: string;
  expiresAt: number;
}

export interface VectorIndex {
  findExact(scope: string, normalized: string): Promise<CacheEntry | undefined>;
  nearest(scope: string, vector: Float32Array): Promise<{ entry: CacheEntry; score: number } | undefined>;
  upsert(entry: CacheEntry): Promise<void>;
}

function cosine(a: Float32Array, b: Float32Array): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na === 0 || nb === 0 ? 0 : dot / Math.sqrt(na * nb);
}

export class InMemoryVectorIndex implements VectorIndex {
  private readonly entries = new Map<string, CacheEntry[]>();

  async findExact(scope: string, normalized: string) {
    return this.entries.get(scope)?.find((e) => e.normalized === normalized);
  }

  async nearest(scope: string, vector: Float32Array) {
    let best: { entry: CacheEntry; score: number } | undefined;
    for (const entry of this.entries.get(scope) ?? []) {
      const score = cosine(vector, entry.vector);
      if (!best || score > best.score) best = { entry, score };
    }
    return best;
  }

  async upsert(entry: CacheEntry) {
    const list = this.entries.get(entry.scope) ?? [];
    this.entries.set(entry.scope, [...list.filter((e) => e.id !== entry.id), entry]);
  }
}

export interface SemanticCacheOptions {
  threshold: number; // e.g. 0.92 for cosine similarity
  ttlMs: number;
  now?: () => number;
}

export type CacheOutcome = "exact-hit" | "semantic-hit" | "miss";

export class SemanticCache {
  private readonly now: () => number;

  constructor(
    private readonly embedder: Embedder,
    private readonly index: VectorIndex,
    private readonly options: SemanticCacheOptions,
  ) {
    this.now = options.now ?? Date.now;
  }

  static normalize(text: string): string {
    return text.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
  }

  async getOrCompute(
    scope: string,
    question: string,
    compute: () => Promise<{ answer: string; cacheable: boolean }>,
  ): Promise<{ answer: string; outcome: CacheOutcome; score?: number }> {
    const normalized = SemanticCache.normalize(question);
    const fresh = (e: CacheEntry) => e.expiresAt > this.now();

    const exact = await this.index.findExact(scope, normalized);
    if (exact && fresh(exact)) return { answer: exact.answer, outcome: "exact-hit", score: 1 };

    const vector = await this.embedder.embed(normalized);
    const candidate = await this.index.nearest(scope, vector);
    if (candidate && candidate.score >= this.options.threshold && fresh(candidate.entry)) {
      return { answer: candidate.entry.answer, outcome: "semantic-hit", score: candidate.score };
    }

    const { answer, cacheable } = await compute();
    if (cacheable) {
      await this.index.upsert({
        id: crypto.randomUUID(),
        scope,
        normalized,
        vector,
        answer,
        expiresAt: this.now() + this.options.ttlMs,
      });
    }
    return { answer, outcome: "miss", score: candidate?.score };
  }
}
```

下面是在一个支持助手中使用的缓存。作用域包含了所有会改变正确答案的东西：区域设置、模型以及系统提示的版本。提到用户自己订单的答案是不可缓存的，因为它们会泄露给下一个提出类似问题的人。

```typescript
interface SupportRequest {
  locale: "en-US" | "fr-CA";
  question: string;
  customerId: string;
}

declare const embedder: Embedder;
declare function askModel(req: SupportRequest): Promise<{ text: string; usedCustomerData: boolean }>;
declare const metrics: { increment(name: string, tags: Record<string, string>): void };

const MODEL = "support-model-2026-10";
const PROMPT_VERSION = "support-prompt-v14";

const faqCache = new SemanticCache(embedder, new InMemoryVectorIndex(), {
  threshold: 0.93,
  ttlMs: 24 * 60 * 60 * 1000,
});

export async function answerSupportQuestion(req: SupportRequest): Promise<string> {
  const scope = [req.locale, MODEL, PROMPT_VERSION].join("|");

  const result = await faqCache.getOrCompute(scope, req.question, async () => {
    const reply = await askModel(req);
    return { answer: reply.text, cacheable: !reply.usedCustomerData };
  });

  metrics.increment("support.cache", { outcome: result.outcome });
  return result.answer;
}
```

有三个选择承担了大部分的安全性。阈值很高，因为一次错误的命中比一次未命中更糟糕。作用域字符串意味着一次提示的修改会悄悄地启用一个全新的缓存，而不是提供在旧指令之下写出的答案。而准入检查把个人的答案完全排除在外。

## 何时使用

- 一个高流量的助手或搜索功能，其中几百种意图占了大部分流量（支持常见问题、内部服务台、产品问题）。
- 答案取决于问题和共享的知识，而不取决于是谁在提问。
- 一个稍有瑕疵但合理的答案是可以接受的，或者一次命中可以带上一个“相似问题”的标签来展示。
- 模型的成本或延迟是一个真实的制约因素，而你可以度量命中率和错误命中率。
- 你已经出于其他原因在计算嵌入，例如用于[检索增强生成](../检索增强生成/)，所以额外的查找很便宜。

## 何时不使用

- 答案依赖于每位用户的数据、实时状态或工具调用（订单状态、账户余额、库存）。改为缓存检索到的事实，或者根本不缓存。
- 措辞上的细小差异会改变答案：法律、医疗或金融问题，在其中“我能否”与“我是否不能”绝不能相互混淆。
- 流量大部分是独一无二的，例如开放式的创意写作或者冗长的多轮对话，所以命中会很罕见，而每一次未命中都要为一次嵌入付费。
- 你需要每一个请求都有确定性的、可审计的行为。改为在一个规范化的输入上使用一个精确匹配的缓存或者[记忆化](../记忆化/)。
- 你的目标是复用一个冗长的、固定的提示前缀。提供商一侧的提示缓存可以做到这一点，而且没有任何正确性风险。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在重复性的流量上大幅节省成本和延迟 | 一次命中可能是自信满满的错误，而精确缓存永远不会如此 |
| 能捕捉到精确键所遗漏的改写说法 | 阈值的调优需要带标注的数据以及持续的监控 |
| 减轻了受速率限制的模型 API 的负载 | 每一次未命中现在都要为一次嵌入和一次向量搜索付费 |
| 对同一种意图给出一致的答案 | 如果作用域或准入出错，就有把一位用户的答案泄露给另一位用户的风险 |
| 适用于任何模型提供商 | 当事实、提示或模型发生变化时，被缓存的答案会过时 |

核心矛盾在于命中率与正确性之间。降低阈值，缓存就会处理更多的请求，其中也会有更多的错误。提高它，缓存就会变得安全，却几乎毫无用处。用数据来解决这个问题：对接近阈值的请求对进行抽样，标注被缓存的答案是否可以接受，并挑选一个能让错误命中率保持在你与产品负责人商定的预算之内的阈值。然后继续抽样，因为流量会发生漂移。

## 实现要点

- **先作用域，后相似度。** 按照所有会改变正确答案的东西对索引进行分区：租户、区域设置、模型、系统提示版本以及检索语料库版本。永远不要依赖嵌入来把它们区分开来。
- **先规范化，再嵌入。** 在规范化文本上进行一次廉价的精确匹配查找，无需嵌入调用就能捕捉到字面上的重复。
- **当心否定和实体。** 嵌入会模糊“取消订单”与“取消订阅”之间的区别。有些团队在相似度之上添加一项实体或关键词检查，或者在提供命中之前，让一个小模型确认被缓存的问题与新问题是等价的。
- **谨慎地准入。** 不要缓存根据个人数据、工具结果产生的答案，或者没有通过[护栏](../护栏/)检查的答案。只缓存那些你乐于展示给作用域内任何用户的答案。
- **在变化时过期。** 使用一个存活时间，并且在知识库或提示发生变化时，提升作用域键中的一个版本号。
- **度量四个数字。** 命中率、错误命中率（来自抽样的人工评审或[大语言模型评审](../大语言模型评审/)评审）、未命中时增加的延迟，以及节省下来的金钱。
- **在大规模时，索引的选择很重要。** 对于数千个条目，暴力搜索是可以的；超过这个规模，就要使用一种近似索引，例如[分层可导航小世界](https://en.wikipedia.org/wiki/Hierarchical_navigable_small_world)（HNSW）图。
- **与提示缓存不是一回事。** 提供商的提示缓存为一个完全相同的提示前缀存储模型的内部状态，并且仍然会运行生成。它是精确的、安全的，并且能节省输入令牌。语义缓存则完全跳过模型调用，并返回一个已存储的输出。两者可以很好地结合在一起。
- **与路由结合。** 语义缓存常常是[大语言模型路由](../大语言模型路由/)之前的第一个阶段：首先是被缓存的答案，其次是一个小模型，最后是一个大模型。

## 已知应用

- GPTCache 是来自 Zilliz 的一个开源语义缓存，在 Fu Bang 2023 年的论文中有所描述，带有可插拔的嵌入器、向量存储和相似度评估器。
- Azure Cosmos DB 记录了一种使用其向量搜索、面向大语言模型应用的语义缓存模式。
- RedisVL，即面向 Python 的 Redis 向量库，提供了一个用于大语言模型响应的语义缓存。
- LangChain 提供了由多种向量存储（包括 Redis）支持的语义缓存集成。

## 相关模式

- [旁路缓存](../旁路缓存/)：同样的旁路查找流程，只是使用精确的键；语义缓存用一次相似度搜索取代了键查找。
- [记忆化](../记忆化/)：按照精确的参数缓存纯函数的结果；与语义缓存不同，它在构造上就是正确的。
- [嵌入](../嵌入/)：提供缓存所比较的向量。
- [检索增强生成](../检索增强生成/)：使用同样的嵌入和向量搜索机制来查找文档，而不是现成的答案。
- [大语言模型路由](../大语言模型路由/)：决定由哪一个模型处理一次未命中；缓存常常是最便宜的路线。
- [护栏](../护栏/)：在一个答案被准入缓存之前以及在提供一次命中之前运行的检查。
- [上下文窗口管理](../上下文窗口管理/)：降低每一次确实到达了模型的调用的成本。

## 参考文献与延伸阅读

- Fu Bang，“GPTCache: An Open-Source Semantic Cache for LLM Applications Enabling Faster Answers and Cost Savings”，载于 Proceedings of the 3rd Workshop for Natural Language Processing Open Source Software (NLP-OSS 2023)，Association for Computational Linguistics，2023 年。<https://aclanthology.org/2023.nlposs-1.24/>
- GPTCache 项目仓库，Zilliz。<https://github.com/zilliztech/GPTCache>
- Microsoft，“Semantic cache for large language models”，Azure Cosmos DB 文档。<https://learn.microsoft.com/en-us/azure/cosmos-db/gen-ai/semantic-cache>
- Anthropic，“Prompt caching”，Claude 开发者文档。<https://platform.claude.com/docs/en/build-with-claude/prompt-caching>
- Yu. A. Malkov 和 D. A. Yashunin，“Efficient and Robust Approximate Nearest Neighbor Search Using Hierarchical Navigable Small World Graphs”，载于 IEEE Transactions on Pattern Analysis and Machine Intelligence，2020 年。<https://arxiv.org/abs/1603.09320>
- Nils Reimers 和 Iryna Gurevych，“Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks”，EMNLP-IJCNLP 2019。<https://arxiv.org/abs/1908.10084>
- Wikipedia，“Cache (computing)”。<https://en.wikipedia.org/wiki/Cache_(computing)>
- Wikipedia，“Vector database”。<https://en.wikipedia.org/wiki/Vector_database>
