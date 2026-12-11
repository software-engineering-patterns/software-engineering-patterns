---
title: Observer
slug: observer
category: object-oriented-design
kind: pattern
summary: Let an object announce its changes to any number of interested objects through a subscription interface, so the announcer never needs to know who is listening or what they do with the news.
aliases:
  - Dependents
  - Publish-Subscribe
  - Listener
tags:
  - gof
  - behavioral
  - events
  - decoupling
related:
  - publish-subscribe-channel
  - mediator
  - signals
  - model-view-controller
  - domain-event
  - event-driven-architecture
  - command
---

# Observer

## Summary

Observer lets one object (the subject) keep a list of dependents (the observers) and notify them automatically whenever its state changes. The subject knows only that its observers implement a small notification interface, so you can add, remove, or replace reactions to a change without touching the code that makes the change. Every `addEventListener` call in a browser is an instance of it.

## Also known as

Dependents, Publish-Subscribe, Listener. The [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) book lists the first two; "Dependents" comes from the Smalltalk-80 mechanism the pattern grew out of. "Listener" is the everyday name in Java, JavaScript, and most user interface toolkits. Today "publish-subscribe" usually means something bigger, a broker-based messaging style, which this page distinguishes below.

## Intent

Define a one-to-many dependency between objects so that when one object changes state, all its dependents are notified and updated automatically, without the changing object being coupled to the concrete classes of its dependents.

## Problem

Take the inventory ledger of a small online store. It records every stock adjustment: goods received, orders picked, damaged items written off. When the ledger was first written, it did one thing after each adjustment: save the new quantity.

Then purchasing asked for an alert when a product drops below its reorder point. The storefront team needed the product page cache cleared so customers stop seeing "in stock" on items that sold out. Finance wanted an audit trail. Customer support wanted a live dashboard. Each request added a line to `adjust()`:

```typescript
adjust(sku: string, delta: number, reason: string): void {
  const after = (this.onHand.get(sku) ?? 0) + delta;
  this.onHand.set(sku, after);
  this.purchasing.checkReorderPoint(sku, after);
  this.storefrontCache.invalidate(sku);
  this.auditLog.append({ sku, delta, reason });
  this.dashboardSocket.broadcast({ sku, after });
}
```

The ledger now imports purchasing, caching, auditing, and websocket code. You cannot test it without four fakes. A failing websocket can abort a stock adjustment that has already been saved. Adding a fifth reaction means editing a class that should only know about stock, and every team that wants to react to stock changes has to negotiate with the team that owns the ledger. The dependency arrows point the wrong way: low-level bookkeeping knows about every feature that cares about it.

## Context and forces

- **One change, many reactions.** A single state change matters to several parts of the system, and the list keeps growing.
- **The source should stay ignorant.** The object that changes should not depend on the features that react, or it becomes a hub that every team edits.
- **Reactions come and go at run time.** A dashboard subscribes when a user opens it and must stop when the tab closes.
- **Consistency matters.** Observers need to see the state after the change, not halfway through it.
- **Failures must not spread.** One broken reaction should not stop the others or corrupt the change itself.
- **Implicit flow is hard to follow.** The more you decouple, the harder it is to answer "what happens when stock changes?" by reading code.

## Solution

Give the subject a way to register and unregister observers, and a single notification interface those observers implement. When the subject's state changes, it walks its list and calls each observer. The subject does not care what an observer does, and observers do not care about each other.

The participants are:

- **Subject**: knows its observers and provides `subscribe` and `unsubscribe` operations. In the example it is the `StockLedger`.
- **Observer**: the notification interface, often a single method or, in TypeScript, a function type such as `(event: StockChanged) => void`.
- **Concrete subject**: holds the state of interest and notifies observers when it changes.
- **Concrete observers**: the reactions, such as the reorder alert and the cache invalidation. Each keeps whatever state it needs to stay consistent with the subject.

There are two ways to deliver the news. In the **push model** the subject sends the details of the change (which product, quantity before and after). In the **pull model** it sends only "something changed" and observers query the subject for what they need. Push is more efficient and keeps observers from depending on the subject's query interface; pull keeps the notification small and lets each observer read exactly what it wants. Most modern code pushes a typed event object.

Observer is an application of the [Dependency Inversion Principle](../dependency-inversion-principle/): the ledger depends on an abstraction it owns (the listener type), and the features depend on the ledger, never the other way around.

## Structure

```mermaid
classDiagram
    class Observable~E~ {
        <<interface>>
        +subscribe(listener, options) Subscription
    }
    class Subject~E~ {
        -listeners: Set~Listener~
        +subscribe(listener, options) Subscription
        +emit(event)
    }
    class StockLedger {
        -onHand: Map
        +stockChanged: Observable~StockChanged~
        +adjust(sku, delta, reason)
    }
    class ReorderAlert
    class CacheInvalidator
    class AuditTrail
    Observable <|.. Subject
    StockLedger *-- Subject : owns
    Subject o--> "0..*" ReorderAlert : notifies
    Subject o--> "0..*" CacheInvalidator : notifies
    Subject o--> "0..*" AuditTrail : notifies
```

The ledger owns a `Subject` and exposes it to the outside world only as an `Observable`, so callers can subscribe but cannot fake a stock change. After each adjustment the ledger emits a `StockChanged` event. The subject calls each registered listener in turn. Listeners never call each other, and the ledger never learns their concrete types.

## Example

First, a small reusable subject. It returns a subscription handle instead of asking callers to keep a reference to their function, supports cancellation through an `AbortSignal`, iterates over a snapshot so listeners can unsubscribe during a notification, and isolates failures so one bad listener does not starve the rest.

```typescript
type Listener<E> = (event: E) => void;

interface Subscription {
  unsubscribe(): void;
}

interface Observable<E> {
  subscribe(listener: Listener<E>, options?: { signal?: AbortSignal }): Subscription;
}

class Subject<E> implements Observable<E> {
  private readonly listeners = new Set<Listener<E>>();

  constructor(private readonly onListenerError: (error: unknown) => void = console.error) {}

  subscribe(listener: Listener<E>, options: { signal?: AbortSignal } = {}): Subscription {
    // Wrap so the same function can be subscribed twice and removed independently.
    const entry: Listener<E> = (event) => listener(event);
    this.listeners.add(entry);
    const unsubscribe = (): void => {
      this.listeners.delete(entry);
    };
    options.signal?.addEventListener("abort", unsubscribe, { once: true });
    return { unsubscribe };
  }

  emit(event: E): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(event);
      } catch (error) {
        this.onListenerError(error);
      }
    }
  }

  get size(): number {
    return this.listeners.size;
  }
}
```

The ledger owns the subject and publishes a typed, immutable event after its own state is consistent:

```typescript
interface StockChanged {
  readonly sku: string;
  readonly before: number;
  readonly after: number;
  readonly reason: string;
  readonly at: Date;
}

class StockLedger {
  private readonly onHand = new Map<string, number>();
  private readonly changes = new Subject<StockChanged>();
  readonly stockChanged: Observable<StockChanged> = this.changes;

  quantity(sku: string): number {
    return this.onHand.get(sku) ?? 0;
  }

  adjust(sku: string, delta: number, reason: string): void {
    const before = this.quantity(sku);
    const after = before + delta;
    if (after < 0) throw new RangeError(`Cannot remove ${-delta} of ${sku}; only ${before} on hand`);
    this.onHand.set(sku, after);
    // Notify last, once the ledger is consistent.
    this.changes.emit({ sku, before, after, reason, at: new Date() });
  }
}
```

Each team wires up its own reaction without editing the ledger:

```typescript
const ledger = new StockLedger();

const reorderPoints = new Map([["KETTLE-01", 5], ["MUG-02", 20]]);
const reorderQueue: string[] = [];
ledger.stockChanged.subscribe(({ sku, before, after }) => {
  const point = reorderPoints.get(sku);
  // Fire only when crossing the threshold, not on every sale below it.
  if (point !== undefined && before > point && after <= point) reorderQueue.push(sku);
});

const productPageCache = new Map<string, string>([["KETTLE-01", "<html>...</html>"]]);
ledger.stockChanged.subscribe(({ sku }) => productPageCache.delete(sku));

const auditTrail: string[] = [];
ledger.stockChanged.subscribe((e) =>
  auditTrail.push(`${e.at.toISOString()} ${e.sku} ${e.before} -> ${e.after} (${e.reason})`),
);

// A support dashboard listens only while it is open.
const dashboard = new AbortController();
ledger.stockChanged.subscribe((e) => console.log("live:", e.sku, e.after), { signal: dashboard.signal });

ledger.adjust("KETTLE-01", 8, "received PO-7731");
ledger.adjust("KETTLE-01", -4, "order 1042");
dashboard.abort(); // the tab closed; no more live updates
ledger.adjust("KETTLE-01", -1, "order 1043");

console.log(reorderQueue);          // ["KETTLE-01"]
console.log(productPageCache.size); // 0
console.log(auditTrail.length);     // 3
```

The ledger now has no imports from purchasing, caching, or auditing. Its tests check quantities and, if they care, subscribe a listener that records events into an array.

## When to use

- A change in one object must trigger reactions in others, and you do not want the changing object to know what those reactions are.
- The set of interested parties varies at run time: views open and close, plugins load, sessions start and end.
- Several independent features react to the same in-process event and are owned by different people.
- You are building a user interface where views must stay in sync with a model, the original home of the pattern in [Model-View-Controller](../model-view-controller/).
- A lower layer needs to inform a higher layer without depending on it, for example a domain object reporting a [Domain Event](../domain-event/) to application code.

## When to not use

- There is exactly one reaction and it is part of the same use case. A direct method call is clearer and easier to debug.
- The reaction must succeed for the change to count (charge the card, then mark the order paid). Hiding a required step behind a notification makes failures easy to ignore; call it explicitly or use a transaction.
- The listeners live in other processes or must survive restarts. Use a [Publish-Subscribe Channel](../publish-subscribe-channel/) with a broker, which adds durability, retries, and delivery guarantees that an in-memory list cannot give you.
- Many objects need to coordinate with each other in complex ways. Lots of observers observing each other becomes a web of hidden calls; a [Mediator](../mediator/) centralizes that logic instead.
- You are deriving values from other values in a user interface. [Signals](../signals/) and similar reactive primitives track dependencies automatically and avoid redundant recomputation, which hand-written observers do not.

## Trade-offs

| Pros | Cons |
| --- | --- |
| The subject is decoupled from concrete observers; dependencies point from features to the core | Control flow is implicit; "what happens when this changes?" needs a debugger or a search, not a read |
| New reactions are added without editing the subject | Forgotten subscriptions keep objects alive and keep running (the lapsed listener problem) |
| Observers can be added and removed at run time | Notification order is usually unspecified, and code that silently depends on it breaks later |
| Each reaction is small and testable alone | A cheap change can trigger an expensive cascade of updates, including update loops |
| Broadcast is natural: one emit reaches every interested party | Error handling is awkward: who hears about a failure in a listener the subject never knew about? |

The central tension is decoupling against traceability. Observer makes the subject ignorant of its dependents, which is the whole point, and that same ignorance makes the system's behavior harder to see. A direct call can be followed with "go to definition"; a notification cannot. Use Observer at real boundaries where the source truly should not know about the reactions, keep event types explicit and few, and give each observer one clear job so that the hidden graph stays small enough to hold in your head.

## Implementation notes

- **Notify after the state is consistent.** Emit at the end of the mutating method. If observers can see a half-updated subject, they will read wrong values, and if they call back into the subject they can corrupt it.
- **Always offer a way out.** Return an unsubscribe function or a disposable handle, or accept an `AbortSignal`. The [lapsed listener problem](https://en.wikipedia.org/wiki/Lapsed_listener_problem), where a subject keeps a dead view alive, is the most common Observer bug in long-running applications. Weak references help in some languages but make delivery depend on garbage collection timing.
- **Iterate over a snapshot.** Observers often unsubscribe, or subscribe others, during a notification. Copying the list first avoids skipped or doubled calls.
- **Guard against re-entrancy and loops.** If an observer changes the subject, the subject emits again while still emitting. Either forbid it, queue nested notifications until the current pass finishes, or make updates idempotent so loops die out.
- **Decide on synchronous or asynchronous delivery.** Synchronous delivery is predictable and lets exceptions surface; asynchronous delivery (with `queueMicrotask` or a queue) keeps the subject fast but loses ordering and stack traces. Node.js `EventEmitter` is synchronous by design.
- **Batch noisy subjects.** A bulk import that changes ten thousand rows should not send ten thousand notifications. Coalesce changes and emit once per batch.
- **Type the events.** A discriminated union or one subject per event type gives observers compile-time checking. Stringly typed event names are where listener typos hide.
- **Test observers as plain functions.** Feed them an event and assert on the outcome. Test the subject by subscribing a spy and checking what it received.

## Known uses

- The browser DOM: `EventTarget.addEventListener`, plus `MutationObserver`, `IntersectionObserver`, and `ResizeObserver`, which carry the pattern in their names.
- Node.js `EventEmitter`, the base of streams, HTTP servers, and much of the standard library.
- Java's `java.util.Observable` and `Observer`, deprecated in Java 9, and the JavaBeans `PropertyChangeListener` that replaced them in practice.
- .NET events and the `IObservable<T>` and `IObserver<T>` interfaces in the base class library.
- RxJS and the other ReactiveX libraries, which extend Observer with completion, errors, and composable operators.
- The Smalltalk-80 dependents mechanism behind the original Model-View-Controller.

## Related patterns

- [Publish-Subscribe Channel](../publish-subscribe-channel/): the messaging cousin; a broker sits between publishers and subscribers, often across processes, with durability. Observer is in-process and direct.
- [Mediator](../mediator/): centralizes how many objects interact; Observer distributes reactions and keeps the source ignorant. Mediators are often implemented with observers.
- [Signals](../signals/): reactive values that track their dependencies automatically, a refinement of Observer for derived user interface state.
- [Model-View-Controller](../model-view-controller/): the architecture in which Observer keeps views in sync with models.
- [Domain Event](../domain-event/): names the business fact that happened; Observer is one way to deliver it inside a process.
- [Event-Driven Architecture](../event-driven-architecture/): applies the same idea at system scale, with events crossing service boundaries.
- [Command](../command/): turns a request into an object; observers often receive or enqueue commands rather than acting directly.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Observer.
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. Chapter 2 builds a weather station with Observer.
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014, "Observer". <https://gameprogrammingpatterns.com/observer.html>
- Martin Fowler, "GUI Architectures", martinfowler.com, 2006. Explains Observer Synchronization in Model-View-Controller and its successors. <https://martinfowler.com/eaaDev/uiArchs.html>
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. Includes a chapter that derives Observer step by step.
- Node.js documentation, "Events". <https://nodejs.org/api/events.html>
- MDN Web Docs, "EventTarget". <https://developer.mozilla.org/en-US/docs/Web/API/EventTarget>
- ReactiveX, project site and introduction. <https://reactivex.io/>
- Wikipedia, "Observer pattern". <https://en.wikipedia.org/wiki/Observer_pattern>
