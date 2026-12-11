---
title: Principle of Least Astonishment
slug: principle-of-least-astonishment
category: principles
kind: principle
summary: Make a component behave the way most of its users already expect, so that nothing it does surprises them.
aliases:
  - POLA
  - Principle of Least Surprise
  - Rule of Least Surprise
tags:
  - api-design
  - usability
  - naming
  - developer-experience
related:
  - command-query-separation
  - convention-over-configuration
  - intention-revealing-interface
  - keep-it-simple
  - liskov-substitution-principle
  - mysterious-name
  - psychological-acceptability
  - fail-fast
---

# Principle of Least Astonishment

## Summary

The Principle of Least Astonishment (POLA) says a component should behave the way its users expect. Those users might be people clicking buttons, developers calling a function, or operators reading a configuration file. When behavior matches expectation, people use the component correctly without reading every line of documentation. When it does not, they make mistakes that no amount of testing on your side will catch, because the bug lives in the gap between what your code does and what they assumed.

## Statement

A common phrasing: if a necessary feature has a high astonishment factor, it may be necessary to redesign the feature. Eric Raymond's version in *The Art of Unix Programming* (2003) is shorter, as the "Rule of Least Surprise": in interface design, always do the least surprising thing.

Applied to code: a name, a signature, and a default value make promises. Keep them.

## Origin

The idea has been part of programming language and user interface folklore for decades, and the exact first use of the phrase is hard to pin down. It shows up in discussions of language design, in human-computer interaction, and in the Unix tradition, where Raymond collected it as one of his rules of Unix philosophy. Joshua Bloch lists "obey the principle of least astonishment" among his guidelines in his talk "How to Design a Good API and Why it Matters" (2006).

The Ruby community made the phrase famous in another way. Ruby is often described as following the principle of least surprise, and its creator, Yukihiro Matsumoto, has pointed out that he meant his own surprise, not everyone's. That caveat turns out to be the heart of the principle: expectation depends on who is doing the expecting.

The underlying idea also appears in security design, where Saltzer and Schroeder's principle of [Psychological Acceptability](../psychological-acceptability/) (1975) asks that protection mechanisms match the user's mental model so that people use them correctly.

## Explanation

Astonishment is a mismatch between a user's [mental model](https://en.wikipedia.org/wiki/Mental_model) and actual behavior. Users build that model from several sources, and each is a lever you control:

- **Names.** `getUser` promises to read, not create. `isValid` promises a boolean and no side effects. `delete` promises that the thing is gone.
- **Conventions of the platform.** In JavaScript, array methods like `map` and `filter` return new arrays. A custom collection whose `filter` mutates in place will surprise everyone.
- **Consistency within your own API.** If `findOrder` returns `undefined` when nothing matches, `findCustomer` should not throw.
- **Physical or domain analogies.** A "cancel" button that keeps the subscription active until the end of the paid period matches customers' expectations; one that refunds and terminates immediately might not, or might, depending on your market. Ask them.
- **Previous versions.** Changing what a function does, without changing its name or signature, astonishes everyone who learned the old behavior.

JavaScript itself offers well-known examples of astonishment. `[10, 9, 1].sort()` returns `[1, 10, 9]` because the default comparison converts elements to strings. `new Date(2026, 1, 1)` is the first of February, because months are counted from zero while days are counted from one. `Array.prototype.sort` and `reverse` mutate the array in place while most other array methods do not. None of these are bugs in the specification; they are surprises, and they cause bugs in programs.

The principle is about the user's expectations, which means you have to know your users. A behavior that astonishes a newcomer may be exactly what an expert expects, and the other way round. Good design picks a primary audience and serves it consistently.

## Example

A clinic's scheduling module has a helper that books follow-up appointments. Here is the first version, which works and passes its tests.

```typescript
interface Appointment {
  patientId: string;
  start: Date;
  duration: number; // seconds? minutes? Callers have to guess.
}

// Surprise 1: mutates the caller's Date.
// Surprise 2: "days" silently means business days.
// Surprise 3: returns null for one failure and throws for another.
function scheduleFollowUp(previous: Appointment, days: number, slots: Appointment[]): Appointment | null {
  const start = previous.start;
  let added = 0;
  while (added < days) {
    start.setDate(start.getDate() + 1);
    const day = start.getDay();
    if (day !== 0 && day !== 6) added++;
  }
  if (days > 90) throw new Error("too far");
  const clash = slots.find((s) => s.start.getTime() === start.getTime());
  if (clash) return null;
  slots.push({ ...previous, start }); // Surprise 4: also books it into the caller's array.
  return { ...previous, start };
}
```

A developer calling `scheduleFollowUp(visit, 14, calendar)` discovers, in production, that the original visit's date moved, that "14 days" landed three weeks later, that a clash returns `null` while a long interval throws, and that the calendar array changed. Every surprise is defensible in isolation. Together they make the function impossible to use safely without reading its source.

The redesigned version keeps every promise its names and types make.

```typescript
interface Appointment {
  readonly patientId: string;
  readonly start: Date;
  readonly durationMinutes: number;
}

type FollowUpResult =
  | { ok: true; appointment: Appointment }
  | { ok: false; reason: "slot-taken" | "beyond-booking-window"; requestedStart: Date };

const MAX_BOOKING_WINDOW_BUSINESS_DAYS = 60;

function addBusinessDays(from: Date, businessDays: number): Date {
  const result = new Date(from.getTime()); // never mutate the input
  let added = 0;
  while (added < businessDays) {
    result.setDate(result.getDate() + 1);
    const weekday = result.getDay();
    if (weekday !== 0 && weekday !== 6) added++;
  }
  return result;
}

function proposeFollowUp(
  previous: Appointment,
  afterBusinessDays: number,
  booked: readonly Appointment[],
): FollowUpResult {
  if (!Number.isInteger(afterBusinessDays) || afterBusinessDays < 1) {
    // A programming error, not a business outcome: fail loudly.
    throw new RangeError(`afterBusinessDays must be a positive integer, got ${afterBusinessDays}`);
  }
  const requestedStart = addBusinessDays(previous.start, afterBusinessDays);
  if (afterBusinessDays > MAX_BOOKING_WINDOW_BUSINESS_DAYS) {
    return { ok: false, reason: "beyond-booking-window", requestedStart };
  }
  const taken = booked.some((a) => a.start.getTime() === requestedStart.getTime());
  if (taken) return { ok: false, reason: "slot-taken", requestedStart };

  return { ok: true, appointment: { ...previous, start: requestedStart } };
}

// Usage: proposing is a query; booking is a separate, explicit step.
const visit: Appointment = { patientId: "p-311", start: new Date("2026-12-07T09:30:00"), durationMinutes: 20 };
const calendar: Appointment[] = [];

const proposal = proposeFollowUp(visit, 10, calendar);
if (proposal.ok) {
  calendar.push(proposal.appointment); // the caller decides to book
} else {
  console.log(`Cannot book: ${proposal.reason} on ${proposal.requestedStart.toDateString()}`);
}
```

The unit is in the name (`durationMinutes`, `afterBusinessDays`). The function is named `proposeFollowUp` because it proposes and does not book. Inputs are `readonly` and never mutated. Expected business outcomes come back as values, in one consistent shape, while misuse by the programmer throws. None of this is clever; it simply removes the places where a reasonable reader would guess wrong.

## When to use

- Designing any public API: library functions, HTTP endpoints, command-line flags, configuration keys.
- Choosing defaults, since most users never change them and assume they are safe.
- Naming functions, parameters, and fields, especially where units, time zones, or currencies are involved.
- Designing user-facing behavior for destructive or irreversible actions such as delete, cancel, or overwrite.
- Evolving an existing interface: keep old behavior under the old name and add new behavior under a new name.

## When to not use

- As an argument against every unfamiliar idea. A new approach that is better may surprise people at first; document it and teach it rather than refusing it.
- When your users' expectations conflict and you cannot satisfy all of them. Pick the primary audience explicitly instead of citing POLA for both sides.
- To justify copying a widespread but harmful convention, such as silently ignoring errors because a legacy system did.
- In security decisions where the expected behavior is unsafe. Users may expect a lenient password check; [Secure by Default](../secure-by-default/) should win.
- As a substitute for user research. "It would not surprise me" is not evidence about your users.

## Applying the principle

1. **Write the call site first.** Before implementing a function, write the code that calls it and read it as a stranger would. If you need a comment to explain the call, the interface is surprising.
2. **Put units and modes in names.** `timeoutMs`, `amountCents`, `startsAtUtc`, `afterBusinessDays`. Types like branded numbers can enforce what names suggest.
3. **Follow platform idioms.** Return new arrays from transforming methods, use `Promise` for asynchronous results, throw `TypeError` and `RangeError` where the language would.
4. **Be consistent.** Pick one convention for "not found", one for errors, one for pagination, and apply it everywhere in the API.
5. **Make side effects visible.** Queries should not change state (see [Command-Query Separation](../command-query-separation/)), and functions should not mutate their arguments unless the name says so.
6. **Choose safe defaults.** The default for a destructive operation should be the cautious one: `dryRun: true`, soft delete, confirmation required.
7. **Test with real users.** Hallway tests, API design reviews, and watching someone use the interface reveal surprises that the author cannot see.

## Misapplication and limits

Expectations are not universal. What astonishes a JavaScript developer may be obvious to a Python developer, and a clinician's idea of "two weeks" may differ from a scheduler's. Citing POLA without naming whose surprise you mean turns it into a rhetorical weapon in design debates.

Least astonishment can also freeze bad designs. If an old API had a surprising behavior that users have learned to work around, "fixing" it astonishes them again. Sometimes the right move is to keep the old behavior, deprecate it, and offer a clearly named replacement.

The principle also does not mean "never surprise anyone at runtime". [Fail Fast](../fail-fast/) deliberately surprises a developer with an exception during testing so that users are not surprised by corrupted data later. A loud, early, well-explained surprise is often the kindest one.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Fewer usage bugs, because callers guess correctly | Requires knowing who your users are and what they expect |
| Less documentation needed for common cases | Can entrench mediocre conventions for the sake of familiarity |
| Faster onboarding and easier code review | Different audiences expect different things |
| Builds trust in an API or product | Longer, more explicit names and types add verbosity |
| Encourages consistency across a codebase | Hard to measure; arguments can become subjective |

The central tension is between familiarity and improvement. Matching expectations makes a component easy to use today, while some of the best designs change expectations over time. Resolve it by being unsurprising in the small (names, defaults, error handling, side effects) and deliberate in the large: when you break with convention, do it explicitly, name it clearly, and explain why.

## Related patterns

- [Command-Query Separation](../command-query-separation/): a getter that changes state is one of the most astonishing things an API can do.
- [Convention over Configuration](../convention-over-configuration/): relies on shared conventions, and works only when those conventions are unsurprising.
- [Intention-Revealing Interface](../intention-revealing-interface/): names that tell callers what a method does without reading its body.
- [Keep It Simple](../keep-it-simple/): simpler behavior leaves fewer places for surprise.
- [Liskov Substitution Principle](../liskov-substitution-principle/): a subtype that behaves differently from its base type astonishes every caller written against the base.
- [Mysterious Name](../mysterious-name/): the code smell of names that do not reveal what code does.
- [Psychological Acceptability](../psychological-acceptability/): the security principle that protections must fit users' mental models.
- [Fail Fast](../fail-fast/): prefers an early, explicit surprise for developers over a late, silent one for users.

## References and further reading

- Eric S. Raymond, *The Art of Unix Programming*, Addison-Wesley, 2003. See "Rule of Least Surprise" in chapter 1.
- Joshua Bloch, "How to Design a Good API and Why it Matters", talk, 2006.
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018.
- Jerome H. Saltzer and Michael D. Schroeder, "The Protection of Information in Computer Systems", *Proceedings of the IEEE*, 1975.
- Donald A. Norman, *The Design of Everyday Things*, revised edition, Basic Books, 2013.
- Steve Krug, *Don't Make Me Think, Revisited*, New Riders, 2014.
- Wikipedia, "Principle of least astonishment". <https://en.wikipedia.org/wiki/Principle_of_least_astonishment>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. See "Intention-Revealing Interfaces".
