---
title: Spaghetti Code
slug: spaghetti-code
category: anti-patterns
kind: anti-pattern
summary: Code whose control flow is so tangled with flags, jumps, and shared state that you cannot follow a path through it without tracing every line.
aliases: []
tags:
  - control-flow
  - readability
  - maintainability
  - structured-programming
  - refactoring
related:
  - big-ball-of-mud
  - arrow-code
  - long-function
  - conditional-complexity
  - callback-hell
  - decompose-conditional
  - replace-nested-conditional-with-guard-clauses
  - finite-state-machine
---

# Spaghetti Code

## Summary

Spaghetti code is code whose [control flow](https://en.wikipedia.org/wiki/Control_flow) twists back on itself so often that pulling on one strand moves the whole plate. Execution jumps between branches, flags set in one place change decisions made far away, and shared variables are mutated from many paths. You can still run it, and it may even be correct, but nobody can read it from top to bottom and predict what it does.

## Also known as

There is no widely used alternative name for spaghetti code itself, but it has a family of pasta cousins in developer folklore. "Lasagna code" describes too many thin layers, and "ravioli code" describes a swarm of tiny objects whose interactions are hard to follow. Those are different problems, and only spaghetti is about tangled flow.

## Symptoms

- **You need a debugger to understand it.** Reading the code does not tell you which path runs for a given input; you have to step through it.
- **Flags that steer later code.** Booleans like `done`, `skip`, `retry`, or `isSpecial` are set in one branch and checked several branches later, so the meaning of a line depends on history.
- **Deep nesting.** Conditionals inside loops inside conditionals, the shape known as [Arrow Code](../arrow-code/).
- **Jumps out of the middle.** `break` and `continue` with labels, early returns buried at different depths, exceptions thrown to escape loops (see [Exceptions as Control Flow](../exceptions-as-control-flow/)). In older languages, `goto`.
- **Variables reused for different purposes.** `result` holds a count, then a status string, then an error.
- **Very long functions.** Spaghetti thrives in a [Long Function](../long-function/), because the tangles need room.
- **High complexity metrics.** [Cyclomatic complexity](https://en.wikipedia.org/wiki/Cyclomatic_complexity), introduced by Thomas McCabe in 1976, counts the independent paths through a function. Values in the dozens are common in spaghetti code.
- **In object-oriented code, objects that are really procedures.** Brown et al. describe object-oriented spaghetti as classes named after processes, with long methods, little use of inheritance or [polymorphism](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)), and few relationships between objects.
- **Asynchronous tangles.** Nested callbacks and promise chains that branch and rejoin, the asynchronous variety known as [Callback Hell](../callback-hell/).

## Causes

- **Patching instead of redesigning.** Each bug fix adds one more `if` at the point where the symptom appeared. After a few years, the function encodes its entire bug history.
- **Requirements that grew from one case to many.** The code was written for one shipping carrier, then a second carrier was bolted on with a flag, then a third with another flag.
- **No model of the states involved.** When the domain has states and transitions (an order, a shipment, a payment) but the code does not represent them explicitly, the states end up encoded as combinations of booleans.
- **Fear of changing structure.** Without tests, restructuring feels risky, so developers add branches instead.
- **Inexperience or language habits.** Developers who learned in languages with `goto` or global variables, or who have never seen [structured programming](https://en.wikipedia.org/wiki/Structured_programming) explained, may not recognize the tangle as a problem.
- **Time pressure.** Untangling takes thinking time; adding a branch takes a minute.

## Consequences

- **Bugs hide in path combinations.** With a dozen flags, the number of possible paths explodes. Many of them were never tested, and some produce nonsense.
- **Fixes cause regressions.** Changing one branch alters a flag that another branch depends on, so a fix in one place breaks something elsewhere in the same function.
- **Review is ineffective.** A reviewer reading a diff cannot see which paths it affects, so reviews approve changes they do not understand.
- **Testing needs exhaustive cases.** Because behavior depends on history, unit tests need long setup to reach a particular state, and coverage numbers flatter the real situation.
- **Knowledge silos form.** The one person who understands the function becomes its permanent owner.

Spaghetti code is a code-level problem. When the same lack of structure shows up between modules, with dependencies running in every direction, you have a [Big Ball of Mud](../big-ball-of-mud/). The two usually appear together, but you can fix spaghetti one function at a time, which makes it a good place to start.

## Example

A logistics service receives tracking events from carriers and updates shipments. The function below started small and absorbed one special case per incident.

```typescript
type CarrierEvent = {
  trackingNumber: string;
  carrier: "acme" | "rapid" | "postal";
  code: string;
  occurredAt: string;
};

type ShipmentStatus = "label-created" | "in-transit" | "out-for-delivery" | "delivered" | "exception" | "returned";

interface Shipment { id: string; status: ShipmentStatus; attempts: number; customerEmail: string }

declare const shipments: {
  find(trackingNumber: string): Promise<Shipment | undefined>;
  save(s: Shipment): Promise<void>;
};
declare function notify(email: string, message: string): Promise<void>;

export async function handleCarrierEvents(events: CarrierEvent[]): Promise<number> {
  let processed = 0;
  let notifyCustomer = false;
  let msg = "";
  outer: for (const e of events) {
    const s = await shipments.find(e.trackingNumber);
    if (s) {
      if (s.status !== "delivered" && s.status !== "returned") {
        let code = e.code;
        if (e.carrier === "rapid") {
          if (code === "D1" || code === "D2") code = "DL";
          else if (code === "OFD") code = "OD";
        } else if (e.carrier === "postal") {
          if (code.startsWith("9")) { code = "EX"; }
        }
        if (code === "DL") {
          s.status = "delivered";
          notifyCustomer = true;
          msg = "Your package was delivered";
        } else if (code === "OD") {
          if (s.status === "exception") {
            msg = "";
            continue outer; // ignore, exception wins until support clears it
          }
          s.status = "out-for-delivery";
          notifyCustomer = s.attempts === 0;
          msg = "Out for delivery today";
        } else if (code === "EX") {
          s.attempts++;
          if (s.attempts >= 3) {
            s.status = "returned";
            msg = "Your package is being returned";
            notifyCustomer = true;
          } else {
            s.status = "exception";
          }
        } else {
          if (s.status === "label-created") s.status = "in-transit";
          else { processed++; continue; }
        }
        await shipments.save(s);
        if (notifyCustomer && msg) await notify(s.customerEmail, msg);
        processed++;
      }
    }
  }
  return processed;
}
```

Try answering a few questions from the code alone. After an "EX" event with fewer than three attempts, is the customer notified? It depends on whether an earlier event in the same batch set `notifyCustomer` to true, because the flag is never reset. Can a returned shipment go back to in-transit? No, but you only learn that from a condition twelve lines above. Is an unknown event for an in-transit shipment counted as processed? Yes, through a `continue` that skips the save. Every one of these answers requires tracing, and the first one is a bug that has been sending stale "Out for delivery today" emails.

## Refactored solution

The tangle comes from three concerns braided together: translating carrier codes, deciding the shipment's next state, and performing side effects. Separate them, and make the states explicit with a [Finite State Machine](../finite-state-machine/). Use [Decompose Conditional](../decompose-conditional/) and [Replace Nested Conditional with Guard Clauses](../replace-nested-conditional-with-guard-clauses/) to flatten what remains.

```typescript
type Signal = "delivered" | "out-for-delivery" | "exception" | "scan";

const carrierCodes: Record<CarrierEvent["carrier"], (code: string) => Signal> = {
  acme: (c) => (c === "DL" ? "delivered" : c === "OD" ? "out-for-delivery" : c === "EX" ? "exception" : "scan"),
  rapid: (c) => (c === "D1" || c === "D2" ? "delivered" : c === "OFD" ? "out-for-delivery" : "scan"),
  postal: (c) => (c.startsWith("9") ? "exception" : c === "DL" ? "delivered" : "scan"),
};

type Transition = { status: ShipmentStatus; attempts: number; notice?: string };

const MAX_ATTEMPTS = 3;

// Pure: given the current shipment and a signal, decide what happens next.
export function nextState(s: Shipment, signal: Signal): Transition | undefined {
  if (s.status === "delivered" || s.status === "returned") return undefined;

  switch (signal) {
    case "delivered":
      return { status: "delivered", attempts: s.attempts, notice: "Your package was delivered" };
    case "out-for-delivery":
      if (s.status === "exception") return undefined;
      return {
        status: "out-for-delivery",
        attempts: s.attempts,
        notice: s.attempts === 0 ? "Out for delivery today" : undefined,
      };
    case "exception": {
      const attempts = s.attempts + 1;
      return attempts >= MAX_ATTEMPTS
        ? { status: "returned", attempts, notice: "Your package is being returned" }
        : { status: "exception", attempts };
    }
    case "scan":
      return s.status === "label-created" ? { status: "in-transit", attempts: s.attempts } : undefined;
  }
}

// Imperative shell: load, decide, save, notify. One event at a time, no carried flags.
export async function handleCarrierEvents(events: CarrierEvent[]): Promise<number> {
  let applied = 0;
  for (const event of events) {
    const shipment = await shipments.find(event.trackingNumber);
    if (!shipment) continue;

    const transition = nextState(shipment, carrierCodes[event.carrier](event.code));
    if (!transition) continue;

    await shipments.save({ ...shipment, status: transition.status, attempts: transition.attempts });
    if (transition.notice) await notify(shipment.customerEmail, transition.notice);
    applied++;
  }
  return applied;
}

// Usage: the decision logic is now testable with plain values.
const sample: Shipment = { id: "s-1", status: "exception", attempts: 1, customerEmail: "a@example.com" };
console.assert(nextState(sample, "out-for-delivery") === undefined);
console.assert(nextState(sample, "exception")?.status === "exception");
console.assert(nextState({ ...sample, attempts: 2 }, "exception")?.status === "returned");
```

Each piece now answers one question. Carrier translation is a lookup table, so adding a carrier is one entry, not another branch. `nextState` is a [pure function](https://en.wikipedia.org/wiki/Pure_function) whose behavior you can read case by case and test without mocks, and TypeScript checks that every signal is handled. The loop body has no flags that survive between iterations, which removes the stale-notification bug by construction. The return value also changed meaning slightly, from "events we touched" to "transitions applied"; make that kind of decision consciously, with the callers, rather than preserving an accident.

How to get there safely on real code:

1. **Pin behavior first.** Write [Characterization Test](../characterization-test/) cases that feed recorded inputs and assert on outputs and side effects, bugs included. Fix bugs as separate, visible changes.
2. **Separate decisions from effects.** Pull pure logic out with [Extract Function](../extract-function/) so you can test it directly. This is the [Functional Core, Imperative Shell](../functional-core-imperative-shell/) idea in miniature.
3. **Replace flags with values.** Return a result describing what to do instead of setting booleans that later code checks.
4. **Name the states.** If booleans combine to describe states, replace them with a union type or a state machine.
5. **Flatten with guard clauses.** Handle the exits first, then let the main path run at one level of indentation.
6. **Consider polymorphism when branches grow behavior.** If each case grows its own logic, [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/) or the [State](../state/) pattern gives each case its own home.

## When to use

Tangled control flow is never good design, but there are times when leaving it alone is sensible:

- **Generated code.** Parsers, lexers, and state tables produced by tools are often a mass of jumps. Nobody reads or edits them, and the generator's input is the real source.
- **Hand-tuned hot paths.** A carefully measured inner loop in a codec or a parser may use flags and jumps for speed. Keep it small, isolated, heavily tested, and commented with the reason.
- **One-off scripts.** A data migration that runs once and is deleted does not need to be beautiful.
- **Code scheduled for removal.** If the module is being replaced, untangling it may be wasted work. Contain it and move on.

## When to not use

- **Business rules that change often.** Pricing, eligibility, and workflow code is edited constantly, and every tangle multiplies the cost of each edit.
- **Code several people maintain.** If understanding it requires its author, it is a risk to the team.
- **Anywhere bugs are expensive.** Payments, healthcare, and safety-related logic need paths a reviewer can verify.
- **When you are about to add another branch.** That is the cheapest moment to restructure, because you already have the context loaded and a reason to test the area.
- **Asynchronous workflows.** Tangled callbacks hide error handling and cancellation; use `async`/`await` and explicit states instead.

## Related patterns

- [Big Ball of Mud](../big-ball-of-mud/): the same lack of structure at the module and system level.
- [Arrow Code](../arrow-code/): deeply nested conditionals, a common shape of spaghetti.
- [Long Function](../long-function/): the smell that gives spaghetti room to grow.
- [Conditional Complexity](../conditional-complexity/): conditionals multiplying until behavior is hard to predict.
- [Callback Hell](../callback-hell/): the asynchronous form of tangled flow.
- [Decompose Conditional](../decompose-conditional/) and [Replace Nested Conditional with Guard Clauses](../replace-nested-conditional-with-guard-clauses/): the first refactorings to reach for.
- [Finite State Machine](../finite-state-machine/) and [State](../state/): explicit models that replace flag combinations.
- [God Object](../god-object/): a class-level hoarding problem; god objects often contain spaghetti methods, but the two are fixed differently.

## References and further reading

- Edsger W. Dijkstra, "Go To Statement Considered Harmful", *Communications of the ACM*, 11(3), 1968. The letter that launched the structured programming debate. <https://doi.org/10.1145/362929.362947>
- Corrado Böhm and Giuseppe Jacopini, "Flow Diagrams, Turing Machines and Languages with Only Two Formation Rules", *Communications of the ACM*, 9(5), 1966. The result that sequence, selection, and iteration suffice.
- Donald E. Knuth, "Structured Programming with go to Statements", *ACM Computing Surveys*, 6(4), 1974. A nuanced counterpoint about when jumps are justified.
- Thomas J. McCabe, "A Complexity Measure", *IEEE Transactions on Software Engineering*, SE-2(4), 1976. The definition of cyclomatic complexity.
- William J. Brown, Raphael C. Malveau, Hays W. McCormick III, and Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. Includes Spaghetti Code as a software development anti-pattern.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Decompose Conditional, guard clauses, and polymorphism refactorings. <https://refactoring.com/>
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Characterization tests and seams for untangling untested code.
- Wikipedia, "Spaghetti code". <https://en.wikipedia.org/wiki/Spaghetti_code>
