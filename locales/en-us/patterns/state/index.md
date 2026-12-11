---
title: State
slug: state
category: object-oriented-design
kind: pattern
summary: Let an object change its behavior when its internal state changes by delegating to a state object, so each state's rules live together instead of being scattered across conditionals.
aliases:
  - Objects for States
tags:
  - gof
  - behavioral
  - state-machines
  - polymorphism
related:
  - strategy
  - finite-state-machine
  - typestate
  - make-illegal-states-unrepresentable
  - replace-conditional-with-polymorphism
  - repeated-switches
  - flyweight
---

# State

## Summary

State moves the behavior that depends on an object's current mode into separate state objects, one per mode, and has the object delegate to whichever state is current. Changing mode means swapping the state object, so the object appears to change its class at run time. It is the object-oriented way to implement a [finite-state machine](https://en.wikipedia.org/wiki/Finite-state_machine) whose states have real behavior.

## Also known as

Objects for States, the alias given in the [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) book.

## Intent

Allow an object to alter its behavior when its internal state changes. The object will appear to change its class.

## Problem

An order in an online store moves through a lifecycle: draft, awaiting payment, paid, shipped, canceled. What you can do with it depends on where it is. You can add items only to a draft. You can cancel a paid order (and owe a refund) but not a shipped one. You can record a payment only while one is expected.

The first version stores a status string and checks it in every method:

```typescript
cancel(reason: string): void {
  if (this.status === "shipped") throw new Error("Cannot cancel a shipped order");
  if (this.status === "canceled") return;
  if (this.status === "paid") this.refundDueCents = this.paidCents;
  this.status = "canceled";
  this.cancelReason = reason;
}
```

Now multiply that by six operations. Each method has its own ladder of `if` statements over the same five values, and each ladder makes slightly different assumptions. When the business adds a "partially shipped" status, you must find and update every ladder, and the compiler cannot tell you which ones you missed. Reading the rules for "paid" means reading every method and mentally filtering. Bugs appear as impossible transitions (a canceled order that gets shipped) because no single place owns the question "what is legal from here?". This is the [Repeated Switches](../repeated-switches/) smell, organized around time.

## Context and forces

- **Behavior depends on mode.** The same request means different things, or is illegal, depending on the object's current state.
- **The rules per state are substantial.** Each state has its own validation, side effects, and allowed transitions, not just a different label.
- **The set of states changes.** New states appear as the business evolves, and each must be added without breaking the others.
- **Transitions must be controlled.** Illegal transitions should be impossible or at least loud, and legal ones should happen in one place.
- **Readers think per state.** Product owners describe the system as "when an order is paid, you can..." and the code should mirror that.
- **Too many small classes hurt too.** For a handful of trivial states, a class per state is ceremony.

## Solution

Define an interface (or abstract class) that declares every state-dependent operation. Write one class per state that implements those operations as that state requires. The object whose behavior varies, called the context, holds a reference to its current state object and forwards each state-dependent request to it. When a state decides that the context should move on, it tells the context which state comes next.

The participants are:

- **Context**: the object clients use, such as `Order`. It holds the current state and the data shared across states, and delegates state-dependent requests.
- **State**: the interface for state-dependent behavior, such as `OrderState`. A base class can supply the default "not allowed here" behavior.
- **Concrete states**: `Draft`, `AwaitingPayment`, `Paid`, `Shipped`, `Canceled`. Each implements only what is legal in that state and triggers transitions.

Who decides the next state is a design choice. Letting each state choose its successor (as below) keeps the rules local and makes adding states easy, at the cost of states knowing about each other. Letting the context own a transition table centralizes the graph and keeps states ignorant of each other, which is closer to a table-driven [Finite-State Machine](../finite-state-machine/).

State looks exactly like [Strategy](../strategy/) on a class diagram. The difference is intent and who drives the change. A client picks a strategy, and it rarely changes during the object's life. State objects are an internal detail that the context swaps by itself, often many times, in response to its own events.

## Structure

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> AwaitingPayment : checkout
    Draft --> Canceled : cancel
    AwaitingPayment --> Paid : recordPayment
    AwaitingPayment --> Canceled : cancel
    Paid --> Shipped : ship
    Paid --> Canceled : cancel (refund due)
    Shipped --> [*]
    Canceled --> [*]
```

Each box is a concrete state class, and each arrow is a method that some state implements by calling `order.transitionTo(next)`. Any method not shown on a state's outgoing arrows falls through to the base class and throws. The `Order` context stays the same object throughout; only its private `state` reference moves.

## Example

The base class makes every operation illegal by default, so each state lists only what it permits. States hold no data of their own, so a single shared instance of each is enough.

```typescript
type OrderStatus = "draft" | "awaiting-payment" | "paid" | "shipped" | "canceled";

interface LineItem {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

class InvalidTransition extends Error {
  constructor(readonly status: OrderStatus, readonly action: string) {
    super(`Cannot ${action} an order that is ${status}`);
    this.name = "InvalidTransition";
  }
}

abstract class OrderState {
  abstract readonly status: OrderStatus;

  addItem(_order: Order, _item: LineItem): void { this.reject("add items to"); }
  checkout(_order: Order): void { this.reject("check out"); }
  recordPayment(_order: Order, _amountCents: number): void { this.reject("pay for"); }
  ship(_order: Order, _trackingNumber: string): void { this.reject("ship"); }
  cancel(_order: Order, _reason: string): void { this.reject("cancel"); }

  protected reject(action: string): never {
    throw new InvalidTransition(this.status, action);
  }
}

class Draft extends OrderState {
  readonly status = "draft";
  addItem(order: Order, item: LineItem): void {
    if (item.quantity <= 0) throw new RangeError("Quantity must be positive");
    order.items.push(item);
  }
  checkout(order: Order): void {
    if (order.items.length === 0) throw new Error("Cannot check out an empty order");
    order.transitionTo(STATES.awaitingPayment);
  }
  cancel(order: Order, reason: string): void {
    order.cancelReason = reason;
    order.transitionTo(STATES.canceled);
  }
}

class AwaitingPayment extends OrderState {
  readonly status = "awaiting-payment";
  recordPayment(order: Order, amountCents: number): void {
    if (amountCents !== order.totalCents) {
      throw new Error(`Expected ${order.totalCents} cents, received ${amountCents}`);
    }
    order.paidCents = amountCents;
    order.transitionTo(STATES.paid);
  }
  cancel(order: Order, reason: string): void {
    order.cancelReason = reason;
    order.transitionTo(STATES.canceled);
  }
}

class Paid extends OrderState {
  readonly status = "paid";
  ship(order: Order, trackingNumber: string): void {
    order.trackingNumber = trackingNumber;
    order.transitionTo(STATES.shipped);
  }
  cancel(order: Order, reason: string): void {
    order.refundDueCents = order.paidCents;
    order.cancelReason = reason;
    order.transitionTo(STATES.canceled);
  }
}

class Shipped extends OrderState {
  readonly status = "shipped";
  // Every operation is rejected; returns are a separate process.
}

class Canceled extends OrderState {
  readonly status = "canceled";
  cancel(): void {
    // Canceling twice is harmless; make it idempotent.
  }
}

const STATES = {
  draft: new Draft(),
  awaitingPayment: new AwaitingPayment(),
  paid: new Paid(),
  shipped: new Shipped(),
  canceled: new Canceled(),
} as const;
```

The context forwards every state-dependent call and records each transition:

```typescript
class Order {
  private state: OrderState = STATES.draft;
  readonly items: LineItem[] = [];
  readonly history: string[] = [];
  paidCents = 0;
  refundDueCents = 0;
  trackingNumber?: string;
  cancelReason?: string;

  constructor(readonly id: string) {}

  get status(): OrderStatus {
    return this.state.status;
  }

  get totalCents(): number {
    return this.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
  }

  addItem(item: LineItem): void { this.state.addItem(this, item); }
  checkout(): void { this.state.checkout(this); }
  recordPayment(amountCents: number): void { this.state.recordPayment(this, amountCents); }
  ship(trackingNumber: string): void { this.state.ship(this, trackingNumber); }
  cancel(reason: string): void { this.state.cancel(this, reason); }

  /** For state objects only. */
  transitionTo(next: OrderState): void {
    this.history.push(`${this.state.status} -> ${next.status}`);
    this.state = next;
  }
}

const order = new Order("ord-1042");
order.addItem({ sku: "KETTLE-01", quantity: 1, unitPriceCents: 4_999 });
order.checkout();
order.recordPayment(4_999);
order.ship("1Z999AA10123456784");

try {
  order.cancel("customer changed their mind");
} catch (error) {
  if (error instanceof InvalidTransition) console.log(error.message);
  // "Cannot cancel an order that is shipped"
}

console.log(order.status);  // "shipped"
console.log(order.history); // ["draft -> awaiting-payment", "awaiting-payment -> paid", "paid -> shipped"]
```

To read every rule for a paid order, you open one class. To add a "partially shipped" state, you write one new class and change the one or two states that lead into it. Nothing else moves.

When states carry no behavior beyond "which transitions are legal", a data-driven table is the lighter tool, and it is worth knowing where the line is:

```typescript
type OrderEvent = "checkout" | "pay" | "ship" | "cancel";

const transitions: Record<OrderStatus, Partial<Record<OrderEvent, OrderStatus>>> = {
  draft: { checkout: "awaiting-payment", cancel: "canceled" },
  "awaiting-payment": { pay: "paid", cancel: "canceled" },
  paid: { ship: "shipped", cancel: "canceled" },
  shipped: {},
  canceled: {},
};

function next(status: OrderStatus, event: OrderEvent): OrderStatus {
  const target = transitions[status][event];
  if (!target) throw new Error(`${event} is not allowed when ${status}`);
  return target;
}
```

The table shows the whole graph on one screen. The State pattern earns its place once each state needs its own validation and side effects, like the refund in `Paid.cancel`.

## When to use

- An object's behavior depends on its mode, and you find the same conditional on a status field in many methods.
- Each state has meaningful, distinct behavior: different validation, different side effects, different legal operations.
- The lifecycle is likely to grow new states, and you want to add them without editing every method.
- You need a clear, reviewable answer to "what can happen from here?" for each state, for example in order, payment, document approval, or connection handling.
- Protocol handlers and parsers, where the meaning of the next input depends on what came before.
- Game characters and user interface tools whose controls behave differently while jumping, dragging, or editing.

## When to not use

- There are two or three states with trivial differences. A status field and a small `switch` are easier to read.
- States differ only in which transitions are legal. A transition table or a [Finite-State Machine](../finite-state-machine/) library keeps the graph visible in one place.
- The caller, not the object, chooses the behavior and keeps it. That is [Strategy](../strategy/).
- You can make illegal states impossible at compile time instead. With [Typestate](../typestate/) or [Make Illegal States Unrepresentable](../make-illegal-states-unrepresentable/), a `ShippedOrder` simply has no `cancel` method, and the mistake never compiles.
- The lifecycle is persisted and processed by many services. Model it as explicit status data plus events; scattering it across in-memory objects in each service invites disagreement.

## Trade-offs

| Pros | Cons |
| --- | --- |
| All the rules for one state live in one class | Behavior for one operation is spread across many classes |
| Adding a state rarely touches existing states | The number of classes grows with the number of states |
| Illegal operations fail loudly and consistently | Concrete states often need access to context internals, which widens the context's interface |
| Transitions are explicit and easy to log or audit | When states choose successors, the overall graph is not visible in any single place |
| Removes large conditionals on a status field | Persisting and restoring the state object needs a mapping to and from a status value |

The central tension is between organizing code by state and organizing it by operation. Conditionals group everything about `cancel` in one method; the State pattern groups everything about `Paid` in one class. Neither is free. Pick the axis along which your changes arrive: if the business keeps adding states, organize by state; if it keeps adding operations that every state must answer, the conditional or a table may hurt less.

## Implementation notes

- **Share stateless state objects.** If states hold no per-order data, one instance of each serves every context, which is the [Flyweight](../flyweight/) idea. If a state needs its own data (a retry count, a timer), create a fresh instance per transition.
- **Keep `transitionTo` narrow.** TypeScript has no friend classes, so a public method is common. Document it as internal, or pass states a small callback instead of the whole context.
- **Persist the status, not the object.** Store `order.status` in the database and map it back to a state instance on load with a lookup table. Make the mapping exhaustive with a `Record<OrderStatus, OrderState>` so a new status cannot be forgotten.
- **Put entry and exit actions in one place.** If every arrival in `Paid` must send a receipt, add `onEnter` and `onExit` hooks called by `transitionTo` instead of repeating the call in every predecessor.
- **Log transitions.** A transition history, like `history` above, is cheap and invaluable in support tickets.
- **Watch for state explosion.** If two independent aspects vary (payment and fulfillment), a single state class per combination multiplies quickly. Split into two state machines or use hierarchical statecharts.
- **Test per state.** Put the context in a given state, attempt every operation, and assert on the result or the rejection. A table-driven test over the transition graph catches regressions cheaply.
- **Arrive by refactoring.** [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/) is the stepwise route from status checks to state classes.

## Known uses

- The Design Patterns book's motivating example is a TCP connection whose `open`, `close`, and `acknowledge` requests behave differently in the established, listening, and closed states.
- Drawing editors model the active tool (select, create shape, text) as the current state that interprets mouse events; the book cites the HotDraw and Unidraw frameworks for this.
- Game engines commonly model character and AI behavior as state objects, as described in Robert Nystrom's *Game Programming Patterns*.
- Statechart libraries such as XState for JavaScript and Spring Statemachine for Java implement the table-driven and hierarchical relatives of the pattern.

## Related patterns

- [Strategy](../strategy/): the same structure, but the client chooses the behavior and it seldom changes; with State, the object changes its own behavior as its state changes.
- [Finite-State Machine](../finite-state-machine/): the underlying model; State is one implementation of it, best when states have rich behavior.
- [Typestate](../typestate/): encodes states in types so illegal operations do not compile, rather than failing at run time.
- [Make Illegal States Unrepresentable](../make-illegal-states-unrepresentable/): the design principle behind modeling each state's data as its own type.
- [Replace Conditional with Polymorphism](../replace-conditional-with-polymorphism/): the refactoring that turns status conditionals into state classes.
- [Repeated Switches](../repeated-switches/): the smell that most often signals a missing State.
- [Flyweight](../flyweight/): how stateless state objects are shared across many contexts.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for State.
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. Builds a gumball machine with the State pattern.
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014, "State". <https://gameprogrammingpatterns.com/state.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. See "Replace Conditional with Polymorphism". <https://martinfowler.com/books/refactoring.html>
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. Compares nested switches, transition tables, and the State pattern for finite-state machines.
- David Harel, "Statecharts: A Visual Formalism for Complex Systems", *Science of Computer Programming*, 1987. The origin of hierarchical state machines.
- Refactoring.Guru, "State". <https://refactoring.guru/design-patterns/state>
- Wikipedia, "State pattern". <https://en.wikipedia.org/wiki/State_pattern>
