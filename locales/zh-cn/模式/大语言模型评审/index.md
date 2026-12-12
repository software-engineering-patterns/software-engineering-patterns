---
title: 大语言模型评审
slug: 大语言模型评审
category: ai-and-ml
kind: pattern
summary: 在一份评分标准的指导下，使用一个语言模型对一个 AI 系统的输出进行评分或比较，使你能够以人工评审无法达到的规模评估质量。
aliases:
  - 模型评分评估
  - AI 评审
  - 大语言模型评估器
  - Model-Graded Evaluation
  - AI Judge
  - LLM Evaluator
tags:
  - llm
  - evaluation
  - testing
  - quality
related:
  - 评估者-优化者
  - 人在回路
  - 护栏
  - 持续模型评估
  - 结构化输出
  - 思维链提示
  - a-b-测试
  - 反思
---
# 大语言模型评审

## 概要

大语言模型评审（LLM-as-a-Judge）使用一个[大语言模型](https://en.wikipedia.org/wiki/Large_language_model)（LLM），根据一份书面的评分标准，评估另一个模型（或者同一个模型）的输出。评审者给单个答案打分，从两个答案中挑出更好的一个，或者检查一项特定的属性，例如对来源的忠实性。一旦你证明了它与人工评分者的一致程度足够高，它就能让你以 API 调用的成本每小时评估成千上万个输出。

## 别名

模型评分评估（Model-Graded Evaluation）、AI 评审（AI Judge）、大语言模型评估器（LLM Evaluator）。当几个评审模型进行投票时，其结果有时被称为陪审团或评审小组。

## 意图

为开放式的模型输出提供快速、廉价、可重复的质量度量，在这些场合，精确匹配的测试不起作用，而人工评审又太慢或太昂贵，无法在每一次修改时都运行。

## 问题

你的团队维护着一个为客服人员总结顾客工单的支持助手。你想换用一个更便宜的模型，并且你已经重写了提示。质量是提高了还是降低了？

单元测试无法告诉你。不存在唯一正确的摘要，所以你无法比较字符串。来自[机器翻译评估](https://en.wikipedia.org/wiki/Evaluation_of_machine_translation)的经典重叠度指标，例如 BLEU（Bilingual Evaluation Understudy）和 ROUGE（Recall-Oriented Understudy for Gisting Evaluation），奖励的是与一个参考答案在词语上的重叠，而这与一份摘要是否有用的相关性很差。人工评审是有效的：上个季度，两位支持主管花了一天时间给 150 份摘要评分。但你每周都会修改提示，而每一次修改都要花费资深人员一天的时间是不可持续的。所以在实践中，修改是凭感觉发布的：有人读了十个输出，它们看起来不错，而退化要到一个月之后才会在客服人员的抱怨中显现出来。

你需要一个评估者，它对语言的理解足以评判有用性，遵循明确的标准，在几分钟之内运行完毕，并且花费的是几美元而不是几天。

## 背景与制约因素

- **开放式的输出没有唯一正确的答案。** 质量是关于正确性、完整性、语气和有用性的一种判断。
- **人的判断既是黄金标准，也是瓶颈。** 它缓慢、昂贵，在不同评分者之间不一致，并且很难在每一次提交时重复进行。
- **强大的模型评审得相当好。** Zheng 及其同事（2023 年）发现，在他们的基准上，强大的大语言模型评审者与人类偏好达成一致的频率，大约与人类彼此之间达成一致的频率相当。
- **评审者是有偏差的。** 它们偏爱最先展示的答案（位置偏差）、更长的答案（冗长偏差），有时还偏爱它们自己的输出（自我偏好）。
- **分数会漂移。** 一次评审模型的升级或者一次提示的微调都可能让每一个分数发生偏移，使与上个月的比较失效。
- **成本仍然重要。** 评审比人工便宜，但在每一个生产请求上都使用一个强大的评审者，花费可能超过它所评审的那个系统。

## 解决方案

把“好”的含义写成一份明确的评分标准，把它连同输入以及要评估的输出一起交给一个能力强的模型，并要求它给出一个带有简短理由的结构化判定。然后在信任评审者之前，根据人工标注对它进行验证，并持续检查。

有三种主要的模式：

- **逐点评分**：按照一个量表或者针对每一项标准的通过/不通过，给一个输出打分。简单，并且很容易随时间跟踪，但绝对量表会发生漂移。
- **成对比较**：展示两个输出，并询问哪一个更好。在比较两个提示或模型时更可靠，也是 Chatbot Arena 式排名的基础。
- **参考引导的评分**：提供一个已知良好的答案或者来源文档，并询问输出是否与它们一致。最适合于事实性的任务，以及检查一个[检索增强生成](../检索增强生成/)的答案是否忠实于它的来源。

参与者有：

- **被测系统**：产生输出的模型、提示或流水线。
- **评估集**：有代表性的输入，最好取自生产流量，并有意地加入边界情况。
- **评分标准**：具体的、可观察的标准（“提到了订单号”、“说明了顾客所要求的结果”），而不是模糊的标准（“有帮助”）。
- **评审者**：一个用评分标准进行提示、并返回一个[结构化输出](../结构化输出/)判定的模型。
- **校准集**：几百个由人标注的示例，用于度量评审者与人的一致程度。
- **聚合器**：把各个判定转化为一个带有不确定性的指标：胜率、通过率、置信区间。

## 结构

```mermaid
flowchart TD
    E[Evaluation set] --> A[System A output]
    E --> B[System B output]
    A --> J1[Judge: A first, B second]
    B --> J1
    A --> J2[Judge: B first, A second]
    B --> J2
    R[Rubric] --> J1
    R --> J2
    J1 --> C{Verdicts agree?}
    J2 --> C
    C -- yes --> W[Record winner]
    C -- no --> T[Record tie]
    W --> M[Win rate and interval]
    T --> M
    H[Human-labeled calibration set] -.-> K[Agreement check]
    K -.-> J1
```

对于评估集中的每一个输入，两个系统都会产生输出。评审者对它们进行两次比较，并交换顺序，这抵消了位置偏差：如果评审者两次都偏爱 A，A 就胜出；如果它的偏好随着顺序而翻转，这次比较就算作平局。判定被聚合为一个胜率。另外，评审者在一个校准集上与人工标注的一致程度，告诉你究竟是否应该信任这些数字。

## 示例

一个用于工单摘要的成对评审者，带有顺序交换、结构化判定，以及使用 [Cohen's kappa](https://en.wikipedia.org/wiki/Cohen%27s_kappa)（它度量的是超出偶然的一致程度）根据人工标注进行的校准检查。

```typescript
interface Ticket {
  id: string;
  text: string;
}

type Choice = "A" | "B" | "tie";

interface JudgeVerdict {
  reasoning: string; // short, produced before the choice
  winner: Choice;
}

// Any client that returns JSON matching the schema; see Structured Output.
type CompleteJson = <T>(args: { system: string; user: string; schema: object }) => Promise<T>;

const RUBRIC = `You are grading summaries of customer support tickets for support agents.
A better summary:
1. States the customer's problem and the outcome they want.
2. Includes order numbers, product names, and dates that appear in the ticket.
3. Contains nothing that is not supported by the ticket.
4. Is short enough to read in ten seconds. Do not prefer a summary just because it is longer.
Think briefly about each criterion, then choose the better summary, or "tie" if neither is clearly better.`;

const verdictSchema = {
  type: "object",
  properties: {
    reasoning: { type: "string" },
    winner: { type: "string", enum: ["A", "B", "tie"] },
  },
  required: ["reasoning", "winner"],
  additionalProperties: false,
};

export class PairwiseJudge {
  constructor(private readonly complete: CompleteJson) {}

  private ask(ticket: Ticket, first: string, second: string): Promise<JudgeVerdict> {
    return this.complete<JudgeVerdict>({
      system: RUBRIC,
      user: `<ticket>\n${ticket.text}\n</ticket>\n<summary_a>\n${first}\n</summary_a>\n<summary_b>\n${second}\n</summary_b>`,
      schema: verdictSchema,
    });
  }

  // Judge twice with positions swapped; only a consistent preference counts.
  async compare(ticket: Ticket, baseline: string, candidate: string): Promise<"baseline" | "candidate" | "tie"> {
    const [forward, reversed] = await Promise.all([
      this.ask(ticket, baseline, candidate),
      this.ask(ticket, candidate, baseline),
    ]);
    if (forward.winner === "A" && reversed.winner === "B") return "baseline";
    if (forward.winner === "B" && reversed.winner === "A") return "candidate";
    return "tie";
  }
}

export async function winRate(
  judge: PairwiseJudge,
  cases: { ticket: Ticket; baseline: string; candidate: string }[],
): Promise<{ candidateWinRate: number; ties: number; n: number }> {
  const results = await Promise.all(cases.map((c) => judge.compare(c.ticket, c.baseline, c.candidate)));
  const wins = results.filter((r) => r === "candidate").length;
  const losses = results.filter((r) => r === "baseline").length;
  const decided = wins + losses;
  return { candidateWinRate: decided ? wins / decided : 0.5, ties: results.length - decided, n: results.length };
}

// Agreement between judge and human labels, corrected for chance.
export function cohensKappa<T extends string>(judge: T[], human: T[]): number {
  if (judge.length !== human.length || judge.length === 0) throw new Error("label arrays must match and be non-empty");
  const n = judge.length;
  const labels = [...new Set([...judge, ...human])];
  const observed = judge.filter((label, i) => label === human[i]).length / n;
  const expected = labels.reduce((sum, label) => {
    const pJudge = judge.filter((x) => x === label).length / n;
    const pHuman = human.filter((x) => x === label).length / n;
    return sum + pJudge * pHuman;
  }, 0);
  return expected === 1 ? 1 : (observed - expected) / (1 - expected);
}

// Usage in a CI job that gates prompt changes.
declare const completeJson: CompleteJson;
declare function loadCalibrationSet(): Promise<{ ticket: Ticket; baseline: string; candidate: string; humanPick: "baseline" | "candidate" | "tie" }[]>;
declare function loadRegressionCases(): Promise<{ ticket: Ticket; baseline: string; candidate: string }[]>;

const judge = new PairwiseJudge(completeJson);

const calibration = await loadCalibrationSet();
const judgePicks = await Promise.all(calibration.map((c) => judge.compare(c.ticket, c.baseline, c.candidate)));
const kappa = cohensKappa(judgePicks, calibration.map((c) => c.humanPick));
if (kappa < 0.6) throw new Error(`Judge agreement with humans too low (kappa ${kappa.toFixed(2)}); fix the rubric first`);

const result = await winRate(judge, await loadRegressionCases());
console.log(`Candidate wins ${(result.candidateWinRate * 100).toFixed(1)}% of decided comparisons (${result.ties} ties, n=${result.n})`);
```

评审者在作出选择之前会产生一个简短的推理字段，这是[思维链提示](../思维链提示/)的一种轻量形式，它往往会改善判定，并在你不同意它的时候给你一些可以阅读的东西。评分标准明确地告诉评审者不要奖励长度。校准步骤拒绝根据一个与你的人员意见不一致的评审者来报告胜率，这是整个模式中最重要的一项保障措施。0.6 这个阈值是团队的选择，而不是一个普遍的常数。

## 何时使用

- 你在提示、模型或检索设置上不断迭代，并且需要在每一次修改时都有一个回归信号。
- 输出是开放式的文本，而精确匹配或重叠度指标会遗漏重要的东西。
- 你希望通过对实时流量进行抽样来监控生产质量，作为[持续模型评估](../持续模型评估/)的一部分。
- 你需要进行分流：让评审者标记出可能的失败，使人工评审者只把时间花在这些上面。
- 你正在运行一项[A/B 测试](../a-b-测试/)，并希望在把它暴露给用户之前得到一个离线的质量估计。

## 何时不使用

- 任务有一个可以检查的答案：必须通过测试的代码、具有已知值的提取字段、一个数学结果。使用确定性的检查；它们更便宜，也是精确的。
- 你还没有根据人工标注验证过评审者。一个未经验证的评审者会产生一些自信满满、却可能毫无意义的数字。
- 判断需要评审者所缺乏的专业知识或背景，例如医学上的正确性或者你公司不成文的惯例。使用专家评审，也许可以配合基于评审者的分流。
- 作为每一个请求上的在线安全关卡。使用为延迟而构建的[护栏](../护栏/)，并把评审者留给评估。
- 作为高风险结果的最终裁决者。在错误代价高昂的地方保留[人在回路](../人在回路/)评审。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 以适度的成本在几分钟之内评估成千上万个输出 | 除非你加以控制，否则会偏向于位置、长度以及它自己的风格 |
| 能处理字符串指标无法处理的开放式输出 | 需要由人标注的校准数据才值得信赖 |
| 可重复：同样的评分标准、同样的评审者、可比较的运行 | 当评审模型或评分标准发生变化时，分数会偏移 |
| 评分标准让质量标准变得明确、可以评审 | 可能被钻空子：针对一个评审者进行强力优化，会找到它的盲点 |
| 理由有助于你调试失败 | 在评判比评审者自己所能解决的更困难的任务时表现很弱 |

核心矛盾在于规模与有效性之间。一个评审者让你能够度量的东西远远多于人所能度量的，但它所度量的是它自己对质量的近似。让这种近似保持诚实：固定评审模型的版本，对评分标准进行版本管理，每当其中任何一个发生变化时都度量与人的一致程度，并且即使在评审者已被信任之后，也要保留一小股定期的人工评审。像对待任何其他需要定期校准的测量仪器那样对待评审者。

## 实现要点

- **比较时优先使用成对评分，监控时优先使用逐点评分。** 对于“B 是否比 A 更好？”，成对判定更稳定；针对每一项标准的逐点通过/不通过更容易随时间跟踪。
- **使用二元的或较小的量表。** “摘要是否包含订单号？是/否”比“为完整性打 1 到 10 分”更可靠。
- **交换位置，并把翻转算作平局。** Wang 及其同事（2023 年）表明，仅仅重新排列候选项的顺序，就可能改变评审者偏爱哪一个。
- **使用一个不同的、最好是更强的模型作为评审者。** 自我评审会抬高分数。一个由较小的、多样化的模型组成的评审小组，能以更低的成本与一个大型评审者相媲美（Verga 及其同事，2024 年）。
- **报告不确定性。** 在 80 次比较中 54% 的胜率只是噪声。计算一个置信区间，并相应地确定评估集的大小。
- **阅读意见分歧之处。** 评审者与人意见不一致的情况，正是评分标准含糊不清的地方。修正评分标准，而不是标注。
- **让评审提示远离训练循环。** 如果被测系统是针对同一个评审者进行调优的，你就会对它过拟合。

## 已知应用

- 由 Zheng 及其同事引入的 MT-Bench 和 Chatbot Arena，使用强大的大语言模型对多轮对话进行评分，同时辅以众包的人工投票。
- G-Eval 使用一个带有思维链和表单填写的大语言模型，对摘要和对话的质量进行评分。
- Prometheus 是一个专门训练来充当遵循评分标准的评估者的开放模型。
- Constitutional AI 在训练过程中使用模型根据成文原则生成的反馈，这是以 AI 判断代替人工标注的一种早期大规模应用。
- 诸如 OpenAI Evals、Ragas 和 promptfoo 之类的开源评估框架，都提供了基于模型评分的评估器。

## 相关模式

- [评估者-优化者](../评估者-优化者/)：把一个评审者放进一个生成循环之中，使它的反馈驱动修订；大语言模型评审本身只进行度量。
- [反思](../反思/)：一个模型评审它自己的工作；而评审者通常是一个带有固定评分标准的独立模型。
- [人在回路](../人在回路/)：人工评审是校准评审者的基本事实。
- [护栏](../护栏/)：运行时的强制执行；评审者用于离线的或抽样的评估。
- [持续模型评估](../持续模型评估/)：评审者为持续的监控提供质量指标。
- [结构化输出](../结构化输出/)：让判定变得机器可读，并且可以被可靠地解析。
- [思维链提示](../思维链提示/)：在判定之前给出一个简短的理由，往往会提高评审者的准确性。
- [A/B 测试](../a-b-测试/)：评审者在一项在线实验之前给出一个离线的估计。

## 参考文献与延伸阅读

- Lianmin Zheng 等，“Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena”，NeurIPS 2023 Datasets and Benchmarks Track。<https://arxiv.org/abs/2306.05685>
- Yang Liu 等，“G-Eval: NLG Evaluation using GPT-4 with Better Human Alignment”，EMNLP 2023。<https://arxiv.org/abs/2303.16634>
- Seungone Kim 等，“Prometheus: Inducing Fine-grained Evaluation Capability in Language Models”，ICLR 2024。<https://arxiv.org/abs/2310.08491>
- Peiyi Wang 等，“Large Language Models are not Fair Evaluators”，2023 年。<https://arxiv.org/abs/2305.17926>
- Pat Verga 等，“Replacing Judges with Juries: Evaluating LLM Generations with a Panel of Diverse Models”，2024 年。<https://arxiv.org/abs/2404.18796>
- Yuntao Bai 等，“Constitutional AI: Harmlessness from AI Feedback”，Anthropic，2022 年。<https://arxiv.org/abs/2212.08073>
- Hamel Husain，“Using LLM-as-a-Judge For Evaluation: A Complete Guide”，2024 年。<https://hamel.dev/blog/posts/llm-judge/>
- Wikipedia，“Inter-rater reliability”。<https://en.wikipedia.org/wiki/Inter-rater_reliability>
