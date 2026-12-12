---
title: 评估者-优化者
slug: 评估者-优化者
category: ai-and-ml
kind: pattern
summary: 一次大语言模型调用产生一个候选结果，另一次调用根据显式的标准评估它并给出反馈，这个循环不断重复，直到候选结果通过或者预算耗尽。
aliases:
  - 生成者-评审者
  - 生成-评审-改进
  - 评审循环
  - Generator-Critic
  - Generate-Critique-Refine
  - Critic Loop
tags:
  - llm
  - workflows
  - evaluation
  - iterative-refinement
  - quality
related:
  - 反思
  - 大语言模型评审
  - 提示链
  - 护栏
  - 编排者-工作者
  - 人在回路
  - 重试
  - 结构化输出
---
# 评估者-优化者

## 概要

评估者-优化者模式把两种角色配对放在一个循环之中。一个生成者（优化者）产生一个候选答案；一个评估者根据显式的标准检查它，并返回一个带有具体反馈的裁决；生成者利用这个反馈进行修订。当评估者批准或者达到了一个迭代预算时，循环就会停止。当你描述“好”是什么样子比一次性地把它做出来更容易时，这个模式就会奏效。

## 别名

生成者-评审者（Generator-Critic）、生成-评审-改进（Generate-Critique-Refine）、评审循环（Critic Loop）。当同一个模型在没有单独的评估者角色的情况下评审它自己的输出时，这种技术通常被称为自我改进（self-refinement）或[反思](../反思/)。

## 意图

通过把一次性的生成变成一个简短的、由反馈驱动的修订循环，在具有清晰的、可以检查的标准的任务上提高输出的质量，就像一位作者根据编辑的批注改进一份草稿那样。

## 问题

你的产品以十一种语言发布。每一次发布，都有几百条新的界面字符串和发布说明需要翻译成德语。一次单一的模型调用能给出还不错的翻译，但本地化负责人不断地发现同样几类问题：在产品使用正式的“Sie”的地方混进了非正式的“du”，术语表中的术语翻译得不一致（“workspace”在一条字符串中被译为“Arbeitsbereich”，在另一条中却是“Workspace”），诸如 `{count}` 之类的占位符被丢掉或被修改，以及按钮标签因为德语偏长而溢出。

在一个提示中要求满足所有这些规则会有一点帮助。模型仍然会在一些字符串上漏掉一些规则，而在一位评审者阅读每一行之前，没有人知道是哪些。负责人注意到，当她指出一个具体的问题时（“这里用的是 du；我们的风格是 Sie”），模型在下一次尝试中会可靠地修复它。模型能够修复它无法在第一次就始终做对的东西。

## 背景与制约因素

- **标准是显式的。** 风格指南、术语表、长度限制以及占位符规则都可以被写下来并进行检查。
- **反馈有可度量的帮助。** 当被具体地告知哪里出了错时，模型会有所改进，而这正是让一个循环值得去做的条件。
- **有些检查是确定性的，另一些则需要判断。** 保留占位符是一个正则表达式的问题；自然的语气则不是。
- **每一轮都有成本。** 每一次迭代都会增加两次模型调用以及延迟。
- **评估者可能会出错。** 一个宽松的评估者会批准糟糕的输出；一个严苛的评估者永远什么也不批准，而一个有偏差的评估者会奖励错误的品质。
- **循环可能会振荡。** 修复一个问题可能会重新引入另一个问题，所以后来的候选结果并不总是更好。

## 解决方案

把角色分开，并给评估者一份评分细则。

参与者有：

- **生成者（优化者）**：一次大语言模型调用，它根据任务产生一个候选结果，在之后的轮次中，则根据上一个候选结果以及评估者的反馈来产生。
- **评估者**：一次大语言模型调用（并在可能的地方加上确定性的代码），它根据带有名称的标准为候选结果打分，并返回一个通过或失败的裁决，外加可以付诸行动的反馈。用一个大语言模型作为评估者，就是在一个循环之内应用[大语言模型评审](../大语言模型评审/)技术。
- **评分细则**：显式的标准，最好带有通过和失败的示例。这是这个模式中最重要的产物。
- **循环控制器**：运行各个轮次、强制执行迭代预算、跟踪迄今为止最好的候选结果，并决定在预算耗尽时返回什么的代码。

把廉价的确定性检查放在前面。如果占位符缺失了，就没有理由花一次模型调用去评判语气；代码检查可以免费地产生精确的反馈。把大语言模型评估者用于需要判断的标准。

它与邻居们有何不同：

- 与[反思](../反思/)不同：反思通常意味着一个模型评审它自己的工作，并且常常是在同一个上下文中。评估者-优化者给评估者一个独立的提示、评分细则，有时还有一个不同的模型，这减少了批准自己输出的倾向。
- 与[护栏](../护栏/)不同：护栏会阻止或过滤违反政策的输出。评估者返回的是旨在改进下一个候选结果的反馈。
- 与[重试](../重试/)不同：一次重试是在一次瞬时故障之后重复同一个请求。在这里，每一轮都携带着新的信息。
- 与一道[提示链](../提示链/)关卡不同：一道关卡通常是一项代码检查；一个评估者可以评判代码无法度量的品质。

这个循环是一种由语言反馈引导的[爬山法](https://en.wikipedia.org/wiki/Hill_climbing)，并且也有着同样的弱点：它在局部进行改进，可能会停滞或者徘徊。有界限的轮次以及对迄今为止最好结果的跟踪，并不是可有可无的附加功能。

## 结构

```mermaid
flowchart LR
    T[Task + rubric] --> G[Generator]
    G --> C[Candidate]
    C --> D{Deterministic checks}
    D -- fail --> FB[Feedback]
    D -- pass --> E{LLM evaluator}
    E -- fail --> FB
    FB --> G
    E -- pass --> Out[Accepted output]
    FB -. budget exhausted .-> Best[Best candidate + issues for human review]
```

生成者产生一个候选结果。代码检查先运行；如果它们通过了，大语言模型评估者就根据评分细则给候选结果打分。任何失败都会变成下一轮生成的具体反馈。控制器记住得分最高的候选结果，而当预算耗尽时，它会返回那个候选结果以及尚未解决的问题，使一个人可以完成剩下的工作。

## 示例

下面的循环把界面字符串翻译成德语。代码检查占位符和长度；模型评估正式程度、术语表的使用以及准确性。

```typescript
interface ModelClient {
  complete(req: { model: string; system: string; prompt: string; json?: boolean; temperature?: number }): Promise<string>;
}

interface UiString { key: string; source: string; maxLength: number }
interface Verdict { pass: boolean; score: number; issues: string[] }
interface Outcome { key: string; text: string; accepted: boolean; rounds: number; issues: string[] }

const GLOSSARY: Record<string, string> = { workspace: "Arbeitsbereich", invoice: "Rechnung", "sign in": "anmelden" };

const RUBRIC = [
  "1. Formal address: use Sie, never du.",
  "2. Glossary terms must use exactly the given German term.",
  "3. Meaning must match the source; no additions or omissions.",
  "4. Natural, idiomatic German for a software interface.",
].join("\n");

function checkMechanics(s: UiString, text: string): string[] {
  const issues: string[] = [];
  const placeholders = s.source.match(/\{\w+\}/g) ?? [];
  for (const p of placeholders) if (!text.includes(p)) issues.push(`Placeholder ${p} must appear unchanged.`);
  if (text.length > s.maxLength) issues.push(`Text is ${text.length} characters; limit is ${s.maxLength}. Shorten it.`);
  return issues;
}

export class TranslationLoop {
  constructor(private readonly model: ModelClient, private readonly maxRounds = 3) {}

  private async generate(s: UiString, previous?: { text: string; issues: string[] }): Promise<string> {
    const glossary = Object.entries(GLOSSARY).map(([en, de]) => `${en} = ${de}`).join("; ");
    const prompt = previous
      ? `Source: ${s.source}\nYour previous translation: ${previous.text}\nFix these issues:\n- ${previous.issues.join("\n- ")}`
      : `Source: ${s.source}`;
    const raw = await this.model.complete({
      model: "writer",
      system: `Translate English UI text to German. Rules:\n${RUBRIC}\nGlossary: ${glossary}\nMax ${s.maxLength} characters. Reply with the translation only.`,
      prompt,
      temperature: 0.3,
    });
    return raw.trim();
  }

  private async evaluate(s: UiString, text: string): Promise<Verdict> {
    const mechanical = checkMechanics(s, text);
    if (mechanical.length > 0) return { pass: false, score: 0, issues: mechanical };

    const raw = await this.model.complete({
      model: "reviewer",
      system: [
        "You review German UI translations against this rubric:",
        RUBRIC,
        `Glossary: ${JSON.stringify(GLOSSARY)}`,
        "Be strict but specific. Each issue must say what to change.",
        'Reply as JSON {"score": 0-10, "issues": string[]}. An empty issues list means it passes.',
      ].join("\n"),
      prompt: `Source: ${s.source}\nTranslation: ${text}`,
      json: true,
      temperature: 0,
    });
    try {
      const v = JSON.parse(raw) as { score?: number; issues?: string[] };
      const issues = Array.isArray(v.issues) ? v.issues : ["Evaluator returned no issue list."];
      const score = typeof v.score === "number" ? v.score : 0;
      return { pass: issues.length === 0 && score >= 8, score, issues };
    } catch {
      return { pass: false, score: 0, issues: ["Evaluator output was not valid JSON."] };
    }
  }

  async translate(s: UiString): Promise<Outcome> {
    let best = { text: "", score: -1, issues: [] as string[] };
    let previous: { text: string; issues: string[] } | undefined;

    for (let round = 1; round <= this.maxRounds; round++) {
      const text = await this.generate(s, previous);
      const verdict = await this.evaluate(s, text);
      if (verdict.score > best.score) best = { text, score: verdict.score, issues: verdict.issues };
      if (verdict.pass) return { key: s.key, text, accepted: true, rounds: round, issues: [] };
      previous = { text, issues: verdict.issues };
    }
    return { key: s.key, text: best.text, accepted: false, rounds: this.maxRounds, issues: best.issues };
  }
}
```

对一批字符串运行它，未被接受的字符串会连同评估者的批注一起被转给一位人工译者：

```typescript
declare const model: ModelClient;
declare function saveTranslation(key: string, locale: string, text: string): Promise<void>;
declare function queueForTranslator(outcome: Outcome): Promise<void>;

const strings: UiString[] = [
  { key: "billing.invoice_ready", source: "Your invoice for {month} is ready to download.", maxLength: 70 },
  { key: "workspace.invite", source: "Invite people to your workspace", maxLength: 40 },
  { key: "auth.signin_prompt", source: "Sign in to continue", maxLength: 30 },
];

const loop = new TranslationLoop(model, 3);
for (const s of strings) {
  const outcome = await loop.translate(s);
  if (outcome.accepted) await saveTranslation(outcome.key, "de-DE", outcome.text);
  else await queueForTranslator(outcome);
  console.info(`${outcome.key}: ${outcome.accepted ? "accepted" : "needs review"} after ${outcome.rounds} round(s)`);
}
```

代码中有两个选择最为重要。评估者在温度为零的情况下运行，使用的提示（以及在这里使用的模型名称）与生成者不同，这让它的裁决更加一致，也更少自我吹捧。而循环返回的是最好的候选结果，而不是最后一个，因为第三轮并不保证会胜过第二轮。

## 何时使用

- 你有清晰的评估标准（一份风格指南、一份评分细则、测试、一份术语表），可以由一个模型或代码来应用。
- 人对一份草稿的反馈能够明显地改进结果，而一个模型能够给出类似的反馈。
- 第一遍的质量已经接近，但还不可靠，而与错误的代价相比，几次额外调用的成本很小。
- 有些标准可以被确定性地检查（占位符、长度、能够编译、测试通过），这给了循环精确而廉价的反馈。
- 典型的领域：有细微差别的翻译、按照严格的风格指南进行写作、必须通过测试的代码，以及由评估者决定是否需要更多搜索的搜索任务。

## 何时不使用

- 你无法说清“更好”意味着什么。一个模糊的评估者会产生模糊的反馈以及随机的漂移。
- 评估者在评判方面并不比生成者在产出方面更强；你会批准你本来就会犯的那些错误。
- 单靠一项确定性的检查就足够了。使用一道带有重试的[提示链](../提示链/)关卡；你并不需要一个模型来评判一个正则表达式。
- 延迟至关重要，而第一份草稿通常已经足够好了。
- 输出会直接进入一个不可逆的操作。一个评估者可以减少错误；它并不能取代针对高风险决定的[人在回路](../人在回路/)审批。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 捕获并修复一次单遍所遗漏的错误 | 每一轮都会增加两次调用的成本和延迟 |
| 反馈是具体的，所以当标准清晰时，修订会很快收敛 | 评估者的偏差和宽松限制了可以达到的质量 |
| 尚未解决的问题会附带一个解释，供人工评审者参考 | 循环可能会振荡或停滞而没有改进 |
| 把廉价的代码检查与模型的判断结合起来 | 设计评分细则和校准评估者需要实实在在的努力 |
| 评估者的分数同时也是质量方面的遥测数据 | 生成者可能会学会满足评估者，而不是满足用户 |

核心矛盾在于评估者的严格程度与循环的收敛之间。一个严格的评估者会提高质量，但批准得更少，花费更多的轮次，并把更多的条目交给人；一个宽松的评估者收敛得很快，却会放过错误。像校准任何分类器那样校准它：收集由人标注的样本，度量评估者与人一致的频率，并调整评分细则和阈值，直到分歧可以接受为止。关于大语言模型评审者的研究显示出可度量的偏差，例如偏爱更长的答案或者评审者自己的风格，所以要明确地检查这些偏差，而不是假定评估者是中立的。

## 实现要点

- **先写评分细则。** 把标准写成带编号的、可以检验的陈述，与两个角色共享，并包含通过和失败的示例。
- **代码检查先于模型检查。** 在为判断付费之前，先编译、运行测试、验证模式并统计字符数。
- **让反馈可以付诸行动。** 要求评估者把问题表述为修改（“用 Sie 代替 du”），而不仅仅是给出分数。
- **保留最好的，而不是最后的。** 跟踪每一轮的分数，并在预算耗尽时返回得分最高的候选结果。
- **给一切设限。** 限制轮次（两到四轮是典型的）和令牌总数。如果分数不再提高，就提前停止。
- **把评估者分开。** 不同的提示，温度为零，并且如果可能的话使用一个不同的模型，使它不会简单地批准它自己的风格。与生成者共享评分细则，但把评估者的通过阈值保留在代码中。
- **使用结构化的裁决。** [结构化输出](../结构化输出/)让裁决保持可以解析，并让评分变得可以审计。
- **评估评估者。** 定期抽取被接受和被拒绝的输出交给人工评审，并跟踪一致率随时间的变化。

## 已知应用

- Anthropic 的“Building effective agents”把文学翻译以及复杂的搜索任务（由一个评估者决定是否有必要进行进一步的搜索）作为评估者-优化者工作流的示例。
- Self-Refine（Madaan 等，2023 年）表明，用同一个模型迭代地进行生成、反馈和改进，可以在对话回复和代码优化等任务上改善结果。
- Reflexion（Shinn 等，2023 年）让智能体存储来自失败尝试的语言反馈，并在下一次尝试中使用它，从而在编程和决策基准上改善了结果。
- 代码生成工具通常会在编译错误和失败的测试上循环，由一个确定性的评估者驱动着同样的循环。

## 相关模式

- [反思](../反思/)：自我评审的变体，由生成者评估它自己的输出。
- [大语言模型评审](../大语言模型评审/)：这个模式在一个循环之内运行的评估技术；也涵盖了评估者的偏差。
- [提示链](../提示链/)：在固定的步骤之间使用代码关卡；评估者-优化者用模型的判断取代或扩展了一道关卡。
- [护栏](../护栏/)：阻止违反政策的行为，而不是改进输出。
- [编排者-工作者](../编排者-工作者/)：常常把它的综合步骤包裹在一个评估者循环之中。
- [人在回路](../人在回路/)：当循环无法收敛时的上报途径。
- [重试](../重试/)：重复一个完全相同的请求；评估者-优化者则带着新的反馈进行重复。
- [结构化输出](../结构化输出/)：让裁决保持机器可读。

## 参考文献与延伸阅读

- Erik Schluntz 和 Barry Zhang，“Building effective agents”，Anthropic Engineering，2024 年 12 月。<https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic，GitHub 上的 claude-cookbooks 代码仓库，“patterns/agents”目录，其中包括一个评估者-优化者示例。<https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Aman Madaan 等，“Self-Refine: Iterative Refinement with Self-Feedback”，NeurIPS 2023。<https://arxiv.org/abs/2303.17651>
- Noah Shinn 等，“Reflexion: Language Agents with Verbal Reinforcement Learning”，NeurIPS 2023。<https://arxiv.org/abs/2303.11366>
- Lianmin Zheng 等，“Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena”，NeurIPS 2023 Datasets and Benchmarks。记录了大语言模型评审者中的位置偏差、冗长偏差和自我增强偏差。<https://arxiv.org/abs/2306.05685>
- Yilun Du 等，“Improving Factuality and Reasoning in Language Models through Multiagent Debate”，2023 年。<https://arxiv.org/abs/2305.14325>
- Chip Huyen，*AI Engineering: Building Applications with Foundation Models*，O'Reilly Media，2025 年。涵盖了以 AI 作为评审者的评估。
- Wikipedia，“Hill climbing”。<https://en.wikipedia.org/wiki/Hill_climbing>
