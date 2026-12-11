---
title: Dogfooding
slug: dogfooding
category: organizational
kind: pattern
summary: The people who build a product use it themselves, for real work and before customers do, so they feel its defects and friction first.
aliases:
  - Eating your own dog food
  - Drinking your own champagne
  - Self-hosting
tags:
  - feedback
  - product-quality
  - release-management
  - engineering-culture
related:
  - canary-release
  - feature-toggle
  - dark-launch
  - golden-path
  - platform-team
  - developer-experience-survey
  - minimum-viable-product
  - continuous-delivery
---

# Dogfooding

## Summary

Dogfooding means that the organization building a product uses that product itself, for its own real work, and usually before external customers get it. The builders become the first and most demanding users. Bugs, missing features, and daily annoyances surface early, in front of the people who can fix them, instead of arriving later as support tickets.

## Also known as

[Eating your own dog food](https://en.wikipedia.org/wiki/Eating_your_own_dog_food), the full phrase. "Drinking your own champagne" and "icecreaming" were proposed as friendlier alternatives. "Self-hosting" is the neutral term, and in compilers it has a specific meaning: a [self-hosting compiler](https://en.wikipedia.org/wiki/Self-hosting_(compilers)) compiles itself. IBM mainframe developers have used "eating our own cooking."

## Intent

Put the product's builders in the user's seat for real, sustained work, so that quality problems and usability friction create direct, personal pressure on the team that can remove them.

## Problem

Consider a company that builds a team chat and incident-coordination product. The engineers work hard, the test suite is green, the [continuous delivery](../continuous-delivery/) pipeline ships several times a day. Internally, though, the engineers coordinate through a competitor's chat tool, and on-call incidents run in yet another product. Nobody on the team uses their own product for anything more than a smoke test.

The consequences show up slowly. Search across long threads is sluggish once a channel has a year of history, but no test fixture has a year of history. Notifications on a flaky mobile connection arrive twice or not at all, which nobody notices on office Wi-Fi with a test account. The "start an incident" flow has seven steps, which looked fine in a design review and feels unbearable at three in the morning. Each problem eventually reaches the team as a support ticket, filtered through a support agent, weeks after the code was written, and competes in the backlog against new features that a product manager can demo.

Automated tests verify what you thought to specify. Usability studies and beta programs observe other people for short periods. Neither gives the builders the felt experience of depending on the product when it matters. The team needs a feedback loop that is continuous, realistic, and personal.

## Context and forces

- **Builders' mental models differ from users'.** Engineers know where every setting lives and what each error means; real use exposes what they no longer see.
- **Realistic conditions are hard to simulate.** Real data volumes, real networks, real interruptions, and real stakes produce failures no test environment does.
- **Feedback loses force with distance.** A defect you hit yourself at a bad moment gets fixed; the same defect in a ticket gets triaged.
- **Employees are not customers.** They are more technical, more forgiving, differently configured, and sometimes have access customers lack.
- **Internal users pay a productivity tax.** An unstable build slows the whole company, and forced use of an inferior tool hurts morale.
- **Releasing to insiders first needs infrastructure.** You need a way to route employees to newer builds and to capture their feedback with context.

## Solution

Make the product your own default tool for the work it is designed to do, and route your own people to new versions first.

The participants are:

- **Product team**: the people building the product, who commit to using it for their own work.
- **Dogfood ring**: a population of internal users (the product team, then the wider company) who receive builds before external customers. Many organizations use several rings: the team itself, then all employees, then a [Canary Release](../canary-release/) to a slice of customers, then everyone.
- **Routing mechanism**: how internal users get the newer build, typically a [Feature Toggle](../feature-toggle/) keyed on account or organization, a separate internal deployment, or a pre-release update channel for installed software.
- **Feedback channel**: a low-friction way to report problems from inside the product, automatically tagged with version, environment, and user context.
- **Promotion gate**: explicit criteria that a build must meet in the dogfood ring before it reaches customers, such as a minimum period of real use and no open high-severity internal reports.
- **Executive sponsor**: someone who makes "we use our own product" an expectation and accepts the occasional cost of internal disruption.

Dogfooding is about *who* uses the software and *why*, not about *how* it is deployed. Canary releases, dark launches, and feature toggles are deployment techniques that make dogfooding practical; the pattern itself is the commitment that builders rely on what they build. It also complements asking: a [Developer Experience Survey](../developer-experience-survey/) tells you what users report, while dogfooding lets you feel it yourself.

## Structure

```mermaid
flowchart LR
    Build["New build"] --> Ring0["Ring 0: product team"]
    Ring0 --> Gate1{"Promotion gate"}
    Gate1 -- "criteria met" --> Ring1["Ring 1: all employees"]
    Ring1 --> Gate2{"Promotion gate"}
    Gate2 -- "criteria met" --> Canary["Canary: small share of customers"]
    Canary --> All["All customers"]
    Ring0 -. "in-product feedback" .-> Triage["Triage with version and context"]
    Ring1 -. "in-product feedback" .-> Triage
    Triage -. "blocking issues" .-> Gate1
    Triage -. "blocking issues" .-> Gate2
```

A new build lands first with the team that wrote it, then with the rest of the company, then with a small set of customers, and finally with everyone. Every internal user can report problems from inside the product, and those reports carry the build version so triage can tie them to a change. Promotion gates read both usage and open reports, so a build that nobody has actually used, or one that has known serious problems, does not move forward.

## Example

The TypeScript below is the application side of a ring-based dogfooding setup for the chat product. It assigns each user to a release ring, records real internal usage, captures feedback with context, and decides whether a build may be promoted to the next ring.

```typescript
type Ring = "team" | "employees" | "canary" | "general";
const RING_ORDER: readonly Ring[] = ["team", "employees", "canary", "general"];

interface User {
  id: string;
  orgId: string;
  isEmployee: boolean;
  teamIds: readonly string[];
}

type Severity = "blocker" | "major" | "minor";

interface FeedbackReport {
  id: string;
  buildId: string;
  userId: string;
  severity: Severity;
  summary: string;
  context: { route: string; platform: string; networkType?: string };
  resolved: boolean;
  createdAt: Date;
}

interface PromotionCriteria {
  minDistinctUsers: number;
  minDaysInRing: number;
  maxOpenBlockers: number;
  maxOpenMajors: number;
}

const PRODUCT_TEAM_ID = "team-chat";

export function ringFor(user: User): Ring {
  if (user.teamIds.includes(PRODUCT_TEAM_ID)) return "team";
  if (user.isEmployee) return "employees";
  return "general"; // canary membership is assigned separately by the deployment system
}

export class DogfoodProgram {
  private readonly usage = new Map<string, Set<string>>(); // buildId -> userIds
  private readonly reports: FeedbackReport[] = [];
  private readonly ringEnteredAt = new Map<string, { ring: Ring; at: Date }>();

  constructor(
    private readonly criteria: Record<Exclude<Ring, "general">, PromotionCriteria>,
    private readonly now: () => Date = () => new Date(),
  ) {}

  release(buildId: string, ring: Ring): void {
    this.ringEnteredAt.set(buildId, { ring, at: this.now() });
  }

  // Called from the product's session start, so only real use counts.
  recordUse(buildId: string, user: User): void {
    if (!user.isEmployee) return;
    const users = this.usage.get(buildId) ?? new Set<string>();
    users.add(user.id);
    this.usage.set(buildId, users);
  }

  report(input: Omit<FeedbackReport, "resolved" | "createdAt">): FeedbackReport {
    const report = { ...input, resolved: false, createdAt: this.now() };
    this.reports.push(report);
    return report;
  }

  resolve(reportId: string): void {
    const r = this.reports.find((x) => x.id === reportId);
    if (r) r.resolved = true;
  }

  canPromote(buildId: string): { ok: boolean; next?: Ring; reasons: string[] } {
    const entry = this.ringEnteredAt.get(buildId);
    if (!entry) return { ok: false, reasons: ["build has not been released to any ring"] };
    if (entry.ring === "general") return { ok: false, reasons: ["already generally available"] };

    const c = this.criteria[entry.ring];
    const reasons: string[] = [];
    const users = this.usage.get(buildId)?.size ?? 0;
    const days = (this.now().getTime() - entry.at.getTime()) / 86_400_000;
    const open = this.reports.filter((r) => r.buildId === buildId && !r.resolved);
    const blockers = open.filter((r) => r.severity === "blocker").length;
    const majors = open.filter((r) => r.severity === "major").length;

    if (users < c.minDistinctUsers) reasons.push(`only ${users} of ${c.minDistinctUsers} internal users`);
    if (days < c.minDaysInRing) reasons.push(`only ${days.toFixed(1)} of ${c.minDaysInRing} days in ring`);
    if (blockers > c.maxOpenBlockers) reasons.push(`${blockers} open blocker(s)`);
    if (majors > c.maxOpenMajors) reasons.push(`${majors} open major issue(s)`);

    const next = RING_ORDER[RING_ORDER.indexOf(entry.ring) + 1];
    return { ok: reasons.length === 0, next, reasons };
  }
}
```

Here is a release manager's script checking build `2026.12.1` after a couple of days with the product team.

```typescript
let clock = new Date("2026-12-01T09:00:00Z");
const program = new DogfoodProgram(
  {
    team: { minDistinctUsers: 15, minDaysInRing: 2, maxOpenBlockers: 0, maxOpenMajors: 2 },
    employees: { minDistinctUsers: 300, minDaysInRing: 5, maxOpenBlockers: 0, maxOpenMajors: 0 },
    canary: { minDistinctUsers: 0, minDaysInRing: 3, maxOpenBlockers: 0, maxOpenMajors: 0 },
  },
  () => clock,
);

program.release("2026.12.1", "team");

for (let i = 0; i < 18; i++) {
  program.recordUse("2026.12.1", {
    id: `eng-${i}`, orgId: "internal", isEmployee: true, teamIds: [PRODUCT_TEAM_ID],
  });
}

const bug = program.report({
  id: "fb-311",
  buildId: "2026.12.1",
  userId: "eng-4",
  severity: "blocker",
  summary: "Incident channel not created when started from mobile on cellular",
  context: { route: "/incidents/new", platform: "ios", networkType: "cellular" },
});

clock = new Date("2026-12-03T10:00:00Z");
console.log(program.canPromote("2026.12.1"));
// { ok: false, next: "employees", reasons: ["1 open blocker(s)"] }

program.resolve(bug.id);
console.log(program.canPromote("2026.12.1"));
// { ok: true, next: "employees", reasons: [] }
```

The blocker in this example is the kind of defect dogfooding exists to find: an engineer on call, on a phone, on a cellular network, trying to start an incident. No staging test covered it. The gate also refuses to promote a build that nobody used, which keeps "dogfooding" from quietly becoming "we deployed it internally and nobody opened it."

## When to use

- Your organization is itself a plausible user of the product: chat, email, source control, CI, observability, documentation tools, internal platforms, developer tools.
- You build an internal platform or [Golden Path](../golden-path/). A [Platform Team](../platform-team/) that deploys its own services through its own platform finds the sharp edges before stream-aligned teams do.
- Quality problems depend on real conditions (long-lived data, flaky networks, real workloads) that tests and staging do not reproduce.
- You can route internal users to newer builds cheaply, for example with feature toggles or a pre-release channel.
- You want builders to feel the urgency of usability debt, not just read about it in tickets.

## When to not use

- When your employees are poor proxies for your customers: a clinical system for hospitals, an app for children, or a product for a market and language your staff do not share. Use research with real users, beta programs, and a [Minimum Viable Product](../minimum-viable-product/) instead, and treat internal use as a minor signal at most.
- As a substitute for usability testing. Insiders have learned the workarounds; their tolerance is not your customers' tolerance.
- When forcing an immature product on the whole company would endanger critical work, for example making payroll or security monitoring depend on an alpha build. Limit the ring or keep a fallback.
- When internal configuration differs so much from customers' (special permissions, internal networks, unreleased flags) that internal success proves little.
- As a political rule that bans better tools for unrelated work. Dogfooding the product you build is useful; refusing every competitor's product on principle is not.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Finds defects under real conditions that tests miss | Employees are biased users: expert, forgiving, differently configured |
| Gives builders direct, felt motivation to fix friction | Unstable builds tax the whole organization's productivity |
| Shortens the feedback loop from weeks to hours | Can create blind spots by optimizing for internal workflows |
| Builds credibility with customers ("we run on it too") | Forced adoption of an inferior tool hurts morale |
| Pairs naturally with ringed, low-risk rollouts | Can slide into "Not Invented Here" thinking |

The central tension is between realism and representativeness. Internal use is as real as it gets: real stakes, real data, real frustration. It is also a sample of one very unusual population. The more you rely on dogfooding, the more you risk building the product your own engineers want. Keep the two kinds of evidence separate: treat dogfood findings as strong evidence about defects and reliability, and weaker evidence about what customers value. Pair it with customer research and production telemetry, and watch for features that only insiders ask for.

## Implementation notes

- **Make the internal build the default, not an opt-in.** Opt-in dogfood rings attract enthusiasts who tolerate pain; default rings measure what everyone experiences.
- **Keep an escape hatch.** Let internal users roll back to the stable build for critical work, and count rollbacks as a signal.
- **Report from inside the product.** A shortcut that captures version, route, platform, and recent logs gets far more reports than a form on an intranet page.
- **Watch for [not-invented-here](https://en.wikipedia.org/wiki/Not_invented_here) drift.** Dogfooding applies to what you build, not to every tool your company uses.
- **Strip internal privileges.** Run dogfood accounts with customer-like permissions and settings where possible, or internal success will hide permission and onboarding bugs.
- **Distinguish from canary releases.** A [Canary Release](../canary-release/) exposes real customers to a small risk and watches metrics; dogfooding exposes your own people first and relies on their judgment as well as metrics. Many teams do both, in that order.
- **Distinguish from dark launches.** A [Dark Launch](../dark-launch/) runs new code paths invisibly to users; dogfooding is visible, deliberate use.

## Known uses

- Microsoft: according to the commonly told history, manager Paul Maritz's 1988 email "Eating our own Dogfood" popularized the term internally, and the Windows NT team under Dave Cutler famously ran daily builds of NT on their own machines, a story told in *Showstopper!*.
- Microsoft's internal email migration to Exchange in the mid-1990s used a test environment codenamed "Dogfood."
- Oracle has stated that it runs Oracle Linux across its own large server fleet.
- Hewlett-Packard, Mozilla, Apple, and Atari are among the organizations reported to have practiced it, the latter two in the early personal computer era.
- Donald Knuth argued in his 1989 paper on the errors of TeX that the designer of a system should also be its implementer and first large-scale user, an early statement of the idea in software.

## Related patterns

- [Canary Release](../canary-release/): the customer-facing ring that often follows the internal dogfood rings.
- [Feature Toggle](../feature-toggle/): the usual mechanism for routing employees to unreleased behavior.
- [Dark Launch](../dark-launch/): invisible production exercise of new code, where dogfooding is visible, deliberate use.
- [Golden Path](../golden-path/): platform teams should build their own services on the path they offer.
- [Platform Team](../platform-team/): the team type that benefits most from being its own first customer.
- [Developer Experience Survey](../developer-experience-survey/): asks users how the experience feels; dogfooding lets builders feel it directly.
- [Minimum Viable Product](../minimum-viable-product/): learning from real external users when insiders are not representative.
- [Continuous Delivery](../continuous-delivery/): frequent, reliable releases make internal rings practical.

## References and further reading

- Wikipedia, "Eating your own dog food". <https://en.wikipedia.org/wiki/Eating_your_own_dog_food>
- Warren Harrison, "Eating Your Own Dog Food", *IEEE Software*, 2006. An editorial on the practice and the origin of the phrase.
- G. Pascal Zachary, *Showstopper! The Breakneck Race to Create Windows NT and the Next Generation at Microsoft*, Free Press, 1994. <https://en.wikipedia.org/wiki/Showstopper!>
- Joel Spolsky, "What is the Work of Dogs in this Country?", Joel on Software, 2001. <https://www.joelonsoftware.com/2001/05/05/what-is-the-work-of-dogs-in-this-country/>
- Donald E. Knuth, "The Errors of TeX", *Software: Practice and Experience*, 1989.
- Pete Hodgson, "Feature Toggles (aka Feature Flags)", martinfowler.com, 2017. <https://martinfowler.com/articles/feature-toggles.html>
- Danilo Sato, "CanaryRelease", martinfowler.com, 2014. <https://martinfowler.com/bliki/CanaryRelease.html>
- Matthew Skelton and Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
