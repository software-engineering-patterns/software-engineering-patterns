---
title: Replace Command with Function
slug: replace-command-with-function
category: refactorings
kind: refactoring
summary: Turn a command object that does nothing more than run one calculation back into a plain function, so callers stop paying for an object they never needed.
aliases: []
tags:
  - refactoring
  - functions
  - simplification
  - command
related:
  - replace-function-with-command
  - command
  - inline-function
  - extract-function
  - lazy-element
  - speculative-generality
  - pure-function
  - closure
---

# Replace Command with Function

## Summary

Replace Command with Function takes a command object, a class whose whole job is to be constructed with some inputs and then run through an `execute` or `run` method, and turns it back into an ordinary function. You keep the behavior and lose the ceremony: no constructor, no fields standing in for local variables, no two-step "build then call". It is the inverse of [Replace Function with Command](../replace-function-with-command/), and Martin Fowler added it to the second edition of *Refactoring* because commands that once earned their keep often stop doing so.

## Motivation

A command object is a function wrapped in an object. The [Command](../command/) pattern from the Gang of Four book gives that wrapper real powers: you can queue it, log it, undo it, pass it around before deciding to run it, or build it up in stages with extra setter methods before execution. Fowler's own Replace Function with Command describes a further, more modest use: when a long function has many local variables tangled together, turning those locals into fields of a command object makes it far easier to break the function apart with [Extract Function](../extract-function/).

All of those powers cost something. To use a command, a reader has to understand a class, a constructor, a set of fields, and a convention that `execute` must be called exactly once after construction. A caller writes `new PayrollCalculator(employee, period).execute()` where `calculatePay(employee, period)` would say the same thing. Tests construct an object only to throw it away. Tooling such as "find all references" lands on the class instead of the behavior.

When none of the command's extra powers are in use, that cost buys nothing. Typical ways you end up there:

- **The tangle was untangled.** You turned a long function into a command so you could split it up. Now the pieces are small, clear private methods that take arguments, and the fields add no value.
- **The features never arrived.** Someone built the command anticipating undo, a job queue, or [dependency injection](https://en.wikipedia.org/wiki/Dependency_injection) of a strategy, and none of it was ever wired up. That is [Speculative Generality](../speculative-generality/).
- **A framework habit leaked in.** Codebases that grew up around a command bus, or around languages that lacked first-class functions, tend to wrap every operation in a class out of habit. In TypeScript, [functions are first-class values](https://en.wikipedia.org/wiki/First-class_function): you can pass them, store them, and close over state with a [closure](../closure/) without inventing a class.
- **The command is a [Lazy Element](../lazy-element/).** It is called from one or two places, always as construct-then-execute on the same line.

Fowler's guidance is simple: if the function is not too complex, a command is more trouble than it is worth, and you should turn it back into a regular function. The question to ask is whether anything in the codebase treats the command as an object, rather than as a delayed function call. If nothing does, collapse it.

## Mechanics

These are the steps Fowler gives, expanded for TypeScript. Keep the tests green after each one.

1. **Apply [Extract Function](../extract-function/) to the construction and the call together.** Create a function that builds the command and immediately calls its execute method. Name it after what the command computes. This function becomes the new public entry point.
2. **Redirect every caller to the new function.** Search for every `new CommandName(` and every place the class is referenced. In TypeScript with `strict` on, making the class non-exported temporarily is a quick way to let the compiler list the stragglers.
3. **Inline the helper methods the execute method calls.** For each private method that execute (or another helper) uses, apply [Inline Function](../inline-function/) into the execute method, or leave a helper as a separate module-level function if it has a good name and genuinely stands on its own. Either way, the command's methods should stop depending on `this`.
4. **Turn each field into a local variable or a parameter.** Fields that the constructor set from arguments become parameters of the execute method. Fields that execute computes become local `const` declarations, ideally declared where they are first assigned. Change one field at a time and run the tests.
5. **Move the constructor's arguments into execute and inline execute into the wrapper function.** The wrapper from step 1 now contains the whole computation.
6. **Delete the command class.** Run the tests one last time and commit.

If step 4 shows that one field is read by many helpers and assigned in only one place, that is fine: pass it as an argument. If several fields are read everywhere, consider whether the computation is really one cohesive object after all; see the "When to not use" section.

## Example

A payroll service has a command that calculates gross pay for one employee over one pay period. It started life when the calculation was a 150-line function, and someone used Replace Function with Command to make it tractable. The calculation has since been simplified, but the class remains.

```typescript
interface Employee {
  id: string;
  hourlyRateCents: number;
  isExempt: boolean;
  unionContract: boolean;
}

interface TimeEntry {
  date: string; // ISO date
  hours: number;
}

interface PayPeriod {
  start: string;
  end: string;
  entries: TimeEntry[];
}

const OVERTIME_THRESHOLD_HOURS = 40;
const OVERTIME_MULTIPLIER = 1.5;
const DOUBLE_TIME_AFTER_OVERTIME_HOURS = 12; // union contract rule

export class GrossPayCalculator {
  private totalHours = 0;
  private overtimeHours = 0;

  constructor(
    private readonly employee: Employee,
    private readonly period: PayPeriod,
  ) {}

  execute(): number {
    this.totalHours = this.period.entries.reduce((sum, e) => sum + e.hours, 0);
    this.overtimeHours = this.computeOvertimeHours();
    return this.basePay() + this.overtimePay();
  }

  private computeOvertimeHours(): number {
    if (this.employee.isExempt) return 0;
    return Math.max(0, this.totalHours - OVERTIME_THRESHOLD_HOURS);
  }

  private basePay(): number {
    const regularHours = this.totalHours - this.overtimeHours;
    return Math.round(regularHours * this.employee.hourlyRateCents);
  }

  private overtimePay(): number {
    const doubleTime = this.employee.unionContract &&
      this.overtimeHours > DOUBLE_TIME_AFTER_OVERTIME_HOURS;
    const multiplier = doubleTime ? 2 : OVERTIME_MULTIPLIER;
    return Math.round(this.overtimeHours * this.employee.hourlyRateCents * multiplier);
  }
}

// Usage, in two places in the payroll run
const gross = new GrossPayCalculator(employee, period).execute();
```

Nothing queues this command, logs it, retries it, or undoes it. Every caller builds it and runs it on the same line. The fields `totalHours` and `overtimeHours` are temporary variables in disguise: they are assigned in `execute` and read by helpers, which means the helpers only work if you call them in the right order. That hidden ordering is a [Temporary Field](../temporary-field/) smell.

**Step 1: wrap construction and call.**

```typescript
export function grossPay(employee: Employee, period: PayPeriod): number {
  return new GrossPayCalculator(employee, period).execute();
}
```

**Step 2: redirect callers.** Both call sites become `grossPay(employee, period)`, and the class loses its `export`. The compiler now confirms that nothing outside the module touches it.

**Steps 3 and 4: make the helpers independent of `this`.** Rather than inlining everything, the overtime rules have good names and are worth keeping as module-level functions. Each one gets the values it needs as parameters, and the two mutable fields become local constants.

```typescript
function overtimeHoursFor(employee: Employee, totalHours: number): number {
  if (employee.isExempt) return 0;
  return Math.max(0, totalHours - OVERTIME_THRESHOLD_HOURS);
}

function overtimeMultiplierFor(employee: Employee, overtimeHours: number): number {
  const doubleTime = employee.unionContract && overtimeHours > DOUBLE_TIME_AFTER_OVERTIME_HOURS;
  return doubleTime ? 2 : OVERTIME_MULTIPLIER;
}
```

**Steps 5 and 6: inline execute into the wrapper and delete the class.**

```typescript
export function grossPay(employee: Employee, period: PayPeriod): number {
  const totalHours = period.entries.reduce((sum, e) => sum + e.hours, 0);
  const overtimeHours = overtimeHoursFor(employee, totalHours);
  const regularHours = totalHours - overtimeHours;

  const basePay = Math.round(regularHours * employee.hourlyRateCents);
  const overtimePay = Math.round(
    overtimeHours * employee.hourlyRateCents * overtimeMultiplierFor(employee, overtimeHours),
  );
  return basePay + overtimePay;
}

// Usage
const gross = grossPay(employee, period);

// And it composes like any other function
const payroll = employees.map((e) => ({ id: e.id, grossCents: grossPay(e, periodFor(e)) }));
```

The result is shorter, and more importantly the data flow is visible. You can see that `overtimeHours` depends on `totalHours` because it is computed from it on the line above, rather than because one method happens to assign a field before another reads it. The function is a [pure function](../pure-function/), so tests are one-liners, and `grossPay` slots straight into `map`, which the command never did without an arrow wrapper.

## When to use

- **When every caller constructs the command and executes it immediately.** The two-step call is the clearest sign that the object is a function in costume.
- **When the command has no undo, queueing, logging, retry, or deferred execution.** None of the reasons for the [Command](../command/) pattern are present.
- **When the original reason for the command has gone away.** You introduced it to break up a tangled function, and the tangle is gone; the remaining helpers can take parameters.
- **When fields are really temporaries.** Fields assigned in `execute` and read by private helpers hide the order of operations. Local constants make it explicit.
- **When you want to compose or pass the behavior around.** A function can go straight into `map`, a pipeline, or a [higher-order function](../higher-order-function/); a command needs a wrapper.
- **When the class exists only because of a habit or a framework convention you have since dropped.** For example, after moving away from a command bus, leftover handler classes with a single method are good candidates.

## When to not use

- **When something treats the command as an object.** If commands are stored in an undo stack, serialized into a job queue, retried by a scheduler, or logged as audit records, the object identity and the data in its fields are the point. Keep the class.
- **When callers configure the command in stages.** Fowler notes that a command can offer extra methods to set options before execution, which suits operations with many optional parameters. If callers really do build it up over several statements, a plain function would need a large options object or several variants. Weigh that against [Introduce Parameter Object](../introduce-parameter-object/) before collapsing.
- **When the command is still complex.** If execute calls a dozen helpers that share several intermediate values, turning every field into a parameter produces a [Long Parameter List](../long-parameter-list/) on every helper. Finish simplifying first, or accept that the command is the right shape for now.
- **When the command is part of a published interface.** Library users or plugins may construct it, subclass it, or depend on its type. Removing it is a breaking change that needs [Change Function Declaration](../change-function-declaration/) style migration: add the function, deprecate the class, remove it later.
- **When it implements a shared interface for polymorphism.** If a dozen pricing rules all implement `PricingRule.apply()` and get selected at run time, each one is a [Strategy](../strategy/) rather than a lazy command. You could replace each with a function of the same signature, which is often nicer in TypeScript, but that is a broader design change, not this refactoring.

## Inverse refactoring

[Replace Function with Command](../replace-function-with-command/) goes the other way. Use it when a function is long and its local variables make Extract Function painful, or when you genuinely need the command's capabilities: undo, deferred execution, staged configuration, or a uniform interface for a queue. It is common to apply the two in sequence: turn a function into a command to break it apart, then once the pieces are small and take explicit arguments, turn the command back into a function. Fowler presents exactly this round trip as a legitimate use of the pair.

## Related patterns

- [Replace Function with Command](../replace-function-with-command/): the inverse; wrap a function in an object when you need the object's powers.
- [Command](../command/): the design pattern whose benefits justify keeping a command; if none apply, this refactoring removes it.
- [Inline Function](../inline-function/): used during the mechanics to fold the command's helpers back into one body.
- [Extract Function](../extract-function/): used in the first step to create the new entry point, and afterward to name pieces of the resulting function.
- [Lazy Element](../lazy-element/): the code smell a do-nothing command class exhibits.
- [Speculative Generality](../speculative-generality/): the smell behind commands built for flexibility that never arrived.
- [Temporary Field](../temporary-field/): fields that only hold values during execute are temporaries, and become locals here.
- [Pure Function](../pure-function/): the usual end state, easy to test and compose.
- [Closure](../closure/): the TypeScript-native way to capture state for deferred execution without a class.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 11, "Refactoring APIs", presents Replace Function with Command and Replace Command with Function as a pair. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Replace Command with Function", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/replaceCommandWithFunction.html>
- Martin Fowler, "Replace Function with Command", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/replaceFunctionWithCommand.html>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original Command pattern, with undo, queueing, and logging as its motivating uses.
- Peter Norvig, "Design Patterns in Dynamic Languages", 1996. Argues that many Gang of Four patterns, Command among them, become simpler or invisible with first-class functions. <https://norvig.com/design-patterns/>
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007. Discusses Method Object, the same "function as an object" move, and when it pays off.
- Wikipedia, "Command pattern". <https://en.wikipedia.org/wiki/Command_pattern>
- Wikipedia, "Function object". <https://en.wikipedia.org/wiki/Function_object>
