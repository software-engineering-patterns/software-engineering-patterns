---
title: Finite-State Machine
slug: finite-state-machine
category: object-oriented-design
kind: pattern
summary: Model a component's lifecycle as a fixed set of named states and explicit, event-driven transitions between them, so that every allowed change is declared and every other change is rejected.
aliases:
  - FSM
  - State machine
  - Finite automaton
tags:
  - state
  - behavioral
  - modeling
  - workflow
related:
  - state
  - typestate
  - make-illegal-states-unrepresentable
  - reducer
  - saga
  - process-manager
  - event-sourcing
  - algebraic-data-type
---

# Finite-State Machine

## Summary

A [finite-state machine](https://en.wikipedia.org/wiki/Finite-state_machine) (FSM) describes something that is always in exactly one of a finite number of states and moves between them only in response to events, along transitions you have listed in advance. As a design pattern, it replaces scattered boolean flags and ad hoc status checks with one explicit model: the states, the events, the allowed transitions, any guards on them, and the side effects each transition triggers. Anything not in the model is an error you can detect, log, and test.

## Also known as

FSM, state machine, finite automaton. The extended form with nested states, parallel regions, and history is the statechart, introduced by David Harel in 1987 and adopted in UML (Unified Modeling Language) as the [UML state machine](https://en.wikipedia.org/wiki/UML_state_machine).

## Intent

Make the legal lifecycle of a component explicit and enforceable: name every state, name every event, define exactly which event moves which state to which next state, and reject everything else.

## Problem

An order service started with a `status` string and a few booleans. Over two years it grew `isPaid`, `isShipped`, `isCanceled`, `refundIssued`, `trackingNumber`, and `packedAt`. Each endpoint checks a different combination:

```typescript
if (order.isPaid && !order.isCanceled && !order.isShipped) { /* allow cancel with refund */ }
if (order.status === "packed" || (order.isPaid && order.packedAt)) { /* allow ship */ }
```

With six booleans there are 64 combinations, and the database contains several that should be impossible: orders that are both canceled and shipped, refunds on orders that were never paid, a tracking number on a canceled order. A warehouse webhook that arrives late ships an order that a customer canceled a minute earlier. A retry of the payment webhook marks a refunded order as paid again. Nobody can answer the simple question "what can happen to an order that is packed?" without reading five files.

The real lifecycle is small and well understood by the business: placed, paid, packed, shipped, delivered, plus canceled and refunded as endings. The code just never wrote it down in one place.

## Context and forces

- **The domain has a lifecycle.** Orders, payments, tickets, documents, devices, and connections all move through recognizable phases.
- **Events arrive from many sources.** User actions, webhooks, timers, and retries can arrive late, twice, or out of order.
- **Some combinations are illegal.** The model should make them impossible rather than merely discouraged.
- **Behavior depends on the current phase.** "Cancel" means release stock in one state, refund and release in another, and is forbidden in a third.
- **The business wants to see the rules.** A diagram that product owners can review is valuable, and drift between diagram and code is costly.
- **Too much formality hurts.** A two-state toggle does not need a framework, and a huge flat machine with hundreds of transitions becomes unreadable.

## Solution

Model the lifecycle explicitly:

1. **States**: a closed set of names, each with the data that is valid only in that state (a tracking number exists only once shipped).
2. **Events**: a closed set of inputs, each with its payload.
3. **Transition function**: given the current state and an event, return the next state, or reject the event. Optionally, **guards** decide whether a transition is allowed based on data (refunds only within 30 days of delivery).
4. **Effects**: actions that accompany a transition, such as sending an email or releasing stock. Effects attached to transitions make a [Mealy machine](https://en.wikipedia.org/wiki/Mealy_machine); effects attached to entering a state make a [Moore machine](https://en.wikipedia.org/wiki/Moore_machine). Both are fine in practice.
5. **Final states**: states with no outgoing transitions.

Keep the transition function pure: it decides, it does not do. Return the effects as data and let an outer layer perform them. That keeps the machine trivial to test and makes it safe to replay events.

Participants:

- **State type**: the closed set of states and their data.
- **Event type**: the closed set of inputs.
- **Transition function** (or table): the rules, in one place.
- **Runner**: loads the current state, applies an event, persists the result, and executes the returned effects.

How does this relate to the [State](../state/) pattern? State is one object-oriented way to implement an FSM: one class per state, with behavior delegated to the current state object. This page is about the model itself, which can be implemented with State classes, a transition table, a `switch`, or a library. In TypeScript, a discriminated union plus a pure transition function is usually the clearest choice.

## Structure

```mermaid
stateDiagram-v2
    [*] --> placed
    placed --> paid : PAYMENT_CAPTURED
    placed --> canceled : CANCEL
    paid --> packed : PACKED
    paid --> canceled : CANCEL / refund
    packed --> shipped : SHIPPED
    packed --> canceled : CANCEL / refund
    shipped --> delivered : DELIVERED
    delivered --> refunded : REFUND [within 30 days]
    canceled --> [*]
    refunded --> [*]
```

Each arrow is a transition labeled with its event, and, where relevant, a guard in brackets or an effect after a slash. There is no arrow from `shipped` to `canceled`, so a late cancel request after shipping is rejected by construction rather than by a forgotten `if`. `canceled` and `refunded` are final.

## Example

States and events are discriminated unions, so each state carries only the data that is valid in it:

```typescript
interface OrderBase { orderId: string; amountCents: number }

type OrderState =
  | (OrderBase & { status: "placed" })
  | (OrderBase & { status: "paid"; paymentId: string })
  | (OrderBase & { status: "packed"; paymentId: string; parcelId: string })
  | (OrderBase & { status: "shipped"; paymentId: string; parcelId: string; trackingNumber: string })
  | (OrderBase & { status: "delivered"; paymentId: string; deliveredAt: string })
  | (OrderBase & { status: "canceled"; reason: string })
  | (OrderBase & { status: "refunded"; refundReason: string });

type OrderEvent =
  | { type: "PAYMENT_CAPTURED"; paymentId: string }
  | { type: "PACKED"; parcelId: string }
  | { type: "SHIPPED"; trackingNumber: string }
  | { type: "DELIVERED"; at: string }
  | { type: "CANCEL"; reason: string }
  | { type: "REFUND"; requestedAt: string; reason: string };

type Effect =
  | { kind: "email"; template: "order-confirmed" | "order-shipped" | "order-canceled" }
  | { kind: "releaseInventory" }
  | { kind: "refundPayment"; paymentId: string; amountCents: number };

class InvalidTransition extends Error {
  constructor(readonly from: OrderState["status"], readonly event: OrderEvent["type"], detail = "") {
    super(`cannot apply ${event} in state ${from}${detail ? `: ${detail}` : ""}`);
  }
}
```

The transition function is pure and holds every rule. The `never` check at the end makes the compiler complain if someone adds a state and forgets to handle it:

```typescript
const REFUND_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

interface Step { next: OrderState; effects: Effect[] }

function transition(state: OrderState, event: OrderEvent): Step {
  const base: OrderBase = { orderId: state.orderId, amountCents: state.amountCents };
  const refund = (paymentId: string): Effect => ({ kind: "refundPayment", paymentId, amountCents: state.amountCents });

  switch (state.status) {
    case "placed":
      if (event.type === "PAYMENT_CAPTURED")
        return { next: { ...base, status: "paid", paymentId: event.paymentId }, effects: [{ kind: "email", template: "order-confirmed" }] };
      if (event.type === "CANCEL")
        return { next: { ...base, status: "canceled", reason: event.reason }, effects: [{ kind: "releaseInventory" }] };
      break;

    case "paid":
    case "packed":
      if (event.type === "PACKED" && state.status === "paid")
        return { next: { ...state, status: "packed", parcelId: event.parcelId }, effects: [] };
      if (event.type === "SHIPPED" && state.status === "packed")
        return { next: { ...state, status: "shipped", trackingNumber: event.trackingNumber }, effects: [{ kind: "email", template: "order-shipped" }] };
      if (event.type === "CANCEL")
        return {
          next: { ...base, status: "canceled", reason: event.reason },
          effects: [refund(state.paymentId), { kind: "releaseInventory" }, { kind: "email", template: "order-canceled" }],
        };
      break;

    case "shipped":
      if (event.type === "DELIVERED")
        return { next: { ...base, status: "delivered", paymentId: state.paymentId, deliveredAt: event.at }, effects: [] };
      break;

    case "delivered":
      if (event.type === "REFUND") {
        const age = Date.parse(event.requestedAt) - Date.parse(state.deliveredAt);
        if (age > REFUND_WINDOW_MS) throw new InvalidTransition(state.status, event.type, "refund window closed");
        return { next: { ...base, status: "refunded", refundReason: event.reason }, effects: [refund(state.paymentId)] };
      }
      break;

    case "canceled":
    case "refunded":
      break; // final states accept nothing

    default: {
      const unreachable: never = state;
      throw new Error(`unknown state ${JSON.stringify(unreachable)}`);
    }
  }
  throw new InvalidTransition(state.status, event.type);
}
```

The runner is the imperative shell. It loads, decides, saves, then acts:

```typescript
interface OrderRepository {
  load(orderId: string): Promise<{ state: OrderState; version: number }>;
  save(state: OrderState, expectedVersion: number): Promise<void>; // rejects on version conflict
}
interface EffectRunner { run(orderId: string, effect: Effect): Promise<void> }

async function handle(orderId: string, event: OrderEvent, repo: OrderRepository, effects: EffectRunner) {
  const { state, version } = await repo.load(orderId);
  try {
    const { next, effects: toRun } = transition(state, event);
    await repo.save(next, version);
    for (const effect of toRun) await effects.run(orderId, effect);
    return next.status;
  } catch (err) {
    if (err instanceof InvalidTransition) {
      console.warn(err.message); // e.g. a late warehouse webhook after cancellation
      return state.status;
    }
    throw err;
  }
}
```

Because `transition` is pure, replaying a history of events is a fold, and tests need no mocks:

```typescript
const history: OrderEvent[] = [
  { type: "PAYMENT_CAPTURED", paymentId: "pay_71" },
  { type: "PACKED", parcelId: "pcl_19" },
  { type: "SHIPPED", trackingNumber: "1Z999AA10123456784" },
  { type: "DELIVERED", at: "2026-11-20T15:04:00Z" },
];
const initial: OrderState = { orderId: "ord_8812", amountCents: 12_900, status: "placed" };
const current = history.reduce<OrderState>((s, e) => transition(s, e).next, initial);
console.log(current.status); // "delivered"

transition(current, { type: "REFUND", requestedAt: "2026-12-11T09:00:00Z", reason: "damaged" }); // allowed: 21 days
// transition(current, { type: "CANCEL", reason: "changed mind" }) throws InvalidTransition
```

## When to use

- An entity has a recognizable lifecycle: orders, payments, subscriptions, support tickets, documents in review, devices, jobs, network connections.
- Events can arrive late, duplicated, or out of order, and you must reject the ones that no longer apply.
- You are accumulating boolean flags whose combinations include impossible ones.
- The same "what state are we in" checks are repeated across endpoints, handlers, and UI components.
- UI flows with modes: wizards, checkout steps, media players, form submission with loading, error, and retry.
- Parsers, lexers, and protocol handlers, where the formal model is a natural fit.
- The business needs a reviewable diagram of the rules, and you want the code to be the diagram's source of truth.

## When to not use

- There are two states and one transition. A boolean or a nullable field is clearer.
- The behavior is genuinely free-form, such as a document whose fields can be edited in any order with no phases.
- The machine would need hundreds of flat states to express combinations of independent concerns. Use a statechart with parallel regions, or split it into several smaller machines.
- The flow spans services and needs compensation on failure. Model each service locally as an FSM if you like, but coordinate across them with a [Saga](../saga/) or [Process Manager](../process-manager/).
- You only need to prevent misuse at compile time for a short-lived object (open, then write, then close). [Typestate](../typestate/) catches that before the code runs.

## Trade-offs

| Pros | Cons |
| --- | --- |
| All legal transitions in one place; everything else is rejected | Upfront modeling effort; the team must agree on states and events |
| Impossible combinations become unrepresentable | Flat machines explode in size when concerns multiply |
| Pure transition functions are trivial to test and replay | Changing the model needs data migration for entities in removed states |
| Diagrams can be generated from, or checked against, the code | Effects and persistence still need careful, separate handling |
| Late and duplicate events are handled deliberately | Overkill for simple toggles; frameworks add learning cost |

The central tension is between explicitness and flexibility. An FSM says no to everything you did not anticipate, which is exactly what you want for payments and orders and exactly what feels restrictive in an exploratory feature. The more money, safety, or external integrations depend on the lifecycle, the more the explicit model pays for itself.

## Implementation notes

- **Keep transitions pure, effects separate.** Return effects as data. Running them after persisting the new state, or through a [Transactional Outbox](../transactional-outbox/), avoids sending an email for a transition that was never saved.
- **Persist the state, not the booleans.** Store one `status` column plus state-specific fields, and add a database check constraint so invalid statuses cannot be written by other code.
- **Use optimistic concurrency.** Two events for the same entity can race; a version check on save makes the loser retry against the new state.
- **Decide how to treat rejected events.** Late webhooks are normal. Log and acknowledge them rather than failing loudly, but alert on rejections that indicate bugs.
- **Table-driven variants.** For large machines, a `Record<Status, Partial<Record<EventType, Handler>>>` table is easier to scan and can generate the diagram. Libraries such as XState add statechart features (nesting, parallel states, delayed transitions) and visualization.
- **Event sourcing fits naturally.** If you store events, the current state is the fold of the transition function over them; see [Event Sourcing](../event-sourcing/).
- **Testing.** Test each transition, each guard boundary, and a sample of illegal pairs. Property-based tests can generate random event sequences and assert that invariants hold in every reachable state.

## Known uses

- TCP's connection lifecycle is specified as a state machine (LISTEN, SYN-SENT, ESTABLISHED, and so on) in RFC 9293.
- Regular expression engines and lexer generators such as lex and flex compile patterns into finite automata.
- AWS Step Functions defines workflows as state machines in the Amazon States Language.
- XState implements statecharts for JavaScript and TypeScript applications, and its design draws on the W3C SCXML (State Chart XML) specification.
- Game AI commonly uses state machines for character behavior, as described in Robert Nystrom's *Game Programming Patterns*.

## Related patterns

- [State](../state/): an object-oriented implementation of an FSM, with one class per state; the FSM is the model, State is one way to code it.
- [Typestate](../typestate/): encodes the state machine in the type system so illegal calls fail to compile.
- [Make Illegal States Unrepresentable](../make-illegal-states-unrepresentable/): the principle behind giving each state its own data shape.
- [Reducer](../reducer/): a pure `(state, event) => state` function; an FSM transition function is a reducer with a closed set of states.
- [Saga](../saga/) and [Process Manager](../process-manager/): coordinate long-running, cross-service workflows, often implemented as persistent state machines.
- [Event Sourcing](../event-sourcing/): stores the events, and replays them through the transition function to rebuild state.
- [Algebraic Data Type](../algebraic-data-type/): the discriminated unions used here to model states and events.

## References and further reading

- David Harel, "Statecharts: A Visual Formalism for Complex Systems", *Science of Computer Programming*, 8(3), 1987. <https://doi.org/10.1016/0167-6423(87)90035-9>
- John E. Hopcroft, Rajeev Motwani, and Jeffrey D. Ullman, *Introduction to Automata Theory, Languages, and Computation*, 3rd edition, Addison-Wesley, 2006.
- Miro Samek, *Practical UML Statecharts in C/C++: Event-Driven Programming for Embedded Systems*, 2nd edition, Newnes, 2008.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The State pattern.
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014. Chapter "State". <https://gameprogrammingpatterns.com/state.html>
- W3C, "State Chart XML (SCXML): State Machine Notation for Control Abstraction", W3C Recommendation, 2015. <https://www.w3.org/TR/scxml/>
- Stately, XState documentation. <https://stately.ai/docs>
- Wikipedia, "Finite-state machine". <https://en.wikipedia.org/wiki/Finite-state_machine>
