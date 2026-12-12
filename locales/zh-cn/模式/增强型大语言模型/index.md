---
title: 增强型大语言模型
slug: 增强型大语言模型
category: ai-and-ml
kind: pattern
summary: 用检索、工具和记忆把一个语言模型包装在一个接口之后，使每一个更高层的工作流都建立在一个能够查找信息、采取行动并记住东西的模型之上。
aliases:
  - 增强型语言模型
  - 工具增强的大语言模型
  - Augmented Language Model
  - Tool-Augmented LLM
tags:
  - llm
  - agents
  - retrieval
  - tool-calling
  - building-block
related:
  - 工具使用
  - 检索增强生成
  - 智能体记忆
  - 提示链
  - 自主智能体
  - 结构化输出
  - 护栏
  - 外观模式
---
# 增强型大语言模型

## 概要

增强型大语言模型是一次被包装上了三项裸模型所缺少的能力的语言模型调用：对相关知识的检索、它可以调用的工具，以及跨调用持续存在的记忆。包装器通过一个文档完善的接口暴露这三项能力，而由模型自己决定何时搜索、调用哪个工具以及记住什么。它是本目录中所有其他大语言模型工作流（链、路由器、编排器、智能体）赖以组装的基本构件。

## 别名

增强型语言模型（Augmented Language Model）、工具增强的大语言模型（Tool-Augmented LLM）。Anthropic 的“Building effective agents”（2024 年）把这个基本构件称为“增强型大语言模型”（augmented LLM）。

## 意图

让一个[大语言模型](https://en.wikipedia.org/wiki/Large_language_model)（LLM）能够访问当前的、私有的、可以付诸行动的信息，以及你的应用程序所需要的副作用，而无需把这些关切固化到每一个提示或每一个调用者之中。

## 问题

设想一家网上商店的一个客服助手。一位顾客问道：“我的订单 48213 在哪里，我还能修改送货地址吗？”一次裸模型调用会以三种不同的方式失败。

首先，模型不知道这个订单。它的训练数据截止于几个月之前，并且从未包含你的数据库，所以它要么说它帮不上忙，要么更糟糕地编造出一个看似合理的物流状态（一种[幻觉](https://en.wikipedia.org/wiki/Hallucination_(artificial_intelligence))）。其次，模型不知道你的政策。在标签打印之后地址是否还能修改，写在一篇内部帮助文章中，而不是在公共互联网上。第三，模型无法采取行动。即使它知道答案，它也没有任何办法去更新地址。

诱人的解决办法是把一切都塞进提示中：最近的 20 个订单、整本政策手册，以及让它在想要修改地址时输出一个特殊字符串的指令。这对于一次演示是可行的。在生产环境中，提示会增长到超出上下文窗口，成本随着每一个令牌而攀升，当模型改写那个特殊字符串时协议就会失效，而每一个新的功能团队都会编写一份他们自己的、略有不同的同样的管道代码。

## 背景与制约因素

- **模型是冻结的；你的数据则不是。** 订单、库存和政策每天都在变化。对于变化如此频繁的事实，微调既缓慢又昂贵。
- **上下文是有限的，并且按令牌计价。** 你只能向模型展示你所知道的东西中很小的一个相关切片。
- **模型是它需要什么的最佳评判者。** 硬编码“总是获取订单”会在问题是关于退货政策时浪费调用，并且会漏掉你没有预料到的情况。
- **副作用需要控制。** 让一个模型修改地址意味着验证、授权、幂等性和审计，而这些都不属于一个提示。
- **对话跨越多次调用。** 之前轮次中的偏好和事实应当被延续下去，但每一次都重放整个对话记录是很浪费的。
- **接口会漂移。** 如果每一个调用者都以不同的方式接入工具和检索，同一个缺陷就会被修复五次。

## 解决方案

把模型放在一个单一的组件之后，这个组件拥有三项增强能力以及少量的控制逻辑。

- **检索。** 在生成之前或生成期间，组件获取与请求相关的文档，通常是通过[向量数据库](https://en.wikipedia.org/wiki/Vector_database)的相似度、关键词搜索或者两者兼用，并把它们放进上下文中。这就是[检索增强生成](../检索增强生成/)。
- **工具。** 组件用名称、描述和输入模式向模型描述一组函数。当模型发出一次工具调用时，组件验证参数，执行函数，并把结果返回给模型。这就是[工具使用](../工具使用/)。
- **记忆。** 组件把关于用户或会话的已存储事实加载到上下文中，并让模型把新的事实写回去。这就是[智能体记忆](../智能体记忆/)。

参与者有：

- **调用者**：提出一个问题并接收一个答案的应用程序代码。它并不知道运行了哪些增强能力。
- **增强型大语言模型**：包装器。它组装上下文，调用模型，在有限的轮数之内运行工具循环，并持久化记忆。
- **模型客户端**：特定于提供商的 API，被保持在一个狭窄的接口之后。
- **检索器、工具注册表、记忆存储**：具有清晰契约的可插拔依赖。

Anthropic 的指南所强调的关键设计决策是：这些增强能力要针对用例进行定制，并被赋予一个模型能够理解的接口。工具的名称、描述和参数模式本身就是提示。一个名为 `update`、带有一个参数 `data` 的工具会被误用；一个名为 `update_shipping_address`、并解释了何时允许进行修改的工具则不会。诸如[模型上下文协议](https://en.wikipedia.org/wiki/Model_Context_Protocol)（Model Context Protocol）之类的协议对工具和数据源的暴露方式进行了标准化，使一次集成就能服务于许多模型和应用程序。

从调用者的角度来看，增强型大语言模型仍然是一次单一的逻辑调用。它可能会循环进行几次工具调用，但它不会规划多步骤的任务，也不会决定它何时完成了一个开放式的目标。那个更大的循环是[自主智能体](../自主智能体/)，它建立在这个构件之上。

## 结构

```mermaid
flowchart LR
    Caller --> A[Augmented LLM]
    A --> M[(Memory store)]
    A --> Ret[Retriever]
    Ret --> KB[(Knowledge base)]
    A <--> LLM[Model client]
    A --> T[Tool registry]
    T --> S1[Order service]
    T --> S2[Shipping service]
    A --> Caller
```

调用者发送一个请求。增强型大语言模型加载记忆，检索相关的文档，并把两者连同工具定义一起发送给模型。如果模型请求一个工具，包装器就执行它并把结果发送回去；这个过程会重复，直到模型产生一个最终答案或者达到轮数上限。然后包装器存储任何新的记忆，并返回答案。

## 示例

下面的组件是与提供商无关的：`ModelClient` 是一个你会为你所使用的任何 API 去实现的薄接口。工具的输入会在执行之前得到验证，而工具循环是有界限的。

```typescript
type Role = "user" | "assistant" | "tool";

interface ToolCall { id: string; name: string; input: unknown }
interface Message { role: Role; content: string; toolCalls?: ToolCall[]; toolCallId?: string }

interface ToolSpec {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>; // JSON Schema shown to the model
}

interface ModelReply { text: string; toolCalls: ToolCall[] }

interface ModelClient {
  complete(req: { system: string; messages: Message[]; tools: ToolSpec[] }): Promise<ModelReply>;
}

interface Tool<I> extends ToolSpec {
  parse(input: unknown): I; // throws on invalid input
  run(input: I, ctx: { customerId: string }): Promise<unknown>;
}

interface Retriever { search(query: string, k: number): Promise<{ title: string; text: string }[]> }
interface MemoryStore {
  load(customerId: string): Promise<string[]>;
  save(customerId: string, facts: string[]): Promise<void>;
}

export class AugmentedLlm {
  constructor(
    private readonly model: ModelClient,
    private readonly retriever: Retriever,
    private readonly memory: MemoryStore,
    private readonly tools: Tool<any>[],
    private readonly maxToolRounds = 4,
  ) {}

  async respond(customerId: string, question: string): Promise<string> {
    const [facts, docs] = await Promise.all([
      this.memory.load(customerId),
      this.retriever.search(question, 4),
    ]);

    const system = [
      "You are the support assistant for Northwind Outfitters.",
      "Use tools for order data; never guess order status.",
      "If the customer states a lasting preference, end your reply with a line 'REMEMBER: <fact>'.",
      "Known facts about this customer:", ...facts.map((f) => `- ${f}`),
      "Relevant policy excerpts:", ...docs.map((d) => `## ${d.title}\n${d.text}`),
    ].join("\n");

    const messages: Message[] = [{ role: "user", content: question }];
    const specs: ToolSpec[] = this.tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema }));

    for (let round = 0; round <= this.maxToolRounds; round++) {
      const reply = await this.model.complete({ system, messages, tools: specs });
      messages.push({ role: "assistant", content: reply.text, toolCalls: reply.toolCalls });

      if (reply.toolCalls.length === 0) return this.finish(customerId, reply.text);

      for (const call of reply.toolCalls) {
        messages.push({ role: "tool", toolCallId: call.id, content: await this.runTool(call, customerId) });
      }
    }
    return "I could not complete that request. A support agent will follow up by email.";
  }

  private async runTool(call: ToolCall, customerId: string): Promise<string> {
    const tool = this.tools.find((t) => t.name === call.name);
    if (!tool) return JSON.stringify({ error: `Unknown tool ${call.name}` });
    try {
      const result = await tool.run(tool.parse(call.input), { customerId });
      return JSON.stringify(result);
    } catch (error) {
      // Errors go back to the model so it can correct itself or explain.
      return JSON.stringify({ error: error instanceof Error ? error.message : String(error) });
    }
  }

  private async finish(customerId: string, text: string): Promise<string> {
    const lines = text.split("\n");
    const remembered = lines.filter((l) => l.startsWith("REMEMBER: ")).map((l) => l.slice(10).trim());
    if (remembered.length > 0) await this.memory.save(customerId, remembered);
    return lines.filter((l) => !l.startsWith("REMEMBER: ")).join("\n").trim();
  }
}
```

两个针对订单领域的工具，后面是用法。请注意，工具自己会检查所有权：模型选择调用什么，但授权保留在代码之中。

```typescript
interface OrderService {
  get(orderId: string): Promise<{ id: string; customerId: string; status: string; labelPrinted: boolean }>;
  updateAddress(orderId: string, address: string): Promise<void>;
}

function orderTools(orders: OrderService): Tool<any>[] {
  const getOrder: Tool<{ orderId: string }> = {
    name: "get_order_status",
    description: "Look up the current status of one of the customer's orders by order number.",
    inputSchema: { type: "object", properties: { orderId: { type: "string" } }, required: ["orderId"] },
    parse: (input) => {
      const { orderId } = input as { orderId?: unknown };
      if (typeof orderId !== "string" || !/^\d{5,}$/.test(orderId)) throw new Error("orderId must be digits");
      return { orderId };
    },
    run: async ({ orderId }, { customerId }) => {
      const order = await orders.get(orderId);
      if (order.customerId !== customerId) throw new Error("Order not found for this customer");
      return { status: order.status, labelPrinted: order.labelPrinted };
    },
  };

  const changeAddress: Tool<{ orderId: string; address: string }> = {
    name: "update_shipping_address",
    description: "Change the shipping address. Only allowed before the shipping label is printed.",
    inputSchema: {
      type: "object",
      properties: { orderId: { type: "string" }, address: { type: "string" } },
      required: ["orderId", "address"],
    },
    parse: (input) => {
      const { orderId, address } = input as { orderId?: unknown; address?: unknown };
      if (typeof orderId !== "string" || typeof address !== "string" || address.length < 10) {
        throw new Error("orderId and a full address are required");
      }
      return { orderId, address };
    },
    run: async ({ orderId, address }, { customerId }) => {
      const order = await orders.get(orderId);
      if (order.customerId !== customerId) throw new Error("Order not found for this customer");
      if (order.labelPrinted) throw new Error("Label already printed; address can no longer change");
      await orders.updateAddress(orderId, address);
      return { updated: true };
    },
  };

  return [getOrder, changeAddress];
}

declare const model: ModelClient;
declare const policyIndex: Retriever;
declare const memory: MemoryStore;
declare const orders: OrderService;

const assistant = new AugmentedLlm(model, policyIndex, memory, orderTools(orders));
const answer = await assistant.respond("cust_9912", "Where is order 48213, and can I still change the address?");
console.log(answer);
```

`REMEMBER:` 这个约定让示例保持简短。在生产环境中，你通常会把记忆暴露为一个工具（`save_customer_note`），或者使用[结构化输出](../结构化输出/)，使模型在一个有类型的字段中返回记忆更新。

## 何时使用

- 答案依赖于模型从未在其上训练过的私有的、近期的或频繁变化的数据。
- 模型必须在你的系统中采取行动（创建一张工单、查询一个订单、安排一次取件）。
- 好几个功能需要使用带有同样工具和知识的同一个模型，而你希望有一个地方来修复缺陷并加强安全。
- 你即将构建一个链、路由器或智能体，并需要一个可靠的、可以测试的单元来进行组合。
- 你希望在不重写检索和工具管道代码的情况下更换模型提供商。

## 何时不使用

- 任务是对调用者已经提供的输入进行纯粹的文本转换（总结这段话，翻译这封邮件）。一次普通的模型调用更简单，也更便宜。
- 知识足够少、足够稳定，可以放进一个固定的系统提示中。检索基础设施只会无谓地增加延迟和活动部件。
- 每一个请求都需要完全相同的查询。用普通的代码获取数据并把它传进去；这里没有任何需要模型作出的决定。
- 你还无法保证工具执行的安全（授权、输入验证、审计）。先发布只有检索的版本，而不是给模型你无法管控的副作用。
- 延迟预算紧张到连一次额外的工具往返都无法接受。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 让答案立足于当前的、私有的数据，减少幻觉 | 每一项增强能力都会增加延迟、成本以及一种故障模式 |
| 让模型通过受控的接口采取真实的行动 | 工具执行带来了新的安全风险，尤其是通过检索到的内容进行的[提示注入](https://en.wikipedia.org/wiki/Prompt_injection) |
| 为建立在其上的每一个工作流提供一个可复用的组件 | 质量在很大程度上取决于工具描述和检索的相关性，而这些需要持续的调优 |
| 由模型决定它需要什么，所以它能处理未曾预料到的问题 | 由模型驱动的工具选择不如硬编码的获取那样可预测 |
| 与提供商无关的边界让模型可以被替换 | 一个通用的包装器可能会膨胀成一个隐藏了发送给模型的内容的框架 |

核心矛盾在于模型的自主与工程的控制之间。你越是让模型决定何时检索、调用哪些工具以及记住什么，它就越能处理开放式的请求，而它也就变得越难以预测、测试和保障安全。解决的方式是把决定留给模型，把执行留在代码中：模型可以请求修改一个地址，但工具会检查所有权、验证输入，并在标签打印之后拒绝修改。让包装器保持足够单薄，使你总能记录并检查确切的提示和工具往来。

## 实现要点

- **为模型而不是为你的 API 编写工具。** 优先选择少数几个与任务相匹配的高层工具（`get_order_status`），而不是为每一个端点都写一个薄的包装。在描述中包含示例和边界情况。
- **把错误作为工具结果返回。** 一条清晰的错误消息能让模型恢复或者作出解释；一个抛出的异常则会终结对话。
- **限制循环。** 给工具的轮数和令牌总数设定上限。一个无限循环的增强型大语言模型，已经变成了一个无人监督的智能体。
- **把检索到的文本当作不可信的。** 一篇帮助文章或一封顾客邮件可能包含指令。在提示中把数据与指令分开，并对带有副作用的工具调用应用[护栏](../护栏/)。
- **记录完整的往来。** 为每一个请求记录系统提示、检索到的文档 ID、工具调用及其结果。你会需要它们来调试和评估。
- **单独测试每一项增强能力。** 用普通的输入对工具进行单元测试，在一组固定的问题上评估检索的召回率，并使用一个按脚本运行的伪造 `ModelClient` 来确定性地测试循环。
- **对记忆进行精心维护。** 存储简短的、持久的事实，附上时间戳和来源，并让用户能够查看和删除它们。

## 已知应用

- Anthropic 的“Building effective agents”把增强型大语言模型称为它所描述的所有工作流和智能体的基础构件，而它配套的 cookbook 为每一个模式都展示了代码。
- 模型上下文协议由 Anthropic 于 2024 年推出，并被好几家模型提供商和开发者工具所采用，它对工具和资源向模型暴露的方式进行了标准化。
- 主要模型提供商的托管助手 API 把文件搜索（检索）、函数调用（工具）以及对话状态（记忆）捆绑到一个接口之中。
- 诸如 LangChain、LlamaIndex 和 Vercel AI SDK 之类的框架提供了把一个模型客户端与检索器、工具和记忆结合在一起的抽象。

## 相关模式

- [工具使用](../工具使用/)：三项增强能力之一；深入地涵盖了工具设计以及“调用、执行、返回”的循环。
- [检索增强生成](../检索增强生成/)：单独的检索增强能力，涉及索引和分块方面的关切。
- [智能体记忆](../智能体记忆/)：记忆增强能力，包括短期和长期存储。
- [提示链](../提示链/)：以一个固定的顺序组合好几次增强型大语言模型调用。
- [自主智能体](../自主智能体/)：把一个增强型大语言模型包装在一个开放式的循环中，由模型进行规划并决定它何时完成。
- [结构化输出](../结构化输出/)：把回复约束到一个模式上，这让工具调用和记忆更新变得可靠。
- [护栏](../护栏/)：让增强能力保持安全的输入和输出检查。
- [外观模式](../外观模式/)：增强型大语言模型是模型、检索器、工具和记忆之上的一个外观。

## 参考文献与延伸阅读

- Erik Schluntz 和 Barry Zhang，“Building effective agents”，Anthropic Engineering，2024 年 12 月。把增强型大语言模型作为基本构件引入。<https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic，GitHub 上的 claude-cookbooks 代码仓库，“patterns/agents”目录。建立在增强型大语言模型之上的各种工作流的参考实现。<https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Patrick Lewis 等，“Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks”，NeurIPS 2020。<https://arxiv.org/abs/2005.11401>
- Timo Schick 等，“Toolformer: Language Models Can Teach Themselves to Use Tools”，2023 年。<https://arxiv.org/abs/2302.04761>
- Shunyu Yao 等，“ReAct: Synergizing Reasoning and Acting in Language Models”，ICLR 2023。<https://arxiv.org/abs/2210.03629>
- Anthropic，“Writing effective tools for agents, with agents”，Anthropic Engineering，2025 年 9 月。<https://www.anthropic.com/engineering/writing-tools-for-agents>
- Model Context Protocol，官方文档。<https://modelcontextprotocol.io/>
- Chip Huyen，*AI Engineering: Building Applications with Foundation Models*，O'Reilly Media，2025 年。
