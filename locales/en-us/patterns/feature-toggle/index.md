---
title: Feature Toggle
slug: feature-toggle
category: devops
kind: pattern
summary: Wrap a code path in a runtime switch so you can deploy code without releasing it, and turn behavior on or off for some or all users without a new deployment.
aliases:
  - Feature Flag
  - Feature Switch
  - Feature Flipper
  - Conditional Feature
tags:
  - devops
  - release-engineering
  - configuration
  - experimentation
related:
  - trunk-based-development
  - continuous-delivery
  - canary-release
  - dark-launch
  - a-b-testing
  - branch-by-abstraction
  - externalized-configuration
  - strategy
---

# Feature Toggle

## Summary

A feature toggle is a conditional in your code whose value is decided at run time, from configuration or a toggle service, rather than at build time. It lets you merge and deploy code that is not ready for users, release a feature gradually or to chosen groups, run experiments, and switch off a misbehaving feature in seconds. Toggles are powerful and cheap to add, which is why they also need active management: every toggle is temporary complexity you must eventually remove.

## Also known as

Feature Flag, Feature Switch, Feature Flipper, Conditional Feature. "Feature flag" is now the most common term in tools and documentation. Do not confuse it with the [Flag Argument](../flag-argument/) code smell, which is a Boolean parameter that makes a function do two different things.

## Intent

Decouple deploying code from releasing features, so that code can reach production continuously while the decision of who sees what, and when, is made separately and can be reversed instantly.

## Problem

An online grocery store is rebuilding its checkout to support split payments (part gift card, part credit card). The work will take six weeks. The team practices [Trunk-Based Development](../trunk-based-development/) and deploys several times a day, so the half-built checkout has to live in the same codebase that serves every customer today.

Keeping it on a branch for six weeks would recreate the merge pain the team left behind. Merging it unprotected would show customers a broken payment screen. And the launch plan has its own demands: the product manager wants employees to try it first, then 5% of customers, then everyone, with the ability to retreat instantly if payment failures rise. Marketing wants the public launch on a specific Tuesday, regardless of when the last commit lands. And the operations team wants a way to turn off the expensive gift card balance lookup during peak hours if the gift card provider struggles.

None of these needs is about the code itself. They are all about controlling, at run time, which code path runs for whom.

## Context and forces

- **Integration wants small, frequent merges**; features take weeks.
- **Release timing is a business decision**, often disconnected from when the code is finished.
- **Risk is easier to manage in stages.** Exposing a change to 1% of users first limits the damage of a bug.
- **Rollback by redeployment is slow**; switching a value is fast.
- **Every conditional adds paths to test.** Two toggles make four combinations, ten make 1,024.
- **Old toggles are dangerous.** A forgotten flag can be flipped by accident, or reused with a new meaning.
- **Different toggles have different lifetimes and owners.** A release toggle lives for weeks; a permission toggle may live for years.

## Solution

Put a decision point in the code (the toggle point) that asks a toggle router whether a feature is on for the current context, and supply the answer from configuration that can change without a deployment.

Pete Hodgson's article on martinfowler.com classifies toggles by how long they live and how dynamic their decision is. The categories matter because they need different handling:

- **Release toggles** hide incomplete or untested code. They are short-lived (days to weeks) and usually static per environment. Remove them as soon as the feature is fully released.
- **Experiment toggles** route users into cohorts for [A/B Testing](../a-b-testing/). They are decided per request, must be consistent for each user, and live as long as the experiment needs to gather significant data.
- **Ops toggles** control operational aspects, such as disabling an expensive feature under load. Some are short-lived; long-lived ones act as kill switches.
- **Permission toggles** expose features to specific users, such as beta testers, employees, or premium customers. They can live for years and are often a product feature in their own right.

The participants are:

- **Toggle point**: the place in the code that branches on the toggle's state. Keep these few and at the edges.
- **Toggle router**: evaluates a toggle for a given context (user, tenant, region, request) and returns its state or variant.
- **Toggle configuration**: the rules, stored in a file, a database, or a toggle management service, changeable at run time.
- **Toggle context**: the facts the router uses, such as user ID, account type, or country.
- **Toggle registry**: the list of all toggles with their type, owner, creation date, and expiry, so that they can be managed and retired.

## Structure

```mermaid
flowchart LR
    Request[Request with user context] --> Point[Toggle point in checkout code]
    Point --> Router[Toggle router]
    Config[(Toggle configuration)] --> Router
    Admin[Product or ops team] -->|change rules at run time| Config
    Router -->|on| NewPath[Split payment checkout]
    Router -->|off| OldPath[Existing checkout]
```

The checkout code asks the router a question ("is split payment on for this user?") rather than reading configuration itself. The router applies the current rules: explicit allow lists, percentage rollouts, environment defaults. People change those rules without touching the code. Both code paths are deployed; the toggle only chooses between them, which is why the same mechanism serves release, experiment, ops, and permission purposes.

## Example

This TypeScript toggle router supports explicit allow lists, percentage rollouts with stable bucketing (the same user always gets the same answer), and a registry that records each toggle's kind, owner, and expiry date. Toggle names are a union type, so a typo is a compile error and removing a toggle makes the compiler point at every toggle point.

```typescript
// src/toggles/router.ts
import { createHash } from "node:crypto";

export type ToggleName =
  | "checkout.split-payments"
  | "checkout.gift-card-balance-lookup"
  | "search.ranking-v2";

export type ToggleKind = "release" | "experiment" | "ops" | "permission";

export interface ToggleDefinition {
  kind: ToggleKind;
  owner: string;
  expires?: string; // ISO date; required for release and experiment toggles
  defaultEnabled: boolean;
}

export interface ToggleRule {
  enabled?: boolean;          // overrides everything below when set
  allowUserIds?: string[];
  allowSegments?: string[];   // for example "employees", "beta"
  rolloutPercent?: number;    // 0..100, by stable user bucket
}

export interface ToggleContext {
  userId: string;
  segments: string[];
}

export const registry: Record<ToggleName, ToggleDefinition> = {
  "checkout.split-payments": { kind: "release", owner: "checkout-team", expires: "2027-02-28", defaultEnabled: false },
  "checkout.gift-card-balance-lookup": { kind: "ops", owner: "payments-sre", defaultEnabled: true },
  "search.ranking-v2": { kind: "experiment", owner: "search-team", expires: "2027-01-15", defaultEnabled: false },
};

// Hash toggle name and user together so different toggles get independent buckets.
export function bucket(toggle: ToggleName, userId: string): number {
  const digest = createHash("sha256").update(`${toggle}:${userId}`).digest();
  return digest.readUInt32BE(0) % 100;
}

export class ToggleRouter {
  constructor(private rules: Partial<Record<ToggleName, ToggleRule>>) {}

  updateRules(rules: Partial<Record<ToggleName, ToggleRule>>): void {
    this.rules = rules; // called by a poller or a push subscription; no redeploy needed
  }

  isEnabled(name: ToggleName, ctx: ToggleContext): boolean {
    const rule = this.rules[name];
    if (!rule) return registry[name].defaultEnabled;
    if (rule.enabled !== undefined) return rule.enabled;
    if (rule.allowUserIds?.includes(ctx.userId)) return true;
    if (rule.allowSegments?.some((s) => ctx.segments.includes(s))) return true;
    if (rule.rolloutPercent !== undefined) return bucket(name, ctx.userId) < rule.rolloutPercent;
    return registry[name].defaultEnabled;
  }
}

export function expiredToggles(today = new Date()): ToggleName[] {
  return (Object.keys(registry) as ToggleName[]).filter((name) => {
    const expires = registry[name].expires;
    return expires !== undefined && new Date(expires) < today;
  });
}
```

The checkout uses the toggle in exactly one place: where it chooses which payment flow to build. Everything downstream receives a [Strategy](../strategy/) object and never looks at toggles, which keeps the conditional from spreading through the codebase.

```typescript
// src/checkout/payment-flow.ts
import { ToggleRouter, type ToggleContext } from "../toggles/router.js";

export interface Cart { id: string; totalCents: number }
export interface PaymentInstruction { method: "card" | "gift-card"; amountCents: number }

export interface PaymentFlow {
  plan(cart: Cart, giftCardBalanceCents: number): PaymentInstruction[];
}

const singleCardFlow: PaymentFlow = {
  plan: (cart) => [{ method: "card", amountCents: cart.totalCents }],
};

const splitPaymentFlow: PaymentFlow = {
  plan(cart, giftCardBalanceCents) {
    const fromGiftCard = Math.min(giftCardBalanceCents, cart.totalCents);
    const remainder = cart.totalCents - fromGiftCard;
    const steps: PaymentInstruction[] = [];
    if (fromGiftCard > 0) steps.push({ method: "gift-card", amountCents: fromGiftCard });
    if (remainder > 0) steps.push({ method: "card", amountCents: remainder });
    return steps;
  },
};

export async function preparePayment(
  cart: Cart,
  ctx: ToggleContext,
  toggles: ToggleRouter,
  lookupGiftCardBalance: (userId: string) => Promise<number>,
): Promise<PaymentInstruction[]> {
  // Toggle point 1 (release toggle): which flow?
  const flow = toggles.isEnabled("checkout.split-payments", ctx) ? splitPaymentFlow : singleCardFlow;

  // Toggle point 2 (ops toggle): skip the costly lookup when operations has switched it off.
  const balance = toggles.isEnabled("checkout.gift-card-balance-lookup", ctx)
    ? await lookupGiftCardBalance(ctx.userId)
    : 0;

  return flow.plan(cart, balance);
}

// Rollout: employees first, then 5% of customers, adjusted at run time.
const toggles = new ToggleRouter({
  "checkout.split-payments": { allowSegments: ["employees"], rolloutPercent: 5 },
});

const instructions = await preparePayment(
  { id: "cart-8812", totalCents: 12_450 },
  { userId: "user-3391", segments: ["employees"] },
  toggles,
  async () => 5_000,
);
console.log(instructions); // gift card for 5000, card for 7450
```

A CI job can call `expiredToggles()` and fail the build, or open a ticket, when a release toggle outlives its expiry date. That turns cleanup from good intentions into a visible obligation.

## When to use

- You practice trunk-based development or continuous integration and need to merge unfinished features safely.
- You want to release a feature to a subset of users first (employees, beta testers, a small percentage) and widen it gradually.
- Launch dates are set by the business and should not require a deployment at a specific time.
- You need a fast kill switch for a risky or expensive feature, faster than a rollback deployment.
- You run experiments that compare variants of a feature on real users.
- Some features are available only to certain plans, customers, or regions (permission toggles).

## When to not use

- As a replacement for a real configuration system or entitlement model. If a "toggle" will live forever and drive billing, model it as product configuration with proper ownership, see [Externalized Configuration](../externalized-configuration/).
- For large structural rewrites spread across many files. Prefer [Branch by Abstraction](../branch-by-abstraction/), and use one toggle at the abstraction's single switch point rather than dozens of scattered checks.
- When you cannot commit to removing release toggles. A codebase with hundreds of stale toggles is harder to understand and test than one with long-lived branches.
- For changes that cannot coexist, such as an incompatible database schema change. Toggles switch code, not data; use [Expand and Contract](../expand-and-contract/) for the data side.
- For tiny, low-risk changes that can simply ship. Not every bug fix needs a flag.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Decouples deployment from release; code ships continuously | Each toggle adds code paths, and combinations grow quickly |
| Gradual rollout and instant rollback without a redeploy | Stale toggles accumulate as technical debt |
| Lets unfinished work merge daily, avoiding long-lived branches | Behavior in production depends on runtime state, which complicates debugging |
| Enables experiments, betas, and per-customer features | A toggle service becomes a dependency that must be fast and available |
| Gives operations a kill switch for expensive or risky features | Reusing or misconfiguring a toggle can cause severe incidents |

The central tension is between flexibility and complexity. Each toggle buys you control over release timing and risk, and charges you an extra code path to test, understand, and eventually delete. The [technical debt](https://en.wikipedia.org/wiki/Technical_debt) is easy to see in principle and easy to forget in practice. Treat release toggles as inventory with a carrying cost: give each an owner and an expiry date, keep the number in flight small, and delete them as soon as the feature is fully on. The cautionary tale is Knight Capital's 2012 trading loss of about $440 million, in which a repurposed flag activated old, dormant code on a server that had not received the new deployment.

## Implementation notes

- **Keep toggle points at the edges.** Decide once, near the entry point, and pass a strategy or configuration object inward. Scattered `if (flags.x)` checks are hard to remove.
- **Make toggles typed.** A union of known names, as above, catches typos and helps removal.
- **Bucket deterministically.** Hash the user ID together with the toggle name, so a user's experience is stable across requests and independent between toggles. Avoid `Math.random()` for user-facing rollouts.
- **Evaluate locally, update asynchronously.** Fetch rules in the background and evaluate in memory, so a slow toggle service never slows requests. Define safe defaults for when the service is unreachable.
- **Test both states.** Run the test suite with the toggles that are about to be released set to on, as well as with production defaults. Avoid testing all combinations; test the ones you will actually run.
- **Never reuse a toggle name.** Retire it and create a new one; that is precisely the failure that hurt Knight Capital.
- **Audit changes.** Record who changed which toggle and when. Toggle changes are production changes.
- **Distinguish related techniques.** A [Canary Release](../canary-release/) routes a fraction of traffic to a new deployment of the whole service; a feature toggle routes users to a code path inside the same deployment. A [Dark Launch](../dark-launch/) runs new code in production without showing its results to users, often using a toggle to do so.

## Known uses

- Flickr and Etsy described using feature flags to deploy continuously from a single trunk around 2009 to 2011.
- Facebook's Gatekeeper system controls which users see which features and is described in "Rapid release at massive scale" (2017).
- Commercial and open source toggle services include LaunchDarkly, Unleash, Flagsmith, Split, ConfigCat, and Azure App Configuration's feature manager.
- OpenFeature, a Cloud Native Computing Foundation project, defines a vendor-neutral API and SDKs for evaluating feature flags.

## Related patterns

- [Trunk-Based Development](../trunk-based-development/): release toggles are what make a single shared trunk practical.
- [Continuous Delivery](../continuous-delivery/): toggles separate deploying code from releasing features.
- [Canary Release](../canary-release/): exposes a new deployment to a fraction of traffic; toggles expose a code path within a deployment.
- [Dark Launch](../dark-launch/): runs new code invisibly in production, often switched by a toggle.
- [A/B Testing](../a-b-testing/): uses experiment toggles to assign users to variants and measure outcomes.
- [Branch by Abstraction](../branch-by-abstraction/): for large replacements, uses a single toggle at one abstraction.
- [Externalized Configuration](../externalized-configuration/): the broader idea of changing behavior without rebuilding.
- [Strategy](../strategy/): keeps toggled behavior behind an interface so the conditional stays in one place.

## References and further reading

- Pete Hodgson, "Feature Toggles (aka Feature Flags)", martinfowler.com, 2017. <https://martinfowler.com/articles/feature-toggles.html>
- Martin Fowler, "FeatureFlag", martinfowler.com. <https://martinfowler.com/bliki/FeatureFlag.html>
- Paul Hammant and contributors, "Feature Flags", trunkbaseddevelopment.com. <https://trunkbaseddevelopment.com/feature-flags/>
- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Microsoft, "Progressive experimentation with feature flags", Microsoft Learn. <https://learn.microsoft.com/en-us/devops/operate/progressive-experimentation-feature-flags>
- OpenFeature, "OpenFeature Specification". <https://openfeature.dev/specification/>
- Chuck Rossi, "Rapid release at massive scale", Engineering at Meta, 2017. <https://engineering.fb.com/2017/08/31/web/rapid-release-at-massive-scale/>
- U.S. Securities and Exchange Commission, order in the matter of Knight Capital Americas LLC, Release No. 34-70694, 2013.
- Wikipedia, "Knight Capital Group". <https://en.wikipedia.org/wiki/Knight_Capital_Group>
- Wikipedia, "Feature toggle". <https://en.wikipedia.org/wiki/Feature_toggle>
