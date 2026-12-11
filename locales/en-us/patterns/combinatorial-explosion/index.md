---
title: Combinatorial Explosion
slug: combinatorial-explosion
category: code-smells
kind: code-smell
summary: Many near-identical methods or classes, one for each combination of a few independent options, so the code grows multiplicatively every time an option is added.
aliases:
  - Class Explosion
  - Method Explosion
tags:
  - maintainability
  - duplication
  - refactoring
  - object-oriented-design
related:
  - specification
  - decorator
  - bridge
  - interpreter
  - strategy
  - flag-argument
  - parallel-inheritance-hierarchies
  - duplicated-code
---

# Combinatorial Explosion

## Summary

Combinatorial explosion is the smell of code that has one method or class for each combination of a few independent choices: `findByCategory`, `findByCategoryAndBrand`, `findByCategoryAndBrandUnderPrice`, and so on, or `CsvExporter`, `GzipCsvExporter`, `EncryptedGzipCsvExporter`. William C. Wake names it in his *Refactoring Workbook*, and Joshua Kerievsky's *Refactoring to Patterns* also lists it. The name borrows from mathematics, where [combinatorial explosion](https://en.wikipedia.org/wiki/Combinatorial_explosion) describes how quickly the number of combinations grows. In code, three yes-or-no options already mean eight variants. The cure is to make each option a composable piece and combine the pieces at run time.

## Symptoms

- Method names built from a shared stem plus a growing tail of qualifiers joined by `And`, `With`, or `By`.
- Class names that concatenate features: `RetryingAuditedSmsNotifier`.
- Bodies that are 90 percent identical, differing only in which filters, steps, or wrappers they include.
- Feature requests answered with "we do not have a method for that combination yet", followed by a new method.
- Holes in the grid: some combinations exist, others do not, and nobody knows whether the missing ones are forbidden or just never written.
- A function with several [Flag Arguments](../flag-argument/) whose body is a tangle of conditions over their combinations. This is the same smell hiding inside one signature.

## Why it hurts

**Growth is multiplicative.** With options of sizes N, M, and K, full coverage needs N times M times K variants. Adding one more yes-or-no option doubles the count. No team writes them all, so the codebase ends up with an arbitrary subset determined by which requests happened to arrive.

**Duplication is built in.** Every variant repeats the shared logic. A bug in the price filter must be fixed in every method that filters by price, and one will be missed. See [Duplicated Code](../duplicated-code/).

**The API is unpredictable.** Callers cannot guess whether a combination exists. They read the list of methods, find the nearest match, and then filter the rest in memory, often loading far more data than they need.

**Testing is impossible to finish.** Tests either cover every variant (expensive and repetitive) or a sample (leaving most variants untested). Neither tells you that each option works on its own and composes correctly with the others, which is what you actually want to know.

**It blocks new dimensions.** A request such as "also filter by color" is no longer a feature; it is a project to double the method count. Teams begin saying no to reasonable requests because of the shape of the code.

## Causes

- **Adding exactly what was asked for.** Each new requirement arrives as "search by category and brand", and the quickest answer is a method with that name.
- **Inheritance as the only tool for variation.** Each feature added by subclassing, and each pair of features needing its own subclass.
- **Query methods mirroring user interface screens.** Each screen gets a dedicated repository method.
- **Missing abstraction.** The codebase has no concept of "a filter" or "a step" as a value, so the combination cannot be represented as data; it has to be represented as code.

## Example

An online store's product repository has grown one method per screen.

```typescript
interface Product {
  sku: string;
  category: string;
  brand: string;
  priceCents: number;
  stock: number;
  rating: number;
}

class ProductRepository {
  constructor(private readonly products: readonly Product[]) {}

  findByCategory(category: string): Product[] {
    return this.products.filter((p) => p.category === category);
  }
  findByCategoryUnderPrice(category: string, maxCents: number): Product[] {
    return this.products.filter((p) => p.category === category && p.priceCents <= maxCents);
  }
  findInStockByCategory(category: string): Product[] {
    return this.products.filter((p) => p.category === category && p.stock > 0);
  }
  findInStockByCategoryAndBrand(category: string, brand: string): Product[] {
    return this.products.filter((p) => p.category === category && p.brand === brand && p.stock > 0);
  }
  findInStockByCategoryUnderPrice(category: string, maxCents: number): Product[] {
    return this.products.filter((p) => p.category === category && p.priceCents < maxCents && p.stock > 0);
  }
  findTopRatedInStockByCategory(category: string, minRating: number): Product[] {
    return this.products.filter((p) => p.category === category && p.stock > 0 && p.rating >= minRating);
  }
}
```

Six methods cover a handful of the 16 combinations of four optional filters on top of category. Look closely at `findInStockByCategoryUnderPrice`: it uses `<` where `findByCategoryUnderPrice` uses `<=`, so a $50.00 product appears on one screen and not the other. Nobody did that on purpose. And when the mobile team asks for "in stock, by brand, under a price, top rated", the only answer is a seventh method.

Each filter is independent of the others, so make each one a value and compose them. This is the [Specification](../specification/) pattern:

```typescript
type Spec<T> = (item: T) => boolean;

const all = <T>(...specs: Spec<T>[]): Spec<T> => (item) => specs.every((s) => s(item));
const any = <T>(...specs: Spec<T>[]): Spec<T> => (item) => specs.some((s) => s(item));
const not = <T>(spec: Spec<T>): Spec<T> => (item) => !spec(item);

const inCategory = (category: string): Spec<Product> => (p) => p.category === category;
const ofBrand = (brand: string): Spec<Product> => (p) => p.brand === brand;
const pricedAtMost = (maxCents: number): Spec<Product> => (p) => p.priceCents <= maxCents;
const inStock: Spec<Product> = (p) => p.stock > 0;
const ratedAtLeast = (min: number): Spec<Product> => (p) => p.rating >= min;

class ProductRepository {
  constructor(private readonly products: readonly Product[]) {}

  find(spec: Spec<Product>): Product[] {
    return this.products.filter(spec);
  }
}

// Usage: any combination, no new repository methods
declare const catalog: readonly Product[];
const repo = new ProductRepository(catalog);

const budgetRunningShoes = repo.find(all(inCategory("running-shoes"), pricedAtMost(5_000), inStock));
const mobileQuery = repo.find(
  all(inCategory("running-shoes"), ofBrand("Stride"), pricedAtMost(12_000), ratedAtLeast(4.5), inStock),
);
const clearance = repo.find(all(inCategory("jackets"), not(inStock)));
const giftIdeas = repo.find(all(any(inCategory("socks"), inCategory("insoles")), pricedAtMost(1_500)));
```

The repository has one method. Each filter is written once, so "under a price" has one definition and the `<` versus `<=` bug cannot happen. Each filter is tested once on its own, and a few tests check the combinators. Adding a color filter is one line, not a doubling. Kerievsky describes this move as Replace Implicit Language with [Interpreter](../interpreter/): the method names were an implicit query language, and now the language is explicit.

Testing changes shape too. Instead of one test per repository method, you write one small test per specification (`pricedAtMost(5_000)` accepts a product at exactly 5,000 cents and rejects one at 5,001) and a few for the combinators (`all()` with no arguments matches everything, `not` inverts). Those tests, plus one integration test that the repository applies whatever specification it is given, cover every combination, including the ones nobody has asked for yet.

In a real system the repository talks to a database, and filtering in memory is not an option. The same idea still applies: make each specification produce a query fragment (a `WHERE` clause and parameters, or a query builder call) as well as, or instead of, an in-memory predicate. Many query builders and object-relational mappers already work this way.

The class flavor of the smell has the same shape and a different cure. A notification module with `EmailNotifier`, `SmsNotifier`, `RetryingEmailNotifier`, `RetryingSmsNotifier`, `AuditedRetryingEmailNotifier` multiplies channels by cross-cutting features. Wrapping makes each feature a layer, which is the [Decorator](../decorator/) pattern:

```typescript
interface Notifier { send(to: string, message: string): Promise<void> }

class EmailNotifier implements Notifier {
  async send(to: string, message: string) { /* call email provider */ }
}
class SmsNotifier implements Notifier {
  async send(to: string, message: string) { /* call SMS provider */ }
}

class Retrying implements Notifier {
  constructor(private readonly inner: Notifier, private readonly attempts: number) {}
  async send(to: string, message: string) {
    for (let i = 1; ; i++) {
      try { return await this.inner.send(to, message); }
      catch (error) { if (i >= this.attempts) throw error; }
    }
  }
}

class Audited implements Notifier {
  constructor(private readonly inner: Notifier, private readonly log: (entry: string) => void) {}
  async send(to: string, message: string) {
    await this.inner.send(to, message);
    this.log(`notified ${to}`);
  }
}

const orderShipped: Notifier = new Audited(new Retrying(new SmsNotifier(), 3), console.log);
await orderShipped.send("+15555550100", "Your order has shipped.");
```

Two channels and two features need four classes, not eight, and a third feature adds one class instead of doubling the count. When the two dimensions are both "kinds of thing" rather than a core plus optional layers (for example, report formats times delivery channels), [Bridge](../bridge/) splits them into two hierarchies joined by composition.

## Refactorings that help

- [Parameterize Function](../parameterize-function/): the first step when variants differ only by a value, such as merging `findCheapShoes` and `findCheapJackets` into one function with a category parameter.
- [Replace Conditional Logic with Strategy](../replace-conditional-logic-with-strategy/): when variants differ by an algorithm, pass the algorithm in as a [Strategy](../strategy/).
- [Introduce Parameter Object](../introduce-parameter-object/): when many optional criteria are passed together, a criteria object with optional fields is a simpler alternative to full specifications.
- [Replace Subclass with Delegate](../replace-subclass-with-delegate/): when a class hierarchy multiplies features, move each feature into a delegate that can be composed.
- [Remove Flag Argument](../remove-flag-argument/) and [Extract Function](../extract-function/): when the explosion is inside one function, split out each option's contribution first.

## When to use

Living with a few combination methods is reasonable when:

- **There are only two or three variants** and no sign of more. A small fixed set of named queries is easier to read than a specification framework.
- **Each combination is a named business concept** with its own meaning, such as `findReorderCandidates`, rather than an arbitrary pile of filters. Names that mean something to the business are worth keeping, and they can be implemented with specifications internally.
- **Performance requires hand-tuned queries** for a few hot combinations, each backed by a specific index. Keep those named and composable queries for the rest.
- **The options are not independent.** If some combinations are illegal, an explicit list of supported variants documents the rules better than a combinator that allows anything.

## When to not use

Refactor when:

- Method or class names are concatenations of independent options.
- Variants of the same filter or feature have drifted apart, as with the `<` and `<=` bug.
- Each new requirement adds a variant instead of reusing pieces.
- Callers load broad results and filter in memory because the combination they need does not exist.
- Adding one option would double the number of methods or classes.

## Related patterns

- [Specification](../specification/): the main cure for query explosions; each criterion is an object or function that composes with others.
- [Decorator](../decorator/): the main cure for feature explosions in class hierarchies.
- [Bridge](../bridge/): separates two independent dimensions so they combine rather than multiply.
- [Interpreter](../interpreter/): what Kerievsky recommends when the combinations amount to an implicit query language.
- [Strategy](../strategy/): makes one dimension of variation pluggable.
- [Flag Argument](../flag-argument/): the same explosion inside one function signature, with a branch for each combination.
- [Parallel Inheritance Hierarchies](../parallel-inheritance-hierarchies/): a related but additive problem; two hierarchies grow in pairs. Combinatorial explosion is multiplicative; one class per combination.
- [Duplicated Code](../duplicated-code/): the variants are near-copies of each other.

## References and further reading

- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. Describes Combinatorial Explosion as a smell.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Lists Combinatorial Explosion among its smells and describes Replace Implicit Language with Interpreter. <https://www.industriallogic.com/refactoring-to-patterns/>
- Eric Evans and Martin Fowler, "Specifications", martinfowler.com. <https://martinfowler.com/apsupp/spec.pdf>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Describes the Specification pattern.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Describes Decorator, Bridge, Strategy, and Interpreter, and discusses subclass explosion as a motivation for Decorator and Bridge.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. <https://martinfowler.com/books/refactoring.html>
- Wikipedia, "Combinatorial explosion". <https://en.wikipedia.org/wiki/Combinatorial_explosion>
- Wikipedia, "Decorator pattern". <https://en.wikipedia.org/wiki/Decorator_pattern>
