---
title: 自主智能体
slug: 自主智能体
category: ai-and-ml
kind: pattern
summary: 让一个语言模型在一个循环中决定它自己的下一步，调用工具并读取它们的结果，直到它判断目标已经达成或者预算耗尽。
aliases:
  - AI 智能体
  - 大语言模型智能体
  - 智能体循环
  - AI Agent
  - LLM Agent
  - Agent Loop
tags:
  - llm
  - agents
  - tool-use
  - planning
related:
  - react
  - 工具使用
  - 增强型大语言模型
  - 编排者-工作者
  - 提示链
  - 人在回路
  - 护栏
  - 智能体记忆
---
# 自主智能体

## 概要

自主智能体是一个在循环中运行的[大语言模型](https://en.wikipedia.org/wiki/Large_language_model)（LLM）：它查看一个目标以及迄今为止发生的一切，挑选一个行动（通常是一次工具调用），看到结果，然后重复，直到它判定工作已经完成。你的代码提供工具、预算和停止规则；模型提供控制流。当你无法事先写下步骤序列时使用它，并且只在那时使用它。

## 别名

AI 智能体（AI agent）、大语言模型智能体（LLM agent）、智能体循环（agent loop）。Anthropic 的“Building effective agents”划出了本页所依赖的那条界线：在一个*工作流*中，由你的代码决定通过大语言模型调用的路径；在一个*智能体*中，由模型来决定。

## 意图

把开放式的、多步骤的任务交给一个能够选择自己路径的模型，同时让你的代码对它可以触及什么、可以运行多久以及什么时候必须由人介入保持硬性的限制。

## 问题

假设你在运营一个仓库管理系统，而夜间的库存盘点在少数几个 SKU（库存单位）上与账本不一致。一位运营分析师手工地调查每一个 SKU。对于 SKU `WID-4410`，原因是一笔已经收到却从未重新上架的退货。对于 `BOLT-220`，原因是一份采购订单上箱与件之间的计量单位混淆。对于 `CAB-9`，原因是两个仓库之间的一次调拨已经发货却从未到达。每一次调查都以不同的顺序使用了一组不同的查询，而分析师只有在看到上一个答案之后，才知道接下来该看什么。

你可以尝试把这编码为一条固定的流水线：查询收货记录，然后是调拨记录，然后是调整记录，然后进行总结。它能处理你预料到的情况，却会在其余的情况上失败，而每一种新的故障模式都意味着又多一个分支。你也可以把所有的数据一次性地交给一个模型，但相关的记录分布在六个系统和数百万行数据之中。两种方法都没有捕捉到分析师实际在做的事情：形成一个假设，查一样东西，修正假设，再查另一样东西，然后在来龙去脉对得上时停下来。

## 背景与制约因素

- **路径是事先未知的。** 步骤的数量和顺序取决于每一个步骤所揭示的东西。
- **模型擅长选择下一步，却不擅长保持可靠。** 一个模型能够从一个混乱的局面中挑选出一个合理的查询，但它也会误读结果、重复自己，偶尔还会编造事实（[幻觉](https://en.wikipedia.org/wiki/Hallucination_(artificial_intelligence))）。
- **错误会叠加。** 一个步骤有 95% 的几率是正确的，那么连续十个步骤都正确的几率大约只有 60%。
- **每一个步骤都要花费金钱和时间。** 长循环会消耗令牌和实际时间，而一个没有界限的循环可以永远消耗下去。
- **行动可能会有副作用。** 读取一个账本是无害的；过账一笔调整则不然。
- **你需要解释发生了什么。** 审计人员和值班工程师会问，智能体为什么做了它所做的事情。

## 解决方案

给模型一个目标、一组工具和一份记录，然后运行一个由你的代码拥有的循环：

1. 把系统提示、工具定义和记录发送给模型。
2. 如果模型请求工具调用，就根据策略检查每一个请求，执行被允许的那些，把结果追加到记录中，然后再绕一圈。
3. 如果模型在没有工具调用的情况下作出回答，就把这当作它声称任务已经完成，验证这个答案，然后停止。
4. 当一项预算（步骤、令牌、时间或金钱）耗尽时，无论如何都停止，并报告任务尚未完成。

参与者有：

- **模型**：根据目标和记录选择下一个行动。它从不直接接触外部世界。
- **工具**：模型可以请求的有类型的函数，每一个都有一个名称、描述和输入模式（参见[工具使用](../工具使用/)）。
- **智能体运行时（运行框架）**：循环本身。它调用模型，分派工具，强制执行预算，记录对话，并决定何时停止。
- **策略**：允许、拒绝或上报每一个被请求的行动的规则。有副作用的行动常常需要[人在回路](../人在回路/)审批。
- **环境**：工具背后的真实系统，它们的响应是智能体唯一的基本事实。
- **记忆**：记录本身，加上在多次运行之间持久化的任何东西（参见[智能体记忆](../智能体记忆/)）。

这是经典的“感知、决策、行动”的[智能体](https://en.wikipedia.org/wiki/Intelligent_agent)循环，只是用一个大语言模型作为决策函数。与较早的智能体架构的区别在于，这里的策略是一个由自然语言引导的通用模型，而不是一个手工构建的规划器。

## 结构

```mermaid
flowchart TD
    Goal[Goal and system prompt] --> Model
    Model -->|tool calls| Policy{Policy check}
    Policy -->|allowed| Tools[Execute tools]
    Policy -->|needs approval| Human[Human approval]
    Human -->|approved| Tools
    Human -->|denied| Transcript
    Policy -->|denied| Transcript
    Tools --> Transcript[Append results to transcript]
    Transcript --> Budget{Budget left?}
    Budget -->|yes| Model
    Budget -->|no| Stop[Stop: report unfinished]
    Model -->|final answer| Done[Validate and return]
```

运行时把记录发送给模型。模型要么请求行动，要么宣布自己完成了。被请求的行动要通过一道策略关卡：有些立即运行，有些等待一个人的批准，还有些被拒绝，而拒绝会被写回到记录中，使模型可以作出调整。每一次迭代在再次调用模型之前都会检查预算。唯一的出口是一个最终答案或者一项耗尽的预算，所以循环总是会终止。

## 示例

这个示例调查一处库存差异。只读的工具可以自由地运行；唯一的那个写入工具需要审批。模型客户端是一个与供应商无关的小接口；任何支持工具调用的提供商 SDK 都可以放在它的后面。

```typescript
type JsonSchema = Record<string, unknown>;

type Block =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; toolUseId: string; content: string; isError?: boolean };

interface Message { role: "user" | "assistant"; content: Block[] }

interface ModelResponse {
  content: Block[];
  stopReason: "end_turn" | "tool_use" | "max_tokens";
  usage: { inputTokens: number; outputTokens: number };
}

interface ChatModel {
  complete(request: {
    system: string;
    messages: Message[];
    tools: { name: string; description: string; inputSchema: JsonSchema }[];
    maxTokens: number;
  }): Promise<ModelResponse>;
}

interface Tool {
  name: string;
  description: string;
  inputSchema: JsonSchema;
  sideEffects: "none" | "write";
  run(input: Record<string, unknown>): Promise<unknown>;
}

interface Budget { maxSteps: number; maxTokens: number; deadline: number }

type AgentOutcome =
  | { status: "done"; answer: string; steps: number }
  | { status: "unfinished"; reason: string; steps: number; transcript: Message[] };

export class Agent {
  constructor(
    private readonly model: ChatModel,
    private readonly tools: Tool[],
    private readonly approve: (tool: Tool, input: Record<string, unknown>) => Promise<boolean>,
    private readonly system: string,
  ) {}

  async run(goal: string, budget: Budget): Promise<AgentOutcome> {
    const messages: Message[] = [{ role: "user", content: [{ type: "text", text: goal }] }];
    let tokens = 0;

    for (let step = 1; step <= budget.maxSteps; step++) {
      if (Date.now() > budget.deadline) return this.unfinished("deadline passed", step - 1, messages);
      if (tokens > budget.maxTokens) return this.unfinished("token budget spent", step - 1, messages);

      const response = await this.model.complete({
        system: this.system,
        messages,
        tools: this.tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })),
        maxTokens: 2_000,
      });
      tokens += response.usage.inputTokens + response.usage.outputTokens;
      messages.push({ role: "assistant", content: response.content });

      const calls = response.content.filter((b): b is Extract<Block, { type: "tool_use" }> => b.type === "tool_use");
      if (calls.length === 0) {
        const answer = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n");
        return { status: "done", answer, steps: step };
      }

      const results: Block[] = [];
      for (const call of calls) results.push(await this.dispatch(call));
      messages.push({ role: "user", content: results });
    }
    return this.unfinished("step budget spent", budget.maxSteps, messages);
  }

  private async dispatch(call: { id: string; name: string; input: Record<string, unknown> }): Promise<Block> {
    const tool = this.tools.find((t) => t.name === call.name);
    const result = (content: string, isError = false): Block =>
      ({ type: "tool_result", toolUseId: call.id, content, isError });

    if (!tool) return result(`Unknown tool "${call.name}".`, true);
    if (tool.sideEffects === "write" && !(await this.approve(tool, call.input))) {
      return result("A human reviewer declined this action. Propose an alternative or finish.", true);
    }
    try {
      return result(JSON.stringify(await tool.run(call.input)));
    } catch (error) {
      // Errors go back to the model as observations, not up the stack.
      return result(`Tool failed: ${error instanceof Error ? error.message : String(error)}`, true);
    }
  }

  private unfinished(reason: string, steps: number, transcript: Message[]): AgentOutcome {
    return { status: "unfinished", reason, steps, transcript };
  }
}
```

为仓库的场景把它接起来：

```typescript
declare const model: ChatModel;
declare const ledger: {
  movements(sku: string, sinceIso: string): Promise<unknown[]>;
  postAdjustment(sku: string, quantity: number, reason: string): Promise<{ adjustmentId: string }>;
};
declare const receiving: { returnsAwaitingRestock(sku: string): Promise<unknown[]> };
declare const transfers: { inTransit(sku: string): Promise<unknown[]> };
declare function askOperationsLead(summary: string): Promise<boolean>;

const skuInput = { type: "object", properties: { sku: { type: "string" } }, required: ["sku"] };

const tools: Tool[] = [
  {
    name: "ledger_movements",
    description: "List ledger movements for a SKU in the last 30 days, newest first.",
    inputSchema: skuInput,
    sideEffects: "none",
    run: ({ sku }) => ledger.movements(String(sku), new Date(Date.now() - 30 * 86_400_000).toISOString()),
  },
  {
    name: "returns_awaiting_restock",
    description: "List customer returns received at the dock but not yet put back on shelves.",
    inputSchema: skuInput,
    sideEffects: "none",
    run: ({ sku }) => receiving.returnsAwaitingRestock(String(sku)),
  },
  {
    name: "transfers_in_transit",
    description: "List inter-warehouse transfers for a SKU that shipped but have not been received.",
    inputSchema: skuInput,
    sideEffects: "none",
    run: ({ sku }) => transfers.inTransit(String(sku)),
  },
  {
    name: "post_adjustment",
    description: "Post a stock adjustment to the ledger. Requires human approval. Use only when the cause is proven.",
    inputSchema: {
      type: "object",
      properties: { sku: { type: "string" }, quantity: { type: "integer" }, reason: { type: "string" } },
      required: ["sku", "quantity", "reason"],
    },
    sideEffects: "write",
    run: ({ sku, quantity, reason }) => ledger.postAdjustment(String(sku), Number(quantity), String(reason)),
  },
];

const agent = new Agent(
  model,
  tools,
  (tool, input) => askOperationsLead(`${tool.name} ${JSON.stringify(input)}`),
  "You investigate inventory discrepancies. Gather evidence with the tools before concluding. " +
    "Finish with: cause, evidence (record ids), and recommended fix. Say 'unknown' rather than guess.",
);

const outcome = await agent.run(
  "Physical count for WID-4410 at warehouse DAL-1 is 118; the ledger says 124. Find out why.",
  { maxSteps: 12, maxTokens: 150_000, deadline: Date.now() + 5 * 60_000 },
);
console.log(outcome.status === "done" ? outcome.answer : `Escalating: ${outcome.reason}`);
```

有三个选择承载了大部分的安全性。工具错误会变成观察结果，使模型可以恢复，而不是让整次运行崩溃。写入工具由一个人把关，所以一个错误的结论只会导致一次被拒绝的请求，而不是一个被破坏的账本。而每一条退出路径都是显式的：一次预算超支会返回记录，交给一个人接手。

## 何时使用

- 任务是开放式的，步骤的数量或顺序取决于中间结果，例如在调试、调查、研究或涉及多个文件的代码修改中。
- 目前由一个人通过反复地查找某样东西、再决定接下来看什么来完成这项任务。
- 你可以给智能体一个在每一次行动之后都会报告基本事实的环境：测试结果、查询结果、编译错误。
- 错误很容易被发现和撤销，或者有风险的行动可以被放在审批之后。
- 一项完成了的任务的价值，足以证明比一次单一模型调用高出好几倍的成本和延迟是值得的。

## 何时不使用

- 步骤是事先已知的。使用[提示链](../提示链/)，或者在固定的点上进行大语言模型调用的普通代码；它更便宜、更快，也更容易测试。
- 任务可以分解为已知的、可以并行运行的子任务。[编排者-工作者](../编排者-工作者/)或[分段与投票](../分段与投票/)能以更少的不可预测性给你带来并行性。
- 一次带有检索上下文、提示得当的单一调用就能解决它。从一个[增强型大语言模型](../增强型大语言模型/)开始。
- 行动是不可逆的、高风险的，而你无法在它们之前设置一道人工关卡。
- 你需要严格的延迟上限，或者可预测的单次请求成本。
- 你没有任何方法来评估成功。一个你无法度量的智能体，就是一个你无法改进的智能体。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 处理那些路径无法事先写下来的任务 | 行为是不确定的，比代码更难测试 |
| 一个通用的循环取代了许多针对特殊情况的流水线 | 成本和延迟变化很大，并随着任务难度而增长 |
| 通过阅读错误并尝试其他做法来从错误中恢复 | 错误会在长时间的运行中叠加；智能体可能会徘徊或者陷入循环 |
| 随着模型的改进而改进，常常无需修改代码 | 更大的攻击面：通过工具结果进行的[提示注入](https://en.wikipedia.org/wiki/Prompt_injection)可以操纵行动 |
| 记录是关于推理和行动的一份天然的审计轨迹 | 冗长的记录会给上下文窗口带来压力，需要进行管理 |

核心矛盾在于自主与控制之间。你交给模型的每一个决定，都省去了一段你原本必须编写的代码，同时也去掉了一个你本可以保证行为的地方。解决的方式是：在环境能够提供快速而可信的反馈、并且错误可以撤销的地方给予自主，而在其他任何地方都保持控制（固定的步骤、审批关卡、狭窄的工具）。大多数运行良好的生产系统，主要都是工作流，只在真正需要的那一个地方使用一个智能体循环。

## 实现要点

- **为一切设定预算。** 步骤、令牌、实际时间和金钱。一个失控的智能体就是无限循环的 AI 版本，并且它会按照每一次迭代向你收费。
- **为模型而不是为你的 API 设计工具。** 更少的、更高层的、带有清晰描述和有帮助的错误消息的工具，胜过对每一个端点进行一层薄薄的包装。参见[工具使用](../工具使用/)。
- **把错误作为观察结果返回。** 一个看到“未找到 SKU；你是指 WID-4401 吗？”的模型可以恢复。一个中止了运行的异常则不能。
- **对副作用进行把关。** 把每一个工具都归类为只读的或有副作用的。对凭据应用[最小权限原则](../最小权限原则/)，在一个[沙箱](../沙箱/)中运行代码，并让不可逆的行动经过[人在回路](../人在回路/)审批。
- **把工具的输出当作不可信的输入。** 智能体读取的一个网页或一封电子邮件可能包含指令。把[护栏](../护栏/)放在模型之外，在那里文本无法说服它们放弃自己的职责。
- **管理上下文窗口。** 在长时间的运行中，总结或丢弃旧的工具结果（参见[上下文窗口管理](../上下文窗口管理/)）。
- **记录完整的对话。** 用一个运行 ID 存储每一个提示、工具调用和结果。[分布式追踪](../分布式追踪/)的约定很适用；你在评估和事故复盘时会需要它们。
- **在真实的任务上进行评估。** 构建一组具有已知结果的代表性任务，并在模型和提示的变更之间跟踪每一项任务的成功率、步骤数和成本。当结果无法由机器检查时，[大语言模型评审](../大语言模型评审/)会有所帮助。
- **让停止条件可以检查。** “当测试通过时完成”远比“当你认为完成了时完成”要好。当再看一眼能够发现真正的错误时，把它与[反思](../反思/)或一个[评估者-优化者](../评估者-优化者/)步骤结合起来。

## 已知应用

- 诸如 Claude Code、GitHub Copilot 的智能体模式以及研究系统 SWE-agent 之类的编程智能体，在文件、shell 和测试工具之上运行这个循环。
- OpenAI 和 Google 的“深度研究”产品运行长时间的搜索和阅读循环，以产出带有引用的报告。
- 包括 LangGraph、LlamaIndex、OpenAI Agents SDK 和 Claude Agent SDK 在内的智能体框架，都把这个循环作为它们的核心抽象来提供。
- 诸如 AutoGPT 和 BabyAGI 之类的早期开源实验在 2023 年让完全自主的循环流行了起来，同时也展示了没有预算的智能体是多么容易徘徊。

## 相关模式

- [ReAct](../react/)：一种针对智能体循环的具体提示格式，它把书面的推理与行动交织在一起。
- [工具使用](../工具使用/)：智能体采取行动的机制；一个智能体就是在循环中使用工具，并由模型选择何时停止。
- [增强型大语言模型](../增强型大语言模型/)：构件，一个带有工具、检索和记忆的模型，被调用一次。
- [编排者-工作者](../编排者-工作者/)：一种由一个模型规划子任务并委派它们的工作流；工作者们本身常常就是智能体。
- [提示链](../提示链/)：当你知道步骤时应当优先选择的固定路径替代方案。
- [人在回路](../人在回路/)：针对有风险的行动的审批关卡。
- [护栏](../护栏/)：位于模型之外的输入、输出和行动检查。
- [智能体记忆](../智能体记忆/)：智能体在一个上下文窗口或一次运行之外所保留的东西。

## 参考文献与延伸阅读

- Erik Schluntz 和 Barry Zhang，“Building effective agents”，Anthropic，2024 年。这里所使用的工作流与智能体之间的区分。<https://www.anthropic.com/research/building-effective-agents>
- Shunyu Yao、Jeffrey Zhao、Dian Yu、Nan Du、Izhak Shafran、Karthik Narasimhan 和 Yuan Cao，“ReAct: Synergizing Reasoning and Acting in Language Models”，ICLR 2023。<https://arxiv.org/abs/2210.03629>
- Stuart Russell 和 Peter Norvig，*Artificial Intelligence: A Modern Approach*，第 4 版，Pearson，2020 年。第 2 章“Intelligent Agents”定义了感知与行动的循环。
- Lilian Weng，“LLM Powered Autonomous Agents”，2023 年。一篇被广泛引用的、关于规划、记忆和工具使用的综述。<https://lilianweng.github.io/posts/2023-06-23-agent/>
- Lei Wang 及其同事，“A Survey on Large Language Model based Autonomous Agents”，载于 *Frontiers of Computer Science*，2024 年。<https://arxiv.org/abs/2308.11432>
- John Yang、Carlos E. Jimenez 及其同事，“SWE-agent: Agent-Computer Interfaces Enable Automated Software Engineering”，NeurIPS 2024。展示了工具设计有多么重要。<https://arxiv.org/abs/2405.15793>
- Anthropic，“Effective context engineering for AI agents”，2025 年。<https://www.anthropic.com/research/effective-context-engineering-for-ai-agents>
- OWASP，“Top 10 for Large Language Model Applications”。涵盖了提示注入和过度代理。<https://genai.owasp.org/llm-top-10/>
- Wikipedia，“Intelligent agent”。<https://en.wikipedia.org/wiki/Intelligent_agent>
