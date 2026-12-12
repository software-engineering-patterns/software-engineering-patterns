---
title: 上下文窗口管理
slug: 上下文窗口管理
category: ai-and-ml
kind: pattern
summary: 把模型的上下文窗口当作一份稀缺的预算，审慎地组装每一个提示，保留下一步所需要的东西，并对其他一切进行压缩、裁剪或推迟。
aliases:
  - 上下文工程
  - 上下文预算
  - 提示压缩
  - Context Engineering
  - Context Budgeting
  - Prompt Compaction
tags:
  - llm
  - agents
  - prompting
  - cost-optimization
related:
  - 智能体记忆
  - 检索增强生成
  - 提示链
  - 编排者-工作者
  - 工具使用
  - 自主智能体
  - 语义缓存
---
# 上下文窗口管理

## 概要

对一个大语言模型的每一次调用，只能看到能放进它的上下文窗口中的东西，而随着这个窗口被填满，成本和答案质量都会变差。上下文窗口管理把提示的组装变成一个带有令牌预算的显式步骤：首先是固定的指令，然后按优先级顺序放入最相关的材料，较早的对话被压缩为摘要，庞大的工具输出被裁剪或清除，大型文档以引用的方式出现而不是被粘贴进来。模型得到的是一个小的、高信号的上下文，而不是你碰巧拥有的一切。

## 别名

上下文工程（Context Engineering，Anthropic 等人用这个术语称呼更广泛的这门学问）、上下文预算（Context Budgeting）、提示压缩（Prompt Compaction）。

## 意图

为每一次模型调用决定哪些令牌配得上在上下文窗口中占有一席之地，使这次调用保持在限制之内，花费符合你的预期，并给模型提供它所需要的信息，而不会把这些信息淹没。

## 问题

你为一个软件即服务（SaaS）计费产品运营着一个支持助手。一段对话一开始很简单，但正在经历糟糕一天的顾客会写很多东西。到了第四十轮，提示中包含了系统指令、完整的文字记录、在第 2 轮检索到的三篇已经不再相关的知识库文章、两次以 8,000 个令牌的 JSON 块形式返回的发票查询，以及在第 31 轮由一个工具粘贴进来的账户的整个审计日志。

三件事同时出了问题。第一，请求最终超出了模型的上下文上限，API 拒绝了它，于是对话在事件处理的中途夭折了。第二，在那之前很久，每一轮的花费都比上一轮更多，因为你在每一次调用时都要为每一个输入令牌付费。第三，质量下降了：模型开始忽视系统提示中的一条指令，记错了顾客所争议的是哪一张发票，并引用了一篇为另一个问题检索到的文章中的退款政策。Liu 及其同事在“Lost in the Middle”中度量了这种效应：对于一个冗长上下文开头和结尾的信息，模型的利用要比对中间信息的利用可靠得多。

简单地截掉最早的消息并不是一个解决办法。顾客的账号和有争议的发票 ID 是在第 1 轮中提到的。

## 背景与制约因素

- **硬性限制。** 每一个模型都有一个最大上下文长度，而输出令牌（以及对于推理模型而言的思考令牌）共享这个长度。
- **成本是线性的，价值却不及线性。** 你在每一次调用时都要为每一个输入令牌付费，而每一个额外的令牌所增加的价值越来越少，并且可能会令模型分心。
- **注意力是不均匀的。** 位置很重要；在一个冗长提示中间的关键事实被利用得不那么可靠。
- **信息有保质期。** 一个在三步之前很重要的工具结果现在可能只是噪声；一个来自第一条消息的标识符可能永远都很重要。
- **压缩会丢失细节。** 一份摘要之所以比文字记录更小，是因为它省略了一些东西，而由撰写它的模型来决定省略什么。
- **稳定的前缀是便宜的。** 提供商的提示缓存奖励那些开头保持不变的提示，这就不宜在每一轮都重写提示的开头部分。

## 解决方案

用有类型的部分来构建提示，每一个部分都带有一个优先级，以及一项在空间不足时如何处理的策略。在发送之前计算令牌数，当总数超出预算时，首先缩减优先级最低的部分。

常用的技术，大致从最便宜到最复杂排列：

- **预算与排序。** 为输出预留空间，然后把其余的空间分配给各个部分。把持久的指令放在最前面，当前的任务放在最后，参考材料放在中间。
- **滑动窗口。** 逐字保留最近的 N 轮。
- **压缩。** 当历史增长超过一个阈值时，用一份由模型撰写、保留了标识符、决定和未决问题的摘要替换较早的轮次。
- **清除工具结果。** 一旦根据一个工具结果采取了行动，就把它的正文替换为一个简短的存根（“已获取发票 INV-2291；状态为有争议”）。
- **即时检索。** 在上下文中保留轻量级的引用（文件路径、文档 ID、URL），并让智能体在需要时通过工具获取内容，而不是预先把一切都粘贴进来。
- **卸载。** 把持久的事实从文字记录中移出，放进[智能体记忆](../智能体记忆/)，只在相关时才把它们带回来。
- **上下文隔离。** 把子任务交给带有全新的、聚焦的上下文的子智能体，只把它们浓缩后的结果传回来，就像在[编排者-工作者](../编排者-工作者/)中那样。

参与者有：

- **上下文构建器**：按顺序组装各个部分，并强制执行预算。
- **令牌计数器**：使用模型自己的分词器或者一个令牌计数 API 来度量令牌，而不是根据字符数来估计。
- **各个部分**：系统指令、记忆、检索到的文档、对话历史、工具结果以及当前的请求，每一个都带有一个优先级和一项缩减策略。
- **压缩器**：把较早的历史总结为一份简洁的笔记。
- **模型客户端**：发送组装好的提示。

## 结构

```mermaid
flowchart TD
    A[New user turn] --> B[Collect sections: system, memory, docs, history, tool results, request]
    B --> C[Count tokens per section]
    C --> D{Total + output reserve <= budget?}
    D -- yes --> G[Send to model]
    D -- no --> E[Shrink lowest-priority section: clear tool output, drop docs, compact history]
    E --> C
    G --> H[Append response to history]
    H --> I{History over compaction threshold?}
    I -- yes --> J[Summarize older turns, keep recent turns verbatim]
    I -- no --> K[Done]
    J --> K
```

构建器从全部的候选内容开始，并对它们进行计数。只要超出了预算，它就会对仍然可以缩减的、优先级最低的部分应用缩减策略。被标记为必需的部分（系统指令和当前的请求）永远不会被缩减；如果仅仅是它们就超出了预算，那就是一个应当被报告出来的缺陷，而不是一个应当被发送出去的提示。在响应之后，一项单独的检查会决定是否要为下一轮压缩历史。

## 示例

下面的构建器用带有优先级的部分来强制执行一项预算。每一个部分都知道如何一次一步地缩减自己，这让循环保持简单，并让策略局限于内容本身。

```typescript
export interface TokenCounter {
  count(text: string): Promise<number>;
}

export interface ContextSection {
  name: string;
  priority: number; // higher survives longer
  required: boolean;
  render(): string;
  shrink(): boolean; // returns false when it cannot shrink further
}

export class ContextBudgetError extends Error {}

export class ContextBuilder {
  constructor(
    private readonly counter: TokenCounter,
    private readonly maxContextTokens: number,
    private readonly outputReserve: number,
  ) {}

  async build(sections: ContextSection[]): Promise<{ prompt: string; tokens: number }> {
    const budget = this.maxContextTokens - this.outputReserve;
    const byPriority = [...sections].sort((a, b) => a.priority - b.priority);

    for (;;) {
      const prompt = sections.map((s) => s.render()).filter(Boolean).join("\n\n");
      const tokens = await this.counter.count(prompt);
      if (tokens <= budget) return { prompt, tokens };

      const victim = byPriority.find((s) => !s.required && s.shrink());
      if (!victim) {
        throw new ContextBudgetError(`Required sections need ${tokens} tokens; budget is ${budget}`);
      }
    }
  }
}
```

具体的部分实现了缩减策略。文档首先丢弃最不相关的条目。工具结果被清除为存根，最早的最先清除。历史把较早的轮次压缩为一份在构建之前就已计算好的摘要（在循环之内进行总结，会让每一个缩减步骤都成为一次模型调用）。

```typescript
interface Turn { role: "user" | "assistant"; text: string }
interface ToolResult { tool: string; summary: string; body: string; cleared?: boolean }
interface RetrievedDoc { id: string; title: string; text: string; score: number }

export const fixed = (name: string, text: string): ContextSection => ({
  name, priority: 100, required: true, render: () => text, shrink: () => false,
});

export function docsSection(docs: RetrievedDoc[]): ContextSection {
  const kept = [...docs].sort((a, b) => b.score - a.score);
  return {
    name: "docs", priority: 20, required: false,
    render: () => kept.map((d) => `<doc id="${d.id}" title="${d.title}">\n${d.text}\n</doc>`).join("\n"),
    shrink: () => kept.pop() !== undefined,
  };
}

export function toolResultsSection(results: ToolResult[]): ContextSection {
  return {
    name: "tools", priority: 30, required: false,
    render: () =>
      results.map((r) => (r.cleared ? `[${r.tool}: ${r.summary}]` : `[${r.tool}]\n${r.body}`)).join("\n"),
    shrink: () => {
      const oldest = results.find((r) => !r.cleared);
      if (!oldest) return false;
      oldest.cleared = true;
      return true;
    },
  };
}

export function historySection(summary: string | undefined, turns: Turn[], minRecent = 4): ContextSection {
  const recent = [...turns];
  return {
    name: "history", priority: 50, required: false,
    render: () =>
      [summary ? `<conversation_summary>\n${summary}\n</conversation_summary>` : "",
       ...recent.map((t) => `${t.role}: ${t.text}`)].filter(Boolean).join("\n"),
    shrink: () => (recent.length > minRecent ? (recent.shift(), true) : false),
  };
}

declare function summarize(previous: string | undefined, turns: Turn[]): Promise<string>;

export async function compactIfNeeded(
  state: { summary?: string; turns: Turn[] },
  counter: TokenCounter,
  thresholdTokens: number,
  keepRecent = 8,
): Promise<void> {
  const transcript = state.turns.map((t) => t.text).join("\n");
  if ((await counter.count(transcript)) < thresholdTokens || state.turns.length <= keepRecent) return;
  const older = state.turns.slice(0, -keepRecent);
  state.summary = await summarize(state.summary, older);
  state.turns = state.turns.slice(-keepRecent);
}
```

把它们组合起来用于一轮支持对话：如果需要，先进行压缩，然后在预算之内进行构建，系统提示放在最前面，顾客当前的消息放在最后。

```typescript
declare const counter: TokenCounter;
declare function callModel(prompt: string, maxOutputTokens: number): Promise<string>;

const SYSTEM_PROMPT = "You are the billing support assistant for Ledgerly. Never promise refunds over $500.";

export async function handleTurn(
  conversation: { summary?: string; turns: Turn[]; tools: ToolResult[]; accountFacts: string },
  docs: RetrievedDoc[],
  userMessage: string,
): Promise<string> {
  await compactIfNeeded(conversation, counter, 30_000);

  const builder = new ContextBuilder(counter, 200_000, 4_096);
  const { prompt } = await builder.build([
    fixed("system", SYSTEM_PROMPT),
    fixed("account", `<account>\n${conversation.accountFacts}\n</account>`),
    docsSection(docs),
    toolResultsSection(conversation.tools),
    historySection(conversation.summary, conversation.turns),
    fixed("request", `user: ${userMessage}`),
  ]);

  const reply = await callModel(prompt, 4_096);
  conversation.turns.push({ role: "user", text: userMessage }, { role: "assistant", text: reply });
  return reply;
}
```

账户事实（顾客 ID、套餐、有争议的发票）是一个必需的部分，所以无论进行多少裁剪，它们都会保留下来。这在不保留第 1 轮本身的情况下，解决了“第 1 轮标识符”的问题。

## 何时使用

- 可能运行得足够长、以至于接近上下文上限的多轮对话或智能体循环。
- 调用会返回大量数据的工具的智能体：搜索结果、日志、数据库行、网页。
- 检索密集型的功能，其中候选文档超出了你负担得起发送的数量。
- 对成本敏感的、高流量的功能，其中输入令牌占了账单的大头。
- 任何你已经看到质量随着提示的增长而下降的功能。

## 何时不使用

- 带有小而固定的提示的单次调用。一个预算构建器只会白白增加复杂性。
- 确实需要一次性获得全部输入的任务，例如审查一份完整的合同以找出不一致之处。选择一个窗口足够大的模型，或者用[提示链](../提示链/)拆分任务，而不是悄悄地丢掉一些部分。
- 真正的问题在于信息应当跨会话地持续存在。那是[智能体记忆](../智能体记忆/)。
- 摘要会破坏重要的东西时，例如逐字的法律或医疗记录。优先检索确切的段落，而不是进行压缩。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 让调用保持在硬性限制之内，而不是在第 40 轮失败 | 压缩和裁剪可能会丢掉那一个至关重要的细节 |
| 降低并稳定了每次调用的成本和延迟 | 更多的活动部件：计数器、策略、摘要提示 |
| 通过移除令人分心的材料提高了答案质量 | 摘要是模型的输出，可能会引入错误 |
| 让提示的内容变得明确、可以检查、可以测试 | 重写靠前的部分会破坏提供商的提示缓存 |
| 使长时间运行的智能体成为可能 | 行为取决于预算设置，这让调试变得复杂 |

核心矛盾在于完整性与聚焦之间。你移除的每一个令牌都有丢失信息的风险；你保留的每一个令牌都要花钱，并且会分散注意力。Anthropic 关于上下文工程的指南把这表述为：找到能得到你想要的结果的、最小的一组高信号令牌。在实践中，这意味着固定那几个绝不能丢失的事实，让其他一切都可以重建（通过检索、记忆或工具），并且只对可以重建的东西进行激进的压缩。

## 实现要点

- **计算真实的令牌数。** 基于字符的启发式方法对于代码、非英语文本和 JSON 是错误的。使用提供商的分词器或令牌计数端点。
- **预留输出空间。** 响应以及任何扩展思考都共享这个窗口。首先为它们做好预算。
- **为了缓存而排序。** 把稳定的内容（系统提示、工具定义、固定的事实）放在开头，使提供商的提示缓存可以复用它，并把易变的内容放在后面。
- **固定标识符。** 一旦 ID、名称和决定出现，就把它们提取到一个必需的部分之中。
- **写一个好的压缩提示。** 要求它给出已作出的决定、未决的问题、标识符和用户偏好，而不是一段叙述。在真实的文字记录上测试它，并检查它丢掉了什么。
- **尽早清除工具输出。** 原始的工具结果通常是最大、也最不可复用的令牌。许多智能体框架如今会自动清除旧的工具结果。
- **记录组装好的提示。** 当一个答案出错时，第一个问题就是模型实际上看到了什么。
- **与缓存区分开来。** [语义缓存](../语义缓存/)避免调用；上下文管理让你确实进行的调用变得更小、更好。

## 已知应用

- Anthropic 的 Claude API 提供了服务器端的压缩，以及在对话接近上限时清除旧工具结果的上下文编辑功能，同时还提供了一个令牌计数端点。
- Claude Code 把冗长的会话压缩为摘要，并允许用户手动触发压缩。
- MemGPT 管理一个固定大小的主上下文，并通过函数调用把信息在外部存储之间调入和调出。
- LangChain 和 LangGraph 为聊天历史提供了消息裁剪和总结的工具。

## 相关模式

- [智能体记忆](../智能体记忆/)：跨会话地存储知识；上下文管理决定其中有多少出现在每一次调用中。
- [检索增强生成](../检索增强生成/)：提供争夺预算的候选文档。
- [提示链](../提示链/)：把工作拆分为若干步骤，使每一次调用需要的上下文更小。
- [编排者-工作者](../编排者-工作者/)：在全新的上下文中隔离子任务，并返回浓缩后的结果。
- [工具使用](../工具使用/)：使即时检索成为可能，并产生需要清除的大量结果。
- [自主智能体](../自主智能体/)：长循环是上下文压力最大的地方。
- [语义缓存](../语义缓存/)：在存在一个等价答案时完全跳过调用。

## 参考文献与延伸阅读

- Anthropic，“Effective context engineering for AI agents”，2025 年。<https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents>
- Anthropic，“Context windows”，Claude 开发者文档。<https://platform.claude.com/docs/en/build-with-claude/context-windows>
- Anthropic，“Token counting”，Claude 开发者文档。<https://platform.claude.com/docs/en/build-with-claude/token-counting>
- Anthropic，“Prompt caching”，Claude 开发者文档。<https://platform.claude.com/docs/en/build-with-claude/prompt-caching>
- Nelson F. Liu、Kevin Lin、John Hewitt、Ashwin Paranjape、Michele Bevilacqua、Fabio Petroni 和 Percy Liang，“Lost in the Middle: How Language Models Use Long Contexts”，载于 Transactions of the Association for Computational Linguistics，2024 年。<https://arxiv.org/abs/2307.03172>
- Charles Packer 等，“MemGPT: Towards LLMs as Operating Systems”，arXiv，2023 年。<https://arxiv.org/abs/2310.08560>
- Erik Schluntz 和 Barry Zhang，“Building effective agents”，Anthropic，2024 年。<https://www.anthropic.com/engineering/building-effective-agents>
- OpenAI，tiktoken，一个用于 OpenAI 模型的字节对编码分词器。<https://github.com/openai/tiktoken>
- Wikipedia，“Large language model”。<https://en.wikipedia.org/wiki/Large_language_model>
