---
title: Few-Shot Prompting
slug: few-shot-prompting
category: ai-and-ml
kind: pattern
summary: Show a language model a handful of worked input-output examples in the prompt so it infers the task, format, and judgment you want without any training.
aliases:
  - In-Context Learning
  - Multishot Prompting
  - Prompting by Example
tags:
  - llm
  - prompt-engineering
  - in-context-learning
related:
  - chain-of-thought-prompting
  - structured-output
  - retrieval-augmented-generation
  - embeddings
  - transfer-learning
  - context-window-management
  - llm-as-a-judge
  - prompt-chaining
---

# Few-Shot Prompting

## Summary

Few-shot prompting puts a small number of example inputs and their desired outputs in the prompt, before the real input. The model picks up the pattern (the labels, the format, the level of detail, the edge-case handling) from the examples and applies it to the new case. It is the quickest way to steer a model toward a specific behavior, and often the most effective, short of training it.

## Also known as

In-Context Learning, Multishot Prompting, Prompting by Example. "Zero-shot" means no examples, "one-shot" means one, and "few-shot" usually means two to a few dozen.

## Intent

Communicate a task by demonstration rather than by description alone, so a general-purpose [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) produces outputs that match your labels, format, and judgment calls, with no change to its weights.

## Problem

You run an online store and want a model to route incoming support emails into one of five queues: `shipping`, `returns`, `billing`, `product-question`, and `account`. You write a careful instruction listing the queues and what belongs in each. It works for the obvious cases and wobbles on the rest.

"My package says delivered but I never got it, can I get my money back?" goes to `billing` instead of `shipping`, because your team handles missing packages in shipping even when the customer mentions money. "Can I change the email on my order?" goes to `account`, though your team routes order changes to `shipping`. Sometimes the model answers "Shipping" with a capital letter, or adds a sentence of explanation, and your parser chokes.

You can keep adding rules to the instruction, but every rule spawns new ambiguities, and the prompt becomes a policy manual nobody can maintain. These decisions are easy to show and hard to describe. Your support leads could label twenty borderline emails in ten minutes, and those twenty examples carry more information about your conventions than two pages of rules.

## Context and forces

- **Some conventions are easier to show than to state.** Tone, level of detail, and where to draw fuzzy category boundaries resist precise description.
- **Training is slow and costly.** Fine-tuning, a form of [Transfer Learning](../transfer-learning/), needs hundreds or thousands of labeled examples, a training pipeline, and model hosting decisions. You may not have that data yet.
- **Context is finite and not free.** Every example uses tokens on every request, adding cost and latency and competing with other content for the [context window](../context-window-management/).
- **Models copy examples too faithfully.** They mimic surface features (length, phrasing, label distribution), not only the intended rule.
- **Order and selection matter.** Research has shown that the choice and order of examples can swing accuracy substantially.
- **Examples rot.** Product changes make old examples wrong, and nobody notices until outputs degrade.

## Solution

Collect a set of high-quality, representative input-output pairs and include some of them in the prompt, formatted exactly as you want the model's output to look. Put the instruction first, then the examples, then the real input, and let the model complete the pattern.

Brown and colleagues (2020) showed with GPT-3 that sufficiently large models perform this kind of [in-context learning](https://en.wikipedia.org/wiki/In-context_learning): given a few demonstrations, they perform tasks they were never explicitly trained on, sometimes competitively with fine-tuned systems. Later work found that much of the benefit comes from showing the label space, input distribution, and format, not only from the correctness of each individual pairing (Min and colleagues, 2022). In other words, examples mostly teach the model *what kind of task this is and what the answer looks like*, which is exactly what descriptions struggle with.

The participants are:

- **Instruction**: a short statement of the task and its constraints. Examples do not replace it; they sharpen it.
- **Example bank**: a curated, versioned collection of labeled pairs, including deliberate edge cases.
- **Selector**: chooses which examples go into a particular prompt. Static selection uses a fixed set; dynamic selection retrieves the examples most similar to the current input.
- **Formatter**: renders examples consistently, either as alternating user and assistant turns or as delimited blocks inside one message.
- **Model**: completes the pattern for the new input.

Dynamic selection is a form of retrieval: embed every example with an [embedding](../embeddings/) model, embed the incoming input, and pick the nearest neighbors. Liu and colleagues (2021) found that semantically similar examples outperform random ones. It is the same machinery as [Retrieval-Augmented Generation](../retrieval-augmented-generation/), but what you retrieve are demonstrations of the task, not facts to answer from.

## Structure

```mermaid
flowchart LR
    I[New input] --> S[Selector]
    B[(Example bank)] --> S
    S --> F[Formatter]
    T[Instruction] --> F
    I --> F
    F --> P[Prompt: instruction, examples, input]
    P --> M[LLM]
    M --> O[Output in the demonstrated format]
```

The selector picks examples from the bank, either fixed or based on the new input. The formatter assembles instruction, examples, and the new input into one prompt, rendering every example in exactly the output format you expect. The model sees a pattern with a gap at the end and fills it in.

## Example

A ticket router with dynamic example selection. It picks the most similar labeled emails, keeps at least one example per queue so the model sees the full label space, and formats examples as prior conversation turns.

```typescript
const QUEUES = ["shipping", "returns", "billing", "product-question", "account"] as const;
type Queue = (typeof QUEUES)[number];

interface LabeledEmail {
  id: string;
  subject: string;
  body: string;
  queue: Queue;
  embedding: number[];
}

type Message = { role: "user" | "assistant"; content: string };

interface ChatModel {
  complete(args: { system: string; messages: Message[]; maxTokens: number; temperature: number }): Promise<string>;
}

interface Embedder {
  embed(text: string): Promise<number[]>;
}

function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

// Nearest neighbors, plus the best example of any queue not yet covered.
function selectExamples(bank: LabeledEmail[], query: number[], k: number): LabeledEmail[] {
  const ranked = bank
    .map((example) => ({ example, score: cosine(example.embedding, query) }))
    .sort((a, b) => b.score - a.score);

  const chosen = ranked.slice(0, k);
  for (const queue of QUEUES) {
    if (!chosen.some((c) => c.example.queue === queue)) {
      const best = ranked.find((r) => r.example.queue === queue);
      if (best) chosen.push(best);
    }
  }
  // Most similar last, closest to the real input.
  return chosen.sort((a, b) => a.score - b.score).map((c) => c.example);
}

const formatEmail = (subject: string, body: string) => `<email>\nSubject: ${subject}\n\n${body}\n</email>`;

const SYSTEM = `You route customer emails for an online store to one support queue.
Queues: ${QUEUES.join(", ")}.
Missing, late, or damaged deliveries go to shipping, even if the customer asks for money back.
Changes to an order that has not shipped go to shipping.
Answer with the queue name only.`;

export class TicketRouter {
  constructor(
    private readonly model: ChatModel,
    private readonly embedder: Embedder,
    private readonly bank: LabeledEmail[],
    private readonly k = 6,
  ) {}

  async route(subject: string, body: string): Promise<Queue> {
    const query = await this.embedder.embed(`${subject}\n${body}`);
    const examples = selectExamples(this.bank, query, this.k);

    const messages: Message[] = examples.flatMap((ex): Message[] => [
      { role: "user", content: formatEmail(ex.subject, ex.body) },
      { role: "assistant", content: ex.queue },
    ]);
    messages.push({ role: "user", content: formatEmail(subject, body) });

    const answer = (await this.model.complete({ system: SYSTEM, messages, maxTokens: 5, temperature: 0 })).trim();
    const queue = QUEUES.find((q) => q === answer.toLowerCase());
    if (!queue) throw new Error(`Unexpected routing answer: ${JSON.stringify(answer)}`);
    return queue;
  }
}

// Usage
declare const model: ChatModel;
declare const embedder: Embedder;
declare function loadExampleBank(version: string): Promise<LabeledEmail[]>;

const router = new TicketRouter(model, embedder, await loadExampleBank("2026-11"));
const queue = await router.route(
  "Where is my order?",
  "Tracking says delivered yesterday but there is nothing at my door. I'd like a refund.",
);
console.log(queue); // "shipping", following the demonstrated convention
```

The instruction still states the two policies that caused trouble, and the examples demonstrate them. The example bank is loaded by version, so you can tie a routing regression to the bank change that caused it. The output is validated against the allowed labels instead of trusted; for anything richer than a single label, pair few-shot prompting with [Structured Output](../structured-output/).

## When to use

- The task depends on conventions that are easier to demonstrate than describe: category boundaries, house style, tone, level of detail.
- You need a specific output format and the model keeps drifting from it.
- You have a few dozen good examples but not the thousands that fine-tuning wants.
- You want to iterate quickly: editing examples takes minutes, retraining takes days.
- Inputs vary widely, and retrieving similar past cases gives the model directly relevant precedent.

## When to not use

- A clear instruction already gets the behavior you want. Zero-shot prompts are shorter, cheaper, and do not bias outputs toward example surface features.
- You have thousands of labeled examples and high volume. Fine-tuning a smaller model may be cheaper and more accurate than paying for long prompts on every request.
- The task needs creative variety. Examples pull outputs toward their own phrasing and length.
- Context is already tight with retrieved documents or conversation history; examples compete for the same budget.
- You need step-by-step reasoning more than format. Consider [Chain-of-Thought Prompting](../chain-of-thought-prompting/), possibly with a few reasoning examples.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No training, no new model, changes take effect immediately | Examples cost tokens, latency, and money on every request |
| Communicates fuzzy conventions that instructions cannot | Model copies surface features: length, wording, label frequencies |
| Small data requirement: a handful to a few dozen examples | Sensitive to which examples are chosen and in what order |
| Examples double as documentation and test cases | Example bank needs curation and versioning as the product changes |
| Dynamic selection adapts to each input | Dynamic selection adds an embedding call and a retrieval index |

The central tension is between guidance and bias. Each example tells the model more about what you want and also nudges it toward that example's particular features. Three examples that all happen to be short and labeled `shipping` will push outputs toward short answers and toward `shipping`. Choose examples for diversity across labels, lengths, and difficulty; include the hard cases you care about; and measure the effect of each change on a held-out evaluation set rather than on the cases you were staring at.

## Implementation notes

- **Format examples exactly like the expected output.** If you want bare labels, show bare labels. If you want JSON, show JSON with the same keys in the same order.
- **Balance labels.** Zhao and colleagues (2021) documented majority-label and recency biases: models favor labels that appear often or appear last in the prompt.
- **Test order sensitivity.** Lu and colleagues (2022) showed that permuting the same examples can move accuracy substantially. Evaluate a few orderings, or place the most similar examples last and keep that rule fixed.
- **Delimit clearly.** Wrap examples in tags or use separate conversation turns so the model can tell examples from the real input.
- **Keep the test set separate.** Do not evaluate on emails that are also in the example bank.
- **Version the bank.** Store examples with IDs and a version, log which examples each request used, and review the bank when policies change.
- **Watch for leakage of private data.** Examples drawn from real customer messages need the same redaction as any other stored personal data.

## Known uses

- The GPT-3 paper, "Language Models are Few-Shot Learners", established few-shot prompting as a general technique across translation, question answering, and arithmetic.
- Anthropic's and OpenAI's prompting guides recommend examples for steering format and style.
- Prompt frameworks such as LangChain provide example selectors that pick demonstrations by semantic similarity.
- DSPy automates choosing and bootstrapping demonstrations for a prompt from a training set.

## Related patterns

- [Chain-of-Thought Prompting](../chain-of-thought-prompting/): few-shot examples that include reasoning steps were how chain-of-thought was first demonstrated.
- [Structured Output](../structured-output/): enforces the format that examples merely encourage.
- [Retrieval-Augmented Generation](../retrieval-augmented-generation/): shares the retrieval machinery, but retrieves facts rather than demonstrations.
- [Embeddings](../embeddings/): power dynamic example selection.
- [Transfer Learning](../transfer-learning/): fine-tuning bakes the behavior into weights; few-shot supplies it at request time.
- [Context Window Management](../context-window-management/): decides how many examples fit alongside everything else.
- [LLM-as-a-Judge](../llm-as-a-judge/): judges often use a few graded examples to anchor their scoring.
- [Prompt Chaining](../prompt-chaining/): each step in a chain can carry its own small example set.

## References and further reading

- Tom B. Brown and others, "Language Models are Few-Shot Learners", NeurIPS 2020. <https://arxiv.org/abs/2005.14165>
- Jiachang Liu and others, "What Makes Good In-Context Examples for GPT-3?", 2021. <https://arxiv.org/abs/2101.06804>
- Tony Z. Zhao, Eric Wallace, Shi Feng, Dan Klein, and Sameer Singh, "Calibrate Before Use: Improving Few-Shot Performance of Language Models", ICML 2021. <https://arxiv.org/abs/2102.09690>
- Yao Lu and others, "Fantastically Ordered Prompts and Where to Find Them: Overcoming Few-Shot Prompt Order Sensitivity", ACL 2022. <https://arxiv.org/abs/2104.08786>
- Sewon Min and others, "Rethinking the Role of Demonstrations: What Makes In-Context Learning Work?", EMNLP 2022. <https://arxiv.org/abs/2202.12837>
- Anthropic, "Prompting best practices", Claude documentation. <https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices>
- Wikipedia, "Prompt engineering". <https://en.wikipedia.org/wiki/Prompt_engineering>
- Wikipedia, "Few-shot learning". <https://en.wikipedia.org/wiki/Few-shot_learning>
