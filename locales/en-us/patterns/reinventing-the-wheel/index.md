---
title: Reinventing the Wheel
slug: reinventing-the-wheel
category: anti-patterns
kind: anti-pattern
summary: A team builds its own version of something that already exists in a mature, well-tested form, and usually ends up with a worse one it must maintain forever.
aliases:
  - Reinvent the Wheel
  - Square Wheel
tags:
  - reuse
  - build-versus-buy
  - maintainability
  - dependencies
  - productivity
related:
  - not-invented-here
  - inner-platform-effect
  - golden-hammer
  - boat-anchor
  - dependency-hell
  - generic-subdomain
  - spike
  - anti-corruption-layer
---

# Reinventing the Wheel

## Summary

Reinventing the wheel means writing your own implementation of a solved problem when a reliable solution is already available: in the language's standard library, the platform, a mature open-source package, or a commercial product. The homemade version takes time to write, misses edge cases the established one handled years ago, and becomes code your team must maintain, document, and secure forever. Often the reinvented wheel is also a square one: it rolls, sort of, on the cases the author tested.

## Also known as

Brown, Malveau, McCormick, and Mowbray describe "Reinvent the Wheel" in *AntiPatterns* (1998) as an architecture-level problem, where systems are designed from scratch in isolation instead of building on existing ones. "Square wheel" is the informal name for a reinvention that is worse than the original. The idiom itself, [reinventing the wheel](https://en.wikipedia.org/wiki/Reinventing_the_wheel), long predates software.

## Symptoms

- **Utility modules full of solved problems.** `utils/` contains a date parser, a deep-clone function, a query-string builder, a CSV splitter, a UUID generator, and an email regex, all written in-house.
- **Bugs in infrastructure, not features.** The issue tracker has tickets about time zones, Unicode, rounding, or quoting rules in code that is not part of the product.
- **Code that mirrors a library you could name.** You read the module and think "this is a worse version of a well-known library" or "the platform has this built in".
- **Missing edge cases.** The homemade CSV parser breaks on commas inside quotes; the homemade retry has no jitter; the homemade cache never evicts.
- **Long-running "framework" work.** A team spends sprints on an internal logging, configuration, or HTTP layer while feature work waits.
- **No one checked first.** When asked "did you look for an existing solution?", the answer is "it seemed quicker to write it".

## Causes

- **Not knowing what exists.** Developers new to a language or platform do not know the standard library, so they write what is already there. This is the most common and most forgivable cause.
- **It looks easy.** Parsing CSV, formatting money, or comparing dates looks like a few lines. The difficulty is in the long tail of cases, which are invisible until production finds them.
- **Distrust of other people's code.** Concern about quality, licenses, security, or abandonment can be legitimate, but when it becomes reflexive it is [Not Invented Here](../not-invented-here/), the organizational bias that drives much reinvention.
- **Learning and fun.** Building your own is educational and satisfying. That is a fine reason for a side project and a poor reason for production code.
- **Friction in adopting dependencies.** If adding a package needs weeks of approval, developers write their own to avoid the process.
- **Mismatch with existing tools.** An existing solution does 90 percent of what is needed, and instead of adapting or wrapping it, the team rebuilds all 100 percent.

## Consequences

- **Slower delivery.** Time spent on generic plumbing is time not spent on what makes the product different. Domain-driven design calls this kind of problem a [Generic Subdomain](../generic-subdomain/): necessary, but not where your advantage lies.
- **More defects.** Mature libraries embody years of bug reports from thousands of users. A new implementation starts that learning curve from zero.
- **Security risk.** Homemade cryptography, authentication, input sanitization, and parsing are classic sources of vulnerabilities.
- **Ongoing maintenance.** Every reinvented component needs tests, documentation, upgrades, and someone who understands it. When that person leaves, it becomes a [Boat Anchor](../boat-anchor/) or a mystery.
- **Onboarding cost.** New hires already know the standard tool; they have to learn your custom one.
- **Platform within a platform.** Taken far enough, reinvention rebuilds the host platform inside the application: an in-house query language, type system, or workflow engine. That is the [Inner-Platform Effect](../inner-platform-effect/).

## Example

Here is a slice of a `utils.ts` from an order-management service. Each function was written because "it's only a few lines".

```typescript
// Deep copy an order before editing a draft.
export function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)); // Dates become strings, Maps become {}
}

// Build the query string for the carrier tracking API.
export function toQuery(params: Record<string, string>): string {
  return Object.entries(params).map(([k, v]) => k + "=" + v).join("&"); // no encoding
}

// Format money for invoices.
export function formatUsd(cents: number): string {
  const dollars = Math.floor(cents / 100);
  const rest = String(cents % 100).padStart(2, "0");
  return "$" + dollars.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "." + rest; // wrong for negatives
}

// Generate order reference ids.
export function newId(): string {
  return Math.random().toString(36).slice(2, 10); // not unique enough, not random enough
}

// Parse a supplier price list upload.
export function parseCsv(text: string): string[][] {
  return text.split("\n").map((line) => line.split(",")); // breaks on quoted commas and CRLF
}

// Usage
const tracking = "https://carrier.example/track?" + toQuery({ ref: "A&B 42", zip: "97201" });
console.log(tracking); // ...ref=A&B 42&zip=97201 (the ampersand splits the parameter)
console.log(formatUsd(-1_050)); // "$-11.-50"
```

Five functions, five latent bugs. A customer reference containing `&` corrupts the tracking URL. A refund of $10.50 prints as `$-11.-50`. Eight base-36 characters from `Math.random` will collide at enough volume, and the values are predictable enough that nobody should rely on them being hard to guess. A supplier name like `"Acme, Inc."` shifts every column in the price list. Each was easy to write; none was easy to get right.

## Refactored solution

Before writing generic code, look for it in this order: the language and platform, the standard library, well-maintained libraries, and then commercial services. Wrap what you adopt behind a small interface of your own when you want to keep the option to swap it later, much like an [Anti-Corruption Layer](../anti-corruption-layer/) at a smaller scale.

```typescript
import { parse } from "csv-parse/sync"; // a mature, widely used CSV parser

// Platform: structured cloning preserves Dates, Maps, Sets, and cycles.
export const cloneDraft = <T>(value: T): T => structuredClone(value);

// Platform: URL and URLSearchParams handle encoding.
export function trackingUrl(ref: string, zip: string): string {
  const url = new URL("https://carrier.example/track");
  url.search = new URLSearchParams({ ref, zip }).toString();
  return url.toString();
}

// Platform: Intl handles signs, grouping, and locales.
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const formatUsd = (cents: number): string => usd.format(cents / 100);

// Platform: a version 4 UUID from a cryptographically secure source.
export const newOrderId = (): string => crypto.randomUUID();

// Library: handles quoting, escaped quotes, CRLF, and headers.
export interface PriceRow { sku: string; supplier: string; priceCents: string }
export function parsePriceList(text: string): PriceRow[] {
  return parse(text, { columns: true, skip_empty_lines: true, trim: true }) as PriceRow[];
}

// Usage
console.log(trackingUrl("A&B 42", "97201")); // https://carrier.example/track?ref=A%26B+42&zip=97201
console.log(formatUsd(-1_050)); // "-$10.50"
console.log(parsePriceList('sku,supplier,priceCents\nKETTLE-2L,"Acme, Inc.",2499'));
```

The module got shorter and more correct, and the remaining code is about the business (an order id, a price row) rather than about strings. For the decision itself, a few questions help:

1. **Is this our differentiator?** If customers choose you because of it, building it may be justified. If not, buy or borrow.
2. **What is the total cost of ownership?** Compare writing plus maintaining your own against adopting, upgrading, and auditing a dependency. Count security patches, not only features.
3. **How healthy is the candidate?** Check maintenance activity, license, release history, and how widely it is used.
4. **Can you wrap it?** A thin adapter keeps the dependency at the edge, so replacing it later touches one file.
5. **Can you try it quickly?** A timeboxed [Spike](../spike/) comparing two libraries usually costs less than the first week of writing your own.

The opposite failure is real too. Adding a package for every three-line function leads to [Dependency Hell](../dependency-hell/), larger attack surfaces, and supply-chain risk. The goal is judgment, not a rule that you may never write code that exists elsewhere.

## When to use

Building your own is a reasonable, deliberate choice in some situations:

- **It is your core domain.** A trading firm writing its own matching engine or a database company writing its own storage engine is building the product, not reinventing a wheel.
- **Existing options genuinely do not fit.** Performance, footprint, licensing, or regulatory constraints rule out what is available, and you have checked rather than assumed.
- **The dependency would cost more than the code.** A tiny, stable function may not justify a package with its own transitive dependencies, release cadence, and security exposure.
- **For learning.** Writing your own HTTP server, parser, or database is an excellent way to understand one. Keep it out of production unless it earns its place.
- **When the wheel is obsolete.** Sometimes the existing solution is old, abandoned, or built for constraints that no longer apply, and a fresh design is the right call. Be honest about whether that is true.

## When to not use

- **For anything security-sensitive.** Cryptography, authentication, password hashing, and sanitization should come from well-reviewed implementations.
- **For standards with many edge cases.** Dates and time zones, Unicode, CSV, URLs, email addresses, and money formatting all look simple and are not.
- **When the platform already has it.** Modern runtimes ship cloning, UUIDs, URL handling, internationalization, and fetch. Learn the standard library first.
- **When the team is small or the deadline close.** Every reinvented component competes with product work for the same people.
- **When the motivation is distrust rather than evidence.** If nobody evaluated the existing option, you are looking at [Not Invented Here](../not-invented-here/), not a build-versus-buy decision.

## Related patterns

- [Not Invented Here](../not-invented-here/): the cultural bias that often causes reinvention; NIH is the attitude, reinventing the wheel is the resulting act.
- [Inner-Platform Effect](../inner-platform-effect/): reinvention taken to the extreme, rebuilding the host platform inside the application.
- [Golden Hammer](../golden-hammer/): the mirror image, forcing one familiar tool onto every problem instead of building or choosing the right one.
- [Boat Anchor](../boat-anchor/): a reinvented component that is no longer used but is too costly to remove.
- [Dependency Hell](../dependency-hell/): the risk on the other side, when reuse is taken too far.
- [Generic Subdomain](../generic-subdomain/): the domain-driven design term for problems best solved by off-the-shelf solutions.
- [Anti-Corruption Layer](../anti-corruption-layer/): a way to adopt an external solution without letting its model leak into yours.
- [Spike](../spike/): a cheap experiment to evaluate existing options before deciding to build.

## References and further reading

- William J. Brown, Raphael C. Malveau, Hays W. "Skip" McCormick III, and Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. Describes Reinvent the Wheel among the architecture anti-patterns.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Distinguishes the core domain from generic subdomains that are better bought or borrowed.
- Andrew Hunt and David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999; 20th anniversary edition, 2019. On knowing your tools and avoiding duplicated knowledge.
- Joel Spolsky, "In Defense of Not-Invented-Here Syndrome", *Joel on Software*, 2001. Argues for building what is core to your business. <https://www.joelonsoftware.com/2001/10/14/in-defense-of-not-invented-here-syndrome/>
- MDN Web Docs, "structuredClone() global function". <https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone>
- MDN Web Docs, "Intl.NumberFormat". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat>
- Y. Shafranovich, "Common Format and MIME Type for Comma-Separated Values (CSV) Files", RFC 4180, IETF, 2005. A reminder of how many rules a "simple" format has. <https://www.rfc-editor.org/rfc/rfc4180>
- Wikipedia, "Reinventing the wheel". <https://en.wikipedia.org/wiki/Reinventing_the_wheel>
