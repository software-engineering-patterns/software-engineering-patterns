---
title: Adapter
slug: adapter
category: object-oriented-design
kind: pattern
summary: Convert the interface of an existing class into the interface your code expects, so classes with incompatible interfaces can work together unchanged.
aliases:
  - Wrapper
tags:
  - gof
  - structural
  - integration
  - wrapper
related:
  - facade
  - decorator
  - proxy
  - bridge
  - anti-corruption-layer
  - adapter-container
  - channel-adapter
  - hexagonal-architecture
---

# Adapter

## Summary

Adapter puts a small translating object between your code and a class whose interface does not fit. Your code calls the interface it was designed around; the adapter turns each call into whatever the other class needs (different method names, argument shapes, units, error conventions, callbacks instead of promises) and translates the result back. Neither side changes.
## Also known as

Wrapper, the alias in the [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) book. "Wrapper" is also used loosely for [Decorator](../decorator/) and [Proxy](../proxy/), which wrap an object without changing its interface, so this page uses "adapter".

## Intent

Convert the interface of a class into another interface clients expect. Adapter lets classes work together that could not otherwise because of incompatible interfaces. The client's interface comes first; the adaptee is fitted to it, not the other way around.

## Problem

Your appointment-booking product sends SMS reminders. The notification module was written against a small interface your team designed:

```typescript
interface SmsSender {
  send(message: { to: string; body: string }): Promise<{ providerMessageId: string }>;
}
```

The current SMS vendor is being replaced by a cheaper one for some countries. Its Node.js software development kit (SDK) looks nothing like your interface. It is callback-based. It wants phone numbers without the leading `+`. It calls the message `text` and limits it to 459 characters (three segments). It reports failure through numeric status codes in a successful callback rather than through errors, and some of those codes mean "try again" while others mean "this number will never work".

You could change the notification module to call the new SDK directly. Then the module would need an `if` for each vendor, vendor types would leak into your domain code, and the reminder scheduler (which retries on transient failures) would have to learn a second set of error codes. You cannot change the SDK either; it is somebody else's code, and you will upgrade it later. Two interfaces, both reasonable, neither willing to move.

## Context and forces

- **Your code has a stable interface it depends on.** It was designed around your needs and many callers use it.
- **An existing component does the job with a different interface.** Third-party SDKs, legacy modules, and other teams' services rarely match your shapes.
- **You cannot or should not change either side.** One is external; the other is shared by many callers.
- **Mismatches go beyond names.** Units, formats, error conventions, synchronous versus asynchronous calls, and paging styles all differ.
- **Vendors change.** You want to swap providers without touching callers.
- **Each layer of translation costs something.** It is more code, another place for bugs, and sometimes lost information.

## Solution

Write a class that implements the interface your client expects (the target) and holds a reference to the incompatible object (the adaptee). Each target method translates its arguments, calls the adaptee, and translates the result or error back. The client receives the adapter as if it were any other implementation of the target.

The participants are:

- **Target**: the interface the client uses, here `SmsSender`.
- **Client**: code written against the target, here the reminder service.
- **Adaptee**: the existing class with the incompatible interface, here the vendor SDK client.
- **Adapter**: implements the target and delegates to the adaptee, translating in both directions.

The book describes two forms. An *object adapter* holds the adaptee as a field and delegates to it, which is the [object composition](https://en.wikipedia.org/wiki/Object_composition) form shown here and the one you will use almost always. A *class adapter* inherits from the adaptee and implements the target at the same time; it needs multiple inheritance or an adaptee that is a class you can extend, and it couples the adapter to the adaptee's internals. In TypeScript, prefer object adapters.

Adapter is easy to confuse with its structural neighbors, so it helps to compare them by what they do to the interface. An adapter *changes* an interface to match an existing one. A [Facade](../facade/) *defines a new, simpler* interface over a whole subsystem. A [Decorator](../decorator/) *keeps* the interface and adds behavior. A [Proxy](../proxy/) *keeps* the interface and controls access. A [Bridge](../bridge/) is designed up front to let abstraction and implementation vary separately, while an adapter is usually applied after the fact to make existing pieces fit.

## Structure

```mermaid
classDiagram
    class ReminderService {
        +remind(appointment)
    }
    class SmsSender {
        <<interface>>
        +send(message) Promise~SendResult~
    }
    class QuickTextSmsAdapter {
        -client: QuickTextClient
        +send(message) Promise~SendResult~
    }
    class QuickTextClient {
        +sendMessage(params, callback)
    }
    class FakeSmsSender {
        +send(message) Promise~SendResult~
    }
    ReminderService --> SmsSender : uses
    SmsSender <|.. QuickTextSmsAdapter
    SmsSender <|.. FakeSmsSender
    QuickTextSmsAdapter --> QuickTextClient : delegates and translates
```

`ReminderService` depends only on `SmsSender`. `QuickTextSmsAdapter` implements that interface and holds the vendor's `QuickTextClient`, converting each `send` into a `sendMessage` call and the callback result back into a promise. A fake implements the same target for tests, and the next vendor gets its own adapter.

## Example

The vendor SDK, as it ships. You did not write this and you do not change it; only its type declarations matter here.

```typescript
// From the vendor package's type declarations
interface QuickTextParams { msisdn: string; text: string; sender: string; validityMinutes?: number }
interface QuickTextResponse { status: number; ref?: string; detail?: string }
declare class QuickTextClient {
  constructor(options: { accountId: string; token: string });
  sendMessage(params: QuickTextParams, callback: (err: Error | null, res?: QuickTextResponse) => void): void;
}
```

Your target interface and the domain errors your retry logic understands:

```typescript
interface OutgoingSms { to: string; body: string }
interface SendResult { providerMessageId: string }

interface SmsSender {
  send(message: OutgoingSms): Promise<SendResult>;
}

class TransientSmsError extends Error { readonly retryable = true }
class PermanentSmsError extends Error { readonly retryable = false }
```

The adapter. Every translation lives here: phone format, field names, the length limit, callback to promise, and status codes to typed errors.

```typescript
class QuickTextSmsAdapter implements SmsSender {
  private static readonly MAX_LENGTH = 459;

  constructor(private readonly client: QuickTextClient, private readonly senderId: string) {}

  async send({ to, body }: OutgoingSms): Promise<SendResult> {
    if (!/^\+[1-9]\d{7,14}$/.test(to)) throw new PermanentSmsError(`Not an E.164 number: ${to}`);

    const text = body.length > QuickTextSmsAdapter.MAX_LENGTH
      ? body.slice(0, QuickTextSmsAdapter.MAX_LENGTH - 3) + "..."
      : body;

    const res = await new Promise<QuickTextResponse>((resolve, reject) => {
      this.client.sendMessage({ msisdn: to.slice(1), text, sender: this.senderId, validityMinutes: 60 }, (err, response) => {
        if (err) reject(new TransientSmsError(`QuickText network error: ${err.message}`, { cause: err }));
        else if (!response) reject(new TransientSmsError("QuickText returned no response"));
        else resolve(response);
      });
    });

    return QuickTextSmsAdapter.toResult(res);
  }

  private static toResult(res: QuickTextResponse): SendResult {
    switch (res.status) {
      case 0:
        return { providerMessageId: res.ref ?? "unknown" };
      case 14: // throttled
      case 51: // carrier temporarily unavailable
        throw new TransientSmsError(`QuickText status ${res.status}: ${res.detail ?? ""}`);
      default: // invalid number, blocked, opted out, and so on
        throw new PermanentSmsError(`QuickText status ${res.status}: ${res.detail ?? ""}`);
    }
  }
}
```

Because `send` is `async`, every failure, whether a validation error, a network error from the callback, or a bad status code, reaches the caller as a rejected promise carrying one of your two domain error types.

The client knows nothing about vendors. It depends on the target and on your own error types:

```typescript
interface Appointment { id: string; ownerPhone: string; petName: string; startsAt: Date; clinicName: string }

class ReminderService {
  constructor(private readonly sms: SmsSender, private readonly maxAttempts = 3) {}

  async remind(a: Appointment): Promise<"sent" | "undeliverable"> {
    const body = `Reminder: ${a.petName} has an appointment at ${a.clinicName} on ${a.startsAt.toLocaleString("en-US")}. Reply C to confirm.`;
    for (let attempt = 1; ; attempt++) {
      try {
        await this.sms.send({ to: a.ownerPhone, body });
        return "sent";
      } catch (e) {
        if (e instanceof PermanentSmsError) return "undeliverable";
        if (attempt >= this.maxAttempts) throw e;
        await new Promise((r) => setTimeout(r, 2 ** attempt * 250));
      }
    }
  }
}

// Composition root
const quickText = new QuickTextClient({ accountId: process.env.QT_ACCOUNT!, token: process.env.QT_TOKEN! });
const reminders = new ReminderService(new QuickTextSmsAdapter(quickText, "PAWCLINIC"));
await reminders.remind({
  id: "apt_311", ownerPhone: "+14155550123", petName: "Biscuit", startsAt: new Date("2026-04-02T15:30:00Z"), clinicName: "Mission Vet",
});
```

When the next vendor arrives, it gets its own adapter, and `ReminderService` does not change. Tests use a fake `SmsSender`, and a small contract test suite runs every adapter against the vendor's sandbox to make sure the translation stays right when the SDK is upgraded.

Adapters are not always classes. A function that converts one calling convention to another is an adapter too: Node.js's `util.promisify` adapts any callback-style function to return a promise, and a `map` over API responses that renames fields is a tiny adapter for data.

## When to use

- You want to use an existing class (a vendor SDK, a legacy module, another team's client) whose interface does not match the one your code depends on.
- You are designing a port in a [Hexagonal Architecture](../hexagonal-architecture/) and need concrete implementations that connect it to real technology.
- You expect to swap providers and want each provider's quirks confined to one class.
- You need to convert calling conventions: callbacks to promises, streams to async iterables, synchronous to asynchronous, paged APIs to iterators.
- You want to make several similar but differently shaped classes usable through one interface.
- You are migrating from an old API to a new one and want callers to keep working while you switch the implementation underneath.

## When to not use

- You control both sides and the mismatch is small. Change one of them; an adapter only preserves an inconsistency you could remove.
- The goal is to simplify a large, complex subsystem for your callers. That is a [Facade](../facade/), even though facades and adapters often sit side by side.
- The other system's whole model differs from yours, not just its interface (different concepts, lifecycles, and invariants). A single adapter class will not hold that translation; you need an [Anti-Corruption Layer](../anti-corruption-layer/), which is built from adapters, translators, and facades.
- You want to add behavior (caching, logging, retries) without changing the interface. That is a [Decorator](../decorator/) or a [Proxy](../proxy/).
- The adaptee's capabilities do not fit the target at all. If the adapter needs to fake half the methods or throw "not supported", the target interface is wrong.
- You are integrating at the infrastructure level, for example exposing a legacy app's metrics in a standard format. That is an [Adapter Container](../adapter-container/), a deployment pattern, rather than a class.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Reuse existing code without modifying it | One more layer of indirection on every call |
| Vendor and legacy quirks are confined to one class | Translation can lose information (error detail, extra features) that callers might need |
| Callers depend on an interface you designed and own | Adapters hide performance differences, such as a cheap-looking call that makes three network requests |
| Providers can be swapped or run side by side | Many adapters for many vendors means many translations to keep correct across SDK upgrades |
| Makes integrations testable through fakes of the target | A target interface shaped by one adaptee can be hard for the next one to satisfy |

The central tension is between insulation and fidelity. The more an adapter translates, the better your code is protected from the other side's model, and the more of that side's detail and capability is lost or flattened. A good adapter translates exactly what your target needs, maps errors into categories your callers act on, and keeps the original error attached (as the `cause` above) for diagnostics. When you find yourself adding target methods that only one adaptee supports, revisit the target, not the adapter.

## Implementation notes

- **Design the target first.** Shape it from what your client needs, then fit adaptees to it. An interface copied from the first vendor's SDK just moves the coupling.
- **Translate errors deliberately.** Map adaptee failures into a small set of domain error types callers can act on (retryable, permanent, invalid input), and preserve the original via `cause`.
- **Keep adapters thin.** Translation only: no business rules. If logic creeps in, it will be duplicated in the next adapter.
- **Write contract tests.** One test suite parameterized by adapter, run against each vendor's sandbox, catches translation drift on SDK upgrades.
- **Two-way adapters.** Occasionally an adapter must implement both interfaces so two subsystems can see the same object their own way; this is in the GoF book, but keep it rare.
- **Pluggable adapters.** When a component must work with many adaptees, accept small functions (for example `getLabel: (item: T) => string`) instead of requiring a full adapter class for each. This is how many UI list components adapt arbitrary data.
- **Name for the adaptee.** `QuickTextSmsAdapter` says which vendor it wraps and which port it implements, which helps when several coexist.

## Known uses

- Java's `java.io.InputStreamReader` adapts a byte-oriented `InputStream` to the character-oriented `Reader` interface, and `Arrays.asList` adapts an array to the `List` interface.
- Node.js's `util.promisify` adapts callback-style functions to promise-returning ones.
- SLF4J's bridging modules adapt calls made to other logging APIs (such as Apache Commons Logging and java.util.logging) onto SLF4J.
- The Axios HTTP client uses adapters to present one request interface over the browser's XMLHttpRequest and Node.js's `http` module.
- The Design Patterns book's motivating example is a drawing editor that adapts an existing `TextView` class to its `Shape` interface.

## Related patterns

- [Facade](../facade/): defines a new, simpler interface over a subsystem; Adapter makes an existing interface match one you already have.
- [Decorator](../decorator/): keeps the interface and adds behavior; Adapter changes the interface.
- [Proxy](../proxy/): keeps the interface and controls access to the subject.
- [Bridge](../bridge/): separates abstraction and implementation by design, up front; Adapter reconciles existing classes after the fact.
- [Anti-Corruption Layer](../anti-corruption-layer/): a whole translation layer between bounded contexts, typically built from adapters and facades.
- [Adapter Container](../adapter-container/): the cloud deployment pattern that standardizes a container's external interface, the same idea at the infrastructure level.
- [Channel Adapter](../channel-adapter/): connects an application to a messaging system, the integration-pattern cousin.
- [Hexagonal Architecture](../hexagonal-architecture/): built on ports and adapters; every driven adapter there is an instance of this pattern.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Adapter, including class and object adapters.
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. The chapter on Adapter and Facade contrasts the two.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. See "Extract Adapter" and "Unify Interfaces with Adapter".
- Alistair Cockburn, "Hexagonal Architecture", 2005, which describes applications as ports with adapters around them.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. The Anti-Corruption Layer chapter shows adapters as one of its building blocks.
- Microsoft, "Anti-corruption Layer pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Node.js, "Util", Node.js documentation, section on `util.promisify`. <https://nodejs.org/api/util.html>
- Refactoring.Guru, "Adapter". <https://refactoring.guru/design-patterns/adapter>
- Wikipedia, "Adapter pattern". <https://en.wikipedia.org/wiki/Adapter_pattern>
