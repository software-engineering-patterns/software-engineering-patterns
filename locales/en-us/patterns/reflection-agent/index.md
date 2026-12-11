---
title: Reflection
slug: reflection-agent
category: ai-and-ml
kind: pattern
summary: Have a language model critique its own attempt, using feedback from tests or checks where possible, and feed that critique into a revised attempt.
aliases:
  - Self-Reflection
  - Self-Critique
  - Self-Refine
  - Reflexion
tags:
  - llm
  - agents
  - self-correction
  - evaluation
related:
  - evaluator-optimizer
  - llm-as-a-judge
  - autonomous-agent
  - react
  - agent-memory
  - chain-of-thought-prompting
  - reflection-architecture
---

# Reflection

## Summary

In the Reflection pattern, a [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) produces an attempt, then examines that attempt and writes a critique of what is wrong and how to fix it, then produces a revised attempt informed by the critique. The loop repeats until the work passes or a limit is reached. Reflection works best when the critique is anchored in real feedback, such as failing tests, validator errors, or tool output, rather than in the model's opinion of itself.

## Also known as

Self-reflection, self-critique, Self-Refine, Reflexion. This page is about language-model agents. It is unrelated to [Reflection](../reflection-architecture/) in the architectural sense (a program inspecting and modifying its own structure at run time), which shares the name.

## Intent

Improve the quality of model output on tasks with checkable mistakes by turning each failed attempt into explicit, written lessons that the next attempt can use, without retraining the model.

## Problem

A hospital staffing team uses a model to draft weekly nurse rosters from a list of constraints: minimum staff per shift, no one works more than five shifts, at least 11 hours of rest between shifts, a charge nurse on every night shift, and requested days off. On the first try the model produces a roster that looks fine and violates three rules: a nurse is scheduled for a night shift followed by an early shift (nine hours of rest), Tuesday night has no charge nurse, and someone who asked for Saturday off is working it.

Asking again from scratch rarely helps: the new roster fixes some problems and introduces others, because nothing tells the model what went wrong last time. Asking the model "are you sure?" helps even less: it often apologizes and changes correct assignments, or declares the broken roster valid. What works is what a human scheduler does: check the draft against the rules, name the specific violations, think about why they happened ("I filled night shifts last, after charge nurses were already used up"), and redo the draft with that lesson in mind.

## Context and forces

- **First drafts are often close but wrong.** Models frequently get most of a constrained task right and a few details wrong.
- **Feedback quality varies enormously.** A failing test or a constraint checker is precise; a model's opinion of its own work is weak evidence.
- **Models can fix mistakes they are told about.** Given a concrete error, a model usually corrects it.
- **Models are poor at finding their own mistakes unaided.** Research by Huang and colleagues found that intrinsic self-correction on reasoning tasks, without external feedback, often fails to help and sometimes hurts.
- **Every iteration costs a model call** and adds latency.
- **Lessons can transfer.** A lesson learned on one task ("schedule nights first") often applies to the next one.

## Solution

Wrap generation in a loop of attempt, evaluate, reflect, and revise:

1. **Attempt.** The actor model produces a solution.
2. **Evaluate.** Check the attempt with the best available signal: deterministic validators, unit tests, a compiler, tool results, or, when nothing better exists, a critic prompt or [LLM-as-a-Judge](../llm-as-a-judge/).
3. **Reflect.** Give the model the attempt and the evaluation, and ask it to write a short diagnosis: what went wrong, why, and what to do differently. The reflection is text, not a new solution.
4. **Revise.** Run the actor again with the task, the previous attempt, and the reflections so far.
5. **Stop** when the evaluation passes, when the evaluation stops improving, or after a fixed number of rounds.

The participants are:

- **Actor**: the model producing attempts.
- **Evaluator**: anything that judges an attempt. Ideally external and deterministic.
- **Reflector**: the model (often the same one, with a different prompt) that turns evaluation results into lessons.
- **Reflection memory**: the accumulated lessons, kept for the rest of the episode and optionally persisted for future tasks ([Agent Memory](../agent-memory/)).
- **Controller**: the loop, the stop rule, and the iteration limit.

Two influential papers define the space. Self-Refine (Madaan and colleagues) uses the same model to generate, give itself feedback, and refine, within a single task. Reflexion (Shinn and colleagues) has an agent write verbal reflections after failed trials, using signals such as test results, and keeps them in an episodic memory so later trials improve: a kind of [reinforcement learning](https://en.wikipedia.org/wiki/Reinforcement_learning) carried out in natural language instead of weight updates.

How does this differ from [Evaluator-Optimizer](../evaluator-optimizer/)? Evaluator-Optimizer is a workflow with two distinct roles (one model generates, another evaluates and returns feedback) and its focus is the feedback loop between them. Reflection centers on the agent writing its own diagnosis and carrying those lessons forward. In practice they blend, and many systems use both: an external evaluator supplies facts, and the agent reflects on them.

## Structure

```mermaid
flowchart TD
    Task[Task] --> Act[Actor: produce attempt]
    Mem[(Reflection memory)] --> Act
    Act --> Eval[Evaluator: tests, validators, critic]
    Eval -->|passes| Done[Return attempt]
    Eval -->|fails| Refl[Reflector: diagnose and write lesson]
    Refl --> Mem
    Refl --> Limit{Rounds left?}
    Limit -->|yes| Act
    Limit -->|no| Best[Return best attempt with remaining issues]
```

The evaluator decides; the reflector explains; the actor improves. Lessons flow into memory, so the next attempt sees every previous diagnosis, not only the latest error list. The loop keeps the best attempt seen so far, because a revision is not guaranteed to be better.

## Example

The roster generator uses a deterministic validator as its evaluator, which is the strongest form of the pattern. Lessons that helped are saved for future weeks.

```typescript
interface Nurse { id: string; name: string; isChargeNurse: boolean; daysOff: string[] }
interface ShiftDef { id: string; date: string; kind: "early" | "late" | "night"; start: string; end: string; minStaff: number }
interface Assignment { shiftId: string; nurseIds: string[] }
type Roster = Assignment[];

interface Violation { rule: string; detail: string }

interface Llm {
  json<T>(system: string, user: string): Promise<T>;
  text(system: string, user: string): Promise<string>;
}

interface LessonStore {
  recent(topic: string, limit: number): Promise<string[]>;
  save(topic: string, lesson: string): Promise<void>;
}

const HOUR = 3_600_000;

export function validateRoster(roster: Roster, nurses: Nurse[], shifts: ShiftDef[]): Violation[] {
  const violations: Violation[] = [];
  const byId = new Map(shifts.map((s) => [s.id, s]));
  const perNurse = new Map<string, ShiftDef[]>();

  for (const shift of shifts) {
    const assigned = roster.find((a) => a.shiftId === shift.id)?.nurseIds ?? [];
    if (assigned.length < shift.minStaff) {
      violations.push({ rule: "min-staff", detail: `${shift.id} has ${assigned.length}, needs ${shift.minStaff}` });
    }
    if (shift.kind === "night" && !assigned.some((id) => nurses.find((n) => n.id === id)?.isChargeNurse)) {
      violations.push({ rule: "charge-nurse", detail: `${shift.id} has no charge nurse` });
    }
    for (const id of assigned) {
      const nurse = nurses.find((n) => n.id === id);
      if (!nurse) violations.push({ rule: "unknown-nurse", detail: `${id} on ${shift.id}` });
      else if (nurse.daysOff.includes(shift.date)) violations.push({ rule: "day-off", detail: `${nurse.name} requested ${shift.date} off` });
      perNurse.set(id, [...(perNurse.get(id) ?? []), shift]);
    }
  }

  for (const [id, worked] of perNurse) {
    if (worked.length > 5) violations.push({ rule: "max-shifts", detail: `${id} works ${worked.length} shifts` });
    const ordered = [...worked].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
    for (let i = 1; i < ordered.length; i++) {
      const rest = (Date.parse(ordered[i].start) - Date.parse(ordered[i - 1].end)) / HOUR;
      if (rest < 11) violations.push({ rule: "rest", detail: `${id}: ${rest}h between ${ordered[i - 1].id} and ${ordered[i].id}` });
    }
  }
  // Every assignment must reference a real shift.
  for (const a of roster) if (!byId.has(a.shiftId)) violations.push({ rule: "unknown-shift", detail: a.shiftId });
  return violations;
}

export async function draftRoster(
  llm: Llm,
  lessons: LessonStore,
  nurses: Nurse[],
  shifts: ShiftDef[],
  maxRounds = 4,
): Promise<{ roster: Roster; violations: Violation[]; rounds: number }> {
  const task = `Nurses:\n${JSON.stringify(nurses)}\nShifts:\n${JSON.stringify(shifts)}`;
  const pastLessons = await lessons.recent("roster", 5);
  const reflections: string[] = [];
  let best: { roster: Roster; violations: Violation[] } | undefined;
  let previous: { roster: Roster; violations: Violation[] } | undefined;

  for (let round = 1; round <= maxRounds; round++) {
    const roster = await llm.json<Roster>(
      "Produce a weekly nurse roster as JSON: [{shiftId, nurseIds}]. Rules: minimum staff per shift, " +
        "max 5 shifts per nurse, at least 11 hours rest between shifts, a charge nurse on every night shift, " +
        "respect requested days off.\n" +
        (pastLessons.length ? `Lessons from earlier weeks:\n- ${pastLessons.join("\n- ")}\n` : "") +
        (reflections.length ? `Your reflections on failed attempts this week:\n- ${reflections.join("\n- ")}` : ""),
      previous ? `${task}\nPrevious attempt:\n${JSON.stringify(previous.roster)}` : task,
    );

    const violations = validateRoster(roster, nurses, shifts);
    if (!best || violations.length < best.violations.length) best = { roster, violations };
    if (violations.length === 0) {
      // Keep the lesson that unlocked success for future weeks.
      if (reflections.length > 0) await lessons.save("roster", reflections[reflections.length - 1]);
      return { roster, violations, rounds: round };
    }

    const reflection = await llm.text(
      "You review a failed roster. In at most three sentences, explain the root cause of these violations " +
        "and give a concrete strategy for the next attempt. Do not write a roster.",
      `Violations:\n${violations.map((v) => `${v.rule}: ${v.detail}`).join("\n")}\n` +
        `Earlier reflections:\n${reflections.join("\n") || "none"}`,
    );
    reflections.push(reflection);
    previous = { roster, violations };
  }
  // Out of rounds: return the best attempt and its remaining problems for a human scheduler.
  return { ...best!, rounds: maxRounds };
}
```

Using it:

```typescript
declare const llm: Llm;
declare const lessonStore: LessonStore;
declare function loadWeek(ward: string, weekStart: string): Promise<{ nurses: Nurse[]; shifts: ShiftDef[] }>;

const { nurses, shifts } = await loadWeek("ward-4b", "2026-12-14");
const result = await draftRoster(llm, lessonStore, nurses, shifts);

if (result.violations.length === 0) {
  console.log(`Valid roster after ${result.rounds} round(s).`);
} else {
  console.warn(`Best draft still has ${result.violations.length} issue(s); sending to the scheduler for review.`);
  result.violations.forEach((v) => console.warn(` - ${v.rule}: ${v.detail}`));
}
```

A typical run: round one violates the rest and charge-nurse rules; the reflection says "I assigned night shifts last, after charge nurses were placed on day shifts; assign charge nurses to nights first, then fill days, checking rest gaps"; round two passes, and that sentence is saved so next week's first draft starts smarter. The validator, not the model, decides what "passes" means.

## When to use

- Mistakes are detectable by something more reliable than the model: tests, compilers, schema validators, constraint checkers, or tool errors.
- First attempts are usually close, and the errors are the kind a model can fix once named.
- Similar tasks recur, so lessons written today can be reused tomorrow.
- Quality matters more than latency, and a few extra model calls are affordable.
- You are running an [Autonomous Agent](../autonomous-agent/) on long tasks and want it to learn from failed trials within an episode.

## When to not use

- You have no evaluation signal except the model's own judgment, and the task is reasoning-heavy. Intrinsic self-correction often fails to help there; spend the effort on a better prompt, a stronger model, or a real checker.
- A deterministic algorithm can produce a correct result directly. For a hard scheduling problem at scale, a constraint solver beats a model in a loop.
- Latency is tight, as in interactive chat turns or autocomplete.
- The output is subjective and "better" is undefined. Reflection loops can drift, polishing style while changing meaning.
- A single attempt is usually correct. Validate it, and only reflect when validation fails.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Fixes many errors without fine-tuning or human review | Each round multiplies cost and latency |
| Written reflections explain what went wrong | Without external feedback, the model may "fix" correct work or approve broken work |
| Lessons can persist and improve future tasks | Stored lessons can be wrong and mislead later runs |
| Works with any model and any checkable task | Revisions can regress; you must track the best attempt |
| Pairs naturally with tests and validators you already have | Harder to bound and test than a single call |

The central tension is between the value of a second look and the quality of the eyes doing the looking. When the evaluator is external and precise, reflection is close to a free win: the model learns exactly what is wrong and usually fixes it. When the evaluator is the same model grading itself, the loop can amplify the model's blind spots and burn tokens on confident rewrites. Put the strongest available evaluator in the loop, and use model self-critique mainly to turn precise feedback into a useful plan.

## Implementation notes

- **Prefer external evaluators.** Tests, validators, type checkers, and tool results first; a separate judge model second; self-critique last.
- **Separate reflecting from rewriting.** Ask for a short diagnosis and strategy, then a new attempt. Asking for both at once produces shallow critiques.
- **Keep the best attempt.** Compare each revision to the best so far using the evaluator's score, and return the best, not the last.
- **Stop on stagnation.** If the score does not improve for a round, further rounds rarely help.
- **Cap rounds.** Three or four is typical. Most of the gain usually arrives in the first revision.
- **Curate persistent lessons.** Save only lessons that preceded a success, expire old ones, and review them occasionally. A bad lesson in memory is a bug that ships with every future run.
- **Log reflections.** They are the most readable account of how the system thinks it failed, and a rich source for prompt improvements.
- **Measure the lift.** Compare success rate and cost with and without reflection on a fixed task set. If the lift is small, the evaluator is probably too weak.

## Known uses

- Reflexion reported large gains on coding benchmarks by reflecting on failed unit tests across trials.
- Self-Refine showed improvements across tasks such as dialogue response, code optimization, and math reasoning using self-feedback.
- CRITIC grounds self-correction in tool feedback (search engines, code interpreters) rather than in the model's own judgment.
- Coding agents commonly run the generate, run tests, read failures, and revise loop that is reflection with a test suite as the evaluator.
- Constitutional AI uses model self-critique and revision against written principles to produce training data.

## Related patterns

- [Evaluator-Optimizer](../evaluator-optimizer/): a two-role workflow where a separate evaluator drives revisions; reflection emphasizes the agent's own diagnosis and memory.
- [LLM-as-a-Judge](../llm-as-a-judge/): one way to build the evaluator when no deterministic check exists.
- [Autonomous Agent](../autonomous-agent/): reflection often runs inside an agent between trials.
- [ReAct](../react/): reasons before each action; reflection reasons after a whole attempt.
- [Agent Memory](../agent-memory/): where persistent lessons live.
- [Chain-of-Thought Prompting](../chain-of-thought-prompting/): reasoning before answering, as opposed to critiquing after.
- [Reflection](../reflection-architecture/) (architecture): the unrelated pattern about programs inspecting their own structure.

## References and further reading

- Noah Shinn, Federico Cassano, Edward Berman, Ashwin Gopinath, Karthik Narasimhan, and Shunyu Yao, "Reflexion: Language Agents with Verbal Reinforcement Learning", NeurIPS 2023. <https://arxiv.org/abs/2303.11366>
- Aman Madaan and colleagues, "Self-Refine: Iterative Refinement with Self-Feedback", NeurIPS 2023. <https://arxiv.org/abs/2303.17651>
- Jie Huang and colleagues, "Large Language Models Cannot Self-Correct Reasoning Yet", ICLR 2024. <https://arxiv.org/abs/2310.01798>
- Zhibin Gou and colleagues, "CRITIC: Large Language Models Can Self-Correct with Tool-Interactive Critiquing", ICLR 2024. <https://arxiv.org/abs/2305.11738>
- Yuntao Bai and colleagues, "Constitutional AI: Harmlessness from AI Feedback", Anthropic, 2022. <https://arxiv.org/abs/2212.08073>
- Akari Asai and colleagues, "Self-RAG: Learning to Retrieve, Generate, and Critique through Self-Reflection", ICLR 2024. <https://arxiv.org/abs/2310.11511>
- Erik Schluntz and Barry Zhang, "Building effective agents", Anthropic, 2024. Describes the evaluator-optimizer workflow. <https://www.anthropic.com/research/building-effective-agents>
