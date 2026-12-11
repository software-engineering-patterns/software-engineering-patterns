---
title: Actor Model
slug: actor-model
category: concurrency
kind: pattern
summary: Build a concurrent system from actors, each owning private state and a mailbox, that interact only by sending each other asynchronous messages and handle one message at a time.
aliases:
  - Actors
tags:
  - message-passing
  - isolation
  - distributed-systems
  - fault-tolerance
related:
  - communicating-sequential-processes
  - active-object
  - let-it-crash
  - supervisor-tree
  - singular-update-queue
  - shared-mutable-state
  - future-and-promise
  - event-sourcing
---

# Actor Model

## Summary

An actor is a unit of computation with private state, an address, and a mailbox. Actors never share memory; they send each other asynchronous messages, and each actor processes its mailbox one message at a time. Because only the actor touches its own state, and only sequentially, a whole class of locking bugs disappears, and the same programming model stretches from one process to a cluster of machines.

## Also known as

Actors. Erlang and Elixir call them processes, Microsoft Orleans calls its variant "grains" or virtual actors, and some platforms (Cloudflare Durable Objects, Dapr actors) offer actor-like units under their own names.

## Intent

Make concurrency safe by replacing [shared mutable state](../shared-mutable-state/) and locks with isolated, single-threaded owners of state that communicate only through messages, so that the system scales out and contains failures naturally.

## Problem

Consider an inventory service during a flash sale. Hundreds of checkout requests per second try to reserve the same few SKUs. The first version is an ordinary async function:

```typescript
async function reserve(sku: string, quantity: number): Promise<boolean> {
  const stock = await db.getAvailable(sku);
  if (stock < quantity) return false;
  await db.setAvailable(sku, stock - quantity); // another request may have read the same stock
  return true;
}
```

Two requests read "3 left" at the same moment, both decide they can proceed, and both write "2 left". The store has now sold four kettles it does not have. This is a [lost update](https://en.wikipedia.org/wiki/Lost_update), and it happens even in single-threaded Node.js, because every `await` is a point where another request can run.

The usual fixes have costs. A database row lock serializes the requests, but holds a connection per waiting request and deadlocks when one order reserves two SKUs in opposite order from another. A distributed lock adds a network round trip and a new failure mode. Optimistic retries thrash under exactly the contention a flash sale creates. And none of these help with the next requirement: keep each SKU's reservations in memory for speed, spread across several machines, and survive the crash of one of them.

## Context and forces

- **State is hot and contended.** A small number of entities (a popular SKU, a chat room, a game lobby, a bank account) receive most of the traffic.
- **Locks compose badly.** Code that takes two locks can deadlock, and code that forgets one corrupts data.
- **Sequential code is easy to reason about.** Developers get "check, then act" right when nothing else can run in between.
- **Systems outgrow one machine.** You want the same model whether the other party is in the same process or on another node, which is [location transparency](https://en.wikipedia.org/wiki/Location_transparency).
- **Failures should stay local.** A bug triggered by one customer's order should not take down every other customer's state.
- **Messages are asynchronous.** A sender that waits for every reply loses most of the benefit, yet many interactions are naturally request-reply.

## Solution

Model the system as a population of actors. Carl Hewitt, Peter Bishop, and Richard Steiger introduced the model in 1973, and Gul Agha's 1986 book gave it a formal foundation. In response to a message, an actor may do only three things:

1. Send a finite number of messages to actors whose addresses it knows.
2. Create a finite number of new actors.
3. Decide how it will handle the next message, which in practice means updating its private state.

Everything else follows from that rule. An actor's state is reachable only through its mailbox, and the actor handles one message at a time, so there is never a second thread or a second in-flight request inside it. Mutual exclusion comes from the structure, not from locks. Senders do not wait: `tell` drops the message in the mailbox and returns. When a reply is needed, the request carries a reply address, and the caller typically wraps that in a [future](../future-and-promise/), a helper often called `ask`.

The participants are:

- **Actor**: private state plus a behavior that handles one message.
- **Mailbox**: a queue of messages waiting for the actor.
- **Actor reference (address)**: the only handle other code has; it supports sending and nothing else.
- **Actor system (runtime)**: creates actors, schedules them onto threads, routes messages, and, in distributed runtimes, places actors on nodes.
- **Supervisor**: a parent actor or runtime policy that decides what happens when an actor fails, typically restarting it with fresh state, as in [Let It Crash](../let-it-crash/) and [Supervisor Tree](../supervisor-tree/).

Typical runtimes guarantee that messages from one sender to one receiver arrive in the order sent, and nothing stronger. Delivery between machines is at most once unless you add acknowledgment and retries yourself.

## Structure

```mermaid
flowchart LR
    C1[Checkout request A] -- reserve --> MB
    C2[Checkout request B] -- reserve --> MB
    C3[Restock job] -- restock --> MB
    subgraph A[Actor: inventory/KETTLE-01]
        MB[(Mailbox)] --> B[Behavior: one message at a time]
        B --> S[(Private state: available, reservations)]
    end
    B -- reply --> C1
    B -- reply --> C2
    SUP[Supervisor] -. restarts on failure .-> A
```

Many senders drop messages into one mailbox concurrently, and that is the only shared structure. The actor drains the mailbox sequentially, reads and writes its private state, and replies by sending messages back. If handling a message throws, the supervisor replaces the actor's state with a fresh instance rather than letting a half-updated state serve the next message.

## Example

The following minimal actor runtime is enough to show the essentials: addresses, mailboxes, sequential processing even across `await`, bounded mailboxes with a dead-letter path, a restart-on-failure supervision policy, and an `ask` helper for request-reply.

```typescript
export interface ActorRef<M> {
  readonly address: string;
  tell(message: M): void;
}

export interface Actor<M> {
  receive(message: M, self: ActorRef<M>): void | Promise<void>;
}

class Mailbox<M> implements ActorRef<M> {
  private readonly queue: M[] = [];
  private draining = false;
  private actor: Actor<M>;

  constructor(
    readonly address: string,
    private readonly create: () => Actor<M>,
    private readonly system: ActorSystem,
    private readonly capacity: number,
  ) {
    this.actor = create();
  }

  tell(message: M): void {
    if (this.queue.length >= this.capacity) {
      this.system.deadLetter(this.address, message);
      return;
    }
    this.queue.push(message);
    if (!this.draining) {
      this.draining = true;
      queueMicrotask(() => void this.drain());
    }
  }

  private async drain(): Promise<void> {
    while (this.queue.length > 0) {
      const message = this.queue.shift() as M;
      try {
        await this.actor.receive(message, this); // the next message waits, even across awaits
      } catch (error) {
        this.system.reportFailure(this.address, error);
        this.actor = this.create(); // supervision: discard possibly corrupt state
      }
    }
    this.draining = false;
  }
}

export class ActorSystem {
  private readonly actors = new Map<string, ActorRef<unknown>>();

  spawn<M>(address: string, create: () => Actor<M>, capacity = 10_000): ActorRef<M> {
    if (this.actors.has(address)) throw new Error(`Actor ${address} already exists`);
    const ref = new Mailbox<M>(address, create, this, capacity);
    this.actors.set(address, ref);
    return ref;
  }

  lookup<M>(address: string): ActorRef<M> | undefined {
    return this.actors.get(address) as ActorRef<M> | undefined;
  }

  deadLetter(address: string, message: unknown): void {
    console.warn(`dead letter for ${address}`, message);
  }

  reportFailure(address: string, error: unknown): void {
    console.error(`actor ${address} failed; restarting`, error);
  }
}

export type ReplyTo<R> = (reply: R) => void;

export function ask<M, R>(target: ActorRef<M>, build: (replyTo: ReplyTo<R>) => M, timeoutMs = 1_000): Promise<R> {
  const { promise, resolve, reject } = Promise.withResolvers<R>();
  const timer = setTimeout(() => reject(new Error(`ask to ${target.address} timed out`)), timeoutMs);
  target.tell(build((reply) => {
    clearTimeout(timer);
    resolve(reply);
  }));
  return promise;
}
```

Now the inventory actor. Note that it awaits a durable journal write in the middle of a reservation, exactly where the plain function above went wrong. The mailbox guarantees that no other message for this SKU is handled until the write finishes and the state is updated.

```typescript
type ReserveResult =
  | { ok: true; remaining: number }
  | { ok: false; reason: "insufficient-stock" | "duplicate-order" };

type InventoryMessage =
  | { type: "reserve"; orderId: string; quantity: number; replyTo: ReplyTo<ReserveResult> }
  | { type: "release"; orderId: string }
  | { type: "restock"; quantity: number };

interface ReservationJournal {
  append(entry: { sku: string; orderId: string; delta: number }): Promise<void>;
}

class SkuInventory implements Actor<InventoryMessage> {
  private readonly reservations = new Map<string, number>();

  constructor(
    private readonly sku: string,
    private available: number,
    private readonly journal: ReservationJournal,
  ) {}

  async receive(message: InventoryMessage): Promise<void> {
    switch (message.type) {
      case "reserve": {
        if (this.reservations.has(message.orderId)) {
          return message.replyTo({ ok: false, reason: "duplicate-order" });
        }
        if (this.available < message.quantity) {
          return message.replyTo({ ok: false, reason: "insufficient-stock" });
        }
        await this.journal.append({ sku: this.sku, orderId: message.orderId, delta: -message.quantity });
        this.available -= message.quantity;
        this.reservations.set(message.orderId, message.quantity);
        return message.replyTo({ ok: true, remaining: this.available });
      }
      case "release": {
        const quantity = this.reservations.get(message.orderId);
        if (quantity === undefined) return;
        await this.journal.append({ sku: this.sku, orderId: message.orderId, delta: quantity });
        this.reservations.delete(message.orderId);
        this.available += quantity;
        return;
      }
      case "restock":
        this.available += message.quantity;
        return;
    }
  }
}
```

Five shoppers race for three kettles. No locks appear anywhere, and exactly three reservations succeed:

```typescript
declare const journal: ReservationJournal;
declare function loadAvailable(sku: string): number; // from the last snapshot plus journal

const system = new ActorSystem();
const kettle = system.spawn<InventoryMessage>(
  "inventory/KETTLE-01",
  () => new SkuInventory("KETTLE-01", loadAvailable("KETTLE-01"), journal),
);

const results = await Promise.all(
  ["o-101", "o-102", "o-103", "o-104", "o-105"].map((orderId) =>
    ask<InventoryMessage, ReserveResult>(kettle, (replyTo) => ({ type: "reserve", orderId, quantity: 1, replyTo })),
  ),
);

console.log(results.filter((r) => r.ok).length); // 3
```

The factory passed to `spawn` is also the recovery path: when the actor fails, the runtime calls it again, and the new instance reloads its state from the journal, which is where actors and [Event Sourcing](../event-sourcing/) fit together naturally.

## When to use

- Many independent entities (accounts, carts, devices, game sessions, chat rooms) each receive a stream of commands and need consistent per-entity state.
- Contention concentrates on a few hot entities, and you want serialization per entity without a global lock.
- The system must scale across machines, and you want the same programming model locally and remotely.
- Failures should be isolated and recovered automatically by restarting the affected component.
- The workload is naturally event-driven: messages from users, devices, or other services trigger state changes and further messages.

## When to not use

- The problem is data parallelism over a large array or dataset. Use [Fork-Join](../fork-join/) or a parallel collection; actors add messaging overhead without helping.
- An operation needs an atomic change across many entities. Actors give per-actor consistency only; cross-actor invariants need a [Saga](../saga/) or a transactional store.
- Your system is a straightforward request-response CRUD service over a database that already handles concurrency well.
- You need strict request-reply everywhere. If every message is followed by an `ask` that blocks the caller, you have built slow remote procedure calls with extra steps.
- The team cannot invest in the debugging and observability tooling that asynchronous message flows require.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No locks around actor state; races on that state are impossible by construction | Every actor is a serialization point and can become a bottleneck |
| One model from a single process to a cluster | Asynchronous flows are harder to trace and debug than call stacks |
| Failures are contained and recovered by supervisors | No global consistency; multi-actor invariants need extra protocols |
| Natural fit for per-entity state, kept in memory for speed | Unbounded mailboxes hide overload until memory runs out |
| Per-entity throughput is easy to estimate, since an actor handles one message at a time | Message ordering is guaranteed only per sender-receiver pair |

The central tension is between isolation and coordination. Isolation is what makes actors safe and scalable: each one is a small sequential program with its own state. Every requirement that spans actors pulls the other way and must be met with explicit protocols, such as request-reply, sagas, or consensus. Actors work best when you choose their boundaries along the lines where your domain already has independent consistency, typically one actor per aggregate or entity, so that most messages need only one actor to be correct.

## Implementation notes

- **Bound mailboxes.** An unbounded mailbox converts overload into memory growth and latency. Bound it, and decide what happens when it is full: drop to dead letters, reject the sender, or apply [Backpressure](../backpressure/).
- **Never block inside an actor.** A synchronous sleep or a blocking I/O call stalls every message behind it. In runtimes that schedule many actors on a few threads, it stalls other actors too.
- **Be careful with awaits.** The example keeps the actor busy across `await`, which is the safe default. Some runtimes instead let an actor process other messages while it waits ("reentrancy"); that improves throughput and reintroduces interleavings you must reason about.
- **Send immutable messages.** If a message carries a mutable object that the sender keeps changing, you have shared state again.
- **Make messages idempotent.** Distributed actor runtimes may deliver at most once or at least once; carry an order or request identifier, as `orderId` does above, so retries are harmless.
- **Choose identity carefully.** Virtual actor runtimes such as Orleans activate an actor on demand by identity, which removes explicit lifecycle management. Classic runtimes require you to spawn, locate, and stop actors yourself.
- **Test actors as state machines.** Feed a sequence of messages to a single actor instance and assert on replies and state; the sequential guarantee makes these tests deterministic.

## Known uses

- Erlang and Elixir on the BEAM virtual machine, where lightweight processes, mailboxes, links, and OTP supervisors are the core of the language. Ericsson built telecom switches on it, and WhatsApp built its messaging backend on Erlang.
- Akka, the actor toolkit for the JVM, used for Scala and Java services.
- Microsoft Orleans, which introduced virtual actors for .NET and was used in Halo online services.
- Proto.Actor for Go, .NET, and Kotlin, and Dapr's actor building block.
- Ray, which offers actors for stateful distributed Python workloads.
- Cloudflare Durable Objects, single-threaded stateful objects addressed by identity.

## Related patterns

- [Communicating Sequential Processes](../communicating-sequential-processes/): also message passing, but processes are anonymous and talk through named channels, usually with synchronous handoff; actors are named and send asynchronously to mailboxes.
- [Active Object](../active-object/): an object whose method calls are queued and executed on its own thread, returning futures; an object-oriented relative of a single actor.
- [Let It Crash](../let-it-crash/): the error-handling philosophy that actor supervision makes practical.
- [Supervisor Tree](../supervisor-tree/): organizes actors into hierarchies that restart failed children.
- [Singular Update Queue](../singular-update-queue/): one queue and one thread updating state, the same idea applied to a single component.
- [Shared Mutable State](../shared-mutable-state/): the problem actors remove.
- [Future and Promise](../future-and-promise/): the usual way to wait for an actor's reply.
- [Event Sourcing](../event-sourcing/): a durable journal from which a restarted actor rebuilds its state.

## References and further reading

- Carl Hewitt, Peter Bishop, and Richard Steiger, "A Universal Modular ACTOR Formalism for Artificial Intelligence", Proceedings of the 3rd International Joint Conference on Artificial Intelligence (IJCAI), 1973.
- Gul Agha, *Actors: A Model of Concurrent Computation in Distributed Systems*, MIT Press, 1986.
- Joe Armstrong, "Making reliable distributed systems in the presence of software errors", PhD thesis, Royal Institute of Technology (KTH), Stockholm, 2003.
- Joe Armstrong, *Programming Erlang: Software for a Concurrent World*, 2nd edition, Pragmatic Bookshelf, 2013.
- Vaughn Vernon, *Reactive Messaging Patterns with the Actor Model*, Addison-Wesley, 2015.
- Philip A. Bernstein, Sergey Bykov, Alan Geller, Gabriel Kliot, and Jorgen Thelin, "Orleans: Distributed Virtual Actors for Programmability and Scalability", Microsoft Research Technical Report MSR-TR-2014-41, 2014.
- Microsoft, "Microsoft Orleans overview". <https://learn.microsoft.com/en-us/dotnet/orleans/overview>
- Erlang/OTP documentation, "Design Principles". <https://www.erlang.org/doc/system/design_principles.html>
- Akka documentation, "Introduction to Actors". <https://doc.akka.io/libraries/akka-core/current/typed/actors.html>
- Wikipedia, "Actor model". <https://en.wikipedia.org/wiki/Actor_model>
