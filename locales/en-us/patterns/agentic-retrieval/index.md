---
title: Agentic Retrieval
slug: agentic-retrieval
category: ai-and-ml
kind: pattern
summary: Let a language model drive retrieval itself, deciding whether to search, which sources and queries to use, whether the results suffice, and when to search again.
aliases:
  - Agentic RAG
  - Iterative Retrieval
  - Active Retrieval
tags:
  - llm
  - retrieval
  - agents
  - search
related:
  - retrieval-augmented-generation
  - autonomous-agent
  - react
  - tool-use
  - reflection-agent
  - llm-routing
  - context-window-management
---

# Agentic Retrieval

## Summary

Agentic retrieval puts a [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) in charge of the search process. Instead of one fixed "embed the question, fetch the top passages, answer" pass, the model breaks the question into sub-queries, chooses which sources to search, judges whether the results actually answer the question, and searches again with better queries when they do not. It trades extra latency and cost for answers to questions a single search cannot handle.

## Also known as

Agentic RAG, iterative retrieval, active retrieval. Research variants include Self-RAG, Corrective RAG, FLARE, and IRCoT, each a different policy for when and how to retrieve.

## Intent

Answer complex, multi-part, or vaguely phrased questions from large or heterogeneous corpora by letting the model plan, critique, and repeat its own retrieval until it has enough evidence, within a budget.

## Problem

An engineering organization keeps release notes, incident reports, postmortems, and runbooks in three different systems. An on-call engineer asks the internal assistant: "Checkout p99 latency doubled after release 3.14. Has this happened before, and what fixed it?"

A classic [Retrieval-Augmented Generation](../retrieval-augmented-generation/) pipeline embeds that whole sentence and pulls the top six chunks. It gets the 3.14 release notes and a generic runbook on latency dashboards. It does not get the postmortem from eight months ago, because that document never mentions "3.14"; it talks about a connection pool change in the payments client that shipped in 3.6. Finding it requires two hops: first learn from the 3.14 release notes that the payments client was upgraded again, then search the incident history for "payments client connection pool latency". A one-shot retriever cannot take the second hop because it does not know about it until it has read the result of the first.

Worse, the pipeline answers anyway. With six loosely related chunks in context, the model produces a confident, generic answer about checking dashboards and rolling back.

## Context and forces

- **Some questions are multi-hop.** The query for step two depends on what step one found.
- **Questions are phrased differently from documents.** Users ask about symptoms; documents describe causes.
- **Knowledge is spread across sources** with different search interfaces: a vector index, a ticket system, a code search.
- **Retrieved passages are often irrelevant.** Top-k always returns k results, whether or not any are good.
- **Most questions are simple.** Paying for an iterative loop on every question wastes money and time.
- **Latency budgets are real.** A support chat can wait a few seconds; an autocomplete box cannot.

## Solution

Give the model retrieval as a set of actions, and wrap it in a loop with explicit judgment steps:

1. **Decide whether to retrieve.** Some questions need no search at all; Self-RAG trains the model to make this call explicitly.
2. **Plan queries.** Decompose the question into sub-questions and write targeted queries for each, choosing a source per query ([LLM Routing](../llm-routing/) applied to indexes).
3. **Retrieve** from the chosen sources, in parallel where queries are independent.
4. **Grade evidence.** Have the model (or a cheaper classifier) judge each passage as relevant or not, and judge whether the collected evidence answers the question.
5. **Iterate or stop.** If evidence is insufficient, write new queries informed by what was found and what is missing. Stop when the evidence suffices or the budget runs out.
6. **Answer from evidence**, citing passages, and say what could not be found.

The participants are:

- **Planner**: turns the question and the evidence so far into the next set of queries.
- **Retrievers**: search tools over each source (vector, keyword, structured).
- **Grader**: filters passages and decides whether the evidence is sufficient. Corrective RAG (CRAG) uses a separate lightweight evaluator here.
- **Evidence store**: the deduplicated, relevant passages collected across rounds.
- **Generator**: writes the final, cited answer from the evidence store.
- **Controller**: the loop, its budget, and its stop rule.

You can build this two ways. As a *controlled workflow*, your code fixes the phases (plan, retrieve, grade, decide) and the model fills in each one; this is predictable and easy to evaluate. As a *tool-using agent*, you expose search tools to an [Autonomous Agent](../autonomous-agent/) and let it call them freely, typically in a [ReAct](../react/) loop; this is more flexible and less predictable. The example uses the controlled form.

## Structure

```mermaid
flowchart TD
    Q[Question] --> Plan[Plan sub-queries and sources]
    Plan --> Ret[Retrieve in parallel]
    Ret --> Grade[Grade passages, keep relevant]
    Grade --> Ev[(Evidence)]
    Ev --> Suff{Enough to answer?}
    Suff -->|no, budget left| Plan
    Suff -->|yes| Gen[Generate cited answer]
    Suff -->|no, budget spent| Partial[Answer with stated gaps]
```

Each round feeds the evidence gathered so far back into planning, so later queries can use names, versions, and terms discovered earlier. The sufficiency check is the heart of the pattern: it is what lets the system take a second hop when needed and stop after one when not.

## Example

A controlled agentic retrieval loop over three engineering sources. The model returns structured JSON for planning and grading; the code owns the loop and the budget.

```typescript
type Source = "release_notes" | "incidents" | "runbooks";

interface Passage { id: string; source: Source; title: string; url: string; text: string }
interface Retriever { search(query: string, k: number): Promise<Passage[]> }

interface Llm {
  json<T>(system: string, user: string, schemaHint: string): Promise<T>;
  text(system: string, user: string): Promise<string>;
}

interface Plan { queries: { source: Source; query: string }[] }
interface Grade { relevantIds: string[]; sufficient: boolean; missing: string }

export interface ResearchAnswer {
  answer: string;
  citations: Passage[];
  rounds: number;
  complete: boolean;
}

export class AgenticRetriever {
  constructor(
    private readonly llm: Llm,
    private readonly retrievers: Record<Source, Retriever>,
    private readonly maxRounds = 3,
    private readonly maxQueriesPerRound = 4,
  ) {}

  async ask(question: string): Promise<ResearchAnswer> {
    const evidence = new Map<string, Passage>();
    const tried = new Set<string>();
    let missing = "everything";
    let sufficient = false;
    let round = 0;

    while (round < this.maxRounds && !sufficient) {
      round++;
      const plan = await this.llm.json<Plan>(
        "You plan searches over an engineering knowledge base. Sources: release_notes (what shipped in each version), " +
          "incidents (incident reports and postmortems), runbooks (operational procedures). " +
          "Write short keyword-rich queries. Use names and versions found in the evidence. Do not repeat earlier queries.",
        `Question: ${question}\nStill missing: ${missing}\nEarlier queries: ${[...tried].join(" | ") || "none"}\n` +
          `Evidence so far:\n${this.render(evidence)}`,
        '{"queries":[{"source":"incidents","query":"..."}]}',
      );

      const fresh = plan.queries
        .filter((q) => !tried.has(`${q.source}:${q.query}`))
        .slice(0, this.maxQueriesPerRound);
      if (fresh.length === 0) break; // the planner has run out of ideas
      fresh.forEach((q) => tried.add(`${q.source}:${q.query}`));

      const results = (await Promise.all(fresh.map((q) => this.retrievers[q.source].search(q.query, 5)))).flat();
      const candidates = results.filter((p) => !evidence.has(p.id));

      const grade = await this.llm.json<Grade>(
        "You judge search results. Keep only passages that help answer the question. " +
          "Then decide whether the kept evidence plus earlier evidence is sufficient for a specific, sourced answer.",
        `Question: ${question}\nEarlier evidence:\n${this.render(evidence)}\nNew candidates:\n` +
          candidates.map((p) => `<${p.id}> ${p.title}\n${p.text.slice(0, 800)}`).join("\n\n"),
        '{"relevantIds":["..."],"sufficient":false,"missing":"what is still unknown"}',
      );

      const keep = new Set(grade.relevantIds);
      for (const p of candidates) if (keep.has(p.id)) evidence.set(p.id, p);
      sufficient = grade.sufficient && evidence.size > 0;
      missing = grade.missing;
    }

    const citations = [...evidence.values()];
    const answer = await this.llm.text(
      "Answer for an on-call engineer using only the evidence. Cite passages like <id>. " +
        (sufficient ? "" : "The evidence is incomplete: state clearly what you could not confirm."),
      `Question: ${question}\nEvidence:\n${this.render(evidence)}`,
    );
    return { answer, citations, rounds: round, complete: sufficient };
  }

  private render(evidence: Map<string, Passage>): string {
    if (evidence.size === 0) return "(none)";
    return [...evidence.values()].map((p) => `<${p.id}> [${p.source}] ${p.title}\n${p.text.slice(0, 1_200)}`).join("\n\n");
  }
}
```

Using it:

```typescript
declare const llm: Llm;
declare const releaseNotesIndex: Retriever;
declare const incidentIndex: Retriever;
declare const runbookIndex: Retriever;

const researcher = new AgenticRetriever(llm, {
  release_notes: releaseNotesIndex,
  incidents: incidentIndex,
  runbooks: runbookIndex,
});

const result = await researcher.ask("Checkout p99 latency doubled after release 3.14. Has this happened before, and what fixed it?");
console.log(`${result.complete ? "Answer" : "Partial answer"} after ${result.rounds} round(s):\n${result.answer}`);
result.citations.forEach((c) => console.log(`  <${c.id}> ${c.title} ${c.url}`));
```

In round one the planner searches release notes for "3.14" and incidents for "checkout latency". The grader keeps the 3.14 notes, which mention a payments client upgrade, and reports that the history is still missing. In round two the planner, now knowing about the payments client, searches incidents for "payments client connection pool latency" and finds the old postmortem. The grader declares the evidence sufficient and the loop ends with an answer that cites both documents.

## When to use

- Questions often need more than one hop, where later searches depend on what earlier ones found.
- Knowledge is spread across several sources with different search interfaces, and the right source depends on the question.
- Users ask in their own words (symptoms, goals) while documents use different vocabulary (causes, internal names).
- A wrong or generic answer is costly enough to justify extra seconds and tokens, as in research, diagnostics, due diligence, and analyst tools.
- You have measured classic RAG on real questions and found that its failures are retrieval failures, not generation failures.

## When to not use

- Most questions are simple lookups that one search answers. Use [Retrieval-Augmented Generation](../retrieval-augmented-generation/), and perhaps route only hard questions to the agentic path.
- Latency must be low and predictable, as in typeahead, voice, or high-volume chat.
- The corpus is small enough to put in the context window directly.
- You cannot evaluate retrieval quality. Without a test set, you cannot tell whether the extra rounds help or just cost money.
- The task is really an action workflow, not a research question. Use a general [Autonomous Agent](../autonomous-agent/) with search among its tools.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Answers multi-hop questions that one-shot retrieval misses | Several model calls per question: higher latency and cost |
| Filters out irrelevant passages instead of feeding them to the generator | The grader can wrongly reject good evidence or accept bad evidence |
| Can say "I could not find X" based on an explicit sufficiency check | Behavior varies between runs; harder to test |
| Routes each sub-query to the most suitable source | More moving parts: planner, grader, budgets, and stop rules to tune |
| Adapts queries to the corpus vocabulary as it learns it | Can loop on unanswerable questions without a firm budget |

The central tension is thoroughness against cost. Each extra round can find the passage that makes the answer right, and each one adds seconds and model calls whether or not it finds anything. The sufficiency judgment decides where you land: a strict grader produces more rounds and better answers, a lenient one stops early. Tune it on a labeled question set, cap rounds firmly, and consider a router that sends simple questions down the one-shot path.

## Implementation notes

- **Route by difficulty.** A cheap classifier or the first planning call can decide that a question needs one search; skip the loop for those.
- **Use cheaper models for grading.** Relevance grading is a narrow classification task. A small model or a reranker often does it well at a fraction of the cost.
- **Deduplicate queries and passages.** Track what has been tried and what is already in evidence so the loop cannot repeat itself.
- **Feed discovered terms back into planning.** The second hop works because the planner sees the evidence. Show it titles and key snippets, not only ids.
- **Bound the context.** Evidence grows each round; truncate passages and cap the evidence store (see [Context Window Management](../context-window-management/)).
- **Run independent queries in parallel.** Planning per round, with parallel retrieval inside the round, keeps latency close to rounds times one search, not queries times one search.
- **Log every round.** Store plans, queries, results, and grades. Most quality problems show up as a bad query or a wrong grade in a specific round.
- **Evaluate per stage.** Measure final answer quality, and also retrieval recall per round and grader precision. Reuse the test set from your RAG system.
- **Check the generator's claims.** A [Reflection](../reflection-agent/) or critique step after generation can verify that each claim is supported by cited evidence, which is also what Self-RAG's critique tokens do.

## Known uses

- Self-RAG trains a model to emit special reflection tokens that decide when to retrieve and whether retrieved passages and generated claims are relevant and supported.
- Corrective RAG adds a retrieval evaluator that triggers web search or query rewriting when retrieved documents look poor.
- FLARE retrieves actively during generation, issuing a new search whenever the model's upcoming sentence has low-confidence tokens.
- Microsoft's Azure AI Search offers an "agentic retrieval" feature in which a model plans sub-queries, runs them in parallel, and merges results.
- "Deep research" features from several AI vendors run long, multi-round search loops that produce cited reports.

## Related patterns

- [Retrieval-Augmented Generation](../retrieval-augmented-generation/): the one-shot baseline; agentic retrieval wraps it in a loop with judgment.
- [Autonomous Agent](../autonomous-agent/): the general loop; agentic retrieval is an agent specialized for gathering evidence.
- [ReAct](../react/): interleaved reasoning and search actions, the original multi-hop question-answering setting.
- [Tool Use](../tool-use/): how search tools are exposed when the agentic form is used.
- [Reflection](../reflection-agent/): critique of drafts; the grader in this pattern is reflection applied to evidence.
- [LLM Routing](../llm-routing/): choosing a source per sub-query, or choosing between the one-shot and agentic paths.
- [Context Window Management](../context-window-management/): keeping accumulated evidence within budget.

## References and further reading

- Akari Asai, Zeqiu Wu, Yizhong Wang, Avirup Sil, and Hannaneh Hajishirzi, "Self-RAG: Learning to Retrieve, Generate, and Critique through Self-Reflection", ICLR 2024. <https://arxiv.org/abs/2310.11511>
- Shi-Qi Yan, Jia-Chen Gu, Yun Zhu, and Zhen-Hua Ling, "Corrective Retrieval Augmented Generation", 2024. <https://arxiv.org/abs/2401.15884>
- Zhengbao Jiang and colleagues, "Active Retrieval Augmented Generation" (FLARE), EMNLP 2023. <https://arxiv.org/abs/2305.06983>
- Harsh Trivedi, Niranjan Balasubramanian, Tushar Khot, and Ashish Sabharwal, "Interleaving Retrieval with Chain-of-Thought Reasoning for Knowledge-Intensive Multi-Step Questions" (IRCoT), ACL 2023. <https://arxiv.org/abs/2212.10509>
- Ofir Press and colleagues, "Measuring and Narrowing the Compositionality Gap in Language Models" (Self-Ask), Findings of EMNLP 2023. <https://arxiv.org/abs/2210.03350>
- Shunyu Yao and colleagues, "ReAct: Synergizing Reasoning and Acting in Language Models", ICLR 2023. <https://arxiv.org/abs/2210.03629>
- Microsoft, "Agentic retrieval in Azure AI Search", Microsoft Learn. <https://learn.microsoft.com/en-us/azure/search/agentic-retrieval-overview>
- Patrick Lewis and colleagues, "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks", NeurIPS 2020. <https://arxiv.org/abs/2005.11401>
