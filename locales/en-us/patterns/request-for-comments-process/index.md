---
title: Request for Comments Process
slug: request-for-comments-process
category: organizational
kind: pattern
summary: Propose significant changes as written documents that anyone affected can read and comment on for a set period before a decision is made.
aliases:
  - RFC Process
  - Request for Discussion
  - Design Document Review
tags:
  - decision-making
  - documentation
  - architecture
  - collaboration
related:
  - architecture-decision-record
  - architect-also-implements
  - code-review
  - inner-source
  - design-by-committee
  - bikeshedding
  - analysis-paralysis
  - community-of-practice
---

# Request for Comments Process

## Summary

A Request for Comments (RFC) process asks anyone proposing a significant change to write it up as a document, circulate it to everyone who might be affected, and collect comments for a defined period before a decision is made. It borrows its name and spirit from the [Request for Comments](https://en.wikipedia.org/wiki/Request_for_Comments) series that has shaped the Internet since 1969. Done well, it lets a growing organization make cross-cutting decisions in the open, asynchronously, and with a written trail.

## Also known as

RFC Process; Request for Discussion (RFD) at Oxide Computer Company; design documents or design reviews at many companies; enhancement proposals in open source (Python's PEPs, Kubernetes KEPs).

## Intent

Surface the knowledge, objections, and alternatives held across an organization before a significant decision is locked in, and make decision-making transparent, inclusive, and asynchronous rather than dependent on who was in a meeting.

## Problem

An e-commerce company has grown from three teams to fifteen. Last quarter, the checkout team decided to adopt a new message broker for order events. They picked it in a two-hour meeting with their tech lead and an architect, and started building. Six weeks later, the warehouse team discovered the decision when asked to consume the new events. They had already standardized on a different broker, had operational runbooks for it, and had an on-call rotation that knew it well. The data platform team found out a month after that, when their ingestion jobs could not read the new format.

Nobody acted in bad faith. The checkout team made a reasonable decision with the people in the room. But the room was too small, and nobody outside it knew a decision was being made. The cost of reconciling two brokers ran into months.

The opposite failure is just as common: every cross-team decision goes to a weekly architecture board, where a handful of people with crowded calendars become a bottleneck, and decisions happen only as fast as the board meets.

## Context and forces

- **Knowledge is distributed.** The people who know about a constraint are often not the people making the decision.
- **Meetings do not scale.** Synchronous review needs everyone's calendar at once and leaves no written record of the reasoning.
- **Writing clarifies thinking.** Many proposals change, or are abandoned, while their authors write them down.
- **Openness invites noise.** More reviewers means more comments, including off-topic ones and debates about trivia.
- **Decisions need an end.** Discussion without a deadline or a decider drifts into [Analysis Paralysis](../analysis-paralysis/).
- **Autonomy matters.** Teams should not need permission for every choice; only decisions that affect others should go through a wider process.

## Solution

Establish a lightweight, written process for decisions that cross team boundaries or are hard to reverse:

1. **Write.** The proposer writes an RFC from a template: problem, goals and non-goals, proposed design, alternatives considered, risks, rollout plan, and open questions.
2. **Publish.** The RFC goes somewhere everyone can find it, usually a repository (as a pull request) or a shared document space, and is announced to the people likely to be affected.
3. **Discuss.** Anyone may comment for a defined review period. The author answers, revises, and records what changed.
4. **Decide.** A clearly named decider (the author under an advice process, a small group of approvers, or a maintainers' team) accepts, rejects, or postpones the proposal. Some processes add a final comment period: a short last window, announced explicitly, after which the decision stands.
5. **Record.** The RFC's final state is preserved, and the decision is often distilled into an [Architecture Decision Record](../architecture-decision-record/).

The participants are:

- **Author**: owns the proposal, drives discussion, and revises it.
- **Reviewers**: anyone affected or knowledgeable; they comment, raise concerns, and suggest alternatives.
- **Decider**: the person or group accountable for the outcome, named in advance.
- **Shepherd** (optional): a senior person who helps the author navigate the process and keeps discussion on track.
- **RFC repository**: the searchable home for all proposals and their status.

The Internet Engineering Task Force (IETF), whose process is documented in RFC 2026, shows that the idea can scale to thousands of participants. Its decisions rest on [rough consensus](https://en.wikipedia.org/wiki/Consensus_decision-making) rather than unanimity, as RFC 7282 explains: the question is not whether everyone agrees, but whether every objection has been heard and addressed. Corporate RFC processes are far lighter, but the core ideas carry over.

## Structure

```mermaid
stateDiagram-v2
    [*] --> Draft: author writes from template
    Draft --> InReview: published and announced
    InReview --> InReview: comments and revisions
    InReview --> FinalComment: decider signals intent
    FinalComment --> Accepted: no new blocking concerns
    FinalComment --> InReview: new concern raised
    InReview --> Rejected
    InReview --> Postponed
    Accepted --> Implemented
    Implemented --> [*]
    Rejected --> [*]
    Postponed --> Draft: revisited later
```

A draft becomes public when announced. Review is iterative and asynchronous. When the decider believes discussion has converged, they announce a final comment period with a proposed outcome. Silence through that window confirms the decision; a genuinely new concern reopens review. Rejected and postponed RFCs stay in the repository, which saves future authors from repeating old discussions.

## Example

Process rules are easier to keep when a bot enforces the boring parts. This TypeScript module models an RFC's lifecycle and the checks a repository bot runs on a schedule: nudging reviews that stall, and closing final comment periods automatically.

```typescript
type RfcStatus = "draft" | "in-review" | "final-comment" | "accepted" | "rejected" | "postponed";

interface Rfc {
  id: number;
  title: string;
  author: string;
  deciders: string[];
  status: RfcStatus;
  statusChangedAt: Date;
  lastActivityAt: Date;
  proposedOutcome?: "accepted" | "rejected" | "postponed";
  blockingConcerns: { by: string; resolved: boolean }[];
}

interface ProcessPolicy {
  minReviewDays: number;
  finalCommentDays: number;
  staleAfterDays: number;
}

type BotAction =
  | { kind: "close-final-comment"; rfcId: number; outcome: NonNullable<Rfc["proposedOutcome"]> }
  | { kind: "reopen-review"; rfcId: number; reason: string }
  | { kind: "nudge"; rfcId: number; who: string[]; message: string };

const DAY_MS = 24 * 60 * 60 * 1000;
const daysSince = (from: Date, now: Date) => (now.getTime() - from.getTime()) / DAY_MS;

export function startFinalComment(rfc: Rfc, outcome: NonNullable<Rfc["proposedOutcome"]>, policy: ProcessPolicy, now: Date): Rfc {
  if (rfc.status !== "in-review") throw new Error(`RFC ${rfc.id} is not in review`);
  if (daysSince(rfc.statusChangedAt, now) < policy.minReviewDays) {
    throw new Error(`RFC ${rfc.id} needs at least ${policy.minReviewDays} days of review first`);
  }
  if (rfc.blockingConcerns.some((c) => !c.resolved)) {
    throw new Error(`RFC ${rfc.id} has unresolved blocking concerns`);
  }
  return { ...rfc, status: "final-comment", proposedOutcome: outcome, statusChangedAt: now };
}

export function reviewTick(rfcs: Rfc[], policy: ProcessPolicy, now: Date): BotAction[] {
  const actions: BotAction[] = [];
  for (const rfc of rfcs) {
    if (rfc.status === "final-comment" && rfc.proposedOutcome) {
      const open = rfc.blockingConcerns.filter((c) => !c.resolved);
      if (open.length > 0) {
        actions.push({ kind: "reopen-review", rfcId: rfc.id, reason: `New blocking concern from ${open[0]!.by}` });
      } else if (daysSince(rfc.statusChangedAt, now) >= policy.finalCommentDays) {
        actions.push({ kind: "close-final-comment", rfcId: rfc.id, outcome: rfc.proposedOutcome });
      }
    } else if (rfc.status === "in-review" && daysSince(rfc.lastActivityAt, now) >= policy.staleAfterDays) {
      actions.push({
        kind: "nudge",
        rfcId: rfc.id,
        who: rfc.deciders,
        message: `"${rfc.title}" has had no activity for ${policy.staleAfterDays} days. Decide, postpone, or ask for specific input.`,
      });
    }
  }
  return actions;
}

// Usage: a scheduled job loads open RFCs from the repository and applies the actions.
const policy: ProcessPolicy = { minReviewDays: 7, finalCommentDays: 5, staleAfterDays: 14 };
const now = new Date("2026-06-15T09:00:00Z");

const brokerRfc: Rfc = {
  id: 42,
  title: "Standardize on one message broker for domain events",
  author: "checkout-team",
  deciders: ["architecture-guild"],
  status: "in-review",
  statusChangedAt: new Date("2026-06-01T09:00:00Z"),
  lastActivityAt: new Date("2026-06-12T16:30:00Z"),
  blockingConcerns: [{ by: "warehouse-team", resolved: true }],
};

const inFinalComment = startFinalComment(brokerRfc, "accepted", policy, new Date("2026-06-09T09:00:00Z"));
for (const action of reviewTick([inFinalComment], policy, now)) {
  console.log(action); // { kind: "close-final-comment", rfcId: 42, outcome: "accepted" }
}
```

The code encodes three process decisions that matter more than the code itself: a minimum review period so that people in other time zones and on vacation get a fair chance, a rule that unresolved blocking concerns prevent closure, and a nudge to the named deciders (not the author) when an RFC stalls, because stalled RFCs are almost always waiting on a decision rather than on more comments.

## When to use

- A decision affects more than one team: shared infrastructure, cross-service contracts, platform choices, organization-wide conventions.
- The organization is large or distributed enough that the right reviewers cannot all be in one meeting, or work across time zones.
- You want a searchable history of why significant changes were made and what alternatives were rejected.
- An open source project needs a fair, transparent way for outside contributors to propose substantial changes.
- You want to replace a bottleneck architecture review board with a process that scales.

## When to not use

- The decision is local to one team and easily reversed. Let the team decide; requiring an RFC there only slows them down.
- The question needs fast experimentation more than discussion. Build a [Spike](../spike/) first and bring the evidence to an RFC if one is still needed.
- The organization is small enough that everyone affected already talks daily. A conversation plus an ADR is enough.
- The culture punishes dissent. Written comments will be either silent or political, and the process becomes theater.
- An emergency needs action now. Decide, act, and write the RFC or ADR afterward to capture the reasoning.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Gathers knowledge from across the organization before commitment | Slower than a decision made in a room |
| Asynchronous: works across time zones and calendars | Writing a good RFC takes real effort |
| Leaves a durable, searchable record of reasoning and alternatives | Invites [Bikeshedding](../bikeshedding/) on easy-to-discuss details |
| Gives everyone, not only senior people, a way to propose change | Can slide into [Design by Committee](../design-by-committee/) without a clear decider |
| Writing exposes weak proposals before anyone builds them | Without deadlines, review drifts and proposals stall |

The central tension is between inclusion and decisiveness. The more people you invite, the more knowledge you gather and the harder it is to converge. Successful RFC processes resolve this by separating input from decision: anyone may comment, a named person or group decides, and the review period has an end. Openness without a decider produces paralysis; a decider without openness reproduces the meeting room.

## Implementation notes

- **Define the threshold.** Write down which decisions need an RFC (for example, new production datastores, public API changes, anything affecting more than one team). Everything else is a team decision.
- **Name the decider up front.** Every RFC states who will decide. Under an advice process, the author decides after seeking advice from everyone affected; the approach Andrew Harmel-Law describes pairs this with ADRs.
- **Use a template, and keep it short.** Problem, proposal, alternatives, risks, rollout. Ask for non-goals explicitly; they prevent scope arguments.
- **Separate blocking concerns from suggestions.** Let reviewers mark a comment as blocking. Only blocking concerns must be resolved before acceptance.
- **Time-box review.** One to two weeks is common, with a shorter final comment period. Announce both clearly.
- **Make the archive searchable.** Number RFCs and store them in a repository or indexed space. Old rejected RFCs are valuable.
- **Record the decision.** Once accepted, summarize it in an [Architecture Decision Record](../architecture-decision-record/) so the outcome is easy to find without rereading the whole discussion.
- **Tie it to practice.** Proposals grounded in working code, often from an [Architect Also Implements](../architect-also-implements/) style of work, get better and faster reviews.

## Known uses

- The IETF publishes Internet standards as RFCs, following the process defined in RFC 2026. The series began with RFC 1, "Host Software", by Steve Crocker in 1969.
- The Rust project decides on substantial language and library changes through RFCs in the `rust-lang/rfcs` repository, including a final comment period.
- Python uses Python Enhancement Proposals (PEPs), described in PEP 1.
- Kubernetes uses Kubernetes Enhancement Proposals (KEPs) in the `kubernetes/enhancements` repository.
- Oxide Computer Company runs its internal process as Requests for Discussion, described publicly in RFD 1.
- Many companies use design documents reviewed by peers before major work begins; Malte Ubl has described Google's practice.

## Related patterns

- [Architecture Decision Record](../architecture-decision-record/): the concise record of the decision an RFC reaches; RFCs hold the discussion, ADRs the outcome.
- [Architect Also Implements](../architect-also-implements/): grounds proposals in real code, which improves RFC quality.
- [Code Review](../code-review/): the same asynchronous, written review applied to code rather than to proposals.
- [Inner Source](../inner-source/): open collaboration across teams, often using RFCs for larger contributions.
- [Community of Practice](../community-of-practice/): a natural forum for reviewing RFCs on shared concerns.
- [Design by Committee](../design-by-committee/): the anti-pattern an RFC process risks without a clear decider.
- [Bikeshedding](../bikeshedding/): disproportionate attention to trivial details, a common hazard in open review.
- [Analysis Paralysis](../analysis-paralysis/): what happens when review periods never end.

## References and further reading

- Scott Bradner, RFC 2026, "The Internet Standards Process -- Revision 3", IETF, 1996. <https://www.rfc-editor.org/rfc/rfc2026>
- Steve Crocker, RFC 1, "Host Software", 1969. <https://www.rfc-editor.org/rfc/rfc1>
- Pete Resnick, RFC 7282, "On Consensus and Humming in the IETF", 2014. <https://www.rfc-editor.org/rfc/rfc7282>
- Oxide Computer Company, "RFD 1: Requests for Discussion". <https://rfd.shared.oxide.computer/rfd/0001>
- The Rust RFC Book and repository. <https://rust-lang.github.io/rfcs/>
- Python Software Foundation, "PEP 1: PEP Purpose and Guidelines". <https://peps.python.org/pep-0001/>
- Kubernetes Enhancement Proposals repository. <https://github.com/kubernetes/enhancements>
- Malte Ubl, "Design Docs at Google", Industrial Empathy, 2020. <https://www.industrialempathy.com/posts/design-docs-at-google/>
- Gergely Orosz, "Scaling Engineering Teams via RFCs: Writing Things Down", The Pragmatic Engineer. <https://blog.pragmaticengineer.com/scaling-engineering-teams-via-writing-things-down-rfcs/>
- Andrew Harmel-Law, "Scaling the Practice of Architecture, Conversationally", martinfowler.com, 2021. <https://martinfowler.com/articles/scaling-architecture-conversationally.html>
