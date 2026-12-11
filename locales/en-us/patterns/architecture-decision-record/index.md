---
title: Architecture Decision Record
slug: architecture-decision-record
category: organizational
kind: pattern
summary: A short, numbered, immutable document that records one significant architectural decision together with its context and consequences.
aliases:
  - ADR
  - Lightweight Architecture Decision Record
  - Decision Log
tags:
  - architecture
  - documentation
  - decision-making
  - knowledge-sharing
related:
  - request-for-comments-process
  - architecture-fitness-function
  - architect-also-implements
  - code-review
  - conways-law
  - lava-flow
  - analysis-paralysis
---

# Architecture Decision Record

## Summary

An Architecture Decision Record (ADR) is a short text file that captures one architecturally significant decision: the context that forced it, the choice made, and the consequences that follow. ADRs are numbered, kept in version control next to the code, and never rewritten once accepted; a later decision supersedes an earlier one instead. Together they form a decision log that explains why the system looks the way it does.

## Also known as

ADR, Lightweight Architecture Decision Record, Decision Log (for the collection). Michael Nygard named the format in his 2011 post "Documenting Architecture Decisions".

## Intent

Preserve the reasoning behind significant design choices so that future developers can understand, respect, or deliberately revisit them, without having to rely on the memory of whoever happened to be in the room.

## Problem

A payments team joins a new engineer, Sam. In his first week Sam notices that the ledger service writes every balance change as an append-only event instead of updating a balance column. It looks overcomplicated. He also finds that the service talks to the fraud system over a message queue, even though a synchronous HTTP call would be simpler, and that all monetary amounts are integers in minor units rather than decimals.

Sam faces a choice that every developer on an older codebase faces. He can accept these decisions blindly, which means he cannot tell when they stop being right. Or he can change them, which risks undoing something that was done for a reason nobody wrote down. He asks around. The person who chose event sourcing left two years ago. Someone remembers "an audit thing." The wiki page about the fraud integration describes a design that was abandoned before launch.

The team spends a week rediscovering a regulatory requirement for an immutable audit trail that the original design had handled perfectly. Nothing was wrong with the decisions. What was missing was their reasoning, captured close to the code, in a form that lasted.

## Context and forces

- **Decisions outlive their makers.** People change teams; the code they shaped stays.
- **Context is what makes a decision right.** The same choice can be wise under one set of constraints and foolish under another, so the constraints have to be recorded alongside it.
- **Big documents rot.** Comprehensive architecture documents are expensive to write and are rarely kept up to date.
- **Developers read code, not wikis.** Documentation stored far from the code is discovered late or not at all.
- **Decisions change.** You need a way to revise them without erasing history.
- **Writing takes time.** A format that feels heavyweight will be skipped under pressure.

## Solution

For each [architecturally significant decision](https://en.wikipedia.org/wiki/Architectural_decision), write one short markdown file and commit it to the repository, typically in `docs/adr/` or `docs/decisions/`. Number the files sequentially. Nygard's original template has five parts:

- **Title**: a short noun phrase, such as "Use event sourcing for the ledger".
- **Status**: proposed, accepted, deprecated, or superseded (with a link to the superseding record).
- **Context**: the forces at play, including technical, regulatory, and organizational constraints, written neutrally.
- **Decision**: what the team will do, in active voice ("We will ...").
- **Consequences**: what becomes easier and harder as a result, including the downsides.

Once a record is accepted, treat it as immutable. If the decision changes, write a new ADR that supersedes the old one, and update only the old one's status line. The collection then reads like a ship's log: you can trace how the architecture evolved and why.

The participants are:

- **Decision record**: one file per decision, short enough to read in a few minutes.
- **Decision log**: the numbered collection, usually with an index.
- **Author**: the person or pair proposing the decision; often whoever is doing the work, not only an architect.
- **Reviewers**: the people affected, who comment through the same [Code Review](../code-review/) flow the team uses for code.

Several templates have grown from Nygard's original. MADR (Markdown Any Decision Records) adds explicit options considered and decision drivers. Others add a date, deciders, and links to related records. Pick one and keep it short.

## Structure

```mermaid
stateDiagram-v2
    [*] --> Proposed: author opens pull request
    Proposed --> Accepted: reviewers agree, PR merged
    Proposed --> Rejected: team declines
    Accepted --> Deprecated: no longer relevant
    Accepted --> Superseded: newer ADR replaces it
    Superseded --> [*]
    Deprecated --> [*]
    Rejected --> [*]
```

An ADR starts as a proposal in a pull request. Merging it with status Accepted makes it part of the record. Later, a new ADR can supersede it; the old one stays in place, marked Superseded and linking forward. Rejected proposals are worth keeping too, since they answer the recurring question "did anyone consider X?"

## Example

A typical record looks like this:

```markdown
# 7. Store monetary amounts as integer minor units

Date: 2026-03-04

## Status

Accepted

## Context

We handle EUR, USD, and JPY. Floating-point arithmetic produced rounding
errors in refund calculations (incident 2026-02-17). Our database and
the card processor both accept integer minor units.

## Decision

We will represent every monetary amount as an integer number of minor
units plus an ISO 4217 currency code. We will not use floating-point
types for money anywhere in the ledger or its APIs.

## Consequences

Arithmetic is exact. Each currency's minor-unit exponent must be known
(JPY has none). Display code must format amounts explicitly. Existing
API clients sending decimals need a migration window.
```

Teams usually add small tooling so that creating and superseding records is trivial. This TypeScript command-line tool creates the next numbered ADR and marks an older one as superseded, keeping links in both directions.

```typescript
import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const ADR_DIR = "docs/adr";

interface AdrFile {
  number: number;
  fileName: string;
}

function slugify(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function listAdrs(): Promise<AdrFile[]> {
  await mkdir(ADR_DIR, { recursive: true });
  const names = await readdir(ADR_DIR);
  return names
    .map((fileName) => ({ fileName, match: /^(\d{4})-.*\.md$/.exec(fileName) }))
    .filter((f): f is { fileName: string; match: RegExpExecArray } => f.match !== null)
    .map(({ fileName, match }) => ({ number: Number(match[1]), fileName }))
    .sort((a, b) => a.number - b.number);
}

function template(n: number, title: string, supersedes?: AdrFile): string {
  const today = new Date().toISOString().slice(0, 10);
  const link = supersedes ? `\n\nSupersedes [ADR ${supersedes.number}](${supersedes.fileName})` : "";
  return [
    `# ${n}. ${title}`,
    `Date: ${today}`,
    `## Status\n\nProposed${link}`,
    "## Context\n\nTODO: the forces at play.",
    "## Decision\n\nWe will ...",
    "## Consequences\n\nTODO: what becomes easier and harder.",
  ].join("\n\n") + "\n";
}

async function markSuperseded(old: AdrFile, replacement: AdrFile): Promise<void> {
  const file = path.join(ADR_DIR, old.fileName);
  const text = await readFile(file, "utf8");
  const updated = text.replace(
    /## Status\n\n[^\n]+/,
    `## Status\n\nSuperseded by [ADR ${replacement.number}](${replacement.fileName})`,
  );
  if (updated === text) throw new Error(`No status section found in ${old.fileName}`);
  await writeFile(file, updated);
}

export async function newAdr(title: string, supersedesNumber?: number): Promise<string> {
  const existing = await listAdrs();
  const n = (existing.at(-1)?.number ?? 0) + 1;
  const created: AdrFile = { number: n, fileName: `${String(n).padStart(4, "0")}-${slugify(title)}.md` };

  const old = supersedesNumber === undefined ? undefined : existing.find((a) => a.number === supersedesNumber);
  if (supersedesNumber !== undefined && !old) throw new Error(`ADR ${supersedesNumber} does not exist`);

  await writeFile(path.join(ADR_DIR, created.fileName), template(n, title, old));
  if (old) await markSuperseded(old, created);
  return created.fileName;
}

// Usage: npx tsx adr.ts "Publish ledger events through a transactional outbox" 3
const [title, supersedes] = process.argv.slice(2);
if (!title) {
  console.error('Usage: adr "<title>" [supersedes-number]');
  process.exit(1);
}
console.log(await newAdr(title, supersedes ? Number(supersedes) : undefined));
```

The tool does three things that matter: it never reuses a number, it never deletes or rewrites an accepted record's body, and it keeps supersession links bidirectional so a reader landing on an old record is sent to the current one.

## When to use

- A decision is hard to reverse: a database, a messaging style, a service boundary, an authentication scheme, a public API convention.
- The team keeps re-arguing the same question, or newcomers keep asking "why is it like this?"
- People rotate between teams often, or the system will be maintained by people who did not build it.
- You need an audit trail of design reasoning for compliance or security review.
- A decision was made through a [Request for Comments Process](../request-for-comments-process/) and you want a concise, durable record of the outcome.

## When to not use

- The choice is easily reversible and local, such as a helper function's name or a library used inside one module. A code comment is enough.
- The decision is already encoded and explained by a widely understood standard or framework default the team simply follows.
- The team would write ADRs only to satisfy a process checklist, producing boilerplate that nobody reads. Fix the incentive first.
- You are still exploring and have not decided anything. Run a [Spike](../spike/) first; record the decision when there is one.
- The "decision" is really a long design discussion with many open questions. Use an RFC or design document for the discussion, then distill an ADR.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Cheap to write: one page, plain text, in the repository | Only as good as the discipline to write them at decision time |
| Lives next to the code and is versioned with it | Retroactive ADRs reconstruct context imperfectly |
| History is preserved through supersession, not overwritten | A long log becomes hard to navigate without an index or tags |
| Gives newcomers and future maintainers the "why" | Can become bureaucratic if every small choice requires one |
| Makes decisions reviewable through normal pull requests | Records reasoning, not enforcement; code can drift from the decision |

The central tension is between capture and cost. Record too little and you lose the reasoning; record too much and nobody reads the records, or the team stops writing them. The sweet spot is decisions that are expensive to reverse or likely to be questioned. And because an ADR only describes intent, pair the important ones with an [Architecture Fitness Function](../architecture-fitness-function/) that checks the code still honors them.

## Implementation notes

- **Write it when you decide.** Context is freshest at the moment of decision. Retroactive records for important legacy decisions are still worthwhile, but mark them as such.
- **Keep consequences honest.** The negative consequences are the most valuable part. A record that lists only benefits reads like marketing and will not be trusted.
- **Review ADRs as pull requests.** Proposed status while the PR is open, Accepted on merge. This reuses a workflow everyone already knows.
- **Link both ways.** Superseded records point forward; new records point back. Link ADRs from the code they affect when it helps, for example in a module's README.
- **Do not edit history.** Fixing a typo is fine; changing what was decided is not. That is what supersession is for.
- **Scope the log.** One log per repository or per system is usual. Organization-wide decisions can live in a central log that team logs reference.
- **Avoid rotting decisions.** A codebase full of unexplained leftovers is [Lava Flow](../lava-flow/); ADRs make it easier to tell what is intentional and what can go.

## Known uses

- Michael Nygard introduced the format at Cognitect in 2011, and it spread widely from there.
- The Thoughtworks Technology Radar placed "lightweight architecture decision records" in its Adopt ring.
- Microsoft's Azure Well-Architected Framework recommends maintaining an architecture decision record.
- Spotify engineering has written publicly about when its teams write ADRs.
- Open tooling includes Nat Pryce's `adr-tools` and the MADR template maintained by the adr.github.io community.

## Related patterns

- [Request for Comments Process](../request-for-comments-process/): the discussion before a decision; an ADR is the concise record after it.
- [Architecture Fitness Function](../architecture-fitness-function/): turns a recorded decision into an automated check.
- [Architect Also Implements](../architect-also-implements/): architects who build tend to write more grounded decision records.
- [Code Review](../code-review/): the usual mechanism for proposing and accepting ADRs.
- [Conway's Law](../conways-law/): many significant decisions are about boundaries that mirror team structure, and deserve a record.
- [Lava Flow](../lava-flow/): the anti-pattern of unexplained leftover code that a decision log helps prevent.
- [Analysis Paralysis](../analysis-paralysis/): the failure mode when a team cannot commit to any decision; a short ADR with explicit consequences helps teams commit and move on.

## References and further reading

- Michael Nygard, "Documenting Architecture Decisions", Cognitect blog, 2011. The original description. <https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions>
- Architectural Decision Records community site, including the MADR template. <https://adr.github.io/>
- Martin Fowler, "Architecture Decision Record", martinfowler.com. <https://martinfowler.com/bliki/ArchitectureDecisionRecord.html>
- Microsoft, "Maintain an architecture decision record (ADR)", Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record>
- Thoughtworks Technology Radar, "Lightweight Architecture Decision Records". <https://www.thoughtworks.com/radar/techniques/lightweight-architecture-decision-records>
- Spotify Engineering, "When Should I Write an Architecture Decision Record", 2020. <https://engineering.atspotify.com/2020/04/when-should-i-write-an-architecture-decision-record>
- Andrew Harmel-Law, "Scaling the Practice of Architecture, Conversationally", martinfowler.com, 2021. Uses ADRs within an advice process. <https://martinfowler.com/articles/scaling-architecture-conversationally.html>
- Nat Pryce, adr-tools. <https://github.com/npryce/adr-tools>
- Michael Keeling, *Design It! From Programmer to Software Architect*, Pragmatic Bookshelf, 2017. <https://pragprog.com/titles/mkdsa/design-it/>
- Wikipedia, "Architectural decision". <https://en.wikipedia.org/wiki/Architectural_decision>
