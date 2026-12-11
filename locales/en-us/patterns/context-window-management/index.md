---
title: Context Window Management
slug: context-window-management
category: ai-and-ml
kind: pattern
summary: Treat the model's context window as a scarce budget and assemble each prompt deliberately, keeping what the next step needs and compacting, trimming, or deferring everything else.
aliases:
  - Context Engineering
  - Context Budgeting
  - Prompt Compaction
tags:
  - llm
  - agents
  - prompting
  - cost-optimization
related:
  - agent-memory
  - retrieval-augmented-generation
  - prompt-chaining
  - orchestrator-workers
  - tool-use
  - autonomous-agent
  - semantic-caching
---

# Context Window Management

## Summary

Every call to a large language model sees only what fits in its context window, and both cost and answer quality get worse as that window fills. Context Window Management makes prompt assembly an explicit step with a token budget: fixed instructions first, then the most relevant material in priority order, with older conversation compacted into summaries, bulky tool output trimmed or cleared, and large documents referenced rather than pasted. The model gets a small, high-signal context instead of everything you happen to have.

## Also known as

Context Engineering (the term Anthropic and others use for the broader discipline), Context Budgeting, Prompt Compaction.

## Intent

Decide, for each model call, which tokens earn their place in the context window, so that the call stays within limits, costs what you expect, and gives the model the information it needs without burying it.

## Problem

You run a support assistant for a software-as-a-service (SaaS) billing product. A conversation starts simply, but customers who are having a bad day write a lot. Forty turns in, the prompt contains the system instructions, the full transcript, three knowledge base articles retrieved on turn 2 that are no longer relevant, two invoice lookups returned as 8,000-token JSON blobs, and the account's entire audit log, pasted in by a tool on turn 31.

Three things go wrong at once. First, the request eventually exceeds the model's context limit and the API rejects it, so the conversation dies mid-incident. Second, well before that, each turn costs more than the last, because you pay for every input token on every call. Third, quality drops: the model starts ignoring an instruction from the system prompt, misremembers which invoice the customer disputed, and quotes a refund policy from an article that was retrieved for a different question. Liu and colleagues measured this effect in "Lost in the Middle": models use information at the start and end of a long context much more reliably than information in the middle.

Simply truncating the oldest messages is not a fix. The customer's account number and the disputed invoice id were mentioned in turn 1.

## Context and forces

- **Hard limits.** Every model has a maximum context length, and output tokens (and, for reasoning models, thinking tokens) share it.
- **Linear cost, worse-than-linear value.** You pay for every input token on every call, but each extra token adds less and can distract.
- **Attention is uneven.** Position matters; key facts in the middle of a long prompt get used less reliably.
- **Information has a shelf life.** A tool result that mattered three steps ago may be noise now; an identifier from the first message may matter forever.
- **Compaction loses detail.** A summary is smaller than the transcript because it leaves things out, and the model writing it decides what to leave out.
- **Stable prefixes are cheap.** Provider prompt caching rewards prompts whose beginning stays the same, which argues against rewriting the top of the prompt every turn.

## Solution

Build the prompt from typed sections, each with a priority and a policy for what to do when space runs short. Count tokens before you send, and when the total exceeds the budget, shrink the lowest-priority sections first.

The common techniques, roughly from cheapest to most involved:

- **Budget and order.** Reserve room for the output, then allocate the rest across sections. Put durable instructions first, the current task last, and reference material in between.
- **Sliding window.** Keep the last N turns verbatim.
- **Compaction.** When history grows past a threshold, replace older turns with a model-written summary that preserves identifiers, decisions, and open questions.
- **Tool result clearing.** Once a tool result has been acted on, replace its body with a short stub ("invoice INV-2291 fetched; status disputed").
- **Just-in-time retrieval.** Keep lightweight references (file paths, document ids, URLs) in context and let the agent fetch content through tools when it needs it, instead of pasting everything up front.
- **Offloading.** Move durable facts out of the transcript into [Agent Memory](../agent-memory/) and bring them back only when relevant.
- **Context isolation.** Give subtasks to sub-agents with fresh, focused contexts, and pass back only their condensed results, as in [Orchestrator-Workers](../orchestrator-workers/).

The participants are:

- **Context builder**: assembles sections in order and enforces the budget.
- **Token counter**: measures tokens using the model's own tokenizer or a token counting API, not character estimates.
- **Sections**: system instructions, memory, retrieved documents, conversation history, tool results, and the current request, each with a priority and a shrink policy.
- **Compactor**: summarizes older history into a compact note.
- **Model client**: sends the assembled prompt.

## Structure

```mermaid
flowchart TD
    A[New user turn] --> B[Collect sections: system, memory, docs, history, tool results, request]
    B --> C[Count tokens per section]
    C --> D{Total + output reserve <= budget?}
    D -- yes --> G[Send to model]
    D -- no --> E[Shrink lowest-priority section: clear tool output, drop docs, compact history]
    E --> C
    G --> H[Append response to history]
    H --> I{History over compaction threshold?}
    I -- yes --> J[Summarize older turns, keep recent turns verbatim]
    I -- no --> K[Done]
    J --> K
```

The builder starts from the full set of candidate content and counts it. While it is over budget, it applies the shrink policy of the lowest-priority section that can still shrink. Sections marked required (system instructions and the current request) never shrink; if they alone exceed the budget, that is a bug to surface, not a prompt to send. After the response, a separate check decides whether to compact history for the next turn.

## Example

The builder below enforces a budget with prioritized sections. Each section knows how to shrink itself one step at a time, which keeps the loop simple and the policy local to the content.

```typescript
export interface TokenCounter {
  count(text: string): Promise<number>;
}

export interface ContextSection {
  name: string;
  priority: number; // higher survives longer
  required: boolean;
  render(): string;
  shrink(): boolean; // returns false when it cannot shrink further
}

export class ContextBudgetError extends Error {}

export class ContextBuilder {
  constructor(
    private readonly counter: TokenCounter,
    private readonly maxContextTokens: number,
    private readonly outputReserve: number,
  ) {}

  async build(sections: ContextSection[]): Promise<{ prompt: string; tokens: number }> {
    const budget = this.maxContextTokens - this.outputReserve;
    const byPriority = [...sections].sort((a, b) => a.priority - b.priority);

    for (;;) {
      const prompt = sections.map((s) => s.render()).filter(Boolean).join("\n\n");
      const tokens = await this.counter.count(prompt);
      if (tokens <= budget) return { prompt, tokens };

      const victim = byPriority.find((s) => !s.required && s.shrink());
      if (!victim) {
        throw new ContextBudgetError(`Required sections need ${tokens} tokens; budget is ${budget}`);
      }
    }
  }
}
```

Concrete sections implement the shrink policies. Documents drop the least relevant item first. Tool results are cleared to stubs, oldest first. History compacts older turns into a summary that is computed before building (summarizing inside the loop would make every shrink step a model call).

```typescript
interface Turn { role: "user" | "assistant"; text: string }
interface ToolResult { tool: string; summary: string; body: string; cleared?: boolean }
interface RetrievedDoc { id: string; title: string; text: string; score: number }

export const fixed = (name: string, text: string): ContextSection => ({
  name, priority: 100, required: true, render: () => text, shrink: () => false,
});

export function docsSection(docs: RetrievedDoc[]): ContextSection {
  const kept = [...docs].sort((a, b) => b.score - a.score);
  return {
    name: "docs", priority: 20, required: false,
    render: () => kept.map((d) => `<doc id="${d.id}" title="${d.title}">\n${d.text}\n</doc>`).join("\n"),
    shrink: () => kept.pop() !== undefined,
  };
}

export function toolResultsSection(results: ToolResult[]): ContextSection {
  return {
    name: "tools", priority: 30, required: false,
    render: () =>
      results.map((r) => (r.cleared ? `[${r.tool}: ${r.summary}]` : `[${r.tool}]\n${r.body}`)).join("\n"),
    shrink: () => {
      const oldest = results.find((r) => !r.cleared);
      if (!oldest) return false;
      oldest.cleared = true;
      return true;
    },
  };
}

export function historySection(summary: string | undefined, turns: Turn[], minRecent = 4): ContextSection {
  const recent = [...turns];
  return {
    name: "history", priority: 50, required: false,
    render: () =>
      [summary ? `<conversation_summary>\n${summary}\n</conversation_summary>` : "",
       ...recent.map((t) => `${t.role}: ${t.text}`)].filter(Boolean).join("\n"),
    shrink: () => (recent.length > minRecent ? (recent.shift(), true) : false),
  };
}

declare function summarize(previous: string | undefined, turns: Turn[]): Promise<string>;

export async function compactIfNeeded(
  state: { summary?: string; turns: Turn[] },
  counter: TokenCounter,
  thresholdTokens: number,
  keepRecent = 8,
): Promise<void> {
  const transcript = state.turns.map((t) => t.text).join("\n");
  if ((await counter.count(transcript)) < thresholdTokens || state.turns.length <= keepRecent) return;
  const older = state.turns.slice(0, -keepRecent);
  state.summary = await summarize(state.summary, older);
  state.turns = state.turns.slice(-keepRecent);
}
```

Putting it together for one support turn: compact first if needed, then build within the budget, with the system prompt first and the customer's current message last.

```typescript
declare const counter: TokenCounter;
declare function callModel(prompt: string, maxOutputTokens: number): Promise<string>;

const SYSTEM_PROMPT = "You are the billing support assistant for Ledgerly. Never promise refunds over $500.";

export async function handleTurn(
  conversation: { summary?: string; turns: Turn[]; tools: ToolResult[]; accountFacts: string },
  docs: RetrievedDoc[],
  userMessage: string,
): Promise<string> {
  await compactIfNeeded(conversation, counter, 30_000);

  const builder = new ContextBuilder(counter, 200_000, 4_096);
  const { prompt } = await builder.build([
    fixed("system", SYSTEM_PROMPT),
    fixed("account", `<account>\n${conversation.accountFacts}\n</account>`),
    docsSection(docs),
    toolResultsSection(conversation.tools),
    historySection(conversation.summary, conversation.turns),
    fixed("request", `user: ${userMessage}`),
  ]);

  const reply = await callModel(prompt, 4_096);
  conversation.turns.push({ role: "user", text: userMessage }, { role: "assistant", text: reply });
  return reply;
}
```

The account facts (customer id, plan, disputed invoice) are a required section, so they survive any amount of trimming. That fixes the "turn 1 identifier" problem without keeping turn 1 itself.

## When to use

- Multi-turn conversations or agent loops that can run long enough to approach the context limit.
- Agents that call tools returning large payloads: search results, logs, database rows, web pages.
- Retrieval-heavy features where the candidate documents exceed what you can afford to send.
- Cost-sensitive, high-volume features where input tokens dominate the bill.
- Any feature where you have seen quality drop as prompts grow.

## When to not use

- Single-shot calls with small, fixed prompts. A budget builder adds complexity for nothing.
- Tasks that genuinely need the whole input at once, such as reviewing a complete contract for inconsistencies. Pick a model with a large enough window, or split the task with [Prompt Chaining](../prompt-chaining/), rather than silently dropping parts.
- When the real problem is that information should persist across sessions. That is [Agent Memory](../agent-memory/).
- When summaries would destroy what matters, such as verbatim legal or medical records. Prefer retrieval of exact passages over compaction.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Keeps calls within hard limits instead of failing at turn 40 | Compaction and trimming can drop the one detail that mattered |
| Lowers and stabilizes per-call cost and latency | More moving parts: counters, policies, summarizer prompts |
| Improves answer quality by removing distracting material | Summaries are model output and can introduce errors |
| Makes prompt contents explicit, inspectable, and testable | Rewriting early sections breaks provider prompt caching |
| Enables long-running agents | Behavior depends on budget settings, which complicates debugging |

The central tension is completeness against focus. Every token you remove risks losing information; every token you keep costs money and dilutes attention. Anthropic's context engineering guidance puts it as finding the smallest set of high-signal tokens that gets the outcome you want. In practice that means pinning the few facts that must never be lost, making everything else reconstructible (through retrieval, memory, or tools), and compacting aggressively only what can be reconstructed.

## Implementation notes

- **Count real tokens.** Character heuristics are wrong for code, non-English text, and JSON. Use the provider's tokenizer or token counting endpoint.
- **Reserve output space.** The response, and any extended thinking, share the window. Budget for them first.
- **Order for caching.** Keep stable content (system prompt, tool definitions, pinned facts) at the start so provider prompt caching can reuse it, and put volatile content later.
- **Pin identifiers.** Extract ids, names, and decisions into a required section as soon as they appear.
- **Write a good compaction prompt.** Ask for decisions made, open questions, identifiers, and user preferences, not a narrative. Test it on real transcripts and check what it drops.
- **Clear tool output early.** Raw tool results are usually the largest and least reusable tokens. Many agent frameworks now clear old tool results automatically.
- **Log the assembled prompt.** When an answer is wrong, the first question is what the model actually saw.
- **Distinguish from caching.** [Semantic Caching](../semantic-caching/) avoids calls; context management makes the calls you do make smaller and better.

## Known uses

- Anthropic's Claude API offers server-side compaction and context editing that clears old tool results as a conversation approaches the limit, along with a token counting endpoint.
- Claude Code compacts long sessions into summaries and lets users trigger compaction manually.
- MemGPT manages a fixed-size main context and pages information to and from external storage with function calls.
- LangChain and LangGraph provide message trimming and summarization utilities for chat history.

## Related patterns

- [Agent Memory](../agent-memory/): stores knowledge across sessions; context management decides how much of it appears in each call.
- [Retrieval-Augmented Generation](../retrieval-augmented-generation/): supplies candidate documents that compete for the budget.
- [Prompt Chaining](../prompt-chaining/): splits work into steps so each call needs a smaller context.
- [Orchestrator-Workers](../orchestrator-workers/): isolates subtasks in fresh contexts and returns condensed results.
- [Tool Use](../tool-use/): enables just-in-time retrieval and produces the large results that need clearing.
- [Autonomous Agent](../autonomous-agent/): long loops are where context pressure is worst.
- [Semantic Caching](../semantic-caching/): skips calls entirely when an equivalent answer exists.

## References and further reading

- Anthropic, "Effective context engineering for AI agents", 2025. <https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents>
- Anthropic, "Context windows", Claude developer documentation. <https://platform.claude.com/docs/en/build-with-claude/context-windows>
- Anthropic, "Token counting", Claude developer documentation. <https://platform.claude.com/docs/en/build-with-claude/token-counting>
- Anthropic, "Prompt caching", Claude developer documentation. <https://platform.claude.com/docs/en/build-with-claude/prompt-caching>
- Nelson F. Liu, Kevin Lin, John Hewitt, Ashwin Paranjape, Michele Bevilacqua, Fabio Petroni, and Percy Liang, "Lost in the Middle: How Language Models Use Long Contexts", Transactions of the Association for Computational Linguistics, 2024. <https://arxiv.org/abs/2307.03172>
- Charles Packer et al., "MemGPT: Towards LLMs as Operating Systems", arXiv, 2023. <https://arxiv.org/abs/2310.08560>
- Erik Schluntz and Barry Zhang, "Building effective agents", Anthropic, 2024. <https://www.anthropic.com/engineering/building-effective-agents>
- OpenAI, tiktoken, a byte pair encoding tokenizer for OpenAI models. <https://github.com/openai/tiktoken>
- Wikipedia, "Large language model". <https://en.wikipedia.org/wiki/Large_language_model>
