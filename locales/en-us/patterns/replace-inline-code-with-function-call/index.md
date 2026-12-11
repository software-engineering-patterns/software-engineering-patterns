---
title: Replace Inline Code with Function Call
slug: replace-inline-code-with-function-call
category: refactorings
kind: refactoring
summary: Replace a fragment of inline code with a call to an existing function that already does the same job, so the intent is named and the logic lives in one place.
aliases: []
tags:
  - refactoring
  - duplication
  - readability
  - libraries
related:
  - inline-function
  - extract-function
  - substitute-algorithm
  - duplicated-code
  - reinventing-the-wheel
  - dont-repeat-yourself
  - copy-and-paste-programming
  - replace-loop-with-pipeline
---

# Replace Inline Code with Function Call

## Summary

Replace Inline Code with Function Call swaps a fragment of code for a call to a function that already exists and does the same thing. The function might be in your own codebase (a domain helper someone wrote last year) or in the language's [standard library](https://en.wikipedia.org/wiki/Standard_library) (`Array.prototype.includes` instead of a hand-written loop). The fragment disappears, the call names what the code was for, and the logic now has a single home. Martin Fowler added it in the second edition of *Refactoring*; it is the quiet sibling of [Extract Function](../extract-function/), for the case where the function you need has already been written.

## Motivation

Functions package behavior, and a good function name tells the reader what the code is for rather than how it works. When you find inline code that does exactly what an existing function does, the inline version is worse in every way that matters. It is longer. It makes the reader work out its purpose. And it is a second copy of the logic, so the next change to the rule (a new holiday, a new service area, a new rounding policy) has to be made in two places, and one of them will be missed.

Fowler's reasoning is that a function call is better than inline code that does the same job, because the name explains the purpose, and because you only have to change the function, not every copy, when its behavior needs to change. This is the [Don't Repeat Yourself](../dont-repeat-yourself/) principle applied at the smallest scale.

The situations that produce this kind of duplication are familiar:

- **Someone did not know the helper existed.** In a large codebase, a developer writes a business-day loop without realizing the calendar module already exports one. Code review and search are the usual ways you discover this.
- **The helper arrived later.** The inline code was written first; later, someone extracted the same logic elsewhere and did not go back to update every copy.
- **The language grew.** Hand-written loops for membership, finding, grouping, flattening, and padding predate `includes`, `find`, `Object.groupBy`, `flat`, and `padStart`. Code written for older targets never got updated. This is the small-scale form of [Reinventing the Wheel](../reinventing-the-wheel/).
- **Copy and paste.** A fragment was copied from the function rather than calling it, perhaps to avoid an import or a dependency. That is [Copy and Paste Programming](../copy-and-paste-programming/), and this refactoring is its cleanup.

How does this differ from its neighbors? [Extract Function](../extract-function/) creates a new function from a fragment; here the function already exists. [Substitute Algorithm](../substitute-algorithm/) replaces the body of a function with a different algorithm; here you replace a fragment inside some other function with a call. And [Inline Function](../inline-function/) goes the opposite way, replacing a call with the function's body.

One question needs real thought before every replacement: does the existing function do *exactly* the same thing? The point of a refactoring is that behavior does not change. A helper with the right name can still differ in an edge case: a different treatment of empty input, of time zones, of rounding, of case sensitivity. Fowler's one exception to this refactoring is coincidental similarity, and the test for it is whether the inline code and the function would change together. If a change to the function's rule should also change the inline code, they are the same concept, and the call is right. If the inline code happens to match today but represents a different rule, replacing it couples two things that should stay independent.

## Mechanics

1. **Find the existing function and confirm what it does.** Read its body and its tests. Note every way its behavior could differ from the inline code: edge cases, error handling, side effects, performance characteristics, and argument order.
2. **Check that both represent the same concept.** Ask whether a future change to one should change the other. If not, stop: the similarity is a coincidence.
3. **Replace the inline code with a call to the function.** Adapt the arguments so they match the function's parameters, and use its return value where the inline code produced its result.
4. **Test.** If the replacement changes behavior in an edge case, either make the call site handle that case explicitly, or treat the difference as a deliberate change in a separate commit.
5. **Search for other copies.** The same fragment often appears in several places. Replace them one at a time, testing after each.

The steps are short because the refactoring is simple. The skill is in step 1: knowing what is already available, and confirming that it really matches.

## Example

A home services company books technician appointments. The quoting module was written early in the company's life; the shared `calendar` and `service-area` modules came later, built and tested by another team.

```typescript
// calendar.ts (existing, shared, well tested)
export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function isBusinessDay(date: Date, holidays: ReadonlySet<string>): boolean {
  const weekday = date.getUTCDay();
  return weekday !== 0 && weekday !== 6 && !holidays.has(isoDay(date));
}

/** Returns a copy of `from` if it is a business day, otherwise the next business day. */
export function nextBusinessDay(from: Date, holidays: ReadonlySet<string>): Date {
  const date = new Date(from);
  while (!isBusinessDay(date, holidays)) date.setUTCDate(date.getUTCDate() + 1);
  return date;
}
```

```typescript
// service-area.ts (existing)
const SERVICE_AREA_ZIPS: ReadonlySet<string> = new Set(["78701", "78702", "78703", "78704", "78705"]);

export function isInServiceArea(zip: string): boolean {
  return SERVICE_AREA_ZIPS.has(zip.trim().slice(0, 5));
}
```

Here is the quoting function before the refactoring:

```typescript
import { companyHolidays } from "./holidays.js";

const COVERED_ZIPS = ["78701", "78702", "78703", "78704", "78705"];

export interface AppointmentRequest {
  customerId: string;
  zip: string;
  requestedDate: Date;
  services: string[];
}

export interface Quote {
  earliestDate: string;
  services: string[];
}

export function quoteAppointment(request: AppointmentRequest): Quote {
  let covered = false;
  for (const zip of COVERED_ZIPS) {
    if (zip === request.zip) {
      covered = true;
      break;
    }
  }
  if (!covered) throw new Error(`ZIP ${request.zip} is outside our service area`);

  const date = new Date(request.requestedDate);
  while (
    date.getUTCDay() === 0 ||
    date.getUTCDay() === 6 ||
    companyHolidays.has(date.toISOString().slice(0, 10))
  ) {
    date.setUTCDate(date.getUTCDate() + 1);
  }

  const unique: string[] = [];
  for (const service of request.services) {
    if (unique.indexOf(service) === -1) unique.push(service);
  }

  return { earliestDate: date.toISOString().slice(0, 10), services: unique };
}
```

There are four fragments here that existing functions already handle. Take them one at a time and test after each.

**The business-day loop.** It skips weekends and holidays, which is exactly `nextBusinessDay`. Check the details: both use UTC, both use the same `YYYY-MM-DD` key, both return the starting date when it is already a business day, and both read the same holiday set. They are the same concept: if the company adds a rule that technicians do not work the day after Thanksgiving, both should change. Replace it.

**The date formatting.** `date.toISOString().slice(0, 10)` is `isoDay`. Same concept, same behavior. Replace it.

**The deduplication loop.** It keeps the first occurrence of each service in order. A `Set` preserves insertion order, so `[...new Set(request.services)]` produces the same array. Replace it.

**The service area loop.** This is the interesting one. `isInServiceArea` is clearly the same concept, but it is not the same behavior. It trims whitespace and accepts ZIP+4 codes such as `"78704-1234"` by taking the first five characters, while the inline loop requires an exact match. Calling it would accept requests that the quote function currently rejects. The quoting module's list also duplicates the service area module's list, and the two will drift the first time the company expands.

The right move is to make two commits. First, the refactoring: replace the three fragments that match exactly. Then, deliberately, switch to `isInServiceArea` and add a test showing that ZIP+4 input is now accepted. The second commit is a behavior change, labeled as one, and reviewed as one.

```typescript
import { companyHolidays } from "./holidays.js";
import { isoDay, nextBusinessDay } from "./calendar.js";
import { isInServiceArea } from "./service-area.js";

export function quoteAppointment(request: AppointmentRequest): Quote {
  if (!isInServiceArea(request.zip)) {
    throw new Error(`ZIP ${request.zip} is outside our service area`);
  }
  return {
    earliestDate: isoDay(nextBusinessDay(request.requestedDate, companyHolidays)),
    services: [...new Set(request.services)],
  };
}
```

Usage does not change:

```typescript
const quote = quoteAppointment({
  customerId: "cus_5521",
  zip: "78704-1234",
  requestedDate: new Date("2026-12-26T09:00:00Z"), // a Saturday
  services: ["hvac-inspection", "filter-replacement", "hvac-inspection"],
});
console.log(quote); // { earliestDate: "2026-12-28", services: ["hvac-inspection", "filter-replacement"] }
```

The function shrank from about twenty-five lines to six, and every line now says what it means. The `COVERED_ZIPS` list is gone, so the service area has one source of truth. And when the calendar team adds the day-after-Thanksgiving rule, quotes will respect it without anyone remembering that this module exists.

A smaller point about the deduplication: `Array.prototype.includes`, `indexOf`, and `Set` do not compare values in exactly the same way. `indexOf` uses strict equality, while `includes` and `Set` use SameValueZero, which treats `NaN` as equal to itself. For an array of strings that makes no difference, but for numbers it can. Checking this kind of detail is what step 1 of the mechanics is for.

## When to use

- **When inline code duplicates an existing function in your codebase.** Call the function, so the rule lives in one place.
- **When hand-written code duplicates a standard library function.** Membership checks, searching, grouping, padding, and date formatting are common candidates.
- **When you find the same fragment in several places and one of them is already a function.** Point all the copies at it.
- **When a fragment needs a comment to explain it and an existing function's name says the same thing.** The call is the comment.
- **When you are about to change a rule that has inline copies.** Replace the copies first, so the change happens once.

## When to not use

- **When the existing function does something subtly different.** A difference in edge cases means the replacement is a behavior change. Make it deliberately, in its own commit, with a test, or leave the inline code.
- **When the similarity is a coincidence.** Two pieces of code that compute the same value today but represent different business rules should stay separate, so that changing one does not silently change the other.
- **When the call would add an unwanted dependency.** Importing a large module, or a module from another layer or bounded context, to save three lines can cost more than the duplication. A small, local copy is sometimes the lesser evil.
- **When the function is on a measured hot path and the call adds real overhead.** Rare, but if a profiler shows that a generic helper allocates or copies where the inline loop did not, keep the inline code and document why.
- **When no suitable function exists.** Then you want [Extract Function](../extract-function/), which creates the function first.

## Inverse refactoring

[Inline Function](../inline-function/) is the inverse: it replaces a call with the function's body. Use it when the function's name no longer adds anything over its body, or as a temporary step before reorganizing code. Do not inline a shared function just to customize one caller; give that caller its own function instead.

## Related patterns

- [Inline Function](../inline-function/): the inverse, replacing a call with the code it runs.
- [Extract Function](../extract-function/): creates a new function from inline code, for when no existing function fits.
- [Substitute Algorithm](../substitute-algorithm/): replaces a function's whole body with a better algorithm, rather than a fragment with a call.
- [Duplicated Code](../duplicated-code/): the smell this refactoring removes when one of the copies is already a function.
- [Reinventing the Wheel](../reinventing-the-wheel/): the anti-pattern behind hand-written versions of library functions.
- [Don't Repeat Yourself](../dont-repeat-yourself/): the principle that each piece of knowledge should have one authoritative representation.
- [Copy and Paste Programming](../copy-and-paste-programming/): a common source of inline copies of existing functions.
- [Replace Loop with Pipeline](../replace-loop-with-pipeline/): often used alongside, rewriting loops with collection functions such as `filter` and `map`.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Replace Inline Code with Function Call appears in the chapter on moving features. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Replace Inline Code with Function Call", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/replaceInlineCodeWithFunctionCall.html>
- Martin Fowler, "Changes for the 2nd Edition of Refactoring", martinfowler.com. Lists the refactorings that were new in the second edition. <https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Andrew Hunt and David Thomas, *The Pragmatic Programmer: Your Journey to Mastery*, 20th Anniversary edition, Addison-Wesley, 2019. The DRY principle and its focus on knowledge rather than text.
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. The item "Know and use the libraries" argues for standard library functions over hand-written code.
- MDN Web Docs, "Array.prototype.includes()". Documents the SameValueZero comparison mentioned above. <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/includes>
- MDN Web Docs, "Set". Documents insertion-order iteration and value equality for sets. <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set>
- Wikipedia, "Don't repeat yourself". <https://en.wikipedia.org/wiki/Don%27t_repeat_yourself>
