---
title: Alternative Classes with Different Interfaces
slug: alternative-classes-with-different-interfaces
category: code-smells
kind: code-smell
summary: Two classes do the same job but expose different method names and signatures, so callers cannot swap one for the other and must special-case each.
aliases: []
tags:
  - polymorphism
  - interfaces
  - refactoring
  - code-quality
related:
  - duplicated-code
  - adapter
  - change-function-declaration
  - extract-superclass
  - move-function
  - repeated-switches
  - liskov-substitution-principle
  - strategy
---

# Alternative Classes with Different Interfaces

## Summary

This smell appears when two (or more) classes play the same role in your system, yet each speaks its own dialect: one has `getRate(parcel)`, the other has `quote(weightKg, dims)`; one returns cents, the other returns a decimal string. Because the interfaces differ, callers cannot treat the classes interchangeably, and the big benefit of classes, [substitution](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)), is lost. Fowler and Beck list it in *Refactoring* with a simple remedy: make the method names and signatures agree, move behavior until the protocols match, and extract a shared parent or interface if duplication remains.

## Symptoms

- Two classes with similar responsibilities, often with names that hint at it: `CardBilling` and `InvoiceBilling`, `ObjectStorageUploader` and `LocalDiskStore`, `EmailNotifier` and `SmsSender`.
- Callers branch on which one they have: `if (carrier === "fast") ... else ...`, with the same steps written twice using different method names.
- The same concept under different names (`send` versus `dispatch`, `fetch` versus `load`) or in different units (cents versus decimal, milliseconds versus seconds).
- Parameters in a different order or shape for what is logically the same operation.
- Adding a third implementation means editing every caller rather than writing one new class.
- Tests for callers have two near-identical suites, one per implementation.

## Why it hurts

The whole point of having two classes that do the same job is that the rest of the system should not care which one it is talking to. When their interfaces differ, the difference leaks into every caller. Each caller has to know the quirks of both, so you get [Repeated Switches](../repeated-switches/) on the implementation type scattered across the codebase.

That has the familiar costs. Adding a third implementation touches every switch. Bugs get fixed in one branch and not the other. Readers have to translate between two vocabularies for one concept, which is slower and invites mistakes: is `rate.amount` in cents or in dollars here?

There is a subtler cost too. Two interfaces for one role usually mean nobody has decided what the role is. Its contract (what happens on failure, what units it uses, whether it is synchronous) is defined implicitly by two different classes, and they probably disagree on edge cases. Until you write one interface, you cannot write one set of tests that every implementation must pass.

## Causes

- **Independent authorship.** Two developers, or two teams, solved the same problem at different times without seeing each other's work.
- **Wrapped third-party APIs.** Each vendor SDK has its own naming, and thin wrappers kept the vendor's vocabulary instead of your domain's.
- **The second implementation came late.** The first class was written as a one-off, with no interface in mind; when a second provider arrived, someone copied the shape of its SDK instead of the first class.
- **Reluctance to change a working class.** Renaming methods on a class with many callers feels risky, so the new class gets its own names to avoid touching the old one.

## Example

An e-commerce back end supports two shipping carriers. Each has a client class written by a different developer.

```typescript
interface Parcel { weightGrams: number; lengthCm: number; widthCm: number; heightCm: number }
interface Address { name: string; line1: string; city: string; postalCode: string; country: string }

class ParcelFastClient {
  async getRate(parcel: Parcel, to: Address): Promise<{ priceCents: number; days: number }> {
    const res = await fetch("https://api.parcelfast.example/rates", {
      method: "POST",
      body: JSON.stringify({ parcel, destination: to }),
    });
    return (await res.json()) as { priceCents: number; days: number };
  }

  async createLabel(parcel: Parcel, to: Address): Promise<string> {
    const res = await fetch("https://api.parcelfast.example/labels", {
      method: "POST",
      body: JSON.stringify({ parcel, destination: to }),
    });
    const body = (await res.json()) as { trackingNumber: string };
    return body.trackingNumber;
  }
}

class SwiftShipApi {
  async quote(weightKg: number, dims: [number, number, number], postalCode: string, country: string) {
    const res = await fetch(`https://swiftship.example/v2/quote?w=${weightKg}&d=${dims.join("x")}&pc=${postalCode}&c=${country}`);
    return (await res.json()) as { total: string; transitDays: number }; // total like "12.40"
  }

  async ship(to: Address, weightKg: number, dims: [number, number, number]) {
    const res = await fetch("https://swiftship.example/v2/shipments", {
      method: "POST",
      body: JSON.stringify({ to, weightKg, dims }),
    });
    return (await res.json()) as { tracking: { id: string } };
  }
}

// The caller has to know both dialects.
async function cheapestQuote(parcel: Parcel, to: Address, fast: ParcelFastClient, swift: SwiftShipApi) {
  const a = await fast.getRate(parcel, to);
  const b = await swift.quote(
    parcel.weightGrams / 1000,
    [parcel.lengthCm, parcel.widthCm, parcel.heightCm],
    to.postalCode,
    to.country,
  );
  const bCents = Math.round(Number(b.total) * 100);
  return a.priceCents <= bCents
    ? { carrier: "parcelfast", priceCents: a.priceCents, days: a.days }
    : { carrier: "swiftship", priceCents: bCents, days: b.transitDays };
}
```

Every place that buys a label repeats the same unit conversions and the same branching. When a third carrier arrives, `cheapestQuote` and its siblings all need a third branch.

The fix starts by deciding what the role is, in your domain's terms, and writing it down as an interface. Then you rename and reshape each class to match, using [Change Function Declaration](../change-function-declaration/), and move the unit conversions from the callers into the classes with [Move Function](../move-function/).

```typescript
interface Parcel { weightGrams: number; lengthCm: number; widthCm: number; heightCm: number }
interface Address { name: string; line1: string; city: string; postalCode: string; country: string }

export interface RateQuote { carrier: string; priceCents: number; transitDays: number }

export interface Carrier {
  readonly name: string;
  quote(parcel: Parcel, to: Address): Promise<RateQuote>;
  createLabel(parcel: Parcel, to: Address): Promise<{ trackingNumber: string }>;
}

class ParcelFastCarrier implements Carrier {
  readonly name = "parcelfast";

  async quote(parcel: Parcel, to: Address): Promise<RateQuote> {
    const res = await fetch("https://api.parcelfast.example/rates", {
      method: "POST",
      body: JSON.stringify({ parcel, destination: to }),
    });
    const body = (await res.json()) as { priceCents: number; days: number };
    return { carrier: this.name, priceCents: body.priceCents, transitDays: body.days };
  }

  async createLabel(parcel: Parcel, to: Address) {
    const res = await fetch("https://api.parcelfast.example/labels", {
      method: "POST",
      body: JSON.stringify({ parcel, destination: to }),
    });
    return (await res.json()) as { trackingNumber: string };
  }
}

class SwiftShipCarrier implements Carrier {
  readonly name = "swiftship";

  async quote(parcel: Parcel, to: Address): Promise<RateQuote> {
    const params = new URLSearchParams({
      w: String(parcel.weightGrams / 1000),
      d: SwiftShipCarrier.dims(parcel).join("x"),
      pc: to.postalCode,
      c: to.country,
    });
    const res = await fetch(`https://swiftship.example/v2/quote?${params}`);
    const body = (await res.json()) as { total: string; transitDays: number };
    return { carrier: this.name, priceCents: Math.round(Number(body.total) * 100), transitDays: body.transitDays };
  }

  async createLabel(parcel: Parcel, to: Address) {
    const res = await fetch("https://swiftship.example/v2/shipments", {
      method: "POST",
      body: JSON.stringify({ to, weightKg: parcel.weightGrams / 1000, dims: SwiftShipCarrier.dims(parcel) }),
    });
    const body = (await res.json()) as { tracking: { id: string } };
    return { trackingNumber: body.tracking.id };
  }

  private static dims(p: Parcel): [number, number, number] {
    return [p.lengthCm, p.widthCm, p.heightCm];
  }
}

// Callers now work with any number of carriers.
export async function cheapestQuote(parcel: Parcel, to: Address, carriers: readonly Carrier[]): Promise<RateQuote> {
  const quotes = await Promise.all(carriers.map((c) => c.quote(parcel, to)));
  return quotes.reduce((best, q) => (q.priceCents < best.priceCents ? q : best));
}

const carriers: Carrier[] = [new ParcelFastCarrier(), new SwiftShipCarrier()];
const best = await cheapestQuote(
  { weightGrams: 1200, lengthCm: 30, widthCm: 20, heightCm: 10 },
  { name: "Ada Lovelace", line1: "12 St James's Sq", city: "London", postalCode: "SW1Y 4JH", country: "GB" },
  carriers,
);
console.log(`Cheapest: ${best.carrier} at ${best.priceCents} cents`);
```

Three things changed. The method names agree (`quote`, `createLabel`). The units agree (cents, days, grams), and each class does its own conversion. And there is a declared `Carrier` interface, so the type checker enforces the agreement and a third carrier is one new class. If the vendor clients came from SDKs you cannot edit, the same result comes from wrapping each SDK in an [Adapter](../adapter/); the classes above are, in effect, adapters.

TypeScript's [structural typing](https://en.wikipedia.org/wiki/Structural_type_system) helps here: once the shapes match, the classes are substitutable even before you add `implements Carrier`. Add the `implements` clause anyway, so that a future change to one class that breaks the shared shape fails at the class, not at some distant caller.

## Refactorings that help

- [Change Function Declaration](../change-function-declaration/): rename methods and reorder or reshape parameters until the signatures match.
- [Move Function](../move-function/): move behavior (unit conversions, response mapping) from callers into the classes until the protocols are the same.
- [Extract Superclass](../extract-superclass/): once the interfaces agree, pull genuinely shared code into a common parent, or extract a shared interface if only the contract is common.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): remove the caller-side branching once the classes are substitutable.
- [Introduce Parameter Object](../introduce-parameter-object/): when one class takes loose values and the other takes an object, settle on the object.

## When to use

Tolerating different interfaces is reasonable when:

- The classes only look alike. A `PaymentRefund` and a `StoreCredit` both "give money back", but with different rules, timelines, and failure modes. Forcing one interface would produce a contract full of optional parameters and "not supported" errors.
- Each class is used by exactly one caller in one place, and there is no realistic prospect of swapping them.
- They live in separate [Bounded Contexts](../bounded-context/) where each name follows its own context's language on purpose.
- One of them is about to be deleted, for example during a migration from an old provider to a new one.

## When to not use

Unify the interfaces when:

- Callers branch on which implementation they have, or the same branching appears in more than one place.
- You expect to add another implementation (another carrier, payment provider, storage back end).
- You want to test callers against a fake, or run one contract test suite against every implementation.
- Different units or conventions between the classes have already caused a bug.

## Related patterns

- [Duplicated Code](../duplicated-code/): two classes doing the same job usually duplicate logic too; unifying interfaces is the step that lets you remove it.
- [Adapter](../adapter/): the design pattern for giving an existing class the interface clients expect, when you cannot change the class itself.
- [Strategy](../strategy/): what the unified classes become when callers pick one at run time.
- [Repeated Switches](../repeated-switches/): the caller-side symptom of this smell.
- [Liskov Substitution Principle](../liskov-substitution-principle/): once the classes share an interface, each must honor its contract, not merely its signatures.
- [Refused Bequest](../refused-bequest/): the opposite failure, where classes share an interface they do not really fit.
- [Interface Segregation Principle](../interface-segregation-principle/): keep the shared interface as small as the role needs.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code" (written with Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, online catalog of refactorings, "Change Function Declaration". <https://refactoring.com/catalog/changeFunctionDeclaration.html>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Adapter and Strategy.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Includes "Unify Interfaces with Adapter".
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003.
- Barbara Liskov and Jeannette Wing, "A Behavioral Notion of Subtyping", *ACM Transactions on Programming Languages and Systems*, 16(6), 1994. <https://doi.org/10.1145/197320.197383>
- TypeScript Handbook, "Type Compatibility". <https://www.typescriptlang.org/docs/handbook/type-compatibility.html>
- Wikipedia, "Code smell". <https://en.wikipedia.org/wiki/Code_smell>
