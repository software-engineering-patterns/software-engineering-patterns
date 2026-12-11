---
title: Mushroom Management
slug: mushroom-management
category: anti-patterns
kind: anti-pattern
summary: Developers are kept away from users, business context, and decisions, and fed second-hand requirements, so they build exactly what was relayed and not what was needed.
aliases:
  - Kept in the dark
  - Mushroom theory of management
tags:
  - management
  - communication
  - requirements
  - team-organization
related:
  - cross-functional-team
  - stream-aligned-team
  - dogfooding
  - user-story
  - given-when-then
  - retrospective
  - conways-law
  - analysis-paralysis
---

# Mushroom Management

## Summary

[Mushroom management](https://en.wikipedia.org/wiki/Mushroom_management) is the practice of keeping people in the dark and feeding them, to use the polite version of the saying, fertilizer. In software it usually takes a specific form: developers are deliberately kept away from the people who will use the system. Requirements reach them second-hand, through analysts, managers, account teams, or architects, and questions travel back up the same chain, slowly, if at all. Developers also learn little about why the work matters, what changed in the business, or how their software is doing in production.

The result is software that faithfully implements the relayed description and misses the actual need. Brown, Malveau, McCormick, and Mowbray include it in *AntiPatterns* (1998), describing an explicit policy in some organizations of isolating developers from end users, on the theory that it keeps developers focused and protects users from their questions.

## Also known as

"Kept in the dark", or the mushroom theory of management. It overlaps with [need to know](https://en.wikipedia.org/wiki/Need_to_know) applied far beyond security, and with an [information silo](https://en.wikipedia.org/wiki/Information_silo) where the silo is the development team itself.

Distinguish it from neighbors. [Conway's Law](../conways-law/) explains why an isolated team builds a system whose boundaries mirror the isolation; mushroom management is the management choice that creates the isolation. [Analysis Paralysis](../analysis-paralysis/) is too much analysis before building; mushroom management is analysis done by someone else and handed over without its context. And the [Design by Committee](../design-by-committee/) problem is too many voices in the design; here the people who build the system have too little voice.

## Symptoms

- **Developers have never met a user.** Ask the team when they last watched someone use the product, and the answer is "never" or "at the launch demo".
- **Requirements arrive as finished specifications.** Tickets describe the solution in detail ("add a CSV export with these columns") without saying what problem it solves.
- **Questions go up a chain and come back changed.** A developer asks an analyst, who asks a product manager, who asks the customer's account lead. The answer arrives a week later and answers a slightly different question.
- **"Why are we building this?" gets no answer,** or the answer is "the client asked for it".
- **Surprises at acceptance.** Features pass internal review and then get rejected or ignored by users, because the spec missed something any user would have mentioned in five minutes.
- **Production data is off-limits.** The team cannot see usage analytics, support tickets, or error reports, so it learns about problems from escalations.
- **Strategy is announced, not shared.** Reorganizations, priority changes, and canceled projects arrive without explanation.
- **Low engagement.** Developers stop proposing improvements because they cannot tell which ones would matter.

## Causes

- **Protecting the customer relationship.** Account managers or consultants fear that developers will promise things, say the wrong thing, or reveal problems. Keeping them apart feels safer.
- **Protecting developer time.** Managers believe that talking to users is a distraction from coding. The belief usually backfires, because the cost of building the wrong thing dwarfs the time saved.
- **Role-based division of labor.** An organization structured so that analysts analyze, architects design, and developers implement will hand off documents between these roles by default.
- **Control and power.** Information is leverage. Managers who are the only channel to the customer or the strategy become indispensable.
- **Outsourcing and contracts.** When the development team works for a supplier, contractual layers between supplier and client often block direct contact.
- **Distrust.** In organizations with what Ron Westrum calls pathological or bureaucratic cultures, information flows poorly by design; people hoard it or follow channels rather than share it with whoever needs it.

## Consequences

- **The wrong thing gets built correctly.** Every handoff loses context, so the delivered feature satisfies the ticket and not the user.
- **Long feedback loops.** Errors in understanding surface only at acceptance or in production, which is the most expensive time to discover them.
- **Developers cannot make good trade-offs.** Every design decision involves trade-offs (performance versus flexibility, simplicity versus coverage) that depend on how the system will be used. Without that knowledge, developers guess.
- **Usability suffers.** Small things that users would have caught immediately (field order, keyboard shortcuts, the unit a number is shown in) go unnoticed.
- **Morale and retention fall.** People who do not understand the purpose of their work disengage. Amy Edmondson's research on [psychological safety](https://en.wikipedia.org/wiki/Psychological_safety) shows that teams learn best when people feel free to ask questions and raise problems, which mushroom management discourages.
- **Intermediaries become bottlenecks.** All communication runs through a few people, who become overloaded and indispensable.

## Example

A distribution company built a handheld picking app for its warehouse. The requirement came from a regional operations manager, through a business analyst, to the development team. The ticket read: "Show the pick list for an order, sorted by SKU (stock keeping unit), with a checkbox per line. Pickers tick each item when picked. Submit when complete."

```typescript
export interface PickLine {
  sku: string;
  description: string;
  quantity: number;
  binLocation: string; // e.g. "A-03-2": aisle A, bay 3, shelf 2
}

export interface PickListItem extends PickLine {
  picked: boolean;
}

// Implemented exactly as specified.
export function buildPickList(lines: PickLine[]): PickListItem[] {
  return [...lines]
    .sort((a, b) => a.sku.localeCompare(b.sku))
    .map((line) => ({ ...line, picked: false }));
}

export function submit(items: PickListItem[]): { ok: boolean; missing: string[] } {
  const missing = items.filter((i) => !i.picked).map((i) => i.sku);
  return { ok: missing.length === 0, missing };
}
```

The app passed review and matched the ticket. In the warehouse, it failed. Sorting by SKU sent pickers back and forth across the building, because SKU order has nothing to do with shelf order. Pickers wear gloves and cannot reliably tap small checkboxes, so they ticked everything at the end, which made `picked` meaningless. And when a bin was empty, the only way to submit was to tick an item that was never picked, so inventory drifted.

Any picker would have told the developers all three things in a ten-minute walk through the aisles. None of the people in the chain between them thought to mention it, because none of them pick orders.

## Refactored solution

Brown et al. recommend involving users directly in development, with prototypes and frequent reviews so misunderstandings surface early. Today the usual tools are:

- **Put developers in contact with users.** Site visits, shadowing, joining support calls, and usability sessions. This does not mean developers take over product management, only that they hear the problem first-hand.
- **Organize around the value stream.** A [Cross-Functional Team](../cross-functional-team/) or [Stream-Aligned Team](../stream-aligned-team/) has the product, design, and engineering skills it needs and a direct line to its users, so information does not cross handoffs.
- **Write requirements as problems.** A [User Story](../user-story/) says who needs what and why, which invites conversation instead of replacing it.
- **Turn conversations into executable examples.** Concrete scenarios in [Given-When-Then](../given-when-then/) form, written with users, become acceptance tests.
- **Use your own product.** Where possible, [Dogfooding](../dogfooding/) makes the team its own first users.
- **Share context and data.** Give the team access to usage analytics, support tickets, and the reasons behind priorities, and talk about them in a regular [Retrospective](../retrospective/).

After two developers spent a morning with the pickers, the requirements changed shape. The new code reflects what they saw.

```typescript
export interface PickLine {
  sku: string;
  description: string;
  quantity: number;
  binLocation: string;
}

export type LineStatus =
  | { kind: "pending" }
  | { kind: "picked"; scannedAt: Date }
  | { kind: "short"; pickedQuantity: number; reason: "empty_bin" | "damaged" };

export interface PickTask extends PickLine {
  status: LineStatus;
}

// Bin "A-03-2" -> aisle "A", bay 3, shelf 2.
function parseBin(bin: string): { aisle: string; bay: number; shelf: number } {
  const [aisle = "", bay = "0", shelf = "0"] = bin.split("-");
  return { aisle, bay: Number(bay), shelf: Number(shelf) };
}

// Serpentine route: up the first aisle, back down the next, and so on.
export function buildPickRoute(lines: PickLine[]): PickTask[] {
  const aisleIndex = (a: string) => a.charCodeAt(0) - "A".charCodeAt(0);
  return [...lines]
    .sort((x, y) => {
      const a = parseBin(x.binLocation);
      const b = parseBin(y.binLocation);
      if (a.aisle !== b.aisle) return aisleIndex(a.aisle) - aisleIndex(b.aisle);
      const forward = aisleIndex(a.aisle) % 2 === 0;
      return (forward ? a.bay - b.bay : b.bay - a.bay) || a.shelf - b.shelf;
    })
    .map((line) => ({ ...line, status: { kind: "pending" } }));
}

// Pickers scan the item barcode instead of tapping a checkbox.
export function scan(tasks: PickTask[], scannedSku: string, at = new Date()): PickTask[] {
  const index = tasks.findIndex((t) => t.sku === scannedSku && t.status.kind === "pending");
  if (index === -1) throw new Error(`Unexpected item ${scannedSku}`);
  return tasks.map((t, i) => (i === index ? { ...t, status: { kind: "picked", scannedAt: at } } : t));
}

// An empty bin is a normal event, reported honestly, not a forced tick.
export function reportShort(tasks: PickTask[], sku: string, pickedQuantity: number, reason: "empty_bin" | "damaged"): PickTask[] {
  return tasks.map((t) => (t.sku === sku && t.status.kind === "pending" ? { ...t, status: { kind: "short", pickedQuantity, reason } } : t));
}

export function canSubmit(tasks: PickTask[]): boolean {
  return tasks.every((t) => t.status.kind !== "pending");
}

// Acceptance example agreed with the pickers:
// Given an order with items in A-05, B-02 and A-01
// When the route is built
// Then the picker visits A-01, A-05, then B-02
const route = buildPickRoute([
  { sku: "SKU-778", description: "Packing tape", quantity: 2, binLocation: "A-05-1" },
  { sku: "SKU-104", description: "Box, medium", quantity: 10, binLocation: "B-02-3" },
  { sku: "SKU-990", description: "Labels", quantity: 1, binLocation: "A-01-2" },
]);
console.assert(route.map((t) => t.binLocation).join(",") === "A-01-2,A-05-1,B-02-3");
```

The code is not much more complex than before. What changed is the information that shaped it: route order instead of SKU order, scanning instead of tapping, and an explicit "short pick" instead of a lie. None of that required clever engineering. It required developers who were allowed to see the work.

The organizational change matters more than the code. A practical sequence:

1. **Start small.** Invite one developer to one user session per sprint. The return is usually obvious within weeks.
2. **Rewrite a few tickets as problems,** with the user and the reason, and ask the team to propose solutions.
3. **Open the data.** Give the team read access to product analytics and support tickets.
4. **Shorten the chain.** Make the product owner part of the team rather than a relay between the team and another relay.
5. **Explain decisions.** When priorities change, say why. Westrum's research, later used by Forsgren, Humble, and Kim in *Accelerate*, associates high-trust, information-sharing cultures with better delivery performance.

## When to use

Some separation between developers and users, or between developers and certain information, is deliberate and reasonable:

- **Confidential information.** Unannounced acquisitions, layoffs under legal restriction, and security incidents under investigation may genuinely require need-to-know handling.
- **Regulated user data.** Developers may not be allowed to see patient or payment data, though they can still meet users and see anonymized usage.
- **Protecting users' time.** Users have jobs. A product manager who batches questions and schedules sessions is helping, not hiding, as long as developers attend.
- **Short, focused stretches.** Shielding a team from interruptions for a few days to finish an incident fix is focus, not mushroom management, provided the team is briefed afterward.

## When to not use

- **Product development of any kind.** Building software for users you never meet is the core of the anti-pattern.
- **When acceptance keeps failing.** Repeated rejections of features that matched the spec mean the spec is losing information on the way.
- **When developers cannot explain why a feature matters.** They will make poor trade-offs inside it.
- **When intermediaries are overloaded.** If every question waits for the same person, the chain is the bottleneck.
- **As a substitute for trust.** If developers are kept away from users because they might say the wrong thing, fix that with coaching and clear norms, not with isolation.

## Related patterns

- [Cross-Functional Team](../cross-functional-team/): puts the skills and the user contact in one team.
- [Stream-Aligned Team](../stream-aligned-team/): a team aligned to a flow of work for a user segment, with direct feedback from it.
- [User Story](../user-story/): a requirement format that carries the who and the why, and invites conversation.
- [Given-When-Then](../given-when-then/): concrete examples written with users that become tests.
- [Dogfooding](../dogfooding/): being your own user is the most direct cure.
- [Retrospective](../retrospective/): a regular forum for surfacing what the team does not know.
- [Conway's Law](../conways-law/): an isolated team produces a system shaped by its isolation.
- [Analysis Paralysis](../analysis-paralysis/): often found in the same organizations, where analysis is separate from building.

## References and further reading

- William J. Brown, Raphael C. Malveau, Hays W. "Skip" McCormick III, and Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. The original Mushroom Management entry.
- Ron Westrum, "A typology of organisational cultures", *Quality and Safety in Health Care* 13 (suppl 2), 2004. Pathological, bureaucratic, and generative cultures, defined by how information flows.
- Nicole Forsgren, Jez Humble, and Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution Press, 2018. Links Westrum's generative culture to software delivery performance.
- Amy C. Edmondson, *The Fearless Organization: Creating Psychological Safety in the Workplace for Learning, Innovation, and Growth*, Wiley, 2018.
- Matthew Skelton and Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution Press, 2019. <https://teamtopologies.com/book>
- Kent Beck with Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2nd edition, Addison-Wesley, 2004. Real customer involvement as a core practice.
- Marty Cagan, *Inspired: How to Create Tech Products Customers Love*, 2nd edition, Wiley, 2017. Argues that engineers should be directly involved in product discovery.
- Tom DeMarco and Timothy Lister, *Peopleware: Productive Projects and Teams*, 3rd edition, Addison-Wesley, 2013.
- Wikipedia, "Mushroom management". <https://en.wikipedia.org/wiki/Mushroom_management>
