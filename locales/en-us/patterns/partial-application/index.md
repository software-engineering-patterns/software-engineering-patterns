---
title: Partial Application
slug: partial-application
category: functional
kind: pattern
summary: Fix some of a function's arguments now and get back a new function that takes only the remaining ones.
aliases:
  - Argument binding
  - Function specialization
tags:
  - functional-programming
  - arity
  - specialization
  - reuse
related:
  - currying
  - closure
  - higher-order-function
  - function-composition
  - dependency-injection
  - long-parameter-list
  - parameterize-function
---

# Partial Application

## Summary

Partial application takes a function and some of its arguments and returns a new function that waits for the rest. `notify(channel, template, customer, data)` with the channel and template fixed becomes `emailOrderShipped(customer, data)`. The new function is a specialized version of the general one, carrying its fixed arguments with it, so callers stop repeating them and the name of the specialization documents its purpose.

## Also known as

Argument binding (after JavaScript's `Function.prototype.bind` and C++'s `std::bind`), function specialization.
## Intent

Derive specific, ready-to-use functions from general ones by supplying the arguments that are known early, so that call sites pass only what actually varies and specialized behavior can be handed to code that knows nothing about the fixed arguments.

## Problem

An e-commerce platform has one general notification function. It is well tested and handles retries, templating, and audit logging for every channel:

```typescript
async function notify(
  channel: Channel,
  template: TemplateId,
  customer: Customer,
  vars: Record<string, string>,
): Promise<DeliveryReceipt> { /* ... */ }
```

Across the codebase it is called like this, over and over:

```typescript
await notify(emailChannel, "order-shipped", customer, { orderId, trackingUrl });
await notify(emailChannel, "order-shipped", giftRecipient, { orderId, trackingUrl });
await notify(smsChannel, "delivery-window", customer, { window });
```

The first two arguments are decided by the business event, not by the call site, yet every caller repeats them. When marketing renamed the template to `"order-dispatched"`, someone had to find and change fourteen string literals, and missed two. Worse, the shipping module now depends on `emailChannel`, the template catalog, and the notification internals, when all it wants to say is "tell this customer their order shipped". And when the warehouse job wants to accept "a function that tells a customer their order shipped" as a parameter (so tests can pass a fake), there is no such function to pass, only a four-argument general one.

## Context and forces

- **Arguments have different lifetimes.** The channel and template are fixed per business event at startup; the customer and variables change per call.
- **General functions are valuable.** One `notify` with one retry policy and one audit trail is better than one function per template.
- **Call sites should say what they mean.** `emailOrderShipped(customer, vars)` states intent; `notify(emailChannel, "order-shipped", ...)` states mechanism.
- **Consumers want narrow interfaces.** Code that receives a function should get one with exactly the parameters it supplies.
- **Not every language feature helps.** Default parameters only cover trailing arguments with one fixed default; wrapper functions written by hand multiply.
- **Types must survive.** A specialized function should keep the exact parameter and return types of the remaining arguments.

## Solution

Create a new function that closes over the fixed arguments and forwards them, together with whatever it is later called with, to the original function. In TypeScript there are three common ways:

1. **An arrow function**: `const emailOrderShipped = (c: Customer, v: Vars) => notify(emailChannel, "order-shipped", c, v);` This is partial application by hand, and it can fix any arguments in any position.
2. **`Function.prototype.bind`**: `notify.bind(null, emailChannel, "order-shipped")` fixes leading arguments (and `this`). With the `strictBindCallApply` compiler option, enabled by `strict`, TypeScript types the result correctly.
3. **A typed `partial` helper**: a [Higher-Order Function](../higher-order-function/) that takes a function and leading arguments, using variadic tuple types to compute the remaining parameters.

The participants are:

- **General function**: the original multi-argument function. It does not change.
- **Fixed arguments**: values known early, such as configuration, dependencies, and identifiers of the business event.
- **Specialized function**: the result, which remembers the fixed arguments through a [Closure](../closure/) and takes the remaining ones.
- **Consumer**: code that calls the specialized function, often without knowing it is specialized.

### Partial application versus currying

[Currying](../currying/) changes a function's shape into a chain of one-argument functions and fixes nothing; partial application fixes values and returns a function of the rest, which may take several arguments at once. A curried function makes partial application of a prefix trivial (`f(a)`), but you do not need currying to partially apply: `bind`, an arrow function, or a helper works on ordinary functions. Partial application also fixes as many arguments as you like in one step, while a curried function takes them one at a time.

### Partial application versus dependency injection

Fixing a dependency as the first argument of a function is the functional form of [Dependency Injection](../dependency-injection/). Constructor injection gives an object that holds several collaborators and exposes several methods; partial application gives one function holding its own. Prefer constructor injection for services with many operations and partial application for single operations passed around as values.

## Structure

```mermaid
flowchart LR
    G["notify(channel, template, customer, vars)"]
    P["partial(notify, emailChannel, ORDER_SHIPPED)"]
    S["emailOrderShipped(customer, vars)"]
    J["warehouse job"]
    G --> P
    P -- "returns" --> S
    S -- "passed to" --> J
    J -- "calls with customer, vars" --> S
    S -- "forwards all four arguments" --> G
```

The general function is wrapped once, at startup, with the arguments that belong to the business event. The specialized function is handed to the warehouse job, which supplies only the per-call values. On each call, the specialized function forwards the fixed and the new arguments to the general function.

## Example

Start with the domain and the general function. The body is a sketch: what matters is the signature.

```typescript
interface Customer { id: string; email: string; phone?: string; locale: string }
type TemplateId = "order-shipped" | "delivery-window" | "refund-issued";
interface DeliveryReceipt { messageId: string; channel: string; sentAt: Date }

interface Channel {
  name: "email" | "sms";
  send(to: string, body: string): Promise<string>; // returns a provider message ID
}

declare function renderTemplate(template: TemplateId, locale: string, vars: Record<string, string>): string;

async function notify(
  channel: Channel,
  template: TemplateId,
  customer: Customer,
  vars: Record<string, string>,
): Promise<DeliveryReceipt> {
  const to = channel.name === "sms" ? customer.phone : customer.email;
  if (!to) throw new Error(`customer ${customer.id} has no ${channel.name} address`);
  const messageId = await channel.send(to, renderTemplate(template, customer.locale, vars));
  return { messageId, channel: channel.name, sentAt: new Date() };
}
```

Next, a typed `partial` helper. Variadic tuple types (available since TypeScript 4.0) split the parameter list into the fixed head and the remaining tail:

```typescript
export function partial<Head extends unknown[], Tail extends unknown[], R>(
  fn: (...args: [...Head, ...Tail]) => R,
  ...head: Head
): (...tail: Tail) => R {
  return (...tail: Tail) => fn(...head, ...tail);
}
```

At startup, the composition root builds one specialized function per business event. The rest of the code depends on narrow function types, not on `notify` or the channels:

```typescript
type NotifyShipped = (customer: Customer, vars: { orderId: string; trackingUrl: string }) => Promise<DeliveryReceipt>;

declare const emailChannel: Channel;
declare const smsChannel: Channel;

// Typed constants keep the template IDs from widening to string during inference.
const ORDER_SHIPPED: TemplateId = "order-shipped";
const REFUND_ISSUED: TemplateId = "refund-issued";

export const emailOrderShipped: NotifyShipped = partial(notify, emailChannel, ORDER_SHIPPED);
export const emailRefundIssued = partial(notify, emailChannel, REFUND_ISSUED);

// bind does the same for leading arguments; strict mode types it as (customer, vars) => Promise<DeliveryReceipt>.
export const smsDeliveryWindow = notify.bind(null, smsChannel, "delivery-window");

// To fix a later argument, write the arrow function yourself.
const smsWindowFor = (window: string) => (customer: Customer) =>
  smsDeliveryWindow(customer, { window });
```

The warehouse job receives the specialized function as a parameter. It cannot pick the wrong template or channel, because it never sees them, and its test passes a fake:

```typescript
interface Shipment { orderId: string; trackingUrl: string; customer: Customer; giftRecipient?: Customer }

export async function confirmShipments(shipments: readonly Shipment[], notifyShipped: NotifyShipped): Promise<number> {
  let sent = 0;
  for (const { orderId, trackingUrl, customer, giftRecipient } of shipments) {
    await notifyShipped(customer, { orderId, trackingUrl });
    if (giftRecipient) await notifyShipped(giftRecipient, { orderId, trackingUrl });
    sent += giftRecipient ? 2 : 1;
  }
  return sent;
}

// Production wiring
await confirmShipments(await loadTodaysShipments(), emailOrderShipped);

// Morning reminders for everyone with a delivery window today
const remindMorning = smsWindowFor("8:00 to 12:00");
await Promise.all((await loadMorningDeliveries()).map(remindMorning));

declare function loadTodaysShipments(): Promise<Shipment[]>;
declare function loadMorningDeliveries(): Promise<Customer[]>;
```

```typescript
// In a test: no channels, no templates, just a recording fake.
const calls: string[] = [];
const fakeNotify: NotifyShipped = async (customer, vars) => {
  calls.push(`${customer.id}:${vars.orderId}`);
  return { messageId: "test", channel: "email", sentAt: new Date(0) };
};
const count = await confirmShipments(
  [{ orderId: "ord-9", trackingUrl: "https://track.example/9", customer: { id: "c1", email: "a@example.com", locale: "en-US" } }],
  fakeNotify,
);
// count === 1, calls deep-equals ["c1:ord-9"]
```

The template rename that once touched fourteen call sites now touches one line in the composition root.

## When to use

- A general function is called repeatedly with the same leading arguments: a channel, a tenant, a configuration object, a logger, a database handle.
- You want to hand a narrow, ready-to-call function to another module, a callback slot, or a [Higher-Order Function](../higher-order-function/) such as `map` or an event emitter.
- Different business events reuse one general implementation with different fixed settings, and each specialization deserves its own name.
- You need to adapt a function's arity to fit a pipeline built with [Function Composition](../function-composition/).
- Tests should replace a behavior with a fake without mocking modules: depend on the specialized function type, and inject it.

## When to not use

- The fixed arguments differ on almost every call. Specializing saves nothing and adds a name.
- A function has a [Long Parameter List](../long-parameter-list/) because it does too much. Hiding half the parameters with partial application conceals the smell; introduce a parameter object or split the function.
- A service has many related operations sharing the same dependencies. A class or module with constructor injection groups them more clearly than a dozen independently bound functions.
- The fixed arguments are mutable objects that callers expect to change later. The specialized function holds a reference, so later mutation leaks in, and replacing the object does not.
- Readers cannot tell where a function came from. A chain of `bind` calls spread across files makes it hard to answer "which template does this send?" Keep specialization in one obvious place.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Removes repeated arguments and the duplication bugs they cause | Adds a layer: the call site no longer shows the fixed arguments |
| Specialized names document intent at call sites | Stack traces show the wrapper and `bound` function names |
| Consumers depend on narrow function types and are easy to test | `bind` fixes `this` too, which surprises callers of methods |
| Works on ordinary functions; no currying or rewrite needed | Helpers only fix leading arguments; other positions need hand-written arrows |
| Fits pipelines and callbacks that expect fewer parameters | Overloaded or generic functions lose precision when partially applied |

The central tension is between brevity at the call site and visibility of what is being called. Partial application hides arguments that every caller repeated, which removes noise and a class of copy-paste bugs, and it hides arguments that a reader might want to see when debugging. Do the specialization in one place, near the composition root or at the top of the module, give every specialized function a name that says what it does, and keep the general function easy to find from there.

## Implementation notes

- **Prefer arrow functions or a typed helper to `bind`** for plain functions. `bind` requires a `this` argument (`null` for plain functions) and changes the function's `name` to `bound notify`, which is useful in traces but confusing in code.
- **Use `bind` for methods** when you need to pass a method as a callback: `orders.forEach(this.audit.record.bind(this.audit))` keeps `this` correct.
- **Generic functions lose generics.** Partially applying a generic function instantiates its type parameters. If you need the result to stay generic, write the specialized function by hand with its own type parameters.
- **Fixed arguments are evaluated once.** `partial(log, new Date())` captures one date forever. If a value must be fresh per call, pass a function that produces it, or leave the argument unbound.
- **Placeholders.** Libraries such as Lodash (`_.partial` with `_`) and Ramda (`R.__`) support placeholders to fix non-leading arguments. They are convenient but hard to type; an arrow function is usually clearer in TypeScript.
- **Order parameters for specialization.** Put stable arguments first when designing new functions, which is the same data-last advice that makes currying useful.

## Known uses

- JavaScript's `Function.prototype.bind` and C++'s `std::bind` and `std::bind_front`.
- Python's `functools.partial`, widely used to adapt callbacks and configure handlers.
- Lodash's `_.partial` and `_.partialRight`, and Ramda's `R.partial`.
- Every function in Haskell, ML, OCaml, and F#, where applying a curried function to fewer arguments than it takes is ordinary syntax.
- Express and similar frameworks, where middleware factories such as `requireRole("admin")` return a request handler with the role fixed, a form of hand-written partial application.

## Related patterns

- [Currying](../currying/): reshapes a function so that partial application of leading arguments is automatic.
- [Closure](../closure/): the mechanism that stores the fixed arguments inside the specialized function.
- [Higher-Order Function](../higher-order-function/): `partial` and `bind` are higher-order functions, and specialized functions are often passed to others.
- [Function Composition](../function-composition/): partial application adapts multi-argument functions into the one-argument steps that pipelines need.
- [Dependency Injection](../dependency-injection/): partially applying dependencies is dependency injection for single functions.
- [Long Parameter List](../long-parameter-list/): the smell partial application can mask instead of fixing.
- [Parameterize Function](../parameterize-function/): the inverse direction, merging several specialized functions into one general function with a parameter.

## References and further reading

- Wikipedia, "Partial application". <https://en.wikipedia.org/wiki/Partial_application>
- MDN Web Docs, "Function.prototype.bind()". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/bind>
- TypeScript Handbook, "More on Functions". <https://www.typescriptlang.org/docs/handbook/2/functions.html>
- HaskellWiki, "Partial application". <https://wiki.haskell.org/Partial_application>
- Scott Wlaschin, "Partial application", F# for Fun and Profit. <https://fsharpforfunandprofit.com/posts/partial-application/>
- Kyle Simpson, *Functional-Light JavaScript*, 2017, chapter 3, "Managing Function Inputs". <https://github.com/getify/Functional-Light-JS>
- Luis Atencio, *Functional Programming in JavaScript*, Manning, 2016. <https://www.manning.com/books/functional-programming-in-javascript>
- Harold Abelson and Gerald Jay Sussman with Julie Sussman, *Structure and Interpretation of Computer Programs*, 2nd edition, MIT Press, 1996. Section 1.3 builds specialized procedures by returning procedures that capture arguments.
