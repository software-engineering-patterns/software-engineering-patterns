---
title: State Watch
slug: state-watch
category: distributed-systems
kind: pattern
summary: Let clients register interest in keys on a coordination server and receive change events over a connection, resuming from the last seen revision after a disconnect instead of polling.
aliases:
  - Watch
  - Change Notification
  - List-Then-Watch
tags:
  - coordination
  - notifications
  - service-discovery
  - distributed-systems
related:
  - lease
  - replicated-log
  - versioned-value
  - heartbeat
  - change-data-capture
  - event-carried-state-transfer
  - leader-election
  - single-socket-channel
---

# State Watch

## Summary

State Watch lets a client tell a server "notify me when these keys change", then receive each change as an event on an open connection. Every event carries a revision number, so a client that disconnects can reconnect and resume exactly where it left off. It replaces polling a coordination store with a push stream that is both cheaper and faster.

## Also known as

Watch, change notification, or list-then-watch (the Kubernetes term for the full read followed by a watch).

## Intent

Let many clients keep an up-to-date view of shared cluster state, such as membership, configuration, or lock holders, by pushing changes to them as they happen, without losing changes across reconnects and without hammering the server with polls.

## Problem

An order service needs to know the current set of healthy inventory service instances. Each inventory instance registers itself under `/services/inventory/<instance-id>` in a coordination store, attached to a [Lease](../lease/) so the entry disappears when the instance dies.

The first version polls: every order service instance reads the whole prefix every two seconds. With 300 order instances, the store answers 150 full reads per second whether or not anything changed, and the order service still routes to a dead inventory instance for up to two seconds after it disappears. Shorten the interval and the load grows; lengthen it and staleness grows. Worse, polls can miss short-lived states entirely, such as a lock released and reacquired between two reads, which matters when a client wants to react to every transition.

You want the store to tell clients what changed, as soon as it changes, and you want that to stay correct when connections drop, which they will.

## Context and forces

- **Reads vastly outnumber changes.** Membership and configuration change rarely but are read constantly.
- **Staleness has a cost.** Routing to a dead node, or acting on an old configuration, causes errors.
- **Connections fail.** Clients and servers restart, load balancers drop idle connections, and networks partition. Events sent while a client is disconnected must not vanish silently.
- **Server memory is finite.** The server cannot keep every past event forever for every slow client.
- **Clients need a consistent starting point.** A stream of changes is meaningless without a snapshot to apply it to.
- **Ordering matters.** A delete that arrives before the put it follows leaves the client with the wrong state.

## Solution

Build the watch on top of a store whose every change gets a monotonically increasing revision, which is natural when the store applies changes from a [Replicated Log](../replicated-log/) and keeps [Versioned Values](../versioned-value/). Then:

1. **List.** The client reads the current state of the keys it cares about and notes the store revision of that read.
2. **Watch.** The client opens a watch on the same key or prefix starting from that revision plus one. The server registers the watch against the connection.
3. **Stream.** Each time a matching key changes, the server sends an event (put or delete, key, value, revision) in revision order. The client applies it to its local view and records the revision.
4. **Resume.** If the connection drops, the client reconnects, possibly to another server, and asks to watch from its last seen revision plus one. The server replays retained events from history.
5. **Relist when history is gone.** The server keeps a bounded history and compacts older events. If the requested revision is older than the compaction point, the server says so, and the client goes back to step 1.

The server should send events only after the change is committed (applied from the log), never on a tentative write, or clients will react to changes that later disappear.

The participants are:

- **Watch registry**: on the server, maps key prefixes to active watchers and their connections.
- **Event history**: retained, revision-ordered changes used to replay missed events; compacted after a limit.
- **Watch client**: lists, watches, applies events to a local cache, tracks the last revision, and handles resume and relist.
- **Local view**: the client-side copy of the watched state that the application reads.

This is the [observer pattern](https://en.wikipedia.org/wiki/Observer_pattern) stretched across a network, with revision numbers added to cope with the network.

## Structure

```mermaid
sequenceDiagram
    participant O as Order service
    participant S as Coordination store
    participant I as Inventory instance
    O->>S: range("/services/inventory/")
    S-->>O: 3 instances at revision 120
    O->>S: watch(prefix, fromRevision 121)
    I->>S: lease expires, key deleted
    S-->>O: delete inv-2, revision 125
    Note over O,S: connection drops
    O->>S: watch(prefix, fromRevision 126)
    S-->>O: put inv-4, revision 131
    O->>S: watch(prefix, fromRevision 90) after long outage
    S-->>O: compacted, relist required
```

The order service starts with a consistent snapshot at revision 120, then watches from 121. When an inventory instance's lease expires, the store deletes its key and pushes the delete at revision 125. After a short disconnect, the client resumes from 126 and receives what it missed. After a long outage, the requested revision is older than the server's history, so the client must list again.

## Example

The store interface mirrors etcd's range and watch operations. The client keeps a local map, applies events in order, ignores duplicates, and relists when told its revision has been compacted.

```typescript
import { setTimeout as sleep } from "node:timers/promises";

export type WatchEvent =
  | { type: "put"; key: string; value: string; revision: number }
  | { type: "delete"; key: string; revision: number };

export class CompactedError extends Error {
  constructor(public readonly compactRevision: number) {
    super(`requested revision is older than compacted revision ${compactRevision}`);
  }
}

export interface CoordinationStore {
  range(prefix: string): Promise<{ entries: Map<string, string>; revision: number }>;
  /** Streams events with revision >= fromRevision until the signal aborts. */
  watch(prefix: string, fromRevision: number, signal: AbortSignal): AsyncIterable<WatchEvent>;
}

export class WatchedPrefix {
  private view = new Map<string, string>();
  private lastRevision = 0;
  private readonly controller = new AbortController();

  constructor(
    private readonly store: CoordinationStore,
    private readonly prefix: string,
    private readonly onChange: (view: ReadonlyMap<string, string>) => void,
  ) {}

  snapshot(): ReadonlyMap<string, string> {
    return this.view;
  }

  async start(): Promise<void> {
    await this.relist();
    void this.loop();
  }

  stop(): void {
    this.controller.abort();
  }

  private async relist(): Promise<void> {
    const { entries, revision } = await this.store.range(this.prefix);
    this.view = new Map(entries);
    this.lastRevision = revision;
    this.onChange(this.view);
  }

  private async loop(): Promise<void> {
    let backoffMs = 100;
    while (!this.controller.signal.aborted) {
      try {
        const events = this.store.watch(this.prefix, this.lastRevision + 1, this.controller.signal);
        for await (const event of events) {
          this.apply(event);
          backoffMs = 100;
        }
      } catch (error) {
        if (this.controller.signal.aborted) return;
        if (error instanceof CompactedError) {
          await this.relist(); // history is gone: start from a fresh snapshot
          continue;
        }
        await sleep(backoffMs); // connection lost: resume from lastRevision + 1
        backoffMs = Math.min(backoffMs * 2, 5_000);
      }
    }
  }

  private apply(event: WatchEvent): void {
    if (event.revision <= this.lastRevision) return; // duplicate after a resume
    if (event.type === "put") this.view.set(event.key, event.value);
    else this.view.delete(event.key);
    this.lastRevision = event.revision;
    this.onChange(this.view);
  }
}
```

An in-memory store shows the server side: a revisioned history with compaction, and watchers that are fed from history first and then live.

```typescript
type Listener = (event: WatchEvent) => void;

export class InMemoryStore implements CoordinationStore {
  private readonly data = new Map<string, string>();
  private readonly history: WatchEvent[] = [];
  private readonly listeners = new Set<Listener>();
  private revision = 0;
  private compactedThrough = 0;

  put(key: string, value: string): void {
    this.data.set(key, value);
    this.publish({ type: "put", key, value, revision: ++this.revision });
  }

  delete(key: string): void {
    if (this.data.delete(key)) this.publish({ type: "delete", key, revision: ++this.revision });
  }

  compact(throughRevision: number): void {
    this.compactedThrough = throughRevision;
    while (this.history.length && this.history[0].revision <= throughRevision) this.history.shift();
  }

  async range(prefix: string) {
    const entries = new Map([...this.data].filter(([k]) => k.startsWith(prefix)));
    return { entries, revision: this.revision };
  }

  async *watch(prefix: string, fromRevision: number, signal: AbortSignal): AsyncIterable<WatchEvent> {
    if (fromRevision <= this.compactedThrough) throw new CompactedError(this.compactedThrough);
    const queue: WatchEvent[] = this.history.filter((e) => e.revision >= fromRevision);
    let wake: (() => void) | undefined;
    const listener: Listener = (e) => { queue.push(e); wake?.(); };
    this.listeners.add(listener);
    signal.addEventListener("abort", () => wake?.());
    try {
      while (!signal.aborted) {
        const next = queue.shift();
        if (next) {
          if (next.key.startsWith(prefix)) yield next;
          continue;
        }
        await new Promise<void>((resolve) => (wake = resolve));
      }
    } finally {
      this.listeners.delete(listener);
    }
  }

  private publish(event: WatchEvent): void {
    this.history.push(event);
    for (const listener of this.listeners) listener(event);
  }
}

// Usage: an order service tracking inventory instances.
const store = new InMemoryStore();
store.put("/services/inventory/inv-1", "10.0.1.11:8080");
store.put("/services/inventory/inv-2", "10.0.1.12:8080");

const inventory = new WatchedPrefix(store, "/services/inventory/", (view) =>
  console.log("inventory instances:", [...view.values()]),
);
await inventory.start();

store.put("/services/inventory/inv-3", "10.0.1.13:8080");
store.delete("/services/inventory/inv-1"); // its lease expired
store.put("/services/payments/pay-1", "10.0.2.21:8080"); // other prefix: not delivered
await sleep(10);
inventory.stop();
```

The application reads `inventory.snapshot()` on every request; it never waits on the network. The cost of staying current is one event per actual change, not one full read per client per polling interval.

## When to use

- Many clients need to track a small, slowly changing set of shared state: service membership, leader identity, configuration, feature flags, lock holders.
- Clients must react promptly to changes, for example to stop routing to a dead instance or to attempt a lock as soon as it is released.
- Your coordination store already assigns revisions to changes (etcd, ZooKeeper, the Kubernetes API server, Consul).
- Polling would either cost too much at the required freshness or miss short-lived intermediate states.
- You are building controllers that reconcile desired and actual state and need a reliable change feed for a subset of keys.

## When to not use

- State changes constantly (per request counters, metrics). Watch streams would carry nearly every write to every watcher; use a purpose-built data pipeline.
- The data is large or belongs to a business database rather than a coordination store. Streaming business changes to other services is [Change Data Capture](../change-data-capture/) or [Event-Carried State Transfer](../event-carried-state-transfer/).
- A few seconds of staleness is fine and clients are few. A simple periodic read is easier to operate and reason about.
- You cannot afford long-lived connections from every client (some serverless environments, very large client fleets with no proxy layer).
- Clients need exactly-once business processing of each change. A watch tells you what the state is now; it is not a durable work queue.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Changes reach clients within milliseconds | Every watcher holds a connection and server-side registration |
| Load scales with the rate of change, not with clients times poll rate | Bounded history means long-disconnected clients must relist |
| Revisions make resume after disconnect lossless and ordered | Client logic is subtle: list, watch, dedupe, resume, relist |
| Captures every committed transition, which polling can miss | A burst of changes fans out to every watcher at once |
| Combines naturally with leases for ephemeral registrations | Clients may miss intermediate states if the server coalesces events |

The central tension is between server memory and client recovery cost. A long retained history lets clients resume after long outages without relisting, but the server pays for it in memory and disk. A short history keeps the server lean but forces more full relists, which hurt most precisely when many clients reconnect at once after an outage. Size the history for your typical disconnect duration and make relisting cheap, for example by paginating large ranges.

## Implementation notes

- **Never skip the list.** A watch without a snapshot starting at the same revision leaves gaps. Kubernetes informers and etcd clients both follow list-then-watch for this reason.
- **Deduplicate by revision.** After a resume, the server may replay events the client already applied. Ignoring any event at or below the last applied revision makes the client idempotent.
- **Handle compaction explicitly.** etcd returns a compacted-revision error and the Kubernetes API returns HTTP 410 Gone with an "expired" reason; both mean "relist now".
- **Send progress notifications.** If a client watches a quiet prefix, its last revision falls behind the store's and soon gets compacted. etcd's progress notifications and Kubernetes bookmarks advance the client's revision without a real change.
- **Know your server's watch semantics.** Classic ZooKeeper watches are one-shot: they fire once and must be re-registered, so the client re-reads to avoid missing changes in between. Newer ZooKeeper versions add persistent watches.
- **Watch from followers carefully.** Serving watches from follower replicas spreads load, but a lagging follower delivers events late. Make sure events are delivered only after the replica has applied them.
- **Detect dead streams.** A half-open TCP connection can look alive. Use a [Heartbeat](../heartbeat/) or keepalive on the watch stream and reconnect when it stops.
- **Spread reconnects.** After a server restart, thousands of watchers reconnect at once. Add jittered backoff, as the example's doubling delay begins to do.

## Known uses

- etcd provides a watch API over gRPC streams with revisions, prefix watches, compaction errors, and progress notifications.
- The Kubernetes API server exposes watch on every resource type using `resourceVersion`; client-go informers implement list-then-watch with local caches.
- Apache ZooKeeper supports watches on znodes, which Hunt and colleagues describe as central to building coordination recipes without polling.
- Google's Chubby delivers event notifications to clients for file content changes, lock acquisition, and master failover.
- HashiCorp Consul supports blocking queries keyed by an index, a long-polling form of the same idea.

## Related patterns

- [Lease](../lease/): watched registrations are usually attached to leases, so a dead client's key is deleted and watchers hear about it.
- [Replicated Log](../replicated-log/): the source of committed, ordered changes that watch events are built from.
- [Versioned Value](../versioned-value/): stores the revisions that make resume and deduplication possible.
- [Heartbeat](../heartbeat/): detects broken watch streams and dead clients.
- [Leader Election](../leader-election/): followers watch the leader key to learn about leadership changes quickly.
- [Single-Socket Channel](../single-socket-channel/): watch events for a client usually travel over one ordered connection.
- [Change Data Capture](../change-data-capture/): the analogous idea for business databases, feeding downstream systems rather than coordination clients.
- [Event-Carried State Transfer](../event-carried-state-transfer/): services publish state changes as events; State Watch instead has clients subscribe to a shared store.

## References and further reading

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi, "State Watch", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/state-watch.html>
- Patrick Hunt, Mahadev Konar, Flavio P. Junqueira, and Benjamin Reed, "ZooKeeper: Wait-free coordination for Internet-scale systems", USENIX ATC 2010. <https://www.usenix.org/legacy/event/atc10/tech/full_papers/Hunt.pdf>
- Mike Burrows, "The Chubby lock service for loosely-coupled distributed systems", OSDI 2006. <https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/>
- etcd documentation, "etcd API" (watch API). <https://etcd.io/docs/v3.5/learning/api/>
- Kubernetes documentation, "Kubernetes API Concepts" (efficient detection of changes). <https://kubernetes.io/docs/reference/using-api/api-concepts/>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994 (the Observer pattern).
- Wikipedia, "Observer pattern". <https://en.wikipedia.org/wiki/Observer_pattern>
