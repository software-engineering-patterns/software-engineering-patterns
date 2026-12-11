---
title: Evaluator-Optimizer
slug: evaluator-optimizer
category: ai-and-ml
kind: pattern
summary: One LLM call produces a candidate, another evaluates it against explicit criteria and gives feedback, and the loop repeats until the candidate passes or a budget runs out.
aliases:
  - Generator-Critic
  - Generate-Critique-Refine
  - Critic Loop
tags:
  - llm
  - workflows
  - evaluation
  - iterative-refinement
  - quality
related:
  - reflection-agent
  - llm-as-a-judge
  - prompt-chaining
  - guardrails
  - orchestrator-workers
  - human-in-the-loop
  - retry
  - structured-output
---

# Evaluator-Optimizer

## Summary

The evaluator-optimizer pattern pairs two roles in a loop. A generator (the optimizer) produces a candidate answer; an evaluator checks it against explicit criteria and returns a verdict with specific feedback; the generator revises using that feedback. The loop stops when the evaluator approves or an iteration budget is reached. It works when you can state what "good" looks like more easily than you can produce it in one shot.

## Also known as

Generator-Critic, Generate-Critique-Refine, Critic Loop. When the same model critiques its own output without a separate evaluator role, the technique is usually called self-refinement or [Reflection](../reflection-agent/).

## Intent

Raise output quality on tasks with clear, checkable criteria by turning one-shot generation into a short, feedback-driven revision loop, much as a writer improves a draft after an editor's notes.

## Problem

Your product ships in eleven languages. Every release, a few hundred new interface strings and release notes need translation into German. A single model call gives decent translations, but the localization lead keeps finding the same classes of problems: the informal "du" slipping in where the product uses formal "Sie", glossary terms translated inconsistently ("workspace" as "Arbeitsbereich" in one string and "Workspace" in another), placeholders such as `{count}` dropped or altered, and button labels that overflow because German runs long.

Asking for all of this in one prompt helps a little. The model still misses some rules on some strings, and nobody knows which ones until a reviewer reads every line. The lead notices that when she points at a specific problem ("this uses du; our style is Sie"), the model fixes it reliably on the next try. The model can repair what it cannot consistently get right the first time.

## Context and forces

- **Criteria are explicit.** Style guides, glossaries, length limits, and placeholder rules can be written down and checked.
- **Feedback measurably helps.** The model improves when told specifically what is wrong, which is the condition that makes a loop worthwhile.
- **Some checks are deterministic, others need judgment.** Placeholder preservation is a regular expression; natural tone is not.
- **Each round costs.** Every iteration adds two model calls and latency.
- **Evaluators can be wrong.** A lenient evaluator approves bad output; a harsh one never approves anything, and a biased one rewards the wrong qualities.
- **Loops can oscillate.** Fixing one issue may reintroduce another, so later candidates are not always better.

## Solution

Separate the roles and give the evaluator a rubric.

The participants are:

- **Generator (optimizer)**: an LLM call that produces a candidate from the task and, on later rounds, from the previous candidate and the evaluator's feedback.
- **Evaluator**: an LLM call (and, where possible, deterministic code) that scores the candidate against named criteria and returns a pass or fail verdict plus actionable feedback. Using an LLM as the evaluator is the [LLM-as-a-Judge](../llm-as-a-judge/) technique applied inside a loop.
- **Rubric**: the explicit criteria, ideally with examples of pass and fail. This is the most important artifact in the pattern.
- **Loop controller**: code that runs the rounds, enforces the iteration budget, tracks the best candidate so far, and decides what to return when the budget runs out.

Put cheap deterministic checks first. If the placeholder is missing, there is no reason to spend a model call judging tone; the code check produces precise feedback for free. Use the LLM evaluator for criteria that need judgment.

How it differs from neighbors:

- From [Reflection](../reflection-agent/): reflection usually means a model critiquing its own work, often in the same context. Evaluator-optimizer gives the evaluator a distinct prompt, rubric, and sometimes a different model, which reduces the tendency to approve one's own output.
- From [Guardrails](../guardrails/): guardrails block or filter output that violates policy. The evaluator returns feedback meant to improve the next candidate.
- From [Retry](../retry/): a retry repeats the same request after a transient failure. Here each round carries new information.
- From a [Prompt Chaining](../prompt-chaining/) gate: a gate is usually a code check; an evaluator can judge qualities code cannot measure.

The loop is a form of [hill climbing](https://en.wikipedia.org/wiki/Hill_climbing) guided by language feedback, and it shares its weakness: it improves locally and can stall or wander. Bounded rounds and best-so-far tracking are not optional extras.

## Structure

```mermaid
flowchart LR
    T[Task + rubric] --> G[Generator]
    G --> C[Candidate]
    C --> D{Deterministic checks}
    D -- fail --> FB[Feedback]
    D -- pass --> E{LLM evaluator}
    E -- fail --> FB
    FB --> G
    E -- pass --> Out[Accepted output]
    FB -. budget exhausted .-> Best[Best candidate + issues for human review]
```

The generator produces a candidate. Code checks run first; if they pass, the LLM evaluator scores the candidate against the rubric. Any failure becomes specific feedback for the next generation round. The controller remembers the highest-scoring candidate, and when the budget runs out it returns that candidate along with the unresolved issues, so a person can finish the job.

## Example

The loop below translates UI strings into German. Code checks placeholders and length; the model evaluates formality, glossary use, and accuracy.

```typescript
interface ModelClient {
  complete(req: { model: string; system: string; prompt: string; json?: boolean; temperature?: number }): Promise<string>;
}

interface UiString { key: string; source: string; maxLength: number }
interface Verdict { pass: boolean; score: number; issues: string[] }
interface Outcome { key: string; text: string; accepted: boolean; rounds: number; issues: string[] }

const GLOSSARY: Record<string, string> = { workspace: "Arbeitsbereich", invoice: "Rechnung", "sign in": "anmelden" };

const RUBRIC = [
  "1. Formal address: use Sie, never du.",
  "2. Glossary terms must use exactly the given German term.",
  "3. Meaning must match the source; no additions or omissions.",
  "4. Natural, idiomatic German for a software interface.",
].join("\n");

function checkMechanics(s: UiString, text: string): string[] {
  const issues: string[] = [];
  const placeholders = s.source.match(/\{\w+\}/g) ?? [];
  for (const p of placeholders) if (!text.includes(p)) issues.push(`Placeholder ${p} must appear unchanged.`);
  if (text.length > s.maxLength) issues.push(`Text is ${text.length} characters; limit is ${s.maxLength}. Shorten it.`);
  return issues;
}

export class TranslationLoop {
  constructor(private readonly model: ModelClient, private readonly maxRounds = 3) {}

  private async generate(s: UiString, previous?: { text: string; issues: string[] }): Promise<string> {
    const glossary = Object.entries(GLOSSARY).map(([en, de]) => `${en} = ${de}`).join("; ");
    const prompt = previous
      ? `Source: ${s.source}\nYour previous translation: ${previous.text}\nFix these issues:\n- ${previous.issues.join("\n- ")}`
      : `Source: ${s.source}`;
    const raw = await this.model.complete({
      model: "writer",
      system: `Translate English UI text to German. Rules:\n${RUBRIC}\nGlossary: ${glossary}\nMax ${s.maxLength} characters. Reply with the translation only.`,
      prompt,
      temperature: 0.3,
    });
    return raw.trim();
  }

  private async evaluate(s: UiString, text: string): Promise<Verdict> {
    const mechanical = checkMechanics(s, text);
    if (mechanical.length > 0) return { pass: false, score: 0, issues: mechanical };

    const raw = await this.model.complete({
      model: "reviewer",
      system: [
        "You review German UI translations against this rubric:",
        RUBRIC,
        `Glossary: ${JSON.stringify(GLOSSARY)}`,
        "Be strict but specific. Each issue must say what to change.",
        'Reply as JSON {"score": 0-10, "issues": string[]}. An empty issues list means it passes.',
      ].join("\n"),
      prompt: `Source: ${s.source}\nTranslation: ${text}`,
      json: true,
      temperature: 0,
    });
    try {
      const v = JSON.parse(raw) as { score?: number; issues?: string[] };
      const issues = Array.isArray(v.issues) ? v.issues : ["Evaluator returned no issue list."];
      const score = typeof v.score === "number" ? v.score : 0;
      return { pass: issues.length === 0 && score >= 8, score, issues };
    } catch {
      return { pass: false, score: 0, issues: ["Evaluator output was not valid JSON."] };
    }
  }

  async translate(s: UiString): Promise<Outcome> {
    let best = { text: "", score: -1, issues: [] as string[] };
    let previous: { text: string; issues: string[] } | undefined;

    for (let round = 1; round <= this.maxRounds; round++) {
      const text = await this.generate(s, previous);
      const verdict = await this.evaluate(s, text);
      if (verdict.score > best.score) best = { text, score: verdict.score, issues: verdict.issues };
      if (verdict.pass) return { key: s.key, text, accepted: true, rounds: round, issues: [] };
      previous = { text, issues: verdict.issues };
    }
    return { key: s.key, text: best.text, accepted: false, rounds: this.maxRounds, issues: best.issues };
  }
}
```

Running it over a batch, with unaccepted strings routed to a human translator along with the evaluator's notes:

```typescript
declare const model: ModelClient;
declare function saveTranslation(key: string, locale: string, text: string): Promise<void>;
declare function queueForTranslator(outcome: Outcome): Promise<void>;

const strings: UiString[] = [
  { key: "billing.invoice_ready", source: "Your invoice for {month} is ready to download.", maxLength: 70 },
  { key: "workspace.invite", source: "Invite people to your workspace", maxLength: 40 },
  { key: "auth.signin_prompt", source: "Sign in to continue", maxLength: 30 },
];

const loop = new TranslationLoop(model, 3);
for (const s of strings) {
  const outcome = await loop.translate(s);
  if (outcome.accepted) await saveTranslation(outcome.key, "de-DE", outcome.text);
  else await queueForTranslator(outcome);
  console.info(`${outcome.key}: ${outcome.accepted ? "accepted" : "needs review"} after ${outcome.rounds} round(s)`);
}
```

Two choices in the code matter most. The evaluator runs at temperature zero with a different prompt (and here a different model name) from the generator, which makes its verdicts more consistent and less self-congratulatory. And the loop returns the best candidate, not the last one, because round three is not guaranteed to beat round two.

## When to use

- You have clear evaluation criteria (a style guide, a rubric, tests, a glossary) that a model or code can apply.
- Human feedback on a draft demonstrably improves the result, and a model can give similar feedback.
- First-pass quality is close but not reliable, and the cost of a few extra calls is small relative to the cost of errors.
- Some criteria can be checked deterministically (placeholders, length, compiles, tests pass), giving the loop precise, cheap feedback.
- Typical domains: translation with nuance, writing to a strict style guide, code that must pass tests, and search tasks where the evaluator decides whether more searching is needed.

## When to not use

- You cannot articulate what "better" means. A vague evaluator produces vague feedback and random drift.
- The evaluator is no better at judging than the generator is at producing; you will approve the same mistakes you would have made.
- A deterministic check alone suffices. Use a [Prompt Chaining](../prompt-chaining/) gate with retries; you do not need a model to judge a regular expression.
- Latency is critical and the first draft is usually good enough.
- The output goes straight into an irreversible action. An evaluator reduces errors; it does not replace [Human-in-the-Loop](../human-in-the-loop/) approval for high-stakes decisions.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Catches and fixes errors a single pass misses | Each round adds two calls of cost and latency |
| Feedback is specific, so revisions converge quickly when criteria are clear | Evaluator bias and leniency cap the achievable quality |
| Unresolved issues come with an explanation for human reviewers | Loops can oscillate or stall without improving |
| Mixes cheap code checks with model judgment | Rubric design and evaluator calibration take real effort |
| Evaluator scores double as quality telemetry | Generator may learn to satisfy the evaluator rather than the user |

The central tension is between the evaluator's strictness and the loop's convergence. A strict evaluator raises quality but approves less, spending more rounds and sending more items to people; a lenient one converges fast and lets errors through. Calibrate it the way you would any classifier: collect human-labeled examples, measure how often the evaluator agrees with people, and tune the rubric and threshold until disagreement is acceptable. Research on LLM judges shows measurable biases, such as favoring longer answers or the judge's own style, so check for them explicitly rather than assuming the evaluator is neutral.

## Implementation notes

- **Rubric first.** Write the criteria as numbered, testable statements, share them with both roles, and include examples of pass and fail.
- **Code checks before model checks.** Compile, run tests, validate schemas, and count characters before paying for judgment.
- **Make feedback actionable.** Ask the evaluator for issues phrased as changes ("use Sie instead of du"), not scores alone.
- **Keep the best, not the last.** Track scores per round and return the highest-scoring candidate on budget exhaustion.
- **Bound everything.** Cap rounds (two to four is typical) and total tokens. Stop early if the score stops improving.
- **Separate the evaluator.** Different prompt, temperature zero, and if possible a different model, so it does not simply approve its own style. Share the rubric with the generator, but keep the evaluator's pass threshold in code.
- **Use structured verdicts.** [Structured Output](../structured-output/) keeps verdicts parseable and makes scoring auditable.
- **Evaluate the evaluator.** Periodically sample accepted and rejected outputs for human review, and track agreement over time.

## Known uses

- Anthropic's "Building effective agents" gives literary translation and complex search tasks, where an evaluator decides whether further searches are warranted, as examples of evaluator-optimizer workflows.
- Self-Refine (Madaan et al., 2023) showed that iterating generate, feedback, and refine with the same model improved results across tasks such as dialogue response and code optimization.
- Reflexion (Shinn et al., 2023) has agents store verbal feedback from failed attempts and use it on the next try, improving results on coding and decision-making benchmarks.
- Code generation tools commonly loop on compiler errors and failing tests, a deterministic evaluator driving the same cycle.

## Related patterns

- [Reflection](../reflection-agent/): the self-critique variant, where the generator evaluates its own output.
- [LLM-as-a-Judge](../llm-as-a-judge/): the evaluation technique this pattern runs inside a loop; also covers evaluator biases.
- [Prompt Chaining](../prompt-chaining/): uses code gates between fixed steps; evaluator-optimizer replaces or extends a gate with model judgment.
- [Guardrails](../guardrails/): block policy violations rather than improve the output.
- [Orchestrator-Workers](../orchestrator-workers/): often wraps its synthesis step in an evaluator loop.
- [Human-in-the-Loop](../human-in-the-loop/): the escalation path when the loop cannot converge.
- [Retry](../retry/): repeats an identical request; evaluator-optimizer repeats with new feedback.
- [Structured Output](../structured-output/): keeps verdicts machine-readable.

## References and further reading

- Erik Schluntz and Barry Zhang, "Building effective agents", Anthropic Engineering, December 2024. <https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic, claude-cookbooks repository on GitHub, "patterns/agents" directory, which includes an evaluator-optimizer example. <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Aman Madaan et al., "Self-Refine: Iterative Refinement with Self-Feedback", NeurIPS 2023. <https://arxiv.org/abs/2303.17651>
- Noah Shinn et al., "Reflexion: Language Agents with Verbal Reinforcement Learning", NeurIPS 2023. <https://arxiv.org/abs/2303.11366>
- Lianmin Zheng et al., "Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena", NeurIPS 2023 Datasets and Benchmarks. Documents position, verbosity, and self-enhancement biases in LLM judges. <https://arxiv.org/abs/2306.05685>
- Yilun Du et al., "Improving Factuality and Reasoning in Language Models through Multiagent Debate", 2023. <https://arxiv.org/abs/2305.14325>
- Chip Huyen, *AI Engineering: Building Applications with Foundation Models*, O'Reilly Media, 2025. Covers AI-as-a-judge evaluation.
- Wikipedia, "Hill climbing". <https://en.wikipedia.org/wiki/Hill_climbing>
