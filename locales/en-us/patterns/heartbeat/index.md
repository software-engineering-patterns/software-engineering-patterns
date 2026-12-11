---
title: Heartbeat
slug: heartbeat
category: distributed-systems
kind: pattern
summary: Have each node send a small periodic message to its peers so they can tell a live node from a dead or unreachable one by how long it has been silent.
aliases:
  - Keepalive
  - Liveness ping
tags:
  - failure-detection
  - distributed-systems
  - cluster-membership
  - liveness
related:
  - lease
  - leader-and-followers
  - gossip-dissemination
  - generation-clock
  - timeout
  - health-endpoint-monitoring
  - watchdog-timer
  - emergent-leader
---

# Heartbeat

## Summary

A heartbeat is a small message that a node sends to its peers at a fixed interval, saying nothing more than "I am still here". Each receiver records when it last heard from each sender, and when a sender stays silent for longer than a timeout, the receiver suspects it has failed and acts: it elects a new leader, reassigns work, or removes the node from a membership list. Heartbeats are the simplest practical [failure detector](https://en.wikipedia.org/wiki/Failure_detector) and sit under almost every clustered system you will operate.

## Also known as

Keepalive, liveness ping. In TCP, "keepalive" also names a specific socket option that probes idle connections; the pattern here works at the application level and says something about the process, not only the connection.

## Intent

Let every node in a cluster learn, within a bounded time, that a peer has stopped making progress, so the cluster can route around the failure instead of waiting on it forever.

## Problem

Picture a job scheduler with one coordinator and twenty workers. The coordinator hands each worker a batch of invoice-rendering jobs and expects results. One evening a worker's host loses power. From the coordinator's point of view nothing happens: no error, no closed connection, no message. A crashed process cannot announce that it has crashed.

The coordinator could wait for the jobs to time out, but job durations vary from seconds to an hour, so any job timeout is either too short for the long jobs or far too long for the failure. Meanwhile customers wait for invoices that will never arrive, and nobody reassigns the work.

The deeper problem is that in an asynchronous network a slow node and a dead node look identical. Messages can be delayed arbitrarily, so no observer can be sure a node has failed. What you can do is decide that a node which has been silent for "long enough" should be treated as failed, and make that silence cheap to observe and quick to detect.

## Context and forces

- **Crashed processes are silent.** Detection must be driven by the absence of messages, which means somebody has to expect messages.
- **Networks delay and drop packets.** A single missed message proves nothing; a run of them is evidence.
- **Fast detection and accurate detection pull apart.** A short timeout notices crashes quickly and also declares healthy-but-slow nodes dead. A long timeout avoids false alarms and leaves work stranded.
- **Pauses happen.** [Garbage collection](https://en.wikipedia.org/wiki/Garbage_collection_(computer_science)) pauses, virtual machine migrations, and overloaded hosts can freeze a healthy process for seconds.
- **Heartbeat traffic is overhead.** With many nodes, all-to-all heartbeats grow with the square of the cluster size.
- **Clocks disagree.** Sender and receiver wall clocks drift, so the receiver cannot trust timestamps the sender puts in the message.

## Solution

Every node that must be watched runs a sender that emits a heartbeat at a fixed interval. Every node that does the watching runs a monitor that records the local time each heartbeat arrives and periodically checks how long each sender has been silent. If silence exceeds a threshold, the monitor changes its view of that node and notifies whoever cares.

Choose the threshold as a multiple of the interval: a common rule of thumb is that the timeout should cover several missed heartbeats plus expected network delay, so one lost packet does not trigger failover. Many systems use two thresholds, a "suspect" level that stops new work going to the node and a "dead" level that triggers expensive recovery.

The participants are:

- **Sender**: sends heartbeats on a timer. A heartbeat carries the sender's identity and, usually, an incarnation number and sequence number so stale or duplicate messages can be ignored.
- **Monitor**: keeps a table of last-seen times measured on its own monotonic clock, evaluates it on a timer, and emits status changes.
- **Membership or recovery logic**: reacts to status changes by electing a leader, reassigning partitions, or updating routing.
- **Transport**: often a dedicated channel or a piggyback on existing traffic. Any real request from a node counts as evidence of life, so busy systems can skip explicit heartbeats while traffic flows.

Heartbeats can flow in either direction. In [Leader and Followers](../leader-and-followers/) systems such as Raft, the leader sends heartbeats to followers, and a follower that stops hearing them starts an election. In worker pools, workers send heartbeats to a coordinator. In large clusters, nodes exchange heartbeat counters through [Gossip Dissemination](../gossip-dissemination/) so that no node has to contact every other node.

## Structure

```mermaid
sequenceDiagram
    participant W as Worker (sender)
    participant C as Coordinator (monitor)
    loop every interval (1 s)
        W->>C: heartbeat {from, incarnation, sequence}
        C->>C: lastSeen[W] = now (monotonic)
    end
    Note over W: worker crashes
    C->>C: silence > 3 s: mark suspect, stop assigning
    C->>C: silence > 10 s: mark dead
    C->>C: reassign the worker's jobs
```

The worker sends a heartbeat every second. The coordinator never reads the worker's timestamp to decide liveness; it measures silence on its own clock. After three seconds without a heartbeat it stops giving the worker new jobs. After ten it gives up on the worker and reassigns its jobs. If the worker reappears later, its next heartbeat moves it back to alive, and the incarnation number tells the coordinator whether it is the same process or a restarted one.

## Example

The example builds a sender and a monitor for the job scheduler. The monitor uses an injectable clock so tests can move time without sleeping.

```typescript
type NodeId = string;
type Liveness = "alive" | "suspect" | "dead";

interface HeartbeatMessage {
  from: NodeId;
  incarnation: number; // changes every time the process restarts
  sequence: number;    // increases with every heartbeat from one incarnation
}

interface HeartbeatTransport {
  send(to: NodeId, message: HeartbeatMessage): Promise<void>;
}

export class HeartbeatSender {
  private sequence = 0;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly self: NodeId,
    private readonly incarnation: number,
    private readonly coordinator: NodeId,
    private readonly transport: HeartbeatTransport,
    private readonly intervalMs: number,
  ) {}

  start(): void {
    this.timer = setInterval(() => {
      const message = { from: this.self, incarnation: this.incarnation, sequence: ++this.sequence };
      // A lost heartbeat is information for the monitor, not an error to retry.
      this.transport.send(this.coordinator, message).catch(() => undefined);
    }, this.intervalMs);
  }

  stop(): void {
    clearInterval(this.timer);
  }
}

interface MonitorOptions {
  suspectAfterMs: number;
  deadAfterMs: number;
  checkEveryMs: number;
  now?: () => number; // must be monotonic
  onChange?: (node: NodeId, from: Liveness, to: Liveness, incarnation: number) => void;
}

interface PeerRecord {
  lastSeen: number;
  incarnation: number;
  sequence: number;
  status: Liveness;
}

export class HeartbeatMonitor {
  private readonly peers = new Map<NodeId, PeerRecord>();
  private readonly now: () => number;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly options: MonitorOptions) {
    if (options.deadAfterMs <= options.suspectAfterMs) {
      throw new Error("deadAfterMs must be greater than suspectAfterMs");
    }
    this.now = options.now ?? (() => performance.now());
  }

  receive(message: HeartbeatMessage): void {
    const peer = this.peers.get(message.from);
    if (peer) {
      const older =
        message.incarnation < peer.incarnation ||
        (message.incarnation === peer.incarnation && message.sequence <= peer.sequence);
      if (older) return; // delayed or duplicated packet
    }
    const previous = peer?.status ?? "dead";
    this.peers.set(message.from, {
      lastSeen: this.now(),
      incarnation: message.incarnation,
      sequence: message.sequence,
      status: "alive",
    });
    if (previous !== "alive") this.options.onChange?.(message.from, previous, "alive", message.incarnation);
  }

  statusOf(node: NodeId): Liveness {
    return this.peers.get(node)?.status ?? "dead";
  }

  start(): void {
    this.timer = setInterval(() => this.evaluate(), this.options.checkEveryMs);
  }

  stop(): void {
    clearInterval(this.timer);
  }

  evaluate(): void {
    const now = this.now();
    for (const [node, peer] of this.peers) {
      const silence = now - peer.lastSeen;
      const next: Liveness =
        silence >= this.options.deadAfterMs ? "dead"
        : silence >= this.options.suspectAfterMs ? "suspect"
        : "alive";
      if (next !== peer.status) {
        const from = peer.status;
        peer.status = next;
        this.options.onChange?.(node, from, next, peer.incarnation);
      }
    }
  }
}
```

The coordinator wires the monitor to its job table. Suspect workers stop receiving new jobs; dead workers lose the jobs they held.

```typescript
interface JobTable {
  jobsHeldBy(worker: NodeId): Promise<string[]>;
  requeue(jobIds: string[], reason: string): Promise<void>;
}

declare const jobs: JobTable;
const assignable = new Set<NodeId>();

const monitor = new HeartbeatMonitor({
  suspectAfterMs: 3_000,
  deadAfterMs: 10_000,
  checkEveryMs: 500,
  onChange: async (worker, from, to, incarnation) => {
    console.info(`worker ${worker} (incarnation ${incarnation}): ${from} -> ${to}`);
    if (to === "alive") assignable.add(worker);
    else assignable.delete(worker);
    if (to === "dead") {
      const held = await jobs.jobsHeldBy(worker);
      await jobs.requeue(held, `worker ${worker} missed heartbeats for 10 s`);
    }
  },
});
monitor.start();

// Called by the RPC layer for every heartbeat that arrives.
export function onHeartbeat(message: HeartbeatMessage): void {
  monitor.receive(message);
}

// On each worker:
// new HeartbeatSender("worker-07", Date.now(), "coordinator", transport, 1_000).start();
```

Three details matter. Liveness is measured with `performance.now()` on the coordinator, so wall-clock jumps from time synchronization cannot fake a failure. The incarnation number lets the coordinator ignore a delayed heartbeat from a previous process and notice that a "returning" worker is really a fresh process that has lost its in-memory state. And requeuing work from a dead worker is only safe if the worker, should it turn out to be alive after all, cannot still commit results; that is the job of a [Lease](../lease/) or a [Fencing Token](../fencing-token/), not of the heartbeat.

## When to use

- A cluster must notice crashed or partitioned nodes and react without a human: leader failover, partition reassignment, job requeuing.
- Followers need to know their leader is alive so they can start an election when it is not.
- A coordinator hands out long-running work and must reclaim it from workers that vanish.
- Clients hold sessions or locks on a server, and the server must expire them when the client disappears.
- Connections pass through firewalls or load balancers that drop idle flows, and a periodic message keeps the path open.

## When to not use

- Single-request interactions, where a per-request [Timeout](../timeout/) already tells you everything a heartbeat would.
- External health checks by a load balancer or orchestrator; that is [Health Endpoint Monitoring](../health-endpoint-monitoring/), a pull-based probe of a service's readiness rather than peer-to-peer liveness.
- As your only safety mechanism for exclusive ownership. A heartbeat can tell you a node is probably dead; it cannot stop a paused node from waking up and acting. Use a lease with fencing.
- Very large, flat clusters with all-to-all heartbeats. The traffic grows quadratically; use gossip or a hierarchy instead.
- Detecting a stuck process from inside the same process; a [Watchdog Timer](../watchdog-timer/) fits better.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Simple to implement and to reason about | Cannot distinguish a dead node from a slow or partitioned one |
| Bounded detection time, set by configuration | Timeouts are a guess; wrong guesses cause false failovers or slow recovery |
| Cheap per message, and real traffic can stand in for it | Message count grows with cluster size, quadratically if all-to-all |
| Works for leaders, workers, clients, and sessions alike | A node can be alive enough to heartbeat yet unable to do real work |
| Status changes are a valuable operational signal | Failover triggered by false suspicion can cause more harm than the original fault |

The central tension is speed against accuracy. Every millisecond you shave off the timeout makes recovery faster and false positives more frequent, and a false positive is not free: it triggers elections, data movement, and duplicated work, which add load at exactly the moment the system is already stressed. Start with a timeout of several intervals that comfortably exceeds your worst observed pause, measure how often you see false suspicion, and only then tighten it. Where you need adaptive thresholds, an accrual detector that outputs a suspicion level instead of a yes/no answer works better than a fixed number.

## Implementation notes

- **Measure silence with a monotonic clock** on the receiver. Never compare the sender's timestamp with the receiver's wall clock.
- **Keep heartbeats off the critical path.** If heartbeats share a single-threaded queue with heavy requests, a busy but healthy node looks dead. Some systems give them a dedicated connection or priority.
- **Make the heartbeat reflect real health** when that matters: a heartbeat thread that runs while the main event loop is wedged reports a lie. Sending from the same loop that does the work is often more honest.
- **Use two thresholds.** "Suspect" is cheap to act on (stop sending new work); "dead" triggers expensive recovery.
- **Phi accrual detection**, from Hayashibara and colleagues, models the distribution of inter-arrival times and outputs a suspicion level. Apache Cassandra and Akka use variants of it.
- **Scale with gossip or hierarchy.** SWIM-style protocols probe a few random peers each round and spread membership changes by gossip, keeping per-node load constant.
- **Test with an injectable clock and a lossy fake transport.** Drop every third message, add jitter, and check that nobody is declared dead.
- **Carry identity.** Including an incarnation or [Generation Clock](../generation-clock/) value distinguishes a restarted node from one that was merely silent.

## Known uses

- Raft leaders send empty `AppendEntries` messages as heartbeats; followers that hear nothing within a randomized election timeout start an election. etcd and Consul are built on Raft.
- Apache ZooKeeper clients send pings to keep sessions alive; when a session times out, its ephemeral nodes are deleted.
- Kubernetes nodes renew `Lease` objects in the `kube-node-lease` namespace as heartbeats, and the node controller marks nodes that stop renewing as not ready.
- Apache Kafka consumers send heartbeats to the group coordinator, which rebalances partitions when a consumer stops.
- Apache Cassandra exchanges heartbeat state through gossip and applies a phi accrual failure detector.
- Apache Hadoop HDFS DataNodes send heartbeats to the NameNode, which re-replicates blocks from DataNodes it considers dead.

## Related patterns

- [Lease](../lease/): a time-bounded grant renewed by heartbeat-like messages; the lease, not the heartbeat, is what makes ownership safe.
- [Leader and Followers](../leader-and-followers/): the leader's heartbeats tell followers when to start an election.
- [Gossip Dissemination](../gossip-dissemination/): spreads heartbeat counters across large clusters without all-to-all traffic.
- [Generation Clock](../generation-clock/): tags heartbeats and leadership with an epoch so stale leaders and restarted nodes can be recognized.
- [Emergent Leader](../emergent-leader/): relies on heartbeat-based membership to pick the oldest live node as leader.
- [Timeout](../timeout/): the per-request counterpart; a heartbeat timeout is a timeout on silence rather than on one call.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): external, pull-based health checks rather than peer liveness messages.
- [Watchdog Timer](../watchdog-timer/): detects a hung process locally; heartbeats detect it from other nodes.

## References and further reading

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Chapter "Heartbeat". <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, "Heartbeat", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/heartbeat.html>
- Tushar Deepak Chandra and Sam Toueg, "Unreliable Failure Detectors for Reliable Distributed Systems", *Journal of the ACM* 43(2), 1996.
- Naohiro Hayashibara, Xavier Défago, Rami Yared, and Takuya Katayama, "The φ Accrual Failure Detector", Proceedings of the 23rd IEEE Symposium on Reliable Distributed Systems (SRDS), 2004.
- Abhinandan Das, Indranil Gupta, and Ashish Motivala, "SWIM: Scalable Weakly-consistent Infection-style Process Group Membership Protocol", Proceedings of the International Conference on Dependable Systems and Networks (DSN), 2002.
- Diego Ongaro and John Ousterhout, "In Search of an Understandable Consensus Algorithm", USENIX Annual Technical Conference, 2014. <https://raft.github.io/raft.pdf>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 8, "The Trouble with Distributed Systems". <https://dataintensive.net/>
- Kubernetes documentation, "Leases". <https://kubernetes.io/docs/concepts/architecture/leases/>
- Wikipedia, "Heartbeat (computing)". <https://en.wikipedia.org/wiki/Heartbeat_(computing)>
