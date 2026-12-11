---
title: Dead Code
slug: dead-code
category: code-smells
kind: code-smell
summary: Code that can never run, or whose results nobody uses, kept in the codebase where it costs reading, testing, and maintenance time while delivering nothing.
aliases:
  - Unused Code
  - Unreachable Code
  - Zombie Code
tags:
  - maintainability
  - refactoring
  - code-quality
  - cleanup
related:
  - remove-dead-code
  - lava-flow
  - speculative-generality
  - boat-anchor
  - feature-toggle
  - comments-code-smell
  - lazy-element
  - you-arent-gonna-need-it
---

# Dead Code

## Summary

[Dead code](https://en.wikipedia.org/wiki/Dead_code) is code that no longer does anything useful: functions nobody calls, branches no input can reach, parameters that are always ignored, feature flags that have been "on" for two years, and blocks of commented-out code that someone meant to restore. It still has to be read, compiled, reviewed, migrated, and kept passing its tests, so it costs you money every month while delivering nothing. The fix is almost always to delete it, because version control remembers it for you.

## Symptoms

- A function, class, or export with no callers, or whose only callers are its own tests.
- A branch guarded by a condition that cannot be true, such as a check for a status value that the type no longer allows, or code after an unconditional `return` or `throw`. Compilers call this [unreachable code](https://en.wikipedia.org/wiki/Unreachable_code).
- A parameter that every caller passes and the function never reads, or a return value every caller discards.
- A feature toggle whose value has been the same in every environment for months, leaving one side of every `if` permanently dead.
- Blocks of commented-out code, often with a note like "keep until migration is done" and a date long past.
- Files named `legacy-`, `old-`, or `-v1` that still compile and still appear in search results.
- Tools report it: the TypeScript compiler with `noUnusedLocals` and `noUnusedParameters`, ESLint's `no-unused-vars` and `no-unreachable`, or a project-wide scanner such as Knip that finds unused files, exports, and dependencies.

## Why it hurts

Dead code is not free just because it never runs. Every reader who meets it has to work out whether it matters. A developer fixing a bug in tax calculation finds two functions, `calculateTax` and `calculateTaxV2`, and has to trace callers to learn that only one is live. If they guess wrong, they fix the dead one, ship, and the bug is still there.

It also **lies about the system**. A `case` for a payment method you stopped supporting suggests you still support it. New team members build their mental model from what the code says, and dead branches teach them a system that no longer exists.

It **taxes every change**. A rename, a library upgrade, or a type change has to update dead code too, or the build breaks. Teams spend real hours migrating code that has no callers to a new API version.

It **inflates test suites and coverage numbers**. Tests that exercise dead functions pass forever, take time on every build, and make coverage look better than the coverage of live behavior really is.

Finally, dead code can **come back to life by accident**, which is the most dangerous outcome. The best-known case is the 2012 trading loss at [Knight Capital Group](https://en.wikipedia.org/wiki/Knight_Capital_Group). Code for an old function, unused for years, was still present on servers, and a new release repurposed a flag that had once activated it. One server missed the deployment, the flag woke the old code, and the firm lost about 440 million dollars in under an hour. Deleting the old code would have removed that path entirely.

## Causes

- **Fear of deleting.** "Someone might need it" feels safer than removing it. This fear, accumulated over years, is the [Lava Flow](../lava-flow/) anti-pattern; dead code is the residue it leaves in individual files.
- **Requirements changed.** A product decision retires a feature, the user interface entry point is removed, and the code behind it stays.
- **Incomplete refactoring.** A developer writes a new implementation, switches the callers, and forgets to delete the old one.
- **Feature toggles that were never cleaned up.** Release toggles are meant to be short-lived; without a removal date they become permanent forks with one dead side. See [Feature Toggle](../feature-toggle/).
- **Code written for the future.** Hooks and options added "in case we need them" that nobody ever needed. That is [Speculative Generality](../speculative-generality/); once it is clear the need will not come, it is dead code.
- **Copy and paste.** A developer copies a module and only uses half of it.
- **Weak tooling.** Large codebases with dynamic dispatch, reflection, or string-based routing make it hard to prove that something is unused, so nobody tries.

## Example

An order service has grown over three years. The team moved to a new pricing engine last year, retired check payments, and turned on a "new checkout" toggle everywhere in March.

```typescript
type PaymentMethod = "card" | "bank_transfer" | "wallet";

interface Order {
  id: string;
  lines: { sku: string; unitPriceCents: number; quantity: number }[];
  paymentMethod: PaymentMethod;
}

const flags = { newCheckout: true }; // on in every environment since March

export function totalCents(order: Order, legacyRounding = false): number {
  const sum = order.lines.reduce((acc, l) => acc + l.unitPriceCents * l.quantity, 0);
  // if (legacyRounding) {
  //   return Math.floor(sum / 100) * 100; // removed for EU launch, keep for now
  // }
  return sum;
}

// Old pricing engine. Replaced by PricingEngineV2 in the 2.0 release.
export function totalCentsLegacy(order: Order): number {
  let sum = 0;
  for (const line of order.lines) sum += line.unitPriceCents * line.quantity;
  return Math.round(sum * 1.0);
}

export function paymentInstructions(order: Order): string {
  if (!flags.newCheckout) {
    return "Please complete payment on the next page.";
  }
  switch (order.paymentMethod) {
    case "card":
      return "Your card will be charged when the order ships.";
    case "bank_transfer":
      return `Transfer the total to account 12-3456, reference ${order.id}.`;
    case "wallet":
      return "Approve the payment in your wallet app.";
    default:
      // Checks were retired in 2023, but just in case.
      if ((order.paymentMethod as string) === "check") {
        return "Mail your check to 100 Main St.";
      }
      throw new Error(`Unknown payment method ${order.paymentMethod}`);
  }
}

export function placeOrder(order: Order): { total: number; instructions: string } {
  const total = totalCents(order, false);
  return { total, instructions: paymentInstructions(order) };
}
```

There are five kinds of dead code in about forty lines. The `legacyRounding` parameter is always `false` and is only read in a comment. The commented-out block is a fossil. `totalCentsLegacy` has no callers (a project-wide search and Knip both confirm it). The `!flags.newCheckout` branch cannot run in any environment. The "check" branch can only be reached by bypassing the type system, and the type no longer admits checks. The cleaned version keeps every live behavior and nothing else:

```typescript
type PaymentMethod = "card" | "bank_transfer" | "wallet";

interface Order {
  id: string;
  lines: { sku: string; unitPriceCents: number; quantity: number }[];
  paymentMethod: PaymentMethod;
}

export function totalCents(order: Order): number {
  return order.lines.reduce((acc, l) => acc + l.unitPriceCents * l.quantity, 0);
}

export function paymentInstructions(order: Order): string {
  switch (order.paymentMethod) {
    case "card":
      return "Your card will be charged when the order ships.";
    case "bank_transfer":
      return `Transfer the total to account 12-3456, reference ${order.id}.`;
    case "wallet":
      return "Approve the payment in your wallet app.";
    default: {
      const unreachable: never = order.paymentMethod;
      throw new Error(`Unknown payment method ${String(unreachable)}`);
    }
  }
}

export function placeOrder(order: Order): { total: number; instructions: string } {
  return { total: totalCents(order), instructions: paymentInstructions(order) };
}
```

The `never` check in the `default` branch is not dead code. It is an exhaustiveness check: the compiler proves the branch unreachable today and fails the build if someone adds a payment method without handling it. That is the difference between a deliberate guard and leftover clutter. Removing the toggle also means deleting it from the flag service, so nobody can flip it back and wake the old path.

## Refactorings that help

- [Remove Dead Code](../remove-dead-code/): the core move. Delete it, commit with a message that says what was removed and why, and rely on version control if you ever need it back.
- [Change Function Declaration](../change-function-declaration/): remove unused parameters, which often makes further dead code visible in callers.
- [Inline Function](../inline-function/) and [Inline Class](../inline-class/): when what remains after deletion is a thin wrapper with nothing left to say.
- [Collapse Hierarchy](../collapse-hierarchy/): when deleting a dead subclass leaves a hierarchy with one member.

Practical steps that make deletion safe:

1. Prove it is unused. Use the compiler and a scanner for static references, then check the dynamic ones: reflection, routes registered by string, message handlers, scheduled jobs, and public APIs consumed by other teams.
2. For anything reachable from outside, add a log line or a counter first and watch production for a few weeks. Zero hits over a full business cycle (including month-end jobs) is strong evidence.
3. Delete in a small, separate commit so it is easy to review and easy to revert.
4. Turn on `noUnusedLocals`, `noUnusedParameters`, and a dead-export scanner in continuous integration so new dead code is caught at review time.

## When to use

Tolerating code that looks dead is reasonable in a few narrow cases:

- **Public library APIs.** An exported function with no callers in your repository may have many callers in your users' code. Deprecate it, announce a removal version, and delete it then.
- **Code reachable only dynamically.** Plugin entry points, reflection targets, and framework hooks may look unused to static tools. Mark them so tools and people know they are live.
- **A toggle that is still in an active rollout.** Both sides are live until the rollout ends; it becomes dead code the day the rollout finishes.
- **Exhaustiveness checks and defensive assertions** such as the `never` branch above. They are unreachable by design and they earn their place.
- **During a short, planned migration**, when old and new paths coexist behind [Branch by Abstraction](../branch-by-abstraction/) and the removal is scheduled.

## When to not use

Delete the code when:

- It is commented out. Version control keeps history; comments are not an archive.
- A function or module has had no production calls for a full business cycle and no external consumers.
- A feature toggle has been fully on (or fully off) everywhere and the rollout is over.
- The code depends on a library, service, or schema you are trying to remove. Dead code is often what blocks an upgrade.
- You are about to change or migrate it. Never port dead code to a new framework.
- It contains a dormant path that could be reactivated by configuration, as in the Knight Capital case. Dormant code that can still be switched on is a risk, not an archive.

## Related patterns

- [Remove Dead Code](../remove-dead-code/): the refactoring that cures this smell.
- [Lava Flow](../lava-flow/): the anti-pattern (an organizational habit of never deleting) that produces dead code at scale. Dead code is the symptom in a file; Lava Flow is the process failure across a system.
- [Speculative Generality](../speculative-generality/): code written for needs that never arrived. It is unused from birth rather than abandoned later, but the cure is the same.
- [Lazy Element](../lazy-element/): code that runs but does too little to justify itself. Dead code does nothing at all.
- [Boat Anchor](../boat-anchor/): an unused component or library kept because it was expensive to acquire.
- [Feature Toggle](../feature-toggle/): a major source of dead branches when toggles outlive their rollout.
- [Comments](../comments-code-smell/): commented-out code is both smells at once.
- [You Aren't Gonna Need It](../you-arent-gonna-need-it/): the principle that prevents much dead code from being written.

## References and further reading

- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. Lists Dead Code among its smells, with exercises.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Describes the Remove Dead Code refactoring. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, online catalog of refactorings. <https://refactoring.com/catalog/>
- Pete Hodgson, "Feature Toggles (aka Feature Flags)", martinfowler.com, 2017. Covers toggle lifecycles and removal. <https://martinfowler.com/articles/feature-toggles.html>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. Argues against commented-out code.
- TypeScript documentation, "noUnusedLocals" compiler option. <https://www.typescriptlang.org/tsconfig/#noUnusedLocals>
- ESLint documentation, "no-unreachable" rule. <https://eslint.org/docs/latest/rules/no-unreachable>
- Knip, a tool for finding unused files, exports, and dependencies in JavaScript and TypeScript projects. <https://knip.dev/>
- Wikipedia, "Dead code". <https://en.wikipedia.org/wiki/Dead_code>
- Wikipedia, "Knight Capital Group". <https://en.wikipedia.org/wiki/Knight_Capital_Group>
