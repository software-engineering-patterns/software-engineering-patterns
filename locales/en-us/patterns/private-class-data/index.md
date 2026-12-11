---
title: Private Class Data
slug: private-class-data
category: object-oriented-design
kind: pattern
summary: Move a class's set-once attributes into a separate, closed data object so that even the class's own methods cannot change them after construction.
aliases: []
tags:
  - encapsulation
  - structural
  - information-hiding
  - immutability
related:
  - immutable-object
  - value-object
  - information-hiding
  - encapsulate-record
  - remove-setting-method
  - memento
  - mutable-data
---

# Private Class Data

## Summary

Private Class Data splits a class into two parts: a small data object that holds the attributes which must be fixed once the object is built, and the class itself, which holds behavior plus any state that legitimately changes. The data object exposes read access only, so after construction nobody can overwrite those attributes, including the methods of the class that owns them. It is a narrow, defensive form of [encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) aimed at write access from the inside.

## Intent

Control write access to a class's attributes, separate the data from the methods that use it, encapsulate how that data is initialized, and give you a "final after construction" guarantee in languages or code bases where the ordinary access modifiers do not provide one.

## Problem

Take a payment gateway client in an order service. It is constructed once at startup with a merchant ID, an API key, a base URL, a currency, and a per-charge limit. It also tracks a little operational state, such as the number of consecutive failures, which it uses to report health.

At first every value is a plain field on the class. Then the code base grows:

- Someone adds a `useSandbox()` method for an integration test. It reassigns `this.baseUrl`. The test passes. A month later a support script calls it in production on the shared instance, and every request in that process starts hitting the sandbox.
- A logging change does `logger.info(JSON.stringify(this))` to describe the client. The API key is a field, so it goes to the log aggregator.
- A refactoring merges two methods and an assignment to `this.maxAmountCents` slips in where a local variable was meant. The limit silently changes for every later charge.

Marking fields `private` did not help with any of these, because all three writes happen inside the class. Private access protects a class from its clients. It does not protect a class from itself, and in a long-lived class with many contributors, "itself" is a lot of code.

## Context and forces

- **Some attributes are configuration, some are state.** Identity, credentials, and limits should never change after construction. Counters, caches, and connection handles change all the time. A class that mixes both makes every field look equally writable.
- **The language may lack a per-field "final".** Older JavaScript had no private fields at all, and TypeScript's `readonly` and `private` keywords are compile-time only. Plain JavaScript callers and `as any` casts walk straight past them.
- **Initialization rules belong in one place.** Validation of the merchant ID format or the limit's range should run once, not be re-implemented by every method that might touch the value.
- **Secrets need controlled exposure.** You want the API key used, never read out and passed around, and certainly not serialized by accident.
- **Extra types cost something.** Every additional class is one more indirection for readers. A ten-line class with two fields gains nothing from being split.

## Solution

Create a separate data class that holds the attributes which must not change after construction. Its constructor takes every value, validates it, and stores it in fields that cannot be written from outside. Expose getters for values callers may read and intention-revealing methods (such as "build the authorization header") for values they should only use. Do not add setters.

The main class creates or receives one instance of the data class and keeps it in a single read-only field. Its methods read through that instance. Mutable operational state stays as ordinary fields on the main class, where its mutability is now obvious because it is the only thing that can change.

Participants:

- **Data class** (for example, `GatewayData`): owns the protected attributes, validates them at construction, and offers read-only access.
- **Main class** (for example, `PaymentGateway`): owns the behavior. It holds a reference to the data object and any genuinely mutable state.
- **Client**: constructs the main class with the initial values and uses its behavior. It never sees the data object directly.

The pattern applies [Information Hiding](../information-hiding/) one level further in: the main class depends on the data object's interface, not on raw fields it could overwrite.

## Structure

```mermaid
classDiagram
    class PaymentGateway {
        -data: GatewayData
        -consecutiveFailures: number
        +charge(request) Promise~ChargeResult~
        +healthy boolean
        +describe() object
    }
    class GatewayData {
        -merchantId: string
        -apiKey: string
        -baseUrl: URL
        -maxAmountCents: number
        +constructor(settings)
        +merchantId string
        +maxAmountCents number
        +endpoint(path) URL
        +authorizationHeader() string
        +toJSON() object
    }
    class Client
    Client --> PaymentGateway : uses
    PaymentGateway *-- GatewayData : owns, reads only
```

The client builds a `PaymentGateway` from settings. The gateway passes those settings to `GatewayData`, which validates and stores them. From then on the gateway reads through getters and helper methods. The composition arrow is one-way and read-only: there is no method on `GatewayData` that changes anything, so no code path in `PaymentGateway`, however it evolves, can alter the merchant ID or the key.

## Example

TypeScript now has runtime-private `#fields`, which close the gap that `private` leaves open. The data class uses them together with `readonly` and `Object.freeze`, so the guarantee holds at compile time and at run time.

```typescript
type Currency = "USD" | "EUR" | "GBP";

interface GatewaySettings {
  merchantId: string;
  apiKey: string;
  baseUrl: string;
  currency: Currency;
  maxAmountCents: number;
}

class GatewayData {
  readonly #merchantId: string;
  readonly #apiKey: string;
  readonly #baseUrl: URL;
  readonly #currency: Currency;
  readonly #maxAmountCents: number;

  constructor(settings: GatewaySettings) {
    if (!/^m_[a-z0-9]{8,}$/.test(settings.merchantId)) {
      throw new Error("merchantId must look like m_xxxxxxxx");
    }
    if (!Number.isInteger(settings.maxAmountCents) || settings.maxAmountCents <= 0) {
      throw new RangeError("maxAmountCents must be a positive integer");
    }
    this.#merchantId = settings.merchantId;
    this.#apiKey = settings.apiKey;
    this.#baseUrl = new URL(settings.baseUrl);
    this.#currency = settings.currency;
    this.#maxAmountCents = settings.maxAmountCents;
    Object.freeze(this);
  }

  get merchantId(): string { return this.#merchantId; }
  get currency(): Currency { return this.#currency; }
  get maxAmountCents(): number { return this.#maxAmountCents; }

  // Return a fresh URL so callers cannot mutate the stored one.
  endpoint(path: string): URL { return new URL(path, this.#baseUrl); }

  // The key is used, never handed out.
  authorizationHeader(): string { return `Bearer ${this.#apiKey}`; }

  toJSON() {
    return { merchantId: this.#merchantId, baseUrl: this.#baseUrl.href, currency: this.#currency };
  }
}
```

The main class keeps the data object in one read-only field and keeps its mutable state visibly separate:

```typescript
interface ChargeRequest { orderId: string; amountCents: number; cardToken: string }
interface ChargeResult { chargeId: string; status: "succeeded" | "declined" }

class PaymentGateway {
  readonly #data: GatewayData;
  readonly #http: typeof fetch;
  #consecutiveFailures = 0; // operational state: allowed to change

  constructor(settings: GatewaySettings, http: typeof fetch = fetch) {
    this.#data = new GatewayData(settings);
    this.#http = http;
  }

  async charge(request: ChargeRequest): Promise<ChargeResult> {
    const limit = this.#data.maxAmountCents;
    if (request.amountCents > limit) {
      throw new RangeError(`amount ${request.amountCents} exceeds limit ${limit}`);
    }
    const response = await this.#http(this.#data.endpoint("/v1/charges"), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: this.#data.authorizationHeader(),
        "idempotency-key": request.orderId,
      },
      body: JSON.stringify({
        merchant: this.#data.merchantId,
        currency: this.#data.currency,
        amount: request.amountCents,
        source: request.cardToken,
      }),
    });
    if (!response.ok) {
      this.#consecutiveFailures += 1;
      throw new Error(`charge failed with HTTP ${response.status}`);
    }
    this.#consecutiveFailures = 0;
    const body = (await response.json()) as { id: string; outcome: "succeeded" | "declined" };
    return { chargeId: body.id, status: body.outcome };
  }

  get healthy(): boolean { return this.#consecutiveFailures < 3; }

  describe() { return { ...this.#data.toJSON(), healthy: this.healthy }; }
}
```

Using it looks like any other client. The difference shows up when someone tries to do the wrong thing:

```typescript
const gateway = new PaymentGateway({
  merchantId: "m_7f3a9c21",
  apiKey: "sk_live_loaded_from_secret_store",
  baseUrl: "https://api.payments.example",
  currency: "USD",
  maxAmountCents: 500_000,
});

const result = await gateway.charge({ orderId: "ord_1042", amountCents: 12_999, cardToken: "tok_visa_4242" });
console.log(result.status);

console.log(JSON.stringify(gateway.describe()));
// {"merchantId":"m_7f3a9c21","baseUrl":"https://api.payments.example/","currency":"USD","healthy":true}

// A later "useSandbox" method has nothing to assign to:
// this.#data.baseUrl = ...  -> compile error: no setter, and #baseUrl is private to GatewayData
// this.#data = new GatewayData(...) -> compile error: #data is readonly
```

The API key never appears in serialized output, the limit cannot drift, and the only field that changes after construction is the failure counter, which is exactly what a reader expects to change.

## When to use

- A long-lived object (a client, a session, a configured service) has attributes that must stay fixed for its lifetime, and many people edit the class.
- Secrets or identifiers should be usable by the class but never exposed, reassigned, or serialized.
- You work in a language or code base without reliable per-field immutability (older JavaScript, scripting languages, code consumed by untyped callers) and need a runtime guarantee.
- The class mixes set-once configuration with frequently changing state, and you want the difference visible in the code structure.
- Validation of initial values is scattered across methods and you want it to run once, at construction.

## When to not use

- The whole object can be immutable. Make it an [Immutable Object](../immutable-object/) or a [Value Object](../value-object/) instead of splitting it.
- The class is small and owned by one person. `readonly #field` on the class itself gives the same compile-time and run-time protection without a second type.
- The values are meant to change. Hiding them behind getters only to add setters later is ceremony with no benefit.
- You only need to stop external callers from changing a record. [Encapsulate Record](../encapsulate-record/) and [Remove Setting Method](../remove-setting-method/) address that more directly.
- Performance-critical inner loops where the extra indirection and frozen objects measurably matter (rare, but profile before assuming either way).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Set-once attributes cannot be overwritten, even by the class's own methods | One more class to name, read, and keep in sync with the main class |
| Mutable state is visibly separate from configuration | Getters add boilerplate, especially for many fields |
| Validation runs once, in one constructor | The main class reads through an extra hop, which some find noisy |
| Secrets can be used without being exposed or serialized | Protection is shallow: a stored mutable object (array, Date, URL) can still be mutated unless copied |
| Works as a runtime guarantee, not only a type-checker hint | Largely redundant in languages with strong per-field final or readonly modifiers |

The central tension is between a structural guarantee and simplicity. Modern TypeScript's `readonly #field` already gives most of what this pattern was invented for, so in a small class the pattern is overkill. It earns its keep when a class is large and shared, when the set-once data is a coherent group worth naming, or when you want serialization, validation, and secret handling for that group in one place. Use it as a deliberate boundary, not as a default wrapper around every field.

## Implementation notes

- **Copy mutable inputs and outputs.** Storing a caller's array or `Date` means the caller can still change it. Copy on the way in and return copies (or read-only views) on the way out. Bloch calls these defensive copies.
- **Freeze the data object.** `Object.freeze(this)` at the end of the constructor stops property addition and reassignment at run time. It is shallow, so nested objects need their own freezing or copying.
- **Prefer intention-revealing methods over getters for sensitive values.** `authorizationHeader()` is safer than `get apiKey()`, because it limits what callers can do with the secret.
- **Control serialization.** Implement `toJSON` on the data object, and do not rely on `JSON.stringify` skipping private fields alone, since a later refactoring might convert them to public ones.
- **Know your language's tools.** In TypeScript, `private` and `readonly` vanish at run time; `#fields` do not. In Java, `final` fields give much of the guarantee without a separate class. In C#, `readonly` fields and `init`-only properties do the same.
- **Testing.** Test the data class's validation directly. Test the main class with a fake `fetch` and assert both behavior and that `describe()` and logs never contain the secret.
- **Do not confuse it with a parameter object.** A settings interface that bundles constructor arguments is about convenience; Private Class Data is about who may write afterward.

## Known uses

- The pattern is documented under this name in the SourceMaking catalog, which lists it among structural patterns with the intent "control write access to class attributes".
- JavaScript code written before private class fields commonly used closures to hold set-once data, returning an object whose methods could read but not reassign the captured values; the [module pattern](https://en.wikipedia.org/wiki/Module_pattern) is the best-known form.
- Many SDK clients separate an immutable configuration object from the client that uses it. The AWS SDK for Java 2.x, for example, builds immutable service clients through builders, so a client's region and credentials provider cannot be reassigned after construction.

## Related patterns

- [Immutable Object](../immutable-object/): makes the entire object unchangeable; Private Class Data freezes only the subset that must not change and leaves operational state mutable.
- [Value Object](../value-object/): the data class is often a value object in all but name, compared by contents and free of identity.
- [Information Hiding](../information-hiding/): the principle this pattern applies inside a single class.
- [Encapsulate Record](../encapsulate-record/): the refactoring that wraps raw data in an object with controlled access, a common first step toward this pattern.
- [Remove Setting Method](../remove-setting-method/): the refactoring that removes setters for fields that should be fixed after construction.
- [Memento](../memento/): also packages an object's state in a separate object, but to capture and restore it, not to prevent writes.
- [Mutable Data](../mutable-data/): the code smell this pattern guards against for a specific set of fields.

## References and further reading

- SourceMaking, "Private Class Data". <https://sourcemaking.com/design_patterns/private_class_data>
- David L. Parnas, "On the Criteria To Be Used in Decomposing Systems into Modules", *Communications of the ACM*, 15(12), 1972. The founding paper on information hiding. <https://doi.org/10.1145/361598.361623>
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. See "Minimize the accessibility of classes and members", "Minimize mutability", and "Make defensive copies when needed".
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. See "Encapsulate Record", "Encapsulate Variable", and "Remove Setting Method". <https://martinfowler.com/books/refactoring.html>
- MDN Web Docs, "Private elements". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_elements>
- TypeScript Handbook, "Classes", covering `readonly`, `private`, and ECMAScript private fields. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, "Encapsulation (computer programming)". <https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)>
