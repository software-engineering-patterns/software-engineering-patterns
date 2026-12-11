---
title: Null Object
slug: null-object
category: object-oriented-design
kind: pattern
summary: Represent the absence of a collaborator with an object that implements the expected interface and does nothing, so callers never have to check for null.
aliases:
  - Active Nothing
  - Stub (informal)
tags:
  - polymorphism
  - null-safety
  - behavioral
  - simplification
related:
  - special-case
  - introduce-null-object
  - strategy
  - option-type
  - singleton
  - fallback
  - dependency-injection
  - replace-conditional-with-polymorphism
---

# Null Object

## Summary

A Null Object is an implementation of an interface whose methods do nothing, or return neutral values, so it can stand in wherever a real collaborator is missing. Instead of storing `null` and wrapping every use in `if (x)`, you store a `NoDiscount` or a `SilentLogger` and call it like any other implementation. The conditionals disappear because [polymorphism](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) answers the question "is there one?" for you.

## Also known as

Active Nothing, a name that appears in some pattern literature for the same idea. People sometimes call null objects "stubs", but in testing vocabulary a [Test Double](../test-double/) is a separate idea.

## Intent

Provide a surrogate for a missing object that has the same interface and deliberately neutral behavior, so clients can treat "absent" and "present" uniformly.

## Problem

Your checkout computes a total from a cart, an optional promotion, an optional loyalty account, and an optional audit log. Guests have no loyalty account, most carts have no promotion, and the audit log is only enabled for some merchants. Every one of those "optional" collaborators is `null` when absent:

```typescript
function total(cart: Cart, promo: Promotion | null, loyalty: LoyaltyAccount | null, audit: AuditLog | null): number {
  let amount = cart.subtotalCents;
  if (promo) amount -= promo.discountFor(cart);
  if (loyalty && loyalty.tier !== "none") amount -= loyalty.redeemablePoints() / 10;
  if (audit) audit.record("total", { amount });
  if (loyalty) loyalty.accruePoints(amount);
  return amount;
}
```

Five checks in eight lines, and the same checks are repeated in the receipt renderer, the order confirmation email, and the refund flow. Last month someone forgot one: a guest refund called `loyalty.reversePoints()` on `null` and threw in production. Tony Hoare called the null reference his "billion-dollar mistake"; this is a small installment of it. The rule "no promotion means no discount" is a business rule, and it is scattered across every call site as a `null` check.

## Context and forces

- **The collaborator is legitimately optional.** Guests have no loyalty account. That is a normal state, not an error.
- **"Absent" has an obvious neutral behavior.** No promotion means zero discount; no audit log means record nothing.
- **Many call sites use the collaborator.** Every one of them repeats the same check, and any one of them can forget it.
- **Clients should not need to know.** The checkout flow cares about the discount amount, not about whether a promotion object exists.
- **Some absences are real errors.** A missing payment method is not a "do nothing" situation; hiding it would charge nobody and ship the goods.
- **Silent behavior can mask bugs.** If wiring forgets to supply the real logger, a null logger will quietly swallow everything.

## Solution

Define the interface clients use. Add one more implementation, the null object, whose methods do the neutral thing: return zero, an empty list, `false`, the input unchanged, or nothing at all. Wherever the collaborator would be `null`, supply the null object instead. Clients call methods unconditionally.

The participants are:

- **Abstract object**: the interface, such as `Promotion`.
- **Real objects**: the meaningful implementations, such as `PercentOff`.
- **Null object**: the do-nothing implementation, such as `NoPromotion`. It is stateless, so one shared instance is enough (often a [Singleton](../singleton/) or a module constant).
- **Client**: code that uses the interface without checking for absence.

The pattern is a targeted use of [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/), and the refactoring that introduces it is [Introduce Null Object](../introduce-null-object/).

Null Object is a special case of Martin Fowler's [Special Case](../special-case/) pattern. A Special Case object represents any exceptional situation with its own behavior: an `UnknownCustomer` that has the display name "Occupant", or a `MissingAddress` that blocks shipping. A Null Object is the narrowest kind, where the special behavior is "do nothing". If your stand-in needs non-neutral behavior, you are writing a Special Case.

## Structure

```mermaid
classDiagram
    class Checkout {
        +total(cart, promotion, loyalty, audit) Receipt
    }
    class Promotion {
        <<interface>>
        +discountFor(cart) number
        +describe() string
    }
    class PercentOff {
        +discountFor(cart) number
        +describe() string
    }
    class NoPromotion {
        +discountFor(cart) number
        +describe() string
    }
    Checkout --> Promotion
    Promotion <|.. PercentOff
    Promotion <|.. NoPromotion
```

`Checkout` depends only on `Promotion`. When the shopper entered a code, it receives a `PercentOff`; when they did not, it receives `NoPromotion`, which returns a zero discount and an empty description. `Checkout` never asks which one it has. The same shape repeats for the loyalty account and the audit log.

## Example

Define the interfaces with neutral outcomes in mind, then write one null implementation for each.

```typescript
interface Cart { id: string; subtotalCents: number; customerId?: string }

interface Promotion {
  discountFor(cart: Cart): number;
  describe(): string;
}

interface LoyaltyAccount {
  redeemableCents(): number;
  accrue(spentCents: number): Promise<void>;
  reverse(refundedCents: number): Promise<void>;
}

interface AuditLog {
  record(event: string, data: Record<string, unknown>): void;
}

// Real implementations
class PercentOff implements Promotion {
  constructor(private readonly code: string, private readonly percent: number, private readonly capCents: number) {}
  discountFor(cart: Cart): number {
    return Math.min(Math.round(cart.subtotalCents * this.percent / 100), this.capCents);
  }
  describe(): string { return `${this.code}: ${this.percent}% off`; }
}

// Null objects: neutral behavior, no state, one shared instance each.
export const NoPromotion: Promotion = Object.freeze({
  discountFor: () => 0,
  describe: () => "",
});

export const NoLoyalty: LoyaltyAccount = Object.freeze({
  redeemableCents: () => 0,
  accrue: async () => {},
  reverse: async () => {},
});

export const NoAudit: AuditLog = Object.freeze({ record: () => {} });
```

The client has no `null` checks. It reads as the business rule it implements:

```typescript
interface Receipt { lines: string[]; totalCents: number }

class Checkout {
  constructor(private readonly audit: AuditLog = NoAudit) {}

  async total(cart: Cart, promotion: Promotion, loyalty: LoyaltyAccount): Promise<Receipt> {
    const discount = promotion.discountFor(cart);
    const redeemed = Math.min(loyalty.redeemableCents(), cart.subtotalCents - discount);
    const totalCents = cart.subtotalCents - discount - redeemed;

    await loyalty.accrue(totalCents);
    this.audit.record("checkout.total", { cartId: cart.id, discount, redeemed, totalCents });

    const lines = [promotion.describe(), redeemed > 0 ? `Points: -${redeemed}` : ""].filter(Boolean);
    return { lines, totalCents };
  }
}
```

The decision about absence moves to the edge, where data is loaded. That is the only place that knows whether a promotion code was entered or the shopper is a guest:

```typescript
interface PromotionStore { byCode(code: string): Promise<Promotion | undefined> }
interface LoyaltyStore { forCustomer(customerId: string): Promise<LoyaltyAccount | undefined> }

async function resolvePromotion(store: PromotionStore, code: string | undefined): Promise<Promotion> {
  if (!code) return NoPromotion;
  return (await store.byCode(code)) ?? NoPromotion;
}

async function resolveLoyalty(store: LoyaltyStore, customerId: string | undefined): Promise<LoyaltyAccount> {
  if (!customerId) return NoLoyalty;
  return (await store.forCustomer(customerId)) ?? NoLoyalty;
}

declare const promotions: PromotionStore;
declare const loyaltyAccounts: LoyaltyStore;

const guestCart: Cart = { id: "c-981", subtotalCents: 8_400 };
const receipt = await new Checkout().total(
  guestCart,
  await resolvePromotion(promotions, undefined),
  await resolveLoyalty(loyaltyAccounts, guestCart.customerId),
);
console.log(receipt); // { lines: [], totalCents: 8400 }
```

The refund flow that crashed now calls `loyalty.reverse(amount)` unconditionally, and for guests it does nothing. Note that `resolvePromotion` maps an unknown code to `NoPromotion`. That is a product decision: if the shopper should be told their code is invalid, the null object is the wrong tool there, and the function should return a result the UI can act on.

## When to use

- A collaborator is optional in normal operation and "absent" has an obvious neutral behavior (no discount, no logging, no notifications, an empty list).
- The same `null` check is repeated at many call sites for one collaborator.
- You want an optional constructor dependency with a safe default, such as a logger or metrics sink that defaults to doing nothing.
- A [Strategy](../strategy/) needs a "do nothing" variant (no compression, no retry, no rate limit).
- You are composing objects in a tree or chain and need a terminator that safely ends recursion (an empty node, an end-of-chain handler).

## When to not use

- Absence is an error the caller must handle. A missing payment method or a missing required configuration value should fail loudly; see [Fail Fast](../fail-fast/).
- Callers need to know whether the real thing exists and behave differently. If you find `if (promo === NoPromotion)` sprinkled around, you have reintroduced the check with extra steps. Use an [Option Type](../option-type/) so the type system forces explicit handling.
- The interface has methods that return data with no meaningful neutral value (a `customerName()`, a `shippingAddress()`). Any fake value is a lie that will reach a user. A [Special Case](../special-case/) with explicit behavior, or an explicit absence type, is better.
- You need a fallback that does something useful when the real service fails, such as serving cached data. That is a [Fallback](../fallback/), not a null object.
- The language already gives you concise, checked optionality and there are only one or two call sites. `promo?.discountFor(cart) ?? 0` is fine at one call site.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Removes repeated `null` checks and the crashes from forgotten ones | Can hide real errors, such as a dependency that was supposed to be wired but was not |
| Client code reads as the business rule, without defensive branches | One more class per interface, and it must be kept in sync as the interface grows |
| Neutral behavior is defined once, next to the interface | "Neutral" is not always obvious; a wrong default spreads silently |
| Stateless null objects can be shared freely as singletons | Callers lose the ability to distinguish absent from present without leaking the abstraction |
| Works well as a default for optional dependencies | Debugging can be confusing when nothing happens and nothing fails |

The central tension is between simplicity and visibility. A null object makes the common "nothing to do" path disappear from the client, which is exactly right when absence is normal and harmless. The same disappearance is dangerous when absence signals a mistake, because the program keeps running and does nothing. Use null objects for genuinely optional collaborators with an unarguable neutral behavior, and use explicit absence types or exceptions wherever the caller must notice.

## Implementation notes

- **Make null objects stateless and shared.** One frozen instance per interface is enough. Export it as a constant rather than constructing new ones.
- **Keep the null object next to the interface.** When someone adds a method to `Promotion`, the compiler will flag `NoPromotion` in the same file, and the author will decide its neutral behavior deliberately.
- **Resolve absence at the boundary.** Convert `undefined` from a database lookup or an optional input into the null object at the point where data enters the domain. Do not let `null` and the null object coexist in the same field.
- **Return neutral, not fake.** Zero, empty collections, and no-ops are neutral. A placeholder string like "N/A" in a data field is a [Special Case](../special-case/) and should be named and tested as one.
- **Log sparingly if you must.** A null object that logs every call defeats its purpose. If silent wiring mistakes worry you, assert in the composition root that production wiring does not use the null implementation.
- **Do not overuse identity checks.** Comparing against the null object to branch is a sign that callers need to know about absence; switch to an [Option Type](../option-type/) or a richer Special Case.
- **Test the neutral behavior.** One small test per null object proves it really does nothing and returns the documented neutral values.

## Known uses

- .NET's `Microsoft.Extensions.Logging.Abstractions` package provides `NullLogger` and `NullLoggerFactory`, used as defaults when no logging is configured.
- Java 11 added `OutputStream.nullOutputStream()`, `InputStream.nullInputStream()`, and `Writer.nullWriter()`.
- Go's `io.Discard` is a writer on which all writes succeed and do nothing.
- Java's `Collections.emptyList()` and similar empty collections are null objects for collections: iteration simply does nothing.
- SLF4J ships a no-operation logger binding that discards all log output when no real binding is present.
- Unix's `/dev/null` is the file-system version of the same idea.

## Related patterns

- [Special Case](../special-case/): the general pattern; a Null Object is the Special Case whose behavior is "do nothing".
- [Introduce Null Object](../introduce-null-object/): the refactoring that replaces repeated null checks with this pattern.
- [Strategy](../strategy/): a null object is often the "no-op" strategy.
- [Option Type](../option-type/): the opposite approach; it makes absence explicit and forces the caller to handle it.
- [Singleton](../singleton/): stateless null objects are naturally shared single instances.
- [Fallback](../fallback/): substitutes useful alternative behavior on failure, rather than neutral behavior for absence.
- [Dependency Injection](../dependency-injection/): null objects make good defaults for optional injected dependencies.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): the general technique the pattern applies to null checks.

## References and further reading

- Bobby Woolf, "Null Object", in Robert C. Martin, Dirk Riehle, and Frank Buschmann (eds.), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998. The original pattern description.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, "Special Case". <https://martinfowler.com/eaaCatalog/specialCase.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. See "Introduce Special Case" (called "Introduce Null Object" in the first edition). <https://refactoring.com/catalog/introduceSpecialCase.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. See "Introduce Null Object".
- Tony Hoare, "Null References: The Billion Dollar Mistake", talk at QCon London, 2009. <https://www.infoq.com/presentations/Null-References-The-Billion-Dollar-Mistake-Tony-Hoare/>
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. Includes a chapter on Null Object.
- Wikipedia, "Null object pattern". <https://en.wikipedia.org/wiki/Null_object_pattern>
- Refactoring.Guru, "Introduce Null Object". <https://refactoring.guru/introduce-null-object>
