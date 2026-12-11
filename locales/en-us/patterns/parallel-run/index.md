---
title: Parallel Run
slug: parallel-run
category: microservices
kind: pattern
summary: Run the old and new implementations side by side on real production requests, keep serving the old result, and compare the two to prove the new one is correct before you switch.
aliases:
  - Shadow Comparison
  - Scientist Experiment
tags:
  - migration
  - testing-in-production
  - verification
  - microservices
  - refactoring
related:
  - branch-by-abstraction
  - strangler-fig-application
  - traffic-mirroring
  - dark-launch
  - canary-release
  - feature-toggle
  - characterization-test
  - a-b-testing
---

# Parallel Run

## Summary

A parallel run sends the same real input to both the existing implementation and its replacement, returns the existing implementation's answer to the caller, and records whether the two answers agree. You learn how the new code behaves on genuine production traffic, with all its odd data and edge cases, while users see no change at all. Once mismatches stop appearing, you switch over with evidence instead of hope.

## Also known as

Shadow comparison. GitHub's Scientist library calls one parallel run an "experiment", with the old code as the "control" and the new code as the "candidate", and that vocabulary has spread widely. The idea is far older than microservices: accountants and information-systems teams have long practiced [parallel running](https://en.wikipedia.org/wiki/Parallel_running) when replacing payroll or ledger systems.

## Intent

Verify that a new implementation produces the same results (or acceptably different ones) as the implementation it replaces, under real production conditions, before any user depends on it.

## Problem

Your invoicing logic lives in a ten-year-old monolith. It calculates line totals, discounts, proration for mid-cycle plan changes, credits, and rounding. You are moving it into a new billing service. The new code has good unit tests, and those tests pass. You still do not trust it.

The reason is that the old code encodes a decade of decisions nobody wrote down. A customer in one region gets a rounding rule from a 2017 bug fix. Accounts migrated from an acquired company carry discount codes in a format the new service has never seen. Leap-day prorations behave in a way that the finance team relies on. Your test suite covers the cases you thought of; production holds the cases you did not. As GitHub's engineers put it when they rewrote their permissions system, buggy software over time produces buggy data, and tests built on clean fixtures will not exercise it.

Switching the new service on for a small slice of customers, as a [Canary Release](../canary-release/) would, means some real invoices will be wrong before you find out. For invoices, one wrong answer is a support ticket, a refund, or a compliance problem. You need to see the new service's answers on real data without anyone receiving them.

## Context and forces

- **Correctness matters more than speed of rollout.** Money, permissions, and compliance calculations cannot be "mostly right".
- **Tests cannot cover reality.** The legacy behavior is the de facto specification, and nobody can enumerate it.
- **Production data is messy.** Real inputs include historical anomalies that no fixture reproduces.
- **Users must not notice.** Latency, errors, and side effects from the new code must not reach them during verification.
- **Running everything twice costs capacity.** Doubling the work for every request may be unaffordable.
- **Some differences are expected.** Timestamps, generated identifiers, and fixed bugs will differ, and the comparison must tolerate them without hiding real defects.

## Solution

Call both implementations for the same input. Treat the old implementation as the source of truth: its result is the one you return, and its errors are the ones you raise. Run the new implementation alongside, catch everything it throws, give it a strict time budget, and compare its result with the old one. Publish the outcome (match, mismatch, candidate error, candidate timeout) along with enough context to investigate.

The participants are:

- **Caller**: the code that needs a result. It sees only the control result.
- **Control**: the existing, trusted implementation.
- **Candidate**: the new implementation under evaluation. Its result is never returned, and its failures never propagate.
- **Comparator**: decides whether two results are equivalent. It normalizes or ignores fields that are expected to differ, and it reports precisely what differs when they do not match.
- **Reporter**: records outcomes, timings, and mismatch details, usually as metrics plus sampled logs.
- **Sampler**: decides which requests are run in parallel, so the extra load stays within budget.

Most parallel runs live behind a [Branch by Abstraction](../branch-by-abstraction/) seam: the abstraction already gives you one place where both implementations can be called, and the parallel run is a third implementation of the same interface that wraps the other two. Newman calls that combination "verify branch by abstraction".

Parallel Run is often confused with neighbors in the catalog. [Traffic Mirroring](../traffic-mirroring/) copies requests to a second deployment at the infrastructure level and discards the responses; it can feed a candidate, but on its own it compares nothing. A [Dark Launch](../dark-launch/) exercises new functionality in production while hiding it from users, usually to test load rather than to prove equivalence with an old implementation. A [Canary Release](../canary-release/) gives the new version's real answers to a subset of users. [A/B Testing](../a-b-testing/) deliberately serves different behavior to compare business outcomes. Parallel Run is the one whose purpose is to compare two implementations' answers to identical inputs while users see only the old one.

## Structure

```mermaid
sequenceDiagram
    participant Caller
    participant Run as ParallelRun
    participant Control as Legacy invoicing
    participant Candidate as Billing service
    participant Reporter
    Caller->>Run: calculateInvoice(account, period)
    par
        Run->>Control: calculate
        Control-->>Run: control result
    and
        Run->>Candidate: calculate (with timeout)
        Candidate-->>Run: candidate result or error
    end
    Run-->>Caller: control result
    Run->>Reporter: match, mismatch, error, or timeout
```

The caller asks for an invoice. The parallel run starts both implementations at once, so the candidate adds no latency unless it is the slower of the two, and even then the control result is returned as soon as it is ready. The comparison and the report happen off the caller's path. The caller cannot tell that an experiment happened.

## Example

The generic experiment runner below treats the control as authoritative, isolates the candidate behind a timeout and a `try`/`catch`, samples traffic, and reports asynchronously.

```typescript
// experiments/parallel-run.ts
export type Outcome =
  | { kind: "match" }
  | { kind: "mismatch"; differences: string[] }
  | { kind: "candidate-error"; message: string }
  | { kind: "candidate-timeout" }
  | { kind: "control-error" };

export interface ExperimentReport {
  experiment: string;
  outcome: Outcome;
  controlMs: number;
  candidateMs: number | null;
  context: Record<string, string>;
}

export interface ParallelRunOptions<TInput, TResult> {
  name: string;
  control: (input: TInput) => Promise<TResult>;
  candidate: (input: TInput, signal: AbortSignal) => Promise<TResult>;
  compare: (control: TResult, candidate: TResult) => string[]; // empty means equivalent
  context: (input: TInput) => Record<string, string>;
  report: (report: ExperimentReport) => void;
  sampleRate: number;        // 0..1
  candidateTimeoutMs: number;
  random?: () => number;     // injectable for tests
}

type CandidateResult<T> =
  | { ok: true; value: T; ms: number }
  | { ok: false; timedOut: boolean; message: string; ms: number };

export class ParallelRun<TInput, TResult> {
  constructor(private readonly options: ParallelRunOptions<TInput, TResult>) {}

  async run(input: TInput): Promise<TResult> {
    const random = this.options.random ?? Math.random;
    if (random() >= this.options.sampleRate) return this.options.control(input);

    const candidate = this.runCandidate(input); // never rejects
    const started = performance.now();
    try {
      const controlResult = await this.options.control(input);
      const controlMs = performance.now() - started;
      void candidate.then((c) => this.publish(input, controlResult, controlMs, c));
      return controlResult;
    } catch (error) {
      void candidate.then((c) =>
        this.send(input, { kind: "control-error" }, performance.now() - started, c.ms),
      );
      throw error; // the control's failure is the caller's failure, exactly as before
    }
  }

  private async runCandidate(input: TInput): Promise<CandidateResult<TResult>> {
    const started = performance.now();
    const signal = AbortSignal.timeout(this.options.candidateTimeoutMs);
    try {
      const value = await this.options.candidate(input, signal);
      return { ok: true, value, ms: performance.now() - started };
    } catch (error) {
      return {
        ok: false,
        timedOut: signal.aborted,
        message: error instanceof Error ? error.message : String(error),
        ms: performance.now() - started,
      };
    }
  }

  private publish(input: TInput, control: TResult, controlMs: number, c: CandidateResult<TResult>): void {
    let outcome: Outcome;
    if (!c.ok) {
      outcome = c.timedOut ? { kind: "candidate-timeout" } : { kind: "candidate-error", message: c.message };
    } else {
      try {
        const differences = this.options.compare(control, c.value);
        outcome = differences.length === 0 ? { kind: "match" } : { kind: "mismatch", differences };
      } catch (error) {
        outcome = { kind: "candidate-error", message: `comparator failed: ${String(error)}` };
      }
    }
    this.send(input, outcome, controlMs, c.ms);
  }

  private send(input: TInput, outcome: Outcome, controlMs: number, candidateMs: number | null): void {
    try {
      this.options.report({
        experiment: this.options.name,
        outcome,
        controlMs,
        candidateMs,
        context: this.options.context(input),
      });
    } catch {
      // Reporting must never affect the caller.
    }
  }
}
```

Here it is wired into invoicing. The comparator ignores fields that are expected to differ (generated invoice IDs, timestamps) and compares money in integer cents so floating-point noise cannot produce false mismatches.

```typescript
// billing/invoice-experiment.ts
import { ParallelRun } from "../experiments/parallel-run.js";

interface InvoiceRequest { accountId: string; periodStart: string; periodEnd: string }
interface InvoiceLine { code: string; description: string; amountCents: number }
interface Invoice {
  invoiceId: string;
  generatedAt: string;
  currency: string;
  lines: InvoiceLine[];
  totalCents: number;
}

function compareInvoices(control: Invoice, candidate: Invoice): string[] {
  const differences: string[] = [];
  if (control.currency !== candidate.currency) {
    differences.push(`currency: ${control.currency} vs ${candidate.currency}`);
  }
  if (control.totalCents !== candidate.totalCents) {
    differences.push(`totalCents: ${control.totalCents} vs ${candidate.totalCents}`);
  }
  const byCode = new Map(candidate.lines.map((l) => [l.code, l]));
  for (const line of control.lines) {
    const other = byCode.get(line.code);
    if (!other) differences.push(`line ${line.code}: missing in candidate`);
    else if (other.amountCents !== line.amountCents) {
      differences.push(`line ${line.code}: ${line.amountCents} vs ${other.amountCents}`);
    }
    byCode.delete(line.code);
  }
  for (const extra of byCode.keys()) differences.push(`line ${extra}: only in candidate`);
  return differences; // invoiceId, generatedAt, and descriptions are deliberately ignored
}

const invoiceExperiment = new ParallelRun<InvoiceRequest, Invoice>({
  name: "invoice-calculation-v2",
  control: (req) => legacyInvoicing.calculate(req),
  candidate: async (req, signal) => {
    const response = await fetch("http://billing.internal/v1/invoices/preview", {
      method: "POST", // a preview endpoint: computes, persists nothing
      headers: { "content-type": "application/json" },
      body: JSON.stringify(req),
      signal,
    });
    if (!response.ok) throw new Error(`billing preview returned ${response.status}`);
    return (await response.json()) as Invoice;
  },
  compare: compareInvoices,
  context: (req) => ({ accountId: req.accountId, period: `${req.periodStart}..${req.periodEnd}` }),
  report: (r) => {
    metrics.increment(`experiment.${r.experiment}.${r.outcome.kind}`);
    if (r.outcome.kind !== "match") logger.warn("invoice experiment", r);
  },
  sampleRate: 0.25,
  candidateTimeoutMs: 800,
});

export async function calculateInvoice(req: InvoiceRequest): Promise<Invoice> {
  return invoiceExperiment.run(req);
}

declare const legacyInvoicing: { calculate(req: InvoiceRequest): Promise<Invoice> };
declare const metrics: { increment(name: string): void };
declare const logger: { warn(message: string, data: unknown): void };
```

The candidate calls a preview endpoint that computes an invoice without saving it. That is the single most important design decision here: if the candidate wrote invoices or charged cards, the experiment would double-bill customers. When the mismatch rate has been zero for long enough (say, two full billing cycles, so monthly and annual plans both appear), you replace `invoiceExperiment.run` with a direct call to the billing service, keeping the legacy path behind a [Feature Toggle](../feature-toggle/) for quick rollback.

## When to use

- You are replacing logic whose output can be compared directly: calculations, pricing, permissions, search ranking, data transformations, query results.
- The legacy behavior is the real specification and is poorly documented.
- A wrong answer in production is expensive enough that you want proof before any user sees the new result.
- You can make the candidate free of side effects, or point its side effects at a harmless destination.
- You have the capacity to run a sample of requests twice.

## When to not use

- The operation is mostly a side effect (sending an email, charging a card, publishing an order) and you cannot stub or redirect that effect for the candidate.
- The new implementation is meant to behave differently, for example a redesigned recommendation algorithm. Use [A/B Testing](../a-b-testing/) to compare outcomes instead.
- Results are inherently nondeterministic (random sampling, live prices that change by the millisecond) and you cannot normalize them for comparison.
- The extra load would hurt a shared dependency, such as a database that both implementations read heavily.
- The change is small and well covered by tests, so the experiment would cost more than it reveals.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Verifies the new code on real production data and real edge cases | Runs work twice, adding load and cost |
| Users see no change in behavior during verification | Side effects in the candidate can cause real damage if not isolated |
| Produces measurable evidence (mismatch rate, latency) for the switch decision | Comparators take real effort and can hide bugs if they ignore too much |
| Surfaces undocumented legacy behavior that tests missed | Logged mismatches may contain sensitive data that needs protection |
| Measures the candidate's performance under real load | Adds code on the critical path that must itself be robust |

The central tension is between fidelity and safety. The closer the candidate runs to the real production path (real data, real dependencies, real writes), the more you learn, and the more it can hurt. Resolve it by keeping the candidate read-only or pointed at shadow resources, by sampling, and by making the experiment wrapper so defensive that no exception, timeout, or reporting failure in the candidate can ever reach the caller.

## Implementation notes

- **Never return the candidate's result** while verifying. The moment you do, you are running a canary, not a parallel run.
- **Isolate side effects.** Use preview or dry-run endpoints, write to shadow tables, or inject a recording stub for outbound effects such as email. Newman suggests using spies to check that the candidate would have produced the right side effect without performing it.
- **Budget the candidate.** Give it a timeout shorter than your service's own latency objective, and sample a fraction of requests rather than all of them.
- **Write the comparator carefully.** Normalize what is expected to differ (identifiers, timestamps, ordering of unordered collections) and compare everything else precisely. Report which fields differ, not merely that they do.
- **Triage mismatches by category.** Group them by difference type. Often one root cause explains thousands of mismatches; sometimes the old system is the one that is wrong, and the finance or product owner decides which behavior to keep.
- **Mind privacy.** Mismatch logs contain production data. Redact or tokenize personal fields, and apply the same retention rules as the source data.
- **Run long enough to see the cycles.** Monthly jobs, quarter ends, and daylight-saving changes only appear if the experiment spans them.
- **Offline variants exist.** For batch systems, you can run the new pipeline on yesterday's inputs and diff the outputs, which avoids latency concerns entirely.

## Known uses

- GitHub built Scientist (a Ruby library) to rewrite its repository permissions code and open-sourced it in 2016. It later described using Scientist to move merge-commit creation to libgit2 in "Move Fast and Fix Things".
- Scientist has been ported to other languages, including Scientist.NET for .NET.
- Twitter released Diffy, a tool that sends the same request to a candidate and to two instances of the primary, so it can filter out nondeterministic noise before reporting differences. It is now maintained as the Open Diffy project.
- Financial and payroll system conversions have used parallel running for decades, operating the old and new systems side by side and reconciling outputs before decommissioning the old one.

## Related patterns

- [Branch by Abstraction](../branch-by-abstraction/): provides the seam where a parallel run usually lives, and the toggle that performs the eventual switch.
- [Strangler Fig Application](../strangler-fig-application/): moves functionality piece by piece; a parallel run verifies each piece before it is cut over.
- [Traffic Mirroring](../traffic-mirroring/): duplicates requests at the network layer and discards the copy's response; useful for feeding a candidate, silent about correctness.
- [Dark Launch](../dark-launch/): exercises hidden functionality in production, usually to test capacity rather than equivalence.
- [Canary Release](../canary-release/): the step after a parallel run, when a slice of users starts receiving the new answers.
- [Feature Toggle](../feature-toggle/): turns the experiment on and off and performs the final switch.
- [Characterization Test](../characterization-test/): pins down legacy behavior with recorded examples offline; a parallel run does the same against live traffic.
- [A/B Testing](../a-b-testing/): compares deliberately different behavior by business outcome, the opposite goal.

## References and further reading

- Sam Newman, *Monolith to Microservices*, O'Reilly Media, 2019, chapter 3 (the Parallel Run pattern, and the "verify branch by abstraction" variation). <https://samnewman.io/books/monolith-to-microservices/>
- Jesse Toth, "Scientist: Measure Twice, Cut Once", The GitHub Blog, 2016. <https://github.blog/2016-02-03-scientist/>
- Vicent Martí, "Move Fast and Fix Things", The GitHub Blog, 2015. <https://github.blog/2015-12-15-move-fast/>
- GitHub, Scientist source repository and documentation. <https://github.com/github/scientist>
- Scientist.NET source repository. <https://github.com/scientistproject/Scientist.net>
- Open Diffy source repository. <https://github.com/opendiffy/diffy>
- Martin Fowler, "BranchByAbstraction", martinfowler.com, 2014. <https://martinfowler.com/bliki/BranchByAbstraction.html>
- Microsoft, "Strangler Fig pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/strangler-fig>
- Wikipedia, "Parallel running". <https://en.wikipedia.org/wiki/Parallel_running>
