---
title: Liskov Substitution Principle
slug: liskov-substitution-principle
category: principles
kind: principle
summary: A subtype must honor every promise its supertype makes, so code written against the supertype keeps working when handed any subtype.
aliases:
  - LSP
  - Substitutability
  - Behavioral subtyping
tags:
  - solid
  - subtyping
  - contracts
  - object-oriented-design
related:
  - design-by-contract
  - refused-bequest
  - composition-over-inheritance
  - open-closed-principle
  - interface-segregation-principle
  - replace-subclass-with-delegate
  - replace-superclass-with-delegate
  - null-object
---

# Liskov Substitution Principle

## Summary

The Liskov Substitution Principle (LSP) says that if code works with a type, it must keep working with every subtype of that type, without knowing which one it has. A subtype that compiles is not automatically a valid subtype: it also has to behave the way callers of the supertype were promised. When it does not, callers start checking concrete types, special cases spread, and polymorphism stops paying for itself.

## Statement

Barbara Liskov stated the idea informally in her 1987 OOPSLA keynote, "Data Abstraction and Hierarchy":

> What is wanted here is something like the following substitution property: If for each object o1 of type S there is an object o2 of type T such that for all programs P defined in terms of T, the behavior of P is unchanged when o1 is substituted for o2 then S is a subtype of T.

Liskov and Jeannette Wing made it precise in "A Behavioral Notion of Subtyping" (1994):

> Let φ(x) be a property provable about objects x of type T. Then φ(y) should be true for objects y of type S where S is a subtype of T.

Robert C. Martin's shorter engineering version is: subtypes must be substitutable for their base types. It is the "L" in SOLID.

## Origin

[Barbara Liskov](https://en.wikipedia.org/wiki/Barbara_Liskov) worked on data abstraction throughout the 1970s, including the CLU language. By the mid-1980s, object-oriented languages were using inheritance for two different purposes: sharing implementation and declaring that one type is a kind of another. Her keynote argued that these should be kept apart, and that the hierarchy is only useful for reasoning if subtypes behave like their supertypes.

The 1994 paper with Wing formalized "behave like" through specifications: preconditions, postconditions, invariants, and a new "history constraint" that limits how a subtype's state may evolve. Around the same time, Bertrand Meyer's [Design by Contract](https://en.wikipedia.org/wiki/Design_by_contract) gave practitioners matching rules for redefined methods in Eiffel. Martin brought the principle into everyday object-oriented design in a 1996 *C++ Report* article and in *Agile Software Development* (2002), where the rectangle and square example became the standard illustration. That example is a version of the [circle-ellipse problem](https://en.wikipedia.org/wiki/Circle%E2%80%93ellipse_problem).

## Explanation

[Subtyping](https://en.wikipedia.org/wiki/Subtyping) in a type checker is about signatures: does the subtype have the right methods with compatible parameter and return types? LSP is about behavior: does the subtype keep the promises that callers rely on? A type checker can verify the first and not the second.

The behavioral rules are easiest to remember as a contract between a method and its callers:

- **Preconditions cannot be strengthened.** If the supertype accepts any positive amount, the subtype cannot demand that the amount equal the full balance. Callers do not know they must satisfy the stricter rule.
- **Postconditions cannot be weakened.** If the supertype promises to return a refund identifier, the subtype cannot return `undefined` or quietly do nothing.
- **Invariants must be preserved.** If the supertype guarantees the balance is never negative, the subtype must too.
- **The history constraint.** A subtype must not allow state changes the supertype forbids. An immutable `Money` type cannot have a mutable subtype, because code that held on to a value would see it change.
- **No new surprise exceptions.** Throwing an error type the supertype never mentions is a weakened postcondition in disguise.

Signature rules follow from the same idea: parameter types may be widened (contravariance) and return types may be narrowed (covariance). See [covariance and contravariance](https://en.wikipedia.org/wiki/Covariance_and_contravariance_(computer_science)). TypeScript is lenient here: methods declared with method syntax are checked bivariantly even under `strictFunctionTypes`, so the compiler will accept some subtypes that are unsound. That makes the behavioral discipline more important, not less.

Why does this matter beyond tidiness? Because the [Open-Closed Principle](../open-closed-principle/) depends on it. A client can stay closed for modification only if every new implementation behaves as expected. As soon as one subtype misbehaves, the client grows an `instanceof` check, and every future subtype might need one too.

## Example

A payments module models the ways a customer can pay for an order. The base contract says a captured payment can be refunded in part or in full.

```typescript
interface RefundReceipt {
  refundId: string;
  amountCents: number;
}

/**
 * Contract:
 * - pre: 0 < amountCents <= capturedCents - refundedCents
 * - post: returns a receipt for exactly amountCents; refundedCents increases by amountCents
 */
abstract class CapturedPayment {
  protected refunded = 0;
  constructor(readonly orderId: string, readonly capturedCents: number) {}

  get refundedCents(): number { return this.refunded; }

  async refund(amountCents: number): Promise<RefundReceipt> {
    if (amountCents <= 0 || amountCents > this.capturedCents - this.refunded) {
      throw new RangeError(`Invalid refund amount ${amountCents}`);
    }
    const refundId = await this.issueRefund(amountCents);
    this.refunded += amountCents;
    return { refundId, amountCents };
  }

  protected abstract issueRefund(amountCents: number): Promise<string>;
}

interface CardProcessor { refund(orderId: string, amountCents: number): Promise<string> }
interface StoreCreditLedger { reverseFull(orderId: string): Promise<string> }

class CardPayment extends CapturedPayment {
  constructor(orderId: string, capturedCents: number, private readonly processor: CardProcessor) {
    super(orderId, capturedCents);
  }
  protected issueRefund(amountCents: number) { return this.processor.refund(this.orderId, amountCents); }
}

// Violates LSP: strengthens the precondition to "full amount only".
class StoreCreditPayment extends CapturedPayment {
  constructor(orderId: string, capturedCents: number, private readonly ledger: StoreCreditLedger) {
    super(orderId, capturedCents);
  }
  protected issueRefund(amountCents: number): Promise<string> {
    if (amountCents !== this.capturedCents) {
      throw new Error("Store credit can only be reversed in full");
    }
    return this.ledger.reverseFull(this.orderId);
  }
}
```

The returns service was written and tested against `CapturedPayment`. A customer returns one of three items, and the service refunds that item's price:

```typescript
async function refundReturnedItem(payment: CapturedPayment, itemPriceCents: number) {
  const receipt = await payment.refund(itemPriceCents);
  return `Refunded ${receipt.amountCents / 100} USD (ref ${receipt.refundId})`;
}
```

It works for cards and fails for store credit, at runtime, for a customer at the returns desk. The tempting fix is a type check in the returns service:

```typescript
// The smell: the client now knows about a concrete subtype.
async function refundReturnedItemPatched(payment: CapturedPayment, itemPriceCents: number) {
  if (payment instanceof StoreCreditPayment) {
    throw new Error("TODO: issue a new store credit instead"); // special case number one of many
  }
  return refundReturnedItem(payment, itemPriceCents);
}
```

That check will be copied into the cancellation flow, the chargeback flow, and the admin tool. Every new payment type must be audited against all of them. The hierarchy has stopped helping.

The real problem is that store credit was never a `CapturedPayment` in the behavioral sense. The fix is to make the contract tell the truth. Here, "refund part of a payment" and "compensate the customer" are different capabilities, and the model should say so.

```typescript
type Compensation =
  | { kind: "refunded"; refundId: string; amountCents: number }
  | { kind: "credited"; creditId: string; amountCents: number };

// The contract every payment method can actually keep.
interface PaymentMethod {
  readonly orderId: string;
  readonly capturedCents: number;
  /** pre: 0 < amountCents <= remaining. post: customer is compensated for exactly amountCents. */
  compensate(amountCents: number): Promise<Compensation>;
}

class CardPaymentMethod implements PaymentMethod {
  private refunded = 0;
  constructor(readonly orderId: string, readonly capturedCents: number, private readonly processor: CardProcessor) {}

  async compensate(amountCents: number): Promise<Compensation> {
    assertRefundable(amountCents, this.capturedCents - this.refunded);
    const refundId = await this.processor.refund(this.orderId, amountCents);
    this.refunded += amountCents;
    return { kind: "refunded", refundId, amountCents };
  }
}

interface StoreCreditIssuer { issueCredit(orderId: string, amountCents: number): Promise<string> }

class StoreCreditMethod implements PaymentMethod {
  private compensated = 0;
  constructor(readonly orderId: string, readonly capturedCents: number, private readonly credits: StoreCreditIssuer) {}

  // Same precondition, same postcondition: partial amounts are honored by issuing new credit.
  async compensate(amountCents: number): Promise<Compensation> {
    assertRefundable(amountCents, this.capturedCents - this.compensated);
    const creditId = await this.credits.issueCredit(this.orderId, amountCents);
    this.compensated += amountCents;
    return { kind: "credited", creditId, amountCents };
  }
}

function assertRefundable(amountCents: number, remainingCents: number): void {
  if (!Number.isInteger(amountCents) || amountCents <= 0 || amountCents > remainingCents) {
    throw new RangeError(`Invalid amount ${amountCents}; ${remainingCents} remaining`);
  }
}

// The client is substitutable again: no type checks.
async function compensateReturnedItem(payment: PaymentMethod, itemPriceCents: number): Promise<string> {
  const result = await payment.compensate(itemPriceCents);
  return result.kind === "refunded"
    ? `Refunded ${result.amountCents / 100} USD (ref ${result.refundId})`
    : `Issued ${result.amountCents / 100} USD store credit (ref ${result.creditId})`;
}
```

The postcondition is now "the customer is compensated for exactly this amount", which both implementations keep. The difference between them is visible in the result type, where the client can handle it explicitly, instead of hidden in an exception.

A contract test makes substitutability enforceable. Every implementation runs the same suite:

```typescript
type Factory = (capturedCents: number) => PaymentMethod;

export async function paymentMethodContract(make: Factory, assert: (ok: boolean, msg: string) => void) {
  const p = make(10_000);
  const first = await p.compensate(2_500);
  assert(first.amountCents === 2_500, "partial compensation returns the exact amount");
  await p.compensate(7_500);
  let rejected = false;
  try { await p.compensate(1); } catch (e) { rejected = e instanceof RangeError; }
  assert(rejected, "over-compensation is rejected with RangeError");
}
```

## When to use

- You are designing a class hierarchy or an interface that several implementations will share.
- Client code contains `instanceof` checks, type-code switches, or "if this is the special one" branches against a polymorphic type.
- A subclass overrides a method to throw "not supported", do nothing, or return a placeholder.
- You maintain a plugin or extension contract that third parties implement.
- You are reviewing a subclass that tightens validation, adds required setup steps, or changes when its state may be mutated.

## When to not use

- You are reusing code with no intent of substitution, for example a private helper class. Use composition, and LSP never comes up.
- A closed set of variants is better modeled as a [discriminated union](https://en.wikipedia.org/wiki/Tagged_union) that the client handles exhaustively, without a shared behavioral contract to honor.
- Test doubles that deliberately break the contract to simulate failures. They are tools for the test, not production subtypes.
- Throwaway prototypes where no client depends on the abstraction yet.

## Applying the principle

1. **Write the contract down.** For each method, note its preconditions, postconditions, invariants, and the errors it may raise. Comments, types, and [Design by Contract](../design-by-contract/) assertions all help.
2. **Review subtypes against the contract, not the signature.** Ask: does it accept everything the base accepts? Does it promise at least as much? Can its state change in ways the base forbids?
3. **Run a shared contract test suite** against every implementation, as in the example.
4. **When a subtype cannot keep the contract, change the model.** Split the interface ([Interface Segregation Principle](../interface-segregation-principle/)), widen the result type so the variation is explicit, or replace inheritance with delegation using [Replace Subclass with Delegate](../replace-subclass-with-delegate/) or [Replace Superclass with Delegate](../replace-superclass-with-delegate/).
5. **Prefer interfaces over implementation inheritance.** Inheriting code ties a subclass to details it may not be able to honor. See [Composition over Inheritance](../composition-over-inheritance/).
6. **Use a [Null Object](../null-object/) only when "do nothing" is a legitimate fulfillment of the contract**, not a way to dodge it.

## Misapplication and limits

- **Treating "is-a" in the real world as proof.** A square is a rectangle in geometry, and a mutable `Square` is not a substitutable mutable `Rectangle`, because setting the width independently is part of the rectangle's contract. Subtyping is about the promises in code, not the taxonomy of nouns.
- **Demanding identical behavior.** Subtypes are supposed to differ. A card refund and a store credit do different things. LSP requires only that they keep the promises the client depends on.
- **Contracts that are too vague.** If the base type promises nothing, every subtype trivially complies and the clients still break. Under-specified contracts are a design problem, not an LSP pass.
- **Contracts that are too strict.** A base type that promises a specific execution time or specific internal side effects leaves no room for legitimate variation.
- **Over-reliance on the compiler.** TypeScript's structural typing and method bivariance catch some signature issues and miss behavioral ones entirely.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Clients can use any implementation without special cases | Requires explicit, thought-through contracts |
| Makes the Open-Closed Principle achievable | May force redesign of an intuitive but wrong hierarchy |
| Contract tests catch broken implementations early | Some real-world variation is awkward to express in one contract |
| Removes `instanceof` checks scattered through the code | Widening result types to expose variation adds handling in clients |
| Plugins and third-party implementations become safe to accept | Behavioral rules cannot be fully checked by a type system |

The central tension is between reuse and honesty. Inheritance invites you to say "this is a kind of that" to borrow code or fit a hierarchy, and the cost appears later in clients that cannot trust the abstraction. LSP asks you to accept a smaller, truthful contract, or a different model altogether, over a convenient one that some implementations quietly break.

## Related patterns

- [Design by Contract](../design-by-contract/): supplies the preconditions, postconditions, and invariants that LSP is phrased in.
- [Refused Bequest](../refused-bequest/): the code smell of a subclass that does not want what it inherits, a frequent LSP warning sign.
- [Composition over Inheritance](../composition-over-inheritance/): avoids accidental subtyping by reusing code without claiming substitutability.
- [Open-Closed Principle](../open-closed-principle/): depends on LSP to keep clients closed.
- [Interface Segregation Principle](../interface-segregation-principle/): splitting a wide interface often removes the methods a subtype could not honor.
- [Replace Subclass with Delegate](../replace-subclass-with-delegate/) and [Replace Superclass with Delegate](../replace-superclass-with-delegate/): refactorings that undo a hierarchy that violates LSP.
- [Null Object](../null-object/): a legitimate substitute only when doing nothing satisfies the contract.

## References and further reading

- Barbara Liskov, "Data Abstraction and Hierarchy", keynote at OOPSLA '87, published in *ACM SIGPLAN Notices* 23(5), 1988. <https://doi.org/10.1145/62139.62141>
- Barbara H. Liskov and Jeannette M. Wing, "A Behavioral Notion of Subtyping", *ACM Transactions on Programming Languages and Systems* 16(6), 1994. <https://doi.org/10.1145/197320.197383>
- Bertrand Meyer, *Object-Oriented Software Construction*, 2nd edition, Prentice Hall, 1997. Covers Design by Contract and the rules for redefinition.
- Robert C. Martin, "The Liskov Substitution Principle", *C++ Report*, 1996.
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, chapter 9, "LSP: The Liskov Substitution Principle". <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Covers Refused Bequest and the delegate refactorings. <https://martinfowler.com/books/refactoring.html>
- Wikipedia, "Liskov substitution principle". <https://en.wikipedia.org/wiki/Liskov_substitution_principle>
- Wikipedia, "Circle-ellipse problem". <https://en.wikipedia.org/wiki/Circle%E2%80%93ellipse_problem>
