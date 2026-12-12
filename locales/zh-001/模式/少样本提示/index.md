---
title: 少样本提示
slug: 少样本提示
category: ai-and-ml
kind: pattern
summary: 在提示中向一个语言模型展示少量完整的输入-输出示例，使它无需任何训练就能推断出你想要的任务、格式和判断。
aliases:
  - 上下文学习
  - 多样本提示
  - 示例提示
  - In-Context Learning
  - Multishot Prompting
  - Prompting by Example
tags:
  - llm
  - prompt-engineering
  - in-context-learning
related:
  - 思维链提示
  - 结构化输出
  - 检索增强生成
  - 嵌入
  - 迁移学习
  - 上下文窗口管理
  - 大语言模型评审
  - 提示链
---
# 少样本提示

## 概要

少样本提示把少量的示例输入及其期望的输出放在提示中，位于真正的输入之前。模型从示例中领会出模式（标签、格式、详细程度、对边界情况的处理），并把它应用到新的情况上。除了训练它之外，这是引导一个模型做出特定行为的最快捷的方式，而且常常也是最有效的方式。

## 别名

上下文学习（In-Context Learning）、多样本提示（Multishot Prompting）、示例提示（Prompting by Example）。“零样本”指没有示例，“单样本”指一个示例，而“少样本”通常指两个到几十个示例。

## 意图

通过示范而不仅仅是描述来传达一项任务，使一个通用的[大语言模型](https://en.wikipedia.org/wiki/Large_language_model)（LLM）产生符合你的标签、格式和判断取舍的输出，而无需改变它的权重。

## 问题

你经营着一家网上商店，并希望用一个模型把收到的支持邮件路由到五个队列之一：`shipping`（物流）、`returns`（退货）、`billing`（账单）、`product-question`（产品问题）和 `account`（账户）。你写了一条仔细的指令，列出了这些队列以及每一个队列应当包含什么。它对于明显的情况是有效的，而对于其余的情况则摇摆不定。

“我的包裹显示已送达，但我从来没有收到，我能拿回我的钱吗？”被分到了 `billing` 而不是 `shipping`，因为你的团队即使在顾客提到钱的时候，也是在物流队列中处理丢失的包裹。“我能修改订单上的电子邮件吗？”被分到了 `account`，尽管你的团队会把订单修改路由到 `shipping`。有时模型会回答首字母大写的“Shipping”，或者加上一句解释，导致你的解析器出错。

你可以不断地往指令中添加规则，但每一条规则都会衍生出新的歧义，而提示会变成一本没有人能够维护的政策手册。这些决定很容易展示，却很难描述。你的支持主管们可以在十分钟之内标注二十封处于边界的邮件，而这二十个示例所携带的关于你们惯例的信息，比两页规则还要多。

## 背景与制约因素

- **有些惯例展示起来比陈述起来更容易。** 语气、详细程度以及在哪里划定模糊的类别边界，都难以精确地描述。
- **训练既缓慢又昂贵。** 微调是[迁移学习](../迁移学习/)的一种形式，它需要数百或数千个带标注的示例、一条训练流水线以及关于模型托管的决定。你可能还没有那样的数据。
- **上下文是有限的，而且不是免费的。** 每一个示例在每一个请求上都要使用令牌，增加了成本和延迟，并与其他内容争夺[上下文窗口管理](../上下文窗口管理/)所管理的上下文窗口。
- **模型对示例的模仿过于忠实。** 它们模仿的是表面特征（长度、措辞、标签分布），而不仅仅是预期的规则。
- **顺序和选择很重要。** 研究表明，示例的选择和顺序可以让准确率发生大幅度的波动。
- **示例会腐化。** 产品的变化会让旧的示例变得错误，而直到输出质量下降之前都没有人注意到。

## 解决方案

收集一组高质量的、有代表性的输入-输出对，并把其中的一些包含在提示中，其格式与你希望模型输出的样子完全一致。先放指令，然后是示例，然后是真正的输入，让模型来补全这个模式。

Brown 及其同事（2020 年）用 GPT-3 表明，足够大的模型能够进行这种[上下文学习](https://en.wikipedia.org/wiki/In-context_learning)：在得到几个示范之后，它们能够执行从未被明确训练过的任务，有时可以与经过微调的系统一较高下。后来的研究发现，大部分收益来自于展示了标签空间、输入分布和格式，而不仅仅来自于每一个单独配对的正确性（Min 及其同事，2022 年）。换句话说，示例主要是在教模型*这是一种什么样的任务，以及答案看起来是什么样子*，而这正是描述难以做到的。

参与者有：

- **指令**：对任务及其约束的简短陈述。示例并不取代它；它们使它更加清晰。
- **示例库**：一个精心维护的、带有版本的带标注配对集合，其中包括有意加入的边界情况。
- **选择器**：选择哪些示例进入某一个特定的提示。静态选择使用一个固定的集合；动态选择检索与当前输入最相似的示例。
- **格式化器**：一致地呈现示例，要么作为交替出现的用户轮次和助手轮次，要么作为一条消息之内被分隔开的块。
- **模型**：为新的输入补全模式。

动态选择是一种检索：用一个[嵌入](../嵌入/)模型对每一个示例进行嵌入，对收到的输入进行嵌入，然后挑选出最近的邻居。Liu 及其同事（2021 年）发现，语义上相似的示例胜过随机的示例。它与[检索增强生成](../检索增强生成/)使用的是同样的机制，只是你检索的是任务的示范，而不是用来作答的事实。

## 结构

```mermaid
flowchart LR
    I[New input] --> S[Selector]
    B[(Example bank)] --> S
    S --> F[Formatter]
    T[Instruction] --> F
    I --> F
    F --> P[Prompt: instruction, examples, input]
    P --> M[LLM]
    M --> O[Output in the demonstrated format]
```

选择器从示例库中挑选示例，可以是固定的，也可以基于新的输入。格式化器把指令、示例和新的输入组装成一个提示，并以与你所期望的输出格式完全相同的格式呈现每一个示例。模型看到的是一个末尾有一个空缺的模式，并把它填补上。

## 示例

一个带有动态示例选择的工单路由器。它挑选出最相似的带标注邮件，为每一个队列至少保留一个示例，使模型能够看到完整的标签空间，并把示例格式化为之前的对话轮次。

```typescript
const QUEUES = ["shipping", "returns", "billing", "product-question", "account"] as const;
type Queue = (typeof QUEUES)[number];

interface LabeledEmail {
  id: string;
  subject: string;
  body: string;
  queue: Queue;
  embedding: number[];
}

type Message = { role: "user" | "assistant"; content: string };

interface ChatModel {
  complete(args: { system: string; messages: Message[]; maxTokens: number; temperature: number }): Promise<string>;
}

interface Embedder {
  embed(text: string): Promise<number[]>;
}

function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

// Nearest neighbors, plus the best example of any queue not yet covered.
function selectExamples(bank: LabeledEmail[], query: number[], k: number): LabeledEmail[] {
  const ranked = bank
    .map((example) => ({ example, score: cosine(example.embedding, query) }))
    .sort((a, b) => b.score - a.score);

  const chosen = ranked.slice(0, k);
  for (const queue of QUEUES) {
    if (!chosen.some((c) => c.example.queue === queue)) {
      const best = ranked.find((r) => r.example.queue === queue);
      if (best) chosen.push(best);
    }
  }
  // Most similar last, closest to the real input.
  return chosen.sort((a, b) => a.score - b.score).map((c) => c.example);
}

const formatEmail = (subject: string, body: string) => `<email>\nSubject: ${subject}\n\n${body}\n</email>`;

const SYSTEM = `You route customer emails for an online store to one support queue.
Queues: ${QUEUES.join(", ")}.
Missing, late, or damaged deliveries go to shipping, even if the customer asks for money back.
Changes to an order that has not shipped go to shipping.
Answer with the queue name only.`;

export class TicketRouter {
  constructor(
    private readonly model: ChatModel,
    private readonly embedder: Embedder,
    private readonly bank: LabeledEmail[],
    private readonly k = 6,
  ) {}

  async route(subject: string, body: string): Promise<Queue> {
    const query = await this.embedder.embed(`${subject}\n${body}`);
    const examples = selectExamples(this.bank, query, this.k);

    const messages: Message[] = examples.flatMap((ex): Message[] => [
      { role: "user", content: formatEmail(ex.subject, ex.body) },
      { role: "assistant", content: ex.queue },
    ]);
    messages.push({ role: "user", content: formatEmail(subject, body) });

    const answer = (await this.model.complete({ system: SYSTEM, messages, maxTokens: 5, temperature: 0 })).trim();
    const queue = QUEUES.find((q) => q === answer.toLowerCase());
    if (!queue) throw new Error(`Unexpected routing answer: ${JSON.stringify(answer)}`);
    return queue;
  }
}

// Usage
declare const model: ChatModel;
declare const embedder: Embedder;
declare function loadExampleBank(version: string): Promise<LabeledEmail[]>;

const router = new TicketRouter(model, embedder, await loadExampleBank("2026-11"));
const queue = await router.route(
  "Where is my order?",
  "Tracking says delivered yesterday but there is nothing at my door. I'd like a refund.",
);
console.log(queue); // "shipping", following the demonstrated convention
```

指令中仍然陈述了引起麻烦的那两条政策，而示例则对它们进行了示范。示例库是按版本加载的，所以你可以把一次路由上的退化与导致它的示例库变更联系起来。输出会根据允许的标签进行验证，而不是被直接信任；对于任何比单个标签更丰富的东西，把少样本提示与[结构化输出](../结构化输出/)搭配使用。

## 何时使用

- 任务依赖于一些展示起来比描述起来更容易的惯例：类别边界、内部风格、语气、详细程度。
- 你需要一种特定的输出格式，而模型不断地偏离它。
- 你有几十个好的示例，但没有微调所需要的数千个。
- 你希望快速迭代：编辑示例只需要几分钟，而重新训练则需要几天。
- 输入的差异很大，而检索相似的过往案例能为模型提供直接相关的先例。

## 何时不使用

- 一条清晰的指令已经能得到你想要的行为。零样本提示更短、更便宜，并且不会让输出偏向示例的表面特征。
- 你有数千个带标注的示例和很大的处理量。微调一个较小的模型，可能比在每一个请求上为冗长的提示付费更便宜，也更准确。
- 任务需要创造性的多样性。示例会把输出拉向它们自己的措辞和长度。
- 上下文已经被检索到的文档或对话历史占得很满；示例会争夺同样的预算。
- 你更需要逐步的推理，而不是格式。考虑使用[思维链提示](../思维链提示/)，也许可以配上几个推理示例。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无需训练，无需新模型，修改立即生效 | 示例在每一个请求上都要花费令牌、延迟和金钱 |
| 能传达指令无法传达的模糊惯例 | 模型会模仿表面特征：长度、措辞、标签频率 |
| 数据需求很小：少量到几十个示例 | 对选择哪些示例以及以什么顺序排列很敏感 |
| 示例同时也是文档和测试用例 | 随着产品的变化，示例库需要精心维护和版本管理 |
| 动态选择能针对每一个输入作出调整 | 动态选择增加了一次嵌入调用和一个检索索引 |

核心矛盾在于指导与偏差之间。每一个示例都会告诉模型更多关于你想要什么的信息，同时也会把它推向那个示例的特定特征。三个碰巧都很短、并且都被标注为 `shipping` 的示例，会把输出推向简短的回答以及 `shipping`。为了在标签、长度和难度上的多样性来选择示例；包含你所关心的困难情况；并在一个预留的评估集上度量每一次修改的效果，而不是在你一直盯着看的那些案例上。

## 实现要点

- **把示例格式化得与期望的输出完全一样。** 如果你想要光秃秃的标签，就展示光秃秃的标签。如果你想要 JSON，就展示键相同、顺序也相同的 JSON。
- **平衡标签。** Zhao 及其同事（2021 年）记录了多数标签偏差和近因偏差：模型偏爱在提示中经常出现或最后出现的标签。
- **测试对顺序的敏感性。** Lu 及其同事（2022 年）表明，对同样的示例进行重新排列可以大幅改变准确率。评估几种排列顺序，或者把最相似的示例放在最后，并固定这条规则。
- **清楚地进行分隔。** 用标签把示例包裹起来，或者使用单独的对话轮次，使模型能够把示例与真正的输入区分开来。
- **让测试集保持独立。** 不要在同样存在于示例库中的邮件上进行评估。
- **对示例库进行版本管理。** 存储带有 ID 和版本的示例，记录每一个请求使用了哪些示例，并在政策变化时审查示例库。
- **当心私有数据的泄露。** 取自真实顾客消息的示例，需要像任何其他被存储的个人数据一样进行脱敏。

## 已知应用

- GPT-3 的论文“Language Models are Few-Shot Learners”确立了少样本提示作为一种适用于翻译、问答和算术的通用技术的地位。
- Anthropic 和 OpenAI 的提示指南都推荐使用示例来引导格式和风格。
- 诸如 LangChain 之类的提示框架提供了按语义相似度挑选示范的示例选择器。
- DSPy 能够从一个训练集中为一个提示自动选择并自举生成示范。

## 相关模式

- [思维链提示](../思维链提示/)：包含推理步骤的少样本示例，正是思维链最初被展示的方式。
- [结构化输出](../结构化输出/)：强制执行示例只是在鼓励的格式。
- [检索增强生成](../检索增强生成/)：共享同样的检索机制，但检索的是事实而不是示范。
- [嵌入](../嵌入/)：为动态示例选择提供支持。
- [迁移学习](../迁移学习/)：微调把行为固化到权重之中；少样本则在请求时提供它。
- [上下文窗口管理](../上下文窗口管理/)：决定在其他所有内容之外还能放进多少个示例。
- [大语言模型评审](../大语言模型评审/)：评审者常常使用几个评好分的示例来锚定它们的评分。
- [提示链](../提示链/)：链中的每一步都可以带有它自己的小型示例集。

## 参考文献与延伸阅读

- Tom B. Brown 等，“Language Models are Few-Shot Learners”，NeurIPS 2020。<https://arxiv.org/abs/2005.14165>
- Jiachang Liu 等，“What Makes Good In-Context Examples for GPT-3?”，2021 年。<https://arxiv.org/abs/2101.06804>
- Tony Z. Zhao、Eric Wallace、Shi Feng、Dan Klein 和 Sameer Singh，“Calibrate Before Use: Improving Few-Shot Performance of Language Models”，ICML 2021。<https://arxiv.org/abs/2102.09690>
- Yao Lu 等，“Fantastically Ordered Prompts and Where to Find Them: Overcoming Few-Shot Prompt Order Sensitivity”，ACL 2022。<https://arxiv.org/abs/2104.08786>
- Sewon Min 等，“Rethinking the Role of Demonstrations: What Makes In-Context Learning Work?”，EMNLP 2022。<https://arxiv.org/abs/2202.12837>
- Anthropic，“Prompting best practices”，Claude 文档。<https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices>
- Wikipedia，“Prompt engineering”。<https://en.wikipedia.org/wiki/Prompt_engineering>
- Wikipedia，“Few-shot learning”。<https://en.wikipedia.org/wiki/Few-shot_learning>
