---
title: 工具使用
slug: 工具使用
category: ai-and-ml
kind: pattern
summary: 用名称和输入模式向一个语言模型描述函数，使它可以请求你的代码运行这些函数，然后把结果交还给它，供它在回答中使用。
aliases:
  - 函数调用
  - 工具调用
  - Function Calling
  - Tool Calling
tags:
  - llm
  - agents
  - integration
  - json-schema
related:
  - 增强型大语言模型
  - 自主智能体
  - react
  - 结构化输出
  - 护栏
  - 人在回路
  - 输入验证
  - 最小权限原则
---
# 工具使用

## 概要

工具使用让一个[大语言模型](https://en.wikipedia.org/wiki/Large_language_model)（LLM）能够触及它的训练数据之外的东西。你描述一组函数（名称、用途以及输入的 [JSON Schema](https://en.wikipedia.org/wiki/JSON_Schema)），模型用一个结构化的请求作出回复，要求调用其中一个函数，你的代码验证并运行它，然后结果会作为一条新消息返回给模型。模型决定*是否*调用一个工具以及*用什么参数*调用；你的代码决定*是否响应*这个请求以及*如何*执行它。

## 别名

函数调用（function calling）、工具调用（tool calling）。供应商们用这两个名称指称同一项 API 功能。

## 意图

让一个模型通过一个狭窄的、有类型的、可以审计的接口获取实时数据并触发行动，使它能够根据事实作出回答并完成有用的工作，而你的代码仍然完全掌控着执行过程。

## 问题

一个诊所集团想要一个帮助患者预约就诊的助手。一位患者写道：“我能在星期四下午找 Okafor 医生做一次复诊吗？我在 Riverside 院区。”单靠它自己，模型对 Okafor 医生的日程、哪些时段是空闲的或者复诊在预约系统中叫什么一无所知。无论如何都去问它，它就会给出一个友好的、具体的、编造出来的时间。

你可以获取每一位医生整整一周的日程，并把它粘贴到提示中，但那是成千上万个时段，其中大部分是无关的，而且它仍然无法让模型*预约*任何东西。你可以用正则表达式从模型的自由文本中解析意图（“看起来是一个星期四的预约请求”），但措辞的变化是无穷无尽的，而一次错误的解析会给错误的患者预约。你想要的是，模型以一种你的代码可以检查的形式说出“用医生 `okafor`、院区 `riverside`、日期 `2026-12-17`、12:00 之后来调用 `find_slots`”，然后由你的代码用真实的时段来回答。

## 背景与制约因素

- **模型是冻结的；世界则不是。** 日程、价格和库存水平在不断地变化。
- **模型擅长把杂乱的语言映射为意图。** 在把一句话转换为结构化的参数方面，它们比手写的解析器要好得多。
- **模型是不可靠的执行者。** 它们会算错算术，幻想出不存在的标识符，并且不能被信任去直接访问数据库。
- **副作用需要控制。** 预约、付款和发送电子邮件都必须经过检查、授权并记录下来。
- **上下文是有限的。** 你无法预先加载模型可能需要的一切。
- **工具描述就是提示。** 它们的措辞对模型行为的改变，不亚于任何一条指令。

## 解决方案

把模型当作一个发出有类型请求的规划者，而把你的应用程序当作执行者：

1. **声明工具。** 每一个工具都有一个名称、一段为模型编写的描述以及一个输入模式。
2. **调用模型**，附上对话和工具声明。
3. **接收工具调用。** 模型返回的不是文本（或者在文本之外还返回）一个或多个请求：工具名称加上应当符合模式的参数。
4. **验证并授权。** 根据模式和你的业务规则检查参数。检查这位用户是否可以执行这项操作。
5. **执行**这个函数，在你自己的代码中，使用你自己的凭据、超时和错误处理。
6. **把结果返回**给模型，作为工具结果消息，其中包括以能让模型纠正自己的方式写成的错误。
7. **让模型作出回应**，要么给出一个最终答案，要么发出更多的工具调用。

参与者有：

- **工具定义**：名称、描述、输入模式以及一个实现。
- **模型**：选择工具并填写参数。
- **分派器**：把工具名称映射到实现，验证输入，应用策略，并格式化结果。
- **实现**：真实的函数，常常是一个位于现有服务之上的薄[适配器模式](../适配器模式/)。
- **对话**：携带工具调用和工具结果，使模型可以看到发生了什么。

工具使用是一次（或几次）往返。当你让模型一直调用工具，直到它判定自己完成了为止，你就构建了一个[自主智能体](../自主智能体/)。当你只用工具使用来强制规定模型输出的形状、而从不执行任何东西时，你得到的就是[结构化输出](../结构化输出/)。

## 结构

```mermaid
sequenceDiagram
    participant U as User
    participant A as Application
    participant M as Model
    participant S as Booking service
    U->>A: "Thursday afternoon with Dr. Okafor?"
    A->>M: messages + tool definitions
    M-->>A: tool_use find_slots {provider, location, date, after}
    A->>A: validate schema, check policy
    A->>S: findSlots(...)
    S-->>A: [13:30, 15:00]
    A->>M: tool_result [13:30, 15:00]
    M-->>A: "Dr. Okafor has 1:30 or 3:00. Which works?"
    A-->>U: reply
```

模型从不与预约服务交谈。它产生一个请求，由应用程序决定如何处理它，而模型只能看到应用程序选择发回的东西。

## 示例

一个小的、有类型的工具层。每一个工具都为模型声明一次它的模式，并在运行时验证它自己的输入，因为提示中的一个模式只是一个请求，而不是一个保证。

```typescript
type JsonSchema = {
  type: "object";
  properties: Record<string, { type: "string" | "integer" | "boolean"; description?: string; enum?: string[]; pattern?: string }>;
  required: string[];
  additionalProperties: false;
};

interface ToolContext { patientId: string; signal: AbortSignal }

interface ToolDefinition<I> {
  name: string;
  description: string;
  inputSchema: JsonSchema;
  parse(raw: unknown): I; // throws ToolInputError on bad input
  run(input: I, ctx: ToolContext): Promise<unknown>;
}

class ToolInputError extends Error {}

function field<T>(raw: unknown, key: string, check: (v: unknown) => v is T, hint: string): T {
  const value = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>)[key] : undefined;
  if (!check(value)) throw new ToolInputError(`"${key}" ${hint}`);
  return value;
}
const isString = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const isIsoDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isHourMinute = (v: unknown): v is string => typeof v === "string" && /^\d{2}:\d{2}$/.test(v);

interface Slot { slotId: string; start: string; provider: string; location: string }
declare const booking: {
  findSlots(q: { provider: string; location: string; date: string; after: string }, signal: AbortSignal): Promise<Slot[]>;
  hold(slotId: string, patientId: string, visitType: string, signal: AbortSignal): Promise<{ holdId: string; expiresAt: string }>;
};

const VISIT_TYPES = ["follow_up", "new_patient", "annual_physical"] as const;
type VisitType = (typeof VISIT_TYPES)[number];

const findSlots: ToolDefinition<{ provider: string; location: string; date: string; after: string }> = {
  name: "find_slots",
  description:
    "Find open appointment slots for one provider at one location on one date. " +
    "Use provider ids like 'okafor'. Returns at most 10 slots with their slot_id.",
  inputSchema: {
    type: "object",
    properties: {
      provider: { type: "string", description: "Provider id, lowercase last name" },
      location: { type: "string", enum: ["riverside", "downtown", "northgate"] },
      date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "YYYY-MM-DD" },
      after: { type: "string", description: "Earliest start time, HH:MM, 24-hour" },
    },
    required: ["provider", "location", "date", "after"],
    additionalProperties: false,
  },
  parse: (raw) => ({
    provider: field(raw, "provider", isString, "must be a provider id"),
    location: field(raw, "location", (v): v is string => v === "riverside" || v === "downtown" || v === "northgate", "must be riverside, downtown, or northgate"),
    date: field(raw, "date", isIsoDate, "must be YYYY-MM-DD"),
    after: field(raw, "after", isHourMinute, "must be HH:MM"),
  }),
  run: async (input, ctx) => (await booking.findSlots(input, ctx.signal)).slice(0, 10),
};

const holdSlot: ToolDefinition<{ slotId: string; visitType: VisitType }> = {
  name: "hold_slot",
  description:
    "Place a 10-minute hold on a slot for the current patient. Only call after the patient has chosen a specific slot.",
  inputSchema: {
    type: "object",
    properties: {
      slot_id: { type: "string" },
      visit_type: { type: "string", enum: [...VISIT_TYPES] },
    },
    required: ["slot_id", "visit_type"],
    additionalProperties: false,
  },
  parse: (raw) => ({
    slotId: field(raw, "slot_id", isString, "must be a slot_id from find_slots"),
    visitType: field(raw, "visit_type", (v): v is VisitType => VISIT_TYPES.includes(v as VisitType), `must be one of ${VISIT_TYPES.join(", ")}`),
  }),
  // The patient id comes from the session, never from the model.
  run: (input, ctx) => booking.hold(input.slotId, ctx.patientId, input.visitType, ctx.signal),
};
```

分派器执行模型所请求的任何东西，并且总是返回一个工具结果，无论成功与否：

```typescript
interface ToolCall { id: string; name: string; input: unknown }
interface ToolResult { toolUseId: string; content: string; isError: boolean }

// Erase the input type for storage; parse() restores it at the boundary.
type AnyTool = ToolDefinition<any>;

export class ToolDispatcher {
  private readonly byName: Map<string, AnyTool>;

  constructor(tools: AnyTool[], private readonly timeoutMs = 5_000) {
    this.byName = new Map(tools.map((t) => [t.name, t]));
  }

  declarations() {
    return [...this.byName.values()].map(({ name, description, inputSchema }) => ({ name, description, inputSchema }));
  }

  async execute(call: ToolCall, patientId: string): Promise<ToolResult> {
    const tool = this.byName.get(call.name);
    if (!tool) return { toolUseId: call.id, content: `Unknown tool "${call.name}".`, isError: true };
    try {
      const input = tool.parse(call.input);
      const output = await tool.run(input, { patientId, signal: AbortSignal.timeout(this.timeoutMs) });
      return { toolUseId: call.id, content: JSON.stringify(output), isError: false };
    } catch (error) {
      const message =
        error instanceof ToolInputError ? `Invalid input: ${error.message}. Fix the arguments and try again.`
        : error instanceof DOMException && error.name === "TimeoutError" ? "The booking system timed out. Try once more or apologize."
        : "The booking system returned an error.";
      return { toolUseId: call.id, content: message, isError: true };
    }
  }
}

// Usage with any tool-calling model client:
declare const model: {
  send(req: { messages: unknown[]; tools: ReturnType<ToolDispatcher["declarations"]> }): Promise<{ text: string; toolCalls: ToolCall[] }>;
};

const dispatcher = new ToolDispatcher([findSlots, holdSlot]);
const messages: unknown[] = [{ role: "user", content: "Can I see Dr. Okafor Thursday afternoon at Riverside?" }];

let reply = await model.send({ messages, tools: dispatcher.declarations() });
while (reply.toolCalls.length > 0) {
  const results = await Promise.all(reply.toolCalls.map((c) => dispatcher.execute(c, "patient-8812")));
  messages.push({ role: "assistant", toolCalls: reply.toolCalls }, { role: "tool", results });
  reply = await model.send({ messages, tools: dispatcher.declarations() });
}
console.log(reply.text);
```

请注意信任放在了哪里。患者 ID 来自经过认证的会话，而不是来自模型的参数，所以没有任何提示能够为别人预约就诊。验证错误被表述为指令。内部的错误细节留在你的日志中，而不是进入模型的上下文。而 `hold_slot` 只会放置一个短暂的保留；患者在用户界面中确认预约，这让不可逆的那一步留在了模型够不着的地方。

## 何时使用

- 模型需要当前的或私有的数据：账户详情、库存、日程、搜索结果。
- 模型应当在其他系统中执行操作，例如创建工单、发送消息或放置保留。
- 任务需要精确的计算（货币运算、日期运算、单位换算），而模型做得很差，函数却能做得完美。
- 你希望从自由形式的语言中提取出结构化的、经过验证的意图，然后据此采取行动。
- 你正在构建一个[自主智能体](../自主智能体/)或[ReAct](../react/)循环，而它们就是重复的工具使用。

## 何时不使用

- 信息很少、很稳定，并且可以放进提示中。那就把它放在那里；一个工具只会无谓地增加一次往返。
- 你只需要模型的输出呈现一个固定的形状，并且不会执行任何东西。使用[结构化输出](../结构化输出/)。
- 调用什么的决定完全由你的代码决定。自己调用函数，并把结果传给模型（一个在代码中接好了检索的[增强型大语言模型](../增强型大语言模型/)）。
- 操作是危险的，而你无法验证它或为它把关。那就根本不要把它暴露为一个工具。
- 你打算直接暴露数百个细粒度的端点。模型在庞大的、相互重叠的工具集之间选择得很糟糕；先进行合并。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 答案来自实时的、权威的数据，而不是记忆 | 每一次工具往返都会增加延迟和令牌成本 |
| 精确的操作被委托给能够把它们做对的代码 | 模型仍然可能选错工具或编造参数 |
| 在语言与系统之间有一个有类型的、经过验证的接口 | 工具描述需要像提示那样进行调优和评估 |
| 每一个行动都是一个离散的、可以记录、可以授权的事件 | 工具结果是一个[提示注入](https://en.wikipedia.org/wiki/Prompt_injection)的途径 |
| 在不同的供应商和协议之间以同样的方式工作 | 庞大的工具集会让模型感到困惑，并消耗上下文 |

核心矛盾在于能力与控制之间。你添加的每一个工具都让模型更加有用，同时也给了它又一种做错事情的方式。让工具集保持小而高层，让每一个工具在接受任何通过了验证的参数时都可以被安全地调用，并把身份、授权以及不可逆的承诺保留在你的代码中，而不是放在模型的参数中。

## 实现要点

- **像给一位新同事那样编写描述。** 说明这个工具做什么、何时使用它、ID 是什么样子以及它返回什么。Anthropic 关于为智能体编写工具的指南恰恰推荐了这一点，而这是你所能作出的成本最低的质量改进。
- **优先选择任务层面的工具。** `schedule_follow_up` 胜过依次调用 `list_providers`、`get_calendar`、`filter_slots` 和 `create_event`。
- **验证一切。** 即使使用了供应商的“严格”模式，也要在实现中应用[输入验证](../输入验证/)和业务规则。
- **从会话中绑定身份。** 永远不要把用户 ID、租户 ID 或权限当作模型参数来接受。对每一个工具所使用的凭据应用[最小权限原则](../最小权限原则/)。
- **返回紧凑的、对模型友好的结果。** 精简字段，限制列表长度，并进行分页。在不透明的 ID 旁边使用对人有意义的名称。
- **让错误可以付诸行动。** “date 必须是 YYYY-MM-DD 格式”能让模型在一轮之内修正自己。
- **对副作用进行把关。** 对于任何不可逆的操作，使用保留、草稿和确认，或者[人在回路](../人在回路/)审批。在可能的情况下让会修改状态的工具具有幂等性，例如使用一个[幂等键](../幂等键/)。
- **使用超时并处理部分失败。** 一个工具就是一次远程调用；给它一个[超时](../超时/)，并决定当它失败时模型应当听到什么。
- **当你有许多集成时进行标准化。** 模型上下文协议（MCP）定义了一种通用的方式，让应用程序发现并调用由单独的进程提供的工具。

## 已知应用

- Anthropic、OpenAI、Google 以及其他模型提供商在它们的 API 中暴露了工具调用或函数调用，并使用 JSON Schema 来定义输入。
- [模型上下文协议](https://en.wikipedia.org/wiki/Model_Context_Protocol)被许多助手和 IDE 所支持，作为接入工具的一种标准方式。
- Toolformer 表明，一个模型可以在很大程度上以自监督的方式学会何时调用计算器、搜索引擎、日历或翻译系统。
- Gorilla 研究了模型在庞大的 API 集合之间生成正确调用的能力，并通过检索减少了对 API 的幻想式使用。

## 相关模式

- [增强型大语言模型](../增强型大语言模型/)：用工具、检索和记忆增强了的模型；工具使用是它的行动通道。
- [自主智能体](../自主智能体/)：在循环中使用工具，由模型决定它何时完成。
- [ReAct](../react/)：一种把每一次工具调用都与显式的推理配对的提示纪律。
- [结构化输出](../结构化输出/)：同样的模式机制，用于塑造输出，而不是请求执行。
- [护栏](../护栏/)：位于模型之外的、对工具输入和输出的检查。
- [人在回路](../人在回路/)：针对具有严重副作用的工具的人工审批。
- [适配器模式](../适配器模式/)：位于一个现有服务之上的工具实现的通常形态。

## 参考文献与延伸阅读

- Timo Schick 及其同事，“Toolformer: Language Models Can Teach Themselves to Use Tools”，NeurIPS 2023。<https://arxiv.org/abs/2302.04761>
- Anthropic，“Tool use with Claude”，Claude 开发者文档。<https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview>
- Anthropic，“Writing effective tools for agents”，2025 年。<https://www.anthropic.com/research/writing-tools-for-agents>
- OpenAI，“Function calling”，API 文档。<https://developers.openai.com/api/docs/guides/function-calling>
- Model Context Protocol，官方文档。<https://modelcontextprotocol.io/>
- Shishir G. Patil、Tianjun Zhang、Xin Wang 和 Joseph E. Gonzalez，“Gorilla: Large Language Model Connected with Massive APIs”，2023 年。<https://arxiv.org/abs/2305.15334>
- Shunyu Yao 及其同事，“ReAct: Synergizing Reasoning and Acting in Language Models”，ICLR 2023。<https://arxiv.org/abs/2210.03629>
- OWASP，“Top 10 for Large Language Model Applications”。<https://genai.owasp.org/llm-top-10/>
