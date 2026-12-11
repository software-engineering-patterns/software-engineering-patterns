---
title: Bikeshedding
slug: bikeshedding
category: anti-patterns
kind: anti-pattern
summary: A group spends its time and energy on trivial, easy-to-grasp decisions while hard, consequential ones get little scrutiny.
aliases:
  - Law of triviality
  - Parkinson's law of triviality
  - Bike-shed effect
tags:
  - decision-making
  - meetings
  - code-review
  - team-dynamics
related:
  - design-by-committee
  - analysis-paralysis
  - code-review
  - architecture-decision-record
  - request-for-comments-process
  - timeboxing
  - convention-over-configuration
---

# Bikeshedding

## Summary

Bikeshedding is when a group spends a disproportionate share of its attention on trivial matters because everyone understands them, while the complex, expensive decisions pass with little debate because few people feel able to challenge them. The name comes from C. Northcote Parkinson's example of a committee that approves a nuclear reactor in minutes and then argues at length over the materials for a bicycle shed. In software it shows up as long threads about naming, formatting, and colors next to quick approvals of data models, security boundaries, and vendor contracts.

## Also known as

Parkinson's [law of triviality](https://en.wikipedia.org/wiki/Law_of_triviality), the bike-shed effect, or "painting the bikeshed". The software community adopted the term largely through Poul-Henning Kamp's 1999 message to a FreeBSD mailing list, now preserved at bikeshed.org, which used it to explain why a tiny change drew a flood of replies. Karl Fogel's *Producing Open Source Software* popularized it further for open source projects.

## Symptoms

- **Review comments cluster on the cosmetic.** A pull request that changes transaction isolation gets twenty comments, all about variable names and import order.
- **Discussion length is inversely related to stakes.** The meeting about the logo color runs over; the one about the database migration ends early.
- **Many participants on easy topics, few on hard ones.** Threads about a config file format attract the whole team, while the design document for the payments ledger has one reviewer.
- **Reopened decisions.** Questions such as tabs versus spaces or `camelCase` versus `snake_case` for JSON (JavaScript Object Notation) fields come back every few months.
- **Approval by fatigue.** The consequential item is approved at the end of a long meeting because people are tired, not because they are satisfied.

## Causes

- **Everyone can have an opinion.** Parkinson's insight is that people contribute where they understand the subject. A bike shed is within everyone's experience; a reactor is not, so people defer to the experts or stay silent.
- **Wanting to be seen to contribute.** In reviews and meetings, people want to add something. A naming comment is a safe, visible contribution.
- **Missing defaults.** When the team has no formatter, style guide, or naming convention, every cosmetic choice is open for debate each time.
- **No decision owner.** When nobody is accountable for closing a topic, the conversation continues as long as anyone has a preference.
- **Hard topics are presented badly.** A design document that hides its risky choices in paragraph nine gives reviewers nothing concrete to engage with, so they engage with what they can see.
- **Low psychological safety.** Asking a basic question about the reactor feels risky; criticizing the shed's paint does not.

## Consequences

- **Risk goes unreviewed.** The decisions that are expensive to reverse get the least scrutiny, which is the opposite of what you want.
- **Wasted time and slower delivery.** Long threads on trivia delay merges and meetings, and every reopened style debate costs the whole team.
- **Contributor burnout.** Authors who receive dozens of nitpicks on every change stop proposing improvements, which open source maintainers have reported for years.
- **Shallow consensus.** People believe a decision was thoroughly reviewed because the thread was long, when the long part was about something else.
- **Drift toward committee design.** Prolonged group debate on details pushes toward [Design by Committee](../design-by-committee/), where everyone's preference is accommodated and the result is incoherent.

## Example

Here is a pull request from a team that had no formatter and no review guidance. It changed an order-refund flow, and the review thread looked like this:

- 14 comments on naming (`refundAmt` versus `refundAmountCents`), import ordering, and whether to use `for...of` or `forEach`.
- 0 comments on the fact that the refund was issued before the order row was locked, so two concurrent refund requests could both succeed.

The code under review:

```typescript
interface Order { id: string; capturedCents: number; refundedCents: number }

export async function refundOrder(
  db: { getOrder(id: string): Promise<Order>; saveOrder(o: Order): Promise<void> },
  payments: { refund(orderId: string, cents: number): Promise<void> },
  orderId: string,
  refundAmt: number,
): Promise<void> {
  const order = await db.getOrder(orderId);
  if (order.refundedCents + refundAmt > order.capturedCents) {
    throw new Error("Refund exceeds captured amount");
  }
  await payments.refund(orderId, refundAmt); // money leaves before state is saved
  order.refundedCents += refundAmt;
  await db.saveOrder(order); // last write wins; concurrent refunds both pass the check
}
```

The bug was a classic read-check-write race, and it shipped. Every reviewer read the code; each one commented on the part they were sure about.

## Refactored solution

You cannot stop people from having opinions, but you can remove the trivial decisions from discussion and steer attention toward the expensive ones.

1. **Automate the bike shed.** Pick a formatter and a linter configuration once, check them in, and enforce them in CI (continuous integration). Then formatting is not a review topic. This is [Convention over Configuration](../convention-over-configuration/) applied to the team itself.
2. **Make risky changes announce themselves.** Ask authors to state what is hard about a change, and have tooling flag sensitive areas.
3. **Separate blocking from non-blocking comments.** Many teams prefix cosmetic remarks with "nit:" so the author can ignore them freely.
4. **Give every decision an owner and a deadline.** [Timeboxing](../timeboxing/) a discussion and naming who decides ends debates that would otherwise run forever.
5. **Record decisions.** An [Architecture Decision Record](../architecture-decision-record/) stops the same debate from restarting, because the reasoning is written down.

The team's fix combined a formatter with a small review helper that reads the diff and tells reviewers where to look first:

```typescript
interface ChangedFile { path: string; addedLines: string[] }
interface ReviewFocus { path: string; reasons: string[] }

const riskRules: { reason: string; test: (file: ChangedFile) => boolean }[] = [
  { reason: "touches money movement", test: (f) => /payments|refund|ledger/.test(f.path) },
  { reason: "changes a database migration", test: (f) => f.path.startsWith("migrations/") },
  { reason: "reads then writes shared state without a lock or transaction",
    test: (f) => f.addedLines.some((l) => /\bget\w*\(/.test(l)) &&
                 f.addedLines.some((l) => /\bsave\w*\(/.test(l)) &&
                 !f.addedLines.some((l) => /transaction|forUpdate|withLock/.test(l)) },
  { reason: "changes authentication or authorization", test: (f) => /auth|permission|session/.test(f.path) },
];

export function reviewFocus(files: ChangedFile[]): ReviewFocus[] {
  return files
    .map((file) => ({ path: file.path, reasons: riskRules.filter((r) => r.test(file)).map((r) => r.reason) }))
    .filter((focus) => focus.reasons.length > 0);
}

// Usage: posted as the first review comment by the CI job.
const focus = reviewFocus([
  { path: "src/payments/refund.ts", addedLines: ["const order = await db.getOrder(orderId);", "await db.saveOrder(order);"] },
  { path: "src/ui/RefundButton.tsx", addedLines: ["<Button variant=\"danger\">Refund</Button>"] },
]);
for (const f of focus) console.log(`Review first: ${f.path} (${f.reasons.join("; ")})`);
```

The heuristics are crude, and that is fine. Their job is to put the reactor at the top of the agenda. Combined with a formatter that makes style comments pointless, reviewers spent their attention on the refund path, and the next version wrapped the check and update in a transaction with a row lock.

For meetings, the same idea applies: put the consequential item first, circulate a short written proposal in advance (a [Request for Comments Process](../request-for-comments-process/) works well), and state explicitly which parts are open for discussion and which are settled.

## When to use

Spending group time on a small, visible decision is reasonable when:

- **The "trivial" choice is user-facing and hard to change later**, such as a public API (application programming interface) field name, a URL scheme, or a command-line flag. Names in public contracts are not bike sheds.
- **You are deliberately building rapport** with a new team, and a low-stakes decision is a safe way for everyone to practice disagreeing.
- **The cost of the discussion is genuinely small**, a few minutes, and having people aligned on the choice prevents later churn.

## When to not use

- **When a tool can decide.** Formatting, import order, and lint-level naming rules belong to automation.
- **When a consequential decision is waiting.** Never let the easy item eat the time reserved for the hard one.
- **In code review of risky changes.** Cosmetic comments should be marked optional or skipped until the substantive questions are answered.
- **When the topic was already decided.** Point to the record and move on unless there is new information.
- **When one person can own it.** Delegate small decisions to an owner and accept their choice.

## Related patterns

- [Design by Committee](../design-by-committee/): what results when every participant's preference on every detail must be satisfied; bikeshedding is one of its engines.
- [Analysis Paralysis](../analysis-paralysis/): stalling on decisions because of too much analysis; bikeshedding is too much discussion on the wrong decisions.
- [Code Review](../code-review/): the practice most often harmed by bikeshedding, and where automation and focus prompts help most.
- [Architecture Decision Record](../architecture-decision-record/): writes down decisions so they are not reopened.
- [Request for Comments Process](../request-for-comments-process/): structures written review so the hard questions are explicit.
- [Timeboxing](../timeboxing/): caps the time any topic can take.
- [Convention over Configuration](../convention-over-configuration/): removes whole categories of small decisions by agreeing on defaults.

## References and further reading

- C. Northcote Parkinson, *Parkinson's Law, and Other Studies in Administration*, Houghton Mifflin, 1957. The original bicycle-shed and atomic reactor example. <https://en.wikipedia.org/wiki/Parkinson%27s_law>
- Wikipedia, "Law of triviality". <https://en.wikipedia.org/wiki/Law_of_triviality>
- Poul-Henning Kamp, "Why Should I Care What Color the Bikeshed Is?", message to a FreeBSD mailing list, 1999. <https://bikeshed.org/>
- Karl Fogel, *Producing Open Source Software: How to Run a Successful Free Software Project*, O'Reilly Media, 2005; updated edition online. <https://producingoss.com/>
- Tom DeMarco and Timothy Lister, *Peopleware: Productive Projects and Teams*, Dorset House, 1987. On meetings, team dynamics, and protecting attention.
- Michael Nygard, "Documenting Architecture Decisions", Cognitect blog, 2011. The post that introduced architecture decision records.
- Amy C. Edmondson, *The Fearless Organization*, Wiley, 2018. On psychological safety and why people avoid speaking up on hard topics.
