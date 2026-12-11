---
title: Typestate
slug: typestate
category: functional
kind: pattern
summary: Track an object's protocol state in its static type, so calling an operation in the wrong state is a compile error rather than a run-time failure.
aliases:
  - Typestate Pattern
  - Typestate-Oriented Programming
tags:
  - type-driven-design
  - protocols
  - state-machines
  - correctness
related:
  - make-illegal-states-unrepresentable
  - state
  - finite-state-machine
  - builder
  - parse-dont-validate
  - resource-acquisition-is-initialization
  - branded-type
---

# Typestate

## Summary

Many objects follow a protocol: a file must be opened before it is read and must not be read after it is closed; a payment must be authorized before it is captured. Typestate makes the current protocol state part of the object's type and gives each operation a signature that accepts only the right state and returns the next one. Calling `capture()` on a payment that was never authorized then fails to compile, instead of throwing in production.

## Also known as

Typestate pattern, typestate-oriented programming (the language-design approach of Aldrich and colleagues, where states are first-class). The underlying analysis is called [typestate analysis](https://en.wikipedia.org/wiki/Typestate_analysis).

## Intent

Encode a [finite-state machine](../finite-state-machine/) of allowed operations in the type system so that the compiler, not run-time checks, rejects operation sequences that violate the protocol.

## Problem

A checkout service integrates with a card processor whose protocol has four steps: create a payment, authorize it (reserve funds on the card), then either capture it (take the money) or void it (release the hold). Captured payments can be refunded; voided ones cannot. The first implementation is a single class:

- `capture()`, `void()`, and `refund()` each begin with `if (this.status !== "authorized") throw ...`.
- A late-night fix in the order-cancellation flow calls `refund()` on a payment that was only authorized. The check throws, the cancellation job crashes, and the hold sits on the customer's card for seven days.
- Code review cannot easily spot the bug, because `payment.refund()` looks just as valid as `payment.void()` at the call site. Only the run-time status, unknown to the reader, decides which one is legal.

The protocol is known, finite, and small. Yet nothing in the code's types reflects it, so the compiler cannot help.

## Context and forces

- **Protocols are everywhere.** Connections, files, transactions, builders, payments, and hardware peripherals all have orderings of legal operations.
- **Run-time checks catch errors late.** A thrown "invalid state" error in production is often the first sign of a sequencing bug.
- **The compiler sees call sites.** If states are types, every misuse is visible during the build.
- **Aliasing undermines static state.** If two references point to the same object and one advances its state, the other's static type is now a lie. Languages with ownership (Rust) or linear types handle this; TypeScript does not.
- **State often depends on run-time data.** Whether authorization succeeded is only known after a network call, so code must branch and the static state must follow the branch.
- **Ergonomics.** Encoding states in types adds generic parameters and more types to understand.

## Solution

Represent each protocol state as a distinct type, either separate classes or a single generic class with a state type parameter. Then:

1. Give each operation a signature that only exists on (or only accepts) the states where it is legal.
2. Have state-changing operations *return a new value* typed with the next state, instead of mutating the receiver.
3. Where the next state depends on a run-time outcome, return a union of possible next states and let the caller narrow it.
4. Make constructors private so the only way to obtain a value in a given state is through the legal transitions.

The participants are:

- **State markers**: types that name the states (`"created"`, `"authorized"`, `"captured"`, `"voided"`).
- **Stateful handle**: the object parameterized by its state, such as `Payment<S>`.
- **Transitions**: methods or functions typed `Payment<A> -> Payment<B>`.
- **Client code**: which can only express legal sequences.

Typestate differs from the [State](../state/) pattern, which also models protocol states but dispatches on them at run time: the object changes behavior internally, and illegal calls are handled by the state object (often by throwing). Typestate moves that knowledge into the type checker. It also differs from [Make Illegal States Unrepresentable](../make-illegal-states-unrepresentable/), which constrains which *data* can exist; typestate constrains which *operations* can be called in which order.

## Structure

```mermaid
stateDiagram-v2
    [*] --> Created: Payment.create()
    Created --> Authorized: authorize() succeeds
    Created --> Declined: authorize() declined
    Authorized --> Captured: capture()
    Authorized --> Voided: void()
    Captured --> Refunded: refund()
    Declined --> [*]
    Voided --> [*]
    Refunded --> [*]
```

Each box is a type. Each arrow is a method that exists only on the source type and returns the target type. `authorize()` has two possible targets, so it returns a union, and the caller must check which one it got before calling anything else. There is no arrow from `Authorized` to `Refunded`, so there is no `refund()` on an authorized payment, and the late-night bug from the problem statement cannot be written.

## Example

This TypeScript version uses one generic class with a phantom-like state parameter that is also stored in a field, so states are structurally distinct. Methods declare a `this` parameter to restrict which states may call them.

```typescript
type PaymentState = "created" | "authorized" | "declined" | "captured" | "voided" | "refunded";

interface CardProcessor {
  authorize(paymentId: string, amountCents: number, cardToken: string): Promise<{ approved: boolean; authCode?: string; reason?: string }>;
  capture(paymentId: string, authCode: string, amountCents: number): Promise<void>;
  release(paymentId: string, authCode: string): Promise<void>;
  refund(paymentId: string, amountCents: number): Promise<void>;
}

interface PaymentData {
  readonly id: string;
  readonly orderId: string;
  readonly amountCents: number;
  readonly authCode?: string;
  readonly declineReason?: string;
}

export class Payment<S extends PaymentState> {
  private constructor(
    readonly state: S,
    readonly data: PaymentData,
    private readonly processor: CardProcessor,
  ) {}

  static create(processor: CardProcessor, orderId: string, amountCents: number): Payment<"created"> {
    return new Payment("created", { id: crypto.randomUUID(), orderId, amountCents }, processor);
  }

  async authorize(
    this: Payment<"created">,
    cardToken: string,
  ): Promise<Payment<"authorized"> | Payment<"declined">> {
    const result = await this.processor.authorize(this.data.id, this.data.amountCents, cardToken);
    return result.approved && result.authCode
      ? new Payment("authorized", { ...this.data, authCode: result.authCode }, this.processor)
      : new Payment("declined", { ...this.data, declineReason: result.reason ?? "unknown" }, this.processor);
  }

  async capture(this: Payment<"authorized">): Promise<Payment<"captured">> {
    await this.processor.capture(this.data.id, this.authCode(), this.data.amountCents);
    return new Payment("captured", this.data, this.processor);
  }

  async void(this: Payment<"authorized">): Promise<Payment<"voided">> {
    await this.processor.release(this.data.id, this.authCode());
    return new Payment("voided", this.data, this.processor);
  }

  async refund(this: Payment<"captured">): Promise<Payment<"refunded">> {
    await this.processor.refund(this.data.id, this.data.amountCents);
    return new Payment("refunded", this.data, this.processor);
  }

  isAuthorized(): this is Payment<"authorized"> {
    return this.state === "authorized";
  }

  private authCode(): string {
    if (!this.data.authCode) throw new Error(`payment ${this.data.id} has no auth code`);
    return this.data.authCode;
  }
}
```

Client code reads like the protocol diagram, and the compiler rejects every arrow that is not on it.

```typescript
declare const processor: CardProcessor;
declare function shipOrder(orderId: string): Promise<boolean>;

async function checkout(orderId: string, amountCents: number, cardToken: string): Promise<string> {
  const created = Payment.create(processor, orderId, amountCents);
  const authorized = await created.authorize(cardToken);

  if (!authorized.isAuthorized()) {
    return `declined: ${authorized.data.declineReason}`;
  }

  // authorized is now Payment<"authorized">
  const shipped = await shipOrder(orderId);
  if (!shipped) {
    await authorized.void();
    return "voided: could not ship";
  }

  const captured = await authorized.capture();
  return `captured ${captured.data.id}`;
}

async function cancelAfterAuthorization(payment: Payment<"authorized">): Promise<void> {
  // await payment.refund();
  //   Error: The 'this' context of type 'Payment<"authorized">' is not assignable
  //   to method's 'this' of type 'Payment<"captured">'.
  await payment.void(); // the only legal way to release an authorized payment
}
```

The commented-out line is the bug from the problem statement. It no longer compiles, and the error message points at exactly the protocol rule that was broken.

One gap remains, and it is worth being honest about: TypeScript does not stop you from keeping the old `authorized` reference and calling `capture()` on it twice. Rust prevents that because `capture(self)` consumes the value. In TypeScript, add a run-time guard for double use (a "consumed" flag, or an idempotency key at the processor) where it matters.

## When to use

- An API has a clear, small protocol and misuse is costly: payments, database transactions, network connections, file handles, hardware drivers, cryptographic contexts.
- You publish a library and want users to discover the legal sequence through autocompletion and compile errors rather than documentation.
- Builders with required steps: a request builder that will not let you call `send()` until a URL and method are set (a typed [Builder](../builder/)).
- Your language enforces unique ownership or linear use (Rust, or languages with [substructural type systems](https://en.wikipedia.org/wiki/Substructural_type_system)), so the static state cannot be aliased away.
- Workflows where each step produces new data needed by the next, so returning a new typed value is natural anyway.

## When to not use

- The state is stored and reloaded, such as an order record in a database whose status changes over days. The type is lost at the storage boundary; use a discriminated union and [Parse, Don't Validate](../parse-dont-validate/) when you load it.
- The object is shared and mutated from many places, such as a connection pool entry. Static state per reference does not match a shared dynamic state; use the [State](../state/) pattern or a run-time [Finite-State Machine](../finite-state-machine/).
- The protocol is large or changes often. Dozens of states and transitions as types become hard to maintain.
- Most transitions depend on run-time outcomes, so nearly every call returns a union that must be narrowed. The static guarantees shrink while the ceremony grows.
- Your team or language makes the encoding obscure. A well-tested run-time check may serve better than types nobody can read.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Illegal operation sequences are compile errors | More types and generic parameters to read and maintain |
| Autocompletion shows only legal operations for the current state | Without ownership or linear types, old references can still be misused |
| No defensive "invalid state" checks in each method | State is lost when values are serialized or stored |
| The protocol is documented in signatures | Run-time branching produces unions that must be narrowed at each step |
| Refactoring the protocol surfaces every affected call site | Mutating APIs must be redesigned to return new values |

The central tension is between static certainty and dynamic reality. Typestate is strongest when the whole lifetime of the object lives inside one function or one request, so the compiler sees every step. It weakens when state crosses a boundary the type checker cannot follow: storage, network, shared references, or concurrent tasks. Use it for short-lived protocol handles, and fall back to run-time state machines for long-lived or shared entities.

## Implementation notes

- **Make states structurally distinct.** TypeScript compares types structurally, so an unused type parameter does not distinguish `Payment<"created">` from `Payment<"captured">`. Store the state in a field (as the example does) or use a [Branded Type](../branded-type/) marker.
- **Use `this` parameters or separate classes.** A `this: Payment<"authorized">` parameter restricts a method to one state. Separate classes per state are more verbose but give clearer error messages and better autocompletion.
- **Return, do not mutate.** Mutating the receiver and changing its static type is impossible in TypeScript. Return the next state as a new value.
- **Provide type guards for branching.** Methods like `isAuthorized()` let callers narrow a union of states cleanly.
- **Combine with resource management.** For handles that must be closed, pair typestate with [Resource Acquisition Is Initialization](../resource-acquisition-is-initialization/) or `using` declarations so that the final state is reached even on errors.
- **In Rust, consume `self`.** Taking `self` by value in transition methods makes the old state unusable, which closes the aliasing gap entirely.

## Known uses

- The original typestate work by Strom and Yemini added typestate checking to the NIL language at IBM Research in the 1980s.
- Rust hardware abstraction layers for microcontrollers use typestate for pins and peripherals: a pin configured as an input does not expose output methods such as `set_high()`. The Embedded Rust Book documents the technique.
- The Rust book's chapter on object-oriented design patterns shows a blog post workflow encoded as distinct types (`DraftPost`, `PendingReviewPost`, `Post`).
- The Plaid language from Carnegie Mellon University was designed around typestate-oriented programming.
- Microsoft's Fugue and Vault research projects, by DeLine and Fähndrich, checked typestate protocols for resources in C# and C-like code.

## Related patterns

- [Make Illegal States Unrepresentable](../make-illegal-states-unrepresentable/): constrains data; typestate constrains operations and their order.
- [State](../state/): the run-time object-oriented version, where the object changes its behavior as its state changes.
- [Finite-State Machine](../finite-state-machine/): the model that typestate encodes in types.
- [Builder](../builder/): a typestate builder requires mandatory steps before `build()` is available.
- [Parse, Don't Validate](../parse-dont-validate/): recovers a precise state type when loading data whose type was lost in storage.
- [Resource Acquisition Is Initialization](../resource-acquisition-is-initialization/): guarantees the final state of a resource protocol is reached.
- [Branded Type](../branded-type/): a way to make state markers structurally distinct in TypeScript.

## References and further reading

- Robert E. Strom and Shaula Yemini, "Typestate: A programming language concept for enhancing software reliability", *IEEE Transactions on Software Engineering* SE-12(1), 1986. <https://doi.org/10.1109/TSE.1986.6312929>
- Robert DeLine and Manuel Fähndrich, "Typestates for Objects", *ECOOP 2004*, Lecture Notes in Computer Science 3086, Springer, 2004.
- Jonathan Aldrich, Joshua Sunshine, Darpan Saini, and Zachary Sparks, "Typestate-oriented programming", *OOPSLA Companion (Onward!)*, ACM, 2009.
- Cliff L. Biffle, "The Typestate Pattern in Rust", cliffle.com. <https://cliffle.com/blog/rust-typestate/>
- Steve Klabnik and Carol Nichols, *The Rust Programming Language*, "Implementing an Object-Oriented Design Pattern". <https://doc.rust-lang.org/book/ch18-03-oo-design-patterns.html>
- The Rust Embedded Working Group, *The Embedded Rust Book*, "Typestate Programming". <https://docs.rust-embedded.org/book/static-guarantees/typestate-programming.html>
- Wikipedia, "Typestate analysis". <https://en.wikipedia.org/wiki/Typestate_analysis>
- Wikipedia, "Session type". <https://en.wikipedia.org/wiki/Session_type>
- TypeScript Handbook, "More on Functions" (declaring `this` in a function). <https://www.typescriptlang.org/docs/handbook/2/functions.html>
