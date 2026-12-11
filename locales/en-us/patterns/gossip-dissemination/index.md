---
title: Gossip Dissemination
slug: gossip-dissemination
category: distributed-systems
kind: pattern
summary: Spread cluster state by having every node periodically exchange what it knows with a few randomly chosen peers, so information reaches all nodes quickly without a central broadcaster.
aliases:
  - Gossip Protocol
  - Epidemic Protocol
  - Anti-Entropy
tags:
  - distributed-systems
  - membership
  - failure-detection
  - eventual-consistency
related:
  - heartbeat
  - version-vector
  - leaderless-replication
  - emergent-leader
  - conflict-free-replicated-data-type
  - consistent-hashing
  - peer-to-peer-architecture
  - publish-subscribe-channel
---

# Gossip Dissemination

## Summary

Gossip Dissemination spreads information through a cluster the way a rumor spreads through an office. On a fixed interval, each node picks a few peers at random and exchanges what it knows about the cluster with them; each of those peers does the same on its next round. Within a number of rounds that grows with the logarithm of the cluster size, every node has heard every update, and no single node ever has to talk to everyone.

## Also known as

Gossip Protocol, Epidemic Protocol. The variant where nodes compare full state and repair differences is often called anti-entropy, a term from the paper by Demers and colleagues that introduced the idea for replicated databases.

## Intent

Let every node in a large cluster learn the state of every other node (membership, liveness, load, schema version, token ownership) with bounded per-node network cost, without a single point of failure, and with tolerance for lost messages and crashed peers.

## Problem

Picture an inventory service running on 300 nodes that partition stock data between them. Each node needs to know which other nodes are alive, which key ranges they own, and which schema version they run, so that it can route requests and refuse writes during a migration.

The obvious design is to have every node send its status to every other node. With 300 nodes, that is about 90,000 messages per round, and the count grows with the square of the cluster size. The next idea is to send everything to a central registry and have nodes poll it. That works until the registry is slow, partitioned away, or down, and then the whole cluster is blind at the moment it most needs fresh information.

You want something in between: each node does a small, constant amount of work per round, there is no special node, and an update still reaches everyone in seconds even when some messages are dropped and some nodes are down.

## Context and forces

- **Cluster size changes the math.** All-to-all messaging is fine for 5 nodes and ruinous for 500.
- **Central coordinators are fragile.** A registry is simple to reason about, but it is a single point of failure and a hotspot.
- **Networks drop messages.** Any scheme that assumes every message arrives will leave some nodes permanently out of date.
- **Freshness is relative.** Nodes can usually tolerate seeing a change a few seconds late, as long as they eventually agree.
- **Failure detection needs evidence from many places.** One node losing contact with another might be its own network problem, not the other node's crash.
- **Bandwidth is not free.** Sending full state every round wastes capacity when almost nothing has changed.

## Solution

Every node keeps a local map of what it believes about every node in the cluster, including itself. Each entry carries a version that only its owner increments, so any two copies of an entry can be compared without a clock. On a timer, typically every second, a node:

1. Increments its own heartbeat counter, which is a version bump that proves it is alive.
2. Picks a small number of peers at random (the fanout, often 1 to 3).
3. Sends each peer a digest: for every node it knows, the latest version it holds.
4. The peer replies with the entries it holds that are newer than the digest, and lists the entries for which the sender is ahead.
5. The sender merges what it received and pushes back the entries the peer asked for.

This push-pull exchange means that each round shrinks the set of uninformed nodes rapidly. The spread follows the same curve as an [epidemic model](https://en.wikipedia.org/wiki/Epidemic_model): slow at first, then explosive, then mopping up the last few nodes. The expected number of rounds to reach all N nodes is proportional to log N.

The participants are:

- **Node state**: one entry per cluster member, holding a generation (bumped on restart), a version, a heartbeat, and application attributes.
- **Gossiper**: the timer-driven loop that selects peers and runs exchanges.
- **Digest**: a compact summary of what a node knows, so exchanges send only differences.
- **Merge rule**: keep the entry with the higher generation, then the higher version. Because only the owner writes its own entry, this rule never loses an update.
- **Seed nodes**: a few well-known addresses that a fresh node contacts first to join the cluster.
- **Failure detector**: a local judgment that a node is suspect when its heartbeat has not advanced for a while. See [failure detector](https://en.wikipedia.org/wiki/Failure_detector) for the theory.

Because each entry is owned by one writer and merged by "highest version wins", the state behaves like a simple [Conflict-Free Replicated Data Type](../conflict-free-replicated-data-type/). Richer schemes use a [Version Vector](../version-vector/) per value when several nodes may update the same key.

## Structure

```mermaid
sequenceDiagram
    participant A as Node A
    participant B as Node B (random peer)
    participant C as Node C (random peer)
    Note over A: round tick, heartbeat++
    A->>B: digest {A: v12, B: v7, C: v3}
    B-->>A: newer entries {B: v9}, wants [A]
    A->>B: push {A: v12}
    Note over B: next tick
    B->>C: digest {A: v12, B: v10, C: v3}
    C-->>B: newer entries {C: v5}, wants [A, B]
    B->>C: push {A: v12, B: v10}
```

Node A's update reaches B in one exchange and C in the next, without A ever contacting C. Each exchange is symmetric, so both sides end up with the union of their knowledge. Since every node runs the same loop and picks peers at random, no node is special and losing any one node does not stop the spread.

## Example

The example shows the core of a gossiper for that inventory cluster. Each node advertises its owned key range and schema version. The transport is an interface, so you can back it with HTTP, gRPC, or UDP datagrams, and tests can use an in-memory version.

```typescript
type NodeId = string;

interface Version { generation: number; version: number }

interface NodeState extends Version {
  nodeId: NodeId;
  attributes: Readonly<Record<string, string>>;
}

type Digest = Record<NodeId, Version>;

interface ExchangeReply { newer: NodeState[]; wanted: NodeId[] }

interface GossipTransport {
  exchange(peer: NodeId, digest: Digest): Promise<ExchangeReply>;
  push(peer: NodeId, states: NodeState[]): Promise<void>;
}

interface GossipOptions {
  fanout: number;
  suspectAfterMs: number;
  seeds: NodeId[];
  now?: () => number;
  random?: () => number;
}

const isNewer = (a: Version, b: Version): boolean =>
  a.generation > b.generation || (a.generation === b.generation && a.version > b.version);

export class GossipNode {
  private readonly states = new Map<NodeId, NodeState>();
  private readonly lastAdvancedAt = new Map<NodeId, number>();
  private readonly now: () => number;
  private readonly random: () => number;

  constructor(
    readonly self: NodeId,
    private readonly transport: GossipTransport,
    private readonly options: GossipOptions,
  ) {
    this.now = options.now ?? Date.now;
    this.random = options.random ?? Math.random;
    // A new generation on every start lets peers discard state from a previous incarnation.
    this.states.set(self, { nodeId: self, generation: this.now(), version: 0, attributes: {} });
    this.lastAdvancedAt.set(self, this.now());
  }

  setLocal(key: string, value: string): void {
    const me = this.states.get(this.self)!;
    this.states.set(this.self, { ...me, version: me.version + 1, attributes: { ...me.attributes, [key]: value } });
    this.lastAdvancedAt.set(this.self, this.now());
  }

  digest(): Digest {
    const d: Digest = {};
    for (const [id, s] of this.states) d[id] = { generation: s.generation, version: s.version };
    return d;
  }

  // Called by the transport when a peer starts an exchange with us.
  handleExchange(remote: Digest): ExchangeReply {
    const newer = [...this.states.values()].filter((s) => !remote[s.nodeId] || isNewer(s, remote[s.nodeId]));
    const wanted = Object.entries(remote)
      .filter(([id, v]) => !this.states.has(id) || isNewer(v, this.states.get(id)!))
      .map(([id]) => id);
    return { newer, wanted };
  }

  merge(incoming: NodeState[]): void {
    for (const s of incoming) {
      if (s.nodeId === this.self) continue; // only we write our own entry
      const local = this.states.get(s.nodeId);
      if (!local || isNewer(s, local)) {
        this.states.set(s.nodeId, s);
        this.lastAdvancedAt.set(s.nodeId, this.now());
      }
    }
  }

  async gossipOnce(): Promise<void> {
    this.setLocal("heartbeat", String(this.now())); // proves liveness by advancing our version
    await Promise.allSettled(
      this.pickPeers().map(async (peer) => {
        const reply = await this.transport.exchange(peer, this.digest());
        this.merge(reply.newer);
        const toPush = reply.wanted.flatMap((id) => this.states.get(id) ?? []);
        if (toPush.length > 0) await this.transport.push(peer, toPush);
      }),
    );
  }

  liveMembers(): NodeState[] {
    const cutoff = this.now() - this.options.suspectAfterMs;
    return [...this.states.values()].filter((s) => (this.lastAdvancedAt.get(s.nodeId) ?? 0) >= cutoff);
  }

  private pickPeers(): NodeId[] {
    const known = [...this.states.keys()].filter((id) => id !== this.self);
    const candidates = known.length > 0 ? known : this.options.seeds.filter((id) => id !== this.self);
    // Partial Fisher-Yates shuffle: pick `fanout` distinct peers uniformly.
    const pool = [...candidates];
    const count = Math.min(this.options.fanout, pool.length);
    for (let i = 0; i < count; i++) {
      const j = i + Math.floor(this.random() * (pool.length - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, count);
  }
}
```

Here is a small cluster wired with an in-memory transport, which is also how you would test convergence:

```typescript
const nodes = new Map<NodeId, GossipNode>();

const inMemory: GossipTransport = {
  async exchange(peer, digest) {
    return nodes.get(peer)!.handleExchange(digest);
  },
  async push(peer, states) {
    nodes.get(peer)!.merge(states);
  },
};

const ids = Array.from({ length: 50 }, (_, i) => `inventory-${i}`);
for (const id of ids) {
  nodes.set(id, new GossipNode(id, inMemory, { fanout: 2, suspectAfterMs: 10_000, seeds: ["inventory-0"] }));
}

nodes.get("inventory-17")!.setLocal("schemaVersion", "42");

let rounds = 0;
const everyoneKnows = () =>
  [...nodes.values()].every((n) =>
    n.liveMembers().some((s) => s.nodeId === "inventory-17" && s.attributes.schemaVersion === "42"),
  );

while (!everyoneKnows() && rounds < 50) {
  await Promise.all([...nodes.values()].map((n) => n.gossipOnce()));
  rounds++;
}
console.log(`schema change reached all ${ids.length} nodes in ${rounds} rounds`);
```

In production, each node would run `gossipOnce` on a one-second interval, the transport would make network calls with a [Timeout](../timeout/), and nodes would join by gossiping with a seed until they learn about the rest of the cluster.

## When to use

- A cluster of tens to thousands of nodes needs to share membership, liveness, or small metadata such as load, ownership, or versions.
- You want no single coordinator whose failure blinds the cluster.
- Eventual agreement within seconds is acceptable, and no decision requires all nodes to agree at one instant.
- Messages can be lost or nodes can be temporarily unreachable, and you want the protocol to heal on its own.
- You need decentralized failure detection, where evidence about a node's health comes from many observers.
- Replicas of a database need background repair of divergent data (anti-entropy), as in [Leaderless Replication](../leaderless-replication/).

## When to not use

- You need a strongly consistent decision, such as who holds a lock or which write wins. Use a consensus-based core such as [Paxos](../paxos/) or a [Replicated Log](../replicated-log/) instead.
- The cluster is small (a handful of nodes). Direct [Heartbeat](../heartbeat/) messages to every peer are simpler and just as cheap.
- The payload is large or changes constantly. Gossip copies every update to every node, so it suits metadata, not bulk data.
- Clients need guaranteed, ordered delivery of business events to known subscribers. A [Publish-Subscribe Channel](../publish-subscribe-channel/) on a broker gives that; gossip gives probabilistic, unordered spread.
- Your network forbids peer-to-peer traffic, for example nodes behind strict firewalls that can only reach a central service.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Constant work per node per round, regardless of cluster size | Convergence is probabilistic and takes several rounds |
| No single point of failure; any node can be lost | Nodes see different views of the cluster for a while |
| Tolerates message loss and slow peers naturally | Debugging "who knew what, when" is hard |
| Failure detection draws on many observers | Full-state exchanges waste bandwidth unless you use digests |
| Joins and departures propagate without reconfiguration | Bad data (a buggy node's state) also spreads to everyone quickly |

The central tension is between decentralization and immediacy. Gossip buys resilience and scale by giving up any moment at which all nodes are guaranteed to agree. That is the right trade for metadata where a few seconds of disagreement is harmless, and the wrong one for decisions that must be made exactly once. Many systems combine the two: gossip for membership and hints, and a small consensus group for the few facts that must be authoritative.

## Implementation notes

- **Send digests, not state.** Exchanging versions first and full entries only where they differ keeps steady-state traffic tiny. The Scuttlebutt protocol by van Renesse and colleagues formalizes this.
- **Use generations.** A node that restarts resets its version to zero. A generation number (often the start time) makes its new state win over stale entries from the previous incarnation.
- **Never declare death on one missed beat.** Mark nodes suspect first, and let them refute the suspicion. SWIM adds indirect probes through other nodes before suspecting anyone.
- **Remove dead nodes carefully.** If you delete an entry immediately, a lagging peer gossips it back. Keep a tombstone for a while, then garbage-collect.
- **Bias peer selection when topology matters.** Prefer peers in the same rack or zone most of the time, with occasional cross-zone exchanges, to limit expensive traffic.
- **Bound message size.** Cap how many entries one exchange carries, so a node rejoining after a long absence does not send a giant payload.
- **Test with simulation.** Run hundreds of in-memory nodes with message loss and measure rounds to convergence, as in the example, before trusting the protocol on a real network.

## Known uses

- Apache Cassandra uses gossip to share membership, token ownership, schema versions, and node status.
- Amazon's Dynamo, as described in the 2007 SOSP paper, used gossip for membership and failure detection.
- HashiCorp Serf and Consul use the memberlist library, an implementation of SWIM-style gossip, for membership and failure detection.
- Redis Cluster nodes exchange cluster state over a gossip-based cluster bus.
- Akka Cluster spreads membership state between nodes with a gossip protocol.

## Related patterns

- [Heartbeat](../heartbeat/): direct liveness messages to a known peer or leader; gossip piggybacks heartbeats and spreads them indirectly.
- [Version Vector](../version-vector/): tracks concurrent updates when several nodes write the same value; gossip with single-owner entries needs only a per-node version.
- [Leaderless Replication](../leaderless-replication/): often uses gossip-style anti-entropy to repair replicas in the background.
- [Emergent Leader](../emergent-leader/): picks a coordinator from gossiped membership (for example, the oldest member) without an election.
- [Conflict-Free Replicated Data Type](../conflict-free-replicated-data-type/): the merge rule that makes gossiped state converge regardless of message order.
- [Consistent Hashing](../consistent-hashing/): the ring that nodes often learn about through gossip.
- [Peer-to-Peer Architecture](../peer-to-peer-architecture/): the architectural style in which gossip naturally lives.
- [Publish-Subscribe Channel](../publish-subscribe-channel/): broker-based, reliable fan-out of messages, in contrast to gossip's probabilistic, brokerless spread.

## References and further reading

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Includes the Gossip Dissemination pattern. <https://martinfowler.com/articles/patterns-of-distributed-systems/gossip-dissemination.html>
- Alan Demers, Dan Greene, Carl Hauser, Wes Irish, John Larson, Scott Shenker, Howard Sturgis, Dan Swinehart, and Doug Terry, "Epidemic Algorithms for Replicated Database Maintenance", *Proceedings of the Sixth ACM Symposium on Principles of Distributed Computing* (PODC), 1987. <https://doi.org/10.1145/41840.41841>
- Abhinandan Das, Indranil Gupta, and Ashish Motivala, "SWIM: Scalable Weakly-consistent Infection-style Process Group Membership Protocol", *Proceedings of the International Conference on Dependable Systems and Networks* (DSN), 2002. <https://doi.org/10.1109/DSN.2002.1028914>
- Robbert van Renesse, Dan Dumitriu, Valient Gough, and Chris Thomas, "Efficient Reconciliation and Flow Control for Anti-Entropy Protocols", LADIS workshop, 2008. <https://www.cs.cornell.edu/home/rvr/papers/flowgossip.pdf>
- Giuseppe DeCandia and colleagues, "Dynamo: Amazon's Highly Available Key-value Store", *Proceedings of the 21st ACM Symposium on Operating Systems Principles* (SOSP), 2007. <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- HashiCorp, "Gossip protocol", Consul documentation. <https://developer.hashicorp.com/consul/docs/architecture/gossip>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. <https://dataintensive.net/>
- Wikipedia, "Gossip protocol". <https://en.wikipedia.org/wiki/Gossip_protocol>
