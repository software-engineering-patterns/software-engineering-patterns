---
title: Stringly Typed
slug: stringly-typed
category: anti-patterns
kind: anti-pattern
summary: Values that have structure, rules, or a fixed set of options are passed around as plain strings, so the type system cannot catch mistakes and every consumer must parse and validate them again.
aliases:
  - Stringly-typed code
  - String typing
  - Magic strings
tags:
  - type-safety
  - domain-modeling
  - typescript
  - maintainability
related:
  - primitive-obsession
  - value-object
  - branded-type
  - parse-dont-validate
  - algebraic-data-type
  - replace-primitive-with-object
  - smart-constructor
  - magic-number
---

# Stringly Typed

## Summary

Stringly typed code uses `string` where a more specific type belongs: order statuses, currency codes, identifiers, dates, money amounts, event names, configuration keys, even lists encoded as comma-separated text. Every one of these has rules (a fixed set of values, a format, a meaning that differs from other strings), but as plain strings they are interchangeable in the eyes of the compiler. Typos compile, arguments swap silently, and parsing and validation code is duplicated at every place the value is used.

## Also known as

The term is a pun on "strongly typed" (see [strong and weak typing](https://en.wikipedia.org/wiki/Strong_and_weak_typing)). Jeff Atwood included "Stringly Typed" in his 2012 Coding Horror post "New Programming Jargon", a list of community-contributed terms from the Stack Exchange network, crediting Mark Simpson for the entry. A closely related idea is the [magic string](https://en.wikipedia.org/wiki/Magic_string): a literal with special meaning scattered through code, the string counterpart of a [Magic Number](../magic-number/).

## Symptoms

- **Functions whose parameters are all strings.** `createShipment(orderId: string, carrier: string, service: string, weight: string, shipDate: string)`.
- **The same literal typed in many places.** `"pending_payment"` appears in twenty files, and one of them says `"pending-payment"`.
- **Parsing at every use.** `parseFloat(order.total)`, `new Date(sub.renewsAt)`, `tags.split(",")` repeated in each consumer.
- **Encoded structure inside strings.** `"US:CA:94107"` for an address key, `"admin|billing|support"` for roles, `"2026-Q4"` that someone splits on a hyphen.
- **Swapped-argument bugs.** A customer ID passed where an order ID was expected, caught only in production because both are `string`.
- **Switches on strings with a default branch that hides typos.** `switch (event.type)` with a `default: break;` that silently ignores `"order.shiped"`.
- **Dictionaries used as objects.** `Record<string, string>` for data with a known shape, read with `settings["retryCount"]`.

## Causes

- **Strings are the lowest common denominator.** HTTP, JSON (JavaScript Object Notation), CSV, environment variables, and database columns all hand you strings, and the path of least resistance is to keep them as strings.
- **Types feel like ceremony.** Declaring a union or a value object for "just a status" seems like overkill at the time.
- **Late discovery of structure.** A field starts as free text, then gains rules ("must be one of these five"), and nobody revisits its type.
- **Serialization formats leaking inward.** The JSON payload's shape becomes the domain model's shape.
- **Dynamic-language habits.** In languages without static types, strings for everything cost less, and the habit carries into TypeScript.
- **Flexibility as a goal.** "We might need new statuses later, so let's keep it a string" trades known safety for speculative flexibility.

## Consequences

- **Mistakes compile.** A misspelled status, a swapped ID, or a lowercase currency code passes type checking and fails at runtime, or worse, does not fail and stores bad data.
- **Validation is duplicated and inconsistent.** Every consumer checks (or forgets to check) the format, and the checks drift apart.
- **Refactoring is search and replace.** Renaming a status means grepping for a literal and hoping you found every variant, including ones built by concatenation.
- **Lost IDE (integrated development environment) support.** No autocompletion, no "find all references", no exhaustiveness checks.
- **Precision and locale bugs.** Money as `"19.99"` goes through `parseFloat`, picks up floating-point rounding, and breaks again in a locale that writes `"19,99"`.
- **Security holes.** Strings that carry structure, such as SQL fragments, file paths, or HTML, invite injection when they are concatenated instead of built from typed parts.

## Example

A fulfillment service creates shipments and reacts to order events. Everything is a string.

```typescript
interface Shipment {
  orderId: string;
  carrier: string; // "ups" | "fedex" | "usps" ... by convention
  service: string; // "ground" | "2day" | "overnight"
  weightKg: string;
  shipDate: string; // "YYYY-MM-DD", hopefully
  status: string;
}

declare const db: { insertShipment(s: Shipment): Promise<void>; customerForOrder(orderId: string): Promise<string> };
declare const notify: (customerId: string, template: string) => Promise<void>;

export async function createShipment(orderId: string, customerId: string, carrier: string, service: string, weight: string, shipDate: string) {
  if (!["ups", "fedex", "usps"].includes(carrier.toLowerCase())) throw new Error("bad carrier");
  const kg = parseFloat(weight);
  if (Number.isNaN(kg)) throw new Error("bad weight");
  await db.insertShipment({ orderId, carrier: carrier.toLowerCase(), service, weightKg: String(kg), shipDate, status: "created" });
  await notify(customerId, "shipment_created");
}

export async function onOrderEvent(event: { type: string; orderId: string }) {
  switch (event.type) {
    case "order.paid":
      // Arguments in the wrong order: customer ID and order ID are both strings.
      await createShipment(await db.customerForOrder(event.orderId), event.orderId, "UPS", "2-day", "1.5", "12/11/2026");
      break;
    case "order.canceld": // typo: never matches
      break;
    default:
      break;
  }
}
```

This compiles without a warning, and it contains four bugs. The customer and order IDs are swapped. The service `"2-day"` does not match the `"2day"` the carrier integration expects. The date is in US month/day format, not the ISO 8601 format the database column assumes. And canceled orders are never handled, because `"order.canceld"` never matches the real event type. Each bug will be found by a customer.

## Refactored solution

Give each concept a type that encodes its rules, and convert strings into those types once, at the edge of the system. Inside, code works only with the precise types. This is [Parse, Don't Validate](../parse-dont-validate/) applied to everyday values.

**Closed sets become literal unions.** TypeScript string literal unions keep the wire format readable while giving you autocompletion and exhaustiveness checks.

**Identifiers become branded types.** A [Branded Type](../branded-type/) adds a compile-time tag to a string, so `OrderId` and `CustomerId` cannot be swapped, at no runtime cost.

**Structured values become objects.** Weights, dates, and money become [Value Objects](../value-object/) or proper built-in types, created through a [Smart Constructor](../smart-constructor/) that rejects invalid input.

**Event types become a discriminated union**, an [Algebraic Data Type](../algebraic-data-type/), so the compiler knows every case.

```typescript
type Brand<T, B extends string> = T & { readonly __brand: B };
export type OrderId = Brand<string, "OrderId">;
export type CustomerId = Brand<string, "CustomerId">;

export const carriers = ["ups", "fedex", "usps"] as const;
export type Carrier = (typeof carriers)[number];
export type ServiceLevel = "ground" | "two-day" | "overnight";

export interface Weight { readonly grams: number }
export type IsoDate = Brand<string, "IsoDate">; // YYYY-MM-DD

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

export function parseCarrier(raw: string): ParseResult<Carrier> {
  const v = raw.trim().toLowerCase();
  return (carriers as readonly string[]).includes(v) ? { ok: true, value: v as Carrier } : { ok: false, error: `unknown carrier "${raw}"` };
}

export function parseWeightKg(raw: string): ParseResult<Weight> {
  const kg = Number(raw);
  return Number.isFinite(kg) && kg > 0 ? { ok: true, value: { grams: Math.round(kg * 1000) } } : { ok: false, error: `invalid weight "${raw}"` };
}

export function parseIsoDate(raw: string): ParseResult<IsoDate> {
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(raw) && !Number.isNaN(Date.parse(raw));
  return valid ? { ok: true, value: raw as IsoDate } : { ok: false, error: `expected YYYY-MM-DD, got "${raw}"` };
}

type ShipmentStatus = "created" | "label-printed" | "in-transit" | "delivered";
interface Shipment { orderId: OrderId; carrier: Carrier; service: ServiceLevel; weight: Weight; shipDate: IsoDate; status: ShipmentStatus }

declare const db: { insertShipment(s: Shipment): Promise<void>; customerForOrder(id: OrderId): Promise<CustomerId>; cancelShipments(id: OrderId): Promise<void> };
type NotificationTemplate = "shipment-created" | "shipment-canceled";
declare const notify: (customerId: CustomerId, template: NotificationTemplate) => Promise<void>;

export async function createShipment(orderId: OrderId, customerId: CustomerId, carrier: Carrier, service: ServiceLevel, weight: Weight, shipDate: IsoDate) {
  await db.insertShipment({ orderId, carrier, service, weight, shipDate, status: "created" });
  await notify(customerId, "shipment-created");
}

export type OrderEvent =
  | { type: "order.paid"; orderId: OrderId; weight: Weight; shipDate: IsoDate }
  | { type: "order.canceled"; orderId: OrderId };

export async function onOrderEvent(event: OrderEvent): Promise<void> {
  switch (event.type) {
    case "order.paid": {
      const customerId = await db.customerForOrder(event.orderId);
      // Swapping orderId and customerId here is now a compile error.
      await createShipment(event.orderId, customerId, "ups", "two-day", event.weight, event.shipDate);
      return;
    }
    case "order.canceled":
      await db.cancelShipments(event.orderId);
      return;
    default: {
      const unreachable: never = event; // adding an event type without handling it fails to compile
      throw new Error(`unhandled event ${JSON.stringify(unreachable)}`);
    }
  }
}

// Usage at the boundary, where raw strings arrive from a message queue.
const weight = parseWeightKg("1.5");
const date = parseIsoDate("2026-12-11");
if (weight.ok && date.ok) {
  await onOrderEvent({ type: "order.paid", orderId: "ord_9QX2" as OrderId, weight: weight.value, shipDate: date.value });
}
```

All four bugs from the original are now compile errors or rejected at the boundary. The wire format can stay stringly (JSON has no other choice), but the strings stop at the parser. In a real service, a schema validation library at the message consumer would produce `OrderEvent` values directly.

A few choices come up when you do this in TypeScript:

- **Unions or enums?** String literal unions are erased at compile time, serialize as themselves, and work well with JSON. TypeScript `enum` declarations generate runtime objects and have some surprising behaviors, so many teams prefer a `const` array plus a derived union, as with `carriers` above, which also gives you a runtime list for validation.
- **Brands are compile-time only.** A cast such as `"ord_9QX2" as OrderId` bypasses checking, so keep casts inside parsers and test fixtures. If an identifier also has a format rule, check it in the parser before casting.
- **Runtime checks still matter.** Types disappear when the program runs. Anything arriving from outside (HTTP bodies, queue messages, environment variables, database rows) must pass through a parser, or the types are a polite fiction.
- **Keep the value object small.** A `Weight` with grams and a couple of conversion methods is enough. The goal is to make invalid values unrepresentable, not to build a units library.

Make the change incrementally. Start with the concept that causes the most bugs, often identifiers or statuses. Introduce the type, use [Replace Primitive with Object](../replace-primitive-with-object/) at one call site, then let the compiler lead you to the rest. TypeScript's [template literal types](https://www.typescriptlang.org/docs/handbook/2/template-literal-types.html) can also type structured strings, such as `` `order.${"paid" | "canceled"}` ``, when a string format is truly the right representation.

## When to use

Plain strings are a reasonable choice in a few situations:

- **Truly free-form text.** Names, descriptions, comments, and addresses as entered by users have no closed set of values. Wrapping them adds nothing.
- **At the serialization boundary.** Wire formats, database columns, and log lines are strings by nature. Keep them as strings there, and convert immediately on the way in.
- **Open-ended sets controlled by someone else.** Tags, feature-flag names from a remote service, or product attributes defined by merchants may be legitimately unbounded. Validate format, but do not pretend to know the full set.
- **Throwaway scripts.** A one-off migration that reads a CSV and writes it elsewhere does not need a domain model.
- **Interop with dynamic systems.** Some plugin or scripting interfaces exchange strings by design; contain them in an adapter.

## When to not use

- **When the value has a fixed set of options.** Statuses, roles, currencies, and event types belong in unions or enumerations.
- **When the value has a format.** Dates, emails, phone numbers, postal codes, and money need a type that guarantees validity.
- **When several string parameters sit side by side.** Identifiers that can be swapped should be distinct types.
- **When the string encodes structure.** If you split it, slice it, or regex it to get parts out, it should be an object with those parts.
- **When you switch on it.** A switch over strings deserves an exhaustive union so new cases cannot be forgotten.
- **When it flows into a query, a path, or markup.** Build these from typed parts to avoid injection.

## Related patterns

- [Primitive Obsession](../primitive-obsession/): the broader code smell of using primitives for domain concepts; stringly typed code is its most common and most extreme form.
- [Value Object](../value-object/): the classic replacement, a small immutable object that carries its own validation and behavior.
- [Branded Type](../branded-type/): a lightweight compile-time distinction for identifiers and formatted strings.
- [Parse, Don't Validate](../parse-dont-validate/): convert strings to precise types once, at the boundary.
- [Smart Constructor](../smart-constructor/): the factory function that guarantees only valid values exist.
- [Algebraic Data Type](../algebraic-data-type/): discriminated unions for events and statuses with exhaustiveness checking.
- [Replace Primitive with Object](../replace-primitive-with-object/): the refactoring that moves a string field to a proper type.
- [Magic Number](../magic-number/): the numeric sibling, unexplained literals scattered through code.

## References and further reading

- Jeff Atwood, "New Programming Jargon", Coding Horror, 2012. <https://blog.codinghorror.com/new-programming-jargon/>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Describes the Primitive Obsession smell and the Replace Primitive with Object refactoring. <https://refactoring.com/catalog/replacePrimitiveWithObject.html>
- Alexis King, "Parse, don't validate", 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. Shows how to model domains with types so invalid states cannot be represented.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. The original treatment of Value Objects.
- TypeScript Handbook, "Template Literal Types". <https://www.typescriptlang.org/docs/handbook/2/template-literal-types.html>
- TypeScript Handbook, "Narrowing", including discriminated unions and exhaustiveness checking. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, "Magic string". <https://en.wikipedia.org/wiki/Magic_string>
- Wikipedia, "Strong and weak typing". <https://en.wikipedia.org/wiki/Strong_and_weak_typing>
