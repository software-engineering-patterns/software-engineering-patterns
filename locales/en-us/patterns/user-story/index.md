---
title: User Story
slug: user-story
category: organizational
kind: pattern
summary: Describe a small slice of functionality from the point of view of the person who wants it, as a placeholder for a conversation and a set of testable acceptance criteria.
aliases:
  - Story
  - Agile user story
tags:
  - agile
  - requirements
  - planning
  - extreme-programming
related:
  - definition-of-done
  - behavior-driven-development
  - given-when-then
  - walking-skeleton
  - minimum-viable-product
  - spike
  - cross-functional-team
  - big-design-up-front
---

# User Story

## Summary

A user story is a short description of something a user wants, written in their language, small enough to finish in a few days. It is deliberately incomplete: the card is a reminder to have a conversation, and the details that conversation produces are captured as acceptance criteria that tell everyone when the story is done. Stories replace the big requirements document with a stream of small, valuable, testable slices.

## Also known as

Story; agile user story. Teams often say "ticket" or "card", although a ticket in an issue tracker is only the container, not the story.

## Intent

Keep requirements focused on the value a real person receives, split work into slices that each deliver something usable, and move the detail of a requirement from a document into a conversation between the people who need it and the people who build it.

## Problem

A grocery chain wants customers to order online and pick up in the store. The product manager writes a 40-page specification: pickup slots, substitutions, notifications, payment holds, staff picking screens, parking-bay check-in. Engineering estimates it as one five-month project. Three months in, the team has a beautiful slot-booking engine and nothing a customer can use. The specification said "the system shall allow the customer to select a pickup window", but nobody asked how many windows a store can staff, so the engine supports 15-minute windows that stores cannot fulfill. The document was precise about the wrong things and silent about the right ones.

The deeper problems are structural. A specification written up front freezes guesses before anyone has learned anything. It is organized by system component, so no slice of it is worth shipping alone. And it encourages the builders to implement the words instead of understanding the need, because the person who knew the need handed over a document and walked away.

## Context and forces

- **Value arrives only when something ships.** A half-built component gives users nothing; a thin end-to-end slice gives them something today and gives you feedback.
- **Written words are a lossy channel.** The richest understanding of a requirement lives in the heads of users and domain experts, and it transfers best through conversation and examples.
- **Plans need units.** Teams still have to estimate, prioritize, and track progress, so they need units of work small and similar enough to compare.
- **"Done" must be checkable.** Without agreed criteria, "done" means "the developer stopped typing".
- **Some detail must persist.** Regulated rules, edge cases, and decisions made in conversation need to be written down somewhere, or the conversation is lost.
- **Small slices cost coordination.** Splitting work finely creates more items to manage, and some slices feel artificial to engineers who think in components.

## Solution

Express each requirement as a user story with three parts, which Ron Jeffries named the "three Cs":

- **Card**: a short statement, often in the template "As a *role*, I want *capability*, so that *benefit*." The template is a prompt, not a law; its job is to name who benefits and why.
- **Conversation**: the discussion among the product owner, developers, testers, and ideally real users, where the details are worked out just before the story is built.
- **Confirmation**: acceptance criteria, ideally concrete examples, that decide whether the story is done. Written as examples, they turn naturally into automated [acceptance tests](https://en.wikipedia.org/wiki/Acceptance_testing).

Good stories meet Bill Wake's INVEST checklist: **I**ndependent (can be built in any order), **N**egotiable (the details are open until the conversation), **V**aluable (someone outside the team cares), **E**stimable (the team understands it well enough to size it), **S**mall (fits comfortably in an iteration, usually a few days of work), and **T**estable (you can write the confirmation).

The participants are:

- **Customer or product owner**: owns the backlog and decides what is valuable and in which order.
- **Delivery team**: developers, testers, and designers who ask questions, split stories, estimate, and build. A [Cross-Functional Team](../cross-functional-team/) can take a story end to end without handing it off.
- **The backlog**: an ordered list of stories, most detailed at the top and coarse further down (large, unsplit stories are usually called epics).
- **Acceptance criteria**: the agreed examples that confirm the story, checked against the team's [Definition of Done](../definition-of-done/) for quality standards that apply to every story.

The core move is splitting. When a story is too large, split it along the user's path rather than along the architecture: "pick up an order at the store" becomes "book a pickup slot from a fixed daily list", then "get a text when the order is ready", then "check in from the parking lot". Each slice cuts through the user interface, logic, and data, so each one can ship.

## Structure

```mermaid
flowchart LR
    Need[User need] --> Card["Card: As a role, I want X, so that Y"]
    Card --> Backlog[(Ordered backlog)]
    Backlog -->|top of backlog| Conv[Conversation: product, dev, test]
    Conv --> Split{Too big?}
    Split -->|yes| Card
    Split -->|no| Crit[Confirmation: acceptance criteria as examples]
    Crit --> Build[Build and automate checks]
    Build --> Done{Criteria pass and Definition of Done met?}
    Done -->|yes| Ship[Ship and gather feedback]
    Ship --> Need
```

A need becomes a card and enters the backlog. As it rises to the top, the team has the conversation, splits it if it is too large, and agrees on concrete examples. The examples become automated tests, the story is built until they pass and the Definition of Done is met, and shipping it produces feedback that creates new needs. The loop is short by design: days, not months.

## Example

Stories live in people's heads and on cards, but their confirmation can live in code. This example shows two things a team might actually write in TypeScript: a small typed model with a lint that flags common INVEST problems during backlog refinement, and the acceptance criteria of one story written as executable tests.

```typescript
export interface AcceptanceCriterion {
  given: string;
  when: string;
  then: string;
}

export interface UserStory {
  id: string;
  role: string;
  capability: string;
  benefit: string;
  estimatePoints?: number;
  dependsOn: string[];
  criteria: AcceptanceCriterion[];
}

export interface StoryWarning {
  storyId: string;
  letter: "I" | "N" | "V" | "E" | "S" | "T";
  message: string;
}

const TECHNICAL_ROLES = /^(developer|system|database|backend|api)$/i;
const IMPLEMENTATION_WORDS = /\b(table|endpoint|microservice|refactor|kafka|redis|schema)\b/i;

export function lintStory(story: UserStory, maxPoints = 8): StoryWarning[] {
  const warnings: StoryWarning[] = [];
  const warn = (letter: StoryWarning["letter"], message: string) =>
    warnings.push({ storyId: story.id, letter, message });

  if (story.dependsOn.length > 0) {
    warn("I", `depends on ${story.dependsOn.join(", ")}; consider reordering or merging`);
  }
  if (IMPLEMENTATION_WORDS.test(story.capability)) {
    warn("N", "capability names an implementation; describe the user's need instead");
  }
  if (TECHNICAL_ROLES.test(story.role.trim()) || story.benefit.trim() === "") {
    warn("V", "no user-facing role or benefit; who outside the team cares?");
  }
  if (story.estimatePoints === undefined) {
    warn("E", "not estimated; the team may need a conversation or a spike first");
  } else if (story.estimatePoints > maxPoints) {
    warn("S", `${story.estimatePoints} points exceeds ${maxPoints}; split along the user's path`);
  }
  if (story.criteria.length === 0) {
    warn("T", "no acceptance criteria; agree on concrete examples before starting");
  }
  return warnings;
}

export function describe(story: UserStory): string {
  return `As a ${story.role}, I want ${story.capability}, so that ${story.benefit}.`;
}
```

During refinement the team runs the lint over the top of the backlog. It is a conversation starter, not a gate:

```typescript
const backlog: UserStory[] = [
  {
    id: "PICK-12",
    role: "shopper",
    capability: "to choose a pickup slot from today's available windows",
    benefit: "I can collect my groceries on my way home from work",
    estimatePoints: 3,
    dependsOn: [],
    criteria: [
      {
        given: "the store offers 17:00-18:00 with 2 of 20 slots left",
        when: "I open the pickup page at 15:30",
        then: "I see 17:00-18:00 marked as 'almost full'",
      },
      {
        given: "the 17:00-18:00 window has 0 slots left",
        when: "I open the pickup page",
        then: "the window is shown but cannot be selected",
      },
    ],
  },
  {
    id: "PICK-13",
    role: "backend",
    capability: "a slots table with a Redis cache",
    benefit: "",
    dependsOn: ["PICK-12"],
    criteria: [],
  },
];

for (const story of backlog) {
  for (const w of lintStory(story)) console.log(`${w.storyId} [${w.letter}] ${w.message}`);
}
// PICK-13 [I] depends on PICK-12; consider reordering or merging
// PICK-13 [N] capability names an implementation; describe the user's need instead
// PICK-13 [V] no user-facing role or benefit; who outside the team cares?
// PICK-13 [E] not estimated; the team may need a conversation or a spike first
// PICK-13 [T] no acceptance criteria; agree on concrete examples before starting
```

PICK-13 is a technical task wearing a story costume. The fix is to fold it into PICK-12, whose slice already needs a place to store slots.

The confirmation of PICK-12 then becomes executable. Each example from the conversation maps to one test, in the same words, using Node's built-in test runner:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

interface PickupWindow { start: string; end: string; capacity: number; booked: number }
interface WindowView { label: string; status: "open" | "almost-full" | "full"; selectable: boolean }

export function presentWindows(windows: PickupWindow[], almostFullBelow = 3): WindowView[] {
  return windows.map((w) => {
    const left = w.capacity - w.booked;
    const status = left <= 0 ? "full" : left < almostFullBelow ? "almost-full" : "open";
    return { label: `${w.start}-${w.end}`, status, selectable: left > 0 };
  });
}

test("PICK-12: a window with 2 of 20 slots left is marked almost full", () => {
  const [view] = presentWindows([{ start: "17:00", end: "18:00", capacity: 20, booked: 18 }]);
  assert.equal(view.status, "almost-full");
  assert.equal(view.selectable, true);
});

test("PICK-12: a full window is shown but cannot be selected", () => {
  const [view] = presentWindows([{ start: "17:00", end: "18:00", capacity: 20, booked: 20 }]);
  assert.deepEqual(view, { label: "17:00-18:00", status: "full", selectable: false });
});
```

The test names quote the story ID and the example, so a failing build points straight back to the conversation that produced the rule. Teams practicing [Behavior-Driven Development](../behavior-driven-development/) push this further with [Given-When-Then](../given-when-then/) scenarios that the product owner can read.

## When to use

- The team delivers iteratively and can ship or demonstrate small increments every week or two.
- Requirements are uncertain or will change as users see working software.
- The people who understand the need are available to talk to the people who build it, at least regularly.
- You need units of work to prioritize and forecast, and you want those units to be meaningful to the business.
- You want acceptance tests that trace back to a stated user need.

## When to not use

- The work is genuinely technical with no user-visible effect, such as upgrading a database engine. Call it a task and give it a clear outcome; forcing "As a database, I want..." helps nobody.
- The requirement is a fixed external rule, such as a regulation or a published protocol, where the specification already exists and is not negotiable. Reference it and write acceptance criteria against it.
- Nobody who understands the need is available for the conversation. The card alone is too thin, and you will build the wrong thing quickly.
- The work is research with an unknown outcome. Use a timeboxed [Spike](../spike/) to learn enough to write stories.
- Contracts demand a complete, signed-off scope up front. Stories can still organize the work internally, but they will not replace the contract.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Keeps every unit of work tied to a user and a benefit | The short card is easy to mistake for the whole requirement |
| Small slices ship early and produce feedback | Splitting well is a skill; bad splits create slices nobody can use |
| Conversation transfers tacit knowledge that documents lose | Depends on access to the people who hold that knowledge |
| Acceptance criteria give a shared, testable definition of done | Detail scattered across many stories is hard to see as a whole |
| Comparable sizes make planning and forecasting possible | Teams can game points or treat the template as ritual |

The central tension is between conversation and documentation. Stories bet that understanding is built by talking and confirmed by examples, which works when product people and engineers work closely and the domain is learnable. They struggle when the knowledge is spread across many stakeholders, when the system is large enough that no one can see the whole from a pile of cards, or when the team rotates and the conversations are gone. Keep stories as the unit of delivery, and add just enough persistent context (a story map, a domain glossary, a few architecture notes) to hold the big picture.

## Implementation notes

- **Split vertically.** Common splitting moves: by workflow step, by business rule, by data variation, by happy path first and edge cases later, by "simple version now, better version later". A story that delivers only a database table is a horizontal slice.
- **Write criteria as examples.** "Shows availability correctly" is untestable; "2 of 20 left shows almost full" is a test.
- **Refine just in time.** Detail the top of the backlog a week or two ahead. Detailing the bottom is [Big Design Up Front](../big-design-up-front/) with sticky notes.
- **Map the stories.** Jeff Patton's story mapping arranges stories under the steps of a user journey, which recovers the big picture that a flat backlog loses and helps pick a first release that works end to end, much like a [Walking Skeleton](../walking-skeleton/).
- **Do not over-trust the template.** "As a user, I want a button" passes the template and says nothing. Name a specific role and a real benefit.
- **Estimate together.** Relative sizing techniques such as [planning poker](https://en.wikipedia.org/wiki/Planning_poker) are mostly useful because disagreement surfaces misunderstanding early.

## Known uses

- Extreme Programming introduced stories as its planning unit in the late 1990s, and Kent Beck's *Extreme Programming Explained* describes them.
- Scrum teams very commonly express Product Backlog items as stories, although the Scrum Guide itself does not require the format.
- Issue trackers such as Jira and Azure DevOps ship "Story" as a built-in work item type.
- Cucumber and SpecFlow-style tools turn the confirmation part of a story into executable scenarios.

## Related patterns

- [Definition of Done](../definition-of-done/): quality criteria that apply to every story, complementing each story's own acceptance criteria.
- [Behavior-Driven Development](../behavior-driven-development/): grows the confirmation into a shared, executable specification.
- [Given-When-Then](../given-when-then/): a common format for writing a story's acceptance criteria.
- [Spike](../spike/): a timeboxed investigation that produces enough knowledge to write and estimate stories.
- [Walking Skeleton](../walking-skeleton/): a first thin end-to-end slice, often the first few stories of a new product.
- [Minimum Viable Product](../minimum-viable-product/): a set of stories chosen to test a business hypothesis with real users.
- [Cross-Functional Team](../cross-functional-team/): the team shape that can carry a vertical story from idea to production.
- [Big Design Up Front](../big-design-up-front/): the approach stories react against.

## References and further reading

- Mike Cohn, *User Stories Applied: For Agile Software Development*, Addison-Wesley, 2004. The standard book on writing, splitting, and estimating stories. <https://www.mountaingoatsoftware.com/books/user-stories-applied>
- Kent Beck and Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2nd edition, Addison-Wesley, 2004.
- Ron Jeffries, "Essential XP: Card, Conversation, Confirmation", 2001. <https://ronjeffries.com/xprog/articles/expcardconversationconfirmation/>
- Bill Wake, "INVEST in Good Stories, and SMART Tasks", XP123, 2003.
- Jeff Patton, *User Story Mapping: Discover the Whole Story, Build the Right Product*, O'Reilly Media, 2014.
- Martin Fowler, "UserStory", martinfowler.com. <https://martinfowler.com/bliki/UserStory.html>
- Gojko Adzic, *Specification by Example*, Manning, 2011.
- Wikipedia, "User story". <https://en.wikipedia.org/wiki/User_story>
