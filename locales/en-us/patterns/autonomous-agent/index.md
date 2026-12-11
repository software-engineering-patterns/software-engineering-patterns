---
title: Autonomous Agent
slug: autonomous-agent
category: ai-and-ml
kind: pattern
summary: Let a language model decide its own next step in a loop, calling tools and reading their results, until it judges the goal met or a budget runs out.
aliases:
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
  - tool-use
  - augmented-llm
  - orchestrator-workers
  - prompt-chaining
  - human-in-the-loop
  - guardrails
  - agent-memory
---

# Autonomous Agent

## Summary

An autonomous agent is a [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) running in a loop: it looks at a goal and everything that has happened so far, picks an action (usually a tool call), sees the result, and repeats until it decides the work is done. Your code supplies the tools, the budget, and the stopping rules; the model supplies the control flow. Use it when you cannot write the sequence of steps down in advance, and only then.

## Also known as

AI agent, LLM agent, agent loop. Anthropic's "Building effective agents" draws the line this page relies on: in a *workflow*, your code decides the path through LLM calls; in an *agent*, the model decides.

## Intent

Hand open-ended, multi-step tasks to a model that can choose its own path, while your code keeps hard limits on what it may touch, how long it may run, and when a human must step in.

## Problem

Suppose you run a warehouse management system and the overnight stock count disagrees with the ledger for a handful of SKUs (stock keeping units). An operations analyst investigates each one by hand. For SKU `WID-4410` the cause was a return that was received but never restocked. For `BOLT-220` it was a unit-of-measure mix-up between boxes and pieces on a purchase order. For `CAB-9` it was a transfer between two warehouses that shipped but never arrived. Each investigation used a different set of queries in a different order, and the analyst only knew what to look at next after seeing the previous answer.

You could try to encode this as a fixed pipeline: query receipts, then transfers, then adjustments, then summarize. It handles the cases you anticipated and fails on the rest, and every new failure mode means another branch. You could also give a model all the data at once, but the relevant records are spread across six systems and millions of rows. Neither approach captures what the analyst actually does: form a hypothesis, look something up, revise, look something else up, and stop when the story adds up.

## Context and forces

- **The path is unknown in advance.** The number and order of steps depend on what each step reveals.
- **Models are good at choosing the next step and bad at being reliable.** A model can pick a sensible query from a messy situation, but it also misreads results, repeats itself, and occasionally invents facts ([hallucination](https://en.wikipedia.org/wiki/Hallucination_(artificial_intelligence))).
- **Errors compound.** A 95 percent chance of a correct step becomes roughly a 60 percent chance of ten correct steps in a row.
- **Every step costs money and time.** Long loops burn tokens and wall-clock time, and an unbounded loop can burn them forever.
- **Actions can have side effects.** Reading a ledger is harmless; posting an adjustment is not.
- **You need to explain what happened.** Auditors and on-call engineers will ask why the agent did what it did.

## Solution

Give the model a goal, a set of tools, and a transcript, then run a loop that your code owns:

1. Send the system prompt, the tool definitions, and the transcript to the model.
2. If the model asks for tool calls, check each one against policy, execute the allowed ones, append the results to the transcript, and go around again.
3. If the model answers without a tool call, treat that as its claim that the task is complete, validate the answer, and stop.
4. Stop anyway when a budget (steps, tokens, time, or money) runs out, and report that the task is unfinished.

The participants are:

- **Model**: chooses the next action from the goal and transcript. It never touches the outside world directly.
- **Tools**: typed functions the model may request, each with a name, description, and input schema (see [Tool Use](../tool-use/)).
- **Agent runtime (harness)**: the loop. It calls the model, dispatches tools, enforces budgets, records the transcript, and decides when to stop.
- **Policy**: rules that allow, deny, or escalate each requested action. Side-effecting actions often require [Human-in-the-Loop](../human-in-the-loop/) approval.
- **Environment**: the real systems behind the tools, whose responses are the agent's only ground truth.
- **Memory**: the transcript, plus anything persisted between runs (see [Agent Memory](../agent-memory/)).

This is the classic [intelligent agent](https://en.wikipedia.org/wiki/Intelligent_agent) loop of perceive, decide, act, with an LLM as the decision function. The difference from older agent architectures is that the policy is a general-purpose model steered by natural language rather than a hand-built planner.

## Structure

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

The runtime sends the transcript to the model. The model either asks for actions or declares itself done. Requested actions pass a policy gate: some run immediately, some wait for a person, and some are refused, with the refusal written back into the transcript so the model can adapt. Every iteration checks the budget before calling the model again. The only exits are a final answer or an exhausted budget, so the loop always terminates.

## Example

The example investigates an inventory discrepancy. Read-only tools run freely; the one write tool requires approval. The model client is a small vendor-neutral interface; any provider SDK with tool calling fits behind it.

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

Wiring it up for the warehouse case:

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

Three choices carry most of the safety. Tool errors become observations, so the model can recover instead of crashing the run. The write tool is gated by a person, so a wrong conclusion costs a declined request rather than a corrupted ledger. And every exit path is explicit: a budget overrun returns the transcript for a human to pick up.

## When to use

- The task is open-ended and the number or order of steps depends on intermediate results, as in debugging, investigation, research, or multi-file code changes.
- A person currently does the task by repeatedly looking something up and deciding what to look at next.
- You can give the agent an environment that reports ground truth after each action: test results, query results, compiler errors.
- Mistakes are cheap to detect and reverse, or risky actions can be gated behind approval.
- The value of a completed task justifies a cost and latency that are several times higher than a single model call.

## When to not use

- The steps are known in advance. Use [Prompt Chaining](../prompt-chaining/) or ordinary code with LLM calls at fixed points; it is cheaper, faster, and easier to test.
- The task decomposes into known subtasks that can run in parallel. [Orchestrator-Workers](../orchestrator-workers/) or [Sectioning and Voting](../sectioning-and-voting/) gives you the parallelism with less unpredictability.
- One well-prompted call with retrieved context solves it. Start with an [Augmented LLM](../augmented-llm/).
- Actions are irreversible and high-stakes, and you cannot put a human gate in front of them.
- You need strict latency bounds or a predictable per-request cost.
- You have no way to evaluate success. An agent you cannot measure is an agent you cannot improve.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Handles tasks whose path cannot be written down in advance | Behavior is nondeterministic and harder to test than code |
| One general loop replaces many special-case pipelines | Cost and latency vary widely and grow with task difficulty |
| Recovers from errors by reading them and trying something else | Errors compound over long runs; the agent can wander or loop |
| Improves as models improve, often with no code change | Larger attack surface: [prompt injection](https://en.wikipedia.org/wiki/Prompt_injection) through tool results can steer actions |
| The transcript is a natural audit trail of reasoning and actions | Long transcripts strain the context window and need management |

The central tension is autonomy against control. Every decision you hand to the model removes code you would otherwise have to write, and also removes a place where you could guarantee behavior. Resolve it by granting autonomy where the environment gives fast, trustworthy feedback and mistakes are reversible, and by keeping control (fixed steps, approval gates, narrow tools) everywhere else. Most production systems that work well are mostly workflow with an agent loop in the one place that genuinely needs it.

## Implementation notes

- **Budget everything.** Steps, tokens, wall-clock time, and money. A runaway agent is the AI version of an infinite loop, and it bills you per iteration.
- **Design tools for the model, not for your API.** Fewer, higher-level tools with clear descriptions and helpful error messages beat a thin wrapper over every endpoint. See [Tool Use](../tool-use/).
- **Return errors as observations.** A model that sees "SKU not found; did you mean WID-4401?" can recover. An exception that aborts the run cannot.
- **Gate side effects.** Classify every tool as read-only or side-effecting. Apply the [Principle of Least Privilege](../principle-of-least-privilege/) to credentials, run code in a [Sandbox](../sandbox/), and route irreversible actions through [Human-in-the-Loop](../human-in-the-loop/) approval.
- **Treat tool output as untrusted input.** A web page or email the agent reads may contain instructions. Keep [Guardrails](../guardrails/) outside the model, where text cannot talk them out of their job.
- **Manage the context window.** Summarize or drop old tool results on long runs (see [Context Window Management](../context-window-management/)).
- **Log the whole transcript.** Store every prompt, tool call, and result with a run id. [Distributed Tracing](../distributed-tracing/) conventions work well; you will need them for evaluation and for incident review.
- **Evaluate on real tasks.** Build a set of representative tasks with known outcomes and track success rate, steps, and cost per task across model and prompt changes. [LLM-as-a-Judge](../llm-as-a-judge/) helps when outcomes are not machine-checkable.
- **Make the stop condition checkable.** "Done when the tests pass" is far better than "done when you think it is done". Combine with [Reflection](../reflection-agent/) or an [Evaluator-Optimizer](../evaluator-optimizer/) step when a second look catches real errors.

## Known uses

- Coding agents such as Claude Code, GitHub Copilot's agent mode, and the research system SWE-agent run this loop over file, shell, and test tools.
- OpenAI's and Google's "deep research" products run long search-and-read loops to produce cited reports.
- Agent frameworks, including LangGraph, LlamaIndex, the OpenAI Agents SDK, and the Claude Agent SDK, ship this loop as their core abstraction.
- Early open-source experiments such as AutoGPT and BabyAGI popularized fully autonomous loops in 2023 and also demonstrated how easily unbudgeted agents wander.

## Related patterns

- [ReAct](../react/): a specific prompting format for the agent loop that interleaves written reasoning with actions.
- [Tool Use](../tool-use/): the mechanism by which the agent acts; an agent is tool use in a loop with the model choosing when to stop.
- [Augmented LLM](../augmented-llm/): the building block, a model with tools, retrieval, and memory, called once.
- [Orchestrator-Workers](../orchestrator-workers/): a workflow where a model plans subtasks and delegates them; often the workers are themselves agents.
- [Prompt Chaining](../prompt-chaining/): the fixed-path alternative to prefer when you know the steps.
- [Human-in-the-Loop](../human-in-the-loop/): the approval gate for risky actions.
- [Guardrails](../guardrails/): input, output, and action checks that sit outside the model.
- [Agent Memory](../agent-memory/): what the agent keeps beyond one context window or one run.

## References and further reading

- Erik Schluntz and Barry Zhang, "Building effective agents", Anthropic, 2024. The workflow versus agent distinction used here. <https://www.anthropic.com/research/building-effective-agents>
- Shunyu Yao, Jeffrey Zhao, Dian Yu, Nan Du, Izhak Shafran, Karthik Narasimhan, and Yuan Cao, "ReAct: Synergizing Reasoning and Acting in Language Models", ICLR 2023. <https://arxiv.org/abs/2210.03629>
- Stuart Russell and Peter Norvig, *Artificial Intelligence: A Modern Approach*, 4th edition, Pearson, 2020. Chapter 2, "Intelligent Agents", defines the perceive-act loop.
- Lilian Weng, "LLM Powered Autonomous Agents", 2023. A widely cited survey of planning, memory, and tool use. <https://lilianweng.github.io/posts/2023-06-23-agent/>
- Lei Wang and colleagues, "A Survey on Large Language Model based Autonomous Agents", *Frontiers of Computer Science*, 2024. <https://arxiv.org/abs/2308.11432>
- John Yang, Carlos E. Jimenez, and colleagues, "SWE-agent: Agent-Computer Interfaces Enable Automated Software Engineering", NeurIPS 2024. Shows how much tool design matters. <https://arxiv.org/abs/2405.15793>
- Anthropic, "Effective context engineering for AI agents", 2025. <https://www.anthropic.com/research/effective-context-engineering-for-ai-agents>
- OWASP, "Top 10 for Large Language Model Applications". Covers prompt injection and excessive agency. <https://genai.owasp.org/llm-top-10/>
- Wikipedia, "Intelligent agent". <https://en.wikipedia.org/wiki/Intelligent_agent>
