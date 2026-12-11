---
title: Gold Plating
slug: gold-plating
category: anti-patterns
kind: anti-pattern
summary: Adding features, polish, or flexibility beyond what was asked for, on the team's own initiative, past the point where it adds value.
aliases:
  - Developer Gold-Plating
  - Requirements Gold-Plating
tags:
  - scope-management
  - project-management
  - simplicity
  - product-development
related:
  - you-arent-gonna-need-it
  - premature-optimization
  - big-design-up-front
  - speculative-generality
  - definition-of-done
  - minimum-viable-product
  - user-story
  - second-system-effect
---

# Gold Plating

## Summary

Gold plating is continuing to work on a feature after it meets its requirements: adding extra options, formats, settings, or polish that nobody asked for, because the developer or the team believes the customer will love it. Each addition looks generous, but it consumes time the plan did not include, adds code that must be tested and maintained, and introduces risk the customer never agreed to. The [Wikipedia article](https://en.wikipedia.org/wiki/Gold_plating_(project_management)) describes it as working on a project past the point of diminishing returns, and project management bodies of knowledge such as PMBOK (A Guide to the Project Management Body of Knowledge) and PRINCE2 treat it as poor practice.

## Also known as

Steve McConnell's *Rapid Development* lists two related classic mistakes: developer gold-plating, where engineers add technically interesting features, and requirements gold-plating, where the specification itself asks for more than the product needs. Both share a root: work that nobody with the authority to prioritize actually chose.

Gold plating is easy to confuse with [scope creep](https://en.wikipedia.org/wiki/Scope_creep). Scope creep comes from outside the team, as a stream of uncontrolled requests from customers or stakeholders. Gold plating comes from inside, as work the team volunteers. Both expand scope without a decision; they need different conversations to fix.

## Symptoms

- **Pull requests bigger than the ticket.** The story said "export orders as CSV"; the change adds Excel, JSON, a column picker, and scheduled exports.
- **"While I was in there" work.** Extras justified by convenience rather than by any request.
- **Options nobody configures.** Settings screens full of toggles whose values have never changed from the default.
- **Polish on unvalidated features.** Animations, theming, and edge-case handling for a feature that has not yet been shown to a single user.
- **Estimates that keep slipping on finished work.** The feature has met its acceptance criteria for a week, but is "not quite ready".
- **Surprise in the demo.** Stakeholders see capabilities they did not request and either do not want, or now assume will be standard from here on.

## Causes

- **Wanting to delight.** Developers care about their work and want to exceed expectations. The impulse is good; acting on it without asking is the problem.
- **No clear definition of finished.** Without explicit acceptance criteria and a shared [Definition of Done](../definition-of-done/), "done" becomes a matter of taste.
- **Distance from the customer.** When developers cannot easily ask a product owner or user, they fill the gaps with their own guesses about what would be nice.
- **Technical curiosity.** A new library, pattern, or technique is more interesting to apply than the plain requirement.
- **Fear of being asked again.** "They'll want JSON next month anyway, so I'll add it now." This is the feature-level version of the reasoning that [You Aren't Gonna Need It](../you-arent-gonna-need-it/) argues against.
- **Hidden slack.** An estimate turned out generous, and the extra time gets spent on additions rather than returned to the plan.
- **Overloaded specifications.** On the requirements side, stakeholders add "nice to have" items to a specification because adding to a document feels free.

## Consequences

- **Schedule and cost overruns.** The extra work was never in the plan, so other, requested work waits for it.
- **More code to maintain.** Every unrequested format, option, and code path needs tests, documentation, security review, and support, forever or until someone dares to remove it.
- **More risk.** New features bring new bugs. An extra export format can leak fields that the requested one carefully omitted.
- **Raised expectations.** The Wikipedia article on gold plating notes the best case: the customer accepts the extra work, and then expects the same level of extras on every future project, at the same price.
- **Rejected work.** The worst case is that the customer does not want the extras, or that they conflict with something the customer planned, and the effort is wasted.
- **Hidden costs in reporting.** Velocity and estimates become unreliable because time is being spent on work that no backlog item reflects.

## Example

The ticket reads: "Finance needs to download this month's orders as a CSV file for reconciliation. Columns: order ID, date, customer ID, total." The implementation that came back:

```typescript
type ExportFormat = "csv" | "tsv" | "json" | "ndjson" | "xlsx";
interface Order { id: string; placedAt: Date; customerId: string; customerEmail: string; totalCents: number; notes: string }

interface ExportOptions {
  format: ExportFormat;
  columns?: (keyof Order)[]; // user-selectable, defaults to every field
  dateFormat?: "iso" | "us" | "eu";
  gzip?: boolean;
  schedule?: { cron: string; recipients: string[] }; // email the export on a schedule
  theme?: "light" | "dark"; // for the xlsx header row
}

export async function exportOrders(orders: Order[], options: ExportOptions): Promise<Uint8Array> {
  const columns = options.columns ?? (Object.keys(orders[0] ?? {}) as (keyof Order)[]);
  const rows = orders.map((o) => columns.map((c) => formatValue(o[c], options.dateFormat ?? "iso")));
  switch (options.format) {
    case "csv": return encode(toDelimited(columns, rows, ","), options.gzip);
    case "tsv": return encode(toDelimited(columns, rows, "\t"), options.gzip);
    case "json": return encode(JSON.stringify(rows), options.gzip);
    case "ndjson": return encode(rows.map((r) => JSON.stringify(r)).join("\n"), options.gzip);
    case "xlsx": return buildWorkbook(columns, rows, options.theme ?? "light");
  }
}

declare function formatValue(v: unknown, style: "iso" | "us" | "eu"): string;
declare function toDelimited(header: string[], rows: string[][], sep: string): string;
declare function encode(text: string, gzip?: boolean): Promise<Uint8Array>;
declare function buildWorkbook(header: string[], rows: string[][], theme: "light" | "dark"): Promise<Uint8Array>;
```

It took three weeks instead of three days. It pulled in a spreadsheet library with its own security advisories, and a scheduling feature that needs an email service and a job runner. Worst of all, the default "every column" export now includes `customerEmail` and free-text `notes`, personal data that finance never asked for and that the company's data-retention policy says must not leave the order system. No user story, no reviewer, and no privacy review covered any of it, because none of it was supposed to exist.

## Refactored solution

Build exactly what the story asks for, verify it against the acceptance criteria, ship it, and turn each extra idea into a proposal that the person who owns priorities can accept or decline. Keep the code clean and small so that adding the next format, if anyone asks, is easy.

```typescript
interface Order { id: string; placedAt: Date; customerId: string; customerEmail: string; totalCents: number; notes: string }

const HEADER = ["order_id", "placed_on", "customer_id", "total"] as const;

function csvField(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

// The agreed columns, and only those, so personal data cannot leak by default.
export function ordersToCsv(orders: readonly Order[]): string {
  const lines = orders.map((o) =>
    [o.id, o.placedAt.toISOString().slice(0, 10), o.customerId, (o.totalCents / 100).toFixed(2)].map(csvField).join(","),
  );
  return [HEADER.join(","), ...lines].join("\r\n") + "\r\n";
}

// Usage, mirroring the acceptance criterion.
const csv = ordersToCsv([
  { id: "A-1001", placedAt: new Date("2026-11-03T10:15:00Z"), customerId: "C-77", customerEmail: "pat@example.com", totalCents: 4_250, notes: "leave at door" },
]);
console.assert(csv === "order_id,placed_on,customer_id,total\r\nA-1001,2026-11-03,C-77,42.50\r\n");
```

Twenty lines, one test, shipped in a day. The developer's other ideas are still valuable as ideas, so they become backlog items: "Finance may want a scheduled monthly export" and "Would JSON help the data team?" The product owner asks finance, who say the scheduled export would save them an hour a month and nobody needs JSON. One feature gets built on purpose; four do not get built at all.

Habits that prevent gold plating:

1. **Write acceptance criteria before you start,** ideally as examples, and stop when they pass. A [User Story](../user-story/) with concrete criteria makes "done" testable.
2. **Agree on a [Definition of Done](../definition-of-done/)** that covers quality (tests, review, documentation) so that the team does not confuse finishing with adding.
3. **Capture ideas, do not build them.** A short note in the backlog takes a minute and keeps the idea without spending the week.
4. **Ship small and ask.** A [Minimum Viable Product](../minimum-viable-product/) or a thin first version gets real feedback, which is a far better guide to the next feature than a guess.
5. **Return slack to the plan.** If a task finishes early, say so; the next priority is a better use of the time than unrequested polish.
6. **Review for scope as well as correctness.** In [code review](../code-review/), "is this part of the story?" is a fair question.

## When to use

Doing more than the minimum is sometimes a deliberate, healthy choice, as long as it is a choice and not a habit:

- **Quality that users experience directly.** Accessibility, clear error messages, and sensible defaults are part of doing the job well, even when the ticket forgot to mention them. Put them in the Definition of Done so they are no longer extras.
- **Cheap, low-risk improvements agreed on the spot.** If a five-minute addition clearly helps, a quick word with the product owner turns gold plating into a decision.
- **Exploration that is time-boxed and labeled.** Hack days and innovation time explicitly fund ideas nobody requested.
- **Product discovery.** Some extras are experiments, such as a feature shipped behind a flag to a small group to test a hypothesis. That is learning with a budget, not gold plating.
- **Craft work with no customer constraints.** Personal projects and learning exercises are a fine place to polish for its own sake.

## When to not use

- **When there is a fixed scope, budget, or deadline.** Unplanned work takes time from planned work.
- **When the extra touches sensitive data, security, or compliance.** Unreviewed features are unreviewed risk.
- **When nobody has asked users.** Your guess about what delights them is a hypothesis; test it before building it.
- **When the addition creates long-term maintenance.** New formats, integrations, and settings live on long after the effort is forgotten.
- **When the core requirement is not yet solid.** Polish on a feature that does not quite work is wasted.

## Related patterns

- [You Aren't Gonna Need It](../you-arent-gonna-need-it/): the XP principle that most directly counters gold plating at the code level.
- [Premature Optimization](../premature-optimization/): unrequested speed; gold plating is unrequested features and polish. Both spend effort on value nobody chose.
- [Big Design Up Front](../big-design-up-front/): designing for every anticipated need is gold plating at the design stage.
- [Speculative Generality](../speculative-generality/): the code smell left behind by extensibility nobody needed.
- [Definition of Done](../definition-of-done/): a shared standard that makes "finished" explicit.
- [Minimum Viable Product](../minimum-viable-product/): the deliberate opposite, building the least that tests an idea.
- [User Story](../user-story/): a requirement format whose acceptance criteria mark where to stop.
- [Second-System Effect](../second-system-effect/): Brooks's observation that a second system tends to be overloaded with every deferred idea, gold plating at the scale of a whole product.

## References and further reading

- Steve McConnell, *Rapid Development: Taming Wild Software Schedules*, Microsoft Press, 1996. Lists developer gold-plating and requirements gold-plating among the classic mistakes.
- Project Management Institute, *A Guide to the Project Management Body of Knowledge (PMBOK Guide)*, Project Management Institute. The standard reference for scope management, against which gold plating is judged.
- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999. The source of the "you aren't gonna need it" discipline.
- Martin Fowler, "Yagni", martinfowler.com, 2015. Distinguishes the costs of building, delay, and carrying unneeded features. <https://martinfowler.com/bliki/Yagni.html>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, Anniversary edition, Addison-Wesley, 1995.
- Eric Ries, *The Lean Startup*, Crown Business, 2011. Building the minimum needed to learn what customers want.
- Wikipedia, "Gold plating (project management)". <https://en.wikipedia.org/wiki/Gold_plating_(project_management)>
- Wikipedia, "Scope creep". <https://en.wikipedia.org/wiki/Scope_creep>
- Wikipedia, "Feature creep". <https://en.wikipedia.org/wiki/Feature_creep>
