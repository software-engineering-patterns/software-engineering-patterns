---
title: Command
slug: command
category: object-oriented-design
kind: pattern
summary: Turn a request into an object that carries everything needed to perform it, so you can queue, log, retry, or undo it like any other piece of data.
aliases:
  - Action
  - Transaction
tags:
  - gof
  - behavioral
  - undo
  - decoupling
related:
  - memento
  - composite
  - chain-of-responsibility
  - strategy
  - command-message
  - command-query-responsibility-segregation
  - replace-function-with-command
  - event-sourcing
---

# Command

## Summary

Command wraps a request, such as "move 12 units of SKU A-100 from aisle 3 to aisle 7", in an object with a uniform interface, usually `execute()` and often `undo()`. The code that triggers the request (a button, a scheduler, a message consumer) holds only that interface, and the code that knows how to carry it out lives inside the command. Because the request is now a value, you can store it, pass it around, put it in a queue, write it to a log, replay it, or reverse it.

## Also known as

Action and Transaction, both listed in the [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) book. Many user interface toolkits use "action" for commands bound to menus and buttons. Job and task are the usual names when commands go through a background [job queue](https://en.wikipedia.org/wiki/Job_queue).

## Intent

Encapsulate a request as an object, thereby letting you parameterize clients with different requests, queue or log requests, and support undoable operations. That is the GoF intent nearly word for word, and each of its three clauses names a distinct reason to use the pattern.

## Problem

Consider the back-office tool a warehouse team uses to correct inventory. Staff receive pallets, transfer stock between locations, and write off damaged goods. Each action is a few lines that call into the inventory model, and the first version wired them straight into the screen's event handlers.

Then the requests piled up:

- Staff fat-finger quantities, so they want **undo** and **redo**, several steps deep.
- Auditors want a **log** of every adjustment, in order, with who did it and why.
- A cycle count can produce two hundred adjustments that should be **applied as one batch**, and rolled back together if one fails.
- Large transfers should be **queued** and run overnight by a worker process, not in the browser session.
- The same "transfer" operation must be reachable from a button, a keyboard shortcut, a barcode scanner, and an import script.

With logic in the event handlers, each of these is a separate rewrite. Undo needs to remember what each handler did, which means every handler grows its own bookkeeping. The audit log is sprinkled across handlers and drifts out of sync. Queuing requires the worker to call screen code, which it cannot. The problem is that the request exists only as a function call that happens and is gone; there is nothing to hold onto.

## Context and forces

- **Who triggers an action and who performs it should be independent.** A toolbar button should not know about inventory locations.
- **Actions must outlive the moment they are requested.** They are queued, scheduled, retried, or replayed after a crash.
- **Some actions must be reversible.** Reversal needs the information that was true when the action ran.
- **Actions combine.** A batch of adjustments should behave like one action.
- **Uniformity helps infrastructure.** Logging, metrics, permission checks, and retries are easier when every action has the same shape.
- **Ceremony has a cost.** A class per action is a lot of code when a plain function call would do.

## Solution

Define an interface with an `execute` method (and `undo` when you need reversal). For each kind of request, write a concrete command class whose constructor captures the receiver (the object that does the real work) and the parameters. `execute` calls the receiver; `undo` calls it in reverse, using state captured at construction or during execution. The code that triggers actions holds commands, not receivers.

The participants are:

- **Command**: the interface, such as `InventoryCommand` with `execute()`, `undo()`, and a description.
- **Concrete command**: binds a receiver to an action and its arguments, such as `TransferStock`.
- **Receiver**: the domain object that knows how to do the work, such as `Inventory`.
- **Invoker**: asks the command to run and may keep it for later, such as a `CommandHistory` that supports undo and redo, or a queue worker.
- **Client**: creates concrete commands and hands them to an invoker.

A command is close to a [callback](https://en.wikipedia.org/wiki/Callback_(computer_programming)) with extra structure. In a language with first-class functions, a [Closure](../closure/) can play the role of a simple command. The pattern earns its keep when the request needs more than "call me later": a name, an inverse, a serialized form, or a place in a history.

## Structure

```mermaid
classDiagram
    class Client
    class CommandHistory {
        -done: InventoryCommand[]
        -undone: InventoryCommand[]
        +run(command)
        +undo() boolean
        +redo() boolean
    }
    class InventoryCommand {
        <<interface>>
        +description: string
        +execute()
        +undo()
    }
    class ReceiveStock
    class TransferStock
    class MacroCommand {
        -steps: InventoryCommand[]
    }
    class Inventory {
        +quantity(sku, location) number
        +adjust(sku, location, delta)
    }
    Client ..> ReceiveStock : creates
    Client ..> TransferStock : creates
    Client --> CommandHistory : submits
    CommandHistory o--> InventoryCommand
    InventoryCommand <|.. ReceiveStock
    InventoryCommand <|.. TransferStock
    InventoryCommand <|.. MacroCommand
    MacroCommand o--> InventoryCommand : steps
    ReceiveStock --> Inventory : receiver
    TransferStock --> Inventory : receiver
```

The client creates commands bound to the `Inventory` receiver and gives them to the `CommandHistory` invoker. The invoker runs each command and keeps it on an undo stack, without knowing what the command does. `MacroCommand` is a [Composite](../composite/) of commands, so a batch is undone in one step.

## Example

The receiver is ordinary domain code. It does not know commands exist:

```typescript
type Sku = string;
type Location = string;

class Inventory {
  private readonly onHand = new Map<string, number>();

  quantity(sku: Sku, location: Location): number {
    return this.onHand.get(`${sku}@${location}`) ?? 0;
  }

  adjust(sku: Sku, location: Location, delta: number): void {
    const next = this.quantity(sku, location) + delta;
    if (next < 0) throw new Error(`insufficient stock for ${sku} at ${location}`);
    this.onHand.set(`${sku}@${location}`, next);
  }
}
```

Commands capture the receiver and their arguments, and know how to reverse themselves:

```typescript
interface InventoryCommand {
  readonly description: string;
  execute(): void;
  undo(): void;
}

class ReceiveStock implements InventoryCommand {
  constructor(
    private readonly inventory: Inventory,
    private readonly sku: Sku,
    private readonly location: Location,
    private readonly quantity: number,
  ) {}

  get description(): string {
    return `Receive ${this.quantity} x ${this.sku} at ${this.location}`;
  }
  execute(): void { this.inventory.adjust(this.sku, this.location, this.quantity); }
  undo(): void { this.inventory.adjust(this.sku, this.location, -this.quantity); }
}

class TransferStock implements InventoryCommand {
  constructor(
    private readonly inventory: Inventory,
    private readonly sku: Sku,
    private readonly from: Location,
    private readonly to: Location,
    private readonly quantity: number,
  ) {}

  get description(): string {
    return `Transfer ${this.quantity} x ${this.sku} from ${this.from} to ${this.to}`;
  }
  execute(): void {
    this.inventory.adjust(this.sku, this.from, -this.quantity);
    this.inventory.adjust(this.sku, this.to, this.quantity);
  }
  undo(): void {
    this.inventory.adjust(this.sku, this.to, -this.quantity);
    this.inventory.adjust(this.sku, this.from, this.quantity);
  }
}

class MacroCommand implements InventoryCommand {
  constructor(readonly description: string, private readonly steps: readonly InventoryCommand[]) {}

  execute(): void {
    const done: InventoryCommand[] = [];
    try {
      for (const step of this.steps) {
        step.execute();
        done.push(step);
      }
    } catch (error) {
      for (const step of done.reverse()) step.undo(); // all or nothing
      throw error;
    }
  }

  undo(): void {
    for (const step of [...this.steps].reverse()) step.undo();
  }
}
```

The invoker owns history and the audit trail. It treats every command the same way:

```typescript
class CommandHistory {
  private readonly done: InventoryCommand[] = [];
  private readonly undone: InventoryCommand[] = [];

  constructor(private readonly audit: (entry: string) => void) {}

  run(command: InventoryCommand): void {
    command.execute();
    this.done.push(command);
    this.undone.length = 0; // a new action invalidates the redo stack
    this.audit(`do: ${command.description}`);
  }

  undo(): boolean {
    const command = this.done.pop();
    if (!command) return false;
    command.undo();
    this.undone.push(command);
    this.audit(`undo: ${command.description}`);
    return true;
  }

  redo(): boolean {
    const command = this.undone.pop();
    if (!command) return false;
    command.execute();
    this.done.push(command);
    this.audit(`redo: ${command.description}`);
    return true;
  }
}
```

Usage reads like a script of what the warehouse clerk did:

```typescript
const inventory = new Inventory();
const history = new CommandHistory((entry) => console.log(new Date().toISOString(), entry));

history.run(new ReceiveStock(inventory, "A-100", "dock", 40));
history.run(new TransferStock(inventory, "A-100", "dock", "aisle-3", 12));
inventory.quantity("A-100", "aisle-3"); // 12

history.undo(); // the transfer is reversed
inventory.quantity("A-100", "dock");    // 40

history.run(new MacroCommand("Cycle count 2026-12-01", [
  new TransferStock(inventory, "A-100", "dock", "aisle-3", 10),
  new TransferStock(inventory, "A-100", "dock", "aisle-7", 10),
]));
history.undo(); // both transfers reversed in one step
```

To queue a command for a worker process, you cannot send a class instance with a live reference to `Inventory`. Instead, send a plain data form of the command and rebuild it on the other side. A discriminated union keeps the two sides honest:

```typescript
type InventoryCommandData =
  | { type: "receive"; sku: Sku; location: Location; quantity: number }
  | { type: "transfer"; sku: Sku; from: Location; to: Location; quantity: number };

function hydrate(data: InventoryCommandData, inventory: Inventory): InventoryCommand {
  switch (data.type) {
    case "receive":
      return new ReceiveStock(inventory, data.sku, data.location, data.quantity);
    case "transfer":
      return new TransferStock(inventory, data.sku, data.from, data.to, data.quantity);
  }
}

// Producer: JSON.stringify({ type: "transfer", sku: "A-100", from: "dock", to: "aisle-9", quantity: 300 })
// Worker:   history.run(hydrate(JSON.parse(body) as InventoryCommandData, inventory));
```

When a command needs no undo, no name, and no serialization, a function is enough. `setTimeout(() => sendReminder(orderId), 60_000)` is the Command pattern in its smallest form.

## When to use

- You need undo and redo, and actions can describe their own inverse (or capture what they need to restore, perhaps with a [Memento](../memento/)).
- Requests must be queued, scheduled, retried, or executed by a different process than the one that created them.
- You want an audit log or a replayable record of every state-changing action.
- The same action is triggered from many places (menu, shortcut, command palette, API), and you want one definition with one set of permission checks.
- Several actions must run as a unit, with rollback if one fails (a macro or batch).
- A long function with many local variables is hard to break apart; turning it into a command object gives you fields to share across smaller methods, as in [Replace Function with Command](../replace-function-with-command/).

## When to not use

- The action is a single direct call with no need to delay, record, or reverse it. Calling the method is clearer.
- You want to choose among algorithms that compute an answer. That is [Strategy](../strategy/); a command performs an action, a strategy computes a variation.
- You need to record facts about what happened, not instructions for what to do. Facts are events; see [Event Sourcing](../event-sourcing/) and domain events.
- Undo would require reversing effects you do not control, such as sent emails or charged cards. A naive `undo()` there is a lie; you need compensating actions and a different design.
- The team would end up with one class per button and no shared infrastructure that benefits. Ceremony without payoff is [Speculative Generality](../speculative-generality/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Decouples the trigger (button, scheduler, consumer) from the work | One class (or factory) per action adds many small types |
| Requests become data: storable, loggable, queueable, replayable | Undo logic is easy to get subtly wrong, especially for non-reversible effects |
| Undo and redo fall out of a simple stack | Commands holding live references cannot be serialized; you need a separate data form |
| Uniform interface makes cross-cutting concerns easy to add once | Indirection hides what a button actually does behind a hydrator or registry |
| Batches compose naturally as macro commands | History stacks hold references and can pin large object graphs in memory |

The central tension is between treating an action as a call and treating it as a thing. A call is direct and cheap; a thing can be stored, inspected, and reversed, but every action now needs a class, a name, sometimes an inverse, and often a serialized form. Use Command where at least one of those capabilities is actually needed, and keep plain calls everywhere else.

## Implementation notes

- **Decide how undo works.** Either the command computes its inverse (reverse the delta) or it captures the receiver's prior state before executing and restores it. The first is cheap and precise; the second is simpler for complex changes and is where Memento comes in.
- **Capture what undo needs at execute time.** A "set price" command must remember the old price when it runs, not when it is created, because other commands may have run in between.
- **Clear the redo stack on new actions.** Forgetting this lets redo apply a command to a state it was never meant for.
- **Bound the history.** Cap the undo stack or drop old entries; long sessions otherwise grow without limit.
- **Separate the data form from the behavior.** Queue and persist plain data, then hydrate commands on the consuming side. Version the data format, since queued commands outlive deployments.
- **Make queued commands idempotent.** Workers retry. A command with an ID, checked against a store of processed IDs, is safe to run twice (see [Idempotent Receiver](../idempotent-receiver/)).
- **Do not confuse with Command Query Separation.** [Command Query Separation](../command-query-separation/) is a principle about methods that either change state or return data. It shares a word with this pattern and little else. [CQRS](../command-query-responsibility-segregation/) builds on that principle, and its "commands" are often implemented with this pattern.

## Known uses

- Java Swing defines an `Action` interface for menu and toolbar commands, and its `javax.swing.undo` package provides `UndoableEdit` and `UndoManager` for undo stacks.
- Visual Studio Code exposes nearly every feature as a named command, registered with `commands.registerCommand` and invoked from the command palette, keybindings, or other extensions.
- Java's `Runnable` and `Callable` submitted to an `ExecutorService` are commands executed by a thread pool.
- Background job systems such as Sidekiq (Ruby) and Celery (Python) store a job's type and arguments in a queue and rebuild the job in a worker, the serialized-command form shown above.
- GNU Emacs binds every key to a named interactive command and keeps a history of complex commands that can be repeated.
- The Design Patterns book cites menu items in the InterViews and ET++ toolkits and the undoable commands of the Unidraw drawing framework.

## Related patterns

- [Memento](../memento/): a command can store a memento of the receiver's state before executing, then restore it on undo.
- [Composite](../composite/): macro commands are composites of commands and execute or undo as one.
- [Chain of Responsibility](../chain-of-responsibility/): command objects are a natural payload to pass along a chain of handlers.
- [Strategy](../strategy/): also wraps behavior in an object, but to choose how something is computed, not to represent a request to act.
- [Command Message](../command-message/): the messaging form of a command, sent over a channel to invoke behavior in another system.
- [CQRS](../command-query-responsibility-segregation/): separates write-side commands from read-side queries, often with command objects and handlers.
- [Replace Function with Command](../replace-function-with-command/): the refactoring that turns a function into a command object.
- [Event Sourcing](../event-sourcing/): stores the events that resulted from commands, rather than the commands themselves, as the record of change.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Command.
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. Chapter 6 builds a remote control with undo using commands.
- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad, and Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. The Command Processor pattern adds a component that manages command objects, history, and undo.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. See "Replace Function with Command" and its inverse. <https://martinfowler.com/books/refactoring.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. See "Replace Conditional Dispatcher with Command".
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014. The "Command" chapter covers input mapping, undo, and replay. <https://gameprogrammingpatterns.com/command.html>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. See "Command Message". <https://www.enterpriseintegrationpatterns.com/>
- Refactoring.Guru, "Command". <https://refactoring.guru/design-patterns/command>
- Wikipedia, "Command pattern". <https://en.wikipedia.org/wiki/Command_pattern>
