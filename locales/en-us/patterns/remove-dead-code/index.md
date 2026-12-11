---
title: Remove Dead Code
slug: remove-dead-code
category: refactorings
kind: refactoring
summary: Delete code that can never run or whose results are never used, and trust version control to remember it.
aliases:
  - Delete Dead Code
tags:
  - refactoring
  - dead-code
  - maintainability
  - tooling
related:
  - dead-code
  - speculative-generality
  - lava-flow
  - feature-toggle
  - you-arent-gonna-need-it
  - boat-anchor
  - comments-code-smell
  - remove-flag-argument
---

# Remove Dead Code

## Summary

Remove Dead Code deletes functions, classes, branches, parameters, exports, and commented-out blocks that are never executed or whose results are never used. It is the simplest [refactoring](https://en.wikipedia.org/wiki/Code_refactoring) to describe and one of the hardest to do with confidence, because proving that code is dead takes more care than deleting it. Martin Fowler gives it a short entry in the second edition of *Refactoring* with a blunt message: if code is not used, delete it, because version control keeps a copy if you ever need it back.

## Motivation

Dead code costs money every day it stays. Readers have to work out whether it matters before they can ignore it. Search results fill up with callers and definitions that lead nowhere. Refactorings and upgrades have to keep it compiling. Tests may still cover it, so the suite runs longer and someone keeps fixing tests for behavior no customer can reach. Security scanners flag vulnerabilities in dependencies that only the dead code uses. And sometimes dead code comes back to life by accident, which is far worse than any of those.

The best known example of that last risk is the Knight Capital incident of August 2012. Old trading logic called Power Peg had been unused for years but was still deployed. A new release reused the flag that once activated it, and one of eight servers did not receive the new code. When the flag was turned on, that server ran the dormant logic, and the firm lost more than 400 million US dollars in about 45 minutes. Removing the old code years earlier would have made the reused flag harmless.

People keep dead code for understandable reasons: "we might need it again", "I am not sure it is really unused", "it documents how we used to do it". Fowler's answer to the first and third is version control. Git remembers every line you deleted, with the commit that deleted it and the reason in its message. If you are worried about finding it again, mention the removed function's name in the commit message so a search of the log finds it. Commented-out code is the clearest case: it cannot run, it does not get refactored with its surroundings, and it rots quickly into something that would not compile if uncommented. Delete it.

The second reason, uncertainty, is the real work of this refactoring. That is where most of the mechanics below go.

This entry is about the act of removal. The [Dead Code](../dead-code/) entry describes the smell: how to recognize it and why it accumulates. At larger scale, the same problem shows up as the [Lava Flow](../lava-flow/) anti-pattern, where nobody dares remove hardened, undocumented code, and as a [Boat Anchor](../boat-anchor/), a component kept around with no use. Code written for a future that never arrived is [Speculative Generality](../speculative-generality/); removing it is often the same operation.

## Mechanics

1. **Find candidates with tools.** Let the compiler and linters do the first pass. In TypeScript, enable `noUnusedLocals` and `noUnusedParameters` in `tsconfig.json`, and leave `allowUnreachableCode` unset or `false` so unreachable statements are reported. ESLint's `no-unused-vars` and `no-unreachable` rules cover similar ground. Unused exports, files, and package dependencies across a whole project need a project-wide tool such as Knip. Test coverage reports point at code your tests never reach, which is a hint, not proof.
2. **Check whether the code can be referenced from outside the code you can see.** Exported functions in a published library, public HTTP endpoints, message handlers, scheduled jobs, serverless entry points named in deployment configuration, and anything looked up by string (dependency injection tokens, `handlers[eventType]`, template names, reflection) can have callers that no static search will find. Search configuration, infrastructure code, and other repositories as well as source.
3. **When static evidence is not enough, gather runtime evidence.** Add a log line or a metric to the suspected dead path and deploy it. If nothing has hit it after a period that covers your business cycles (month-end jobs, annual reports, rare customer types), you have good evidence. This technique is sometimes called a tombstone.
4. **Delete the code.** Delete the whole thing, including its tests, its configuration entries, its feature flag, and any dependencies that only it used. Do not comment it out.
5. **Run the tests and the build.** The compiler will now report anything that still referenced the deleted code. Each report is either a live caller you missed (stop and reconsider) or more dead code to remove (continue).
6. **Commit with a message that names what was removed and why you believe it was dead.** This makes it findable in the history and gives the next person your reasoning.
7. **Repeat.** Removing one dead function often makes its private helpers dead too. The compiler will show you; keep going until the warnings stop.

For a published library or a public API, removal is a breaking change even when you believe nobody calls the code. Mark it deprecated first, with the `@deprecated` JSDoc tag in TypeScript so editors show it struck through, announce the removal, and delete it in the next major version according to [Semantic Versioning](../semantic-versioning/).

## Example

A payments module has been through a few migrations. Here is the relevant part:

```typescript
import { legacyGatewayClient } from "./legacy-gateway";
import { gatewayClient, type ChargeResult } from "./gateway";
import { flags } from "./flags";

export interface ChargeRequest {
  customerId: string;
  amountCents: number;
  currency: "USD" | "EUR";
  idempotencyKey: string;
}

export async function charge(request: ChargeRequest, retries = 0): Promise<ChargeResult> {
  if (flags.isEnabled("use-new-gateway")) {
    return gatewayClient.charge(request);
  }
  // Old path, kept until the migration is complete.
  return legacyGatewayClient.charge({
    customer: request.customerId,
    amount: request.amountCents / 100,
    currency: request.currency,
  });
}

export function formatAmountForLegacy(cents: number): string {
  return (cents / 100).toFixed(2);
}

export async function refund(chargeId: string, amountCents: number): Promise<void> {
  if (amountCents <= 0) {
    throw new RangeError("Refund amount must be positive");
    console.warn("ignored non-positive refund", chargeId);
  }
  // const fee = Math.round(amountCents * 0.029) + 30;
  // await legacyGatewayClient.refundFee(chargeId, fee);
  await gatewayClient.refund(chargeId, amountCents);
}
```

There are five kinds of dead code here:

- The `console.warn` after `throw` is unreachable. TypeScript flags it with diagnostic 7027, "Unreachable code detected", which becomes a compile error when `allowUnreachableCode` is `false`.
- The commented-out fee calculation cannot run at all.
- The `retries` parameter is never read. `noUnusedParameters` reports it.
- `formatAmountForLegacy` is exported, so the compiler does not complain. A project-wide search finds no importers, and Knip reports it as an unused export.
- The legacy branch in `charge` is dead only in practice: the `use-new-gateway` flag has been enabled for 100 percent of traffic for two months. No tool can tell you this. Your [feature toggle](../feature-toggle/) system can: check the flag's state in every environment, then check the flag's evaluation metrics to confirm the off branch has not been taken.

Before deleting the exported function and the legacy path, check for callers that a search would miss. Is `charge` called with a `retries` argument from another package in the monorepo? Does any script or notebook import `formatAmountForLegacy`? Here the answer is no, so delete everything, in small commits, running the tests after each:

```typescript
import { gatewayClient, type ChargeResult } from "./gateway";

export interface ChargeRequest {
  customerId: string;
  amountCents: number;
  currency: "USD" | "EUR";
  idempotencyKey: string;
}

export async function charge(request: ChargeRequest): Promise<ChargeResult> {
  return gatewayClient.charge(request);
}

export async function refund(chargeId: string, amountCents: number): Promise<void> {
  if (amountCents <= 0) {
    throw new RangeError("Refund amount must be positive");
  }
  await gatewayClient.refund(chargeId, amountCents);
}

// Usage
const result = await charge({
  customerId: "cus_4821",
  amountCents: 12_500,
  currency: "USD",
  idempotencyKey: "order-7731-charge",
});
```

The follow-up work matters as much as the edit. The `./legacy-gateway` module now has no importers, so delete it and its tests. Its HTTP client dependency is now unused in `package.json`, so remove that too. Delete the `use-new-gateway` flag from the flag service so it cannot be accidentally reused, which is precisely the mistake behind the Knight Capital loss. The commit message reads something like "Remove legacy payment gateway path; use-new-gateway has been on in all environments since March and the off branch shows zero evaluations."

Now `charge` is a function that only delegates. Whether to keep it is a separate decision: it gives the rest of the codebase one stable entry point for payments, which is worth keeping. Inlining it would be a different refactoring with a different motive.

## When to use

- **When the compiler or linter reports unused locals, parameters, imports, or unreachable code.** These are nearly free to remove and the tools have already proven they are dead.
- **When you find commented-out code.** Delete it. Version control is the archive.
- **When a feature flag has been fully on (or off) everywhere for long enough to trust.** Remove the dead branch and the flag together, as part of the flag's planned lifecycle.
- **When a migration is complete.** The old implementation, its adapter, its tests, and its dependencies all go once the new path has served all traffic.
- **When you are about to refactor or upgrade code and part of it is unused.** Deleting first means less code to change.
- **When an unused dependency carries security or upgrade cost.** Removing the dead code that imports it removes the dependency and its vulnerability reports.

## When to not use

- **When you have only static evidence for code reachable by name at runtime.** Handlers registered by string, reflection, plugin systems, framework conventions (a file in `pages/` or `routes/`), and configuration-driven entry points look dead to a search but are not. Gather runtime evidence first.
- **When the code is part of a published API.** External callers you cannot see may rely on it. Deprecate, announce, and remove in a major version instead of deleting outright.
- **When the code is unused today but scheduled to be used in the next small step of work you are actively doing.** A function written this morning for the endpoint you will wire up this afternoon is work in progress, not dead code. This exception is narrow: "we might need it someday" does not qualify, and [You Aren't Gonna Need It](../you-arent-gonna-need-it/) applies.
- **When the path handles rare but real events.** Disaster recovery procedures, leap-year logic, end-of-year batch jobs, and error handlers for failures you have not seen recently may show zero hits in a month of telemetry and still be essential. Make the observation window match the business cycle, and ask the people who own the process.
- **When the "dead" code is a safety fallback behind a kill switch.** A deliberately retained old path that operations can switch back to during an incident is alive by design. Document it as such, and test it, or it will be dead in a different sense when you need it.
- **When regulation requires retaining specific behavior.** Some financial, medical, and legal systems must keep the ability to reproduce old calculations. Keep that code, clearly labeled, rather than relying on version history.

## Related patterns

- [Dead Code](../dead-code/): the code smell this refactoring removes.
- [Speculative Generality](../speculative-generality/): unused hooks and abstractions built for a future that did not arrive; removing them is the same operation.
- [Lava Flow](../lava-flow/): the anti-pattern where dead and half-dead code hardens because nobody dares to delete it.
- [Boat Anchor](../boat-anchor/): a component or library kept around with no current use.
- [Feature Toggle](../feature-toggle/): every toggle creates a branch that becomes dead once the toggle is settled; plan its removal.
- [You Aren't Gonna Need It](../you-arent-gonna-need-it/): the principle that argues against keeping code for hypothetical future use.
- [Comments](../comments-code-smell/): commented-out code is the most common form of dead code that tools ignore.
- [Remove Flag Argument](../remove-flag-argument/): after one value of a boolean parameter is never passed, its branch is dead.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 8, "Moving Features", includes Remove Dead Code. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Remove Dead Code", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/removeDeadCode.html>
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. Treats dead code as a smell and gives exercises for removing it.
- Kent Beck, *Tidy First? A Personal Exercise in Empirical Software Design*, O'Reilly Media, 2023. "Dead Code" is one of the small tidyings it recommends doing before a behavior change.
- TypeScript documentation, TSConfig reference for `noUnusedLocals`, `noUnusedParameters`, and `allowUnreachableCode`. <https://www.typescriptlang.org/tsconfig/>
- ESLint documentation, "no-unreachable" rule. <https://eslint.org/docs/latest/rules/no-unreachable>
- Knip documentation, a tool for finding unused files, exports, and dependencies in JavaScript and TypeScript projects. <https://knip.dev>
- Pete Hodgson, "Feature Toggles (aka Feature Flags)", martinfowler.com, 2017. Discusses toggle lifecycles and removing toggles once they have served their purpose. <https://martinfowler.com/articles/feature-toggles.html>
- Wikipedia, "Knight Capital Group", including the August 2012 trading incident. <https://en.wikipedia.org/wiki/Knight_Capital_Group>
- Wikipedia, "Dead code". <https://en.wikipedia.org/wiki/Dead_code>
