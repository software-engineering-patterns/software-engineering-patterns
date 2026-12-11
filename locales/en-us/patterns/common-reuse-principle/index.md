---
title: Common Reuse Principle
slug: common-reuse-principle
category: principles
kind: principle
summary: Do not force the users of a component to depend on things they do not need; classes that are reused together belong together, and the rest belong elsewhere.
aliases:
  - CRP
tags:
  - package-design
  - component-design
  - reuse
  - dependencies
related:
  - interface-segregation-principle
  - common-closure-principle
  - reuse-release-equivalence-principle
  - dependency-hell
  - acyclic-dependencies-principle
  - god-object
  - low-coupling
---

# Common Reuse Principle

## Summary

The Common Reuse Principle (CRP) says that a component should contain only things its users tend to use together. If you depend on a component for one function, you depend on all of it: you receive its releases, rebuild when it changes, pull in its transitive dependencies, and inherit its bugs and vulnerabilities. CRP asks you to keep apart the classes that are not reused together, so that no consumer pays for code it never calls.

## Statement

Robert C. Martin's formulation in *Clean Architecture* is: "Don't force users of a component to depend on things they don't need."

His earlier formulation, in *Agile Software Development: Principles, Patterns, and Practices*, states the positive side: the classes in a package are reused together, and if you reuse one of the classes in a package, you reuse them all.

CRP is therefore a statement about which classes should *not* share a component as much as which should. Classes that are tightly bound to each other (a collection and its iterators, an aggregate and its value types) belong together. Classes that merely share a theme, such as "utilities", do not.

## Origin

Martin introduced CRP in his 1996 *C++ Report* column "Granularity", together with the [Reuse-Release Equivalence Principle](../reuse-release-equivalence-principle/) and the [Common Closure Principle](../common-closure-principle/). The three are the principles of component [cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)), collected in his 2002 book and restated for components in *Clean Architecture* (2017).

Martin describes CRP as the generic version of the [Interface Segregation Principle](../interface-segregation-principle/) (ISP). ISP says a client should not depend on methods it does not use; CRP says a client should not depend on classes (or whole modules) it does not use. Both rest on the same observation: a dependency on anything is a dependency on all of it, because a change to any part can force you to recompile, retest, or redeploy.

## Explanation

When your service depends on a component, three things flow from that component to you:

- **Releases.** Each new version is a decision for you: upgrade, test, deploy, or fall behind. If the component bundles ten unrelated things, you get releases for changes to nine things you do not use.
- **Transitive dependencies.** Whatever the component imports, you import. A tiny helper that sits next to a PDF renderer drags the renderer, its fonts, and its native bindings into your build. This is how [Dependency Hell](../dependency-hell/) usually starts.
- **Risk.** A vulnerability in any part of the component is a finding against your service. Security scanners do not know that you only call `formatMoney`.

In browser code there is a fourth: bundle size. Tree shaking helps when a library is written for it, but side-effecting modules, barrel files that re-export everything, and CommonJS packages often defeat it.

CRP's prescription is to split components along consumer lines. Ask: which classes does each consumer use? If consumers fall into clusters that use disjoint parts, each cluster suggests a component.

The usual offender is the "common", "shared", or "utils" package. It starts small and grows by accretion, because adding a helper there is the easiest way to share it. After two years it contains date formatting, an HTTP client wrapper, a feature-flag reader, PDF generation, and an S3 uploader, and every service in the company depends on it. It is the component-level cousin of the [God Object](../god-object/).

CRP pulls toward small components. That puts it in tension with both REP (which favors fewer, larger release units to reduce overhead) and CCP (which favors grouping things that change together, regardless of who uses them). Martin's advice is that the balance shifts over a project's life: early on, developability matters most and CCP leads; as other teams start reusing the code, CRP gains weight.

## Example

A shop's platform team owns `@shop/common`. Six services depend on it. Before splitting it, the team wants data on who uses what, so they write a small analyzer using the TypeScript compiler API that records which named imports each consumer takes from the package.

```typescript
// tools/import-usage.ts
import { readFile } from "node:fs/promises";
import ts from "typescript";

export async function namedImportsFrom(files: readonly string[], packageName: string): Promise<Set<string>> {
  const used = new Set<string>();
  for (const file of files) {
    const source = ts.createSourceFile(file, await readFile(file, "utf8"), ts.ScriptTarget.ES2022, true);
    for (const statement of source.statements) {
      if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
      const specifier = statement.moduleSpecifier.text;
      if (specifier !== packageName && !specifier.startsWith(`${packageName}/`)) continue;
      const bindings = statement.importClause?.namedBindings;
      if (bindings && ts.isNamedImports(bindings)) {
        for (const element of bindings.elements) used.add((element.propertyName ?? element.name).text);
      } else if (bindings && ts.isNamespaceImport(bindings)) {
        used.add("*"); // namespace import: cannot tell, assume everything
      }
    }
  }
  return used;
}

export interface UsageReport { consumer: string; used: string[]; unusedShare: number }

export function report(exported: readonly string[], usage: ReadonlyMap<string, Set<string>>): UsageReport[] {
  return [...usage].map(([consumer, used]) => {
    const names = used.has("*") ? [...exported] : exported.filter((e) => used.has(e));
    return { consumer, used: names, unusedShare: 1 - names.length / exported.length };
  });
}
```

Running it over the six services produces a clear picture:

```typescript
const exported = ["Money", "formatMoney", "parseMoney", "renderInvoicePdf", "uploadToBucket", "isFeatureEnabled", "retry"];

const usage = new Map<string, Set<string>>([
  ["checkout", new Set(["Money", "formatMoney", "retry", "isFeatureEnabled"])],
  ["catalog", new Set(["Money", "formatMoney"])],
  ["invoicing", new Set(["Money", "formatMoney", "renderInvoicePdf", "uploadToBucket"])],
  ["search", new Set(["isFeatureEnabled", "retry"])],
]);

for (const r of report(exported, usage)) {
  console.log(`${r.consumer}: uses ${r.used.length} of ${exported.length} (${Math.round(r.unusedShare * 100)}% unused)`);
}
// checkout: uses 4 of 7 (43% unused)
// catalog: uses 2 of 7 (71% unused)
// invoicing: uses 4 of 7 (43% unused)
// search: uses 2 of 7 (71% unused)
```

The catalog service uses only money types, yet it ships the PDF renderer and its native font dependencies in its container image, and it was redeployed three times last quarter for invoice layout fixes. The clusters are obvious: money (used by almost everyone), resilience and flags (used by backend services), and documents (used only by invoicing). The team splits accordingly.

```typescript
// @shop/money: tiny, stable, used everywhere
export interface Money { readonly amountMinor: number; readonly currency: string }

export function formatMoney(money: Money, locale = "en-US"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: money.currency }).format(money.amountMinor / 100);
}

// @shop/documents: heavy dependencies, used by invoicing only
import type { Money } from "@shop/money";
import { formatMoney } from "@shop/money";

export interface InvoiceLine { description: string; quantity: number; unitPrice: Money }

export async function renderInvoicePdf(invoiceNumber: string, lines: readonly InvoiceLine[]): Promise<Uint8Array> {
  const rows = lines.map((l) => `${l.quantity} x ${l.description} @ ${formatMoney(l.unitPrice)}`);
  return renderPdf({ title: `Invoice ${invoiceNumber}`, rows }); // wraps the PDF engine
}

declare function renderPdf(doc: { title: string; rows: string[] }): Promise<Uint8Array>;

// catalog service: now depends on @shop/money only
import { formatMoney } from "@shop/money";

export function priceLabel(amountMinor: number): string {
  return formatMoney({ amountMinor, currency: "USD" });
}
```

The catalog service now has one small dependency that changes rarely. Invoice layout fixes release `@shop/documents` and touch nobody else. The `Money` type and its formatting stayed together because every consumer that uses one uses the other.

## When to use

- A shared package is consumed by several teams or services that each use a different slice of it.
- Consumers complain about upgrades, rebuilds, or redeploys triggered by changes they do not care about.
- A lightweight consumer pulls in heavy transitive dependencies (native modules, large SDKs) through a shared package.
- Security scanning flags vulnerabilities in parts of a dependency that the service never calls.
- You publish a library to external users who value small, focused dependencies and small bundles.

## When to not use

- Inside one deployable built and shipped as a unit, where a dependency on a module you do not use costs nothing at release time.
- When splitting would separate classes that always change together; the [Common Closure Principle](../common-closure-principle/) should usually win while the code is young and mostly being changed.
- When the release overhead of many small packages outweighs the cost of unneeded code (for example, a team that cannot yet automate publishing).
- When tree shaking and subpath exports already give consumers the isolation they need without separate release units. Sometimes the cheaper fix is `"exports"` entries in one package rather than five packages.

## Applying the principle

1. **Collect usage data.** Scan consumers for imports, as in the example, or use your build tool's module graph. Note which parts each consumer uses.
2. **Find clusters.** Group exports that are almost always used together. Exports that one consumer uses and others never touch are candidates to move out.
3. **Look at transitive weight.** Even an equal-sized cluster deserves its own component if it brings heavy dependencies with it.
4. **Split, and keep the old package as a facade for a while.** Re-export from the new packages in the old one and deprecate it, so consumers can migrate on their own schedule. This respects the [Reuse-Release Equivalence Principle](../reuse-release-equivalence-principle/).
5. **Check the graph.** New components must not form cycles (see the [Acyclic Dependencies Principle](../acyclic-dependencies-principle/)). Shared types usually go into the most stable, smallest package, and heavier packages depend on it.
6. **Stop adding to "common".** Put new shared code into a component named for what it does. A name like `money` or `documents` resists accretion far better than `utils`.

## Misapplication and limits

Taken to the extreme, CRP produces one package per function. The left-pad incident of 2016, in which removing an eleven-line npm package broke builds across the JavaScript ecosystem, shows the cost of a dependency graph made of very small parts: every package is a release, a maintainer, and a supply-chain risk. Small is good; microscopic is not.

CRP also cannot see the future. A consumer that uses only money types today may need documents next quarter. That is fine: depending on two components is easy. The mistake is to keep everything together "in case".

Finally, "used together" is not the same as "related". Two helpers can both concern dates and still have entirely different consumers. CRP cares about usage, not topic, which is why topic-named grab bags such as "date-utils" can still violate it.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Consumers receive only releases that affect them | More components, each with release and maintenance overhead |
| Smaller transitive dependency trees, images, and bundles | A single feature may need changes in several small components |
| Smaller attack surface and fewer irrelevant vulnerability findings | Requires usage data and periodic re-examination |
| Clearer component names and purposes | Overdone, it leads to a fragile graph of tiny packages |

The central tension is again between the people who reuse a component and the people who change it. CRP protects consumers from code they do not use; the Common Closure Principle protects maintainers from spreading one change across many places. A good component boundary is one that both groups can live with, and where it sits moves as the number of consumers grows.

## Related patterns

- [Interface Segregation Principle](../interface-segregation-principle/): the same idea for methods on an interface; CRP applies it to whole components.
- [Common Closure Principle](../common-closure-principle/): the opposing force, pulling code that changes together into one component.
- [Reuse-Release Equivalence Principle](../reuse-release-equivalence-principle/): the third cohesion principle, which makes each component a versioned release unit.
- [Dependency Hell](../dependency-hell/): a common result of ignoring CRP (bloated transitive trees) and of overdoing it (too many tiny packages).
- [Acyclic Dependencies Principle](../acyclic-dependencies-principle/): splitting components must not create cycles.
- [God Object](../god-object/): the class-level analog of an ever-growing "common" package.
- [Low Coupling](../low-coupling/): the broader goal CRP serves at the component level.

## References and further reading

- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, chapter 13, "Component Cohesion". <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, "Granularity", *C++ Report*, November-December 1996.
- Titus Winters, Tom Manshreck, and Hyrum Wright (editors), *Software Engineering at Google*, O'Reilly, 2020, chapter 21, "Dependency Management".
- TypeScript documentation, "Using the Compiler API". <https://github.com/microsoft/TypeScript/wiki/Using-the-Compiler-API>
- Node.js documentation, "Modules: Packages", on the `exports` field. <https://nodejs.org/api/packages.html>
- Wikipedia, "Package principles". <https://en.wikipedia.org/wiki/Package_principles>
- Wikipedia, "npm left-pad incident". <https://en.wikipedia.org/wiki/Npm_left-pad_incident>
