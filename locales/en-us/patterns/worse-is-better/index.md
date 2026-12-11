---
title: Worse Is Better
slug: worse-is-better
category: principles
kind: principle
summary: A simple, incomplete design that ships and spreads early often beats a correct, complete one that arrives late, because simplicity of implementation drives adoption and improvement.
aliases:
  - New Jersey Style
  - The New Jersey Approach
tags:
  - design-philosophy
  - simplicity
  - adoption
  - evolutionary-design
related:
  - keep-it-simple
  - galls-law
  - minimum-viable-product
  - you-arent-gonna-need-it
  - second-system-effect
  - big-design-up-front
  - walking-skeleton
  - principle-of-least-astonishment
---

# Worse Is Better

## Summary

Worse Is Better is Richard P. Gabriel's name for a design philosophy that ranks implementation simplicity above everything else, including interface simplicity, consistency, and even some correctness. Gabriel argued that software built this way tends to win: it is quick to write, easy to port, good enough for most users, and so it spreads, and once it has spread, people improve it. The "right thing", carefully designed for completeness and consistency, often arrives too late or too heavy to matter. Read it as an observation about how software survives, and as a warning about the costs you hand to your users when you follow it.

## Statement

Gabriel described the worse-is-better philosophy by contrasting it with what he called the MIT approach, or "the right thing". Both value the same four qualities, simplicity, correctness, consistency, and completeness, but rank them differently. In the worse-is-better version:

> Simplicity -- the design must be simple, both in implementation and interface. It is more important for the implementation to be simple than the interface. Simplicity is the most important consideration in a design.

Correctness is still required "in all observable aspects", but "it is slightly better to be simple than correct." Consistency and completeness can both be sacrificed to keep the implementation simple. The claim that gives the essay its bite is that this philosophy, "even in its strawman form, has better survival characteristics than the-right-thing."

## Origin

Gabriel ran Lucid, Inc., a Common Lisp company, from 1984 to 1994. By his own account, the phrase began as a joke on the Lucid porch in the spring of 1989, when someone asked why people thought C and Unix were better than Lisp. He developed the joke into a section of a keynote titled "Lisp: Good News, Bad News, How to Win Big", prepared for the EuroPAL conference and delivered in 1990. The section "The Rise of Worse is Better" was excerpted by Jamie Zawinski, passed around by email, and became far more famous than the rest of the talk. AI Expert magazine republished it in 1991.

The essay's central story is the "PC loser-ing" problem. When a Unix system call is interrupted partway through, the right thing is for the operating system to back out and restore the program's state so the call can resume transparently. Unix took the simpler path: the system call finishes early and returns an error code, and a correct program checks the code and tries again. Gabriel recounts an MIT designer objecting that the implementation was simple but the interface was complex, and the Unix designer replying that this was exactly the right trade-off. Anyone who has written a retry loop around `EINTR` has met the consequence.

Gabriel never settled the question. He wrote a rebuttal, "Worse Is Better Is Worse", under the pseudonym Nickieben Bourbaki, then a rebuttal to that, "Is Worse Really Better?", published in the *Journal of Object-Oriented Programming* in 1992. In 2000 he wrote two position papers for an OOPSLA panel, one against the idea and one for it. His own summary on his website is "Decide for yourselves." The [worse is better](https://en.wikipedia.org/wiki/Worse_is_better) article on Wikipedia traces the later debate.

## Explanation

The argument rests on a few mechanisms.

**Simple implementations ship sooner.** A design that does not insist on handling every case can be built by a small team in a short time. It reaches users while the right-thing design is still being specified.

**Simple implementations spread.** Gabriel's example is early C and Unix: easy to write a compiler for, easy to port, light on resources. Half the computers in existence are worse than the median, he observed, and Unix and C ran fine on them. He called them "the ultimate computer viruses".

**Adoption buys improvement.** Once a system has users, those users improve it. The essay predicts that a worse-is-better system will first gain acceptance, then condition its users to expect less, and then be improved to a point that is almost the right thing. Meanwhile the right-thing system, with fewer users, gets less attention.

**The right thing has two failure modes.** In the "big complex system" scenario, it takes so long to build that it ships late, large, and slow. In the "diamond-like jewel" scenario, it is small and perfect but takes forever to design and implement, and so it misses its moment.

The important nuance is *where* the complexity goes. Worse is better does not abolish complexity; it moves some of it from the implementer to the user. The `EINTR` retry loop is complexity that every caller writes because the kernel did not. That transfer is cheap when the users are programmers who can absorb it, and expensive when they are not.

This principle overlaps with others in the catalog but is not the same. [Keep It Simple](../keep-it-simple/) recommends simplicity in general, without ranking implementation over interface. [Gall's Law](../galls-law/) says complex working systems evolve from simple working ones, a claim about how to grow systems rather than about which qualities to sacrifice. [Minimum Viable Product](../minimum-viable-product/) is a product-discovery technique aimed at learning; worse is better is a design philosophy aimed at survival. [You Aren't Gonna Need It](../you-arent-gonna-need-it/) tells you not to build speculative features; worse is better goes further and tolerates rough edges in the features you do build.

## Example

Imagine an inventory service that imports stock levels from warehouses. The right-thing design promises a transactional, resumable, exactly-once import with a single clean call: `importStockLevels(batch): Promise<void>`. Achieving that needs a durable job table, checkpointing, and recovery after crashes. The worse-is-better version does less and says so in its interface.

```typescript
export interface StockLevel {
  warehouseId: string;
  sku: string;
  onHand: number;
  observedAt: string; // ISO 8601 timestamp from the warehouse system
}

export type ImportResult =
  | { status: "complete"; processed: number }
  | { status: "partial"; processed: number; reason: "time-budget" | "conflict" };

interface StockStore {
  upsertIfNewer(level: StockLevel): Promise<"written" | "stale">;
}

// Simple implementation: process in order, stop when the time budget runs out, report how far it got.
// Upserts are idempotent and keyed by observedAt, so re-sending a batch is always safe.
export async function importStockLevels(
  store: StockStore,
  batch: readonly StockLevel[],
  budgetMs = 5_000,
  now: () => number = Date.now,
): Promise<ImportResult> {
  const deadline = now() + budgetMs;
  let processed = 0;
  for (const level of batch) {
    if (now() >= deadline) return { status: "partial", processed, reason: "time-budget" };
    await store.upsertIfNewer(level);
    processed++;
  }
  return { status: "complete", processed };
}
```

The implementation is a loop. There is no job table, no checkpoint, and no recovery code, because the interface pushes those concerns to the caller: if the result is partial, send the rest again. Idempotent writes make that safe, the same way an [Idempotency Key](../idempotency-key/) makes a retried payment safe.

```typescript
export async function syncWarehouse(
  store: StockStore,
  levels: readonly StockLevel[],
): Promise<number> {
  let remaining = levels;
  let total = 0;
  for (let attempt = 0; remaining.length > 0; attempt++) {
    if (attempt >= 20) throw new Error(`Stock import stalled with ${remaining.length} levels left`);
    const result = await importStockLevels(store, remaining);
    total += result.processed;
    remaining = remaining.slice(result.processed);
  }
  return total;
}
```

This is the `EINTR` trade in modern dress. The service team shipped in days rather than weeks, the warehouse integrations started flowing, and real usage could show whether the right-thing version was ever worth building. The cost is visible too: every client needs a loop like `syncWarehouse`, and a client that ignores `"partial"` silently drops data. If there are three internal clients, that cost is trivial. If there are three hundred external partners, it is not, and a library or the right-thing endpoint starts to pay for itself.

## When to use

- You are entering a space where being available early matters more than being complete, and you expect to iterate.
- Your users are developers or operators who can absorb some interface complexity in exchange for something that works now.
- The implementation must run in many environments (devices, platforms, runtimes), and a small, portable core will travel further.
- You are not sure what the right thing is yet, and a simple version will teach you.
- The rough edges are recoverable: a partial result, a retry, a manual step, not lost money or harmed people.

## When to not use

- Correctness failures are dangerous or irreversible: medical devices, financial ledgers, safety systems, security boundaries.
- The interface will be frozen for a long time (a public protocol, a file format, a widely used SDK), so the complexity you hand to callers will be paid millions of times.
- Your users are not equipped to handle the complexity you push to them, and they will experience it as bugs.
- Consistency is the product, for example a query language or a type system where every exception multiplies confusion.
- You use the phrase as cover for sloppiness. Gabriel was explicit that "the initial virus has to be basically good".

## Applying the principle

Decide which qualities you are trading and write the decision down. "We return partial results instead of guaranteeing completion" is a design choice; "the import sometimes stops" is a bug report waiting to happen.

Keep the core correct for what it does claim. Worse is better tolerates incompleteness and inconsistency; it does not tolerate a system that silently lies. In the example, the result type is honest about partial work.

Make the pushed-out complexity easy to handle. If callers must retry, make operations idempotent. If callers must check a status, use a type that forces the check. A [Result Type](../result-type/) or discriminated union turns an easily ignored error code into something the compiler reminds people about.

Plan the improvement path. The essay's optimistic arc ends with the system "improved to a point that is almost the right thing". That only happens if the simple design leaves room to grow. A [Walking Skeleton](../walking-skeleton/) is a good shape for this: end to end, thin, and ready to thicken.

Revisit as the audience grows. The trade that is cheap with ten users can be expensive with ten thousand. Watch for the moment when every client is writing the same workaround, and move that work back into the implementation.

## Misapplication and limits

The principle describes what tends to *win*, not what is *good*. Gabriel's own ambivalence is a useful guide. Many worse-is-better successes left long tails of cost: C's unchecked memory access, shell quoting rules, and early web protocols without security all spread widely and then took decades of effort to patch. Survival and quality are different things.

It is also easy to misread as "ship garbage". The essay assumes a simple design that is fundamentally sound and correct in its observable behavior. A system that is both complicated inside and complicated to use is not worse is better; it is just worse.

Do not confuse it with avoiding design. The New Jersey designers made a deliberate choice about where complexity should live. The opposite error, trying to get everything right before shipping, is [Big Design Up Front](../big-design-up-front/), and its late, bloated outcome is close to what Fred Brooks called the [Second-System Effect](../second-system-effect/).

Finally, the trade interacts with the [Principle of Least Astonishment](../principle-of-least-astonishment/). Interface quirks that follow from a simple implementation can astonish users. You can accept some astonishment, but count it as a real cost.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Ships sooner and reaches users while needs are still being discovered | Pushes complexity onto every caller or user |
| Small implementations are easy to port, review, and maintain | Interface quirks become permanent once widely adopted |
| Early adoption brings feedback and contributors | Incompleteness can be mistaken for incorrectness, eroding trust |
| Avoids the late, overbuilt failure of the right thing | Long-term costs of early shortcuts can dwarf the savings |
| Leaves room to learn what "right" actually means | Can become an excuse for carelessness |

The central tension is between time and the distribution of complexity. Worse is better buys time by keeping the implementation small and lets users pay for some of what was left out. That is a good deal when users are few, capable, and the shortcuts are reversible, and a bad one when the interface will be frozen, the audience is broad, or the failure modes are serious. Make the trade knowingly, say what you traded, and plan to move complexity back inside once the system has earned its place.

## Related patterns

- [Keep It Simple](../keep-it-simple/): the general preference for simplicity; worse is better specifically favors a simple implementation over a simple interface.
- [Gall's Law](../galls-law/): explains why starting simple works; complex working systems grow from simple working ones.
- [Minimum Viable Product](../minimum-viable-product/): a product technique for learning with the least effort, often built in a worse-is-better spirit.
- [You Aren't Gonna Need It](../you-arent-gonna-need-it/): defers speculative features; worse is better also accepts rough edges in the features you build.
- [Second-System Effect](../second-system-effect/): the overbuilt follow-up that worse is better warns against.
- [Big Design Up Front](../big-design-up-front/): the anti-pattern of trying to get the right thing fully specified before anything ships.
- [Walking Skeleton](../walking-skeleton/): a thin, working, end-to-end system that can be improved toward the right thing.
- [Principle of Least Astonishment](../principle-of-least-astonishment/): the interface cost that worse is better knowingly accepts.

## References and further reading

- Richard P. Gabriel, "Lisp: Good News, Bad News, How to Win Big", keynote prepared for EuroPAL, delivered 1990; republished in *AI Expert*, 1991. The excerpt "The Rise of Worse is Better": <https://www.dreamsongs.com/RiseOfWorseIsBetter.html>
- Richard P. Gabriel, "Worse Is Better", dreamsongs.com. The author's history of the essay and its rebuttals. <https://www.dreamsongs.com/WorseIsBetter.html>
- Nickieben Bourbaki (Richard P. Gabriel), "Worse Is Better Is Worse", 1991–1992. <https://www.dreamsongs.com/Files/worse-is-worse.pdf>
- Richard P. Gabriel, "Is Worse Really Better?", *Journal of Object-Oriented Programming*, 1992. <https://www.dreamsongs.com/Files/IsWorseReallyBetter.pdf>
- Richard P. Gabriel, *Patterns of Software: Tales from the Software Community*, Oxford University Press, 1996. <https://www.dreamsongs.com/Files/PatternsOfSoftware.pdf>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, anniversary edition, Addison-Wesley, 1995. For the second-system effect, the opposite failure.
- Eric S. Raymond, *The Art of Unix Programming*, Addison-Wesley, 2003. A sympathetic account of the Unix design tradition Gabriel called the New Jersey style.
- Wikipedia, "Worse is better". <https://en.wikipedia.org/wiki/Worse_is_better>
