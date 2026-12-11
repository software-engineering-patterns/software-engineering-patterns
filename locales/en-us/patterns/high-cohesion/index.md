---
title: High Cohesion
slug: high-cohesion
category: grasp
kind: pattern
summary: Assign responsibilities so that each class does a focused, closely related set of things and stays understandable, maintainable, and reusable.
aliases: []
tags:
  - grasp
  - cohesion
  - modularity
  - responsibility-assignment
related:
  - low-coupling
  - information-expert
  - pure-fabrication
  - single-responsibility-principle
  - god-object
  - large-class
  - divergent-change
  - extract-class
---

# High Cohesion

## Summary

High Cohesion is the GRASP (General Responsibility Assignment Software Patterns) principle that keeps each class focused. [Cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) measures how strongly the responsibilities of an element belong together. When you assign a new responsibility, prefer the option that keeps every class doing one kind of work well, so classes stay small enough to understand, change for one reason, and get reused without dragging in unrelated baggage.

## Intent

Keep the responsibilities of each design element strongly related and its amount of work manageable, so that complexity stays under control. Like [Low Coupling](../low-coupling/), Larman presents it as an evaluative principle: you use it to judge alternative assignments, and to decide when the obvious choice would overload a class.

## Problem

A subscription software company bills its customers monthly. Over three years, one class became the place for anything involving a customer account:

```typescript
class AccountManager {
  async register(email: string, password: string) { /* hash password, insert row, send welcome email */ }
  async changePlan(accountId: string, planId: string) { /* prorate, update row, call payment provider */ }
  async renderInvoicePdf(invoiceId: string) { /* 200 lines of layout code */ }
  async exportCsvForFinance(month: string) { /* query, format, upload to storage */ }
  async resetPassword(token: string, newPassword: string) { /* verify token, hash, update */ }
  isEligibleForTrial(email: string) { /* domain blocklist, previous trials */ }
  // ...41 more methods
}
```

It has 47 methods, 19 constructor dependencies, and 3,400 lines. The billing team, the identity team, and the finance tooling team all edit it every sprint, and merge conflicts are routine. A change to the PDF layout requires reviewing a file that also hashes passwords. Its unit tests need every one of its 19 collaborators mocked, even to test trial eligibility. Nobody can say in one sentence what the class does, which is the most reliable sign of low cohesion. This is a [God Object](../god-object/), and it grew one reasonable-looking method at a time.

## Context and forces

- **The obvious home is often already busy.** [Information Expert](../information-expert/) points at the class that holds the data, and central domain classes hold a lot of data.
- **Related work belongs together.** Splitting too finely scatters one concept across many classes and raises coupling.
- **Unrelated work changes for different reasons.** Billing rules, authentication, and document rendering evolve on separate schedules, often driven by separate teams.
- **Understanding has a budget.** A class you can read and keep in your head is easier to change safely than one you have to search.
- **Reuse needs focus.** You cannot reuse the proration logic in a quoting tool if it is welded to password hashing and PDF layout.

## Solution

When assigning a responsibility, choose the option that keeps cohesion high: each class should have a small set of responsibilities that are about the same thing and are used together. When a class starts doing several kinds of work, split it along the lines where the work differs.

Useful questions:

- **Can you describe the class in one sentence without "and"?** "Calculates proration for plan changes" is cohesive. "Manages accounts" hides a dozen jobs.
- **Do the methods use the same fields?** If half the methods use the password fields and the other half use invoice fields, there are two classes inside.
- **Who asks for changes?** If several groups of people request changes to the same class for different reasons, that class mixes concerns. Robert C. Martin's [Single-Responsibility Principle](../single-responsibility-principle/) states this as "one reason to change."
- **Is the work of different kinds?** Domain rules, persistence, presentation, and integration are different kinds of work and usually belong in different classes, which often means introducing a [Pure Fabrication](../pure-fabrication/).

The classic structured design scale (Stevens, Myers, and Constantine, later Yourdon and Constantine) ranks cohesion from worst to best: coincidental (unrelated things grouped by accident), logical (grouped because they are the same category, such as "all exports"), temporal (run at the same time, such as startup tasks), procedural, communicational (operate on the same data), sequential (output of one feeds the next), and functional (everything contributes to one well-defined task). Aim for functional or communicational cohesion.

## Structure

```mermaid
classDiagram
    class AccountRegistration {
        +register(email, password) Promise~Account~
    }
    class TrialEligibility {
        +isEligible(email) Promise~boolean~
    }
    class PlanChange {
        +change(accountId, planId, today) Promise~Proration~
    }
    class ProrationCalculator {
        +prorate(current, next, period, today) Proration
    }
    class InvoicePdfRenderer {
        +render(invoice) Promise~Uint8Array~
    }
    class FinanceExport {
        +exportMonth(month) Promise~string~
    }
    AccountRegistration --> TrialEligibility
    PlanChange --> ProrationCalculator
```

Each class now answers to one concern and one group of stakeholders. `ProrationCalculator` is pure arithmetic and can be reused by a quoting tool. `InvoicePdfRenderer` knows layout and nothing about passwords. The few arrows show that splitting along real seams did not create a web of new dependencies.

## Example

The proration rule, previously buried inside `changePlan`, becomes a small, functionally cohesive class:

```typescript
interface Plan { id: string; monthlyPriceCents: number }
interface BillingPeriod { start: Date; end: Date }
interface Proration { creditCents: number; chargeCents: number; netCents: number }

const DAY_MS = 86_400_000;

class ProrationCalculator {
  prorate(current: Plan, next: Plan, period: BillingPeriod, today: Date): Proration {
    const totalDays = Math.round((period.end.getTime() - period.start.getTime()) / DAY_MS);
    const remainingDays = Math.max(0, Math.round((period.end.getTime() - today.getTime()) / DAY_MS));
    const fraction = remainingDays / totalDays;
    const creditCents = Math.round(current.monthlyPriceCents * fraction);
    const chargeCents = Math.round(next.monthlyPriceCents * fraction);
    return { creditCents, chargeCents, netCents: chargeCents - creditCents };
  }
}
```

The plan change use case coordinates the steps but delegates each kind of work. Its dependencies are all about changing plans:

```typescript
interface Account { id: string; planId: string; period: BillingPeriod; paymentCustomerId: string }
interface Accounts { get(id: string): Promise<Account>; updatePlan(id: string, planId: string): Promise<void> }
interface Plans { get(id: string): Promise<Plan> }
interface Payments { charge(customerId: string, amountCents: number, description: string): Promise<void> }

class PlanChange {
  constructor(
    private readonly accounts: Accounts,
    private readonly plans: Plans,
    private readonly payments: Payments,
    private readonly proration = new ProrationCalculator(),
  ) {}

  async change(accountId: string, newPlanId: string, today: Date): Promise<Proration> {
    const account = await this.accounts.get(accountId);
    if (account.planId === newPlanId) throw new Error("already on this plan");
    const [current, next] = await Promise.all([this.plans.get(account.planId), this.plans.get(newPlanId)]);

    const result = this.proration.prorate(current, next, account.period, today);
    if (result.netCents > 0) {
      await this.payments.charge(account.paymentCustomerId, result.netCents, `Upgrade to ${next.id}`);
    }
    await this.accounts.updatePlan(accountId, newPlanId);
    return result;
  }
}
```

Usage and a test of the rule, with no mocks at all because the calculator has no dependencies:

```typescript
const calc = new ProrationCalculator();
const result = calc.prorate(
  { id: "starter", monthlyPriceCents: 2_000 },
  { id: "team", monthlyPriceCents: 5_000 },
  { start: new Date("2026-06-01"), end: new Date("2026-07-01") },
  new Date("2026-06-16"),
);
// 15 of 30 days remain: credit 1000, charge 2500, net 1500
console.log(result); // { creditCents: 1000, chargeCents: 2500, netCents: 1500 }
```

The other responsibilities of the old `AccountManager` move the same way: password reset and registration to an identity module, PDF rendering to a document module, and the finance export to a reporting job. Each new class has three or four dependencies instead of nineteen. The billing team now edits billing classes; the identity team edits identity classes; their changes no longer collide.

## When to use

- Always, as a check when deciding where a new responsibility goes. Ask whether it fits what the candidate class already does.
- A class has grown large and keeps growing: the [Large Class](../large-class/) smell.
- Different kinds of changes keep landing in the same class: the [Divergent Change](../divergent-change/) smell.
- A class needs many unrelated dependencies, or its tests need many mocks to exercise any one method.
- Several teams edit the same file for unrelated reasons and collide in merges.
- You want to reuse a piece of logic (a calculation, a validation) that is currently entangled with infrastructure.

## When to not use

- Splitting would separate things that always change together, forcing every change to touch several tiny classes: that trades low cohesion for [Shotgun Surgery](../shotgun-surgery/).
- The class is small and readable already; extracting a two-line method into its own class adds navigation cost with no gain.
- You are splitting by technical layer inside a single concept (a "getter class" and a "setter class"), which lowers cohesion rather than raising it.
- The code is a coherent [Transaction Script](../transaction-script/) for a simple use case; one procedure that does one job is cohesive even if it touches several tables.
- Performance-critical code where data locality matters more than conceptual separation, and profiling shows it.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Classes are easy to name, understand, and review | More classes and files to navigate |
| Changes for one reason touch one place | Splitting too far scatters one concept and raises coupling |
| Focused classes are easy to test and reuse | Finding the right seams takes domain understanding and iteration |
| Teams collide less in shared code | A use case may need a coordinator to stitch focused classes together |
| Supports Low Coupling: focused classes need fewer collaborators | Over-fragmentation produces "ravioli code" that is hard to follow end to end |

The central tension is with Low Coupling and with Information Expert. Expert pushes behavior toward the class with the data; cohesion pushes back when that behavior is a different kind of work. Splitting a class raises cohesion but can raise coupling if the split runs through a concept instead of between concepts. The goal is modules that are strong inside and loose between: split along the lines where reasons to change differ, and keep together what changes together.

## Implementation notes

- **Use names as a test.** If the best name you can find is `Manager`, `Helper`, `Utils`, or `Processor`, the class probably lacks a single purpose.
- **Look at field usage.** Methods that touch disjoint sets of fields are a split waiting to happen. The LCOM (Lack of Cohesion in Methods) metric from Chidamber and Kemerer automates this check, though it is a rough signal, not a target.
- **Split with refactorings.** [Extract Class](../extract-class/) and [Move Function](../move-function/) are the mechanical steps; do them under tests, one responsibility at a time.
- **Cohesion applies at every scale.** Functions, classes, modules, packages, and services all benefit from it. The [Common Closure Principle](../common-closure-principle/) is the package-level version: group classes that change together.
- **Separate kinds of work first.** The fastest cohesion gain in most codebases is pulling persistence, formatting, and integration code out of domain classes.
- **Accept moderate cohesion for coordinators.** A controller or application service coordinates several steps of one use case; it is cohesive around the use case even though it touches several collaborators.

## Known uses

- Layered architectures separate presentation, application, domain, and data access so each layer has cohesive responsibilities.
- The Unix tool set (`grep`, `sort`, `uniq`, `cut`) is a well-known example of small programs each doing one thing.
- Domain-driven design's bounded contexts apply cohesion at the level of whole models and teams.

## Related patterns

- [Low Coupling](../low-coupling/): the partner principle; together they describe good modular structure.
- [Information Expert](../information-expert/): the principle High Cohesion most often checks and overrides.
- [Pure Fabrication](../pure-fabrication/): the usual remedy when Expert would lower cohesion, by inventing a focused class.
- [Single-Responsibility Principle](../single-responsibility-principle/): Robert C. Martin's restatement of cohesion in terms of reasons to change.
- [God Object](../god-object/): the anti-pattern of a class with very low cohesion.
- [Large Class](../large-class/): the code smell that most often signals low cohesion.
- [Divergent Change](../divergent-change/): the smell of one class changing for many different reasons.
- [Extract Class](../extract-class/): the refactoring that raises cohesion by splitting a class.

## References and further reading

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, 3rd edition, Prentice Hall, 2004. High Cohesion as a GRASP evaluative principle.
- W. P. Stevens, G. J. Myers, and L. L. Constantine, "Structured Design", *IBM Systems Journal*, vol. 13, no. 2, 1974. Introduces cohesion alongside coupling.
- Edward Yourdon and Larry L. Constantine, *Structured Design: Fundamentals of a Discipline of Computer Program and Systems Design*, Prentice Hall, 1979. The levels of cohesion in detail.
- Shyam R. Chidamber and Chris F. Kemerer, "A Metrics Suite for Object Oriented Design", *IEEE Transactions on Software Engineering*, vol. 20, no. 6, 1994. Defines LCOM.
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. The Single-Responsibility Principle and package cohesion principles.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Large Class, Divergent Change, and Extract Class. <https://martinfowler.com/books/refactoring.html>
- Wikipedia, "Cohesion (computer science)". <https://en.wikipedia.org/wiki/Cohesion_(computer_science)>
- Wikipedia, "GRASP (object-oriented design)". <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
