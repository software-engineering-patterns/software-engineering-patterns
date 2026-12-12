---
title: 编排者-工作者
slug: 编排者-工作者
category: ai-and-ml
kind: pattern
summary: 一个中央的大语言模型在运行时把一项任务分解为子任务，把每一个子任务委派给一次工作者大语言模型调用，并把工作者们的结果综合成一个答案。
aliases:
  - 编排者-工作者
  - 规划者-执行者
  - 主智能体与子智能体
  - Orchestrator-Worker
  - Planner-Executor
  - Lead Agent and Subagents
tags:
  - llm
  - workflows
  - multi-agent
  - planning
  - parallelism
related:
  - 分段与投票
  - 提示链
  - 自主智能体
  - 增强型大语言模型
  - 编排
  - 分散-聚集
  - 流程管理器
  - 评估者-优化者
---
# 编排者-工作者

## 概要

在编排者-工作者模式中，一次语言模型调用（编排者）阅读任务，决定它需要哪些子任务，并把每一个子任务交给一次带有它自己聚焦的提示和上下文的工作者调用。工作者们通常并行地运行，而编排者或者一个单独的综合步骤会合并它们的输出。它的决定性特征在于，子任务不是事先已知的：模型会为每一个输入规划它们。

## 别名

编排者-工作者（Orchestrator-Worker）、规划者-执行者（Planner-Executor）、主智能体与子智能体（Lead Agent and Subagents，在多智能体系统中）、Magentic 编排（Magentic orchestration，Microsoft 对一种由管理者驱动的多智能体变体的称呼）。

## 意图

通过让一个模型规划分解方式、同时让每一个工作单元保持小而聚焦并且可以检查，并通过并发地运行相互独立的单元，来处理那些分解方式取决于输入的复杂任务。

## 问题

一个采购团队在与一家新供应商签约之前，要求一份尽职调查简报：“评估 Lakeside Fasteners 作为我们墨西哥工厂不锈钢螺栓供应商的情况。”对于一家供应商，简报需要涵盖财务健康状况、制裁筛查、质量认证以及到蒙特雷的物流。对于另一家软件供应商，它需要涵盖数据保护、正常运行时间的历史记录以及合同条款。对于第三家，问题很窄，只需要两项检查。

你可以编写一条固定的[提示链](../提示链/)流水线或者一组固定的并行分段，但正确的检查集合随着每一个请求而变化。把所有检查的超集硬编码进去会浪费调用，并产生充斥着无关章节的注水简报。一个被要求“完成所有相关研究”的大提示会在中途耗尽上下文，把完成了一半的线索交织在一起，并对每一项都只覆盖得很浅。

你需要某样东西，它能够查看请求，决定它意味着哪些工作，然后一部分一部分地、彻底地完成这些工作。

## 背景与制约因素

- **分解方式取决于输入。** 在看到请求之前，你无法列出子任务。
- **每一个子任务都能从聚焦中受益。** 一个只有一个问题和自己的上下文窗口的工作者，会比一次兼顾一切的调用挖得更深。
- **子任务常常是相互独立的。** 并发地运行它们可以缩短实际耗时。
- **计划可能是糟糕的。** 编排者可能会发明出冗余的、重叠的或超出范围的子任务，或者数量太多。
- **成本会成倍增加。** 每一个工作者都至少多一次模型调用，并且常常带有工具和检索。
- **综合会丢失细节。** 把许多份工作者报告合并成一个答案，存在遗漏或扭曲发现的风险。

## 解决方案

在一个负责规划的模型、许多负责工作的模型以及强制执行限制的代码之间分配职责。

参与者有：

- **编排者**：一次接收任务并返回一份计划的大语言模型调用，计划是一份子任务列表，带有明确的目标、预期的输出格式以及边界。结构化输出让计划可以被机器读取。
- **计划验证器**：在任何东西运行之前检查计划的代码。它限制子任务的数量，去除重复项，拒绝工作者不得使用的工具或范围，并在编排者的输出无法使用时退回到一份默认计划。
- **工作者**：独立的大语言模型调用，通常是带有用于搜索或数据访问的工具的[增强型大语言模型](../增强型大语言模型/)实例。每一个工作者只接收它的子任务描述以及它所需要的上下文，而不是完整的对话。
- **综合者**：一次把工作者的结果合并成最终输出的大语言模型调用（常常再次由编排者担任），并指出其中的缺口和冲突。
- **运行器**：以有限的并发、超时和故障处理来分派工作者的代码。

它与本目录中的邻居有何不同：

- 与[分段与投票](../分段与投票/)不同：在那里，你在代码中写好各个分段。在这里，由模型为每一个请求写出它们。
- 与[提示链](../提示链/)不同：一个链的步骤是固定的、顺序的；编排者的子任务是动态的，并且通常是并行的。
- 与[自主智能体](../自主智能体/)不同：一个智能体以开放的方式循环，根据环境的反馈决定每一个下一步行动，直到它判断自己完成了为止。编排者-工作者是一个有界限的工作流：规划、执行、综合，也许再来一轮，然后停止。在实践中，工作者可以是小的智能体，而编排者可以是一个更大系统中的主智能体。
- 与服务[编排](../编排/)以及[流程管理器](../流程管理器/)不同：那些模式通过一个已知的工作流来协调预先定义好的服务。大语言模型版本则为每一个请求发明工作流。

## 结构

```mermaid
sequenceDiagram
    participant C as Caller
    participant O as Orchestrator LLM
    participant V as Plan validator
    participant W1 as Worker 1
    participant W2 as Worker 2
    participant W3 as Worker 3
    participant S as Synthesizer LLM
    C->>O: task
    O-->>V: plan (subtasks as JSON)
    V->>V: cap, dedupe, check tools
    par run workers
        V->>W1: subtask 1
        V->>W2: subtask 2
        V->>W3: subtask 3
    end
    W1-->>S: report
    W2-->>S: report
    W3-->>S: report
    S-->>C: synthesized answer with gaps noted
```

编排者产生一份计划，代码对它进行验证和修剪，工作者们在一个并发上限之下并发地运行，而综合者合并它们的报告。如果综合者报告了重大的缺口，运行器可能会允许再进行一轮有针对性的后续子任务，然后才放弃。

## 示例

这个简报生成器把计划限制在六个子任务以内，同时最多运行三个工作者，并只允许进行一轮后续工作。工作者们通过一个类似 `AugmentedLlm` 的接口使用一个搜索工具。

```typescript
interface ModelClient {
  complete(req: { system: string; prompt: string; json?: boolean }): Promise<string>;
}

interface Worker {
  // An augmented LLM with access to search and company databases.
  run(objective: string, opts: { tools: string[]; maxToolCalls: number }): Promise<string>;
}

interface Subtask { id: string; objective: string; tools: string[] }
interface WorkerReport { subtask: Subtask; ok: boolean; text: string }
interface Synthesis { brief: string; gaps: string[] }

const ALLOWED_TOOLS = new Set(["web_search", "sanctions_db", "credit_reports", "certifications_db"]);
const MAX_SUBTASKS = 6;

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const lanes = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  });
  await Promise.all(lanes);
  return results;
}

export class DueDiligenceOrchestrator {
  constructor(private readonly model: ModelClient, private readonly worker: Worker) {}

  async plan(task: string, already: Subtask[] = [], gaps: string[] = []): Promise<Subtask[]> {
    const raw = await this.model.complete({
      system: [
        "You plan supplier due diligence research. Break the request into independent research subtasks.",
        `Each subtask needs an id, a one-paragraph objective with the expected output, and tools from: ${[...ALLOWED_TOOLS].join(", ")}.`,
        `Return at most ${MAX_SUBTASKS} subtasks as JSON {"subtasks": [...]}. Do not repeat completed work.`,
      ].join("\n"),
      prompt: JSON.stringify({ task, completed: already.map((s) => s.objective), gaps }),
      json: true,
    });
    return this.validate(raw, already);
  }

  private validate(raw: string, already: Subtask[]): Subtask[] {
    let candidates: Subtask[];
    try {
      candidates = (JSON.parse(raw) as { subtasks?: Subtask[] }).subtasks ?? [];
    } catch {
      candidates = [];
    }
    const seen = new Set(already.map((s) => s.objective.toLowerCase()));
    return candidates
      .filter((s) => typeof s.objective === "string" && s.objective.length > 20)
      .filter((s) => !seen.has(s.objective.toLowerCase()) && seen.add(s.objective.toLowerCase()))
      .map((s, i) => ({ id: s.id || `task-${i + 1}`, objective: s.objective, tools: (s.tools ?? []).filter((t) => ALLOWED_TOOLS.has(t)) }))
      .slice(0, MAX_SUBTASKS);
  }

  private async execute(subtasks: Subtask[]): Promise<WorkerReport[]> {
    return mapWithConcurrency(subtasks, 3, async (subtask) => {
      try {
        const text = await this.worker.run(subtask.objective, { tools: subtask.tools, maxToolCalls: 8 });
        return { subtask, ok: true, text };
      } catch (error) {
        return { subtask, ok: false, text: error instanceof Error ? error.message : String(error) };
      }
    });
  }

  private async synthesize(task: string, reports: WorkerReport[]): Promise<Synthesis> {
    const raw = await this.model.complete({
      system: [
        "Write a due diligence brief from the research reports. Cite which report supports each claim by subtask id.",
        "Flag conflicts between reports. Do not add facts that are not in the reports.",
        'Reply as JSON {"brief": string, "gaps": string[]} where gaps lists important unanswered questions.',
      ].join("\n"),
      prompt: JSON.stringify({ task, reports: reports.map((r) => ({ id: r.subtask.id, ok: r.ok, text: r.text })) }),
      json: true,
    });
    const parsed = JSON.parse(raw) as Partial<Synthesis>;
    return { brief: parsed.brief ?? "", gaps: Array.isArray(parsed.gaps) ? parsed.gaps : [] };
  }

  async run(task: string): Promise<Synthesis & { subtasks: number }> {
    const first = await this.plan(task);
    if (first.length === 0) throw new Error("Orchestrator produced no usable plan");

    let reports = await this.execute(first);
    let result = await this.synthesize(task, reports);

    if (result.gaps.length > 0) {
      const followUp = await this.plan(task, first, result.gaps); // one bounded extra round
      if (followUp.length > 0) {
        reports = [...reports, ...(await this.execute(followUp))];
        result = await this.synthesize(task, reports);
      }
    }
    return { ...result, subtasks: reports.length };
  }
}
```

调用它只需要一行代码；所有的动态行为都留在内部。

```typescript
declare const model: ModelClient;
declare const researchWorker: Worker;

const orchestrator = new DueDiligenceOrchestrator(model, researchWorker);
const { brief, gaps, subtasks } = await orchestrator.run(
  "Assess Lakeside Fasteners as a supplier of stainless bolts for our Monterrey plant.",
);
console.log(`${subtasks} subtasks; unresolved: ${gaps.join("; ") || "none"}`);
console.log(brief);
```

有三个细节承载了大部分的安全性。无论编排者要求什么，验证器都会丢弃工作者不得使用的工具。上限和唯一的一轮后续工作给成本设定了一个硬性的天花板。而综合者被告知要引用子任务 ID，使读者可以把每一个论断都追溯到一份工作者报告。

## 何时使用

- 子任务取决于输入，无法在代码中被枚举出来（涉及一组未知文件的代码修改，范围各不相同的研究问题）。
- 每一个子任务都需要深度的专注、它自己的工具，或者比一次调用所能容纳的更多的上下文。
- 许多子任务是相互独立的，可以并行运行以缩短延迟。
- 输出是对好几项调查的综合，例如一份报告、一次评审或者一项涉及多个文件的修改。
- 你想要的是有界限的、可以审计的行为，而不是一个开放式的智能体循环。

## 何时不使用

- 对于每一个输入，子任务都是一样的。把它们写下来，并使用[分段与投票](../分段与投票/)或[提示链](../提示链/)；你可以省下一次规划调用，并消除一种故障模式。
- 任务是紧密耦合的，每一个部分都依赖于其他每一个部分。孤立工作的工作者会产生无法拼合在一起的碎片。
- 任务需要在许多步骤中持续地适应来自一个环境的反馈。那是一个[自主智能体](../自主智能体/)。
- 一次提示得当的单一调用已经能够处理它了。多调用系统使用的令牌可能是单次调用的好几倍。
- 你无法承受（或者还无法评估）由模型制定的计划所带来的可变性。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 让分解方式适应每一个输入 | 计划的质量是变化的，很难进行详尽的测试 |
| 工作者得到干净的、聚焦的上下文 | 令牌成本是单次调用的好几倍 |
| 相互独立的子任务并行运行 | 综合可能会丢失、模糊或错误地归属细节 |
| 每一份工作者报告都是一个可以追溯的中间产物 | 重叠的子任务会浪费精力并产生矛盾 |
| 有界限的轮次让成本和运行时间保持可预测 | 更多的活动部件：规划者、验证器、工作者、综合者 |

核心矛盾在于灵活性与控制之间。让一个模型决定工作，正是这个模式能够处理多样化输入的原因，也正是让它昂贵且不可预测的原因。把规划留给模型，把限制留在代码中：限制子任务和轮次，约束工具，要求结构化的计划，并记录每一份计划，使你能够看到编排者在真实流量下实际在做什么。Anthropic 关于其多智能体研究系统的报告描述了早期的编排者为简单的问题生成了太多的子智能体；在提示中加入明确的工作量指引是修复方法的一部分。

## 实现要点

- **编写详细的子任务说明。** 模糊的目标（“研究一下这家供应商”）会导致工作者们相互重复。要求编排者为每一个子任务给出目标、预期的输出以及边界。
- **根据任务调整工作量。** 告诉编排者对于简单、中等和复杂的请求，分别适合有多少个子任务。
- **在代码中验证计划。** 把计划当作不可信的输入：限制长度，过滤工具，去除重复，并为垃圾输出准备一份默认计划。
- **隔离工作者的上下文。** 只给每一个工作者它的子任务以及它所需要的上下文。共享的上下文会诱使工作者们漂移到彼此的领地中。
- **返回浓缩的结果。** 工作者应当返回紧凑的发现，而不是原始的记录，使综合可以装进上下文中。
- **处理部分失败。** 一个失败的工作者会变成一个被记录下来的缺口，而不是一处悄无声息的遗漏。
- **端到端地以及按阶段地进行评估。** 分别为计划（覆盖面、冗余度）、工作者报告（准确性）以及最终输出打分；在综合步骤上加一个[评估者-优化者](../评估者-优化者/)循环是一种常见的补充。

## 已知应用

- Anthropic 的“Building effective agents”列举了对多个文件进行复杂修改的编程产品，以及从多个来源收集并分析信息的搜索任务。
- Anthropic 的研究（Research）功能使用一个主智能体进行规划，并生成子智能体并行地进行搜索，正如“How we built our multi-agent research system”（2025 年）中所描述的那样。
- HuggingGPT 使用一个语言模型规划任务，为每一项任务从 Hugging Face 中挑选专门的模型，并总结结果。
- Microsoft 的智能体编排指南记录了 magentic 编排模式，在其中一个管理者智能体为各个专门的智能体构建并调整一份任务台账（一份持续更新的计划）。

## 相关模式

- [分段与投票](../分段与投票/)：固定的并行子任务；当你可以把拆分方式写下来时使用它。
- [提示链](../提示链/)：固定的顺序步骤；一个工作者本身就可以是一个链。
- [自主智能体](../自主智能体/)：开放式的循环；编排者-工作者是它的有界限的、工作流式的近亲。
- [增强型大语言模型](../增强型大语言模型/)：每一个工作者所使用的构件。
- [评估者-优化者](../评估者-优化者/)：常常包裹在综合步骤之外，以检查覆盖面和准确性。
- [分散-聚集](../分散-聚集/)：用于扇出和汇总的消息传递模式，其接收者是固定的而不是规划出来的。
- [编排](../编排/)：通过一个预先定义好的工作流对服务进行集中式协调。
- [流程管理器](../流程管理器/)：通过由一个中央组件在运行时决定的步骤来路由消息，是最接近的经典类比物。

## 参考文献与延伸阅读

- Erik Schluntz 和 Barry Zhang，“Building effective agents”，Anthropic Engineering，2024 年 12 月。<https://www.anthropic.com/engineering/building-effective-agents>
- Jeremy Hadfield、Barry Zhang、Kenneth Lien、Florian Scholz、Jeremy Fox 和 Daniel Ford，“How we built our multi-agent research system”，Anthropic Engineering，2025 年 6 月。<https://www.anthropic.com/engineering/built-multi-agent-research-system>
- Anthropic，GitHub 上的 claude-cookbooks 代码仓库，“patterns/agents”目录，其中包括一个编排者-工作者示例。<https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Yongliang Shen 等，“HuggingGPT: Solving AI Tasks with ChatGPT and its Friends in Hugging Face”，NeurIPS 2023。<https://arxiv.org/abs/2303.17580>
- Lei Wang 等，“Plan-and-Solve Prompting: Improving Zero-Shot Chain-of-Thought Reasoning by Large Language Models”，ACL 2023。<https://arxiv.org/abs/2305.04091>
- Microsoft，“AI agent orchestration patterns”，Azure Architecture Center。涵盖了 magentic 编排和并发编排。<https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年。参见“Process Manager”和“Scatter-Gather”。<https://www.enterpriseintegrationpatterns.com/>
- Chip Huyen，*AI Engineering: Building Applications with Foundation Models*，O'Reilly Media，2025 年。
