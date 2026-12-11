---
title: Developer Experience Survey
slug: developer-experience-survey
category: organizational
kind: pattern
summary: Ask engineers, regularly and confidentially, how their tools, processes, and environment help or hinder their work, and use the answers alongside system data to choose and verify improvements.
aliases:
  - DevEx survey
  - Developer satisfaction survey
  - Engineering satisfaction survey
tags:
  - developer-productivity
  - measurement
  - feedback
  - platform-engineering
related:
  - dogfooding
  - platform-team
  - golden-path
  - retrospective
  - sustainable-pace
  - enabling-team
  - community-of-practice
  - service-level-objective
---

# Developer Experience Survey

## Summary

A developer experience survey asks engineers, on a regular schedule and with a stable set of questions, how their work feels: how fast their feedback loops are, how much friction their tools add, how often they get uninterrupted time, and how satisfied they are. Results are aggregated by team and area, compared over time, and read together with system data such as build times. The point is to decide what to fix next and to check whether the last fix worked.

## Also known as

DevEx survey, developer satisfaction survey, engineering satisfaction survey. Some companies give theirs an internal brand name; the format is the same.

## Intent

Measure the parts of [developer productivity](https://en.wikipedia.org/wiki/Developer_productivity) that only developers can report (friction, interruptions, confidence, satisfaction) so that investment in tooling and process goes where it removes the most pain, and so that you can tell whether it did.

## Problem

Imagine an engineering organization of 400 people with a [Platform Team](../platform-team/) responsible for CI (continuous integration), local development environments, and deployment tooling. Leadership asks the platform team a fair question: "Where should we invest next quarter, and how will we know it helped?"

The platform team has dashboards. Median CI duration is eleven minutes. Deployment frequency is healthy. Pull requests merge in about a day. By these numbers, things look fine, and the team is tempted to spend the quarter on a migration it finds interesting.

But the numbers miss what engineers actually complain about in hallway conversations: the local environment takes half a day to set up and breaks after every dependency update; flaky end-to-end tests force reruns, so the *experienced* CI time is closer to forty minutes; documentation for internal services is scattered; and the mobile teams wait two days for code review from a single overloaded reviewer. Some of this is invisible to telemetry because it happens on laptops or in people's heads. Some is visible but drowned out by averages. And the loudest voices in the hallway are not a representative sample: they are whoever happens to sit near the platform team.

You need a way to hear from everyone, consistently, in a form you can compare across teams and over time, without turning it into a performance review.

## Context and forces

- **Activity metrics are easy to collect and easy to misread.** Commits, pull requests, and lines of code say little about whether people can do good work, and they invite gaming, as [Goodhart's law](https://en.wikipedia.org/wiki/Goodhart%27s_law) predicts.
- **Some friction is only visible to the person feeling it.** Cognitive load, interruptions, and confusing documentation leave no trace in system logs.
- **Perception and system data disagree, and both are informative.** A fast build that engineers distrust is still a problem.
- **Honest answers need safety.** People will not report a bad manager or a hated mandate if they fear being identified.
- **Survey fatigue is real.** Long or frequent surveys get low response rates and careless answers.
- **Asking creates an obligation.** A survey whose results vanish teaches people that answering is pointless, and the next response rate shows it.

## Solution

Run a short, recurring, confidential survey with a stable core of questions, analyze it by team and by area of the developer workflow, and close the loop publicly by acting on what it reveals.

The SPACE framework (Satisfaction and well-being, Performance, Activity, Communication and collaboration, Efficiency and flow) from Forsgren and colleagues argues that productivity cannot be captured by one metric and should be measured across several dimensions, mixing perceptual data from people with system data from tools. The later DevEx framework from Noda, Storey, Forsgren, and Greiler narrows the survey's focus to three dimensions that developers experience directly: **feedback loops** (how quickly you learn whether something works), **cognitive load** (how much you must hold in your head to get things done), and **flow state** (how often you can work without interruption).

The participants are:

- **Survey owner**: usually a platform, developer productivity, or [Enabling Team](../enabling-team/), with a sponsor in engineering leadership.
- **Instrument**: 15 to 30 questions, mostly on a [Likert scale](https://en.wikipedia.org/wiki/Likert_scale), each mapped to a dimension and a workflow area (build, test, review, deploy, docs, on-call), plus one or two open-text questions. The core questions stay fixed so trends are meaningful.
- **Respondents**: all engineers, invited on a predictable cadence, typically quarterly or twice a year.
- **Confidentiality layer**: collects team membership for aggregation but never reports groups below a minimum size, an idea related to [k-anonymity](https://en.wikipedia.org/wiki/K-anonymity).
- **Analysis**: favorability scores per question, per team, and per area, compared with the previous round and joined with system metrics (CI duration, flaky test rate, review latency).
- **Action loop**: published results, a small number of committed improvements, and a follow-up in the next round to check whether scores moved.

The survey is a diagnostic, not a scoreboard. It tells you where to look, and the follow-up work (interviews, telemetry, [Dogfooding](../dogfooding/) of the tools in question) tells you what to change.

## Structure

```mermaid
flowchart LR
    Design["Stable question set\nmapped to dimensions and areas"] --> Run["Run survey\n(quarterly, confidential)"]
    Run --> Agg["Aggregate by team and area\n(suppress small groups)"]
    Telemetry["System data:\nCI time, flaky tests, review latency"] --> Agg
    Agg --> Pick["Pick top 2 or 3 friction points"]
    Pick --> Act["Improve tooling or process"]
    Act --> Share["Publish results and commitments"]
    Share --> Run
```

The loop starts with a stable instrument so that each round is comparable to the last. Responses are aggregated at a level where nobody can be identified, then joined with telemetry for the same areas. The owner chooses a small number of friction points to work on, says so publicly, and checks in the next round whether those scores improved. The cycle is the pattern; a one-off survey is just a poll.

## Example

The TypeScript below models a survey round: questions mapped to DevEx dimensions and workflow areas, confidential responses, per-team aggregation with small-group suppression, round-over-round comparison, and a ranked list of friction points that joins survey favorability with telemetry.

```typescript
type Dimension = "feedback-loops" | "cognitive-load" | "flow-state" | "satisfaction";
type Area = "local-dev" | "ci" | "code-review" | "deploy" | "docs" | "on-call";
type Likert = 1 | 2 | 3 | 4 | 5;

interface Question {
  id: string;
  text: string;
  dimension: Dimension;
  area: Area;
}

interface Response {
  respondentTeam: string; // no individual identifier is stored
  answers: Record<string, Likert | undefined>; // undefined means skipped
}

interface AreaTelemetry {
  area: Area;
  metric: string;
  value: number;
  unit: string;
}

interface Score {
  favorable: number; // share of 4s and 5s, 0..1
  responses: number;
}

const MIN_GROUP_SIZE = 5;

function score(values: readonly Likert[]): Score {
  const favorable = values.filter((v) => v >= 4).length;
  return { favorable: values.length ? favorable / values.length : 0, responses: values.length };
}

export class SurveyRound {
  constructor(
    public readonly id: string,
    private readonly questions: readonly Question[],
    private readonly responses: readonly Response[],
  ) {}

  private answersFor(questionId: string, team?: string): Likert[] {
    return this.responses
      .filter((r) => team === undefined || r.respondentTeam === team)
      .map((r) => r.answers[questionId])
      .filter((a): a is Likert => a !== undefined);
  }

  byQuestion(): Map<string, Score> {
    return new Map(this.questions.map((q) => [q.id, score(this.answersFor(q.id))]));
  }

  // Teams below the minimum size are reported as suppressed, never as numbers.
  byTeam(questionId: string): Map<string, Score | "suppressed"> {
    const teams = new Set(this.responses.map((r) => r.respondentTeam));
    const result = new Map<string, Score | "suppressed">();
    for (const team of teams) {
      const values = this.answersFor(questionId, team);
      result.set(team, values.length < MIN_GROUP_SIZE ? "suppressed" : score(values));
    }
    return result;
  }

  frictionRanking(previous: SurveyRound | undefined, telemetry: readonly AreaTelemetry[]) {
    const now = this.byQuestion();
    const before = previous?.byQuestion();
    return this.questions
      .map((q) => {
        const current = now.get(q.id)!;
        const prior = before?.get(q.id);
        return {
          question: q.text,
          area: q.area,
          dimension: q.dimension,
          favorable: Math.round(current.favorable * 100),
          change: prior ? Math.round((current.favorable - prior.favorable) * 100) : undefined,
          telemetry: telemetry.filter((t) => t.area === q.area).map((t) => `${t.metric}: ${t.value} ${t.unit}`),
        };
      })
      .sort((a, b) => a.favorable - b.favorable);
  }
}
```

Here is the platform team reading the fourth-quarter results next to the third quarter, after spending the quarter on flaky tests.

```typescript
const questions: Question[] = [
  { id: "ci-trust", text: "I trust CI results without rerunning them", dimension: "feedback-loops", area: "ci" },
  { id: "local-setup", text: "I can get a working local environment quickly", dimension: "feedback-loops", area: "local-dev" },
  { id: "docs-find", text: "I can find documentation for services I depend on", dimension: "cognitive-load", area: "docs" },
  { id: "focus", text: "I regularly get two or more hours of uninterrupted focus time", dimension: "flow-state", area: "on-call" },
];

declare function loadResponses(roundId: string): Promise<Response[]>;
declare function loadTelemetry(): Promise<AreaTelemetry[]>;

const [q3Responses, q4Responses, telemetry] = await Promise.all([
  loadResponses("2026-Q3"),
  loadResponses("2026-Q4"),
  loadTelemetry(), // for example: { area: "ci", metric: "flaky rerun rate", value: 4, unit: "%" }
]);

const q3 = new SurveyRound("2026-Q3", questions, q3Responses);
const q4 = new SurveyRound("2026-Q4", questions, q4Responses);

for (const item of q4.frictionRanking(q3, telemetry)) {
  const delta = item.change === undefined ? "new" : `${item.change >= 0 ? "+" : ""}${item.change} pts`;
  console.log(`${item.favorable}% favorable (${delta}) ${item.question} [${item.telemetry.join("; ")}]`);
}

for (const [team, s] of q4.byTeam("focus")) {
  console.log(team, s === "suppressed" ? "too few responses to report" : `${Math.round(s.favorable * 100)}%`);
}
```

Three design choices matter more than the code. Responses carry a team, not a person, and small teams are suppressed, so a three-person team's manager cannot reverse-engineer who answered what. Each question is tied to an area so that survey scores land next to the telemetry for the same part of the workflow, which is where the interesting disagreements show up. And the ranking reports change since the last round, because the survey's job is to tell you whether the flaky-test work actually moved "I trust CI results," not to produce a single grade.

## When to use

- You have, or are about to fund, a platform, tooling, or developer productivity effort and need to choose and justify its priorities.
- System metrics look healthy but engineers report friction, or you suspect they would if asked.
- The organization is large enough (dozens of engineers or more) that hallway conversations no longer reach everyone.
- You want to check whether an improvement, such as a new [Golden Path](../golden-path/) or a faster build, actually changed how work feels.
- You want early warning of problems with [Sustainable Pace](../sustainable-pace/), such as rising interruptions or falling satisfaction.

## When to not use

- In a team small enough that a [Retrospective](../retrospective/) or a direct conversation covers everyone; a formal survey adds overhead and cannot keep answers confidential.
- When nobody has capacity or authority to act on the results. Running a survey you will ignore damages trust more than not asking.
- As an individual performance measure, or to rank teams against each other. People will answer strategically, and the data will stop being honest.
- As a replacement for system metrics. Reliability and latency targets belong in a [Service Level Objective](../service-level-objective/); the survey complements telemetry, it does not replace it.
- When you need a fast answer to one specific question. Interview a handful of engineers or observe someone using the tool instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Captures friction that telemetry cannot see | Self-reported data is subject to [response bias](https://en.wikipedia.org/wiki/Response_bias) and mood |
| Reaches every engineer, not only the loudest | Costs everyone's time and risks survey fatigue |
| Gives a comparable trend over time | Trends need a stable instrument, which limits changing questions |
| Helps prioritize and justify tooling investment | Easily misused as a scoreboard for teams or managers |
| Signals that leadership cares about how work feels | Unacted-on results erode trust and future response rates |

The central tension is between measurement and trust. The more the results are used to judge (teams, managers, the platform team itself), the less honest the answers become. The more they are protected (aggregation, suppression, no rankings), the less granular the data is. Resolve it in favor of trust: report at the level where action happens (an area of the workflow, a group of teams), never at the individual level, and spend the survey's credibility on visible improvements rather than on comparisons.

## Implementation notes

- **Keep it short.** Ten to fifteen minutes at most. Every question you add lowers completion and answer quality.
- **Freeze a core set of questions.** Rotate a few optional questions per round for current topics, but keep the core stable for at least a year.
- **Ask about experience, not opinions of people.** "I can find documentation for services I depend on" is actionable; "the platform team is helpful" invites politics.
- **Publish results within a few weeks**, with the two or three things you will work on and an owner for each.
- **Pair scores with telemetry and interviews.** When the survey says CI is untrustworthy and the dashboard says CI is fine, the gap is the finding.
- **Watch the response rate.** A falling rate is a result in itself, usually meaning people no longer believe answers lead to change.
- **Mind the [Hawthorne effect](https://en.wikipedia.org/wiki/Hawthorne_effect) and seasonality.** Scores dip after reorganizations and during crunch periods; compare like with like.
- **Use communities to dig deeper.** A [Community of Practice](../community-of-practice/) for testing or frontend work is a good place to explore why a score is low.

## Known uses

- Google has described running a recurring engineering satisfaction survey and combining it with logs-based metrics in its "Developer Productivity for Humans" column in *IEEE Software*.
- The DORA (DevOps Research and Assessment) program has run large annual surveys since 2014, published as the State of DevOps reports, and the research behind *Accelerate* is survey-based.
- The SPACE and DevEx frameworks were developed by researchers at Microsoft, GitHub, and the University of Victoria among others, and both recommend survey data as a core input.
- Many companies running internal developer platforms publish quarterly developer surveys as the main input to platform roadmaps.

## Related patterns

- [Dogfooding](../dogfooding/): builders feel the experience firsthand; the survey hears it from everyone else.
- [Platform Team](../platform-team/): the most common owner and consumer of survey results.
- [Golden Path](../golden-path/): a frequent response to survey findings, and its adoption should show up in the next round.
- [Retrospective](../retrospective/): team-level, conversational feedback; the survey is the organization-level, quantitative counterpart.
- [Sustainable Pace](../sustainable-pace/): flow and satisfaction scores are early warnings when pace becomes unsustainable.
- [Enabling Team](../enabling-team/): a good vehicle for acting on findings that need coaching rather than tooling.
- [Community of Practice](../community-of-practice/): a place to investigate and fix low scores in a specific craft.
- [Service Level Objective](../service-level-objective/): system-level targets that complement perceptual survey data.

## References and further reading

- Nicole Forsgren, Margaret-Anne Storey, Chandra Maddila, Thomas Zimmermann, Brian Houck, and Jenna Butler, "The SPACE of Developer Productivity: There's more to it than you think", *ACM Queue*, vol. 19, no. 1, 2021. <https://doi.org/10.1145/3454122.3454124>
- Abi Noda, Margaret-Anne Storey, Nicole Forsgren, and Michaela Greiler, "DevEx: What Actually Drives Productivity", *ACM Queue*, 2023. <https://doi.org/10.1145/3595878>
- Michaela Greiler, Margaret-Anne Storey, and Abi Noda, "An Actionable Framework for Understanding and Improving Developer Experience", *IEEE Transactions on Software Engineering*, 2022.
- Nicole Forsgren, Jez Humble, and Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018. <https://itrevolution.com/product/accelerate/>
- DORA, research program and State of DevOps reports. <https://dora.dev/research/>
- Ciera Jaspan and Collin Green, "Developer Productivity for Humans" column, *IEEE Software*, 2022 onward.
- Tim Cochran, "Maximizing Developer Effectiveness", martinfowler.com, 2021. <https://martinfowler.com/articles/developer-effectiveness.html>
- Robert M. Groves, Floyd J. Fowler Jr., Mick P. Couper, James M. Lepkowski, Eleanor Singer, and Roger Tourangeau, *Survey Methodology*, 2nd edition, Wiley, 2009.
- Wikipedia, "Developer experience". <https://en.wikipedia.org/wiki/Developer_experience>
