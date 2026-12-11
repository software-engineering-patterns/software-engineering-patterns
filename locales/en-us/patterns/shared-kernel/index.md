---
title: Shared Kernel
slug: shared-kernel
category: domain-driven-design
kind: pattern
summary: Two teams explicitly share a small, jointly owned part of the domain model and its code, and agree that neither changes it without the other.
aliases: []
tags:
  - domain-driven-design
  - context-mapping
  - strategic-design
  - team-collaboration
related:
  - bounded-context
  - context-map
  - partnership
  - customer-supplier
  - conformist
  - published-language
  - shared-database
  - continuous-integration
---

# Shared Kernel

## Summary

A Shared Kernel is a deliberately small subset of a domain model (code, and often a database schema fragment) that two bounded contexts share and that their teams own together. Inside the kernel, changes need agreement from both teams and must pass both teams' tests. Outside it, each team keeps its own model and moves at its own pace. It is one of the relationships you draw on a [Context Map](../context-map/).

## Intent

Reduce duplication and translation between two closely related bounded contexts by sharing the part of the model they genuinely agree on, while keeping that shared part small, explicit, and protected by a joint change process.

## Problem

An insurance company has two teams. One builds policy administration (quoting, issuing, and renewing policies). The other builds claims. Both need the same notions of `PolicyNumber` (a formatted identifier with a check digit), `Money` (amounts with currency and rounding rules), and `CoveragePeriod` (a date range with inclusive start and exclusive end). Each team wrote its own versions. The claims team's `CoveragePeriod` treats the end date as inclusive. For months nobody notices, until a claim filed on the last day of a policy is accepted by claims and rejected by the policy service, and the customer gets two contradictory letters.

The teams try a [Partnership](../partnership/) with a translation layer between them, but each change to the shared concepts now needs matching edits on both sides plus mapping code in between, and the translation itself has bugs. They also consider merging the two contexts into one, but the claims and policy models genuinely differ in most other respects: a "policy" in claims is a snapshot of coverage at the time of loss, while in policy administration it is a living, versioned contract.

What they need is a way to share exactly the concepts that truly are the same, and nothing more.

## Context and forces

- **Some concepts really are identical.** Identifiers, money, and a few core value types often mean exactly the same thing in two neighboring contexts.
- **Duplication drifts.** Two copies of the same concept, maintained by two teams, diverge in subtle ways, as with the inclusive and exclusive end dates.
- **Translation is not free.** Mapping between nearly identical models adds code, latency in development, and its own bugs.
- **Autonomy matters.** Each team wants to release without waiting for the other. Shared code is a coordination point that slows both teams down.
- **Sharing tends to grow.** Once a shared library exists, it attracts anything that "both teams might use", and the coupling grows quietly.
- **Teams must be able to talk.** Joint ownership only works between teams that communicate often and trust each other, which ties the pattern to [Conway's law](https://en.wikipedia.org/wiki/Conway%27s_law).

## Solution

Designate a small, explicitly bounded part of the model as shared. Put it in its own package or module with clear ownership by both teams. Agree on rules:

- **Keep it small.** Include only concepts that both contexts use in exactly the same way: typically [Value Objects](../value-object/), identifiers, and perhaps the shape of a few events. Exclude anything one team needs to evolve on its own.
- **Change it only by agreement.** No team changes the kernel unilaterally. Changes are reviewed by someone from each team.
- **Test it from both sides.** The kernel has its own tests, and each team's build runs its tests against the current kernel. Evans recommends integrating the kernel frequently, in the spirit of [Continuous Integration](../continuous-integration/), so that breakage shows up within hours, not at release time.
- **Make the boundary visible.** Name it as a Shared Kernel on the context map, and make the package structure show exactly what is inside.
- **Version it deliberately.** Whether both contexts build from the same commit (a monorepo) or consume a versioned package, decide how quickly each must adopt a new version.

The participants are the **two bounded contexts** and their teams, the **kernel** itself, the **joint change process**, and the **shared test suite** that both builds run.

Shared Kernel differs from its neighbors on the context map. In a [Partnership](../partnership/), two teams coordinate closely but keep separate models. In a [Customer-Supplier](../customer-supplier/) relationship, one team is upstream and plans for the other's needs. In a [Conformist](../conformist/) relationship, the downstream team adopts the upstream model wholesale without any say in it. A Shared Kernel is the only one in which two teams own the same model code together. And it is a modeling relationship, unlike a [Shared Database](../shared-database/), where teams share storage without agreeing on a model, which is usually the worst of both worlds.

## Structure

```mermaid
flowchart LR
    subgraph Policy["Policy administration context"]
        P[Policy model]
    end
    subgraph Kernel["Shared kernel (jointly owned)"]
        K1[PolicyNumber]
        K2[Money]
        K3[CoveragePeriod]
    end
    subgraph Claims["Claims context"]
        C[Claims model]
    end
    P --> Kernel
    C --> Kernel
    T[Kernel test suite] -.->|runs in both pipelines| Kernel
```

Both contexts depend on the kernel; neither depends on the other's model. The kernel has its own test suite, which runs in both teams' build pipelines along with each team's own tests. Changes to the kernel require review from both teams.

## Example

The kernel is a small workspace package. It contains three value objects that both contexts use identically. Its README and code owners file (not shown) name both teams as owners.

```typescript
// packages/insurance-kernel/src/index.ts
// Shared Kernel: owned jointly by Policy Administration and Claims.
// Changes require approval from both teams. Keep this file small.

export class PolicyNumber {
  private constructor(readonly value: string) {}

  static parse(raw: string): PolicyNumber {
    const match = /^POL-(\d{7})-(\d)$/.exec(raw.trim().toUpperCase());
    if (!match) throw new Error(`Malformed policy number: ${raw}`);
    const [, digits, check] = match as unknown as [string, string, string];
    if (PolicyNumber.checkDigit(digits) !== Number(check)) throw new Error(`Bad check digit: ${raw}`);
    return new PolicyNumber(`POL-${digits}-${check}`);
  }

  static checkDigit(digits: string): number {
    const sum = [...digits].reduce((acc, d, i) => acc + Number(d) * (i % 2 === 0 ? 3 : 1), 0);
    return (10 - (sum % 10)) % 10;
  }

  equals(other: PolicyNumber): boolean { return this.value === other.value; }
}

export type Currency = "USD" | "CAD";

export class Money {
  private constructor(readonly cents: number, readonly currency: Currency) {}

  static of(amount: number, currency: Currency): Money {
    return new Money(Math.round(amount * 100), currency);
  }

  add(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return new Money(this.cents + other.cents, this.currency);
  }

  format(): string { return `${(this.cents / 100).toFixed(2)} ${this.currency}`; }
}

/** Coverage from start (inclusive) to end (exclusive), as calendar dates in UTC. */
export class CoveragePeriod {
  private constructor(readonly start: string, readonly endExclusive: string) {}

  static of(start: string, endExclusive: string): CoveragePeriod {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(endExclusive)) {
      throw new Error("Dates must be YYYY-MM-DD");
    }
    if (endExclusive <= start) throw new Error("Coverage must end after it starts");
    return new CoveragePeriod(start, endExclusive);
  }

  covers(date: string): boolean {
    return date >= this.start && date < this.endExclusive;
  }
}
```

Each context imports the kernel and builds its own model around it. Note that the two `Policy` concepts are different and stay in their own contexts; only the shared value types cross.

```typescript
// contexts/policy-admin/src/renewal.ts
import { CoveragePeriod, Money, PolicyNumber } from "@insurer/insurance-kernel";

export interface PolicyVersion {
  number: PolicyNumber;
  period: CoveragePeriod;
  annualPremium: Money;
}

export function renew(current: PolicyVersion, nextStart: string, nextEnd: string, premium: Money): PolicyVersion {
  return { number: current.number, period: CoveragePeriod.of(nextStart, nextEnd), annualPremium: premium };
}

// contexts/claims/src/first-notice-of-loss.ts
import { CoveragePeriod, PolicyNumber } from "@insurer/insurance-kernel";

export interface CoverageSnapshot { policy: PolicyNumber; period: CoveragePeriod; deductibleCents: number }

export function isLossCovered(snapshot: CoverageSnapshot, lossDate: string): boolean {
  return snapshot.period.covers(lossDate);
}
```

The kernel's own tests pin down the behavior both teams rely on. Both pipelines run them, so a change that would surprise either team fails before it merges.

```typescript
// packages/insurance-kernel/test/kernel.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { CoveragePeriod, Money, PolicyNumber } from "../src/index.js";

test("coverage end date is exclusive", () => {
  const period = CoveragePeriod.of("2026-01-01", "2027-01-01");
  assert.equal(period.covers("2026-12-31"), true);
  assert.equal(period.covers("2027-01-01"), false);
});

test("policy numbers are normalized and check-digit validated", () => {
  const digit = PolicyNumber.checkDigit("1234567");
  assert.equal(PolicyNumber.parse(` pol-1234567-${digit} `).value, `POL-1234567-${digit}`);
  assert.throws(() => PolicyNumber.parse(`POL-1234567-${(digit + 1) % 10}`));
});

test("money adds in cents and refuses mixed currencies", () => {
  assert.equal(Money.of(10.25, "USD").add(Money.of(0.1, "USD")).format(), "10.35 USD");
  assert.throws(() => Money.of(1, "USD").add(Money.of(1, "CAD")));
});
```

The failure from the problem statement (inclusive versus exclusive end dates) is now impossible by construction: there is one `CoveragePeriod`, and a test documents its semantics.

## When to use

- Two bounded contexts use a few concepts in exactly the same way, and duplicate copies have already drifted or are likely to.
- The two teams communicate easily, ideally sit in the same organization with aligned goals, and can review each other's changes quickly.
- Translation between the contexts for these concepts would be mostly mechanical and error-prone.
- Both teams can run a shared test suite in their pipelines and integrate frequently.
- The shared part is stable: it changes rarely compared with the rest of each model.

## When to not use

- When the teams are far apart organizationally, in different time zones with little overlap, or have conflicting priorities. Joint ownership will turn into a bottleneck or a battleground.
- When one team clearly depends on the other. That calls for [Customer-Supplier](../customer-supplier/) or, if the upstream will not accommodate you, [Conformist](../conformist/) or an [Anti-Corruption Layer](../anti-corruption-layer/).
- When the "shared" concepts actually differ in meaning between contexts. Sharing them forces a compromise model that serves neither.
- As a generic utilities library. Logging helpers, HTTP clients, and string functions are not domain model and do not belong in a kernel.
- When more than two or three contexts would share it. Every additional owner multiplies coordination; consider a [Published Language](../published-language/) instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Removes duplication and drift for truly shared concepts | Couples two teams' release cycles at the kernel |
| No translation layer for the shared part | Changes need cross-team agreement, which slows them down |
| One test suite documents shared semantics | Tends to grow unless actively kept small |
| Cheaper than full integration of two models | A breaking change can block both teams at once |
| Makes the shared dependency explicit on the context map | Requires trust and frequent communication between teams |

The central tension is between consistency and autonomy. Every concept you move into the kernel is one less thing that can drift, and one more thing neither team can change alone. Small kernels of stable value types give most of the consistency benefit for little autonomy cost. Large kernels that include entities, behavior, or anything still being discovered bind the teams together almost as tightly as a single team, without the benefits of actually being one. When the kernel keeps growing, ask whether the two contexts should merge, or whether the shared concepts should become a [Published Language](../published-language/) owned by one side.

## Implementation notes

- **Source, not just a binary.** Evans describes the kernel as shared model and code. A shared compiled artifact that one team publishes and the other consumes is closer to Customer-Supplier unless both truly own it.
- **Repository layout.** A monorepo makes it easy for both pipelines to build against the same kernel commit. With separate repositories, publish the kernel as a versioned package and agree on a short window to adopt new versions, using [Semantic Versioning](../semantic-versioning/) to flag breaking changes.
- **Ownership tooling.** Code owner files that require one reviewer from each team turn "change by agreement" into an enforced rule.
- **What to include.** Identifiers, value objects, enumerations of shared reference data, and sometimes event schemas. Avoid aggregates and repositories: their lifecycle and persistence are almost always context-specific.
- **Shared database schemas.** Evans allows the kernel to include part of a database schema. Be careful: sharing tables is far harder to keep small and is the path toward a [Shared Database](../shared-database/) integration.
- **Exit strategy.** If the teams drift apart or the kernel becomes contentious, fork it: each team copies the kernel into its own context and adds translation at the boundary. That is an honest move to a different relationship, which you then record on the context map.

## Related patterns

- [Bounded Context](../bounded-context/): the kernel sits at the overlap of two bounded contexts.
- [Context Map](../context-map/): where the Shared Kernel relationship is recorded alongside the others.
- [Partnership](../partnership/): close cooperation between teams with separate models; often the relationship that surrounds a kernel.
- [Customer-Supplier](../customer-supplier/): a one-directional relationship, used when one team depends on the other rather than sharing.
- [Conformist](../conformist/): the downstream adopts the upstream model with no influence over it.
- [Published Language](../published-language/): a documented shared language owned by one side, an alternative when sharing code is too tight.
- [Shared Database](../shared-database/): sharing storage without a shared model, an integration style the kernel should not drift into.
- [Continuous Integration](../continuous-integration/): the practice that keeps the kernel healthy for both teams.

## References and further reading

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, chapter 14, "Maintaining Model Integrity". <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Dog Ear Publishing, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 3, "Context Maps". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016. <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021. Discusses Shared Kernel among the cooperation patterns of context integration.
- DDD Crew, "Context Mapping", GitHub. <https://github.com/ddd-crew/context-mapping>
- Martin Fowler, "BoundedContext", martinfowler.com, 2014. <https://martinfowler.com/bliki/BoundedContext.html>
- Microsoft, "Use domain analysis to model microservices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
