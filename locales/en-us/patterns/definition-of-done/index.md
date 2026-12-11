---
title: Definition of Done
slug: definition-of-done
category: organizational
kind: pattern
summary: Agree on one explicit, shared checklist of quality criteria that every piece of work must meet before anyone may call it done.
aliases:
  - DoD
  - Done Criteria
tags:
  - agile
  - scrum
  - quality
  - process
related:
  - user-story
  - deployment-pipeline
  - continuous-integration
  - code-review
  - behavior-driven-development
  - timeboxing
  - work-in-progress-limit
  - smoke-test
---

# Definition of Done

## Summary

A Definition of Done (DoD) is a short, explicit list of quality criteria that a team applies to every work item before it counts as complete: for example, code reviewed, tests passing, documentation updated, deployed to staging. It is shared by everyone working on the product and does not change from story to story. Its purpose is to make "done" mean the same thing to everyone, so that finished work is truly releasable and no hidden work trails behind it.

## Also known as

DoD, done criteria. In [Scrum](https://en.wikipedia.org/wiki/Scrum_(project_management)), the Definition of Done is formally the commitment attached to the Increment.

## Intent

Make the quality bar for finished work explicit, shared, and consistent, so that progress reports are honest, increments are releasable, and undone work does not accumulate silently as [technical debt](https://en.wikipedia.org/wiki/Technical_debt).

## Problem

At the end of an iteration, a team building a payments dashboard reports eight stories done. The product owner tries to release three of them and discovers that one has no tests for its error paths, one was never deployed beyond a developer's laptop, and one changed the public API without updating the reference documentation that partner integrators rely on. The developers are surprised: to them, "done" meant "the code works on my branch and the pull request is merged".

Nobody lied. Each person had a private, reasonable definition of done. The developer thought of code, the tester of test coverage, the product owner of something customers can use. The gap between those definitions is real work (testing, documentation, deployment, security review) that no one planned and no one sees until release day. It accumulates sprint after sprint as "undone work", and a release becomes a stabilization project of unknown size.

## Context and forces

- **"Done" is ambiguous.** Different roles naturally think of different endpoints.
- **Hidden work distorts planning.** If velocity counts items that still need testing and deployment, forecasts are fiction.
- **Quality pressure peaks at the end of a timebox.** Without an explicit bar, testing and documentation are the first things cut.
- **Checklists can become bureaucracy.** A list of thirty items nobody reads is worse than five that everyone honors.
- **Capabilities grow over time.** A team that cannot yet deploy automatically cannot include "deployed to production" today, but should aspire to it.
- **Many teams, one product.** When several teams contribute to one release, their definitions must be compatible or integration fails.

## Solution

Write down, as a team, the criteria that every increment must satisfy, make the list visible, and apply it to every item without exception. Work that does not meet the Definition of Done is not done: it is not demonstrated, not counted, and not released. Under the 2020 Scrum Guide, an item that does not meet the Definition of Done cannot be released or presented at the Sprint Review, and returns to the Product Backlog for future consideration.

The participants are:

- **The Definition of Done**: a short, specific list of criteria, ideally checkable, that applies to all work items. Typical entries cover code review, automated tests, static analysis, documentation, security checks, and deployment to a given environment.
- **The team**: owns and maintains the definition, and holds itself to it. When an organization has a standard Definition of Done, the Scrum Guide treats it as the minimum that teams must follow.
- **Acceptance criteria**: per-item conditions that describe *what* a specific [User Story](../user-story/) must do. The Definition of Done describes the *quality bar* that applies to every item. An item is done when it meets both.
- **Automation**: the [Deployment Pipeline](../deployment-pipeline/) and [Continuous Integration](../continuous-integration/) checks that enforce as many criteria as possible mechanically.
- **The retrospective**: the regular moment where the team strengthens the definition as its capabilities grow.

### How it differs from its neighbors

Acceptance criteria and [Behavior-Driven Development](../behavior-driven-development/) scenarios are per-story; the Definition of Done is universal. A deployment pipeline's quality gates are the automated *enforcement* of parts of a Definition of Done, but the definition also covers things no pipeline checks, such as a product owner's review or an updated runbook. [Code Review](../code-review/) is usually one item on the list. Some teams also keep a "definition of ready" describing when an item is clear enough to start; it governs entry into work, while the Definition of Done governs exit.

## Structure

```mermaid
flowchart LR
    S[Story with acceptance criteria] --> W[Work]
    W --> A{Acceptance criteria met?}
    A -- no --> W
    A -- yes --> D{Definition of Done met?}
    D -- no --> W
    D -- yes --> I[Part of the releasable increment]
    DoD[Shared Definition of Done] -. applies to every item .-> D
    CI[Pipeline checks] -. automate part of .-> D
```

Every story carries its own acceptance criteria, but passes through the same Definition of Done gate. Automated pipeline checks satisfy most criteria; a few remain human judgments. Only items that clear both gates join the increment. The feedback arrows run back to work, never forward to "done with exceptions".

## Example

A practical way to keep a Definition of Done honest is to encode it as data and evaluate as much of it as possible in the pipeline. This TypeScript expresses the payments team's definition as a list of named criteria, some automated and some requiring a recorded human sign-off.

```typescript
interface ChangeEvidence {
  itemId: string;
  approvals: { reviewer: string; author: boolean }[];
  testResults: { passed: number; failed: number; skipped: number };
  lineCoveragePercent: number;
  changedFiles: string[];
  openApiChanged: boolean;
  docsUpdated: boolean;
  staticAnalysisErrors: number;
  highSeverityVulnerabilities: number;
  stagingDeploy?: { version: string; smokeTestsPassed: boolean };
  signOffs: Partial<Record<"product-owner" | "security", string>>; // role -> who signed
}

type Check = { kind: "automated"; test: (e: ChangeEvidence) => boolean } | { kind: "sign-off"; role: keyof ChangeEvidence["signOffs"] };

interface Criterion {
  id: string;
  description: string;
  check: Check;
  appliesTo?: (e: ChangeEvidence) => boolean; // default: every item
}

export const paymentsDefinitionOfDone: readonly Criterion[] = [
  {
    id: "peer-reviewed",
    description: "Reviewed and approved by at least one engineer other than the author",
    check: { kind: "automated", test: (e) => e.approvals.some((a) => !a.author) },
  },
  {
    id: "tests-green",
    description: "All automated tests pass, none skipped without a linked ticket",
    check: { kind: "automated", test: (e) => e.testResults.failed === 0 && e.testResults.skipped === 0 },
  },
  {
    id: "coverage",
    description: "Line coverage of changed modules is at least 80%",
    check: { kind: "automated", test: (e) => e.lineCoveragePercent >= 80 },
  },
  {
    id: "static-analysis",
    description: "No static analysis errors and no high-severity dependency vulnerabilities",
    check: { kind: "automated", test: (e) => e.staticAnalysisErrors === 0 && e.highSeverityVulnerabilities === 0 },
  },
  {
    id: "api-docs",
    description: "Public API reference updated when the OpenAPI contract changes",
    check: { kind: "automated", test: (e) => e.docsUpdated },
    appliesTo: (e) => e.openApiChanged,
  },
  {
    id: "on-staging",
    description: "Deployed to staging and smoke tests pass",
    check: { kind: "automated", test: (e) => e.stagingDeploy?.smokeTestsPassed === true },
  },
  {
    id: "security-review",
    description: "Security sign-off for changes touching card data handling",
    check: { kind: "sign-off", role: "security" },
    appliesTo: (e) => e.changedFiles.some((f) => f.startsWith("src/card-vault/")),
  },
  {
    id: "po-accepted",
    description: "Product owner has accepted the item against its acceptance criteria",
    check: { kind: "sign-off", role: "product-owner" },
  },
];

export interface DoneReport {
  itemId: string;
  done: boolean;
  unmet: { id: string; description: string }[];
}

export function evaluateDone(e: ChangeEvidence, dod: readonly Criterion[]): DoneReport {
  const unmet = dod
    .filter((c) => c.appliesTo?.(e) ?? true)
    .filter((c) => (c.check.kind === "automated" ? !c.check.test(e) : !e.signOffs[c.check.role]))
    .map(({ id, description }) => ({ id, description }));
  return { itemId: e.itemId, done: unmet.length === 0, unmet };
}
```

The pipeline calls `evaluateDone` before an item may be moved to "Done" on the board, and posts the result on the pull request.

```typescript
const evidence: ChangeEvidence = {
  itemId: "PAY-482",
  approvals: [{ reviewer: "mira", author: false }],
  testResults: { passed: 412, failed: 0, skipped: 0 },
  lineCoveragePercent: 86.4,
  changedFiles: ["src/refunds/partial-refund.ts", "openapi/payments.yaml"],
  openApiChanged: true,
  docsUpdated: false,
  staticAnalysisErrors: 0,
  highSeverityVulnerabilities: 0,
  stagingDeploy: { version: "2026.12.11-3", smokeTestsPassed: true },
  signOffs: { "product-owner": "dana" },
};

const report = evaluateDone(evidence, paymentsDefinitionOfDone);
if (!report.done) {
  console.log(`${report.itemId} is not done:`);
  for (const u of report.unmet) console.log(`  - ${u.id}: ${u.description}`);
  process.exitCode = 1;
}
// PAY-482 is not done:
//   - api-docs: Public API reference updated when the OpenAPI contract changes
```

The partial refund feature works, has been accepted by the product owner, and runs on staging. It still is not done, because integrators would see an undocumented change. That is precisely the gap the payments team was blindsided by before. The security criterion does not apply, because no card-vault file changed. Keeping the definition in version control also gives the team a history of how its quality bar has grown.

## When to use

- Any team delivering software incrementally, where "finished" needs to mean "releasable" without further hidden work.
- Several roles (developers, testers, designers, operations) contribute to each item and may each assume a different endpoint.
- Several teams contribute to one product and their increments must integrate cleanly; they need a shared or compatible definition.
- Velocity or throughput numbers are used for forecasting, and must count only truly finished work.
- Releases have turned into stabilization phases, a sign that undone work is piling up.

## When to not use

- As a substitute for per-item acceptance criteria. The Definition of Done says nothing about what a particular feature should do.
- For throwaway work such as a [Spike](../spike/), whose output is knowledge rather than a releasable increment; give it its own lightweight exit criteria.
- As a long compliance checklist imposed from outside the team and never revisited. A definition nobody owns gets ticked, not honored.
- When it bundles aspirations the team cannot yet meet ("deployed to production" with no access to production). Every item then fails, and the definition is ignored. Start with what is achievable and raise the bar deliberately.
- As a gate added only at the end of a release. Its value comes from applying it to each item as it finishes.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Shared, explicit meaning of "done" across roles | Takes effort to agree on and to keep current |
| Progress reports and forecasts reflect releasable work | Items take longer to finish, at least at first, because hidden work is now visible |
| Prevents undone work from piling up into release crunches | Can become a box-ticking ritual if criteria are vague or not enforced |
| Quality stays constant even under timebox pressure | A one-size definition can be heavy for trivial changes |
| Encourages automation of repeatable checks | Organization-wide definitions can clash with a team's context |

The central tension is between rigor and practicality. A strong definition makes every increment trustworthy, but each criterion costs time on every item, and an overambitious list collapses into exceptions. A weak definition is easy to meet and leaves the hidden work in place. The way through is to treat the definition as a living agreement: start with criteria the team can honestly meet on every item, automate them so they cost little, and add one stronger criterion at a time in retrospectives as capabilities grow. Applied this way, a [Timeboxing](../timeboxing/) cadence flexes scope, never the bar.

## Implementation notes

- **Keep it short and testable.** Five to ten specific criteria beat a page of aspirations. "Tests written" is vague; "all tests pass, none skipped" is checkable.
- **Automate what you can.** Let the pipeline enforce tests, analysis, coverage thresholds, and deployment; keep human sign-offs for genuine judgment calls.
- **Make it visible.** Put it on the board, in the repository, and in the pull request template.
- **Use conditional criteria sparingly.** Rules such as "security review when card-handling code changes" are useful, but too many conditions make the definition hard to reason about.
- **Never mark partially done.** An item that fails the definition goes back to work or back to the backlog; do not count it with a footnote.
- **Revisit in retrospectives.** Raising the bar, for example from "deployed to staging" to "deployed to production behind a flag", is a sign of a maturing team.
- **Align across teams.** When multiple teams share a product, agree on one common definition, and let teams add stricter local criteria on top.
- **Combine with flow limits.** With a [Work-in-Progress Limit](../work-in-progress-limit/), only items meeting the definition free a slot, which keeps "almost done" work from hiding outside the limit.

## Related patterns

- [User Story](../user-story/): carries the item-specific acceptance criteria that sit alongside the Definition of Done.
- [Deployment Pipeline](../deployment-pipeline/): automates and enforces much of the definition.
- [Continuous Integration](../continuous-integration/): makes "integrated and tested" a criterion that is checked on every commit.
- [Code Review](../code-review/): a near-universal entry on the list.
- [Behavior-Driven Development](../behavior-driven-development/): expresses acceptance criteria as executable scenarios.
- [Smoke Test](../smoke-test/): a common criterion for "deployed and working" in an environment.
- [Timeboxing](../timeboxing/): fixes time and flexes scope, with the Definition of Done holding quality constant.
- [Work-in-Progress Limit](../work-in-progress-limit/): uses the definition to decide when an item leaves the system.

## References and further reading

- Ken Schwaber and Jeff Sutherland, *The Scrum Guide*, 2020. Defines the Definition of Done as the commitment for the Increment. <https://scrumguides.org/scrum-guide.html>
- Mike Cohn, *Succeeding with Agile: Software Development Using Scrum*, Addison-Wesley, 2009.
- Ken Schwaber, *Agile Project Management with Scrum*, Microsoft Press, 2004.
- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010.
- Nicole Forsgren, Jez Humble, and Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018.
- Agile Alliance, "Definition of Done", Agile Glossary. <https://agilealliance.org/glossary/definition-of-done/>
- Martin Fowler, "TechnicalDebt", martinfowler.com. <https://martinfowler.com/bliki/TechnicalDebt.html>
- Wikipedia, "Scrum (project management)". <https://en.wikipedia.org/wiki/Scrum_(project_management)>
