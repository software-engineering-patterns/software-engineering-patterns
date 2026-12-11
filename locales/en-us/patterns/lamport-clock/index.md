---
title: Lamport Clock
slug: lamport-clock
category: distributed-systems
kind: pattern
summary: Order events across nodes with a logical counter that every node increments on each event and advances past any larger value it receives, so causes always get smaller timestamps than their effects.
aliases:
  - Lamport timestamp
  - Logical clock
tags:
  - logical-time
  - causality
  - ordering
  - distributed-systems
related:
  - hybrid-logical-clock
  - version-vector
  - generation-clock
  - versioned-value
  - replicated-log
  - quorum
  - leaderless-replication
---

# Lamport Clock

## Summary

A Lamport clock is an integer counter kept by each node. The node increments it for every local event, sends it with every message, and on receiving a message sets its counter to one more than the larger of its own value and the received one. The resulting timestamps respect causality: if one event could have influenced another, the first gets the smaller number. Break ties with the node ID and you get a [total order](https://en.wikipedia.org/wiki/Total_order) of all events that every node agrees on, without trusting any physical clock.

## Also known as

Lamport timestamp, scalar logical clock. "Logical clock" is the general term for any clock that counts events instead of seconds; Lamport's 1978 paper introduced the idea.

## Intent

Give every event in a distributed system a timestamp that is consistent with cause and effect, using only counters and the messages the system already sends.

## Problem

Consider an order service that runs on two servers behind a load balancer, each storing order status in its own replica. A customer support agent marks order 7731 as "on hold" and the request lands on server 1. A second later, the agent clicks "release", and the load balancer sends that request to server 2. During replication, both servers learn of both updates. Which one wins?

If each server stamps writes with its wall clock, the answer depends on [clock synchronization](https://en.wikipedia.org/wiki/Clock_synchronization). Server 2's clock is 400 milliseconds behind server 1's, so "release" gets an earlier timestamp than "on hold", and the system concludes the order should stay on hold. The agent watched the release happen and now sees it undone. Nothing was lost in transit; the problem is that wall clocks cannot express "this happened because of that".

The agent's second click was a consequence of the first: the agent saw the "on hold" response before clicking "release". That relationship is what Lamport called [happened-before](https://en.wikipedia.org/wiki/Happened-before). You need timestamps that respect it, regardless of what the quartz crystals say.

## Context and forces

- **Physical clocks drift and jump.** Even with NTP, skew of milliseconds to seconds is normal, and corrections can move time backward.
- **Causality flows through messages.** If information passed from event A to event B, B must be ordered after A.
- **Many systems need a single order.** Replicas applying writes, logs being merged, and locks being granted all need every node to agree on one sequence.
- **Overhead must be tiny.** A timestamp is attached to every message and every stored value.
- **Concurrent events exist.** Two events with no information flow between them have no "true" order; any order is acceptable, as long as everyone picks the same one.

## Solution

Every node keeps one integer, initially zero, and follows three rules:

1. **Before each local event** (a write, a state change), increment the counter and stamp the event with the new value.
2. **When sending a message**, include the current counter.
3. **When receiving a message** with timestamp `t`, set the counter to `max(counter, t) + 1`, and stamp the receive event with it.

These rules guarantee the clock condition: if event `a` happened before event `b`, then `C(a) < C(b)`. To get a total order, compare the pair `(counter, nodeId)`: counters first, node IDs only to break ties.

The converse does not hold. `C(a) < C(b)` does not tell you that `a` caused `b`; the two events may be concurrent and just happen to have those numbers. That is the defining limitation of the pattern, and the reason [Version Vector](../version-vector/) exists.

The participants are:

- **Clock**: the per-node counter and its three rules.
- **Timestamp**: the pair of counter and node ID attached to events and stored values.
- **Messages**: carry timestamps between nodes. Clients count as nodes too: a client that remembers the highest timestamp it has seen and sends it with its next request lets causality flow through the client, which is exactly what the support agent's clicks need.

## Structure

```mermaid
sequenceDiagram
    participant S1 as Server 1 (clock 6)
    participant Agent as Support agent
    participant S2 as Server 2 (clock 3)
    Agent->>S1: hold order 7731
    Note over S1: clock = 7, write stamped (7, s1)
    S1-->>Agent: ok, timestamp 7
    Agent->>S2: release order 7731, seen 7
    Note over S2: clock = max(3, 7) + 1 = 8, write stamped (8, s2)
    S2-->>Agent: ok, timestamp 8
    Note over S1,S2: replication: (8, s2) > (7, s1), "release" wins everywhere
```

Server 1 stamps the hold with 7. The agent's client remembers 7 and sends it along with the release. Server 2's own counter was only 3, but the rule `max(3, 7) + 1` moves it to 8. When the replicas exchange writes, both see that `(8, s2)` is later than `(7, s1)`, so both settle on "released", matching what the agent did.

## Example

The clock itself is a few lines. The interesting part is wiring it through servers and clients so causality actually travels.

```typescript
export interface LamportTimestamp {
  readonly counter: number;
  readonly nodeId: string;
}

export function compareTimestamps(a: LamportTimestamp, b: LamportTimestamp): number {
  if (a.counter !== b.counter) return a.counter - b.counter;
  return a.nodeId < b.nodeId ? -1 : a.nodeId > b.nodeId ? 1 : 0;
}

export class LamportClock {
  private counter = 0;

  constructor(readonly nodeId: string) {}

  /** A local event: a write, or sending a message. */
  tick(): LamportTimestamp {
    this.counter += 1;
    return { counter: this.counter, nodeId: this.nodeId };
  }

  /** An event caused by something stamped elsewhere. */
  receive(remoteCounter: number): LamportTimestamp {
    this.counter = Math.max(this.counter, remoteCounter) + 1;
    return { counter: this.counter, nodeId: this.nodeId };
  }

  get current(): number {
    return this.counter;
  }
}
```

Each server stamps writes with its clock and keeps the version with the highest timestamp. Replicated writes go through the same comparison, so every replica converges on the same winner (last writer wins, where "last" means "latest in Lamport order").

```typescript
type OrderStatus = "placed" | "on-hold" | "released" | "shipped";

interface StatusRecord {
  status: OrderStatus;
  stamp: LamportTimestamp;
}

export class OrderStatusServer {
  private readonly clock: LamportClock;
  private readonly records = new Map<string, StatusRecord>();

  private readonly peers: OrderStatusServer[] = [];

  constructor(nodeId: string) {
    this.clock = new LamportClock(nodeId);
  }

  connect(peer: OrderStatusServer): void {
    this.peers.push(peer);
  }

  /** Client request. `seen` is the highest timestamp the client has observed. */
  setStatus(orderId: string, status: OrderStatus, seen: number): LamportTimestamp {
    const stamp = this.clock.receive(seen);
    this.apply(orderId, { status, stamp });
    for (const peer of this.peers) peer.replicate(orderId, { status, stamp });
    return stamp;
  }

  replicate(orderId: string, record: StatusRecord): void {
    this.clock.receive(record.stamp.counter); // keep our clock ahead of what we have seen
    this.apply(orderId, record);
  }

  getStatus(orderId: string): StatusRecord | undefined {
    return this.records.get(orderId);
  }

  private apply(orderId: string, incoming: StatusRecord): void {
    const existing = this.records.get(orderId);
    if (!existing || compareTimestamps(incoming.stamp, existing.stamp) > 0) {
      this.records.set(orderId, incoming);
    }
  }
}

/** The client session carries causality between servers. */
export class SupportSession {
  private seen = 0;

  async update(server: OrderStatusServer, orderId: string, status: OrderStatus): Promise<void> {
    const stamp = server.setStatus(orderId, status, this.seen);
    this.seen = Math.max(this.seen, stamp.counter);
  }
}
```

Replaying the problem: even when server 2 starts with a smaller counter, the release ends up later than the hold.

```typescript
const s1 = new OrderStatusServer("s1");
const s2 = new OrderStatusServer("s2");
s1.connect(s2);
s2.connect(s1);

const agent = new SupportSession();
await agent.update(s1, "7731", "on-hold");
await agent.update(s2, "7731", "released");

console.log(s1.getStatus("7731")?.status); // "released"
console.log(s2.getStatus("7731")?.status); // "released"
```

Replication here is a direct method call to keep the demo short; in production it is an asynchronous message, and the rule in `replicate` is what keeps receiving clocks ahead. Notice what the example does not do: if two agents edit the same order at the same moment on different servers, with no message between them, one write silently wins by counter and node ID. Lamport clocks order concurrent writes; they do not detect them.

## When to use

- Replicas must agree on a single order of writes, and "latest in causal order" is an acceptable definition of "last writer".
- You merge logs or event streams from several nodes and need a merged order that never puts an effect before its cause.
- Clients move between servers, and a client's later request must be ordered after its earlier one.
- You implement mutual exclusion, total-order broadcast, or similar algorithms that Lamport's paper describes.
- Messages are frequent and you need the cheapest possible causality-respecting stamp: one integer.

## When to not use

- You need to know whether two writes were concurrent, for example to keep both shopping-cart versions and merge them. Use a [Version Vector](../version-vector/).
- Timestamps must be readable as dates, or compared with physical time for snapshots, TTLs, or audits. Use a [Hybrid Logical Clock](../hybrid-logical-clock/).
- You only need to order leadership periods, not every event. A [Generation Clock](../generation-clock/) is simpler.
- Causality flows through channels you do not control (a user copying a value from one app to another, a phone call). No logical clock can see those.
- A single leader already assigns sequence numbers to all writes, as in a [Replicated Log](../replicated-log/); the log index is the order.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No dependence on physical clocks or their synchronization | Cannot detect concurrency: `C(a) < C(b)` does not imply causation |
| One integer per message and per value; trivial overhead | Last-writer-wins over Lamport order silently drops concurrent writes |
| Gives a total order every node agrees on, using node ID for ties | Timestamps have no relation to wall time, so no "what happened at 3 p.m." |
| Easy to implement and to verify | Causality is only captured if every participant, clients included, carries the stamp |
| Composes well: the basis for HLCs, total-order broadcast, and mutual exclusion | Counters on busy nodes race ahead of idle ones, which can feel surprising in logs |

The central tension is between cost and information. A single integer is the least you can send and still respect causality, and it buys a consistent order at almost no cost. What it gives up is the ability to say "these two happened independently", which is exactly what a system needs to detect conflicts instead of resolving them arbitrarily. If arbitrary resolution among concurrent writes is acceptable, Lamport clocks are ideal. If it loses data your users care about, pay for a version vector.

## Implementation notes

- **Persist the counter** or restart it above any value the node could have issued, for example by storing a high-water mark periodically and adding a margin on startup. A clock that goes backward after a restart breaks the guarantee.
- **Stamp before sending.** The send is an event; tick before you attach the timestamp.
- **Make clients carry the stamp.** Return the timestamp in responses and have clients send the highest one they have seen. Without this, session causality between servers is invisible.
- **Use a deterministic tie-breaker.** Node IDs must be unique and comparable the same way everywhere.
- **Watch for overflow** only in theory: a 64-bit integer, or a JavaScript number within `Number.MAX_SAFE_INTEGER`, will not overflow in practice, but untrusted peers can push the counter to huge values, so validate inputs.
- **Test with skewed and adversarial schedules.** Deliver messages out of order and check that effects never sort before their causes.

## Known uses

- Leslie Lamport's 1978 paper used these clocks to build a distributed mutual exclusion algorithm, and the idea underlies total-order broadcast.
- Joshi's catalog describes Lamport-clock versioning for a key-value store in which clients pass the highest timestamp they have seen, the same structure as the example above.
- Many CRDT and collaborative-editing implementations use Lamport timestamps (with replica IDs) to order operations, for example in sequence CRDTs where concurrent inserts need a deterministic order.
- Hybrid logical clocks in CockroachDB, MongoDB, and YugabyteDB are Lamport clocks with a physical-time component added.

## Related patterns

- [Hybrid Logical Clock](../hybrid-logical-clock/): a Lamport clock that stays close to physical time, so timestamps are also meaningful dates.
- [Version Vector](../version-vector/): one counter per node instead of one per system, which lets you detect concurrent updates.
- [Generation Clock](../generation-clock/): a logical counter that ticks only on leadership changes.
- [Versioned Value](../versioned-value/): stores each value with a version; Lamport timestamps are a common choice of version.
- [Replicated Log](../replicated-log/): a leader-assigned index gives a total order without logical clocks.
- [Quorum](../quorum/): quorum reads choose the newest response, which requires comparable versions such as Lamport timestamps.
- [Leaderless Replication](../leaderless-replication/): often resolves conflicts with last-writer-wins on logical or hybrid timestamps.

## References and further reading

- Leslie Lamport, "Time, Clocks, and the Ordering of Events in a Distributed System", *Communications of the ACM* 21(7), 1978. <https://lamport.azurewebsites.net/pubs/time-clocks.pdf>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Chapter "Lamport Clock". <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, "Lamport Clock", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/lamport-clock.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 9, "Sequence Number Ordering". <https://dataintensive.net/>
- Colin J. Fidge, "Timestamps in Message-Passing Systems That Preserve the Partial Ordering", Proceedings of the 11th Australian Computer Science Conference, 1988.
- Friedemann Mattern, "Virtual Time and Global States of Distributed Systems", Proceedings of the International Workshop on Parallel and Distributed Algorithms, 1989.
- Wikipedia, "Lamport timestamp". <https://en.wikipedia.org/wiki/Lamport_timestamp>
- Wikipedia, "Logical clock". <https://en.wikipedia.org/wiki/Logical_clock>
