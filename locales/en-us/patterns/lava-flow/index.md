---
title: Lava Flow
slug: lava-flow
category: anti-patterns
kind: anti-pattern
summary: Experimental or half-finished code hardens into production, and because nobody remembers why it is there, nobody dares remove it.
aliases:
  - Dead Code
  - Fossilized code
tags:
  - dead-code
  - technical-debt
  - legacy-code
  - maintainability
  - refactoring
related:
  - dead-code
  - remove-dead-code
  - boat-anchor
  - speculative-generality
  - feature-toggle
  - characterization-test
  - architecture-decision-record
  - big-ball-of-mud
---

# Lava Flow

## Summary

Lava flow is what happens when code written in a hurry, as an experiment, or for a direction the team later abandoned, ships to production and then sets like cooled lava. Nobody remembers why it exists, nobody can prove it is unused, and so every new developer works around it. Over time the codebase becomes layers of hardened, half-understood code that everyone pays to maintain and nobody is willing to touch.

## Also known as

Brown et al. list "Dead Code" as an alternative name in *AntiPatterns* (1998). In this catalog, [Dead Code](../dead-code/) is a separate code smell: code that provably never runs. Lava flow is broader and more uncomfortable. It includes code that might run, for reasons nobody can explain, and it is about the fear and uncertainty around that code as much as the code itself. You will also hear "fossilized code" or "archaeological layers".

## Symptoms

- **Several versions of the same thing.** `calculateFee`, `calculateFeeV2`, `calculateFeeNew`, and `legacyFee` all exist, and you are not sure which one checkout calls.
- **Commented-out blocks that nobody deletes.** Often with a note like "keep for now" from an author who left years ago.
- **"Do not touch" comments.** Warnings with no explanation of what would break.
- **Unused-looking parameters, fields, and config flags.** A `useNewEngine` flag that is always true in every environment, or a function parameter that every caller passes as `null`.
- **Abandoned abstractions.** An interface with one implementation and a second implementation half-written, from a migration that stopped halfway.
- **Code with no tests and no callers you can find**, but which is exported, reflected over, or reachable through a string-based lookup, so static tools cannot prove it is dead.
- **TODO and TBD markers older than the current team.**
- **Onboarding that includes "ignore that folder".**

## Causes

- **Prototypes promoted to production.** Exploratory code was written to learn something. It worked well enough, the deadline arrived, and it shipped without being rewritten.
- **Direction changes without cleanup.** The team started moving to a new pricing engine, then priorities shifted. Both engines stay, joined by glue code.
- **Lost knowledge.** The developers who knew which code was live and which was experimental moved on. Brown et al. emphasize this: lava flow is a symptom of development that proceeded without documented architecture or configuration management.
- **Fear without evidence.** Without tests or production telemetry, deleting code is a gamble, and the person who deletes it takes the blame if something breaks. Keeping it costs nothing visible.
- **No ownership.** Shared code that belongs to "everyone" is cleaned by no one.
- **Copy-and-modify as a change strategy.** Instead of changing a function, developers copy it to a new name and change the copy, leaving the original for whoever might still call it.

## Consequences

- **Every reader pays a tax.** Developers spend time understanding code that may not matter, and they cannot tell which code does matter.
- **Bugs get fixed in the wrong place.** A developer patches `calculateFeeV2` while production calls `calculateFee`, and the bug report is closed while customers still see it.
- **Changes spread.** Refactorings, type changes, and dependency upgrades must update dead and live code alike, because the compiler cannot tell them apart.
- **Security exposure.** Forgotten endpoints and handlers still run in production, unpatched and unmonitored.
- **The flow grows.** New code is built on top of old lava because it is there, which makes the old code harder to remove. Each layer makes the next more likely.
- **The system drifts toward a [Big Ball of Mud](../big-ball-of-mud/).** Hardened layers with unclear purpose are one of the main ingredients of the mud.

Lava flow is often confused with [Boat Anchor](../boat-anchor/). A boat anchor is a component the team knows is useless (an expensive library, a framework nobody adopted) and keeps because of what it cost. Lava flow is code whose usefulness is unknown, kept because of what removing it might cost. The cure for a boat anchor is a decision; the cure for lava flow is evidence.

## Example

A payments service computes merchant fees. It has been through two "new fee engine" projects, neither finished.

```typescript
export interface Transaction {
  merchantId: string;
  amountCents: number;
  currency: string;
  cardPresent: boolean;
  batchId?: string;
}

// DO NOT REMOVE: used by reconciliation? (2019)
export function legacyFee(amountCents: number): number {
  return Math.round(amountCents * 0.029) + 30;
}

export function calculateFee(tx: Transaction, opts: { useNewEngine?: boolean; region?: string | null } = {}): number {
  if (opts.useNewEngine) return calculateFeeV2(tx);
  // const fee = legacyFee(tx.amountCents);
  // if (tx.currency !== "USD") return fee + fxSurcharge(tx);
  const rate = tx.cardPresent ? 0.026 : 0.029;
  return Math.round(tx.amountCents * rate) + 30;
}

// New engine, phase 1 of 3. TODO: tiers, FX, batches
export function calculateFeeV2(tx: Transaction): number {
  const base = tx.cardPresent ? 0.026 : 0.029;
  const fee = Math.round(tx.amountCents * base) + 30;
  return tx.batchId ? adjustForBatch(fee, tx.batchId) : fee;
}

// Not sure what this does, Priya wrote it for the Q3 pilot
function adjustForBatch(fee: number, batchId: string): number {
  return batchId.startsWith("PILOT-") ? Math.max(fee - 10, 0) : fee;
}

export const FEE_FLAGS = { useNewEngine: true, enableFxSurcharge: false, pilotBatches: true };

// Callers across the codebase, found by searching:
//   checkout:       calculateFee(tx, { useNewEngine: FEE_FLAGS.useNewEngine, region: null })
//   reconciliation: registry["legacyFee"](row.amount)   <- string lookup, invisible to "find references"
```

Look at what a newcomer must work out before changing the card-present rate. Production sets `useNewEngine` to true, so `calculateFee`'s own body is dead in practice, yet the rate appears in both functions, and fixing only one is a real risk. The `region` option is accepted and ignored. Is the pilot batch discount still in effect for real merchants? Is `legacyFee` really used by reconciliation through a string lookup, or was that lookup removed last year? None of this is answerable from the code, so the safe-looking move is to add a third function. That is how the flow grows.

## Refactored solution

You cannot refactor what you do not understand, and you cannot understand lava flow by reading it. So the refactoring has two phases: gather evidence, then remove with confidence. Fowler's [Remove Dead Code](../remove-dead-code/) refactoring is the last step, not the first.

Phase one: put a tombstone on every suspect path. A tombstone is a small call that records, in production, that a path ran.

```typescript
interface Metrics { increment(name: string, tags: Record<string, string>): void }
declare const metrics: Metrics;

// Records that a suspect code path ran. Remove the path once the counter stays at zero.
export function tombstone(path: string, addedOn: string): void {
  metrics.increment("tombstone.hit", { path, addedOn });
}

export function legacyFee(amountCents: number): number {
  tombstone("fees.legacyFee", "2026-11-02");
  return Math.round(amountCents * 0.029) + 30;
}

function adjustForBatch(fee: number, batchId: string): number {
  tombstone("fees.adjustForBatch", "2026-11-02");
  return batchId.startsWith("PILOT-") ? Math.max(fee - 10, 0) : fee;
}
```

Let it run for a full business cycle: month-end reconciliation, quarterly reports, the annual job nobody remembers. Combine the counters with a search for string-based lookups, reflection, and external callers such as other services or scheduled jobs. Ask the people who might know, and record what you learn in an [Architecture Decision Record](../architecture-decision-record/) so the knowledge outlives you.

Phase two: once the evidence is in (say `legacyFee` still runs monthly, and the pilot path never runs), shape the module around what is actually live.

```typescript
export interface Transaction {
  merchantId: string;
  amountCents: number;
  currency: string;
  cardPresent: boolean;
}

export interface FeeSchedule { cardPresentRate: number; cardNotPresentRate: number; fixedCents: number }

export const standardSchedule: FeeSchedule = { cardPresentRate: 0.026, cardNotPresentRate: 0.029, fixedCents: 30 };

// Reconciliation recomputes historic card-not-present fees; see ADR-0042.
export const reconciliationSchedule: FeeSchedule = { ...standardSchedule, cardPresentRate: 0.029 };

export function feeFor(tx: Transaction, schedule: FeeSchedule = standardSchedule): number {
  const rate = tx.cardPresent ? schedule.cardPresentRate : schedule.cardNotPresentRate;
  return Math.round(tx.amountCents * rate) + schedule.fixedCents;
}

// Usage
const tx: Transaction = { merchantId: "m-17", amountCents: 10_000, currency: "USD", cardPresent: true };
console.assert(feeFor(tx) === 290);
console.assert(feeFor(tx, reconciliationSchedule) === 320);
```

One function, one rate table, and a named schedule for the reconciliation case that used to hide behind a string lookup. The dead pilot path, the ignored `region` option, the always-true flag, and the commented-out FX code are gone. They are not lost: [version control](https://en.wikipedia.org/wiki/Version_control) remembers them, which is the answer to "but what if we need it later?"

Practices that keep new lava from forming:

- **Mark experiments as experiments.** Put spike code in a clearly named place, or behind a [Feature Toggle](../feature-toggle/) with an owner and an expiry date, and make a removal ticket part of finishing the experiment.
- **Delete in the same change that replaces.** When you write `feeFor`, migrate the callers and delete the old function in one reviewed change, rather than leaving it "for safety".
- **Never commit commented-out code.** Version control already keeps history.
- **Test what is live.** [Characterization Test](../characterization-test/) suites around the paths you keep make deletion of everything else less frightening.
- **Use the tools.** Compilers, linters with unused-export checks, and bundlers that perform [tree shaking](https://en.wikipedia.org/wiki/Tree_shaking) find the provably dead code cheaply, leaving your attention for the uncertain cases.

## When to use

There is no case for lava flow as a design, but there are reasons to leave a particular flow in place for now:

- **The code sits behind a stable interface and is not changing.** If nobody needs to touch it, the reading tax is small. Note it and move on.
- **The system is near retirement.** Spending weeks on evidence gathering for code that will be switched off next quarter is poor value.
- **You lack a way to observe production.** Until you can add telemetry, deleting uncertain code is a guess. Fix observability first.
- **Contractual or regulatory obligations.** Some code must stay callable to reproduce historic results. In that case, label it clearly and test it, which turns lava into documented legacy.

## When to not use

- **When the uncertain code sits on a path you are actively changing.** That is when it causes the most confusion and wrong-place fixes.
- **When it carries security risk.** Unmaintained endpoints, old authentication paths, and unused handlers should be proven dead and removed, not tolerated.
- **When it blocks upgrades.** If a dead path pins an old library or runtime version, its cost is no longer hidden.
- **When it is slowing onboarding.** If new developers routinely ask "is this used?", answer the question once and for all.

## Related patterns

- [Dead Code](../dead-code/): the code smell for code that provably never runs; lava flow is the larger problem of code whose status is unknown.
- [Remove Dead Code](../remove-dead-code/): the refactoring you apply once the evidence says a path is dead.
- [Boat Anchor](../boat-anchor/): a known-useless component kept for its sunk cost, as opposed to code of unknown purpose kept out of fear.
- [Speculative Generality](../speculative-generality/): hooks and abstractions built for a future that never came, a frequent source of lava.
- [Feature Toggle](../feature-toggle/): useful for experiments, and a common source of lava when toggles are never removed.
- [Characterization Test](../characterization-test/): pins down the behavior you keep so the rest can go.
- [Architecture Decision Record](../architecture-decision-record/): preserves the "why" that lava flow loses.
- [Big Ball of Mud](../big-ball-of-mud/): what a system becomes when lava layers accumulate unchecked.

## References and further reading

- William J. Brown, Raphael C. Malveau, Hays W. McCormick III, and Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. The original description of Lava Flow as a software development anti-pattern. <https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Remove Dead Code and the Speculative Generality smell. <https://refactoring.com/>
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. How to build enough tests around unknown code to change it safely.
- Andrew Hunt and David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999. The "broken windows" argument for fixing small decay before it spreads.
- Martin Fowler, "Technical Debt", martinfowler.com. <https://martinfowler.com/bliki/TechnicalDebt.html>
- Pete Hodgson, "Feature Toggles (aka Feature Flags)", martinfowler.com, 2017. Includes advice on keeping the number of toggles under control. <https://martinfowler.com/articles/feature-toggles.html>
- Wikipedia, "Lava flow (programming)". <https://en.wikipedia.org/wiki/Lava_flow_(programming)>
- Wikipedia, "Dead code". <https://en.wikipedia.org/wiki/Dead_code>
