---
title: Move Statements into Function
slug: move-statements-into-function
category: refactorings
kind: refactoring
summary: When the same statements run every time a function is called, move them into that function so the repeated code lives in one place.
aliases: []
tags:
  - refactoring
  - duplication
  - functions
related:
  - move-statements-to-callers
  - extract-function
  - inline-function
  - slide-statements
  - change-function-declaration
  - duplicated-code
  - replace-inline-code-with-function-call
  - shotgun-surgery
---

# Move Statements into Function

## Summary

Move Statements into Function takes statements that appear next to every call of a function and moves them inside that function. If every caller of `renderShipment` adds the same tracking line right after calling it, the tracking line is really part of rendering a shipment, and it should live there. The result is one copy of the code instead of many, and a function whose name now covers everything that always happens together. It was added in the second edition of Martin Fowler's *Refactoring*; its inverse is [Move Statements to Callers](../move-statements-to-callers/).

## Motivation

Removing [Duplicated Code](../duplicated-code/) is one of the most useful things a refactoring can do. Fowler's rule for this case is simple: if you see the same code executed every time you call a particular function, look to combine that repeating code into the function itself. Then any future change to the repeated code happens in one place and every caller picks it up.

This differs from [Extract Function](../extract-function/) in where the duplicated statements end up. Extract Function creates a new function around a fragment. Move Statements into Function folds the fragment into a function that already exists, because the fragment is really part of what that function does. Both reduce duplication; the question is whether the statements form a new concept (extract) or complete an existing one (move in).

Signs you need it:

- **Every call site has the same prelude or postlude.** A validation before the call, a log line after it, a header emitted before the function's own output.
- **A bug fix had to be repeated at every call site.** When the tracking URL format changed, someone edited five files. That is [Shotgun Surgery](../shotgun-surgery/), and moving the shared statements in would have made it one edit.
- **New callers keep forgetting the extra step.** If calling `chargeCard` is only correct when you also call `recordPaymentAttempt` first, the function's contract is incomplete. Moving the required step inside removes a trap for the next developer.
- **The function's name already promises the extra behavior.** A function called `renderShipment` that leaves out the tracking line, which every caller then adds, is underdelivering on its name.

The condition that matters is *always*. If the statements accompany every call, they belong inside. If they accompany most calls and some callers do something different, moving them in would force those callers to undo the work or to pass a flag, and a flag parameter is its own smell (see [Remove Flag Argument](../remove-flag-argument/)). In that case, leave them outside, or extract the common combination into a new function that sits beside the old one.

It is also worth repeating that "same" means the same in meaning, not merely in text. Two call sites that both write `log.info(...)` after the call, but log different events for different reasons, are not duplicates.

## Mechanics

1. **Get the repeated statements next to the call.** If they are not adjacent to the call in each caller, use [Slide Statements](../slide-statements/) to move them there, checking that nothing in between depends on their order.
2. **If the target function has only one caller,** cut the statements from the caller, paste them into the function, and test. You are done.
3. **Otherwise, in one caller, apply [Extract Function](../extract-function/) to the call plus the statements you want to move.** Give the new function a temporary name that is easy to search for, such as `zzNewRenderShipment`.
4. **Convert every other caller to use the new function.** Test after each one.
5. **When all callers use the new function, inline the original function into it** with [Inline Function](../inline-function/). Its body now sits inside the new function, alongside the moved statements.
6. **Rename the new function to the original name** with [Change Function Declaration](../change-function-declaration/), or to a better name if the expanded responsibility deserves one. Test.

The extract, inline, rename sequence looks roundabout for a small example, but it keeps every step small and always green. When there are many callers, it also lets you migrate them one at a time, across several commits if you need to.

## Example

A logistics company sends shipment updates through three channels: email, a customer web page, and a printed packing slip. Each channel calls a shared function to render the shipment lines, and each then adds a tracking line.

```typescript
interface Parcel {
  trackingNumber: string;
  weightGrams: number;
}

interface Shipment {
  id: string;
  carrierName: string;
  trackingBaseUrl: string;
  shippedAt: Date;
  parcels: Parcel[];
}

export function renderShipment(shipment: Shipment): string[] {
  return [
    `Shipment ${shipment.id} via ${shipment.carrierName}`,
    `Shipped ${shipment.shippedAt.toISOString().slice(0, 10)}`,
    ...shipment.parcels.map((parcel) => `  Parcel ${parcel.trackingNumber} (${(parcel.weightGrams / 1000).toFixed(1)} kg)`),
  ];
}

export function shipmentEmailBody(customerName: string, shipment: Shipment): string {
  const lines = [`Hi ${customerName}, your order is on its way.`, ""];
  lines.push(...renderShipment(shipment));
  lines.push(`Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(shipment.parcels[0]?.trackingNumber ?? "")}`);
  lines.push("", "Thanks for shopping with us.");
  return lines.join("\n");
}

export function shipmentStatusPage(shipment: Shipment): string {
  const lines = renderShipment(shipment);
  lines.push(`Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(shipment.parcels[0]?.trackingNumber ?? "")}`);
  return lines.join("\n");
}

export function packingSlip(shipment: Shipment, warehouse: string): string {
  const header = `Packed at ${warehouse}`;
  const lines = renderShipment(shipment);
  lines.push(`Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(shipment.parcels[0]?.trackingNumber ?? "")}`);
  return [header, ...lines].join("\n");
}
```

The tracking line is identical in all three places, it always follows the call, and it is clearly part of describing a shipment. It also has a latent bug: it only tracks the first parcel. Fix that in three places and you will miss one. Move it in first, then fix it once.

**Step 1: slide.** The statements are already adjacent to the call in every caller. In `packingSlip`, the `header` line comes before the call and does not interact with it, so no sliding is needed.

**Step 2: extract the call plus the statements in one caller.** In `shipmentStatusPage`:

```typescript
export function shipmentStatusPage(shipment: Shipment): string {
  return zzNewRenderShipment(shipment).join("\n");
}

function zzNewRenderShipment(shipment: Shipment): string[] {
  const lines = renderShipment(shipment);
  lines.push(`Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(shipment.parcels[0]?.trackingNumber ?? "")}`);
  return lines;
}
```

**Step 3: convert the other callers.** Test after each.

```typescript
export function shipmentEmailBody(customerName: string, shipment: Shipment): string {
  return [
    `Hi ${customerName}, your order is on its way.`,
    "",
    ...zzNewRenderShipment(shipment),
    "",
    "Thanks for shopping with us.",
  ].join("\n");
}

export function packingSlip(shipment: Shipment, warehouse: string): string {
  return [`Packed at ${warehouse}`, ...zzNewRenderShipment(shipment)].join("\n");
}
```

**Step 4: inline the original into the new function, then rename.** Nothing calls the old `renderShipment` directly any more, so its body moves into the new function, and the new function takes the old name.

```typescript
export function renderShipment(shipment: Shipment): string[] {
  const firstParcel = shipment.parcels[0];
  return [
    `Shipment ${shipment.id} via ${shipment.carrierName}`,
    `Shipped ${shipment.shippedAt.toISOString().slice(0, 10)}`,
    ...shipment.parcels.map((parcel) => `  Parcel ${parcel.trackingNumber} (${(parcel.weightGrams / 1000).toFixed(1)} kg)`),
    `Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(firstParcel?.trackingNumber ?? "")}`,
  ];
}
```

Every caller now produces exactly the same text as before. The tests still pass, and that is the commit.

**Step 5, a separate change: fix the bug once.** With the tracking line in one place, giving each parcel its own link is a single, reviewable edit.

```typescript
export function renderShipment(shipment: Shipment): string[] {
  const trackingUrl = (parcel: Parcel) => `${shipment.trackingBaseUrl}${encodeURIComponent(parcel.trackingNumber)}`;
  return [
    `Shipment ${shipment.id} via ${shipment.carrierName}`,
    `Shipped ${shipment.shippedAt.toISOString().slice(0, 10)}`,
    ...shipment.parcels.map(
      (parcel) => `  Parcel ${parcel.trackingNumber} (${(parcel.weightGrams / 1000).toFixed(1)} kg): ${trackingUrl(parcel)}`,
    ),
  ];
}

const shipment: Shipment = {
  id: "SHP-30051",
  carrierName: "Northwind Freight",
  trackingBaseUrl: "https://track.example.com/?n=",
  shippedAt: new Date("2026-09-02T15:40:00Z"),
  parcels: [
    { trackingNumber: "NW1029384", weightGrams: 2_300 },
    { trackingNumber: "NW1029385", weightGrams: 850 },
  ],
};
console.log(packingSlip(shipment, "Reno DC"));
```

Keeping the refactoring and the fix in separate commits matters. The first commit is provably behavior-preserving: the tests did not change. The second changes behavior on purpose, and the test changes in it document exactly what changed.

## When to use

- **When the same statements accompany every call to a function.** Fold them in so they live in one place.
- **When callers must remember an extra step to use a function correctly.** Moving the step inside makes the correct usage the only usage.
- **When a change to the shared statements keeps touching several files.** Consolidate them before the next change.
- **When you are about to fix a bug in repeated code.** Move the copies into one place first, then fix it once.
- **When the function's name already describes the larger behavior.** The moved statements finish what the name promised.

## When to not use

- **When only some callers run the statements.** Moving them in forces the others to work around them, usually with a flag. Keep them outside, or create a second function that combines the call and the statements for the callers that want both.
- **When the statements look alike but mean different things.** Textual similarity is not duplication. If two callers might reasonably diverge later, leave them separate.
- **When the statements belong to a different level of abstraction.** A low-level formatting function should not start writing audit logs because every current caller happens to log afterward. Extract a higher-level function that does both instead.
- **When the target function is a stable, shared utility.** Moving application-specific statements into a widely used library function couples every other user of that library to your concern.
- **When the statements have side effects whose timing matters to callers.** If a caller relies on, say, the log line being written after its own transaction commits, moving the line into the function changes that ordering.

## Inverse refactoring

[Move Statements to Callers](../move-statements-to-callers/) is the exact inverse. Use it when a function's callers start needing different variations of some of the statements inside it. The two often alternate over a codebase's life: behavior moves into a function when it becomes common, and moves back out when it stops being common.

## Related patterns

- [Move Statements to Callers](../move-statements-to-callers/): the inverse, for when shared behavior starts to vary between callers.
- [Extract Function](../extract-function/): creates a new function around a fragment; this refactoring uses it as an intermediate step.
- [Inline Function](../inline-function/): folds the original function into the new one during the mechanics.
- [Slide Statements](../slide-statements/): gets the repeated statements next to the call before you move them.
- [Change Function Declaration](../change-function-declaration/): gives the combined function back its original name, or a better one.
- [Duplicated Code](../duplicated-code/): the smell this refactoring removes when the duplication sits around a call.
- [Replace Inline Code with Function Call](../replace-inline-code-with-function-call/): handles duplication of a function's body elsewhere, rather than duplication around its calls.
- [Shotgun Surgery](../shotgun-surgery/): repeated call-site code is one cause of edits that touch many files.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Move Statements into Function and its inverse appear in the chapter on moving features. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Move Statements into Function", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/moveStatementsIntoFunction.html>
- Martin Fowler, "Changes for the 2nd Edition of Refactoring", martinfowler.com. Lists the refactorings that were new in the second edition. <https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Andrew Hunt and David Thomas, *The Pragmatic Programmer: Your Journey to Mastery*, 20th Anniversary edition, Addison-Wesley, 2019. The DRY principle, which this refactoring applies to code around a call.
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007. Discusses keeping logic and the data it works on together, and the cost of repeated code.
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Techniques for getting call sites under test before consolidating them.
- Wikipedia, "Don't repeat yourself". <https://en.wikipedia.org/wiki/Don%27t_repeat_yourself>
