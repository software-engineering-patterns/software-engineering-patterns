---
title: Prompt Chaining
slug: prompt-chaining
category: ai-and-ml
kind: pattern
summary: Split a task into a fixed sequence of LLM calls, where each call works on the previous call's output and code checks the result between steps.
aliases:
  - LLM Chain
  - Prompt Pipeline
  - Sequential Workflow
tags:
  - llm
  - workflows
  - pipelines
  - decomposition
related:
  - augmented-llm
  - pipes-and-filters
  - llm-routing
  - orchestrator-workers
  - evaluator-optimizer
  - structured-output
  - guardrails
  - chain-of-thought-prompting
---

# Prompt Chaining

## Summary

Prompt chaining decomposes a task into a fixed series of steps, each handled by its own language model call, with each call consuming the output of the one before. Between steps, ordinary code can check the intermediate result (a "gate") and stop, retry, or branch. You trade a little latency for higher accuracy, because each call does one narrow job the model is good at.

## Also known as

LLM Chain, Prompt Pipeline, Sequential Workflow. Microsoft's agent orchestration guidance calls the multi-agent version "sequential orchestration".

## Intent

Get reliable results on a multistep task by giving the model one well-scoped subtask at a time, and by inserting programmatic checks where a mistake in an early step would ruin everything downstream.

## Problem

Your marketplace lets sellers upload a few photos and a rough note ("blue merino sweater, size M, worn twice, small pull on left sleeve"). You want a finished product listing: structured attributes for search filters, a compliant title, a friendly description, and versions in English and Spanish.

The first attempt is one large prompt: "Extract attributes, write a title under 80 characters, write a description that mentions defects, follow our banned-words list, and output English and Spanish as JSON." It mostly works. Then the reports arrive. Some titles exceed 80 characters. Some descriptions omit the defect, which is a legal problem for used goods. The Spanish sometimes translates the brand name. When something goes wrong you cannot tell which instruction the model dropped, and every fix to the prompt breaks something else.

The model is not failing because the task is beyond it. It is failing because one call is juggling a dozen instructions, and attention spread across all of them is thinner on each.

## Context and forces

- **Narrow prompts are more accurate.** A model asked to do one thing follows instructions better than one asked to do six.
- **Some steps are checkable by code.** Length limits, required fields, and banned words do not need a model to verify.
- **Errors compound.** A wrong attribute extracted in step one poisons the title, the description, and the translation.
- **Latency and cost add up.** Each extra call adds a round trip and tokens.
- **Debuggability matters.** When output is wrong, you want to see exactly which step produced the mistake.
- **The steps are known in advance.** For this kind of task, you can write the sequence down before you see the input.

## Solution

Write the task as a [pipeline](https://en.wikipedia.org/wiki/Pipeline_(software)) of model calls. Each step has its own prompt, its own input and output types, and, where useful, a gate that checks the output before the next step runs.

The participants are:

- **Steps**: individual model calls, each with a focused prompt. A step can be an [Augmented LLM](../augmented-llm/) with its own tools or retrieval.
- **Gates**: deterministic checks between steps (schema validation, length checks, required content). A gate can pass, fail, or ask the previous step to try again with feedback.
- **Chain runner**: the code that executes steps in order, applies gates, records each intermediate output, and handles failure.
- **Context**: the typed data passed from one step to the next. Keep it explicit; each step should receive only what it needs.

The sequence is fixed by you, not chosen by the model. That is what separates prompt chaining from [Orchestrator-Workers](../orchestrator-workers/), where a model decides the subtasks at run time, and from [LLM Routing](../llm-routing/), where a model picks one of several paths. A chain may contain a router as one of its steps, but the chain itself is a straight line.

Prompt chaining applies the general [Pipes and Filters](../pipes-and-filters/) style to model calls. The difference is what the filters are: probabilistic components whose outputs need checking, which is why gates are a first-class part of the pattern rather than an afterthought.

## Structure

```mermaid
flowchart LR
    In[Seller notes] --> S1[Extract attributes]
    S1 --> G1{Gate: schema valid?}
    G1 -- no --> S1
    G1 -- yes --> S2[Write title and description]
    S2 --> G2{Gate: length, defects, banned words}
    G2 -- no --> S2
    G2 -- yes --> S3[Translate]
    S3 --> Out[Listing]
    G1 -- retries exhausted --> F[Flag for human review]
    G2 -- retries exhausted --> F
```

The runner calls the extraction step, validates the result against a schema, and loops back with the validation error if it fails. The copywriting step receives only the validated attributes, and its gate checks hard rules in code. The translation step receives finished English text. If any gate keeps failing after a few attempts, the item goes to a person instead of being published.

## Example

The example builds a listing in three steps with two gates. Each step is a small function; the runner handles retries and keeps a trace.

```typescript
interface ModelClient {
  complete(req: { system: string; prompt: string; json?: boolean }): Promise<string>;
}

interface Attributes {
  category: string;
  brand: string | null;
  color: string;
  size: string | null;
  material: string | null;
  condition: "new" | "like-new" | "good" | "fair";
  defects: string[];
}

interface Copy { title: string; description: string }
interface Listing { attributes: Attributes; en: Copy; es: Copy }

class GateError extends Error {}

type Gate<T> = (value: T) => void; // throws GateError with a message the model can act on

interface TraceEntry { step: string; attempt: number; output: string; error?: string }

async function runStep<T>(
  name: string,
  trace: TraceEntry[],
  call: (feedback: string | null) => Promise<string>,
  parse: (raw: string) => T,
  gate: Gate<T>,
  maxAttempts = 3,
): Promise<T> {
  let feedback: string | null = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const raw = await call(feedback);
    try {
      const value = parse(raw);
      gate(value);
      trace.push({ step: name, attempt, output: raw });
      return value;
    } catch (error) {
      feedback = error instanceof Error ? error.message : String(error);
      trace.push({ step: name, attempt, output: raw, error: feedback });
    }
  }
  throw new GateError(`Step "${name}" failed after ${maxAttempts} attempts: ${feedback}`);
}

const CONDITIONS = ["new", "like-new", "good", "fair"] as const;
const BANNED = [/\bauthentic\b/i, /\bguaranteed\b/i, /\bbest price\b/i];

const attributesGate: Gate<Attributes> = (a) => {
  if (!a.category || !a.color) throw new GateError("category and color are required");
  if (!CONDITIONS.includes(a.condition)) throw new GateError(`condition must be one of ${CONDITIONS.join(", ")}`);
  if (!Array.isArray(a.defects)) throw new GateError("defects must be an array, possibly empty");
};

const copyGate = (attributes: Attributes): Gate<Copy> => (c) => {
  if (c.title.length > 80) throw new GateError(`title is ${c.title.length} characters; maximum is 80`);
  for (const defect of attributes.defects) {
    const keyword = defect.split(" ").at(-1) ?? defect;
    if (!c.description.toLowerCase().includes(keyword.toLowerCase())) {
      throw new GateError(`description must mention the defect "${defect}"`);
    }
  }
  const banned = BANNED.find((re) => re.test(c.title) || re.test(c.description));
  if (banned) throw new GateError(`remove the phrase matching ${banned}`);
};

const withFeedback = (prompt: string, feedback: string | null) =>
  feedback ? `${prompt}\n\nYour previous answer was rejected: ${feedback}. Fix that and answer again.` : prompt;

export async function buildListing(model: ModelClient, sellerNotes: string): Promise<{ listing: Listing; trace: TraceEntry[] }> {
  const trace: TraceEntry[] = [];

  const attributes = await runStep(
    "extract",
    trace,
    (fb) => model.complete({
      system: "Extract product attributes from seller notes. Reply with JSON only. Use null when unknown.",
      prompt: withFeedback(`Seller notes:\n${sellerNotes}`, fb),
      json: true,
    }),
    (raw) => JSON.parse(raw) as Attributes,
    attributesGate,
  );

  const en = await runStep(
    "copywrite",
    trace,
    (fb) => model.complete({
      system: "Write a marketplace title (max 80 characters) and a two-paragraph description. Mention every defect plainly. Reply as JSON {title, description}.",
      prompt: withFeedback(`Attributes:\n${JSON.stringify(attributes)}`, fb),
      json: true,
    }),
    (raw) => JSON.parse(raw) as Copy,
    copyGate(attributes),
  );

  const es = await runStep(
    "translate",
    trace,
    (fb) => model.complete({
      system: "Translate this listing to Latin American Spanish. Keep brand names unchanged. Reply as JSON {title, description}.",
      prompt: withFeedback(JSON.stringify(en), fb),
      json: true,
    }),
    (raw) => JSON.parse(raw) as Copy,
    (c) => {
      if (c.title.length > 80) throw new GateError("title over 80 characters");
      if (attributes.brand && !c.title.includes(attributes.brand)) throw new GateError(`keep the brand "${attributes.brand}" unchanged`);
    },
  );

  return { listing: { attributes, en, es }, trace };
}
```

Using it is ordinary application code. A gate failure becomes a review task rather than a bad listing.

```typescript
declare const model: ModelClient;
declare function publish(listing: Listing): Promise<void>;
declare function sendToReview(notes: string, reason: string): Promise<void>;

const notes = "Blue Patagonia merino sweater, size M, worn twice, small pull on left sleeve";
try {
  const { listing, trace } = await buildListing(model, notes);
  console.info(`built listing in ${trace.length} model calls`);
  await publish(listing);
} catch (error) {
  if (error instanceof GateError) await sendToReview(notes, error.message);
  else throw error;
}
```

Notice that the copywriting step never sees the raw seller notes, only validated attributes. That isolation is deliberate: it stops the model from reintroducing unverified claims, and it means a bug in the description is always traceable to either the attributes or the copywriting prompt.

## When to use

- The task decomposes cleanly into a known, fixed sequence of subtasks (outline, then draft, then edit).
- One-shot prompts are dropping instructions, and each instruction would be easy on its own.
- Intermediate results can be checked cheaply in code, so you can catch errors early.
- You need to audit or debug output and want to see where in the process a mistake entered.
- Different steps benefit from different models, temperatures, or tools (a small model for extraction, a stronger model for writing).

## When to not use

- A single call already meets your quality bar. Extra steps only add latency and cost.
- The subtasks cannot be known in advance and depend on the input. Use [Orchestrator-Workers](../orchestrator-workers/).
- The subtasks are independent of one another. Run them in parallel with [Sectioning and Voting](../sectioning-and-voting/) instead of in sequence.
- The steps need tight back-and-forth with information flowing both ways. A chain flows forward only; consider an [Evaluator-Optimizer](../evaluator-optimizer/) loop or an agent.
- Interactive latency is critical and every step must happen on the user's request path.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Each call has a narrow job, which improves instruction following | Total latency is the sum of every step |
| Gates catch errors before they compound | More prompts to write, version, and evaluate |
| Intermediate outputs make failures easy to locate | Information lost in an early step cannot be recovered later |
| Steps can use different models and settings | Over-splitting removes context a step needs to do its job well |
| Deterministic control flow is easy to test and reason about | Rigid sequence cannot adapt to unusual inputs |

The central tension is between decomposition and context. Each split makes a step easier and more checkable, and it narrows what that step can see. Split at points where the intermediate output is a natural, checkable artifact (structured attributes, an outline, a draft), and pass forward everything the next step genuinely needs. If you find yourself passing the original input to every step "just in case", the chain may be split in the wrong place.

## Implementation notes

- **Type the boundaries.** Use [Structured Output](../structured-output/) or JSON schemas between steps so gates can validate fields instead of parsing prose.
- **Feed gate errors back.** A retry with the specific rejection reason converges far faster than a blind retry.
- **Cap retries and escalate.** Every gate needs an exit: a fallback, a human review queue, or a clear error. Pair with [Retry](../retry/) policies for transport errors, which are a separate concern from gate failures.
- **Keep a trace.** Store each step's prompt, output, and gate verdict. It is your primary debugging and evaluation tool.
- **Evaluate per step.** Build a small test set for each step. A regression in extraction should show up in the extraction evaluation, not only in end-to-end scores.
- **Do not confuse with chain-of-thought.** [Chain-of-Thought Prompting](../chain-of-thought-prompting/) asks one call to reason step by step; prompt chaining makes separate calls with code in between.
- **Mind injection across steps.** Output from one step is input to the next. If an early step processes untrusted text, treat its output as untrusted too.

## Known uses

- Anthropic's "Building effective agents" lists prompt chaining as the first workflow pattern, with examples such as writing marketing copy and then translating it, or writing an outline, checking it, and then writing the document.
- Wu, Terry, and Cai's "AI Chains" study (CHI 2022) found that chaining improved users' sense of control and their ability to debug model behavior.
- LangChain's original core abstraction was the "chain" of model calls, and LangGraph, the Vercel AI SDK, and Microsoft's Semantic Kernel all document sequential LLM workflows.
- DSPy treats a chain of model calls as a program whose prompts can be optimized automatically.

## Related patterns

- [Augmented LLM](../augmented-llm/): the building block used for each step.
- [Pipes and Filters](../pipes-and-filters/): the general architectural style prompt chaining applies to model calls.
- [LLM Routing](../llm-routing/): picks one path instead of walking a fixed sequence; often the first step of a chain.
- [Orchestrator-Workers](../orchestrator-workers/): use when the steps cannot be fixed in advance.
- [Sectioning and Voting](../sectioning-and-voting/): the parallel counterpart for independent subtasks.
- [Evaluator-Optimizer](../evaluator-optimizer/): replaces a code gate with a model critic in a loop when quality is subjective.
- [Structured Output](../structured-output/): makes the hand-off between steps typed and checkable.
- [Guardrails](../guardrails/): gates are a lightweight, step-local form of guardrail.

## References and further reading

- Erik Schluntz and Barry Zhang, "Building effective agents", Anthropic Engineering, December 2024. <https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic, claude-cookbooks repository on GitHub, "patterns/agents" directory, which includes a basic workflows notebook covering chaining. <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Tongshuang Wu, Michael Terry, and Carrie J. Cai, "AI Chains: Transparent and Controllable Human-AI Interaction by Chaining Large Language Model Prompts", CHI 2022. <https://arxiv.org/abs/2110.01691>
- Omar Khattab et al., "DSPy: Compiling Declarative Language Model Calls into Self-Improving Pipelines", 2023. <https://arxiv.org/abs/2310.03714>
- Lei Wang et al., "Plan-and-Solve Prompting: Improving Zero-Shot Chain-of-Thought Reasoning by Large Language Models", ACL 2023. <https://arxiv.org/abs/2305.04091>
- Microsoft, "AI agent orchestration patterns", Azure Architecture Center. Covers sequential orchestration. <https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. The Pipes and Filters chapter describes the underlying style. <https://www.enterpriseintegrationpatterns.com/>
- Chip Huyen, *AI Engineering: Building Applications with Foundation Models*, O'Reilly Media, 2025.
