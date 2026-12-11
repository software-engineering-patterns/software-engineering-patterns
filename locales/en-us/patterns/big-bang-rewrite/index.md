---
title: Big Bang Rewrite
slug: big-bang-rewrite
category: anti-patterns
kind: anti-pattern
summary: Throwing away a working system and rebuilding it from scratch, with the switch to the new system happening all at once at the end.
aliases:
  - Grand Rewrite
  - Ground-up Rewrite
  - Rewrite from Scratch
tags:
  - legacy-systems
  - modernization
  - risk-management
  - project-management
related:
  - strangler-fig-application
  - second-system-effect
  - branch-by-abstraction
  - parallel-run
  - characterization-test
  - anti-corruption-layer
  - big-ball-of-mud
  - dark-launch
---

# Big Bang Rewrite

## Summary

A big bang rewrite replaces an existing system by building a new one from scratch in parallel, then switching every user, every feature, and all the data over in a single cutover. It is attractive because the old code is painful and a clean start feels faster than untangling it. In practice the new system spends months or years chasing a moving target, ships nothing of value until the end, and discovers at cutover the hundreds of undocumented behaviors the old system quietly handled. Joel Spolsky called it "the single worst strategic mistake that any software company can make".

## Also known as

Grand rewrite, ground-up rewrite, rewrite from scratch, "version 2.0". The approach is sometimes called the "great rewrite" or, once it has stalled, "the new platform".

## Symptoms

- **A long project with no production users.** The new system has been "six months from done" for over a year. Demos happen; real traffic does not.
- **Two systems, one team.** The same engineers maintain the legacy system for paying customers and build its replacement. Urgent fixes to the old system keep pulling them back.
- **A feature freeze on the old system.** Product managers are told to wait for the new platform, so the business stops moving while the rewrite catches up.
- **A parity spreadsheet that keeps growing.** Every few weeks someone discovers another report, integration, or edge case that the old system supports and the new one does not.
- **A single cutover date.** The plan ends with a weekend migration where the old system is turned off and everything moves at once, with no step back.
- **Scope added "while we are at it".** The rewrite is also the chance to change the data model, the UI, the pricing, and the tech stack, all at once.

## Causes

- **Code that is hard to read looks worse than it is.** Spolsky's central argument: old code accumulates bug fixes for real situations (a browser quirk, a low-memory condition, a customer's odd data). Each fix looks like noise to a new reader, so the code seems disposable. It is not; it is knowledge.
- **Underestimating the existing system.** Nobody has a complete specification of what the old system does. The real specification is the code plus its production data, and much of it lives in branches nobody remembers writing.
- **Overestimating the new system.** Estimates for greenfield work assume a clean domain, but the domain is exactly as messy as before. Brooks warned that the second system an architect designs tends to be overloaded with every idea deferred from the first, the [Second-System Effect](../second-system-effect/).
- **Technology fashion.** A new language, framework, or architecture becomes the justification, and a rewrite seems the only way to adopt it.
- **Lack of tests.** Without automated tests, incremental change in the old system feels too risky, so starting over seems safer.
- **Organizational incentives.** A rewrite is a visible, fundable project with a clear name; steady incremental improvement is harder to sell.

## Consequences

- **Value is deferred until the very end.** For the duration of the project, the business pays for two systems and gets the features of one, often an older one.
- **The target moves.** The old system keeps changing because customers and regulators keep asking for things. Every change has to be built twice or the rewrite falls further behind.
- **Hidden behavior is lost.** Rounding rules, implicit defaults, retry quirks, and data cleanup logic that customers rely on disappear. The bugs reported after cutover are often "the old system used to do this".
- **Cutover risk is concentrated.** Data migration, integrations, and user retraining all happen in one window. If something goes badly wrong, rollback may be impossible because data has already diverged.
- **Competitive damage.** Spolsky's cautionary tale was Netscape, whose decision to rewrite its browser left it without a major release for years while competitors moved on.
- **Morale and attrition.** Long projects without users are demoralizing, and the people who understood the old system often leave before the new one ships.

## Example

A subscription billing system is being replaced. The rewrite team ports the logic from what the documentation says, and the cutover flips every customer at once.

```typescript
interface Invoice { customerId: string; lines: { description: string; amountCents: number }[]; totalCents: number }
interface Subscription { customerId: string; planCents: number; seats: number; startedOn: Date }

// New billing engine, written from the specification.
export class NewBillingEngine {
  invoiceFor(sub: Subscription, periodStart: Date, periodEnd: Date): Invoice {
    const days = (periodEnd.getTime() - periodStart.getTime()) / 86_400_000;
    const amount = Math.round((sub.planCents * sub.seats * days) / 30);
    return {
      customerId: sub.customerId,
      lines: [{ description: `${sub.seats} seats`, amountCents: amount }],
      totalCents: amount,
    };
  }
}

// Cutover job, scheduled for one weekend.
export async function cutover(
  subscriptions: AsyncIterable<Subscription>,
  saveToNewSystem: (s: Subscription) => Promise<void>,
  disableLegacyBilling: () => Promise<void>,
): Promise<void> {
  for await (const sub of subscriptions) await saveToNewSystem(sub);
  await disableLegacyBilling(); // no way back once invoices start going out
}
```

What the specification never said: the legacy system prorated by calendar month, not by 30-day blocks; it waived charges for seats added in the last three days of a period; and it rounded each seat separately, so totals differed by a cent on large accounts. None of these were documented, all of them were relied on by customers or by the finance team's reconciliation, and all of them surface in the first invoice run, after the legacy billing job has been turned off.

## Refactored solution

Replace the system incrementally. Put a routing seam in front of the old system, move one slice of behavior at a time behind it, verify each slice against the old behavior in production, and retire old code as each slice proves itself. This is the [Strangler Fig Application](../strangler-fig-application/), supported by [Parallel Run](../parallel-run/), [Branch by Abstraction](../branch-by-abstraction/), and [Dark Launch](../dark-launch/).

```typescript
interface BillingEngine { invoiceFor(sub: Subscription, periodStart: Date, periodEnd: Date): Invoice }

interface RolloutPolicy {
  mode(customerId: string): "legacy" | "shadow" | "new";
}

// The seam: callers depend on this, not on either engine.
export class BillingRouter implements BillingEngine {
  constructor(
    private readonly legacy: BillingEngine,
    private readonly modern: BillingEngine,
    private readonly rollout: RolloutPolicy,
    private readonly reportMismatch: (legacy: Invoice, modern: Invoice) => void,
  ) {}

  invoiceFor(sub: Subscription, periodStart: Date, periodEnd: Date): Invoice {
    const mode = this.rollout.mode(sub.customerId);
    if (mode === "new") return this.modern.invoiceFor(sub, periodStart, periodEnd);

    const legacyInvoice = this.legacy.invoiceFor(sub, periodStart, periodEnd);
    if (mode === "shadow") {
      // Parallel run: compute both, serve legacy, record differences.
      try {
        const candidate = this.modern.invoiceFor(sub, periodStart, periodEnd);
        if (candidate.totalCents !== legacyInvoice.totalCents) this.reportMismatch(legacyInvoice, candidate);
      } catch (err) {
        console.error("modern billing failed in shadow mode", err);
      }
    }
    return legacyInvoice;
  }
}

// Usage: start with internal accounts in shadow mode, then widen.
const shadowCohort = new Set(["cust-internal-1", "cust-internal-2"]);
const router = new BillingRouter(
  legacyEngine,
  new NewBillingEngine(),
  { mode: (id) => (shadowCohort.has(id) ? "shadow" : "legacy") },
  (a, b) => console.warn(`invoice mismatch for ${a.customerId}: ${a.totalCents} vs ${b.totalCents}`),
);

declare const legacyEngine: BillingEngine;
```

The first shadow run exposes the calendar-month proration and the per-seat rounding as mismatches, while customers still receive correct invoices from the old engine. The team fixes the new engine, widens the cohort, and switches small groups to `"new"` only when mismatches reach zero. At every step there is a working system in production and a one-line way back.

A practical sequence:

1. **Pin current behavior** with [characterization tests](../characterization-test/) around the slice you plan to move, using real production inputs where you can.
2. **Introduce the seam.** An HTTP proxy, a router class, or an interface in the old codebase. Callers stop talking to the old implementation directly.
3. **Pick a thin, valuable slice.** One product line, one region, one report. Prefer slices where the new system delivers something the old one cannot, so the business sees value early.
4. **Shadow, compare, then switch.** Run both, log differences, fix them, then route real traffic in small increments.
5. **Delete as you go.** Removing legacy code for migrated slices keeps the old system shrinking instead of living forever.
6. **Isolate models.** If the new design uses a different domain model, put an [Anti-Corruption Layer](../anti-corruption-layer/) between them so neither leaks into the other.

The Patterns of Legacy Displacement collection on martinfowler.com describes many more variations, such as event interception and legacy mimic, for systems where a clean routing seam is hard to find.

## When to use

A full rewrite with a single cutover is occasionally the right call, when you go in with your eyes open:

- **The system is small.** If a competent team can rewrite it in a few weeks, the risk of the gap is small and the incremental machinery may cost more than it saves.
- **The platform is truly gone.** Hardware, an operating system, or a runtime that can no longer be run or secured may leave no seam to strangle through.
- **The behavior is fully specified and tested.** A compiler, a protocol implementation, or a calculation engine with an exhaustive conformance suite can be rewritten against that suite.
- **The old system is a prototype.** Fowler's idea of sacrificial architecture accepts that some code is written to learn and then replaced. Planning the rewrite from the start changes the economics.
- **Nobody relies on its quirks.** An internal tool with a handful of users who can tell you everything they need.

## When to not use

- **When the old system earns money every day.** You cannot freeze it, and you cannot afford a failed cutover.
- **When nobody can state everything the system does.** Undocumented behavior is exactly what a rewrite loses.
- **When the main complaint is code quality.** Refactoring and incremental replacement fix messy code without discarding the knowledge in it.
- **When the rewrite is also a redesign of the product.** Changing technology and behavior at the same time makes every difference ambiguous: bug or intended?
- **When the timeline is longer than a few months.** The longer the gap, the further the target moves and the more likely the project is canceled before it delivers anything.

## Related patterns

- [Strangler Fig Application](../strangler-fig-application/): the main alternative; replace the system one slice at a time behind a routing seam.
- [Parallel Run](../parallel-run/): run old and new side by side and compare outputs before switching traffic.
- [Branch by Abstraction](../branch-by-abstraction/): replace a component inside a codebase incrementally, behind an interface, without a long-lived branch.
- [Second-System Effect](../second-system-effect/): the tendency for a replacement to be overdesigned, which makes rewrites longer and riskier still.
- [Characterization Test](../characterization-test/): pins down what the old system really does before anything is replaced.
- [Anti-Corruption Layer](../anti-corruption-layer/): keeps the old and new models apart during a gradual migration.
- [Big Ball of Mud](../big-ball-of-mud/): the condition that usually motivates the rewrite; Foote and Yoder discuss reconstruction as one of the responses to it.
- [Dark Launch](../dark-launch/): exercise the new path with production traffic before users depend on it.

## References and further reading

- Joel Spolsky, "Things You Should Never Do, Part I", Joel on Software, April 2000. The classic argument against rewriting from scratch, using Netscape as the example. <https://www.joelonsoftware.com/2000/04/06/things-you-should-never-do-part-i/>
- Martin Fowler, "StranglerFigApplication", martinfowler.com. <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Ian Cartwright, Rob Horn, and James Lewis, "Patterns of Legacy Displacement", martinfowler.com. <https://martinfowler.com/articles/patterns-legacy-displacement/>
- Martin Fowler, "SacrificialArchitecture", martinfowler.com, 2014. <https://martinfowler.com/bliki/SacrificialArchitecture.html>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, Anniversary edition, Addison-Wesley, 1995. Includes "The Second-System Effect".
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Techniques for changing legacy code safely instead of replacing it.
- Brian Foote and Joseph Yoder, "Big Ball of Mud", Pattern Languages of Program Design 4, Addison-Wesley, 2000. Discusses reconstruction alongside piecemeal growth.
- Sam Newman, *Monolith to Microservices*, O'Reilly Media, 2019. Incremental migration patterns, including strangler fig and parallel run.
- Wikipedia, "Rewrite (programming)". <https://en.wikipedia.org/wiki/Rewrite_(programming)>
