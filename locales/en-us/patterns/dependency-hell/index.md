---
title: Dependency Hell
slug: dependency-hell
category: anti-patterns
kind: anti-pattern
summary: A project's third-party dependencies demand versions of each other that cannot all be satisfied at once, so upgrades, installs, and builds become slow, fragile, and frightening.
aliases:
  - DLL Hell
  - JAR Hell
  - Diamond dependency problem
  - Version conflict
tags:
  - dependency-management
  - versioning
  - build
  - supply-chain
  - maintainability
related:
  - semantic-versioning
  - circular-dependency
  - acyclic-dependencies-principle
  - stable-dependencies-principle
  - anti-corruption-layer
  - vendor-lock-in
  - not-invented-here
  - leaky-abstraction
---

# Dependency Hell

## Summary

Dependency hell is the state a project reaches when its third-party packages, and the packages those packages need, place requirements on each other that cannot all be met. Library A needs version 1 of a shared component, library B needs version 2, and only one can be loaded; or both get loaded and quietly disagree. The visible result is a team that is afraid to upgrade anything, builds that work on one laptop and fail in CI (continuous integration), and security patches that sit unapplied for months because applying them breaks something unrelated.

## Also known as

The name comes from the wider industry and is documented on Wikipedia under [dependency hell](https://en.wikipedia.org/wiki/Dependency_hell). Platform-specific forms have their own names: [DLL Hell](https://en.wikipedia.org/wiki/DLL_Hell) on Windows, where applications overwrote shared dynamic-link libraries in the system directory; JAR Hell on the Java Virtual Machine, where two versions of a class end up on the same classpath; and the "diamond dependency" problem, where two of your dependencies share a third dependency at incompatible versions. In the JavaScript world you will also hear "npm hell" or "node_modules hell".

## Symptoms

- **Upgrades are events.** Bumping one library requires a ticket, a branch that lives for weeks, and a list of other libraries that have to move at the same time.
- **The resolver cannot find a solution.** The package manager reports conflicting peer requirements, or the team keeps a standing habit of passing flags such as `--force` or `--legacy-peer-deps` to get past errors.
- **Duplicate copies in the tree.** Tools such as `npm ls` show three versions of the same date or decimal library. Bundles grow, and objects created by one copy fail `instanceof` checks in another.
- **"Works on my machine."** Builds depend on whatever versions happened to be resolved at install time, so two developers with the same commit get different trees.
- **Pinned versions with comments like "do not upgrade".** Nobody remembers why, and nobody dares find out.
- **Known vulnerabilities that stay open.** The fix exists upstream, but it ships only in a major version that conflicts with another dependency.
- **Long, deep trees for small features.** A single convenience package pulls in dozens of transitive packages you never chose and never reviewed.

## Causes

- **Transitive dependencies you do not control.** You choose your direct dependencies; they choose theirs. Conflicts usually arise two or three levels down, where nobody on your team is looking.
- **Breaking changes without honest versioning.** [Semantic Versioning](../semantic-versioning/) only works when maintainers follow it. A patch release that changes behavior, or a library that never leaves 0.x, makes version ranges meaningless.
- **Shared global installation.** DLL Hell came from many applications sharing one system directory. Global Python site-packages or a single shared classpath recreate the same problem.
- **One version per process.** Many runtimes can load only one copy of a module or class name. When two consumers need different major versions, there is no correct answer.
- **Leaking a dependency's types through your API.** When library B exposes types from library C in its public interface, every consumer of B is now coupled to C's version, which is a [Leaky Abstraction](../leaky-abstraction/) at the package level.
- **Deferred upgrades.** Skipping upgrades for a year turns many small, easy steps into one large, risky jump across several major versions at once.
- **Low cost to add, high cost to remove.** Adding a package is one command. Removing it later means finding every call site, so dependencies accumulate.

## Consequences

- **Security exposure.** Unpatched transitive packages are a common route for vulnerabilities, and dependency hell is the main reason teams fall behind on patches.
- **Lost productivity.** Engineers spend days reading changelogs and resolver output instead of building features. Russ Cox's essay "Our Software Dependency Problem" argues that the cost of a dependency is mostly paid later, in exactly this way.
- **Fragile builds.** Without a lockfile, a new release of a package you have never heard of can break production deploys overnight. The 2016 removal of the tiny left-pad package from the npm registry broke builds across the JavaScript ecosystem in a single afternoon.
- **Subtle runtime bugs.** Two copies of a library mean two registries, two singletons, two sets of class identities. Code that passes type checks can still fail at runtime.
- **Stagnation.** The team stops upgrading the language runtime and framework because the dependency tree cannot follow, and the gap grows until a rewrite looks cheaper than catching up.

## Example

A checkout service uses a payments SDK. The SDK depends on version 1 of a decimal arithmetic library and checks that amounts passed to it are instances of that library's `Decimal` class. The checkout team, meanwhile, upgraded their own code to version 2 of the same decimal library for its better rounding API.

```json
{
  "name": "checkout-service",
  "dependencies": {
    "acme-payments-sdk": "^3.4.0",
    "precise-decimal": "^2.1.0"
  }
}
```

The package manager installs `precise-decimal@2` at the top level and nests `precise-decimal@1` inside the SDK. Both are called `Decimal`, and in TypeScript their shapes are close enough that the call compiles.

```typescript
import { Decimal } from "precise-decimal"; // resolves to version 2
import { PaymentsClient } from "acme-payments-sdk"; // internally uses version 1

interface CartLine { sku: string; quantity: number; unitPrice: string }

const payments = new PaymentsClient({ apiKey: process.env.PAYMENTS_API_KEY ?? "" });

export async function chargeCart(cartId: string, lines: CartLine[], cardToken: string) {
  const total = lines.reduce(
    (sum, line) => sum.plus(new Decimal(line.unitPrice).times(line.quantity)),
    new Decimal(0),
  );

  // Compiles, then fails at runtime inside the SDK:
  // "amount must be an instance of Decimal" because the SDK checks against its own copy.
  return payments.charge({ amount: total, currency: "USD", source: cardToken, reference: cartId });
}
```

The team now has three bad options. Downgrade their own code to version 1 and lose the rounding fix. Force a single version with an override and hope the SDK still works with version 2. Or wait for the SDK vendor to upgrade. Meanwhile a security advisory lands for version 1 of the decimal library, and the SDK's next major release, which fixes it, also changes the charge API. Every path touches several unrelated parts of the system at once. That is dependency hell in miniature.

## Refactored solution

There is no single fix, because the problem is partly technical and partly a matter of habit. The aim is a dependency graph that is small, explicit, reproducible, and walled off from your domain code.

**Isolate third-party types behind your own boundary.** The root of the runtime failure is that a third-party type crossed a boundary it did not own. Put an [Anti-Corruption Layer](../anti-corruption-layer/) between your code and the SDK, and pass only your own types or plain values (here, integer minor units) across it. Only the adapter imports the SDK, so an SDK upgrade touches one file.

```typescript
// money.ts: your own type, no third-party dependency.
export type Currency = "USD" | "EUR" | "GBP";
export interface Money { readonly minorUnits: bigint; readonly currency: Currency }

export function sumLines(lines: readonly { quantity: number; unitPriceMinor: bigint }[], currency: Currency): Money {
  const minorUnits = lines.reduce((sum, l) => sum + l.unitPriceMinor * BigInt(l.quantity), 0n);
  return { minorUnits, currency };
}

// payment-gateway.ts: the port your domain depends on.
export interface PaymentGateway {
  charge(amount: Money, cardToken: string, reference: string): Promise<{ chargeId: string }>;
}

// acme-payment-gateway.ts: the only file that imports the SDK.
import { PaymentsClient, Decimal as SdkDecimal } from "acme-payments-sdk";

export class AcmePaymentGateway implements PaymentGateway {
  constructor(private readonly client: PaymentsClient) {}

  async charge(amount: Money, cardToken: string, reference: string) {
    // Build the SDK's own Decimal from a string, so its version never leaks out.
    const major = new SdkDecimal(amount.minorUnits.toString()).dividedBy(100);
    const result = await this.client.charge({ amount: major, currency: amount.currency, source: cardToken, reference });
    return { chargeId: result.id };
  }
}

// Usage in checkout: no decimal library and no SDK types in sight.
export async function chargeCart(gateway: PaymentGateway, cartId: string, lines: { quantity: number; unitPriceMinor: bigint }[], cardToken: string) {
  const total = sumLines(lines, "USD");
  return gateway.charge(total, cardToken, cartId);
}
```

This assumes the SDK re-exports its `Decimal`; if it does not, ask the vendor to accept strings or numbers, which is the better API anyway.

**Make the graph reproducible.** Commit the lockfile (`package-lock.json`, `pnpm-lock.yaml`, `poetry.lock`, `go.sum`) and install with the command that honors it exactly (`npm ci`). The same commit should produce the same tree on every machine.

**Prefer peer dependencies for shared types.** If you publish a library whose API exposes another library's types, declare that library as a peer dependency so the application chooses one version for everyone, instead of each library shipping its own nested copy.

**Keep the tree small.** Before adding a package, ask what it costs to own: its size, its transitive count, its maintenance activity, and whether ten lines of your own code would do. This is a judgment call, and it cuts both ways (see [Not Invented Here](../not-invented-here/)).

**Upgrade continuously.** Automated update bots that open small pull requests weekly turn one terrifying upgrade per year into fifty boring ones. Boring is the goal.

**Use overrides as a scalpel, not a habit.** Package managers let you force a transitive version (`overrides` in npm, `resolutions` in Yarn, `pnpm.overrides`). Each override is a promise that you tested the combination, so record why it exists and when to remove it.

**Detect duplicates in CI.** Fail the build when the tree contains more than one major version of packages you know must be singletons (frameworks, decimal or date libraries, dependency injection containers).

Go's module system takes a different angle with minimal version selection, which picks the oldest version that satisfies every requirement and makes builds reproducible without a separate solver. Google's monorepo enforces a "one version" rule for third-party code. Both show that much of dependency hell is a policy choice.

## When to use

Nobody chooses dependency hell, but some of its ingredients are acceptable on purpose:

- **Throwaway prototypes and spikes.** Pulling in heavy, overlapping packages to test an idea quickly is fine if the code will be deleted.
- **Tolerating duplicate versions temporarily during a migration.** Running two major versions of a library side by side while you move call sites one at a time is a reasonable, bounded cost.
- **Pinning an old version deliberately.** When an upgrade has a known regression, pinning and documenting the reason is better than upgrading blindly.
- **Accepting a large dependency for a hard problem.** Cryptography, time zones, and parsers are worth a deep tree; writing your own is riskier.

## When to not use

- **When the dependency's types leak into your domain model.** Every upgrade will then ripple through business logic.
- **When security patches cannot be applied within days.** That is the clearest sign the graph has become unmanageable.
- **When builds are not reproducible.** Without a committed lockfile you are always one upstream release away from a broken deploy.
- **When a library is long-lived and shared across many services.** Version conflicts multiply with every consumer, so invest in a narrow, stable interface.
- **When you are adding a package for a few lines of logic.** The ongoing cost of owning the dependency usually exceeds the cost of writing it.

## Related patterns

- [Semantic Versioning](../semantic-versioning/): the convention that makes version ranges trustworthy; dependency hell is what happens when it is ignored or impossible.
- [Circular Dependency](../circular-dependency/): a structural cousin inside your own code, where modules depend on each other; dependency hell is about version conflicts across packages.
- [Acyclic Dependencies Principle](../acyclic-dependencies-principle/) and [Stable Dependencies Principle](../stable-dependencies-principle/): Robert C. Martin's rules for keeping a package graph healthy.
- [Anti-Corruption Layer](../anti-corruption-layer/): the boundary that stops third-party types from spreading.
- [Vendor Lock-In](../vendor-lock-in/): a related trap where a dependency becomes too costly to leave rather than too costly to upgrade.
- [Not Invented Here](../not-invented-here/): the opposite failure, rewriting everything to avoid dependencies at all.
- [Leaky Abstraction](../leaky-abstraction/): libraries that expose their own dependencies' types cause many diamond conflicts.

## References and further reading

- Wikipedia, "Dependency hell". <https://en.wikipedia.org/wiki/Dependency_hell>
- Wikipedia, "DLL Hell". <https://en.wikipedia.org/wiki/DLL_Hell>
- Tom Preston-Werner, "Semantic Versioning 2.0.0". <https://semver.org/>
- Russ Cox, "Our Software Dependency Problem", research!rsc, 2019. <https://research.swtch.com/deps>
- Russ Cox, "Minimal Version Selection (Go & Versioning, Part 4)", research!rsc, 2018. <https://research.swtch.com/vgo-mvs>
- Titus Winters, Tom Manshreck, and Hyrum Wright (editors), *Software Engineering at Google: Lessons Learned from Programming Over Time*, O'Reilly, 2020. The chapter on dependency management discusses the one-version rule and why dependency management is harder than version control.
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. Introduces the Acyclic Dependencies and Stable Dependencies principles.
- npm documentation, "package-lock.json". <https://docs.npmjs.com/cli/v10/configuring-npm/package-lock-json>
- Go documentation, "Go Modules Reference". <https://go.dev/ref/mod>
