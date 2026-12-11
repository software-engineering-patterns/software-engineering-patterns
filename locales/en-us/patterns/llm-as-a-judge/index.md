---
title: LLM-as-a-Judge
slug: llm-as-a-judge
category: ai-and-ml
kind: pattern
summary: Use a language model, guided by a rubric, to grade or compare outputs from an AI system so you can evaluate quality at a scale human review cannot reach.
aliases:
  - Model-Graded Evaluation
  - AI Judge
  - LLM Evaluator
tags:
  - llm
  - evaluation
  - testing
  - quality
related:
  - evaluator-optimizer
  - human-in-the-loop
  - guardrails
  - continued-model-evaluation
  - structured-output
  - chain-of-thought-prompting
  - a-b-testing
  - reflection-agent
---

# LLM-as-a-Judge

## Summary

LLM-as-a-Judge uses a [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) to evaluate the output of another model, or of the same one, against a written rubric. The judge scores a single answer, picks the better of two, or checks a specific property such as faithfulness to sources. Once you have shown that it agrees with human raters often enough, it lets you evaluate thousands of outputs per hour for the cost of API calls.

## Also known as

Model-Graded Evaluation, AI Judge, LLM Evaluator. When several judge models vote, the result is sometimes called a jury or panel.

## Intent

Provide fast, cheap, repeatable quality measurements for open-ended model output, where exact-match tests do not work and human review is too slow or expensive to run on every change.

## Problem

Your team maintains a support assistant that summarizes customer tickets for agents. You want to switch to a cheaper model, and you have rewritten the prompt. Did quality go up or down?

Unit tests cannot tell you. There is no single correct summary, so you cannot compare strings. Classic overlap metrics from [machine translation evaluation](https://en.wikipedia.org/wiki/Evaluation_of_machine_translation), such as BLEU (Bilingual Evaluation Understudy) and ROUGE (Recall-Oriented Understudy for Gisting Evaluation), reward word overlap with a reference, which correlates poorly with whether a summary is useful. Human review works: two support leads spent a day rating 150 summaries last quarter. But you change the prompt weekly, and a day of senior time per change is not sustainable. So in practice, changes ship on vibes: someone reads ten outputs, they look fine, and the regression shows up a month later in agent complaints.

You need an evaluator that understands language well enough to judge usefulness, follows explicit criteria, runs in minutes, and costs dollars rather than days.

## Context and forces

- **Open-ended outputs have no single right answer.** Quality is a judgment about correctness, completeness, tone, and usefulness.
- **Human judgment is the gold standard and the bottleneck.** It is slow, costly, inconsistent between raters, and hard to repeat on every commit.
- **Strong models judge reasonably well.** Zheng and colleagues (2023) found that strong LLM judges agreed with human preferences about as often as humans agreed with each other on their benchmark.
- **Judges have biases.** They favor the first answer shown (position bias), longer answers (verbosity bias), and sometimes their own outputs (self-preference).
- **Scores drift.** A judge model upgrade or a prompt tweak can shift every score, invalidating comparisons with last month.
- **Cost still matters.** Judging is cheaper than humans, but a strong judge on every production request can cost more than the system it judges.

## Solution

Write down what "good" means as an explicit rubric, give it to a capable model along with the input and the output to evaluate, and ask for a structured verdict with a short justification. Then validate the judge against human labels before trusting it, and keep checking.

There are three main modes:

- **Pointwise grading**: score one output on a scale or pass/fail per criterion. Simple, and easy to track over time, but absolute scales drift.
- **Pairwise comparison**: show two outputs and ask which is better. More reliable for comparing two prompts or models, and the basis of Chatbot Arena style rankings.
- **Reference-guided grading**: provide a known-good answer or source documents and ask whether the output agrees with them. Best for factual tasks and for checking that a [retrieval-augmented](../retrieval-augmented-generation/) answer stays faithful to its sources.

The participants are:

- **System under test**: the model, prompt, or pipeline producing outputs.
- **Evaluation set**: representative inputs, ideally drawn from production traffic, with edge cases added deliberately.
- **Rubric**: specific, observable criteria ("mentions the order number", "states the customer's requested outcome") rather than vague ones ("is helpful").
- **Judge**: a model prompted with the rubric that returns a [structured](../structured-output/) verdict.
- **Calibration set**: a few hundred examples labeled by people, used to measure how well the judge agrees with them.
- **Aggregator**: turns individual verdicts into a metric with uncertainty: win rate, pass rate, confidence interval.

## Structure

```mermaid
flowchart TD
    E[Evaluation set] --> A[System A output]
    E --> B[System B output]
    A --> J1[Judge: A first, B second]
    B --> J1
    A --> J2[Judge: B first, A second]
    B --> J2
    R[Rubric] --> J1
    R --> J2
    J1 --> C{Verdicts agree?}
    J2 --> C
    C -- yes --> W[Record winner]
    C -- no --> T[Record tie]
    W --> M[Win rate and interval]
    T --> M
    H[Human-labeled calibration set] -.-> K[Agreement check]
    K -.-> J1
```

For each input in the evaluation set, both systems produce outputs. The judge compares them twice with the order swapped, which cancels position bias: if the judge prefers A both times, A wins; if its preference flips with the order, the comparison counts as a tie. Verdicts are aggregated into a win rate. Separately, the judge's agreement with human labels on a calibration set tells you whether to trust the numbers at all.

## Example

A pairwise judge for ticket summaries, with order swapping, structured verdicts, and a calibration check against human labels using [Cohen's kappa](https://en.wikipedia.org/wiki/Cohen%27s_kappa), which measures agreement beyond chance.

```typescript
interface Ticket {
  id: string;
  text: string;
}

type Choice = "A" | "B" | "tie";

interface JudgeVerdict {
  reasoning: string; // short, produced before the choice
  winner: Choice;
}

// Any client that returns JSON matching the schema; see Structured Output.
type CompleteJson = <T>(args: { system: string; user: string; schema: object }) => Promise<T>;

const RUBRIC = `You are grading summaries of customer support tickets for support agents.
A better summary:
1. States the customer's problem and the outcome they want.
2. Includes order numbers, product names, and dates that appear in the ticket.
3. Contains nothing that is not supported by the ticket.
4. Is short enough to read in ten seconds. Do not prefer a summary just because it is longer.
Think briefly about each criterion, then choose the better summary, or "tie" if neither is clearly better.`;

const verdictSchema = {
  type: "object",
  properties: {
    reasoning: { type: "string" },
    winner: { type: "string", enum: ["A", "B", "tie"] },
  },
  required: ["reasoning", "winner"],
  additionalProperties: false,
};

export class PairwiseJudge {
  constructor(private readonly complete: CompleteJson) {}

  private ask(ticket: Ticket, first: string, second: string): Promise<JudgeVerdict> {
    return this.complete<JudgeVerdict>({
      system: RUBRIC,
      user: `<ticket>\n${ticket.text}\n</ticket>\n<summary_a>\n${first}\n</summary_a>\n<summary_b>\n${second}\n</summary_b>`,
      schema: verdictSchema,
    });
  }

  // Judge twice with positions swapped; only a consistent preference counts.
  async compare(ticket: Ticket, baseline: string, candidate: string): Promise<"baseline" | "candidate" | "tie"> {
    const [forward, reversed] = await Promise.all([
      this.ask(ticket, baseline, candidate),
      this.ask(ticket, candidate, baseline),
    ]);
    if (forward.winner === "A" && reversed.winner === "B") return "baseline";
    if (forward.winner === "B" && reversed.winner === "A") return "candidate";
    return "tie";
  }
}

export async function winRate(
  judge: PairwiseJudge,
  cases: { ticket: Ticket; baseline: string; candidate: string }[],
): Promise<{ candidateWinRate: number; ties: number; n: number }> {
  const results = await Promise.all(cases.map((c) => judge.compare(c.ticket, c.baseline, c.candidate)));
  const wins = results.filter((r) => r === "candidate").length;
  const losses = results.filter((r) => r === "baseline").length;
  const decided = wins + losses;
  return { candidateWinRate: decided ? wins / decided : 0.5, ties: results.length - decided, n: results.length };
}

// Agreement between judge and human labels, corrected for chance.
export function cohensKappa<T extends string>(judge: T[], human: T[]): number {
  if (judge.length !== human.length || judge.length === 0) throw new Error("label arrays must match and be non-empty");
  const n = judge.length;
  const labels = [...new Set([...judge, ...human])];
  const observed = judge.filter((label, i) => label === human[i]).length / n;
  const expected = labels.reduce((sum, label) => {
    const pJudge = judge.filter((x) => x === label).length / n;
    const pHuman = human.filter((x) => x === label).length / n;
    return sum + pJudge * pHuman;
  }, 0);
  return expected === 1 ? 1 : (observed - expected) / (1 - expected);
}

// Usage in a CI job that gates prompt changes.
declare const completeJson: CompleteJson;
declare function loadCalibrationSet(): Promise<{ ticket: Ticket; baseline: string; candidate: string; humanPick: "baseline" | "candidate" | "tie" }[]>;
declare function loadRegressionCases(): Promise<{ ticket: Ticket; baseline: string; candidate: string }[]>;

const judge = new PairwiseJudge(completeJson);

const calibration = await loadCalibrationSet();
const judgePicks = await Promise.all(calibration.map((c) => judge.compare(c.ticket, c.baseline, c.candidate)));
const kappa = cohensKappa(judgePicks, calibration.map((c) => c.humanPick));
if (kappa < 0.6) throw new Error(`Judge agreement with humans too low (kappa ${kappa.toFixed(2)}); fix the rubric first`);

const result = await winRate(judge, await loadRegressionCases());
console.log(`Candidate wins ${(result.candidateWinRate * 100).toFixed(1)}% of decided comparisons (${result.ties} ties, n=${result.n})`);
```

The judge produces a short reasoning field before its choice, a light form of [Chain-of-Thought Prompting](../chain-of-thought-prompting/) that tends to improve verdicts and gives you something to read when you disagree with it. The rubric explicitly tells the judge not to reward length. The calibration step refuses to report a win rate from a judge that does not agree with your people, which is the single most important safeguard in the whole pattern. The 0.6 threshold is a team choice, not a universal constant.

## When to use

- You iterate on prompts, models, or retrieval settings and need a regression signal on every change.
- Outputs are open-ended text where exact-match or overlap metrics miss what matters.
- You want to monitor production quality by sampling live traffic, as part of [Continued Model Evaluation](../continued-model-evaluation/).
- You need to triage: let the judge flag likely failures so human reviewers spend time only on those.
- You are running an [A/B test](../a-b-testing/) and want an offline quality estimate before exposing users.

## When to not use

- The task has a checkable answer: code that must pass tests, extracted fields with known values, a math result. Use deterministic checks; they are cheaper and exact.
- You have not validated the judge against human labels. An unvalidated judge produces confident numbers that may mean nothing.
- The judgment requires expertise or context the judge lacks, such as medical correctness or your company's unwritten conventions. Use expert review, possibly with judge-based triage.
- As an inline safety gate on every request. Use [Guardrails](../guardrails/), which are built for latency, and keep judges for evaluation.
- As the final authority on high-stakes outcomes. Keep [Human-in-the-Loop](../human-in-the-loop/) review where errors are costly.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Evaluates thousands of outputs in minutes for modest cost | Biased toward position, length, and its own style unless you control for it |
| Handles open-ended outputs that string metrics cannot | Needs human-labeled calibration data to be trustworthy |
| Repeatable: same rubric, same judge, comparable runs | Scores shift when the judge model or rubric changes |
| Rubric makes quality criteria explicit and reviewable | Can be gamed: optimizing hard against a judge finds its blind spots |
| Justifications help you debug failures | Weak at judging tasks harder than the judge itself can solve |

The central tension is between scale and validity. A judge lets you measure far more than people can, but what it measures is its own approximation of quality. Keep that approximation honest: pin the judge model version, version the rubric, measure agreement with humans whenever either changes, and keep a small, regular stream of human review even after the judge is trusted. Treat the judge like any other measuring instrument that needs periodic calibration.

## Implementation notes

- **Prefer pairwise for comparisons, pointwise for monitoring.** Pairwise verdicts are more stable for "is B better than A?"; pointwise pass/fail per criterion is easier to track over time.
- **Use binary or small scales.** "Does the summary include the order number? yes/no" is more reliable than "rate completeness from 1 to 10".
- **Swap positions and count flips as ties.** Wang and colleagues (2023) showed that simply reordering candidates can change which one a judge prefers.
- **Use a different, preferably stronger, model as judge.** Self-judging inflates scores. A panel of smaller, diverse models can match one large judge at lower cost (Verga and colleagues, 2024).
- **Report uncertainty.** A 54 percent win rate on 80 comparisons is noise. Compute a confidence interval and size your evaluation set accordingly.
- **Read the disagreements.** Cases where the judge and humans disagree are where the rubric is ambiguous. Fix the rubric, not the labels.
- **Keep judge prompts out of the training loop.** If the system under test is tuned against the same judge, you will overfit to it.

## Known uses

- MT-Bench and Chatbot Arena, introduced by Zheng and colleagues, use strong LLMs to grade multi-turn conversations alongside crowdsourced human votes.
- G-Eval uses an LLM with chain-of-thought and form-filling to score summarization and dialogue quality.
- Prometheus is an open model trained specifically to act as a rubric-following evaluator.
- Constitutional AI uses model-generated feedback against written principles during training, an early large-scale use of AI judgment in place of human labels.
- Open-source evaluation frameworks, such as OpenAI Evals, Ragas, and promptfoo, ship model-graded evaluators.

## Related patterns

- [Evaluator-Optimizer](../evaluator-optimizer/): puts a judge inside a generation loop so its feedback drives revisions; LLM-as-a-Judge on its own only measures.
- [Reflection](../reflection-agent/): a model critiques its own work; a judge is usually a separate model with a fixed rubric.
- [Human-in-the-Loop](../human-in-the-loop/): human review is the ground truth that calibrates the judge.
- [Guardrails](../guardrails/): runtime enforcement; judges are for offline or sampled evaluation.
- [Continued Model Evaluation](../continued-model-evaluation/): judges supply quality metrics for ongoing monitoring.
- [Structured Output](../structured-output/): makes verdicts machine-readable and reliably parseable.
- [Chain-of-Thought Prompting](../chain-of-thought-prompting/): a brief rationale before the verdict tends to improve judge accuracy.
- [A/B Testing](../a-b-testing/): judges give an offline estimate before an online experiment.

## References and further reading

- Lianmin Zheng and others, "Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena", NeurIPS 2023 Datasets and Benchmarks Track. <https://arxiv.org/abs/2306.05685>
- Yang Liu and others, "G-Eval: NLG Evaluation using GPT-4 with Better Human Alignment", EMNLP 2023. <https://arxiv.org/abs/2303.16634>
- Seungone Kim and others, "Prometheus: Inducing Fine-grained Evaluation Capability in Language Models", ICLR 2024. <https://arxiv.org/abs/2310.08491>
- Peiyi Wang and others, "Large Language Models are not Fair Evaluators", 2023. <https://arxiv.org/abs/2305.17926>
- Pat Verga and others, "Replacing Judges with Juries: Evaluating LLM Generations with a Panel of Diverse Models", 2024. <https://arxiv.org/abs/2404.18796>
- Yuntao Bai and others, "Constitutional AI: Harmlessness from AI Feedback", Anthropic, 2022. <https://arxiv.org/abs/2212.08073>
- Hamel Husain, "Using LLM-as-a-Judge For Evaluation: A Complete Guide", 2024. <https://hamel.dev/blog/posts/llm-judge/>
- Wikipedia, "Inter-rater reliability". <https://en.wikipedia.org/wiki/Inter-rater_reliability>
