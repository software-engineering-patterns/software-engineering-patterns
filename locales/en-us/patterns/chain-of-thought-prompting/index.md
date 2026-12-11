---
title: Chain-of-Thought Prompting
slug: chain-of-thought-prompting
category: ai-and-ml
kind: pattern
summary: Ask a language model to work through intermediate reasoning steps before giving its answer, so multi-step problems get the computation they need.
aliases:
  - CoT
  - Step-by-Step Prompting
  - Scratchpad Prompting
tags:
  - llm
  - prompt-engineering
  - reasoning
related:
  - few-shot-prompting
  - react
  - prompt-chaining
  - sectioning-and-voting
  - structured-output
  - llm-as-a-judge
  - evaluator-optimizer
---

# Chain-of-Thought Prompting

## Summary

Chain-of-thought (CoT) prompting asks a model to write out intermediate reasoning before its final answer, either by showing worked examples that include reasoning or by simply instructing it to think step by step. On problems that need several dependent steps (arithmetic, rule application, planning), this reliably improves accuracy, because each generated step becomes context for the next. You then parse the final answer and decide separately what, if anything, to do with the reasoning.

## Also known as

CoT, Step-by-Step Prompting, Scratchpad Prompting. Many current models have this behavior built in as "extended thinking" or "reasoning" modes, which are a trained form of the same idea.

## Intent

Give a [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) room to decompose a multi-step problem into steps it can get right one at a time, instead of forcing it to jump straight to an answer in a single burst of tokens.

## Problem

Your logistics team uses a model to answer warehouse staff questions about return eligibility. The rules are not hard, but there are several of them: items can be returned within 30 days of delivery; electronics within 15 days; opened software never; orders over $500 need a manager's approval; and holiday purchases between November 15 and December 31 can be returned until January 31.

A staff member asks: "Customer bought headphones on December 3, delivered December 6. Today is January 12. Can they return them?" The model answers "No, the 15-day electronics window has passed." That is wrong: it is a holiday purchase, so the January 31 deadline applies.

The model has every rule in its prompt. What it lacks is room to apply them. Asked for a one-word answer, it must produce "Yes" or "No" as its first token, which means all the rule checking, date arithmetic, and precedence decisions have to happen inside a single forward pass. A transformer does a fixed amount of computation per token; for problems with several dependent steps, that is often not enough. People do not solve this kind of question in their heads either: they write the dates down.

## Context and forces

- **Computation is tied to tokens.** A model that writes more tokens does more computation, and each written step is available as context for later steps.
- **Some tasks are single-step.** Classification of clear cases, lookup, and simple rewriting gain little from reasoning and pay its cost anyway.
- **Reasoning costs tokens and latency.** A few hundred reasoning tokens per request adds up in money and in time to first useful output.
- **Visible reasoning is not necessarily faithful.** Turpin and colleagues (2023) showed that a model's stated reasoning can omit the factors that actually drove its answer.
- **Users usually want answers, not essays.** Reasoning text is often unsuitable to show directly to customers.
- **Downstream code needs a parseable result.** Free-form reasoning followed by an answer has to be split reliably.

## Solution

Prompt the model to produce reasoning first and the answer last, in a shape your code can separate. There are three common forms:

- **Few-shot CoT**: include worked examples whose outputs show the reasoning steps before the answer. This is the form Wei and colleagues (2022) introduced; it combines naturally with [Few-Shot Prompting](../few-shot-prompting/).
- **Zero-shot CoT**: add an instruction such as "Let's think step by step." Kojima and colleagues (2022) showed this simple phrase substantially improves performance on reasoning benchmarks for large models.
- **Structured CoT**: tell the model which steps to take ("first list the applicable rules, then compute the deadline, then compare to today's date") and where to put them, for example inside `<reasoning>` tags followed by an `<answer>` tag.

For models with built-in reasoning modes, you usually turn the mode on and set a budget instead of prompting for steps; the model's trained reasoning tends to be better than prompted reasoning. The surrounding design (separate reasoning from answer, validate the answer, decide what to show) stays the same.

A useful extension is **self-consistency** (Wang and colleagues, 2023): sample several independent chains at a nonzero temperature and take the majority answer. Different chains make different mistakes, and the correct answer tends to be the one most paths reach. This is a specific case of [Sectioning and Voting](../sectioning-and-voting/).

The participants are:

- **Instruction or examples** that elicit step-by-step reasoning.
- **Output contract**: delimiters or a schema that separate reasoning from the final answer.
- **Parser** that extracts and validates the final answer.
- **Optional aggregator** that samples several chains and votes.
- **Reasoning sink**: a log, a debug view, or nowhere. Reasoning is diagnostic, not a product feature, unless you design it to be one.

## Structure

```mermaid
flowchart LR
    Q[Question and rules] --> P[Prompt: reason in tags, then answer]
    P --> M1[LLM sample 1]
    P --> M2[LLM sample 2]
    P --> M3[LLM sample 3]
    M1 --> X[Parse answer]
    M2 --> X
    M3 --> X
    X --> V[Majority vote]
    V --> A[Final answer to user]
    X -. reasoning .-> L[(Debug log)]
```

The prompt asks for reasoning first and a tagged answer last. With a single sample, you parse the answer and return it. With self-consistency, as shown, you draw several samples in parallel, parse each answer, and return the majority. The reasoning goes to a log, where it helps you debug wrong answers and refine the rules, not to the user.

## Example

A return-eligibility checker that asks for structured reasoning, extracts a typed answer, and optionally votes across several samples.

```typescript
interface ChatModel {
  complete(args: { system: string; user: string; temperature: number; maxTokens: number }): Promise<string>;
}

type Eligibility = "eligible" | "needs-manager-approval" | "not-eligible";

interface EligibilityAnswer {
  decision: Eligibility;
  deadline: string | null; // ISO date
  reasoning: string;
}

const SYSTEM = `You decide whether an item can be returned, using these rules:
1. Standard items: returnable within 30 days of delivery.
2. Electronics: returnable within 15 days of delivery.
3. Opened software: never returnable.
4. Purchases made between November 15 and December 31: returnable until January 31 of the next year, if that is later than the normal deadline.
5. Orders over $500: eligible returns need manager approval.

Work through the problem inside <reasoning> tags:
- List the facts: category, purchase date, delivery date, today's date, order total, opened or not.
- List which rules apply and which take precedence.
- Compute the deadline and compare it with today's date.
Then give the result inside <answer> tags as: decision=<eligible|needs-manager-approval|not-eligible>; deadline=<YYYY-MM-DD or none>`;

const DECISIONS: readonly Eligibility[] = ["eligible", "needs-manager-approval", "not-eligible"];

function parse(raw: string): EligibilityAnswer {
  const reasoning = raw.match(/<reasoning>([\s\S]*?)<\/reasoning>/)?.[1]?.trim() ?? "";
  const answer = raw.match(/<answer>([\s\S]*?)<\/answer>/)?.[1] ?? "";
  const decision = answer.match(/decision=([a-z-]+)/)?.[1];
  const deadline = answer.match(/deadline=(\d{4}-\d{2}-\d{2}|none)/)?.[1];
  if (!decision || !DECISIONS.includes(decision as Eligibility) || !deadline) {
    throw new Error(`Unparseable answer: ${answer || raw.slice(-200)}`);
  }
  return { decision: decision as Eligibility, deadline: deadline === "none" ? null : deadline, reasoning };
}

export class ReturnEligibility {
  constructor(
    private readonly model: ChatModel,
    private readonly logReasoning: (question: string, reasoning: string) => void,
  ) {}

  async check(question: string, today: string, samples = 1): Promise<EligibilityAnswer> {
    const user = `Today is ${today}.\n${question}`;
    const temperature = samples > 1 ? 0.7 : 0;
    const settled = await Promise.allSettled(
      Array.from({ length: samples }, () =>
        this.model.complete({ system: SYSTEM, user, temperature, maxTokens: 800 }).then(parse),
      ),
    );
    const answers = settled.flatMap((s) => (s.status === "fulfilled" ? [s.value] : []));
    if (answers.length === 0) throw new Error("No parseable answers from the model");

    // Self-consistency: majority vote on decision and deadline together.
    const tally = new Map<string, EligibilityAnswer[]>();
    for (const a of answers) {
      const key = `${a.decision}|${a.deadline}`;
      tally.set(key, [...(tally.get(key) ?? []), a]);
    }
    const winner = [...tally.values()].sort((x, y) => y.length - x.length)[0][0];
    this.logReasoning(question, winner.reasoning);
    return winner;
  }
}

// Usage
declare const model: ChatModel;
const checker = new ReturnEligibility(model, (q, r) => console.debug({ q, reasoning: r }));

const result = await checker.check(
  "Wireless headphones (electronics), unopened, $129. Purchased 2026-12-03, delivered 2026-12-06. Can the customer return them?",
  "2027-01-12",
  3,
);
console.log(result.decision, result.deadline); // eligible 2027-01-31
```

The structured instruction names the steps the team itself would take, which makes reasoning both more accurate and easier to audit. The answer has a strict, tagged format so parsing never depends on the reasoning text. The caller chooses between one deterministic sample and a vote across three, trading cost for reliability per call site. And the user sees the decision and the deadline, never the scratch work.

Date arithmetic is a good candidate to remove from the model entirely: give it a tool that computes the deadline (see [Tool Use](../tool-use/)) and let reasoning decide which rule applies. Chain-of-thought improves a model's arithmetic; it does not make it a calculator.

## When to use

- The task needs several dependent steps: applying multiple rules, arithmetic, comparing dates, planning, multi-hop questions.
- Accuracy matters more than a few hundred milliseconds and a few hundred tokens.
- You need to debug wrong answers; reasoning often shows exactly which rule or fact the model misapplied.
- You are building an evaluator, and a short rationale before the verdict improves consistency (see [LLM-as-a-Judge](../llm-as-a-judge/)).
- You want self-consistency voting on a high-value decision.

## When to not use

- The task is a single-step lookup, extraction, or classification of clear cases. Reasoning adds cost with little gain.
- The model has a built-in reasoning mode. Turn that on instead of prompting for steps, and avoid prescribing steps that conflict with its trained approach.
- Latency is critical, as in autocomplete or real-time chat where the first token must arrive immediately.
- You intend to show reasoning to users as an explanation of the decision. Stated reasoning can be unfaithful; build explanations from verifiable facts instead.
- The steps are known and fixed. Encode them as separate calls in a [Prompt Chain](../prompt-chaining/) or as plain code, which you can test step by step.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Large accuracy gains on multi-step problems | More output tokens: higher cost and latency |
| Reasoning traces help you debug and improve prompts | Traces can be unfaithful to what actually drove the answer |
| Simple to add, often a single instruction | Small gains or even losses on simple tasks |
| Combines with voting for further reliability | Answer extraction needs a strict output contract |
| Works with any capable model, no training required | Reasoning text may contain content unsuitable to show users |

The central tension is between thinking time and cost. More reasoning tokens buy accuracy on hard problems and waste money on easy ones. Route deliberately: apply chain-of-thought, or a higher reasoning budget, to the requests that need it, and let easy requests go straight to the answer. Measure the accuracy difference on your own evaluation set, because benchmark gains do not always transfer to your task.

## Implementation notes

- **Answer last.** If the model writes its answer before the reasoning, the reasoning becomes a rationalization of an answer already committed to.
- **Separate reasoning from answer structurally.** Use tags, or a [Structured Output](../structured-output/) schema with a `reasoning` field placed before the `answer` field. Order matters: the model generates fields in sequence.
- **Do not trust traces as explanations.** Lanham and colleagues (2023) and Turpin and colleagues (2023) found cases where models' final answers did not depend on their stated reasoning. Use traces for debugging, not for compliance evidence.
- **Keep reasoning out of the user's view by default.** It may quote internal rules, include dead ends, or simply confuse.
- **Budget tokens.** Set a maximum and handle truncated outputs where the answer tag never arrives.
- **Mind the temperature.** Use zero for a single deterministic chain; use a moderate temperature when sampling chains for self-consistency, or every sample will be the same.
- **Consider structured search for hard problems.** Tree of Thoughts (Yao and colleagues, 2023) explores and backtracks over multiple reasoning paths, at much higher cost.

## Known uses

- Wei and colleagues (2022) introduced the technique and showed large gains on arithmetic, commonsense, and symbolic reasoning benchmarks.
- "Large Language Models are Zero-Shot Reasoners" popularized the "Let's think step by step" trigger phrase.
- Major model vendors ship reasoning modes (extended thinking, reasoning effort settings) that train this behavior into the model.
- Vendor prompting guides, including Anthropic's, recommend letting the model think before answering on complex tasks.
- ReAct interleaves chain-of-thought with tool calls, and is the basis of many agent frameworks.

## Related patterns

- [Few-Shot Prompting](../few-shot-prompting/): worked examples with reasoning were the original way to elicit chain-of-thought.
- [ReAct](../react/): alternates reasoning steps with actions and observations; CoT alone reasons without acting.
- [Prompt Chaining](../prompt-chaining/): splits reasoning across separate calls you control, rather than one call that reasons internally.
- [Sectioning and Voting](../sectioning-and-voting/): self-consistency is voting over sampled reasoning chains.
- [Structured Output](../structured-output/): gives the final answer a strict shape that code can rely on.
- [LLM-as-a-Judge](../llm-as-a-judge/): judges typically reason briefly before their verdict.
- [Evaluator-Optimizer](../evaluator-optimizer/): adds an external critic, where CoT relies on the model's own single pass.

## References and further reading

- Jason Wei and others, "Chain-of-Thought Prompting Elicits Reasoning in Large Language Models", NeurIPS 2022. <https://arxiv.org/abs/2201.11903>
- Takeshi Kojima, Shixiang Shane Gu, Machel Reid, Yutaka Matsuo, and Yusuke Iwasawa, "Large Language Models are Zero-Shot Reasoners", NeurIPS 2022. <https://arxiv.org/abs/2205.11916>
- Xuezhi Wang and others, "Self-Consistency Improves Chain of Thought Reasoning in Language Models", ICLR 2023. <https://arxiv.org/abs/2203.11171>
- Maxwell Nye and others, "Show Your Work: Scratchpads for Intermediate Computation with Language Models", 2021. <https://arxiv.org/abs/2112.00114>
- Shunyu Yao and others, "Tree of Thoughts: Deliberate Problem Solving with Large Language Models", NeurIPS 2023. <https://arxiv.org/abs/2305.10601>
- Miles Turpin, Julian Michael, Ethan Perez, and Samuel R. Bowman, "Language Models Don't Always Say What They Think: Unfaithful Explanations in Chain-of-Thought Prompting", NeurIPS 2023. <https://arxiv.org/abs/2305.04388>
- Tamera Lanham and others, "Measuring Faithfulness in Chain-of-Thought Reasoning", Anthropic, 2023. <https://arxiv.org/abs/2307.13702>
- Anthropic, "Prompting best practices", Claude documentation. <https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices>
- Wikipedia, "Chain-of-thought prompting". <https://en.wikipedia.org/wiki/Chain-of-thought_prompting>
