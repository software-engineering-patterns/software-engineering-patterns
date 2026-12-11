---
title: Functional Core, Imperative Shell
slug: functional-core-imperative-shell
category: functional
kind: pattern
summary: Put decisions in pure functions over plain values and push all I/O into a thin outer layer that gathers inputs, calls the core, and carries out its results.
aliases:
  - Impureim Sandwich
  - Pure Core, Effectful Shell
tags:
  - architecture
  - purity
  - testability
  - side-effects
related:
  - pure-function
  - humble-object
  - hexagonal-architecture
  - free-monad
  - tagless-final
  - immutable-object
  - command-query-separation
  - reducer
---

# Functional Core, Imperative Shell

## Summary

Split a feature into two layers. The functional core is a set of [pure functions](https://en.wikipedia.org/wiki/Pure_function) that take plain data, make every decision, and return plain data describing what should happen. The imperative shell is a thin layer that reads the clock, the database, and the network, calls the core, and then performs the actions the core returned. Almost all the logic and almost all the tests live in the core; the shell has few branches and is covered by a handful of integration tests.

## Also known as

Impureim sandwich (Mark Seemann's name for the shape: impure read, pure decide, impure write). Pure core, effectful shell.

## Intent

Make the part of the system that contains the interesting decisions trivially testable and easy to reason about, by keeping it free of [side effects](https://en.wikipedia.org/wiki/Side_effect_(computer_science)), and confine effects to a small outer layer that has almost no logic of its own.

## Problem

A subscription service renews customer plans every night. The renewal job, as first written, loops over subscriptions due today, and for each one reads the customer's payment method from the database, checks whether the card has expired, calls `Date.now()` to work out grace periods, charges the card through the payment gateway, updates the subscription row, and sends an email. The rules have grown: annual plans get a 7-day grace period, monthly plans 3 days, a failed charge retries on day 1 and day 3, and a third failure cancels the plan.

Testing "a monthly plan whose card failed twice, now on day 3 of grace, is canceled" requires a database seeded with the right rows, a stubbed payment gateway configured to fail, a faked clock, and an email spy, all set up in the right order. Each test is fifty lines of setup for one line of assertion. The tests are slow, so developers run them rarely, and they break whenever the SQL changes even though the business rule did not.

The rules and the plumbing are tangled. You cannot test one without the other.

## Context and forces

- **Business rules change often and deserve many fast tests.** Grace periods and retry schedules are where the bugs are.
- **I/O is slow, flaky, and hard to fake.** Databases, gateways, and clocks make tests slow and nondeterministic.
- **Mocks couple tests to implementation.** Verifying "called `charge` once, then `update`" breaks when you reorder harmless calls.
- **Some decisions need data you only get midway.** A charge result determines the next step, which pushes against a strict read, decide, write sequence.
- **Developers like to write code top to bottom.** Interleaving reads, decisions, and writes is the natural first draft.
- **Purity in a language that does not enforce it** depends on discipline: TypeScript will let a "core" function call `fetch`.

## Solution

Restructure each operation into three steps:

1. **Gather** (shell): read everything the decision needs: rows from the database, the current time, configuration. Convert it into plain, immutable values.
2. **Decide** (core): call pure functions with those values. They return a result that describes the outcome, often a list of commands such as "charge this card", "mark this subscription past due", "send this email".
3. **Act** (shell): carry out the described commands, in order, against the real world.

When a decision depends on the result of an action (charge first, then decide based on success), repeat the sandwich: the shell performs the charge, then passes the outcome back into another pure function. The core never calls the shell. Dependencies point inward, as in [Hexagonal Architecture](../hexagonal-architecture/), but the core does not even call ports: it returns values.

The participants are:

- **Core functions**: pure, deterministic, synchronous. Inputs and outputs are plain data, ideally [Immutable Objects](../immutable-object/).
- **Decision values**: the data the core returns, often a [tagged union](https://en.wikipedia.org/wiki/Tagged_union) of commands or events.
- **Shell**: the code that talks to the outside world. It has as few conditionals as possible, ideally none beyond dispatching on the decision values.
- **Composition root**: where the shell is wired to real infrastructure, such as an HTTP handler, a scheduled job, or a command-line entry point.

Gary Bernhardt, who named the pattern, put the line simply: the core has lots of paths and no dependencies, so you unit test it heavily; the shell has lots of dependencies and few paths, so you integration test it lightly.

## Structure

```mermaid
flowchart LR
    subgraph Shell[Imperative shell]
        R[Read: DB, clock, config]
        A[Act: charge, update, email]
    end
    subgraph Core[Functional core]
        D[planRenewal: pure function]
    end
    R -->|plain values| D
    D -->|list of actions| A
    A -->|charge outcome| D2[applyChargeResult: pure function]
    D2 -->|more actions| A
```

Data flows in one direction per sandwich. The shell reads, hands values to the core, and executes what comes back. A second, smaller sandwich handles the charge outcome. Nothing in the `Core` box imports anything from the `Shell` box.

## Example

The core holds the renewal rules. It takes a snapshot of a subscription and the current time and returns a decision.

```typescript
// ---- Functional core: no imports from infrastructure, no Date.now(), no await.

type Plan = "monthly" | "annual";

interface Subscription {
  readonly id: string;
  readonly customerEmail: string;
  readonly plan: Plan;
  readonly priceCents: number;
  readonly renewsAt: Date;
  readonly failedAttempts: number;
  readonly cardExpiresAt: Date;
}

type Action =
  | { readonly type: "charge"; readonly subscriptionId: string; readonly amountCents: number }
  | { readonly type: "markPastDue"; readonly subscriptionId: string; readonly failedAttempts: number }
  | { readonly type: "cancel"; readonly subscriptionId: string; readonly reason: string }
  | { readonly type: "renew"; readonly subscriptionId: string; readonly nextRenewal: Date }
  | { readonly type: "email"; readonly to: string; readonly template: "card-expired" | "payment-failed" | "canceled" | "renewed" };

const DAY_MS = 86_400_000;
const GRACE_DAYS: Record<Plan, number> = { monthly: 3, annual: 7 };
const MAX_ATTEMPTS = 3;

export function planRenewal(sub: Subscription, now: Date): Action[] {
  if (now < sub.renewsAt) return [];

  const daysOverdue = Math.floor((now.getTime() - sub.renewsAt.getTime()) / DAY_MS);
  if (daysOverdue > GRACE_DAYS[sub.plan] || sub.failedAttempts >= MAX_ATTEMPTS) {
    return [
      { type: "cancel", subscriptionId: sub.id, reason: "payment not received within grace period" },
      { type: "email", to: sub.customerEmail, template: "canceled" },
    ];
  }
  if (sub.cardExpiresAt <= now) {
    return [{ type: "email", to: sub.customerEmail, template: "card-expired" }];
  }
  return [{ type: "charge", subscriptionId: sub.id, amountCents: sub.priceCents }];
}

export function applyChargeResult(sub: Subscription, succeeded: boolean): Action[] {
  if (succeeded) {
    const months = sub.plan === "annual" ? 12 : 1;
    const next = new Date(sub.renewsAt);
    next.setUTCMonth(next.getUTCMonth() + months);
    return [
      { type: "renew", subscriptionId: sub.id, nextRenewal: next },
      { type: "email", to: sub.customerEmail, template: "renewed" },
    ];
  }
  return [
    { type: "markPastDue", subscriptionId: sub.id, failedAttempts: sub.failedAttempts + 1 },
    { type: "email", to: sub.customerEmail, template: "payment-failed" },
  ];
}
```

The shell is boring on purpose. It reads, calls the core, and dispatches actions.

```typescript
// ---- Imperative shell: all I/O lives here.

interface SubscriptionStore {
  dueOnOrBefore(date: Date): Promise<Subscription[]>;
  renew(id: string, nextRenewal: Date): Promise<void>;
  markPastDue(id: string, failedAttempts: number): Promise<void>;
  cancel(id: string, reason: string): Promise<void>;
}
interface PaymentGateway { charge(subscriptionId: string, amountCents: number): Promise<{ ok: boolean }> }
interface Mailer { send(to: string, template: string): Promise<void> }

export async function runNightlyRenewals(
  store: SubscriptionStore,
  payments: PaymentGateway,
  mailer: Mailer,
  clock: () => Date = () => new Date(),
): Promise<void> {
  const now = clock();
  for (const sub of await store.dueOnOrBefore(now)) {
    for (const action of planRenewal(sub, now)) {
      if (action.type === "charge") {
        const { ok } = await payments.charge(action.subscriptionId, action.amountCents);
        for (const followUp of applyChargeResult(sub, ok)) await perform(followUp);
      } else {
        await perform(action);
      }
    }
  }

  async function perform(action: Action): Promise<void> {
    switch (action.type) {
      case "renew": return store.renew(action.subscriptionId, action.nextRenewal);
      case "markPastDue": return store.markPastDue(action.subscriptionId, action.failedAttempts);
      case "cancel": return store.cancel(action.subscriptionId, action.reason);
      case "email": return mailer.send(action.to, action.template);
      case "charge": throw new Error("charge must be handled by the caller");
    }
  }
}
```

Tests for the rules need no fakes at all. Each is one line of input and one line of expected output:

```typescript
import { strict as assert } from "node:assert";

const base: Subscription = {
  id: "sub_42",
  customerEmail: "ana@example.com",
  plan: "monthly",
  priceCents: 1_500,
  renewsAt: new Date("2026-03-01T00:00:00Z"),
  failedAttempts: 2,
  cardExpiresAt: new Date("2028-01-01T00:00:00Z"),
};

// Monthly plan, two failures, day 4: past the 3-day grace period, so cancel.
assert.deepEqual(
  planRenewal(base, new Date("2026-03-05T09:00:00Z")).map((a) => a.type),
  ["cancel", "email"],
);

// Same plan on day 2: try the charge again.
assert.deepEqual(planRenewal(base, new Date("2026-03-03T09:00:00Z"))[0], {
  type: "charge",
  subscriptionId: "sub_42",
  amountCents: 1_500,
});
```

The shell gets one or two integration tests against a real database and a sandbox payment gateway, checking that actions are carried out, not which actions are chosen.

## When to use

- A feature has nontrivial business rules (pricing, scheduling, eligibility, workflow transitions) mixed with I/O.
- Your tests are slow or mock-heavy because rules cannot be exercised without infrastructure.
- You want deterministic behavior you can replay: feed the same inputs to the core and get the same decisions, which is useful for debugging production incidents.
- The work naturally fits read, decide, write: request handlers, batch jobs, message consumers, game loops, and UI update functions (the Elm Architecture is this pattern applied to user interfaces).
- You want a gentle step toward functional programming in an object-oriented code base without new libraries or type-level machinery.

## When to not use

- The code is almost all I/O with trivial decisions, such as a proxy or a data copy job. A core with one `if` is not worth the split.
- Decisions need data that is too large to load up front and must be streamed or fetched lazily, such as scanning a billion rows. Here a streaming design, or an effect abstraction like [Free Monad](../free-monad/) or [Tagless Final](../tagless-final/), fits better.
- The decision depends on many rounds of I/O interleaved with logic, such as a negotiation protocol. You end up with so many tiny sandwiches that the split stops helping.
- Hard real-time or very hot paths where building intermediate action lists costs too much.
- The rules are owned by the database (stored procedures, constraints) and the application code is deliberately thin.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Rules are tested with plain values: fast, deterministic, no mocks | Requires gathering inputs up front, which can over-fetch |
| Core code is easy to read and reason about locally | Multi-step workflows need several sandwiches, which can feel fragmented |
| Decisions are data, so they can be logged, audited, or previewed | Action types add a small vocabulary to maintain |
| No framework or library needed | TypeScript does not enforce purity; discipline and linting must |
| Encourages small, composable functions and immutable data | Developers used to "do it as you go" code need to change habits |

The central tension is between up-front gathering and on-demand fetching. A pure core can only decide with the data it was handed, so the shell must anticipate what the core needs. When that set is small and predictable, which is most business operations, the pattern is close to free and pays off heavily in testability. When the data needed depends on earlier decisions in deep chains, either accept several sandwiches or reach for an effect abstraction that lets pure code request data, at the price of more machinery.

## Implementation notes

- **Pass time in.** `Date.now()` and random number generators are inputs. Read them in the shell and pass them as arguments.
- **Return decisions, not callbacks.** Returning a list of tagged actions keeps the core inspectable. Returning closures that do I/O sneaks the shell back in.
- **Keep the shell free of business conditionals.** If you find `if (sub.plan === "annual")` in the shell, move it into the core. This is the same discipline as [Humble Object](../humble-object/).
- **Enforce the boundary.** Put the core in its own module or package and forbid imports of infrastructure modules with a lint rule.
- **Respect query and command roles.** Core functions are queries in the [Command-Query Separation](../command-query-separation/) sense: they answer questions. The shell issues the commands.
- **Pair with property-based tests.** Pure functions are ideal targets: "a successful charge always moves the renewal date forward" can be checked over thousands of generated subscriptions.
- **Use a reducer shape for long-lived state.** For UI or event-sourced systems, the core is often `(state, event) => [state, actions]`, a [Reducer](../reducer/) that also returns commands.

## Known uses

- Gary Bernhardt's Destroy All Software screencast and his "Boundaries" talk (2012) introduced the name and demonstrated it with a Twitter client.
- The Elm Architecture structures every Elm application as a pure `update` function returning a new model and commands, with the runtime as the shell.
- Redux reducers are pure functions over state and actions, with middleware such as thunks and sagas as the effectful shell.
- Mark Seemann's writing on the "impureim sandwich" applies the same structure to ASP.NET request handlers.

## Related patterns

- [Pure Function](../pure-function/): the building block of the core.
- [Humble Object](../humble-object/): the testing pattern with the same instinct; make the hard-to-test part so thin it barely needs testing.
- [Hexagonal Architecture](../hexagonal-architecture/): also isolates the domain from infrastructure, but through ports the domain calls; here the core calls nothing.
- [Free Monad](../free-monad/) and [Tagless Final](../tagless-final/): heavier techniques that let pure code request effects mid-computation when a single sandwich is not enough.
- [Immutable Object](../immutable-object/): the natural shape for values crossing the boundary.
- [Command-Query Separation](../command-query-separation/): the core answers queries; the shell issues commands.
- [Reducer](../reducer/): a common shape for the core in event-driven and UI systems.

## References and further reading

- Gary Bernhardt, "Functional Core, Imperative Shell", Destroy All Software screencast, 2012. <https://www.destroyallsoftware.com/screencasts/catalog/functional-core-imperative-shell>
- Gary Bernhardt, "Boundaries", talk at SCNA, 2012. <https://www.destroyallsoftware.com/talks/boundaries>
- Mark Seemann, "Impureim sandwich", ploeh blog, 2020. <https://blog.ploeh.dk/2020/03/02/impureim-sandwich/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. Shows workflows as pure pipelines with I/O pushed to the edges. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Alistair Cockburn, "Hexagonal Architecture", 2005. <https://alistair.cockburn.us/hexagonal-architecture>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007, "Humble Object". <http://xunitpatterns.com/Humble%20Object.html>
- Elm guide, "The Elm Architecture". <https://guide.elm-lang.org/architecture/>
- Wikipedia, "Pure function". <https://en.wikipedia.org/wiki/Pure_function>
