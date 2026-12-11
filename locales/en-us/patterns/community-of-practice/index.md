---
title: Community of Practice
slug: community-of-practice
category: organizational
kind: pattern
summary: A voluntary, cross-team group of people who share a craft meets regularly to learn from each other and to grow shared practices that no single team owns.
aliases:
  - CoP
  - Guild
  - Chapter
tags:
  - knowledge-sharing
  - team-structure
  - learning
  - engineering-culture
related:
  - enabling-team
  - inner-source
  - golden-path
  - stream-aligned-team
  - architecture-decision-record
  - request-for-comments-process
  - retrospective
  - platform-team
---

# Community of Practice

## Summary

A community of practice is a group of people from different teams who share a craft, such as frontend engineering, testing, or database operations, and who meet regularly to get better at it together. It has no delivery backlog and no reporting line. Its output is shared knowledge: answered questions, agreed conventions, reusable examples, and people who know whom to ask.

## Also known as

CoP. Spotify's engineering model popularized "guild" for a company-wide, open-membership community and "chapter" for a smaller group of people with the same skill inside one area of the company. Some organizations say "practice," "circle," or "interest group."

## Intent

Connect people who do the same kind of work in different teams so that knowledge flows sideways across the organization, practices converge where convergence helps, and nobody has to solve a solved problem alone.

## Problem

Picture a company with twelve product teams organized around customer journeys: search, checkout, accounts, fulfillment, and so on. Each team is cross-functional and owns its services end to end, which is exactly what you want for delivery speed. Each team has one or two people who care deeply about accessibility, and nobody else does.

Over a year, the checkout team learns how to make its payment form work with screen readers, the hard way, after a customer complaint. Three months later the accounts team hits the same problem with its sign-up form and spends two sprints rediscovering the same fix. Meanwhile the search team adopts a different testing tool for accessibility, the fulfillment team writes its own lint rules, and nobody knows that four teams have each built a half-finished color-contrast checker. When the lone accessibility-minded engineer on the accounts team leaves, the knowledge leaves with them.

Nothing here is a management failure in the usual sense. The teams are aligned to value streams, as they should be, and that alignment makes the vertical lines strong and the horizontal lines weak. Knowledge about a craft lives in individual heads scattered across teams. Much of it is [tacit knowledge](https://en.wikipedia.org/wiki/Tacit_knowledge) that never makes it into a wiki: which tool actually works, which approach looked good and failed, what "good" looks like in a code review. You need a way for those scattered people to find each other and keep learning together without reorganizing the company around skills again.

## Context and forces

- **Teams are organized for flow, not for craft.** A [Stream-Aligned Team](../stream-aligned-team/) mixes skills deliberately, so specialists end up isolated from their peers.
- **Knowledge is mostly tacit.** Documentation captures conclusions, not judgment. Judgment spreads through conversation, pairing, and watching others work.
- **Autonomy and consistency pull in opposite directions.** Teams want to choose their own tools; the organization pays for every divergent choice in onboarding, security review, and maintenance.
- **Time is scarce.** Every hour in a community meeting is an hour not spent on the team's roadmap, and product managers notice.
- **Mandates kill participation.** People engage with a community because it helps them, not because a manager put it on their calendar.
- **Expertise is uneven.** Newcomers need a safe way to learn from experts; experts need a reason to keep showing up.

## Solution

Create a standing, voluntary group around a shared domain of practice that cuts across team boundaries, and give it just enough structure and support to stay alive.

Etienne Wenger describes three elements that every community of practice needs, and they are a useful checklist:

- **Domain**: the shared area of competence that defines membership, for example "building accessible web interfaces" or "running PostgreSQL in production." A sharp domain keeps the community focused; a vague one ("engineering excellence") drifts into a general-interest club.
- **Community**: the relationships that make people willing to ask naive questions and share failures. This is built through regular interaction, not through a mailing list.
- **Practice**: the shared repertoire the community develops over time: patterns, tools, checklists, stories, code examples, and a vocabulary.

The participants are:

- **Members**: practitioners from many teams. Most participate at the edges, reading and occasionally asking. Lave and Wenger called this [legitimate peripheral participation](https://en.wikipedia.org/wiki/Legitimate_peripheral_participation), and it is a feature: the periphery is how newcomers learn and how the community reaches every team.
- **Core group**: a handful of active members who run sessions, curate shared material, and notice what the community needs next.
- **Coordinator**: one or two people, often rotating, who keep the rhythm going: book the room, collect topics, nudge speakers. The role is facilitation, not authority.
- **Sponsor**: a leader who protects the time (for example, a few hours a month per active member), funds the occasional workshop, and resists the temptation to direct the agenda.
- **Shared artifacts**: a chat channel, a repository of examples or guidance, a recording archive, and sometimes a set of [Architecture Decision Records](../architecture-decision-record/) for conventions the community has agreed to recommend.

The community does not own delivery and should not become a gate. It recommends; teams decide. When a recommendation matures into something many teams depend on, it graduates: into a [Golden Path](../golden-path/) maintained by a [Platform Team](../platform-team/), into a shared library maintained through [Inner Source](../inner-source/), or into a proposal that goes through a [Request for Comments Process](../request-for-comments-process/).

## Structure

```mermaid
flowchart LR
    subgraph Teams["Stream-aligned teams"]
        A["Search team"]
        B["Checkout team"]
        C["Accounts team"]
    end
    A -- "member" --> CoP
    B -- "member" --> CoP
    C -- "member" --> CoP
    CoP["Community of practice\n(core group + coordinator)"] --> Art["Shared artifacts:\nguides, examples, recordings"]
    Art -- "adopted voluntarily" --> Teams
    Sponsor["Sponsor"] -. "protected time, budget" .-> CoP
    Art -- "mature practice graduates" --> GP["Golden path / shared library"]
```

Members keep their home in a delivery team and also belong to the community. The community's work turns into artifacts that teams pull in when they find them useful. The sponsor supplies time and modest budget without steering. When a practice becomes widely relied on, ownership moves out of the community to a team that can maintain it properly.

## Example

Communities of practice are social structures, so the code that supports them is modest. Still, a little tooling helps a coordinator answer two practical questions: is the community actually reaching every team, and which topics are people asking about? The TypeScript below models a community's members and activity, computes reach and participation health, and builds a session agenda from questions harvested from the community's chat channel.

```typescript
type ParticipationLevel = "core" | "active" | "peripheral";

interface Member {
  id: string;
  name: string;
  team: string;
}

interface ActivityEvent {
  memberId: string;
  kind: "attended" | "presented" | "asked" | "answered" | "contributed-guide";
  at: Date;
}

interface Question {
  id: string;
  askedBy: string;
  text: string;
  votes: number;
  answered: boolean;
  askedAt: Date;
}

interface CommunityHealth {
  teamsReached: number;
  teamsWithoutMembers: string[];
  levels: Record<ParticipationLevel, number>;
  busFactor: number; // core members who would have to leave before the community stalls
}

export class Community {
  private readonly members = new Map<string, Member>();
  private readonly events: ActivityEvent[] = [];
  private readonly questions: Question[] = [];

  constructor(
    public readonly domain: string,
    private readonly allTeams: readonly string[],
    private readonly now: () => Date = () => new Date(),
  ) {}

  join(member: Member): void {
    this.members.set(member.id, member);
  }

  record(event: ActivityEvent): void {
    if (!this.members.has(event.memberId)) throw new Error(`Unknown member ${event.memberId}`);
    this.events.push(event);
  }

  ask(question: Omit<Question, "votes" | "answered">): void {
    this.questions.push({ ...question, votes: 0, answered: false });
  }

  upvote(questionId: string): void {
    const q = this.questions.find((x) => x.id === questionId);
    if (q) q.votes++;
  }

  levelOf(memberId: string, windowDays = 90): ParticipationLevel {
    const since = this.now().getTime() - windowDays * 86_400_000;
    const recent = this.events.filter((e) => e.memberId === memberId && e.at.getTime() >= since);
    const leads = recent.filter((e) => e.kind === "presented" || e.kind === "contributed-guide").length;
    if (leads >= 2) return "core";
    if (recent.length >= 3) return "active";
    return "peripheral"; // still a legitimate, valuable way to belong
  }

  health(): CommunityHealth {
    const levels: Record<ParticipationLevel, number> = { core: 0, active: 0, peripheral: 0 };
    const teams = new Set<string>();
    for (const m of this.members.values()) {
      levels[this.levelOf(m.id)]++;
      teams.add(m.team);
    }
    return {
      teamsReached: teams.size,
      teamsWithoutMembers: this.allTeams.filter((t) => !teams.has(t)),
      levels,
      busFactor: levels.core,
    };
  }

  // Most-wanted open questions first; older questions break ties so nothing starves.
  nextAgenda(slots: number): Question[] {
    return this.questions
      .filter((q) => !q.answered)
      .sort((a, b) => b.votes - a.votes || a.askedAt.getTime() - b.askedAt.getTime())
      .slice(0, slots);
  }

  // Rotate facilitation among core and active members to spread the load.
  nextFacilitator(previous: readonly string[]): Member | undefined {
    const eligible = [...this.members.values()].filter((m) => this.levelOf(m.id) !== "peripheral");
    const recentlyServed = new Set(previous.slice(-eligible.length + 1));
    return eligible.find((m) => !recentlyServed.has(m.id)) ?? eligible[0];
  }
}
```

Here is a coordinator preparing the monthly accessibility session.

```typescript
const a11y = new Community("Accessible web interfaces", [
  "search", "checkout", "accounts", "fulfillment", "returns", "loyalty",
]);

a11y.join({ id: "u1", name: "Priya", team: "checkout" });
a11y.join({ id: "u2", name: "Marcus", team: "accounts" });
a11y.join({ id: "u3", name: "Lena", team: "search" });
a11y.join({ id: "u4", name: "Tomás", team: "fulfillment" });

const day = (d: number) => new Date(Date.UTC(2026, 10, d));
a11y.record({ memberId: "u1", kind: "presented", at: day(3) });
a11y.record({ memberId: "u1", kind: "contributed-guide", at: day(10) });
a11y.record({ memberId: "u2", kind: "asked", at: day(4) });
a11y.record({ memberId: "u2", kind: "attended", at: day(3) });
a11y.record({ memberId: "u2", kind: "answered", at: day(12) });

a11y.ask({ id: "q1", askedBy: "u2", text: "How do we test focus order in modal dialogs?", askedAt: day(5) });
a11y.ask({ id: "q2", askedBy: "u3", text: "Which contrast checker should we standardize on?", askedAt: day(6) });
a11y.upvote("q2");
a11y.upvote("q2");
a11y.upvote("q1");

const health = a11y.health();
console.log(`Reaching ${health.teamsReached} of 6 teams; missing: ${health.teamsWithoutMembers.join(", ")}`);
console.log(`Core members: ${health.busFactor}`); // 1 means the community depends on Priya alone

for (const q of a11y.nextAgenda(2)) console.log(`Agenda: ${q.text} (${q.votes} votes)`);
console.log(`Facilitator: ${a11y.nextFacilitator(["u1"])?.name ?? "nobody yet"}`);
```

The interesting output is not the agenda; it is the health report. Two teams have no members, which tells the coordinator where to reach out. A [bus factor](https://en.wikipedia.org/wiki/Bus_factor) of one says the community is really one enthusiastic person, which is the most common way communities of practice die. Treat these numbers as conversation starters, never as targets: rewarding people for "presentations given" will produce presentations, not learning.

## When to use

- The same skill is spread thinly across many teams, so specialists lack peers in their own team.
- You keep seeing the same problem solved several times in different teams, or several divergent tools adopted for the same job.
- Onboarding into a craft (for example, writing reliable end-to-end tests) is slow because the know-how is undocumented and scattered.
- You want consistency to emerge from practitioners' agreement rather than from a central mandate.
- A new technology is arriving (a new language, a new cloud service, a new security requirement) and early adopters across teams should pool what they learn.

## When to not use

- When the work needs dedicated capacity and accountability: if teams need sustained, hands-on help to adopt a capability, fund an [Enabling Team](../enabling-team/) instead of hoping volunteers find the time.
- When you need a decision by a date. Communities recommend; they are poor at deadlines. Use a [Request for Comments Process](../request-for-comments-process/) or an explicit owner.
- When the "domain" is really a shared component that needs maintenance. That is a product, and it needs an owning team or an [Inner Source](../inner-source/) model with named maintainers.
- When leadership wants a control mechanism. A community turned into an approval board loses voluntary participation and becomes a bottleneck.
- When there are only two or three practitioners in the whole organization; a shared chat channel or regular pairing is enough.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Spreads tacit knowledge across team boundaries | Costs time that competes with roadmap work |
| Reduces duplicated effort and divergent tooling | Depends on a few enthusiasts; fades when they leave or burn out |
| Gives isolated specialists peers, mentors, and a career signal | Outcomes are diffuse and hard to measure, so it is an easy budget cut |
| Lets consistency emerge by agreement instead of mandate | Can drift into a talking shop with no effect on actual practice |
| Creates a safe on-ramp for newcomers through peripheral participation | Risks becoming an echo chamber or an informal, unaccountable authority |

The central tension is between voluntary energy and organizational support. A community lives on intrinsic motivation, and heavy management involvement (attendance tracking, mandated output, agendas set from above) drains that motivation quickly. Yet a community with no support at all is fragile, because it runs on unpaid evenings and the goodwill of a coordinator who eventually moves on. The workable middle is protected time, a modest budget, recognition in performance conversations, and a sponsor who asks "what do you need?" rather than "what did you deliver?"

## Implementation notes

- **Start with a sharp domain and a real pain.** "Our flaky tests" attracts people; "quality" does not.
- **Keep a steady rhythm.** A predictable cadence (for example, a session every other week plus an always-on chat channel) matters more than any single great session.
- **Make the periphery welcome.** Record sessions, write short summaries, and answer questions in public so that people who never attend still benefit.
- **Rotate the coordinator.** Rotation spreads the load and prevents the community from becoming one person's project.
- **Produce small artifacts.** A worked example in a repository beats a long slide deck. Wenger and his coauthors stress that the shared repertoire is what makes a community a community of practice rather than a social club.
- **Graduate what matures.** When a recommended practice becomes something teams rely on, hand it to an owner: a platform team, an inner-source maintainer group, or an ADR (Architecture Decision Record).
- **Retire communities that have done their job.** A community around a migration should end when the migration does. Celebrating the end is healthier than letting it fade.
- **Distinguish it from a team retrospective.** A [Retrospective](../retrospective/) improves one team's way of working; a community of practice improves a craft across many teams.

## Known uses

- Xerox's field-service technicians shared repair knowledge informally; Xerox later formalized this as the Eureka knowledge base, an example often cited in the community-of-practice literature.
- Spotify's "Scaling Agile" white paper described guilds and chapters as the horizontal structures that connect specialists across autonomous squads.
- *Team Topologies* recommends communities of practice as a complement to its four team types, with the caveat that they are voluntary and do not replace enabling teams.
- Many large engineering organizations run guilds for frontend, security, testing, and site reliability, typically backed by chat channels, recorded talks, and shared repositories.

## Related patterns

- [Enabling Team](../enabling-team/): a funded team with a mission to help others adopt a capability; a community is the voluntary, part-time counterpart.
- [Inner Source](../inner-source/): shared code maintained across teams; communities often seed inner-source projects.
- [Golden Path](../golden-path/): where a community's recommendations end up when a platform team productizes them.
- [Platform Team](../platform-team/): a frequent owner for practices that graduate from a community.
- [Stream-Aligned Team](../stream-aligned-team/): the team type whose specialists most need a community.
- [Architecture Decision Record](../architecture-decision-record/): a durable way to record the conventions a community recommends.
- [Request for Comments Process](../request-for-comments-process/): for decisions that need a deadline and an explicit owner.
- [Retrospective](../retrospective/): learning within one team, where a community learns across teams.

## References and further reading

- Jean Lave and Etienne Wenger, *Situated Learning: Legitimate Peripheral Participation*, Cambridge University Press, 1991. The book that introduced the term.
- Etienne Wenger, *Communities of Practice: Learning, Meaning, and Identity*, Cambridge University Press, 1998. The foundational theory of domain, community, and practice.
- Etienne Wenger, Richard McDermott, and William M. Snyder, *Cultivating Communities of Practice: A Guide to Managing Knowledge*, Harvard Business School Press, 2002. The practical guide for organizations.
- Etienne Wenger-Trayner and Beverly Wenger-Trayner, "Introduction to communities of practice". <https://www.wenger-trayner.com/introduction-to-communities-of-practice/>
- Matthew Skelton and Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- Henrik Kniberg and Anders Ivarsson, "Scaling Agile @ Spotify with Tribes, Squads, Chapters & Guilds", white paper, 2012.
- Emily Webber, *Building Successful Communities of Practice*, 2016.
- Wikipedia, "Community of practice". <https://en.wikipedia.org/wiki/Community_of_practice>
