---
title: 思维链提示
slug: 思维链提示
category: ai-and-ml
kind: pattern
summary: 要求一个语言模型在给出答案之前先完成中间的推理步骤，使多步骤的问题得到它们所需要的计算。
aliases:
  - CoT
  - 逐步提示
  - 草稿纸提示
  - Step-by-Step Prompting
  - Scratchpad Prompting
tags:
  - llm
  - prompt-engineering
  - reasoning
related:
  - 少样本提示
  - react
  - 提示链
  - 分段与投票
  - 结构化输出
  - 大语言模型评审
  - 评估者-优化者
---
# 思维链提示

## 概要

思维链（CoT）提示要求一个模型在它的最终答案之前写出中间的推理，方法要么是展示包含推理的完整示例，要么是简单地指示它一步一步地思考。在需要好几个相互依赖步骤的问题上（算术、规则应用、规划），这能可靠地提高准确率，因为生成的每一步都会成为下一步的上下文。然后你解析出最终答案，并另行决定如何处理推理（如果需要处理的话）。

## 别名

CoT、逐步提示（Step-by-Step Prompting）、草稿纸提示（Scratchpad Prompting）。许多当前的模型已经把这种行为内置为“扩展思考”或“推理”模式，它们是同一思想经过训练后的形式。

## 意图

给一个[大语言模型](https://en.wikipedia.org/wiki/Large_language_model)（LLM）留出空间，把一个多步骤的问题分解为它能够一次做对一步的若干步骤，而不是强迫它在一次令牌的迸发中直接跳到答案。

## 问题

你的物流团队使用一个模型回答仓库员工关于退货资格的问题。规则并不难，但有好几条：商品可以在送达后 30 天之内退货；电子产品为 15 天之内；已拆封的软件永远不能退货；超过 500 美元的订单需要一位经理的批准；而在 11 月 15 日至 12 月 31 日之间购买的节日商品可以一直退到 1 月 31 日。

一位员工问道：“顾客在 12 月 3 日买了耳机，12 月 6 日送达。今天是 1 月 12 日。他们能退货吗？”模型回答：“不能，15 天的电子产品退货期限已经过了。”这是错误的：这是一次节日购买，所以适用 1 月 31 日的截止日期。

模型的提示中有每一条规则。它所缺少的是应用这些规则的空间。在被要求给出一个单词的回答时，它必须把“能”或“不能”作为它的第一个令牌产生出来，这意味着所有的规则检查、日期运算和优先级决定都必须在单次前向传递之内完成。一个 Transformer 对每一个令牌所做的计算量是固定的；对于带有好几个相互依赖步骤的问题，这常常是不够的。人也不会在脑子里解决这类问题：他们会把日期写下来。

## 背景与制约因素

- **计算与令牌挂钩。** 一个写出更多令牌的模型会进行更多的计算，而写下的每一步都可以作为后续步骤的上下文。
- **有些任务是单步骤的。** 对明确情况的分类、查询以及简单的改写从推理中获益甚微，却无论如何都要付出它的代价。
- **推理要花费令牌和延迟。** 每个请求几百个推理令牌，在金钱上以及在得到第一个有用输出的时间上都会积少成多。
- **可见的推理并不一定是忠实的。** Turpin 及其同事（2023 年）表明，一个模型所陈述的推理可能会遗漏实际驱动它的答案的因素。
- **用户通常想要的是答案，而不是论文。** 推理文本常常不适合直接展示给顾客。
- **下游代码需要一个可以解析的结果。** 先是自由形式的推理、后面跟着一个答案，这样的输出必须被可靠地拆分开来。

## 解决方案

提示模型先产生推理，最后给出答案，并采用一种你的代码可以将两者分开的形态。有三种常见的形式：

- **少样本 CoT**：包含完整的示例，其输出在答案之前展示了推理步骤。这是 Wei 及其同事（2022 年）引入的形式；它很自然地与[少样本提示](../少样本提示/)结合在一起。
- **零样本 CoT**：添加一条诸如“让我们一步一步地思考”的指令。Kojima 及其同事（2022 年）表明，对于大型模型，这句简单的话就能大幅提高在推理基准上的表现。
- **结构化 CoT**：告诉模型要采取哪些步骤（“首先列出适用的规则，然后计算截止日期，然后与今天的日期进行比较”）以及把它们放在哪里，例如放在 `<reasoning>` 标签之内，后面跟着一个 `<answer>` 标签。

对于带有内置推理模式的模型，你通常会开启这种模式并设定一个预算，而不是通过提示来要求步骤；模型经过训练的推理往往比提示出来的推理更好。周围的设计（把推理与答案分开、验证答案、决定展示什么）保持不变。

一个有用的扩展是**自洽性**（self-consistency）（Wang 及其同事，2023 年）：以一个非零的温度采样几条独立的推理链，并取多数的答案。不同的推理链会犯不同的错误，而正确的答案往往是大多数路径都能得出的那一个。这是[分段与投票](../分段与投票/)的一个特例。

参与者有：

- **引出逐步推理的指令或示例**。
- **输出契约**：把推理与最终答案分开的分隔符或模式。
- **解析器**：提取并验证最终答案。
- **可选的聚合器**：采样几条推理链并进行投票。
- **推理的去处**：一份日志、一个调试视图，或者哪里都不去。推理是用于诊断的，而不是一项产品功能，除非你有意把它设计成一项功能。

## 结构

```mermaid
flowchart LR
    Q[Question and rules] --> P[Prompt: reason in tags, then answer]
    P --> M1[LLM sample 1]
    P --> M2[LLM sample 2]
    P --> M3[LLM sample 3]
    M1 --> X[Parse answer]
    M2 --> X
    M3 --> X
    X --> V[Majority vote]
    V --> A[Final answer to user]
    X -. reasoning .-> L[(Debug log)]
```

提示首先要求推理，最后要求一个带标签的答案。在只有一个样本时，你解析出答案并返回它。在使用自洽性时，如图所示，你并行地抽取几个样本，解析每一个答案，并返回多数的那一个。推理进入一份日志，在那里它帮助你调试错误的答案并完善规则，而不会进入用户那里。

## 示例

一个退货资格检查器，它要求结构化的推理，提取一个有类型的答案，并可以选择在几个样本之间进行投票。

```typescript
interface ChatModel {
  complete(args: { system: string; user: string; temperature: number; maxTokens: number }): Promise<string>;
}

type Eligibility = "eligible" | "needs-manager-approval" | "not-eligible";

interface EligibilityAnswer {
  decision: Eligibility;
  deadline: string | null; // ISO date
  reasoning: string;
}

const SYSTEM = `You decide whether an item can be returned, using these rules:
1. Standard items: returnable within 30 days of delivery.
2. Electronics: returnable within 15 days of delivery.
3. Opened software: never returnable.
4. Purchases made between November 15 and December 31: returnable until January 31 of the next year, if that is later than the normal deadline.
5. Orders over $500: eligible returns need manager approval.

Work through the problem inside <reasoning> tags:
- List the facts: category, purchase date, delivery date, today's date, order total, opened or not.
- List which rules apply and which take precedence.
- Compute the deadline and compare it with today's date.
Then give the result inside <answer> tags as: decision=<eligible|needs-manager-approval|not-eligible>; deadline=<YYYY-MM-DD or none>`;

const DECISIONS: readonly Eligibility[] = ["eligible", "needs-manager-approval", "not-eligible"];

function parse(raw: string): EligibilityAnswer {
  const reasoning = raw.match(/<reasoning>([\s\S]*?)<\/reasoning>/)?.[1]?.trim() ?? "";
  const answer = raw.match(/<answer>([\s\S]*?)<\/answer>/)?.[1] ?? "";
  const decision = answer.match(/decision=([a-z-]+)/)?.[1];
  const deadline = answer.match(/deadline=(\d{4}-\d{2}-\d{2}|none)/)?.[1];
  if (!decision || !DECISIONS.includes(decision as Eligibility) || !deadline) {
    throw new Error(`Unparseable answer: ${answer || raw.slice(-200)}`);
  }
  return { decision: decision as Eligibility, deadline: deadline === "none" ? null : deadline, reasoning };
}

export class ReturnEligibility {
  constructor(
    private readonly model: ChatModel,
    private readonly logReasoning: (question: string, reasoning: string) => void,
  ) {}

  async check(question: string, today: string, samples = 1): Promise<EligibilityAnswer> {
    const user = `Today is ${today}.\n${question}`;
    const temperature = samples > 1 ? 0.7 : 0;
    const settled = await Promise.allSettled(
      Array.from({ length: samples }, () =>
        this.model.complete({ system: SYSTEM, user, temperature, maxTokens: 800 }).then(parse),
      ),
    );
    const answers = settled.flatMap((s) => (s.status === "fulfilled" ? [s.value] : []));
    if (answers.length === 0) throw new Error("No parseable answers from the model");

    // Self-consistency: majority vote on decision and deadline together.
    const tally = new Map<string, EligibilityAnswer[]>();
    for (const a of answers) {
      const key = `${a.decision}|${a.deadline}`;
      tally.set(key, [...(tally.get(key) ?? []), a]);
    }
    const winner = [...tally.values()].sort((x, y) => y.length - x.length)[0][0];
    this.logReasoning(question, winner.reasoning);
    return winner;
  }
}

// Usage
declare const model: ChatModel;
const checker = new ReturnEligibility(model, (q, r) => console.debug({ q, reasoning: r }));

const result = await checker.check(
  "Wireless headphones (electronics), unopened, $129. Purchased 2026-12-03, delivered 2026-12-06. Can the customer return them?",
  "2027-01-12",
  3,
);
console.log(result.decision, result.deadline); // eligible 2027-01-31
```

结构化的指令列出了团队自己会采取的步骤，这让推理既更准确，也更容易审计。答案有一种严格的、带标签的格式，所以解析从不依赖于推理文本。调用方在一个确定性的样本与在三个样本之间进行投票之间作出选择，针对每一个调用点用成本换取可靠性。而用户看到的是决定和截止日期，从来看不到草稿过程。

日期运算是一个很适合从模型中完全移除的候选项：给它一个计算截止日期的工具（参见[工具使用](../工具使用/)），并让推理来决定适用哪一条规则。思维链改善了一个模型的算术能力；它并不能让模型变成一台计算器。

## 何时使用

- 任务需要好几个相互依赖的步骤：应用多条规则、算术、比较日期、规划、多跳问题。
- 准确率比几百毫秒和几百个令牌更重要。
- 你需要调试错误的答案；推理常常准确地显示出模型误用了哪一条规则或哪一个事实。
- 你正在构建一个评估者，而在判定之前给出一个简短的理由能提高一致性（参见[大语言模型评审](../大语言模型评审/)）。
- 你希望在一个高价值的决定上进行自洽性投票。

## 何时不使用

- 任务是一个单步骤的查询、提取或者对明确情况的分类。推理增加了成本，却几乎没有收益。
- 模型有一个内置的推理模式。开启它，而不是通过提示来要求步骤，并避免规定与它经过训练的方法相冲突的步骤。
- 延迟至关重要，例如在第一个令牌必须立即到达的自动补全或实时聊天中。
- 你打算把推理作为对决定的解释展示给用户。陈述出来的推理可能是不忠实的；改为根据可以核实的事实来构建解释。
- 步骤是已知并且固定的。把它们编码为一条[提示链](../提示链/)中的独立调用，或者编码为普通的代码，这样你就可以逐步地测试它们。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在多步骤问题上带来巨大的准确率提升 | 更多的输出令牌：更高的成本和延迟 |
| 推理踪迹帮助你调试和改进提示 | 踪迹可能与实际驱动答案的东西并不相符 |
| 添加起来很简单，常常只需要一条指令 | 在简单任务上收益很小，甚至会造成损失 |
| 可以与投票结合，以获得更高的可靠性 | 提取答案需要一份严格的输出契约 |
| 适用于任何能力足够的模型，无需训练 | 推理文本可能包含不适合展示给用户的内容 |

核心矛盾在于思考时间与成本之间。更多的推理令牌在困难的问题上换来了准确率，在简单的问题上则浪费了金钱。有意识地进行路由：把思维链或者更高的推理预算应用于需要它的请求，而让简单的请求直接得到答案。在你自己的评估集上度量准确率的差异，因为基准上的收益并不总是能迁移到你的任务上。

## 实现要点

- **最后给出答案。** 如果模型在推理之前写出了它的答案，推理就变成了对一个已经作出的答案的合理化。
- **在结构上把推理与答案分开。** 使用标签，或者使用一个[结构化输出](../结构化输出/)模式，把 `reasoning` 字段放在 `answer` 字段之前。顺序很重要：模型是按顺序生成字段的。
- **不要把踪迹当作解释来信任。** Lanham 及其同事（2023 年）以及 Turpin 及其同事（2023 年）发现了一些情况，在其中模型的最终答案并不依赖于它们所陈述的推理。把踪迹用于调试，而不是用作合规的证据。
- **默认不让用户看到推理。** 它可能会引用内部规则，包含走不通的思路，或者只是让人困惑。
- **为令牌设定预算。** 设定一个上限，并处理答案标签始终没有出现的被截断的输出。
- **注意温度。** 对于单一的确定性推理链使用零温度；在为自洽性采样推理链时使用一个适中的温度，否则每一个样本都会是一样的。
- **对于困难的问题，考虑使用结构化搜索。** 思维树（Tree of Thoughts）（Yao 及其同事，2023 年）在多条推理路径上进行探索和回溯，但成本要高得多。

## 已知应用

- Wei 及其同事（2022 年）引入了这项技术，并在算术、常识和符号推理基准上展示了巨大的收益。
- “Large Language Models are Zero-Shot Reasoners”让“让我们一步一步地思考”这句触发语广为流行。
- 主要的模型供应商都提供了推理模式（扩展思考、推理强度设置），把这种行为训练到模型之中。
- 包括 Anthropic 在内的供应商提示指南都推荐，在复杂任务上让模型在回答之前先进行思考。
- ReAct 把思维链与工具调用交织在一起，是许多智能体框架的基础。

## 相关模式

- [少样本提示](../少样本提示/)：带有推理的完整示例是引出思维链的最初方式。
- [ReAct](../react/)：让推理步骤与行动和观察交替进行；单独的 CoT 只推理而不行动。
- [提示链](../提示链/)：把推理拆分到由你控制的若干个独立调用之中，而不是由一次调用在内部进行推理。
- [分段与投票](../分段与投票/)：自洽性就是对采样出来的推理链进行投票。
- [结构化输出](../结构化输出/)：给最终答案一个代码可以依赖的严格形态。
- [大语言模型评审](../大语言模型评审/)：评审者通常会在给出判定之前进行简短的推理。
- [评估者-优化者](../评估者-优化者/)：增加了一个外部的评审者，而 CoT 依赖的是模型自己的单次处理。

## 参考文献与延伸阅读

- Jason Wei 等，“Chain-of-Thought Prompting Elicits Reasoning in Large Language Models”，NeurIPS 2022。<https://arxiv.org/abs/2201.11903>
- Takeshi Kojima、Shixiang Shane Gu、Machel Reid、Yutaka Matsuo 和 Yusuke Iwasawa，“Large Language Models are Zero-Shot Reasoners”，NeurIPS 2022。<https://arxiv.org/abs/2205.11916>
- Xuezhi Wang 等，“Self-Consistency Improves Chain of Thought Reasoning in Language Models”，ICLR 2023。<https://arxiv.org/abs/2203.11171>
- Maxwell Nye 等，“Show Your Work: Scratchpads for Intermediate Computation with Language Models”，2021 年。<https://arxiv.org/abs/2112.00114>
- Shunyu Yao 等，“Tree of Thoughts: Deliberate Problem Solving with Large Language Models”，NeurIPS 2023。<https://arxiv.org/abs/2305.10601>
- Miles Turpin、Julian Michael、Ethan Perez 和 Samuel R. Bowman，“Language Models Don't Always Say What They Think: Unfaithful Explanations in Chain-of-Thought Prompting”，NeurIPS 2023。<https://arxiv.org/abs/2305.04388>
- Tamera Lanham 等，“Measuring Faithfulness in Chain-of-Thought Reasoning”，Anthropic，2023 年。<https://arxiv.org/abs/2307.13702>
- Anthropic，“Prompting best practices”，Claude 文档。<https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices>
- Wikipedia，“Chain-of-thought prompting”。<https://en.wikipedia.org/wiki/Chain-of-thought_prompting>
