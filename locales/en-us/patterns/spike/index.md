---
title: Spike
slug: spike
category: organizational
kind: pattern
summary: Spend a short, fixed amount of time writing throwaway code to answer one specific question, so that a risky or unestimatable piece of work becomes something you can plan.
aliases:
  - Spike Solution
  - Technical Spike
  - Research Spike
tags:
  - agile
  - extreme-programming
  - risk-reduction
  - estimation
related:
  - tracer-bullet
  - walking-skeleton
  - timeboxing
  - minimum-viable-product
  - architecture-decision-record
  - analysis-paralysis
  - user-story
---

# Spike

## Summary

A spike is a small, deliberately disposable experiment: a few hours or days of code written only to answer a question the team cannot answer by thinking or reading. It has a precise question, a fixed timebox, and a written result. The code is thrown away; the knowledge, and usually a better estimate, is what you keep.

## Also known as

Spike solution (the original [Extreme Programming](https://en.wikipedia.org/wiki/Extreme_programming) term), technical spike, research spike. Teams also distinguish *functional spikes*, which explore how users would interact with a feature, from *technical spikes*, which explore a technology or design.

## Intent

Reduce uncertainty about a technical or functional approach quickly and cheaply, so that the team can estimate, choose a design, or decide not to proceed, without committing production code to an unproven idea.

## Problem

Your team is asked to let customers upload a CSV of up to 200,000 product rows into the inventory system. During planning, the story gets estimates ranging from two days to three weeks. The disagreement is not about effort; it is about facts nobody has. Can the streaming parser you already depend on handle quoted fields with embedded newlines? Will validating each row against the catalog service blow the 30-second request limit? Does the database's bulk insert keep up, or do you need a background job?

You could debate for an hour, read documentation for a day, or start building the feature and discover the answers halfway through, after you have committed to a design. The first two rarely settle anything. The third is worse: by the time you learn the parser chokes on embedded newlines, you have a half-built controller, a migration, and a sprint commitment that assumed the easy path.

## Context and forces

- **Some questions only code can answer.** Performance, library behavior with your data, and API quirks are empirical. Opinions do not converge until someone runs an experiment.
- **Estimates need knowledge.** An estimate made in ignorance is a guess dressed as a number. Planning built on it inherits the error.
- **Research expands to fill the time available.** Without a limit, investigation drifts into reading everything and building the feature "just to be sure".
- **Experimental code is low quality by design.** It skips tests, error handling, and structure. If it leaks into production, it becomes a liability.
- **Learning must be shared.** One developer's afternoon of discovery is worth little if the rest of the team never hears the result.
- **Not every unknown deserves a spike.** Spikes cost capacity that could go to delivering value.

## Solution

Extreme Programming, as described by Kent Beck and documented by Don Wells, treats a spike as a very simple program written to explore a potential solution, addressing only the problem under examination and ignoring all other concerns. The name evokes driving a spike through the whole problem: narrow, deep, and fast, ignoring everything that does not bear on the question.

A good spike has four parts:

- **A question.** One precise, answerable question with a decision attached, such as "Can we validate 200,000 rows in under 30 seconds with the current catalog service, yes or no?" Vague goals like "investigate CSV import" produce vague results.
- **A timebox.** A fixed budget, often a day or two, agreed before starting. When it runs out, you stop and report what you know. See [Timeboxing](../timeboxing/).
- **Throwaway code.** The minimum needed to answer the question, written outside the main codebase or on a branch that will never merge. Hard-code, skip tests, copy and paste.
- **A recorded result.** The answer, the evidence, the new estimate, and any follow-up decisions, written where the team will find it. A significant design choice often deserves an [Architecture Decision Record](../architecture-decision-record/).

The participants are:

- **The team or product owner**, who decides the question is worth the cost and agrees the timebox.
- **The spiker**, usually one person or a pair, who runs the experiment.
- **The spike item** on the backlog, which makes the work visible and its cost explicit.
- **The follow-up story**, which is now estimable, rewritten, split, or dropped based on the result.

### How it differs from its neighbors

A [Tracer Bullet](../tracer-bullet/) and a [Walking Skeleton](../walking-skeleton/) are also early, thin pieces of code, but you keep them and grow them into the product. A spike is thrown away, which is exactly what frees it to be quick and dirty. A [Minimum Viable Product](../minimum-viable-product/) tests a business hypothesis with real customers; a spike tests a technical or design hypothesis with code, usually with no customers involved. A [proof of concept](https://en.wikipedia.org/wiki/Proof_of_concept) is close in spirit, but the term often implies a larger, demonstrable artifact aimed at stakeholders, whereas a spike exists for the team's own decision making.

## Structure

```mermaid
flowchart TD
    Q[Unknown blocks an estimate or design] --> F[Frame one answerable question]
    F --> T[Agree a timebox]
    T --> E[Write throwaway experiment]
    E --> R{Answered before the box ends?}
    R -- yes --> W[Record result and new estimate]
    R -- no --> P[Report partial findings]
    P --> D{Worth another box?}
    D -- yes --> F
    D -- no --> W
    W --> S[Rewrite, split, or drop the real story]
    E -. code is discarded .-> X[Delete branch]
```

The flow starts from a concrete unknown that blocks planning. The team narrows it to one question and a budget, and someone writes the smallest experiment that could answer it. If the box expires first, the spiker still reports, and the team decides consciously whether another box is worth it. Either way, the output is a recorded decision and a better story, and the experimental code is deleted.

## Example

The CSV import spike asks: "With our current stack, can we parse and validate 200,000 rows within 30 seconds, and if not, where does the time go?" Here is the kind of throwaway TypeScript a developer might write in a scratch directory. It deliberately cuts corners that production code must not cut: no retries, no error handling beyond counting, configuration in constants.

```typescript
// spikes/csv-import/measure.ts : throwaway, do not merge
import { createReadStream } from "node:fs";
import { parse } from "csv-parse";
import { performance } from "node:perf_hooks";

const FILE = process.argv[2] ?? "./fixtures/products-200k.csv";
const CATALOG_URL = "http://localhost:8081/v1/skus/validate";
const BATCH_SIZE = 500;
const BUDGET_MS = 30_000;

interface Row { sku: string; quantity: string; warehouse: string }

interface Timings { parseMs: number; validateMs: number; rows: number; invalid: number; batches: number }

async function validateBatch(rows: Row[]): Promise<number> {
  const response = await fetch(CATALOG_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ skus: rows.map((r) => r.sku) }),
  });
  const body = (await response.json()) as { unknownSkus: string[] };
  return body.unknownSkus.length;
}

async function main(): Promise<Timings> {
  const timings: Timings = { parseMs: 0, validateMs: 0, rows: 0, invalid: 0, batches: 0 };
  const parser = createReadStream(FILE).pipe(parse({ columns: true, relax_quotes: true }));

  let batch: Row[] = [];
  let mark = performance.now();
  for await (const record of parser as AsyncIterable<Row>) {
    batch.push(record);
    timings.rows++;
    if (batch.length === BATCH_SIZE) {
      timings.parseMs += performance.now() - mark;
      const started = performance.now();
      timings.invalid += await validateBatch(batch);
      timings.validateMs += performance.now() - started;
      timings.batches++;
      batch = [];
      mark = performance.now();
    }
  }
  if (batch.length > 0) {
    timings.invalid += await validateBatch(batch);
    timings.batches++;
  }
  return timings;
}

const t = await main();
const total = t.parseMs + t.validateMs;
console.table({
  rows: t.rows,
  batches: t.batches,
  invalidRows: t.invalid,
  parseSeconds: (t.parseMs / 1000).toFixed(1),
  validateSeconds: (t.validateMs / 1000).toFixed(1),
  withinBudget: total <= BUDGET_MS,
});
```

Running this against a realistic fixture file, including rows with quoted newlines, answers the question with numbers. Suppose parsing took 4 seconds and validation 41 seconds, dominated by 400 sequential calls to the catalog service. The spike's real deliverable is then the written result, kept with the story:

```typescript
// docs/spikes/2026-11-csv-import.ts : the recorded outcome, typed so tooling can index it
export const csvImportSpike = {
  question: "Can we parse and validate 200k rows inside the 30 s request limit?",
  timeboxDays: 1.5,
  spentDays: 1,
  answer: "No, not synchronously.",
  evidence: {
    parseSeconds: 4,
    validateSeconds: 41,
    bottleneck: "sequential catalog validation, about 100 ms per batch of 500",
    parserHandlesEmbeddedNewlines: true,
  },
  decision: "Accept the upload, return 202, validate and insert in a background job; report progress.",
  followUpStories: [
    { title: "Upload CSV and enqueue import job", estimatePoints: 3 },
    { title: "Background import worker with batch validation", estimatePoints: 5 },
    { title: "Import progress and error report page", estimatePoints: 3 },
  ],
  codeDisposition: "spike branch deleted; fixture file kept for the worker's tests",
} as const;
```

A three-week guess turned into three estimable stories and a design decision, for a day of effort. The production worker will be written from scratch, with tests, informed by the spike but not built on it.

## When to use

- The team cannot estimate a story because of a specific technical unknown, and estimates vary wildly for that reason.
- You must choose between two libraries, protocols, or designs, and the deciding factor is empirical (speed, correctness on your data, ease of integration).
- A third-party API's documentation is thin or contradictory and you need to see how it actually behaves.
- A functional question, such as whether a proposed interaction is usable at all, can be answered with a rough clickable mock.
- A risky assumption sits under a large piece of planned work and you want to test it before committing.

## When to not use

- The question can be answered by reading documentation for half an hour or by asking someone who knows. Do that instead.
- You already know the answer and the "spike" is really the first chunk of the feature. Call it a story and write it properly.
- The unknown is about what customers want or will pay for. That calls for user research or a [Minimum Viable Product](../minimum-viable-product/) experiment, not code.
- You need a foundation to build on. Build a [Tracer Bullet](../tracer-bullet/) instead, so the work is kept.
- The team is using spikes to postpone hard decisions indefinitely. That is [Analysis Paralysis](../analysis-paralysis/) with a backlog label.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Turns guesses into evidence-based estimates | Consumes capacity without delivering user-visible value |
| Exposes deal-breaking risks before you commit | Throwaway code is tempting to keep, and leaks into production |
| Freedom to cut corners makes experiments fast | A narrow experiment can give a misleadingly optimistic answer |
| Timebox caps the cost of uncertainty | Teams can overuse spikes to avoid committing |
| Recorded results spread knowledge across the team | Results go stale if the environment changes before the real work starts |

The central tension is between speed and trustworthiness. A spike is fast because it ignores everything except the question, but the same shortcuts can make its answer wrong: a benchmark against an idle local service, or a fixture with only clean rows, will look better than reality. Keep spikes honest by deciding up front what evidence would change your mind, by testing with realistic data, and by stating the conditions alongside the result. Then protect the other side of the tension by deleting the code, so that its shortcuts never become production behavior.

## Implementation notes

- **Write the question as a decision.** "Should we use library A or B for PDF generation?" is better than "look into PDF libraries", because it tells you when you are done.
- **Make spikes visible.** Put them on the board as their own items so their cost shows in planning. Many teams give a spike a fixed timebox instead of story points, since the effort is capped rather than estimated.
- **Keep the box short.** One or two days is typical. If a spike needs two weeks, the question is too broad; split it.
- **Delete the code deliberately.** Put spikes in a scratch directory or a branch with a name like `spike/` and delete it once the result is written. Keep useful fixtures or test data.
- **Pair on risky spikes.** Two people interpret results more skeptically than one.
- **Report even when the box expires.** "We could not get the SDK to authenticate in a day" is a valid and valuable result.

## Related patterns

- [Timeboxing](../timeboxing/): every spike is timeboxed; the box is what keeps research from expanding.
- [Tracer Bullet](../tracer-bullet/): the kept counterpart; build it once the spike has shown the approach is viable.
- [Walking Skeleton](../walking-skeleton/): the minimal end-to-end production system that often follows a round of spikes.
- [Minimum Viable Product](../minimum-viable-product/): tests market and customer hypotheses rather than technical ones.
- [Architecture Decision Record](../architecture-decision-record/): a durable place to record what a design spike decided and why.
- [User Story](../user-story/): the work item a spike makes estimable.
- [Analysis Paralysis](../analysis-paralysis/): the anti-pattern spikes counter, and can turn into if overused.

## References and further reading

- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999. Introduces spike solutions as part of XP's planning.
- Kent Beck and Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2nd edition, Addison-Wesley, 2004.
- Kent Beck and Martin Fowler, *Planning Extreme Programming*, Addison-Wesley, 2000. Discusses spikes as a way to estimate unfamiliar stories.
- Mike Cohn, *Agile Estimating and Planning*, Prentice Hall, 2005.
- Don Wells, "Create a Spike Solution", extremeprogramming.org. <http://www.extremeprogramming.org/rules/spike.html>
- Agile Alliance, "Spike", Agile Glossary. <https://agilealliance.org/glossary/spike/>
- Wikipedia, "Spike (software development)". <https://en.wikipedia.org/wiki/Spike_(software_development)>
