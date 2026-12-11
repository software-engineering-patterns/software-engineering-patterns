---
title: Sectioning and Voting
slug: sectioning-and-voting
category: ai-and-ml
kind: pattern
summary: Run several LLM calls in parallel, either on different parts of a task (sectioning) or on the same task several times (voting), and combine their outputs in code.
aliases:
  - Parallelization Workflow
  - LLM Fan-Out
  - Self-Consistency (voting variant)
tags:
  - llm
  - workflows
  - parallelism
  - ensembles
  - reliability
related:
  - scatter-gather
  - fork-join
  - ensembles
  - orchestrator-workers
  - prompt-chaining
  - llm-as-a-judge
  - guardrails
  - hedged-requests
---

# Sectioning and Voting

## Summary

Sectioning and voting are two ways to run language model calls in parallel and aggregate the results programmatically. Sectioning splits a task into independent subtasks with different prompts and runs them at the same time. Voting runs the same task several times, with varied prompts or sampling, and combines the answers by majority, threshold, or union. Both trade extra calls for lower latency (sectioning) or higher confidence (voting).

## Also known as

Parallelization Workflow (the umbrella name in Anthropic's "Building effective agents"), LLM Fan-Out, Concurrent Orchestration (Microsoft's term for the multi-agent version). The voting variant is closely related to self-consistency decoding.

## Intent

Get faster or more dependable results from language models by fanning work out across concurrent calls: give each call one focused aspect of the problem, or ask the same question several ways and trust the consensus more than any single answer.

## Problem

Your team wants automated review on every pull request before a human looks at it. The reviewer should catch security problems (injection, secrets in code, unsafe deserialization), risky database migrations, and missing tests.

One prompt asking for all three produces uneven results. It spends most of its words on style nits, mentions migrations only when they are obvious, and is inconsistent about security: run it twice on the same diff and one run flags a SQL injection while the other does not. Because the review runs on every push, it also needs to finish in under a minute.

Two separate weaknesses are visible here. The task has distinct aspects that compete for one call's attention, and the most important aspect, security, has high variance between runs. A single sequential call can fix neither.

## Context and forces

- **Independent aspects compete for attention.** A model asked to check five things at once checks each less carefully.
- **Model output varies between runs.** With sampling, the same prompt can give different verdicts, and a single run is one draw from that distribution.
- **Latency is bounded.** Sequential calls would blow the time budget; parallel calls cost the same tokens but finish together.
- **Cost scales with calls.** Five sections with three votes each is fifteen calls per request.
- **Errors are asymmetric.** Missing a vulnerability is worse than a false alarm, so the aggregation rule should lean toward caution where it matters.
- **Aggregation needs comparable outputs.** You can only count votes if answers come back in a structured, comparable form.

## Solution

Fan out, then aggregate in code. The fan-out is the parallel [fork-join model](https://en.wikipedia.org/wiki/Fork%E2%80%93join_model) applied to model calls; the aggregation is ordinary, deterministic logic.

**Sectioning** splits the task into independent subtasks, each with its own prompt and often its own context. Typical uses:

- Reviewing different aspects of the same artifact (security, performance, accessibility).
- Running a guardrail check in parallel with the main response, so screening adds no latency. Anthropic notes this tends to work better than asking one call to both answer and police itself.
- Processing independent chunks of a long document.

**Voting** runs the same subtask several times and combines the answers. Diversity comes from different prompts, different models, or sampling temperature. Aggregation rules include:

- **Majority**: the most common answer wins, as in self-consistency for reasoning problems.
- **Threshold**: act if at least k of n votes agree. Lower k for high-cost misses (flag if any reviewer finds a vulnerability); raise k to reduce false positives (block content only if most reviewers agree).
- **Union**: collect every distinct finding, deduplicated.

The participants are:

- **Splitter**: defines the sections or voters and builds each prompt.
- **Workers**: independent, concurrent model calls with structured outputs.
- **Aggregator**: code that merges sections or tallies votes, handling missing or failed results.

This is the LLM version of the messaging [Scatter-Gather](../scatter-gather/) pattern, and the voting variant echoes classic [ensemble learning](https://en.wikipedia.org/wiki/Ensemble_learning) and [N-version programming](https://en.wikipedia.org/wiki/N-version_programming). What sets it apart from [Orchestrator-Workers](../orchestrator-workers/) is that the split is fixed in code before the request arrives; an orchestrator decides the subtasks at run time. It differs from [Prompt Chaining](../prompt-chaining/) in that sections do not depend on one another, so they can run at once.

## Structure

```mermaid
flowchart LR
    PR[Pull request diff] --> S{Splitter}
    S --> Sec[Security section]
    S --> Mig[Migration section]
    S --> Tst[Test coverage section]
    Sec --> V1[Voter A]
    Sec --> V2[Voter B]
    Sec --> V3[Voter C]
    V1 --> T{Threshold: any flag}
    V2 --> T
    V3 --> T
    T --> Agg[Aggregator]
    Mig --> Agg
    Tst --> Agg
    Agg --> Rev[Review comment]
```

The splitter starts three sections concurrently. The security section is itself a vote: three differently worded reviewers examine the same diff, and any one flag is enough to surface a finding. The migration and test sections run once each. The aggregator waits for all of them (with a timeout), merges findings, and posts a single review.

## Example

The helpers below are generic: `runSections` runs named subtasks concurrently and tolerates failures, and `vote` runs one task several ways and applies a threshold. The review code uses both.

```typescript
interface ModelClient {
  complete(req: { system: string; prompt: string; temperature?: number; json?: boolean; signal?: AbortSignal }): Promise<string>;
}

interface Finding { file: string; line: number | null; severity: "low" | "medium" | "high"; message: string }

type SectionResult<T> = { name: string; ok: true; value: T } | { name: string; ok: false; error: string };

async function runSections<T>(
  sections: Record<string, (signal: AbortSignal) => Promise<T>>,
  timeoutMs: number,
): Promise<SectionResult<T>[]> {
  const signal = AbortSignal.timeout(timeoutMs);
  const entries = Object.entries(sections);
  const settled = await Promise.allSettled(entries.map(([, run]) => run(signal)));
  return settled.map((s, i) => {
    const name = entries[i][0];
    return s.status === "fulfilled"
      ? { name, ok: true, value: s.value }
      : { name, ok: false, error: s.reason instanceof Error ? s.reason.message : String(s.reason) };
  });
}

async function vote(
  voters: ((signal: AbortSignal) => Promise<Finding[]>)[],
  minAgreeing: number,
  signal: AbortSignal,
): Promise<Finding[]> {
  const ballots = (await Promise.allSettled(voters.map((v) => v(signal))))
    .filter((b): b is PromiseFulfilledResult<Finding[]> => b.status === "fulfilled")
    .map((b) => b.value);
  if (ballots.length === 0) throw new Error("all voters failed");

  // Two findings are the same issue if they point at the same file and line.
  const tally = new Map<string, { finding: Finding; votes: number }>();
  for (const ballot of ballots) {
    const seen = new Set<string>();
    for (const f of ballot) {
      const key = `${f.file}:${f.line ?? "*"}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const entry = tally.get(key) ?? { finding: f, votes: 0 };
      entry.votes++;
      if (f.severity === "high") entry.finding = f; // keep the most severe wording
      tally.set(key, entry);
    }
  }
  return [...tally.values()].filter((e) => e.votes >= minAgreeing).map((e) => e.finding);
}

function parseFindings(raw: string): Finding[] {
  const data = JSON.parse(raw) as { findings?: Finding[] };
  return Array.isArray(data.findings) ? data.findings : [];
}

const OUTPUT_RULE = 'Reply with JSON {"findings": [{"file", "line", "severity", "message"}]}. Return an empty list if you find nothing.';

const SECURITY_PROMPTS = [
  "You are an application security engineer. Look for injection, authentication flaws, and secrets in code.",
  "You are a penetration tester. Describe how an attacker could abuse any change in this diff.",
  "Check this diff against the OWASP Top 10. Report only concrete, line-level problems.",
];

export async function reviewPullRequest(model: ModelClient, diff: string) {
  const ask = (system: string, temperature: number) => async (signal: AbortSignal) =>
    parseFindings(await model.complete({ system: `${system}\n${OUTPUT_RULE}`, prompt: diff, temperature, json: true, signal }));

  const results = await runSections<Finding[]>(
    {
      security: (signal) => vote(SECURITY_PROMPTS.map((p) => ask(p, 0.7)), 1, signal), // any single flag counts
      migrations: ask("Review database migrations for locking, data loss, and missing rollbacks.", 0),
      tests: ask("Identify changed behavior that has no corresponding test change.", 0),
    },
    45_000,
  );

  const findings = results.flatMap((r) => (r.ok ? r.value.map((f) => ({ section: r.name, ...f })) : []));
  const failed = results.filter((r) => !r.ok).map((r) => r.name);
  return { findings, failed };
}
```

Usage in a CI job. A failed section is reported, never silently treated as "no findings".

```typescript
declare const model: ModelClient;
declare function getDiff(prNumber: number): Promise<string>;
declare function postReviewComment(prNumber: number, body: string): Promise<void>;

const pr = 1842;
const { findings, failed } = await reviewPullRequest(model, await getDiff(pr));

const lines = findings.map((f) => `- **${f.severity}** (${f.section}) ${f.file}${f.line ? ":" + f.line : ""}: ${f.message}`);
if (failed.length > 0) lines.push(`_Sections that did not complete: ${failed.join(", ")}. Review those areas manually._`);
await postReviewComment(pr, lines.length > 0 ? lines.join("\n") : "Automated review found no issues.");
```

The threshold for security is 1 out of 3 because a missed vulnerability costs far more than a false alarm that a human dismisses in seconds. For an automated action, such as blocking a merge, you would raise it to 2.

## When to use

- A task has independent aspects that each deserve a model's full attention (security, accessibility, tone, factual accuracy).
- You need a guardrail or moderation check and cannot afford to add its latency sequentially.
- Single-run answers vary and a wrong answer is costly, so consensus across several attempts is worth the extra calls.
- Inputs split naturally into chunks that can be processed independently (pages of a contract, files in a diff).
- You want a tunable precision and recall knob: the vote threshold.

## When to not use

- The subtasks depend on each other's output. Use [Prompt Chaining](../prompt-chaining/).
- The right split depends on the input and cannot be written down in advance. Use [Orchestrator-Workers](../orchestrator-workers/).
- The model is consistently wrong rather than randomly wrong. Votes from the same biased model agree on the same mistake; fix the prompt, the data, or the model.
- The answer is open-ended text with no meaningful way to compare or tally versions. Consider an [LLM-as-a-Judge](../llm-as-a-judge/) to pick among candidates instead.
- Budget or rate limits cannot absorb a multiple of your current call volume.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Sectioning cuts wall-clock time compared with sequential calls | Token cost grows with the number of sections and voters |
| Focused prompts improve accuracy on each aspect | Sections lose cross-aspect context (a finding that spans security and performance) |
| Voting reduces variance and gives a confidence signal | Correlated errors survive voting unchanged |
| Threshold gives an explicit precision and recall dial | Aggregation needs structured, comparable outputs and deduplication logic |
| Partial failures degrade gracefully | Bursts of concurrent calls hit rate limits |

The central tension is between diversity and independence on one side and cost and correlation on the other. Voting only helps when voters err differently; three identical prompts at temperature zero are one vote paid for three times. Buy diversity deliberately (different framings, different models, different context slices) and measure whether the ensemble actually beats the best single voter on your evaluation set. If it does not, you are paying for the illusion of consensus.

## Implementation notes

- **Bound concurrency.** Use a semaphore or the [Bulkhead](../bulkhead/) pattern so that a burst of reviews does not exceed provider rate limits.
- **Time-box the fan-out.** Give the whole fan-out a [Timeout](../timeout/) and decide what a missing section means. Never treat "did not finish" as "found nothing".
- **Structure the outputs.** Votes need comparable answers: labels, scores, or findings with stable keys. Free text needs a normalization step before tallying.
- **Deduplicate carefully.** Two reviewers may describe the same bug differently. Key on location or use an embedding similarity threshold.
- **Run guardrails beside, not inside.** A separate screening call in parallel with the main response is easier to evaluate and harder to talk out of its job; see [Guardrails](../guardrails/).
- **Distinguish from hedging.** [Hedged Requests](../hedged-requests/) also send duplicate calls, but take the first response to cut tail latency. Voting waits for all of them to improve quality.
- **Evaluate the aggregate.** Track agreement rates. Persistent unanimous agreement suggests you can drop voters; persistent splits suggest an ambiguous prompt.

## Known uses

- Anthropic's "Building effective agents" describes sectioning for guardrails and for automated evaluations that test different aspects of model performance, and voting for code vulnerability review and inappropriate-content detection with thresholds.
- Self-consistency decoding (Wang et al., 2022) samples several chain-of-thought answers and takes the majority, improving accuracy on arithmetic and commonsense reasoning benchmarks.
- Mixture-of-Agents (Wang et al., 2024) runs several models in parallel and has another model aggregate their responses.
- Microsoft's agent orchestration guidance documents concurrent orchestration, and frameworks including LangGraph and the Vercel AI SDK document parallel LLM workflows.

## Related patterns

- [Scatter-Gather](../scatter-gather/): the messaging pattern this applies to model calls.
- [Fork-Join](../fork-join/): the underlying concurrency structure.
- [Ensembles](../ensembles/): the classic machine learning technique of combining several trained models, which voting mirrors at the prompt level.
- [Orchestrator-Workers](../orchestrator-workers/): parallel workers whose subtasks are chosen at run time by a model.
- [Prompt Chaining](../prompt-chaining/): the sequential counterpart for dependent steps.
- [LLM-as-a-Judge](../llm-as-a-judge/): an alternative aggregator that picks or scores candidates instead of counting votes.
- [Guardrails](../guardrails/): a common sectioning use, screening in parallel with the main call.
- [Hedged Requests](../hedged-requests/): duplicate calls for latency rather than quality.

## References and further reading

- Erik Schluntz and Barry Zhang, "Building effective agents", Anthropic Engineering, December 2024. <https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic, claude-cookbooks repository on GitHub, "patterns/agents" directory, which includes a parallelization example. <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Xuezhi Wang et al., "Self-Consistency Improves Chain of Thought Reasoning in Language Models", ICLR 2023. <https://arxiv.org/abs/2203.11171>
- Junlin Wang et al., "Mixture-of-Agents Enhances Large Language Model Capabilities", 2024. <https://arxiv.org/abs/2406.04692>
- Yilun Du et al., "Improving Factuality and Reasoning in Language Models through Multiagent Debate", 2023. <https://arxiv.org/abs/2305.14325>
- Microsoft, "AI agent orchestration patterns", Azure Architecture Center. Covers concurrent orchestration. <https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. See "Scatter-Gather". <https://www.enterpriseintegrationpatterns.com/patterns/messaging/BroadcastAggregate.html>
- Wikipedia, "Ensemble learning". <https://en.wikipedia.org/wiki/Ensemble_learning>
