---
title: Intention-Revealing Interface
slug: intention-revealing-interface
category: domain-driven-design
kind: pattern
summary: Name classes, operations, and parameters for the effect and purpose they have in the domain, not for how they work, so callers can use them correctly without reading the implementation.
aliases:
  - Intention-Revealing Interfaces
  - Intention-Revealing Selector
tags:
  - supple-design
  - naming
  - api-design
  - domain-modeling
related:
  - ubiquitous-language
  - mysterious-name
  - change-function-declaration
  - command-query-separation
  - tell-dont-ask
  - design-by-contract
  - principle-of-least-astonishment
  - information-hiding
---

# Intention-Revealing Interface

## Summary

An intention-revealing interface describes what an operation achieves and why a caller would want it, in the vocabulary of the domain, while hiding how it is done. A developer reading `subscription.pauseUntil(date)` knows what will happen; a developer reading `subscription.update({ status: 2, resumeAt: date, flag: true })` has to open the method. Eric Evans made this the first pattern of "supple design" in *Domain-Driven Design*, because a model that can only be used by reading its source is not doing its job.

## Also known as

Intention-Revealing Interfaces (Evans uses the plural). Kent Beck described the same idea at the level of single methods as Intention Revealing Selector in *Smalltalk Best Practice Patterns*.

## Intent

Let client developers understand and use a domain object correctly from its interface alone, so that the meaning of the model is visible at every call site and the implementation can change without breaking anyone's understanding.

## Problem

A subscription billing service has a `Subscription` class. Over three years it has grown a single mutation method:

```typescript
subscription.update({
  status: "paused",
  effectiveDate: resumeDate,
  prorate: false,
  keepEntitlements: true,
  skipInvoice: true,
});
```

Support wants to pause a customer's subscription for two months while they travel. Which flags should the developer pass? Does `effectiveDate` mean when the pause starts or when it ends? Does `status: "paused"` with `prorate: true` issue a credit? Is `skipInvoice` required, or does it suppress the cancellation notice email too? The only way to find out is to read 200 lines of `update`, and then to read the invoice scheduler it calls, because the real behavior depends on both.

Every caller makes this trip. Some guess. One integration passed `status: "canceled"` with `prorate: true` intending a refund, and instead created a credit that was applied to the next invoice of a subscription that no longer had one. Code review did not catch it because the call looked plausible. The interface exposed the mechanism (status fields and flags) instead of the intentions customers and support staff actually have: pause, resume, cancel at period end, cancel now with a refund, change plan.

Without intention-revealing names, [encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) stops paying off. The implementation is hidden in theory, but every developer must still understand it to use the object, so its full complexity leaks into everyone's head.

## Context and forces

- **Developers read interfaces far more than implementations.** Most uses of a class happen at call sites by people who did not write it.
- **Names are the cheapest documentation.** A good name travels with the code; comments and wikis drift.
- **Generic methods feel flexible.** One `update` with options seems to cover every case, which is exactly why it reveals none of them.
- **Domain experts have precise words.** "Pause", "cancel at period end", and "downgrade" mean different things to the billing team. The code can either carry those meanings or blur them.
- **Implementation details change.** Whether a pause is a status flag, a separate schedule row, or an event should be free to change.
- **Naming is hard.** Finding the right word takes conversation with domain experts, and a wrong but specific name can mislead more than a vague one.

## Solution

Name every public element (types, methods, parameters, results) for the effect it has and the purpose it serves, using the [Ubiquitous Language](../ubiquitous-language/) of the domain. Describe *what*, never *how*. Evans's guidance amounts to a few practical habits:

- **State the effect, not the means.** `cancelAtPeriodEnd()` rather than `setStatus(4)`; `isOverdue()` rather than `checkDateFlag()`.
- **Make each operation one intention.** Split a flag-driven method into one operation per meaning. A boolean parameter that changes what a method does is usually two methods.
- **Write the call before the code.** Evans recommends writing a test of a new behavior first, from the client's point of view, so the interface is shaped by how it will be used.
- **Encapsulate the mechanism completely.** If callers need to know the algorithm to use an operation safely, the interface has failed, however well named.
- **Use types to reveal intention too.** A parameter of type `ResumeDate` or a result of type `CancellationQuote` says more than `Date` and `number`.

The participants are:

- **Domain object or service**: the element whose interface is being designed.
- **Client developer**: the reader who should understand the effect from the call site.
- **Ubiquitous Language**: the shared vocabulary the names come from.
- **Tests**: executable examples written from the client's view that pin the meaning down.

Intention-revealing interfaces work best together with the other supple design patterns. [Command-Query Separation](../command-query-separation/), which Evans develops as side-effect-free functions, makes it obvious which calls change state. Assertions, in the spirit of [Design by Contract](../design-by-contract/), state the post-conditions the name promises.

## Structure

```mermaid
classDiagram
    class Subscription {
        +pauseUntil(resumeOn, today) void
        +resume() void
        +cancelAtPeriodEnd() void
        +quoteCancellation(policy, today) CancellationQuote
        +cancelNow(policy, today) CancellationQuote
        +changePlan(plan, timing) void
        +isActiveOn(day) boolean
        -state
        -pendingPlan
    }
    class SupportConsole {
        +handlePauseRequest()
    }
    SupportConsole --> Subscription : calls by intention
```

The public operations each map to one thing a customer or support agent wants. The state representation is private. The support console never needs to know whether pausing is implemented as a status value, a schedule entry, or a suppressed invoice, because `pauseUntil` promises the outcome.

## Example

Here is the subscription after the refactoring. Each method names one intention and enforces its own rules.

```typescript
type PlanId = "basic-monthly" | "pro-monthly" | "pro-annual";

type RefundPolicy = "prorated-refund" | "no-refund";
type PlanChangeTiming = "immediately" | "at-next-renewal";

export interface CancellationQuote {
  refundCents: number;
  endsOn: Date;
}

export class SubscriptionRuleViolation extends Error {}

type State =
  | { kind: "active" }
  | { kind: "paused"; resumeOn: Date }
  | { kind: "ending"; endsOn: Date }
  | { kind: "canceled"; endedOn: Date };

const MAX_PAUSE_DAYS = 90;
const DAY_MS = 86_400_000;

export class Subscription {
  private state: State = { kind: "active" };
  private pendingPlan: PlanId | null = null;

  constructor(
    readonly id: string,
    private plan: PlanId,
    private periodStart: Date,
    private periodEnd: Date,
    private readonly paidCents: number,
  ) {}

  pauseUntil(resumeOn: Date, today: Date): void {
    if (this.state.kind !== "active") {
      throw new SubscriptionRuleViolation(`Cannot pause a subscription that is ${this.state.kind}`);
    }
    const days = Math.ceil((resumeOn.getTime() - today.getTime()) / DAY_MS);
    if (days < 1 || days > MAX_PAUSE_DAYS) {
      throw new SubscriptionRuleViolation(`A pause must last 1 to ${MAX_PAUSE_DAYS} days`);
    }
    this.state = { kind: "paused", resumeOn };
  }

  resume(): void {
    if (this.state.kind !== "paused") {
      throw new SubscriptionRuleViolation("Only a paused subscription can be resumed");
    }
    this.state = { kind: "active" };
  }

  cancelAtPeriodEnd(): void {
    if (this.state.kind === "canceled") return; // already done; idempotent by design
    this.state = { kind: "ending", endsOn: this.periodEnd };
  }

  quoteCancellation(policy: RefundPolicy, today: Date): CancellationQuote {
    if (policy === "no-refund") return { refundCents: 0, endsOn: today };
    const total = this.periodEnd.getTime() - this.periodStart.getTime();
    const unused = Math.max(0, this.periodEnd.getTime() - today.getTime());
    return { refundCents: Math.floor((this.paidCents * unused) / total), endsOn: today };
  }

  cancelNow(policy: RefundPolicy, today: Date): CancellationQuote {
    const quote = this.quoteCancellation(policy, today);
    this.state = { kind: "canceled", endedOn: today };
    return quote;
  }

  get currentPlan(): PlanId {
    return this.plan;
  }

  get scheduledPlanChange(): PlanId | null {
    return this.pendingPlan;
  }

  changePlan(plan: PlanId, timing: PlanChangeTiming): void {
    if (this.state.kind === "canceled") {
      throw new SubscriptionRuleViolation("A canceled subscription cannot change plan");
    }
    if (timing === "immediately") {
      this.plan = plan;
      this.pendingPlan = null;
    } else {
      this.pendingPlan = plan;
    }
  }

  isActiveOn(day: Date): boolean {
    switch (this.state.kind) {
      case "active":
        return day < this.periodEnd;
      case "paused":
        return day >= this.state.resumeOn && day < this.periodEnd;
      case "ending":
        return day < this.state.endsOn;
      case "canceled":
        return day < this.state.endedOn;
    }
  }
}
```

Now read the call sites. They say what the business wants without a single flag.

```typescript
const today = new Date("2026-12-11");
const subscription = new Subscription(
  "sub_1042",
  "pro-monthly",
  new Date("2026-12-01"),
  new Date("2027-01-01"),
  2_900,
);

// Support: "pause my plan while I travel"
subscription.pauseUntil(new Date("2027-02-01"), today);

// Customer portal: show the refund before they confirm
const quote = subscription.quoteCancellation("prorated-refund", today);
console.log(`You would get ${(quote.refundCents / 100).toFixed(2)} back`);

// Sales: "upgrade them, but bill the new price from next renewal"
subscription.changePlan("pro-annual", "at-next-renewal");
```

A few details carry the pattern beyond method names. `RefundPolicy` and `PlanChangeTiming` are string literal types, so a reader sees `"at-next-renewal"` instead of `true`. `quoteCancellation` is a query with no side effects, so the portal can call it freely before `cancelNow` commits. And the internal `State` union is private: if billing later moves pauses into a separate schedule table, no caller changes.

## When to use

- You are designing the public surface of a domain object, service, or module that other developers will call.
- Callers regularly read an implementation to learn how to use it, or ask the author which flags to pass.
- A method takes booleans, enums, or option bags that switch between distinct business operations.
- Domain experts use precise words that the code does not reflect, so conversations need translation.
- You are reviewing code and the call sites do not tell a story a domain expert would recognize.
- A bug came from a plausible-looking call that meant something different from what the caller intended.

## When to not use

- For private helpers deep inside a module, where clarity still matters but the cost of renaming is low and a full domain vocabulary is overkill.
- When the domain vocabulary is still unsettled. Pick provisional names, but do not spend days polishing an API whose concepts will change next sprint; revisit once the language stabilizes.
- For generic infrastructure APIs whose purpose really is mechanical (`putObject`, `readBytes`). Mechanism is their intention.
- When splitting one flexible operation would produce dozens of near-identical methods with no domain meaning. Some option bags (for example search filters) are honest parameters, not hidden intentions.
- As a substitute for fixing a wrong model. Renaming `update` to `pauseUntil` does not help if the object cannot actually represent a pause correctly.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Call sites read like domain statements and are easy to review | Finding good names takes time and conversation with experts |
| Callers do not need to understand the implementation | More, narrower methods enlarge the public surface |
| Implementation can change freely behind stable intentions | Renaming public operations ripples through callers and other teams |
| Misuse becomes harder because each operation enforces its own rules | A specific but wrong name can mislead more than a vague one |
| Interfaces double as living documentation of the model | Requires discipline to keep names in sync as the domain evolves |

The central tension is between generality and meaning. A general interface (one `update` with options) is small and seems to anticipate every need, but it pushes understanding onto every caller. A meaningful interface (one method per intention) asks more of its designer and has more entry points, but each one is obvious. In domain code, prefer meaning: the domain changes in terms of intentions ("we now allow pauses up to 90 days"), so an interface organized the same way changes in the same places. Keep generic, mechanism-shaped interfaces for infrastructure, where mechanism is the purpose.

## Implementation notes

- **Write the client first.** Sketch the call site or a test before the method body. If the call site needs a comment to explain it, the name is not done.
- **Refactor names freely while you can.** Inside one codebase, [Change Function Declaration](../change-function-declaration/) is cheap with modern tooling. Across service boundaries, version the API and keep the old name as a deprecated alias for a while.
- **Watch for flag arguments.** A boolean that selects behavior is a strong signal to split the method. Literal union types are a good fallback when the variants are truly parameters.
- **Separate queries from commands.** Name queries as questions or nouns (`isActiveOn`, `quoteCancellation`) and commands as verbs (`cancelNow`). Readers then know what is safe to call twice.
- **Name results, not only methods.** Return types like `CancellationQuote` reveal intent better than tuples or bare numbers.
- **Do not overshoot into prose.** `cancelSubscriptionImmediatelyAndRefundUnusedDays` is an intention spelled as an algorithm. Short, domain-accurate words win.
- **Distinguish from neighbors.** [Ubiquitous Language](../ubiquitous-language/) is the shared vocabulary; this pattern is the discipline of using it at the interface. [Mysterious Name](../mysterious-name/) is the code smell this pattern prevents. [Tell, Don't Ask](../tell-dont-ask/) shapes *which* operations exist; this pattern shapes *how they are named*. A [Fluent Interface](../fluent-interface/) is a style of chaining calls, which may or may not reveal intent.

## Known uses

- Kent Beck's Smalltalk patterns, from which Evans drew the idea, shaped naming conventions across the Smalltalk class libraries and later object-oriented practice.
- The Java `java.time` API (JSR 310) favors intention-revealing operations such as `plusDays`, `withDayOfMonth`, and `isBefore` over the mutable, field-setting style of the older `Calendar` class.
- Payment provider APIs commonly expose distinct operations for capturing, refunding, and canceling a payment instead of a single update endpoint with a status field.

## Related patterns

- [Ubiquitous Language](../ubiquitous-language/): supplies the words that intention-revealing interfaces use.
- [Mysterious Name](../mysterious-name/): the code smell of names that hide intent.
- [Change Function Declaration](../change-function-declaration/): the refactoring that renames and reshapes an operation toward its intention.
- [Command-Query Separation](../command-query-separation/): makes it visible which operations change state, a companion supple design principle.
- [Tell, Don't Ask](../tell-dont-ask/): moves behavior into the object so that there is an intention to name.
- [Design by Contract](../design-by-contract/): states the pre- and post-conditions an intention-revealing name promises.
- [Principle of Least Astonishment](../principle-of-least-astonishment/): the broader principle that an interface should behave as its name suggests.
- [Information Hiding](../information-hiding/): hides the mechanism so that only the intention is visible.

## References and further reading

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, chapter 10, "Supple Design". <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997.
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code", and the catalog entry for Change Function Declaration.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, chapter 2, "Meaningful Names".
- Martin Fowler, "FunctionLength", martinfowler.com, 2016, on separating intention from implementation. <https://martinfowler.com/bliki/FunctionLength.html>
- Wikipedia, "Self-documenting code". <https://en.wikipedia.org/wiki/Self-documenting_code>
