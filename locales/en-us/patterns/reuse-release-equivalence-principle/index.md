---
title: Reuse-Release Equivalence Principle
slug: reuse-release-equivalence-principle
category: principles
kind: principle
summary: What you share for reuse must be packaged, versioned, and released as a unit, so that the people who depend on it can choose when to take changes.
aliases:
  - REP
  - Release Reuse Equivalency Principle
tags:
  - package-design
  - component-design
  - versioning
  - reuse
related:
  - common-closure-principle
  - common-reuse-principle
  - semantic-versioning
  - dependency-hell
  - copy-and-paste-programming
  - acyclic-dependencies-principle
  - module
---

# Reuse-Release Equivalence Principle

## Summary

The Reuse-Release Equivalence Principle (REP) says that the unit you reuse and the unit you release are the same thing. If you want other teams to depend on your code, you have to give them something with a name, a version number, release notes, and a promise about compatibility. Code that is shared any other way (copied, vendored without versions, or pulled from the tip of someone else's main branch) is not really reused; it is borrowed, and it breaks without warning.

## Statement

Robert C. Martin states it as: "The granule of reuse is the granule of release."

Two consequences follow. First, a reusable component must be tracked through a release process and given release numbers, so that its users can decide which version to use and when to upgrade. Second, the classes and modules grouped into a component should make sense together as a releasable whole: a user should be able to read the release notes and understand what changed in one coherent thing, not in a grab bag of unrelated utilities.

## Origin

Martin introduced REP in "Granularity", a 1996 column in *C++ Report*, as the first of three principles of package [cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)). The other two are the [Common Closure Principle](../common-closure-principle/) and the [Common Reuse Principle](../common-reuse-principle/). Martin's early writing called it the Release Reuse Equivalency Principle; *Clean Architecture* uses the name Reuse/Release Equivalence Principle. The column was later expanded in *Agile Software Development: Principles, Patterns, and Practices* (2002) and restated for components in *Clean Architecture* (2017).

When Martin first wrote it, reuse in C++ shops often meant copying source files from one project to another. Package managers that make versioned releases cheap (Maven, npm, NuGet, Cargo, and the rest) arrived later, and they turned REP from advice into the default workflow. The principle still matters because the tooling makes releasing easy without making it disciplined.

## Explanation

Imagine a platform team writes a pricing library and tells the checkout and invoicing teams to "just import it from the shared folder". Every commit the platform team makes lands in both consumers immediately. One Tuesday the platform team renames a field and fixes a rounding rule. Checkout breaks in production because nobody there knew the change was coming; invoicing silently starts producing different totals. Neither consumer could have said "not yet", because there was no "yet": there was only the current state of the folder.

That situation is what REP rules out. Reuse means you depend on someone else's code without reading or owning it. That only works if:

- **Changes arrive in discrete, identifiable releases.** You can say "we are on 3.4.1" and know exactly what code that is.
- **You choose when to upgrade.** A new release does not reach you until you ask for it, so you can schedule the work and test it.
- **Releases communicate intent.** A version scheme such as [Semantic Versioning](../semantic-versioning/) and a changelog tell you whether an upgrade is safe or will need work.
- **The author supports older releases for a while.** At minimum, the author tells you how long a major version will receive fixes.

The second half of the principle is about cohesion. If one component bundles currency formatting, a retry helper, and the tax engine, then every release mixes concerns. A team that only wants the retry helper gets a new version every time the tax rules change, and has to read a changelog full of things it does not care about. REP's cohesion test is: would a user understand this component's releases as changes to one thing? If not, split it.

REP is the most permissive of the three cohesion principles. It pulls toward larger components, because each release has a fixed overhead (versioning, publishing, documenting) and fewer, bigger components mean fewer releases to manage. The Common Closure Principle also pulls toward grouping things that change together. The Common Reuse Principle pulls the other way, toward small components so users do not depend on things they do not need. Martin draws the three as a triangle of tension in *Clean Architecture*: favor REP and CCP and you get components that are convenient for their maintainers but trigger needless releases for users; favor CRP and REP and you get components that are pleasant to reuse but expensive to change.

## Example

A shop has a monorepo with several workspace packages. `@shop/pricing` is consumed by the checkout service and by the invoicing service, which live in other repositories. The team adopts REP by publishing `@shop/pricing` to an internal registry with semantic versions, and by adding a release gate to continuous integration that refuses to publish a package whose public surface changed without a matching version bump.

```typescript
// tools/release-gate.ts
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";

interface PackageManifest {
  name: string;
  version: string;
  private?: boolean;
}

type Bump = "none" | "patch" | "minor" | "major";

function parseVersion(version: string): [number, number, number] {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) throw new Error(`Unsupported version "${version}"`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function bumpBetween(previous: string, current: string): Bump {
  const [pMaj, pMin, pPat] = parseVersion(previous);
  const [cMaj, cMin, cPat] = parseVersion(current);
  if (cMaj > pMaj) return "major";
  if (cMaj === pMaj && cMin > pMin) return "minor";
  if (cMaj === pMaj && cMin === pMin && cPat > pPat) return "patch";
  return "none";
}

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

export async function checkPackage(dir: string): Promise<string[]> {
  const manifest = JSON.parse(await readFile(path.join(dir, "package.json"), "utf8")) as PackageManifest;
  if (manifest.private) return [];

  const tagPrefix = `${manifest.name}@`;
  const lastTag = git("tag", "--list", `${tagPrefix}*`, "--sort=-v:refname").split("\n")[0];
  if (!lastTag) return []; // first release

  const changedFiles = git("diff", "--name-only", lastTag, "HEAD", "--", dir).split("\n").filter(Boolean);
  if (changedFiles.length === 0) return [];

  const problems: string[] = [];
  const bump = bumpBetween(lastTag.slice(tagPrefix.length), manifest.version);
  if (bump === "none") {
    problems.push(`${manifest.name}: ${changedFiles.length} files changed since ${lastTag} but version is still ${manifest.version}`);
  }

  const publicApiChanged = changedFiles.some((f) => f.endsWith("src/index.ts") || f.endsWith("api-report.md"));
  if (publicApiChanged && bump === "patch") {
    problems.push(`${manifest.name}: public API changed, so a patch release is not enough`);
  }

  const changelog = await readFile(path.join(dir, "CHANGELOG.md"), "utf8").catch(() => "");
  if (!changelog.includes(`## ${manifest.version}`)) {
    problems.push(`${manifest.name}: CHANGELOG.md has no entry for ${manifest.version}`);
  }
  return problems;
}

const packages = process.argv.slice(2);
const problems = (await Promise.all(packages.map(checkPackage))).flat();
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exitCode = 1;
}
```

The consumers then depend on a released version rather than on a path:

```typescript
// checkout-service/src/totals.ts
// package.json: "@shop/pricing": "^3.4.0"
import { priceCart, type CartLine, type PricedCart } from "@shop/pricing";

export function totalsForCheckout(lines: CartLine[], region: string): PricedCart {
  const priced = priceCart(lines, { region, roundingMode: "half-even" });
  if (priced.total.amountMinor < 0) throw new Error("Negative total after discounts");
  return priced;
}
```

When the platform team ships 4.0.0 with the renamed field, checkout keeps running on 3.4.x until its own team schedules the upgrade, reads the changelog, and adjusts. Invoicing does the same on its own timetable. The platform team, for its part, promised to back-port fixes to 3.x for six months, so neither consumer is forced to upgrade in a hurry.

Notice what the release gate does not check: it does not decide whether a change is breaking. That still takes human judgment, helped by tools that extract the public API (such as API Extractor for TypeScript). REP requires a release process; it does not automate good judgment about what a release means.

## When to use

- Code is consumed by another team, another repository, or another organization, and the consumers deploy on their own schedule.
- You publish a library, SDK, or client package to a registry, internal or public.
- Several services share a "common" package and upgrades keep breaking someone unexpectedly.
- You are deciding whether a set of modules belongs in one package or several, and want to check that each package's releases would read as one coherent story.
- You are replacing copy-and-paste sharing between projects with real reuse.

## When to not use

- Inside one deployable application maintained by one team, where all modules change and ship together. Versioning internal folders separately adds ceremony with no consumer to benefit.
- In a monorepo that deliberately builds and deploys everything from one commit ("live at head"), where consumers are updated atomically in the same change. The monorepo still needs discipline, but the discipline is atomic refactoring, not per-package releases.
- For throwaway prototypes and spikes, where there is no reuse to protect.
- When the "reuse" is a ten-line helper. Copying a tiny, stable function is sometimes cheaper than adding a dependency (see the trade-offs below).

## Applying the principle

1. **Decide who the consumers are.** REP matters in proportion to how independent they are. Another team in another repository needs versioned releases; a sibling folder in the same deployable does not.
2. **Choose a version scheme and stick to it.** Semantic Versioning is the common choice. Document what counts as a breaking change, including behavior, not only types.
3. **Automate publishing, not judgment.** Tools such as Changesets, semantic-release, or Lerna can bump versions, write changelogs, and publish. A human still decides whether a change is breaking.
4. **Keep each component's releases coherent.** If a changelog regularly lists unrelated changes, split the component along the lines the [Common Closure Principle](../common-closure-principle/) suggests.
5. **Publish a support policy.** Say how long old major versions get fixes, and deprecate before removing.
6. **Make the public API explicit.** Export only what you intend to support from the package entry point. Anything else is an implementation detail that can change in a patch.

## Misapplication and limits

The most common misreading is "every module should be its own versioned package". That produces dozens of tiny packages, each with its own release overhead, and a dependency graph so fine-grained that upgrades turn into [Dependency Hell](../dependency-hell/): diamond dependencies, version conflicts, and coordinated releases across many packages for a single feature.

The opposite failure is a single "common" or "utils" package that collects everything shared. It satisfies REP in the narrow sense (it is versioned) and fails it in spirit (its releases are not about one thing). It also violates the Common Reuse Principle, because every consumer depends on all of it.

REP also says nothing about whether reuse is a good idea in the first place. A dependency is a long-term relationship. For small, stable pieces of logic, duplication can be cheaper than coupling, which is the tension the [Don't Repeat Yourself](../dont-repeat-yourself/) principle has to live with. REP tells you how to reuse responsibly once you have decided to; it does not tell you to reuse.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Consumers control when they take changes | Release overhead: versions, changelogs, publishing, support windows |
| Changes are identifiable and reversible by version | Consumers can lag behind for a long time, and old versions accumulate |
| Release notes make the impact of an upgrade visible | Maintainers must support several versions at once |
| Encourages coherent component boundaries | Pushes toward larger components, which can conflict with the Common Reuse Principle |
| Enables reuse across organizational boundaries | Too many fine-grained packages lead to dependency hell |

The central tension is between the author's freedom to change and the consumer's freedom to stay put. Releases give consumers stability, and every release the author makes is a cost the author pays to provide it. The right granularity is where a component's releases are frequent enough to deliver value and coherent enough that each one is worth a consumer's attention.

## Related patterns

- [Common Closure Principle](../common-closure-principle/): groups code that changes together, which keeps each release focused.
- [Common Reuse Principle](../common-reuse-principle/): the counterweight, keeping components small enough that consumers are not forced to take releases they do not need.
- [Semantic Versioning](../semantic-versioning/): the most common way to make releases communicate compatibility.
- [Dependency Hell](../dependency-hell/): what happens when versioned components multiply without care.
- [Copy-and-Paste Programming](../copy-and-paste-programming/): the form of "reuse" REP replaces.
- [Acyclic Dependencies Principle](../acyclic-dependencies-principle/): releases only work if the component graph has no cycles to release in lockstep.
- [Module](../module/): the code-level unit that components are built from.

## References and further reading

- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, chapter 13, "Component Cohesion". <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, "Granularity", *C++ Report*, November-December 1996.
- Tom Preston-Werner, "Semantic Versioning 2.0.0". <https://semver.org/>
- Titus Winters, Tom Manshreck, and Hyrum Wright (editors), *Software Engineering at Google*, O'Reilly, 2020, chapter 21, "Dependency Management". Discusses versioned releases versus "live at head".
- npm documentation, "workspaces". <https://docs.npmjs.com/cli/v10/using-npm/workspaces>
- Wikipedia, "Package principles". <https://en.wikipedia.org/wiki/Package_principles>
- Wikipedia, "Software versioning". <https://en.wikipedia.org/wiki/Software_versioning>
