---
title: Stable Abstractions Principle
slug: stable-abstractions-principle
category: principles
kind: principle
summary: A component should be as abstract as it is stable, so that the parts everyone depends on can still be extended without being edited.
aliases:
  - SAP
tags:
  - package-design
  - component-design
  - dependencies
  - metrics
related:
  - stable-dependencies-principle
  - acyclic-dependencies-principle
  - dependency-inversion-principle
  - open-closed-principle
  - common-closure-principle
  - plugin
  - low-coupling
---

# Stable Abstractions Principle

## Summary

The Stable Abstractions Principle (SAP) says that a component's abstractness should match its stability. Components that many others depend on are hard to change, so they should consist mostly of interfaces and abstract types that can be extended without being modified. Components that nobody depends on are easy to change, so that is where concrete, volatile code belongs.

## Statement

Robert C. Martin's wording is short: "A component should be as abstract as it is stable." In his earlier writing the unit was a "package"; in *Clean Architecture* it is a "component", meaning the smallest unit you can release and deploy on its own (a JAR, a DLL, a gem, an npm package, or a workspace package in a [monorepo](https://en.wikipedia.org/wiki/Monorepo)).

The principle has two halves:

- A **stable** component should be **abstract**, so that its stability does not prevent it from being extended.
- An **unstable** component should be **concrete**, since its instability lets the concrete code inside it change easily.

## Origin

Martin introduced the package principles in a series of columns for *C++ Report* in the mid-1990s, including "Granularity" (1996) and "Stability" (1997), and collected them in *Agile Software Development: Principles, Patterns, and Practices* (2002). There they appear as six principles: three about package [cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) (the [Reuse-Release Equivalence Principle](../reuse-release-equivalence-principle/), the [Common Closure Principle](../common-closure-principle/), and the [Common Reuse Principle](../common-reuse-principle/)) and three about package [coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) (the [Acyclic Dependencies Principle](../acyclic-dependencies-principle/), the [Stable Dependencies Principle](../stable-dependencies-principle/), and this one). *Clean Architecture* (2017) restates all six in terms of components.

SAP is the last of the coupling principles, and it only makes sense next to the Stable Dependencies Principle (SDP). SDP says dependencies should point toward stability. SAP adds that stability should coincide with abstraction. Put the two together and you get the component-level version of the [Dependency Inversion Principle](../dependency-inversion-principle/): dependencies point toward abstractions.

## Explanation

Martin's notion of stability is not about how often code changes. It is about how hard it is to change, measured by who depends on it. He defines a few metrics, which Wikipedia summarizes under [software package metrics](https://en.wikipedia.org/wiki/Software_package_metrics):

- **Fan-in (Ca, afferent couplings)**: the number of classes outside the component that depend on classes inside it.
- **Fan-out (Ce, efferent couplings)**: the number of classes inside the component that depend on classes outside it.
- **Instability (I)**: `I = Ce / (Ca + Ce)`. Zero means maximally stable (many dependents, no dependencies). One means maximally unstable (no dependents, so nothing stops you changing it).
- **Abstractness (A)**: the number of abstract classes and interfaces divided by the total number of classes. Zero means fully concrete, one means fully abstract.

Plot every component on a graph with I on the horizontal axis and A on the vertical axis. Two corners are healthy. The top left (I = 0, A = 1) is a stable, fully abstract component, such as a package of interfaces that the rest of the system implements. The bottom right (I = 1, A = 0) is an unstable, fully concrete component, such as an application's composition root or an adapter for a specific vendor.

The other two corners are trouble:

- **The zone of pain** (near I = 0, A = 0) holds components that are concrete and heavily depended on. Every change ripples through all dependents, so nobody wants to change them, yet they are concrete, so the only way to extend them is to edit them. A shared database schema module is the classic resident.
- **The zone of uselessness** (near I = 1, A = 1) holds abstractions nobody implements or uses. They are usually leftovers: interfaces created "for flexibility" that never got a second implementation.

The line from (0, 1) to (1, 0) is what Martin calls the **main sequence**. Its equation is `A + I = 1`. A component's **distance** from it, `D = |A + I - 1|`, is a single number between 0 and 1 that tells you how badly balanced it is. You do not need components exactly on the line; you want them near it, and you want to know which ones drift away.

Why does abstraction rescue a stable component? Because of the [Open-Closed Principle](../open-closed-principle/). Code that depends on an interface can receive new behavior through a new implementation, in some other, unstable component, without the stable component changing at all. Stability then stops being a cage.

Some concrete components legitimately sit in the zone of pain because they are nonvolatile. The standard library's string type is concrete and depended on by everything, and that is fine because it almost never changes. The principle bites hardest on components that are both widely used and still evolving: business rules, schemas, shared domain types.

## Example

Consider an online shop split into workspace packages. The team runs a small script in continuous integration that reads the package graph and reports each package's metrics. The script below works at module granularity (counting dependent packages, not dependent classes), which is coarser than Martin's definition and good enough to spot outliers.

```typescript
interface ComponentInfo {
  name: string;
  dependsOn: readonly string[];
  abstractTypes: number; // exported interfaces and abstract classes
  totalTypes: number;    // all exported classes, interfaces, and type aliases with behavior
}

type Zone = "main-sequence" | "zone-of-pain" | "zone-of-uselessness";

interface ComponentMetrics {
  name: string;
  fanIn: number;
  fanOut: number;
  instability: number;
  abstractness: number;
  distance: number;
  zone: Zone;
}

export function analyzeComponents(
  components: readonly ComponentInfo[],
  tolerance = 0.5,
): ComponentMetrics[] {
  const fanIn = new Map<string, number>(components.map((c) => [c.name, 0]));
  for (const component of components) {
    for (const dep of component.dependsOn) {
      if (fanIn.has(dep)) fanIn.set(dep, (fanIn.get(dep) ?? 0) + 1);
    }
  }

  return components.map((component) => {
    const ca = fanIn.get(component.name) ?? 0;
    const ce = component.dependsOn.filter((d) => fanIn.has(d)).length;
    const instability = ca + ce === 0 ? 1 : ce / (ca + ce);
    const abstractness = component.totalTypes === 0 ? 0 : component.abstractTypes / component.totalTypes;
    const distance = Math.abs(abstractness + instability - 1);

    let zone: Zone = "main-sequence";
    if (distance > tolerance) zone = abstractness + instability < 1 ? "zone-of-pain" : "zone-of-uselessness";

    return { name: component.name, fanIn: ca, fanOut: ce, instability, abstractness, distance, zone };
  });
}

const shop: ComponentInfo[] = [
  { name: "@shop/payments-api", dependsOn: [], abstractTypes: 6, totalTypes: 7 },
  { name: "@shop/orders-domain", dependsOn: ["@shop/payments-api", "@shop/db-schema"], abstractTypes: 4, totalTypes: 12 },
  { name: "@shop/db-schema", dependsOn: [], abstractTypes: 0, totalTypes: 18 },
  { name: "@shop/payments-stripe", dependsOn: ["@shop/payments-api"], abstractTypes: 0, totalTypes: 5 },
  { name: "@shop/reporting", dependsOn: ["@shop/db-schema", "@shop/orders-domain"], abstractTypes: 0, totalTypes: 9 },
  { name: "@shop/checkout-app", dependsOn: ["@shop/orders-domain", "@shop/payments-stripe", "@shop/db-schema"], abstractTypes: 0, totalTypes: 14 },
];

for (const m of analyzeComponents(shop)) {
  if (m.zone !== "main-sequence") {
    console.warn(`${m.name}: I=${m.instability.toFixed(2)} A=${m.abstractness.toFixed(2)} D=${m.distance.toFixed(2)} (${m.zone})`);
  }
}
// @shop/db-schema: I=0.00 A=0.00 D=1.00 (zone-of-pain)
```

The report flags `@shop/db-schema`: three packages depend on it, it depends on nothing, and it contains only concrete row types and query helpers. Every schema change forces edits in orders, reporting, and checkout. Meanwhile `@shop/payments-api` is just as stable and causes no pain, because it is almost entirely interfaces.

Here is what `@shop/payments-api` looks like, and how the volatile vendor code lives in an unstable package that depends on it.

```typescript
// @shop/payments-api: stable and abstract
export interface Money { amountMinor: number; currency: string }

export interface ChargeRequest { orderId: string; amount: Money; customerToken: string }

export type ChargeOutcome =
  | { kind: "succeeded"; providerReference: string }
  | { kind: "declined"; reason: string };

export interface PaymentGateway {
  charge(request: ChargeRequest): Promise<ChargeOutcome>;
  refund(providerReference: string, amount: Money): Promise<void>;
}

// @shop/payments-stripe: unstable and concrete
import type { ChargeOutcome, ChargeRequest, Money, PaymentGateway } from "@shop/payments-api";

export class StripeGateway implements PaymentGateway {
  constructor(private readonly apiKey: string, private readonly baseUrl = "https://api.stripe.com") {}

  async charge(request: ChargeRequest): Promise<ChargeOutcome> {
    const response = await fetch(`${this.baseUrl}/v1/payment_intents`, {
      method: "POST",
      headers: { authorization: `Bearer ${this.apiKey}`, "idempotency-key": request.orderId },
      body: new URLSearchParams({
        amount: String(request.amount.amountMinor),
        currency: request.amount.currency.toLowerCase(),
        payment_method: request.customerToken,
        confirm: "true",
      }),
    });
    const body = (await response.json()) as { id?: string; error?: { message: string } };
    return body.id ? { kind: "succeeded", providerReference: body.id } : { kind: "declined", reason: body.error?.message ?? "unknown" };
  }

  async refund(providerReference: string, amount: Money): Promise<void> {
    await fetch(`${this.baseUrl}/v1/refunds`, {
      method: "POST",
      headers: { authorization: `Bearer ${this.apiKey}` },
      body: new URLSearchParams({ payment_intent: providerReference, amount: String(amount.amountMinor) }),
    });
  }
}
```

Adding a second provider means adding a new unstable package. `@shop/payments-api` and everything that depends on it stay untouched. The fix for `@shop/db-schema` follows the same shape: move the queries the domain needs behind repository interfaces owned by `@shop/orders-domain`, and let a concrete `@shop/orders-postgres` package implement them, so the concrete schema becomes a leaf that only adapters depend on.

## When to use

- You are splitting a codebase into separately built or released components (workspace packages, libraries, services sharing a client package) and need to decide what goes where.
- A shared package has become something nobody dares to touch, and you want to understand why and what to extract.
- You are reviewing a dependency graph and want a cheap, objective signal for where design attention should go first.
- You are designing a plugin or extension point that third parties will build against, and it must stay stable for years.
- You are applying the Dependency Inversion Principle at the architecture level and want to check that the inversion actually happened.

## When to not use

- Inside a single small module or a short-lived script, where there are no component boundaries to balance.
- For nonvolatile concrete foundations such as a language runtime, a date library, or a money type that has not changed in years. Being concrete and stable is harmless when the code does not change.
- As a target to optimize. Driving every package to D = 0 by adding interfaces nobody needs creates the zone of uselessness on purpose.
- When the team is still discovering the domain and component boundaries move weekly. Measure later, once the shape has settled.

## Applying the principle

1. **Draw the component graph.** Most ecosystems can produce one: workspace manifests, import scanners such as dependency-cruiser or Madge for TypeScript, NDepend for .NET, JDepend for Java. You need fan-in, fan-out, and a count of abstract versus concrete types.
2. **Compute I, A, and D.** Sort by D and look at the top few. Ignore anything you know is nonvolatile.
3. **For a component in the zone of pain**, ask what changes in it. Extract the stable policy into interfaces in that component (or a new abstract component), and push the volatile concrete code into a new, less depended-on component that implements them. Dependents switch to the interfaces.
4. **For a component in the zone of uselessness**, either delete the unused abstractions or merge them into the component that uses them.
5. **Check direction with the Stable Dependencies Principle.** After the change, every dependency should point from a less stable component to a more stable one. If an abstract component depends on a concrete one, the abstraction is leaking.
6. **Track D over time.** A trend line in continuous integration catches drift long before anyone feels the pain.

## Misapplication and limits

The metrics are crude. Counting classes treats a ten-line interface and a two-thousand-line abstract class as equal, and type aliases, functions, and modules in TypeScript do not map neatly onto "abstract class". Use the numbers to start a conversation, not to end one.

Stability in Martin's sense ignores how often code actually changes. A package with high fan-in that never changes is not a problem; a package with modest fan-in that changes every sprint may be. Combining the graph metrics with change frequency from version control (how often each package is touched) gives a much better picture.

The principle can also push teams toward speculative abstraction: an interface for every class "because the package is stable". That cost is real, in indirection, in harder navigation, in tests that mock everything. See [You Aren't Gonna Need It](../you-arent-gonna-need-it/). Abstractions should come from an actual need to vary behavior, usually discovered when the second implementation arrives.

Finally, SAP is about compile-time and release-time dependencies. It says nothing directly about runtime coupling between services, where a "stable" API is kept stable by versioning and contracts rather than by interfaces.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Widely used components can be extended without being edited | More interfaces and indirection, so code is harder to follow |
| Gives an objective, automatable signal (distance from the main sequence) | Metrics are coarse and easy to game or misread |
| Concentrates volatility in leaf components that are cheap to change | Requires a composition root to wire concrete implementations to abstractions |
| Makes architectural intent visible in the package graph | Encourages premature abstraction if applied as a rule rather than a diagnostic |

The central tension is between flexibility and directness. Abstractions buy you the freedom to change behavior without touching widely used code, and they cost you a layer of indirection every time someone reads it. SAP tells you where that cost is worth paying: in the components that everything depends on and that still change. Everywhere else, plain concrete code is usually the better choice.

## Related patterns

- [Stable Dependencies Principle](../stable-dependencies-principle/): defines stability and requires dependencies to point toward it; SAP adds that stable components should be abstract.
- [Acyclic Dependencies Principle](../acyclic-dependencies-principle/): the first coupling principle; stability metrics only make sense on a graph without cycles.
- [Dependency Inversion Principle](../dependency-inversion-principle/): SDP plus SAP together are DIP applied to components.
- [Open-Closed Principle](../open-closed-principle/): the reason abstract components can be extended without modification.
- [Common Closure Principle](../common-closure-principle/): decides which classes change together and therefore share a component.
- [Plugin](../plugin/): a stable abstract host with unstable concrete plugins is SAP in its purest form.
- [Low Coupling](../low-coupling/): the broader goal that these metrics help measure.

## References and further reading

- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, chapter 14, "Component Coupling". <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. Introduces the package principles and metrics. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, "Stability", *C++ Report*, 1997.
- Robert C. Martin, "Granularity", *C++ Report*, 1996.
- Robert C. Martin, "OO Design Quality Metrics: An Analysis of Dependencies", 1994. The early paper that proposed instability, abstractness, and the main sequence.
- Wikipedia, "Software package metrics". <https://en.wikipedia.org/wiki/Software_package_metrics>
- Wikipedia, "Package principles". <https://en.wikipedia.org/wiki/Package_principles>
- Adam Tornhill, *Your Code as a Crime Scene*, Pragmatic Bookshelf, 2015. Combines change frequency from version control with structural analysis, a useful complement to the stability metrics.
