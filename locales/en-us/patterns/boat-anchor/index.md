---
title: Boat Anchor
slug: boat-anchor
category: anti-patterns
kind: anti-pattern
summary: A component, library, or piece of hardware that serves no useful purpose is kept in the system, usually because of what it cost to acquire or build.
aliases:
  - Boatanchor
tags:
  - dependencies
  - technical-debt
  - sunk-cost
  - maintainability
related:
  - lava-flow
  - golden-hammer
  - speculative-generality
  - dead-code
  - you-arent-gonna-need-it
  - gold-plating
  - dependency-hell
  - remove-dead-code
---

# Boat Anchor

## Summary

A boat anchor is something in your system that does nothing useful and costs you to keep: a commercial library nobody calls in earnest, a framework that was adopted and then abandoned, an in-house engine built for requirements that never arrived. It stays because someone paid for it, in money or in months, and removing it feels like admitting a mistake. Meanwhile it slows builds, complicates upgrades, and confuses every new developer who assumes it must matter.

## Also known as

"Boatanchor", one word. The term comes from amateur radio and old computing hardware: equipment so obsolete and heavy that its best remaining use is to be tied to a rope and thrown overboard as an anchor. Wikipedia's [boat anchor](https://en.wikipedia.org/wiki/Boat_anchor_(metaphor)) article traces the metaphor back to the 1950s. Brown et al. listed Boat Anchor among the software development anti-patterns in *AntiPatterns* (1998), where the focus is on software or hardware bought for a project that turns out to be of no use to it.

## Symptoms

- **A dependency with one trivial use.** A large library is imported and initialized at startup, and a search for its API finds a single call that a few lines of code could replace.
- **Integration code that outweighs usage.** Adapters, mappers, configuration files, health checks, and test fixtures exist for a component whose actual work is tiny.
- **License renewals nobody can justify.** Finance asks what the annual fee buys, and the answer takes a meeting to assemble.
- **"We might need it" as the main argument.** The defense for keeping it is a future scenario, never a current one.
- **Upgrade blockers.** The component pins an old runtime, framework, or transitive dependency, and every major upgrade starts with "first we need to deal with the engine".
- **Onboarding confusion.** New developers spend time learning a subsystem, then discover nothing important uses it.
- **A named project in the history.** There was a quarter, a team, or a budget line for it, which is exactly why nobody wants to call it a failure.

## Causes

- **Buying before understanding the need.** A tool is purchased or adopted based on a demo, a vendor pitch, or an executive decision, before the team has validated that it fits. Brown et al. emphasize this path: technology acquired without adequate evaluation.
- **Speculative engineering.** Someone builds a general plugin system, workflow engine, or rules engine for requirements that are expected but never arrive. This is [Speculative Generality](../speculative-generality/) at component scale, and the opposite of [You Aren't Gonna Need It](../you-arent-gonna-need-it/).
- **Changed requirements.** The component was genuinely needed for a plan that was later canceled or simplified.
- **Sunk cost reasoning.** The more was spent, the harder it is to remove. The [sunk cost](https://en.wikipedia.org/wiki/Sunk_cost) fallacy says past expense should not affect a forward-looking decision, but it does.
- **Political ownership.** The person who championed the component is still around, or has been promoted, and removing it reads as criticism.
- **No inventory of dependencies.** Without regular review, unused components never come up for discussion.

## Consequences

- **Direct cost.** License fees, hosting, support contracts, and the infrastructure the component needs to run.
- **Maintenance drag.** Security patches, version bumps, and compatibility fixes must still be applied to something that delivers nothing. Each transitive dependency it brings expands your attack surface and contributes to [Dependency Hell](../dependency-hell/).
- **Slower builds and startup.** Large components load, initialize, and warm up whether you need them or not.
- **Misleading architecture.** Diagrams show the component as central; new developers believe the system is more complex than it is.
- **Blocked evolution.** Platform upgrades wait on a component nobody uses.
- **Opportunity cost.** Time spent nursing the anchor is time not spent on useful work.

Boat anchor sits close to two other entries. With [Lava Flow](../lava-flow/), the problem is uncertainty: the team does not know whether code is used, so they keep it out of fear. With a boat anchor, the team usually knows the thing is not pulling its weight and keeps it anyway, out of attachment to its cost. And where a [Golden Hammer](../golden-hammer/) is a tool used for everything, a boat anchor is a tool used for nothing. The same component can move from one to the other: yesterday's hammer, once the team stops believing in it, becomes today's anchor.

## Example

An e-commerce team licensed a commercial business rules engine three years ago to support "dynamic, marketing-owned promotions". Marketing never adopted the authoring tool. Today the engine evaluates exactly one rule: free shipping over a threshold. Here is what it takes to keep that rule running. The vendor SDK is shown only as type declarations.

```typescript
// Vendor SDK surface (abbreviated)
declare class RuleEngineClient {
  constructor(options: { licenseKey: string; endpoint: string; warmUp: boolean });
  connect(): Promise<void>;
  evaluate(ruleSet: string, facts: Record<string, unknown>): Promise<{ fired: string[]; outputs: Record<string, unknown> }>;
  ping(): Promise<boolean>;
}

declare const config: { rules: { licenseKey: string; endpoint: string } };

interface Cart { customerId: string; subtotalCents: number; destinationCountry: string }

// Maps carts into the engine's "fact" model and back.
class RuleFactMapper {
  toFacts(cart: Cart): Record<string, unknown> {
    return {
      "cart.subtotal": cart.subtotalCents / 100,
      "cart.country": cart.destinationCountry,
      "customer.id": cart.customerId,
    };
  }
  freeShipping(result: { fired: string[] }): boolean {
    return result.fired.includes("FREE_SHIPPING_OVER_THRESHOLD");
  }
}

export class PromotionGateway {
  private readonly client = new RuleEngineClient({ ...config.rules, warmUp: true });
  private readonly mapper = new RuleFactMapper();
  private connected = false;

  async qualifiesForFreeShipping(cart: Cart): Promise<boolean> {
    if (!this.connected) { await this.client.connect(); this.connected = true; }
    try {
      const result = await this.client.evaluate("promotions-v3", this.mapper.toFacts(cart));
      return this.mapper.freeShipping(result);
    } catch {
      return false; // engine down: customers silently lose free shipping
    }
  }

  async healthy(): Promise<boolean> {
    return this.client.ping(); // wired into the readiness probe, so an engine outage takes checkout down
  }
}

// The rule itself lives in the vendor's repository as XML:
//   IF cart.subtotal >= 50 AND cart.country IN ("US") THEN fire FREE_SHIPPING_OVER_THRESHOLD
```

Count the costs. A yearly license. A separate service to host and patch. A readiness probe that makes checkout depend on the engine's availability. A silent failure mode that hides real outages from customers and from monitoring. Integration tests that need an engine container. And the business logic, the one thing that matters, lives in a vendor format outside the repository, so changing the threshold from 50 to 60 dollars is a ticket to the one person who remembers how to deploy rule sets. All to compute one comparison.

## Refactored solution

Removing a boat anchor is mostly a decision, and only then a refactoring. Make the decision explicit, with numbers: what the component costs per year in money and engineering time, what it currently does, and what it would take to do that work without it. If the answer is "a few lines of code", the case writes itself.

```typescript
export interface FreeShippingPolicy {
  thresholdCents: number;
  countries: ReadonlySet<string>;
}

export const freeShipping: FreeShippingPolicy = {
  thresholdCents: 5_000,
  countries: new Set(["US"]),
};

export function qualifiesForFreeShipping(cart: Cart, policy: FreeShippingPolicy = freeShipping): boolean {
  return policy.countries.has(cart.destinationCountry) && cart.subtotalCents >= policy.thresholdCents;
}

// Usage
const cart: Cart = { customerId: "c-42", subtotalCents: 5_200, destinationCountry: "US" };
console.assert(qualifiesForFreeShipping(cart));
console.assert(!qualifiesForFreeShipping({ ...cart, destinationCountry: "CA" }));
console.assert(!qualifiesForFreeShipping({ ...cart, subtotalCents: 4_999 }));
```

The rule is now in the repository, reviewed like any other code, testable in microseconds, and impossible to fail silently. Checkout no longer depends on a second service being up. If marketing really does need self-service promotions later, you will have concrete requirements to evaluate tools against, which is a much better position than the one that produced the anchor.

A safe removal sequence:

1. **Inventory the actual usage.** Search for every call site, configuration reference, and infrastructure resource. Check for indirect use through reflection or string lookups, and add usage counters in production if anything is unclear.
2. **Write tests against current behavior** for the paths that do use it, so the replacement can be verified.
3. **Replace the remaining uses** with the simplest thing that works: plain code, a standard library function, or a smaller dependency.
4. **Remove all of it in one go.** Delete the dependency, its configuration, adapters, health checks, test fixtures, infrastructure, and documentation. A half-removed anchor is still an anchor.
5. **Cancel the license and decommission the hosting.** Put a date on it; otherwise the bill quietly continues.
6. **Record the decision** in an [Architecture Decision Record](../architecture-decision-record/), including what the component was originally for. This turns a perceived failure into documented learning.

To prevent the next one, evaluate tools against concrete, current requirements, prefer a small time-boxed trial before committing, and review your dependency list on a schedule. Treat "we might need it" as a reason to write down the scenario, not as a reason to keep paying.

## When to use

Keeping a component you do not currently use can be the right call in a few narrow cases:

- **Removal costs more than retention.** If the anchor is isolated, free, secure, and blocks nothing, removing it may not be worth the risk this quarter. Write that judgment down and revisit it.
- **A committed, scheduled need.** If a funded project starts next month and will use the component, keeping it is planning, not hoarding. "Someday" does not count.
- **Contractual or regulatory obligations.** Some systems must retain a capability, or the ability to reproduce historic behavior, even when it is rarely exercised. Label it and keep it tested.
- **Hardware in a controlled migration.** Old servers kept running in parallel during a cutover are a temporary safety net, with an end date.

## When to not use

- **When it costs real money.** Licenses and hosting for unused components are the easiest savings an engineering organization can find.
- **When it blocks upgrades or carries vulnerabilities.** An unused dependency with a security advisory is pure risk.
- **When it sits on a critical path.** If an idle component is wired into health checks, startup, or request handling, it can cause outages while delivering nothing.
- **When the only justification is past effort.** Sunk cost is not a reason; write down the forward-looking reason or remove it.
- **When newcomers keep asking about it.** Confusion is a recurring cost and a clear sign the component misrepresents the system.

## Related patterns

- [Lava Flow](../lava-flow/): code of unknown purpose kept out of fear, while a boat anchor is known to be useless and kept for its cost.
- [Golden Hammer](../golden-hammer/): a tool overused everywhere; a boat anchor is a tool barely used at all.
- [Speculative Generality](../speculative-generality/): the code smell of building for imagined future needs, which often creates in-house anchors.
- [Dead Code](../dead-code/): the code-level relative; a boat anchor is usually a whole component or dependency.
- [You Aren't Gonna Need It](../you-arent-gonna-need-it/): the principle that, followed, prevents most boat anchors from being built.
- [Gold Plating](../gold-plating/): adding unrequested capability, another source of components nobody needed.
- [Dependency Hell](../dependency-hell/): the version conflicts that unused dependencies make worse.
- [Remove Dead Code](../remove-dead-code/): the refactoring that finishes the job once the decision is made.

## References and further reading

- William J. Brown, Raphael C. Malveau, Hays W. McCormick III, and Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. Lists Boat Anchor among the software development anti-patterns. <https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Martin Fowler, "Yagni", martinfowler.com, 2015. On the cost of building features before they are needed. <https://martinfowler.com/bliki/Yagni.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. The Speculative Generality smell and Remove Dead Code refactoring. <https://refactoring.com/>
- Hal R. Arkes and Catherine Blumer, "The Psychology of Sunk Cost", *Organizational Behavior and Human Decision Processes*, 35(1), 1985. The classic experimental study of the sunk cost effect.
- Michael T. Nygard, "Documenting Architecture Decisions", Cognitect blog, 2011. A lightweight way to record why a component was added and why it was removed.
- Wikipedia, "Boat anchor (metaphor)". <https://en.wikipedia.org/wiki/Boat_anchor_(metaphor)>
- Wikipedia, "Sunk cost". <https://en.wikipedia.org/wiki/Sunk_cost>
