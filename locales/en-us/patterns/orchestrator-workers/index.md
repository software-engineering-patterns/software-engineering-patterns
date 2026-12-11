---
title: Orchestrator-Workers
slug: orchestrator-workers
category: ai-and-ml
kind: pattern
summary: A central LLM breaks a task into subtasks at run time, delegates each to a worker LLM call, and synthesizes the workers' results into one answer.
aliases:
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
  - sectioning-and-voting
  - prompt-chaining
  - autonomous-agent
  - augmented-llm
  - orchestration
  - scatter-gather
  - process-manager
  - evaluator-optimizer
---

# Orchestrator-Workers

## Summary

In the orchestrator-workers pattern, one language model call (the orchestrator) reads the task, decides what subtasks it needs, and hands each one to a worker call with its own focused prompt and context. The workers usually run in parallel, and the orchestrator, or a separate synthesis step, combines their outputs. The defining feature is that the subtasks are not known in advance: the model plans them for each input.

## Also known as

Orchestrator-Worker, Planner-Executor, Lead Agent and Subagents (in multi-agent systems), Magentic orchestration (Microsoft's name for a manager-driven multi-agent variant).

## Intent

Handle complex tasks whose decomposition depends on the input, by letting a model plan the breakdown while keeping each unit of work small, focused, and checkable, and by running independent units concurrently.

## Problem

A procurement team asks for a due diligence brief before signing a new supplier: "Assess Lakeside Fasteners as a supplier of stainless bolts for our Mexico plant." For one supplier, the brief needs financial health, sanctions screening, quality certifications, and logistics to Monterrey. For another, a software vendor, it needs data protection, uptime history, and contract terms. For a third, the question is narrow and needs just two checks.

You could write a fixed [Prompt Chaining](../prompt-chaining/) pipeline or a fixed set of parallel sections, but the right set of checks changes with every request. Hard-coding the superset wastes calls and produces padded briefs full of irrelevant sections. A single large prompt asked to "do all relevant research" runs out of context partway through, interleaves half-finished threads, and gives shallow coverage of each.

You need something that can look at the request, decide what work it implies, and then do that work thoroughly, piece by piece.

## Context and forces

- **The decomposition depends on the input.** You cannot list the subtasks before you see the request.
- **Each subtask benefits from focus.** A worker with one question and its own context window goes deeper than one call juggling everything.
- **Subtasks are often independent.** Running them concurrently cuts wall-clock time.
- **Plans can be bad.** The orchestrator may invent redundant, overlapping, or out-of-scope subtasks, or too many of them.
- **Cost multiplies.** Every worker is at least one more model call, often with tools and retrieval.
- **Synthesis loses detail.** Merging many worker reports into one answer risks dropping or distorting findings.

## Solution

Split responsibility between a planning model, many working models, and code that enforces limits.

The participants are:

- **Orchestrator**: an LLM call that receives the task and returns a plan, a list of subtasks with clear objectives, expected output format, and boundaries. Structured output makes the plan machine-readable.
- **Plan validator**: code that checks the plan before anything runs. It caps the number of subtasks, removes duplicates, rejects tools or scopes the workers may not use, and falls back to a default plan if the orchestrator's output is unusable.
- **Workers**: independent LLM calls, typically [Augmented LLM](../augmented-llm/) instances with tools for search or data access. Each receives only its subtask description and the context it needs, not the full conversation.
- **Synthesizer**: an LLM call (often the orchestrator again) that combines worker results into the final output, noting gaps and conflicts.
- **Runner**: code that dispatches workers with bounded concurrency, timeouts, and failure handling.

How this differs from neighbors in the catalog:

- From [Sectioning and Voting](../sectioning-and-voting/): there, you write the sections in code. Here, the model writes them for each request.
- From [Prompt Chaining](../prompt-chaining/): a chain's steps are fixed and sequential; the orchestrator's subtasks are dynamic and usually parallel.
- From [Autonomous Agent](../autonomous-agent/): an agent loops open-endedly, deciding each next action from environment feedback until it judges itself done. Orchestrator-workers is a bounded workflow: plan, execute, synthesize, perhaps one more round, then stop. In practice, workers can be small agents, and the orchestrator can be the lead agent of a larger system.
- From service [Orchestration](../orchestration/) and the [Process Manager](../process-manager/): those coordinate predefined services through a known workflow. The LLM version invents the workflow per request.

## Structure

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

The orchestrator produces a plan, code validates and trims it, workers run concurrently with a concurrency limit, and the synthesizer merges their reports. If the synthesizer reports material gaps, the runner may allow one follow-up round of targeted subtasks before giving up.

## Example

This brief builder caps the plan at six subtasks, runs at most three workers at once, and allows a single follow-up round. Workers use a search tool through an `AugmentedLlm`-style interface.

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

Calling it is a single line; all the dynamic behavior stays inside.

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

Three details carry most of the safety. The validator drops tools the workers may not use, no matter what the orchestrator asks for. The cap and the single follow-up round put a hard ceiling on cost. And the synthesizer is told to cite subtask ids, so a reader can trace every claim back to a worker report.

## When to use

- The subtasks depend on the input and cannot be enumerated in code (coding changes that touch an unknown set of files, research questions with varying scope).
- Each subtask needs deep focus, its own tools, or more context than one call can hold.
- Many subtasks are independent and can run in parallel to cut latency.
- The output is a synthesis of several investigations, such as a report, a review, or a multi-file change.
- You want bounded, auditable behavior rather than an open-ended agent loop.

## When to not use

- The subtasks are the same for every input. Write them down and use [Sectioning and Voting](../sectioning-and-voting/) or [Prompt Chaining](../prompt-chaining/); you save a planning call and remove a failure mode.
- The task is tightly coupled, with every part depending on every other. Workers in isolation will produce pieces that do not fit together.
- The task needs continuous adaptation to feedback from an environment over many steps. That is an [Autonomous Agent](../autonomous-agent/).
- A single well-prompted call already handles it. Multi-call systems can use several times the tokens of a single call.
- You cannot afford, or cannot yet evaluate, the variability that model-made plans introduce.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Adapts the decomposition to each input | Plan quality varies and is hard to test exhaustively |
| Workers get clean, focused contexts | Token cost is several times that of a single call |
| Independent subtasks run in parallel | Synthesis can lose, blur, or misattribute details |
| Each worker report is a traceable intermediate artifact | Overlapping subtasks waste effort and produce contradictions |
| Bounded rounds keep cost and runtime predictable | More moving parts: planner, validator, workers, synthesizer |

The central tension is between flexibility and control. Letting a model decide the work is what makes the pattern handle varied inputs, and also what makes it expensive and unpredictable. Keep the planning with the model and the limits in code: cap subtasks and rounds, constrain tools, require structured plans, and log every plan so you can see what the orchestrator actually does with real traffic. Anthropic's report on its multi-agent research system describes early orchestrators spawning too many subagents for simple questions; explicit effort guidelines in the prompt were part of the fix.

## Implementation notes

- **Write detailed subtask briefs.** Vague objectives ("research the supplier") lead workers to duplicate each other. Ask the orchestrator for objective, expected output, and boundaries per subtask.
- **Scale effort to the task.** Tell the orchestrator how many subtasks are appropriate for simple, medium, and complex requests.
- **Validate plans in code.** Treat the plan as untrusted input: cap length, filter tools, deduplicate, and have a default plan for garbage output.
- **Isolate worker context.** Give each worker its subtask and only the context it needs. Shared context invites workers to drift into each other's territory.
- **Return condensed results.** Workers should return compact findings, not raw transcripts, so synthesis fits in context.
- **Handle partial failure.** A failed worker becomes a noted gap, not a silent omission.
- **Evaluate end to end and per stage.** Score plans (coverage, redundancy), worker reports (accuracy), and final outputs separately; an [Evaluator-Optimizer](../evaluator-optimizer/) loop on the synthesis step is a common addition.

## Known uses

- Anthropic's "Building effective agents" cites coding products that make complex changes to multiple files and search tasks that gather and analyze information from multiple sources.
- Anthropic's Research feature uses a lead agent that plans and spawns subagents to search in parallel, as described in "How we built our multi-agent research system" (2025).
- HuggingGPT uses a language model to plan tasks, select specialist models from Hugging Face for each, and summarize the results.
- Microsoft's agent orchestration guidance documents the magentic orchestration pattern, in which a manager agent builds and adapts a task ledger (a running plan) for specialized agents.

## Related patterns

- [Sectioning and Voting](../sectioning-and-voting/): fixed parallel subtasks; use it when you can write the split down.
- [Prompt Chaining](../prompt-chaining/): fixed sequential steps; a worker may itself be a chain.
- [Autonomous Agent](../autonomous-agent/): the open-ended loop; orchestrator-workers is its bounded, workflow cousin.
- [Augmented LLM](../augmented-llm/): the building block for each worker.
- [Evaluator-Optimizer](../evaluator-optimizer/): often wraps the synthesis step to check coverage and accuracy.
- [Scatter-Gather](../scatter-gather/): the messaging pattern for fan-out and aggregation, with recipients fixed rather than planned.
- [Orchestration](../orchestration/): central coordination of services through a predefined workflow.
- [Process Manager](../process-manager/): routes messages through steps decided at run time by a central component, the closest classic analog.

## References and further reading

- Erik Schluntz and Barry Zhang, "Building effective agents", Anthropic Engineering, December 2024. <https://www.anthropic.com/engineering/building-effective-agents>
- Jeremy Hadfield, Barry Zhang, Kenneth Lien, Florian Scholz, Jeremy Fox, and Daniel Ford, "How we built our multi-agent research system", Anthropic Engineering, June 2025. <https://www.anthropic.com/engineering/built-multi-agent-research-system>
- Anthropic, claude-cookbooks repository on GitHub, "patterns/agents" directory, which includes an orchestrator-workers example. <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Yongliang Shen et al., "HuggingGPT: Solving AI Tasks with ChatGPT and its Friends in Hugging Face", NeurIPS 2023. <https://arxiv.org/abs/2303.17580>
- Lei Wang et al., "Plan-and-Solve Prompting: Improving Zero-Shot Chain-of-Thought Reasoning by Large Language Models", ACL 2023. <https://arxiv.org/abs/2305.04091>
- Microsoft, "AI agent orchestration patterns", Azure Architecture Center. Covers magentic and concurrent orchestration. <https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. See "Process Manager" and "Scatter-Gather". <https://www.enterpriseintegrationpatterns.com/>
- Chip Huyen, *AI Engineering: Building Applications with Foundation Models*, O'Reilly Media, 2025.
