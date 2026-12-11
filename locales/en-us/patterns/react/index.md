---
title: ReAct
slug: react
category: ai-and-ml
kind: pattern
summary: Prompt a language model to alternate between writing a short reasoning step and taking one action, feeding each action's observation back in before it reasons again.
aliases:
  - Reason and Act
  - Thought-Action-Observation Loop
tags:
  - llm
  - agents
  - prompting
  - reasoning
related:
  - autonomous-agent
  - tool-use
  - chain-of-thought-prompting
  - reflection-agent
  - agentic-retrieval
  - structured-output
---

# ReAct

## Summary

ReAct (short for "Reasoning and Acting") is a prompting pattern in which a language model produces an interleaved trace: a *Thought* that reasons about the situation, an *Action* that calls a tool, and an *Observation* that your code fills in with the tool's real result. The cycle repeats until the model writes a final answer. Reasoning tells the model which action to take next; observations keep the reasoning anchored to facts instead of to the model's memory.

## Also known as

Reason and Act, Thought-Action-Observation loop. Frameworks often call an agent built this way a "ReAct agent".

## Intent

Make a model's multi-step tool use both more accurate and more inspectable by requiring it to state why it is taking each action, and by grounding every subsequent step in an observation it did not write.

## Problem

A customer writes to an online store's support assistant: "Order 1182 still says shipped. Will it arrive before my trip on Friday?" Answering takes three lookups whose inputs depend on each other: the order record gives the shipment id, the shipment id gives the carrier's latest scan and promised date, and the promised date has to be compared against the carrier's holiday calendar.

Two naive approaches fail in instructive ways. With [Chain-of-Thought Prompting](../chain-of-thought-prompting/) alone, the model reasons fluently and confidently, and invents a tracking status, because it has no way to look anything up. With bare tool calls and no reasoning, the model fires off `track_shipment` with the order number instead of the shipment id, gets an error, and tries the same call again, because nothing in its output connects one step to the next. When it does get the right answer, you cannot tell from the logs whether it got there by sound steps or by luck.

## Context and forces

- **Facts live outside the model.** Order status, inventory, and prices change by the minute; the model's training data is months old.
- **Later steps depend on earlier results.** You cannot plan all the calls up front.
- **Reasoning helps planning.** Models choose better actions when they first write down what they know and what they still need.
- **Reasoning alone drifts.** A long chain of unverified reasoning accumulates errors and fabrications.
- **Operators need to debug behavior.** A trace of tool calls without the "why" is hard to diagnose.
- **Tokens cost money.** Every written thought is paid for, and long traces fill the context window.

## Solution

Put the model in a loop with a fixed textual protocol. The system prompt describes the tools and the format, and usually includes one or two worked examples ([Few-Shot Prompting](../few-shot-prompting/)):

```text
Thought: what I know, what I need next, and why
Action: tool_name[input]
Observation: (filled in by the runtime)
... repeat ...
Thought: I have enough to answer
Final Answer: the answer for the user
```

Your runtime calls the model with a *stop sequence* on `Observation:` so the model cannot invent the tool's output. It parses the `Action` line, runs the tool, appends the real `Observation`, and calls the model again. When the model emits `Final Answer`, the loop ends.

The participants are:

- **Model**: writes thoughts, chooses actions, and writes the final answer.
- **Prompt and protocol**: tool descriptions, the trace format, and examples.
- **Parser**: turns the model's text into a tool name and input, and rejects malformed lines.
- **Tools**: the functions that produce observations.
- **Runtime**: runs the loop, enforces the step limit, and records the trace.

Yao and colleagues introduced ReAct in 2022 and showed that interleaving the two kinds of output beat reasoning-only and acting-only baselines on question-answering and fact-verification tasks that required looking things up, and on interactive text-game and web-shopping environments. The key observation was that the two halves fix each other's weaknesses: actions supply facts to the reasoning, and reasoning supplies direction to the actions.

Today most model APIs have native tool calling (see [Tool Use](../tool-use/)), so you rarely need to parse `Action:` lines by hand. The ReAct idea survives intact: you ask the model to explain its next step before or alongside each tool call, or you use a model that produces visible reasoning between tool calls, and you feed real results back after each one. The text protocol below is still useful when a model lacks tool calling, and it makes the mechanics easy to see.

## Structure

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

Each round trip adds one Thought, one Action, and one Observation to the trace. The model only ever writes thoughts and actions; the runtime only ever writes observations. That separation is what keeps the reasoning honest.

## Example

A text-protocol ReAct loop for the support case. The `complete` function stands in for any text-completion API that accepts stop sequences.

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

The tools wrap real services and return short, readable strings, because observations are read by a model, not by a JSON parser:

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

A typical trace reads: a Thought that it needs the shipment id first, `get_order[1182]`, an Observation with `shipment_id=SHP-77310`, a Thought that it can now track it, `track_shipment[SHP-77310]`, an Observation with a promised date of 2026-12-17, a Thought to confirm the 17th is a service day, one more call, and a Final Answer. When something goes wrong, the Thought lines tell you exactly where the model's understanding diverged from reality.

## When to use

- Answering a question takes several dependent lookups, such as multi-hop questions over a knowledge base or a chain of API calls.
- You want an inspectable record of why each tool call was made, for debugging, evaluation, or audit.
- The model tends to misuse tools when calling them without explanation, for example passing the wrong identifier.
- You are working with a model or API that has no native tool calling and you need a simple, portable protocol.
- You are building an [Autonomous Agent](../autonomous-agent/) and want a well-studied default for its inner loop.

## When to not use

- A single tool call or a single retrieval answers the question. The extra thoughts only add latency and tokens.
- The sequence of calls is fixed. Write the sequence in code ([Prompt Chaining](../prompt-chaining/)) and use the model only where judgment is needed.
- No external facts are needed and the task is pure reasoning. [Chain-of-Thought Prompting](../chain-of-thought-prompting/) is enough.
- You need a strict, machine-validated output at every step. Native tool calling with schemas ([Structured Output](../structured-output/)) is more robust than parsing free text.
- Latency is critical, as in autocomplete or voice turn-taking, and every extra model round trip hurts.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Grounds reasoning in real observations, reducing fabricated facts | More model calls and more tokens than a direct answer |
| Thoughts make each action explainable and debuggable | Written thoughts are a plausible story, not a guaranteed account of how the model decided |
| Recovers from tool errors by reasoning about them | Text parsing is brittle; malformed actions need handling |
| Simple, portable, and model-agnostic | The trace grows each step and can crowd the context window |
| Well studied, with published baselines | The model can loop, repeating the same action with the same input |

The central tension is between thinking and doing. More reasoning per step tends to produce better-chosen actions and more readable traces, but costs tokens and latency; less reasoning is cheaper but makes the model act on impulse. Keep thoughts short and purposeful (what is known, what is needed, which tool), and let the observations do the heavy lifting. If you find the model reasoning at length without acting, the tools are probably too weak or poorly described.

## Implementation notes

- **Always stop on `Observation:`.** Without the stop sequence, models happily write their own observations, which defeats the entire pattern.
- **Make observations short and readable.** Truncate long results and summarize lists. A 40 KB JSON blob as an observation wastes context and confuses the model.
- **Turn errors into observations with hints.** "Error: track_shipment expects a shipment id like SHP-12345, not an order number" teaches the model in one step.
- **Detect loops.** If the same action and input repeat, inject an observation that says so, or stop.
- **Prefer native tool calling in new code.** Keep the ReAct discipline (reason, act, observe) but let the API handle the syntax. Ask the model to state its reasoning in a text block before tool calls.
- **Do not treat thoughts as ground truth.** Research on chain-of-thought faithfulness shows written reasoning can differ from what actually drives the output. Use thoughts for debugging and for steering, and judge the agent on outcomes.
- **Evaluate traces as well as answers.** Count steps, invalid actions, and repeated calls per task. A rising step count after a prompt change is an early warning.

## Known uses

- The original paper evaluated ReAct on HotpotQA and FEVER (with a Wikipedia search tool), ALFWorld, and WebShop.
- LangChain and LangGraph provide ReAct-style agent constructors, and LlamaIndex ships a `ReActAgent`.
- Most coding and research agents follow the same reason, act, observe cycle using native tool calls rather than parsed text.

## Related patterns

- [Autonomous Agent](../autonomous-agent/): the broader pattern of a model-driven loop; ReAct is the most common way to structure each turn.
- [Tool Use](../tool-use/): the action half of ReAct; native tool calling replaces the text protocol.
- [Chain-of-Thought Prompting](../chain-of-thought-prompting/): the reasoning half on its own, without actions or observations.
- [Reflection](../reflection-agent/): adds a critique after a full attempt, where ReAct reasons before each step.
- [Agentic Retrieval](../agentic-retrieval/): ReAct applied to search, where the actions are queries.
- [Structured Output](../structured-output/): a sturdier alternative to parsing free-text action lines.

## References and further reading

- Shunyu Yao, Jeffrey Zhao, Dian Yu, Nan Du, Izhak Shafran, Karthik Narasimhan, and Yuan Cao, "ReAct: Synergizing Reasoning and Acting in Language Models", ICLR 2023. <https://arxiv.org/abs/2210.03629>
- Jason Wei and colleagues, "Chain-of-Thought Prompting Elicits Reasoning in Large Language Models", NeurIPS 2022. <https://arxiv.org/abs/2201.11903>
- Ofir Press and colleagues, "Measuring and Narrowing the Compositionality Gap in Language Models", Findings of EMNLP 2023. Introduces the related Self-Ask prompt. <https://arxiv.org/abs/2210.03350>
- Erik Schluntz and Barry Zhang, "Building effective agents", Anthropic, 2024. <https://www.anthropic.com/research/building-effective-agents>
- Noah Shinn and colleagues, "Reflexion: Language Agents with Verbal Reinforcement Learning", NeurIPS 2023. Builds on ReAct with a reflection step. <https://arxiv.org/abs/2303.11366>
- Lilian Weng, "LLM Powered Autonomous Agents", 2023. <https://lilianweng.github.io/posts/2023-06-23-agent/>
- Wikipedia, "Prompt engineering". <https://en.wikipedia.org/wiki/Prompt_engineering>
