---
title: Memento
slug: memento
category: object-oriented-design
kind: pattern
summary: Capture an object's internal state in an opaque snapshot that another object can keep and later hand back, so the state can be restored without breaking encapsulation.
aliases:
  - Token
  - Snapshot
tags:
  - gof
  - behavioral
  - undo
  - encapsulation
related:
  - command
  - iterator
  - prototype
  - immutable-object
  - copy-on-write
  - snapshot-event-sourcing
  - event-sourcing
  - optimistic-ui
---

# Memento

## Summary

Memento lets an object (the originator) package its state into a snapshot that only it knows how to read. Another object (the caretaker) stores those snapshots and returns one when it is time to roll back, but cannot look inside or change them. You get undo, checkpoints, and "what if" experiments without exposing the originator's fields to the rest of the program.

## Also known as

Token, the alias listed in the [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) book. In everyday use people say snapshot or checkpoint.

## Intent

Without violating [encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)), capture and externalize an object's internal state so that the object can be restored to this state later. The two halves of that sentence pull against each other, and the pattern exists to satisfy both: state leaves the object, yet nobody but the object can read it.

## Problem

Consider the quote builder a B2B sales team uses to price office furniture for corporate customers. A quote has line items, quantities, a negotiated discount, an expiry date, and a set of business rules: discounts above 40% are not allowed, quantities must be positive, and the total must stay above a margin floor before the quote can be sent.

Sales reps asked for three things:

- **Undo**, several steps deep, because they experiment while on the phone with customers.
- **What-if scenarios**: "show me the total with a 5% list price increase and a 15% discount, and if it falls below the floor, put everything back."
- **Safe bulk operations**: repricing every line should either fully succeed or leave the quote untouched.

The quick solution was to let the history component copy the quote's fields: `history.push({ lines: quote.lines, discount: quote.discount, ... })`. That forced the `Quote` class to expose every field with a public getter and setter so the history could read and write them. Within weeks, other code started using those setters directly, bypassing the discount validation, and a quote with a 55% discount reached a customer. When the team added a `validUntil` field, the history did not copy it, so undo silently left the expiry date changed. And because `quote.lines` was a mutable array shared between the quote and the history, editing a quantity changed the "saved" copy too.

The underlying problem: rolling back requires someone outside the object to hold its state, and the obvious way to do that breaks the object's ability to protect its own invariants.

## Context and forces

- **State must be stored outside the object.** Undo stacks, checkpoints, and drafts live in other components with other lifetimes.
- **The object must keep control of its invariants.** Opening up all fields so they can be saved and restored invites misuse.
- **The saved state must be complete and consistent.** A snapshot that misses a field, or shares a mutable reference, is worse than none.
- **Snapshots can be expensive.** Copying a large object graph for every keystroke costs memory and time.
- **The holder should not depend on the format.** If the history component knows the quote's fields, every field change ripples into it.

## Solution

Let the originator create the snapshot itself. It returns a memento object whose contents are visible only to the originator. The caretaker receives mementos, stores them however it likes, and later passes one back to the originator's `restore` method. The caretaker sees only a narrow interface (perhaps a label and a timestamp); the originator sees the full state.

The participants are:

- **Originator**: the object whose state is saved, such as `Quote`. It creates mementos of its current state and restores itself from them.
- **Memento**: the snapshot. It exposes a narrow interface to everyone else and a wide one to the originator.
- **Caretaker**: keeps mementos without examining or modifying them, such as `QuoteHistory` with its undo and redo stacks.

C++ implements the "wide interface for the originator, narrow interface for everyone else" split with `friend` classes. TypeScript has no friends, but a module-scoped `WeakMap` from memento to state gives the same effect: the caretaker holds an object with only a label, and only code in the originator's module can look up the state behind it.

The cost of a snapshot depends on how state is represented. If the originator's state is mutable, the memento must hold a deep copy. If the state is an [Immutable Object](../immutable-object/) that is replaced on every change, a snapshot is just a reference, and successive snapshots share most of their structure. That idea, close to [Copy-on-Write](../copy-on-write/), is what makes undo cheap in modern state libraries.

## Structure

```mermaid
classDiagram
    class Quote {
        -state: QuoteState
        +addLine(line)
        +applyDiscount(percent)
        +save(label) QuoteMemento
        +restore(memento)
    }
    class QuoteMemento {
        +label: string
        +takenAt: Date
    }
    class QuoteState {
        <<private to Quote module>>
        lines
        discountPercent
        validUntil
    }
    class QuoteHistory {
        -undoStack: QuoteMemento[]
        -redoStack: QuoteMemento[]
        +record(label, change)
        +undo()
        +redo()
    }
    Quote ..> QuoteMemento : creates
    Quote ..> QuoteState : reads behind memento
    QuoteHistory o--> QuoteMemento : stores, never inspects
    QuoteHistory --> Quote : save and restore
```

`QuoteHistory` asks the `Quote` to save itself before each change and pushes the resulting memento on its undo stack. To undo, it hands a memento back to `Quote.restore`. The memento carries only a label and a timestamp in its public shape; the full `QuoteState` sits behind it in storage that only the quote's module can read.

## Example

The originator keeps its state as one immutable value and replaces it on every change. That makes snapshots constant-time and guarantees that nobody can mutate a saved state:

```typescript
// quote.ts
export interface QuoteLine {
  readonly sku: string;
  readonly description: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

interface QuoteState {
  readonly customerId: string;
  readonly lines: readonly QuoteLine[];
  readonly discountPercent: number;
  readonly validUntil: string;
}

// The narrow interface everyone else sees.
export interface QuoteMemento {
  readonly label: string;
  readonly takenAt: Date;
}

// The wide interface: only this module can read what a memento holds.
const snapshots = new WeakMap<QuoteMemento, { owner: Quote; state: QuoteState }>();

export class Quote {
  private state: QuoteState;

  constructor(customerId: string, validUntil: string) {
    this.state = { customerId, lines: [], discountPercent: 0, validUntil };
  }

  addLine(line: QuoteLine): void {
    if (line.quantity <= 0) throw new RangeError("quantity must be positive");
    this.state = { ...this.state, lines: [...this.state.lines, Object.freeze({ ...line })] };
  }

  applyDiscount(percent: number): void {
    if (percent < 0 || percent > 40) throw new RangeError("discount must be between 0 and 40 percent");
    this.state = { ...this.state, discountPercent: percent };
  }

  repriceAll(factor: number): void {
    const lines = this.state.lines.map((l) => ({ ...l, unitPriceCents: Math.round(l.unitPriceCents * factor) }));
    this.state = { ...this.state, lines };
  }

  extend(validUntil: string): void {
    this.state = { ...this.state, validUntil };
  }

  get totalCents(): number {
    const gross = this.state.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    return Math.round(gross * (1 - this.state.discountPercent / 100));
  }

  save(label: string): QuoteMemento {
    const memento: QuoteMemento = Object.freeze({ label, takenAt: new Date() });
    snapshots.set(memento, { owner: this, state: this.state }); // immutable, so no copy needed
    return memento;
  }

  restore(memento: QuoteMemento): void {
    const entry = snapshots.get(memento);
    if (!entry || entry.owner !== this) throw new Error("memento does not belong to this quote");
    this.state = entry.state;
  }
}
```

The caretaker manages history. It never sees a line item or a discount:

```typescript
// quote-history.ts
import type { Quote, QuoteMemento } from "./quote";

export class QuoteHistory {
  private readonly undoStack: QuoteMemento[] = [];
  private readonly redoStack: QuoteMemento[] = [];

  constructor(private readonly quote: Quote, private readonly limit = 100) {}

  record<T>(label: string, change: () => T): T {
    const before = this.quote.save(label);
    try {
      const result = change();
      this.undoStack.push(before);
      if (this.undoStack.length > this.limit) this.undoStack.shift();
      this.redoStack.length = 0;
      return result;
    } catch (error) {
      this.quote.restore(before); // a failed change leaves no trace
      throw error;
    }
  }

  undo(): string | undefined {
    const memento = this.undoStack.pop();
    if (!memento) return undefined;
    this.redoStack.push(this.quote.save(memento.label));
    this.quote.restore(memento);
    return memento.label;
  }

  redo(): string | undefined {
    const memento = this.redoStack.pop();
    if (!memento) return undefined;
    this.undoStack.push(this.quote.save(memento.label));
    this.quote.restore(memento);
    return memento.label;
  }

  get entries(): string[] {
    return this.undoStack.map((m) => `${m.takenAt.toISOString()}  ${m.label}`);
  }
}
```

In use, every edit goes through the caretaker, and a what-if experiment is a checkpoint and a conditional restore:

```typescript
import { Quote } from "./quote";
import { QuoteHistory } from "./quote-history";

const quote = new Quote("acme-corp", "2027-01-15");
const history = new QuoteHistory(quote);

history.record("Add standing desks", () =>
  quote.addLine({ sku: "DESK-STD", description: "Standing desk", quantity: 20, unitPriceCents: 48_000 }));
history.record("Add chairs", () =>
  quote.addLine({ sku: "CHAIR-ERG", description: "Ergonomic chair", quantity: 20, unitPriceCents: 32_000 }));
history.record("Volume discount", () => quote.applyDiscount(12));
quote.totalCents; // 1_408_000

history.undo();   // "Volume discount"
quote.totalCents; // 1_600_000
history.redo();

try {
  history.record("Manager override", () => quote.applyDiscount(55));
} catch {
  quote.totalCents; // still 1_408_000; the failed change was rolled back
}

// What-if: raise list prices 5% and offer 15% off; keep it only above the margin floor.
const checkpoint = quote.save("before what-if");
quote.repriceAll(1.05);
quote.applyDiscount(15);
if (quote.totalCents < 1_450_000) quote.restore(checkpoint);
quote.totalCents; // 1_408_000: the scenario came to 1_428_000, below the floor, so it was rolled back
```

Notice what the caretaker could not do: it could not set a 55% discount by writing to a field, it could not forget the `validUntil` field, and it could not corrupt a saved state by mutating an array. Adding a new field to `QuoteState` requires no change to `QuoteHistory`.

## When to use

- You need undo and redo, and reversing each operation by hand would be complex or error-prone.
- You want checkpoints: try an operation or a scenario, and roll back if the result is unacceptable.
- A multistep operation must be all or nothing, and the object has no built-in transaction support.
- Some other component must hold an object's past state, but must not be able to read or change it.
- You show optimistic changes in a user interface and need to revert them if the server rejects the change.
- State is already immutable, so snapshots are nearly free and the pattern costs little.

## When to not use

- The state is huge and mutable, and snapshots would be frequent. Deep copies of large graphs on every change are slow and memory-hungry; store reversible operations with [Command](../command/) instead.
- Each operation has a simple, exact inverse ("add 5" undone by "subtract 5"). A command with an `undo` method is lighter than a full snapshot.
- You need a durable, auditable record of every change and the reason for it. Snapshots tell you what the state was, not what happened; that is [Event Sourcing](../event-sourcing/).
- The state includes external resources: open connections, sent emails, charged payments. A memento restores memory, not the world.
- The object has no invariants worth protecting. If it is a plain data record, copying it with `structuredClone` is fine and the formal pattern adds nothing.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Preserves encapsulation: only the originator reads its state | Snapshots of mutable state require deep copies, which cost time and memory |
| Simplifies the originator; it does not manage its own history | Caretakers do not know how big mementos are and can hoard memory |
| Rollback is exact and complete, including fields added later | Languages without friend access need workarounds to keep mementos opaque |
| Works for arbitrary changes, not only ones with a known inverse | Restoring state skips the domain logic that normally produced it, so side effects and derived data may be out of sync |
| Cheap with immutable state and structural sharing | Persisted mementos need a stable, versioned format, which reintroduces coupling |

The central tension is between storing state and storing operations. A memento records where you were, which makes rollback trivial and exact but can be expensive and says nothing about how you got there. A command records what you did, which is compact and explainable but needs a correct inverse for every operation. Many editors use both: commands for the history, and mementos inside the commands whose inverse is hard to compute.

## Implementation notes

- **Make state immutable if you can.** Replacing a frozen state object on every change turns snapshots into reference copies and rules out accidental mutation of saved states. Libraries such as Immer make this practical for nested data.
- **Otherwise, copy deeply and deliberately.** `structuredClone` handles plain data, maps, sets, and dates, but not class instances with behavior or functions. Write an explicit snapshot method when state includes such objects.
- **Bound the caretaker.** Cap undo history by count or by estimated size. Unbounded stacks are a common memory leak in long editing sessions.
- **Tie mementos to their originator.** Restoring a memento into the wrong object is a subtle bug; the example checks ownership.
- **Store incremental mementos when snapshots are large.** The GoF book notes that when changes happen in a predictable order (as in an undo stack), a memento can record only the change since the previous one.
- **Persisting mementos changes the deal.** A memento saved to disk or local storage for "resume your draft" needs a serializable, versioned format. Treat it as a schema and migrate it, the way [Snapshot Event Sourcing](../snapshot-event-sourcing/) treats its snapshots.
- **Use clones as mementos.** Producing a memento with [Prototype](../prototype/)-style cloning is common when the originator already supports copying itself.
- **Pair with iteration.** An [Iterator](../iterator/) can expose its position as a memento, so a traversal can be paused and resumed elsewhere.
- **Use it for optimistic updates.** Take a memento before applying an [Optimistic UI](../optimistic-ui/) change; if the server rejects it, restore.

## Known uses

- Java Swing's `javax.swing.undo` package includes `StateEdit` and the `StateEditable` interface, where an object stores its state before and after an edit so the edit can be undone by restoring it.
- Redux's documentation on implementing undo history keeps past and future snapshots of the state tree, and Redux DevTools uses recorded states for time-travel debugging.
- Immer produces immutable, structurally shared state snapshots, which many applications use as cheap mementos for undo.
- SQL savepoints (`SAVEPOINT` and `ROLLBACK TO SAVEPOINT`) let a transaction return to an earlier point, the same idea implemented inside a database.
- Virtual machine and file system [snapshots](https://en.wikipedia.org/wiki/Snapshot_(computer_storage)) capture a system's state so it can be restored later, without the user knowing the internal format.
- Video game save states and checkpoints capture the game world so a player can return to it.

## Related patterns

- [Command](../command/): commands can store a memento before executing and restore it on undo; the two are the standard ingredients of undo systems.
- [Iterator](../iterator/): an iterator's position can be captured as a memento to pause and resume a traversal.
- [Prototype](../prototype/): cloning is a convenient way for an originator to produce its memento.
- [Immutable Object](../immutable-object/): immutable state makes mementos cheap and safe, since a snapshot is just a reference.
- [Copy-on-Write](../copy-on-write/): shares unchanged structure between versions, which keeps many snapshots affordable.
- [Snapshot Event Sourcing](../snapshot-event-sourcing/): persists periodic snapshots of an aggregate's state to speed up rebuilding it from events.
- [Event Sourcing](../event-sourcing/): stores the changes rather than the states, so any past state can be rebuilt and explained.
- [Optimistic UI](../optimistic-ui/): reverts to a saved state when a server rejects an optimistic change.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Memento.
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. Covers Memento in the appendix of leftover patterns.
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 50, "Make defensive copies when needed", explains the aliasing bugs that naive snapshots suffer from.
- Chris Okasaki, *Purely Functional Data Structures*, Cambridge University Press, 1998. The foundations of persistent data structures, which make many snapshots cheap.
- Redux, "Implementing Undo History". <https://redux.js.org/usage/implementing-undo-history>
- Immer documentation. <https://immerjs.github.io/immer/>
- Refactoring.Guru, "Memento". <https://refactoring.guru/design-patterns/memento>
- Wikipedia, "Memento pattern". <https://en.wikipedia.org/wiki/Memento_pattern>
