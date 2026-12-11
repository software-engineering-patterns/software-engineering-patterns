---
title: Semantic Versioning
slug: semantic-versioning
category: devops
kind: pattern
summary: Encode the compatibility promise of each release in a MAJOR.MINOR.PATCH version number so consumers can upgrade safely and automatically.
aliases:
  - SemVer
tags:
  - versioning
  - releases
  - dependencies
  - api-design
related:
  - api-versioning
  - api-deprecation
  - dependency-hell
  - expand-and-contract
  - tolerant-reader
  - consumer-driven-contracts
  - reuse-release-equivalence-principle
  - monorepo
---

# Semantic Versioning

## Summary

Semantic Versioning gives every release of a library or API a three-part number, MAJOR.MINOR.PATCH, and attaches a fixed meaning to each part: a major bump breaks compatibility, a minor bump adds backward-compatible features, and a patch bump fixes bugs without changing the interface. Because the number states a promise, consumers can declare ranges such as "any 2.x at or above 2.4.0" and let tooling pick up fixes and features without fear of a surprise breaking change.

## Also known as

SemVer. The scheme is defined by the Semantic Versioning 2.0.0 specification at semver.org.

## Intent

Make the compatibility impact of a release machine-readable, so that producers communicate breaking changes explicitly and consumers can automate safe upgrades while refusing unsafe ones.

## Problem

Suppose your team publishes `@acme/inventory-client`, a TypeScript package that every order, fulfillment, and reporting service uses to reserve stock. Releases are numbered by date, or by whatever felt right that day: 4.7, then 4.8, then 5.0 because marketing asked for it, then 5.0.1 that quietly renamed `reserve()` to `reserveStock()`.

Consumers cannot tell from the number which upgrades are safe. Some teams pin the exact version and never upgrade, so they miss a critical fix for a rounding bug that oversells stock. Others float to "latest" and break at 2 a.m. when a renamed function ships in what looked like a minor release. A third service depends on the client indirectly through a shared reporting library, which pinned a different exact version, and now the package manager either installs two copies or refuses to resolve at all. This tangle is [dependency hell](https://en.wikipedia.org/wiki/Dependency_hell), and it gets worse with every package you add.

The underlying problem is that a version number is the only signal most tooling sees, and here it carries no information about compatibility.

## Context and forces

- **Consumers want fixes without effort.** Security patches and bug fixes should arrive with a routine update, not a migration project.
- **Consumers fear breakage more than they want features.** If any upgrade might break them, they stop upgrading entirely.
- **Producers need to evolve.** A library frozen forever to avoid breaking anyone accumulates mistakes it can never fix.
- **Transitive dependencies multiply constraints.** A package manager must find one version that satisfies every range in the graph; exact pins make that nearly impossible.
- **Humans misjudge compatibility.** What counts as "breaking" is subtle: removing an optional field from a response, tightening a type, or changing a default can all break someone.
- **Tooling only reads numbers.** Range resolution, automated update bots, and lockfiles all work on version strings, so the meaning has to live in the string.

## Solution

Adopt the [software versioning](https://en.wikipedia.org/wiki/Software_versioning) convention defined by the Semantic Versioning specification:

1. **Declare a public API.** Write down what is covered: exported functions and types, HTTP endpoints, configuration keys, CLI flags, file formats. The version number speaks only about this surface.
2. **Number releases MAJOR.MINOR.PATCH.** Increment PATCH for backward-compatible bug fixes, MINOR for backward-compatible new functionality (including deprecations), and MAJOR for any incompatible change. Bumping a part resets the parts to its right to zero.
3. **Never modify a released version.** Once 2.4.1 is published, its contents are fixed. Fix mistakes with a new release.
4. **Treat 0.y.z as initial development.** Anything may change at any time, and the public API should not be considered stable. Version 1.0.0 is the moment you start making the promise.
5. **Use pre-release and build suffixes.** A pre-release such as `3.0.0-rc.1` sorts before `3.0.0` and signals instability. Build metadata such as `+sha.5114f85` is informational and ignored when comparing precedence.

The participants are:

- **Producer**: the team that owns the package or API and decides the bump for each release.
- **Public API contract**: the documented surface the version describes.
- **Version number**: the encoded promise.
- **Consumer**: code that depends on the package and declares an acceptable range.
- **Resolver**: the package manager or update bot that picks concrete versions satisfying every declared range.

## Structure

```mermaid
flowchart LR
    C[Change merged] --> K{Effect on public API?}
    K -- incompatible --> MA[Bump MAJOR<br/>reset MINOR and PATCH]
    K -- new, compatible --> MI[Bump MINOR<br/>reset PATCH]
    K -- fix only --> PA[Bump PATCH]
    K -- none --> NO[No release needed]
    MA --> PUB[Publish immutable version]
    MI --> PUB
    PA --> PUB
    PUB --> RES[Resolver matches consumer ranges]
    RES --> U1[Consumer on ^2.4.0 gets 2.x updates]
    RES --> U2[Consumer must opt in to 3.0.0]
```

Every change is classified by its effect on the declared public API. The classification determines the bump, the bump produces a new immutable version, and resolvers use the consumer's declared range to decide whether that version is picked up automatically. Minor and patch releases flow to consumers on their own; a major release waits until each consumer chooses to migrate.

## Example

The following module implements the parts of Semantic Versioning that a release pipeline needs: parsing with the official grammar, comparing precedence (including pre-release rules), checking a caret range as npm interprets it, and deriving the next version from commits written in the Conventional Commits style.

```typescript
export interface SemVer {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
  readonly prerelease: readonly (string | number)[];
  readonly build: readonly string[];
}

// Grammar from semver.org, without named groups.
const SEMVER_PATTERN =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

export function parse(text: string): SemVer {
  const match = SEMVER_PATTERN.exec(text.trim());
  if (!match) throw new Error(`Not a semantic version: "${text}"`);
  const [, major, minor, patch, pre, build] = match;
  return {
    major: Number(major),
    minor: Number(minor),
    patch: Number(patch),
    prerelease: pre ? pre.split(".").map((id) => (/^\d+$/.test(id) ? Number(id) : id)) : [],
    build: build ? build.split(".") : [],
  };
}

export function format(v: SemVer): string {
  const pre = v.prerelease.length > 0 ? `-${v.prerelease.join(".")}` : "";
  const build = v.build.length > 0 ? `+${v.build.join(".")}` : "";
  return `${v.major}.${v.minor}.${v.patch}${pre}${build}`;
}

function compareIdentifiers(a: string | number, b: string | number): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "number") return -1; // numeric identifiers sort before alphanumeric ones
  if (typeof b === "number") return 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

// Negative if a < b, zero if equal precedence, positive if a > b. Build metadata is ignored.
export function compare(a: SemVer, b: SemVer): number {
  const core = a.major - b.major || a.minor - b.minor || a.patch - b.patch;
  if (core !== 0) return Math.sign(core);

  const aPre = a.prerelease.length > 0;
  const bPre = b.prerelease.length > 0;
  if (!aPre || !bPre) return Number(bPre) - Number(aPre); // a release outranks its pre-releases

  const length = Math.max(a.prerelease.length, b.prerelease.length);
  for (let i = 0; i < length; i++) {
    const x = a.prerelease[i];
    const y = b.prerelease[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const result = compareIdentifiers(x, y);
    if (result !== 0) return Math.sign(result);
  }
  return 0;
}

// npm-style caret range: ^1.2.3 means >=1.2.3 <2.0.0, ^0.2.3 means >=0.2.3 <0.3.0.
export function satisfiesCaret(version: SemVer, base: SemVer): boolean {
  if (compare(version, base) < 0) return false;
  const sameCore =
    version.major === base.major && version.minor === base.minor && version.patch === base.patch;
  if (version.prerelease.length > 0 && !(base.prerelease.length > 0 && sameCore)) return false;
  if (base.major > 0) return version.major === base.major;
  if (base.minor > 0) return version.major === 0 && version.minor === base.minor;
  return version.major === 0 && version.minor === 0 && version.patch === base.patch;
}

export type ChangeKind = "breaking" | "feature" | "fix" | "internal";

export function classifyCommit(message: string): ChangeKind {
  const [header = "", ...body] = message.split("\n");
  const breakingFooter = body.some((line) => /^BREAKING[ -]CHANGE:/.test(line));
  if (/^\w+(\([^)]*\))?!:/.test(header) || breakingFooter) return "breaking";
  if (/^feat(\([^)]*\))?:/.test(header)) return "feature";
  if (/^fix(\([^)]*\))?:/.test(header)) return "fix";
  return "internal";
}

export function bump(current: SemVer, changes: readonly ChangeKind[]): SemVer {
  const fresh = { prerelease: [], build: [] };
  const { major, minor, patch } = current;
  if (changes.includes("breaking")) {
    // Before 1.0.0 nothing is promised; by convention breaking changes bump MINOR.
    return major === 0
      ? { ...fresh, major: 0, minor: minor + 1, patch: 0 }
      : { ...fresh, major: major + 1, minor: 0, patch: 0 };
  }
  if (changes.includes("feature")) return { ...fresh, major, minor: minor + 1, patch: 0 };
  if (changes.includes("fix")) return { ...fresh, major, minor, patch: patch + 1 };
  return current;
}
```

Here is how the release job for the inventory client uses it, and how a consumer's range reacts:

```typescript
const current = parse("2.4.1");
const commits = [
  "fix(stock): round reserved quantities down instead of up",
  "feat(stock): add reserveBatch() for multi-line orders",
  "docs: explain warehouse codes",
];

const next = bump(current, commits.map(classifyCommit));
console.log(format(next)); // "2.5.0"

// The order service declared "@acme/inventory-client": "^2.4.0".
const declared = parse("2.4.0");
console.log(satisfiesCaret(next, declared));               // true: picked up automatically
console.log(satisfiesCaret(parse("3.0.0"), declared));     // false: needs a deliberate upgrade
console.log(satisfiesCaret(parse("2.6.0-rc.1"), declared)); // false: pre-releases are opt-in
console.log(compare(parse("3.0.0-rc.2"), parse("3.0.0-rc.10")) < 0); // true: numeric comparison
```

Note that `rc.2` sorts before `rc.10` because numeric identifiers compare as numbers. Plain string sorting gets this wrong, which is one reason to use a real implementation rather than string comparison in release scripts.

## When to use

- You publish a library, SDK, plugin API, or CLI that other teams or the public depend on through a package manager.
- Consumers declare version ranges and rely on a resolver to pick concrete versions.
- You want automated update tools to merge patch and minor upgrades with confidence.
- You need a clear, enforceable rule for when a migration guide and a deprecation window are required.
- Several packages in a dependency graph must agree on a compatible version of a shared dependency.

## When to not use

- For an end-user application or a website with no programmatic consumers. Nobody resolves a range against your marketing site; a build number or [calendar versioning](https://calver.org/) communicates more.
- For packages that move in lockstep inside a [Monorepo](../monorepo/) and are never consumed from outside; there, the commit hash is the version.
- For a web API where you control the deployment and clients cannot pick a version. Use [API Versioning](../api-versioning/) with explicit, long-lived versions such as `/v2` instead of a three-part number that changes weekly.
- When you are unwilling to keep the promise. A SemVer number that lies is worse than a date, because tooling trusts it.
- For data formats or protocols with independent readers and writers, where forward and backward compatibility rules (a [Tolerant Reader](../tolerant-reader/), schema evolution rules) matter more than a single number.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Compatibility is readable by humans and tools | Deciding what is "breaking" requires judgment and discipline |
| Consumers get fixes automatically through ranges | Every bug fix that changes behavior is breaking for someone (Hyrum's Law) |
| Resolvers can deduplicate shared dependencies | Major bumps can split an ecosystem into incompatible islands |
| Gives a clear trigger for migration guides and deprecations | Encourages large, rare major releases that are painful to adopt |
| Widely understood; supported by every major package manager | Says nothing about quality, performance, or security of a release |

The central tension is between honesty and convenience. Hyrum's Law observes that with enough users, every observable behavior of your system will be depended on by somebody, so a strict reading would make nearly every change major. Producers who bump major too often train consumers to ignore major bumps or pin forever; producers who bump too rarely break people in minor releases and destroy trust. The practical resolution is to define the public API narrowly and explicitly, test it with automated API diffing and [Consumer-Driven Contracts](../consumer-driven-contracts/), and evolve it with [Expand and Contract](../expand-and-contract/) so that most changes are additive and minor, with removals batched into well-announced majors.

## Implementation notes

- **Automate the bump.** Derive the next version from commit messages (Conventional Commits) or from per-change notes (as the Changesets tool does) rather than from a human typing a number at release time.
- **Diff the public API in CI.** Tools that extract the exported type surface of a TypeScript package can fail a build when a removal or signature change is not accompanied by a major bump.
- **Deprecate in a minor, remove in a major.** Mark the old function as deprecated, ship its replacement, and remove it only at the next major. See [API Deprecation](../api-deprecation/).
- **Ship pre-releases for majors.** Publish `3.0.0-rc.1` under a separate distribution tag so early adopters can test without everyone else receiving it.
- **Keep a changelog.** Group entries under Added, Changed, Deprecated, Removed, Fixed, and Security so consumers can see what a bump contains.
- **Watch type-level changes.** In TypeScript, narrowing a parameter type, widening a return type, or making an optional property required is breaking even when runtime behavior is unchanged.
- **Leave 0.x quickly.** Staying in 0.y.z for years while production systems depend on you gives consumers no protection. Release 1.0.0 once real users rely on the API.
- **Never republish.** If 2.4.1 was broken, publish 2.4.2. Most registries forbid overwriting a version, and you should treat that as a feature.

## Known uses

- npm, Yarn, and pnpm interpret caret (`^`) and tilde (`~`) ranges according to Semantic Versioning, using the `node-semver` library.
- Cargo, the Rust package manager, treats a bare version requirement as a caret requirement following SemVer rules.
- Go modules require semantic version tags, and a module at major version 2 or higher must include the major version in its import path ("semantic import versioning").
- Composer for PHP and Bundler for Ruby resolve dependency constraints using SemVer-style ranges.
- Helm charts carry a SemVer version for the chart itself.

## Related patterns

- [API Versioning](../api-versioning/): versions a network API's contract; SemVer versions a distributed artifact.
- [API Deprecation](../api-deprecation/): the process that announces removals before the major release that performs them.
- [Dependency Hell](../dependency-hell/): the anti-pattern SemVer ranges help a resolver escape.
- [Expand and Contract](../expand-and-contract/): keeps most changes additive so they ship as minor releases.
- [Tolerant Reader](../tolerant-reader/): makes consumers resilient to additive changes, so minor releases really are safe.
- [Consumer-Driven Contracts](../consumer-driven-contracts/): verifies that a release does not break known consumers, backing up the number with tests.
- [Reuse/Release Equivalence Principle](../reuse-release-equivalence-principle/): the unit of reuse is the unit of release, which is what gets a version number.
- [Monorepo](../monorepo/): an alternative where internal consumers always build against head, reducing the need for version ranges.

## References and further reading

- Tom Preston-Werner, "Semantic Versioning 2.0.0". The specification, including the official regular expression. <https://semver.org/spec/v2.0.0.html>
- npm Docs, "About semantic versioning". <https://docs.npmjs.com/about-semantic-versioning>
- npm, `node-semver`, the reference implementation of ranges used by npm. <https://github.com/npm/node-semver>
- Conventional Commits 1.0.0, a commit message convention that maps to SemVer bumps. <https://www.conventionalcommits.org/en/v1.0.0/>
- Olivier Lacan, "Keep a Changelog" 1.1.0. <https://keepachangelog.com/en/1.1.0/>
- Russ Cox, "Semantic Import Versioning", research!rsc, 2018. <https://research.swtch.com/vgo-import>
- Hyrum Wright, "Hyrum's Law". <https://www.hyrumslaw.com/>
- Titus Winters, Tom Manshreck, and Hyrum Wright (editors), *Software Engineering at Google*, O'Reilly, 2020, chapter 21, "Dependency Management". <https://abseil.io/resources/swe-book>
- Calendar Versioning, an alternative scheme for applications and time-based releases. <https://calver.org/>
- Wikipedia, "Software versioning". <https://en.wikipedia.org/wiki/Software_versioning>
