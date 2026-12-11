---
title: Pair Programming
slug: pair-programming
category: organizational
kind: pattern
summary: Two developers work on the same code at the same time, one typing and one guiding, switching roles often, so that design, review, and knowledge sharing happen continuously instead of afterward.
aliases:
  - Pairing
tags:
  - extreme-programming
  - collaboration
  - knowledge-sharing
  - code-quality
related:
  - mob-programming
  - code-review
  - test-driven-development
  - collective-code-ownership
  - hero-developer
  - sustainable-pace
  - continuous-integration
  - trunk-based-development
---

# Pair Programming

## Summary

In pair programming, two developers work together on one task at one workstation (or one shared editor). The driver types and thinks about the line at hand; the navigator watches, thinks ahead, and catches mistakes. They switch roles often. Pairing costs more person-hours per task than working alone, and in return you get continuous review, faster spread of knowledge, and fewer defects reaching later stages.

## Also known as

Pairing. Common styles have their own names: ping-pong pairing (alternating with tests), strong-style pairing (the idea must pass through the other person's hands), and driver-navigator pairing (the classic form).

## Intent

Improve the quality of code and design, and spread knowledge across the team, by having two people solve each problem together in real time, so that review, design discussion, and teaching happen while the code is written.

## Problem

A logistics company has a route-optimization service. Most of it was written by one senior developer, Grace. When anything in it changes, Grace reviews the pull request, often days later because she is the reviewer for everything in that area. Reviews arrive as long comment threads about approaches that are expensive to change once the code is written. New team members take months to make confident changes. When Grace takes a three-week vacation, a production issue in route scheduling stays open for four days because nobody else understands the time-window logic.

Asynchronous code review catches some problems, but it catches them late, and it moves knowledge slowly: reading a diff teaches you what changed, not why the author rejected the three alternatives. The team has a [bus factor](https://en.wikipedia.org/wiki/Bus_factor) of one for its most important service, and Grace is the bottleneck for both reviews and help.

## Context and forces

- **Review is most valuable early.** A design problem caught while typing costs seconds; the same problem caught in a pull request costs a rewrite.
- **Knowledge spreads through doing, not reading.** People learn a codebase by changing it with someone who understands it.
- **Two people cost more than one.** Pairing roughly doubles person-hours at the keyboard, and managers see that cost first.
- **Focus is fragile.** A solo developer drifts into email and chat; a pair keeps each other on task, but pairing all day is tiring.
- **People differ.** Some developers find constant collaboration draining, and mismatched pairs can be frustrating.
- **Some tasks are trivial.** Renaming a config key does not benefit from two minds.

## Solution

Two people sit at one machine (or share an editor remotely) and work on one task. Assign roles and rotate them:

- **Driver**: holds the keyboard, writes the code, talks through what they are doing, and focuses on the immediate step.
- **Navigator**: reviews each line as it appears, keeps the bigger picture in mind (the next test, the design, the edge cases), and suggests direction. The navigator does not dictate keystrokes unless using strong style deliberately.

Switch roles at least every 15 to 30 minutes, or at natural points such as a passing test. Rotate pairs across the team every day or two so knowledge spreads beyond one pair. Take breaks. Several styles work well:

- **Ping-pong pairing**: combined with [Test-Driven Development](../test-driven-development/). One person writes a failing test, the other makes it pass and writes the next failing test, and so on.
- **Strong-style pairing**: described by Llewellyn Falco. Ideas must go through the other person's hands, so the person with the idea navigates and the other drives. It is especially good for teaching, because the expert explains instead of typing.
- **Tour guide**: an unstructured mode where one person shows the other around; useful briefly for onboarding, but it slides into one person watching.

Pair programming is one of the core practices of [Extreme Programming](https://en.wikipedia.org/wiki/Extreme_programming) (XP), where Kent Beck described it as a way to have all production code reviewed as it is written. It differs from [Code Review](../code-review/) in timing (during, not after) and from [Mob Programming](../mob-programming/) in size (two people, not the whole team).

## Structure

```mermaid
stateDiagram-v2
    [*] --> AliceDrives
    AliceDrives --> BobDrives: switch (timer or green test)
    BobDrives --> AliceDrives: switch
    AliceDrives --> Break: after about an hour
    BobDrives --> Break: after about an hour
    Break --> RotatePairs: end of day or story
    Break --> AliceDrives: continue
    RotatePairs --> [*]
```

Within a session, roles alternate on a short cycle: a timer, or a natural handoff such as a test going green. Breaks interrupt the session regularly, because pairing is intense. At a longer cadence, pairs rotate so that one person carries the context of a story forward while a new partner brings fresh eyes and learns the area.

## Example

Two pieces of everyday tooling make pairing smoother: a rotation planner that spreads pairing across the team while preserving story context, and commit metadata that credits both authors. The TypeScript below plans tomorrow's pairs. It keeps one person on each in-progress story (the "anchor") so context is not lost, pairs them with whoever they have paired with least recently, and prefers to pair a newcomer to an area with someone experienced in it.

```typescript
interface Developer {
  name: string;
  available: boolean;
  knownAreas: ReadonlySet<string>;
}

interface Story {
  id: string;
  area: string;
  currentPair: readonly [string, string] | null;
}

interface Pairing {
  storyId: string;
  anchor: string;
  partner: string;
}

type History = Map<string, number>; // "a|b" -> days since last paired

const key = (a: string, b: string) => [a, b].sort().join("|");

export function planPairs(
  developers: readonly Developer[],
  stories: readonly Story[],
  history: History,
): { pairings: Pairing[]; unpaired: string[] } {
  const free = new Set(developers.filter((d) => d.available).map((d) => d.name));
  const byName = new Map(developers.map((d) => [d.name, d]));
  const pairings: Pairing[] = [];

  for (const story of stories) {
    // Keep one person from the current pair as anchor, if available.
    const anchor = story.currentPair?.find((n) => free.has(n));
    if (!anchor) continue;
    free.delete(anchor);

    const candidates = [...free].filter((n) => !story.currentPair?.includes(n));
    if (candidates.length === 0) {
      free.add(anchor);
      continue;
    }

    const score = (name: string): number => {
      const daysApart = history.get(key(anchor, name)) ?? 30; // never paired counts as long ago
      const learnsArea = byName.get(name)?.knownAreas.has(story.area) ? 0 : 5;
      return daysApart + learnsArea;
    };
    const partner = candidates.reduce((best, n) => (score(n) > score(best) ? n : best));
    free.delete(partner);
    pairings.push({ storyId: story.id, anchor, partner });
  }
  return { pairings, unpaired: [...free] };
}

export function coAuthorTrailers(pair: Pairing, emails: ReadonlyMap<string, string>): string {
  // Git hosts such as GitHub and GitLab credit every "Co-authored-by" trailer.
  return [pair.anchor, pair.partner]
    .map((n) => `Co-authored-by: ${n} <${emails.get(n) ?? `${n.toLowerCase()}@example.com`}>`)
    .join("\n");
}
```

Planning the route-optimization team's next day:

```typescript
const team: Developer[] = [
  { name: "Grace", available: true, knownAreas: new Set(["routing", "time-windows", "billing"]) },
  { name: "Omar", available: true, knownAreas: new Set(["billing"]) },
  { name: "Lena", available: true, knownAreas: new Set(["routing"]) },
  { name: "Tariq", available: true, knownAreas: new Set<string>() }, // joined last week
  { name: "Mei", available: false, knownAreas: new Set(["routing", "billing"]) },
];

const inProgress: Story[] = [
  { id: "RT-212", area: "time-windows", currentPair: ["Grace", "Lena"] },
  { id: "BL-88", area: "billing", currentPair: ["Omar", "Mei"] },
];

const history: History = new Map([
  [key("Grace", "Tariq"), 30],
  [key("Grace", "Omar"), 2],
  [key("Omar", "Tariq"), 1],
  [key("Omar", "Lena"), 9],
]);

const plan = planPairs(team, inProgress, history);
console.log(plan);
// { pairings: [ { storyId: "RT-212", anchor: "Grace", partner: "Tariq" },
//               { storyId: "BL-88", anchor: "Omar", partner: "Lena" } ],
//   unpaired: [] }
```

Grace stays on the time-window story she knows best, and Tariq, who has never paired with her and does not know the area, joins her. That is the knowledge transfer the team needs most. Omar keeps the billing story while Mei is away and picks up Lena, whom he has not paired with in over a week. If you combine this with strong-style pairing, Tariq drives while Grace navigates, so the time-window logic flows through Tariq's hands and into his head.

## When to use

- The code is complex, risky, or poorly understood, such as concurrency, money handling, security, or a legacy module with few tests.
- Knowledge is concentrated in one or two people and you want to raise the bus factor.
- Onboarding new team members, especially in strong style with an experienced navigator.
- Design decisions are being made as you code, and getting them wrong would be expensive to undo.
- Asynchronous review is a bottleneck, and you want to replace some of it with review as you write.
- Debugging a hard production problem, where a second person's questions often break a fixation (the same effect as [rubber duck debugging](https://en.wikipedia.org/wiki/Rubber_duck_debugging), with a duck that answers).

## When to not use

- The task is routine and well understood: dependency bumps, copy changes, mechanical renames.
- The work is open-ended research or reading where two people cannot usefully share one screen; pair on the result instead.
- People are paired against their will as a management mandate. Forced, unrotated, all-day pairing builds resentment and burnout. Respect [Sustainable Pace](../sustainable-pace/).
- Time zones or tooling make real-time collaboration painful and there is no good shared editor or screen sharing setup.
- The whole team needs to align on a design or learn a technique at once. [Mob Programming](../mob-programming/) spreads it faster than a series of pairs.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Continuous review catches defects and design flaws early | More person-hours per task than working alone |
| Knowledge spreads quickly; fewer single points of failure | Tiring; full-day pairing is not sustainable for most people |
| Pairs stay focused and make fewer shortcuts | Personality and skill mismatches cause friction |
| Fast onboarding of new team members | Hard to measure individual contribution, which some reward systems require |
| Can replace much of the asynchronous review queue | Remote pairing needs good tooling and overlapping hours |

The central tension is between cost per task and cost of the whole system. Pairing visibly spends two people on one task. The return is less visible: defects that never reach review or production, designs that do not need rework, and a team that no longer stalls when one person is away. Research reflects this mixed picture. Cockburn and Williams reported a modest increase in person-hours with fewer defects, and the 2009 meta-analysis by Hannay and colleagues found small to medium effects whose direction depended on task complexity and programmer expertise. Pair where complexity or knowledge concentration is high, work solo where the task is routine, and judge pairing by lead time and escaped defects rather than by hours spent.

## Implementation notes

- **Switch roles often.** If one person types for an hour, the other has become an audience. Use a timer or ping-pong with tests.
- **Rotate pairs.** Daily or every few days. Keep an anchor on each story so context carries over, and rotate the other seat.
- **Take breaks.** A short break every hour or so is normal. Plan some solo time each day for email, reading, and thinking.
- **Talk constantly.** The driver narrates; the navigator asks questions. Silence usually means one person has disengaged.
- **Mind power dynamics.** A senior developer who grabs the keyboard teaches less than one who navigates. Strong style helps.
- **Set up for remote work.** Use a shared editor or a screen share with a quick handoff mechanism; mob tools such as mob.sh work for pairs too. Keep cameras on if the pair finds it helps.
- **Credit both authors.** Add co-author trailers to commits so history and metrics reflect the pair.
- **Adjust review policy.** A paired change has already been reviewed by a second person. Many teams relax or skip formal [Code Review](../code-review/) for paired work, which makes [Trunk-Based Development](../trunk-based-development/) practical.

## Known uses

- Extreme Programming made pairing a core practice in the late 1990s, starting with the Chrysler Comprehensive Compensation (C3) project.
- Pivotal Labs (later VMware Tanzu Labs) was well known for pairing on nearly all production code with its clients.
- Thoughtworks consultants write and speak about pairing extensively; Birgitta Böckeler and Nina Siessegger's article on martinfowler.com is a widely cited practical guide.
- Laurie Williams's experiments at the University of Utah in the late 1990s were among the first empirical studies of pairing.

## Related patterns

- [Mob Programming](../mob-programming/): the same idea extended to the whole team at one keyboard.
- [Code Review](../code-review/): asynchronous review after the fact; pairing reviews during writing.
- [Test-Driven Development](../test-driven-development/): pairs naturally with pairing in the ping-pong style.
- [Collective Code Ownership](../collective-code-ownership/): pairing and rotation are how a team gets the shared knowledge that collective ownership requires.
- [Hero Developer](../hero-developer/): the anti-pattern pairing helps dissolve by spreading knowledge.
- [Sustainable Pace](../sustainable-pace/): pairing is intense; keep it within sustainable working hours.
- [Continuous Integration](../continuous-integration/): paired work, already reviewed, can be integrated frequently.
- [Trunk-Based Development](../trunk-based-development/): pairing reduces the need for long-lived review branches.

## References and further reading

- Kent Beck with Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2nd edition, Addison-Wesley, 2004.
- Laurie Williams and Robert Kessler, *Pair Programming Illuminated*, Addison-Wesley, 2002.
- Laurie Williams, Robert R. Kessler, Ward Cunningham, and Ron Jeffries, "Strengthening the Case for Pair Programming", *IEEE Software*, vol. 17, no. 4, 2000.
- Alistair Cockburn and Laurie Williams, "The Costs and Benefits of Pair Programming", in *Extreme Programming Examined*, Addison-Wesley, 2001.
- Jo E. Hannay, Tore Dybå, Erik Arisholm, and Dag I. K. Sjøberg, "The effectiveness of pair programming: A meta-analysis", *Information and Software Technology*, vol. 51, no. 7, 2009.
- Birgitta Böckeler and Nina Siessegger, "On Pair Programming", martinfowler.com, 2020. <https://martinfowler.com/articles/on-pair-programming.html>
- Wikipedia, "Pair programming". <https://en.wikipedia.org/wiki/Pair_programming>
