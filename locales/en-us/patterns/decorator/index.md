---
title: Decorator
slug: decorator
category: object-oriented-design
kind: pattern
summary: Wrap an object in another object with the same interface that adds behavior before or after delegating, so responsibilities can be stacked at run time without subclassing.
aliases:
  - Wrapper
tags:
  - gof
  - structural
  - composition
  - cross-cutting-concerns
related:
  - proxy
  - adapter
  - composite
  - strategy
  - chain-of-responsibility
  - interceptor
  - composition-over-inheritance
  - open-closed-principle
---

# Decorator

## Summary

A decorator implements the same interface as the object it wraps, forwards every call to it, and adds something on the way in or out: logging, retries, caching, metrics, validation, compression. Because a decorator looks exactly like the thing it wraps, decorators can be nested, and each layer stays small and unaware of the others. It is the object-oriented way to add responsibilities to one object at run time instead of to a whole class at compile time.

## Also known as

Wrapper, the alias given by the Design Patterns book. The name is shared with [Adapter](../adapter/), which is also called a wrapper, so be explicit about which you mean. TypeScript's `@decorator` syntax and Python's `@decorator` syntax are language features with a related idea (wrap a function or class) but are not the same thing as this pattern.

## Intent

Attach additional responsibilities to an object dynamically. Decorators provide a flexible alternative to subclassing for extending functionality. The "dynamically" matters: you decide which layers apply when you assemble the object, not when you declare the class.

## Problem

Your checkout service calls a payment provider through a `PaymentGateway` interface with one method, `charge`. Over a year, requirements accumulated. Operations wants every charge logged with its duration and outcome. The finance team wants a metric per provider. The provider occasionally returns a 503 (service unavailable), so charges that fail that way should be retried, but only with an idempotency key so a customer is never charged twice. The fraud team wants charges over a threshold to go through an extra check. And in the staging environment none of this should hit the network.

The first attempt was subclassing: `LoggingStripeGateway`, then `RetryingLoggingStripeGateway`, then the same pair for the second provider. Each combination is a class, and the order of concerns is baked into the hierarchy. A second attempt put everything into one `StripeGateway.charge` method guarded by flags (`if (config.retry)`, `if (config.log)`), which made the method 200 lines long and the provider-specific code impossible to find. Tests for the retry logic now need a fake HTTP server because retry and HTTP live in the same method.

You want each concern to be its own small object that you can add, remove, or reorder per environment, without touching the provider client and without a class for every combination.

## Context and forces

- **Responsibilities are optional and combinable.** Production wants logging, metrics, and retries; tests want none; a batch job wants retries but no fraud check.
- **Order matters.** Logging outside the retry loop records one entry per charge; logging inside it records one per attempt. You want that choice to be visible and easy to change.
- **The core object should stay focused.** The provider client should know about HTTP and the provider's API, nothing else.
- **Subclassing does not scale.** Each optional concern doubles the number of subclasses, and inheritance fixes the combination at compile time.
- **Callers should not notice.** Checkout depends on `PaymentGateway` and should not change when a layer is added.
- **Every layer has a cost.** Each wrapper adds a stack frame, a place to look when debugging, and possibly latency.

## Solution

Give every decorator the same interface as the component it decorates, and a reference to the component. Each method of the decorator does its extra work and delegates to the wrapped component. A client builds the stack it needs by wrapping a concrete component in one decorator, wrapping that in another, and so on, then passes the outermost object to the code that needs a `PaymentGateway`.

The participants are:

- **Component**: the interface shared by everything, for example `PaymentGateway`.
- **Concrete component**: the object that does the real work, such as `HttpPaymentGateway`.
- **Decorator**: an object that implements the component interface and holds a reference to another component. A base decorator class that forwards every method by default is common when the interface has several methods.
- **Concrete decorators**: `LoggingGateway`, `RetryingGateway`, `MetricsGateway`, each adding one responsibility.

Decorators rely on [composition over inheritance](../composition-over-inheritance/) and keep the component [open for extension and closed for modification](../open-closed-principle/): you extend behavior by adding a class, not by editing the provider client.

## Structure

```mermaid
classDiagram
    class PaymentGateway {
        <<interface>>
        +charge(request) Promise~ChargeResult~
    }
    class HttpPaymentGateway {
        +charge(request) Promise~ChargeResult~
    }
    class LoggingGateway {
        -inner: PaymentGateway
        +charge(request) Promise~ChargeResult~
    }
    class RetryingGateway {
        -inner: PaymentGateway
        +charge(request) Promise~ChargeResult~
    }
    class MetricsGateway {
        -inner: PaymentGateway
        +charge(request) Promise~ChargeResult~
    }
    PaymentGateway <|.. HttpPaymentGateway
    PaymentGateway <|.. LoggingGateway
    PaymentGateway <|.. RetryingGateway
    PaymentGateway <|.. MetricsGateway
    LoggingGateway o--> PaymentGateway : wraps
    RetryingGateway o--> PaymentGateway : wraps
    MetricsGateway o--> PaymentGateway : wraps
```

Every decorator both is a `PaymentGateway` and has a `PaymentGateway`. At run time the objects form a chain: `Logging → Metrics → Retrying → Http`. A call enters the outermost decorator, each layer does its part and passes the call inward, and the result travels back out through the same layers in reverse.

## Example

The component interface and the concrete component. The provider client knows its API and nothing else.

```typescript
interface ChargeRequest {
  orderId: string;
  amountCents: number;
  currency: "USD" | "EUR";
  paymentMethodToken: string;
  idempotencyKey: string;
}

type ChargeResult =
  | { status: "succeeded"; chargeId: string }
  | { status: "declined"; reason: string };

interface PaymentGateway {
  charge(request: ChargeRequest): Promise<ChargeResult>;
}

class TransientPaymentError extends Error {}

class HttpPaymentGateway implements PaymentGateway {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const res = await fetch(new URL("/v1/charges", this.baseUrl), {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        "content-type": "application/json",
        "idempotency-key": req.idempotencyKey,
      },
      body: JSON.stringify({ amount: req.amountCents, currency: req.currency, source: req.paymentMethodToken }),
      signal: AbortSignal.timeout(5_000),
    });
    if (res.status >= 500 || res.status === 429) throw new TransientPaymentError(`provider returned ${res.status}`);
    const body = (await res.json()) as { id?: string; error?: { message: string } };
    return res.ok && body.id
      ? { status: "succeeded", chargeId: body.id }
      : { status: "declined", reason: body.error?.message ?? "unknown" };
  }
}
```

Each decorator does one job and delegates the rest:

```typescript
interface Logger { info(msg: string, data: object): void; warn(msg: string, data: object): void }
interface Metrics { timing(name: string, ms: number, tags: Record<string, string>): void }

class LoggingGateway implements PaymentGateway {
  constructor(private readonly inner: PaymentGateway, private readonly log: Logger) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const started = performance.now();
    try {
      const result = await this.inner.charge(req);
      this.log.info("charge finished", { orderId: req.orderId, status: result.status, ms: performance.now() - started });
      return result;
    } catch (err) {
      this.log.warn("charge failed", { orderId: req.orderId, error: String(err), ms: performance.now() - started });
      throw err;
    }
  }
}

class MetricsGateway implements PaymentGateway {
  constructor(private readonly inner: PaymentGateway, private readonly metrics: Metrics, private readonly provider: string) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const started = performance.now();
    let outcome = "error";
    try {
      const result = await this.inner.charge(req);
      outcome = result.status;
      return result;
    } finally {
      this.metrics.timing("payments.charge", performance.now() - started, { provider: this.provider, outcome });
    }
  }
}

class RetryingGateway implements PaymentGateway {
  constructor(private readonly inner: PaymentGateway, private readonly attempts = 3, private readonly baseDelayMs = 200) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.inner.charge(req); // same idempotency key on every attempt
      } catch (err) {
        if (!(err instanceof TransientPaymentError) || attempt >= this.attempts) throw err;
        const delay = this.baseDelayMs * 2 ** (attempt - 1) * (0.5 + Math.random());
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
}
```

Assembly happens in one place, per environment. The order is explicit and easy to change:

```typescript
function buildGateway(env: "production" | "test", deps: { log: Logger; metrics: Metrics }): PaymentGateway {
  if (env === "test") {
    return { charge: async (req) => ({ status: "succeeded", chargeId: `test_${req.orderId}` }) };
  }
  const http = new HttpPaymentGateway("https://api.payments.example", "sk_live_from_secret_store");
  // Log once per charge (outside), measure per attempt (inside retry).
  return new LoggingGateway(new RetryingGateway(new MetricsGateway(http, deps.metrics, "acme-pay")), deps.log);
}

const gateway = buildGateway("production", {
  log: { info: (m, d) => console.log(m, d), warn: (m, d) => console.warn(m, d) },
  metrics: { timing: () => {} },
});

const result = await gateway.charge({
  orderId: "ord_8812",
  amountCents: 4_999,
  currency: "USD",
  paymentMethodToken: "pm_card_visa",
  idempotencyKey: crypto.randomUUID(),
});
```

Each decorator is testable alone with a two-line fake inner gateway: a fake that throws `TransientPaymentError` twice and then succeeds is all the retry tests need. No HTTP server required.

For single-function interfaces, a decorator can also be a [higher-order function](https://en.wikipedia.org/wiki/Higher-order_function) that takes a function and returns one with the same signature:

```typescript
type Charge = PaymentGateway["charge"];

const withTiming = (name: string, fn: Charge): Charge => async (req) => {
  const t = performance.now();
  try { return await fn(req); } finally { console.log(name, Math.round(performance.now() - t), "ms"); }
};
```

## When to use

- You need to add optional, combinable responsibilities (logging, metrics, caching, retries, authorization, validation, compression, encryption) to objects behind an interface.
- Different environments or customers need different combinations of the same concerns.
- Subclassing would produce a class for every combination, or the class to extend is sealed, third-party, or generated.
- You want to keep a core object focused on its domain and push cross-cutting concerns into separate, individually testable classes.
- You want to add behavior to one instance without affecting other instances of the same class.

## When to not use

- The added behavior changes the interface (renames methods, changes arguments). That is [Adapter](../adapter/).
- You need to control access to an object, create it lazily, or stand in for a remote one, and the client should not assemble the layers. That is [Proxy](../proxy/), which has the same shape but a different purpose.
- The concern applies to every request in a framework pipeline (every HTTP request, every message). Middleware or an [Interceptor](../interceptor/) registered once is simpler than wrapping each object.
- The interface is wide (twenty methods) and the decorator cares about one. Every decorator must forward all the others, which is tedious and error-prone; narrow the interface first.
- Callers rely on object identity or on the concrete type (`instanceof HttpPaymentGateway`). A wrapper breaks both.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Responsibilities added and combined at run time, per instance | Many small objects; the stack is harder to see than one class |
| Each concern is small, focused, and unit-testable | Order of wrapping changes behavior, and wrong orders are subtle bugs |
| Core component stays untouched | Wrapped objects lose identity and concrete type |
| Avoids subclass explosion from combinations | Every method of a wide interface must be forwarded |
| Same interface, so callers do not change | Stack traces and debuggers show layers of delegation |

The central tension is between composability and visibility. Decorators let you mix concerns freely, but the behavior of a call now depends on an assembly decision made somewhere else. Keep that assembly in one function per environment, name decorators after the single responsibility they add, and test the composed stack at least once, because the order (for example, whether caching sits inside or outside authorization) can be the difference between correct and insecure.

## Implementation notes

- **Keep decorators transparent.** A decorator should honor the component's contract. If it swallows errors or changes the result type, callers will be surprised. Make such behavior explicit in the interface instead.
- **Think through the order.** Retry inside a [Circuit Breaker](../circuit-breaker/) counts one failure per call; retry outside it counts one per attempt. Caching outside authorization can serve one user's data to another. Write the intended order down next to the assembly code.
- **Forward everything.** With multi-method interfaces, write a base class that forwards every method to `inner`, and let concrete decorators override only what they change. TypeScript will flag a missing method only if the class `implements` the interface.
- **Retries need idempotency.** A retrying decorator must only wrap operations that are safe to repeat, or must carry an idempotency key, as in the example. See [Retry](../retry/).
- **Do not confuse with language decorators.** TypeScript 5.0 supports standard ECMAScript decorators (`@logged` on a class or method), which are metaprogramming hooks applied at definition time. They can implement this pattern for a whole class, but the pattern itself is about wrapping objects at run time.
- **Use your DI container.** Many dependency injection containers can register decorators around a service, which keeps the assembly declarative.
- **Distinguish from Strategy.** The Design Patterns book puts it neatly: a decorator changes the skin of an object, while [Strategy](../strategy/) changes its guts.

## Known uses

- Java I/O: `BufferedInputStream`, `DataInputStream`, and `GZIPInputStream` wrap any `InputStream` and add buffering, typed reads, or decompression.
- .NET streams: `BufferedStream`, `GZipStream`, and `CryptoStream` wrap another `Stream`.
- .NET `HttpClient` pipelines are built from `DelegatingHandler` instances, each wrapping an inner handler to add retries, logging, or authentication.
- Python's function decorator syntax (PEP 318) is widely used for wrappers such as `functools.lru_cache`, which adds memoization to a function without changing its signature.
- The Design Patterns book's examples: borders and scroll bars added to visual components in the InterViews and ET++ toolkits.

## Related patterns

- [Proxy](../proxy/): same structure, different intent; a proxy controls access to its subject and usually manages it, while decorators add responsibilities and are stacked by the client.
- [Adapter](../adapter/): changes an object's interface; a decorator keeps the interface and changes behavior.
- [Composite](../composite/): a decorator is like a composite with exactly one child, used to add behavior rather than aggregate.
- [Strategy](../strategy/): changes an object from the inside by swapping a part; a decorator changes it from the outside by wrapping it.
- [Chain of Responsibility](../chain-of-responsibility/): also a chain of objects passing a call along, but each link may handle the request and stop; decorators always delegate.
- [Interceptor](../interceptor/): framework-level hooks that apply cross-cutting behavior to many objects, often built on decorators or proxies.
- [Composition over Inheritance](../composition-over-inheritance/): the principle that makes decorators preferable to subclass combinations.
- [Open-Closed Principle](../open-closed-principle/): decorators extend behavior without modifying the decorated class.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Decorator.
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. Chapter 3 uses beverage condiments and Java I/O to explain decorators.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. See "Move Embellishment to Decorator".
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 18, "Favor composition over inheritance", builds a forwarding wrapper class.
- PEP 318, "Decorators for Functions and Methods". <https://peps.python.org/pep-0318/>
- TypeScript Handbook, "Decorators". <https://www.typescriptlang.org/docs/handbook/decorators.html>
- Refactoring.Guru, "Decorator". <https://refactoring.guru/design-patterns/decorator>
- Wikipedia, "Decorator pattern". <https://en.wikipedia.org/wiki/Decorator_pattern>
