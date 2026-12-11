---
title: Code Review
slug: code-review
category: organizational
kind: pattern
summary: Have someone other than the author examine every change before it is merged, to find defects, share knowledge, and keep the codebase coherent.
aliases:
  - Peer Review
  - Modern Code Review
  - Pull Request Review
tags:
  - code-quality
  - collaboration
  - knowledge-sharing
  - version-control
related:
  - pair-programming
  - mob-programming
  - collective-code-ownership
  - continuous-integration
  - trunk-based-development
  - long-lived-feature-branch
  - bikeshedding
  - architecture-decision-record
---

# Code Review

## Summary

Code review is the practice of having one or more people other than the author read a change and approve it, or ask for improvements, before it becomes part of the shared codebase. It began as formal, meeting-based inspection and is now usually a lightweight, tool-based, asynchronous review of a pull request or change list. Its stated goal is finding defects; in practice, its larger benefits are knowledge sharing, consistency, and catching design problems before they spread.

## Also known as

Peer Review, Modern Code Review (the research term for lightweight, tool-based review), Pull Request Review, and, for the formal variant, [Software Inspection](https://en.wikipedia.org/wiki/Software_inspection) or Fagan Inspection.

## Intent

Put a second pair of eyes on every change before it is integrated, so that defects, unclear code, and design drift are caught early and knowledge of each change is shared with at least one other person.

## Problem

A payments team of eight merges directly to the main branch after their own testing. Over six months, three incidents trace back to changes that any colleague would have questioned: a refund path that used floating-point arithmetic for money, a retry loop without a limit, and a database migration that locked a large table during business hours. Meanwhile, the codebase has drifted into three different error-handling styles, two HTTP clients, and a module that only its author understands. When that author moves to another team, nobody can confidently change the settlement logic.

None of these problems required genius to spot. Each required only that someone other than the author look at the change and ask a question before it shipped. The team's process gave them no moment where that would happen, and no shared place where conventions were discussed and enforced.

## Context and forces

- **Authors are blind to their own assumptions.** You read what you meant to write, not what you wrote.
- **Defects are cheaper to fix early.** A bug found in review costs minutes; the same bug in production costs an incident.
- **Review takes time and attention.** Reviewers have their own work, and waiting for review adds lead time.
- **Large changes defeat reviewers.** Attention drops quickly as a diff grows, and huge changes get approved unread.
- **Review can become gatekeeping.** Reviewers can block on taste, and authors can feel judged rather than helped.
- **Tools and automation can carry part of the load.** Formatting, linting, and type checking do not need human eyes.

## Solution

Before a change is merged, at least one qualified person other than the author reviews it, and the merge is blocked until they approve. Keep changes small, automate everything mechanical, and focus human review on correctness, design, readability, and tests.

The participants are:

- **Author**: prepares a small, self-contained change with a clear description of what it does and why, and reviews it themselves first.
- **Reviewer**: reads the change, runs it if needed, asks questions, suggests improvements, and approves when the change improves the overall health of the codebase, even if it is not perfect.
- **Code owners**: people or teams responsible for an area, who must be among the reviewers for changes there. GitHub's CODEOWNERS file and Gerrit's owner plugins encode this.
- **Review tool**: GitHub, GitLab, [Gerrit](https://en.wikipedia.org/wiki/Gerrit_(software)), Phabricator-style tools, or similar, which show the diff, hold the discussion, and record the approval.
- **Automation**: [Continuous Integration](../continuous-integration/), linters, formatters, type checkers, and [static program analysis](https://en.wikipedia.org/wiki/Static_program_analysis) that run before human review so reviewers do not spend attention on mechanical issues.

The modern practice descends from Michael Fagan's inspections at IBM in the 1970s, which used formal meetings, defined roles (moderator, reader, author, inspectors), and checklists. They worked, but they were expensive. Lightweight, tool-based review kept the core idea (someone else reads the change) and dropped the meeting. Alberto Bacchelli and Christian Bird's 2013 study at Microsoft found that although developers name finding defects as their main motivation, a large share of review comments concern code improvements, understanding, and knowledge transfer instead.

Code review is asynchronous and happens after the code is written. [Pair Programming](../pair-programming/) and [Mob Programming](../mob-programming/) are synchronous alternatives that review while the code is written. Many teams combine them: paired changes get a lighter review or none, and solo changes get a full review.

## Structure

```mermaid
sequenceDiagram
    participant A as Author
    participant CI as CI checks
    participant R as Reviewer (code owner)
    participant M as Main branch
    A->>CI: push small change
    CI-->>A: lint, types, tests pass
    A->>R: request review with description
    R-->>A: questions and suggestions
    A->>CI: push fixes
    CI-->>R: checks pass again
    R-->>A: approve this revision
    A->>M: merge
```

The author pushes a change and automation checks it first. A reviewer who owns the affected code reads it and comments. The author responds with fixes, which rerun the checks. Approval applies to a specific revision; if the author pushes again after approval, many teams require a fresh look. Only then does the change reach the main branch.

## Example

Most review policy lives in a hosting platform's settings, but the rules are worth understanding precisely, and many teams add a custom check for rules the platform lacks. The TypeScript below evaluates a pull request against a review policy: required code owners by path (with "last matching rule wins", the same precedence GitHub uses for CODEOWNERS), a minimum number of approvals, no self-approval, approvals invalidated by new commits, and a size warning that nudges authors toward smaller changes.

```typescript
interface OwnershipRule {
  pattern: string;          // path prefix, for example "services/payments/"
  owners: readonly string[];
}

interface Review {
  reviewer: string;
  state: "approved" | "changes_requested" | "commented";
  commitSha: string;        // revision the reviewer saw
  teams: readonly string[];
}

interface PullRequest {
  author: string;
  headSha: string;
  changedFiles: readonly { path: string; additions: number; deletions: number }[];
  reviews: readonly Review[];
}

interface ReviewPolicy {
  minApprovals: number;
  dismissStaleApprovals: boolean;
  maxChangedLinesBeforeWarning: number;
}

interface PolicyResult {
  mergeable: boolean;
  missingOwners: string[];
  blockingReviewers: string[];
  validApprovals: string[];
  warnings: string[];
}

function ownersFor(path: string, rules: readonly OwnershipRule[]): readonly string[] {
  let owners: readonly string[] = [];
  for (const rule of rules) if (path.startsWith(rule.pattern)) owners = rule.owners; // last match wins
  return owners;
}

export function evaluate(pr: PullRequest, rules: readonly OwnershipRule[], policy: ReviewPolicy): PolicyResult {
  const latestByReviewer = new Map<string, Review>();
  for (const review of pr.reviews) {
    if (review.reviewer === pr.author) continue; // authors cannot approve their own change
    if (review.state !== "commented") latestByReviewer.set(review.reviewer, review);
  }

  const approvals = [...latestByReviewer.values()].filter(
    (r) => r.state === "approved" && (!policy.dismissStaleApprovals || r.commitSha === pr.headSha),
  );
  const blocking = [...latestByReviewer.values()].filter((r) => r.state === "changes_requested");

  const requiredOwners = new Set(pr.changedFiles.flatMap((f) => ownersFor(f.path, rules)));
  const satisfied = (owner: string) =>
    approvals.some((r) => r.reviewer === owner || r.teams.includes(owner));
  const missingOwners = [...requiredOwners].filter((o) => !satisfied(o));

  const warnings: string[] = [];
  const changedLines = pr.changedFiles.reduce((sum, f) => sum + f.additions + f.deletions, 0);
  if (changedLines > policy.maxChangedLinesBeforeWarning) {
    warnings.push(`${changedLines} changed lines; consider splitting so reviewers can read it carefully`);
  }
  const stale = [...latestByReviewer.values()].filter((r) => r.state === "approved" && r.commitSha !== pr.headSha);
  if (policy.dismissStaleApprovals && stale.length > 0) {
    warnings.push(`approvals from ${stale.map((r) => r.reviewer).join(", ")} predate the latest commit`);
  }

  return {
    mergeable: approvals.length >= policy.minApprovals && missingOwners.length === 0 && blocking.length === 0,
    missingOwners,
    blockingReviewers: blocking.map((r) => r.reviewer),
    validApprovals: approvals.map((r) => r.reviewer),
    warnings,
  };
}
```

A pull request on the payments team, run as a required status check:

```typescript
const rules: OwnershipRule[] = [
  { pattern: "", owners: ["@acme/backend"] },
  { pattern: "services/payments/", owners: ["@acme/payments"] },
  { pattern: "db/migrations/", owners: ["@acme/payments", "@acme/dba"] },
];

const pr: PullRequest = {
  author: "lucia",
  headSha: "c3f9e1a",
  changedFiles: [
    { path: "services/payments/refunds.ts", additions: 84, deletions: 12 },
    { path: "services/payments/refunds.test.ts", additions: 120, deletions: 0 },
    { path: "db/migrations/0042_add_refund_reason.sql", additions: 6, deletions: 0 },
  ],
  reviews: [
    { reviewer: "lucia", state: "approved", commitSha: "c3f9e1a", teams: ["@acme/payments"] },
    { reviewer: "dev", state: "approved", commitSha: "a71b0d2", teams: ["@acme/payments"] },
    { reviewer: "noor", state: "approved", commitSha: "c3f9e1a", teams: ["@acme/payments", "@acme/backend"] },
  ],
};

const result = evaluate(pr, rules, { minApprovals: 2, dismissStaleApprovals: true, maxChangedLinesBeforeWarning: 400 });
console.log(result);
// {
//   mergeable: false,
//   missingOwners: ["@acme/dba"],
//   blockingReviewers: [],
//   validApprovals: ["noor"],
//   warnings: ["approvals from dev predate the latest commit"]
// }
```

Lucia's own approval is ignored. Dev approved an earlier revision, so after Lucia pushed again that approval no longer counts. Noor's approval satisfies the payments owners, but the migration also needs a database reviewer. Exactly the migration that locked a table in the problem story now cannot merge without the person most likely to catch it. Notice that 222 changed lines is under the warning threshold; keeping changes that small is what makes careful review possible.

## When to use

- More than one person works on the codebase, and nobody is pairing or mobbing on every change.
- Changes touch high-risk areas: money, security, data migrations, concurrency, public APIs.
- You want knowledge of each change to live in at least two heads, and conventions to be discussed in context.
- Regulation or contracts require evidence that changes were reviewed, such as separation-of-duties controls.
- Open source or [Inner Source](../inner-source/) projects where contributors outside the owning team propose changes.

## When to not use

- The change was written in a pair or a mob. It has already been reviewed by at least one other person in real time; an extra asynchronous review mostly adds delay. Many teams make this an explicit exception.
- As a substitute for automation. If reviewers spend their time on formatting, import order, or type errors, add tools instead.
- As the main design discussion. Proposing an architecture in a 2,000-line pull request wastes both the author's and the reviewer's time; agree on the approach first with a design sketch, an [Architecture Decision Record](../architecture-decision-record/), or a [Request for Comments Process](../request-for-comments-process/).
- For trivial, low-risk changes in a high-trust team that practices "ship, show, ask": some changes can be merged and shown afterward, or merged without review at all.
- When review turnaround is measured in days and nobody will fix that. A slow review gate pushes teams toward large batches and [Long-Lived Feature Branch](../long-lived-feature-branch/) habits that cost more than review saves.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Catches defects, risky patterns, and unclear code before merge | Adds waiting time to every change |
| Spreads knowledge of each change to at least one more person | Large changes get superficial review and false confidence |
| Keeps conventions and design consistent across the codebase | Can turn into gatekeeping, nitpicking, or [Bikeshedding](../bikeshedding/) |
| Creates an auditable record of who reviewed what | Review load concentrates on a few senior people |
| Mentors less experienced developers in context | Finds design problems late, after the code is written |

The central tension is between thoroughness and flow. Every review is a queue, and the longer the queue, the larger the batches authors create to amortize the wait, which makes each review shallower. Google's published practices resolve this by asking reviewers to respond within one business day at most and to approve changes that improve the overall health of the code even if they are not perfect, and the 2018 case study by Sadowski and colleagues describes reviews of mostly small changes completed in a matter of hours. Keep changes small, review quickly, automate the mechanical parts, and move design discussion earlier, and review becomes a fast feedback loop rather than a gate.

## Implementation notes

- **Keep changes small.** A few hundred changed lines is a common practical ceiling. Split refactorings from behavior changes, and stack dependent changes.
- **Write a description.** Say what changed, why, and how it was tested. Link the ticket or decision record. Reviewers read the description first.
- **Automate first.** Formatters, linters, type checks, and tests run before review. Do not ask humans to do what a machine does better.
- **Set a turnaround expectation.** Start reviews within hours, not days. Treat review requests as higher priority than starting new work.
- **Separate must-fix from suggestions.** Prefix optional comments with "nit:" or "optional:" so the author knows what blocks the merge.
- **Be kind and specific.** Comment on the code, not the person. Explain why, and propose an alternative where you can.
- **Spread the load.** Rotate reviewers and use team-level code owners so review does not depend on one senior person, which also builds [Collective Code Ownership](../collective-code-ownership/).
- **Decide about stale approvals.** Requiring re-approval after new commits is safer; allowing small follow-up fixes without it is faster. Choose explicitly.
- **Review tests as seriously as code.** Missing or weak tests are the most common thing worth blocking on.

## Known uses

- Michael Fagan's inspection process at IBM, published in 1976, is the origin of systematic code review.
- Google requires review of essentially every change to its main repository and publishes its reviewer and author guides as "Google Engineering Practices".
- The Linux kernel reviews patches on mailing lists, where maintainers for each subsystem accept or reject changes. Eric Raymond's "given enough eyeballs, all bugs are shallow", known as [Linus's law](https://en.wikipedia.org/wiki/Linus%27s_law), is the open source argument for broad review.
- GitHub pull requests with required reviews and CODEOWNERS, GitLab merge requests with approval rules, and Gerrit's per-revision voting are the most common tool-based implementations.

## Related patterns

- [Pair Programming](../pair-programming/): synchronous review while writing; paired changes often need little or no later review.
- [Mob Programming](../mob-programming/): whole-team synchronous review that removes the review queue.
- [Collective Code Ownership](../collective-code-ownership/): review spreads the knowledge that makes shared ownership work, and team-level code owners avoid single gatekeepers.
- [Continuous Integration](../continuous-integration/): automated checks run before human review and keep integrations small.
- [Trunk-Based Development](../trunk-based-development/): pairs with small, fast reviews; slow reviews push teams away from it.
- [Long-Lived Feature Branch](../long-lived-feature-branch/): the anti-pattern that slow, heavy review encourages.
- [Bikeshedding](../bikeshedding/): the review failure mode of spending attention on trivial points.
- [Architecture Decision Record](../architecture-decision-record/): moves design decisions out of pull requests and into a reviewable, durable record.

## References and further reading

- Michael E. Fagan, "Design and code inspections to reduce errors in program development", *IBM Systems Journal*, vol. 15, no. 3, 1976. <https://doi.org/10.1147/sj.153.0182>
- Alberto Bacchelli and Christian Bird, "Expectations, Outcomes, and Challenges of Modern Code Review", *Proceedings of the 35th International Conference on Software Engineering (ICSE)*, IEEE, 2013. <https://doi.org/10.1109/ICSE.2013.6606617>
- Caitlin Sadowski, Emma Söderberg, Luke Church, Michal Sipko, and Alberto Bacchelli, "Modern Code Review: A Case Study at Google", *Proceedings of the 40th International Conference on Software Engineering: Software Engineering in Practice (ICSE-SEIP)*, ACM, 2018. <https://doi.org/10.1145/3183519.3183525>
- Google, "Google Engineering Practices Documentation: Code Review". <https://google.github.io/eng-practices/review/>
- Jason Cohen, *Best Kept Secrets of Peer Code Review*, SmartBear Software, 2006.
- Rouan Wilsenach, "Ship / Show / Ask", martinfowler.com, 2021. <https://martinfowler.com/articles/ship-show-ask.html>
- GitHub Docs, "About code owners". <https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners>
- Eric S. Raymond, *The Cathedral and the Bazaar*, O'Reilly Media, 1999.
- Wikipedia, "Code review". <https://en.wikipedia.org/wiki/Code_review>
