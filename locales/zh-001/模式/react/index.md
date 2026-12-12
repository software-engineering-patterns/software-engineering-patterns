---
title: ReAct
slug: react
category: ai-and-ml
kind: pattern
summary: 提示一个语言模型在写下一个简短的推理步骤与采取一个行动之间交替进行，并在它再次推理之前把每一个行动的观察结果反馈回去。
aliases:
  - 推理与行动
  - 思考-行动-观察循环
  - Reason and Act
  - Thought-Action-Observation Loop
tags:
  - llm
  - agents
  - prompting
  - reasoning
related:
  - 自主智能体
  - 工具使用
  - 思维链提示
  - 反思
  - 智能体检索
  - 结构化输出
---
# ReAct

## 概要

ReAct（“Reasoning and Acting”，即推理与行动的缩写）是一种提示模式，在其中一个语言模型产生一条交织的踪迹：一个对局面进行推理的*思考*（Thought），一个调用工具的*行动*（Action），以及一个由你的代码用工具的真实结果来填写的*观察*（Observation）。这个循环不断重复，直到模型写出一个最终答案。推理告诉模型接下来该采取哪个行动；观察则让推理锚定在事实上，而不是锚定在模型的记忆上。

## 别名

推理与行动（Reason and Act）、思考-行动-观察循环（Thought-Action-Observation loop）。框架常常把以这种方式构建的智能体称为“ReAct 智能体”。

## 意图

通过要求模型说明它为什么采取每一个行动，并让之后的每一步都立足于一个不是由它自己写出的观察结果，使一个模型的多步骤工具使用变得既更准确，也更可检查。

## 问题

一位顾客给一家网上商店的客服助手写信：“订单 1182 仍然显示已发货。它会在我星期五出行之前到达吗？”回答这个问题需要进行三次查询，而它们的输入相互依赖：订单记录给出货运 ID，货运 ID 给出承运商最近的扫描记录和承诺的日期，而承诺的日期必须与承运商的假日日历进行比较。

两种朴素的方法以颇有启发性的方式失败了。单独使用[思维链提示](../思维链提示/)时，模型推理得流畅而自信，却编造出了一个物流状态，因为它没有任何办法去查询任何东西。使用不带推理的裸工具调用时，模型用订单号而不是货运 ID 去调用 `track_shipment`，得到了一个错误，然后又尝试了同样的调用，因为它的输出中没有任何东西把一个步骤与下一个步骤联系起来。当它确实得到了正确的答案时，你无法从日志中判断它是通过合理的步骤还是靠运气得到的。

## 背景与制约因素

- **事实存在于模型之外。** 订单状态、库存和价格每分钟都在变化；模型的训练数据则是几个月之前的。
- **后面的步骤依赖于前面的结果。** 你无法事先规划好所有的调用。
- **推理有助于规划。** 当模型首先写下它知道什么以及它还需要什么时，它会选择更好的行动。
- **单靠推理会发生漂移。** 一长串未经验证的推理会不断积累错误和捏造。
- **运维人员需要调试行为。** 一份没有“为什么”的工具调用踪迹是很难诊断的。
- **令牌是要花钱的。** 写下的每一个思考都要付费，而冗长的踪迹会填满上下文窗口。

## 解决方案

把模型放进一个带有固定文本协议的循环中。系统提示描述工具和格式，并通常包括一两个完整的示例（[少样本提示](../少样本提示/)）：

```text
Thought: what I know, what I need next, and why
Action: tool_name[input]
Observation: (filled in by the runtime)
... repeat ...
Thought: I have enough to answer
Final Answer: the answer for the user
```

你的运行时在调用模型时，在 `Observation:` 上设置一个*停止序列*，使模型无法编造工具的输出。它解析 `Action` 行，运行工具，追加真实的 `Observation`，然后再次调用模型。当模型发出 `Final Answer` 时，循环结束。

参与者有：

- **模型**：写下思考，选择行动，并写出最终答案。
- **提示和协议**：工具描述、踪迹格式以及示例。
- **解析器**：把模型的文本转换为一个工具名称和输入，并拒绝格式错误的行。
- **工具**：产生观察结果的函数。
- **运行时**：运行循环，强制执行步骤上限，并记录踪迹。

Yao 及其同事在 2022 年引入了 ReAct，并表明在需要查找信息的问答和事实核查任务上，以及在交互式文字游戏和网上购物环境中，把这两种输出交织在一起胜过了只推理和只行动的基线。关键的观察在于，这两半弥补了彼此的弱点：行动为推理提供事实，而推理为行动提供方向。

如今，大多数模型 API 都有原生的工具调用（参见[工具使用](../工具使用/)），所以你很少需要手工解析 `Action:` 行。ReAct 的思想依然完好地保留着：你要求模型在每一次工具调用之前或同时解释它的下一步，或者使用一个在工具调用之间产生可见推理的模型，并在每一次调用之后把真实的结果反馈回去。当一个模型缺乏工具调用能力时，下面的文本协议仍然有用，而且它让其中的机制一目了然。

## 结构

```mermaid
sequenceDiagram
    participant R as Runtime
    participant M as Model
    participant T as Tool
    R->>M: prompt + trace so far (stop at "Observation:")
    M-->>R: Thought + Action
    R->>R: parse action
    R->>T: call tool with input
    T-->>R: result
    R->>R: append "Observation: result" to trace
    R->>M: prompt + longer trace
    M-->>R: Thought + Final Answer
```

每一次往返都会给踪迹增加一个思考、一个行动和一个观察。模型只会写思考和行动；运行时只会写观察。正是这种分离让推理保持诚实。

## 示例

一个针对这个客服案例的文本协议 ReAct 循环。`complete` 函数代表任何接受停止序列的文本补全 API。

```typescript
interface CompletionModel {
  complete(prompt: string, options: { stop: string[]; maxTokens: number }): Promise<string>;
}

interface ReactTool {
  name: string;
  description: string;
  run(input: string): Promise<string>;
}

type ReactResult =
  | { ok: true; answer: string; trace: string }
  | { ok: false; reason: string; trace: string };

const ACTION = /^Action:\s*([a-z_]+)\[(.*)\]\s*$/m;
const FINAL = /^Final Answer:\s*([\s\S]+)$/m;

export async function runReact(
  model: CompletionModel,
  tools: ReactTool[],
  question: string,
  maxSteps = 8,
): Promise<ReactResult> {
  const toolList = tools.map((t) => `- ${t.name}[input]: ${t.description}`).join("\n");
  const header = [
    "Answer the customer's question using the tools below. Use this exact format:",
    "Thought: your reasoning about what to do next",
    "Action: tool_name[input]",
    "Observation: the tool result (provided to you)",
    "Repeat Thought/Action/Observation as needed, then finish with:",
    "Thought: I can answer now",
    "Final Answer: the reply to the customer",
    "Never write an Observation yourself. If a tool returns an error, reason about why.",
    "",
    "Tools:",
    toolList,
    "",
    `Question: ${question}`,
  ].join("\n");

  let trace = "";
  for (let step = 0; step < maxSteps; step++) {
    const output = await model.complete(`${header}\n${trace}Thought:`, {
      stop: ["\nObservation:"],
      maxTokens: 400,
    });
    trace += `Thought:${output}\n`;

    const final = FINAL.exec(output);
    if (final) return { ok: true, answer: final[1].trim(), trace };

    const action = ACTION.exec(output);
    if (!action) {
      trace += "Observation: Invalid format. Write exactly one Action line or a Final Answer.\n";
      continue;
    }
    const [, name, input] = action;
    const tool = tools.find((t) => t.name === name);
    const observation = tool
      ? await tool.run(input.trim()).catch((e: unknown) => `Error: ${e instanceof Error ? e.message : String(e)}`)
      : `Error: unknown tool "${name}". Available: ${tools.map((t) => t.name).join(", ")}`;
    trace += `Observation: ${observation.slice(0, 2_000)}\n`;
  }
  return { ok: false, reason: `no answer after ${maxSteps} steps`, trace };
}
```

工具包装了真实的服务，并返回简短的、可读的字符串，因为观察结果是由一个模型而不是由一个 JSON 解析器来阅读的：

```typescript
declare const model: CompletionModel;
declare const orders: { get(id: string): Promise<{ status: string; shipmentId: string | null } | null> };
declare const carrier: {
  track(shipmentId: string): Promise<{ lastScan: string; location: string; promisedDate: string }>;
  isServiceDay(isoDate: string): Promise<boolean>;
};

const tools: ReactTool[] = [
  {
    name: "get_order",
    description: "Look up an order by order number. Returns status and shipment id.",
    async run(orderId) {
      const order = await orders.get(orderId);
      return order ? `status=${order.status}, shipment_id=${order.shipmentId ?? "none"}` : "Error: no such order";
    },
  },
  {
    name: "track_shipment",
    description: "Track a shipment by shipment id (not order number). Returns last scan and promised date.",
    async run(shipmentId) {
      const t = await carrier.track(shipmentId);
      return `last_scan=${t.lastScan} at ${t.location}, promised_date=${t.promisedDate}`;
    },
  },
  {
    name: "is_service_day",
    description: "Check whether the carrier delivers on a date (YYYY-MM-DD).",
    run: async (date) => ((await carrier.isServiceDay(date)) ? "yes" : "no, carrier holiday"),
  },
];

const result = await runReact(model, tools, "Order 1182 still says shipped. Will it arrive before Friday 2026-12-18?");
if (result.ok) console.log(result.answer);
else console.error(result.reason, result.trace);
```

一条典型的踪迹是这样的：一个思考，说它首先需要货运 ID，`get_order[1182]`，一个带有 `shipment_id=SHP-77310` 的观察，一个思考，说它现在可以跟踪它了，`track_shipment[SHP-77310]`，一个带有承诺日期 2026-12-17 的观察，一个思考，要确认 17 日是一个服务日，再进行一次调用，然后是一个最终答案。当出了问题时，思考行会准确地告诉你，模型的理解是在哪里与现实发生了偏离。

## 何时使用

- 回答一个问题需要好几次相互依赖的查询，例如针对一个知识库的多跳问题，或者一连串的 API 调用。
- 你希望有一份可以检查的记录，说明每一次工具调用为什么会发生，用于调试、评估或审计。
- 模型在不作解释地调用工具时，往往会误用工具，例如传入错误的标识符。
- 你正在使用一个没有原生工具调用的模型或 API，并且需要一个简单的、可移植的协议。
- 你正在构建一个[自主智能体](../自主智能体/)，并希望它的内部循环有一个经过充分研究的默认方案。

## 何时不使用

- 一次工具调用或一次检索就能回答这个问题。额外的思考只会增加延迟和令牌。
- 调用的顺序是固定的。在代码中写下这个顺序（[提示链](../提示链/)），只在需要判断的地方使用模型。
- 不需要任何外部事实，而任务是纯粹的推理。[思维链提示](../思维链提示/)就足够了。
- 你在每一步都需要一个严格的、经过机器验证的输出。带有模式的原生工具调用（[结构化输出](../结构化输出/)）比解析自由文本更加稳健。
- 延迟至关重要，例如在自动补全或语音轮流对话中，而每一次额外的模型往返都会造成伤害。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 让推理立足于真实的观察，减少捏造的事实 | 比直接回答需要更多的模型调用和更多的令牌 |
| 思考让每一个行动都可以解释、可以调试 | 写下的思考是一个看似合理的故事，而不是对模型如何作出决定的有保证的记述 |
| 通过对工具错误进行推理而从中恢复 | 文本解析很脆弱；格式错误的行动需要处理 |
| 简单、可移植并且与模型无关 | 踪迹每一步都在增长，可能会挤占上下文窗口 |
| 经过充分研究，有已发表的基线 | 模型可能会陷入循环，用同样的输入重复同样的行动 |

核心矛盾在于思考与行动之间。每一步更多的推理往往会产生选择得更好的行动以及更可读的踪迹，但要花费令牌和延迟；更少的推理更便宜，却会让模型凭冲动行事。让思考保持简短而有目的（知道什么、需要什么、用哪个工具），并让观察结果承担繁重的工作。如果你发现模型长篇大论地推理却不采取行动，那么工具很可能太弱了，或者描述得很糟糕。

## 实现要点

- **总是在 `Observation:` 上停止。** 没有停止序列，模型会乐此不疲地自己写出观察结果，而这会让整个模式失去意义。
- **让观察结果简短而可读。** 截断冗长的结果，并对列表进行总结。把一个 40 KB 的 JSON 块作为观察结果会浪费上下文，并让模型感到困惑。
- **把错误变成带有提示的观察结果。** “错误：track_shipment 需要一个形如 SHP-12345 的货运 ID，而不是一个订单号”能在一步之内教会模型。
- **检测循环。** 如果同样的行动和输入重复出现，就注入一个说明这一点的观察结果，或者停止。
- **在新代码中优先使用原生的工具调用。** 保留 ReAct 的纪律（推理、行动、观察），但让 API 来处理语法。要求模型在工具调用之前在一个文本块中说明它的推理。
- **不要把思考当作基本事实。** 关于思维链忠实性的研究表明，写下的推理可能与实际驱动输出的东西不同。把思考用于调试和引导，并根据结果来评判智能体。
- **既评估答案，也评估踪迹。** 统计每一项任务的步骤数、无效行动数以及重复调用数。在一次提示修改之后步骤数的上升是一个早期警告。

## 已知应用

- 最初的论文在 HotpotQA 和 FEVER（使用一个维基百科搜索工具）、ALFWorld 以及 WebShop 上评估了 ReAct。
- LangChain 和 LangGraph 提供了 ReAct 风格的智能体构造函数，而 LlamaIndex 提供了一个 `ReActAgent`。
- 大多数编程和研究智能体都遵循同样的“推理、行动、观察”循环，只是使用的是原生的工具调用，而不是解析出来的文本。

## 相关模式

- [自主智能体](../自主智能体/)：由模型驱动的循环这一更广泛的模式；ReAct 是组织每一轮的最常见方式。
- [工具使用](../工具使用/)：ReAct 的行动那一半；原生的工具调用取代了文本协议。
- [思维链提示](../思维链提示/)：单独的推理那一半，没有行动或观察。
- [反思](../反思/)：在一次完整的尝试之后增加一次评审，而 ReAct 是在每一步之前进行推理。
- [智能体检索](../智能体检索/)：应用于搜索的 ReAct，其中的行动是查询。
- [结构化输出](../结构化输出/)：解析自由文本行动行的一种更稳固的替代方案。

## 参考文献与延伸阅读

- Shunyu Yao、Jeffrey Zhao、Dian Yu、Nan Du、Izhak Shafran、Karthik Narasimhan 和 Yuan Cao，“ReAct: Synergizing Reasoning and Acting in Language Models”，ICLR 2023。<https://arxiv.org/abs/2210.03629>
- Jason Wei 及其同事，“Chain-of-Thought Prompting Elicits Reasoning in Large Language Models”，NeurIPS 2022。<https://arxiv.org/abs/2201.11903>
- Ofir Press 及其同事，“Measuring and Narrowing the Compositionality Gap in Language Models”，Findings of EMNLP 2023。引入了相关的 Self-Ask 提示。<https://arxiv.org/abs/2210.03350>
- Erik Schluntz 和 Barry Zhang，“Building effective agents”，Anthropic，2024 年。<https://www.anthropic.com/research/building-effective-agents>
- Noah Shinn 及其同事，“Reflexion: Language Agents with Verbal Reinforcement Learning”，NeurIPS 2023。在 ReAct 的基础上增加了一个反思步骤。<https://arxiv.org/abs/2303.11366>
- Lilian Weng，“LLM Powered Autonomous Agents”，2023 年。<https://lilianweng.github.io/posts/2023-06-23-agent/>
- Wikipedia，“Prompt engineering”。<https://en.wikipedia.org/wiki/Prompt_engineering>
