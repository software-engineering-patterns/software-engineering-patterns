---
title: Special Case
slug: special-case
category: enterprise-application
kind: pattern
summary: Represent a particular case, such as a missing, unknown, or erased customer, with its own object that implements the same interface and supplies sensible behavior, so callers stop checking for it.
aliases: []
tags:
  - poeaa
  - polymorphism
  - null-handling
  - domain-model
related:
  - null-object
  - introduce-special-case
  - introduce-null-object
  - option-type
  - replace-conditional-with-polymorphism
  - result-type
  - domain-model
  - polymorphism-grasp
---

# Special Case

## Summary

Special Case replaces a recurring "if it is the odd one, do something else" check with an object. When a customer is missing, unknown, or erased, the lookup returns a `MissingCustomer` or `GuestCustomer` that implements the normal customer interface and answers each question with the behavior that case deserves. Callers treat every customer alike, and the knowledge about each odd case lives in one class instead of in dozens of `if` statements.

## Intent

Remove duplicated conditional logic for a particular case by giving that case its own subtype, with behavior that is correct for the case, so that callers can rely on [polymorphism](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) instead of checking.

## Problem

Picture the order pipeline of an online store. Orders reference a customer, but not every order has a usable one:

- **Guest checkouts** have no customer account at all, only an email for the receipt.
- **Erased customers** made a privacy request; their account was deleted, but their historical orders must remain for accounting.

The customer lookup returns `Customer | null`, and every consumer handles `null` in its own way:

```typescript
const customer = await customers.findById(order.customerId); // Customer | null
const name = customer ? customer.name : "Guest";
const discount = customer?.tier === "gold" ? 0.1 : 0;
const points = customer ? Math.floor(total / 100) : 0;
if (customer?.marketingOptIn) await newsletter.enroll(customer.email);
const receiptTo = customer?.email ?? order.guestEmail; // undefined for erased customers
```

The same checks appear in the checkout service, the order history page, the invoice generator, the loyalty job, and the support console. They disagree. The history page says "Guest" for erased customers, which is wrong and confuses support staff. The invoice generator forgot the check entirely and crashes on erased customers once a month. The loyalty job awards points to guests because someone wrote `customer?.points ?? 0` in one place and `customer ? ... : 0` in another. Adding a third odd case ("customer account suspended") would mean finding and editing every one of those checks.

Tony Hoare called the null reference his "billion-dollar mistake"; this is the everyday, local version of it. The [null pointer](https://en.wikipedia.org/wiki/Null_pointer) is not really the problem here. The problem is that the special case has behavior, and that behavior is being reinvented at every call site.

## Context and forces

- **The case recurs.** Many callers need to handle the same unusual situation.
- **The handling is mostly the same everywhere.** "Guests get no discount and earn no points" is a business rule, not a per-screen decision.
- **There may be several special cases**, each with different rules: a guest still has a receipt address; an erased customer does not.
- **Some callers really do need to know.** The support console must say "erased" plainly, and a few workflows must refuse to proceed.
- **Silent defaults can hide bugs.** An object that quietly answers "zero" may mask a real data problem that should have failed loudly.
- **Types should help.** In TypeScript, a nullable return type forces checks; a special case removes the need for them, which is good only if the default behavior is right.

## Solution

Create a subclass (or another implementation of the same interface) for each special case, and return an instance of it wherever the case arises instead of returning `null`, a magic value, or an error. Each special-case class answers every method with the behavior that case deserves: a display name, a zero discount, no marketing address, and so on.

The participants are:

- **Common interface**: what every customer can do, such as `displayName()`, `loyaltyDiscountRate()`, `pointsFor(total)`.
- **Normal implementation**: the real thing, such as `RegisteredCustomer`.
- **Special cases**: one class per case, such as `GuestCustomer` and `ErasedCustomer`, each with its own behavior.
- **Producer**: the repository, factory, or finder that decides which object to return. This is the one place that knows how to detect each case.

In *Patterns of Enterprise Application Architecture* (PoEAA), Fowler describes Special Case as a subclass that provides special behavior for particular cases, and he names [Null Object](../null-object/) as a special case of Special Case. The difference is worth keeping straight:

- A **Null Object** stands in for "nothing" and does nothing: a logger that discards messages, a discount that subtracts zero. There is usually one, and it is neutral.
- A **Special Case** stands in for a meaningful situation in the domain and does something specific to it. There may be several (missing, unknown, guest, erased, suspended), and each may have real behavior, such as a guest's receipt address or an erased customer's "Former customer" label.

The idea is older than objects: IEEE 754 floating-point arithmetic has its own special cases in [NaN](https://en.wikipedia.org/wiki/NaN) and the infinities: special values that flow through arithmetic without breaking it.

## Structure

```mermaid
classDiagram
    class Customer {
        <<interface>>
        +kind: string
        +displayName() string
        +loyaltyDiscountRate() number
        +pointsFor(totalCents) number
        +receiptAddress() string
        +marketingAddress() string
    }
    class RegisteredCustomer
    class GuestCustomer
    class ErasedCustomer
    class CustomerDirectory {
        +forOrder(order) Promise~Customer~
    }
    Customer <|.. RegisteredCustomer
    Customer <|.. GuestCustomer
    Customer <|.. ErasedCustomer
    CustomerDirectory ..> Customer : always returns one
```

`CustomerDirectory` is the only code that decides which case applies. It never returns `null`. Every caller works with the `Customer` interface, and each implementation answers in its own way. The `kind` property remains available for the rare caller that must distinguish cases, such as the support console.

## Example

The interface and the normal implementation:

```typescript
export interface Customer {
  readonly kind: "registered" | "guest" | "erased";
  displayName(): string;
  loyaltyDiscountRate(): number;
  pointsFor(totalCents: number): number;
  receiptAddress(): string | undefined;
  marketingAddress(): string | undefined;
}

type Tier = "standard" | "silver" | "gold";
const TIER_DISCOUNT: Record<Tier, number> = { standard: 0, silver: 0.05, gold: 0.1 };

export class RegisteredCustomer implements Customer {
  readonly kind = "registered";

  constructor(
    readonly id: string,
    private readonly name: string,
    private readonly email: string,
    private readonly tier: Tier,
    private readonly marketingOptIn: boolean,
  ) {}

  displayName(): string { return this.name; }
  loyaltyDiscountRate(): number { return TIER_DISCOUNT[this.tier]; }
  pointsFor(totalCents: number): number { return Math.floor(totalCents / 100); }
  receiptAddress(): string { return this.email; }
  marketingAddress(): string | undefined { return this.marketingOptIn ? this.email : undefined; }
}
```

Two special cases, each with its own rules. A guest still gets a receipt; an erased customer gets nothing that could identify them. The erased case has no state, so one frozen instance serves everyone.

```typescript
export class GuestCustomer implements Customer {
  readonly kind = "guest";

  constructor(private readonly checkoutEmail: string) {}

  displayName(): string { return "Guest"; }
  loyaltyDiscountRate(): number { return 0; }      // loyalty requires an account
  pointsFor(): number { return 0; }
  receiptAddress(): string { return this.checkoutEmail; }
  marketingAddress(): undefined { return undefined; } // no consent was ever given
}

export class ErasedCustomer implements Customer {
  static readonly instance: ErasedCustomer = Object.freeze(new ErasedCustomer());
  readonly kind = "erased";

  private constructor() {}

  displayName(): string { return "Former customer"; }
  loyaltyDiscountRate(): number { return 0; }
  pointsFor(): number { return 0; }
  receiptAddress(): undefined { return undefined; }
  marketingAddress(): undefined { return undefined; }
}
```

The producer is the single place that detects each case:

```typescript
export interface Order {
  id: string;
  customerId: string | null; // null for guest checkout
  guestEmail: string | null;
  subtotalCents: number;
}

interface CustomerRow { id: string; name: string; email: string; tier: Tier; marketing_opt_in: boolean }
interface CustomerStore { findRow(id: string): Promise<CustomerRow | undefined> }

export class CustomerDirectory {
  constructor(private readonly store: CustomerStore) {}

  async forOrder(order: Order): Promise<Customer> {
    if (order.customerId === null) {
      if (!order.guestEmail) throw new Error(`Guest order ${order.id} has no email; data is corrupt`);
      return new GuestCustomer(order.guestEmail);
    }
    const row = await this.store.findRow(order.customerId);
    if (!row) return ErasedCustomer.instance;
    return new RegisteredCustomer(row.id, row.name, row.email, row.tier, row.marketing_opt_in);
  }
}
```

Callers now read like the business rules they implement, with no checks for absence:

```typescript
interface Mailer { send(to: string, subject: string, body: string): Promise<void> }
interface Newsletter { enroll(email: string): Promise<void> }

interface Confirmation { greeting: string; totalCents: number; pointsEarned: number }

export async function confirmOrder(
  order: Order,
  directory: CustomerDirectory,
  mailer: Mailer,
  newsletter: Newsletter,
): Promise<Confirmation> {
  const customer = await directory.forOrder(order);

  const discountCents = Math.round(order.subtotalCents * customer.loyaltyDiscountRate());
  const totalCents = order.subtotalCents - discountCents;
  const pointsEarned = customer.pointsFor(totalCents);
  const greeting = `Thanks, ${customer.displayName()}!`;

  const receiptTo = customer.receiptAddress();
  if (receiptTo) await mailer.send(receiptTo, `Order ${order.id}`, `${greeting} Total: ${totalCents / 100}`);

  const marketingTo = customer.marketingAddress();
  if (marketingTo) await newsletter.enroll(marketingTo);

  return { greeting, totalCents, pointsEarned };
}
```

Two checks remain, on the receipt and marketing addresses, and that is honest: an address is genuinely optional data, so the method says `string | undefined` and the [Option Type](../option-type/) discipline applies. What is gone is every check that existed only to supply case-specific behavior. Adding a `SuspendedCustomer` later means one new class and one new branch in `CustomerDirectory`; `confirmOrder`, the history page, and the invoice generator do not change.

The support console, which must distinguish cases, uses `kind` with an exhaustive `switch` so the compiler flags any new case:

```typescript
function supportLabel(customer: Customer): string {
  switch (customer.kind) {
    case "registered": return customer.displayName();
    case "guest": return `Guest checkout (receipt to ${customer.receiptAddress()})`;
    case "erased": return "Account erased at customer request";
  }
}
```

## When to use

- Many callers check for the same particular case (missing, unknown, guest, default, expired) and then do the same thing.
- The case has meaningful domain behavior, such as a label, a price rule, or an eligibility decision, not just "skip".
- Several distinct special cases exist, each with its own rules, and the checks for them are spreading.
- You want to add new special cases later without touching every caller.
- A query must always return something usable, as with lookups for display or reporting where "not found" is a normal outcome.

## When to not use

- Absence is an error the caller must handle, such as a payment for a customer that should exist. Returning a harmless stand-in would hide a bug; throw, or return a [Result Type](../result-type/).
- Callers really do differ in how they treat the case. Then an [Option Type](../option-type/) (or a nullable type with strict null checks) is more honest: it forces each caller to decide.
- Only one or two call sites check for the case. A conditional is simpler than a class hierarchy.
- The "sensible default" is not sensible for every method. If half the methods of the special case throw "not supported", the abstraction is wrong.
- When the special case would need to impersonate an entity in writes, such as saving or updating it. Special cases are best for reads and decisions, not for persistence.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Removes duplicated conditionals across many callers | Can hide genuine errors behind plausible defaults |
| Case-specific behavior lives in one class per case | More classes, and callers cannot see at a glance that a case is special |
| New cases are added without editing callers | Every method on the interface needs a correct answer for every case |
| Callers read like business rules, without defensive checks | Identity and equality need care: two guests are not the same customer |
| Pairs naturally with exhaustive type checks where distinction is needed | Debugging "why is the discount zero?" means knowing a special case was returned |

The central tension is between convenience for callers and visibility of the case. A special case makes the common path clean, but by design it makes the unusual case look normal. That is exactly right when the business has a defined answer for the case (guests get no discount) and dangerous when the case signals a problem (a customer record that should exist but does not). Use Special Case where the domain itself has a name and rules for the situation, keep a `kind` or similar property for the few places that must tell cases apart, and keep returning errors or option types where absence demands a decision.

## Implementation notes

- **Detect the case in one place.** The repository, finder, or factory that creates the special case should be the only code that knows how to recognize it.
- **Give each case a domain name.** `GuestCustomer` and `ErasedCustomer` say more than `NullCustomer`. If you cannot name the case in business language, it may be a Null Object, or not a case at all.
- **Expose a discriminator sparingly.** A `kind` property (or Fowler's `isNull` or `isUnknown` query) lets the few callers that must distinguish cases do so. If most callers check it, the pattern is not helping.
- **Share stateless instances.** A special case with no fields can be a single frozen instance, as `ErasedCustomer.instance` is.
- **Be careful with equality and identity.** Special cases usually lack an id. Code that groups orders by customer must not lump all guests together as one customer.
- **Do not persist special cases as if they were entities.** Prevent a `GuestCustomer` from being passed to a save method, for example by keeping write operations on the concrete entity type only.
- **Test every method of every case.** Each special case is a full implementation of the interface; a missing or wrong default is a business bug.
- **TypeScript alternative.** With a discriminated union and exhaustive `switch`, you can keep cases as plain data and put behavior in functions. That moves the conditionals back into functions but keeps them checked by the compiler. Choose objects when behavior per case is rich and grows; choose a union when cases are few and stable.
- **Arrive by refactoring.** [Introduce Special Case](../introduce-special-case/) (Fowler's *Refactoring*, second edition) and [Introduce Null Object](../introduce-null-object/) describe the stepwise route from scattered checks to the pattern, which is a targeted use of [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/).

## Known uses

- Django's authentication framework sets `request.user` to an `AnonymousUser` object when no one is logged in. It implements the user interface with special behavior (for example, `is_authenticated` is false and it has no permissions), so views do not need to check for a missing user.
- Spring Security can populate the security context with an anonymous authentication token for unauthenticated requests, so security code always has an authentication object to inspect.
- IEEE 754 floating-point arithmetic defines NaN and positive and negative infinity as special values that propagate through calculations instead of halting them.
- Java's `Collections.emptyList()` and similar methods return shared, immutable empty collections, so callers can iterate without checking for `null`.

## Related patterns

- [Null Object](../null-object/): the simplest special case, a neutral "do nothing" stand-in for absence; Special Case generalizes it to meaningful, possibly multiple, cases.
- [Introduce Special Case](../introduce-special-case/): the refactoring that replaces repeated checks with a special-case object.
- [Introduce Null Object](../introduce-null-object/): the refactoring for the null-object variant.
- [Option Type](../option-type/): the opposite choice, making absence explicit so every caller must handle it.
- [Result Type](../result-type/): use when the "special case" is really a failure the caller must react to.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): the general technique Special Case applies to one recurring condition.
- [Polymorphism](../polymorphism-grasp/): the GRASP principle of assigning varying behavior to the types that vary.
- [Domain Model](../domain-model/): special cases are most valuable in a rich domain model, where cases carry real business rules.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The original catalog entry, "Special Case". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Special Case", catalog summary on martinfowler.com. <https://martinfowler.com/eaaCatalog/specialCase.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. See "Introduce Special Case". <https://refactoring.com/catalog/introduceSpecialCase.html>
- Bobby Woolf, "Null Object", in Robert C. Martin, Dirk Riehle, and Frank Buschmann (editors), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. See "Introduce Null Object".
- Django documentation, "django.contrib.auth", including the `AnonymousUser` object. <https://docs.djangoproject.com/en/stable/ref/contrib/auth/>
- Spring Security reference, "Anonymous Authentication". <https://docs.spring.io/spring-security/reference/servlet/authentication/anonymous.html>
- Wikipedia, "Null object pattern". <https://en.wikipedia.org/wiki/Null_object_pattern>
