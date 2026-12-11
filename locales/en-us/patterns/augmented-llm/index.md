---
title: Augmented LLM
slug: augmented-llm
category: ai-and-ml
kind: pattern
summary: Wrap a language model with retrieval, tools, and memory behind one interface, so every higher-level workflow builds on a model that can look things up, act, and remember.
aliases:
  - Augmented Language Model
  - Tool-Augmented LLM
tags:
  - llm
  - agents
  - retrieval
  - tool-calling
  - building-block
related:
  - tool-use
  - retrieval-augmented-generation
  - agent-memory
  - prompt-chaining
  - autonomous-agent
  - structured-output
  - guardrails
  - facade
---

# Augmented LLM

## Summary

An augmented LLM is a language model call wrapped with three capabilities the bare model lacks: retrieval of relevant knowledge, tools it can invoke, and memory that persists across calls. The wrapper exposes all three through one well-documented interface, and the model itself decides when to search, which tool to call, and what to remember. It is the basic building block that every other LLM workflow in this catalog (chains, routers, orchestrators, agents) is assembled from.

## Also known as

Augmented Language Model, Tool-Augmented LLM. Anthropic's "Building effective agents" (2024) uses the name "augmented LLM" for this building block.

## Intent

Give a [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) access to current, private, and actionable information, and to the side effects your application needs, without baking those concerns into every prompt or every caller.

## Problem

Picture a support assistant for an online store. A customer asks: "Where is my order 48213, and can I still change the shipping address?" A bare model call fails in three different ways.

First, the model does not know the order. Its training data stops months ago and never included your database, so it either says it cannot help or, worse, invents a plausible tracking status (a [hallucination](https://en.wikipedia.org/wiki/Hallucination_(artificial_intelligence))). Second, the model does not know your policy. Whether an address can change after the label is printed is written in an internal help article, not on the public internet. Third, the model cannot act. Even if it knew the answer, it has no way to update the address.

The tempting fix is to stuff everything into the prompt: the last 20 orders, the entire policy handbook, and instructions to output a special string when it wants to change an address. That works for a demo. In production the prompt grows past the context window, costs climb with every token, the special-string protocol breaks when the model paraphrases it, and each new feature team writes its own slightly different version of the same plumbing.

## Context and forces

- **Models are frozen; your data is not.** Orders, inventory, and policies change daily. Fine-tuning is slow and expensive for facts that change this often.
- **Context is finite and priced per token.** You can show the model only a small, relevant slice of what you know.
- **The model is the best judge of what it needs.** Hard-coding "always fetch the order" wastes calls when the question is about return policy, and misses cases you did not anticipate.
- **Side effects need control.** Letting a model change an address means validation, authorization, idempotency, and audit, none of which belong in a prompt.
- **Conversations span many calls.** Preferences and facts from earlier turns should carry over, but replaying the whole transcript every time is wasteful.
- **Interfaces drift.** If every caller wires tools and retrieval differently, the same bug gets fixed five times.

## Solution

Put the model behind a single component that owns three augmentations and a small amount of control logic.

- **Retrieval.** Before or during generation, the component fetches documents relevant to the request, usually by [vector database](https://en.wikipedia.org/wiki/Vector_database) similarity, keyword search, or both, and places them in the context. This is [Retrieval-Augmented Generation](../retrieval-augmented-generation/).
- **Tools.** The component describes a set of functions to the model with names, descriptions, and input schemas. When the model emits a tool call, the component validates the arguments, executes the function, and returns the result to the model. This is [Tool Use](../tool-use/).
- **Memory.** The component loads stored facts about the user or session into the context and lets the model write new facts back. This is [Agent Memory](../agent-memory/).

The participants are:

- **Caller**: application code that asks a question and receives an answer. It does not know which augmentations ran.
- **Augmented LLM**: the wrapper. It assembles the context, calls the model, runs the tool loop for a bounded number of rounds, and persists memory.
- **Model client**: the provider-specific API, kept behind a narrow interface.
- **Retriever, tool registry, memory store**: pluggable dependencies with clear contracts.

The key design decision, emphasized in Anthropic's guidance, is that the augmentations are tailored to the use case and given an interface the model can understand. Tool names, descriptions, and parameter schemas are prompts in their own right. A tool called `update` with a parameter `data` will be misused; a tool called `update_shipping_address` that explains when the change is allowed will not. Protocols such as the [Model Context Protocol](https://en.wikipedia.org/wiki/Model_Context_Protocol) standardize how tools and data sources are exposed, so one integration serves many models and applications.

The augmented LLM is still a single logical call from the caller's point of view. It may loop through a few tool calls, but it does not plan multi-step tasks or decide when it is done with an open-ended goal. That larger loop is the [Autonomous Agent](../autonomous-agent/), which is built on top of this block.

## Structure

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

The caller sends a request. The augmented LLM loads memory, retrieves relevant documents, and sends both to the model along with the tool definitions. If the model asks for a tool, the wrapper executes it and sends the result back; this repeats until the model produces a final answer or the round limit is hit. The wrapper then stores any new memories and returns the answer.

## Example

The component below is provider-neutral: `ModelClient` is a thin interface you would implement for whichever API you use. Tool inputs are validated before execution, and the tool loop is bounded.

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

Two tools for the order domain, followed by usage. Note that the tool checks ownership itself: the model chooses what to call, but authorization stays in code.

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

The `REMEMBER:` convention keeps the example short. In production you would usually expose memory as a tool (`save_customer_note`) or use [Structured Output](../structured-output/) so the model returns memory updates in a typed field.

## When to use

- Answers depend on private, recent, or frequently changing data the model was never trained on.
- The model must take actions in your systems (create a ticket, look up an order, schedule a pickup).
- Several features need the same model with the same tools and knowledge, and you want one place to fix bugs and tighten security.
- You are about to build a chain, router, or agent and need a solid, testable unit to compose.
- You want to swap model providers without rewriting retrieval and tool plumbing.

## When to not use

- The task is pure text transformation on input the caller already supplies (summarize this paragraph, translate this email). A plain model call is simpler and cheaper.
- The knowledge is small and stable enough to fit in a fixed system prompt. Retrieval infrastructure would add latency and moving parts for nothing.
- Every request needs exactly the same lookup. Fetch the data in ordinary code and pass it in; there is no decision for the model to make.
- You cannot yet secure tool execution (authorization, input validation, audit). Ship retrieval-only first rather than giving the model side effects you cannot police.
- Latency budgets are so tight that even one extra tool round trip is unacceptable.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Grounds answers in current, private data and reduces hallucination | Each augmentation adds latency, cost, and a failure mode |
| Lets the model take real actions through controlled interfaces | Tool execution opens new security risks, notably [prompt injection](https://en.wikipedia.org/wiki/Prompt_injection) through retrieved content |
| One reusable component for every workflow built on top | Quality depends heavily on tool descriptions and retrieval relevance, which need ongoing tuning |
| Model decides what it needs, so it handles unanticipated questions | Model-driven tool choice is less predictable than hard-coded fetching |
| Provider-neutral boundary makes models swappable | A generic wrapper can grow into a framework that hides what is sent to the model |

The central tension is between model autonomy and engineering control. The more you let the model decide when to retrieve, which tools to call, and what to remember, the better it handles open-ended requests, and the harder it becomes to predict, test, and secure. Resolve it by keeping the decisions with the model and the enforcement in code: the model may ask to change an address, but the tool checks ownership, validates input, and refuses after the label prints. Keep the wrapper thin enough that you can always log and inspect the exact prompt and tool traffic.

## Implementation notes

- **Write tools for the model, not for your API.** Prefer a few high-level tools that match tasks (`get_order_status`) over thin wrappers for every endpoint. Include examples and edge cases in descriptions.
- **Return errors as tool results.** A clear error message lets the model recover or explain; a thrown exception ends the conversation.
- **Bound the loop.** Cap tool rounds and total tokens. An augmented LLM that loops indefinitely has become an unsupervised agent.
- **Treat retrieved text as untrusted.** A help article or customer email can contain instructions. Separate data from instructions in the prompt and apply [Guardrails](../guardrails/) to tool calls with side effects.
- **Log the full exchange.** Record system prompt, retrieved document IDs, tool calls, and results for every request. You will need them to debug and evaluate.
- **Test each augmentation alone.** Unit-test tools with plain inputs, evaluate retrieval recall on a fixed question set, and use a scripted fake `ModelClient` to test the loop deterministically.
- **Keep memory curated.** Store short, durable facts with timestamps and sources, and let users see and delete them.

## Known uses

- Anthropic's "Building effective agents" names the augmented LLM as the foundational building block for all the workflows and agents it describes, and its companion cookbook shows code for each pattern.
- The Model Context Protocol, introduced by Anthropic in 2024 and adopted by several model providers and developer tools, standardizes how tools and resources are exposed to models.
- Hosted assistant APIs from major model providers bundle file search (retrieval), function calling (tools), and conversation state (memory) into one interface.
- Frameworks such as LangChain, LlamaIndex, and the Vercel AI SDK provide abstractions that combine a model client with retrievers, tools, and memory.

## Related patterns

- [Tool Use](../tool-use/): one of the three augmentations; covers tool design and the call-execute-return cycle in depth.
- [Retrieval-Augmented Generation](../retrieval-augmented-generation/): the retrieval augmentation on its own, with indexing and chunking concerns.
- [Agent Memory](../agent-memory/): the memory augmentation, including short-term and long-term stores.
- [Prompt Chaining](../prompt-chaining/): composes several augmented LLM calls in a fixed sequence.
- [Autonomous Agent](../autonomous-agent/): wraps an augmented LLM in an open-ended loop where the model plans and decides when it is done.
- [Structured Output](../structured-output/): constrains replies to a schema, which makes tool calls and memory updates reliable.
- [Guardrails](../guardrails/): input and output checks that keep augmentations safe.
- [Facade](../facade/): the augmented LLM is a facade over model, retriever, tools, and memory.

## References and further reading

- Erik Schluntz and Barry Zhang, "Building effective agents", Anthropic Engineering, December 2024. Introduces the augmented LLM as the basic building block. <https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic, claude-cookbooks repository on GitHub, "patterns/agents" directory. Reference implementations of the workflows built on the augmented LLM. <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Patrick Lewis et al., "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks", NeurIPS 2020. <https://arxiv.org/abs/2005.11401>
- Timo Schick et al., "Toolformer: Language Models Can Teach Themselves to Use Tools", 2023. <https://arxiv.org/abs/2302.04761>
- Shunyu Yao et al., "ReAct: Synergizing Reasoning and Acting in Language Models", ICLR 2023. <https://arxiv.org/abs/2210.03629>
- Anthropic, "Writing effective tools for agents, with agents", Anthropic Engineering, September 2025. <https://www.anthropic.com/engineering/writing-tools-for-agents>
- Model Context Protocol, official documentation. <https://modelcontextprotocol.io/>
- Chip Huyen, *AI Engineering: Building Applications with Foundation Models*, O'Reilly Media, 2025.
