---
title: 提示链
slug: 提示链
category: ai-and-ml
kind: pattern
summary: 把一项任务拆分为一个固定的大语言模型调用序列，每一次调用处理上一次调用的输出，并在各步骤之间由代码检查结果。
aliases:
  - 大语言模型链
  - 提示流水线
  - 顺序工作流
  - LLM Chain
  - Prompt Pipeline
  - Sequential Workflow
tags:
  - llm
  - workflows
  - pipelines
  - decomposition
related:
  - 增强型大语言模型
  - 管道与过滤器
  - 大语言模型路由
  - 编排者-工作者
  - 评估者-优化者
  - 结构化输出
  - 护栏
  - 思维链提示
---
# 提示链

## 概要

提示链把一项任务分解为一系列固定的步骤，每一个步骤由它自己的语言模型调用来处理，而每一次调用都会使用前一次调用的输出。在各步骤之间，普通的代码可以检查中间结果（一道“关卡”），并停止、重试或者分支。你用一点点延迟换取更高的准确性，因为每一次调用都只做一项模型所擅长的狭窄工作。

## 别名

大语言模型链（LLM Chain）、提示流水线（Prompt Pipeline）、顺序工作流（Sequential Workflow）。Microsoft 的智能体编排指南把多智能体的版本称为“顺序编排”（sequential orchestration）。

## 意图

通过一次只给模型一个范围明确的子任务，并在一个早期步骤中的错误会毁掉下游一切的地方插入程序化的检查，在一项多步骤的任务上获得可靠的结果。

## 问题

你的交易平台让卖家上传几张照片和一段粗略的说明（“蓝色美利奴毛衣，M 码，穿过两次，左袖有一处小抽丝”）。你想要一个完整的商品信息：用于搜索筛选的结构化属性、一个合规的标题、一段友好的描述，以及英语和西班牙语的版本。

第一次尝试是一个大提示：“提取属性，写一个不超过 80 个字符的标题，写一段提到瑕疵的描述，遵守我们的禁用词列表，并以 JSON 输出英语和西班牙语。”它基本上是可行的。然后报告来了。有些标题超过了 80 个字符。有些描述遗漏了瑕疵，而对于二手商品来说这是一个法律问题。西班牙语版本有时会把品牌名称也翻译了。当出了问题时，你无法分辨模型丢掉了哪一条指令，而对提示的每一次修复都会破坏其他的东西。

模型之所以失败，并不是因为这项任务超出了它的能力。而是因为一次调用要同时兼顾十几条指令，而分散在所有指令上的注意力在每一条上都更薄了。

## 背景与制约因素

- **狭窄的提示更加准确。** 一个被要求做一件事情的模型，比一个被要求做六件事情的模型更能遵循指令。
- **有些步骤可以由代码检查。** 长度限制、必填字段和禁用词并不需要一个模型来验证。
- **错误会叠加。** 在第一步中提取出的一个错误属性，会污染标题、描述和翻译。
- **延迟和成本会累积。** 每多一次调用就多一次往返和一些令牌。
- **可调试性很重要。** 当输出出错时，你希望确切地看到是哪一个步骤产生了这个错误。
- **步骤是事先已知的。** 对于这一类任务，你可以在看到输入之前就把这个序列写下来。

## 解决方案

把任务写成一条由模型调用组成的[流水线](https://en.wikipedia.org/wiki/Pipeline_(software))。每一个步骤都有它自己的提示、它自己的输入和输出类型，并在有用的地方有一道关卡，在下一个步骤运行之前检查输出。

参与者有：

- **步骤**：单独的模型调用，每一个都有一个聚焦的提示。一个步骤可以是一个带有它自己的工具或检索的[增强型大语言模型](../增强型大语言模型/)。
- **关卡**：步骤之间的确定性检查（模式验证、长度检查、必需的内容）。一道关卡可以通过、失败，或者要求上一个步骤带着反馈再试一次。
- **链运行器**：按顺序执行步骤、应用关卡、记录每一个中间输出并处理失败的代码。
- **上下文**：从一个步骤传递到下一个步骤的有类型的数据。让它保持显式；每一个步骤都应当只接收它所需要的东西。

序列是由你固定的，而不是由模型选择的。这正是提示链与[编排者-工作者](../编排者-工作者/)（由一个模型在运行时决定子任务）以及与[大语言模型路由](../大语言模型路由/)（由一个模型挑选几条路径之一）的区别所在。一个链可以把一个路由器作为它的步骤之一，但链本身是一条直线。

提示链把通用的[管道与过滤器](../管道与过滤器/)风格应用于模型调用。区别在于过滤器是什么：它们是其输出需要检查的概率性组件，这就是为什么关卡是这个模式的一等组成部分，而不是事后的补充。

## 结构

```mermaid
flowchart LR
    In[Seller notes] --> S1[Extract attributes]
    S1 --> G1{Gate: schema valid?}
    G1 -- no --> S1
    G1 -- yes --> S2[Write title and description]
    S2 --> G2{Gate: length, defects, banned words}
    G2 -- no --> S2
    G2 -- yes --> S3[Translate]
    S3 --> Out[Listing]
    G1 -- retries exhausted --> F[Flag for human review]
    G2 -- retries exhausted --> F
```

运行器调用提取步骤，根据一个模式验证结果，如果失败了就带着验证错误循环回去。文案撰写步骤只接收经过验证的属性，而它的关卡在代码中检查硬性规则。翻译步骤接收的是已经完成的英语文本。如果任何一道关卡在几次尝试之后仍然失败，这个条目就会交给一个人，而不是被发布出去。

## 示例

这个示例用三个步骤和两道关卡构建一条商品信息。每一个步骤都是一个小函数；运行器处理重试并保留一份踪迹。

```typescript
interface ModelClient {
  complete(req: { system: string; prompt: string; json?: boolean }): Promise<string>;
}

interface Attributes {
  category: string;
  brand: string | null;
  color: string;
  size: string | null;
  material: string | null;
  condition: "new" | "like-new" | "good" | "fair";
  defects: string[];
}

interface Copy { title: string; description: string }
interface Listing { attributes: Attributes; en: Copy; es: Copy }

class GateError extends Error {}

type Gate<T> = (value: T) => void; // throws GateError with a message the model can act on

interface TraceEntry { step: string; attempt: number; output: string; error?: string }

async function runStep<T>(
  name: string,
  trace: TraceEntry[],
  call: (feedback: string | null) => Promise<string>,
  parse: (raw: string) => T,
  gate: Gate<T>,
  maxAttempts = 3,
): Promise<T> {
  let feedback: string | null = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const raw = await call(feedback);
    try {
      const value = parse(raw);
      gate(value);
      trace.push({ step: name, attempt, output: raw });
      return value;
    } catch (error) {
      feedback = error instanceof Error ? error.message : String(error);
      trace.push({ step: name, attempt, output: raw, error: feedback });
    }
  }
  throw new GateError(`Step "${name}" failed after ${maxAttempts} attempts: ${feedback}`);
}

const CONDITIONS = ["new", "like-new", "good", "fair"] as const;
const BANNED = [/\bauthentic\b/i, /\bguaranteed\b/i, /\bbest price\b/i];

const attributesGate: Gate<Attributes> = (a) => {
  if (!a.category || !a.color) throw new GateError("category and color are required");
  if (!CONDITIONS.includes(a.condition)) throw new GateError(`condition must be one of ${CONDITIONS.join(", ")}`);
  if (!Array.isArray(a.defects)) throw new GateError("defects must be an array, possibly empty");
};

const copyGate = (attributes: Attributes): Gate<Copy> => (c) => {
  if (c.title.length > 80) throw new GateError(`title is ${c.title.length} characters; maximum is 80`);
  for (const defect of attributes.defects) {
    const keyword = defect.split(" ").at(-1) ?? defect;
    if (!c.description.toLowerCase().includes(keyword.toLowerCase())) {
      throw new GateError(`description must mention the defect "${defect}"`);
    }
  }
  const banned = BANNED.find((re) => re.test(c.title) || re.test(c.description));
  if (banned) throw new GateError(`remove the phrase matching ${banned}`);
};

const withFeedback = (prompt: string, feedback: string | null) =>
  feedback ? `${prompt}\n\nYour previous answer was rejected: ${feedback}. Fix that and answer again.` : prompt;

export async function buildListing(model: ModelClient, sellerNotes: string): Promise<{ listing: Listing; trace: TraceEntry[] }> {
  const trace: TraceEntry[] = [];

  const attributes = await runStep(
    "extract",
    trace,
    (fb) => model.complete({
      system: "Extract product attributes from seller notes. Reply with JSON only. Use null when unknown.",
      prompt: withFeedback(`Seller notes:\n${sellerNotes}`, fb),
      json: true,
    }),
    (raw) => JSON.parse(raw) as Attributes,
    attributesGate,
  );

  const en = await runStep(
    "copywrite",
    trace,
    (fb) => model.complete({
      system: "Write a marketplace title (max 80 characters) and a two-paragraph description. Mention every defect plainly. Reply as JSON {title, description}.",
      prompt: withFeedback(`Attributes:\n${JSON.stringify(attributes)}`, fb),
      json: true,
    }),
    (raw) => JSON.parse(raw) as Copy,
    copyGate(attributes),
  );

  const es = await runStep(
    "translate",
    trace,
    (fb) => model.complete({
      system: "Translate this listing to Latin American Spanish. Keep brand names unchanged. Reply as JSON {title, description}.",
      prompt: withFeedback(JSON.stringify(en), fb),
      json: true,
    }),
    (raw) => JSON.parse(raw) as Copy,
    (c) => {
      if (c.title.length > 80) throw new GateError("title over 80 characters");
      if (attributes.brand && !c.title.includes(attributes.brand)) throw new GateError(`keep the brand "${attributes.brand}" unchanged`);
    },
  );

  return { listing: { attributes, en, es }, trace };
}
```

使用它的是普通的应用程序代码。一次关卡失败会变成一个评审任务，而不是一条糟糕的商品信息。

```typescript
declare const model: ModelClient;
declare function publish(listing: Listing): Promise<void>;
declare function sendToReview(notes: string, reason: string): Promise<void>;

const notes = "Blue Patagonia merino sweater, size M, worn twice, small pull on left sleeve";
try {
  const { listing, trace } = await buildListing(model, notes);
  console.info(`built listing in ${trace.length} model calls`);
  await publish(listing);
} catch (error) {
  if (error instanceof GateError) await sendToReview(notes, error.message);
  else throw error;
}
```

请注意，文案撰写步骤从来看不到卖家的原始说明，只能看到经过验证的属性。这种隔离是有意为之的：它阻止了模型重新引入未经验证的说法，并且意味着描述中的一个缺陷总是可以追溯到属性或者文案撰写提示之一。

## 何时使用

- 任务可以干净地分解为一个已知的、固定的子任务序列（列提纲，然后起草，然后编辑）。
- 一次性的提示正在丢掉指令，而每一条指令单独来看都很容易。
- 中间结果可以在代码中被低成本地检查，所以你可以及早地捕获错误。
- 你需要审计或调试输出，并希望看到一个错误是在过程中的哪个位置进入的。
- 不同的步骤可以从不同的模型、温度或工具中受益（用一个小模型进行提取，用一个更强的模型进行写作）。

## 何时不使用

- 一次调用已经达到了你的质量标准。额外的步骤只会增加延迟和成本。
- 子任务无法事先知道，并且取决于输入。使用[编排者-工作者](../编排者-工作者/)。
- 子任务彼此独立。用[分段与投票](../分段与投票/)并行地运行它们，而不是按顺序运行。
- 步骤之间需要紧密的来回交互，信息双向流动。一个链只能向前流动；考虑一个[评估者-优化者](../评估者-优化者/)循环或一个智能体。
- 交互延迟至关重要，而每一个步骤都必须发生在用户请求的路径上。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一次调用都只有一项狭窄的工作，这改善了指令遵循 | 总延迟是每一个步骤的总和 |
| 关卡在错误叠加之前就捕获它们 | 需要编写、版本化和评估更多的提示 |
| 中间输出让故障很容易被定位 | 在一个早期步骤中丢失的信息以后无法再找回 |
| 各个步骤可以使用不同的模型和设置 | 过度拆分会移除一个步骤做好其工作所需要的上下文 |
| 确定性的控制流易于测试和推理 | 僵硬的序列无法适应不寻常的输入 |

核心矛盾在于分解与上下文之间。每一次拆分都会让一个步骤变得更容易、更可检查，同时也会缩小那个步骤所能看到的东西。在中间输出是一个自然的、可以检查的产物（结构化属性、一份提纲、一份草稿）的地方进行拆分，并把下一个步骤真正需要的一切都向前传递。如果你发现自己“以防万一”而把原始输入传给每一个步骤，那么这个链可能是在错误的地方被拆分了。

## 实现要点

- **给边界加上类型。** 在步骤之间使用[结构化输出](../结构化输出/)或 JSON 模式，使关卡可以验证字段，而不是解析散文。
- **把关卡的错误反馈回去。** 一次带着具体拒绝理由的重试，比一次盲目的重试收敛得快得多。
- **限制重试次数并上报。** 每一道关卡都需要一个出口：一个后备方案、一个人工评审队列，或者一个明确的错误。对于传输错误，配合使用[重试](../重试/)策略，它与关卡失败是两个不同的关切。
- **保留一份踪迹。** 存储每一个步骤的提示、输出以及关卡的裁决。它是你主要的调试和评估工具。
- **按步骤进行评估。** 为每一个步骤构建一个小的测试集。提取方面的退化应当在提取的评估中显现出来，而不仅仅是在端到端的分数中。
- **不要与思维链混淆。** [思维链提示](../思维链提示/)要求一次调用一步一步地推理；提示链则进行多次单独的调用，并在它们之间插入代码。
- **注意跨步骤的注入。** 一个步骤的输出是下一个步骤的输入。如果一个早期步骤处理的是不可信的文本，那么也要把它的输出当作不可信的。

## 已知应用

- Anthropic 的“Building effective agents”把提示链列为第一个工作流模式，其中的例子包括撰写营销文案然后翻译它，或者写一份提纲、检查它、然后再写出文档。
- Wu、Terry 和 Cai 的“AI Chains”研究（CHI 2022）发现，链式调用改善了用户的掌控感以及他们调试模型行为的能力。
- LangChain 最初的核心抽象就是模型调用的“链”，而 LangGraph、Vercel AI SDK 和 Microsoft 的 Semantic Kernel 都记录了顺序式的大语言模型工作流。
- DSPy 把一个模型调用链当作一个程序，其提示可以被自动地优化。

## 相关模式

- [增强型大语言模型](../增强型大语言模型/)：每一个步骤所使用的构件。
- [管道与过滤器](../管道与过滤器/)：提示链应用于模型调用的通用架构风格。
- [大语言模型路由](../大语言模型路由/)：挑选一条路径，而不是走一个固定的序列；常常是一个链的第一个步骤。
- [编排者-工作者](../编排者-工作者/)：在步骤无法事先固定时使用。
- [分段与投票](../分段与投票/)：针对独立子任务的并行对应物。
- [评估者-优化者](../评估者-优化者/)：当质量是主观的时，在一个循环中用一个模型评审者取代代码关卡。
- [结构化输出](../结构化输出/)：让步骤之间的交接变得有类型并且可以检查。
- [护栏](../护栏/)：关卡是一种轻量级的、局限于步骤的护栏形式。

## 参考文献与延伸阅读

- Erik Schluntz 和 Barry Zhang，“Building effective agents”，Anthropic Engineering，2024 年 12 月。<https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic，GitHub 上的 claude-cookbooks 代码仓库，“patterns/agents”目录，其中包括一个涵盖链式调用的基本工作流笔记本。<https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Tongshuang Wu、Michael Terry 和 Carrie J. Cai，“AI Chains: Transparent and Controllable Human-AI Interaction by Chaining Large Language Model Prompts”，CHI 2022。<https://arxiv.org/abs/2110.01691>
- Omar Khattab 等，“DSPy: Compiling Declarative Language Model Calls into Self-Improving Pipelines”，2023 年。<https://arxiv.org/abs/2310.03714>
- Lei Wang 等，“Plan-and-Solve Prompting: Improving Zero-Shot Chain-of-Thought Reasoning by Large Language Models”，ACL 2023。<https://arxiv.org/abs/2305.04091>
- Microsoft，“AI agent orchestration patterns”，Azure Architecture Center。涵盖了顺序编排。<https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年。其中管道与过滤器一章描述了这种底层风格。<https://www.enterpriseintegrationpatterns.com/>
- Chip Huyen，*AI Engineering: Building Applications with Foundation Models*，O'Reilly Media，2025 年。
