---
title: 分段与投票
slug: 分段与投票
category: ai-and-ml
kind: pattern
summary: 并行地运行好几次大语言模型调用，要么针对一项任务的不同部分（分段），要么针对同一项任务运行好几次（投票），并在代码中合并它们的输出。
aliases:
  - 并行化工作流
  - 大语言模型扇出
  - 自洽性（投票变体）
  - Parallelization Workflow
  - LLM Fan-Out
  - Self-Consistency (voting variant)
tags:
  - llm
  - workflows
  - parallelism
  - ensembles
  - reliability
related:
  - 分散-聚集
  - 分叉-合并
  - 集成学习
  - 编排者-工作者
  - 提示链
  - 大语言模型评审
  - 护栏
  - 对冲请求
---
# 分段与投票

## 概要

分段与投票是并行地运行语言模型调用、并以程序化的方式汇总结果的两种方式。分段把一项任务拆分为使用不同提示的独立子任务，并同时运行它们。投票把同一项任务运行好几次，使用不同的提示或采样，并通过多数、阈值或并集来合并答案。两者都是用额外的调用来换取更低的延迟（分段）或更高的置信度（投票）。

## 别名

并行化工作流（Parallelization Workflow，Anthropic 的“Building effective agents”中的总称）、大语言模型扇出（LLM Fan-Out）、并发编排（Concurrent Orchestration，Microsoft 对多智能体版本的称呼）。投票变体与自洽性（self-consistency）解码密切相关。

## 意图

通过把工作扇出到多个并发的调用之中，从语言模型那里得到更快或更可靠的结果：给每一次调用一个聚焦的问题方面，或者用好几种方式提出同一个问题，并比信任任何单个答案更多地信任共识。

## 问题

你的团队希望在每一个拉取请求被人查看之前先对它进行自动化的评审。评审者应当捕捉到安全问题（注入、代码中的密钥、不安全的反序列化）、有风险的数据库迁移以及缺失的测试。

一个要求同时完成这三项的提示会产生参差不齐的结果。它把大部分篇幅都花在代码风格的细枝末节上，只有在迁移很明显时才会提到它们，而在安全方面则不一致：对同一个差异运行两次，一次标记出了一个 SQL 注入，而另一次则没有。因为评审在每一次推送时都会运行，它还需要在一分钟之内完成。

这里可以看到两个不同的弱点。这项任务有好几个不同的方面在争夺一次调用的注意力，而最重要的那个方面，即安全，在不同的运行之间有很高的方差。一次单一的顺序调用无法解决其中任何一个问题。

## 背景与制约因素

- **独立的方面会争夺注意力。** 一个被要求同时检查五件事情的模型，对每一件都检查得不那么仔细。
- **模型的输出在不同的运行之间会有差异。** 在有采样的情况下，同一个提示可能会给出不同的裁决，而一次运行只是从那个分布中抽取的一个样本。
- **延迟是有上限的。** 顺序调用会突破时间预算；并行调用花费同样的令牌，却会一起完成。
- **成本随着调用次数而增长。** 五个分段，每个分段三票，就是每个请求十五次调用。
- **错误是不对称的。** 漏掉一个漏洞比一次误报更糟糕，所以在重要的地方，汇总规则应当倾向于谨慎。
- **汇总需要可比较的输出。** 只有当答案以一种结构化的、可比较的形式返回时，你才能统计票数。

## 解决方案

先扇出，然后在代码中进行汇总。扇出是应用于模型调用的并行[分叉-合并模型](https://en.wikipedia.org/wiki/Fork%E2%80%93join_model)；汇总则是普通的、确定性的逻辑。

**分段**把任务拆分为独立的子任务，每一个都有它自己的提示，并常常有它自己的上下文。典型的用法有：

- 评审同一个产物的不同方面（安全、性能、无障碍访问）。
- 与主要回复并行地运行一项护栏检查，使筛查不会增加任何延迟。Anthropic 指出，这往往比要求一次调用既回答问题又监管自己的效果更好。
- 处理一份长文档中相互独立的分块。

**投票**把同一个子任务运行好几次，并合并答案。多样性来自不同的提示、不同的模型或者采样温度。汇总规则包括：

- **多数**：最常见的答案获胜，就像针对推理问题的自洽性那样。
- **阈值**：如果 n 票中至少有 k 票一致，就采取行动。对于漏报代价很高的情况降低 k（只要有任何一位评审者发现了一个漏洞就进行标记）；为了减少误报则提高 k（只有当大多数评审者一致时才屏蔽内容）。
- **并集**：收集每一个不同的发现，并去除重复。

参与者有：

- **拆分器**：定义各个分段或投票者，并构建每一个提示。
- **工作者**：独立的、并发的、带有结构化输出的模型调用。
- **汇总器**：合并各个分段或统计票数的代码，并处理缺失的或失败的结果。

这是消息传递中的[分散-聚集](../分散-聚集/)模式的大语言模型版本，而投票变体呼应了经典的[集成学习](https://en.wikipedia.org/wiki/Ensemble_learning)和 [N 版本编程](https://en.wikipedia.org/wiki/N-version_programming)。它与[编排者-工作者](../编排者-工作者/)的不同之处在于，拆分是在请求到达之前就在代码中固定好的；而一个编排者是在运行时决定子任务。它与[提示链](../提示链/)的不同之处在于，各个分段彼此并不依赖，所以它们可以同时运行。

## 结构

```mermaid
flowchart LR
    PR[Pull request diff] --> S{Splitter}
    S --> Sec[Security section]
    S --> Mig[Migration section]
    S --> Tst[Test coverage section]
    Sec --> V1[Voter A]
    Sec --> V2[Voter B]
    Sec --> V3[Voter C]
    V1 --> T{Threshold: any flag}
    V2 --> T
    V3 --> T
    T --> Agg[Aggregator]
    Mig --> Agg
    Tst --> Agg
    Agg --> Rev[Review comment]
```

拆分器同时启动三个分段。安全分段本身就是一次投票：三位措辞不同的评审者检查同一个差异，只要有任何一位进行了标记，就足以让一个发现浮现出来。迁移和测试分段各运行一次。汇总器等待所有分段完成（带有一个超时），合并各项发现，并发布一份单一的评审。

## 示例

下面的辅助函数是通用的：`runSections` 并发地运行带有名称的子任务，并能容忍失败，而 `vote` 以好几种方式运行同一项任务并应用一个阈值。评审代码同时使用了两者。

```typescript
interface ModelClient {
  complete(req: { system: string; prompt: string; temperature?: number; json?: boolean; signal?: AbortSignal }): Promise<string>;
}

interface Finding { file: string; line: number | null; severity: "low" | "medium" | "high"; message: string }

type SectionResult<T> = { name: string; ok: true; value: T } | { name: string; ok: false; error: string };

async function runSections<T>(
  sections: Record<string, (signal: AbortSignal) => Promise<T>>,
  timeoutMs: number,
): Promise<SectionResult<T>[]> {
  const signal = AbortSignal.timeout(timeoutMs);
  const entries = Object.entries(sections);
  const settled = await Promise.allSettled(entries.map(([, run]) => run(signal)));
  return settled.map((s, i) => {
    const name = entries[i][0];
    return s.status === "fulfilled"
      ? { name, ok: true, value: s.value }
      : { name, ok: false, error: s.reason instanceof Error ? s.reason.message : String(s.reason) };
  });
}

async function vote(
  voters: ((signal: AbortSignal) => Promise<Finding[]>)[],
  minAgreeing: number,
  signal: AbortSignal,
): Promise<Finding[]> {
  const ballots = (await Promise.allSettled(voters.map((v) => v(signal))))
    .filter((b): b is PromiseFulfilledResult<Finding[]> => b.status === "fulfilled")
    .map((b) => b.value);
  if (ballots.length === 0) throw new Error("all voters failed");

  // Two findings are the same issue if they point at the same file and line.
  const tally = new Map<string, { finding: Finding; votes: number }>();
  for (const ballot of ballots) {
    const seen = new Set<string>();
    for (const f of ballot) {
      const key = `${f.file}:${f.line ?? "*"}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const entry = tally.get(key) ?? { finding: f, votes: 0 };
      entry.votes++;
      if (f.severity === "high") entry.finding = f; // keep the most severe wording
      tally.set(key, entry);
    }
  }
  return [...tally.values()].filter((e) => e.votes >= minAgreeing).map((e) => e.finding);
}

function parseFindings(raw: string): Finding[] {
  const data = JSON.parse(raw) as { findings?: Finding[] };
  return Array.isArray(data.findings) ? data.findings : [];
}

const OUTPUT_RULE = 'Reply with JSON {"findings": [{"file", "line", "severity", "message"}]}. Return an empty list if you find nothing.';

const SECURITY_PROMPTS = [
  "You are an application security engineer. Look for injection, authentication flaws, and secrets in code.",
  "You are a penetration tester. Describe how an attacker could abuse any change in this diff.",
  "Check this diff against the OWASP Top 10. Report only concrete, line-level problems.",
];

export async function reviewPullRequest(model: ModelClient, diff: string) {
  const ask = (system: string, temperature: number) => async (signal: AbortSignal) =>
    parseFindings(await model.complete({ system: `${system}\n${OUTPUT_RULE}`, prompt: diff, temperature, json: true, signal }));

  const results = await runSections<Finding[]>(
    {
      security: (signal) => vote(SECURITY_PROMPTS.map((p) => ask(p, 0.7)), 1, signal), // any single flag counts
      migrations: ask("Review database migrations for locking, data loss, and missing rollbacks.", 0),
      tests: ask("Identify changed behavior that has no corresponding test change.", 0),
    },
    45_000,
  );

  const findings = results.flatMap((r) => (r.ok ? r.value.map((f) => ({ section: r.name, ...f })) : []));
  const failed = results.filter((r) => !r.ok).map((r) => r.name);
  return { findings, failed };
}
```

在一个 CI 作业中的用法。一个失败的分段会被报告出来，而永远不会被悄悄地当作“没有发现”。

```typescript
declare const model: ModelClient;
declare function getDiff(prNumber: number): Promise<string>;
declare function postReviewComment(prNumber: number, body: string): Promise<void>;

const pr = 1842;
const { findings, failed } = await reviewPullRequest(model, await getDiff(pr));

const lines = findings.map((f) => `- **${f.severity}** (${f.section}) ${f.file}${f.line ? ":" + f.line : ""}: ${f.message}`);
if (failed.length > 0) lines.push(`_Sections that did not complete: ${failed.join(", ")}. Review those areas manually._`);
await postReviewComment(pr, lines.length > 0 ? lines.join("\n") : "Automated review found no issues.");
```

安全方面的阈值是三票中有一票，因为漏掉一个漏洞的代价，远高于一次人工几秒钟就能驳回的误报。对于一个自动化的行动，例如阻止一次合并，你会把它提高到两票。

## 何时使用

- 一项任务有好几个独立的方面，每一个都值得一个模型全神贯注地对待（安全、无障碍访问、语气、事实准确性）。
- 你需要一项护栏或内容审核检查，并且无法承受以顺序方式增加它的延迟。
- 单次运行的答案会有差异，而一个错误的答案代价很高，所以在好几次尝试之间达成的共识值得付出额外的调用。
- 输入可以很自然地拆分为可以独立处理的分块（一份合同的各页，一个差异中的各个文件）。
- 你想要一个可以调节精确率和召回率的旋钮：投票阈值。

## 何时不使用

- 子任务依赖于彼此的输出。使用[提示链](../提示链/)。
- 正确的拆分方式取决于输入，无法事先写下来。使用[编排者-工作者](../编排者-工作者/)。
- 模型是一贯地出错，而不是随机地出错。来自同一个有偏差的模型的投票会在同一个错误上达成一致；修复提示、数据或模型。
- 答案是开放式的文本，没有任何有意义的方式来比较或统计各个版本。改为考虑用一个[大语言模型评审](../大语言模型评审/)在候选项中进行挑选。
- 预算或速率限制无法承受你当前调用量的数倍。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 与顺序调用相比，分段缩短了实际耗时 | 令牌成本随着分段和投票者的数量而增长 |
| 聚焦的提示提高了在每一个方面上的准确性 | 各个分段失去了跨方面的上下文（一个同时涉及安全和性能的发现） |
| 投票降低了方差，并给出了一个置信度信号 | 相关的错误会原封不动地在投票中存活下来 |
| 阈值提供了一个显式的精确率和召回率调节盘 | 汇总需要结构化的、可比较的输出以及去重逻辑 |
| 部分失败会平稳地降级 | 突发的并发调用会触及速率限制 |

核心矛盾的一边是多样性与独立性，另一边是成本与相关性。只有当投票者以不同的方式出错时，投票才会有帮助；三个在温度为零时完全相同的提示，只是花了三倍的钱买了一票。有意识地购买多样性（不同的表述方式、不同的模型、不同的上下文切片），并度量这个集成在你的评估集上是否真的胜过了最好的单个投票者。如果没有，你就是在为共识的幻象付费。

## 实现要点

- **限制并发。** 使用一个信号量或[舱壁](../舱壁/)模式，使一阵突发的评审不会超出提供商的速率限制。
- **为扇出设定时间盒。** 给整个扇出设定一个[超时](../超时/)，并决定一个缺失的分段意味着什么。永远不要把“没有完成”当作“什么也没发现”。
- **让输出结构化。** 投票需要可比较的答案：标签、分数，或者带有稳定键的发现。自由文本在统计之前需要一个规范化的步骤。
- **谨慎地去重。** 两位评审者可能会以不同的方式描述同一个缺陷。以位置为键，或者使用一个嵌入相似度阈值。
- **把护栏放在旁边，而不是里面。** 一次与主要回复并行运行的单独筛查调用，更容易评估，也更难被说服而放弃它的职责；参见[护栏](../护栏/)。
- **与对冲区分开来。** [对冲请求](../对冲请求/)同样会发送重复的调用，但它采用的是第一个响应，以削减尾部延迟。投票则会等待所有的调用完成，以提高质量。
- **评估汇总结果。** 跟踪一致率。持续的全票一致表明你可以减少投票者；持续的分歧则表明提示存在歧义。

## 已知应用

- Anthropic 的“Building effective agents”描述了把分段用于护栏以及用于测试模型表现不同方面的自动化评估，并描述了把带有阈值的投票用于代码漏洞评审和不当内容检测。
- 自洽性解码（Wang 等，2022 年）采样好几个思维链答案并采用多数，提高了在算术和常识推理基准上的准确性。
- 智能体混合（Mixture-of-Agents，Wang 等，2024 年）并行地运行好几个模型，并让另一个模型汇总它们的回复。
- Microsoft 的智能体编排指南记录了并发编排，而包括 LangGraph 和 Vercel AI SDK 在内的框架都记录了并行的大语言模型工作流。

## 相关模式

- [分散-聚集](../分散-聚集/)：这个模式应用于模型调用的那个消息传递模式。
- [分叉-合并](../分叉-合并/)：底层的并发结构。
- [集成学习](../集成学习/)：把好几个训练好的模型结合起来的经典机器学习技术，投票在提示层面上反映了它。
- [编排者-工作者](../编排者-工作者/)：并行的工作者，其子任务由一个模型在运行时选择。
- [提示链](../提示链/)：针对相互依赖的步骤的顺序对应物。
- [大语言模型评审](../大语言模型评审/)：一种替代的汇总器，它挑选候选项或为其打分，而不是统计票数。
- [护栏](../护栏/)：分段的一种常见用法，与主要调用并行地进行筛查。
- [对冲请求](../对冲请求/)：为了延迟而不是质量而进行的重复调用。

## 参考文献与延伸阅读

- Erik Schluntz 和 Barry Zhang，“Building effective agents”，Anthropic Engineering，2024 年 12 月。<https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic，GitHub 上的 claude-cookbooks 代码仓库，“patterns/agents”目录，其中包括一个并行化示例。<https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Xuezhi Wang 等，“Self-Consistency Improves Chain of Thought Reasoning in Language Models”，ICLR 2023。<https://arxiv.org/abs/2203.11171>
- Junlin Wang 等，“Mixture-of-Agents Enhances Large Language Model Capabilities”，2024 年。<https://arxiv.org/abs/2406.04692>
- Yilun Du 等，“Improving Factuality and Reasoning in Language Models through Multiagent Debate”，2023 年。<https://arxiv.org/abs/2305.14325>
- Microsoft，“AI agent orchestration patterns”，Azure Architecture Center。涵盖了并发编排。<https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年。参见“Scatter-Gather”。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/BroadcastAggregate.html>
- Wikipedia，“Ensemble learning”。<https://en.wikipedia.org/wiki/Ensemble_learning>
