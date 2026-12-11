---
title: Speculative Generality
slug: speculative-generality
category: code-smells
kind: code-smell
summary: Hooks, abstractions, parameters, and extension points added for needs that might arise someday, which make today's code harder to read and change.
aliases: []
tags:
  - refactoring
  - simplicity
  - yagni
  - dispensables
related:
  - you-arent-gonna-need-it
  - lazy-element
  - dead-code
  - collapse-hierarchy
  - inline-function
  - change-function-declaration
  - inner-platform-effect
  - rule-of-three
---

# Speculative Generality

## Summary

Speculative Generality is flexibility built for a future that has not arrived: an abstract class with one implementation, a plugin registry with one plugin, an options object whose options nobody passes, a type parameter that is always the same type. Martin Fowler and Kent Beck named the smell in *Refactoring* (1999), recognizing it by the phrase "Oh, I think we'll need the ability to do this kind of thing someday." The generality has a real cost today and only a hypothetical benefit, so the usual cure is to remove it and add flexibility later, when a concrete need tells you what shape it should take.

## Symptoms

- An interface or abstract class with exactly one implementation, and no test double or second implementation in sight.
- Factories, registries, and strategy lookups that always resolve to the same object.
- Parameters, options, or configuration keys that every caller passes with the same value, or never passes at all.
- Type parameters (`Exporter<TRecord, TOutput>`) that are instantiated with exactly one set of types.
- "Hook" methods (`beforeSave`, `afterExport`) whose default implementation does nothing and which no subclass overrides.
- Functions or branches that only the unit tests call. Fowler singles this out: when the only users of a piece of code are its test cases, delete the tests and the code together.
- Names like `GenericHandler`, `BaseManager`, `AbstractProcessorFactory` for things that handle, manage, or process one concrete thing.

## Why it hurts

**It makes the simple case hard to see.** Readers must work through layers of abstraction to discover that, in practice, there is one path. The real behavior hides behind the machinery meant to support behavior that does not exist.

**You pay for it on every change.** Each unused option is a branch to keep correct. Each extension point is an interface to keep stable. When requirements change in a direction nobody predicted, which is most of the time, the speculative structure has to be worked around or torn down before the real change can be made.

**It guesses the future, and usually guesses wrong.** The axis of change you prepared for (new export formats, say) is rarely the one that arrives (a regulator wants a different date format and proper escaping). The [You Aren't Gonna Need It](../you-arent-gonna-need-it/) principle from Extreme Programming is a response to exactly this: Fowler's essay on [YAGNI](https://en.wikipedia.org/wiki/You_aren%27t_gonna_need_it) lists the cost of building the feature, the cost of delay to features that matter now, and the cost of carrying the code, and points out that even a correct guess is often cheaper to build later.

**It misleads about the domain.** An exporter registry tells newcomers that the system supports many formats. Someone will eventually believe it and build on a path nobody has exercised.

**It can grow into a platform.** Taken far enough, speculative configurability turns into the [Inner-Platform Effect](../inner-platform-effect/): a home-grown, worse copy of the language or framework you already have.

## Causes

- **Good intentions and design training.** Developers taught to "program to interfaces" or "design for extension" apply those rules before a second case exists.
- **Fear of change.** If changing code is expensive (no tests, slow deployments, a review process that punishes churn), people try to build every future change in up front. Good tests and fast delivery reduce the temptation.
- **Fuzzy requirements.** "We might support other formats" in a planning meeting becomes an abstraction, even if nobody ever schedules the second format.
- **Framework envy.** Application code imitates the extensibility of the libraries it uses, even though an application has one known set of callers.
- **Abandoned plans.** The second implementation was really planned, then canceled; the scaffolding stayed.

## Example

A payments platform exports daily settlements as a CSV file for the finance team. The original author expected more formats and more record types, so they built a small framework.

```typescript
interface Settlement {
  id: string;
  merchantId: string;
  amountCents: number;
  currency: string;
  settledAt: Date;
}

interface ExportOptions {
  delimiter?: string;
  encoding?: "utf-8" | "utf-16le"; // never read
  compression?: "none" | "gzip";   // never read
  includeHeader?: boolean;
  dateFormatter?: (date: Date) => string;
}

interface Exporter<TRecord, TOutput> {
  readonly format: string;
  export(records: readonly TRecord[], options: ExportOptions): TOutput;
}

abstract class AbstractExporter<TRecord, TOutput> implements Exporter<TRecord, TOutput> {
  abstract readonly format: string;

  protected beforeExport(records: readonly TRecord[]): readonly TRecord[] {
    return records;
  }

  protected afterExport(output: TOutput): TOutput {
    return output;
  }

  export(records: readonly TRecord[], options: ExportOptions): TOutput {
    return this.afterExport(this.doExport(this.beforeExport(records), options));
  }

  protected abstract doExport(records: readonly TRecord[], options: ExportOptions): TOutput;
}

class SettlementCsvExporter extends AbstractExporter<Settlement, string> {
  readonly format = "csv";

  protected doExport(records: readonly Settlement[], options: ExportOptions): string {
    const delimiter = options.delimiter ?? ",";
    const formatDate = options.dateFormatter ?? ((date: Date) => date.toISOString());
    const header = ["id", "merchant_id", "amount", "currency", "settled_at"].join(delimiter);
    const rows = records.map((s) =>
      [s.id, s.merchantId, (s.amountCents / 100).toFixed(2), s.currency, formatDate(s.settledAt)].join(delimiter),
    );
    return ((options.includeHeader ?? true) ? [header, ...rows] : rows).join("\n");
  }
}

class ExporterRegistry {
  private readonly exporters = new Map<string, Exporter<unknown, unknown>>();

  register(exporter: Exporter<unknown, unknown>): void {
    this.exporters.set(exporter.format, exporter);
  }

  get<TRecord, TOutput>(format: string): Exporter<TRecord, TOutput> {
    const exporter = this.exporters.get(format);
    if (!exporter) throw new Error(`No exporter for format "${format}"`);
    return exporter as Exporter<TRecord, TOutput>;
  }
}

// The only call site in the codebase:
const registry = new ExporterRegistry();
registry.register(new SettlementCsvExporter());
declare const settlements: Settlement[];
const csv = registry.get<Settlement, string>("csv").export(settlements, { encoding: "utf-8", compression: "none" });
```

Two years later, there is still one format and one record type. The hooks are never overridden, `encoding` and `compression` are passed but ignored, and the registry needs an unchecked cast to work at all. Meanwhile the one feature the finance team did need, quoting fields that contain commas, is missing, because nobody could see the simple path clearly enough to notice.

Removing the speculation with [Collapse Hierarchy](../collapse-hierarchy/), [Inline Class](../inline-class/), and [Change Function Declaration](../change-function-declaration/) leaves a function that does exactly the job, plus the escaping rule from [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180):

```typescript
const CSV_HEADER = ["id", "merchant_id", "amount", "currency", "settled_at"];

const escapeCsvField = (value: string): string =>
  /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;

export function settlementsToCsv(settlements: readonly Settlement[]): string {
  const rows = settlements.map((s) => [
    s.id,
    s.merchantId,
    (s.amountCents / 100).toFixed(2),
    s.currency,
    s.settledAt.toISOString(),
  ]);
  return [CSV_HEADER, ...rows]
    .map((fields) => fields.map(escapeCsvField).join(","))
    .join("\r\n");
}
```

The caller now says what it does:

```typescript
interface SettlementStore {
  listSettledOn(day: string): Promise<Settlement[]>;
}

interface ReportBucket {
  put(key: string, body: string): Promise<void>;
}

export async function publishDailySettlementReport(
  store: SettlementStore,
  bucket: ReportBucket,
  day: string,
): Promise<void> {
  const settlements = await store.listSettledOn(day);
  await bucket.put(`settlements/${day}.csv`, settlementsToCsv(settlements));
}
```

If a JSON export is requested next quarter, you will write `settlementsToJson` beside it. If a third format arrives, the [Rule of Three](../rule-of-three/) suggests that is the moment to look for a shared abstraction, and by then you will know what actually varies.

## Refactorings that help

- [Collapse Hierarchy](../collapse-hierarchy/): merge an abstract class into its only subclass.
- [Inline Function](../inline-function/) and [Inline Class](../inline-class/): remove delegations, wrappers, and registries that always resolve to one target.
- [Change Function Declaration](../change-function-declaration/): remove unused parameters and options, and drop type parameters that never vary.
- [Remove Dead Code](../remove-dead-code/): delete hooks nobody overrides and functions only tests call, together with those tests.
- [Introduce Special Case](../introduce-special-case/) is *not* the fix here, though it is sometimes mistaken for one; it handles a real, recurring variation, which is the opposite of a speculative one.

## When to use

Tolerating some generality is a reasonable choice when:

- You are building a library, framework, or public API whose callers you cannot see or change. Extension points there serve real, unknown users, and removing them later is a breaking change.
- A second implementation is scheduled and funded, not merely imagined, for example a migration from one payment provider to another already underway.
- The abstraction is a test seam you use today, such as an interface for a clock or an external service so tests can supply a fake.
- The generality is free: a standard-library type or a language feature that costs nothing to read, as opposed to a hand-built framework.
- Changing the code later is genuinely expensive and outside your control, such as firmware shipped on devices or a database schema shared by several organizations.

## When to not use

Remove the generality rather than tolerating it when:

- It is application code with one known set of callers, all of which you can change.
- The only users of an abstraction, parameter, or branch are its own tests.
- It obstructs a change you need to make now, or hides a missing feature (as with the CSV escaping above).
- Readers repeatedly ask "what else uses this?" and the answer is nothing.
- The extensibility needs casts, `unknown`, or `any` to type-check, a sign that it models variation that does not exist.

## Related patterns

- [You Aren't Gonna Need It](../you-arent-gonna-need-it/): the principle that this smell violates; the page on it covers the economics of deferring features.
- [Lazy Element](../lazy-element/): the broader smell of elements that do too little. Speculative Generality is laziness with a specific cause, an imagined future need.
- [Dead Code](../dead-code/): speculative code that is never executed at all has crossed into dead code.
- [Rule of Three](../rule-of-three/): a practical trigger for when to generalize: wait for the third concrete case.
- [Inner-Platform Effect](../inner-platform-effect/): speculative configurability carried to its extreme.
- [Gold Plating](../gold-plating/): the project-level cousin, adding features nobody asked for rather than flexibility nobody uses.
- [Keep It Simple](../keep-it-simple/): the general principle behind removing unneeded structure.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code" (with Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Yagni", martinfowler.com, 2015. <https://martinfowler.com/bliki/Yagni.html>
- Kent Beck with Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2nd edition, Addison-Wesley, 2004.
- Sandi Metz, "The Wrong Abstraction", 2016. <https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Martin Fowler, "Collapse Hierarchy", Refactoring catalog. <https://refactoring.com/catalog/collapseHierarchy.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Argues for evolving toward patterns as needs appear rather than building them up front.
- Mika Mäntylä, Jari Vanhanen, and Casper Lassenius, "A Taxonomy and an Initial Empirical Study of Bad Smells in Code", Proceedings of the International Conference on Software Maintenance (ICSM), IEEE, 2003.
- Wikipedia, "You aren't gonna need it". <https://en.wikipedia.org/wiki/You_aren%27t_gonna_need_it>
- Wikipedia, "Rule of three (computer programming)". <https://en.wikipedia.org/wiki/Rule_of_three_(computer_programming)>
