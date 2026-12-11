---
title: Clock-Bound Wait
slug: clock-bound-wait
category: distributed-systems
kind: pattern
summary: Use clocks that report a bounded error interval, and wait out that uncertainty before acknowledging a write or serving a read, so timestamps from different nodes order events the same way real time does.
aliases:
  - Commit Wait
tags:
  - time
  - clocks
  - consistency
  - distributed-systems
related:
  - hybrid-logical-clock
  - lamport-clock
  - versioned-value
  - lease
  - replicated-log
  - two-phase-commit
  - follower-reads
---

# Clock-Bound Wait

## Summary

Clock-Bound Wait accepts that every node's clock is uncertain by some bounded amount, and pays for that uncertainty with time instead of messages. A node that assigns a timestamp waits until every clock in the cluster is guaranteed to have passed it before it acknowledges the write, and a node asked to read at a timestamp waits until its own clock is guaranteed to have passed that timestamp. After the wait, timestamp order matches real-time order across the whole cluster.

## Also known as

Commit wait, the name used in Google's Spanner paper for the write-side half of the pattern.

## Intent

Make timestamps from different nodes comparable, so that if one operation finishes before another starts (in real time), the first always gets the smaller timestamp, even though no two clocks in the cluster agree exactly.

## Problem

A bank stores account balances in a multi-region database that keeps a [Versioned Value](../versioned-value/) for each key, tagged with the wall-clock time of the write. A customer deposits $500 in Frankfurt; the write is stamped with the Frankfurt node's clock and acknowledged. A second later, the customer's phone asks the Virginia node for the balance, and Virginia reads the latest version with a timestamp no later than its own current time.

Virginia's clock runs 3 milliseconds behind Frankfurt's. That is a perfectly normal [clock skew](https://en.wikipedia.org/wiki/Clock_skew) for servers synchronized with the [Network Time Protocol](https://en.wikipedia.org/wiki/Network_Time_Protocol). For those 3 milliseconds after the deposit, Virginia's "now" is earlier than the deposit's timestamp, so Virginia returns the old balance. The deposit happened, was acknowledged, and then a later read did not see it. That breaks [linearizability](https://en.wikipedia.org/wiki/Linearizability), and it is exactly the kind of anomaly that shows up once a year as a baffling support ticket.

Logical clocks such as a [Lamport Clock](../lamport-clock/) would order the events if the read carried the deposit's timestamp. Here it does not: the phone talked to two different regions and passed nothing between them. You need timestamps that respect real-time order without any message connecting the two operations.

## Context and forces

- **Clocks disagree.** Synchronization narrows skew but never removes it; drift, network delay, and leap smearing all add error.
- **Real-time order matters to users.** After a write is acknowledged, every later read anywhere should see it.
- **Coordination is expensive across regions.** A round trip between continents costs tens of milliseconds; avoiding one per read is valuable.
- **Uncertainty can be measured.** Good time infrastructure can report not just the time but how wrong it might be.
- **Waiting costs latency.** Every millisecond of uncertainty becomes a millisecond added to writes, reads, or both.
- **Bounds must be trustworthy.** If the real error ever exceeds the reported bound, the guarantee silently breaks.

## Solution

Replace "what time is it?" with "what is the earliest and latest it could be?". A bounded clock returns an interval `[earliest, latest]` that is guaranteed to contain true time. The width of the interval is the current uncertainty, typically a few milliseconds with a good time source and less than a millisecond with dedicated hardware.

Then apply two rules:

1. **Write wait (commit wait).** When a node commits a write, it assigns the timestamp `ts = now().latest`, which is at or after the true time. It makes the write durable and replicated, and then it waits until `now().earliest > ts` before acknowledging the client. At that point, true time is past `ts` on every correctly synchronized node in the cluster, so any read that starts later anywhere will pick a read timestamp greater than `ts`.
2. **Read wait.** When a node is asked to read at a timestamp, for example one supplied by a client or chosen by another node, and that timestamp is not yet safely in the past on this node, the node waits until `now().earliest > readTs`. After the wait, no write this node accepts in the future can receive a timestamp at or below `readTs`, so the read result cannot be invalidated by a write that appears later.

Both waits last at most about the width of the uncertainty interval. The pattern turns clock uncertainty into latency, which is why systems that rely on it invest in keeping that uncertainty small.

The participants are:

- **Bounded clock**: a time source that returns an interval guaranteed to contain true time (Spanner's TrueTime, AWS's ClockBound daemon, or a conservative estimate from NTP statistics).
- **Versioned store**: keeps multiple timestamped versions per key so reads at a timestamp are possible.
- **Writer (transaction coordinator)**: assigns the commit timestamp and performs the commit wait.
- **Reader**: picks or receives a read timestamp and waits until it is safely in the past before reading.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant F as Frankfurt node
    participant V as Virginia node
    C->>F: deposit 500
    Note over F: now() = [100, 107], ts = 107
    F->>V: replicate balance at ts 107
    Note over F: wait until now().earliest > 107
    F-->>C: acknowledged at ts 107
    C->>V: read balance
    Note over V: now() = [105, 112], read at 112
    V-->>C: balance includes deposit
```

Frankfurt's clock says true time is somewhere between 100 and 107, so it stamps the deposit 107, the latest possible current time. It replicates the write, then waits until even its earliest estimate passes 107 before acknowledging. By the time the client hears "done", true time is past 107. When the client then asks Virginia, Virginia's interval must contain the true time, so its latest bound is above 107, and a read at that timestamp includes the deposit, without any message between the two operations beyond the replication that happened during the commit.

## Example

The bounded clock below derives its interval from the system clock and a configured maximum error. In production you would ask a time daemon for the actual error bound; the interface stays the same.

```typescript
import { performance } from "node:perf_hooks";
import { setTimeout as sleep } from "node:timers/promises";

export interface TimeInterval {
  readonly earliest: number; // milliseconds since the Unix epoch
  readonly latest: number;
}

export interface BoundedClock {
  now(): TimeInterval;
}

export class SystemBoundedClock implements BoundedClock {
  constructor(private readonly maxErrorMs: number, private readonly offsetMs = 0) {}

  now(): TimeInterval {
    const t = performance.timeOrigin + performance.now() + this.offsetMs;
    return { earliest: t - this.maxErrorMs, latest: t + this.maxErrorMs };
  }
}

/** Resolve once every correctly synchronized clock has passed the timestamp. */
export async function waitUntilPast(clock: BoundedClock, ts: number): Promise<number> {
  const started = performance.now();
  for (let now = clock.now(); now.earliest <= ts; now = clock.now()) {
    await sleep(Math.max(1, Math.ceil(ts - now.earliest)));
  }
  return performance.now() - started;
}

interface Version {
  readonly ts: number;
  readonly value: number;
}

export class VersionedStore {
  private readonly versions = new Map<string, Version[]>();

  put(key: string, ts: number, value: number): void {
    const list = this.versions.get(key) ?? [];
    list.push({ ts, value });
    list.sort((a, b) => a.ts - b.ts);
    this.versions.set(key, list);
  }

  getAt(key: string, ts: number): Version | undefined {
    const list = this.versions.get(key) ?? [];
    for (let i = list.length - 1; i >= 0; i--) if (list[i].ts <= ts) return list[i];
    return undefined;
  }
}
```

Each region runs a node with its own clock and its own replica. Writes replicate synchronously in this simplified model, then perform the commit wait; reads at a supplied timestamp perform the read wait.

```typescript
export class RegionNode {
  readonly store = new VersionedStore();
  private peers: RegionNode[] = [];

  constructor(readonly region: string, private readonly clock: BoundedClock) {}

  snapshotTimestamp(): number {
    return this.clock.now().latest;
  }

  connect(peers: RegionNode[]): void {
    this.peers = peers.filter((p) => p !== this);
  }

  async write(key: string, value: number): Promise<{ ts: number; waitedMs: number }> {
    const ts = this.clock.now().latest;
    this.store.put(key, ts, value);
    for (const peer of this.peers) peer.store.put(key, ts, value); // stands in for consensus replication
    const waitedMs = await waitUntilPast(this.clock, ts); // commit wait
    return { ts, waitedMs };
  }

  async read(key: string, atTs?: number): Promise<number | undefined> {
    const readTs = atTs ?? this.clock.now().latest;
    await waitUntilPast(this.clock, readTs); // read wait: no future local write can land at or below readTs
    return this.store.getAt(key, readTs)?.value;
  }
}

// Frankfurt's clock runs 3 ms ahead of Virginia's; both promise an error bound of 4 ms.
const frankfurt = new RegionNode("eu-central", new SystemBoundedClock(4, +1.5));
const virginia = new RegionNode("us-east", new SystemBoundedClock(4, -1.5));
const cluster = [frankfurt, virginia];
cluster.forEach((node) => node.connect(cluster));

await frankfurt.write("acct-7731:balance", 1_200);
const deposit = await frankfurt.write("acct-7731:balance", 1_700);
console.log(`deposit at ${deposit.ts.toFixed(1)}, commit wait ${deposit.waitedMs.toFixed(1)} ms`);

// A read that starts after the acknowledgment sees the deposit in any region.
console.log(await virginia.read("acct-7731:balance")); // 1700

// A snapshot read at a timestamp picked by Frankfurt waits on Virginia if needed.
const reportTs = frankfurt.snapshotTimestamp();
console.log(await virginia.read("acct-7731:balance", reportTs)); // 1700
```

With an error bound of 4 milliseconds, each commit wait lasts roughly 8 milliseconds: the timestamp was taken at the top of the interval, and the node waits until the bottom of the interval passes it. That is the price, paid on every write, for never needing a message to order two operations across regions.
## When to use

- You need linearizable or externally consistent reads and writes across nodes or regions, and you want to avoid a coordination round trip on every read.
- Your infrastructure provides tight, trustworthy clock-error bounds, for example GPS and atomic-clock references, precision time services from a cloud provider, or a time daemon that reports its error.
- You serve consistent snapshot reads at a chosen timestamp from any replica, such as backups, analytics queries, or cross-region reports.
- Write latency can absorb a few milliseconds, but cross-region read latency cannot absorb a full round trip.
- You are building or choosing a multi-version database where timestamps order transactions.

## When to not use

- Your clocks have no reliable error bound. A wait based on a guessed bound gives a false sense of correctness. Use consensus on every operation or a [Hybrid Logical Clock](../hybrid-logical-clock/) with weaker guarantees.
- Uncertainty is large (tens or hundreds of milliseconds). Every write would wait that long; ordinary consensus may be faster.
- You only need causal ordering between operations that already exchange messages. A [Lamport Clock](../lamport-clock/) or hybrid clock costs no waiting at all.
- A single leader serves all reads and writes for a key. The leader already orders operations; no cross-node clock comparison is needed.
- Your workload is write-heavy and latency-sensitive while reads can tolerate staleness, such as telemetry ingestion.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Real-time ordering across nodes with no extra messages per read | Every write (or read) pays a wait proportional to clock uncertainty |
| Consistent snapshot reads from any replica at any timestamp | Correctness depends on the clock bound never being violated |
| Simple to state and reason about once the bound holds | Requires good time infrastructure and monitoring of clock error |
| Scales globally without a central timestamp oracle | Hard to test: violations appear only when clocks misbehave |
| Composes with multi-version storage and two-phase commit | Large or fluctuating uncertainty directly degrades latency |

The central tension is between time infrastructure and latency. Each millisecond of uncertainty you remove from your clocks removes a millisecond of waiting from every write. Google invested in GPS receivers and atomic clocks for Spanner to keep TrueTime's uncertainty small; CockroachDB chose not to require special hardware and instead uses a wider configured maximum offset, a [Hybrid Logical Clock](../hybrid-logical-clock/), and read restarts within an uncertainty window, accepting occasional retries instead of waiting on every write. Which side you pick depends on what your platform can guarantee about time.

## Implementation notes

- **Trust only reported bounds.** Derive the interval from the time daemon's own error estimate, not a constant you hope is safe. AWS's open-source ClockBound daemon exposes exactly this kind of interval.
- **Watch the clock bound in production.** Alert when the reported uncertainty grows, and have nodes stop serving (or fall back to slower coordination) when their clock is unsynchronized. A node with a broken clock must remove itself rather than violate ordering.
- **Overlap the wait with useful work.** Spanner runs commit wait in parallel with replication through Paxos, so the wait is often already over by the time replication finishes.
- **Track in-flight writes for reads.** A real store must also wait for writes that were assigned a timestamp below the read timestamp but are not applied yet. Spanner calls the point up to which a replica is complete its safe time.
- **Use timestamps from the top of the interval.** Assigning `latest` to writes and comparing against `earliest` when waiting is what makes the argument work; mixing the two up silently breaks it.
- **Consider the read-restart alternative.** Instead of waiting, a reader that finds a value inside its uncertainty window can restart at a higher timestamp. This moves cost from every write to the occasional read.
- **Use leases for leadership with care.** Leader [Leases](../lease/) also depend on bounded clock drift; systems that use both should derive their bounds from the same source.

## Known uses

- Google Spanner uses the TrueTime API, which returns an interval with a bounded error, and performs commit wait to provide external consistency.
- CockroachDB tracks an uncertainty interval based on a configured maximum clock offset and restarts reads that encounter values inside it; for global tables it also writes at future timestamps and has transactions wait out the difference, a commit-wait style delay.
- YugabyteDB uses hybrid time with a configured maximum clock skew and handles reads within the uncertainty window.
- AWS publishes ClockBound, an open-source daemon and client library that reports clock error bounds for use in exactly this kind of algorithm.

## Related patterns

- [Hybrid Logical Clock](../hybrid-logical-clock/): combines physical time with a logical counter; preserves causality without waiting, but does not guarantee real-time order between unrelated operations.
- [Lamport Clock](../lamport-clock/): purely logical ordering through messages; no clock assumptions and no waits.
- [Versioned Value](../versioned-value/): the multi-version storage that lets reads happen at a timestamp.
- [Lease](../lease/): another pattern whose safety relies on bounded clock drift.
- [Replicated Log](../replicated-log/): replicates the timestamped writes; commit wait can overlap with log replication.
- [Two-Phase Commit](../two-phase-commit/): distributed transactions pick a commit timestamp across participants and then perform the wait.
- [Follower Reads](../follower-reads/): bounded clocks let followers serve consistent reads at a safe timestamp.

## References and further reading

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi, "Clock-Bound Wait", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/clock-bound-wait.html>
- James C. Corbett et al., "Spanner: Google's Globally-Distributed Database", OSDI 2012. <https://www.usenix.org/conference/osdi12/technical-sessions/presentation/corbett>
- Barbara Liskov, "Practical Uses of Synchronized Clocks in Distributed Systems", Proceedings of the Tenth Annual ACM Symposium on Principles of Distributed Computing (PODC), 1991.
- Cockroach Labs, "Transaction Layer", CockroachDB documentation. <https://www.cockroachlabs.com/docs/stable/architecture/transaction-layer>
- Amazon Web Services, ClockBound. <https://github.com/aws/clock-bound>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapter 8, "The Trouble with Distributed Systems". <https://dataintensive.net/>
- Wikipedia, "Clock synchronization". <https://en.wikipedia.org/wiki/Clock_synchronization>
- Wikipedia, "Spanner (database)". <https://en.wikipedia.org/wiki/Spanner_(database)>
